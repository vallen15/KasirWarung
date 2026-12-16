import { CompletedOrder } from '../types/pos.types';
import { Ingredient, Recipe } from '../types/inventory.types';
import { ShiftState } from '../types/shift.types';
import { AuditLog } from '../types/security.types';
import { calculateRecipeHpp, calculateSuggestedSellingPrice } from '../utils/hppEngine';
import { formatCurrency } from '../utils/formatters';

export interface AiBusinessInsight {
  source: 'gemini_cloud' | 'smart_engine';
  generatedAt: string;
  healthStatus: 'SEHAT' | 'PERLU_PERHATIAN' | 'KRITIS';
  headline: string;
  highlights: string[];
  recommendations: string[];
}

export interface ShoppingPredictionItem {
  ingredientId: string;
  name: string;
  unit: string;
  currentStock: number;
  minStock: number;
  estimatedNeed: number;
  suggestedBuyQty: number;
  estimatedCost: number;
  urgency: 'KRITIS' | 'SEGERA' | 'AMAN';
}

export interface AiHppAndShoppingAnalysis {
  menuCostInsight: string;
  topCostDriver?: { name: string; cost: number; sharePercent: number };
  suggestedSellingPrice50: number;
  shoppingList: ShoppingPredictionItem[];
  totalEstimatedBudget: number;
}

export interface AiShiftAnomalyReport {
  riskScore: number; // 0 - 100
  level: 'AMAN' | 'PERLU_DICEK' | 'RISIKO_TINGGI';
  summary: string;
  findings: string[];
  voidCount: number;
  lockoutCount: number;
  discountAuthCount: number;
}

/**
 * Opsional: Memanggil Supabase Edge Function / Gemini API jika URL dikonfigurasi di env.
 * Jika tidak dikonfigurasi atau gagal jaringan, otomatis fallback ke Smart Engine lokal tanpa error.
 */
async function tryRemoteAiPrompt(prompt: string): Promise<string | null> {
  const edgeUrl = (process.env.EXPO_PUBLIC_AI_EDGE_URL ?? '').trim();
  if (!edgeUrl) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(edgeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const json = await resp.json();
    const text = typeof json?.text === 'string' ? json.text.trim() : '';
    return text || null;
  } catch {
    return null;
  }
}

/**
 * 1. ASISTEN ANALIS BISNIS & LABA AI (Untuk ReportScreen)
 */
