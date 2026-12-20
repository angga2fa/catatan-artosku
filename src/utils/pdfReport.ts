import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FinanceState, Transaction } from '../types/finance';
import { AuthUser } from './auth';
import {
  computeBudgetStatuses,
  computeCategoryBreakdown,
  computeCategoryComparison,
  computeDailyCashflow,
  computeMonthlySummary,
  computeMultiMonthTrend,
  computeTotalBalance,
  formatCompactRupiah,
  formatDateId,
  formatMonthLabel,
  formatRupiah,
  getDebtPaymentSummary,
  getMonthKey,
  resolveDisplayTime,
  shiftMonthKey,
} from './finance';
import { computeSubscriptionAudit, SubscriptionItem } from './plusFeatures';
import {
  computeBudgetStatusesWithRollover,
  computeEventTagSummaries,
  computeFinancialHealthMetrics,
  computeNetWorthSnapshot,
} from './proFeatures';

export interface ComprehensiveReportStats {
  monthSummary: ReturnType<typeof computeMonthlySummary>;
  totalBalance: number;
  txCountMonth: number;
  incomeCountMonth: number;
  expenseCountMonth: number;
  transferCountMonth: number;
  transferTotalMonth: number;
  avgDailyExpense: number;
  largestExpenseTx: Transaction | null;
  largestIncomeTx: Transaction | null;
  allTimeIncome: number;
  allTimeExpense: number;
  allTimeNet: number;
  allTimeTxCount: number;
  expenseCategoryCount: number;
  incomeCategoryCount: number;
  totalGoalCurrent: number;
  totalGoalTarget: number;
  goalOverallPct: number;
  unpaidBillsMonthCount: number;
  unpaidBillsMonthAmount: number;
  activeDebtAmount: number;
  activeReceivableAmount: number;
  dailyCashflow: ReturnType<typeof computeDailyCashflow>;
  trend6Months: ReturnType<typeof computeMultiMonthTrend>;
  expenseBreakdown: ReturnType<typeof computeCategoryBreakdown>;
  incomeBreakdown: ReturnType<typeof computeCategoryBreakdown>;
  budgetStatuses: ReturnType<typeof computeBudgetStatuses>;
}

