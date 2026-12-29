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
    auth: {
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      signOut: jest.fn(() => Promise.resolve({ error: null })),
    },
    rpc: jest.fn(),
    from: jest.fn(),
  },
}));

import React from 'react';
import { AuthScreen } from '../src/screens/AuthScreen';
import { useAuthStore } from '../src/store/useAuthStore';
import {
  findInputByPlaceholder,
  findPressableByA11yLabel,
  findPressableByText,
  getAllRenderedText,
  pressEl,
  renderScreen,
  typeInto,
} from './helpers/rnTestHelpers';

describe('UI Interaction Test — Halaman AuthScreen (Form Login, Daftar, Gabung Staf & Lupa Password)', () => {
  const mockSignIn = jest.fn();
  const mockSignUpOwner = jest.fn();
  const mockJoinStaff = jest.fn();
  const mockResetPassword = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockSignIn.mockResolvedValue({ success: true });
    mockSignUpOwner.mockResolvedValue({ success: true, needsEmailVerification: false });
    mockJoinStaff.mockResolvedValue({ success: true, needsEmailVerification: false });
    mockResetPassword.mockResolvedValue({
      success: true,
      message: 'Tautan reset password telah dikirim ke email Anda.',
    });

    useAuthStore.setState({
      session: null,
      user: null,
      store: null,
      isLoading: false,
      colorMode: 'dark',
      signInWithEmail: mockSignIn,
      signUpOwner: mockSignUpOwner,
      signUpOrJoinAsStaff: mockJoinStaff,
      resetPassword: mockResetPassword,
    });
  });

  test('Form Login: klik tombol Masuk saat Email & Password kosong menampilkan pesan error validasi', async () => {
    const tree = await renderScreen(<AuthScreen />);
    const submitBtn = findPressableByText(tree, 'Masuk ke Warung');
    await pressEl(submitBtn);

    expect(mockSignIn).not.toHaveBeenCalled();
    expect(getAllRenderedText(tree)).toContain('Email dan password wajib diisi.');
  });

  test('Form Login [DEF-013]: email tanpa format valid ("bukan-email") harus ditolak di klien sebelum panggil API', async () => {
    const tree = await renderScreen(<AuthScreen />);
    await typeInto(findInputByPlaceholder(tree, 'email@warunganda.com'), 'bukan-email');
    await typeInto(findInputByPlaceholder(tree, 'Minimal 6 karakter'), 'DeePOS2026!');

    await pressEl(findPressableByText(tree, 'Masuk ke Warung'));

    expect(mockSignIn).not.toHaveBeenCalled();
    expect(getAllRenderedText(tree)).toContain('Format email tidak valid');
  });

  test('Form Login: tombol mata password mengubah secureTextEntry (sembunyi <-> terlihat)', async () => {
    const tree = await renderScreen(<AuthScreen />);
    const passInput = findInputByPlaceholder(tree, 'Minimal 6 karakter');
    expect(passInput.props.secureTextEntry).toBe(true);

    const eyeBtn = findPressableByA11yLabel(tree, 'Lihat Password');
    await pressEl(eyeBtn);
    expect(findInputByPlaceholder(tree, 'Minimal 6 karakter').props.secureTextEntry).toBe(false);

    const hideBtn = findPressableByA11yLabel(tree, 'Sembunyikan Password');
    await pressEl(hideBtn);
    expect(findInputByPlaceholder(tree, 'Minimal 6 karakter').props.secureTextEntry).toBe(true);
  });

  test('Form Login: isi email & password valid lalu tekan Masuk memanggil signInWithEmail', async () => {
    const tree = await renderScreen(<AuthScreen />);
    await typeInto(findInputByPlaceholder(tree, 'email@warunganda.com'), 'owner@deepos6.id');
    await typeInto(findInputByPlaceholder(tree, 'Minimal 6 karakter'), 'DeePOS2026!');
    await pressEl(findPressableByText(tree, 'Masuk ke Warung'));

    expect(mockSignIn).toHaveBeenCalledWith('owner@deepos6.id', 'DeePOS2026!');
  });

  test('Form Lupa Password: klik Lupa Password? -> isi email -> kirim tautan reset', async () => {
    const tree = await renderScreen(<AuthScreen />);
    await pressEl(findPressableByText(tree, 'Lupa Password?'));

    expect(getAllRenderedText(tree)).toContain('Kembali ke Masuk');
    await typeInto(findInputByPlaceholder(tree, 'email@warunganda.com'), 'owner@deepos6.id');
    await pressEl(findPressableByText(tree, 'Kirim Link Reset Password'));

    expect(mockResetPassword).toHaveBeenCalledWith('owner@deepos6.id');
    expect(getAllRenderedText(tree)).toContain('Tautan reset password telah dikirim');
  });

  test('Tab Daftar Warung: validasi PIN bukan 4 digit ditolak & input valid memanggil signUpOwner', async () => {
    const tree = await renderScreen(<AuthScreen />);
    await pressEl(findPressableByText(tree, 'Daftar Warung'));

    await typeInto(findInputByPlaceholder(tree, 'email@warunganda.com'), 'pemilik@warung.id');
    await typeInto(findInputByPlaceholder(tree, 'Minimal 6 karakter'), 'Rahasia123');
    await typeInto(findInputByPlaceholder(tree, 'Nama Pemilik Warung'), 'Pak Budi');
    await typeInto(findInputByPlaceholder(tree, '1234'), '12'); // PIN kurang dari 4 digit

    await pressEl(findPressableByText(tree, 'Buat Warung & Akun Owner'));
    expect(mockSignUpOwner).not.toHaveBeenCalled();
    expect(getAllRenderedText(tree)).toContain('PIN Owner harus tepat 4 digit angka.');

    await typeInto(findInputByPlaceholder(tree, '1234'), '5678');
    await pressEl(findPressableByText(tree, 'Buat Warung & Akun Owner'));
    expect(mockSignUpOwner).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'pemilik@warung.id',
        ownerName: 'Pak Budi',
        ownerPin: '5678',
      })
    );
  });

  test('Tab Gabung Staf: isi email, password, Kode Toko & PIN Staf memanggil signUpOrJoinAsStaff', async () => {
    const tree = await renderScreen(<AuthScreen />);
    await pressEl(findPressableByText(tree, 'Gabung Staf'));

    await typeInto(findInputByPlaceholder(tree, 'email@warunganda.com'), 'kasirbaru@warung.id');
    await typeInto(findInputByPlaceholder(tree, 'Minimal 6 karakter'), 'Kasir123!');
    await typeInto(findInputByPlaceholder(tree, 'A1B2C3'), 'DP69D1');
    await typeInto(findInputByPlaceholder(tree, 'PIN dari Owner'), '1111');

    await pressEl(findPressableByText(tree, 'Gabung ke Warung'));
    expect(mockJoinStaff).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'kasirbaru@warung.id',
        storeCode: 'DP69D1',
        pinCode: '1111',
      })
    );
  });
});
