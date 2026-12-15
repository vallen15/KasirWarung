import {
  calculateCartHpp,
  calculateCartTotals,
  calculateMaxPortions,
  calculateRecipeHpp,
  calculateSuggestedSellingPrice,
  convertPurchaseToRecipeUnit,
  findRecipeForProduct,
  validateStockForCart,
} from '../src/utils/hppEngine';
import { INITIAL_INVENTORY, INITIAL_RECIPES } from '../src/constants/seedData';
import { getSmartCashSuggestions } from '../src/utils/formatters';
import { CartItem, } from '../src/types/pos.types';
import { Ingredient, Recipe } from '../src/types/inventory.types';

describe('Fokus 1: Akurasi Kalkulator HPP, Resep (BOM) & Validasi Stok Bahan Baku', () => {
  test('AC-1.2 & AC-1.3: Menghitung Total HPP, Laba Kotor, dan Gross Margin Ayam Geprek secara presisi', () => {
    const recipe = INITIAL_RECIPES.rec_ayam_geprek;
    const res = calculateRecipeHpp(recipe, INITIAL_INVENTORY);
    // 150*45(6750) + 40*25(1000) + 25*60(1500) + 30*18(540) + 15*30(450) + 1*750(750) = 10990
    expect(res.totalHpp).toBe(10990);
    expect(res.grossProfit).toBe(11010);
    expect(res.grossMarginPercent).toBe(50.0);
  });

  test('AC-1.2: Menghitung HPP untuk seluruh 5 menu katalog utama tanpa NaN', () => {
    Object.values(INITIAL_RECIPES).forEach((rec) => {
      const res = calculateRecipeHpp(rec, INITIAL_INVENTORY);
      expect(res.totalHpp).toBeGreaterThan(0);
      expect(Number.isNaN(res.grossMarginPercent)).toBe(false);
    });
  });

  test('Boundary: Menangani harga jual lebih rendah dari HPP (Gross Margin negatif)', () => {
    const lossRecipe: Recipe = {
      ...INITIAL_RECIPES.rec_ayam_geprek,
      sellingPrice: 8000,
    };
    const res = calculateRecipeHpp(lossRecipe, INITIAL_INVENTORY);
    expect(res.grossProfit).toBeLessThan(0);
    expect(res.grossMarginPercent).toBeLessThan(0);
  });

  test('Boundary: Mengabaikan item bahan dengan kuantitas <= 0 atau tidak terdaftar', () => {
    const dirtyRecipe: Recipe = {
      id: 'rec_dirty',
      menuId: 'p_dirty',
      menuName: 'Test Menu',
      sellingPrice: 10000,
      ingredients: [
        { invKey: 'ayam_fillet', qty: -50 },
        { invKey: 'tepung_crispy', qty: 0 },
        { invKey: 'tidak_ada', qty: 100 },
      ],
    };
    const res = calculateRecipeHpp(dirtyRecipe, INITIAL_INVENTORY);
    expect(res.totalHpp).toBe(0);
    expect(res.grossMarginPercent).toBe(100);
  });

  test('Konversi Satuan Pasar -> Satuan Resep: 1 kg Rp 45.000 = 1000 g @ Rp 45/g', () => {
    const conv = convertPurchaseToRecipeUnit(45000, 1, 'kg', 'g');
    expect(conv.valid).toBe(true);
    expect(conv.convertedStock).toBe(1000);
    expect(conv.costPerRecipeUnit).toBe(45);
  });

  test('Konversi Satuan Pasar -> Satuan Resep: 2 liter Rp 40.000 = 2000 ml @ Rp 20/ml', () => {
    const conv = convertPurchaseToRecipeUnit(40000, 2, 'liter', 'ml');
    expect(conv.valid).toBe(true);
    expect(conv.convertedStock).toBe(2000);
    expect(conv.costPerRecipeUnit).toBe(20);
  });

  test('Negative: Menolak konversi satuan tidak kompatibel (kg -> ml) atau nilai <= 0', () => {
    expect(convertPurchaseToRecipeUnit(10000, 1, 'kg', 'ml').valid).toBe(false);
    expect(convertPurchaseToRecipeUnit(0, 1, 'kg', 'g').valid).toBe(false);
    expect(convertPurchaseToRecipeUnit(10000, -2, 'kg', 'g').valid).toBe(false);
  });

  test('Simulasi Target Margin -> Saran Harga Jual (pembulatan kelipatan Rp 500)', () => {
    // HPP 10.990, target margin 50% -> raw 21.980 -> dibulatkan ke Rp 22.000
    expect(calculateSuggestedSellingPrice(10990, 50)).toBe(22000);
    // HPP 10.000, target margin 60% -> raw 25.000 -> Rp 25.000
    expect(calculateSuggestedSellingPrice(10000, 60)).toBe(25000);
    expect(calculateSuggestedSellingPrice(0, 50)).toBe(0);
  });

  test('AC-1.4: Menghitung kapasitas porsi maksimum berdasarkan bahan paling terbatas', () => {
    const tightInv: Record<string, Ingredient> = {
      ...INITIAL_INVENTORY,
      ayam_fillet: { ...INITIAL_INVENTORY.ayam_fillet, stock: 350 }, // 350 / 150 = 2 porsi
    };
    const maxP = calculateMaxPortions(INITIAL_RECIPES.rec_ayam_geprek, tightInv);
    expect(maxP).toBe(2);
  });

  test('Validasi stok gabungan keranjang (2 menu memakai Cup 16oz yang sama)', () => {
    const limitedInv: Record<string, Ingredient> = {
      ...INITIAL_INVENTORY,
      cup_16oz: { ...INITIAL_INVENTORY.cup_16oz, stock: 2 },
    };
    const cart: CartItem[] = [
      { id: 'p3', name: 'Es Kopi Susu Gula Aren', price: 18000, qty: 2, notes: '', recipeId: 'rec_kopi_susu' },
      { id: 'p4', name: 'Es Teh Manis Jumbo', price: 6000, qty: 1, notes: '', recipeId: 'rec_es_teh' },
    ];
    const check = validateStockForCart(cart, INITIAL_RECIPES, limitedInv);
    expect(check.valid).toBe(false);
    expect(check.shortages[0].ingredientId).toBe('cup_16oz');
    expect(check.shortages[0].required).toBe(3);
    expect(check.shortages[0].available).toBe(2);
  });

  test('Kalkulasi total keranjang dengan Diskon & Pajak PB1 10%', () => {
    const totals = calculateCartTotals([{ price: 50000, qty: 2 }], 10, 20000);
    // subtotal 100.000 - diskon 20.000 = 80.000; PB1 10% = 8.000; total = 88.000
    expect(totals.subtotal).toBe(100000);
    expect(totals.discount).toBe(20000);
    expect(totals.tax).toBe(8000);
    expect(totals.total).toBe(88000);
  });

  test('Find recipe by productId, recipeId, dan hitung total HPP keranjang', () => {
    const found = findRecipeForProduct(INITIAL_RECIPES, 'p1', undefined, 'rec_ayam_geprek');
    expect(found?.id).toBe('rec_ayam_geprek');
    const cartHpp = calculateCartHpp(
      [{ id: 'p1', name: 'Ayam Geprek Sambal Bawang', price: 22000, qty: 2, notes: '', recipeId: 'rec_ayam_geprek' }],
      INITIAL_RECIPES,
      INITIAL_INVENTORY
    );
    expect(cartHpp).toBe(21980);
  });

  test('Tombol Cepat Uang Tunai Dinamis selalu menghasilkan nominal > total tagihan (termasuk > Rp 100.000)', () => {
    const s1 = getSmartCashSuggestions(24200);
    expect(s1.length).toBeGreaterThanOrEqual(3);
    s1.forEach((amt) => expect(amt).toBeGreaterThan(24200));
    expect(s1).toContain(25000);
    expect(s1).toContain(50000);

    const s2 = getSmartCashSuggestions(135000);
    s2.forEach((amt) => expect(amt).toBeGreaterThan(135000));
    expect(s2).toContain(140000);
    expect(s2).toContain(150000);
    expect(s2).toContain(200000);
  });
});
