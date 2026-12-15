import React, { useEffect, useState } from 'react';
import { View, StyleSheet, StatusBar, ActivityIndicator, Text } from 'react-native';
import * as Font from 'expo-font';
import { Ionicons } from '@expo/vector-icons';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from './src/lib/supabase';
import { useAuthStore } from './src/store/useAuthStore';
import { useTheme } from './src/hooks/useTheme';
import { fetchAndHydrateStore, subscribeToStoreRealtime } from './src/services/syncService';
import { BottomTabNavigator } from './src/navigation/BottomTabNavigator';
import { AppHeader } from './src/components/common/AppHeader';
import { AuthScreen } from './src/screens/AuthScreen';
import { PinLockScreen } from './src/components/security/PinLockScreen';
import { installWebAlertPolyfill } from './src/utils/dialog';

installWebAlertPolyfill();

export const navigationRef = createNavigationContainerRef<any>();

export default function App() {
  const theme = useTheme();
  const {
    isPinLocked,
    session,
    store,
    isInitialized,
    setSession,
    setInitialized,
    loadStoreContext,
  } = useAuthStore();

  const [isHydratingStore, setIsHydratingStore] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function boot() {
      try {
        try {
          await Font.loadAsync(Ionicons.font);
        } catch {
          // Font juga sudah tertanam native via plugin expo-font
        }
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        setSession(data.session);
        if (data.session) {
          await loadStoreContext();
        }
      } finally {
        if (mounted) setInitialized(true);
      }
    }

    boot();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        setSession(nextSession);
        if (nextSession) {
          await loadStoreContext();
        } else {
          useAuthStore.setState({
            store: null,
            staffList: [],
            authStaff: null,
            activeStaff: null,
            isPinLocked: false,
          });
        }
      }
    );

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!store?.id) return;
    let unsub: (() => void) | undefined;

    setIsHydratingStore(true);
    fetchAndHydrateStore(store.id)
      .catch(() => {})
      .finally(() => {
        setIsHydratingStore(false);
      });

    unsub = subscribeToStoreRealtime(store.id);

    return () => {
      if (unsub) unsub();
    };
  }, [store?.id]);

  const handlePressHeaderShift = () => {
    const currentRole =
      useAuthStore.getState().activeStaff?.role ??
      useAuthStore.getState().authStaff?.role;
    if (currentRole === 'kitchen') return;
    if (navigationRef.isReady()) {
      navigationRef.navigate('Shift Kasir');
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}
        edges={['top', 'left', 'right']}
      >
        <StatusBar
          barStyle={theme.mode === 'dark' ? 'light-content' : 'dark-content'}
          backgroundColor={theme.bgCard}
        />

        {!isInitialized || isHydratingStore ? (
          <View style={[styles.loadingBox, { backgroundColor: theme.bgCanvas }]}>
            <ActivityIndicator size="large" color={theme.accent} />
            <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
              Memuat data DeePOS dari Supabase Cloud...
            </Text>
          </View>
        ) : !session || !store ? (
          <AuthScreen />
        ) : isPinLocked ? (
          <PinLockScreen />
        ) : (
          <>
            <AppHeader onPressShift={handlePressHeaderShift} />
            <NavigationContainer ref={navigationRef}>
              <BottomTabNavigator />
            </NavigationContainer>
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  loadingBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
