import { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  ListOrdered,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  ScanLine,
  Search,
  SlidersHorizontal,
  Square,
  Tags,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { Category, Transaction, TransactionSortBy, TransactionType, Wallet } from '../types/finance';
import {
  filterTransactions,
  formatDateId,
  formatMonthLabel,
  formatRupiah,
  getRelativeDateLabel,
  resolveDisplayTime,
  transactionsToCsv,
} from '../utils/finance';
import { extractEventTagsFromNote, listAllEventTags } from '../utils/proFeatures';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmDialog } from './ConfirmDialog';

interface TransactionsViewProps {
  transactions: Transaction[];
  wallets: Wallet[];
  categories: Category[];
  selectedMonth: string;
  lastSavedTxNonce?: number;
  hideBalances: boolean;
  onOpenNewTx: (type?: TransactionType) => void;
  onOpenReceiptScanner?: () => void;
  onViewTx?: (tx: Transaction) => void;
  onEditTx: (tx: Transaction) => void;
  onDeleteTx: (id: string) => void;
  onBulkDeleteTx?: (ids: string[]) => void;
  onBulkUpdateCategory?: (ids: string[], categoryId: string) => void;
  onManageCategories?: () => void;
  onOpenCsvImport?: () => void;
  onOpenRecurring?: () => void;
  onOpenSplitBill?: () => void;
  onOpenSmartRules?: () => void;
  dueRecurringCount?: number;
  activeSmartRulesCount?: number;
}

