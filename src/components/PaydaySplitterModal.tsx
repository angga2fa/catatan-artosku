import React, { useEffect, useMemo, useState } from 'react';
import { SplitSquareVertical, X } from 'lucide-react';
import { Category, SavingsGoal, Wallet } from '../types/finance';
import { formatRupiah, parseThousandDigits } from '../utils/finance';
import { ConfirmDialog } from './ConfirmDialog';
import { CurrencyInput } from './CurrencyInput';
import { ModalPortal } from './ModalPortal';

export interface PaydayAllocationPlan {
  sourceWalletId: string;
  totalIncome: number;
  recordIncomeTx: boolean;
  incomeCategoryId: string;
  note: string;
  transfers: Array<{ toWalletId: string; amount: number; label: string }>;
  goalDeposits: Array<{ goalId: string; amount: number; label: string }>;
}

interface PaydaySplitterModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallets: Wallet[];
  categories: Category[];
  goals: SavingsGoal[];
  hideBalances: boolean;
  onApplyPaydaySplit: (plan: PaydayAllocationPlan) => void;
}

const PRESETS = [
  { label: '50 / 30 / 20 (Standar)', needs: 50, wants: 30, savings: 20 },
  { label: '60 / 20 / 20 (Keluarga)', needs: 60, wants: 20, savings: 20 },
  { label: '70 / 20 / 10 (Cicilan)', needs: 70, wants: 20, savings: 10 },
];

