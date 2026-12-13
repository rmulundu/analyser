<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/auth.php';
require_once dirname(__DIR__) . '/includes/zambia_geo.php';
require_once dirname(__DIR__) . '/includes/csv_analyzer.php';
require_once dirname(__DIR__) . '/includes/analysis_tables.php';

$user = requireAuth('teacher');
$pdo = getDb();
$branding = getBranding();
$pageTitle = 'Guidance Teacher Portal · ' . $user['school_name'];

$parseError = '';
$warnings = [];
$analysis = $_SESSION['draft_analysis'] ?? null;
if (is_array($analysis) && ($analysis['examLevel'] ?? '') !== 'Grade 7 Primary Leaving Examination') {
    unset($_SESSION['draft_analysis']);
    $analysis = null;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    verifyCsrfOrAbort();
    $postAction = cleanStr($_POST['post_action'] ?? '', 40);

    if ($postAction === 'clear_draft') {
        unset($_SESSION['draft_analysis']);
        $analysis = null;
    } elseif ($postAction === 'load_sample') {
        $level = cleanStr($_POST['exam_level'] ?? 'Grade 7 Primary Leaving Examination', 60);
        if ($level !== 'Grade 7 Primary Leaving Examination') {
            unset($_SESSION['draft_analysis']);
            $analysis = null;
            $parseError = 'Grade 12 analysis is temporarily unavailable.';
        } else {
            try {
                $analysis = parseAndAnalyzeCsv(sampleG7Csv((string) $user['school_name'], (string) $user['school_center_code']), [
                    'fileName' => 'Sample_G7.csv',
                    'examLevel' => $level,
                    'schoolName' => $user['school_name'],
                    'schoolCenterCode' => $user['school_center_code'],
                ]);
                if (analysisHasOtherSchoolCodes($analysis, (string) $user['school_center_code'])) {
                    throw new RuntimeException('Sample results do not match this school account.');
                }
                $_SESSION['draft_analysis'] = $analysis;
                $warnings = computeCsvWarnings($analysis);
            } catch (Throwable $e) {
                $parseError = $e->getMessage();
            }
        }
    } elseif ($postAction === 'upload_csv') {
        $level = cleanStr($_POST['exam_level'] ?? 'Grade 7 Primary Leaving Examination', 60);
        if ($level !== 'Grade 7 Primary Leaving Examination') {
            unset($_SESSION['draft_analysis']);
            $analysis = null;
            $parseError = 'Grade 12 analysis is temporarily unavailable.';
        } elseif (!isset($_FILES['csv_file']) || $_FILES['csv_file']['error'] !== UPLOAD_ERR_OK) {
            $parseError = 'Please select a valid .csv file to upload.';
        } else {
            $origName = (string) $_FILES['csv_file']['name'];
            if (!str_ends_with(strtolower($origName), '.csv')) {
                $parseError = 'Only .csv files are supported.';
            } else {
                $csvContent = (string) file_get_contents((string) $_FILES['csv_file']['tmp_name']);
                try {
                    $analysis = parseAndAnalyzeCsv($csvContent, [
                        'fileName' => $origName,
                        'examLevel' => $level,
                        'schoolName' => $user['school_name'],
                        'schoolCenterCode' => $user['school_center_code'],
                    ]);
                    if (analysisHasOtherSchoolCodes($analysis, (string) $user['school_center_code'])) {
                        unset($_SESSION['draft_analysis']);
                        $analysis = null;
                        $parseError = 'This account can only analyze results for its registered school. Remove rows for other school centers and upload again.';
                    } else {
                        $_SESSION['draft_analysis'] = $analysis;
                        $warnings = computeCsvWarnings($analysis);
                    }
                } catch (Throwable $e) {
                    $parseError = $e->getMessage();
                }
            }
        }
    }
}

$submissions = fetchScopedSubmissions($pdo, $user);
$activeYear = date('Y');
require dirname(__DIR__) . '/includes/layout_header.php';
?>

<div class="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
  <div>
    <p class="text-xs text-slate-500">
      Guidance Teacher Portal · Center <?= esc($user['school_center_code']) ?> · <?= esc($user['district']) ?>, <?= esc($user['province']) ?>
    </p>
    <h1 class="text-xl font-display font-bold text-slate-900 mt-0.5"><?= esc($user['school_name']) ?></h1>
  </div>
  <div class="flex flex-wrap items-center gap-2">
    <a href="<?= esc(appUrl('api/submissions.php?action=template&level=' . urlencode('Grade 7 Primary Leaving Examination'))) ?>"
      class="px-3.5 py-2 bg-[#16388A] hover:bg-[#0F2766] text-white text-xs font-semibold rounded-lg">
      Download Grade 7 Template
    </a>
    <button type="button" onclick="window.print()" class="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg">
      Print / Save PDF
    </button>
  </div>
</div>

<?php if ($parseError !== ''): ?>
  <div class="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"><?= esc($parseError) ?></div>
