<?php
declare(strict_types=1);

require_once __DIR__ . '/csv_analyzer.php';

function buildSchoolWiseRowsFromSubmissions(array $submissions): array
{
    $map = [];
    foreach ($submissions as $s) {
        $key = ($s['school_center_code'] ?? '') . '::' . ($s['school_name'] ?? '');
        $parsed = json_decode((string) ($s['summary_json'] ?? '{}'), true);
        if (!is_array($parsed)) {
            $parsed = [];
        }

        $rowEntered = $parsed['entered'] ?? [
            'm' => (int) ($s['entered_m'] ?: $s['male_count']),
            'f' => (int) ($s['entered_f'] ?: $s['female_count']),
            't' => (int) ($s['entered_t'] ?: $s['total_candidates']),
        ];
        $rowAbsent = $parsed['absent'] ?? [
            'm' => (int) ($s['absent_m'] ?? 0),
            'f' => (int) ($s['absent_f'] ?? 0),
            't' => (int) ($s['absent_t'] ?? 0),
        ];
        $rowSat = $parsed['sat'] ?? [
            'm' => max(0, (int) $rowEntered['m'] - (int) $rowAbsent['m']),
            'f' => max(0, (int) $rowEntered['f'] - (int) $rowAbsent['f']),
            't' => max(0, (int) $rowEntered['t'] - (int) $rowAbsent['t']),
        ];

        $divLookup = static function (string $name) use ($parsed): array {
            foreach (($parsed['divisions'] ?? []) as $d) {
                if (($d['division'] ?? '') === $name) {
                    return [
                        'm' => (int) ($d['males'] ?? 0),
                        'f' => (int) ($d['females'] ?? 0),
                        't' => (int) ($d['total'] ?? 0),
                    ];
                }
            }
            return emptyGenderCount();
        };

        if (!isset($map[$key])) {
            $map[$key] = [
                'schoolCode' => (string) ($s['school_center_code'] ?? ''),
                'schoolName' => (string) ($s['school_name'] ?? ''),
                'district' => (string) ($s['district'] ?? ''),
                'province' => (string) ($s['province'] ?? ''),
                'entered' => emptyGenderCount(),
                'sat' => emptyGenderCount(),
                'absent' => emptyGenderCount(),
                'div1' => emptyGenderCount(),
                'div2' => emptyGenderCount(),
                'div3' => emptyGenderCount(),
                'div4' => emptyGenderCount(),
                'fail' => emptyGenderCount(),
                'weightedPass' => 0.0,
                'weightDen' => 0,
            ];
        }

        $map[$key]['entered'] = sumGenderCounts($map[$key]['entered'], $rowEntered);
        $map[$key]['sat'] = sumGenderCounts($map[$key]['sat'], $rowSat);
        $map[$key]['absent'] = sumGenderCounts($map[$key]['absent'], $rowAbsent);
        $map[$key]['div1'] = sumGenderCounts($map[$key]['div1'], $divLookup('ONE'));
        $map[$key]['div2'] = sumGenderCounts($map[$key]['div2'], $divLookup('TWO'));
        $map[$key]['div3'] = sumGenderCounts($map[$key]['div3'], $divLookup('THREE'));
        $map[$key]['div4'] = sumGenderCounts($map[$key]['div4'], $divLookup('FOUR'));
        $map[$key]['fail'] = sumGenderCounts($map[$key]['fail'], $divLookup('FAIL'));
        $weight = (int) ($rowSat['t'] ?: $s['total_candidates']);
        $map[$key]['weightedPass'] += ((float) $s['pass_rate']) * $weight;
        $map[$key]['weightDen'] += $weight;
    }

    $rows = [];
    foreach ($map as $sc) {
        $rows[] = [
            'schoolCode' => $sc['schoolCode'],
            'schoolName' => $sc['schoolName'],
            'district' => $sc['district'],
            'province' => $sc['province'],
            'entered' => $sc['entered'],
            'sat' => $sc['sat'],
            'absent' => $sc['absent'],
            'div1' => $sc['div1'],
            'div2' => $sc['div2'],
            'div3' => $sc['div3'],
            'div4' => $sc['div4'],
            'fail' => $sc['fail'],
            'pass1to3' => calcGenderRate(sumGenderCounts($sc['div1'], $sc['div2'], $sc['div3']), $sc['sat']),
            'passRateOverall' => $sc['weightDen'] > 0 ? round($sc['weightedPass'] / $sc['weightDen'], 1) : 0.0,
        ];
    }

    usort($rows, static fn(array $a, array $b): int => ($b['pass1to3']['t'] <=> $a['pass1to3']['t']) ?: ($b['passRateOverall'] <=> $a['passRateOverall']));
    return $rows;
}

