import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { Ingredient, Recipe, StockMutation, UnitType } from '../types/inventory.types';
import { CartItem } from '../types/pos.types';
import { INITIAL_INVENTORY, INITIAL_RECIPES } from '../constants/seedData';
import { formatTime } from '../utils/formatters';
import { findRecipeForProduct } from '../utils/hppEngine';

interface InventoryState {
  inventory: Record<string, Ingredient>;
  recipes: Record<string, Recipe>;
  activeRecipeKey: string;
  stockMutations: StockMutation[];

  hydrateInventory: (data: {
    inventory: Record<string, Ingredient>;
    recipes: Record<string, Recipe>;
    stockMutations?: StockMutation[];
  }) => void;
  setActiveRecipeKey: (key: string) => void;

  ensureRecipeForProduct: (params: {
    menuId: string;
    menuName: string;
    sellingPrice: number;
  }) => void;

  removeRecipeForProduct: (menuId: string) => void;

  updateRecipeSellingPrice: (
    storeId: string,
    recipeKey: string,
    newPrice: number
  ) => Promise<{ success: boolean; message?: string }>;

  updateRecipeIngredientQty: (
    storeId: string,
    recipeKey: string,
    index: number,
    newQty: number
  ) => Promise<{ success: boolean; message?: string }>;

  addNewIngredient: (params: {
    storeId: string;
    name: string;
    unit: UnitType;
    cost: number;
    stock: number;
    targetRecipeKey?: string;
    recipeQty?: number;
  }) => Promise<{ success: boolean; message?: string }>;

  addExistingIngredientToRecipe: (
    storeId: string,
    recipeKey: string,
    ingredientId: string,
    qty: number
  ) => Promise<{ success: boolean; message?: string }>;

  removeRecipeIngredient: (
    storeId: string,
    recipeKey: string,
    index: number
  ) => Promise<{ success: boolean; message?: string }>;

  updateIngredient: (
    storeId: string,
    ingredientId: string,
    updates: Partial<Pick<Ingredient, 'name' | 'unit' | 'cost' | 'stock' | 'minStock'>>
  ) => Promise<{ success: boolean; message?: string }>;

  deleteIngredient: (
    storeId: string,
    ingredientId: string
  ) => Promise<{ success: boolean; message?: string }>;

  deductStockForCartLocal: (items: CartItem[], orderCode?: string) => void;
  deductStockInSupabase: (storeId: string, items: CartItem[], orderCode?: string) => Promise<void>;
  restoreStockInSupabase: (
    storeId: string,
    items: { id?: string; name: string; qty: number; recipeId?: string }[],
    orderCode?: string
  ) => Promise<void>;

  restockAll: (storeId: string, amount?: number) => Promise<void>;
  restockSingle: (
    storeId: string,
    ingredientId: string,
    amount: number
  ) => Promise<{ success: boolean; message?: string }>;
  resetInventory: () => void;
}

