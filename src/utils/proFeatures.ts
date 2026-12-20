import {
  Budget,
  BudgetStatus,
  Category,
  DebtRecord,
  Transaction,
  Wallet,
} from '../types/finance';
import {
  computeBudgetStatuses,
  computeMonthlySummary,
  formatMonthLabel,
  getDebtPaymentSummary,
  getMonthKey,
  shiftMonthKey,
} from './finance';

const HIDDEN_WALLETS_KEY_PREFIX = 'catatan_hidden_wallets_v1_';
const ROLLOVER_CATS_KEY_PREFIX = 'catatan_rollover_categories_v1_';

function loadStringArray(
  key: string,
  storage: Pick<Storage, 'getItem'> | undefined
): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
  } catch {
    return [];
  }
}

function saveStringArray(
  key: string,
  items: string[],
  storage: Pick<Storage, 'setItem'> | undefined
): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(Array.from(new Set(items))));
  } catch {
    // ignore storage errors
  }
}

export function loadHiddenWalletIds(
  userId: string,
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): string[] {
  return loadStringArray(`${HIDDEN_WALLETS_KEY_PREFIX}${userId}`, storage);
}

export function toggleHiddenWalletId(
  userId: string,
  walletId: string,
  hidden: boolean,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): string[] {
  const current = loadHiddenWalletIds(userId, storage);
  const next = hidden
    ? Array.from(new Set([...current, walletId]))
    : current.filter((id) => id !== walletId);
  saveStringArray(`${HIDDEN_WALLETS_KEY_PREFIX}${userId}`, next, storage);
  return next;
}

export function loadRolloverCategoryIds(
  userId: string,
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): string[] {
  return loadStringArray(`${ROLLOVER_CATS_KEY_PREFIX}${userId}`, storage);
}

export function toggleRolloverCategoryId(
  userId: string,
  categoryId: string,
  enabled: boolean,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): string[] {
  const current = loadRolloverCategoryIds(userId, storage);
  const next = enabled
    ? Array.from(new Set([...current, categoryId]))
    : current.filter((id) => id !== categoryId);
  saveStringArray(`${ROLLOVER_CATS_KEY_PREFIX}${userId}`, next, storage);
  return next;
}

export interface RolloverBudgetStatus extends BudgetStatus {
  baseLimit: number;
  rolloverEnabled: boolean;
  rolloverCarryover: number;
  effectiveLimit: number;
}

export function computeBudgetStatusesWithRollover(
  budgets: Budget[],
  transactions: Transaction[],
  categories: Category[],
  monthKey: string,
  rolloverCategoryIds: string[]
): RolloverBudgetStatus[] {
  const baseStatuses = computeBudgetStatuses(budgets, transactions, categories, monthKey);
  const rolloverSet = new Set(rolloverCategoryIds);
  const prevMonthKey = shiftMonthKey(monthKey, -1);

  const prevSpentByCat = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (getMonthKey(tx.date) !== prevMonthKey) continue;
    prevSpentByCat.set(tx.categoryId, (prevSpentByCat.get(tx.categoryId) || 0) + tx.amount);
  }

  const prevBudgetByCat = new Map<string, Budget>();
  for (const b of budgets) {
    if (b.monthKey === prevMonthKey) {
      prevBudgetByCat.set(b.categoryId, b);
    }
  }

  return baseStatuses
    .map((item) => {
      const enabled = rolloverSet.has(item.budget.categoryId);
      const prevBudget = enabled ? prevBudgetByCat.get(item.budget.categoryId) : undefined;
      const prevSpent = prevSpentByCat.get(item.budget.categoryId) || 0;
      const carryover = prevBudget ? prevBudget.limit - prevSpent : 0;
      const effectiveLimit = enabled
        ? Math.max(0, item.budget.limit + carryover)
        : item.budget.limit;
      const remaining = effectiveLimit - item.spent;
      const percentage =
        effectiveLimit > 0
          ? Math.round((item.spent / effectiveLimit) * 100)
          : item.spent > 0
          ? 100
          : 0;
      let status: BudgetStatus['status'] = 'safe';
      if (percentage >= 100) status = 'exceeded';
      else if (percentage >= 80) status = 'warning';

      return {
        ...item,
        budget: {
          ...item.budget,
          limit: effectiveLimit,
        },
        baseLimit: item.budget.limit,
        rolloverEnabled: enabled,
        rolloverCarryover: carryover,
        effectiveLimit,
        remaining,
        percentage,
        status,
      };
    })
    .sort((a, b) => b.percentage - a.percentage);
}

