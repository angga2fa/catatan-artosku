<?php
declare(strict_types=1);
/** @var array $authState */
$mode = (($authState['mode'] ?? ($_GET['auth'] ?? 'login')) === 'register') ? 'register' : 'login';
$prefillName = (string) ($authState['name'] ?? '');
$prefillIdentifier = (string) ($authState['identifier'] ?? '');
$authError = (string) ($authState['error'] ?? '');
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AnggaFinance — Masuk atau Daftar Akun</title>
  <meta name="description" content="Masuk atau buat akun di AnggaFinance untuk mencatat keuangan pribadi secara terpisah." />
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
    body { background-color: #F6F8FA; color: #0F172A; font-family: "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif; }
    .tabular-nums { font-variant-numeric: tabular-nums; }
    .hidden { display: none !important; }
  </style>
</head>
<body class="min-h-screen bg-[#F6F8FA] flex items-center justify-center p-4 sm:p-6">
  <div class="w-full max-w-4xl bg-white border border-slate-200/90 rounded-3xl overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12">
    <!-- Left Brand Showcase -->
    <div class="lg:col-span-5 bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 text-white p-8 flex flex-col justify-between gap-8">
      <div class="space-y-6">
        <div class="flex items-center gap-2.5">
          <span class="w-9 h-9 rounded-xl bg-white text-emerald-800 flex items-center justify-center font-bold text-lg shrink-0">
            A
          </span>
          <span class="text-xl font-bold tracking-tight">AnggaFinance</span>
        </div>

        <div class="space-y-3">
          <h1 class="text-2xl sm:text-3xl font-bold leading-tight">
            Catatan keuangan pribadi untuk setiap pengguna.
          </h1>
          <p class="text-sm text-emerald-100 leading-relaxed">
            Masuk ke akun Anda untuk mengelola saldo dompet, transaksi harian, anggaran, tagihan, dan target tabungan secara terpisah.
          </p>
        </div>
      </div>

      <ul class="space-y-3 text-sm text-emerald-50">
        <li class="flex items-start gap-2.5">
          <?= render_svg_icon('check', 'w-4 h-4 text-emerald-300 shrink-0 mt-0.5') ?>
          <span>Data terpisah dan terlindungi kata sandi per akun pengguna</span>
        </li>
        <li class="flex items-start gap-2.5">
          <?= render_svg_icon('check', 'w-4 h-4 text-emerald-300 shrink-0 mt-0.5') ?>
          <span>Mulai bersih dari Rp 0 tanpa data contoh bawaan</span>
        </li>
        <li class="flex items-start gap-2.5">
          <?= render_svg_icon('check', 'w-4 h-4 text-emerald-300 shrink-0 mt-0.5') ?>
          <span>Mendukung ekspor CSV &amp; cadangan JSON kapan saja</span>
        </li>
      </ul>
    </div>

    <!-- Right Form Panel -->
    <div class="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
      <div class="w-full max-w-md mx-auto space-y-6">
        <!-- Segmented Mode Tabs -->
        <div class="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl" role="tablist" aria-label="Pilih mode autentikasi">
          <button
            type="button"
            role="tab"
            id="tab-auth-login"
            aria-selected="<?= $mode === 'login' ? 'true' : 'false' ?>"
            onclick="window.LandeanApp.switchAuthMode('login')"
            class="py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors <?= $mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900' ?>"
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            id="tab-auth-register"
            aria-selected="<?= $mode === 'register' ? 'true' : 'false' ?>"
            onclick="window.LandeanApp.switchAuthMode('register')"
            class="py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors <?= $mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900' ?>"
          >
            Daftar Akun
          </button>
        </div>

        <div>
          <h2 id="auth-heading" class="text-xl font-bold text-slate-900">
            <?= $mode === 'login' ? 'Masuk ke Akun Anda' : 'Buat Akun Baru' ?>
          </h2>
          <p id="auth-subheading" class="text-sm text-slate-500 mt-1">
            <?= $mode === 'login'
              ? 'Masukkan email atau username untuk membuka catatan keuangan Anda.'
              : 'Daftarkan akun pribadi baru untuk mulai mencatat dari nol.' ?>
          </p>
        </div>

        <form id="auth-form" method="post" action="index.php" class="space-y-4">
          <?= csrf_field() ?>
          <input type="hidden" name="action" id="auth-action-input" value="<?= $mode === 'register' ? 'register' : 'login' ?>" />

          <div id="auth-name-wrap" class="<?= $mode === 'register' ? '' : 'hidden' ?>">
            <label for="auth-name" class="block text-xs font-semibold text-slate-600 mb-1.5">
              Nama Lengkap
            </label>
            <div class="relative">
              <span class="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
                <?= render_svg_icon('user', 'w-4 h-4') ?>
              </span>
              <input
                id="auth-name"
                name="name"
                type="text"
                placeholder="Contoh: Budi Santoso"
                value="<?= e($prefillName) ?>"
                <?= $mode === 'register' ? 'required' : '' ?>
                class="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div>
            <label for="auth-identifier" class="block text-xs font-semibold text-slate-600 mb-1.5">
              Email atau Username
            </label>
            <div class="relative">
              <span class="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
                <?= render_svg_icon('mail', 'w-4 h-4') ?>
              </span>
              <input
                id="auth-identifier"
                name="identifier"
                type="text"
                autocomplete="username"
                placeholder="Contoh: angga atau angga@email.com"
                value="<?= e($prefillIdentifier) ?>"
                required
                class="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div>
            <label for="auth-password" class="block text-xs font-semibold text-slate-600 mb-1.5">
              Kata Sandi
            </label>
            <div class="relative">
              <span class="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
                <?= render_svg_icon('lock', 'w-4 h-4') ?>
              </span>
              <input
                id="auth-password"
                name="password"
                type="password"
                autocomplete="<?= $mode === 'login' ? 'current-password' : 'new-password' ?>"
                placeholder="Minimal 6 karakter"
                required
                class="w-full pl-10 pr-11 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <button
                type="button"
                onclick="window.LandeanApp.toggleAuthPassword()"
                aria-label="Lihat kata sandi"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700"
              >
                <span id="auth-eye-open"><?= render_svg_icon('eye', 'w-4 h-4') ?></span>
                <span id="auth-eye-closed" class="hidden"><?= render_svg_icon('eye-off', 'w-4 h-4') ?></span>
              </button>
            </div>
          </div>

          <div id="auth-confirm-wrap" class="<?= $mode === 'register' ? '' : 'hidden' ?>">
            <label for="auth-confirm" class="block text-xs font-semibold text-slate-600 mb-1.5">
              Konfirmasi Kata Sandi
            </label>
            <div class="relative">
              <span class="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
                <?= render_svg_icon('lock', 'w-4 h-4') ?>
              </span>
              <input
                id="auth-confirm"
                name="confirm_password"
                type="password"
                autocomplete="new-password"
                placeholder="Ulangi kata sandi"
                <?= $mode === 'register' ? 'required' : '' ?>
                class="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <p id="auth-error-box" role="alert" class="<?= $authError !== '' ? '' : 'hidden' ?> text-sm font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
            <?= e($authError) ?>
          </p>

          <button
            type="submit"
            id="auth-submit-btn"
            class="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors shadow-sm"
          >
            <?= $mode === 'login' ? 'Masuk' : 'Daftar & Mulai Mencatat' ?>
          </button>
        </form>

        <div class="pt-2 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
          <span id="auth-footer-login" class="<?= $mode === 'login' ? '' : 'hidden' ?>">
            Belum memiliki akun?
            <button type="button" onclick="window.LandeanApp.switchAuthMode('register')" class="font-semibold text-emerald-700 hover:underline">
              Daftar Akun Baru
            </button>. Setiap akun menyimpan datanya secara terpisah di server aplikasi ini.
          </span>
          <span id="auth-footer-register" class="<?= $mode === 'register' ? '' : 'hidden' ?>">
            Sudah punya akun?
            <button type="button" onclick="window.LandeanApp.switchAuthMode('login')" class="font-semibold text-emerald-700 hover:underline">
              Masuk di sini
            </button>.
          </span>
        </div>
      </div>
    </div>
  </div>

  <?php require __DIR__ . '/confirm_dialog.php'; ?>
  <script src="assets/app.js"></script>
</body>
</html>
