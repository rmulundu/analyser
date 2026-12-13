<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/auth.php';
require_once dirname(__DIR__) . '/includes/zambia_geo.php';
require_once dirname(__DIR__) . '/includes/analysis_tables.php';

$user = requireAuth('admin');
$pageTitle = 'System Admin Controller Portal';

if (!empty($user['must_change_password'])) {
    require dirname(__DIR__) . '/includes/layout_header.php';
    ?>
    <div class="max-w-xl mx-auto w-full bg-white border border-amber-200 rounded-xl p-6 space-y-5">
      <div>
        <p class="text-xs font-bold uppercase tracking-wide text-amber-700">Action required</p>
        <h1 class="text-xl font-display font-bold text-slate-900 mt-1">Change your temporary password</h1>
        <p class="text-sm text-slate-600 mt-2">Set a new password before continuing to the System Admin portal.</p>
      </div>
      <form method="POST" action="<?= esc(appUrl('api/auth.php')) ?>" class="space-y-4">
        <?= csrfField() ?>
        <input type="hidden" name="action" value="change_password" />
        <div>
          <label for="new-admin-password" class="block text-xs font-medium text-slate-700 mb-1">New password (12+ characters)</label>
          <input id="new-admin-password" type="password" name="new_password" minlength="12" autocomplete="new-password" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        </div>
        <div>
          <label for="confirm-admin-password" class="block text-xs font-medium text-slate-700 mb-1">Confirm new password</label>
          <input id="confirm-admin-password" type="password" name="confirm_password" minlength="12" autocomplete="new-password" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        </div>
        <button type="submit" class="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg">
          Change Password &amp; Continue
        </button>
      </form>
    </div>
    <?php
    require dirname(__DIR__) . '/includes/layout_footer.php';
    exit;
}

$pdo = getDb();
$branding = getBranding();

$users = $pdo->query('SELECT * FROM users ORDER BY created_at DESC')->fetchAll();

$provinceFilter = cleanStr($_GET['province'] ?? 'ALL', 60);
$examLevelFilter = cleanStr($_GET['exam_level'] ?? 'ALL', 60);
$submissions = fetchScopedSubmissions($pdo, $user, $provinceFilter, 'ALL', $examLevelFilter);
$schoolRows = buildSchoolWiseRowsFromSubmissions($submissions);
$subjectRows = aggregateSubjectStatsFromSubmissions($submissions);

require dirname(__DIR__) . '/includes/layout_header.php';
?>

<div class="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
  <div>
    <p class="text-xs text-slate-500">System Controller · Signed in as <?= esc($user['username']) ?></p>
    <h1 class="text-xl font-display font-bold text-slate-900 mt-0.5">System Admin Control Center</h1>
  </div>
  <button type="button" onclick="window.print()" class="px-3.5 py-2 bg-[#143284] hover:bg-[#0F2766] text-white text-xs font-semibold rounded-lg">
    Print National Summary
  </button>
</div>