export function PaydaySplitterModal({
  isOpen,
  onClose,
  wallets,
  categories,
  goals,
  hideBalances,
  onApplyPaydaySplit,
}: PaydaySplitterModalProps) {
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === 'income'),
    [categories]
  );
  const [amountInput, setAmountInput] = useState('');
  const [sourceWalletId, setSourceWalletId] = useState('');
  const [recordIncomeTx, setRecordIncomeTx] = useState(true);
  const [incomeCategoryId, setIncomeCategoryId] = useState('');
  const [needsPct, setNeedsPct] = useState(50);
  const [wantsPct, setWantsPct] = useState(30);
  const [savingsPct, setSavingsPct] = useState(20);
  const [needsWalletId, setNeedsWalletId] = useState('');
  const [wantsWalletId, setWantsWalletId] = useState('');
  const [savingsMode, setSavingsMode] = useState<'wallet' | 'goal'>('wallet');
  const [savingsWalletId, setSavingsWalletId] = useState('');
  const [savingsGoalId, setSavingsGoalId] = useState('');
  const [error, setError] = useState('');
  const [pendingPlan, setPendingPlan] = useState<PaydayAllocationPlan | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const firstWallet = wallets[0]?.id || '';
    const secondWallet = wallets[1]?.id || firstWallet;
    const thirdWallet = wallets[2]?.id || secondWallet;
    setAmountInput('5000000');
    setSourceWalletId(firstWallet);
    setRecordIncomeTx(true);
    const gajiCat = incomeCategories.find((c) => c.name.toLowerCase().includes('gaji'));
    setIncomeCategoryId(gajiCat?.id || incomeCategories[0]?.id || 'cat-gaji');
    setNeedsPct(50);
    setWantsPct(30);
    setSavingsPct(20);
    setNeedsWalletId(firstWallet);
    setWantsWalletId(secondWallet);
    setSavingsWalletId(thirdWallet);
    setSavingsGoalId(goals[0]?.id || '');
    setSavingsMode(goals.length > 0 ? 'goal' : 'wallet');
    setError('');
    setPendingPlan(null);
  }, [isOpen, wallets, goals, incomeCategories]);

  if (!isOpen) return null;

  const totalAmount = parseThousandDigits(amountInput);
  const pctSum = needsPct + wantsPct + savingsPct;
  const needsAmount = Math.round((totalAmount * needsPct) / 100);
  const wantsAmount = Math.round((totalAmount * wantsPct) / 100);
  const savingsAmount = Math.max(0, totalAmount - needsAmount - wantsAmount);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceWalletId) {
      setError('Tambahkan minimal 1 dompet terlebih dahulu.');
      return;
    }
    if (totalAmount <= 0) {
      setError('Masukkan nominal gaji atau dana yang akan dibagi.');
      return;
    }
    if (pctSum !== 100) {
      setError(`Total persentase harus 100% (saat ini ${pctSum}%).`);
      return;
    }

    const transfers: PaydayAllocationPlan['transfers'] = [];
    const goalDeposits: PaydayAllocationPlan['goalDeposits'] = [];

    if (needsAmount > 0 && needsWalletId && needsWalletId !== sourceWalletId) {
      transfers.push({ toWalletId: needsWalletId, amount: needsAmount, label: 'Pos Kebutuhan' });
    }
    if (wantsAmount > 0 && wantsWalletId && wantsWalletId !== sourceWalletId) {
      transfers.push({ toWalletId: wantsWalletId, amount: wantsAmount, label: 'Pos Keinginan' });
    }
    if (savingsAmount > 0) {
      if (savingsMode === 'goal' && savingsGoalId) {
        goalDeposits.push({ goalId: savingsGoalId, amount: savingsAmount, label: 'Pos Tabungan' });
      } else if (savingsWalletId && savingsWalletId !== sourceWalletId) {
        transfers.push({ toWalletId: savingsWalletId, amount: savingsAmount, label: 'Pos Tabungan' });
      }
    }

    if (!recordIncomeTx && transfers.length === 0 && goalDeposits.length === 0) {
      setError(
        'Pilih minimal satu dompet tujuan berbeda atau Target Tabungan (atau centang catat pemasukan) agar pembagian dapat dijalankan.'
      );
      return;
    }

    setPendingPlan({
      sourceWalletId,
      totalIncome: totalAmount,
      recordIncomeTx,
      incomeCategoryId,
      note: 'Alokasi Gaji (Payday Splitter)',
      transfers,
      goalDeposits,
    });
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
        aria-labelledby="payday-title"
      >
        <div className="animate-modal-panel w-full max-w-lg bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b-2 border-black bg-[#34D399] text-black shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-white border-2 border-black flex items-center justify-center shrink-0">
                <SplitSquareVertical className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 id="payday-title" className="text-base sm:text-lg font-display font-extrabold text-black truncate">
                  Bagi Gaji Otomatis (50/30/20)
                </h2>
                <p className="text-xs font-bold text-black/80 truncate">
                  Alokasikan gaji ke dompet &amp; target tabungan dalam 1 klik
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal bagi gaji"
              className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="pd-amt" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                  Nominal Gaji / Dana (Rp)
                </label>
                <CurrencyInput
                  id="pd-amt"
                  value={amountInput}
                  onValueChange={(v) => {
                    setAmountInput(v);
                    setError('');
                  }}
                  className="w-full h-11 px-3.5 text-base font-extrabold font-mono text-black bg-white border-2 border-black rounded-xl"
                  required
                />
              </div>
              <div>
                <label htmlFor="pd-source" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                  Dompet Penerima / Sumber
                </label>
                <select
                  id="pd-source"
                  value={sourceWalletId}
                  onChange={(e) => setSourceWalletId(e.target.value)}
                  className="w-full h-11 px-3 text-xs sm:text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatRupiah(w.balance, hideBalances)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl border-2 border-black bg-neutral-50 p-3 space-y-2">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={recordIncomeTx}
                  onChange={(e) => setRecordIncomeTx(e.target.checked)}
                  className="w-4 h-4 accent-black rounded border-2 border-black"
                />
                <span className="text-xs font-extrabold text-black">
                  Catat nominal ini sebagai Pemasukan Baru di dompet sumber
                </span>
              </label>
              {recordIncomeTx && (
                <select
                  aria-label="Kategori pemasukan gaji"
                  value={incomeCategoryId}
                  onChange={(e) => setIncomeCategoryId(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-bold text-black bg-white border border-black rounded-lg"
                >
                  {incomeCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      Kategori: {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Presets */}
            <div className="space-y-1.5">
              <span className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700">
                Pilih Rasio Pembagian
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => {
                  const active = needsPct === p.needs && wantsPct === p.wants && savingsPct === p.savings;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setNeedsPct(p.needs);
                        setWantsPct(p.wants);
                        setSavingsPct(p.savings);
                        setError('');
                      }}
                      className={`btn-press px-2.5 py-1.5 rounded-lg border-2 border-black text-xs font-extrabold ${
                        active ? 'bg-[#FDE047] text-black nb-shadow-xs' : 'bg-white text-black hover:bg-[#FEF9C3]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Pos Allocation */}
            <div className="space-y-2.5">
              {/* Needs */}
              <div className="rounded-xl border-2 border-black bg-white p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-black">1. Kebutuhan Pokok</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold font-mono text-emerald-700 tabular-nums">
                      {formatRupiah(needsAmount, hideBalances)}
                    </span>
                    <div className="flex items-center border-2 border-black rounded-lg overflow-hidden bg-neutral-50">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label="Persentase kebutuhan pokok"
                        value={needsPct}
                        onChange={(e) => setNeedsPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                        className="w-12 h-7 text-center text-xs font-extrabold font-mono bg-transparent focus:outline-none"
                      />
                      <span className="pr-1.5 text-[11px] font-bold">%</span>
                    </div>
                  </div>
                </div>
                <select
                  aria-label="Dompet tujuan kebutuhan pokok"
                  value={needsWalletId}
                  onChange={(e) => setNeedsWalletId(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-semibold text-black bg-neutral-50 border border-black rounded-lg"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.id === sourceWalletId
                        ? `Tetap di ${w.name} (Tidak perlu transfer)`
                        : `Transfer ke ${w.name}`}
                    </option>
                  ))}
                </select>
              </div>

              {/* Wants */}
              <div className="rounded-xl border-2 border-black bg-white p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-black">2. Keinginan &amp; Gaya Hidup</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold font-mono text-sky-700 tabular-nums">
                      {formatRupiah(wantsAmount, hideBalances)}
                    </span>
                    <div className="flex items-center border-2 border-black rounded-lg overflow-hidden bg-neutral-50">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label="Persentase keinginan"
                        value={wantsPct}
                        onChange={(e) => setWantsPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                        className="w-12 h-7 text-center text-xs font-extrabold font-mono bg-transparent focus:outline-none"
                      />
                      <span className="pr-1.5 text-[11px] font-bold">%</span>
                    </div>
                  </div>
                </div>
                <select
                  aria-label="Dompet tujuan keinginan"
                  value={wantsWalletId}
                  onChange={(e) => setWantsWalletId(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-semibold text-black bg-neutral-50 border border-black rounded-lg"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.id === sourceWalletId
                        ? `Tetap di ${w.name} (Tidak perlu transfer)`
                        : `Transfer ke ${w.name}`}
                    </option>
                  ))}
                </select>
              </div>

              {/* Savings */}
              <div className="rounded-xl border-2 border-black bg-[#ECFDF5] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-black">3. Tabungan &amp; Target</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold font-mono text-emerald-700 tabular-nums">
                      {formatRupiah(savingsAmount, hideBalances)}
                    </span>
                    <div className="flex items-center border-2 border-black rounded-lg overflow-hidden bg-white">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label="Persentase tabungan"
                        value={savingsPct}
                        onChange={(e) => setSavingsPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                        className="w-12 h-7 text-center text-xs font-extrabold font-mono bg-transparent focus:outline-none"
                      />
                      <span className="pr-1.5 text-[11px] font-bold">%</span>
                    </div>
                  </div>
                </div>

                {goals.length > 0 && (
                  <div className="grid grid-cols-2 gap-1 p-0.5 bg-white border border-black rounded-lg">
                    <button
                      type="button"
                      onClick={() => setSavingsMode('goal')}
                      className={`py-1 rounded-md text-[11px] font-extrabold ${
                        savingsMode === 'goal' ? 'bg-[#34D399] text-black border border-black' : 'text-neutral-700'
                      }`}
                    >
                      Setor ke Target
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavingsMode('wallet')}
                      className={`py-1 rounded-md text-[11px] font-extrabold ${
                        savingsMode === 'wallet' ? 'bg-[#34D399] text-black border border-black' : 'text-neutral-700'
                      }`}
                    >
                      Transfer ke Dompet
                    </button>
                  </div>
                )}

                {savingsMode === 'goal' && goals.length > 0 ? (
                  <select
                    aria-label="Target tabungan tujuan"
                    value={savingsGoalId}
                    onChange={(e) => setSavingsGoalId(e.target.value)}
                    className="w-full h-9 px-2.5 text-xs font-semibold text-black bg-white border border-black rounded-lg"
                  >
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        Setor ke target: {g.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    aria-label="Dompet tujuan tabungan"
                    value={savingsWalletId}
                    onChange={(e) => setSavingsWalletId(e.target.value)}
                    className="w-full h-9 px-2.5 text-xs font-semibold text-black bg-white border border-black rounded-lg"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.id === sourceWalletId
                          ? `Tetap di ${w.name} (Tidak perlu transfer)`
                          : `Transfer ke ${w.name}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div
                className={`text-xs font-extrabold text-right font-mono ${
                  pctSum === 100 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                Total Alokasi: {pctSum}%
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-white text-sm font-bold text-black hover:bg-neutral-100"
              >
                Batal
              </button>
              <button
                type="submit"
                className="btn-press h-10 px-5 rounded-xl border-2 border-black nb-shadow-xs text-sm font-extrabold text-black bg-[#FDE047] hover:bg-yellow-300"
              >
                Jalankan Pembagian
              </button>
            </div>
          </form>
        </div>

        <ConfirmDialog
          isOpen={pendingPlan !== null}
          variant="primary"
          title="Jalankan Bagi Gaji Sekarang?"
          description={
            pendingPlan
              ? `${
                  pendingPlan.recordIncomeTx
                    ? `Pemasukan ${formatRupiah(pendingPlan.totalIncome, hideBalances)} akan dicatat, `
                    : ''
                }lalu ${pendingPlan.transfers.length} transfer dompet dan ${pendingPlan.goalDeposits.length} setoran target akan diproses otomatis.`
              : ''
          }
          confirmLabel="Ya, Bagi Sekarang"
          onCancel={() => setPendingPlan(null)}
          onConfirm={() => {
            if (pendingPlan) {
              onApplyPaydaySplit(pendingPlan);
              setPendingPlan(null);
              onClose();
            }
          }}
        />
      </div>
    </ModalPortal>
  );
}
