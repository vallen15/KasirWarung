import React from 'react';
import { View, Text, StyleSheet, TextInput, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ShiftState } from '../../types/shift.types';
import { formatCurrency } from '../../utils/formatters';
import { useTheme } from '../../hooks/useTheme';

interface CashReconciliationCardProps {
  shift: ShiftState;
  physicalCashText: string;
  onChangePhysicalCash: (val: string) => void;
  onOpenCashInModal: () => void;
  onOpenExpenseModal: () => void;
}

export const CashReconciliationCard: React.FC<CashReconciliationCardProps> = ({
  shift,
  physicalCashText,
  onChangePhysicalCash,
  onOpenCashInModal,
  onOpenExpenseModal,
}) => {
  const theme = useTheme();
  const cashInTotal = Number(shift.cashInTotal) || 0;
  const expectedCash = shift.initialCash + cashInTotal + shift.cashSales - shift.cashExpenses;
  const parsedPhysical = parseFloat(physicalCashText);
  const physicalVal = Number.isNaN(parsedPhysical) ? 0 : parsedPhysical;
  const diff = physicalVal - expectedCash;

  let badgeBg = theme.accentSoft;
  let badgeBorder = theme.accentBorder;
  let badgeTitleColor = theme.accentText;
  let statusTitle = 'STATUS: KAS SEIMBANG (BALANCE)';
  let statusDesc = 'Fisik uang di laci 100% cocok dengan catatan sistem.';

  if (diff > 0) {
    badgeBg = theme.infoSoft;
    badgeBorder = theme.infoBorder;
    badgeTitleColor = theme.infoText;
    statusTitle = `+ ${formatCurrency(diff)} (SELISIH LEBIH)`;
    statusDesc = 'Terdapat kelebihan uang fisik di laci kasir.';
  } else if (diff < 0) {
    badgeBg = theme.dangerSoft;
    badgeBorder = theme.dangerBorder;
    badgeTitleColor = theme.dangerText;
    statusTitle = `- ${formatCurrency(Math.abs(diff))} (SELISIH KURANG / TEKOR)`;
    statusDesc = 'Uang fisik di laci kurang dari catatan penjualan.';
  }

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
      ]}
    >
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View style={styles.titleWithIcon}>
            <Ionicons name="calculator-outline" size={15} color={theme.textPrimary} />
            <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
              Rangkuman Kas Sistem
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable
              onPress={onOpenCashInModal}
              style={[
                styles.expenseBtn,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
              accessible={true}
              accessibilityLabel="+ Kas Masuk"
            >
              <Ionicons name="add-circle-outline" size={12} color={theme.accentText} />
              <Text style={[styles.expenseBtnText, { color: theme.accentText }]}>
                Kas Masuk
              </Text>
            </Pressable>

            <Pressable
              onPress={onOpenExpenseModal}
              style={[
                styles.expenseBtn,
                { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
              ]}
              accessible={true}
              accessibilityLabel="+ Kas Keluar"
            >
              <Ionicons name="remove-circle-outline" size={12} color={theme.dangerText} />
              <Text style={[styles.expenseBtnText, { color: theme.dangerText }]}>
                Kas Keluar
              </Text>
            </Pressable>
          </View>
        </View>

        <View
          style={[
            styles.rowsList,
            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
          ]}
        >
          <View style={styles.dataRow}>
            <Text style={[styles.rowLabel, { color: theme.textSecondary }]}>
              Modal Awal Kas di Laci:
            </Text>
            <Text style={[styles.rowVal, { color: theme.textPrimary }]}>
              {formatCurrency(shift.initialCash)}
            </Text>
          </View>
          {cashInTotal > 0 && (
            <View style={styles.dataRow}>
              <Text style={[styles.rowLabel, { color: theme.textSecondary }]}>
                (+) Kas Masuk Tambahan:
              </Text>
              <Text style={[styles.rowVal, { color: theme.accentText }]}>
                + {formatCurrency(cashInTotal)}
              </Text>
            </View>
          )}
          <View style={styles.dataRow}>
            <Text style={[styles.rowLabel, { color: theme.textSecondary }]}>
              (+) Penjualan Tunai:
            </Text>
            <Text style={[styles.rowVal, { color: theme.accentText }]}>
              + {formatCurrency(shift.cashSales)}
            </Text>
          </View>
          <View style={styles.dataRow}>
            <Text style={[styles.rowLabel, { color: theme.textSecondary }]}>
              (+) Penjualan QRIS:
            </Text>
            <Text style={[styles.rowVal, { color: theme.infoText }]}>
              + {formatCurrency(shift.qrisSales)}
            </Text>
          </View>
          <View style={styles.dataRow}>
            <Text style={[styles.rowLabel, { color: theme.textSecondary }]}>
              (-) Kas Keluar Operasional:
            </Text>
            <Text style={[styles.rowVal, { color: theme.dangerText }]}>
              - {formatCurrency(shift.cashExpenses)}
            </Text>
          </View>

          <View style={[styles.dataRow, styles.expectedRow, { borderTopColor: theme.borderSubtle }]}>
            <Text style={[styles.expectedLabel, { color: theme.textPrimary }]}>
              Kas Tunai Seharusnya:
            </Text>
            <Text style={[styles.expectedVal, { color: theme.infoText }]}>
              {formatCurrency(expectedCash)}
            </Text>
          </View>

          <View
            style={[
              styles.noteBox,
              { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
            ]}
          >
            <Ionicons name="information-circle-outline" size={12} color={theme.textSecondary} />
            <Text style={[styles.noteText, { color: theme.textSecondary }]}>
              Penjualan QRIS masuk ke rekening toko, tidak dihitung dalam kas fisik laci.
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.blindCountSection}>
        <View style={styles.blindCountHeader}>
          <Text style={[styles.blindCountLabel, { color: theme.textSecondary }]}>
            Hitung Fisik Uang di Laci (Blind Count):
          </Text>
          <Text style={[styles.blindCountCurrent, { color: theme.accentText }]}>
            {formatCurrency(physicalVal)}
          </Text>
        </View>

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
          value={physicalCashText}
          onChangeText={onChangePhysicalCash}
          placeholder="0"
          placeholderTextColor={theme.textMuted}
          accessible={true}
          accessibilityLabel="Input Kas Fisik Aktual"
          testID="input-physical-cash"
        />

        <View style={styles.quickFillGrid}>
          <Pressable
            style={[
              styles.quickFillBtnActive,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
            ]}
            onPress={() => onChangePhysicalCash(expectedCash.toString())}
          >
            <Ionicons name="checkmark-done" size={12} color={theme.accentText} />
            <Text style={[styles.quickFillActiveText, { color: theme.accentText }]}>
              Sesuai Sistem ({formatCurrency(expectedCash)})
            </Text>
          </Pressable>

          <View style={styles.denomRow}>
            {[
              { label: '+100rb', add: 100000 },
              { label: '+50rb', add: 50000 },
              { label: '+20rb', add: 20000 },
              { label: '+10rb', add: 10000 },
            ].map((d) => (
              <Pressable
                key={d.label}
                style={[
                  styles.denomBtn,
                  { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                ]}
                onPress={() => onChangePhysicalCash((physicalVal + d.add).toString())}
              >
                <Text style={[styles.denomText, { color: theme.textPrimary }]}>
                  {d.label}
                </Text>
              </Pressable>
            ))}
            <Pressable
              style={[
                styles.denomBtn,
                { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
              ]}
              onPress={() => onChangePhysicalCash('0')}
            >
              <Text style={[styles.resetDenomText, { color: theme.dangerText }]}>
                Reset
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={[styles.statusCard, { backgroundColor: badgeBg, borderColor: badgeBorder }]}>
        <Text style={[styles.statusCardTitle, { color: badgeTitleColor }]}>
          {statusTitle}
        </Text>
        <Text style={[styles.statusCardDesc, { color: theme.textSecondary }]}>
          {diff === 0 ? 'Selisih: Rp 0 • ' : `Selisih: ${formatCurrency(diff)} • `}
          {statusDesc}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  expenseBtn: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  expenseBtnText: {
    fontSize: 9,
    fontWeight: '700',
  },
  rowsList: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 5,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rowLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  rowVal: {
    fontSize: 10,
    fontFamily: 'monospace',
    fontWeight: '700',
  },
  expectedRow: {
    borderTopWidth: 1,
    paddingTop: 6,
    marginTop: 4,
    alignItems: 'center',
  },
  expectedLabel: {
    fontSize: 11,
    fontWeight: '800',
  },
  expectedVal: {
    fontSize: 14,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 6,
    borderRadius: 6,
    marginTop: 4,
    borderWidth: 1,
  },
  noteText: {
    fontSize: 8,
    flex: 1,
    fontStyle: 'italic',
  },
  blindCountSection: {
    gap: 6,
  },
  blindCountHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  blindCountLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  blindCountCurrent: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  cashInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontFamily: 'monospace',
    fontWeight: '800',
  },
  quickFillGrid: {
    gap: 6,
  },
  quickFillBtnActive: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  quickFillActiveText: {
    fontSize: 10,
    fontWeight: '800',
  },
  denomRow: {
    flexDirection: 'row',
    gap: 4,
  },
  denomBtn: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  denomText: {
    fontSize: 9,
    fontWeight: '700',
  },
  resetDenomText: {
    fontSize: 9,
    fontWeight: '700',
  },
  statusCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 2,
  },
  statusCardTitle: {
    fontSize: 11,
    fontWeight: '800',
  },
  statusCardDesc: {
    fontSize: 9,
  },
});
