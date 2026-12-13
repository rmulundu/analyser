<?php
declare(strict_types=1);

function isMetadataCsvCol(string $header): bool
{
    $clean = trim($header);
    if ($clean === '') {
        return true;
    }
    $patterns = [
        '/^school\s*name$/i',
        '/^school\s*code$/i',
        '/^center\s*code$/i',
        '/^centre\s*code$/i',
        '/^code$/i',
        '/^exam\s*num/i',
        '/^exam\s*no/i',
        '/^candidate\s*no/i',
        '/^candidate\s*id/i',
        '/^id$/i',
        '/^sn$/i',
        '/^s\/n$/i',
        '/^name$/i',
        '/^student\s*name$/i',
        '/^candidate\s*name$/i',
        '/^full\s*name$/i',
        '/^sex$/i',
        '/^gender$/i',
        '/^\/?t1\s*s/i',
        '/^\/?t2\s*sco/i',
        '/^re$/i',
        '/^total$/i',
        '/^grand\s*total$/i',
        '/^best\s*4$/i',
        '/^division$/i',
        '/^div$/i',
        '/^grade$/i',
        '/^remark/i',
        '/^status$/i',
    ];
    foreach ($patterns as $re) {
        if (preg_match($re, $clean)) {
            return true;
        }
    }
    return false;
}

function normalizeSexValue(string $raw): string
{
    $val = strtoupper(trim($raw));
    if (in_array($val, ['F', 'FEMALE', 'GIRL', 'FEMALES'], true)) {
        return 'F';
    }
    if (in_array($val, ['M', 'MALE', 'BOY', 'MALES'], true)) {
        return 'M';
    }
    return 'Unknown';
}

function parseNumericCell(mixed $val): ?float
{
    if ($val === null) {
        return null;
    }
    $str = str_replace(',', '', trim((string) $val));
    if ($str === '' || !is_numeric($str)) {
        return null;
    }
    return (float) $str;
}

function isExplicitAbsentCell(mixed $val): bool
{
    $str = trim((string) ($val ?? ''));
    return (bool) preg_match('/^(abs|ab|absent)$/i', $str);
}

function normalizeDivisionValue(string $raw): ?string
{
    $v = strtoupper(trim($raw));
    if (in_array($v, ['1', 'ONE', 'DIV 1', 'DIVISION 1'], true)) {
        return 'ONE';
    }
    if (in_array($v, ['2', 'TWO', 'DIV 2', 'DIVISION 2'], true)) {
        return 'TWO';
    }
    if (in_array($v, ['3', 'THREE', 'DIV 3', 'DIVISION 3'], true)) {
        return 'THREE';
    }
    if (in_array($v, ['4', 'FOUR', 'DIV 4', 'DIVISION 4'], true)) {
        return 'FOUR';
    }
    if (in_array($v, ['FAIL', '9', 'NINE', 'U', 'UNGRADED'], true)) {
        return 'FAIL';
    }
    return null;
}

function classifyG7BestFour(float $bestFour): string
{
    if ($bestFour >= 460) {
        return 'ONE';
    }
    if ($bestFour >= 422) {
        return 'TWO';
    }
    if ($bestFour >= 398) {
        return 'THREE';
    }
    if ($bestFour >= 200) {
        return 'FOUR';
    }
    return 'FAIL';
}

function classifyPercentScore(float $meanPct): string
{
    if ($meanPct >= 75) {
        return 'ONE';
    }
    if ($meanPct >= 60) {
        return 'TWO';
    }
    if ($meanPct >= 50) {
        return 'THREE';
    }
    if ($meanPct >= 40) {
        return 'FOUR';
    }
    return 'FAIL';
}

function emptyGenderCount(): array
{
    return ['m' => 0, 'f' => 0, 't' => 0];
}

function countBySex(array $items): array
{
    $m = 0;
    $f = 0;
    foreach ($items as $item) {
        $sex = $item['sex'] ?? 'Unknown';
        if ($sex === 'M') {
            $m++;
        } elseif ($sex === 'F') {
            $f++;
        }
    }
    return ['m' => $m, 'f' => $f, 't' => count($items)];
}

