const mockAlert = jest.fn((..._args: any[]) => {});
const mockShare = jest.fn((..._args: any[]) => Promise.resolve({ action: 'sharedAction' }));
const mockOpenURL = jest.fn((..._args: any[]) => Promise.resolve());

jest.mock('react-native', () => {
  const { createReactNativeMock } = require('./helpers/rnTestHelpers');
  return createReactNativeMock({
    alert: (...args: any[]) => mockAlert(...args),
    share: (...args: any[]) => mockShare(...args),
    openURL: (...args: any[]) => mockOpenURL(...args),
  });
});

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  return {
    Ionicons: (props: any) => React.createElement('Ionicons', props),
  };
});

const mockPrintAsync = jest.fn((_arg?: any) => Promise.resolve());
jest.mock('expo-print', () => ({
  printAsync: (arg: any) => mockPrintAsync(arg),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      update: jest.fn(() => ({ eq: jest.fn(() => ({ eq: jest.fn(() => Promise.resolve({ error: null })) })) })),
      select: jest.fn(() => ({ eq: jest.fn(() => ({ eq: jest.fn(() => ({ single: () => Promise.resolve({ data: { cash_sales: 0, qris_sales: 0 } }) })) })) })),
      insert: jest.fn(() => Promise.resolve({ error: null })),
    })),
  },
}));

import React from 'react';
import { ReportScreen } from '../src/screens/ReportScreen';
import { useAuthStore } from '../src/store/useAuthStore';
import { usePosStore } from '../src/store/usePosStore';
import { useInventoryStore } from '../src/store/useInventoryStore';
import { useShiftStore } from '../src/store/useShiftStore';
import { INITIAL_INVENTORY, INITIAL_RECIPES, INITIAL_SHIFT } from '../src/constants/seedData';
import {
  findPressableByText,
  getAllRenderedText,
  pressEl,
  renderScreen,
} from './helpers/rnTestHelpers';

describe('UI Interaction Test — Halaman ReportScreen (Filter Periode, Cetak PDF, Share WA, AI & Piutang)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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
        qrisNmid: '',
        orderCounter: 205,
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
    });
    usePosStore.setState({
      completedOrders: [
        {
          id: 'ord-today',
          orderCode: '#ORD-10',
          table: 'Meja 01',
          items: [{ id: 'p1', name: 'Ayam Geprek Sambal Bawang', price: 22000, qty: 2, notes: '', recipeId: 'rec_ayam_geprek' }],
          subtotal: 44000,
          tax: 4400,
          total: 48400,
          paymentMethod: 'cash',
          amountPaid: 50000,
          change: 1600,
          cashier: 'Siti',
          createdAt: new Date().toISOString(),
        },
        {
          id: 'ord-debt',
          orderCode: 'KASBON-11',
          table: 'Meja 02',
          items: [{ id: 'p3', name: 'Es Kopi Susu Gula Aren', price: 18000, qty: 1, notes: '', recipeId: 'rec_kopi_susu' }],
          subtotal: 18000,
          tax: 1800,
          total: 19800,
          paymentMethod: 'debt',
          amountPaid: 0,
          change: 0,
          cashier: 'Siti',
          customerName: 'Pak RT',
          isDebt: true,
          isSettled: false,
          createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(), // 10 hari lalu
        },
      ],
    });
  });

  test('Tombol filter periode (Hari Ini -> Semua) memperbarui omzet & tombol Analisis AI menampilkan rekomendasi', async () => {
    const tree = await renderScreen(<ReportScreen />);
    expect(getAllRenderedText(tree)).toContain('Rp 48.400');

    await pressEl(findPressableByText(tree, 'Semua'));
    expect(getAllRenderedText(tree)).toContain('Rp 68.200');

    await pressEl(findPressableByText(tree, 'Analisis AI'));
    const afterAi = getAllRenderedText(tree);
    expect(afterAi).toContain('STATUS:');
    expect(afterAi).toContain('Rekomendasi Aksi AI:');
  });

  test('Tombol Cetak PDF & Share WhatsApp memanggil expo-print dan Share API', async () => {
    const tree = await renderScreen(<ReportScreen />);
    await pressEl(findPressableByText(tree, 'Cetak PDF'));
    expect(mockPrintAsync).toHaveBeenCalledTimes(1);

    await pressEl(findPressableByText(tree, 'Share WhatsApp'));
    expect(mockShare).toHaveBeenCalledTimes(1);
  });

  test('Tombol Lunasi Tunai pada daftar Piutang / Kasbon melunasi hutang pelanggan', async () => {
    const tree = await renderScreen(<ReportScreen />);
    expect(getAllRenderedText(tree)).toContain('Piutang / Kasbon Belum Lunas (1)');

    await pressEl(findPressableByText(tree, 'Lunasi Tunai'));
    expect(mockAlert).toHaveBeenCalledWith('Piutang Dilunasi', expect.any(String));
    const settled = usePosStore.getState().completedOrders.find((o) => o.id === 'ord-debt');
    expect(settled?.isDebt).toBe(false);
    expect(settled?.isSettled).toBe(true);
  });
});
