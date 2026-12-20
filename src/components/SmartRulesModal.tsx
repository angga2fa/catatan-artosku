import React, { useMemo, useState } from 'react';
import {
  Check,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { Category, Wallet } from '../types/finance';
import { matchSmartRule, normalizeRuleEventTag, SmartRule } from '../utils/plusFeatures';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmDialog } from './ConfirmDialog';
import { ModalPortal } from './ModalPortal';

interface SmartRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  rules: SmartRule[];
  categories: Category[];
  wallets: Wallet[];
  onAddRule: (input: Omit<SmartRule, 'id' | 'createdAt'>) => void;
  onUpdateRule: (id: string, patch: Partial<Omit<SmartRule, 'id' | 'createdAt'>>) => void;
  onDeleteRule: (id: string) => void;
}

const STARTER_PRESETS: Array<{
  label: string;
  keyword: string;
  type: 'expense' | 'income';
  catHints: string[];
  eventTag?: string;
}> = [
  {
    label: 'Transport Online',
    keyword: 'gojek, grab, maxim, bluebird, uber',
    type: 'expense',
    catHints: ['transport', 'ojek', 'kendaraan'],
  },
  {
    label: 'Minimarket',
    keyword: 'alfamart, indomaret, alfamidi, superindo',
    type: 'expense',
    catHints: ['belanja', 'kebutuhan', 'makan'],
  },
  {
    label: 'Kopi & Jajan',
    keyword: 'kopi, starbucks, fore, kenangan, janji jiwa',
    type: 'expense',
    catHints: ['kopi', 'makan', 'jajan', 'hiburan'],
  },
  {
    label: 'Tagihan & Internet',
    keyword: 'pln, pdam, wifi, indihome, biznet, telkomsel',
    type: 'expense',
    catHints: ['tagihan', 'listrik', 'internet'],
  },
  {
    label: 'Gaji & Bonus',
    keyword: 'gaji, salary, payroll, bonus, thr',
    type: 'income',
    catHints: ['gaji', 'bonus', 'usaha'],
  },
];

