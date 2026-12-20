const BACKUP_LAST_KEY_PREFIX = 'catatan_last_backup_at_v1_';
const BACKUP_SNOOZE_KEY_PREFIX = 'catatan_backup_snooze_until_v1_';
const DUE_NOTIF_ENABLED_PREFIX = 'catatan_due_notif_enabled_v1_';
const DUE_NOTIF_SESSION_PREFIX = 'catatan_due_notif_sent_v1_';

const DAY_MS = 24 * 60 * 60 * 1000;

export function recordBackupCompleted(
  userId: string,
  nowMs = Date.now(),
  storage: Pick<Storage, 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(`${BACKUP_LAST_KEY_PREFIX}${userId}`, String(nowMs));
  } catch {
    // ignore storage errors
  }
}

export function getLastBackupAt(
  userId: string,
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): number | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(`${BACKUP_LAST_KEY_PREFIX}${userId}`);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export function dismissBackupReminder(
  userId: string,
  nowMs = Date.now(),
  storage: Pick<Storage, 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(`${BACKUP_SNOOZE_KEY_PREFIX}${userId}`, String(nowMs + 7 * DAY_MS));
  } catch {
    // ignore
  }
}

export function shouldShowBackupReminder(
  userId: string,
  txCount: number,
  isGuest: boolean,
  nowMs = Date.now(),
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): boolean {
  if (txCount < 3) return false;
  if (!storage) return false;
  try {
    const snoozeRaw = storage.getItem(`${BACKUP_SNOOZE_KEY_PREFIX}${userId}`);
    const snoozeUntil = snoozeRaw ? Number(snoozeRaw) : 0;
    if (Number.isFinite(snoozeUntil) && snoozeUntil > nowMs) {
      return false;
    }

    const lastAt = getLastBackupAt(userId, storage);
    const maxAgeDays = isGuest ? 7 : 30;
    if (!lastAt) return true;
    return nowMs - lastAt >= maxAgeDays * DAY_MS;
  } catch {
    return false;
  }
}

export function getDueNotificationEnabled(
  userId: string,
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(`${DUE_NOTIF_ENABLED_PREFIX}${userId}`) === '1';
  } catch {
    return false;
  }
}

export function setDueNotificationEnabled(
  userId: string,
  enabled: boolean,
  storage: Pick<Storage, 'setItem' | 'removeItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): void {
  if (!storage) return;
  try {
    if (enabled) {
      storage.setItem(`${DUE_NOTIF_ENABLED_PREFIX}${userId}`, '1');
    } else {
      storage.removeItem(`${DUE_NOTIF_ENABLED_PREFIX}${userId}`);
    }
  } catch {
    // ignore
  }
}

export function maybeTriggerDueBrowserNotification(
  userId: string,
  urgentCount: number,
  monthKey: string,
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined,
  session: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.sessionStorage : undefined
): boolean {
  if (urgentCount <= 0) return false;
  if (!getDueNotificationEnabled(userId, storage)) return false;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }
  const sessionKey = `${DUE_NOTIF_SESSION_PREFIX}${userId}_${monthKey}`;
  try {
    if (session?.getItem(sessionKey) === '1') return false;
    new Notification('Pengingat Tagihan & Utang · Catatan', {
      body: `Ada ${urgentCount} tagihan atau utang yang jatuh tempo / mendekati tenggat.`,
      icon: '/pwa-192x192.png',
    });
    session?.setItem(sessionKey, '1');
    return true;
  } catch {
    return false;
  }
}
