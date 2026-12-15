export type StaffRole = 'owner' | 'cashier' | 'kitchen';

export interface StoreProfile {
  id: string;
  ownerId: string;
  storeCode: string;
  name: string;
  tagline: string;
  address: string;
  phone: string;
  taxRate: number;
  accentColor: string;
  logoInitials: string;
  qrisNmid: string;
  orderCounter: number;
}

export interface StaffMember {
  id: string;
  storeId: string;
  authUserId?: string | null;
  email?: string | null;
  fullName: string;
  role: StaffRole;
  pinCode: string;
  isActive: boolean;
}