export async function analyzeBusinessPerformanceAI(params: {
  storeName: string;
  periodLabel: string;
  orderCount: number;
  totalRevenue: number;
  totalHpp: number;
  grossProfit: number;
  marginPercent: number;
  cashTotal: number;
  qrisTotal: number;
  debtTotal: number;
  unpaidDebtCount: number;
  topMenus: { name: string; qty: number; revenue: number }[];
  inventory: Record<string, Ingredient>;
}): Promise<AiBusinessInsight> {
  const {
    storeName,
    periodLabel,
    orderCount,
    totalRevenue,
    totalHpp,
    grossProfit,
    marginPercent,
    cashTotal,
    qrisTotal,
    debtTotal,
    unpaidDebtCount,
    topMenus,
    inventory,
  } = params;

  const lowStockItems = Object.values(inventory).filter(
    (ing) => ing.stock <= (ing.minStock ?? 200)
  );

  let healthStatus: AiBusinessInsight['healthStatus'] = 'SEHAT';
  if (orderCount > 0 && (marginPercent < 25 || grossProfit <= 0)) {
    healthStatus = 'KRITIS';
  } else if (
    marginPercent < 40 ||
    unpaidDebtCount >= 3 ||
    lowStockItems.length >= 3 ||
    orderCount === 0
  ) {
    healthStatus = 'PERLU_PERHATIAN';
  }

  const highlights: string[] = [];
  const recommendations: string[] = [];

  if (orderCount === 0) {
    highlights.push(`Belum ada transaksi tercatat pada periode ${periodLabel}.`);
    recommendations.push(
      'Pastikan Shift Kasir sudah dibuka dan mulai catat transaksi pertama di tab Kasir.'
    );
  } else {
    const avgTicket = Math.round(totalRevenue / orderCount);
    highlights.push(
      `Rata-rata nilai belanja (Average Ticket) sebesar ${formatCurrency(avgTicket)} dari ${orderCount} transaksi.`
    );
    highlights.push(
      `Laba kotor mencapai ${formatCurrency(grossProfit)} (margin ${marginPercent.toFixed(1)}%) dengan modal HPP ${formatCurrency(totalHpp)}.`
    );

    if (topMenus.length > 0) {
      const top = topMenus[0];
      highlights.push(
        `Menu paling laris: ${top.name} (${top.qty} porsi, kontribusi ${formatCurrency(top.revenue)}).`
      );
      recommendations.push(
        `Buat paket bundling "${top.name} + Minuman" untuk menaikkan rata-rata nilai transaksi minimal 15%.`
      );
    }

    if (marginPercent < 35) {
      recommendations.push(
        `Margin (${marginPercent.toFixed(1)}%) masih di bawah standar resto sehat (40%–55%). Tinjau ulang harga jual atau takaran bahan di tab HPP.`
      );
    } else {
      recommendations.push(
        `Margin kotor (${marginPercent.toFixed(1)}%) sudah sehat. Pertahankan konsistensi takaran resep BOM agar HPP tidak membengkak.`
      );
    }

    const qrisShare = totalRevenue > 0 ? Math.round((qrisTotal / totalRevenue) * 100) : 0;
    if (qrisShare < 20 && cashTotal > 0) {
      recommendations.push(
        `Transaksi non-tunai (QRIS) baru ${qrisShare}%. Pasang QRIS di meja kasir untuk mengurangi risiko selisih kas tunai.`
      );
    }
  }

  if (unpaidDebtCount > 0) {
    highlights.push(
      `Terdapat ${unpaidDebtCount} nota piutang/kasbon belum lunas senilai ${formatCurrency(debtTotal)}.`
    );
    recommendations.push(
      `Segera tagih & lunasi ${unpaidDebtCount} piutang aktif agar arus kas modal belanja harian tetap lancar.`
    );
  }

  if (lowStockItems.length > 0) {
    const names = lowStockItems
      .slice(0, 3)
      .map((i) => i.name)
      .join(', ');
    highlights.push(`${lowStockItems.length} bahan baku menipis/kritis: ${names}.`);
    recommendations.push(
      `Buka tab HPP → AI Prediksi Belanja untuk menyiapkan daftar belanja restok bahan (${names}).`
    );
  }

  // Coba remote AI (jika dikonfigurasi) untuk memperkaya headline
  const remotePrompt = `Ringkas performa warung "${storeName}" (${periodLabel}): ${orderCount} transaksi, omzet ${formatCurrency(
    totalRevenue
  )}, laba kotor ${formatCurrency(grossProfit)} (${marginPercent.toFixed(
    1
  )}%), piutang ${formatCurrency(debtTotal)}, stok kritis ${lowStockItems.length} bahan. Berikan 1 kalimat headline strategi bisnis singkat bahasa Indonesia.`;

  const remoteHeadline = await tryRemoteAiPrompt(remotePrompt);

  const fallbackHeadline =
    orderCount === 0
      ? `Siap beroperasi — belum ada penjualan pada periode ${periodLabel}.`
      : healthStatus === 'SEHAT'
      ? `Performa ${storeName} Sehat: Margin ${marginPercent.toFixed(1)}% dengan laba kotor ${formatCurrency(grossProfit)}.`
      : healthStatus === 'KRITIS'
      ? `Perhatian Serius: Margin hanya ${marginPercent.toFixed(1)}% — segera evaluasi HPP dan harga jual!`
      : `Performa Cukup Baik, namun ada ${
          unpaidDebtCount > 0 ? `${unpaidDebtCount} piutang aktif` : `${lowStockItems.length} stok menipis`
        } yang perlu ditindaklanjuti.`;

  return {
    source: remoteHeadline ? 'gemini_cloud' : 'smart_engine',
    generatedAt: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    healthStatus,
    headline: remoteHeadline || fallbackHeadline,
    highlights,
    recommendations,
  };
}

/**
 * 2. AI OPTIMIZER HPP & PREDIKSI BELANJA PASAR (Untuk HppCalculatorScreen)
 */
