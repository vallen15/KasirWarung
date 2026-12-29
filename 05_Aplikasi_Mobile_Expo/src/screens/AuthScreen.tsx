import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../hooks/useTheme';

type AuthMode = 'login' | 'register_owner' | 'join_staff';

export const AuthScreen: React.FC = () => {
  const theme = useTheme();
  const {
    session,
    store,
    isLoading,
    signInWithEmail,
    signUpOwner,
    signUpOrJoinAsStaff,
    completeOwnerOnboarding,
    claimStaffMembership,
    resetPassword,
    signOut,
  } = useAuthStore();

  const [mode, setMode] = useState<AuthMode>('login');
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Owner onboarding fields
  const [storeName, setStoreName] = useState('Warung Nusantara');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPin, setOwnerPin] = useState('1234');
  const [seedDemo, setSeedDemo] = useState(true);

  // Staff join fields
  const [storeCode, setStoreCode] = useState('');
  const [staffPin, setStaffPin] = useState('');
  const [isExistingStaffAccount, setIsExistingStaffAccount] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Logged in to Supabase Auth, but has no store yet
  const isPostAuthOnboarding = Boolean(session && !store);
  const [onboardingTab, setOnboardingTab] = useState<'owner' | 'staff'>('owner');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const handleLogin = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Email dan password wajib diisi.');
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg('Format email tidak valid.');
      return;
    }
    const res = await signInWithEmail(email, password);
    if (!res.success) {
      setErrorMsg(res.message || 'Gagal masuk.');
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg('Masukkan email akun Anda terlebih dahulu.');
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg('Format email tidak valid.');
      return;
    }
    const res = await resetPassword(email);
    if (!res.success) {
      setErrorMsg(res.message || 'Gagal mengirim tautan reset password.');
    } else {
      setInfoMsg(
        res.message || 'Tautan reset password telah dikirim ke email Anda.'
      );
      setIsForgotMode(false);
    }
  };

  const handleRegisterOwner = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!EMAIL_REGEX.test(email.trim()) || password.length < 6) {
      setErrorMsg('Masukkan email valid dan password minimal 6 karakter.');
      return;
    }
    if (!storeName.trim() || !ownerName.trim()) {
      setErrorMsg('Nama warung dan nama pemilik wajib diisi.');
      return;
    }
    if (!/^\d{4}$/.test(ownerPin.trim())) {
      setErrorMsg('PIN Owner harus tepat 4 digit angka.');
      return;
    }

    const res = await signUpOwner({
      email,
      password,
      storeName,
      ownerName,
      ownerPin,
      seedDemo,
    });

    if (!res.success) {
      setErrorMsg(res.message || 'Gagal mendaftarkan warung.');
    } else if (res.needsEmailVerification && res.message) {
      setInfoMsg(res.message);
      setMode('login');
    }
  };

  const handleJoinStaff = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!EMAIL_REGEX.test(email.trim()) || password.length < 6) {
      setErrorMsg('Masukkan email valid dan password minimal 6 karakter.');
      return;
    }
    if (!storeCode.trim() || !/^\d{4}$/.test(staffPin.trim())) {
      setErrorMsg('Masukkan Kode Toko dan PIN Staf 4 digit dari Owner.');
      return;
    }

    const res = await signUpOrJoinAsStaff({
      email,
      password,
      storeCode,
      pinCode: staffPin,
      isExistingAccount: isExistingStaffAccount,
    });

    if (!res.success) {
      setErrorMsg(res.message || 'Gagal bergabung ke warung.');
    } else if (res.needsEmailVerification && res.message) {
      setInfoMsg(res.message);
      setMode('login');
    }
  };

  const handleCompleteOnboarding = async () => {
    setErrorMsg('');
    if (onboardingTab === 'owner') {
      if (!storeName.trim() || !ownerName.trim() || !/^\d{4}$/.test(ownerPin.trim())) {
        setErrorMsg('Lengkapi nama warung, nama owner, dan PIN 4 digit.');
        return;
      }
      const res = await completeOwnerOnboarding({
        storeName,
        ownerName,
        ownerPin,
        seedDemo,
      });
      if (!res.success) setErrorMsg(res.message || 'Gagal membuat toko.');
    } else {
      if (!storeCode.trim() || !/^\d{4}$/.test(staffPin.trim())) {
        setErrorMsg('Masukkan Kode Toko dan PIN Staf 4 digit.');
        return;
      }
      const res = await claimStaffMembership(storeCode, staffPin);
      if (!res.success) setErrorMsg(res.message || 'Gagal bergabung ke toko.');
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bgCanvas }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Brand Header */}
      <View style={styles.brandBox}>
        <View style={[styles.logoCircle, { backgroundColor: theme.accent }]}>
          <Ionicons name="storefront" size={30} color="#ffffff" />
        </View>
        <Text style={[styles.brandTitle, { color: theme.textPrimary }]}>
          DeePOS Kasir Warung & Resto
        </Text>
        <Text style={[styles.brandSub, { color: theme.textSecondary }]}>
          Kasir Warung & Resto • HPP, Dapur KDS, PIN & Shift
        </Text>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: theme.bgCard, borderColor: theme.borderSubtle },
        ]}
      >
        {isPostAuthOnboarding ? (
          <>
            <View style={styles.onboardingHeader}>
              <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                Lengkapi Akses Warung
              </Text>
              <Pressable onPress={signOut}>
                <Text style={[styles.logoutLink, { color: theme.dangerText }]}>
                  Keluar
                </Text>
              </Pressable>
            </View>
            <Text style={[styles.cardSub, { color: theme.textSecondary }]}>
              Akun {session?.user?.email} belum terhubung ke warung mana pun.
            </Text>

            <View style={[styles.tabRow, { backgroundColor: theme.bgSurface }]}>
              <Pressable
                onPress={() => setOnboardingTab('owner')}
                style={[
                  styles.tabBtn,
                  onboardingTab === 'owner' && { backgroundColor: theme.accent },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: onboardingTab === 'owner' ? '#fff' : theme.textSecondary },
                  ]}
                >
                  Buat Warung Baru
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setOnboardingTab('staff')}
                style={[
                  styles.tabBtn,
                  onboardingTab === 'staff' && { backgroundColor: theme.accent },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: onboardingTab === 'staff' ? '#fff' : theme.textSecondary },
                  ]}
                >
                  Gabung Staf
                </Text>
              </Pressable>
            </View>

            {errorMsg ? (
              <View
                style={[
                  styles.alertBox,
                  { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
                ]}
              >
                <Text style={[styles.alertText, { color: theme.dangerText }]}>
                  {errorMsg}
                </Text>
              </View>
            ) : null}

            {onboardingTab === 'owner' ? (
              <View style={styles.form}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Nama Warung / Resto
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
                  value={storeName}
                  onChangeText={setStoreName}
                  placeholder="Contoh: Warung Mba Siti"
                  placeholderTextColor={theme.textMuted}
                />

                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Nama Owner / Pemilik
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
                  value={ownerName}
                  onChangeText={setOwnerName}
                  placeholder="Contoh: Pak Bambang"
                  placeholderTextColor={theme.textMuted}
                />

                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  PIN Otorisasi Owner (4 Digit)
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
                  value={ownerPin}
                  onChangeText={setOwnerPin}
                  keyboardType="numeric"
                  maxLength={4}
                  placeholder="1234"
                  placeholderTextColor={theme.textMuted}
                />

                <View style={styles.switchRow}>
                  <Text style={[styles.switchLabel, { color: theme.textSecondary }]}>
                    Isi menu, resep HPP & staf contoh
                  </Text>
                  <Switch
                    value={seedDemo}
                    onValueChange={setSeedDemo}
                    trackColor={{ true: theme.accent, false: theme.borderMedium }}
                  />
                </View>
              </View>
            ) : (
              <View style={styles.form}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Kode Toko (6 Karakter dari Owner)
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
                  value={storeCode}
                  onChangeText={setStoreCode}
                  autoCapitalize="characters"
                  placeholder="Contoh: A1B2C3"
                  placeholderTextColor={theme.textMuted}
                />

                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  PIN Staf Anda (4 Digit)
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
                  value={staffPin}
                  onChangeText={setStaffPin}
                  keyboardType="numeric"
                  maxLength={4}
                  placeholder="Contoh: 1111"
                  placeholderTextColor={theme.textMuted}
                />
              </View>
            )}

            <Pressable
              testID="btn-auth-submit"
              onPress={handleCompleteOnboarding}
              disabled={isLoading}
              style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
            >
              {isLoading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnText}>Mulai Gunakan Aplikasi</Text>
              )}
            </Pressable>
          </>
        ) : (
          <>
            {/* Segmented Mode Tabs */}
            <View style={[styles.tabRow, { backgroundColor: theme.bgSurface }]}>
              {(
                [
                  { id: 'login', label: 'Masuk' },
                  { id: 'register_owner', label: 'Daftar Warung' },
                  { id: 'join_staff', label: 'Gabung Staf' },
                ] as { id: AuthMode; label: string }[]
              ).map((t) => {
                const active = mode === t.id;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => {
                      setMode(t.id);
                      setIsForgotMode(false);
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    style={[
                      styles.tabBtn,
                      active && { backgroundColor: theme.accent },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        { color: active ? '#ffffff' : theme.textSecondary },
                      ]}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {errorMsg ? (
              <View
                style={[
                  styles.alertBox,
                  { backgroundColor: theme.dangerSoft, borderColor: theme.dangerBorder },
                ]}
              >
                <Text style={[styles.alertText, { color: theme.dangerText }]}>
                  {errorMsg}
                </Text>
              </View>
            ) : null}

            {infoMsg ? (
              <View
                style={[
                  styles.alertBox,
                  { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                ]}
              >
                <Text style={[styles.alertText, { color: theme.accentText }]}>
                  {infoMsg}
                </Text>
              </View>
            ) : null}

            <View style={styles.form}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Email</Text>
              <TextInput
                testID="input-auth-email"
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.bgInput,
                    borderColor: theme.borderMedium,
                    color: theme.textPrimary,
                  },
                ]}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="email@warunganda.com"
                placeholderTextColor={theme.textMuted}
              />

              {!(mode === 'login' && isForgotMode) && (
                <>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>Password</Text>
                  <View style={styles.passwordWrapper}>
                    <TextInput
                      testID="input-auth-password"
                      style={[
                        styles.input,
                        styles.passwordInput,
                        {
                          backgroundColor: theme.bgInput,
                          borderColor: theme.borderMedium,
                          color: theme.textPrimary,
                        },
                      ]}
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder="Minimal 6 karakter"
                      placeholderTextColor={theme.textMuted}
                    />
                    <Pressable
                      testID="btn-toggle-password"
                      onPress={() => setShowPassword((prev) => !prev)}
                      style={styles.eyeToggleBtn}
                      hitSlop={8}
                      accessible={true}
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Sembunyikan Password' : 'Lihat Password'}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color={theme.textSecondary}
                      />
                    </Pressable>
                  </View>
                </>
              )}

              {mode === 'login' && (
                <View style={styles.forgotRow}>
                  {isForgotMode ? (
                    <Text style={[styles.forgotInfo, { color: theme.textSecondary }]}>
                      Masukkan email terdaftar Anda untuk menerima tautan reset password.
                    </Text>
                  ) : null}
                  <Pressable
                    testID="btn-forgot-password"
                    onPress={() => {
                      setIsForgotMode((prev) => !prev);
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    hitSlop={8}
                  >
                    <Text style={[styles.forgotLink, { color: theme.accentText }]}>
                      {isForgotMode ? 'Kembali ke Masuk' : 'Lupa Password?'}
                    </Text>
                  </Pressable>
                </View>
              )}

              {mode === 'register_owner' && (
                <>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Nama Warung / Resto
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
                    value={storeName}
                    onChangeText={setStoreName}
                    placeholder="Warung Nusantara"
                    placeholderTextColor={theme.textMuted}
                  />

                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Nama Owner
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
                    value={ownerName}
                    onChangeText={setOwnerName}
                    placeholder="Nama Pemilik Warung"
                    placeholderTextColor={theme.textMuted}
                  />

                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    PIN Keamanan Owner (4 Digit)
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
                    value={ownerPin}
                    onChangeText={setOwnerPin}
                    keyboardType="numeric"
                    maxLength={4}
                    placeholder="1234"
                    placeholderTextColor={theme.textMuted}
                  />

                  <View style={styles.switchRow}>
                    <Text style={[styles.switchLabel, { color: theme.textSecondary }]}>
                      Isi data contoh (5 menu, resep HPP, staf)
                    </Text>
                    <Switch
                      value={seedDemo}
                      onValueChange={setSeedDemo}
                      trackColor={{ true: theme.accent, false: theme.borderMedium }}
                    />
                  </View>
                </>
              )}

              {mode === 'join_staff' && (
                <>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Kode Toko (Minta ke Owner)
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
                    value={storeCode}
                    onChangeText={setStoreCode}
                    autoCapitalize="characters"
                    placeholder="Contoh: A1B2C3"
                    placeholderTextColor={theme.textMuted}
                  />

                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    PIN Staf (4 Digit)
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
                    value={staffPin}
                    onChangeText={setStaffPin}
                    keyboardType="numeric"
                    maxLength={4}
                    placeholder="PIN dari Owner"
                    placeholderTextColor={theme.textMuted}
                  />

                  <View style={styles.switchRow}>
                    <Text style={[styles.switchLabel, { color: theme.textSecondary }]}>
                      Saya sudah punya akun email terdaftar
                    </Text>
                    <Switch
                      value={isExistingStaffAccount}
                      onValueChange={setIsExistingStaffAccount}
                      trackColor={{ true: theme.accent, false: theme.borderMedium }}
                    />
                  </View>
                </>
              )}
            </View>

            <Pressable
              testID="btn-auth-submit"
              onPress={
                mode === 'login'
                  ? isForgotMode
                    ? handleForgotPassword
                    : handleLogin
                  : mode === 'register_owner'
                  ? handleRegisterOwner
                  : handleJoinStaff
              }
              disabled={isLoading}
              style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
            >
              {isLoading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {mode === 'login'
                    ? isForgotMode
                      ? 'Kirim Link Reset Password'
                      : 'Masuk ke Warung'
                    : mode === 'register_owner'
                    ? 'Buat Warung & Akun Owner'
                    : 'Gabung ke Warung'}
                </Text>
              )}
            </Pressable>
          </>
        )}
      </View>

      <Text style={[styles.footerHint, { color: theme.textMuted }]}>
        Tersinkronisasi otomatis 100% dengan Supabase Cloud & Realtime KDS
      </Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 18,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoCircle: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  brandSub: {
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 18,
    gap: 12,
  },
  onboardingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  cardSub: {
    fontSize: 12,
  },
  logoutLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  tabRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabText: {
    fontSize: 11,
    fontWeight: '800',
  },
  alertBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  alertText: {
    fontSize: 11,
    fontWeight: '700',
  },
  form: {
    gap: 8,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  passwordWrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 42,
  },
  eyeToggleBtn: {
    position: 'absolute',
    right: 6,
    width: 36,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
    elevation: 2,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  switchLabel: {
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  primaryBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  footerHint: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 14,
  },
  forgotRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  forgotInfo: {
    fontSize: 11,
    width: '100%',
    marginBottom: 2,
  },
  forgotLink: {
    fontSize: 11,
    fontWeight: '700',
  },
});
