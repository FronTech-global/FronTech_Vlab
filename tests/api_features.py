"""API checks for password reset, timed/live exams, heartbeat, snapshots and feedback.
Run against a local server:  python3 tests/api_features.py http://127.0.0.1:8099/  /tmp/mailbox.txt"""
import base64, json, re, sys, time, requests
B = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8099/').rstrip('/') + '/api/'
MAILBOX = sys.argv[2] if len(sys.argv) > 2 else '/tmp/mailbox.txt'
ok = fail = 0
def check(name, cond, extra=''):
    global ok, fail
    ok, fail = (ok + 1, fail) if cond else (ok, fail + 1)
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra else ''))
class C:
    def __init__(s): s.s = requests.Session(); s.csrf = s.s.get(B + '?a=me').json()['csrf']
    def get(s, a, **q): r = s.s.get(B, params={'a': a, **q}); return r.status_code, r.json() if 'json' in r.headers.get('content-type', '') else r.content
    def post(s, a, **b): r = s.s.post(B + '?a=' + a, json=b, headers={'X-CSRF': s.csrf}); j = r.json(); s.csrf = j.get('csrf', s.csrf); return r.status_code, j
u = str(int(time.time()))
T = C(); st, r = T.post('register', name='Dr. Nasrin', email=f't{u}@uni.test', password='teach12345', role='teacher', institution='DU', consent=1); check('teacher registers', st == 200, st)
st, r = T.post('class_create', name='EEE Lab', section='B'); cid = r['id']; code = r['join_code']
S = C(); st, r = S.post('register', name='Rafi', email=f's{u}@st.test', password='stud12345', role='student', student_no='1', consent=1)
st, r = S.post('class_join', code=code); check('student joins', st == 200, r)
# password reset
open(MAILBOX, 'a').close(); before = open(MAILBOX, 'rb').read()
Anon = C(); st, r = Anon.post('forgot_password', email=f's{u}@st.test', lang='bn'); check('forgot: ok reply', st == 200 and r.get('ok'))
st2, r2 = Anon.post('forgot_password', email='nobody@x.test', lang='en'); check('forgot: same reply for unknown email', st2 == 200 and r2.get('ok'))
time.sleep(1)
import email as _em
raw = open(MAILBOX, 'rb').read()[len(before):].split(b'\n=====\n')[0]
mail = ''.join(p.get_payload(decode=True).decode('utf-8', 'replace') for p in _em.message_from_bytes(raw).walk() if not p.is_multipart())
m = re.search(r'#reset-([a-f0-9]{64})', mail); check('reset email delivered with link', bool(m))
if m:
    st, r = Anon.post('reset_password', token=m.group(1), password='newpass123'); check('reset sets password and logs in', st == 200 and r['user']['email'] == f's{u}@st.test')
    st, r = C().post('reset_password', token=m.group(1), password='again12345'); check('reset token is single-use', st >= 400 and r.get('error') == 'bad_token', r)
    st, r = C().post('login', email=f's{u}@st.test', password='newpass123'); check('login with new password', st == 200)
    S = C(); S.post('login', email=f's{u}@st.test', password='newpass123')
# live timed exam
st, r = T.post('assignment_create', class_id=cid, title='Live quiz', kind='experiment', experiment_id='e1', mode='exam', delivery='live', duration_min=1, leave_policy='end', max_leaves=1, camera='required', fullscreen=1)
aid = r.get('id'); check('teacher creates live exam', st == 200, r)
st, r = T.post('assignment_create', class_id=cid, title='Bad', kind='experiment', experiment_id='e1', mode='exam', delivery='live'); check('live exam without duration refused', r.get('error') == 'duration_required', r)
st, r = S.post('submit', assignment_id=aid, values={}, final=False); check('submit before start refused', r.get('error') == 'not_started', r)
st, r = S.post('exam_start', assignment_id=aid); check('exam_start', st == 200 and r.get('deadline_ms'), r)
d1 = r.get('deadline_ms'); st, r = S.post('exam_start', assignment_id=aid); check('exam_start idempotent', r.get('deadline_ms') == d1)
st, r = S.post('heartbeat', assignment_id=aid, leaves=0); check('heartbeat running', st == 200 and not r.get('end'), r)
jpg = 'data:image/jpeg;base64,' + base64.b64encode(b'\xff\xd8\xff\xe0' + b'0' * 2000).decode()
st, r = S.post('snapshot', assignment_id=aid, image=jpg); check('camera snapshot stored', st == 200, r)
st, r = S.post('snapshot', assignment_id=aid, image=jpg); check('snapshot rate limit', st == 429, st)
st, r = S.post('snapshot', assignment_id=aid, image='data:image/jpeg;base64,' + base64.b64encode(b'<?php echo 1;').decode()); check('non-JPEG snapshot refused', st >= 400)
st, r = S.post('heartbeat', assignment_id=aid, leaves=2); check('too many screen leaves ends exam', r.get('end') == 'left_screen', r)
st, r = T.get('monitor', assignment_id=aid); row = (r.get('rows') or [{}])[0] if isinstance(r, dict) else {}
check('teacher monitor sees student', st == 200 and int(row.get('leave_count') or 0) >= 2, row)
st, r = S.get('monitor', assignment_id=aid); check('student cannot open monitor', st == 403)
st, r = T.get('snapshots', assignment_id=aid, user_id=row.get('user_id')); check('teacher lists snapshots', st == 200 and len(r.get('snapshots', [])) == 1, r)
if st == 200 and r.get('snapshots'):
    sid = r['snapshots'][0]['id']; st, img = T.get('snapshot_image', id=sid); check('teacher views snapshot', st == 200 and img[:2] == b'\xff\xd8')
    st, img = S.get('snapshot_image', id=sid); check('student cannot view snapshot', st == 403)
# deadline assignment that has closed
st, r = T.post('assignment_create', class_id=cid, title='Closed lab', kind='experiment', experiment_id='e1', mode='practice', delivery='deadline', due_at='2020-01-01T10:00')
a2 = r.get('id')
st, r = S.post('submit', assignment_id=a2, values={'x': 1}, final=True); check('submission after deadline refused', st >= 400, r)
st, r = T.post('assignment_create', class_id=cid, title='Future lab', kind='experiment', experiment_id='e1', mode='practice', opens_at='2099-01-01T10:00')
a3 = r.get('id')
st, r = S.get('assignment', id=a3); check('not-yet-open assignment hidden from student', st == 403 and r.get('error') == 'not_open_yet', r)
# feedback
png = 'data:image/png;base64,' + base64.b64encode(b'\x89PNG\r\n\x1a\n' + b'0' * 500).decode()
st, r = C().post('feedback', kind='bug', message='Scope trace jumps when I change V/div', email='a@b.test', screenshot=png, context={'url': '#lab'}); check('anonymous feedback with screenshot', st == 200, r)
st, r = C().post('feedback', kind='bug', message='x', screenshot='data:image/png;base64,' + base64.b64encode(b'GIF89a').decode()); check('fake image refused', st >= 400, r)
st, r = T.get('feedback_list'); check('teacher cannot read feedback list', st == 403)
print(f'\n{ok} passed, {fail} failed'); sys.exit(1 if fail else 0)
