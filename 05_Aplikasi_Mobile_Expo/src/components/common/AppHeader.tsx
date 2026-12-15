import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useShiftStore } from '../../store/useShiftStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useTheme } from '../../hooks/useTheme';
import { StaffSwitchModal } from '../auth/StaffSwitchModal';

interface AppHeaderProps {
  onPressShift?: () => void;
}

const ROLE_BADGE_MAP = {
  owner: 'OWNER',
  cashier: 'KASIR',
  kitchen: 'DAPUR',
};

export const AppHeader: React.FC<AppHeaderProps> = ({ onPressShift }) => {
  const theme = useTheme();
  const shift = useShiftStore((state) => state.shift);
  const store = useAuthStore((s) => s.store);
  const activeStaff = useAuthStore((s) => s.activeStaff);
  const authStaff = useAuthStore((s) => s.authStaff);
  const setPinLocked = useAuthStore((s) => s.setPinLocked);

  const [isSwitchVisible, setIsSwitchVisible] = useState(false);

  const role = activeStaff?.role ?? authStaff?.role ?? 'cashier';
  const staffName = activeStaff?.fullName ?? authStaff?.fullName ?? shift.cashier;

  return (
    <>
      <View
        style={[
          styles.container,
          { backgroundColor: theme.bgCard, borderBottomColor: theme.borderSubtle },
        ]}
      >
        <View style={styles.leftSection}>
          <View style={[styles.logoBadge, { backgroundColor: theme.accent }]}>
            <Text style={styles.logoText}>{store?.logoInitials || 'DP'}</Text>
          </View>

          <View style={{ flexShrink: 1 }}>
            <View style={styles.titleRow}>
              <Text
                style={[styles.title, { color: theme.textPrimary }]}
                numberOfLines={1}
              >
                {store?.name || 'DeePOS Warung & Resto'}
              </Text>
              <View
                style={[
                  styles.badgeContainer,
                  {
                    backgroundColor: theme.accentSoft,
                    borderColor: theme.accentBorder,
                  },
                ]}
              >
                <Text style={[styles.badgeText, { color: theme.accentText }]}>
                  {ROLE_BADGE_MAP[role]}
                </Text>
              </View>
            </View>

            <Pressable onPress={onPressShift} style={styles.statusRow} hitSlop={4}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: shift.isOpen ? theme.accent : theme.danger,
                  },
                ]}
              />
              <Text
                style={[styles.statusText, { color: theme.textSecondary }]}
                numberOfLines={1}
              >
                {shift.isOpen
                  ? `Shift ${shift.shiftNumber} Aktif • ${shift.cashier}`
                  : 'Shift Kasir Tutup'}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.rightActions}>
          <Pressable
            onPress={() => setPinLocked(true)}
            style={({ pressed }) => [
              styles.lockQuickBtn,
              {
                backgroundColor: pressed ? theme.bgElevated : theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
            accessible={true}
            accessibilityLabel="Kunci Layar PIN"
            testID="btn-lock-screen"
          >
            <Ionicons name="lock-closed-outline" size={15} color={theme.warningText} />
          </Pressable>

          <Pressable
            onPress={() => setIsSwitchVisible(true)}
            style={({ pressed }) => [
              styles.staffButton,
              {
                backgroundColor: pressed ? theme.bgElevated : theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
            accessible={true}
            accessibilityLabel="Ganti Staf atau Keluar"
          >
            <Ionicons name="person-circle-outline" size={16} color={theme.accent} />
            <Text
              style={[styles.staffButtonText, { color: theme.textPrimary }]}
              numberOfLines={1}
            >
              {staffName.split(' ')[0]}
            </Text>
            <Ionicons name="chevron-down" size={12} color={theme.textMuted} />
          </Pressable>
        </View>
      </View>

      <StaffSwitchModal
        visible={isSwitchVisible}
        onClose={() => setIsSwitchVisible(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lockQuickBtn: {
    borderWidth: 1,
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontWeight: '900',
    color: '#ffffff',
    fontSize: 14,
    letterSpacing: 0.5,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  badgeContainer: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
  staffButton: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: 130,
  },
  staffButtonText: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
});
