<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/auth.php';
require_once dirname(__DIR__) . '/includes/analysis_tables.php';

$user = requireAuth('debs');
$pdo = getDb();
$branding = getBranding();
$examLevelFilter = cleanStr($_GET['exam_level'] ?? 'ALL', 60);
$pageTitle = 'DEBS Portal · ' . $user['district'] . ' District';

$submissions = fetchScopedSubmissions($pdo, $user, 'ALL', 'ALL', $examLevelFilter);
$schoolRows = buildSchoolWiseRowsFromSubmissions($submissions);
$subjectRows = aggregateSubjectStatsFromSubmissions($submissions);

$totalCandidates = array_sum(array_map(static fn($s) => (int) $s['total_candidates'], $submissions));
$weightedPass = $totalCandidates > 0
    ? array_sum(array_map(static fn($s) => ((float) $s['pass_rate']) * (int) $s['total_candidates'], $submissions)) / $totalCandidates
    : 0.0;
$weightedQuality = $totalCandidates > 0
    ? array_sum(array_map(static fn($s) => ((float) $s['quality_pass_rate']) * (int) $s['total_candidates'], $submissions)) / $totalCandidates
    : 0.0;

require dirname(__DIR__) . '/includes/layout_header.php';
?>

<div class="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
  <div>
    <p class="text-xs text-slate-500">DEBS · <?= esc($user['province']) ?> Province</p>
    <h1 class="text-xl font-display font-bold text-slate-900 mt-0.5"><?= esc($user['district']) ?> District Summary &amp; Rankings</h1>
  </div>
  <div class="flex flex-wrap items-center gap-2">
    <form method="GET" class="inline-flex items-center gap-2">
      <select name="exam_level" onchange="this.form.submit()" class="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white">
        <option value="ALL" <?= $examLevelFilter === 'ALL' ? 'selected' : '' ?>>All Exam Levels</option>
        <option value="Grade 7 Primary Leaving Examination" <?= $examLevelFilter === 'Grade 7 Primary Leaving Examination' ? 'selected' : '' ?>>Grade 7 Primary</option>
        <option value="Grade 12 Certificate" <?= $examLevelFilter === 'Grade 12 Certificate' ? 'selected' : '' ?>>Grade 12 Certificate</option>
      </select>
    </form>
    <a href="<?= esc(appUrl('api/submissions.php?action=export_csv&exam_level=' . urlencode($examLevelFilter))) ?>"
      class="px-3.5 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg">
      Export School Analysis CSV
    </a>
    <button type="button" onclick="window.print()" class="px-3.5 py-2 bg-[#143284] hover:bg-[#0F2766] text-white text-xs font-semibold rounded-lg">
      Print / Save PDF
    </button>
  </div>
</div>

<div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
  <div class="bg-white border border-slate-200 rounded-xl p-5">
    <p class="text-xs text-slate-500">Reporting Schools</p>
    <p class="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums"><?= count($schoolRows) ?></p>
  </div>
  <div class="bg-white border border-slate-200 rounded-xl p-5">
    <p class="text-xs text-slate-500">Total Candidates</p>
    <p class="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums"><?= $totalCandidates ?></p>
  </div>
  <div class="bg-white border border-slate-200 rounded-xl p-5">
    <p class="text-xs text-slate-500">District Pass Rate / Div 1–2</p>
    <p class="text-2xl font-display font-bold text-[#15803D] mt-1 tabular-nums"><?= number_format($weightedPass, 1) ?>% / <?= number_format($weightedQuality, 1) ?>%</p>
  </div>
</div>

<?php if (!empty($schoolRows)): ?>
  <?php
  $chartCfg = [
      'type' => 'bar',
      'data' => [
          'labels' => array_map(static fn($r) => $r['schoolName'], $schoolRows),
          'datasets' => [
              ['label' => 'Pass % 1-3 (Total)', 'data' => array_map(static fn($r) => $r['pass1to3']['t'], $schoolRows), 'backgroundColor' => '#143284'],
              ['label' => 'Overall Pass %', 'data' => array_map(static fn($r) => $r['passRateOverall'], $schoolRows), 'backgroundColor' => '#15803D'],
          ],
      ],
      'options' => ['responsive' => true, 'scales' => ['y' => ['beginAtZero' => true, 'max' => 100]]],
  ];
  ?>
  <div class="bg-white border border-slate-200 rounded-xl p-5 no-print">
    <h3 class="text-sm font-display font-bold text-slate-900 mb-3">School Performance Comparison</h3>
    <canvas height="95" data-chart-payload="<?= esc(json_encode($chartCfg)) ?>"></canvas>
  </div>
<?php endif; ?>

<?php
$displayLevel = $examLevelFilter !== 'ALL' ? $examLevelFilter : ($submissions[0]['exam_level'] ?? 'Grade 7 Primary Leaving Examination');
$displayYear = $submissions[0]['academic_year'] ?? date('Y');
renderDetailedAnalysisTable($schoolRows, 'school', $displayLevel, $displayYear);
renderDetailedAnalysisTable($subjectRows, 'subject', $displayLevel, $displayYear);
?>

<?php require dirname(__DIR__) . '/includes/layout_footer.php'; ?>
