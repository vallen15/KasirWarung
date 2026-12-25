jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const mockRpc = jest.fn();
const mockFrom = jest.fn();

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    rpc: (...args: any[]) => mockRpc(...args),
    from: (...args: any[]) => mockFrom(...args),
  },
}));

import { usePosStore } from '../src/store/usePosStore';
import { INITIAL_PRODUCTS } from '../src/constants/seedData';
import { Product } from '../src/types/pos.types';

describe('Halaman PosScreen, CartDrawer, OpenBillsModal & PaymentModal (usePosStore)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePosStore.getState().resetPos();
  });

  test('addToCart otomatis menentukan stasiun BAR untuk Minuman dan KITCHEN untuk Makanan', () => {
    const makanan: Product = {
      id: 'm-1',
      category: 'Makanan',
      name: 'Nasi Goreng Spesial',
      price: 24000,
      recipeId: 'rec-m-1',
    };
    const minuman: Product = {
      id: 'd-1',
      category: 'Minuman',
      name: 'Es Teh Tarik',
      price: 10000,
      recipeId: 'rec-d-1',
    };

    usePosStore.getState().addToCart(makanan);
    usePosStore.getState().addToCart(makanan); // duplikat -> qty 2
    usePosStore.getState().addToCart(minuman);

    const cart = usePosStore.getState().cart;
    expect(cart).toHaveLength(2);
    expect(cart[0].qty).toBe(2);
    expect(cart[0].station).toBe('kitchen');
    expect(cart[1].qty).toBe(1);
    expect(cart[1].station).toBe('bar');
  });

  test('updateCartItemQty, updateCartItemNotes, syncProductPriceLocal, dan clearCart bekerja akurat', () => {
    usePosStore.getState().addToCart(INITIAL_PRODUCTS[0]);
    const pid = INITIAL_PRODUCTS[0].id;

    usePosStore.getState().updateCartItemQty(pid, 2); // 1 + 2 = 3
    expect(usePosStore.getState().cart[0].qty).toBe(3);

    usePosStore.getState().updateCartItemNotes(pid, 'Tanpa sambal, nasi setengah');
    expect(usePosStore.getState().cart[0].notes).toBe('Tanpa sambal, nasi setengah');

    usePosStore.getState().syncProductPriceLocal(pid, 25000);
    expect(usePosStore.getState().cart[0].price).toBe(25000);
    expect(usePosStore.getState().products.find((p) => p.id === pid)?.price).toBe(25000);

    // Kurangi sampai 0 -> otomatis terhapus dari keranjang
    usePosStore.getState().updateCartItemQty(pid, -3);
    expect(usePosStore.getState().cart).toHaveLength(0);
  });

  test('hydratePos otomatis fallback ke meja pertama bila meja aktif sebelumnya tidak tersedia', () => {
    usePosStore.getState().setCurrentTable('Meja 99 (Terhapus)');
    usePosStore.getState().hydratePos({
      products: INITIAL_PRODUCTS,
      categories: [{ id: 'c1', name: 'Makanan', sortOrder: 1 }],
      tables: [{ id: 't1', name: 'Meja VIP 1', isTakeaway: false, sortOrder: 1, isActive: true }],
      completedOrders: [],
      orderCounter: 300,
    });

    expect(usePosStore.getState().currentTable).toBe('Meja VIP 1');
    expect(usePosStore.getState().orderCounter).toBe(300);
  });

  test('Open Bill: menolak keranjang kosong, menyimpan Open Bill baru, memuat ke cart, pindah meja & hapus', async () => {
    const emptyRes = await usePosStore.getState().saveOpenBillToSupabase({
      storeId: 'store-1',
      table: 'Meja 01',
      items: [],
      subtotal: 0,
      tax: 0,
      total: 0,
      cashierName: 'Siti',
    });
    expect(emptyRes.success).toBe(false);

    mockFrom.mockImplementation(() => ({
      insert: () => ({
        select: () => ({
          single: () =>
            Promise.resolve({
              data: {
                id: 'bill-01',
                order_code: 'OPEN-1234',
                table_name: 'Meja 02 (Rombongan Andi)',
                subtotal: 44000,
                tax: 4400,
                total: 48400,
                cashier_name: 'Siti',
                kds_status: 'waiting',
                created_at: new Date().toISOString(),
              },
              error: null,
            }),
        }),
      }),
      update: () => ({
        eq: () => ({
          eq: () => Promise.resolve({ error: null }),
        }),
      }),
      delete: () => ({
        eq: () => ({
          eq: () => Promise.resolve({ error: null }),
        }),
      }),
    }));

    const saveRes = await usePosStore.getState().saveOpenBillToSupabase({
      storeId: 'store-1',
      table: 'Meja 02',
      customerName: 'Rombongan Andi',
      items: [{ id: 'p1', name: 'Ayam Geprek', price: 22000, qty: 2, notes: 'Pedas' }],
      subtotal: 44000,
      tax: 4400,
      total: 48400,
      cashierName: 'Siti',
    });
    expect(saveRes.success).toBe(true);
    expect(usePosStore.getState().openBills).toHaveLength(1);
    expect(usePosStore.getState().cart).toHaveLength(0);

    // Load ke cart
    usePosStore.getState().loadOpenBillToCart('bill-01');
    expect(usePosStore.getState().activeOpenBillId).toBe('bill-01');
    expect(usePosStore.getState().currentTable).toBe('Meja 02');
    expect(usePosStore.getState().cart).toHaveLength(1);

    // Pindah meja
    const moveRes = await usePosStore.getState().moveOpenBillTable('store-1', 'bill-01', 'Meja 05');
    expect(moveRes.success).toBe(true);
    expect(usePosStore.getState().openBills[0].table).toBe('Meja 05');

    // Hapus Open Bill juga membersihkan activeOpenBillId & cart
    const delRes = await usePosStore.getState().deleteOpenBill('store-1', 'bill-01');
    expect(delRes.success).toBe(true);
    expect(usePosStore.getState().openBills).toHaveLength(0);
    expect(usePosStore.getState().activeOpenBillId).toBeNull();
    expect(usePosStore.getState().cart).toHaveLength(0);
  });

  test('submitOrderToSupabase (Tunai & QRIS) memanggil RPC complete_pos_order dan menambah completedOrders', async () => {
    mockRpc.mockResolvedValueOnce({
      data: [{ order_id: 'ord-cash-1', order_code: '#ORD-206' }],
      error: null,
    });

    const res = await usePosStore.getState().submitOrderToSupabase({
      storeId: 'store-1',
      shiftId: 'shift-1',
      table: 'Meja 01',
      items: [{ id: 'p1', name: 'Ayam Geprek', price: 22000, qty: 1, notes: '' }],
      subtotal: 22000,
      tax: 2200,
      total: 24200,
      totalHpp: 10990,
      paymentMethod: 'cash',
      amountPaid: 50000,
      change: 25800,
      cashierName: 'Siti',
      customerName: 'Pak Joko',
    });

    expect(res.success).toBe(true);
    expect(res.orderCode).toBe('#ORD-206');
    expect(mockRpc).toHaveBeenCalledWith(
      'complete_pos_order',
      expect.objectContaining({
        p_payment_method: 'cash',
        p_total: 24200,
        p_table_name: 'Meja 01 • Pak Joko',
      })
    );
    expect(usePosStore.getState().completedOrders[0].isSettled).toBe(true);
    expect(usePosStore.getState().completedOrders[0].isDebt).toBe(false);
  });

  test('Alur Piutang / Kasbon (debt) -> Pelunasan Piutang (settleDebtOrder) via QRIS memperbarui status & shift', async () => {
    const mockShiftUpdate = jest.fn(() => ({
      eq: () => ({ eq: () => Promise.resolve({ error: null }) }),
    }));
    const mockAuditInsert = jest.fn(() => Promise.resolve({ error: null }));

    mockFrom.mockImplementation((table: string) => {
      if (table === 'orders') {
        return {
          insert: () => ({
            select: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    id: 'ord-debt-1',
                    created_at: new Date().toISOString(),
                    kds_status: 'waiting',
                  },
                  error: null,
                }),
            }),
          }),
          update: () => ({
            eq: () => ({ eq: () => Promise.resolve({ error: null }) }),
          }),
        };
      }
      if (table === 'shifts') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                single: () => Promise.resolve({ data: { cash_sales: 100000, qris_sales: 50000 } }),
              }),
            }),
          }),
          update: mockShiftUpdate,
        };
      }
      return { insert: mockAuditInsert };
    });

    const debtRes = await usePosStore.getState().submitOrderToSupabase({
      storeId: 'store-1',
      shiftId: 'shift-1',
      table: 'Meja 04',
      items: [{ id: 'p1', name: 'Nasi Goreng', price: 25000, qty: 2, notes: '' }],
      subtotal: 50000,
      tax: 5000,
      total: 55000,
      paymentMethod: 'debt',
      amountPaid: 0,
      change: 0,
      cashierName: 'Siti',
      customerName: 'Bu Ani',
    });

    expect(debtRes.success).toBe(true);
    expect(debtRes.orderCode).toMatch(/^KASBON-/);
    expect(usePosStore.getState().completedOrders[0].isDebt).toBe(true);
    expect(usePosStore.getState().completedOrders[0].isSettled).toBe(false);

    // Lunasi piutang via QRIS
    const settleRes = await usePosStore.getState().settleDebtOrder({
      storeId: 'store-1',
      orderId: 'ord-debt-1',
      method: 'qris',
      shiftId: 'shift-1',
      cashierName: 'Siti',
    });

    expect(settleRes.success).toBe(true);
    const updatedOrder = usePosStore.getState().completedOrders[0];
    expect(updatedOrder.isDebt).toBe(false);
    expect(updatedOrder.isSettled).toBe(true);
    expect(updatedOrder.orderCode).toMatch(/^#LUNAS-/);
    expect(mockShiftUpdate).toHaveBeenCalledWith({ qris_sales: 105000 });
    expect(mockAuditInsert).toHaveBeenCalledTimes(2); // 1 catat kasbon + 1 pelunasan
  });
});
