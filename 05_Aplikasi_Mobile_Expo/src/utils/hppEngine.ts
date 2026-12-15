import { Recipe, Ingredient, HppCalculationResult, UnitType } from '../types/inventory.types';
import { CartItem } from '../types/pos.types';

export function findRecipeForProduct(
  recipes: Record<string, Recipe>,
  productId: string,
  productName?: string,
  recipeId?: string
): Recipe | undefined {
  if (recipeId && recipes[recipeId]) return recipes[recipeId];
  if (recipes[productId]) return recipes[productId];
  const byMenuId = Object.values(recipes).find((r) => r.menuId === productId);
  if (byMenuId) return byMenuId;
  if (productName) {
    return Object.values(recipes).find(
      (r) => r.menuName.toLowerCase() === productName.toLowerCase()
    );
  }
  return undefined;
}

export function calculateRecipeHpp(
  recipe: Recipe,
  inventory: Record<string, Ingredient>
): HppCalculationResult {
  let totalHpp = 0;

  for (const item of recipe.ingredients) {
    const inv = inventory[item.invKey];
    if (inv) {
      const q = Number(item.qty) || 0;
      const c = Number(inv.cost) || 0;
      if (q > 0 && c > 0) {
        totalHpp += q * c;
      }
    }
  }

  const sellingPrice = Number(recipe.sellingPrice) || 0;
  const grossProfit = sellingPrice - totalHpp;
  const grossMarginPercent = sellingPrice > 0 ? (grossProfit / sellingPrice) * 100 : 0;

  return {
    totalHpp: Math.round(totalHpp),
    grossProfit: Math.round(grossProfit),
    grossMarginPercent: parseFloat(grossMarginPercent.toFixed(1)),
  };
}

/**
 * Konversi satuan pembelian (misal: beli 1 kg Rp 45.000) ke satuan resep (misal: 1000 g @ Rp 45/g)
 */
export function convertPurchaseToRecipeUnit(
  purchasePrice: number,
  purchaseQty: number,
  purchaseUnit: UnitType,
  recipeUnit: UnitType
): {
  valid: boolean;
  factor: number;
  convertedStock: number;
  costPerRecipeUnit: number;
  message?: string;
} {
  if (isNaN(purchasePrice) || purchasePrice <= 0 || isNaN(purchaseQty) || purchaseQty <= 0) {
    return {
      valid: false,
      factor: 1,
      convertedStock: 0,
      costPerRecipeUnit: 0,
      message: 'Harga beli dan jumlah pembelian harus lebih dari 0.',
    };
  }

  let factor = 1;
  if (purchaseUnit === recipeUnit) {
    factor = 1;
  } else if (purchaseUnit === 'kg' && recipeUnit === 'g') {
    factor = 1000;
  } else if (purchaseUnit === 'g' && recipeUnit === 'kg') {
    factor = 0.001;
  } else if (purchaseUnit === 'liter' && recipeUnit === 'ml') {
    factor = 1000;
  } else if (purchaseUnit === 'ml' && recipeUnit === 'liter') {
    factor = 0.001;
  } else {
    return {
      valid: false,
      factor: 1,
      convertedStock: 0,
      costPerRecipeUnit: 0,
      message: `Satuan "${purchaseUnit}" tidak dapat dikonversi langsung ke "${recipeUnit}".`,
    };
  }

  const convertedStock = Number((purchaseQty * factor).toFixed(2));
  const costPerRecipeUnit = Number((purchasePrice / convertedStock).toFixed(2));

  return {
    valid: true,
    factor,
    convertedStock,
    costPerRecipeUnit,
  };
}

/**
 * Rekomendasi harga jual berdasarkan Total HPP dan Target Gross Margin (%)
 * Dibulatkan ke atas kelipatan Rp 500 agar wajar untuk harga menu warung/resto.
 */
