import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { ShiftState, ZReportData } from '../types/shift.types';
import { PaymentMethod } from '../types/pos.types';
import { StoreProfile } from '../types/auth.types';
import { INITIAL_SHIFT } from '../constants/seedData';
import { formatTime } from '../utils/formatters';

interface ShiftStoreState {
  shift: ShiftState;
  lastZReport: ZReportData | null;
  shiftHistory: ZReportData[];

  hydrateShift: (data: {
    shift: ShiftState;
    lastZReport: ZReportData | null;
    shiftHistory: ZReportData[];
  }) => void;

  openShift: (
    storeId: string,
    cashier: string,
    initialCash: number,
    cashierStaffId?: string | null
  ) => Promise<{ success: boolean; message?: string }>;

  recordSaleLocal: (amount: number, method: PaymentMethod) => void;

  addCashIn: (
    storeId: string,
    amount: number,
    reason: string,
    createdBy?: string
  ) => Promise<{ success: boolean; message?: string }>;

  addCashExpense: (
    storeId: string,
    amount: number,
    reason: string,
    createdBy?: string
  ) => Promise<{ success: boolean; message?: string }>;

  setPhysicalCash: (amount: number) => void;

  closeShiftAndGenerateZReport: (
    storeId: string,
    actualCash: number,
    supervisor?: string,
    storeProfile?: StoreProfile | null
  ) => Promise<{ success: boolean; zReport?: ZReportData; message?: string }>;

  resetShift: () => void;
}

export function calculateExpectedCash(shift: ShiftState): number {
  return (
    (Number(shift.initialCash) || 0) +
    (Number(shift.cashInTotal) || 0) +
    (Number(shift.cashSales) || 0) -
    (Number(shift.cashExpenses) || 0)
  );
}