export interface NetWorthSnapshot {
  totalWalletAssets: number;
  totalReceivables: number;
  totalDebts: number;
  netWorth: number;
}

export interface NetWorthTrendPoint {
  monthKey: string;
  label: string;
  walletAssets: number;
  netWorth: number;
}

export function computeNetWorthSnapshot(
  wallets: Wallet[],
  debts: DebtRecord[]
): NetWorthSnapshot {
  const totalWalletAssets = wallets.reduce((s, w) => s + w.balance, 0);
  const totalReceivables = debts
    .filter((d) => d.kind === 'receivable' && !d.isPaid)
    .reduce((s, d) => s + getDebtPaymentSummary(d).remainingAmount, 0);
  const totalDebts = debts
    .filter((d) => d.kind === 'debt' && !d.isPaid)
    .reduce((s, d) => s + getDebtPaymentSummary(d).remainingAmount, 0);

  return {
    totalWalletAssets,
    totalReceivables,
    totalDebts,
    netWorth: totalWalletAssets + totalReceivables - totalDebts,
  };
}

export function computeNetWorthTrend(
  wallets: Wallet[],
  transactions: Transaction[],
  debts: DebtRecord[],
  endMonthKey: string,
  monthsCount = 6
): NetWorthTrendPoint[] {
  const snap = computeNetWorthSnapshot(wallets, debts);
  const debtOffset = snap.totalReceivables - snap.totalDebts;
  const points: NetWorthTrendPoint[] = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const mk = shiftMonthKey(endMonthKey, -i);
    // Reconstruct total wallet balance at the end of month `mk` by reverting transactions occurring strictly after `mk`
    let deltaAfter = 0;
    for (const tx of transactions) {
      const txMonth = getMonthKey(tx.date);
      if (txMonth > mk) {
        if (tx.type === 'income') deltaAfter += tx.amount;
        else if (tx.type === 'expense') deltaAfter -= tx.amount;
      }
    }
    const walletAssetsAtEnd = snap.totalWalletAssets - deltaAfter;
    points.push({
      monthKey: mk,
      label: formatMonthLabel(mk, true),
      walletAssets: walletAssetsAtEnd,
      netWorth: walletAssetsAtEnd + debtOffset,
    });
  }

  return points;
}

export type HealthIndicatorLevel = 'healthy' | 'warning' | 'attention';

export interface FinancialHealthMetric {
  id: 'savings-rate' | 'emergency-runway' | 'debt-ratio' | 'budget-discipline';
  title: string;
  valueLabel: string;
  targetLabel: string;
  detail: string;
  level: HealthIndicatorLevel;
  statusText: string;
}

