<?php
declare(strict_types=1);
/** @var array $state */
/** @var string $selectedMonth */
/** @var bool $hideBalances */

$budgets = $state['budgets'];
$goals = $state['goals'];
$categories = $state['categories'];
$transactions = $state['transactions'];
$wallets = $state['wallets'];

$expenseCategories = array_values(array_filter($categories, static fn($c) => ($c['type'] ?? '') === 'expense'));
$statuses = compute_budget_statuses($budgets, $transactions, $categories, $selectedMonth);

$totalBudgetLimit = 0;
$totalBudgetSpent = 0;
foreach ($statuses as $b) {
    $totalBudgetLimit += (int) $b['budget']['limit'];
    $totalBudgetSpent += (int) $b['spent'];
}
?>

<div class="space-y-8">
  <!-- Anggaran Bulanan -->
  <section class="space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-slate-900">Anggaran <?= e(format_month_label($selectedMonth)) ?></h1>
        <p class="text-sm text-slate-500 tabular-nums">
          Total terpakai <?= e(format_rupiah($totalBudgetSpent, $hideBalances)) ?> dari batas <?= e(format_rupiah($totalBudgetLimit, $hideBalances)) ?>
        </p>
      </div>
      <button type="button" onclick="window.LandeanApp.openBudgetModal()" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold transition-colors whitespace-nowrap self-start sm:self-auto">
        <?= render_svg_icon('plus', 'w-4 h-4') ?>
        <span>Atur Anggaran</span>
      </button>
    </div>

    <?php if (count($statuses) === 0): ?>
      <div class="bg-white border border-slate-200/80 rounded-2xl p-8 text-center space-y-3">
        <p class="text-sm text-slate-500">Belum ada batas anggaran untuk bulan <?= e(format_month_label($selectedMonth)) ?>.</p>
        <button type="button" onclick="window.LandeanApp.openBudgetModal()" class="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800">
          Buat Anggaran Pertama
        </button>
      </div>
    <?php else: ?>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <?php foreach ($statuses as $b): ?>
          <?php
          $barColor = $b['status'] === 'exceeded' ? 'bg-rose-600' : ($b['status'] === 'warning' ? 'bg-amber-500' : 'bg-emerald-600');
          $statusText = $b['status'] === 'exceeded' ? 'Melebihi Batas' : ($b['status'] === 'warning' ? 'Hampir Habis' : 'Aman');
          $textColor = $b['status'] === 'exceeded' ? 'text-rose-600' : ($b['status'] === 'warning' ? 'text-amber-700' : 'text-emerald-700');
          ?>
          <div class="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-3">
                <span class="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0" style="background-color: <?= e($b['categoryColor']) ?>">
                  <?= render_svg_icon($b['categoryIcon'], 'w-4 h-4') ?>
                </span>
                <div>
                  <h2 class="text-sm font-bold text-slate-900"><?= e($b['categoryName']) ?></h2>
                  <div class="text-xs font-semibold <?= $textColor ?>">
                    <?= e($statusText) ?> · <?= (int) $b['percentage'] ?>% terpakai
                  </div>
                </div>
              </div>

              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  data-cat-id="<?= e($b['budget']['categoryId']) ?>"
                  data-limit="<?= (int) $b['budget']['limit'] ?>"
                  onclick="window.LandeanApp.openBudgetModal(this.dataset.catId, this.dataset.limit)"
                  class="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Ubah
                </button>
                <form
                  method="post"
                  action="index.php"
                  class="js-confirm-form inline"
                  data-confirm-variant="danger"
                  data-confirm-title="Hapus Anggaran?"
                  data-confirm-desc="<?= e('Anda yakin ingin menghapus batas anggaran untuk kategori "' . $b['categoryName'] . '"?') ?>"
                  data-confirm-label="Ya, Hapus"
                >
                  <?= csrf_field() ?>
                  <input type="hidden" name="action" value="delete_budget" />
                  <input type="hidden" name="return_page" value="budgets" />
                  <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                  <input type="hidden" name="budget_id" value="<?= e($b['budget']['id']) ?>" />
                  <button type="submit" aria-label="Hapus anggaran <?= e($b['categoryName']) ?>" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                    <?= render_svg_icon('trash', 'w-4 h-4') ?>
                  </button>
                </form>
              </div>
            </div>

            <div class="h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div class="h-full rounded-full <?= $barColor ?>" style="width: <?= min(100, (int) $b['percentage']) ?>%"></div>
            </div>

            <div class="flex items-center justify-between text-xs text-slate-500 tabular-nums">
              <span>Terpakai: <?= e(format_rupiah($b['spent'], $hideBalances)) ?></span>
              <span>
                <?= $b['remaining'] >= 0
                  ? 'Sisa ' . e(format_rupiah($b['remaining'], $hideBalances))
                  : 'Lebih ' . e(format_rupiah(abs($b['remaining']), $hideBalances)) ?>
              </span>
            </div>
          </div>
        <?php endforeach; ?>
      </div>
    <?php endif; ?>
  </section>

  <!-- Target Tabungan -->
  <section class="space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Target Tabungan</h2>
        <p class="text-sm text-slate-500">Sisihkan dana secara berkala untuk rencana keuangan Anda</p>
      </div>
      <button type="button" onclick="window.LandeanApp.openGoalModal()" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-sm font-semibold transition-colors whitespace-nowrap self-start sm:self-auto">
        <?= render_svg_icon('plus', 'w-4 h-4') ?>
        <span>Tambah Target</span>
      </button>
    </div>

    <?php if (count($goals) === 0): ?>
      <div class="bg-white border border-slate-200/80 rounded-2xl p-8 text-center space-y-3">
        <p class="text-sm text-slate-500">Belum ada target tabungan yang dibuat.</p>
        <button type="button" onclick="window.LandeanApp.openGoalModal()" class="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800">
          Buat Target Pertama
        </button>
      </div>
    <?php else: ?>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <?php foreach ($goals as $goal): ?>
          <?php
          $pct = min(100, (int) round(($goal['currentAmount'] / max(1, $goal['targetAmount'])) * 100));
          $remaining = max(0, $goal['targetAmount'] - $goal['currentAmount']);
          ?>
          <div class="bg-white border border-slate-200/80 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="text-base font-bold text-slate-900"><?= e($goal['name']) ?></h3>
                <p class="text-xs text-slate-500 mt-0.5">Target tanggal <?= e(format_date_id($goal['deadline'])) ?></p>
              </div>
              <form
                method="post"
                action="index.php"
                class="js-confirm-form inline"
                data-confirm-variant="danger"
                data-confirm-title="Hapus Target Tabungan?"
                data-confirm-desc="<?= e('Anda yakin ingin menghapus target tabungan "' . $goal['name'] . '"?') ?>"
                data-confirm-label="Ya, Hapus"
              >
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="delete_goal" />
                <input type="hidden" name="return_page" value="budgets" />
                <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                <input type="hidden" name="goal_id" value="<?= e($goal['id']) ?>" />
                <button type="submit" aria-label="Hapus target <?= e($goal['name']) ?>" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                  <?= render_svg_icon('trash', 'w-4 h-4') ?>
                </button>
              </form>
            </div>

            <div class="space-y-2">
              <div class="flex items-baseline justify-between text-xs tabular-nums">
                <span class="font-bold text-slate-900 text-sm"><?= e(format_rupiah($goal['currentAmount'], $hideBalances)) ?></span>
                <span class="font-semibold text-emerald-700"><?= $pct ?>%</span>
              </div>
              <div class="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div class="h-full rounded-full" style="width: <?= $pct ?>%; background-color: <?= e($goal['color']) ?>"></div>
              </div>
              <div class="text-xs text-slate-500 tabular-nums">
                <?= $remaining === 0
                  ? 'Target tercapai!'
                  : 'Kurang ' . e(format_rupiah($remaining, $hideBalances)) . ' dari ' . e(format_rupiah($goal['targetAmount'], $hideBalances)) ?>
              </div>
            </div>

            <button
              type="button"
              data-goal-id="<?= e($goal['id']) ?>"
              data-goal-name="<?= e($goal['name']) ?>"
              onclick="window.LandeanApp.openDepositModal(this.dataset.goalId, this.dataset.goalName)"
              class="w-full py-2 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold transition-colors"
            >
              + Setor Tabungan
            </button>
          </div>
        <?php endforeach; ?>
      </div>
    <?php endif; ?>
  </section>
