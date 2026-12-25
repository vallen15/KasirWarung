jest.mock('react-native', () => ({
  Linking: { openURL: jest.fn() },
  Platform: { OS: 'android' },
  Share: { share: jest.fn() },
}));

const mockPrintAsync = jest.fn((_arg?: any) => Promise.resolve());
jest.mock('expo-print', () => ({
  printAsync: (arg: any) => mockPrintAsync(arg),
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

import fs from 'fs';
import path from 'path';
import { useKdsStore } from '../src/store/useKdsStore';
import { formatElapsedTime } from '../src/utils/formatters';
import { printKitchenChecker } from '../src/utils/printerService';
import { KdsOrder } from '../src/types/kds.types';

describe('Halaman KdsScreen & KdsTicketCard (Antrean Dapur, Multi-Stasiun, Timer & Cetak Checker)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useKdsStore.getState().resetKds();
  });

  test('hydrateKds memisahkan tiket aktif (FIFO) dari riwayat selesai & dibatalkan', () => {
    const now = Date.now();
    const activeOrders: KdsOrder[] = [
      {
        id: 'o-older',
        orderCode: '#ORD-101',
        table: 'Meja 01',
        createdAt: now - 10 * 60 * 1000,
        status: 'waiting',
        items: [{ name: 'Ayam Geprek', qty: 1, notes: '', station: 'kitchen' }],
      },
      {
        id: 'o-newer',
        orderCode: '#ORD-102',
        table: 'Meja 02',
        createdAt: now - 2 * 60 * 1000,
        status: 'cooking',
        items: [{ name: 'Es Kopi Susu', qty: 2, notes: 'Less sugar', station: 'bar' }],
      },
    ];
    const history: KdsOrder[] = [
      {
        id: 'o-done',
        orderCode: '#ORD-100',
        table: 'Meja 03',
        createdAt: now - 30 * 60 * 1000,
        status: 'ready',
        completedAt: now - 20 * 60 * 1000,
        items: [{ name: 'Nasi Goreng', qty: 1, notes: '', station: 'kitchen' }],
      },
    ];

    useKdsStore.getState().hydrateKds(activeOrders, history);
    expect(useKdsStore.getState().orders).toHaveLength(2);
    expect(useKdsStore.getState().orders[0].id).toBe('o-older');
    expect(useKdsStore.getState().completedHistory).toHaveLength(1);
  });

  test('formatElapsedTime mendeteksi urgensi timer KDS (normal <5m, warning 5-14m, urgent >=15m)', () => {
    const now = Date.now();
    const fresh = formatElapsedTime(now - 2 * 60 * 1000);
    expect(fresh.urgency).toBe('normal');

    const warn = formatElapsedTime(now - 8 * 60 * 1000);
    expect(warn.urgency).toBe('warning');
    expect(warn.text).toContain('8 mnt lalu');

    const urgent = formatElapsedTime(now - 18 * 60 * 1000);
    expect(urgent.urgency).toBe('urgent');
    expect(urgent.text).toContain('18 mnt lalu');
  });

  test('Filter Multi-Stasiun memisahkan item DAPUR dan BAR secara akurat pada pesanan campuran', () => {
    useKdsStore.getState().addKitchenOrderLocal({
      id: 'o-mix',
      orderCode: '#ORD-501',
      table: 'Meja 05',
      items: [
        { name: 'Ayam Geprek', qty: 1, notes: 'Pedas', station: 'kitchen' },
        { name: 'Es Jeruk', qty: 2, notes: 'Sedikit es', station: 'bar' },
      ],
    });

    const ord = useKdsStore.getState().orders[0];
    const kitchenItems = ord.items.filter((i) => i.station === 'kitchen');
    const barItems = ord.items.filter((i) => i.station === 'bar');
    expect(kitchenItems).toHaveLength(1);
    expect(barItems).toHaveLength(1);
  });

  test('printKitchenChecker menghasilkan HTML checker 58mm valid dan meng-escape karakter berbahaya (XSS)', async () => {
    const order: KdsOrder = {
      id: 'o-chk',
      orderCode: '#ORD-777',
      table: 'Meja <script>01</script>',
      createdAt: Date.now(),
      status: 'waiting',
      items: [
        { name: 'Ayam Geprek', qty: 2, notes: 'Sambal > ekstra', station: 'kitchen' },
        { name: 'Es Teh', qty: 1, notes: '', station: 'bar' },
      ],
    };

    await printKitchenChecker(order, {
      id: 's1',
      ownerId: 'u1',
      storeCode: 'DP69D1',
      name: 'Warung Uji & Resto',
      tagline: '',
      address: '',
      phone: '',
      taxRate: 10,
      accentColor: '#10b981',
      logoInitials: 'WU',
      qrisNmid: '',
      orderCounter: 1,
    });

    expect(mockPrintAsync).toHaveBeenCalledTimes(1);
    const htmlArg = mockPrintAsync.mock.calls[0][0].html as string;
    expect(htmlArg).toContain('TIKET DAPUR (CHECKER)');
    expect(htmlArg).toContain('#ORD-777');
    expect(htmlArg).toContain('(DAPUR)');
    expect(htmlArg).toContain('(BAR)');
    expect(htmlArg).not.toContain('<script>');
    expect(htmlArg).toContain('&lt;script&gt;');
  });

  test('KdsScreen.tsx menyediakan tombol Batalkan Pesanan dengan konfirmasi langsung (tanpa PIN) & pengembalian stok', () => {
    const kdsPath = path.resolve(__dirname, '../src/screens/KdsScreen.tsx');
    const src = fs.readFileSync(kdsPath, 'utf8');
    expect(src).toContain('Batalkan Pesanan');
    expect(src).toContain('restoreStockInSupabase');
    expect(src).toContain('cancelOrder');
  });
});
