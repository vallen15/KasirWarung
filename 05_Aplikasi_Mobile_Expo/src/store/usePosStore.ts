import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import {
  Product,
  CartItem,
  ProductCategory,
  CompletedOrder,
  CategoryItem,
  DiningTable,
  PaymentMethod,
  OpenBill,
} from '../types/pos.types';
import { INITIAL_PRODUCTS, INITIAL_TABLES } from '../constants/seedData';

interface PosState {
  products: Product[];
  categories: CategoryItem[];
  tables: DiningTable[];
  selectedCategory: ProductCategory | 'semua';
  currentTable: string;
  orderCounter: number;
  cart: CartItem[];
  activeOpenBillId: string | null;
  openBills: OpenBill[];
  completedOrders: CompletedOrder[];

  // Hydration
  hydratePos: (data: {
    products: Product[];
    categories: CategoryItem[];
    tables: DiningTable[];
    completedOrders: CompletedOrder[];
    openBills?: OpenBill[];
    orderCounter: number;
  }) => void;

  // Cart & UI Actions
  setSelectedCategory: (cat: ProductCategory | 'semua') => void;
  setCurrentTable: (table: string) => void;
  addToCart: (product: Product) => void;
  updateCartItemQty: (productId: string, delta: number) => void;
  updateCartItemNotes: (productId: string, notes: string) => void;
  clearCart: () => void;
  syncProductPriceLocal: (productId: string, newPrice: number) => void;

  // Open Bill (Bayar Nanti) & Pindah Meja - 100% Supabase
  saveOpenBillToSupabase: (params: {
    storeId: string;
    shiftId?: string;
    table: string;
    customerName?: string;
    items: CartItem[];
    subtotal: number;
    discount?: number;
    tax: number;
    total: number;
    cashierName: string;
  }) => Promise<{ success: boolean; bill?: OpenBill; message?: string }>;

  loadOpenBillToCart: (billId: string) => void;
  cancelEditingOpenBill: () => void;

  moveOpenBillTable: (
    storeId: string,
    billId: string,
    newTable: string
  ) => Promise<{ success: boolean; message?: string }>;

  deleteOpenBill: (
    storeId: string,
    billId: string
  ) => Promise<{ success: boolean; message?: string }>;

  // Order Submission (100% Supabase: Cash, QRIS, Piutang/Kasbon)
  submitOrderToSupabase: (params: {
    storeId: string;
    shiftId?: string;
    table: string;
    items: CartItem[];
    subtotal: number;
    discount?: number;
    tax: number;
    total: number;
    totalHpp?: number;
    paymentMethod: PaymentMethod;
    amountPaid: number;
    change: number;
    cashierName: string;
    customerName?: string;
    customerPhone?: string;
    shiftNumber?: number;
    openBillId?: string | null;
  }) => Promise<{ success: boolean; orderCode?: string; orderId?: string; message?: string }>;

  // Pelunasan Piutang / Kasbon - 100% Supabase
  settleDebtOrder: (params: {
    storeId: string;
    orderId: string;
    method: 'cash' | 'qris';
    shiftId?: string;
    cashierName: string;
  }) => Promise<{ success: boolean; message?: string }>;

  // Owner CRUD: Products, Categories, Tables
  addCategory: (storeId: string, name: string) => Promise<{ success: boolean; message?: string }>;
  deleteCategory: (storeId: string, categoryId: string) => Promise<{ success: boolean; message?: string }>;
  addTable: (storeId: string, name: string, isTakeaway?: boolean) => Promise<{ success: boolean; message?: string }>;
  deleteTable: (storeId: string, tableId: string) => Promise<{ success: boolean; message?: string }>;
  addProduct: (
    storeId: string,
    params: {
      name: string;
      categoryId?: string | null;
      categoryName: string;
      price: number;
      description?: string;
      imageUrl?: string;
    }
  ) => Promise<{ success: boolean; product?: Product; message?: string }>;
  updateProduct: (
    storeId: string,
    productId: string,
    updates: Partial<{
      name: string;
      categoryId: string | null;
      categoryName: string;
      price: number;
      description: string;
      imageUrl: string | null;
      isAvailable: boolean;
    }>
  ) => Promise<{ success: boolean; message?: string }>;
  deleteProduct: (storeId: string, productId: string) => Promise<{ success: boolean; message?: string }>;

