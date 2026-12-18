global.window = globalThis; window.addEventListener = () => {};
global.VL = require('../public/js/engine.js');
global.I18N = { t: k => k, pick: o => o && o.en || o, lang: 'en' };
global.SCOPE = { TDIV: [1e-6,2e-6,5e-6,1e-5,2e-5,5e-5,1e-4,2e-4,5e-4,1e-3,2e-3,5e-3,1e-2,2e-2,5e-2,0.1,0.2,0.5,1], VDIV: [0.01,0.02,0.05,0.1,0.2,0.5,1,2,5,10,20] };
global.document = { getElementById: () => null };
require('../public/js/experiments.js');
for (const e of EXP.list) {
  for (const sid of ['2021-1-60-001', '2021-1-60-002']) {
    const p = EXP.paramsFor(e, { code: 'k7x2q9', id: sid });
    const t0 = Date.now(); const ex = e.expected(p);
    const b = e.build(p); const nl = VL.buildNetlist(b.circ);
    console.log(e.id, sid, JSON.stringify(p), '=>', JSON.stringify(Object.fromEntries(Object.entries(ex).map(([k,v])=>[k,+v.toPrecision(4)]))), (Date.now()-t0)+'ms', 'warn', JSON.stringify(nl.warnings));
  }
}
// grading
const e = EXP.list[0], p = EXP.paramsFor(e, { code: 'k7x2q9', id: 'A1' }), ex = e.expected(p);
console.log('grade exact', EXP.grade(e, p, { I: ex.I.toFixed(3), V2: ex.V2.toFixed(2) })._score, 'grade wrong', EXP.grade(e, p, { I: '1', V2: '1' })._score);