<?php endif; ?>

<?php foreach ($warnings as $w): ?>
  <div class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900"><?= esc($w) ?></div>
<?php endforeach; ?>

<div class="bg-white border border-slate-200 rounded-xl p-6 space-y-5 no-print">
  <div>
    <h2 class="text-lg font-display font-bold text-slate-900">Upload &amp; Analyze School Results CSV</h2>
    <p class="text-xs text-slate-600 mt-0.5">Download the template above, fill learner marks in Excel/Sheets, save as .csv, and upload.</p>
  </div>

  <form method="POST" enctype="multipart/form-data" class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
    <?= csrfField() ?>
    <input type="hidden" name="post_action" value="upload_csv" />
    <div class="md:col-span-4">
      <label class="block text-xs font-medium text-slate-700 mb-1">Exam Level</label>
      <select name="exam_level" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
        <option value="Grade 7 Primary Leaving Examination" <?= ($analysis['examLevel'] ?? '') === 'Grade 7 Primary Leaving Examination' ? 'selected' : '' ?>>
          Grade 7 Primary Leaving Examination
        </option>
      </select>
    </div>
    <div class="md:col-span-5">
      <label class="block text-xs font-medium text-slate-700 mb-1">Select Corrected .csv File</label>
      <input type="file" name="csv_file" accept=".csv,text/csv" required class="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50" />
    </div>
    <div class="md:col-span-3 flex gap-2">
      <button type="submit" class="w-full py-2.5 px-4 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg">
        Analyze CSV
      </button>
    </div>
  </form>

  <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
    <form method="POST" class="inline">
      <?= csrfField() ?>
      <input type="hidden" name="post_action" value="load_sample" />
      <input type="hidden" name="exam_level" value="Grade 7 Primary Leaving Examination" />
      <button type="submit" class="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg">
        Load Sample Grade 7 CSV
      </button>
    </form>
    <?php if ($analysis): ?>
      <form method="POST" class="inline">
        <?= csrfField() ?>
        <input type="hidden" name="post_action" value="clear_draft" />
        <button type="submit" class="px-3 py-1.5 text-xs font-medium bg-red-50 hover:bg-red-100 text-red-700 rounded-lg">
          Clear Current CSV
        </button>
      </form>
    <?php endif; ?>
  </div>
</div>

<?php if ($analysis): ?>
  <div class="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
    <div>
      <p class="text-xs font-semibold text-emerald-700 uppercase">Ready to Submit to DEBS &amp; PEO</p>
      <p class="text-sm font-bold text-slate-900 mt-0.5"><?= esc($analysis['fileName']) ?> · <?= esc($analysis['examLevel']) ?></p>
    </div>
    <form method="POST" action="<?= esc(appUrl('api/submissions.php')) ?>" class="flex flex-wrap items-center gap-2">
      <?= csrfField() ?>
      <input type="hidden" name="action" value="create" />
      <input type="hidden" name="exam_level" value="<?= esc($analysis['examLevel']) ?>" />
      <input type="hidden" name="analysis_payload" value="<?= esc(json_encode($analysis, JSON_UNESCAPED_UNICODE)) ?>" />
      <input type="text" name="academic_year" value="<?= esc($activeYear) ?>" class="w-24 px-2.5 py-2 text-xs border border-slate-200 rounded-lg" />
      <input type="text" name="term" value="Final Examination" class="w-36 px-2.5 py-2 text-xs border border-slate-200 rounded-lg" />
      <button type="submit" class="px-4 py-2 bg-[#16388A] hover:bg-[#0F2766] text-white text-xs font-semibold rounded-lg">
        Submit Marks to MySQL (DEBS &amp; PEO)
      </button>
    </form>
  </div>

  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    <div class="bg-white border border-slate-200 rounded-xl p-5">
      <p class="text-xs text-slate-500">Entered / Sat / Absent</p>
      <p class="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums">
        <?= (int) $analysis['entered']['t'] ?> / <?= (int) $analysis['sat']['t'] ?> / <?= (int) $analysis['absent']['t'] ?>
      </p>
      <p class="text-xs text-slate-500 mt-1">Girls <?= (int) $analysis['entered']['f'] ?> · Boys <?= (int) $analysis['entered']['m'] ?></p>
    </div>
    <div class="bg-white border border-slate-200 rounded-xl p-5">
      <p class="text-xs text-slate-500">Overall Pass Rate (Div 1–4)</p>
      <p class="text-2xl font-display font-bold text-[#15803D] mt-1 tabular-nums"><?= number_format((float) $analysis['passRate'], 1) ?>%</p>
      <p class="text-xs text-slate-500 mt-1">Girls <?= number_format((float) $analysis['femalePassRate'], 1) ?>% · Boys <?= number_format((float) $analysis['malePassRate'], 1) ?>%</p>
    </div>
    <div class="bg-white border border-slate-200 rounded-xl p-5">
      <p class="text-xs text-slate-500">Pass % (Div 1–3)</p>
      <p class="text-2xl font-display font-bold text-[#143284] mt-1 tabular-nums"><?= number_format((float) $analysis['pass1to3']['t'], 1) ?>%</p>
      <p class="text-xs text-slate-500 mt-1">M <?= number_format((float) $analysis['pass1to3']['m'], 1) ?>% · F <?= number_format((float) $analysis['pass1to3']['f'], 1) ?>%</p>
    </div>
    <div class="bg-white border border-slate-200 rounded-xl p-5">
      <p class="text-xs text-slate-500">Mean Score</p>
      <p class="text-2xl font-display font-bold text-slate-900 mt-1 tabular-nums"><?= number_format((float) $analysis['meanScore'], 1) ?></p>
      <p class="text-xs text-slate-500 mt-1">High <?= number_format((float) $analysis['highestScore'], 1) ?> · Low <?= number_format((float) $analysis['lowestScore'], 1) ?></p>
    </div>
  </div>

  <?php
  $chartLabels = array_map(static fn($s) => $s['subject'], $analysis['subjectStats']);
  $chartGirls = array_map(static fn($s) => $s['femalePassRate'], $analysis['subjectStats']);
  $chartBoys = array_map(static fn($s) => $s['malePassRate'], $analysis['subjectStats']);
  $chartCfg = [
      'type' => 'bar',
      'data' => [
          'labels' => $chartLabels,
          'datasets' => [
              ['label' => 'Girls Pass %', 'data' => $chartGirls, 'backgroundColor' => '#15803D'],
              ['label' => 'Boys Pass %', 'data' => $chartBoys, 'backgroundColor' => '#143284'],
          ],
      ],
      'options' => ['responsive' => true, 'scales' => ['y' => ['beginAtZero' => true, 'max' => 100]]],
  ];
  ?>
  <div class="bg-white border border-slate-200 rounded-xl p-5 no-print">
    <h3 class="text-sm font-display font-bold text-slate-900 mb-3">Subject Pass Rate Comparison (Girls vs Boys)</h3>
    <canvas height="95" data-chart-payload="<?= esc(json_encode($chartCfg)) ?>"></canvas>
  </div>

  <?php
  renderDetailedAnalysisTable($analysis['subjectStats'], 'subject', $analysis['examLevel'], $activeYear);
  renderDetailedAnalysisTable($analysis['schoolBreakdown'], 'school', $analysis['examLevel'], $activeYear);
  ?>