  resetPos: () => void;
}

const DEFAULT_CATEGORIES: CategoryItem[] = [
  { id: 'cat_makanan', name: 'Makanan', sortOrder: 1 },
  { id: 'cat_minuman', name: 'Minuman', sortOrder: 2 },
];

const DEFAULT_TABLES: DiningTable[] = INITIAL_TABLES.map((name, idx) => ({
  id: `tbl_${idx}`,
  name,
  isTakeaway: name.toLowerCase().includes('takeaway'),
  sortOrder: idx + 1,
  isActive: true,
}));

export const usePosStore = create<PosState>()(
  persist(
    (set, get) => ({
      products: INITIAL_PRODUCTS,
      categories: DEFAULT_CATEGORIES,
      tables: DEFAULT_TABLES,
      selectedCategory: 'semua',
      currentTable: 'Meja 01',
      orderCounter: 205,
      cart: [],
      activeOpenBillId: null,
      openBills: [],
      completedOrders: [],

      hydratePos: ({ products, categories, tables, completedOrders, openBills, orderCounter }) =>
        set((state) => {
          const validTable = tables.some((t) => t.name === state.currentTable)
            ? state.currentTable
            : tables[0]?.name || 'Meja 01';
          return {
            products,
            categories,
            tables,
            completedOrders,
            openBills: openBills ?? state.openBills,
            orderCounter,
            currentTable: validTable,
          };
        }),

      setSelectedCategory: (cat) => set({ selectedCategory: cat }),
      setCurrentTable: (table) => set({ currentTable: table }),

      addToCart: (product) => {
        const state = get();
        const existing = state.cart.find((item) => item.id === product.id);
        const derivedStation: 'kitchen' | 'bar' =
          product.station ||
          (product.category.toLowerCase().includes('minum') ? 'bar' : 'kitchen');

        if (existing) {
          set({
            cart: state.cart.map((item) =>
              item.id === product.id ? { ...item, qty: item.qty + 1 } : item
            ),
          });
        } else {
          set({
            cart: [
              ...state.cart,
              {
                id: product.id,
                name: product.name,
                price: product.price,
                qty: 1,
                notes: '',
                imageUrl: product.imageUrl,
                station: derivedStation,
                recipeId: product.recipeId,
              },
            ],
          });
        }
      },

      updateCartItemQty: (productId, delta) => {
        const state = get();
        const updated = state.cart
          .map((item) => {
            if (item.id === productId) {
              const newQty = item.qty + delta;
              return newQty > 0 ? { ...item, qty: newQty } : null;
            }
            return item;
          })
          .filter(Boolean) as CartItem[];
        set({ cart: updated });
      },

      updateCartItemNotes: (productId, notes) => {
        const state = get();
        set({
          cart: state.cart.map((item) =>
            item.id === productId ? { ...item, notes } : item
          ),
        });
      },

      clearCart: () => set({ cart: [], activeOpenBillId: null }),

      syncProductPriceLocal: (productId, newPrice) => {
        set((state) => ({
          products: state.products.map((p) =>
            p.id === productId || p.recipeId === productId ? { ...p, price: newPrice } : p
          ),
          cart: state.cart.map((c) =>
            c.id === productId || c.recipeId === productId ? { ...c, price: newPrice } : c
          ),
        }));
      },

      saveOpenBillToSupabase: async ({
        storeId,
        shiftId,
        table,
        customerName,
        items,
        subtotal,
        discount = 0,
        tax,
        total,
        cashierName,
      }) => {
        if (items.length === 0) {
          return { success: false, message: 'Keranjang kosong, tidak ada bill yang disimpan.' };
        }

        const state = get();
        const existingBill = state.activeOpenBillId
          ? state.openBills.find((b) => b.id === state.activeOpenBillId)
          : state.openBills.find((b) => b.table === table);

        const serializedItems = items.map((i) => ({
          id: i.id,
          name: i.name,
          price: i.price,
          qty: i.qty,
          notes: i.notes || 'Standar',
          station: i.station || 'kitchen',
          recipeId: i.recipeId || i.id,
        }));

        const cleanTable = customerName?.trim()
          ? `${table} (${customerName.trim()})`
          : table;

        if (existingBill) {
          const { data, error } = await supabase
            .from('orders')
            .update({
              table_name: cleanTable,
              items: serializedItems,
              subtotal,
              tax,
              total,
              kds_status: 'waiting',
            })
            .eq('id', existingBill.id)
            .eq('store_id', storeId)
            .select('*')
            .single();

          if (error) return { success: false, message: error.message };

          const updatedBill: OpenBill = {
            id: data.id,
            orderCode: data.order_code,
            table: data.table_name,
            customerName,
            items: serializedItems,
            subtotal: Number(data.subtotal),
            discount,
            tax: Number(data.tax),
            total: Number(data.total),
            cashier: data.cashier_name,
            kdsStatus: data.kds_status,
            createdAt: data.created_at,
          };

          set({
            openBills: state.openBills.map((b) => (b.id === updatedBill.id ? updatedBill : b)),
            cart: [],
            activeOpenBillId: null,
          });
          return { success: true, bill: updatedBill };
        }

        const openCode = `OPEN-${Date.now().toString().slice(-4)}`;
        const { data, error } = await supabase
          .from('orders')
          .insert({
            store_id: storeId,
            shift_id: shiftId ?? null,
            order_code: openCode,
            table_name: cleanTable,
            items: serializedItems,
            subtotal,
            tax,
            total,
            payment_method: 'cash',
            amount_paid: 0,
            change_amount: 0,
            cashier_name: cashierName,
            kds_status: 'waiting',
          })
          .select('*')
          .single();

        if (error) return { success: false, message: error.message };

        const createdBill: OpenBill = {
          id: data.id,
          orderCode: data.order_code,
          table: data.table_name,
          customerName,
          items: serializedItems,
          subtotal: Number(data.subtotal),
          discount,
          tax: Number(data.tax),
          total: Number(data.total),
          cashier: data.cashier_name,
          kdsStatus: data.kds_status,
          createdAt: data.created_at,
        };

        set({
          openBills: [createdBill, ...state.openBills],
          cart: [],
          activeOpenBillId: null,
        });
        return { success: true, bill: createdBill };
      },

      loadOpenBillToCart: (billId) => {
        const bill = get().openBills.find((b) => b.id === billId);
        if (!bill) return;
        const baseTable = bill.table.split(' (')[0];
        set({
          cart: bill.items.map((it) => ({ ...it })),
          currentTable: baseTable,
          activeOpenBillId: bill.id,
        });
      },

      cancelEditingOpenBill: () => set({ cart: [], activeOpenBillId: null }),

      moveOpenBillTable: async (storeId, billId, newTable) => {
        const bill = get().openBills.find((b) => b.id === billId);
        if (!bill) return { success: false, message: 'Open Bill tidak ditemukan.' };

        const { error } = await supabase
          .from('orders')
          .update({ table_name: newTable })
          .eq('id', billId)
          .eq('store_id', storeId);

        if (error) return { success: false, message: error.message };

        set((state) => ({
          openBills: state.openBills.map((b) =>
            b.id === billId ? { ...b, table: newTable } : b
          ),
        }));
        return { success: true };
      },

      deleteOpenBill: async (storeId, billId) => {
        const { error } = await supabase
          .from('orders')
          .delete()
          .eq('id', billId)
          .eq('store_id', storeId);

        if (error) return { success: false, message: error.message };

        set((state) => ({
          openBills: state.openBills.filter((b) => b.id !== billId),
          activeOpenBillId: state.activeOpenBillId === billId ? null : state.activeOpenBillId,
          cart: state.activeOpenBillId === billId ? [] : state.cart,
        }));
        return { success: true };
      },

      submitOrderToSupabase: async ({
        storeId,
        shiftId,
        table,
        items,
        subtotal,
        discount = 0,
        tax,
        total,
        totalHpp = 0,
        paymentMethod,
        amountPaid,
        change,
        cashierName,
        customerName,
        customerPhone,
        shiftNumber,
        openBillId,
      }) => {
        const serializedItems = items.map((i) => ({
          id: i.id,
          name: i.name,
          price: i.price,
          qty: i.qty,
          notes: i.notes || 'Standar',
          station: i.station || 'kitchen',
          recipeId: i.recipeId || i.id,
        }));

        const targetOpenBillId = openBillId ?? get().activeOpenBillId;
        const existingOpenBill = targetOpenBillId
          ? get().openBills.find((b) => b.id === targetOpenBillId)
          : undefined;

        // Mode Piutang / Kasbon Pelanggan -> Insert langsung ke tabel orders Supabase (tanpa menambah cash_sales dulu)
        if (paymentMethod === 'debt') {
          const cust = customerName?.trim() || 'Pelanggan Umum';
          const debtCode = `KASBON-${Date.now().toString().slice(-4)}`;
          const labeledTable = `${table} [KASBON: ${cust}]`;

          const { data: debtRow, error: debtErr } = await supabase
            .from('orders')
            .insert({
              store_id: storeId,
              shift_id: shiftId ?? null,
              order_code: debtCode,
              table_name: labeledTable,
              items: serializedItems,
              subtotal,
              tax,
              total,
              payment_method: 'card', // aman terhadap check constraint Postgres
              amount_paid: 0,
              change_amount: 0,
              cashier_name: cashierName,
              kds_status: existingOpenBill ? existingOpenBill.kdsStatus : 'waiting',
            })
            .select('*')
            .single();

          if (debtErr) {
            return { success: false, message: debtErr.message };
          }

          if (existingOpenBill) {
            await supabase
              .from('orders')
              .delete()
              .eq('id', existingOpenBill.id)
              .eq('store_id', storeId);
          }

          await supabase.from('audit_logs').insert({
            store_id: storeId,
            action: `PIUTANG_KASBON ${debtCode}`,
            requester_name: cashierName,
            authorizer_name: cust,
            reason: JSON.stringify({
              orderId: debtRow.id,
              customerName: cust,
              customerPhone: customerPhone?.trim() || '',
              discount,
              total,
            }),
          });

          const completed: CompletedOrder = {
            id: debtRow.id,
            orderCode: debtCode,
            table,
            items: serializedItems,
            subtotal,
            discount,
            tax,
            total,
            totalHpp,
            paymentMethod: 'debt',
            amountPaid: 0,
            change: 0,
            cashier: cashierName,
            customerName: cust,
            customerPhone: customerPhone?.trim() || '',
            isDebt: true,
            isSettled: false,
            createdAt: debtRow.created_at,
            shiftNumber,
            kdsStatus: debtRow.kds_status,
          };

          set((state) => ({
            completedOrders: [completed, ...state.completedOrders],
            openBills: existingOpenBill
              ? state.openBills.filter((b) => b.id !== existingOpenBill.id)
              : state.openBills,
            orderCounter: state.orderCounter + 1,
            cart: [],
            activeOpenBillId: null,
          }));

          return { success: true, orderId: debtRow.id, orderCode: debtCode };
        }

        // Mode Tunai / QRIS -> RPC atomik Supabase (potong stok & tambah shift sales otomatis di server)
        const tableWithCustomer = customerName?.trim()
          ? `${table} • ${customerName.trim()}`
          : table;

        const { data, error } = await supabase.rpc('complete_pos_order', {
          p_store_id: storeId,
          p_shift_id: shiftId ?? null,
          p_table_name: tableWithCustomer,
          p_items: serializedItems,
          p_subtotal: subtotal,
          p_tax: tax,
          p_total: total,
          p_payment_method: paymentMethod === 'qris' ? 'qris' : 'cash',
          p_amount_paid: amountPaid,
          p_change_amount: change,
          p_cashier_name: cashierName,
        });

        if (error) {
          return { success: false, message: error.message };
        }

        const resultRow = Array.isArray(data) ? data[0] : data;
        const orderId = resultRow?.order_id ?? `ord_${Date.now()}`;
        const orderCode = resultRow?.order_code ?? `#ORD-${get().orderCounter}`;

        // Jika transaksi ini pelunasan dari Open Bill, hapus Open Bill lama & samakan status KDS agar dapur tidak dobel masak
        if (existingOpenBill) {
          if (existingOpenBill.kdsStatus && existingOpenBill.kdsStatus !== 'waiting') {
            await supabase
              .from('orders')
              .update({ kds_status: existingOpenBill.kdsStatus })
              .eq('id', orderId)
              .eq('store_id', storeId);
          }
          await supabase
            .from('orders')
            .delete()
            .eq('id', existingOpenBill.id)
            .eq('store_id', storeId);
        }

        const completed: CompletedOrder = {
          id: orderId,
          orderCode,
          table: tableWithCustomer,
          items: serializedItems,
          subtotal,
          discount,
          tax,
          total,
          totalHpp,
          paymentMethod,
          amountPaid,
          change,
          cashier: cashierName,
          customerName: customerName?.trim() || undefined,
          customerPhone: customerPhone?.trim() || undefined,
          isDebt: false,
          isSettled: true,
          createdAt: new Date().toISOString(),
          shiftNumber,
          kdsStatus: existingOpenBill ? existingOpenBill.kdsStatus : 'waiting',
        };

        set((state) => ({
          completedOrders: [completed, ...state.completedOrders],
          openBills: existingOpenBill
            ? state.openBills.filter((b) => b.id !== existingOpenBill.id)
            : state.openBills,
          orderCounter: state.orderCounter + 1,
          cart: [],
          activeOpenBillId: null,
        }));

        return { success: true, orderId, orderCode };
      },

      settleDebtOrder: async ({ storeId, orderId, method, shiftId, cashierName }) => {
        const target = get().completedOrders.find((o) => o.id === orderId);
        if (!target) return { success: false, message: 'Data piutang tidak ditemukan.' };

        const settledCode = (target.orderCode || '#ORD').replace(/^KASBON-/, '#LUNAS-');
        const { error } = await supabase
          .from('orders')
          .update({
            order_code: settledCode,
            payment_method: method,
            amount_paid: target.total,
            change_amount: 0,
          })
          .eq('id', orderId)
          .eq('store_id', storeId);

        if (error) return { success: false, message: error.message };

        if (shiftId) {
          const { data: shiftRow } = await supabase
            .from('shifts')
            .select('cash_sales, qris_sales')
            .eq('id', shiftId)
            .eq('store_id', storeId)
            .single();

          if (shiftRow) {
            const updatePayload =
              method === 'cash'
                ? { cash_sales: Number(shiftRow.cash_sales || 0) + target.total }
                : { qris_sales: Number(shiftRow.qris_sales || 0) + target.total };
            await supabase
              .from('shifts')
              .update(updatePayload)
              .eq('id', shiftId)
              .eq('store_id', storeId);
          }
        }

        await supabase.from('audit_logs').insert({
          store_id: storeId,
          action: `LUNAS_PIUTANG ${settledCode}`,
          requester_name: cashierName,
          authorizer_name: target.customerName || 'Pelanggan',
          reason: `Pelunasan Piutang via ${method.toUpperCase()} sebesar Rp ${target.total}`,
        });

        set((state) => ({
          completedOrders: state.completedOrders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  orderCode: settledCode,
                  paymentMethod: method,
                  amountPaid: o.total,
                  isDebt: false,
                  isSettled: true,
                }
              : o
          ),
        }));

        return { success: true };
      },

      addCategory: async (storeId, name) => {
        if (!name.trim()) return { success: false, message: 'Nama kategori wajib diisi' };
        const sortOrder = get().categories.length + 1;
        const { data, error } = await supabase
          .from('categories')
          .insert({ store_id: storeId, name: name.trim(), sort_order: sortOrder })
          .select('*')
          .single();

        if (error) return { success: false, message: error.message };
        set((state) => ({
          categories: [
            ...state.categories,
            { id: data.id, name: data.name, sortOrder: data.sort_order },
          ],
        }));
        return { success: true };
      },

      deleteCategory: async (storeId, categoryId) => {
        const { error } = await supabase
          .from('categories')
          .delete()
          .eq('id', categoryId)
          .eq('store_id', storeId);
        if (error) return { success: false, message: error.message };
        set((state) => ({
          categories: state.categories.filter((c) => c.id !== categoryId),
        }));
        return { success: true };
      },

      addTable: async (storeId, name, isTakeaway = false) => {
        if (!name.trim()) return { success: false, message: 'Nama meja wajib diisi' };
        const sortOrder = get().tables.length + 1;
        const { data, error } = await supabase
          .from('dining_tables')
          .insert({
            store_id: storeId,
            name: name.trim(),
            is_takeaway: isTakeaway,
            sort_order: sortOrder,
          })
          .select('*')
          .single();

        if (error) return { success: false, message: error.message };
        set((state) => ({
          tables: [
            ...state.tables,
            {
              id: data.id,
              name: data.name,
              isTakeaway: data.is_takeaway,
              sortOrder: data.sort_order,
              isActive: data.is_active,
            },
          ],
        }));
        return { success: true };
      },

      deleteTable: async (storeId, tableId) => {
        const { error } = await supabase
          .from('dining_tables')
          .delete()
          .eq('id', tableId)
          .eq('store_id', storeId);
        if (error) return { success: false, message: error.message };
        set((state) => ({
          tables: state.tables.filter((t) => t.id !== tableId),
        }));
        return { success: true };
      },

      addProduct: async (storeId, { name, categoryId, categoryName, price, description, imageUrl }) => {
        if (!name.trim()) return { success: false, message: 'Nama menu wajib diisi' };
        if (isNaN(price) || price <= 0) return { success: false, message: 'Harga menu harus > 0' };

        const { data, error } = await supabase
          .from('products')
          .insert({
            store_id: storeId,
            category_id: categoryId || null,
            category_name: categoryName || 'Makanan',
            name: name.trim(),
            price,
            description: description?.trim() || '',
            image_url: imageUrl?.trim() || null,
            is_available: true,
          })
          .select('*')
          .single();

        if (error) return { success: false, message: error.message };

        const station: 'kitchen' | 'bar' = String(data.category_name || '')
          .toLowerCase()
          .includes('minum')
          ? 'bar'
          : 'kitchen';

        const created: Product = {
          id: data.id,
          categoryId: data.category_id,
          category: data.category_name,
          name: data.name,
          price: Number(data.price),
          imageUrl: data.image_url,
          description: data.description,
          isAvailable: data.is_available,
          recipeId: data.id,
          station,
        };

        set((state) => ({
          products: [...state.products, created],
        }));
        return { success: true, product: created };
      },

      updateProduct: async (storeId, productId, updates) => {
        if (updates.name !== undefined && !updates.name.trim()) {
          return { success: false, message: 'Nama menu wajib diisi' };
        }
        if (updates.price !== undefined && (isNaN(updates.price) || updates.price <= 0)) {
          return { success: false, message: 'Harga menu harus > 0' };
        }
        const payload: Record<string, any> = {};
        if (updates.name !== undefined) payload.name = updates.name.trim();
        if (updates.categoryId !== undefined) payload.category_id = updates.categoryId;
        if (updates.categoryName !== undefined) payload.category_name = updates.categoryName;
        if (updates.price !== undefined) payload.price = updates.price;
        if (updates.description !== undefined) payload.description = updates.description;
        if (updates.imageUrl !== undefined) payload.image_url = updates.imageUrl;
        if (updates.isAvailable !== undefined) payload.is_available = updates.isAvailable;

        const { data, error } = await supabase
          .from('products')
          .update(payload)
          .eq('id', productId)
          .eq('store_id', storeId)
          .select('*')
          .single();

        if (error) return { success: false, message: error.message };

        set((state) => ({
          products: state.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  categoryId: data.category_id,
                  category: data.category_name,
                  name: data.name,
                  price: Number(data.price),
                  imageUrl: data.image_url,
                  description: data.description,
                  isAvailable: data.is_available,
                  station: String(data.category_name || '').toLowerCase().includes('minum')
                    ? 'bar'
                    : 'kitchen',
                }
              : p
          ),
        }));
        return { success: true };
      },

      deleteProduct: async (storeId, productId) => {
        const { error } = await supabase
          .from('products')
          .delete()
          .eq('id', productId)
          .eq('store_id', storeId);
        if (error) return { success: false, message: error.message };

        set((state) => ({
          products: state.products.filter((p) => p.id !== productId),
          cart: state.cart.filter((c) => c.id !== productId),
        }));
        return { success: true };
      },

      resetPos: () => {
        set({
          selectedCategory: 'semua',
          cart: [],
          activeOpenBillId: null,
        });
      },
    }),
    {
      name: 'deepos-pos-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        cart: state.cart,
        currentTable: state.currentTable,
      }),
    }
  )
);
