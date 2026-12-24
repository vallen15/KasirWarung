jest.mock('react-native', () => ({
  View: 'View',
  Text: 'Text',
  Pressable: 'Pressable',
  ActivityIndicator: 'ActivityIndicator',
  StyleSheet: { create: (s: any) => s },
  Platform: { OS: 'android' },
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const mockQueryResult = { data: null as any, error: { message: 'Network unavailable' } };

const createChain = () => {
  const chain: any = {
    select: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    order: jest.fn(() => chain),
    limit: jest.fn(() => Promise.resolve(mockQueryResult)),
    then: (resolve: any, reject: any) => Promise.resolve(mockQueryResult).then(resolve, reject),
  };
  return chain;
};

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => createChain()),
    removeChannel: jest.fn(),
  },
}));

import fs from 'fs';
import path from 'path';
import { ErrorBoundary } from '../src/components/common/ErrorBoundary';
import { clearSessionStores, fetchAndHydrateStore } from '../src/services/syncService';
import { usePosStore } from '../src/store/usePosStore';
import { useKdsStore } from '../src/store/useKdsStore';

const ROOT = path.resolve(__dirname, '..');

describe('Tahap 2 Ketahanan Produksi: ErrorBoundary, Anti-Wipe Offline, Clear Session & Splash Logo', () => {
  test('ErrorBoundary.getDerivedStateFromError menangkap error dengan aman tanpa crash', () => {
    const nextState = ErrorBoundary.getDerivedStateFromError(new Error('Render crash simulasi'));
    expect(nextState.hasError).toBe(true);
    expect(nextState.errorMessage).toContain('Render crash simulasi');
  });

  test('fetchAndHydrateStore TIDAK menimpa data layar saat jaringan Supabase terputus', async () => {
    usePosStore.getState().hydratePos({
      products: [
        {
          id: 'p1',
          name: 'Nasi Goreng',
          price: 22000,
          category: 'Makanan',
          isAvailable: true,
          recipeId: 'p1',
        },
      ],
      categories: [{ id: 'c1', name: 'Makanan', sortOrder: 1 }],
      tables: [{ id: 't1', name: 'Meja 01', isTakeaway: false, sortOrder: 1, isActive: true }],
      completedOrders: [],
      openBills: [],
      orderCounter: 205,
    });

    await expect(fetchAndHydrateStore('store-offline-test')).rejects.toThrow(
      'Network unavailable'
    );

    // Data menu sebelumnya harus tetap utuh (tidak hilang menjadi array kosong)
    expect(usePosStore.getState().products).toHaveLength(1);
    expect(usePosStore.getState().products[0].name).toBe('Nasi Goreng');
  });

  test('clearSessionStores membersihkan seluruh cache POS & KDS saat Sign Out', () => {
    usePosStore.getState().hydratePos({
      products: [
        {
          id: 'p1',
          name: 'Ayam Geprek',
          price: 25000,
          category: 'Makanan',
          isAvailable: true,
          recipeId: 'p1',
        },
      ],
      categories: [],
      tables: [],
      completedOrders: [],
      openBills: [],
      orderCounter: 210,
    });
    useKdsStore.getState().hydrateKds(
      [
        {
          id: 'k1',
          table: 'Meja 01',
          createdAt: Date.now(),
          status: 'waiting',
          items: [{ name: 'Ayam Geprek', qty: 1, notes: '', station: 'kitchen' }],
        },
      ],
      []
    );

    clearSessionStores();

    expect(usePosStore.getState().products).toHaveLength(0);
    expect(usePosStore.getState().cart).toHaveLength(0);
    expect(useKdsStore.getState().orders).toHaveLength(0);
  });

  test('app.json memiliki konfigurasi splash Android yang aman & valid (backgroundColor)', () => {
    const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
    const splashPlugin = (appJson.expo.plugins || []).find(
      (p: any) => Array.isArray(p) && p[0] === 'expo-splash-screen'
    );
    const splashBg = splashPlugin?.[1]?.backgroundColor ?? appJson.expo.splash?.backgroundColor;
    expect(splashBg).toBe('#090e1a');
    expect(fs.existsSync(path.join(ROOT, appJson.expo.icon))).toBe(true);
  });
});