export const useInventoryStore = create<InventoryState>()(
  persist(
    (set, get) => ({
      inventory: INITIAL_INVENTORY,
      recipes: INITIAL_RECIPES,
      activeRecipeKey: 'rec_ayam_geprek',
      stockMutations: [],

      hydrateInventory: ({ inventory, recipes, stockMutations }) =>
        set((state) => {
          const keys = Object.keys(recipes);
          const nextActive = recipes[state.activeRecipeKey]
            ? state.activeRecipeKey
            : keys[0] || '';
          return {
            inventory,
            recipes,
            activeRecipeKey: nextActive,
            stockMutations: stockMutations ?? state.stockMutations,
          };
        }),

      setActiveRecipeKey: (key) => set({ activeRecipeKey: key }),

      ensureRecipeForProduct: ({ menuId, menuName, sellingPrice }) => {
        const state = get();
        const existing = findRecipeForProduct(state.recipes, menuId, menuName);
        if (existing) {
          set({
            recipes: {
              ...state.recipes,
              [existing.id]: {
                ...existing,
                menuName,
                sellingPrice,
              },
            },
          });
          return;
        }
        set({
          recipes: {
            ...state.recipes,
            [menuId]: {
              id: menuId,
              menuId,
              menuName,
              sellingPrice,
              ingredients: [],
            },
          },
        });
      },

      removeRecipeForProduct: (menuId) => {
        const state = get();
        const nextRecipes: Record<string, Recipe> = {};
        Object.entries(state.recipes).forEach(([k, rec]) => {
          if (rec.menuId !== menuId && k !== menuId) {
            nextRecipes[k] = rec;
          }
        });
        const keys = Object.keys(nextRecipes);
        set({
          recipes: nextRecipes,
          activeRecipeKey: nextRecipes[state.activeRecipeKey]
            ? state.activeRecipeKey
            : keys[0] || '',
        });
      },

      updateRecipeSellingPrice: async (storeId, recipeKey, newPrice) => {
        if (isNaN(newPrice) || newPrice <= 0) {
          return { success: false, message: 'Harga jual harus lebih dari Rp 0!' };
        }
        const state = get();
        const recipe = state.recipes[recipeKey];
        if (!recipe) return { success: false, message: 'Resep tidak ditemukan!' };

        const roundedPrice = Math.round(newPrice);
        const { error } = await supabase
          .from('products')
          .update({ price: roundedPrice })
          .eq('id', recipe.menuId)
          .eq('store_id', storeId);

        if (error) return { success: false, message: error.message };

        set({
          recipes: {
            ...state.recipes,
            [recipeKey]: { ...recipe, sellingPrice: roundedPrice },
          },
        });
        return { success: true };
      },

      updateRecipeIngredientQty: async (storeId, recipeKey, index, newQty) => {
        if (isNaN(newQty) || newQty <= 0) {
          return {
            success: false,
            message: 'Validasi AC-1.1: Kuantitas bahan baku tidak boleh nol atau negatif!',
          };
        }

        const state = get();
        const recipe = state.recipes[recipeKey];
        const targetItem = recipe?.ingredients[index];
        if (!recipe || !targetItem) {
          return { success: false, message: 'Resep atau bahan baku tidak ditemukan!' };
        }

        const { error } = await supabase
          .from('recipe_items')
          .upsert(
            {
              store_id: storeId,
              product_id: recipe.menuId,
              ingredient_id: targetItem.invKey,
              qty: newQty,
            },
            { onConflict: 'product_id,ingredient_id' }
          );

        if (error) {
          return { success: false, message: error.message };
        }

        const updatedIngredients = [...recipe.ingredients];
        updatedIngredients[index] = { ...targetItem, qty: newQty };

        set({
          recipes: {
            ...state.recipes,
            [recipeKey]: { ...recipe, ingredients: updatedIngredients },
          },
        });

        return { success: true };
      },

      addNewIngredient: async ({
        storeId,
        name,
        unit,
        cost,
        stock,
        targetRecipeKey,
        recipeQty,
      }) => {
        if (!name.trim()) {
          return { success: false, message: 'Validasi AC-1.1: Nama bahan baku wajib diisi!' };
        }
        if (isNaN(cost) || cost <= 0 || isNaN(stock) || stock < 0) {
          return {
            success: false,
            message: 'Validasi AC-1.1: Harga satuan wajib > 0 dan stok tidak boleh negatif!',
          };
        }
        if (targetRecipeKey && (recipeQty === undefined || isNaN(recipeQty) || recipeQty <= 0)) {
          return {
            success: false,
            message: 'Validasi AC-1.1: Takaran resep wajib bernilai lebih dari 0!',
          };
        }

        const { data: ingRow, error: ingErr } = await supabase
          .from('ingredients')
          .insert({
            store_id: storeId,
            name: name.trim(),
            unit,
            cost,
            stock,
          })
          .select('*')
          .single();

        if (ingErr) {
          return { success: false, message: ingErr.message };
        }

        const newIngredient: Ingredient = {
          id: ingRow.id,
          name: ingRow.name,
          unit: ingRow.unit as UnitType,
          cost: Number(ingRow.cost),
          stock: Number(ingRow.stock),
          minStock: Number(ingRow.min_stock ?? 200),
        };

        const state = get();
        const updatedRecipes = { ...state.recipes };

        if (targetRecipeKey && updatedRecipes[targetRecipeKey] && recipeQty) {
          const targetRecipe = updatedRecipes[targetRecipeKey];
          const { data: recRow, error: recErr } = await supabase
            .from('recipe_items')
            .insert({
              store_id: storeId,
              product_id: targetRecipe.menuId,
              ingredient_id: newIngredient.id,
              qty: recipeQty,
            })
            .select('*')
            .single();

          if (!recErr && recRow) {
            updatedRecipes[targetRecipeKey] = {
              ...targetRecipe,
              ingredients: [
                ...targetRecipe.ingredients,
                { id: recRow.id, invKey: newIngredient.id, qty: recipeQty },
              ],
            };
          }
        }

        const mutation: StockMutation = {
          id: 'mut_' + Date.now(),
          time: formatTime(),
          ingredientId: newIngredient.id,
          ingredientName: newIngredient.name,
          type: 'in',
          amount: newIngredient.stock,
          unit: newIngredient.unit,
          remainingStock: newIngredient.stock,
          note: 'Stok awal bahan baku baru',
        };

        set({
          inventory: {
            ...state.inventory,
            [newIngredient.id]: newIngredient,
          },
          recipes: updatedRecipes,
          stockMutations: [mutation, ...state.stockMutations].slice(0, 100),
        });

        return { success: true };
      },

      addExistingIngredientToRecipe: async (storeId, recipeKey, ingredientId, qty) => {
        if (isNaN(qty) || qty <= 0) {
          return { success: false, message: 'Validasi AC-1.1: Takaran harus lebih dari 0!' };
        }
        const state = get();
        const recipe = state.recipes[recipeKey];
        if (!recipe) return { success: false, message: 'Menu tidak ditemukan' };

        const { data, error } = await supabase
          .from('recipe_items')
          .upsert(
            {
              store_id: storeId,
              product_id: recipe.menuId,
              ingredient_id: ingredientId,
              qty,
            },
            { onConflict: 'product_id,ingredient_id' }
          )
          .select('*')
          .single();

        if (error) return { success: false, message: error.message };

        const existsIdx = recipe.ingredients.findIndex((i) => i.invKey === ingredientId);
        const nextIngredients = [...recipe.ingredients];
        if (existsIdx >= 0) {
          nextIngredients[existsIdx] = { id: data.id, invKey: ingredientId, qty };
        } else {
          nextIngredients.push({ id: data.id, invKey: ingredientId, qty });
        }

        set({
          recipes: {
            ...state.recipes,
            [recipeKey]: { ...recipe, ingredients: nextIngredients },
          },
        });
        return { success: true };
      },

      removeRecipeIngredient: async (storeId, recipeKey, index) => {
        const state = get();
        const recipe = state.recipes[recipeKey];
        const target = recipe?.ingredients[index];
        if (!recipe || !target) return { success: false, message: 'Data tidak ditemukan' };

        const { error } = await supabase
          .from('recipe_items')
          .delete()
          .eq('store_id', storeId)
          .eq('product_id', recipe.menuId)
          .eq('ingredient_id', target.invKey);

        if (error) return { success: false, message: error.message };

        set({
          recipes: {
            ...state.recipes,
            [recipeKey]: {
              ...recipe,
              ingredients: recipe.ingredients.filter((_, i) => i !== index),
            },
          },
        });
        return { success: true };
      },

      updateIngredient: async (storeId, ingredientId, updates) => {
        if (updates.cost !== undefined && (isNaN(updates.cost) || updates.cost <= 0)) {
          return { success: false, message: 'Validasi AC-1.1: Harga beli harus > 0!' };
        }
        if (updates.stock !== undefined && (isNaN(updates.stock) || updates.stock < 0)) {
          return { success: false, message: 'Validasi AC-1.1: Stok tidak boleh negatif!' };
        }

        const payload: Record<string, any> = {};
        if (updates.name !== undefined) payload.name = updates.name.trim();
        if (updates.unit !== undefined) payload.unit = updates.unit;
        if (updates.cost !== undefined) payload.cost = updates.cost;
        if (updates.stock !== undefined) payload.stock = Math.max(0, updates.stock);
        if (updates.minStock !== undefined) payload.min_stock = Math.max(0, updates.minStock);

        const { data, error } = await supabase
          .from('ingredients')
          .update(payload)
          .eq('id', ingredientId)
          .eq('store_id', storeId)
          .select('*')
          .single();

        if (error) return { success: false, message: error.message };

        set((state) => ({
          inventory: {
            ...state.inventory,
            [ingredientId]: {
              id: data.id,
              name: data.name,
              unit: data.unit as UnitType,
              cost: Number(data.cost),
              stock: Number(data.stock),
              minStock: Number(data.min_stock ?? 200),
            },
          },
        }));
        return { success: true };
      },

      deleteIngredient: async (storeId, ingredientId) => {
        const { error } = await supabase
          .from('ingredients')
          .delete()
          .eq('id', ingredientId)
          .eq('store_id', storeId);

        if (error) return { success: false, message: error.message };

        const state = get();
        const nextInv = { ...state.inventory };
        delete nextInv[ingredientId];

        const nextRecipes: Record<string, Recipe> = {};
        Object.entries(state.recipes).forEach(([k, rec]) => {
          nextRecipes[k] = {
            ...rec,
            ingredients: rec.ingredients.filter((it) => it.invKey !== ingredientId),
          };
        });

        set({ inventory: nextInv, recipes: nextRecipes });
        return { success: true };
      },

      deductStockForCartLocal: (items, orderCode) => {
        const state = get();
        const updatedInventory = { ...state.inventory };
        const newMutations: StockMutation[] = [];
        const timeNow = formatTime();

        items.forEach((item) => {
          const recipe = findRecipeForProduct(
            state.recipes,
            item.id,
            item.name,
            item.recipeId
          );

          if (recipe) {
            recipe.ingredients.forEach((ing) => {
              if (updatedInventory[ing.invKey]) {
                const currentStock = updatedInventory[ing.invKey].stock;
                const deduction = Number((ing.qty * item.qty).toFixed(2));
                const nextStock = Number(Math.max(0, currentStock - deduction).toFixed(2));
                updatedInventory[ing.invKey] = {
                  ...updatedInventory[ing.invKey],
                  stock: nextStock,
                };
                newMutations.push({
                  id: `mut_${Date.now()}_${ing.invKey}_${Math.random().toString(36).slice(2, 6)}`,
                  time: timeNow,
                  ingredientId: ing.invKey,
                  ingredientName: updatedInventory[ing.invKey].name,
                  type: 'out',
                  amount: deduction,
                  unit: updatedInventory[ing.invKey].unit,
                  remainingStock: nextStock,
                  note: `Terjual ${item.qty}x ${item.name}${orderCode ? ` (${orderCode})` : ''}`,
                });
              }
            });
          }
        });

        set({
          inventory: updatedInventory,
          stockMutations: [...newMutations, ...state.stockMutations].slice(0, 100),
        });
      },

      deductStockInSupabase: async (storeId, items, orderCode) => {
        get().deductStockForCartLocal(items, orderCode);
        const latestInventory = get().inventory;
        const recipes = get().recipes;
        const touchedKeys = new Set<string>();

        items.forEach((item) => {
          const recipe = findRecipeForProduct(recipes, item.id, item.name, item.recipeId);
          if (recipe) {
            recipe.ingredients.forEach((ing) => {
              if (latestInventory[ing.invKey]) touchedKeys.add(ing.invKey);
            });
          }
        });

        await Promise.all(
          Array.from(touchedKeys).map(async (ingId) => {
            await supabase
              .from('ingredients')
              .update({ stock: latestInventory[ingId].stock })
              .eq('id', ingId)
              .eq('store_id', storeId);
          })
        );
      },

      restoreStockInSupabase: async (storeId, items, orderCode) => {
        const state = get();
        const updatedInventory = { ...state.inventory };
        const newMutations: StockMutation[] = [];
        const touchedKeys = new Set<string>();
        const timeNow = formatTime();

        items.forEach((item) => {
          const recipe = findRecipeForProduct(
            state.recipes,
            item.id || '',
            item.name,
            item.recipeId
          );
          if (recipe) {
            recipe.ingredients.forEach((ing) => {
              if (updatedInventory[ing.invKey]) {
                const currentStock = Number(updatedInventory[ing.invKey].stock) || 0;
                const addition = Number((ing.qty * item.qty).toFixed(2));
                const nextStock = Number((currentStock + addition).toFixed(2));
                updatedInventory[ing.invKey] = {
                  ...updatedInventory[ing.invKey],
                  stock: nextStock,
                };
                touchedKeys.add(ing.invKey);
                newMutations.push({
                  id: `mut_cancel_${Date.now()}_${ing.invKey}_${Math.random()
                    .toString(36)
                    .slice(2, 6)}`,
                  time: timeNow,
                  ingredientId: ing.invKey,
                  ingredientName: updatedInventory[ing.invKey].name,
                  type: 'in',
                  amount: addition,
                  unit: updatedInventory[ing.invKey].unit,
                  remainingStock: nextStock,
                  note: `Batal Dapur ${item.qty}x ${item.name}${orderCode ? ` (${orderCode})` : ''}`,
                });
              }
            });
          }
        });

        if (touchedKeys.size === 0) return;

        set({
          inventory: updatedInventory,
          stockMutations: [...newMutations, ...state.stockMutations].slice(0, 100),
        });

        await Promise.all(
          Array.from(touchedKeys).map(async (ingId) => {
            try {
              await supabase
                .from('ingredients')
                .update({ stock: updatedInventory[ingId].stock })
                .eq('id', ingId)
                .eq('store_id', storeId);
            } catch {
              // Non-blocking sync
            }
          })
        );
      },

      restockAll: async (storeId, amount = 500) => {
        const state = get();
        const safeAmount = typeof amount === 'number' && !isNaN(amount) && amount > 0 ? amount : 500;
        const updated = { ...state.inventory };
        const timeNow = formatTime();
        const batchMutations: StockMutation[] = [];

        await Promise.all(
          Object.keys(updated).map(async (k) => {
            const nextStock = (Number(updated[k].stock) || 0) + safeAmount;
            updated[k] = { ...updated[k], stock: nextStock };
            batchMutations.push({
              id: `mut_${Date.now()}_${k}`,
              time: timeNow,
              ingredientId: k,
              ingredientName: updated[k].name,
              type: 'in',
              amount: safeAmount,
              unit: updated[k].unit,
              remainingStock: nextStock,
              note: 'Restock massal gudang',
            });
            await supabase
              .from('ingredients')
              .update({ stock: nextStock })
              .eq('id', k)
              .eq('store_id', storeId);
          })
        );

        set({
          inventory: updated,
          stockMutations: [...batchMutations.slice(0, 10), ...state.stockMutations].slice(0, 100),
        });
      },

      restockSingle: async (storeId, ingredientId, amount) => {
        if (isNaN(amount) || amount <= 0) {
          return { success: false, message: 'Jumlah restock harus > 0' };
        }
        const current = get().inventory[ingredientId];
        if (!current) return { success: false, message: 'Bahan tidak ditemukan' };
        const nextStock = Number(current.stock) + amount;
        const res = await get().updateIngredient(storeId, ingredientId, { stock: nextStock });
        if (res.success) {
          const mut: StockMutation = {
            id: `mut_${Date.now()}_${ingredientId}`,
            time: formatTime(),
            ingredientId,
            ingredientName: current.name,
            type: 'in',
            amount,
            unit: current.unit,
            remainingStock: nextStock,
            note: 'Restock bahan baku',
          };
          set((state) => ({
            stockMutations: [mut, ...state.stockMutations].slice(0, 100),
          }));
        }
        return res;
      },

      resetInventory: () => {
        set({
          inventory: INITIAL_INVENTORY,
          recipes: INITIAL_RECIPES,
          activeRecipeKey: 'rec_ayam_geprek',
          stockMutations: [],
        });
      },
    }),
    {
      name: 'deepos-inventory-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ activeRecipeKey: state.activeRecipeKey }),
    }
  )
);
