import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  Clock,
  FileText,
  Pencil,
  Tag,
  Trash2,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { Category, Transaction, Wallet } from '../types/finance';
import {
  formatDateId,
  formatRupiah,
  maskAccountNumber,
  resolveDisplayTime,
} from '../utils/finance';
import { extractEventTagsFromNote } from '../utils/proFeatures';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmDialog } from './ConfirmDialog';
import { ModalPortal } from './ModalPortal';

interface TransactionDetailModalProps {
  transaction: Transaction | null;
  wallets: Wallet[];
  categories: Category[];
  hideBalances: boolean;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

export function TransactionDetailModal({
  transaction,
  wallets,
  categories,
  hideBalances,
  onClose,
  onEdit,
  onDelete,
}: TransactionDetailModalProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  if (!transaction) return null;

  const isIncome = transaction.type === 'income';
  const isTransfer = transaction.type === 'transfer';

  const cat = categories.find((c) => c.id === transaction.categoryId);
  const wallet = wallets.find((w) => w.id === transaction.walletId);
  const toWallet = transaction.toWalletId
    ? wallets.find((w) => w.id === transaction.toWalletId)
    : undefined;

  const displayTime = resolveDisplayTime(transaction.time, transaction.createdAt);
  const eventTags = extractEventTagsFromNote(transaction.note);

  const headerBg = isIncome
    ? 'bg-[#34D399]'
    : isTransfer
    ? 'bg-[#38BDF8]'
    : 'bg-[#FB7185]';

  const typeLabel = isIncome
    ? 'Pemasukan'
    : isTransfer
    ? 'Transfer Antar Dompet'
    : 'Pengeluaran';

  const amountColor = isIncome
    ? 'text-emerald-700'
    : isTransfer
    ? 'text-sky-700'
    : 'text-rose-600';

  const walletDisplay = isTransfer
    ? `${wallet?.name ?? 'Dompet asal'} → ${toWallet?.name ?? 'Dompet tujuan'}`
    : `${wallet?.name ?? '-'}${
        wallet?.accountNumber
          ? ` (${hideBalances ? maskAccountNumber(wallet.accountNumber) : wallet.accountNumber})`
          : ''
      }`;

  return (
    <ModalPortal onClose={onClose}>
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-detail-title"
      >
        <div className="animate-modal-panel w-full max-w-md bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
          {/* Colored Neo-Brutalist Header */}
          <div
            className={`flex items-center justify-between px-5 sm:px-6 py-4 border-b-2 border-black text-black shrink-0 ${headerBg}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-white border-2 border-black flex items-center justify-center shrink-0 text-black">
                {isIncome ? (
                  <ArrowDownLeft className="w-4.5 h-4.5 stroke-[2.5]" />
                ) : isTransfer ? (
                  <ArrowLeftRight className="w-4.5 h-4.5 stroke-[2.2]" />
                ) : (
                  <ArrowUpRight className="w-4.5 h-4.5 stroke-[2.5]" />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-black/80">
                  Detail Transaksi
                </div>
                <h2
                  id="tx-detail-title"
                  className="text-base sm:text-lg font-display font-extrabold text-black truncate"
                >
                  {typeLabel}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail transaksi"
              className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {/* Hero Amount Box */}
            <div className="rounded-xl border-2 border-black bg-neutral-50 p-4 text-center space-y-1.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-600">
                Nominal
              </div>
              <div
                className={`text-2xl sm:text-3xl font-extrabold font-mono tabular-nums break-words ${amountColor}`}
              >
                {isIncome ? '+' : isTransfer ? '' : '-'}
                {formatRupiah(transaction.amount, hideBalances)}
              </div>
              <div className="text-xs font-bold text-neutral-700">
                {formatDateId(transaction.date)}
                {displayTime ? ` · ${displayTime} WIB` : ''}
              </div>
            </div>

            {/* Structured Key-Value Detail Table */}
            <div className="rounded-xl border-2 border-black bg-white divide-y-2 divide-neutral-200 overflow-hidden text-xs sm:text-sm">
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-bold text-neutral-600 shrink-0">
                  <Calendar className="w-4 h-4 text-neutral-500" />
                  <span>Tanggal</span>
                </span>
                <span className="font-extrabold text-black text-right">
                  {formatDateId(transaction.date)}
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-bold text-neutral-600 shrink-0">
                  <Clock className="w-4 h-4 text-neutral-500" />
                  <span>Waktu</span>
                </span>
                <span className="font-extrabold font-mono tabular-nums text-black text-right">
                  {displayTime || 'Tidak tercatat'}
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-bold text-neutral-600 shrink-0">
                  <Tag className="w-4 h-4 text-neutral-500" />
                  <span>Kategori</span>
                </span>
                <span className="inline-flex items-center gap-2 font-extrabold text-black min-w-0 justify-end">
                  <span
                    className="w-6 h-6 rounded-md border border-black flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: isTransfer ? '#0284C7' : cat?.color ?? '#64748B' }}
                  >
                    <CategoryIcon
                      icon={isTransfer ? 'arrow-left-right' : cat?.icon ?? 'more-horizontal'}
                      className="w-3.5 h-3.5"
                    />
                  </span>
                  <span className="truncate">
                    {isTransfer ? 'Transfer Antar Dompet' : cat?.name ?? 'Lainnya'}
                  </span>
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-bold text-neutral-600 shrink-0">
                  <WalletIcon className="w-4 h-4 text-neutral-500" />
                  <span>{isTransfer ? 'Alur Dompet' : 'Dompet'}</span>
                </span>
                <span className="font-extrabold text-black text-right break-words max-w-[65%]">
                  {walletDisplay}
                </span>
              </div>

              {eventTags.length > 0 && (
                <div className="px-4 py-3 flex items-start justify-between gap-3">
                  <span className="inline-flex items-center gap-2 font-bold text-neutral-600 shrink-0">
                    <Tag className="w-4 h-4 text-neutral-500" />
                    <span>Tag Acara</span>
                  </span>
                  <span className="font-extrabold text-black text-right">
                    {eventTags.join(', ')}
                  </span>
                </div>
              )}

              <div className="px-4 py-3 space-y-1.5">
                <div className="inline-flex items-center gap-2 font-bold text-neutral-600">
                  <FileText className="w-4 h-4 text-neutral-500" />
                  <span>Catatan</span>
                </div>
                <p
                  className={`text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words ${
                    transaction.note ? 'font-semibold text-black' : 'italic text-neutral-500'
                  }`}
                >
                  {transaction.note || 'Tidak ada catatan tambahan.'}
                </p>
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="px-5 sm:px-6 py-3.5 border-t-2 border-black bg-neutral-50 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="btn-press h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl border-2 border-black bg-[#FB7185] hover:bg-rose-400 nb-shadow-xs text-xs font-extrabold text-black"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus</span>
            </button>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-white hover:bg-neutral-100 text-xs sm:text-sm font-bold text-black"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = transaction;
                  onClose();
                  onEdit(target);
                }}
                className="btn-press h-10 inline-flex items-center gap-1.5 px-4 rounded-xl border-2 border-black bg-[#FDE047] hover:bg-yellow-300 nb-shadow-xs text-xs sm:text-sm font-extrabold text-black"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Ubah</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        title="Hapus Transaksi?"
        description={`Anda yakin ingin menghapus transaksi "${
          transaction.note || cat?.name || 'Transaksi'
        }" sebesar ${formatRupiah(
          transaction.amount,
          hideBalances
        )}? Saldo dompet terkait akan disesuaikan otomatis.`}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          onDelete(transaction.id);
          onClose();
        }}
      />
    </ModalPortal>
  );
}
