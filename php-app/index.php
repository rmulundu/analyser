<?php
declare(strict_types=1);

require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/zambia_geo.php';

$user = currentUser();
$authStatus = getAuthStatus();
$branding = getBranding();
$portal = cleanStr($_GET['portal'] ?? '', 20);
$tab = cleanStr($_GET['tab'] ?? 'login', 20);
if (!in_array($portal, ['teacher', 'debs', 'peo', 'admin'], true)) {
    $portal = '';
}
$pageTitle = ($branding['organization_name'] ?? 'Edulincore Result Analyser') . ' · Home';

function renderPasswordField(string $id, string $name, string $placeholder, bool $required = true, int $minLen = 0): string
{
    $req = $required ? 'required' : '';
    $min = $minLen > 0 ? 'minlength="' . $minLen . '"' : '';
    return <<<HTML
<div class="relative">
  <input id="{$id}" name="{$name}" type="password" {$req} {$min} placeholder="{$placeholder}"
    class="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#16388A]/25" />
  <button type="button" data-toggle-password="{$id}" aria-label="Show value"
    class="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700">
    <svg data-eye-open class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>
    </svg>
    <svg data-eye-closed class="w-4 h-4 hidden" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-10-7-10-7a21.77 21.77 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 7 10 7a21.79 21.79 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  </button>
</div>
HTML;
}

require __DIR__ . '/includes/layout_header.php';
?>

<?php if ($user && $portal === ''): ?>
  <div class="p-4 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <p class="text-xs sm:text-sm text-slate-700">
      Signed in as <strong><?= esc($user['full_name']) ?></strong> (<?= esc(strtoupper($user['role'])) ?>).
    </p>
    <a href="<?= esc(appUrl(portalPathForRole($user['role']))) ?>" class="inline-flex items-center gap-1.5 px-4 py-2 bg-[#16388A] hover:bg-[#0F2766] text-white text-xs font-semibold rounded-lg">
      Open My Portal
    </a>
  </div>
<?php endif; ?>

<?php if ($portal === ''): ?>
  <section class="pt-8 pb-6 text-center max-w-4xl mx-auto">
    <h1 class="text-4xl sm:text-5xl font-display font-bold tracking-tight text-[#143284]">
      EduLinCore Technologies
    </h1>
    <p class="mt-2.5 text-sm sm:text-base font-semibold tracking-wider text-[#1D4ED8] uppercase">
      Innovating Your Digital Future
    </p>
    <h2 class="mt-5 text-2xl sm:text-3xl font-display font-bold text-slate-900">
      <?= esc($branding['organization_name']) ?>
    </h2>
    <p class="mt-2.5 text-base text-slate-600 max-w-xl mx-auto">
      Grade 7 &amp; Grade 12 examination analytics, Subject-Wise &amp; School-Wise M/F/T analysis, and printable PDF reports.
    </p>

    <div class="mt-7 flex flex-wrap items-center justify-center gap-3">
      <a href="<?= esc(appUrl('index.php?portal=teacher')) ?>" class="px-6 py-3 text-sm font-semibold text-white bg-[#16388A] hover:bg-[#0F2766] rounded-xl shadow-xs">
        Sign In
      </a>
      <a href="<?= esc(appUrl('index.php?portal=teacher&tab=register')) ?>" class="px-6 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl shadow-xs">
        Register as Guidance Teacher
      </a>
    </div>

    <div class="mt-5 flex flex-wrap items-center justify-center gap-2.5">
      <a href="<?= esc(appUrl('index.php?portal=teacher')) ?>" class="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#16388A] bg-[#F0F6FF] hover:bg-[#E0ECFF] border border-[#BFDBFE] rounded-xl">
        Guidance Teacher Portal
      </a>
      <a href="<?= esc(appUrl('index.php?portal=debs')) ?>" class="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#16388A] bg-[#F0F6FF] hover:bg-[#E0ECFF] border border-[#BFDBFE] rounded-xl">
        DEBS Login
      </a>
      <a href="<?= esc(appUrl('index.php?portal=peo')) ?>" class="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#16388A] bg-[#F0F6FF] hover:bg-[#E0ECFF] border border-[#BFDBFE] rounded-xl">
        PEO Office Login
      </a>
      <a href="<?= esc(appUrl('index.php?portal=admin')) ?>" class="px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl">
        System Admin
      </a>
    </div>
  </section>

  <section class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
    <div class="bg-white border border-slate-200 rounded-2xl p-5">
      <h3 class="text-sm font-display font-bold text-slate-900">Guidance Teacher</h3>
      <p class="text-xs text-slate-600 mt-1">Download CSV templates, upload marks, view Subject-Wise &amp; School-Wise tables, and submit.</p>
    </div>
    <div class="bg-white border border-slate-200 rounded-2xl p-5">
      <h3 class="text-sm font-display font-bold text-slate-900">DEBS Office</h3>
      <p class="text-xs text-slate-600 mt-1">District School-Wise rankings, Subject-Wise M/F/T performance, and exports.</p>
    </div>
    <div class="bg-white border border-slate-200 rounded-2xl p-5">
      <h3 class="text-sm font-display font-bold text-slate-900">PEO Office</h3>
      <p class="text-xs text-slate-600 mt-1">Provincial summaries, district comparisons, and filtered performance reports.</p>
    </div>
    <div class="bg-white border border-slate-200 rounded-2xl p-5">
      <h3 class="text-sm font-display font-bold text-slate-900">System Admin</h3>
      <p class="text-xs text-slate-600 mt-1">Provision PEO &amp; DEBS officials, manage passwords, and configure branding.</p>
    </div>
  </section>
