<?php
/* Admin only: download the activity log as JSON Lines, for analysis or model training.
   /api/export.php?from=2026-12-01&to=2026-12-31  (dates optional) */
declare(strict_types=1);
require __DIR__ . '/lib.php';
date_default_timezone_set(cfg('timezone', 'Asia/Dhaka'));
start_session();
$u = me(); if (!$u || $u['role'] !== 'admin') fail('admins_only', 403);
$from = $_GET['from'] ?? '2000-01-01'; $to = $_GET['to'] ?? '2100-01-01';
$what = $_GET['what'] ?? 'log';
header('Content-Type: application/x-ndjson; charset=utf-8');
header('Content-Disposition: attachment; filename="vlab-' . preg_replace('/[^a-z]/', '', $what) . '-' . date('Ymd-His') . '.jsonl"');
$sqls = [
  'log' => 'SELECT l.id, l.user_id, u.role, l.class_id, l.assignment_id, l.session_key, l.event, l.data, l.client_ts, l.created_at FROM activity_log l LEFT JOIN users u ON u.id = l.user_id WHERE l.created_at BETWEEN ? AND ? AND l.id > ? ORDER BY l.id LIMIT 5000',
  'submissions' => 'SELECT s.id, s.assignment_id, a.experiment_id, a.mode, s.user_id, s.values_json, s.circuit_json, s.attempts, s.client_score, s.verified_score, s.teacher_score, s.tab_switches, s.status, s.started_at, s.submitted_at FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE s.started_at BETWEEN ? AND ? AND s.id > ? ORDER BY s.id LIMIT 5000',
];
if (!isset($sqls[$what])) fail('bad_what');
$last = 0;
while (true) {
  $rows = all($sqls[$what], [$from, $to . ' 23:59:59', $last]);
  if (!$rows) break;
  foreach ($rows as $r) { echo json_encode($r, JSON_UNESCAPED_UNICODE), "\n"; $last = (int)$r['id']; }
  flush();
}