export function SmartRulesModal({
  isOpen,
  onClose,
  rules,
  categories,
  wallets,
  onAddRule,
  onUpdateRule,
  onDeleteRule,
}: SmartRulesModalProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<SmartRule | null>(null);
  const [keyword, setKeyword] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState('');
  const [eventTag, setEventTag] = useState('');
  const [error, setError] = useState('');
  const [testNote, setTestNote] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SmartRule | null>(null);

  const testMatch = useMemo(
    () => (testNote.trim() ? matchSmartRule(testNote, rules) : null),
    [testNote, rules]
  );

  if (!isOpen) return null;

  const filteredCats = categories.filter((c) => c.type === type);
  const effectiveCategoryId =
    filteredCats.find((c) => c.id === categoryId)?.id || filteredCats[0]?.id || '';

  const openAddForm = () => {
    setEditingRule(null);
    setKeyword('');
    setType('expense');
    setCategoryId(categories.find((c) => c.type === 'expense')?.id || '');
    setWalletId('');
    setEventTag('');
    setError('');
    setFormOpen(true);
  };

  const openEditForm = (rule: SmartRule) => {
    setEditingRule(rule);
    setKeyword(rule.keyword);
    setType(rule.type);
    setCategoryId(rule.categoryId);
    setWalletId(rule.walletId || '');
    setEventTag(rule.eventTag || '');
    setError('');
    setFormOpen(true);
  };

  const handleApplyStarter = (preset: (typeof STARTER_PRESETS)[number]) => {
    const candidates = categories.filter((c) => c.type === preset.type);
    const matchedCat =
      candidates.find((c) =>
        preset.catHints.some((hint) => c.name.toLowerCase().includes(hint))
      ) || candidates[0];
    if (!matchedCat) return;
    onAddRule({
      keyword: preset.keyword,
      type: preset.type,
      categoryId: matchedCat.id,
      eventTag: preset.eventTag,
      active: true,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tokens = keyword
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);
    if (tokens.length === 0) {
      setError('Masukkan minimal 1 kata kunci (minimal 2 huruf, pisahkan koma jika banyak).');
      return;
    }
    if (!effectiveCategoryId) {
      setError('Pilih kategori tujuan.');
      return;
    }

    const payload: Omit<SmartRule, 'id' | 'createdAt'> = {
      keyword: tokens.join(', '),
      type,
      categoryId: effectiveCategoryId,
      walletId: walletId || undefined,
      eventTag: normalizeRuleEventTag(eventTag),
      active: editingRule ? editingRule.active : true,
    };

    if (editingRule) {
      onUpdateRule(editingRule.id, payload);
    } else {
      onAddRule(payload);
    }
    setFormOpen(false);
    setEditingRule(null);
  };

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const walletMap = new Map(wallets.map((w) => [w.id, w]));

  return (
    <ModalPortal onClose={onClose}>
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="smart-rules-title"
      >
        <div className="animate-modal-panel w-full max-w-2xl bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b-2 border-black bg-[#FDE047] text-black flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-white border-2 border-black flex items-center justify-center shrink-0">
                <Wand2 className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2
                  id="smart-rules-title"
                  className="text-base sm:text-lg font-display font-extrabold text-black truncate"
                >
                  Aturan Otomatis Transaksi (Smart Rules)
                </h2>
                <p className="text-[11px] font-semibold text-neutral-800 truncate">
                  Isi kategori, dompet, &amp; #Tag otomatis saat mengetik catatan atau impor CSV
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal aturan otomatis"
              className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-[#34D399] text-black flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {!formOpen ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-neutral-600 tabular-nums">
                    {rules.filter((r) => r.active).length} aturan aktif dari {rules.length} aturan
                  </span>
                  <button
                    type="button"
                    onClick={openAddForm}
                    className="btn-press h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#34D399] hover:bg-[#10B981] text-black border-2 border-black nb-shadow-xs text-xs font-extrabold whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Buat Aturan Baru</span>
                  </button>
                </div>

                {/* Live Tester */}
                <div className="rounded-xl border-2 border-black bg-neutral-50 p-3.5 space-y-2">
                  <label
                    htmlFor="smart-rule-test"
                    className="block text-[11px] font-extrabold uppercase tracking-wider text-neutral-700"
                  >
                    Uji Pencocokan Kata Kunci
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-neutral-600 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="smart-rule-test"
                      type="text"
                      value={testNote}
                      onChange={(e) => setTestNote(e.target.value)}
                      placeholder='Ketik contoh catatan, mis. "Bayar Gojek ke kantor" atau "Belanja Alfamart"'
                      className="w-full h-10 pl-9 pr-3 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl focus:outline-none focus:bg-[#FFFBEB]"
                    />
                  </div>
                  {testNote.trim() && (
                    <div className="text-xs font-bold pt-0.5">
                      {testMatch ? (
                        <span className="inline-flex flex-wrap items-center gap-1.5 text-emerald-700">
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Cocok kata kunci &ldquo;{testMatch.matchedToken}&rdquo; →{' '}
                            <strong className="text-black">
                              {categoryMap.get(testMatch.rule.categoryId)?.name || 'Kategori'}
                            </strong>
                            {testMatch.rule.walletId &&
                              walletMap.get(testMatch.rule.walletId) &&
                              ` · ${walletMap.get(testMatch.rule.walletId)?.name}`}
                            {testMatch.rule.eventTag && ` · ${testMatch.rule.eventTag}`}
                          </span>
                        </span>
                      ) : (
                        <span className="text-neutral-600">
                          Belum ada aturan aktif yang cocok dengan catatan tersebut.
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Quick Presets */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Tambah Cepat Contoh Aturan</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STARTER_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => handleApplyStarter(preset)}
                        className="btn-press px-2.5 py-1.5 rounded-lg border-2 border-black bg-white hover:bg-[#FEF9C3] text-[11px] font-bold text-black"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="rounded-xl border-2 border-black bg-[#FEF9C3]/65 p-4 space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-display font-extrabold text-black">
                    {editingRule ? 'Ubah Aturan Otomatis' : 'Buat Aturan Otomatis'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setFormOpen(false);
                      setEditingRule(null);
                    }}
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
                      type === 'expense'
                        ? 'bg-[#FB7185] text-black nb-shadow-xs'
                        : 'bg-white text-black'
                    }`}
                  >
                    Untuk Pengeluaran
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setType('income');
                      setCategoryId(categories.find((c) => c.type === 'income')?.id || '');
                    }}
                    className={`btn-press h-9 rounded-lg border-2 border-black text-xs font-extrabold ${
                      type === 'income'
                        ? 'bg-[#34D399] text-black nb-shadow-xs'
                        : 'bg-white text-black'
                    }`}
                  >
                    Untuk Pemasukan
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="sr-keyword"
                    className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1"
                  >
                    Kata Kunci di Catatan (Pisahkan dengan koma)
                  </label>
                  <input
                    id="sr-keyword"
                    type="text"
                    maxLength={120}
                    value={keyword}
                    onChange={(e) => {
                      setKeyword(e.target.value);
                      setError('');
                    }}
                    placeholder="Mis. gojek, grab, maxim, bluebird"
                    className="w-full h-10 px-3 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="sr-cat"
                      className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1"
                    >
                      Otomatis Pilih Kategori
                    </label>
                    <select
                      id="sr-cat"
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
                    <label
                      htmlFor="sr-wallet"
                      className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1"
                    >
                      Dompet Default (Opsional)
                    </label>
                    <select
                      id="sr-wallet"
                      value={walletId}
                      onChange={(e) => setWalletId(e.target.value)}
                      className="w-full h-10 px-3 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl"
                    >
                      <option value="">— Biarkan pilihan saat ini —</option>
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="sr-tag"
                    className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1"
                  >
                    Tambahkan #Tag Acara Otomatis (Opsional)
                  </label>
                  <input
                    id="sr-tag"
                    type="text"
                    maxLength={32}
                    value={eventTag}
                    onChange={(e) => setEventTag(e.target.value)}
                    placeholder="Mis. #Kantor atau #BelanjaRumah"
                    className="w-full h-10 px-3 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl"
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-lg px-3 py-2"
                  >
                    {error}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="btn-press h-10 px-4 rounded-xl border-2 border-black bg-[#34D399] hover:bg-[#10B981] nb-shadow-xs text-xs font-extrabold text-black"
                  >
                    {editingRule ? 'Simpan Perubahan' : 'Simpan Aturan'}
                  </button>
                </div>
              </form>
            )}

            {rules.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-neutral-300 p-7 text-center space-y-2">
                <Wand2 className="w-8 h-8 text-neutral-400 mx-auto" />
                <p className="text-xs font-bold text-neutral-700">
                  Belum ada aturan otomatis transaksi.
                </p>
                <p className="text-[11px] text-neutral-500">
                  Buat aturan kata kunci supaya transaksi seperti &ldquo;Gojek&rdquo; atau &ldquo;PLN&rdquo; langsung masuk kategori yang tepat.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {rules.map((rule) => {
                  const cat = categoryMap.get(rule.categoryId);
                  const wal = rule.walletId ? walletMap.get(rule.walletId) : undefined;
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
                          <div className="text-xs sm:text-sm font-extrabold text-black truncate">
                            &ldquo;{rule.keyword}&rdquo;
                          </div>
                          <div className="text-[11px] font-semibold text-neutral-600 mt-0.5 flex flex-wrap items-center gap-x-1.5">
                            <span
                              className={
                                rule.type === 'income' ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'
                              }
                            >
                              {rule.type === 'income' ? 'Masuk' : 'Keluar'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-black">{cat?.name || 'Kategori'}</span>
                            {wal && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{wal.name}</span>
                              </>
                            )}
                            {rule.eventTag && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono font-bold text-black">{rule.eventTag}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => openEditForm(rule)}
                          title="Ubah aturan"
                          aria-label={`Ubah aturan ${rule.keyword}`}
                          className="btn-press w-8 h-8 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] flex items-center justify-center text-black"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateRule(rule.id, { active: !rule.active })}
                          title={rule.active ? 'Nonaktifkan aturan' : 'Aktifkan aturan'}
                          aria-label={rule.active ? 'Nonaktifkan aturan' : 'Aktifkan aturan'}
                          className="btn-press w-8 h-8 rounded-lg border-2 border-black bg-white hover:bg-[#FDE047] flex items-center justify-center text-black"
                        >
                          {rule.active ? (
                            <Pause className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rule)}
                          title="Hapus aturan"
                          aria-label={`Hapus aturan ${rule.keyword}`}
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
          title="Hapus Aturan Otomatis?"
          description={
            deleteTarget
              ? `Hapus aturan kata kunci "${deleteTarget.keyword}"? Transaksi yang sudah tercatat sebelumnya tidak akan berubah.`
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
