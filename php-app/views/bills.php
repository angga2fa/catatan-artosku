<?php
declare(strict_types=1);
/** @var array $state */
/** @var string $selectedMonth */
/** @var bool $hideBalances */

$bills = $state['bills'];
$debts = $state['debts'];
$categories = $state['categories'];
$wallets = $state['wallets'];

$expenseCategories = array_values(array_filter($categories, static fn($c) => ($c['type'] ?? '') === 'expense'));
$walletMap = [];
foreach ($wallets as $w) {
    $walletMap[$w['id']] = $w['name'];
}

$totalDebt = 0;
$totalReceivable = 0;
foreach ($debts as $d) {
    if (!empty($d['isPaid'])) {
        continue;
    }
    if (($d['kind'] ?? 'debt') === 'debt') {
        $totalDebt += (int) $d['amount'];
    } else {
        $totalReceivable += (int) $d['amount'];
    }
}
?>

<div class="space-y-8">
  <!-- Tagihan Rutin -->
  <section class="space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-slate-900">Tagihan Rutin (<?= e(format_month_label($selectedMonth)) ?>)</h1>
        <p class="text-sm text-slate-500">Bayar tagihan bulanan dengan satu klik, otomatis tercatat ke transaksi dan dompet</p>
      </div>
      <button type="button" onclick="window.LandeanApp.openModal('bill-modal')" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold transition-colors whitespace-nowrap self-start sm:self-auto">
        <?= render_svg_icon('plus', 'w-4 h-4') ?>
        <span>Tambah Tagihan</span>
      </button>
    </div>

    <div class="bg-white border border-slate-200/80 rounded-2xl divide-y divide-slate-100">
      <?php if (count($bills) === 0): ?>
        <div class="p-8 text-center text-sm text-slate-500">Belum ada pengingat tagihan rutin.</div>
      <?php else: ?>
        <?php foreach ($bills as $bill): ?>
          <?php
          $isPaidThisMonth = ($bill['lastPaidMonth'] ?? '') === $selectedMonth;
          $billWalletName = $walletMap[$bill['walletId'] ?? ''] ?? '-';
          $billAmtText = format_rupiah($bill['amount'], $hideBalances);
          ?>
          <div class="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="text-sm font-bold text-slate-900"><?= e($bill['name']) ?></div>
              <div class="text-xs text-slate-500 mt-0.5 tabular-nums">
                Jatuh tempo setiap tanggal <?= (int) $bill['dueDay'] ?> · Dompet <?= e($billWalletName) ?>
              </div>
            </div>

            <div class="flex items-center justify-between sm:justify-end gap-3">
              <span class="text-sm font-bold font-mono tabular-nums text-slate-900"><?= e($billAmtText) ?></span>

              <?php if ($isPaidThisMonth): ?>
                <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <?= render_svg_icon('check-circle', 'w-4 h-4') ?>
                  <span>Lunas Bulan Ini</span>
                </span>
              <?php else: ?>
                <form
                  method="post"
                  action="index.php"
                  class="js-confirm-form inline"
                  data-confirm-variant="primary"
                  data-confirm-title="Catat Pembayaran Tagihan?"
                  data-confirm-desc="<?= e('Bayar tagihan "' . $bill['name'] . '" sebesar ' . $billAmtText . ' dari dompet ' . $billWalletName . '? Transaksi pengeluaran akan dicatat otomatis.') ?>"
                  data-confirm-label="Ya, Catat Bayar"
                >
                  <?= csrf_field() ?>
                  <input type="hidden" name="action" value="pay_bill" />
                  <input type="hidden" name="return_page" value="bills" />
                  <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                  <input type="hidden" name="bill_id" value="<?= e($bill['id']) ?>" />
                  <button type="submit" class="px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-semibold transition-colors whitespace-nowrap">
                    Catat Bayar
                  </button>
                </form>
              <?php endif; ?>

              <form
                method="post"
                action="index.php"
                class="js-confirm-form inline"
                data-confirm-variant="danger"
                data-confirm-title="Hapus Tagihan Rutin?"
                data-confirm-desc="<?= e('Anda yakin ingin menghapus pengingat tagihan "' . $bill['name'] . '"?') ?>"
                data-confirm-label="Ya, Hapus"
              >
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="delete_bill" />
                <input type="hidden" name="return_page" value="bills" />
                <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                <input type="hidden" name="bill_id" value="<?= e($bill['id']) ?>" />
                <button type="submit" aria-label="Hapus tagihan <?= e($bill['name']) ?>" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                  <?= render_svg_icon('trash', 'w-4 h-4') ?>
                </button>
              </form>
            </div>
          </div>
        <?php endforeach; ?>
      <?php endif; ?>
    </div>
  </section>

  <!-- Utang & Piutang -->
  <section class="space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Catatan Utang &amp; Piutang</h2>
        <p class="text-sm text-slate-500 tabular-nums">
          Utang belum lunas: <strong class="text-rose-600"><?= e(format_rupiah($totalDebt, $hideBalances)) ?></strong>
          ·
          Piutang (akan diterima): <strong class="text-emerald-700"><?= e(format_rupiah($totalReceivable, $hideBalances)) ?></strong>
        </p>
      </div>
      <button type="button" onclick="window.LandeanApp.openModal('debt-modal')" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-sm font-semibold transition-colors whitespace-nowrap self-start sm:self-auto">
        <?= render_svg_icon('plus', 'w-4 h-4') ?>
        <span>Catat Utang / Piutang</span>
      </button>
    </div>

    <div class="bg-white border border-slate-200/80 rounded-2xl divide-y divide-slate-100">
      <?php if (count($debts) === 0): ?>
        <div class="p-8 text-center text-sm text-slate-500">Tidak ada catatan utang atau piutang.</div>
      <?php else: ?>
        <?php foreach ($debts as $item): ?>
          <?php
          $isPaid = !empty($item['isPaid']);
          $isDebt = ($item['kind'] ?? 'debt') === 'debt';
          $amtText = format_rupiah($item['amount'], $hideBalances);
          ?>
          <div class="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="text-sm font-bold text-slate-900"><?= e($item['personName']) ?></span>
                <span class="text-xs text-slate-400" aria-hidden="true">·</span>
                <span class="text-xs font-semibold <?= $isDebt ? 'text-rose-600' : 'text-emerald-700' ?>">
                  <?= $isDebt ? 'Utang Saya' : 'Piutang (Dipinjam)' ?>
                </span>
              </div>
              <div class="text-xs text-slate-500 mt-0.5">
                Jatuh tempo <?= e(format_date_id($item['dueDate'])) ?><?= !empty($item['note']) ? ' · ' . e($item['note']) : '' ?>
              </div>
            </div>

            <div class="flex items-center justify-between sm:justify-end gap-3">
              <span class="text-sm font-bold font-mono tabular-nums <?= $isPaid ? 'text-slate-400 line-through' : ($isDebt ? 'text-rose-600' : 'text-emerald-700') ?>">
                <?= e($amtText) ?>
              </span>

              <form
                method="post"
                action="index.php"
                class="js-confirm-form inline"
                data-confirm-variant="primary"
                data-confirm-title="<?= $isPaid ? 'Batalkan Status Lunas?' : 'Tandai Sudah Lunas?' ?>"
                data-confirm-desc="<?= e(($isPaid ? 'Kembalikan status catatan' : 'Tandai lunas catatan') . ' atas nama "' . $item['personName'] . '" sebesar ' . $amtText . '?') ?>"
                data-confirm-label="Ya, Ubah Status"
              >
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="toggle_debt" />
                <input type="hidden" name="return_page" value="bills" />
                <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                <input type="hidden" name="debt_id" value="<?= e($item['id']) ?>" />
                <button type="submit" class="px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap <?= $isPaid ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100' ?>">
                  <?= $isPaid ? 'Lunas (Batal?)' : 'Tandai Lunas' ?>
                </button>
              </form>

              <form
                method="post"
                action="index.php"
                class="js-confirm-form inline"
                data-confirm-variant="danger"
                data-confirm-title="Hapus Catatan Utang/Piutang?"
                data-confirm-desc="<?= e('Anda yakin ingin menghapus catatan utang/piutang atas nama "' . $item['personName'] . '"?') ?>"
                data-confirm-label="Ya, Hapus"
              >
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="delete_debt" />
                <input type="hidden" name="return_page" value="bills" />
                <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                <input type="hidden" name="debt_id" value="<?= e($item['id']) ?>" />
                <button type="submit" aria-label="Hapus catatan <?= e($item['personName']) ?>" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                  <?= render_svg_icon('trash', 'w-4 h-4') ?>
                </button>
              </form>
            </div>
          </div>
        <?php endforeach; ?>
      <?php endif; ?>
    </div>
  </section>
