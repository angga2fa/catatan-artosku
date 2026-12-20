import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Copy,
  Pencil,
  PieChart,
  Plus,
  Repeat,
  Tags,
  Target,
  Trash2,
  WalletCards,
  X,
} from 'lucide-react';
import { DEFAULT_CATEGORIES } from '../data/seed';
import { Budget, Category, IconKey, SavingsGoal, Transaction, Wallet } from '../types/finance';
import {
  formatDateId,
  formatMonthLabel,
  formatRupiah,
  parseThousandDigits,
  shiftMonthKey,
} from '../utils/finance';
import { computeBudgetStatusesWithRollover } from '../utils/proFeatures';
import { CategoryIcon, suggestIconForCategoryName } from './CategoryIcon';
import { CATEGORY_COLOR_OPTIONS } from './CategoryModal';
import { ConfirmDialog } from './ConfirmDialog';
import { CurrencyInput } from './CurrencyInput';
import { IconPicker } from './IconPicker';
import { ModalPortal } from './ModalPortal';

export type BudgetGoalSection = 'all' | 'budgets' | 'goals';

interface BudgetsGoalsViewProps {
  budgets: Budget[];
  goals: SavingsGoal[];
  categories: Category[];
  transactions: Transaction[];
  wallets: Wallet[];
  selectedMonth: string;
  hideBalances: boolean;
  activeSection?: BudgetGoalSection;
  onSectionChange?: (section: BudgetGoalSection) => void;
  rolloverCategoryIds?: string[];
  onToggleRolloverCategory?: (categoryId: string, enabled: boolean) => void;
  onOpenPaydaySplitter?: () => void;
  onUpsertBudget: (categoryId: string, monthKey: string, limit: number) => void;
  onCopyPreviousMonth?: (items: Array<{ categoryId: string; limit: number }>) => void;
  onDeleteBudget: (id: string) => void;
  onAddCategory?: (input: Omit<Category, 'id'>) => Category;
  onManageCategories?: () => void;
  onAddGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  onUpdateGoal: (id: string, patch: Partial<Omit<SavingsGoal, 'id'>>) => void;
  onDepositGoal: (goalId: string, amount: number, walletId: string) => void;
  onWithdrawGoal?: (goalId: string, amount: number, walletId: string) => void;
  onDeleteGoal: (id: string) => void;
}

