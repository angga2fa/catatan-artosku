import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  ListOrdered,
  PieChart,
  Plus,
  Repeat,
  ScanLine,
  Target,
  UserCog,
  Wallet as WalletIcon,
  WalletCards,
  X,
} from 'lucide-react';
import { AuthUser, isGuestUser } from '../utils/auth';
import { RecurringTransactionRule } from '../utils/recurringTx';
import {
  Budget,
  Category,
  DebtRecord,
  RecurringBill,
  SavingsGoal,
  Transaction,
  TransactionType,
  Wallet,
} from '../types/finance';
import {
  computeCategoryBreakdown,
  computeDailyCashflow,
  computeMonthlyComparison,
  computeMonthlySummary,
  filterTransactions,
  formatMonthLabel,
  formatRupiah,
  getBillDueStatus,
  getDebtDueStatus,
  getRelativeDateLabel,
  maskAccountNumber,
  resolveDisplayTime,
} from '../utils/finance';
import { computeBudgetStatusesWithRollover } from '../utils/proFeatures';
import { CategoryIcon } from './CategoryIcon';
import { CashflowBarChart, CategoryDonutChart } from './Charts';
import { ConfirmDialog } from './ConfirmDialog';
import { ModalPortal } from './ModalPortal';
import { UserAvatar } from './UserAvatar';

interface DashboardViewProps {
  user: AuthUser;
  onOpenProfile: () => void;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  bills: RecurringBill[];
  debts?: DebtRecord[];
  hiddenWalletIds?: string[];
  rolloverCategoryIds?: string[];
  onOpenPaydaySplitter?: () => void;
  onOpenSplitBill?: () => void;
  selectedMonth: string;
  onChangeMonth: (delta: number) => void;
  hideBalances: boolean;
  onTogglePrivacy: () => void;
  onOpenNewTx: (defaultType?: TransactionType) => void;
  onOpenReceiptScanner?: () => void;
  onViewTx?: (tx: Transaction) => void;
  onEditTx: (tx: Transaction) => void;
  onNavigate: (tab: 'transactions' | 'wallets' | 'budgets' | 'goals' | 'bills' | 'reports') => void;
  onPayBill: (billId: string) => void;
  dueRecurringRules?: RecurringTransactionRule[];
  onRecordRecurringRule?: (rule: RecurringTransactionRule) => void;
  onOpenRecurringRules?: () => void;
  backupReminderVisible?: boolean;
  onOpenBackup?: () => void;
  onDismissBackupReminder?: () => void;
}

