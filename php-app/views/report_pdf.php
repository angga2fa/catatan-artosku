<?php
declare(strict_types=1);
/** @var array $user */
/** @var array $state */
/** @var string $selectedMonth */
/** @var bool $hideBalances */

$pdfPayload = build_pdf_report_payload($state, $user, $selectedMonth, $hideBalances);
$stats = $pdfPayload['stats'];
$monthSummary = $stats['monthSummary'];

$walletMap = [];
foreach ($state['wallets'] as $w) {
    $walletMap[$w['id']] = $w['name'];
}
$catMap = [];
foreach ($state['categories'] as $c) {
    $catMap[$c['id']] = $c['name'];
}

$sortedAllTx = $state['transactions'];
usort($sortedAllTx, static function ($a, $b) {
    $cmpDate = strcmp((string) ($b['date'] ?? ''), (string) ($a['date'] ?? ''));
    if ($cmpDate !== 0) {
        return $cmpDate;
    }
    return strcmp((string) ($b['createdAt'] ?? ''), (string) ($a['createdAt'] ?? ''));
});

$backUrl = build_app_url(['page' => 'reports', 'month' => $selectedMonth]);
$printedAt = date('d M Y, H:i') . ' WIB';

$largestIncText = '-';
if (!empty($stats['largestIncomeTx'])) {
    $li = $stats['largestIncomeTx'];
    $liLabel = trim((string) ($li['note'] ?? '')) !== '' ? $li['note'] : ($catMap[$li['categoryId'] ?? ''] ?? '-');
    $largestIncText = format_rupiah((int) $li['amount']) . ' (' . $liLabel . ')';
}

