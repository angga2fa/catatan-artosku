<?php
declare(strict_types=1);
/** @var array $user */
/** @var string $activePage */
/** @var string $selectedMonth */
/** @var ?array $flash */

$navItems = [
    ['id' => 'dashboard', 'label' => 'Beranda', 'short' => 'Beranda', 'icon' => 'dashboard'],
    ['id' => 'transactions', 'label' => 'Transaksi', 'short' => 'Transaksi', 'icon' => 'transactions'],
    ['id' => 'wallets', 'label' => 'Dompet & Rekening', 'short' => 'Dompet', 'icon' => 'wallets'],
    ['id' => 'budgets', 'label' => 'Anggaran & Target', 'short' => 'Anggaran', 'icon' => 'piggy-bank'],
    ['id' => 'bills', 'label' => 'Tagihan & Utang', 'short' => 'Tagihan', 'icon' => 'bills'],
    ['id' => 'reports', 'label' => 'Laporan', 'short' => 'Laporan', 'icon' => 'reports'],
];

$currentNavLabel = 'Beranda';
foreach ($navItems as $item) {
    if ($item['id'] === $activePage) {
        $currentNavLabel = $item['label'];
        break;
    }
}
$prevMonth = shift_month_key($selectedMonth, -1);
$nextMonth = shift_month_key($selectedMonth, 1);
$initials = get_user_initials($user['name']);
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AnggaFinance — <?= e($currentNavLabel) ?></title>
  <meta name="description" content="AnggaFinance adalah catatan keuangan pribadi untuk memantau saldo dompet, arus kas bulanan, anggaran, tagihan rutin, dan target tabungan." />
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
<body class="min-h-screen bg-[#F6F8FA] text-slate-900 flex flex-col lg:flex-row">
  <!-- Desktop Sidebar -->
  <aside aria-label="Navigasi Utama" class="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/80 z-30">
    <div class="px-6 py-5 border-b border-slate-100 flex items-center gap-2.5">
      <span class="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold text-base shrink-0">A</span>
      <span class="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">AnggaFinance</span>
    </div>

    <nav class="flex-1 px-3.5 py-5 space-y-1">
      <?php foreach ($navItems as $item): ?>
        <?php $active = $activePage === $item['id']; ?>
        <a
          href="<?= e(build_app_url(['page' => $item['id'], 'month' => $selectedMonth])) ?>"
          aria-current="<?= $active ? 'page' : 'false' ?>"
          class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap <?= $active ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900' ?>"
        >
          <span class="<?= $active ? 'text-emerald-700' : 'text-slate-400' ?> shrink-0">
            <?= render_svg_icon($item['icon'], 'w-[18px] h-[18px]') ?>
          </span>
          <span class="truncate"><?= e($item['label']) ?></span>
        </a>
      <?php endforeach; ?>
    </nav>

    <div class="p-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
      <button
        type="button"
        onclick="window.LandeanApp.openProfileModal()"
        aria-label="Buka profil akun"
        class="flex items-center gap-2.5 min-w-0 flex-1 text-left p-1.5 rounded-xl hover:bg-slate-50 transition-colors"
      >
        <?= render_user_avatar($user, 'w-8 h-8 rounded-lg', 'text-xs', 'bg-emerald-700 text-white') ?>
        <div class="min-w-0">
          <div class="text-sm font-semibold text-slate-900 truncate"><?= e($user['name']) ?></div>
          <div class="text-xs text-slate-500 truncate"><?= e($user['identifier']) ?></div>
        </div>
      </button>
      <button
        type="button"
        onclick="window.LandeanApp.confirmLogout()"
        aria-label="Keluar dari akun"
        title="Keluar"
        class="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors shrink-0"
      >
        <?= render_svg_icon('logout', 'w-4 h-4') ?>
      </button>
    </div>
  </aside>

  <!-- Mobile Sticky Header (52px) -->
  <header class="lg:hidden sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-3 flex items-center justify-between gap-1.5">
    <a href="<?= e(build_app_url(['page' => 'dashboard', 'month' => $selectedMonth])) ?>" class="flex items-center gap-1.5 shrink-0 min-w-0">
      <span class="w-7 h-7 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-bold text-sm shrink-0">A</span>
      <span class="text-sm font-bold text-slate-900 whitespace-nowrap">AnggaFinance</span>
    </a>

    <div class="flex items-center gap-1 shrink-0">
      <a
        href="<?= e(build_app_url(['page' => 'reports', 'month' => $selectedMonth])) ?>"
        class="px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap <?= $activePage === 'reports' ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-100' ?>"
      >
        Laporan
      </a>
      <button
        type="button"
        onclick="window.LandeanApp.openNewTx('expense')"
        class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 whitespace-nowrap shrink-0"
      >
        <?= render_svg_icon('plus', 'w-3.5 h-3.5') ?>
        <span>Catat</span>
      </button>
      <button
        type="button"
        onclick="window.LandeanApp.openProfileModal()"
        aria-label="Buka profil akun"
        class="shrink-0 rounded-lg"
      >
        <?= render_user_avatar($user, 'w-8 h-8 rounded-lg', 'text-xs', 'bg-emerald-100 text-emerald-800') ?>
      </button>
      <button
        type="button"
        onclick="window.LandeanApp.confirmLogout()"
        aria-label="Keluar dari akun"
        class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-rose-50 hover:text-rose-600 shrink-0"
      >
        <?= render_svg_icon('logout', 'w-4 h-4') ?>
      </button>
    </div>
  </header>

  <!-- Main Content Area -->
  <div class="flex-1 lg:pl-64 flex flex-col min-w-0">
    <!-- Desktop Top Workspace Bar -->
    <header class="hidden lg:flex items-center justify-between px-8 py-4 bg-white border-b border-slate-200/80 sticky top-0 z-20">
      <div class="flex items-center gap-2 text-sm">
        <span class="text-slate-400 font-medium">AnggaFinance</span>
        <span class="text-slate-300" aria-hidden="true">/</span>
        <span class="font-bold text-slate-900"><?= e($currentNavLabel) ?></span>
      </div>

      <div class="flex items-center gap-4">
        <div class="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
          <a
            href="<?= e(build_app_url(['page' => $activePage, 'month' => $prevMonth])) ?>"
            aria-label="Bulan sebelumnya"
            class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
          >
            <?= render_svg_icon('chevron-left', 'w-4 h-4') ?>
          </a>
          <span class="text-xs font-semibold text-slate-800 px-2 min-w-[106px] text-center whitespace-nowrap">
            <?= e(format_month_label($selectedMonth)) ?>
          </span>
          <a
            href="<?= e(build_app_url(['page' => $activePage, 'month' => $nextMonth])) ?>"
            aria-label="Bulan berikutnya"
            class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
          >
            <?= render_svg_icon('chevron-right', 'w-4 h-4') ?>
          </a>
        </div>

        <button
          type="button"
          onclick="window.LandeanApp.openNewTx('expense')"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <?= render_svg_icon('plus', 'w-4 h-4') ?>
          <span>Catat Transaksi</span>
        </button>
      </div>
    </header>

    <main class="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
      <?php if ($flash !== null && !empty($flash['message'])): ?>
        <?php $isErr = ($flash['type'] ?? '') === 'error'; ?>
        <div role="status" class="mb-5 rounded-xl px-4 py-3 text-sm font-medium border flex items-center justify-between gap-3 <?= $isErr ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200' ?>">
          <span><?= e((string) $flash['message']) ?></span>
          <button type="button" onclick="this.parentElement.remove()" aria-label="Tutup pemberitahuan" class="opacity-70 hover:opacity-100">
            <?= render_svg_icon('x', 'w-4 h-4') ?>
          </button>
        </div>
      <?php endif; ?>
