import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { StaffMember, StaffRole, StoreProfile } from '../types/auth.types';
import { ColorMode } from '../constants/theme';

export type PendingOnboarding =
  | {
      type: 'owner';
      storeName: string;
      ownerName: string;
      ownerPin: string;
      seedDemo: boolean;
    }
  | {
      type: 'staff';
      storeCode: string;
      pinCode: string;
    }
  | null;

interface AuthState {
  isPinLocked: boolean;
  session: Session | null;
  user: User | null;
  isInitialized: boolean;
  isLoading: boolean;
  store: StoreProfile | null;
  staffList: StaffMember[];
  authStaff: StaffMember | null;
  activeStaff: StaffMember | null;
  colorMode: ColorMode;
  pendingOnboarding: PendingOnboarding;

  setPinLocked: (val: boolean) => void;
  setActiveStaffDirect: (staff: StaffMember) => void;
  setSession: (session: Session | null) => void;
  setInitialized: (val: boolean) => void;
  setLoading: (val: boolean) => void;
  setColorMode: (mode: ColorMode) => void;
  setStore: (store: StoreProfile | null) => void;
  setStaffContext: (params: {
    store: StoreProfile | null;
    staffList: StaffMember[];
    authStaff: StaffMember | null;
  }) => void;
  setPendingOnboarding: (pending: PendingOnboarding) => void;

  signInWithEmail: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; message?: string }>;

  signUpOwner: (params: {
    email: string;
    password: string;
    storeName: string;
    ownerName: string;
    ownerPin: string;
    seedDemo?: boolean;
  }) => Promise<{
    success: boolean;
    needsEmailVerification?: boolean;
    message?: string;
  }>;

  signUpOrJoinAsStaff: (params: {
    email: string;
    password: string;
    storeCode: string;
    pinCode: string;
    isExistingAccount?: boolean;
  }) => Promise<{
    success: boolean;
    needsEmailVerification?: boolean;
    message?: string;
  }>;

  completeOwnerOnboarding: (params: {
    storeName: string;
    ownerName: string;
    ownerPin: string;
    seedDemo?: boolean;
  }) => Promise<{ success: boolean; storeId?: string; message?: string }>;

  claimStaffMembership: (
    storeCode: string,
    pinCode: string
  ) => Promise<{ success: boolean; storeId?: string; message?: string }>;

  loadStoreContext: () => Promise<StoreProfile | null>;

  switchActiveStaff: (
    targetStaffId: string,
    enteredPin?: string
  ) => { success: boolean; message?: string };

  updateStoreProfile: (
    updates: Partial<
      Pick<
        StoreProfile,
        'name' | 'tagline' | 'address' | 'phone' | 'taxRate' | 'accentColor' | 'logoInitials' | 'qrisNmid'
      >
    >
  ) => Promise<{ success: boolean; message?: string }>;

  addStaffMember: (params: {
    fullName: string;
    role: StaffRole;
    pinCode: string;
    email?: string;
  }) => Promise<{ success: boolean; message?: string }>;

  updateStaffMember: (
    staffId: string,
    updates: Partial<Pick<StaffMember, 'fullName' | 'role' | 'pinCode' | 'email' | 'isActive'>>
  ) => Promise<{ success: boolean; message?: string }>;

  deleteStaffMember: (staffId: string) => Promise<{ success: boolean; message?: string }>;

  resetPassword: (email: string) => Promise<{ success: boolean; message?: string }>;

  deleteMyAccount: () => Promise<{ success: boolean; message?: string }>;

  signOut: () => Promise<void>;
}

function mapStoreRow(row: any): StoreProfile {
  return {
    id: row.id,
    ownerId: row.owner_id,
    storeCode: row.store_code,
    name: row.name,
    tagline: row.tagline ?? 'Kasir Warung & Resto Modern',
    address: row.address ?? '',
    phone: row.phone ?? '',
    taxRate: Number(row.tax_rate ?? 10),
    accentColor: row.accent_color ?? '#10b981',
    logoInitials: row.logo_initials ?? 'DP',
    qrisNmid: row.qris_nmid ?? 'ID1020304050',
    orderCounter: Number(row.order_counter ?? 205),
  };
}

