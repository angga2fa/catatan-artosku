<?php
declare(strict_types=1);
/** @var array $user */
/** @var array $state */
/** @var string $selectedMonth */
/** @var bool $hideBalances */

$wallets = $state['wallets'];
$categories = $state['categories'];
$transactions = $state['transactions'];
$budgets = $state['budgets'];
$goals = $state['goals'];
$bills = $state['bills'];

$totalBalance = compute_total_balance($wallets);
$summary = compute_monthly_summary($transactions, $selectedMonth);
$dailyCashflow = compute_daily_cashflow($transactions, $selectedMonth);
$expenseBreakdown = compute_category_breakdown($transactions, $categories, $selectedMonth, 'expense');
$budgetStatuses = compute_budget_statuses($budgets, $transactions, $categories, $selectedMonth);

$recentTransactions = array_slice(
    filter_transactions($transactions, ['monthKey' => $selectedMonth]),
    0,
    7
);

$groupedRecent = [];
foreach ($recentTransactions as $tx) {
    $dateKey = (string) ($tx['date'] ?? '');
    if (!isset($groupedRecent[$dateKey])) {
        $groupedRecent[$dateKey] = [
            'label' => get_relative_date_label($dateKey),
            'items' => [],
        ];
    }
    $groupedRecent[$dateKey]['items'][] = $tx;
}

$walletMap = [];
foreach ($wallets as $w) {
    $walletMap[$w['id']] = $w;
}
$categoryMap = [];
foreach ($categories as $c) {
    $categoryMap[$c['id']] = $c;
}

$unpaidBills = array_values(array_filter($bills, static fn($b) => ($b['lastPaidMonth'] ?? '') !== $selectedMonth));
$topGoal = $goals[0] ?? null;

$prevMonth = shift_month_key($selectedMonth, -1);
$nextMonth = shift_month_key($selectedMonth, 1);
$initials = get_user_initials($user['name']);
?>

