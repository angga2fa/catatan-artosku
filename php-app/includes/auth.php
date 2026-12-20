<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/storage.php';

function normalize_identifier(string $identifier): string
{
    return mb_strtolower(trim($identifier), 'UTF-8');
}

function load_all_users(): array
{
    $users = read_json_file('users.json', []);
    return is_array($users) ? $users : [];
}

function save_all_users(array $users): void
{
    write_json_file('users.json', array_values($users));
}

function validate_avatar_data_url(mixed $value): ?string
{
    if (!is_string($value)) {
        return null;
    }
    $value = trim($value);
    if ($value === '' || strlen($value) > 400000) {
        return null;
    }
    if (!preg_match('/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+\/=]+)$/', $value, $m)) {
        return null;
    }
    $raw = base64_decode($m[2], true);
    if ($raw === false || $raw === '') {
        return null;
    }
    $info = @getimagesizefromstring($raw);
    if (!is_array($info) || empty($info['mime'])) {
        return null;
    }
    $allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!in_array(strtolower((string) $info['mime']), $allowedMimes, true)) {
        return null;
    }
    return $value;
}

function get_current_user_record(): ?array
{
    $userId = $_SESSION['user_id'] ?? null;
    if (!is_string($userId) || !is_valid_user_id($userId)) {
        return null;
    }

    $users = load_all_users();
    foreach ($users as $u) {
        if (isset($u['id']) && $u['id'] === $userId) {
            return [
                'id' => (string) $u['id'],
                'name' => (string) ($u['name'] ?? 'Pengguna'),
                'identifier' => (string) ($u['identifier'] ?? ''),
                'createdAt' => (string) ($u['createdAt'] ?? ''),
                'avatarUrl' => validate_avatar_data_url($u['avatarUrl'] ?? null),
            ];
        }
    }

    unset($_SESSION['user_id']);
    return null;
}

function is_authenticated(): bool
{
    return get_current_user_record() !== null;
}

function register_user_account(string $name, string $identifier, string $password): array
{
    $cleanName = trim($name);
    $cleanIdentifier = trim($identifier);
    $normalizedId = normalize_identifier($cleanIdentifier);

    if (mb_strlen($cleanName, 'UTF-8') < 2) {
        throw new InvalidArgumentException('Nama lengkap minimal 2 karakter.');
    }
    if (mb_strlen($cleanIdentifier, 'UTF-8') < 3) {
        throw new InvalidArgumentException('Email atau username minimal 3 karakter.');
    }
    if (strlen($password) < 6) {
        throw new InvalidArgumentException('Kata sandi minimal 6 karakter.');
    }

    $users = load_all_users();
    foreach ($users as $existing) {
        if (normalize_identifier((string) ($existing['identifier'] ?? '')) === $normalizedId) {
            throw new RuntimeException('Email atau username sudah terdaftar. Silakan masuk atau gunakan ID lain.');
        }
    }

    $userId = generate_id('usr');
    $nowIso = date('c');
    $newUser = [
        'id' => $userId,
        'name' => $cleanName,
        'identifier' => $cleanIdentifier,
        'passwordHash' => password_hash($password, PASSWORD_DEFAULT),
        'createdAt' => $nowIso,
    ];

    $users[] = $newUser;
    save_all_users($users);

    // Initialize clean empty finance state for the new user
    save_user_finance_state($userId, create_empty_finance_state());

    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
    unset($_SESSION['_csrf_token']);
    csrf_token();

    return [
        'id' => $userId,
        'name' => $cleanName,
        'identifier' => $cleanIdentifier,
        'createdAt' => $nowIso,
        'avatarUrl' => null,
    ];
}

