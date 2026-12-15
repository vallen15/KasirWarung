import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CartItem, PaymentMethod } from '../../types/pos.types';
import {
  formatCurrency,
  formatDate,
  formatTime,
  getSmartCashSuggestions,
} from '../../utils/formatters';
import { showAlert } from '../../utils/dialog';
import { calculateCartTotals } from '../../utils/hppEngine';
import {
  buildReceiptText,
  PrintableReceipt,
  printThermalReceipt,
  shareTextOrWhatsApp,
} from '../../utils/printerService';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/useAuthStore';

interface PaymentModalProps {
  visible: boolean;
  cart: CartItem[];
  discountAmount?: number;
  currentTable: string;
  cashierName: string;
  onClose: () => void;
  onConfirmPayment: (params: {
    paymentMethod: PaymentMethod;
    amountPaid: number;
    change: number;
    customerName?: string;
    customerPhone?: string;
  }) => Promise<string | null>;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  visible,
  cart,
  discountAmount = 0,
  currentTable,
  cashierName,
  onClose,
  onConfirmPayment,
}) => {
  const theme = useTheme();
  const store = useAuthStore((s) => s.store);
  const taxRate = store?.taxRate ?? 10;

  const { subtotal, discount, tax, total } = calculateCartTotals(cart, taxRate, discountAmount);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [cashGivenText, setCashGivenText] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [isReceiptVisible, setIsReceiptVisible] = useState<boolean>(false);
  const [receiptSnapshot, setReceiptSnapshot] = useState<PrintableReceipt | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setCashGivenText(total > 0 ? total.toString() : '');
      setIsReceiptVisible(false);
      setReceiptSnapshot(null);
      setMethod('cash');
      setCustomerName('');
      setCustomerPhone('');
      setIsSubmitting(false);
    }
  }, [visible, total]);

  const cashGiven = parseFloat(cashGivenText) || 0;
  const smartSuggestions = getSmartCashSuggestions(total);
  const change = Math.max(0, cashGiven - total);
  const isCashInsufficient = method === 'cash' && cashGiven < total;
  const isDebtMissingCustomer = method === 'debt' && !customerName.trim();
  const isSubmitDisabled = isCashInsufficient || isDebtMissingCustomer || isSubmitting;

  const handleProcessPayment = async () => {
    if (isSubmitDisabled) return;
    setIsSubmitting(true);

    const amountPaid = method === 'cash' ? cashGiven : method === 'debt' ? 0 : total;
    const finalChange = method === 'cash' ? change : 0;

    const snapshot: PrintableReceipt = {
      orderId: '',
      table: currentTable,
      cashier: cashierName,
      customerName: customerName.trim() || undefined,
      items: cart.map((it) => ({ ...it })),
      subtotal,
      discount,
      tax,
      taxRate,
      total,
      method,
      amountPaid,
      change: finalChange,
      time: formatTime(),
      date: formatDate(),
    };

    const orderId = await onConfirmPayment({
      paymentMethod: method,
      amountPaid,
      change: finalChange,
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
    });

    setIsSubmitting(false);
    if (!orderId) return;

    snapshot.orderId = orderId;
    setReceiptSnapshot(snapshot);
    setIsReceiptVisible(true);
  };

  const handlePrint = async () => {
    if (!receiptSnapshot) return;
    try {
      await printThermalReceipt(receiptSnapshot, store);
    } catch (err: any) {
      showAlert('Gagal Mencetak', err?.message || 'Periksa layanan cetak perangkat.');
    }
  };

  const handleShareWhatsApp = async () => {
    if (!receiptSnapshot) return;
    const text = buildReceiptText(receiptSnapshot, store);
    await shareTextOrWhatsApp(text, customerPhone);
  };

  const handleCloseAll = () => {
    setIsReceiptVisible(false);
    setReceiptSnapshot(null);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleCloseAll}>
      <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
        <View
          style={[
            styles.modalContainer,
            { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
          ]}
        >
          {!isReceiptVisible ? (
            <ScrollView
              style={{ maxHeight: 580 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.contentBox}>
                <View style={[styles.header, { borderBottomColor: theme.borderSubtle }]}>
                  <Text
                    style={[styles.headerTitle, { color: theme.textPrimary }]}
                    accessibilityLabel="Pembayaran Pesanan"
                  >
                    Pembayaran Pesanan
                  </Text>
                  <Pressable onPress={onClose} hitSlop={8}>
                    <Ionicons name="close" size={20} color={theme.textSecondary} />
                  </Pressable>
                </View>

                <View
                  style={[
                    styles.billCard,
                    { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                  ]}
                >
                  <Text style={[styles.billLabel, { color: theme.accentText }]}>
                    Total Tagihan ({currentTable})
                  </Text>
                  <Text style={[styles.billAmount, { color: theme.textPrimary }]}>
                    {formatCurrency(total)}
                  </Text>
                  {discount > 0 && (
                    <Text style={[styles.discInfo, { color: theme.warningText }]}>
                      Sudah termasuk Diskon -{formatCurrency(discount)}
                    </Text>
                  )}
                </View>

                {/* 3 Metode Bayar: Tunai, QRIS, Piutang/Kasbon */}
                <View style={styles.methodToggle}>
                  <Pressable
                    onPress={() => setMethod('cash')}
                    accessible={true}
                    accessibilityLabel="Uang Tunai"
                    style={[
                      styles.methodBtn,
                      {
                        backgroundColor: method === 'cash' ? theme.accent : theme.bgSurface,
                        borderColor: method === 'cash' ? theme.accent : theme.borderSubtle,
                      },
                    ]}
                  >
                    <Ionicons
                      name="cash-outline"
                      size={15}
                      color={method === 'cash' ? '#ffffff' : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.methodText,
                        { color: method === 'cash' ? '#ffffff' : theme.textSecondary },
                      ]}
                    >
                      Tunai
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setMethod('qris')}
                    accessible={true}
                    accessibilityLabel="QRIS Statis"
                    style={[
                      styles.methodBtn,
                      {
                        backgroundColor: method === 'qris' ? theme.accent : theme.bgSurface,
                        borderColor: method === 'qris' ? theme.accent : theme.borderSubtle,
                      },
                    ]}
                  >
                    <Ionicons
                      name="qr-code-outline"
                      size={15}
                      color={method === 'qris' ? '#ffffff' : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.methodText,
                        { color: method === 'qris' ? '#ffffff' : theme.textSecondary },
                      ]}
                    >
                      QRIS
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setMethod('debt')}
                    accessible={true}
                    accessibilityLabel="Piutang Kasbon"
                    style={[
                      styles.methodBtn,
                      {
                        backgroundColor: method === 'debt' ? theme.warning : theme.bgSurface,
                        borderColor: method === 'debt' ? theme.warning : theme.borderSubtle,
                      },
                    ]}
                  >
                    <Ionicons
                      name="person-add-outline"
                      size={15}
                      color={method === 'debt' ? '#ffffff' : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.methodText,
                        { color: method === 'debt' ? '#ffffff' : theme.textSecondary },
                      ]}
                    >
                      Piutang
                    </Text>
                  </Pressable>
                </View>

                {/* Data Pelanggan & WhatsApp */}
                <View style={styles.customerRow}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                      Nama Pelanggan {method === 'debt' ? '(Wajib)' : '(Opsional)'}:
                    </Text>
                    <TextInput
                      style={[
                        styles.smallInput,
                        {
                          backgroundColor: theme.bgInput,
                          borderColor:
                            isDebtMissingCustomer ? theme.danger : theme.borderMedium,
                          color: theme.textPrimary,
                        },
                      ]}
                      value={customerName}
                      onChangeText={setCustomerName}
                      placeholder="Contoh: Pak Budi"
                      placeholderTextColor={theme.textMuted}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                      No. WhatsApp (Struk):
                    </Text>
                    <TextInput
                      style={[
                        styles.smallInput,
                        {
                          backgroundColor: theme.bgInput,
                          borderColor: theme.borderMedium,
                          color: theme.textPrimary,
                        },
                      ]}
                      keyboardType="phone-pad"
                      value={customerPhone}
                      onChangeText={setCustomerPhone}
                      placeholder="0812xxxx"
                      placeholderTextColor={theme.textMuted}
                    />
                  </View>
                </View>

                {method === 'cash' ? (
                  <View style={styles.cashSection}>
                    <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                      Uang Tunai Diterima:
                    </Text>
                    <TextInput
                      style={[
                        styles.cashInput,
                        {
                          backgroundColor: theme.bgInput,
                          borderColor: theme.borderMedium,
                          color: theme.textPrimary,
                        },
                      ]}
                      keyboardType="numeric"
                      value={cashGivenText}
                      onChangeText={setCashGivenText}
                      placeholder="Masukkan nominal uang"
                      placeholderTextColor={theme.textMuted}
                    />

                    <View style={styles.quickCashRow}>
                      <Pressable
                        style={[
                          styles.quickBtn,
                          {
                            backgroundColor: theme.accentSoft,
                            borderColor: theme.accentBorder,
                          },
                        ]}
                        onPress={() => setCashGivenText(total.toString())}
                      >
                        <Text style={[styles.quickBtnText, { color: theme.accentText }]}>
                          Uang Pas
                        </Text>
                      </Pressable>
                      {smartSuggestions.slice(0, 3).map((amt) => (
                        <Pressable
                          key={amt}
                          style={[
                            styles.quickBtn,
                            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                          ]}
                          onPress={() => setCashGivenText(amt.toString())}
                        >
                          <Text style={[styles.quickBtnText, { color: theme.textPrimary }]}>
                            {amt >= 1000 ? `${Math.round(amt / 1000)}rb` : formatCurrency(amt)}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <View style={styles.quickCashRow}>
                      {[
                        { label: '+10rb', add: 10000 },
                        { label: '+20rb', add: 20000 },
                        { label: '+50rb', add: 50000 },
                        { label: '+100rb', add: 100000 },
                      ].map((d) => (
                        <Pressable
                          key={d.label}
                          style={[
                            styles.quickBtn,
                            { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
                          ]}
                          onPress={() => setCashGivenText((cashGiven + d.add).toString())}
                        >
                          <Text style={[styles.quickBtnText, { color: theme.infoText }]}>
                            {d.label}
                          </Text>
                        </Pressable>
                      ))}
                      <Pressable
                        style={[
                          styles.quickBtn,
                          { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
                        ]}
                        onPress={() => setCashGivenText('0')}
                      >
                        <Text style={[styles.quickBtnText, { color: theme.dangerText }]}>
                          Reset
                        </Text>
                      </Pressable>
                    </View>

                    <View
                      style={[
                        styles.changeCard,
                        { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                      ]}
                    >
                      <Text style={[styles.changeLabel, { color: theme.textSecondary }]}>
                        Uang Kembalian:
                      </Text>
                      <Text
                        style={[
                          styles.changeAmount,
                          { color: isCashInsufficient ? theme.dangerText : theme.infoText },
                        ]}
                      >
                        {isCashInsufficient
                          ? `Kurang (-${formatCurrency(total - cashGiven)})`
                          : `${formatCurrency(change)}`}
                      </Text>
                    </View>
                  </View>
                ) : method === 'qris' ? (
                  <View
                    style={[
                      styles.qrisSection,
                      { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                    ]}
                  >
                    <View style={styles.qrisBox}>
                      <Ionicons name="qr-code" size={82} color="#0f172a" />
                      <Text style={styles.qrisBadge}>
                        NMID: {store?.qrisNmid || 'ID1020304050'}
                      </Text>
                    </View>
                    <Text style={[styles.qrisNoticeTitle, { color: theme.textPrimary }]}>
                      QRIS {store?.name || 'DeePOS Warung & Resto'}
                    </Text>
                    <Text style={[styles.qrisNoticeSubtitle, { color: theme.textSecondary }]}>
                      Scan QRIS via GoPay, OVO, DANA, ShopeePay, atau Mobile Banking.
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.debtBox,
                      { backgroundColor: theme.warningSoft, borderColor: theme.warningBorder },
                    ]}
                  >
                    <Ionicons name="alert-circle-outline" size={18} color={theme.warningText} />
                    <Text style={[styles.debtNoticeText, { color: theme.warningText }]}>
                      Transaksi akan dicatat ke Supabase sebagai Piutang / Kasbon atas nama pelanggan. Pelunasan dapat dilakukan di tab Laporan.
                    </Text>
                  </View>
                )}

                <Pressable
                  disabled={isSubmitDisabled}
                  onPress={handleProcessPayment}
                  accessible={true}
                  accessibilityLabel="Selesaikan Transaksi & Kirim ke Dapur"
                  testID="btn-confirm-payment"
                  style={({ pressed }) => [
                    styles.submitBtn,
                    {
                      backgroundColor:
                        method === 'debt'
                          ? theme.warning
                          : pressed && !isSubmitDisabled
                          ? theme.accentDark
                          : theme.accent,
                      opacity: isSubmitDisabled ? 0.5 : 1,
                    },
                  ]}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text style={styles.submitBtnText}>
                      {method === 'debt'
                        ? 'Catat Piutang & Kirim ke Dapur'
                        : 'Selesaikan Transaksi & Kirim ke Dapur'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          ) : (
            <View style={styles.receiptContainer}>
              <ScrollView
                style={styles.receiptScroll}
                contentContainerStyle={styles.receiptContent}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.receiptHeader}>
                  <Text style={styles.receiptBrand}>
                    {(store?.name || 'DEEPOS WARUNG & RESTO').toUpperCase()}
                  </Text>
                  <Text style={styles.receiptSubtitle}>
                    {store?.tagline || 'Sistem Kasir & Restoran Modern'}
                  </Text>
                  {store?.address ? (
                    <Text style={styles.receiptSubtitle}>{store.address}</Text>
                  ) : null}
                  <Text style={styles.receiptDivider}>
                    - - - - - - - - - - - - - - - - - - - - - -
                  </Text>
                </View>

                <View style={styles.receiptMeta}>
                  <Text style={styles.receiptMetaText}>
                    Order: {receiptSnapshot?.orderId}
                  </Text>
                  <Text style={styles.receiptMetaText}>
                    Meja: {receiptSnapshot?.table || currentTable}
                  </Text>
                  <Text style={styles.receiptMetaText}>
                    Kasir: {receiptSnapshot?.cashier || cashierName}
                  </Text>
                  {receiptSnapshot?.customerName ? (
                    <Text style={styles.receiptMetaText}>
                      Pelanggan: {receiptSnapshot.customerName}
                    </Text>
                  ) : null}
                  <Text style={styles.receiptMetaText}>
                    Waktu: {receiptSnapshot?.date} {receiptSnapshot?.time}
                  </Text>
                  <Text style={styles.receiptMetaText}>
                    Metode:{' '}
                    {receiptSnapshot?.method === 'cash'
                      ? 'Tunai (Cash)'
                      : receiptSnapshot?.method === 'debt'
                      ? 'Piutang / Kasbon'
                      : 'QRIS'}
                  </Text>
                  <Text style={styles.receiptDivider}>
                    - - - - - - - - - - - - - - - - - - - - - -
                  </Text>
                </View>

                <View style={styles.receiptItems}>
                  {(receiptSnapshot?.items || cart).map((it) => (
                    <View key={it.id} style={styles.receiptItemRow}>
                      <Text style={styles.receiptItemName}>
                        {it.qty}x {it.name}
                      </Text>
                      <Text style={styles.receiptItemPrice}>
                        {formatCurrency(it.price * it.qty)}
                      </Text>
                    </View>
                  ))}
                  <Text style={styles.receiptDivider}>
                    - - - - - - - - - - - - - - - - - - - - - -
                  </Text>
                </View>

                <View style={styles.receiptTotals}>
                  <View style={styles.receiptTotalRow}>
                    <Text style={styles.receiptTotalLabel}>Subtotal:</Text>
                    <Text style={styles.receiptTotalVal}>
                      {formatCurrency(receiptSnapshot ? receiptSnapshot.subtotal : subtotal)}
                    </Text>
                  </View>
                  {(receiptSnapshot?.discount ?? 0) > 0 && (
                    <View style={styles.receiptTotalRow}>
                      <Text style={styles.receiptTotalLabel}>Diskon:</Text>
                      <Text style={styles.receiptTotalVal}>
                        -{formatCurrency(receiptSnapshot?.discount ?? 0)}
                      </Text>
                    </View>
                  )}
                  <View style={styles.receiptTotalRow}>
                    <Text style={styles.receiptTotalLabel}>Pajak ({taxRate}%):</Text>
                    <Text style={styles.receiptTotalVal}>
                      {formatCurrency(receiptSnapshot ? receiptSnapshot.tax : tax)}
                    </Text>
                  </View>
                  <View style={styles.receiptTotalRow}>
                    <Text style={[styles.receiptTotalLabel, styles.bold]}>TOTAL BAYAR:</Text>
                    <Text style={[styles.receiptTotalVal, styles.bold]}>
                      {formatCurrency(receiptSnapshot ? receiptSnapshot.total : total)}
                    </Text>
                  </View>

                  {receiptSnapshot?.method === 'cash' && (
                    <>
                      <View style={styles.receiptTotalRow}>
                        <Text style={styles.receiptTotalLabel}>Bayar Tunai:</Text>
                        <Text style={styles.receiptTotalVal}>
                          {formatCurrency(receiptSnapshot.amountPaid)}
                        </Text>
                      </View>
                      <View style={styles.receiptTotalRow}>
                        <Text style={styles.receiptTotalLabel}>Kembalian:</Text>
                        <Text style={styles.receiptTotalVal}>
                          {formatCurrency(receiptSnapshot.change)}
                        </Text>
                      </View>
                    </>
                  )}
                  <Text style={styles.receiptDivider}>
                    - - - - - - - - - - - - - - - - - - - - - -
                  </Text>
                </View>

                <View style={styles.receiptFooter}>
                  <View style={styles.receiptBadgeNoticeBox}>
                    <Ionicons name="checkmark-circle-outline" size={12} color="#047857" />
                    <Text style={styles.receiptBadgeNotice}>
                      Tersimpan di Supabase Cloud & Terkirim ke Dapur!
                    </Text>
                  </View>
                  <Text style={styles.receiptThanks}>
                    Terima kasih atas kunjungan Anda!
                  </Text>
                </View>
              </ScrollView>

              <View style={styles.receiptActionsRow}>
                <Pressable onPress={handlePrint} style={styles.printReceiptBtn}>
                  <Ionicons name="print-outline" size={14} color="#047857" />
                  <Text style={styles.printReceiptText}>Cetak 58mm</Text>
                </Pressable>

                <Pressable onPress={handleShareWhatsApp} style={styles.waReceiptBtn}>
                  <Ionicons name="logo-whatsapp" size={14} color="#0369a1" />
                  <Text style={styles.waReceiptText}>Kirim WA</Text>
                </Pressable>
              </View>

              <Pressable
                onPress={handleCloseAll}
                accessible={true}
                accessibilityLabel="Tutup & Lanjut"
                testID="btn-close-receipt"
                style={[styles.closeReceiptBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={styles.closeReceiptText}>Tutup & Lanjut</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalContainer: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: 20,
    overflow: 'hidden',
  },
  contentBox: { padding: 18 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingBottom: 10,
    marginBottom: 12,
  },
  headerTitle: { fontSize: 15, fontWeight: '800' },
  billCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  billLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  billAmount: { fontSize: 24, fontWeight: '900', fontFamily: 'monospace', marginTop: 2 },
  discInfo: { fontSize: 10, fontWeight: '700', marginTop: 2 },
  methodToggle: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  methodBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 5,
  },
  methodText: { fontSize: 11, fontWeight: '700' },
  customerRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  smallInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 11,
  },
  cashSection: { gap: 8, marginBottom: 12 },
  inputLabel: { fontSize: 10, fontWeight: '700' },
  cashInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 16,
    fontFamily: 'monospace',
    fontWeight: '700',
  },
  quickCashRow: { flexDirection: 'row', gap: 6 },
  quickBtn: { flex: 1, borderWidth: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  quickBtnText: { fontSize: 10, fontWeight: '700' },
  changeCard: {
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
  },
  changeLabel: { fontSize: 11, fontWeight: '600' },
  changeAmount: { fontSize: 13, fontWeight: '800', fontFamily: 'monospace' },
  qrisSection: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  qrisBox: {
    backgroundColor: '#ffffff',
    padding: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 8,
  },
  qrisBadge: { fontSize: 8, fontWeight: '700', color: '#475569', marginTop: 4 },
  qrisNoticeTitle: { fontSize: 12, fontWeight: '800', marginBottom: 2 },
  qrisNoticeSubtitle: { fontSize: 10, textAlign: 'center' },
  debtBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  debtNoticeText: { fontSize: 10, fontWeight: '700', flex: 1, lineHeight: 15 },
  submitBtn: { paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  submitBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  receiptContainer: { backgroundColor: '#ffffff', padding: 16, maxHeight: 580 },
  receiptScroll: { maxHeight: 410 },
  receiptContent: { paddingHorizontal: 4 },
  receiptHeader: { alignItems: 'center', marginBottom: 6 },
  receiptBrand: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  receiptSubtitle: { fontSize: 9, color: '#64748b', textAlign: 'center', marginTop: 2 },
  receiptDivider: { fontSize: 9, color: '#cbd5e1', textAlign: 'center', marginVertical: 4 },
  receiptMeta: { gap: 2 },
  receiptMetaText: { fontSize: 9, color: '#0f172a', fontFamily: 'monospace' },
  receiptItems: { gap: 4 },
  receiptItemRow: { flexDirection: 'row', justifyContent: 'space-between' },
  receiptItemName: { fontSize: 9, color: '#0f172a', fontWeight: '700', flex: 1 },
  receiptItemPrice: { fontSize: 9, color: '#0f172a', fontFamily: 'monospace', fontWeight: '600' },
  receiptTotals: { gap: 2 },
  receiptTotalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  receiptTotalLabel: { fontSize: 9, color: '#64748b' },
  receiptTotalVal: { fontSize: 9, color: '#0f172a', fontFamily: 'monospace' },
  bold: { fontWeight: '900', color: '#0f172a', fontSize: 10 },
  receiptFooter: { alignItems: 'center', marginTop: 6, gap: 4 },
  receiptBadgeNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    gap: 4,
  },
  receiptBadgeNotice: { color: '#047857', fontSize: 8, fontWeight: '700' },
  receiptThanks: { fontSize: 8, color: '#64748b', fontStyle: 'italic' },
  receiptActionsRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  printReceiptBtn: {
    flex: 1,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  printReceiptText: { color: '#047857', fontSize: 11, fontWeight: '800' },
  waReceiptBtn: {
    flex: 1,
    backgroundColor: '#e0f2fe',
    borderWidth: 1,
    borderColor: '#7dd3fc',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  waReceiptText: { color: '#0369a1', fontSize: 11, fontWeight: '800' },
  closeReceiptBtn: {
    marginTop: 8,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeReceiptText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
});
