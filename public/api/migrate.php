<?php
/* Applies database migrations in order, once each.
   - Command line:  php public/api/migrate.php
   - From the web (used by the deploy pipeline): POST /api/migrate.php with header X-Deploy-Key: <deploy_key from config.php> */
declare(strict_types=1);
require __DIR__ . '/lib.php';

$cli = PHP_SAPI === 'cli';
if (!$cli) {
  $key = (string)cfg('deploy_key', '');
  if ($_SERVER['REQUEST_METHOD'] !== 'POST' || strlen($key) < 24 || !hash_equals($key, (string)($_SERVER['HTTP_X_DEPLOY_KEY'] ?? ''))) fail('forbidden', 403);
  header('Content-Type: text/plain; charset=utf-8');
}

db()->exec('CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(120) PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
$done = array_column(all('SELECT name FROM schema_migrations'), 'name');

// databases created by the first release already have the 001 tables
if (!in_array('001_initial.sql', $done, true) && one("SHOW TABLES LIKE 'users'")) {
  q('INSERT INTO schema_migrations (name) VALUES (?)', ['001_initial.sql']); $done[] = '001_initial.sql';
}

$files = glob(__DIR__ . '/migrations/*.sql'); sort($files, SORT_STRING);
$applied = 0;
foreach ($files as $f) {
  $name = basename($f);
  if (in_array($name, $done, true)) continue;
  $sql = (string)file_get_contents($f);
  // split on semicolons at line ends; migrations contain no procedures
  $stmts = array_filter(array_map('trim', preg_split('/;\s*\n/', preg_replace('/^\s*--.*$/m', '', $sql))));
  try {
    foreach ($stmts as $st) if ($st !== '') db()->exec($st);
    q('INSERT INTO schema_migrations (name) VALUES (?)', [$name]);
    echo "applied $name\n"; $applied++;
  } catch (Throwable $e) {
    echo "FAILED $name: " . $e->getMessage() . "\n";
    if (!$cli) http_response_code(500);
    exit(1);
  }
}
echo $applied ? "done: $applied migration(s)\n" : "database is up to date\n";