$largestExpText = '-';
if (!empty($stats['largestExpenseTx'])) {
    $le = $stats['largestExpenseTx'];
    $leLabel = trim((string) ($le['note'] ?? '')) !== '' ? $le['note'] : ($catMap[$le['categoryId'] ?? ''] ?? '-');
    $largestExpText = format_rupiah((int) $le['amount']) . ' (' . $leLabel . ')';
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AnggaFinance — Backup Statistik Lengkap (<?= e(format_month_label($selectedMonth)) ?>)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      theme: {
        extend: {
          fontFamily: {
            sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
            mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
          },
        },
      },
    };
  </script>
  <style>
    body {
      background-color: #F1F5F9;
      color: #0F172A;
      font-family: "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif;
    }
    .tabular-nums { font-variant-numeric: tabular-nums; }
    .hidden { display: none !important; }
    @page {
      size: A4 portrait;
      margin: 12mm;
    }
    @media print {
      body {
        background-color: #FFFFFF !important;
      }
      .no-print {
        display: none !important;
      }
      .print-sheet {
        box-shadow: none !important;
        border: none !important;
        margin: 0 !important;
        padding: 0 !important;
        max-width: 100% !important;
      }
      .break-inside-avoid {
        break-inside: avoid;
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body class="min-h-screen py-6 px-4">
  <!-- Non-print Action Bar -->
  <div class="no-print max-w-4xl mx-auto mb-4 flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-sm">
    <a href="<?= e($backUrl) ?>" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors">
      <?= render_svg_icon('chevron-left', 'w-4 h-4') ?>
      <span>Kembali ke Laporan</span>
    </a>

    <div class="flex flex-wrap items-center gap-2">
      <button type="button" onclick="window.LandeanApp.confirmDownloadPdf()" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold transition-colors">
        <?= render_svg_icon('file-text', 'w-4 h-4') ?>
        <span>Unduh Langsung (.pdf)</span>
      </button>
      <button type="button" onclick="window.print()" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-sm font-semibold transition-colors">
        <?= render_svg_icon('printer', 'w-4 h-4') ?>
        <span>Cetak / Simpan PDF (Browser)</span>
      </button>
    </div>
  </div>

  <!-- A4 Report Sheet -->
  <main class="print-sheet max-w-4xl mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
    <!-- Header Banner -->
    <header class="bg-emerald-700 text-white px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div class="flex items-center gap-3">
        <div class="w-11 h-11 rounded-xl bg-white text-emerald-700 flex items-center justify-center font-bold text-xl shrink-0">
          A
        </div>
        <div>
          <h1 class="text-xl font-bold tracking-tight">AnggaFinance</h1>
          <p class="text-xs text-emerald-100">Backup Data &amp; Laporan Statistik Keuangan Lengkap</p>
          <p class="text-xs font-semibold text-white mt-1.5">Total Aset Dompet: <span class="font-mono tabular-nums"><?= e(format_rupiah($stats['totalBalance'])) ?></span></p>
        </div>
      </div>
      <div class="text-xs sm:text-right space-y-1 text-emerald-50">
        <div class="text-sm font-bold text-white">Periode: <?= e(format_month_label($selectedMonth)) ?></div>
        <div>Akun: <?= e($user['name']) ?> (<?= e($user['identifier']) ?>)</div>
        <div>Dicetak: <?= e($printedAt) ?></div>
      </div>
    </header>

    <div class="p-6 space-y-7">
      <!-- 1. Monthly Summary & Comparison -->
      <section class="space-y-3 break-inside-avoid">
        <div>
          <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wide">1. Ringkasan Statistik Bulan <?= e(format_month_label($selectedMonth)) ?></h2>
          <p class="text-xs text-slate-500">Kinerja arus kas, rasio tabungan, dan metrik perbandingan periode berjalan vs sepanjang waktu</p>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div class="text-[11px] text-slate-500 font-medium">Total Pemasukan</div>
            <div class="text-sm font-bold text-emerald-700 font-mono tabular-nums mt-1"><?= e(format_rupiah($monthSummary['income'])) ?></div>
          </div>
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div class="text-[11px] text-slate-500 font-medium">Total Pengeluaran</div>
            <div class="text-sm font-bold text-rose-600 font-mono tabular-nums mt-1"><?= e(format_rupiah($monthSummary['expense'])) ?></div>
          </div>
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div class="text-[11px] text-slate-500 font-medium">Arus Kas Bersih</div>
            <div class="text-sm font-bold text-slate-900 font-mono tabular-nums mt-1"><?= ($monthSummary['net'] >= 0 ? '+' : '') . e(format_rupiah($monthSummary['net'])) ?></div>
          </div>
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div class="text-[11px] text-slate-500 font-medium">Rasio Tabungan</div>
            <div class="text-sm font-bold text-emerald-700 font-mono tabular-nums mt-1"><?= (int) $monthSummary['savingsRate'] ?>%</div>
          </div>
        </div>

        <div class="overflow-x-auto border border-slate-200 rounded-xl">
          <table class="w-full text-xs text-left border-collapse">
            <thead>
              <tr class="bg-slate-900 text-white">
                <th class="py-2 px-3 font-semibold">Statistik Periode Bulan Ini</th>
                <th class="py-2 px-3 font-semibold">Nilai</th>
                <th class="py-2 px-3 font-semibold">Statistik Keseluruhan (All-Time)</th>
                <th class="py-2 px-3 font-semibold">Nilai</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              <tr>
                <td class="py-2 px-3 text-slate-600">Jumlah Transaksi Bulan Ini</td>
                <td class="py-2 px-3 font-medium text-slate-900"><?= (int) $stats['txCountMonth'] ?> (<?= (int) $stats['incomeCountMonth'] ?> masuk, <?= (int) $stats['expenseCountMonth'] ?> keluar, <?= (int) $stats['transferCountMonth'] ?> transfer)</td>
                <td class="py-2 px-3 text-slate-600">Total Pemasukan Sepanjang Waktu</td>
                <td class="py-2 px-3 font-semibold text-emerald-700 font-mono tabular-nums"><?= e(format_rupiah($stats['allTimeIncome'])) ?></td>
              </tr>
              <tr class="bg-slate-50/70">
                <td class="py-2 px-3 text-slate-600">Rata-rata Pengeluaran / Hari</td>
                <td class="py-2 px-3 font-semibold text-slate-900 font-mono tabular-nums"><?= e(format_rupiah($stats['avgDailyExpense'])) ?></td>
                <td class="py-2 px-3 text-slate-600">Total Pengeluaran Sepanjang Waktu</td>
                <td class="py-2 px-3 font-semibold text-rose-600 font-mono tabular-nums"><?= e(format_rupiah($stats['allTimeExpense'])) ?></td>
              </tr>
              <tr>
                <td class="py-2 px-3 text-slate-600">Pemasukan Terbesar Bulan Ini</td>
                <td class="py-2 px-3 font-medium text-slate-900"><?= e($largestIncText) ?></td>
                <td class="py-2 px-3 text-slate-600">Akumulasi Arus Kas Bersih</td>
                <td class="py-2 px-3 font-semibold text-slate-900 font-mono tabular-nums"><?= ($stats['allTimeNet'] >= 0 ? '+' : '') . e(format_rupiah($stats['allTimeNet'])) ?></td>
              </tr>
              <tr class="bg-slate-50/70">
                <td class="py-2 px-3 text-slate-600">Pengeluaran Terbesar Bulan Ini</td>
                <td class="py-2 px-3 font-medium text-slate-900"><?= e($largestExpText) ?></td>
                <td class="py-2 px-3 text-slate-600">Total Transaksi / Dompet / Kategori</td>
                <td class="py-2 px-3 font-medium text-slate-900"><?= (int) $stats['allTimeTxCount'] ?> tx &middot; <?= count($state['wallets']) ?> dompet &middot; <?= (int) ($stats['expenseCategoryCount'] + $stats['incomeCategoryCount']) ?> kategori</td>
              </tr>
              <tr>
                <td class="py-2 px-3 text-slate-600">Total Transfer Antar Dompet</td>
                <td class="py-2 px-3 font-semibold text-slate-900 font-mono tabular-nums"><?= e(format_rupiah($stats['transferTotalMonth'])) ?></td>
                <td class="py-2 px-3 text-slate-600">Tagihan Belum Dibayar Bulan Ini</td>
                <td class="py-2 px-3 font-medium text-slate-900"><?= (int) $stats['unpaidBillsMonthCount'] ?> tagihan (<?= e(format_rupiah($stats['unpaidBillsMonthAmount'])) ?>)</td>
              </tr>
              <tr class="bg-slate-50/70">
                <td class="py-2 px-3 text-slate-600">Progres Target Tabungan</td>
                <td class="py-2 px-3 font-medium text-slate-900"><?= (int) $stats['goalOverallPct'] ?>% (<?= e(format_rupiah($stats['totalGoalCurrent'])) ?>)</td>
                <td class="py-2 px-3 text-slate-600">Sisa Utang / Piutang Aktif</td>
                <td class="py-2 px-3 font-medium text-slate-900">Utang: <?= e(format_rupiah($stats['activeDebtAmount'])) ?> | Piutang: <?= e(format_rupiah($stats['activeReceivableAmount'])) ?></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 2. Vector Charts -->
      <section class="space-y-3 break-inside-avoid">
        <div>
          <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wide">2. Grafik Statistik Arus Kas</h2>
          <p class="text-xs text-slate-500">Visualisasi perbandingan pemasukan dan pengeluaran 6 bulan terakhir serta periode tanggal bulan ini</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="border border-slate-200 rounded-xl p-4">
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-bold text-slate-900">Tren 6 Bulan Terakhir</span>
              <span class="text-[11px] text-slate-500">Hijau: Masuk · Merah: Keluar</span>
            </div>
            <?= render_cashflow_bar_chart($stats['trend6Months'], false) ?>
          </div>
          <div class="border border-slate-200 rounded-xl p-4">
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-bold text-slate-900">Arus Kas <?= e(format_month_label($selectedMonth)) ?></span>
              <span class="text-[11px] text-slate-500">Per 5 Hari</span>
            </div>
            <?= render_cashflow_bar_chart($stats['dailyCashflow'], false) ?>
          </div>
        </div>
      </section>

      <!-- 3. Wallets -->
      <section class="space-y-3 break-inside-avoid">
        <div>
          <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wide">3. Daftar Dompet &amp; Rekening (<?= count($state['wallets']) ?>)</h2>
          <p class="text-xs text-slate-500">Posisi saldo dan persentase kontribusi masing-masing akun</p>
        </div>
        <div class="overflow-x-auto border border-slate-200 rounded-xl">
          <table class="w-full text-xs text-left border-collapse">
            <thead>
              <tr class="bg-emerald-700 text-white">
                <th class="py-2 px-3 font-semibold">Nama Dompet</th>
                <th class="py-2 px-3 font-semibold">Jenis</th>
                <th class="py-2 px-3 font-semibold">No. Rekening / ID</th>
                <th class="py-2 px-3 font-semibold text-right">Porsi</th>
                <th class="py-2 px-3 font-semibold text-right">Saldo Saat Ini</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              <?php if (count($state['wallets']) === 0): ?>
                <tr><td colspan="5" class="py-3 px-3 text-slate-500 italic">Belum ada dompet atau rekening yang tercatat.</td></tr>
              <?php else: ?>
                <?php foreach ($state['wallets'] as $w): ?>
                  <?php
                    $wType = match ($w['type'] ?? 'bank') {
                        'bank' => 'Rekening Bank',
                        'ewallet' => 'Dompet Digital',
                        'savings' => 'Tabungan',
                        default => 'Tunai',
                    };
                    $share = $stats['totalBalance'] > 0 ? (int) round(((int) $w['balance'] / $stats['totalBalance']) * 100) : 0;
                  ?>
                  <tr>
                    <td class="py-2 px-3 font-semibold text-slate-900"><?= e($w['name']) ?></td>
                    <td class="py-2 px-3 text-slate-600"><?= e($wType) ?></td>
                    <td class="py-2 px-3 text-slate-500 font-mono"><?= e($w['accountNumber'] ?: '-') ?></td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums text-slate-700"><?= $share ?>%</td>
                    <td class="py-2 px-3 text-right font-bold font-mono tabular-nums text-slate-900"><?= e(format_rupiah((int) $w['balance'])) ?></td>
                  </tr>
                <?php endforeach; ?>
              <?php endif; ?>
            </tbody>
            <tfoot>
              <tr class="bg-slate-100 font-bold text-slate-900 border-t border-slate-200">
                <td colspan="3" class="py-2 px-3">Total Keseluruhan</td>
                <td class="py-2 px-3 text-right font-mono">100%</td>
                <td class="py-2 px-3 text-right font-mono tabular-nums"><?= e(format_rupiah($stats['totalBalance'])) ?></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <!-- 4. Category Breakdown -->
      <section class="space-y-3 break-inside-avoid">
        <div>
          <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wide">4. Statistik Kategori (<?= e(format_month_label($selectedMonth)) ?>)</h2>
          <p class="text-xs text-slate-500">Distribusi pengeluaran dan sumber pemasukan per kategori</p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-xs text-left border-collapse">
              <thead>
                <tr class="bg-rose-700 text-white">
                  <th class="py-2 px-3 font-semibold">Kategori Pengeluaran</th>
                  <th class="py-2 px-3 font-semibold">Frekuensi</th>
                  <th class="py-2 px-3 font-semibold text-right">Porsi</th>
                  <th class="py-2 px-3 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                <?php if (count($stats['expenseBreakdown']) === 0): ?>
                  <tr><td colspan="4" class="py-3 px-3 text-slate-500 italic">Belum ada pengeluaran bulan ini.</td></tr>
                <?php else: ?>
                  <?php foreach ($stats['expenseBreakdown'] as $c): ?>
                    <tr>
                      <td class="py-2 px-3 font-medium text-slate-900"><?= e($c['name']) ?></td>
                      <td class="py-2 px-3 text-slate-600"><?= (int) $c['count'] ?>x</td>
                      <td class="py-2 px-3 text-right font-mono"><?= (int) $c['percentage'] ?>%</td>
                      <td class="py-2 px-3 text-right font-semibold font-mono tabular-nums text-rose-700"><?= e(format_rupiah((int) $c['total'])) ?></td>
                    </tr>
                  <?php endforeach; ?>
                <?php endif; ?>
              </tbody>
            </table>
          </div>

          <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-xs text-left border-collapse">
              <thead>
                <tr class="bg-emerald-700 text-white">
                  <th class="py-2 px-3 font-semibold">Kategori Pemasukan</th>
                  <th class="py-2 px-3 font-semibold">Frekuensi</th>
                  <th class="py-2 px-3 font-semibold text-right">Porsi</th>
                  <th class="py-2 px-3 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                <?php if (count($stats['incomeBreakdown']) === 0): ?>
                  <tr><td colspan="4" class="py-3 px-3 text-slate-500 italic">Belum ada pemasukan bulan ini.</td></tr>
                <?php else: ?>
                  <?php foreach ($stats['incomeBreakdown'] as $c): ?>
                    <tr>
                      <td class="py-2 px-3 font-medium text-slate-900"><?= e($c['name']) ?></td>
                      <td class="py-2 px-3 text-slate-600"><?= (int) $c['count'] ?>x</td>
                      <td class="py-2 px-3 text-right font-mono"><?= (int) $c['percentage'] ?>%</td>
                      <td class="py-2 px-3 text-right font-semibold font-mono tabular-nums text-emerald-700"><?= e(format_rupiah((int) $c['total'])) ?></td>
                    </tr>
                  <?php endforeach; ?>
                <?php endif; ?>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- 5. Budgets -->
      <section class="space-y-3 break-inside-avoid">
        <div>
          <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wide">5. Pemantauan Anggaran (<?= e(format_month_label($selectedMonth)) ?>)</h2>
          <p class="text-xs text-slate-500">Realisasi belanja dibandingkan batas anggaran kategori</p>
        </div>
        <div class="overflow-x-auto border border-slate-200 rounded-xl">
          <table class="w-full text-xs text-left border-collapse">
            <thead>
              <tr class="bg-slate-700 text-white">
                <th class="py-2 px-3 font-semibold">Kategori</th>
                <th class="py-2 px-3 font-semibold text-right">Batas</th>
                <th class="py-2 px-3 font-semibold text-right">Terpakai</th>
                <th class="py-2 px-3 font-semibold text-right">Sisa / Selisih</th>
                <th class="py-2 px-3 font-semibold text-right">Pemakaian</th>
                <th class="py-2 px-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              <?php if (count($stats['budgetStatuses']) === 0): ?>
                <tr><td colspan="6" class="py-3 px-3 text-slate-500 italic">Belum ada anggaran yang ditetapkan pada bulan ini.</td></tr>
              <?php else: ?>
                <?php foreach ($stats['budgetStatuses'] as $b): ?>
                  <?php
                    $statusTxt = $b['status'] === 'exceeded' ? 'Melebihi Batas' : ($b['status'] === 'warning' ? 'Hampir Habis' : 'Aman');
                  ?>
                  <tr>
                    <td class="py-2 px-3 font-medium text-slate-900"><?= e($b['categoryName']) ?></td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums"><?= e(format_rupiah((int) $b['budget']['limit'])) ?></td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums"><?= e(format_rupiah((int) $b['spent'])) ?></td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums"><?= e(format_rupiah((int) $b['remaining'])) ?></td>
                    <td class="py-2 px-3 text-right font-mono"><?= (int) $b['percentage'] ?>%</td>
                    <td class="py-2 px-3 font-semibold"><?= e($statusTxt) ?></td>
                  </tr>
                <?php endforeach; ?>
              <?php endif; ?>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 6. Goals, Bills, Debts -->
      <section class="space-y-4 break-inside-avoid">
        <div>
          <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wide">6. Target Tabungan, Tagihan Rutin &amp; Utang/Piutang</h2>
          <p class="text-xs text-slate-500">Rekap rencana tabungan, jadwal kewajiban bulanan, dan catatan pinjaman</p>
        </div>

        <?php if (count($state['goals']) === 0 && count($state['bills']) === 0 && count($state['debts']) === 0): ?>
          <p class="text-xs text-slate-500 italic">Belum ada target tabungan, tagihan rutin, maupun catatan utang/piutang.</p>
        <?php endif; ?>

        <?php if (count($state['goals']) > 0): ?>
          <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-xs text-left border-collapse">
              <thead>
                <tr class="bg-emerald-700 text-white">
                  <th class="py-2 px-3 font-semibold">Target Tabungan</th>
                  <th class="py-2 px-3 font-semibold text-right">Terkumpul</th>
                  <th class="py-2 px-3 font-semibold text-right">Target</th>
                  <th class="py-2 px-3 font-semibold text-right">Progres</th>
                  <th class="py-2 px-3 font-semibold">Tenggat</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                <?php foreach ($state['goals'] as $g): ?>
                  <?php $gPct = min(100, (int) round(((int) $g['currentAmount'] / max(1, (int) $g['targetAmount'])) * 100)); ?>
                  <tr>
                    <td class="py-2 px-3 font-medium text-slate-900"><?= e($g['name']) ?></td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums"><?= e(format_rupiah((int) $g['currentAmount'])) ?></td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums"><?= e(format_rupiah((int) $g['targetAmount'])) ?></td>
                    <td class="py-2 px-3 text-right font-mono"><?= $gPct ?>%</td>
                    <td class="py-2 px-3"><?= e(format_date_id((string) $g['deadline'])) ?></td>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table>
          </div>
        <?php endif; ?>

        <?php if (count($state['bills']) > 0): ?>
          <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-xs text-left border-collapse">
              <thead>
                <tr class="bg-violet-700 text-white">
                  <th class="py-2 px-3 font-semibold">Tagihan Rutin</th>
                  <th class="py-2 px-3 font-semibold">Jatuh Tempo</th>
                  <th class="py-2 px-3 font-semibold">Dompet</th>
                  <th class="py-2 px-3 font-semibold text-right">Nominal</th>
                  <th class="py-2 px-3 font-semibold">Status Bulan Ini</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                <?php foreach ($state['bills'] as $b): ?>
                  <tr>
                    <td class="py-2 px-3 font-medium text-slate-900"><?= e($b['name']) ?></td>
                    <td class="py-2 px-3">Tanggal <?= (int) $b['dueDay'] ?></td>
                    <td class="py-2 px-3"><?= e($walletMap[$b['walletId'] ?? ''] ?? '-') ?></td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums"><?= e(format_rupiah((int) $b['amount'])) ?></td>
                    <td class="py-2 px-3 font-semibold"><?= ($b['lastPaidMonth'] ?? '') === $selectedMonth ? 'Sudah Dibayar' : 'Belum Dibayar' ?></td>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table>
          </div>
        <?php endif; ?>

        <?php if (count($state['debts']) > 0): ?>
          <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-xs text-left border-collapse">
              <thead>
                <tr class="bg-amber-600 text-white">
                  <th class="py-2 px-3 font-semibold">Pihak</th>
                  <th class="py-2 px-3 font-semibold">Jenis</th>
                  <th class="py-2 px-3 font-semibold text-right">Nominal</th>
                  <th class="py-2 px-3 font-semibold">Jatuh Tempo</th>
                  <th class="py-2 px-3 font-semibold">Status</th>
                  <th class="py-2 px-3 font-semibold">Catatan</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                <?php foreach ($state['debts'] as $d): ?>
                  <tr>
                    <td class="py-2 px-3 font-medium text-slate-900"><?= e($d['personName']) ?></td>
                    <td class="py-2 px-3"><?= ($d['kind'] ?? 'debt') === 'receivable' ? 'Piutang' : 'Utang Saya' ?></td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums"><?= e(format_rupiah((int) $d['amount'])) ?></td>
                    <td class="py-2 px-3"><?= e(format_date_id((string) $d['dueDate'])) ?></td>
                    <td class="py-2 px-3 font-semibold"><?= !empty($d['isPaid']) ? 'Lunas' : 'Belum Lunas' ?></td>
                    <td class="py-2 px-3 text-slate-600"><?= e($d['note'] ?: '-') ?></td>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table>
          </div>
        <?php endif; ?>
      </section>

      <!-- 7. Full Transaction History -->
      <section class="space-y-3">
        <div>
          <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wide">7. Riwayat Lengkap Seluruh Transaksi (<?= count($sortedAllTx) ?>)</h2>
          <p class="text-xs text-slate-500">Daftar lengkap catatan pemasukan, pengeluaran, dan transfer antar dompet</p>
        </div>
        <div class="overflow-x-auto border border-slate-200 rounded-xl">
          <table class="w-full text-xs text-left border-collapse">
            <thead>
              <tr class="bg-slate-900 text-white">
                <th class="py-2 px-3 font-semibold">Tanggal</th>
                <th class="py-2 px-3 font-semibold">Tipe</th>
                <th class="py-2 px-3 font-semibold">Kategori</th>
                <th class="py-2 px-3 font-semibold">Dompet</th>
                <th class="py-2 px-3 font-semibold">Catatan</th>
                <th class="py-2 px-3 font-semibold text-right">Nominal</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              <?php if (count($sortedAllTx) === 0): ?>
                <tr><td colspan="6" class="py-3 px-3 text-slate-500 italic">Belum ada transaksi yang tercatat.</td></tr>
              <?php else: ?>
                <?php foreach ($sortedAllTx as $tx): ?>
                  <?php
                    $txType = (string) ($tx['type'] ?? 'expense');
                    $typeLabel = $txType === 'income' ? 'Pemasukan' : ($txType === 'transfer' ? 'Transfer' : 'Pengeluaran');
                    $catLabel = $txType === 'transfer' ? 'Transfer Dompet' : ($catMap[$tx['categoryId'] ?? ''] ?? '-');
                    $walLabel = $txType === 'transfer'
                        ? (($walletMap[$tx['walletId'] ?? ''] ?? '-') . ' -> ' . ($walletMap[$tx['toWalletId'] ?? ''] ?? '-'))
                        : ($walletMap[$tx['walletId'] ?? ''] ?? '-');
                    $sign = $txType === 'income' ? '+' : ($txType === 'transfer' ? '' : '-');
                    $amtColor = $txType === 'income' ? 'text-emerald-700' : ($txType === 'transfer' ? 'text-sky-700' : 'text-rose-700');
                  ?>
                  <tr>
                    <td class="py-2 px-3 whitespace-nowrap"><?= e(format_date_id((string) ($tx['date'] ?? ''))) ?></td>
                    <td class="py-2 px-3"><?= e($typeLabel) ?></td>
                    <td class="py-2 px-3"><?= e($catLabel) ?></td>
                    <td class="py-2 px-3"><?= e($walLabel) ?></td>
                    <td class="py-2 px-3 text-slate-600"><?= e(trim((string) ($tx['note'] ?? '')) !== '' ? $tx['note'] : '-') ?></td>
                    <td class="py-2 px-3 text-right font-semibold font-mono tabular-nums whitespace-nowrap <?= $amtColor ?>"><?= e($sign . format_rupiah((int) ($tx['amount'] ?? 0))) ?></td>
                  </tr>
                <?php endforeach; ?>
              <?php endif; ?>
            </tbody>
          </table>
        </div>
      </section>

      <footer class="pt-4 border-t border-slate-200 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
        <span>AnggaFinance &mdash; Cadangan Data Statistik Lengkap &middot; <?= e($user['name']) ?> (<?= e($user['identifier']) ?>)</span>
        <span>Dokumen Backup Resmi</span>
      </footer>
    </div>
  </main>

  <?php require __DIR__ . '/confirm_dialog.php'; ?>

  <script type="application/json" id="php-pdf-report-data"><?= json_safe($pdfPayload) ?></script>
  <script src="https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js" defer></script>
  <script src="https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.4/dist/jspdf.plugin.autotable.min.js" defer></script>
  <script src="assets/app.js" defer></script>
</body>
</html>