export function computeComprehensiveReportStats(
  state: FinanceState,
  selectedMonth: string
): ComprehensiveReportStats {
  const monthSummary = computeMonthlySummary(state.transactions, selectedMonth);
  const totalBalance = computeTotalBalance(state.wallets);

  let txCountMonth = 0;
  let incomeCountMonth = 0;
  let expenseCountMonth = 0;
  let transferCountMonth = 0;
  let transferTotalMonth = 0;
  let largestExpenseTx: Transaction | null = null;
  let largestIncomeTx: Transaction | null = null;

  let allTimeIncome = 0;
  let allTimeExpense = 0;

  for (const tx of state.transactions) {
    if (tx.type === 'income') allTimeIncome += tx.amount;
    else if (tx.type === 'expense') allTimeExpense += tx.amount;

    if (getMonthKey(tx.date) !== selectedMonth) continue;
    txCountMonth++;
    if (tx.type === 'income') {
      incomeCountMonth++;
      if (!largestIncomeTx || tx.amount > largestIncomeTx.amount) {
        largestIncomeTx = tx;
      }
    } else if (tx.type === 'expense') {
      expenseCountMonth++;
      if (!largestExpenseTx || tx.amount > largestExpenseTx.amount) {
        largestExpenseTx = tx;
      }
    } else if (tx.type === 'transfer') {
      transferCountMonth++;
      transferTotalMonth += tx.amount;
    }
  }

  const [yStr, mStr] = selectedMonth.split('-');
  const daysInMonth =
    yStr && mStr ? new Date(Date.UTC(Number(yStr), Number(mStr), 0)).getUTCDate() || 30 : 30;
  const avgDailyExpense = Math.round(monthSummary.expense / Math.max(1, daysInMonth));

  const totalGoalCurrent = state.goals.reduce((s, g) => s + g.currentAmount, 0);
  const totalGoalTarget = state.goals.reduce((s, g) => s + g.targetAmount, 0);
  const goalOverallPct =
    totalGoalTarget > 0 ? Math.min(100, Math.round((totalGoalCurrent / totalGoalTarget) * 100)) : 0;

  const unpaidBills = state.bills.filter((b) => b.lastPaidMonth !== selectedMonth);
  const unpaidBillsMonthAmount = unpaidBills.reduce((s, b) => s + b.amount, 0);

  let activeDebtAmount = 0;
  let activeReceivableAmount = 0;
  for (const d of state.debts) {
    if (d.isPaid) continue;
    const { remainingAmount } = getDebtPaymentSummary(d);
    if (d.kind === 'debt') activeDebtAmount += remainingAmount;
    else activeReceivableAmount += remainingAmount;
  }

  return {
    monthSummary,
    totalBalance,
    txCountMonth,
    incomeCountMonth,
    expenseCountMonth,
    transferCountMonth,
    transferTotalMonth,
    avgDailyExpense,
    largestExpenseTx,
    largestIncomeTx,
    allTimeIncome,
    allTimeExpense,
    allTimeNet: allTimeIncome - allTimeExpense,
    allTimeTxCount: state.transactions.length,
    expenseCategoryCount: state.categories.filter((c) => c.type === 'expense').length,
    incomeCategoryCount: state.categories.filter((c) => c.type === 'income').length,
    totalGoalCurrent,
    totalGoalTarget,
    goalOverallPct,
    unpaidBillsMonthCount: unpaidBills.length,
    unpaidBillsMonthAmount,
    activeDebtAmount,
    activeReceivableAmount,
    dailyCashflow: computeDailyCashflow(state.transactions, selectedMonth),
    trend6Months: computeMultiMonthTrend(state.transactions, selectedMonth, 6),
    expenseBreakdown: computeCategoryBreakdown(state.transactions, state.categories, selectedMonth, 'expense'),
    incomeBreakdown: computeCategoryBreakdown(state.transactions, state.categories, selectedMonth, 'income'),
    budgetStatuses: computeBudgetStatuses(state.budgets, state.transactions, state.categories, selectedMonth),
  };
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  const rec = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return typeof rec.lastAutoTable?.finalY === 'number' ? rec.lastAutoTable.finalY : fallback;
}

function ensureSpace(doc: jsPDF, currentY: number, neededHeight: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + neededHeight > pageHeight - 13) {
    doc.addPage();
    return 12;
  }
  return currentY;
}

function drawCompactHeading(
  doc: jsPDF,
  title: string,
  marginX: number,
  y: number,
  rightHint?: string
): number {
  const nextY = ensureSpace(doc, y, 14);
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(15, 23, 42);
  doc.text(title, marginX, nextY);
  if (rightHint) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(rightHint, pageWidth - marginX, nextY, { align: 'right' });
  }
  doc.setDrawColor(203, 213, 225);
  doc.line(marginX, nextY + 1.2, pageWidth - marginX, nextY + 1.2);
  return nextY + 3.4;
}

