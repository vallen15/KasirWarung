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
import { useAuthStore } from '../../store/useAuthStore';
import { useSecurityStore } from '../../store/useSecurityStore';
import { useTheme } from '../../hooks/useTheme';
import { StaffMember, StaffRole } from '../../types/auth.types';
import { VirtualKeypad } from '../common/VirtualKeypad';
import { openPrivacyPolicy } from '../../constants/legal';
import { showConfirm, showAlert } from '../../utils/dialog';

interface StaffSwitchModalProps {
  visible: boolean;
  onClose: () => void;
}

const ROLE_LABELS: Record<StaffRole, { label: string; icon: any }> = {
  owner: { label: 'Owner / Admin', icon: 'shield-checkmark-outline' },
  cashier: { label: 'Kasir', icon: 'cart-outline' },
  kitchen: { label: 'Dapur / Koki', icon: 'restaurant-outline' },
};

export const StaffSwitchModal: React.FC<StaffSwitchModalProps> = ({
  visible,
  onClose,
}) => {
  const theme = useTheme();
  const {
    store,
    staffList,
    authStaff,
    activeStaff,
    setActiveStaffDirect,
    setPinLocked,
    deleteMyAccount,
    signOut,
  } = useAuthStore();
  const { verifyStaffPinWithLockout, getRemainingLockoutSeconds } = useSecurityStore();

  const [selectedTarget, setSelectedTarget] = useState<StaffMember | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [lockoutSec, setLockoutSec] = useState(0);
  const [isVerifying, setIsVerifying] = useState(false);

  const pinRef = useRef('');
  const verifyingRef = useRef(false);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeList = staffList.filter((s) => s.isActive);
  const authRole = authStaff?.role ?? 'cashier';

  const cancelPendingClear = () => {
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
  };

  const resetPinBuffer = () => {
    cancelPendingClear();
    pinRef.current = '';
    setPinInput('');
  };

  useEffect(() => {
    if (visible) {
      cancelPendingClear();
      verifyingRef.current = false;
      setIsVerifying(false);
      setSelectedTarget(null);
      resetPinBuffer();
      setErrorMsg('');
      setLockoutSec(getRemainingLockoutSeconds());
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
          setErrorMsg('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutSec]);

  const handleSelectStaff = (staff: StaffMember) => {
    setErrorMsg('');
    if (staff.id === activeStaff?.id) {
      onClose();
      return;
    }

    if (authRole !== 'owner' && staff.role === 'owner') {
      setErrorMsg('Akun login saat ini bukan Owner. Masuk dengan akun Owner untuk akses penuh.');
      return;
    }

    const needsPin = activeStaff?.role !== 'owner' || staff.role === 'owner';
    if (!needsPin) {
      setActiveStaffDirect(staff);
      onClose();
      return;
    }

    setSelectedTarget(staff);
    resetPinBuffer();
    setLockoutSec(getRemainingLockoutSeconds());
  };

  const handleDigit = async (digit: string) => {
    if (!selectedTarget || lockoutSec > 0 || verifyingRef.current) return;
    cancelPendingClear();
    if (pinRef.current.length >= 4) return;

    const nextPin = pinRef.current + digit;
    pinRef.current = nextPin;
    setPinInput(nextPin);
    if (errorMsg) setErrorMsg('');

    if (nextPin.length === 4) {
      verifyingRef.current = true;
      setIsVerifying(true);
      try {
        const res = await verifyStaffPinWithLockout({
          storeId: store?.id,
          inputPin: nextPin,
          staffList,
          targetStaffId: selectedTarget.id,
          actionName: `Ganti Staf ke ${selectedTarget.fullName} (${selectedTarget.role.toUpperCase()})`,
        });

        if (res.success && res.matchedStaff) {
          setSelectedTarget(null);
          resetPinBuffer();
          setErrorMsg('');
          setActiveStaffDirect(res.matchedStaff);
          onClose();
        } else {
          setErrorMsg(res.message || 'PIN Salah');
          if (res.isLocked && res.remainingSeconds) {
            setLockoutSec(res.remainingSeconds);
          }
          clearTimerRef.current = setTimeout(() => {
            pinRef.current = '';
            setPinInput('');
            clearTimerRef.current = null;
          }, 400);
        }
      } catch {
        setErrorMsg('Gagal memverifikasi PIN. Silakan coba lagi.');
        resetPinBuffer();
      } finally {
        verifyingRef.current = false;
        setIsVerifying(false);
      }
    }
  };

  const handleClearPin = () => {
    if (lockoutSec > 0 || verifyingRef.current) return;
    resetPinBuffer();
    setErrorMsg('');
  };

  const handleBackspacePin = () => {
    if (lockoutSec > 0 || verifyingRef.current) return;
    cancelPendingClear();
    if (pinRef.current.length > 0) {
      const next = pinRef.current.slice(0, -1);
      pinRef.current = next;
      setPinInput(next);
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
                Profil Staf & Role Aktif
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                {store?.name} • Kode Toko: {store?.storeCode}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setSelectedTarget(null);
                setErrorMsg('');
                onClose();
              }}
              hitSlop={8}
            >
              <Ionicons name="close" size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          {errorMsg ? (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
              ]}
            >
              <Text style={[styles.errorText, { color: theme.dangerText }]}>
                {errorMsg}
              </Text>
            </View>
          ) : null}

          {selectedTarget ? (
            <ScrollView
              style={styles.pinScroll}
              contentContainerStyle={styles.pinBox}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={[styles.pinPromptTitle, { color: theme.textPrimary }]}>
                Masukkan PIN untuk {selectedTarget.fullName}
              </Text>
              <Text style={[styles.pinPromptSub, { color: theme.textSecondary }]}>
                {isVerifying
                  ? 'Memverifikasi PIN...'
                  : `Role: ${ROLE_LABELS[selectedTarget.role].label}`}
              </Text>
              <VirtualKeypad
                pinValue={pinInput}
                isLocked={lockoutSec > 0}
                isDisabled={isVerifying}
                lockoutRemaining={lockoutSec}
                onPressDigit={handleDigit}
                onPressClear={handleClearPin}
                onPressBackspace={handleBackspacePin}
              />
              <Pressable
                disabled={isVerifying}
                onPress={() => {
                  setSelectedTarget(null);
                  resetPinBuffer();
                  setErrorMsg('');
                }}
                style={[
                  styles.cancelBtn,
                  { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                ]}
              >
                <Text style={[styles.cancelText, { color: theme.textSecondary }]}>
                  Kembali ke Daftar Staf
                </Text>
              </Pressable>
            </ScrollView>
          ) : (
            <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
              {activeList.map((st) => {
                const isSelected = st.id === activeStaff?.id;
                const isLockedOwner = authRole !== 'owner' && st.role === 'owner';
                const meta = ROLE_LABELS[st.role];

                return (
                  <Pressable
                    key={st.id}
                    onPress={() => handleSelectStaff(st)}
                    style={[
                      styles.staffRow,
                      {
                        backgroundColor: isSelected ? theme.accentSoft : theme.bgSurface,
                        borderColor: isSelected ? theme.accentBorder : theme.borderSubtle,
                        opacity: isLockedOwner ? 0.55 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.avatar,
                        {
                          backgroundColor: isSelected ? theme.accent : theme.bgElevated,
                        },
                      ]}
                    >
                      <Ionicons
                        name={meta.icon}
                        size={18}
                        color={isSelected ? '#ffffff' : theme.textSecondary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.staffName, { color: theme.textPrimary }]}>
                        {st.fullName}
                      </Text>
                      <Text style={[styles.staffRole, { color: theme.textSecondary }]}>
                        {meta.label}
                        {isLockedOwner ? ' • Perlu Login Owner' : ''}
                      </Text>
                    </View>
                    {isSelected ? (
                      <View style={[styles.activeBadge, { backgroundColor: theme.accent }]}>
                        <Text style={styles.activeBadgeText}>Aktif</Text>
                      </View>
                    ) : (
                      <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          <View style={styles.bottomActions}>
            <Pressable
              onPress={() => {
                onClose();
                setPinLocked(true);
              }}
              style={[
                styles.lockBtn,
                { backgroundColor: theme.warningSoft, borderColor: theme.warningBorder },
              ]}
            >
              <Ionicons name="lock-closed-outline" size={15} color={theme.warningText} />
              <Text style={[styles.lockBtnText, { color: theme.warningText }]}>
                Kunci Layar PIN
              </Text>
            </Pressable>

            <Pressable
              onPress={async () => {
                onClose();
                await signOut();
              }}
              style={[
                styles.signOutBtn,
                { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
              ]}
            >
              <Ionicons name="log-out-outline" size={15} color={theme.dangerText} />
              <Text style={[styles.signOutText, { color: theme.dangerText }]}>
                Sign Out
              </Text>
            </Pressable>
          </View>

          <View style={[styles.legalRow, { borderTopColor: theme.borderSubtle }]}>
            <Pressable onPress={openPrivacyPolicy} hitSlop={8}>
              <Text style={[styles.legalLink, { color: theme.textSecondary }]}>
                Kebijakan Privasi
              </Text>
            </Pressable>
            <Text style={{ color: theme.textMuted, fontSize: 11 }}>•</Text>
            <Pressable
              hitSlop={8}
              onPress={() => {
                const isOwnerAccount = authRole === 'owner';
                showConfirm({
                  title: 'Hapus Akun Permanen?',
                  message: isOwnerAccount
                    ? 'Akun Owner beserta seluruh data warung Anda akan dihapus PERMANEN dari database dan tidak dapat dikembalikan.'
                    : 'Akun staf Anda akan dihapus PERMANEN dari toko ini. Data toko Owner tetap aman.',
                  confirmText: 'Ya, Hapus Akun',
                  cancelText: 'Batal',
                  destructive: true,
                  onConfirm: async () => {
                    onClose();
                    const res = await deleteMyAccount();
                    if (!res.success) {
                      showAlert('Gagal Menghapus Akun', res.message || 'Silakan coba lagi.');
                    } else {
                      showAlert('Akun Dihapus', res.message || 'Akun berhasil dihapus.');
                    }
                  },
                });
              }}
            >
              <Text style={[styles.legalLink, { color: theme.dangerText }]}>
                Hapus Akun
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  card: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderRadius: 20,
    padding: 18,
    gap: 12,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    paddingBottom: 10,
  },
  title: { fontSize: 15, fontWeight: '800' },
  subtitle: { fontSize: 11, marginTop: 2 },
  errorBox: { borderWidth: 1, borderRadius: 10, padding: 8 },
  errorText: { fontSize: 11, fontWeight: '700' },
  listScroll: { maxHeight: 260 },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffName: { fontSize: 13, fontWeight: '700' },
  staffRole: { fontSize: 10, marginTop: 1 },
  activeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  activeBadgeText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  pinScroll: { width: '100%' },
  pinBox: { width: '100%', gap: 4, alignItems: 'center', paddingBottom: 4 },
  pinPromptTitle: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
  pinPromptSub: { fontSize: 11, textAlign: 'center' },
  cancelBtn: {
    width: '100%',
    borderWidth: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelText: { fontSize: 12, fontWeight: '700' },
  bottomActions: { flexDirection: 'row', gap: 8 },
  lockBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  lockBtnText: { fontSize: 11, fontWeight: '800' },
  signOutBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  signOutText: { fontSize: 11, fontWeight: '800' },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  legalLink: {
    fontSize: 11,
    fontWeight: '700',
  },
});
