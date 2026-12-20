import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Hash, Plus, ScanLine, Split, Trash2, Wand2, X, Zap } from 'lucide-react';
import {
  Category,
  IconKey,
  Transaction,
  TransactionTemplate,
  TransactionType,
  Wallet,
} from '../types/finance';
import {
  formatCompactRupiah,
  formatRupiah,
  getCurrentTimeHHMM,
  getTodayIsoDate,
  parseThousandDigits,
  resolveDisplayTime,
} from '../utils/finance';
import { matchSmartRule, SmartRule } from '../utils/plusFeatures';
import { appendEventTagToNote, extractEventTagsFromNote } from '../utils/proFeatures';
import { CategoryIcon, suggestIconForCategoryName } from './CategoryIcon';
import { CATEGORY_COLOR_OPTIONS } from './CategoryModal';
import { ConfirmDialog } from './ConfirmDialog';
import { CurrencyInput } from './CurrencyInput';
import { IconPicker } from './IconPicker';
import { ModalPortal } from './ModalPortal';

export interface TransactionPrefillData {
  type?: TransactionType;
  amount?: number;
  categoryId?: string;
  walletId?: string;
  date?: string;
  time?: string;
  note?: string;
  scanNonce?: number;
}

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallets: Wallet[];
  categories: Category[];
  initialTransaction?: Transaction | null;
  defaultType?: TransactionType;
  prefillData?: TransactionPrefillData | null;
  onOpenReceiptScanner?: () => void;
  onSave: (
    data: Omit<Transaction, 'id' | 'createdAt'>,
    editId?: string,
    transferAdminFee?: number
  ) => void;
  onSaveSplit?: (items: Array<Omit<Transaction, 'id' | 'createdAt'>>) => void;
  existingEventTags?: string[];
  onDelete?: (id: string) => void;
  onQuickCreateWallet?: (name: string) => Wallet;
  onAddCategory?: (input: Omit<Category, 'id'>) => Category;
  templates?: TransactionTemplate[];
  onSaveTemplate?: (input: Omit<TransactionTemplate, 'id'>) => void;
  onDeleteTemplate?: (id: string) => void;
  smartRules?: SmartRule[];
  onOpenSmartRules?: () => void;
}

const QUICK_AMOUNTS = [25000, 50000, 100000, 250000, 500000];
const DEFAULT_EVENT_TAGS = ['#Liburan', '#Lebaran', '#Renovasi', '#Kondangan'];

interface SplitRowDraft {
  id: string;
  categoryId: string;
  amountInput: string;
  note: string;
}

