const mockOpenURL = jest.fn((..._args: any[]) => Promise.resolve());
const mockShare = jest.fn((..._args: any[]) => Promise.resolve({ action: 'sharedAction' }));

jest.mock('react-native', () => ({
  Linking: { openURL: (...args: any[]) => mockOpenURL(...args) },
  Platform: { OS: 'android' },
  Share: { share: (...args: any[]) => mockShare(...args) },
}));

const mockPrintAsync = jest.fn((_arg?: any) => Promise.resolve());
jest.mock('expo-print', () => ({
  printAsync: (arg: any) => mockPrintAsync(arg),
}));

import {
  buildReceiptText,
  printSalesReport,
  printThermalReceipt,
  shareTextOrWhatsApp,
} from '../src/utils/printerService';
import { calculateCartHpp } from '../src/utils/hppEngine';
import { INITIAL_INVENTORY, INITIAL_RECIPES } from '../src/constants/seedData';
import { CompletedOrder } from '../src/types/pos.types';

function computeReportMetrics(orders: CompletedOrder[], period: 'today' | '7d' | '30d' | 'all') {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const filtered = orders.filter((ord) => {
    const ts = new Date(ord.createdAt).getTime();
    if (period === 'today') return ts >= startOfToday;
    if (period === '7d') return ts >= now.getTime() - 7 * 24 * 60 * 60 * 1000;
    if (period === '30d') return ts >= now.getTime() - 30 * 24 * 60 * 60 * 1000;
    return true;
  });

  let totalRevenue = 0;
  let totalHpp = 0;
  let cashTotal = 0;
  let qrisTotal = 0;
  let debtTotal = 0;
  const menuAgg: Record<string, { name: string; qty: number; revenue: number }> = {};

  filtered.forEach((ord) => {
    totalRevenue += Number(ord.total) || 0;
    const hpp =
      ord.totalHpp !== undefined && ord.totalHpp > 0
        ? ord.totalHpp
        : calculateCartHpp(ord.items, INITIAL_RECIPES, INITIAL_INVENTORY);
    totalHpp += hpp;

    if (ord.isDebt || ord.paymentMethod === 'debt') debtTotal += ord.total;
    else if (ord.paymentMethod === 'cash') cashTotal += ord.total;
    else qrisTotal += ord.total;

    ord.items.forEach((it) => {
      if (!menuAgg[it.name]) menuAgg[it.name] = { name: it.name, qty: 0, revenue: 0 };
      menuAgg[it.name].qty += it.qty;
      menuAgg[it.name].revenue += it.price * it.qty;
    });
  });

  const grossProfit = totalRevenue - totalHpp;
  const marginPercent = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
  const topMenus = Object.values(menuAgg).sort((a, b) => b.qty - a.qty);

  return { filtered, totalRevenue, totalHpp, grossProfit, marginPercent, cashTotal, qrisTotal, debtTotal, topMenus };
}

