/* Schematic symbols drawn on canvas. Coordinates are in grid units (1 = one grid step). */
(function () {
  const BOX = { // local bounding boxes [x0,y0,x1,y1] for hit testing
    R: [-2, -0.6, 2, 0.6], POT: [-2, -1.2, 2, 0.8], C: [-2, -0.8, 2, 0.8], L: [-2, -0.7, 2, 0.4],
    VDC: [-1.1, -2, 1.1, 2], VAC: [-1.1, -2, 1.1, 2], D: [-2, -0.7, 2, 0.7], LED: [-2, -1.2, 2, 0.7],
    Z: [-2, -0.7, 2, 0.7], SW: [-2, -1, 2, 0.4], AM: [-2, -0.9, 2, 0.9], GND: [-0.8, -0.1, 0.8, 1.1],
    PROBE: [-0.7, -1.6, 0.7, 0.1], OPAMP: [-2, -1.8, 2, 1.8], SCR: [-2, -0.8, 2, 2], NPN: [-2, -2, 1.2, 2]
  };
  const LEDC = new Proxy({}, { get: (_, k) => (VL.LED_TYPES[k] || VL.LED_TYPES.red).rgb });
  const PROBEC = { A: '#e0b800', B: '#1fbf6a' }; // channel 1 yellow, channel 2 green, as on the scope

  function line(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); }

  // ctx is translated to the part centre, rotated, and scaled so 1 unit = 1 grid step
  function drawComp(ctx, c, st) {
    const p = c.props, k = c.type;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    switch (k) {
      case 'R': case 'POT': {
        line(ctx, [-2, 0, -1.2, 0]); line(ctx, [1.2, 0, 2, 0]);
        const z = [-1.2, 0]; for (let i = 0; i < 6; i++) z.push(-1 + i * 0.4, i % 2 ? 0.45 : -0.45); z.push(1.2, 0);
        line(ctx, z);
        if (k === 'POT') { line(ctx, [0, -1.2, 0, -0.55]); line(ctx, [-0.25, -0.8, 0, -0.55, 0.25, -0.8]); }
        if (st && st.hot) { ctx.save(); ctx.strokeStyle = '#ff5a1f'; ctx.shadowColor = '#ff5a1f'; ctx.shadowBlur = 14; ctx.globalAlpha = Math.min(1, 0.4 + st.hot / 4); line(ctx, z); ctx.restore(); }
        break;
      }
      case 'C':
        line(ctx, [-2, 0, -0.25, 0]);
        if (p.kind === 'electrolytic') {
          line(ctx, [0.15, 0, 2, 0]);
          ctx.lineWidth *= 1.6; line(ctx, [-0.25, -0.75, -0.25, 0.75]);
          ctx.beginPath(); ctx.arc(0.75, 0, 0.6, Math.PI * 0.78, Math.PI * 1.22); ctx.stroke(); ctx.lineWidth /= 1.6;
          line(ctx, [-0.85, -0.75, -0.55, -0.75]); line(ctx, [-0.7, -0.9, -0.7, -0.6]);
        } else {
          line(ctx, [0.25, 0, 2, 0]);
          ctx.lineWidth *= 1.6; line(ctx, [-0.25, -0.75, -0.25, 0.75]); line(ctx, [0.25, -0.75, 0.25, 0.75]);
        }
        if (st && st.damaged) { ctx.save(); ctx.strokeStyle = '#e8251a'; line(ctx, [-0.6, -0.9, 0.6, 0.9]); line(ctx, [-0.6, 0.9, 0.6, -0.9]); ctx.restore(); }
        break;
      case 'L':
        line(ctx, [-2, 0, -1.2, 0]); line(ctx, [1.2, 0, 2, 0]);
        ctx.beginPath(); for (let i = 0; i < 4; i++) ctx.arc(-0.9 + i * 0.6, 0, 0.3, Math.PI, 0, false); ctx.stroke();
        break;
      case 'VDC': case 'VAC': {
        line(ctx, [0, -2, 0, -1]); line(ctx, [0, 1, 0, 2]);
        ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.stroke();
        if (k === 'VDC') {
          ctx.lineWidth *= 0.9; line(ctx, [-0.25, -0.5, 0.25, -0.5]); line(ctx, [0, -0.75, 0, -0.25]); line(ctx, [-0.25, 0.5, 0.25, 0.5]);
          if (st && st.cc) { ctx.save(); ctx.fillStyle = st.short ? '#e8251a' : '#ff8a00'; ctx.beginPath(); ctx.arc(-1.05, -1.05, 0.42, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 0.42px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('CC', -1.05, -1.03); ctx.restore(); }
        }
        if (st && st.short) { ctx.save(); ctx.strokeStyle = '#ffd000'; ctx.lineWidth *= 1.2; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + (Date.now() / 120) % 6; line(ctx, [Math.cos(a) * 1.25, Math.sin(a) * 1.25, Math.cos(a) * 1.7, Math.sin(a) * 1.7]); } ctx.restore(); }
        else {
          const w = p.wave; ctx.beginPath();
          if (w === 'square' || w === 'pulse') { ctx.moveTo(-0.6, 0.3); ctx.lineTo(-0.6, -0.3); ctx.lineTo(0, -0.3); ctx.lineTo(0, 0.3); ctx.lineTo(0.6, 0.3); ctx.lineTo(0.6, -0.3); }
          else if (w === 'triangle') { ctx.moveTo(-0.6, 0.3); ctx.lineTo(-0.3, -0.3); ctx.lineTo(0.3, 0.3); ctx.lineTo(0.6, -0.1); }
          else for (let i = 0; i <= 20; i++) { const x = -0.6 + i * 0.06, y = -0.35 * Math.sin((i / 20) * 2 * Math.PI); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.stroke();
          ctx.font = '0.5px sans-serif'; ctx.fillStyle = ctx.strokeStyle; ctx.textAlign = 'center'; ctx.fillText('+', 0.55, -1.15);
        }
        break;
      }
      case 'D': case 'LED': case 'Z': {
        line(ctx, [-2, 0, -0.5, 0]); line(ctx, [0.5, 0, 2, 0]);
        ctx.beginPath(); ctx.moveTo(-0.5, -0.55); ctx.lineTo(0.5, 0); ctx.lineTo(-0.5, 0.55); ctx.closePath();
        if (k === 'LED') {
          const col = LEDC[p.color] || LEDC.red;
          if (st && st.glow > 0) { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 25 * st.glow; ctx.fillStyle = col; ctx.globalAlpha = 0.35 + 0.65 * st.glow; ctx.fill(); ctx.restore(); }
          else { ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = col; ctx.fill(); ctx.restore(); }
        }
        ctx.stroke();
        if (k === 'Z') line(ctx, [0.3, -0.75, 0.5, -0.55, 0.5, 0.55, 0.7, 0.75]); else line(ctx, [0.5, -0.55, 0.5, 0.55]);
        if (k === 'LED') { line(ctx, [0, -0.7, 0.45, -1.15]); line(ctx, [0.25, -0.7, 0.7, -1.15]); line(ctx, [0.3, -1.15, 0.45, -1.15, 0.45, -1.0]); line(ctx, [0.55, -1.15, 0.7, -1.15, 0.7, -1.0]); }
        if (st && st.burnt) { ctx.save(); ctx.strokeStyle = '#e8251a'; line(ctx, [-0.7, -0.7, 0.7, 0.7]); line(ctx, [-0.7, 0.7, 0.7, -0.7]); ctx.restore(); }
        break;
      }
      case 'SW':
        line(ctx, [-2, 0, -0.8, 0]); line(ctx, [0.8, 0, 2, 0]);
        ctx.beginPath(); ctx.arc(-0.8, 0, 0.12, 0, 7); ctx.arc(0.8, 0, 0.12, 0, 7); ctx.stroke();
        if (+p.closed) line(ctx, [-0.8, 0, 0.8, -0.1]); else line(ctx, [-0.8, 0, 0.6, -0.8]);
        break;
      case 'AM':
        line(ctx, [-2, 0, -0.8, 0]); line(ctx, [0.8, 0, 2, 0]);
        ctx.beginPath(); ctx.arc(0, 0, 0.8, 0, 7); ctx.stroke();
        ctx.font = 'bold 0.8px sans-serif'; ctx.fillStyle = ctx.strokeStyle; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('A', 0, 0.05);
        break;
      case 'GND':
        line(ctx, [0, 0, 0, 0.45]); line(ctx, [-0.7, 0.45, 0.7, 0.45]); line(ctx, [-0.45, 0.7, 0.45, 0.7]); line(ctx, [-0.2, 0.95, 0.2, 0.95]);
        break;
      case 'PROBE': {
        const col = PROBEC[p.ch] || PROBEC.A;
        line(ctx, [0, 0, 0, -0.8]);
        ctx.save(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -1.1, 0.48, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 0.6px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.ch, 0, -1.07); ctx.restore();
        break;
      }
      case 'OPAMP':
        ctx.beginPath(); ctx.moveTo(-1.3, -1.7); ctx.lineTo(1.5, 0); ctx.lineTo(-1.3, 1.7); ctx.closePath(); ctx.stroke();
        line(ctx, [-2, -1, -1.3, -1]); line(ctx, [-2, 1, -1.3, 1]); line(ctx, [1.5, 0, 2, 0]);
        ctx.lineWidth *= 0.9; line(ctx, [-1.05, -1, -0.65, -1]); line(ctx, [-1.05, 1, -0.65, 1]); line(ctx, [-0.85, 0.8, -0.85, 1.2]);
        break;
      case 'SCR':
        line(ctx, [-2, 0, -0.5, 0]); line(ctx, [0.5, 0, 2, 0]);
        ctx.beginPath(); ctx.moveTo(-0.5, -0.55); ctx.lineTo(0.5, 0); ctx.lineTo(-0.5, 0.55); ctx.closePath(); ctx.stroke();
        line(ctx, [0.5, -0.55, 0.5, 0.55]); line(ctx, [0.5, 0.3, 1, 0.8, 1, 2]);
        if (st && st.on) { ctx.save(); ctx.fillStyle = '#ff4f00'; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(-0.5, -0.55); ctx.lineTo(0.5, 0); ctx.lineTo(-0.5, 0.55); ctx.fill(); ctx.restore(); }
        break;
      case 'NPN':
        ctx.beginPath(); ctx.arc(0.2, 0, 1.05, 0, 7); ctx.stroke();
        line(ctx, [-2, 0, -0.3, 0]); ctx.lineWidth *= 1.6; line(ctx, [-0.3, -0.6, -0.3, 0.6]); ctx.lineWidth /= 1.6;
        line(ctx, [-0.3, -0.3, 1, -1.1, 1, -2]); line(ctx, [-0.3, 0.3, 1, 1.1, 1, 2]);
        ctx.beginPath(); ctx.moveTo(1, 1.1); ctx.lineTo(0.55, 1.05); ctx.lineTo(0.8, 0.7); ctx.closePath(); ctx.fillStyle = ctx.strokeStyle; ctx.fill();
        break;
    }
  }

  function label(c) {
    const p = c.props, f = VL.fmtSI;
    switch (c.type) {
      case 'R': return f(+p.R, 'Ω');
      case 'POT': return f(+p.R, 'Ω') + ' ' + Math.round(p.pos) + '%';
      case 'C': return f(+p.C, 'F') + (p.kind === 'electrolytic' ? ' ' + f(+p.Vmax, 'V') : '');
      case 'L': return f(+p.L, 'H');
      case 'VDC': return f(+p.V, 'V') + (p.Ilim ? '\n' + f(+p.Ilim, 'A') + ' max' : '');
      case 'VAC': return p.wave === 'dc' ? f(+p.offset, 'V') : f(+p.amp, 'V') + '\n' + f(+p.freq, 'Hz');
      case 'Z': return f(+p.Vz, 'V');
      case 'LED': return f(+p.Vf, 'V');
      case 'OPAMP': return '';
      case 'PROBE': return '';
      default: return '';
    }
  }
  // where the value label sits, in local units, before rotation
  const LABEL_AT = { R: [0, -1.1], POT: [1.1, -1.1], C: [0, -1.3], L: [0, -0.95], VDC: [1.4, 0], VAC: [1.4, 0], Z: [0, -1.2], LED: [0, 1.1] };

  function makeIcon(type, size) {
    const cv = document.createElement('canvas'); const dpr = window.devicePixelRatio || 1;
    cv.width = cv.height = size * dpr; cv.style.width = cv.style.height = size + 'px';
    const ctx = cv.getContext('2d'); const s = size * dpr / 5.2;
    ctx.translate(size * dpr / 2, size * dpr / 2); ctx.scale(s, s);
    ctx.strokeStyle = cssColor('--ink');
    ctx.lineWidth = 0.13;
    const c = { type, props: Object.assign({}, VL.TYPES[type].props) };
    if (type === 'GND') ctx.translate(0, -0.5); if (type === 'PROBE') ctx.translate(0, 0.6);
    drawComp(ctx, c, { glow: type === 'LED' ? 0.7 : 0 });
    return cv;
  }

  // canvas cannot read light-dark() values, so resolve CSS colours through a probe element
  const cache = new Map(); let probe = null;
  function cssColor(name) {
    if (cache.has(name)) return cache.get(name);
    if (!probe) { probe = document.createElement('span'); probe.style.display = 'none'; document.body.appendChild(probe); }
    probe.style.color = 'var(' + name + ')';
    const v = getComputedStyle(probe).color; cache.set(name, v); return v;
  }
  const flush = () => cache.clear();
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', flush); } catch (e) {}
  new MutationObserver(flush).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style', 'class'] });
  window.cssColor = cssColor;

  window.DRAW = { BOX, drawComp, label, LABEL_AT, makeIcon, LEDC, PROBEC };
})();
