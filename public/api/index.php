<?php
/* LabGhor API. Every call: /api/?a=<action>  (GET to read, POST with JSON body to change) */
declare(strict_types=1);
require __DIR__ . '/lib.php';
date_default_timezone_set(cfg('timezone', 'Asia/Dhaka'));
start_session();

$a = $_GET['a'] ?? '';
// release the session lock early for everything that does not change the login, so one user's
// parallel requests (heartbeat, log, autosave) never queue behind each other
if (!in_array($a, ['register', 'login', 'google', 'set_role', 'logout', 'reset_password'], true)) session_write_close();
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

// ---------- forgotten password ----------
case 'forgot_password': {
  if (!$post) fail('method');
  $email = strtolower((string)str('email', 190, true));
  // same answer whether or not the address exists, so the form cannot be used to discover accounts
  $recent = one('SELECT COUNT(*) n FROM password_resets WHERE ip_hash = ? AND created_at > (NOW() - INTERVAL 1 HOUR)', [ip_hash()]);
  if (($recent['n'] ?? 0) >= 5) fail('too_many', 429);
  $u = one('SELECT id, name, email FROM users WHERE email = ?', [$email]);
  if ($u) {
    $token = bin2hex(random_bytes(32));
    q('INSERT INTO password_resets (user_id, token_hash, ip_hash, expires_at) VALUES (?, ?, ?, NOW() + INTERVAL 60 MINUTE)', [$u['id'], hash('sha256', $token), ip_hash()]);
    $link = rtrim((string)cfg('app_url', ''), '/') . '/#reset-' . $token;
    $site = (string)cfg('mail_from_name', 'LabGhor');
    $bn = in('lang') !== 'en';
    $subject = $bn ? "$site: পাসওয়ার্ড রিসেট" : "$site: reset your password";
    $hello = htmlspecialchars($u['name'], ENT_QUOTES);
    $html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111;max-width:520px">'
      . ($bn ? "<p>প্রিয় $hello,</p><p>আপনার $site অ্যাকাউন্টের পাসওয়ার্ড রিসেট করার অনুরোধ পেয়েছি। নিচের বোতামে ক্লিক করে নতুন পাসওয়ার্ড দিন। লিংকটা ৬০ মিনিট কাজ করবে এবং একবারই ব্যবহার করা যাবে।</p>"
             : "<p>Hello $hello,</p><p>We received a request to reset the password of your $site account. Use the button below to choose a new one. The link works for 60 minutes and only once.</p>")
      . '<p><a href="' . htmlspecialchars($link, ENT_QUOTES) . '" style="display:inline-block;background:#ff4f00;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">'
      . ($bn ? 'নতুন পাসওয়ার্ড দিন' : 'Choose a new password') . '</a></p>'
      . ($bn ? '<p style="color:#555;font-size:13px">আপনি অনুরোধ না করে থাকলে এই ইমেইলটা উপেক্ষা করুন, আপনার পাসওয়ার্ড বদলাবে না।</p>' : '<p style="color:#555;font-size:13px">If you did not ask for this, ignore this email; your password stays the same.</p>')
      . '</div>';
    $text = ($bn ? "পাসওয়ার্ড রিসেট লিংক (৬০ মিনিট): " : "Password reset link (60 minutes): ") . $link;
    require_once __DIR__ . '/src/Mailer.php';
    $r = Mailer::send($u['email'], $subject, $html, $text);
    if (!$r['ok']) error_log('reset mail failed for user ' . $u['id'] . ': ' . ($r['error'] ?? ''));
  }
  reply(['ok' => true]);
}

