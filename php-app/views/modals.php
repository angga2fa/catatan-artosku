<?php
declare(strict_types=1);
/** @var array $user */
/** @var array $state */
/** @var string $activePage */
/** @var string $selectedMonth */

$wallets = $state['wallets'];
$categories = $state['categories'];
$expenseCategories = array_values(array_filter($categories, static fn($c) => ($c['type'] ?? '') === 'expense'));
$incomeCategories = array_values(array_filter($categories, static fn($c) => ($c['type'] ?? '') === 'income'));
$quickAmounts = [25000, 50000, 100000, 250000, 500000];
$initials = get_user_initials($user['name']);
?>

<!-- Add / Edit Transaction Modal -->
<div id="tx-modal" class="hidden fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="tx-modal-title">
  <div class="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto">
    <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
      <h2 id="tx-modal-title" class="text-lg font-bold text-slate-900">Catat Transaksi Baru</h2>
      <button type="button" onclick="window.LandeanApp.closeTxModal()" aria-label="Tutup form transaksi" class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors">
        <?= render_svg_icon('x', 'w-5 h-5') ?>
      </button>
    </div>

    <form id="tx-form" method="post" action="index.php" class="p-6 space-y-5">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="save_tx" />
      <input type="hidden" name="return_page" value="<?= e($activePage) ?>" />
      <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
      <input type="hidden" name="tx_id" id="tx-id-input" value="" />
      <input type="hidden" name="type" id="tx-type-input" value="expense" />
      <input type="hidden" name="category_id" id="tx-category-input" value="<?= e($expenseCategories[0]['id'] ?? 'cat-makan') ?>" />

      <!-- Segmented Type Selector -->
      <div class="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl" role="tablist" aria-label="Tipe transaksi">
        <button type="button" data-tx-type="expense" onclick="window.LandeanApp.setTxType('expense')" class="js-tx-type-tab py-2 px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap bg-white text-rose-600 shadow-sm">
          Pengeluaran
        </button>
        <button type="button" data-tx-type="income" onclick="window.LandeanApp.setTxType('income')" class="js-tx-type-tab py-2 px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap text-slate-600 hover:text-slate-900">
          Pemasukan
        </button>
        <button type="button" data-tx-type="transfer" onclick="window.LandeanApp.setTxType('transfer')" class="js-tx-type-tab py-2 px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap text-slate-600 hover:text-slate-900">
          Transfer
        </button>
      </div>

      <!-- Nominal -->
      <div>
        <label for="tx-amount" class="block text-xs font-semibold text-slate-600 mb-1.5">Nominal (Rp)</label>
        <div class="relative">
          <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-semibold text-slate-400">Rp</span>
          <input id="tx-amount" name="amount" type="number" inputmode="numeric" min="1" placeholder="0" required class="w-full pl-11 pr-4 py-3 text-xl font-bold font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white transition-colors" />
        </div>
        <div class="flex flex-wrap gap-1.5 mt-2">
          <?php foreach ($quickAmounts as $preset): ?>
            <button type="button" onclick="document.getElementById('tx-amount').value='<?= $preset ?>'" class="px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors tabular-nums">
              +<?= e(number_format($preset / 1000, 0, ',', '.')) ?>rb
            </button>
          <?php endforeach; ?>
        </div>
      </div>

      <!-- Category Grid -->
      <div id="tx-category-section">
        <div class="flex items-center justify-between gap-2 mb-2">
          <span class="block text-xs font-semibold text-slate-600">Kategori</span>
          <button type="button" onclick="window.LandeanApp.openCategoryModalFromTx()" class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline">
            <?= render_svg_icon('plus', 'w-3.5 h-3.5') ?>
            <span>Kategori Baru</span>
          </button>
        </div>
        <div id="tx-cat-grid-expense" class="grid grid-cols-3 gap-2">
          <?php foreach ($expenseCategories as $idx => $cat): ?>
            <button type="button" data-cat-id="<?= e($cat['id']) ?>" data-cat-type="expense" onclick="window.LandeanApp.selectTxCategory(this.dataset.catId)" class="js-tx-cat-btn flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border text-center transition-colors <?= $idx === 0 ? 'border-emerald-600 bg-emerald-50/70 text-emerald-900' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50' ?>">
              <span class="w-8 h-8 rounded-lg flex items-center justify-center text-white" style="background-color: <?= e($cat['color']) ?>">
                <?= render_svg_icon($cat['icon'], 'w-4 h-4') ?>
              </span>
              <span class="text-xs font-medium leading-tight line-clamp-1"><?= e($cat['name']) ?></span>
            </button>
          <?php endforeach; ?>
        </div>
        <div id="tx-cat-grid-income" class="hidden grid grid-cols-3 gap-2">
          <?php foreach ($incomeCategories as $cat): ?>
            <button type="button" data-cat-id="<?= e($cat['id']) ?>" data-cat-type="income" onclick="window.LandeanApp.selectTxCategory(this.dataset.catId)" class="js-tx-cat-btn flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border text-center transition-colors border-slate-200 bg-white text-slate-700 hover:bg-slate-50">
              <span class="w-8 h-8 rounded-lg flex items-center justify-center text-white" style="background-color: <?= e($cat['color']) ?>">
                <?= render_svg_icon($cat['icon'], 'w-4 h-4') ?>
              </span>
              <span class="text-xs font-medium leading-tight line-clamp-1"><?= e($cat['name']) ?></span>
            </button>
          <?php endforeach; ?>
        </div>
      </div>

      <!-- Wallets & Date -->
      <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
        <div>
          <?php if (count($wallets) === 0): ?>
            <div id="tx-quick-wallet-wrap">
              <label for="tx-new-wallet" class="block text-xs font-semibold text-slate-600 mb-1.5">Buat Dompet Pertama</label>
              <input id="tx-new-wallet" name="new_wallet_name" type="text" value="Dompet Tunai" placeholder="Contoh: Dompet Tunai" class="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600" />
            </div>
          <?php else: ?>
            <label id="tx-wallet-label" for="tx-wallet" class="block text-xs font-semibold text-slate-600 mb-1.5">Dompet / Rekening</label>
            <select id="tx-wallet" name="wallet_id" class="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600">
              <?php foreach ($wallets as $w): ?>
                <option value="<?= e($w['id']) ?>"><?= e($w['name']) ?></option>
              <?php endforeach; ?>
            </select>
          <?php endif; ?>
        </div>

        <div id="tx-to-wallet-wrap" class="hidden">
          <label for="tx-to-wallet" class="block text-xs font-semibold text-slate-600 mb-1.5">Ke Dompet Tujuan</label>
          <select id="tx-to-wallet" name="to_wallet_id" class="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600">
            <?php if (count($wallets) === 0): ?>
              <option value="">Belum ada dompet</option>
            <?php else: ?>
              <?php foreach ($wallets as $idx => $w): ?>
                <option value="<?= e($w['id']) ?>" <?= $idx === 1 ? 'selected' : '' ?>><?= e($w['name']) ?></option>
              <?php endforeach; ?>
            <?php endif; ?>
          </select>
        </div>

        <div id="tx-date-wrap">
          <label id="tx-date-label" for="tx-date" class="block text-xs font-semibold text-slate-600 mb-1.5">Tanggal</label>
          <input id="tx-date" name="date" type="date" value="<?= e(get_today_iso_date()) ?>" required class="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600" />
        </div>
      </div>

      <!-- Note -->
      <div>
        <label for="tx-note" class="block text-xs font-semibold text-slate-600 mb-1.5">Catatan</label>
        <input id="tx-note" name="note" type="text" placeholder="Contoh: Makan siang bersama tim" class="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600" />
      </div>

      <p id="tx-modal-error" role="alert" class="hidden text-sm font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"></p>

      <div class="flex items-center justify-between gap-3 pt-2">
        <button type="button" id="tx-delete-btn" onclick="window.LandeanApp.confirmDeleteEditingTx()" class="hidden inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors">
          <?= render_svg_icon('trash', 'w-4 h-4') ?>
          <span>Hapus</span>
        </button>
        <span id="tx-delete-spacer"></span>

        <div class="flex items-center gap-2.5">
          <button type="button" onclick="window.LandeanApp.closeTxModal()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors">
            Batal
          </button>
          <button type="submit" id="tx-submit-btn" class="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors shadow-sm">
            Simpan Transaksi
          </button>
        </div>
      </div>
    </form>

    <form id="tx-modal-delete-form" method="post" action="index.php" class="hidden">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="delete_tx" />
      <input type="hidden" name="return_page" value="<?= e($activePage) ?>" />
      <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
      <input type="hidden" name="tx_id" id="tx-modal-delete-id" value="" />
    </form>
  </div>