export function analyzeHppAndShoppingAI(params: {
  activeRecipe?: Recipe;
  inventory: Record<string, Ingredient>;
  recipes: Record<string, Recipe>;
  completedOrders: CompletedOrder[];
}): AiHppAndShoppingAnalysis {
  const { activeRecipe, inventory, recipes, completedOrders } = params;

  // A. Analisis Komponen Termahal pada Resep Aktif
  let menuCostInsight = 'Pilih menu di atas untuk melihat rekomendasi optimasi HPP berbasis AI.';
  let topCostDriver: AiHppAndShoppingAnalysis['topCostDriver'];
  let suggestedSellingPrice50 = 0;

  if (activeRecipe) {
    const hpp = calculateRecipeHpp(activeRecipe, inventory);
    suggestedSellingPrice50 = calculateSuggestedSellingPrice(hpp.totalHpp, 50);

    let maxIngCost = 0;
    let maxIngName = '';
    for (const item of activeRecipe.ingredients) {
      const inv = inventory[item.invKey];
      if (!inv) continue;
      const lineCost = inv.cost * item.qty;
      if (lineCost > maxIngCost) {
        maxIngCost = lineCost;
        maxIngName = inv.name;
      }
    }

    if (maxIngName && hpp.totalHpp > 0) {
      const sharePercent = Math.round((maxIngCost / hpp.totalHpp) * 100);
      topCostDriver = { name: maxIngName, cost: Math.round(maxIngCost), sharePercent };
    }

    if (hpp.totalHpp <= 0) {
      menuCostInsight = `Menu "${activeRecipe.menuName}" belum memiliki bahan baku. Tambahkan komposisi resep agar AI dapat menghitung saran harga optimal.`;
    } else if (hpp.grossMarginPercent < 35) {
      menuCostInsight = `Margin "${activeRecipe.menuName}" hanya ${hpp.grossMarginPercent.toFixed(
        1
      )}%. ${
        topCostDriver
          ? `Biaya terbesar berasal dari ${topCostDriver.name} (${topCostDriver.sharePercent}% dari HPP). `
          : ''
      }AI menyarankan harga jual minimal ${formatCurrency(suggestedSellingPrice50)} untuk margin sehat 50%.`;
    } else {
      menuCostInsight = `Struktur HPP "${activeRecipe.menuName}" sudah optimal (margin ${hpp.grossMarginPercent.toFixed(
        1
      )}%). ${
        topCostDriver
          ? `Pantau fluktuasi harga pasar untuk ${topCostDriver.name} (${topCostDriver.sharePercent}% porsi HPP).`
          : ''
      }`;
    }
  }

  // B. Prediksi Kebutuhan Belanja Bahan Baku dari Riwayat Penjualan + Stok Minimum
  const usageByIngId: Record<string, number> = {};
  const recentOrders = completedOrders.slice(0, 60);

  for (const ord of recentOrders) {
    for (const cartItem of ord.items) {
      const rec =
        recipes[cartItem.id] ||
        Object.values(recipes).find(
          (r) => r.menuName.toLowerCase() === cartItem.name.toLowerCase()
        );
      if (!rec) continue;
      for (const ri of rec.ingredients) {
        usageByIngId[ri.invKey] = (usageByIngId[ri.invKey] || 0) + ri.qty * cartItem.qty;
      }
    }
  }

  const shoppingList: ShoppingPredictionItem[] = [];

  for (const ing of Object.values(inventory)) {
    const minStock = ing.minStock ?? 200;
    const recentUsage = usageByIngId[ing.id] || 0;
    // Target buffer = max(2x stok minimum, 1.5x pemakaian terbaru)
    const targetStock = Math.max(minStock * 2, Math.ceil(recentUsage * 1.5));
    const deficit = Math.max(0, targetStock - ing.stock);

    let urgency: ShoppingPredictionItem['urgency'] = 'AMAN';
    if (ing.stock <= minStock * 0.5 || ing.stock <= 0) {
      urgency = 'KRITIS';
    } else if (ing.stock <= minStock || deficit > 0) {
      urgency = 'SEGERA';
    }

    if (urgency !== 'AMAN' && deficit > 0) {
      const suggestedBuyQty = Math.ceil(deficit);
      const estimatedCost = Math.round(suggestedBuyQty * ing.cost);
      shoppingList.push({
        ingredientId: ing.id,
        name: ing.name,
        unit: ing.unit,
        currentStock: ing.stock,
        minStock,
        estimatedNeed: Math.ceil(targetStock),
        suggestedBuyQty,
        estimatedCost,
        urgency,
      });
    }
  }

  shoppingList.sort((a, b) => {
    if (a.urgency !== b.urgency) return a.urgency === 'KRITIS' ? -1 : 1;
    return b.estimatedCost - a.estimatedCost;
  });

  const totalEstimatedBudget = shoppingList.reduce((acc, item) => acc + item.estimatedCost, 0);

  return {
    menuCostInsight,
    topCostDriver,
    suggestedSellingPrice50,
    shoppingList,
    totalEstimatedBudget,
  };
}

