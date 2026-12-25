jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const mockFrom = jest.fn();
jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: (...args: any[]) => mockFrom(...args),
    auth: {
      signOut: jest.fn(() => Promise.resolve({ error: null })),
    },
  },
}));

import fs from 'fs';
import path from 'path';
import { usePosStore } from '../src/store/usePosStore';
import { useAuthStore } from '../src/store/useAuthStore';
import { StaffMember, StoreProfile } from '../src/types/auth.types';

const BASE_STORE: StoreProfile = {
  id: 'store-manage-1',
  ownerId: 'u-owner',
  storeCode: 'DP69D1',
  name: 'Warung ByteStorm',
  tagline: 'Enak & Cepat',
  address: 'Jl. Kampus 1',
  phone: '0811111111',
  taxRate: 10,
  accentColor: '#10b981',
  logoInitials: 'WB',
  qrisNmid: 'ID99999',
  orderCounter: 205,
};

const BASE_STAFF: StaffMember[] = [
  {
    id: 's-owner',
    storeId: 'store-manage-1',
    authUserId: 'u-owner',
    email: 'owner@deepos6.id',
    fullName: 'Pak Bambang',
    role: 'owner',
    pinCode: '1234',
    isActive: true,
  },
  {
    id: 's-kasir',
    storeId: 'store-manage-1',
    authUserId: 'u-kasir',
    email: 'kasir@deepos6.id',
    fullName: 'Siti Nurhaliza',
    role: 'cashier',
    pinCode: '1111',
    isActive: true,
  },
];