</div>

<!-- Add Bill Modal -->
<div id="bill-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
  <div class="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl">
    <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100">
      <h2 class="text-lg font-bold text-slate-900">Tambah Tagihan Rutin</h2>
      <button type="button" onclick="window.LandeanApp.closeModal('bill-modal')" aria-label="Tutup modal tagihan" class="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100">
        <?= render_svg_icon('x', 'w-5 h-5') ?>
      </button>
    </div>
    <form method="post" action="index.php" class="p-6 space-y-4 js-confirm-form" data-confirm-variant="primary" data-confirm-title="Tambah Tagihan Rutin?" data-confirm-label="Ya, Simpan" data-confirm-dynamic="bill">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="add_bill" />
      <input type="hidden" name="return_page" value="bills" />
      <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
      <div>
        <label for="bill-name" class="block text-xs font-semibold text-slate-600 mb-1.5">Nama Tagihan</label>
        <input id="bill-name" name="name" type="text" placeholder="Contoh: PDAM, Iuran Komplek" required class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label for="bill-amt" class="block text-xs font-semibold text-slate-600 mb-1.5">Nominal (Rp)</label>
          <input id="bill-amt" name="amount" type="number" min="1" required class="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-xl" />
        </div>
        <div>
          <label for="bill-day" class="block text-xs font-semibold text-slate-600 mb-1.5">Tanggal Jatuh Tempo</label>
          <input id="bill-day" name="due_day" type="number" min="1" max="31" value="20" required class="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-xl" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label for="bill-cat" class="block text-xs font-semibold text-slate-600 mb-1.5">Kategori</label>
          <select id="bill-cat" name="category_id" class="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white">
            <?php foreach ($expenseCategories as $c): ?>
              <option value="<?= e($c['id']) ?>" <?= $c['id'] === 'cat-tagihan' ? 'selected' : '' ?>><?= e($c['name']) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div>
          <label for="bill-wal" class="block text-xs font-semibold text-slate-600 mb-1.5">Dompet Pembayar</label>
          <select id="bill-wal" name="wallet_id" class="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white">
            <?php if (count($wallets) === 0): ?>
              <option value="">Belum ada dompet</option>
            <?php else: ?>
              <?php foreach ($wallets as $w): ?>
                <option value="<?= e($w['id']) ?>"><?= e($w['name']) ?></option>
              <?php endforeach; ?>
            <?php endif; ?>
          </select>
        </div>
      </div>
      <div class="flex justify-end gap-2.5 pt-2">
        <button type="button" onclick="window.LandeanApp.closeModal('bill-modal')" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Batal</button>
        <button type="submit" class="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800">Simpan Tagihan</button>
      </div>
    </form>
  </div>
