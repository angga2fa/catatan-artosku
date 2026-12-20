(function () {
  'use strict';

  var pendingConfirmAction = null;

  function formatRupiahJs(amount) {
    var num = Math.round(Math.abs(Number(amount) || 0));
    var sign = Number(amount) < 0 ? '-' : '';
    return sign + 'Rp ' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function formatCompactRupiahJs(amount) {
    var val = Number(amount) || 0;
    var abs = Math.abs(val);
    var sign = val < 0 ? '-' : '';
    if (abs >= 1000000000) {
      return sign + 'Rp ' + (abs / 1000000000).toFixed(1).replace('.', ',') + 'M';
    }
    if (abs >= 1000000) {
      var mVal = abs / 1000000;
      var mStr = Number.isInteger(mVal) ? String(mVal) : mVal.toFixed(1).replace('.', ',');
      return sign + 'Rp ' + mStr + 'jt';
    }
    if (abs >= 1000) {
      return sign + 'Rp ' + Math.round(abs / 1000) + 'rb';
    }
    return formatRupiahJs(val);
  }

  function formatDateIdJs(isoDate) {
    if (!isoDate || typeof isoDate !== 'string') return '-';
    var parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    var mIdx = parseInt(parts[1], 10) - 1;
    var dNum = parseInt(parts[2], 10);
    return (isNaN(dNum) ? parts[2] : String(dNum)) + ' ' + (months[mIdx] || parts[1]) + ' ' + parts[0];
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function openModal(id) {
    var el = byId(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    var el = byId(id);
    if (el) el.classList.add('hidden');
  }

  // Confirm Dialog
  function openConfirm(opts) {
    var dialog = byId('confirm-dialog');
    if (!dialog) return;

    var isPrimary = opts.variant === 'primary';
    var titleEl = byId('confirm-dialog-title');
    var descEl = byId('confirm-dialog-desc');
    var okBtn = byId('confirm-dialog-ok');
    var iconWrap = byId('confirm-dialog-icon-wrap');
    var iconPrimary = byId('confirm-dialog-icon-primary');
    var iconDanger = byId('confirm-dialog-icon-danger');

    if (titleEl) titleEl.textContent = opts.title || 'Konfirmasi';
    if (descEl) descEl.textContent = opts.description || '';
    if (okBtn) {
      okBtn.textContent = opts.confirmLabel || (isPrimary ? 'Ya, Lanjutkan' : 'Ya, Hapus');
      okBtn.className = isPrimary
        ? 'px-4 py-2 rounded-xl text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors'
        : 'px-4 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors';
    }
    if (iconWrap) {
      iconWrap.className = isPrimary
        ? 'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-emerald-50 text-emerald-700'
        : 'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-rose-50 text-rose-600';
    }
    if (iconPrimary) iconPrimary.classList.toggle('hidden', !isPrimary);
    if (iconDanger) iconDanger.classList.toggle('hidden', isPrimary);

    pendingConfirmAction = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;
    dialog.classList.remove('hidden');
  }

  function cancelConfirm() {
    pendingConfirmAction = null;
    closeModal('confirm-dialog');
  }

  function acceptConfirm() {
    var fn = pendingConfirmAction;
    pendingConfirmAction = null;
    closeModal('confirm-dialog');
    if (fn) fn();
  }

  function submitFormDirectly(form) {
    form.dataset.confirmedOnce = '1';
    form.submit();
  }

  // Auth Page
  function switchAuthMode(mode) {
    var isReg = mode === 'register';
    var actionInput = byId('auth-action-input');
    var nameWrap = byId('auth-name-wrap');
    var confirmWrap = byId('auth-confirm-wrap');
    var nameInput = byId('auth-name');
    var confirmInput = byId('auth-confirm');
    var passInput = byId('auth-password');
    var heading = byId('auth-heading');
    var subheading = byId('auth-subheading');
    var submitBtn = byId('auth-submit-btn');
    var tabLogin = byId('tab-auth-login');
    var tabRegister = byId('tab-auth-register');
    var footerLogin = byId('auth-footer-login');
    var footerRegister = byId('auth-footer-register');
    var errorBox = byId('auth-error-box');

    if (actionInput) actionInput.value = isReg ? 'register' : 'login';
    if (nameWrap) nameWrap.classList.toggle('hidden', !isReg);
    if (confirmWrap) confirmWrap.classList.toggle('hidden', !isReg);
    if (nameInput) nameInput.required = isReg;
    if (confirmInput) confirmInput.required = isReg;
    if (passInput) passInput.autocomplete = isReg ? 'new-password' : 'current-password';
    if (heading) heading.textContent = isReg ? 'Buat Akun Baru' : 'Masuk ke Akun Anda';
    if (subheading) {
      subheading.textContent = isReg
        ? 'Daftarkan akun pribadi baru untuk mulai mencatat dari nol.'
        : 'Masukkan email atau username untuk membuka catatan keuangan Anda.';
    }
    if (submitBtn) submitBtn.textContent = isReg ? 'Daftar & Mulai Mencatat' : 'Masuk';
    if (tabLogin) {
      tabLogin.setAttribute('aria-selected', isReg ? 'false' : 'true');
      tabLogin.className = !isReg
        ? 'py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors bg-white text-slate-900 shadow-sm'
        : 'py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors text-slate-600 hover:text-slate-900';
    }
    if (tabRegister) {
      tabRegister.setAttribute('aria-selected', isReg ? 'true' : 'false');
      tabRegister.className = isReg
        ? 'py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors bg-white text-slate-900 shadow-sm'
        : 'py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors text-slate-600 hover:text-slate-900';
    }
    if (footerLogin) footerLogin.classList.toggle('hidden', isReg);
    if (footerRegister) footerRegister.classList.toggle('hidden', !isReg);
    if (errorBox) {
      errorBox.textContent = '';
      errorBox.classList.add('hidden');
    }
  }

  function toggleAuthPassword() {
    var pass = byId('auth-password');
    var conf = byId('auth-confirm');
    var eyeOpen = byId('auth-eye-open');
    var eyeClosed = byId('auth-eye-closed');
    if (!pass) return;
    var showing = pass.type === 'text';
    pass.type = showing ? 'password' : 'text';
    if (conf) conf.type = showing ? 'password' : 'text';
    if (eyeOpen) eyeOpen.classList.toggle('hidden', !showing);
    if (eyeClosed) eyeClosed.classList.toggle('hidden', showing);
  }

  // Transaction Modal
  function setTxType(type) {
    var typeInput = byId('tx-type-input');
    var catSection = byId('tx-category-section');
    var gridExpense = byId('tx-cat-grid-expense');
    var gridIncome = byId('tx-cat-grid-income');
    var toWalletWrap = byId('tx-to-wallet-wrap');
    var walletLabel = byId('tx-wallet-label');
    var dateLabel = byId('tx-date-label');

    if (typeInput) typeInput.value = type;

    var tabs = document.querySelectorAll('.js-tx-type-tab');
    tabs.forEach(function (tab) {
      var t = tab.getAttribute('data-tx-type');
      var active = t === type;
      var activeColor =
        t === 'expense' ? 'text-rose-600' : t === 'income' ? 'text-emerald-700' : 'text-sky-700';
      tab.className = active
        ? 'js-tx-type-tab py-2 px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap bg-white shadow-sm ' + activeColor
        : 'js-tx-type-tab py-2 px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap text-slate-600 hover:text-slate-900';
    });

    if (type === 'transfer') {
      if (catSection) catSection.classList.add('hidden');
      if (toWalletWrap) toWalletWrap.classList.remove('hidden');
      if (walletLabel) walletLabel.textContent = 'Dari Dompet';
      if (dateLabel) dateLabel.textContent = 'Tanggal Transfer';
    } else {
      if (catSection) catSection.classList.remove('hidden');
      if (toWalletWrap) toWalletWrap.classList.add('hidden');
      if (walletLabel) walletLabel.textContent = 'Dompet / Rekening';
      if (dateLabel) dateLabel.textContent = 'Tanggal';
      if (gridExpense) gridExpense.classList.toggle('hidden', type !== 'expense');
      if (gridIncome) gridIncome.classList.toggle('hidden', type !== 'income');

      var currentCat = byId('tx-category-input') ? byId('tx-category-input').value : '';
      var matching = document.querySelector('.js-tx-cat-btn[data-cat-type="' + type + '"][data-cat-id="' + currentCat + '"]');
      if (!matching) {
        var first = document.querySelector('.js-tx-cat-btn[data-cat-type="' + type + '"]');
        if (first) selectTxCategory(first.getAttribute('data-cat-id'));
      }
    }
  }

  function selectTxCategory(catId) {
    var catInput = byId('tx-category-input');
    if (catInput) catInput.value = catId;
    document.querySelectorAll('.js-tx-cat-btn').forEach(function (btn) {
      var selected = btn.getAttribute('data-cat-id') === catId;
      btn.className = selected
        ? 'js-tx-cat-btn flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border text-center transition-colors border-emerald-600 bg-emerald-50/70 text-emerald-900'
        : 'js-tx-cat-btn flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border text-center transition-colors border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
    });
  }

  function openNewTx(defaultType) {
    var titleEl = byId('tx-modal-title');
    var submitBtn = byId('tx-submit-btn');
    var idInput = byId('tx-id-input');
    var amountInput = byId('tx-amount');
    var noteInput = byId('tx-note');
    var dateInput = byId('tx-date');
    var delBtn = byId('tx-delete-btn');
    var delSpacer = byId('tx-delete-spacer');
    var errEl = byId('tx-modal-error');

    if (titleEl) titleEl.textContent = 'Catat Transaksi Baru';
    if (submitBtn) submitBtn.textContent = 'Simpan Transaksi';
    if (idInput) idInput.value = '';
    if (amountInput) amountInput.value = '';
    if (noteInput) noteInput.value = '';
    if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);
    if (delBtn) delBtn.classList.add('hidden');
    if (delSpacer) delSpacer.classList.remove('hidden');
    if (errEl) errEl.classList.add('hidden');

    setTxType(defaultType || 'expense');
    openModal('tx-modal');
  }

  function openEditTx(tx) {
    var titleEl = byId('tx-modal-title');
    var submitBtn = byId('tx-submit-btn');
    var idInput = byId('tx-id-input');
    var amountInput = byId('tx-amount');
    var walletSelect = byId('tx-wallet');
    var toWalletSelect = byId('tx-to-wallet');
    var dateInput = byId('tx-date');
    var noteInput = byId('tx-note');
    var delBtn = byId('tx-delete-btn');
    var delSpacer = byId('tx-delete-spacer');
    var delIdInput = byId('tx-modal-delete-id');
    var errEl = byId('tx-modal-error');

    if (titleEl) titleEl.textContent = 'Ubah Transaksi';
    if (submitBtn) submitBtn.textContent = 'Simpan Perubahan';
    if (idInput) idInput.value = tx.id || '';
    if (delIdInput) delIdInput.value = tx.id || '';
    if (amountInput) amountInput.value = String(tx.amount || '');
    if (walletSelect && tx.walletId) walletSelect.value = tx.walletId;
    if (toWalletSelect && tx.toWalletId) toWalletSelect.value = tx.toWalletId;
    if (dateInput && tx.date) dateInput.value = tx.date;
    if (noteInput) noteInput.value = tx.note || '';
    if (delBtn) delBtn.classList.remove('hidden');
    if (delSpacer) delSpacer.classList.add('hidden');
    if (errEl) errEl.classList.add('hidden');

    if (tx.categoryId && tx.type !== 'transfer') {
      selectTxCategory(tx.categoryId);
    }
    setTxType(tx.type || 'expense');
    openModal('tx-modal');
  }

  function closeTxModal() {
    closeModal('tx-modal');
  }

  function confirmDeleteEditingTx() {
    var delForm = byId('tx-modal-delete-form');
    var amountInput = byId('tx-amount');
    var noteInput = byId('tx-note');
    if (!delForm) return;
    var noteText = (noteInput && noteInput.value.trim()) || 'Tanpa catatan';
    var amtText = formatRupiahJs(amountInput ? amountInput.value : 0);

    openConfirm({
      variant: 'danger',
      title: 'Hapus Transaksi Ini?',
      description: 'Transaksi "' + noteText + '" sebesar ' + amtText + ' akan dihapus dan saldo dompet akan disesuaikan otomatis.',
      confirmLabel: 'Ya, Hapus',
      onConfirm: function () {
        delForm.submit();
      },
    });
  }

  // Profile & Logout
  function openProfileModal() {
    var err = byId('profile-pass-err');
    var avErr = byId('profile-avatar-err');
    if (err) err.classList.add('hidden');
    if (avErr) avErr.classList.add('hidden');
    openModal('profile-modal');
  }

  function closeProfileModal() {
    closeModal('profile-modal');
  }

  function handleAvatarFileChange(input) {
    var errEl = byId('profile-avatar-err');
    var dataInput = byId('profile-avatar-data');
    var form = byId('profile-avatar-form');
    if (errEl) errEl.classList.add('hidden');
    if (!input || !input.files || !input.files[0]) return;
    var file = input.files[0];
    input.value = '';

    var allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (allowed.indexOf((file.type || '').toLowerCase()) === -1) {
      if (errEl) {
        errEl.textContent = 'Gunakan gambar berformat PNG, JPG, atau WEBP.';
        errEl.classList.remove('hidden');
      }
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      if (errEl) {
        errEl.textContent = 'Ukuran file gambar maksimal 5 MB.';
        errEl.classList.remove('hidden');
      }
      return;
    }

    var objectUrl = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      try {
        var size = 256;
        var canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        var ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar.');

        var w = img.naturalWidth || img.width;
        var h = img.naturalHeight || img.height;
        var minSide = Math.min(w, h);
        var sx = Math.max(0, Math.floor((w - minSide) / 2));
        var sy = Math.max(0, Math.floor((h - minSide) / 2));

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        var dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        if (!dataUrl || dataUrl.length > 400000) {
          throw new Error('Hasil foto terlalu besar. Pilih gambar lain yang lebih kecil.');
        }
        if (dataInput) dataInput.value = dataUrl;
        openConfirm({
          variant: 'primary',
          title: 'Simpan Foto Profil Baru?',
          description: 'Terapkan foto profil yang Anda pilih ke akun AnggaFinance Anda?',
          confirmLabel: 'Ya, Simpan Foto',
          onConfirm: function () {
            if (form) form.submit();
          },
        });
      } catch (e) {
        if (errEl) {
          errEl.textContent = e && e.message ? e.message : 'Gagal memproses foto profil.';
          errEl.classList.remove('hidden');
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = function () {
      URL.revokeObjectURL(objectUrl);
      if (errEl) {
        errEl.textContent = 'Gagal membaca file gambar.';
        errEl.classList.remove('hidden');
      }
    };
    img.src = objectUrl;
  }

  // Category Manager Modal
  function selectCatColor(color) {
    var input = byId('cat-color-input');
    if (input) input.value = color;
    document.querySelectorAll('.js-cat-color-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-cat-color') === color;
      btn.className = active
        ? 'js-cat-color-btn w-7 h-7 rounded-full transition-transform ring-2 ring-offset-2 ring-slate-900 scale-110'
        : 'js-cat-color-btn w-7 h-7 rounded-full transition-transform';
    });
  }

  function selectCatIcon(icon) {
    var input = byId('cat-icon-input');
    if (input) input.value = icon;
    document.querySelectorAll('.js-cat-icon-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-cat-icon') === icon;
      btn.className = active
        ? 'js-cat-icon-btn h-9 rounded-xl border flex items-center justify-center transition-colors border-emerald-600 bg-emerald-50 text-emerald-800'
        : 'js-cat-icon-btn h-9 rounded-xl border flex items-center justify-center transition-colors border-slate-200 bg-white text-slate-600 hover:bg-slate-100';
    });
  }

  function setCatModalTab(type) {
    var tabExp = byId('cat-tab-expense');
    var tabInc = byId('cat-tab-income');
    var listExp = byId('cat-list-expense');
    var listInc = byId('cat-list-income');
    var isInc = type === 'income';
    if (tabExp) {
      tabExp.className = !isInc
        ? 'py-2 px-3 rounded-lg text-xs font-semibold transition-colors bg-white text-rose-600 shadow-sm'
        : 'py-2 px-3 rounded-lg text-xs font-semibold transition-colors text-slate-600 hover:text-slate-900';
    }
    if (tabInc) {
      tabInc.className = isInc
        ? 'py-2 px-3 rounded-lg text-xs font-semibold transition-colors bg-white text-emerald-700 shadow-sm'
        : 'py-2 px-3 rounded-lg text-xs font-semibold transition-colors text-slate-600 hover:text-slate-900';
    }
    if (listExp) listExp.classList.toggle('hidden', isInc);
    if (listInc) listInc.classList.toggle('hidden', !isInc);
  }

  function resetCategoryForm(defaultType) {
    var t = defaultType === 'income' ? 'income' : 'expense';
    var idInput = byId('cat-id-input');
    var nameInput = byId('cat-name-input');
    var typeInput = byId('cat-type-input');
    var heading = byId('cat-form-heading');
    var submitLbl = byId('cat-submit-label');
    var cancelBtn = byId('cat-cancel-edit-btn');
    var errEl = byId('cat-form-err');
    if (idInput) idInput.value = '';
    if (nameInput) nameInput.value = '';
    if (typeInput) typeInput.value = t;
    if (heading) heading.textContent = 'Tambah Kategori Baru';
    if (submitLbl) submitLbl.textContent = 'Tambah Kategori';
    if (cancelBtn) cancelBtn.classList.add('hidden');
    if (errEl) errEl.classList.add('hidden');
    selectCatColor(t === 'income' ? '#059669' : '#E11D48');
    selectCatIcon(t === 'income' ? 'briefcase' : 'shopping-bag');
  }

  function editCategory(cat) {
    if (!cat) return;
    var idInput = byId('cat-id-input');
    var nameInput = byId('cat-name-input');
    var typeInput = byId('cat-type-input');
    var heading = byId('cat-form-heading');
    var submitLbl = byId('cat-submit-label');
    var cancelBtn = byId('cat-cancel-edit-btn');
    var errEl = byId('cat-form-err');
    if (idInput) idInput.value = cat.id || '';
    if (nameInput) nameInput.value = cat.name || '';
    if (typeInput) typeInput.value = cat.type === 'income' ? 'income' : 'expense';
    if (heading) heading.textContent = 'Ubah Kategori';
    if (submitLbl) submitLbl.textContent = 'Simpan Perubahan Kategori';
    if (cancelBtn) cancelBtn.classList.remove('hidden');
    if (errEl) errEl.classList.add('hidden');
    selectCatColor(cat.color || '#059669');
    selectCatIcon(cat.icon || 'shopping-bag');
    setCatModalTab(cat.type === 'income' ? 'income' : 'expense');
    if (nameInput) nameInput.focus();
  }

  function openCategoryModal(defaultType) {
    var t = defaultType === 'income' ? 'income' : 'expense';
    resetCategoryForm(t);
    setCatModalTab(t);
    openModal('category-modal');
  }

  function closeCategoryModal() {
    closeModal('category-modal');
  }

  function openCategoryModalFromTx() {
    var txTypeEl = byId('tx-type-input');
    var t = txTypeEl && txTypeEl.value === 'income' ? 'income' : 'expense';
    closeTxModal();
    openCategoryModal(t);
  }

  function confirmLogout() {
    var user = window.LANDEAN_USER || { name: 'Pengguna', identifier: '' };
    var form = byId('logout-form');
    if (!form) return;
    openConfirm({
      variant: 'danger',
      title: 'Keluar dari Akun?',
      description: 'Anda yakin ingin keluar dari akun "' + user.name + '" (' + user.identifier + ')?',
      confirmLabel: 'Ya, Keluar',
      onConfirm: function () {
        form.submit();
      },
    });
  }

  // Wallet Modal
  function selectWalletColor(color) {
    var colorInput = byId('wal-color');
    if (colorInput) colorInput.value = color;
    document.querySelectorAll('.js-wal-color-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-wal-color') === color;
      btn.className = active
        ? 'js-wal-color-btn w-7 h-7 rounded-full transition-transform ring-2 ring-offset-2 ring-slate-900 scale-110'
        : 'js-wal-color-btn w-7 h-7 rounded-full transition-transform';
    });
  }

  function openWalletModal(wallet) {
    var titleEl = byId('wallet-modal-title');
    var idInput = byId('wal-id');
    var nameInput = byId('wal-name');
    var typeSelect = byId('wal-type');
    var balInput = byId('wal-balance');
    var accInput = byId('wal-acc');

    if (wallet) {
      if (titleEl) titleEl.textContent = 'Ubah Dompet';
      if (idInput) idInput.value = wallet.id || '';
      if (nameInput) nameInput.value = wallet.name || '';
      if (typeSelect) typeSelect.value = wallet.type || 'bank';
      if (balInput) balInput.value = String(wallet.balance || 0);
      if (accInput) accInput.value = wallet.accountNumber || '';
      selectWalletColor(wallet.color || '#0284C7');
    } else {
      if (titleEl) titleEl.textContent = 'Tambah Dompet Baru';
      if (idInput) idInput.value = '';
      if (nameInput) nameInput.value = '';
      if (typeSelect) typeSelect.value = 'bank';
      if (balInput) balInput.value = '0';
      if (accInput) accInput.value = '';
      selectWalletColor('#0284C7');
    }
    openModal('wallet-modal');
  }

  function closeWalletModal() {
    closeModal('wallet-modal');
  }

  // Budgets & Goals & Debts Modals
  function openBudgetModal(catId, limit) {
    var catSel = byId('bud-cat');
    var limitInput = byId('bud-limit');
    if (catSel && catId) catSel.value = catId;
    if (limitInput) limitInput.value = limit ? String(limit) : '1000000';
    openModal('budget-modal');
  }

  function openGoalModal() {
    openModal('goal-modal');
  }

  function openDepositModal(goalId, goalName) {
    var titleEl = byId('deposit-modal-title');
    var idInput = byId('dep-goal-id');
    var nameInput = byId('dep-goal-name');
    if (titleEl) titleEl.textContent = 'Setor ke ' + goalName;
    if (idInput) idInput.value = goalId;
    if (nameInput) nameInput.value = goalName;
    openModal('deposit-modal');
  }

  function setDebtKind(kind) {
    var input = byId('debt-kind-input');
    var tabDebt = byId('debt-tab-debt');
    var tabRec = byId('debt-tab-receivable');
    if (input) input.value = kind;
    if (tabDebt) {
      tabDebt.className = kind === 'debt'
        ? 'py-2 rounded-lg text-xs font-semibold bg-white text-rose-600 shadow-sm'
        : 'py-2 rounded-lg text-xs font-semibold text-slate-600';
    }
    if (tabRec) {
      tabRec.className = kind === 'receivable'
        ? 'py-2 rounded-lg text-xs font-semibold bg-white text-emerald-700 shadow-sm'
        : 'py-2 rounded-lg text-xs font-semibold text-slate-600';
    }
  }

  function confirmRestoreJson(input) {
    if (!input || !input.files || input.files.length === 0) return;
    var form = byId('restore-json-form');
    if (!form) return;
    var fileName = input.files[0].name;
    openConfirm({
      variant: 'primary',
      title: 'Pulihkan Data dari Cadangan?',
      description: 'Data keuangan Anda saat ini akan digantikan dengan isi file "' + fileName + '". Pastikan Anda setuju sebelum melanjutkan.',
      confirmLabel: 'Ya, Pulihkan Data',
      onConfirm: function () {
        form.submit();
      },
    });
  }

  function getPdfPayload() {
    var el = byId('php-pdf-report-data');
    if (!el) return null;
    try {
      return JSON.parse(el.textContent || '{}');
    } catch (_e) {
      return null;
    }
  }

  function runAutoTable(doc, options) {
    if (typeof doc.autoTable === 'function') {
      doc.autoTable(options);
      return;
    }
    if (window.jspdfAutoTable && typeof window.jspdfAutoTable.default === 'function') {
      window.jspdfAutoTable.default(doc, options);
    } else if (typeof window.jspdfAutoTable === 'function') {
      window.jspdfAutoTable(doc, options);
    }
  }

  function getLastTableYJs(doc, fallback) {
    if (doc.lastAutoTable && typeof doc.lastAutoTable.finalY === 'number') {
      return doc.lastAutoTable.finalY;
    }
    return fallback;
  }

  function ensurePdfSpace(doc, currentY, neededHeight) {
    var pageHeight = doc.internal.pageSize.getHeight();
    if (currentY + neededHeight > pageHeight - 16) {
      doc.addPage();
      return 18;
    }
    return currentY;
  }

  function drawPdfHeading(doc, title, subtitle, y) {
    var nextY = ensurePdfSpace(doc, y, 22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(title, 14, nextY);
    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(subtitle, 14, nextY + 4.2);
      return nextY + 7.5;
    }
    return nextY + 5;
  }

  function drawPdfDualBarChart(doc, title, points, x, y, width, height) {
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, width, height, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(title, x + 4, y + 6);

    doc.setFillColor(5, 150, 105);
    doc.rect(x + width - 46, y + 3.5, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text('Masuk', x + width - 42, y + 5.7);

    doc.setFillColor(225, 29, 72);
    doc.rect(x + width - 25, y + 3.5, 2.5, 2.5, 'F');
    doc.text('Keluar', x + width - 21, y + 5.7);

    var chartLeft = x + 16;
    var chartRight = x + width - 4;
    var chartTop = y + 12;
    var chartBottom = y + height - 9;
    var chartW = chartRight - chartLeft;
    var chartH = chartBottom - chartTop;

    var maxVal = 0;
    for (var i = 0; i < points.length; i++) {
      maxVal = Math.max(maxVal, Number(points[i].income) || 0, Number(points[i].expense) || 0);
    }
    if (maxVal <= 0) maxVal = 100000;

    doc.setDrawColor(241, 245, 249);
    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184);
    for (var g = 0; g <= 2; g++) {
      var gy = chartBottom - (chartH * g) / 2;
      doc.line(chartLeft, gy, chartRight, gy);
      var tickVal = Math.round((maxVal * g) / 2);
      doc.text(formatCompactRupiahJs(tickVal), x + 2.5, gy + 1.5);
    }

    var count = Math.max(1, points.length);
    var slotW = chartW / count;
    var barW = Math.min(5, slotW * 0.28);

    for (var idx = 0; idx < points.length; idx++) {
      var p = points[idx];
      var cx = chartLeft + idx * slotW + slotW / 2;
      var inc = Number(p.income) || 0;
      var exp = Number(p.expense) || 0;
      var incH = inc > 0 ? Math.max(1, (inc / maxVal) * chartH) : 0;
      var expH = exp > 0 ? Math.max(1, (exp / maxVal) * chartH) : 0;

      if (incH > 0) {
        doc.setFillColor(5, 150, 105);
        doc.rect(cx - barW - 0.6, chartBottom - incH, barW, incH, 'F');
      }
      if (expH > 0) {
        doc.setFillColor(225, 29, 72);
        doc.rect(cx + 0.6, chartBottom - expH, barW, expH, 'F');
      }

      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(String(p.label || ''), cx, chartBottom + 4.5, { align: 'center' });
    }
  }

  function downloadFullStatisticsPdf() {
    var payload = getPdfPayload();
    if (!payload || !payload.stats) return;

    var hasJsPdf = window.jspdf && typeof window.jspdf.jsPDF === 'function';
    if (!hasJsPdf) {
      if (payload.pdfViewUrl) {
        window.location.href = payload.pdfViewUrl;
      }
      return;
    }

    var jsPDFCtor = window.jspdf.jsPDF;
    var doc = new jsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var hasAutoTable =
      typeof doc.autoTable === 'function' ||
      Boolean(window.jspdfAutoTable && (typeof window.jspdfAutoTable.default === 'function' || typeof window.jspdfAutoTable === 'function'));

    if (!hasAutoTable) {
      if (payload.pdfViewUrl) {
        window.location.href = payload.pdfViewUrl;
      }
      return;
    }

    var state = payload.state || {};
    var stats = payload.stats || {};
    var user = payload.user || { name: 'Pengguna', identifier: '' };
    var selectedMonth = payload.selectedMonth || '';
    var monthLabel = payload.selectedMonthLabel || selectedMonth;
    var wallets = state.wallets || [];
    var categories = state.categories || [];
    var transactions = state.transactions || [];
    var goals = state.goals || [];
    var bills = state.bills || [];
    var debts = state.debts || [];

    var walletMap = {};
    for (var wi = 0; wi < wallets.length; wi++) {
      walletMap[wallets[wi].id] = wallets[wi].name;
    }
    var catMap = {};
    for (var ci = 0; ci < categories.length; ci++) {
      catMap[categories[ci].id] = categories[ci].name;
    }

    var pageWidth = doc.internal.pageSize.getWidth();
    var marginX = 14;
    var contentWidth = pageWidth - marginX * 2;

    // Header Banner
    doc.setFillColor(4, 120, 87);
    doc.rect(0, 0, pageWidth, 32, 'F');

    doc.setFillColor(255, 255, 255);
    doc.roundedRect(marginX, 7, 10, 10, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(4, 120, 87);
    doc.text('A', marginX + 5, 13.8, { align: 'center' });

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.text('AnggaFinance', marginX + 13, 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('Backup Data & Laporan Statistik Keuangan Lengkap', marginX + 13, 17);

    var printedAt = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Periode: ' + monthLabel, pageWidth - marginX, 11.5, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('Akun: ' + user.name + ' (' + user.identifier + ')', pageWidth - marginX, 16.5, { align: 'right' });
    doc.text('Dicetak: ' + printedAt, pageWidth - marginX, 21.5, { align: 'right' });
    doc.text('Total Aset Dompet: ' + formatRupiahJs(stats.totalBalance), marginX, 26.5);

    var y = 39;
    var ms = stats.monthSummary || { income: 0, expense: 0, net: 0, savingsRate: 0 };

    // Section 1: KPI Cards + Comparison Table
    y = drawPdfHeading(
      doc,
      '1. Ringkasan Statistik Bulan ' + monthLabel,
      'Kinerja arus kas, rasio tabungan, dan metrik utama periode berjalan',
      y
    );

    var cardGap = 3;
    var cardW = (contentWidth - cardGap * 3) / 4;
    var kpiCards = [
      { label: 'Total Pemasukan', value: formatRupiahJs(ms.income), color: [5, 150, 105] },
      { label: 'Total Pengeluaran', value: formatRupiahJs(ms.expense), color: [225, 29, 72] },
      { label: 'Arus Kas Bersih', value: (ms.net >= 0 ? '+' : '') + formatRupiahJs(ms.net), color: [15, 23, 42] },
      { label: 'Rasio Tabungan', value: String(ms.savingsRate || 0) + '%', color: [4, 120, 87] },
    ];

    for (var ki = 0; ki < kpiCards.length; ki++) {
      var card = kpiCards[ki];
      var cx = marginX + ki * (cardW + cardGap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(cx, y, cardW, 17, 2, 2, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(card.label, cx + 3, y + 5.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(card.color[0], card.color[1], card.color[2]);
      doc.text(card.value, cx + 3, y + 12.5, { maxWidth: cardW - 6 });
    }

    y += 21;

    var largestIncText = '-';
    if (stats.largestIncomeTx) {
      var li = stats.largestIncomeTx;
      largestIncText = formatRupiahJs(li.amount) + ' (' + (li.note || catMap[li.categoryId] || '-') + ')';
    }
    var largestExpText = '-';
    if (stats.largestExpenseTx) {
      var le = stats.largestExpenseTx;
      largestExpText = formatRupiahJs(le.amount) + ' (' + (le.note || catMap[le.categoryId] || '-') + ')';
    }

    runAutoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8, fontStyle: 'bold' },
      styles: { fontSize: 8, cellPadding: 2.3, textColor: [30, 41, 59] },
      head: [['Statistik Periode Bulan Ini', 'Nilai', 'Statistik Keseluruhan (All-Time)', 'Nilai']],
      body: [
        [
          'Jumlah Transaksi Bulan Ini',
          String(stats.txCountMonth || 0) + ' (' + (stats.incomeCountMonth || 0) + ' masuk, ' + (stats.expenseCountMonth || 0) + ' keluar, ' + (stats.transferCountMonth || 0) + ' transfer)',
          'Total Pemasukan Sepanjang Waktu',
          formatRupiahJs(stats.allTimeIncome),
        ],
        [
          'Rata-rata Pengeluaran / Hari',
          formatRupiahJs(stats.avgDailyExpense),
          'Total Pengeluaran Sepanjang Waktu',
          formatRupiahJs(stats.allTimeExpense),
        ],
        [
          'Pemasukan Terbesar Bulan Ini',
          largestIncText,
          'Akumulasi Arus Kas Bersih',
          (stats.allTimeNet >= 0 ? '+' : '') + formatRupiahJs(stats.allTimeNet),
        ],
        [
          'Pengeluaran Terbesar Bulan Ini',
          largestExpText,
          'Total Transaksi / Dompet / Kategori',
          String(stats.allTimeTxCount || 0) + ' tx · ' + wallets.length + ' dompet · ' + ((stats.expenseCategoryCount || 0) + (stats.incomeCategoryCount || 0)) + ' kategori',
        ],
        [
          'Total Transfer Antar Dompet',
          formatRupiahJs(stats.transferTotalMonth),
          'Tagihan Belum Dibayar Bulan Ini',
          String(stats.unpaidBillsMonthCount || 0) + ' tagihan (' + formatRupiahJs(stats.unpaidBillsMonthAmount) + ')',
        ],
        [
          'Progres Target Tabungan',
          String(stats.goalOverallPct || 0) + '% (' + formatRupiahJs(stats.totalGoalCurrent) + ')',
          'Sisa Utang / Piutang Aktif',
          'Utang: ' + formatRupiahJs(stats.activeDebtAmount) + ' | Piutang: ' + formatRupiahJs(stats.activeReceivableAmount),
        ],
      ],
    });
    y = getLastTableYJs(doc, y + 40) + 7;

    // Section 2: Vector Charts
    y = drawPdfHeading(
      doc,
      '2. Grafik Statistik Arus Kas',
      'Visualisasi perbandingan pemasukan & pengeluaran 6 bulan terakhir dan periode tanggal bulan ini',
      y
    );
    y = ensurePdfSpace(doc, y, 52);

    var halfChartW = (contentWidth - 4) / 2;
    drawPdfDualBarChart(doc, 'Tren 6 Bulan Terakhir', stats.trend6Months || [], marginX, y, halfChartW, 46);
    drawPdfDualBarChart(doc, 'Arus Kas ' + monthLabel, stats.dailyCashflow || [], marginX + halfChartW + 4, y, halfChartW, 46);
    y += 52;

    // Section 3: Wallets
    y = drawPdfHeading(
      doc,
      '3. Daftar Dompet & Rekening (' + wallets.length + ')',
      'Posisi saldo dan persentase kontribusi masing-masing akun',
      y
    );
    if (wallets.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Belum ada dompet atau rekening yang tercatat.', marginX, y + 3);
      y += 10;
    } else {
      runAutoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX },
        theme: 'striped',
        headStyles: { fillColor: [4, 120, 87], textColor: 255, fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 2.3 },
        head: [['Nama Dompet', 'Jenis', 'No. Rekening / ID', 'Porsi', 'Saldo Saat Ini']],
        body: wallets.map(function (w) {
          var tLabel = w.type === 'bank' ? 'Rekening Bank' : w.type === 'ewallet' ? 'Dompet Digital' : w.type === 'savings' ? 'Tabungan' : 'Tunai';
          var share = stats.totalBalance > 0 ? Math.round((w.balance / stats.totalBalance) * 100) + '%' : '0%';
          return [w.name, tLabel, w.accountNumber || '-', share, formatRupiahJs(w.balance)];
        }),
        foot: [['Total Keseluruhan', '', '', '100%', formatRupiahJs(stats.totalBalance)]],
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8 },
      });
      y = getLastTableYJs(doc, y + 25) + 7;
    }

    // Section 4: Category Breakdown
    y = drawPdfHeading(
      doc,
      '4. Statistik Kategori (' + monthLabel + ')',
      'Distribusi pengeluaran dan sumber pemasukan per kategori',
      y
    );
    var expBd = stats.expenseBreakdown || [];
    runAutoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'striped',
      headStyles: { fillColor: [190, 18, 60], textColor: 255, fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2 },
      head: [['Kategori Pengeluaran', 'Frekuensi', 'Porsi', 'Total Nominal']],
      body: expBd.length > 0
        ? expBd.map(function (c) { return [c.name, String(c.count) + ' transaksi', String(c.percentage) + '%', formatRupiahJs(c.total)]; })
        : [['Belum ada pengeluaran pada bulan ini', '-', '-', 'Rp 0']],
    });
    y = getLastTableYJs(doc, y + 20) + 5;

    var incBd = stats.incomeBreakdown || [];
    runAutoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'striped',
      headStyles: { fillColor: [5, 150, 105], textColor: 255, fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2 },
      head: [['Kategori Pemasukan', 'Frekuensi', 'Porsi', 'Total Nominal']],
      body: incBd.length > 0
        ? incBd.map(function (c) { return [c.name, String(c.count) + ' transaksi', String(c.percentage) + '%', formatRupiahJs(c.total)]; })
        : [['Belum ada pemasukan pada bulan ini', '-', '-', 'Rp 0']],
    });
    y = getLastTableYJs(doc, y + 20) + 7;

    // Section 5: Budgets
    y = drawPdfHeading(
      doc,
      '5. Pemantauan Anggaran (' + monthLabel + ')',
      'Realisasi belanja dibandingkan batas anggaran kategori',
      y
    );
    var budgetSt = stats.budgetStatuses || [];
    runAutoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'striped',
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2 },
      head: [['Kategori', 'Batas Anggaran', 'Terpakai', 'Sisa / Selisih', 'Pemakaian', 'Status']],
      body: budgetSt.length > 0
        ? budgetSt.map(function (b) {
            var stTxt = b.status === 'exceeded' ? 'Melebihi Batas' : b.status === 'warning' ? 'Hampir Habis' : 'Aman';
            return [
              b.categoryName,
              formatRupiahJs(b.budget && b.budget.limit),
              formatRupiahJs(b.spent),
              formatRupiahJs(b.remaining),
              String(b.percentage) + '%',
              stTxt,
            ];
          })
        : [['Belum ada anggaran yang ditetapkan pada bulan ini', '-', '-', '-', '-', '-']],
    });
    y = getLastTableYJs(doc, y + 20) + 7;

    // Section 6: Goals, Bills, Debts
    y = drawPdfHeading(
      doc,
      '6. Target Tabungan, Tagihan Rutin & Utang/Piutang',
      'Rekap rencana tabungan, jadwal kewajiban bulanan, dan catatan pinjaman',
      y
    );

    if (goals.length > 0) {
      runAutoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX },
        theme: 'striped',
        headStyles: { fillColor: [4, 120, 87], textColor: 255, fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 2.2 },
        head: [['Target Tabungan', 'Terkumpul', 'Target', 'Progres', 'Tenggat']],
        body: goals.map(function (g) {
          var pct = Math.min(100, Math.round((g.currentAmount / Math.max(1, g.targetAmount)) * 100));
          return [g.name, formatRupiahJs(g.currentAmount), formatRupiahJs(g.targetAmount), String(pct) + '%', formatDateIdJs(g.deadline)];
        }),
      });
      y = getLastTableYJs(doc, y + 20) + 5;
    }

    if (bills.length > 0) {
      runAutoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX },
        theme: 'striped',
        headStyles: { fillColor: [124, 58, 237], textColor: 255, fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 2.2 },
        head: [['Tagihan Rutin', 'Tgl Jatuh Tempo', 'Dompet', 'Nominal', 'Status Bulan Ini']],
        body: bills.map(function (b) {
          return [
            b.name,
            'Tanggal ' + b.dueDay,
            walletMap[b.walletId] || '-',
            formatRupiahJs(b.amount),
            b.lastPaidMonth === selectedMonth ? 'Sudah Dibayar' : 'Belum Dibayar',
          ];
        }),
      });
      y = getLastTableYJs(doc, y + 20) + 5;
    }

    if (debts.length > 0) {
      runAutoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX },
        theme: 'striped',
        headStyles: { fillColor: [217, 119, 6], textColor: 255, fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 2.2 },
        head: [['Pihak', 'Jenis', 'Nominal', 'Jatuh Tempo', 'Status', 'Catatan']],
        body: debts.map(function (d) {
          return [
            d.personName,
            d.kind === 'receivable' ? 'Piutang' : 'Utang Saya',
            formatRupiahJs(d.amount),
            formatDateIdJs(d.dueDate),
            d.isPaid ? 'Lunas' : 'Belum Lunas',
            d.note || '-',
          ];
        }),
      });
      y = getLastTableYJs(doc, y + 20) + 7;
    } else if (goals.length === 0 && bills.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Belum ada target tabungan, tagihan rutin, maupun catatan utang/piutang.', marginX, y + 3);
      y += 10;
    }

    // Section 7: Full Transaction History
    var sortedAllTx = transactions.slice().sort(function (a, b) {
      if (b.date !== a.date) return String(b.date || '').localeCompare(String(a.date || ''));
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

    y = drawPdfHeading(
      doc,
      '7. Riwayat Lengkap Seluruh Transaksi (' + sortedAllTx.length + ')',
      'Daftar lengkap catatan pemasukan, pengeluaran, dan transfer antar dompet',
      y
    );

    runAutoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8 },
      styles: { fontSize: 7.5, cellPadding: 2.1, overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 23 },
        1: { cellWidth: 22 },
        2: { cellWidth: 30 },
        3: { cellWidth: 34 },
        4: { cellWidth: 'auto' },
        5: { cellWidth: 28, halign: 'right' },
      },
      head: [['Tanggal', 'Tipe', 'Kategori', 'Dompet', 'Catatan', 'Nominal']],
      body: sortedAllTx.length > 0
        ? sortedAllTx.map(function (tx) {
            var typeLabel = tx.type === 'income' ? 'Pemasukan' : tx.type === 'transfer' ? 'Transfer' : 'Pengeluaran';
            var catLabel = tx.type === 'transfer' ? 'Transfer Dompet' : catMap[tx.categoryId] || '-';
            var walLabel = tx.type === 'transfer'
              ? (walletMap[tx.walletId] || '-') + ' -> ' + (walletMap[tx.toWalletId] || '-')
              : walletMap[tx.walletId] || '-';
            var sign = tx.type === 'income' ? '+' : tx.type === 'transfer' ? '' : '-';
            return [
              formatDateIdJs(tx.date),
              typeLabel,
              catLabel,
              walLabel,
              tx.note || '-',
              sign + formatRupiahJs(tx.amount),
            ];
          })
        : [['-', '-', '-', '-', 'Belum ada transaksi yang tercatat.', 'Rp 0']],
    });

    // Page footers
    var totalPages = doc.getNumberOfPages();
    var pageHeight = doc.internal.pageSize.getHeight();
    for (var p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(
        'AnggaFinance — Cadangan Data Statistik Lengkap · ' + user.name + ' (' + user.identifier + ')',
        marginX,
        pageHeight - 7
      );
      doc.text('Halaman ' + p + ' dari ' + totalPages, pageWidth - marginX, pageHeight - 7, { align: 'right' });
    }

    var safeMonth = String(selectedMonth || 'backup').replace(/[^0-9-]/g, '');
    doc.save('anggafinance-laporan-lengkap-' + safeMonth + '.pdf');
  }

  function confirmDownloadPdf() {
    var payload = getPdfPayload();
    if (!payload) return;
    var monthLabel = payload.selectedMonthLabel || payload.selectedMonth || '';
    var desc = 'Buat dan unduh file PDF laporan statistik lengkap untuk periode ' + monthLabel + ' (ringkasan, grafik, dompet, kategori, anggaran, target, tagihan, utang/piutang, dan seluruh riwayat transaksi)?';
    if (payload.hideBalances) {
      desc += ' Catatan: seluruh angka saldo asli akan tetap ditampilkan penuh di dalam dokumen PDF.';
    }
    openConfirm({
      variant: 'primary',
      title: 'Unduh Backup PDF Lengkap?',
      description: desc,
      confirmLabel: 'Ya, Unduh PDF',
      onConfirm: function () {
        downloadFullStatisticsPdf();
      },
    });
  }

  function buildDynamicConfirmOptions(form) {
    var mode = form.dataset.confirmDynamic || '';
    var title = form.dataset.confirmTitle || 'Konfirmasi Tindakan';
    var desc = form.dataset.confirmDesc || 'Lanjutkan tindakan ini?';
    var confirmLabel = form.dataset.confirmLabel || 'Ya, Lanjutkan';
    var variant = form.dataset.confirmVariant || 'primary';

    if (mode === 'wallet') {
      var isEdit = !!(byId('wal-id') && byId('wal-id').value);
      var wName = (byId('wal-name') && byId('wal-name').value.trim()) || 'Dompet';
      var wBal = byId('wal-balance') ? byId('wal-balance').value : 0;
      title = isEdit ? 'Simpan Perubahan Dompet?' : 'Tambah Dompet Baru?';
      desc = (isEdit ? 'Perbarui' : 'Tambahkan') + ' dompet "' + wName + '" dengan saldo ' + formatRupiahJs(wBal) + '?';
      confirmLabel = 'Ya, Simpan';
    } else if (mode === 'budget') {
      var catSel = byId('bud-cat');
      var catName = catSel && catSel.options[catSel.selectedIndex] ? catSel.options[catSel.selectedIndex].text : 'Kategori';
      var lim = byId('bud-limit') ? byId('bud-limit').value : 0;
      var mLabel = form.dataset.monthLabel || 'bulan ini';
      desc = 'Tetapkan batas anggaran kategori "' + catName + '" sebesar ' + formatRupiahJs(lim) + ' untuk bulan ' + mLabel + '?';
    } else if (mode === 'goal') {
      var gName = (byId('goal-name') && byId('goal-name').value.trim()) || 'Target';
      var gTarget = byId('goal-target') ? byId('goal-target').value : 0;
      desc = 'Buat target tabungan "' + gName + '" dengan target ' + formatRupiahJs(gTarget) + '?';
    } else if (mode === 'deposit') {
      var dGoal = (byId('dep-goal-name') && byId('dep-goal-name').value) || 'Target';
      var dAmt = byId('dep-amount') ? byId('dep-amount').value : 0;
      var dWalSel = byId('dep-wallet');
      var dWalName = dWalSel && dWalSel.options[dWalSel.selectedIndex] ? dWalSel.options[dWalSel.selectedIndex].text : 'Dompet';
      desc = 'Setor ' + formatRupiahJs(dAmt) + ' ke target "' + dGoal + '" dari dompet ' + dWalName + '? Saldo dompet akan berkurang otomatis.';
    } else if (mode === 'bill') {
      var bName = (byId('bill-name') && byId('bill-name').value.trim()) || 'Tagihan';
      var bAmt = byId('bill-amt') ? byId('bill-amt').value : 0;
      var bDay = byId('bill-day') ? byId('bill-day').value : 1;
      desc = 'Simpan pengingat tagihan "' + bName + '" sebesar ' + formatRupiahJs(bAmt) + ' setiap tanggal ' + bDay + '?';
    } else if (mode === 'debt') {
      var dKind = byId('debt-kind-input') && byId('debt-kind-input').value === 'receivable' ? 'piutang' : 'utang';
      var dPerson = (byId('debt-person') && byId('debt-person').value.trim()) || 'Pihak';
      var debtAmt = byId('debt-amt') ? byId('debt-amt').value : 0;
      desc = 'Catat ' + dKind + ' atas nama "' + dPerson + '" sebesar ' + formatRupiahJs(debtAmt) + '?';
    } else if (mode === 'profile-name') {
      var pName = (byId('profile-name-input') && byId('profile-name-input').value.trim()) || '';
      desc = 'Ubah nama tampilan profil Anda menjadi "' + pName + '"?';
    } else if (mode === 'profile-pass') {
      var pErr = byId('profile-pass-err');
      var newP = byId('profile-new-pass') ? byId('profile-new-pass').value : '';
      var confP = byId('profile-conf-pass') ? byId('profile-conf-pass').value : '';
      if (pErr) pErr.classList.add('hidden');
      if (newP.length < 6) {
        if (pErr) {
          pErr.textContent = 'Kata sandi baru minimal 6 karakter.';
          pErr.classList.remove('hidden');
        }
        return null;
      }
      if (newP !== confP) {
        if (pErr) {
          pErr.textContent = 'Konfirmasi kata sandi baru tidak cocok.';
          pErr.classList.remove('hidden');
        }
        return null;
      }
    } else if (mode === 'category') {
      var cErr = byId('cat-form-err');
      var cId = (byId('cat-id-input') && byId('cat-id-input').value) || '';
      var cName = (byId('cat-name-input') && byId('cat-name-input').value.trim()) || '';
      var cType = (byId('cat-type-input') && byId('cat-type-input').value) === 'income' ? 'pemasukan' : 'pengeluaran';
      if (cErr) cErr.classList.add('hidden');
      if (cName.length < 2) {
        if (cErr) {
          cErr.textContent = 'Nama kategori minimal 2 karakter.';
          cErr.classList.remove('hidden');
        }
        return null;
      }
      title = cId ? 'Simpan Perubahan Kategori?' : 'Tambah Kategori Baru?';
      desc = (cId ? 'Perbarui' : 'Tambahkan') + ' kategori ' + cType + ' "' + cName + '"?';
      confirmLabel = cId ? 'Ya, Simpan' : 'Ya, Tambahkan';
    }

    return {
      variant: variant,
      title: title,
      description: desc,
      confirmLabel: confirmLabel,
    };
  }

  function init() {
    // Auth form confirmation on register
    var authForm = byId('auth-form');
    if (authForm) {
      authForm.addEventListener('submit', function (ev) {
        if (authForm.dataset.confirmedOnce === '1') return;
        var mode = byId('auth-action-input') ? byId('auth-action-input').value : 'login';
        if (mode !== 'register') return;

        ev.preventDefault();
        var nameVal = (byId('auth-name') && byId('auth-name').value.trim()) || '';
        var idVal = (byId('auth-identifier') && byId('auth-identifier').value.trim()) || '';
        var passVal = (byId('auth-password') && byId('auth-password').value) || '';
        var confVal = (byId('auth-confirm') && byId('auth-confirm').value) || '';
        var errorBox = byId('auth-error-box');

        var errMsg = '';
        if (nameVal.length < 2) errMsg = 'Nama lengkap minimal 2 karakter.';
        else if (idVal.length < 3) errMsg = 'Email atau username minimal 3 karakter.';
        else if (passVal.length < 6) errMsg = 'Kata sandi minimal 6 karakter.';
        else if (passVal !== confVal) errMsg = 'Konfirmasi kata sandi tidak cocok.';

        if (errMsg) {
          if (errorBox) {
            errorBox.textContent = errMsg;
            errorBox.classList.remove('hidden');
          }
          return;
        }
        if (errorBox) errorBox.classList.add('hidden');

        openConfirm({
          variant: 'primary',
          title: 'Buat Akun Baru?',
          description: 'Daftarkan akun baru atas nama "' + nameVal + '" dengan ID "' + idVal + '"? Anda dapat langsung mulai mencatat keuangan setelah akun dibuat.',
          confirmLabel: 'Ya, Buat Akun',
          onConfirm: function () {
            submitFormDirectly(authForm);
          },
        });
      });
    }

    // Transaction form confirmation
    var txForm = byId('tx-form');
    if (txForm) {
      txForm.addEventListener('submit', function (ev) {
        if (txForm.dataset.confirmedOnce === '1') return;
        ev.preventDefault();

        var errEl = byId('tx-modal-error');
        if (errEl) errEl.classList.add('hidden');

        var txId = byId('tx-id-input') ? byId('tx-id-input').value : '';
        var type = byId('tx-type-input') ? byId('tx-type-input').value : 'expense';
        var amt = Number(byId('tx-amount') ? byId('tx-amount').value : 0);
        var walletSelect = byId('tx-wallet');
        var toWalletSelect = byId('tx-to-wallet');
        var newWalletInput = byId('tx-new-wallet');

        if (!amt || amt <= 0) {
          if (errEl) {
            errEl.textContent = 'Masukkan nominal transaksi lebih dari Rp 0.';
            errEl.classList.remove('hidden');
          }
          return;
        }

        if (type === 'transfer') {
          if (!walletSelect || !toWalletSelect || walletSelect.options.length < 2 || !toWalletSelect.value || toWalletSelect.value === walletSelect.value) {
            if (errEl) {
              errEl.textContent = 'Dompet tujuan transfer harus berbeda dengan dompet asal (minimal 2 dompet).';
              errEl.classList.remove('hidden');
            }
            return;
          }
        }

        var walletName = '-';
        if (newWalletInput && newWalletInput.value.trim()) {
          walletName = newWalletInput.value.trim();
        } else if (walletSelect && walletSelect.options[walletSelect.selectedIndex]) {
          walletName = walletSelect.options[walletSelect.selectedIndex].text;
        }

        var typeLabel = type === 'income' ? 'Pemasukan' : type === 'transfer' ? 'Transfer' : 'Pengeluaran';
        var verb = txId ? 'diperbarui' : 'dicatat';

        openConfirm({
          variant: 'primary',
          title: txId ? 'Simpan Perubahan Transaksi?' : 'Simpan Transaksi Baru?',
          description: typeLabel + ' sebesar ' + formatRupiahJs(amt) + ' akan ' + verb + ' pada dompet ' + walletName + '.',
          confirmLabel: txId ? 'Ya, Simpan Perubahan' : 'Ya, Simpan',
          onConfirm: function () {
            submitFormDirectly(txForm);
          },
        });
      });
    }

    // Generic confirmed forms
    document.querySelectorAll('.js-confirm-form').forEach(function (form) {
      form.addEventListener('submit', function (ev) {
        if (form.dataset.confirmedOnce === '1') return;
        ev.preventDefault();
        var opts = buildDynamicConfirmOptions(form);
        if (!opts) return;
        opts.onConfirm = function () {
          submitFormDirectly(form);
        };
        openConfirm(opts);
      });
    });

    // Interactive Cashflow Bar Chart hover
    document.querySelectorAll('.js-bar-chart').forEach(function (chart) {
      var tooltip = chart.querySelector('.js-bar-tooltip');
      var lbl = chart.querySelector('.js-bt-label');
      var incEl = chart.querySelector('.js-bt-inc');
      var expEl = chart.querySelector('.js-bt-exp');
      var groups = chart.querySelectorAll('.js-bar-group');

      groups.forEach(function (g) {
        g.addEventListener('mouseenter', function () {
          if (tooltip && lbl && incEl && expEl) {
            lbl.textContent = 'Periode ' + (g.dataset.label || '');
            incEl.textContent = 'Masuk: ' + (g.dataset.inc || 'Rp 0');
            expEl.textContent = 'Keluar: ' + (g.dataset.exp || 'Rp 0');
            tooltip.classList.remove('hidden');
          }
          groups.forEach(function (other) {
            var bg = other.querySelector('.js-bar-bg');
            var rects = other.querySelectorAll('.js-bar-rect');
            var active = other === g;
            if (bg) bg.setAttribute('fill', active ? '#F1F5F9' : 'transparent');
            rects.forEach(function (r) {
              r.setAttribute('opacity', active ? '1' : '0.45');
            });
          });
        });

        g.addEventListener('mouseleave', function () {
          if (tooltip) tooltip.classList.add('hidden');
          groups.forEach(function (other) {
            var bg = other.querySelector('.js-bar-bg');
            var rects = other.querySelectorAll('.js-bar-rect');
            if (bg) bg.setAttribute('fill', 'transparent');
            rects.forEach(function (r) {
              r.setAttribute('opacity', '1');
            });
          });
        });
      });
    });

    // Interactive Donut Chart hover
    document.querySelectorAll('.js-donut-chart').forEach(function (donut) {
      var centerLabel = donut.querySelector('.js-donut-center-label');
      var centerValue = donut.querySelector('.js-donut-center-value');
      var defaultLabel = donut.dataset.defaultLabel || 'Total Keluar';
      var defaultValue = donut.dataset.defaultValue || 'Rp 0';
      var slices = donut.querySelectorAll('.js-donut-slice');
      var legends = donut.querySelectorAll('.js-donut-legend');

      function activate(catId, name, value) {
        if (centerLabel) centerLabel.textContent = name;
        if (centerValue) centerValue.textContent = value;
        slices.forEach(function (s) {
          s.setAttribute('opacity', s.dataset.catId === catId ? '1' : '0.3');
        });
      }

      function reset() {
        if (centerLabel) centerLabel.textContent = defaultLabel;
        if (centerValue) centerValue.textContent = defaultValue;
        slices.forEach(function (s) {
          s.setAttribute('opacity', '1');
        });
      }

      slices.forEach(function (s) {
        s.addEventListener('mouseenter', function () {
          activate(s.dataset.catId, s.dataset.name, s.dataset.value);
        });
        s.addEventListener('mouseleave', reset);
      });

      legends.forEach(function (l) {
        l.addEventListener('mouseenter', function () {
          activate(l.dataset.catId, l.dataset.name, l.dataset.value);
        });
        l.addEventListener('mouseleave', reset);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.LandeanApp = {
    openConfirm: openConfirm,
    cancelConfirm: cancelConfirm,
    acceptConfirm: acceptConfirm,
    switchAuthMode: switchAuthMode,
    toggleAuthPassword: toggleAuthPassword,
    openNewTx: openNewTx,
    openEditTx: openEditTx,
    closeTxModal: closeTxModal,
    setTxType: setTxType,
    selectTxCategory: selectTxCategory,
    confirmDeleteEditingTx: confirmDeleteEditingTx,
    openProfileModal: openProfileModal,
    closeProfileModal: closeProfileModal,
    handleAvatarFileChange: handleAvatarFileChange,
    openCategoryModal: openCategoryModal,
    closeCategoryModal: closeCategoryModal,
    openCategoryModalFromTx: openCategoryModalFromTx,
    setCatModalTab: setCatModalTab,
    editCategory: editCategory,
    resetCategoryForm: resetCategoryForm,
    selectCatColor: selectCatColor,
    selectCatIcon: selectCatIcon,
    confirmLogout: confirmLogout,
    openWalletModal: openWalletModal,
    closeWalletModal: closeWalletModal,
    selectWalletColor: selectWalletColor,
    openBudgetModal: openBudgetModal,
    openGoalModal: openGoalModal,
    openDepositModal: openDepositModal,
    openModal: openModal,
    closeModal: closeModal,
    setDebtKind: setDebtKind,
    confirmRestoreJson: confirmRestoreJson,
    confirmDownloadPdf: confirmDownloadPdf,
    downloadFullStatisticsPdf: downloadFullStatisticsPdf,
  };
})();
