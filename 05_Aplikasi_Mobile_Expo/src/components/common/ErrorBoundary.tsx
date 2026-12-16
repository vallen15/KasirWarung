import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Terjadi kesalahan tampilan yang tidak terduga.',
    };
  }

  componentDidCatch(error: Error) {
    // Log error untuk keperluan debugging tanpa menghentikan aplikasi secara tiba-tiba
    if (typeof console !== 'undefined' && console.error) {
      console.error('[ErrorBoundary]', error);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <View style={styles.card}>
            <View style={styles.iconBox}>
              <Ionicons name="warning-outline" size={32} color="#f59e0b" />
            </View>
            <Text style={styles.title}>Terjadi Gangguan Tampilan</Text>
            <Text style={styles.desc}>
              Aplikasi berhasil dicegah dari crash. Tekan tombol di bawah untuk memuat ulang tampilan kasir Anda.
            </Text>
            {this.state.errorMessage ? (
              <Text style={styles.detail} numberOfLines={3}>
                {this.state.errorMessage}
              </Text>
            ) : null}
            <Pressable onPress={this.handleReset} style={styles.retryBtn}>
              <Ionicons name="refresh-outline" size={16} color="#ffffff" />
              <Text style={styles.retryText}>Muat Ulang Aplikasi</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090e1a',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1f2937',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  desc: {
    color: '#94a3b8',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  detail: {
    color: '#fca5a5',
    fontSize: 10,
    fontFamily: 'monospace',
    textAlign: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    width: '100%',
  },
  retryBtn: {
    marginTop: 6,
    backgroundColor: '#10b981',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  retryText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
});
