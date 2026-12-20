import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import {
  Category,
  DebtRecord,
  IconKey,
  Transaction,
  TransactionType,
  Wallet,
  WalletType,
} from '../types/finance';
import {
  formatDateId,
  formatRupiah,
  maskAccountNumber,
  parseThousandDigits,
  resolveDisplayTime,
} from '../utils/finance';
import { computeNetWorthSnapshot } from '../utils/proFeatures';
import { CategoryIcon, suggestIconForWalletName } from './CategoryIcon';
import { ConfirmDialog } from './ConfirmDialog';
import { CurrencyInput } from './CurrencyInput';
import { IconPicker } from './IconPicker';
import { ModalPortal } from './ModalPortal';

interface WalletsViewProps {
  wallets: Wallet[];
  debts?: DebtRecord[];
  transactions?: Transaction[];
  categories?: Category[];
  hiddenWalletIds?: string[];
  onToggleHideWallet?: (walletId: string, hidden: boolean) => void;
  hideBalances: boolean;
  onTogglePrivacy: () => void;
  onOpenReports?: () => void;
  onAddWallet: (wallet: Omit<Wallet, 'id'>) => void;
  onUpdateWallet: (id: string, patch: Partial<Omit<Wallet, 'id'>>) => void;
  onDeleteWallet: (id: string) => void;
  onOpenTransfer: (sourceWalletId?: string) => void;
  onOpenNewTx?: (defaultType?: TransactionType, presetWalletId?: string) => void;
  onReconcileWallet?: (walletId: string, actualBalance: number, note: string) => void;
  onEditTx?: (tx: Transaction) => void;
  onViewTx?: (tx: Transaction) => void;
}

const WALLET_TYPE_OPTIONS: Array<{
  value: WalletType;
  label: string;
  shortLabel: string;
  icon: IconKey;
}> = [
  { value: 'cash', label: 'Tunai', shortLabel: 'Tunai', icon: 'wallet' },
  { value: 'bank', label: 'Rekening Bank', shortLabel: 'Bank', icon: 'landmark' },
  { value: 'ewallet', label: 'Dompet Digital (E-Wallet)', shortLabel: 'E-Wallet', icon: 'smartphone' },
  { value: 'savings', label: 'Tabungan / Investasi', shortLabel: 'Tabungan', icon: 'piggy-bank' },
];

const WALLET_COLORS = ['#0284C7', '#059669', '#D97706', '#0F766E', '#7C3AED', '#E11D48'];