export function TransactionModal({
  isOpen,
  onClose,
  wallets,
  categories,
  initialTransaction,
  defaultType = 'expense',
  prefillData,
  onOpenReceiptScanner,
  onSave,
  onSaveSplit,
  existingEventTags = [],
  onDelete,
  onQuickCreateWallet,
  onAddCategory,
  templates = [],
  onSaveTemplate,
  onDeleteTemplate,
  smartRules = [],
  onOpenSmartRules,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState('');
  const [newWalletName, setNewWalletName] = useState('Dompet Tunai');
  const [toWalletId, setToWalletId] = useState('');
  const [date, setDate] = useState(getTodayIsoDate);
  const [time, setTime] = useState(getCurrentTimeHHMM);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [adminFeeInput, setAdminFeeInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingSave, setPendingSave] = useState<{
    data: Omit<Transaction, 'id' | 'createdAt'>;
    createWalletName?: string;
    adminFee?: number;
  } | null>(null);
  const [splitMode, setSplitMode] = useState(false);
  const [splitRows, setSplitRows] = useState<SplitRowDraft[]>([]);
  const [pendingSplitSave, setPendingSplitSave] = useState<{
    items: Array<Omit<Transaction, 'id' | 'createdAt'>>;
    createWalletName?: string;
    totalAmount: number;
  } | null>(null);
  const [customTagInput, setCustomTagInput] = useState('');

  const [showAddCat, setShowAddCat] = useState(false);
  const [customCatName, setCustomCatName] = useState('');
  const [customCatIcon, setCustomCatIcon] = useState<IconKey>('shopping-bag');
  const [customIconManual, setCustomIconManual] = useState(false);
  const [customCatColor, setCustomCatColor] = useState<string>('#059669');
  const [customCatError, setCustomCatError] = useState('');
  const [pendingNewCat, setPendingNewCat] = useState<Omit<Category, 'id'> | null>(null);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [templateLabel, setTemplateLabel] = useState('');
  const [manageTemplates, setManageTemplates] = useState(false);
  const [appliedTemplateLabel, setAppliedTemplateLabel] = useState<string | null>(null);
  const [manualCategoryTouched, setManualCategoryTouched] = useState(false);
  const [manualWalletTouched, setManualWalletTouched] = useState(false);
  const [autoTagFromRule, setAutoTagFromRule] = useState(true);

  const wasOpenRef = useRef(false);
  const lastEditIdRef = useRef<string | undefined>(undefined);
  const lastScanNonceRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      lastEditIdRef.current = undefined;
      lastScanNonceRef.current = undefined;
      return;
    }
    const editId = initialTransaction?.id;
    const scanNonce = prefillData?.scanNonce;
    const shouldInit =
      !wasOpenRef.current ||
      lastEditIdRef.current !== editId ||
      (scanNonce !== undefined && lastScanNonceRef.current !== scanNonce);
    if (!shouldInit) return;

    wasOpenRef.current = true;
    lastEditIdRef.current = editId;
    lastScanNonceRef.current = scanNonce;

    setError('');
    setAdminFeeInput('');
    setConfirmDelete(false);
    setPendingSave(null);
    setSplitMode(false);
    setSplitRows([]);
    setPendingSplitSave(null);
    setCustomTagInput('');
    setNewWalletName('Dompet Tunai');
    setShowAddCat(false);
    setCustomCatName('');
    setCustomIconManual(false);
    setCustomCatError('');
    setPendingNewCat(null);
    setSaveAsTemplate(false);
    setTemplateLabel('');
    setManageTemplates(false);
    setAppliedTemplateLabel(null);
    setManualCategoryTouched(Boolean(initialTransaction));
    setManualWalletTouched(Boolean(initialTransaction));
    setAutoTagFromRule(true);

    if (initialTransaction) {
      setType(initialTransaction.type);
      setAmountInput(String(initialTransaction.amount));
      setCategoryId(initialTransaction.categoryId);
      setWalletId(initialTransaction.walletId);
      setToWalletId(
        initialTransaction.toWalletId ||
          wallets.find((w) => w.id !== initialTransaction.walletId)?.id ||
          ''
      );
      setDate(initialTransaction.date);
      setTime(
        resolveDisplayTime(initialTransaction.time, initialTransaction.createdAt) ||
          getCurrentTimeHHMM()
      );
      setNote(initialTransaction.note);
    } else if (prefillData) {
      const nextType = prefillData.type || defaultType;
      const targetCatType = nextType === 'income' ? 'income' : 'expense';
      const validMatchedCat = prefillData.categoryId
        ? categories.find((c) => c.id === prefillData.categoryId && c.type === targetCatType)
        : undefined;
      const fallbackCat = categories.find((c) => c.type === targetCatType);

      setType(nextType);
      setAmountInput(prefillData.amount && prefillData.amount > 0 ? String(prefillData.amount) : '');
      setCategoryId(validMatchedCat?.id || fallbackCat?.id || '');
      const sourceWalId = prefillData.walletId || wallets[0]?.id || '';
      const destWalId = wallets.find((w) => w.id !== sourceWalId)?.id || '';
      setWalletId(sourceWalId);
      setToWalletId(destWalId);
      setDate(prefillData.date || getTodayIsoDate());
      setTime(prefillData.time || getCurrentTimeHHMM());
      setNote(prefillData.note || '');
    } else {
      const nextType = defaultType;
      setType(nextType);
      setAmountInput('');
      const firstCat = categories.find((c) => c.type === (nextType === 'income' ? 'income' : 'expense'));
      setCategoryId(firstCat?.id || '');
      setWalletId(wallets[0]?.id || '');
      setToWalletId(wallets[1]?.id || wallets[0]?.id || '');
      setDate(getTodayIsoDate());
      setTime(getCurrentTimeHHMM());
      setNote('');
    }
  }, [isOpen, initialTransaction, defaultType, prefillData, categories, wallets]);

  if (!isOpen) return null;

  const filteredCategories = categories.filter(
    (c) => c.type === (type === 'income' ? 'income' : 'expense')
  );

  const numericAmount = Number(amountInput.replace(/[^\d]/g, '')) || 0;
  const numericAdminFee =
    type === 'transfer' && !initialTransaction
      ? Number(adminFeeInput.replace(/[^\d]/g, '')) || 0
      : 0;
  const splitSum = splitRows.reduce((s, r) => s + parseThousandDigits(r.amountInput), 0);
  const effectiveMainAmount =
    splitMode && numericAmount === 0 ? splitSum : numericAmount;
  const splitDiff = effectiveMainAmount - splitSum;

  const totalWalletDebit =
    (splitMode ? effectiveMainAmount : numericAmount) + numericAdminFee;
  const selectedWallet = wallets.find((w) => w.id === walletId);
  const effectiveAvailableBalance = (() => {
    if (!selectedWallet) return 0;
    let available = selectedWallet.balance;
    if (initialTransaction) {
      if (initialTransaction.walletId === selectedWallet.id) {
        if (initialTransaction.type === 'expense' || initialTransaction.type === 'transfer') {
          available += initialTransaction.amount;
        } else if (initialTransaction.type === 'income') {
          available -= initialTransaction.amount;
        }
      }
      if (initialTransaction.type === 'transfer' && initialTransaction.toWalletId === selectedWallet.id) {
        available -= initialTransaction.amount;
      }
    }
    return available;
  })();

  const showInsufficientWarning =
    (type === 'expense' || type === 'transfer') &&
    selectedWallet !== undefined &&
    totalWalletDebit > 0 &&
    totalWalletDebit > effectiveAvailableBalance;

  const toggleSplitMode = () => {
    setError('');
    if (!splitMode) {
      const catA = categoryId || filteredCategories[0]?.id || '';
      const catB = filteredCategories.find((c) => c.id !== catA)?.id || catA;
      setSplitRows([
        {
          id: `sp-${Date.now()}-1`,
          categoryId: catA,
          amountInput: numericAmount > 0 ? String(numericAmount) : '',
          note: '',
        },
        {
          id: `sp-${Date.now()}-2`,
          categoryId: catB,
          amountInput: '',
          note: '',
        },
      ]);
      setSplitMode(true);
    } else {
      setSplitMode(false);
    }
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setError('');
    if (nextType !== 'transfer') {
      setAdminFeeInput('');
    } else {
      setSplitMode(false);
    }
    setShowAddCat(false);
    setCustomCatError('');
    setManualCategoryTouched(false);
    if (nextType !== 'transfer') {
      const matchingCat = categories.find((c) => c.type === nextType);
      if (matchingCat) {
        setCategoryId(matchingCat.id);
        if (splitMode) {
          const secondCat =
            categories.find((c) => c.type === nextType && c.id !== matchingCat.id)?.id ||
            matchingCat.id;
          setSplitRows((prev) =>
            prev.map((row, idx) => ({
              ...row,
              categoryId: idx === 0 ? matchingCat.id : secondCat,
            }))
          );
        }
      }
    }
  };

  const handleRequestCreateCustomCategory = () => {
    if (!onAddCategory || type === 'transfer') return;
    const clean = customCatName.trim();
    if (clean.length < 2) {
      setCustomCatError('Nama kategori minimal 2 karakter.');
      return;
    }
    const catType: 'income' | 'expense' = type === 'income' ? 'income' : 'expense';
    const duplicate = categories.find(
      (c) => c.type === catType && c.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (duplicate) {
      setCustomCatError(`Kategori "${duplicate.name}" sudah tersedia.`);
      return;
    }
    setCustomCatError('');
    setPendingNewCat({
      name: clean.slice(0, 50),
      type: catType,
      icon: customCatIcon,
      color: customCatColor,
    });
  };

  const executeCreateCustomCategory = () => {
    if (!pendingNewCat || !onAddCategory) return;
    const created = onAddCategory(pendingNewCat);
    setCategoryId(created.id);
    setManualCategoryTouched(true);
    setPendingNewCat(null);
    setCustomCatName('');
    setShowAddCat(false);
    setCustomCatError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let createWalletName: string | undefined;
    if (wallets.length === 0) {
      if (type === 'transfer') {
        setError('Tambahkan minimal 2 dompet terlebih dahulu untuk melakukan transfer.');
        return;
      }
      if (!newWalletName.trim() || !onQuickCreateWallet) {
        setError('Masukkan nama dompet awal untuk menyimpan transaksi.');
        return;
      }
      createWalletName = newWalletName.trim();
    } else if (!walletId) {
      setError('Pilih dompet sumber terlebih dahulu.');
      return;
    }

    if (!date) {
      setError('Pilih tanggal transaksi.');
      return;
    }

    if (!initialTransaction && splitMode && type !== 'transfer' && onSaveSplit) {
      const validRows = splitRows
        .map((r) => ({
          ...r,
          amount: parseThousandDigits(r.amountInput),
        }))
        .filter((r) => r.amount > 0 && r.categoryId);

      if (validRows.length < 2) {
        setError('Mode pecah kategori membutuhkan minimal 2 baris kategori dengan nominal > Rp 0.');
        return;
      }
      const totalSplit = validRows.reduce((s, r) => s + r.amount, 0);
      if (numericAmount > 0 && totalSplit !== numericAmount) {
        setError(
          `Jumlah rincian (${formatRupiah(totalSplit)}) harus sama dengan nominal utama (${formatRupiah(
            numericAmount
          )}).`
        );
        return;
      }

      const mainNote = note.trim();
      const resolvedTime = time || getCurrentTimeHHMM();
      const items: Array<Omit<Transaction, 'id' | 'createdAt'>> = validRows.map((row, idx) => {
        const rowNote = row.note.trim();
        const catName = categories.find((c) => c.id === row.categoryId)?.name || 'Bagian';
        let combinedNote = '';
        if (mainNote && rowNote) {
          combinedNote = `${mainNote} · ${rowNote}`;
        } else if (mainNote) {
          combinedNote = `${mainNote} (${idx + 1}/${validRows.length} · ${catName})`;
        } else if (rowNote) {
          combinedNote = rowNote;
        } else {
          combinedNote = `${catName} (Pecahan ${idx + 1}/${validRows.length})`;
        }
        return {
          type,
          amount: row.amount,
          categoryId: row.categoryId,
          walletId,
          date,
          time: resolvedTime,
          note: combinedNote.slice(0, 200),
        };
      });

      setPendingSplitSave({
        items,
        createWalletName,
        totalAmount: totalSplit,
      });
      return;
    }

    if (!numericAmount || numericAmount <= 0) {
      setError('Masukkan nominal transaksi lebih dari Rp 0.');
      return;
    }

    if (type === 'transfer') {
      if (wallets.length < 2 || !toWalletId || toWalletId === walletId) {
        setError('Dompet tujuan transfer harus berbeda dengan dompet asal (minimal 2 dompet).');
        return;
      }
    } else if (!categoryId) {
      setError('Pilih kategori transaksi.');
      return;
    }

    const liveRuleMatch =
      !initialTransaction && !splitMode && type !== 'transfer'
        ? matchSmartRule(note, smartRules, type)
        : null;
    const rawTrimmedNote = note.trim();
    const resolvedNote =
      liveRuleMatch?.rule.eventTag && autoTagFromRule
        ? appendEventTagToNote(rawTrimmedNote, liveRuleMatch.rule.eventTag)
        : rawTrimmedNote;

    setPendingSave({
      createWalletName,
      adminFee: type === 'transfer' && !initialTransaction && numericAdminFee > 0 ? numericAdminFee : undefined,
      data: {
        type,
        amount: numericAmount,
        categoryId: type === 'transfer' ? 'transfer' : categoryId,
        walletId,
        toWalletId: type === 'transfer' ? toWalletId : undefined,
        date,
        time: time || getCurrentTimeHHMM(),
        note: resolvedNote || (type === 'transfer' ? 'Transfer antar dompet' : ''),
      },
    });
  };

  const handleConfirmSave = () => {
    if (!pendingSave) return;
    let resolvedWalletId = pendingSave.data.walletId;
    if (pendingSave.createWalletName && onQuickCreateWallet) {
      const created = onQuickCreateWallet(pendingSave.createWalletName);
      resolvedWalletId = created.id;
    }
    const resolvedData = {
      ...pendingSave.data,
      walletId: resolvedWalletId,
    };
    onSave(resolvedData, initialTransaction?.id, pendingSave.adminFee);
    if (!initialTransaction && saveAsTemplate && onSaveTemplate) {
      const catName =
        categories.find((c) => c.id === resolvedData.categoryId)?.name || 'Transaksi';
      const cleanLabel =
        templateLabel.trim() || resolvedData.note.trim() || catName;
      onSaveTemplate({
        label: cleanLabel.slice(0, 40),
        type: resolvedData.type,
        amount: resolvedData.amount,
        categoryId: resolvedData.categoryId,
        walletId: resolvedData.walletId,
        toWalletId: resolvedData.toWalletId,
        note: resolvedData.note,
      });
    }
    setPendingSave(null);
    onClose();
  };

  const handleConfirmSplitSave = () => {
    if (!pendingSplitSave || !onSaveSplit) return;
    let resolvedWalletId = pendingSplitSave.items[0]?.walletId || walletId;
    if (pendingSplitSave.createWalletName && onQuickCreateWallet) {
      const created = onQuickCreateWallet(pendingSplitSave.createWalletName);
      resolvedWalletId = created.id;
    }
    const resolvedItems = pendingSplitSave.items.map((item) => ({
      ...item,
      walletId: resolvedWalletId,
    }));
    onSaveSplit(resolvedItems);
    setPendingSplitSave(null);
    onClose();
  };

  const applyTemplateToForm = (tpl: TransactionTemplate, immediateSubmit = false) => {
    const targetCatType = tpl.type === 'income' ? 'income' : 'expense';
    const matchedCat =
      tpl.type === 'transfer'
        ? undefined
        : categories.find((c) => c.id === tpl.categoryId && c.type === targetCatType) ||
          categories.find((c) => c.type === targetCatType);

    const matchedWallet =
      (tpl.walletId && wallets.find((w) => w.id === tpl.walletId)) ||
      wallets.find((w) => w.id === walletId) ||
      wallets[0];

    const matchedDest =
      tpl.type === 'transfer'
        ? (tpl.toWalletId &&
            tpl.toWalletId !== matchedWallet?.id &&
            wallets.find((w) => w.id === tpl.toWalletId)) ||
          wallets.find((w) => w.id !== matchedWallet?.id)
        : undefined;

    setType(tpl.type);
    setAmountInput(String(tpl.amount));
    if (matchedCat) setCategoryId(matchedCat.id);
    if (matchedWallet) setWalletId(matchedWallet.id);
    if (matchedDest) setToWalletId(matchedDest.id);
    setNote(tpl.note || tpl.label);
    setError('');
    setSaveAsTemplate(false);
    setAppliedTemplateLabel(tpl.label);

    if (immediateSubmit && matchedWallet) {
      if (tpl.type === 'transfer' && (!matchedDest || matchedDest.id === matchedWallet.id)) {
        return;
      }
      if (tpl.type !== 'transfer' && !matchedCat) {
        return;
      }
      setPendingSave({
        data: {
          type: tpl.type,
          amount: tpl.amount,
          categoryId: tpl.type === 'transfer' ? 'transfer' : matchedCat!.id,
          walletId: matchedWallet.id,
          toWalletId: tpl.type === 'transfer' ? matchedDest!.id : undefined,
          date: date || getTodayIsoDate(),
          time: time || getCurrentTimeHHMM(),
          note: (tpl.note || tpl.label).trim(),
        },
      });
    }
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
        aria-labelledby="tx-modal-title"
      >
        <div className="animate-modal-panel w-full max-w-lg bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-4 border-b-2 border-black bg-[#34D399] text-black shrink-0">
            <h2 id="tx-modal-title" className="text-lg font-display font-extrabold text-black truncate">
              {initialTransaction ? 'Ubah Transaksi' : 'Catat Transaksi Baru'}
            </h2>
            <div className="flex items-center gap-2 shrink-0">
              {!initialTransaction && onOpenReceiptScanner && (
                <button
                  type="button"
                  onClick={onOpenReceiptScanner}
                  className="btn-press h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border-2 border-black bg-[#FDE047] hover:bg-yellow-300 text-black text-xs font-extrabold nb-shadow-xs"
                >
                  <ScanLine className="w-3.5 h-3.5" />
                  <span>Scan Struk</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup form transaksi"
                className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
            {/* Quick Templates Strip */}
            {!initialTransaction && (
              <div className="space-y-2 pb-4 border-b border-neutral-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-neutral-700">
                    <Zap className="w-3.5 h-3.5 text-amber-600" />
                    <span>Template Cepat</span>
                  </span>
                  {templates.length > 0 && onDeleteTemplate && (
                    <button
                      type="button"
                      onClick={() => setManageTemplates((v) => !v)}
                      className="text-[11px] font-extrabold text-neutral-600 hover:text-black underline"
                    >
                      {manageTemplates ? 'Selesai' : 'Hapus Template'}
                    </button>
                  )}
                </div>

                {templates.length === 0 ? (
                  <p className="text-xs font-medium text-neutral-600">
                    Belum ada template rutin. Centang <span className="font-bold text-black">Simpan sebagai template cepat</span> di bawah untuk catatan 1 ketuk.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {templates.map((tpl) => {
                      const cat = categories.find((c) => c.id === tpl.categoryId);
                      const isTransfer = tpl.type === 'transfer';
                      return (
                        <div
                          key={tpl.id}
                          className="inline-flex items-stretch rounded-xl border-2 border-black bg-white overflow-hidden nb-shadow-xs"
                        >
                          <button
                            type="button"
                            onClick={() => applyTemplateToForm(tpl, false)}
                            title={`Isi form dengan "${tpl.label}"`}
                            className="btn-press inline-flex items-center gap-1.5 px-2.5 py-1.5 hover:bg-[#FEF9C3] text-left"
                          >
                            <span
                              className="w-5 h-5 rounded-md border border-black flex items-center justify-center text-white shrink-0"
                              style={{
                                backgroundColor: isTransfer ? '#0284C7' : cat?.color ?? '#64748B',
                              }}
                            >
                              <CategoryIcon
                                icon={isTransfer ? 'arrow-left-right' : cat?.icon ?? 'more-horizontal'}
                                className="w-3 h-3"
                              />
                            </span>
                            <span className="text-xs font-extrabold text-black max-w-[110px] truncate">
                              {tpl.label}
                            </span>
                            <span className="text-[11px] font-bold font-mono tabular-nums text-neutral-600">
                              {formatCompactRupiah(tpl.amount)}
                            </span>
                          </button>

                          {manageTemplates && onDeleteTemplate ? (
                            <button
                              type="button"
                              onClick={() => onDeleteTemplate(tpl.id)}
                              aria-label={`Hapus template ${tpl.label}`}
                              title="Hapus template"
                              className="px-2 border-l-2 border-black bg-[#FB7185] hover:bg-rose-400 text-black flex items-center justify-center"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            wallets.length > 0 && (
                              <button
                                type="button"
                                onClick={() => applyTemplateToForm(tpl, true)}
                                aria-label={`Catat langsung ${tpl.label}`}
                                title="Catat langsung (1 ketuk)"
                                className="px-2 border-l-2 border-black bg-[#FDE047] hover:bg-yellow-300 text-black flex items-center justify-center"
                              >
                                <Zap className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {appliedTemplateLabel && (
                  <p className="text-[11px] font-bold text-emerald-700">
                    Template &ldquo;{appliedTemplateLabel}&rdquo; diisikan ke form.
                  </p>
                )}
              </div>
            )}

            {/* Segmented Type Selector */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-neutral-100 border-2 border-black rounded-xl" role="tablist" aria-label="Tipe transaksi">
              {(
                [
                  { id: 'expense', label: 'Pengeluaran' },
                  { id: 'income', label: 'Pemasukan' },
                  { id: 'transfer', label: 'Transfer' },
                ] as const
              ).map((tab) => {
                const active = type === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleTypeChange(tab.id)}
                    className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
                      active
                        ? tab.id === 'expense'
                          ? 'bg-[#FB7185] text-black border-2 border-black'
                          : tab.id === 'income'
                          ? 'bg-[#34D399] text-black border-2 border-black'
                          : 'bg-[#38BDF8] text-black border-2 border-black'
                        : 'text-neutral-700 hover:text-black border-2 border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Nominal Input */}
            <div>
              <label htmlFor="tx-amount" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                {splitMode ? 'Total Nominal Struk (Rp · Opsional jika isi per baris)' : 'Nominal (Rp)'}
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-extrabold text-neutral-700">
                  Rp
                </span>
                <CurrencyInput
                  id="tx-amount"
                  placeholder={splitMode ? 'Otomatis dari rincian' : '0'}
                  value={amountInput}
                  onValueChange={(digits) => {
                    setAmountInput(digits);
                    setError('');
                  }}
                  className="w-full h-13 pl-12 pr-4 text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-black bg-white border-2 border-black rounded-xl focus:outline-none focus:bg-[#FFFBEB] transition-colors"
                  required={!splitMode}
                />
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {QUICK_AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setAmountInput(String(preset));
                      setError('');
                    }}
                    className="btn-press px-2.5 py-1 text-xs font-bold rounded-lg border-2 border-black bg-white text-black hover:bg-[#FDE047] tabular-nums"
                  >
                    +{(preset / 1000).toLocaleString('id-ID')}rb
                  </button>
                ))}
              </div>
            </div>

            {/* Category Grid or Split Rows (hidden for transfer) */}
            {type !== 'transfer' && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700">
                    {splitMode ? 'Pecah ke Beberapa Kategori' : 'Kategori'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {!initialTransaction && onSaveSplit && (
                      <button
                        type="button"
                        onClick={toggleSplitMode}
                        className={`btn-press inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border-2 border-black text-xs font-extrabold whitespace-nowrap ${
                          splitMode
                            ? 'bg-black text-[#FDE047]'
                            : 'bg-white hover:bg-[#38BDF8] text-black'
                        }`}
                      >
                        <Split className="w-3.5 h-3.5" />
                        <span>{splitMode ? '1 Kategori Saja' : 'Pecah Kategori'}</span>
                      </button>
                    )}
                    {onAddCategory && !splitMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddCat((prev) => !prev);
                          setCustomCatError('');
                          setCustomIconManual(false);
                          setCustomCatColor(type === 'income' ? '#059669' : '#E11D48');
                          setCustomCatIcon(type === 'income' ? 'briefcase' : 'shopping-bag');
                        }}
                        className="btn-press inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border-2 border-black bg-[#FDE047] hover:bg-yellow-300 text-black text-xs font-extrabold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{showAddCat ? 'Tutup Form' : 'Kategori Baru'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {splitMode ? (
                  <div className="animate-reveal space-y-2.5 rounded-xl border-2 border-black bg-neutral-50 p-3.5">
                    <div className="space-y-2">
                      {splitRows.map((row, idx) => (
                        <div
                          key={row.id}
                          className="rounded-xl border-2 border-black bg-white p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600">
                              Bagian #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {numericAmount > 0 && splitDiff !== 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const currentVal = parseThousandDigits(row.amountInput);
                                    const nextVal = Math.max(0, currentVal + splitDiff);
                                    setSplitRows((prev) =>
                                      prev.map((r) =>
                                        r.id === row.id ? { ...r, amountInput: String(nextVal) } : r
                                      )
                                    );
                                    setError('');
                                  }}
                                  className="px-2 py-0.5 rounded-md border border-black bg-[#FDE047] hover:bg-yellow-300 text-[10px] font-extrabold text-black"
                                >
                                  Isi Sisa
                                </button>
                              )}
                              {splitRows.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSplitRows((prev) => prev.filter((r) => r.id !== row.id))
                                  }
                                  aria-label={`Hapus bagian ${idx + 1}`}
                                  className="w-6 h-6 rounded-md border border-black bg-[#FB7185] text-black flex items-center justify-center"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              aria-label={`Kategori bagian ${idx + 1}`}
                              value={row.categoryId}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSplitRows((prev) =>
                                  prev.map((r) => (r.id === row.id ? { ...r, categoryId: val } : r))
                                );
                              }}
                              className="h-10 px-2.5 text-xs font-bold text-black bg-white border-2 border-black rounded-lg"
                            >
                              {filteredCategories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>

                            <div className="relative">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-extrabold font-mono text-neutral-600 pointer-events-none">
                                Rp
                              </span>
                              <CurrencyInput
                                aria-label={`Nominal bagian ${idx + 1}`}
                                value={row.amountInput}
                                onValueChange={(digits) => {
                                  setSplitRows((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id ? { ...r, amountInput: digits } : r
                                    )
                                  );
                                  setError('');
                                }}
                                placeholder="0"
                                className="w-full h-10 pl-8 pr-2.5 text-sm font-extrabold font-mono tabular-nums text-black bg-white border-2 border-black rounded-lg"
                              />
                            </div>
                          </div>

                          <input
                            type="text"
                            maxLength={80}
                            value={row.note}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSplitRows((prev) =>
                                prev.map((r) => (r.id === row.id ? { ...r, note: val } : r))
                              );
                            }}
                            placeholder="Catatan bagian ini (opsional, mis. Sabun & tisu)"
                            className="w-full h-9 px-2.5 text-xs font-semibold text-black bg-neutral-50 border border-neutral-300 rounded-lg focus:outline-none focus:border-black"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const fallbackCat = filteredCategories[0]?.id || '';
                          setSplitRows((prev) => [
                            ...prev,
                            {
                              id: `sp-${Date.now()}-${prev.length + 1}`,
                              categoryId: fallbackCat,
                              amountInput: '',
                              note: '',
                            },
                          ]);
                        }}
                        className="btn-press inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-xs font-extrabold text-black"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Baris</span>
                      </button>

                      <div className="text-xs font-mono tabular-nums text-right">
                        <div className="font-extrabold text-black">
                          Total Terbagi: {formatRupiah(splitSum)}
                        </div>
                        {numericAmount > 0 && splitDiff !== 0 && (
                          <div className="font-bold text-rose-600">
                            {splitDiff > 0
                              ? `Sisa belum terbagi: ${formatRupiah(splitDiff)}`
                              : `Kelebihan: ${formatRupiah(Math.abs(splitDiff))}`}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {showAddCat && onAddCategory && (
                      <div className="animate-reveal mb-3 p-3.5 rounded-xl bg-neutral-50 border-2 border-black space-y-3">
                        <div>
                          <label htmlFor="tx-custom-cat-name" className="block text-[11px] font-extrabold uppercase tracking-wider text-neutral-700 mb-1">
                            Nama Kategori {type === 'income' ? 'Pemasukan' : 'Pengeluaran'} Baru
                          </label>
                          <input
                            id="tx-custom-cat-name"
                            type="text"
                            maxLength={50}
                            value={customCatName}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomCatName(val);
                              if (!customIconManual) {
                                setCustomCatIcon(
                                  suggestIconForCategoryName(val, type === 'income' ? 'income' : 'expense')
                                );
                              }
                              setCustomCatError('');
                            }}
                            placeholder="Mis. Kopi, Cicilan Motor, Shopee, Penjualan Toko"
                            className="w-full px-3 py-2 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl focus:outline-none focus:bg-[#FFFBEB]"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {CATEGORY_COLOR_OPTIONS.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => setCustomCatColor(hex)}
                              aria-label={`Warna ${hex}`}
                              className={`w-6 h-6 rounded-md border-2 border-black transition-transform ${
                                customCatColor === hex ? 'scale-110 ring-2 ring-black ring-offset-1' : ''
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>

                        <IconPicker
                          compact
                          title="Ikon & Logo"
                          value={customCatIcon}
                          onChange={(nextIcon) => {
                            setCustomCatIcon(nextIcon);
                            setCustomIconManual(true);
                          }}
                        />

                        {customCatError && (
                          <p role="alert" className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-lg px-2.5 py-1.5">
                            {customCatError}
                          </p>
                        )}

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setShowAddCat(false);
                              setCustomCatError('');
                            }}
                            className="px-3 py-1.5 rounded-lg border-2 border-black bg-white text-xs font-bold text-black hover:bg-neutral-100"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={handleRequestCreateCustomCategory}
                            className="px-3.5 py-1.5 rounded-lg border-2 border-black nb-shadow-xs text-xs font-extrabold text-black bg-[#34D399] hover:bg-[#10B981]"
                          >
                            Simpan Kategori
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 min-[380px]:grid-cols-3 gap-2 max-h-60 overflow-y-auto p-0.5">
                      {filteredCategories.map((cat) => {
                        const selected = categoryId === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setCategoryId(cat.id);
                              setManualCategoryTouched(true);
                            }}
                            className={`btn-press flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border-2 text-center ${
                              selected
                                ? 'border-black bg-[#FDE047] text-black nb-shadow-xs font-extrabold'
                                : 'border-black bg-white text-black hover:bg-[#FEF9C3]/60 font-semibold'
                            }`}
                          >
                            <span
                              className="w-8 h-8 rounded-lg border-2 border-black flex items-center justify-center text-white"
                              style={{ backgroundColor: cat.color }}
                            >
                              <CategoryIcon icon={cat.icon} className="w-4 h-4" />
                            </span>
                            <span className="text-xs leading-tight line-clamp-1">
                              {cat.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Wallets & Date */}
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 items-start">
              <div>
                {wallets.length === 0 && type !== 'transfer' ? (
                  <>
                    <label htmlFor="tx-new-wallet" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                      Buat Dompet Pertama
                    </label>
                    <input
                      id="tx-new-wallet"
                      type="text"
                      maxLength={80}
                      placeholder="Contoh: Dompet Tunai"
                      value={newWalletName}
                      onChange={(e) => setNewWalletName(e.target.value)}
                      className="w-full h-11 px-3.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                      required
                    />
                  </>
                ) : (
                  <>
                    <label htmlFor="tx-wallet" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                      {type === 'transfer' ? 'Dari Dompet' : 'Dompet / Rekening'}
                    </label>
                    <select
                      id="tx-wallet"
                      value={walletId}
                      onChange={(e) => {
                        setWalletId(e.target.value);
                        setManualWalletTouched(true);
                      }}
                      className="w-full h-11 px-3.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                    >
                      {wallets.length === 0 ? (
                        <option value="">Belum ada dompet</option>
                      ) : (
                        wallets.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name} ({formatRupiah(w.balance)})
                          </option>
                        ))
                      )}
                    </select>
                  </>
                )}
              </div>

              {type === 'transfer' ? (
                <div>
                  <label htmlFor="tx-to-wallet" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                    Ke Dompet Tujuan
                  </label>
                  <select
                    id="tx-to-wallet"
                    value={toWalletId}
                    onChange={(e) => setToWalletId(e.target.value)}
                    className="w-full h-11 px-3.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatRupiah(w.balance)})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <label htmlFor="tx-date" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700">
                        Tanggal
                      </label>
                      {date !== getTodayIsoDate() && (
                        <button
                          type="button"
                          onClick={() => setDate(getTodayIsoDate())}
                          className="text-[10px] font-extrabold text-emerald-700 hover:underline whitespace-nowrap"
                        >
                          Hari ini
                        </button>
                      )}
                    </div>
                    <input
                      id="tx-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full h-11 px-3 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="tx-time" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                      Jam
                    </label>
                    <input
                      id="tx-time"
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full h-11 px-3 text-sm font-bold font-mono text-black bg-white border-2 border-black rounded-xl"
                      required
                    />
                  </div>
                </div>
              )}
            </div>

            {showInsufficientWarning && selectedWallet && (
              <div
                role="status"
                className="animate-reveal flex items-start gap-2.5 rounded-xl border-2 border-black bg-[#FDE047] px-3.5 py-2.5 text-xs font-semibold text-black nb-shadow-xs"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-black" />
                <div className="leading-relaxed">
                  Saldo <strong>{selectedWallet.name}</strong> saat ini{' '}
                  <span className="font-mono font-extrabold">{formatRupiah(effectiveAvailableBalance)}</span>.{' '}
                  Mencatat nominal ini akan membuat saldo menjadi minus{' '}
                  <span className="font-mono font-extrabold">
                    {formatRupiah(effectiveAvailableBalance - totalWalletDebit)}
                  </span>
                  .
                </div>
              </div>
            )}

            {type === 'transfer' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="tx-date-transfer" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                      Tanggal Transfer
                    </label>
                    <input
                      id="tx-date-transfer"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full h-11 px-3.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="tx-time-transfer" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                      Jam Transfer
                    </label>
                    <input
                      id="tx-time-transfer"
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full h-11 px-3.5 text-sm font-bold font-mono text-black bg-white border-2 border-black rounded-xl"
                      required
                    />
                  </div>
                </div>

                {!initialTransaction && (
                  <div className="rounded-xl border-2 border-black bg-[#FEF9C3]/70 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="tx-admin-fee" className="text-xs font-extrabold uppercase tracking-wider text-black">
                        Biaya Admin Transfer (Opsional)
                      </label>
                      {numericAdminFee > 0 && (
                        <span className="text-xs font-extrabold font-mono text-rose-700">
                          Total keluar: {formatRupiah(totalWalletDebit)}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-extrabold font-mono text-neutral-600 pointer-events-none">
                        Rp
                      </span>
                      <CurrencyInput
                        id="tx-admin-fee"
                        value={adminFeeInput}
                        onValueChange={setAdminFeeInput}
                        placeholder="0 (Gratis)"
                        className="w-full h-10 pl-9 pr-3 text-sm font-extrabold font-mono text-black bg-white border-2 border-black rounded-xl focus:outline-none focus:bg-[#FFFBEB]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[0, 2500, 4000, 6500].map((presetFee) => {
                        const active = numericAdminFee === presetFee;
                        return (
                          <button
                            key={presetFee}
                            type="button"
                            onClick={() => setAdminFeeInput(presetFee === 0 ? '' : String(presetFee))}
                            className={`btn-press px-2.5 py-1 rounded-lg border-2 border-black text-[11px] font-extrabold font-mono ${
                              active ? 'bg-[#34D399] text-black nb-shadow-xs' : 'bg-white text-black hover:bg-[#FDE047]'
                            }`}
                          >
                            {presetFee === 0 ? 'Gratis' : formatRupiah(presetFee)}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] font-medium text-neutral-700">
                      Jika diisi, biaya admin otomatis tercatat sebagai pengeluaran dari dompet asal.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Note + Event Tag Picker */}
            <div className="space-y-2.5">
              <div>
                <label htmlFor="tx-note" className="block text-xs font-extrabold uppercase tracking-wider text-neutral-700 mb-1.5">
                  Catatan
                </label>
                <textarea
                  id="tx-note"
                  rows={2}
                  maxLength={200}
                  placeholder="Contoh: Makan siang bersama tim #LiburanBali"
                  value={note}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setNote(nextVal);
                    if (!initialTransaction && !splitMode && type !== 'transfer' && smartRules.length > 0) {
                      const matched = matchSmartRule(nextVal, smartRules, type);
                      if (matched) {
                        if (!manualCategoryTouched) {
                          const targetCatType = type === 'income' ? 'income' : 'expense';
                          const validCat = categories.find(
                            (c) => c.id === matched.rule.categoryId && c.type === targetCatType
                          );
                          if (validCat) setCategoryId(validCat.id);
                        }
                        if (!manualWalletTouched && matched.rule.walletId) {
                          const validWal = wallets.find((w) => w.id === matched.rule.walletId);
                          if (validWal) setWalletId(validWal.id);
                        }
                      }
                    }
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl focus:outline-none focus:bg-[#FFFBEB] resize-none leading-snug"
                />
                {!initialTransaction && !splitMode && type !== 'transfer' && (() => {
                  const activeMatch = matchSmartRule(note, smartRules, type);
                  if (!activeMatch) return null;
                  const matchedCat = categories.find((c) => c.id === activeMatch.rule.categoryId);
                  const matchedWal = activeMatch.rule.walletId
                    ? wallets.find((w) => w.id === activeMatch.rule.walletId)
                    : undefined;
                  return (
                    <div className="mt-2 rounded-xl border-2 border-black bg-[#FEF9C3] px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 font-bold text-black">
                        <Wand2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          Aturan cocok (&ldquo;{activeMatch.matchedToken}&rdquo;):{' '}
                          <strong>{matchedCat?.name || 'Kategori'}</strong>
                          {matchedWal ? ` · ${matchedWal.name}` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {activeMatch.rule.eventTag && (
                          <label className="inline-flex items-center gap-1 cursor-pointer select-none font-extrabold text-[11px]">
                            <input
                              type="checkbox"
                              checked={autoTagFromRule}
                              onChange={(e) => setAutoTagFromRule(e.target.checked)}
                              className="w-3.5 h-3.5 accent-black"
                            />
                            <span>Tambah {activeMatch.rule.eventTag}</span>
                          </label>
                        )}
                        {onOpenSmartRules && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenSmartRules();
                            }}
                            className="text-[11px] font-extrabold underline text-black"
                          >
                            Atur
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {type !== 'transfer' && (
                <div className="rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-neutral-700">
                      <Hash className="w-3 h-3" />
                      <span>Label Acara / Event (Opsional)</span>
                    </span>
                    <span className="text-[10px] font-semibold text-neutral-600">
                      Lacak total biaya acara di Laporan
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(new Set([...existingEventTags, ...DEFAULT_EVENT_TAGS]))
                      .slice(0, 6)
                      .map((tag) => {
                        const active = extractEventTagsFromNote(note).some(
                          (t) => t.toLowerCase() === tag.toLowerCase()
                        );
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setNote((prev) => appendEventTagToNote(prev, tag))}
                            className={`px-2 py-1 rounded-lg border border-black text-[11px] font-bold transition-colors ${
                              active
                                ? 'bg-[#FDE047] text-black font-extrabold'
                                : 'bg-white hover:bg-[#FEF9C3] text-neutral-700'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={32}
                      value={customTagInput}
                      onChange={(e) => setCustomTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (customTagInput.trim().length >= 2) {
                            setNote((prev) => appendEventTagToNote(prev, customTagInput));
                            setCustomTagInput('');
                          }
                        }
                      }}
                      placeholder="Buat label acara (mis. Mudik, ProyekA)"
                      aria-label="Buat label acara baru"
                      className="flex-1 h-8 px-2.5 text-xs font-semibold text-black bg-white border border-black rounded-lg focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (customTagInput.trim().length >= 2) {
                          setNote((prev) => appendEventTagToNote(prev, customTagInput));
                          setCustomTagInput('');
                        }
                      }}
                      className="h-8 px-2.5 rounded-lg border border-black bg-[#FDE047] hover:bg-yellow-300 text-xs font-extrabold text-black whitespace-nowrap"
                    >
                      + Tag
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!initialTransaction && !splitMode && onSaveTemplate && (
              <div className="pt-1 space-y-2">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={saveAsTemplate}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setSaveAsTemplate(next);
                      if (next && !templateLabel.trim()) {
                        const fallbackCat = categories.find((c) => c.id === categoryId)?.name || '';
                        setTemplateLabel((note.trim() || fallbackCat).slice(0, 40));
                      }
                    }}
                    className="w-4 h-4 accent-black rounded border-2 border-black"
                  />
                  <span className="text-xs font-bold text-black">
                    Simpan juga sebagai template cepat
                  </span>
                </label>

                {saveAsTemplate && (
                  <div className="animate-reveal">
                    <input
                      type="text"
                      maxLength={40}
                      value={templateLabel}
                      onChange={(e) => setTemplateLabel(e.target.value)}
                      placeholder="Nama template (mis. Kopi Pagi, Bensin, Parkir)"
                      aria-label="Nama template cepat"
                      className="w-full h-10 px-3 text-xs font-semibold text-black bg-[#FFFBEB] border-2 border-black rounded-xl focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm font-bold text-black bg-[#FB7185] border-2 border-black rounded-xl px-3.5 py-2.5">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {initialTransaction && onDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="btn-press h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl border-2 border-black bg-[#FB7185] hover:bg-rose-400 nb-shadow-xs text-sm font-extrabold text-black"
                >
                  <Trash2 className="w-4 h-4" />
                  Hapus
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2.5 ml-auto">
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
                  {initialTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}
                </button>
              </div>
            </div>
          </form>
        </div>

        <ConfirmDialog
          isOpen={pendingSave !== null}
          variant="primary"
          title={initialTransaction ? 'Simpan Perubahan Transaksi?' : 'Simpan Transaksi Baru?'}
          description={
            pendingSave
              ? `${
                  pendingSave.data.type === 'income'
                    ? 'Pemasukan'
                    : pendingSave.data.type === 'transfer'
                    ? 'Transfer'
                    : 'Pengeluaran'
                } sebesar ${formatRupiah(pendingSave.data.amount)} akan ${
                  initialTransaction ? 'diperbarui' : 'dicatat'
                } pada dompet ${
                  pendingSave.createWalletName ||
                  wallets.find((w) => w.id === pendingSave.data.walletId)?.name ||
                  '-'
                }${
                  pendingSave.adminFee && pendingSave.adminFee > 0
                    ? ` (ditambah biaya admin ${formatRupiah(pendingSave.adminFee)} sebagai pengeluaran)`
                    : ''
                }.`
              : ''
          }
          confirmLabel={initialTransaction ? 'Ya, Simpan Perubahan' : 'Ya, Simpan'}
          onCancel={() => setPendingSave(null)}
          onConfirm={handleConfirmSave}
        />

        {initialTransaction && onDelete && (
          <ConfirmDialog
            isOpen={confirmDelete}
            title="Hapus Transaksi Ini?"
            description={`Transaksi "${
              initialTransaction.note || 'Tanpa catatan'
            }" sebesar ${formatRupiah(
              initialTransaction.amount
            )} akan dihapus dan saldo dompet akan disesuaikan otomatis.`}
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => {
              onDelete(initialTransaction.id);
              setConfirmDelete(false);
              onClose();
            }}
          />
        )}

        <ConfirmDialog
          isOpen={pendingNewCat !== null}
          variant="primary"
          title="Tambah Kategori Baru?"
          description={
            pendingNewCat
              ? `Tambahkan kategori ${
                  pendingNewCat.type === 'income' ? 'pemasukan' : 'pengeluaran'
                } "${pendingNewCat.name}" dan langsung gunakan pada transaksi ini?`
              : ''
          }
          confirmLabel="Ya, Tambahkan"
          onCancel={() => setPendingNewCat(null)}
          onConfirm={executeCreateCustomCategory}
        />

        <ConfirmDialog
          isOpen={pendingSplitSave !== null}
          variant="primary"
          title="Simpan Transaksi Terpecah?"
          description={
            pendingSplitSave
              ? `${pendingSplitSave.items.length} pecahan kategori dengan total ${formatRupiah(
                  pendingSplitSave.totalAmount
                )} akan dicatat sekaligus pada dompet ${
                  pendingSplitSave.createWalletName ||
                  wallets.find((w) => w.id === pendingSplitSave.items[0]?.walletId)?.name ||
                  '-'
                }.`
              : ''
          }
          confirmLabel={`Ya, Simpan ${pendingSplitSave?.items.length ?? ''} Bagian`}
          onCancel={() => setPendingSplitSave(null)}
          onConfirm={handleConfirmSplitSave}
        />
      </div>
    </ModalPortal>
  );
}
