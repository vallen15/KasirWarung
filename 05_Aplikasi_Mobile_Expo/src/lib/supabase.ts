import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim() ||
  'https://kfdbrnyqizieefpurwvl.supabase.co';
const supabasePublishableKey =
  (process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '').trim() ||
  'sb_publishable_lafEeaEp6WnKadOHjYMPSQ_deMpeKlq';

const isSSR = Platform.OS === 'web' && typeof window === 'undefined';

const ExpoStorageAdapter = {
  getItem: (key: string) => {
    if (isSSR) return Promise.resolve(null);
    return AsyncStorage.getItem(key);
  },
  setItem: (key: string, value: string) => {
    if (isSSR) return Promise.resolve();
    return AsyncStorage.setItem(key, value);
  },
  removeItem: (key: string) => {
    if (isSSR) return Promise.resolve();
    return AsyncStorage.removeItem(key);
  },
};

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: ExpoStorageAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
