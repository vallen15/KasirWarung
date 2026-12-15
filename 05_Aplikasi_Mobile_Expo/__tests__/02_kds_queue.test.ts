jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      update: jest.fn(() => ({
        eq: jest.fn(() => Promise.resolve({ error: null })),
      })),
    })),
  },
}));

import { useKdsStore } from '../src/store/useKdsStore';

describe('Fokus 2: Manajemen Antrean Pesanan Aktif Dapur (KDS Multi-Dapur & Recall)', () => {
  beforeEach(() => {
    useKdsStore.getState().resetKds();
  });

  test('AC-2.1 & FIFO: Pesanan baru langsung masuk dengan status waiting & urut FIFO (terlama di atas)', () => {
    useKdsStore.getState().hydrateKds([
      {
        id: 'ord-baru',
        orderCode: '#ORD-210',
        table: 'Meja 02',
        createdAt: 2000,
        status: 'waiting',
        items: [{ name: 'Nasi Goreng', qty: 1, notes: 'Pedas', station: 'kitchen' }],
      },
      {
        id: 'ord-lama',
        orderCode: '#ORD-209',
        table: 'Meja 01',
        createdAt: 1000,
        status: 'waiting',
        items: [{ name: 'Ayam Geprek', qty: 2, notes: 'Level 5', station: 'kitchen' }],
      },
    ]);

    const orders = useKdsStore.getState().orders;
    expect(orders).toHaveLength(2);
    expect(orders[0].id).toBe('ord-lama');
    expect(orders[1].id).toBe('ord-baru');
  });

  test('Routing Multi-Dapur: Otomatis klasifikasi Makanan (kitchen) & Minuman (bar)', () => {
    useKdsStore.getState().addKitchenOrderLocal({
      id: 'ord-mix',
      orderCode: '#ORD-301',
      table: 'Meja 03',
      items: [
        { name: 'Ayam Geprek Sambal Bawang', qty: 1, notes: 'Pedas' },
        { name: 'Es Kopi Susu Gula Aren', qty: 2, notes: 'Less Sugar' },
      ],
    });

    const added = useKdsStore.getState().orders[0];
    expect(added.items[0].station).toBe('kitchen');
    expect(added.items[1].station).toBe('bar');
  });

  test('Update Open Bill: Menambah menu ke ID order yang sama meng-update tiket tanpa duplikat', () => {
    useKdsStore.getState().addKitchenOrderLocal({
      id: 'bill-1',
      orderCode: 'OPEN-101',
      table: 'Meja 01',
      items: [{ name: 'Ayam Geprek', qty: 1, notes: 'Standar', station: 'kitchen' }],
    });

    useKdsStore.getState().addKitchenOrderLocal({
      id: 'bill-1',
      orderCode: 'OPEN-101',
      table: 'Meja 01',
      items: [
        { name: 'Ayam Geprek', qty: 1, notes: 'Standar', station: 'kitchen' },
        { name: 'Es Teh Manis', qty: 2, notes: 'Manis', station: 'bar' },
      ],
    });

    const orders = useKdsStore.getState().orders;
    expect(orders).toHaveLength(1);
    expect(orders[0].items).toHaveLength(2);
    expect(orders[0].status).toBe('waiting');
  });

  test('AC-2.3: Alur status maju Menunggu -> Sedang Dimasak -> Siap Saji -> Selesai (masuk Riwayat)', async () => {
    useKdsStore.getState().addKitchenOrderLocal({
      id: 'ord-flow',
      orderCode: '#ORD-302',
      table: 'Meja 05',
      items: [{ name: 'Nasi Goreng Sapi', qty: 1, notes: 'Tanpa Kol', station: 'kitchen' }],
    });

    const s1 = await useKdsStore.getState().advanceOrderStatus('ord-flow');
    expect(s1.success).toBe(true);
    expect(s1.newStatus).toBe('cooking');
    expect(useKdsStore.getState().orders[0].status).toBe('cooking');

    const s2 = await useKdsStore.getState().advanceOrderStatus('ord-flow');
    expect(s2.newStatus).toBe('ready');
    expect(useKdsStore.getState().orders[0].status).toBe('ready');

    const s3 = await useKdsStore.getState().advanceOrderStatus('ord-flow');
    expect(s3.newStatus).toBe('completed');
    expect(useKdsStore.getState().orders).toHaveLength(0);
    expect(useKdsStore.getState().completedHistory).toHaveLength(1);
  });

  test('Recall Order: Mengembalikan pesanan selesai dari riwayat kembali ke antrean aktif (ready)', async () => {
    useKdsStore.getState().addKitchenOrderLocal({
      id: 'ord-recall',
      orderCode: '#ORD-303',
      table: 'Takeaway',
      items: [{ name: 'Jeruk Panas', qty: 1, notes: 'Hangat', station: 'bar' }],
    });

    await useKdsStore.getState().advanceOrderStatus('ord-recall');
    await useKdsStore.getState().advanceOrderStatus('ord-recall');
    await useKdsStore.getState().advanceOrderStatus('ord-recall');
    expect(useKdsStore.getState().orders).toHaveLength(0);

    const recalled = await useKdsStore.getState().recallOrder('ord-recall');
    expect(recalled.success).toBe(true);
    expect(useKdsStore.getState().orders).toHaveLength(1);
    expect(useKdsStore.getState().orders[0].status).toBe('ready');
    expect(useKdsStore.getState().completedHistory).toHaveLength(0);
  });
});
