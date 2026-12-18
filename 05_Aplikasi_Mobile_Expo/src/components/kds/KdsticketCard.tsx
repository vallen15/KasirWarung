import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KdsOrder, KitchenStation } from '../../types/kds.types';
import { formatElapsedTime } from '../../utils/formatters';
import { useTheme } from '../../hooks/useTheme';

interface KdsticketCardProps {
  order: KdsOrder;
  stationFilter?: KitchenStation;
  onAdvanceStatus: (orderId: string) => void;
  onCancelOrder?: (order: KdsOrder) => void;
  onPreviewChecker?: (order: KdsOrder) => void;
}

export const KdsticketCard: React.FC<KdsticketCardProps> = ({
  order,
  stationFilter = 'all',
  onAdvanceStatus,
  onCancelOrder,
  onPreviewChecker,
}) => {
  const theme = useTheme();
  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const { text: elapsedText, urgency } = formatElapsedTime(order.createdAt);

  const visibleItems =
    stationFilter === 'all'
      ? order.items
      : order.items.filter((it) => (it.station || 'kitchen') === stationFilter);

  let borderColor = theme.warning;
  let badgeBg = theme.warningSoft;
  let badgeTextColor = theme.warningText;
  let badgeBorder = theme.warningBorder;
  let statusTitle = 'Menunggu';
  let actionBtnText = 'Mulai Memasak ➔';
  let actionBtnBg = theme.warning;
  let actionIconName: any = 'flame-outline';

  if (order.status === 'cooking') {
    borderColor = theme.info;
    badgeBg = theme.infoSoft;
    badgeTextColor = theme.infoText;
    badgeBorder = theme.infoBorder;
    statusTitle = 'Sedang Dimasak';
    actionBtnText = 'Tandai Siap Saji ✓';
    actionBtnBg = theme.info;
    actionIconName = 'restaurant-outline';
  } else if (order.status === 'ready') {
    borderColor = theme.accent;
    badgeBg = theme.accentSoft;
    badgeTextColor = theme.accentText;
    badgeBorder = theme.accentBorder;
    statusTitle = 'Siap Saji';
    actionBtnText = 'Pesanan Selesai / Disajikan ✓';
    actionBtnBg = theme.accent;
    actionIconName = 'checkmark-circle-outline';
  }

  if (urgency === 'urgent') {
    badgeBg = theme.dangerSoft;
    badgeTextColor = theme.dangerText;
    badgeBorder = theme.dangerBorder;
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.bgCard, borderColor },
      ]}
    >
      <View style={[styles.cardHeader, { borderBottomColor: theme.borderSubtle }]}>
        <View style={styles.headerLeft}>
          <View style={[styles.tableBadge, { backgroundColor: theme.bgElevated }]}>
            <Text style={[styles.tableText, { color: theme.textPrimary }]}>
              {order.table}
            </Text>
          </View>
          <Text style={[styles.orderId, { color: theme.textSecondary }]}>
            {order.orderCode || order.id.slice(0, 8)}
          </Text>
        </View>

        <View style={styles.headerRight}>
          {onPreviewChecker && (
            <Pressable
              onPress={() => onPreviewChecker(order)}
              hitSlop={6}
              style={[
                styles.checkerBtn,
                { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
              ]}
            >
              <Ionicons name="receipt-outline" size={12} color={theme.textSecondary} />
            </Pressable>
          )}
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: badgeBg, borderColor: badgeBorder },
            ]}
          >
            <Ionicons
              name="time-outline"
              size={11}
              color={badgeTextColor}
              style={{ marginRight: 3 }}
            />
            <Text
              style={[styles.statusText, { color: badgeTextColor }]}
              accessibilityLabel={statusTitle}
            >
              {elapsedText} ({statusTitle})
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.itemsList}>
        {visibleItems.map((it, idx) => {
          const isBar = it.station === 'bar';
          return (
            <View key={idx} style={styles.itemRow}>
              <View style={styles.itemHeader}>
                <Text style={[styles.itemQty, { color: theme.accentText }]}>
                  {it.qty}x
                </Text>
                <Text style={[styles.itemName, { color: theme.textPrimary }]}>
                  {it.name}
                </Text>
                <View
                  style={[
                    styles.stationPill,
                    {
                      backgroundColor: isBar ? theme.infoSoft : theme.warningSoft,
                      borderColor: isBar ? theme.infoBorder : theme.warningBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.stationPillText,
                      { color: isBar ? theme.infoText : theme.warningText },
                    ]}
                  >
                    {isBar ? 'BAR' : 'DAPUR'}
                  </Text>
                </View>
              </View>
              {it.notes ? (
                <View
                  style={[
                    styles.notesBox,
                    {
                      backgroundColor: theme.warningSoft,
                      borderLeftColor: theme.warning,
                    },
                  ]}
                >
                  <Ionicons
                    name="information-circle-outline"
                    size={11}
                    color={theme.warningText}
                  />
                  <Text style={[styles.itemNotes, { color: theme.warningText }]}>
                    Catatan: {it.notes}
                  </Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      <View style={styles.actionsRow}>
        {onCancelOrder && order.status !== 'ready' && (
          <Pressable
            onPress={() => onCancelOrder(order)}
            accessible={true}
            accessibilityLabel="Batalkan Pesanan"
            testID={`kds-cancel-${order.id}`}
            style={({ pressed }) => [
              styles.cancelBtn,
              {
                backgroundColor: theme.dangerSoft,
                borderColor: theme.dangerBorder,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons name="close-circle-outline" size={15} color={theme.dangerText} />
            <Text style={[styles.cancelBtnLabel, { color: theme.dangerText }]}>Batalkan</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => onAdvanceStatus(order.id)}
          accessible={true}
          accessibilityLabel={actionBtnText}
          testID={`kds-btn-${order.id}`}
          style={({ pressed }) => [
            styles.actionBtn,
            { backgroundColor: actionBtnBg, opacity: pressed ? 0.85 : 1, flex: 1 },
          ]}
        >
          <Ionicons
            name={actionIconName}
            size={15}
            color="#ffffff"
            style={{ marginRight: 6 }}
          />
          <Text style={styles.actionBtnLabel}>{actionBtnText}</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkerBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tableBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tableText: { fontSize: 11, fontWeight: '800' },
  orderId: { fontSize: 11, fontFamily: 'monospace', fontWeight: '700' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusText: { fontSize: 9, fontWeight: '800' },
  itemsList: { paddingVertical: 2, gap: 8 },
  itemRow: { gap: 2 },
  itemHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemQty: { fontSize: 12, fontWeight: '800', fontFamily: 'monospace' },
  itemName: { fontSize: 12, fontWeight: '700', flex: 1 },
  stationPill: {
    borderWidth: 1,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  stationPillText: { fontSize: 8, fontWeight: '900' },
  notesBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    borderLeftWidth: 2,
    gap: 4,
    marginTop: 2,
  },
  itemNotes: { fontSize: 10, fontWeight: '600', flex: 1 },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  cancelBtnLabel: { fontSize: 11, fontWeight: '800' },
  actionBtn: {
    flexDirection: 'row',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnLabel: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
});