function authenticate_user_account(string $identifier, string $password): array
{
    $normalized = normalize_identifier($identifier);
    if ($normalized === '' || $password === '') {
        throw new InvalidArgumentException('Masukkan email/username dan kata sandi Anda.');
    }

    $users = load_all_users();
    if (count($users) === 0) {
        throw new RuntimeException('Belum ada akun terdaftar di server ini. Silakan daftar akun baru terlebih dahulu.');
    }

    $matched = null;
    foreach ($users as $u) {
        if (normalize_identifier((string) ($u['identifier'] ?? '')) === $normalized) {
            $matched = $u;
            break;
        }
    }

    if ($matched === null) {
        $byName = array_values(array_filter(
            $users,
            static fn($u) => normalize_identifier((string) ($u['name'] ?? '')) === $normalized
        ));
        if (count($byName) === 1) {
            $matched = $byName[0];
        }
    }

    if ($matched === null && !str_contains($normalized, '@')) {
        $byLocal = array_values(array_filter(
            $users,
            static function ($u) use ($normalized) {
                $idNorm = normalize_identifier((string) ($u['identifier'] ?? ''));
                if (!str_contains($idNorm, '@')) {
                    return false;
                }
                $parts = explode('@', $idNorm, 2);
                return $parts[0] === $normalized;
            }
        ));
        if (count($byLocal) === 1) {
            $matched = $byLocal[0];
        }
    }

    if ($matched === null) {
        throw new RuntimeException('Email atau username tidak ditemukan. Periksa kembali atau daftar akun baru.');
    }

    if (!isset($matched['passwordHash']) || !password_verify($password, (string) $matched['passwordHash'])) {
        throw new RuntimeException('Kata sandi salah. Periksa kembali kata sandi Anda.');
    }

    if (password_needs_rehash((string) $matched['passwordHash'], PASSWORD_DEFAULT)) {
        foreach ($users as &$u) {
            if (($u['id'] ?? '') === $matched['id']) {
                $u['passwordHash'] = password_hash($password, PASSWORD_DEFAULT);
                break;
            }
        }
        unset($u);
        save_all_users($users);
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = (string) $matched['id'];
    unset($_SESSION['_csrf_token']);
    csrf_token();

    return [
        'id' => (string) $matched['id'],
        'name' => (string) ($matched['name'] ?? 'Pengguna'),
        'identifier' => (string) ($matched['identifier'] ?? ''),
        'createdAt' => (string) ($matched['createdAt'] ?? ''),
        'avatarUrl' => validate_avatar_data_url($matched['avatarUrl'] ?? null),
    ];
}

function logout_user(): void
{
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'] ?? '/',
            $params['domain'] ?? '',
            (bool) ($params['secure'] ?? false),
            (bool) ($params['httponly'] ?? true)
        );
    }
    session_destroy();
}

function update_user_profile_name(string $userId, string $name): array
{
    if (!is_valid_user_id($userId)) {
        throw new InvalidArgumentException('ID pengguna tidak valid.');
    }
    $cleanName = trim($name);
    if (mb_strlen($cleanName, 'UTF-8') < 2) {
        throw new InvalidArgumentException('Nama lengkap minimal 2 karakter.');
    }

    $users = load_all_users();
    $updated = null;
    foreach ($users as &$u) {
        if (($u['id'] ?? '') === $userId) {
            $u['name'] = $cleanName;
            $updated = [
                'id' => (string) $u['id'],
                'name' => $cleanName,
                'identifier' => (string) ($u['identifier'] ?? ''),
                'createdAt' => (string) ($u['createdAt'] ?? ''),
                'avatarUrl' => validate_avatar_data_url($u['avatarUrl'] ?? null),
            ];
            break;
        }
    }
    unset($u);

    if ($updated === null) {
        throw new RuntimeException('Akun pengguna tidak ditemukan.');
    }

    save_all_users($users);
    return $updated;
}

