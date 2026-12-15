jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: jest.fn((table: string) => ({
      insert: jest.fn((payload: any) => ({
        select: jest.fn(() => ({
          single: jest.fn(() =>
            Promise.resolve({
              data: {
                id: `${table}-id-1`,
                created_at: new Date().toISOString(),
                opened_at: new Date().toISOString(),
                shift_number: payload.shift_number ?? 1,
                cashier_staff_id: payload.cashier_staff_id ?? null,
                cashier_name: payload.cashier_name ?? 'Siti Nurhaliza',
                initial_cash: payload.initial_cash ?? 200000,
                amount: payload.amount ?? 0,
                reason: payload.reason ?? '',
                created_by: payload.created_by ?? 'Siti Nurhaliza',
              },
              error: null,
            })
          ),
        })),
      })),
      update: jest.fn(() => ({
        eq: jest.fn(() => ({
          eq: jest.fn(() => Promise.resolve({ error: null })),
        })),
      })),
    })),
  },
}));

import { useShiftStore, calculateExpectedCash } from '../src/store/useShiftStore';

describe('Fokus 4: Alur Buka/Tutup Shift Kasir, Kas Masuk/Keluar & Rekonsiliasi Z-Report', () => {
  beforeEach(() => {
    useShiftStore.getState().resetShift();
  });

  test('AC-4.1: Menolak Buka Shift jika modal awal <= 0 atau NaN', async () => {
    const r0 = await useShiftStore.getState().openShift('store-1', 'Siti', 0);
    expect(r0.success).toBe(false);

    const rNeg = await useShiftStore.getState().openShift('store-1', 'Siti', -50000);
    expect(rNeg.success).toBe(false);

    const rNan = await useShiftStore.getState().openShift('store-1', 'Siti', NaN);
    expect(rNan.success).toBe(false);
  });

  test('AC-4.2: Rumus Kas Seharusnya = Modal Awal + Kas Masuk + Penjualan Tunai - Kas Keluar (QRIS tidak masuk laci)', async () => {
    await useShiftStore.getState().openShift('store-1', 'Siti Nurhaliza', 200000);
    useShiftStore.getState().recordSaleLocal(150000, 'cash');
    useShiftStore.getState().recordSaleLocal(85000, 'qris'); // tidak menambah kas fisik laci
    await useShiftStore.getState().addCashIn('store-1', 50000, 'Tambah uang receh');
    await useShiftStore.getState().addCashExpense('store-1', 30000, 'Beli es batu & gas');

    const shift = useShiftStore.getState().shift;
    // 200.000 + 50.000 + 150.000 - 30.000 = 370.000
    expect(calculateExpectedCash(shift)).toBe(370000);
    expect(shift.qrisSales).toBe(85000);
  });

  test('AC-4.3 & AC-4.4: Tutup Shift KAS SEIMBANG (variance = 0)', async () => {
    await useShiftStore.getState().openShift('store-1', 'Siti', 200000);
    useShiftStore.getState().recordSaleLocal(100000, 'cash');

    const res = await useShiftStore.getState().closeShiftAndGenerateZReport('store-1', 300000, 'Pak Bambang');
    expect(res.success).toBe(true);
    expect(res.zReport?.expectedCash).toBe(300000);
    expect(res.zReport?.actualCash).toBe(300000);
    expect(res.zReport?.variance).toBe(0);
    expect(res.zReport?.statusText).toBe('KAS SEIMBANG (BALANCE)');
    expect(useShiftStore.getState().shift.isOpen).toBe(false);
    expect(useShiftStore.getState().shiftHistory).toHaveLength(1);
  });

  test('AC-4.4: Tutup Shift SELISIH LEBIH (variance > 0)', async () => {
    await useShiftStore.getState().openShift('store-1', 'Siti', 200000);
    const res = await useShiftStore.getState().closeShiftAndGenerateZReport('store-1', 215000, 'Pak Bambang');
    expect(res.zReport?.variance).toBe(15000);
    expect(res.zReport?.statusText).toBe('SELISIH LEBIH');
  });

  test('AC-4.4: Tutup Shift SELISIH KURANG / TEKOR (variance < 0)', async () => {
    await useShiftStore.getState().openShift('store-1', 'Siti', 200000);
    const res = await useShiftStore.getState().closeShiftAndGenerateZReport('store-1', 180000, 'Pak Bambang');
    expect(res.zReport?.variance).toBe(-20000);
    expect(res.zReport?.statusText).toBe('SELISIH KURANG / TEKOR');
  });

  test('Regresi Bug Kritis: Kas Fisik Aktual = Rp 0 HARUS dihitung Rp 0 (TEKOR penuh, bukan fallback seimbang)', async () => {
    await useShiftStore.getState().openShift('store-1', 'Siti', 200000);
    useShiftStore.getState().recordSaleLocal(50000, 'cash');

    const res = await useShiftStore.getState().closeShiftAndGenerateZReport('store-1', 0, 'Pak Bambang');
    expect(res.success).toBe(true);
    expect(res.zReport?.expectedCash).toBe(250000);
    expect(res.zReport?.actualCash).toBe(0);
    expect(res.zReport?.variance).toBe(-250000);
    expect(res.zReport?.statusText).toBe('SELISIH KURANG / TEKOR');
  });

  test('Negative: Menolak Kas Fisik negatif saat tutup shift', async () => {
    await useShiftStore.getState().openShift('store-1', 'Siti', 200000);
    const res = await useShiftStore.getState().closeShiftAndGenerateZReport('store-1', -1000, 'Pak Bambang');
    expect(res.success).toBe(false);
  });
});
