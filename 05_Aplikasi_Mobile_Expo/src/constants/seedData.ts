import { Product } from '../types/pos.types';
import { Ingredient, Recipe } from '../types/inventory.types';
import { KdsOrder } from '../types/kds.types';
import { ShiftState } from '../types/shift.types';
import { AuditLog } from '../types/security.types';
import { StaffMember, StoreProfile } from '../types/auth.types';

export const DEFAULT_OFFLINE_STORE: StoreProfile = {
  id: 'local-deepos-store',
  ownerId: 'local-owner-1',
  storeCode: 'DEEPOS06',
  name: 'DeePOS Warung & Resto',
  tagline: 'Kasir Warung & Resto Modern',
  address: 'Jl. Nusantara No. 6, Kota Kuliner',
  phone: '0812-3456-7890',
  taxRate: 10,
  accentColor: '#10b981',
  logoInitials: 'DP',
  qrisNmid: 'ID1020304050',
  orderCounter: 205,
};

export const DEFAULT_OFFLINE_STAFF: StaffMember[] = [
  {
    id: 'staff-owner-1',
    storeId: 'local-deepos-store',
    fullName: 'Pak Bambang',
    role: 'owner',
    pinCode: '1234',
    email: 'owner@deepos.local',
    isActive: true,
  },
  {
    id: 'staff-cashier-1',
    storeId: 'local-deepos-store',
    fullName: 'Siti Nurhaliza',
    role: 'cashier',
    pinCode: '1111',
    email: 'kasir@deepos.local',
    isActive: true,
  },
  {
    id: 'staff-kitchen-1',
    storeId: 'local-deepos-store',
    fullName: 'Chef Agus',
    role: 'kitchen',
    pinCode: '2222',
    email: 'dapur@deepos.local',
    isActive: true,
  },
];

export const INITIAL_TABLES: string[] = [
  'Meja 01',
  'Meja 02',
  'Meja 03',
  'Meja 04',
  'Meja 05',
  'Takeaway',
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'p1',
    name: 'Ayam Geprek Sambal Bawang',
    category: 'Makanan',
    price: 22000,
    imageUrl: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=600&q=80',
    description: 'Ayam krispi gurih dengan ulekan cabai rawit pedas segar khas nusantara.',
    recipeId: 'rec_ayam_geprek',
    station: 'kitchen',
    sku: 'MKN-001',
    isAvailable: true,
  },
  {
    id: 'p2',
    name: 'Nasi Goreng Spesial Sapi',
    category: 'Makanan',
    price: 25000,
    imageUrl: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=600&q=80',
    description: 'Nasi goreng harum rempah dengan irisan daging sapi empuk dan telur ceplok.',
    recipeId: 'rec_nasgor',
    station: 'kitchen',
    sku: 'MKN-002',
    isAvailable: true,
  },
  {
    id: 'p3',
    name: 'Es Kopi Susu Gula Aren',
    category: 'Minuman',
    price: 18000,
    imageUrl: 'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=600&q=80',
    description: 'Espresso house blend segar berpadu dengan susu murni dan sirup aren organik.',
    recipeId: 'rec_kopi_susu',
    station: 'bar',
    sku: 'MNM-001',
    isAvailable: true,
  },
  {
    id: 'p4',
    name: 'Es Teh Manis Jumbo',
    category: 'Minuman',
    price: 6000,
    imageUrl: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=600&q=80',
    description: 'Seduhan daun teh melati wangi dingin berukuran jumbo yang menyegarkan dahaga.',
    recipeId: 'rec_es_teh',
    station: 'bar',
    sku: 'MNM-002',
    isAvailable: true,
  },
  {
    id: 'p5',
    name: 'Jeruk Panas Murni',
    category: 'Minuman',
    price: 8000,
    imageUrl: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&w=600&q=80',
    description: 'Perasan jeruk segar asli tanpa pemanis buatan disajikan hangat menyehatkan.',
    recipeId: 'rec_jeruk',
    station: 'bar',
    sku: 'MNM-003',
    isAvailable: true,
  },
];

