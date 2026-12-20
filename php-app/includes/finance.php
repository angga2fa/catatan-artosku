<?php
declare(strict_types=1);

require_once __DIR__ . '/storage.php';

function get_default_categories(): array
{
    return [
        // Expense categories
        ['id' => 'cat-makan', 'name' => 'Makan & Minum', 'type' => 'expense', 'icon' => 'utensils', 'color' => '#E11D48'],
        ['id' => 'cat-transport', 'name' => 'Transportasi', 'type' => 'expense', 'icon' => 'car', 'color' => '#0284C7'],
        ['id' => 'cat-belanja', 'name' => 'Belanja & Kebutuhan', 'type' => 'expense', 'icon' => 'shopping-bag', 'color' => '#D97706'],
        ['id' => 'cat-tagihan', 'name' => 'Tagihan & Utilitas', 'type' => 'expense', 'icon' => 'zap', 'color' => '#7C3AED'],
        ['id' => 'cat-hunian', 'name' => 'Rumah & Sewa', 'type' => 'expense', 'icon' => 'home', 'color' => '#0D9488'],
        ['id' => 'cat-hiburan', 'name' => 'Hiburan & Hobi', 'type' => 'expense', 'icon' => 'film', 'color' => '#DB2777'],
        ['id' => 'cat-kesehatan', 'name' => 'Kesehatan', 'type' => 'expense', 'icon' => 'heart-pulse', 'color' => '#16A34A'],
        ['id' => 'cat-pendidikan', 'name' => 'Pendidikan', 'type' => 'expense', 'icon' => 'graduation-cap', 'color' => '#2563EB'],
        ['id' => 'cat-lainnya-out', 'name' => 'Lainnya', 'type' => 'expense', 'icon' => 'more-horizontal', 'color' => '#64748B'],
        // Income categories
        ['id' => 'cat-gaji', 'name' => 'Gaji Bulanan', 'type' => 'income', 'icon' => 'briefcase', 'color' => '#059669'],
        ['id' => 'cat-freelance', 'name' => 'Freelance & Proyek', 'type' => 'income', 'icon' => 'laptop', 'color' => '#0284C7'],
        ['id' => 'cat-investasi', 'name' => 'Hasil Investasi', 'type' => 'income', 'icon' => 'trending-up', 'color' => '#0D9488'],
        ['id' => 'cat-hadiah', 'name' => 'Bonus & Hadiah', 'type' => 'income', 'icon' => 'gift', 'color' => '#D97706'],
        ['id' => 'cat-lainnya-in', 'name' => 'Pemasukan Lain', 'type' => 'income', 'icon' => 'more-horizontal', 'color' => '#64748B'],
    ];
}

function create_empty_finance_state(): array
{
    return [
        'wallets' => [],
        'categories' => get_default_categories(),
        'transactions' => [],
        'budgets' => [],
        'goals' => [],
        'debts' => [],
        'bills' => [],
    ];
}

function sanitize_hex_color(string $color, string $fallback = '#059669'): string
{
    return preg_match('/^#[0-9A-Fa-f]{6}$/', $color) ? $color : $fallback;
}

function sanitize_icon_key(string $icon, string $fallback = 'wallet'): string
{
    $allowed = [
        'utensils', 'car', 'shopping-bag', 'zap', 'home', 'film', 'heart-pulse',
        'graduation-cap', 'more-horizontal', 'briefcase', 'laptop', 'trending-up',
        'gift', 'wallet', 'landmark', 'smartphone', 'piggy-bank', 'arrow-left-right',
    ];
    return in_array($icon, $allowed, true) ? $icon : $fallback;
}

