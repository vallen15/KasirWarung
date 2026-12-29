jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const mockSignInWithPassword = jest.fn();
const mockSignUp = jest.fn();
const mockGetUser = jest.fn();
const mockSignOut = jest.fn((..._args: any[]) => Promise.resolve({ error: null }));
const mockRpc = jest.fn();
const mockFrom = jest.fn();

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: (...args: any[]) => mockSignInWithPassword(...args),
      signUp: (...args: any[]) => mockSignUp(...args),
      getUser: (...args: any[]) => mockGetUser(...args),
      signOut: (...args: any[]) => mockSignOut(...args),
      resetPasswordForEmail: jest.fn(() => Promise.resolve({ error: null })),
    },
    rpc: (...args: any[]) => mockRpc(...args),
    from: (...args: any[]) => mockFrom(...args),
  },
}));

import fs from 'fs';
import path from 'path';
import { useAuthStore } from '../src/store/useAuthStore';
import { StaffMember, StoreProfile } from '../src/types/auth.types';

const SAMPLE_STORE: StoreProfile = {
  id: 'store-01',
  ownerId: 'user-owner',
  storeCode: 'DP69D1',
  name: 'DeePOS Warung & Resto',
  tagline: 'Kasir Warung Modern',
  address: 'Jl. Merdeka 10',
  phone: '08123456789',
  taxRate: 10,
  accentColor: '#10b981',
  logoInitials: 'DP',
  qrisNmid: 'ID102030',
  orderCounter: 210,
};

const STAFF_LIST: StaffMember[] = [
  {
    id: 'st-owner',
    storeId: 'store-01',
    authUserId: 'user-owner',
    email: 'owner@deepos6.id',
    fullName: 'Pak Bambang',
    role: 'owner',
    pinCode: '1234',
    isActive: true,
  },
  {
    id: 'st-kasir',
    storeId: 'store-01',
    authUserId: 'user-kasir',
    email: 'kasir@deepos6.id',
    fullName: 'Siti Nurhaliza',
    role: 'cashier',
    pinCode: '1111',
    isActive: true,
  },
  {
    id: 'st-dapur',
    storeId: 'store-01',
    authUserId: 'user-dapur',
    email: 'dapur@deepos6.id',
    fullName: 'Chef Agus',
    role: 'kitchen',
    pinCode: '2222',
    isActive: true,
  },
  {
    id: 'st-inactive',
    storeId: 'store-01',
    authUserId: null,
    email: null,
    fullName: 'Ex Kasir',
    role: 'cashier',
    pinCode: '9999',
    isActive: false,
  },
];

