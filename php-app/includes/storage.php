<?php
declare(strict_types=1);

define('LANDEAN_STORAGE_DIR', __DIR__ . '/../storage');

function ensure_storage_dir(): string
{
    if (!is_dir(LANDEAN_STORAGE_DIR)) {
        mkdir(LANDEAN_STORAGE_DIR, 0750, true);
    }
    $resolved = realpath(LANDEAN_STORAGE_DIR);
    if ($resolved === false) {
        throw new RuntimeException('Direktori penyimpanan tidak dapat diakses.');
    }
    return $resolved;
}

function is_valid_user_id(string $userId): bool
{
    return (bool) preg_match('/^usr-[a-f0-9]{16,32}$/', $userId);
}

function resolve_storage_file(string $filename): string
{
    if (
        $filename !== 'users.json' &&
        !preg_match('/^finance_usr-[a-f0-9]{16,32}\.json$/', $filename)
    ) {
        throw new InvalidArgumentException('Nama berkas penyimpanan tidak valid.');
    }

    $baseDir = ensure_storage_dir();
    $targetPath = $baseDir . DIRECTORY_SEPARATOR . $filename;

    $parentReal = realpath(dirname($targetPath));
    if ($parentReal === false || $parentReal !== $baseDir) {
        throw new RuntimeException('Jalur berkas di luar direktori penyimpanan.');
    }

    return $targetPath;
}

function read_json_file(string $filename, mixed $default = []): mixed
{
    $path = resolve_storage_file($filename);
    if (!file_exists($path)) {
        return $default;
    }

    $fp = fopen($path, 'rb');
    if ($fp === false) {
        return $default;
    }

    try {
        if (!flock($fp, LOCK_SH)) {
            return $default;
        }
        $content = stream_get_contents($fp);
        flock($fp, LOCK_UN);
    } finally {
        fclose($fp);
    }

    if ($content === false || trim($content) === '') {
        return $default;
    }

    $decoded = json_decode($content, true);
    return is_array($decoded) ? $decoded : $default;
}

function write_json_file(string $filename, mixed $data): void
{
    $path = resolve_storage_file($filename);
    $encoded = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    if ($encoded === false) {
        throw new RuntimeException('Gagal mengodekan data JSON.');
    }

    $fp = fopen($path, 'c+b');
    if ($fp === false) {
        throw new RuntimeException('Gagal membuka berkas penyimpanan untuk ditulis.');
    }

    try {
        if (!flock($fp, LOCK_EX)) {
            throw new RuntimeException('Gagal mengunci berkas penyimpanan.');
        }
        rewind($fp);
        ftruncate($fp, 0);
        fwrite($fp, $encoded);
        fflush($fp);
        flock($fp, LOCK_UN);
    } finally {
        fclose($fp);
    }
}