function normalize_finance_state(array $raw): array
{
    $empty = create_empty_finance_state();

    $wallets = [];
    if (isset($raw['wallets']) && is_array($raw['wallets'])) {
        foreach ($raw['wallets'] as $w) {
            if (!is_array($w) || empty($w['id']) || empty($w['name'])) {
                continue;
            }
            $type = in_array($w['type'] ?? '', ['bank', 'ewallet', 'cash', 'savings'], true)
                ? (string) $w['type']
                : 'cash';
            $item = [
                'id' => (string) $w['id'],
                'name' => mb_substr(trim((string) $w['name']), 0, 80, 'UTF-8'),
                'type' => $type,
                'balance' => (int) round((float) ($w['balance'] ?? 0)),
                'color' => sanitize_hex_color((string) ($w['color'] ?? '#0284C7'), '#0284C7'),
                'icon' => sanitize_icon_key((string) ($w['icon'] ?? 'wallet'), 'wallet'),
            ];
            if (!empty($w['accountNumber'])) {
                $item['accountNumber'] = mb_substr(trim((string) $w['accountNumber']), 0, 40, 'UTF-8');
            }
            $wallets[] = $item;
        }
    }

    $categories = $empty['categories'];
    if (isset($raw['categories']) && is_array($raw['categories']) && count($raw['categories']) > 0) {
        $parsedCats = [];
        foreach ($raw['categories'] as $c) {
            if (!is_array($c) || empty($c['id']) || empty($c['name'])) {
                continue;
            }
            $parsedCats[] = [
                'id' => (string) $c['id'],
                'name' => mb_substr(trim((string) $c['name']), 0, 60, 'UTF-8'),
                'type' => ($c['type'] ?? '') === 'income' ? 'income' : 'expense',
                'icon' => sanitize_icon_key((string) ($c['icon'] ?? 'more-horizontal'), 'more-horizontal'),
                'color' => sanitize_hex_color((string) ($c['color'] ?? '#64748B'), '#64748B'),
            ];
        }
        if (count($parsedCats) > 0) {
            $categories = $parsedCats;
        }
    }

    $transactions = [];
    if (isset($raw['transactions']) && is_array($raw['transactions'])) {
        foreach ($raw['transactions'] as $tx) {
            if (!is_array($tx) || empty($tx['id']) || empty($tx['walletId'])) {
                continue;
            }
            $type = in_array($tx['type'] ?? '', ['income', 'expense', 'transfer'], true)
                ? (string) $tx['type']
                : 'expense';
            $amount = max(0, (int) round((float) ($tx['amount'] ?? 0)));
            $date = is_valid_iso_date((string) ($tx['date'] ?? '')) ? (string) $tx['date'] : get_today_iso_date();
            $item = [
                'id' => (string) $tx['id'],
                'type' => $type,
                'amount' => $amount,
                'categoryId' => (string) ($tx['categoryId'] ?? ($type === 'transfer' ? 'transfer' : 'cat-lainnya-out')),
                'walletId' => (string) $tx['walletId'],
                'date' => $date,
                'note' => mb_substr(trim((string) ($tx['note'] ?? '')), 0, 160, 'UTF-8'),
                'createdAt' => (string) ($tx['createdAt'] ?? date('c')),
            ];
            if ($type === 'transfer' && !empty($tx['toWalletId'])) {
                $item['toWalletId'] = (string) $tx['toWalletId'];
            }
            $transactions[] = $item;
        }
    }

    $budgets = [];
    if (isset($raw['budgets']) && is_array($raw['budgets'])) {
        foreach ($raw['budgets'] as $b) {
            if (!is_array($b) || empty($b['id']) || empty($b['categoryId'])) {
                continue;
            }
            $mk = is_valid_month_key((string) ($b['monthKey'] ?? '')) ? (string) $b['monthKey'] : get_current_month_key();
            $budgets[] = [
                'id' => (string) $b['id'],
                'categoryId' => (string) $b['categoryId'],
                'monthKey' => $mk,
                'limit' => max(1, (int) round((float) ($b['limit'] ?? 0))),
            ];
        }
    }

    $goals = [];
    if (isset($raw['goals']) && is_array($raw['goals'])) {
        foreach ($raw['goals'] as $g) {
            if (!is_array($g) || empty($g['id']) || empty($g['name'])) {
                continue;
            }
            $deadline = is_valid_iso_date((string) ($g['deadline'] ?? '')) ? (string) $g['deadline'] : get_today_iso_date();
            $goals[] = [
                'id' => (string) $g['id'],
                'name' => mb_substr(trim((string) $g['name']), 0, 80, 'UTF-8'),
                'targetAmount' => max(1, (int) round((float) ($g['targetAmount'] ?? 0))),
                'currentAmount' => max(0, (int) round((float) ($g['currentAmount'] ?? 0))),
                'deadline' => $deadline,
                'color' => sanitize_hex_color((string) ($g['color'] ?? '#059669'), '#059669'),
                'icon' => sanitize_icon_key((string) ($g['icon'] ?? 'piggy-bank'), 'piggy-bank'),
            ];
        }
    }

    $debts = [];
    if (isset($raw['debts']) && is_array($raw['debts'])) {
        foreach ($raw['debts'] as $d) {
            if (!is_array($d) || empty($d['id']) || empty($d['personName'])) {
                continue;
            }
            $dueDate = is_valid_iso_date((string) ($d['dueDate'] ?? '')) ? (string) $d['dueDate'] : get_today_iso_date();
            $debts[] = [
                'id' => (string) $d['id'],
                'personName' => mb_substr(trim((string) $d['personName']), 0, 80, 'UTF-8'),
                'kind' => ($d['kind'] ?? '') === 'receivable' ? 'receivable' : 'debt',
                'amount' => max(1, (int) round((float) ($d['amount'] ?? 0))),
                'dueDate' => $dueDate,
                'note' => mb_substr(trim((string) ($d['note'] ?? '')), 0, 160, 'UTF-8'),
                'isPaid' => (bool) ($d['isPaid'] ?? false),
            ];
        }
    }

    $bills = [];
    if (isset($raw['bills']) && is_array($raw['bills'])) {
        foreach ($raw['bills'] as $b) {
            if (!is_array($b) || empty($b['id']) || empty($b['name'])) {
                continue;
            }
            $item = [
                'id' => (string) $b['id'],
                'name' => mb_substr(trim((string) $b['name']), 0, 80, 'UTF-8'),
                'amount' => max(1, (int) round((float) ($b['amount'] ?? 0))),
                'dueDay' => min(31, max(1, (int) ($b['dueDay'] ?? 1))),
                'categoryId' => (string) ($b['categoryId'] ?? 'cat-tagihan'),
                'walletId' => (string) ($b['walletId'] ?? ''),
            ];
            if (!empty($b['lastPaidMonth']) && is_valid_month_key((string) $b['lastPaidMonth'])) {
                $item['lastPaidMonth'] = (string) $b['lastPaidMonth'];
            }
            $bills[] = $item;
        }
    }

    return [
        'wallets' => $wallets,
        'categories' => $categories,
        'transactions' => $transactions,
        'budgets' => $budgets,
        'goals' => $goals,
        'debts' => $debts,
        'bills' => $bills,
    ];
}

