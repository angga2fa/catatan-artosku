import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTransactionToWallets,
  buildDebtInitialTransaction,
  computeBudgetStatuses,
  computeCategoryBreakdown,
  computeMonthlyComparison,
  computeMonthlySummary,
  computeTotalBalance,
  filterTransactions,
  findLinkedDebtInitialTransaction,
  findLinkedDebtPaymentTransaction,
  formatCompactRupiah,
  formatDateTimeLabel,
  formatRupiah,
  formatThousandDigits,
  getBillDueStatus,
  getDebtDueStatus,
  getDebtPaymentSummary,
  maskAccountNumber,
  parseThousandDigits,
  resolveDisplayTime,
  sanitizeTimeHHMM,
  shiftMonthKey,
  transactionsToCsv,
} from './finance';
import { createEmptyState, DEFAULT_CATEGORIES } from '../data/seed';
import { FinanceState } from '../types/finance';
import { computeComprehensiveReportStats } from './pdfReport';

function createFixture(): FinanceState {
  return {
    wallets: [
      { id: 'wal-bca', name: 'Bank BCA', type: 'bank', balance: 14850000, icon: 'landmark', color: '#0284C7' },
      { id: 'wal-gopay', name: 'GoPay', type: 'ewallet', balance: 1425000, icon: 'smartphone', color: '#059669' },
    ],
    categories: DEFAULT_CATEGORIES,
    transactions: [
      { id: 'tx-1', type: 'income', amount: 11500000, categoryId: 'cat-gaji', walletId: 'wal-bca', date: '2026-11-25', note: 'Gaji November', createdAt: '2026-11-25T08:00:00Z' },
      { id: 'tx-2', type: 'income', amount: 2250000, categoryId: 'cat-freelance', walletId: 'wal-bca', date: '2026-11-28', note: 'Proyek desain', createdAt: '2026-11-28T10:00:00Z' },
      { id: 'tx-3', type: 'expense', amount: 2500000, categoryId: 'cat-hunian', walletId: 'wal-bca', date: '2026-11-05', note: 'Sewa rumah', createdAt: '2026-11-05T09:00:00Z' },
      { id: 'tx-4', type: 'expense', amount: 1385000, categoryId: 'cat-makan', walletId: 'wal-gopay', date: '2026-11-12', note: 'Makan harian', createdAt: '2026-11-12T12:00:00Z' },
      { id: 'tx-5', type: 'expense', amount: 522000, categoryId: 'cat-transport', walletId: 'wal-gopay', date: '2026-11-10', note: 'Transport', createdAt: '2026-11-10T15:00:00Z' },
      { id: 'tx-6', type: 'expense', amount: 185000, categoryId: 'cat-hiburan', walletId: 'wal-gopay', date: '2026-11-22', note: 'Bioskop', createdAt: '2026-11-22T19:00:00Z' },
      { id: 'tx-7', type: 'transfer', amount: 2000000, categoryId: 'transfer', walletId: 'wal-bca', toWalletId: 'wal-gopay', date: '2026-11-25', note: 'Top up', createdAt: '2026-11-25T10:00:00Z' },
    ],
    budgets: [],
    goals: [],
    debts: [],
    bills: [],
  };
}

test('createEmptyState starts completely clean without sample records', () => {
  const empty = createEmptyState();
  assert.equal(empty.wallets.length, 0);
  assert.equal(empty.transactions.length, 0);
  assert.equal(empty.budgets.length, 0);
  assert.equal(empty.goals.length, 0);
  assert.equal(empty.debts.length, 0);
  assert.equal(empty.bills.length, 0);
  assert.ok(empty.categories.length > 0);
  assert.equal(computeTotalBalance(empty.wallets), 0);
});

test('formatRupiah formats Indonesian currency accurately with hidden mode', () => {
  assert.equal(formatRupiah(1250000), 'Rp 1.250.000');
  assert.equal(formatRupiah(-50000), '-Rp 50.000');
  assert.equal(formatRupiah(0), 'Rp 0');
  assert.equal(formatRupiah(900000, true), 'Rp •••••••');
  assert.equal(formatCompactRupiah(1500000), 'Rp 1,5jt');
  assert.equal(formatCompactRupiah(250000), 'Rp 250rb');
});

test('computeMonthlySummary excludes transfers and calculates net and savingsRate', () => {
  const fixture = createFixture();
  const summary = computeMonthlySummary(fixture.transactions, '2026-11');
  assert.equal(summary.income, 13750000);
  assert.equal(summary.expense, 4592000);
  assert.equal(summary.net, 9158000);
  assert.equal(summary.savingsRate, 67);
});

test('computeMonthlyComparison compares expense and income vs previous month and excludes transfers', () => {
  const txs = [
    { id: 'oct-in', type: 'income' as const, amount: 10000000, categoryId: 'cat-gaji', walletId: 'w1', date: '2026-10-01', note: 'Gaji Okt', createdAt: '2026-10-01T08:00:00Z' },
    { id: 'oct-out', type: 'expense' as const, amount: 4000000, categoryId: 'cat-makan', walletId: 'w1', date: '2026-10-10', note: 'Belanja Okt', createdAt: '2026-10-10T08:00:00Z' },
    { id: 'oct-tr', type: 'transfer' as const, amount: 9000000, categoryId: 'transfer', walletId: 'w1', toWalletId: 'w2', date: '2026-10-15', note: 'Pindah', createdAt: '2026-10-15T08:00:00Z' },
    { id: 'nov-in', type: 'income' as const, amount: 12000000, categoryId: 'cat-gaji', walletId: 'w1', date: '2026-11-01', note: 'Gaji Nov', createdAt: '2026-11-01T08:00:00Z' },
    { id: 'nov-out', type: 'expense' as const, amount: 3000000, categoryId: 'cat-makan', walletId: 'w1', date: '2026-11-10', note: 'Belanja Nov', createdAt: '2026-11-10T08:00:00Z' },
    { id: 'dec-out', type: 'expense' as const, amount: 4500000, categoryId: 'cat-makan', walletId: 'w1', date: '2026-12-10', note: 'Belanja Des', createdAt: '2026-12-10T08:00:00Z' },
  ];

  const novVsOct = computeMonthlyComparison(txs, '2026-11');
  assert.equal(novVsOct.prevMonthKey, '2026-10');
  assert.equal(novVsOct.prevMonthShortLabel, 'Okt');
  assert.equal(novVsOct.prevExpense, 4000000);
  assert.equal(novVsOct.prevIncome, 10000000);
  assert.equal(novVsOct.expenseChangePct, -25);
  assert.equal(novVsOct.incomeChangePct, 20);

  const decVsNov = computeMonthlyComparison(txs, '2026-12');
  assert.equal(decVsNov.expenseChangePct, 50);
  assert.equal(decVsNov.incomeChangePct, -100);

  // Previous month has zero activity -> null pct
  const octVsSep = computeMonthlyComparison(txs, '2026-10');
  assert.equal(octVsSep.prevMonthShortLabel, 'Sep');
  assert.equal(octVsSep.expenseChangePct, null);
  assert.equal(octVsSep.incomeChangePct, null);
});