function calcGenderRate(array $num, array $den): array
{
    $pct = static fn(int $n, int $d): float => $d > 0 ? round(($n / $d) * 100, 1) : 0.0;
    return [
        'm' => $pct((int) $num['m'], (int) $den['m']),
        'f' => $pct((int) $num['f'], (int) $den['f']),
        't' => $pct((int) $num['t'], (int) $den['t']),
    ];
}

function sumGenderCounts(array $a, array $b, ?array $c = null): array
{
    return [
        'm' => (int) ($a['m'] ?? 0) + (int) ($b['m'] ?? 0) + (int) ($c['m'] ?? 0),
        'f' => (int) ($a['f'] ?? 0) + (int) ($b['f'] ?? 0) + (int) ($c['f'] ?? 0),
        't' => (int) ($a['t'] ?? 0) + (int) ($b['t'] ?? 0) + (int) ($c['t'] ?? 0),
    ];
}

function parseCsvRows(string $csvText): array
{
    $clean = preg_replace('/^\xEF\xBB\xBF/', '', trim($csvText)) ?? trim($csvText);
    $handle = fopen('php://temp', 'r+');
    if ($handle === false) {
        throw new RuntimeException('Unable to read CSV stream.');
    }
    fwrite($handle, $clean);
    rewind($handle);

    $rows = [];
    while (($row = fgetcsv($handle, 0, ',', '"', '\\')) !== false) {
        $hasData = false;
        foreach ($row as $cell) {
            if (trim((string) $cell) !== '') {
                $hasData = true;
                break;
            }
        }
        if ($hasData) {
            $rows[] = $row;
        }
    }
    fclose($handle);
    return $rows;
}

function findCsvHeaderCol(array $headers, array $patterns): int
{
    foreach ($headers as $idx => $header) {
        foreach ($patterns as $re) {
            if (preg_match($re, $header)) {
                return (int) $idx;
            }
        }
    }
    return -1;
}

