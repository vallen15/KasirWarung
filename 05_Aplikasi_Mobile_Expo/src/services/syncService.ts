import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { usePosStore } from '../store/usePosStore';
import { useInventoryStore } from '../store/useInventoryStore';
import { useKdsStore } from '../store/useKdsStore';
import { useShiftStore } from '../store/useShiftStore';
import { useSecurityStore } from '../store/useSecurityStore';
import { CategoryItem, CompletedOrder, DiningTable, OpenBill, Product } from '../types/pos.types';
import { Ingredient, Recipe, UnitType } from '../types/inventory.types';
import { KdsOrder, KdsStatus } from '../types/kds.types';
import { CashExpense, ShiftState, ZReportData } from '../types/shift.types';
import { AuditLog } from '../types/security.types';
import { formatTime } from '../utils/formatters';
import { calculateCartHpp } from '../utils/hppEngine';

let activeChannel: RealtimeChannel | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;

export function clearSessionStores(): void {
  if (activeChannel) {
    supabase.removeChannel(activeChannel);
    activeChannel = null;
  }
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }

  usePosStore.getState().clearCart();
  usePosStore.getState().hydratePos({
    products: [],
    categories: [],
    tables: [],
    completedOrders: [],
    openBills: [],
    orderCounter: 205,
  });
  useInventoryStore.getState().hydrateInventory({
    inventory: {},
    recipes: {},
  });
  useKdsStore.getState().hydrateKds([], []);
  useShiftStore.getState().hydrateShift({
    shift: {
      isOpen: false,
      shiftNumber: 0,
      cashier: 'Kasir',
      startTime: '-',
      initialCash: 0,
      cashSales: 0,
      qrisSales: 0,
      cashInTotal: 0,
      cashExpenses: 0,
      physicalCash: 0,
      inflows: [],
      expenses: [],
    },
    lastZReport: null,
    shiftHistory: [],
  });
  useSecurityStore.getState().hydrateSecurity([]);
}

function parseDebtCustomer(tableName: string): { cleanTable: string; customerName?: string } {
  const match = tableName.match(/^(.*)\s+\[KASBON:\s*(.+)\]$/);
  if (match) {
    return { cleanTable: match[1].trim(), customerName: match[2].trim() };
  }
  return { cleanTable: tableName };
}

