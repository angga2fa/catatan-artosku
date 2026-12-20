# AnggaFinance (Full Pure PHP 8+)

Aplikasi catatan keuangan pribadi **AnggaFinance** versi **Full Pure PHP** tanpa Node.js, tanpa React, dan tanpa database eksternal (menggunakan penyimpanan berkas JSON yang aman per pengguna di folder `storage/`).

## Persyaratan Server
- **PHP 8.1 atau lebih baru** (ekstensi standar: `json`, `mbstring`, `calendar`, `session`)
- Web server Apache (`.htaccess` sudah disertakan), Nginx + PHP-FPM, XAMPP, Laragon, atau cPanel / Hostinger.

## Cara Pasang di Hosting (cPanel / Hostinger / Shared Hosting)
1. Ekstrak seluruh isi arsip `landeanfinance-php.zip` langsung ke folder `public_html/` (atau sub-folder mis. `public_html/keuangan/`).
2. Pastikan folder `storage/` dapat ditulis oleh PHP (`chmod 755 storage` atau `775` bila diperlukan).
3. Buka URL situs Anda di browser (`https://domainanda.com/`).
4. Klik tab **Daftar Akun** untuk membuat akun pertama dan mulai mencatat dari Rp 0.

## Menjalankan Secara Lokal (XAMPP / Laragon / PHP Built-in Server)
- **PHP Built-in Server**:
  ```bash
  php -S localhost:8080
  ```
  Lalu buka `http://localhost:8080`.
- **XAMPP**: Salin isi folder ini ke `htdocs/landeanfinance/` dan buka `http://localhost/landeanfinance/`.

## Keamanan
- Kata sandi di-hash menggunakan `password_hash(..., PASSWORD_DEFAULT)` dan diverifikasi dengan `password_verify`.
- Semua permintaan perubahan data (`POST`) dilindungi token CSRF (`hash_equals`) dan pemeriksaan kepemilikan sesi.
- Folder `includes/` dan `storage/` dilindungi dengan `.htaccess` dan `index.php` (403 Forbidden) agar tidak dapat diakses langsung lewat browser.
- Semua keluaran HTML di-escape menggunakan `htmlspecialchars` (`ENT_QUOTES | ENT_SUBSTITUTE`, UTF-8).
