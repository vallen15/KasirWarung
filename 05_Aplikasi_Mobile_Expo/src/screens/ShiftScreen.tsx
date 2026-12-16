import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useShiftStore, calculateExpectedCash } from '../store/useShiftStore';
import { usePosStore } from '../store/usePosStore';
import { useSecurityStore } from '../store/useSecurityStore';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../hooks/useTheme';
import { fetchAndHydrateStore } from '../services/syncService';
import { CashReconciliationCard } from '../components/shift/CashReconciliationCard';
import { CashInModal } from '../components/shift/CashInModal';
import { ExpenseModal } from '../components/shift/ExpenseModal';
import { OpenShiftModal } from '../components/shift/OpenShiftModal';
import { ZReportThermalModal } from '../components/shift/ZReportThermalModal';
import { PinAuthModal } from '../components/security/PinAuthModal';
import { ZReportData } from '../types/shift.types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { analyzeShiftAnomaliesAI } from '../services/aiAssistantService';

export const ShiftScreen: React.FC = () => {
  const theme = useTheme();
  const store = useAuthStore((s) => s.store);
  const activeStaff = useAuthStore((s) => s.activeStaff);
  const staffList = useAuthStore((s) => s.staffList);

  const {
    shift,
    lastZReport,
    shiftHistory,
    openShift,
    addCashIn,
    addCashExpense,
    closeShiftAndGenerateZReport,
  } = useShiftStore();

  const completedOrders = usePosStore((state) => state.completedOrders);
  const auditLogs = useSecurityStore((state) => state.auditLogs);

  const expectedCash = calculateExpectedCash(shift);
  const [isManualCount, setIsManualCount] = useState(false);
  const [physicalCashText, setPhysicalCashText] = useState<string>(
    expectedCash.toString()
  );

  useEffect(() => {
    if (!isManualCount) {
      setPhysicalCashText(expectedCash.toString());
    }
  }, [expectedCash, isManualCount]);

  const handleChangePhysicalCash = (val: string) => {
    setIsManualCount(true);
    setPhysicalCashText(val);
  };

  const [isCashInModalVisible, setIsCashInModalVisible] = useState(false);
  const [isExpenseModalVisible, setIsExpenseModalVisible] = useState(false);
  const [isOpenShiftModalVisible, setIsOpenShiftModalVisible] = useState(false);
  const [isZReportModalVisible, setIsZReportModalVisible] = useState(false);
  const [viewingHistoryReport, setViewingHistoryReport] = useState<ZReportData | null>(null);
  const [isDrawerPinVisible, setIsDrawerPinVisible] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const ownerName =
    staffList.find((s) => s.role === 'owner' && s.isActive)?.fullName || 'Owner';

  const handleCloseShift = async () => {
    if (!store) return;
    const trimmed = physicalCashText.trim();
    const parsed = trimmed === '' ? NaN : parseFloat(trimmed);
    if (Number.isNaN(parsed) || parsed < 0) {
      Alert.alert(
        'Input Kas Fisik Tidak Valid',
        'Masukkan nominal uang fisik aktual di laci kasir (minimal Rp 0).'
      );
      return;
    }

    const res = await closeShiftAndGenerateZReport(store.id, parsed, ownerName, store);
    if (res.success) {
      setViewingHistoryReport(null);
      setIsZReportModalVisible(true);
    } else {
      Alert.alert('Gagal Tutup Shift', res.message || 'Coba lagi');
    }
  };

  const handleFinishZReport = () => {
    setIsZReportModalVisible(false);
    setViewingHistoryReport(null);
    setIsManualCount(false);
    setIsOpenShiftModalVisible(true);
  };

  const handleSyncCloud = async () => {
    if (!store) return;
    setIsRefreshing(true);
    try {
      await fetchAndHydrateStore(store.id);
      Alert.alert(
        'Tersinkron',
        'Data transaksi, stok, dan shift berhasil diperbarui dari Supabase.'
      );
    } catch {
      Alert.alert(
        'Gagal Sinkronisasi',
        'Periksa koneksi internet Anda lalu coba lagi.'
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const inflows = shift.inflows || [];
  const expenses = shift.expenses || [];
  const activeReport = viewingHistoryReport || lastZReport;

  const actualCashPreview = useMemo(() => {
    const trimmed = physicalCashText.trim();
    const parsed = trimmed === '' ? expectedCash : parseFloat(trimmed);
    return Number.isNaN(parsed) ? expectedCash : parsed;
  }, [physicalCashText, expectedCash]);

  const aiAnomaly = useMemo(
    () =>
      analyzeShiftAnomaliesAI({
        shift,
        expectedCash,
        actualCash: actualCashPreview,
        auditLogs,
      }),
    [shift, expectedCash, actualCashPreview, auditLogs]
  );

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bgCanvas }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={[
          styles.header,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <View style={styles.headerLeft}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
            ]}
          >
            <Ionicons name="time-outline" size={18} color={theme.accentText} />
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.title, { color: theme.textPrimary }]}
              accessibilityLabel="Manajemen Shift & Rekonsiliasi Kas"
            >
              Shift & Rekonsiliasi Kas
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Kasir: {shift.cashier} • {shift.isOpen ? 'Shift Aktif' : 'Shift Ditutup'}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.shiftBadge,
            {
              backgroundColor: shift.isOpen ? theme.accentSoft : theme.dangerSoft,
              borderColor: shift.isOpen ? theme.accentBorder : theme.dangerBorder,
            },
          ]}
        >
          <Text
            style={[
              styles.shiftBadgeText,
              { color: shift.isOpen ? theme.accentText : theme.dangerText },
            ]}
          >
            {shift.isOpen ? `Shift ${shift.shiftNumber} Aktif` : 'Tutup'}
          </Text>
        </View>
      </View>

      {shift.isOpen ? (
        <>
          <CashReconciliationCard
            shift={shift}
            physicalCashText={physicalCashText}
            onChangePhysicalCash={handleChangePhysicalCash}
            onOpenCashInModal={() => setIsCashInModalVisible(true)}
            onOpenExpenseModal={() => setIsExpenseModalVisible(true)}
          />

          <View style={styles.actionRow}>
            <Pressable
              onPress={() => setIsDrawerPinVisible(true)}
              accessible={true}
              accessibilityLabel="Buka Laci Kasir (Perlu PIN)"
              testID="btn-open-drawer-pin"
              style={({ pressed }) => [
                styles.drawerBtn,
                {
                  backgroundColor: theme.warningSoft,
                  borderColor: theme.warningBorder,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Ionicons name="key-outline" size={15} color={theme.warningText} />
              <Text style={[styles.drawerBtnText, { color: theme.warningText }]}>
                Buka Laci (PIN)
              </Text>
            </Pressable>

            <Pressable
              onPress={handleCloseShift}
              accessible={true}
              accessibilityLabel="Tutup Shift & Cetak Z-Report Resmi"
              testID="btn-close-shift"
              style={({ pressed }) => [
                styles.closeShiftBtn,
                { backgroundColor: theme.info, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={styles.closeShiftBtnText}>Tutup Shift & Z-Report</Text>
              <Ionicons name="arrow-forward" size={15} color="#ffffff" />
            </Pressable>
          </View>
        </>
      ) : (
        <Pressable
          onPress={() => setIsOpenShiftModalVisible(true)}
          accessible={true}
          accessibilityLabel="Buka Shift Kasir Baru"
          testID="btn-open-new-shift"
          style={[styles.openShiftBtn, { backgroundColor: theme.accent }]}
        >
          <Ionicons
            name="add-circle-outline"
            size={18}
            color="#ffffff"
            style={{ marginRight: 6 }}
          />
          <Text style={styles.openShiftBtnText}>Buka Shift Kasir Baru</Text>
        </Pressable>
      )}

      {/* Kas Masuk Tambahan */}
      <View
        style={[
          styles.cardSection,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <View style={styles.titleRow}>
            <Ionicons name="arrow-down-circle-outline" size={15} color={theme.accentText} />
            <Text style={[styles.cardSectionTitle, { color: theme.textPrimary }]}>
              Kas Masuk Tambahan ({inflows.length})
            </Text>
          </View>
          {shift.isOpen && (
            <Pressable
              onPress={() => setIsCashInModalVisible(true)}
              style={[
                styles.smallAddBtn,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <Ionicons name="add" size={12} color={theme.accentText} />
              <Text style={[styles.smallAddBtnText, { color: theme.accentText }]}>
                Kas Masuk
              </Text>
            </Pressable>
          )}
        </View>

        {inflows.length === 0 ? (
          <View style={styles.emptyCardRow}>
            <Text style={[styles.emptyCardText, { color: theme.textMuted }]}>
              Belum ada penambahan modal/pecahan uang pada shift ini.
            </Text>
          </View>
        ) : (
          inflows.map((item) => (
            <View
              key={item.id}
              style={[styles.expenseItemRow, { backgroundColor: theme.bgSurface }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.expenseReason, { color: theme.textPrimary }]}>
                  {item.reason}
                </Text>
                <Text style={[styles.expenseTime, { color: theme.textSecondary }]}>
                  {item.time} • {item.createdBy}
                </Text>
              </View>
              <Text style={[styles.expenseAmount, { color: theme.accentText }]}>
                + {formatCurrency(item.amount)}
              </Text>
            </View>
          ))
        )}
      </View>

      {/* Kas Keluar */}
      <View
        style={[
          styles.cardSection,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <View style={styles.titleRow}>
            <Ionicons name="receipt-outline" size={15} color={theme.dangerText} />
            <Text style={[styles.cardSectionTitle, { color: theme.textPrimary }]}>
              Kas Keluar Operasional ({expenses.length})
            </Text>
          </View>
          {shift.isOpen && (
            <Pressable
              onPress={() => setIsExpenseModalVisible(true)}
              style={[
                styles.smallAddBtn,
                { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
              ]}
            >
              <Ionicons name="add" size={12} color={theme.dangerText} />
              <Text style={[styles.smallAddBtnText, { color: theme.dangerText }]}>
                Kas Keluar
              </Text>
            </Pressable>
          )}
        </View>

        {expenses.length === 0 ? (
          <View style={styles.emptyCardRow}>
            <Text style={[styles.emptyCardText, { color: theme.textMuted }]}>
              Belum ada pengeluaran kas kecil pada shift ini.
            </Text>
          </View>
        ) : (
          expenses.map((exp) => (
            <View
              key={exp.id}
              style={[styles.expenseItemRow, { backgroundColor: theme.bgSurface }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.expenseReason, { color: theme.textPrimary }]}>
                  {exp.reason}
                </Text>
                <Text style={[styles.expenseTime, { color: theme.textSecondary }]}>
                  {exp.time}
                </Text>
              </View>
              <Text style={[styles.expenseAmount, { color: theme.dangerText }]}>
                - {formatCurrency(exp.amount)}
              </Text>
            </View>
          ))
        )}
      </View>

      {/* AI Detektor Anomali & Anti-Fraud Shift */}
      <View
        style={[
          styles.cardSection,
          {
            backgroundColor: theme.bgCard,
            borderColor:
              aiAnomaly.level === 'RISIKO_TINGGI'
                ? theme.dangerBorder
                : aiAnomaly.level === 'PERLU_DICEK'
                ? theme.warningBorder
                : theme.accentBorder,
          },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <View style={styles.titleRow}>
            <Ionicons
              name="shield-checkmark-outline"
              size={15}
              color={
                aiAnomaly.level === 'RISIKO_TINGGI'
                  ? theme.dangerText
                  : aiAnomaly.level === 'PERLU_DICEK'
                  ? theme.warningText
                  : theme.accentText
              }
            />
            <Text style={[styles.cardSectionTitle, { color: theme.textPrimary }]}>
              AI Detektor Anomali Shift
            </Text>
          </View>
          <View
            style={[
              styles.aiRiskPill,
              {
                backgroundColor:
                  aiAnomaly.level === 'RISIKO_TINGGI'
                    ? theme.dangerSoft
                    : aiAnomaly.level === 'PERLU_DICEK'
                    ? theme.warningSoft
                    : theme.accentSoft,
              },
            ]}
          >
            <Text
              style={[
                styles.aiRiskText,
                {
                  color:
                    aiAnomaly.level === 'RISIKO_TINGGI'
                      ? theme.dangerText
                      : aiAnomaly.level === 'PERLU_DICEK'
                      ? theme.warningText
                      : theme.accentText,
                },
              ]}
            >
              {aiAnomaly.level.replace('_', ' ')} ({aiAnomaly.riskScore}/100)
            </Text>
          </View>
        </View>

        <Text style={[styles.aiShiftSummary, { color: theme.textPrimary }]}>
          {aiAnomaly.summary}
        </Text>

        {aiAnomaly.findings.map((f, idx) => (
          <Text key={idx} style={[styles.aiShiftFinding, { color: theme.textSecondary }]}>
            • {f}
          </Text>
        ))}
      </View>

      {/* Riwayat Shift & Z-Report */}
      <View
        style={[
          styles.cardSection,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <View style={styles.titleRow}>
            <Ionicons name="document-text-outline" size={15} color={theme.infoText} />
            <Text style={[styles.cardSectionTitle, { color: theme.textPrimary }]}>
              Riwayat Z-Report Shift ({shiftHistory.length})
            </Text>
          </View>
        </View>

        {shiftHistory.length === 0 ? (
          <View style={styles.emptyCardRow}>
            <Text style={[styles.emptyCardText, { color: theme.textMuted }]}>
              Riwayat laporan Z-Report setelah tutup shift akan tersimpan di sini.
            </Text>
          </View>
        ) : (
          shiftHistory.slice(0, 10).map((rep) => (
            <Pressable
              key={rep.reportId + rep.createdAt}
              onPress={() => {
                setViewingHistoryReport(rep);
                setIsZReportModalVisible(true);
              }}
              style={[styles.orderHistoryRow, { backgroundColor: theme.bgSurface }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.orderHistoryId, { color: theme.textPrimary }]}>
                  {rep.reportId} • {rep.cashier}
                </Text>
                <Text style={[styles.orderItemsSummary, { color: theme.textSecondary }]}>
                  {formatDate(new Date(rep.createdAt))} • {rep.startTime} - {rep.endTime}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text
                  style={[
                    styles.orderHistoryTotal,
                    {
                      color:
                        rep.variance === 0
                          ? theme.accentText
                          : rep.variance > 0
                          ? theme.infoText
                          : theme.dangerText,
                    },
                  ]}
                >
                  {rep.variance === 0
                    ? 'SEIMBANG'
                    : rep.variance > 0
                    ? `+${formatCurrency(rep.variance)}`
                    : formatCurrency(rep.variance)}
                </Text>
                <Text style={[styles.expenseTime, { color: theme.textMuted }]}>
                  Tap lihat Z-Report
                </Text>
              </View>
            </Pressable>
          ))
        )}
      </View>

      {/* Riwayat Transaksi */}
      <View
        style={[
          styles.cardSection,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <View style={styles.titleRow}>
            <Ionicons name="cart-outline" size={15} color={theme.accentText} />
            <Text style={[styles.cardSectionTitle, { color: theme.textPrimary }]}>
              Riwayat Transaksi ({completedOrders.length})
            </Text>
          </View>
        </View>

        {completedOrders.length === 0 ? (
          <View style={styles.emptyCardRow}>
            <Text style={[styles.emptyCardText, { color: theme.textMuted }]}>
              Belum ada transaksi tercatat.
            </Text>
          </View>
        ) : (
          completedOrders.slice(0, 15).map((ord) => (
            <View
              key={ord.id}
              style={[styles.orderHistoryRow, { backgroundColor: theme.bgSurface }]}
            >
              <View style={{ flex: 1 }}>
                <View style={styles.orderMetaRow}>
                  <Text style={[styles.orderHistoryId, { color: theme.textPrimary }]}>
                    {ord.orderCode || ord.id.slice(0, 8)}
                  </Text>
                  <View
                    style={[
                      styles.orderTableBadge,
                      { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
                    ]}
                  >
                    <Text style={[styles.orderTableText, { color: theme.textSecondary }]}>
                      {ord.table}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.orderMethodBadge,
                      {
                        backgroundColor:
                          ord.paymentMethod === 'cash' ? theme.accentSoft : theme.infoSoft,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.orderMethodText,
                        {
                          color:
                            ord.paymentMethod === 'cash' ? theme.accentText : theme.infoText,
                        },
                      ]}
                    >
                      {ord.paymentMethod === 'cash'
                        ? 'Tunai'
                        : ord.paymentMethod === 'debt'
                        ? 'Piutang'
                        : 'QRIS'}
                    </Text>
                  </View>
                </View>
                <Text
                  style={[styles.orderItemsSummary, { color: theme.textSecondary }]}
                  numberOfLines={1}
                >
                  {ord.items.map((it) => `${it.qty}x ${it.name}`).join(', ')}
                </Text>
              </View>
              <Text style={[styles.orderHistoryTotal, { color: theme.accentText }]}>
                {formatCurrency(ord.total)}
              </Text>
            </View>
          ))
        )}
      </View>

      {/* Audit Trail */}
      <View
        style={[
          styles.cardSection,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <View style={styles.titleRow}>
            <Ionicons name="shield-checkmark-outline" size={15} color={theme.infoText} />
            <Text style={[styles.cardSectionTitle, { color: theme.textPrimary }]}>
              Audit Trail Keamanan PIN ({auditLogs.length})
            </Text>
          </View>
        </View>

        {auditLogs.slice(0, 12).map((log) => (
          <View
            key={log.id}
            style={[styles.auditRow, { backgroundColor: theme.bgSurface }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.auditAction, { color: theme.textPrimary }]}>
                {log.action}
              </Text>
              <Text style={[styles.auditSub, { color: theme.textSecondary }]}>
                {log.time} • Pemohon: {log.user} • Otorisasi: {log.auth}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <View
        style={[
          styles.resetContainer,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <Pressable
          onPress={handleSyncCloud}
          disabled={isRefreshing}
          style={[
            styles.resetBtn,
            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
          ]}
        >
          <Ionicons
            name="cloud-download-outline"
            size={14}
            color={theme.accentText}
          />
          <Text style={[styles.resetBtnText, { color: theme.textPrimary }]}>
            {isRefreshing ? 'Menyinkronkan...' : 'Sinkronkan Data Supabase'}
          </Text>
        </Pressable>
      </View>

      <CashInModal
        visible={isCashInModalVisible}
        onClose={() => setIsCashInModalVisible(false)}
        onSaveCashIn={async (amount, reason) => {
          if (!store) return { success: false, message: 'Toko belum dimuat' };
          return await addCashIn(store.id, amount, reason, activeStaff?.fullName);
        }}
      />

      <ExpenseModal
        visible={isExpenseModalVisible}
        onClose={() => setIsExpenseModalVisible(false)}
        onSaveExpense={async (amount, reason) => {
          if (!store) return { success: false, message: 'Toko belum dimuat' };
          return await addCashExpense(store.id, amount, reason, activeStaff?.fullName);
        }}
      />

      <OpenShiftModal
        visible={isOpenShiftModalVisible}
        onClose={() => setIsOpenShiftModalVisible(false)}
        onOpenShift={async (cashier, initialCash) => {
          if (!store) return { success: false, message: 'Toko belum dimuat' };
          return await openShift(store.id, cashier, initialCash, activeStaff?.id);
        }}
      />

      <ZReportThermalModal
        visible={isZReportModalVisible}
        data={activeReport}
        readOnly={Boolean(viewingHistoryReport)}
        onFinishAndOpenNewShift={handleFinishZReport}
        onClose={() => {
          setIsZReportModalVisible(false);
          setViewingHistoryReport(null);
        }}
      />

      <PinAuthModal
        visible={isDrawerPinVisible}
        actionTitle={`Buka Laci Kasir Manual (Shift ${shift.shiftNumber})`}
        cashierName={activeStaff?.fullName || shift.cashier}
        onClose={() => setIsDrawerPinVisible(false)}
        onSuccess={() => {
          Alert.alert(
            'Laci Kasir Dibuka',
            'Otorisasi PIN disetujui. Laci kasir terbuka dan aktivitas telah dicatat pada Audit Trail.'
          );
        }}
      />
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
  header: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 13, fontWeight: '800' },
  subtitle: { fontSize: 10, marginTop: 2 },
  shiftBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  shiftBadgeText: { fontSize: 10, fontWeight: '800' },
  actionRow: { flexDirection: 'row', gap: 8 },
  drawerBtn: {
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  drawerBtnText: { fontSize: 11, fontWeight: '800' },
  closeShiftBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  closeShiftBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  openShiftBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  openShiftBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  cardSection: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardSectionTitle: { fontSize: 11, fontWeight: '800' },
  smallAddBtn: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  smallAddBtnText: { fontSize: 9, fontWeight: '700' },
  emptyCardRow: { paddingVertical: 8, alignItems: 'center' },
  emptyCardText: { fontSize: 10, fontStyle: 'italic' },
  expenseItemRow: {
    borderRadius: 8,
    padding: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  expenseReason: { fontSize: 10, fontWeight: '700' },
  expenseTime: { fontSize: 8, marginTop: 2 },
  expenseAmount: { fontSize: 11, fontWeight: '800', fontFamily: 'monospace' },
  orderHistoryRow: {
    borderRadius: 8,
    padding: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  orderMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  orderHistoryId: { fontSize: 10, fontWeight: '800' },
  orderTableBadge: {
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  orderTableText: { fontSize: 8, fontWeight: '700' },
  orderMethodBadge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 },
  orderMethodText: { fontSize: 8, fontWeight: '800' },
  orderItemsSummary: { fontSize: 9, marginTop: 2 },
  orderHistoryTotal: { fontSize: 11, fontWeight: '800', fontFamily: 'monospace' },
  auditRow: { borderRadius: 8, padding: 8 },
  auditAction: { fontSize: 10, fontWeight: '700' },
  auditSub: { fontSize: 8, marginTop: 2 },
  resetContainer: {
    padding: 10,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
  },
  resetBtn: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resetBtnText: { fontSize: 11, fontWeight: '700' },
  aiRiskPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  aiRiskText: { fontSize: 10, fontWeight: '800' },
  aiShiftSummary: { fontSize: 11, fontWeight: '700', lineHeight: 16 },
  aiShiftFinding: { fontSize: 11, lineHeight: 16 },
});