function aggregateSubjectStatsFromSubmissions(array $submissions): array
{
    $map = [];
    foreach ($submissions as $sub) {
        $parsed = json_decode((string) ($sub['summary_json'] ?? '{}'), true);
        if (!is_array($parsed) || !is_array($parsed['subjectStats'] ?? null)) {
            continue;
        }
        foreach ($parsed['subjectStats'] as $st) {
            $name = (string) ($st['subject'] ?? '');
            if ($name === '') {
                continue;
            }
            if (!isset($map[$name])) {
                $map[$name] = [
                    'subject' => $name,
                    'entered' => emptyGenderCount(),
                    'sat' => emptyGenderCount(),
                    'absent' => emptyGenderCount(),
                    'divisions' => [
                        'div1' => emptyGenderCount(),
                        'div2' => emptyGenderCount(),
                        'div3' => emptyGenderCount(),
                        'div4' => emptyGenderCount(),
                        'fail' => emptyGenderCount(),
                    ],
                ];
            }
            $stSat = $st['sat'] ?? ['m' => (int) ($st['maleCount'] ?? 0), 'f' => (int) ($st['femaleCount'] ?? 0), 't' => (int) ($st['totalCandidates'] ?? 0)];
            $stEntered = $st['entered'] ?? $stSat;
            $stAbsent = $st['absent'] ?? emptyGenderCount();
            $divs = $st['divisions'] ?? [];

            $map[$name]['entered'] = sumGenderCounts($map[$name]['entered'], $stEntered);
            $map[$name]['sat'] = sumGenderCounts($map[$name]['sat'], $stSat);
            $map[$name]['absent'] = sumGenderCounts($map[$name]['absent'], $stAbsent);
            foreach (['div1', 'div2', 'div3', 'div4', 'fail'] as $band) {
                $map[$name]['divisions'][$band] = sumGenderCounts($map[$name]['divisions'][$band], $divs[$band] ?? emptyGenderCount());
            }
        }
    }

    $result = [];
    foreach ($map as $item) {
        $d = $item['divisions'];
        $item['pass1to3'] = calcGenderRate(sumGenderCounts($d['div1'], $d['div2'], $d['div3']), $item['sat']);
        $result[] = $item;
    }
    return $result;
}

function renderMftCells(array $counts, bool $boldTotal = true): string
{
    $tClass = $boldTotal ? 'font-bold bg-slate-50/80' : '';
    return sprintf(
        '<td class="border border-slate-300 px-1.5 py-1.5 text-center tabular-nums">%d</td>' .
        '<td class="border border-slate-300 px-1.5 py-1.5 text-center tabular-nums">%d</td>' .
        '<td class="border border-slate-300 px-1.5 py-1.5 text-center tabular-nums %s">%d</td>',
        (int) ($counts['m'] ?? 0),
        (int) ($counts['f'] ?? 0),
        $tClass,
        (int) ($counts['t'] ?? 0)
    );
}

function renderMftRateCells(array $rates): string
{
    return sprintf(
        '<td class="border border-slate-300 px-1.5 py-1.5 text-center tabular-nums">%.1f%%</td>' .
        '<td class="border border-slate-300 px-1.5 py-1.5 text-center tabular-nums">%.1f%%</td>' .
        '<td class="border border-slate-300 px-1.5 py-1.5 text-center tabular-nums font-bold text-[#143284] bg-[#F0F6FF]">%.1f%%</td>',
        (float) ($rates['m'] ?? 0),
        (float) ($rates['f'] ?? 0),
        (float) ($rates['t'] ?? 0)
    );
}