export function WalletsView({
  wallets,
  debts = [],
  transactions = [],
  categories = [],
  hiddenWalletIds = [],
  onToggleHideWallet,
  hideBalances,
  onTogglePrivacy,
  onOpenReports,
  onAddWallet,
  onUpdateWallet,
  onDeleteWallet,
  onOpenTransfer,
  onOpenNewTx,
  onReconcileWallet,
  onEditTx,
  onViewTx,
}: WalletsViewProps) {
  const [detailWalletId, setDetailWalletId] = useState<string | null>(null);
  const [reconcileWallet, setReconcileWallet] = useState<Wallet | null>(null);
  const [reconcileActual, setReconcileActual] = useState('0');
  const [reconcileNote, setReconcileNote] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('bank');
  const [balance, setBalance] = useState('0');
  const [icon, setIcon] = useState<IconKey>('landmark');
  const [iconManuallyPicked, setIconManuallyPicked] = useState(false);
  const [color, setColor] = useState(WALLET_COLORS[0]);
  const [accountNumber, setAccountNumber] = useState('');
  const [hideFromHomeDraft, setHideFromHomeDraft] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Wallet | null>(null);
  const [pendingSave, setPendingSave] = useState<Omit<Wallet, 'id'> | null>(null);

  const detailWallet = useMemo(
    () => wallets.find((w) => w.id === detailWalletId) ?? null,
    [wallets, detailWalletId]
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const walletMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );

  const detailMutations = useMemo(() => {
    if (!detailWallet) {
      return { items: [] as Transaction[], totalIn: 0, totalOut: 0 };
    }
    const items = transactions
      .filter((tx) => tx.walletId === detailWallet.id || tx.toWalletId === detailWallet.id)
      .sort((a, b) => {
        const cmpDate = b.date.localeCompare(a.date);
        if (cmpDate !== 0) return cmpDate;
        const tA = resolveDisplayTime(a.time, a.createdAt) || '00:00';
        const tB = resolveDisplayTime(b.time, b.createdAt) || '00:00';
        const cmpTime = tB.localeCompare(tA);
        if (cmpTime !== 0) return cmpTime;
        return b.createdAt.localeCompare(a.createdAt);
      });

    let totalIn = 0;
    let totalOut = 0;
    for (const tx of items) {
      if (tx.type === 'income' && tx.walletId === detailWallet.id) {
        totalIn += tx.amount;
      } else if (tx.type === 'expense' && tx.walletId === detailWallet.id) {
        totalOut += tx.amount;
      } else if (tx.type === 'transfer') {
        if (tx.toWalletId === detailWallet.id) totalIn += tx.amount;
        if (tx.walletId === detailWallet.id) totalOut += tx.amount;
      }
    }
    return { items, totalIn, totalOut };
  }, [detailWallet, transactions]);

  const hiddenSet = useMemo(() => new Set(hiddenWalletIds), [hiddenWalletIds]);
  const hiddenCount = useMemo(
    () => wallets.filter((w) => hiddenSet.has(w.id)).length,
    [wallets, hiddenSet]
  );

  const netWorthSnap = useMemo(
    () => computeNetWorthSnapshot(wallets, debts),
    [wallets, debts]
  );
  const totalAssets = netWorthSnap.totalWalletAssets;
  const activeReceivableTotal = netWorthSnap.totalReceivables;
  const activeDebtTotal = netWorthSnap.totalDebts;
  const netWorth = netWorthSnap.netWorth;

  const groupedWallets = useMemo(() => {
    return WALLET_TYPE_OPTIONS.map((opt) => {
      const items = wallets.filter((w) => w.type === opt.value);
      const subtotal = items.reduce((sum, w) => sum + w.balance, 0);
      return {
        type: opt.value,
        label: opt.shortLabel,
        items,
        subtotal,
      };
    }).filter((g) => g.items.length > 0);
  }, [wallets]);

  const openAdd = (presetType: WalletType = 'bank') => {
    setEditingWallet(null);
    setName('');
    setType(presetType);
    setBalance('0');
    const opt = WALLET_TYPE_OPTIONS.find((o) => o.value === presetType);
    setIcon(opt?.icon || 'landmark');
    setIconManuallyPicked(false);
    setColor(WALLET_COLORS[0]);
    setAccountNumber('');
    setHideFromHomeDraft(false);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (w: Wallet) => {
    setEditingWallet(w);
    setName(w.name);
    setType(w.type);
    setBalance(String(w.balance));
    setIcon(w.icon);
    setIconManuallyPicked(true);
    setColor(w.color);
    setAccountNumber(w.accountNumber || '');
    setHideFromHomeDraft(hiddenSet.has(w.id));
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Nama dompet wajib diisi.');
      return;
    }
    const numericBalance = parseThousandDigits(balance, true);

    setPendingSave({
      name: name.trim(),
      type,
      balance: numericBalance,
      color,
      icon,
      accountNumber: accountNumber.trim() || undefined,
    });
  };

  const handleConfirmSave = () => {
    if (!pendingSave) return;
    if (editingWallet) {
      onUpdateWallet(editingWallet.id, pendingSave);
      if (onToggleHideWallet && hideFromHomeDraft !== hiddenSet.has(editingWallet.id)) {
        onToggleHideWallet(editingWallet.id, hideFromHomeDraft);
      }
    } else {
      onAddWallet(pendingSave);
    }
    setPendingSave(null);
    setModalOpen(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header matching clean Dompet reference */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-display font-extrabold text-black tracking-tight">
            <span className="text-[#E11D48]">D</span>ompet
          </h1>
          <p className="text-xs sm:text-sm font-medium text-neutral-600 mt-0.5">
            Semua saldo Anda di satu tempat
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 pt-0.5">
          {onOpenReports && (
            <button
              type="button"
              onClick={onOpenReports}
              aria-label="Lihat laporan keuangan"
              title="Laporan"
              className="btn-press w-9 h-9 rounded-xl border-2 border-black bg-white hover:bg-[#FDE047] text-black nb-shadow-xs flex items-center justify-center"
            >
              <BarChart3 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onTogglePrivacy}
            aria-label={hideBalances ? 'Tampilkan nominal saldo' : 'Sembunyikan nominal saldo'}
            title={hideBalances ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
            className="btn-press w-9 h-9 rounded-xl border-2 border-black bg-white hover:bg-[#FDE047] text-black nb-shadow-xs flex items-center justify-center"
          >
            {hideBalances ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Net Worth Summary Card */}
      <section
        aria-label="Ringkasan Kekayaan Bersih"
        className="bg-white nb-card rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-neutral-600">Kekayaan bersih</div>
          <div
            className={`text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight break-words ${
              netWorth < 0 ? 'text-rose-600' : 'text-black'
            }`}
          >
            {formatRupiah(netWorth, hideBalances)}
          </div>
          <p className="text-xs font-medium text-neutral-600 leading-relaxed">
            {netWorth < 0
              ? 'Utang lebih besar daripada aset & piutang. Lunasi secara bertahap.'
              : 'Total saldo seluruh dompet ditambah piutang aktif, dikurangi utang aktif.'}
            {hiddenCount > 0 && (
              <span className="block text-[11px] font-bold text-neutral-700 mt-1">
                {hiddenCount} dompet disembunyikan dari beranda (tetap dihitung di kekayaan bersih).
              </span>
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-4 pt-3.5 border-t border-neutral-200">
          <div className="min-w-0">
            <div className="text-xs font-bold text-neutral-600 flex items-center gap-1">
              <span>Aset dompet</span>
              <span className="text-[10px] text-emerald-700" aria-hidden="true">▲</span>
            </div>
            <div
              className={`text-base sm:text-lg font-extrabold font-mono tabular-nums mt-0.5 truncate ${
                totalAssets < 0 ? 'text-rose-600' : 'text-black'
              }`}
            >
              {formatRupiah(totalAssets, hideBalances)}
            </div>
          </div>

          <div className="min-w-0">
            <div className="text-xs font-bold text-neutral-600 flex items-center gap-1">
              <span>Piutang aktif</span>
              <span className="text-[10px] text-sky-700" aria-hidden="true">▲</span>
            </div>
            <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-sky-700 mt-0.5 truncate">
              {formatRupiah(activeReceivableTotal, hideBalances)}
            </div>
          </div>

          <div className="min-w-0">
            <div className="text-xs font-bold text-neutral-600 flex items-center gap-1">
              <span>Utang aktif</span>
              <span className="text-[10px] text-rose-600" aria-hidden="true">▼</span>
            </div>
            <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-rose-600 mt-0.5 truncate">
              {formatRupiah(activeDebtTotal, hideBalances)}
            </div>
          </div>
        </div>
      </section>

      {/* Two Equal Action Buttons: Transfer & Akun baru */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onOpenTransfer()}
          disabled={wallets.length < 2}
          className="btn-press h-11 rounded-2xl border-2 border-black bg-white hover:bg-[#FDE047] disabled:opacity-45 disabled:hover:bg-white nb-shadow-xs flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold text-black"
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>Transfer</span>
        </button>
        <button
          type="button"
          onClick={() => openAdd('bank')}
          className="btn-press h-11 rounded-2xl border-2 border-black bg-[#34D399] hover:bg-[#10B981] nb-shadow-xs flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold text-black"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Akun baru</span>
        </button>
      </div>

      {/* Grouped Wallet Rows by Category */}
      {wallets.length === 0 ? (
        <div className="bg-white nb-card rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm font-bold text-neutral-700">
            Belum ada akun dompet atau rekening yang ditambahkan.
          </p>
          <button
            type="button"
            onClick={() => openAdd('bank')}
            className="btn-press h-10 inline-flex items-center gap-2 px-4 rounded-xl bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-sm font-extrabold"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Tambah Akun Pertama</span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedWallets.map((group) => (
            <section key={group.type} aria-label={`Daftar ${group.label}`} className="space-y-2.5">
              {/* Group Header with Subtotal */}
              <div className="flex items-center justify-between gap-2 px-1">
                <h2 className="text-sm font-display font-extrabold text-black">
                  {group.label}
                </h2>
                <span
                  className={`text-sm font-extrabold font-mono tabular-nums ${
                    group.subtotal < 0 ? 'text-rose-600' : 'text-neutral-700'
                  }`}
                >
                  {formatRupiah(group.subtotal, hideBalances)}
                </span>
              </div>

              {/* Pastel-tinted Account Cards */}
              <div className="space-y-2.5">
                {group.items.map((w) => {
                  const acctDisplay = w.accountNumber
                    ? hideBalances
                      ? maskAccountNumber(w.accountNumber)
                      : w.accountNumber
                    : '';
                  const isHiddenFromHome = hiddenSet.has(w.id);

                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setDetailWalletId(w.id)}
                      title={`Lihat mutasi & kelola ${w.name}`}
                      className="interactive-card w-full text-left rounded-2xl border-2 border-black nb-shadow-xs px-4 py-3.5 flex items-center justify-between gap-3"
                      style={{ backgroundColor: `${w.color}1C` }}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className="w-11 h-11 rounded-full bg-white border-2 border-black flex items-center justify-center shrink-0 overflow-hidden"
                          style={{ color: w.color }}
                        >
                          <CategoryIcon
                            icon={w.icon}
                            className={
                              w.icon.startsWith('logo-') || w.icon.startsWith('data:image/')
                                ? 'w-7 h-7'
                                : 'w-5 h-5'
                            }
                          />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm sm:text-base font-display font-extrabold text-black truncate">
                            {w.name}
                          </div>
                          <div className="text-xs font-semibold text-neutral-600 truncate mt-0.5">
                            {group.label}
                            {acctDisplay ? ` · ${acctDisplay}` : ''}
                            {isHiddenFromHome ? ' · Tersembunyi di beranda' : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-sm sm:text-base font-extrabold font-mono tabular-nums ${
                            w.balance < 0 ? 'text-rose-600' : 'text-black'
                          }`}
                        >
                          {formatRupiah(w.balance, hideBalances)}
                        </span>
                        <ChevronRight className="w-4 h-4 text-neutral-500" aria-hidden="true" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Detail & Mutasi Dompet Modal */}
      {detailWallet && (
        <ModalPortal onClose={() => setDetailWalletId(null)}>
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setDetailWalletId(null);
            }}
            className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wallet-detail-title"
          >
            <div className="animate-modal-panel w-full max-w-lg bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
              <div
                className="px-5 sm:px-6 py-4 border-b-2 border-black flex items-center justify-between gap-3 shrink-0"
                style={{ backgroundColor: `${detailWallet.color}24` }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-11 h-11 rounded-full bg-white border-2 border-black flex items-center justify-center shrink-0 overflow-hidden"
                    style={{ color: detailWallet.color }}
                  >
                    <CategoryIcon
                      icon={detailWallet.icon}
                      className={
                        detailWallet.icon.startsWith('logo-') || detailWallet.icon.startsWith('data:image/')
                          ? 'w-7 h-7'
                          : 'w-5 h-5'
                      }
                    />
                  </span>
                  <div className="min-w-0">
                    <h2 id="wallet-detail-title" className="text-base sm:text-lg font-display font-extrabold text-black truncate">
                      {detailWallet.name}
                    </h2>
                    <div className="text-xs font-semibold text-neutral-700 truncate">
                      {WALLET_TYPE_OPTIONS.find((o) => o.value === detailWallet.type)?.shortLabel}
                      {detailWallet.accountNumber
                        ? ` · ${hideBalances ? maskAccountNumber(detailWallet.accountNumber) : detailWallet.accountNumber}`
                        : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailWalletId(null)}
                  aria-label="Tutup detail dompet"
                  className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                <div className="rounded-xl border-2 border-black bg-neutral-50 p-4 space-y-3">
                  <div>
                    <div className="text-xs font-bold text-neutral-600">Saldo saat ini</div>
                    <div
                      className={`text-2xl sm:text-3xl font-extrabold font-mono tabular-nums mt-0.5 ${
                        detailWallet.balance < 0 ? 'text-rose-600' : 'text-black'
                      }`}
                    >
                      {formatRupiah(detailWallet.balance, hideBalances)}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-neutral-200 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-600">Masuk</div>
                      <div className="font-extrabold font-mono tabular-nums text-emerald-700 truncate mt-0.5">
                        +{formatRupiah(detailMutations.totalIn, hideBalances)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-600">Keluar</div>
                      <div className="font-extrabold font-mono tabular-nums text-rose-600 truncate mt-0.5">
                        -{formatRupiah(detailMutations.totalOut, hideBalances)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-600">Mutasi</div>
                      <div className="font-extrabold font-mono tabular-nums text-black truncate mt-0.5">
                        {detailMutations.items.length}x
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Wallet Actions */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {onOpenNewTx && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = detailWallet.id;
                        setDetailWalletId(null);
                        onOpenNewTx('expense', targetId);
                      }}
                      className="btn-press h-10 rounded-xl border-2 border-black bg-[#34D399] hover:bg-[#10B981] nb-shadow-xs flex items-center justify-center gap-1.5 text-xs font-extrabold text-black"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Catat</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={wallets.length < 2}
                    onClick={() => {
                      const targetId = detailWallet.id;
                      setDetailWalletId(null);
                      onOpenTransfer(targetId);
                    }}
                    className="btn-press h-10 rounded-xl border-2 border-black bg-white hover:bg-[#FDE047] disabled:opacity-45 nb-shadow-xs flex items-center justify-center gap-1.5 text-xs font-extrabold text-black"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Transfer</span>
                  </button>
                  {onReconcileWallet && (
                    <button
                      type="button"
                      onClick={() => {
                        const w = detailWallet;
                        setDetailWalletId(null);
                        setReconcileWallet(w);
                        setReconcileActual(String(w.balance));
                        setReconcileNote('Penyesuaian saldo');
                      }}
                      className="btn-press h-10 rounded-xl border-2 border-black bg-white hover:bg-[#FDE047] nb-shadow-xs flex items-center justify-center gap-1.5 text-xs font-extrabold text-black"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      <span>Sesuaikan</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const w = detailWallet;
                      setDetailWalletId(null);
                      openEdit(w);
                    }}
                    className="btn-press h-10 rounded-xl border-2 border-black bg-white hover:bg-[#38BDF8] nb-shadow-xs flex items-center justify-center gap-1.5 text-xs font-extrabold text-black"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Ubah Akun</span>
                  </button>
                </div>

                {onToggleHideWallet && (
                  <button
                    type="button"
                    onClick={() => onToggleHideWallet(detailWallet.id, !hiddenSet.has(detailWallet.id))}
                    className={`btn-press w-full h-10 rounded-xl border-2 border-black flex items-center justify-between px-3.5 text-xs font-bold ${
                      hiddenSet.has(detailWallet.id)
                        ? 'bg-[#FEF9C3] text-black'
                        : 'bg-white hover:bg-neutral-100 text-neutral-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {hiddenSet.has(detailWallet.id) ? (
                        <Eye className="w-4 h-4 shrink-0" />
                      ) : (
                        <EyeOff className="w-4 h-4 shrink-0" />
                      )}
                      <span>
                        {hiddenSet.has(detailWallet.id)
                          ? 'Tampilkan di Beranda'
                          : 'Sembunyikan dari Beranda'}
                      </span>
                    </span>
                    <span className="font-extrabold text-[11px] text-neutral-700">
                      {hiddenSet.has(detailWallet.id) ? 'Aktif Tersembunyi' : 'Tampil di Beranda'}
                    </span>
                  </button>
                )}

                {/* Mutation History */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-700">
                      Riwayat Mutasi Dompet
                    </h3>
                    <span className="text-xs font-semibold text-neutral-500">
                      {detailMutations.items.length} transaksi
                    </span>
                  </div>

                  {detailMutations.items.length === 0 ? (
                    <div className="rounded-xl border-2 border-dashed border-neutral-300 p-6 text-center text-xs font-semibold text-neutral-600">
                      Belum ada transaksi atau mutasi pada dompet ini.
                    </div>
                  ) : (
                    <div className="divide-y-2 divide-neutral-200 border-t-2 border-b-2 border-black max-h-72 overflow-y-auto">
                      {detailMutations.items.slice(0, 60).map((tx) => {
                        const isIncomingTransfer = tx.type === 'transfer' && tx.toWalletId === detailWallet.id;
                        const isOutgoingTransfer = tx.type === 'transfer' && tx.walletId === detailWallet.id;
                        const isCredit = tx.type === 'income' || isIncomingTransfer;
                        const cat = categoryMap.get(tx.categoryId);
                        const counterpartWallet = isIncomingTransfer
                          ? walletMap.get(tx.walletId)?.name
                          : isOutgoingTransfer && tx.toWalletId
                          ? walletMap.get(tx.toWalletId)?.name
                          : undefined;
                        const titleText =
                          tx.note ||
                          (isIncomingTransfer
                            ? `Transfer dari ${counterpartWallet || 'Dompet'}`
                            : isOutgoingTransfer
                            ? `Transfer ke ${counterpartWallet || 'Dompet'}`
                            : cat?.name || 'Transaksi');
                        const displayTime = resolveDisplayTime(tx.time, tx.createdAt);

                        return (
                          <button
                            key={tx.id}
                            type="button"
                            onClick={() => {
                              const handler = onViewTx ?? onEditTx;
                              if (!handler) return;
                              setDetailWalletId(null);
                              handler(tx);
                            }}
                            disabled={!onViewTx && !onEditTx}
                            className="w-full text-left py-2.5 px-1.5 flex items-center justify-between gap-3 hover:bg-[#FEF9C3]/60 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-8 h-8 rounded-lg border-2 border-black flex items-center justify-center shrink-0 text-white"
                                style={{
                                  backgroundColor:
                                    tx.type === 'transfer'
                                      ? isIncomingTransfer
                                        ? '#10B981'
                                        : '#0284C7'
                                      : cat?.color || '#64748B',
                                }}
                              >
                                {tx.type === 'transfer' ? (
                                  isIncomingTransfer ? (
                                    <ArrowDownLeft className="w-4 h-4" />
                                  ) : (
                                    <ArrowUpRight className="w-4 h-4" />
                                  )
                                ) : (
                                  <CategoryIcon icon={cat?.icon || 'tag'} className="w-4 h-4" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold text-black truncate">
                                  {titleText}
                                </div>
                                <div className="text-[11px] font-semibold text-neutral-600 truncate">
                                  {formatDateId(tx.date)}
                                  {displayTime ? ` · ${displayTime}` : ''}
                                  {tx.type === 'transfer'
                                    ? isIncomingTransfer
                                      ? ` · Dari ${counterpartWallet || 'Dompet'}`
                                      : ` · Ke ${counterpartWallet || 'Dompet'}`
                                    : cat
                                    ? ` · ${cat.name}`
                                    : ''}
                                </div>
                              </div>
                            </div>

                            <span
                              className={`text-xs sm:text-sm font-extrabold font-mono tabular-nums shrink-0 ${
                                isCredit ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              {isCredit ? '+' : '-'}
                              {formatRupiah(tx.amount, hideBalances)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Reconcile Wallet Balance Modal */}
      {reconcileWallet && onReconcileWallet && (() => {
        const parsedActual = parseThousandDigits(reconcileActual, true);
        const diff = parsedActual - reconcileWallet.balance;
        return (
          <ModalPortal onClose={() => setReconcileWallet(null)}>
            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) setReconcileWallet(null);
              }}
              className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
              role="dialog"
              aria-modal="true"
            >
              <div className="animate-modal-panel w-full max-w-md bg-white rounded-2xl nb-card overflow-hidden">
                <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b-2 border-black bg-[#FDE047] text-black">
                  <div className="min-w-0">
                    <h2 className="text-lg font-display font-extrabold text-black">
                      Sesuaikan Saldo Dompet
                    </h2>
                    <p className="text-xs font-bold text-black/80 truncate mt-0.5">
                      {reconcileWallet.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReconcileWallet(null)}
                    aria-label="Tutup modal penyesuaian saldo"
                    className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-neutral-100 text-black flex items-center justify-center shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (diff === 0) {
                      setReconcileWallet(null);
                      return;
                    }
                    onReconcileWallet(reconcileWallet.id, parsedActual, reconcileNote);
                    setReconcileWallet(null);
                  }}
                  className="p-5 sm:p-6 space-y-4"
                >
                  <div className="rounded-xl border-2 border-black bg-neutral-50 px-3.5 py-2.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-neutral-600">Saldo tercatat di aplikasi</span>
                    <span className="font-extrabold font-mono text-black">
                      {formatRupiah(reconcileWallet.balance, hideBalances)}
                    </span>
                  </div>

                  <div>
                    <label
                      htmlFor="rec-actual"
                      className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5"
                    >
                      Saldo Sebenarnya Sekarang (Rp)
                    </label>
                    <CurrencyInput
                      id="rec-actual"
                      allowNegative
                      value={reconcileActual}
                      onValueChange={setReconcileActual}
                      className="w-full h-11 px-3.5 text-base font-extrabold font-mono tabular-nums text-black bg-white border-2 border-black rounded-xl"
                      required
                    />
                  </div>

                  <div
                    className={`rounded-xl border-2 border-black px-3.5 py-2.5 text-xs font-bold ${
                      diff > 0
                        ? 'bg-[#34D399]/25 text-black'
                        : diff < 0
                        ? 'bg-[#FB7185]/25 text-black'
                        : 'bg-neutral-100 text-neutral-700'
                    }`}
                  >
                    {diff === 0 ? (
                      'Saldo sudah sama, tidak ada selisih.'
                    ) : diff > 0 ? (
                      <>
                        Selisih <span className="font-mono font-extrabold">+{formatRupiah(diff, hideBalances)}</span> akan dicatat otomatis sebagai <strong>Pemasukan</strong>.
                      </>
                    ) : (
                      <>
                        Selisih <span className="font-mono font-extrabold">-{formatRupiah(Math.abs(diff), hideBalances)}</span> akan dicatat otomatis sebagai <strong>Pengeluaran</strong>.
                      </>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="rec-note"
                      className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5"
                    >
                      Catatan (Opsional)
                    </label>
                    <input
                      id="rec-note"
                      type="text"
                      maxLength={120}
                      value={reconcileNote}
                      onChange={(e) => setReconcileNote(e.target.value)}
                      placeholder="Contoh: Bunga bank / selisih admin"
                      className="w-full h-10 px-3 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                    />
                  </div>

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setReconcileWallet(null)}
                      className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-white text-sm font-bold text-black hover:bg-neutral-100"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={diff === 0}
                      className="btn-press h-10 px-5 rounded-xl border-2 border-black nb-shadow-xs disabled:opacity-50 text-sm font-extrabold text-black bg-[#34D399] hover:bg-[#10B981]"
                    >
                      Simpan Penyesuaian
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </ModalPortal>
        );
      })()}

      {/* Add / Edit Wallet Modal (includes Hapus & Transfer shortcuts for editing) */}
      {modalOpen && (
        <ModalPortal onClose={() => setModalOpen(false)}>
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false);
            }}
            className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wallet-modal-title"
          >
            <div className="animate-modal-panel w-full max-w-lg bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b-2 border-black bg-[#38BDF8] text-black shrink-0">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-8 h-8 rounded-lg border-2 border-black flex items-center justify-center text-white shrink-0 overflow-hidden"
                    style={{ backgroundColor: icon.startsWith('logo-') || icon.startsWith('data:image/') ? '#FFFFFF' : color }}
                  >
                    <CategoryIcon
                      icon={icon}
                      className={
                        icon.startsWith('logo-') || icon.startsWith('data:image/')
                          ? 'w-5.5 h-5.5'
                          : 'w-4 h-4'
                      }
                    />
                  </span>
                  <h2 id="wallet-modal-title" className="text-lg font-display font-extrabold text-black">
                    {editingWallet ? 'Ubah Akun Dompet' : 'Tambah Akun Baru'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Tutup modal dompet"
                  className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                <div>
                  <label htmlFor="wal-name" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Nama Dompet / Rekening
                  </label>
                  <input
                    id="wal-name"
                    type="text"
                    maxLength={80}
                    placeholder="Contoh: Bank BCA, Krom Bank, GoPay, DANA"
                    value={name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setName(nextName);
                      if (!iconManuallyPicked) {
                        setIcon(suggestIconForWalletName(nextName, type));
                      }
                    }}
                    className="w-full h-11 px-3.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl focus:outline-none focus:bg-[#FFFBEB]"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="wal-type" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                      Jenis
                    </label>
                    <select
                      id="wal-type"
                      value={type}
                      onChange={(e) => {
                        const nextType = e.target.value as WalletType;
                        setType(nextType);
                        if (!iconManuallyPicked) {
                          setIcon(suggestIconForWalletName(name, nextType));
                        }
                      }}
                      className="w-full h-11 px-3 text-sm font-semibold text-black border-2 border-black rounded-xl bg-white"
                    >
                      {WALLET_TYPE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="wal-balance" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                      Saldo (Rp)
                    </label>
                    <CurrencyInput
                      id="wal-balance"
                      allowNegative
                      value={balance}
                      onValueChange={setBalance}
                      className="w-full h-11 px-3.5 text-sm font-bold font-mono tabular-nums text-black bg-white border-2 border-black rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="wal-acc" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Nomor Rekening / Keterangan (Opsional)
                  </label>
                  <input
                    id="wal-acc"
                    type="text"
                    maxLength={40}
                    placeholder="Contoh: •••• 1234"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="w-full h-11 px-3.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                  />
                </div>

                <div>
                  <span className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-2">Warna Kartu</span>
                  <div className="flex items-center gap-2.5">
                    {WALLET_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Pilih warna ${c}`}
                        onClick={() => setColor(c)}
                        className={`w-8 h-8 rounded-lg border-2 border-black transition-transform ${
                          color === c ? 'nb-shadow-xs scale-110 ring-2 ring-black ring-offset-2' : ''
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-neutral-50 border-2 border-black">
                  <IconPicker
                    value={icon}
                    onChange={(nextIcon) => {
                      setIcon(nextIcon);
                      setIconManuallyPicked(true);
                    }}
                    defaultFilter="wallet-logo"
                    title="Logo Bank / Ikon Dompet"
                    helperText="Otomatis cocokkan nama"
                    compact
                  />
                </div>

                {editingWallet && onToggleHideWallet && (
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border-2 border-black bg-neutral-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hideFromHomeDraft}
                      onChange={(e) => setHideFromHomeDraft(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-black"
                    />
                    <span className="text-xs leading-snug">
                      <span className="block font-extrabold text-black">
                        Sembunyikan dari saldo harian beranda
                      </span>
                      <span className="block font-medium text-neutral-600 mt-0.5">
                        Cocok untuk dana darurat atau tabungan berjangka agar tidak tercampur di Total Saldo Beranda. Tetap masuk hitungan Kekayaan Bersih.
                      </span>
                    </span>
                  </label>
                )}

                {error && (
                  <p className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
                  {editingWallet ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setModalOpen(false);
                          setDeleteTarget(editingWallet);
                        }}
                        className="btn-press h-10 inline-flex items-center gap-1.5 px-3 rounded-xl border-2 border-black bg-[#FB7185] hover:bg-rose-400 nb-shadow-xs text-xs font-extrabold text-black"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                      {wallets.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            const targetId = editingWallet.id;
                            setModalOpen(false);
                            onOpenTransfer(targetId);
                          }}
                          className="btn-press h-10 inline-flex items-center gap-1.5 px-3 rounded-xl border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-bold text-black"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          <span>Transfer</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-white text-sm font-bold text-black hover:bg-neutral-100"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="btn-press h-10 px-5 rounded-xl border-2 border-black nb-shadow-xs text-sm font-extrabold text-black bg-[#34D399] hover:bg-[#10B981]"
                    >
                      Simpan
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      <ConfirmDialog
        isOpen={pendingSave !== null}
        variant="primary"
        title={editingWallet ? 'Simpan Perubahan Dompet?' : 'Tambah Dompet Baru?'}
        description={
          pendingSave
            ? `${editingWallet ? 'Perbarui' : 'Tambahkan'} dompet "${pendingSave.name}" dengan saldo ${formatRupiah(
                pendingSave.balance,
                hideBalances
              )}?`
            : ''
        }
        confirmLabel="Ya, Simpan"
        onCancel={() => setPendingSave(null)}
        onConfirm={handleConfirmSave}
      />

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Hapus Dompet?"
        description={
          deleteTarget
            ? `Anda yakin ingin menghapus dompet "${deleteTarget.name}" dengan saldo ${formatRupiah(
                deleteTarget.balance,
                hideBalances
              )}? Tindakan ini tidak dapat dibatalkan.`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteWallet(deleteTarget.id);
            setDeleteTarget(null);
            setModalOpen(false);
          }
        }}
      />
    </div>
  );
}
