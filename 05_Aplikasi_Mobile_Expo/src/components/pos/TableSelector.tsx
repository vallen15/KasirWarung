import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { usePosStore } from '../../store/usePosStore';

interface TableSelectorProps {
  currentTable: string;
  orderId: string;
  onSelectTable: (table: string) => void;
}

export const TableSelector: React.FC<TableSelectorProps> = ({
  currentTable,
  orderId,
  onSelectTable,
}) => {
  const theme = useTheme();
  const tables = usePosStore((state) => state.tables);
  const openBills = usePosStore((state) => state.openBills);
  const activeTables = tables.filter((t) => t.isActive !== false);
  const occupiedTableNames = new Set(
    openBills.map((b) => b.table.split(' (')[0].trim().toLowerCase())
  );

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
      ]}
    >
      <View style={styles.leftRow}>
        <View style={styles.iconLabelRow}>
          <Ionicons name="grid-outline" size={14} color={theme.textSecondary} />
          <Text style={[styles.label, { color: theme.textSecondary }]}>Meja:</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollList}
        >
          {activeTables.map((t) => {
            const isSelected = t.name === currentTable;
            const isOccupied = occupiedTableNames.has(t.name.trim().toLowerCase());
            return (
              <Pressable
                key={t.id}
                onPress={() => onSelectTable(t.name)}
                accessible={true}
                accessibilityLabel={isOccupied ? `${t.name} (Terisi)` : t.name}
                testID={`table-chip-${t.name}`}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isSelected
                      ? theme.accent
                      : isOccupied
                      ? theme.warningSoft
                      : theme.bgSurface,
                    borderColor: isSelected
                      ? theme.accent
                      : isOccupied
                      ? theme.warning
                      : theme.borderSubtle,
                  },
                ]}
              >
                <View style={styles.chipInner}>
                  {isOccupied && (
                    <View
                      style={[
                        styles.occupiedDot,
                        { backgroundColor: isSelected ? '#ffffff' : theme.warning },
                      ]}
                    />
                  )}
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color: isSelected
                          ? '#ffffff'
                          : isOccupied
                          ? theme.warningText
                          : theme.textSecondary,
                      },
                    ]}
                  >
                    {t.name}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View
        style={[
          styles.orderBadge,
          { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
        ]}
      >
        <Text style={[styles.orderLabel, { color: theme.textMuted }]}>Order</Text>
        <Text style={[styles.orderValue, { color: theme.textPrimary }]}>{orderId}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  iconLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
  },
  scrollList: {
    flexDirection: 'row',
    gap: 6,
    paddingRight: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  occupiedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  orderBadge: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'flex-end',
  },
  orderLabel: {
    fontSize: 8,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  orderValue: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
});
