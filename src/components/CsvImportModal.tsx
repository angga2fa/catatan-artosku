import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, FileSpreadsheet, Upload, Wand2, X } from 'lucide-react';
import { Category, Transaction, Wallet } from '../types/finance';
import {
  autoDetectCsvMapping,
  buildImportedTransactionsFromCsv,
  CsvColumnMapping,
  ParsedCsvTable,
  parseCsvText,
} from '../utils/csvImport';
import { formatDateId, formatRupiah } from '../utils/finance';
import { SmartRule } from '../utils/plusFeatures';
import { ModalPortal } from './ModalPortal';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallets: Wallet[];
  categories: Category[];
  smartRules?: SmartRule[];
  onImportTransactions: (items: Array<Omit<Transaction, 'id' | 'createdAt'>>) => void;
}

export function CsvImportModal({
  isOpen,
  onClose,
  wallets,
  categories,
  smartRules = [],
  onImportTransactions,
}: CsvImportModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [table, setTable] = useState<ParsedCsvTable | null>(null);
  const [mapping, setMapping] = useState<CsvColumnMapping>({
    dateCol: -1,
    typeCol: -1,
    amountCol: -1,
    debitCol: -1,
    creditCol: -1,
    categoryCol: -1,
    walletCol: -1,
    noteCol: -1,
  });
  const [defaultWalletId, setDefaultWalletId] = useState(wallets[0]?.id || '');
  const [defaultExpenseCatId, setDefaultExpenseCatId] = useState(
    categories.find((c) => c.type === 'expense')?.id || ''
  );
  const [defaultIncomeCatId, setDefaultIncomeCatId] = useState(
    categories.find((c) => c.type === 'income')?.id || ''
  );
  const [error, setError] = useState('');
  const [applySmartRules, setApplySmartRules] = useState(true);

  const resolvedWalletId =
    wallets.find((w) => w.id === defaultWalletId)?.id || wallets[0]?.id || '';
  const resolvedExpCat =
    categories.find((c) => c.id === defaultExpenseCatId && c.type === 'expense')?.id ||
    categories.find((c) => c.type === 'expense')?.id ||
    '';
  const resolvedIncCat =
    categories.find((c) => c.id === defaultIncomeCatId && c.type === 'income')?.id ||
    categories.find((c) => c.type === 'income')?.id ||
    '';

  const previewRows = useMemo(() => {
    if (!table || table.rows.length === 0) return [];
    return buildImportedTransactionsFromCsv(table.rows, mapping, {
      wallets,
      categories,
      defaultWalletId: resolvedWalletId,
      defaultExpenseCategoryId: resolvedExpCat,
      defaultIncomeCategoryId: resolvedIncCat,
      smartRules: applySmartRules ? smartRules : [],
    });
  }, [
    table,
    mapping,
    wallets,
    categories,
    resolvedWalletId,
    resolvedExpCat,
    resolvedIncCat,
    applySmartRules,
    smartRules,
  ]);

  const validTransactions = useMemo(
    () =>
      previewRows
        .filter((r) => r.valid && r.transaction)
        .map((r) => r.transaction!),
    [previewRows]
  );

  const smartRuleMatchCount = useMemo(
    () => previewRows.filter((r) => r.valid && Boolean(r.matchedRuleKeyword)).length,
    [previewRows]
  );

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const skippedCount = previewRows.length - validTransactions.length;

  if (!isOpen) return null;

  const handleSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsvText(String(reader.result || ''));
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setError('File CSV kosong atau tidak memiliki baris data.');
        setTable(null);
        return;
      }
      setFileName(file.name);
      setTable(parsed);
      setMapping(autoDetectCsvMapping(parsed.headers));
    };
    reader.onerror = () => {
      setError('Gagal membaca file CSV.');
    };
    reader.readAsText(file);
  };

  const handleImportConfirm = () => {
    if (validTransactions.length === 0) {
      setError('Tidak ada baris transaksi valid untuk diimpor.');
      return;
    }
    onImportTransactions(validTransactions);
    setTable(null);
    setFileName('');
    onClose();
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
        aria-labelledby="csv-import-title"
      >
        <div className="animate-modal-panel w-full max-w-2xl bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b-2 border-black bg-[#38BDF8] text-black flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-white border-2 border-black flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 id="csv-import-title" className="text-base sm:text-lg font-display font-extrabold text-black truncate">
                  Impor Transaksi / Mutasi CSV
                </h2>
                <p className="text-[11px] font-semibold text-neutral-800 truncate">
                  Dukung file CSV ekspor Excel, bank, atau catatan keuangan lain
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal impor CSV"
              className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] text-black flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {wallets.length === 0 ? (
              <div className="rounded-xl border-2 border-black bg-[#FDE047] p-4 text-xs font-bold text-black flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Tambahkan minimal 1 dompet di menu Dompet sebelum mengimpor file CSV.</span>
              </div>
            ) : (
              <>
                <div className="rounded-xl border-2 border-dashed border-black bg-neutral-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-black truncate">
                      {fileName ? `File aktif: ${fileName}` : 'Pilih file .csv dari perangkat Anda'}
                    </div>
                    <p className="text-[11px] font-medium text-neutral-600 mt-0.5">
                      Otomatis membaca pemisah koma (,) atau titik koma (;).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="btn-press h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-[#FDE047] hover:bg-yellow-300 border-2 border-black nb-shadow-xs text-xs font-extrabold text-black shrink-0"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{table ? 'Ganti File CSV' : 'Pilih File CSV'}</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleSelectFile}
                    className="hidden"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                {table && (
                  <div className="space-y-4">
                    {/* Column Mapping */}
                    <div className="rounded-xl border-2 border-black bg-white p-4 space-y-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-700">
                        Pemetaan Kolom CSV
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          { key: 'dateCol' as const, label: 'Tanggal' },
                          { key: 'typeCol' as const, label: 'Tipe (Masuk/Keluar)' },
                          { key: 'amountCol' as const, label: 'Nominal Tunggal' },
                          { key: 'noteCol' as const, label: 'Catatan / Ket.' },
                          { key: 'debitCol' as const, label: 'Kolom Debit (Keluar)' },
                          { key: 'creditCol' as const, label: 'Kolom Kredit (Masuk)' },
                          { key: 'categoryCol' as const, label: 'Kategori' },
                          { key: 'walletCol' as const, label: 'Dompet' },
                        ].map((field) => (
                          <div key={field.key}>
                            <label className="block text-[11px] font-bold text-neutral-700 mb-1 truncate">
                              {field.label}
                            </label>
                            <select
                              value={mapping[field.key]}
                              onChange={(e) =>
                                setMapping((prev) => ({
                                  ...prev,
                                  [field.key]: Number(e.target.value),
                                }))
                              }
                              className="w-full h-9 px-2 text-xs font-semibold text-black bg-white border-2 border-black rounded-lg"
                            >
                              <option value={-1}>— Tidak ada —</option>
                              {table.headers.map((h, i) => (
                                <option key={`${field.key}-${i}`} value={i}>
                                  {h || `Kolom ${i + 1}`}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-neutral-200">
                        <div>
                          <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                            Dompet Default
                          </label>
                          <select
                            value={resolvedWalletId}
                            onChange={(e) => setDefaultWalletId(e.target.value)}
                            className="w-full h-9 px-2 text-xs font-semibold text-black bg-white border-2 border-black rounded-lg"
                          >
                            {wallets.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                            Kategori Keluar Default
                          </label>
                          <select
                            value={resolvedExpCat}
                            onChange={(e) => setDefaultExpenseCatId(e.target.value)}
                            className="w-full h-9 px-2 text-xs font-semibold text-black bg-white border-2 border-black rounded-lg"
                          >
                            {categories
                              .filter((c) => c.type === 'expense')
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                            Kategori Masuk Default
                          </label>
                          <select
                            value={resolvedIncCat}
                            onChange={(e) => setDefaultIncomeCatId(e.target.value)}
                            className="w-full h-9 px-2 text-xs font-semibold text-black bg-white border-2 border-black rounded-lg"
                          >
                            {categories
                              .filter((c) => c.type === 'income')
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>
                      {smartRules.length > 0 && (
                        <div className="pt-2 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-black">
                            <input
                              type="checkbox"
                              checked={applySmartRules}
                              onChange={(e) => setApplySmartRules(e.target.checked)}
                              className="w-4 h-4 accent-black"
                            />
                            <span className="inline-flex items-center gap-1">
                              <Wand2 className="w-3.5 h-3.5" />
                              <span>Terapkan Aturan Otomatis ({smartRules.filter((r) => r.active).length} aturan aktif)</span>
                            </span>
                          </label>
                          {applySmartRules && smartRuleMatchCount > 0 && (
                            <span className="text-[11px] font-extrabold text-emerald-700">
                              {smartRuleMatchCount} baris otomatis dikategorikan
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Preview Summary */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700">
                          <Check className="w-4 h-4" />
                          <span>{validTransactions.length} transaksi siap diimpor</span>
                        </span>
                        {skippedCount > 0 && (
                          <span className="font-bold text-amber-700">
                            {skippedCount} baris dilewati (nominal/tanggal tidak valid)
                          </span>
                        )}
                      </div>

                      <div className="border-2 border-black rounded-xl overflow-hidden max-h-52 overflow-y-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-neutral-100 border-b-2 border-black font-extrabold text-black">
                            <tr>
                              <th className="px-3 py-2">Tanggal</th>
                              <th className="px-3 py-2">Catatan &amp; Kategori</th>
                              <th className="px-3 py-2 text-right">Nominal</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-200">
                            {previewRows.slice(0, 10).map((row) => (
                              <tr key={row.rowIndex} className={row.valid ? 'bg-white' : 'bg-rose-50'}>
                                <td className="px-3 py-2 font-mono whitespace-nowrap align-top">
                                  {row.valid && row.transaction
                                    ? formatDateId(row.transaction.date)
                                    : `Baris ${row.rowIndex}`}
                                </td>
                                <td className="px-3 py-2 max-w-[240px]">
                                  <div className="truncate font-semibold text-black">
                                    {row.valid && row.transaction
                                      ? row.transaction.note
                                      : row.reason}
                                  </div>
                                  {row.valid && row.transaction && (
                                    <div className="text-[10px] font-bold text-neutral-600 truncate">
                                      {categoryMap.get(row.transaction.categoryId) || 'Kategori'}
                                      {row.matchedRuleKeyword ? ` · Cocok "${row.matchedRuleKeyword}"` : ''}
                                    </div>
                                  )}
                                </td>
                                <td
                                  className={`px-3 py-2 text-right font-mono font-extrabold whitespace-nowrap align-top ${
                                    row.valid && row.transaction
                                      ? row.transaction.type === 'income'
                                        ? 'text-emerald-700'
                                        : 'text-rose-600'
                                      : 'text-rose-600'
                                  }`}
                                >
                                  {row.valid && row.transaction
                                    ? `${row.transaction.type === 'income' ? '+' : '-'}${formatRupiah(
                                        row.transaction.amount
                                      )}`
                                    : 'Dilewati'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="px-5 sm:px-6 py-4 bg-neutral-50 border-t-2 border-black flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-white text-sm font-bold text-black hover:bg-neutral-100"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={validTransactions.length === 0}
              onClick={handleImportConfirm}
              className="btn-press h-10 px-5 rounded-xl border-2 border-black bg-[#34D399] hover:bg-[#10B981] nb-shadow-xs text-sm font-extrabold text-black disabled:opacity-45"
            >
              Impor {validTransactions.length} Transaksi
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
