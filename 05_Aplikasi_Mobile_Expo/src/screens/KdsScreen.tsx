import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useKdsStore } from '../store/useKdsStore';
import { useAuthStore } from '../store/useAuthStore';
import { useInventoryStore } from '../store/useInventoryStore';
import { KdsticketCard } from '../components/kds/KdsticketCard';
import { PinAuthModal } from '../components/security/PinAuthModal';
import { KdsStatus, KdsOrder, KitchenStation } from '../types/kds.types';
import { useTheme } from '../hooks/useTheme';
import { formatTime } from '../utils/formatters';
import { printKitchenChecker } from '../utils/printerService';

export const KdsScreen: React.FC = () => {
  const theme = useTheme();
  const store = useAuthStore((s) => s.store);
  const activeStaff = useAuthStore((s) => s.activeStaff);
  const restoreStockInSupabase = useInventoryStore((s) => s.restoreStockInSupabase);
  const {
    orders,
    completedHistory,
    filterStatus,
    stationFilter,
    setFilterStatus,
    setStationFilter,
    advanceOrderStatus,
    recallOrder,
    cancelOrder,
  } = useKdsStore();

  const [viewMode, setViewMode] = useState<'active' | 'history'>('active');
  const [checkerOrder, setCheckerOrder] = useState<KdsOrder | null>(null);
  const [pendingCancelOrder, setPendingCancelOrder] = useState<KdsOrder | null>(null);

  const stationMatchedOrders =
    stationFilter === 'all'
      ? orders
      : orders.filter((o) =>
          o.items.some((it) => (it.station || 'kitchen') === stationFilter)
        );

  const totalCount = stationMatchedOrders.length;
  const waitingCount = stationMatchedOrders.filter((o: KdsOrder) => o.status === 'waiting').length;
  const cookingCount = stationMatchedOrders.filter((o: KdsOrder) => o.status === 'cooking').length;
  const readyCount = stationMatchedOrders.filter((o: KdsOrder) => o.status === 'ready').length;

  const filteredOrders =
    filterStatus === 'all'
      ? stationMatchedOrders
      : stationMatchedOrders.filter((o: KdsOrder) => o.status === filterStatus);

  const filters: { id: KdsStatus | 'all'; label: string; count: number }[] = [
    { id: 'all', label: 'Semua', count: totalCount },
    { id: 'waiting', label: 'Menunggu', count: waitingCount },
    { id: 'cooking', label: 'Dimasak', count: cookingCount },
    { id: 'ready', label: 'Siap Saji', count: readyCount },
  ];

  const stations: { id: KitchenStation; label: string; icon: any }[] = [
    { id: 'all', label: 'Semua Stasiun', icon: 'apps-outline' },
    { id: 'kitchen', label: 'Dapur Makanan', icon: 'flame-outline' },
    { id: 'bar', label: 'Bar Minuman', icon: 'cafe-outline' },
  ];

  const handleAdvance = async (orderId: string) => {
    const res = await advanceOrderStatus(orderId, store?.id);
    if (!res.success && res.message) {
      Alert.alert('Gagal Memperbarui Status', res.message);
    }
  };

  const handleRecall = async (orderId: string) => {
    const res = await recallOrder(orderId, store?.id);
    if (res.success) {
      setViewMode('active');
      Alert.alert('Tiket Dikembalikan', 'Pesanan berhasil dikembalikan ke antrean dapur (Siap Saji).');
    } else if (res.message) {
      Alert.alert('Gagal Recall', res.message);
    }
  };

  const handleConfirmCancelOrder = async () => {
    if (!pendingCancelOrder) return;
    const target = pendingCancelOrder;
    setPendingCancelOrder(null);

    const res = await cancelOrder({
      orderId: target.id,
      storeId: store?.id,
      cancelledBy: activeStaff?.fullName || 'Dapur',
      reason:
        target.status === 'waiting'
          ? 'Dibatalkan di Dapur sebelum dimasak (stok dikembalikan)'
          : 'Dibatalkan di Dapur saat proses memasak',
    });

    if (res.success) {
      // Kembalikan stok bahan baku ke gudang jika pesanan belum mulai dimasak (waiting)
      if (store?.id && target.status === 'waiting') {
        await restoreStockInSupabase(store.id, target.items, target.orderCode || target.id);
      }
      Alert.alert(
        'Pesanan Dibatalkan',
        target.status === 'waiting'
          ? `Tiket ${target.orderCode || target.id} (${target.table}) dibatalkan & stok bahan baku dikembalikan ke gudang.`
          : `Tiket ${target.orderCode || target.id} (${target.table}) dibatalkan & tercatat di Audit Log.`
      );
    } else {
      Alert.alert('Gagal Membatalkan', res.message || 'Coba lagi.');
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
        <View style={styles.headerLeft}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
            ]}
          >
            <Ionicons name="restaurant-outline" size={18} color={theme.accentText} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.titleRow}>
              <Text
                style={[styles.title, { color: theme.textPrimary }]}
                accessibilityLabel="Antrean Pesanan Dapur Aktif"
              >
                Antrean Pesanan Dapur
              </Text>
              <View
                style={[
                  styles.liveBadge,
                  { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                ]}
              >
                <View style={[styles.liveDot, { backgroundColor: theme.accent }]} />
                <Text style={[styles.liveText, { color: theme.accentText }]}>FIFO LIVE</Text>
              </View>
            </View>
            <Text style={[styles.subtitle, { color: theme.warningText }]}>
              Multi-Dapur KDS • {waitingCount + cookingCount} Sedang Diproses • {readyCount} Siap Saji
            </Text>
          </View>
        </View>

        {/* Tab Aktif vs Riwayat (Recall) */}
        <View style={[styles.modeSwitchRow, { backgroundColor: theme.bgSurface }]}>
          <Pressable
            onPress={() => setViewMode('active')}
            style={[
              styles.modeBtn,
              viewMode === 'active' && { backgroundColor: theme.accent },
            ]}
          >
            <Text
              style={[
                styles.modeBtnText,
                { color: viewMode === 'active' ? '#ffffff' : theme.textSecondary },
              ]}
            >
              Antrean Aktif ({orders.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setViewMode('history')}
            style={[
              styles.modeBtn,
              viewMode === 'history' && { backgroundColor: theme.info },
            ]}
          >
            <Text
              style={[
                styles.modeBtnText,
                { color: viewMode === 'history' ? '#ffffff' : theme.textSecondary },
              ]}
            >
              Riwayat / Recall ({completedHistory.length})
            </Text>
          </Pressable>
        </View>
      </View>

      {viewMode === 'active' ? (
        <>
          {/* Filter Multi-Dapur (Semua / Dapur Makanan / Bar Minuman) */}
          <View style={styles.stationRow}>
            {stations.map((st) => {
              const active = stationFilter === st.id;
              return (
                <Pressable
                  key={st.id}
                  onPress={() => setStationFilter(st.id)}
                  style={[
                    styles.stationBtn,
                    {
                      backgroundColor: active ? theme.accentSoft : theme.bgCard,
                      borderColor: active ? theme.accent : theme.borderSubtle,
                    },
                  ]}
                >
                  <Ionicons
                    name={st.icon}
                    size={13}
                    color={active ? theme.accentText : theme.textSecondary}
                  />
                  <Text
                    style={[
                      styles.stationBtnText,
                      { color: active ? theme.accentText : theme.textSecondary },
                    ]}
                  >
                    {st.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.filterRow}>
            {filters.map((f) => {
              const isActive = filterStatus === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setFilterStatus(f.id)}
                  style={[
                    styles.filterBtn,
                    {
                      backgroundColor: isActive ? theme.warning : theme.bgCard,
                      borderColor: isActive ? theme.warning : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterBtnText,
                      { color: isActive ? '#ffffff' : theme.textSecondary },
                    ]}
                  >
                    {f.label} ({f.count})
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.ticketsContainer}>
            {filteredOrders.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
                ]}
              >
                <Ionicons
                  name="checkmark-done-circle-outline"
                  size={42}
                  color={theme.accent}
                />
                <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
                  Tidak ada tiket pesanan aktif pada filter ini
                </Text>
                <Text style={[styles.emptySubtitle, { color: theme.textMuted }]}>
                  Pesanan baru dari kasir otomatis muncul di stasiun dapur yang sesuai secara FIFO.
                </Text>
              </View>
            ) : (
              filteredOrders.map((order: KdsOrder) => (
                <KdsticketCard
                  key={order.id}
                  order={order}
                  stationFilter={stationFilter}
                  onAdvanceStatus={handleAdvance}
                  onCancelOrder={setPendingCancelOrder}
                  onPreviewChecker={setCheckerOrder}
                />
              ))
            )}
          </View>
        </>
      ) : (
        <View style={styles.ticketsContainer}>
          {completedHistory.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
              ]}
            >
              <Ionicons name="time-outline" size={40} color={theme.textMuted} />
              <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
                Belum ada riwayat pesanan selesai
              </Text>
              <Text style={[styles.emptySubtitle, { color: theme.textMuted }]}>
                Tiket yang sudah disajikan akan muncul di sini dan dapat di-Recall jika salah tekan.
              </Text>
            </View>
          ) : (
            completedHistory.map((ord) => (
              <View
                key={ord.id}
                style={[
                  styles.historyCard,
                  { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
                ]}
              >
                <View style={styles.historyHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.historyTable, { color: theme.textPrimary }]}>
                      {ord.table}
                    </Text>
                    <Text style={[styles.historyCode, { color: theme.textSecondary }]}>
                      {ord.orderCode || ord.id}
                    </Text>
                    {ord.isCancelled && (
                      <View
                        style={[
                          styles.cancelledPill,
                          {
                            backgroundColor: theme.dangerSoft,
                            borderColor: theme.dangerBorder,
                          },
                        ]}
                      >
                        <Text style={[styles.cancelledPillText, { color: theme.dangerText }]}>
                          DIBATALKAN
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.historyTime, { color: theme.textMuted }]}>
                    {ord.isCancelled ? 'Batal' : 'Selesai'}{' '}
                    {ord.completedAt ? formatTime(new Date(ord.completedAt)) : ''}
                  </Text>
                </View>

                <View style={{ gap: 2 }}>
                  {ord.items.map((it, i) => (
                    <Text key={i} style={[styles.historyItemText, { color: theme.textSecondary }]}>
                      {it.qty}x {it.name} {it.notes ? `(${it.notes})` : ''}
                    </Text>
                  ))}
                </View>

                {!ord.isCancelled && (
                  <Pressable
                    onPress={() => handleRecall(ord.id)}
                    style={[
                      styles.recallBtn,
                      { backgroundColor: theme.infoSoft, borderColor: theme.infoBorder },
                    ]}
                  >
                    <Ionicons name="return-up-back-outline" size={14} color={theme.infoText} />
                    <Text style={[styles.recallText, { color: theme.infoText }]}>
                      Recall ke Antrean Aktif
                    </Text>
                  </Pressable>
                )}
              </View>
            ))
          )}
        </View>
      )}

      {/* Modal Preview Tiket Dapur (Kitchen Checker) */}
      <Modal
        visible={Boolean(checkerOrder)}
        transparent
        animationType="fade"
        onRequestClose={() => setCheckerOrder(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={styles.checkerPaper}>
            <Text style={styles.checkerBrand}>TIKET DAPUR (KITCHEN CHECKER)</Text>
            <Text style={styles.checkerSub}>
              {(store?.name || 'DEEPOS WARUNG & RESTO').toUpperCase()}
            </Text>
            <Text style={styles.checkerDivider}>================================</Text>
            {checkerOrder && (
              <>
                <Text style={styles.checkerMeta}>
                  Meja : {checkerOrder.table}   |   {checkerOrder.orderCode || checkerOrder.id}
                </Text>
                <Text style={styles.checkerMeta}>
                  Masuk: {formatTime(new Date(checkerOrder.createdAt))}
                </Text>
                <Text style={styles.checkerDivider}>- - - - - - - - - - - - - - - - -</Text>
                {checkerOrder.items.map((it, idx) => (
                  <View key={idx} style={{ marginBottom: 6 }}>
                    <Text style={styles.checkerItem}>
                      [ ] {it.qty}x {it.name} ({it.station === 'bar' ? 'BAR' : 'DAPUR'})
                    </Text>
                    {it.notes ? (
                      <Text style={styles.checkerNotes}>    * {it.notes}</Text>
                    ) : null}
                  </View>
                ))}
                <Text style={styles.checkerDivider}>================================</Text>
              </>
            )}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Pressable
                onPress={async () => {
                  if (!checkerOrder) return;
                  try {
                    await printKitchenChecker(checkerOrder, store);
                  } catch (err: any) {
                    Alert.alert('Gagal Cetak', err?.message || 'Coba lagi');
                  }
                }}
                style={[styles.checkerPrintBtn, { borderColor: theme.accent }]}
              >
                <Ionicons name="print-outline" size={14} color="#047857" />
                <Text style={styles.checkerPrintText}>Cetak 58mm</Text>
              </Pressable>
              <Pressable
                onPress={() => setCheckerOrder(null)}
                style={[styles.checkerCloseBtn, { backgroundColor: theme.accent, flex: 1, marginTop: 0 }]}
              >
                <Text style={styles.checkerCloseText}>Tutup</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      {/* Modal Otorisasi PIN Owner untuk Batalkan Pesanan Dapur */}
      <PinAuthModal
        visible={Boolean(pendingCancelOrder)}
        actionTitle={
          pendingCancelOrder
            ? `Batalkan Pesanan Dapur ${pendingCancelOrder.orderCode || pendingCancelOrder.id} (${pendingCancelOrder.table})`
            : 'Batalkan Pesanan Dapur'
        }
        cashierName={activeStaff?.fullName || 'Dapur'}
        onClose={() => setPendingCancelOrder(null)}
        onSuccess={handleConfirmCancelOrder}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    padding: 14,
    gap: 10,
    paddingBottom: 40,
    maxWidth: 800,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 14, fontWeight: '800' },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  liveText: { fontSize: 8, fontWeight: '900' },
  subtitle: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  modeSwitchRow: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  modeBtnText: { fontSize: 10, fontWeight: '800' },
  stationRow: { flexDirection: 'row', gap: 6 },
  stationBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  stationBtnText: { fontSize: 10, fontWeight: '700' },
  filterRow: { flexDirection: 'row', gap: 6 },
  filterBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnText: { fontSize: 10, fontWeight: '700' },
  ticketsContainer: { marginTop: 2 },
  emptyBox: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 36,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  emptySubtitle: { fontSize: 10, textAlign: 'center' },
  historyCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    gap: 8,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyTable: { fontSize: 12, fontWeight: '800' },
  historyCode: { fontSize: 10, fontFamily: 'monospace', fontWeight: '700' },
  historyTime: { fontSize: 9 },
  historyItemText: { fontSize: 11 },
  recallBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  recallText: { fontSize: 11, fontWeight: '800' },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  checkerPaper: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    gap: 4,
  },
  checkerBrand: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
    textAlign: 'center',
    fontFamily: 'monospace',
  },
  checkerSub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center',
    fontFamily: 'monospace',
  },
  checkerDivider: {
    fontSize: 10,
    color: '#94a3b8',
    textAlign: 'center',
    fontFamily: 'monospace',
    marginVertical: 4,
  },
  checkerMeta: { fontSize: 10, color: '#0f172a', fontFamily: 'monospace', fontWeight: '700' },
  checkerItem: { fontSize: 11, color: '#0f172a', fontFamily: 'monospace', fontWeight: '800' },
  checkerNotes: { fontSize: 10, color: '#b45309', fontFamily: 'monospace', fontWeight: '700' },
  checkerPrintBtn: {
    flex: 1,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    paddingVertical: 10,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  checkerPrintText: { color: '#047857', fontSize: 12, fontWeight: '800' },
  checkerCloseBtn: {
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  checkerCloseText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  cancelledPill: {
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
  },
  cancelledPillText: {
    fontSize: 8,
    fontWeight: '900',
  },
});
