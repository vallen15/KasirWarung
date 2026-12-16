jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const mockRpc = jest.fn();
const mockInsert = jest.fn((..._args: any[]) => Promise.resolve({ error: null }));

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    rpc: (...args: any[]) => mockRpc(...args),
    from: jest.fn(() => ({
      insert: (...args: any[]) => mockInsert(...args),
    })),
  },
}));

import { useSecurityStore } from '../src/store/useSecurityStore';
import { DEFAULT_OFFLINE_STAFF } from '../src/constants/seedData';

describe('Fokus 3: Otorisasi PIN Karyawan, Lockout 30 Detik & Audit Trail', () => {
  beforeEach(() => {
    useSecurityStore.getState().resetSecurity();
    mockRpc.mockReset();
    mockInsert.mockClear();
  });

  test('AC-3.4: PIN Owner valid (1234) menyetujui aksi dan mencatat Audit Log', async () => {
    mockRpc.mockResolvedValueOnce({
      data: [{ valid: true, full_name: 'Pak Bambang' }],
      error: null,
    });

    const res = await useSecurityStore.getState().verifyPin({
      storeId: 'store-uuid-1',
      inputPin: '1234',
      actionName: 'Void Pesanan Meja 01',
      cashierName: 'Siti Nurhaliza',
      ownerPins: [{ fullName: 'Pak Bambang', pinCode: '1234' }],
    });

    expect(res.success).toBe(true);
    expect(res.isLocked).toBe(false);
    expect(res.message).toBe('Otorisasi Disetujui');
    expect(useSecurityStore.getState().auditLogs[0].action).toBe('Void Pesanan Meja 01');
  });

  test('AC-3.2 & AC-3.3: Salah PIN 3x berturut-turut memicu lockout 30 detik & menulis Audit Log anti-fraud', async () => {
    mockRpc.mockResolvedValue({ data: [{ valid: false }], error: null });

    const r1 = await useSecurityStore.getState().verifyPin({
      storeId: 'store-uuid-1',
      inputPin: '9999',
      actionName: 'Diskon Khusus 30%',
      cashierName: 'Siti',
      ownerPins: [{ fullName: 'Pak Bambang', pinCode: '1234' }],
    });
    expect(r1.success).toBe(false);
    expect(r1.isLocked).toBe(false);
    expect(r1.message).toContain('PIN Salah');

    const r2 = await useSecurityStore.getState().verifyPin({
      storeId: 'store-uuid-1',
      inputPin: '8888',
      actionName: 'Diskon Khusus 30%',
      cashierName: 'Siti',
      ownerPins: [{ fullName: 'Pak Bambang', pinCode: '1234' }],
    });
    expect(r2.isLocked).toBe(false);

    const r3 = await useSecurityStore.getState().verifyPin({
      storeId: 'store-uuid-1',
      inputPin: '7777',
      actionName: 'Diskon Khusus 30%',
      cashierName: 'Siti',
      ownerPins: [{ fullName: 'Pak Bambang', pinCode: '1234' }],
    });
    expect(r3.success).toBe(false);
    expect(r3.isLocked).toBe(true);
    expect(r3.remainingSeconds).toBe(30);
    expect(mockInsert).toHaveBeenCalled();

    // Percobaan ke-4 saat masih locked HARUS langsung ditolak bahkan jika PIN benar
    const r4 = await useSecurityStore.getState().verifyPin({
      storeId: 'store-uuid-1',
      inputPin: '1234',
      actionName: 'Diskon Khusus 30%',
      cashierName: 'Siti',
      ownerPins: [{ fullName: 'Pak Bambang', pinCode: '1234' }],
    });
    expect(r4.success).toBe(false);
    expect(r4.isLocked).toBe(true);
    expect(useSecurityStore.getState().getRemainingLockoutSeconds()).toBeGreaterThan(0);
  });

  test('PIN Lock Screen & Switch Staf: Mendeteksi role sesuai PIN & menerapkan lockout 3x salah', async () => {
    const ok = await useSecurityStore.getState().verifyStaffPinWithLockout({
      storeId: 'store-uuid-1',
      inputPin: '2222',
      staffList: DEFAULT_OFFLINE_STAFF,
      actionName: 'Buka Kunci Layar PIN',
    });
    expect(ok.success).toBe(true);
    expect(ok.matchedStaff?.role).toBe('kitchen');

    // Uji 3x salah di Lock Screen
    await useSecurityStore.getState().verifyStaffPinWithLockout({
      storeId: 'store-uuid-1',
      inputPin: '0000',
      staffList: DEFAULT_OFFLINE_STAFF,
    });
    await useSecurityStore.getState().verifyStaffPinWithLockout({
      storeId: 'store-uuid-1',
      inputPin: '0000',
      staffList: DEFAULT_OFFLINE_STAFF,
    });
    const locked = await useSecurityStore.getState().verifyStaffPinWithLockout({
      storeId: 'store-uuid-1',
      inputPin: '0000',
      staffList: DEFAULT_OFFLINE_STAFF,
    });
    expect(locked.isLocked).toBe(true);
    expect(locked.remainingSeconds).toBe(30);
  });

  test('Switch Staf via PIN tetap berhasil meski insert audit_logs gagal jaringan & mendukung PIN ter-trim', async () => {
    mockInsert.mockRejectedValueOnce(new Error('Network offline'));
    const staffWithWhitespace = DEFAULT_OFFLINE_STAFF.map((s) => ({
      ...s,
      pinCode: ` ${s.pinCode} `,
    }));
    const targetOwner = staffWithWhitespace.find((s) => s.role === 'owner')!;

    const res = await useSecurityStore.getState().verifyStaffPinWithLockout({
      storeId: 'store-uuid-1',
      inputPin: '1234',
      staffList: staffWithWhitespace,
      targetStaffId: targetOwner.id,
      actionName: 'Ganti Staf ke Owner',
    });

    expect(res.success).toBe(true);
    expect(res.matchedStaff?.id).toBe(targetOwner.id);
    expect(res.isLocked).toBe(false);
  });
});