function parseAndAnalyzeCsv(string $csvText, array $options = []): array
{
    $rows = parseCsvRows($csvText);
    if (count($rows) < 2) {
        throw new RuntimeException('The CSV file must contain a header row and at least one candidate row.');
    }

    $extractedSchoolName = (string) ($options['schoolName'] ?? '');
    $headerRowIdx = 0;

    $scanLimit = min(5, count($rows) - 1);
    for ($i = 0; $i < $scanLimit; $i++) {
        $row = array_map(static fn($c) => trim((string) $c), $rows[$i]);
        $nonEmpty = array_values(array_filter($row, static fn($c) => $c !== ''));
        if ($i === 0 && !empty($row[0]) && preg_match('/school\s*name/i', $row[0]) && count($nonEmpty) <= 3) {
            if (!empty($row[1]) && $extractedSchoolName === '') {
                $extractedSchoolName = $row[1];
            }
            continue;
        }
        $hasNameOrExam = false;
        foreach ($row as $cell) {
            if (preg_match('/^(name|student\s*name|candidate\s*name|exam\s*num|exam\s*no|code)$/i', $cell)) {
                $hasNameOrExam = true;
                break;
            }
        }
        if ($hasNameOrExam || count($nonEmpty) >= 4) {
            $headerRowIdx = $i;
            break;
        }
    }

    $rawHeaders = [];
    foreach ($rows[$headerRowIdx] as $idx => $h) {
        $trimmed = trim((string) $h);
        $rawHeaders[] = $trimmed !== '' ? $trimmed : 'Column_' . ($idx + 1);
    }

    $dataRows = array_slice($rows, $headerRowIdx + 1);
    if (count($dataRows) === 0) {
        throw new RuntimeException('No candidate data rows were found below the CSV header.');
    }

    $colCode = findCsvHeaderCol($rawHeaders, ['/^code$/i', '/^school\s*code$/i', '/^center\s*code$/i', '/^centre\s*code$/i']);
    $colExamNum = findCsvHeaderCol($rawHeaders, ['/^exam\s*num/i', '/^exam\s*no/i', '/^candidate\s*no/i', '/^id$/i']);
    $colName = findCsvHeaderCol($rawHeaders, ['/^name$/i', '/^student\s*name$/i', '/^candidate\s*name$/i', '/^full\s*name$/i']);
    $colSex = findCsvHeaderCol($rawHeaders, ['/^sex$/i', '/^gender$/i']);
    $colT1 = findCsvHeaderCol($rawHeaders, ['/^\/?t1\s*s/i', '/^best\s*4$/i']);
    $colT2 = findCsvHeaderCol($rawHeaders, ['/^\/?t2\s*sco/i', '/^cats$/i']);
    $colTotal = findCsvHeaderCol($rawHeaders, ['/^re$/i', '/^grand\s*total$/i', '/^total$/i']);
    $colDivision = findCsvHeaderCol($rawHeaders, ['/^division$/i', '/^div$/i']);

    $reserved = [$colCode, $colExamNum, $colName, $colSex, $colT1, $colT2, $colTotal, $colDivision];
    $subjectCols = [];
    foreach ($rawHeaders as $idx => $header) {
        if (in_array($idx, $reserved, true) || isMetadataCsvCol($header)) {
            continue;
        }
        $numericCount = 0;
        $sampleRows = array_slice($dataRows, 0, 20);
        foreach ($sampleRows as $r) {
            if (isset($r[$idx]) && parseNumericCell($r[$idx]) !== null) {
                $numericCount++;
            }
        }
        if ($numericCount > 0) {
            $subjectCols[] = ['index' => $idx, 'name' => $header];
        }
    }

    if (count($subjectCols) === 0) {
        throw new RuntimeException('No numeric subject mark columns were detected in this CSV.');
    }

    $maxMarkObserved = 0.0;
    foreach (array_slice($dataRows, 0, 50) as $r) {
        foreach ($subjectCols as $sc) {
            $n = isset($r[$sc['index']]) ? parseNumericCell($r[$sc['index']]) : null;
            if ($n !== null && $n > $maxMarkObserved) {
                $maxMarkObserved = $n;
            }
        }
    }

    $hasG7Columns = false;
    foreach ($subjectCols as $sc) {
        if (preg_match('/^(engl|ss|maths|is|zl|sp1|sp2)$/i', $sc['name'])) {
            $hasG7Columns = true;
            break;
        }
    }
    if ($maxMarkObserved > 100) {
        $hasG7Columns = true;
    }

    $requestedLevel = (string) ($options['examLevel'] ?? '');
    if ($requestedLevel === 'Grade 7 Primary Leaving Examination') {
        $detectedFormat = 'ecz-g7';
    } elseif ($requestedLevel === 'Grade 12 Certificate') {
        $detectedFormat = ($maxMarkObserved <= 9 && $maxMarkObserved >= 1) ? 'ecz-g9-12' : 'generic-marks';
    } elseif ($hasG7Columns) {
        $detectedFormat = 'ecz-g7';
    } else {
        $detectedFormat = ($maxMarkObserved <= 9 && $maxMarkObserved >= 1) ? 'ecz-g9-12' : 'generic-marks';
    }

    $examLevel = $requestedLevel !== ''
        ? $requestedLevel
        : ($detectedFormat === 'ecz-g7' ? 'Grade 7 Primary Leaving Examination' : 'Grade 12 Certificate');

    $isG7Scale = $detectedFormat === 'ecz-g7';
    $isGrade1To9Scale = $detectedFormat === 'ecz-g9-12';
    $defaultSchoolCode = (string) ($options['schoolCenterCode'] ?? '');

    $candidates = [];
    foreach ($dataRows as $rowIdx => $row) {
        $subjects = [];
        $subjectValues = [];
        $explicitAbsentSubjects = [];

        foreach ($subjectCols as $sc) {
            $rawCell = $row[$sc['index']] ?? '';
            $val = parseNumericCell($rawCell);
            if ($val !== null) {
                $subjects[$sc['name']] = $val;
                $subjectValues[] = $val;
            } elseif (isExplicitAbsentCell($rawCell)) {
                $explicitAbsentSubjects[] = $sc['name'];
            }
        }

        $schoolCode = $colCode >= 0 ? trim((string) ($row[$colCode] ?? '')) : $defaultSchoolCode;
        $examNumber = $colExamNum >= 0 ? trim((string) ($row[$colExamNum] ?? '')) : 'CAND-' . ($rowIdx + 1);
        $name = $colName >= 0 ? trim((string) ($row[$colName] ?? '')) : 'Candidate ' . ($rowIdx + 1);
        if ($examNumber === '') {
            $examNumber = 'CAND-' . ($rowIdx + 1);
        }
        if ($name === '') {
            $name = 'Candidate ' . ($rowIdx + 1);
        }
        $sex = $colSex >= 0 ? normalizeSexValue((string) ($row[$colSex] ?? '')) : 'Unknown';

        $divisionCellRaw = $colDivision >= 0 ? (string) ($row[$colDivision] ?? '') : '';
        $isAbsentCandidate = count($subjectValues) === 0 || isExplicitAbsentCell($divisionCellRaw);

        $catsTotal = $colT2 >= 0 ? (parseNumericCell($row[$colT2] ?? null) ?? 0.0) : 0.0;
        if ($catsTotal == 0.0 && (isset($subjects['SP1']) || isset($subjects['SP2']))) {
            $catsTotal = ($subjects['SP1'] ?? 0.0) + ($subjects['SP2'] ?? 0.0);
        }

        $bestFourTotal = $colT1 >= 0 ? (parseNumericCell($row[$colT1] ?? null) ?? 0.0) : 0.0;
        if ($bestFourTotal == 0.0 && count($subjectValues) > 0) {
            $sortedDesc = $subjectValues;
            rsort($sortedDesc);
            $top4 = array_slice($sortedDesc, 0, min(4, count($sortedDesc)));
            $bestFourTotal = array_sum($top4);
        }

        $grandTotal = $colTotal >= 0 ? (parseNumericCell($row[$colTotal] ?? null) ?? 0.0) : 0.0;
        if ($grandTotal == 0.0 && count($subjectValues) > 0) {
            $grandTotal = array_sum($subjectValues);
        }

        $meanScore = count($subjectValues) > 0
            ? round(array_sum($subjectValues) / count($subjectValues), 2)
            : 0.0;

        $division = $colDivision >= 0 ? normalizeDivisionValue($divisionCellRaw) : null;
        if ($division === null) {
            if ($isAbsentCandidate) {
                $division = 'FAIL';
            } elseif ($isG7Scale) {
                $scaledBest4 = count($subjectValues) >= 4 ? $bestFourTotal : $meanScore * 4;
                $division = classifyG7BestFour($scaledBest4);
            } elseif ($isGrade1To9Scale) {
                if ($meanScore <= 2.5) {
                    $division = 'ONE';
                } elseif ($meanScore <= 4.5) {
                    $division = 'TWO';
                } elseif ($meanScore <= 6.5) {
                    $division = 'THREE';
                } elseif ($meanScore <= 8.2) {
                    $division = 'FOUR';
                } else {
                    $division = 'FAIL';
                }
            } else {
                $division = classifyPercentScore($meanScore);
            }
        }

        $passed = !$isAbsentCandidate && $division !== 'FAIL';
        $qualityPass = !$isAbsentCandidate && ($division === 'ONE' || $division === 'TWO');

        $candidates[] = [
            'id' => ($examNumber !== '' ? $examNumber : 'row') . '-' . $rowIdx,
            'schoolCode' => $schoolCode,
            'examNumber' => $examNumber,
            'name' => $name,
            'sex' => $sex,
            'subjects' => $subjects,
            'explicitAbsentSubjects' => $explicitAbsentSubjects,
            'absent' => $isAbsentCandidate,
            'bestFourTotal' => round($bestFourTotal, 1),
            'catsTotal' => round($catsTotal, 1),
            'grandTotal' => round($grandTotal, 1),
            'meanScore' => $meanScore,
            'division' => $division,
            'passed' => $passed,
            'qualityPass' => $qualityPass,
        ];
    }

    $resolvedSchoolCode = $defaultSchoolCode;
    if ($resolvedSchoolCode === '') {
        foreach ($candidates as $c) {
            if ($c['schoolCode'] !== '') {
                $resolvedSchoolCode = $c['schoolCode'];
                break;
            }
        }
    }
    if ($resolvedSchoolCode === '') {
        $resolvedSchoolCode = 'CENTER-001';
    }

    $resolvedSchoolName = $extractedSchoolName !== ''
        ? $extractedSchoolName
        : (!empty($options['schoolName']) ? (string) $options['schoolName'] : 'Center ' . $resolvedSchoolCode);

    return computeSummaryFromCandidates([
        'fileName' => (string) ($options['fileName'] ?? 'uploaded_results.csv'),
        'detectedFormat' => $detectedFormat,
        'examLevel' => $examLevel,
        'schoolName' => $resolvedSchoolName,
        'schoolCenterCode' => $resolvedSchoolCode,
        'subjectNames' => array_map(static fn($s) => $s['name'], $subjectCols),
        'candidates' => $candidates,
    ]);
}

