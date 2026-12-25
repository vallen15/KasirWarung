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
    from: jest.fn(() => ({
      update: jest.fn(() => ({ eq: jest.fn(() => Promise.resolve({ error: null })) })),
      insert: jest.fn(() => Promise.resolve({ error: null })),
    })),
  },
}));

import React from 'react';
import TestRenderer from 'react-test-renderer';
import { KdsScreen } from '../src/screens/KdsScreen';
import { useKdsStore } from '../src/store/useKdsStore';
import { useAuthStore } from '../src/store/useAuthStore';
import { useInventoryStore } from '../src/store/useInventoryStore';
import { INITIAL_INVENTORY, INITIAL_RECIPES } from '../src/constants/seedData';
import {
  findPressableByText,
  getAllRenderedText,
  pressEl,
  renderScreen,
} from './helpers/rnTestHelpers';

describe('UI Interaction Test — Halaman KdsScreen (Filter Stasiun, Status, Mulai Masak, Batal & Recall)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useKdsStore.getState().resetKds();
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
        id: 'st-dapur',
        storeId: 'store-1',
        authUserId: 'u-3',
        email: 'dapur@deepos6.id',
        fullName: 'Chef Agus',
        role: 'kitchen',
        pinCode: '2222',
        isActive: true,
      },
    });

    const now = Date.now();
    useKdsStore.getState().hydrateKds(
      [
        {
          id: 'ord-food',
          orderCode: '#ORD-101',
          table: 'Meja 01',
          createdAt: now - 120000,
          status: 'waiting',
          items: [{ name: 'Ayam Geprek Sambal Bawang', qty: 1, notes: 'Pedas', station: 'kitchen' }],
        },
        {
          id: 'ord-drink',
          orderCode: '#ORD-102',
          table: 'Meja 02',
          createdAt: now - 60000,
          status: 'cooking',
          items: [{ name: 'Es Kopi Susu Gula Aren', qty: 2, notes: 'Less sugar', station: 'bar' }],
        },
      ],
      [
        {
          id: 'ord-done',
          orderCode: '#ORD-099',
          table: 'Meja 05',
          createdAt: now - 900000,
          completedAt: now - 600000,
          status: 'ready',
          items: [{ name: 'Nasi Goreng', qty: 1, notes: '', station: 'kitchen' }],
        },
      ]
    );
  });

  test('Tombol filter stasiun (Dapur Makanan / Bar Minuman / Semua Stasiun) menyaring tiket dengan benar', async () => {
    const tree = await renderScreen(<KdsScreen />);

    await pressEl(findPressableByText(tree, 'Dapur Makanan'));
    expect(getAllRenderedText(tree)).toContain('Ayam Geprek Sambal Bawang');
    expect(getAllRenderedText(tree)).not.toContain('Es Kopi Susu Gula Aren');

    await pressEl(findPressableByText(tree, 'Bar Minuman'));
    expect(getAllRenderedText(tree)).toContain('Es Kopi Susu Gula Aren');
    expect(getAllRenderedText(tree)).not.toContain('Ayam Geprek Sambal Bawang');

    await pressEl(findPressableByText(tree, 'Semua Stasiun'));
    expect(getAllRenderedText(tree)).toContain('Ayam Geprek Sambal Bawang');
    expect(getAllRenderedText(tree)).toContain('Es Kopi Susu Gula Aren');
  });

  test('Menekan tombol Mulai Memasak memindahkan status tiket waiting -> cooking', async () => {
    const tree = await renderScreen(<KdsScreen />);
    await pressEl(findPressableByText(tree, 'Mulai Memasak'));

    const updated = useKdsStore.getState().orders.find((o) => o.id === 'ord-food');
    expect(updated?.status).toBe('cooking');
  });

  test('Menekan tombol Batalkan Pesanan memunculkan konfirmasi dan membatalkan pesanan saat Ya, Batalkan ditekan', async () => {
    const tree = await renderScreen(<KdsScreen />);
    await pressEl(findPressableByText(tree, 'Batalkan'));

    expect(mockAlert).toHaveBeenCalledWith(
      'Batalkan Pesanan Dapur?',
      expect.any(String),
      expect.any(Array)
    );

    // Simulasikan pengguna menekan tombol "Ya, Batalkan" pada dialog Alert
    const confirmButtons = mockAlert.mock.calls[0][2];
    const yesBtn = confirmButtons.find((b: any) => b.text === 'Ya, Batalkan');
    await TestRenderer.act(async () => {
      yesBtn.onPress();
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(useKdsStore.getState().orders.some((o) => o.id === 'ord-food')).toBe(false);
    expect(useKdsStore.getState().completedHistory[0].isCancelled).toBe(true);
  });

  test('Menekan tab Riwayat / Recall menampilkan tiket selesai dan tombol Recall mengembalikannya ke aktif', async () => {
    const tree = await renderScreen(<KdsScreen />);
    await pressEl(findPressableByText(tree, 'Riwayat / Recall'));

    expect(getAllRenderedText(tree)).toContain('#ORD-099');
    await pressEl(findPressableByText(tree, 'Recall ke Antrean Aktif'));

    expect(useKdsStore.getState().orders.some((o) => o.id === 'ord-done')).toBe(true);
  });
});
