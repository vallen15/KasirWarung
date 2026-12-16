jest.mock('react-native', () => ({
  Alert: { alert: jest.fn() },
  Linking: { canOpenURL: jest.fn(() => Promise.resolve(true)), openURL: jest.fn(() => Promise.resolve()) },
  Platform: { OS: 'android' },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const mockResetPasswordForEmail = jest.fn();
const mockSignOut = jest.fn(() => Promise.resolve({ error: null }));
const mockRpc = jest.fn();

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      resetPasswordForEmail: (...args: any[]) => mockResetPasswordForEmail(...args),
      signOut: () => mockSignOut(),
    },
    rpc: (...args: any[]) => mockRpc(...args),
  },
}));

import fs from 'fs';
import path from 'path';
import { useAuthStore } from '../src/store/useAuthStore';
import { PRIVACY_POLICY_URL } from '../src/constants/legal';

const PROJECT_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(PROJECT_ROOT, '..');

describe('Tahap 1 Play Store Compliance: Lupa Password, Hapus Akun & Kebijakan Privasi', () => {
  beforeEach(() => {
    mockResetPasswordForEmail.mockReset();
    mockSignOut.mockClear();
    mockRpc.mockReset();
  });

  test('resetPassword menolak email tidak valid tanpa memanggil Supabase', async () => {
    const res = await useAuthStore.getState().resetPassword('bukan-email');
    expect(res.success).toBe(false);
    expect(mockResetPasswordForEmail).not.toHaveBeenCalled();
  });

  test('resetPassword mengirim tautan reset untuk email valid (trimmed & lowercase)', async () => {
    mockResetPasswordForEmail.mockResolvedValueOnce({ error: null });

    const res = await useAuthStore.getState().resetPassword('  Owner@DeePOS6.id  ');
    expect(res.success).toBe(true);
    expect(mockResetPasswordForEmail).toHaveBeenCalledWith('owner@deepos6.id');
    expect(res.message).toContain('owner@deepos6.id');
  });

  test('deleteMyAccount memanggil RPC delete_own_account dan langsung signOut saat sukses', async () => {
    mockRpc.mockResolvedValueOnce({ data: true, error: null });
    useAuthStore.setState({
      session: { access_token: 'tok' } as any,
      store: { id: 's1', name: 'Warung' } as any,
    });

    const res = await useAuthStore.getState().deleteMyAccount();
    expect(res.success).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith('delete_own_account');
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().session).toBeNull();
    expect(useAuthStore.getState().store).toBeNull();
  });

  test('deleteMyAccount mengembalikan pesan gagal dengan aman jika RPC error', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'RPC not found' } });

    const res = await useAuthStore.getState().deleteMyAccount();
    expect(res.success).toBe(false);
    expect(res.message).toContain('RPC not found');
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  test('Halaman Kebijakan Privasi HTML, URL legal, dan RPC SQL delete_own_account tersedia', () => {
    expect(PRIVACY_POLICY_URL.startsWith('https://')).toBe(true);

    const privacyHtmlPath = path.join(REPO_ROOT, 'docs', 'privacy-policy.html');
    expect(fs.existsSync(privacyHtmlPath)).toBe(true);
    const html = fs.readFileSync(privacyHtmlPath, 'utf8');
    expect(html).toContain('Kebijakan Privasi');
    expect(html).toContain('Hapus Akun');

    const sqlPath = path.join(PROJECT_ROOT, 'supabase_schema_deepos.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.delete_own_account()');
  });
});