test('wallet balance updates atomically on income, expense, transfer, and revert', () => {
  const fixture = createFixture();
  const initialTotal = computeTotalBalance(fixture.wallets);

  const afterExpense = applyTransactionToWallets(fixture.wallets, {
    type: 'expense',
    amount: 150000,
    walletId: 'wal-bca',
  });
  assert.equal(computeTotalBalance(afterExpense), initialTotal - 150000);

  const afterTransfer = applyTransactionToWallets(afterExpense, {
    type: 'transfer',
    amount: 500000,
    walletId: 'wal-bca',
    toWalletId: 'wal-gopay',
  });
  assert.equal(computeTotalBalance(afterTransfer), initialTotal - 150000);
  const gopayAfter = afterTransfer.find((w) => w.id === 'wal-gopay')?.balance;
  const gopayBefore = fixture.wallets.find((w) => w.id === 'wal-gopay')?.balance ?? 0;
  assert.equal(gopayAfter, gopayBefore + 500000);

  const afterRevert = applyTransactionToWallets(
    afterTransfer,
    {
      type: 'transfer',
      amount: 500000,
      walletId: 'wal-bca',
      toWalletId: 'wal-gopay',
    },
    -1
  );
  assert.equal(afterRevert.find((w) => w.id === 'wal-gopay')?.balance, gopayBefore);
});

test('computeBudgetStatuses accurately flags safe, warning, and exceeded budgets', () => {
  const fixture = createFixture();
  const statuses = computeBudgetStatuses(
    [
      { id: 'b1', categoryId: 'cat-makan', monthKey: '2026-11', limit: 2000000 },
      { id: 'b2', categoryId: 'cat-transport', monthKey: '2026-11', limit: 600000 },
      { id: 'b3', categoryId: 'cat-hiburan', monthKey: '2026-11', limit: 150000 },
    ],
    fixture.transactions,
    fixture.categories,
    '2026-11'
  );

  const byCat = Object.fromEntries(statuses.map((s) => [s.budget.categoryId, s]));
  assert.equal(byCat['cat-makan'].status, 'safe');
  assert.equal(byCat['cat-transport'].status, 'warning');
  assert.equal(byCat['cat-hiburan'].status, 'exceeded');
});

test('filterTransactions, shiftMonthKey, category breakdown, and CSV export work cleanly', () => {
  const fixture = createFixture();
  assert.equal(shiftMonthKey('2026-11', 2), '2027-01');
  assert.equal(shiftMonthKey('2026-01', -1), '2025-12');

  const gajiOnly = filterTransactions(fixture.transactions, { search: 'gaji', type: 'income' });
  assert.ok(gajiOnly.length >= 1);
  assert.ok(gajiOnly.every((t) => t.type === 'income' && t.note.toLowerCase().includes('gaji')));

  const breakdown = computeCategoryBreakdown(fixture.transactions, fixture.categories, '2026-11', 'expense');
  assert.ok(breakdown.length > 0);
  assert.equal(breakdown[0].categoryId, 'cat-hunian');

  const csv = transactionsToCsv(gajiOnly.slice(0, 1), fixture.wallets, fixture.categories);
  assert.ok(csv.startsWith('Tanggal,Jam,Tipe,Kategori,Dompet,Dompet Tujuan,Nominal,Catatan'));
});

test('computeComprehensiveReportStats aggregates monthly, all-time, goal, bill, and debt metrics', () => {
  const fixture = createFixture();
  fixture.goals = [
    { id: 'g1', name: 'Dana Darurat', targetAmount: 10000000, currentAmount: 4000000, deadline: '2026-12-31', color: '#059669', icon: 'piggy-bank' },
  ];
  fixture.bills = [
    { id: 'bl1', name: 'Listrik', amount: 350000, categoryId: 'cat-tagihan', walletId: 'wal-bca', dueDay: 20 },
    { id: 'bl2', name: 'Internet', amount: 400000, categoryId: 'cat-tagihan', walletId: 'wal-bca', dueDay: 10, lastPaidMonth: '2026-11' },
  ];
  fixture.debts = [
    {
      id: 'd1',
      personName: 'Budi',
      kind: 'debt',
      amount: 500000,
      paidAmount: 200000,
      payments: [
        { id: 'dp-1', debtId: 'd1', amount: 150000, date: '2026-11-10', note: 'Cicilan 1' },
        { id: 'dp-2', debtId: 'd1', amount: 50000, date: '2026-11-20', note: 'Cicilan 2' },
      ],
      dueDate: '2026-12-01',
      note: '',
      isPaid: false,
    },
    { id: 'd2', personName: 'Andi', kind: 'receivable', amount: 750000, dueDate: '2026-12-05', note: '', isPaid: false },
    { id: 'd3', personName: 'Cici', kind: 'debt', amount: 200000, dueDate: '2026-11-01', note: '', isPaid: true },
  ];

  const stats = computeComprehensiveReportStats(fixture, '2026-11');
  assert.equal(stats.totalBalance, 16275000);
  assert.equal(stats.txCountMonth, 7);
  assert.equal(stats.transferCountMonth, 1);
  assert.equal(stats.transferTotalMonth, 2000000);
  assert.equal(stats.largestIncomeTx?.amount, 11500000);
  assert.equal(stats.largestExpenseTx?.amount, 2500000);
  assert.equal(stats.allTimeIncome, 13750000);
  assert.equal(stats.allTimeExpense, 4592000);
  assert.equal(stats.goalOverallPct, 40);
  assert.equal(stats.unpaidBillsMonthCount, 1);
  assert.equal(stats.unpaidBillsMonthAmount, 350000);
  assert.equal(stats.activeDebtAmount, 300000);
  assert.equal(stats.activeReceivableAmount, 750000);
});

test('maskAccountNumber and getDebtPaymentSummary calculate masking and installment timelines accurately', () => {
  assert.equal(maskAccountNumber('1234567890'), '•••• 7890');
  assert.equal(maskAccountNumber('BCA 0812 9988'), '•••• 9988');
  assert.equal(maskAccountNumber('1234'), '••••');
  assert.equal(maskAccountNumber('   '), '');

  const debtSummary = getDebtPaymentSummary({
    id: 'debt-1',
    personName: 'Rudi',
    kind: 'debt',
    amount: 1000000,
    dueDate: '2026-12-30',
    note: '',
    isPaid: false,
    payments: [
      { id: 'p2', debtId: 'debt-1', amount: 250000, date: '2026-12-10', note: 'Tahap 2' },
      { id: 'p1', debtId: 'debt-1', amount: 300000, date: '2026-12-03', note: 'Tahap 1' },
    ],
  });

  assert.equal(debtSummary.totalAmount, 1000000);
  assert.equal(debtSummary.paidAmount, 550000);
  assert.equal(debtSummary.remainingAmount, 450000);
  assert.equal(debtSummary.progressPct, 55);
  assert.equal(debtSummary.timeline.length, 2);
  assert.equal(debtSummary.timeline[0].date, '2026-12-03');
  assert.equal(debtSummary.timeline[0].remainingAfter, 700000);
  assert.equal(debtSummary.timeline[1].date, '2026-12-10');
  assert.equal(debtSummary.timeline[1].remainingAfter, 450000);
});

