<?php
declare(strict_types=1);
/** @var array $state */
/** @var string $selectedMonth */
/** @var bool $hideBalances */

$transactions = $state['transactions'];
$categories = $state['categories'];

$summary = compute_monthly_summary($transactions, $selectedMonth);
$trend = compute_multi_month_trend($transactions, $selectedMonth, 6);
$expenseCategories = compute_category_breakdown($transactions, $categories, $selectedMonth, 'expense');
$incomeCategories = compute_category_breakdown($transactions, $categories, $selectedMonth, 'income');

$exportJsonUrl = build_app_url(['export' => 'json', 'month' => $selectedMonth]);
$exportPdfViewUrl = build_app_url(['export' => 'pdf_view', 'month' => $selectedMonth]);
$pdfPayload = build_pdf_report_payload($state, $user, $selectedMonth, $hideBalances);
?>

<div class="space-y-6">
  <div>
    <h1 class="text-xl font-bold text-slate-900">Laporan Keuangan (<?= e(format_month_label($selectedMonth)) ?>)</h1>
    <p class="text-sm text-slate-500">Evaluasi rasio tabungan, tren 6 bulan terakhir, dan pengelolaan cadangan data</p>
  </div>

  <!-- KPI Summary Row -->
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    <div class="bg-white border border-slate-200/80 rounded-2xl p-4">
      <div class="text-xs font-medium text-slate-500">Total Pemasukan</div>
      <div class="text-lg font-bold text-emerald-700 tabular-nums font-mono mt-1">
        <?= e(format_rupiah($summary['income'], $hideBalances)) ?>
      </div>
    </div>
    <div class="bg-white border border-slate-200/80 rounded-2xl p-4">
      <div class="text-xs font-medium text-slate-500">Total Pengeluaran</div>
      <div class="text-lg font-bold text-rose-600 tabular-nums font-mono mt-1">
        <?= e(format_rupiah($summary['expense'], $hideBalances)) ?>
      </div>
    </div>
    <div class="bg-white border border-slate-200/80 rounded-2xl p-4">
      <div class="text-xs font-medium text-slate-500">Arus Kas Bersih</div>
      <div class="text-lg font-bold text-slate-900 tabular-nums font-mono mt-1">
        <?= ($summary['net'] >= 0 ? '+' : '') . e(format_rupiah($summary['net'], $hideBalances)) ?>
      </div>
    </div>
    <div class="bg-white border border-slate-200/80 rounded-2xl p-4">
      <div class="text-xs font-medium text-slate-500">Rasio Tabungan</div>
      <div class="text-lg font-bold text-slate-900 tabular-nums font-mono mt-1">
        <?= (int) $summary['savingsRate'] ?>%
      </div>
    </div>
  </div>

  <!-- 6-Month Trend -->
  <section class="bg-white border border-slate-200/80 rounded-2xl p-5">
    <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
      <div>
        <h2 class="text-base font-bold text-slate-900">Tren 6 Bulan Terakhir</h2>
        <p class="text-xs text-slate-500">Pemasukan vs Pengeluaran bulanan</p>
      </div>
      <div class="flex items-center gap-4 text-xs font-medium text-slate-600">
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-sm bg-emerald-600" aria-hidden="true"></span>
          Pemasukan
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-sm bg-rose-600" aria-hidden="true"></span>
          Pengeluaran
        </span>
      </div>
    </div>
    <?= render_cashflow_bar_chart($trend, $hideBalances) ?>
  </section>

  <!-- Breakdown Tables -->
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
    <section class="bg-white border border-slate-200/80 rounded-2xl p-5">
      <h2 class="text-base font-bold text-slate-900 mb-3">Rincian Pengeluaran</h2>
      <?php if (count($expenseCategories) === 0): ?>
        <p class="text-sm text-slate-500 py-4">Belum ada pengeluaran bulan ini.</p>
      <?php else: ?>
        <div class="divide-y divide-slate-100">
          <?php foreach ($expenseCategories as $item): ?>
            <div class="py-2.5 flex items-center justify-between text-sm">
              <div class="flex items-center gap-2.5">
                <span class="w-2.5 h-2.5 rounded-sm" style="background-color: <?= e($item['color']) ?>"></span>
                <span class="font-medium text-slate-800"><?= e($item['name']) ?></span>
                <span class="text-xs text-slate-400">(<?= (int) $item['count'] ?>x)</span>
              </div>
              <div class="flex items-center gap-3 tabular-nums">
                <span class="text-xs text-slate-500 font-mono"><?= (int) $item['percentage'] ?>%</span>
                <span class="font-semibold text-slate-900"><?= e(format_rupiah($item['total'], $hideBalances)) ?></span>
              </div>
            </div>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>
    </section>

    <section class="bg-white border border-slate-200/80 rounded-2xl p-5">
      <h2 class="text-base font-bold text-slate-900 mb-3">Sumber Pemasukan</h2>
      <?php if (count($incomeCategories) === 0): ?>
        <p class="text-sm text-slate-500 py-4">Belum ada pemasukan bulan ini.</p>
      <?php else: ?>
        <div class="divide-y divide-slate-100">
          <?php foreach ($incomeCategories as $item): ?>
            <div class="py-2.5 flex items-center justify-between text-sm">
              <div class="flex items-center gap-2.5">
                <span class="w-2.5 h-2.5 rounded-sm" style="background-color: <?= e($item['color']) ?>"></span>
                <span class="font-medium text-slate-800"><?= e($item['name']) ?></span>
                <span class="text-xs text-slate-400">(<?= (int) $item['count'] ?>x)</span>
              </div>
              <div class="flex items-center gap-3 tabular-nums">
                <span class="text-xs text-slate-500 font-mono"><?= (int) $item['percentage'] ?>%</span>
                <span class="font-semibold text-emerald-700"><?= e(format_rupiah($item['total'], $hideBalances)) ?></span>
              </div>
            </div>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>
    </section>
  </div>

  <!-- Backup & Reset -->
  <section class="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
    <div>
      <h2 class="text-base font-bold text-slate-900">Cadangan &amp; Pulihkan Data</h2>
      <p class="text-xs text-slate-500 mt-0.5">
        Unduh laporan PDF statistik lengkap (ringkasan, grafik tren, dompet, kategori, anggaran, target, tagihan, utang/piutang, dan seluruh transaksi) atau cadangan JSON untuk pemulihan akun.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <button type="button" onclick="window.LandeanApp.confirmDownloadPdf()" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold transition-colors">
        <?= render_svg_icon('file-text', 'w-4 h-4') ?>
        <span>Unduh Backup PDF (Full Statistik)</span>
      </button>

      <a href="<?= e($exportPdfViewUrl) ?>" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-sm font-semibold transition-colors">
        <?= render_svg_icon('printer', 'w-4 h-4') ?>
        <span>Tampilan Cetak PDF (A4)</span>
      </a>

      <a href="<?= e($exportJsonUrl) ?>" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-sm font-semibold transition-colors">
        <?= render_svg_icon('download', 'w-4 h-4') ?>
        <span>Unduh Cadangan JSON</span>
      </a>

      <form id="restore-json-form" method="post" action="index.php" enctype="multipart/form-data" class="inline">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="restore_json" />
        <input type="hidden" name="return_page" value="reports" />
        <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
        <input type="file" id="restore-file-input" name="backup_file" accept="application/json,.json" class="hidden" onchange="window.LandeanApp.confirmRestoreJson(this)" />
        <button type="button" onclick="document.getElementById('restore-file-input').click()" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-sm font-semibold transition-colors">
          <?= render_svg_icon('upload', 'w-4 h-4') ?>
          <span>Pulihkan dari JSON</span>
        </button>
      </form>

      <form
        method="post"
        action="index.php"
        class="js-confirm-form inline"
        data-confirm-variant="danger"
        data-confirm-title="Hapus Semua Data?"
        data-confirm-desc="Seluruh dompet, transaksi, anggaran, target tabungan, tagihan, dan catatan utang akan dihapus bersih. Pastikan Anda sudah mengunduh cadangan JSON jika masih diperlukan."
        data-confirm-label="Ya, Hapus Semua"
      >
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="reset_all" />
        <input type="hidden" name="return_page" value="reports" />
        <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
        <button type="submit" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-sm font-semibold transition-colors">
          <?= render_svg_icon('rotate-ccw', 'w-4 h-4') ?>
          <span>Hapus Semua Data</span>
        </button>
      </form>
    </div>
  </section>
</div>

<script type="application/json" id="php-pdf-report-data"><?= json_safe($pdfPayload) ?></script>
<script src="https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js" defer></script>
<script src="https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.4/dist/jspdf.plugin.autotable.min.js" defer></script>