function mapStaffRow(row: any): StaffMember {
  return {
    id: row.id,
    storeId: row.store_id,
    authUserId: row.auth_user_id,
    email: row.email,
    fullName: row.full_name,
    role: row.role as StaffRole,
    pinCode: row.pin_code,
    isActive: Boolean(row.is_active),
  };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      isPinLocked: false,
      session: null,
      user: null,
      isInitialized: false,
      isLoading: false,
      store: null,
      staffList: [],
      authStaff: null,
      activeStaff: null,
      colorMode: 'dark',
      pendingOnboarding: null,

      setPinLocked: (val) => set({ isPinLocked: val }),
      setActiveStaffDirect: (staff) => set({ activeStaff: staff, isPinLocked: false }),

      setSession: (session) =>
        set({
          session,
          user: session?.user ?? null,
        }),

      setInitialized: (val) => set({ isInitialized: val }),
      setLoading: (val) => set({ isLoading: val }),
      setColorMode: (mode) => set({ colorMode: mode }),
      setStore: (store) => set({ store }),

      setStaffContext: ({ store, staffList, authStaff }) =>
        set((state) => {
          const validPreviousActive =
            state.activeStaff &&
            staffList.find((s) => s.id === state.activeStaff?.id && s.isActive);
          return {
            store,
            staffList,
            authStaff,
            activeStaff: validPreviousActive || authStaff || staffList[0] || null,
          };
        }),

      setPendingOnboarding: (pending) => set({ pendingOnboarding: pending }),

      loadStoreContext: async () => {
        const currentUser = get().user ?? (await supabase.auth.getUser()).data.user;
        if (!currentUser) {
          set({ store: null, staffList: [], authStaff: null, activeStaff: null });
          return null;
        }

        const pending = get().pendingOnboarding;
        if (pending) {
          if (pending.type === 'owner') {
            await supabase.rpc('bootstrap_store_with_seed', {
              p_store_name: pending.storeName,
              p_owner_name: pending.ownerName,
              p_owner_pin: pending.ownerPin,
              p_seed_demo: pending.seedDemo,
            });
          } else if (pending.type === 'staff') {
            await supabase.rpc('claim_staff_membership', {
              p_store_code: pending.storeCode,
              p_pin_code: pending.pinCode,
            });
          }
          set({ pendingOnboarding: null });
        }

        const { data: storesData, error: storeErr } = await supabase
          .from('stores')
          .select('*')
          .order('created_at', { ascending: true })
          .limit(1);

        if (storeErr || !storesData || storesData.length === 0) {
          set({ store: null, staffList: [], authStaff: null, activeStaff: null });
          return null;
        }

        const mappedStore = mapStoreRow(storesData[0]);

        const { data: staffRows } = await supabase
          .from('staff_members')
          .select('*')
          .eq('store_id', mappedStore.id)
          .order('created_at', { ascending: true });

        const mappedStaff = (staffRows ?? []).map(mapStaffRow);
        const myStaff =
          mappedStaff.find((s) => s.authUserId === currentUser.id) ??
          (mappedStore.ownerId === currentUser.id
            ? mappedStaff.find((s) => s.role === 'owner') ?? null
            : null);

        get().setStaffContext({
          store: mappedStore,
          staffList: mappedStaff,
          authStaff: myStaff,
        });

        return mappedStore;
      },

      signInWithEmail: async (email, password) => {
        set({ isLoading: true });
        try {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (error) {
            return { success: false, message: error.message };
          }
          set({ session: data.session, user: data.user });
          await get().loadStoreContext();
          return { success: true };
        } catch (err: any) {
          return { success: false, message: err?.message || 'Gagal masuk ke akun' };
        } finally {
          set({ isLoading: false });
        }
      },

      signUpOwner: async ({ email, password, storeName, ownerName, ownerPin, seedDemo = true }) => {
        set({ isLoading: true });
        try {
          const { data, error } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: { full_name: ownerName.trim() },
            },
          });

          if (error) {
            return { success: false, message: error.message };
          }

          if (!data.session) {
            set({
              pendingOnboarding: {
                type: 'owner',
                storeName: storeName.trim(),
                ownerName: ownerName.trim(),
                ownerPin: ownerPin.trim() || '1234',
                seedDemo,
              },
            });
            return {
              success: true,
              needsEmailVerification: true,
              message:
                'Akun berhasil dibuat! Silakan cek email untuk verifikasi, lalu login kembali untuk otomatis mengaktifkan warung Anda.',
            };
          }

          set({ session: data.session, user: data.user });
          return await get().completeOwnerOnboarding({
            storeName,
            ownerName,
            ownerPin,
            seedDemo,
          });
        } catch (err: any) {
          return { success: false, message: err?.message || 'Gagal mendaftar' };
        } finally {
          set({ isLoading: false });
        }
      },

      signUpOrJoinAsStaff: async ({
        email,
        password,
        storeCode,
        pinCode,
        isExistingAccount = false,
      }) => {
        set({ isLoading: true });
        try {
          let activeSession: Session | null = null;
          let activeUser: User | null = null;

          if (isExistingAccount) {
            const { data, error } = await supabase.auth.signInWithPassword({
              email: email.trim(),
              password,
            });
            if (error) return { success: false, message: error.message };
            activeSession = data.session;
            activeUser = data.user;
          } else {
            const { data, error } = await supabase.auth.signUp({
              email: email.trim(),
              password,
            });
            if (error) return { success: false, message: error.message };
            activeSession = data.session;
            activeUser = data.user;
          }

          if (!activeSession) {
            set({
              pendingOnboarding: {
                type: 'staff',
                storeCode: storeCode.trim().toUpperCase(),
                pinCode: pinCode.trim(),
              },
            });
            return {
              success: true,
              needsEmailVerification: true,
              message:
                'Akun staf dibuat! Verifikasi email Anda terlebih dahulu, lalu login untuk terhubung ke warung.',
            };
          }

          set({ session: activeSession, user: activeUser });
          return await get().claimStaffMembership(storeCode, pinCode);
        } catch (err: any) {
          return { success: false, message: err?.message || 'Gagal bergabung sebagai staf' };
        } finally {
          set({ isLoading: false });
        }
      },

      completeOwnerOnboarding: async ({ storeName, ownerName, ownerPin, seedDemo = true }) => {
        const { data, error } = await supabase.rpc('bootstrap_store_with_seed', {
          p_store_name: storeName.trim(),
          p_owner_name: ownerName.trim(),
          p_owner_pin: ownerPin.trim() || '1234',
          p_seed_demo: seedDemo,
        });

        if (error) {
          return { success: false, message: error.message };
        }

        await get().loadStoreContext();
        return { success: true, storeId: data as string };
      },

      claimStaffMembership: async (storeCode, pinCode) => {
        const { data, error } = await supabase.rpc('claim_staff_membership', {
          p_store_code: storeCode.trim().toUpperCase(),
          p_pin_code: pinCode.trim(),
        });

        if (error) {
          return { success: false, message: error.message };
        }

        await get().loadStoreContext();
        const row = Array.isArray(data) ? data[0] : data;
        return { success: true, storeId: row?.store_id };
      },

      switchActiveStaff: (targetStaffId, enteredPin) => {
        const state = get();
        const target = state.staffList.find((s) => s.id === targetStaffId && s.isActive);
        if (!target) {
          return { success: false, message: 'Profil staf tidak ditemukan atau nonaktif.' };
        }

        const authRole = state.authStaff?.role ?? 'cashier';
        const isSwitchingToOwner = target.role === 'owner';
        const isCurrentOwner = state.activeStaff?.role === 'owner';

        if (authRole !== 'owner' && isSwitchingToOwner) {
          return {
            success: false,
            message: 'Akun login ini bukan Owner. Masuk menggunakan akun Owner untuk akses penuh.',
          };
        }

        const needsPin = !isCurrentOwner || isSwitchingToOwner;
        if (needsPin) {
          if (!enteredPin || enteredPin.trim() !== target.pinCode) {
            return { success: false, message: 'PIN Staf salah!' };
          }
        }

        set({ activeStaff: target, isPinLocked: false });
        return { success: true };
      },

      updateStoreProfile: async (updates) => {
        const currentStore = get().store;
        if (!currentStore) return { success: false, message: 'Toko belum dimuat' };

        const payload: Record<string, any> = {};
        if (updates.name !== undefined) payload.name = updates.name.trim();
        if (updates.tagline !== undefined) payload.tagline = updates.tagline.trim();
        if (updates.address !== undefined) payload.address = updates.address.trim();
        if (updates.phone !== undefined) payload.phone = updates.phone.trim();
        if (updates.taxRate !== undefined) payload.tax_rate = updates.taxRate;
        if (updates.accentColor !== undefined) payload.accent_color = updates.accentColor;
        if (updates.logoInitials !== undefined)
          payload.logo_initials = updates.logoInitials.trim().slice(0, 3).toUpperCase();
        if (updates.qrisNmid !== undefined) payload.qris_nmid = updates.qrisNmid.trim();

        const { data, error } = await supabase
          .from('stores')
          .update(payload)
          .eq('id', currentStore.id)
          .select('*')
          .single();

        if (error) return { success: false, message: error.message };
        set({ store: mapStoreRow(data) });
        return { success: true };
      },

      addStaffMember: async ({ fullName, role, pinCode, email }) => {
        const currentStore = get().store;
        if (!currentStore) return { success: false, message: 'Toko tidak ditemukan' };
        if (!fullName.trim()) return { success: false, message: 'Nama staf wajib diisi' };
        if (!/^\d{4}$/.test(pinCode.trim())) {
          return { success: false, message: 'PIN harus terdiri dari tepat 4 digit angka' };
        }
        const duplicatePin = get().staffList.some(
          (s) => s.isActive && s.pinCode === pinCode.trim()
        );
        if (duplicatePin) {
          return {
            success: false,
            message: 'PIN 4 digit tersebut sudah digunakan staf lain. Gunakan PIN unik!',
          };
        }

        const { data, error } = await supabase
          .from('staff_members')
          .insert({
            store_id: currentStore.id,
            full_name: fullName.trim(),
            role,
            pin_code: pinCode.trim(),
            email: email?.trim() ? email.trim().toLowerCase() : null,
            is_active: true,
          })
          .select('*')
          .single();

        if (error) return { success: false, message: error.message };

        const created = mapStaffRow(data);
        set((state) => ({
          staffList: [...state.staffList, created],
        }));
        return { success: true };
      },

      updateStaffMember: async (staffId, updates) => {
        const currentStore = get().store;
        if (!currentStore) return { success: false, message: 'Toko tidak ditemukan' };
        if (updates.fullName !== undefined && !updates.fullName.trim()) {
          return { success: false, message: 'Nama staf wajib diisi' };
        }
        if (updates.pinCode !== undefined && !/^\d{4}$/.test(updates.pinCode.trim())) {
          return { success: false, message: 'PIN harus 4 digit angka' };
        }
        if (updates.pinCode !== undefined) {
          const duplicatePin = get().staffList.some(
            (s) => s.id !== staffId && s.isActive && s.pinCode === updates.pinCode!.trim()
          );
          if (duplicatePin) {
            return {
              success: false,
              message: 'PIN 4 digit tersebut sudah digunakan staf lain. Gunakan PIN unik!',
            };
          }
        }

        const payload: Record<string, any> = {};
        if (updates.fullName !== undefined) payload.full_name = updates.fullName.trim();
        if (updates.role !== undefined) payload.role = updates.role;
        if (updates.pinCode !== undefined) payload.pin_code = updates.pinCode.trim();
        if (updates.email !== undefined)
          payload.email = updates.email?.trim() ? updates.email.trim().toLowerCase() : null;
        if (updates.isActive !== undefined) payload.is_active = updates.isActive;

        const { data, error } = await supabase
          .from('staff_members')
          .update(payload)
          .eq('id', staffId)
          .eq('store_id', currentStore.id)
          .select('*')
          .single();

        if (error) return { success: false, message: error.message };

        const updated = mapStaffRow(data);
        set((state) => ({
          staffList: state.staffList.map((s) => (s.id === staffId ? updated : s)),
          activeStaff: state.activeStaff?.id === staffId ? updated : state.activeStaff,
          authStaff: state.authStaff?.id === staffId ? updated : state.authStaff,
        }));
        return { success: true };
      },

      deleteStaffMember: async (staffId) => {
        const state = get();
        if (!state.store) return { success: false, message: 'Toko tidak ditemukan' };
        if (state.authStaff?.id === staffId) {
          return {
            success: false,
            message: 'Tidak dapat menghapus akun Anda sendiri yang sedang login.',
          };
        }

        const { error } = await supabase
          .from('staff_members')
          .delete()
          .eq('id', staffId)
          .eq('store_id', state.store.id);

        if (error) return { success: false, message: error.message };

        set((prev) => ({
          staffList: prev.staffList.filter((s) => s.id !== staffId),
          activeStaff:
            prev.activeStaff?.id === staffId ? prev.authStaff : prev.activeStaff,
        }));
        return { success: true };
      },

      resetPassword: async (email) => {
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          return { success: false, message: 'Masukkan alamat email yang valid terlebih dahulu.' };
        }
        set({ isLoading: true });
        try {
          const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
          if (error) {
            return { success: false, message: error.message };
          }
          return {
            success: true,
            message: `Tautan reset password telah dikirim ke ${cleanEmail}. Periksa kotak masuk atau folder Spam Anda.`,
          };
        } catch (err: any) {
          return {
            success: false,
            message: err?.message || 'Gagal mengirim tautan reset password.',
          };
        } finally {
          set({ isLoading: false });
        }
      },

      deleteMyAccount: async () => {
        set({ isLoading: true });
        try {
          const { error } = await supabase.rpc('delete_own_account');
          if (error) {
            return {
              success: false,
              message:
                error.message ||
                'Gagal menghapus akun. Pastikan fungsi delete_own_account sudah aktif di Supabase.',
            };
          }
          await get().signOut();
          return {
            success: true,
            message: 'Akun dan data Anda telah dihapus secara permanen.',
          };
        } catch (err: any) {
          return {
            success: false,
            message: err?.message || 'Terjadi kesalahan saat menghapus akun.',
          };
        } finally {
          set({ isLoading: false });
        }
      },

      signOut: async () => {
        await supabase.auth.signOut().catch(() => {});
        set({
          session: null,
          user: null,
          store: null,
          staffList: [],
          authStaff: null,
          activeStaff: null,
          isPinLocked: false,
        });
      },
    }),
    {
      name: 'deepos-auth-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        colorMode: state.colorMode,
        pendingOnboarding: state.pendingOnboarding,
      }),
    }
  )
);
