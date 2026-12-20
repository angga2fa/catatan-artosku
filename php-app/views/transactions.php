<?php
declare(strict_types=1);
/** @var array $state */
/** @var string $selectedMonth */
/** @var bool $hideBalances */

$transactions = $state['transactions'];
$wallets = $state['wallets'];
$categories = $state['categories'];

$search = (string) ($_GET['search'] ?? '');
$typeFilter = (string) ($_GET['type'] ?? 'all');
if (!in_array($typeFilter, ['all', 'expense', 'income', 'transfer'], true)) {
    $typeFilter = 'all';
}
$walletFilter = (string) ($_GET['wallet'] ?? 'all');
$categoryFilter = (string) ($_GET['category'] ?? 'all');
$monthFilter = (string) ($_GET['fmonth'] ?? $selectedMonth);
if ($monthFilter !== 'all' && !is_valid_month_key($monthFilter)) {
    $monthFilter = $selectedMonth;
}

$monthKeys = [$selectedMonth => true];
foreach ($transactions as $tx) {
    $mk = get_month_key((string) ($tx['date'] ?? ''));
    if (is_valid_month_key($mk)) {
        $monthKeys[$mk] = true;
    }
}
$monthOptions = array_keys($monthKeys);
rsort($monthOptions);

$filtered = filter_transactions($transactions, [
    'search' => $search,
    'type' => $typeFilter,
    'walletId' => $walletFilter,
    'categoryId' => $categoryFilter,
    'monthKey' => $monthFilter,
]);

$totalIncome = 0;
$totalExpense = 0;
foreach ($filtered as $tx) {
    if (($tx['type'] ?? '') === 'income') {
        $totalIncome += (int) $tx['amount'];
    } elseif (($tx['type'] ?? '') === 'expense') {
        $totalExpense += (int) $tx['amount'];
    }
}

$walletMap = [];
foreach ($wallets as $w) {
    $walletMap[$w['id']] = $w;
}
$categoryMap = [];
foreach ($categories as $c) {
    $categoryMap[$c['id']] = $c;
}

$exportCsvUrl = build_app_url([
    'export' => 'csv',
    'month' => $selectedMonth,
    'fmonth' => $monthFilter,
    'type' => $typeFilter,
    'wallet' => $walletFilter,
    'category' => $categoryFilter,
    'search' => $search,
]);
?>

