import React from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface OfflineBannerProps {
  visible: boolean;
  retrying?: boolean;
  onRetry?: () => void;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  visible,
  retrying = false,
  onRetry,
}) => {
  if (!visible) return null;

  return (
    <View style={styles.banner} accessible={true} accessibilityRole="alert">
      <View style={styles.left}>
        <Ionicons name="cloud-offline-outline" size={16} color="#fef3c7" />
        <Text style={styles.text} numberOfLines={2}>
          Koneksi terputus (Sedang offline). Periksa internet untuk sinkronisasi Supabase.
        </Text>
      </View>
      {onRetry && (
        <Pressable
          onPress={onRetry}
          disabled={retrying}
          style={styles.retryBtn}
          hitSlop={6}
        >
          {retrying ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Text style={styles.retryText}>Coba Lagi</Text>
          )}
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    backgroundColor: '#b45309',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  text: {
    color: '#fef3c7',
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  retryBtn: {
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(254, 243, 199, 0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    minWidth: 68,
    alignItems: 'center',
  },
  retryText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
});