/**
 * 3. AI DETEKTOR ANOMALI SHIFT & ANTI-FRAUD (Untuk ShiftScreen)
 */
export function analyzeShiftAnomaliesAI(params: {
  shift: ShiftState;
  expectedCash: number;
  actualCash: number;
  auditLogs: AuditLog[];
}): AiShiftAnomalyReport {
  const { shift, expectedCash, actualCash, auditLogs } = params;

  const variance = actualCash - expectedCash;
  const recentLogs = auditLogs.slice(0, 40);

  const voidCount = recentLogs.filter((l) =>
    `${l.action} ${l.reason}`.toLowerCase().includes('void')
  ).length;
  const lockoutCount = recentLogs.filter((l) =>
    l.action.toLowerCase().includes('blokir')
  ).length;
  const discountAuthCount = recentLogs.filter((l) =>
    l.action.toLowerCase().includes('diskon')
  ).length;

  let riskScore = 0;
  const findings: string[] = [];

  if (variance < -20000) {
    riskScore += 45;
    findings.push(
      `Kas fisik tekor signifikan sebesar ${formatCurrency(Math.abs(variance))} di bawah kas sistem.`
    );
  } else if (variance < 0) {
    riskScore += 20;
    findings.push(
      `Terdapat selisih kurang (tekor) kas sebesar ${formatCurrency(Math.abs(variance))}.`
    );
  } else if (variance > 50000) {
    riskScore += 15;
    findings.push(
      `Kas fisik lebih besar ${formatCurrency(variance)} dari catatan sistem — cek kemungkinan transaksi belum diinput.`
    );
  } else {
    findings.push('Rekonsiliasi kas laci sesuai dengan catatan transaksi sistem.');
  }

  if (lockoutCount > 0) {
    riskScore += 30;
    findings.push(
      `Terdeteksi ${lockoutCount}x kejadian blokir keamanan 30 detik (3x salah PIN berturut-turut).`
    );
  }

  if (voidCount >= 3) {
    riskScore += 25;
    findings.push(
      `Frekuensi pembatalan (Void) cukup tinggi (${voidCount}x) — disarankan cek alasan pembatalan bersama kasir.`
    );
  } else if (voidCount > 0) {
    riskScore += 8;
    findings.push(`Tercatat ${voidCount}x otorisasi Void (dalam batas wajar, disetujui PIN Owner).`);
  }

  if (shift.cashSales > 0 && shift.cashExpenses > shift.cashSales * 0.4) {
    riskScore += 20;
    findings.push(
      `Kas keluar operasional (${formatCurrency(shift.cashExpenses)}) melebihi 40% penjualan tunai. Verifikasi nota belanja petty cash.`
    );
  }

  if (discountAuthCount >= 3) {
    riskScore += 10;
    findings.push(`Terdapat ${discountAuthCount}x pemberian diskon besar yang memerlukan PIN Owner.`);
  }

  const clampedScore = Math.min(100, riskScore);
  let level: AiShiftAnomalyReport['level'] = 'AMAN';
  if (clampedScore >= 50) level = 'RISIKO_TINGGI';
  else if (clampedScore >= 20) level = 'PERLU_DICEK';

  const summary =
    level === 'AMAN'
      ? `Shift ${shift.shiftNumber} (${shift.cashier}) terdeteksi AMAN — tidak ada pola kecurangan atau selisih mencurigakan.`
      : level === 'PERLU_DICEK'
      ? `Shift ${shift.shiftNumber} (${shift.cashier}) PERLU DICEK Owner sebelum finalisasi Z-Report.`
      : `PERINGATAN RISIKO TINGGI pada Shift ${shift.shiftNumber} (${shift.cashier}) — segera audit kas fisik & log PIN!`;

  return {
    riskScore: clampedScore,
    level,
    summary,
    findings,
    voidCount,
    lockoutCount,
    discountAuthCount,
  };
}