<div class="space-y-5">
  <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
    <div>
      <h1 class="text-xl font-bold text-slate-900">Riwayat Transaksi</h1>
      <p class="text-sm text-slate-500">Cari, saring, ubah, atau ekspor catatan pemasukan dan pengeluaran</p>
    </div>
    <div class="flex flex-wrap items-center gap-2.5">
      <button type="button" onclick="window.LandeanApp.openCategoryModal('expense')" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors whitespace-nowrap">
        <span class="text-emerald-700"><?= render_svg_icon('tags', 'w-4 h-4') ?></span>
        <span>Kelola Kategori</span>
      </button>
      <a href="<?= e($exportCsvUrl) ?>" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors whitespace-nowrap">
        <?= render_svg_icon('download', 'w-4 h-4') ?>
        <span>Ekspor CSV</span>
      </a>
      <button type="button" onclick="window.LandeanApp.openNewTx('expense')" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold transition-colors whitespace-nowrap">
        <?= render_svg_icon('plus', 'w-4 h-4') ?>
        <span>Catat Baru</span>
      </button>
    </div>
  </div>

  <!-- Filters Toolbar -->
  <form method="get" action="index.php" class="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-3.5">
    <input type="hidden" name="page" value="transactions" />
    <input type="hidden" name="month" value="<?= e($selectedMonth) ?>" />
    <input type="hidden" name="type" id="tx-filter-type" value="<?= e($typeFilter) ?>" />

    <div class="flex flex-col lg:flex-row gap-3">
      <div class="relative flex-1">
        <span class="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
          <?= render_svg_icon('search', 'w-4 h-4') ?>
        </span>
        <input
          type="search"
          name="search"
          aria-label="Cari catatan transaksi"
          placeholder="Cari catatan transaksi (mis. Gaji, Kopi, Listrik)..."
          value="<?= e($search) ?>"
          class="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
        />
      </div>

      <!-- Segmented Type Filter -->
      <div class="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0 overflow-x-auto">
        <?php foreach (['all' => 'Semua', 'expense' => 'Pengeluaran', 'income' => 'Pemasukan', 'transfer' => 'Transfer'] as $val => $label): ?>
          <button
            type="submit"
            onclick="document.getElementById('tx-filter-type').value='<?= e($val) ?>'"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap <?= $typeFilter === $val ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900' ?>"
          >
            <?= e($label) ?>
          </button>
        <?php endforeach; ?>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <label for="filter-month" class="sr-only">Filter Bulan</label>
        <select id="filter-month" name="fmonth" onchange="this.form.submit()" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-700 font-medium">
          <option value="all" <?= $monthFilter === 'all' ? 'selected' : '' ?>>Semua Bulan</option>
          <?php foreach ($monthOptions as $m): ?>
            <option value="<?= e($m) ?>" <?= $monthFilter === $m ? 'selected' : '' ?>><?= e(format_month_label($m)) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div>
        <label for="filter-wallet" class="sr-only">Filter Dompet</label>
        <select id="filter-wallet" name="wallet" onchange="this.form.submit()" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-700 font-medium">
          <option value="all" <?= $walletFilter === 'all' ? 'selected' : '' ?>>Semua Dompet</option>
          <?php foreach ($wallets as $w): ?>
            <option value="<?= e($w['id']) ?>" <?= $walletFilter === $w['id'] ? 'selected' : '' ?>><?= e($w['name']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div>
        <label for="filter-category" class="sr-only">Filter Kategori</label>
        <select id="filter-category" name="category" onchange="this.form.submit()" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-700 font-medium">
          <option value="all" <?= $categoryFilter === 'all' ? 'selected' : '' ?>>Semua Kategori</option>
          <?php foreach ($categories as $c): ?>
            <option value="<?= e($c['id']) ?>" <?= $categoryFilter === $c['id'] ? 'selected' : '' ?>><?= e($c['name']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
      <span class="text-slate-500 font-medium">Menampilkan <?= count($filtered) ?> transaksi</span>
      <div class="flex flex-wrap items-center gap-4 tabular-nums">
        <span class="text-emerald-700 font-semibold">Pemasukan: <?= e(format_rupiah($totalIncome, $hideBalances)) ?></span>
        <span class="text-rose-600 font-semibold">Pengeluaran: <?= e(format_rupiah($totalExpense, $hideBalances)) ?></span>
      </div>
    </div>
  </form>

  <!-- Transactions List -->
  <div class="bg-white border border-slate-200/80 rounded-2xl overflow-hidden">
    <?php if (count($filtered) === 0): ?>
      <div class="py-14 px-6 text-center space-y-3">
        <p class="text-sm font-medium text-slate-600">Tidak ada transaksi yang cocok dengan filter saat ini.</p>
        <a href="<?= e(build_app_url(['page' => 'transactions', 'month' => $selectedMonth, 'fmonth' => 'all'])) ?>" class="inline-block px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
          Reset Filter
        </a>
      </div>
    <?php else: ?>
      <div class="divide-y divide-slate-100">
        <?php foreach ($filtered as $tx): ?>
          <?php
          $cat = $categoryMap[$tx['categoryId'] ?? ''] ?? null;
          $wallet = $walletMap[$tx['walletId'] ?? ''] ?? null;
          $toWallet = !empty($tx['toWalletId']) ? ($walletMap[$tx['toWalletId']] ?? null) : null;
          $isIncome = ($tx['type'] ?? '') === 'income';
          $isTransfer = ($tx['type'] ?? '') === 'transfer';
          $iconColor = $isTransfer ? '#0284C7' : ($cat['color'] ?? '#64748B');
          $iconName = $isTransfer ? 'arrow-left-right' : ($cat['icon'] ?? 'more-horizontal');
          $titleText = ($tx['note'] ?? '') !== '' ? $tx['note'] : ($isTransfer ? 'Transfer Antar Dompet' : ($cat['name'] ?? 'Transaksi'));
          $amountText = format_rupiah($tx['amount'], $hideBalances);
          ?>
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors">
            <div class="flex items-center gap-3.5 min-w-0">
              <span class="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0" style="background-color: <?= e($iconColor) ?>">
                <?= render_svg_icon($iconName, 'w-4 h-4') ?>
              </span>
              <div class="min-w-0">
                <div class="text-sm font-semibold text-slate-900 truncate"><?= e($titleText) ?></div>
                <div class="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span><?= e(get_relative_date_label($tx['date'])) ?></span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <?= $isTransfer
                      ? e('Transfer: ' . ($wallet['name'] ?? '-') . ' → ' . ($toWallet['name'] ?? '-'))
                      : e(($cat['name'] ?? '-') . ' · ' . ($wallet['name'] ?? '-')) ?>
                  </span>
                </div>
              </div>
            </div>

            <div class="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-[52px] sm:pl-0">
              <span class="text-sm font-bold tabular-nums font-mono <?= $isIncome ? 'text-emerald-700' : ($isTransfer ? 'text-sky-700' : 'text-rose-600') ?>">
                <?= ($isIncome ? '+' : ($isTransfer ? '' : '-')) . e($amountText) ?>
              </span>

              <div class="flex items-center gap-1">
                <button
                  type="button"
                  data-tx="<?= e(json_safe($tx)) ?>"
                  onclick="window.LandeanApp.openEditTx(JSON.parse(this.dataset.tx))"
                  aria-label="Ubah transaksi"
                  class="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                >
                  <?= render_svg_icon('pencil', 'w-4 h-4') ?>
                </button>

                <form
                  method="post"
                  action="index.php"
                  class="js-confirm-form inline"
                  data-confirm-variant="danger"
                  data-confirm-title="Hapus Transaksi?"
                  data-confirm-desc="<?= e('Anda yakin ingin menghapus transaksi "' . $titleText . '" sebesar ' . $amountText . '? Saldo dompet terkait akan diperbarui otomatis.') ?>"
                  data-confirm-label="Ya, Hapus"
                >
                  <?= csrf_field() ?>
                  <input type="hidden" name="action" value="delete_tx" />
                  <input type="hidden" name="return_page" value="transactions" />
                  <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                  <input type="hidden" name="tx_id" value="<?= e($tx['id']) ?>" />
                  <button type="submit" aria-label="Hapus transaksi" class="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors">
                    <?= render_svg_icon('trash', 'w-4 h-4') ?>
                  </button>
                </form>
              </div>
            </div>
          </div>
        <?php endforeach; ?>
      </div>
    <?php endif; ?>
  </div>
</div>