export function TransactionsView({
  transactions,
  wallets,
  categories,
  selectedMonth,
  lastSavedTxNonce,
  hideBalances,
  onOpenNewTx,
  onOpenReceiptScanner,
  onViewTx,
  onEditTx,
  onDeleteTx,
  onBulkDeleteTx,
  onBulkUpdateCategory,
  onManageCategories,
  onOpenCsvImport,
  onOpenRecurring,
  onOpenSplitBill,
  onOpenSmartRules,
  dueRecurringCount = 0,
  activeSmartRulesCount = 0,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'all'>('all');
  const [walletFilter, setWalletFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [eventTagFilter, setEventTagFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>(selectedMonth);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<TransactionSortBy>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkCategoryId, setBulkCategoryId] = useState('');
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  useEffect(() => {
    setMonthFilter(selectedMonth);
  }, [selectedMonth]);

  useEffect(() => {
    if (!lastSavedTxNonce) return;
    setSearch('');
    setTypeFilter('all');
    setWalletFilter('all');
    setCategoryFilter('all');
    setEventTagFilter('all');
    setStartDate('');
    setEndDate('');
    setSortBy('newest');
    setMonthFilter(selectedMonth);
  }, [lastSavedTxNonce, selectedMonth]);

  const allEventTags = useMemo(() => listAllEventTags(transactions), [transactions]);

  const monthOptions = useMemo(() => {
    const keys = new Set<string>([selectedMonth]);
    for (const tx of transactions) {
      keys.add(tx.date.slice(0, 7));
    }
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [transactions, selectedMonth]);

  const filtered = useMemo(() => {
    const base = filterTransactions(transactions, {
      search,
      type: typeFilter,
      walletId: walletFilter,
      categoryId: categoryFilter,
      monthKey: monthFilter,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      sortBy,
    });
    if (eventTagFilter === 'all') return base;
    const targetLower = eventTagFilter.toLowerCase();
    return base.filter((tx) =>
      extractEventTagsFromNote(tx.note).some((t) => t.toLowerCase() === targetLower)
    );
  }, [
    transactions,
    search,
    typeFilter,
    walletFilter,
    categoryFilter,
    eventTagFilter,
    monthFilter,
    startDate,
    endDate,
    sortBy,
  ]);

  const isAmountSort = sortBy === 'highest' || sortBy === 'lowest';

  const groupedByDate = useMemo(() => {
    if (isAmountSort) return [];
    const groups: Array<{
      date: string;
      label: string;
      items: Transaction[];
      net: number;
    }> = [];
    for (const tx of filtered) {
      const signed = tx.type === 'income' ? tx.amount : tx.type === 'expense' ? -tx.amount : 0;
      const existing = groups.find((g) => g.date === tx.date);
      if (existing) {
        existing.items.push(tx);
        existing.net += signed;
      } else {
        groups.push({
          date: tx.date,
          label: getRelativeDateLabel(tx.date),
          items: [tx],
          net: signed,
        });
      }
    }
    return groups;
  }, [filtered, isAmountSort]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      if (tx.type === 'expense') expense += tx.amount;
    }
    return { income, expense };
  }, [filtered]);

  const activeDetailFilterCount =
    (monthFilter !== selectedMonth ? 1 : 0) +
    (walletFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (startDate !== '' ? 1 : 0) +
    (endDate !== '' ? 1 : 0) +
    (sortBy !== 'newest' ? 1 : 0);

  const hasActiveFilter =
    search.trim() !== '' ||
    typeFilter !== 'all' ||
    eventTagFilter !== 'all' ||
    activeDetailFilterCount > 0;

  const walletMap = new Map(wallets.map((w) => [w.id, w]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const handleResetFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setWalletFilter('all');
    setCategoryFilter('all');
    setEventTagFilter('all');
    setMonthFilter(selectedMonth);
    setStartDate('');
    setEndDate('');
    setSortBy('newest');
  };

  const handleExportCsv = () => {
    const csv = transactionsToCsv(filtered, wallets, categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `anggafinance-transaksi-${monthFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleSelectTx = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedVisibleIds = useMemo(
    () => filtered.filter((tx) => selectedIds.has(tx.id)).map((tx) => tx.id),
    [filtered, selectedIds]
  );

  const selectedNonTransferIds = useMemo(
    () =>
      filtered
        .filter((tx) => selectedIds.has(tx.id) && tx.type !== 'transfer')
        .map((tx) => tx.id),
    [filtered, selectedIds]
  );

  const renderTransactionRow = (tx: Transaction, includeDateInMeta = false) => {
    const cat = categoryMap.get(tx.categoryId);
    const wallet = walletMap.get(tx.walletId);
    const toWallet = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
    const isIncome = tx.type === 'income';
    const isTransfer = tx.type === 'transfer';
    const timeStr = resolveDisplayTime(tx.time, tx.createdAt);
    const isSelected = selectedIds.has(tx.id);

    return (
      <div
        key={tx.id}
        className={`flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 transition-colors ${
          selectMode && isSelected ? 'bg-[#FEF9C3]' : 'hover:bg-[#FEF9C3]/50'
        }`}
      >
        {selectMode && (
          <button
            type="button"
            onClick={() => toggleSelectTx(tx.id)}
            aria-label={isSelected ? 'Batal pilih transaksi' : 'Pilih transaksi'}
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-black"
          >
            {isSelected ? (
              <CheckSquare className="w-5 h-5 text-black fill-[#FDE047]" />
            ) : (
              <Square className="w-5 h-5 text-neutral-500" />
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => (selectMode ? toggleSelectTx(tx.id) : onViewTx ? onViewTx(tx) : onEditTx(tx))}
          className="flex items-center gap-3 min-w-0 flex-1 text-left focus:outline-none"
        >
          <span
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border-2 border-black flex items-center justify-center text-white shrink-0"
            style={{
              backgroundColor: isTransfer ? '#0284C7' : cat?.color ?? '#64748B',
            }}
          >
            <CategoryIcon
              icon={isTransfer ? 'arrow-left-right' : cat?.icon ?? 'more-horizontal'}
              className="w-4 h-4"
            />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-bold text-black truncate">
              {tx.note || (isTransfer ? 'Transfer Antar Dompet' : cat?.name ?? 'Transaksi')}
            </div>
            <div className="text-[11px] sm:text-xs font-medium text-neutral-600 mt-0.5 flex items-center gap-1.5 min-w-0">
              {includeDateInMeta && (
                <>
                  <span className="font-bold text-black shrink-0">
                    {formatDateId(tx.date)}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              {timeStr && (
                <>
                  <span className="font-mono font-bold tabular-nums text-black shrink-0">
                    {timeStr}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="truncate">
                {isTransfer
                  ? `${wallet?.name ?? '-'} → ${toWallet?.name ?? '-'}`
                  : `${cat?.name ?? '-'} · ${wallet?.name ?? '-'}`}
              </span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <span
            className={`min-w-[84px] sm:min-w-[104px] text-xs sm:text-sm font-extrabold tabular-nums font-mono text-right ${
              isIncome
                ? 'text-emerald-700'
                : isTransfer
                ? 'text-sky-700'
                : 'text-rose-600'
            }`}
          >
            {isIncome ? '+' : isTransfer ? '' : '-'}
            {formatRupiah(tx.amount, hideBalances)}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEditTx(tx)}
              aria-label={`Ubah transaksi ${tx.note || tx.id}`}
              title="Ubah"
              className="btn-press w-8 h-8 rounded-lg border-2 border-transparent hover:border-black hover:bg-[#FDE047] hover:text-black flex items-center justify-center text-neutral-600"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(tx)}
              aria-label={`Hapus transaksi ${tx.note || tx.id}`}
              title="Hapus"
              className="btn-press w-8 h-8 rounded-lg border-2 border-transparent hover:border-black hover:bg-[#FB7185] hover:text-black flex items-center justify-center text-neutral-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
        <div className="flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-[#FDE047] text-black border-2 border-black nb-shadow-xs flex items-center justify-center shrink-0">
            <ListOrdered className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-xl font-display font-extrabold text-black">Riwayat Transaksi</h1>
            <p className="text-sm font-medium text-neutral-600 mt-0.5">
              Kelola, saring, dan ekspor seluruh catatan transaksi per tanggal
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
          {onOpenRecurring && (
            <button
              type="button"
              onClick={onOpenRecurring}
              className="btn-press relative h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl border-2 border-black bg-white text-black hover:bg-[#FDE047] nb-shadow-xs text-xs sm:text-sm font-bold whitespace-nowrap"
            >
              <Repeat className="w-4 h-4" />
              <span>Jadwal Rutin</span>
              {dueRecurringCount > 0 && (
                <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FB7185] border border-black text-[10px] font-extrabold text-black inline-flex items-center justify-center">
                  {dueRecurringCount}
                </span>
              )}
            </button>
          )}
          {onOpenSmartRules && (
            <button
              type="button"
              onClick={onOpenSmartRules}
              className="btn-press h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl border-2 border-black bg-white text-black hover:bg-[#FDE047] nb-shadow-xs text-xs sm:text-sm font-bold whitespace-nowrap"
            >
              <Wand2 className="w-4 h-4" />
              <span>
                Aturan Otomatis{activeSmartRulesCount > 0 ? ` (${activeSmartRulesCount})` : ''}
              </span>
            </button>
          )}
          {onManageCategories && (
            <button
              type="button"
              onClick={onManageCategories}
              className="btn-press h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl border-2 border-black bg-white text-black hover:bg-[#FDE047] nb-shadow-xs text-xs sm:text-sm font-bold whitespace-nowrap"
            >
              <Tags className="w-4 h-4" />
              <span>Kategori</span>
            </button>
          )}
          {onOpenCsvImport && (
            <button
              type="button"
              onClick={onOpenCsvImport}
              className="btn-press h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl border-2 border-black bg-white text-black hover:bg-[#38BDF8] nb-shadow-xs text-xs sm:text-sm font-bold whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Impor CSV</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-press h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl border-2 border-black bg-white text-black hover:bg-[#FDE047] nb-shadow-xs text-xs sm:text-sm font-bold whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor CSV</span>
          </button>
          {onOpenReceiptScanner && (
            <button
              type="button"
              onClick={onOpenReceiptScanner}
              className="btn-press h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-[#FDE047] hover:bg-yellow-300 text-black border-2 border-black nb-shadow-xs text-xs sm:text-sm font-extrabold whitespace-nowrap"
            >
              <ScanLine className="w-4 h-4" />
              <span>Scan Struk</span>
            </button>
          )}
          {onOpenSplitBill && (
            <button
              type="button"
              onClick={onOpenSplitBill}
              className="btn-press h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-[#38BDF8] hover:bg-sky-300 text-black border-2 border-black nb-shadow-xs text-xs sm:text-sm font-extrabold whitespace-nowrap"
            >
              <Users className="w-4 h-4" />
              <span>Patungan</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenNewTx('expense')}
            className="btn-press h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-xs sm:text-sm font-extrabold whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Catat Baru</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white nb-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-black absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Cari catatan transaksi"
              placeholder="Cari catatan transaksi (mis. Gaji, Kopi, Listrik)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-10 pr-4 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl focus:outline-none focus:bg-[#FFFBEB]"
            />
          </div>

          <div className="h-11 grid grid-cols-4 sm:flex items-center gap-1 p-1 bg-neutral-100 border-2 border-black rounded-xl shrink-0">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'expense', label: 'Keluar', desktopLabel: 'Pengeluaran' },
                { id: 'income', label: 'Masuk', desktopLabel: 'Pemasukan' },
                { id: 'transfer', label: 'Transfer' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`btn-press h-full px-2 sm:px-3 rounded-lg text-xs font-bold whitespace-nowrap text-center flex items-center justify-center ${
                  typeFilter === tab.id
                    ? 'bg-[#FDE047] text-black border-2 border-black font-extrabold'
                    : 'text-neutral-700 hover:text-black border-2 border-transparent'
                }`}
              >
                {'desktopLabel' in tab ? (
                  <>
                    <span className="sm:hidden">{tab.label}</span>
                    <span className="hidden sm:inline">{tab.desktopLabel}</span>
                  </>
                ) : (
                  tab.label
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Toggle untuk Filter Lanjutan */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            aria-controls="transactions-advanced-filters"
            className="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-black bg-white text-black hover:bg-[#FDE047] nb-shadow-xs text-xs font-bold whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              Filter Lanjutan{activeDetailFilterCount > 0 ? ` (${activeDetailFilterCount})` : ''}
            </span>
            {filtersOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <span className="text-[11px] font-bold text-neutral-600">
            Periode: {monthFilter === 'all' ? 'Semua Bulan' : formatMonthLabel(monthFilter)}
          </span>
        </div>

        {allEventTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 mr-1">
              Label Acara:
            </span>
            <button
              type="button"
              onClick={() => setEventTagFilter('all')}
              className={`px-2.5 py-1 rounded-lg border-2 text-xs font-bold whitespace-nowrap ${
                eventTagFilter === 'all'
                  ? 'bg-[#FDE047] text-black border-black font-extrabold'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
              }`}
            >
              Semua
            </button>
            {allEventTags.map((tag) => {
              const active = eventTagFilter.toLowerCase() === tag.toLowerCase();
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    setEventTagFilter(active ? 'all' : tag);
                    if (!active && monthFilter !== 'all') {
                      setMonthFilter('all');
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg border-2 text-xs font-bold whitespace-nowrap ${
                    active
                      ? 'bg-black text-[#FDE047] border-black font-extrabold'
                      : 'bg-white text-black border-black hover:bg-[#FEF9C3]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        )}

        {filtersOpen && (
          <div
            id="transactions-advanced-filters"
            className="animate-reveal space-y-3 pt-3 border-t-2 border-black"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              <div>
                <label htmlFor="filter-month" className="block text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 mb-1">
                  Periode Bulan
                </label>
                <select
                  id="filter-month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="w-full h-10 px-3 text-xs sm:text-sm bg-white border-2 border-black rounded-xl text-black font-semibold focus:outline-none focus:bg-[#FFFBEB]"
                >
                  <option value="all">Semua Bulan</option>
                  {monthOptions.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-wallet" className="block text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 mb-1">
                  Dompet / Rekening
                </label>
                <select
                  id="filter-wallet"
                  value={walletFilter}
                  onChange={(e) => setWalletFilter(e.target.value)}
                  className="w-full h-10 px-3 text-xs sm:text-sm bg-white border-2 border-black rounded-xl text-black font-semibold focus:outline-none focus:bg-[#FFFBEB]"
                >
                  <option value="all">Semua Dompet</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-category" className="block text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 mb-1">
                  Kategori
                </label>
                <select
                  id="filter-category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full h-10 px-3 text-xs sm:text-sm bg-white border-2 border-black rounded-xl text-black font-semibold focus:outline-none focus:bg-[#FFFBEB]"
                >
                  <option value="all">Semua Kategori</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Date Range & Sort Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              <div>
                <label htmlFor="filter-start-date" className="block text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 mb-1">
                  Dari Tanggal
                </label>
                <input
                  id="filter-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (e.target.value && monthFilter !== 'all' && !e.target.value.startsWith(monthFilter)) {
                      setMonthFilter('all');
                    }
                  }}
                  className="w-full h-10 px-3 text-xs sm:text-sm bg-white border-2 border-black rounded-xl text-black font-semibold focus:outline-none focus:bg-[#FFFBEB]"
                />
              </div>
              <div>
                <label htmlFor="filter-end-date" className="block text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 mb-1">
                  Sampai Tanggal
                </label>
                <input
                  id="filter-end-date"
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    if (e.target.value && monthFilter !== 'all' && !e.target.value.startsWith(monthFilter)) {
                      setMonthFilter('all');
                    }
                  }}
                  className="w-full h-10 px-3 text-xs sm:text-sm bg-white border-2 border-black rounded-xl text-black font-semibold focus:outline-none focus:bg-[#FFFBEB]"
                />
              </div>
              <div>
                <label htmlFor="filter-sort" className="block text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 mb-1">
                  Urutkan
                </label>
                <select
                  id="filter-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as TransactionSortBy)}
                  className="w-full h-10 px-3 text-xs sm:text-sm bg-white border-2 border-black rounded-xl text-black font-semibold focus:outline-none focus:bg-[#FFFBEB]"
                >
                  <option value="newest">Terbaru</option>
                  <option value="oldest">Terlama</option>
                  <option value="highest">Nominal Terbesar</option>
                  <option value="lowest">Nominal Terkecil</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Summary strip */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t-2 border-black text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-black font-bold tabular-nums">
              {filtered.length} transaksi
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn-press inline-flex items-center gap-1 px-2 py-0.5 rounded-md border-2 border-black bg-[#FDE047] text-black font-extrabold"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
            {(onBulkDeleteTx || onBulkUpdateCategory) && filtered.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectMode((prev) => {
                    const next = !prev;
                    if (!next) setSelectedIds(new Set());
                    else if (!bulkCategoryId && categories.length > 0) {
                      setBulkCategoryId(categories.find((c) => c.type === 'expense')?.id || categories[0].id);
                    }
                    return next;
                  });
                }}
                className={`btn-press inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border-2 border-black font-extrabold ${
                  selectMode ? 'bg-black text-[#FDE047]' : 'bg-white text-black hover:bg-[#FDE047]'
                }`}
              >
                <CheckSquare className="w-3 h-3" />
                <span>{selectMode ? 'Selesai Pilih' : 'Pilih Banyak'}</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums font-mono">
            <span className="text-emerald-700 font-extrabold">
              +{formatRupiah(totals.income, hideBalances)}
            </span>
            <span className="text-rose-600 font-extrabold">
              -{formatRupiah(totals.expense, hideBalances)}
            </span>
          </div>
        </div>

        {selectMode && filtered.length > 0 && (
          <div className="animate-reveal rounded-xl border-2 border-black bg-[#FEF9C3] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (selectedVisibleIds.length === filtered.length) {
                    setSelectedIds(new Set());
                  } else {
                    setSelectedIds(new Set(filtered.map((t) => t.id)));
                  }
                }}
                className="btn-press px-2.5 py-1 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] font-extrabold text-black"
              >
                {selectedVisibleIds.length === filtered.length ? 'Batal Pilih Semua' : `Pilih Semua (${filtered.length})`}
              </button>
              <span className="font-extrabold text-black tabular-nums">
                {selectedVisibleIds.length} dipilih
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onBulkUpdateCategory && selectedNonTransferIds.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Pilih kategori tujuan"
                    value={bulkCategoryId}
                    onChange={(e) => setBulkCategoryId(e.target.value)}
                    className="h-8 px-2 text-xs font-bold text-black bg-white border-2 border-black rounded-lg max-w-[160px]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!bulkCategoryId}
                    onClick={() => {
                      onBulkUpdateCategory(selectedNonTransferIds, bulkCategoryId);
                      setSelectedIds(new Set());
                      setSelectMode(false);
                    }}
                    className="btn-press h-8 px-2.5 rounded-lg border-2 border-black bg-[#34D399] hover:bg-[#10B981] font-extrabold text-black"
                  >
                    Pindah Kategori
                  </button>
                </div>
              )}

              {onBulkDeleteTx && selectedVisibleIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(true)}
                  className="btn-press h-8 px-3 rounded-lg border-2 border-black bg-[#FB7185] hover:bg-rose-400 font-extrabold text-black inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus ({selectedVisibleIds.length})</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Transactions List */}
      <div className="bg-white nb-card rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="text-sm font-bold text-neutral-700">
              Tidak ada transaksi yang cocok dengan filter saat ini.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTypeFilter('all');
                setWalletFilter('all');
                setCategoryFilter('all');
                setMonthFilter('all');
                setStartDate('');
                setEndDate('');
                setSortBy('newest');
              }}
              className="btn-press px-4 py-2 rounded-xl border-2 border-black bg-[#FDE047] hover:bg-yellow-300 text-black nb-shadow-xs text-xs font-extrabold"
            >
              Tampilkan Semua Bulan &amp; Reset Filter
            </button>
          </div>
        ) : isAmountSort ? (
          <div>
            <div className="px-4 sm:px-6 py-2.5 bg-[#FEF9C3] border-b-2 border-black flex items-center justify-between gap-2 text-[11px]">
              <span className="font-extrabold text-black tracking-wide uppercase">
                {sortBy === 'highest' ? 'Diurutkan: Nominal Terbesar' : 'Diurutkan: Nominal Terkecil'}
              </span>
              <span className="text-black font-bold tabular-nums">
                {filtered.length} item
              </span>
            </div>
            <div className="divide-y-2 divide-neutral-200">
              {filtered.map((tx) => renderTransactionRow(tx, true))}
            </div>
          </div>
        ) : (
          <div>
            {groupedByDate.map((group) => (
              <section key={group.date} aria-label={group.label}>
                <div className="px-4 sm:px-6 py-2.5 bg-[#FEF9C3]/75 border-y-2 first:border-t-0 border-black flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-extrabold text-black tracking-wide uppercase">
                    {group.label}
                  </span>
                  <div className="flex items-center gap-2.5 tabular-nums font-mono">
                    <span className="text-neutral-700 font-sans font-bold">
                      {group.items.length} item
                    </span>
                    {group.net !== 0 && (
                      <span
                        className={`font-extrabold ${
                          group.net > 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {group.net > 0 ? '+' : ''}
                        {formatRupiah(group.net, hideBalances)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="divide-y-2 divide-neutral-200">
                  {group.items.map((tx) => renderTransactionRow(tx, false))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Hapus Transaksi?"
        description={
          deleteTarget
            ? `Anda yakin ingin menghapus transaksi "${
                deleteTarget.note || categoryMap.get(deleteTarget.categoryId)?.name || 'Transaksi'
              }" sebesar ${formatRupiah(deleteTarget.amount, hideBalances)}? Saldo dompet terkait akan diperbarui otomatis.`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteTx(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />

      <ConfirmDialog
        isOpen={confirmBulkDelete}
        title={`Hapus ${selectedVisibleIds.length} Transaksi Terpilih?`}
        description={`Semua ${selectedVisibleIds.length} transaksi yang dipilih akan dihapus dan saldo dompet terkait disesuaikan otomatis.`}
        confirmLabel={`Ya, Hapus ${selectedVisibleIds.length}`}
        onCancel={() => setConfirmBulkDelete(false)}
        onConfirm={() => {
          onBulkDeleteTx?.(selectedVisibleIds);
          setConfirmBulkDelete(false);
          setSelectedIds(new Set());
          setSelectMode(false);
        }}
      />
    </div>
  );
}