export function calculateSuggestedSellingPrice(
  totalHpp: number,
  targetMarginPercent: number
): number {
  if (isNaN(totalHpp) || totalHpp <= 0) return 0;
  if (isNaN(targetMarginPercent)) return Math.ceil(totalHpp / 500) * 500;
  const clampedMargin = Math.min(95, Math.max(1, targetMarginPercent));
  const rawPrice = totalHpp / (1 - clampedMargin / 100);
  return Math.ceil(rawPrice / 500) * 500;
}

export function calculateCartTotals(
  items: { price: number; qty: number }[],
  taxRatePercent = 10,
  discountAmount = 0
): { subtotal: number; discount: number; taxableAmount: number; tax: number; total: number } {
  const subtotal = items.reduce((acc, curr) => acc + curr.price * curr.qty, 0);
  const safeDiscount = Math.min(subtotal, Math.max(0, Number(discountAmount) || 0));
  const taxableAmount = Math.max(0, subtotal - safeDiscount);
  const safeRate = isNaN(taxRatePercent) ? 0 : Math.max(0, taxRatePercent);
  const tax = Math.round(taxableAmount * (safeRate / 100));
  const total = taxableAmount + tax;

  return { subtotal, discount: Math.round(safeDiscount), taxableAmount, tax, total };
}

export function calculateCartHpp(
  items: CartItem[],
  recipes: Record<string, Recipe>,
  inventory: Record<string, Ingredient>
): number {
  let sum = 0;
  for (const item of items) {
    const recipe = findRecipeForProduct(recipes, item.id, item.name, item.recipeId);
    if (recipe) {
      const { totalHpp } = calculateRecipeHpp(recipe, inventory);
      sum += totalHpp * item.qty;
    }
  }
  return Math.round(sum);
}

/**
 * Hitung porsi maksimum yang tersedia berdasarkan ketersediaan stok bahan di gudang
 */
export function calculateMaxPortions(
  recipe: Recipe,
  inventory: Record<string, Ingredient>
): number {
  if (!recipe || !recipe.ingredients || recipe.ingredients.length === 0) return 999;

  let minPortions = Infinity;

  for (const ing of recipe.ingredients) {
    const stockItem = inventory[ing.invKey];
    if (!stockItem) continue;
    const qty = Number(ing.qty);
    const stock = Number(stockItem.stock);
    if (isNaN(qty) || qty <= 0 || isNaN(stock)) continue;
    const available = Math.floor(stock / qty);
    if (available < minPortions) {
      minPortions = available;
    }
  }

  return minPortions === Infinity ? 0 : Math.max(0, minPortions);
}

export interface StockShortage {
  ingredientId: string;
  ingredientName: string;
  required: number;
  available: number;
  unit: UnitType;
}

/**
 * Validasi gabungan stok bahan baku untuk seluruh item di keranjang (termasuk bahan bersama antar menu)
 */
export function validateStockForCart(
  items: CartItem[],
  recipes: Record<string, Recipe>,
  inventory: Record<string, Ingredient>
): { valid: boolean; shortages: StockShortage[] } {
  const requiredMap: Record<string, number> = {};

  for (const item of items) {
    const recipe = findRecipeForProduct(recipes, item.id, item.name, item.recipeId);
    if (!recipe) continue;
    for (const ing of recipe.ingredients) {
      const need = (Number(ing.qty) || 0) * item.qty;
      requiredMap[ing.invKey] = (requiredMap[ing.invKey] || 0) + need;
    }
  }

  const shortages: StockShortage[] = [];
  for (const [invKey, required] of Object.entries(requiredMap)) {
    const stockItem = inventory[invKey];
    if (!stockItem) continue;
    if (required > stockItem.stock) {
      shortages.push({
        ingredientId: invKey,
        ingredientName: stockItem.name,
        required,
        available: stockItem.stock,
        unit: stockItem.unit,
      });
    }
  }

  return {
    valid: shortages.length === 0,
    shortages,
  };
}
