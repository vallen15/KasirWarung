import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/useAuthStore';

interface OpenShiftModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenShift: (
    cashier: string,
    initialCash: number
  ) => Promise<{ success: boolean; message?: string }>;
}

export const OpenShiftModal: React.FC<OpenShiftModalProps> = ({
  visible,
  onClose,
  onOpenShift,
}) => {
  const theme = useTheme();
  const activeStaff = useAuthStore((s) => s.activeStaff);
  const [cashier, setCashier] = useState<string>(activeStaff?.fullName || 'Kasir');
  const [initialCashText, setInitialCashText] = useState<string>('200000');
  const [error, setError] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && activeStaff?.fullName) {
      setCashier(activeStaff.fullName);
    }
  }, [visible, activeStaff]);

  const handleStartShift = async () => {
    const cash = parseFloat(initialCashText);
    setSaving(true);
    const result = await onOpenShift(cashier, cash);
    setSaving(false);

    if (result.success) {
      setError('');
      onClose();
    } else {
      setError(result.message || 'Gagal membuka shift');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: theme.overlay }]}>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: theme.borderSubtle }]}>
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.title, { color: theme.textPrimary }]}
                accessibilityLabel="Buka Shift Kasir Baru"
              >
                Buka Shift Kasir Baru
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Masukkan modal awal kas di laci sebelum memulai dinas
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          {error ? (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
              ]}
            >
              <Text style={[styles.errorText, { color: theme.dangerText }]}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                Nama Petugas Kasir
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.bgInput,
                    borderColor: theme.borderMedium,
                    color: theme.textPrimary,
                  },
                ]}
                placeholder="Nama Petugas Kasir"
                placeholderTextColor={theme.textMuted}
                value={cashier}
                onChangeText={setCashier}
                accessible={true}
                accessibilityLabel="Nama Petugas Kasir"
                testID="input-cashier-name"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                Modal Awal Kas (Cash Float)
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.bgInput,
                    borderColor: theme.borderMedium,
                    color: theme.textPrimary,
                  },
                ]}
                keyboardType="numeric"
                placeholder="Modal Awal Kas"
                placeholderTextColor={theme.textMuted}
                value={initialCashText}
                onChangeText={setInitialCashText}
                accessible={true}
                accessibilityLabel="Modal Awal Kas"
                testID="input-initial-cash"
              />
            </View>

            <View
              style={[
                styles.infoBox,
                { backgroundColor: theme.infoSoft, borderColor: theme.infoBorder },
              ]}
            >
              <Ionicons name="information-circle-outline" size={15} color={theme.infoText} />
              <Text style={[styles.infoText, { color: theme.infoText }]}>
                Uang modal awal digunakan sebagai uang kembalian. Sistem otomatis
                merekonsiliasi kas di akhir shift.
              </Text>
            </View>
          </View>

          <Pressable
            disabled={saving}
            onPress={handleStartShift}
            accessible={true}
            accessibilityLabel="Mulai Shift Kasir Sekarang"
            testID="btn-start-shift"
            style={[
              styles.startBtn,
              { backgroundColor: theme.accent, opacity: saving ? 0.6 : 1 },
            ]}
          >
            <Text style={styles.startBtnText}>
              {saving ? 'Membuka Shift...' : 'Mulai Shift Kasir Sekarang'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderRadius: 20,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    paddingBottom: 10,
    marginBottom: 12,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 10,
    marginTop: 2,
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    marginBottom: 10,
  },
  errorText: {
    fontSize: 10,
    fontWeight: '700',
  },
  form: {
    gap: 12,
    marginBottom: 16,
  },
  fieldGroup: {
    gap: 4,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  infoBox: {
    borderRadius: 8,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    borderWidth: 1,
  },
  infoText: {
    fontSize: 10,
    lineHeight: 14,
    flex: 1,
  },
  startBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  startBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
});
