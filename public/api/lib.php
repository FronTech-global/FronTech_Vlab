<?php
/* Shared helpers: config, database, sessions, JSON replies, auth checks */
declare(strict_types=1);

function cfg(string $k, $default = null) {
  static $c = null;
  if ($c === null) {
    $f = __DIR__ . '/config.php';
    if (!is_file($f)) { reply(['error' => 'not_configured', 'message' => 'Copy api/config.sample.php to api/config.php and fill it in.'], 500); }
    $c = require $f;
  }
  return $c[$k] ?? $default;
}

function db(): PDO {
  static $pdo = null;
  if ($pdo === null) {
    $dsn = 'mysql:host=' . cfg('db_host') . ';dbname=' . cfg('db_name') . ';charset=utf8mb4';
    try {
      $pdo = new PDO($dsn, cfg('db_user'), cfg('db_pass'), [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
      ]);
      $pdo->exec("SET time_zone = '" . (new DateTime('now', new DateTimeZone(cfg('timezone', 'Asia/Dhaka'))))->format('P') . "'");
    } catch (PDOException $e) {
      reply(['error' => 'db_connect', 'message' => 'Database connection failed. Check api/config.php.'], 500);
    }
  }
  return $pdo;
}

function q(string $sql, array $args = []): PDOStatement { $s = db()->prepare($sql); $s->execute($args); return $s; }
function one(string $sql, array $args = []) { return q($sql, $args)->fetch() ?: null; }
function all(string $sql, array $args = []): array { return q($sql, $args)->fetchAll(); }

function reply(array $data, int $code = 200): void {
  http_response_code($code);
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store');
  echo json_encode($data, JSON_UNESCAPED_UNICODE);
  exit;
}
function fail(string $error, int $code = 400, string $message = ''): void { reply(['error' => $error, 'message' => $message], $code); }