<div class="space-y-6">
  <!-- User Profile Bar on Dashboard -->
  <section aria-label="Profil Pengguna" class="bg-white border border-slate-200/80 rounded-2xl px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
    <div class="flex items-center gap-3.5 min-w-0">
      <?= render_user_avatar($user, 'w-11 h-11 rounded-xl', 'text-sm', 'bg-emerald-700 text-white') ?>
      <div class="min-w-0">
        <div class="text-sm sm:text-base font-bold text-slate-900 truncate">
          Halo, <?= e($user['name']) ?>
        </div>
        <div class="text-xs text-slate-500 truncate mt-0.5">
          <?= e($user['identifier']) ?> · Akun Aktif
        </div>
      </div>
    </div>

    <button
      type="button"
      onclick="window.LandeanApp.openProfileModal()"
      class="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
    >
      <span class="text-emerald-700"><?= render_svg_icon('user-cog', 'w-4 h-4') ?></span>
      <span class="sm:hidden">Profil</span>
      <span class="hidden sm:inline">Kelola Profil</span>
    </button>
  </section>

  <!-- LandeanFinance Hero Summary Card -->
  <section aria-label="Ringkasan Saldo Utama" class="rounded-2xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 text-white p-6 sm:p-7 shadow-sm">
    <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
      <div class="space-y-3">
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-sm font-medium text-emerald-100">Total Saldo Keseluruhan</span>
          <form method="post" action="index.php" class="inline">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="toggle_privacy" />
            <input type="hidden" name="return_page" value="dashboard" />
            <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
            <button
              type="submit"
              aria-label="<?= $hideBalances ? 'Tampilkan nominal saldo' : 'Sembunyikan nominal saldo' ?>"
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium text-white transition-colors"
            >
              <?= render_svg_icon($hideBalances ? 'eye-off' : 'eye', 'w-3.5 h-3.5') ?>
              <span><?= $hideBalances ? 'Tersembunyi' : 'Sembunyikan' ?></span>
            </button>
          </form>
        </div>

        <div class="text-3xl sm:text-4xl font-bold tracking-tight tabular-nums font-mono">
          <?= e(format_rupiah($totalBalance, $hideBalances)) ?>
        </div>

        <!-- Mobile Month Switcher -->
        <div class="flex lg:hidden items-center gap-2 pt-1">
          <a href="<?= e(build_app_url(['page' => 'dashboard', 'month' => $prevMonth])) ?>" aria-label="Bulan sebelumnya (mobile)" class="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors">
            <?= render_svg_icon('chevron-left', 'w-4 h-4') ?>
          </a>
          <span class="text-sm font-semibold min-w-[130px] text-center">
            <?= e(format_month_label($selectedMonth)) ?>
          </span>
          <a href="<?= e(build_app_url(['page' => 'dashboard', 'month' => $nextMonth])) ?>" aria-label="Bulan berikutnya (mobile)" class="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors">
            <?= render_svg_icon('chevron-right', 'w-4 h-4') ?>
          </a>
        </div>
      </div>

      <div class="flex flex-col gap-4 lg:items-end">
        <div class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onclick="window.LandeanApp.openNewTx('expense')"
            class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-emerald-900 font-semibold text-sm hover:bg-emerald-50 transition-colors shadow-sm whitespace-nowrap shrink-0"
          >
            <?= render_svg_icon('plus', 'w-4 h-4') ?>
            <span>Catat Transaksi</span>
          </button>
          <button
            type="button"
            onclick="window.LandeanApp.openNewTx('transfer')"
            class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
          >
            <?= render_svg_icon('arrow-left-right', 'w-4 h-4') ?>
            <span>Transfer</span>
          </button>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5 w-full lg:w-auto">
          <div class="rounded-xl bg-white/15 px-3.5 py-2.5 min-w-0">
            <div class="flex items-center gap-1.5 text-xs text-emerald-100">
              <span class="text-emerald-300 shrink-0"><?= render_svg_icon('arrow-down-left', 'w-3.5 h-3.5') ?></span>
              <span class="truncate">Pemasukan</span>
            </div>
            <div class="text-sm sm:text-base font-bold tabular-nums mt-0.5 whitespace-nowrap">
              <?= e(format_rupiah($summary['income'], $hideBalances)) ?>
            </div>
          </div>
          <div class="rounded-xl bg-white/15 px-3.5 py-2.5 min-w-0">
            <div class="flex items-center gap-1.5 text-xs text-emerald-100">
              <span class="text-rose-300 shrink-0"><?= render_svg_icon('arrow-up-right', 'w-3.5 h-3.5') ?></span>
              <span class="truncate">Pengeluaran</span>
            </div>
            <div class="text-sm sm:text-base font-bold tabular-nums mt-0.5 whitespace-nowrap">
              <?= e(format_rupiah($summary['expense'], $hideBalances)) ?>
            </div>
          </div>
          <div class="col-span-2 sm:col-span-1 rounded-xl bg-white/15 px-3.5 py-2.5 min-w-0 flex sm:block items-center justify-between">
            <div class="text-xs text-emerald-100 whitespace-nowrap">Selisih Bersih</div>
            <div class="text-sm sm:text-base font-bold tabular-nums sm:mt-0.5 whitespace-nowrap">
              <?= ($summary['net'] >= 0 ? '+' : '') . e(format_rupiah($summary['net'], $hideBalances)) ?>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Dompet & Rekening Strip -->
  <section aria-label="Dompet dan Rekening">
    <div class="flex items-center justify-between mb-3">
      <h2 class="text-base font-bold text-slate-900">Dompet &amp; Rekening</h2>
      <a href="<?= e(build_app_url(['page' => 'wallets', 'month' => $selectedMonth])) ?>" class="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline">
        Kelola Dompet
      </a>
    </div>
    <?php if (count($wallets) === 0): ?>
      <div class="bg-white border border-slate-200/80 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 class="text-sm font-bold text-slate-900">Belum ada dompet atau rekening</h3>
          <p class="text-xs text-slate-500 mt-1">
            Tambahkan dompet tunai, rekening bank, atau e-wallet Anda untuk mulai memantau saldo.
          </p>
        </div>
        <a href="<?= e(build_app_url(['page' => 'wallets', 'month' => $selectedMonth])) ?>" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap self-start sm:self-auto">
          <?= render_svg_icon('plus', 'w-4 h-4') ?>
          <span>Tambah Dompet</span>
        </a>
      </div>
    <?php else: ?>
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <?php foreach ($wallets as $wallet): ?>
          <?php
          $typeLabel = match ($wallet['type'] ?? 'cash') {
              'bank' => 'Rekening Bank',
              'ewallet' => 'Dompet Digital',
              'savings' => 'Tabungan',
              default => 'Tunai',
          };
          ?>
          <a href="<?= e(build_app_url(['page' => 'wallets', 'month' => $selectedMonth])) ?>" class="text-left bg-white border border-slate-200/80 hover:border-slate-300 rounded-2xl p-4 transition-colors flex items-center gap-3.5">
            <span class="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0" style="background-color: <?= e($wallet['color']) ?>">
              <?= render_svg_icon($wallet['icon'] ?? 'wallet', 'w-5 h-5') ?>
            </span>
            <div class="min-w-0 flex-1">
              <div class="text-sm font-semibold text-slate-900 truncate"><?= e($wallet['name']) ?></div>
              <div class="text-xs text-slate-500 mt-0.5">
                <?= e($typeLabel) ?><?= !empty($wallet['accountNumber']) ? ' · ' . e($wallet['accountNumber']) : '' ?>
              </div>
              <div class="text-base font-bold text-slate-900 tabular-nums mt-1">
                <?= e(format_rupiah($wallet['balance'], $hideBalances)) ?>
              </div>
            </div>
          </a>
        <?php endforeach; ?>
      </div>
    <?php endif; ?>
  </section>

  <!-- Charts Row -->
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
    <section class="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h2 class="text-base font-bold text-slate-900">Arus Kas <?= e(format_month_label($selectedMonth)) ?></h2>
          <p class="text-xs text-slate-500 mt-0.5">Perbandingan pemasukan dan pengeluaran per periode tanggal</p>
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
      <?= render_cashflow_bar_chart($dailyCashflow, $hideBalances) ?>
    </section>

    <section class="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5">
      <div class="flex items-center justify-between mb-4">
        <div>
          <h2 class="text-base font-bold text-slate-900">Pengeluaran per Kategori</h2>
          <p class="text-xs text-slate-500 mt-0.5">Distribusi belanja bulan ini</p>
        </div>
        <a href="<?= e(build_app_url(['page' => 'reports', 'month' => $selectedMonth])) ?>" class="text-xs font-semibold text-emerald-700 hover:underline">
          Detail
        </a>
      </div>
      <?= render_category_donut_chart($expenseBreakdown, $summary['expense'], $hideBalances) ?>
    </section>
  </div>

  <!-- Bottom Row: Recent Transactions & Budget/Bill Snapshot -->
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
    <section class="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5">
      <div class="flex items-center justify-between mb-4">
        <div>
          <h2 class="text-base font-bold text-slate-900">Transaksi Terbaru</h2>
          <p class="text-xs text-slate-500 mt-0.5">Klik transaksi untuk mengubah atau menghapus</p>
        </div>
        <a href="<?= e(build_app_url(['page' => 'transactions', 'month' => $selectedMonth])) ?>" class="text-xs font-semibold text-emerald-700 hover:underline">
          Lihat Semua
        </a>
      </div>

      <?php if (count($groupedRecent) === 0): ?>
        <div class="py-10 text-center space-y-3">
          <p class="text-sm text-slate-500">
            Belum ada transaksi tercatat di bulan <?= e(format_month_label($selectedMonth)) ?>.
          </p>
          <button
            type="button"
            onclick="window.LandeanApp.openNewTx('expense')"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors"
          >
            <?= render_svg_icon('plus', 'w-4 h-4') ?>
            <span>Catat Transaksi Pertama</span>
          </button>
        </div>
      <?php else: ?>
        <div class="space-y-4">
          <?php foreach ($groupedRecent as $group): ?>
            <div>
              <div class="text-xs font-semibold text-slate-400 mb-1.5 px-1">
                <?= e($group['label']) ?>
              </div>
              <div class="divide-y divide-slate-100">
                <?php foreach ($group['items'] as $tx): ?>
                  <?php
                  $cat = $categoryMap[$tx['categoryId'] ?? ''] ?? null;
                  $wallet = $walletMap[$tx['walletId'] ?? ''] ?? null;
                  $toWallet = !empty($tx['toWalletId']) ? ($walletMap[$tx['toWalletId']] ?? null) : null;
                  $isIncome = ($tx['type'] ?? '') === 'income';
                  $isTransfer = ($tx['type'] ?? '') === 'transfer';
                  $iconColor = $isTransfer ? '#0284C7' : ($cat['color'] ?? '#64748B');
                  $iconName = $isTransfer ? 'arrow-left-right' : ($cat['icon'] ?? 'more-horizontal');
                  $titleText = ($tx['note'] ?? '') !== '' ? $tx['note'] : ($isTransfer ? 'Transfer Antar Dompet' : ($cat['name'] ?? 'Transaksi'));
                  $subText = $isTransfer
                      ? (($wallet['name'] ?? '-') . ' → ' . ($toWallet['name'] ?? '-'))
                      : (($cat['name'] ?? 'Lainnya') . ' · ' . ($wallet['name'] ?? '-'));
                  ?>
                  <button
                    type="button"
                    data-tx="<?= e(json_safe($tx)) ?>"
                    onclick="window.LandeanApp.openEditTx(JSON.parse(this.dataset.tx))"
                    class="w-full flex items-center justify-between gap-3 py-2.5 px-2 rounded-xl hover:bg-slate-50 transition-colors text-left"
                  >
                    <div class="flex items-center gap-3 min-w-0">
                      <span class="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0" style="background-color: <?= e($iconColor) ?>">
                        <?= render_svg_icon($iconName, 'w-4 h-4') ?>
                      </span>
                      <div class="min-w-0">
                        <div class="text-sm font-semibold text-slate-900 truncate"><?= e($titleText) ?></div>
                        <div class="text-xs text-slate-500 truncate mt-0.5"><?= e($subText) ?></div>
                      </div>
                    </div>
                    <div class="text-sm font-bold tabular-nums shrink-0 <?= $isIncome ? 'text-emerald-700' : ($isTransfer ? 'text-sky-700' : 'text-rose-600') ?>">
                      <?= ($isIncome ? '+' : ($isTransfer ? '' : '-')) . e(format_rupiah($tx['amount'], $hideBalances)) ?>
                    </div>
                  </button>
                <?php endforeach; ?>
              </div>
            </div>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>
    </section>

    <div class="lg:col-span-5 space-y-5">
      <!-- Budget Snapshot -->
      <section class="bg-white border border-slate-200/80 rounded-2xl p-5">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h2 class="text-base font-bold text-slate-900">Pantau Anggaran</h2>
            <p class="text-xs text-slate-500 mt-0.5">Batas belanja kategori bulan ini</p>
          </div>
          <a href="<?= e(build_app_url(['page' => 'budgets', 'month' => $selectedMonth])) ?>" class="text-xs font-semibold text-emerald-700 hover:underline">
            Atur
          </a>
        </div>

        <?php if (count($budgetStatuses) === 0): ?>
          <p class="text-sm text-slate-500 py-4">Belum ada anggaran untuk bulan ini.</p>
        <?php else: ?>
          <div class="space-y-3.5">
            <?php foreach (array_slice($budgetStatuses, 0, 4) as $b): ?>
              <?php
              $barWidth = min(100, (int) $b['percentage']);
              $barColor = $b['status'] === 'exceeded' ? 'bg-rose-600' : ($b['status'] === 'warning' ? 'bg-amber-500' : 'bg-emerald-600');
              $statusLabel = $b['status'] === 'exceeded' ? 'Melebihi Batas' : ($b['status'] === 'warning' ? 'Hampir Habis' : 'Aman');
              $textColor = $b['status'] === 'exceeded' ? 'text-rose-600' : ($b['status'] === 'warning' ? 'text-amber-700' : 'text-emerald-700');
              ?>
              <div class="space-y-1.5">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-semibold text-slate-800"><?= e($b['categoryName']) ?></span>
                  <span class="font-semibold <?= $textColor ?>"><?= e($statusLabel) ?> (<?= (int) $b['percentage'] ?>%)</span>
                </div>
                <div class="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div class="h-full rounded-full <?= $barColor ?>" style="width: <?= $barWidth ?>%"></div>
                </div>
                <div class="flex justify-between text-[11px] text-slate-500 tabular-nums">
                  <span>Terpakai <?= e(format_rupiah($b['spent'], $hideBalances)) ?></span>
                  <span>Batas <?= e(format_rupiah($b['budget']['limit'], $hideBalances)) ?></span>
                </div>
              </div>
            <?php endforeach; ?>
          </div>
        <?php endif; ?>
      </section>

      <!-- Unpaid Bills / Top Goal -->
      <section class="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="text-base font-bold text-slate-900">Tagihan &amp; Target</h2>
          <a href="<?= e(build_app_url(['page' => 'bills', 'month' => $selectedMonth])) ?>" class="text-xs font-semibold text-emerald-700 hover:underline">
            Lihat Tagihan
          </a>
        </div>

        <?php if (count($bills) === 0): ?>
          <p class="text-xs text-slate-500">Belum ada pengingat tagihan rutin yang ditambahkan.</p>
        <?php elseif (count($unpaidBills) > 0): ?>
          <div class="divide-y divide-slate-100">
            <?php foreach (array_slice($unpaidBills, 0, 2) as $bill): ?>
              <?php
              $billWalletName = $walletMap[$bill['walletId'] ?? '']['name'] ?? '-';
              $billAmtFmt = format_rupiah($bill['amount'], $hideBalances);
              ?>
              <div class="py-2.5 flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <div class="text-sm font-semibold text-slate-900 truncate"><?= e($bill['name']) ?></div>
                  <div class="text-xs text-slate-500 tabular-nums">
                    Jatuh tempo tgl <?= (int) $bill['dueDay'] ?> · <?= e($billAmtFmt) ?>
                  </div>
                </div>
                <form
                  method="post"
                  action="index.php"
                  class="js-confirm-form shrink-0"
                  data-confirm-variant="primary"
                  data-confirm-title="Catat Pembayaran Tagihan?"
                  data-confirm-desc="<?= e('Bayar tagihan "' . $bill['name'] . '" sebesar ' . $billAmtFmt . ' dari dompet ' . $billWalletName . '? Transaksi pengeluaran akan dicatat otomatis.') ?>"
                  data-confirm-label="Ya, Catat Bayar"
                >
                  <?= csrf_field() ?>
                  <input type="hidden" name="action" value="pay_bill" />
                  <input type="hidden" name="return_page" value="dashboard" />
                  <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                  <input type="hidden" name="bill_id" value="<?= e($bill['id']) ?>" />
                  <button type="submit" class="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold transition-colors whitespace-nowrap">
                    Catat Bayar
                  </button>
                </form>
              </div>
            <?php endforeach; ?>
          </div>
        <?php else: ?>
          <p class="text-xs text-emerald-700 font-medium">Semua tagihan rutin bulan ini sudah terbayar.</p>
        <?php endif; ?>

        <?php if ($topGoal !== null): ?>
          <?php $goalPct = min(100, (int) round(($topGoal['currentAmount'] / max(1, $topGoal['targetAmount'])) * 100)); ?>
          <div class="pt-3 border-t border-slate-100 space-y-1.5">
            <div class="flex items-center justify-between text-xs">
              <span class="font-semibold text-slate-800">Target: <?= e($topGoal['name']) ?></span>
              <span class="font-semibold text-emerald-700 tabular-nums"><?= $goalPct ?>%</span>
            </div>
            <div class="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div class="h-full rounded-full bg-emerald-600" style="width: <?= $goalPct ?>%"></div>
            </div>
            <div class="text-[11px] text-slate-500 tabular-nums">
              <?= e(format_rupiah($topGoal['currentAmount'], $hideBalances)) ?> dari <?= e(format_rupiah($topGoal['targetAmount'], $hideBalances)) ?>
            </div>
          </div>
        <?php endif; ?>
      </section>
    </div>
  </div>
</div>