export const INITIAL_INVENTORY: Record<string, Ingredient> = {
  ayam_fillet: { id: 'ayam_fillet', name: 'Daging Ayam Fillet', stock: 2500, unit: 'g', cost: 45, minStock: 300 },
  tepung_crispy: { id: 'tepung_crispy', name: 'Tepung Crispy Bumbu', stock: 3000, unit: 'g', cost: 25, minStock: 300 },
  cabai_rawit: { id: 'cabai_rawit', name: 'Cabai Rawit Merah', stock: 1200, unit: 'g', cost: 60, minStock: 200 },
  minyak_goreng: { id: 'minyak_goreng', name: 'Minyak Goreng Sawit', stock: 4000, unit: 'ml', cost: 18, minStock: 500 },
  bawang_bumbu: { id: 'bawang_bumbu', name: 'Bawang & Bumbu Racik', stock: 1500, unit: 'g', cost: 30, minStock: 200 },
  dus_nasi: { id: 'dus_nasi', name: 'Kemasan Dus / Kotak Nasi', stock: 120, unit: 'pcs', cost: 750, minStock: 25 },
  biji_kopi: { id: 'biji_kopi', name: 'Biji Kopi House Blend', stock: 1800, unit: 'g', cost: 150, minStock: 200 },
  susu_uht: { id: 'susu_uht', name: 'Susu UHT Segar', stock: 5000, unit: 'ml', cost: 20, minStock: 500 },
  gula_aren: { id: 'gula_aren', name: 'Sirup Gula Aren Asli', stock: 2000, unit: 'ml', cost: 50, minStock: 250 },
  cup_16oz: { id: 'cup_16oz', name: 'Cup 16oz + Tutup Seal', stock: 200, unit: 'pcs', cost: 1100, minStock: 30 },
  beras_nasi: { id: 'beras_nasi', name: 'Nasi Putih Pulen', stock: 5000, unit: 'g', cost: 15, minStock: 600 },
  daging_sapi: { id: 'daging_sapi', name: 'Daging Sapi Slice', stock: 2000, unit: 'g', cost: 110, minStock: 250 },
  telur_ayam: { id: 'telur_ayam', name: 'Telur Ayam Negeri', stock: 150, unit: 'pcs', cost: 2000, minStock: 20 },
  daun_teh: { id: 'daun_teh', name: 'Daun Teh Melati Wangi', stock: 1500, unit: 'g', cost: 40, minStock: 150 },
  gula_pasir: { id: 'gula_pasir', name: 'Gula Pasir Murni', stock: 4000, unit: 'g', cost: 18, minStock: 400 },
  jeruk_peras: { id: 'jeruk_peras', name: 'Buah Jeruk Peras Segar', stock: 3000, unit: 'g', cost: 25, minStock: 300 },
};

