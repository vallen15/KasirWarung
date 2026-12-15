import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CartItem } from '../../types/pos.types';
import { formatCurrency } from '../../utils/formatters';
import { calculateCartTotals } from '../../utils/hppEngine';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/useAuthStore';

interface CartDrawerProps {
  cart: CartItem[];
  currentTable: string;
  isEditingOpenBill?: boolean;
  discountPercent: number;
  discountAmount: number;
  onApplyDiscount: (percent: number, amount: number) => void;
  onRequestHighDiscountPin: (percent: number, amount: number) => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onUpdateNotes: (productId: string, text: string) => void;
  onRequestVoidItem: (productId: string, itemName: string) => void;
  onSaveOpenBill: () => void;
  onCheckout: () => void;
  onRequestVoid: () => void;
  onClose?: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  cart,
  currentTable,
  isEditingOpenBill = false,
  discountPercent,
  discountAmount,
  onApplyDiscount,
  onRequestHighDiscountPin,
  onUpdateQty,
  onUpdateNotes,
  onRequestVoidItem,
  onSaveOpenBill,
  onCheckout,
  onRequestVoid,
  onClose,
}) => {
  const theme = useTheme();
  const taxRate = useAuthStore((s) => s.store?.taxRate ?? 10);
  const rawSubtotal = cart.reduce((acc, c) => acc + c.price * c.qty, 0);
  const effectiveDiscount =
    discountPercent > 0 ? Math.round((rawSubtotal * discountPercent) / 100) : discountAmount;

  const { subtotal, discount, tax, total } = calculateCartTotals(
    cart,
    taxRate,
    effectiveDiscount
  );
  const isEmpty = cart.length === 0;
  const [customDiscText, setCustomDiscText] = useState('');

  const handleSelectPercent = (pct: number) => {
    const computedAmt = Math.round((rawSubtotal * pct) / 100);
    if (pct > 20) {
      onRequestHighDiscountPin(pct, computedAmt);
    } else {
      onApplyDiscount(pct, computedAmt);
    }
  };

  const handleApplyCustomPercent = () => {
    const pct = parseFloat(customDiscText);
    if (isNaN(pct) || pct < 0 || pct > 100) return;
    handleSelectPercent(pct);
    setCustomDiscText('');
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
      ]}
    >
      <View style={[styles.header, { borderBottomColor: theme.borderSubtle }]}>
        <View>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
            {isEditingOpenBill ? 'Edit Open Bill Meja' : 'Keranjang Pesanan'}
          </Text>
          <Text style={[styles.headerSubtitle, { color: theme.accentText }]}>
            {currentTable} ({currentTable.toLowerCase().includes('takeaway') ? 'Bungkus' : 'Makan di Tempat'})
          </Text>
        </View>

        <View style={styles.headerActions}>
          {!isEmpty && (
            <Pressable
              onPress={onRequestVoid}
              hitSlop={8}
              style={styles.clearBtn}
              accessible={true}
              accessibilityLabel="Void Semua (PIN)"
            >
              <Ionicons name="lock-closed-outline" size={13} color={theme.dangerText} />
              <Text style={[styles.clearText, { color: theme.dangerText }]}>Void (PIN)</Text>
            </Pressable>
          )}
          {onClose && (
            <Pressable onPress={onClose} hitSlop={8} style={{ padding: 2 }}>
              <Ionicons name="close" size={20} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.itemsWrapper}>
        {isEmpty ? (
          <View style={styles.emptyState}>
            <Ionicons name="cart-outline" size={36} color={theme.textMuted} />
            <Text style={[styles.emptyTitle, { color: theme.textSecondary }]}>
              Belum ada pesanan terpilih
            </Text>
            <Text style={[styles.emptySubtitle, { color: theme.textMuted }]}>
              Tap menu di katalog untuk menambahkan ke keranjang
            </Text>
          </View>
        ) : (
          <ScrollView
            style={styles.itemsList}
            contentContainerStyle={styles.itemsListContent}
            showsVerticalScrollIndicator={false}
          >
            {cart.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.itemRow,
                  { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                ]}
              >
                <View style={styles.itemTopRow}>
                  <Text
                    style={[styles.itemName, { color: theme.textPrimary }]}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.itemSubtotal, { color: theme.textPrimary }]}>
                      {formatCurrency(item.price * item.qty)}
                    </Text>
                    <Pressable
                      onPress={() => onRequestVoidItem(item.id, item.name)}
                      hitSlop={6}
                      style={{ padding: 2 }}
                      accessible={true}
                      accessibilityLabel={`Void ${item.name} (PIN)`}
                    >
                      <Ionicons name="trash-outline" size={13} color={theme.danger} />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.itemBottomRow}>
                  <TextInput
                    style={[
                      styles.notesInput,
                      {
                        backgroundColor: theme.bgInput,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      },
                    ]}
                    placeholder="Catatan koki (cth: Level 5, tanpa kol)"
                    placeholderTextColor={theme.textMuted}
                    value={item.notes}
                    onChangeText={(text) => onUpdateNotes(item.id, text)}
                  />

                  <View style={styles.qtyControls}>
                    <Pressable
                      style={[
                        styles.qtyBtn,
                        { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
                      ]}
                      onPress={() => {
                        if (item.qty <= 1) {
                          onRequestVoidItem(item.id, item.name);
                        } else {
                          onUpdateQty(item.id, -1);
                        }
                      }}
                      accessible={true}
                      accessibilityLabel="Kurang"
                    >
                      <Ionicons name="remove" size={14} color={theme.textSecondary} />
                    </Pressable>

                    <Text style={[styles.qtyValue, { color: theme.textPrimary }]}>
                      {item.qty}
                    </Text>

                    <Pressable
                      style={[
                        styles.qtyBtn,
                        { backgroundColor: theme.accent, borderColor: theme.accent },
                      ]}
                      onPress={() => onUpdateQty(item.id, 1)}
                      accessible={true}
                      accessibilityLabel="Tambah"
                    >
                      <Ionicons name="add" size={14} color="#ffffff" />
                    </Pressable>
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      {/* Diskon Transaksi (Otomatis PIN Owner jika > 20%) */}
      {!isEmpty && (
        <View style={[styles.discountSection, { borderTopColor: theme.borderSubtle }]}>
          <View style={styles.discountHeader}>
            <Text style={[styles.discountLabel, { color: theme.textSecondary }]}>
              Diskon Transaksi ({'>'}20% perlu PIN Owner):
            </Text>
          </View>
          <View style={styles.discountRow}>
            {[0, 10, 20, 30].map((pct) => {
              const active = discountPercent === pct && (pct > 0 || discount === 0);
              return (
                <Pressable
                  key={pct}
                  onPress={() => handleSelectPercent(pct)}
                  style={[
                    styles.discChip,
                    {
                      backgroundColor: active
                        ? pct > 20
                          ? theme.warning
                          : theme.accent
                        : theme.bgSurface,
                      borderColor: active
                        ? pct > 20
                          ? theme.warning
                          : theme.accent
                        : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.discChipText,
                      { color: active ? '#ffffff' : theme.textSecondary },
                    ]}
                  >
                    {pct === 0 ? '0%' : pct > 20 ? `${pct}% 🔒` : `${pct}%`}
                  </Text>
                </Pressable>
              );
            })}
            <TextInput
              style={[
                styles.discInput,
                {
                  backgroundColor: theme.bgInput,
                  borderColor: theme.borderMedium,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="%"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              value={customDiscText}
              onChangeText={setCustomDiscText}
              onSubmitEditing={handleApplyCustomPercent}
            />
            <Pressable
              onPress={handleApplyCustomPercent}
              style={[styles.discApplyBtn, { backgroundColor: theme.info }]}
            >
              <Text style={styles.discApplyText}>OK</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={[styles.summaryBox, { borderTopColor: theme.borderSubtle }]}>
        <View style={styles.summaryRow}>
          <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>Subtotal:</Text>
          <Text style={[styles.summaryValue, { color: theme.textPrimary }]}>
            {formatCurrency(subtotal)}
          </Text>
        </View>
        {discount > 0 && (
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: theme.warningText }]}>
              Diskon ({discountPercent > 0 ? `${discountPercent}%` : 'Manual'}):
            </Text>
            <Text style={[styles.summaryValue, { color: theme.warningText }]}>
              - {formatCurrency(discount)}
            </Text>
          </View>
        )}
        <View style={styles.summaryRow}>
          <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
            Pajak Resto ({taxRate}%):
          </Text>
          <Text style={[styles.summaryValue, { color: theme.textPrimary }]}>
            {formatCurrency(tax)}
          </Text>
        </View>
        <View
          style={[
            styles.summaryRow,
            styles.totalRow,
            { borderTopColor: theme.borderSubtle },
          ]}
        >
          <Text style={[styles.totalLabel, { color: theme.textPrimary }]}>TOTAL BAYAR:</Text>
          <Text style={[styles.totalValue, { color: theme.accentText }]}>
            {formatCurrency(total)}
          </Text>
        </View>
      </View>

      <View style={styles.actionsBox}>
        <View style={styles.primaryActionsRow}>
          <Pressable
            disabled={isEmpty}
            onPress={onSaveOpenBill}
            accessible={true}
            accessibilityLabel="Simpan Bill (Bayar Nanti)"
            testID="btn-save-open-bill"
            style={[
              styles.openBillBtn,
              {
                backgroundColor: theme.infoSoft,
                borderColor: theme.infoBorder,
                opacity: isEmpty ? 0.45 : 1,
              },
            ]}
          >
            <Ionicons name="bookmark-outline" size={14} color={theme.infoText} />
            <Text style={[styles.openBillBtnText, { color: theme.infoText }]}>
              {isEditingOpenBill ? 'Update Bill' : 'Simpan Bill'}
            </Text>
          </Pressable>

          <Pressable
            disabled={isEmpty}
            onPress={onCheckout}
            accessible={true}
            accessibilityLabel="Bayar & Kirim ke Dapur"
            testID="btn-pay-and-send"
            style={({ pressed }) => [
              styles.checkoutBtn,
              {
                backgroundColor: pressed && !isEmpty ? theme.accentDark : theme.accent,
                opacity: isEmpty ? 0.45 : 1,
              },
            ]}
          >
            <Text style={styles.checkoutBtnText}>
              {isEditingOpenBill ? 'Bayar Bill' : 'Bayar & Dapur'}
            </Text>
            <Ionicons name="arrow-forward" size={15} color="#ffffff" />
          </Pressable>
        </View>

        <Pressable
          onPress={onRequestVoid}
          accessible={true}
          accessibilityLabel="Batalkan Pesanan (Perlu PIN)"
          testID="btn-void-order"
          style={({ pressed }) => [
            styles.voidBtn,
            {
              backgroundColor: pressed ? theme.dangerBorder : theme.dangerSoft,
              borderColor: theme.dangerBorder,
            },
          ]}
        >
          <Ionicons name="lock-closed-outline" size={14} color={theme.dangerText} />
          <Text style={[styles.voidBtnText, { color: theme.dangerText }]}>
            Batalkan Pesanan (Perlu PIN Owner)
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { borderWidth: 1, borderRadius: 18, padding: 14 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    paddingBottom: 10,
    marginBottom: 8,
  },
  headerTitle: { fontSize: 14, fontWeight: '800' },
  headerSubtitle: { fontSize: 11, fontWeight: '600', marginTop: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  clearBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clearText: { fontSize: 11, fontWeight: '700' },
  itemsWrapper: { minHeight: 90, maxHeight: 200 },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 20, gap: 4 },
  emptyTitle: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  emptySubtitle: { fontSize: 10, textAlign: 'center' },
  itemsList: { flex: 1 },
  itemsListContent: { gap: 8 },
  itemRow: { borderWidth: 1, borderRadius: 10, padding: 8, gap: 6 },
  itemTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemName: { fontSize: 12, fontWeight: '700', flex: 1 },
  itemSubtotal: { fontSize: 12, fontWeight: '800', fontFamily: 'monospace', marginLeft: 6 },
  itemBottomRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notesInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 11,
  },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyValue: { fontSize: 12, fontWeight: '800', fontFamily: 'monospace', minWidth: 18, textAlign: 'center' },
  discountSection: { borderTopWidth: 1, paddingTop: 8, marginTop: 6, gap: 6 },
  discountHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  discountLabel: { fontSize: 10, fontWeight: '700' },
  discountRow: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  discChip: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 7,
    paddingVertical: 6,
    alignItems: 'center',
  },
  discChipText: { fontSize: 10, fontWeight: '800' },
  discInput: {
    width: 42,
    borderWidth: 1,
    borderRadius: 7,
    paddingVertical: 4,
    paddingHorizontal: 6,
    textAlign: 'center',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  discApplyBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
  },
  discApplyText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  summaryBox: { borderTopWidth: 1, paddingTop: 8, marginTop: 8, gap: 4 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 11, fontWeight: '500' },
  summaryValue: { fontSize: 11, fontFamily: 'monospace', fontWeight: '700' },
  totalRow: { borderTopWidth: 1, paddingTop: 6, marginTop: 4, alignItems: 'center' },
  totalLabel: { fontSize: 12, fontWeight: '800' },
  totalValue: { fontSize: 15, fontWeight: '900', fontFamily: 'monospace' },
  actionsBox: { marginTop: 10, gap: 8 },
  primaryActionsRow: { flexDirection: 'row', gap: 8 },
  openBillBtn: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 11,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  openBillBtnText: { fontSize: 12, fontWeight: '800' },
  checkoutBtn: {
    flex: 1.35,
    paddingVertical: 11,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  checkoutBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  voidBtn: {
    borderWidth: 1,
    paddingVertical: 9,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  voidBtnText: { fontSize: 11, fontWeight: '700' },
});
