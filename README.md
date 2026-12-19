# LabGhor · ল্যাবঘর

Hands-on engineering lab in the browser: circuit simulator with a real-feeling oscilloscope, robotics lab,
and a classroom system for teachers and students (assignments, timed exams, live monitoring).
Built and operated by FronTech Limited.

## Layout

| Path | What it is |
|---|---|
| `public/` | Everything that goes on the server (document root) |
| `public/js/` | Front end, plain JavaScript, no build step |
| `public/js/engine.js` | Circuit solver (MNA, Newton–Raphson, Gear-2) |
| `public/js/config.js` | Product name and tagline: change the brand here |
| `public/api/` | PHP 8 JSON API (`index.php`), migrations, mailer |
| `public/api/config.sample.php` | Copy to `config.php` on the server and fill in |
| `tests/` | Unit tests (node), API tests and browser tests (python) |
| `tools/` | Build, test mail server, load test |
| `docs/` | Load test report and other notes |

## Run locally

```bash
cp public/api/config.sample.php public/api/config.php   # point it at a local MySQL/MariaDB database
php public/api/migrate.php
cd public && php -S 127.0.0.1:8099
```

## Tests

```bash
bash tests/run.sh             # everything (needs MySQL, Chrome, python: requests aiosmtpd playwright)
SKIP_BROWSER=1 bash tests/run.sh
```

## Deploy (automatic)

Every push to `main` runs the tests; if they pass, `.github/workflows/ci-cd.yml` builds `dist/`, uploads only the
changed files to cPanel over FTPS, runs the database migrations and checks the live site.

Repository secrets (GitHub > Settings > Secrets and variables > Actions):

| Secret | Example |
|---|---|
| `FTP_SERVER` | `ftp.frontech.global` |
| `FTP_USERNAME` | `deploy@lab.frontech.global` (an FTP account limited to the lab folder) |
| `FTP_PASSWORD` | that account's password |
| `FTP_DIR` | `/` if the FTP account starts in the lab folder, otherwise e.g. `/lab.frontech.global/` |
| `SITE_URL` | `https://lab.frontech.global` |
| `DEPLOY_KEY` | same value as `deploy_key` in the server's `config.php` |

`config.php` and the storage folder are never uploaded or overwritten.

## Releasing

1. Work on a branch, open a pull request: tests run on it.
2. Add the change to `CHANGELOG.md`; bump `VERSION` for a release.
3. Merge to `main`: it deploys. A database change goes in a new file `public/api/migrations/NNN_name.sql`
   (never edit an applied one).
