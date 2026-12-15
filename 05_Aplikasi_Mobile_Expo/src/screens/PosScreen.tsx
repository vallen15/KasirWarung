import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Alert,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePosStore } from '../store/usePosStore';
import { useInventoryStore } from '../store/useInventoryStore';
import { useKdsStore } from '../store/useKdsStore';
import { useShiftStore } from '../store/useShiftStore';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../hooks/useTheme';
import { TableSelector } from '../components/pos/TableSelector';
import { ProductCard } from '../components/pos/ProductCard';
import { CartDrawer } from '../components/pos/CartDrawer';
import { PaymentModal } from '../components/pos/PaymentModal';
import { OpenBillsModal } from '../components/pos/OpenBillsModal';
import { PinAuthModal } from '../components/security/PinAuthModal';
import { OpenShiftModal } from '../components/shift/OpenShiftModal';
import { Product, CartItem, PaymentMethod, OpenBill } from '../types/pos.types';
import {
  calculateCartHpp,
  calculateCartTotals,
  validateStockForCart,
} from '../utils/hppEngine';
import { formatCurrency } from '../utils/formatters';

type PinAction =
  | { type: 'void_all' }
  | { type: 'void_item'; productId: string; itemName: string }
  | { type: 'delete_bill'; bill: OpenBill }
  | { type: 'high_discount'; percent: number; amount: number };