case 'reset_password': {
  if (!$post) fail('method');
  $token = (string)in('token', ''); $pass = (string)in('password', '');
  if (!preg_match('/^[a-f0-9]{64}$/', $token)) fail('bad_token', 400);
  if (strlen($pass) < 8) fail('short_password');
  $r = one('SELECT id, user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()', [hash('sha256', $token)]);
  if (!$r) fail('bad_token', 400);
  q('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($pass, PASSWORD_DEFAULT), $r['user_id']]);
  q('UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL', [$r['user_id']]);
  login_as((int)$r['user_id']);
  reply(['ok' => true, 'user' => public_user(me()), 'csrf' => $_SESSION['csrf']]);
}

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
  $asg = all('SELECT id, title, kind, experiment_id, mode, delivery, duration_min, leave_policy, camera, instructions, opens_at, due_at, closed, created_at,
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
  $open = str('opens_at', 25); $open = $open ? date('Y-m-d H:i:s', strtotime($open)) : null;
  $delivery = in('delivery') === 'live' ? 'live' : 'deadline';
  $dur = (int)in('duration_min', 0); $dur = $dur > 0 ? min($dur, 600) : null;
  if ($delivery === 'live' && !$dur) fail('duration_required');
  q('INSERT INTO assignments (class_id, title, kind, experiment_id, instructions, mode, delivery, duration_min, leave_policy, max_leaves, camera, fullscreen, seed, opens_at, due_at, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
    [$c['id'], str('title', 200, true), $kind, $kind === 'experiment' ? $exp : null, str('instructions', 5000), in('mode') === 'exam' ? 'exam' : 'practice',
     $delivery, $dur, in('leave_policy') === 'end' ? 'end' : 'track', max(0, min(20, (int)in('max_leaves', 2))), in('camera') === 'required' ? 'required' : 'off', in('fullscreen') ? 1 : 0,
     rand_code(10), $open, $due, $u['id']]);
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
  if (!$c['_teacher'] && $x['opens_at'] && strtotime($x['opens_at']) > time()) fail('not_open_yet', 403, $x['opens_at']);
  $mine = one('SELECT values_json, circuit_json, attempts, status, client_score, COALESCE(teacher_score, verified_score) AS score, feedback, submitted_at, exam_started_at, exam_deadline, leave_count, ended_reason FROM submissions WHERE assignment_id = ? AND user_id = ?', [$x['id'], $u['id']]);
  if (!$mine && !$c['_teacher']) { q('INSERT IGNORE INTO submissions (assignment_id, user_id) VALUES (?, ?)', [$x['id'], $u['id']]); }
  $open = !$x['closed'] && (!$x['due_at'] || strtotime($x['due_at']) > time());
  if ($mine && $mine['exam_deadline'] && strtotime($mine['exam_deadline']) + 30 < time()) $open = false;
  reply(['assignment' => $x, 'class' => ['id' => $c['id'], 'name' => $c['name']], 'mine' => $mine, 'open' => $open,
         'seed_key' => 'u' . $u['id'], 'is_teacher' => $c['_teacher'], 'server_time' => date('c'), 'server_ms' => (int)round(microtime(true) * 1000)]);
}

case 'submit': {
  if (!$post) fail('method');
  $u = need_user();
  $x = one('SELECT * FROM assignments WHERE id = ?', [(int)in('assignment_id')]); if (!$x) fail('not_found', 404);
  class_for_member((int)$x['class_id'], $u);
  $final = (bool)in('final');
  $cur = one('SELECT status FROM submissions WHERE assignment_id = ? AND user_id = ?', [$x['id'], $u['id']]);
  $open = !$x['closed'] && (!$x['due_at'] || strtotime($x['due_at']) + 30 > time());
  $ex = one('SELECT exam_deadline, ended_reason, exam_started_at FROM submissions WHERE assignment_id = ? AND user_id = ?', [$x['id'], $u['id']]);
  $session = $x['mode'] === 'exam' || $x['delivery'] === 'live' || $x['duration_min'];
  if ($session && (!$ex || !$ex['exam_started_at'])) fail('not_started', 409);
  if ($ex && $ex['exam_deadline'] && strtotime($ex['exam_deadline']) + 30 < time()) $open = false; // 30 s grace for the automatic submission
  if ($ex && $ex['ended_reason'] && $x['mode'] === 'exam' && !$final) fail('ended', 409);
  if (!$open) fail('closed', 409);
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
  if ($final) q("UPDATE submissions SET live_state = 'submitted', ended_reason = COALESCE(ended_reason, ?) WHERE assignment_id = ? AND user_id = ?", [str('reason', 24), $x['id'], $u['id']]);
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
  // one multi-row INSERT per batch: far cheaper than a statement per event under load
  $vals = []; $args = [];
  foreach ($events as $e) {
    if (!is_array($e) || empty($e['e'])) continue;
    $d = isset($e['d']) ? json_encode($e['d'], JSON_UNESCAPED_UNICODE) : null; if ($d !== null && strlen($d) > 60000) $d = substr($d, 0, 60000);
    $vals[] = '(?,?,?,?,?,?,?)';
    array_push($args, $uid, isset($e['c']) ? (int)$e['c'] : null, isset($e['a']) ? (int)$e['a'] : null, $sess, substr(preg_replace('/[^a-z0-9_]/', '', (string)$e['e']), 0, 40), $d, isset($e['t']) ? (int)$e['t'] : null);
  }
  if ($vals) q('INSERT INTO activity_log (user_id, class_id, assignment_id, session_key, event, data, client_ts) VALUES ' . implode(',', $vals), $args);
  reply(['ok' => true]);
}

// ---------- timed exams and live monitoring ----------
case 'exam_start': { // starts this student's clock once; repeated calls return the same deadline
  if (!$post) fail('method');
  $u = need_user();
  $x = one('SELECT * FROM assignments WHERE id = ?', [(int)in('assignment_id')]); if (!$x) fail('not_found', 404);
  class_for_member((int)$x['class_id'], $u);
  if ($x['closed'] || ($x['opens_at'] && strtotime($x['opens_at']) > time())) fail('closed', 409);
  q('INSERT IGNORE INTO submissions (assignment_id, user_id) VALUES (?, ?)', [$x['id'], $u['id']]);
  $s0 = one('SELECT exam_started_at, exam_deadline, status FROM submissions WHERE assignment_id = ? AND user_id = ?', [$x['id'], $u['id']]);
  if (!$s0['exam_started_at']) {
    $end = $x['duration_min'] ? time() + 60 * (int)$x['duration_min'] : null;
    if ($x['due_at']) $end = $end ? min($end, strtotime($x['due_at'])) : strtotime($x['due_at']);
    q("UPDATE submissions SET exam_started_at = NOW(), exam_deadline = ?, live_state = 'active', last_seen_at = NOW() WHERE assignment_id = ? AND user_id = ?",
      [$end ? date('Y-m-d H:i:s', $end) : null, $x['id'], $u['id']]);
    $s0 = one('SELECT exam_started_at, exam_deadline, status FROM submissions WHERE assignment_id = ? AND user_id = ?', [$x['id'], $u['id']]);
  }
  reply(['started_at' => $s0['exam_started_at'], 'deadline' => $s0['exam_deadline'], 'deadline_ms' => $s0['exam_deadline'] ? strtotime($s0['exam_deadline']) * 1000 : null,
         'server_ms' => (int)round(microtime(true) * 1000), 'status' => $s0['status']]);
}

case 'heartbeat': { // every 20 s during an exam: presence, focus and screen-leave count
  if (!$post) fail('method');
  $u = need_user();
  $x = one('SELECT id, mode, leave_policy, max_leaves, closed FROM assignments WHERE id = ?', [(int)in('assignment_id')]); if (!$x) fail('not_found', 404);
  $st = in('state') === 'away' ? 'away' : 'active';
  $leaves = max(0, min(1000, (int)in('leaves', 0)));
  $row = one('SELECT status, leave_count, exam_deadline, ended_reason FROM submissions WHERE assignment_id = ? AND user_id = ?', [$x['id'], $u['id']]);
  if (!$row) fail('not_started', 409);
  $leaves = max($leaves, (int)$row['leave_count']);
  $end = null;
  if ($row['status'] === 'started' && !$row['ended_reason']) {
    if ($x['closed']) $end = 'teacher';
    elseif ($row['exam_deadline'] && strtotime($row['exam_deadline']) <= time()) $end = 'time_up';
    elseif ($x['leave_policy'] === 'end' && $leaves > (int)$x['max_leaves']) $end = 'left_screen';
  } else $end = $row['ended_reason'] ?: ($row['status'] !== 'started' ? 'submitted' : null);
  q('UPDATE submissions SET last_seen_at = NOW(), live_state = ?, leave_count = ?, ended_reason = COALESCE(ended_reason, ?) WHERE assignment_id = ? AND user_id = ?',
    [$row['status'] !== 'started' ? 'submitted' : ($end && $end !== 'submitted' ? 'ended' : $st), $leaves, $end && $end !== 'submitted' ? $end : null, $x['id'], $u['id']]);
  reply(['end' => $end, 'server_ms' => (int)round(microtime(true) * 1000), 'deadline_ms' => $row['exam_deadline'] ? strtotime($row['exam_deadline']) * 1000 : null]);
}

case 'snapshot': { // camera image during a proctored exam, JPEG as a data URL
  if (!$post) fail('method');
  $u = need_user();
  $x = one("SELECT id FROM assignments WHERE id = ? AND camera = 'required'", [(int)in('assignment_id')]); if (!$x) fail('not_found', 404);
  $last = one('SELECT created_at FROM proctor_snapshots WHERE assignment_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1', [$x['id'], $u['id']]);
  if ($last && strtotime($last['created_at']) > time() - 15) fail('too_fast', 429);
  $raw = (string)in('image', '');
  if (!preg_match('#^data:image/jpeg;base64,([A-Za-z0-9+/=]+)$#', $raw, $m)) fail('bad_image');
  $bin = base64_decode($m[1], true);
  if ($bin === false || strlen($bin) > 250000 || substr($bin, 0, 3) !== "\xFF\xD8\xFF") fail('bad_image');
  $dir = storage_dir('proctor/' . $x['id']); $name = 'u' . $u['id'] . '_' . date('Ymd_His') . '_' . bin2hex(random_bytes(3)) . '.jpg';
  file_put_contents("$dir/$name", $bin);
  q('INSERT INTO proctor_snapshots (assignment_id, user_id, file, bytes) VALUES (?,?,?,?)', [$x['id'], $u['id'], 'proctor/' . $x['id'] . '/' . $name, strlen($bin)]);
  q('UPDATE submissions SET snapshot_count = snapshot_count + 1, last_seen_at = NOW() WHERE assignment_id = ? AND user_id = ?', [$x['id'], $u['id']]);
  reply(['ok' => true]);
}

case 'snapshot_image': { // teachers of the class only
  $u = need_teacher();
  $sn = one('SELECT s.*, a.class_id FROM proctor_snapshots s JOIN assignments a ON a.id = s.assignment_id WHERE s.id = ?', [(int)in('id')]); if (!$sn) fail('not_found', 404);
  class_for_teacher((int)$sn['class_id'], $u);
  send_file($sn['file'], 'image/jpeg');
}

case 'monitor': { // teacher's live view of a running assignment
  $u = need_teacher();
  $x = one('SELECT * FROM assignments WHERE id = ?', [(int)in('assignment_id')]); if (!$x) fail('not_found', 404);
  $c = class_for_teacher((int)$x['class_id'], $u);
  $rows = all("SELECT u.id AS user_id, u.name, u.student_no, s.status, s.live_state, s.leave_count, s.snapshot_count, s.ended_reason,
               s.exam_started_at, s.exam_deadline, UNIX_TIMESTAMP(s.exam_deadline) * 1000 AS deadline_ms, TIMESTAMPDIFF(SECOND, s.last_seen_at, NOW()) AS seen_ago,
               (SELECT id FROM proctor_snapshots p WHERE p.assignment_id = ? AND p.user_id = u.id ORDER BY p.id DESC LIMIT 1) AS last_snapshot
               FROM class_members m JOIN users u ON u.id = m.user_id
               LEFT JOIN submissions s ON s.user_id = u.id AND s.assignment_id = ?
               WHERE m.class_id = ? AND m.role = 'student' ORDER BY u.name", [$x['id'], $x['id'], $c['id']]);
  reply(['assignment' => $x, 'rows' => $rows, 'server_ms' => (int)round(microtime(true) * 1000)]);
}

case 'snapshots': { // every image of one student in one assignment
  $u = need_teacher();
  $x = one('SELECT * FROM assignments WHERE id = ?', [(int)in('assignment_id')]); if (!$x) fail('not_found', 404);
  class_for_teacher((int)$x['class_id'], $u);
  reply(['snapshots' => all('SELECT id, created_at FROM proctor_snapshots WHERE assignment_id = ? AND user_id = ? ORDER BY id', [$x['id'], (int)in('user_id')])]);
}

// ---------- feedback from any page ----------
case 'feedback': {
  if (!$post) fail('method');
  $n = one('SELECT COUNT(*) n FROM feedback WHERE ip_hash = ? AND created_at > (NOW() - INTERVAL 1 HOUR)', [ip_hash()]);
  if (($n['n'] ?? 0) >= 10) fail('too_many', 429);
  $msg = str('message', 5000, true); $u = me();
  $file = null; $img = (string)in('screenshot', '');
  if ($img !== '') {
    if (!preg_match('#^data:image/(jpeg|png);base64,([A-Za-z0-9+/=]+)$#', $img, $m)) fail('bad_image');
    $bin = base64_decode($m[2], true);
    if ($bin === false || strlen($bin) > 3000000) fail('too_big', 413);
    $isPng = substr($bin, 0, 8) === "\x89PNG\r\n\x1a\n"; $isJpg = substr($bin, 0, 3) === "\xFF\xD8\xFF";
    if (!$isPng && !$isJpg) fail('bad_image');
    $dir = storage_dir('feedback/' . date('Ym')); $name = date('d_His') . '_' . bin2hex(random_bytes(4)) . ($isPng ? '.png' : '.jpg');
    file_put_contents("$dir/$name", $bin); $file = 'feedback/' . date('Ym') . '/' . $name;
  }
  $kind = in('kind'); if (!in_array($kind, ['bug', 'idea', 'question', 'other'], true)) $kind = 'bug';
  $email = strtolower((string)str('email', 190)); if ($email && !filter_var($email, FILTER_VALIDATE_EMAIL)) $email = null;
  q('INSERT INTO feedback (user_id, email, kind, message, page, screenshot, context, ip_hash) VALUES (?,?,?,?,?,?,?,?)',
    [$u['id'] ?? null, $email ?: ($u['email'] ?? null), $kind, $msg, str('page', 255), $file, mb_substr(json_encode(in('context', new stdClass()), JSON_UNESCAPED_UNICODE), 0, 4000), ip_hash()]);
  reply(['ok' => true, 'id' => (int)db()->lastInsertId()]);
}

case 'feedback_list': {
  $u = need_user(); if ($u['role'] !== 'admin') fail('admins_only', 403);
  $st = in('status'); $args = []; $where = '';
  if (in_array($st, ['new', 'seen', 'done'], true)) { $where = 'WHERE f.status = ?'; $args[] = $st; }
  reply(['items' => all("SELECT f.id, f.kind, f.message, f.page, f.screenshot IS NOT NULL AS has_image, f.context, f.status, f.created_at, COALESCE(u.name, '') AS name, COALESCE(f.email, u.email) AS email
                         FROM feedback f LEFT JOIN users u ON u.id = f.user_id $where ORDER BY f.id DESC LIMIT 300", $args)]);
}
case 'feedback_image': {
  $u = need_user(); if ($u['role'] !== 'admin') fail('admins_only', 403);
  $f = one('SELECT screenshot FROM feedback WHERE id = ?', [(int)in('id')]); if (!$f || !$f['screenshot']) fail('not_found', 404);
  send_file($f['screenshot'], str_ends_with($f['screenshot'], '.png') ? 'image/png' : 'image/jpeg');
}
case 'feedback_update': {
  if (!$post) fail('method');
  $u = need_user(); if ($u['role'] !== 'admin') fail('admins_only', 403);
  $st = in('status'); if (!in_array($st, ['new', 'seen', 'done'], true)) fail('bad_status');
  q('UPDATE feedback SET status = ? WHERE id = ?', [$st, (int)in('id')]);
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
