import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePosStore } from '../store/usePosStore';
import { useInventoryStore } from '../store/useInventoryStore';
import { useShiftStore } from '../store/useShiftStore';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../hooks/useTheme';
import { MetricCard } from '../components/common/MetricCard';
import { calculateCartHpp } from '../utils/hppEngine';
import { formatCurrency, formatDate } from '../utils/formatters';
import { printSalesReport, shareTextOrWhatsApp } from '../utils/printerService';

type PeriodFilter = 'today' | '7d' | '30d' | 'all';

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  today: 'Hari Ini',
  '7d': '7 Hari',
  '30d': '30 Hari',
  all: 'Semua',
};

export const ReportScreen: React.FC = () => {
  const theme = useTheme();
  const store = useAuthStore((s) => s.store);
  const activeStaff = useAuthStore((s) => s.activeStaff);
  const completedOrders = usePosStore((s) => s.completedOrders);
  const settleDebtOrder = usePosStore((s) => s.settleDebtOrder);
  const recipes = useInventoryStore((s) => s.recipes);
  const inventory = useInventoryStore((s) => s.inventory);
  const { shift, recordSaleLocal } = useShiftStore();

  const [period, setPeriod] = useState<PeriodFilter>('today');

  const filteredOrders = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return completedOrders.filter((ord) => {
      const ts = new Date(ord.createdAt).getTime();
      if (period === 'today') return ts >= startOfToday;
      if (period === '7d') return ts >= now.getTime() - 7 * 24 * 60 * 60 * 1000;
      if (period === '30d') return ts >= now.getTime() - 30 * 24 * 60 * 60 * 1000;
      return true;
    });
  }, [completedOrders, period]);

  const metrics = useMemo(() => {
    let totalRevenue = 0;
    let totalHpp = 0;
    let cashTotal = 0;
    let qrisTotal = 0;
    let debtTotal = 0;
    const menuAgg: Record<string, { name: string; qty: number; revenue: number }> = {};

    filteredOrders.forEach((ord) => {
      totalRevenue += Number(ord.total) || 0;
      const orderHpp =
        ord.totalHpp !== undefined && ord.totalHpp > 0
          ? ord.totalHpp
          : calculateCartHpp(ord.items, recipes, inventory);
      totalHpp += orderHpp;

      if (ord.isDebt || ord.paymentMethod === 'debt') {
        debtTotal += Number(ord.total) || 0;
      } else if (ord.paymentMethod === 'cash') {
        cashTotal += Number(ord.total) || 0;
      } else {
        qrisTotal += Number(ord.total) || 0;
      }

      ord.items.forEach((it) => {
        if (!menuAgg[it.name]) {
          menuAgg[it.name] = { name: it.name, qty: 0, revenue: 0 };
        }
        menuAgg[it.name].qty += Number(it.qty) || 0;
        menuAgg[it.name].revenue += (Number(it.price) || 0) * (Number(it.qty) || 0);
      });
    });

    const grossProfit = totalRevenue - totalHpp;
    const marginPercent = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
    const topMenus = Object.values(menuAgg).sort((a, b) => b.qty - a.qty);

    return {
      totalRevenue,
      totalHpp,
      grossProfit,
      marginPercent,
      cashTotal,
      qrisTotal,
      debtTotal,
      topMenus,
    };
  }, [filteredOrders, recipes, inventory]);

  const unpaidDebts = useMemo(
    () => completedOrders.filter((o) => o.isDebt || o.paymentMethod === 'debt'),
    [completedOrders]
  );

  const handleSettleDebt = async (orderId: string, amount: number, method: 'cash' | 'qris') => {
    if (!store) return;
    const res = await settleDebtOrder({
      storeId: store.id,
      orderId,
      method,
      shiftId: shift.isOpen ? shift.id : undefined,
      cashierName: activeStaff?.fullName || shift.cashier || 'Owner',
    });
    if (res.success) {
      if (shift.isOpen) {
        recordSaleLocal(amount, method);
      }
      Alert.alert(
        'Piutang Dilunasi',
        `Pembayaran pelunasan via ${method.toUpperCase()} telah tercatat di Supabase.`
      );
    } else {
      Alert.alert('Gagal Melunasi', res.message || 'Coba lagi');
    }
  };

  const handleShareReport = async () => {
    const text = [
      `*LAPORAN PENJUALAN & LABA RUGI (HPP)*`,
      (store?.name || 'DEEPOS WARUNG & RESTO').toUpperCase(),
      `Periode: ${PERIOD_LABELS[period]} (${formatDate()})`,
      '--------------------------------',
      `Transaksi    : ${filteredOrders.length} nota`,
      `Total Omzet  : ${formatCurrency(metrics.totalRevenue)}`,
      `Total HPP    : ${formatCurrency(metrics.totalHpp)}`,
      `*Laba Kotor  : ${formatCurrency(metrics.grossProfit)} (${metrics.marginPercent.toFixed(1)}%)*`,
      '--------------------------------',
      `Tunai        : ${formatCurrency(metrics.cashTotal)}`,
      `QRIS         : ${formatCurrency(metrics.qrisTotal)}`,
      `Piutang Aktif: ${formatCurrency(metrics.debtTotal)}`,
    ].join('\n');

    await shareTextOrWhatsApp(text);
  };

  const handlePrintReport = async () => {
    try {
      await printSalesReport({
        store,
        periodLabel: PERIOD_LABELS[period],
        orderCount: filteredOrders.length,
        totalRevenue: metrics.totalRevenue,
        totalHpp: metrics.totalHpp,
        grossProfit: metrics.grossProfit,
        marginPercent: metrics.marginPercent,
        cashTotal: metrics.cashTotal,
        qrisTotal: metrics.qrisTotal,
        debtTotal: metrics.debtTotal,
        topMenus: metrics.topMenus,
      });
    } catch (err: any) {
      Alert.alert('Gagal Mencetak', err?.message || 'Coba lagi');
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bgCanvas }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <View style={styles.headerTop}>
          <View style={styles.titleWithIcon}>
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <Ionicons name="bar-chart-outline" size={18} color={theme.accentText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Laporan Penjualan & Laba Rugi
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Analitik Omzet vs Modal HPP & Piutang Pelanggan (Supabase Live)
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.periodRow}>
          {(['today', '7d', '30d', 'all'] as PeriodFilter[]).map((p) => {
            const active = period === p;
            return (
              <Pressable
                key={p}
                onPress={() => setPeriod(p)}
                style={[
                  styles.periodChip,
                  {
                    backgroundColor: active ? theme.accent : theme.bgSurface,
                    borderColor: active ? theme.accent : theme.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.periodChipText,
                    { color: active ? '#ffffff' : theme.textSecondary },
                  ]}
                >
                  {PERIOD_LABELS[p]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.exportRow}>
          <Pressable
            onPress={handlePrintReport}
            style={[
              styles.exportBtn,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
            ]}
          >
            <Ionicons name="print-outline" size={14} color={theme.accentText} />
            <Text style={[styles.exportBtnText, { color: theme.accentText }]}>
              Cetak PDF
            </Text>
          </Pressable>
          <Pressable
            onPress={handleShareReport}
            style={[
              styles.exportBtn,
              { backgroundColor: theme.infoSoft, borderColor: theme.infoBorder },
            ]}
          >
            <Ionicons name="logo-whatsapp" size={14} color={theme.infoText} />
            <Text style={[styles.exportBtnText, { color: theme.infoText }]}>
              Share WhatsApp
            </Text>
          </Pressable>
        </View>
      </View>

      {/* KPI Row 1 & 2 */}
      <View style={styles.kpiRow}>
        <MetricCard
          label={`Omzet (${filteredOrders.length} Nota)`}
          value={formatCurrency(metrics.totalRevenue)}
          variant="emerald"
        />
        <MetricCard
          label="Total Modal HPP"
          value={formatCurrency(metrics.totalHpp)}
          variant="amber"
        />
      </View>

      <View style={styles.kpiRow}>
        <MetricCard
          label="Laba Kotor (Profit)"
          value={formatCurrency(metrics.grossProfit)}
          variant={metrics.grossProfit < 0 ? 'rose' : 'emerald'}
        />
        <MetricCard
          label="Margin Rata-Rata"
          value={`${metrics.marginPercent.toFixed(1)}%`}
          variant={metrics.marginPercent < 20 ? 'amber' : 'emerald'}
        />
      </View>

      {/* Metode Pembayaran */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Ringkasan Metode Pembayaran
        </Text>
        <View style={styles.payRow}>
          <Text style={[styles.payLabel, { color: theme.textSecondary }]}>Uang Tunai (Cash)</Text>
          <Text style={[styles.payVal, { color: theme.accentText }]}>
            {formatCurrency(metrics.cashTotal)}
          </Text>
        </View>
        <View style={styles.payRow}>
          <Text style={[styles.payLabel, { color: theme.textSecondary }]}>Non-Tunai (QRIS)</Text>
          <Text style={[styles.payVal, { color: theme.infoText }]}>
            {formatCurrency(metrics.qrisTotal)}
          </Text>
        </View>
        <View style={styles.payRow}>
          <Text style={[styles.payLabel, { color: theme.textSecondary }]}>Piutang / Kasbon</Text>
          <Text style={[styles.payVal, { color: theme.warningText }]}>
            {formatCurrency(metrics.debtTotal)}
          </Text>
        </View>
      </View>

      {/* Menu Terlaris */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Menu Terlaris (Top Selling)
        </Text>
        {metrics.topMenus.length === 0 ? (
          <Text style={[styles.emptyText, { color: theme.textMuted }]}>
            Belum ada data penjualan pada periode ini.
          </Text>
        ) : (
          metrics.topMenus.slice(0, 8).map((item, idx) => (
            <View
              key={item.name}
              style={[styles.topRow, { backgroundColor: theme.bgSurface }]}
            >
              <View style={[styles.rankBadge, { backgroundColor: theme.accentSoft }]}>
                <Text style={[styles.rankText, { color: theme.accentText }]}>#{idx + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.topName, { color: theme.textPrimary }]}>{item.name}</Text>
                <Text style={[styles.topQty, { color: theme.textSecondary }]}>
                  Terjual {item.qty} porsi
                </Text>
              </View>
              <Text style={[styles.topRev, { color: theme.accentText }]}>
                {formatCurrency(item.revenue)}
              </Text>
            </View>
          ))
        )}
      </View>

      {/* Daftar Piutang / Kasbon Belum Lunas */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Piutang / Kasbon Belum Lunas ({unpaidDebts.length})
          </Text>
        </View>

        {unpaidDebts.length === 0 ? (
          <Text style={[styles.emptyText, { color: theme.textMuted }]}>
            Tidak ada piutang pelanggan yang belum lunas.
          </Text>
        ) : (
          unpaidDebts.map((debt) => (
            <View
              key={debt.id}
              style={[
                styles.debtCard,
                { backgroundColor: theme.bgSurface, borderColor: theme.warningBorder },
              ]}
            >
              <View style={styles.debtTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.debtCustomer, { color: theme.textPrimary }]}>
                    {debt.customerName || 'Pelanggan'} • {debt.orderCode}
                  </Text>
                  <Text style={[styles.debtMeta, { color: theme.textSecondary }]}>
                    {debt.table} • {formatDate(new Date(debt.createdAt))}
                    {debt.customerPhone ? ` • WA: ${debt.customerPhone}` : ''}
                  </Text>
                </View>
                <Text style={[styles.debtAmount, { color: theme.warningText }]}>
                  {formatCurrency(debt.total)}
                </Text>
              </View>

              <View style={styles.settleRow}>
                <Pressable
                  onPress={() => handleSettleDebt(debt.id, debt.total, 'cash')}
                  style={[styles.settleBtn, { backgroundColor: theme.accent }]}
                >
                  <Text style={styles.settleBtnText}>Lunasi Tunai</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleSettleDebt(debt.id, debt.total, 'qris')}
                  style={[styles.settleBtn, { backgroundColor: theme.info }]}
                >
                  <Text style={styles.settleBtnText}>Lunasi QRIS</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 40,
    maxWidth: 800,
    width: '100%',
    alignSelf: 'center',
  },
  header: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleWithIcon: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 13, fontWeight: '800' },
  subtitle: { fontSize: 9, marginTop: 2 },
  periodRow: { flexDirection: 'row', gap: 6 },
  periodChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  periodChipText: { fontSize: 10, fontWeight: '800' },
  exportRow: { flexDirection: 'row', gap: 8 },
  exportBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 9,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  exportBtnText: { fontSize: 11, fontWeight: '800' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  sectionCard: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 12, fontWeight: '800' },
  payRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  payLabel: { fontSize: 11, fontWeight: '600' },
  payVal: { fontSize: 12, fontWeight: '800', fontFamily: 'monospace' },
  emptyText: { fontSize: 11, textAlign: 'center', paddingVertical: 12, fontStyle: 'italic' },
  topRow: {
    borderRadius: 10,
    padding: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rankBadge: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontSize: 10, fontWeight: '900' },
  topName: { fontSize: 11, fontWeight: '700' },
  topQty: { fontSize: 9, marginTop: 1 },
  topRev: { fontSize: 11, fontWeight: '800', fontFamily: 'monospace' },
  debtCard: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 },
  debtTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  debtCustomer: { fontSize: 12, fontWeight: '800' },
  debtMeta: { fontSize: 9, marginTop: 2 },
  debtAmount: { fontSize: 13, fontWeight: '900', fontFamily: 'monospace' },
  settleRow: { flexDirection: 'row', gap: 8 },
  settleBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  settleBtnText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
});