describe('Halaman ReportScreen (Analitik Laba Rugi, Filter Periode, Cetak PDF & Share WA)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Filter periode (Hari Ini, 7 Hari, 30 Hari, Semua) & agregasi Omzet, HPP, Laba, Top Menu akurat', () => {
    const now = Date.now();
    const orders: CompletedOrder[] = [
      {
        id: 'o1',
        orderCode: '#ORD-1',
        table: 'Meja 01',
        items: [{ id: 'p1', name: 'Ayam Geprek Sambal Bawang', price: 22000, qty: 3, notes: '', recipeId: 'rec_ayam_geprek' }],
        subtotal: 66000,
        tax: 6600,
        total: 72600,
        paymentMethod: 'cash',
        amountPaid: 100000,
        change: 27400,
        cashier: 'Siti',
        createdAt: new Date(now - 60 * 1000).toISOString(), // Hari ini
      },
      {
        id: 'o2',
        orderCode: '#ORD-2',
        table: 'Meja 02',
        items: [{ id: 'p3', name: 'Es Kopi Susu Gula Aren', price: 18000, qty: 2, notes: '', recipeId: 'rec_kopi_susu' }],
        subtotal: 36000,
        tax: 3600,
        total: 39600,
        paymentMethod: 'qris',
        amountPaid: 39600,
        change: 0,
        cashier: 'Siti',
        createdAt: new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 hari lalu
      },
      {
        id: 'o3',
        orderCode: 'KASBON-3',
        table: 'Meja 03',
        items: [{ id: 'p4', name: 'Es Teh Manis Jumbo', price: 6000, qty: 5, notes: '', recipeId: 'rec_es_teh' }],
        subtotal: 30000,
        tax: 3000,
        total: 33000,
        paymentMethod: 'debt',
        amountPaid: 0,
        change: 0,
        cashier: 'Siti',
        isDebt: true,
        isSettled: false,
        createdAt: new Date(now - 20 * 24 * 60 * 60 * 1000).toISOString(), // 20 hari lalu
      },
    ];

    const todayRes = computeReportMetrics(orders, 'today');
    expect(todayRes.filtered).toHaveLength(1);
    expect(todayRes.totalRevenue).toBe(72600);
    expect(todayRes.totalHpp).toBe(3 * 10990);
    expect(todayRes.cashTotal).toBe(72600);

    const sevenDayRes = computeReportMetrics(orders, '7d');
    expect(sevenDayRes.filtered).toHaveLength(2);
    expect(sevenDayRes.qrisTotal).toBe(39600);

    const allRes = computeReportMetrics(orders, 'all');
    expect(allRes.filtered).toHaveLength(3);
    expect(allRes.debtTotal).toBe(33000);
    expect(allRes.topMenus[0].name).toBe('Es Teh Manis Jumbo');
    expect(allRes.topMenus[0].qty).toBe(5);
    expect(allRes.grossProfit).toBeGreaterThan(0);
    expect(allRes.marginPercent).toBeGreaterThan(0);
  });

  test('printSalesReport mencetak laporan PDF lengkap dan menangani daftar topMenus kosong', async () => {
    await printSalesReport({
      periodLabel: 'Hari Ini',
      orderCount: 0,
      totalRevenue: 0,
      totalHpp: 0,
      grossProfit: 0,
      marginPercent: 0,
      cashTotal: 0,
      qrisTotal: 0,
      debtTotal: 0,
      topMenus: [],
    });

    expect(mockPrintAsync).toHaveBeenCalledTimes(1);
    const html = mockPrintAsync.mock.calls[0][0].html as string;
    expect(html).toContain('LAPORAN PENJUALAN & LABA RUGI');
    expect(html).toContain('Belum ada data penjualan.');
  });

  test('printThermalReceipt & buildReceiptText mendukung mode Tunai, QRIS, dan Piutang/Kasbon', async () => {
    const kasbonReceipt = {
      orderId: 'KASBON-88',
      table: 'Meja 05',
      cashier: 'Siti',
      customerName: 'Pak RT',
      items: [{ id: 'p1', name: 'Nasi Goreng', price: 20000, qty: 2, notes: 'Pedas' }],
      subtotal: 40000,
      discount: 5000,
      tax: 3500,
      total: 38500,
      method: 'debt' as const,
      amountPaid: 0,
      change: 0,
      time: '19:00:00 WIB',
      date: '23 Des 2026',
    };

    const text = buildReceiptText(kasbonReceipt);
    expect(text).toContain('Piutang / Kasbon');
    expect(text).toContain('Diskon   : -Rp 5.000');
    expect(text).toContain('STATUS   : BELUM LUNAS (KASBON)');

    await printThermalReceipt(kasbonReceipt);
    expect(mockPrintAsync).toHaveBeenCalledTimes(1);
    const html = mockPrintAsync.mock.calls[0][0].html as string;
    expect(html).toContain('BELUM LUNAS (KASBON)');
    expect(html).toContain('Pak RT');
  });

  test('shareTextOrWhatsApp menormalisasi nomor 08xx ke 628xx dan fallback ke Share.share tanpa nomor', async () => {
    await shareTextOrWhatsApp('Struk Test', '0812-3456-7890');
    expect(mockOpenURL).toHaveBeenCalledWith(expect.stringContaining('https://wa.me/6281234567890?text='));

    await shareTextOrWhatsApp('Struk Tanpa Nomor');
    expect(mockShare).toHaveBeenCalledWith({ message: 'Struk Tanpa Nomor' });
  });
});