</div>

<!-- Profile Modal -->
<div id="profile-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title">
  <div class="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden my-auto">
    <div class="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
      <div class="flex items-center gap-3.5 min-w-0">
        <?= render_user_avatar($user, 'w-12 h-12 rounded-2xl', 'text-base', 'bg-emerald-700 text-white') ?>
        <div class="min-w-0">
          <h2 id="profile-modal-title" class="text-lg font-bold text-slate-900 truncate"><?= e($user['name']) ?></h2>
          <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
            <span class="truncate"><?= e($user['identifier']) ?></span>
            <span aria-hidden="true">·</span>
            <span class="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <?= render_svg_icon('shield-check', 'w-3.5 h-3.5 shrink-0') ?>
              <span>Akun Aktif</span>
            </span>
          </div>
        </div>
      </div>

      <button type="button" onclick="window.LandeanApp.closeProfileModal()" aria-label="Tutup profil" class="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0">
        <?= render_svg_icon('x', 'w-4 h-4') ?>
      </button>
    </div>

    <div class="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
      <div class="grid grid-cols-3 gap-3 bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
        <div>
          <div class="text-[11px] font-medium text-slate-500">Dompet Aktif</div>
          <div class="text-base font-bold text-slate-900 tabular-nums mt-0.5"><?= count($wallets) ?></div>
        </div>
        <div>
          <div class="text-[11px] font-medium text-slate-500">Transaksi</div>
          <div class="text-base font-bold text-slate-900 tabular-nums mt-0.5"><?= count($state['transactions']) ?></div>
        </div>
        <div>
          <div class="text-[11px] font-medium text-slate-500">Bergabung</div>
          <div class="text-xs font-semibold text-slate-800 mt-1 truncate"><?= e(format_join_date_id($user['createdAt'])) ?></div>
        </div>
      </div>

      <!-- Foto Profil -->
      <div class="space-y-3">
        <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
          <span class="text-emerald-700"><?= render_svg_icon('camera', 'w-4 h-4') ?></span>
          <span>Foto Profil</span>
        </h3>
        <div class="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200/70 rounded-xl p-3.5">
          <div class="flex items-center gap-3 min-w-0">
            <?= render_user_avatar($user, 'w-12 h-12 rounded-2xl', 'text-base', 'bg-emerald-700 text-white') ?>
            <div class="min-w-0">
              <div class="text-xs font-semibold text-slate-800">
                <?= !empty($user['avatarUrl']) ? 'Foto profil kustom aktif' : 'Menggunakan inisial nama' ?>
              </div>
              <div class="text-[11px] text-slate-500 mt-0.5">
                Format PNG, JPG, atau WEBP (otomatis disesuaikan 256×256)
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <form id="profile-avatar-form" method="post" action="index.php" class="inline">
              <?= csrf_field() ?>
              <input type="hidden" name="action" value="update_avatar" />
              <input type="hidden" name="return_page" value="<?= e($activePage) ?>" />
              <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
              <input type="hidden" name="avatar_data" id="profile-avatar-data" value="" />
              <input type="file" id="profile-avatar-file" accept="image/png,image/jpeg,image/webp" onchange="window.LandeanApp.handleAvatarFileChange(this)" class="hidden" />
              <button type="button" onclick="document.getElementById('profile-avatar-file').click()" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap">
                <span class="text-emerald-700"><?= render_svg_icon('camera', 'w-3.5 h-3.5') ?></span>
                <span><?= !empty($user['avatarUrl']) ? 'Ganti Foto' : 'Pilih Foto' ?></span>
              </button>
            </form>
            <?php if (!empty($user['avatarUrl'])): ?>
              <form method="post" action="index.php" class="inline js-confirm-form" data-confirm-variant="danger" data-confirm-title="Hapus Foto Profil?" data-confirm-desc="Foto profil kustom akan dihapus dan tampilan dikembalikan ke inisial nama Anda." data-confirm-label="Ya, Hapus Foto">
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="update_avatar" />
                <input type="hidden" name="return_page" value="<?= e($activePage) ?>" />
                <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                <input type="hidden" name="remove_avatar" value="1" />
                <button type="submit" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-semibold transition-colors whitespace-nowrap">
                  <?= render_svg_icon('trash', 'w-3.5 h-3.5') ?>
                  <span>Hapus Foto</span>
                </button>
              </form>
            <?php endif; ?>
          </div>
        </div>
        <p id="profile-avatar-err" role="alert" class="hidden text-xs font-medium text-rose-600"></p>
      </div>

      <!-- Update Display Name -->
      <form id="profile-name-form" method="post" action="index.php" class="pt-5 border-t border-slate-100 space-y-3 js-confirm-form" data-confirm-variant="primary" data-confirm-title="Simpan Perubahan Nama Profil?" data-confirm-label="Ya, Simpan Nama" data-confirm-dynamic="profile-name">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="update_profile" />
        <input type="hidden" name="return_page" value="<?= e($activePage) ?>" />
        <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
        <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
          <span class="text-emerald-700"><?= render_svg_icon('user', 'w-4 h-4') ?></span>
          <span>Informasi Profil</span>
        </h3>
        <div class="flex flex-col sm:flex-row gap-2.5">
          <div class="flex-1">
            <label for="profile-name-input" class="sr-only">Nama Lengkap</label>
            <input id="profile-name-input" name="name" type="text" value="<?= e($user['name']) ?>" placeholder="Nama lengkap" required minlength="2" class="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600" />
          </div>
          <button type="submit" class="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0">
            Simpan Nama
          </button>
        </div>
      </form>

      <!-- Change Password -->
      <form id="profile-pass-form" method="post" action="index.php" class="pt-5 border-t border-slate-100 space-y-3 js-confirm-form" data-confirm-variant="primary" data-confirm-title="Perbarui Kata Sandi?" data-confirm-desc="Anda yakin ingin mengubah kata sandi akun Anda sekarang?" data-confirm-label="Ya, Perbarui" data-confirm-dynamic="profile-pass">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="change_password" />
        <input type="hidden" name="return_page" value="<?= e($activePage) ?>" />
        <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
        <h3 class="text-sm font-bold text-slate-900 flex items-center gap-2">
          <span class="text-emerald-700"><?= render_svg_icon('lock', 'w-4 h-4') ?></span>
          <span>Ubah Kata Sandi</span>
        </h3>
        <div class="space-y-2.5">
          <div>
            <label for="profile-curr-pass" class="block text-xs font-semibold text-slate-600 mb-1">Kata Sandi Saat Ini</label>
            <input id="profile-curr-pass" name="current_password" type="password" placeholder="Masukkan kata sandi saat ini" required class="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label for="profile-new-pass" class="block text-xs font-semibold text-slate-600 mb-1">Kata Sandi Baru</label>
              <input id="profile-new-pass" name="new_password" type="password" placeholder="Minimal 6 karakter" required minlength="6" class="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600" />
            </div>
            <div>
              <label for="profile-conf-pass" class="block text-xs font-semibold text-slate-600 mb-1">Ulangi Kata Sandi Baru</label>
              <input id="profile-conf-pass" name="confirm_password" type="password" placeholder="Konfirmasi kata sandi" required minlength="6" class="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600" />
            </div>
          </div>
        </div>
        <p id="profile-pass-err" role="alert" class="hidden text-xs font-medium text-rose-600"></p>
        <div class="flex justify-end">
          <button type="submit" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap">
            Perbarui Kata Sandi
          </button>
        </div>
      </form>
    </div>

    <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
      <button type="button" onclick="window.LandeanApp.closeProfileModal(); window.LandeanApp.confirmLogout();" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors whitespace-nowrap">
        <?= render_svg_icon('logout', 'w-4 h-4') ?>
        <span>Keluar dari Akun</span>
      </button>
      <button type="button" onclick="window.LandeanApp.closeProfileModal()" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors whitespace-nowrap">
        Tutup
      </button>
    </div>
  </div>
