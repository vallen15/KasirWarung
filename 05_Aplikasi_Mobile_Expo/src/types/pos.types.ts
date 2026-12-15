export type ProductCategory = string;

export interface CategoryItem {
  id: string;
  name: string;
  sortOrder: number;
}

export interface DiningTable {
  id: string;
  name: string;
  isTakeaway: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  categoryId?: string | null;
  name: string;
  category: ProductCategory;
  price: number;
  imageUrl?: string | null;
  description?: string;
  isAvailable?: boolean;
  recipeId: string;
  station?: 'kitchen' | 'bar';
  sku?: string;
}

export interface CartItem {
  id: string; // Product id
  name: string;
  price: number;
  qty: number;
  notes: string;
  imageUrl?: string | null;
  station?: 'kitchen' | 'bar';
  recipeId?: string;
}

export type PaymentMethod = 'cash' | 'qris' | 'card' | 'debt';

export interface OpenBill {
  id: string;
  orderCode: string;
  table: string;
  customerName?: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  cashier: string;
  kdsStatus: string;
  createdAt: string;
}

export interface CompletedOrder {
  id: string;
  orderCode?: string;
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
  cashier: string;
  customerName?: string;
  customerPhone?: string;
  isDebt?: boolean;
  isSettled?: boolean;
  createdAt: string; // ISO string
  shiftNumber?: number;
  kdsStatus?: string;
}
