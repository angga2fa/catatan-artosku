<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/finance.php';

function render_cashflow_bar_chart(array $data, bool $hideBalances = false): string
{
    $maxVal = 0;
    foreach ($data as $d) {
        $maxVal = max($maxVal, (int) ($d['income'] ?? 0), (int) ($d['expense'] ?? 0));
    }

    if ($maxVal <= 0) {
        return '<div class="py-12 text-center text-sm text-slate-500">Belum ada pemasukan atau pengeluaran pada periode ini.</div>';
    }

    $chartHeight = 176;
    $chartWidth = 520;
    $paddingLeft = 58;
    $paddingRight = 12;
    $paddingTop = 16;
    $paddingBottom = 28;
    $plotWidth = $chartWidth - $paddingLeft - $paddingRight;
    $plotHeight = $chartHeight - $paddingTop - $paddingBottom;

    $count = max(1, count($data));
    $groupWidth = $plotWidth / $count;
    $barWidth = min(18, max(10, $groupWidth * 0.28));
    $gapBetweenBars = 5;

    $html = '<div class="relative js-bar-chart">';
    $html .= '<div class="js-bar-tooltip hidden mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs border border-slate-200/80">';
    $html .= '<span class="font-semibold text-slate-800 js-bt-label"></span>';
    $html .= '<div class="flex items-center gap-4 tabular-nums">';
    $html .= '<span class="text-emerald-700 font-medium js-bt-inc"></span>';
    $html .= '<span class="text-rose-600 font-medium js-bt-exp"></span>';
    $html .= '</div></div>';

    $html .= '<svg viewBox="0 0 ' . $chartWidth . ' ' . $chartHeight . '" class="w-full h-auto overflow-visible" role="img" aria-label="Grafik perbandingan pemasukan dan pengeluaran">';

    foreach ([0, 0.5, 1] as $ratio) {
        $val = (int) round($maxVal * $ratio);
        $y = $paddingTop + $plotHeight * (1 - $ratio);
        $dashAttr = $ratio === 0 ? '' : ' stroke-dasharray="3 3"';
        $tickLabel = $hideBalances
            ? '•••'
            : ($val === 0 ? '0' : str_replace('Rp ', '', format_compact_rupiah($val)));

        $html .= '<g>';
        $html .= '<line x1="' . $paddingLeft . '" x2="' . ($chartWidth - $paddingRight) . '" y1="' . $y . '" y2="' . $y . '" stroke="#E2E8F0"' . $dashAttr . ' stroke-width="1" />';
        $html .= '<text x="' . ($paddingLeft - 8) . '" y="' . ($y + 4) . '" text-anchor="end" class="fill-slate-400 text-[10px] font-mono tabular-nums">' . e($tickLabel) . '</text>';
        $html .= '</g>';
    }

    foreach ($data as $idx => $item) {
        $inc = (int) ($item['income'] ?? 0);
        $exp = (int) ($item['expense'] ?? 0);
        $label = (string) ($item['label'] ?? '');

        $centerX = $paddingLeft + $idx * $groupWidth + $groupWidth / 2;
        $incH = ($inc / $maxVal) * $plotHeight;
        $expH = ($exp / $maxVal) * $plotHeight;
        $incY = $paddingTop + $plotHeight - $incH;
        $expY = $paddingTop + $plotHeight - $expH;

        $incFmt = format_rupiah($inc, $hideBalances);
        $expFmt = format_rupiah($exp, $hideBalances);

        $html .= '<g class="cursor-pointer js-bar-group" data-label="' . e($label) . '" data-inc="' . e($incFmt) . '" data-exp="' . e($expFmt) . '">';
        $html .= '<rect x="' . ($centerX - $groupWidth / 2) . '" y="' . $paddingTop . '" width="' . $groupWidth . '" height="' . $plotHeight . '" fill="transparent" rx="6" class="js-bar-bg" />';
        $html .= '<rect x="' . ($centerX - $barWidth - $gapBetweenBars / 2) . '" y="' . $incY . '" width="' . $barWidth . '" height="' . max(2, $incH) . '" rx="4" fill="#059669" class="js-bar-rect transition-opacity" />';
        $html .= '<rect x="' . ($centerX + $gapBetweenBars / 2) . '" y="' . $expY . '" width="' . $barWidth . '" height="' . max(2, $expH) . '" rx="4" fill="#E11D48" class="js-bar-rect transition-opacity" />';
        $html .= '<text x="' . $centerX . '" y="' . ($chartHeight - 8) . '" text-anchor="middle" class="fill-slate-500 text-[11px] font-medium">' . e($label) . '</text>';
        $html .= '</g>';
    }

    $html .= '</svg></div>';
    return $html;
}

