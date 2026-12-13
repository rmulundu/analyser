# Edulincore Result Analyser (PHP 8+ & MySQL)

Complete PHP + MySQL conversion organized in dependency order.

## Directory Order

1. `database/schema.sql` — MySQL 8.0 / MariaDB InnoDB schema (`users`, `submissions`, `submission_subjects`, `submission_candidates`, `branding_settings`).
2. `.env.example` — Server environment template (copy to `.env` before deployment).
3. `.htaccess` — Apache rules blocking direct HTTP access to `config/`, `database/`, `includes/`, and `.env`.
4. `config/env.php` — Environment loader (`envValue()`).
5. `config/database.php` — PDO MySQL connection singleton (`getDb()`).
6. `includes/zambia_geo.php` — Zambian provinces, districts, ECZ rules, and CSV templates.
7. `includes/auth.php` — Session bootstrap, CSRF tokens, role guards, password hashing, and HTML escaping.
8. `includes/csv_analyzer.php` — Grade 7 & Grade 12 CSV parser, `ABS` tracking, M/F/T divisions, and school-wise breakdown.
9. `includes/analysis_tables.php` — Ministry of Education Subject-Wise and School-Wise Results Analysis tables.
10. `includes/layout_header.php` & `includes/layout_footer.php` — Shared portal header and footer.
11. `api/auth.php`, `api/submissions.php`, `api/admin.php` — Form & download endpoints.
12. `assets/styles.css` & `assets/app.js` — Print PDF styles, province/district dropdowns, password toggles, and charts.
13. `portals/teacher.php`, `portals/debs.php`, `portals/peo.php`, `portals/admin.php` — Role-separated dashboards.
14. `index.php` & `logout.php` — Landing page, sign-in/register gates, and session logout.

## Quick Start (XAMPP / Laragon / Apache + MySQL)

1. Copy the `php-app` folder to your web server root (e.g., `htdocs/edulincore`).
2. Create a MySQL database (default: `edulincore_analyser`) and import `database/schema.sql`.
3. Copy `.env.example` to `.env` and set your MySQL credentials (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`) plus `ADMIN_EMAIL`, `ADMIN_SECRET_CODE`, and `ADMIN_PASSWORD`.
4. Open `http://localhost/edulincore/index.php` in your browser.