<div class="bg-white border border-slate-200 rounded-xl p-6 no-print">
  <h2 class="text-base font-display font-bold text-slate-900 mb-4">Register PEO &amp; DEBS Officials</h2>
  <form method="POST" action="<?= esc(appUrl('api/admin.php')) ?>" class="space-y-4">
    <?= csrfField() ?>
    <input type="hidden" name="action" value="create_user" />
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1">Role</label>
        <select name="role" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
          <option value="debs">DEBS (District Education Office)</option>
          <option value="peo">PEO (Provincial Education Office)</option>
          <option value="teacher">Guidance Teacher</option>
        </select>
      </div>
      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
        <input type="text" name="full_name" required placeholder="e.g. Chanda Mwansa" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
      </div>
      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1">Username</label>
        <input type="text" name="username" required placeholder="e.g. debs_mansa" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1">Email</label>
        <input type="email" name="email" required placeholder="official@edulincore.site" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
      </div>
      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1">Province</label>
        <select name="province" id="admin-province" data-province-target="admin-district" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
          <?php foreach (provinceNames() as $p): ?>
            <option value="<?= esc($p) ?>" <?= $p === 'Luapula' ? 'selected' : '' ?>><?= esc($p) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1">District (DEBS / Teacher)</label>
        <select name="district" id="admin-district" data-initial-district="Mansa" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"></select>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1">Activation Mode</label>
        <select name="status" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
          <option value="active">Active Immediately (Set Initial Password)</option>
          <option value="pending">Pre-Authorized (Official Sets Password)</option>
        </select>
      </div>
      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1">Initial Password (6+ chars)</label>
        <div class="relative">
          <input id="admin-create-pass" type="password" name="password" placeholder="Assign password" class="w-full px-3 py-2 pr-10 text-sm border border-slate-200 rounded-lg" />
          <button type="button" data-toggle-password="admin-create-pass" aria-label="Show value" class="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700">
            <svg data-eye-open class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>
            <svg data-eye-closed class="w-4 h-4 hidden" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-10-7-10-7a21.77 21.77 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 7 10 7a21.79 21.79 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
          </button>
        </div>
      </div>
      <div>
        <button type="submit" class="w-full py-2.5 px-4 bg-[#0F4C5C] hover:bg-[#0B3844] text-white text-xs font-semibold rounded-lg">
          Create Official Account
        </button>
      </div>
    </div>
  </form>
</div>

<div class="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
  <div class="px-5 py-3.5 border-b border-slate-200">
    <h3 class="text-sm font-display font-bold text-slate-900">Registered Officials &amp; School Users (<?= count($users) ?>)</h3>
  </div>
  <div class="overflow-x-auto">
    <table class="w-full text-xs text-left">
      <thead class="bg-slate-50 border-b border-slate-200 text-slate-700">
        <tr>
          <th class="px-4 py-3 font-semibold">User</th>
          <th class="px-3 py-3 font-semibold">Role</th>
          <th class="px-3 py-3 font-semibold">Jurisdiction / School</th>
          <th class="px-3 py-3 font-semibold">Status</th>
          <th class="px-4 py-3 text-right font-semibold">Actions</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-200">
        <?php foreach ($users as $u): ?>
          <tr>
            <td class="px-4 py-2.5">
              <p class="font-semibold text-slate-900"><?= esc($u['full_name']) ?></p>
              <p class="text-slate-500 font-mono">@<?= esc($u['username']) ?></p>
            </td>
            <td class="px-3 py-2.5 font-mono font-semibold text-[#143284] uppercase"><?= esc($u['role']) ?></td>
            <td class="px-3 py-2.5">
              <?= $u['role'] === 'teacher'
                  ? esc($u['school_name'] . ' (' . $u['school_center_code'] . ') · ' . $u['district'] . ', ' . $u['province'])
                  : ($u['role'] === 'debs'
                      ? esc($u['district'] . ', ' . $u['province'])
                      : ($u['role'] === 'peo' ? esc($u['province'] . ' Province') : 'System Controller')) ?>
            </td>
            <td class="px-3 py-2.5 font-semibold <?= $u['status'] === 'active' ? 'text-emerald-700' : 'text-amber-700' ?>">
              <?= esc($u['status']) ?>
            </td>
            <td class="px-4 py-2.5 text-right">
              <?php if ($u['id'] !== $user['id']): ?>
                <form method="POST" action="<?= esc(appUrl('api/admin.php')) ?>" class="inline-flex items-center gap-1.5 mr-2">
                  <?= csrfField() ?>
                  <input type="hidden" name="action" value="reset_password" />
                  <input type="hidden" name="id" value="<?= esc($u['id']) ?>" />
                  <input type="password" name="new_password" minlength="6" required placeholder="New pass" class="w-24 px-2 py-1 text-xs border border-slate-200 rounded" />
                  <button type="submit" class="px-2 py-1 bg-slate-800 text-white rounded text-xs">Set</button>
                </form>
                <form method="POST" action="<?= esc(appUrl('api/admin.php')) ?>" class="inline mr-1">
                  <?= csrfField() ?>
                  <input type="hidden" name="action" value="toggle_status" />
                  <input type="hidden" name="id" value="<?= esc($u['id']) ?>" />
                  <button type="submit" class="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded text-xs">
                    <?= $u['status'] === 'active' ? 'Disable' : 'Activate' ?>
                  </button>
                </form>
                <?php if ($u['role'] !== 'admin'): ?>
                  <form method="POST" action="<?= esc(appUrl('api/admin.php')) ?>" class="inline">
                    <?= csrfField() ?>
                    <input type="hidden" name="action" value="delete_user" />
                    <input type="hidden" name="id" value="<?= esc($u['id']) ?>" />
                    <button type="submit" class="px-2 py-1 text-red-700 hover:bg-red-50 rounded text-xs">Delete</button>
                  </form>
                <?php endif; ?>
              <?php endif; ?>
            </td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>