function start_session(): void {
  $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
  session_name('lgsid');
  session_set_cookie_params(['lifetime' => 60 * 60 * 24 * 30, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
  ini_set('session.gc_maxlifetime', (string)(60 * 60 * 24 * 30));
  // cPanel's own cleanup empties the shared session folder after about 24 minutes, whatever the app asks.
  // Keeping sessions in our storage folder makes the 30 days real; PHP's own collector then removes old ones.
  $sdir = rtrim((string)cfg('storage_dir', __DIR__ . '/storage'), '/') . '/sessions';
  if (is_dir($sdir) || @mkdir($sdir, 0700, true)) { session_save_path($sdir); ini_set('session.gc_probability', '1'); ini_set('session.gc_divisor', '1000'); }
  session_start();
  if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
}

function body(): array {
  static $b = null;
  if ($b === null) { $raw = file_get_contents('php://input') ?: ''; $b = json_decode($raw, true); if (!is_array($b)) $b = []; }
  return $b;
}
function in(string $k, $default = null) { $b = body(); return $b[$k] ?? ($_GET[$k] ?? $default); }
function str(string $k, int $max = 255, bool $required = false): ?string {
  $v = in($k); if ($v === null || $v === '') { if ($required) fail('missing_' . $k); return null; }
  $v = trim((string)$v); if (mb_strlen($v) > $max) $v = mb_substr($v, 0, $max);
  return $v;
}

function check_csrf(): void {
  $t = $_SERVER['HTTP_X_CSRF'] ?? (body()['csrf'] ?? '');
  if (!hash_equals($_SESSION['csrf'] ?? '', (string)$t)) fail('csrf', 403, 'Session expired. Reload the page.');
}

function me(): ?array {
  static $u = false;
  if ($u === false) {
    $u = null;
    if (!empty($_SESSION['uid'])) $u = one('SELECT id, name, email, role, institution, student_no, avatar_url, lang, google_sub IS NOT NULL AS google, password_hash IS NOT NULL AS has_password, consent_at FROM users WHERE id = ?', [$_SESSION['uid']]);
  }
  return $u;
}
function need_user(): array { $u = me(); if (!$u) fail('login_required', 401); if (!$u['role']) fail('role_required', 403); return $u; }
function need_teacher(): array { $u = need_user(); if (!in_array($u['role'], ['teacher', 'admin'], true)) fail('teachers_only', 403); return $u; }
function public_user(?array $u): ?array {
  if (!$u) return null;
  return ['id' => (int)$u['id'], 'name' => $u['name'], 'email' => $u['email'], 'role' => $u['role'], 'institution' => $u['institution'],
          'student_no' => $u['student_no'], 'avatar' => $u['avatar_url'], 'lang' => $u['lang'], 'google' => (bool)$u['google'], 'has_password' => (bool)$u['has_password']];
}

function login_as(int $id): void {
  session_regenerate_id(true);
  $_SESSION['uid'] = $id;
  q('UPDATE users SET last_login_at = NOW() WHERE id = ?', [$id]);
}

function ip_hash(): string { return hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . cfg('secret', 'x')); }
function too_many_logins(): bool {
  $r = one('SELECT COUNT(*) n FROM login_attempts WHERE ip_hash = ? AND ok = 0 AND created_at > (NOW() - INTERVAL 15 MINUTE)', [ip_hash()]);
  return ($r['n'] ?? 0) >= 10;
}
function note_login(?string $email, bool $ok): void { q('INSERT INTO login_attempts (ip_hash, email, ok) VALUES (?, ?, ?)', [ip_hash(), $email, $ok ? 1 : 0]); }

function rand_code(int $n, string $alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'): string {
  $s = ''; for ($i = 0; $i < $n; $i++) $s .= $alphabet[random_int(0, strlen($alphabet) - 1)]; return $s;
}

// teacher owns (or co-teaches) the class
function class_for_teacher(int $classId, array $u): array {
  $c = one('SELECT * FROM classrooms WHERE id = ?', [$classId]);
  if (!$c) fail('not_found', 404);
  if ((int)$c['teacher_id'] !== (int)$u['id'] && $u['role'] !== 'admin') {
    $co = one("SELECT 1 FROM class_members WHERE class_id = ? AND user_id = ? AND role = 'co_teacher'", [$classId, $u['id']]);
    if (!$co) fail('forbidden', 403);
  }
  return $c;
}
function class_for_member(int $classId, array $u): array {
  $c = one('SELECT * FROM classrooms WHERE id = ?', [$classId]);
  if (!$c) fail('not_found', 404);
  if ((int)$c['teacher_id'] === (int)$u['id'] || $u['role'] === 'admin') { $c['_teacher'] = true; return $c; }
  $m = one('SELECT role FROM class_members WHERE class_id = ? AND user_id = ?', [$classId, $u['id']]);
  if (!$m) fail('not_member', 403);
  $c['_teacher'] = $m['role'] === 'co_teacher';
  return $c;
}

function verify_google(string $credential): ?array {
  $cid = cfg('google_client_id'); if (!$cid) return null;
  $url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($credential);
  $raw = null;
  if (function_exists('curl_init')) {
    $ch = curl_init($url); curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10]); $raw = curl_exec($ch); curl_close($ch);
  } else { $raw = @file_get_contents($url); }
  $t = $raw ? json_decode((string)$raw, true) : null;
  if (!is_array($t) || ($t['aud'] ?? '') !== $cid) return null;
  if (!in_array($t['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true)) return null;
  if ((int)($t['exp'] ?? 0) < time()) return null;
  if (($t['email_verified'] ?? '') !== 'true' && ($t['email_verified'] ?? false) !== true) return null;
  return $t;
}

function storage_dir(string $sub): string {
  $base = rtrim((string)cfg('storage_dir', __DIR__ . '/storage'), '/');
  $dir = $base . '/' . trim($sub, '/');
  if (!is_dir($dir) && !mkdir($dir, 0750, true) && !is_dir($dir)) fail('storage', 500);
  return $dir;
}
function send_file(string $rel, string $type): void {
  $base = realpath(rtrim((string)cfg('storage_dir', __DIR__ . '/storage'), '/'));
  $path = realpath($base . '/' . $rel);
  if (!$base || !$path || strpos($path, $base . DIRECTORY_SEPARATOR) !== 0 || !is_file($path)) fail('not_found', 404);
  header('Content-Type: ' . $type); header('Content-Length: ' . filesize($path)); header('Cache-Control: private, max-age=3600'); header('X-Content-Type-Options: nosniff');
  readfile($path); exit;
}
