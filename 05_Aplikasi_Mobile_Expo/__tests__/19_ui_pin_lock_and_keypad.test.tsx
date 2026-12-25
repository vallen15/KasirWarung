jest.mock('react-native', () => {
  const { createReactNativeMock } = require('./helpers/rnTestHelpers');
  return createReactNativeMock();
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
      insert: jest.fn(() => Promise.resolve({ error: null })),
    })),
    auth: { signOut: jest.fn(() => Promise.resolve({ error: null })) },
  },
}));

import React from 'react';
import TestRenderer from 'react-test-renderer';
import { PinLockScreen } from '../src/components/security/PinLockScreen';
import { useAuthStore } from '../src/store/useAuthStore';
import { useSecurityStore } from '../src/store/useSecurityStore';
import { StaffMember, StoreProfile } from '../src/types/auth.types';
import { findByTestId, getAllRenderedText, pressEl, renderScreen } from './helpers/rnTestHelpers';

const STORE: StoreProfile = {
  id: 'st-1',
  ownerId: 'u-1',
  storeCode: 'DP69D1',
  name: 'DeePOS Warung & Resto',
  tagline: 'Modern',
  address: '',
  phone: '',
  taxRate: 10,
  accentColor: '#10b981',
  logoInitials: 'DP',
  qrisNmid: '',
  orderCounter: 1,
};

const STAFF: StaffMember[] = [
  {
    id: 'st-owner',
    storeId: 'st-1',
    authUserId: 'u-1',
    email: 'owner@deepos6.id',
    fullName: 'Pak Bambang',
    role: 'owner',
    pinCode: '1234',
    isActive: true,
  },
  {
    id: 'st-kasir',
    storeId: 'st-1',
    authUserId: 'u-2',
    email: 'kasir@deepos6.id',
    fullName: 'Siti Nurhaliza',
    role: 'cashier',
    pinCode: '1111',
    isActive: true,
  },
];

describe('UI Interaction Test — Halaman PinLockScreen & VirtualKeypad (12 Tombol, Backspace & Lockout)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSecurityStore.getState().resetSecurity();
    useAuthStore.setState({
      store: STORE,
      staffList: STAFF,
      authStaff: STAFF[0],
      activeStaff: STAFF[0],
      isPinLocked: true,
      colorMode: 'dark',
    });
  });

  test('Merender seluruh 12 tombol PIN (0-9, C Reset, DEL Hapus) dengan lengkap', async () => {
    const tree = await renderScreen(<PinLockScreen />);
    for (const k of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', 'DEL']) {
      expect(findByTestId(tree, `keypad-btn-${k}`)).toBeDefined();
    }
    const text = getAllRenderedText(tree);
    expect(text).toContain('Hapus');
    expect(text).toContain('Reset');
  });

  test('Mengetik angka salah lalu menekan Backspace (DEL) dan melengkapi PIN 1234 berhasil membuka kunci', async () => {
    const tree = await renderScreen(<PinLockScreen />);

    await pressEl(findByTestId(tree, 'keypad-btn-1'));
    await pressEl(findByTestId(tree, 'keypad-btn-9')); // salah ketik
    await pressEl(findByTestId(tree, 'keypad-btn-DEL')); // hapus angka 9
    await pressEl(findByTestId(tree, 'keypad-btn-2'));
    await pressEl(findByTestId(tree, 'keypad-btn-3'));
    await pressEl(findByTestId(tree, 'keypad-btn-4'));

    await TestRenderer.act(async () => {
      await new Promise((r) => setTimeout(r, 320));
    });

    expect(useAuthStore.getState().isPinLocked).toBe(false);
    expect(useAuthStore.getState().activeStaff?.id).toBe('st-owner');
    await TestRenderer.act(async () => {
      tree.unmount();
    });
  });

  test('Menekan tombol Reset (C) menghapus input, lalu PIN salah 9999 menampilkan pesan PIN Salah', async () => {
    const tree = await renderScreen(<PinLockScreen />);

    await pressEl(findByTestId(tree, 'keypad-btn-1'));
    await pressEl(findByTestId(tree, 'keypad-btn-2'));
    await pressEl(findByTestId(tree, 'keypad-btn-C'));

    // Ketik PIN salah 9-9-9-9
    for (let i = 0; i < 4; i++) {
      await pressEl(findByTestId(tree, 'keypad-btn-9'));
    }

    expect(useAuthStore.getState().isPinLocked).toBe(true);
    expect(getAllRenderedText(tree)).toContain('PIN Salah (1/3)');
    await TestRenderer.act(async () => {
      tree.unmount();
    });
  });
});
