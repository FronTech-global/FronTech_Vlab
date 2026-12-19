# Load test: 1,000 students in one live exam

Run on 19 Dec 2026 with `tools/loadtest.py` (1000 students, 60 s of exam traffic).

**Server:** Apache 2.4, event MPM, PHP 8.3 FPM (24 workers), MariaDB 10.11, on **2 CPU cores**.
The load generator ran on the **same 2 cores**, so the server had less than the full machine; real numbers on a
dedicated server will be better, numbers on a busy shared host can be worse.
This is the usual modern cPanel setup (EasyApache 4 with PHP-FPM, or LiteSpeed). The old "prefork + mod_php"
setup failed this test (hundreds of timeouts on page load), so ask the host to confirm PHP-FPM or LiteSpeed.

```

1. 1000 browsers open the page at the same moment (15000 files) — finished in 5.4 s
  request       count  errors   p50 ms   p95 ms   p99 ms   max ms
  static        15000       0       33     1583     1865     2918

2. 1000 students log in at the same moment — finished in 29.0 s
  request       count  errors   p50 ms   p95 ms   p99 ms   max ms
  me             1000       0     4141     9732     9781    10102
  login          1000       0    11676    18378    18980    19056

3. 1000 students press "Start exam" at the same moment — finished in 2.1 s
  request       count  errors   p50 ms   p95 ms   p99 ms   max ms
  exam_start     1000       0      824     1426     1503     1537
  assignment     1000       0      885     1205     1359     1404

4. 1000 students working in the exam for 60 s — 8987 requests, 149 per second
  request       count  errors   p50 ms   p95 ms   p99 ms   max ms
  log            3994       0        4       11       19       37
  heartbeat      2995       0        4       11       21       34
  autosave       1998       0        5       14       22       42

5. 1000 students submit at the same moment — finished in 1.3 s
  request       count  errors   p50 ms   p95 ms   p99 ms   max ms
  final_submit   1000       0      614      959     1011     1051

submitted rows in database: 1000 | log rows: 31952
```

## What it means

- **During the exam** (heartbeat every 20 s, autosave every 30 s, activity log every 15 s per student) the server
  answered 149 requests per second with p95 under 15 ms and no errors. This is the part that runs for the whole exam.
- **Start and submit bursts** (all 1,000 pressing the button in the same second) finish in about 1–2 seconds.
- **1,000 logins in the same second** take about 29 s to clear: checking a password is deliberately slow (bcrypt),
  about 60 ms of CPU each. Sessions last 30 days, so students who signed in earlier skip this. Tell students to
  sign in 10 minutes before the exam.
- **Page load burst:** 15,000 files in 5.4 s straight from the server. With Cloudflare (free plan) in front,
  static files come from Cloudflare's cache and this load disappears from the server.

## Before a big exam

1. Put the site behind Cloudflare (free): DNS proxied, SSL "Full (strict)". Leave /api/ uncached (the API already
   sends `Cache-Control: no-store`).
2. Ask the host: PHP-FPM or LiteSpeed (not prefork/mod_php), at least 20 PHP processes ("entry processes" on CloudLinux),
   MySQL max_connections at least 100.
3. Students sign in before the exam starts.
4. Camera snapshots: one JPEG (about 20–40 KB) per student per minute = 1,000 files a minute for a 1,000-student
   exam. Check the disk quota, or keep camera exams to the classes that need them.

Re-run: `python3 tools/loadtest.py setup 1000 > /tmp/loadmeta.json && python3 tools/loadtest.py run 1000 60 https://your-staging-site/`
(only against a test database: `setup` writes users straight into it).
