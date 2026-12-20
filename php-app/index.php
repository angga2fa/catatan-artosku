<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/bootstrap.php';
require_once __DIR__ . '/includes/storage.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/finance.php';
require_once __DIR__ . '/includes/icons.php';
require_once __DIR__ . '/includes/charts.php';
require_once __DIR__ . '/includes/actions.php';

$allowedPages = ['dashboard', 'transactions', 'wallets', 'budgets', 'bills', 'reports'];
$activePage = (string) ($_GET['page'] ?? 'dashboard');
if (!in_array($activePage, $allowedPages, true)) {
    $activePage = 'dashboard';
}

$selectedMonth = (string) ($_GET['month'] ?? get_current_month_key());
if (!is_valid_month_key($selectedMonth)) {
    $selectedMonth = get_current_month_key();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    handle_post_request($activePage, $selectedMonth);
}

$user = get_current_user_record();

if ($user === null) {
    $authState = get_auth_form_state();
    require __DIR__ . '/views/auth.php';
    exit;
}

$state = load_user_finance_state($user['id']);
$hideBalances = (bool) ($_SESSION['hide_balances'] ?? false);
$flash = get_flash();

// Handle file downloads (CSV / JSON backup)
$export = (string) ($_GET['export'] ?? '');
if ($export === 'csv') {
    $search = (string) ($_GET['search'] ?? '');
    $typeFilter = (string) ($_GET['type'] ?? 'all');
    $walletFilter = (string) ($_GET['wallet'] ?? 'all');
    $categoryFilter = (string) ($_GET['category'] ?? 'all');
    $monthFilter = (string) ($_GET['fmonth'] ?? $selectedMonth);
    if ($monthFilter !== 'all' && !is_valid_month_key($monthFilter)) {
        $monthFilter = $selectedMonth;
    }

    $filtered = filter_transactions($state['transactions'], [
        'search' => $search,
        'type' => $typeFilter,
        'walletId' => $walletFilter,
        'categoryId' => $categoryFilter,
        'monthKey' => $monthFilter,
    ]);

    $csv = transactions_to_csv($filtered, $state['wallets'], $state['categories']);
    $safeFilename = 'anggafinance-transaksi-' . preg_replace('/[^a-zA-Z0-9_-]/', '', $monthFilter) . '.csv';
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $safeFilename . '"');
    echo "\xEF\xBB\xBF" . $csv;
    exit;
}

if ($export === 'json') {
    $json = json_encode($state, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    $safeFilename = 'anggafinance-backup-' . preg_replace('/[^0-9-]/', '', $selectedMonth) . '.json';
    header('Content-Type: application/json; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $safeFilename . '"');
    echo $json === false ? '{}' : $json;
    exit;
}

if ($export === 'pdf_view') {
    require __DIR__ . '/views/report_pdf.php';
    exit;
}

require __DIR__ . '/views/layout_header.php';

switch ($activePage) {
    case 'transactions':
        require __DIR__ . '/views/transactions.php';
        break;
    case 'wallets':
        require __DIR__ . '/views/wallets.php';
        break;
    case 'budgets':
        require __DIR__ . '/views/budgets.php';
        break;
    case 'bills':
        require __DIR__ . '/views/bills.php';
        break;
    case 'reports':
        require __DIR__ . '/views/reports.php';
        break;
    case 'dashboard':
    default:
        require __DIR__ . '/views/dashboard.php';
        break;
}

require __DIR__ . '/views/layout_footer.php';