test('time helpers validate, format, and sort transactions & installments by date and time', () => {
  assert.equal(sanitizeTimeHHMM('08:45'), '08:45');
  assert.equal(sanitizeTimeHHMM('23:59'), '23:59');
  assert.equal(sanitizeTimeHHMM('25:10'), undefined);
  assert.equal(resolveDisplayTime('09:15', '2026-12-03T01:00:00Z'), '09:15');
  assert.equal(formatDateTimeLabel('2026-12-03', '20:16'), '3 Des 2026 · 20:16');

  const sortedTx = filterTransactions(
    [
      { id: 't1', type: 'expense', amount: 10000, categoryId: 'cat-makan', walletId: 'w1', date: '2026-12-03', time: '08:30', note: 'Sarapan', createdAt: '2026-12-03T01:30:00Z' },
      { id: 't2', type: 'expense', amount: 25000, categoryId: 'cat-makan', walletId: 'w1', date: '2026-12-03', time: '19:45', note: 'Makan malam', createdAt: '2026-12-03T12:45:00Z' },
    ],
    {}
  );
  assert.equal(sortedTx[0].id, 't2');
  assert.equal(sortedTx[1].id, 't1');

  const debtTimed = getDebtPaymentSummary({
    id: 'd-time',
    personName: 'Siti',
    kind: 'debt',
    amount: 500000,
    dueDate: '2026-12-20',
    note: '',
    isPaid: false,
    payments: [
      { id: 'p-late', debtId: 'd-time', amount: 100000, date: '2026-12-03', time: '18:00', note: 'Sore' },
      { id: 'p-early', debtId: 'd-time', amount: 150000, date: '2026-12-03', time: '09:15', note: 'Pagi' },
    ],
  });
  assert.equal(debtTimed.timeline[0].id, 'p-early');
  assert.equal(debtTimed.timeline[0].remainingAfter, 350000);
  assert.equal(debtTimed.timeline[1].id, 'p-late');
  assert.equal(debtTimed.timeline[1].remainingAfter, 250000);
});

test('filterTransactions supports custom date range and sorting modes', () => {
  const fixture = createFixture();
  const rangeFiltered = filterTransactions(fixture.transactions, {
    startDate: '2026-11-10',
    endDate: '2026-11-25',
  });
  assert.ok(rangeFiltered.every((tx) => tx.date >= '2026-11-10' && tx.date <= '2026-11-25'));
  assert.equal(rangeFiltered.length, 5);

  const oldestFirst = filterTransactions(rangeFiltered, { sortBy: 'oldest' });
  assert.equal(oldestFirst[0].id, 'tx-5');
  assert.equal(oldestFirst[oldestFirst.length - 1].id, 'tx-7');

  const highestFirst = filterTransactions(fixture.transactions, { sortBy: 'highest' });
  assert.equal(highestFirst[0].id, 'tx-1');
  assert.equal(highestFirst[highestFirst.length - 1].id, 'tx-6');

  const lowestFirst = filterTransactions(fixture.transactions, { sortBy: 'lowest' });
  assert.equal(lowestFirst[0].id, 'tx-6');
  assert.equal(lowestFirst[lowestFirst.length - 1].id, 'tx-1');
});

test('formatThousandDigits and parseThousandDigits handle dot grouping, leading zeros, empty, and negative values', () => {
  assert.equal(formatThousandDigits('1500000'), '1.500.000');
  assert.equal(formatThousandDigits('00042000'), '42.000');
  assert.equal(formatThousandDigits(''), '');
  assert.equal(formatThousandDigits('abc'), '');
  assert.equal(formatThousandDigits('-250000', true), '-250.000');
  assert.equal(formatThousandDigits('-250000', false), '250.000');
  assert.equal(formatThousandDigits('-', true), '-');

  assert.equal(parseThousandDigits('1.500.000'), 1500000);
  assert.equal(parseThousandDigits('0'), 0);
  assert.equal(parseThousandDigits(''), 0);
  assert.equal(parseThousandDigits('-250.000', true), -250000);
  assert.equal(parseThousandDigits('-250.000', false), 250000);
});

test('getDebtDueStatus and getBillDueStatus classify overdue, today, soon, upcoming, paid, and clamp short months', () => {
  assert.equal(getDebtDueStatus({ dueDate: '2026-12-01', isPaid: true }, '2026-12-05').status, 'paid');
  assert.deepEqual(
    getDebtDueStatus({ dueDate: '2026-12-02', isPaid: false }, '2026-12-05'),
    { status: 'overdue', daysDiff: -3, label: 'Terlewat 3 hari' }
  );
  assert.deepEqual(
    getDebtDueStatus({ dueDate: '2026-12-05', isPaid: false }, '2026-12-05'),
    { status: 'today', daysDiff: 0, label: 'Jatuh tempo hari ini' }
  );
  assert.deepEqual(
    getDebtDueStatus({ dueDate: '2026-12-08', isPaid: false }, '2026-12-05'),
    { status: 'soon', daysDiff: 3, label: 'H-3 jatuh tempo' }
  );
  assert.deepEqual(
    getDebtDueStatus({ dueDate: '2026-12-12', isPaid: false }, '2026-12-05'),
    { status: 'upcoming', daysDiff: 7, label: '7 hari lagi' }
  );
  assert.deepEqual(
    getDebtDueStatus({ dueDate: undefined, isPaid: false }, '2026-12-05'),
    { status: 'none', daysDiff: 0, label: 'Tanpa jatuh tempo' }
  );

  // February 2026 has 28 days, so dueDay: 31 clamps to 2026-02-28
  assert.deepEqual(
    getBillDueStatus({ dueDay: 31 }, '2026-02', '2026-02-26'),
    { status: 'soon', daysDiff: 2, label: 'H-2 jatuh tempo' }
  );
  assert.equal(
    getBillDueStatus({ dueDay: 31, lastPaidMonth: '2026-02' }, '2026-02', '2026-02-26').status,
    'paid'
  );
  assert.equal(
    getBillDueStatus({ dueDay: 10 }, '2026-02', '2026-02-10').status,
    'today'
  );
  assert.equal(
    getBillDueStatus({ dueDay: 5 }, '2026-02', '2026-02-10').status,
    'overdue'
  );
});

