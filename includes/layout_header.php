<?php
declare(strict_types=1);

$branding = $branding ?? getBranding();
$currentUser = $currentUser ?? currentUser();
$flash = pullFlash();
$pageTitle = $pageTitle ?? ($branding['organization_name'] ?? 'Edulincore Result Analyser');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title><?= esc($pageTitle) ?></title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="<?= esc(appUrl('assets/styles.css')) ?>" />
</head>
<body class="min-h-screen flex flex-col bg-slate-50 text-slate-900">
  <header class="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 no-print">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 min-h-16 flex flex-wrap items-center justify-between gap-x-6">
      <a href="<?= esc(appUrl('index.php')) ?>" class="flex items-center gap-2.5 shrink-0">
        <?php if (!empty($branding['logo_data_url'])): ?>
          <img src="<?= esc($branding['logo_data_url']) ?>" alt="Logo" class="w-8 h-8 rounded-lg object-cover border border-slate-200" />
        <?php else: ?>
          <svg width="32" height="32" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M19.2 3.1C20.9 2.1 23.1 2.1 24.8 3.1L37.4 10.4C39.1 11.4 40.2 13.2 40.2 15.2V28.8C40.2 30.8 39.1 32.6 37.4 33.6L24.8 40.9C23.1 41.9 20.9 41.9 19.2 40.9L6.6 33.6C4.9 32.6 3.8 30.8 3.8 28.8V15.2C3.8 13.2 4.9 11.4 6.6 10.4L19.2 3.1Z" fill="#143284"/>
            <path d="M14.5 14H29.5M14.5 22H26.5M14.5 30H29.5M14.5 14V30" stroke="#FFFFFF" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        <?php endif; ?>
        <span class="text-base sm:text-lg font-bold tracking-tight text-[#143284]">Edulincore</span>
      </a>

      <button type="button" class="inline-flex lg:hidden items-center justify-center rounded-lg p-2 text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388A]" aria-label="Open navigation" aria-expanded="false" aria-controls="primary-navigation" data-menu-toggle>
        <svg data-menu-open class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        <svg data-menu-close class="w-5 h-5 hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>

      <nav id="primary-navigation" aria-label="Primary navigation" class="hidden order-last w-full flex-col gap-1 pb-3 text-sm font-medium lg:order-none lg:flex lg:w-auto lg:flex-1 lg:flex-row lg:items-center lg:justify-center lg:gap-6 lg:pb-0">
        <a href="<?= esc(appUrl('index.php')) ?>" class="rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-50 hover:text-[#143284] lg:px-0 lg:py-0 lg:hover:bg-transparent">Home</a>
        <a href="<?= esc(appUrl('portals/teacher.php')) ?>" class="rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-50 hover:text-[#143284] lg:px-0 lg:py-0 lg:hover:bg-transparent">Guidance Portal</a>
        <a href="<?= esc(appUrl('portals/debs.php')) ?>" class="rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-50 hover:text-[#143284] lg:px-0 lg:py-0 lg:hover:bg-transparent">DEBS Portal</a>
        <a href="<?= esc(appUrl('portals/peo.php')) ?>" class="rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-50 hover:text-[#143284] lg:px-0 lg:py-0 lg:hover:bg-transparent">PEO Portal</a>
        <a href="<?= esc(appUrl('portals/admin.php')) ?>" class="rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-50 hover:text-[#143284] lg:px-0 lg:py-0 lg:hover:bg-transparent">Admin Portal</a>
      </nav>

      <div class="flex items-center gap-3 shrink-0">
        <?php if ($currentUser): ?>
          <a href="<?= esc(appUrl(portalPathForRole($currentUser['role']))) ?>" class="hidden sm:inline-flex items-center gap-2 text-xs font-semibold text-slate-800 hover:text-[#143284]">
            <span class="px-2 py-1 rounded bg-slate-100 uppercase font-mono"><?= esc($currentUser['role']) ?></span>
            <span><?= esc($currentUser['username']) ?></span>
          </a>
          <a href="<?= esc(appUrl('logout.php')) ?>" class="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg">
            Sign Out
          </a>
        <?php else: ?>
          <a href="<?= esc(appUrl('index.php?portal=teacher')) ?>" class="px-4 py-2 text-xs font-semibold text-white bg-[#16388A] hover:bg-[#0F2766] rounded-lg">
            Portal Login
          </a>
        <?php endif; ?>
      </div>
    </div>
  </header>

  <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7 space-y-6">
    <?php if ($flash): ?>
      <div class="p-3.5 rounded-xl border text-xs font-medium no-print <?= $flash['type'] === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-800' ?>">
        <?= esc($flash['message']) ?>
      </div>
    <?php endif; ?>