</div>

<?php
$catColorOptions = ['#059669', '#0D9488', '#0284C7', '#2563EB', '#7C3AED', '#DB2777', '#E11D48', '#D97706', '#16A34A', '#64748B'];
$catIconOptions = [
    'utensils' => 'Makan',
    'car' => 'Transportasi',
    'shopping-bag' => 'Belanja',
    'zap' => 'Tagihan',
    'home' => 'Hunian',
    'film' => 'Hiburan',
    'heart-pulse' => 'Kesehatan',
    'graduation-cap' => 'Pendidikan',
    'briefcase' => 'Gaji / Kerja',
    'laptop' => 'Proyek',
    'trending-up' => 'Investasi',
    'gift' => 'Hadiah',
    'wallet' => 'Dompet',
    'landmark' => 'Bank',
    'smartphone' => 'Digital',
    'piggy-bank' => 'Tabungan',
    'more-horizontal' => 'Lainnya',
];
?>

<!-- Category Manager Modal -->
<div id="category-modal" class="hidden fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="category-modal-title">
  <div class="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl max-h-[92vh] overflow-hidden flex flex-col">
    <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white">
      <div>
        <h2 id="category-modal-title" class="text-lg font-bold text-slate-900">Kelola Kategori Kustom</h2>
        <p class="text-xs text-slate-500 mt-0.5">Buat, ubah, atau hapus kategori pengeluaran dan pemasukan sesuai kebutuhan Anda</p>
      </div>
      <button type="button" onclick="window.LandeanApp.closeCategoryModal()" aria-label="Tutup kelola kategori" class="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors shrink-0">
        <?= render_svg_icon('x', 'w-5 h-5') ?>
      </button>
    </div>

    <div class="p-6 space-y-6 overflow-y-auto flex-1">
      <!-- Add / Edit Category Form -->
      <form id="cat-form" method="post" action="index.php" class="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-4 js-confirm-form" data-confirm-variant="primary" data-confirm-dynamic="category">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="save_category" />
        <input type="hidden" name="return_page" value="<?= e($activePage) ?>" />
        <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
        <input type="hidden" name="category_id" id="cat-id-input" value="" />
        <input type="hidden" name="color" id="cat-color-input" value="#E11D48" />
        <input type="hidden" name="icon" id="cat-icon-input" value="shopping-bag" />

        <div class="flex items-center justify-between gap-2">
          <h3 id="cat-form-heading" class="text-sm font-bold text-slate-900">Tambah Kategori Baru</h3>
          <button type="button" id="cat-cancel-edit-btn" onclick="window.LandeanApp.resetCategoryForm()" class="hidden text-xs font-semibold text-slate-500 hover:text-slate-800">
            Batal Ubah
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="sm:col-span-2">
            <label for="cat-name-input" class="block text-xs font-semibold text-slate-600 mb-1">Nama Kategori</label>
            <input id="cat-name-input" name="name" type="text" maxlength="50" minlength="2" required placeholder="Mis. Kopi &amp; Nongkrong, Bonus Toko" class="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600" />
          </div>
          <div>
            <label for="cat-type-input" class="block text-xs font-semibold text-slate-600 mb-1">Tipe</label>
            <select id="cat-type-input" name="type" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600">
              <option value="expense">Pengeluaran</option>
              <option value="income">Pemasukan</option>
            </select>
          </div>
        </div>

        <div>
          <span class="block text-xs font-semibold text-slate-600 mb-2">Warna Label</span>
          <div class="flex flex-wrap gap-2">
            <?php foreach ($catColorOptions as $hex): ?>
              <button type="button" data-cat-color="<?= e($hex) ?>" onclick="window.LandeanApp.selectCatColor(this.dataset.catColor)" aria-label="<?= e('Pilih warna ' . $hex) ?>" class="js-cat-color-btn w-7 h-7 rounded-full transition-transform <?= $hex === '#E11D48' ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : '' ?>" style="background-color: <?= e($hex) ?>"></button>
            <?php endforeach; ?>
          </div>
        </div>

        <div>
          <span class="block text-xs font-semibold text-slate-600 mb-2">Ikon Kategori</span>
          <div class="grid grid-cols-6 sm:grid-cols-9 gap-1.5">
            <?php foreach ($catIconOptions as $iconKey => $iconLabel): ?>
              <button type="button" data-cat-icon="<?= e($iconKey) ?>" onclick="window.LandeanApp.selectCatIcon(this.dataset.catIcon)" title="<?= e($iconLabel) ?>" aria-label="<?= e('Ikon ' . $iconLabel) ?>" class="js-cat-icon-btn h-9 rounded-xl border flex items-center justify-center transition-colors <?= $iconKey === 'shopping-bag' ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100' ?>">
                <?= render_svg_icon($iconKey, 'w-4 h-4') ?>
              </button>
            <?php endforeach; ?>
          </div>
        </div>

        <p id="cat-form-err" role="alert" class="hidden text-xs font-medium text-rose-600"></p>

        <div class="flex justify-end">
          <button type="submit" id="cat-submit-btn" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors">
            <?= render_svg_icon('plus', 'w-3.5 h-3.5') ?>
            <span id="cat-submit-label">Tambah Kategori</span>
          </button>
        </div>
      </form>

      <!-- Existing Categories Tabs & List -->
      <div class="space-y-3">
        <div class="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          <button type="button" id="cat-tab-expense" onclick="window.LandeanApp.setCatModalTab('expense')" class="py-2 px-3 rounded-lg text-xs font-semibold transition-colors bg-white text-rose-600 shadow-sm">
            Pengeluaran (<?= count($expenseCategories) ?>)
          </button>
          <button type="button" id="cat-tab-income" onclick="window.LandeanApp.setCatModalTab('income')" class="py-2 px-3 rounded-lg text-xs font-semibold transition-colors text-slate-600 hover:text-slate-900">
            Pemasukan (<?= count($incomeCategories) ?>)
          </button>
        </div>

        <div id="cat-list-expense" class="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
          <?php $canDelExp = count($expenseCategories) > 1; ?>
          <?php foreach ($expenseCategories as $cat): ?>
            <div class="flex items-center justify-between gap-3 px-4 py-2.5 bg-white hover:bg-slate-50/70 transition-colors">
              <div class="flex items-center gap-3 min-w-0">
                <span class="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0" style="background-color: <?= e($cat['color']) ?>">
                  <?= render_svg_icon($cat['icon'], 'w-4 h-4') ?>
                </span>
                <span class="text-sm font-semibold text-slate-800 truncate"><?= e($cat['name']) ?></span>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" data-cat="<?= e(json_safe($cat)) ?>" onclick="window.LandeanApp.editCategory(JSON.parse(this.dataset.cat))" aria-label="<?= e('Ubah kategori ' . $cat['name']) ?>" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors">
                  <?= render_svg_icon('pencil', 'w-3.5 h-3.5') ?>
                </button>
                <form method="post" action="index.php" class="js-confirm-form inline" data-confirm-variant="danger" data-confirm-title="Hapus Kategori?" data-confirm-desc="<?= e('Kategori "' . $cat['name'] . '" akan dihapus dari daftar pilihan. Transaksi lama tetap tersimpan.') ?>" data-confirm-label="Ya, Hapus">
                  <?= csrf_field() ?>
                  <input type="hidden" name="action" value="delete_category" />
                  <input type="hidden" name="return_page" value="<?= e($activePage) ?>" />
                  <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                  <input type="hidden" name="category_id" value="<?= e($cat['id']) ?>" />
                  <button type="submit" <?= $canDelExp ? '' : 'disabled' ?> aria-label="<?= e('Hapus kategori ' . $cat['name']) ?>" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 disabled:pointer-events-none transition-colors">
                    <?= render_svg_icon('trash', 'w-3.5 h-3.5') ?>
                  </button>
                </form>
              </div>
            </div>
          <?php endforeach; ?>
        </div>

        <div id="cat-list-income" class="hidden divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
          <?php $canDelInc = count($incomeCategories) > 1; ?>
          <?php foreach ($incomeCategories as $cat): ?>
            <div class="flex items-center justify-between gap-3 px-4 py-2.5 bg-white hover:bg-slate-50/70 transition-colors">
              <div class="flex items-center gap-3 min-w-0">
                <span class="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0" style="background-color: <?= e($cat['color']) ?>">
                  <?= render_svg_icon($cat['icon'], 'w-4 h-4') ?>
                </span>
                <span class="text-sm font-semibold text-slate-800 truncate"><?= e($cat['name']) ?></span>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" data-cat="<?= e(json_safe($cat)) ?>" onclick="window.LandeanApp.editCategory(JSON.parse(this.dataset.cat))" aria-label="<?= e('Ubah kategori ' . $cat['name']) ?>" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors">
                  <?= render_svg_icon('pencil', 'w-3.5 h-3.5') ?>
                </button>
                <form method="post" action="index.php" class="js-confirm-form inline" data-confirm-variant="danger" data-confirm-title="Hapus Kategori?" data-confirm-desc="<?= e('Kategori "' . $cat['name'] . '" akan dihapus dari daftar pilihan. Transaksi lama tetap tersimpan.') ?>" data-confirm-label="Ya, Hapus">
                  <?= csrf_field() ?>
                  <input type="hidden" name="action" value="delete_category" />
                  <input type="hidden" name="return_page" value="<?= e($activePage) ?>" />
                  <input type="hidden" name="return_month" value="<?= e($selectedMonth) ?>" />
                  <input type="hidden" name="category_id" value="<?= e($cat['id']) ?>" />
                  <button type="submit" <?= $canDelInc ? '' : 'disabled' ?> aria-label="<?= e('Hapus kategori ' . $cat['name']) ?>" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 disabled:pointer-events-none transition-colors">
                    <?= render_svg_icon('trash', 'w-3.5 h-3.5') ?>
                  </button>
                </form>
              </div>
            </div>
          <?php endforeach; ?>
        </div>
      </div>
    </div>
  </div>
</div>