test('findLinkedDebtPaymentTransaction resolves exact transactionId and legacy fallback matches', () => {
  const fixture = createFixture();
  fixture.transactions.push(
    {
      id: 'tx-debt-exact',
      type: 'expense',
      amount: 250000,
      categoryId: 'cat-tagihan',
      walletId: 'wal-bca',
      date: '2026-12-03',
      time: '14:00',
      note: 'Cicilan utang ke Budi — Tahap 1',
      createdAt: '2026-12-03T07:00:00Z',
    },
    {
      id: 'tx-debt-legacy-morning',
      type: 'expense',
      amount: 100000,
      categoryId: 'cat-tagihan',
      walletId: 'wal-gopay',
      date: '2026-12-04',
      time: '09:00',
      note: 'Cicilan utang ke Budi',
      createdAt: '2026-12-04T02:00:00Z',
    },
    {
      id: 'tx-debt-legacy-evening',
      type: 'expense',
      amount: 100000,
      categoryId: 'cat-tagihan',
      walletId: 'wal-gopay',
      date: '2026-12-04',
      time: '20:15',
      note: 'Cicilan utang ke Budi',
      createdAt: '2026-12-04T13:15:00Z',
    },
    {
      id: 'tx-recv-legacy',
      type: 'income',
      amount: 300000,
      categoryId: 'cat-lain-masuk',
      walletId: 'wal-bca',
      date: '2026-12-04',
      time: '11:00',
      note: 'Terima cicilan piutang dari Andi — Lunas',
      createdAt: '2026-12-04T04:00:00Z',
    }
  );

  const exactMatch = findLinkedDebtPaymentTransaction(
    fixture.transactions,
    { personName: 'Budi', kind: 'debt' },
    { transactionId: 'tx-debt-exact', walletId: 'wal-bca', amount: 250000, date: '2026-12-03' }
  );
  assert.equal(exactMatch?.id, 'tx-debt-exact');

  const legacyTimedMatch = findLinkedDebtPaymentTransaction(
    fixture.transactions,
    { personName: 'Budi', kind: 'debt' },
    { walletId: 'wal-gopay', amount: 100000, date: '2026-12-04', time: '20:15' }
  );
  assert.equal(legacyTimedMatch?.id, 'tx-debt-legacy-evening');

  const receivableMatch = findLinkedDebtPaymentTransaction(
    fixture.transactions,
    { personName: 'Andi', kind: 'receivable' },
    { walletId: 'wal-bca', amount: 300000, date: '2026-12-04' }
  );
  assert.equal(receivableMatch?.id, 'tx-recv-legacy');

  const missingMatch = findLinkedDebtPaymentTransaction(
    fixture.transactions,
    { personName: 'Budi', kind: 'debt' },
    { amount: 100000, date: '2026-12-04' }
  );
  assert.equal(missingMatch, undefined);
});

test('buildDebtInitialTransaction and findLinkedDebtInitialTransaction sync wallets for debts and receivables', () => {
  const fixture = createFixture();
  const initialBca = fixture.wallets.find((w) => w.id === 'wal-bca')?.balance ?? 0;

  // Debt (pinjam uang -> masuk saldo dompet sebagai pemasukan)
  const debtTx = buildDebtInitialTransaction(
    {
      personName: 'Rina',
      kind: 'debt',
      amount: 500000,
      walletId: 'wal-bca',
      note: 'Modal usaha',
    },
    { id: 'tx-debt-init', date: '2026-12-15', time: '10:00' }
  );
  assert.equal(debtTx.type, 'income');
  assert.equal(debtTx.categoryId, 'cat-lainnya-in');
  assert.equal(debtTx.walletId, 'wal-bca');
  assert.match(debtTx.note, /^Terima pinjaman \(Utang\) dari Rina: Modal usaha$/);

  const afterDebt = applyTransactionToWallets(fixture.wallets, debtTx, 1);
  assert.equal(afterDebt.find((w) => w.id === 'wal-bca')?.balance, initialBca + 500000);

  // Receivable (pinjamkan uang -> kurangi saldo dompet sebagai pengeluaran)
  const recTx = buildDebtInitialTransaction(
    {
      personName: 'Doni',
      kind: 'receivable',
      amount: 300000,
      walletId: 'wal-bca',
      note: '',
    },
    { id: 'tx-rec-init', date: '2026-12-16', time: '11:30' }
  );
  assert.equal(recTx.type, 'expense');
  assert.equal(recTx.categoryId, 'cat-lainnya-out');
  assert.equal(recTx.note, 'Pinjamkan dana (Piutang) ke Doni');

  const afterRec = applyTransactionToWallets(afterDebt, recTx, 1);
  assert.equal(afterRec.find((w) => w.id === 'wal-bca')?.balance, initialBca + 200000);

  const txs = [debtTx, recTx, ...fixture.transactions];
  assert.equal(
    findLinkedDebtInitialTransaction(txs, {
      transactionId: 'tx-debt-init',
      walletId: 'wal-bca',
      personName: 'Rina',
      kind: 'debt',
      amount: 500000,
    })?.id,
    'tx-debt-init'
  );
  assert.equal(
    findLinkedDebtInitialTransaction(txs, {
      walletId: 'wal-bca',
      personName: 'Doni',
      kind: 'receivable',
      amount: 300000,
    })?.id,
    'tx-rec-init'
  );
});

test('ICON_LIBRARY has unique keys and suggests bank/ewallet/service logos cleanly', async () => {
  const { ICON_LIBRARY, getIconLabel, suggestIconForCategoryName, suggestIconForWalletName } = await import(
    '../components/CategoryIcon'
  );
  const {
    formatBadgeIconKey,
    getBadgeIconText,
    isBadgeIconKey,
    isCustomLogoDataUrl,
    MAX_CUSTOM_LOGO_DATA_URL_LENGTH,
  } = await import('./customLogo');

  const keys = ICON_LIBRARY.map((item) => item.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(keys.length >= 170, `Expected >= 170 icons/logos, got ${keys.length}`);
  assert.ok(keys.includes('logo-bca'));
  assert.ok(keys.includes('logo-gopay'));
  assert.ok(keys.includes('logo-shopee'));
  assert.ok(keys.includes('logo-cimb'));
  assert.ok(keys.includes('logo-seabank'));
  assert.ok(keys.includes('logo-telkomsel'));
  assert.ok(keys.includes('logo-alfamart'));
  assert.ok(keys.includes('logo-bibit'));

  assert.equal(suggestIconForWalletName('Rekening BCA Utama', 'bank'), 'logo-bca');
  assert.equal(suggestIconForWalletName('Saldo GoPay', 'ewallet'), 'logo-gopay');
  assert.equal(suggestIconForWalletName('Tabungan CIMB Niaga', 'bank'), 'logo-cimb');
  assert.equal(suggestIconForWalletName('Dompet Tunai', 'cash'), 'banknote');
  assert.equal(suggestIconForCategoryName('Belanja Shopee', 'expense'), 'logo-shopee');
  assert.equal(suggestIconForCategoryName('Tagihan PLN', 'expense'), 'logo-pln');
  assert.equal(suggestIconForCategoryName('Paket Telkomsel', 'expense'), 'logo-telkomsel');
  assert.equal(suggestIconForCategoryName('Belanja Alfamart', 'expense'), 'logo-alfamart');
  assert.equal(suggestIconForCategoryName('Investasi Bibit', 'income'), 'logo-bibit');
  assert.equal(suggestIconForCategoryName('Kopi Pagi', 'expense'), 'coffee');

  // Custom monogram badge helpers
  const badge = formatBadgeIconKey('  My  Shop  ');
  assert.equal(badge, 'badge:My Sho');
  assert.equal(isBadgeIconKey(badge), true);
  assert.equal(getBadgeIconText(badge!), 'My Sho');
  assert.equal(formatBadgeIconKey('   '), null);
  assert.equal(isBadgeIconKey('badge:'), false);
  assert.equal(getIconLabel('badge:KB'), 'Monogram "KB"');

  // Custom image logo data URL validation
  const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  assert.equal(isCustomLogoDataUrl(validPng), true);
  assert.equal(getIconLabel(validPng), 'Logo Kustom (Gambar)');
  assert.equal(isCustomLogoDataUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), false);
  assert.equal(isCustomLogoDataUrl('javascript:alert(1)'), false);
  assert.equal(
    isCustomLogoDataUrl('data:image/png;base64,' + 'A'.repeat(MAX_CUSTOM_LOGO_DATA_URL_LENGTH)),
    false
  );
});

