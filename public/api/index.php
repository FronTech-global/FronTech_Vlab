<?php
/* FronTech VLab API. Every call: /api/?a=<action>  (GET to read, POST with JSON body to change) */
declare(strict_types=1);
require __DIR__ . '/lib.php';
date_default_timezone_set(cfg('timezone', 'Asia/Dhaka'));
start_session();

$a = $_GET['a'] ?? '';
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
if ($post && $a !== 'log') check_csrf();

const EXPERIMENTS = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7'];

switch ($a) {

// ---------- account ----------
case 'me':
  $u = me();
  reply(['user' => public_user($u), 'needs_role' => $u && !$u['role'], 'csrf' => $_SESSION['csrf'],
         'google_client_id' => cfg('google_client_id', ''), 'server_time' => date('c')]);

case 'register': {
  if (!$post) fail('method');
  if (too_many_logins()) fail('too_many', 429);
  $name = str('name', 120, true); $email = strtolower((string)str('email', 190, true)); $pass = (string)in('password', '');
  $role = in('role'); $inst = str('institution', 190); $sno = str('student_no', 60);
  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('bad_email');
  if (strlen($pass) < 8) fail('short_password');
  if (!in_array($role, ['student', 'teacher'], true)) fail('bad_role');
  if (!in('consent')) fail('consent_required');
  if (one('SELECT id FROM users WHERE email = ?', [$email])) fail('email_taken', 409);
  q('INSERT INTO users (name, email, password_hash, role, institution, student_no, lang, consent_at) VALUES (?,?,?,?,?,?,?,NOW())',
    [$name, $email, password_hash($pass, PASSWORD_DEFAULT), $role, $inst, $sno, in('lang') === 'en' ? 'en' : 'bn']);
  login_as((int)db()->lastInsertId());
  reply(['ok' => true, 'user' => public_user(me()), 'csrf' => $_SESSION['csrf']]);
}

case 'login': {
  if (!$post) fail('method');
  if (too_many_logins()) fail('too_many', 429);
  $email = strtolower((string)str('email', 190, true)); $pass = (string)in('password', '');
  $u = one('SELECT id, password_hash FROM users WHERE email = ?', [$email]);
  if (!$u || !$u['password_hash'] || !password_verify($pass, $u['password_hash'])) { note_login($email, false); fail('bad_login', 401); }
  note_login($email, true); login_as((int)$u['id']);
  reply(['ok' => true, 'user' => public_user(me()), 'needs_role' => !me()['role'], 'csrf' => $_SESSION['csrf']]);
}

case 'google': {
  if (!$post) fail('method');
  $t = verify_google((string)in('credential', ''));
  if (!$t) fail('google_failed', 401);
  $sub = (string)$t['sub']; $email = strtolower((string)$t['email']);
  $u = one('SELECT id FROM users WHERE google_sub = ?', [$sub]);
  if (!$u) {
    $u = one('SELECT id FROM users WHERE email = ?', [$email]);
    if ($u) q('UPDATE users SET google_sub = ?, avatar_url = COALESCE(avatar_url, ?) WHERE id = ?', [$sub, $t['picture'] ?? null, $u['id']]);
    else {
      q('INSERT INTO users (name, email, google_sub, avatar_url, lang) VALUES (?,?,?,?,?)', [mb_substr((string)($t['name'] ?? $email), 0, 120), $email, $sub, $t['picture'] ?? null, in('lang') === 'en' ? 'en' : 'bn']);
      $u = ['id' => db()->lastInsertId()];
    }
  }
  login_as((int)$u['id']);
  reply(['ok' => true, 'user' => public_user(me()), 'needs_role' => !me()['role'], 'csrf' => $_SESSION['csrf']]);
}

case 'set_role': { // first Google sign-in: choose student or teacher once
  if (!$post) fail('method');
  $u = me(); if (!$u) fail('login_required', 401);
  if ($u['role']) fail('role_already_set');
  $role = in('role'); if (!in_array($role, ['student', 'teacher'], true)) fail('bad_role');
  if (!in('consent')) fail('consent_required');
  q('UPDATE users SET role = ?, institution = ?, student_no = ?, consent_at = NOW() WHERE id = ?', [$role, str('institution', 190), str('student_no', 60), $u['id']]);
  reply(['ok' => true, 'user' => public_user(one('SELECT id, name, email, role, institution, student_no, avatar_url, lang, google_sub IS NOT NULL AS google, password_hash IS NOT NULL AS has_password FROM users WHERE id = ?', [$u['id']]))]);
}

case 'profile': {
  if (!$post) fail('method');
  $u = need_user();
  q('UPDATE users SET name = COALESCE(?, name), institution = ?, student_no = ?, lang = ? WHERE id = ?',
    [str('name', 120), str('institution', 190), str('student_no', 60), in('lang') === 'en' ? 'en' : 'bn', $u['id']]);
  if ($np = (string)in('new_password', '')) {
    if (strlen($np) < 8) fail('short_password');
    $row = one('SELECT password_hash FROM users WHERE id = ?', [$u['id']]);
    if ($row['password_hash'] && !password_verify((string)in('password', ''), $row['password_hash'])) fail('bad_login', 401);
    q('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($np, PASSWORD_DEFAULT), $u['id']]);
  }
  reply(['ok' => true]);
}

case 'logout':
  if (!$post) fail('method');
  $_SESSION = []; session_destroy();
  reply(['ok' => true]);

// ---------- classrooms ----------
case 'classes': {
  $u = need_user();
  $teaching = all("SELECT c.*, (SELECT COUNT(*) FROM class_members m WHERE m.class_id = c.id AND m.role = 'student') AS students,
                   (SELECT COUNT(*) FROM assignments a WHERE a.class_id = c.id) AS assignments
                   FROM classrooms c WHERE (c.teacher_id = ? OR c.id IN (SELECT class_id FROM class_members WHERE user_id = ? AND role = 'co_teacher')) ORDER BY c.archived, c.created_at DESC", [$u['id'], $u['id']]);
  $learning = all("SELECT c.id, c.name, c.section, c.subject, c.institution, c.archived, u.name AS teacher,
                   (SELECT COUNT(*) FROM assignments a WHERE a.class_id = c.id AND a.closed = 0) AS open_assignments
                   FROM class_members m JOIN classrooms c ON c.id = m.class_id JOIN users u ON u.id = c.teacher_id
                   WHERE m.user_id = ? AND m.role = 'student' ORDER BY c.archived, m.joined_at DESC", [$u['id']]);
  reply(['teaching' => $teaching, 'learning' => $learning]);
}

case 'class_create': {
  if (!$post) fail('method');
  $u = need_teacher();
  $name = str('name', 150, true);
  do { $code = rand_code(7); } while (one('SELECT id FROM classrooms WHERE join_code = ?', [$code]));
  q('INSERT INTO classrooms (teacher_id, name, section, subject, institution, join_code) VALUES (?,?,?,?,?,?)',
    [$u['id'], $name, str('section', 80), str('subject', 120), str('institution', 190) ?? $u['institution'], $code]);
  reply(['ok' => true, 'id' => (int)db()->lastInsertId(), 'join_code' => $code]);
}

case 'class_update': {
  if (!$post) fail('method');
  $u = need_teacher(); $c = class_for_teacher((int)in('id'), $u);
  if (in('regen_code')) { do { $code = rand_code(7); } while (one('SELECT id FROM classrooms WHERE join_code = ?', [$code])); q('UPDATE classrooms SET join_code = ? WHERE id = ?', [$code, $c['id']]); }
  if (in('archived') !== null) q('UPDATE classrooms SET archived = ? WHERE id = ?', [in('archived') ? 1 : 0, $c['id']]);
  if ($n = str('name', 150)) q('UPDATE classrooms SET name = ?, section = ?, subject = ? WHERE id = ?', [$n, str('section', 80), str('subject', 120), $c['id']]);
  reply(['ok' => true]);
}

case 'class_preview': { // what a join link shows before joining
  $code = strtolower((string)str('code', 10, true));
  $c = one('SELECT c.id, c.name, c.section, c.subject, c.institution, c.archived, u.name AS teacher FROM classrooms c JOIN users u ON u.id = c.teacher_id WHERE c.join_code = ?', [$code]);
  if (!$c || $c['archived']) fail('bad_code', 404);
  reply(['class' => $c]);
}

case 'class_join': {
  if (!$post) fail('method');
  $u = need_user();
  $code = strtolower((string)str('code', 10, true));
  $c = one('SELECT id, teacher_id, archived FROM classrooms WHERE join_code = ?', [$code]);
  if (!$c || $c['archived']) fail('bad_code', 404);
  if ((int)$c['teacher_id'] === (int)$u['id']) reply(['ok' => true, 'id' => (int)$c['id']]);
  q("INSERT IGNORE INTO class_members (class_id, user_id, role) VALUES (?, ?, 'student')", [$c['id'], $u['id']]);
  reply(['ok' => true, 'id' => (int)$c['id']]);
}

case 'class': {
  $u = need_user(); $c = class_for_member((int)in('id'), $u); $isT = $c['_teacher'];
  $asg = all('SELECT id, title, kind, experiment_id, mode, instructions, opens_at, due_at, closed, created_at,
              (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id AND s.status <> \'started\') AS submitted
              FROM assignments a WHERE class_id = ? ORDER BY created_at DESC, id DESC', [$c['id']]);
  if (!$isT) {
    $mine = all('SELECT assignment_id, status, COALESCE(teacher_score, verified_score) AS score, submitted_at FROM submissions WHERE user_id = ?', [$u['id']]);
    $by = []; foreach ($mine as $m) $by[$m['assignment_id']] = $m;
    foreach ($asg as &$x) { $x['mine'] = $by[$x['id']] ?? null; unset($x['submitted']); } unset($x);
    unset($c['join_code']);
  }
  $out = ['class' => $c, 'assignments' => $asg, 'is_teacher' => $isT];
  if ($isT) $out['members'] = all('SELECT u.id, u.name, u.email, u.student_no, u.institution, m.role, m.joined_at FROM class_members m JOIN users u ON u.id = m.user_id WHERE m.class_id = ? ORDER BY u.name', [$c['id']]);
  reply($out);
}

case 'member_remove': {
  if (!$post) fail('method');
  $u = need_teacher(); $c = class_for_teacher((int)in('class_id'), $u);
  q('DELETE FROM class_members WHERE class_id = ? AND user_id = ?', [$c['id'], (int)in('user_id')]);
  reply(['ok' => true]);
}

// ---------- assignments ----------
case 'assignment_create': {
  if (!$post) fail('method');
  $u = need_teacher(); $c = class_for_teacher((int)in('class_id'), $u);
  $kind = in('kind') === 'robot' ? 'robot' : 'experiment';
  $exp = in('experiment_id'); if ($kind === 'experiment' && !in_array($exp, EXPERIMENTS, true)) fail('bad_experiment');
  $due = str('due_at', 25); $due = $due ? date('Y-m-d H:i:s', strtotime($due)) : null;
  q('INSERT INTO assignments (class_id, title, kind, experiment_id, instructions, mode, seed, due_at, created_by) VALUES (?,?,?,?,?,?,?,?,?)',
    [$c['id'], str('title', 200, true), $kind, $kind === 'experiment' ? $exp : null, str('instructions', 5000), in('mode') === 'exam' ? 'exam' : 'practice', rand_code(10), $due, $u['id']]);
  reply(['ok' => true, 'id' => (int)db()->lastInsertId()]);
}

case 'assignment_update': {
  if (!$post) fail('method');
  $u = need_teacher();
  $a1 = one('SELECT * FROM assignments WHERE id = ?', [(int)in('id')]); if (!$a1) fail('not_found', 404);
  class_for_teacher((int)$a1['class_id'], $u);
  if (in('delete')) { q('DELETE FROM assignments WHERE id = ?', [$a1['id']]); reply(['ok' => true]); }
  if (in('closed') !== null) q('UPDATE assignments SET closed = ? WHERE id = ?', [in('closed') ? 1 : 0, $a1['id']]);
  if (in('mode') !== null) q('UPDATE assignments SET mode = ? WHERE id = ?', [in('mode') === 'exam' ? 'exam' : 'practice', $a1['id']]);
  reply(['ok' => true]);
}

case 'assignment': {
  $u = need_user();
  $x = one('SELECT * FROM assignments WHERE id = ?', [(int)in('id')]); if (!$x) fail('not_found', 404);
  $c = class_for_member((int)$x['class_id'], $u);
  $mine = one('SELECT values_json, circuit_json, attempts, status, client_score, COALESCE(teacher_score, verified_score) AS score, feedback, submitted_at FROM submissions WHERE assignment_id = ? AND user_id = ?', [$x['id'], $u['id']]);
  if (!$mine && !$c['_teacher']) { q('INSERT IGNORE INTO submissions (assignment_id, user_id) VALUES (?, ?)', [$x['id'], $u['id']]); }
  $open = !$x['closed'] && (!$x['due_at'] || strtotime($x['due_at']) > time());
  reply(['assignment' => $x, 'class' => ['id' => $c['id'], 'name' => $c['name']], 'mine' => $mine, 'open' => $open,
         'seed_key' => 'u' . $u['id'], 'is_teacher' => $c['_teacher']]);
}

case 'submit': {
  if (!$post) fail('method');
  $u = need_user();
  $x = one('SELECT * FROM assignments WHERE id = ?', [(int)in('assignment_id')]); if (!$x) fail('not_found', 404);
  class_for_member((int)$x['class_id'], $u);
  $final = (bool)in('final');
  $cur = one('SELECT status FROM submissions WHERE assignment_id = ? AND user_id = ?', [$x['id'], $u['id']]);
  $open = !$x['closed'] && (!$x['due_at'] || strtotime($x['due_at']) > time());
  if ($final && !$open) fail('closed', 409);
  if ($cur && $cur['status'] !== 'started' && $x['mode'] === 'exam') fail('already_submitted', 409);
  $vals = json_encode(in('values', new stdClass()), JSON_UNESCAPED_UNICODE);
  $circ = in('circuit'); $circ = $circ === null ? null : json_encode($circ, JSON_UNESCAPED_UNICODE);
  if ($circ !== null && strlen($circ) > 2000000) fail('too_big', 413);
  $score = in('client_score'); $score = $score === null ? null : max(0, min(100, (int)$score));
  q('INSERT INTO submissions (assignment_id, user_id, values_json, circuit_json, attempts, client_score, tab_switches, status, submitted_at)
     VALUES (?,?,?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE values_json = VALUES(values_json), circuit_json = COALESCE(VALUES(circuit_json), circuit_json), attempts = VALUES(attempts),
       client_score = VALUES(client_score), tab_switches = tab_switches + VALUES(tab_switches),
       status = IF(VALUES(status) = \'submitted\', \'submitted\', status), submitted_at = COALESCE(VALUES(submitted_at), submitted_at)',
    [$x['id'], $u['id'], $vals, $circ, max(0, (int)in('attempts', 0)), $score, max(0, (int)in('tab_switches', 0)), $final ? 'submitted' : 'started', $final ? date('Y-m-d H:i:s') : null]);
  reply(['ok' => true, 'status' => $final ? 'submitted' : 'saved']);
}

case 'submissions': { // teacher's grade sheet
  $u = need_teacher();
  $x = one('SELECT * FROM assignments WHERE id = ?', [(int)in('assignment_id')]); if (!$x) fail('not_found', 404);
  $c = class_for_teacher((int)$x['class_id'], $u);
  $rows = all("SELECT u.id AS user_id, u.name, u.email, u.student_no, s.values_json, s.attempts, s.client_score, s.verified_score, s.teacher_score,
               s.feedback, s.tab_switches, s.status, s.started_at, s.submitted_at,
               (SELECT COUNT(*) FROM activity_log l WHERE l.user_id = u.id AND l.assignment_id = ?) AS events
               FROM class_members m JOIN users u ON u.id = m.user_id
               LEFT JOIN submissions s ON s.user_id = u.id AND s.assignment_id = ?
               WHERE m.class_id = ? AND m.role = 'student' ORDER BY u.name", [$x['id'], $x['id'], $c['id']]);
  reply(['assignment' => $x, 'rows' => $rows]);
}

case 'grades_save': {
  if (!$post) fail('method');
  $u = need_teacher();
  $x = one('SELECT * FROM assignments WHERE id = ?', [(int)in('assignment_id')]); if (!$x) fail('not_found', 404);
  class_for_teacher((int)$x['class_id'], $u);
  foreach ((array)in('grades', []) as $g) {
    $uid = (int)($g['user_id'] ?? 0); if (!$uid) continue;
    $vs = isset($g['verified_score']) ? max(0, min(100, (int)$g['verified_score'])) : null;
    $ts = isset($g['teacher_score']) && $g['teacher_score'] !== '' && $g['teacher_score'] !== null ? max(0, min(100, (int)$g['teacher_score'])) : null;
    q('UPDATE submissions SET verified_score = COALESCE(?, verified_score), teacher_score = ?, feedback = ?, status = IF(status = \'submitted\', \'graded\', status), graded_at = NOW()
       WHERE assignment_id = ? AND user_id = ?', [$vs, $ts, isset($g['feedback']) ? mb_substr((string)$g['feedback'], 0, 2000) : null, $x['id'], $uid]);
  }
  reply(['ok' => true]);
}

// ---------- saved work ----------
case 'projects': { $u = need_user(); reply(['projects' => all('SELECT id, kind, title, updated_at FROM projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 200', [$u['id']])]); }
case 'project': { $u = need_user(); $p = one('SELECT * FROM projects WHERE id = ? AND user_id = ?', [(int)in('id'), $u['id']]); if (!$p) fail('not_found', 404); reply(['project' => $p]); }
case 'project_save': {
  if (!$post) fail('method');
  $u = need_user(); $data = json_encode(in('data'), JSON_UNESCAPED_UNICODE); if (strlen($data) > 2000000) fail('too_big', 413);
  $kind = in('kind') === 'robot' ? 'robot' : 'circuit'; $title = str('title', 150) ?? 'Untitled';
  if ($id = (int)in('id', 0)) { q('UPDATE projects SET title = ?, data = ? WHERE id = ? AND user_id = ?', [$title, $data, $id, $u['id']]); }
  else { q('INSERT INTO projects (user_id, kind, title, data) VALUES (?,?,?,?)', [$u['id'], $kind, $title, $data]); $id = (int)db()->lastInsertId(); }
  reply(['ok' => true, 'id' => $id]);
}
case 'project_delete': { if (!$post) fail('method'); $u = need_user(); q('DELETE FROM projects WHERE id = ? AND user_id = ?', [(int)in('id'), $u['id']]); reply(['ok' => true]); }

// ---------- activity log ----------
case 'log': {
  if (!$post) fail('method');
  if (!hash_equals($_SESSION['csrf'] ?? '', (string)(body()['csrf'] ?? ''))) reply(['ok' => false], 202); // stale page: drop quietly
  $u = me(); $uid = $u['id'] ?? null;
  $sess = substr(preg_replace('/[^a-z0-9]/', '', (string)in('session', '')), 0, 16); if (strlen($sess) < 8) fail('bad_session');
  $events = array_slice((array)in('events', []), 0, 300);
  $ins = db()->prepare('INSERT INTO activity_log (user_id, class_id, assignment_id, session_key, event, data, client_ts) VALUES (?,?,?,?,?,?,?)');
  db()->beginTransaction();
  foreach ($events as $e) {
    if (!is_array($e) || empty($e['e'])) continue;
    $d = isset($e['d']) ? json_encode($e['d'], JSON_UNESCAPED_UNICODE) : null; if ($d !== null && strlen($d) > 60000) $d = substr($d, 0, 60000);
    $ins->execute([$uid, isset($e['c']) ? (int)$e['c'] : null, isset($e['a']) ? (int)$e['a'] : null, $sess, substr(preg_replace('/[^a-z0-9_]/', '', (string)$e['e']), 0, 40), $d, isset($e['t']) ? (int)$e['t'] : null]);
  }
  db()->commit();
  reply(['ok' => true]);
}

// ---------- admin ----------
case 'stats': {
  $u = need_user(); if ($u['role'] !== 'admin') fail('admins_only', 403);
  reply([
    'users' => all('SELECT role, COUNT(*) n FROM users GROUP BY role'),
    'classes' => one('SELECT COUNT(*) n FROM classrooms')['n'],
    'submissions' => one("SELECT COUNT(*) n FROM submissions WHERE status <> 'started'")['n'],
    'events_today' => one('SELECT COUNT(*) n FROM activity_log WHERE created_at >= CURDATE()')['n'],
    'events_total' => one('SELECT COUNT(*) n FROM activity_log')['n'],
    'top_events' => all('SELECT event, COUNT(*) n FROM activity_log WHERE created_at >= (NOW() - INTERVAL 7 DAY) GROUP BY event ORDER BY n DESC LIMIT 20'),
  ]);
}

default:
  fail('unknown_action', 404);
}