function update_user_avatar(string $userId, ?string $avatarDataUrl): array
{
    if (!is_valid_user_id($userId)) {
        throw new InvalidArgumentException('ID pengguna tidak valid.');
    }

    $cleanAvatar = null;
    if ($avatarDataUrl !== null && trim($avatarDataUrl) !== '') {
        $cleanAvatar = validate_avatar_data_url($avatarDataUrl);
        if ($cleanAvatar === null) {
            throw new InvalidArgumentException('Format foto profil tidak valid atau ukuran gambar terlalu besar.');
        }
    }

    $users = load_all_users();
    $updated = null;
    foreach ($users as &$u) {
        if (($u['id'] ?? '') === $userId) {
            if ($cleanAvatar === null) {
                unset($u['avatarUrl']);
            } else {
                $u['avatarUrl'] = $cleanAvatar;
            }
            $updated = [
                'id' => (string) $u['id'],
                'name' => (string) ($u['name'] ?? 'Pengguna'),
                'identifier' => (string) ($u['identifier'] ?? ''),
                'createdAt' => (string) ($u['createdAt'] ?? ''),
                'avatarUrl' => $cleanAvatar,
            ];
            break;
        }
    }
    unset($u);

    if ($updated === null) {
        throw new RuntimeException('Akun pengguna tidak ditemukan.');
    }

    save_all_users($users);
    return $updated;
}

function change_user_password(string $userId, string $currentPassword, string $newPassword, string $confirmPassword): void
{
    if (!is_valid_user_id($userId)) {
        throw new InvalidArgumentException('ID pengguna tidak valid.');
    }
    if ($currentPassword === '') {
        throw new InvalidArgumentException('Masukkan kata sandi saat ini.');
    }
    if (strlen($newPassword) < 6) {
        throw new InvalidArgumentException('Kata sandi baru minimal 6 karakter.');
    }
    if ($newPassword !== $confirmPassword) {
        throw new InvalidArgumentException('Konfirmasi kata sandi baru tidak cocok.');
    }

    $users = load_all_users();
    $found = false;
    foreach ($users as &$u) {
        if (($u['id'] ?? '') === $userId) {
            if (!password_verify($currentPassword, (string) ($u['passwordHash'] ?? ''))) {
                throw new RuntimeException('Kata sandi saat ini tidak sesuai.');
            }
            $u['passwordHash'] = password_hash($newPassword, PASSWORD_DEFAULT);
            $found = true;
            break;
        }
    }
    unset($u);

    if (!$found) {
        throw new RuntimeException('Akun pengguna tidak ditemukan.');
    }

    save_all_users($users);
}

function get_user_initials(string $name): string
{
    $parts = preg_split('/\s+/', trim($name)) ?: [];
    $parts = array_values(array_filter($parts, static fn($p) => $p !== ''));
    if (count($parts) === 0) {
        return 'U';
    }
    if (count($parts) === 1) {
        return mb_strtoupper(mb_substr($parts[0], 0, 2, 'UTF-8'), 'UTF-8');
    }
    $first = mb_substr($parts[0], 0, 1, 'UTF-8');
    $last = mb_substr($parts[count($parts) - 1], 0, 1, 'UTF-8');
    return mb_strtoupper($first . $last, 'UTF-8');
}

function render_user_avatar(
    array $user,
    string $boxClass = 'w-10 h-10 rounded-xl',
    string $textClass = 'text-sm',
    string $fallbackClass = 'bg-emerald-700 text-white'
): string {
    $name = (string) ($user['name'] ?? 'Pengguna');
    $avatar = validate_avatar_data_url($user['avatarUrl'] ?? null);
    if ($avatar !== null) {
        return '<img src="' . e($avatar) . '" alt="' . e('Foto profil ' . $name) . '" class="' . e($boxClass) . ' object-cover shrink-0 border border-slate-200/70 bg-slate-100" />';
    }
    return '<span class="' . e($boxClass . ' ' . $fallbackClass . ' ' . $textClass) . ' flex items-center justify-center font-bold shrink-0">' . e(get_user_initials($name)) . '</span>';
}

function format_join_date_id(string $iso): string
{
    $ts = strtotime($iso);
    if ($ts === false) {
        return 'Baru bergabung';
    }
    $months = [
        1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    $day = (int) date('j', $ts);
    $month = (int) date('n', $ts);
    $year = date('Y', $ts);
    return $day . ' ' . ($months[$month] ?? '') . ' ' . $year;
}
