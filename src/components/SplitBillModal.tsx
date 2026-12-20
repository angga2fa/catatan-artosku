import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Share2, Trash2, Users, X } from 'lucide-react';
import { Category, DebtRecord, Transaction, Wallet } from '../types/finance';
import {
  formatRupiah,
  getCurrentTimeHHMM,
  getTodayIsoDate,
  parseThousandDigits,
} from '../utils/finance';
import { computeEvenSplitAmounts } from '../utils/proFeatures';
import { ShareSplitCardData } from '../utils/plusFeatures';
import { ConfirmDialog } from './ConfirmDialog';
import { CurrencyInput } from './CurrencyInput';
import { ModalPortal } from './ModalPortal';
import { ShareSplitCardModal } from './ShareSplitCardModal';

export interface SplitBillApplyPayload {
  payerMode: 'me' | 'friend';
  title: string;
  date: string;
  myShare: number;
  walletId?: string;
  categoryId: string;
  friendShares: Array<{ name: string; amount: number }>;
  friendPayerName?: string;
  dueDate?: string;
}

interface SplitBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallets: Wallet[];
  categories: Category[];
  hideBalances: boolean;
  onApplySplitBill: (payload: SplitBillApplyPayload) => void;
}

interface FriendDraft {
  id: string;
  name: string;
  customAmount: string;
}

