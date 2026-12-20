import { useEffect, useState } from 'react';
import {
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  BarChart3,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  ListOrdered,
  Plus,
  Settings,
  Wallet as WalletIcon,
  WalletCards,
} from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView';
import { AuthView } from './components/AuthView';
import { BillsDebtsView } from './components/BillsDebtsView';
import { BudgetGoalSection, BudgetsGoalsView } from './components/BudgetsGoalsView';
import { CategoryModal } from './components/CategoryModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CsvImportModal } from './components/CsvImportModal';
import { DashboardView } from './components/DashboardView';
import { LoadingScreen } from './components/LoadingScreen';
import { PaydayAllocationPlan, PaydaySplitterModal } from './components/PaydaySplitterModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PinLockScreen } from './components/PinLockScreen';
import { ProfileModal } from './components/ProfileModal';
import { ReceiptScanApplyPayload, ReceiptScannerModal } from './components/ReceiptScannerModal';
import { RecurringRulesModal } from './components/RecurringRulesModal';
import { ReportsView } from './components/ReportsView';
import { SmartRulesModal } from './components/SmartRulesModal';
import {
  buildSplitBillRecords,
  SplitBillApplyPayload,
  SplitBillModal,
} from './components/SplitBillModal';
import { useToast } from './components/ToastProvider';
import { TransactionDetailModal } from './components/TransactionDetailModal';
import { TransactionModal, TransactionPrefillData } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { UserAvatar } from './components/UserAvatar';
import { WalletsView } from './components/WalletsView';
import { auth, googleProvider } from './firebase';
import { useFinanceStore } from './hooks/useFinanceStore';
import {
  deleteOwnCloudAccount,
  ensureCloudUserProfile,
  isTransientOfflineError,
  subscribeCloudUserProfile,
} from './services/firestoreFinance';
import { Transaction, TransactionTemplate, TransactionType } from './types/finance';
import {
  AuthUser,
  clearGuestSession,
  clearLocalUserArtifacts,
  createGuestUser,
  getStoredGuestUser,
  isAdminUser,
  isGuestUser,
} from './utils/auth';
import {
  addTransactionTemplate,
  loadTransactionTemplates,
  removeTransactionTemplate,
} from './utils/templates';
import {
  clearAppPin,
  clearSessionPinUnlocked,
  hasAppPin,
  isSessionPinUnlocked,
  markSessionPinUnlocked,
} from './utils/pinLock';
import {
  addRecurringRule,
  deleteRecurringRule,
  getDueRecurringRules,
  getPeriodKeyForRule,
  loadRecurringRules,
  RecurringTransactionRule,
  updateRecurringRule,
} from './utils/recurringTx';
import {
  dismissBackupReminder,
  maybeTriggerDueBrowserNotification,
  shouldShowBackupReminder,
} from './utils/reminders';
import {
  countUrgentDueItems,
  formatDateId,
  formatMonthLabel,
  getCurrentMonthKey,
  getCurrentTimeHHMM,
  getTodayIsoDate,
  shiftMonthKey,
} from './utils/finance';
import {
  listAllEventTags,
  loadHiddenWalletIds,
  loadRolloverCategoryIds,
  toggleHiddenWalletId,
  toggleRolloverCategoryId,
} from './utils/proFeatures';
import {
  addSmartRule,
  addSubscription,
  advanceSubscriptionRenewalDate,
  deleteSmartRule,
  deleteSubscription,
  loadSmartRules,
  loadSubscriptions,
  SmartRule,
  SubscriptionItem,
  updateSmartRule,
  updateSubscription,
} from './utils/plusFeatures';

type NavTab = 'dashboard' | 'transactions' | 'wallets' | 'budgets' | 'bills' | 'reports' | 'admin';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Beranda', shortLabel: 'Beranda', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transaksi', shortLabel: 'Transaksi', icon: ListOrdered },
  { id: 'wallets', label: 'Dompet & Rekening', shortLabel: 'Dompet', icon: WalletIcon },
  { id: 'budgets', label: 'Rencana', shortLabel: 'Rencana', icon: WalletCards },
  { id: 'bills', label: 'Tagihan & Utang', shortLabel: 'Tagihan', icon: CalendarClock },
  { id: 'reports', label: 'Laporan', shortLabel: 'Laporan', icon: BarChart3 },
];

interface AuthenticatedWorkspaceProps {
  user: AuthUser;
  cloudHideBalances?: boolean;
  onUpdateUser: (updatedUser: AuthUser) => void;
  onUpgradeToGoogle?: () => Promise<void>;
  onLogout: () => void;
  onDeleteAccount: () => Promise<void>;
}

