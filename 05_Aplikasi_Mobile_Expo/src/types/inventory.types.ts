export type UnitType = 'g' | 'ml' | 'pcs' | 'kg' | 'liter';

export interface Ingredient {
  id: string; // uuid from Supabase or local key
  name: string;
  stock: number;
  unit: UnitType;
  cost: number; // buy cost per unit
  minStock?: number;
}

export interface RecipeItem {
  id?: string;
  invKey: string;
  qty: number;
}

export interface Recipe {
  id: string;
  menuId: string;
  menuName: string;
  sellingPrice: number;
  ingredients: RecipeItem[];
}

export interface HppCalculationResult {
  totalHpp: number;
  grossProfit: number;
  grossMarginPercent: number;
}

export interface StockMutation {
  id: string;
  time: string;
  ingredientId: string;
  ingredientName: string;
  type: 'in' | 'out' | 'adjust';
  amount: number;
  unit: UnitType;
  remainingStock: number;
  note: string;
}
