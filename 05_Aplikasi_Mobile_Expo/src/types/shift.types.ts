export interface CashExpense {
  id: string;
  time: string;
  amount: number;
  reason: string;
  createdBy?: string;
}

export type ShiftStatus = 'BALANCE' | 'SURPLUS' | 'DEFICIT';

export interface ShiftState {
  id?: string;
  isOpen: boolean;
  shiftNumber: number;
  cashierStaffId?: string | null;
  cashier: string;
  startTime: string;
  initialCash: number;
  cashSales: number;
  qrisSales: number;
  cashInTotal: number;
  cashExpenses: number;
  physicalCash: number;
  inflows: CashExpense[];
  expenses: CashExpense[];
}

export interface ZReportData {
  reportId: string;
  storeName?: string;
  storeAddress?: string;
  storePhone?: string;
  cashier: string;
  supervisor: string;
  startTime: string;
  endTime: string;
  initialCash: number;
  cashSales: number;
  qrisSales: number;
  cashInTotal?: number;
  cashExpenses: number;
  expectedCash: number;
  actualCash: number;
  variance: number;
  statusText: string;
  createdAt: string;
}
