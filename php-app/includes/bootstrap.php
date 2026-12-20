<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    $isHttps = (
        (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
        (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443) ||
        (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https')
    );

    $sessionLifetime = 60 * 60 * 24 * 7;
    ini_set('session.gc_maxlifetime', (string) $sessionLifetime);
    session_name('LANDEANFIN_SESS');
    session_set_cookie_params([
        'lifetime' => $sessionLifetime,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

date_default_timezone_set('Asia/Jakarta');

if (!headers_sent()) {
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Referrer-Policy: strict-origin-when-cross-origin');
}

function e(string|int|float|null $value): string
{
    return htmlspecialchars((string) ($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function json_safe(mixed $data): string
{
    $encoded = json_encode(
        $data,
        JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE
    );
    return $encoded === false ? 'null' : $encoded;
}

function csrf_token(): string
{
    if (empty($_SESSION['_csrf_token']) || !is_string($_SESSION['_csrf_token'])) {
        $_SESSION['_csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['_csrf_token'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="_csrf" value="' . e(csrf_token()) . '">';
}

function verify_csrf_token(?string $submitted): bool
{
    if (!is_string($submitted) || empty($_SESSION['_csrf_token']) || !is_string($_SESSION['_csrf_token'])) {
        return false;
    }
    return hash_equals($_SESSION['_csrf_token'], $submitted);
}

function set_flash(string $type, string $message): void
{
    $_SESSION['_flash'] = [
        'type' => $type,
        'message' => $message,
    ];
}

function get_flash(): ?array
{
    if (!isset($_SESSION['_flash']) || !is_array($_SESSION['_flash'])) {
        return null;
    }
    $flash = $_SESSION['_flash'];
    unset($_SESSION['_flash']);
    return $flash;
}

function set_auth_form_state(array $state): void
{
    $_SESSION['_auth_form'] = $state;
}

function get_auth_form_state(): array
{
    $state = $_SESSION['_auth_form'] ?? [];
    unset($_SESSION['_auth_form']);
    return is_array($state) ? $state : [];
}

function redirect_to(string $url): never
{
    header('Location: ' . $url);
    exit;
}

function build_app_url(array $params = []): string
{
    $clean = [];
    foreach ($params as $k => $v) {
        if ($v !== null && $v !== '') {
            $clean[$k] = (string) $v;
        }
    }
    $qs = http_build_query($clean);
    return 'index.php' . ($qs !== '' ? '?' . $qs : '');
}

function generate_id(string $prefix): string
{
    return $prefix . '-' . bin2hex(random_bytes(8));
}