</div>

<!-- Budget Modal -->
<div id="budget-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
  <div class="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl">
    <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100">
      <h2 class="text-lg font-bold text-slate-900">Atur Anggaran Kategori</h2>
      <button type="button" onclick="window.LandeanApp.closeModal('budget-modal')" aria-label="Tutup modal anggaran" class="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100">
        <?= render_svg_icon('x', 'w-5 h-5') ?>
      </button>
    </div>
    <form method="post" action="index.php" class="p-6 space-y-4 js-confirm-form" data-confirm-variant="primary" data-confirm-title="Simpan Batas Anggaran?" data-confirm-label="Ya, Simpan Anggaran" data-confirm-dynamic="budget" data-month-label="<?= e(format_month_label($selectedMonth)) ?>">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="save_budget" />
      <input type="hidden" name="return_page" value="budgets" />
      <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
      <div>
        <label for="bud-cat" class="block text-xs font-semibold text-slate-600 mb-1.5">Kategori Pengeluaran</label>
        <select id="bud-cat" name="category_id" class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white">
          <?php foreach ($expenseCategories as $c): ?>
            <option value="<?= e($c['id']) ?>"><?= e($c['name']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div>
        <label for="bud-limit" class="block text-xs font-semibold text-slate-600 mb-1.5">Batas Maksimal Bulan Ini (Rp)</label>
        <input id="bud-limit" name="limit" type="number" min="1" value="1000000" required class="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-xl" />
      </div>
      <div class="flex justify-end gap-2.5 pt-2">
        <button type="button" onclick="window.LandeanApp.closeModal('budget-modal')" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Batal</button>
        <button type="submit" class="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800">Simpan Anggaran</button>
      </div>
    </form>
  </div>
</div>

<!-- New Goal Modal -->
<div id="goal-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
  <div class="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl">
    <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100">
      <h2 class="text-lg font-bold text-slate-900">Tambah Target Tabungan</h2>
      <button type="button" onclick="window.LandeanApp.closeModal('goal-modal')" aria-label="Tutup modal target" class="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100">
        <?= render_svg_icon('x', 'w-5 h-5') ?>
      </button>
    </div>
    <form method="post" action="index.php" class="p-6 space-y-4 js-confirm-form" data-confirm-variant="primary" data-confirm-title="Buat Target Tabungan Baru?" data-confirm-label="Ya, Buat Target" data-confirm-dynamic="goal">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="add_goal" />
      <input type="hidden" name="return_page" value="budgets" />
      <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
      <div>
        <label for="goal-name" class="block text-xs font-semibold text-slate-600 mb-1.5">Nama Target</label>
        <input id="goal-name" name="name" type="text" placeholder="Contoh: Dana Pendidikan Anak" required class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label for="goal-target" class="block text-xs font-semibold text-slate-600 mb-1.5">Target Nominal (Rp)</label>
          <input id="goal-target" name="target_amount" type="number" min="1" required class="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-xl" />
        </div>
        <div>
          <label for="goal-current" class="block text-xs font-semibold text-slate-600 mb-1.5">Dana Awal (Rp)</label>
          <input id="goal-current" name="current_amount" type="number" min="0" value="0" class="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-xl" />
        </div>
      </div>
      <div>
        <label for="goal-date" class="block text-xs font-semibold text-slate-600 mb-1.5">Tanggal Target</label>
        <input id="goal-date" name="deadline" type="date" value="2027-06-01" required class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl" />
      </div>
      <div class="flex justify-end gap-2.5 pt-2">
        <button type="button" onclick="window.LandeanApp.closeModal('goal-modal')" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Batal</button>
        <button type="submit" class="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800">Buat Target</button>
      </div>
    </form>
  </div>
</div>

<!-- Deposit Modal -->
<div id="deposit-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
  <div class="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl">
    <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100">
      <h2 id="deposit-modal-title" class="text-lg font-bold text-slate-900">Setor ke Target</h2>
      <button type="button" onclick="window.LandeanApp.closeModal('deposit-modal')" aria-label="Tutup modal setor" class="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100">
        <?= render_svg_icon('x', 'w-5 h-5') ?>
      </button>
    </div>
    <form method="post" action="index.php" class="p-6 space-y-4 js-confirm-form" data-confirm-variant="primary" data-confirm-title="Setor ke Target Tabungan?" data-confirm-label="Ya, Setor Sekarang" data-confirm-dynamic="deposit">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="deposit_goal" />
      <input type="hidden" name="return_page" value="budgets" />
      <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
      <input type="hidden" name="goal_id" id="dep-goal-id" value="" />
      <input type="hidden" id="dep-goal-name" value="" />
      <div>
        <label for="dep-amount" class="block text-xs font-semibold text-slate-600 mb-1.5">Nominal Setoran (Rp)</label>
        <input id="dep-amount" name="amount" type="number" min="1" value="500000" required class="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-xl" />
      </div>
      <div>
        <label for="dep-wallet" class="block text-xs font-semibold text-slate-600 mb-1.5">Ambil dari Dompet</label>
        <select id="dep-wallet" name="wallet_id" required class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white">
          <?php if (count($wallets) === 0): ?>
            <option value="">Belum ada dompet (tambah di menu Dompet)</option>
          <?php else: ?>
            <?php foreach ($wallets as $w): ?>
              <option value="<?= e($w['id']) ?>"><?= e($w['name']) ?></option>
            <?php endforeach; ?>
          <?php endif; ?>
        </select>
      </div>
      <div class="flex justify-end gap-2.5 pt-2">
        <button type="button" onclick="window.LandeanApp.closeModal('deposit-modal')" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Batal</button>
        <button type="submit" class="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800">Setor Sekarang</button>
      </div>
    </form>
  </div>
</div>
