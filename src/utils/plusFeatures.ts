import { Category, TransactionType, Wallet } from '../types/finance';
import { formatDateId, formatRupiah, getTodayIsoDate } from './finance';
import { appendEventTagToNote } from './proFeatures';

// ---------- Subscription Audit Tracker (Audit Langganan) ----------

export type SubscriptionCycle = 'monthly' | 'yearly';

export interface SubscriptionItem {
  id: string;
  name: string;
  amount: number;
  billingCycle: SubscriptionCycle;
  nextRenewalDate: string; // YYYY-MM-DD
  categoryId: string;
  walletId: string;
  active: boolean;
  note?: string;
  lastPaidDate?: string;
  createdAt: string;
}

export interface SubscriptionDueStatus {
  status: 'paused' | 'overdue' | 'today' | 'soon' | 'upcoming';
  daysDiff: number;
  label: string;
}

export interface SubscriptionAuditSummary {
  activeCount: number;
  pausedCount: number;
  monthlyEquivalent: number;
  annualTotal: number;
  monthlyCycleTotal: number;
  yearlyCycleTotal: number;
  dueSoonCount: number;
  dueSoonItems: SubscriptionItem[];
}

const SUBSCRIPTIONS_KEY_PREFIX = 'catatan_subscriptions_v1_';

function isValidSubscriptionItem(raw: unknown): raw is SubscriptionItem {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.amount === 'number' &&
    Number.isFinite(obj.amount) &&
    (obj.billingCycle === 'monthly' || obj.billingCycle === 'yearly') &&
    typeof obj.nextRenewalDate === 'string' &&
    typeof obj.categoryId === 'string' &&
    typeof obj.walletId === 'string' &&
    typeof obj.active === 'boolean'
  );
}

