jest.mock('react-native', () => ({
  Linking: { openURL: jest.fn() },
  Platform: { OS: 'android' },
  Share: { share: jest.fn() },
}));

jest.mock('expo-print', () => ({
  printAsync: jest.fn(() => Promise.resolve()),
}));

import fs from 'fs';
import path from 'path';
import { getSmartCashSuggestions, formatCurrency } from '../src/utils/formatters';
import { buildReceiptText, buildZReportText } from '../src/utils/printerService';
import { calculateCartTotals } from '../src/utils/hppEngine';

const ROOT = path.resolve(__dirname, '..');

describe('Fokus 5: POS Pembayaran Dinamis, Struk & Kesiapan Build Android / Play Store', () => {
  test('Saran uang tunai dinamis selalu > total, terurut naik, dan mendukung tagihan besar (>100rb)', () => {
    const s1 = getSmartCashSuggestions(24200);
    expect(s1.length).toBeGreaterThanOrEqual(3);
    expect(s1.every((v) => v > 24200)).toBe(true);
    expect([...s1].sort((a, b) => a - b)).toEqual(s1);

    const s2 = getSmartCashSuggestions(135000);
    expect(s2.every((v) => v > 135000)).toBe(true);
    expect(s2).toContain(150000);
    expect(s2).toContain(200000);

    const s3 = getSmartCashSuggestions(1250000);
    expect(s3.every((v) => v > 1250000)).toBe(true);
  });

  test('Perhitungan total keranjang (subtotal, diskon, pajak, total) akurat tanpa nilai negatif', () => {
    const cart = [
      { id: 'm1', name: 'Nasi Goreng', price: 22000, qty: 2, category: 'Makanan' },
      { id: 'm2', name: 'Es Teh', price: 6000, qty: 1, category: 'Minuman' },
    ];
    const totals = calculateCartTotals(cart, 10, 5000);
    // Subtotal = 50.000, Diskon = 5.000, DPP = 45.000, Pajak 10% = 4.500, Total = 49.500
    expect(totals.subtotal).toBe(50000);
    expect(totals.discount).toBe(5000);
    expect(totals.tax).toBe(4500);
    expect(totals.total).toBe(49500);
    expect(formatCurrency(totals.total)).toBe('Rp 49.500');
  });

  test('Struk pembayaran & Z-Report terbentuk rapi hanya dengan Atas Nama (tanpa wajib No. WA)', () => {
    const receiptText = buildReceiptText({
      orderId: 'ORD-301',
      table: 'Meja 02',
      cashier: 'Siti Nurhaliza',
      customerName: 'Pak Budi',
      items: [{ id: 'm1', name: 'Ayam Geprek', price: 25000, qty: 1, notes: '' }],
      subtotal: 25000,
      discount: 0,
      tax: 2500,
      total: 27500,
      method: 'cash',
      amountPaid: 30000,
      change: 2500,
      time: '12:00:00 WIB',
      date: '16 Des 2026',
    });

    expect(receiptText).toContain('ORD-301');
    expect(receiptText).toContain('Tamu   : Pak Budi');
    expect(receiptText).toContain('Ayam Geprek');
    expect(receiptText).toContain('Rp 27.500');

    const zText = buildZReportText({
      reportId: 'ZRP-001',
      storeName: 'DeePOS Warung & Resto',
      cashier: 'Siti Nurhaliza',
      supervisor: 'Pak Bambang',
      startTime: '08:00 WIB',
      endTime: '17:00 WIB',
      initialCash: 200000,
      cashInTotal: 50000,
      cashSales: 350000,
      qrisSales: 120000,
      cashExpenses: 40000,
      expectedCash: 560000,
      actualCash: 560000,
      variance: 0,
      statusText: 'KAS SEIMBANG (EXACT MATCH)',
      createdAt: new Date().toISOString(),
    });

    expect(zText).toContain('ZRP-001');
    expect(zText).toContain('SEIMBANG');
  });

  test('Aset native Android (PNG icon, adaptive-icon, favicon, ionicons.ttf) tersedia dan valid', () => {
    const requiredAssets = [
      'assets/icon.png',
      'assets/adaptive-icon.png',
      'assets/favicon.png',
      'assets/fonts/ionicons.ttf',
    ];

    for (const relPath of requiredAssets) {
      const fullPath = path.join(ROOT, relPath);
      expect(fs.existsSync(fullPath)).toBe(true);
      const stat = fs.statSync(fullPath);
      expect(stat.size).toBeGreaterThan(1000);
    }
  });

  test('Konfigurasi app.json & eas.json valid untuk EAS Build APK (preview) & AAB (production)', () => {
    const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
    const easJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'eas.json'), 'utf8'));

    expect(appJson.expo.android.package).toBeTruthy();
    expect(appJson.expo.android.versionCode).toBeGreaterThanOrEqual(1);

    const fontPlugin = (appJson.expo.plugins || []).find(
      (p: any) => Array.isArray(p) && p[0] === 'expo-font'
    );
    expect(fontPlugin).toBeDefined();
    expect(fontPlugin[1].fonts).toContain('./assets/fonts/ionicons.ttf');

    expect(easJson.build.preview.android.buildType).toBe('apk');
    expect(easJson.build.production.distribution).not.toBe('internal');
    expect(easJson.build.production.android?.buildType).not.toBe('apk');
    expect(easJson.build.production.autoIncrement).toBe(true);
    expect(easJson.build.production.env.EXPO_PUBLIC_SUPABASE_URL).toContain('supabase.co');
  });

  test('Seluruh nama ikon Ionicons di folder src/ valid 100% sesuai glyphMap resmi', () => {
    const glyphMapPath = path.join(
      ROOT,
      'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json'
    );
    const glyphMap = JSON.parse(fs.readFileSync(glyphMapPath, 'utf8'));

    function walk(dir: string): string[] {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      let files: string[] = [];
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) files = files.concat(walk(full));
        else if (full.endsWith('.ts') || full.endsWith('.tsx')) files.push(full);
      }
      return files;
    }

    const invalidIcons: string[] = [];
    for (const file of walk(path.join(ROOT, 'src'))) {
      const content = fs.readFileSync(file, 'utf8');
      const regex = /<Ionicons\b([\s\S]*?)\/>/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(content)) !== null) {
        const body = match[1];
        const literal = body.match(/\bname=["']([^"']+)["']/);
        if (literal && !(literal[1] in glyphMap)) {
          invalidIcons.push(`${path.relative(ROOT, file)}: ${literal[1]}`);
        }
      }
    }

    expect(invalidIcons).toEqual([]);
  });
});
