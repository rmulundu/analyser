# Edulincore Result Analyser

A PHP 8.1+ and MySQL application for analysing Grade 7 CSV results. Grade 12 analysis is currently disabled. All application data and accounts are stored in MySQL; CSV analysis runs locally in PHP. The project has no Node.js build step, Firebase, Google Drive, or AI API dependency.

## Project layout

- `index.php`, `logout.php` — web entry point and session logout
- `api/` — authentication, submission, and administrator form endpoints
- `assets/` — stylesheets and browser-side interface behavior
- `config/` — environment and PDO MySQL configuration
- `database/schema.sql` — MySQL/MariaDB tables
- `includes/` — authentication, CSV analysis, geographic data, shared layouts, and report tables
- `portals/` — teacher, DEBS, PEO, and administrator dashboards

## Requirements

- PHP 8.1 or later with `PDO` and `pdo_mysql` enabled
- MySQL 8+ or a compatible MariaDB server
- Apache with PHP enabled (`mod_rewrite` is recommended)

## Local setup (XAMPP)

1. Place this project folder in `C:\xampp\htdocs\analyser-main` (or copy it to a folder such as `C:\xampp\htdocs\edulincore`).
2. Start Apache and MySQL in the XAMPP Control Panel.
3. In phpMyAdmin, create a database named `edulincore_analyser`, select it, and import `database/schema.sql`.
4. Copy `.env.example` to `.env`. Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASS` to match your MySQL account. Set `ADMIN_EMAIL`, `ADMIN_SECRET_CODE`, and `ADMIN_PASSWORD` as bootstrap credentials before exposing the app publicly. Once an admin account exists, database password and secret-code hashes are authoritative; the environment credentials are only used to bootstrap an uninitialized database. Env-bootstrapped admins must change their password at first login.
5. Open `http://localhost/analyser-main/` (or the matching folder URL).

## Shared hosting deployment

1. Upload the contents of this folder directly into the hosting account's document root (commonly `public_html/`), keeping `index.php` at that root.
2. Create a MySQL database and database user in the hosting control panel, then grant the user access to the database.
3. Select that database in phpMyAdmin and import `database/schema.sql`. The schema intentionally does not create or select a database so it works with hosting providers' assigned database names.
4. Copy `.env.example` to `.env` in the document root and fill in the database credentials and strong administrator credentials. Keep `.env` private; the included Apache rules deny direct access to dotfiles and application-only directories.
5. Visit `https://analyser.edulincore.site/` and complete administrator sign-in/setup.

Existing databases must add the first-login password flag before deploying this version: `ALTER TABLE users ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0;`.

For this deployment, keep `index.php` directly in the web document root so the homepage is `https://analyser.edulincore.site/`. The Apache configuration selects `index.php` as the directory index, and application links to the homepage use `/` (including query-string routes). The application derives its base path from the request, so it also works from a local XAMPP subfolder.

If the domain returns HTTP 500, check the hosting account's PHP error log first. Confirm the selected PHP version is 8.1 or later, `pdo_mysql` is enabled, and `.env` contains the exact database host, database name, username, and password assigned by the hosting provider. The XAMPP defaults in `.env.example` are not valid for most shared-hosting databases. A route change cannot resolve a PHP or database startup error.

The application does not need Composer, npm, a build command, or a third-party database service.

## Included workflows

- Teacher registration, Grade 7 CSV templates and analysis, and result submission
- Teacher analysis and submission history are limited to the signed-in teacher; uploaded school codes must match the teacher's registered school.
- DEBS district and PEO provincial reporting, filters, rankings, CSV export, and print-to-PDF
- Administrator account provisioning, status/password management, and branding settings

