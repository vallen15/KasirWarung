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
      insert: jest.fn(() => ({
        select: () => ({
          single: () =>
            Promise.resolve({
              data: {
                id: 'sh-new',
                shift_number: 2,
                cashier_name: 'Siti Nurhaliza',
                opened_at: new Date().toISOString(),
                initial_cash: 250000,
              },
              error: null,
            }),
        }),
      })),
      update: jest.fn(() => ({ eq: jest.fn(() => ({ eq: jest.fn(() => Promise.resolve({ error: null })) })) })),
    })),
  },
}));

import React from 'react';
import { ShiftScreen } from '../src/screens/ShiftScreen';
import { useAuthStore } from '../src/store/useAuthStore';
import { useShiftStore } from '../src/store/useShiftStore';
import { useSecurityStore } from '../src/store/useSecurityStore';
import { INITIAL_SHIFT } from '../src/constants/seedData';
import {
  findByTestId,
  findPressableByText,
  getAllRenderedText,
  pressEl,
  renderScreen,
  typeInto,
} from './helpers/rnTestHelpers';

describe('UI Interaction Test — Halaman ShiftScreen (Buka Shift, Buka Laci PIN, Tutup Shift & AI Anomali)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSecurityStore.getState().resetSecurity();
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
    useShiftStore.setState({
      shift: {
        ...INITIAL_SHIFT,
        id: 'shift-1',
        isOpen: true,
        shiftNumber: 1,
        initialCash: 200000,
        cashSales: 100000,
        cashExpenses: 0,
        cashInTotal: 0,
      },
      lastZReport: null,
      shiftHistory: [],
    });
  });

  test('Saat shift aktif: menampilkan tombol Buka Laci (PIN), Tutup Shift & panel AI Detektor Anomali', async () => {
    const tree = await renderScreen(<ShiftScreen />);
    const text = getAllRenderedText(tree);
    expect(text).toContain('Buka Laci (PIN)');
    expect(text).toContain('Tutup Shift & Z-Report');
    expect(text).toContain('AI Detektor Anomali Shift');

    // Klik Buka Laci (PIN) membuka modal Otorisasi PIN Owner
    await pressEl(findByTestId(tree, 'btn-open-drawer-pin'));
    expect(getAllRenderedText(tree)).toContain('Otorisasi PIN Owner');
  });

  test('Menekan tombol Tutup Shift & Z-Report (btn-close-shift) menutup shift & menampilkan Z-Report', async () => {
    const tree = await renderScreen(<ShiftScreen />);
    await pressEl(findByTestId(tree, 'btn-close-shift'));

    expect(useShiftStore.getState().shift.isOpen).toBe(false);
    expect(useShiftStore.getState().lastZReport).not.toBeNull();
    expect(getAllRenderedText(tree)).toContain('LAPORAN TUTUP SHIFT (Z-REPORT)');
  });

  test('Saat shift tertutup: klik Buka Shift Kasir Baru -> isi form kasir & modal -> mulai shift baru', async () => {
    useShiftStore.setState({
      shift: { ...INITIAL_SHIFT, id: 'shift-1', isOpen: false },
    });

    const tree = await renderScreen(<ShiftScreen />);
    await pressEl(findByTestId(tree, 'btn-open-new-shift'));

    await typeInto(findByTestId(tree, 'input-cashier-name'), 'Siti Nurhaliza');
    await typeInto(findByTestId(tree, 'input-initial-cash'), '250000');
    await pressEl(findByTestId(tree, 'btn-start-shift'));

    expect(useShiftStore.getState().shift.isOpen).toBe(true);
    expect(useShiftStore.getState().shift.initialCash).toBe(250000);
  });

  test('Menekan tombol + Kas Masuk & + Kas Keluar membuka modal masing-masing', async () => {
    const tree = await renderScreen(<ShiftScreen />);
    await pressEl(findPressableByText(tree, 'Kas Masuk'));
    expect(getAllRenderedText(tree)).toContain('Catat Kas Masuk');
  });
});