<div class="bg-white border border-slate-200 rounded-xl p-6 no-print">
  <h2 class="text-base font-display font-bold text-slate-900 mb-4">Organization Branding Settings</h2>
  <form method="POST" action="<?= esc(appUrl('api/admin.php')) ?>" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
    <?= csrfField() ?>
    <input type="hidden" name="action" value="save_branding" />
    <div>
      <label class="block text-xs font-medium text-slate-700 mb-1">Organization Name</label>
      <input type="text" name="organization_name" value="<?= esc($branding['organization_name']) ?>" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
    </div>
    <div>
      <label class="block text-xs font-medium text-slate-700 mb-1">Sub-Header</label>
      <input type="text" name="sub_header" value="<?= esc($branding['sub_header']) ?>" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
    </div>
    <div>
      <label class="block text-xs font-medium text-slate-700 mb-1">Footer Text</label>
      <input type="text" name="footer_text" value="<?= esc($branding['footer_text']) ?>" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
    </div>
    <div>
      <button type="submit" class="w-full py-2.5 px-4 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg">
        Save Branding
      </button>
    </div>
  </form>
</div>

<div class="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <h3 class="text-sm font-display font-bold text-slate-900">National Overview Filter</h3>
    <form method="GET" class="flex flex-wrap items-center gap-2">
      <select name="province" onchange="this.form.submit()" class="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white">
        <option value="ALL" <?= $provinceFilter === 'ALL' ? 'selected' : '' ?>>All Provinces</option>
        <?php foreach (provinceNames() as $p): ?>
          <option value="<?= esc($p) ?>" <?= $provinceFilter === $p ? 'selected' : '' ?>><?= esc($p) ?></option>
        <?php endforeach; ?>
      </select>
      <select name="exam_level" onchange="this.form.submit()" class="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white">
        <option value="ALL" <?= $examLevelFilter === 'ALL' ? 'selected' : '' ?>>All Exam Levels</option>
        <option value="Grade 7 Primary Leaving Examination" <?= $examLevelFilter === 'Grade 7 Primary Leaving Examination' ? 'selected' : '' ?>>Grade 7 Primary</option>
      </select>
    </form>
  </div>
</div>

<?php
$displayLevel = $examLevelFilter !== 'ALL' ? $examLevelFilter : ($submissions[0]['exam_level'] ?? 'Grade 7 Primary Leaving Examination');
$displayYear = $submissions[0]['academic_year'] ?? date('Y');
renderDetailedAnalysisTable($schoolRows, 'school', $displayLevel, $displayYear);
renderDetailedAnalysisTable($subjectRows, 'subject', $displayLevel, $displayYear);
?>

<?php require dirname(__DIR__) . '/includes/layout_footer.php'; ?>
