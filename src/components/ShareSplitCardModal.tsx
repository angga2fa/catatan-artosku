import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, MessageCircle, Share2, X } from 'lucide-react';
import { Wallet } from '../types/finance';
import { formatDateId, formatRupiah } from '../utils/finance';
import {
  buildSplitBillWhatsAppText,
  renderSplitBillCardDataUrl,
  ShareSplitCardData,
} from '../utils/plusFeatures';
import { ModalPortal } from './ModalPortal';
import { useToast } from './ToastProvider';

interface ShareSplitCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  cardData: ShareSplitCardData | null;
  wallets: Wallet[];
  hideBalances?: boolean;
}

export function ShareSplitCardModal({
  isOpen,
  onClose,
  cardData,
  wallets,
  hideBalances = false,
}: ShareSplitCardModalProps) {
  const { showToast } = useToast();
  const [selectedWalletId, setSelectedWalletId] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !cardData) return;
    const matchedWallet = cardData.paymentWallet
      ? wallets.find((w) => w.name === cardData.paymentWallet?.name)
      : undefined;
    const preferredWallet =
      matchedWallet ||
      wallets.find((w) => w.type === 'bank' || w.type === 'ewallet') ||
      wallets[0];
    setSelectedWalletId(preferredWallet?.id || '');
    setPaymentNote(cardData.paymentNote || '');
    setCopied(false);
  }, [isOpen, cardData, wallets]);

  const selectedWallet = useMemo(
    () => wallets.find((w) => w.id === selectedWalletId),
    [wallets, selectedWalletId]
  );

  const resolvedData = useMemo<ShareSplitCardData | null>(() => {
    if (!cardData) return null;
    return {
      ...cardData,
      paymentWallet: selectedWallet
        ? { name: selectedWallet.name, accountNumber: selectedWallet.accountNumber }
        : cardData.paymentWallet,
      paymentNote: paymentNote.trim() || undefined,
    };
  }, [cardData, selectedWallet, paymentNote]);

  if (!isOpen || !resolvedData) return null;

  const cardKind = resolvedData.cardKind || 'split';
  const isDebtCard = cardKind === 'receivable' || cardKind === 'debt';
  const isReceivable = cardKind === 'receivable';
  const isDebt = cardKind === 'debt';

  const paidAmount = Math.max(0, resolvedData.paidAmount ?? 0);
  const remainingAmount = Math.max(
    0,
    resolvedData.remainingAmount ?? Math.max(0, resolvedData.totalAmount - paidAmount)
  );
  const isPaidDebt = Boolean(isDebtCard && (resolvedData.isPaid || remainingAmount === 0));

  const waText = buildSplitBillWhatsAppText(resolvedData);
  const waShareHref = `https://wa.me/?text=${encodeURIComponent(waText)}`;

  const modalTitle = isReceivable
    ? 'Kartu Catatan Piutang'
    : isDebt
    ? 'Kartu Catatan Utang'
    : 'Kartu Rincian Patungan';
  const modalSubtitle = isDebtCard
    ? 'Siap kirim via WhatsApp atau unduh sebagai kartu PNG'
    : 'Siap kirim ke grup WhatsApp atau unduh sebagai kartu PNG';

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(waText);
      setCopied(true);
      showToast({
        type: 'success',
        title: isDebtCard
          ? 'Teks catatan utang/piutang disalin untuk WhatsApp'
          : 'Teks patungan disalin untuk WhatsApp',
      });
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast({ type: 'error', title: 'Gagal menyalin teks ke clipboard' });
    }
  };

  const handleDownloadPng = () => {
    const dataUrl = renderSplitBillCardDataUrl(resolvedData);
    if (!dataUrl) {
      showToast({ type: 'error', title: 'Gagal membuat gambar kartu' });
      return;
    }
    const baseName = resolvedData.personName || resolvedData.title;
    const slug = baseName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const prefix = isReceivable ? 'piutang' : isDebt ? 'utang' : 'patungan';
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${prefix}-${slug || 'catatan'}.png`;
    a.click();
    showToast({ type: 'success', title: 'Kartu PNG berhasil diunduh' });
  };

  const cardHeadline = isDebtCard
    ? resolvedData.personName?.trim()
      ? `${isReceivable ? 'Piutang' : 'Utang'} · ${resolvedData.personName.trim()}`
      : resolvedData.title
    : resolvedData.title;
  const hasSeparateNote =
    isDebtCard &&
    Boolean(resolvedData.title?.trim()) &&
    resolvedData.title.trim().toLowerCase() !== (resolvedData.personName || '').trim().toLowerCase();

  return (
    <ModalPortal onClose={onClose}>
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="animate-modal-overlay fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-3.5 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-split-title"
      >
        <div className="animate-modal-panel w-full max-w-lg bg-white rounded-2xl nb-card max-h-[92dvh] flex flex-col overflow-hidden">
          <div
            className={`flex items-center justify-between px-5 sm:px-6 py-3.5 border-b-2 border-black text-black shrink-0 ${
              isDebt ? 'bg-[#FDA4AF]' : 'bg-[#34D399]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-white border-2 border-black flex items-center justify-center shrink-0">
                <Share2 className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2
                  id="share-split-title"
                  className="text-base sm:text-lg font-display font-extrabold text-black truncate"
                >
                  {modalTitle}
                </h2>
                <p className="text-xs font-bold text-black/80 truncate">{modalSubtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Tutup ${modalTitle}`}
              className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
            {/* Live Neo-Brutalist Card Preview */}
            <div
              className={`rounded-2xl p-3 ${
                isReceivable
                  ? 'bg-[#ECFDF5]'
                  : isDebt
                  ? 'bg-[#FFF1F2]'
                  : 'bg-[#FEF9C3]/65'
              }`}
            >
              <div className="rounded-xl border-2 border-black bg-white nb-shadow-xs overflow-hidden">
                <div
                  className={`px-4 py-2.5 border-b-2 border-black ${
                    isReceivable
                      ? 'bg-[#34D399]'
                      : isDebt
                      ? 'bg-[#FDA4AF]'
                      : 'bg-[#FDE047]'
                  }`}
                >
                  <div className="text-[11px] font-extrabold tracking-wide text-black/80">
                    {isReceivable
                      ? 'Ringkasan Piutang'
                      : isDebt
                      ? 'Ringkasan Utang'
                      : 'Ringkasan Patungan'}
                  </div>
                  <div className="text-base font-display font-extrabold text-black truncate mt-0.5">
                    {cardHeadline}
                  </div>
                  <div className="text-xs font-semibold text-neutral-900">
                    {resolvedData.dueDateLabel || formatDateId(resolvedData.date)}
                  </div>
                </div>

                <div className="p-3.5 sm:p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-black">
                    <span className="text-xs font-extrabold text-neutral-700">
                      {isDebtCard
                        ? isPaidDebt
                          ? 'Status Pelunasan'
                          : isReceivable
                          ? 'Sisa Piutang'
                          : 'Sisa Utang'
                        : 'Total Tagihan'}
                    </span>
                    <span
                      className={`text-base font-extrabold font-mono tabular-nums ${
                        isPaidDebt ? 'text-emerald-700' : 'text-black'
                      }`}
                    >
                      {isPaidDebt
                        ? 'LUNAS'
                        : formatRupiah(
                            isDebtCard ? remainingAmount : resolvedData.totalAmount,
                            hideBalances
                          )}
                    </span>
                  </div>

                  {isDebtCard ? (
                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2 px-1">
                        <span className="font-semibold text-neutral-600">
                          {isReceivable ? 'Pihak Penanggung' : 'Pemberi Pinjaman'}
                        </span>
                        <span className="font-extrabold text-black truncate">
                          {resolvedData.personName || '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 px-1">
                        <span className="font-semibold text-neutral-600">
                          {isReceivable ? 'Total Piutang Awal' : 'Total Utang Awal'}
                        </span>
                        <span className="font-extrabold font-mono tabular-nums text-black shrink-0">
                          {formatRupiah(resolvedData.totalAmount, hideBalances)}
                        </span>
                      </div>
                      {paidAmount > 0 && (
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-[#ECFDF5] px-2.5 py-1.5">
                          <span className="font-bold text-black">
                            {isReceivable ? 'Sudah Dibayar' : 'Sudah Dicicil'}
                          </span>
                          <span className="font-extrabold font-mono tabular-nums text-emerald-700 shrink-0">
                            {formatRupiah(paidAmount, hideBalances)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 px-1">
                        <span className="font-semibold text-neutral-600">Status</span>
                        <span
                          className={`font-extrabold ${
                            isPaidDebt ? 'text-emerald-700' : 'text-black'
                          }`}
                        >
                          {isPaidDebt
                            ? 'Lunas'
                            : paidAmount > 0
                            ? 'Cicilan Berjalan'
                            : 'Belum Lunas'}
                        </span>
                      </div>
                      {hasSeparateNote && (
                        <div className="px-1 pt-0.5 text-[11px] font-medium text-neutral-600 truncate">
                          Keterangan: <span className="font-bold text-black">{resolvedData.title}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5 text-xs">
                      {typeof resolvedData.myShare === 'number' && resolvedData.myShare > 0 && (
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-[#ECFDF5] px-2.5 py-1.5">
                          <span className="font-bold text-black">Saya (Porsi sendiri)</span>
                          <span className="font-extrabold font-mono tabular-nums text-emerald-700">
                            {formatRupiah(resolvedData.myShare, hideBalances)}
                          </span>
                        </div>
                      )}
                      {resolvedData.participants.map((p, idx) => (
                        <div
                          key={`${p.name}-${idx}`}
                          className="flex items-center justify-between gap-2 px-1"
                        >
                          <span className="font-bold text-black truncate">
                            {p.name}
                            {p.statusLabel ? (
                              <span className="text-neutral-500 font-semibold"> ({p.statusLabel})</span>
                            ) : null}
                          </span>
                          <span className="font-extrabold font-mono tabular-nums text-black shrink-0">
                            {formatRupiah(p.amount, hideBalances)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {(resolvedData.paymentWallet || resolvedData.paymentNote) && (
                    <div className="rounded-lg border-2 border-black bg-[#E0F2FE] px-3 py-2 text-xs space-y-0.5">
                      <div className="text-[11px] font-extrabold text-black/80">
                        {isReceivable
                          ? 'Tujuan Transfer Pelunasan'
                          : isDebt
                          ? 'Rekening Pembayaran'
                          : 'Tujuan Transfer'}
                      </div>
                      {resolvedData.paymentWallet && (
                        <div className="font-extrabold text-black">
                          {resolvedData.paymentWallet.name}
                          {resolvedData.paymentWallet.accountNumber
                            ? ` · ${resolvedData.paymentWallet.accountNumber}`
                            : ''}
                        </div>
                      )}
                      {resolvedData.paymentNote && (
                        <div className="text-[11px] font-semibold text-neutral-700">
                          {resolvedData.paymentNote}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Transfer Target & Note Configuration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="share-wallet"
                  className="block text-xs font-extrabold text-neutral-700 mb-1"
                >
                  {isReceivable
                    ? 'Rekening / E-Wallet Penerima'
                    : isDebt
                    ? 'Rekening Pembayaran (Opsional)'
                    : 'Rekening / E-Wallet Tujuan'}
                </label>
                <select
                  id="share-wallet"
                  value={selectedWalletId}
                  onChange={(e) => setSelectedWalletId(e.target.value)}
                  className="w-full h-10 px-3 text-xs sm:text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                >
                  <option value="">Tidak dicantumkan</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                      {w.accountNumber ? ` (${w.accountNumber})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="share-note"
                  className="block text-xs font-extrabold text-neutral-700 mb-1"
                >
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  id="share-note"
                  type="text"
                  maxLength={80}
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder={
                    isDebtCard
                      ? 'Mis. Mohon konfirmasi setelah transfer ya'
                      : 'Mis. Transfer maksimal Jumat ya'
                  }
                  className="w-full h-10 px-3 text-xs sm:text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2.5 pt-0.5">
              <button
                type="button"
                onClick={handleCopyText}
                className="btn-press h-10 px-3 rounded-xl border-2 border-black bg-[#FDE047] hover:bg-yellow-300 text-black nb-shadow-xs text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                {copied ? <Check className="w-4 h-4 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
                <span>{copied ? 'Tersalin!' : 'Salin Teks WA'}</span>
              </button>

              <a
                href={waShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-press h-10 px-3 rounded-xl border-2 border-black bg-[#34D399] hover:bg-[#10B981] text-black nb-shadow-xs text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Kirim WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleDownloadPng}
                className="btn-press h-10 px-3 rounded-xl border-2 border-black bg-[#38BDF8] hover:bg-sky-300 text-black nb-shadow-xs text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Unduh Kartu PNG</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