export function DashboardView({
  user,
  onOpenProfile,
  wallets,
  categories,
  transactions,
  budgets,
  goals,
  bills,
  debts = [],
  hiddenWalletIds = [],
  rolloverCategoryIds = [],
  onOpenPaydaySplitter,
  onOpenSplitBill,
  selectedMonth,
  onChangeMonth,
  hideBalances,
  onTogglePrivacy,
  onOpenNewTx,
  onOpenReceiptScanner,
  onViewTx,
  onEditTx,
  onNavigate,
  onPayBill,
  dueRecurringRules = [],
  onRecordRecurringRule,
  onOpenRecurringRules,
  backupReminderVisible = false,
  onOpenBackup,
  onDismissBackupReminder,
}: DashboardViewProps) {
  const [confirmPayBill, setConfirmPayBill] = useState<RecurringBill | null>(null);
  const [walletPopupOpen, setWalletPopupOpen] = useState(false);

  const hiddenWalletSet = new Set(hiddenWalletIds);
  const visibleWallets = wallets.filter((w) => !hiddenWalletSet.has(w.id));
  const hiddenWallets = wallets.filter((w) => hiddenWalletSet.has(w.id));
  const totalBalance = visibleWallets.reduce((s, w) => s + w.balance, 0);
  const hiddenWalletCount = hiddenWallets.length;
  const hiddenWalletBalance = hiddenWallets.reduce((s, w) => s + w.balance, 0);
  const summary = computeMonthlySummary(transactions, selectedMonth);
  const comparison = computeMonthlyComparison(transactions, selectedMonth);
  const dailyCashflow = computeDailyCashflow(transactions, selectedMonth);
  const expenseBreakdown = computeCategoryBreakdown(
    transactions,
    categories,
    selectedMonth,
    'expense'
  );
  const budgetStatuses = computeBudgetStatusesWithRollover(
    budgets,
    transactions,
    categories,
    selectedMonth,
    rolloverCategoryIds
  );

  const recentTransactions = filterTransactions(transactions, {
    monthKey: selectedMonth,
  }).slice(0, 5);

  const groupedRecent: Array<{ date: string; label: string; items: Transaction[] }> = [];
  for (const tx of recentTransactions) {
    const existing = groupedRecent.find((g) => g.date === tx.date);
    if (existing) {
      existing.items.push(tx);
    } else {
      groupedRecent.push({
        date: tx.date,
        label: getRelativeDateLabel(tx.date),
        items: [tx],
      });
    }
  }

  const walletMap = new Map(wallets.map((w) => [w.id, w]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const unpaidBills = bills.filter((b) => b.lastPaidMonth !== selectedMonth);

  const urgentBillCount = unpaidBills.filter((b) => {
    const s = getBillDueStatus(b, selectedMonth).status;
    return s === 'overdue' || s === 'today' || s === 'soon';
  }).length;
  const urgentDebtCount = debts.filter((d) => {
    const s = getDebtDueStatus(d).status;
    return s === 'overdue' || s === 'today' || s === 'soon';
  }).length;
  const totalUrgentDue = urgentBillCount + urgentDebtCount;

  const isBudgetEmpty = budgetStatuses.length === 0;
  const isBillsEmpty = bills.length === 0 && totalUrgentDue === 0;
  const isGoalsEmpty = goals.length === 0;

  return (
    <div className="space-y-6 lg:space-y-7">
      {/* Restored User Profile Bar on Dashboard */}
      <section
        aria-label="Profil Pengguna"
        className="bg-white nb-card-sm rounded-2xl px-4 sm:px-6 py-4 flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <UserAvatar
            name={user.name}
            avatarUrl={user.avatarUrl}
            className="w-11 h-11 rounded-xl text-sm"
          />
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-display font-extrabold text-black truncate">
              Halo, {user.name}
            </div>
            <div className="text-xs font-semibold text-neutral-600 truncate mt-0.5">
              {isGuestUser(user) ? 'Mode Tamu · Tersimpan di Perangkat Ini' : 'Akun Google Aktif'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenProfile}
          className="btn-press h-9 inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 rounded-xl border-2 border-black bg-[#FDE047] hover:bg-yellow-300 text-black nb-shadow-xs text-xs font-extrabold whitespace-nowrap shrink-0"
        >
          <UserCog className="w-4 h-4" />
          <span className="sm:hidden">Pengaturan</span>
          <span className="hidden sm:inline">Pengaturan Akun</span>
        </button>
      </section>

      {backupReminderVisible && onOpenBackup && (
        <section
          aria-label="Pengingat Cadangan Data"
          className="bg-[#FEF9C3] nb-card-sm rounded-2xl px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#FDE047] border-2 border-black flex items-center justify-center shrink-0 text-black">
              <Download className="w-4 h-4" />
            </span>
            <p className="text-xs font-bold text-black leading-snug">
              {isGuestUser(user)
                ? 'Data Mode Tamu hanya tersimpan di browser ini. Unduh cadangan JSON/PDF secara berkala agar aman.'
                : 'Belum ada cadangan offline terbaru. Simpan file JSON/PDF di Laporan untuk berjaga-jaga.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            {onDismissBackupReminder && (
              <button
                type="button"
                onClick={onDismissBackupReminder}
                className="btn-press h-8 px-2.5 rounded-lg border-2 border-black bg-white hover:bg-neutral-100 text-xs font-bold text-black"
              >
                Nanti
              </button>
            )}
            <button
              type="button"
              onClick={onOpenBackup}
              className="btn-press h-8 px-3 rounded-lg border-2 border-black bg-[#34D399] hover:bg-[#10B981] nb-shadow-xs text-xs font-extrabold text-black whitespace-nowrap"
            >
              Backup Sekarang
            </button>
          </div>
        </section>
      )}

      {/* Catatan Hero Summary Card */}
      <section
        aria-label="Ringkasan Saldo Utama"
        className="rounded-2xl bg-[#34D399] text-black nb-card p-5 sm:p-6 lg:p-7 space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 md:gap-6">
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-black">
                {hiddenWalletCount > 0 ? 'Saldo Aktif Beranda' : 'Total Saldo Keseluruhan'}
              </span>
              <button
                type="button"
                onClick={onTogglePrivacy}
                aria-label={hideBalances ? 'Tampilkan nominal saldo' : 'Sembunyikan nominal saldo'}
                className="btn-press h-7 inline-flex items-center gap-1.5 px-2.5 rounded-lg bg-white hover:bg-[#FDE047] text-black border-2 border-black nb-shadow-xs text-xs font-bold"
              >
                {hideBalances ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{hideBalances ? 'Tersembunyi' : 'Sembunyikan'}</span>
              </button>
              <button
                type="button"
                onClick={() => setWalletPopupOpen(true)}
                aria-label="Lihat ringkasan saldo per dompet"
                className="btn-press h-7 inline-flex items-center gap-1.5 px-2.5 rounded-lg bg-white hover:bg-[#FDE047] text-black border-2 border-black nb-shadow-xs text-xs font-bold"
              >
                <WalletIcon className="w-3.5 h-3.5" />
                <span>{wallets.length > 0 ? `Cek Dompet (${wallets.length})` : 'Cek Dompet'}</span>
              </button>
            </div>

            <div className="text-3xl sm:text-4xl lg:text-[42px] leading-tight font-extrabold tracking-[0.01em] tabular-nums font-mono text-black break-words">
              {formatRupiah(totalBalance, hideBalances)}
            </div>
            {hiddenWalletCount > 0 && (
              <p className="text-xs font-bold text-black/80">
                {hiddenWalletCount} dompet disembunyikan dari beranda (
                <span className="font-mono">{formatRupiah(hiddenWalletBalance, hideBalances)}</span>
                ) · Tetap masuk Kekayaan Bersih di Dompet &amp; Laporan.
              </p>
            )}

            <div className="flex lg:hidden items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => onChangeMonth(-1)}
                aria-label="Bulan sebelumnya (mobile)"
                className="btn-press w-9 h-9 rounded-lg bg-white hover:bg-[#FDE047] text-black border-2 border-black nb-shadow-xs flex items-center justify-center shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="h-9 inline-flex items-center justify-center text-xs sm:text-sm font-extrabold font-mono min-w-[132px] bg-white text-black border-2 border-black rounded-lg px-3">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                onClick={() => onChangeMonth(1)}
                aria-label="Bulan berikutnya (mobile)"
                className="btn-press w-9 h-9 rounded-lg bg-white hover:bg-[#FDE047] text-black border-2 border-black nb-shadow-xs flex items-center justify-center shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenReceiptScanner && (
              <button
                type="button"
                onClick={onOpenReceiptScanner}
                className="btn-press h-10 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#38BDF8] hover:bg-sky-300 text-black border-2 border-black nb-shadow-sm font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0"
              >
                <ScanLine className="w-4 h-4" />
                <span>Scan Struk</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenNewTx('transfer')}
              className="btn-press h-10 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-white hover:bg-neutral-100 text-black border-2 border-black nb-shadow-sm font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>Transfer</span>
            </button>
            {onOpenSplitBill && (
              <button
                type="button"
                onClick={onOpenSplitBill}
                className="btn-press h-10 inline-flex items-center justify-center px-3.5 rounded-xl bg-[#FDE047] hover:bg-yellow-300 text-black border-2 border-black nb-shadow-sm font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0"
              >
                <span>Patungan</span>
              </button>
            )}
            {onOpenPaydaySplitter && (
              <button
                type="button"
                onClick={onOpenPaydaySplitter}
                className="btn-press h-10 inline-flex items-center justify-center px-3.5 rounded-xl bg-white hover:bg-[#FEF9C3] text-black border-2 border-black nb-shadow-sm font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0"
              >
                <span>Bagi Gaji</span>
              </button>
            )}
          </div>
        </div>

        {/* Monthly Cashflow Metrics Strip */}
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 gap-3 pt-4 border-t-2 border-black items-stretch">
          <div className="rounded-xl bg-white text-black border-2 border-black nb-shadow-xs p-3.5 min-w-0 flex flex-col justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-700">
              <ArrowDownLeft className="w-4 h-4 text-emerald-700 shrink-0 stroke-[2.5]" />
              <span className="truncate">Pemasukan</span>
            </div>
            <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums mt-1.5 truncate">
              {formatRupiah(summary.income, hideBalances)}
            </div>
            {comparison.incomeChangePct !== null && (
              <div
                className={`text-[11px] font-bold mt-1 truncate ${
                  comparison.incomeChangePct > 0
                    ? 'text-emerald-700'
                    : comparison.incomeChangePct < 0
                    ? 'text-amber-700'
                    : 'text-neutral-600'
                }`}
              >
                {comparison.incomeChangePct > 0
                  ? `+${comparison.incomeChangePct}% vs ${comparison.prevMonthShortLabel}`
                  : comparison.incomeChangePct < 0
                  ? `${comparison.incomeChangePct}% vs ${comparison.prevMonthShortLabel}`
                  : `Sama seperti ${comparison.prevMonthShortLabel}`}
              </div>
            )}
          </div>
          <div className="rounded-xl bg-white text-black border-2 border-black nb-shadow-xs p-3.5 min-w-0 flex flex-col justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-700">
              <ArrowUpRight className="w-4 h-4 text-rose-600 shrink-0 stroke-[2.5]" />
              <span className="truncate">Pengeluaran</span>
            </div>
            <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums mt-1.5 truncate">
              {formatRupiah(summary.expense, hideBalances)}
            </div>
            {comparison.expenseChangePct !== null && (
              <div
                className={`text-[11px] font-bold mt-1 truncate ${
                  comparison.expenseChangePct < 0
                    ? 'text-emerald-700'
                    : comparison.expenseChangePct > 0
                    ? 'text-rose-600'
                    : 'text-neutral-600'
                }`}
              >
                {comparison.expenseChangePct < 0
                  ? `${Math.abs(comparison.expenseChangePct)}% lebih hemat vs ${comparison.prevMonthShortLabel}`
                  : comparison.expenseChangePct > 0
                  ? `+${comparison.expenseChangePct}% lebih tinggi vs ${comparison.prevMonthShortLabel}`
                  : `Sama seperti ${comparison.prevMonthShortLabel}`}
              </div>
            )}
          </div>
          <div className="min-[380px]:col-span-2 sm:col-span-1 rounded-xl bg-[#FDE047] text-black border-2 border-black nb-shadow-xs p-3.5 min-w-0 flex sm:flex-col items-center sm:items-stretch justify-between gap-2">
            <div className="text-xs font-bold text-black whitespace-nowrap">Selisih Bersih</div>
            <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums sm:mt-1.5 truncate">
              {summary.net >= 0 ? '+' : ''}
              {formatRupiah(summary.net, hideBalances)}
            </div>
          </div>
        </div>
      </section>

      {/* Due Recurring Transaction Schedules (1-Click Record) */}
      {dueRecurringRules.length > 0 && onRecordRecurringRule && (
        <section
          aria-label="Jadwal Transaksi Rutin Jatuh Tempo"
          className="bg-[#FEF9C3] nb-card-sm rounded-2xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[#FDE047] text-black border-2 border-black flex items-center justify-center shrink-0">
                <Repeat className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-display font-extrabold text-black truncate">
                  Jadwal Rutin Jatuh Tempo ({dueRecurringRules.length})
                </h2>
                <p className="text-[11px] font-semibold text-neutral-700 truncate">
                  Ketuk catat 1 klik untuk memasukkan ke transaksi hari ini
                </p>
              </div>
            </div>
            {onOpenRecurringRules && (
              <button
                type="button"
                onClick={onOpenRecurringRules}
                className="btn-press h-8 px-3 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-extrabold text-black shrink-0"
              >
                Kelola
              </button>
            )}
          </div>

          <div className="space-y-2">
            {dueRecurringRules.slice(0, 3).map((rule) => {
              const wal = walletMap.get(rule.walletId);
              return (
                <div
                  key={rule.id}
                  className="bg-white rounded-xl border-2 border-black px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold text-black truncate">
                      {rule.title}
                    </div>
                    <div className="text-[11px] font-semibold text-neutral-600 truncate">
                      {wal?.name || 'Dompet'} ·{' '}
                      <span
                        className={`font-mono font-extrabold ${
                          rule.type === 'income' ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {rule.type === 'income' ? '+' : '-'}
                        {formatRupiah(rule.amount, hideBalances)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRecordRecurringRule(rule)}
                    disabled={!wal}
                    className="btn-press h-8 px-3 rounded-lg border-2 border-black bg-[#34D399] hover:bg-[#10B981] nb-shadow-xs text-xs font-extrabold text-black whitespace-nowrap shrink-0 disabled:opacity-45"
                  >
                    Catat 1 Klik
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Recent Transactions (Above Cashflow) */}
      <section aria-label="Riwayat Transaksi Terbaru" className="bg-white nb-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#FDE047] text-black border-2 border-black flex items-center justify-center shrink-0">
              <ListOrdered className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-display font-extrabold text-black truncate">Transaksi Terbaru</h2>
              <p className="text-xs font-medium text-neutral-600 mt-0.5 truncate">5 transaksi terakhir · Klik untuk lihat detail</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="btn-press h-8 inline-flex items-center px-3 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-bold text-black nb-shadow-xs whitespace-nowrap shrink-0"
          >
            Lihat Semua
          </button>
        </div>

        {groupedRecent.length === 0 ? (
          <div className="py-8 text-center space-y-3">
            <p className="text-sm font-medium text-neutral-600">
              Belum ada transaksi tercatat di bulan {formatMonthLabel(selectedMonth)}. Ketuk tombol <span className="font-extrabold text-black">+</span> di kanan bawah untuk mencatat.
            </p>
            {onOpenReceiptScanner && (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenReceiptScanner}
                  className="btn-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FDE047] hover:bg-yellow-300 text-black border-2 border-black nb-shadow-xs text-sm font-extrabold"
                >
                  <ScanLine className="w-4 h-4" />
                  Scan Struk
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {groupedRecent.map((group) => (
              <div key={group.date}>
                <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-600 mb-1.5 px-1">
                  {group.label}
                </div>
                <div className="divide-y-2 divide-neutral-200 border-t-2 border-b-2 border-black">
                  {group.items.map((tx) => {
                    const cat = categoryMap.get(tx.categoryId);
                    const wallet = walletMap.get(tx.walletId);
                    const toWallet = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
                    const isIncome = tx.type === 'income';
                    const isTransfer = tx.type === 'transfer';

                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => (onViewTx ? onViewTx(tx) : onEditTx(tx))}
                        className="w-full flex items-center justify-between gap-3 py-3 px-2.5 hover:bg-[#FEF9C3]/60 transition-colors text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-9 h-9 rounded-lg border-2 border-black flex items-center justify-center text-white shrink-0"
                            style={{
                              backgroundColor: isTransfer
                                ? '#0284C7'
                                : cat?.color ?? '#64748B',
                            }}
                          >
                            <CategoryIcon
                              icon={isTransfer ? 'arrow-left-right' : cat?.icon ?? 'more-horizontal'}
                              className="w-4 h-4"
                            />
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-black truncate">
                              {tx.note || (isTransfer ? 'Transfer Antar Dompet' : cat?.name ?? 'Transaksi')}
                            </div>
                            <div className="text-xs font-medium text-neutral-600 truncate mt-0.5">
                              {resolveDisplayTime(tx.time, tx.createdAt)
                                ? `${resolveDisplayTime(tx.time, tx.createdAt)} · `
                                : ''}
                              {isTransfer
                                ? `${wallet?.name ?? '-'} → ${toWallet?.name ?? '-'}`
                                : `${cat?.name ?? 'Lainnya'} · ${wallet?.name ?? '-'}`}
                            </div>
                          </div>
                        </div>
                        <div
                          className={`text-sm sm:text-[15px] font-extrabold font-mono tabular-nums text-right shrink-0 ${
                            isIncome
                              ? 'text-emerald-700'
                              : isTransfer
                              ? 'text-sky-700'
                              : 'text-rose-600'
                          }`}
                        >
                          {isIncome ? '+' : isTransfer ? '' : '-'}
                          {formatRupiah(tx.amount, hideBalances)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white nb-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-5">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[#34D399] text-black border-2 border-black flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-display font-extrabold text-black">
                  Arus Kas {formatMonthLabel(selectedMonth)}
                </h2>
                <p className="text-xs font-medium text-neutral-600 mt-0.5">
                  {comparison.expenseChangePct !== null
                    ? comparison.expenseChangePct < 0
                      ? `Pengeluaran ${Math.abs(comparison.expenseChangePct)}% lebih hemat dari ${comparison.prevMonthShortLabel}`
                      : comparison.expenseChangePct > 0
                      ? `Pengeluaran naik ${comparison.expenseChangePct}% dibanding ${comparison.prevMonthShortLabel}`
                      : `Pengeluaran stabil seperti ${comparison.prevMonthShortLabel}`
                    : 'Perbandingan pemasukan dan pengeluaran per periode tanggal'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold text-black">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#10B981] border border-black" aria-hidden="true" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#FB7185] border border-black" aria-hidden="true" />
                Pengeluaran
              </span>
            </div>
          </div>
          <CashflowBarChart data={dailyCashflow} hideBalances={hideBalances} />
        </section>

        <section className="lg:col-span-5 bg-white nb-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[#FB7185] text-black border-2 border-black flex items-center justify-center shrink-0">
                <PieChart className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-display font-extrabold text-black">Pengeluaran per Kategori</h2>
                <p className="text-xs font-medium text-neutral-600 mt-0.5">Distribusi belanja bulan ini</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="btn-press h-8 inline-flex items-center px-3 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-bold text-black nb-shadow-xs whitespace-nowrap shrink-0"
            >
              Detail
            </button>
          </div>
          <CategoryDonutChart
            items={expenseBreakdown}
            totalAmount={summary.expense}
            hideBalances={hideBalances}
          />
        </section>
      </div>

      {/* Bottom Row: Budget & Bill Snapshot (auto-compacts when empty) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {isBudgetEmpty ? (
          <section className="lg:col-span-6 bg-white nb-card-sm rounded-2xl px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[#C4B5FD] text-black border-2 border-black flex items-center justify-center shrink-0">
                <WalletCards className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-display font-extrabold text-black truncate">Pantau Anggaran</h2>
                <p className="text-xs font-medium text-neutral-600 truncate">Belum ada batas anggaran bulan ini</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="btn-press h-8 inline-flex items-center gap-1 px-3 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-bold text-black nb-shadow-xs whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Atur</span>
            </button>
          </section>
        ) : (
          <section className="lg:col-span-6 bg-white nb-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[#C4B5FD] text-black border-2 border-black flex items-center justify-center shrink-0">
                  <WalletCards className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-base font-display font-extrabold text-black">Pantau Anggaran</h2>
                  <p className="text-xs font-medium text-neutral-600 mt-0.5">Batas belanja kategori bulan ini</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('budgets')}
                className="btn-press h-8 inline-flex items-center px-3 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-bold text-black nb-shadow-xs whitespace-nowrap shrink-0"
              >
                Atur
              </button>
            </div>

            <div className="space-y-4">
              {budgetStatuses.slice(0, 4).map((b) => {
                const barWidth = Math.min(100, b.percentage);
                const barColor =
                  b.status === 'exceeded'
                    ? 'bg-[#FB7185]'
                    : b.status === 'warning'
                    ? 'bg-[#FDE047]'
                    : 'bg-[#34D399]';
                const statusLabel =
                  b.status === 'exceeded'
                    ? 'Melebihi Batas'
                    : b.status === 'warning'
                    ? 'Hampir Habis'
                    : 'Aman';

                return (
                  <div key={b.budget.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-black truncate">{b.categoryName}</span>
                      <span
                        className={`font-extrabold shrink-0 ${
                          b.status === 'exceeded'
                            ? 'text-rose-600'
                            : b.status === 'warning'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {statusLabel} ({b.percentage}%)
                      </span>
                    </div>
                    <div className="h-3 rounded-md border-2 border-black bg-neutral-100 overflow-hidden">
                      <div
                        className={`h-full border-r-2 border-black transition-[width] duration-300 ease-out ${barColor}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs font-semibold text-neutral-700 font-mono tabular-nums">
                      <span>Terpakai {formatRupiah(b.spent, hideBalances)}</span>
                      <span>Batas {formatRupiah(b.budget.limit, hideBalances)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {isBillsEmpty ? (
          <section className="lg:col-span-6 bg-white nb-card-sm rounded-2xl px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[#FDE047] text-black border-2 border-black flex items-center justify-center shrink-0">
                <CalendarClock className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-display font-extrabold text-black truncate">Tagihan &amp; Utang</h2>
                <p className="text-xs font-medium text-neutral-600 truncate">Belum ada tagihan rutin atau utang</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('bills')}
              className="btn-press h-8 inline-flex items-center gap-1 px-3 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-bold text-black nb-shadow-xs whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah</span>
            </button>
          </section>
        ) : (
          <section className="lg:col-span-6 bg-white nb-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[#FDE047] text-black border-2 border-black flex items-center justify-center shrink-0">
                  <CalendarClock className="w-4 h-4" />
                </span>
                <h2 className="text-base font-display font-extrabold text-black truncate">Tagihan &amp; Utang</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('bills')}
                className="btn-press h-8 inline-flex items-center px-3 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-bold text-black nb-shadow-xs whitespace-nowrap shrink-0"
              >
                Lihat Tagihan
              </button>
            </div>

            {totalUrgentDue > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('bills')}
                className="btn-press w-full flex items-center justify-between gap-2 rounded-xl nb-card-sm bg-[#FDE047] px-3 py-2.5 text-left text-xs text-black hover:bg-yellow-300 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 font-extrabold min-w-0">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-black" />
                  <span className="truncate">
                    {totalUrgentDue} tagihan / utang jatuh tempo atau mendekati tenggat
                  </span>
                </span>
                <span className="font-extrabold shrink-0 underline">Cek</span>
              </button>
            )}

            {bills.length > 0 && (
              unpaidBills.length > 0 ? (
                <div className="divide-y-2 divide-neutral-200 border-t-2 border-black">
                  {unpaidBills.slice(0, 3).map((bill) => {
                    const billCat = categoryMap.get(bill.categoryId);
                    const dueInfo = getBillDueStatus(bill, selectedMonth);
                    const isUrgent =
                      dueInfo.status === 'overdue' || dueInfo.status === 'today' || dueInfo.status === 'soon';
                    return (
                      <div key={bill.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-8 h-8 rounded-lg border-2 border-black flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: billCat?.color ?? '#7C3AED' }}
                          >
                            <CategoryIcon icon={billCat?.icon ?? 'zap'} className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-black truncate">
                                {bill.name}
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-neutral-600 font-mono tabular-nums mt-0.5 truncate">
                              Tgl {bill.dueDay} · {formatRupiah(bill.amount, hideBalances)}
                              {isUrgent && (
                                <span
                                  className={`ml-1.5 font-sans font-extrabold ${
                                    dueInfo.status === 'overdue'
                                      ? 'text-rose-600'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  ({dueInfo.label})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setConfirmPayBill(bill)}
                          className="btn-press px-3 py-1.5 rounded-lg bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-xs font-extrabold whitespace-nowrap shrink-0"
                        >
                          Catat Bayar
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-emerald-700 font-bold">
                  Semua tagihan rutin bulan ini sudah terbayar.
                </p>
              )
            )}
          </section>
        )}

        {/* Dedicated Target Tabungan Card (separated from Tagihan) */}
        {isGoalsEmpty ? (
          <section className="lg:col-span-12 bg-white nb-card-sm rounded-2xl px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[#34D399] text-black border-2 border-black flex items-center justify-center shrink-0">
                <Target className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-display font-extrabold text-black truncate">Target Tabungan</h2>
                <p className="text-xs font-medium text-neutral-600 truncate">Belum ada target tabungan aktif</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="btn-press h-8 inline-flex items-center gap-1 px-3 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-bold text-black nb-shadow-xs whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Buat Target</span>
            </button>
          </section>
        ) : (
          <section className="lg:col-span-12 bg-white nb-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[#34D399] text-black border-2 border-black flex items-center justify-center shrink-0">
                  <Target className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-base font-display font-extrabold text-black truncate">Target Tabungan</h2>
                  <p className="text-xs font-medium text-neutral-600 mt-0.5">Progres dana impian Anda</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('goals')}
                className="btn-press h-8 inline-flex items-center px-3 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-bold text-black nb-shadow-xs whitespace-nowrap shrink-0"
              >
                Lihat Target
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {goals.slice(0, 4).map((goal) => {
                const pct = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
                return (
                  <div
                    key={goal.id}
                    className="rounded-xl border-2 border-black bg-neutral-50 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-bold text-black min-w-0">
                        <span
                          className="w-7 h-7 rounded-lg border-2 border-black flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: goal.color }}
                        >
                          <CategoryIcon icon={goal.icon} className="w-3.5 h-3.5" />
                        </span>
                        <span className="truncate">{goal.name}</span>
                      </span>
                      <span className="font-extrabold font-mono text-emerald-700 tabular-nums shrink-0">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-3 rounded-md border-2 border-black bg-white overflow-hidden">
                      <div
                        className="h-full bg-[#34D399] border-r-2 border-black transition-[width] duration-300 ease-out"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs font-semibold text-neutral-700 font-mono tabular-nums">
                      <span>{formatRupiah(goal.currentAmount, hideBalances)}</span>
                      <span>Target {formatRupiah(goal.targetAmount, hideBalances)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Quick Wallet Balances Popup */}
      {walletPopupOpen && (
        <ModalPortal onClose={() => setWalletPopupOpen(false)}>
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setWalletPopupOpen(false);
            }}
            className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-wallet-title"
          >
            <div className="animate-modal-panel w-full max-w-md bg-white rounded-2xl nb-card overflow-hidden">
              <div className="px-5 py-4 border-b-2 border-black bg-[#38BDF8] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-white border-2 border-black flex items-center justify-center text-black shrink-0">
                    <WalletIcon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 id="quick-wallet-title" className="text-sm font-display font-extrabold text-black truncate">
                      Saldo per Dompet
                    </h2>
                    <p className="text-xs font-bold text-black/80 font-mono tabular-nums truncate">
                      Total: {formatRupiah(totalBalance, hideBalances)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setWalletPopupOpen(false)}
                  aria-label="Tutup rincian dompet"
                  className="btn-press w-8 h-8 rounded-lg bg-white border-2 border-black flex items-center justify-center text-black hover:bg-[#FDE047]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 max-h-[60vh] overflow-y-auto">
                {wallets.length === 0 ? (
                  <div className="py-6 text-center space-y-3">
                    <p className="text-xs font-semibold text-neutral-600">
                      Belum ada dompet atau rekening ditambahkan.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y-2 divide-neutral-200 border-t-2 border-b-2 border-black">
                    {wallets.map((w) => {
                      const masked = !hideBalances && w.accountNumber ? maskAccountNumber(w.accountNumber) : '';
                      const isHidden = hiddenWalletSet.has(w.id);
                      return (
                        <div key={w.id} className="py-3 px-1 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-9 h-9 rounded-lg border-2 border-black flex items-center justify-center text-white shrink-0"
                              style={{ backgroundColor: w.color }}
                            >
                              <CategoryIcon icon={w.icon} className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-black truncate">{w.name}</div>
                              <div className="text-xs font-medium text-neutral-600 truncate">
                                {w.type === 'bank'
                                  ? 'Bank'
                                  : w.type === 'ewallet'
                                  ? 'E-Wallet'
                                  : w.type === 'savings'
                                  ? 'Tabungan'
                                  : 'Tunai'}
                                {masked ? ` · ${masked}` : ''}
                                {isHidden ? ' · Disembunyikan dari beranda' : ''}
                              </div>
                            </div>
                          </div>
                          <div className="text-sm font-extrabold font-mono tabular-nums text-black shrink-0">
                            {formatRupiah(w.balance, hideBalances)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 border-t-2 border-black bg-neutral-50 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWalletPopupOpen(false)}
                  className="btn-press px-3.5 py-2 rounded-lg border-2 border-black bg-white hover:bg-neutral-100 text-xs font-bold text-black"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWalletPopupOpen(false);
                    onNavigate('wallets');
                  }}
                  className="btn-press px-4 py-2 rounded-lg border-2 border-black bg-[#34D399] hover:bg-[#10B981] text-black nb-shadow-xs text-xs font-extrabold"
                >
                  Kelola Dompet
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      <ConfirmDialog
        isOpen={confirmPayBill !== null}
        variant="primary"
        title="Catat Pembayaran Tagihan?"
        description={
          confirmPayBill
            ? `Bayar tagihan "${confirmPayBill.name}" sebesar ${formatRupiah(
                confirmPayBill.amount,
                hideBalances
              )} dari dompet ${walletMap.get(confirmPayBill.walletId)?.name ?? '-'}? Transaksi pengeluaran akan dicatat otomatis.`
            : ''
        }
        confirmLabel="Ya, Catat Bayar"
        onCancel={() => setConfirmPayBill(null)}
        onConfirm={() => {
          if (confirmPayBill) {
            onPayBill(confirmPayBill.id);
            setConfirmPayBill(null);
          }
        }}
      />
    </div>
  );
}
