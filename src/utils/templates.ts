import { TransactionTemplate } from '../types/finance';

const TEMPLATE_STORAGE_PREFIX = 'catatan_tx_templates_v1_';
const MAX_TEMPLATES = 24;

function getTemplateStorageKey(userId: string): string {
  return `${TEMPLATE_STORAGE_PREFIX}${userId || 'guest'}`;
}

function isValidTemplate(raw: unknown): raw is TransactionTemplate {
  if (!raw || typeof raw !== 'object') return false;
  const t = raw as Partial<TransactionTemplate>;
  return (
    typeof t.id === 'string' &&
    t.id.length > 0 &&
    typeof t.label === 'string' &&
    t.label.trim().length > 0 &&
    (t.type === 'income' || t.type === 'expense' || t.type === 'transfer') &&
    typeof t.amount === 'number' &&
    Number.isFinite(t.amount) &&
    t.amount > 0 &&
    typeof t.categoryId === 'string' &&
    typeof t.note === 'string'
  );
}

export function loadTransactionTemplates(
  userId: string,
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): TransactionTemplate[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(getTemplateStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidTemplate).slice(0, MAX_TEMPLATES);
  } catch {
    return [];
  }
}

export function saveTransactionTemplates(
  userId: string,
  templates: TransactionTemplate[],
  storage: Pick<Storage, 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): TransactionTemplate[] {
  const sanitized = templates.filter(isValidTemplate).slice(0, MAX_TEMPLATES);
  if (storage) {
    try {
      storage.setItem(getTemplateStorageKey(userId), JSON.stringify(sanitized));
    } catch {
      // ignore storage quota errors
    }
  }
  return sanitized;
}

export function addTransactionTemplate(
  userId: string,
  input: Omit<TransactionTemplate, 'id'>,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): TransactionTemplate[] {
  const cleanLabel = input.label.trim().slice(0, 40);
  if (!cleanLabel || !Number.isFinite(input.amount) || input.amount <= 0) {
    return loadTransactionTemplates(userId, storage);
  }
  const existing = loadTransactionTemplates(userId, storage);
  const created: TransactionTemplate = {
    id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: cleanLabel,
    type: input.type,
    amount: Math.round(input.amount),
    categoryId: input.categoryId,
    ...(input.walletId ? { walletId: input.walletId } : {}),
    ...(input.toWalletId ? { toWalletId: input.toWalletId } : {}),
    note: input.note.trim().slice(0, 200),
  };
  return saveTransactionTemplates(userId, [created, ...existing], storage);
}

export function removeTransactionTemplate(
  userId: string,
  templateId: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): TransactionTemplate[] {
  const existing = loadTransactionTemplates(userId, storage);
  return saveTransactionTemplates(
    userId,
    existing.filter((t) => t.id !== templateId),
    storage
  );
}
