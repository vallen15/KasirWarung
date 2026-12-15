import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/useAuthStore';
import { useSecurityStore } from '../../store/useSecurityStore';
import { useTheme } from '../../hooks/useTheme';
import { VirtualKeypad } from '../common/VirtualKeypad';

export const PinLockScreen: React.FC = () => {
  const theme = useTheme();
  const { store, staffList, authStaff, setActiveStaffDirect } = useAuthStore();
  const { verifyStaffPinWithLockout, getRemainingLockoutSeconds } = useSecurityStore();
  const authRole = authStaff?.role ?? 'cashier';
  const eligibleStaff = staffList.filter(
    (s) => s.isActive && (authRole === 'owner' || s.role !== 'owner')
  );

  const [pinBuffer, setPinBuffer] = useState('');
  const [feedback, setFeedback] = useState('Masukkan 4 Digit PIN Karyawan');
  const [isError, setIsError] = useState(false);
  const [lockoutSec, setLockoutSec] = useState<number>(() => getRemainingLockoutSeconds());
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (lockoutSec <= 0) return;
    const interval = setInterval(() => {
      setLockoutSec((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setFeedback('Masukkan 4 Digit PIN Karyawan');
          setIsError(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutSec]);

  const handleDigit = async (digit: string) => {
    if (lockoutSec > 0 || isVerifying || pinBuffer.length >= 4) return;
    const nextPin = pinBuffer + digit;
    setPinBuffer(nextPin);

    if (nextPin.length === 4) {
      setIsVerifying(true);
      const res = await verifyStaffPinWithLockout({
        storeId: store?.id,
        inputPin: nextPin,
        staffList: eligibleStaff,
        actionName: 'Buka Kunci Layar PIN Kasir',
      });
      setIsVerifying(false);

      if (res.success && res.matchedStaff) {
        setIsError(false);
        setFeedback(`Masuk sebagai ${res.matchedStaff.fullName}`);
        setTimeout(() => {
          setPinBuffer('');
          setActiveStaffDirect(res.matchedStaff!);
        }, 250);
      } else {
        setIsError(true);
        const ownerPinMatchedWhileNonOwner =
          authRole !== 'owner' &&
          staffList.some((s) => s.isActive && s.role === 'owner' && s.pinCode === nextPin);
        setFeedback(
          ownerPinMatchedWhileNonOwner
            ? 'Akun login ini bukan Owner. Masuk dengan akun Owner untuk akses penuh.'
            : res.message || 'PIN Salah'
        );
        if (res.isLocked && res.remainingSeconds) {
          setLockoutSec(res.remainingSeconds);
        }
        setTimeout(() => {
          setPinBuffer('');
        }, 450);
      }
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bgCanvas }]}
      contentContainerStyle={styles.content}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        <View style={[styles.logoBadge, { backgroundColor: theme.accent }]}>
          <Ionicons name="lock-closed" size={26} color="#ffffff" />
        </View>
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          {store?.name || 'DeePOS Kasir Warung & Resto'}
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Layar Terkunci • Masuk dengan 4-Digit PIN Staf
        </Text>

        <Text
          style={[
            styles.feedback,
            { color: isError ? theme.dangerText : theme.accentText },
          ]}
          accessibilityLabel={feedback}
        >
          {isVerifying ? 'Memverifikasi...' : feedback}
        </Text>

        <VirtualKeypad
          pinValue={pinBuffer}
          isLocked={lockoutSec > 0}
          lockoutRemaining={lockoutSec}
          onPressDigit={handleDigit}
          onPressClear={() => {
            setPinBuffer('');
            setIsError(false);
            setFeedback('Masukkan 4 Digit PIN Karyawan');
          }}
          onPressBackspace={() => setPinBuffer((p) => p.slice(0, -1))}
        />

        <View
          style={[
            styles.hintBox,
            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
          ]}
        >
          <Text style={[styles.hintTitle, { color: theme.textSecondary }]}>
            Staf Tersedia di Perangkat Ini ({eligibleStaff.length}):
          </Text>
          {eligibleStaff.map((s) => (
            <Text key={s.id} style={[styles.hintItem, { color: theme.textMuted }]}>
              • {s.fullName} ({s.role.toUpperCase()})
            </Text>
          ))}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  logoBadge: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: { fontSize: 17, fontWeight: '900', textAlign: 'center' },
  subtitle: { fontSize: 11, textAlign: 'center' },
  feedback: { fontSize: 12, fontWeight: '800', marginTop: 4 },
  hintBox: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 3,
    marginTop: 4,
  },
  hintTitle: { fontSize: 10, fontWeight: '800', marginBottom: 2 },
  hintItem: { fontSize: 10, fontWeight: '600' },
});