function load_user_finance_state(string $userId): array
{
    if (!is_valid_user_id($userId)) {
        return create_empty_finance_state();
    }
    $filename = 'finance_' . $userId . '.json';
    $raw = read_json_file($filename, null);
    if (!is_array($raw)) {
        $empty = create_empty_finance_state();
        write_json_file($filename, $empty);
        return $empty;
    }
    return normalize_finance_state($raw);
}

function save_user_finance_state(string $userId, array $state): void
{
    if (!is_valid_user_id($userId)) {
        throw new InvalidArgumentException('ID pengguna tidak valid.');
    }
    $filename = 'finance_' . $userId . '.json';
    write_json_file($filename, normalize_finance_state($state));
}

function format_rupiah(int|float $amount, bool $hidden = false): string
{
    if ($hidden) {
        return 'Rp •••••••';
    }
    $isNegative = $amount < 0;
    $abs = (int) round(abs($amount));
    $formatted = number_format($abs, 0, ',', '.');
    return ($isNegative ? '-' : '') . 'Rp ' . $formatted;
}

function format_compact_rupiah(int|float $amount): string
{
    $abs = abs((float) $amount);
    $sign = $amount < 0 ? '-' : '';
    if ($abs >= 1000000000) {
        return $sign . 'Rp ' . str_replace('.', ',', number_format($abs / 1000000000, 1, '.', ''));
    }
    if ($abs >= 1000000) {
        $val = $abs / 1000000;
        $str = (floor($val) === $val)
            ? (string) (int) $val
            : str_replace('.', ',', number_format($val, 1, '.', ''));
        return $sign . 'Rp ' . $str . 'jt';
    }
    if ($abs >= 1000) {
        return $sign . 'Rp ' . (int) round($abs / 1000) . 'rb';
    }
    return format_rupiah($amount);
}