describe('Halaman ManageScreen (Menu, Meja, Staf & PIN, Profil Toko) & RBAC Navigasi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePosStore.getState().resetPos();
    useAuthStore.setState({
      store: BASE_STORE,
      staffList: [...BASE_STAFF],
      authStaff: BASE_STAFF[0],
      activeStaff: BASE_STAFF[0],
    });
  });

  test('CRUD Kategori & Meja: validasi nama wajib, tambah & hapus berhasil sinkron state', async () => {
    const emptyCat = await usePosStore.getState().addCategory('store-manage-1', '   ');
    expect(emptyCat.success).toBe(false);

    const emptyTbl = await usePosStore.getState().addTable('store-manage-1', '');
    expect(emptyTbl.success).toBe(false);

    mockFrom.mockImplementation((table: string) => {
      if (table === 'categories') {
        return {
          insert: () => ({
            select: () => ({
              single: () =>
                Promise.resolve({ data: { id: 'cat-snack', name: 'Cemilan', sort_order: 3 }, error: null }),
            }),
          }),
          delete: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
        };
      }
      return {
        insert: () => ({
          select: () => ({
            single: () =>
              Promise.resolve({
                data: { id: 'tbl-vip', name: 'VIP 01', is_takeaway: false, sort_order: 6, is_active: true },
                error: null,
              }),
          }),
        }),
        delete: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
      };
    });

    const addCat = await usePosStore.getState().addCategory('store-manage-1', 'Cemilan');
    expect(addCat.success).toBe(true);
    expect(usePosStore.getState().categories.some((c) => c.id === 'cat-snack')).toBe(true);

    const delCat = await usePosStore.getState().deleteCategory('store-manage-1', 'cat-snack');
    expect(delCat.success).toBe(true);
    expect(usePosStore.getState().categories.some((c) => c.id === 'cat-snack')).toBe(false);

    const addTbl = await usePosStore.getState().addTable('store-manage-1', 'VIP 01', false);
    expect(addTbl.success).toBe(true);
    expect(usePosStore.getState().tables.some((t) => t.id === 'tbl-vip')).toBe(true);

    const delTbl = await usePosStore.getState().deleteTable('store-manage-1', 'tbl-vip');
    expect(delTbl.success).toBe(true);
    expect(usePosStore.getState().tables.some((t) => t.id === 'tbl-vip')).toBe(false);
  });

  test('CRUD Produk Menu: validasi harga > 0, auto-station BAR untuk Minuman, update & hapus menu', async () => {
    const badProd = await usePosStore.getState().addProduct('store-manage-1', {
      name: 'Teh',
      categoryName: 'Minuman',
      price: 0,
    });
    expect(badProd.success).toBe(false);

    mockFrom.mockReturnValue({
      insert: () => ({
        select: () => ({
          single: () =>
            Promise.resolve({
              data: {
                id: 'prod-matcha',
                category_id: 'cat_minuman',
                category_name: 'Minuman',
                name: 'Matcha Latte',
                price: 22000,
                description: 'Matcha Jepang',
                image_url: null,
                is_available: true,
              },
              error: null,
            }),
        }),
      }),
      update: () => ({
        eq: () => ({
          eq: () => ({
            select: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    id: 'prod-matcha',
                    category_id: 'cat_minuman',
                    category_name: 'Minuman',
                    name: 'Matcha Latte Premium',
                    price: 25000,
                    description: 'Matcha Jepang',
                    image_url: null,
                    is_available: true,
                  },
                  error: null,
                }),
            }),
          }),
        }),
      }),
      delete: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
    });

    const addRes = await usePosStore.getState().addProduct('store-manage-1', {
      name: 'Matcha Latte',
      categoryName: 'Minuman',
      price: 22000,
    });
    expect(addRes.success).toBe(true);
    expect(addRes.product?.station).toBe('bar');

    const updRes = await usePosStore.getState().updateProduct('store-manage-1', 'prod-matcha', {
      name: 'Matcha Latte Premium',
      price: 25000,
    });
    expect(updRes.success).toBe(true);
    expect(usePosStore.getState().products.find((p) => p.id === 'prod-matcha')?.price).toBe(25000);

    const delRes = await usePosStore.getState().deleteProduct('store-manage-1', 'prod-matcha');
    expect(delRes.success).toBe(true);
    expect(usePosStore.getState().products.some((p) => p.id === 'prod-matcha')).toBe(false);
  });

  test('CRUD Staf & PIN: tolak PIN non-4-digit, tolak PIN duplikat, blokir hapus akun sendiri', async () => {
    // PIN tidak 4 digit
    const badPin = await useAuthStore.getState().addStaffMember({
      fullName: 'Rudi',
      role: 'cashier',
      pinCode: '12a',
    });
    expect(badPin.success).toBe(false);
    expect(badPin.message).toContain('4 digit');

    // PIN duplikat dengan Siti (1111)
    const dupPin = await useAuthStore.getState().addStaffMember({
      fullName: 'Rudi',
      role: 'cashier',
      pinCode: '1111',
    });
    expect(dupPin.success).toBe(false);
    expect(dupPin.message).toContain('unik');

    // Blokir hapus akun sendiri (s-owner)
    const selfDel = await useAuthStore.getState().deleteStaffMember('s-owner');
    expect(selfDel.success).toBe(false);
    expect(selfDel.message).toContain('akun Anda sendiri');

    // Tambah staf baru valid
    mockFrom.mockReturnValue({
      insert: () => ({
        select: () => ({
          single: () =>
            Promise.resolve({
              data: {
                id: 's-baru',
                store_id: 'store-manage-1',
                auth_user_id: null,
                email: 'rudi@warung.id',
                full_name: 'Rudi Hartono',
                role: 'kitchen',
                pin_code: '3333',
                is_active: true,
              },
              error: null,
            }),
        }),
      }),
      delete: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
    });

    const addOk = await useAuthStore.getState().addStaffMember({
      fullName: 'Rudi Hartono',
      role: 'kitchen',
      pinCode: '3333',
      email: 'RUDI@WARUNG.ID',
    });
    expect(addOk.success).toBe(true);
    expect(useAuthStore.getState().staffList.some((s) => s.id === 's-baru')).toBe(true);

    const delOk = await useAuthStore.getState().deleteStaffMember('s-baru');
    expect(delOk.success).toBe(true);
    expect(useAuthStore.getState().staffList.some((s) => s.id === 's-baru')).toBe(false);
  });

  test('updateStoreProfile menormalisasi logoInitials maksimal 3 huruf kapital & memperbarui profil toko', async () => {
    const mockUpdate = jest.fn(() => ({
      eq: () => ({
        select: () => ({
          single: () =>
            Promise.resolve({
              data: {
                id: 'store-manage-1',
                owner_id: 'u-owner',
                store_code: 'DP69D1',
                name: 'Warung Maju Jaya',
                tagline: 'Buka 24 Jam',
                address: 'Jl. Baru 88',
                phone: '0899999',
                tax_rate: 11,
                accent_color: '#0ea5e9',
                logo_initials: 'WMJ',
                qris_nmid: 'ID77777',
                order_counter: 205,
              },
              error: null,
            }),
        }),
      }),
    }));
    mockFrom.mockReturnValue({ update: mockUpdate });

    const res = await useAuthStore.getState().updateStoreProfile({
      name: '  Warung Maju Jaya ',
      taxRate: 11,
      logoInitials: 'wmj99',
      accentColor: '#0ea5e9',
    });

    expect(res.success).toBe(true);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Warung Maju Jaya',
        tax_rate: 11,
        logo_initials: 'WMJ',
      })
    );
    expect(useAuthStore.getState().store?.taxRate).toBe(11);
  });

  test('BottomTabNavigator.tsx menerapkan kontrol akses RBAC yang benar untuk Owner, Kasir, dan Dapur', () => {
    const navPath = path.resolve(__dirname, '../src/navigation/BottomTabNavigator.tsx');
    const src = fs.readFileSync(navPath, 'utf8');
    expect(src).toContain("const canSeePos = role === 'owner' || role === 'cashier';");
    expect(src).toContain("const canSeeKds = role === 'owner' || role === 'kitchen';");
    expect(src).toContain("const canSeeHpp = role === 'owner';");
    expect(src).toContain("const canSeeReport = role === 'owner';");
    expect(src).toContain("const canSeeShift = role === 'owner' || role === 'cashier';");
    expect(src).toContain("const canSeeManage = role === 'owner';");
    expect(src).toContain('useSafeAreaInsets');
  });
});
