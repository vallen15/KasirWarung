const mockAlert = jest.fn();
jest.mock('react-native', () => ({
  Alert: { alert: (...args: any[]) => mockAlert(...args) },
  Platform: { OS: 'android' },
}));

import fs from 'fs';
import path from 'path';
import {
  formatCurrency,
  formatDate,
  formatTime,
  getSmartCashSuggestions,
} from '../src/utils/formatters';
import { showAlert, showConfirm } from '../src/utils/dialog';
import { ACCENT_PRESETS, getThemePalette } from '../src/constants/theme';

const ROOT = path.resolve(__dirname, '..');

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  let files: string[] = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files = files.concat(walkFiles(full));
    else if (full.endsWith('.tsx') || full.endsWith('.ts')) files.push(full);
  }
  return files;
}

describe('Komponen UI Umum, Utilitas (Formatters, Dialog, Theme) & Integritas Modal Android', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('formatCurrency, formatDate, formatTime, dan getSmartCashSuggestions aman terhadap nilai edge-case', () => {
    expect(formatCurrency(Number.NaN)).toBe('Rp 0');
    expect(formatCurrency(0)).toBe('Rp 0');
    expect(formatCurrency(15499.6)).toBe('Rp 15.500');

    expect(formatDate(new Date('2026-12-23T06:00:00Z'))).toContain('2026');
    expect(formatTime(new Date('2026-12-23T06:00:00Z'))).toContain('WIB');

    // Total 0 atau negatif fallback ke pecahan dasar
    expect(getSmartCashSuggestions(0)).toEqual([10000, 20000, 50000, 100000]);
    expect(getSmartCashSuggestions(-5000)).toEqual([10000, 20000, 50000, 100000]);
  });

  test('dialog.ts (showAlert & showConfirm) memanggil Alert.alert native Android dengan tombol aksi lengkap', () => {
    showAlert('Info Sukses', 'Data tersimpan');
    expect(mockAlert).toHaveBeenCalledWith('Info Sukses', 'Data tersimpan');

    const onConfirm = jest.fn();
    showConfirm({
      title: 'Konfirmasi Hapus',
      message: 'Yakin hapus menu ini?',
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      destructive: true,
      onConfirm,
    });

    expect(mockAlert).toHaveBeenCalledTimes(2);
    const buttons = mockAlert.mock.calls[1][2];
    expect(buttons).toHaveLength(2);
    expect(buttons[0].style).toBe('cancel');
    expect(buttons[1].style).toBe('destructive');
    buttons[1].onPress();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('getThemePalette menghasilkan palet warna lengkap untuk mode dark, light, dan seluruh ACCENT_PRESETS', () => {
    expect(ACCENT_PRESETS.length).toBeGreaterThanOrEqual(5);

    for (const preset of ACCENT_PRESETS) {
      const dark = getThemePalette('dark', preset.hex);
      const light = getThemePalette('light', preset.hex);

      expect(dark.mode).toBe('dark');
      expect(light.mode).toBe('light');
      expect(dark.bgCanvas).toBeTruthy();
      expect(light.bgCanvas).toBeTruthy();
      expect(dark.accentSoft).toContain('rgba(');
      expect(light.accentSoft).toContain('rgba(');
    }

    // Fallback hex tidak valid tidak crash
    const fallback = getThemePalette('dark', 'invalid');
    expect(fallback.accentSoft).toBe('rgba(16, 185, 129, 0.16)');
  });

  test('Seluruh komponen <Modal> di folder src/ memiliki onRequestClose agar tombol Back Android selalu responsif', () => {
    const missingClose: string[] = [];
    for (const file of walkFiles(path.join(ROOT, 'src'))) {
      const content = fs.readFileSync(file, 'utf8');
      const modalTags = content.match(/<Modal\b[\s\S]*?>/g) || [];
      modalTags.forEach((tag, idx) => {
        if (!tag.includes('onRequestClose')) {
          missingClose.push(`${path.relative(ROOT, file)} (Modal #${idx + 1})`);
        }
      });
    }
    expect(missingClose).toEqual([]);
  });

  test('VirtualKeypad.tsx memiliki tombol Backspace (DEL), Reset (C), dimensi fixed anti-kolaps, dan PaymentModal tanpa kolom No. WA', () => {
    const keypadSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/common/VirtualKeypad.tsx'),
      'utf8'
    );
    expect(keypadSrc).toContain('keypad-btn-');
    expect(keypadSrc).toContain("'DEL'");
    expect(keypadSrc).toContain("'C'");
    expect(keypadSrc).toContain('Hapus');
    expect(keypadSrc).toContain('width: 252');
    expect(keypadSrc).toContain('width: 76');
    expect(keypadSrc).toContain('height: 54');

    const paymentSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/pos/PaymentModal.tsx'),
      'utf8'
    );
    expect(paymentSrc).not.toContain('No. WhatsApp');
    expect(paymentSrc).not.toContain('Nomor WhatsApp');
  });
});
