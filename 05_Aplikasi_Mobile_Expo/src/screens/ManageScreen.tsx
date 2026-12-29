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
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/useAuthStore';
import { usePosStore } from '../store/usePosStore';
import { useInventoryStore } from '../store/useInventoryStore';
import { useTheme } from '../hooks/useTheme';
import { ACCENT_PRESETS } from '../constants/theme';
import { showConfirm, showAlert } from '../utils/dialog';
import { formatCurrency } from '../utils/formatters';
import { calculateMaxPortions, findRecipeForProduct } from '../utils/hppEngine';
import { StaffRole, StaffMember } from '../types/auth.types';
import { Product } from '../types/pos.types';
import { Ingredient, UnitType } from '../types/inventory.types';

type ManageTab = 'menu' | 'stok' | 'staf' | 'toko';

export const ManageScreen: React.FC = () => {
  const theme = useTheme();
  const {
    store,
    staffList,
    colorMode,
    setColorMode,
    updateStoreProfile,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
    deleteMyAccount,
  } = useAuthStore();

  const {
    products,
    categories,
    tables,
    addCategory,
    deleteCategory,
    addTable,
    deleteTable,
    addProduct,
    updateProduct,
    deleteProduct,
  } = usePosStore();

  const {
    inventory,
    recipes,
    addNewIngredient,
    addExistingIngredientToRecipe,
    updateIngredient,
    deleteIngredient,
    restockSingle,
    ensureRecipeForProduct,
    removeRecipeForProduct,
  } = useInventoryStore();

  const [tab, setTab] = useState<ManageTab>('menu');

  // Menu & Category & Table Modal States
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newTableName, setNewTableName] = useState('');
  const [isProductModalVisible, setIsProductModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodImg, setProdImg] = useState('');
  const [prodStockMode, setProdStockMode] = useState<'quick' | 'warehouse'>('quick');
  const [prodInitialStock, setProdInitialStock] = useState('20');
  const [prodLinkedIngId, setProdLinkedIngId] = useState('');
  const [prodLinkedQty, setProdLinkedQty] = useState('100');

  // Ingredient Modal States
  const [isIngModalVisible, setIsIngModalVisible] = useState(false);
  const [editingIng, setEditingIng] = useState<Ingredient | null>(null);
  const [ingName, setIngName] = useState('');
  const [ingUnit, setIngUnit] = useState<UnitType>('g');
  const [ingCost, setIngCost] = useState('');
  const [ingStock, setIngStock] = useState('');

  // Staff Modal States
  const [isStaffModalVisible, setIsStaffModalVisible] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('cashier');
  const [staffPin, setStaffPin] = useState('');
  const [staffEmail, setStaffEmail] = useState('');

  // Store Settings Form States
  const [storeName, setStoreName] = useState(store?.name || '');
  const [storeTagline, setStoreTagline] = useState(store?.tagline || '');
  const [storeInitials, setStoreInitials] = useState(store?.logoInitials || 'WP');
  const [storeAddress, setStoreAddress] = useState(store?.address || '');
  const [storePhone, setStorePhone] = useState(store?.phone || '');
  const [storeTax, setStoreTax] = useState(String(store?.taxRate ?? 10));
  const [storeNmid, setStoreNmid] = useState(store?.qrisNmid || '');

  if (!store) return null;

  const openNewProductModal = () => {
    setEditingProduct(null);
    setProdName('');
    setProdPrice('');
    setProdCategory(categories[0]?.name || 'Makanan');
    setProdDesc('');
    setProdImg('');
    setProdStockMode('quick');
    setProdInitialStock('20');
    setProdLinkedIngId(Object.keys(inventory)[0] || '');
    setProdLinkedQty('100');
    setIsProductModalVisible(true);
  };

  const openEditProductModal = (p: Product) => {
    setEditingProduct(p);
    setProdName(p.name);
    setProdPrice(String(p.price));
    setProdCategory(p.category);
    setProdDesc(p.description || '');
    setProdImg(p.imageUrl || '');
    const existingRecipe = findRecipeForProduct(recipes, p.id, p.name, p.recipeId);
    const maxP = existingRecipe ? calculateMaxPortions(existingRecipe, inventory) : 999;
    setProdStockMode(existingRecipe && existingRecipe.ingredients.length > 0 ? 'warehouse' : 'quick');
    setProdInitialStock(maxP < 999 ? String(maxP) : '');
    setProdLinkedIngId(existingRecipe?.ingredients[0]?.invKey || Object.keys(inventory)[0] || '');
    setProdLinkedQty(
      existingRecipe?.ingredients[0]?.qty ? String(existingRecipe.ingredients[0].qty) : '100'
    );
    setIsProductModalVisible(true);
  };

  const handleSaveProduct = async () => {
    const priceNum = parseFloat(prodPrice);
    const catObj = categories.find((c) => c.name === prodCategory);
    if (editingProduct) {
      const res = await updateProduct(store.id, editingProduct.id, {
        name: prodName,
        price: priceNum,
        categoryId: catObj?.id || null,
        categoryName: prodCategory || 'Makanan',
        description: prodDesc,
        imageUrl: prodImg || null,
      });
      if (!res.success) {
        Alert.alert('Gagal', res.message || 'Periksa data menu');
        return;
      }
      ensureRecipeForProduct({
        menuId: editingProduct.id,
        menuName: prodName.trim(),
        sellingPrice: priceNum,
      });

      const existingRecipe = findRecipeForProduct(
        recipes,
        editingProduct.id,
        prodName.trim(),
        editingProduct.recipeId
      );
      if (prodStockMode === 'warehouse' && prodLinkedIngId) {
        const qtyNum = parseFloat(prodLinkedQty);
        const alreadyLinked = existingRecipe?.ingredients.some(
          (ri) => ri.invKey === prodLinkedIngId
        );
        if (!alreadyLinked && !isNaN(qtyNum) && qtyNum > 0) {
          await addExistingIngredientToRecipe(store.id, editingProduct.id, prodLinkedIngId, qtyNum);
        }
      } else if (
        prodStockMode === 'quick' &&
        (!existingRecipe || existingRecipe.ingredients.length === 0)
      ) {
        const initStock = parseFloat(prodInitialStock);
        if (!isNaN(initStock) && initStock >= 0) {
          await addNewIngredient({
            storeId: store.id,
            name: `Stok ${prodName.trim()}`,
            unit: 'pcs',
            cost: Math.max(100, Math.round((priceNum || 10000) * 0.5)),
            stock: initStock,
            targetRecipeKey: editingProduct.id,
            recipeQty: 1,
          });
        }
      }
    } else {
      const res = await addProduct(store.id, {
        name: prodName,
        price: priceNum,
        categoryId: catObj?.id || null,
        categoryName: prodCategory || 'Makanan',
        description: prodDesc,
        imageUrl: prodImg,
      });
      if (!res.success) {
        Alert.alert('Gagal', res.message || 'Periksa data menu');
        return;
      }
      if (res.product) {
        ensureRecipeForProduct({
          menuId: res.product.id,
          menuName: res.product.name,
          sellingPrice: res.product.price,
        });

        if (prodStockMode === 'warehouse' && prodLinkedIngId) {
          const qtyNum = parseFloat(prodLinkedQty);
          if (!isNaN(qtyNum) && qtyNum > 0) {
            await addExistingIngredientToRecipe(
              store.id,
              res.product.id,
              prodLinkedIngId,
              qtyNum
            );
          }
        } else if (prodStockMode === 'quick' && prodInitialStock.trim() !== '') {
          const initStock = parseFloat(prodInitialStock);
          if (!isNaN(initStock) && initStock >= 0) {
            await addNewIngredient({
              storeId: store.id,
              name: `Stok ${res.product.name}`,
              unit: 'pcs',
              cost: Math.max(100, Math.round((res.product.price || 10000) * 0.5)),
              stock: initStock,
              targetRecipeKey: res.product.id,
              recipeQty: 1,
            });
          }
        }
      }
    }
    setIsProductModalVisible(false);
  };

  const openNewIngModal = () => {
    setEditingIng(null);
    setIngName('');
    setIngUnit('g');
    setIngCost('50');
    setIngStock('1000');
    setIsIngModalVisible(true);
  };

  const openEditIngModal = (ing: Ingredient) => {
    setEditingIng(ing);
    setIngName(ing.name);
    setIngUnit(ing.unit);
    setIngCost(String(ing.cost));
    setIngStock(String(ing.stock));
    setIsIngModalVisible(true);
  };

  const handleSaveIng = async () => {
    const cost = parseFloat(ingCost);
    const stock = parseFloat(ingStock);
    if (editingIng) {
      const res = await updateIngredient(store.id, editingIng.id, {
        name: ingName,
        unit: ingUnit,
        cost,
        stock,
      });
      if (!res.success) {
        Alert.alert('Gagal', res.message || 'Cek input bahan');
        return;
      }
    } else {
      const res = await addNewIngredient({
        storeId: store.id,
        name: ingName,
        unit: ingUnit,
        cost,
        stock,
      });
      if (!res.success) {
        Alert.alert('Gagal', res.message || 'Cek input bahan');
        return;
      }
    }
    setIsIngModalVisible(false);
  };

  const openNewStaffModal = () => {
    setEditingStaff(null);
    setStaffName('');
    setStaffRole('cashier');
    setStaffPin('');
    setStaffEmail('');
    setIsStaffModalVisible(true);
  };

  const openEditStaffModal = (st: StaffMember) => {
    setEditingStaff(st);
    setStaffName(st.fullName);
    setStaffRole(st.role);
    setStaffPin(st.pinCode);
    setStaffEmail(st.email || '');
    setIsStaffModalVisible(true);
  };

  const handleSaveStaff = async () => {
    if (editingStaff) {
      const res = await updateStaffMember(editingStaff.id, {
        fullName: staffName,
        role: staffRole,
        pinCode: staffPin,
        email: staffEmail,
      });
      if (!res.success) {
        Alert.alert('Gagal', res.message || 'Periksa data staf');
        return;
      }
    } else {
      const res = await addStaffMember({
        fullName: staffName,
        role: staffRole,
        pinCode: staffPin,
        email: staffEmail,
      });
      if (!res.success) {
        Alert.alert('Gagal', res.message || 'Periksa data staf');
        return;
      }
      Alert.alert(
        'Staf Baru Berhasil Ditambahkan',
        `Nama: ${staffName.trim()}\nRole: ${staffRole.toUpperCase()}\nKode Toko: ${store.storeCode}\nPIN 4-Digit: ${staffPin.trim()}\n\nStaf bisa langsung ganti akun di perangkat ini via PIN, atau login di HP sendiri lewat tab "Gabung Staf" dengan Kode Toko & PIN di atas.`
      );
    }
    setIsStaffModalVisible(false);
  };

  const handleSaveStoreSettings = async () => {
    if (!storeName.trim()) {
      Alert.alert('Validasi', 'Nama warung / resto wajib diisi!');
      return;
    }
    const taxNum = parseFloat(storeTax);
    if (isNaN(taxNum) || taxNum < 0 || taxNum > 100) {
      Alert.alert('Validasi', 'Pajak PB1 harus antara 0 - 100%');
      return;
    }
    const res = await updateStoreProfile({
      name: storeName,
      tagline: storeTagline,
      logoInitials: storeInitials,
      address: storeAddress,
      phone: storePhone,
      taxRate: taxNum,
      qrisNmid: storeNmid,
    });
    if (res.success) {
      Alert.alert('Tersimpan', 'Profil warung & pengaturan berhasil diperbarui.');
    } else {
      Alert.alert('Gagal', res.message || 'Gagal menyimpan');
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bgCanvas }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Segmented Navigation */}
      <View
        style={[
          styles.tabBar,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        {(
          [
            { id: 'menu', label: 'Menu & Meja', icon: 'fast-food-outline' },
            { id: 'stok', label: 'Bahan', icon: 'cube-outline' },
            { id: 'staf', label: 'Staf & PIN', icon: 'people-outline' },
            { id: 'toko', label: 'Toko & Tema', icon: 'color-palette-outline' },
          ] as { id: ManageTab; label: string; icon: any }[]
        ).map((t) => {
          const active = tab === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              style={[
                styles.tabBtn,
                { backgroundColor: active ? theme.accent : 'transparent' },
              ]}
            >
              <Ionicons
                name={t.icon}
                size={14}
                color={active ? '#ffffff' : theme.textSecondary}
              />
              <Text
                style={[
                  styles.tabText,
                  { color: active ? '#ffffff' : theme.textSecondary },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* TAB 1: MENU, KATEGORI & MEJA */}
      {tab === 'menu' && (
        <>
          <View
            style={[
              styles.card,
              { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
            ]}
          >
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Daftar Menu ({products.length})
              </Text>
              <Pressable
                onPress={openNewProductModal}
                testID="btn-add-menu"
                accessibilityLabel="Menu Baru"
                style={[styles.addSmallBtn, { backgroundColor: theme.accent }]}
              >
                <Ionicons name="add" size={14} color="#fff" />
                <Text style={styles.addSmallBtnText}>Menu Baru</Text>
              </Pressable>
            </View>

            {products.map((p) => {
              const rec = findRecipeForProduct(recipes, p.id, p.name, p.recipeId);
              const maxPortions = rec ? calculateMaxPortions(rec, inventory) : 999;
              const isOut = maxPortions <= 0;
              return (
              <View
                key={p.id}
                style={[
                  styles.itemRow,
                  { backgroundColor: theme.bgSurface, borderColor: isOut ? theme.dangerBorder : theme.borderSubtle },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                    {p.name}
                  </Text>
                  <Text style={[styles.itemSub, { color: theme.textSecondary }]}>
                    {p.category} • {formatCurrency(p.price)}
                    {p.isAvailable === false ? ' • Nonaktif' : ''}
                  </Text>
                  <Text
                    style={[
                      styles.itemSub,
                      {
                        color: isOut
                          ? theme.dangerText
                          : maxPortions < 999
                          ? theme.accentText
                          : theme.textMuted,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {isOut
                      ? 'HABIS (Salah satu bahan gudang kosong)'
                      : maxPortions < 999
                      ? `Stok Gudang: ${maxPortions} porsi (${rec?.ingredients.length || 0} bahan)`
                      : 'Belum terhubung ke bahan gudang'}
                  </Text>
                </View>
                <View style={styles.rowActions}>
                  <Pressable
                    onPress={() =>
                      updateProduct(store.id, p.id, {
                        isAvailable: p.isAvailable === false,
                      })
                    }
                    style={[
                      styles.iconActionBtn,
                      { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
                    ]}
                  >
                    <Ionicons
                      name={p.isAvailable === false ? 'eye-off-outline' : 'eye-outline'}
                      size={14}
                      color={p.isAvailable === false ? theme.dangerText : theme.accentText}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => openEditProductModal(p)}
                    style={[
                      styles.iconActionBtn,
                      { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
                    ]}
                  >
                    <Ionicons name="create-outline" size={14} color={theme.infoText} />
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      Alert.alert('Hapus Menu', `Hapus "${p.name}"?`, [
                        { text: 'Batal', style: 'cancel' },
                        {
                          text: 'Hapus',
                          style: 'destructive',
                          onPress: async () => {
                          const res = await deleteProduct(store.id, p.id);
                          if (res.success) removeRecipeForProduct(p.id);
                        },
                        },
                      ])
                    }
                    style={[
                      styles.iconActionBtn,
                      { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
                    ]}
                  >
                    <Ionicons name="trash-outline" size={14} color={theme.dangerText} />
                  </Pressable>
                </View>
              </View>
              );
            })}
          </View>

          {/* Kategori */}
          <View
            style={[
              styles.card,
              { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Kategori Menu ({categories.length})
            </Text>
            <View style={styles.inlineAddRow}>
              <TextInput
                style={[
                  styles.inlineInput,
                  {
                    backgroundColor: theme.bgInput,
                    borderColor: theme.borderMedium,
                    color: theme.textPrimary,
                  },
                ]}
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                placeholder="Tambah kategori (cth: Snack)"
                placeholderTextColor={theme.textMuted}
              />
              <Pressable
                onPress={async () => {
                  const res = await addCategory(store.id, newCategoryName);
                  if (res.success) setNewCategoryName('');
                  else if (res.message) Alert.alert('Gagal', res.message);
                }}
                style={[styles.inlineBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={styles.inlineBtnText}>Tambah</Text>
              </Pressable>
            </View>
            <View style={styles.chipsWrap}>
              {categories.map((c) => (
                <View
                  key={c.id}
                  style={[
                    styles.tagChip,
                    { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                  ]}
                >
                  <Text style={[styles.tagChipText, { color: theme.textPrimary }]}>
                    {c.name}
                  </Text>
                  <Pressable onPress={() => deleteCategory(store.id, c.id)}>
                    <Ionicons name="close-circle" size={14} color={theme.danger} />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>

          {/* Meja */}
          <View
            style={[
              styles.card,
              { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Daftar Meja & Takeaway ({tables.length})
            </Text>
            <View style={styles.inlineAddRow}>
              <TextInput
                style={[
                  styles.inlineInput,
                  {
                    backgroundColor: theme.bgInput,
                    borderColor: theme.borderMedium,
                    color: theme.textPrimary,
                  },
                ]}
                value={newTableName}
                onChangeText={setNewTableName}
                placeholder="Nama meja (cth: Meja 06 / VIP)"
                placeholderTextColor={theme.textMuted}
              />
              <Pressable
                onPress={async () => {
                  const res = await addTable(
                    store.id,
                    newTableName,
                    newTableName.toLowerCase().includes('takeaway')
                  );
                  if (res.success) setNewTableName('');
                  else if (res.message) Alert.alert('Gagal', res.message);
                }}
                style={[styles.inlineBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={styles.inlineBtnText}>Tambah</Text>
              </Pressable>
            </View>
            <View style={styles.chipsWrap}>
              {tables.map((t) => (
                <View
                  key={t.id}
                  style={[
                    styles.tagChip,
                    { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                  ]}
                >
                  <Text style={[styles.tagChipText, { color: theme.textPrimary }]}>
                    {t.name}
                  </Text>
                  <Pressable onPress={() => deleteTable(store.id, t.id)}>
                    <Ionicons name="close-circle" size={14} color={theme.danger} />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        </>
      )}

      {/* TAB 2: BAHAN BAKU */}
      {tab === 'stok' && (
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Gudang Bahan Baku ({Object.keys(inventory).length})
            </Text>
            <Pressable
              onPress={openNewIngModal}
              style={[styles.addSmallBtn, { backgroundColor: theme.accent }]}
            >
              <Ionicons name="add" size={14} color="#fff" />
              <Text style={styles.addSmallBtnText}>Bahan Baru</Text>
            </Pressable>
          </View>

          {Object.values(inventory).map((ing) => (
            <View
              key={ing.id}
              style={[
                styles.itemRow,
                { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                  {ing.name}
                </Text>
                <Text style={[styles.itemSub, { color: theme.textSecondary }]}>
                  Stok: {ing.stock} {ing.unit} • Harga: {formatCurrency(ing.cost)}/{ing.unit}
                </Text>
              </View>
              <View style={styles.rowActions}>
                <Pressable
                  onPress={() => restockSingle(store.id, ing.id, 500)}
                  style={[
                    styles.iconActionBtn,
                    { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                  ]}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: theme.accentText }}>
                    +500
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => openEditIngModal(ing)}
                  style={[
                    styles.iconActionBtn,
                    { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
                  ]}
                >
                  <Ionicons name="create-outline" size={14} color={theme.infoText} />
                </Pressable>
                <Pressable
                  onPress={() =>
                    Alert.alert('Hapus Bahan', `Hapus "${ing.name}" dari gudang & resep?`, [
                      { text: 'Batal', style: 'cancel' },
                      {
                        text: 'Hapus',
                        style: 'destructive',
                        onPress: () => deleteIngredient(store.id, ing.id),
                      },
                    ])
                  }
                  style={[
                    styles.iconActionBtn,
                    { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
                  ]}
                >
                  <Ionicons name="trash-outline" size={14} color={theme.dangerText} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* TAB 3: KARYAWAN & PIN */}
      {tab === 'staf' && (
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
          ]}
        >
          <View
            style={[
              styles.storeCodeBanner,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
            ]}
          >
            <View>
              <Text style={[styles.storeCodeLabel, { color: theme.accentText }]}>
                KODE TOKO UNTUK LOGIN STAF DI HP LAIN
              </Text>
              <Text style={[styles.storeCodeValue, { color: theme.textPrimary }]}>
                {store.storeCode}
              </Text>
            </View>
            <Ionicons name="key-outline" size={24} color={theme.accentText} />
          </View>

          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Daftar Staf & Role ({staffList.length})
            </Text>
            <Pressable
              onPress={openNewStaffModal}
              style={[styles.addSmallBtn, { backgroundColor: theme.accent }]}
            >
              <Ionicons name="person-add-outline" size={13} color="#fff" />
              <Text style={styles.addSmallBtnText}>Tambah Staf</Text>
            </Pressable>
          </View>

          {staffList.map((st) => (
            <View
              key={st.id}
              style={[
                styles.itemRow,
                { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                  {st.fullName}
                </Text>
                <Text style={[styles.itemSub, { color: theme.textSecondary }]}>
                  Role: {st.role.toUpperCase()} • PIN: {st.pinCode}
                  {st.email ? ` • ${st.email}` : ''}
                </Text>
              </View>
              <View style={styles.rowActions}>
                <Pressable
                  onPress={() => openEditStaffModal(st)}
                  style={[
                    styles.iconActionBtn,
                    { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
                  ]}
                >
                  <Ionicons name="create-outline" size={14} color={theme.infoText} />
                </Pressable>
                <Pressable
                  onPress={() =>
                    Alert.alert('Hapus Staf', `Hapus akses "${st.fullName}"?`, [
                      { text: 'Batal', style: 'cancel' },
                      {
                        text: 'Hapus',
                        style: 'destructive',
                        onPress: async () => {
                          const r = await deleteStaffMember(st.id);
                          if (!r.success && r.message) Alert.alert('Info', r.message);
                        },
                      },
                    ])
                  }
                  style={[
                    styles.iconActionBtn,
                    { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
                  ]}
                >
                  <Ionicons name="trash-outline" size={14} color={theme.dangerText} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* TAB 4: PROFIL WARUNG & TEMA */}
      {tab === 'toko' && (
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Tampilan & Warna Tema
          </Text>

          <View
            style={[
              styles.modeToggleRow,
              { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
            ]}
          >
            <View>
              <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                Mode Gelap (Dark Mode)
              </Text>
              <Text style={[styles.itemSub, { color: theme.textSecondary }]}>
                Nyaman untuk kasir & dapur di ruangan redup
              </Text>
            </View>
            <Switch
              value={colorMode === 'dark'}
              onValueChange={(v) => setColorMode(v ? 'dark' : 'light')}
              trackColor={{ true: theme.accent, false: theme.borderMedium }}
            />
          </View>

          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
            Pilih Warna Aksen Brand
          </Text>
          <View style={styles.accentRow}>
            {ACCENT_PRESETS.map((preset) => {
              const selected =
                store.accentColor.toLowerCase() === preset.hex.toLowerCase();
              return (
                <Pressable
                  key={preset.id}
                  onPress={() => updateStoreProfile({ accentColor: preset.hex })}
                  style={[
                    styles.accentCircle,
                    {
                      backgroundColor: preset.hex,
                      borderColor: selected ? '#ffffff' : 'transparent',
                      borderWidth: selected ? 3 : 0,
                    },
                  ]}
                >
                  {selected && <Ionicons name="checkmark" size={16} color="#fff" />}
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.sectionTitle, { color: theme.textPrimary, marginTop: 8 }]}>
            Profil & Branding Warung
          </Text>

          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Nama Warung</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.bgInput,
                borderColor: theme.borderMedium,
                color: theme.textPrimary,
              },
            ]}
            value={storeName}
            onChangeText={setStoreName}
          />

          <View style={styles.twoColRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Inisial Logo
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.bgInput,
                    borderColor: theme.borderMedium,
                    color: theme.textPrimary,
                  },
                ]}
                value={storeInitials}
                onChangeText={setStoreInitials}
                maxLength={3}
                autoCapitalize="characters"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Pajak PB1 (%)
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.bgInput,
                    borderColor: theme.borderMedium,
                    color: theme.textPrimary,
                  },
                ]}
                value={storeTax}
                onChangeText={setStoreTax}
                keyboardType="numeric"
              />
            </View>
          </View>

          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Tagline Struk</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.bgInput,
                borderColor: theme.borderMedium,
                color: theme.textPrimary,
              },
            ]}
            value={storeTagline}
            onChangeText={setStoreTagline}
          />

          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Alamat Warung</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.bgInput,
                borderColor: theme.borderMedium,
                color: theme.textPrimary,
              },
            ]}
            value={storeAddress}
            onChangeText={setStoreAddress}
            placeholder="Jl. Merdeka No. 12"
            placeholderTextColor={theme.textMuted}
          />

          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>No. Telepon & NMID QRIS</Text>
          <View style={styles.twoColRow}>
            <TextInput
              style={[
                styles.input,
                {
                  flex: 1,
                  backgroundColor: theme.bgInput,
                  borderColor: theme.borderMedium,
                  color: theme.textPrimary,
                },
              ]}
              value={storePhone}
              onChangeText={setStorePhone}
              placeholder="0812..."
              placeholderTextColor={theme.textMuted}
            />
            <TextInput
              style={[
                styles.input,
                {
                  flex: 1,
                  backgroundColor: theme.bgInput,
                  borderColor: theme.borderMedium,
                  color: theme.textPrimary,
                },
              ]}
              value={storeNmid}
              onChangeText={setStoreNmid}
              placeholder="NMID QRIS"
              placeholderTextColor={theme.textMuted}
            />
          </View>

          <Pressable
            onPress={handleSaveStoreSettings}
            style={[styles.primarySaveBtn, { backgroundColor: theme.accent }]}
          >
            <Text style={styles.primarySaveText}>Simpan Profil & Pengaturan</Text>
          </Pressable>

          {/* Keamanan Akun (Hapus Akun Mandiri) */}
          <View
            style={{
              marginTop: 18,
              paddingTop: 14,
              borderTopWidth: 1,
              borderTopColor: theme.borderSubtle,
              gap: 10,
            }}
          >
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Keamanan Akun
            </Text>

            <Pressable
              onPress={() =>
                showConfirm({
                  title: 'Hapus Akun & Data Permanen?',
                  message:
                    'Tindakan ini akan menghapus akun Owner beserta seluruh data warung (menu, bahan baku, resep HPP, transaksi, dan shift) secara PERMANEN dan tidak dapat dibatalkan.',
                  confirmText: 'Ya, Hapus Permanen',
                  cancelText: 'Batal',
                  destructive: true,
                  onConfirm: async () => {
                    const res = await deleteMyAccount();
                    if (!res.success) {
                      showAlert('Gagal Menghapus Akun', res.message || 'Silakan coba lagi.');
                    } else {
                      showAlert('Akun Dihapus', res.message || 'Akun berhasil dihapus.');
                    }
                  },
                })
              }
              style={[
                styles.secondaryActionBtn,
                {
                  backgroundColor: theme.dangerSoft,
                  borderColor: theme.dangerBorder,
                },
              ]}
            >
              <Ionicons name="trash-outline" size={16} color={theme.dangerText} />
              <Text style={[styles.secondaryActionText, { color: theme.dangerText }]}>
                Hapus Akun &amp; Data Saya
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* MODAL CRUD MENU */}
      <Modal
        visible={isProductModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsProductModalVisible(false)}
      >
        <View style={[styles.overlay, { backgroundColor: theme.overlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
            ]}
          >
            <View style={[styles.modalHeader, { borderBottomColor: theme.borderSubtle }]}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                {editingProduct ? 'Edit Menu' : 'Tambah Menu Baru'}
              </Text>
              <Pressable onPress={() => setIsProductModalVisible(false)}>
                <Ionicons name="close" size={20} color={theme.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: 460 }}
            >
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Nama Menu</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.bgInput,
                  borderColor: theme.borderMedium,
                  color: theme.textPrimary,
                },
              ]}
              value={prodName}
              onChangeText={setProdName}
              testID="input-prod-name"
              accessibilityLabel="Nama Menu"
              placeholder="Contoh: Soto Ayam Lamongan"
              placeholderTextColor={theme.textMuted}
            />

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Harga Jual (Rp)</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.bgInput,
                  borderColor: theme.borderMedium,
                  color: theme.textPrimary,
                },
              ]}
              value={prodPrice}
              onChangeText={setProdPrice}
              keyboardType="numeric"
              testID="input-prod-price"
              accessibilityLabel="Harga Jual"
              placeholder="20000"
              placeholderTextColor={theme.textMuted}
            />

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Kategori</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {categories.map((c) => {
                  const sel = prodCategory === c.name;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setProdCategory(c.name)}
                      style={[
                        styles.unitPickBtn,
                        {
                          backgroundColor: sel ? theme.accent : theme.bgSurface,
                          borderColor: sel ? theme.accent : theme.borderSubtle,
                        },
                      ]}
                    >
                      <Text style={{ color: sel ? '#fff' : theme.textSecondary, fontSize: 11, fontWeight: '700' }}>
                        {c.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>URL Gambar (Opsional)</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.bgInput,
                  borderColor: theme.borderMedium,
                  color: theme.textPrimary,
                },
              ]}
              value={prodImg}
              onChangeText={setProdImg}
              placeholder="https://..."
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
            />

            {/* Koneksi Stok & Gudang (Resep BOM) */}
            <View
              style={[
                styles.stockLinkBox,
                { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
              ]}
            >
              <Text style={[styles.stockLinkTitle, { color: theme.textPrimary }]}>
                Jumlah Stok &amp; Koneksi Gudang
              </Text>
              <Text style={[styles.stockLinkSub, { color: theme.textSecondary }]}>
                Stok menu otomatis berkurang saat terjual dan langsung berstatus HABIS di Kasir jika salah satu bahan gudang kosong.
              </Text>

              <View style={styles.twoColRow}>
                <Pressable
                  onPress={() => setProdStockMode('quick')}
                  style={[
                    styles.unitPickBtn,
                    {
                      flex: 1,
                      alignItems: 'center',
                      backgroundColor: prodStockMode === 'quick' ? theme.accent : theme.bgCard,
                      borderColor: prodStockMode === 'quick' ? theme.accent : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: prodStockMode === 'quick' ? '#fff' : theme.textSecondary,
                      fontSize: 10,
                      fontWeight: '700',
                    }}
                  >
                    Stok Porsi ke Gudang
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setProdStockMode('warehouse')}
                  style={[
                    styles.unitPickBtn,
                    {
                      flex: 1,
                      alignItems: 'center',
                      backgroundColor: prodStockMode === 'warehouse' ? theme.accent : theme.bgCard,
                      borderColor: prodStockMode === 'warehouse' ? theme.accent : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: prodStockMode === 'warehouse' ? '#fff' : theme.textSecondary,
                      fontSize: 10,
                      fontWeight: '700',
                    }}
                  >
                    Pakai Bahan Gudang
                  </Text>
                </Pressable>
              </View>

              {prodStockMode === 'quick' ? (
                <View style={{ gap: 4 }}>
                  <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                    Jumlah Stok Awal (Porsi — otomatis masuk Gudang)
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.bgInput,
                        borderColor: theme.borderMedium,
                        color: theme.textPrimary,
                      },
                    ]}
                    value={prodInitialStock}
                    onChangeText={setProdInitialStock}
                    keyboardType="numeric"
                    testID="input-prod-stock"
                    accessibilityLabel="Jumlah Stok Awal"
                    placeholder="Contoh: 20"
                    placeholderTextColor={theme.textMuted}
                  />
                </View>
              ) : (
                <View style={{ gap: 6 }}>
                  <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                    Pilih Bahan Utama dari Gudang:
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {Object.values(inventory).map((ing) => {
                        const sel = prodLinkedIngId === ing.id;
                        const isZero = ing.stock <= 0;
                        return (
                          <Pressable
                            key={ing.id}
                            onPress={() => setProdLinkedIngId(ing.id)}
                            style={[
                              styles.unitPickBtn,
                              {
                                backgroundColor: sel
                                  ? isZero
                                    ? theme.danger
                                    : theme.accent
                                  : theme.bgCard,
                                borderColor: sel
                                  ? isZero
                                    ? theme.danger
                                    : theme.accent
                                  : isZero
                                  ? theme.dangerBorder
                                  : theme.borderSubtle,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                color: sel
                                  ? '#fff'
                                  : isZero
                                  ? theme.dangerText
                                  : theme.textSecondary,
                                fontSize: 10,
                                fontWeight: '700',
                              }}
                            >
                              {ing.name} ({isZero ? 'HABIS' : `${ing.stock} ${ing.unit}`})
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </ScrollView>

                  {prodLinkedIngId && inventory[prodLinkedIngId] ? (
                    <View style={{ gap: 4 }}>
                      <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                        Takaran per Porsi ({inventory[prodLinkedIngId].unit}):
                      </Text>
                      <TextInput
                        style={[
                          styles.input,
                          {
                            backgroundColor: theme.bgInput,
                            borderColor: theme.borderMedium,
                            color: theme.textPrimary,
                          },
                        ]}
                        value={prodLinkedQty}
                        onChangeText={setProdLinkedQty}
                        keyboardType="numeric"
                        placeholder="100"
                        placeholderTextColor={theme.textMuted}
                      />
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: '700',
                          color:
                            inventory[prodLinkedIngId].stock < (parseFloat(prodLinkedQty) || 1)
                              ? theme.dangerText
                              : theme.accentText,
                        }}
                      >
                        {inventory[prodLinkedIngId].stock < (parseFloat(prodLinkedQty) || 1)
                          ? `Peringatan: Stok ${inventory[prodLinkedIngId].name} di gudang habis/kurang — menu akan berstatus HABIS di Kasir.`
                          : `Estimasi tersedia: ${Math.floor(
                              inventory[prodLinkedIngId].stock /
                                Math.max(1, parseFloat(prodLinkedQty) || 1)
                            )} porsi (bahan tambahan bisa dilengkapi di tab HPP)`}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </View>

            <Pressable
              onPress={handleSaveProduct}
              testID="btn-save-product"
              accessibilityLabel="Simpan Menu"
              style={[styles.primarySaveBtn, { backgroundColor: theme.accent }]}
            >
              <Text style={styles.primarySaveText}>Simpan Menu</Text>
            </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL CRUD BAHAN */}
      <Modal
        visible={isIngModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsIngModalVisible(false)}
      >
        <View style={[styles.overlay, { backgroundColor: theme.overlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
            ]}
          >
            <View style={[styles.modalHeader, { borderBottomColor: theme.borderSubtle }]}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                {editingIng ? 'Edit Bahan Baku' : 'Tambah Bahan Baku'}
              </Text>
              <Pressable onPress={() => setIsIngModalVisible(false)}>
                <Ionicons name="close" size={20} color={theme.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: 460 }}
            >
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Nama Bahan</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.bgInput,
                  borderColor: theme.borderMedium,
                  color: theme.textPrimary,
                },
              ]}
              value={ingName}
              onChangeText={setIngName}
            />

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Satuan</Text>
            <View style={styles.twoColRow}>
              {(['g', 'ml', 'pcs', 'kg', 'liter'] as UnitType[]).map((u) => (
                <Pressable
                  key={u}
                  onPress={() => setIngUnit(u)}
                  style={[
                    styles.unitPickBtn,
                    {
                      flex: 1,
                      alignItems: 'center',
                      backgroundColor: ingUnit === u ? theme.accent : theme.bgSurface,
                      borderColor: ingUnit === u ? theme.accent : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text style={{ color: ingUnit === u ? '#fff' : theme.textSecondary, fontSize: 11, fontWeight: '700' }}>
                    {u}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.twoColRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Harga/{ingUnit}</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.bgInput,
                      borderColor: theme.borderMedium,
                      color: theme.textPrimary,
                    },
                  ]}
                  value={ingCost}
                  onChangeText={setIngCost}
                  keyboardType="numeric"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Stok ({ingUnit})</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.bgInput,
                      borderColor: theme.borderMedium,
                      color: theme.textPrimary,
                    },
                  ]}
                  value={ingStock}
                  onChangeText={setIngStock}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <Pressable
              onPress={handleSaveIng}
              style={[styles.primarySaveBtn, { backgroundColor: theme.accent }]}
            >
              <Text style={styles.primarySaveText}>Simpan Bahan</Text>
            </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL CRUD STAF */}
      <Modal
        visible={isStaffModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsStaffModalVisible(false)}
      >
        <View style={[styles.overlay, { backgroundColor: theme.overlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
            ]}
          >
            <View style={[styles.modalHeader, { borderBottomColor: theme.borderSubtle }]}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                {editingStaff ? 'Edit Staf' : 'Tambah Staf Baru'}
              </Text>
              <Pressable onPress={() => setIsStaffModalVisible(false)}>
                <Ionicons name="close" size={20} color={theme.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: 460 }}
            >
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Nama Lengkap</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.bgInput,
                  borderColor: theme.borderMedium,
                  color: theme.textPrimary,
                },
              ]}
              value={staffName}
              onChangeText={setStaffName}
              placeholder="Contoh: Budi Kasir"
              placeholderTextColor={theme.textMuted}
            />

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Role Akses</Text>
            <View style={styles.twoColRow}>
              {(
                [
                  { id: 'cashier', label: 'Kasir' },
                  { id: 'kitchen', label: 'Dapur' },
                  { id: 'owner', label: 'Owner' },
                ] as { id: StaffRole; label: string }[]
              ).map((r) => (
                <Pressable
                  key={r.id}
                  onPress={() => setStaffRole(r.id)}
                  style={[
                    styles.unitPickBtn,
                    {
                      flex: 1,
                      alignItems: 'center',
                      backgroundColor: staffRole === r.id ? theme.accent : theme.bgSurface,
                      borderColor: staffRole === r.id ? theme.accent : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: staffRole === r.id ? '#fff' : theme.textSecondary,
                      fontSize: 11,
                      fontWeight: '700',
                    }}
                  >
                    {r.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>PIN 4 Digit</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.bgInput,
                  borderColor: theme.borderMedium,
                  color: theme.textPrimary,
                },
              ]}
              value={staffPin}
              onChangeText={setStaffPin}
              keyboardType="numeric"
              maxLength={4}
              placeholder="1111"
              placeholderTextColor={theme.textMuted}
            />

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Email Staf (Opsional, untuk login di HP lain)
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.bgInput,
                  borderColor: theme.borderMedium,
                  color: theme.textPrimary,
                },
              ]}
              value={staffEmail}
              onChangeText={setStaffEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="kasir@warung.com"
              placeholderTextColor={theme.textMuted}
            />

            <Pressable
              onPress={handleSaveStaff}
              style={[styles.primarySaveBtn, { backgroundColor: theme.accent }]}
            >
              <Text style={styles.primarySaveText}>Simpan Staf</Text>
            </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 40,
    maxWidth: 800,
    width: '100%',
    alignSelf: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabText: {
    fontSize: 10,
    fontWeight: '800',
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  addSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addSmallBtnText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  itemRow: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  itemSub: {
    fontSize: 10,
    marginTop: 2,
  },
  rowActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconActionBtn: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineAddRow: {
    flexDirection: 'row',
    gap: 8,
  },
  inlineInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
  },
  inlineBtn: {
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  tagChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  storeCodeBanner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  storeCodeLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  storeCodeValue: {
    fontSize: 20,
    fontWeight: '900',
    fontFamily: 'monospace',
    letterSpacing: 3,
    marginTop: 2,
  },
  modeToggleRow: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  accentRow: {
    flexDirection: 'row',
    gap: 10,
  },
  accentCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 8,
  },
  primarySaveBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  primarySaveText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingBottom: 8,
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  unitPickBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  secondaryActionBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryActionText: {
    fontSize: 12,
    fontWeight: '800',
  },
  stockLinkBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8,
    marginTop: 8,
    marginBottom: 4,
  },
  stockLinkTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  stockLinkSub: {
    fontSize: 10,
    lineHeight: 14,
  },
});
