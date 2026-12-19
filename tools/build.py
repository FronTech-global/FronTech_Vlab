"""Builds the folder that is uploaded to the server.
Copies public/ to dist/, leaves out secrets and runtime data, and stamps the version into
script and style URLs (?v=...) so every browser picks up new code right after a deploy.
python3 tools/build.py [version]"""
import json, os, re, shutil, subprocess, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, 'public'), os.path.join(ROOT, 'dist')
base = open(os.path.join(ROOT, 'VERSION')).read().strip()
try: sha = subprocess.check_output(['git', '-C', ROOT, 'rev-parse', '--short', 'HEAD'], text=True).strip()
except Exception: sha = 'local'
version = sys.argv[1] if len(sys.argv) > 1 else f'{base}+{sha}'
SKIP = {os.path.join('api', 'config.php')}
shutil.rmtree(OUT, ignore_errors=True)
for d, dirs, files in os.walk(SRC):
    rel = os.path.relpath(d, SRC)
    if rel.replace(os.sep, '/').startswith('api/storage'):
        dirs[:] = []; files = [f for f in files if f in ('.htaccess', '.gitkeep')]
    os.makedirs(os.path.join(OUT, rel), exist_ok=True)
    for f in files:
        r = os.path.normpath(os.path.join(rel, f))
        if r in SKIP or f.endswith(('.map', '.DS_Store')): continue
        shutil.copy2(os.path.join(d, f), os.path.join(OUT, r))
tag = re.sub(r'[^0-9A-Za-z.-]', '-', version)
for page in ('index.html', 'privacy.html'):
    p = os.path.join(OUT, page)
    if not os.path.exists(p): continue
    s = open(p, encoding='utf-8').read()
    s = re.sub(r'((?:src|href)="(?:js|vendor|css)/[^"?]+\.(?:js|css))"', lambda m: f'{m.group(1)}?v={tag}"', s)
    open(p, 'w', encoding='utf-8').write(s)
json.dump({'version': version, 'built': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}, open(os.path.join(OUT, 'version.json'), 'w'))
print(f'built dist/ version {version}')
