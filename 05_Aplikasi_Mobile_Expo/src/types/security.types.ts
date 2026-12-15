export interface AuditLog {
  id: string;
  time: string;
  action: string;
  user: string;
  auth: string;
  reason: string;
}

export interface SecurityState {
  masterPin: string;
  failedAttempts: number;
  lockedUntilTimestamp: number; // 0 if not locked, epoch ms if locked
  auditLogs: AuditLog[];
}
