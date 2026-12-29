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

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      update: jest.fn(() => ({ eq: jest.fn(() => ({ eq: jest.fn(() => Promise.resolve({ error: null })) })) })),
      upsert: jest.fn(() => Promise.resolve({ error: null })),
      insert: jest.fn(() => ({ select: () => ({ single: () => Promise.resolve({ data: { id: 'i1', name: 'Keju', unit: 'g', cost: 100, stock: 500, min_stock: 100 }, error: null }) }) })),
      delete: jest.fn(() => ({ eq: jest.fn(() => ({ eq: jest.fn(() => ({ eq: jest.fn(() => Promise.resolve({ error: null })) })) })) })),
    })),
  },
}));

import React from 'react';
import { HppCalculatorScreen } from '../src/screens/HppCalculatorScreen';
import { useAuthStore } from '../src/store/useAuthStore';
import { useInventoryStore } from '../src/store/useInventoryStore';
import { usePosStore } from '../src/store/usePosStore';
import { INITIAL_INVENTORY, INITIAL_RECIPES } from '../src/constants/seedData';
import {
  findByTestId,
  findPressableByText,
  getAllRenderedText,
  pressEl,
  renderScreen,
} from './helpers/rnTestHelpers';

describe('UI Interaction Test — Halaman HppCalculatorScreen (Resep, Target Margin, Bahan Baru & AI HPP)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePosStore.getState().resetPos();
    useInventoryStore.getState().hydrateInventory({
      inventory: INITIAL_INVENTORY,
      recipes: INITIAL_RECIPES,
      stockMutations: [],
    });
    useInventoryStore.getState().setActiveRecipeKey('rec_ayam_geprek');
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
    });
  });

  test('Merender KPI HPP Ayam Geprek (Rp 10.990, 50.0%) & kartu AI Optimizer HPP & Prediksi Belanja', async () => {
    const tree = await renderScreen(<HppCalculatorScreen />);
    const text = getAllRenderedText(tree);
    expect(text).toContain('Rp 10.990');
    expect(text).toContain('50.0%');
    expect(text).toContain('AI Optimizer HPP & Prediksi Belanja');
  });

  test('Menekan chip menu lain mengubah resep aktif & memperbarui tampilan HPP', async () => {
    const tree = await renderScreen(<HppCalculatorScreen />);
    await pressEl(findPressableByText(tree, 'Es Kopi Susu Gula Aren'));

    expect(useInventoryStore.getState().activeRecipeKey).toBe('rec_kopi_susu');
    expect(getAllRenderedText(tree)).toContain('Resep: Es Kopi Susu Gula Aren');
  });

  test('Menekan tombol Target Margin 60% lalu klik Terapkan Harga memperbarui harga jual resep & POS', async () => {
    const tree = await renderScreen(<HppCalculatorScreen />);
    await pressEl(findPressableByText(tree, '60%'));
    await pressEl(findPressableByText(tree, 'Terapkan Harga'));

    // HPP 10.990 / (1 - 0.6) = 27.475 -> dibulatkan ke kelipatan 500 = 27.500
    expect(useInventoryStore.getState().recipes.rec_ayam_geprek.sellingPrice).toBe(27500);
    expect(mockAlert).toHaveBeenCalledWith('Harga Jual Diperbarui', expect.stringContaining('Rp 27.500'));
  });

  test('Menekan tombol + Bahan Baru (btn-add-ingredient) membuka modal Tambah Bahan Baku', async () => {
    const tree = await renderScreen(<HppCalculatorScreen />);
    await pressEl(findByTestId(tree, 'btn-add-ingredient'));

    expect(getAllRenderedText(tree)).toContain('Tambah Bahan Baku');
  });
});
