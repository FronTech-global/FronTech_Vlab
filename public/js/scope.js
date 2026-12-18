/* Two-channel oscilloscope: sample buffer, triggered display, readouts */
(function () {
  const SIZE = 32768;
  const T = new Float64Array(SIZE), A = new Float64Array(SIZE), B = new Float64Array(SIZE);
  let head = 0, count = 0;
  const TDIV = [1e-6, 2e-6, 5e-6, 1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2, 0.1, 0.2, 0.5, 1];
  const VDIV = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20];
  const S = { tdiv: 5e-3, vA: 5, vB: 5, trig: 0, onA: true, onB: true, last: null };

  function push(t, a, b) { T[head] = t; A[head] = a; B[head] = b; head = (head + 1) % SIZE; if (count < SIZE) count++; }
  function clear() { head = 0; count = 0; S.last = null; }
  const at = i => (head - count + i + SIZE) % SIZE; // i-th oldest

  function windowIdx() {
    if (count < 2) return null;
    const W = S.tdiv * 10, tl = T[at(count - 1)];
    let start = -1;
    // newest rising crossing of channel A through trigger level that still leaves a full window after it
    for (let i = count - 2; i > 0; i--) {
      const j = at(i), jp = at(i - 1);
      if (T[j] > tl - W) continue;
      if (T[j] < tl - 3 * W) break;
      if (A[jp] < S.trig && A[j] >= S.trig) { start = i; break; }
    }
    let t0;
    if (start < 0) { t0 = tl - W; start = 0; for (let i = count - 1; i >= 0; i--) if (T[at(i)] <= t0) { start = i; break; } }
    t0 = T[at(start)];
    let end = start; while (end < count - 1 && T[at(end + 1)] <= t0 + W) end++;
    return { start, end, t0, W };
  }

  function stats(arr, w) {
    let mx = -Infinity, mn = Infinity, sum = 0, sq = 0, n = 0;
    for (let i = w.start; i <= w.end; i++) { const v = arr[at(i)]; if (v > mx) mx = v; if (v < mn) mn = v; sum += v; sq += v * v; n++; }
    const avg = sum / n, rms = Math.sqrt(sq / n);
    // frequency from mean-level rising crossings
    const mid = (mx + mn) / 2, hyst = (mx - mn) * 0.1; let cross = [], armed = false;
    for (let i = w.start; i <= w.end; i++) { const v = arr[at(i)]; if (v < mid - hyst) armed = true; if (armed && v > mid + hyst) { cross.push(T[at(i)]); armed = false; } }
    let f = NaN; if (cross.length >= 2 && mx - mn > 1e-3) f = (cross.length - 1) / (cross[cross.length - 1] - cross[0]);
    // like a real scope's "cycle mean": average over whole periods only, so a partial cycle does not bias it
    let cavg = avg, crms = rms;
    if (isFinite(f)) {
      let s2 = 0, q2 = 0, n2 = 0; const ta = cross[0], tb = cross[cross.length - 1];
      for (let i = w.start; i <= w.end; i++) { const j = at(i); if (T[j] >= ta && T[j] < tb) { s2 += arr[j]; q2 += arr[j] * arr[j]; n2++; } }
      if (n2 > 10) { cavg = s2 / n2; crms = Math.sqrt(q2 / n2); }
    }
    return { max: mx, min: mn, pp: mx - mn, avg: cavg, rms: crms, f };
  }

  function draw(cv) {
    const ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth * dpr, h = cv.clientHeight * dpr;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    ctx.fillStyle = '#0b100e'; ctx.fillRect(0, 0, w, h);
    const pad = 6 * dpr, gw = w - 2 * pad, gh = h - 2 * pad;
    ctx.strokeStyle = 'rgba(160,190,170,0.16)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) { const x = pad + gw * i / 10; ctx.beginPath(); ctx.moveTo(x, pad); ctx.lineTo(x, pad + gh); ctx.stroke(); }
    for (let i = 0; i <= 8; i++) { const y = pad + gh * i / 8; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(pad + gw, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(160,190,170,0.4)'; ctx.beginPath(); ctx.moveTo(pad, pad + gh / 2); ctx.lineTo(pad + gw, pad + gh / 2); ctx.moveTo(pad + gw / 2, pad); ctx.lineTo(pad + gw / 2, pad + gh); ctx.stroke();
    const win = windowIdx(); S.last = null;
    if (!win) return;
    const tr = (arr, col, vdiv) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2 * dpr; ctx.shadowColor = col; ctx.shadowBlur = 6 * dpr; ctx.beginPath();
      for (let i = win.start; i <= win.end; i++) {
        const j = at(i), x = pad + gw * (T[j] - win.t0) / win.W, y = pad + gh / 2 - (arr[j] / vdiv) * gh / 8;
        i === win.start ? ctx.moveTo(x, Math.max(-50, Math.min(h + 50, y))) : ctx.lineTo(x, Math.max(-50, Math.min(h + 50, y)));
      }
      ctx.stroke(); ctx.shadowBlur = 0;
    };
    if (S.onB && S.hasB) tr(B, '#2fd3e8', S.vB);
    if (S.onA && S.hasA) tr(A, '#ff6a1f', S.vA);
    // trigger marker
    ctx.fillStyle = '#ff6a1f'; const ty = pad + gh / 2 - (S.trig / S.vA) * gh / 8; ctx.beginPath(); ctx.moveTo(pad, ty - 5 * dpr); ctx.lineTo(pad + 7 * dpr, ty); ctx.lineTo(pad, ty + 5 * dpr); ctx.fill();
    S.last = { a: S.hasA ? stats(A, win) : null, b: S.hasB ? stats(B, win) : null, win };
  }

  function autoset(srcFreq) {
    const n = Math.min(count, 4000); if (n < 10) return;
    const lo = { a: Infinity, b: Infinity }, hi = { a: -Infinity, b: -Infinity };
    for (let i = count - n; i < count; i++) { const j = at(i); lo.a = Math.min(lo.a, A[j]); hi.a = Math.max(hi.a, A[j]); lo.b = Math.min(lo.b, B[j]); hi.b = Math.max(hi.b, B[j]); }
    const pick = (m) => VDIV.find(v => v * 3.6 >= m) || VDIV[VDIV.length - 1];
    S.vA = pick(Math.max(Math.abs(lo.a), Math.abs(hi.a), 0.005)); S.vB = pick(Math.max(Math.abs(lo.b), Math.abs(hi.b), 0.005));
    S.trig = +(((hi.a + lo.a) / 2).toPrecision(2)) || 0;
    if (srcFreq) S.tdiv = TDIV.find(t => t * 10 >= 2.5 / srcFreq) || S.tdiv;
  }

  window.SCOPE = { S, push, clear, draw, autoset, TDIV, VDIV, stats };
})();
