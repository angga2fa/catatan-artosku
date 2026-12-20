import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Pause,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Category, Wallet } from '../types/finance';
import { formatDateId, formatRupiah, getTodayIsoDate, parseThousandDigits } from '../utils/finance';
import {
  computeSubscriptionAudit,
  getSubscriptionDueStatus,
  SubscriptionCycle,
  SubscriptionItem,
} from '../utils/plusFeatures';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmDialog } from './ConfirmDialog';
import { CurrencyInput } from './CurrencyInput';
import { ModalPortal } from './ModalPortal';

interface SubscriptionAuditSectionProps {
  subscriptions: SubscriptionItem[];
  categories: Category[];
  wallets: Wallet[];
  hideBalances: boolean;
  onAddSubscription: (input: Omit<SubscriptionItem, 'id' | 'createdAt'>) => void;
  onUpdateSubscription: (
    id: string,
    patch: Partial<Omit<SubscriptionItem, 'id' | 'createdAt'>>
  ) => void;
  onDeleteSubscription: (id: string) => void;
  onRecordPayment: (sub: SubscriptionItem) => void;
}

const SUB_PRESETS: Array<{ name: string; cycle: SubscriptionCycle }> = [
  { name: 'Netflix', cycle: 'monthly' },
  { name: 'Spotify', cycle: 'monthly' },
  { name: 'YouTube Premium', cycle: 'monthly' },
  { name: 'iCloud / Google One', cycle: 'monthly' },
  { name: 'ChatGPT Plus', cycle: 'monthly' },
  { name: 'WiFi / Internet', cycle: 'monthly' },
  { name: 'Gym / Fitness', cycle: 'monthly' },
];