export function loadSubscriptions(
  userId: string,
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): SubscriptionItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(`${SUBSCRIPTIONS_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidSubscriptionItem);
  } catch {
    return [];
  }
}

function saveSubscriptions(
  userId: string,
  items: SubscriptionItem[],
  storage: Pick<Storage, 'setItem'> | undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(`${SUBSCRIPTIONS_KEY_PREFIX}${userId}`, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function addSubscription(
  userId: string,
  input: Omit<SubscriptionItem, 'id' | 'createdAt'>,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): SubscriptionItem[] {
  const current = loadSubscriptions(userId, storage);
  const newItem: SubscriptionItem = {
    ...input,
    name: input.name.trim().slice(0, 80),
    amount: Math.max(0, Math.round(input.amount)),
    note: input.note?.trim().slice(0, 160) || undefined,
    id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  const next = [newItem, ...current];
  saveSubscriptions(userId, next, storage);
  return next;
}

export function updateSubscription(
  userId: string,
  id: string,
  patch: Partial<Omit<SubscriptionItem, 'id' | 'createdAt'>>,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): SubscriptionItem[] {
  const current = loadSubscriptions(userId, storage);
  const next = current.map((item) =>
    item.id === id
      ? {
          ...item,
          ...patch,
          name: (patch.name ?? item.name).trim().slice(0, 80),
          amount: Math.max(0, Math.round(patch.amount ?? item.amount)),
          note:
            patch.note !== undefined ? patch.note.trim().slice(0, 160) || undefined : item.note,
        }
      : item
  );
  saveSubscriptions(userId, next, storage);
  return next;
}

export function deleteSubscription(
  userId: string,
  id: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): SubscriptionItem[] {
  const current = loadSubscriptions(userId, storage);
  const next = current.filter((item) => item.id !== id);
  saveSubscriptions(userId, next, storage);
  return next;
}

export function advanceSubscriptionRenewalDate(
  dateIso: string,
  cycle: SubscriptionCycle
): string {
  const match = dateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateIso;
  const year = Number(match[1]);
  const month = Number(match[2]); // 1-12
  const day = Number(match[3]);

  const targetYear = cycle === 'yearly' ? year + 1 : month === 12 ? year + 1 : year;
  const targetMonth = cycle === 'yearly' ? month : month === 12 ? 1 : month + 1;
  const maxDaysInTarget = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDaysInTarget);

  return `${String(targetYear).padStart(4, '0')}-${String(targetMonth).padStart(2, '0')}-${String(
    clampedDay
  ).padStart(2, '0')}`;
}

export function getSubscriptionDueStatus(
  item: Pick<SubscriptionItem, 'active' | 'nextRenewalDate'>,
  todayIso = getTodayIsoDate()
): SubscriptionDueStatus {
  if (!item.active) {
    return { status: 'paused', daysDiff: 9999, label: 'Dijeda' };
  }
  const tMatch = todayIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const rMatch = item.nextRenewalDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!tMatch || !rMatch) {
    return { status: 'upcoming', daysDiff: 30, label: item.nextRenewalDate };
  }
  const todayMs = Date.UTC(Number(tMatch[1]), Number(tMatch[2]) - 1, Number(tMatch[3]));
  const renewMs = Date.UTC(Number(rMatch[1]), Number(rMatch[2]) - 1, Number(rMatch[3]));
  const daysDiff = Math.round((renewMs - todayMs) / 86_400_000);

  if (daysDiff < 0) {
    return {
      status: 'overdue',
      daysDiff,
      label: `Lewat ${Math.abs(daysDiff)} hari`,
    };
  }
  if (daysDiff === 0) {
    return { status: 'today', daysDiff: 0, label: 'Perpanjang hari ini' };
  }
  if (daysDiff <= 7) {
    return { status: 'soon', daysDiff, label: `H-${daysDiff} perpanjang` };
  }
  return {
    status: 'upcoming',
    daysDiff,
    label: formatDateId(item.nextRenewalDate),
  };
}

export function computeSubscriptionAudit(
  items: SubscriptionItem[],
  todayIso = getTodayIsoDate()
): SubscriptionAuditSummary {
  let activeCount = 0;
  let pausedCount = 0;
  let monthlyEquivalent = 0;
  let annualTotal = 0;
  let monthlyCycleTotal = 0;
  let yearlyCycleTotal = 0;
  const dueSoonItems: SubscriptionItem[] = [];

  for (const item of items) {
    if (!item.active) {
      pausedCount += 1;
      continue;
    }
    activeCount += 1;
    if (item.billingCycle === 'monthly') {
      monthlyEquivalent += item.amount;
      annualTotal += item.amount * 12;
      monthlyCycleTotal += item.amount;
    } else {
      monthlyEquivalent += Math.round(item.amount / 12);
      annualTotal += item.amount;
      yearlyCycleTotal += item.amount;
    }
    const due = getSubscriptionDueStatus(item, todayIso);
    if (due.daysDiff <= 7) {
      dueSoonItems.push(item);
    }
  }

  dueSoonItems.sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));

  return {
    activeCount,
    pausedCount,
    monthlyEquivalent,
    annualTotal,
    monthlyCycleTotal,
    yearlyCycleTotal,
    dueSoonCount: dueSoonItems.length,
    dueSoonItems,
  };
}

// ---------- Smart Auto-Categorization Rules (Aturan Otomatis) ----------

export interface SmartRule {
  id: string;
  keyword: string; // comma-separated keywords, e.g. "gojek, grab, maxim"
  type: 'expense' | 'income';
  categoryId: string;
  walletId?: string;
  eventTag?: string; // optional #Tag
  active: boolean;
  createdAt: string;
}

export interface SmartRuleMatchResult {
  rule: SmartRule;
  matchedToken: string;
}

const SMART_RULES_KEY_PREFIX = 'catatan_smart_rules_v1_';

function isValidSmartRule(raw: unknown): raw is SmartRule {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.keyword === 'string' &&
    (obj.type === 'expense' || obj.type === 'income') &&
    typeof obj.categoryId === 'string' &&
    typeof obj.active === 'boolean'
  );
}

export function loadSmartRules(
  userId: string,
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): SmartRule[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(`${SMART_RULES_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidSmartRule);
  } catch {
    return [];
  }
}

