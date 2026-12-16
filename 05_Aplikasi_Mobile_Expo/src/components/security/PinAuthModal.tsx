import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { VirtualKeypad } from '../common/VirtualKeypad';
import { useSecurityStore } from '../../store/useSecurityStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useTheme } from '../../hooks/useTheme';

interface PinAuthModalProps {
  visible: boolean;
  actionTitle: string;
  cashierName: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const PinAuthModal: React.FC<PinAuthModalProps> = ({
  visible,
  actionTitle,
  cashierName,
  onClose,
  onSuccess,
}) => {
  const theme = useTheme();
  const [pinBuffer, setPinBuffer] = useState<string>('');
  const [feedbackMessage, setFeedbackMessage] = useState<string>('Masukkan 4 Digit PIN Owner');
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  const store = useAuthStore((s) => s.store);
  const staffList = useAuthStore((s) => s.staffList);
  const verifyPin = useSecurityStore((state) => state.verifyPin);
  const getRemainingLockoutSeconds = useSecurityStore(
    (state) => state.getRemainingLockoutSeconds
  );

  const [lockoutSec, setLockoutSec] = useState<number>(0);

  const pinRef = useRef('');
  const verifyingRef = useRef(false);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelPendingClear = () => {
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (visible) {
      cancelPendingClear();
      pinRef.current = '';
      verifyingRef.current = false;
      setPinBuffer('');
      setIsSuccess(false);
      setIsVerifying(false);
      const remaining = getRemainingLockoutSeconds();
      setLockoutSec(remaining);
      if (remaining > 0) {
        setFeedbackMessage(`Akses Diblokir (${remaining}d)`);
      } else {
        setFeedbackMessage('Masukkan 4 Digit PIN Owner');
      }
    } else {
      cancelPendingClear();
    }
    return () => cancelPendingClear();
  }, [visible]);

  useEffect(() => {
    if (lockoutSec <= 0) return;
    const interval = setInterval(() => {
      setLockoutSec((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setFeedbackMessage('Masukkan 4 Digit PIN Owner');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [lockoutSec]);

  const handleDigit = async (digit: string) => {
    if (lockoutSec > 0 || isSuccess || verifyingRef.current) return;
    cancelPendingClear();

    if (pinRef.current.length < 4) {
      const nextPin = pinRef.current + digit;
      pinRef.current = nextPin;
      setPinBuffer(nextPin);

      if (nextPin.length === 4) {
        verifyingRef.current = true;
        setIsVerifying(true);
        try {
          const ownerPins = staffList
            .filter((s) => s.role === 'owner' && s.isActive)
            .map((s) => ({ fullName: s.fullName, pinCode: s.pinCode }));

          const res = await verifyPin({
            storeId: store?.id,
            inputPin: nextPin,
            actionName: actionTitle,
            cashierName,
            ownerPins,
          });

          if (res.success) {
            setIsSuccess(true);
            setFeedbackMessage('Otorisasi Disetujui');
            clearTimerRef.current = setTimeout(() => {
              onSuccess();
              onClose();
              clearTimerRef.current = null;
            }, 350);
          } else {
            setFeedbackMessage(res.message || 'PIN Salah');
            if (res.isLocked && res.remainingSeconds) {
              setLockoutSec(res.remainingSeconds);
            }
            clearTimerRef.current = setTimeout(() => {
              pinRef.current = '';
              setPinBuffer('');
              clearTimerRef.current = null;
            }, 500);
          }
        } catch {
          setFeedbackMessage('Gagal memverifikasi PIN. Coba lagi.');
          pinRef.current = '';
          setPinBuffer('');
        } finally {
          verifyingRef.current = false;
          setIsVerifying(false);
        }
      }
    }
  };

  const handleClear = () => {
    if (lockoutSec > 0 || verifyingRef.current) return;
    cancelPendingClear();
    pinRef.current = '';
    setPinBuffer('');
    setFeedbackMessage('Masukkan 4 Digit PIN Owner');
  };

  const handleBackspace = () => {
    if (lockoutSec > 0 || verifyingRef.current) return;
    cancelPendingClear();
    if (pinRef.current.length > 0) {
      const next = pinRef.current.slice(0, -1);
      pinRef.current = next;
      setPinBuffer(next);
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
              <Text
                style={[styles.title, { color: theme.textPrimary }]}
                accessibilityLabel="Otorisasi PIN Supervisor"
              >
                Otorisasi PIN Owner
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Proteksi Keamanan Transaksi Kasir
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View
              style={[
                styles.warningCard,
                { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
              ]}
            >
              <View style={styles.warningTitleRow}>
                <Ionicons name="shield-outline" size={14} color={theme.dangerText} />
                <Text style={[styles.warningTitle, { color: theme.dangerText }]}>
                  PERINGATAN: Otorisasi Khusus
                </Text>
              </View>
              <Text style={[styles.warningAction, { color: theme.textPrimary }]}>
                {actionTitle}
              </Text>
              <Text style={[styles.warningReason, { color: theme.textSecondary }]}>
                Diperlukan PIN Owner untuk memvalidasi pembatalan ini.
              </Text>
            </View>

            <View style={styles.feedbackContainer}>
              <Text
                style={[
                  styles.feedbackText,
                  {
                    color: feedbackMessage.includes('Salah') || feedbackMessage.includes('Gagal')
                      ? theme.dangerText
                      : feedbackMessage.includes('Disetujui')
                      ? theme.accentText
                      : theme.textSecondary,
                  },
                ]}
                accessibilityLabel={feedbackMessage}
              >
                {isVerifying ? 'Memverifikasi...' : feedbackMessage}
              </Text>
            </View>

            <VirtualKeypad
              pinValue={pinBuffer}
              isLocked={lockoutSec > 0}
              isDisabled={isVerifying || isSuccess}
              lockoutRemaining={lockoutSec}
              onPressDigit={handleDigit}
              onPressClear={handleClear}
              onPressBackspace={handleBackspace}
            />
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              style={[
                styles.cancelBtn,
                { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
              ]}
              accessible={true}
              accessibilityLabel="Batal"
            >
              <Text style={[styles.cancelText, { color: theme.textSecondary }]}>Batal</Text>
            </Pressable>
          </View>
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
    maxWidth: 380,
    maxHeight: '92%',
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
    marginBottom: 10,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 10,
    marginTop: 2,
  },
  warningCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    gap: 3,
  },
  warningTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  warningTitle: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  warningAction: {
    fontSize: 11,
    fontWeight: '700',
  },
  warningReason: {
    fontSize: 9,
  },
  feedbackContainer: {
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  feedbackText: {
    fontSize: 11,
    fontWeight: '700',
  },
  footer: {
    marginTop: 8,
  },
  cancelBtn: {
    borderWidth: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