<?php else: ?>
  <div class="max-w-xl mx-auto space-y-4">
    <a href="<?= esc(appUrl('index.php')) ?>" class="inline-block text-xs font-medium text-slate-600 hover:text-slate-900">
      &larr; Back to Home
    </a>

    <div class="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
      <div class="px-6 py-5 border-b border-slate-200 bg-slate-50">
        <h1 class="text-lg font-display font-bold text-slate-900">
          <?= match ($portal) {
              'teacher' => 'Guidance Teacher Portal',
              'debs' => 'DEBS Portal',
              'peo' => 'PEO Portal',
              'admin' => 'System Admin Portal',
          } ?>
        </h1>
      </div>

      <div class="p-6 space-y-4">
        <?php if ($portal === 'teacher'): ?>
          <div class="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <a href="<?= esc(appUrl('index.php?portal=teacher&tab=login')) ?>"
              class="py-2 px-3 text-center text-xs font-semibold rounded-md <?= $tab !== 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600' ?>">
              Sign In
            </a>
            <a href="<?= esc(appUrl('index.php?portal=teacher&tab=register')) ?>"
              class="py-2 px-3 text-center text-xs font-semibold rounded-md <?= $tab === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600' ?>">
              Register as Guidance Teacher
            </a>
          </div>

          <?php if ($tab === 'register'): ?>
            <form method="POST" action="<?= esc(appUrl('api/auth.php')) ?>" class="space-y-3.5">
              <?= csrfField() ?>
              <input type="hidden" name="action" value="register_teacher" />
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">School Name</label>
                  <input type="text" name="school_name" required placeholder="e.g. Mansa Central Primary" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">School Center Code</label>
                  <input type="text" name="school_center_code" required placeholder="e.g. 20411" class="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">Province</label>
                  <select name="province" id="teacher-province" data-province-target="teacher-district" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                    <?php foreach (provinceNames() as $p): ?>
                      <option value="<?= esc($p) ?>" <?= $p === 'Luapula' ? 'selected' : '' ?>><?= esc($p) ?></option>
                    <?php endforeach; ?>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">District</label>
                  <select name="district" id="teacher-district" data-initial-district="Mansa" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"></select>
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">Username</label>
                  <input type="text" name="username" required placeholder="e.g. mansa_guidance" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                  <input type="tel" name="phone_number" required placeholder="e.g. 0977000000" class="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input type="text" name="full_name" placeholder="Optional" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">Password (6+ chars)</label>
                  <?= renderPasswordField('t-reg-pass', 'password', 'Create password', true, 6) ?>
                </div>
              </div>
              <button type="submit" class="w-full py-2.5 px-4 bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg">
                Register as Guidance Teacher
              </button>
            </form>
          <?php else: ?>
            <form method="POST" action="<?= esc(appUrl('api/auth.php')) ?>" class="space-y-4">
              <?= csrfField() ?>
              <input type="hidden" name="action" value="login" />
              <input type="hidden" name="role" value="teacher" />
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Username</label>
                <input type="text" name="identifier" required placeholder="Enter username" class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <?= renderPasswordField('t-login-pass', 'password', 'Enter password') ?>
              </div>
              <button type="submit" class="w-full py-2.5 px-4 bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg">
                Sign In
              </button>
            </form>
          <?php endif; ?>

        <?php elseif ($portal === 'debs' || $portal === 'peo'): ?>
          <div class="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <a href="<?= esc(appUrl('index.php?portal=' . $portal . '&tab=login')) ?>"
              class="py-2 px-3 text-center text-xs font-semibold rounded-md <?= $tab !== 'activate' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600' ?>">
              Sign In
            </a>
            <a href="<?= esc(appUrl('index.php?portal=' . $portal . '&tab=activate')) ?>"
              class="py-2 px-3 text-center text-xs font-semibold rounded-md <?= $tab === 'activate' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600' ?>">
              Activate Account
            </a>
          </div>

          <?php if ($tab === 'activate'): ?>
            <form method="POST" action="<?= esc(appUrl('api/auth.php')) ?>" class="space-y-3.5">
              <?= csrfField() ?>
              <input type="hidden" name="action" value="activate_official" />
              <input type="hidden" name="role" value="<?= esc($portal) ?>" />
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input type="email" name="email" required placeholder="Enter assigned email" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">Username</label>
                  <input type="text" name="username" required placeholder="Confirm username" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div class="grid grid-cols-1 <?= $portal === 'debs' ? 'sm:grid-cols-2' : '' ?> gap-3">
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">Province</label>
                  <select name="province" id="act-province" data-province-target="<?= $portal === 'debs' ? 'act-district' : '' ?>" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                    <?php foreach (provinceNames() as $p): ?>
                      <option value="<?= esc($p) ?>" <?= $p === 'Luapula' ? 'selected' : '' ?>><?= esc($p) ?></option>
                    <?php endforeach; ?>
                  </select>
                </div>
                <?php if ($portal === 'debs'): ?>
                  <div>
                    <label class="block text-xs font-medium text-slate-700 mb-1">District</label>
                    <select name="district" id="act-district" data-initial-district="Mansa" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"></select>
                  </div>
                <?php endif; ?>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Password (6+ chars)</label>
                <?= renderPasswordField('act-pass', 'password', 'Create password', true, 6) ?>
              </div>
              <button type="submit" class="w-full py-2.5 px-4 bg-[#16388A] hover:bg-[#0F2766] text-white text-sm font-semibold rounded-lg">
                Activate <?= esc(strtoupper($portal)) ?> Account
              </button>
            </form>
          <?php else: ?>
            <form method="POST" action="<?= esc(appUrl('api/auth.php')) ?>" class="space-y-4">
              <?= csrfField() ?>
              <input type="hidden" name="action" value="login" />
              <input type="hidden" name="role" value="<?= esc($portal) ?>" />
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Email or Username</label>
                <input type="text" name="identifier" required placeholder="Enter <?= esc(strtoupper($portal)) ?> email or username" class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <?= renderPasswordField('official-pass', 'password', 'Enter password') ?>
              </div>
              <button type="submit" class="w-full py-2.5 px-4 bg-[#16388A] hover:bg-[#0F2766] text-white text-sm font-semibold rounded-lg">
                Sign In to <?= esc(strtoupper($portal)) ?> Portal
              </button>
            </form>
          <?php endif; ?>

        <?php elseif ($portal === 'admin'): ?>
          <?php if (!$authStatus['adminClaimed']): ?>
            <form method="POST" action="<?= esc(appUrl('api/auth.php')) ?>" class="space-y-3.5">
              <?= csrfField() ?>
              <input type="hidden" name="action" value="admin_bootstrap" />
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">Username</label>
                  <input type="text" name="username" required value="sysadmin" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input type="text" name="full_name" required value="System Administrator" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Admin Email</label>
                <input type="email" name="email" required placeholder="Enter System Admin email" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Secret Code (6+ chars)</label>
                <?= renderPasswordField('adm-boot-secret', 'secret_code', 'Enter Secret Code', true, 6) ?>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Password (6+ chars)</label>
                <?= renderPasswordField('adm-boot-pass', 'password', 'Enter password', true, 6) ?>
              </div>
              <button type="submit" class="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg">
                Initialize System Admin
              </button>
            </form>
          <?php elseif ($authStatus['adminNeedsSecretSetup']): ?>
            <form method="POST" action="<?= esc(appUrl('api/auth.php')) ?>" class="space-y-4">
              <?= csrfField() ?>
              <input type="hidden" name="action" value="admin_secret_setup" />
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Admin Email</label>
                <input type="email" name="email" required placeholder="Enter System Admin email" class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Current Password</label>
                <?= renderPasswordField('adm-setup-pass', 'password', 'Enter current password') ?>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">New Secret Code (6+ chars)</label>
                <?= renderPasswordField('adm-setup-secret', 'secret_code', 'Create Secret Code', true, 6) ?>
              </div>
              <button type="submit" class="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg">
                Save Secret Code &amp; Sign In
              </button>
            </form>
          <?php else: ?>
            <form method="POST" action="<?= esc(appUrl('api/auth.php')) ?>" class="space-y-4">
              <?= csrfField() ?>
              <input type="hidden" name="action" value="login" />
              <input type="hidden" name="role" value="admin" />
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Admin Email</label>
                <input type="email" name="identifier" required placeholder="Enter System Admin email" class="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Secret Code</label>
                <?= renderPasswordField('adm-login-secret', 'secret_code', 'Enter Secret Code') ?>
              </div>
              <div>
                <label class="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <?= renderPasswordField('adm-login-pass', 'password', 'Enter password') ?>
              </div>
              <button type="submit" class="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg">
                Sign In
              </button>
            </form>
          <?php endif; ?>
        <?php endif; ?>
      </div>
    </div>
  </div>
<?php endif; ?>

<?php require __DIR__ . '/includes/layout_footer.php'; ?>
