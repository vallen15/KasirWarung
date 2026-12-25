jest.mock('react-native', () => ({
  Linking: { openURL: jest.fn() },
  Platform: { OS: 'android' },
  Share: { share: jest.fn() },
}));

const mockPrintAsync = jest.fn((_arg?: any) => Promise.resolve());
jest.mock('expo-print', () => ({
  printAsync: (arg: any) => mockPrintAsync(arg),
}));

const mockFrom = jest.fn();
jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: (...args: any[]) => mockFrom(...args),
  },
}));

import { useShiftStore, calculateExpectedCash } from '../src/store/useShiftStore';
import { printZReportThermal, buildZReportText } from '../src/utils/printerService';

describe('Halaman ShiftScreen, Kas Masuk/Keluar, Blind Count & Z-Report (useShiftStore)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useShiftStore.getState().resetShift();
  });

  test('addCashIn & addCashExpense menolak nominal <= 0 dan menolak jika shift belum dibuka', async () => {
    // Shift belum punya id / belum terbuka
    useShiftStore.setState({
      shift: { ...useShiftStore.getState().shift, id: undefined, isOpen: false },
    });

    const closedIn = await useShiftStore.getState().addCashIn('store-1', 50000, 'Modal pecahan');
    expect(closedIn.success).toBe(false);
    expect(closedIn.message).toContain('belum dibuka');

    const closedOut = await useShiftStore.getState().addCashExpense('store-1', 20000, 'Beli es batu');
    expect(closedOut.success).toBe(false);

    // Nominal <= 0 ditolak
    const zeroIn = await useShiftStore.getState().addCashIn('store-1', 0, 'Test');
    expect(zeroIn.success).toBe(false);
    const negOut = await useShiftStore.getState().addCashExpense('store-1', -5000, 'Test');
    expect(negOut.success).toBe(false);
  });

  test('Alur lengkap Shift: Buka Shift -> Penjualan Tunai & QRIS -> Kas Masuk -> Kas Keluar -> Tutup Shift Z-Report', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'shifts') {
        return {
          insert: () => ({
            select: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    id: 'shift-live-1',
                    shift_number: 7,
                    cashier_staff_id: 'st-kasir',
                    cashier_name: 'Siti Nurhaliza',
                    opened_at: new Date().toISOString(),
                    initial_cash: 200000,
                  },
                  error: null,
                }),
            }),
          }),
          update: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
        };
      }
      if (table === 'audit_logs') {
        return {
          insert: () => ({
            select: () => ({
              single: () =>
                Promise.resolve({
                  data: { id: 'inflow-1', created_at: new Date().toISOString() },
                  error: null,
                }),
            }),
          }),
        };
      }
      if (table === 'cash_expenses') {
        return {
          insert: () => ({
            select: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    id: 'exp-1',
                    amount: 35000,
                    reason: 'Beli Gas LPG 3kg',
                    created_by: 'Siti Nurhaliza',
                    created_at: new Date().toISOString(),
                  },
                  error: null,
                }),
            }),
          }),
        };
      }
      return {};
    });

    // 1. Buka Shift dengan modal Rp 200.000
    const openRes = await useShiftStore.getState().openShift('store-1', 'Siti Nurhaliza', 200000, 'st-kasir');
    expect(openRes.success).toBe(true);
    expect(useShiftStore.getState().shift.isOpen).toBe(true);

    // 2. Catat penjualan Tunai Rp 180.000 & QRIS Rp 95.000
    useShiftStore.getState().recordSaleLocal(180000, 'cash');
    useShiftStore.getState().recordSaleLocal(95000, 'qris');

    // 3. Tambah Kas Masuk Rp 50.000 (pecahan uang kembalian)
    const inRes = await useShiftStore.getState().addCashIn('store-1', 50000, 'Tambah Uang Receh', 'Siti Nurhaliza');
    expect(inRes.success).toBe(true);
    expect(useShiftStore.getState().shift.cashInTotal).toBe(50000);
    expect(useShiftStore.getState().shift.inflows).toHaveLength(1);

    // 4. Catat Kas Keluar Rp 35.000 (beli gas)
    const expRes = await useShiftStore
      .getState()
      .addCashExpense('store-1', 35000, 'Beli Gas LPG 3kg', 'Siti Nurhaliza');
    expect(expRes.success).toBe(true);
    expect(useShiftStore.getState().shift.cashExpenses).toBe(35000);
    expect(useShiftStore.getState().shift.expenses).toHaveLength(1);

    // 5. Cek Expected Cash = 200.000 + 50.000 + 180.000 - 35.000 = 395.000 (QRIS 95.000 TIDAK masuk kas laci)
    expect(calculateExpectedCash(useShiftStore.getState().shift)).toBe(395000);

    // 6. Set physical cash (termasuk uji NaN safety)
    useShiftStore.getState().setPhysicalCash(Number.NaN);
    expect(useShiftStore.getState().shift.physicalCash).toBe(0);
    useShiftStore.getState().setPhysicalCash(395000);

    // 7. Tutup Shift & Generate Z-Report
    const closeRes = await useShiftStore
      .getState()
      .closeShiftAndGenerateZReport('store-1', 395000, 'Pak Bambang');
    expect(closeRes.success).toBe(true);
    expect(closeRes.zReport?.expectedCash).toBe(395000);
    expect(closeRes.zReport?.variance).toBe(0);
    expect(closeRes.zReport?.statusText).toContain('SEIMBANG');
    expect(useShiftStore.getState().shift.isOpen).toBe(false);
    expect(useShiftStore.getState().shiftHistory).toHaveLength(1);

    // 8. Cetak Thermal & Teks Z-Report memuat Kas Masuk, Penjualan QRIS, dan Kas Keluar
    const zText = buildZReportText(closeRes.zReport!);
    expect(zText).toContain('Kas Masuk');
    expect(zText).toContain('Rp 395.000');

    await printZReportThermal(closeRes.zReport!);
    expect(mockPrintAsync).toHaveBeenCalledTimes(1);
    const html = mockPrintAsync.mock.calls[0][0].html as string;
    expect(html).toContain('LAPORAN TUTUP SHIFT (Z-REPORT)');
    expect(html).toContain('Siti Nurhaliza');
  });
});
