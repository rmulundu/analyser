<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/auth.php';
require_once dirname(__DIR__) . '/includes/zambia_geo.php';
require_once dirname(__DIR__) . '/includes/analysis_tables.php';

$user = requireAuth('peo');
$pdo = getDb();
$branding = getBranding();
$districtFilter = cleanStr($_GET['district'] ?? 'ALL', 60);
$examLevelFilter = cleanStr($_GET['exam_level'] ?? 'ALL', 60);
$pageTitle = 'PEO Portal · ' . $user['province'] . ' Province';

$submissions = fetchScopedSubmissions($pdo, $user, 'ALL', $districtFilter, $examLevelFilter);
$schoolRows = buildSchoolWiseRowsFromSubmissions($submissions);
$subjectRows = aggregateSubjectStatsFromSubmissions($submissions);

$districtMap = [];
foreach ($submissions as $s) {
    $d = (string) $s['district'];
    if (!isset($districtMap[$d])) {
        $districtMap[$d] = ['district' => $d, 'schools' => [], 'candidates' => 0, 'wPass' => 0.0, 'wQual' => 0.0];
    }
    $districtMap[$d]['schools'][$s['school_center_code'] . '::' . $s['school_name']] = true;
    $districtMap[$d]['candidates'] += (int) $s['total_candidates'];
    $districtMap[$d]['wPass'] += ((float) $s['pass_rate']) * (int) $s['total_candidates'];
    $districtMap[$d]['wQual'] += ((float) $s['quality_pass_rate']) * (int) $s['total_candidates'];
}
$districtRanks = [];
foreach ($districtMap as $d) {
    $c = max(1, $d['candidates']);
    $districtRanks[] = [
        'district' => $d['district'],
        'schools' => count($d['schools']),
        'candidates' => $d['candidates'],
        'passRate' => round($d['wPass'] / $c, 1),
        'qualityPassRate' => round($d['wQual'] / $c, 1),
    ];
}
usort($districtRanks, static fn(array $a, array $b): int => $b['passRate'] <=> $a['passRate']);
$provinceDistricts = ZAMBIA_PROVINCES[$user['province']] ?? [];

require dirname(__DIR__) . '/includes/layout_header.php';
?>

<div class="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
  <div>
    <p class="text-xs text-slate-500">Provincial Education Office (PEO)</p>
    <h1 class="text-xl font-display font-bold text-slate-900 mt-0.5"><?= esc($user['province']) ?> Provincial Summary &amp; District Ranks</h1>
  </div>
  <div class="flex flex-wrap items-center gap-2">
    <form method="GET" class="flex flex-wrap items-center gap-2">
      <select name="district" onchange="this.form.submit()" class="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white">
        <option value="ALL" <?= $districtFilter === 'ALL' ? 'selected' : '' ?>>All Districts</option>
        <?php foreach ($provinceDistricts as $d): ?>
          <option value="<?= esc($d) ?>" <?= $districtFilter === $d ? 'selected' : '' ?>><?= esc($d) ?></option>
        <?php endforeach; ?>
      </select>
      <select name="exam_level" onchange="this.form.submit()" class="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white">
        <option value="ALL" <?= $examLevelFilter === 'ALL' ? 'selected' : '' ?>>All Exam Levels</option>
        <option value="Grade 7 Primary Leaving Examination" <?= $examLevelFilter === 'Grade 7 Primary Leaving Examination' ? 'selected' : '' ?>>Grade 7 Primary</option>
        <option value="Grade 12 Certificate" <?= $examLevelFilter === 'Grade 12 Certificate' ? 'selected' : '' ?>>Grade 12 Certificate</option>
      </select>
    </form>
    <a href="<?= esc(appUrl('api/submissions.php?action=export_csv&district=' . urlencode($districtFilter) . '&exam_level=' . urlencode($examLevelFilter))) ?>"
      class="px-3.5 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg">
      Export CSV
    </a>
    <button type="button" onclick="window.print()" class="px-3.5 py-2 bg-[#143284] hover:bg-[#0F2766] text-white text-xs font-semibold rounded-lg">
      Print / Save PDF
    </button>
  </div>
</div>

<div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
  <div class="px-5 py-3.5 border-b border-slate-200">
    <h3 class="text-sm font-display font-bold text-slate-900">District Comparison Rankings</h3>
  </div>
  <div class="overflow-x-auto">
    <table class="w-full text-xs text-left">
      <thead class="bg-slate-50 border-b border-slate-200 text-slate-700">
        <tr>
          <th class="px-4 py-2.5 font-semibold">Rank</th>
          <th class="px-3 py-2.5 font-semibold">District</th>
          <th class="px-3 py-2.5 text-right font-semibold">Schools</th>
          <th class="px-3 py-2.5 text-right font-semibold">Candidates</th>
          <th class="px-3 py-2.5 text-right font-semibold">Pass Rate %</th>
          <th class="px-4 py-2.5 text-right font-semibold">Quality Pass %</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-200">
        <?php if (empty($districtRanks)): ?>
          <tr><td colspan="6" class="px-4 py-6 text-center text-slate-500">No district submissions yet.</td></tr>
        <?php else: ?>
          <?php foreach ($districtRanks as $idx => $dr): ?>
            <tr>
              <td class="px-4 py-2.5 font-mono font-bold text-[#143284]">#<?= $idx + 1 ?></td>
              <td class="px-3 py-2.5 font-semibold text-slate-900"><?= esc($dr['district']) ?></td>
              <td class="px-3 py-2.5 text-right tabular-nums"><?= (int) $dr['schools'] ?></td>
              <td class="px-3 py-2.5 text-right tabular-nums"><?= (int) $dr['candidates'] ?></td>
              <td class="px-3 py-2.5 text-right tabular-nums font-bold text-[#15803D]"><?= number_format((float) $dr['passRate'], 1) ?>%</td>
              <td class="px-4 py-2.5 text-right tabular-nums"><?= number_format((float) $dr['qualityPassRate'], 1) ?>%</td>
            </tr>
          <?php endforeach; ?>
        <?php endif; ?>
      </tbody>
    </table>
  </div>
</div>

<?php
$displayLevel = $examLevelFilter !== 'ALL' ? $examLevelFilter : ($submissions[0]['exam_level'] ?? 'Grade 7 Primary Leaving Examination');
$displayYear = $submissions[0]['academic_year'] ?? date('Y');
renderDetailedAnalysisTable($schoolRows, 'school', $displayLevel, $displayYear);
renderDetailedAnalysisTable($subjectRows, 'subject', $displayLevel, $displayYear);
?>

<?php require dirname(__DIR__) . '/includes/layout_footer.php'; ?>
