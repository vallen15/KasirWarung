const mockAlert = jest.fn();
jest.mock('react-native', () => {
  const { createReactNativeMock } = require('./helpers/rnTestHelpers');
  return createReactNativeMock({ alert: (...args: any[]) => mockAlert(...args) });
});

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  return {
    Ionicons: (props: any) => React.createElement('Ionicons', props),
  };
});

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const mockFrom = jest.fn();
jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: (...args: any[]) => mockFrom(...args),
    rpc: jest.fn(() => Promise.resolve({ error: null })),
    auth: { signOut: jest.fn(() => Promise.resolve({ error: null })) },
  },
}));

import React from 'react';
import { ManageScreen } from '../src/screens/ManageScreen';
import { useAuthStore } from '../src/store/useAuthStore';
import { usePosStore } from '../src/store/usePosStore';
import { useInventoryStore } from '../src/store/useInventoryStore';
import { INITIAL_INVENTORY, INITIAL_PRODUCTS, INITIAL_RECIPES } from '../src/constants/seedData';
import {
  findByTestId,
  findInputByPlaceholder,
  findPressableByText,
  getAllRenderedText,
  pressEl,
  renderScreen,
  typeInto,
} from './helpers/rnTestHelpers';

describe('UI Interaction Test — Halaman ManageScreen (4 Sub-Tab, Form CRUD & Validasi Edge-Case)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFrom.mockImplementation((table: string) => ({
      insert: () => ({
        select: () => ({
          single: () =>
            Promise.resolve({
              data:
                table === 'products'
                  ? {
                      id: 'p-new',
                      category_id: 'cat_makanan',
                      category_name: 'Makanan',
                      name: 'Soto Ayam Uji',
                      price: 20000,
                      description: '',
                      image_url: null,
                      is_available: true,
                    }
                  : {
                      id: 'ing-new',
                      name: 'Stok Soto Ayam Uji',
                      unit: 'pcs',
                      cost: 10000,
                      stock: 15,
                      min_stock: 5,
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
                  data:
                    table === 'staff_members'
                      ? {
                          id: 'st-owner',
                          store_id: 'store-1',
                          auth_user_id: 'u-1',
                          email: 'owner@deepos6.id',
                          full_name: '',
                          role: 'owner',
                          pin_code: '1234',
                          is_active: true,
                        }
                      : {
                          id: 'ayam_fillet',
                          name: 'Daging Ayam Fillet',
                          unit: 'g',
                          cost: 45,
                          stock: 2500,
                          min_stock: 200,
                        },
                  error: null,
                }),
            }),
          }),
          select: () => ({
            single: () =>
              Promise.resolve({
                data: {
                  id: 'store-1',
                  owner_id: 'u-1',
                  store_code: 'DP69D1',
                  name: '',
                  tax_rate: 10,
                },
                error: null,
              }),
          }),
        }),
      }),
      delete: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
    }));

    usePosStore.setState({
      products: INITIAL_PRODUCTS,
      categories: [
        { id: 'cat_makanan', name: 'Makanan', sortOrder: 1 },
        { id: 'cat_minuman', name: 'Minuman', sortOrder: 2 },
      ],
      tables: [{ id: 't1', name: 'Meja 01', isTakeaway: false, sortOrder: 1, isActive: true }],
      cart: [],
    });
    useInventoryStore.getState().hydrateInventory({
      inventory: INITIAL_INVENTORY,
      recipes: INITIAL_RECIPES,
      stockMutations: [],
    });
    useAuthStore.setState({
      store: {
        id: 'store-1',
        ownerId: 'u-1',
        storeCode: 'DP69D1',
        name: 'DeePOS Warung & Resto',
        tagline: 'Modern',
        address: 'Jl. Merdeka',
        phone: '081234',
        taxRate: 10,
        accentColor: '#10b981',
        logoInitials: 'DP',
        qrisNmid: 'ID123',
        orderCounter: 205,
      },
      staffList: [
        {
          id: 'st-owner',
          storeId: 'store-1',
          authUserId: 'u-1',
          email: 'owner@deepos6.id',
          fullName: 'Pak Bambang',
          role: 'owner',
          pinCode: '1234',
          isActive: true,
        },
      ],
      authStaff: {
        id: 'st-owner',
        storeId: 'store-1',
        authUserId: 'u-1',
        email: 'owner@deepos6.id',
        fullName: 'Pak Bambang',
        role: 'owner',
        pinCode: '1234',
        isActive: true,
      },
      activeStaff: {
        id: 'st-owner',
        storeId: 'store-1',
        authUserId: 'u-1',
        email: 'owner@deepos6.id',
        fullName: 'Pak Bambang',
        role: 'owner',
        pinCode: '1234',
        isActive: true,
      },
      colorMode: 'dark',
    });
  });

  test('Sub-tab Menu & Meja: klik + Menu Baru -> isi nama, harga, stok awal 15 -> klik Simpan', async () => {
    const tree = await renderScreen(<ManageScreen />);
    await pressEl(findByTestId(tree, 'btn-add-menu'));

    await typeInto(findByTestId(tree, 'input-prod-name'), 'Soto Ayam Uji');
    await typeInto(findByTestId(tree, 'input-prod-price'), '20000');
    await typeInto(findByTestId(tree, 'input-prod-stock'), '15');
    await pressEl(findByTestId(tree, 'btn-save-product'));

    expect(usePosStore.getState().products.some((p) => p.name === 'Soto Ayam Uji')).toBe(true);
  });

  test('Validasi Edit Menu [DEF-014]: updateProduct menolak nama kosong atau harga <= 0', async () => {
    const badName = await usePosStore.getState().updateProduct('store-1', 'p1', { name: '   ' });
    expect(badName.success).toBe(false);

    const badPrice = await usePosStore.getState().updateProduct('store-1', 'p1', { price: 0 });
    expect(badPrice.success).toBe(false);
  });

  test('Sub-tab Bahan: berpindah tab & klik +500 restock cepat memperbarui stok gudang', async () => {
    const tree = await renderScreen(<ManageScreen />);
    await pressEl(findPressableByText(tree, 'Bahan'));

    expect(getAllRenderedText(tree)).toContain('Gudang Bahan Baku');
    await pressEl(findPressableByText(tree, '+500'));
    expect(mockFrom).toHaveBeenCalledWith('ingredients');
  });

  test('Sub-tab Staf & PIN [DEF-016]: berpindah tab menampilkan staf & updateStaffMember menolak nama kosong', async () => {
    const tree = await renderScreen(<ManageScreen />);
    await pressEl(findPressableByText(tree, 'Staf & PIN'));
    expect(getAllRenderedText(tree)).toContain('Pak Bambang');

    const badStaff = await useAuthStore.getState().updateStaffMember('st-owner', { fullName: '   ' });
    expect(badStaff.success).toBe(false);
  });

  test('Sub-tab Toko & Tema [DEF-015]: menolak simpan jika Nama Warung dikosongkan & tombol Hapus Akun tampil', async () => {
    const tree = await renderScreen(<ManageScreen />);
    await pressEl(findPressableByText(tree, 'Toko & Tema'));

    const text = getAllRenderedText(tree);
    expect(text).toContain('Tampilan & Warna Tema');
    expect(text).toContain('Hapus Akun & Data Saya');

    // Kosongkan input Nama Warung (TextInput pertama di sub-tab Toko)
    const inputs = tree.root.findAll((n) => (n.type as any) === 'TextInput');
    await typeInto(inputs[0], '   ');
    await pressEl(findPressableByText(tree, 'Simpan Profil & Pengaturan'));

    expect(mockAlert).toHaveBeenCalledWith('Validasi', expect.stringContaining('Nama warung'));
    expect(mockFrom).not.toHaveBeenCalledWith('stores');
  });
});
