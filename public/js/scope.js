/* Two-channel digital storage oscilloscope: acquisition buffer, triggering, front panel and on-screen measurements */
(function () {
  const SIZE = 32768;
  const T = new Float64Array(SIZE), A = new Float64Array(SIZE), B = new Float64Array(SIZE);
  let head = 0, count = 0;
  const TDIV = [1e-6, 2e-6, 5e-6, 1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2, 0.1, 0.2, 0.5, 1];
  const VDIV = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20];
  const COL = { a: '#f2d42e', b: '#39d98a', grid: 'rgba(170,200,185,0.16)', axis: 'rgba(170,200,185,0.42)', text: '#cfe3d8' };
  const S = {
    tdiv: 5e-3, vA: 5, vB: 5, trig: 0, slope: 1, posA: 0, posB: 0, acA: false, acB: false,
    onA: true, onB: true, measure: true, frozen: false, single: false, last: null, hasA: false, hasB: false
  };

  function push(t, a, b) { if (S.frozen) return; T[head] = t; A[head] = a; B[head] = b; head = (head + 1) % SIZE; if (count < SIZE) count++; }
  function clear() { head = 0; count = 0; S.last = null; }
  const at = i => (head - count + i + SIZE) % SIZE;

  function windowIdx() {
    if (count < 2) return null;
    const W = S.tdiv * 10, tl = T[at(count - 1)];
    let start = -1, triggered = false;
    for (let i = count - 2; i > 0; i--) {
      const j = at(i), jp = at(i - 1);
      if (T[j] > tl - W) continue;
      if (T[j] < tl - 3 * W) break;
      const rising = A[jp] < S.trig && A[j] >= S.trig, falling = A[jp] > S.trig && A[j] <= S.trig;
      if (S.slope > 0 ? rising : falling) { start = i; triggered = true; break; }
    }
    if (start < 0) { const t0 = tl - W; start = 0; for (let i = count - 1; i >= 0; i--) if (T[at(i)] <= t0) { start = i; break; } }
    const t0 = T[at(start)];
    let end = start; while (end < count - 1 && T[at(end + 1)] <= t0 + W) end++;
    return { start, end, t0, W, triggered };
  }

  function stats(arr, w) {
    let mx = -Infinity, mn = Infinity, sum = 0, sq = 0, n = 0;
    for (let i = w.start; i <= w.end; i++) { const v = arr[at(i)]; if (v > mx) mx = v; if (v < mn) mn = v; sum += v; sq += v * v; n++; }
    const avg = sum / n, rms = Math.sqrt(sq / n);
    const mid = (mx + mn) / 2, hyst = (mx - mn) * 0.1, cross = []; let armed = false;
    for (let i = w.start; i <= w.end; i++) { const v = arr[at(i)]; if (v < mid - hyst) armed = true; if (armed && v > mid + hyst) { cross.push(T[at(i)]); armed = false; } }
    let f = NaN; if (cross.length >= 2 && mx - mn > 1e-3) f = (cross.length - 1) / (cross[cross.length - 1] - cross[0]);
    // cycle mean and cycle RMS, as a real scope's measurement menu reports them
    let cavg = avg, crms = rms;
    if (isFinite(f)) {
      let s2 = 0, q2 = 0, n2 = 0; const ta = cross[0], tb = cross[cross.length - 1];
      for (let i = w.start; i <= w.end; i++) { const j = at(i); if (T[j] >= ta && T[j] < tb) { s2 += arr[j]; q2 += arr[j] * arr[j]; n2++; } }
      if (n2 > 10) { cavg = s2 / n2; crms = Math.sqrt(q2 / n2); }
    }
    return { max: mx, min: mn, pp: mx - mn, avg: cavg, rms: crms, f };
  }

  const fmt = (v, u) => VL.fmtSI(v, u, 3).replace(' ', '');
  // a measurement smaller than a millionth of the signal's own size (or below 1 µV) is solver noise, shown as 0
  const noise = st => Math.max(1e-6, 1e-6 * Math.max(Math.abs(st.max), Math.abs(st.min)));
  function draw(cv) {
    const ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth * dpr, h = cv.clientHeight * dpr;
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    ctx.fillStyle = '#0a0f0d'; ctx.fillRect(0, 0, w, h);
    const fs = Math.max(10, Math.round(11.5 * dpr)), bar = fs + 8 * dpr;
    const pad = 6 * dpr, gx = pad + 14 * dpr, gy = bar, gw = w - gx - pad, gh = h - 2 * bar;
    // graticule: 10 x 8 divisions, minor ticks on the centre axes
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1; ctx.setLineDash([1 * dpr, 3 * dpr]);
    for (let i = 1; i < 10; i++) { const x = gx + gw * i / 10; ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy + gh); ctx.stroke(); }
    for (let i = 1; i < 8; i++) { const y = gy + gh * i / 8; ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); ctx.stroke(); }
    ctx.setLineDash([]); ctx.strokeStyle = COL.axis; ctx.strokeRect(gx, gy, gw, gh);
    ctx.beginPath();
    for (let i = 0; i <= 50; i++) { const x = gx + gw * i / 50, y = gy + gh / 2; ctx.moveTo(x, y - 3 * dpr); ctx.lineTo(x, y + 3 * dpr); }
    for (let i = 0; i <= 40; i++) { const y = gy + gh * i / 40, x = gx + gw / 2; ctx.moveTo(x - 3 * dpr, y); ctx.lineTo(x + 3 * dpr, y); }
    ctx.stroke();

    const win = S.frozen && S.lastWin ? S.lastWin : windowIdx();
    S.last = null;
    const yOf = (v, vdiv, pos) => gy + gh / 2 - (v / vdiv + pos) * gh / 8;
    const sa = win && S.hasA ? stats(A, win) : null, sb = win && S.hasB ? stats(B, win) : null;
    if (win) {
      const tr = (arr, col, vdiv, pos, ac, st) => {
        const off = ac && st ? st.avg : 0;
        ctx.save(); ctx.beginPath(); ctx.rect(gx, gy, gw, gh); ctx.clip();
        ctx.strokeStyle = col; ctx.lineWidth = 1.6 * dpr; ctx.shadowColor = col; ctx.shadowBlur = 5 * dpr; ctx.beginPath();
        for (let i = win.start; i <= win.end; i++) {
          const j = at(i), x = gx + gw * (T[j] - win.t0) / win.W, y = yOf(arr[j] - off, vdiv, pos);
          i === win.start ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke(); ctx.restore();
      };
      if (S.onB && S.hasB) tr(B, COL.b, S.vB, S.posB, S.acB, sb);
      if (S.onA && S.hasA) tr(A, COL.a, S.vA, S.posA, S.acA, sa);
      S.last = { a: sa, b: sb, win };
      if (S.single && win.triggered) { S.frozen = true; S.single = false; S.lastWin = win; syncUI(); }
      if (!S.frozen) S.lastWin = win;
    }
    // ground markers and trigger level
    const marker = (y, col, label) => { y = Math.max(gy + 6 * dpr, Math.min(gy + gh - 6 * dpr, y)); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(gx - 12 * dpr, y - 6 * dpr); ctx.lineTo(gx - 2 * dpr, y); ctx.lineTo(gx - 12 * dpr, y + 6 * dpr); ctx.fill(); ctx.fillStyle = '#0a0f0d'; ctx.font = `700 ${fs * 0.8}px "Geist Mono",monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, gx - 8.5 * dpr, y + 0.5); };
    if (S.onB && S.hasB) marker(yOf(0, S.vB, S.posB), COL.b, '2');
    if (S.onA && S.hasA) marker(yOf(0, S.vA, S.posA), COL.a, '1');
    const ty = yOf(S.trig, S.vA, S.posA);
    if (ty > gy && ty < gy + gh) { ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.moveTo(gx + gw + pad, ty - 5 * dpr); ctx.lineTo(gx + gw, ty); ctx.lineTo(gx + gw + pad, ty + 5 * dpr); ctx.fill(); }

    // status bar
    ctx.font = `600 ${fs}px "Geist Mono",monospace`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const top = bar / 2; let x = gx;
    const seg = (txt, col) => { ctx.fillStyle = col; ctx.fillText(txt, x, top); x += ctx.measureText(txt).width + 14 * dpr; };
    seg('1 ' + fmt(S.vA, 'V') + '/' + (S.acA ? ' AC' : ''), S.onA ? COL.a : '#556');
    seg('2 ' + fmt(S.vB, 'V') + '/' + (S.acB ? ' AC' : ''), S.onB ? COL.b : '#556');
    seg(fmt(S.tdiv, 's') + '/', COL.text);
    seg('T ' + (S.slope > 0 ? '↑ ' : '↓ ') + fmt(S.trig, 'V'), '#ff8a3d');
    ctx.textAlign = 'right'; ctx.fillStyle = S.frozen ? '#ff5a4f' : (win && win.triggered ? '#39d98a' : '#f2d42e');
    ctx.fillText(S.frozen ? 'STOP' : (win && win.triggered ? 'TRIG\'D' : 'AUTO'), w - pad, top);

    // measurement bar
    if (S.measure) {
      ctx.textAlign = 'left'; ctx.font = `500 ${fs * 0.95}px "Geist Mono",monospace`; const yb = h - bar / 2; x = gx;
      const m = (st, col, n) => { if (!st) return; ctx.fillStyle = col; const z = noise(st), F = v => VL.fmtSI(v, 'V', 3, z).replace(' ', ''); const txt = `${n}: Vpp ${F(st.pp)}  Max ${F(st.max)}  Avg ${F(st.avg)}  RMS ${F(st.rms)}  f ${isFinite(st.f) && st.pp > z ? fmt(st.f, 'Hz') : '--'}`; ctx.fillText(txt, x, yb); x += ctx.measureText(txt).width + 22 * dpr; };
      if (S.onA) m(sa, COL.a, '1'); if (S.onB && x < w * 0.55) m(sb, COL.b, '2');
    }
  }

  function autoset(srcFreq) {
    const n = Math.min(count, 4000); if (n < 10) return;
    const lo = { a: Infinity, b: Infinity }, hi = { a: -Infinity, b: -Infinity };
    for (let i = count - n; i < count; i++) { const j = at(i); lo.a = Math.min(lo.a, A[j]); hi.a = Math.max(hi.a, A[j]); lo.b = Math.min(lo.b, B[j]); hi.b = Math.max(hi.b, B[j]); }
    const pick = m => VDIV.find(v => v * 3.6 >= m) || VDIV[VDIV.length - 1];
    S.vA = pick(Math.max(Math.abs(lo.a), Math.abs(hi.a), 0.005)); S.vB = pick(Math.max(Math.abs(lo.b), Math.abs(hi.b), 0.005));
    S.posA = 0; S.posB = 0; S.acA = S.acB = false;
    S.trig = +(((hi.a + lo.a) / 2).toPrecision(2)) || 0;
    if (srcFreq) S.tdiv = TDIV.find(t => t * 10 >= 2.5 / srcFreq) || S.tdiv;
    S.frozen = false;
  }

  // ---------- front panel ----------
  const KNOBS = {
    tdiv:  { list: () => TDIV, get: () => S.tdiv, set: v => { S.tdiv = v; App.computeDt && App.computeDt(); clear(); }, unit: 's', suffix: '/div' },
    vA:    { list: () => VDIV, get: () => S.vA, set: v => S.vA = v, unit: 'V', suffix: '/div' },
    vB:    { list: () => VDIV, get: () => S.vB, set: v => S.vB = v, unit: 'V', suffix: '/div' },
    posA:  { step: 0.25, min: -4, max: 4, get: () => S.posA, set: v => S.posA = v, fmt: v => (v > 0 ? '+' : '') + v.toFixed(2) + ' div' },
    posB:  { step: 0.25, min: -4, max: 4, get: () => S.posB, set: v => S.posB = v, fmt: v => (v > 0 ? '+' : '') + v.toFixed(2) + ' div' },
    trig:  { step: null, get: () => S.trig, set: v => S.trig = v, fmt: v => VL.fmtSI(v, 'V', 3) }
  };
  function turn(k, dir) {
    const K = KNOBS[k]; if (!K) return;
    if (K.list) { const L = K.list(), i = L.indexOf(K.get()), n = Math.max(0, Math.min(L.length - 1, (i < 0 ? 0 : i) + dir)); K.set(L[n]); }
    else if (k === 'trig') { K.set(+(S.trig + dir * S.vA / 5).toPrecision(4)); }
    else { K.set(Math.max(K.min, Math.min(K.max, K.get() + dir * K.step))); }
    window.LOG && LOG.ev('scope', { k, v: K.get() });
    syncUI();
  }
  function knobAngle(k) {
    const K = KNOBS[k];
    if (K.list) { const L = K.list(), i = Math.max(0, L.indexOf(K.get())); return -135 + 270 * i / (L.length - 1); }
    if (k === 'trig') return Math.max(-135, Math.min(135, S.trig / (S.vA * 4) * 135));
    return (K.get() - K.min) / (K.max - K.min) * 270 - 135;
  }
  function syncUI() {
    document.querySelectorAll('.knob[data-k]').forEach(el => {
      const k = el.dataset.k, K = KNOBS[k];
      el.style.setProperty('--a', knobAngle(k) + 'deg');
      const lab = el.parentElement.querySelector('.kv'); if (lab) lab.textContent = K.fmt ? K.fmt(K.get()) : VL.fmtSI(K.get(), K.unit) + (K.suffix || '');
    });
    const set = (id, on) => { const b = document.getElementById(id); if (b) b.setAttribute('aria-pressed', on); };
    set('sk-run', !S.frozen); set('sk-single', S.single); set('sk-meas', S.measure); set('ch1', S.onA); set('ch2', S.onB); set('ac1', S.acA); set('ac2', S.acB);
    const sl = document.getElementById('sk-slope'); if (sl) sl.textContent = S.slope > 0 ? '↑' : '↓';
    const r = document.getElementById('sk-run'); if (r) r.textContent = S.frozen ? 'Stop' : 'Run';
  }
  function initUI(onAuto) {
    document.querySelectorAll('.knob[data-k]').forEach(el => {
      const k = el.dataset.k;
      el.addEventListener('click', e => { const r = el.getBoundingClientRect(); turn(k, e.clientX < r.left + r.width / 2 ? -1 : 1); });
      el.addEventListener('wheel', e => { e.preventDefault(); turn(k, e.deltaY < 0 ? 1 : -1); }, { passive: false });
      el.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); turn(k, 1); } if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); turn(k, -1); } });
      let sx = null; el.addEventListener('pointerdown', e => { sx = e.clientX; el.setPointerCapture(e.pointerId); });
      el.addEventListener('pointermove', e => { if (sx === null) return; const d = e.clientX - sx; if (Math.abs(d) > 18) { turn(k, d > 0 ? 1 : -1); sx = e.clientX; el._dragged = true; } });
      el.addEventListener('pointerup', () => { sx = null; setTimeout(() => el._dragged = false, 0); });
      el.addEventListener('click', e => { if (el._dragged) e.stopImmediatePropagation(); }, true);
    });
    const on = (id, f) => { const b = document.getElementById(id); if (b) b.onclick = () => { f(); syncUI(); }; };
    on('sk-auto', () => onAuto && onAuto());
    on('sk-run', () => { S.frozen = !S.frozen; S.single = false; });
    on('sk-single', () => { S.single = true; S.frozen = false; });
    on('sk-meas', () => { S.measure = !S.measure; });
    on('sk-slope', () => { S.slope = -S.slope; });
    on('ch1', () => { S.onA = !S.onA; }); on('ch2', () => { S.onB = !S.onB; });
    on('ac1', () => { S.acA = !S.acA; }); on('ac2', () => { S.acB = !S.acB; });
    syncUI();
  }

  window.SCOPE = { S, push, clear, draw, autoset, TDIV, VDIV, stats, initUI, syncUI, COL, noise };
})();
