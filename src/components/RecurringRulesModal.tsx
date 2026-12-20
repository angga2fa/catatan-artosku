import React, { useState } from 'react';
import { CalendarClock, Check, Pause, Play, Plus, Repeat, Trash2, X } from 'lucide-react';
import { Category, Wallet } from '../types/finance';
import { formatRupiah } from '../utils/finance';
import {
  getPeriodKeyForRule,
  isRecurringRuleDue,
  RecurringFrequency,
  RecurringTransactionRule,
  WEEKDAY_LABELS_ID,
} from '../utils/recurringTx';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmDialog } from './ConfirmDialog';
import { CurrencyInput } from './CurrencyInput';
import { ModalPortal } from './ModalPortal';

interface RecurringRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  rules: RecurringTransactionRule[];
  wallets: Wallet[];
  categories: Category[];
  hideBalances: boolean;
  onAddRule: (input: Omit<RecurringTransactionRule, 'id' | 'createdAt'>) => void;
  onToggleRuleActive: (id: string, active: boolean) => void;
  onDeleteRule: (id: string) => void;
  onRecordRuleNow: (rule: RecurringTransactionRule) => void;
}

export function RecurringRulesModal({
  isOpen,
  onClose,
  rules,
  wallets,
  categories,
  hideBalances,
  onAddRule,
  onToggleRuleActive,
  onDeleteRule,
  onRecordRuleNow,
}: RecurringRulesModalProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [weekday, setWeekday] = useState(1);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<RecurringTransactionRule | null>(null);

  if (!isOpen) return null;

  const filteredCats = categories.filter((c) => c.type === type);
  const effectiveCategoryId =
    filteredCats.find((c) => c.id === categoryId)?.id || filteredCats[0]?.id || '';
  const effectiveWalletId =
    wallets.find((w) => w.id === walletId)?.id || wallets[0]?.id || '';

  const openAddForm = () => {
    setTitle('');
    setType('expense');
    setAmountInput('');
    setCategoryId(categories.find((c) => c.type === 'expense')?.id || '');
    setWalletId(wallets[0]?.id || '');
    setFrequency('monthly');
    setDayOfMonth(String(new Date().getDate()));
    setWeekday(1);
    setNote('');
    setError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountInput.replace(/[^\d]/g, '')) || 0;
    if (!title.trim()) {
      setError('Nama jadwal rutin wajib diisi.');
      return;
    }
    if (numericAmount <= 0) {
      setError('Masukkan nominal lebih dari Rp 0.');
      return;
    }
    if (!effectiveWalletId) {
      setError('Buat minimal 1 dompet terlebih dahulu.');
      return;
    }
    if (!effectiveCategoryId) {
      setError('Pilih kategori terlebih dahulu.');
      return;
    }
    onAddRule({
      title: title.trim(),
      type,
      amount: numericAmount,
      categoryId: effectiveCategoryId,
      walletId: effectiveWalletId,
      frequency,
      dayOfMonth: Math.max(1, Math.min(31, Number(dayOfMonth) || 1)),
      weekday,
      note: note.trim() || title.trim(),
      active: true,
    });
    setFormOpen(false);
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recurring-modal-title"
      >
        <div className="animate-modal-panel w-full max-w-xl bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b-2 border-black bg-[#FDE047] text-black flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-white border-2 border-black flex items-center justify-center shrink-0">
                <Repeat className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 id="recurring-modal-title" className="text-base sm:text-lg font-display font-extrabold text-black truncate">
                  Jadwal Transaksi Rutin
                </h2>
                <p className="text-[11px] font-semibold text-neutral-800 truncate">
                  Gaji, langganan, atau pengeluaran tetap · Catat 1 klik saat jatuh tempo
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal jadwal rutin"
              className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#34D399] text-black flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {!formOpen ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-neutral-600">
                  {rules.length} jadwal tersimpan
                </span>
                <button
                  type="button"
                  onClick={openAddForm}
                  className="btn-press h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-xs font-extrabold"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Tambah Jadwal</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="rounded-xl border-2 border-black bg-[#FEF9C3]/65 p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-display font-extrabold text-black">
                    Buat Jadwal Rutin Baru
                  </h3>
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="text-xs font-extrabold text-neutral-700 hover:text-black underline"
                  >
                    Batal
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setType('expense');
                      setCategoryId(categories.find((c) => c.type === 'expense')?.id || '');
                    }}
                    className={`btn-press h-9 rounded-lg border-2 border-black text-xs font-extrabold ${
                      type === 'expense' ? 'bg-[#FB7185] text-black nb-shadow-xs' : 'bg-white text-black'
                    }`}
                  >
                    Pengeluaran Rutin
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setType('income');
                      setCategoryId(categories.find((c) => c.type === 'income')?.id || '');
                    }}
                    className={`btn-press h-9 rounded-lg border-2 border-black text-xs font-extrabold ${
                      type === 'income' ? 'bg-[#34D399] text-black nb-shadow-xs' : 'bg-white text-black'
                    }`}
                  >
                    Pemasukan Rutin
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="rec-title" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                      Nama Jadwal
                    </label>
                    <input
                      id="rec-title"
                      type="text"
                      maxLength={60}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Mis. Gaji Bulanan, Netflix, WiFi"
                      className="w-full h-10 px-3 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="rec-amount" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                      Nominal (Rp)
                    </label>
                    <CurrencyInput
                      id="rec-amount"
                      value={amountInput}
                      onValueChange={setAmountInput}
                      placeholder="500.000"
                      className="w-full h-10 px-3 text-xs font-extrabold font-mono text-black bg-white border-2 border-black rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="rec-cat" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                      Kategori
                    </label>
                    <select
                      id="rec-cat"
                      value={effectiveCategoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full h-10 px-3 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl"
                    >
                      {filteredCats.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="rec-wallet" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                      Dompet
                    </label>
                    <select
                      id="rec-wallet"
                      value={effectiveWalletId}
                      onChange={(e) => setWalletId(e.target.value)}
                      className="w-full h-10 px-3 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="rec-freq" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                      Frekuensi
                    </label>
                    <select
                      id="rec-freq"
                      value={frequency}
                      onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                      className="w-full h-10 px-3 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl"
                    >
                      <option value="monthly">Setiap Bulan</option>
                      <option value="weekly">Setiap Minggu</option>
                    </select>
                  </div>
                  {frequency === 'monthly' ? (
                    <div>
                      <label htmlFor="rec-dom" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                        Setiap Tanggal (1–31)
                      </label>
                      <input
                        id="rec-dom"
                        type="number"
                        min={1}
                        max={31}
                        value={dayOfMonth}
                        onChange={(e) => setDayOfMonth(e.target.value)}
                        className="w-full h-10 px-3 text-xs font-extrabold font-mono text-black bg-white border-2 border-black rounded-xl"
                      />
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="rec-wd" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                        Setiap Hari
                      </label>
                      <select
                        id="rec-wd"
                        value={weekday}
                        onChange={(e) => setWeekday(Number(e.target.value))}
                        className="w-full h-10 px-3 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl"
                      >
                        {WEEKDAY_LABELS_ID.map((d) => (
                          <option key={d.value} value={d.value}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="rec-note" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                    Catatan Otomatis (Opsional)
                  </label>
                  <input
                    id="rec-note"
                    type="text"
                    maxLength={120}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Mis. Gaji bulanan kantor"
                    className="w-full h-10 px-3 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-[#34D399] hover:bg-[#10B981] nb-shadow-xs text-xs font-extrabold text-black"
                  >
                    Simpan Jadwal Rutin
                  </button>
                </div>
              </form>
            )}

            {rules.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-neutral-300 p-7 text-center space-y-2">
                <CalendarClock className="w-8 h-8 text-neutral-400 mx-auto" />
                <p className="text-xs font-bold text-neutral-700">
                  Belum ada jadwal transaksi rutin.
                </p>
                <p className="text-[11px] text-neutral-500">
                  Tambahkan jadwal gaji bulanan, uang kos, atau langganan supaya bisa langsung dicatat 1 klik saat jatuh tempo.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {rules.map((rule) => {
                  const cat = categories.find((c) => c.id === rule.categoryId);
                  const wal = wallets.find((w) => w.id === rule.walletId);
                  const periodKey = getPeriodKeyForRule(rule);
                  const recordedThisPeriod = rule.lastRecordedPeriod === periodKey;
                  const dueNow = isRecurringRuleDue(rule);
                  const scheduleText =
                    rule.frequency === 'monthly'
                      ? `Tiap tgl ${rule.dayOfMonth}`
                      : `Tiap ${WEEKDAY_LABELS_ID.find((d) => d.value === rule.weekday)?.label || 'Senin'}`;

                  return (
                    <div
                      key={rule.id}
                      className={`rounded-xl border-2 border-black p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        rule.active ? 'bg-white' : 'bg-neutral-100 opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-9 h-9 rounded-lg border-2 border-black flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: cat?.color || '#64748B' }}
                        >
                          <CategoryIcon icon={cat?.icon || 'tag'} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-extrabold text-black truncate">
                              {rule.title}
                            </span>
                            {recordedThisPeriod && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-emerald-700">
                                <Check className="w-3 h-3" />
                                Tercatat periode ini
                              </span>
                            )}
                            {dueNow && !recordedThisPeriod && (
                              <span className="text-[10px] font-extrabold text-amber-700">
                                · Jatuh tempo
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-semibold text-neutral-600 truncate">
                            {scheduleText} · {wal?.name || 'Dompet'} ·{' '}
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
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => onRecordRuleNow(rule)}
                          disabled={!wal}
                          className="btn-press h-8 px-2.5 rounded-lg border-2 border-black bg-[#34D399] hover:bg-[#10B981] nb-shadow-xs text-[11px] font-extrabold text-black disabled:opacity-45"
                        >
                          Catat Sekarang
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleRuleActive(rule.id, !rule.active)}
                          title={rule.active ? 'Jeda jadwal' : 'Aktifkan jadwal'}
                          aria-label={rule.active ? 'Jeda jadwal' : 'Aktifkan jadwal'}
                          className="btn-press w-8 h-8 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] flex items-center justify-center text-black"
                        >
                          {rule.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rule)}
                          title="Hapus jadwal"
                          aria-label="Hapus jadwal"
                          className="btn-press w-8 h-8 rounded-lg border-2 border-black bg-white hover:bg-[#FB7185] flex items-center justify-center text-black"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <ConfirmDialog
          isOpen={deleteTarget !== null}
          title="Hapus Jadwal Rutin?"
          description={
            deleteTarget
              ? `Hapus jadwal "${deleteTarget.title}"? Transaksi yang sudah tercatat sebelumnya tidak akan ikut terhapus.`
              : ''
          }
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            if (deleteTarget) {
              onDeleteRule(deleteTarget.id);
              setDeleteTarget(null);
            }
          }}
        />
      </div>
    </ModalPortal>
  );
}
