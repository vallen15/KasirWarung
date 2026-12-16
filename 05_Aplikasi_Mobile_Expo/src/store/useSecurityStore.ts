import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { AuditLog } from '../types/security.types';
import { StaffMember } from '../types/auth.types';
import { formatTime } from '../utils/formatters';

interface SecurityState {
  failedAttempts: number;
  lockedUntilTimestamp: number;
  auditLogs: AuditLog[];

  hydrateSecurity: (logs: AuditLog[]) => void;

  verifyPin: (params: {
    storeId?: string;
    inputPin: string;
    actionName: string;
    cashierName: string;
    ownerPins: { fullName: string; pinCode: string }[];
  }) => Promise<{
    success: boolean;
    isLocked: boolean;
    remainingSeconds?: number;
    approverName?: string;
    message?: string;
  }>;

  verifyStaffPinWithLockout: (params: {
    storeId?: string;
    inputPin: string;
    staffList: StaffMember[];
    targetStaffId?: string;
    actionName?: string;
  }) => Promise<{
    success: boolean;
    isLocked: boolean;
    remainingSeconds?: number;
    matchedStaff?: StaffMember;
    message?: string;
  }>;

  getRemainingLockoutSeconds: () => number;
  resetSecurity: () => void;
}

export const useSecurityStore = create<SecurityState>()(
  persist(
    (set, get) => ({
      failedAttempts: 0,
      lockedUntilTimestamp: 0,
      auditLogs: [],

      hydrateSecurity: (logs) => set({ auditLogs: logs }),

      getRemainingLockoutSeconds: () => {
        const state = get();
        if (state.lockedUntilTimestamp > Date.now()) {
          return Math.ceil((state.lockedUntilTimestamp - Date.now()) / 1000);
        }
        return 0;
      },

      verifyPin: async ({ storeId, inputPin, actionName, cashierName, ownerPins }) => {
        const state = get();
        const now = Date.now();

        if (state.lockedUntilTimestamp > now) {
          const remainingSeconds = Math.ceil((state.lockedUntilTimestamp - now) / 1000);
          return {
            success: false,
            isLocked: true,
            remainingSeconds,
            message: `Input PIN sedang diblokir (${remainingSeconds} detik tersisa)!`,
          };
        }

        let isValid = false;
        let approverName = 'Owner';

        if (storeId) {
          try {
            const { data, error } = await supabase.rpc('verify_pin_and_log', {
              p_store_id: storeId,
              p_pin: inputPin.trim(),
              p_action: actionName,
              p_requester_name: cashierName,
              p_require_owner: true,
            });

            if (!error && data) {
              const row = Array.isArray(data) ? data[0] : data;
              if (row?.valid) {
                isValid = true;
                approverName = `${row.full_name} (OWNER)`;
              }
            } else if (error) {
              const matchedFallback = ownerPins.find(
                (o) => String(o.pinCode ?? '').trim() === inputPin.trim()
              );
              if (matchedFallback) {
                isValid = true;
                approverName = `${matchedFallback.fullName} (OWNER)`;
              }
            }
          } catch {
            const matchedFallback = ownerPins.find(
              (o) => String(o.pinCode ?? '').trim() === inputPin.trim()
            );
            if (matchedFallback) {
              isValid = true;
              approverName = `${matchedFallback.fullName} (OWNER)`;
            }
          }
        } else {
          const matched = ownerPins.find(
            (o) => String(o.pinCode ?? '').trim() === inputPin.trim()
          );
          if (matched) {
            isValid = true;
            approverName = `${matched.fullName} (OWNER)`;
          }
        }

        if (isValid) {
          const newLog: AuditLog = {
            id: 'log_' + Date.now(),
            time: formatTime(),
            action: actionName,
            user: cashierName,
            auth: approverName,
            reason: 'Verifikasi PIN Sukses',
          };

          set({
            failedAttempts: 0,
            lockedUntilTimestamp: 0,
            auditLogs: [newLog, ...state.auditLogs].slice(0, 100),
          });

          return {
            success: true,
            isLocked: false,
            approverName,
            message: 'Otorisasi Disetujui',
          };
        } else {
          const newFailedCount = state.failedAttempts + 1;

          if (newFailedCount >= 3) {
            const lockTimestamp = now + 30 * 1000;
            const lockoutLog: AuditLog = {
              id: 'log_' + Date.now(),
              time: formatTime(),
              action: 'BLOKIR KEAMANAN 30 DETIK (3x Salah PIN)',
              user: cashierName,
              auth: 'SISTEM ANTI-FRAUD',
              reason: `Percobaan gagal pada: ${actionName}`,
            };

            if (storeId) {
              try {
                await supabase.from('audit_logs').insert({
                  store_id: storeId,
                  action: lockoutLog.action,
                  requester_name: lockoutLog.user,
                  authorizer_name: lockoutLog.auth,
                  reason: lockoutLog.reason,
                });
              } catch {
                // Non-blocking audit log write
              }
            }

            set({
              failedAttempts: 0,
              lockedUntilTimestamp: lockTimestamp,
              auditLogs: [lockoutLog, ...state.auditLogs].slice(0, 100),
            });

            return {
              success: false,
              isLocked: true,
              remainingSeconds: 30,
              message: 'PIN Salah. Akun diblokir selama 30 detik (AC-3.3)',
            };
          } else {
            set({ failedAttempts: newFailedCount });
            return {
              success: false,
              isLocked: false,
              message: `PIN Salah (${newFailedCount}/3)`,
            };
          }
        }
      },

      verifyStaffPinWithLockout: async ({
        storeId,
        inputPin,
        staffList,
        targetStaffId,
        actionName = 'Masuk / Ganti Staf via PIN',
      }) => {
        const state = get();
        const now = Date.now();

        if (state.lockedUntilTimestamp > now) {
          const remainingSeconds = Math.ceil((state.lockedUntilTimestamp - now) / 1000);
          return {
            success: false,
            isLocked: true,
            remainingSeconds,
            message: `Input PIN diblokir (${remainingSeconds} detik tersisa)!`,
          };
        }

        const normalizedPin = String(inputPin ?? '').trim();
        const activeStaffs = staffList.filter((s) => s.isActive);
        const matched = targetStaffId
          ? activeStaffs.find(
              (s) => s.id === targetStaffId && String(s.pinCode ?? '').trim() === normalizedPin
            )
          : activeStaffs.find((s) => String(s.pinCode ?? '').trim() === normalizedPin);

        if (matched) {
          const newLog: AuditLog = {
            id: 'log_' + Date.now(),
            time: formatTime(),
            action: actionName,
            user: matched.fullName,
            auth: `${matched.fullName} (${matched.role.toUpperCase()})`,
            reason: 'Login / Switch Staf Sukses',
          };

          if (storeId) {
            try {
              await supabase.from('audit_logs').insert({
                store_id: storeId,
                action: newLog.action,
                requester_name: newLog.user,
                authorizer_name: newLog.auth,
                reason: newLog.reason,
              });
            } catch {
              // Non-blocking audit log write so staff switch never fails on transient network error
            }
          }

          set({
            failedAttempts: 0,
            lockedUntilTimestamp: 0,
            auditLogs: [newLog, ...state.auditLogs].slice(0, 100),
          });

          return {
            success: true,
            isLocked: false,
            matchedStaff: matched,
            message: `Selamat datang, ${matched.fullName}!`,
          };
        }

        const newFailedCount = state.failedAttempts + 1;
        if (newFailedCount >= 3) {
          const lockTimestamp = now + 30 * 1000;
          const lockoutLog: AuditLog = {
            id: 'log_' + Date.now(),
            time: formatTime(),
            action: 'BLOKIR KEAMANAN 30 DETIK (3x Salah PIN Staf)',
            user: 'Pengguna Terminal',
            auth: 'SISTEM ANTI-FRAUD',
            reason: `Percobaan gagal pada: ${actionName}`,
          };

          if (storeId) {
            try {
              await supabase.from('audit_logs').insert({
                store_id: storeId,
                action: lockoutLog.action,
                requester_name: lockoutLog.user,
                authorizer_name: lockoutLog.auth,
                reason: lockoutLog.reason,
              });
            } catch {
              // Non-blocking audit log write
            }
          }

          set({
            failedAttempts: 0,
            lockedUntilTimestamp: lockTimestamp,
            auditLogs: [lockoutLog, ...state.auditLogs].slice(0, 100),
          });

          return {
            success: false,
            isLocked: true,
            remainingSeconds: 30,
            message: 'PIN Salah 3x! Akses diblokir 30 detik.',
          };
        }

        set({ failedAttempts: newFailedCount });
        return {
          success: false,
          isLocked: false,
          message: `PIN Salah (${newFailedCount}/3)`,
        };
      },

      resetSecurity: () => {
        set({
          failedAttempts: 0,
          lockedUntilTimestamp: 0,
          auditLogs: [],
        });
      },
    }),
    {
      name: 'deepos-security-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        failedAttempts: state.failedAttempts,
        lockedUntilTimestamp: state.lockedUntilTimestamp,
      }),
    }
  )
);
