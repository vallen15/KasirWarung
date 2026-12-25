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

jest.mock('expo-print', () => ({
  printAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    rpc: jest.fn(() => Promise.resolve({ data: [{ order_id: 'ord-ui-1', order_code: '#ORD-300' }], error: null })),
    from: jest.fn(() => ({
      insert: jest.fn(() => ({ select: () => ({ single: () => Promise.resolve({ data: { id: 'b1', order_code: 'OPEN-1', table_name: 'Meja 01', subtotal: 22000, tax: 2200, total: 24200, cashier_name: 'Siti', kds_status: 'waiting', created_at: new Date().toISOString() }, error: null }) }) })),
      update: jest.fn(() => ({ eq: jest.fn(() => ({ eq: jest.fn(() => Promise.resolve({ error: null })) })) })),
      delete: jest.fn(() => ({ eq: jest.fn(() => ({ eq: jest.fn(() => Promise.resolve({ error: null })) })) })),
    })),
  },
}));

import React from 'react';
import { PosScreen } from '../src/screens/PosScreen';
import { PaymentModal } from '../src/components/pos/PaymentModal';
import { useAuthStore } from '../src/store/useAuthStore';
import { usePosStore } from '../src/store/usePosStore';
import { useInventoryStore } from '../src/store/useInventoryStore';
import { useShiftStore } from '../src/store/useShiftStore';
import { INITIAL_INVENTORY, INITIAL_PRODUCTS, INITIAL_RECIPES, INITIAL_SHIFT } from '../src/constants/seedData';
import {
  findByTestId,
  findInputByPlaceholder,
  findPressableByText,
  getAllRenderedText,
  pressEl,
  renderScreen,
  typeInto,
} from './helpers/rnTestHelpers';

describe('UI Interaction Test — Halaman PosScreen & PaymentModal (Cari Menu, Filter, Keranjang & Bayar)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePosStore.getState().resetPos();
    usePosStore.setState({
      products: INITIAL_PRODUCTS,
      categories: [
        { id: 'cat_makanan', name: 'Makanan', sortOrder: 1 },
        { id: 'cat_minuman', name: 'Minuman', sortOrder: 2 },
      ],
      cart: [],
      selectedCategory: 'semua',
    });
    useInventoryStore.getState().hydrateInventory({
      inventory: INITIAL_INVENTORY,
      recipes: INITIAL_RECIPES,
      stockMutations: [],
    });
    useShiftStore.setState({
      shift: { ...INITIAL_SHIFT, id: 'shift-1', isOpen: true },
    });
    useAuthStore.setState({
      store: {
        id: 'store-1',
        ownerId: 'u-1',
        storeCode: 'DP69D1',
        name: 'DeePOS Warung & Resto',
        tagline: '',
        address: '',
        phone: '',
        taxRate: 10,
        accentColor: '#10b981',
        logoInitials: 'DP',
        qrisNmid: 'ID123',
        orderCounter: 205,
      },
      activeStaff: {
        id: 'st-1',
        storeId: 'store-1',
        authUserId: 'u-1',
        email: 'kasir@deepos6.id',
        fullName: 'Siti Nurhaliza',
        role: 'cashier',
        pinCode: '1111',
        isActive: true,
      },
    });
  });

  test('Mengetik di kolom pencarian menyaring menu & tombol kategori Minuman menyaring katalog', async () => {
    const tree = await renderScreen(<PosScreen />);
    const searchInput = findInputByPlaceholder(tree, 'Cari menu');
    await typeInto(searchInput, 'Kopi');

    const filteredText = getAllRenderedText(tree);
    expect(filteredText).toContain('Es Kopi Susu Gula Aren');
    expect(filteredText).not.toContain('Ayam Geprek Sambal Bawang');

    await typeInto(searchInput, '');
    await pressEl(findPressableByText(tree, 'Minuman'));
    expect(usePosStore.getState().selectedCategory).toBe('Minuman');
  });

  test('Menekan kartu produk saat shift aktif menambah item ke keranjang & menampilkan bar Keranjang', async () => {
    const tree = await renderScreen(<PosScreen />);
    await pressEl(findPressableByText(tree, 'Ayam Geprek Sambal Bawang'));

    expect(usePosStore.getState().cart).toHaveLength(1);
    expect(getAllRenderedText(tree)).toContain('Keranjang');
  });

  test('Menekan kartu produk saat shift belum dibuka menampilkan Alert peringatan Buka Shift', async () => {
    useShiftStore.setState({ shift: { ...INITIAL_SHIFT, isOpen: false } });
    const tree = await renderScreen(<PosScreen />);
    await pressEl(findPressableByText(tree, 'Ayam Geprek Sambal Bawang'));

    expect(mockAlert).toHaveBeenCalledWith(
      'Shift Kasir Belum Dibuka',
      expect.any(String),
      expect.any(Array)
    );
    expect(usePosStore.getState().cart).toHaveLength(0);
  });

  test('PaymentModal: ketik Atas Nama, pilih Uang Pas & tekan Konfirmasi Bayar memanggil onConfirmPayment', async () => {
    const mockConfirm = jest.fn(() => Promise.resolve('#ORD-300'));
    const tree = await renderScreen(
      <PaymentModal
        visible={true}
        onClose={jest.fn()}
        currentTable="Meja 01"
        cashierName="Siti Nurhaliza"
        cart={[{ id: 'p1', name: 'Ayam Geprek Sambal Bawang', price: 22000, qty: 1, notes: '' }]}
        discountAmount={0}
        onConfirmPayment={mockConfirm}
      />
    );

    const nameInput = findInputByPlaceholder(tree, 'Pak Budi');
    await typeInto(nameInput, 'Pak Andi');
    await pressEl(findPressableByText(tree, 'Uang Pas'));
    await pressEl(findByTestId(tree, 'btn-confirm-payment'));

    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentMethod: 'cash',
        amountPaid: 24200,
        change: 0,
        customerName: 'Pak Andi',
      })
    );
  });
});
