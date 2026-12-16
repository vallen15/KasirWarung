import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/useAuthStore';
import { useSecurityStore } from '../../store/useSecurityStore';
import { useTheme } from '../../hooks/useTheme';
import { VirtualKeypad } from '../common/VirtualKeypad';

export const PinLockScreen: React.FC = () => {
  const theme = useTheme();
  const { store, staffList, authStaff, setActiveStaffDirect, signOut } = useAuthStore();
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
    return () => cancelPendingClear();
  }, []);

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
    if (lockoutSec > 0 || verifyingRef.current) return;
    cancelPendingClear();
    if (pinRef.current.length >= 4) return;

    const nextPin = pinRef.current + digit;
    pinRef.current = nextPin;
    setPinBuffer(nextPin);

    if (nextPin.length === 4) {
      verifyingRef.current = true;
      setIsVerifying(true);
      try {
        const res = await verifyStaffPinWithLockout({
          storeId: store?.id,
          inputPin: nextPin,
          staffList: eligibleStaff,
          actionName: 'Buka Kunci Layar PIN Kasir',
        });

        if (res.success && res.matchedStaff) {
          setIsError(false);
          setFeedback(`Masuk sebagai ${res.matchedStaff.fullName}`);
          clearTimerRef.current = setTimeout(() => {
            pinRef.current = '';
            setPinBuffer('');
            setActiveStaffDirect(res.matchedStaff!);
            clearTimerRef.current = null;
          }, 250);
        } else {
          setIsError(true);
          const ownerPinMatchedWhileNonOwner =
            authRole !== 'owner' &&
            staffList.some(
              (s) => s.isActive && s.role === 'owner' && String(s.pinCode || '').trim() === nextPin
            );
          setFeedback(
            ownerPinMatchedWhileNonOwner
              ? 'Akun login ini bukan Owner. Masuk dengan akun Owner untuk akses penuh.'
              : res.message || 'PIN Salah'
          );
          if (res.isLocked && res.remainingSeconds) {
            setLockoutSec(res.remainingSeconds);
          }
          clearTimerRef.current = setTimeout(() => {
            pinRef.current = '';
            setPinBuffer('');
            clearTimerRef.current = null;
          }, 450);
        }
      } catch {
        setIsError(true);
        setFeedback('Gagal memverifikasi PIN. Coba lagi.');
        pinRef.current = '';
        setPinBuffer('');
      } finally {
        verifyingRef.current = false;
        setIsVerifying(false);
      }
    }
  };

  const handleClear = () => {
    if (lockoutSec > 0 || verifyingRef.current) return;
    cancelPendingClear();
    pinRef.current = '';
    setPinBuffer('');
    setIsError(false);
    setFeedback('Masukkan 4 Digit PIN Karyawan');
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
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bgCanvas }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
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
          isDisabled={isVerifying}
          lockoutRemaining={lockoutSec}
          onPressDigit={handleDigit}
          onPressClear={handleClear}
          onPressBackspace={handleBackspace}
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

        <Pressable
          onPress={signOut}
          style={[
            styles.signOutBtn,
            { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
          ]}
        >
          <Ionicons name="log-out-outline" size={14} color={theme.dangerText} />
          <Text style={[styles.signOutText, { color: theme.dangerText }]}>
            Keluar Akun (Sign Out)
          </Text>
        </Pressable>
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
  signOutBtn: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  signOutText: { fontSize: 11, fontWeight: '800' },
});