export async function fetchAndHydrateStore(storeId: string): Promise<void> {
  const [
    catRes,
    tableRes,
    ingRes,
    prodRes,
    recRes,
    ordersRes,
    shiftsRes,
    auditRes,
  ] = await Promise.all([
    supabase.from('categories').select('*').eq('store_id', storeId).order('sort_order'),
    supabase.from('dining_tables').select('*').eq('store_id', storeId).order('sort_order'),
    supabase.from('ingredients').select('*').eq('store_id', storeId).order('name'),
    supabase.from('products').select('*').eq('store_id', storeId).order('created_at'),
    supabase.from('recipe_items').select('*').eq('store_id', storeId),
    supabase
      .from('orders')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(150),
    supabase
      .from('shifts')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('audit_logs')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  // Guard anti-wipe: jangan timpa data layar dengan array kosong jika koneksi terputus
  if (catRes.error && prodRes.error && ingRes.error) {
    throw new Error(prodRes.error.message || 'Koneksi ke Supabase Cloud terputus');
  }

  const categories: CategoryItem[] = (catRes.data ?? []).map((c: any) => ({
    id: c.id,
    name: c.name,
    sortOrder: Number(c.sort_order ?? 0),
  }));

  const tables: DiningTable[] = (tableRes.data ?? []).map((t: any) => ({
    id: t.id,
    name: t.name,
    isTakeaway: Boolean(t.is_takeaway),
    sortOrder: Number(t.sort_order ?? 0),
    isActive: Boolean(t.is_active),
  }));

  const inventoryMap: Record<string, Ingredient> = {};
  (ingRes.data ?? []).forEach((ing: any) => {
    inventoryMap[ing.id] = {
      id: ing.id,
      name: ing.name,
      unit: ing.unit as UnitType,
      stock: Number(ing.stock),
      cost: Number(ing.cost),
      minStock: Number(ing.min_stock ?? 200),
    };
  });

  const products: Product[] = (prodRes.data ?? []).map((p: any) => ({
    id: p.id,
    categoryId: p.category_id,
    category: p.category_name,
    name: p.name,
    price: Number(p.price),
    imageUrl: p.image_url,
    description: p.description ?? '',
    isAvailable: Boolean(p.is_available),
    recipeId: p.id,
    station: String(p.category_name || '').toLowerCase().includes('minum') ? 'bar' : 'kitchen',
  }));

  const recipeMap: Record<string, Recipe> = {};
  products.forEach((p) => {
    recipeMap[p.id] = {
      id: p.id,
      menuId: p.id,
      menuName: p.name,
      sellingPrice: p.price,
      ingredients: [],
    };
  });

  (recRes.data ?? []).forEach((ri: any) => {
    if (recipeMap[ri.product_id]) {
      recipeMap[ri.product_id].ingredients.push({
        id: ri.id,
        invKey: ri.ingredient_id,
        qty: Number(ri.qty),
      });
    }
  });

  const rawOrders = ordersRes.data ?? [];
  const rawAudits = auditRes.data ?? [];

  // Map extra debt metadata from audit_logs if available
  const debtMetaByOrderId: Record<string, { customerPhone?: string; discount?: number }> = {};
  rawAudits.forEach((a: any) => {
    if (String(a.action || '').startsWith('PIUTANG_KASBON')) {
      try {
        const parsed = JSON.parse(a.reason);
        if (parsed?.orderId) {
          debtMetaByOrderId[parsed.orderId] = {
            customerPhone: parsed.customerPhone,
            discount: Number(parsed.discount || 0),
          };
        }
      } catch {}
    }
  });

  const kdsOrders: KdsOrder[] = rawOrders
    .filter((o: any) => ['waiting', 'cooking', 'ready'].includes(o.kds_status))
    .map((o: any) => ({
      id: o.id,
      orderCode: o.order_code,
      table: o.table_name,
      cashierName: o.cashier_name,
      createdAt: new Date(o.created_at).getTime(),
      status: o.kds_status as KdsStatus,
      items: Array.isArray(o.items) ? o.items : [],
    }));

  const kdsCompleted: KdsOrder[] = rawOrders
    .filter((o: any) => o.kds_status === 'completed' || o.kds_status === 'cancelled')
    .slice(0, 30)
    .map((o: any) => ({
      id: o.id,
      orderCode: o.order_code,
      table: o.table_name,
      cashierName: o.cashier_name,
      createdAt: new Date(o.created_at).getTime(),
      completedAt: new Date(o.updated_at || o.created_at).getTime(),
      cancelledAt: o.kds_status === 'cancelled' ? new Date(o.updated_at || o.created_at).getTime() : undefined,
      isCancelled: o.kds_status === 'cancelled',
      status: 'ready' as KdsStatus,
      items: Array.isArray(o.items) ? o.items : [],
    }));

  const openBills: OpenBill[] = rawOrders
    .filter(
      (o: any) =>
        String(o.order_code || '').startsWith('OPEN-') && o.kds_status !== 'cancelled'
    )
    .map((o: any) => ({
      id: o.id,
      orderCode: o.order_code,
      table: o.table_name,
      items: Array.isArray(o.items) ? o.items : [],
      subtotal: Number(o.subtotal),
      discount: 0,
      tax: Number(o.tax),
      total: Number(o.total),
      cashier: o.cashier_name,
      kdsStatus: o.kds_status,
      createdAt: o.created_at,
    }));

  const completedOrders: CompletedOrder[] = rawOrders
    .filter(
      (o: any) =>
        !String(o.order_code || '').startsWith('OPEN-') && o.kds_status !== 'cancelled'
    )
    .map((o: any) => {
      const isDebt = String(o.order_code || '').startsWith('KASBON-');
      const { cleanTable, customerName } = parseDebtCustomer(String(o.table_name || ''));
      const itemsList = Array.isArray(o.items) ? o.items : [];
      const computedHpp = calculateCartHpp(itemsList, recipeMap, inventoryMap);
      const subtotalNum = Number(o.subtotal);
      const taxNum = Number(o.tax);
      const totalNum = Number(o.total);
      const inferredDiscount = Math.max(0, subtotalNum + taxNum - totalNum);
      const debtMeta = debtMetaByOrderId[o.id];

      return {
        id: o.id,
        orderCode: o.order_code,
        table: cleanTable,
        items: itemsList,
        subtotal: subtotalNum,
        discount: debtMeta?.discount ?? inferredDiscount,
        tax: taxNum,
        total: totalNum,
        totalHpp: computedHpp,
        paymentMethod: isDebt ? 'debt' : o.payment_method,
        amountPaid: Number(o.amount_paid),
        change: Number(o.change_amount),
        cashier: o.cashier_name,
        customerName,
        customerPhone: debtMeta?.customerPhone,
        isDebt,
        isSettled: !isDebt,
        createdAt: o.created_at,
        kdsStatus: o.kds_status,
      };
    });

  const storeProfile = useAuthStore.getState().store;

  usePosStore.getState().hydratePos({
    products,
    categories,
    tables,
    completedOrders,
    openBills,
    orderCounter: storeProfile?.orderCounter ?? 205,
  });

  useInventoryStore.getState().hydrateInventory({
    inventory: inventoryMap,
    recipes: recipeMap,
  });

  useKdsStore.getState().hydrateKds(kdsOrders, kdsCompleted);

  // Shifts, Cash Expenses, & Cash Inflows (from Supabase audit_logs)
  const shiftsRows = shiftsRes.data ?? [];
  const openRow = shiftsRows.find((s: any) => s.is_open);
  const closedRows = shiftsRows.filter((s: any) => !s.is_open);

  let expensesForOpenShift: any[] = [];
  let inflowsForOpenShift: CashExpense[] = [];

  if (openRow) {
    const expRes = await supabase
      .from('cash_expenses')
      .select('*')
      .eq('shift_id', openRow.id)
      .order('created_at', { ascending: false });
    expensesForOpenShift = expRes.data ?? [];

    inflowsForOpenShift = rawAudits
      .filter((a: any) => a.action === 'KAS_MASUK_SHIFT')
      .map((a: any) => {
        try {
          const parsed = JSON.parse(a.reason);
          if (parsed?.shiftId === openRow.id && Number(parsed.amount) > 0) {
            return {
              id: a.id,
              time: formatTime(new Date(a.created_at)),
              amount: Number(parsed.amount),
              reason: parsed.reason || 'Kas Masuk Tambahan',
              createdBy: a.requester_name,
            } as CashExpense;
          }
        } catch {}
        return null;
      })
      .filter(Boolean) as CashExpense[];
  }

  const cashInTotal = inflowsForOpenShift.reduce((acc, item) => acc + item.amount, 0);

  const activeShiftState: ShiftState = openRow
    ? {
        id: openRow.id,
        isOpen: true,
        shiftNumber: openRow.shift_number,
        cashierStaffId: openRow.cashier_staff_id,
        cashier: openRow.cashier_name,
        startTime: formatTime(new Date(openRow.opened_at)),
        initialCash: Number(openRow.initial_cash),
        cashSales: Number(openRow.cash_sales),
        qrisSales: Number(openRow.qris_sales),
        cashInTotal,
        cashExpenses: Number(openRow.cash_expenses),
        physicalCash:
          Number(openRow.initial_cash) +
          cashInTotal +
          Number(openRow.cash_sales) -
          Number(openRow.cash_expenses),
        inflows: inflowsForOpenShift,
        expenses: expensesForOpenShift.map((e: any) => ({
          id: e.id,
          time: formatTime(new Date(e.created_at)),
          amount: Number(e.amount),
          reason: e.reason,
          createdBy: e.created_by,
        })),
      }
    : {
        isOpen: false,
        shiftNumber: shiftsRows[0]?.shift_number ?? 0,
        cashier: useAuthStore.getState().activeStaff?.fullName ?? 'Kasir',
        startTime: '-',
        initialCash: 0,
        cashSales: 0,
        qrisSales: 0,
        cashInTotal: 0,
        cashExpenses: 0,
        physicalCash: 0,
        inflows: [],
        expenses: [],
      };

  const shiftHistory: ZReportData[] = closedRows.map((s: any) => ({
    reportId: s.report_code || `Z-REP-${String(s.id).slice(0, 4).toUpperCase()}`,
    storeName: storeProfile?.name,
    storeAddress: storeProfile?.address,
    storePhone: storeProfile?.phone,
    cashier: s.cashier_name,
    supervisor: s.supervisor_name || 'Owner',
    startTime: formatTime(new Date(s.opened_at)),
    endTime: s.closed_at ? formatTime(new Date(s.closed_at)) : '-',
    initialCash: Number(s.initial_cash),
    cashSales: Number(s.cash_sales),
    qrisSales: Number(s.qris_sales),
    cashInTotal: Math.max(
      0,
      Number(s.expected_cash || 0) -
        (Number(s.initial_cash || 0) + Number(s.cash_sales || 0) - Number(s.cash_expenses || 0))
    ),
    cashExpenses: Number(s.cash_expenses),
    expectedCash: Number(s.expected_cash),
    actualCash: Number(s.actual_cash),
    variance: Number(s.variance),
    statusText: s.status_text || 'KAS SEIMBANG (BALANCE)',
    createdAt: s.closed_at || s.created_at,
  }));

  useShiftStore.getState().hydrateShift({
    shift: activeShiftState,
    lastZReport: shiftHistory[0] ?? null,
    shiftHistory,
  });

  const auditLogs: AuditLog[] = rawAudits
    .filter((a: any) => a.action !== 'KAS_MASUK_SHIFT')
    .map((a: any) => ({
      id: a.id,
      time: formatTime(new Date(a.created_at)),
      action: a.action,
      user: a.requester_name,
      auth: a.authorizer_name,
      reason: a.reason,
    }));

  useSecurityStore.getState().hydrateSecurity(auditLogs);
}

export function subscribeToStoreRealtime(storeId: string): () => void {
  if (activeChannel) {
    supabase.removeChannel(activeChannel);
    activeChannel = null;
  }

  const scheduleSync = () => {
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      fetchAndHydrateStore(storeId).catch(() => {});
    }, 350);
  };

  activeChannel = supabase
    .channel(`store-sync-${storeId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'orders', filter: `store_id=eq.${storeId}` },
      scheduleSync
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ingredients', filter: `store_id=eq.${storeId}` },
      scheduleSync
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'products', filter: `store_id=eq.${storeId}` },
      scheduleSync
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'shifts', filter: `store_id=eq.${storeId}` },
      scheduleSync
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'audit_logs', filter: `store_id=eq.${storeId}` },
      scheduleSync
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'stores', filter: `id=eq.${storeId}` },
      () => {
        useAuthStore.getState().loadStoreContext().catch(() => {});
      }
    )
    .subscribe();

  return () => {
    if (syncTimer) clearTimeout(syncTimer);
    if (activeChannel) {
      supabase.removeChannel(activeChannel);
      activeChannel = null;
    }
  };
}