describe('Halaman AuthScreen & Manajemen Multi-Role Autentikasi (useAuthStore)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      isPinLocked: false,
      session: null,
      user: null,
      isInitialized: true,
      isLoading: false,
      store: null,
      staffList: [],
      authStaff: null,
      activeStaff: null,
      colorMode: 'dark',
      pendingOnboarding: null,
    });
  });

  test('signInWithEmail gagal mengembalikan pesan error Supabase dan mereset isLoading=false', async () => {
    mockSignInWithPassword.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: { message: 'Invalid login credentials' },
    });

    const res = await useAuthStore.getState().signInWithEmail('  salah@deepos6.id  ', 'wrong');
    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: 'salah@deepos6.id',
      password: 'wrong',
    });
    expect(res.success).toBe(false);
    expect(res.message).toContain('Invalid login credentials');
    expect(useAuthStore.getState().isLoading).toBe(false);
  });

  test('signInWithEmail sukses memuat store context & profil staf Owner', async () => {
    mockSignInWithPassword.mockResolvedValueOnce({
      data: {
        session: { access_token: 'tok' },
        user: { id: 'user-owner', email: 'owner@deepos6.id' },
      },
      error: null,
    });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'stores') {
        return {
          select: () => ({
            order: () => ({
              limit: () =>
                Promise.resolve({
                  data: [
                    {
                      id: 'store-01',
                      owner_id: 'user-owner',
                      store_code: 'DP69D1',
                      name: 'DeePOS Warung & Resto',
                      tax_rate: 10,
                    },
                  ],
                  error: null,
                }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            order: () =>
              Promise.resolve({
                data: [
                  {
                    id: 'st-owner',
                    store_id: 'store-01',
                    auth_user_id: 'user-owner',
                    email: 'owner@deepos6.id',
                    full_name: 'Pak Bambang',
                    role: 'owner',
                    pin_code: '1234',
                    is_active: true,
                  },
                ],
                error: null,
              }),
          }),
        }),
      };
    });

    const res = await useAuthStore.getState().signInWithEmail('owner@deepos6.id', 'DeePOS2026!');
    expect(res.success).toBe(true);
    expect(useAuthStore.getState().store?.storeCode).toBe('DP69D1');
    expect(useAuthStore.getState().activeStaff?.role).toBe('owner');
    expect(useAuthStore.getState().isLoading).toBe(false);
  });

  test('signUpOwner menyimpan pendingOnboarding jika verifikasi email diperlukan', async () => {
    mockSignUp.mockResolvedValueOnce({
      data: { session: null, user: { id: 'u-new' } },
      error: null,
    });

    const res = await useAuthStore.getState().signUpOwner({
      email: 'baru@warung.id',
      password: 'Password123!',
      storeName: '  Warung Nusantara  ',
      ownerName: '  Budi Santoso  ',
      ownerPin: '5678',
      seedDemo: true,
    });

    expect(res.success).toBe(true);
    expect(res.needsEmailVerification).toBe(true);
    expect(useAuthStore.getState().pendingOnboarding).toEqual({
      type: 'owner',
      storeName: 'Warung Nusantara',
      ownerName: 'Budi Santoso',
      ownerPin: '5678',
      seedDemo: true,
    });
  });

  test('signUpOrJoinAsStaff menormalisasi kode toko menjadi UPPERCASE saat butuh verifikasi email', async () => {
    mockSignUp.mockResolvedValueOnce({
      data: { session: null, user: { id: 'u-staff' } },
      error: null,
    });

    const res = await useAuthStore.getState().signUpOrJoinAsStaff({
      email: 'staf@warung.id',
      password: 'Password123!',
      storeCode: ' dp69d1 ',
      pinCode: ' 1111 ',
    });

    expect(res.success).toBe(true);
    expect(res.needsEmailVerification).toBe(true);
    expect(useAuthStore.getState().pendingOnboarding).toEqual({
      type: 'staff',
      storeCode: 'DP69D1',
      pinCode: '1111',
    });
  });

  test('switchActiveStaff menegakkan keamanan RBAC: non-owner dilarang naik ke role Owner', () => {
    useAuthStore.getState().setStaffContext({
      store: SAMPLE_STORE,
      staffList: STAFF_LIST,
      authStaff: STAFF_LIST[1], // Kasir
    });

    const escalate = useAuthStore.getState().switchActiveStaff('st-owner', '1234');
    expect(escalate.success).toBe(false);
    expect(escalate.message).toContain('bukan Owner');

    // Kasir -> Dapur dengan PIN salah ditolak
    const wrongPin = useAuthStore.getState().switchActiveStaff('st-dapur', '0000');
    expect(wrongPin.success).toBe(false);
    expect(wrongPin.message).toContain('PIN Staf salah');

    // Kasir -> Dapur dengan PIN benar (2222) disetujui
    const okSwitch = useAuthStore.getState().switchActiveStaff('st-dapur', '2222');
    expect(okSwitch.success).toBe(true);
    expect(useAuthStore.getState().activeStaff?.id).toBe('st-dapur');

    // Profil staf nonaktif ditolak
    const inactiveSwitch = useAuthStore.getState().switchActiveStaff('st-inactive', '9999');
    expect(inactiveSwitch.success).toBe(false);
  });

  test('Owner dapat berpindah ke profil Kasir/Dapur dan kembali ke Owner dengan PIN Owner', () => {
    useAuthStore.getState().setStaffContext({
      store: SAMPLE_STORE,
      staffList: STAFF_LIST,
      authStaff: STAFF_LIST[0], // Owner
    });

    // Owner -> Kasir langsung tanpa PIN
    const toKasir = useAuthStore.getState().switchActiveStaff('st-kasir');
    expect(toKasir.success).toBe(true);
    expect(useAuthStore.getState().activeStaff?.role).toBe('cashier');

    // Kasir -> Owner kembali WAJIB PIN Owner (1234)
    const backNoPin = useAuthStore.getState().switchActiveStaff('st-owner');
    expect(backNoPin.success).toBe(false);

    const backWithPin = useAuthStore.getState().switchActiveStaff('st-owner', '1234');
    expect(backWithPin.success).toBe(true);
    expect(useAuthStore.getState().activeStaff?.role).toBe('owner');
  });

  test('setPinLocked, setActiveStaffDirect, dan setColorMode memperbarui state dengan benar', () => {
    useAuthStore.getState().setPinLocked(true);
    expect(useAuthStore.getState().isPinLocked).toBe(true);

    useAuthStore.getState().setActiveStaffDirect(STAFF_LIST[2]);
    expect(useAuthStore.getState().activeStaff?.id).toBe('st-dapur');
    expect(useAuthStore.getState().isPinLocked).toBe(false);

    useAuthStore.getState().setColorMode('light');
    expect(useAuthStore.getState().colorMode).toBe('light');
  });

  test('AuthScreen.tsx memiliki mode Login, Lupa Password, Daftar Owner, Gabung Staf, dan Toggle Mata Password', () => {
    const authPath = path.resolve(__dirname, '../src/screens/AuthScreen.tsx');
    const src = fs.readFileSync(authPath, 'utf8');
    expect(src).toContain('Lupa Password');
    expect(src).toContain('eye-off-outline');
    expect(src).toContain('eye-outline');
    expect(src).toContain('signInWithEmail');
    expect(src).toContain('signUpOwner');
    expect(src).toContain('signUpOrJoinAsStaff');
  });
});
