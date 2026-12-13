<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/auth.php';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    redirectTo('index.php');
}

verifyCsrfOrAbort();
$user = requireAuth('admin');
$pdo = getDb();
$action = cleanStr($_POST['action'] ?? '', 40);

if ($action === 'create_user') {
    $role = cleanStr($_POST['role'] ?? '', 20);
    if (!in_array($role, ['peo', 'debs', 'teacher'], true)) {
        setFlash('error', 'Role must be PEO, DEBS, or Teacher.');
        redirectTo('portals/admin.php');
    }

    $username = cleanStr($_POST['username'] ?? '', 48);
    $fullName = cleanStr($_POST['full_name'] ?? $username, 100);
    $email = cleanStr($_POST['email'] ?? '', 120);
    $phoneNumber = cleanStr($_POST['phone_number'] ?? '', 32);
    $province = cleanStr($_POST['province'] ?? '', 60);
    $district = $role === 'peo' ? '' : cleanStr($_POST['district'] ?? '', 60);
    $schoolName = $role === 'teacher' ? cleanStr($_POST['school_name'] ?? '', 140) : '';
    $schoolCenterCode = $role === 'teacher' ? cleanStr($_POST['school_center_code'] ?? '', 40) : '';
    $status = ($_POST['status'] ?? 'active') === 'pending' ? 'pending' : 'active';
    $password = (string) ($_POST['password'] ?? '');

    if (!isValidUsername($username)) {
        setFlash('error', 'Username must be 3-48 characters (letters, numbers, . _ -).');
        redirectTo('portals/admin.php');
    }
    if ($province === '' || (($role === 'debs' || $role === 'teacher') && $district === '')) {
        setFlash('error', 'Province and required district must be provided.');
        redirectTo('portals/admin.php');
    }
    if (($role === 'peo' || $role === 'debs') && $email === '') {
        setFlash('error', 'Email address is required for PEO and DEBS officials.');
        redirectTo('portals/admin.php');
    }
    if ($status === 'active' && strlen($password) < 6) {
        setFlash('error', 'Initial password must be at least 6 characters for active accounts.');
        redirectTo('portals/admin.php');
    }

    $check = $pdo->prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1');
    $check->execute([$username]);
    if ($check->fetch()) {
        setFlash('error', 'Username already exists.');
        redirectTo('portals/admin.php');
    }

    $passHash = $status === 'pending'
        ? password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT)
        : password_hash($password, PASSWORD_DEFAULT);

    $stmt = $pdo->prepare(
        'INSERT INTO users (id, role, username, full_name, email, phone_number, province, district, school_name, school_center_code, password_hash, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        generateUuid(),
        $role,
        $username,
        $fullName !== '' ? $fullName : $username,
        $email,
        $phoneNumber,
        $province,
        $district,
        $schoolName,
        $schoolCenterCode,
        $passHash,
        $status,
        $user['id'],
    ]);

    setFlash('success', sprintf('Created %s account (@%s).', strtoupper($role), $username));
    redirectTo('portals/admin.php');
}

if ($action === 'toggle_status') {
    $id = cleanStr($_POST['id'] ?? '', 64);
    $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $target = $stmt->fetch();
    if (!$target) {
        setFlash('error', 'User not found.');
        redirectTo('portals/admin.php');
    }
    if ($target['id'] === $user['id']) {
        setFlash('error', 'Cannot disable your own active System Admin account.');
        redirectTo('portals/admin.php');
    }

    $nextStatus = $target['status'] === 'active' ? 'disabled' : 'active';
    $upd = $pdo->prepare('UPDATE users SET status = ? WHERE id = ?');
    $upd->execute([$nextStatus, $id]);

    setFlash('success', "Updated {$target['username']} status to {$nextStatus}.");
    redirectTo('portals/admin.php');
}

if ($action === 'reset_password') {
    $id = cleanStr($_POST['id'] ?? '', 64);
    $newPassword = (string) ($_POST['new_password'] ?? '');
    if (strlen($newPassword) < 6) {
        setFlash('error', 'New password must be at least 6 characters.');
        redirectTo('portals/admin.php');
    }

    $upd = $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?');
    $upd->execute([password_hash($newPassword, PASSWORD_DEFAULT), $id]);
    setFlash('success', 'User password updated.');
    redirectTo('portals/admin.php');
}

if ($action === 'delete_user') {
    $id = cleanStr($_POST['id'] ?? '', 64);
    $stmt = $pdo->prepare('SELECT id, role FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $target = $stmt->fetch();
    if (!$target) {
        setFlash('error', 'User not found.');
        redirectTo('portals/admin.php');
    }
    if ($target['role'] === 'admin') {
        setFlash('error', 'System Admin accounts cannot be deleted here.');
        redirectTo('portals/admin.php');
    }

    $del = $pdo->prepare('DELETE FROM users WHERE id = ?');
    $del->execute([$id]);
    setFlash('success', 'Account deleted.');
    redirectTo('portals/admin.php');
}

if ($action === 'save_branding') {
    $orgName = cleanStr($_POST['organization_name'] ?? 'Edulincore Result Analyser', 120);
    $subHeader = cleanStr($_POST['sub_header'] ?? '', 180);
    $primaryColor = preg_match('/^#[0-9A-Fa-f]{6}$/', (string) ($_POST['primary_color'] ?? ''))
        ? (string) $_POST['primary_color']
        : '#143284';
    $accentColor = preg_match('/^#[0-9A-Fa-f]{6}$/', (string) ($_POST['accent_color'] ?? ''))
        ? (string) $_POST['accent_color']
        : '#15803D';
    $footerText = cleanStr($_POST['footer_text'] ?? '', 200);

    $upd = $pdo->prepare(
        'UPDATE branding_settings SET organization_name = ?, sub_header = ?, primary_color = ?, accent_color = ?, footer_text = ? WHERE id = 1'
    );
    $upd->execute([$orgName, $subHeader, $primaryColor, $accentColor, $footerText]);
    setFlash('success', 'Branding settings updated.');
    redirectTo('portals/admin.php');
}

redirectTo('portals/admin.php');
