<?php
declare(strict_types=1);

require_once __DIR__ . '/env.php';

function getDb(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = envValue('DB_HOST', '127.0.0.1');
    $port = envValue('DB_PORT', '3306');
    $dbName = envValue('DB_NAME', 'edulincore_analyser');
    $user = envValue('DB_USER', 'root');
    $pass = envValue('DB_PASS', '');

    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $dbName);
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    return $pdo;
}

function generateUuid(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
}

function getBranding(): array
{
    $defaults = [
        'organization_name' => 'Edulincore Result Analyser',
        'sub_header' => 'Ministry of Education · Academic Performance & Guidance Analytics',
        'primary_color' => '#143284',
        'accent_color' => '#15803D',
        'footer_text' => 'Generated via Edulincore Result Analyser (analyser.edulincore.site)',
        'logo_data_url' => '',
    ];

    try {
        $pdo = getDb();
        $stmt = $pdo->query('SELECT * FROM branding_settings WHERE id = 1 LIMIT 1');
        $row = $stmt->fetch();
        return $row ?: $defaults;
    } catch (Throwable $e) {
        return $defaults;
    }
}
