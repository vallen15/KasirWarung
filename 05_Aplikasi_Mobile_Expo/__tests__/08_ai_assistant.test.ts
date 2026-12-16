import {
  analyzeBusinessPerformanceAI,
  analyzeHppAndShoppingAI,
  analyzeShiftAnomaliesAI,
} from '../src/services/aiAssistantService';
import { Ingredient, Recipe } from '../src/types/inventory.types';
import { ShiftState } from '../src/types/shift.types';
import { AuditLog } from '../src/types/security.types';

const SAMPLE_INVENTORY: Record<string, Ingredient> = {
  beras: { id: 'beras', name: 'Beras', unit: 'g', stock: 80, cost: 15, minStock: 200 },
  ayam: { id: 'ayam', name: 'Ayam Fillet', unit: 'g', stock: 1200, cost: 60, minStock: 300 },
  cabai: { id: 'cabai', name: 'Cabai Rawit', unit: 'g', stock: 40, cost: 80, minStock: 100 },
};

const SAMPLE_RECIPE: Recipe = {
  id: 'menu-1',
  menuId: 'menu-1',
  menuName: 'Ayam Geprek Sambal Matah',
  sellingPrice: 15000,
  ingredients: [
    { id: 'r1', invKey: 'ayam', qty: 150 }, // 9000
    { id: 'r2', invKey: 'beras', qty: 150 }, // 2250
    { id: 'r3', invKey: 'cabai', qty: 20 }, // 1600 -> total HPP = 12850, margin ~14.3%
  ],
};

describe('Fitur AI Assistant (Analisis Bisnis, Optimizer HPP/Belanja & Detektor Anomali Shift)', () => {
  test('AI Bisnis mendeteksi margin sehat + memberi saran bundling, piutang & stok kritis', async () => {
    const res = await analyzeBusinessPerformanceAI({
      storeName: 'DeePOS Warung & Resto',
      periodLabel: 'Hari Ini',
      orderCount: 12,
      totalRevenue: 480000,
      totalHpp: 220000,
      grossProfit: 260000,
      marginPercent: 54.2,
      cashTotal: 420000,
      qrisTotal: 60000,
      debtTotal: 55000,
      unpaidDebtCount: 2,
      topMenus: [{ name: 'Nasi Goreng Spesial', qty: 8, revenue: 176000 }],
      inventory: SAMPLE_INVENTORY,
    });

    expect(res.source).toBe('smart_engine');
    expect(res.healthStatus).toBe('SEHAT');
    expect(res.highlights.length).toBeGreaterThanOrEqual(3);
    expect(res.recommendations.some((r) => r.includes('bundling'))).toBe(true);
    expect(res.recommendations.some((r) => r.includes('piutang'))).toBe(true);
  });

  test('AI Bisnis mendeteksi status KRITIS jika margin < 25%', async () => {
    const res = await analyzeBusinessPerformanceAI({
      storeName: 'Warung Uji',
      periodLabel: 'Hari Ini',
      orderCount: 5,
      totalRevenue: 100000,
      totalHpp: 85000,
      grossProfit: 15000,
      marginPercent: 15,
      cashTotal: 100000,
      qrisTotal: 0,
      debtTotal: 0,
      unpaidDebtCount: 0,
      topMenus: [],
      inventory: {},
    });

    expect(res.healthStatus).toBe('KRITIS');
    expect(res.headline).toContain('Perhatian Serius');
  });

  test('AI Optimizer HPP mengidentifikasi bahan termahal & menyusun daftar belanja pasar otomatis', () => {
    const res = analyzeHppAndShoppingAI({
      activeRecipe: SAMPLE_RECIPE,
      inventory: SAMPLE_INVENTORY,
      recipes: { 'menu-1': SAMPLE_RECIPE },
      completedOrders: [
        {
          id: 'o1',
          orderCode: '#ORD-301',
          table: 'Meja 01',
          items: [{ id: 'menu-1', name: 'Ayam Geprek Sambal Matah', price: 15000, qty: 4, notes: '' }],
          subtotal: 60000,
          tax: 6000,
          total: 66000,
          paymentMethod: 'cash',
          amountPaid: 70000,
          change: 4000,
          cashier: 'Siti',
          createdAt: new Date().toISOString(),
        },
      ],
    });

    expect(res.topCostDriver?.name).toBe('Ayam Fillet');
    expect(res.suggestedSellingPrice50).toBeGreaterThan(SAMPLE_RECIPE.sellingPrice);
    expect(res.shoppingList.length).toBeGreaterThanOrEqual(2);
    // Beras & Cabai stok kritis harus muncul di daftar belanja
    expect(res.shoppingList.some((i) => i.ingredientId === 'beras' && i.urgency === 'KRITIS')).toBe(
      true
    );
    expect(res.totalEstimatedBudget).toBeGreaterThan(0);
  });

  test('AI Detektor Anomali Shift menilai AMAN pada shift bersih dan RISIKO TINGGI pada shift bermasalah', () => {
    const cleanShift: ShiftState = {
      isOpen: true,
      shiftNumber: 1,
      cashier: 'Siti',
      startTime: '08:00 WIB',
      initialCash: 200000,
      cashSales: 300000,
      qrisSales: 100000,
      cashInTotal: 0,
      cashExpenses: 20000,
      physicalCash: 480000,
      inflows: [],
      expenses: [],
    };

    const safeReport = analyzeShiftAnomaliesAI({
      shift: cleanShift,
      expectedCash: 480000,
      actualCash: 480000,
      auditLogs: [],
    });
    expect(safeReport.level).toBe('AMAN');
    expect(safeReport.riskScore).toBe(0);

    const riskyLogs: AuditLog[] = [
      { id: '1', time: '10:00', action: 'Void Item Nasi Goreng', user: 'Siti', auth: 'Owner', reason: 'Salah input' },
      { id: '2', time: '10:15', action: 'Void Keranjang', user: 'Siti', auth: 'Owner', reason: 'Batal' },
      { id: '3', time: '10:30', action: 'Void Open Bill', user: 'Siti', auth: 'Owner', reason: 'Batal' },
      { id: '4', time: '11:00', action: 'BLOKIR KEAMANAN 30 DETIK (3x Salah PIN)', user: 'Siti', auth: 'SISTEM', reason: 'Gagal PIN' },
    ];

    const riskyReport = analyzeShiftAnomaliesAI({
      shift: cleanShift,
      expectedCash: 480000,
      actualCash: 430000, // Tekor Rp 50.000
      auditLogs: riskyLogs,
    });
    expect(riskyReport.level).toBe('RISIKO_TINGGI');
    expect(riskyReport.riskScore).toBeGreaterThanOrEqual(75);
    expect(riskyReport.voidCount).toBe(3);
    expect(riskyReport.lockoutCount).toBe(1);
  });
});