test('buildReceiptHistoryNote and normalizeParsedReceipt embed detected items within 200 chars', async () => {
  const { buildReceiptHistoryNote, normalizeParsedReceipt } = await import(
    '../../shared/receiptScanner'
  );

  assert.equal(
    buildReceiptHistoryNote('Indomaret', ['Roti Tawar', 'Susu UHT', 'Air Mineral']),
    'Indomaret — Roti Tawar, Susu UHT, Air Mineral'
  );

  const longItems = Array.from({ length: 12 }, (_, idx) => `Barang Belanja Nomor ${idx + 1} Spesial`);
  const truncated = buildReceiptHistoryNote('Supermarket Besar', longItems);
  assert.ok(truncated.length <= 200);
  assert.ok(truncated.endsWith('…'));

  const parsed = normalizeParsedReceipt(
    JSON.stringify({
      isReceipt: true,
      reason: '',
      merchantName: 'Alfamart',
      transactionType: 'expense',
      totalAmount: 38500,
      date: '2026-12-18',
      time: '14:20',
      suggestedCategoryId: 'cat-belanja',
      items: ['Kopi Kaleng', 'Roti Coklat'],
      note: 'Belanja harian',
      confidence: 'high',
    }),
    [{ id: 'cat-belanja', name: 'Belanja', type: 'expense' }]
  );

  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.note, 'Alfamart — Kopi Kaleng, Roti Coklat');
    assert.deepEqual(parsed.data.items, ['Kopi Kaleng', 'Roti Coklat']);
  }
});

test('transaction template helpers add, load, remove, and isolate templates per user', async () => {
  const {
    addTransactionTemplate,
    loadTransactionTemplates,
    removeTransactionTemplate,
  } = await import('./templates');

  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  assert.deepEqual(loadTransactionTemplates('u1', mockStorage), []);

  const afterAdd1 = addTransactionTemplate(
    'u1',
    {
      label: 'Kopi Pagi',
      type: 'expense',
      amount: 22000,
      categoryId: 'cat-makan',
      walletId: 'wal-gopay',
      note: 'Kopi susu gula aren',
    },
    mockStorage
  );
  assert.equal(afterAdd1.length, 1);
  assert.equal(afterAdd1[0].label, 'Kopi Pagi');
  assert.equal(afterAdd1[0].amount, 22000);

  const afterAdd2 = addTransactionTemplate(
    'u1',
    {
      label: 'Bensin Motor',
      type: 'expense',
      amount: 35000,
      categoryId: 'cat-transport',
      note: 'Pertamax',
    },
    mockStorage
  );
  assert.equal(afterAdd2.length, 2);
  assert.equal(afterAdd2[0].label, 'Bensin Motor');

  // User isolation
  assert.deepEqual(loadTransactionTemplates('u2', mockStorage), []);

  // Remove first added template
  const afterRemove = removeTransactionTemplate('u1', afterAdd1[0].id, mockStorage);
  assert.equal(afterRemove.length, 1);
  assert.equal(afterRemove[0].label, 'Bensin Motor');
});

test('pinLock sets, verifies, rejects wrong PIN, validates recovery code and security keyword, and clears per-user PIN safely', async () => {
  const {
    setAppPin,
    verifyAppPin,
    hasAppPin,
    hasPinRecoveryCode,
    hasPinSecurityKeyword,
    getPinSecurityQuestion,
    verifyPinRecoveryCode,
    verifyPinSecurityKeyword,
    clearAppPin,
    getAppPinDigits,
  } = await import('./pinLock');
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  const expenseDefaults = DEFAULT_CATEGORIES.filter((c) => c.type === 'expense');
  assert.ok(expenseDefaults.length >= 30);

  assert.equal(hasAppPin('u1', mockStorage), false);
  const { recoveryCode } = await setAppPin(
    'u1',
    '2580',
    {
      securityQuestion: 'Nama kucing pertama',
      securityAnswer: '  Mochi Putih ',
    },
    mockStorage
  );
  assert.equal(recoveryCode.length, 6);
  assert.equal(hasAppPin('u1', mockStorage), true);
  assert.equal(hasPinRecoveryCode('u1', mockStorage), true);
  assert.equal(hasPinSecurityKeyword('u1', mockStorage), true);
  assert.equal(getPinSecurityQuestion('u1', mockStorage), 'Nama kucing pertama');
  assert.equal(getAppPinDigits('u1', mockStorage), 4);
  assert.equal(await verifyAppPin('u1', '2580', mockStorage), true);
  assert.equal(await verifyAppPin('u1', '1111', mockStorage), false);
  assert.equal(await verifyPinRecoveryCode('u1', recoveryCode.toLowerCase(), mockStorage), true);
  assert.equal(await verifyPinRecoveryCode('u1', 'ZZZZZZ', mockStorage), false);
  assert.equal(await verifyPinSecurityKeyword('u1', 'mochi   putih', mockStorage), true);
  assert.equal(await verifyPinSecurityKeyword('u1', 'kucing lain', mockStorage), false);
  assert.equal(hasAppPin('u2', mockStorage), false);

  clearAppPin('u1', mockStorage, mockStorage);
  assert.equal(hasAppPin('u1', mockStorage), false);
});

test('recurringTx evaluates monthly/weekly due status and marks recorded period cleanly', async () => {
  const {
    addRecurringRule,
    getDueRecurringRules,
    getPeriodKeyForRule,
    updateRecurringRule,
  } = await import('./recurringTx');
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  const rules = addRecurringRule(
    'u1',
    {
      title: 'Gaji Bulanan',
      type: 'income',
      amount: 7500000,
      categoryId: 'cat-gaji',
      walletId: 'wal-bca',
      frequency: 'monthly',
      dayOfMonth: 25,
      weekday: 1,
      note: 'Gaji kantor',
      active: true,
    },
    mockStorage
  );

  assert.equal(getDueRecurringRules(rules, '2026-12-20').length, 0);
  assert.equal(getDueRecurringRules(rules, '2026-12-25').length, 1);

  const periodKey = getPeriodKeyForRule(rules[0], '2026-12-25');
  const updated = updateRecurringRule(
    'u1',
    rules[0].id,
    { lastRecordedPeriod: periodKey },
    mockStorage
  );
  assert.equal(getDueRecurringRules(updated, '2026-12-26').length, 0);
  assert.equal(getDueRecurringRules(updated, '2027-01-25').length, 1);
});

test('csvImport parses semicolon/comma CSVs, detects columns, and converts debit/credit rows', async () => {
  const { parseCsvText, autoDetectCsvMapping, buildImportedTransactionsFromCsv } = await import(
    './csvImport'
  );
  const raw = [
    'Tanggal;Keterangan;Debit;Kredit;Kategori',
    '19/12/2026;Makan Siang;Rp 45.000;;Makanan',
    '20/12/2026;Bonus Proyek;;1.500.000;Bonus',
  ].join('\n');

  const table = parseCsvText(raw);
  assert.equal(table.delimiter, ';');
  assert.equal(table.rows.length, 2);

  const mapping = autoDetectCsvMapping(table.headers);
  const preview = buildImportedTransactionsFromCsv(table.rows, mapping, {
    wallets: [{ id: 'w1', name: 'BCA', type: 'bank', balance: 0, icon: 'logo-bca', color: '#0284C7' }],
    categories: [
      { id: 'c1', name: 'Makanan & Minuman', type: 'expense', icon: 'utensils', color: '#EA580C' },
      { id: 'c2', name: 'Bonus & THR', type: 'income', icon: 'award', color: '#10B981' },
    ],
    defaultWalletId: 'w1',
    defaultExpenseCategoryId: 'c1',
    defaultIncomeCategoryId: 'c2',
  });

  assert.equal(preview.length, 2);
  assert.equal(preview[0].valid, true);
  assert.equal(preview[0].transaction?.date, '2026-12-19');
  assert.equal(preview[0].transaction?.type, 'expense');
  assert.equal(preview[0].transaction?.amount, 45000);
  assert.equal(preview[1].valid, true);
  assert.equal(preview[1].transaction?.type, 'income');
  assert.equal(preview[1].transaction?.amount, 1500000);
});

