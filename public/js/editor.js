/* Breadboard editor, simulation loop, meters and diagnosis for the electronics lab */
(function () {
  const t = k => I18N.t(k);
  const $ = id => document.getElementById(id);
  const GRID = 20;

  const App = window.App = {
    circ: { comps: [], wires: [] },
    nextId: 1,
    view: { ox: 0, oy: 0, z: 1 },
    tool: 'select', placeType: null, ghostRot: 0,
    sel: null, // {kind:'comp'|'wire', ref}
    running: false, speed: 1, sim: null, dt: 1e-5,
    undoStack: [], redoStack: [],
    issues: [], live: {},
    onCircuitChange: [],
    expMode: null
  };

  let cv, ctx, hover = null, wireStart = null, drag = null, pan = null, downAt = null;

  // ---------- helpers ----------
  const css = n => window.cssColor(n);
  const px = () => GRID * App.view.z;
  const toScreen = (x, y) => [App.view.ox + x * px(), App.view.oy + y * px()];
  const toWorld = (sx, sy) => [(sx - App.view.ox) / px(), (sy - App.view.oy) / px()];
  function newComp(type, x, y, rot, props) {
    return { id: 'p' + (App.nextId++), type, x, y, rot: rot || 0, props: Object.assign({}, VL.TYPES[type].props, props || {}) };
  }
  App.newComp = newComp;

  function snapshot() { return JSON.stringify({ c: App.circ, n: App.nextId }); }
  function pushUndo() { App.undoStack.push(snapshot()); if (App.undoStack.length > 100) App.undoStack.shift(); App.redoStack = []; }
  function restore(s) { const o = JSON.parse(s); App.circ = o.c; App.nextId = o.n; App.sel = null; changed(true); }
  App.undo = () => { if (!App.undoStack.length) return; App.redoStack.push(snapshot()); restore(App.undoStack.pop()); };
  App.redo = () => { if (!App.redoStack.length) return; App.undoStack.push(snapshot()); restore(App.redoStack.pop()); };

  function changed(topology) {
    if (topology) rebuildSim();
    renderProps();
    if (!App.expMode) { try { localStorage.setItem('vlab.draft', snapshot()); } catch (e) {} }
    App.onCircuitChange.forEach(f => f());
    App.dirty = true;
  }
  App.changed = changed;

  function rebuildSim() {
    App.sim = App.circ.comps.length ? VL.createSim(App.circ) : null;
    App.burnt = new Set();
    SCOPE.clear();
    computeDt();
    App.issues = App.sim ? App.sim.net.warnings.slice() : [];
  }
  App.rebuildSim = rebuildSim;

  function computeDt() {
    let dt = SCOPE.S.tdiv * 10 / 1000;
    for (const c of App.circ.comps) if (c.type === 'VAC' && +c.props.freq > 0) dt = Math.min(dt, 1 / (+c.props.freq * 400));
    App.dt = Math.max(dt, 1e-8);
  }
  App.computeDt = computeDt;

  // ---------- hit tests ----------
  function hitComp(wx, wy) {
    for (let i = App.circ.comps.length - 1; i >= 0; i--) {
      const c = App.circ.comps[i];
      const [lx, ly] = VL.rotPt([wx - c.x, wy - c.y], (4 - (c.rot || 0)) % 4);
      const b = DRAW.BOX[c.type];
      if (lx >= b[0] - 0.25 && lx <= b[2] + 0.25 && ly >= b[1] - 0.25 && ly <= b[3] + 0.25) return c;
    }
    return null;
  }
  function hitWire(wx, wy) {
    let best = null, bd = 0.35;
    for (const w of App.circ.wires) {
      const dx = w.x2 - w.x1, dy = w.y2 - w.y1, L2 = dx * dx + dy * dy || 1;
      let u = ((wx - w.x1) * dx + (wy - w.y1) * dy) / L2; u = Math.max(0, Math.min(1, u));
      const d = Math.hypot(wx - (w.x1 + u * dx), wy - (w.y1 + u * dy));
      if (d < bd) { bd = d; best = w; }
    }
    return best;
  }
  function pointUsed(x, y) {
    for (const c of App.circ.comps) for (let i = 0; i < VL.TYPES[c.type].pins.length; i++) { const p = VL.pinPos(c, i); if (p[0] === x && p[1] === y) return true; }
    for (const w of App.circ.wires) {
      if ((w.x1 === x && w.y1 === y) || (w.x2 === x && w.y2 === y)) return true;
      if (w.y1 === w.y2 && y === w.y1 && x > Math.min(w.x1, w.x2) && x < Math.max(w.x1, w.x2)) return true;
      if (w.x1 === w.x2 && x === w.x1 && y > Math.min(w.y1, w.y2) && y < Math.max(w.y1, w.y2)) return true;
    }
    return false;
  }
  function addWirePath(a, b) {
    if (a[0] === b[0] && a[1] === b[1]) return;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (dx === 0 || dy === 0) App.circ.wires.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
    else if (Math.abs(dx) >= Math.abs(dy)) { App.circ.wires.push({ x1: a[0], y1: a[1], x2: b[0], y2: a[1] }, { x1: b[0], y1: a[1], x2: b[0], y2: b[1] }); }
    else { App.circ.wires.push({ x1: a[0], y1: a[1], x2: a[0], y2: b[1] }, { x1: a[0], y1: b[1], x2: b[0], y2: b[1] }); }
  }

  // ---------- tools ----------
  App.setTool = function (tool, type) {
    App.tool = tool; App.placeType = type || null; wireStart = null;
    document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === tool));
    document.querySelectorAll('[data-part]').forEach(b => b.setAttribute('aria-pressed', tool === 'place' && b.dataset.part === type));
    const hint = { place: 'hintPlace', wire: 'hintWire', delete: 'hintDel', select: 'hintSel' }[tool];
    $('hint').textContent = t(hint);
    cv && (cv.style.cursor = tool === 'select' ? 'default' : 'crosshair');
  };
  App.rotateSel = function () {
    if (App.tool === 'place') { App.ghostRot = (App.ghostRot + 1) % 4; return; }
    if (App.sel && App.sel.kind === 'comp') { pushUndo(); App.sel.ref.rot = ((App.sel.ref.rot || 0) + 1) % 4; changed(true); }
  };
  App.deleteSel = function () {
    if (!App.sel) return; pushUndo();
    if (App.sel.kind === 'comp') App.circ.comps = App.circ.comps.filter(c => c !== App.sel.ref);
    else App.circ.wires = App.circ.wires.filter(w => w !== App.sel.ref);
    App.sel = null; changed(true);
  };
  App.clearAll = function () { pushUndo(); App.circ = { comps: [], wires: [] }; App.sel = null; changed(true); };

  // ---------- pointer ----------
  function evPos(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function onDown(e) {
    cv.setPointerCapture(e.pointerId);
    const [sx, sy] = evPos(e), [wx, wy] = toWorld(sx, sy), g = [Math.round(wx), Math.round(wy)];
    downAt = [sx, sy];
    if (e.button === 2) { wireStart = null; if (App.tool !== 'select') App.setTool('select'); return; }
    if (App.tool === 'place') {
      pushUndo(); const c = newComp(App.placeType, g[0], g[1], App.ghostRot);
      if (c.type === 'PROBE' && App.circ.comps.some(x => x.type === 'PROBE' && x.props.ch === 'A')) c.props.ch = 'B';
      App.circ.comps.push(c); App.sel = { kind: 'comp', ref: c }; window.LOG && LOG.ev('part_place', { type: c.type, x: c.x, y: c.y, r: c.rot });
      if (!e.shiftKey) App.setTool('select');
      changed(true); return;
    }
    if (App.tool === 'wire') {
      if (!wireStart) { wireStart = g; return; }
      if (g[0] === wireStart[0] && g[1] === wireStart[1]) { wireStart = null; return; }
      pushUndo(); const joins = pointUsed(g[0], g[1]); addWirePath(wireStart, g); changed(true); window.LOG && LOG.ev('wire_add', { a: wireStart, b: g });
      wireStart = joins ? null : g; return;
    }
    if (App.tool === 'delete') {
      const c = hitComp(wx, wy), w = c ? null : hitWire(wx, wy);
      if (c || w) { window.LOG && LOG.ev('delete', { type: c ? c.type : 'wire' }); pushUndo(); if (c) App.circ.comps = App.circ.comps.filter(x => x !== c); else App.circ.wires = App.circ.wires.filter(x => x !== w); App.sel = null; changed(true); }
      return;
    }
    // select
    const c = hitComp(wx, wy);
    if (c) {
      App.sel = { kind: 'comp', ref: c };
      const pins = VL.TYPES[c.type].pins.map((_, i) => VL.pinPos(c, i));
      drag = { c, dx: c.x - wx, dy: c.y - wy, x0: c.x, y0: c.y, pins, snap: snapshot(), moved: false };
      renderProps(); return;
    }
    const w = hitWire(wx, wy);
    if (w) { App.sel = { kind: 'wire', ref: w }; renderProps(); return; }
    App.sel = null; renderProps();
    pan = { sx, sy, ox: App.view.ox, oy: App.view.oy }; App.userView = true;
  }
  function onMove(e) {
    const [sx, sy] = evPos(e), [wx, wy] = toWorld(sx, sy);
    hover = { wx, wy, gx: Math.round(wx), gy: Math.round(wy), sx, sy };
    if (drag) {
      const nx = Math.round(wx + drag.dx), ny = Math.round(wy + drag.dy);
      if (nx !== drag.c.x || ny !== drag.c.y) {
        const ddx = nx - drag.c.x, ddy = ny - drag.c.y;
        // stretch attached wire ends along with the part
        const cur = VL.TYPES[drag.c.type].pins.map((_, i) => VL.pinPos(drag.c, i));
        for (const w of App.circ.wires) for (const p of cur) {
          if (w.x1 === p[0] && w.y1 === p[1]) { w.x1 += ddx; w.y1 += ddy; }
          else if (w.x2 === p[0] && w.y2 === p[1]) { w.x2 += ddx; w.y2 += ddy; }
        }
        drag.c.x = nx; drag.c.y = ny; drag.moved = true;
      }
    }
    if (pan) { App.view.ox = pan.ox + sx - pan.sx; App.view.oy = pan.oy + sy - pan.sy; }
  }
  function onUp(e) {
    if (drag) {
      if (drag.moved) { App.undoStack.push(drag.snap); App.redoStack = []; App.circ.wires = App.circ.wires.filter(w => w.x1 !== w.x2 || w.y1 !== w.y2); changed(true); }
      else if (drag.c.type === 'SW') { pushUndo(); drag.c.props.closed = +drag.c.props.closed ? 0 : 1; changed(false); }
    }
    drag = null; pan = null;
  }
  function onWheel(e) {
    e.preventDefault();
    const [sx, sy] = evPos(e); App.zoomAt(sx, sy, e.deltaY < 0 ? 1.12 : 1 / 1.12);
  }
  App.zoomAt = function (sx, sy, f) {
    App.userView = true; const z = Math.max(0.35, Math.min(3.5, App.view.z * f)); const [wx, wy] = toWorld(sx, sy);
    App.view.z = z; App.view.ox = sx - wx * px(); App.view.oy = sy - wy * px();
  };
  App.fit = function () {
    if (!cv) return;
    const cs = App.circ.comps; if (!cs.length) { App.view = { ox: cv.clientWidth / 2, oy: cv.clientHeight / 2, z: 1 }; return; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of cs) { const b = DRAW.BOX[c.type]; for (const [x, y] of [[b[0], b[1]], [b[2], b[3]]]) { const r = VL.rotPt([x, y], c.rot || 0); x0 = Math.min(x0, c.x + r[0]); x1 = Math.max(x1, c.x + r[0]); y0 = Math.min(y0, c.y + r[1]); y1 = Math.max(y1, c.y + r[1]); } }
    for (const w of App.circ.wires) { x0 = Math.min(x0, w.x1, w.x2); x1 = Math.max(x1, w.x1, w.x2); y0 = Math.min(y0, w.y1, w.y2); y1 = Math.max(y1, w.y1, w.y2); }
    const W = cv.clientWidth, H = cv.clientHeight, m = 3;
    const z = Math.max(0.4, Math.min(1.8, Math.min(W / ((x1 - x0 + 2 * m) * GRID), H / ((y1 - y0 + 2 * m) * GRID))));
    App.view.z = z; App.view.ox = W / 2 - ((x0 + x1) / 2) * px(); App.view.oy = H / 2 - ((y0 + y1) / 2) * px();
  };

  // ---------- render ----------
  function nodeVoltageAt(x, y) {
    if (!App.sim) return null; const n = App.sim.net.nodeOf(x, y); if (n < 0) return null; return App.sim.nodeV(n);
  }
  function vColor(v) {
    if (!App.running || v == null) return css('--wire');
    const m = Math.max(1, App.vScale || 10), k = Math.max(-1, Math.min(1, v / m));
    if (Math.abs(k) < 0.02) return css('--wire');
    return k > 0 ? `rgba(255,79,0,${0.35 + 0.65 * k})` : `rgba(0,150,220,${0.35 - 0.65 * k})`;
  }
  function render() {
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = css('--board'); ctx.fillRect(0, 0, W, H);
    // grid dots
    const p = px(), [gx0, gy0] = toWorld(0, 0), [gx1, gy1] = toWorld(W, H);
    ctx.fillStyle = css('--grid');
    if (p > 9) for (let x = Math.floor(gx0); x <= gx1; x++) for (let y = Math.floor(gy0); y <= gy1; y++) { const [sx, sy] = toScreen(x, y); ctx.fillRect(sx - 0.75, sy - 0.75, 1.5, 1.5); }
    // wires
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.5, 2.2 * App.view.z);
    const cnt = new Map(); const bump = (x, y) => { const k = x + ',' + y; cnt.set(k, (cnt.get(k) || 0) + 1); };
    for (const w of App.circ.wires) {
      const v = nodeVoltageAt(w.x1, w.y1);
      ctx.strokeStyle = App.sel && App.sel.ref === w ? css('--accent') : vColor(v);
      const [a, b] = toScreen(w.x1, w.y1), [c, d] = toScreen(w.x2, w.y2);
      ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
      bump(w.x1, w.y1); bump(w.x2, w.y2);
    }
    for (const c of App.circ.comps) for (let i = 0; i < VL.TYPES[c.type].pins.length; i++) { const q = VL.pinPos(c, i); bump(q[0], q[1]); }
    const tpts = [];
    for (const w of App.circ.wires) tpts.push([w.x1, w.y1, w], [w.x2, w.y2, w]);
    for (const c of App.circ.comps) for (let i = 0; i < VL.TYPES[c.type].pins.length; i++) { const q = VL.pinPos(c, i); tpts.push([q[0], q[1], null]); }
    for (const [x, y, w] of tpts) for (const o of App.circ.wires) {
      if (o === w) continue;
      if ((o.y1 === o.y2 && y === o.y1 && x > Math.min(o.x1, o.x2) && x < Math.max(o.x1, o.x2)) || (o.x1 === o.x2 && x === o.x1 && y > Math.min(o.y1, o.y2) && y < Math.max(o.y1, o.y2))) bump(x, y), bump(x, y);
    }
    // parts
    const ink = css('--ink'), acc = css('--accent');
    for (const c of App.circ.comps) {
      const [sx, sy] = toScreen(c.x, c.y);
      const sel = App.sel && App.sel.ref === c, flagged = App.flagged && App.flagged.has(c.id);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate((c.rot || 0) * Math.PI / 2); ctx.scale(p, p);
      ctx.strokeStyle = sel ? acc : flagged ? '#e8251a' : ink; ctx.lineWidth = 2.1 / p * Math.max(0.8, App.view.z);
      DRAW.drawComp(ctx, c, App.live[c.id]);
      ctx.restore();
      // pins
      for (let i = 0; i < VL.TYPES[c.type].pins.length; i++) {
        const q = VL.pinPos(c, i), [a, b] = toScreen(q[0], q[1]);
        if ((cnt.get(q[0] + ',' + q[1]) || 0) < 2 && c.type !== 'GND') { ctx.strokeStyle = '#e8251a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(a, b, 3.2, 0, 7); ctx.stroke(); }
      }
      // label, kept upright
      const lab = DRAW.label(c);
      if (lab) {
        let off = DRAW.LABEL_AT[c.type] || [0, -1.2], rot = c.rot || 0;
        if ((c.type === 'VDC' || c.type === 'VAC') && rot % 2) { off = [0, 1.5]; rot = 0; } // sources lying flat: label underneath
        const r = VL.rotPt(off, rot), [lx, ly] = toScreen(c.x + r[0], c.y + r[1]);
        const fs = Math.max(10, 12 * App.view.z);
        ctx.font = `500 ${fs}px Geist, "Hind Siliguri", sans-serif`; ctx.fillStyle = css('--ink2');
        ctx.textAlign = Math.abs(r[0]) > Math.abs(r[1]) ? (r[0] > 0 ? 'left' : 'right') : 'center';
        const lines = lab.split('\n');
        ctx.textBaseline = r[1] > 0.5 && Math.abs(r[1]) >= Math.abs(r[0]) ? 'top' : r[1] < -0.5 && Math.abs(r[1]) >= Math.abs(r[0]) ? 'bottom' : 'middle';
        const y0 = ctx.textBaseline === 'middle' ? ly - (lines.length - 1) * fs * 0.55 : ctx.textBaseline === 'bottom' ? ly - (lines.length - 1) * fs * 1.1 : ly;
        lines.forEach((ln, i) => ctx.fillText(ln, lx, y0 + i * fs * 1.1));
      }
      if (c.type === 'AM' && App.sim && App.running) {
        const e = App.sim.elById(c.id); if (e) { const [ax, ay] = toScreen(c.x, c.y); ctx.font = `600 ${Math.max(10, 12 * App.view.z)}px Geist, sans-serif`; ctx.fillStyle = acc; ctx.textAlign = 'center'; const r = VL.rotPt([0, 1.5], (c.rot || 0) % 2 ? 1 : 0); ctx.fillText(VL.fmtSI(App.sim.current(e), 'A'), ax + (c.rot % 2 ? 2.2 * p : 0), ay + (c.rot % 2 ? 0 : 1.5 * p)); }
      }
    }
    // junction dots
    ctx.fillStyle = ink;
    for (const [k, n] of cnt) if (n >= 3) { const [x, y] = k.split(',').map(Number); const [a, b] = toScreen(x, y); ctx.beginPath(); ctx.arc(a, b, 3.3 * Math.max(0.8, App.view.z), 0, 7); ctx.fill(); }
    // ghost / wire preview / hover meter
    if (hover && App.tool === 'place' && App.placeType) {
      ctx.save(); ctx.globalAlpha = 0.45; const [sx, sy] = toScreen(hover.gx, hover.gy);
      ctx.translate(sx, sy); ctx.rotate(App.ghostRot * Math.PI / 2); ctx.scale(p, p); ctx.strokeStyle = acc; ctx.lineWidth = 2 / p;
      DRAW.drawComp(ctx, { type: App.placeType, props: VL.TYPES[App.placeType].props }, null); ctx.restore();
    }
    if (hover && App.tool === 'wire') {
      const [a, b] = toScreen(hover.gx, hover.gy); ctx.strokeStyle = acc; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(a, b, 5, 0, 7); ctx.stroke();
      if (wireStart) {
        ctx.setLineDash([5, 4]); ctx.beginPath(); const s = toScreen(wireStart[0], wireStart[1]);
        const dx = hover.gx - wireStart[0], dy = hover.gy - wireStart[1];
        const mid = Math.abs(dx) >= Math.abs(dy) ? toScreen(hover.gx, wireStart[1]) : toScreen(wireStart[0], hover.gy);
        ctx.moveTo(s[0], s[1]); ctx.lineTo(mid[0], mid[1]); ctx.lineTo(a, b); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    if (hover && App.sim && App.tool === 'select' && !drag && !pan) {
      const v = pointUsed(hover.gx, hover.gy) && Math.hypot(hover.wx - hover.gx, hover.wy - hover.gy) < 0.45 ? nodeVoltageAt(hover.gx, hover.gy) : null;
      if (v != null) {
        const txt = VL.fmtSI(v, 'V'); ctx.font = '600 12px Geist, sans-serif'; const tw = ctx.measureText(txt).width;
        const [a, b] = toScreen(hover.gx, hover.gy);
        ctx.fillStyle = 'rgba(20,21,23,0.9)'; ctx.fillRect(a + 8, b - 26, tw + 12, 20); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, a + 14, b - 16);
      }
    }
  }

  // ---------- simulation loop ----------
  let lastFrame = 0, propTick = 0;
  function frame(ts) {
    const dtWall = Math.min(0.05, (ts - (lastFrame || ts)) / 1000); lastFrame = ts;
    if (App.running && App.sim && !App.sim.failed) {
      const span = SCOPE.S.tdiv * 10 * App.speed * dtWall;
      let steps = Math.min(6000, Math.max(1, Math.round(span / App.dt)));
      const pa = App.circ.comps.find(c => c.type === 'PROBE' && c.props.ch === 'A'), pb = App.circ.comps.find(c => c.type === 'PROBE' && c.props.ch === 'B');
      SCOPE.S.hasA = !!pa; SCOPE.S.hasB = !!pb;
      const na = pa ? App.sim.net.compNodes[pa.id][0] : -1, nb = pb ? App.sim.net.compNodes[pb.id][0] : -1;
      let vmax = 0;
      for (let s = 0; s < steps; s++) {
        App.sim.step(App.dt);
        const va = na >= 0 ? App.sim.nodeV(na) : 0, vb = nb >= 0 ? App.sim.nodeV(nb) : 0;
        SCOPE.push(App.sim.t, va, vb);
      }
      for (let n = 1; n < App.sim.net.nNodes; n++) vmax = Math.max(vmax, Math.abs(App.sim.nodeV(n)));
      App.vScale = vmax;
      updateLive();
      if (App.sim.failed && !App.issues.some(i => i.code === 'singular')) { App.issues.push({ code: 'singular' }); App.showDiag(); }
    }
    render();
    SCOPE.draw($('scope'));
    if (++propTick % 6 === 0) { updateMeters(); updateScopeReadout(); $('simtime').textContent = App.sim ? VL.fmtSI(App.sim.t, 's') : '0 s'; }
    requestAnimationFrame(frame);
  }
  // live state of every part for drawing, plus physical damage and fault detection
  function raise(code, id, data) {
    if (App.issues.some(x => x.code === code && x.id === id)) return;
    App.issues.push({ code, id }); window.LOG && LOG.ev('fault', Object.assign({ code, type: id && (App.circ.comps.find(c => c.id === id) || {}).type }, data || {}));
    if (['short', 'ledburn', 'ledreverse', 'capreverse', 'capover'].includes(code)) App.showDiag();
  }
  function updateLive() {
    const sim = App.sim; App.live = {}; let shorts = [];
    for (const e of sim.els) {
      const k = e.c.type, p = e.c.props, id = e.c.id;
      const v = sim.pinV(id, 0) - (VL.TYPES[k].pins.length > 1 ? sim.pinV(id, 1) : 0);
      if (k === 'LED') {
        const i = sim.current(e), imax = +p.Imax || 0.02;
        if (i > imax * 1.5 && !App.burnt.has(id)) { App.burnt.add(id); raise('ledburn', id, { i }); }
        if (v < -4.8 && !App.burnt.has(id)) { App.burnt.add(id); raise('ledreverse', id, { v }); }
        App.live[id] = { glow: App.burnt.has(id) ? 0 : Math.max(0, Math.min(1, i / imax)), burnt: App.burnt.has(id) };
      } else if (k === 'SCR') App.live[id] = { on: e.st.on };
      else if (k === 'R') {
        const i = sim.current(e), pw = i * i * +p.R, pmax = +p.Pmax || 0.25;
        if (pw > pmax) { raise('rhot', id, { pw }); App.live[id] = { hot: pw / pmax }; }
      } else if (k === 'C') {
        if (p.kind === 'electrolytic' && v < -1) { raise('capreverse', id, { v }); App.live[id] = { damaged: true }; }
        if (Math.abs(v) > (+p.Vmax || 50)) { raise('capover', id, { v }); App.live[id] = { damaged: true }; }
      } else if (k === 'VDC') {
        const short = e.st.cc && Math.abs(v) < Math.abs(+p.V) * 0.05;
        App.live[id] = { cc: e.st.cc, short };
        if (short) { shorts.push(id); raise('short', id); }
      } else if (k === 'VAC') {
        const i = Math.abs(sim.current(e));
        if (i > 3) { App.live[id] = { short: true }; shorts.push(id); raise('short', id, { i }); }
      }
    }
    const al = $('alarm');
    if (al) { al.hidden = !shorts.length; if (shorts.length) al.textContent = t('alarmShort'); }
  }

  // ---------- properties & meters ----------
  // editable properties: [key, unit, kind]; labels come from the i18n table (f_<key>)
  const FIELDS = {
    R: [['R', 'Ω'], ['Pmax', 'W', 'pmax']], POT: [['R', 'Ω'], ['pos', '%', 'range']],
    C: [['C', 'F'], ['kind', '', 'ckind'], ['Vmax', 'V']], L: [['L', 'H']],
    VDC: [['V', 'V'], ['Ilim', 'A']],
    VAC: [['wave', '', 'wave'], ['amp', 'V'], ['freq', 'Hz'], ['offset', 'V'], ['duty', '%'], ['delay', 's'], ['Rs', 'Ω']],
    LED: [['color', '', 'color'], ['Vf', 'V'], ['Imax', 'A']], Z: [['Vz', 'V']], SW: [['closed', '', 'switch']], PROBE: [['ch', '', 'ch']],
    OPAMP: [['A', ''], ['Vsat', 'V']], SCR: [['Igt', 'A'], ['Ih', 'A']], NPN: [['beta', '']]
  };
  const NAMES = {
    R: ['রেজিস্টর', 'Resistor'], POT: ['পোটেনশিওমিটার', 'Potentiometer'], C: ['ক্যাপাসিটর', 'Capacitor'], L: ['ইন্ডাক্টর', 'Inductor'],
    VDC: ['DC সোর্স', 'DC source'], VAC: ['ফাংশন জেনারেটর', 'Function generator'], D: ['ডায়োড', 'Diode'], LED: ['LED', 'LED'],
    Z: ['জেনার ডায়োড', 'Zener diode'], SW: ['সুইচ', 'Switch'], AM: ['অ্যামিটার', 'Ammeter'], GND: ['গ্রাউন্ড', 'Ground'],
    PROBE: ['স্কোপ প্রোব', 'Scope probe'], OPAMP: ['অপ-অ্যাম্প', 'Op-amp'], SCR: ['SCR (থাইরিস্টর)', 'SCR (thyristor)'], NPN: ['NPN ট্রানজিস্টর', 'NPN transistor']
  };
  App.NAMES = NAMES;
  const nm = k => NAMES[k][I18N.lang === 'bn' ? 0 : 1];
  App.partName = nm;

  function renderProps() {
    const box = $('props'); if (!box) return;
    if (App.onSel) App.onSel();
    if (!App.sel || App.sel.kind !== 'comp') { box.innerHTML = `<p class="muted">${t('noSel')}</p>`; return; }
    const c = App.sel.ref, f = FIELDS[c.type] || [];
    let h = `<div class="phead"><b>${nm(c.type)}</b><span class="muted">${c.id}</span></div><div class="fields">`;
    for (const [k, u, kind] of f) {
      const v = c.props[k], id = 'f_' + k, lab = t('fl_' + k) !== 'fl_' + k ? t('fl_' + k) : k;
      const opts = list => list.map(o => `<option value="${o[0]}" ${String(o[0]) === String(v) ? 'selected' : ''}>${o[1]}</option>`).join('');
      if (kind === 'wave') h += `<label>${lab}<select id="${id}">${opts([['sine', t('w_sine')], ['square', t('w_square')], ['triangle', t('w_triangle')], ['pulse', t('w_pulse')], ['dc', 'DC']])}</select></label>`;
      else if (kind === 'color') h += `<div class="swatches" role="radiogroup" aria-label="${lab}">${Object.entries(VL.LED_TYPES).map(([n, d]) => `<button type="button" role="radio" aria-checked="${n === v}" data-led="${n}" title="${t('led_' + n)} · ${d.Vf} V" style="--sw:${d.rgb}"><i></i><span>${t('led_' + n)}</span></button>`).join('')}</div>`;
      else if (kind === 'ch') h += `<label>${lab}<select id="${id}">${opts([['A', 'A'], ['B', 'B']])}</select></label>`;
      else if (kind === 'ckind') h += `<label>${lab}<select id="${id}">${opts([['ceramic', t('c_ceramic')], ['electrolytic', t('c_electrolytic')]])}</select></label>`;
      else if (kind === 'pmax') h += `<label>${lab}<select id="${id}">${opts([[0.125, '1/8 W'], [0.25, '1/4 W'], [0.5, '1/2 W'], [1, '1 W'], [2, '2 W'], [5, '5 W']])}</select></label>`;
      else if (kind === 'switch') h += `<label>${lab}<button id="${id}" class="btn sm">${+v ? t('on') : t('off')}</button></label>`;
      else if (kind === 'range') h += `<label>${lab} (${u})<input id="${id}" type="range" min="1" max="100" value="${v}"></label>`;
      else h += `<label>${lab}${u ? ' (' + u + ')' : ''}<input id="${id}" inputmode="decimal" value="${typeof v === 'number' ? VL.fmtSI(v, '', 4).replace(' ', '').replace('µ', 'u') : v}"></label>`;
    }
    h += `</div><div id="meter" class="meter"></div><div class="row"><button class="btn sm" onclick="App.rotateSel()">${t('rotate')}</button><button class="btn sm" onclick="App.deleteSel()">${t('del')}</button></div>`;
    box.innerHTML = h;
    box.querySelectorAll('[data-led]').forEach(b => b.onclick = () => {
      pushUndo(); c.props.color = b.dataset.led; c.props.Vf = VL.LED_TYPES[b.dataset.led].Vf;
      window.LOG && LOG.ev('prop_change', { type: 'LED', k: 'color', v: c.props.color }); changed(true); renderProps();
    });
    for (const [k, , kind] of f) {
      const el = $('f_' + k); if (!el) continue;
      if (kind === 'switch') el.onclick = () => { pushUndo(); c.props.closed = +c.props.closed ? 0 : 1; changed(false); };
      else el.onchange = el.oninput = () => {
        let v = el.value;
        if (!kind) { const n = VL.parseSI(v); if (!isFinite(n)) { el.classList.add('bad'); return; } el.classList.remove('bad'); v = n; }
        else if (kind === 'range' || kind === 'pmax') v = +v;
        if (c.props[k] === v) return;
        if (el._u !== 1) { pushUndo(); el._u = 1; setTimeout(() => el._u = 0, 800); }
        c.props[k] = v; window.LOG && LOG.ev('prop_change', { type: c.type, k, v });
        const needRebuild = ['LED', 'Z'].includes(c.type) || (c.type === 'VAC' && k === 'freq');
        if (needRebuild) App.burnt && App.burnt.delete(c.id);
        if (c.type === 'VAC' && k === 'freq') computeDt();
        changed(needRebuild);
        if (kind !== 'range' && document.activeElement !== el) renderProps();
      };
    }
    updateMeters();
  }
  App.renderProps = renderProps;

  function updateMeters() {
    const fm = $('fmeter');
    if (!App.sel || App.sel.kind !== 'comp' || !App.sim || ['GND', 'PROBE'].includes(App.sel.ref.type)) { if (fm) fm.hidden = true; }
    const m = $('meter') || document.createElement('div'); if (!App.sel || App.sel.kind !== 'comp') return;
    const c = App.sel.ref; if (!App.sim) { m.innerHTML = ''; return; }
    const e = App.sim.elById(c.id); if (!e) return;
    const pins = VL.TYPES[c.type].pins.length;
    let rows = [];
    if (pins === 2) {
      const v = App.sim.pinV(c.id, 0) - App.sim.pinV(c.id, 1), i = App.sim.current(e);
      rows = [[t('voltage'), VL.fmtSI(v, 'V')], [t('current'), VL.fmtSI(i, 'A')], [t('power'), VL.fmtSI(Math.abs(v * i), 'W')]];
    } else if (pins === 3) {
      const lbl = c.type === 'OPAMP' ? ['V−', 'V+', 'Vout'] : c.type === 'SCR' ? ['VA', 'VK', 'VG'] : ['VB', 'VC', 'VE'];
      rows = lbl.map((l, i) => [l, VL.fmtSI(App.sim.pinV(c.id, i), 'V')]);
      if (c.type === 'SCR') rows.push(['State', e.st.on ? 'ON' : 'OFF']);
    } else rows = [[t('voltage'), VL.fmtSI(App.sim.pinV(c.id, 0), 'V')]];
    m.innerHTML = rows.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
    if (fm && !['GND', 'PROBE'].includes(c.type)) { fm.innerHTML = `<div class="fmh">${nm(c.type)} ${c.id}</div>` + m.innerHTML; fm.hidden = false; }
  }

  function updateScopeReadout() {
    const L = SCOPE.S.last, box = $('scoperead'); if (!box) return;
    const f = (s, col, name) => s ? `<div class="sr"><i style="background:${col}"></i><b>${name}</b> ${t('vmax')} ${VL.fmtSI(s.max, 'V')} · ${t('vmin')} ${VL.fmtSI(s.min, 'V')} · Vpp ${VL.fmtSI(s.pp, 'V')} · ${t('vavg')} ${VL.fmtSI(s.avg, 'V')} · RMS ${VL.fmtSI(s.rms, 'V')} · ${t('freq')} ${isFinite(s.f) ? VL.fmtSI(s.f, 'Hz') : '—'}</div>` : '';
    box.innerHTML = L ? f(L.a, '#ff6a1f', 'A') + f(L.b, '#2fd3e8', 'B') : `<div class="sr muted">${t('d_noprobe')}</div>`;
  }

  // ---------- diagnosis ----------
  App.diagnose = function () {
    if (document.body.classList.contains('exam')) return;
    const issues = App.sim ? App.sim.net.warnings.slice() : [];
    if (App.sim && App.sim.failed) issues.push({ code: 'singular' });
    for (const i of App.issues) if (['ledburn', 'rhot'].includes(i.code)) issues.push(i);
    if (!App.circ.comps.some(c => c.type === 'PROBE')) issues.push({ code: 'noprobe' });
    App.issues = issues; App.showDiag(); window.LOG && LOG.ev('diagnose', { codes: issues.map(i => i.code) });
  };
  App.showDiag = function () {
    if (document.body.classList.contains('exam')) return;
    const box = $('diag'); App.flagged = new Set(App.issues.filter(i => i.id).map(i => i.id));
    const seen = new Set(), items = [];
    for (const i of App.issues) { const k = i.code + (i.id || ''); if (seen.has(k)) continue; seen.add(k); const c = i.id && App.circ.comps.find(x => x.id === i.id); items.push(`<li>${c ? '<b>' + nm(c.type) + ' ' + c.id + ':</b> ' : ''}${t('d_' + i.code)}</li>`); }
    box.innerHTML = `<div class="dh"><b>${t('diagTitle')}</b><button class="btn sm" onclick="this.closest('#diag').hidden=true;App.flagged=null">${t('close')}</button></div>` + (items.length ? `<ul>${items.join('')}</ul>` : `<p>${t('diagOk')}</p>`);
    box.hidden = false;
  };

  // ---------- run controls ----------
  App.setRunning = function (on) {
    if (on !== App.running && window.LOG) LOG.ev(on ? 'sim_run' : 'sim_pause', { n: App.circ.comps.length });
    App.running = on;
    if (on && (!App.sim || App.sim.failed)) rebuildSim();
    $('runbtn').textContent = on ? '❚❚ ' + t('pause') : '▶ ' + t('run');
    $('runbtn').classList.toggle('on', on);
  };
  App.resetSim = function () { rebuildSim(); App.live = {}; };

  App.loadCircuit = function (circ, opts) {
    App.circ = JSON.parse(JSON.stringify(circ)); App.nextId = 1;
    for (const c of App.circ.comps) { const n = parseInt(String(c.id).replace(/\D/g, '')) || 0; App.nextId = Math.max(App.nextId, n + 1); }
    App.sel = null; App.undoStack = []; App.redoStack = [];
    if (opts && opts.scope) Object.assign(SCOPE.S, opts.scope);
    syncScopeUI(); rebuildSim(); App.userView = false; App.fit(); renderProps(); App.dirty = true;
    $('diag').hidden = true; App.flagged = null;
  };

  function syncScopeUI() {
    const S = SCOPE.S;
    $('tdiv').value = S.tdiv; $('vdivA').value = S.vA; $('vdivB').value = S.vB; $('trig').value = S.trig;
  }
  App.syncScopeUI = syncScopeUI;

  App.initEditor = function () {
    cv = $('board'); ctx = cv.getContext('2d');
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('pointerleave', () => { hover = null; });
    cv.addEventListener('wheel', onWheel, { passive: false });
    cv.addEventListener('dblclick', () => { wireStart = null; });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      if (!document.body.classList.contains('v-elec')) return;
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.key === 'r' || e.key === 'R') App.rotateSel();
      else if (e.key === 'Delete' || e.key === 'Backspace') App.deleteSel();
      else if (e.key === 'Escape') { App.setTool('select'); wireStart = null; }
      else if (e.key === 'w' || e.key === 'W') App.setTool('wire');
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? App.redo() : App.undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); App.redo(); }
      else if (e.key === ' ') { e.preventDefault(); App.setRunning(!App.running); }
    });
    // scope controls
    const opt = (arr, unit) => arr.map(v => `<option value="${v}">${VL.fmtSI(v, unit)}</option>`).join('');
    $('tdiv').innerHTML = opt(SCOPE.TDIV, 's'); $('vdivA').innerHTML = opt(SCOPE.VDIV, 'V'); $('vdivB').innerHTML = opt(SCOPE.VDIV, 'V');
    $('tdiv').onchange = e => { SCOPE.S.tdiv = +e.target.value; computeDt(); SCOPE.clear(); };
    $('vdivA').onchange = e => SCOPE.S.vA = +e.target.value;
    $('vdivB').onchange = e => SCOPE.S.vB = +e.target.value;
    $('trig').onchange = e => { const v = VL.parseSI(e.target.value); if (isFinite(v)) SCOPE.S.trig = v; };
    $('autoset').onclick = () => {
      const src = App.circ.comps.find(c => c.type === 'VAC' && c.props.wave !== 'dc');
      SCOPE.autoset(src ? +src.props.freq : null); computeDt(); syncScopeUI();
    };
    syncScopeUI();
    new ResizeObserver(() => { App.dirty = true; if (!App.userView) App.fit(); }).observe(cv);
    requestAnimationFrame(frame);
  };
})();
