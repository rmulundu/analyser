<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/config/database.php';

function startSecureSession(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $isHttps =
        (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
        (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

    session_name('edulincore_sid');
    session_set_cookie_params([
        'lifetime' => 60 * 60 * 24 * 7,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => $isHttps ? 'None' : 'Lax',
    ]);
    session_start();
}

function esc(?string $val): string
{
    return htmlspecialchars((string) $val, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function csrfToken(): string
{
    startSecureSession();
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return (string) $_SESSION['csrf_token'];
}

function csrfField(): string
{
    return '<input type="hidden" name="csrf_token" value="' . esc(csrfToken()) . '">';
}

function verifyCsrfOrAbort(): void
{
    startSecureSession();
    $submitted = (string) ($_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    $expected = (string) ($_SESSION['csrf_token'] ?? '');
    if ($submitted === '' || $expected === '' || !hash_equals($expected, $submitted)) {
        http_response_code(403);
        setFlash('error', 'Security session expired. Please refresh and try again.');
        redirectBack();
    }
}

function setFlash(string $type, string $message): void
{
    startSecureSession();
    $_SESSION['flash'] = [
        'type' => $type,
        'message' => $message,
    ];
}

function pullFlash(): ?array
{
    startSecureSession();
    if (empty($_SESSION['flash'])) {
        return null;
    }
    $flash = $_SESSION['flash'];
    unset($_SESSION['flash']);
    return $flash;
}

function redirectTo(string $path): never
{
    header('Location: ' . appUrl($path));
    exit;
}

function redirectBack(string $fallback = 'index.php'): never
{
    $ref = (string) ($_POST['redirect_to'] ?? '');
    if ($ref !== '' && !str_contains($ref, '://') && !str_starts_with($ref, '//')) {
        header('Location: ' . appUrl($ref));
        exit;
    }
    redirectTo($fallback);
}

function cleanStr(mixed $val, int $maxLen = 160): string
{
    if (!is_string($val)) {
        return '';
    }
    $trimmed = trim($val);
    return function_exists('mb_substr') ? mb_substr($trimmed, 0, $maxLen) : substr($trimmed, 0, $maxLen);
}

function isValidUsername(string $username): bool
{
    return (bool) preg_match('/^[a-zA-Z0-9._-]{3,48}$/', $username);
}

function authorizedAdminEmail(): string
{
    return strtolower(trim(envValue('ADMIN_EMAIL', 'mulunduminarm@gmail.com')));
}

function matchesEnvSecret(string $input, string $envSecret): bool
{
    if ($input === '' || $envSecret === '') {
        return false;
    }
    return hash_equals($envSecret, $input);
}

function getActiveAdminRow(): ?array
{
    $pdo = getDb();
    $stmt = $pdo->query("SELECT * FROM users WHERE role = 'admin' AND status = 'active' LIMIT 1");
    $row = $stmt->fetch();
    return $row ?: null;
}

function getAuthStatus(): array
{
    $envPass = trim(envValue('ADMIN_PASSWORD', envValue('ADMIN_PASSCODE', '')));
    $envSecret = trim(envValue('ADMIN_SECRET_CODE', ''));
    $adminRow = getActiveAdminRow();

    return [
        'adminClaimed' => (bool) $adminRow || ($envPass !== '' && $envSecret !== ''),
        'hasEnvPassword' => $envPass !== '',
        'hasEnvSecretCode' => $envSecret !== '',
        'adminNeedsSecretSetup' => (bool) ($adminRow && empty($adminRow['secret_code_hash']) && $envSecret === ''),
    ];
}

function currentUser(): ?array
{
    startSecureSession();
    $userId = (string) ($_SESSION['user_id'] ?? '');
    if ($userId === '') {
        return null;
    }

    static $cachedUser = false;
    if ($cachedUser !== false) {
        return $cachedUser;
    }

    try {
        $pdo = getDb();
        $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ? AND status = ? LIMIT 1');
        $stmt->execute([$userId, 'active']);
        $user = $stmt->fetch();
        if (!$user) {
            unset($_SESSION['user_id']);
            $cachedUser = null;
            return null;
        }
        $cachedUser = $user;
        return $user;
    } catch (Throwable $e) {
        return null;
    }
}

function loginUserSession(string $userId): void
{
    startSecureSession();
    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
}

function portalPathForRole(string $role): string
{
    return match ($role) {
        'admin' => 'portals/admin.php',
        'peo' => 'portals/peo.php',
        'debs' => 'portals/debs.php',
        default => 'portals/teacher.php',
    };
}

function requireAuth(?string $requiredRole = null): array
{
    $user = currentUser();
    if (!$user) {
        setFlash('error', 'Please sign in to access this portal.');
        $portalParam = $requiredRole ? '?portal=' . urlencode($requiredRole) : '';
        redirectTo('index.php' . $portalParam);
    }
    if ($requiredRole !== null && $user['role'] !== $requiredRole) {
        setFlash('error', 'Your current account does not match the requested portal.');
        redirectTo('index.php?portal=' . urlencode($requiredRole));
    }
    if (!empty($user['must_change_password'])) {
        $scriptName = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? ''));
        $action = cleanStr($_REQUEST['action'] ?? '', 40);
        $isAdminPage = str_ends_with($scriptName, '/portals/admin.php');
        $isPasswordChange = str_ends_with($scriptName, '/api/auth.php') && $action === 'change_password';
        if (!$isAdminPage && !$isPasswordChange) {
            redirectTo('portals/admin.php?change_password=1');
        }
    }
    return $user;
}
