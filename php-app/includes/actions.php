<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/finance.php';

function handle_post_request(string $activePage, string $selectedMonth): never
{
    if (!verify_csrf_token($_POST['_csrf'] ?? null)) {
        set_flash('error', 'Sesi formulir tidak valid atau kedaluwarsa. Silakan ulangi tindakan Anda.');
        redirect_to(build_app_url(['page' => $activePage, 'month' => $selectedMonth]));
    }

    $action = (string) ($_POST['action'] ?? '');
    $returnPage = (string) ($_POST['return_page'] ?? $activePage);
    $allowedPages = ['dashboard', 'transactions', 'wallets', 'budgets', 'bills', 'reports'];
    if (!in_array($returnPage, $allowedPages, true)) {
        $returnPage = 'dashboard';
    }
    $returnMonth = (string) ($_POST['return_month'] ?? $selectedMonth);
    if (!is_valid_month_key($returnMonth)) {
        $returnMonth = get_current_month_key();
    }

    // Unauthenticated actions
    if ($action === 'login') {
        $identifier = (string) ($_POST['identifier'] ?? '');
        $password = (string) ($_POST['password'] ?? '');
        try {
            $user = authenticate_user_account($identifier, $password);
            set_flash('success', 'Selamat datang kembali, ' . $user['name'] . '.');
            redirect_to(build_app_url(['page' => 'dashboard']));
        } catch (Throwable $ex) {
            set_auth_form_state([
                'mode' => 'login',
                'identifier' => $identifier,
                'error' => $ex->getMessage(),
            ]);
            redirect_to(build_app_url());
        }
    }

    if ($action === 'register') {
        $name = (string) ($_POST['name'] ?? '');
        $identifier = (string) ($_POST['identifier'] ?? '');
        $password = (string) ($_POST['password'] ?? '');
        $confirmPassword = (string) ($_POST['confirm_password'] ?? '');

        if ($password !== $confirmPassword) {
            set_auth_form_state([
                'mode' => 'register',
                'name' => $name,
                'identifier' => $identifier,
                'error' => 'Konfirmasi kata sandi tidak cocok.',
            ]);
            redirect_to(build_app_url(['auth' => 'register']));
        }

        try {
            $user = register_user_account($name, $identifier, $password);
            set_flash('success', 'Akun "' . $user['name'] . '" berhasil dibuat. Selamat mencatat keuangan!');
            redirect_to(build_app_url(['page' => 'dashboard']));
        } catch (Throwable $ex) {
            set_auth_form_state([
                'mode' => 'register',
                'name' => $name,
                'identifier' => $identifier,
                'error' => $ex->getMessage(),
            ]);
            redirect_to(build_app_url(['auth' => 'register']));
        }
    }

    // Protected actions require an authenticated user
    $user = get_current_user_record();
    if ($user === null) {
        set_flash('error', 'Silakan masuk ke akun Anda terlebih dahulu.');
        redirect_to(build_app_url());
    }

    $userId = $user['id'];

    if ($action === 'logout') {
        logout_user();
        redirect_to(build_app_url());
    }

    if ($action === 'toggle_privacy') {
        $_SESSION['hide_balances'] = !((bool) ($_SESSION['hide_balances'] ?? false));
        redirect_to(build_app_url(['page' => $returnPage, 'month' => $returnMonth]));
    }

    if ($action === 'update_profile') {
        $name = (string) ($_POST['name'] ?? '');
        try {
            update_user_profile_name($userId, $name);
            set_flash('success', 'Nama profil berhasil diperbarui.');
        } catch (Throwable $ex) {
            set_flash('error', $ex->getMessage());
        }
        redirect_to(build_app_url(['page' => $returnPage, 'month' => $returnMonth]));
    }

    if ($action === 'update_avatar') {
        $removeAvatar = ((string) ($_POST['remove_avatar'] ?? '')) === '1';
        try {
            if ($removeAvatar) {
                update_user_avatar($userId, null);
                set_flash('success', 'Foto profil dihapus dan dikembalikan ke inisial nama.');
            } else {
                $avatarData = trim((string) ($_POST['avatar_data'] ?? ''));
                if ($avatarData === '' && isset($_FILES['avatar_file']) && is_array($_FILES['avatar_file'])) {
                    $file = $_FILES['avatar_file'];
                    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_OK && ($file['size'] ?? 0) <= 300 * 1024) {
                        $rawBytes = file_get_contents((string) $file['tmp_name']);
                        $imgInfo = is_string($rawBytes) ? @getimagesizefromstring($rawBytes) : false;
                        $mime = is_array($imgInfo) ? strtolower((string) ($imgInfo['mime'] ?? '')) : '';
                        if (is_string($rawBytes) && in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
                            $avatarData = 'data:' . $mime . ';base64,' . base64_encode($rawBytes);
                        }
                    }
                }
                if ($avatarData === '') {
                    throw new InvalidArgumentException('Pilih gambar PNG, JPG, atau WEBP dengan ukuran yang sesuai.');
                }
                update_user_avatar($userId, $avatarData);
                set_flash('success', 'Foto profil berhasil diperbarui.');
            }
        } catch (Throwable $ex) {
            set_flash('error', $ex->getMessage());
        }
        redirect_to(build_app_url(['page' => $returnPage, 'month' => $returnMonth]));
    }

    if ($action === 'change_password') {
        $curr = (string) ($_POST['current_password'] ?? '');
        $newPass = (string) ($_POST['new_password'] ?? '');
        $confPass = (string) ($_POST['confirm_password'] ?? '');
        try {
            change_user_password($userId, $curr, $newPass, $confPass);
            set_flash('success', 'Kata sandi berhasil diperbarui.');
        } catch (Throwable $ex) {
            set_flash('error', $ex->getMessage());
        }
        redirect_to(build_app_url(['page' => $returnPage, 'month' => $returnMonth]));
    }

    $state = load_user_finance_state($userId);

    switch ($action) {
        case 'save_tx': {
            $editId = trim((string) ($_POST['tx_id'] ?? ''));
            $type = (string) ($_POST['type'] ?? 'expense');
            if (!in_array($type, ['income', 'expense', 'transfer'], true)) {
                $type = 'expense';
            }
            $rawAmount = preg_replace('/[^\d]/', '', (string) ($_POST['amount'] ?? '0')) ?? '0';
            $amount = (int) $rawAmount;
            $categoryId = trim((string) ($_POST['category_id'] ?? ''));
            $walletId = trim((string) ($_POST['wallet_id'] ?? ''));
            $newWalletName = trim((string) ($_POST['new_wallet_name'] ?? ''));
            $toWalletId = trim((string) ($_POST['to_wallet_id'] ?? ''));
            $date = trim((string) ($_POST['date'] ?? get_today_iso_date()));
            $note = trim((string) ($_POST['note'] ?? ''));

            if ($amount <= 0) {
                set_flash('error', 'Nominal transaksi harus lebih dari Rp 0.');
                break;
            }
            if (!is_valid_iso_date($date)) {
                $date = get_today_iso_date();
            }

            if (count($state['wallets']) === 0) {
                if ($type === 'transfer') {
                    set_flash('error', 'Tambahkan minimal 2 dompet terlebih dahulu untuk melakukan transfer.');
                    break;
                }
                if ($newWalletName === '') {
                    set_flash('error', 'Masukkan nama dompet awal untuk menyimpan transaksi.');
                    break;
                }
                $walletId = generate_id('wal');
                $state['wallets'][] = [
                    'id' => $walletId,
                    'name' => mb_substr($newWalletName, 0, 80, 'UTF-8'),
                    'type' => 'cash',
                    'balance' => 0,
                    'icon' => 'wallet',
                    'color' => '#059669',
                ];
            }

            $walletExists = false;
            $toWalletExists = false;
            foreach ($state['wallets'] as $w) {
                if ($w['id'] === $walletId) {
                    $walletExists = true;
                }
                if ($w['id'] === $toWalletId) {
                    $toWalletExists = true;
                }
            }
            if (!$walletExists) {
                set_flash('error', 'Dompet sumber tidak ditemukan.');
                break;
            }
            if ($type === 'transfer') {
                if (!$toWalletExists || $toWalletId === $walletId) {
                    set_flash('error', 'Dompet tujuan transfer harus berbeda dengan dompet asal.');
                    break;
                }
                $categoryId = 'transfer';
                if ($note === '') {
                    $note = 'Transfer antar dompet';
                }
            } else {
                $catValid = false;
                foreach ($state['categories'] as $c) {
                    if ($c['id'] === $categoryId && $c['type'] === $type) {
                        $catValid = true;
                        break;
                    }
                }
                if (!$catValid) {
                    foreach ($state['categories'] as $c) {
                        if ($c['type'] === $type) {
                            $categoryId = $c['id'];
                            $catValid = true;
                            break;
                        }
                    }
                }
                if (!$catValid) {
                    $categoryId = $type === 'income' ? 'cat-lainnya-in' : 'cat-lainnya-out';
                }
            }

            if ($editId !== '') {
                $found = false;
                foreach ($state['transactions'] as $idx => $existingTx) {
                    if ($existingTx['id'] === $editId) {
                        $state['wallets'] = apply_transaction_to_wallets($state['wallets'], $existingTx, -1);
                        $updatedTx = [
                            'id' => $editId,
                            'type' => $type,
                            'amount' => $amount,
                            'categoryId' => $categoryId,
                            'walletId' => $walletId,
                            'date' => $date,
                            'note' => mb_substr($note, 0, 160, 'UTF-8'),
                            'createdAt' => (string) ($existingTx['createdAt'] ?? date('c')),
                        ];
                        if ($type === 'transfer') {
                            $updatedTx['toWalletId'] = $toWalletId;
                        }
                        $state['transactions'][$idx] = $updatedTx;
                        $state['wallets'] = apply_transaction_to_wallets($state['wallets'], $updatedTx, 1);
                        $found = true;
                        break;
                    }
                }
                if (!$found) {
                    set_flash('error', 'Transaksi yang akan diubah tidak ditemukan.');
                    break;
                }
                save_user_finance_state($userId, $state);
                set_flash('success', 'Perubahan transaksi berhasil disimpan.');
            } else {
                $newTx = [
                    'id' => generate_id('tx'),
                    'type' => $type,
                    'amount' => $amount,
                    'categoryId' => $categoryId,
                    'walletId' => $walletId,
                    'date' => $date,
                    'note' => mb_substr($note, 0, 160, 'UTF-8'),
                    'createdAt' => date('c'),
                ];
                if ($type === 'transfer') {
                    $newTx['toWalletId'] = $toWalletId;
                }
                array_unshift($state['transactions'], $newTx);
                $state['wallets'] = apply_transaction_to_wallets($state['wallets'], $newTx, 1);
                save_user_finance_state($userId, $state);
                set_flash('success', 'Transaksi baru berhasil dicatat.');
            }
            break;
        }

        case 'delete_tx': {
            $txId = trim((string) ($_POST['tx_id'] ?? ''));
            $newTransactions = [];
            $deleted = null;
            foreach ($state['transactions'] as $tx) {
                if ($tx['id'] === $txId && $deleted === null) {
                    $deleted = $tx;
                    continue;
                }
                $newTransactions[] = $tx;
            }
            if ($deleted !== null) {
                $state['transactions'] = $newTransactions;
                $state['wallets'] = apply_transaction_to_wallets($state['wallets'], $deleted, -1);
                save_user_finance_state($userId, $state);
                set_flash('success', 'Transaksi berhasil dihapus dan saldo dompet telah disesuaikan.');
            }
            break;
        }

        case 'save_wallet': {
            $walletId = trim((string) ($_POST['wallet_id'] ?? ''));
            $name = trim((string) ($_POST['name'] ?? ''));
            $type = (string) ($_POST['type'] ?? 'bank');
            if (!in_array($type, ['bank', 'ewallet', 'cash', 'savings'], true)) {
                $type = 'bank';
            }
            $balance = (int) round((float) ($_POST['balance'] ?? 0));
            $color = sanitize_hex_color((string) ($_POST['color'] ?? '#0284C7'), '#0284C7');
            $accountNumber = trim((string) ($_POST['account_number'] ?? ''));
            $icon = match ($type) {
                'bank' => 'landmark',
                'ewallet' => 'smartphone',
                'savings' => 'piggy-bank',
                default => 'wallet',
            };

            if ($name === '') {
                set_flash('error', 'Nama dompet wajib diisi.');
                break;
            }

            if ($walletId !== '') {
                foreach ($state['wallets'] as &$w) {
                    if ($w['id'] === $walletId) {
                        $w['name'] = mb_substr($name, 0, 80, 'UTF-8');
                        $w['type'] = $type;
                        $w['balance'] = $balance;
                        $w['color'] = $color;
                        $w['icon'] = $icon;
                        if ($accountNumber !== '') {
                            $w['accountNumber'] = mb_substr($accountNumber, 0, 40, 'UTF-8');
                        } else {
                            unset($w['accountNumber']);
                        }
                        break;
                    }
                }
                unset($w);
                save_user_finance_state($userId, $state);
                set_flash('success', 'Perubahan dompet berhasil disimpan.');
            } else {
                $newWallet = [
                    'id' => generate_id('wal'),
                    'name' => mb_substr($name, 0, 80, 'UTF-8'),
                    'type' => $type,
                    'balance' => $balance,
                    'color' => $color,
                    'icon' => $icon,
                ];
                if ($accountNumber !== '') {
                    $newWallet['accountNumber'] = mb_substr($accountNumber, 0, 40, 'UTF-8');
                }
                $state['wallets'][] = $newWallet;
                save_user_finance_state($userId, $state);
                set_flash('success', 'Dompet baru berhasil ditambahkan.');
            }
            break;
        }

        case 'delete_wallet': {
            $walletId = trim((string) ($_POST['wallet_id'] ?? ''));
            $state['wallets'] = array_values(array_filter(
                $state['wallets'],
                static fn($w) => ($w['id'] ?? '') !== $walletId
            ));
            save_user_finance_state($userId, $state);
            set_flash('success', 'Dompet berhasil dihapus.');
            break;
        }

        case 'save_category': {
            $catId = trim((string) ($_POST['category_id'] ?? ''));
            $catName = trim((string) ($_POST['name'] ?? ''));
            $catType = ($_POST['type'] ?? 'expense') === 'income' ? 'income' : 'expense';
            $catIcon = sanitize_icon_key((string) ($_POST['icon'] ?? 'more-horizontal'), 'more-horizontal');
            $catColor = sanitize_hex_color((string) ($_POST['color'] ?? '#059669'), '#059669');

            if (mb_strlen($catName, 'UTF-8') < 2) {
                set_flash('error', 'Nama kategori minimal 2 karakter.');
                break;
            }
            $cleanCatName = mb_substr($catName, 0, 50, 'UTF-8');
            $dupFound = false;
            foreach ($state['categories'] as $c) {
                if (
                    ($c['id'] ?? '') !== $catId &&
                    ($c['type'] ?? '') === $catType &&
                    mb_strtolower(trim((string) ($c['name'] ?? '')), 'UTF-8') === mb_strtolower($cleanCatName, 'UTF-8')
                ) {
                    $dupFound = true;
                    break;
                }
            }
            if ($dupFound) {
                set_flash('error', 'Kategori "' . $cleanCatName . '" sudah tersedia pada tipe ini.');
                break;
            }

            if ($catId !== '') {
                $updatedCat = false;
                foreach ($state['categories'] as &$c) {
                    if (($c['id'] ?? '') === $catId) {
                        $c['name'] = $cleanCatName;
                        $c['type'] = $catType;
                        $c['icon'] = $catIcon;
                        $c['color'] = $catColor;
                        $updatedCat = true;
                        break;
                    }
                }
                unset($c);
                if (!$updatedCat) {
                    set_flash('error', 'Kategori yang akan diubah tidak ditemukan.');
                    break;
                }
                save_user_finance_state($userId, $state);
                set_flash('success', 'Perubahan kategori "' . $cleanCatName . '" berhasil disimpan.');
            } else {
                $state['categories'][] = [
                    'id' => generate_id('cat'),
                    'name' => $cleanCatName,
                    'type' => $catType,
                    'icon' => $catIcon,
                    'color' => $catColor,
                ];
                save_user_finance_state($userId, $state);
                set_flash('success', 'Kategori baru "' . $cleanCatName . '" berhasil ditambahkan.');
            }
            break;
        }

        case 'delete_category': {
            $catId = trim((string) ($_POST['category_id'] ?? ''));
            $target = null;
            foreach ($state['categories'] as $c) {
                if (($c['id'] ?? '') === $catId) {
                    $target = $c;
                    break;
                }
            }
            if ($target === null) {
                set_flash('error', 'Kategori tidak ditemukan.');
                break;
            }
            $sameTypeCount = count(array_filter(
                $state['categories'],
                static fn($c) => ($c['type'] ?? '') === ($target['type'] ?? '')
            ));
            if ($sameTypeCount <= 1) {
                set_flash('error', 'Minimal 1 kategori harus dipertahankan untuk setiap tipe.');
                break;
            }
            $state['categories'] = array_values(array_filter(
                $state['categories'],
                static fn($c) => ($c['id'] ?? '') !== $catId
            ));
            save_user_finance_state($userId, $state);
            set_flash('success', 'Kategori "' . ($target['name'] ?? '') . '" berhasil dihapus.');
            break;
        }

        case 'save_budget': {
            $categoryId = trim((string) ($_POST['category_id'] ?? ''));
            $limit = max(0, (int) round((float) ($_POST['limit'] ?? 0)));
            if ($categoryId === '' || $limit <= 0) {
                set_flash('error', 'Kategori dan batas anggaran wajib diisi dengan benar.');
                break;
            }
            $updated = false;
            foreach ($state['budgets'] as &$b) {
                if ($b['categoryId'] === $categoryId && $b['monthKey'] === $returnMonth) {
                    $b['limit'] = $limit;
                    $updated = true;
                    break;
                }
            }
            unset($b);
            if (!$updated) {
                $state['budgets'][] = [
                    'id' => generate_id('bud'),
                    'categoryId' => $categoryId,
                    'monthKey' => $returnMonth,
                    'limit' => $limit,
                ];
            }
            save_user_finance_state($userId, $state);
            set_flash('success', 'Batas anggaran berhasil disimpan.');
            break;
        }

        case 'delete_budget': {
            $budgetId = trim((string) ($_POST['budget_id'] ?? ''));
            $state['budgets'] = array_values(array_filter(
                $state['budgets'],
                static fn($b) => ($b['id'] ?? '') !== $budgetId
            ));
            save_user_finance_state($userId, $state);
            set_flash('success', 'Anggaran berhasil dihapus.');
            break;
        }

        case 'add_goal': {
            $name = trim((string) ($_POST['name'] ?? ''));
            $target = max(0, (int) round((float) ($_POST['target_amount'] ?? 0)));
            $current = max(0, (int) round((float) ($_POST['current_amount'] ?? 0)));
            $deadline = trim((string) ($_POST['deadline'] ?? get_today_iso_date()));
            if ($name === '' || $target <= 0) {
                set_flash('error', 'Nama target dan nominal target wajib diisi.');
                break;
            }
            if (!is_valid_iso_date($deadline)) {
                $deadline = get_today_iso_date();
            }
            $state['goals'][] = [
                'id' => generate_id('goal'),
                'name' => mb_substr($name, 0, 80, 'UTF-8'),
                'targetAmount' => $target,
                'currentAmount' => $current,
                'deadline' => $deadline,
                'color' => '#059669',
                'icon' => 'piggy-bank',
            ];
            save_user_finance_state($userId, $state);
            set_flash('success', 'Target tabungan berhasil dibuat.');
            break;
        }

        case 'deposit_goal': {
            $goalId = trim((string) ($_POST['goal_id'] ?? ''));
            $amount = max(0, (int) round((float) ($_POST['amount'] ?? 0)));
            $walletId = trim((string) ($_POST['wallet_id'] ?? ''));
            if ($amount <= 0 || $walletId === '') {
                set_flash('error', 'Nominal setoran dan dompet asal wajib dipilih.');
                break;
            }
            $walletExists = false;
            foreach ($state['wallets'] as $w) {
                if ($w['id'] === $walletId) {
                    $walletExists = true;
                    break;
                }
            }
            if (!$walletExists) {
                set_flash('error', 'Dompet sumber tidak ditemukan.');
                break;
            }
            $goalName = null;
            foreach ($state['goals'] as &$g) {
                if ($g['id'] === $goalId) {
                    $g['currentAmount'] += $amount;
                    $goalName = $g['name'];
                    break;
                }
            }
            unset($g);
            if ($goalName === null) {
                set_flash('error', 'Target tabungan tidak ditemukan.');
                break;
            }
            $tx = [
                'id' => generate_id('tx'),
                'type' => 'expense',
                'amount' => $amount,
                'categoryId' => 'cat-lainnya-out',
                'walletId' => $walletId,
                'date' => get_today_iso_date(),
                'note' => mb_substr('Tabungan: ' . $goalName, 0, 160, 'UTF-8'),
                'createdAt' => date('c'),
            ];
            array_unshift($state['transactions'], $tx);
            $state['wallets'] = apply_transaction_to_wallets($state['wallets'], $tx, 1);
            save_user_finance_state($userId, $state);
            set_flash('success', 'Setoran ke target "' . $goalName . '" berhasil dicatat.');
            break;
        }

        case 'delete_goal': {
            $goalId = trim((string) ($_POST['goal_id'] ?? ''));
            $state['goals'] = array_values(array_filter(
                $state['goals'],
                static fn($g) => ($g['id'] ?? '') !== $goalId
            ));
            save_user_finance_state($userId, $state);
            set_flash('success', 'Target tabungan berhasil dihapus.');
            break;
        }

        case 'add_bill': {
            $name = trim((string) ($_POST['name'] ?? ''));
            $amount = max(0, (int) round((float) ($_POST['amount'] ?? 0)));
            $dueDay = min(31, max(1, (int) ($_POST['due_day'] ?? 1)));
            $categoryId = trim((string) ($_POST['category_id'] ?? 'cat-tagihan'));
            $walletId = trim((string) ($_POST['wallet_id'] ?? ''));
            if ($name === '' || $amount <= 0) {
                set_flash('error', 'Nama tagihan dan nominal wajib diisi.');
                break;
            }
            $state['bills'][] = [
                'id' => generate_id('bill'),
                'name' => mb_substr($name, 0, 80, 'UTF-8'),
                'amount' => $amount,
                'dueDay' => $dueDay,
                'categoryId' => $categoryId,
                'walletId' => $walletId,
            ];
            save_user_finance_state($userId, $state);
            set_flash('success', 'Pengingat tagihan rutin berhasil ditambahkan.');
            break;
        }

        case 'pay_bill': {
            $billId = trim((string) ($_POST['bill_id'] ?? ''));
            $bill = null;
            foreach ($state['bills'] as &$b) {
                if ($b['id'] === $billId) {
                    $b['lastPaidMonth'] = $returnMonth;
                    $bill = $b;
                    break;
                }
            }
            unset($b);
            if ($bill === null) {
                set_flash('error', 'Tagihan tidak ditemukan.');
                break;
            }
            $walletId = (string) ($bill['walletId'] ?? '');
            if ($walletId === '' && count($state['wallets']) > 0) {
                $walletId = $state['wallets'][0]['id'];
            }
            if ($walletId !== '') {
                $tx = [
                    'id' => generate_id('tx'),
                    'type' => 'expense',
                    'amount' => (int) $bill['amount'],
                    'categoryId' => (string) ($bill['categoryId'] ?? 'cat-tagihan'),
                    'walletId' => $walletId,
                    'date' => get_today_iso_date(),
                    'note' => mb_substr('Bayar Tagihan: ' . $bill['name'], 0, 160, 'UTF-8'),
                    'createdAt' => date('c'),
                ];
                array_unshift($state['transactions'], $tx);
                $state['wallets'] = apply_transaction_to_wallets($state['wallets'], $tx, 1);
            }
            save_user_finance_state($userId, $state);
            set_flash('success', 'Pembayaran tagihan "' . $bill['name'] . '" berhasil dicatat.');
            break;
        }

        case 'delete_bill': {
            $billId = trim((string) ($_POST['bill_id'] ?? ''));
            $state['bills'] = array_values(array_filter(
                $state['bills'],
                static fn($b) => ($b['id'] ?? '') !== $billId
            ));
            save_user_finance_state($userId, $state);
            set_flash('success', 'Tagihan rutin berhasil dihapus.');
            break;
        }

        case 'add_debt': {
            $personName = trim((string) ($_POST['person_name'] ?? ''));
            $kind = ($_POST['kind'] ?? 'debt') === 'receivable' ? 'receivable' : 'debt';
            $amount = max(0, (int) round((float) ($_POST['amount'] ?? 0)));
            $dueDate = trim((string) ($_POST['due_date'] ?? get_today_iso_date()));
            $note = trim((string) ($_POST['note'] ?? ''));
            if ($personName === '' || $amount <= 0) {
                set_flash('error', 'Nama pihak dan nominal wajib diisi.');
                break;
            }
            if (!is_valid_iso_date($dueDate)) {
                $dueDate = get_today_iso_date();
            }
            $state['debts'][] = [
                'id' => generate_id('debt'),
                'personName' => mb_substr($personName, 0, 80, 'UTF-8'),
                'kind' => $kind,
                'amount' => $amount,
                'dueDate' => $dueDate,
                'note' => mb_substr($note, 0, 160, 'UTF-8'),
                'isPaid' => false,
            ];
            save_user_finance_state($userId, $state);
            set_flash('success', 'Catatan utang/piutang berhasil disimpan.');
            break;
        }

        case 'toggle_debt': {
            $debtId = trim((string) ($_POST['debt_id'] ?? ''));
            foreach ($state['debts'] as &$d) {
                if ($d['id'] === $debtId) {
                    $d['isPaid'] = !((bool) ($d['isPaid'] ?? false));
                    break;
                }
            }
            unset($d);
            save_user_finance_state($userId, $state);
            set_flash('success', 'Status pelunasan berhasil diperbarui.');
            break;
        }

        case 'delete_debt': {
            $debtId = trim((string) ($_POST['debt_id'] ?? ''));
            $state['debts'] = array_values(array_filter(
                $state['debts'],
                static fn($d) => ($d['id'] ?? '') !== $debtId
            ));
            save_user_finance_state($userId, $state);
            set_flash('success', 'Catatan utang/piutang berhasil dihapus.');
            break;
        }

        case 'restore_json': {
            if (!isset($_FILES['backup_file']) || !is_array($_FILES['backup_file'])) {
                set_flash('error', 'Pilih file JSON cadangan terlebih dahulu.');
                break;
            }
            $file = $_FILES['backup_file'];
            if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
                set_flash('error', 'Gagal mengunggah file cadangan JSON.');
                break;
            }
            if (($file['size'] ?? 0) > 5 * 1024 * 1024) {
                set_flash('error', 'Ukuran file cadangan maksimal 5 MB.');
                break;
            }
            $content = file_get_contents((string) $file['tmp_name']);
            $parsed = is_string($content) ? json_decode($content, true) : null;
            if (
                !is_array($parsed) ||
                !isset($parsed['wallets'], $parsed['categories'], $parsed['transactions']) ||
                !is_array($parsed['wallets']) ||
                !is_array($parsed['categories']) ||
                !is_array($parsed['transactions'])
            ) {
                set_flash('error', 'Format file cadangan JSON tidak valid.');
                break;
            }
            save_user_finance_state($userId, normalize_finance_state($parsed));
            set_flash('success', 'Data cadangan JSON berhasil dipulihkan.');
            break;
        }

        case 'reset_all': {
            save_user_finance_state($userId, create_empty_finance_state());
            set_flash('success', 'Semua data berhasil dihapus bersih.');
            break;
        }

        default:
            set_flash('error', 'Tindakan tidak dikenali.');
            break;
    }

    redirect_to(build_app_url(['page' => $returnPage, 'month' => $returnMonth]));
}