function is_valid_month_key(string $monthKey): bool
{
    if (!preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $monthKey)) {
        return false;
    }
    return true;
}

function is_valid_iso_date(string $isoDate): bool
{
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $isoDate, $m)) {
        return false;
    }
    return checkdate((int) $m[2], (int) $m[3], (int) $m[1]);
}

function get_month_key(string $isoDate): string
{
    return substr($isoDate, 0, 7);
}

function shift_month_key(string $monthKey, int $delta): string
{
    if (!is_valid_month_key($monthKey)) {
        $monthKey = get_current_month_key();
    }
    [$y, $m] = array_map('intval', explode('-', $monthKey));
    $dt = new DateTimeImmutable(sprintf('%04d-%02d-01', $y, $m), new DateTimeZone('UTC'));
    $shifted = $dt->modify(($delta >= 0 ? '+' : '') . $delta . ' months');
    return $shifted->format('Y-m');
}

function format_month_label(string $monthKey, bool $short = false): string
{
    $monthsLong = [
        1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    $monthsShort = [
        1 => 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
        'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
    ];
    if (!is_valid_month_key($monthKey)) {
        return $monthKey;
    }
    [$y, $m] = array_map('intval', explode('-', $monthKey));
    $name = $short ? ($monthsShort[$m] ?? '') : ($monthsLong[$m] ?? '');
    return $name . ' ' . $y;
}

function format_date_id(string $isoDate): string
{
    $monthsShort = [
        1 => 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
        'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
    ];
    if (!is_valid_iso_date($isoDate)) {
        return $isoDate;
    }
    [$y, $m, $d] = array_map('intval', explode('-', $isoDate));
    return $d . ' ' . ($monthsShort[$m] ?? '') . ' ' . $y;
}

function get_today_iso_date(): string
{
    return date('Y-m-d');
}

function get_current_month_key(): string
{
    return date('Y-m');
}

function get_relative_date_label(string $isoDate, ?string $referenceDate = null): string
{
    $ref = $referenceDate ?? get_today_iso_date();
    if ($isoDate === $ref) {
        return 'Hari Ini, ' . format_date_id($isoDate);
    }
    $yesterday = date('Y-m-d', strtotime($ref . ' -1 day'));
    if ($isoDate === $yesterday) {
        return 'Kemarin, ' . format_date_id($isoDate);
    }
    return format_date_id($isoDate);
}

function compute_total_balance(array $wallets): int
{
    $sum = 0;
    foreach ($wallets as $w) {
        $sum += (int) ($w['balance'] ?? 0);
    }
    return $sum;
}

function compute_monthly_summary(array $transactions, string $monthKey): array
{
    $income = 0;
    $expense = 0;
    foreach ($transactions as $tx) {
        if (get_month_key((string) ($tx['date'] ?? '')) !== $monthKey) {
            continue;
        }
        $type = $tx['type'] ?? '';
        $amt = (int) ($tx['amount'] ?? 0);
        if ($type === 'income') {
            $income += $amt;
        } elseif ($type === 'expense') {
            $expense += $amt;
        }
    }
    $net = $income - $expense;
    $savingsRate = $income > 0 ? (int) round(($net / $income) * 100) : 0;

    return [
        'monthKey' => $monthKey,
        'income' => $income,
        'expense' => $expense,
        'net' => $net,
        'savingsRate' => $savingsRate,
    ];
}

function compute_category_breakdown(array $transactions, array $categories, string $monthKey, string $type): array
{
    $agg = [];
    $grandTotal = 0;

    foreach ($transactions as $tx) {
        if (($tx['type'] ?? '') !== $type) {
            continue;
        }
        if (get_month_key((string) ($tx['date'] ?? '')) !== $monthKey) {
            continue;
        }
        $amt = (int) ($tx['amount'] ?? 0);
        $catId = (string) ($tx['categoryId'] ?? 'cat-lainnya-out');
        $grandTotal += $amt;
        if (!isset($agg[$catId])) {
            $agg[$catId] = ['total' => 0, 'count' => 0];
        }
        $agg[$catId]['total'] += $amt;
        $agg[$catId]['count']++;
    }

    $catMap = [];
    foreach ($categories as $c) {
        $catMap[$c['id']] = $c;
    }

    $items = [];
    foreach ($agg as $catId => $row) {
        $cat = $catMap[$catId] ?? null;
        $items[] = [
            'categoryId' => $catId,
            'name' => $cat['name'] ?? 'Lainnya',
            'color' => $cat['color'] ?? '#64748B',
            'icon' => $cat['icon'] ?? 'more-horizontal',
            'total' => $row['total'],
            'percentage' => $grandTotal > 0 ? (int) round(($row['total'] / $grandTotal) * 100) : 0,
            'count' => $row['count'],
        ];
    }

    usort($items, static fn($a, $b) => $b['total'] <=> $a['total']);
    return $items;
}

function compute_daily_cashflow(array $transactions, string $monthKey): array
{
    [$y, $m] = array_map('intval', explode('-', $monthKey));
    $dt = new DateTimeImmutable(sprintf('%04d-%02d-01', $y, $m), new DateTimeZone('UTC'));
    $daysInMonth = (int) $dt->format('t');

    $buckets = [
        ['label' => '1–5', 'income' => 0, 'expense' => 0],
        ['label' => '6–10', 'income' => 0, 'expense' => 0],
        ['label' => '11–15', 'income' => 0, 'expense' => 0],
        ['label' => '16–20', 'income' => 0, 'expense' => 0],
        ['label' => '21–25', 'income' => 0, 'expense' => 0],
        ['label' => '26–' . $daysInMonth, 'income' => 0, 'expense' => 0],
    ];

    foreach ($transactions as $tx) {
        if (get_month_key((string) ($tx['date'] ?? '')) !== $monthKey) {
            continue;
        }
        $type = $tx['type'] ?? '';
        if ($type === 'transfer') {
            continue;
        }
        $dayNum = (int) substr((string) ($tx['date'] ?? ''), 8, 2);
        $idx = min(5, max(0, (int) floor(($dayNum - 1) / 5)));
        $amt = (int) ($tx['amount'] ?? 0);
        if ($type === 'income') {
            $buckets[$idx]['income'] += $amt;
        } elseif ($type === 'expense') {
            $buckets[$idx]['expense'] += $amt;
        }
    }

    return $buckets;
}

function compute_multi_month_trend(array $transactions, string $endMonthKey, int $monthsCount = 6): array
{
    $points = [];
    for ($i = $monthsCount - 1; $i >= 0; $i--) {
        $mk = shift_month_key($endMonthKey, -$i);
        $summary = compute_monthly_summary($transactions, $mk);
        $points[] = [
            'monthKey' => $mk,
            'label' => format_month_label($mk, true),
            'income' => $summary['income'],
            'expense' => $summary['expense'],
            'net' => $summary['net'],
        ];
    }
    return $points;
}

function compute_budget_statuses(array $budgets, array $transactions, array $categories, string $monthKey): array
{
    $catMap = [];
    foreach ($categories as $c) {
        $catMap[$c['id']] = $c;
    }

    $spentByCat = [];
    foreach ($transactions as $tx) {
        if (($tx['type'] ?? '') !== 'expense') {
            continue;
        }
        if (get_month_key((string) ($tx['date'] ?? '')) !== $monthKey) {
            continue;
        }
        $catId = (string) ($tx['categoryId'] ?? '');
        $spentByCat[$catId] = ($spentByCat[$catId] ?? 0) + (int) ($tx['amount'] ?? 0);
    }

    $statuses = [];
    foreach ($budgets as $budget) {
        if (($budget['monthKey'] ?? '') !== $monthKey) {
            continue;
        }
        $catId = (string) ($budget['categoryId'] ?? '');
        $cat = $catMap[$catId] ?? null;
        $limit = (int) ($budget['limit'] ?? 0);
        $spent = $spentByCat[$catId] ?? 0;
        $remaining = $limit - $spent;
        $percentage = $limit > 0 ? (int) round(($spent / $limit) * 100) : 0;
        $status = 'safe';
        if ($percentage >= 100) {
            $status = 'exceeded';
        } elseif ($percentage >= 80) {
            $status = 'warning';
        }

        $statuses[] = [
            'budget' => $budget,
            'categoryName' => $cat['name'] ?? 'Kategori',
            'categoryColor' => $cat['color'] ?? '#64748B',
            'categoryIcon' => $cat['icon'] ?? 'more-horizontal',
            'spent' => $spent,
            'remaining' => $remaining,
            'percentage' => $percentage,
            'status' => $status,
        ];
    }

    usort($statuses, static fn($a, $b) => $b['percentage'] <=> $a['percentage']);
    return $statuses;
}

function apply_transaction_to_wallets(array $wallets, array $tx, int $direction = 1): array
{
    $delta = (int) ($tx['amount'] ?? 0) * $direction;
    $type = $tx['type'] ?? '';
    $walletId = (string) ($tx['walletId'] ?? '');
    $toWalletId = (string) ($tx['toWalletId'] ?? '');

    foreach ($wallets as &$w) {
        if ($type === 'income' && $w['id'] === $walletId) {
            $w['balance'] += $delta;
        } elseif ($type === 'expense' && $w['id'] === $walletId) {
            $w['balance'] -= $delta;
        } elseif ($type === 'transfer') {
            if ($w['id'] === $walletId) {
                $w['balance'] -= $delta;
            }
            if ($w['id'] === $toWalletId) {
                $w['balance'] += $delta;
            }
        }
    }
    unset($w);

    return $wallets;
}

function filter_transactions(array $transactions, array $filters): array
{
    $search = mb_strtolower(trim((string) ($filters['search'] ?? '')), 'UTF-8');
    $type = (string) ($filters['type'] ?? 'all');
    $walletId = (string) ($filters['walletId'] ?? 'all');
    $categoryId = (string) ($filters['categoryId'] ?? 'all');
    $monthKey = (string) ($filters['monthKey'] ?? 'all');

    $filtered = array_filter($transactions, static function ($tx) use ($search, $type, $walletId, $categoryId, $monthKey) {
        if ($type !== 'all' && ($tx['type'] ?? '') !== $type) {
            return false;
        }
        if ($walletId !== 'all') {
            $matchSrc = ($tx['walletId'] ?? '') === $walletId;
            $matchDst = ($tx['toWalletId'] ?? '') === $walletId;
            if (!$matchSrc && !$matchDst) {
                return false;
            }
        }
        if ($categoryId !== 'all' && ($tx['categoryId'] ?? '') !== $categoryId) {
            return false;
        }
        if ($monthKey !== 'all' && get_month_key((string) ($tx['date'] ?? '')) !== $monthKey) {
            return false;
        }
        if ($search !== '') {
            $note = mb_strtolower((string) ($tx['note'] ?? ''), 'UTF-8');
            if (!str_contains($note, $search)) {
                return false;
            }
        }
        return true;
    });

    usort($filtered, static function ($a, $b) {
        $cmpDate = strcmp((string) ($b['date'] ?? ''), (string) ($a['date'] ?? ''));
        if ($cmpDate !== 0) {
            return $cmpDate;
        }
        return strcmp((string) ($b['createdAt'] ?? ''), (string) ($a['createdAt'] ?? ''));
    });

    return array_values($filtered);
}

function transactions_to_csv(array $transactions, array $wallets, array $categories): string
{
    $walletMap = [];
    foreach ($wallets as $w) {
        $walletMap[$w['id']] = $w['name'];
    }
    $catMap = [];
    foreach ($categories as $c) {
        $catMap[$c['id']] = $c['name'];
    }

    $escapeCell = static function (string $val): string {
        if ($val !== '' && in_array($val[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            $val = "'" . $val;
        }
        if (str_contains($val, ',') || str_contains($val, '"') || str_contains($val, "\n")) {
            return '"' . str_replace('"', '""', $val) . '"';
        }
        return $val;
    };

    $lines = ['Tanggal,Tipe,Kategori,Dompet,Dompet Tujuan,Nominal,Catatan'];
    foreach ($transactions as $tx) {
        $type = $tx['type'] ?? 'expense';
        $typeLabel = $type === 'income' ? 'Pemasukan' : ($type === 'transfer' ? 'Transfer' : 'Pengeluaran');
        $catName = $type === 'transfer' ? 'Transfer Antar Dompet' : ($catMap[$tx['categoryId'] ?? ''] ?? '-');
        $walletName = $walletMap[$tx['walletId'] ?? ''] ?? '-';
        $toWalletName = !empty($tx['toWalletId']) ? ($walletMap[$tx['toWalletId']] ?? '-') : '-';

        $lines[] = implode(',', [
            (string) ($tx['date'] ?? ''),
            $typeLabel,
            $escapeCell($catName),
            $escapeCell($walletName),
            $escapeCell($toWalletName),
            (string) ((int) ($tx['amount'] ?? 0)),
            $escapeCell((string) ($tx['note'] ?? '')),
        ]);
    }

    return implode("\n", $lines);
}

function compute_comprehensive_report_stats(array $state, string $selectedMonth): array
{
    $wallets = $state['wallets'] ?? [];
    $categories = $state['categories'] ?? [];
    $transactions = $state['transactions'] ?? [];
    $budgets = $state['budgets'] ?? [];
    $goals = $state['goals'] ?? [];
    $bills = $state['bills'] ?? [];
    $debts = $state['debts'] ?? [];

    $monthSummary = compute_monthly_summary($transactions, $selectedMonth);
    $totalBalance = compute_total_balance($wallets);

    $txCountMonth = 0;
    $incomeCountMonth = 0;
    $expenseCountMonth = 0;
    $transferCountMonth = 0;
    $transferTotalMonth = 0;
    $largestExpenseTx = null;
    $largestIncomeTx = null;

    $allTimeIncome = 0;
    $allTimeExpense = 0;

    foreach ($transactions as $tx) {
        $type = (string) ($tx['type'] ?? 'expense');
        $amt = (int) ($tx['amount'] ?? 0);
        if ($type === 'income') {
            $allTimeIncome += $amt;
        } elseif ($type === 'expense') {
            $allTimeExpense += $amt;
        }

        if (get_month_key((string) ($tx['date'] ?? '')) !== $selectedMonth) {
            continue;
        }
        $txCountMonth++;
        if ($type === 'income') {
            $incomeCountMonth++;
            if ($largestIncomeTx === null || $amt > (int) $largestIncomeTx['amount']) {
                $largestIncomeTx = $tx;
            }
        } elseif ($type === 'expense') {
            $expenseCountMonth++;
            if ($largestExpenseTx === null || $amt > (int) $largestExpenseTx['amount']) {
                $largestExpenseTx = $tx;
            }
        } elseif ($type === 'transfer') {
            $transferCountMonth++;
            $transferTotalMonth += $amt;
        }
    }

    $daysInMonth = 30;
    if (is_valid_month_key($selectedMonth)) {
        [$y, $m] = array_map('intval', explode('-', $selectedMonth));
        $dt = new DateTimeImmutable(sprintf('%04d-%02d-01', $y, $m), new DateTimeZone('UTC'));
        $daysInMonth = max(1, (int) $dt->format('t'));
    }
    $avgDailyExpense = (int) round($monthSummary['expense'] / $daysInMonth);

    $totalGoalCurrent = 0;
    $totalGoalTarget = 0;
    foreach ($goals as $g) {
        $totalGoalCurrent += (int) ($g['currentAmount'] ?? 0);
        $totalGoalTarget += (int) ($g['targetAmount'] ?? 0);
    }
    $goalOverallPct = $totalGoalTarget > 0 ? min(100, (int) round(($totalGoalCurrent / $totalGoalTarget) * 100)) : 0;

    $unpaidBills = array_values(array_filter(
        $bills,
        static fn($b) => ($b['lastPaidMonth'] ?? '') !== $selectedMonth
    ));
    $unpaidBillsMonthAmount = 0;
    foreach ($unpaidBills as $b) {
        $unpaidBillsMonthAmount += (int) ($b['amount'] ?? 0);
    }

    $activeDebtAmount = 0;
    $activeReceivableAmount = 0;
    foreach ($debts as $d) {
        if (!empty($d['isPaid'])) {
            continue;
        }
        if (($d['kind'] ?? 'debt') === 'receivable') {
            $activeReceivableAmount += (int) ($d['amount'] ?? 0);
        } else {
            $activeDebtAmount += (int) ($d['amount'] ?? 0);
        }
    }

    $expenseCatCount = count(array_filter($categories, static fn($c) => ($c['type'] ?? '') === 'expense'));
    $incomeCatCount = count(array_filter($categories, static fn($c) => ($c['type'] ?? '') === 'income'));

    return [
        'monthSummary' => $monthSummary,
        'totalBalance' => $totalBalance,
        'txCountMonth' => $txCountMonth,
        'incomeCountMonth' => $incomeCountMonth,
        'expenseCountMonth' => $expenseCountMonth,
        'transferCountMonth' => $transferCountMonth,
        'transferTotalMonth' => $transferTotalMonth,
        'avgDailyExpense' => $avgDailyExpense,
        'largestExpenseTx' => $largestExpenseTx,
        'largestIncomeTx' => $largestIncomeTx,
        'allTimeIncome' => $allTimeIncome,
        'allTimeExpense' => $allTimeExpense,
        'allTimeNet' => $allTimeIncome - $allTimeExpense,
        'allTimeTxCount' => count($transactions),
        'expenseCategoryCount' => $expenseCatCount,
        'incomeCategoryCount' => $incomeCatCount,
        'totalGoalCurrent' => $totalGoalCurrent,
        'totalGoalTarget' => $totalGoalTarget,
        'goalOverallPct' => $goalOverallPct,
        'unpaidBillsMonthCount' => count($unpaidBills),
        'unpaidBillsMonthAmount' => $unpaidBillsMonthAmount,
        'activeDebtAmount' => $activeDebtAmount,
        'activeReceivableAmount' => $activeReceivableAmount,
        'dailyCashflow' => compute_daily_cashflow($transactions, $selectedMonth),
        'trend6Months' => compute_multi_month_trend($transactions, $selectedMonth, 6),
        'expenseBreakdown' => compute_category_breakdown($transactions, $categories, $selectedMonth, 'expense'),
        'incomeBreakdown' => compute_category_breakdown($transactions, $categories, $selectedMonth, 'income'),
        'budgetStatuses' => compute_budget_statuses($budgets, $transactions, $categories, $selectedMonth),
    ];
}

function build_pdf_report_payload(array $state, array $user, string $selectedMonth, bool $hideBalances): array
{
    $stats = compute_comprehensive_report_stats($state, $selectedMonth);
    return [
        'selectedMonth' => $selectedMonth,
        'selectedMonthLabel' => format_month_label($selectedMonth),
        'hideBalances' => $hideBalances,
        'user' => [
            'name' => (string) ($user['name'] ?? 'Pengguna'),
            'identifier' => (string) ($user['identifier'] ?? ''),
        ],
        'state' => [
            'wallets' => array_values($state['wallets'] ?? []),
            'categories' => array_values($state['categories'] ?? []),
            'transactions' => array_values($state['transactions'] ?? []),
            'budgets' => array_values($state['budgets'] ?? []),
            'goals' => array_values($state['goals'] ?? []),
            'bills' => array_values($state['bills'] ?? []),
            'debts' => array_values($state['debts'] ?? []),
        ],
        'stats' => $stats,
        'pdfViewUrl' => build_app_url(['export' => 'pdf_view', 'month' => $selectedMonth]),
    ];
}

