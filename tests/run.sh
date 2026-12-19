#!/usr/bin/env bash
# Runs every test. Needs: node, php 8 with pdo_mysql, a MySQL/MariaDB database, python3 with requests + aiosmtpd,
# and (for the browser tests) playwright + Google Chrome.
#   DB_HOST DB_NAME DB_USER DB_PASS  database for the API tests (default 127.0.0.1 / lgtest / vlab / vlabpass)
#   SKIP_BROWSER=1                   skip the two browser tests
set -euo pipefail
cd "$(dirname "$0")/.."
PORT=8099; BOX=$(mktemp); export TMPDIR=${TMPDIR:-/tmp}
echo "== engine, experiments, robot"
node tests/engine.test.js | tail -1; node tests/exp.test.js | tail -1; node tests/robot.test.js >/dev/null && echo "robot ok"
echo "== php syntax"
for f in $(find public/api -name '*.php'); do php -l "$f" >/dev/null || { echo "syntax error in $f"; exit 1; }; done; echo "php ok"
echo "== API"
had_cfg=0; [ -f public/api/config.php ] && { had_cfg=1; cp public/api/config.php /tmp/config.php.keep; }
cp tests/ci_config.php public/api/config.php
cleanup() { kill $(jobs -p) 2>/dev/null || true; if [ $had_cfg = 1 ]; then cp /tmp/config.php.keep public/api/config.php; else rm -f public/api/config.php; fi; }
trap cleanup EXIT
php public/api/migrate.php
python3 tools/smtp_sink.py "$BOX" 2525 >/dev/null 2>&1 &
(cd public && PHP_CLI_SERVER_WORKERS=4 php -S 127.0.0.1:$PORT -t . >/tmp/php-test.log 2>&1) &
sleep 2
python3 tests/api_features.py "http://127.0.0.1:$PORT/" "$BOX"
if [ "${SKIP_BROWSER:-0}" != "1" ]; then
  echo "== browser"
  python3 tests/e2e_classroom.py "http://127.0.0.1:$PORT/" | tail -3
  python3 tests/ui_exam.py "http://127.0.0.1:$PORT/" | tail -12
fi
echo "ALL TESTS PASSED"
