<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/auth.php';
require_once dirname(__DIR__) . '/includes/zambia_geo.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    redirectTo('index.php');
}

verifyCsrfOrAbort();
$action = cleanStr($_POST['action'] ?? '', 40);
$pdo = getDb();

if ($action === 'admin_bootstrap') {
    $envPass = trim(envValue('ADMIN_PASSWORD', envValue('ADMIN_PASSCODE', '')));
    $envSecret = trim(envValue('ADMIN_SECRET_CODE', ''));
    if ($envPass !== '' && $envSecret !== '') {
        setFlash('error', 'System Admin credentials are managed via server environment secrets.');
        redirectTo('index.php?portal=admin');
    }
    if (getActiveAdminRow()) {
        setFlash('error', 'System Admin account has already been claimed. Please sign in.');
        redirectTo('index.php?portal=admin');
    }

    $username = cleanStr($_POST['username'] ?? 'sysadmin', 48);
    $fullName = cleanStr($_POST['full_name'] ?? 'System Administrator', 100);
    $email = strtolower(cleanStr($_POST['email'] ?? '', 120));
    $secretCode = trim((string) ($_POST['secret_code'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');

    if ($email !== authorizedAdminEmail()) {
        setFlash('error', 'System Admin access is restricted to the authorized administrator email.');
        redirectTo('index.php?portal=admin');
    }
    if (!isValidUsername($username)) {
        setFlash('error', 'Username must be 3-48 characters (letters, numbers, . _ -).');
        redirectTo('index.php?portal=admin');
    }
    if (($envSecret !== '' && !matchesEnvSecret($secretCode, $envSecret)) || ($envSecret === '' && strlen($secretCode) < 6)) {
        setFlash('error', 'Invalid System Admin Secret Code (6+ characters required).');
        redirectTo('index.php?portal=admin');
    }
    if (($envPass !== '' && !matchesEnvSecret($password, $envPass)) || ($envPass === '' && strlen($password) < 6)) {
        setFlash('error', 'Invalid System Admin password (6+ characters required).');
        redirectTo('index.php?portal=admin');
    }

    $check = $pdo->prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1');
    $check->execute([$username]);
    if ($check->fetch()) {
        setFlash('error', 'That username is already taken.');
        redirectTo('index.php?portal=admin');
    }

    $id = generateUuid();
    $stmt = $pdo->prepare(
        'INSERT INTO users (id, role, username, full_name, email, phone_number, province, district, school_name, school_center_code, password_hash, secret_code_hash, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $id,
        'admin',
        $username,
        $fullName,
        $email,
        '',
        '',
        '',
        'Edulincore Central Control',
        'SYS-001',
        password_hash($password, PASSWORD_DEFAULT),
        password_hash($secretCode, PASSWORD_DEFAULT),
        'active',
        'bootstrap',
    ]);

    loginUserSession($id);
    redirectTo('portals/admin.php');
}

if ($action === 'admin_secret_setup') {
    $adminRow = getActiveAdminRow();
    if (!$adminRow) {
        setFlash('error', 'System Admin has not been initialized yet.');
        redirectTo('index.php?portal=admin');
    }
    if (!empty($adminRow['secret_code_hash'])) {
        setFlash('error', 'Secret Code is already configured. Please sign in.');
        redirectTo('index.php?portal=admin');
    }

    $email = strtolower(cleanStr($_POST['email'] ?? '', 120));
    $secretCode = trim((string) ($_POST['secret_code'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');
    if ($email !== authorizedAdminEmail()) {
        setFlash('error', 'Unauthorized System Admin email.');
        redirectTo('index.php?portal=admin');
    }
    if (!password_verify($password, (string) $adminRow['password_hash'])) {
        setFlash('error', 'Current System Admin password is incorrect.');
        redirectTo('index.php?portal=admin');
    }
    if (strlen($secretCode) < 6) {
        setFlash('error', 'Secret Code must be at least 6 characters.');
        redirectTo('index.php?portal=admin');
    }

    $upd = $pdo->prepare('UPDATE users SET email = ?, secret_code_hash = ? WHERE id = ?');
    $upd->execute([authorizedAdminEmail(), password_hash($secretCode, PASSWORD_DEFAULT), $adminRow['id']]);
    loginUserSession((string) $adminRow['id']);
    redirectTo('portals/admin.php');
}

if ($action === 'change_password') {
    $user = requireAuth('admin');
    $newPassword = (string) ($_POST['new_password'] ?? '');
    $confirmPassword = (string) ($_POST['confirm_password'] ?? '');

    if (strlen($newPassword) < 12) {
        setFlash('error', 'Choose a new password with at least 12 characters.');
        redirectTo('portals/admin.php?change_password=1');
    }
    if (!hash_equals($newPassword, $confirmPassword)) {
        setFlash('error', 'The new password and confirmation do not match.');
        redirectTo('portals/admin.php?change_password=1');
    }
    if (password_verify($newPassword, (string) $user['password_hash'])) {
        setFlash('error', 'Choose a password different from your temporary password.');
        redirectTo('portals/admin.php?change_password=1');
    }

    $upd = $pdo->prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ? AND role = ?');
    $upd->execute([password_hash($newPassword, PASSWORD_DEFAULT), $user['id'], 'admin']);
    if ($upd->rowCount() !== 1) {
        setFlash('error', 'Unable to update the System Admin password. Please try again.');
        redirectTo('portals/admin.php?change_password=1');
    }

    setFlash('success', 'Your System Admin password has been changed.');
    redirectTo('portals/admin.php');
}

if ($action === 'login') {
    $identifier = cleanStr($_POST['identifier'] ?? '', 120);
    $password = (string) ($_POST['password'] ?? '');
    $secretCode = trim((string) ($_POST['secret_code'] ?? ''));
    $roleHint = cleanStr($_POST['role'] ?? 'teacher', 20);
    $fallbackUrl = 'index.php?portal=' . urlencode($roleHint);

    if ($identifier === '' || $password === '') {
        setFlash('error', 'Email/username and password are required.');
        redirectTo($fallbackUrl);
    }

    $adminEmail = authorizedAdminEmail();
    $envPass = trim(envValue('ADMIN_PASSWORD', envValue('ADMIN_PASSCODE', '')));
    $envSecret = trim(envValue('ADMIN_SECRET_CODE', ''));
    $isAdminAttempt = $roleHint === 'admin' || strtolower($identifier) === $adminEmail;

    if ($isAdminAttempt) {
        if (strtolower($identifier) !== $adminEmail) {
            setFlash('error', 'System Admin login requires the authorized administrator email.');
            redirectTo('index.php?portal=admin');
        }
        if ($secretCode === '') {
            setFlash('error', 'System Admin Secret Code is required.');
            redirectTo('index.php?portal=admin');
        }

        $adminRow = getActiveAdminRow();
        if (!$adminRow && $envPass !== '' && $envSecret !== '') {
            if (!matchesEnvSecret($secretCode, $envSecret) || !matchesEnvSecret($password, $envPass)) {
                setFlash('error', 'Invalid System Admin Secret Code or password.');
                redirectTo('index.php?portal=admin');
            }
            $id = generateUuid();
            $stmt = $pdo->prepare(
                'INSERT INTO users (id, role, username, full_name, email, phone_number, province, district, school_name, school_center_code, password_hash, secret_code_hash, must_change_password, status, created_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([
                $id,
                'admin',
                'sysadmin',
                'System Administrator',
                $adminEmail,
                '',
                '',
                '',
                'Edulincore Central Control',
                'SYS-001',
                password_hash($envPass, PASSWORD_DEFAULT),
                password_hash($envSecret, PASSWORD_DEFAULT),
                1,
                'active',
                'env',
            ]);
            loginUserSession($id);
            redirectTo('portals/admin.php');
        }

        if (!$adminRow) {
            setFlash('error', 'System Admin has not been initialized yet.');
            redirectTo('index.php?portal=admin');
        }

        $passOk = password_verify($password, (string) $adminRow['password_hash']);
        if (!$passOk) {
            setFlash('error', 'Invalid System Admin password.');
            redirectTo('index.php?portal=admin');
        }

        $secretOk = !empty($adminRow['secret_code_hash'])
            && password_verify($secretCode, (string) $adminRow['secret_code_hash']);
        if (!$secretOk) {
            setFlash('error', 'Invalid System Admin Secret Code.');
            redirectTo('index.php?portal=admin');
        }

        loginUserSession((string) $adminRow['id']);
        redirectTo('portals/admin.php');
    }

    $stmt = $pdo->prepare(
        "SELECT * FROM users WHERE LOWER(username) = LOWER(?) OR (email != '' AND LOWER(email) = LOWER(?)) LIMIT 1"
    );
    $stmt->execute([$identifier, $identifier]);
    $row = $stmt->fetch();

    if (!$row || !password_verify($password, (string) $row['password_hash'])) {
        setFlash('error', 'Invalid username/email or password.');
        redirectTo($fallbackUrl);
    }
    if ($row['role'] === 'admin') {
        setFlash('error', 'System Admin must sign in through the System Admin portal with Secret Code.');
        redirectTo('index.php?portal=admin');
    }
    if ($row['status'] === 'disabled') {
        setFlash('error', 'This account has been disabled by the System Administrator.');
        redirectTo($fallbackUrl);
    }
    if ($row['status'] === 'pending') {
        setFlash('error', 'Your account is pending activation. Use the Activate Account tab.');
        redirectTo($fallbackUrl);
    }
    if (in_array($roleHint, ['admin', 'peo', 'debs', 'teacher'], true) && $row['role'] !== $roleHint) {
        setFlash('error', sprintf('Account "%s" is registered as %s.', $row['username'], strtoupper($row['role'])));
        redirectTo($fallbackUrl);
    }

    loginUserSession((string) $row['id']);
    redirectTo(portalPathForRole((string) $row['role']));
}

if ($action === 'register_teacher') {
    $schoolName = cleanStr($_POST['school_name'] ?? '', 140);
    $schoolCenterCode = cleanStr($_POST['school_center_code'] ?? '', 40);
    $province = cleanStr($_POST['province'] ?? '', 60);
    $district = cleanStr($_POST['district'] ?? '', 60);
    $username = cleanStr($_POST['username'] ?? '', 48);
    $phoneNumber = cleanStr($_POST['phone_number'] ?? '', 32);
    $fullName = cleanStr($_POST['full_name'] ?? $username, 100);
    $password = (string) ($_POST['password'] ?? '');

    if ($schoolName === '' || $schoolCenterCode === '' || $province === '' || $district === '' || $username === '' || $phoneNumber === '' || $password === '') {
        setFlash('error', 'All Guidance Teacher registration fields are required.');
        redirectTo('index.php?portal=teacher&tab=register');
    }
    if (!isValidUsername($username)) {
        setFlash('error', 'Username must be 3-48 characters (letters, numbers, . _ -).');
        redirectTo('index.php?portal=teacher&tab=register');
    }
    if (strlen($password) < 6) {
        setFlash('error', 'Password must be at least 6 characters.');
        redirectTo('index.php?portal=teacher&tab=register');
    }

    $check = $pdo->prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1');
    $check->execute([$username]);
    if ($check->fetch()) {
        setFlash('error', 'That username is already registered.');
        redirectTo('index.php?portal=teacher&tab=register');
    }

    $id = generateUuid();
    $stmt = $pdo->prepare(
        'INSERT INTO users (id, role, username, full_name, email, phone_number, province, district, school_name, school_center_code, password_hash, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $id,
        'teacher',
        $username,
        $fullName !== '' ? $fullName : $username,
        '',
        $phoneNumber,
        $province,
        $district,
        $schoolName,
        $schoolCenterCode,
        password_hash($password, PASSWORD_DEFAULT),
        'active',
        'self-register',
    ]);

    loginUserSession($id);
    setFlash('success', 'Guidance Teacher account created.');
    redirectTo('portals/teacher.php');
}

if ($action === 'activate_official') {
    $role = cleanStr($_POST['role'] ?? '', 20);
    $email = cleanStr($_POST['email'] ?? '', 120);
    $username = cleanStr($_POST['username'] ?? '', 48);
    $province = cleanStr($_POST['province'] ?? '', 60);
    $district = cleanStr($_POST['district'] ?? '', 60);
    $password = (string) ($_POST['password'] ?? '');
    $fallbackUrl = 'index.php?portal=' . urlencode($role) . '&tab=activate';

    if (!in_array($role, ['debs', 'peo'], true)) {
        setFlash('error', 'Role must be DEBS or PEO.');
        redirectTo('index.php');
    }
    if ($email === '' || $username === '' || $province === '' || ($role === 'debs' && $district === '') || strlen($password) < 6) {
        setFlash('error', 'Complete all required official details and a 6+ character password.');
        redirectTo($fallbackUrl);
    }
    if (!isValidUsername($username)) {
        setFlash('error', 'Username must be 3-48 characters (letters, numbers, . _ -).');
        redirectTo($fallbackUrl);
    }

    if ($role === 'debs') {
        $stmt = $pdo->prepare(
            'SELECT * FROM users WHERE role = ? AND LOWER(email) = LOWER(?) AND LOWER(province) = LOWER(?) AND LOWER(district) = LOWER(?) LIMIT 1'
        );
        $stmt->execute([$role, $email, $province, $district]);
    } else {
        $stmt = $pdo->prepare(
            'SELECT * FROM users WHERE role = ? AND LOWER(email) = LOWER(?) AND LOWER(province) = LOWER(?) LIMIT 1'
        );
        $stmt->execute([$role, $email, $province]);
    }
    $match = $stmt->fetch();

    if (!$match) {
        setFlash('error', 'No matching System Admin pre-authorization found. Contact your System Administrator.');
        redirectTo($fallbackUrl);
    }
    if ($match['status'] === 'disabled') {
        setFlash('error', 'This official account is disabled.');
        redirectTo($fallbackUrl);
    }
    if ($match['status'] === 'active') {
        setFlash('error', 'This official account is already active. Please sign in.');
        redirectTo('index.php?portal=' . urlencode($role));
    }

    $conflict = $pdo->prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ? LIMIT 1');
    $conflict->execute([$username, $match['id']]);
    if ($conflict->fetch()) {
        setFlash('error', 'Chosen username is already in use.');
        redirectTo($fallbackUrl);
    }

    $upd = $pdo->prepare("UPDATE users SET username = ?, password_hash = ?, status = 'active' WHERE id = ?");
    $upd->execute([$username, password_hash($password, PASSWORD_DEFAULT), $match['id']]);

    loginUserSession((string) $match['id']);
    setFlash('success', 'Official account activated.');
    redirectTo(portalPathForRole($role));
}

redirectTo('index.php');
