jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const mockOrderUpdateEq = jest.fn(() => Promise.resolve({ error: null }));
const mockIngUpdateEq2 = jest.fn(() => Promise.resolve({ error: null }));
const mockAuditInsert = jest.fn(() => Promise.resolve({ error: null }));

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: jest.fn((table: string) => {
      if (table === 'orders') {
        return {
          update: jest.fn(() => ({
            eq: mockOrderUpdateEq,
          })),
        };
      }
      if (table === 'ingredients') {
        return {
          update: jest.fn(() => ({
            eq: jest.fn(() => ({
              eq: mockIngUpdateEq2,
            })),
          })),
        };
      }
      if (table === 'audit_logs') {
        return {
          insert: mockAuditInsert,
        };
      }
      return {
        update: jest.fn(() => ({ eq: jest.fn(() => Promise.resolve({ error: null })) })),
        insert: jest.fn(() => Promise.resolve({ error: null })),
      };
    }),
  },
}));

import { useKdsStore } from '../src/store/useKdsStore';
import { useInventoryStore } from '../src/store/useInventoryStore';
import { calculateMaxPortions, validateStockForCart } from '../src/utils/hppEngine';
import { Ingredient, Recipe } from '../src/types/inventory.types';

describe('Revisi: Batalkan Pesanan Dapur (KDS) & Koneksi Stok Menu ke Gudang', () => {
  beforeEach(() => {
    useKdsStore.getState().resetKds();
    mockOrderUpdateEq.mockClear();
    mockIngUpdateEq2.mockClear();
    mockAuditInsert.mockClear();
  });

  test('KDS cancelOrder membatalkan pesanan aktif, menyimpan audit log, dan menolak recall ulang', async () => {
    useKdsStore.getState().addKitchenOrderLocal({
      id: 'ord-cancel-1',
      orderCode: '#ORD-401',
      table: 'Meja 03',
      items: [{ name: 'Ayam Geprek Sambal Bawang', qty: 2, notes: 'Pedas', station: 'kitchen' }],
    });

    expect(useKdsStore.getState().orders).toHaveLength(1);

    const res = await useKdsStore.getState().cancelOrder({
      orderId: 'ord-cancel-1',
      storeId: 'store-1',
      cancelledBy: 'Chef Agus',
      reason: 'Stok ayam mendadak habis',
    });

    expect(res.success).toBe(true);
    expect(mockOrderUpdateEq).toHaveBeenCalledWith('id', 'ord-cancel-1');
    expect(mockAuditInsert).toHaveBeenCalledTimes(1);
    expect(useKdsStore.getState().orders).toHaveLength(0);
    expect(useKdsStore.getState().completedHistory[0].isCancelled).toBe(true);

    // Pesanan yang sudah dibatalkan tidak boleh bisa di-Recall kembali ke antrean aktif
    const recallRes = await useKdsStore.getState().recallOrder('ord-cancel-1', 'store-1');
    expect(recallRes.success).toBe(false);
    expect(recallRes.message).toContain('dibatalkan');
  });

  test('restoreStockInSupabase mengembalikan stok bahan baku gudang saat pesanan dapur dibatalkan', async () => {
    const inv: Record<string, Ingredient> = {
      ayam: { id: 'ayam', name: 'Ayam Fillet', unit: 'g', stock: 300, cost: 50, minStock: 200 },
      beras: { id: 'beras', name: 'Beras', unit: 'g', stock: 500, cost: 15, minStock: 200 },
    };
    const rec: Record<string, Recipe> = {
      'menu-1': {
        id: 'menu-1',
        menuId: 'menu-1',
        menuName: 'Ayam Geprek',
        sellingPrice: 22000,
        ingredients: [
          { id: 'r1', invKey: 'ayam', qty: 150 },
          { id: 'r2', invKey: 'beras', qty: 100 },
        ],
      },
    };
    useInventoryStore.getState().hydrateInventory({ inventory: inv, recipes: rec, stockMutations: [] });

    await useInventoryStore.getState().restoreStockInSupabase(
      'store-1',
      [{ id: 'menu-1', name: 'Ayam Geprek', qty: 2 }],
      '#ORD-401'
    );

    const updated = useInventoryStore.getState().inventory;
    expect(updated.ayam.stock).toBe(600); // 300 + (150 * 2)
    expect(updated.beras.stock).toBe(700); // 500 + (100 * 2)
    expect(useInventoryStore.getState().stockMutations[0].type).toBe('in');
    expect(useInventoryStore.getState().stockMutations[0].note).toContain('Batal Dapur');
  });

  test('Jika SALAH SATU bahan di gudang habis (stok 0), menu otomatis HABIS (0 porsi) & ditolak di Kasir', () => {
    const warehouseWithOneEmpty: Record<string, Ingredient> = {
      ayam: { id: 'ayam', name: 'Ayam Fillet', unit: 'g', stock: 5000, cost: 50, minStock: 200 },
      beras: { id: 'beras', name: 'Beras', unit: 'g', stock: 5000, cost: 15, minStock: 200 },
      cabai: { id: 'cabai', name: 'Cabai Rawit', unit: 'g', stock: 0, cost: 80, minStock: 100 }, // HABIS!
    };
    const recipe: Recipe = {
      id: 'menu-geprek',
      menuId: 'menu-geprek',
      menuName: 'Ayam Geprek Sambal Bawang',
      sellingPrice: 22000,
      ingredients: [
        { id: 'r1', invKey: 'ayam', qty: 150 },
        { id: 'r2', invKey: 'beras', qty: 150 },
        { id: 'r3', invKey: 'cabai', qty: 20 },
      ],
    };

    // Walaupun Ayam & Beras masih 5000g, karena Cabai = 0g maka porsi tersedia WAJIB 0 (HABIS)
    expect(calculateMaxPortions(recipe, warehouseWithOneEmpty)).toBe(0);

    const validation = validateStockForCart(
      [{ id: 'menu-geprek', name: 'Ayam Geprek Sambal Bawang', price: 22000, qty: 1, notes: '' }],
      { 'menu-geprek': recipe },
      warehouseWithOneEmpty
    );
    expect(validation.valid).toBe(false);
    expect(validation.shortages[0].ingredientName).toBe('Cabai Rawit');
    expect(validation.shortages[0].available).toBe(0);
  });

  test('Menu baru dengan Stok Porsi ke Gudang (15 porsi) otomatis sinkron & habis saat stok 0', () => {
    const inv: Record<string, Ingredient> = {
      ing_soto: { id: 'ing_soto', name: 'Stok Soto Ayam', unit: 'pcs', stock: 15, cost: 10000, minStock: 5 },
    };
    const recipe: Recipe = {
      id: 'menu-soto',
      menuId: 'menu-soto',
      menuName: 'Soto Ayam Lamongan',
      sellingPrice: 20000,
      ingredients: [{ id: 'r-soto', invKey: 'ing_soto', qty: 1 }],
    };

    expect(calculateMaxPortions(recipe, inv)).toBe(15);

    // Simulasi stok gudang habis
    inv.ing_soto.stock = 0;
    expect(calculateMaxPortions(recipe, inv)).toBe(0);
  });
});
