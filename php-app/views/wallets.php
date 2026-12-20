<?php
declare(strict_types=1);
/** @var array $state */
/** @var string $selectedMonth */
/** @var bool $hideBalances */

$wallets = $state['wallets'];
$totalBalance = compute_total_balance($wallets);
$walletTypeOptions = [
    'bank' => 'Rekening Bank',
    'ewallet' => 'Dompet Digital (E-Wallet)',
    'cash' => 'Tunai',
    'savings' => 'Tabungan / Investasi',
];
$walletColors = ['#0284C7', '#059669', '#D97706', '#0F766E', '#7C3AED', '#E11D48'];
?>

<div class="space-y-6">
  <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
    <div>
      <h1 class="text-xl font-bold text-slate-900">Dompet &amp; Rekening</h1>
      <p class="text-sm text-slate-500">
        Total saldo di seluruh rekening:
        <span class="font-bold text-slate-900 tabular-nums"><?= e(format_rupiah($totalBalance, $hideBalances)) ?></span>
      </p>
    </div>
    <div class="flex items-center gap-2.5">
      <button type="button" onclick="window.LandeanApp.openNewTx('transfer')" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-sm font-semibold transition-colors whitespace-nowrap">
        <?= render_svg_icon('arrow-left-right', 'w-4 h-4') ?>
        <span>Transfer Saldo</span>
      </button>
      <button type="button" onclick="window.LandeanApp.openWalletModal()" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold transition-colors whitespace-nowrap">
        <?= render_svg_icon('plus', 'w-4 h-4') ?>
        <span>Tambah Dompet</span>
      </button>
    </div>
  </div>

  <?php if (count($wallets) === 0): ?>
    <div class="bg-white border border-slate-200/80 rounded-2xl p-10 text-center space-y-3">
      <p class="text-sm text-slate-500">Belum ada dompet atau rekening yang ditambahkan.</p>
      <button type="button" onclick="window.LandeanApp.openWalletModal()" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold transition-colors">
        <?= render_svg_icon('plus', 'w-4 h-4') ?>
        <span>Tambah Dompet Pertama</span>
      </button>
    </div>
  <?php else: ?>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <?php foreach ($wallets as $w): ?>
        <?php
        $share = $totalBalance > 0 ? (int) round(($w['balance'] / $totalBalance) * 100) : 0;
        $typeLabel = $walletTypeOptions[$w['type'] ?? 'cash'] ?? 'Dompet';
        $balText = format_rupiah($w['balance'], $hideBalances);
        ?>
        <div class="bg-white border border-slate-200/80 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3.5">
              <span class="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0" style="background-color: <?= e($w['color']) ?>">
                <?= render_svg_icon($w['icon'] ?? 'wallet', 'w-5 h-5') ?>
              </span>
              <div>
                <h2 class="text-base font-bold text-slate-900"><?= e($w['name']) ?></h2>
                <div class="text-xs text-slate-500 mt-0.5">
                  <?= e($typeLabel) ?><?= !empty($w['accountNumber']) ? ' · ' . e($w['accountNumber']) : '' ?>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-1">
              <button
                type="button"
                data-wallet="<?= e(json_safe($w)) ?>"
                onclick="window.LandeanApp.openWalletModal(JSON.parse(this.dataset.wallet))"
                aria-label="Ubah dompet <?= e($w['name']) ?>"
                class="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <?= render_svg_icon('pencil', 'w-4 h-4') ?>
              </button>
              <form
                method="post"
                action="index.php"
                class="js-confirm-form inline"
                data-confirm-variant="danger"
                data-confirm-title="Hapus Dompet?"
                data-confirm-desc="<?= e('Anda yakin ingin menghapus dompet "' . $w['name'] . '" dengan saldo ' . $balText . '? Tindakan ini tidak dapat dibatalkan.') ?>"
                data-confirm-label="Ya, Hapus"
              >
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="delete_wallet" />
                <input type="hidden" name="return_page" value="wallets" />
                <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                <input type="hidden" name="wallet_id" value="<?= e($w['id']) ?>" />
                <button type="submit" aria-label="Hapus dompet <?= e($w['name']) ?>" class="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                  <?= render_svg_icon('trash', 'w-4 h-4') ?>
                </button>
              </form>
            </div>
          </div>

          <div class="space-y-2 pt-2 border-t border-slate-100">
            <div class="flex items-baseline justify-between">
              <span class="text-xs text-slate-500">Saldo Saat Ini</span>
              <span class="text-xl font-bold text-slate-900 tabular-nums font-mono"><?= e($balText) ?></span>
            </div>
            <div class="h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div class="h-full rounded-full" style="width: <?= max(0, min(100, $share)) ?>%; background-color: <?= e($w['color']) ?>"></div>
            </div>
            <div class="text-[11px] text-slate-400 tabular-nums"><?= $share ?>% dari total kekayaan likuid</div>
          </div>
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>
</div>

