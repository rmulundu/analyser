<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/auth.php';
require_once dirname(__DIR__) . '/includes/zambia_geo.php';
require_once dirname(__DIR__) . '/includes/csv_analyzer.php';
require_once dirname(__DIR__) . '/includes/analysis_tables.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = cleanStr($_REQUEST['action'] ?? '', 40);

if ($method === 'GET' && $action === 'template') {
    $level = cleanStr($_GET['level'] ?? 'Grade 7 Primary Leaving Examination', 60);
    if ($level === 'Grade 12 Certificate') {
        http_response_code(404);
        exit;
    }
    $user = currentUser();
    $schoolName = ($user && $user['role'] === 'teacher') ? (string) $user['school_name'] : 'YOUR SCHOOL NAME';
    $centerCode = ($user && $user['role'] === 'teacher') ? (string) $user['school_center_code'] : '20411';

    header('Content-Type: text/csv; charset=utf-8');
    $safeCode = preg_replace('/[^a-zA-Z0-9_-]/', '', $centerCode) ?: 'CENTER';
    header('Content-Disposition: attachment; filename="Edulincore_Grade7_Template_' . $safeCode . '.csv"');
    echo buildG7TemplateCsv($schoolName, $centerCode);
    exit;
}

if ($method === 'GET' && $action === 'export_csv') {
    $user = requireAuth();
    $pdo = getDb();
    $examLevel = cleanStr($_GET['exam_level'] ?? 'ALL', 60);
    $provinceFilter = cleanStr($_GET['province'] ?? 'ALL', 60);
    $districtFilter = cleanStr($_GET['district'] ?? 'ALL', 60);

    $submissions = fetchScopedSubmissions($pdo, $user, $provinceFilter, $districtFilter, $examLevel);
    $schoolRows = buildSchoolWiseRowsFromSubmissions($submissions);

    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="Edulincore_' . strtoupper($user['role']) . '_School_Analysis.csv"');

    $out = fopen('php://output', 'w');
    if ($out !== false) {
        fputcsv($out, [
            'S/N', 'School Name', 'CenterCode', 'District', 'Province',
            'Entered M', 'Entered F', 'Entered T',
            'Sat M', 'Sat F', 'Sat T',
            'Absent M', 'Absent F', 'Absent T',
            'Div 1 M', 'Div 1 F', 'Div 1 T',
            'Div 2 M', 'Div 2 F', 'Div 2 T',
            'Div 3 M', 'Div 3 F', 'Div 3 T',
            'Div 4 M', 'Div 4 F', 'Div 4 T',
            'Fail M', 'Fail F', 'Fail T',
            'Pass % 1-3 M', 'Pass % 1-3 F', 'Pass % 1-3 T',
        ]);
        foreach ($schoolRows as $idx => $r) {
            fputcsv($out, [
                $idx + 1,
                $r['schoolName'],
                $r['schoolCode'],
                $r['district'],
                $r['province'],
                $r['entered']['m'], $r['entered']['f'], $r['entered']['t'],
                $r['sat']['m'], $r['sat']['f'], $r['sat']['t'],
                $r['absent']['m'], $r['absent']['f'], $r['absent']['t'],
                $r['div1']['m'], $r['div1']['f'], $r['div1']['t'],
                $r['div2']['m'], $r['div2']['f'], $r['div2']['t'],
                $r['div3']['m'], $r['div3']['f'], $r['div3']['t'],
                $r['div4']['m'], $r['div4']['f'], $r['div4']['t'],
                $r['fail']['m'], $r['fail']['f'], $r['fail']['t'],
                $r['pass1to3']['m'], $r['pass1to3']['f'], $r['pass1to3']['t'],
            ]);
        }
        fclose($out);
    }
    exit;
}

if ($method !== 'POST') {
    redirectTo('index.php');
}

verifyCsrfOrAbort();
$user = requireAuth();
$pdo = getDb();

