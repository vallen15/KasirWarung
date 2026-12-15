import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DiningTable, OpenBill } from '../../types/pos.types';
import { formatCurrency, formatTime } from '../../utils/formatters';
import { useTheme } from '../../hooks/useTheme';

interface OpenBillsModalProps {
  visible: boolean;
  openBills: OpenBill[];
  tables: DiningTable[];
  onClose: () => void;
  onLoadBill: (billId: string) => void;
  onMoveTable: (billId: string, newTable: string) => Promise<void>;
  onRequestDeleteBill: (bill: OpenBill) => void;
}

export const OpenBillsModal: React.FC<OpenBillsModalProps> = ({
  visible,
  openBills,
  tables,
  onClose,
  onLoadBill,
  onMoveTable,
  onRequestDeleteBill,
}) => {
  const theme = useTheme();
  const [movingBillId, setMovingBillId] = useState<string | null>(null);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: theme.overlay }]}>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: theme.borderSubtle }]}>
            <View>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Open Bill / Pesanan Aktif ({openBills.length})
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Makan dulu bayar nanti • Tambah menu atau pindah meja
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setMovingBillId(null);
                onClose();
              }}
              hitSlop={8}
            >
              <Ionicons name="close" size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
            {openBills.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="receipt-outline" size={38} color={theme.textMuted} />
                <Text style={[styles.emptyTitle, { color: theme.textSecondary }]}>
                  Belum ada Open Bill aktif
                </Text>
                <Text style={[styles.emptySub, { color: theme.textMuted }]}>
                  Pilih menu di kasir lalu tekan "Simpan Bill (Bayar Nanti)" untuk membuka tagihan meja.
                </Text>
              </View>
            ) : (
              openBills.map((bill) => {
                const isMoving = movingBillId === bill.id;
                return (
                  <View
                    key={bill.id}
                    style={[
                      styles.billCard,
                      { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                    ]}
                  >
                    <View style={styles.billTop}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <View style={[styles.tableBadge, { backgroundColor: theme.accentSoft }]}>
                          <Text style={[styles.tableBadgeText, { color: theme.accentText }]}>
                            {bill.table}
                          </Text>
                        </View>
                        <Text style={[styles.codeText, { color: theme.textSecondary }]}>
                          {bill.orderCode}
                        </Text>
                      </View>
                      <Text style={[styles.totalText, { color: theme.accentText }]}>
                        {formatCurrency(bill.total)}
                      </Text>
                    </View>

                    <Text style={[styles.metaText, { color: theme.textMuted }]}>
                      {formatTime(new Date(bill.createdAt))} • {bill.items.length} item • Dapur: {bill.kdsStatus}
                    </Text>

                    <Text
                      style={[styles.itemsSummary, { color: theme.textPrimary }]}
                      numberOfLines={2}
                    >
                      {bill.items.map((it) => `${it.qty}x ${it.name}`).join(', ')}
                    </Text>

                    {isMoving ? (
                      <View style={styles.moveBox}>
                        <Text style={[styles.moveTitle, { color: theme.infoText }]}>
                          Pilih Meja Tujuan:
                        </Text>
                        <View style={styles.tableChipsWrap}>
                          {tables.map((t) => {
                            const occupiedByOther = openBills.some(
                              (ob) =>
                                ob.id !== bill.id &&
                                ob.table.split(' (')[0].trim().toLowerCase() ===
                                  t.name.trim().toLowerCase()
                            );
                            return (
                              <Pressable
                                key={t.id}
                                onPress={async () => {
                                  await onMoveTable(bill.id, t.name);
                                  setMovingBillId(null);
                                }}
                                style={[
                                  styles.tableChoice,
                                  {
                                    backgroundColor: occupiedByOther
                                      ? theme.warningSoft
                                      : theme.bgCard,
                                    borderColor: occupiedByOther
                                      ? theme.warningBorder
                                      : theme.infoBorder,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.tableChoiceText,
                                    {
                                      color: occupiedByOther
                                        ? theme.warningText
                                        : theme.textPrimary,
                                    },
                                  ]}
                                >
                                  {t.name}
                                  {occupiedByOther ? ' (Terisi)' : ''}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                        <Pressable onPress={() => setMovingBillId(null)}>
                          <Text style={[styles.cancelMove, { color: theme.textMuted }]}>
                            Batal pindah meja
                          </Text>
                        </Pressable>
                      </View>
                    ) : (
                      <View style={styles.btnRow}>
                        <Pressable
                          onPress={() => {
                            onLoadBill(bill.id);
                            onClose();
                          }}
                          style={[styles.loadBtn, { backgroundColor: theme.accent }]}
                        >
                          <Ionicons name="cart-outline" size={13} color="#ffffff" />
                          <Text style={styles.loadBtnText}>Buka / Bayar</Text>
                        </Pressable>

                        <Pressable
                          onPress={() => setMovingBillId(bill.id)}
                          style={[
                            styles.moveBtn,
                            { backgroundColor: theme.infoSoft, borderColor: theme.infoBorder },
                          ]}
                        >
                          <Ionicons name="swap-horizontal-outline" size={13} color={theme.infoText} />
                          <Text style={[styles.moveBtnText, { color: theme.infoText }]}>
                            Pindah Meja
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => onRequestDeleteBill(bill)}
                          style={[
                            styles.delBtn,
                            { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
                          ]}
                        >
                          <Ionicons name="trash-outline" size={13} color={theme.dangerText} />
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  card: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    paddingBottom: 10,
  },
  title: { fontSize: 14, fontWeight: '800' },
  subtitle: { fontSize: 10, marginTop: 2 },
  emptyBox: { alignItems: 'center', paddingVertical: 30, gap: 6 },
  emptyTitle: { fontSize: 12, fontWeight: '700' },
  emptySub: { fontSize: 10, textAlign: 'center' },
  billCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    gap: 6,
  },
  billTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tableBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tableBadgeText: { fontSize: 11, fontWeight: '800' },
  codeText: { fontSize: 10, fontFamily: 'monospace', fontWeight: '700' },
  totalText: { fontSize: 13, fontWeight: '900', fontFamily: 'monospace' },
  metaText: { fontSize: 9 },
  itemsSummary: { fontSize: 11, fontWeight: '600' },
  btnRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  loadBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 8,
  },
  loadBtnText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  moveBtn: {
    flex: 1,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 8,
  },
  moveBtnText: { fontSize: 10, fontWeight: '800' },
  delBtn: {
    width: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  moveBox: { gap: 6, marginTop: 4 },
  moveTitle: { fontSize: 10, fontWeight: '800' },
  tableChipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tableChoice: { borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  tableChoiceText: { fontSize: 10, fontWeight: '700' },
  cancelMove: { fontSize: 10, fontWeight: '700', textAlign: 'right' },
});
