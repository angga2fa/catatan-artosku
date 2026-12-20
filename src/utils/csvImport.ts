import { Category, Transaction, TransactionType, Wallet } from '../types/finance';
import { getCurrentTimeHHMM, getTodayIsoDate } from './finance';
import { applySmartRuleToDraft, SmartRule } from './plusFeatures';

export interface ParsedCsvTable {
  headers: string[];
  rows: string[][];
  delimiter: ',' | ';';
}

export interface CsvColumnMapping {
  dateCol: number; // -1 if none
  typeCol: number; // -1 if none
  amountCol: number; // -1 if none
  debitCol: number; // -1 if none
  creditCol: number; // -1 if none
  categoryCol: number; // -1 if none
  walletCol: number; // -1 if none
  noteCol: number; // -1 if none
}

export interface CsvImportPreviewRow {
  rowIndex: number;
  valid: boolean;
  reason?: string;
  matchedRuleKeyword?: string;
  transaction?: Omit<Transaction, 'id' | 'createdAt'>;
}

export function detectCsvDelimiter(sample: string): ',' | ';' {
  const firstLine = sample.split(/\r?\n/)[0] || '';
  const semicolons = (firstLine.match(/;/g) || []).length;
  const commas = (firstLine.match(/,/g) || []).length;
  return semicolons > commas ? ';' : ',';
}

export function parseCsvText(rawText: string): ParsedCsvTable {
  const text = rawText.replace(/^\uFEFF/, '').trim();
  if (!text) {
    return { headers: [], rows: [], delimiter: ',' };
  }
  const delimiter = detectCsvDelimiter(text);
  const matrix: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) {
        matrix.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== '')) {
    matrix.push(row);
  }

  if (matrix.length === 0) {
    return { headers: [], rows: [], delimiter };
  }

  const headers = matrix[0];
  const rows = matrix.slice(1);
  return { headers, rows, delimiter };
}

export function autoDetectCsvMapping(headers: string[]): CsvColumnMapping {
  const lower = headers.map((h) => h.trim().toLowerCase());
  const findCol = (patterns: string[]) =>
    lower.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));

  return {
    dateCol: findCol(['tanggal', 'tgl', 'date', 'waktu']),
    typeCol: findCol(['tipe', 'jenis', 'type', 'arus', 'dk', 'd/k']),
    amountCol: findCol(['nominal', 'jumlah', 'amount', 'nilai', 'total']),
    debitCol: findCol(['debit', 'keluar', 'pengeluaran', 'expense', 'out']),
    creditCol: findCol(['kredit', 'credit', 'masuk', 'pemasukan', 'income', 'in']),
    categoryCol: findCol(['kategori', 'category', 'pos']),
    walletCol: findCol(['dompet', 'wallet', 'rekening', 'akun', 'sumber']),
    noteCol: findCol(['catatan', 'keterangan', 'ket', 'deskripsi', 'uraian', 'note', 'memo']),
  };
}

