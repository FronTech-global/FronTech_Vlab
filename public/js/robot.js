/* Robotics lab: Arduino-style code runs against a simulated two-wheel robot */
(function () {
  const t = k => I18N.t(k);
  const $ = id => document.getElementById(id);
  const AW = 900, AH = 600;      // arena in px, 3 px = 1 cm
  const PXCM = 3;

  // ---------- arenas ----------
  function trackPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(250, 500);
    ctx.lineTo(650, 500);
    ctx.bezierCurveTo(820, 500, 840, 330, 760, 280);
    ctx.bezierCurveTo(690, 235, 640, 300, 560, 250);
    ctx.bezierCurveTo(500, 210, 560, 110, 450, 100);
    ctx.lineTo(250, 100);
    ctx.bezierCurveTo(80, 100, 80, 500, 250, 500);
    ctx.closePath();
  }
  const ARENAS = {
    line: {
      name: { bn: 'লাইন ট্র্যাক', en: 'Line track' }, start: { x: 300, y: 500, th: 0 },
      walls: [], cps: [[450, 500], [760, 280], [450, 100], [130, 300]],
      paint(ctx) { ctx.strokeStyle = '#111'; ctx.lineWidth = 14; ctx.lineJoin = 'round'; trackPath(ctx); ctx.stroke(); }
    },
    obstacle: {
      name: { bn: 'বাধা এড়ানো', en: 'Obstacle room' }, start: { x: 120, y: 300, th: 0 },
      walls: [[0, 0, AW, 12], [0, AH - 12, AW, 12], [0, 0, 12, AH], [AW - 12, 0, 12, AH], [300, 150, 60, 160], [520, 330, 160, 60], [600, 80, 50, 120], [250, 450, 120, 40], [760, 250, 40, 160]],
      cps: [], paint() {}
    },
    free: { name: { bn: 'খোলা মাঠ', en: 'Open floor' }, start: { x: 450, y: 300, th: 0 }, walls: [], cps: [], paint() {} }
  };

  // ---------- examples (Arduino C) ----------
  const EX = {
    blink: { name: { bn: 'LED জ্বলা-নেভা', en: 'Blink LED' }, arena: 'free', code:
`// পিন ১৩-এর LED এক সেকেন্ড পরপর জ্বলবে-নিভবে
void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(13, HIGH);
  Serial.println("LED ON");
  delay(1000);
  digitalWrite(13, LOW);
  Serial.println("LED OFF");
  delay(1000);
}
` },
    square: { name: { bn: 'বর্গাকার পথে চলা', en: 'Drive a square' }, arena: 'free', code:
`// L298N: ENA=5 IN1=7 IN2=8 (বাম মোটর), ENB=6 IN3=9 IN4=10 (ডান মোটর)
int speed = 180;

void motors(int left, int right) {
  digitalWrite(7, left > 0);  digitalWrite(8, left < 0);
  digitalWrite(9, right > 0); digitalWrite(10, right < 0);
  analogWrite(5, abs(left));  analogWrite(6, abs(right));
}

void setup() {
  for (int p = 5; p <= 10; p++) pinMode(p, OUTPUT);
}

void loop() {
  motors(speed, speed);    // সামনে
  delay(1500);
  motors(speed, -speed);   // ডানে ঘোরা
  delay(430);
}
` },
    line: { name: { bn: 'লাইন ফলোয়ার (৩ সেন্সর)', en: 'Line follower (3 sensors)' }, arena: 'line', code:
`// IR সেন্সর: A0 = বাম, A1 = মাঝ, A2 = ডান (কালো লাইনে মান বেশি)
const int THRESHOLD = 500;
int base = 150;

void motors(int left, int right) {
  digitalWrite(7, left > 0);  digitalWrite(8, left < 0);
  digitalWrite(9, right > 0); digitalWrite(10, right < 0);
  analogWrite(5, constrain(abs(left), 0, 255));
  analogWrite(6, constrain(abs(right), 0, 255));
}

void setup() {
  for (int p = 5; p <= 10; p++) pinMode(p, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  bool L = analogRead(A0) > THRESHOLD;
  bool C = analogRead(A1) > THRESHOLD;
  bool R = analogRead(A2) > THRESHOLD;

  if (C && !L && !R)      motors(base, base);        // সোজা
  else if (L)             motors(-60, base);          // বামে ঘোরা
  else if (R)             motors(base, -60);          // ডানে ঘোরা
  else                    motors(90, 90);             // লাইন খুঁজছে
  delay(5);
}
` },
    pid: { name: { bn: 'PID লাইন ফলোয়ার', en: 'PID line follower' }, arena: 'line', code:
`// আনালগ রিডিং দিয়ে PID কন্ট্রোল — Kp, Kd বদলে দেখুন
float Kp = 0.35, Kd = 1.2;
int base = 170;
float lastError = 0;

void motors(int left, int right) {
  digitalWrite(7, left > 0);  digitalWrite(8, left < 0);
  digitalWrite(9, right > 0); digitalWrite(10, right < 0);
  analogWrite(5, constrain(abs(left), 0, 255));
  analogWrite(6, constrain(abs(right), 0, 255));
}

void setup() {
  for (int p = 5; p <= 10; p++) pinMode(p, OUTPUT);
}

void loop() {
  int l = analogRead(A0), c = analogRead(A1), r = analogRead(A2);
  float error = r - l;                 // ডানে বেশি কালো = লাইন ডানে
  float d = error - lastError;
  float turn = Kp * error + Kd * d;
  lastError = error;
  motors(base + turn, base - turn);
  delay(5);
}
` },
    avoid: { name: { bn: 'আলট্রাসনিক দিয়ে বাধা এড়ানো', en: 'Ultrasonic obstacle avoider' }, arena: 'obstacle', code:
`// HC-SR04: TRIG = 11, ECHO = 12
const int TRIG = 11, ECHO = 12;

long distanceCm() {
  digitalWrite(TRIG, LOW);  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long duration = pulseIn(ECHO, HIGH);
  return duration / 58;
}

void motors(int left, int right) {
  digitalWrite(7, left > 0);  digitalWrite(8, left < 0);
  digitalWrite(9, right > 0); digitalWrite(10, right < 0);
  analogWrite(5, abs(left));  analogWrite(6, abs(right));
}

void setup() {
  pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT);
  for (int p = 5; p <= 10; p++) pinMode(p, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  long d = distanceCm();
  Serial.print("Distance: "); Serial.println(d);
  if (d > 0 && d < 25) {
    motors(-150, -150); delay(300);     // পিছনে
    motors(170, -170);  delay(random(300, 600)); // ঘুরে যাও
  } else {
    motors(180, 180);
  }
  delay(60);
}
` }
  };

  // ---------- C -> JS translation ----------
  const TY = '(?:unsigned\\s+long|unsigned\\s+int|unsigned\\s+char|long\\s+long|int|long|short|float|double|bool|boolean|byte|char|String|word|size_t|u?int(?:8|16|32)_t)';
  function matchParen(s, i) { let d = 0; for (let k = i; k < s.length; k++) { if (s[k] === '(') d++; else if (s[k] === ')') { d--; if (d === 0) return k; } } return -1; }
  function splitTop(s, ch) { const out = []; let d = 0, last = 0; for (let k = 0; k < s.length; k++) { const c = s[k]; if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (c === ch && d === 0) { out.push(s.slice(last, k)); last = k + 1; } } out.push(s.slice(last)); return out; }
  function translate(src) {
    let s = src.replace(/\r/g, '');
    s = s.replace(/^\s*#include.*$/gm, '');
    s = s.replace(/^\s*#define\s+(\w+)\s+(.+)$/gm, 'const $1 = $2;');
    s = s.replace(new RegExp('^\\s*(?:static\\s+)?(?:void|' + TY + ')\\s+\\w+\\s*\\([^)]*\\)\\s*;', 'gm'), ''); // prototypes
    // integer-typed functions: make their return values whole numbers, as in C
    const INTY = /^(?:unsigned\s+long|unsigned\s+int|unsigned\s+char|long\s+long|int|long|short|byte|word|size_t|u?int(?:8|16|32)_t)$/;
    s = s.replace(new RegExp('\\b(?:static\\s+)?(void|' + TY + ')\\s+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*\\{', 'g'), (m, ty, name, params) => {
      const ps = params.trim() === '' || params.trim() === 'void' ? '' : params.split(',').map(p => (p.trim().match(/([A-Za-z_]\w*)\s*(?:\[\s*\])?\s*$/) || [, ''])[1]).join(', ');
      return `function ${name}(${ps}) {` + (INTY.test(ty.replace(/\s+/g, ' ')) ? '/*INT*/' : '');
    });
    // inside /*INT*/ functions wrap return values
    let k2 = 0;
    while ((k2 = s.indexOf('{/*INT*/', k2)) >= 0) {
      let d = 0, e2 = k2;
      for (; e2 < s.length; e2++) { if (s[e2] === '{') d++; else if (s[e2] === '}') { d--; if (d === 0) break; } }
      const body = s.slice(k2, e2).replace('/*INT*/', '').replace(/\breturn\s+([^;]+);/g, 'return __int($1);');
      s = s.slice(0, k2) + body + s.slice(e2); k2 += 1;
    }
    // single integer declarations with an initialiser: int x = a / b;  ->  let x = __int(a / b);
    s = s.replace(new RegExp('\\b(?:static\\s+)?(?:const\\s+)?(unsigned\\s+long|unsigned\\s+int|long|int|short|byte|word|u?int(?:8|16|32)_t)\\s+([A-Za-z_]\\w*)\\s*=\\s*([^;,]+);', 'g'), (m, ty, n, ex) => `${/const/.test(m) ? 'const' : 'let'} ${n} = __int(${ex});`);
    s = s.replace(new RegExp('\\b(?:static\\s+)?(?:const\\s+)?' + TY + '\\s+([A-Za-z_]\\w*)\\s*\\[[^\\]]*\\]\\s*=\\s*\\{([^}]*)\\}', 'g'), 'let $1 = [$2]');
    s = s.replace(new RegExp('\\b(?:static\\s+)?' + TY + '\\s+([A-Za-z_]\\w*)\\s*\\[([^\\]]+)\\]\\s*;', 'g'), 'let $1 = new Array($2).fill(0);');
    s = s.replace(new RegExp('\\b(?:static\\s+)?const\\s+' + TY + '\\s+', 'g'), 'const ');
    s = s.replace(new RegExp('\\(\\s*' + TY + '\\s*\\)', 'g'), '');
    s = s.replace(new RegExp('\\b(?:static\\s+)?(?:volatile\\s+)?' + TY + '\\s+(?=[A-Za-z_]\\w*\\s*(?:=|;|,|\\)))', 'g'), 'let ');
    // loop guards so a runaway loop cannot freeze the page
    let out = '', i = 0;
    const re = /\b(while|for)\s*\(/g; let m;
    while ((m = re.exec(s))) {
      const open = s.indexOf('(', m.index), close = matchParen(s, open); if (close < 0) break;
      const inner = s.slice(open + 1, close);
      let rep;
      if (m[1] === 'while') rep = `while (__g() && (${inner}))`;
      else { const parts = splitTop(inner, ';'); if (parts.length === 3) { const c = parts[1].trim(); parts[1] = c ? ` __g() && (${c})` : ' __g()'; } rep = `for (${parts.join(';')})`; }
      out += s.slice(i, m.index) + rep; i = close + 1; re.lastIndex = close + 1;
    }
    out += s.slice(i);
    return out;
  }

  // ---------- world ----------
  const R = {
    arena: 'line', code: EX.line.code, ex: 'line', running: false, speed: 1, trail: true,
    vm: null, err: null, serial: [], lapStart: null, laps: [],
  };
  window.ROBOT = R;
  let lum = null; // luminance map of the arena floor
  function buildFloor() {
    const c = document.createElement('canvas'); c.width = AW; c.height = AH; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, AW, AH); ARENAS[R.arena].paint(x);
    const d = x.getImageData(0, 0, AW, AH).data; lum = new Uint8Array(AW * AH);
    for (let i = 0; i < AW * AH; i++) lum[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
  }
  function floorAt(x, y) { // average 5x5 around the sensor spot
    let s = 0, n = 0;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) { const xx = Math.round(x + dx), yy = Math.round(y + dy); if (xx >= 0 && yy >= 0 && xx < AW && yy < AH) { s += lum[yy * AW + xx]; n++; } else { s += 255; n++; } }
    return s / n;
  }

  function newVM() {
    const st = ARENAS[R.arena].start;
    return {
      t: 0, // ms
      x: st.x, y: st.y, th: st.th, crashed: false,
      pins: {}, snaps: [], trail: [], serialQ: [], guard: 0, lastSnap: -1, cp: 0, lapT0: 0, laps: []
    };
  }
  const pin = (vm, p) => vm.pins[p] || (vm.pins[p] = { mode: 0, v: 0, pwm: -1 });
  function sensors(vm) {
    const c = Math.cos(vm.th), s = Math.sin(vm.th), out = [];
    for (const lat of [-10, 0, 10]) { const sx = vm.x + c * 26 - s * lat, sy = vm.y + s * 26 + c * lat; const l = floorAt(sx, sy); out.push({ x: sx, y: sy, v: Math.round(80 + (255 - l) / 255 * 840 + (Math.random() * 16 - 8)) }); }
    return out;
  }
  function sonar(vm) {
    const c = Math.cos(vm.th), s = Math.sin(vm.th);
    const x0 = vm.x + c * 24, y0 = vm.y + s * 24;
    for (let d = 0; d < 400 * PXCM; d += 2) {
      const x = x0 + c * d, y = y0 + s * d;
      if (x < 0 || y < 0 || x > AW || y > AH) return { d: R.arena === 'obstacle' ? d / PXCM : 0, x, y };
      for (const w of ARENAS[R.arena].walls) if (x >= w[0] && x <= w[0] + w[2] && y >= w[1] && y <= w[1] + w[3]) return { d: d / PXCM, x, y };
    }
    return { d: 0, x: x0 + c * 400 * PXCM, y: y0 + s * 400 * PXCM };
  }
  function motorSpeed(vm, en, a, b) {
    const pe = vm.pins[en], duty = pe ? (pe.pwm >= 0 ? pe.pwm : pe.v * 255) : 255; // ENA jumper = full speed
    const dir = (pin(vm, a).v ? 1 : 0) - (pin(vm, b).v ? 1 : 0);
    return dir * Math.max(0, Math.min(255, duty)) / 255;
  }
  function blocked(x, y) {
    const r = 20;
    for (const w of ARENAS[R.arena].walls) {
      const cx = Math.max(w[0], Math.min(x, w[0] + w[2])), cy = Math.max(w[1], Math.min(y, w[1] + w[3]));
      if (Math.hypot(x - cx, y - cy) < r) return true;
    }
    return x < r || y < r || x > AW - r || y > AH - r;
  }
  function physics(vm, ms) { // advance world by ms in 1 ms sub-steps
    let left = ms;
    while (left > 1e-9) {
      const h = Math.min(1, left); left -= h; vm.t += h;
      const vl = motorSpeed(vm, 5, 7, 8) * 180, vr = motorSpeed(vm, 6, 9, 10) * 180; // px/s at full duty (60 cm/s)
      const v = (vl + vr) / 2, w = (vl - vr) / 36; // screen y points down, so a faster left wheel turns clockwise
      const nth = vm.th + w * h / 1000, nx = vm.x + Math.cos(vm.th) * v * h / 1000, ny = vm.y + Math.sin(vm.th) * v * h / 1000;
      if (blocked(nx, ny)) { vm.crashed = true; vm.th = nth; } else { vm.x = nx; vm.y = ny; vm.th = nth; if (Math.abs(v) > 1) vm.crashed = false; }
      // lap checkpoints
      const cps = ARENAS[R.arena].cps;
      if (cps.length) { const cp = cps[vm.cp % cps.length]; if (Math.hypot(vm.x - cp[0], vm.y - cp[1]) < 45) { if (vm.cp % cps.length === 0 && vm.cp > 0) { vm.laps.push(vm.t - vm.lapT0); vm.lapT0 = vm.t; } vm.cp++; } }
      if (vm.t - vm.lastSnap >= 8) { snap(vm); }
    }
  }
  function snap(vm) {
    vm.lastSnap = vm.t;
    vm.snaps.push({ t: vm.t, x: vm.x, y: vm.y, th: vm.th, led: pin(vm, 13).v, crashed: vm.crashed });
    if (vm.snaps.length > 20000) vm.snaps.splice(0, 10000);
  }

  // ---------- Arduino API ----------
  function makeApi(vm) {
    const out = (txt) => vm.serialQ.push({ t: vm.t, txt });
    const api = {
      HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, LED_BUILTIN: 13, DEC: 10, HEX: 16, BIN: 2,
      pinMode: (p, m) => { pin(vm, p).mode = m; },
      digitalWrite: (p, v) => { const q = pin(vm, p); q.v = v ? 1 : 0; q.pwm = -1; physics(vm, 0.004); },
      analogWrite: (p, v) => { const q = pin(vm, p); q.pwm = Math.max(0, Math.min(255, Math.round(v))); q.v = q.pwm > 0 ? 1 : 0; physics(vm, 0.004); },
      digitalRead: p => { if (p >= 14 && p <= 16) return sensors(vm)[p - 14].v > 512 ? 1 : 0; return pin(vm, p).mode === 2 ? 1 : 0; },
      analogRead: p => { physics(vm, 0.1); if (p >= 14 && p <= 16) return sensors(vm)[p - 14].v; if (p >= 0 && p <= 2) return sensors(vm)[p].v; return Math.round(Math.random() * 20); },
      pulseIn: (p, lvl, timeout) => { const d = sonar(vm).d; const us = d > 0 && d < 400 ? Math.round(d * 58) : 0; physics(vm, (us || timeout || 30000) / 1000); return us; },
      delay: ms => { physics(vm, Math.max(0, +ms || 0)); },
      delayMicroseconds: us => { physics(vm, Math.max(0, +us || 0) / 1000); },
      millis: () => Math.floor(vm.t), micros: () => Math.floor(vm.t * 1000),
      Serial: {
        begin() {}, available: () => 0, read: () => -1,
        print: (v, base) => out(base === 16 ? Number(v).toString(16).toUpperCase() : base === 2 ? Number(v).toString(2) : typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(2) : String(v)),
        println: (v, base) => out((v === undefined ? '' : (base === 16 ? Number(v).toString(16).toUpperCase() : typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(2) : String(v))) + '\n'),
        write: v => out(typeof v === 'number' ? String.fromCharCode(v) : String(v))
      },
      tone() {}, noTone() {},
      random: (a, b) => b === undefined ? Math.floor(Math.random() * a) : Math.floor(a + Math.random() * (b - a)), randomSeed() {},
      map: (x, a, b, c, d) => Math.trunc((x - a) * (d - c) / (b - a) + c),
      constrain: (x, a, b) => Math.min(Math.max(x, a), b),
      abs: Math.abs, min: Math.min, max: Math.max, sqrt: Math.sqrt, pow: Math.pow, sq: x => x * x, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan2: Math.atan2, floor: Math.floor, ceil: Math.ceil, round: Math.round,
      PI: Math.PI, String: String, __int: v => typeof v === 'number' ? Math.trunc(v) : v,
      __g: () => { vm.guard++; vm.t += 0.0005; if (vm.guard > 4e6) throw new Error(I18N.lang === 'bn' ? 'লুপ শেষ হচ্ছে না (অসীম লুপ?)' : 'Loop never ends (infinite loop?)'); return true; }
    };
    return api;
  }

  // ---------- run control ----------
  R.compile = function () {
    const js = translate(R.code);
    const vm = newVM(); const api = makeApi(vm);
    let prog;
    try {
      prog = new Function('__api', 'with(__api){\n' + js + '\n;return {setup: typeof setup==="function"?setup:null, loop: typeof loop==="function"?loop:null};}')(api);
    } catch (e) { return { err: e.message }; }
    if (!prog.loop) return { err: I18N.lang === 'bn' ? 'loop() ফাংশন পাওয়া যায়নি' : 'No loop() function found' };
    return { vm, prog };
  };
  function errLine(e) { const m = String(e.stack || '').match(/<anonymous>:(\d+):(\d+)/); return m ? +m[1] - 2 : null; }
  R.start = function () {
    buildFloor();
    const c = R.compile(); R.serial = []; renderSerial();
    if (c.err) { showErr(c.err); window.LOG && LOG.ev('robot_compile_error', { m: String(c.err).slice(0, 300) }); return; }
    R.vm = c.vm; R.prog = c.prog; R.err = null; showErr('');
    snap(R.vm);
    try { R.prog.setup && R.prog.setup(); } catch (e) { fail(e); return; }
    R.running = true; R.wall0 = performance.now(); R.wallPaused = 0; syncButtons();
    R.runs = (R.runs || 0) + 1; window.LOG && LOG.ev('robot_run', { ex: R.ex, arena: R.arena, code: R.code.slice(0, 20000) });
  };
  R.stop = function () { R.running = false; syncButtons(); window.LOG && R.vm && LOG.ev('robot_stop', { t: Math.round(R.vm.t), laps: R.vm.laps, crashed: R.vm.crashed }); };
  R.reset = function () { R.running = false; buildFloor(); R.vm = newVM(); snap(R.vm); R.serial = []; renderSerial(); showErr(''); syncButtons(); };
  function fail(e) { R.running = false; const ln = errLine(e); window.LOG && LOG.ev('robot_error', { m: String(e.message).slice(0, 300), ln }); showErr((ln ? (I18N.lang === 'bn' ? `লাইন ${ln}: ` : `Line ${ln}: `) : '') + e.message); syncButtons(); }
  function showErr(m) { const b = $('rerr'); if (b) { b.textContent = m; b.hidden = !m; } }
  function syncButtons() { const b = $('rrun'); if (b) { b.textContent = R.running ? '■ ' + t('rStop') : '▶ ' + t('rRun'); b.classList.toggle('on', R.running); } }

  let lastTs = 0;
  function frame(ts) {
    const vm = R.vm;
    if (R.running && vm) {
      const target = (ts - R.wall0) * R.speed; // ms of robot time that should have passed
      vm.guard = 0;
      try { let n = 0; while (vm.t < target && n < 50000 && R.running) { const t0 = vm.t; R.prog.loop(); if (vm.t === t0) physics(vm, 0.01); n++; } }
      catch (e) { fail(e); }
      // release serial lines whose time has come
      while (vm.serialQ.length && vm.serialQ[0].t <= target) appendSerial(vm.serialQ.shift().txt);
    }
    if (document.body.classList.contains('v-robot')) draw(ts);
    lastTs = ts; requestAnimationFrame(frame);
  }
  function appendSerial(txt) {
    if (!R.serial.length || R.serial[R.serial.length - 1].endsWith('\n')) R.serial.push(txt); else R.serial[R.serial.length - 1] += txt;
    const parts = []; for (const s of R.serial) parts.push(...s.split(/(?<=\n)/)); R.serial = parts.slice(-300);
    renderSerial();
  }
  function renderSerial() { const b = $('serial'); if (!b) return; b.textContent = R.serial.join(''); b.scrollTop = b.scrollHeight; }

  // ---------- drawing ----------
  function pose(vm, target) {
    if (!vm || !vm.snaps.length) return null;
    const S = vm.snaps; let lo = 0, hi = S.length - 1;
    if (!R.running) return S[hi];
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (S[mid].t <= target) lo = mid; else hi = mid - 1; }
    return S[lo];
  }
  function draw(ts) {
    const cv = $('arena'); if (!cv) return;
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    const ctx = cv.getContext('2d'), s = Math.min(W / AW, H / AH);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = window.cssColor('--board'); ctx.fillRect(0, 0, W, H);
    ctx.translate((W - AW * s) / 2, (H - AH * s) / 2); ctx.scale(s, s);
    ctx.fillStyle = '#f7f7f4'; ctx.fillRect(0, 0, AW, AH);
    ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 1; for (let x = 0; x <= AW; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, AH); ctx.stroke(); } for (let y = 0; y <= AH; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(AW, y); ctx.stroke(); }
    const A = ARENAS[R.arena]; A.paint(ctx);
    ctx.fillStyle = '#3a3d42'; for (const w of A.walls) ctx.fillRect(w[0], w[1], w[2], w[3]);
    A.cps.forEach((c, i) => { ctx.strokeStyle = 'rgba(255,79,0,0.5)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(c[0], c[1], 45, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(255,79,0,0.8)'; ctx.font = '600 14px Geist, sans-serif'; ctx.fillText(i === 0 ? 'START' : 'CP' + i, c[0] - 16, c[1] - 50); });
    const vm = R.vm; if (!vm) return;
    const target = R.running ? (performance.now() - R.wall0) * R.speed : vm.t;
    const p = pose(vm, target); if (!p) return;
    if (R.trail) { ctx.strokeStyle = 'rgba(0,140,200,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); let started = false; for (const q of vm.snaps) { if (q.t > target) break; if (q.t < target - 20000) continue; started ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); started = true; } ctx.stroke(); }
    // sonar beam
    const tmp = { x: p.x, y: p.y, th: p.th }, so = sonar(tmp), se = sensors(tmp);
    if (pin(vm, 11).mode === 1 || R.arena === 'obstacle') { ctx.strokeStyle = 'rgba(0,179,199,0.6)'; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(p.x + Math.cos(p.th) * 24, p.y + Math.sin(p.th) * 24); ctx.lineTo(so.x, so.y); ctx.stroke(); ctx.setLineDash([]); }
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.th);
    ctx.fillStyle = '#1b1d21'; ctx.fillRect(-16, -26, 22, 8); ctx.fillRect(-16, 18, 22, 8); // wheels
    ctx.fillStyle = p.crashed ? '#e8251a' : '#ff4f00'; roundRect(ctx, -22, -18, 46, 36, 8); ctx.fill();
    ctx.fillStyle = '#1b1d21'; roundRect(ctx, 14, -12, 12, 24, 3); ctx.fill(); // sensor bar
    ctx.fillStyle = '#d9dde2'; ctx.beginPath(); ctx.arc(26, -6, 3.5, 0, 7); ctx.arc(26, 6, 3.5, 0, 7); ctx.fill(); // sonar eyes
    ctx.fillStyle = p.led ? '#ffe14d' : '#5b4a00'; ctx.beginPath(); ctx.arc(-12, 0, 5, 0, 7); ctx.fill(); if (p.led) { ctx.shadowColor = '#ffe14d'; ctx.shadowBlur = 16; ctx.fill(); ctx.shadowBlur = 0; }
    ctx.restore();
    for (const q of se) { ctx.fillStyle = q.v > 512 ? '#e8251a' : '#22c55e'; ctx.beginPath(); ctx.arc(q.x, q.y, 3.5, 0, 7); ctx.fill(); }
    if (p.crashed) { ctx.fillStyle = '#e8251a'; ctx.font = '700 18px Geist, sans-serif'; ctx.fillText(t('rCrash'), p.x - 40, p.y - 34); }
    // pins panel (throttled)
    if (!draw.k || ts - draw.k > 120) { draw.k = ts; renderPins(vm, se, so, target); }
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function renderPins(vm, se, so, target) {
    const b = $('pins'); if (!b) return;
    const d = n => { const q = vm.pins[n]; return q ? (q.pwm >= 0 ? 'PWM ' + q.pwm : q.v ? 'HIGH' : 'LOW') : '—'; };
    const laps = vm.laps.map((l, i) => `${t('rLap')} ${i + 1}: ${(l / 1000).toFixed(2)} s`).join(' · ');
    b.innerHTML = `<div><span>ENA 5</span><b>${d(5)}</b></div><div><span>IN1/IN2 7/8</span><b>${d(7)}/${d(8)}</b></div><div><span>ENB 6</span><b>${d(6)}</b></div><div><span>IN3/IN4 9/10</span><b>${d(9)}/${d(10)}</b></div><div><span>LED 13</span><b>${d(13)}</b></div>
      <div><span>A0 / A1 / A2</span><b>${se.map(s => s.v).join(' / ')}</b></div><div><span>HC-SR04</span><b>${so.d ? so.d.toFixed(0) + ' cm' : '—'}</b></div><div><span>millis()</span><b>${Math.floor(Math.min(target, vm.t))}</b></div>${laps ? `<div class="laps"><b>${laps}</b></div>` : ''}`;
  }

  // ---------- UI ----------
  R.init = function () {
    const exSel = $('rex'), arSel = $('rarena');
    const fill = () => {
      exSel.innerHTML = Object.entries(EX).map(([k, v]) => `<option value="${k}" ${k === R.ex ? 'selected' : ''}>${I18N.pick(v.name)}</option>`).join('');
      arSel.innerHTML = Object.entries(ARENAS).map(([k, v]) => `<option value="${k}" ${k === R.arena ? 'selected' : ''}>${I18N.pick(v.name)}</option>`).join('');
    };
    fill(); window.addEventListener('langchange', () => { fill(); syncButtons(); });
    let saved = null; try { saved = localStorage.getItem('vlab.code'); } catch (e) {}
    const ed = $('code'); ed.value = saved || R.code; R.code = ed.value;
    ed.addEventListener('input', () => { R.code = ed.value; try { localStorage.setItem('vlab.code', R.code); } catch (e) {} updateLines(); });
    ed.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const s = ed.selectionStart; ed.setRangeText('  ', s, ed.selectionEnd, 'end'); ed.dispatchEvent(new Event('input')); } });
    ed.addEventListener('scroll', () => { $('lines').scrollTop = ed.scrollTop; });
    exSel.onchange = () => { R.ex = exSel.value; const e = EX[R.ex]; ed.value = R.code = e.code; R.arena = e.arena; arSel.value = e.arena; updateLines(); R.reset(); };
    arSel.onchange = () => { R.arena = arSel.value; R.reset(); };
    $('rrun').onclick = () => R.running ? R.stop() : R.start();
    $('rreset').onclick = () => R.reset();
    $('rspeed').onchange = e => { const now = performance.now(); if (R.running) { const tgt = (now - R.wall0) * R.speed; R.speed = +e.target.value; R.wall0 = now - tgt / R.speed; } else R.speed = +e.target.value; };
    $('rtrail').onchange = e => R.trail = e.target.checked;
    updateLines(); R.reset(); requestAnimationFrame(frame);
    function updateLines() { const n = ed.value.split('\n').length; $('lines').textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); }
  };
  R.translate = translate;
})();