export function BudgetsGoalsView({
  budgets,
  goals,
  categories,
  transactions,
  wallets,
  selectedMonth,
  hideBalances,
  activeSection,
  onSectionChange,
  rolloverCategoryIds = [],
  onToggleRolloverCategory,
  onOpenPaydaySplitter,
  onUpsertBudget,
  onCopyPreviousMonth,
  onDeleteBudget,
  onAddCategory,
  onManageCategories,
  onAddGoal,
  onUpdateGoal,
  onDepositGoal,
  onWithdrawGoal,
  onDeleteGoal,
}: BudgetsGoalsViewProps) {
  const [localSection, setLocalSection] = useState<BudgetGoalSection>('all');
  const section = activeSection ?? localSection;
  const handleSelectSection = (next: BudgetGoalSection) => {
    setLocalSection(next);
    onSectionChange?.(next);
  };
  const showBudgets = section === 'all' || section === 'budgets';
  const showGoals = section === 'all' || section === 'goals';
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetCategoryId, setBudgetCategoryId] = useState('');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [budgetRolloverDraft, setBudgetRolloverDraft] = useState(false);
  const [customCatOpen, setCustomCatOpen] = useState(false);
  const [customCatName, setCustomCatName] = useState('');
  const [customCatIcon, setCustomCatIcon] = useState<IconKey>('shopping-bag');
  const [customCatIconManual, setCustomCatIconManual] = useState(false);
  const [customCatColor, setCustomCatColor] = useState<string>(CATEGORY_COLOR_OPTIONS[0]);
  const [customCatError, setCustomCatError] = useState('');

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('0');
  const [goalDeadline, setGoalDeadline] = useState('2027-06-01');
  const [goalIcon, setGoalIcon] = useState<IconKey>('piggy-bank');
  const [goalIconManual, setGoalIconManual] = useState(false);
  const [goalColor, setGoalColor] = useState('#059669');

  const [depositGoal, setDepositGoal] = useState<SavingsGoal | null>(null);
  const [depositAmount, setDepositAmount] = useState('500000');
  const [depositWalletId, setDepositWalletId] = useState(wallets[0]?.id || '');

  const [withdrawGoal, setWithdrawGoal] = useState<SavingsGoal | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawWalletId, setWithdrawWalletId] = useState(wallets[0]?.id || '');

  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'budget' | 'goal';
    id: string;
    name: string;
  } | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'budget'; categoryId: string; categoryName: string; limit: number }
    | {
        kind: 'goal';
        editId?: string;
        name: string;
        targetAmount: number;
        currentAmount: number;
        deadline: string;
        icon: IconKey;
        color: string;
      }
    | {
        kind: 'deposit';
        goalId: string;
        goalName: string;
        amount: number;
        walletId: string;
        walletName: string;
      }
    | {
        kind: 'withdraw';
        goalId: string;
        goalName: string;
        amount: number;
        walletId: string;
        walletName: string;
      }
    | null
  >(null);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );
  const missingPresetExpenseCategories = useMemo(() => {
    const existingIds = new Set(expenseCategories.map((c) => c.id));
    const existingNames = new Set(expenseCategories.map((c) => c.name.trim().toLowerCase()));
    return DEFAULT_CATEGORIES.filter(
      (c) =>
        c.type === 'expense' &&
        !existingIds.has(c.id) &&
        !existingNames.has(c.name.trim().toLowerCase())
    );
  }, [expenseCategories]);
  const rolloverSet = useMemo(() => new Set(rolloverCategoryIds), [rolloverCategoryIds]);
  const statuses = computeBudgetStatusesWithRollover(
    budgets,
    transactions,
    categories,
    selectedMonth,
    rolloverCategoryIds
  );
  const prevMonthKey = shiftMonthKey(selectedMonth, -1);
  const copyablePrevBudgets = useMemo(() => {
    const existingCats = new Set(
      budgets.filter((b) => b.monthKey === selectedMonth).map((b) => b.categoryId)
    );
    return budgets
      .filter((b) => b.monthKey === prevMonthKey && !existingCats.has(b.categoryId))
      .map((b) => ({ categoryId: b.categoryId, limit: b.limit }));
  }, [budgets, selectedMonth, prevMonthKey]);

  const totalBudgetLimit = statuses.reduce((s, b) => s + b.budget.limit, 0);
  const totalBudgetSpent = statuses.reduce((s, b) => s + b.spent, 0);

  const totalGoalsCurrent = goals.reduce((s, g) => s + g.currentAmount, 0);
  const totalGoalsTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
  const completedGoalsCount = goals.filter((g) => g.currentAmount >= g.targetAmount).length;

  const selectedDepositWallet = wallets.find((w) => w.id === depositWalletId);
  const parsedDepositAmount = parseThousandDigits(depositAmount);
  const showDepositOverdraftWarning =
    Boolean(depositGoal) &&
    selectedDepositWallet !== undefined &&
    parsedDepositAmount > 0 &&
    parsedDepositAmount > selectedDepositWallet.balance;

  const openBudgetModal = (catId?: string, existingBaseLimit?: number) => {
    const resolvedCatId = catId || expenseCategories[0]?.id || '';
    setBudgetCategoryId(resolvedCatId);
    setBudgetLimit(existingBaseLimit ? String(existingBaseLimit) : '1000000');
    setBudgetRolloverDraft(rolloverSet.has(resolvedCatId));
    setCustomCatOpen(false);
    setCustomCatName('');
    setCustomCatIcon('shopping-bag');
    setCustomCatIconManual(false);
    setCustomCatColor(CATEGORY_COLOR_OPTIONS[0]);
    setCustomCatError('');
    setBudgetModalOpen(true);
  };

  const handleCreateCustomCategoryForBudget = () => {
    if (!onAddCategory) return;
    const trimmed = customCatName.trim();
    if (!trimmed) {
      setCustomCatError('Nama kategori wajib diisi.');
      return;
    }
    const duplicate = expenseCategories.find(
      (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setBudgetCategoryId(duplicate.id);
      setCustomCatOpen(false);
      setCustomCatName('');
      setCustomCatError('');
      return;
    }
    const created = onAddCategory({
      name: trimmed.slice(0, 60),
      type: 'expense',
      icon: customCatIcon,
      color: customCatColor,
    });
    setBudgetCategoryId(created.id);
    setCustomCatOpen(false);
    setCustomCatName('');
    setCustomCatError('');
  };

  const openCreateGoalModal = () => {
    setEditingGoal(null);
    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('0');
    setGoalDeadline('2027-06-01');
    setGoalIcon('piggy-bank');
    setGoalIconManual(false);
    setGoalColor('#059669');
    setGoalModalOpen(true);
  };

  const openEditGoalModal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setGoalName(goal.name);
    setGoalTarget(String(goal.targetAmount));
    setGoalCurrent(String(goal.currentAmount));
    setGoalDeadline(goal.deadline);
    setGoalIcon(goal.icon);
    setGoalIconManual(true);
    setGoalColor(goal.color);
    setGoalModalOpen(true);
  };

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseThousandDigits(budgetLimit);
    if (!budgetCategoryId || !num || num <= 0) return;
    const catName = categories.find((c) => c.id === budgetCategoryId)?.name || 'Kategori';
    setConfirmAction({
      kind: 'budget',
      categoryId: budgetCategoryId,
      categoryName: catName,
      limit: num,
    });
  };

  const handleSaveGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseThousandDigits(goalTarget);
    const current = parseThousandDigits(goalCurrent);
    if (!goalName.trim() || !target || target <= 0) return;
    setConfirmAction({
      kind: 'goal',
      editId: editingGoal?.id,
      name: goalName.trim(),
      targetAmount: target,
      currentAmount: current,
      deadline: goalDeadline,
      icon: goalIcon,
      color: goalColor,
    });
  };

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositGoal) return;
    const amt = parseThousandDigits(depositAmount);
    if (!amt || amt <= 0 || !depositWalletId) return;
    const walletName = wallets.find((w) => w.id === depositWalletId)?.name || 'Dompet';
    setConfirmAction({
      kind: 'deposit',
      goalId: depositGoal.id,
      goalName: depositGoal.name,
      amount: amt,
      walletId: depositWalletId,
      walletName,
    });
  };

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!withdrawGoal || !onWithdrawGoal) return;
    const amt = Math.min(withdrawGoal.currentAmount, parseThousandDigits(withdrawAmount));
    if (!amt || amt <= 0 || !withdrawWalletId) return;
    const walletName = wallets.find((w) => w.id === withdrawWalletId)?.name || 'Dompet';
    setConfirmAction({
      kind: 'withdraw',
      goalId: withdrawGoal.id,
      goalName: withdrawGoal.name,
      amount: amt,
      walletId: withdrawWalletId,
      walletName,
    });
  };

  const executeConfirmedAction = () => {
    if (!confirmAction) return;
    if (confirmAction.kind === 'budget') {
      onUpsertBudget(confirmAction.categoryId, selectedMonth, confirmAction.limit);
      if (onToggleRolloverCategory && budgetRolloverDraft !== rolloverSet.has(confirmAction.categoryId)) {
        onToggleRolloverCategory(confirmAction.categoryId, budgetRolloverDraft);
      }
      setBudgetModalOpen(false);
    } else if (confirmAction.kind === 'goal') {
      if (confirmAction.editId) {
        onUpdateGoal(confirmAction.editId, {
          name: confirmAction.name,
          targetAmount: confirmAction.targetAmount,
          currentAmount: confirmAction.currentAmount,
          deadline: confirmAction.deadline,
          color: confirmAction.color,
          icon: confirmAction.icon,
        });
      } else {
        onAddGoal({
          name: confirmAction.name,
          targetAmount: confirmAction.targetAmount,
          currentAmount: confirmAction.currentAmount,
          deadline: confirmAction.deadline,
          color: confirmAction.color,
          icon: confirmAction.icon,
        });
      }
      setEditingGoal(null);
      setGoalName('');
      setGoalTarget('');
      setGoalCurrent('0');
      setGoalIcon('piggy-bank');
      setGoalIconManual(false);
      setGoalColor('#059669');
      setGoalModalOpen(false);
    } else if (confirmAction.kind === 'deposit') {
      onDepositGoal(confirmAction.goalId, confirmAction.amount, confirmAction.walletId);
      setDepositGoal(null);
    } else if (confirmAction.kind === 'withdraw') {
      onWithdrawGoal?.(confirmAction.goalId, confirmAction.amount, confirmAction.walletId);
      setWithdrawGoal(null);
    }
    setConfirmAction(null);
  };

  return (
    <div className="space-y-8">
      {/* Pemisah Anggaran & Target Tabungan */}
      <div
        role="tablist"
        aria-label="Bagian Anggaran dan Target Tabungan"
        className="inline-flex flex-wrap items-center gap-1.5 bg-neutral-100 border-2 border-black rounded-xl p-1"
      >
        {(
          [
            { id: 'all', label: 'Semua' },
            { id: 'budgets', label: `Anggaran (${statuses.length})` },
            { id: 'goals', label: `Target Tabungan (${goals.length})` },
          ] as const
        ).map((tab) => {
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectSection(tab.id)}
              className={`btn-press px-3 py-1.5 rounded-lg text-xs font-extrabold border-2 transition-colors ${
                active
                  ? 'bg-[#FDE047] text-black border-black nb-shadow-xs'
                  : 'bg-transparent border-transparent text-neutral-700 hover:bg-white hover:text-black'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Anggaran Bulanan */}
      {showBudgets && (
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
          <div className="flex items-center gap-3.5">
            <span className="w-10 h-10 rounded-xl bg-[#C4B5FD] text-black border-2 border-black nb-shadow-xs flex items-center justify-center shrink-0">
              <WalletCards className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl font-display font-extrabold text-black">
                Anggaran {formatMonthLabel(selectedMonth)}
              </h1>
              <p className="text-sm font-medium text-neutral-600 tabular-nums mt-0.5">
                Total terpakai{' '}
                <span className="font-mono font-extrabold text-black">
                  {formatRupiah(totalBudgetSpent, hideBalances)}
                </span>{' '}
                dari batas{' '}
                <span className="font-mono font-extrabold text-black">
                  {formatRupiah(totalBudgetLimit, hideBalances)}
                </span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {onOpenPaydaySplitter && (
              <button
                type="button"
                onClick={onOpenPaydaySplitter}
                className="btn-press h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-[#38BDF8] hover:bg-sky-300 text-black border-2 border-black nb-shadow-xs text-xs sm:text-sm font-extrabold whitespace-nowrap"
              >
                <PieChart className="w-4 h-4" />
                <span>Bagi Gaji 50/30/20</span>
              </button>
            )}
            {onCopyPreviousMonth && copyablePrevBudgets.length > 0 && (
              <button
                type="button"
                onClick={() => onCopyPreviousMonth(copyablePrevBudgets)}
                className="btn-press h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-[#FDE047] hover:bg-yellow-300 text-black border-2 border-black nb-shadow-xs text-xs sm:text-sm font-extrabold whitespace-nowrap"
              >
                <Copy className="w-4 h-4" />
                <span>Salin {formatMonthLabel(prevMonthKey, true)} ({copyablePrevBudgets.length})</span>
              </button>
            )}
            {onManageCategories && (
              <button
                type="button"
                onClick={onManageCategories}
                className="btn-press h-10 inline-flex items-center gap-2 px-3.5 rounded-xl bg-white hover:bg-[#FDE047] text-black border-2 border-black nb-shadow-xs text-xs sm:text-sm font-extrabold whitespace-nowrap"
              >
                <Tags className="w-4 h-4" />
                <span>Kelola Kategori</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openBudgetModal()}
              className="btn-press h-10 inline-flex items-center gap-2 px-4 rounded-xl bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-sm font-extrabold whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Atur Anggaran</span>
            </button>
          </div>
        </div>

        {statuses.length === 0 ? (
          <div className="bg-white nb-card rounded-2xl p-8 sm:p-10 text-center space-y-3.5">
            <p className="text-sm font-bold text-neutral-700">
              Belum ada batas anggaran untuk bulan {formatMonthLabel(selectedMonth)}.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {onCopyPreviousMonth && copyablePrevBudgets.length > 0 && (
                <button
                  type="button"
                  onClick={() => onCopyPreviousMonth(copyablePrevBudgets)}
                  className="btn-press inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FDE047] hover:bg-yellow-300 text-black border-2 border-black nb-shadow-xs text-sm font-extrabold"
                >
                  <Copy className="w-4 h-4" />
                  <span>Salin Anggaran {formatMonthLabel(prevMonthKey, true)} ({copyablePrevBudgets.length})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openBudgetModal()}
                className="btn-press px-4 py-2.5 rounded-xl bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-sm font-extrabold"
              >
                Buat Anggaran Pertama
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-stretch">
            {statuses.map((b) => {
              const barColor =
                b.status === 'exceeded'
                  ? 'bg-[#FB7185]'
                  : b.status === 'warning'
                  ? 'bg-[#FDE047]'
                  : 'bg-[#34D399]';
              const statusText =
                b.status === 'exceeded'
                  ? 'Melebihi Batas'
                  : b.status === 'warning'
                  ? 'Hampir Habis'
                  : 'Aman';

              return (
                <div
                  key={b.budget.id}
                  className="interactive-card bg-white nb-card rounded-2xl p-5 sm:p-6 h-full flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-lg border-2 border-black flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: b.categoryColor }}
                      >
                        <CategoryIcon icon={b.categoryIcon} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-sm font-display font-extrabold text-black truncate">{b.categoryName}</h2>
                        <div
                          className={`text-xs font-extrabold mt-0.5 tabular-nums ${
                            b.status === 'exceeded'
                              ? 'text-rose-600'
                              : b.status === 'warning'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {statusText} · {b.percentage}% terpakai
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onToggleRolloverCategory && (
                        <button
                          type="button"
                          onClick={() =>
                            onToggleRolloverCategory(b.budget.categoryId, !b.rolloverEnabled)
                          }
                          aria-pressed={b.rolloverEnabled}
                          title="Teruskan sisa/lebih anggaran bulan lalu ke bulan ini"
                          className={`btn-press px-2 py-1.5 rounded-lg border-2 border-black text-xs font-extrabold inline-flex items-center gap-1 ${
                            b.rolloverEnabled
                              ? 'bg-[#C4B5FD] text-black'
                              : 'bg-white hover:bg-neutral-100 text-neutral-700'
                          }`}
                        >
                          <Repeat className="w-3 h-3" />
                          <span>Rollover</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openBudgetModal(b.budget.categoryId, b.baseLimit)}
                        className="btn-press px-2.5 py-1.5 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-bold text-black"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            kind: 'budget',
                            id: b.budget.id,
                            name: b.categoryName,
                          })
                        }
                        aria-label={`Hapus anggaran ${b.categoryName}`}
                        className="btn-press w-8 h-8 rounded-lg border-2 border-transparent hover:border-black hover:bg-[#FB7185] hover:text-black flex items-center justify-center text-neutral-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="h-3 rounded-md border-2 border-black bg-neutral-100 overflow-hidden">
                      <div
                        className={`h-full border-r-2 border-black transition-[width] duration-300 ease-out ${barColor}`}
                        style={{ width: `${Math.min(100, b.percentage)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px] font-semibold text-neutral-700 font-mono tabular-nums pt-0.5">
                      <span>Terpakai: {formatRupiah(b.spent, hideBalances)}</span>
                      <span className="font-extrabold text-black">
                        {b.remaining >= 0
                          ? `Sisa ${formatRupiah(b.remaining, hideBalances)}`
                          : `Lebih ${formatRupiah(Math.abs(b.remaining), hideBalances)}`}
                      </span>
                    </div>

                    {b.rolloverEnabled && (
                      <div className="text-[11px] font-semibold text-neutral-600 font-mono tabular-nums pt-1 border-t border-neutral-200">
                        Batas dasar {formatRupiah(b.baseLimit, hideBalances)} · Rollover{' '}
                        <span
                          className={
                            b.rolloverCarryover >= 0 ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'
                          }
                        >
                          {b.rolloverCarryover >= 0 ? '+' : '-'}
                          {formatRupiah(Math.abs(b.rolloverCarryover), hideBalances)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Target Tabungan */}
      {showGoals && (
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
          <div className="flex items-center gap-3.5">
            <span className="w-10 h-10 rounded-xl bg-[#FDE047] text-black border-2 border-black nb-shadow-xs flex items-center justify-center shrink-0">
              <Target className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-xl font-display font-extrabold text-black">Target Tabungan</h2>
              <p className="text-sm font-medium text-neutral-600 mt-0.5">
                Sisihkan dana secara berkala untuk rencana keuangan Anda
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openCreateGoalModal}
            className="btn-press h-10 inline-flex items-center gap-2 px-4 rounded-xl border-2 border-black bg-[#FDE047] hover:bg-yellow-300 text-black nb-shadow-xs text-sm font-extrabold whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Tambah Target</span>
          </button>
        </div>

        {goals.length > 0 && (
          <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-3">
            <div className="bg-white nb-card-sm rounded-xl p-3.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600">
                Total Terkumpul
              </div>
              <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-emerald-700 mt-0.5 truncate">
                {formatRupiah(totalGoalsCurrent, hideBalances)}
              </div>
            </div>
            <div className="bg-white nb-card-sm rounded-xl p-3.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600">
                Total Target
              </div>
              <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-black mt-0.5 truncate">
                {formatRupiah(totalGoalsTarget, hideBalances)}
              </div>
            </div>
            <div className="bg-[#FDE047] nb-card-sm rounded-xl p-3.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-black">
                Target Tercapai
              </div>
              <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-black mt-0.5">
                {completedGoalsCount} / {goals.length} target
              </div>
            </div>
          </div>
        )}

        {goals.length === 0 ? (
          <div className="bg-white nb-card rounded-2xl p-8 sm:p-10 text-center space-y-3.5">
            <p className="text-sm font-bold text-neutral-700">
              Belum ada target tabungan yang dibuat.
            </p>
            <button
              type="button"
              onClick={openCreateGoalModal}
              className="btn-press h-10 px-4 rounded-xl bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-sm font-extrabold"
            >
              Buat Target Pertama
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
            {goals.map((goal) => {
              const pct = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
              const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
              const isCompleted = remaining === 0;

              return (
                <div
                  key={goal.id}
                  className={`interactive-card bg-white nb-card rounded-2xl p-5 sm:p-6 h-full flex flex-col justify-between gap-4 ${
                    isCompleted ? 'bg-[#ECFDF5]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-lg border-2 border-black flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: goal.color }}
                      >
                        <CategoryIcon icon={goal.icon} className="w-4.5 h-4.5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base font-display font-extrabold text-black truncate">{goal.name}</h3>
                        <p className="text-xs font-semibold text-neutral-600 mt-0.5">
                          Target {formatDateId(goal.deadline)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditGoalModal(goal)}
                        aria-label={`Ubah target ${goal.name}`}
                        title="Ubah target"
                        className="btn-press w-8 h-8 rounded-lg border-2 border-transparent hover:border-black hover:bg-[#FDE047] hover:text-black flex items-center justify-center text-neutral-600"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            kind: 'goal',
                            id: goal.id,
                            name: goal.name,
                          })
                        }
                        aria-label={`Hapus target ${goal.name}`}
                        className="btn-press w-8 h-8 rounded-lg border-2 border-transparent hover:border-black hover:bg-[#FB7185] hover:text-black flex items-center justify-center text-neutral-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2 tabular-nums">
                      <span className="font-extrabold font-mono text-black text-sm sm:text-base">
                        {formatRupiah(goal.currentAmount, hideBalances)}
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold font-mono text-emerald-700 inline-flex items-center gap-1">
                        {isCompleted && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {pct}%
                      </span>
                    </div>
                    <div className="h-3 rounded-md border-2 border-black bg-neutral-100 overflow-hidden">
                      <div
                        className="h-full border-r-2 border-black transition-[width] duration-300 ease-out"
                        style={{ width: `${pct}%`, backgroundColor: goal.color }}
                      />
                    </div>
                    <div className="text-xs font-semibold text-neutral-700 font-mono tabular-nums leading-relaxed">
                      {isCompleted
                        ? 'Target tercapai!'
                        : `Kurang ${formatRupiah(remaining, hideBalances)} dari ${formatRupiah(
                            goal.targetAmount,
                            hideBalances
                          )}`}
                    </div>
                  </div>

                  {isCompleted ? (
                    <div className="flex items-center gap-2">
                      {onWithdrawGoal && goal.currentAmount > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setWithdrawGoal(goal);
                            setWithdrawWalletId(wallets[0]?.id || '');
                            setWithdrawAmount(String(goal.currentAmount));
                          }}
                          className="btn-press flex-1 h-10 rounded-xl bg-[#38BDF8] hover:bg-sky-300 text-black border-2 border-black nb-shadow-xs text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                        >
                          <ArrowDownToLine className="w-3.5 h-3.5" />
                          <span>Cairkan ke Dompet</span>
                        </button>
                      ) : (
                        <div className="flex-1 h-10 rounded-xl bg-[#34D399]/30 border-2 border-black text-xs font-extrabold text-black flex items-center justify-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          <span>Tercapai</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDepositGoal(goal);
                          setDepositWalletId(wallets[0]?.id || '');
                          setDepositAmount('500000');
                        }}
                        className="btn-press flex-1 h-10 rounded-xl bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-xs font-extrabold"
                      >
                        + Setor Tabungan
                      </button>
                      {onWithdrawGoal && goal.currentAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setWithdrawGoal(goal);
                            setWithdrawWalletId(wallets[0]?.id || '');
                            setWithdrawAmount(String(goal.currentAmount));
                          }}
                          title="Cairkan dana ke dompet"
                          className="btn-press h-10 px-3 rounded-xl bg-white hover:bg-[#38BDF8] text-black border-2 border-black nb-shadow-xs text-xs font-extrabold inline-flex items-center justify-center gap-1 shrink-0"
                        >
                          <ArrowDownToLine className="w-3.5 h-3.5" />
                          <span>Cairkan</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Budget Modal */}
      {budgetModalOpen && (
        <ModalPortal onClose={() => setBudgetModalOpen(false)}>
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setBudgetModalOpen(false);
            }}
            className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
            role="dialog"
            aria-modal="true"
          >
            <div className="animate-modal-panel w-full max-w-md bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b-2 border-black bg-[#C4B5FD] text-black shrink-0">
                <h2 className="text-lg font-display font-extrabold text-black">Atur Anggaran Kategori</h2>
                <button
                  type="button"
                  onClick={() => setBudgetModalOpen(false)}
                  aria-label="Tutup modal anggaran"
                  className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSaveBudget} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="bud-cat" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700">
                      Kategori Pengeluaran
                    </label>
                    {onAddCategory && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomCatError('');
                          setCustomCatOpen((prev) => !prev);
                        }}
                        className="text-xs font-extrabold text-black bg-[#FDE047] hover:bg-yellow-300 border-2 border-black rounded-lg px-2.5 py-1 inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{customCatOpen ? 'Tutup Form' : 'Custom Kategori'}</span>
                      </button>
                    )}
                  </div>
                  <select
                    id="bud-cat"
                    value={budgetCategoryId}
                    onChange={(e) => {
                      const nextCatId = e.target.value;
                      setBudgetCategoryId(nextCatId);
                      setBudgetRolloverDraft(rolloverSet.has(nextCatId));
                    }}
                    className="w-full h-11 px-3.5 text-sm font-semibold text-black border-2 border-black rounded-xl bg-white"
                  >
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  {onAddCategory && customCatOpen && (
                    <div className="mt-3 rounded-xl border-2 border-black bg-[#FEF9C3] p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-black">
                          Buat Kategori Pengeluaran Baru
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-9 h-9 rounded-lg border-2 border-black flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: customCatColor }}
                        >
                          <CategoryIcon icon={customCatIcon} className="w-4 h-4" />
                        </span>
                        <input
                          type="text"
                          maxLength={60}
                          value={customCatName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomCatName(val);
                            setCustomCatError('');
                            if (!customCatIconManual) {
                              setCustomCatIcon(suggestIconForCategoryName(val, 'expense'));
                            }
                          }}
                          placeholder="Contoh: Skincare, Ngopi, Kost, Kucing..."
                          className="flex-1 h-10 px-3 text-sm font-semibold text-black bg-white border-2 border-black rounded-lg"
                        />
                      </div>

                      <div>
                        <div className="text-[11px] font-extrabold uppercase text-neutral-700 mb-1.5">
                          Pilih Warna
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {CATEGORY_COLOR_OPTIONS.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => setCustomCatColor(hex)}
                              aria-label={`Pilih warna ${hex}`}
                              className={`w-6 h-6 rounded-full border-2 ${
                                customCatColor === hex
                                  ? 'border-black scale-110 ring-2 ring-black/30'
                                  : 'border-black/40'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>

                      <div>
                        <IconPicker
                          value={customCatIcon}
                          defaultFilter="icon"
                          title="Pilih Ikon Kategori"
                          onChange={(iconKey) => {
                            setCustomCatIcon(iconKey);
                            setCustomCatIconManual(true);
                          }}
                          compact
                        />
                      </div>

                      {customCatError && (
                        <p role="alert" className="text-xs font-bold text-rose-700">
                          {customCatError}
                        </p>
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setCustomCatOpen(false)}
                          className="px-3 py-1.5 rounded-lg border-2 border-black bg-white text-xs font-bold text-black"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={handleCreateCustomCategoryForBudget}
                          className="px-3 py-1.5 rounded-lg border-2 border-black bg-[#34D399] hover:bg-[#10B981] text-xs font-extrabold text-black nb-shadow-xs"
                        >
                          Simpan &amp; Pilih
                        </button>
                      </div>
                    </div>
                  )}

                  {onAddCategory && missingPresetExpenseCategories.length > 0 && (
                    <div className="mt-2.5 space-y-1.5">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600">
                        Tambah Cepat Kategori Populer ({missingPresetExpenseCategories.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                        {missingPresetExpenseCategories.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              const added = onAddCategory({
                                name: preset.name,
                                type: 'expense',
                                icon: preset.icon,
                                color: preset.color,
                              });
                              setBudgetCategoryId(added.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-[11px] font-bold text-black"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{preset.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label htmlFor="bud-limit" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Batas Maksimal Bulan Ini (Rp)
                  </label>
                  <CurrencyInput
                    id="bud-limit"
                    value={budgetLimit}
                    onValueChange={setBudgetLimit}
                    className="w-full h-11 px-3.5 text-base font-extrabold font-mono tabular-nums text-black bg-white border-2 border-black rounded-xl"
                    required
                  />
                </div>
                {onToggleRolloverCategory && (
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border-2 border-black bg-neutral-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={budgetRolloverDraft}
                      onChange={(e) => setBudgetRolloverDraft(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-black"
                    />
                    <span className="text-xs leading-snug">
                      <span className="block font-extrabold text-black">
                        Aktifkan Rollover bulan lalu
                      </span>
                      <span className="block font-medium text-neutral-600 mt-0.5">
                        Sisa (atau selisih lebih) anggaran bulan sebelumnya otomatis menambah atau mengurangi batas efektif bulan ini.
                      </span>
                    </span>
                  </label>
                )}
                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setBudgetModalOpen(false)}
                    className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-white text-sm font-bold text-black hover:bg-neutral-100"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn-press h-10 px-5 rounded-xl border-2 border-black nb-shadow-xs text-sm font-extrabold text-black bg-[#34D399] hover:bg-[#10B981]"
                  >
                    Simpan Anggaran
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Goal Add/Edit Modal */}
      {goalModalOpen && (
        <ModalPortal
          onClose={() => {
            setGoalModalOpen(false);
            setEditingGoal(null);
          }}
        >
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setGoalModalOpen(false);
                setEditingGoal(null);
              }
            }}
            className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
            role="dialog"
            aria-modal="true"
          >
            <div className="animate-modal-panel w-full max-w-lg bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b-2 border-black bg-[#FDE047] text-black shrink-0">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-8 h-8 rounded-lg border-2 border-black flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: goalColor }}
                  >
                    <CategoryIcon icon={goalIcon} className="w-4 h-4" />
                  </span>
                  <h2 className="text-lg font-display font-extrabold text-black">
                    {editingGoal ? 'Ubah Target Tabungan' : 'Tambah Target Tabungan'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGoalModalOpen(false);
                    setEditingGoal(null);
                  }}
                  aria-label="Tutup modal target"
                  className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-neutral-100 text-black flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSaveGoalSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                <div>
                  <label htmlFor="goal-name" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Nama Target
                  </label>
                  <input
                    id="goal-name"
                    type="text"
                    maxLength={80}
                    placeholder="Contoh: Dana Pendidikan Anak, Liburan, Beli Motor"
                    value={goalName}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setGoalName(nextName);
                      if (!goalIconManual) {
                        const suggested = suggestIconForCategoryName(nextName, 'expense');
                        setGoalIcon(
                          suggested === 'shopping-bag' && nextName.trim()
                            ? 'piggy-bank'
                            : nextName.trim()
                            ? suggested
                            : 'piggy-bank'
                        );
                      }
                    }}
                    className="w-full h-11 px-3.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="goal-target" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                      Target Nominal (Rp)
                    </label>
                    <CurrencyInput
                      id="goal-target"
                      value={goalTarget}
                      onValueChange={setGoalTarget}
                      className="w-full h-11 px-3.5 text-base font-extrabold font-mono tabular-nums text-black bg-white border-2 border-black rounded-xl"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="goal-current" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                      {editingGoal ? 'Dana Terkumpul (Rp)' : 'Dana Awal (Rp)'}
                    </label>
                    <CurrencyInput
                      id="goal-current"
                      value={goalCurrent}
                      onValueChange={setGoalCurrent}
                      className="w-full h-11 px-3.5 text-base font-extrabold font-mono tabular-nums text-black bg-white border-2 border-black rounded-xl"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="goal-date" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Tanggal Target
                  </label>
                  <input
                    id="goal-date"
                    type="date"
                    value={goalDeadline}
                    onChange={(e) => setGoalDeadline(e.target.value)}
                    className="w-full h-11 px-3.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                    required
                  />
                </div>
                <div>
                  <div className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-2">
                    Warna Target
                  </div>
                  <div className="flex items-center gap-2 mb-3">
                    {['#059669', '#0284C7', '#7C3AED', '#D97706', '#E11D48', '#0F766E'].map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setGoalColor(col)}
                        aria-label={`Pilih warna ${col}`}
                        className={`w-7 h-7 rounded-lg border-2 border-black transition-transform ${
                          goalColor === col ? 'nb-shadow-xs scale-110 ring-2 ring-black ring-offset-2' : ''
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>

                  <div className="p-3.5 rounded-xl bg-neutral-50 border-2 border-black">
                    <IconPicker
                      value={goalIcon}
                      onChange={(ic) => {
                        setGoalIcon(ic);
                        setGoalIconManual(true);
                      }}
                      title="Ikon Target"
                      compact
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setGoalModalOpen(false);
                      setEditingGoal(null);
                    }}
                    className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-white text-sm font-bold text-black hover:bg-neutral-100"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn-press h-10 px-5 rounded-xl border-2 border-black nb-shadow-xs text-sm font-extrabold text-black bg-[#34D399] hover:bg-[#10B981]"
                  >
                    {editingGoal ? 'Simpan Perubahan' : 'Buat Target'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Deposit to Goal Modal */}
      {depositGoal && (
        <ModalPortal onClose={() => setDepositGoal(null)}>
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setDepositGoal(null);
            }}
            className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
            role="dialog"
            aria-modal="true"
          >
            <div className="animate-modal-panel w-full max-w-md bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b-2 border-black bg-[#34D399] text-black shrink-0">
                <h2 className="text-lg font-display font-extrabold text-black truncate pr-2">
                  Setor ke {depositGoal.name}
                </h2>
                <button
                  type="button"
                  onClick={() => setDepositGoal(null)}
                  aria-label="Tutup modal setor"
                  className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleDepositSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                <div>
                  <label htmlFor="dep-amount" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Nominal Setoran (Rp)
                  </label>
                  <CurrencyInput
                    id="dep-amount"
                    value={depositAmount}
                    onValueChange={setDepositAmount}
                    className="w-full h-11 px-3.5 text-base font-extrabold font-mono tabular-nums text-black bg-white border-2 border-black rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="dep-wallet" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Ambil dari Dompet
                  </label>
                  <select
                    id="dep-wallet"
                    value={depositWalletId}
                    onChange={(e) => setDepositWalletId(e.target.value)}
                    className="w-full h-11 px-3.5 text-sm font-semibold text-black border-2 border-black rounded-xl bg-white"
                  >
                    {wallets.length === 0 ? (
                      <option value="">Belum ada dompet — tambahkan dompet dulu</option>
                    ) : (
                      wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({formatRupiah(w.balance, hideBalances)})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {showDepositOverdraftWarning && selectedDepositWallet && (
                  <div
                    role="status"
                    className="animate-reveal flex items-start gap-2.5 rounded-xl border-2 border-black bg-[#FDE047] px-3.5 py-2.5 text-xs font-semibold text-black nb-shadow-xs"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-black" />
                    <div className="leading-relaxed">
                      Saldo <strong>{selectedDepositWallet.name}</strong> saat ini{' '}
                      <span className="font-mono font-extrabold">
                        {formatRupiah(selectedDepositWallet.balance, hideBalances)}
                      </span>
                      , lebih kecil dari nominal setoran Anda.
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setDepositGoal(null)}
                    className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-white text-sm font-bold text-black hover:bg-neutral-100"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={wallets.length === 0 || !depositWalletId}
                    className="btn-press h-10 px-5 rounded-xl border-2 border-black nb-shadow-xs disabled:opacity-50 text-sm font-extrabold text-black bg-[#34D399] hover:bg-[#10B981]"
                  >
                    Setor Sekarang
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Withdraw Goal Modal */}
      {withdrawGoal && onWithdrawGoal && (
        <ModalPortal onClose={() => setWithdrawGoal(null)}>
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setWithdrawGoal(null);
            }}
            className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
            role="dialog"
            aria-modal="true"
          >
            <div className="animate-modal-panel w-full max-w-md bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b-2 border-black bg-[#38BDF8] text-black shrink-0">
                <div className="min-w-0">
                  <h2 className="text-lg font-display font-extrabold text-black">Cairkan Target Tabungan</h2>
                  <p className="text-xs font-bold text-black/80 truncate mt-0.5">{withdrawGoal.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setWithdrawGoal(null)}
                  aria-label="Tutup modal cairkan"
                  className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleWithdrawSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                <div className="rounded-xl border-2 border-black bg-neutral-50 px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="font-bold text-neutral-600">Dana terkumpul saat ini</span>
                  <span className="font-extrabold font-mono text-black">
                    {formatRupiah(withdrawGoal.currentAmount, hideBalances)}
                  </span>
                </div>
                <div>
                  <label htmlFor="wdr-amount" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Nominal Dicairkan (Rp)
                  </label>
                  <CurrencyInput
                    id="wdr-amount"
                    value={withdrawAmount}
                    onValueChange={setWithdrawAmount}
                    className="w-full h-11 px-3.5 text-base font-extrabold font-mono tabular-nums text-black bg-white border-2 border-black rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="wdr-wallet" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Masukkan ke Dompet
                  </label>
                  <select
                    id="wdr-wallet"
                    value={withdrawWalletId}
                    onChange={(e) => setWithdrawWalletId(e.target.value)}
                    className="w-full h-11 px-3.5 text-sm font-semibold text-black border-2 border-black rounded-xl bg-white"
                  >
                    {wallets.length === 0 ? (
                      <option value="">Belum ada dompet — tambahkan dompet dulu</option>
                    ) : (
                      wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({formatRupiah(w.balance, hideBalances)})
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setWithdrawGoal(null)}
                    className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-white text-sm font-bold text-black hover:bg-neutral-100"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={wallets.length === 0 || !withdrawWalletId}
                    className="btn-press h-10 px-5 rounded-xl border-2 border-black nb-shadow-xs disabled:opacity-50 text-sm font-extrabold text-black bg-[#38BDF8] hover:bg-sky-300"
                  >
                    Cairkan Sekarang
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      <ConfirmDialog
        isOpen={confirmAction !== null}
        variant="primary"
        title={
          confirmAction?.kind === 'budget'
            ? 'Simpan Batas Anggaran?'
            : confirmAction?.kind === 'goal'
            ? confirmAction.editId
              ? 'Simpan Perubahan Target?'
              : 'Buat Target Tabungan Baru?'
            : confirmAction?.kind === 'withdraw'
            ? 'Cairkan Dana Target Tabungan?'
            : 'Setor ke Target Tabungan?'
        }
        description={
          confirmAction
            ? confirmAction.kind === 'budget'
              ? `Tetapkan batas anggaran kategori "${confirmAction.categoryName}" sebesar ${formatRupiah(
                  confirmAction.limit,
                  hideBalances
                )} untuk bulan ${formatMonthLabel(selectedMonth)}?`
              : confirmAction.kind === 'goal'
              ? `${confirmAction.editId ? 'Perbarui' : 'Buat'} target tabungan "${
                  confirmAction.name
                }" dengan target ${formatRupiah(confirmAction.targetAmount, hideBalances)}?`
              : confirmAction.kind === 'withdraw'
              ? `Cairkan ${formatRupiah(confirmAction.amount, hideBalances)} dari target "${
                  confirmAction.goalName
                }" ke dompet ${confirmAction.walletName}? Saldo dompet akan bertambah sebagai pemasukan.`
              : `Setor ${formatRupiah(confirmAction.amount, hideBalances)} ke target "${
                  confirmAction.goalName
                }" dari dompet ${confirmAction.walletName}? Saldo dompet akan berkurang otomatis.`
            : ''
        }
        confirmLabel={
          confirmAction?.kind === 'budget'
            ? 'Ya, Simpan Anggaran'
            : confirmAction?.kind === 'goal'
            ? confirmAction.editId
              ? 'Ya, Simpan Perubahan'
              : 'Ya, Buat Target'
            : confirmAction?.kind === 'withdraw'
            ? 'Ya, Cairkan'
            : 'Ya, Setor Sekarang'
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={executeConfirmedAction}
      />

      <ConfirmDialog
        isOpen={confirmDelete !== null}
        title={confirmDelete?.kind === 'budget' ? 'Hapus Anggaran?' : 'Hapus Target Tabungan?'}
        description={
          confirmDelete
            ? confirmDelete.kind === 'budget'
              ? `Anda yakin ingin menghapus batas anggaran untuk kategori "${confirmDelete.name}"?`
              : `Anda yakin ingin menghapus target tabungan "${confirmDelete.name}"?`
            : ''
        }
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (!confirmDelete) return;
          if (confirmDelete.kind === 'budget') {
            onDeleteBudget(confirmDelete.id);
          } else {
            onDeleteGoal(confirmDelete.id);
          }
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}