function renderDetailedAnalysisTable(array $rows, string $mode, string $examLevel = 'Grade 7 Primary Leaving Examination', string $year = '2026'): void
{
    $isSubject = $mode === 'subject';
    $firstCol = $isSubject ? 'S/No' : 'S/N';
    $nameCol = $isSubject ? 'SUBJECT' : 'SCHOOL NAME';
    $title = $isSubject ? 'SUBJECT-WISE RESULTS ANALYSIS' : 'SCHOOL-WISE RESULTS ANALYSIS';

    $totEntered = emptyGenderCount();
    $totSat = emptyGenderCount();
    $totAbsent = emptyGenderCount();
    $totD1 = emptyGenderCount();
    $totD2 = emptyGenderCount();
    $totD3 = emptyGenderCount();
    $totD4 = emptyGenderCount();
    $totFail = emptyGenderCount();

    foreach ($rows as $row) {
        $divs = $isSubject ? ($row['divisions'] ?? []) : $row;
        $totEntered = sumGenderCounts($totEntered, $row['entered'] ?? emptyGenderCount());
        $totSat = sumGenderCounts($totSat, $row['sat'] ?? emptyGenderCount());
        $totAbsent = sumGenderCounts($totAbsent, $row['absent'] ?? emptyGenderCount());
        $totD1 = sumGenderCounts($totD1, $divs['div1'] ?? emptyGenderCount());
        $totD2 = sumGenderCounts($totD2, $divs['div2'] ?? emptyGenderCount());
        $totD3 = sumGenderCounts($totD3, $divs['div3'] ?? emptyGenderCount());
        $totD4 = sumGenderCounts($totD4, $divs['div4'] ?? emptyGenderCount());
        $totFail = sumGenderCounts($totFail, $divs['fail'] ?? emptyGenderCount());
    }
    $totPass = calcGenderRate(sumGenderCounts($totD1, $totD2, $totD3), $totSat);
    ?>
    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
      <div class="px-5 py-3.5 bg-slate-50 border-b border-slate-200 text-center">
        <p class="text-[11px] font-bold tracking-wider uppercase text-[#143284]">MINISTRY OF EDUCATION</p>
        <p class="text-xs sm:text-sm font-display font-bold uppercase text-slate-900"><?= esc(strtoupper($examLevel)) ?></p>
        <p class="text-xs font-semibold text-slate-600"><?= esc($year) ?> <?= esc($title) ?></p>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-[11px] text-slate-800">
          <thead class="bg-[#143284] text-white">
            <tr>
              <th rowspan="3" class="border border-blue-800 px-2 py-2 text-center font-bold"><?= $firstCol ?></th>
              <th rowspan="3" class="border border-blue-800 px-3 py-2 text-left font-bold min-w-[140px]"><?= $nameCol ?></th>
              <th colspan="3" rowspan="2" class="border border-blue-800 px-2 py-1.5 text-center font-bold">NUMBER ENTERED</th>
              <th colspan="3" rowspan="2" class="border border-blue-800 px-2 py-1.5 text-center font-bold">NUMBER SAT</th>
              <th colspan="3" rowspan="2" class="border border-blue-800 px-2 py-1.5 text-center font-bold">ABSENT</th>
              <th colspan="12" class="border border-blue-800 px-2 py-1 text-center font-bold">PERFORMANCE LEVEL DESCRIPTIONS</th>
              <th colspan="3" rowspan="2" class="border border-blue-800 px-2 py-1.5 text-center font-bold">FAIL</th>
              <th colspan="3" rowspan="2" class="border border-blue-800 px-2 py-1.5 text-center font-bold">PASS % 1-3</th>
            </tr>
            <tr class="bg-[#1B3F9E]">
              <th colspan="3" class="border border-blue-800 px-2 py-1 text-center font-bold">DIV 1</th>
              <th colspan="3" class="border border-blue-800 px-2 py-1 text-center font-bold">DIV 2</th>
              <th colspan="3" class="border border-blue-800 px-2 py-1 text-center font-bold">DIV 3</th>
              <th colspan="3" class="border border-blue-800 px-2 py-1 text-center font-bold">DIV 4</th>
            </tr>
            <tr class="bg-[#254FB8] text-[10px]">
              <?php for ($g = 0; $g < 9; $g++): ?>
                <th class="border border-blue-800 px-1.5 py-1 text-center">M</th>
                <th class="border border-blue-800 px-1.5 py-1 text-center">F</th>
                <th class="border border-blue-800 px-1.5 py-1 text-center">T</th>
              <?php endfor; ?>
            </tr>
          </thead>
          <tbody>
            <?php if (empty($rows)): ?>
              <tr>
                <td colspan="29" class="px-4 py-6 text-center text-slate-500">No records available.</td>
              </tr>
            <?php else: ?>
              <?php foreach ($rows as $idx => $row): ?>
                <?php
                $label = $isSubject ? (string) ($row['subject'] ?? '') : (string) ($row['schoolName'] ?? '');
                $divs = $isSubject ? ($row['divisions'] ?? []) : $row;
                ?>
                <tr class="hover:bg-slate-50">
                  <td class="border border-slate-300 px-2 py-1.5 text-center font-semibold"><?= $idx + 1 ?></td>
                  <td class="border border-slate-300 px-3 py-1.5 font-semibold text-slate-900 whitespace-nowrap"><?= esc($label) ?></td>
                  <?= renderMftCells($row['entered'] ?? emptyGenderCount()) ?>
                  <?= renderMftCells($row['sat'] ?? emptyGenderCount()) ?>
                  <?= renderMftCells($row['absent'] ?? emptyGenderCount()) ?>
                  <?= renderMftCells($divs['div1'] ?? emptyGenderCount()) ?>
                  <?= renderMftCells($divs['div2'] ?? emptyGenderCount()) ?>
                  <?= renderMftCells($divs['div3'] ?? emptyGenderCount()) ?>
                  <?= renderMftCells($divs['div4'] ?? emptyGenderCount()) ?>
                  <?= renderMftCells($divs['fail'] ?? emptyGenderCount()) ?>
                  <?= renderMftRateCells($row['pass1to3'] ?? ['m' => 0, 'f' => 0, 't' => 0]) ?>
                </tr>
              <?php endforeach; ?>
              <tr class="bg-slate-100 font-bold text-slate-900">
                <td colspan="2" class="border border-slate-300 px-3 py-2 text-right uppercase">TOTAL</td>
                <?= renderMftCells($totEntered, true) ?>
                <?= renderMftCells($totSat, true) ?>
                <?= renderMftCells($totAbsent, true) ?>
                <?= renderMftCells($totD1, true) ?>
                <?= renderMftCells($totD2, true) ?>
                <?= renderMftCells($totD3, true) ?>
                <?= renderMftCells($totD4, true) ?>
                <?= renderMftCells($totFail, true) ?>
                <?= renderMftRateCells($totPass) ?>
              </tr>
            <?php endif; ?>
          </tbody>
        </table>
      </div>
    </div>
    <?php
}

