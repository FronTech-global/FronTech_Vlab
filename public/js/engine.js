/* LabGhor — circuit simulation engine.
   Modified nodal analysis, backward-Euler transient, Newton iteration for
   non-linear parts. Plain JS, runs in the browser and in Node (for tests). */
(function (root) {
  'use strict';

  const VT = 0.025852; // thermal voltage at 27 C

  // Component library: pins in local grid units (before rotation)
  const TYPES = {
    R:     { pins: [[-2, 0], [2, 0]], props: { R: 1000, Pmax: 0.25 } },
    POT:   { pins: [[-2, 0], [2, 0]], props: { R: 10000, pos: 50 } },
    C:     { pins: [[-2, 0], [2, 0]], props: { C: 1e-6, kind: 'ceramic', Vmax: 50 } },
    L:     { pins: [[-2, 0], [2, 0]], props: { L: 0.01 } },
    VDC:   { pins: [[0, -2], [0, 2]], props: { V: 5, Ilim: 1 } },
    VAC:   { pins: [[0, -2], [0, 2]], props: { wave: 'sine', amp: 5, freq: 50, offset: 0, duty: 50, delay: 0, Rs: 0 } },
    D:     { pins: [[-2, 0], [2, 0]], props: {} },
    LED:   { pins: [[-2, 0], [2, 0]], props: { color: 'red', Vf: 1.8, Imax: 0.02 } },
    Z:     { pins: [[-2, 0], [2, 0]], props: { Vz: 5.1 } },
    SW:    { pins: [[-2, 0], [2, 0]], props: { closed: 1 } },
    AM:    { pins: [[-2, 0], [2, 0]], props: {} },
    GND:   { pins: [[0, 0]], props: {} },
    PROBE: { pins: [[0, 0]], props: { ch: 'A' } },
    OPAMP: { pins: [[-2, -1], [-2, 1], [2, 0]], props: { A: 1e5, Vsat: 13.5 } },
    SCR:   { pins: [[-2, 0], [2, 0], [1, 2]], props: { Igt: 0.001, Ih: 0.005 } },
    NPN:   { pins: [[-2, 0], [1, -2], [1, 2]], props: { beta: 100 } } // base, collector, emitter
  };

  function rotPt(p, rot) {
    let [x, y] = p;
    for (let i = 0; i < (rot & 3); i++) [x, y] = [-y, x];
    return [x, y];
  }
  function pinPos(c, i) {
    const d = rotPt(TYPES[c.type].pins[i], c.rot || 0);
    return [c.x + d[0], c.y + d[1]];
  }
  const key = (x, y) => x + ',' + y;

  // ---------- netlist ----------
  function buildNetlist(circ) {
    const parent = new Map();
    const find = k => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
    const add = k => { if (!parent.has(k)) parent.set(k, k); };
    const union = (a, b) => { add(a); add(b); const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
    const count = new Map(); // how many things touch each point
    const touch = k => count.set(k, (count.get(k) || 0) + 1);

    const pts = [];
    for (const c of circ.comps) {
      TYPES[c.type].pins.forEach((_, i) => { const [x, y] = pinPos(c, i); const k = key(x, y); add(k); touch(k); pts.push([x, y]); });
    }
    for (const w of circ.wires) {
      const a = key(w.x1, w.y1), b = key(w.x2, w.y2);
      union(a, b); touch(a); touch(b); pts.push([w.x1, w.y1], [w.x2, w.y2]);
    }
    // T-junctions: a point lying inside a wire joins that wire
    for (const [px, py] of pts) {
      for (const w of circ.wires) {
        const onH = w.y1 === w.y2 && py === w.y1 && px > Math.min(w.x1, w.x2) && px < Math.max(w.x1, w.x2);
        const onV = w.x1 === w.x2 && px === w.x1 && py > Math.min(w.y1, w.y2) && py < Math.max(w.y1, w.y2);
        if (onH || onV) { union(key(px, py), key(w.x1, w.y1)); touch(key(px, py)); touch(key(px, py)); }
      }
    }
    const warnings = [];
    let gndRoot = null;
    for (const c of circ.comps) if (c.type === 'GND') { const r = find(key(...pinPos(c, 0))); if (gndRoot === null) gndRoot = r; else union(r, gndRoot); }
    if (gndRoot !== null) gndRoot = find(gndRoot);
    const idx = new Map(); let n = 1;
    if (gndRoot === null) warnings.push({ code: 'noground' });
    for (const k of parent.keys()) {
      const r = find(k);
      if (!idx.has(r)) idx.set(r, r === gndRoot ? 0 : n++);
    }
    if (gndRoot === null && n > 1) { // pick a reference so the matrix is solvable
      const first = [...idx.keys()][0]; const old = idx.get(first);
      for (const [k, v] of idx) { if (v === old) idx.set(k, 0); else if (v > old) idx.set(k, v - 1); }
      n--;
    }
    const nodeOf = (x, y) => { const k = key(x, y); return parent.has(k) ? idx.get(find(k)) : -1; };
    const compNodes = {};
    // per-node degree for open-pin detection
    const deg = new Map();
    for (const c of circ.comps) {
      compNodes[c.id] = TYPES[c.type].pins.map((_, i) => nodeOf(...pinPos(c, i)));
    }
    for (const [k, cnt] of count) { const nd = idx.get(find(k)); deg.set(nd, (deg.get(nd) || 0) + cnt); }
    for (const c of circ.comps) {
      if (c.type === 'GND' || c.type === 'PROBE') continue;
      compNodes[c.id].forEach((nd, i) => { if (nd !== 0 && (deg.get(nd) || 0) < 2) warnings.push({ code: 'openpin', id: c.id, pin: i }); });
      const ns = compNodes[c.id];
      if ((c.type === 'VDC' || c.type === 'VAC') && ns[0] === ns[1]) warnings.push({ code: 'shortsrc', id: c.id });
    }
    return { nNodes: n, nodeOf, compNodes, warnings };
  }

  // ---------- helpers ----------
  function srcValue(p, t) {
    if (p.V !== undefined && p.wave === undefined) return +p.V;
    const td = t - (+p.delay || 0);
    if (td < 0) return +p.offset || 0;
    const ph = (td * p.freq) % 1;
    let s;
    switch (p.wave) {
      case 'square': s = ph < (p.duty / 100) ? 1 : -1; break;
      case 'triangle': s = ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph; break;
      case 'pulse': s = ph < (p.duty / 100) ? 1 : 0; break;
      case 'dc': s = 1; break;
      default: s = Math.sin(2 * Math.PI * ph);
    }
    return (+p.offset || 0) + p.amp * s;
  }
  function lexp(a) { return a > 80 ? Math.exp(80) * (1 + a - 80) : Math.exp(a); }
  function pnjlim(vnew, vold, nvt, Is) {
    const vcrit = nvt * Math.log(nvt / (Math.SQRT2 * (Is || 1e-14)));
    if (vnew > vcrit && Math.abs(vnew - vold) > 2 * nvt) {
      if (vold > 0) { const arg = 1 + (vnew - vold) / nvt; vnew = arg > 0 ? vold + nvt * Math.log(arg) : vcrit; }
      else vnew = nvt * Math.log(vnew / nvt);
    }
    return vnew;
  }
  // diode current and conductance: forward + optional reverse breakdown
  function diodeIG(vd, m) {
    const nvt = m.n * VT;
    let e = lexp(vd / nvt);
    let I = m.Is * (e - 1), G = m.Is * e / nvt;
    if (m.Vz) {
      const eb = lexp(-(vd + m.Vz) / (m.nb * VT));
      I -= m.Ibv * eb; G += m.Ibv * eb / (m.nb * VT);
    }
    return [I, G + 1e-12];
  }
  // LED forward voltage at 20 mA, typical datasheet values (5 mm, standard brightness)
  const LED_TYPES = {
    red:    { Vf: 1.8, rgb: '#ff2d20', nm: 630 },
    orange: { Vf: 2.0, rgb: '#ff7a00', nm: 605 },
    yellow: { Vf: 2.1, rgb: '#ffd000', nm: 590 },
    green:  { Vf: 2.2, rgb: '#2bd34a', nm: 570 },
    blue:   { Vf: 3.0, rgb: '#2f7bff', nm: 470 },
    white:  { Vf: 3.1, rgb: '#f4f7ff', nm: 0 },
    ir:     { Vf: 1.2, rgb: '#7a1f6b', nm: 940 }
  };
  function diodeModel(c) {
    if (c.type === 'LED') {
      // pick Is so that the LED drops exactly Vf at 20 mA; LEDs break down in reverse at about 5 V
      const n = 2, Vf = +c.props.Vf || (LED_TYPES[c.props.color] || LED_TYPES.red).Vf;
      return { Is: 0.02 / Math.expm1(Vf / (n * VT)), n, Vz: 5, Ibv: 1e-3, nb: 1 };
    }
    if (c.type === 'Z') return { Is: 1e-14, n: 1, Vz: +c.props.Vz, Ibv: 1e-3, nb: 1 };
    return { Is: 1e-14, n: 1 }; // silicon rectifier, about 0.7 V at 10 mA
  }

  // ---------- linear solver ----------
  function solve(A, b, N) {
    for (let k = 0; k < N; k++) {
      let p = k, mx = Math.abs(A[k * N + k]);
      for (let i = k + 1; i < N; i++) { const v = Math.abs(A[i * N + k]); if (v > mx) { mx = v; p = i; } }
      if (mx < 1e-18) return false;
      if (p !== k) {
        for (let j = 0; j < N; j++) { const t = A[k * N + j]; A[k * N + j] = A[p * N + j]; A[p * N + j] = t; }
        const t = b[k]; b[k] = b[p]; b[p] = t;
      }
      const d = A[k * N + k];
      for (let i = k + 1; i < N; i++) {
        const f = A[i * N + k] / d; if (f === 0) continue;
        for (let j = k; j < N; j++) A[i * N + j] -= f * A[k * N + j];
        b[i] -= f * b[k];
      }
    }
    for (let i = N - 1; i >= 0; i--) {
      let s = b[i];
      for (let j = i + 1; j < N; j++) s -= A[i * N + j] * b[j];
      b[i] = s / A[i * N + i];
    }
    return true;
  }

  // ---------- simulator ----------
  function createSim(circ) {
    const net = buildNetlist(circ);
    const nn = net.nNodes - 1; // unknown node voltages (ground excluded)
    const els = [];
    let nb = 0;
    for (const c of circ.comps) {
      const ns = net.compNodes[c.id];
      const e = { c, ns, st: {} };
      if (c.type === 'VDC' || c.type === 'VAC' || c.type === 'AM' || c.type === 'OPAMP') e.br = nn + nb++;
      if (c.type === 'C') { e.st.v = 0; e.st.v1 = 0; }
      if (c.type === 'L') { e.st.i = 0; e.st.i1 = 0; }
      if (c.type === 'VDC') { e.st.cc = false; e.st.ccI = 0; }
      if (['D', 'LED', 'Z'].includes(c.type)) { e.m = diodeModel(c); e.st.vd = 0; }
      if (c.type === 'SCR') { e.st.on = false; e.st.vak = 0; e.st.vgk = 0; }
      if (c.type === 'NPN') { e.st.vbe = 0; e.st.vbc = 0; }
      els.push(e);
    }
    const N = nn + nb;
    const A = new Float64Array(N * N), b = new Float64Array(N);
    let x = new Float64Array(N);
    const sim = { t: 0, net, N, ok: N > 0, failed: false, els, events: [] };
    const V = (xv, n) => (n > 0 ? xv[n - 1] : 0);
    const r = n => n - 1;
    function g(n1, n2, G) {
      if (n1 > 0) A[r(n1) * N + r(n1)] += G;
      if (n2 > 0) A[r(n2) * N + r(n2)] += G;
      if (n1 > 0 && n2 > 0) { A[r(n1) * N + r(n2)] -= G; A[r(n2) * N + r(n1)] -= G; }
    }
    function isrc(n1, n2, I) { // current I flows from n1 through the element to n2
      if (n1 > 0) b[r(n1)] -= I;
      if (n2 > 0) b[r(n2)] += I;
    }
    function vsrc(e, np, nm, val) {
      const k = e.br;
      if (np > 0) { A[r(np) * N + k] += 1; A[k * N + r(np)] += 1; }
      if (nm > 0) { A[r(nm) * N + k] -= 1; A[k * N + r(nm)] -= 1; }
      b[k] += val;
    }
    function stampDiode(e, na, nk, xv, m, key) {
      const nvt = m.n * VT;
      let vd = V(xv, na) - V(xv, nk);
      const raw = vd;
      vd = pnjlim(vd, e.st[key], nvt, m.Is);
      if (m.Vz && vd < -m.Vz) { // limit steps deep into breakdown
        const old = e.st[key];
        if (vd < old - 0.1 && old < -m.Vz + 0.5) vd = Math.max(vd, old - 0.1);
      }
      e.st[key + 'L'] = vd;
      if (Math.abs(vd - raw) > 1e-6) limited = true; // junction step was clamped: not converged yet
      const [I, G] = diodeIG(vd, m);
      g(na, nk, G); isrc(na, nk, I - G * vd);
    }

    let limited = false;
    function stampAll(xv, dt, t) {
      A.fill(0); b.fill(0); limited = false;
      for (let i = 0; i < nn; i++) A[i * N + i] += 1e-12; // gmin
      for (const e of els) {
        const p = e.c.props, [n1, n2, n3] = e.ns;
        switch (e.c.type) {
          case 'R': g(n1, n2, 1 / Math.max(+p.R, 1e-6)); break;
          case 'POT': g(n1, n2, 1 / Math.max(+p.R * (+p.pos || 50) / 100, 1e-3)); break;
          case 'SW': g(n1, n2, +p.closed ? 1e3 : 1e-9); break;
          case 'C': {
            // second-order backward difference (Gear-2); first step after a reset uses backward Euler
            const C = +p.C;
            if (e.st.bdf2 && e.st.h === dt) { const G = 1.5 * C / dt; g(n1, n2, G); isrc(n1, n2, -(C / dt) * (2 * e.st.v - 0.5 * e.st.v1)); }
            else { const G = C / dt; g(n1, n2, G); isrc(n1, n2, -G * e.st.v); }
            break;
          }
          case 'L': {
            const L = +p.L;
            if (e.st.bdf2 && e.st.h === dt) { g(n1, n2, dt / (1.5 * L)); isrc(n1, n2, (2 * e.st.i - 0.5 * e.st.i1) / 1.5); }
            else { g(n1, n2, dt / L); isrc(n1, n2, e.st.i); }
            break;
          }
          case 'VDC':
            if (e.st.cc) { // constant-current mode: the supply holds its current limit
              const k = e.br; if (n1 > 0) { A[r(n1) * N + k] += 1; } if (n2 > 0) { A[r(n2) * N + k] -= 1; } A[k * N + k] = 1; b[k] = e.st.ccI;
            } else vsrc(e, n1, n2, +p.V);
            break;
          case 'VAC': {
            vsrc(e, n1, n2, srcValue(p, t));
            const Rs = +p.Rs || 0; if (Rs > 0) A[e.br * N + e.br] -= Rs; // output resistance: V(+) - V(-) = Vs - Rs*I
            break;
          }
          case 'AM': vsrc(e, n1, n2, 0); break;
          case 'D': case 'LED': case 'Z': stampDiode(e, n1, n2, xv, e.m, 'vd'); break;
          case 'OPAMP': {
            const k = e.br, Av = +p.A, Vs = +p.Vsat;
            const vo = Av * (V(xv, n2) - V(xv, n1));
            if (n3 > 0) { A[r(n3) * N + k] += 1; A[k * N + r(n3)] += 1; }
            if (vo > Vs) b[k] += Vs;
            else if (vo < -Vs) b[k] -= Vs;
            else { if (n2 > 0) A[k * N + r(n2)] -= Av; if (n1 > 0) A[k * N + r(n1)] += Av; }
            break;
          }
          case 'SCR': {
            // gate-cathode junction always present
            stampDiode(e, n3, n2, xv, { Is: 1e-14, n: 1 }, 'vgk');
            if (e.st.on) stampDiode(e, n1, n2, xv, { Is: 1e-12, n: 1.5 }, 'vak');
            else g(n1, n2, 1e-8);
            break;
          }
          case 'NPN': { // Ebers-Moll (transport form)
            const Is = 1e-14, bf = +p.beta || 100, br = 1;
            const rbe = V(xv, n1) - V(xv, n3), rbc = V(xv, n1) - V(xv, n2);
            let vbe = pnjlim(rbe, e.st.vbe, VT);
            let vbc = pnjlim(rbc, e.st.vbc, VT);
            if (Math.abs(vbe - rbe) > 1e-6 || Math.abs(vbc - rbc) > 1e-6) limited = true;
            e.st.vbeL = vbe; e.st.vbcL = vbc;
            const ebe = lexp(vbe / VT), ebc = lexp(vbc / VT);
            const If = Is * (ebe - 1), Ir = Is * (ebc - 1);
            const gf = Is * ebe / VT + 1e-12, gr = Is * ebc / VT + 1e-12;
            // currents: Ic = If - Ir - Ir/br ; Ib = If/bf + Ir/br ; Ie = -(Ic+Ib)
            const Ic = If - Ir * (1 + 1 / br), Ib = If / bf + Ir / br;
            // linearised: Ic = Ic0 + dIc/dvbe*dvbe + dIc/dvbc*dvbc
            const dIc_be = gf, dIc_bc = -gr * (1 + 1 / br), dIb_be = gf / bf, dIb_bc = gr / br;
            const Ic0 = Ic - dIc_be * vbe - dIc_bc * vbc, Ib0 = Ib - dIb_be * vbe - dIb_bc * vbc;
            const B = n1, Cn = n2, E = n3;
            // helper to stamp a current I = a*v(B,E) + c*v(B,C) + I0 entering node "into" (flowing out of node "from")
            const stampVCCS = (into, from, a, cc, I0) => {
              const rows = [[into, +1], [from, -1]];
              for (const [nd, s] of rows) {
                if (nd <= 0) continue;
                const R = r(nd);
                if (B > 0) A[R * N + r(B)] -= s * (a + cc);
                if (E > 0) A[R * N + r(E)] += s * a;
                if (Cn > 0) A[R * N + r(Cn)] += s * cc;
                b[R] += s * I0;
              }
            };
            stampVCCS(E, Cn, dIc_be, dIc_bc, Ic0); // Ic flows C -> E inside device
            stampVCCS(E, B, dIb_be, dIb_bc, Ib0);  // Ib flows B -> E
            break;
          }
        }
      }
    }

    sim.step = function (dt) {
      if (!sim.ok || sim.failed) { sim.t += dt; return false; }
      const t = sim.t + dt;
      let xn = Float64Array.from(x);
      let conv = false;
      for (let it = 0; it < 120; it++) {
        stampAll(xn, dt, t);
        const sol = Float64Array.from(b);
        const Ac = A; // solve in place (A is rebuilt each iteration)
        if (!solve(Ac, sol, N)) { sim.failed = true; sim.events.push({ code: 'singular' }); return false; }
        let maxd = 0;
        for (let i = 0; i < N; i++) { const d = Math.abs(sol[i] - xn[i]); if (d > maxd && i < nn) maxd = d; }
        // keep the limited junction voltages as the new reference
        for (const e of els) {
          if (e.st.vdL !== undefined) e.st.vd = e.st.vdL;
          if (e.st.vgkL !== undefined) e.st.vgk = e.st.vgkL;
          if (e.st.vakL !== undefined) e.st.vak = e.st.vakL;
          if (e.st.vbeL !== undefined) { e.st.vbe = e.st.vbeL; e.st.vbc = e.st.vbcL; }
        }
        // bench supply: switch between constant voltage and constant current
        let modeChange = false;
        for (const e of els) {
          if (e.c.type !== 'VDC') continue;
          const lim = Math.abs(+e.c.props.Ilim || 0); if (!lim) { e.st.cc = false; continue; }
          const k = e.br, vout = V(sol, e.ns[0]) - V(sol, e.ns[1]), Vset = +e.c.props.V;
          if (!e.st.cc && Math.abs(sol[k]) > lim * 1.0001) { e.st.cc = true; e.st.ccI = Math.sign(sol[k]) * lim; modeChange = true; }
          else if (e.st.cc && Math.abs(vout) > Math.abs(Vset) + 1e-9 && Math.sign(vout) === Math.sign(Vset || 1)) { e.st.cc = false; modeChange = true; }
        }
        xn = sol;
        if (!modeChange && !limited && maxd < 1e-6 + 1e-5 * Math.abs(sol[0] || 0)) { conv = true; break; }
      }
      x = xn; sim.t = t;
      // update reactive states & latches
      for (const e of els) {
        const p = e.c.props, [n1, n2, n3] = e.ns;
        const vab = V(x, n1) - V(x, n2);
        if (e.c.type === 'C') {
          const C = +p.C;
          e.st.i = (e.st.bdf2 && e.st.h === dt) ? (C / dt) * (1.5 * vab - 2 * e.st.v + 0.5 * e.st.v1) : (C / dt) * (vab - e.st.v);
          e.st.v1 = e.st.v; e.st.v = vab; e.st.bdf2 = true; e.st.h = dt;
        }
        if (e.c.type === 'L') {
          const L = +p.L, inew = (e.st.bdf2 && e.st.h === dt) ? (dt / (1.5 * L)) * vab + (2 * e.st.i - 0.5 * e.st.i1) / 1.5 : e.st.i + (dt / L) * vab;
          e.st.i1 = e.st.i; e.st.i = inew; e.st.bdf2 = true; e.st.h = dt;
        }
        if (e.c.type === 'SCR') {
          const vgk = V(x, n3) - V(x, n2), ig = diodeIG(vgk, { Is: 1e-14, n: 1 })[0];
          const iak = e.st.on ? diodeIG(vab, { Is: 1e-12, n: 1.5 })[0] : vab * 1e-8;
          if (!e.st.on && ig > +p.Igt && vab > 0.5) e.st.on = true;
          else if (e.st.on && iak < +p.Ih && ig < +p.Igt) e.st.on = false;
        }
      }
      sim.conv = conv;
      return true;
    };

    sim.nodeV = n => V(x, n);
    sim.pinV = (id, i) => V(x, net.compNodes[id][i]);
    sim.current = function (e) { // current through a 2-pin element, pin0 -> pin1
      const p = e.c.props, [n1, n2] = e.ns, vab = V(x, n1) - V(x, n2);
      switch (e.c.type) {
        case 'R': return vab / +p.R;
        case 'POT': return vab / (+p.R * (+p.pos || 50) / 100);
        case 'SW': return vab * (+p.closed ? 1e3 : 1e-9);
        case 'C': return e.st.i || 0;
        case 'L': return e.st.i;
        case 'VDC': case 'VAC': return -x[e.br];
        case 'AM': return x[e.br];
        case 'D': case 'LED': case 'Z': return diodeIG(vab, e.m)[0];
        case 'SCR': return e.st.on ? diodeIG(vab, { Is: 1e-12, n: 1.5 })[0] : vab * 1e-8;
        case 'OPAMP': return -x[e.br];
        default: return 0;
      }
    };
    sim.elById = id => els.find(e => e.c.id === id);
    return sim;
  }

  // Run a circuit headless and return sampled waveforms of requested probes
  function runHeadless(circ, opts) {
    const sim = createSim(circ);
    const { tEnd, dt, record = [], tStart = 0 } = opts;
    const out = {}; record.forEach(rc => out[rc.name] = []);
    const steps = Math.ceil(tEnd / dt);
    for (let s = 0; s < steps; s++) {
      sim.step(dt);
      if (sim.t >= tStart) for (const rc of record) out[rc.name].push(rc.fn(sim));
    }
    out.sim = sim;
    return out;
  }

  // SI parsing & formatting
  const PFX = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
  function parseSI(s) {
    if (typeof s === 'number') return s;
    s = String(s).trim().replace(/[ΩVAFHz\s]+$/i, '').replace(/ohm$/i, '');
    const m = s.match(/^(-?[\d.]+(?:e-?\d+)?)\s*([pnuµmkKMG]?)/);
    if (!m) return NaN;
    return parseFloat(m[1]) * (PFX[m[2]] || 1);
  }
  // zero: magnitudes below this are numerical noise of the solver (gmin, round-off) and are shown as 0
  function fmtSI(v, unit = '', digits = 3, zero = 0) {
    if (!isFinite(v)) return '—';
    const a = Math.abs(v);
    if (a < zero) return '0 ' + unit;
    const tbl = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
    if (a === 0) return '0 ' + unit;
    if (unit === 'V' && a < 1e-12 || unit === 'A' && a < 1e-15) return '0 ' + unit;
    for (const [f, p] of tbl) if (a >= f * 0.9995) return +(v / f).toPrecision(digits) + ' ' + p + unit;
    return v.toExponential(2) + ' ' + unit;
  }

  const api = { TYPES, LED_TYPES, rotPt, pinPos, buildNetlist, createSim, runHeadless, srcValue, parseSI, fmtSI, key };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VL = api;
})(typeof window !== 'undefined' ? window : globalThis);