export function parseFlexibleDate(raw: string): string | null {
  const clean = raw.trim().split(/[\sT]/)[0];
  if (!clean) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 2000 && y <= 2099 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
  const dmyMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    let y = Number(dmyMatch[3]);
    if (y < 100) y += 2000;
    if (y >= 2000 && y <= 2099 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return null;
}

export function parseFlexibleAmount(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const isParenNegative = trimmed.startsWith('(') && trimmed.endsWith(')');
  const isMinusNegative = trimmed.startsWith('-');

  // Remove currency symbols and spaces
  let cleaned = trimmed.replace(/[^\d.,]/g, '');
  if (!cleaned) return 0;

  // Handle decimal tails like .00 or ,00
  if (/\.\d{2}$/.test(cleaned) && !/\.\d{3}$/.test(cleaned)) {
    cleaned = cleaned.slice(0, -3);
  } else if (/,\d{2}$/.test(cleaned) && !/,\d{3}$/.test(cleaned)) {
    cleaned = cleaned.slice(0, -3);
  }

  const digits = cleaned.replace(/[^\d]/g, '');
  const val = Number(digits);
  if (!Number.isFinite(val) || val <= 0) return 0;
  return isParenNegative || isMinusNegative ? -Math.round(val) : Math.round(val);
}

function parseTypeLabel(raw: string): TransactionType | null {
  const lower = raw.trim().toLowerCase();
  if (!lower) return null;
  if (
    ['income', 'pemasukan', 'masuk', 'kredit', 'credit', 'cr', 'k', '+'].some((k) =>
      lower === k || lower.includes('masuk') || lower.includes('income')
    )
  ) {
    return 'income';
  }
  if (
    ['expense', 'pengeluaran', 'keluar', 'debit', 'db', 'd', '-'].some((k) =>
      lower === k || lower.includes('keluar') || lower.includes('expense')
    )
  ) {
    return 'expense';
  }
  if (lower.includes('transfer') || lower.includes('pindah')) {
    return 'transfer';
  }
  return null;
}

export function buildImportedTransactionsFromCsv(
  rows: string[][],
  mapping: CsvColumnMapping,
  options: {
    wallets: Wallet[];
    categories: Category[];
    defaultWalletId: string;
    defaultExpenseCategoryId: string;
    defaultIncomeCategoryId: string;
    smartRules?: SmartRule[];
  }
): CsvImportPreviewRow[] {
  const fallbackDate = getTodayIsoDate();
  const baseTime = getCurrentTimeHHMM();

  return rows.map((row, idx) => {
    const rawDate = mapping.dateCol >= 0 ? row[mapping.dateCol] || '' : '';
    const parsedDate = rawDate ? parseFlexibleDate(rawDate) : fallbackDate;
    if (!parsedDate) {
      return { rowIndex: idx + 1, valid: false, reason: `Tanggal tidak valid ("${rawDate}")` };
    }

    let type: TransactionType = 'expense';
    let amount = 0;

    const debitVal = mapping.debitCol >= 0 ? Math.abs(parseFlexibleAmount(row[mapping.debitCol] || '')) : 0;
    const creditVal = mapping.creditCol >= 0 ? Math.abs(parseFlexibleAmount(row[mapping.creditCol] || '')) : 0;

    if (debitVal > 0 || creditVal > 0) {
      if (creditVal > 0 && debitVal === 0) {
        type = 'income';
        amount = creditVal;
      } else {
        type = 'expense';
        amount = debitVal;
      }
    } else if (mapping.amountCol >= 0) {
      const signed = parseFlexibleAmount(row[mapping.amountCol] || '');
      if (signed < 0) {
        type = 'expense';
        amount = Math.abs(signed);
      } else {
        amount = signed;
      }
    }

    if (mapping.typeCol >= 0) {
      const explicitType = parseTypeLabel(row[mapping.typeCol] || '');
      if (explicitType) type = explicitType;
    }

    if (type === 'transfer') {
      // CSV import converts transfer rows unless destination wallet is resolved; safely map to expense or skip?
      // Better: skip transfer rows or map to expense fallback only if user has 1 wallet; let's skip with clear message if no toWallet.
      return {
        rowIndex: idx + 1,
        valid: false,
        reason: 'Baris tipe Transfer dilewati (catat transfer langsung di menu Dompet)',
      };
    }

    if (!amount || amount <= 0) {
      return { rowIndex: idx + 1, valid: false, reason: 'Nominal kosong atau Rp 0' };
    }

    const rawWallet = mapping.walletCol >= 0 ? (row[mapping.walletCol] || '').trim().toLowerCase() : '';
    const matchedWallet = rawWallet
      ? options.wallets.find(
          (w) => w.name.toLowerCase() === rawWallet || w.name.toLowerCase().includes(rawWallet)
        )
      : undefined;
    const walletId = matchedWallet?.id || options.defaultWalletId;
    if (!walletId) {
      return { rowIndex: idx + 1, valid: false, reason: 'Dompet tujuan tidak tersedia' };
    }

    const targetCatType: 'income' | 'expense' = type === 'income' ? 'income' : 'expense';
    const rawCat = mapping.categoryCol >= 0 ? (row[mapping.categoryCol] || '').trim().toLowerCase() : '';
    const matchedCat = rawCat
      ? options.categories.find(
          (c) =>
            c.type === targetCatType &&
            (c.name.toLowerCase() === rawCat || c.name.toLowerCase().includes(rawCat))
        )
      : undefined;
    let finalCategoryId =
      matchedCat?.id ||
      (targetCatType === 'income'
        ? options.defaultIncomeCategoryId
        : options.defaultExpenseCategoryId);

    const rawNote = mapping.noteCol >= 0 ? (row[mapping.noteCol] || '').trim() : '';
    let finalNote = (rawNote || 'Impor CSV').slice(0, 200);
    let finalWalletId = walletId;
    let matchedRuleKeyword: string | undefined;

    if (options.smartRules && options.smartRules.length > 0 && rawNote) {
      const applied = applySmartRuleToDraft(
        {
          type,
          categoryId: finalCategoryId,
          walletId: finalWalletId,
          note: finalNote,
        },
        options.smartRules,
        options.categories,
        options.wallets
      );
      if (applied.matchedRule) {
        matchedRuleKeyword = applied.matchedRule.matchedToken;
        if (!matchedCat) {
          finalCategoryId = applied.categoryId;
        }
        if (!matchedWallet) {
          finalWalletId = applied.walletId;
        }
        finalNote = applied.note;
      }
    }

    return {
      rowIndex: idx + 1,
      valid: true,
      matchedRuleKeyword,
      transaction: {
        type,
        amount,
        categoryId: finalCategoryId,
        walletId: finalWalletId,
        date: parsedDate,
        time: baseTime,
        note: finalNote,
      },
    };
  });
}