function computeSummaryFromCandidates(array $input): array
{
    $candidates = $input['candidates'];
    $subjectNames = $input['subjectNames'];
    $detectedFormat = $input['detectedFormat'];

    $totalCandidates = count($candidates);
    $females = array_values(array_filter($candidates, static fn($c) => $c['sex'] === 'F'));
    $males = array_values(array_filter($candidates, static fn($c) => $c['sex'] === 'M'));

    $satCandidates = array_values(array_filter($candidates, static fn($c) => empty($c['absent'])));
    $absentCandidates = array_values(array_filter($candidates, static fn($c) => !empty($c['absent'])));
    $satFemales = array_values(array_filter($satCandidates, static fn($c) => $c['sex'] === 'F'));
    $satMales = array_values(array_filter($satCandidates, static fn($c) => $c['sex'] === 'M'));

    $entered = countBySex($candidates);
    $sat = countBySex($satCandidates);
    $absent = countBySex($absentCandidates);

    $passCount = count(array_filter($satCandidates, static fn($c) => !empty($c['passed'])));
    $qualityPassCount = count(array_filter($satCandidates, static fn($c) => !empty($c['qualityPass'])));
    $femalePassCount = count(array_filter($satFemales, static fn($c) => !empty($c['passed'])));
    $malePassCount = count(array_filter($satMales, static fn($c) => !empty($c['passed'])));

    $pct = static fn(int $num, int $den): float => $den > 0 ? round(($num / $den) * 100, 2) : 0.0;

    $scoresForRanking = array_map(static fn($c) => $c['grandTotal'], $satCandidates);
    $highestScore = count($scoresForRanking) > 0 ? max($scoresForRanking) : 0.0;
    $lowestScore = count($scoresForRanking) > 0 ? min($scoresForRanking) : 0.0;
    $meanScore = count($satCandidates) > 0
        ? round(array_sum(array_map(static fn($c) => $c['meanScore'], $satCandidates)) / count($satCandidates), 2)
        : 0.0;

    $isSubjectPassed = static function (float $val) use ($detectedFormat): bool {
        if ($detectedFormat === 'ecz-g7') {
            return $val >= 50;
        }
        if ($detectedFormat === 'ecz-g9-12') {
            return $val <= 8;
        }
        return $val >= 40;
    };

    $isSubjectQualityPass = static function (float $val) use ($detectedFormat): bool {
        if ($detectedFormat === 'ecz-g7') {
            return $val >= 105;
        }
        if ($detectedFormat === 'ecz-g9-12') {
            return $val <= 6;
        }
        return $val >= 60;
    };

    $classifySubjectGrade = static function (float $val) use ($detectedFormat): string {
        if ($detectedFormat === 'ecz-g7') {
            if ($val >= 115) return 'div1';
            if ($val >= 105) return 'div2';
            if ($val >= 99) return 'div3';
            if ($val >= 50) return 'div4';
            return 'fail';
        }
        if ($detectedFormat === 'ecz-g9-12') {
            if ($val <= 2) return 'div1';
            if ($val <= 4) return 'div2';
            if ($val <= 6) return 'div3';
            if ($val <= 8) return 'div4';
            return 'fail';
        }
        if ($val >= 75) return 'div1';
        if ($val >= 60) return 'div2';
        if ($val >= 50) return 'div3';
        if ($val >= 40) return 'div4';
        return 'fail';
    };

    $subjectStats = [];
    foreach ($subjectNames as $subject) {
        $satEntries = [];
        foreach ($satCandidates as $c) {
            if (isset($c['subjects'][$subject]) && is_numeric($c['subjects'][$subject])) {
                $satEntries[] = ['sex' => $c['sex'], 'score' => (float) $c['subjects'][$subject]];
            }
        }
        $satCount = countBySex($satEntries);

        $absentRows = [];
        foreach ($candidates as $c) {
            $hasScore = isset($c['subjects'][$subject]) && is_numeric($c['subjects'][$subject]);
            if ($hasScore && empty($c['absent'])) {
                continue;
            }
            if ($detectedFormat === 'ecz-g7') {
                $absentRows[] = $c;
            } elseif (!empty($c['absent']) || in_array($subject, $c['explicitAbsentSubjects'] ?? [], true)) {
                $absentRows[] = $c;
            }
        }
        $subjectAbsentCount = countBySex($absentRows);
        $subjectEnteredCount = sumGenderCounts($satCount, $subjectAbsentCount);

        $fEntries = array_values(array_filter($satEntries, static fn($e) => $e['sex'] === 'F'));
        $mEntries = array_values(array_filter($satEntries, static fn($e) => $e['sex'] === 'M'));

        $divisions = [
            'div1' => emptyGenderCount(),
            'div2' => emptyGenderCount(),
            'div3' => emptyGenderCount(),
            'div4' => emptyGenderCount(),
            'fail' => emptyGenderCount(),
        ];

        foreach ($satEntries as $e) {
            $band = $classifySubjectGrade($e['score']);
            $divisions[$band]['t']++;
            if ($e['sex'] === 'M') {
                $divisions[$band]['m']++;
            } elseif ($e['sex'] === 'F') {
                $divisions[$band]['f']++;
            }
        }

        $pass1to3Counts = sumGenderCounts($divisions['div1'], $divisions['div2'], $divisions['div3']);
        $pass1to3 = calcGenderRate($pass1to3Counts, $satCount);

        $avg = static fn(array $arr): float => count($arr) > 0
            ? round(array_sum(array_map(static fn($e) => $e['score'], $arr)) / count($arr), 2)
            : 0.0;

        $subjectStats[] = [
            'subject' => $subject,
            'totalCandidates' => count($satEntries),
            'femaleCount' => count($fEntries),
            'maleCount' => count($mEntries),
            'entered' => $subjectEnteredCount,
            'sat' => $satCount,
            'absent' => $subjectAbsentCount,
            'femalePassRate' => $pct(count(array_filter($fEntries, static fn($e) => $isSubjectPassed($e['score']))), count($fEntries)),
            'malePassRate' => $pct(count(array_filter($mEntries, static fn($e) => $isSubjectPassed($e['score']))), count($mEntries)),
            'overallPassRate' => $pct(count(array_filter($satEntries, static fn($e) => $isSubjectPassed($e['score']))), count($satEntries)),
            'femaleQualityPassRate' => $pct(count(array_filter($fEntries, static fn($e) => $isSubjectQualityPass($e['score']))), count($fEntries)),
            'maleQualityPassRate' => $pct(count(array_filter($mEntries, static fn($e) => $isSubjectQualityPass($e['score']))), count($mEntries)),
            'overallQualityPassRate' => $pct(count(array_filter($satEntries, static fn($e) => $isSubjectQualityPass($e['score']))), count($satEntries)),
            'meanScore' => $avg($satEntries),
            'femaleMean' => $avg($fEntries),
            'maleMean' => $avg($mEntries),
            'gradeDistribution' => [
                'div1' => $divisions['div1']['t'],
                'div2' => $divisions['div2']['t'],
                'div3' => $divisions['div3']['t'],
                'div4' => $divisions['div4']['t'],
                'fail' => $divisions['fail']['t'],
            ],
            'divisions' => $divisions,
            'pass1to3' => $pass1to3,
        ];
    }

    $divisionDefs = [
        ['division' => 'ONE', 'label' => 'Division 1 (Distinction)'],
        ['division' => 'TWO', 'label' => 'Division 2 (Merit)'],
        ['division' => 'THREE', 'label' => 'Division 3 (Credit)'],
        ['division' => 'FOUR', 'label' => 'Division 4 (Pass)'],
        ['division' => 'FAIL', 'label' => 'Fail / Unclassified'],
    ];

    $divisionsSummary = [];
    foreach ($divisionDefs as $def) {
        $matching = array_values(array_filter($satCandidates, static fn($c) => $c['division'] === $def['division']));
        $divisionsSummary[] = [
            'division' => $def['division'],
            'label' => $def['label'],
            'females' => count(array_filter($matching, static fn($c) => $c['sex'] === 'F')),
            'males' => count(array_filter($matching, static fn($c) => $c['sex'] === 'M')),
            'total' => count($matching),
            'percentage' => $pct(count($matching), count($satCandidates)),
        ];
    }

    $div1Total = countBySex(array_filter($satCandidates, static fn($c) => $c['division'] === 'ONE'));
    $div2Total = countBySex(array_filter($satCandidates, static fn($c) => $c['division'] === 'TWO'));
    $div3Total = countBySex(array_filter($satCandidates, static fn($c) => $c['division'] === 'THREE'));
    $pass1to3 = calcGenderRate(sumGenderCounts($div1Total, $div2Total, $div3Total), $sat);

    $schoolMap = [];
    foreach ($candidates as $c) {
        $code = $c['schoolCode'] !== '' ? $c['schoolCode'] : ($input['schoolCenterCode'] ?: 'CENTER');
        $schoolMap[$code][] = $c;
    }

    $singleSchool = count($schoolMap) <= 1;
    $schoolBreakdown = [];
    foreach ($schoolMap as $code => $list) {
        $sEntered = countBySex($list);
        $sSatList = array_values(array_filter($list, static fn($c) => empty($c['absent'])));
        $sAbsentList = array_values(array_filter($list, static fn($c) => !empty($c['absent'])));
        $sSat = countBySex($sSatList);
        $sAbsent = countBySex($sAbsentList);
        $sDiv1 = countBySex(array_filter($sSatList, static fn($c) => $c['division'] === 'ONE'));
        $sDiv2 = countBySex(array_filter($sSatList, static fn($c) => $c['division'] === 'TWO'));
        $sDiv3 = countBySex(array_filter($sSatList, static fn($c) => $c['division'] === 'THREE'));
        $sDiv4 = countBySex(array_filter($sSatList, static fn($c) => $c['division'] === 'FOUR'));
        $sFail = countBySex(array_filter($sSatList, static fn($c) => $c['division'] === 'FAIL'));
        $sPass1to3 = calcGenderRate(sumGenderCounts($sDiv1, $sDiv2, $sDiv3), $sSat);
        $sPassCount = count(array_filter($sSatList, static fn($c) => !empty($c['passed'])));
        $sQualityCount = count(array_filter($sSatList, static fn($c) => !empty($c['qualityPass'])));
        $sMean = count($sSatList) > 0
            ? round(array_sum(array_map(static fn($c) => $c['meanScore'], $sSatList)) / count($sSatList), 2)
            : 0.0;
        $sName = ($singleSchool || (string) $code === (string) $input['schoolCenterCode'])
            ? $input['schoolName']
            : 'Center ' . $code;

        $schoolBreakdown[] = [
            'schoolCode' => (string) $code,
            'schoolName' => $sName,
            'entered' => $sEntered,
            'sat' => $sSat,
            'absent' => $sAbsent,
            'div1' => $sDiv1,
            'div2' => $sDiv2,
            'div3' => $sDiv3,
            'div4' => $sDiv4,
            'fail' => $sFail,
            'pass1to3' => $sPass1to3,
            'passRateOverall' => $pct($sPassCount, count($sSatList)),
            'qualityPassRate' => $pct($sQualityCount, count($sSatList)),
            'meanScore' => $sMean,
        ];
    }

    $sortedByScore = $satCandidates;
    usort($sortedByScore, static function (array $a, array $b) use ($detectedFormat): int {
        if ($detectedFormat === 'ecz-g9-12') {
            return $a['meanScore'] <=> $b['meanScore'];
        }
        return $b['grandTotal'] <=> $a['grandTotal'];
    });

    $topPerformers = array_slice($sortedByScore, 0, 10);
    $atRiskCandidates = array_slice(
        array_values(array_filter(array_reverse($sortedByScore), static fn($c) => $c['division'] === 'FAIL' || $c['division'] === 'FOUR')),
        0,
        10
    );

    return [
        'fileName' => $input['fileName'],
        'detectedFormat' => $detectedFormat,
        'examLevel' => $input['examLevel'],
        'schoolName' => $input['schoolName'],
        'schoolCenterCode' => $input['schoolCenterCode'],
        'totalCandidates' => $totalCandidates,
        'femaleCount' => count($females),
        'maleCount' => count($males),
        'entered' => $entered,
        'sat' => $sat,
        'absent' => $absent,
        'passCount' => $passCount,
        'passRate' => $pct($passCount, count($satCandidates)),
        'femalePassRate' => $pct($femalePassCount, count($satFemales)),
        'malePassRate' => $pct($malePassCount, count($satMales)),
        'qualityPassCount' => $qualityPassCount,
        'qualityPassRate' => $pct($qualityPassCount, count($satCandidates)),
        'pass1to3' => $pass1to3,
        'meanScore' => $meanScore,
        'highestScore' => $highestScore,
        'lowestScore' => $lowestScore,
        'subjectNames' => $subjectNames,
        'subjectStats' => $subjectStats,
        'divisions' => $divisionsSummary,
        'schoolBreakdown' => $schoolBreakdown,
        'candidates' => $candidates,
        'topPerformers' => $topPerformers,
        'atRiskCandidates' => $atRiskCandidates,
    ];
}

function computeCsvWarnings(array $analysis): array
{
    $warnings = [];
    $unknownSex = count(array_filter($analysis['candidates'], static fn($c) => $c['sex'] === 'Unknown'));
    if ($unknownSex > 0) {
        $warnings[] = "{$unknownSex} candidate row(s) are missing a valid Sex value (use F or M).";
    }
    $placeholders = count(array_filter($analysis['candidates'], static fn($c) => (bool) preg_match('/replace with learner name/i', $c['name'])));
    if ($placeholders > 0) {
        $warnings[] = "{$placeholders} placeholder row(s) detected. Remove sample placeholder rows before submitting.";
    }
    if ($analysis['detectedFormat'] === 'ecz-g7') {
        $overMax = 0;
        foreach ($analysis['candidates'] as $c) {
            foreach ($c['subjects'] as $val) {
                if ($val > 150 || $val < 0) {
                    $overMax++;
                }
            }
        }
        if ($overMax > 0) {
            $warnings[] = "Found {$overMax} Grade 7 subject mark(s) outside 0-150.";
        }
    }
    return $warnings;
}