function render_category_donut_chart(array $items, int $totalAmount, bool $hideBalances = false): string
{
    if (count($items) === 0 || $totalAmount <= 0) {
        return '<div class="py-10 text-center text-sm text-slate-500">Belum ada pengeluaran pada bulan ini.</div>';
    }

    $size = 136;
    $strokeWidth = 18;
    $radius = ($size - $strokeWidth) / 2;
    $circumference = 2 * M_PI * $radius;
    $cumulative = 0.0;

    $defaultValueText = $hideBalances ? 'Rp ••••' : format_compact_rupiah($totalAmount);

    $html = '<div class="flex flex-col sm:flex-row items-center gap-4 js-donut-chart" data-default-label="Total Keluar" data-default-value="' . e($defaultValueText) . '">';
    $html .= '<div class="relative shrink-0" style="width:' . $size . 'px;height:' . $size . 'px;">';
    $html .= '<svg viewBox="0 0 ' . $size . ' ' . $size . '" class="w-full h-full -rotate-90">';
    $html .= '<circle cx="' . ($size / 2) . '" cy="' . ($size / 2) . '" r="' . $radius . '" fill="none" stroke="#F1F5F9" stroke-width="' . $strokeWidth . '" />';

    foreach ($items as $item) {
        $fraction = $item['total'] / $totalAmount;
        $dashLength = max(0, $fraction * $circumference - 2);
        $dashOffset = -$cumulative * $circumference;
        $cumulative += $fraction;
        $valText = $hideBalances ? 'Rp ••••' : format_compact_rupiah($item['total']);

        $html .= '<circle cx="' . ($size / 2) . '" cy="' . ($size / 2) . '" r="' . $radius . '" fill="none" stroke="' . e($item['color']) . '" stroke-width="' . $strokeWidth . '" stroke-dasharray="' . round($dashLength, 3) . ' ' . round($circumference, 3) . '" stroke-dashoffset="' . round($dashOffset, 3) . '" stroke-linecap="butt" class="cursor-pointer transition-opacity duration-150 js-donut-slice" data-cat-id="' . e($item['categoryId']) . '" data-name="' . e($item['name']) . '" data-value="' . e($valText) . '" />';
    }

    $html .= '</svg>';
    $html .= '<div class="absolute inset-0 flex flex-col items-center justify-center text-center px-2 pointer-events-none">';
    $html .= '<span class="text-[10px] font-medium text-slate-500 truncate max-w-[84px] js-donut-center-label">Total Keluar</span>';
    $html .= '<span class="text-xs font-bold text-slate-900 tabular-nums mt-0.5 js-donut-center-value">' . e($defaultValueText) . '</span>';
    $html .= '</div></div>';

    $html .= '<div class="flex-1 w-full space-y-2">';
    foreach (array_slice($items, 0, 5) as $item) {
        $valText = $hideBalances ? 'Rp ••••' : format_compact_rupiah($item['total']);
        $html .= '<div class="flex items-center justify-between gap-2 text-xs rounded-lg px-1.5 py-1 hover:bg-slate-50 transition-colors cursor-default js-donut-legend" data-cat-id="' . e($item['categoryId']) . '" data-name="' . e($item['name']) . '" data-value="' . e($valText) . '">';
        $html .= '<div class="flex items-center gap-2 min-w-0">';
        $html .= '<span class="w-2.5 h-2.5 rounded-sm shrink-0" style="background-color:' . e($item['color']) . '" aria-hidden="true"></span>';
        $html .= '<span class="text-slate-700 font-medium truncate">' . e($item['name']) . '</span>';
        $html .= '</div>';
        $html .= '<div class="flex items-center gap-2 shrink-0 tabular-nums">';
        $html .= '<span class="text-[11px] text-slate-400 font-mono">' . (int) $item['percentage'] . '%</span>';
        $html .= '<span class="font-semibold text-slate-900">' . e(format_rupiah($item['total'], $hideBalances)) . '</span>';
        $html .= '</div></div>';
    }
    $html .= '</div></div>';

    return $html;
}