function AuthenticatedWorkspace({
  user,
  cloudHideBalances,
  onUpdateUser,
  onUpgradeToGoogle,
  onLogout,
  onDeleteAccount,
}: AuthenticatedWorkspaceProps) {
  const { showToast, dismissToast } = useToast();
  const isGuest = isGuestUser(user);
  const {
    state,
    isLoading,
    hideBalances,
    syncStatus,
    syncErrorMessage,
    retryCloudSync,
    togglePrivacy,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addWallet,
    updateWallet,
    deleteWallet,
    addCategory,
    updateCategory,
    deleteCategory,
    upsertBudget,
    deleteBudget,
    addGoal,
    updateGoal,
    depositToGoal,
    deleteGoal,
    addDebt,
    updateDebt,
    addDebtPayment,
    deleteDebtPayment,
    toggleDebtPaid,
    deleteDebt,
    addBill,
    updateBill,
    payBill,
    deleteBill,
    importState,
    resetAllData,
  } = useFinanceStore(user.id, cloudHideBalances, isGuest ? 'guest' : 'firebase');

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [budgetSection, setBudgetSection] = useState<BudgetGoalSection>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);
  const [txPrefill, setTxPrefill] = useState<TransactionPrefillData | null>(null);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [recurringModalOpen, setRecurringModalOpen] = useState(false);
  const [smartRulesModalOpen, setSmartRulesModalOpen] = useState(false);
  const [csvImportModalOpen, setCsvImportModalOpen] = useState(false);
  const [splitBillModalOpen, setSplitBillModalOpen] = useState(false);
  const [paydayModalOpen, setPaydayModalOpen] = useState(false);
  const [lastSavedTxNonce, setLastSavedTxNonce] = useState(0);
  const [pinUnlocked, setPinUnlocked] = useState<boolean>(
    () => !hasAppPin(user.id) || isSessionPinUnlocked(user.id)
  );
  const [templates, setTemplates] = useState<TransactionTemplate[]>(() =>
    loadTransactionTemplates(user.id)
  );
  const [recurringRules, setRecurringRules] = useState<RecurringTransactionRule[]>(() =>
    loadRecurringRules(user.id)
  );
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>(() =>
    loadSubscriptions(user.id)
  );
  const [smartRules, setSmartRules] = useState<SmartRule[]>(() =>
    loadSmartRules(user.id)
  );
  const [hiddenWalletIds, setHiddenWalletIds] = useState<string[]>(() =>
    loadHiddenWalletIds(user.id)
  );
  const [rolloverCategoryIds, setRolloverCategoryIds] = useState<string[]>(() =>
    loadRolloverCategoryIds(user.id)
  );

  useEffect(() => {
    setTemplates(loadTransactionTemplates(user.id));
    setRecurringRules(loadRecurringRules(user.id));
    setSubscriptions(loadSubscriptions(user.id));
    setSmartRules(loadSmartRules(user.id));
    setHiddenWalletIds(loadHiddenWalletIds(user.id));
    setRolloverCategoryIds(loadRolloverCategoryIds(user.id));
    setDetailTx(null);
    setPinUnlocked(!hasAppPin(user.id) || isSessionPinUnlocked(user.id));
  }, [user.id]);

  const handleSaveTemplate = (input: Omit<TransactionTemplate, 'id'>) => {
    const next = addTransactionTemplate(user.id, input);
    setTemplates(next);
    showToast({ type: 'success', title: `Template "${input.label}" disimpan` });
  };

  const handleDeleteTemplate = (templateId: string) => {
    const next = removeTransactionTemplate(user.id, templateId);
    setTemplates(next);
    showToast({ type: 'info', title: 'Template dihapus' });
  };

  const dueRecurringRules = getDueRecurringRules(recurringRules);
  const urgentDueCount = countUrgentDueItems(state.bills, state.debts, selectedMonth).totalUrgent;
  const [backupReminderDismissedNonce, setBackupReminderDismissedNonce] = useState(0);
  const backupReminderVisible =
    backupReminderDismissedNonce >= 0 &&
    shouldShowBackupReminder(user.id, state.transactions.length, isGuest);

  useEffect(() => {
    if (!pinUnlocked || isLoading) return;
    maybeTriggerDueBrowserNotification(user.id, urgentDueCount, selectedMonth);
  }, [pinUnlocked, isLoading, user.id, urgentDueCount, selectedMonth]);

  const handleRecordRecurringRule = (rule: RecurringTransactionRule) => {
    const wal = state.wallets.find((w) => w.id === rule.walletId);
    if (!wal) {
      showToast({ type: 'error', title: 'Dompet jadwal tidak ditemukan' });
      return;
    }
    const today = getTodayIsoDate();
    const catExists = state.categories.some((c) => c.id === rule.categoryId);
    const fallbackCat =
      state.categories.find((c) => c.type === rule.type)?.id ||
      (rule.type === 'income' ? 'cat-lainnya-in' : 'cat-lainnya-out');
    addTransaction({
      type: rule.type,
      amount: rule.amount,
      categoryId: catExists ? rule.categoryId : fallbackCat,
      walletId: wal.id,
      date: today,
      time: getCurrentTimeHHMM(),
      note: (rule.note || rule.title).slice(0, 200),
    });
    const nextRules = updateRecurringRule(user.id, rule.id, {
      lastRecordedPeriod: getPeriodKeyForRule(rule, today),
    });
    setRecurringRules(nextRules);
    setLastSavedTxNonce(Date.now());
    showToast({
      type: 'success',
      title: `Jadwal "${rule.title}" dicatat ke ${wal.name}`,
    });
  };

  const handleAddSubscription = (input: Omit<SubscriptionItem, 'id' | 'createdAt'>) => {
    const next = addSubscription(user.id, input);
    setSubscriptions(next);
    showToast({ type: 'success', title: `Langganan "${input.name}" ditambahkan` });
  };

  const handleUpdateSubscription = (
    id: string,
    patch: Partial<Omit<SubscriptionItem, 'id' | 'createdAt'>>
  ) => {
    const next = updateSubscription(user.id, id, patch);
    setSubscriptions(next);
    showToast({ type: 'success', title: 'Langganan diperbarui' });
  };

  const handleDeleteSubscription = (id: string) => {
    const next = deleteSubscription(user.id, id);
    setSubscriptions(next);
    showToast({ type: 'info', title: 'Langganan dihapus' });
  };

  const handleRecordSubscriptionPayment = (sub: SubscriptionItem) => {
    const wal = state.wallets.find((w) => w.id === sub.walletId) || state.wallets[0];
    if (!wal) {
      showToast({ type: 'error', title: 'Dompet untuk mencatat langganan tidak ditemukan' });
      return;
    }
    const today = getTodayIsoDate();
    const catExists = state.categories.some((c) => c.id === sub.categoryId && c.type === 'expense');
    const fallbackCat =
      state.categories.find((c) => c.type === 'expense')?.id || 'cat-lainnya-out';
    addTransaction({
      type: 'expense',
      amount: sub.amount,
      categoryId: catExists ? sub.categoryId : fallbackCat,
      walletId: wal.id,
      date: today,
      time: getCurrentTimeHHMM(),
      note: (sub.note ? `${sub.name} · ${sub.note}` : `Langganan: ${sub.name}`).slice(0, 200),
    });
    const nextRenewalDate = advanceSubscriptionRenewalDate(
      sub.nextRenewalDate,
      sub.billingCycle
    );
    const nextSubs = updateSubscription(user.id, sub.id, {
      lastPaidDate: today,
      nextRenewalDate,
    });
    setSubscriptions(nextSubs);
    setLastSavedTxNonce(Date.now());
    showToast({
      type: 'success',
      title: `Bayar "${sub.name}" dicatat · Perpanjang berikut ${formatDateId(nextRenewalDate)}`,
    });
  };

  const handleAddSmartRule = (input: Omit<SmartRule, 'id' | 'createdAt'>) => {
    const next = addSmartRule(user.id, input);
    setSmartRules(next);
    showToast({ type: 'success', title: 'Aturan otomatis baru ditambahkan' });
  };

  const handleUpdateSmartRule = (
    id: string,
    patch: Partial<Omit<SmartRule, 'id' | 'createdAt'>>
  ) => {
    const next = updateSmartRule(user.id, id, patch);
    setSmartRules(next);
    showToast({ type: 'success', title: 'Aturan otomatis diperbarui' });
  };

  const handleDeleteSmartRule = (id: string) => {
    const next = deleteSmartRule(user.id, id);
    setSmartRules(next);
    showToast({ type: 'info', title: 'Aturan otomatis dihapus' });
  };

  const handleImportCsvTransactions = (
    items: Array<Omit<Transaction, 'id' | 'createdAt'>>
  ) => {
    if (items.length === 0) return;
    for (const item of items) {
      addTransaction(item);
    }
    setLastSavedTxNonce(Date.now());
    showToast({
      type: 'success',
      title: `${items.length} transaksi dari CSV berhasil diimpor`,
    });
  };

  const handleReconcileWallet = (walletId: string, actualBalance: number, note: string) => {
    const wallet = state.wallets.find((w) => w.id === walletId);
    if (!wallet) return;
    const diff = actualBalance - wallet.balance;
    if (diff === 0) return;
    const txType: TransactionType = diff > 0 ? 'income' : 'expense';
    const fallbackCat =
      state.categories.find((c) => c.type === txType && c.name.toLowerCase().includes('lain'))?.id ||
      state.categories.find((c) => c.type === txType)?.id ||
      (txType === 'income' ? 'cat-lainnya-in' : 'cat-lainnya-out');
    addTransaction({
      type: txType,
      amount: Math.abs(diff),
      categoryId: fallbackCat,
      walletId,
      date: getTodayIsoDate(),
      time: getCurrentTimeHHMM(),
      note: (note.trim() || `Penyesuaian saldo ${wallet.name}`).slice(0, 200),
    });
    setLastSavedTxNonce(Date.now());
    showToast({
      type: 'success',
      title: `Saldo ${wallet.name} disesuaikan otomatis`,
    });
  };

  const handleWithdrawGoal = (goalId: string, amount: number, walletId: string) => {
    const goal = state.goals.find((g) => g.id === goalId);
    const wallet = state.wallets.find((w) => w.id === walletId);
    if (!goal || !wallet || amount <= 0) return;
    const cleanAmount = Math.min(goal.currentAmount, Math.round(amount));
    if (cleanAmount <= 0) return;
    updateGoal(goalId, { currentAmount: Math.max(0, goal.currentAmount - cleanAmount) });
    const incomeCat =
      state.categories.find((c) => c.type === 'income' && c.name.toLowerCase().includes('lain'))?.id ||
      state.categories.find((c) => c.type === 'income')?.id ||
      'cat-lainnya-in';
    addTransaction({
      type: 'income',
      amount: cleanAmount,
      categoryId: incomeCat,
      walletId,
      date: getTodayIsoDate(),
      time: getCurrentTimeHHMM(),
      note: `Cairkan target tabungan: ${goal.name}`.slice(0, 200),
    });
    setLastSavedTxNonce(Date.now());
    showToast({
      type: 'success',
      title: `Dana target "${goal.name}" dicairkan ke ${wallet.name}`,
    });
  };

  const handleBulkDeleteTx = (ids: string[]) => {
    if (ids.length === 0) return;
    for (const id of ids) {
      deleteTransaction(id);
    }
    showToast({
      type: 'info',
      title: `${ids.length} transaksi dihapus & saldo disesuaikan`,
    });
  };

  const handleBulkUpdateCategory = (ids: string[], categoryId: string) => {
    const targetCat = state.categories.find((c) => c.id === categoryId);
    if (!targetCat || ids.length === 0) return;
    let updatedCount = 0;
    for (const id of ids) {
      const tx = state.transactions.find((t) => t.id === id);
      if (tx && tx.type === targetCat.type) {
        const { id: _id, createdAt: _createdAt, ...rest } = tx;
        updateTransaction(id, {
          ...rest,
          categoryId,
        });
        updatedCount += 1;
      }
    }
    showToast({
      type: updatedCount > 0 ? 'success' : 'info',
      title:
        updatedCount > 0
          ? `${updatedCount} transaksi dipindah ke "${targetCat.name}"`
          : 'Tidak ada transaksi yang sesuai tipe kategori tujuan',
    });
  };

  useEffect(() => {
    if (syncStatus === 'error' && syncErrorMessage) {
      showToast({
        id: 'cloud-sync-error',
        type: 'error',
        title: 'Gagal Menyimpan ke Cloud',
        description: syncErrorMessage,
        actionLabel: 'Coba Lagi',
        onAction: () => {
          void retryCloudSync().then((ok) => {
            if (ok) {
              showToast({ type: 'success', title: 'Sinkronisasi kembali normal' });
            }
          });
        },
        durationMs: 0,
      });
    } else if (syncStatus === 'idle') {
      dismissToast('cloud-sync-error');
    }
  }, [syncStatus, syncErrorMessage, retryCloudSync, showToast, dismissToast]);

  const handleOpenNewTx = (defaultType: TransactionType = 'expense', presetWalletId?: string) => {
    setEditingTx(null);
    setTxPrefill(
      presetWalletId
        ? {
            type: defaultType,
            walletId: presetWalletId,
            scanNonce: Date.now(),
          }
        : null
    );
    setTxModalType(defaultType);
    setTxModalOpen(true);
  };

  const handleEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxPrefill(null);
    setTxModalType(tx.type);
    setTxModalOpen(true);
  };

  const handleViewTx = (tx: Transaction) => {
    setDetailTx(tx);
  };

  const handleOpenReceiptScanner = () => {
    setTxModalOpen(false);
    setScannerModalOpen(true);
  };

  const handleApplyReceiptScan = (payload: ReceiptScanApplyPayload) => {
    setEditingTx(null);
    setTxModalType(payload.type);
    setTxPrefill({
      type: payload.type,
      amount: payload.amount,
      categoryId: payload.categoryId,
      date: payload.date,
      time: payload.time,
      note: payload.note,
      scanNonce: Date.now(),
    });
    setScannerModalOpen(false);
    setTxModalOpen(true);
    showToast({ type: 'success', title: 'Hasil scan struk diisikan ke form transaksi' });
  };

  const handleSaveTx = (
    data: Omit<Transaction, 'id' | 'createdAt'>,
    editId?: string,
    transferAdminFee?: number
  ) => {
    const txMonth = data.date.slice(0, 7);
    const isValidMonth = /^\d{4}-\d{2}$/.test(txMonth);
    const switchedMonth = isValidMonth && txMonth !== selectedMonth;

    if (editId) {
      updateTransaction(editId, data);
      if (switchedMonth) {
        setSelectedMonth(txMonth);
      }
      showToast({
        type: 'success',
        title: switchedMonth
          ? `Transaksi diperbarui · Menampilkan ${formatMonthLabel(txMonth)}`
          : 'Transaksi diperbarui',
      });
    } else {
      const created = addTransaction(data);
      const cleanAdminFee =
        data.type === 'transfer' && transferAdminFee && transferAdminFee > 0
          ? Math.round(transferAdminFee)
          : 0;
      if (cleanAdminFee > 0) {
        const destWalletName =
          state.wallets.find((w) => w.id === data.toWalletId)?.name || 'Dompet';
        const adminCat =
          state.categories.find(
            (c) =>
              c.type === 'expense' &&
              (c.name.toLowerCase().includes('admin') ||
                c.name.toLowerCase().includes('tagihan') ||
                c.name.toLowerCase().includes('lain'))
          ) || state.categories.find((c) => c.type === 'expense');
        addTransaction({
          type: 'expense',
          amount: cleanAdminFee,
          categoryId: adminCat?.id || 'cat-lainnya-out',
          walletId: data.walletId,
          date: data.date,
          time: data.time || getCurrentTimeHHMM(),
          note: `Biaya admin transfer ke ${destWalletName}`.slice(0, 200),
        });
      }
      setLastSavedTxNonce(Date.now());
      if (switchedMonth) {
        setSelectedMonth(txMonth);
      }
      showToast({
        type: 'success',
        title: cleanAdminFee > 0
          ? 'Transfer & biaya admin berhasil dicatat'
          : switchedMonth
          ? `Transaksi dicatat · Menampilkan ${formatMonthLabel(txMonth)}`
          : `Transaksi baru dicatat (${formatDateId(created.date)})`,
      });
    }
  };

  const handleDeleteTx = (id: string) => {
    deleteTransaction(id);
    showToast({ type: 'info', title: 'Transaksi dihapus & saldo disesuaikan' });
  };

  const handleToggleHideWallet = (walletId: string, hidden: boolean) => {
    const next = toggleHiddenWalletId(user.id, walletId, hidden);
    setHiddenWalletIds(next);
    const walletName = state.wallets.find((w) => w.id === walletId)?.name || 'Dompet';
    showToast({
      type: 'info',
      title: hidden
        ? `"${walletName}" disembunyikan dari saldo harian beranda`
        : `"${walletName}" kembali ditampilkan di beranda`,
    });
  };

  const handleToggleRolloverCategory = (categoryId: string, enabled: boolean) => {
    const next = toggleRolloverCategoryId(user.id, categoryId, enabled);
    setRolloverCategoryIds(next);
    const catName = state.categories.find((c) => c.id === categoryId)?.name || 'Kategori';
    showToast({
      type: 'success',
      title: enabled
        ? `Rollover anggaran "${catName}" diaktifkan`
        : `Rollover anggaran "${catName}" dimatikan`,
    });
  };

  const handleSaveSplitTx = (items: Array<Omit<Transaction, 'id' | 'createdAt'>>) => {
    if (items.length === 0) return;
    for (const item of items) {
      addTransaction(item);
    }
    const txMonth = items[0].date.slice(0, 7);
    const switchedMonth = /^\d{4}-\d{2}$/.test(txMonth) && txMonth !== selectedMonth;
    if (switchedMonth) {
      setSelectedMonth(txMonth);
    }
    setLastSavedTxNonce(Date.now());
    showToast({
      type: 'success',
      title: switchedMonth
        ? `${items.length} rincian transaksi dicatat · Menampilkan ${formatMonthLabel(txMonth)}`
        : `${items.length} rincian transaksi split berhasil disimpan`,
    });
  };

  const handleApplySplitBill = (payload: SplitBillApplyPayload) => {
    const { myExpenseTx, debtsToCreate } = buildSplitBillRecords(payload);
    if (myExpenseTx) {
      addTransaction(myExpenseTx);
    }
    for (const debt of debtsToCreate) {
      addDebt(debt);
    }
    const txMonth = payload.date.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(txMonth) && txMonth !== selectedMonth) {
      setSelectedMonth(txMonth);
    }
    setLastSavedTxNonce(Date.now());
    showToast({
      type: 'success',
      title:
        payload.payerMode === 'me'
          ? `Patungan dicatat & ${debtsToCreate.length} piutang teman dibuat`
          : `Utang patungan ke ${payload.friendPayerName || 'teman'} dicatat`,
    });
  };

  const handleApplyPaydaySplit = (plan: PaydayAllocationPlan) => {
    const today = getTodayIsoDate();
    const time = getCurrentTimeHHMM();
    if (plan.recordIncomeTx && plan.totalIncome > 0) {
      addTransaction({
        type: 'income',
        amount: plan.totalIncome,
        categoryId: plan.incomeCategoryId,
        walletId: plan.sourceWalletId,
        date: today,
        time,
        note: plan.note.slice(0, 200),
      });
    }
    for (const tr of plan.transfers) {
      addTransaction({
        type: 'transfer',
        amount: tr.amount,
        categoryId: 'cat-transfer',
        walletId: plan.sourceWalletId,
        toWalletId: tr.toWalletId,
        date: today,
        time,
        note: tr.label.slice(0, 200),
      });
    }
    for (const gd of plan.goalDeposits) {
      depositToGoal(gd.goalId, gd.amount, plan.sourceWalletId);
    }
    setLastSavedTxNonce(Date.now());
    showToast({
      type: 'success',
      title: 'Pembagian gaji berhasil dijalankan ke dompet & target',
    });
  };

  const handleChangeMonth = (delta: number) => {
    setSelectedMonth((prev) => shiftMonthKey(prev, delta));
  };

  const isAdmin = isAdminUser(user);
  const visibleNavItems = NAV_ITEMS;

  const currentNavLabel =
    activeTab === 'admin'
      ? 'Pengaturan / Panel Admin'
      : activeTab === 'budgets'
      ? budgetSection === 'goals'
        ? 'Rencana · Target Tabungan'
        : budgetSection === 'budgets'
        ? 'Rencana · Anggaran'
        : 'Rencana'
      : visibleNavItems.find((i) => i.id === activeTab)?.label ?? 'Beranda';

  const handleResetPinWithGoogle = async () => {
    if (isGuest) {
      throw new Error('Verifikasi Google hanya tersedia untuk akun Google.');
    }
    const credential = auth.currentUser
      ? await reauthenticateWithPopup(auth.currentUser, googleProvider)
      : await signInWithPopup(auth, googleProvider);
    if (credential.user.uid !== user.id) {
      throw new Error('Gunakan akun Google yang sama dengan akun yang sedang aktif.');
    }
    clearAppPin(user.id);
    markSessionPinUnlocked(user.id);
    setPinUnlocked(true);
    showToast({ type: 'success', title: 'PIN berhasil direset setelah verifikasi Google' });
  };

  const handleResetGuestWithPin = () => {
    clearAppPin(user.id);
    resetAllData();
    clearLocalUserArtifacts(user.id);
    clearGuestSession();
    onLogout();
  };

  if (hasAppPin(user.id) && !pinUnlocked) {
    return (
      <PinLockScreen
        user={user}
        onUnlock={() => {
          markSessionPinUnlocked(user.id);
          setPinUnlocked(true);
        }}
        onSignOut={() => {
          clearSessionPinUnlocked(user.id);
          onLogout();
        }}
        onResetPinWithGoogle={!isGuest ? handleResetPinWithGoogle : undefined}
        onResetGuestWithPin={isGuest ? handleResetGuestWithPin : undefined}
      />
    );
  }

  if (isLoading) {
    return (
      <LoadingScreen
        title="Memuat Data Keuangan..."
        subtitle="Menyiapkan dompet, transaksi, dan catatan Anda"
      />
    );
  }

  return (
    <div className="min-h-screen bg-white text-black flex flex-col lg:flex-row overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Navigasi Utama"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r-2 border-black z-30"
      >
        <div className="h-[66px] px-5 border-b-2 border-black flex items-center gap-3 shrink-0">
          <span className="w-9 h-9 rounded-lg bg-[#34D399] text-black border-2 border-black nb-shadow-xs flex items-center justify-center font-display font-extrabold text-lg shrink-0">
            C
          </span>
          <span className="text-xl font-display font-extrabold tracking-tight text-black whitespace-nowrap">
            Catatan
          </span>
        </div>

        <nav className="flex-1 px-3.5 py-5 space-y-2 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const badgeCount = item.id === 'bills' ? urgentDueCount : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'budgets') {
                    setBudgetSection('all');
                  }
                  setActiveTab(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`btn-press w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-sm font-bold whitespace-nowrap border-2 ${
                  active
                    ? 'bg-[#FDE047] text-black border-black nb-shadow-xs'
                    : 'border-transparent text-neutral-700 hover:bg-neutral-100 hover:border-black hover:text-black'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4.5 h-4.5 shrink-0 ${
                      active ? 'text-black' : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {badgeCount > 0 && (
                  <span
                    aria-label={`${badgeCount} tagihan jatuh tempo`}
                    className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#FB7185] border border-black text-[11px] font-extrabold text-black inline-flex items-center justify-center shrink-0"
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t-2 border-black flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            aria-label="Buka pengaturan dan profil akun"
            className="btn-press flex items-center gap-2.5 min-w-0 flex-1 text-left p-1.5 rounded-lg border-2 border-transparent hover:border-black hover:bg-neutral-100"
          >
            <UserAvatar
              name={user.name}
              avatarUrl={user.avatarUrl}
              className="w-8 h-8 rounded-lg text-xs"
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-black truncate">{user.name}</div>
              <div className="text-xs font-semibold text-neutral-600 truncate flex items-center gap-1">
                <Settings className="w-3 h-3 shrink-0" />
                <span className="truncate">{isGuest ? 'Mode Tamu (Lokal)' : 'Pengaturan Akun'}</span>
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile & Tablet Sticky Header (60px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[60px] bg-white border-b-2 border-black px-4 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="btn-press flex items-center gap-2.5 shrink-0 min-w-0"
        >
          <span className="w-9 h-9 rounded-xl bg-[#34D399] text-black border-2 border-black nb-shadow-xs flex items-center justify-center font-display font-extrabold text-base shrink-0">
            C
          </span>
          <span className="text-lg font-display font-extrabold tracking-tight text-black whitespace-nowrap">
            Catatan
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0 min-w-0">
          <PWAInstallButton variant="compact" />
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            aria-label="Buka pengaturan dan profil akun"
            title="Profil & Pengaturan Akun"
            className="btn-press h-9 pl-1 pr-2.5 rounded-xl border-2 border-black bg-white hover:bg-[#FDE047] nb-shadow-xs inline-flex items-center gap-2 min-w-0 max-w-[148px]"
          >
            <UserAvatar
              name={user.name}
              avatarUrl={user.avatarUrl}
              className="w-6.5 h-6.5 rounded-lg text-[11px]"
            />
            <span className="hidden min-[360px]:inline text-xs font-extrabold text-black truncate">
              {user.name}
            </span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Desktop Top Workspace Bar */}
        <header className="hidden lg:flex h-[66px] items-center bg-white border-b-2 border-black sticky top-0 z-20">
          <div className="w-full max-w-6xl mx-auto px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-neutral-600 font-semibold">Catatan</span>
              <span className="text-black font-bold" aria-hidden="true">/</span>
              <span className="font-display font-extrabold text-black text-base truncate">{currentNavLabel}</span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <PWAInstallButton variant="header" />

              <div className="h-10 flex items-center gap-1 bg-white border-2 border-black nb-shadow-xs rounded-lg px-1">
                <button
                  type="button"
                  onClick={() => handleChangeMonth(-1)}
                  aria-label="Bulan sebelumnya"
                  className="btn-press w-7 h-7 rounded-md flex items-center justify-center text-black hover:bg-[#FDE047]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-bold font-mono text-black px-2 min-w-[116px] text-center whitespace-nowrap">
                  {formatMonthLabel(selectedMonth)}
                </span>
                <button
                  type="button"
                  onClick={() => handleChangeMonth(1)}
                  aria-label="Bulan berikutnya"
                  className="btn-press w-7 h-7 rounded-md flex items-center justify-center text-black hover:bg-[#FDE047]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                aria-label="Buka pengaturan dan profil akun"
                title="Profil & Pengaturan Akun"
                className="btn-press h-10 pl-1.5 pr-3 rounded-lg bg-white hover:bg-[#FDE047] text-black border-2 border-black nb-shadow-xs inline-flex items-center gap-2 max-w-[200px]"
              >
                <UserAvatar
                  name={user.name}
                  avatarUrl={user.avatarUrl}
                  className="w-6.5 h-6.5 rounded-md text-[11px]"
                />
                <span className="text-xs font-extrabold text-black truncate">
                  {user.name}
                </span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-28 lg:pb-12">
          {activeTab !== 'dashboard' && activeTab !== 'admin' && (
            <div className="lg:hidden mb-5 flex items-center justify-between gap-2 bg-white nb-card-sm rounded-xl px-3.5 py-2">
              <span className="text-xs font-display font-extrabold text-black truncate">{currentNavLabel}</span>
              <div className="h-9 flex items-center gap-1 bg-neutral-100 border-2 border-black rounded-lg px-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleChangeMonth(-1)}
                  aria-label="Bulan sebelumnya"
                  className="btn-press w-7 h-7 rounded-md flex items-center justify-center text-black hover:bg-[#FDE047]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-bold font-mono text-black px-1 min-w-[96px] text-center whitespace-nowrap">
                  {formatMonthLabel(selectedMonth)}
                </span>
                <button
                  type="button"
                  onClick={() => handleChangeMonth(1)}
                  aria-label="Bulan berikutnya"
                  className="btn-press w-7 h-7 rounded-md flex items-center justify-center text-black hover:bg-[#FDE047]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div key={activeTab} className="animate-view-enter">
            {activeTab === 'dashboard' && (
              <DashboardView
                user={user}
                onOpenProfile={() => setProfileModalOpen(true)}
                wallets={state.wallets}
                categories={state.categories}
                transactions={state.transactions}
                budgets={state.budgets}
                goals={state.goals}
                bills={state.bills}
                debts={state.debts}
                hiddenWalletIds={hiddenWalletIds}
                rolloverCategoryIds={rolloverCategoryIds}
                onOpenPaydaySplitter={() => setPaydayModalOpen(true)}
                onOpenSplitBill={() => setSplitBillModalOpen(true)}
                selectedMonth={selectedMonth}
                onChangeMonth={handleChangeMonth}
                hideBalances={hideBalances}
                onTogglePrivacy={togglePrivacy}
                onOpenNewTx={handleOpenNewTx}
                onOpenReceiptScanner={handleOpenReceiptScanner}
                onEditTx={handleEditTx}
                onViewTx={handleViewTx}
                onNavigate={(tab) => {
                  if (tab === 'goals') {
                    setBudgetSection('goals');
                    setActiveTab('budgets');
                  } else if (tab === 'budgets') {
                    setBudgetSection('budgets');
                    setActiveTab('budgets');
                  } else {
                    setActiveTab(tab);
                  }
                }}
                onPayBill={(billId) => {
                  payBill(billId, selectedMonth);
                  showToast({ type: 'success', title: 'Pembayaran tagihan dicatat' });
                }}
                dueRecurringRules={dueRecurringRules}
                onRecordRecurringRule={handleRecordRecurringRule}
                onOpenRecurringRules={() => setRecurringModalOpen(true)}
                backupReminderVisible={backupReminderVisible}
                onOpenBackup={() => setActiveTab('reports')}
                onDismissBackupReminder={() => {
                  dismissBackupReminder(user.id);
                  setBackupReminderDismissedNonce((n) => n + 1);
                }}
              />
            )}

            {activeTab === 'transactions' && (
              <TransactionsView
                transactions={state.transactions}
                wallets={state.wallets}
                categories={state.categories}
                selectedMonth={selectedMonth}
                lastSavedTxNonce={lastSavedTxNonce}
                hideBalances={hideBalances}
                onOpenNewTx={handleOpenNewTx}
                onOpenReceiptScanner={handleOpenReceiptScanner}
                onOpenSplitBill={() => setSplitBillModalOpen(true)}
                onEditTx={handleEditTx}
                onViewTx={handleViewTx}
                onDeleteTx={handleDeleteTx}
                onBulkDeleteTx={handleBulkDeleteTx}
                onBulkUpdateCategory={handleBulkUpdateCategory}
                onManageCategories={() => setCategoryModalOpen(true)}
                onOpenCsvImport={() => setCsvImportModalOpen(true)}
                onOpenRecurring={() => setRecurringModalOpen(true)}
                onOpenSmartRules={() => setSmartRulesModalOpen(true)}
                dueRecurringCount={dueRecurringRules.length}
                activeSmartRulesCount={smartRules.filter((r) => r.active).length}
              />
            )}

            {activeTab === 'wallets' && (
              <WalletsView
                wallets={state.wallets}
                debts={state.debts}
                transactions={state.transactions}
                categories={state.categories}
                hiddenWalletIds={hiddenWalletIds}
                onToggleHideWallet={handleToggleHideWallet}
                hideBalances={hideBalances}
                onTogglePrivacy={togglePrivacy}
                onOpenReports={() => setActiveTab('reports')}
                onAddWallet={(w) => {
                  addWallet(w);
                  showToast({ type: 'success', title: `Dompet "${w.name}" ditambahkan` });
                }}
                onUpdateWallet={(id, patch) => {
                  updateWallet(id, patch);
                  showToast({ type: 'success', title: 'Dompet diperbarui' });
                }}
                onDeleteWallet={(id) => {
                  deleteWallet(id);
                  showToast({ type: 'info', title: 'Dompet dihapus' });
                }}
                onOpenTransfer={(walletId) => handleOpenNewTx('transfer', walletId)}
                onOpenNewTx={handleOpenNewTx}
                onReconcileWallet={handleReconcileWallet}
                onEditTx={handleEditTx}
                onViewTx={handleViewTx}
              />
            )}

            {activeTab === 'budgets' && (
              <BudgetsGoalsView
                budgets={state.budgets}
                goals={state.goals}
                categories={state.categories}
                transactions={state.transactions}
                wallets={state.wallets}
                selectedMonth={selectedMonth}
                hideBalances={hideBalances}
                activeSection={budgetSection}
                onSectionChange={setBudgetSection}
                rolloverCategoryIds={rolloverCategoryIds}
                onToggleRolloverCategory={handleToggleRolloverCategory}
                onOpenPaydaySplitter={() => setPaydayModalOpen(true)}
                onUpsertBudget={(catId, monthKey, limit) => {
                  upsertBudget(catId, monthKey, limit);
                  showToast({ type: 'success', title: 'Batas anggaran disimpan' });
                }}
                onCopyPreviousMonth={(items) => {
                  for (const item of items) {
                    upsertBudget(item.categoryId, selectedMonth, item.limit);
                  }
                  showToast({
                    type: 'success',
                    title: `${items.length} anggaran bulan lalu disalin ke ${formatMonthLabel(selectedMonth)}`,
                  });
                }}
                onDeleteBudget={(id) => {
                  deleteBudget(id);
                  showToast({ type: 'info', title: 'Anggaran dihapus' });
                }}
                onAddCategory={(input) => {
                  const created = addCategory(input);
                  showToast({ type: 'success', title: `Kategori "${created.name}" ditambahkan` });
                  return created;
                }}
                onManageCategories={() => setCategoryModalOpen(true)}
                onAddGoal={(goal) => {
                  addGoal(goal);
                  showToast({ type: 'success', title: `Target "${goal.name}" dibuat` });
                }}
                onUpdateGoal={(id, patch) => {
                  updateGoal(id, patch);
                  showToast({ type: 'success', title: 'Target tabungan diperbarui' });
                }}
                onDepositGoal={(goalId, amount, walletId) => {
                  depositToGoal(goalId, amount, walletId);
                  showToast({ type: 'success', title: 'Setoran tabungan berhasil dicatat' });
                }}
                onWithdrawGoal={handleWithdrawGoal}
                onDeleteGoal={(id) => {
                  deleteGoal(id);
                  showToast({ type: 'info', title: 'Target tabungan dihapus' });
                }}
              />
            )}

            {activeTab === 'bills' && (
              <BillsDebtsView
                bills={state.bills}
                debts={state.debts}
                categories={state.categories}
                wallets={state.wallets}
                selectedMonth={selectedMonth}
                hideBalances={hideBalances}
                onOpenSplitBill={() => setSplitBillModalOpen(true)}
                subscriptions={subscriptions}
                onAddSubscription={handleAddSubscription}
                onUpdateSubscription={handleUpdateSubscription}
                onDeleteSubscription={handleDeleteSubscription}
                onRecordSubscriptionPayment={handleRecordSubscriptionPayment}
                onAddBill={(bill) => {
                  addBill(bill);
                  showToast({ type: 'success', title: `Tagihan "${bill.name}" ditambahkan` });
                }}
                onUpdateBill={(id, patch) => {
                  updateBill(id, patch);
                  showToast({ type: 'success', title: 'Tagihan rutin diperbarui' });
                }}
                onPayBill={(billId) => {
                  payBill(billId, selectedMonth);
                  showToast({ type: 'success', title: 'Pembayaran tagihan dicatat' });
                }}
                onDeleteBill={(id) => {
                  deleteBill(id);
                  showToast({ type: 'info', title: 'Tagihan rutin dihapus' });
                }}
                onAddDebt={(debt) => {
                  addDebt(debt);
                  showToast({
                    type: 'success',
                    title: debt.walletId
                      ? 'Utang/piutang dicatat & saldo dompet disinkronkan'
                      : 'Catatan utang/piutang disimpan',
                  });
                }}
                onUpdateDebt={(id, patch) => {
                  updateDebt(id, patch);
                  showToast({ type: 'success', title: 'Utang/piutang & dompet diperbarui' });
                }}
                onAddDebtPayment={(debtId, payment) => {
                  addDebtPayment(debtId, payment);
                  showToast({ type: 'success', title: 'Cicilan berhasil dicatat' });
                }}
                onDeleteDebtPayment={(debtId, paymentId) => {
                  const { revertedWalletTx } = deleteDebtPayment(debtId, paymentId);
                  showToast({
                    type: 'info',
                    title: revertedWalletTx
                      ? 'Cicilan dihapus & saldo dompet dikembalikan'
                      : 'Riwayat cicilan dihapus',
                  });
                }}
                onToggleDebtPaid={(id) => {
                  toggleDebtPaid(id);
                  showToast({ type: 'success', title: 'Status utang/piutang diperbarui' });
                }}
                onDeleteDebt={(id) => {
                  const { revertedCount } = deleteDebt(id);
                  showToast({
                    type: 'info',
                    title:
                      revertedCount > 0
                        ? 'Catatan dihapus & saldo dompet disesuaikan'
                        : 'Catatan utang/piutang dihapus',
                  });
                }}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView
                user={user}
                state={state}
                transactions={state.transactions}
                categories={state.categories}
                rolloverCategoryIds={rolloverCategoryIds}
                subscriptions={subscriptions}
                selectedMonth={selectedMonth}
                hideBalances={hideBalances}
                onImportState={importState}
                onResetAll={resetAllData}
                onOpenCsvImport={() => setCsvImportModalOpen(true)}
              />
            )}

            {activeTab === 'admin' && isAdmin && (
              <AdminPanelView
                currentUser={user}
                onBack={() => setActiveTab('dashboard')}
                onOpenSettings={() => setProfileModalOpen(true)}
              />
            )}
          </div>

          <footer className="mt-10 pt-6 border-t-2 border-black text-center">
            <a
              href="https://www.instagram.com/angga.alfarizi_/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="By: Angga Alfarizi di Instagram @angga.alfarizi_"
              className="btn-press inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border-2 border-transparent hover:border-black text-xs font-bold text-neutral-600 hover:text-black hover:bg-[#FDE047] transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
              <span>By: Angga Alfarizi</span>
            </a>
          </footer>
        </main>
      </div>

      {/* Floating Catat Button (mobile + desktop) */}
      {activeTab !== 'admin' &&
        !txModalOpen &&
        !detailTx &&
        !scannerModalOpen &&
        !profileModalOpen &&
        !categoryModalOpen &&
        !recurringModalOpen &&
        !smartRulesModalOpen &&
        !csvImportModalOpen &&
        !splitBillModalOpen &&
        !paydayModalOpen &&
        !confirmLogout && (
          <button
            type="button"
            onClick={() => handleOpenNewTx('expense')}
            aria-label="Catat transaksi baru"
            title="Catat Transaksi"
            className="btn-press fixed right-4 bottom-[calc(76px+env(safe-area-inset-bottom))] lg:right-7 lg:bottom-7 z-20 w-12 h-12 lg:w-14 lg:h-14 rounded-2xl bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-sm flex items-center justify-center"
          >
            <Plus className="w-6 h-6 lg:w-7 lg:h-7 stroke-[2.6]" />
          </button>
        )}

      {/* Mobile Bottom Tab Bar (62px + safe area) */}
      <nav
        aria-label="Navigasi Bawah"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t-2 border-black pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-xl mx-auto h-[62px] px-1.5 sm:px-3 grid grid-cols-6 items-center gap-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const badgeCount = item.id === 'bills' ? urgentDueCount : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'budgets') {
                    setBudgetSection('all');
                  }
                  setActiveTab(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`btn-press relative h-[48px] px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] leading-none font-bold border-2 transition-colors ${
                  active
                    ? 'bg-[#FDE047] text-black border-black nb-shadow-xs'
                    : 'border-transparent text-neutral-600 hover:text-black hover:bg-neutral-100'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate max-w-full tracking-tight">{item.shortLabel}</span>
                {badgeCount > 0 && (
                  <span
                    aria-label={`${badgeCount} jatuh tempo`}
                    className="absolute top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FB7185] border border-black text-[9px] font-extrabold text-black inline-flex items-center justify-center"
                  >
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Receipt Scanner Modal */}
      <ReceiptScannerModal
        isOpen={scannerModalOpen}
        onClose={() => setScannerModalOpen(false)}
        categories={state.categories}
        selectedMonth={selectedMonth}
        onApplyResult={handleApplyReceiptScan}
      />

      <TransactionDetailModal
        transaction={detailTx}
        wallets={state.wallets}
        categories={state.categories}
        hideBalances={hideBalances}
        onClose={() => setDetailTx(null)}
        onEdit={(tx) => {
          setDetailTx(null);
          handleEditTx(tx);
        }}
        onDelete={handleDeleteTx}
      />

      {/* Add / Edit Transaction Modal */}
      <TransactionModal
        isOpen={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setTxPrefill(null);
        }}
        wallets={state.wallets}
        categories={state.categories}
        initialTransaction={editingTx}
        defaultType={txModalType}
        prefillData={txPrefill}
        onOpenReceiptScanner={handleOpenReceiptScanner}
        onSave={handleSaveTx}
        onSaveSplit={handleSaveSplitTx}
        onDelete={handleDeleteTx}
        templates={templates}
        existingEventTags={listAllEventTags(state.transactions)}
        onSaveTemplate={handleSaveTemplate}
        onDeleteTemplate={handleDeleteTemplate}
        smartRules={smartRules}
        onOpenSmartRules={() => {
          setTxModalOpen(false);
          setSmartRulesModalOpen(true);
        }}
        onAddCategory={(input) => {
          const created = addCategory(input);
          showToast({ type: 'success', title: `Kategori "${created.name}" ditambahkan` });
          return created;
        }}
        onQuickCreateWallet={(name) =>
          addWallet({
            name,
            type: 'cash',
            balance: 0,
            icon: 'wallet',
            color: '#059669',
          })
        }
      />

      <SplitBillModal
        isOpen={splitBillModalOpen}
        onClose={() => setSplitBillModalOpen(false)}
        wallets={state.wallets}
        categories={state.categories}
        hideBalances={hideBalances}
        onApplySplitBill={handleApplySplitBill}
      />

      <PaydaySplitterModal
        isOpen={paydayModalOpen}
        onClose={() => setPaydayModalOpen(false)}
        wallets={state.wallets}
        categories={state.categories}
        goals={state.goals}
        hideBalances={hideBalances}
        onApplyPaydaySplit={handleApplyPaydaySplit}
      />

      <CategoryModal
        isOpen={categoryModalOpen}
        categories={state.categories}
        onClose={() => setCategoryModalOpen(false)}
        onAddCategory={(input) => {
          const created = addCategory(input);
          showToast({ type: 'success', title: `Kategori "${created.name}" ditambahkan` });
          return created;
        }}
        onUpdateCategory={(id, patch) => {
          updateCategory(id, patch);
          showToast({ type: 'success', title: 'Kategori diperbarui' });
        }}
        onDeleteCategory={(id) => {
          deleteCategory(id);
          showToast({ type: 'info', title: 'Kategori dihapus' });
        }}
      />

      <RecurringRulesModal
        isOpen={recurringModalOpen}
        onClose={() => setRecurringModalOpen(false)}
        rules={recurringRules}
        wallets={state.wallets}
        categories={state.categories}
        hideBalances={hideBalances}
        onAddRule={(input) => {
          const next = addRecurringRule(user.id, input);
          setRecurringRules(next);
          showToast({ type: 'success', title: `Jadwal rutin "${input.title}" ditambahkan` });
        }}
        onToggleRuleActive={(id, active) => {
          setRecurringRules(updateRecurringRule(user.id, id, { active }));
        }}
        onDeleteRule={(id) => {
          setRecurringRules(deleteRecurringRule(user.id, id));
          showToast({ type: 'info', title: 'Jadwal rutin dihapus' });
        }}
        onRecordRuleNow={handleRecordRecurringRule}
      />

      <SmartRulesModal
        isOpen={smartRulesModalOpen}
        onClose={() => setSmartRulesModalOpen(false)}
        rules={smartRules}
        categories={state.categories}
        wallets={state.wallets}
        onAddRule={handleAddSmartRule}
        onUpdateRule={handleUpdateSmartRule}
        onDeleteRule={handleDeleteSmartRule}
      />

      <CsvImportModal
        isOpen={csvImportModalOpen}
        onClose={() => setCsvImportModalOpen(false)}
        wallets={state.wallets}
        categories={state.categories}
        smartRules={smartRules}
        onImportTransactions={handleImportCsvTransactions}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        user={user}
        walletCount={state.wallets.length}
        transactionCount={state.transactions.length}
        onClose={() => setProfileModalOpen(false)}
        onUpdateUser={onUpdateUser}
        onImportState={(nextState) => {
          importState(nextState);
          showToast({ type: 'success', title: 'Data berhasil disalin ke akun' });
        }}
        onOpenAdmin={isAdmin ? () => setActiveTab('admin') : undefined}
        onUpgradeToGoogle={isGuest ? onUpgradeToGoogle : undefined}
        onRequestLogout={() => {
          setProfileModalOpen(false);
          setConfirmLogout(true);
        }}
        onDeleteAccount={onDeleteAccount}
        onLockApp={() => {
          clearSessionPinUnlocked(user.id);
          setPinUnlocked(false);
        }}
      />

      <ConfirmDialog
        isOpen={confirmLogout}
        title={isGuest ? 'Keluar dari Mode Tamu?' : 'Keluar dari Akun?'}
        description={
          isGuest
            ? 'Data keuangan Anda tetap tersimpan di browser ini dan akan muncul kembali saat Anda membuka Mode Tamu lagi.'
            : `Anda yakin ingin keluar dari akun "${user.name}"?`
        }
        confirmLabel="Ya, Keluar"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          onLogout();
        }}
      />
    </div>
  );
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [cloudHideBalances, setCloudHideBalances] = useState<boolean | undefined>(undefined);
  const [fatalAuthError, setFatalAuthError] = useState<Error | null>(null);
  const [offlineRetryMessage, setOfflineRetryMessage] = useState<string | null>(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [transitionMessage, setTransitionMessage] = useState<{
    title: string;
    subtitle: string;
    accent?: 'emerald' | 'yellow' | 'sky';
  } | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  if (fatalAuthError) {
    throw fatalAuthError;
  }

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let active = true;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (!active) return;

      if (firebaseUser) {
        const expectedUid = firebaseUser.uid;
        clearGuestSession();
        setOfflineRetryMessage(null);
        try {
          const cloudUser = await ensureCloudUserProfile(firebaseUser);
          if (!active || auth.currentUser?.uid !== expectedUid) return;
          setOfflineRetryMessage(null);
          setCurrentUser(cloudUser);
          setAuthReady(true);

          unsubProfile = subscribeCloudUserProfile(
            expectedUid,
            firebaseUser.email || cloudUser.identifier,
            (nextProfile, hide) => {
              if (!active || auth.currentUser?.uid !== expectedUid) return;
              setCurrentUser(nextProfile);
              setCloudHideBalances(hide);
            }
          );
        } catch (err) {
          if (!active) return;
          if (isTransientOfflineError(err)) {
            setOfflineRetryMessage(
              'Koneksi ke server database gagal atau belum aktif. Pastikan internet lancar, lalu coba hubungkan ulang.'
            );
            setAuthReady(true);
            return;
          }
          setFatalAuthError(err instanceof Error ? err : new Error(String(err)));
        }
      } else {
        setOfflineRetryMessage(null);
        setCloudHideBalances(undefined);
        const guestUser = getStoredGuestUser();
        setCurrentUser(guestUser);
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubAuth();
      if (unsubProfile) {
        unsubProfile();
      }
    };
  }, [retryNonce]);

  const handleAuthenticated = (user: AuthUser) => {
    if (auth.currentUser?.uid !== user.id) return;
    clearGuestSession();
    setOfflineRetryMessage(null);
    setCurrentUser(user);
  };

  const handleEnterGuest = () => {
    setOfflineRetryMessage(null);
    setTransitionMessage({
      title: 'Menyiapkan Mode Tamu...',
      subtitle: 'Membuka ruang kerja lokal tanpa login Google',
      accent: 'sky',
    });
    const guest = createGuestUser();
    window.setTimeout(() => {
      setCurrentUser(guest);
      setTransitionMessage(null);
    }, 480);
  };

  const handleUpgradeToGoogle = async () => {
    const credential = await signInWithPopup(auth, googleProvider);
    const cloudUser = await ensureCloudUserProfile(credential.user);
    clearGuestSession();
    setOfflineRetryMessage(null);
    setCurrentUser(cloudUser);
  };

  const handleUpdateUser = (updatedUser: AuthUser) => {
    if (isGuestUser(updatedUser)) {
      setCurrentUser(updatedUser);
      return;
    }
    if (auth.currentUser?.uid !== updatedUser.id) return;
    setCurrentUser(updatedUser);
  };

  const handleLogout = async () => {
    setOfflineRetryMessage(null);
    setCloudHideBalances(undefined);
    clearGuestSession();
    setCurrentUser(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const handleDeleteAccount = async () => {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) {
      throw new Error('Sesi akun tidak ditemukan. Silakan masuk ulang terlebih dahulu.');
    }

    const lastSignInMs = firebaseUser.metadata.lastSignInTime
      ? new Date(firebaseUser.metadata.lastSignInTime).getTime()
      : 0;
    const isFreshLogin = lastSignInMs > 0 && Date.now() - lastSignInMs < 3 * 60 * 1000;

    if (!isFreshLogin) {
      try {
        await reauthenticateWithPopup(firebaseUser, googleProvider);
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/popup-closed-by-user') {
          throw new Error('Verifikasi Google dibatalkan sebelum penghapusan akun dimulai.');
        }
        throw new Error('Gagal memverifikasi ulang akun Google Anda sebelum penghapusan.');
      }
    }

    setIsDeletingAccount(true);
    try {
      await deleteOwnCloudAccount(firebaseUser.uid);
      clearLocalUserArtifacts(firebaseUser.uid, firebaseUser.email || undefined);

      try {
        await deleteUser(firebaseUser);
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/requires-recent-login') {
          await reauthenticateWithPopup(firebaseUser, googleProvider);
          await deleteUser(firebaseUser);
        } else {
          throw err;
        }
      }

      setOfflineRetryMessage(null);
      setCloudHideBalances(undefined);
      setCurrentUser(null);
    } catch (err) {
      setIsDeletingAccount(false);
      throw err instanceof Error
        ? err
        : new Error('Gagal menghapus akun secara permanen. Silakan coba lagi.');
    }
    setIsDeletingAccount(false);
  };

  return (
    <>
      {!authReady || isDeletingAccount || transitionMessage ? (
        <LoadingScreen
          title={
            isDeletingAccount
              ? 'Menghapus Akun Secara Permanen...'
              : transitionMessage?.title || 'Menghubungkan Catatan...'
          }
          subtitle={
            isDeletingAccount
              ? 'Membersihkan seluruh dompet, transaksi, dan profil Anda'
              : transitionMessage?.subtitle ||
                'Memeriksa sesi akun dan menyiapkan ruang kerja keuangan Anda'
          }
          accent={isDeletingAccount ? 'yellow' : transitionMessage?.accent || 'emerald'}
        />
      ) : offlineRetryMessage && !currentUser ? (
        <div className="min-h-screen bg-white flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white nb-card rounded-xl p-6 space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-base font-extrabold text-black">
                Tidak Dapat Terhubung ke Server
              </h2>
              <p className="text-xs text-neutral-700 leading-relaxed">
                {offlineRetryMessage}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  void handleLogout();
                }}
                className="btn-press px-4 py-2 rounded-lg border-2 border-black bg-white text-black hover:bg-neutral-100 text-xs font-bold nb-shadow-xs"
              >
                Keluar
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthReady(false);
                  setOfflineRetryMessage(null);
                  setRetryNonce((n) => n + 1);
                }}
                className="btn-press px-4 py-2 rounded-lg bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-xs font-extrabold"
              >
                Coba Hubungkan Ulang
              </button>
            </div>
          </div>
        </div>
      ) : !currentUser ? (
        <AuthView
          onAuthenticated={handleAuthenticated}
          onEnterGuest={handleEnterGuest}
        />
      ) : currentUser.disabled && !isAdminUser(currentUser) ? (
        <div className="min-h-screen bg-white flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white nb-card rounded-xl p-6 space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-base font-extrabold text-rose-700">
                Akses Akun Dinonaktifkan
              </h2>
              <p className="text-xs text-neutral-700 leading-relaxed">
                Akun <strong>{currentUser.identifier}</strong> sedang dinonaktifkan sementara oleh pengelola Catatan. Anda dapat keluar atau menghapus akun ini secara permanen.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  void handleDeleteAccount().catch(() => {
                    // user canceled popup
                  });
                }}
                className="btn-press px-4 py-2 rounded-lg border-2 border-black bg-[#FB7185] text-black hover:bg-rose-400 text-xs font-extrabold nb-shadow-xs"
              >
                Hapus Akun Permanen
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleLogout();
                }}
                className="btn-press px-4 py-2 rounded-lg border-2 border-black bg-black text-white text-xs font-bold nb-shadow-xs"
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      ) : (
        <AuthenticatedWorkspace
          key={currentUser.id}
          user={currentUser}
          cloudHideBalances={cloudHideBalances}
          onUpdateUser={handleUpdateUser}
          onUpgradeToGoogle={handleUpgradeToGoogle}
          onLogout={() => {
            void handleLogout();
          }}
          onDeleteAccount={handleDeleteAccount}
        />
      )}
      <OfflineIndicator />
    </>
  );
}
