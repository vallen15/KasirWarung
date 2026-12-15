import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Ingredient } from '../../types/inventory.types';
import { useTheme } from '../../hooks/useTheme';

interface InventoryStockChipsProps {
  inventory: Record<string, Ingredient>;
  onRestockAll: () => void;
}

export const InventoryStockChips: React.FC<InventoryStockChipsProps> = ({
  inventory,
  onRestockAll,
}) => {
  const theme = useTheme();
  const items = Object.values(inventory);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <Ionicons name="cube-outline" size={15} color={theme.textPrimary} />
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Stok Bahan Baku Gudang ({items.length})
          </Text>
        </View>

        <Pressable
          onPress={() => onRestockAll()}
          style={[
            styles.restockBtn,
            { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
          ]}
          accessible={true}
          accessibilityLabel="Restock +500"
        >
          <Ionicons name="refresh-outline" size={12} color={theme.accentText} />
          <Text style={[styles.restockText, { color: theme.accentText }]}>
            Restock (+500)
          </Text>
        </Pressable>
      </View>

      <View style={styles.grid}>
        {items.map((item) => {
          const threshold = item.minStock ?? 200;
          const isLow = item.stock <= threshold;
          return (
            <View
              key={item.id}
              style={[
                styles.chip,
                {
                  backgroundColor: isLow ? theme.dangerSoft : theme.bgSurface,
                  borderColor: isLow ? theme.dangerBorder : theme.borderSubtle,
                },
              ]}
            >
              <Text
                style={[styles.itemName, { color: theme.textSecondary }]}
                numberOfLines={1}
              >
                {item.name}
              </Text>
              <View style={styles.stockRow}>
                <Text
                  style={[
                    styles.stockValue,
                    { color: isLow ? theme.dangerText : theme.accentText },
                  ]}
                >
                  {item.stock} {item.unit}
                </Text>
                {isLow && (
                  <View style={[styles.lowBadge, { backgroundColor: theme.danger }]}>
                    <Text style={styles.lowBadgeText}>Menipis</Text>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginTop: 6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 11,
    fontWeight: '800',
  },
  restockBtn: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  restockText: {
    fontSize: 9,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    width: '48%',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  itemName: {
    fontSize: 9,
    fontWeight: '700',
    marginBottom: 4,
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stockValue: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  lowBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  lowBadgeText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '800',
  },
});
