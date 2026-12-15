import React, { useState } from 'react';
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

interface CashInModalProps {
  visible: boolean;
  onClose: () => void;
  onSaveCashIn: (amount: number, reason: string) => Promise<{ success: boolean; message?: string }>;
}

export const CashInModal: React.FC<CashInModalProps> = ({
  visible,
  onClose,
  onSaveCashIn,
}) => {
  const theme = useTheme();
  const [amountText, setAmountText] = useState<string>('100000');
  const [reason, setReason] = useState<string>('Tambah Uang Pecahan Kembalian');
  const [error, setError] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const amount = parseFloat(amountText);
    if (isNaN(amount) || amount <= 0) {
      setError('Nominal kas masuk harus bernilai lebih dari Rp 0!');
      return;
    }
    if (!reason.trim()) {
      setError('Keterangan kas masuk wajib diisi!');
      return;
    }

    setSaving(true);
    const res = await onSaveCashIn(amount, reason.trim());
    setSaving(false);

    if (res.success) {
      setError('');
      onClose();
    } else {
      setError(res.message || 'Gagal menyimpan kas masuk.');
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
            <View>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Catat Kas Masuk Tambahan
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Tambah Modal / Uang Pecahan ke Laci Kasir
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
                Nominal Kas Masuk (Rp)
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
                value={amountText}
                onChangeText={setAmountText}
                placeholder="Contoh: 100000"
                placeholderTextColor={theme.textMuted}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                Keterangan Kas Masuk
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
                value={reason}
                onChangeText={setReason}
                placeholder="Contoh: Tambah uang receh kembalian"
                placeholderTextColor={theme.textMuted}
              />
            </View>
          </View>

          <Pressable
            disabled={saving}
            onPress={handleSave}
            accessible={true}
            accessibilityLabel="Simpan Kas Masuk"
            style={[
              styles.submitBtn,
              { backgroundColor: theme.accent, opacity: saving ? 0.6 : 1 },
            ]}
          >
            <Text style={styles.submitBtnText}>
              {saving ? 'Menyimpan...' : 'Simpan Kas Masuk'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: {
    width: '100%',
    maxWidth: 380,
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
  title: { fontSize: 13, fontWeight: '800' },
  subtitle: { fontSize: 10, marginTop: 2 },
  errorBox: { borderWidth: 1, borderRadius: 8, padding: 8, marginBottom: 10 },
  errorText: { fontSize: 10, fontWeight: '700' },
  form: { gap: 12, marginBottom: 16 },
  fieldGroup: { gap: 4 },
  label: { fontSize: 10, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
  },
  submitBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  submitBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
});
