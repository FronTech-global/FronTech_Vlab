"""Load test: N students in one live exam at the same time.
Phases: (1) N browsers load the page and its scripts at once, (2) N log in at once,
(3) N start the exam at once, (4) steady exam traffic for D seconds
(heartbeat every 20 s, autosave every 30 s, activity log every 15 s), (5) all N submit at once.
Prepare users first:  python3 tools/loadtest.py setup N   (writes straight to the test database)
Run:                  python3 tools/loadtest.py run N D BASE_URL"""
import asyncio, json, os, random, statistics, subprocess, sys, time
import aiohttp

def sql(q):
    return subprocess.run(['mysql', '-uroot', 'lgtest', '-N', '-e', q], capture_output=True, text=True, check=True).stdout.strip()

def setup(n):
    h = subprocess.check_output(['php', '-r', 'echo password_hash("load12345", PASSWORD_DEFAULT);'], text=True)
    sql("DELETE FROM users WHERE email LIKE 'load%@load.test'")
    sql(f"INSERT INTO users (name, email, password_hash, role, institution, consent_at) VALUES ('Load Teacher','loadt@load.test','{h}','teacher','LT',NOW())")
    tid = sql("SELECT id FROM users WHERE email='loadt@load.test'")
    rows = ','.join(f"('Student {i}','load{i}@load.test','{h}','student','LT',NOW())" for i in range(n))
    sql(f"INSERT INTO users (name, email, password_hash, role, institution, consent_at) VALUES {rows}")
    sql(f"INSERT INTO classrooms (teacher_id, name, join_code) VALUES ({tid}, 'Load class', 'load{random.randint(100,999)}')")
    cid = sql(f"SELECT MAX(id) FROM classrooms WHERE teacher_id={tid}")
    sql(f"INSERT INTO class_members (class_id, user_id, role) SELECT {cid}, id, 'student' FROM users WHERE email LIKE 'load%@load.test' AND role='student'")
    sql(f"INSERT INTO assignments (class_id, title, kind, experiment_id, mode, delivery, duration_min, leave_policy, max_leaves, camera, fullscreen, seed, created_by) VALUES ({cid}, 'Load exam', 'experiment', 'e1', 'exam', 'live', 60, 'track', 2, 'off', 0, 'loadseed01', {tid})")
    print(json.dumps({'class': int(cid), 'assignment': int(sql(f'SELECT MAX(id) FROM assignments WHERE class_id={cid}'))}))

class Stats:
    def __init__(s): s.t = {}; s.err = {}
    def add(s, k, dt, ok, why=''):
        s.t.setdefault(k, []).append(dt)
        if not ok: s.err.setdefault(k, {}); s.err[k][why] = s.err[k].get(why, 0) + 1
    def report(s, title):
        print(f'\n{title}')
        print(f"  {'request':<12}{'count':>7}{'errors':>8}{'p50 ms':>9}{'p95 ms':>9}{'p99 ms':>9}{'max ms':>9}")
        for k, v in s.t.items():
            v = sorted(v); q = lambda p: v[min(len(v) - 1, int(p * len(v)))] * 1000
            e = sum(s.err.get(k, {}).values())
            print(f"  {k:<12}{len(v):>7}{e:>8}{q(.5):>9.0f}{q(.95):>9.0f}{q(.99):>9.0f}{v[-1]*1000:>9.0f}" + (f"   {s.err[k]}" if e else ''))
        s.t, s.err = {}, {}

async def call(sess, st, name, method, url, **kw):
    t0 = time.perf_counter()
    for attempt in (1, 2):  # like a browser: one silent retry when a kept-alive connection was already closed by the server
        try:
            async with sess.request(method, url, **kw) as r:
                body = await r.read(); ok = r.status == 200
                st.add(name, time.perf_counter() - t0, ok, str(r.status)); return r.status, body
        except aiohttp.ServerDisconnectedError as e:
            if attempt == 2: st.add(name, time.perf_counter() - t0, False, type(e).__name__); return 0, b''
        except Exception as e:
            st.add(name, time.perf_counter() - t0, False, type(e).__name__); return 0, b''

