<?php
declare(strict_types=1);
/** @var string $activePage */
/** @var string $selectedMonth */
/** @var array $user */
$mobileNavItems = [
    ['id' => 'dashboard', 'short' => 'Beranda', 'icon' => 'dashboard'],
    ['id' => 'transactions', 'short' => 'Transaksi', 'icon' => 'transactions'],
    ['id' => 'wallets', 'short' => 'Dompet', 'icon' => 'wallets'],
    ['id' => 'budgets', 'short' => 'Anggaran', 'icon' => 'piggy-bank'],
    ['id' => 'bills', 'short' => 'Tagihan', 'icon' => 'bills'],
];
?>
    </main>
  </div>

  <!-- Mobile Bottom Tab Bar (60px) -->
  <nav aria-label="Navigasi Bawah" class="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-[60px] bg-white/95 backdrop-blur-sm border-t border-slate-200/80 grid grid-cols-5 items-center">
    <?php foreach ($mobileNavItems as $item): ?>
      <?php $active = $activePage === $item['id']; ?>
      <a
        href="<?= e(build_app_url(['page' => $item['id'], 'month' => $selectedMonth])) ?>"
        aria-current="<?= $active ? 'page' : 'false' ?>"
        class="h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors <?= $active ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900' ?>"
      >
        <?= render_svg_icon($item['icon'], 'w-5 h-5') ?>
        <span class="truncate max-w-[68px]"><?= e($item['short']) ?></span>
      </a>
    <?php endforeach; ?>
  </nav>

  <!-- Hidden Logout Form -->
  <form id="logout-form" method="post" action="index.php" class="hidden">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="logout" />
  </form>

  <?php require __DIR__ . '/modals.php'; ?>
  <?php require __DIR__ . '/confirm_dialog.php'; ?>

  <script>
    window.LANDEAN_USER = <?= json_safe(['name' => $user['name'], 'identifier' => $user['identifier']]) ?>;
  </script>
  <script src="assets/app.js"></script>
</body>
</html>
