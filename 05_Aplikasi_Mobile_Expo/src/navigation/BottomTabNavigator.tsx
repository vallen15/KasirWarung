import React from 'react';
import { StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PosScreen } from '../screens/PosScreen';
import { KdsScreen } from '../screens/KdsScreen';
import { HppCalculatorScreen } from '../screens/HppCalculatorScreen';
import { ReportScreen } from '../screens/ReportScreen';
import { ShiftScreen } from '../screens/ShiftScreen';
import { ManageScreen } from '../screens/ManageScreen';
import { useKdsStore } from '../store/useKdsStore';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../hooks/useTheme';

const Tab = createBottomTabNavigator();

export const BottomTabNavigator: React.FC = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 6);
  const activeStaff = useAuthStore((s) => s.activeStaff);
  const authStaff = useAuthStore((s) => s.authStaff);
  const role = activeStaff?.role ?? authStaff?.role ?? 'cashier';

  const orders = useKdsStore((state) => state.orders);
  const activeKdsCount = orders.filter(
    (o) => o.status === 'waiting' || o.status === 'cooking'
  ).length;

  const canSeePos = role === 'owner' || role === 'cashier';
  const canSeeKds = role === 'owner' || role === 'kitchen';
  const canSeeHpp = role === 'owner';
  const canSeeReport = role === 'owner';
  const canSeeShift = role === 'owner' || role === 'cashier';
  const canSeeManage = role === 'owner';

  return (
    <Tab.Navigator
      key={role}
      screenOptions={{
        headerShown: false,
        tabBarStyle: [
          styles.tabBar,
          {
            backgroundColor: theme.tabBarBg,
            borderTopColor: theme.borderSubtle,
            height: 54 + bottomPadding,
            paddingBottom: bottomPadding,
          },
        ],
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      {canSeePos && (
        <Tab.Screen
          name="Kasir"
          component={PosScreen}
          options={{
            tabBarLabel: 'Kasir',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'cart' : 'cart-outline'}
                size={19}
                color={color}
              />
            ),
            tabBarAccessibilityLabel: 'Kasir',
          }}
        />
      )}

      {canSeeKds && (
        <Tab.Screen
          name="Antrean Dapur"
          component={KdsScreen}
          options={{
            tabBarLabel: 'Dapur',
            tabBarBadge: activeKdsCount > 0 ? activeKdsCount : undefined,
            tabBarBadgeStyle: [styles.badge, { backgroundColor: theme.warning }],
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'restaurant' : 'restaurant-outline'}
                size={19}
                color={color}
              />
            ),
            tabBarAccessibilityLabel: 'Antrean Dapur',
          }}
        />
      )}

      {canSeeHpp && (
        <Tab.Screen
          name="HPP & Stok"
          component={HppCalculatorScreen}
          options={{
            tabBarLabel: 'HPP',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'calculator' : 'calculator-outline'}
                size={19}
                color={color}
              />
            ),
            tabBarAccessibilityLabel: 'HPP & Stok',
          }}
        />
      )}

      {canSeeReport && (
        <Tab.Screen
          name="Laporan"
          component={ReportScreen}
          options={{
            tabBarLabel: 'Laporan',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'bar-chart' : 'bar-chart-outline'}
                size={19}
                color={color}
              />
            ),
            tabBarAccessibilityLabel: 'Laporan',
          }}
        />
      )}

      {canSeeShift && (
        <Tab.Screen
          name="Shift Kasir"
          component={ShiftScreen}
          options={{
            tabBarLabel: 'Shift',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'wallet' : 'wallet-outline'}
                size={19}
                color={color}
              />
            ),
            tabBarAccessibilityLabel: 'Shift Kasir',
          }}
        />
      )}

      {canSeeManage && (
        <Tab.Screen
          name="Kelola"
          component={ManageScreen}
          options={{
            tabBarLabel: 'Kelola',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'settings' : 'settings-outline'}
                size={19}
                color={color}
              />
            ),
            tabBarAccessibilityLabel: 'Kelola',
          }}
        />
      )}
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    borderTopWidth: 1,
    height: 60,
    paddingBottom: 6,
    paddingTop: 6,
  },
  tabLabel: {
    fontSize: 9,
    fontWeight: '700',
  },
  badge: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
});