test('computeCategoryComparison compares current vs previous month expenses accurately', async () => {
  const { computeCategoryComparison } = await import('./finance');
  const txs = [
    {
      id: 't1',
      type: 'expense' as const,
      amount: 100000,
      categoryId: 'c1',
      walletId: 'w1',
      date: '2026-11-10',
      note: 'Makan Nov',
      createdAt: '2026-11-10T10:00:00Z',
    },
    {
      id: 't2',
      type: 'expense' as const,
      amount: 150000,
      categoryId: 'c1',
      walletId: 'w1',
      date: '2026-12-10',
      note: 'Makan Des',
      createdAt: '2026-12-10T10:00:00Z',
    },
  ];
  const cats = [{ id: 'c1', name: 'Makan', type: 'expense' as const, icon: 'utensils' as const, color: '#EA580C' }];
  const cmp = computeCategoryComparison(txs, cats, '2026-12', 'expense');
  assert.equal(cmp.length, 1);
  assert.equal(cmp[0].diffAmount, 50000);
  assert.equal(cmp[0].diffPercent, 50);
});

test('reminders tracks backup history, snooze dismissal, and due-date notification preference', async () => {
  const {
    recordBackupCompleted,
    getLastBackupAt,
    dismissBackupReminder,
    shouldShowBackupReminder,
    getDueNotificationEnabled,
    setDueNotificationEnabled,
  } = await import('./reminders');

  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  const t0 = 1_760_000_000_000;
  const DAY = 24 * 60 * 60 * 1000;

  // Fewer than 3 transactions -> do not show reminder
  assert.equal(shouldShowBackupReminder('u1', 2, true, t0, mockStorage), false);
  // >= 3 transactions and no backup yet -> show reminder
  assert.equal(shouldShowBackupReminder('u1', 5, true, t0, mockStorage), true);

  // Dismiss snoozes for 7 days
  dismissBackupReminder('u1', t0, mockStorage);
  assert.equal(shouldShowBackupReminder('u1', 5, true, t0 + 2 * DAY, mockStorage), false);
  assert.equal(shouldShowBackupReminder('u1', 5, true, t0 + 8 * DAY, mockStorage), true);

  // Record backup completion clears need until threshold (7d guest / 30d signed-in)
  recordBackupCompleted('u1', t0 + 8 * DAY, mockStorage);
  assert.equal(getLastBackupAt('u1', mockStorage), t0 + 8 * DAY);
  assert.equal(shouldShowBackupReminder('u1', 5, true, t0 + 12 * DAY, mockStorage), false);
  assert.equal(shouldShowBackupReminder('u1', 5, true, t0 + 16 * DAY, mockStorage), true);
  assert.equal(shouldShowBackupReminder('u1', 5, false, t0 + 16 * DAY, mockStorage), false);
  assert.equal(shouldShowBackupReminder('u1', 5, false, t0 + 39 * DAY, mockStorage), true);

  // Due notification toggle
  assert.equal(getDueNotificationEnabled('u1', mockStorage), false);
  setDueNotificationEnabled('u1', true, mockStorage);
  assert.equal(getDueNotificationEnabled('u1', mockStorage), true);
  setDueNotificationEnabled('u1', false, mockStorage);
  assert.equal(getDueNotificationEnabled('u1', mockStorage), false);
});

test('proFeatures computes hidden wallets, rollover budgets, Net Worth, health metrics, event tags, and even splits', async () => {
  const {
    loadHiddenWalletIds,
    toggleHiddenWalletId,
    loadRolloverCategoryIds,
    toggleRolloverCategoryId,
    computeBudgetStatusesWithRollover,
    computeNetWorthSnapshot,
    computeNetWorthTrend,
    computeFinancialHealthMetrics,
    extractEventTagsFromNote,
    appendEventTagToNote,
    listAllEventTags,
    computeEventTagSummaries,
    computeEvenSplitAmounts,
  } = await import('./proFeatures');

  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  assert.deepEqual(loadHiddenWalletIds('u1', mockStorage), []);
  toggleHiddenWalletId('u1', 'wal-darurat', true, mockStorage);
  assert.deepEqual(loadHiddenWalletIds('u1', mockStorage), ['wal-darurat']);
  assert.deepEqual(loadHiddenWalletIds('u2', mockStorage), []);

  toggleRolloverCategoryId('u1', 'cat-makan', true, mockStorage);
  assert.deepEqual(loadRolloverCategoryIds('u1', mockStorage), ['cat-makan']);

  const fixture = createFixture();
  fixture.wallets.push({
    id: 'wal-darurat',
    name: 'Dana Darurat',
    type: 'savings',
    balance: 10000000,
    icon: 'piggy-bank',
    color: '#7C3AED',
  });
  fixture.bills = [
    { id: 'bl1', name: 'Internet', amount: 300000, categoryId: 'cat-tagihan', walletId: 'wal-bca', dueDay: 20 },
    { id: 'bl2', name: 'Air', amount: 150000, categoryId: 'cat-tagihan', walletId: 'wal-bca', dueDay: 5, lastPaidMonth: '2026-12' },
  ];
  fixture.debts = [
    { id: 'd1', personName: 'Budi', kind: 'debt', amount: 1000000, dueDate: '2026-12-28', note: '', isPaid: false },
    { id: 'd2', personName: 'Siti', kind: 'receivable', amount: 2500000, dueDate: '2026-12-29', note: '', isPaid: false },
  ];

  // Rollover budget: Nov cat-makan spent 1.385M of 2M limit (+615k left) -> Dec limit 1M becomes 1.615M
  const rolloverStatuses = computeBudgetStatusesWithRollover(
    [
      { id: 'b-nov', categoryId: 'cat-makan', monthKey: '2026-11', limit: 2000000 },
      { id: 'b-dec', categoryId: 'cat-makan', monthKey: '2026-12', limit: 1000000 },
    ],
    fixture.transactions,
    fixture.categories,
    '2026-12',
    ['cat-makan']
  );
  assert.equal(rolloverStatuses.length, 1);
  assert.equal(rolloverStatuses[0].baseLimit, 1000000);
  assert.equal(rolloverStatuses[0].rolloverCarryover, 615000);
  assert.equal(rolloverStatuses[0].effectiveLimit, 1615000);

  // Net worth: 26.275M assets + 2.5M receivables - 1M debt = 27.775M
  const nw = computeNetWorthSnapshot(fixture.wallets, fixture.debts);
  assert.equal(nw.totalWalletAssets, 26275000);
  assert.equal(nw.totalReceivables, 2500000);
  assert.equal(nw.totalDebts, 1000000);
  assert.equal(nw.netWorth, 27775000);

  const nwTrend = computeNetWorthTrend(fixture.wallets, fixture.transactions, fixture.debts, '2026-12', 3);
  assert.equal(nwTrend.length, 3);
  assert.equal(nwTrend[2].monthKey, '2026-12');
  assert.equal(nwTrend[2].netWorth, 27775000);
  // End of Oct (before Nov +13.75M income and -4.592M expense): wallet assets lower by 9.158M
  assert.equal(nwTrend[0].walletAssets, 26275000 - 9158000);

  // Financial health metrics (4 indicators)
  const health = computeFinancialHealthMetrics({
    wallets: fixture.wallets,
    transactions: fixture.transactions,
    budgets: [{ id: 'b-nov', categoryId: 'cat-makan', monthKey: '2026-11', limit: 2000000 }],
    categories: fixture.categories,
    debts: fixture.debts,
    selectedMonth: '2026-11',
    rolloverCategoryIds: [],
  });
  assert.equal(health.length, 4);
  assert.equal(health[0].level, 'healthy'); // 67% savings rate
  assert.equal(health[2].level, 'healthy'); // debt 1M / 26.275M = 4% <= 30%

  // Event tag parsing, appending, listing & summarizing
  const noteWithTag = appendEventTagToNote('Tiket pesawat PP', '#LiburanBali');
  assert.equal(noteWithTag, 'Tiket pesawat PP #LiburanBali');
  assert.deepEqual(extractEventTagsFromNote(noteWithTag), ['#LiburanBali']);
  assert.equal(appendEventTagToNote(noteWithTag, '#liburanbali'), noteWithTag);

  const taggedTxs = [
    ...fixture.transactions,
    {
      id: 'tx-ev-1',
      type: 'expense' as const,
      amount: 1200000,
      categoryId: 'cat-hiburan',
      walletId: 'wal-bca',
      date: '2026-12-01',
      note: 'Hotel #LiburanBali',
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'tx-ev-2',
      type: 'expense' as const,
      amount: 450000,
      categoryId: 'cat-makan',
      walletId: 'wal-gopay',
      date: '2026-12-03',
      note: 'Makan malam #LiburanBali',
      createdAt: '2026-12-03T19:00:00Z',
    },
  ];
  assert.deepEqual(listAllEventTags(taggedTxs), ['#LiburanBali']);
  const evSummaries = computeEventTagSummaries(taggedTxs, 'all');
  assert.equal(evSummaries.length, 1);
  assert.equal(evSummaries[0].expenseTotal, 1650000);
  assert.equal(evSummaries[0].txCount, 2);

  // Even split remainder rounding
  assert.deepEqual(computeEvenSplitAmounts(100000, 3), [33334, 33333, 33333]);
});

