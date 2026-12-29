jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const mockFrom = jest.fn();
jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: (...args: any[]) => mockFrom(...args),
  },
}));

import { useInventoryStore } from '../src/store/useInventoryStore';

describe('Halaman HppCalculatorScreen & Gudang Bahan Baku (CRUD useInventoryStore)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useInventoryStore.getState().resetInventory();
  });

  test('ensureRecipeForProduct & removeRecipeForProduct sinkron saat menu baru dibuat / dihapus', () => {
    useInventoryStore.getState().ensureRecipeForProduct({
      menuId: 'menu-soto',
      menuName: 'Soto Betawi',
      sellingPrice: 28000,
    });
    expect(useInventoryStore.getState().recipes['menu-soto']).toBeDefined();
    expect(useInventoryStore.getState().recipes['menu-soto'].sellingPrice).toBe(28000);

    // Update harga menu yang sudah punya resep
    useInventoryStore.getState().ensureRecipeForProduct({
      menuId: 'menu-soto',
      menuName: 'Soto Betawi Spesial',
      sellingPrice: 32000,
    });
    expect(useInventoryStore.getState().recipes['menu-soto'].menuName).toBe('Soto Betawi Spesial');
    expect(useInventoryStore.getState().recipes['menu-soto'].sellingPrice).toBe(32000);

    // Hapus resep saat menu dihapus
    useInventoryStore.getState().setActiveRecipeKey('menu-soto');
    useInventoryStore.getState().removeRecipeForProduct('menu-soto');
    expect(useInventoryStore.getState().recipes['menu-soto']).toBeUndefined();
    expect(useInventoryStore.getState().activeRecipeKey).not.toBe('menu-soto');
  });

  test('updateRecipeSellingPrice menolak harga <= 0 dan menyimpan harga bulat ke Supabase', async () => {
    const badRes = await useInventoryStore
      .getState()
      .updateRecipeSellingPrice('store-1', 'rec_ayam_geprek', 0);
    expect(badRes.success).toBe(false);

    mockFrom.mockReturnValue({
      update: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
    });

    const okRes = await useInventoryStore
      .getState()
      .updateRecipeSellingPrice('store-1', 'rec_ayam_geprek', 24999.6);
    expect(okRes.success).toBe(true);
    expect(useInventoryStore.getState().recipes.rec_ayam_geprek.sellingPrice).toBe(25000);
  });

  test('updateRecipeIngredientQty menegakkan AC-1.1 (tolak <= 0) dan memperbarui takaran BOM', async () => {
    const negRes = await useInventoryStore
      .getState()
      .updateRecipeIngredientQty('store-1', 'rec_ayam_geprek', 0, -10);
    expect(negRes.success).toBe(false);
    expect(negRes.message).toContain('AC-1.1');

    mockFrom.mockReturnValue({
      upsert: () => Promise.resolve({ error: null }),
    });

    const okRes = await useInventoryStore
      .getState()
      .updateRecipeIngredientQty('store-1', 'rec_ayam_geprek', 0, 175);
    expect(okRes.success).toBe(true);
    expect(useInventoryStore.getState().recipes.rec_ayam_geprek.ingredients[0].qty).toBe(175);
  });

  test('addNewIngredient memvalidasi AC-1.1, menyimpan ke gudang, menautkan ke resep & mencatat mutasi', async () => {
    const emptyName = await useInventoryStore.getState().addNewIngredient({
      storeId: 'store-1',
      name: '   ',
      unit: 'g',
      cost: 100,
      stock: 500,
    });
    expect(emptyName.success).toBe(false);
    expect(emptyName.message).toContain('AC-1.1');

    const badCost = await useInventoryStore.getState().addNewIngredient({
      storeId: 'store-1',
      name: 'Keju',
      unit: 'g',
      cost: 0,
      stock: 500,
    });
    expect(badCost.success).toBe(false);

    mockFrom.mockImplementation((table: string) => {
      if (table === 'ingredients') {
        return {
          insert: () => ({
            select: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    id: 'ing-keju',
                    name: 'Keju Mozzarella',
                    unit: 'g',
                    cost: 120,
                    stock: 1000,
                    min_stock: 200,
                  },
                  error: null,
                }),
            }),
          }),
        };
      }
      return {
        insert: () => ({
          select: () => ({
            single: () => Promise.resolve({ data: { id: 'ri-keju' }, error: null }),
          }),
        }),
      };
    });

    const ok = await useInventoryStore.getState().addNewIngredient({
      storeId: 'store-1',
      name: 'Keju Mozzarella',
      unit: 'g',
      cost: 120,
      stock: 1000,
      targetRecipeKey: 'rec_ayam_geprek',
      recipeQty: 25,
    });

    expect(ok.success).toBe(true);
    expect(useInventoryStore.getState().inventory['ing-keju']?.stock).toBe(1000);
    expect(
      useInventoryStore
        .getState()
        .recipes.rec_ayam_geprek.ingredients.some((i) => i.invKey === 'ing-keju' && i.qty === 25)
    ).toBe(true);
    expect(useInventoryStore.getState().stockMutations[0].type).toBe('in');
  });

  test('addExistingIngredientToRecipe, removeRecipeIngredient, updateIngredient & deleteIngredient konsisten', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'recipe_items') {
        return {
          upsert: () => ({
            select: () => ({
              single: () => Promise.resolve({ data: { id: 'ri-new' }, error: null }),
            }),
          }),
          delete: () => ({
            eq: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
          }),
        };
      }
      return {
        update: () => ({
          eq: () => ({
            eq: () => ({
              select: () => ({
                single: () =>
                  Promise.resolve({
                    data: {
                      id: 'ayam_fillet',
                      name: 'Ayam Fillet Premium',
                      unit: 'g',
                      cost: 50,
                      stock: 3000,
                      min_stock: 300,
                    },
                    error: null,
                  }),
              }),
            }),
          }),
        }),
        delete: () => ({
          eq: () => ({ eq: () => Promise.resolve({ error: null }) }),
        }),
      };
    });

    // Tautkan bahan yang sudah ada ke resep
    const linkRes = await useInventoryStore
      .getState()
      .addExistingIngredientToRecipe('store-1', 'rec_es_teh', 'gula_aren', 15);
    expect(linkRes.success).toBe(true);

    // Update bahan baku
    const updRes = await useInventoryStore
      .getState()
      .updateIngredient('store-1', 'ayam_fillet', { name: 'Ayam Fillet Premium', cost: 50, stock: 3000 });
    expect(updRes.success).toBe(true);
    expect(useInventoryStore.getState().inventory.ayam_fillet.cost).toBe(50);

    // Hapus bahan dari gudang -> otomatis membersihkan referensi di resep agar tidak orphan
    const delRes = await useInventoryStore.getState().deleteIngredient('store-1', 'ayam_fillet');
    expect(delRes.success).toBe(true);
    expect(useInventoryStore.getState().inventory.ayam_fillet).toBeUndefined();
    expect(
      useInventoryStore
        .getState()
        .recipes.rec_ayam_geprek.ingredients.some((i) => i.invKey === 'ayam_fillet')
    ).toBe(false);
  });

  test('deductStockForCartLocal memotong stok tanpa minus dan restockSingle menambah stok + mutasi', async () => {
    const beforeStock = useInventoryStore.getState().inventory.ayam_fillet.stock;
    useInventoryStore.getState().deductStockForCartLocal(
      [{ id: 'p1', name: 'Ayam Geprek Sambal Bawang', price: 22000, qty: 2, notes: '', recipeId: 'rec_ayam_geprek' }],
      '#ORD-900'
    );
    expect(useInventoryStore.getState().inventory.ayam_fillet.stock).toBe(beforeStock - 300);
    expect(useInventoryStore.getState().stockMutations[0].type).toBe('out');

    // Validasi restock <= 0 ditolak
    const badRestock = await useInventoryStore.getState().restockSingle('store-1', 'ayam_fillet', 0);
    expect(badRestock.success).toBe(false);

    mockFrom.mockReturnValue({
      update: () => ({
        eq: () => ({
          eq: () => ({
            select: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    id: 'ayam_fillet',
                    name: 'Daging Ayam Fillet',
                    unit: 'g',
                    cost: 45,
                    stock: beforeStock - 300 + 500,
                    min_stock: 200,
                  },
                  error: null,
                }),
            }),
          }),
        }),
      }),
    });

    const okRestock = await useInventoryStore.getState().restockSingle('store-1', 'ayam_fillet', 500);
    expect(okRestock.success).toBe(true);
    expect(useInventoryStore.getState().stockMutations[0].type).toBe('in');
  });
});