function fetchScopedSubmissions(PDO $pdo, array $user, string $provinceFilter = 'ALL', string $districtFilter = 'ALL', string $examLevel = 'ALL'): array
{
    $sql = "SELECT * FROM submissions WHERE exam_level <> 'Grade 12 Certificate'";
    $params = [];

    if ($user['role'] === 'peo') {
        $sql .= ' AND LOWER(province) = LOWER(?)';
        $params[] = $user['province'];
    } elseif ($user['role'] === 'debs') {
        $sql .= ' AND LOWER(province) = LOWER(?) AND LOWER(district) = LOWER(?)';
        $params[] = $user['province'];
        $params[] = $user['district'];
    } elseif ($user['role'] === 'teacher') {
        $sql .= ' AND submitted_by_user_id = ?';
        $params[] = $user['id'];
    }

    if ($user['role'] === 'admin' && $provinceFilter !== '' && $provinceFilter !== 'ALL') {
        $sql .= ' AND LOWER(province) = LOWER(?)';
        $params[] = $provinceFilter;
    }
    if (in_array($user['role'], ['admin', 'peo'], true) && $districtFilter !== '' && $districtFilter !== 'ALL') {
        $sql .= ' AND LOWER(district) = LOWER(?)';
        $params[] = $districtFilter;
    }
    if ($examLevel !== '' && $examLevel !== 'ALL') {
        $sql .= ' AND exam_level = ?';
        $params[] = $examLevel;
    }

    $sql .= ' ORDER BY created_at DESC LIMIT 300';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return $stmt->fetchAll();
}

function analysisHasOtherSchoolCodes(array $analysis, string $schoolCenterCode): bool
{
    $expectedCode = trim($schoolCenterCode);
    if ($expectedCode === '') {
        return true;
    }

    $candidates = $analysis['candidates'] ?? null;
    if (!is_array($candidates)) {
        return true;
    }

    foreach ($candidates as $candidate) {
        if (!is_array($candidate)) {
            return true;
        }
        $rawCandidateCode = $candidate['schoolCode'] ?? '';
        if (!is_scalar($rawCandidateCode)) {
            return true;
        }
        $candidateCode = trim((string) $rawCandidateCode);
        if ($candidateCode !== '' && strcasecmp($candidateCode, $expectedCode) !== 0) {
            return true;
        }
    }

    return false;
}