test('plusFeatures compares Snowball vs Avalanche debt payoff and formats WhatsApp split bill text', async () => {
  const {
    simulateDebtPayoff,
    compareSnowballVsAvalanche,
    buildSplitBillWhatsAppText,
  } = await import('./plusFeatures');

  // Debt Payoff Simulator: Snowball vs Avalanche
  const sampleDebts = [
    {
      id: 'd-small-low',
      name: 'Cicilan HP',
      balance: 2000000,
      annualRatePct: 0,
      minMonthlyPayment: 200000,
    },
    {
      id: 'd-med-high',
      name: 'Kartu Kredit',
      balance: 6000000,
      annualRatePct: 24,
      minMonthlyPayment: 300000,
    },
    {
      id: 'd-large-mid',
      name: 'KTA Bank',
      balance: 10000000,
      annualRatePct: 12,
      minMonthlyPayment: 400000,
    },
  ];

  const sb = simulateDebtPayoff(sampleDebts, 600000, 'snowball');
  const av = simulateDebtPayoff(sampleDebts, 600000, 'avalanche');
  assert.equal(sb.cappedUnpaid, false);
  assert.equal(av.cappedUnpaid, false);
  // Snowball pays smallest debt first
  assert.equal(sb.payoffOrder[0].id, 'd-small-low');
  // Avalanche pays highest-interest debt first or saves strictly more total interest
  assert.ok(
    av.totalInterestPaid < sb.totalInterestPaid,
    `Expected avalanche interest (${av.totalInterestPaid}) < snowball (${sb.totalInterestPaid})`
  );

  const cmp = compareSnowballVsAvalanche(sampleDebts, 600000);
  assert.equal(cmp.recommended, 'avalanche');
  assert.ok(cmp.avalancheInterestSaved > 0);
  assert.ok(cmp.avalancheMonthsSaved > 0);

  // Shareable Split Bill WhatsApp Formatter
  const waText = buildSplitBillWhatsAppText({
    title: 'Makan Malam Tim',
    date: '2026-12-20',
    totalAmount: 300000,
    myShare: 100000,
    participants: [
      { name: 'Budi', amount: 100000, statusLabel: 'Belum transfer' },
      { name: 'Sari', amount: 100000 },
    ],
    paymentWallet: { name: 'BCA', accountNumber: '1234567890' },
    paymentNote: 'Kirim sebelum Jumat ya',
  });
  assert.ok(waText.includes('Makan Malam Tim'));
  assert.ok(waText.includes('Budi'));
  assert.ok(waText.includes('BCA — 1234567890'));
  assert.ok(waText.includes('Kirim sebelum Jumat ya'));

  // Debt & Receivable WhatsApp Formatter
  const receivableWa = buildSplitBillWhatsAppText({
    cardKind: 'receivable',
    personName: 'Koko',
    title: 'Pinjam modal usaha',
    date: '2026-12-26',
    dueDateLabel: 'Jatuh tempo 26 Des 2026',
    totalAmount: 2500000,
    paidAmount: 500000,
    remainingAmount: 2000000,
    isPaid: false,
    participants: [{ name: 'Koko', amount: 2000000, statusLabel: 'Cicilan berjalan' }],
    paymentWallet: { name: 'BCA', accountNumber: '1234567890' },
  });
  assert.ok(receivableWa.includes('*Catatan Piutang: Koko*'));
  assert.ok(receivableWa.includes('Keterangan: Pinjam modal usaha'));
  assert.ok(receivableWa.includes('Jatuh Tempo: Jatuh tempo 26 Des 2026'));
  assert.ok(receivableWa.includes('Sudah Dibayar:'));
  assert.ok(receivableWa.includes('Sisa Tagihan:'));
  assert.ok(!receivableWa.includes('Patungan'));

  const paidDebtWa = buildSplitBillWhatsAppText({
    cardKind: 'debt',
    personName: 'Rina',
    title: 'Utang ke Rina',
    date: '2026-12-20',
    totalAmount: 1000000,
    paidAmount: 1000000,
    remainingAmount: 0,
    isPaid: true,
    participants: [{ name: 'Rina', amount: 0, statusLabel: 'Lunas' }],
  });
  assert.ok(paidDebtWa.includes('*Catatan Utang: Rina*'));
  assert.ok(paidDebtWa.includes('Status: *LUNAS*'));
});