export function computeFinancialHealthMetrics(params: {
  wallets: Wallet[];
  transactions: Transaction[];
  budgets: Budget[];
  categories: Category[];
  debts: DebtRecord[];
  selectedMonth: string;
  rolloverCategoryIds?: string[];
}): FinancialHealthMetric[] {
  const {
    wallets,
    transactions,
    budgets,
    categories,
    debts,
    selectedMonth,
    rolloverCategoryIds = [],
  } = params;

  const summary = computeMonthlySummary(transactions, selectedMonth);
  const netWorthSnap = computeNetWorthSnapshot(wallets, debts);

  // 1. Rasio Tabungan
  const savingsLevel: HealthIndicatorLevel =
    summary.income <= 0
      ? 'attention'
      : summary.savingsRate >= 20
      ? 'healthy'
      : summary.savingsRate >= 5
      ? 'warning'
      : 'attention';
  const savingsMetric: FinancialHealthMetric = {
    id: 'savings-rate',
    title: 'Rasio Tabungan',
    valueLabel: summary.income > 0 ? `${summary.savingsRate}%` : 'Belum ada pemasukan',
    targetLabel: 'Ideal ≥ 20%',
    detail:
      summary.income > 0
        ? summary.savingsRate >= 20
          ? 'Porsi sisa pendapatan bulan ini sudah di atas target aman.'
          : 'Sisihkan minimal 20% pemasukan agar tabungan cepat terkumpul.'
        : 'Catat pemasukan bulan ini untuk menghitung rasio tabungan.',
    level: savingsLevel,
    statusText:
      savingsLevel === 'healthy'
        ? 'Sehat'
        : savingsLevel === 'warning'
        ? 'Waspada'
        : 'Perlu Perhatian',
  };

  // 2. Ketahanan Dana Darurat (rata-rata pengeluaran 3 bulan aktif terakhir)
  const recentMonths = [0, -1, -2].map((d) => shiftMonthKey(selectedMonth, d));
  const monthlyExpenses = recentMonths
    .map((mk) => computeMonthlySummary(transactions, mk).expense)
    .filter((v) => v > 0);
  const avgExpense =
    monthlyExpenses.length > 0
      ? monthlyExpenses.reduce((s, v) => s + v, 0) / monthlyExpenses.length
      : 0;
  const runwayMonths =
    avgExpense > 0
      ? Math.max(0, Number((netWorthSnap.totalWalletAssets / avgExpense).toFixed(1)))
      : netWorthSnap.totalWalletAssets > 0
      ? 6
      : 0;
  const runwayLevel: HealthIndicatorLevel =
    avgExpense === 0 && netWorthSnap.totalWalletAssets <= 0
      ? 'attention'
      : runwayMonths >= 3
      ? 'healthy'
      : runwayMonths >= 1
      ? 'warning'
      : 'attention';
  const runwayMetric: FinancialHealthMetric = {
    id: 'emergency-runway',
    title: 'Dana Darurat',
    valueLabel: `${runwayMonths.toString().replace('.', ',')} bulan`,
    targetLabel: 'Ideal ≥ 3–6 bulan',
    detail:
      avgExpense > 0
        ? 'Estimasi ketahanan total saldo dompet terhadap rata-rata belanja bulanan.'
        : 'Belum ada histori pengeluaran cukup untuk menghitung rata-rata bulanan.',
    level: runwayLevel,
    statusText:
      runwayLevel === 'healthy'
        ? 'Sehat'
        : runwayLevel === 'warning'
        ? 'Waspada'
        : 'Perlu Perhatian',
  };

  // 3. Beban Utang vs Aset
  const debtRatioPct =
    netWorthSnap.totalWalletAssets > 0
      ? Math.round((netWorthSnap.totalDebts / netWorthSnap.totalWalletAssets) * 100)
      : netWorthSnap.totalDebts > 0
      ? 100
      : 0;
  const debtLevel: HealthIndicatorLevel =
    netWorthSnap.totalDebts === 0 || debtRatioPct <= 30
      ? 'healthy'
      : debtRatioPct <= 60
      ? 'warning'
      : 'attention';
  const debtMetric: FinancialHealthMetric = {
    id: 'debt-ratio',
    title: 'Rasio Utang vs Aset',
    valueLabel: `${debtRatioPct}%`,
    targetLabel: 'Ideal ≤ 30%',
    detail:
      netWorthSnap.totalDebts === 0
        ? 'Tidak ada utang aktif saat ini.'
        : 'Perbandingan total sisa utang aktif terhadap total saldo seluruh dompet.',
    level: debtLevel,
    statusText:
      debtLevel === 'healthy'
        ? 'Sehat'
        : debtLevel === 'warning'
        ? 'Waspada'
        : 'Perlu Perhatian',
  };

  // 4. Kepatuhan Anggaran
  const statuses = computeBudgetStatusesWithRollover(
    budgets,
    transactions,
    categories,
    selectedMonth,
    rolloverCategoryIds
  );
  const onTrackCount = statuses.filter((b) => b.status !== 'exceeded').length;
  const compliancePct =
    statuses.length > 0 ? Math.round((onTrackCount / statuses.length) * 100) : 100;
  const budgetLevel: HealthIndicatorLevel =
    statuses.length === 0
      ? 'warning'
      : compliancePct >= 80
      ? 'healthy'
      : compliancePct >= 50
      ? 'warning'
      : 'attention';
  const budgetMetric: FinancialHealthMetric = {
    id: 'budget-discipline',
    title: 'Disiplin Anggaran',
    valueLabel: statuses.length > 0 ? `${onTrackCount}/${statuses.length} aman` : 'Belum diatur',
    targetLabel: 'Ideal ≥ 80% aman',
    detail:
      statuses.length > 0
        ? `${compliancePct}% pos anggaran bulan ini masih sesuai batas yang ditentukan.`
        : 'Atur batas anggaran kategori di menu Rencana untuk memantau disiplin belanja.',
    level: budgetLevel,
    statusText:
      statuses.length === 0
        ? 'Belum Aktif'
        : budgetLevel === 'healthy'
        ? 'Sehat'
        : budgetLevel === 'warning'
        ? 'Waspada'
        : 'Perlu Perhatian',
  };

  return [savingsMetric, runwayMetric, debtMetric, budgetMetric];
}