<?php endif; ?>

<div class="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
  <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
    <h3 class="text-sm font-display font-bold text-slate-900">Submitted Batches (<?= count($submissions) ?>)</h3>
    <a href="<?= esc(appUrl('api/submissions.php?action=export_csv')) ?>" class="text-xs font-semibold text-[#143284] hover:underline">Export CSV</a>
  </div>
  <div class="overflow-x-auto">
    <table class="w-full text-xs text-left">
      <thead class="bg-slate-50 border-b border-slate-200 text-slate-700">
        <tr>
          <th class="px-4 py-2.5 font-semibold">File</th>
          <th class="px-3 py-2.5 font-semibold">Level</th>
          <th class="px-3 py-2.5 font-semibold">Period</th>
          <th class="px-3 py-2.5 text-right font-semibold">Candidates</th>
          <th class="px-3 py-2.5 text-right font-semibold">Pass %</th>
          <th class="px-4 py-2.5 text-right font-semibold">Action</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-200">
        <?php if (empty($submissions)): ?>
          <tr><td colspan="6" class="px-4 py-6 text-center text-slate-500">No submissions yet.</td></tr>
        <?php else: ?>
          <?php foreach ($submissions as $s): ?>
            <tr>
              <td class="px-4 py-2.5 font-medium text-slate-900"><?= esc($s['file_name']) ?></td>
              <td class="px-3 py-2.5"><?= esc($s['exam_level']) ?></td>
              <td class="px-3 py-2.5"><?= esc($s['academic_year']) ?> · <?= esc($s['term']) ?></td>
              <td class="px-3 py-2.5 text-right tabular-nums"><?= (int) $s['total_candidates'] ?></td>
              <td class="px-3 py-2.5 text-right tabular-nums font-semibold text-[#15803D]"><?= number_format((float) $s['pass_rate'], 1) ?>%</td>
              <td class="px-4 py-2.5 text-right">
                <form method="POST" action="<?= esc(appUrl('api/submissions.php')) ?>" class="inline">
                  <?= csrfField() ?>
                  <input type="hidden" name="action" value="delete" />
                  <input type="hidden" name="id" value="<?= esc($s['id']) ?>" />
                  <button type="submit" class="px-2.5 py-1 text-xs text-red-700 hover:bg-red-50 rounded">Delete</button>
                </form>
              </td>
            </tr>
          <?php endforeach; ?>
        <?php endif; ?>
      </tbody>
    </table>
  </div>
</div>

<?php require dirname(__DIR__) . '/includes/layout_footer.php'; ?>
