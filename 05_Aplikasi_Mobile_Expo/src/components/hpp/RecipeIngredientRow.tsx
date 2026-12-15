import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Ingredient } from '../../types/inventory.types';
import { formatCurrency } from '../../utils/formatters';
import { useTheme } from '../../hooks/useTheme';

interface RecipeIngredientRowProps {
  ingredient: Ingredient;
  qty: number;
  onUpdateQty: (newQty: number) => void;
  onRemove?: () => void;
}

export const RecipeIngredientRow: React.FC<RecipeIngredientRowProps> = ({
  ingredient,
  qty,
  onUpdateQty,
  onRemove,
}) => {
  const theme = useTheme();
  const [qtyText, setQtyText] = useState<string>(qty.toString());

  useEffect(() => {
    setQtyText(qty.toString());
  }, [qty]);

  const subtotal = Math.round(qty * ingredient.cost);

  const handleChangeText = (text: string) => {
    setQtyText(text);
    const val = parseFloat(text);
    if (!isNaN(val) && val > 0) {
      onUpdateQty(val);
    }
  };

  const handleEndEditing = () => {
    const val = parseFloat(qtyText);
    if (isNaN(val) || val <= 0) {
      setQtyText(qty.toString());
      return;
    }
    onUpdateQty(val);
  };

  const handleDelta = (delta: number) => {
    const next = Math.max(1, qty + delta);
    setQtyText(next.toString());
    onUpdateQty(next);
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
      ]}
    >
      <View style={styles.leftCol}>
        <Text style={[styles.name, { color: theme.textPrimary }]}>
          {ingredient.name}
        </Text>
        <Text style={[styles.unitCost, { color: theme.textSecondary }]}>
          Biaya: {formatCurrency(ingredient.cost)} / {ingredient.unit}
        </Text>
      </View>

      <View style={styles.midCol}>
        <Pressable
          onPress={() => handleDelta(-5)}
          style={[
            styles.stepBtn,
            { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
          ]}
          hitSlop={4}
        >
          <Ionicons name="remove" size={12} color={theme.textSecondary} />
        </Pressable>

        <TextInput
          style={[
            styles.qtyInput,
            {
              backgroundColor: theme.bgInput,
              borderColor: theme.borderSubtle,
              color: theme.textPrimary,
            },
          ]}
          keyboardType="numeric"
          value={qtyText}
          onChangeText={handleChangeText}
          onEndEditing={handleEndEditing}
        />

        <Pressable
          onPress={() => handleDelta(5)}
          style={[
            styles.stepBtn,
            { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
          ]}
          hitSlop={4}
        >
          <Ionicons name="add" size={12} color={theme.textSecondary} />
        </Pressable>

        <Text style={[styles.unitLabel, { color: theme.textSecondary }]}>
          {ingredient.unit}
        </Text>
      </View>

      <View style={styles.rightCol}>
        <Text style={[styles.subtotal, { color: theme.accentText }]}>
          {formatCurrency(subtotal)}
        </Text>
        {onRemove && (
          <Pressable onPress={onRemove} hitSlop={6} style={{ marginTop: 2 }}>
            <Ionicons name="trash-outline" size={12} color={theme.danger} />
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  leftCol: {
    flex: 1,
  },
  name: {
    fontSize: 11,
    fontWeight: '700',
  },
  unitCost: {
    fontSize: 9,
    marginTop: 2,
  },
  midCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginHorizontal: 6,
  },
  stepBtn: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    width: 44,
    borderWidth: 1,
    borderRadius: 6,
    paddingVertical: 3,
    paddingHorizontal: 2,
    textAlign: 'center',
    fontFamily: 'monospace',
    fontSize: 11,
    fontWeight: '700',
  },
  unitLabel: {
    fontSize: 9,
    width: 22,
    fontWeight: '600',
  },
  rightCol: {
    width: 72,
    alignItems: 'flex-end',
  },
  subtotal: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
});
