import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ZReportData } from '../../types/shift.types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import {
  buildZReportText,
  printZReportThermal,
  shareTextOrWhatsApp,
} from '../../utils/printerService';
import { useTheme } from '../../hooks/useTheme';

interface ZReportThermalModalProps {
  visible: boolean;
  data: ZReportData | null;
  readOnly?: boolean;
  onFinishAndOpenNewShift: () => void;
  onClose: () => void;
}

export const ZReportThermalModal: React.FC<ZReportThermalModalProps> = ({
  visible,
  data,
  readOnly = false,
  onFinishAndOpenNewShift,
  onClose,
}) => {
  const theme = useTheme();
  if (!data) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: theme.overlay }]}>
        <View style={styles.card}>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <Text
                style={styles.brandTitle}
                accessibilityLabel="LAPORAN TUTUP SHIFT (Z-REPORT)"
              >
                LAPORAN TUTUP SHIFT (Z-REPORT)
              </Text>
              <Text style={styles.brandSub}>
                {(data.storeName || 'DEEPOS WARUNG & RESTO').toUpperCase()}
              </Text>
              <Text style={styles.brandAddress}>
                {data.storeAddress || 'Sistem Kasir & Rekonsiliasi Keuangan Terpadu'}
              </Text>
              <Text style={styles.divider}>
                ========================================
              </Text>
            </View>

            <View style={styles.metaSection}>
              <View style={styles.row}>
                <Text style={styles.label}>ID Laporan:</Text>
                <Text style={styles.value}>{data.reportId}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Petugas Kasir:</Text>
                <Text style={styles.value}>{data.cashier}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Supervisor/Owner:</Text>
                <Text style={styles.value}>{data.supervisor}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Tanggal:</Text>
                <Text style={styles.value}>
                  {data.createdAt ? formatDate(new Date(data.createdAt)) : formatDate()}
                </Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Waktu Shift:</Text>
                <Text style={styles.value}>
                  {data.startTime} - {data.endTime}
                </Text>
              </View>
              <Text style={styles.divider}>
                - - - - - - - - - - - - - - - - - - - -
              </Text>
            </View>

            <View style={styles.financialSection}>
              <View style={styles.row}>
                <Text style={styles.label}>Modal Awal Kas:</Text>
                <Text style={styles.value}>{formatCurrency(data.initialCash)}</Text>
              </View>
              {(data.cashInTotal ?? 0) > 0 && (
                <View style={styles.row}>
                  <Text style={styles.label}>Kas Masuk Tambahan:</Text>
                  <Text style={styles.value}>+ {formatCurrency(data.cashInTotal ?? 0)}</Text>
                </View>
              )}
              <View style={styles.row}>
                <Text style={styles.label}>Total Penjualan Tunai:</Text>
                <Text style={styles.value}>{formatCurrency(data.cashSales)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Total Penjualan QRIS:</Text>
                <Text style={styles.value}>{formatCurrency(data.qrisSales)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Kas Keluar Operasional:</Text>
                <Text style={styles.value}>
                  - {formatCurrency(data.cashExpenses)}
                </Text>
              </View>
              <Text style={styles.divider}>
                - - - - - - - - - - - - - - - - - - - -
              </Text>
              <View style={styles.row}>
                <Text style={[styles.label, styles.bold]}>
                  Kas Fisik Seharusnya:
                </Text>
                <Text style={[styles.value, styles.bold]}>
                  {formatCurrency(data.expectedCash)}
                </Text>
              </View>
              <View style={styles.row}>
                <Text style={[styles.label, styles.bold]}>
                  Kas Fisik Aktual (Laci):
                </Text>
                <Text style={[styles.value, styles.bold]}>
                  {formatCurrency(data.actualCash)}
                </Text>
              </View>
              <Text style={styles.divider}>
                ========================================
              </Text>

              <View style={styles.row}>
                <Text style={[styles.label, styles.bold]}>
                  SELISIH KAS (STATUS):
                </Text>
                <Text
                  style={[
                    styles.value,
                    styles.bold,
                    data.variance === 0 && styles.statusBalanced,
                    data.variance > 0 && styles.statusSurplus,
                    data.variance < 0 && styles.statusDeficit,
                  ]}
                >
                  {formatCurrency(data.variance)} (
                  {data.statusText.includes('SEIMBANG')
                    ? 'SEIMBANG'
                    : data.statusText.includes('LEBIH')
                    ? 'LEBIH'
                    : 'TEKOR'}
                  )
                </Text>
              </View>
            </View>

            <View style={styles.signSection}>
              <View style={styles.signBox}>
                <Text style={styles.signLabel}>Kasir Bertugas:</Text>
                <View style={styles.signLine} />
                <Text style={styles.signName}>({data.cashier})</Text>
              </View>

              <View style={styles.signBox}>
                <Text style={styles.signLabel}>Owner / Supervisor:</Text>
                <View style={styles.signLine} />
                <Text style={styles.signName}>({data.supervisor})</Text>
              </View>
            </View>

            <View style={styles.footerNotice}>
              <Ionicons name="checkmark-circle-outline" size={13} color="#047857" />
              <Text style={styles.footerNoticeText}>
                Laporan resmi tervalidasi dan tersimpan di Supabase Cloud.
              </Text>
            </View>
          </ScrollView>

          <View style={styles.shareRow}>
            <Pressable
              onPress={async () => {
                try {
                  await printZReportThermal(data);
                } catch (err: any) {
                  Alert.alert('Gagal Cetak', err?.message || 'Periksa printer perangkat.');
                }
              }}
              style={styles.printBtn}
            >
              <Ionicons name="print-outline" size={14} color="#047857" />
              <Text style={styles.printBtnText}>Cetak 58mm</Text>
            </Pressable>

            <Pressable
              onPress={() => shareTextOrWhatsApp(buildZReportText(data))}
              style={styles.waBtn}
            >
              <Ionicons name="logo-whatsapp" size={14} color="#0369a1" />
              <Text style={styles.waBtnText}>Kirim WA</Text>
            </Pressable>
          </View>

          <View style={styles.actionRow}>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Tutup</Text>
            </Pressable>
            {!readOnly && (
              <Pressable
                onPress={onFinishAndOpenNewShift}
                accessible={true}
                accessibilityLabel="Selesai & Buka Shift Baru"
                testID="btn-finish-zreport"
                style={[styles.finishBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={styles.finishBtnText}>Buka Shift Baru</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    maxHeight: 580,
  },
  scroll: {
    maxHeight: 470,
  },
  content: {
    paddingHorizontal: 4,
  },
  header: {
    alignItems: 'center',
    marginBottom: 4,
  },
  brandTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0f172a',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  brandSub: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  brandAddress: {
    fontSize: 8,
    color: '#64748b',
    marginTop: 2,
    textAlign: 'center',
  },
  divider: {
    fontSize: 9,
    color: '#cbd5e1',
    textAlign: 'center',
    marginVertical: 4,
  },
  metaSection: {
    gap: 2,
  },
  financialSection: {
    gap: 3,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 9,
    color: '#64748b',
  },
  value: {
    fontSize: 9,
    fontFamily: 'monospace',
    color: '#0f172a',
    fontWeight: '600',
  },
  bold: {
    fontWeight: '900',
    color: '#0f172a',
    fontSize: 10,
  },
  statusBalanced: {
    color: '#047857',
  },
  statusSurplus: {
    color: '#0369a1',
  },
  statusDeficit: {
    color: '#be123c',
  },
  signSection: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 18,
    marginBottom: 10,
  },
  signBox: {
    alignItems: 'center',
    width: 120,
  },
  signLabel: {
    fontSize: 8,
    color: '#64748b',
    marginBottom: 28,
  },
  signLine: {
    width: '100%',
    height: 1,
    backgroundColor: '#64748b',
    marginBottom: 4,
  },
  signName: {
    fontSize: 8,
    fontWeight: '700',
    color: '#0f172a',
  },
  footerNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginVertical: 6,
  },
  footerNoticeText: {
    fontSize: 8,
    color: '#047857',
    fontWeight: '600',
  },
  shareRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  printBtn: {
    flex: 1,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingVertical: 9,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  printBtnText: {
    color: '#047857',
    fontSize: 11,
    fontWeight: '800',
  },
  waBtn: {
    flex: 1,
    backgroundColor: '#e0f2fe',
    borderWidth: 1,
    borderColor: '#7dd3fc',
    paddingVertical: 9,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  waBtnText: {
    color: '#0369a1',
    fontSize: 11,
    fontWeight: '800',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  closeBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  closeBtnText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },
  finishBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  finishBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
});
