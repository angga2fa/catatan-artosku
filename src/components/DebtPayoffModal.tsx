import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Flame, Plus, Snowflake, Sparkles, Trash2, X } from 'lucide-react';
import { DebtRecord } from '../types/finance';
import { formatRupiah, getDebtPaymentSummary, parseThousandDigits } from '../utils/finance';
import { compareSnowballVsAvalanche, SimulatedDebtInput } from '../utils/plusFeatures';
import { CurrencyInput } from './CurrencyInput';
import { ModalPortal } from './ModalPortal';

interface DebtPayoffModalProps {
  isOpen: boolean;
  onClose: () => void;
  debts: DebtRecord[];
  hideBalances: boolean;
}

interface EditableDebtRow {
  id: string;
  name: string;
  balanceStr: string;
  rateStr: string;
  minPayStr: string;
}

function formatMonthsDuration(months: number, cappedUnpaid: boolean): string {
  if (cappedUnpaid) return '> 50 tahun (cicilan kurang)';
  if (months <= 0) return '0 bulan';
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  if (years === 0) return `${months} bulan`;
  if (remMonths === 0) return `${years} thn (${months} bln)`;
  return `${years} thn ${remMonths} bln (${months} bln)`;
}

export function DebtPayoffModal({
  isOpen,
  onClose,
  debts,
  hideBalances,
}: DebtPayoffModalProps) {
  const [rows, setRows] = useState<EditableDebtRow[]>([]);
  const [extraMonthlyStr, setExtraMonthlyStr] = useState('500000');

  useEffect(() => {
    if (!isOpen) return;
    const activeDebts = debts.filter((d) => d.kind === 'debt' && !d.isPaid);
    const seeded: EditableDebtRow[] = activeDebts
      .map((d) => {
        const rem = getDebtPaymentSummary(d).remainingAmount;
        const suggestedMin = Math.min(rem, Math.max(100000, Math.round(rem * 0.1)));
        return {
          id: d.id,
          name: d.note ? `${d.personName} (${d.note.slice(0, 24)})` : d.personName,
          balanceStr: String(rem),
          rateStr: '12',
          minPayStr: String(suggestedMin),
        };
      })
      .filter((r) => parseThousandDigits(r.balanceStr) > 0);
    setRows(seeded);
    setExtraMonthlyStr('500000');
  }, [isOpen, debts]);

  const simInputs = useMemo<SimulatedDebtInput[]>(() => {
    return rows
      .map((r) => ({
        id: r.id,
        name: r.name.trim() || 'Utang',
        balance: parseThousandDigits(r.balanceStr),
        annualRatePct: Math.max(0, Number(r.rateStr.replace(',', '.')) || 0),
        minMonthlyPayment: Math.max(10000, parseThousandDigits(r.minPayStr)),
      }))
      .filter((r) => r.balance > 0);
  }, [rows]);

  const extraMonthly = parseThousandDigits(extraMonthlyStr);
  const totalPrincipal = simInputs.reduce((s, d) => s + d.balance, 0);
  const totalMinPayment = simInputs.reduce((s, d) => s + d.minMonthlyPayment, 0);

  const comparison = useMemo(
    () => compareSnowballVsAvalanche(simInputs, extraMonthly),
    [simInputs, extraMonthly]
  );

  if (!isOpen) return null;

  const addDraftDebtRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: `sim-${Date.now()}-${prev.length + 1}`,
        name: `Utang Simulasi #${prev.length + 1}`,
        balanceStr: '3000000',
        rateStr: '15',
        minPayStr: '300000',
      },
    ]);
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
        aria-labelledby="debt-sim-title"
      >
        <div className="animate-modal-panel w-full max-w-2xl bg-white rounded-2xl nb-card max-h-[92dvh] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b-2 border-black bg-[#FDE047] text-black shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-white border-2 border-black flex items-center justify-center shrink-0">
                <Calculator className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 id="debt-sim-title" className="text-base sm:text-lg font-display font-extrabold text-black truncate">
                  Simulator Pelunasan Utang
                </h2>
                <p className="text-xs font-bold text-black/80 truncate">
                  Bandingkan strategi Snowball vs Avalanche tanpa mengubah catatan asli
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup simulator utang"
              className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-neutral-100 text-black flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
            {/* Editable Debt Rows */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-700">
                    Daftar Utang Disimulasikan ({simInputs.length})
                  </h3>
                  <p className="text-[11px] font-medium text-neutral-600">
                    Sesuaikan bunga/tahun (%) dan cicilan minimum bulanan per utang
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addDraftDebtRow}
                  className="btn-press h-8 px-3 rounded-lg border-2 border-black bg-white hover:bg-[#FEF9C3] text-xs font-extrabold text-black inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Simulasi</span>
                </button>
              </div>

              {rows.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-neutral-300 p-6 text-center space-y-2.5">
                  <p className="text-xs sm:text-sm font-semibold text-neutral-600">
                    Saat ini tidak ada utang aktif. Tambahkan baris simulasi untuk menghitung rencana pelunasan cicilan.
                  </p>
                  <button
                    type="button"
                    onClick={addDraftDebtRow}
                    className="btn-press h-9 px-4 rounded-xl border-2 border-black bg-[#FDE047] hover:bg-yellow-300 text-xs font-extrabold text-black inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Utang Simulasi</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {rows.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-xl border-2 border-black bg-neutral-50 p-3 space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={row.name}
                          maxLength={60}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRows((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, name: val } : r))
                            );
                          }}
                          aria-label="Nama utang"
                          className="flex-1 min-w-0 h-8 px-2.5 text-xs font-extrabold text-black bg-white border border-black rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                          aria-label={`Hapus ${row.name} dari simulasi`}
                          className="w-8 h-8 rounded-lg border border-black bg-white hover:bg-[#FB7185] text-black flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-neutral-600 mb-0.5">
                            Sisa Pokok (Rp)
                          </label>
                          <CurrencyInput
                            value={row.balanceStr}
                            onValueChange={(v) =>
                              setRows((prev) =>
                                prev.map((r) => (r.id === row.id ? { ...r, balanceStr: v } : r))
                              )
                            }
                            className="w-full h-8 px-2 text-xs font-extrabold font-mono text-black bg-white border border-black rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-neutral-600 mb-0.5">
                            Bunga / Thn (%)
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={row.rateStr}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^0-9.,]/g, '');
                              setRows((prev) =>
                                prev.map((r) => (r.id === row.id ? { ...r, rateStr: val } : r))
                              );
                            }}
                            className="w-full h-8 px-2 text-xs font-extrabold font-mono text-black bg-white border border-black rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-neutral-600 mb-0.5">
                            Min. Bayar / Bln
                          </label>
                          <CurrencyInput
                            value={row.minPayStr}
                            onValueChange={(v) =>
                              setRows((prev) =>
                                prev.map((r) => (r.id === row.id ? { ...r, minPayStr: v } : r))
                              )
                            }
                            className="w-full h-8 px-2 text-xs font-extrabold font-mono text-black bg-white border border-black rounded-lg"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Extra Monthly Budget */}
            {simInputs.length > 0 && (
              <>
                <div className="rounded-xl border-2 border-black bg-[#FEF9C3]/65 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label
                        htmlFor="sim-extra"
                        className="block text-xs font-extrabold uppercase tracking-wider text-black"
                      >
                        Anggaran Tambahan / Bulan
                      </label>
                      <p className="text-[11px] font-semibold text-neutral-700">
                        Total cicilan bulanan = Minimum (
                        <span className="font-mono">{formatRupiah(totalMinPayment, hideBalances)}</span>) +
                        Tambahan
                      </p>
                    </div>
                    <div className="w-40">
                      <CurrencyInput
                        id="sim-extra"
                        value={extraMonthlyStr}
                        onValueChange={setExtraMonthlyStr}
                        className="w-full h-9 px-2.5 text-sm font-extrabold font-mono text-right text-black bg-white border-2 border-black rounded-xl"
                      />
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(5000000, Math.round(totalPrincipal * 0.25))}
                    step={100000}
                    value={Math.min(
                      Math.max(5000000, Math.round(totalPrincipal * 0.25)),
                      extraMonthly
                    )}
                    onChange={(e) => setExtraMonthlyStr(e.target.value)}
                    aria-label="Slider anggaran tambahan per bulan"
                    className="w-full accent-black cursor-pointer"
                  />
                </div>

                {/* Recommendation & Baseline Banner */}
                <div className="rounded-xl border-2 border-black bg-[#E0F2FE] px-4 py-3 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-extrabold text-black">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>
                      {comparison.recommended === 'avalanche'
                        ? 'Rekomendasi Hemat Biaya: Metode Avalanche (lunasi bunga tertinggi lebih dulu)'
                        : comparison.recommended === 'snowball'
                        ? 'Rekomendasi: Metode Snowball sama cepatnya dan lebih cepat memberi kemenangan awal'
                        : 'Snowball dan Avalanche memberikan hasil bunga & durasi yang setara untuk skenario ini'}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-neutral-800 font-mono tabular-nums">
                    Jika hanya bayar minimum: lunas{' '}
                    {formatMonthsDuration(comparison.baseline.monthsToPayoff, comparison.baseline.cappedUnpaid)}
                    {' · '}Total bunga {formatRupiah(comparison.baseline.totalInterestPaid, hideBalances)}
                  </div>
                </div>

                {/* Side-by-Side Comparison */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* Snowball Card */}
                  <div className="rounded-2xl border-2 border-black bg-white nb-shadow-xs p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg border-2 border-black bg-[#38BDF8] flex items-center justify-center">
                          <Snowflake className="w-4 h-4 text-black" />
                        </span>
                        <div>
                          <div className="text-sm font-display font-extrabold text-black">
                            Snowball
                          </div>
                          <div className="text-[11px] font-semibold text-neutral-600">
                            Saldo terkecil dulu (motivasi cepat)
                          </div>
                        </div>
                      </div>
                      {comparison.recommended === 'snowball' && (
                        <span className="text-[11px] font-extrabold text-emerald-700">Terbaik</span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-black/25 bg-neutral-50 p-2.5 text-xs">
                      <div>
                        <div className="text-[10px] font-bold text-neutral-600">Estimasi Lunas</div>
                        <div className="font-extrabold font-mono text-black mt-0.5">
                          {formatMonthsDuration(
                            comparison.snowball.monthsToPayoff,
                            comparison.snowball.cappedUnpaid
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold text-neutral-600">Total Bunga</div>
                        <div className="font-extrabold font-mono text-rose-600 mt-0.5">
                          {formatRupiah(comparison.snowball.totalInterestPaid, hideBalances)}
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] font-bold text-emerald-700 font-mono">
                      Hemat {formatRupiah(comparison.snowballInterestSaved, hideBalances)} ·{' '}
                      {comparison.snowballMonthsSaved} bln lebih cepat
                    </div>

                    <div className="space-y-1 pt-1 border-t border-neutral-200">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-600">
                        Urutan Pelunasan
                      </div>
                      {comparison.snowball.payoffOrder.map((item, idx) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-xs font-semibold"
                        >
                          <span className="truncate text-black">
                            #{idx + 1} {item.name}
                          </span>
                          <span className="font-mono text-neutral-700 shrink-0">
                            Bln {item.payoffMonth}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Avalanche Card */}
                  <div className="rounded-2xl border-2 border-black bg-white nb-shadow-xs p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg border-2 border-black bg-[#FB7185] flex items-center justify-center">
                          <Flame className="w-4 h-4 text-black" />
                        </span>
                        <div>
                          <div className="text-sm font-display font-extrabold text-black">
                            Avalanche
                          </div>
                          <div className="text-[11px] font-semibold text-neutral-600">
                            Bunga tertinggi dulu (paling hemat)
                          </div>
                        </div>
                      </div>
                      {comparison.recommended === 'avalanche' && (
                        <span className="text-[11px] font-extrabold text-emerald-700">Terhemat</span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-black/25 bg-neutral-50 p-2.5 text-xs">
                      <div>
                        <div className="text-[10px] font-bold text-neutral-600">Estimasi Lunas</div>
                        <div className="font-extrabold font-mono text-black mt-0.5">
                          {formatMonthsDuration(
                            comparison.avalanche.monthsToPayoff,
                            comparison.avalanche.cappedUnpaid
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold text-neutral-600">Total Bunga</div>
                        <div className="font-extrabold font-mono text-rose-600 mt-0.5">
                          {formatRupiah(comparison.avalanche.totalInterestPaid, hideBalances)}
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] font-bold text-emerald-700 font-mono">
                      Hemat {formatRupiah(comparison.avalancheInterestSaved, hideBalances)} ·{' '}
                      {comparison.avalancheMonthsSaved} bln lebih cepat
                    </div>

                    <div className="space-y-1 pt-1 border-t border-neutral-200">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-600">
                        Urutan Pelunasan
                      </div>
                      {comparison.avalanche.payoffOrder.map((item, idx) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-xs font-semibold"
                        >
                          <span className="truncate text-black">
                            #{idx + 1} {item.name}
                          </span>
                          <span className="font-mono text-neutral-700 shrink-0">
                            Bln {item.payoffMonth}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