</div>

<!-- Add Debt Modal -->
<div id="debt-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
  <div class="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl">
    <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100">
      <h2 class="text-lg font-bold text-slate-900">Catat Utang / Piutang</h2>
      <button type="button" onclick="window.LandeanApp.closeModal('debt-modal')" aria-label="Tutup modal utang" class="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100">
        <?= render_svg_icon('x', 'w-5 h-5') ?>
      </button>
    </div>
    <form method="post" action="index.php" class="p-6 space-y-4 js-confirm-form" data-confirm-variant="primary" data-confirm-title="Simpan Catatan Utang/Piutang?" data-confirm-label="Ya, Simpan" data-confirm-dynamic="debt">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="add_debt" />
      <input type="hidden" name="return_page" value="bills" />
      <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
      <input type="hidden" name="kind" id="debt-kind-input" value="debt" />

      <div class="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
        <button type="button" id="debt-tab-debt" onclick="window.LandeanApp.setDebtKind('debt')" class="py-2 rounded-lg text-xs font-semibold bg-white text-rose-600 shadow-sm">
          Utang Saya
        </button>
        <button type="button" id="debt-tab-receivable" onclick="window.LandeanApp.setDebtKind('receivable')" class="py-2 rounded-lg text-xs font-semibold text-slate-600">
          Piutang (Orang Pinjam)
        </button>
      </div>

      <div>
        <label for="debt-person" class="block text-xs font-semibold text-slate-600 mb-1.5">Nama Pihak / Keterangan</label>
        <input id="debt-person" name="person_name" type="text" placeholder="Contoh: Budi Santoso" required class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label for="debt-amt" class="block text-xs font-semibold text-slate-600 mb-1.5">Nominal (Rp)</label>
          <input id="debt-amt" name="amount" type="number" min="1" required class="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-xl" />
        </div>
        <div>
          <label for="debt-due" class="block text-xs font-semibold text-slate-600 mb-1.5">Jatuh Tempo</label>
          <input id="debt-due" name="due_date" type="date" value="<?= e(get_today_iso_date()) ?>" required class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl" />
        </div>
      </div>
      <div>
        <label for="debt-note" class="block text-xs font-semibold text-slate-600 mb-1.5">Catatan (Opsional)</label>
        <input id="debt-note" name="note" type="text" class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl" />
      </div>
      <div class="flex justify-end gap-2.5 pt-2">
        <button type="button" onclick="window.LandeanApp.closeModal('debt-modal')" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Batal</button>
        <button type="submit" class="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800">Simpan Catatan</button>
      </div>
    </form>
  </div>
</div>