function drawDualBarChart(
  doc: jsPDF,
  title: string,
  points: Array<{ label: string; income: number; expense: number }>,
  x: number,
  y: number,
  width: number,
  height: number
): void {
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, width, height, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(title, x + 3, y + 4.8);

  doc.setFillColor(5, 150, 105);
  doc.rect(x + width - 38, y + 2.8, 2.2, 2.2, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Masuk', x + width - 34.8, y + 4.8);

  doc.setFillColor(225, 29, 72);
  doc.rect(x + width - 20, y + 2.8, 2.2, 2.2, 'F');
  doc.text('Keluar', x + width - 16.8, y + 4.8);

  const chartLeft = x + 13.5;
  const chartRight = x + width - 3;
  const chartTop = y + 9.5;
  const chartBottom = y + height - 7;
  const chartW = chartRight - chartLeft;
  const chartH = chartBottom - chartTop;

  let maxVal = 0;
  for (const p of points) {
    maxVal = Math.max(maxVal, p.income, p.expense);
  }
  if (maxVal <= 0) maxVal = 100000;

  doc.setDrawColor(241, 245, 249);
  doc.setFontSize(5.8);
  doc.setTextColor(148, 163, 184);
  for (let i = 0; i <= 2; i++) {
    const gy = chartBottom - (chartH * i) / 2;
    doc.line(chartLeft, gy, chartRight, gy);
    const val = Math.round((maxVal * i) / 2);
    doc.text(formatCompactRupiah(val), x + 2, gy + 1.2);
  }

  const count = Math.max(1, points.length);
  const slotW = chartW / count;
  const barW = Math.min(4.2, slotW * 0.28);

  points.forEach((p, idx) => {
    const cx = chartLeft + idx * slotW + slotW / 2;
    const incH = p.income > 0 ? Math.max(0.8, (p.income / maxVal) * chartH) : 0;
    const expH = p.expense > 0 ? Math.max(0.8, (p.expense / maxVal) * chartH) : 0;

    if (incH > 0) {
      doc.setFillColor(5, 150, 105);
      doc.rect(cx - barW - 0.5, chartBottom - incH, barW, incH, 'F');
    }
    if (expH > 0) {
      doc.setFillColor(225, 29, 72);
      doc.rect(cx + 0.5, chartBottom - expH, barW, expH, 'F');
    }

    doc.setFontSize(5.8);
    doc.setTextColor(100, 116, 139);
    doc.text(p.label, cx, chartBottom + 3.8, { align: 'center' });
  });
}

function formatShortTxDateTime(dateStr: string, timeStr?: string, createdAt?: string): string {
  const parts = dateStr.split('-');
  const shortDate = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0].slice(2)}` : dateStr;
  const t = resolveDisplayTime(timeStr, createdAt);
  return t ? `${shortDate} ${t}` : shortDate;
}

export function exportFullStatisticsPdf(params: {
  state: FinanceState;
  user: Pick<AuthUser, 'name' | 'identifier'>;
  selectedMonth: string;
  subscriptions?: SubscriptionItem[];
  rolloverCategoryIds?: string[];
}): string {
  const {
    state,
    user,
    selectedMonth,
    subscriptions = [],
    rolloverCategoryIds = [],
  } = params;
  const stats = computeComprehensiveReportStats(state, selectedMonth);
  const netWorthSnap = computeNetWorthSnapshot(state.wallets, state.debts);
  const healthMetrics = computeFinancialHealthMetrics({
    wallets: state.wallets,
    transactions: state.transactions,
    budgets: state.budgets,
    categories: state.categories,
    debts: state.debts,
    selectedMonth,
    rolloverCategoryIds,
  });
  const rolloverBudgets = computeBudgetStatusesWithRollover(
    state.budgets,
    state.transactions,
    state.categories,
    selectedMonth,
    rolloverCategoryIds
  );
  const expenseComparison = computeCategoryComparison(
    state.transactions,
    state.categories,
    selectedMonth,
    'expense'
  );
  const momMap = new Map(expenseComparison.map((c) => [c.categoryId, c]));
  const eventSummaries = computeEventTagSummaries(state.transactions, 'all');
  const subAudit = computeSubscriptionAudit(subscriptions);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 10;
  const contentWidth = pageWidth - marginX * 2; // 190mm

  const walletMap = new Map(state.wallets.map((w) => [w.id, w.name]));
  const categoryMap = new Map(state.categories.map((c) => [c.id, c.name]));
  const prevMonthShort = formatMonthLabel(shiftMonthKey(selectedMonth, -1), true);

  // Compact Header Banner (21mm)
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 21, 'F');

  doc.setFillColor(52, 211, 153);
  doc.roundedRect(marginX, 4.5, 8.5, 8.5, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('C', marginX + 4.25, 10.3, { align: 'center' });

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.text('Catatan · Laporan & Backup Terpadu', marginX + 11, 9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Akun: ${user.name} (${user.identifier})  ·  Saldo Dompet: ${formatRupiah(stats.totalBalance)}  ·  Kekayaan Bersih: ${formatRupiah(netWorthSnap.netWorth)}`,
    marginX + 11,
    14.5
  );

  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(253, 224, 71);
  doc.text(formatMonthLabel(selectedMonth), pageWidth - marginX, 9, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(203, 213, 225);
  doc.text(`Dicetak: ${printedAt}`, pageWidth - marginX, 14.5, { align: 'right' });

  let y = 26;

  // Section 1: 5-Card Compact KPI Strip
  const kpiGap = 2.2;
  const kpiW = (contentWidth - kpiGap * 4) / 5;
  const kpis = [
    {
      label: 'Pemasukan',
      value: formatRupiah(stats.monthSummary.income),
      color: [5, 150, 105] as [number, number, number],
    },
    {
      label: 'Pengeluaran',
      value: formatRupiah(stats.monthSummary.expense),
      color: [225, 29, 72] as [number, number, number],
    },
    {
      label: 'Arus Kas Bersih',
      value: `${stats.monthSummary.net >= 0 ? '+' : ''}${formatRupiah(stats.monthSummary.net)}`,
      color: stats.monthSummary.net >= 0 ? ([5, 150, 105] as [number, number, number]) : ([225, 29, 72] as [number, number, number]),
    },
    {
      label: 'Rasio Tabungan',
      value: `${stats.monthSummary.savingsRate}%`,
      color: [15, 23, 42] as [number, number, number],
    },
    {
      label: 'Kekayaan Bersih',
      value: formatRupiah(netWorthSnap.netWorth),
      color: netWorthSnap.netWorth >= 0 ? ([2, 132, 199] as [number, number, number]) : ([225, 29, 72] as [number, number, number]),
    },
  ];

  kpis.forEach((k, idx) => {
    const cx = marginX + idx * (kpiW + kpiGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(cx, y, kpiW, 13, 1.4, 1.4, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, cx + 2.2, y + 4.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...k.color);
    doc.text(k.value, cx + 2.2, y + 9.8, { maxWidth: kpiW - 4 });
  });

  y += 17;

  // Section 2: Side-by-Side Executive Metrics & Financial Health
  y = drawCompactHeading(
    doc,
    '1. Ringkasan Kinerja & Kesehatan Keuangan',
    marginX,
    y,
    `All-Time: ${stats.allTimeTxCount} tx · ${state.wallets.length} dompet`
  );

  const halfW = (contentWidth - 3) / 2;
  const startGridY = y;

  autoTable(doc, {
    startY: startGridY,
    margin: { left: marginX, right: marginX + halfW + 3 },
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 7, cellPadding: 1.5 },
    styles: { fontSize: 6.8, cellPadding: 1.4, textColor: [30, 41, 59] },
    head: [['Metrik Periode & Akumulasi', 'Nilai']],
    body: [
      [
        'Transaksi Bulan Ini',
        `${stats.txCountMonth} (${stats.incomeCountMonth}M / ${stats.expenseCountMonth}K / ${stats.transferCountMonth}T)`,
      ],
      ['Rata-rata Keluar / Hari', formatRupiah(stats.avgDailyExpense)],
      [
        'Keluar Terbesar',
        stats.largestExpenseTx
          ? `${formatCompactRupiah(stats.largestExpenseTx.amount)} (${(
              stats.largestExpenseTx.note ||
              categoryMap.get(stats.largestExpenseTx.categoryId) ||
              '-'
            ).slice(0, 22)})`
          : '-',
      ],
      ['Akumulasi All-Time', `+${formatCompactRupiah(stats.allTimeIncome)} / -${formatCompactRupiah(stats.allTimeExpense)}`],
      ['Target / Piutang / Utang', `${stats.goalOverallPct}% · +${formatCompactRupiah(stats.activeReceivableAmount)} / -${formatCompactRupiah(stats.activeDebtAmount)}`],
    ],
  });
  const leftY1 = getLastTableY(doc, startGridY + 28);

  autoTable(doc, {
    startY: startGridY,
    margin: { left: marginX + halfW + 3, right: marginX },
    theme: 'grid',
    headStyles: { fillColor: [4, 120, 87], textColor: 255, fontSize: 7, cellPadding: 1.5 },
    styles: { fontSize: 6.8, cellPadding: 1.4, textColor: [30, 41, 59] },
    head: [['Kesehatan Keuangan', 'Nilai', 'Status']],
    body: healthMetrics.map((m) => [m.title, `${m.valueLabel} (${m.targetLabel})`, m.statusText]),
  });
  const rightY1 = getLastTableY(doc, startGridY + 28);

  y = Math.max(leftY1, rightY1) + 4.5;

  // Section 3: Side-by-Side Vector Cashflow Charts
  y = ensureSpace(doc, y, 42);
  drawDualBarChart(
    doc,
    'Tren Arus Kas 6 Bulan',
    stats.trend6Months.map((t) => ({ label: t.label, income: t.income, expense: t.expense })),
    marginX,
    y,
    halfW,
    37
  );
  drawDualBarChart(
    doc,
    `Arus Kas Harian (${formatMonthLabel(selectedMonth, true)})`,
    stats.dailyCashflow.map((d) => ({ label: d.label, income: d.income, expense: d.expense })),
    marginX + halfW + 3,
    y,
    halfW,
    37
  );
  y += 41;

  // Section 4: Side-by-Side Dompet & Langganan / Tagihan
  y = drawCompactHeading(
    doc,
    '2. Komposisi Dompet, Langganan & Tagihan Rutin',
    marginX,
    y,
    `Total Dompet: ${formatRupiah(stats.totalBalance)}`
  );
  const startGridY2 = y;

  autoTable(doc, {
    startY: startGridY2,
    margin: { left: marginX, right: marginX + halfW + 3 },
    theme: 'striped',
    headStyles: { fillColor: [4, 120, 87], textColor: 255, fontSize: 6.8, cellPadding: 1.4 },
    styles: { fontSize: 6.8, cellPadding: 1.3 },
    head: [['Dompet / Akun', 'Tipe', 'Porsi', 'Saldo']],
    body:
      state.wallets.length > 0
        ? state.wallets.map((w) => {
            const typeLabel =
              w.type === 'bank'
                ? 'Bank'
                : w.type === 'ewallet'
                ? 'E-Wallet'
                : w.type === 'savings'
                ? 'Tabungan'
                : 'Tunai';
            const share =
              stats.totalBalance > 0 ? `${Math.round((w.balance / stats.totalBalance) * 100)}%` : '0%';
            return [w.name, typeLabel, share, formatRupiah(w.balance)];
          })
        : [['Belum ada dompet', '-', '-', 'Rp 0']],
  });
  const leftY2 = getLastTableY(doc, startGridY2 + 22);

  const recurringRows: string[][] = [];
  if (subscriptions.length > 0) {
    recurringRows.push([
      `Audit Langganan (${subAudit.activeCount} aktif)`,
      `${formatRupiah(subAudit.monthlyEquivalent)}/bln`,
      `${formatRupiah(subAudit.annualTotal)}/thn`,
    ]);
    subscriptions.slice(0, 4).forEach((s) => {
      recurringRows.push([
        `· ${s.name}`,
        `${formatRupiah(s.amount)}/${s.billingCycle === 'monthly' ? 'bln' : 'thn'}`,
        s.active ? formatDateId(s.nextRenewalDate) : 'Dijeda',
      ]);
    });
  }
  state.bills.slice(0, 5).forEach((b) => {
    recurringRows.push([
      `Tagihan: ${b.name}`,
      formatRupiah(b.amount),
      b.lastPaidMonth === selectedMonth ? `Lunas (Tgl ${b.dueDay})` : `Belum (Tgl ${b.dueDay})`,
    ]);
  });

  autoTable(doc, {
    startY: startGridY2,
    margin: { left: marginX + halfW + 3, right: marginX },
    theme: 'striped',
    headStyles: { fillColor: [2, 132, 199], textColor: 255, fontSize: 6.8, cellPadding: 1.4 },
    styles: { fontSize: 6.8, cellPadding: 1.3 },
    head: [['Langganan & Tagihan Rutin', 'Biaya', 'Status / Jadwal']],
    body:
      recurringRows.length > 0
        ? recurringRows
        : [['Belum ada langganan maupun tagihan rutin', '-', '-']],
  });
  const rightY2 = getLastTableY(doc, startGridY2 + 22);

  y = Math.max(leftY2, rightY2) + 5;

  // Section 5: Pengeluaran per Kategori + Delta vs Bulan Lalu (MoM) & Pemasukan/Anggaran
  y = drawCompactHeading(
    doc,
    `3. Rincian Kategori & Perbandingan vs ${prevMonthShort}`,
    marginX,
    y
  );

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'striped',
    headStyles: { fillColor: [190, 18, 60], textColor: 255, fontSize: 7, cellPadding: 1.5 },
    styles: { fontSize: 6.9, cellPadding: 1.35 },
    head: [['Kategori Pengeluaran', 'Tx', 'Porsi', 'Total Bulan Ini', `Selisih vs ${prevMonthShort}`]],
    body:
      stats.expenseBreakdown.length > 0
        ? stats.expenseBreakdown.map((c) => {
            const cmp = momMap.get(c.categoryId);
            const diffStr = cmp
              ? `${cmp.diffAmount > 0 ? '+' : ''}${formatRupiah(cmp.diffAmount)}${
                  cmp.diffPercent !== null
                    ? ` (${cmp.diffPercent > 0 ? `+${cmp.diffPercent}` : cmp.diffPercent}%)`
                    : ''
                }`
              : '-';
            return [c.name, `${c.count}x`, `${c.percentage}%`, formatRupiah(c.total), diffStr];
          })
        : [['Belum ada pengeluaran pada bulan ini', '-', '-', 'Rp 0', '-']],
  });
  y = getLastTableY(doc, y + 18) + 4;

  // Side-by-side Sumber Pemasukan & Anggaran
  if (stats.incomeBreakdown.length > 0 || rolloverBudgets.length > 0) {
    y = ensureSpace(doc, y, 24);
    const startGridY3 = y;

    autoTable(doc, {
      startY: startGridY3,
      margin: { left: marginX, right: marginX + halfW + 3 },
      theme: 'striped',
      headStyles: { fillColor: [5, 150, 105], textColor: 255, fontSize: 6.8, cellPadding: 1.4 },
      styles: { fontSize: 6.8, cellPadding: 1.3 },
      head: [['Sumber Pemasukan', 'Tx', 'Porsi', 'Total']],
      body:
        stats.incomeBreakdown.length > 0
          ? stats.incomeBreakdown.map((c) => [
              c.name,
              `${c.count}x`,
              `${c.percentage}%`,
              formatRupiah(c.total),
            ])
          : [['Belum ada pemasukan', '-', '-', 'Rp 0']],
    });
    const leftY3 = getLastTableY(doc, startGridY3 + 18);

    autoTable(doc, {
      startY: startGridY3,
      margin: { left: marginX + halfW + 3, right: marginX },
      theme: 'striped',
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 6.8, cellPadding: 1.4 },
      styles: { fontSize: 6.8, cellPadding: 1.3 },
      head: [['Anggaran', 'Batas Efektif', 'Pakai', 'Status']],
      body:
        rolloverBudgets.length > 0
          ? rolloverBudgets.map((b) => [
              `${b.categoryName}${b.rolloverEnabled ? ' (Rollover)' : ''}`,
              formatCompactRupiah(b.effectiveLimit),
              `${formatCompactRupiah(b.spent)} (${b.percentage}%)`,
              b.status === 'exceeded' ? 'Lewat' : b.status === 'warning' ? 'Waspada' : 'Aman',
            ])
          : [['Belum ada anggaran bulan ini', '-', '-', '-']],
    });
    const rightY3 = getLastTableY(doc, startGridY3 + 18);
    y = Math.max(leftY3, rightY3) + 5;
  }

  // Section 6: Target Tabungan, Tag Acara (#Event), & Utang/Piutang (Only non-empty tables)
  if (state.goals.length > 0 || eventSummaries.length > 0 || state.debts.length > 0) {
    y = drawCompactHeading(
      doc,
      '4. Rencana Tabungan, Tag Acara (#Event) & Utang/Piutang',
      marginX,
      y
    );

    if (state.goals.length > 0 || eventSummaries.length > 0) {
      y = ensureSpace(doc, y, 20);
      if (state.goals.length > 0 && eventSummaries.length > 0) {
        const gStartY = y;
        autoTable(doc, {
          startY: gStartY,
          margin: { left: marginX, right: marginX + halfW + 3 },
          theme: 'striped',
          headStyles: { fillColor: [4, 120, 87], textColor: 255, fontSize: 6.8, cellPadding: 1.3 },
          styles: { fontSize: 6.7, cellPadding: 1.25 },
          head: [['Target Tabungan', 'Terkumpul', 'Progres']],
          body: state.goals.map((g) => {
            const pct = Math.min(100, Math.round((g.currentAmount / Math.max(1, g.targetAmount)) * 100));
            return [g.name, `${formatCompactRupiah(g.currentAmount)} / ${formatCompactRupiah(g.targetAmount)}`, `${pct}%`];
          }),
        });
        const lY = getLastTableY(doc, gStartY + 15);

        autoTable(doc, {
          startY: gStartY,
          margin: { left: marginX + halfW + 3, right: marginX },
          theme: 'striped',
          headStyles: { fillColor: [124, 58, 237], textColor: 255, fontSize: 6.8, cellPadding: 1.3 },
          styles: { fontSize: 6.7, cellPadding: 1.25 },
          head: [['Tag Acara (#Event)', 'Tx', 'Keluar / Masuk']],
          body: eventSummaries.map((ev) => [
            ev.tag,
            `${ev.txCount}x`,
            `-${formatCompactRupiah(ev.expenseTotal)}${ev.incomeTotal > 0 ? ` / +${formatCompactRupiah(ev.incomeTotal)}` : ''}`,
          ]),
        });
        const rY = getLastTableY(doc, gStartY + 15);
        y = Math.max(lY, rY) + 4;
      } else if (state.goals.length > 0) {
        autoTable(doc, {
          startY: y,
          margin: { left: marginX, right: marginX },
          theme: 'striped',
          headStyles: { fillColor: [4, 120, 87], textColor: 255, fontSize: 6.8, cellPadding: 1.4 },
          styles: { fontSize: 6.8, cellPadding: 1.3 },
          head: [['Target Tabungan', 'Terkumpul', 'Target', 'Progres', 'Tenggat']],
          body: state.goals.map((g) => {
            const pct = Math.min(100, Math.round((g.currentAmount / Math.max(1, g.targetAmount)) * 100));
            return [g.name, formatRupiah(g.currentAmount), formatRupiah(g.targetAmount), `${pct}%`, formatDateId(g.deadline)];
          }),
        });
        y = getLastTableY(doc, y + 15) + 4;
      } else {
        autoTable(doc, {
          startY: y,
          margin: { left: marginX, right: marginX },
          theme: 'striped',
          headStyles: { fillColor: [124, 58, 237], textColor: 255, fontSize: 6.8, cellPadding: 1.4 },
          styles: { fontSize: 6.8, cellPadding: 1.3 },
          head: [['Tag Acara (#Event)', 'Tx', 'Rentang Tanggal', 'Total Keluar', 'Total Masuk']],
          body: eventSummaries.map((ev) => [
            ev.tag,
            `${ev.txCount}x`,
            ev.lastDate !== ev.firstDate ? `${formatDateId(ev.firstDate)} - ${formatDateId(ev.lastDate)}` : formatDateId(ev.firstDate),
            formatRupiah(ev.expenseTotal),
            formatRupiah(ev.incomeTotal),
          ]),
        });
        y = getLastTableY(doc, y + 15) + 4;
      }
    }

    if (state.debts.length > 0) {
      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX },
        theme: 'striped',
        headStyles: { fillColor: [217, 119, 6], textColor: 255, fontSize: 6.8, cellPadding: 1.4 },
        styles: { fontSize: 6.7, cellPadding: 1.3, overflow: 'linebreak' },
        head: [['Pihak', 'Jenis', 'Total', 'Terbayar', 'Sisa', 'Jatuh Tempo', 'Status', 'Cicilan / Catatan']],
        body: state.debts.map((d) => {
          const s = getDebtPaymentSummary(d);
          const historyText =
            s.timeline.length > 0
              ? s.timeline
                  .map((p) => `${formatShortTxDateTime(p.date, p.time, p.createdAt)}: ${formatCompactRupiah(p.amount)}`)
                  .join(' · ')
              : d.note || '-';
          return [
            d.personName,
            d.kind === 'receivable' ? 'Piutang' : 'Utang',
            formatRupiah(s.totalAmount),
            formatRupiah(s.paidAmount),
            formatRupiah(s.remainingAmount),
            d.dueDate ? formatDateId(d.dueDate) : '-',
            d.isPaid ? 'Lunas' : s.paidAmount > 0 ? `Cicil ${s.progressPct}%` : 'Aktif',
            historyText,
          ];
        }),
      });
      y = getLastTableY(doc, y + 16) + 5;
    }
  }

  // Section 7: Condensed Transaction Log
  const sortedAllTx = [...state.transactions].sort((a, b) => {
    if (b.date !== a.date) return b.date.localeCompare(a.date);
    const timeB = resolveDisplayTime(b.time, b.createdAt);
    const timeA = resolveDisplayTime(a.time, a.createdAt);
    if (timeB !== timeA) return timeB.localeCompare(timeA);
    return b.createdAt.localeCompare(a.createdAt);
  });

  y = drawCompactHeading(
    doc,
    `5. Riwayat Seluruh Transaksi (${sortedAllTx.length})`,
    marginX,
    y,
    'Urutan terbaru'
  );

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 6.9, cellPadding: 1.4 },
    styles: { fontSize: 6.6, cellPadding: 1.15, overflow: 'linebreak' },
    columnStyles: {
      0: { cellWidth: 23 },
      1: { cellWidth: 14 },
      2: { cellWidth: 26 },
      3: { cellWidth: 28 },
      4: { cellWidth: 'auto' },
      5: { cellWidth: 26, halign: 'right' },
    },
    head: [['Tgl & Jam', 'Tipe', 'Kategori', 'Dompet', 'Catatan', 'Nominal']],
    body:
      sortedAllTx.length > 0
        ? sortedAllTx.map((tx) => {
            const typeLabel =
              tx.type === 'income' ? 'Masuk' : tx.type === 'transfer' ? 'Transfer' : 'Keluar';
            const catLabel =
              tx.type === 'transfer' ? 'Transfer' : categoryMap.get(tx.categoryId) || '-';
            const walLabel =
              tx.type === 'transfer'
                ? `${walletMap.get(tx.walletId) || '-'} -> ${walletMap.get(tx.toWalletId || '') || '-'}`
                : walletMap.get(tx.walletId) || '-';
            const sign = tx.type === 'income' ? '+' : tx.type === 'transfer' ? '' : '-';
            return [
              formatShortTxDateTime(tx.date, tx.time, tx.createdAt),
              typeLabel,
              catLabel,
              walLabel,
              tx.note || '-',
              `${sign}${formatRupiah(tx.amount)}`,
            ];
          })
        : [['-', '-', '-', '-', 'Belum ada transaksi yang tercatat.', 'Rp 0']],
  });

  // Page footers
  const totalPages = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Catatan — Backup Laporan Terpadu · ${user.name} (${user.identifier})`,
      marginX,
      pageHeight - 5.5
    );
    doc.text(`Hal ${p}/${totalPages}`, pageWidth - marginX, pageHeight - 5.5, {
      align: 'right',
    });
  }

  const filename = `anggafinance-laporan-lengkap-${selectedMonth}.pdf`;
  doc.save(filename);
  return filename;
}