<!-- Wallet Modal -->
<div id="wallet-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="wallet-modal-title">
  <div class="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl">
    <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100">
      <h2 id="wallet-modal-title" class="text-lg font-bold text-slate-900">Tambah Dompet Baru</h2>
      <button type="button" onclick="window.LandeanApp.closeWalletModal()" aria-label="Tutup modal dompet" class="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100">
        <?= render_svg_icon('x', 'w-5 h-5') ?>
      </button>
    </div>

    <form id="wallet-form" method="post" action="index.php" class="p-6 space-y-4 js-confirm-form" data-confirm-variant="primary" data-confirm-dynamic="wallet">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="save_wallet" />
      <input type="hidden" name="return_page" value="wallets" />
      <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
      <input type="hidden" name="wallet_id" id="wal-id" value="" />
      <input type="hidden" name="color" id="wal-color" value="<?= e($walletColors[0]) ?>" />

      <div>
        <label for="wal-name" class="block text-xs font-semibold text-slate-600 mb-1.5">Nama Dompet / Rekening</label>
        <input id="wal-name" name="name" type="text" placeholder="Contoh: Bank Mandiri, OVO, Dana" required class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600" />
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label for="wal-type" class="block text-xs font-semibold text-slate-600 mb-1.5">Jenis</label>
          <select id="wal-type" name="type" class="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white">
            <?php foreach ($walletTypeOptions as $val => $label): ?>
              <option value="<?= e($val) ?>"><?= e($label) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div>
          <label for="wal-balance" class="block text-xs font-semibold text-slate-600 mb-1.5">Saldo (Rp)</label>
          <input id="wal-balance" name="balance" type="number" value="0" class="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-xl" />
        </div>
      </div>

      <div>
        <label for="wal-acc" class="block text-xs font-semibold text-slate-600 mb-1.5">Nomor Rekening / Keterangan (Opsional)</label>
        <input id="wal-acc" name="account_number" type="text" placeholder="Contoh: •••• 1234" class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl" />
      </div>

      <div>
        <span class="block text-xs font-semibold text-slate-600 mb-2">Warna Kartu</span>
        <div class="flex items-center gap-2.5">
          <?php foreach ($walletColors as $idx => $c): ?>
            <button
              type="button"
              data-wal-color="<?= e($c) ?>"
              onclick="window.LandeanApp.selectWalletColor('<?= e($c) ?>')"
              aria-label="Pilih warna <?= e($c) ?>"
              class="js-wal-color-btn w-7 h-7 rounded-full transition-transform <?= $idx === 0 ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : '' ?>"
              style="background-color: <?= e($c) ?>"
            ></button>
          <?php endforeach; ?>
        </div>
      </div>

      <div class="flex justify-end gap-2.5 pt-2">
        <button type="button" onclick="window.LandeanApp.closeWalletModal()" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">Batal</button>
        <button type="submit" class="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800">Simpan</button>
      </div>
    </form>
  </div>
</div>
