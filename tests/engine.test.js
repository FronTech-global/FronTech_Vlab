const VL = require('../public/js/engine.js');
let id = 0;
const C = (type, x, y, rot, props) => ({ id: 'c' + (++id), type, x, y, rot: rot || 0, props: Object.assign({}, VL.TYPES[type].props, props || {}) });
const W = (x1, y1, x2, y2) => ({ x1, y1, x2, y2 });
function check(name, got, exp, tol) {
  const ok = Math.abs(got - exp) <= Math.abs(exp) * tol + 1e-9;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + ': got ' + got.toFixed(4) + ' expected ' + exp.toFixed(4));
  if (!ok) process.exitCode = 1;
}

// 1) Voltage divider: 10V, 1k + 2k -> 6.667V
{
  const src = C('VDC', 0, 0, 0, { V: 10 }); // + at (0,-2), - at (0,2)
  const r1 = C('R', 2, -2, 0, { R: 1000 }); // (0,-2)-(4,-2)
  const r2 = C('R', 4, 0, 1, { R: 2000 });  // rot1: (4,-2)-(4,2)
  const g = C('GND', 0, 2);
  const circ = { comps: [src, r1, r2, g], wires: [W(0, 2, 4, 2)] };
  const sim = VL.createSim(circ);
  sim.step(1e-3);
  check('divider', sim.pinV(r2.id, 0), 20 / 3, 1e-4);
}
// 2) RC charging: tau = 1k*1u = 1ms, after 1ms V = 6.32V of 10
{
  const src = C('VDC', 0, 0, 0, { V: 10 });
  const r1 = C('R', 2, -2, 0, { R: 1000 });
  const c1 = C('C', 4, 0, 1, { C: 1e-6 });
  const g = C('GND', 0, 2);
  const circ = { comps: [src, r1, c1, g], wires: [W(0, 2, 4, 2)] };
  const sim = VL.createSim(circ);
  for (let i = 0; i < 1000; i++) sim.step(1e-6);
  check('RC tau', sim.pinV(c1.id, 0), 10 * (1 - Math.exp(-1)), 0.01);
}
// 3) Half-wave rectifier peak: 10V sine, 1k load -> ~9.3V peak
{
  const src = C('VAC', 0, 0, 0, { wave: 'sine', amp: 10, freq: 50 });
  const d = C('D', 2, -2, 0);
  const rl = C('R', 4, 0, 1, { R: 1000 });
  const g = C('GND', 0, 2);
  const circ = { comps: [src, d, rl, g], wires: [W(0, 2, 4, 2)] };
  const out = VL.runHeadless(circ, { tEnd: 0.04, dt: 2e-5, record: [{ name: 'v', fn: s => s.pinV(rl.id, 0) }] });
  const mx = Math.max(...out.v), mn = Math.min(...out.v);
  console.log('half-wave peak', mx.toFixed(3), 'min', mn.toFixed(4), 'failed', out.sim.failed);
  check('halfwave peak', mx, 9.3, 0.03);
  const avg = out.v.slice(1000).reduce((a, b) => a + b, 0) / out.v.slice(1000).length;
  check('halfwave avg', avg, mx / Math.PI, 0.05);
}
// 4) Inverting op-amp: Rin 1k, Rf 10k, Vin 0.5V DC -> -5V
{
  const src = C('VDC', 0, 0, 0, { V: 0.5 });           // + (0,-2)
  const rin = C('R', 2, -2, 0, { R: 1000 });          // (0,-2)-(4,-2)
  const op = C('OPAMP', 6, -1, 0);                     // in- (4,-2), in+ (4,0), out (8,-1)
  const rf = C('R', 6, -4, 0, { R: 10000 });          // (4,-4)-(8,-4)
  const g = C('GND', 0, 2), g2 = C('GND', 4, 0);
  const circ = { comps: [src, rin, op, rf, g, g2], wires: [W(4, -2, 4, -4), W(8, -4, 8, -1)] };
  const sim = VL.createSim(circ);
  sim.step(1e-4); sim.step(1e-4);
  check('inverting amp', sim.pinV(op.id, 2), -5, 0.01);
}
// 5) Zener regulator: 12V, 1k series, 5.1V zener reversed -> ~5.1V
{
  const src = C('VDC', 0, 0, 0, { V: 12 });
  const rs = C('R', 2, -2, 0, { R: 1000 });
  const z = C('Z', 4, 0, 3, { Vz: 5.1 }); // rot3: pin0 (4,2) anode at bottom, pin1 (4,-2) cathode top
  const g = C('GND', 0, 2);
  const circ = { comps: [src, rs, z, g], wires: [W(0, 2, 4, 2)] };
  const sim = VL.createSim(circ);
  for (let i = 0; i < 5; i++) sim.step(1e-4);
  console.log('zener V', VL.rotPt([-2, 0], 3), sim.pinV(z.id, 1));
  check('zener', sim.pinV(z.id, 1), 5.1 + 0.18, 0.05);
}
// 6) RLC series resonance: L 10mH, C 1uF -> f0 = 1591.5 Hz; at f0 VR ~ Vin
{
  const L = 0.01, Cc = 1e-6, f0 = 1 / (2 * Math.PI * Math.sqrt(L * Cc));
  const src = C('VAC', 0, 0, 0, { amp: 1, freq: f0 });
  const l1 = C('L', 2, -2, 0, { L });           // (0,-2)-(4,-2)
  const c1 = C('C', 6, -2, 0, { C: Cc });       // (4,-2)-(8,-2)
  const r1 = C('R', 8, 0, 1, { R: 100 });       // (8,-2)-(8,2)
  const g = C('GND', 0, 2);
  const circ = { comps: [src, l1, c1, r1, g], wires: [W(0, 2, 8, 2)] };
  const out = VL.runHeadless(circ, { tEnd: 40 / f0, dt: 1 / f0 / 400, tStart: 30 / f0, record: [{ name: 'v', fn: s => s.pinV(r1.id, 0) }] });
  check('RLC resonance amplitude', Math.max(...out.v), 1, 0.05);
}
// 7) NPN common emitter switch: base 5V via 10k, collector 1k to 5V -> saturated ~0.1V
{
  const vcc = C('VDC', 0, 0, 0, { V: 5 });
  const rb = C('R', 2, -2, 0, { R: 10000 });   // (0,-2)-(4,-2) base node (4,-2)
  const q = C('NPN', 6, -2, 0);                // B (4,-2), C (7,-4), E (7,0)
  const rc = C('R', 7, -6, 1, { R: 1000 });    // (7,-8)-(7,-4)
  const g = C('GND', 0, 2);
  const circ = { comps: [vcc, rb, q, rc, g], wires: [W(0, -2, 0, -8), W(0, -8, 7, -8), W(7, 0, 7, 2), W(0, 2, 7, 2)] };
  const sim = VL.createSim(circ);
  for (let i = 0; i < 3; i++) sim.step(1e-4);
  console.log('NPN Vce', sim.pinV(q.id, 1).toFixed(3), 'Vbe', sim.pinV(q.id, 0).toFixed(3), 'conv', sim.conv);
  check('npn saturated', sim.pinV(q.id, 1), 0.08, 1.5);
}
// 8) SCR fires on gate pulse and conducts
{
  const vs = C('VDC', 0, 0, 0, { V: 12 });
  const rl = C('R', 2, -2, 0, { R: 100 });     // (0,-2)-(4,-2)
  const scr = C('SCR', 6, -2, 0);              // A (4,-2), K (8,-2), G (7,0)
  const gate = C('VAC', 10, 2, 0, { wave: 'pulse', amp: 5, freq: 50, duty: 10, delay: 0.002 }); // + (10,0) - (10,4)
  const rg = C('R', 8.5, 0, 0, { R: 1000 }); // placeholder - not on grid; replaced below
  const rg2 = C('R', 9, 0, 0, { R: 1000 });  // (7,0)-(11,0)
  const g = C('GND', 0, 2);
  const circ = { comps: [vs, rl, scr, gate, rg2, g], wires: [W(8, -2, 8, 2), W(0, 2, 8, 2), W(11, 0, 10, 0), W(10, 4, 8, 4), W(8, 4, 8, 2)] };
  const out = VL.runHeadless(circ, { tEnd: 0.006, dt: 1e-5, record: [{ name: 'i', fn: s => s.current(s.elById(rl.id)) }] });
  console.log('SCR current before trigger', out.i[100].toExponential(2), 'after', out.i[500].toFixed(3));
  check('scr on', out.i[500], 11.2 / 100, 0.05);
}
const nl = VL.buildNetlist({ comps: [C('R', 0, 0)], wires: [] });
console.log('warnings for lone resistor', JSON.stringify(nl.warnings));