export function SplitBillModal({
  isOpen,
  onClose,
  wallets,
  categories,
  hideBalances,
  onApplySplitBill,
}: SplitBillModalProps) {
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayIsoDate);
  const [payerMode, setPayerMode] = useState<'me' | 'friend'>('me');
  const [friendPayerName, setFriendPayerName] = useState('');
  const [walletId, setWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [billSubtotal, setBillSubtotal] = useState('');
  const [extraFee, setExtraFee] = useState('');
  const [discount, setDiscount] = useState('');
  const [splitMethod, setSplitMethod] = useState<'even' | 'custom'>('even');
  const [myCustomShare, setMyCustomShare] = useState('');
  const [friends, setFriends] = useState<FriendDraft[]>([
    { id: 'f-1', name: '', customAmount: '' },
  ]);
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState('');
  const [pendingPayload, setPendingPayload] = useState<SplitBillApplyPayload | null>(null);
  const [shareCardData, setShareCardData] = useState<ShareSplitCardData | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle('');
    setDate(getTodayIsoDate());
    setPayerMode('me');
    setFriendPayerName('');
    setWalletId(wallets[0]?.id || '');
    const foodCat = expenseCategories.find((c) => c.name.toLowerCase().includes('makan'));
    setCategoryId(foodCat?.id || expenseCategories[0]?.id || 'cat-lainnya-out');
    setBillSubtotal('');
    setExtraFee('');
    setDiscount('');
    setSplitMethod('even');
    setMyCustomShare('');
    setFriends([{ id: `f-${Date.now()}`, name: '', customAmount: '' }]);
    setDueDate('');
    setError('');
    setPendingPayload(null);
  }, [isOpen, wallets, expenseCategories]);

  if (!isOpen) return null;

  const subtotalNum = parseThousandDigits(billSubtotal);
  const extraNum = parseThousandDigits(extraFee);
  const discountNum = parseThousandDigits(discount);
  const netBillTotal = Math.max(0, subtotalNum + extraNum - discountNum);

  const participantCount = 1 + friends.length;
  const evenShares = computeEvenSplitAmounts(netBillTotal, participantCount);
  const evenMyShare = evenShares[0] ?? 0;

  const customMyShareNum = parseThousandDigits(myCustomShare);
  const customFriendsSum = friends.reduce((s, f) => s + parseThousandDigits(f.customAmount), 0);
  const customTotal = customMyShareNum + customFriendsSum;
  const customDiff = netBillTotal - customTotal;

  const effectiveMyShare = splitMethod === 'even' ? evenMyShare : customMyShareNum;
  const resolvedShares = friends.map((f, idx) => ({
    name: f.name.trim(),
    amount:
      splitMethod === 'even'
        ? evenShares[idx + 1] ?? 0
        : parseThousandDigits(f.customAmount),
  }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Masukkan nama acara atau patungan (mis. Makan Malam).');
      return;
    }
    if (netBillTotal <= 0) {
      setError('Total tagihan bersih harus lebih dari Rp 0.');
      return;
    }
    if (payerMode === 'me') {
      if (wallets.length > 0 && !walletId) {
        setError('Pilih dompet yang dipakai membayar.');
        return;
      }
      const validFriends = resolvedShares.filter((f) => f.name.length > 0 && f.amount > 0);
      if (validFriends.length === 0) {
        setError('Isi minimal 1 nama teman beserta nominal porsinya.');
        return;
      }
      if (splitMethod === 'custom' && netBillTotal > 0 && customDiff !== 0) {
        setError(
          `Jumlah porsi (${formatRupiah(customTotal)}) belum sama dengan total tagihan (${formatRupiah(
            netBillTotal
          )}).`
        );
        return;
      }
      setPendingPayload({
        payerMode: 'me',
        title: title.trim(),
        date: date || getTodayIsoDate(),
        myShare: effectiveMyShare,
        walletId: walletId || undefined,
        categoryId,
        friendShares: validFriends,
        dueDate: dueDate || undefined,
      });
    } else {
      if (!friendPayerName.trim()) {
        setError('Masukkan nama teman yang membayar tagihan terlebih dahulu.');
        return;
      }
      if (effectiveMyShare <= 0) {
        setError('Porsi utang Anda harus lebih dari Rp 0.');
        return;
      }
      setPendingPayload({
        payerMode: 'friend',
        title: title.trim(),
        date: date || getTodayIsoDate(),
        myShare: effectiveMyShare,
        categoryId,
        friendShares: [],
        friendPayerName: friendPayerName.trim(),
        dueDate: dueDate || undefined,
      });
    }
  };

  const handleOpenShareCard = () => {
    if (netBillTotal <= 0) {
      setError('Isi total tagihan terlebih dahulu sebelum membuat kartu rincian.');
      return;
    }
    const participants =
      payerMode === 'me'
        ? resolvedShares
            .filter((f) => f.amount > 0)
            .map((f, idx) => ({
              name: f.name || `Teman #${idx + 1}`,
              amount: f.amount,
              statusLabel: 'Belum transfer',
            }))
        : [
            {
              name: friendPayerName.trim() || 'Teman Pembayar',
              amount: netBillTotal,
              statusLabel: 'Pembayar utama',
            },
          ];
    if (participants.length === 0) {
      setError('Tambahkan minimal 1 peserta dengan nominal porsi lebih dari Rp 0.');
      return;
    }
    const chosenWallet = wallets.find((w) => w.id === walletId);
    setShareCardData({
      title: title.trim() || 'Patungan Bersama',
      date: date || getTodayIsoDate(),
      totalAmount: netBillTotal,
      myShare: effectiveMyShare > 0 ? effectiveMyShare : undefined,
      participants,
      paymentWallet: chosenWallet
        ? { name: chosenWallet.name, accountNumber: chosenWallet.accountNumber }
        : undefined,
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
        aria-labelledby="split-bill-title"
      >
        <div className="animate-modal-panel w-full max-w-lg bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b-2 border-black bg-[#38BDF8] text-black shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-white border-2 border-black flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 id="split-bill-title" className="text-base sm:text-lg font-display font-extrabold text-black truncate">
                  Patungan / Split Bill
                </h2>
                <p className="text-xs font-bold text-black/80 truncate">
                  Otomatis catat porsi pribadi &amp; piutang teman
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal patungan"
              className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {/* Payer Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 border-2 border-black rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setPayerMode('me');
                  setError('');
                }}
                className={`py-2 px-2.5 rounded-lg text-xs font-extrabold border-2 transition-colors ${
                  payerMode === 'me'
                    ? 'bg-[#34D399] text-black border-black'
                    : 'border-transparent text-neutral-700 hover:text-black'
                }`}
              >
                Saya Bayar Dulu
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayerMode('friend');
                  setError('');
                }}
                className={`py-2 px-2.5 rounded-lg text-xs font-extrabold border-2 transition-colors ${
                  payerMode === 'friend'
                    ? 'bg-[#FDE047] text-black border-black'
                    : 'border-transparent text-neutral-700 hover:text-black'
                }`}
              >
                Teman Bayar Dulu
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="sb-title" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                  Nama Acara / Struk
                </label>
                <input
                  id="sb-title"
                  type="text"
                  maxLength={80}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setError('');
                  }}
                  placeholder="Mis. Makan Malam Tim"
                  className="w-full h-10 px-3 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                  required
                />
              </div>
              <div>
                <label htmlFor="sb-date" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                  Tanggal
                </label>
                <input
                  id="sb-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="sb-subtotal" className="block text-[11px] font-extrabold uppercase tracking-wider text-neutral-700 mb-1">
                  Tagihan Pokok (Rp)
                </label>
                <CurrencyInput
                  id="sb-subtotal"
                  value={billSubtotal}
                  onValueChange={(v) => {
                    setBillSubtotal(v);
                    setError('');
                  }}
                  placeholder="300.000"
                  className="w-full h-10 px-3 text-sm font-extrabold font-mono text-black bg-white border-2 border-black rounded-xl"
                  required
                />
              </div>
              <div>
                <label htmlFor="sb-extra" className="block text-[11px] font-extrabold uppercase tracking-wider text-neutral-700 mb-1">
                  Pajak / Ongkir (+)
                </label>
                <CurrencyInput
                  id="sb-extra"
                  value={extraFee}
                  onValueChange={setExtraFee}
                  placeholder="0"
                  className="w-full h-10 px-3 text-sm font-bold font-mono text-black bg-white border-2 border-black rounded-xl"
                />
              </div>
              <div>
                <label htmlFor="sb-discount" className="block text-[11px] font-extrabold uppercase tracking-wider text-neutral-700 mb-1">
                  Diskon / Promo (-)
                </label>
                <CurrencyInput
                  id="sb-discount"
                  value={discount}
                  onValueChange={setDiscount}
                  placeholder="0"
                  className="w-full h-10 px-3 text-sm font-bold font-mono text-black bg-white border-2 border-black rounded-xl"
                />
              </div>
            </div>

            <div className="rounded-xl border-2 border-black bg-[#FEF9C3] px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="font-bold text-black">Total Tagihan Bersih</span>
              <span className="text-sm font-extrabold font-mono tabular-nums text-black">
                {formatRupiah(netBillTotal, hideBalances)}
              </span>
            </div>

            {payerMode === 'me' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sb-wallet" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Dompet Pembayar
                  </label>
                  <select
                    id="sb-wallet"
                    value={walletId}
                    onChange={(e) => setWalletId(e.target.value)}
                    className="w-full h-10 px-3 text-xs sm:text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                  >
                    {wallets.length === 0 ? (
                      <option value="">Tanpa dompet</option>
                    ) : (
                      wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({formatRupiah(w.balance, hideBalances)})
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label htmlFor="sb-cat" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Kategori Porsi Saya
                  </label>
                  <select
                    id="sb-cat"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-10 px-3 text-xs sm:text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                  >
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="sb-payer-name" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                  Nama Teman yang Membayar Dulu
                </label>
                <input
                  id="sb-payer-name"
                  type="text"
                  maxLength={80}
                  value={friendPayerName}
                  onChange={(e) => {
                    setFriendPayerName(e.target.value);
                    setError('');
                  }}
                  placeholder="Mis. Budi"
                  className="w-full h-10 px-3 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                  required
                />
              </div>
            )}

            {/* Split Method */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-700">
                  Peserta ({participantCount} orang)
                </span>
                <div className="inline-flex p-0.5 rounded-lg bg-neutral-100 border-2 border-black">
                  <button
                    type="button"
                    onClick={() => setSplitMethod('even')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold ${
                      splitMethod === 'even' ? 'bg-[#FDE047] text-black border border-black' : 'text-neutral-700'
                    }`}
                  >
                    Bagi Rata
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSplitMethod('custom');
                      if (!myCustomShare && evenMyShare > 0) {
                        setMyCustomShare(String(evenMyShare));
                      }
                      setFriends((prev) =>
                        prev.map((f, idx) =>
                          f.customAmount
                            ? f
                            : { ...f, customAmount: String(evenShares[idx + 1] ?? 0) }
                        )
                      );
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold ${
                      splitMethod === 'custom' ? 'bg-[#FDE047] text-black border border-black' : 'text-neutral-700'
                    }`}
                  >
                    Nominal Custom
                  </button>
                </div>
              </div>

              <div className="rounded-xl border-2 border-black bg-neutral-50 p-3 space-y-2">
                {/* Saya row */}
                <div className="flex items-center justify-between gap-2 bg-white rounded-lg border-2 border-black px-3 py-2">
                  <span className="text-xs font-extrabold text-black">Saya (Porsi Pribadi)</span>
                  {splitMethod === 'even' ? (
                    <span className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-emerald-700">
                      {formatRupiah(evenMyShare, hideBalances)}
                    </span>
                  ) : (
                    <CurrencyInput
                      aria-label="Nominal porsi saya"
                      value={myCustomShare}
                      onValueChange={(v) => {
                        setMyCustomShare(v);
                        setError('');
                      }}
                      placeholder="0"
                      className="w-32 h-8 px-2.5 text-xs font-extrabold font-mono text-right text-black bg-white border border-black rounded-lg"
                    />
                  )}
                </div>

                {/* Friends rows */}
                {payerMode === 'me' ? (
                  <>
                    {friends.map((friend, idx) => (
                      <div
                        key={friend.id}
                        className="flex items-center gap-2 bg-white rounded-lg border-2 border-black px-2.5 py-2"
                      >
                        <input
                          type="text"
                          maxLength={60}
                          value={friend.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFriends((prev) =>
                              prev.map((f) => (f.id === friend.id ? { ...f, name: val } : f))
                            );
                            setError('');
                          }}
                          placeholder={`Nama teman #${idx + 1}`}
                          aria-label={`Nama teman #${idx + 1}`}
                          className="flex-1 min-w-0 h-8 px-2 text-xs font-bold text-black bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-none focus:border-black"
                        />
                        {splitMethod === 'even' ? (
                          <span className="text-xs font-extrabold font-mono tabular-nums text-black shrink-0">
                            {formatRupiah(evenShares[idx + 1] ?? 0, hideBalances)}
                          </span>
                        ) : (
                          <CurrencyInput
                            aria-label={`Nominal teman #${idx + 1}`}
                            value={friend.customAmount}
                            onValueChange={(v) => {
                              setFriends((prev) =>
                                prev.map((f) => (f.id === friend.id ? { ...f, customAmount: v } : f))
                              );
                              setError('');
                            }}
                            placeholder="0"
                            className="w-28 h-8 px-2 text-xs font-extrabold font-mono text-right text-black bg-white border border-black rounded-lg shrink-0"
                          />
                        )}
                        {friends.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setFriends((prev) => prev.filter((f) => f.id !== friend.id))
                            }
                            aria-label={`Hapus teman #${idx + 1}`}
                            className="w-7 h-7 rounded-md border border-black bg-[#FB7185] text-black flex items-center justify-center shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setFriends((prev) => [
                          ...prev,
                          { id: `f-${Date.now()}-${prev.length + 1}`, name: '', customAmount: '' },
                        ])
                      }
                      className="btn-press w-full h-9 rounded-lg border-2 border-dashed border-black bg-white hover:bg-[#FEF9C3] text-xs font-extrabold text-black inline-flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Teman Patungan</span>
                    </button>
                  </>
                ) : (
                  <p className="text-[11px] font-semibold text-neutral-600">
                    Mode Teman Bayar Dulu akan mencatat porsi Anda (
                    <strong className="font-mono text-black">
                      {formatRupiah(effectiveMyShare, hideBalances)}
                    </strong>
                    ) sebagai Utang Saya ke {friendPayerName || 'teman pembayar'}.
                  </p>
                )}

                {splitMethod === 'custom' && netBillTotal > 0 && customDiff !== 0 && (
                  <div className="text-xs font-bold text-rose-600 font-mono text-right">
                    {customDiff > 0
                      ? `Kurang ${formatRupiah(customDiff, hideBalances)} dari total tagihan`
                      : `Kelebihan ${formatRupiah(Math.abs(customDiff), hideBalances)}`}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="sb-due" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                Tenggat Pelunasan (Opsional)
              </label>
              <input
                id="sb-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleOpenShareCard}
                className="btn-press h-10 px-3.5 rounded-xl border-2 border-black bg-[#FDE047] hover:bg-yellow-300 text-xs sm:text-sm font-extrabold text-black nb-shadow-xs inline-flex items-center gap-1.5"
              >
                <Share2 className="w-4 h-4" />
                <span>Kartu WA / PNG</span>
              </button>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-white text-sm font-bold text-black hover:bg-neutral-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn-press h-10 px-5 rounded-xl border-2 border-black nb-shadow-xs text-sm font-extrabold text-black bg-[#34D399] hover:bg-[#10B981]"
                >
                  Simpan Patungan
                </button>
              </div>
            </div>
          </form>
        </div>

        <ConfirmDialog
          isOpen={pendingPayload !== null}
          variant="primary"
          title="Catat Hasil Patungan?"
          description={
            pendingPayload
              ? pendingPayload.payerMode === 'me'
                ? `Pengeluaran porsi Anda ${formatRupiah(
                    pendingPayload.myShare,
                    hideBalances
                  )} dan ${pendingPayload.friendShares.length} catatan piutang teman akan langsung disimpan.`
                : `Catatan utang sebesar ${formatRupiah(
                    pendingPayload.myShare,
                    hideBalances
                  )} kepada ${pendingPayload.friendPayerName} akan disimpan.`
              : ''
          }
          confirmLabel="Ya, Simpan Patungan"
          onCancel={() => setPendingPayload(null)}
          onConfirm={() => {
            if (pendingPayload) {
              onApplySplitBill(pendingPayload);
              setPendingPayload(null);
              onClose();
            }
          }}
        />

        <ShareSplitCardModal
          isOpen={shareCardData !== null}
          onClose={() => setShareCardData(null)}
          cardData={shareCardData}
          wallets={wallets}
          hideBalances={hideBalances}
        />
      </div>
    </ModalPortal>
  );
}

export function buildSplitBillRecords(
  payload: SplitBillApplyPayload
): {
  myExpenseTx: Omit<Transaction, 'id' | 'createdAt'> | null;
  debtsToCreate: Array<Omit<DebtRecord, 'id' | 'isPaid'>>;
} {
  const time = getCurrentTimeHHMM();
  if (payload.payerMode === 'me') {
    const myExpenseTx: Omit<Transaction, 'id' | 'createdAt'> | null =
      payload.myShare > 0 && payload.walletId
        ? {
            type: 'expense',
            amount: payload.myShare,
            categoryId: payload.categoryId,
            walletId: payload.walletId,
            date: payload.date,
            time,
            note: `Patungan: ${payload.title} (Porsi saya)`.slice(0, 200),
          }
        : null;

    const debtsToCreate: Array<Omit<DebtRecord, 'id' | 'isPaid'>> = payload.friendShares.map(
      (f) => ({
        personName: f.name.slice(0, 80),
        kind: 'receivable',
        amount: f.amount,
        dueDate: payload.dueDate,
        walletId: payload.walletId,
        note: `Patungan: ${payload.title}`.slice(0, 200),
      })
    );

    return { myExpenseTx, debtsToCreate };
  }

  return {
    myExpenseTx: null,
    debtsToCreate: [
      {
        personName: (payload.friendPayerName || 'Teman').slice(0, 80),
        kind: 'debt',
        amount: payload.myShare,
        dueDate: payload.dueDate,
        note: `Patungan: ${payload.title}`.slice(0, 200),
      },
    ],
  };
}
