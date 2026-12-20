import { getTodayIsoDate } from './finance';

const RECURRING_STORAGE_PREFIX = 'catatan_recurring_tx_v1_';
const MAX_RECURRING_RULES = 40;

export type RecurringFrequency = 'monthly' | 'weekly';

export interface RecurringTransactionRule {
  id: string;
  title: string;
  type: 'income' | 'expense';
  amount: number;
  categoryId: string;
  walletId: string;
  frequency: RecurringFrequency;
  dayOfMonth: number; // 1-31 for monthly
  weekday: number; // 0 (Sun) - 6 (Sat) for weekly
  note: string;
  active: boolean;
  lastRecordedPeriod?: string; // YYYY-MM or YYYY-MM-DD (week Monday)
  createdAt: string;
}

function getStorageKey(userId: string): string {
  return `${RECURRING_STORAGE_PREFIX}${userId || 'guest'}`;
}

function isValidRule(raw: unknown): raw is RecurringTransactionRule {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Partial<RecurringTransactionRule>;
  return (
    typeof r.id === 'string' &&
    r.id.length > 0 &&
    typeof r.title === 'string' &&
    r.title.trim().length > 0 &&
    (r.type === 'income' || r.type === 'expense') &&
    typeof r.amount === 'number' &&
    Number.isFinite(r.amount) &&
    r.amount > 0 &&
    typeof r.categoryId === 'string' &&
    typeof r.walletId === 'string' &&
    (r.frequency === 'monthly' || r.frequency === 'weekly') &&
    typeof r.dayOfMonth === 'number' &&
    typeof r.weekday === 'number' &&
    typeof r.active === 'boolean'
  );
}

export function loadRecurringRules(
  userId: string,
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): RecurringTransactionRule[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidRule).slice(0, MAX_RECURRING_RULES);
  } catch {
    return [];
  }
}

export function saveRecurringRules(
  userId: string,
  rules: RecurringTransactionRule[],
  storage: Pick<Storage, 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): RecurringTransactionRule[] {
  const sanitized = rules.filter(isValidRule).slice(0, MAX_RECURRING_RULES);
  if (storage) {
    try {
      storage.setItem(getStorageKey(userId), JSON.stringify(sanitized));
    } catch {
      // ignore storage quota errors
    }
  }
  return sanitized;
}

export function addRecurringRule(
  userId: string,
  input: Omit<RecurringTransactionRule, 'id' | 'createdAt'>,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): RecurringTransactionRule[] {
  const title = input.title.trim().slice(0, 60);
  if (!title || !Number.isFinite(input.amount) || input.amount <= 0) {
    return loadRecurringRules(userId, storage);
  }
  const existing = loadRecurringRules(userId, storage);
  const created: RecurringTransactionRule = {
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    type: input.type,
    amount: Math.round(input.amount),
    categoryId: input.categoryId,
    walletId: input.walletId,
    frequency: input.frequency,
    dayOfMonth: Math.max(1, Math.min(31, Math.round(input.dayOfMonth || 1))),
    weekday: Math.max(0, Math.min(6, Math.round(input.weekday ?? 1))),
    note: (input.note || '').trim().slice(0, 200),
    active: input.active,
    lastRecordedPeriod: input.lastRecordedPeriod,
    createdAt: new Date().toISOString(),
  };
  return saveRecurringRules(userId, [created, ...existing], storage);
}

export function updateRecurringRule(
  userId: string,
  id: string,
  patch: Partial<Omit<RecurringTransactionRule, 'id' | 'createdAt'>>,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): RecurringTransactionRule[] {
  const existing = loadRecurringRules(userId, storage);
  const next = existing.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule));
  return saveRecurringRules(userId, next, storage);
}

export function deleteRecurringRule(
  userId: string,
  id: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): RecurringTransactionRule[] {
  const existing = loadRecurringRules(userId, storage);
  return saveRecurringRules(
    userId,
    existing.filter((r) => r.id !== id),
    storage
  );
}

function getMondayIsoForDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diff);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getPeriodKeyForRule(
  rule: Pick<RecurringTransactionRule, 'frequency'>,
  isoDate: string = getTodayIsoDate()
): string {
  if (rule.frequency === 'weekly') {
    return `W:${getMondayIsoForDate(isoDate)}`;
  }
  return isoDate.slice(0, 7);
}

export function isRecurringRuleDue(
  rule: RecurringTransactionRule,
  isoDate: string = getTodayIsoDate()
): boolean {
  if (!rule.active) return false;
  const periodKey = getPeriodKeyForRule(rule, isoDate);
  if (rule.lastRecordedPeriod === periodKey) return false;

  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return false;

  if (rule.frequency === 'monthly') {
    const daysInMonth = new Date(y, m, 0).getDate();
    const targetDay = Math.min(Math.max(1, rule.dayOfMonth), daysInMonth);
    return d >= targetDay;
  }

  // Weekly: Mon=1 .. Sun=7 relative index inside current week starting Monday
  const dt = new Date(Date.UTC(y, m - 1, d));
  const todayOrder = dt.getUTCDay() === 0 ? 7 : dt.getUTCDay();
  const targetOrder = rule.weekday === 0 ? 7 : rule.weekday;
  return todayOrder >= targetOrder;
}

export function getDueRecurringRules(
  rules: RecurringTransactionRule[],
  isoDate: string = getTodayIsoDate()
): RecurringTransactionRule[] {
  return rules.filter((rule) => isRecurringRuleDue(rule, isoDate));
}

export const WEEKDAY_LABELS_ID: Array<{ value: number; label: string }> = [
  { value: 1, label: 'Senin' },
  { value: 2, label: 'Selasa' },
  { value: 3, label: 'Rabu' },
  { value: 4, label: 'Kamis' },
  { value: 5, label: 'Jumat' },
  { value: 6, label: 'Sabtu' },
  { value: 0, label: 'Minggu' },
];