export const PosScreen: React.FC = () => {
  const theme = useTheme();
  const store = useAuthStore((s) => s.store);
  const activeStaff = useAuthStore((s) => s.activeStaff);

  const {
    products,
    categories,
    tables,
    selectedCategory,
    currentTable,
    orderCounter,
    cart,
    activeOpenBillId,
    openBills,
    setSelectedCategory,
    setCurrentTable,
    addToCart,
    updateCartItemQty,
    updateCartItemNotes,
    clearCart,
    saveOpenBillToSupabase,
    loadOpenBillToCart,
    cancelEditingOpenBill,
    moveOpenBillTable,
    deleteOpenBill,
    submitOrderToSupabase,
  } = usePosStore();

  const inventory = useInventoryStore((s) => s.inventory);
  const recipes = useInventoryStore((s) => s.recipes);
  const deductStockForCartLocal = useInventoryStore((s) => s.deductStockForCartLocal);
  const deductStockInSupabase = useInventoryStore((s) => s.deductStockInSupabase);
  const addKitchenOrderLocal = useKdsStore((s) => s.addKitchenOrderLocal);
  const { shift, recordSaleLocal, openShift } = useShiftStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [discountAmount, setDiscountAmount] = useState<number>(0);

  const [isCartModalVisible, setIsCartModalVisible] = useState(false);
  const [isPaymentModalVisible, setIsPaymentModalVisible] = useState(false);
  const [isOpenBillsVisible, setIsOpenBillsVisible] = useState(false);
  const [isPinModalVisible, setIsPinModalVisible] = useState(false);
  const [pendingPinAction, setPendingPinAction] = useState<PinAction>({ type: 'void_all' });
  const [isOpenShiftModalVisible, setIsOpenShiftModalVisible] = useState(false);

  const categoryTabs = ['semua', ...categories.map((c) => c.name)];

  const filteredProducts = products.filter((p: Product) => {
    const matchesCategory =
      selectedCategory === 'semua' || p.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.sku ? p.sku.toLowerCase().includes(q) : false);
    return matchesCategory && matchesSearch;
  });

  const currentOrderId = `#ORD-${orderCounter}`;
  const taxRate = store?.taxRate ?? 10;
  const rawSubtotal = cart.reduce((acc, c) => acc + c.price * c.qty, 0);
  const effectiveDiscount =
    discountPercent > 0 ? Math.round((rawSubtotal * discountPercent) / 100) : discountAmount;

  const { subtotal, discount, tax, total } = calculateCartTotals(
    cart,
    taxRate,
    effectiveDiscount
  );
  const totalItems = cart.reduce((acc, item) => acc + item.qty, 0);

  const handleAddToCart = (product: Product) => {
    if (!shift.isOpen) {
      Alert.alert(
        'Shift Kasir Belum Dibuka',
        'Harap buka shift kasir terlebih dahulu dengan modal awal untuk mulai melayani pesanan!',
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Buka Shift Sekarang', onPress: () => setIsOpenShiftModalVisible(true) },
        ]
      );
      return;
    }

    const existing = cart.find((c) => c.id === product.id);
    const simulatedCart: CartItem[] = existing
      ? cart.map((c) => (c.id === product.id ? { ...c, qty: c.qty + 1 } : c))
      : [
          ...cart,
          {
            id: product.id,
            name: product.name,
            price: product.price,
            qty: 1,
            notes: '',
            recipeId: product.recipeId,
          },
        ];

    const stockCheck = validateStockForCart(simulatedCart, recipes, inventory);
    if (!stockCheck.valid) {
      const s = stockCheck.shortages[0];
      Alert.alert(
        'Stok Bahan Baku Tidak Cukup',
        `Tidak dapat menambah "${product.name}". Bahan "${s.ingredientName}" tersisa ${s.available} ${s.unit}, dibutuhkan ${s.required} ${s.unit}. Silakan restock di tab HPP & Stok.`
      );
      return;
    }

    addToCart(product);
  };

  const handleUpdateQtySafe = (productId: string, delta: number) => {
    if (delta > 0) {
      const simulatedCart = cart.map((c) =>
        c.id === productId ? { ...c, qty: c.qty + delta } : c
      );
      const stockCheck = validateStockForCart(simulatedCart, recipes, inventory);
      if (!stockCheck.valid) {
        const s = stockCheck.shortages[0];
        Alert.alert(
          'Batas Stok Bahan Baku',
          `Bahan "${s.ingredientName}" tidak mencukupi (tersisa ${s.available} ${s.unit}, dibutuhkan ${s.required} ${s.unit}).`
        );
        return;
      }
    }
    updateCartItemQty(productId, delta);
  };

  const handleSaveOpenBill = async () => {
    if (!store || cart.length === 0) return;
    const cashierName = activeStaff?.fullName || shift.cashier || 'Kasir';

    const res = await saveOpenBillToSupabase({
      storeId: store.id,
      shiftId: shift.id,
      table: currentTable,
      items: cart,
      subtotal,
      discount,
      tax,
      total,
      cashierName,
    });

    if (!res.success) {
      Alert.alert('Gagal Menyimpan Open Bill', res.message || 'Coba lagi.');
      return;
    }

    if (res.bill) {
      addKitchenOrderLocal({
        id: res.bill.id,
        orderCode: res.bill.orderCode,
        table: res.bill.table,
        cashierName,
        items: cart.map((i) => ({
          name: i.name,
          qty: i.qty,
          notes: i.notes || 'Standar',
          station: i.station || 'kitchen',
        })),
      });
    }

    setDiscountPercent(0);
    setDiscountAmount(0);
    setIsCartModalVisible(false);
    Alert.alert(
      'Open Bill Tersimpan di Supabase',
      `Tagihan ${currentTable} (${res.bill?.orderCode}) telah disimpan & dikirim ke Antrean Dapur.`
    );
  };

  const handleConfirmPayment = async ({
    paymentMethod,
    amountPaid,
    change,
    customerName,
    customerPhone,
  }: {
    paymentMethod: PaymentMethod;
    amountPaid: number;
    change: number;
    customerName?: string;
    customerPhone?: string;
  }): Promise<string | null> => {
    if (!store) return null;

    const cashierName = activeStaff?.fullName || shift.cashier || 'Kasir';
    const totalHpp = calculateCartHpp(cart, recipes, inventory);

    const res = await submitOrderToSupabase({
      storeId: store.id,
      shiftId: shift.id,
      table: currentTable,
      items: cart,
      subtotal,
      discount,
      tax,
      total,
      totalHpp,
      paymentMethod,
      amountPaid,
      change,
      cashierName,
      customerName,
      customerPhone,
      shiftNumber: shift.shiftNumber,
      openBillId: activeOpenBillId,
    });

    if (!res.success) {
      Alert.alert('Gagal Menyimpan Pesanan', res.message || 'Coba lagi.');
      return null;
    }

    const orderCode = res.orderCode || currentOrderId;

    if (paymentMethod === 'debt') {
      await deductStockInSupabase(store.id, cart, orderCode);
    } else {
      deductStockForCartLocal(cart, orderCode);
    }
    if (!activeOpenBillId) {
      addKitchenOrderLocal({
        id: res.orderId || orderCode,
        orderCode,
        table: currentTable,
        cashierName,
        items: cart.map((i: CartItem) => ({
          name: i.name,
          qty: i.qty,
          notes: i.notes || 'Standar',
          station: i.station || 'kitchen',
        })),
      });
    }
    recordSaleLocal(total, paymentMethod);
    setDiscountPercent(0);
    setDiscountAmount(0);
    setIsCartModalVisible(false);

    return orderCode;
  };

  const handlePinSuccess = async () => {
    if (pendingPinAction.type === 'void_item') {
      const target = cart.find((c) => c.id === pendingPinAction.productId);
      if (target) {
        updateCartItemQty(target.id, -target.qty);
      }
      if (cart.length <= 1) {
        setIsCartModalVisible(false);
        setDiscountPercent(0);
        setDiscountAmount(0);
      }
      Alert.alert('Void Item Berhasil', `Menu "${pendingPinAction.itemName}" telah dibatalkan.`);
    } else if (pendingPinAction.type === 'void_all') {
      clearCart();
      setDiscountPercent(0);
      setDiscountAmount(0);
      setIsCartModalVisible(false);
      Alert.alert('Void Berhasil', 'Seluruh pesanan meja berhasil dibatalkan.');
    } else if (pendingPinAction.type === 'delete_bill') {
      if (store) {
        const res = await deleteOpenBill(store.id, pendingPinAction.bill.id);
        if (res.success) {
          Alert.alert('Open Bill Dihapus', `Tagihan ${pendingPinAction.bill.table} telah dibatalkan.`);
        } else {
          Alert.alert('Gagal Menghapus', res.message || 'Coba lagi');
        }
      }
    } else if (pendingPinAction.type === 'high_discount') {
      setDiscountPercent(pendingPinAction.percent);
      setDiscountAmount(pendingPinAction.amount);
      Alert.alert(
        'Diskon Khusus Disetujui',
        `Diskon ${pendingPinAction.percent}% berhasil diterapkan dengan otorisasi PIN Owner.`
      );
    }
  };

  const getPinActionTitle = (): string => {
    if (pendingPinAction.type === 'void_item') {
      return `Void Item "${pendingPinAction.itemName}" (${currentTable})`;
    }
    if (pendingPinAction.type === 'delete_bill') {
      return `Hapus Open Bill ${pendingPinAction.bill.table} (${pendingPinAction.bill.orderCode})`;
    }
    if (pendingPinAction.type === 'high_discount') {
      return `Diskon Khusus ${pendingPinAction.percent}% (${currentTable})`;
    }
    return `Pembatalan Pesanan ${currentTable} (${currentOrderId})`;
  };

  const handleOpenShiftFromPos = async (cashier: string, initialCash: number) => {
    if (!store) return { success: false, message: 'Toko belum dimuat' };
    return await openShift(store.id, cashier, initialCash, activeStaff?.id);
  };

  return (
    <View style={[styles.screenWrapper, { backgroundColor: theme.bgCanvas }]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: totalItems > 0 ? 105 : 28 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {!shift.isOpen && (
          <View
            style={[
              styles.closedShiftBanner,
              { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
            ]}
          >
            <View style={styles.closedBannerLeft}>
              <Ionicons name="lock-closed" size={18} color={theme.dangerText} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.closedBannerTitle, { color: theme.dangerText }]}>
                  Shift Kasir Belum Dibuka
                </Text>
                <Text style={[styles.closedBannerSub, { color: theme.textSecondary }]}>
                  Buka dinas kasir & modal awal sebelum memproses transaksi.
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => setIsOpenShiftModalVisible(true)}
              style={[styles.openShiftQuickBtn, { backgroundColor: theme.danger }]}
            >
              <Text style={styles.openShiftQuickBtnText}>Buka Shift</Text>
            </Pressable>
          </View>
        )}

        {/* Open Bills Quick Bar */}
        <View style={styles.openBillTopRow}>
          <Pressable
            onPress={() => setIsOpenBillsVisible(true)}
            style={[
              styles.openBillsBanner,
              {
                backgroundColor: openBills.length > 0 ? theme.infoSoft : theme.bgCard,
                borderColor: openBills.length > 0 ? theme.infoBorder : theme.borderSubtle,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Ionicons
                name="receipt-outline"
                size={16}
                color={openBills.length > 0 ? theme.infoText : theme.textSecondary}
              />
              <Text
                style={[
                  styles.openBillsText,
                  { color: openBills.length > 0 ? theme.infoText : theme.textSecondary },
                ]}
              >
                Open Bill Aktif (Bayar Nanti): {openBills.length} Meja
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
          </Pressable>

          {activeOpenBillId && (
            <Pressable
              onPress={() => {
                cancelEditingOpenBill();
                setDiscountPercent(0);
                setDiscountAmount(0);
              }}
              style={[
                styles.cancelBillEditBtn,
                { backgroundColor: theme.warningSoft, borderColor: theme.warningBorder },
              ]}
            >
              <Text style={[styles.cancelBillEditText, { color: theme.warningText }]}>
                Batal Edit Bill
              </Text>
            </Pressable>
          )}
        </View>

        <TableSelector
          currentTable={currentTable}
          orderId={activeOpenBillId ? 'EDIT BILL' : currentOrderId}
          onSelectTable={setCurrentTable}
        />

        {/* Compact Search & Horizontal Categories */}
        <View style={styles.filterSection}>
          <View
            style={[
              styles.searchBar,
              { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
            ]}
          >
            <Ionicons name="search-outline" size={16} color={theme.textSecondary} />
            <TextInput
              style={[styles.searchInput, { color: theme.textPrimary }]}
              placeholder="Cari menu atau kode SKU..."
              placeholderTextColor={theme.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <Pressable onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color={theme.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryBar}
          >
            {categoryTabs.map((cat) => {
              const isSelected = selectedCategory === cat;
              const label = cat === 'semua' ? 'Semua Menu' : cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setSelectedCategory(cat)}
                  style={[
                    styles.categoryChip,
                    {
                      backgroundColor: isSelected ? theme.accent : theme.bgCard,
                      borderColor: isSelected ? theme.accent : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryChipText,
                      { color: isSelected ? '#ffffff' : theme.textSecondary },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Product Grid */}
        <View style={styles.productGrid}>
          {filteredProducts.length === 0 ? (
            <View style={styles.emptySearch}>
              <Ionicons name="restaurant-outline" size={32} color={theme.textMuted} />
              <Text style={[styles.emptySearchText, { color: theme.textSecondary }]}>
                Menu tidak ditemukan
              </Text>
            </View>
          ) : (
            filteredProducts.map((p: Product) => {
              const cartItem = cart.find((i: CartItem) => i.id === p.id);
              return (
                <View key={p.id} style={styles.gridItem}>
                  <ProductCard
                    product={p}
                    cartQty={cartItem?.qty || 0}
                    onAddToCart={handleAddToCart}
                  />
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Sticky Portrait Floating Cart Bar */}
      {totalItems > 0 && (
        <View
          style={[
            styles.floatingBarContainer,
            { backgroundColor: theme.bgCard, borderTopColor: theme.borderSubtle },
          ]}
        >
          <Pressable
            onPress={() => setIsCartModalVisible(true)}
            style={[styles.floatingBarBtn, { backgroundColor: theme.accent }]}
            accessible={true}
            accessibilityLabel="Buka Keranjang Pesanan"
          >
            <View style={styles.floatingLeft}>
              <View style={styles.floatingBadge}>
                <Text style={styles.floatingBadgeText}>{totalItems}</Text>
              </View>
              <View>
                <Text style={styles.floatingTitle}>
                  {activeOpenBillId ? 'Edit Bill' : 'Keranjang'} • {currentTable}
                </Text>
                <Text style={styles.floatingSub}>
                  Tap untuk diskon / simpan bill / bayar
                </Text>
              </View>
            </View>

            <View style={styles.floatingRight}>
              <Text style={styles.floatingTotal}>{formatCurrency(total)}</Text>
              <Ionicons name="chevron-up" size={18} color="#ffffff" />
            </View>
          </Pressable>
        </View>
      )}

      {/* Bottom Sheet Modal for CartDrawer */}
      <Modal
        visible={isCartModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsCartModalVisible(false)}
      >
        <View style={[styles.sheetOverlay, { backgroundColor: theme.overlay }]}>
          <Pressable
            style={{ flex: 1 }}
            onPress={() => setIsCartModalVisible(false)}
          />
          <View style={styles.sheetWrapper}>
            <CartDrawer
              cart={cart}
              currentTable={currentTable}
              isEditingOpenBill={Boolean(activeOpenBillId)}
              discountPercent={discountPercent}
              discountAmount={discountAmount}
              onApplyDiscount={(pct, amt) => {
                setDiscountPercent(pct);
                setDiscountAmount(amt);
              }}
              onRequestHighDiscountPin={(pct, amt) => {
                setPendingPinAction({ type: 'high_discount', percent: pct, amount: amt });
                setIsPinModalVisible(true);
              }}
              onUpdateQty={handleUpdateQtySafe}
              onUpdateNotes={updateCartItemNotes}
              onRequestVoidItem={(productId, itemName) => {
                setPendingPinAction({ type: 'void_item', productId, itemName });
                setIsPinModalVisible(true);
              }}
              onSaveOpenBill={handleSaveOpenBill}
              onClose={() => setIsCartModalVisible(false)}
              onCheckout={() => {
                setIsCartModalVisible(false);
                setIsPaymentModalVisible(true);
              }}
              onRequestVoid={() => {
                if (cart.length === 0) {
                  Alert.alert('Keranjang Kosong', 'Tidak ada pesanan yang perlu dibatalkan.');
                  return;
                }
                setPendingPinAction({ type: 'void_all' });
                setIsPinModalVisible(true);
              }}
            />
          </View>
        </View>
      </Modal>

      <OpenBillsModal
        visible={isOpenBillsVisible}
        openBills={openBills}
        tables={tables}
        onClose={() => setIsOpenBillsVisible(false)}
        onLoadBill={(billId) => {
          loadOpenBillToCart(billId);
          setIsCartModalVisible(true);
        }}
        onMoveTable={async (billId, newTable) => {
          if (!store) return;
          const res = await moveOpenBillTable(store.id, billId, newTable);
          if (res.success) {
            Alert.alert('Meja Dipindahkan', `Pesanan berhasil dipindahkan ke ${newTable}.`);
          } else {
            Alert.alert('Gagal Pindah Meja', res.message || 'Coba lagi');
          }
        }}
        onRequestDeleteBill={(bill) => {
          setIsOpenBillsVisible(false);
          setPendingPinAction({ type: 'delete_bill', bill });
          setIsPinModalVisible(true);
        }}
      />

      <PaymentModal
        visible={isPaymentModalVisible}
        cart={cart}
        discountAmount={discount}
        currentTable={currentTable}
        cashierName={activeStaff?.fullName || shift.cashier}
        onClose={() => setIsPaymentModalVisible(false)}
        onConfirmPayment={handleConfirmPayment}
      />

      <PinAuthModal
        visible={isPinModalVisible}
        actionTitle={getPinActionTitle()}
        cashierName={activeStaff?.fullName || shift.cashier}
        onClose={() => setIsPinModalVisible(false)}
        onSuccess={handlePinSuccess}
      />

      <OpenShiftModal
        visible={isOpenShiftModalVisible}
        onClose={() => setIsOpenShiftModalVisible(false)}
        onOpenShift={handleOpenShiftFromPos}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screenWrapper: { flex: 1 },
  container: { flex: 1 },
  content: {
    padding: 12,
    gap: 10,
    maxWidth: 800,
    width: '100%',
    alignSelf: 'center',
  },
  closedShiftBanner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  closedBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  closedBannerTitle: { fontSize: 12, fontWeight: '800' },
  closedBannerSub: { fontSize: 10, marginTop: 1 },
  openShiftQuickBtn: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  openShiftQuickBtnText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  openBillTopRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  openBillsBanner: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  openBillsText: { fontSize: 11, fontWeight: '800' },
  cancelBillEditBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  cancelBillEditText: { fontSize: 10, fontWeight: '800' },
  filterSection: { gap: 8 },
  searchBar: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 12 },
  categoryBar: { flexDirection: 'row', gap: 6 },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  categoryChipText: { fontSize: 11, fontWeight: '700' },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  gridItem: { width: '50%' },
  emptySearch: {
    width: '100%',
    paddingVertical: 30,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptySearchText: { fontSize: 12, fontWeight: '600' },
  floatingBarContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  floatingBarBtn: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    maxWidth: 780,
    width: '100%',
    alignSelf: 'center',
  },
  floatingLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  floatingBadge: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingBadgeText: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
  floatingTitle: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  floatingSub: { color: 'rgba(255,255,255,0.85)', fontSize: 10 },
  floatingRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  floatingTotal: { color: '#ffffff', fontSize: 14, fontWeight: '900', fontFamily: 'monospace' },
  sheetOverlay: { flex: 1, justifyContent: 'flex-end' },
  sheetWrapper: { maxWidth: 600, width: '100%', alignSelf: 'center', padding: 10 },
});
