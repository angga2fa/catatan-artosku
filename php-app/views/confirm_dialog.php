<?php
declare(strict_types=1);
?>
<!-- Global Confirmation Dialog -->
<div
  id="confirm-dialog"
  class="hidden fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-4"
  role="alertdialog"
  aria-modal="true"
  aria-labelledby="confirm-dialog-title"
  aria-describedby="confirm-dialog-desc"
>
  <div class="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4">
    <div class="flex items-start justify-between gap-3">
      <div class="flex items-center gap-3">
        <span id="confirm-dialog-icon-wrap" class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-rose-50 text-rose-600">
          <span id="confirm-dialog-icon-primary" class="hidden"><?= render_svg_icon('check-circle', 'w-5 h-5') ?></span>
          <span id="confirm-dialog-icon-danger"><?= render_svg_icon('alert-triangle', 'w-5 h-5') ?></span>
        </span>
        <h2 id="confirm-dialog-title" class="text-base font-bold text-slate-900">Konfirmasi</h2>
      </div>
      <button
        type="button"
        onclick="window.LandeanApp.cancelConfirm()"
        aria-label="Tutup konfirmasi"
        class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        <?= render_svg_icon('x', 'w-4 h-4') ?>
      </button>
    </div>

    <p id="confirm-dialog-desc" class="text-sm text-slate-600 leading-relaxed"></p>

    <div class="flex items-center justify-end gap-2.5 pt-1">
      <button
        type="button"
        onclick="window.LandeanApp.cancelConfirm()"
        class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
      >
        Batal
      </button>
      <button
        type="button"
        id="confirm-dialog-ok"
        onclick="window.LandeanApp.acceptConfirm()"
        class="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors"
      >
        Ya, Lanjutkan
      </button>
    </div>
  </div>
</div>