function saveSmartRules(
  userId: string,
  rules: SmartRule[],
  storage: Pick<Storage, 'setItem'> | undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(`${SMART_RULES_KEY_PREFIX}${userId}`, JSON.stringify(rules));
  } catch {
    // ignore storage errors
  }
}

export function normalizeRuleEventTag(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^#+/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
  return cleaned.length >= 2 ? `#${cleaned}` : undefined;
}

export function addSmartRule(
  userId: string,
  input: Omit<SmartRule, 'id' | 'createdAt'>,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): SmartRule[] {
  const current = loadSmartRules(userId, storage);
  const newItem: SmartRule = {
    ...input,
    keyword: input.keyword.trim().slice(0, 120),
    walletId: input.walletId?.trim() || undefined,
    eventTag: normalizeRuleEventTag(input.eventTag),
    id: `sr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  const next = [newItem, ...current];
  saveSmartRules(userId, next, storage);
  return next;
}

export function updateSmartRule(
  userId: string,
  id: string,
  patch: Partial<Omit<SmartRule, 'id' | 'createdAt'>>,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): SmartRule[] {
  const current = loadSmartRules(userId, storage);
  const next = current.map((rule) =>
    rule.id === id
      ? {
          ...rule,
          ...patch,
          keyword: (patch.keyword ?? rule.keyword).trim().slice(0, 120),
          walletId:
            patch.walletId !== undefined ? patch.walletId.trim() || undefined : rule.walletId,
          eventTag:
            patch.eventTag !== undefined
              ? normalizeRuleEventTag(patch.eventTag)
              : rule.eventTag,
        }
      : rule
  );
  saveSmartRules(userId, next, storage);
  return next;
}

export function deleteSmartRule(
  userId: string,
  id: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): SmartRule[] {
  const current = loadSmartRules(userId, storage);
  const next = current.filter((rule) => rule.id !== id);
  saveSmartRules(userId, next, storage);
  return next;
}

export function matchSmartRule(
  note: string,
  rules: SmartRule[],
  typeFilter?: TransactionType
): SmartRuleMatchResult | null {
  const normalizedNote = note.trim().toLowerCase();
  if (!normalizedNote || rules.length === 0) return null;
  if (typeFilter === 'transfer') return null;

  let best: SmartRuleMatchResult | null = null;
  for (const rule of rules) {
    if (!rule.active) continue;
    if (typeFilter && rule.type !== typeFilter) continue;

    const tokens = rule.keyword
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length >= 2);

    for (const token of tokens) {
      if (normalizedNote.includes(token)) {
        if (!best || token.length > best.matchedToken.length) {
          best = { rule, matchedToken: token };
        }
      }
    }
  }
  return best;
}

export function applySmartRuleToDraft(
  draft: {
    type: TransactionType;
    categoryId: string;
    walletId: string;
    note: string;
  },
  rules: SmartRule[],
  categories: Category[],
  wallets: Wallet[]
): {
  categoryId: string;
  walletId: string;
  note: string;
  matchedRule: SmartRuleMatchResult | null;
} {
  const match = matchSmartRule(draft.note, rules, draft.type);
  if (!match) {
    return {
      categoryId: draft.categoryId,
      walletId: draft.walletId,
      note: draft.note,
      matchedRule: null,
    };
  }

  const targetCatType = draft.type === 'income' ? 'income' : 'expense';
  const validCategory = categories.find(
    (c) => c.id === match.rule.categoryId && c.type === targetCatType
  );
  const validWallet = match.rule.walletId
    ? wallets.find((w) => w.id === match.rule.walletId)
    : undefined;
  const nextNote = match.rule.eventTag
    ? appendEventTagToNote(draft.note, match.rule.eventTag)
    : draft.note;

  return {
    categoryId: validCategory ? validCategory.id : draft.categoryId,
    walletId: validWallet ? validWallet.id : draft.walletId,
    note: nextNote,
    matchedRule: match,
  };
}

// ---------- Debt Payoff Simulator (Snowball vs Avalanche) ----------

export type PayoffStrategy = 'snowball' | 'avalanche' | 'minimum-only';

export interface SimulatedDebtInput {
  id: string;
  name: string;
  balance: number;
  annualRatePct: number;
  minMonthlyPayment: number;
}

export interface DebtPayoffOrderItem {
  id: string;
  name: string;
  payoffMonth: number;
  totalInterestPaid: number;
  initialBalance: number;
}

export interface DebtPayoffSimulationResult {
  strategy: PayoffStrategy;
  monthsToPayoff: number;
  cappedUnpaid: boolean;
  totalInterestPaid: number;
  totalPaid: number;
  payoffOrder: DebtPayoffOrderItem[];
}

export interface DebtStrategyComparison {
  baseline: DebtPayoffSimulationResult;
  snowball: DebtPayoffSimulationResult;
  avalanche: DebtPayoffSimulationResult;
  recommended: 'snowball' | 'avalanche' | 'tie';
  snowballInterestSaved: number;
  avalancheInterestSaved: number;
  snowballMonthsSaved: number;
  avalancheMonthsSaved: number;
}

const MAX_SIMULATION_MONTHS = 600;

export function simulateDebtPayoff(
  debts: SimulatedDebtInput[],
  extraMonthlyPayment: number,
  strategy: PayoffStrategy
): DebtPayoffSimulationResult {
  const activeInitial = debts
    .filter((d) => d.balance > 0)
    .map((d) => ({
      id: d.id,
      name: d.name.trim() || 'Utang',
      initialBalance: Math.round(d.balance),
      remaining: Math.round(d.balance),
      monthlyRate: Math.max(0, d.annualRatePct) / 100 / 12,
      annualRatePct: Math.max(0, d.annualRatePct),
      minPayment: Math.max(1000, Math.round(d.minMonthlyPayment)),
      interestAccrued: 0,
      paidOffMonth: 0,
    }));

  if (activeInitial.length === 0) {
    return {
      strategy,
      monthsToPayoff: 0,
      cappedUnpaid: false,
      totalInterestPaid: 0,
      totalPaid: 0,
      payoffOrder: [],
    };
  }

  const baseMinimumPool = activeInitial.reduce((s, d) => s + d.minPayment, 0);
  const extra = strategy === 'minimum-only' ? 0 : Math.max(0, Math.round(extraMonthlyPayment));
  const totalMonthlyBudget = baseMinimumPool + extra;

  let month = 0;
  let totalInterestPaid = 0;
  let totalPaid = 0;

  while (activeInitial.some((d) => d.remaining > 0) && month < MAX_SIMULATION_MONTHS) {
    month += 1;

    // 1. Accrue monthly interest
    for (const d of activeInitial) {
      if (d.remaining <= 0) continue;
      const interest = Math.round(d.remaining * d.monthlyRate);
      d.remaining += interest;
      d.interestAccrued += interest;
      totalInterestPaid += interest;
    }

    // 2. Pay minimum payments first
    let remainingPool = totalMonthlyBudget;
    for (const d of activeInitial) {
      if (d.remaining <= 0) continue;
      const dueMin =
        strategy === 'minimum-only'
          ? Math.min(d.remaining, d.minPayment)
          : Math.min(d.remaining, d.minPayment, remainingPool);
      d.remaining -= dueMin;
      remainingPool -= dueMin;
      totalPaid += dueMin;
      if (d.remaining <= 0 && d.paidOffMonth === 0) {
        d.paidOffMonth = month;
      }
    }

    // 3. Apply snowball/avalanche rollover + extra payment pool to priority targets
    if (strategy !== 'minimum-only' && remainingPool > 0) {
      const candidates = activeInitial
        .filter((d) => d.remaining > 0)
        .sort((a, b) => {
          if (strategy === 'snowball') {
            if (a.remaining !== b.remaining) return a.remaining - b.remaining;
            return b.annualRatePct - a.annualRatePct;
          }
          if (b.annualRatePct !== a.annualRatePct) return b.annualRatePct - a.annualRatePct;
          return a.remaining - b.remaining;
        });

      for (const target of candidates) {
        if (remainingPool <= 0) break;
        const payExtra = Math.min(target.remaining, remainingPool);
        target.remaining -= payExtra;
        remainingPool -= payExtra;
        totalPaid += payExtra;
        if (target.remaining <= 0 && target.paidOffMonth === 0) {
          target.paidOffMonth = month;
        }
      }
    }
  }

  const cappedUnpaid = activeInitial.some((d) => d.remaining > 0);
  const payoffOrder: DebtPayoffOrderItem[] = activeInitial
    .slice()
    .sort((a, b) => {
      const ma = a.paidOffMonth || MAX_SIMULATION_MONTHS + 1;
      const mb = b.paidOffMonth || MAX_SIMULATION_MONTHS + 1;
      if (ma !== mb) return ma - mb;
      return a.initialBalance - b.initialBalance;
    })
    .map((d) => ({
      id: d.id,
      name: d.name,
      payoffMonth: d.paidOffMonth || month,
      totalInterestPaid: d.interestAccrued,
      initialBalance: d.initialBalance,
    }));

  return {
    strategy,
    monthsToPayoff: month,
    cappedUnpaid,
    totalInterestPaid,
    totalPaid,
    payoffOrder,
  };
}

export function compareSnowballVsAvalanche(
  debts: SimulatedDebtInput[],
  extraMonthlyPayment: number
): DebtStrategyComparison {
  const baseline = simulateDebtPayoff(debts, 0, 'minimum-only');
  const snowball = simulateDebtPayoff(debts, extraMonthlyPayment, 'snowball');
  const avalanche = simulateDebtPayoff(debts, extraMonthlyPayment, 'avalanche');

  const recommended: DebtStrategyComparison['recommended'] =
    avalanche.totalInterestPaid < snowball.totalInterestPaid
      ? 'avalanche'
      : snowball.totalInterestPaid < avalanche.totalInterestPaid
      ? 'snowball'
      : snowball.monthsToPayoff < avalanche.monthsToPayoff
      ? 'snowball'
      : avalanche.monthsToPayoff < snowball.monthsToPayoff
      ? 'avalanche'
      : 'tie';

  return {
    baseline,
    snowball,
    avalanche,
    recommended,
    snowballInterestSaved: Math.max(0, baseline.totalInterestPaid - snowball.totalInterestPaid),
    avalancheInterestSaved: Math.max(0, baseline.totalInterestPaid - avalanche.totalInterestPaid),
    snowballMonthsSaved: Math.max(0, baseline.monthsToPayoff - snowball.monthsToPayoff),
    avalancheMonthsSaved: Math.max(0, baseline.monthsToPayoff - avalanche.monthsToPayoff),
  };
}

// ---------- Shareable Split Bill & Debt/Receivable Card & WhatsApp Formatter ----------

export type ShareCardKind = 'split' | 'receivable' | 'debt';

export interface ShareSplitCardData {
  cardKind?: ShareCardKind;
  title: string;
  date: string;
  dueDateLabel?: string;
  personName?: string;
  totalAmount: number;
  paidAmount?: number;
  remainingAmount?: number;
  isPaid?: boolean;
  myShare?: number;
  participants: Array<{ name: string; amount: number; statusLabel?: string }>;
  paymentWallet?: Pick<Wallet, 'name' | 'accountNumber'>;
  paymentNote?: string;
}

export function buildSplitBillWhatsAppText(data: ShareSplitCardData): string {
  const kind = data.cardKind || 'split';

  if (kind === 'receivable' || kind === 'debt') {
    const isReceivable = kind === 'receivable';
    const person = data.personName?.trim() || data.title;
    const paid = Math.max(0, data.paidAmount ?? 0);
    const remaining = Math.max(
      0,
      data.remainingAmount ?? Math.max(0, data.totalAmount - paid)
    );
    const dateLine = data.dueDateLabel || formatDateId(data.date);

    const lines: string[] = [
      isReceivable ? `*Catatan Piutang: ${person}*` : `*Catatan Utang: ${person}*`,
    ];
    if (data.title && data.title.trim().toLowerCase() !== person.toLowerCase()) {
      lines.push(`Keterangan: ${data.title.trim()}`);
    }
    lines.push(`Jatuh Tempo: ${dateLine}`);
    lines.push(
      `${isReceivable ? 'Total Piutang' : 'Total Utang'}: *${formatRupiah(data.totalAmount)}*`
    );
    if (paid > 0) {
      lines.push(`${isReceivable ? 'Sudah Dibayar' : 'Sudah Dicicil'}: ${formatRupiah(paid)}`);
    }
    if (data.isPaid || remaining === 0) {
      lines.push('Status: *LUNAS*');
    } else {
      lines.push(
        `${isReceivable ? 'Sisa Tagihan' : 'Sisa Utang'}: *${formatRupiah(remaining)}*`
      );
    }

    if (data.paymentWallet) {
      const acct = data.paymentWallet.accountNumber
        ? ` — ${data.paymentWallet.accountNumber}`
        : '';
      lines.push(
        '',
        isReceivable
          ? `Transfer ke: *${data.paymentWallet.name}${acct}*`
          : `Rekening Pembayaran: *${data.paymentWallet.name}${acct}*`
      );
    }

    if (data.paymentNote?.trim()) {
      lines.push(`Catatan: ${data.paymentNote.trim()}`);
    }

    lines.push('', isReceivable ? 'Terima kasih!' : 'Mohon konfirmasinya, terima kasih!');
    return lines.join('\n');
  }

  const lines: string[] = [
    `*Catatan Patungan: ${data.title}*`,
    `Tanggal: ${formatDateId(data.date)}`,
    `Total Tagihan: *${formatRupiah(data.totalAmount)}*`,
    '',
    '*Rincian Porsi:*',
  ];

  if (typeof data.myShare === 'number' && data.myShare > 0) {
    lines.push(`• Saya: ${formatRupiah(data.myShare)} (Sudah ditanggung)`);
  }

  for (const p of data.participants) {
    const suffix = p.statusLabel ? ` (${p.statusLabel})` : '';
    lines.push(`• ${p.name}: *${formatRupiah(p.amount)}*${suffix}`);
  }

  if (data.paymentWallet) {
    const acct = data.paymentWallet.accountNumber
      ? ` — ${data.paymentWallet.accountNumber}`
      : '';
    lines.push('', `Transfer ke: *${data.paymentWallet.name}${acct}*`);
  }

  if (data.paymentNote?.trim()) {
    lines.push(`Catatan: ${data.paymentNote.trim()}`);
  }

  lines.push('', 'Terima kasih!');
  return lines.join('\n');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [text];
}

export function renderSplitBillCardDataUrl(data: ShareSplitCardData): string | null {
  if (typeof document === 'undefined') return null;
  const kind = data.cardKind || 'split';
  const isDebtCard = kind === 'receivable' || kind === 'debt';
  const isReceivable = kind === 'receivable';

  const width = 760;
  const padding = 44;
  const rowHeight = 46;

  if (isDebtCard) {
    const paid = Math.max(0, data.paidAmount ?? 0);
    const remaining = Math.max(
      0,
      data.remainingAmount ?? Math.max(0, data.totalAmount - paid)
    );
    const isPaid = Boolean(data.isPaid || remaining === 0);
    const detailRows: Array<{ label: string; value: string; highlight?: boolean }> = [
      {
        label: isReceivable ? 'Pihak Penanggung' : 'Pihak Pemberi Pinjaman',
        value: data.personName?.trim() || '-',
      },
      {
        label: isReceivable ? 'Total Piutang Awal' : 'Total Utang Awal',
        value: formatRupiah(data.totalAmount),
      },
    ];
    if (paid > 0) {
      detailRows.push({
        label: isReceivable ? 'Sudah Dibayar' : 'Sudah Dicicil',
        value: formatRupiah(paid),
        highlight: true,
      });
    }
    detailRows.push({
      label: 'Status',
      value: isPaid ? 'Lunas' : paid > 0 ? 'Cicilan Berjalan' : 'Belum Lunas',
    });

    const hasNoteSub =
      Boolean(data.title?.trim()) &&
      data.title.trim().toLowerCase() !== (data.personName || '').trim().toLowerCase();
    const paymentBoxHeight = data.paymentWallet || data.paymentNote?.trim() ? 104 : 0;
    const height =
      280 + detailRows.length * rowHeight + (hasNoteSub ? 28 : 0) + paymentBoxHeight + 56;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = isReceivable ? '#ECFDF5' : '#FFF1F2';
    ctx.fillRect(0, 0, width, height);

    const cardX = 24;
    const cardY = 24;
    const cardW = width - 48;
    const cardH = height - 48;

    ctx.fillStyle = '#000000';
    ctx.fillRect(cardX + 8, cardY + 8, cardW, cardH);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.strokeRect(cardX, cardY, cardW, cardH);

    const headerH = 120;
    ctx.fillStyle = isReceivable ? '#34D399' : '#FDA4AF';
    ctx.fillRect(cardX, cardY, cardW, headerH);
    ctx.beginPath();
    ctx.moveTo(cardX, cardY + headerH);
    ctx.lineTo(cardX + cardW, cardY + headerH);
    ctx.stroke();

    ctx.fillStyle = '#000000';
    ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      isReceivable ? 'CATATAN PIUTANG · CATATAN' : 'CATATAN UTANG · CATATAN',
      cardX + padding - 12,
      cardY + 38
    );

    const headline = data.personName?.trim()
      ? `${isReceivable ? 'Piutang' : 'Utang'} · ${data.personName.trim()}`
      : data.title;
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    const titleLines = wrapCanvasText(ctx, headline, cardW - 64);
    ctx.fillText(titleLines[0].slice(0, 38), cardX + padding - 12, cardY + 76);

    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#171717';
    ctx.fillText(data.dueDateLabel || formatDateId(data.date), cardX + padding - 12, cardY + 104);

    let cursorY = cardY + headerH + 42;
    ctx.fillStyle = '#525252';
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      isPaid ? 'STATUS PELUNASAN' : isReceivable ? 'SISA PIUTANG' : 'SISA UTANG',
      cardX + padding - 12,
      cursorY
    );

    ctx.fillStyle = isPaid ? '#047857' : '#000000';
    ctx.font = '800 30px ui-monospace, SFMono-Regular, Menlo, monospace';
    const heroValue = isPaid ? 'LUNAS' : formatRupiah(remaining);
    const totalMetrics = ctx.measureText(heroValue);
    ctx.fillText(heroValue, cardX + cardW - 32 - totalMetrics.width, cursorY + 4);

    cursorY += 24;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cardX + 32, cursorY);
    ctx.lineTo(cardX + cardW - 32, cursorY);
    ctx.stroke();

    cursorY += 34;

    for (const row of detailRows) {
      if (row.highlight) {
        ctx.fillStyle = '#ECFDF5';
        ctx.fillRect(cardX + 28, cursorY - 26, cardW - 56, 38);
      }
      ctx.fillStyle = '#404040';
      ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(row.label, cardX + 36, cursorY);

      ctx.fillStyle = '#000000';
      ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      const m = ctx.measureText(row.value);
      ctx.fillText(row.value, cardX + cardW - 36 - m.width, cursorY);
      cursorY += rowHeight;
    }

    if (hasNoteSub) {
      ctx.fillStyle = '#525252';
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Keterangan: ${data.title.trim().slice(0, 56)}`, cardX + 36, cursorY - 4);
      cursorY += 28;
    }

    if (paymentBoxHeight > 0) {
      cursorY += 4;
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(cardX + 32, cursorY, cardW - 64, 84);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cardX + 32, cursorY, cardW - 64, 84);

      ctx.fillStyle = '#000000';
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        isReceivable ? 'TUJUAN TRANSFER PELUNASAN' : 'REKENING / SUMBER PEMBAYARAN',
        cardX + 48,
        cursorY + 28
      );

      ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
      const walletText = data.paymentWallet
        ? `${data.paymentWallet.name}${
            data.paymentWallet.accountNumber ? ` (${data.paymentWallet.accountNumber})` : ''
          }`
        : 'Sesuai kesepakatan';
      ctx.fillText(walletText, cardX + 48, cursorY + 54);

      if (data.paymentNote?.trim()) {
        ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#404040';
        ctx.fillText(data.paymentNote.trim().slice(0, 64), cardX + 48, cursorY + 74);
      }
    }

    return canvas.toDataURL('image/png');
  }

  const hasMyShare = typeof data.myShare === 'number' && data.myShare > 0;
  const totalRows = data.participants.length + (hasMyShare ? 1 : 0);
  const paymentBoxHeight = data.paymentWallet || data.paymentNote?.trim() ? 104 : 0;
  const height = 280 + totalRows * rowHeight + paymentBoxHeight + 60;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Outer backdrop
  ctx.fillStyle = '#FEF9C3';
  ctx.fillRect(0, 0, width, height);

  // Neo-Brutalist card shadow + white card body
  const cardX = 24;
  const cardY = 24;
  const cardW = width - 48;
  const cardH = height - 48;

  ctx.fillStyle = '#000000';
  ctx.fillRect(cardX + 8, cardY + 8, cardW, cardH);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 4;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  // Header yellow band
  const headerH = 120;
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(cardX, cardY, cardW, headerH);
  ctx.beginPath();
  ctx.moveTo(cardX, cardY + headerH);
  ctx.lineTo(cardX + cardW, cardY + headerH);
  ctx.stroke();

  ctx.fillStyle = '#000000';
  ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('RINGKASAN PATUNGAN · CATATAN', cardX + padding - 12, cardY + 38);

  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  const titleLines = wrapCanvasText(ctx, data.title, cardW - 64);
  ctx.fillText(titleLines[0].slice(0, 38), cardX + padding - 12, cardY + 76);

  ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#262626';
  ctx.fillText(formatDateId(data.date), cardX + padding - 12, cardY + 104);

  // Total strip
  let cursorY = cardY + headerH + 42;
  ctx.fillStyle = '#525252';
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TOTAL TAGIHAN', cardX + padding - 12, cursorY);

  ctx.fillStyle = '#000000';
  ctx.font = '800 30px ui-monospace, SFMono-Regular, Menlo, monospace';
  const totalText = formatRupiah(data.totalAmount);
  const totalMetrics = ctx.measureText(totalText);
  ctx.fillText(totalText, cardX + cardW - 32 - totalMetrics.width, cursorY + 4);

  cursorY += 24;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 32, cursorY);
  ctx.lineTo(cardX + cardW - 32, cursorY);
  ctx.stroke();

  cursorY += 34;

  const drawRow = (label: string, amount: number, sub?: string, highlight = false) => {
    if (highlight) {
      ctx.fillStyle = '#ECFDF5';
      ctx.fillRect(cardX + 28, cursorY - 26, cardW - 56, 38);
    }
    ctx.fillStyle = '#000000';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sub ? `${label} (${sub})` : label, cardX + 36, cursorY);

    ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    const amtText = formatRupiah(amount);
    const m = ctx.measureText(amtText);
    ctx.fillText(amtText, cardX + cardW - 36 - m.width, cursorY);

    cursorY += rowHeight;
  };

  if (hasMyShare && data.myShare) {
    drawRow('Saya', data.myShare, 'Porsi sendiri', true);
  }

  for (const p of data.participants) {
    drawRow(p.name, p.amount, p.statusLabel, false);
  }

  if (paymentBoxHeight > 0) {
    cursorY += 4;
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(cardX + 32, cursorY, cardW - 64, 84);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cardX + 32, cursorY, cardW - 64, 84);

    ctx.fillStyle = '#000000';
    ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TUJUAN TRANSFER / PEMBAYARAN', cardX + 48, cursorY + 28);

    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    const walletText = data.paymentWallet
      ? `${data.paymentWallet.name}${
          data.paymentWallet.accountNumber ? ` (${data.paymentWallet.accountNumber})` : ''
        }`
      : 'Sesuai kesepakatan';
    ctx.fillText(walletText, cardX + 48, cursorY + 54);

    if (data.paymentNote?.trim()) {
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#404040';
      ctx.fillText(data.paymentNote.trim().slice(0, 64), cardX + 48, cursorY + 74);
    }
  }

  return canvas.toDataURL('image/png');
}