export const useShiftStore = create<ShiftStoreState>()((set, get) => ({
  shift: INITIAL_SHIFT,
  lastZReport: null,
  shiftHistory: [],

  hydrateShift: ({ shift, lastZReport, shiftHistory }) =>
    set({ shift, lastZReport, shiftHistory }),

  openShift: async (storeId, cashier, initialCash, cashierStaffId) => {
    if (isNaN(initialCash) || initialCash <= 0) {
      return {
        success: false,
        message: 'Validasi AC-4.1: Modal awal kas wajib bernilai lebih dari Rp 0!',
      };
    }

    const state = get();
    const nextNumber =
      state.shiftHistory.length > 0
        ? state.shift.shiftNumber + 1
        : state.shift.isOpen
        ? state.shift.shiftNumber
        : state.shift.shiftNumber + 1;

    const cleanCashier = cashier.trim() || 'Kasir';

    const { data, error } = await supabase
      .from('shifts')
      .insert({
        store_id: storeId,
        shift_number: nextNumber,
        cashier_staff_id: cashierStaffId || null,
        cashier_name: cleanCashier,
        is_open: true,
        initial_cash: initialCash,
      })
      .select('*')
      .single();

    if (error) {
      return { success: false, message: error.message };
    }

    const newShift: ShiftState = {
      id: data.id,
      isOpen: true,
      shiftNumber: data.shift_number,
      cashierStaffId: data.cashier_staff_id,
      cashier: data.cashier_name,
      startTime: formatTime(new Date(data.opened_at)),
      initialCash: Number(data.initial_cash),
      cashSales: 0,
      qrisSales: 0,
      cashInTotal: 0,
      cashExpenses: 0,
      physicalCash: Number(data.initial_cash),
      inflows: [],
      expenses: [],
    };

    set({ shift: newShift, lastZReport: null });
    return { success: true };
  },

  recordSaleLocal: (amount, method) => {
    const state = get();
    if (method === 'cash') {
      set({
        shift: {
          ...state.shift,
          cashSales: state.shift.cashSales + amount,
        },
      });
    } else if (method === 'qris' || method === 'card') {
      set({
        shift: {
          ...state.shift,
          qrisSales: state.shift.qrisSales + amount,
        },
      });
    }
  },

  addCashIn: async (storeId, amount, reason, createdBy = '') => {
    if (isNaN(amount) || amount <= 0) {
      return { success: false, message: 'Nominal kas masuk harus lebih dari Rp 0!' };
    }
    const state = get();
    const currentShift = state.shift;
    if (!currentShift.id || !currentShift.isOpen) {
      return { success: false, message: 'Shift belum dibuka!' };
    }

    const cleanReason = reason.trim() || 'Tambah Modal Kembalian';
    const actor = createdBy || currentShift.cashier;
    const metaPayload = JSON.stringify({
      shiftId: currentShift.id,
      amount: Number(amount),
      reason: cleanReason,
    });

    const { data, error } = await supabase
      .from('audit_logs')
      .insert({
        store_id: storeId,
        action: 'KAS_MASUK_SHIFT',
        requester_name: actor,
        authorizer_name: actor,
        reason: metaPayload,
      })
      .select('*')
      .single();

    if (error) {
      return { success: false, message: error.message };
    }

    const nextTotalIn = (Number(currentShift.cashInTotal) || 0) + Number(amount);
    const entry = {
      id: data.id,
      time: formatTime(new Date(data.created_at)),
      amount: Number(amount),
      reason: cleanReason,
      createdBy: actor,
    };

    set({
      shift: {
        ...currentShift,
        cashInTotal: nextTotalIn,
        inflows: [entry, ...(currentShift.inflows || [])],
      },
    });

    return { success: true };
  },

  addCashExpense: async (storeId, amount, reason, createdBy = '') => {
    if (isNaN(amount) || amount <= 0) {
      return { success: false, message: 'Nominal pengeluaran kas harus lebih dari Rp 0!' };
    }

    const state = get();
    const currentShift = state.shift;
    if (!currentShift.id || !currentShift.isOpen) {
      return { success: false, message: 'Shift belum dibuka!' };
    }

    const cleanReason = reason.trim() || 'Operasional Warung';
    const { data: expRow, error: expErr } = await supabase
      .from('cash_expenses')
      .insert({
        store_id: storeId,
        shift_id: currentShift.id,
        amount,
        reason: cleanReason,
        created_by: createdBy || currentShift.cashier,
      })
      .select('*')
      .single();

    if (expErr) {
      return { success: false, message: expErr.message };
    }

    const nextTotalExpenses = currentShift.cashExpenses + amount;
    await supabase
      .from('shifts')
      .update({ cash_expenses: nextTotalExpenses })
      .eq('id', currentShift.id)
      .eq('store_id', storeId);

    set({
      shift: {
        ...currentShift,
        cashExpenses: nextTotalExpenses,
        expenses: [
          {
            id: expRow.id,
            time: formatTime(new Date(expRow.created_at)),
            amount: Number(expRow.amount),
            reason: expRow.reason,
            createdBy: expRow.created_by,
          },
          ...(currentShift.expenses || []),
        ],
      },
    });

    return { success: true };
  },

  setPhysicalCash: (amount) => {
    const state = get();
    set({
      shift: {
        ...state.shift,
        physicalCash: isNaN(amount) ? 0 : amount,
      },
    });
  },

  closeShiftAndGenerateZReport: async (
    storeId,
    actualCash,
    supervisor = 'Owner',
    storeProfile
  ) => {
    if (isNaN(actualCash) || actualCash < 0) {
      return {
        success: false,
        message: 'Nominal uang fisik di laci tidak boleh negatif atau kosong!',
      };
    }

    const state = get();
    const currentShift = state.shift;
    const expectedCash = calculateExpectedCash(currentShift);
    const variance = actualCash - expectedCash;

    let statusText = 'KAS SEIMBANG (BALANCE)';
    if (variance > 0) statusText = 'SELISIH LEBIH';
    else if (variance < 0) statusText = 'SELISIH KURANG / TEKOR';

    const reportCode = `Z-REP-${Date.now().toString().slice(-4)}`;
    const closedAt = new Date().toISOString();

    if (currentShift.id) {
      const { error } = await supabase
        .from('shifts')
        .update({
          is_open: false,
          closed_at: closedAt,
          supervisor_name: supervisor,
          expected_cash: expectedCash,
          actual_cash: actualCash,
          variance,
          status_text: statusText,
          report_code: reportCode,
        })
        .eq('id', currentShift.id)
        .eq('store_id', storeId);

      if (error) {
        return { success: false, message: error.message };
      }
    }

    const zReport: ZReportData = {
      reportId: reportCode,
      storeName: storeProfile?.name || 'DeePOS Warung & Resto',
      storeAddress: storeProfile?.address || '',
      storePhone: storeProfile?.phone || '',
      cashier: currentShift.cashier,
      supervisor,
      startTime: currentShift.startTime,
      endTime: formatTime(new Date(closedAt)),
      initialCash: currentShift.initialCash,
      cashSales: currentShift.cashSales,
      qrisSales: currentShift.qrisSales,
      cashInTotal: currentShift.cashInTotal || 0,
      cashExpenses: currentShift.cashExpenses,
      expectedCash,
      actualCash,
      variance,
      statusText,
      createdAt: closedAt,
    };

    set({
      shift: {
        ...currentShift,
        isOpen: false,
        physicalCash: actualCash,
      },
      lastZReport: zReport,
      shiftHistory: [zReport, ...state.shiftHistory].slice(0, 50),
    });

    return { success: true, zReport };
  },

  resetShift: () => {
    set({
      shift: INITIAL_SHIFT,
      lastZReport: null,
      shiftHistory: [],
    });
  },
}));