if ($action === 'create') {
    if (!in_array($user['role'], ['teacher', 'admin'], true)) {
        setFlash('error', 'Only Guidance Teachers or System Admin can submit school results.');
        redirectBack();
    }

    $analysisJson = (string) ($_POST['analysis_payload'] ?? '');
    $analysis = json_decode($analysisJson, true);
    if (!is_array($analysis) || empty($analysis['totalCandidates'])) {
        setFlash('error', 'No valid analyzed CSV results were found to submit.');
        redirectBack(portalPathForRole($user['role']));
    }
    if (
        cleanStr($_POST['exam_level'] ?? $analysis['examLevel'] ?? '', 60) !== 'Grade 7 Primary Leaving Examination' ||
        cleanStr($analysis['examLevel'] ?? '', 60) !== 'Grade 7 Primary Leaving Examination'
    ) {
        setFlash('error', 'Grade 12 analysis is temporarily unavailable.');
        redirectBack(portalPathForRole($user['role']));
    }
    if ($user['role'] === 'teacher' && analysisHasOtherSchoolCodes($analysis, (string) $user['school_center_code'])) {
        setFlash('error', 'You can only submit results for your registered school.');
        redirectBack(portalPathForRole($user['role']));
    }

    $schoolName = $user['role'] === 'teacher'
        ? (string) $user['school_name']
        : cleanStr($_POST['school_name'] ?? $analysis['schoolName'] ?? '', 140);
    $schoolCenterCode = $user['role'] === 'teacher'
        ? (string) $user['school_center_code']
        : cleanStr($_POST['school_center_code'] ?? $analysis['schoolCenterCode'] ?? '', 40);
    $province = $user['role'] === 'teacher'
        ? (string) $user['province']
        : cleanStr($_POST['province'] ?? '', 60);
    $district = $user['role'] === 'teacher'
        ? (string) $user['district']
        : cleanStr($_POST['district'] ?? '', 60);
    $examLevel = cleanStr($_POST['exam_level'] ?? $analysis['examLevel'] ?? 'Grade 7 Primary Leaving Examination', 60);
    $academicYear = cleanStr($_POST['academic_year'] ?? '2026', 16);
    $term = cleanStr($_POST['term'] ?? 'Final Examination', 40);
    $fileName = cleanStr($analysis['fileName'] ?? 'results.csv', 160);

    if ($schoolName === '' || $schoolCenterCode === '' || $province === '' || $district === '') {
        setFlash('error', 'School name, center code, province, and district are required.');
        redirectBack(portalPathForRole($user['role']));
    }

    $submissionId = generateUuid();
    $summaryPayload = json_encode([
        'entered' => $analysis['entered'] ?? emptyGenderCount(),
        'sat' => $analysis['sat'] ?? emptyGenderCount(),
        'absent' => $analysis['absent'] ?? emptyGenderCount(),
        'pass1to3' => $analysis['pass1to3'] ?? ['m' => 0, 'f' => 0, 't' => 0],
        'subjectStats' => $analysis['subjectStats'] ?? [],
        'divisions' => $analysis['divisions'] ?? [],
        'topPerformers' => $analysis['topPerformers'] ?? [],
        'atRiskCount' => count($analysis['atRiskCandidates'] ?? []),
    ], JSON_UNESCAPED_UNICODE);

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO submissions (
                id, submitted_by_user_id, submitted_by_username, school_name, school_center_code,
                province, district, exam_level, academic_year, term, file_name,
                total_candidates, entered_m, entered_f, entered_t, sat_m, sat_f, sat_t, absent_m, absent_f, absent_t,
                female_count, male_count, pass_rate, quality_pass_rate, pass_1_3_m, pass_1_3_f, pass_1_3_t,
                mean_score, summary_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $submissionId,
            $user['id'],
            $user['username'],
            $schoolName,
            $schoolCenterCode,
            $province,
            $district,
            $examLevel,
            $academicYear,
            $term,
            $fileName,
            (int) $analysis['totalCandidates'],
            (int) ($analysis['entered']['m'] ?? 0),
            (int) ($analysis['entered']['f'] ?? 0),
            (int) ($analysis['entered']['t'] ?? 0),
            (int) ($analysis['sat']['m'] ?? 0),
            (int) ($analysis['sat']['f'] ?? 0),
            (int) ($analysis['sat']['t'] ?? 0),
            (int) ($analysis['absent']['m'] ?? 0),
            (int) ($analysis['absent']['f'] ?? 0),
            (int) ($analysis['absent']['t'] ?? 0),
            (int) ($analysis['femaleCount'] ?? 0),
            (int) ($analysis['maleCount'] ?? 0),
            (float) ($analysis['passRate'] ?? 0),
            (float) ($analysis['qualityPassRate'] ?? 0),
            (float) ($analysis['pass1to3']['m'] ?? 0),
            (float) ($analysis['pass1to3']['f'] ?? 0),
            (float) ($analysis['pass1to3']['t'] ?? 0),
            (float) ($analysis['meanScore'] ?? 0),
            $summaryPayload,
        ]);

        $subStmt = $pdo->prepare(
            'INSERT INTO submission_subjects (
                submission_id, subject_name,
                entered_m, entered_f, entered_t, sat_m, sat_f, sat_t, absent_m, absent_f, absent_t,
                div1_m, div1_f, div1_t, div2_m, div2_f, div2_t, div3_m, div3_f, div3_t,
                div4_m, div4_f, div4_t, fail_m, fail_f, fail_t,
                pass_1_3_m, pass_1_3_f, pass_1_3_t, overall_pass_rate, quality_pass_rate, mean_score
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        foreach (($analysis['subjectStats'] ?? []) as $st) {
            $divs = $st['divisions'] ?? [];
            $subStmt->execute([
                $submissionId,
                cleanStr((string) ($st['subject'] ?? ''), 80),
                (int) ($st['entered']['m'] ?? 0), (int) ($st['entered']['f'] ?? 0), (int) ($st['entered']['t'] ?? 0),
                (int) ($st['sat']['m'] ?? 0), (int) ($st['sat']['f'] ?? 0), (int) ($st['sat']['t'] ?? 0),
                (int) ($st['absent']['m'] ?? 0), (int) ($st['absent']['f'] ?? 0), (int) ($st['absent']['t'] ?? 0),
                (int) ($divs['div1']['m'] ?? 0), (int) ($divs['div1']['f'] ?? 0), (int) ($divs['div1']['t'] ?? 0),
                (int) ($divs['div2']['m'] ?? 0), (int) ($divs['div2']['f'] ?? 0), (int) ($divs['div2']['t'] ?? 0),
                (int) ($divs['div3']['m'] ?? 0), (int) ($divs['div3']['f'] ?? 0), (int) ($divs['div3']['t'] ?? 0),
                (int) ($divs['div4']['m'] ?? 0), (int) ($divs['div4']['f'] ?? 0), (int) ($divs['div4']['t'] ?? 0),
                (int) ($divs['fail']['m'] ?? 0), (int) ($divs['fail']['f'] ?? 0), (int) ($divs['fail']['t'] ?? 0),
                (float) ($st['pass1to3']['m'] ?? 0), (float) ($st['pass1to3']['f'] ?? 0), (float) ($st['pass1to3']['t'] ?? 0),
                (float) ($st['overallPassRate'] ?? 0),
                (float) ($st['overallQualityPassRate'] ?? 0),
                (float) ($st['meanScore'] ?? 0),
            ]);
        }

        $candStmt = $pdo->prepare(
            'INSERT INTO submission_candidates (
                submission_id, school_code, exam_number, candidate_name, sex, is_absent,
                best_four_total, cats_total, grand_total, mean_score, division, passed, quality_pass, subjects_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        foreach (($analysis['candidates'] ?? []) as $c) {
            $candStmt->execute([
                $submissionId,
                $user['role'] === 'teacher'
                    ? (string) $user['school_center_code']
                    : cleanStr((string) ($c['schoolCode'] ?? ''), 40),
                cleanStr((string) ($c['examNumber'] ?? ''), 60),
                cleanStr((string) ($c['name'] ?? ''), 140),
                in_array($c['sex'] ?? 'Unknown', ['F', 'M', 'Unknown'], true) ? $c['sex'] : 'Unknown',
                !empty($c['absent']) ? 1 : 0,
                (float) ($c['bestFourTotal'] ?? 0),
                (float) ($c['catsTotal'] ?? 0),
                (float) ($c['grandTotal'] ?? 0),
                (float) ($c['meanScore'] ?? 0),
                in_array($c['division'] ?? 'FAIL', ['ONE', 'TWO', 'THREE', 'FOUR', 'FAIL'], true) ? $c['division'] : 'FAIL',
                !empty($c['passed']) ? 1 : 0,
                !empty($c['qualityPass']) ? 1 : 0,
                json_encode($c['subjects'] ?? [], JSON_UNESCAPED_UNICODE),
            ]);
        }

        $pdo->commit();
        unset($_SESSION['draft_analysis']);
        setFlash('success', "Results submitted to {$district} DEBS & {$province} PEO.");
    } catch (Throwable $e) {
        $pdo->rollBack();
        setFlash('error', 'Database error saving submission.');
    }

    redirectBack(portalPathForRole($user['role']));
}

if ($action === 'delete') {
    $id = cleanStr($_POST['id'] ?? '', 64);
    $stmt = $pdo->prepare('SELECT id, submitted_by_user_id FROM submissions WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $existing = $stmt->fetch();
    if (!$existing) {
        setFlash('error', 'Submission not found.');
        redirectBack(portalPathForRole($user['role']));
    }
    if ($user['role'] !== 'admin' && $existing['submitted_by_user_id'] !== $user['id']) {
        setFlash('error', 'You do not have permission to delete this submission.');
        redirectBack(portalPathForRole($user['role']));
    }

    $del = $pdo->prepare('DELETE FROM submissions WHERE id = ?');
    $del->execute([$id]);
    setFlash('success', 'Submission deleted.');
    redirectBack(portalPathForRole($user['role']));
}

redirectBack(portalPathForRole($user['role']));
