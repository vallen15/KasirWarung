import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useInventoryStore } from '../store/useInventoryStore';
import { usePosStore } from '../store/usePosStore';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../hooks/useTheme';
import { MetricCard } from '../components/common/MetricCard';
import { RecipeIngredientRow } from '../components/hpp/RecipeIngredientRow';
import { InventoryStockChips } from '../components/hpp/InventoryStockChips';
import { AddIngredientModal } from '../components/hpp/AddIngredientModal';
import {
  calculateMaxPortions,
  calculateRecipeHpp,
  calculateSuggestedSellingPrice,
} from '../utils/hppEngine';
import { formatCurrency } from '../utils/formatters';
import { RecipeItem, UnitType } from '../types/inventory.types';
import { analyzeHppAndShoppingAI } from '../services/aiAssistantService';

export const HppCalculatorScreen: React.FC = () => {
  const theme = useTheme();
  const store = useAuthStore((s) => s.store);
  const syncProductPriceLocal = usePosStore((s) => s.syncProductPriceLocal);
  const completedOrders = usePosStore((s) => s.completedOrders);
  const {
    inventory,
    recipes,
    activeRecipeKey,
    stockMutations,
    setActiveRecipeKey,
    updateRecipeSellingPrice,
    updateRecipeIngredientQty,
    addNewIngredient,
    addExistingIngredientToRecipe,
    removeRecipeIngredient,
    restockAll,
  } = useInventoryStore();

  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [isAttachModalVisible, setIsAttachModalVisible] = useState(false);
  const [selectedExistingId, setSelectedExistingId] = useState('');
  const [existingQtyText, setExistingQtyText] = useState('10');
  const [targetMarginText, setTargetMarginText] = useState('50');

  const recipeKeys = Object.keys(recipes);
  const activeRecipe = recipes[activeRecipeKey] || recipes[recipeKeys[0]];
  const { totalHpp, grossProfit, grossMarginPercent } = activeRecipe
    ? calculateRecipeHpp(activeRecipe, inventory)
    : { totalHpp: 0, grossProfit: 0, grossMarginPercent: 0 };

  const maxPortions = activeRecipe ? calculateMaxPortions(activeRecipe, inventory) : 0;
  const targetMarginNum = parseFloat(targetMarginText) || 50;
  const suggestedPrice = calculateSuggestedSellingPrice(totalHpp, targetMarginNum);

  const aiHppAnalysis = useMemo(
    () =>
      analyzeHppAndShoppingAI({
        activeRecipe,
        inventory,
        recipes,
        completedOrders,
      }),
    [activeRecipe, inventory, recipes, completedOrders]
  );

  const handleUpdateQty = async (index: number, newQty: number) => {
    if (!store || !activeRecipe) return;
    const res = await updateRecipeIngredientQty(store.id, activeRecipe.id, index, newQty);
    if (!res.success && res.message) {
      Alert.alert('Peringatan Validasi (AC-1.1)', res.message);
    }
  };

  const handleRemoveIngredient = async (index: number) => {
    if (!store || !activeRecipe) return;
    const res = await removeRecipeIngredient(store.id, activeRecipe.id, index);
    if (!res.success && res.message) {
      Alert.alert('Gagal Menghapus', res.message);
    }
  };

  const handleApplySuggestedPrice = async () => {
    if (!store || !activeRecipe || suggestedPrice <= 0) return;
    const res = await updateRecipeSellingPrice(store.id, activeRecipe.id, suggestedPrice);
    if (res.success) {
      syncProductPriceLocal(activeRecipe.menuId, suggestedPrice);
      Alert.alert(
        'Harga Jual Diperbarui',
        `Harga jual "${activeRecipe.menuName}" diperbarui menjadi ${formatCurrency(suggestedPrice)} (Target margin ~${targetMarginNum}%).`
      );
    } else if (res.message) {
      Alert.alert('Gagal', res.message);
    }
  };

  const handleSaveNewIngredient = async (params: {
    name: string;
    unit: UnitType;
    cost: number;
    stock: number;
    recipeQty: number;
  }) => {
    if (!store) return { success: false, message: 'Toko belum dimuat' };
    return await addNewIngredient({
      ...params,
      storeId: store.id,
      targetRecipeKey: activeRecipe?.id,
    });
  };

  const handleAttachExisting = async () => {
    if (!store || !activeRecipe || !selectedExistingId) return;
    const qty = parseFloat(existingQtyText);
    const res = await addExistingIngredientToRecipe(
      store.id,
      activeRecipe.id,
      selectedExistingId,
      qty
    );
    if (res.success) {
      setIsAttachModalVisible(false);
    } else {
      Alert.alert('Gagal', res.message || 'Periksa input takaran');
    }
  };

  const availableExistingIngredients = Object.values(inventory).filter(
    (ing) => !activeRecipe?.ingredients.some((ri) => ri.invKey === ing.id)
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
        <View style={styles.headerTitleRow}>
          <View style={styles.titleWithIcon}>
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <Ionicons name="calculator-outline" size={18} color={theme.accentText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.title, { color: theme.textPrimary }]}
                accessibilityLabel="Kalkulator HPP & Resep Bahan Baku"
              >
                Kalkulator HPP & Resep
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Food Costing, Bill of Materials (BOM) & Margin Laba
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => setIsAddModalVisible(true)}
            accessible={true}
            accessibilityLabel="+ Bahan Baru"
            testID="btn-add-ingredient"
            style={({ pressed }) => [
              styles.addBtn,
              { backgroundColor: pressed ? theme.accentDark : theme.accent },
            ]}
          >
            <Ionicons name="add" size={14} color="#ffffff" style={{ marginRight: 2 }} />
            <Text style={styles.addBtnText}>Bahan Baru</Text>
          </Pressable>
        </View>

        <View style={[styles.menuSelector, { borderTopColor: theme.borderSubtle }]}>
          <Text style={[styles.menuSelectorLabel, { color: theme.textSecondary }]}>
            Pilih Menu Resep:
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.menuChipScroll}
          >
            {recipeKeys.map((key) => {
              const rec = recipes[key];
              const isSelected = activeRecipe?.id === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setActiveRecipeKey(key)}
                  accessible={true}
                  accessibilityLabel={rec.menuName}
                  style={[
                    styles.menuChip,
                    {
                      backgroundColor: isSelected ? theme.accent : theme.bgSurface,
                      borderColor: isSelected ? theme.accent : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.menuChipText,
                      { color: isSelected ? '#ffffff' : theme.textSecondary },
                    ]}
                  >
                    {rec.menuName}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {activeRecipe ? (
        <>
          <View style={styles.kpiRow}>
            <MetricCard
              label="Total HPP (Modal)"
              value={formatCurrency(totalHpp)}
              variant="amber"
              accessibilityLabel={formatCurrency(totalHpp)}
            />
            <MetricCard
              label="Harga Jual"
              value={formatCurrency(activeRecipe.sellingPrice)}
              variant="default"
            />
            <MetricCard
              label="Gross Margin"
              value={`${grossMarginPercent.toFixed(1)}%`}
              variant={grossMarginPercent < 0 ? 'rose' : 'emerald'}
              accessibilityLabel={`${grossMarginPercent.toFixed(1)}%`}
            />
          </View>

          {/* Ringkasan Laba Kotor & Kapasitas Porsi */}
          <View
            style={[
              styles.profitBar,
              { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
            ]}
          >
            <View style={styles.profitCol}>
              <Text style={[styles.profitLabel, { color: theme.textSecondary }]}>
                Laba Kotor / Porsi
              </Text>
              <Text
                style={[
                  styles.profitVal,
                  { color: grossProfit >= 0 ? theme.accentText : theme.dangerText },
                ]}
              >
                {formatCurrency(grossProfit)}
              </Text>
            </View>
            <View style={[styles.vDivider, { backgroundColor: theme.borderSubtle }]} />
            <View style={styles.profitCol}>
              <Text style={[styles.profitLabel, { color: theme.textSecondary }]}>
                Kapasitas Stok Gudang
              </Text>
              <Text
                style={[
                  styles.profitVal,
                  { color: maxPortions <= 5 ? theme.dangerText : theme.infoText },
                ]}
              >
                {maxPortions >= 999 ? 'Belum Ada Resep' : `${maxPortions} Porsi Tersedia`}
              </Text>
            </View>
          </View>

          {/* Simulasi Target Margin -> Saran Harga Jual */}
          <View
            style={[
              styles.simCard,
              { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
            ]}
          >
            <View style={styles.simHeader}>
              <Ionicons name="trending-up-outline" size={15} color={theme.infoText} />
              <Text style={[styles.simTitle, { color: theme.textPrimary }]}>
                Simulasi Target Margin & Rekomendasi Harga Jual
              </Text>
            </View>

            <View style={styles.presetRow}>
              {['40', '50', '60', '70'].map((pct) => {
                const active = targetMarginText === pct;
                return (
                  <Pressable
                    key={pct}
                    onPress={() => setTargetMarginText(pct)}
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: active ? theme.info : theme.bgSurface,
                        borderColor: active ? theme.info : theme.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        { color: active ? '#ffffff' : theme.textSecondary },
                      ]}
                    >
                      {pct}%
                    </Text>
                  </Pressable>
                );
              })}
              <TextInput
                style={[
                  styles.customMarginInput,
                  {
                    backgroundColor: theme.bgInput,
                    borderColor: theme.borderMedium,
                    color: theme.textPrimary,
                  },
                ]}
                keyboardType="numeric"
                value={targetMarginText}
                onChangeText={setTargetMarginText}
                placeholder="50"
                placeholderTextColor={theme.textMuted}
              />
            </View>

            <View
              style={[
                styles.simResultRow,
                { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.simResultLabel, { color: theme.textSecondary }]}>
                  Saran Harga Jual (Margin {targetMarginNum}%):
                </Text>
                <Text style={[styles.simResultPrice, { color: theme.accentText }]}>
                  {formatCurrency(suggestedPrice)}
                </Text>
              </View>
              <Pressable
                onPress={handleApplySuggestedPrice}
                disabled={suggestedPrice <= 0}
                style={[
                  styles.applyPriceBtn,
                  { backgroundColor: theme.accent, opacity: suggestedPrice <= 0 ? 0.5 : 1 },
                ]}
              >
                <Text style={styles.applyPriceText}>Terapkan Harga</Text>
              </Pressable>
            </View>
          </View>

          <View
            style={[
              styles.bomCard,
              { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
            ]}
          >
            <View style={styles.bomHeader}>
              <Text style={[styles.bomTitle, { color: theme.textPrimary }]} numberOfLines={1}>
                Resep: {activeRecipe.menuName}
              </Text>
              <Pressable
                onPress={() => {
                  setSelectedExistingId(availableExistingIngredients[0]?.id || '');
                  setIsAttachModalVisible(true);
                }}
                style={[
                  styles.attachBtn,
                  { backgroundColor: theme.infoSoft, borderColor: theme.infoBorder },
                ]}
              >
                <Ionicons name="link-outline" size={12} color={theme.infoText} />
                <Text style={[styles.attachBtnText, { color: theme.infoText }]}>
                  + Dari Gudang
                </Text>
              </Pressable>
            </View>

            <View style={styles.bomList}>
              {activeRecipe.ingredients.length === 0 ? (
                <Text style={[styles.emptyRecipeText, { color: theme.textMuted }]}>
                  Belum ada komposisi bahan baku untuk menu ini.
                </Text>
              ) : (
                activeRecipe.ingredients.map((item: RecipeItem, idx: number) => {
                  const ing = inventory[item.invKey];
                  if (!ing) return null;
                  return (
                    <RecipeIngredientRow
                      key={item.invKey + idx}
                      ingredient={ing}
                      qty={item.qty}
                      onUpdateQty={(newQty: number) => handleUpdateQty(idx, newQty)}
                      onRemove={() => handleRemoveIngredient(idx)}
                    />
                  );
                })
              )}
            </View>

            <View
              style={[
                styles.syncNotice,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <Ionicons name="checkmark-circle-outline" size={15} color={theme.accentText} />
              <Text style={[styles.syncNoticeText, { color: theme.accentText }]}>
                Perubahan takaran resep otomatis tersimpan ke Supabase Cloud & memotong stok kasir real-time.
              </Text>
            </View>
          </View>
        </>
      ) : (
        <View
          style={[
            styles.bomCard,
            { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
          ]}
        >
          <Text style={[styles.emptyRecipeText, { color: theme.textSecondary }]}>
            Belum ada menu terdaftar. Tambahkan menu di tab Kelola terlebih dahulu.
          </Text>
        </View>
      )}

      <InventoryStockChips
        inventory={inventory}
        onRestockAll={() => {
          if (store) restockAll(store.id, 500);
        }}
      />

      {/* AI Optimizer HPP & Prediksi Belanja Bahan Pasar */}
      <View
        style={[
          styles.bomCard,
          { backgroundColor: theme.bgCard, borderColor: theme.accentBorder },
        ]}
      >
        <View style={styles.bomHeader}>
          <View style={styles.simHeader}>
            <Ionicons name="sparkles-outline" size={15} color={theme.accentText} />
            <Text style={[styles.bomTitle, { color: theme.textPrimary }]}>
              AI Optimizer HPP &amp; Prediksi Belanja
            </Text>
          </View>
          {aiHppAnalysis.totalEstimatedBudget > 0 && (
            <Text style={[styles.aiBudgetTag, { color: theme.warningText }]}>
              Est. {formatCurrency(aiHppAnalysis.totalEstimatedBudget)}
            </Text>
          )}
        </View>

        <View
          style={[
            styles.aiInsightBox,
            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
          ]}
        >
          <Text style={[styles.aiInsightText, { color: theme.textPrimary }]}>
            {aiHppAnalysis.menuCostInsight}
          </Text>
        </View>

        {aiHppAnalysis.shoppingList.length === 0 ? (
          <Text style={[styles.emptyRecipeText, { color: theme.accentText }]}>
            Semua stok bahan baku saat ini dalam kondisi aman berdasarkan pola penjualan.
          </Text>
        ) : (
          <View style={{ gap: 6 }}>
            <Text style={[styles.aiShopTitle, { color: theme.textSecondary }]}>
              Saran Daftar Belanja Pasar ({aiHppAnalysis.shoppingList.length} bahan):
            </Text>
            {aiHppAnalysis.shoppingList.slice(0, 6).map((item) => (
              <View
                key={item.ingredientId}
                style={[styles.mutRow, { backgroundColor: theme.bgSurface }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.mutName, { color: theme.textPrimary }]}>
                    {item.name} ({item.urgency})
                  </Text>
                  <Text style={[styles.mutMeta, { color: theme.textSecondary }]}>
                    Stok: {item.currentStock} {item.unit} • Beli: +{item.suggestedBuyQty}{' '}
                    {item.unit}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.mutAmt,
                    {
                      color:
                        item.urgency === 'KRITIS' ? theme.dangerText : theme.warningText,
                    },
                  ]}
                >
                  {formatCurrency(item.estimatedCost)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Riwayat Mutasi Stok Bahan Baku */}
      <View
        style={[
          styles.bomCard,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <View style={styles.bomHeader}>
          <View style={styles.simHeader}>
            <Ionicons name="swap-vertical-outline" size={15} color={theme.accentText} />
            <Text style={[styles.bomTitle, { color: theme.textPrimary }]}>
              Riwayat Mutasi Stok Bahan ({stockMutations.length})
            </Text>
          </View>
        </View>
        {stockMutations.length === 0 ? (
          <Text style={[styles.emptyRecipeText, { color: theme.textMuted }]}>
            Mutasi stok akan tercatat otomatis saat transaksi kasir atau restock bahan baku.
          </Text>
        ) : (
          stockMutations.slice(0, 10).map((mut) => {
            const isOut = mut.type === 'out';
            return (
              <View
                key={mut.id}
                style={[styles.mutRow, { backgroundColor: theme.bgSurface }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.mutName, { color: theme.textPrimary }]}>
                    {mut.ingredientName}
                  </Text>
                  <Text style={[styles.mutMeta, { color: theme.textSecondary }]}>
                    {mut.time} • {mut.note}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text
                    style={[
                      styles.mutAmt,
                      { color: isOut ? theme.dangerText : theme.accentText },
                    ]}
                  >
                    {isOut ? '-' : '+'}
                    {mut.amount} {mut.unit}
                  </Text>
                  <Text style={[styles.mutRem, { color: theme.textMuted }]}>
                    Sisa: {mut.remainingStock} {mut.unit}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      <AddIngredientModal
        visible={isAddModalVisible}
        targetMenuName={activeRecipe?.menuName}
        onClose={() => setIsAddModalVisible(false)}
        onSave={handleSaveNewIngredient}
      />

      {/* Modal Tambah Bahan yang Sudah Ada di Gudang ke Resep */}
      <Modal
        visible={isAttachModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsAttachModalVisible(false)}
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
                Pilih Bahan dari Gudang
              </Text>
              <Pressable onPress={() => setIsAttachModalVisible(false)}>
                <Ionicons name="close" size={20} color={theme.textSecondary} />
              </Pressable>
            </View>

            {availableExistingIngredients.length === 0 ? (
              <Text style={[styles.emptyRecipeText, { color: theme.textSecondary }]}>
                Semua bahan gudang sudah masuk dalam resep ini.
              </Text>
            ) : (
              <>
                <ScrollView style={{ maxHeight: 200 }}>
                  {availableExistingIngredients.map((ing) => {
                    const selected = selectedExistingId === ing.id;
                    return (
                      <Pressable
                        key={ing.id}
                        onPress={() => setSelectedExistingId(ing.id)}
                        style={[
                          styles.ingPickRow,
                          {
                            backgroundColor: selected ? theme.accentSoft : theme.bgSurface,
                            borderColor: selected ? theme.accentBorder : theme.borderSubtle,
                          },
                        ]}
                      >
                        <Text style={[styles.ingPickName, { color: theme.textPrimary }]}>
                          {ing.name}
                        </Text>
                        <Text style={[styles.ingPickMeta, { color: theme.textSecondary }]}>
                          {formatCurrency(ing.cost)}/{ing.unit}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <Text style={[styles.menuSelectorLabel, { color: theme.textSecondary }]}>
                  Takaran per porsi:
                </Text>
                <TextInput
                  style={[
                    styles.qtyBoxInput,
                    {
                      backgroundColor: theme.bgInput,
                      borderColor: theme.borderMedium,
                      color: theme.textPrimary,
                    },
                  ]}
                  keyboardType="numeric"
                  value={existingQtyText}
                  onChangeText={setExistingQtyText}
                />

                <Pressable
                  onPress={handleAttachExisting}
                  style={[styles.modalSaveBtn, { backgroundColor: theme.accent }]}
                >
                  <Text style={styles.modalSaveText}>Tambahkan ke Resep</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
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
    gap: 10,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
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
  addBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  addBtnText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  menuSelector: { borderTopWidth: 1, paddingTop: 8, gap: 6 },
  menuSelectorLabel: { fontSize: 10, fontWeight: '700' },
  menuChipScroll: { flexDirection: 'row', gap: 6 },
  menuChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  menuChipText: { fontSize: 10, fontWeight: '700' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  profitBar: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  profitCol: { flex: 1, alignItems: 'center' },
  profitLabel: { fontSize: 9, fontWeight: '700' },
  profitVal: { fontSize: 13, fontWeight: '900', fontFamily: 'monospace', marginTop: 2 },
  vDivider: { width: 1, height: 28, marginHorizontal: 8 },
  simCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  simHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  simTitle: { fontSize: 11, fontWeight: '800' },
  presetRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  presetChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetText: { fontSize: 10, fontWeight: '800' },
  customMarginInput: {
    width: 58,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  simResultRow: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  simResultLabel: { fontSize: 9, fontWeight: '600' },
  simResultPrice: { fontSize: 15, fontWeight: '900', fontFamily: 'monospace', marginTop: 2 },
  applyPriceBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
  },
  applyPriceText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  bomCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  bomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  bomTitle: { fontSize: 12, fontWeight: '800', flex: 1 },
  attachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  attachBtnText: { fontSize: 9, fontWeight: '800' },
  bomList: { gap: 4 },
  emptyRecipeText: {
    fontSize: 11,
    textAlign: 'center',
    paddingVertical: 14,
    fontStyle: 'italic',
  },
  syncNotice: {
    borderWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  syncNoticeText: { fontSize: 10, fontWeight: '700', flex: 1 },
  mutRow: {
    borderRadius: 8,
    padding: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  mutName: { fontSize: 11, fontWeight: '700' },
  mutMeta: { fontSize: 9, marginTop: 1 },
  mutAmt: { fontSize: 11, fontWeight: '800', fontFamily: 'monospace' },
  mutRem: { fontSize: 8, fontFamily: 'monospace', marginTop: 1 },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  modalTitle: { fontSize: 14, fontWeight: '800' },
  ingPickRow: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 9,
    marginBottom: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  ingPickName: { fontSize: 12, fontWeight: '700' },
  ingPickMeta: { fontSize: 10, fontFamily: 'monospace' },
  qtyBoxInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontFamily: 'monospace',
  },
  modalSaveBtn: { paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  modalSaveText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  aiBudgetTag: { fontSize: 11, fontWeight: '800' },
  aiInsightBox: { borderWidth: 1, borderRadius: 10, padding: 10 },
  aiInsightText: { fontSize: 11, lineHeight: 16, fontWeight: '600' },
  aiShopTitle: { fontSize: 11, fontWeight: '700' },
});
