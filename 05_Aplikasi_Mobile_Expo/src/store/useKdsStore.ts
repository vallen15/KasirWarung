import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { KdsItem, KdsOrder, KdsStatus, KitchenStation } from '../types/kds.types';

interface KdsState {
  orders: KdsOrder[];
  completedHistory: KdsOrder[];
  filterStatus: KdsStatus | 'all';
  stationFilter: KitchenStation;

  hydrateKds: (orders: KdsOrder[], completedHistory?: KdsOrder[]) => void;
  setFilterStatus: (status: KdsStatus | 'all') => void;
  setStationFilter: (station: KitchenStation) => void;
  addKitchenOrderLocal: (newOrder: {
    id: string;
    orderCode?: string;
    table: string;
    cashierName?: string;
    items: KdsItem[];
  }) => void;
  advanceOrderStatus: (
    orderId: string,
    storeId?: string
  ) => Promise<{ success: boolean; newStatus?: string; message?: string }>;
  recallOrder: (
    orderId: string,
    storeId?: string
  ) => Promise<{ success: boolean; message?: string }>;
  cancelOrder: (params: {
    orderId: string;
    storeId?: string;
    cancelledBy?: string;
    reason?: string;
  }) => Promise<{ success: boolean; cancelledOrder?: KdsOrder; message?: string }>;
  resetKds: () => void;
}

function sortFifo(list: KdsOrder[]): KdsOrder[] {
  return [...list].sort((a, b) => a.createdAt - b.createdAt);
}

export const useKdsStore = create<KdsState>()((set, get) => ({
  orders: [],
  completedHistory: [],
  filterStatus: 'all',
  stationFilter: 'all',

  hydrateKds: (orders, completedHistory) =>
    set((state) => ({
      orders: sortFifo(orders),
      completedHistory: completedHistory ?? state.completedHistory,
    })),

  setFilterStatus: (status) => set({ filterStatus: status }),
  setStationFilter: (station) => set({ stationFilter: station }),

  addKitchenOrderLocal: ({ id, orderCode, table, cashierName, items }) => {
    const state = get();
    const normalizedItems: KdsItem[] = items.map((it) => ({
      ...it,
      station:
        it.station ||
        (it.name.toLowerCase().includes('es ') ||
        it.name.toLowerCase().includes('kopi') ||
        it.name.toLowerCase().includes('teh') ||
        it.name.toLowerCase().includes('jeruk')
          ? 'bar'
          : 'kitchen'),
    }));

    const existing = state.orders.find((o) => o.id === id);
    if (existing) {
      set({
        orders: sortFifo(
          state.orders.map((o) =>
            o.id === id
              ? {
                  ...o,
                  table,
                  items: normalizedItems,
                  status: 'waiting',
                }
              : o
          )
        ),
      });
      return;
    }

    const newOrder: KdsOrder = {
      id,
      orderCode: orderCode || id,
      table,
      cashierName,
      createdAt: Date.now(),
      status: 'waiting',
      items: normalizedItems,
    };

    set({ orders: sortFifo([...state.orders, newOrder]) });
  },

  advanceOrderStatus: async (orderId) => {
    const state = get();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return { success: false, message: 'Tiket pesanan tidak ditemukan' };

    let nextStatus: 'cooking' | 'ready' | 'completed' = 'cooking';
    if (order.status === 'waiting') nextStatus = 'cooking';
    else if (order.status === 'cooking') nextStatus = 'ready';
    else if (order.status === 'ready') nextStatus = 'completed';

    const { error } = await supabase
      .from('orders')
      .update({ kds_status: nextStatus })
      .eq('id', orderId);

    if (error) {
      return { success: false, message: error.message };
    }

    if (nextStatus === 'completed') {
      const archived: KdsOrder = {
        ...order,
        status: 'ready',
        completedAt: Date.now(),
      };
      set({
        orders: state.orders.filter((o) => o.id !== orderId),
        completedHistory: [archived, ...state.completedHistory].slice(0, 50),
      });
    } else {
      set({
        orders: sortFifo(
          state.orders.map((o) =>
            o.id === orderId ? { ...o, status: nextStatus as KdsStatus } : o
          )
        ),
      });
    }

    return { success: true, newStatus: nextStatus };
  },

  recallOrder: async (orderId) => {
    const state = get();
    const target = state.completedHistory.find((o) => o.id === orderId);
    if (!target) {
      return { success: false, message: 'Tiket riwayat tidak ditemukan.' };
    }
    if (target.isCancelled) {
      return {
        success: false,
        message: 'Pesanan yang sudah dibatalkan tidak dapat di-Recall kembali.',
      };
    }

    const { error } = await supabase
      .from('orders')
      .update({ kds_status: 'ready' })
      .eq('id', orderId);

    if (error) return { success: false, message: error.message };

    const restored: KdsOrder = {
      ...target,
      status: 'ready',
      completedAt: undefined,
    };

    set({
      completedHistory: state.completedHistory.filter((o) => o.id !== orderId),
      orders: sortFifo([...state.orders, restored]),
    });

    return { success: true };
  },

  cancelOrder: async ({
    orderId,
    storeId,
    cancelledBy = 'Dapur',
    reason = 'Dibatalkan oleh Dapur (Otorisasi PIN Owner)',
  }) => {
    const state = get();
    const target = state.orders.find((o) => o.id === orderId);
    if (!target) {
      return { success: false, message: 'Tiket pesanan aktif tidak ditemukan.' };
    }

    const { error } = await supabase
      .from('orders')
      .update({ kds_status: 'cancelled' })
      .eq('id', orderId);

    if (error) {
      return { success: false, message: error.message };
    }

    if (storeId) {
      try {
        await supabase.from('audit_logs').insert({
          store_id: storeId,
          action: `BATAL PESANAN DAPUR (${target.orderCode || target.id})`,
          requester_name: cancelledBy,
          authorizer_name: 'Owner (PIN)',
          reason: `${target.table} • ${reason}`,
        });
      } catch {
        // Non-blocking audit log write
      }
    }

    const archivedCancelled: KdsOrder = {
      ...target,
      isCancelled: true,
      cancelledAt: Date.now(),
      completedAt: Date.now(),
      cancelReason: reason,
    };

    set({
      orders: state.orders.filter((o) => o.id !== orderId),
      completedHistory: [archivedCancelled, ...state.completedHistory].slice(0, 50),
    });

    return { success: true, cancelledOrder: target };
  },

  resetKds: () => {
    set({
      orders: [],
      completedHistory: [],
      filterStatus: 'all',
      stationFilter: 'all',
    });
  },
}));
