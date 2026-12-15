import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UnitType } from '../../types/inventory.types';
import { useTheme } from '../../hooks/useTheme';
import { convertPurchaseToRecipeUnit } from '../../utils/hppEngine';
import { formatCurrency } from '../../utils/formatters';

interface AddIngredientModalProps {
  visible: boolean;
  targetMenuName?: string;
  onClose: () => void;
  onSave: (params: {
    name: string;
    unit: UnitType;
    cost: number;
    stock: number;
    recipeQty: number;
  }) => Promise<{ success: boolean; message?: string }>;
}

export const AddIngredientModal: React.FC<AddIngredientModalProps> = ({
  visible,
  targetMenuName,
  onClose,
  onSave,
}) => {
  const theme = useTheme();
  const [name, setName] = useState<string>('');
  const [unit, setUnit] = useState<UnitType>('g');
  const [useConversion, setUseConversion] = useState<boolean>(false);

  // Mode langsung (satuan resep)
  const [costText, setCostText] = useState<string>('50');
  const [stockText, setStockText] = useState<string>('1000');

  // Mode konversi beli kemasan -> satuan resep (contoh: beli 1 kg Rp 45.000 -> 1000 g @ Rp 45/g)
  const [purchaseUnit, setPurchaseUnit] = useState<UnitType>('kg');
  const [purchaseQtyText, setPurchaseQtyText] = useState<string>('1');
  const [purchasePriceText, setPurchasePriceText] = useState<string>('45000');

  const [qtyText, setQtyText] = useState<string>('20');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const conversionPreview = useConversion
    ? convertPurchaseToRecipeUnit(
        parseFloat(purchasePriceText),
        parseFloat(purchaseQtyText),
        purchaseUnit,
        unit
      )
    : null;

  const handleSave = async () => {
    let finalCost = parseFloat(costText);
    let finalStock = parseFloat(stockText);
    const recipeQty = parseFloat(qtyText);

    if (useConversion) {
      const conv = convertPurchaseToRecipeUnit(
        parseFloat(purchasePriceText),
        parseFloat(purchaseQtyText),
        purchaseUnit,
        unit
      );
      if (!conv.valid) {
        setErrorMessage(conv.message || 'Konversi satuan tidak valid.');
        return;
      }
      finalCost = conv.costPerRecipeUnit;
      finalStock = conv.convertedStock;
    }

    setSaving(true);
    const result = await onSave({
      name,
      unit,
      cost: finalCost,
      stock: finalStock,
      recipeQty,
    });
    setSaving(false);

    if (result.success) {
      setName('');
      setErrorMessage('');
      onClose();
    } else {
      setErrorMessage(result.message || 'Terjadi kesalahan validasi.');
    }
  };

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
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.title, { color: theme.textPrimary }]}
                accessibilityLabel="Tambah Bahan Baku & Komposisi Resep"
              >
                Tambah Bahan Baku
              </Text>
              {targetMenuName ? (
                <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                  Untuk menu: {targetMenuName}
                </Text>
              ) : null}
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={{ maxHeight: 460 }}
            keyboardShouldPersistTaps="handled"
          >
            {errorMessage ? (
              <View
                style={[
                  styles.errorBox,
                  { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
                ]}
              >
                <Text style={[styles.errorText, { color: theme.dangerText }]}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            <View style={styles.form}>
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Nama Bahan Baku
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
                  placeholder="Contoh: Keju Mozzarella"
                  placeholderTextColor={theme.textMuted}
                  value={name}
                  onChangeText={setName}
                  accessible={true}
                  accessibilityLabel="Nama Bahan Baku"
                  testID="input-ingredient-name"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Satuan Takaran Resep
                </Text>
                <View style={styles.unitRow}>
                  {(['g', 'ml', 'pcs', 'kg', 'liter'] as UnitType[]).map((u) => (
                    <Pressable
                      key={u}
                      onPress={() => {
                        setUnit(u);
                        if (u === 'g') setPurchaseUnit('kg');
                        else if (u === 'ml') setPurchaseUnit('liter');
                        else setPurchaseUnit(u);
                      }}
                      style={[
                        styles.unitBtn,
                        {
                          backgroundColor: unit === u ? theme.accent : theme.bgSurface,
                          borderColor: unit === u ? theme.accent : theme.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitBtnText,
                          { color: unit === u ? '#ffffff' : theme.textSecondary },
                        ]}
                      >
                        {u}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Toggle Konversi Satuan Beli Pasar -> Satuan Resep */}
              <View style={styles.modeToggleRow}>
                <Pressable
                  onPress={() => setUseConversion(false)}
                  style={[
                    styles.modeTab,
                    {
                      backgroundColor: !useConversion ? theme.accentSoft : theme.bgSurface,
                      borderColor: !useConversion ? theme.accentBorder : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.modeTabText,
                      { color: !useConversion ? theme.accentText : theme.textSecondary },
                    ]}
                  >
                    Harga per {unit}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setUseConversion(true)}
                  style={[
                    styles.modeTab,
                    {
                      backgroundColor: useConversion ? theme.infoSoft : theme.bgSurface,
                      borderColor: useConversion ? theme.infoBorder : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.modeTabText,
                      { color: useConversion ? theme.infoText : theme.textSecondary },
                    ]}
                  >
                    Konversi Beli (kg/L)
                  </Text>
                </Pressable>
              </View>

              {useConversion ? (
                <View
                  style={[
                    styles.conversionBox,
                    { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                  ]}
                >
                  <Text style={[styles.label, { color: theme.infoText }]}>
                    Konversi Belanja Pasar → Satuan Resep ({unit})
                  </Text>

                  <View style={styles.unitRow}>
                    {(['kg', 'liter', 'g', 'ml', 'pcs'] as UnitType[]).map((pu) => (
                      <Pressable
                        key={pu}
                        onPress={() => setPurchaseUnit(pu)}
                        style={[
                          styles.unitBtn,
                          {
                            backgroundColor: purchaseUnit === pu ? theme.info : theme.bgCard,
                            borderColor: purchaseUnit === pu ? theme.info : theme.borderSubtle,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.unitBtnText,
                            { color: purchaseUnit === pu ? '#ffffff' : theme.textSecondary },
                          ]}
                        >
                          {pu}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <View style={styles.row}>
                    <View style={[styles.fieldGroup, { flex: 1 }]}>
                      <Text style={[styles.label, { color: theme.textSecondary }]}>
                        Jumlah Beli ({purchaseUnit})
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
                        keyboardType="numeric"
                        value={purchaseQtyText}
                        onChangeText={setPurchaseQtyText}
                      />
                    </View>
                    <View style={[styles.fieldGroup, { flex: 1 }]}>
                      <Text style={[styles.label, { color: theme.textSecondary }]}>
                        Total Harga Beli (Rp)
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
                        keyboardType="numeric"
                        value={purchasePriceText}
                        onChangeText={setPurchasePriceText}
                      />
                    </View>
                  </View>

                  {conversionPreview && (
                    <View
                      style={[
                        styles.convResult,
                        {
                          backgroundColor: conversionPreview.valid
                            ? theme.accentSoft
                            : theme.dangerSoft,
                          borderColor: conversionPreview.valid
                            ? theme.accentBorder
                            : theme.dangerBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.convResultText,
                          {
                            color: conversionPreview.valid
                              ? theme.accentText
                              : theme.dangerText,
                          },
                        ]}
                      >
                        {conversionPreview.valid
                          ? `Hasil: Stok ${conversionPreview.convertedStock} ${unit} • Modal ${formatCurrency(conversionPreview.costPerRecipeUnit)}/${unit}`
                          : conversionPreview.message}
                      </Text>
                    </View>
                  )}
                </View>
              ) : (
                <>
                  <View style={styles.row}>
                    <View style={[styles.fieldGroup, { flex: 1 }]}>
                      <Text style={[styles.label, { color: theme.textSecondary }]}>
                        Harga Beli / {unit}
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
                        keyboardType="numeric"
                        value={costText}
                        onChangeText={setCostText}
                        testID="input-ingredient-cost"
                      />
                    </View>

                    <View style={[styles.fieldGroup, { flex: 1 }]}>
                      <Text style={[styles.label, { color: theme.textSecondary }]}>
                        Stok Awal ({unit})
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
                        keyboardType="numeric"
                        value={stockText}
                        onChangeText={setStockText}
                        testID="input-ingredient-stock"
                      />
                    </View>
                  </View>
                </>
              )}

              {targetMenuName ? (
                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Takaran Resep per Porsi ({unit})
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
                    keyboardType="numeric"
                    value={qtyText}
                    onChangeText={setQtyText}
                    testID="input-ingredient-recipe-qty"
                  />
                </View>
              ) : null}
            </View>
          </ScrollView>

          <Pressable
            disabled={saving}
            onPress={handleSave}
            accessible={true}
            accessibilityLabel="Simpan Bahan Baku"
            testID="btn-save-ingredient"
            style={[
              styles.saveBtn,
              { backgroundColor: theme.accent, opacity: saving ? 0.6 : 1 },
            ]}
          >
            <Text style={styles.saveBtnText}>
              {saving ? 'Menyimpan...' : 'Simpan Bahan Baku'}
            </Text>
          </Pressable>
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
    maxWidth: 410,
    borderWidth: 1,
    borderRadius: 20,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    paddingBottom: 10,
    marginBottom: 12,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 10,
    marginTop: 2,
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    marginBottom: 10,
  },
  errorText: {
    fontSize: 10,
    fontWeight: '700',
  },
  form: {
    gap: 10,
    marginBottom: 12,
  },
  fieldGroup: {
    gap: 4,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  unitRow: {
    flexDirection: 'row',
    gap: 6,
  },
  unitBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  unitBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  modeToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeTab: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 7,
    alignItems: 'center',
  },
  modeTabText: {
    fontSize: 10,
    fontWeight: '800',
  },
  conversionBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  convResult: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
  },
  convResultText: {
    fontSize: 10,
    fontWeight: '800',
  },
  saveBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
});