const EVENT_TAG_REGEX = /(^|\s)(#[a-zA-Z0-9_]{2,32})\b/g;

export function extractEventTagsFromNote(note: string): string[] {
  if (!note) return [];
  const tags: string[] = [];
  const seen = new Set<string>();
  let match: RegExpExecArray | null;
  const regex = new RegExp(EVENT_TAG_REGEX.source, 'g');
  while ((match = regex.exec(note)) !== null) {
    const raw = match[2];
    const lower = raw.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      tags.push(raw);
    }
  }
  return tags;
}

export function appendEventTagToNote(note: string, rawTag: string, maxLen = 200): string {
  const cleanedTagName = rawTag
    .trim()
    .replace(/^#+/, '')
    .replace(/[^a-zA-Z0-9_]/g, '')
    .slice(0, 32);
  if (cleanedTagName.length < 2) return note;
  const tag = `#${cleanedTagName}`;
  const existing = extractEventTagsFromNote(note);
  if (existing.some((t) => t.toLowerCase() === tag.toLowerCase())) {
    return note;
  }
  const trimmed = note.trim();
  const next = trimmed ? `${trimmed} ${tag}` : tag;
  return next.slice(0, maxLen);
}

export function listAllEventTags(transactions: Transaction[]): string[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const tx of transactions) {
    for (const tag of extractEventTagsFromNote(tx.note)) {
      const key = tag.toLowerCase();
      const prev = counts.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        counts.set(key, { label: tag, count: 1 });
      }
    }
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .map((item) => item.label);
}

export interface EventTagSummary {
  tag: string;
  expenseTotal: number;
  incomeTotal: number;
  txCount: number;
  firstDate: string;
  lastDate: string;
}

export function computeEventTagSummaries(
  transactions: Transaction[],
  monthKey?: string
): EventTagSummary[] {
  const map = new Map<string, EventTagSummary>();

  for (const tx of transactions) {
    if (monthKey && monthKey !== 'all' && getMonthKey(tx.date) !== monthKey) continue;
    const tags = extractEventTagsFromNote(tx.note);
    for (const tag of tags) {
      const key = tag.toLowerCase();
      const existing = map.get(key);
      const expenseInc = tx.type === 'expense' ? tx.amount : 0;
      const incomeInc = tx.type === 'income' ? tx.amount : 0;
      if (existing) {
        existing.expenseTotal += expenseInc;
        existing.incomeTotal += incomeInc;
        existing.txCount += 1;
        if (tx.date < existing.firstDate) existing.firstDate = tx.date;
        if (tx.date > existing.lastDate) existing.lastDate = tx.date;
      } else {
        map.set(key, {
          tag,
          expenseTotal: expenseInc,
          incomeTotal: incomeInc,
          txCount: 1,
          firstDate: tx.date,
          lastDate: tx.date,
        });
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.expenseTotal + b.incomeTotal - (a.expenseTotal + a.incomeTotal)
  );
}

export function computeEvenSplitAmounts(total: number, participantCount: number): number[] {
  const cleanTotal = Math.max(0, Math.round(total));
  const count = Math.max(1, Math.round(participantCount));
  const base = Math.floor(cleanTotal / count);
  const remainder = cleanTotal - base * count;
  return Array.from({ length: count }, (_, idx) => (idx === 0 ? base + remainder : base));
}
