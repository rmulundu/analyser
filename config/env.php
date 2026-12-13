<?php
declare(strict_types=1);

function loadEnvFile(string $envPath): array
{
    static $cache = null;
    if ($cache !== null) {
        return $cache;
    }

    $vars = [];
    if (is_file($envPath) && is_readable($envPath)) {
        $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines !== false) {
            foreach ($lines as $line) {
                $trimmed = trim($line);
                if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                    continue;
                }
                $eqPos = strpos($trimmed, '=');
                if ($eqPos === false) {
                    continue;
                }
                $key = trim(substr($trimmed, 0, $eqPos));
                $val = trim(substr($trimmed, $eqPos + 1));
                if (
                    (str_starts_with($val, '"') && str_ends_with($val, '"')) ||
                    (str_starts_with($val, "'") && str_ends_with($val, "'"))
                ) {
                    $val = substr($val, 1, -1);
                }
                $vars[$key] = $val;
            }
        }
    }

    $cache = $vars;
    return $cache;
}

function envValue(string $key, string $default = ''): string
{
    $serverVal = getenv($key);
    if ($serverVal !== false && $serverVal !== '') {
        return (string) $serverVal;
    }
    if (isset($_ENV[$key]) && $_ENV[$key] !== '') {
        return (string) $_ENV[$key];
    }
    $fileVars = loadEnvFile(dirname(__DIR__) . '/.env');
    if (isset($fileVars[$key]) && $fileVars[$key] !== '') {
        return (string) $fileVars[$key];
    }
    return $default;
}

function baseUrlPath(): string
{
    $scriptDir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/'));
    foreach (['/portals', '/api'] as $suffix) {
        if (str_ends_with($scriptDir, $suffix)) {
            $scriptDir = substr($scriptDir, 0, -strlen($suffix));
            break;
        }
    }
    $scriptDir = rtrim($scriptDir, '/');
    return $scriptDir;
}

function appUrl(string $path = ''): string
{
    $prefix = baseUrlPath();
    $clean = ltrim($path, '/');
    if ($clean === '') {
        return $prefix === '' ? '/' : $prefix . '/';
    }
    if ($clean === 'index.php' || str_starts_with($clean, 'index.php?')) {
        $root = $prefix === '' ? '/' : $prefix . '/';
        return $root . substr($clean, strlen('index.php'));
    }
    return ($prefix === '' ? '' : $prefix) . '/' . $clean;
}