test('plusFeatures manages Subscription Audit renewal math, due status, and Smart Rules auto-matching', async () => {
  const {
    loadSubscriptions,
    addSubscription,
    updateSubscription,
    deleteSubscription,
    advanceSubscriptionRenewalDate,
    getSubscriptionDueStatus,
    computeSubscriptionAudit,
    loadSmartRules,
    normalizeRuleEventTag,
    addSmartRule,
    updateSmartRule,
    deleteSmartRule,
    matchSmartRule,
    applySmartRuleToDraft,
  } = await import('./plusFeatures');
  const { buildImportedTransactionsFromCsv } = await import('./csvImport');

  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  // Date advancing & month-end clamping
  assert.equal(advanceSubscriptionRenewalDate('2026-01-31', 'monthly'), '2026-02-28');
  assert.equal(advanceSubscriptionRenewalDate('2026-12-15', 'monthly'), '2027-01-15');
  assert.equal(advanceSubscriptionRenewalDate('2024-02-29', 'yearly'), '2025-02-28');

  // CRUD Subscriptions
  addSubscription(
    'u-sub',
    {
      name: 'Netflix',
      amount: 120000,
      billingCycle: 'monthly',
      nextRenewalDate: '2026-12-23',
      categoryId: 'cat-hiburan',
      walletId: 'wal-gopay',
      active: true,
    },
    mockStorage
  );
  addSubscription(
    'u-sub',
    {
      name: 'iCloud+',
      amount: 600000,
      billingCycle: 'yearly',
      nextRenewalDate: '2026-12-20',
      categoryId: 'cat-tagihan',
      walletId: 'wal-bca',
      active: true,
    },
    mockStorage
  );
  const subsAfterPaused = addSubscription(
    'u-sub',
    {
      name: 'Spotify',
      amount: 55000,
      billingCycle: 'monthly',
      nextRenewalDate: '2026-12-18',
      categoryId: 'cat-hiburan',
      walletId: 'wal-gopay',
      active: false,
    },
    mockStorage
  );
  assert.equal(subsAfterPaused.length, 3);
  assert.equal(loadSubscriptions('u-sub', mockStorage).length, 3);

  const audit = computeSubscriptionAudit(subsAfterPaused, '2026-12-20');
  assert.equal(audit.activeCount, 2);
  assert.equal(audit.pausedCount, 1);
  assert.equal(audit.monthlyEquivalent, 120000 + Math.round(600000 / 12)); // 170,000
  assert.equal(audit.annualTotal, 120000 * 12 + 600000); // 2,040,000
  assert.equal(audit.dueSoonCount, 2);
  assert.equal(audit.dueSoonItems[0].name, 'iCloud+');

  assert.equal(getSubscriptionDueStatus(subsAfterPaused[0], '2026-12-20').status, 'paused');
  assert.equal(getSubscriptionDueStatus(subsAfterPaused[1], '2026-12-20').status, 'today');
  assert.equal(getSubscriptionDueStatus(subsAfterPaused[2], '2026-12-20').status, 'soon');
  assert.equal(getSubscriptionDueStatus(subsAfterPaused[2], '2026-12-25').status, 'overdue');

  const netflixId = subsAfterPaused[2].id;
  const updatedSubs = updateSubscription('u-sub', netflixId, { amount: 150000 }, mockStorage);
  assert.equal(updatedSubs.find((s) => s.id === netflixId)?.amount, 150000);
  const afterDeleteSubs = deleteSubscription('u-sub', netflixId, mockStorage);
  assert.equal(afterDeleteSubs.length, 2);

  // Smart Rules CRUD & keyword matching
  assert.equal(normalizeRuleEventTag('  liburan_bali! '), '#liburan_bali');
  assert.equal(normalizeRuleEventTag('#a'), undefined);

  addSmartRule(
    'u-rule',
    {
      keyword: 'gojek, grab',
      type: 'expense',
      categoryId: 'cat-transport',
      walletId: 'wal-gopay',
      eventTag: 'Komuter',
      active: true,
    },
    mockStorage
  );
  const rules = addSmartRule(
    'u-rule',
    {
      keyword: 'gojek food, gofood',
      type: 'expense',
      categoryId: 'cat-makan',
      walletId: 'wal-gopay',
      active: true,
    },
    mockStorage
  );
  assert.equal(loadSmartRules('u-rule', mockStorage).length, 2);

  // Longest matching token wins ("gojek food" over "gojek")
  const foodMatch = matchSmartRule('Pesan Gojek Food siang', rules, 'expense');
  assert.equal(foodMatch?.matchedToken, 'gojek food');
  assert.equal(foodMatch?.rule.categoryId, 'cat-makan');

  const rideMatch = matchSmartRule('Naik Gojek ke kantor', rules, 'expense');
  assert.equal(rideMatch?.matchedToken, 'gojek');
  assert.equal(rideMatch?.rule.categoryId, 'cat-transport');

  assert.equal(matchSmartRule('Naik Gojek ke kantor', rules, 'income'), null);
  assert.equal(matchSmartRule('Naik Gojek ke kantor', rules, 'transfer'), null);

  const fixture = createFixture();
  const applied = applySmartRuleToDraft(
    {
      type: 'expense',
      categoryId: 'cat-lainnya-out',
      walletId: 'wal-bca',
      note: 'Naik Grab ke stasiun',
    },
    rules,
    fixture.categories,
    fixture.wallets
  );
  assert.equal(applied.categoryId, 'cat-transport');
  assert.equal(applied.walletId, 'wal-gopay');
  assert.equal(applied.note, 'Naik Grab ke stasiun #Komuter');

  // Toggle paused rule and delete rule
  const ruleFoodId = rules[0].id;
  const pausedRules = updateSmartRule('u-rule', ruleFoodId, { active: false }, mockStorage);
  assert.equal(matchSmartRule('Pesan Gojek Food siang', pausedRules, 'expense')?.matchedToken, 'gojek');
  const remainingRules = deleteSmartRule('u-rule', ruleFoodId, mockStorage);
  assert.equal(remainingRules.length, 1);

  // CSV Import with Smart Rules
  const csvRows = [
    ['2026-12-10', 'expense', '35000', '', 'Grab ke kantor'],
    ['2026-12-11', 'expense', '120000', 'Belanja', 'Alfamart belanja bulanan'],
  ];
  const csvPreview = buildImportedTransactionsFromCsv(
    csvRows,
    {
      dateCol: 0,
      typeCol: 1,
      amountCol: 2,
      debitCol: -1,
      creditCol: -1,
      categoryCol: 3,
      walletCol: -1,
      noteCol: 4,
    },
    {
      wallets: fixture.wallets,
      categories: fixture.categories,
      defaultWalletId: 'wal-bca',
      defaultExpenseCategoryId: 'cat-lainnya-out',
      defaultIncomeCategoryId: 'cat-lainnya-in',
      smartRules: remainingRules,
    }
  );
  assert.equal(csvPreview[0].valid, true);
  assert.equal(csvPreview[0].matchedRuleKeyword, 'grab');
  assert.equal(csvPreview[0].transaction?.categoryId, 'cat-transport');
  assert.equal(csvPreview[0].transaction?.walletId, 'wal-gopay');
  assert.equal(csvPreview[0].transaction?.note, 'Grab ke kantor #Komuter');
  assert.equal(csvPreview[1].valid, true);
  assert.equal(csvPreview[1].matchedRuleKeyword, undefined);
});



