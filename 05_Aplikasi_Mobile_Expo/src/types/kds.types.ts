export type KdsStatus = 'waiting' | 'cooking' | 'ready';
export type KitchenStation = 'all' | 'kitchen' | 'bar';

export interface KdsItem {
  name: string;
  qty: number;
  notes: string;
  station?: 'kitchen' | 'bar';
}

export interface KdsOrder {
  id: string;
  orderCode?: string;
  table: string;
  createdAt: number; // epoch ms for elapsed calculation
  completedAt?: number;
  cancelledAt?: number;
  cancelReason?: string;
  isCancelled?: boolean;
  cashierName?: string;
  status: KdsStatus;
  items: KdsItem[];
}