async def run(n, dur, base):
    base = base.rstrip('/') + '/'; api = base + 'api/'
    meta = json.loads(open('/tmp/loadmeta.json').read()); aid = meta['assignment']
    hdr = {'X-Forwarded-Proto': 'https'}
    conn = aiohttp.TCPConnector(limit=0)
    timeout = aiohttp.ClientTimeout(total=60)
    st = Stats()
    statics = ['', 'js/config.js', 'js/engine.js', 'js/i18n.js', 'js/draw.js', 'js/scope.js', 'js/editor.js', 'js/experiments.js', 'js/robot.js', 'js/api.js', 'js/logger.js', 'js/portal.js', 'js/exam.js', 'js/feedback.js', 'js/app.js']
    users = []
    async with aiohttp.ClientSession(connector=conn, timeout=timeout, headers=hdr) as root:
        # 1. page load burst
        async def load_page(i):
            for s in statics: await call(root, st, 'static', 'GET', base + s)
        t = time.perf_counter(); await asyncio.gather(*(load_page(i) for i in range(n))); el = time.perf_counter() - t
        st.report(f'1. {n} browsers open the page at the same moment ({n * len(statics)} files) — finished in {el:.1f} s')
        # 2. login burst
        async def login(i):
            s = aiohttp.ClientSession(connector=aiohttp.TCPConnector(limit=4), timeout=timeout, headers=hdr, cookie_jar=aiohttp.CookieJar(unsafe=True, treat_as_secure_origin=[base.rstrip('/')]))
            _, b = await call(s, st, 'me', 'GET', api + '?a=me'); csrf = json.loads(b or b'{}').get('csrf', '')
            code, b = await call(s, st, 'login', 'POST', api + '?a=login', json={'email': f'load{i}@load.test', 'password': 'load12345'}, headers={'X-CSRF': csrf})
            j = json.loads(b or b'{}'); users.append([s, j.get('csrf', csrf), i])
        t = time.perf_counter(); await asyncio.gather(*(login(i) for i in range(n))); el = time.perf_counter() - t
        st.report(f'2. {n} students log in at the same moment — finished in {el:.1f} s')
        # 3. exam start burst
        async def start(u):
            code, b = await call(u[0], st, 'exam_start', 'POST', api + '?a=exam_start', json={'assignment_id': aid}, headers={'X-CSRF': u[1]})
            await call(u[0], st, 'assignment', 'GET', api + f'?a=assignment&id={aid}')
        t = time.perf_counter(); await asyncio.gather(*(start(u) for u in users)); el = time.perf_counter() - t
        st.report(f'3. {n} students press "Start exam" at the same moment — finished in {el:.1f} s')
        # 4. steady exam traffic
        stop = time.time() + dur
        async def student(u):
            s, csrf, i = u; nh = time.time() + random.uniform(0, 20); ns = time.time() + random.uniform(0, 30); nl = time.time() + random.uniform(0, 15)
            while time.time() < stop:
                now = time.time()
                if now >= nh: await call(s, st, 'heartbeat', 'POST', api + '?a=heartbeat', json={'assignment_id': aid, 'state': 'active', 'leaves': 0}, headers={'X-CSRF': csrf}); nh += 20
                if now >= ns: await call(s, st, 'autosave', 'POST', api + '?a=submit', json={'assignment_id': aid, 'values': {'I': f'{random.random():.3f}', 'V2': '3.2'}, 'attempts': {}, 'final': False}, headers={'X-CSRF': csrf}); ns += 30
                if now >= nl:
                    ev = [{'e': random.choice(['place', 'wire', 'run', 'probe', 'knob']), 'd': {'x': random.randint(0, 900)}, 't': int(now * 1000), 'a': aid} for _ in range(8)]
                    await call(s, st, 'log', 'POST', api + '?a=log', json={'csrf': csrf, 'session': f'sess{i:08d}', 'events': ev}, headers={'X-CSRF': csrf}); nl += 15
                await asyncio.sleep(0.2)
        t = time.perf_counter(); await asyncio.gather(*(student(u) for u in users)); el = time.perf_counter() - t
        total = sum(len(v) for v in st.t.values())
        st.report(f'4. {n} students working in the exam for {dur} s — {total} requests, {total / el:.0f} per second')
        # 5. everyone submits at the last second
        async def fin(u):
            await call(u[0], st, 'final_submit', 'POST', api + '?a=submit', json={'assignment_id': aid, 'values': {'I': '0.5', 'V2': '3.2'}, 'attempts': {}, 'final': True}, headers={'X-CSRF': u[1]})
        t = time.perf_counter(); await asyncio.gather(*(fin(u) for u in users)); el = time.perf_counter() - t
        st.report(f'5. {n} students submit at the same moment — finished in {el:.1f} s')
        for u in users: await u[0].close()
    print('\nsubmitted rows in database:', sql(f"SELECT COUNT(*) FROM submissions WHERE assignment_id={aid} AND status<>'started'"), '| log rows:', sql(f'SELECT COUNT(*) FROM activity_log WHERE assignment_id={aid}'))

if __name__ == '__main__':
    if sys.argv[1] == 'setup':
        out = setup(int(sys.argv[2]))
    else:
        asyncio.run(run(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]))