export const INITIAL_RECIPES: Record<string, Recipe> = {
  rec_ayam_geprek: {
    id: 'rec_ayam_geprek',
    menuId: 'p1',
    menuName: 'Ayam Geprek Sambal Bawang',
    sellingPrice: 22000,
    ingredients: [
      { invKey: 'ayam_fillet', qty: 150 },
      { invKey: 'tepung_crispy', qty: 40 },
      { invKey: 'cabai_rawit', qty: 25 },
      { invKey: 'minyak_goreng', qty: 30 },
      { invKey: 'bawang_bumbu', qty: 15 },
      { invKey: 'dus_nasi', qty: 1 },
    ],
  },
  rec_nasgor: {
    id: 'rec_nasgor',
    menuId: 'p2',
    menuName: 'Nasi Goreng Spesial Sapi',
    sellingPrice: 25000,
    ingredients: [
      { invKey: 'beras_nasi', qty: 220 },
      { invKey: 'daging_sapi', qty: 50 },
      { invKey: 'telur_ayam', qty: 1 },
      { invKey: 'minyak_goreng', qty: 20 },
      { invKey: 'bawang_bumbu', qty: 20 },
      { invKey: 'dus_nasi', qty: 1 },
    ],
  },
  rec_kopi_susu: {
    id: 'rec_kopi_susu',
    menuId: 'p3',
    menuName: 'Es Kopi Susu Gula Aren',
    sellingPrice: 18000,
    ingredients: [
      { invKey: 'biji_kopi', qty: 18 },
      { invKey: 'susu_uht', qty: 120 },
      { invKey: 'gula_aren', qty: 25 },
      { invKey: 'cup_16oz', qty: 1 },
    ],
  },
  rec_es_teh: {
    id: 'rec_es_teh',
    menuId: 'p4',
    menuName: 'Es Teh Manis Jumbo',
    sellingPrice: 6000,
    ingredients: [
      { invKey: 'daun_teh', qty: 12 },
      { invKey: 'gula_pasir', qty: 30 },
      { invKey: 'cup_16oz', qty: 1 },
    ],
  },
  rec_jeruk: {
    id: 'rec_jeruk',
    menuId: 'p5',
    menuName: 'Jeruk Panas Murni',
    sellingPrice: 8000,
    ingredients: [
      { invKey: 'jeruk_peras', qty: 100 },
      { invKey: 'gula_pasir', qty: 25 },
      { invKey: 'cup_16oz', qty: 1 },
    ],
  },
};

const now = Date.now();

export const INITIAL_KDS_ORDERS: KdsOrder[] = [
  {
    id: '#ORD-202',
    orderCode: '#ORD-202',
    table: 'Takeaway',
    createdAt: now - 16 * 60 * 1000,
    cashierName: 'Siti Nurhaliza',
    status: 'ready',
    items: [
      { name: 'Es Kopi Susu Gula Aren', qty: 2, notes: 'Less Sugar, Es Sedang', station: 'bar' },
    ],
  },
  {
    id: '#ORD-203',
    orderCode: '#ORD-203',
    table: 'Meja 02',
    createdAt: now - 11 * 60 * 1000,
    cashierName: 'Siti Nurhaliza',
    status: 'cooking',
    items: [
      { name: 'Nasi Goreng Spesial Sapi', qty: 1, notes: 'Tanpa Sayur Kol, Telur 1/2 Matang', station: 'kitchen' },
    ],
  },
  {
    id: '#ORD-204',
    orderCode: '#ORD-204',
    table: 'Meja 04',
    createdAt: now - 4 * 60 * 1000,
    cashierName: 'Siti Nurhaliza',
    status: 'waiting',
    items: [
      { name: 'Ayam Geprek Sambal Bawang', qty: 2, notes: 'Level 5 Pedas Banget, Sambal Pisah', station: 'kitchen' },
      { name: 'Es Teh Manis Jumbo', qty: 1, notes: 'Gula Normal', station: 'bar' },
    ],
  },
];

export const INITIAL_SHIFT: ShiftState = {
  id: 'local-shift-1',
  isOpen: true,
  shiftNumber: 1,
  cashierStaffId: 'staff-cashier-1',
  cashier: 'Siti Nurhaliza',
  startTime: '08:00:00 WIB',
  initialCash: 200000,
  cashSales: 0,
  qrisSales: 0,
  cashInTotal: 0,
  cashExpenses: 0,
  physicalCash: 200000,
  inflows: [],
  expenses: [],
};

export const INITIAL_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'log-1',
    time: '11:20:00 WIB',
    action: 'Void Transaksi #INV-1044',
    user: 'Siti Nurhaliza',
    auth: 'Pak Bambang (OWNER)',
    reason: 'Pelanggan salah pilih varian menu',
  },
];