export function SubscriptionAuditSection({
  subscriptions,
  categories,
  wallets,
  hideBalances,
  onAddSubscription,
  onUpdateSubscription,
  onDeleteSubscription,
  onRecordPayment,
}: SubscriptionAuditSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<SubscriptionItem | null>(null);
  const [name, setName] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [billingCycle, setBillingCycle] = useState<SubscriptionCycle>('monthly');
  const [nextRenewalDate, setNextRenewalDate] = useState(getTodayIsoDate);
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const [payTarget, setPayTarget] = useState<SubscriptionItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SubscriptionItem | null>(null);

  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const walletMap = new Map(wallets.map((w) => [w.id, w]));

  const audit = computeSubscriptionAudit(subscriptions);
  const sortedSubscriptions = [...subscriptions].sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return a.nextRenewalDate.localeCompare(b.nextRenewalDate);
  });

  const openAddModal = () => {
    const defaultCat =
      expenseCategories.find(
        (c) =>
          c.name.toLowerCase().includes('langgan') ||
          c.name.toLowerCase().includes('hiburan') ||
          c.name.toLowerCase().includes('tagihan')
      )?.id ||
      expenseCategories[0]?.id ||
      'cat-hiburan';
    setEditingSub(null);
    setName('');
    setAmountInput('');
    setBillingCycle('monthly');
    setNextRenewalDate(getTodayIsoDate());
    setCategoryId(defaultCat);
    setWalletId(wallets[0]?.id || '');
    setNote('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (sub: SubscriptionItem) => {
    setEditingSub(sub);
    setName(sub.name);
    setAmountInput(String(sub.amount));
    setBillingCycle(sub.billingCycle);
    setNextRenewalDate(sub.nextRenewalDate);
    setCategoryId(sub.categoryId);
    setWalletId(sub.walletId);
    setNote(sub.note || '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const amt = parseThousandDigits(amountInput);
    if (!cleanName) {
      setFormError('Nama layanan langganan wajib diisi.');
      return;
    }
    if (!amt || amt <= 0) {
      setFormError('Masukkan nominal biaya lebih dari Rp 0.');
      return;
    }
    if (!nextRenewalDate) {
      setFormError('Pilih tanggal tagih / perpanjangan berikutnya.');
      return;
    }

    const payload: Omit<SubscriptionItem, 'id' | 'createdAt'> = {
      name: cleanName,
      amount: amt,
      billingCycle,
      nextRenewalDate,
      categoryId: categoryId || expenseCategories[0]?.id || 'cat-lainnya-out',
      walletId: walletId || wallets[0]?.id || '',
      active: editingSub ? editingSub.active : true,
      note: note.trim() || undefined,
      lastPaidDate: editingSub?.lastPaidDate,
    };

    if (editingSub) {
      onUpdateSubscription(editingSub.id, payload);
    } else {
      onAddSubscription(payload);
    }
    setModalOpen(false);
    setEditingSub(null);
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
        <div className="flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-[#38BDF8] text-black border-2 border-black nb-shadow-xs flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-xl font-display font-extrabold text-black">Audit Langganan</h2>
            <p className="text-sm font-medium text-neutral-600 mt-0.5">
              Pantau total beban langganan per bulan &amp; per tahun beserta pengingat perpanjangan
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="btn-press h-10 inline-flex items-center gap-2 px-4 rounded-xl bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-sm font-extrabold whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Tambah Langganan</span>
        </button>
      </div>

      {/* Audit Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white nb-card-sm rounded-2xl p-4 flex flex-col justify-between">
          <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-600">
            Rata-Rata / Bulan
          </div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-black mt-1">
            {formatRupiah(audit.monthlyEquivalent, hideBalances)}
          </div>
        </div>
        <div className="bg-[#FEF9C3] nb-card-sm rounded-2xl p-4 flex flex-col justify-between">
          <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-800">
            Total Beban / Tahun
          </div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-rose-700 mt-1">
            {formatRupiah(audit.annualTotal, hideBalances)}
          </div>
        </div>
        <div className="bg-white nb-card-sm rounded-2xl p-4 flex flex-col justify-between">
          <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-600">
            Langganan Aktif
          </div>
          <div className="text-sm font-extrabold text-black mt-1 tabular-nums">
            {audit.activeCount} layanan aktif
            {audit.dueSoonCount > 0 ? (
              <span className="text-amber-700"> · {audit.dueSoonCount} segera perpanjang</span>
            ) : audit.pausedCount > 0 ? (
              <span className="text-neutral-500"> · {audit.pausedCount} dijeda</span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="bg-white nb-card rounded-2xl divide-y-2 divide-neutral-200 overflow-hidden">
        {sortedSubscriptions.length === 0 ? (
          <div className="p-8 sm:p-10 text-center space-y-2">
            <p className="text-sm font-bold text-neutral-700">
              Belum ada daftar langganan yang dicatat.
            </p>
            <p className="text-xs font-medium text-neutral-600">
              Catat langganan seperti Netflix, Spotify, cloud storage, pulsa, atau gym untuk mengaudit total pengeluarannya per tahun.
            </p>
          </div>
        ) : (
          sortedSubscriptions.map((sub) => {
            const cat = categoryMap.get(sub.categoryId);
            const wal = walletMap.get(sub.walletId);
            const due = getSubscriptionDueStatus(sub);
            const yearlyCost = sub.billingCycle === 'monthly' ? sub.amount * 12 : sub.amount;
            const showDueAlert =
              sub.active &&
              (due.status === 'overdue' || due.status === 'today' || due.status === 'soon');

            return (
              <div
                key={sub.id}
                className={`p-4 sm:px-6 sm:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3.5 transition-colors ${
                  sub.active ? 'hover:bg-[#FEF9C3]/40' : 'bg-neutral-50 opacity-75'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-9 h-9 rounded-lg border-2 border-black flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cat?.color ?? '#0284C7' }}
                  >
                    <CategoryIcon icon={cat?.icon ?? 'zap'} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-extrabold text-black truncate">{sub.name}</span>
                      <span className="text-neutral-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-bold text-neutral-700">
                        {sub.billingCycle === 'monthly' ? 'Bulanan' : 'Tahunan'}
                      </span>
                      {showDueAlert && (
                        <>
                          <span className="text-neutral-400" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-extrabold shrink-0 ${
                              due.status === 'overdue' ? 'text-rose-600' : 'text-amber-700'
                            }`}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            <span>{due.label}</span>
                          </span>
                        </>
                      )}
                      {!sub.active && (
                        <>
                          <span className="text-neutral-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[11px] font-extrabold text-neutral-500">Dijeda</span>
                        </>
                      )}
                    </div>
                    <div className="text-xs font-medium text-neutral-600 mt-0.5 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                      <span>Perpanjang: {formatDateId(sub.nextRenewalDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{wal ? wal.name : 'Tanpa dompet'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-neutral-700">
                        {formatRupiah(yearlyCost, hideBalances)}/thn
                      </span>
                      {sub.lastPaidDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 text-emerald-700 font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Terakhir bayar {formatDateId(sub.lastPaidDate)}</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 shrink-0">
                  <span className="text-sm font-extrabold font-mono tabular-nums text-black mr-1">
                    {formatRupiah(sub.amount, hideBalances)}
                    <span className="text-[11px] font-bold text-neutral-600">
                      /{sub.billingCycle === 'monthly' ? 'bln' : 'thn'}
                    </span>
                  </span>

                  <div className="flex items-center gap-1.5">
                    {sub.active && (
                      <button
                        type="button"
                        onClick={() => setPayTarget(sub)}
                        className="btn-press px-3 py-1.5 rounded-lg bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-xs font-extrabold whitespace-nowrap"
                      >
                        Catat Bayar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onUpdateSubscription(sub.id, { active: !sub.active })}
                      title={sub.active ? 'Jeda langganan' : 'Aktifkan langganan'}
                      aria-label={sub.active ? 'Jeda langganan' : 'Aktifkan langganan'}
                      className="btn-press w-8 h-8 rounded-lg border-2 border-transparent hover:border-black hover:bg-[#FDE047] flex items-center justify-center text-neutral-700 hover:text-black"
                    >
                      {sub.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(sub)}
                      aria-label={`Ubah langganan ${sub.name}`}
                      title="Ubah langganan"
                      className="btn-press w-8 h-8 rounded-lg border-2 border-transparent hover:border-black hover:bg-[#FDE047] flex items-center justify-center text-neutral-600 hover:text-black"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(sub)}
                      aria-label={`Hapus langganan ${sub.name}`}
                      title="Hapus langganan"
                      className="btn-press w-8 h-8 rounded-lg border-2 border-transparent hover:border-black hover:bg-[#FB7185] flex items-center justify-center text-neutral-600 hover:text-black"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Subscription Modal */}
      {modalOpen && (
        <ModalPortal
          onClose={() => {
            setModalOpen(false);
            setEditingSub(null);
          }}
        >
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setModalOpen(false);
                setEditingSub(null);
              }
            }}
            className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sub-modal-title"
          >
            <div className="animate-modal-panel w-full max-w-md bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b-2 border-black bg-[#38BDF8] text-black shrink-0">
                <h2 id="sub-modal-title" className="text-lg font-display font-extrabold text-black">
                  {editingSub ? 'Ubah Langganan' : 'Tambah Langganan'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    setEditingSub(null);
                  }}
                  aria-label="Tutup modal langganan"
                  className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                {!editingSub && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-600" />
                      <span>Pilih Cepat Layanan</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SUB_PRESETS.map((p) => (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() => {
                            setName(p.name);
                            setBillingCycle(p.cycle);
                          }}
                          className="btn-press px-2.5 py-1 rounded-lg border-2 border-black bg-white hover:bg-[#FEF9C3] text-[11px] font-bold text-black"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="sub-name"
                    className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5"
                  >
                    Nama Layanan
                  </label>
                  <input
                    id="sub-name"
                    type="text"
                    maxLength={80}
                    placeholder="Contoh: Netflix Family, iCloud 200GB"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setFormError('');
                    }}
                    className="w-full h-11 px-3.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="sub-amt"
                      className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5"
                    >
                      Biaya Langganan (Rp)
                    </label>
                    <CurrencyInput
                      id="sub-amt"
                      value={amountInput}
                      onValueChange={(v) => {
                        setAmountInput(v);
                        setFormError('');
                      }}
                      className="w-full h-11 px-3.5 text-base font-extrabold font-mono tabular-nums text-black bg-white border-2 border-black rounded-xl"
                      required
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sub-cycle"
                      className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5"
                    >
                      Siklus Tagihan
                    </label>
                    <select
                      id="sub-cycle"
                      value={billingCycle}
                      onChange={(e) => setBillingCycle(e.target.value as SubscriptionCycle)}
                      className="w-full h-11 px-3 text-sm font-semibold text-black border-2 border-black rounded-xl bg-white"
                    >
                      <option value="monthly">Bulanan</option>
                      <option value="yearly">Tahunan</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="sub-renew"
                    className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5"
                  >
                    Tanggal Perpanjangan Berikutnya
                  </label>
                  <input
                    id="sub-renew"
                    type="date"
                    value={nextRenewalDate}
                    onChange={(e) => setNextRenewalDate(e.target.value)}
                    className="w-full h-11 px-3.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="sub-cat"
                      className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5"
                    >
                      Kategori Pengeluaran
                    </label>
                    <select
                      id="sub-cat"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full h-11 px-3 text-sm font-semibold text-black border-2 border-black rounded-xl bg-white"
                    >
                      {expenseCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="sub-wal"
                      className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5"
                    >
                      Dompet Pembayar
                    </label>
                    <select
                      id="sub-wal"
                      value={walletId}
                      onChange={(e) => setWalletId(e.target.value)}
                      className="w-full h-11 px-3 text-sm font-semibold text-black border-2 border-black rounded-xl bg-white"
                    >
                      {wallets.length === 0 ? (
                        <option value="">Belum ada dompet</option>
                      ) : (
                        wallets.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="sub-note"
                    className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5"
                  >
                    Catatan (Opsional)
                  </label>
                  <input
                    id="sub-note"
                    type="text"
                    maxLength={120}
                    placeholder="Mis. Paket Family share 4 orang"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full h-11 px-3.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                  />
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-lg px-3 py-2"
                  >
                    {formError}
                  </p>
                )}

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      setEditingSub(null);
                    }}
                    className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-white text-sm font-bold text-black hover:bg-neutral-100"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn-press h-10 px-5 rounded-xl border-2 border-black nb-shadow-xs text-sm font-extrabold text-black bg-[#34D399] hover:bg-[#10B981]"
                  >
                    {editingSub ? 'Simpan Perubahan' : 'Simpan Langganan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      <ConfirmDialog
        isOpen={payTarget !== null}
        variant="primary"
        title="Catat Pembayaran Langganan?"
        description={
          payTarget
            ? `Catat pengeluaran "${payTarget.name}" sebesar ${formatRupiah(
                payTarget.amount,
                hideBalances
              )} dari dompet ${
                walletMap.get(payTarget.walletId)?.name || '-'
              }? Tanggal perpanjangan berikutnya akan otomatis dimajukan 1 ${
                payTarget.billingCycle === 'monthly' ? 'bulan' : 'tahun'
              }.`
            : ''
        }
        confirmLabel="Ya, Catat Bayar"
        onCancel={() => setPayTarget(null)}
        onConfirm={() => {
          if (payTarget) {
            onRecordPayment(payTarget);
            setPayTarget(null);
          }
        }}
      />

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Hapus Langganan?"
        description={
          deleteTarget
            ? `Hapus catatan langganan "${deleteTarget.name}"? Riwayat transaksi yang sudah tercatat sebelumnya tidak ikut terhapus.`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteSubscription(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </section>
  );
}
