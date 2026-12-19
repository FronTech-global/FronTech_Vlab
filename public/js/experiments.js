/* Guided experiments, per-student values, auto-check, reports, assignment codes */
(function () {
  const t = k => I18N.t(k), P = o => I18N.pick(o);
  const $ = id => document.getElementById(id);

  // ---------- seeded randomness ----------
  function hash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = hash(String(seed)); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
  const eRange = (r, lo, hi) => { const all = []; for (let d = 1e-12; d <= 1e7; d *= 10) for (const e of E12) { const v = +(e * d).toPrecision(3); if (v >= lo && v <= hi) all.push(v); } return pick(r, all); };

  let uid = 0;
  const C = (type, x, y, rot, props) => ({ id: 'p' + (++uid), type, x, y, rot: rot || 0, props: Object.assign({}, VL.TYPES[type].props, props || {}) });
  const W = (x1, y1, x2, y2) => ({ x1, y1, x2, y2 });
  function circ(comps, wires) { uid = 0; return { comps: comps(), wires }; }

  // measure a probe waveform headlessly
  function measure(cir, probeCh, cycles, freq, settle, dtDiv) {
    const probe = cir.comps.find(c => c.type === 'PROBE' && c.props.ch === probeCh);
    const per = 1 / freq, dt = per / (dtDiv || 400);
    const out = VL.runHeadless(cir, { tEnd: (settle + cycles) * per, tStart: settle * per, dt, record: [{ name: 'v', fn: s => s.pinV(probe.id, 0) }] });
    const v = out.v; let mx = -Infinity, mn = Infinity, sum = 0;
    for (const x of v) { mx = Math.max(mx, x); mn = Math.min(mn, x); sum += x; }
    return { max: mx, min: mn, pp: mx - mn, avg: sum / v.length, sim: out.sim };
  }
  function dcSolve(cir) { const s = VL.createSim(cir); for (let i = 0; i < 20; i++) s.step(1e-3); return s; }

  const EXPS = [
    {
      id: 'e1', title: { bn: 'ওহমের সূত্র ও ভোল্টেজ ডিভাইডার', en: "Ohm's law and voltage divider" },
      objective: { bn: 'সিরিজ সার্কিটে কারেন্ট মেপে ওহমের সূত্র যাচাই করা এবং ভোল্টেজ ডিভাইডারের আউটপুট মাপা।', en: "Verify Ohm's law by measuring series current, and measure the output of a voltage divider." },
      params: r => ({ Vs: pick(r, [5, 9, 12, 15]), R1: eRange(r, 1000, 10000), R2: eRange(r, 1000, 10000) }),
      build: p => ({ circ: circ(() => [C('VDC', 0, 0, 0, { V: p.Vs }), C('AM', 2, -2), C('R', 6, -2, 0, { R: p.R1 }), C('R', 8, 0, 1, { R: p.R2 }), C('GND', 0, 2), C('PROBE', 8, -2, 0, { ch: 'A' })], [W(0, 2, 8, 2)]), scope: { tdiv: 1e-3, vA: 5, vB: 5, trig: 0 } }),
      show: p => `Vs = ${p.Vs} V, R1 = ${VL.fmtSI(p.R1, 'Ω')}, R2 = ${VL.fmtSI(p.R2, 'Ω')}`,
      steps: [
        { bn: 'সার্কিটটা দেখুন: সোর্স, অ্যামিটার, R1 ও R2 সিরিজে আছে।', en: 'Inspect the circuit: source, ammeter, R1 and R2 are in series.' },
        { bn: '▶ চালান চাপুন। অ্যামিটারের রিডিং (mA) টেবিলে লিখুন।', en: 'Press ▶ Run. Write the ammeter reading (mA) in the table.' },
        { bn: 'R2 বাছাই করুন, ডান দিকের মিটার থেকে R2-এর ভোল্টেজ লিখুন।', en: 'Select R2 and read its voltage from the meter panel.' },
        { bn: 'হিসাব করুন: I = Vs/(R1+R2) এবং V2 = I × R2। মাপা মানের সাথে মেলান।', en: 'Calculate I = Vs/(R1+R2) and V2 = I × R2 and compare with your readings.' }
      ],
      fields: [{ k: 'I', label: { bn: 'সার্কিট কারেন্ট I', en: 'Circuit current I' }, unit: 'mA', tol: 0.02 }, { k: 'V2', label: { bn: 'R2-এর ভোল্টেজ V2', en: 'Voltage across R2' }, unit: 'V', tol: 0.02 }],
      expected: p => { const I = p.Vs / (p.R1 + p.R2); return { I: I * 1e3, V2: I * p.R2 }; },
      viva: [{ bn: 'R2 দ্বিগুণ করলে V2 কীভাবে বদলাবে?', en: 'How does V2 change if R2 is doubled?' }, { bn: 'অ্যামিটার কেন সিরিজে লাগাতে হয়?', en: 'Why must an ammeter be connected in series?' }]
    },
    {
      id: 'e2', title: { bn: 'RC সার্কিটে চার্জিং ও টাইম কনস্ট্যান্ট', en: 'RC charging and time constant' },
      objective: { bn: 'স্কয়ার ওয়েভ দিয়ে ক্যাপাসিটর চার্জ করে টাইম কনস্ট্যান্ট τ = RC মাপা।', en: 'Charge a capacitor with a square wave and measure the time constant τ = RC.' },
      params: r => { const R = eRange(r, 1000, 10000), Cc = eRange(r, 1e-7, 1e-6), A = pick(r, [2.5, 5]); return { R, C: Cc, A, f: +(1 / (10 * R * Cc)).toPrecision(3) }; },
      build: p => ({ circ: circ(() => [C('VAC', 0, 0, 0, { wave: 'square', amp: p.A, offset: p.A, freq: p.f }), C('R', 2, -2, 0, { R: p.R }), C('C', 4, 0, 1, { C: p.C }), C('GND', 0, 2), C('PROBE', 4, -2, 0, { ch: 'A' }), C('PROBE', 0, -2, 0, { ch: 'B' })], [W(0, 2, 4, 2)]), scope: { tdiv: pickT(1 / p.f / 10), vA: pickV(2 * p.A), vB: pickV(2 * p.A), trig: p.A * 0.2 } }),
      show: p => `R = ${VL.fmtSI(p.R, 'Ω')}, C = ${VL.fmtSI(p.C, 'F')}, ${t('freq')} = ${VL.fmtSI(p.f, 'Hz')}`,
      steps: [
        { bn: '▶ চালান। চ্যানেল B-তে স্কয়ার ওয়েভ, চ্যানেল A-তে ক্যাপাসিটরের ভোল্টেজ দেখবেন।', en: 'Run. Channel B shows the square wave, channel A the capacitor voltage.' },
        { bn: 'ক্যাপাসিটর কত ভোল্ট পর্যন্ত ওঠে (সর্বোচ্চ) তা রিডআউট থেকে লিখুন।', en: 'Record the highest capacitor voltage from the readout.' },
        { bn: 'স্কোপের গ্রিড গুনে দেখুন, শূন্য থেকে সর্বোচ্চের ৬৩.২% পর্যন্ত উঠতে কত সময় লাগে। এটাই τ (ms)।', en: 'Count grid divisions: the time to rise from zero to 63.2% of the maximum is τ (ms).' },
        { bn: 'R × C হিসাব করে মাপা τ-এর সাথে মেলান।', en: 'Compute R × C and compare with your measured τ.' }
      ],
      fields: [{ k: 'Vmax', label: { bn: 'ক্যাপাসিটরের সর্বোচ্চ ভোল্টেজ', en: 'Capacitor maximum voltage' }, unit: 'V', tol: 0.03 }, { k: 'tau', label: { bn: 'টাইম কনস্ট্যান্ট τ', en: 'Time constant τ' }, unit: 'ms', tol: 0.1 }],
      expected: p => { const m = measure(EXPS[1].build(p).circ, 'A', 2, p.f, 4, 1000); return { Vmax: m.max, tau: p.R * p.C * 1e3 }; },
      viva: [{ bn: '৫τ সময় পরে ক্যাপাসিটর কত শতাংশ চার্জ হয়?', en: 'What percentage is the capacitor charged after 5τ?' }, { bn: 'R বাড়ালে চার্জিং দ্রুত না ধীর হবে?', en: 'Does a larger R make charging faster or slower?' }]
    },
    {
      id: 'e3', title: { bn: 'হাফ-ওয়েভ রেক্টিফায়ার', en: 'Half-wave rectifier' },
      objective: { bn: 'একটি ডায়োড দিয়ে AC-কে পালসেটিং DC-তে রূপান্তর এবং আউটপুটের পিক ও গড় ভোল্টেজ মাপা।', en: 'Convert AC to pulsating DC with one diode, and measure the peak and average output voltage.' },
      params: r => ({ Vm: pick(r, [8, 10, 12, 15]), RL: eRange(r, 470, 4700) }),
      build: p => ({ circ: circ(() => [C('VAC', 0, 0, 0, { amp: p.Vm, freq: 50 }), C('D', 2, -2), C('R', 4, 0, 1, { R: p.RL }), C('GND', 0, 2), C('PROBE', 4, -2, 0, { ch: 'A' }), C('PROBE', 0, -2, 0, { ch: 'B' })], [W(0, 2, 4, 2)]), scope: { tdiv: 5e-3, vA: 5, vB: 5, trig: 1 } }),
      show: p => `Vm = ${p.Vm} V (50 Hz), RL = ${VL.fmtSI(p.RL, 'Ω')}`,
      steps: [
        { bn: '▶ চালান। B-তে ইনপুট সাইন ওয়েভ, A-তে রেক্টিফায়ারের আউটপুট।', en: 'Run. B shows the input sine, A the rectified output.' },
        { bn: 'আউটপুটের পিক ভোল্টেজ (চ্যানেল A-এর সর্বোচ্চ) লিখুন।', en: 'Record the output peak voltage (channel A max).' },
        { bn: 'আউটপুটের গড় (DC) ভোল্টেজ লিখুন।', en: 'Record the average (DC) output voltage.' },
        { bn: 'তত্ত্বের সাথে মেলান: Vdc ≈ (Vm − 0.7)/π।', en: 'Compare with theory: Vdc ≈ (Vm − 0.7)/π.' }
      ],
      fields: [{ k: 'Vp', label: { bn: 'আউটপুট পিক ভোল্টেজ', en: 'Output peak voltage' }, unit: 'V', tol: 0.03 }, { k: 'Vdc', label: { bn: 'আউটপুট গড় (DC) ভোল্টেজ', en: 'Average (DC) output voltage' }, unit: 'V', tol: 0.05 }],
      expected: p => { const m = measure(EXPS[2].build(p).circ, 'A', 4, 50, 2); return { Vp: m.max, Vdc: m.avg }; },
      viva: [{ bn: 'আউটপুটের পিক কেন ইনপুটের চেয়ে প্রায় ০.৭ V কম?', en: 'Why is the output peak about 0.7 V below the input peak?' }, { bn: 'রিপল ফ্যাক্টর কাকে বলে?', en: 'What is ripple factor?' }]
    },
    {
      id: 'e4', title: { bn: 'ব্রিজ রেক্টিফায়ার ও ক্যাপাসিটর ফিল্টার', en: 'Bridge rectifier with capacitor filter' },
      objective: { bn: 'চারটি ডায়োডের ব্রিজ দিয়ে ফুল-ওয়েভ রেক্টিফিকেশন এবং ক্যাপাসিটর ফিল্টারে রিপল কমানো।', en: 'Full-wave rectification with a four-diode bridge, and ripple reduction with a filter capacitor.' },
      params: r => ({ Vm: pick(r, [12, 15, 18]), RL: eRange(r, 1000, 4700), C: eRange(r, 47e-6, 220e-6) }),
      build: p => ({
        circ: circ(() => [C('VAC', 6, 4, 3, { amp: p.Vm, freq: 50 }), C('D', 4, 2, 3), C('D', 4, 6, 3), C('D', 8, 2, 3), C('D', 8, 6, 3), C('C', 12, 2, 1, { C: p.C }), C('R', 16, 2, 1, { R: p.RL }), C('GND', 10, 10), C('PROBE', 16, 0, 0, { ch: 'A' })],
          [W(4, 0, 16, 0), W(4, 8, 4, 10), W(8, 8, 8, 10), W(4, 10, 16, 10), W(12, 4, 12, 10), W(16, 4, 16, 10)]), scope: { tdiv: 5e-3, vA: 5, vB: 5, trig: 1 }
      }),
      show: p => `Vm = ${p.Vm} V, RL = ${VL.fmtSI(p.RL, 'Ω')}, C = ${VL.fmtSI(p.C, 'F')}`,
      steps: [
        { bn: '▶ চালান। চ্যানেল A-তে ফিল্টার করা DC আউটপুট দেখবেন।', en: 'Run. Channel A shows the filtered DC output.' },
        { bn: '১০০ ms পর আউটপুট স্থির হলে গড় (DC) ভোল্টেজ লিখুন।', en: 'After about 100 ms, when it settles, record the average (DC) voltage.' },
        { bn: 'রিপল ভোল্টেজ (Vpp) লিখুন। দরকার হলে ভোল্ট/ঘর কমিয়ে জুম করুন।', en: 'Record the ripple voltage (Vpp). Reduce volts/div to zoom in if needed.' },
        { bn: 'ক্যাপাসিটর মুছে দেখুন রিপল কতটা বাড়ে।', en: 'Delete the capacitor and see how much the ripple grows.' }
      ],
      fields: [{ k: 'Vdc', label: { bn: 'আউটপুট DC ভোল্টেজ', en: 'Output DC voltage' }, unit: 'V', tol: 0.03 }, { k: 'Vr', label: { bn: 'রিপল ভোল্টেজ (Vpp)', en: 'Ripple voltage (Vpp)' }, unit: 'V', tol: 0.12 }],
      expected: p => { const m = measure(EXPS[3].build(p).circ, 'A', 3, 50, 12); return { Vdc: m.avg, Vr: m.pp }; },
      viva: [{ bn: 'ফুল-ওয়েভে রিপলের কম্পাঙ্ক কত?', en: 'What is the ripple frequency of a full-wave rectifier?' }, { bn: 'বড় ক্যাপাসিটর দিলে রিপল কেন কমে?', en: 'Why does a larger capacitor reduce ripple?' }]
    },
    {
      id: 'e5', title: { bn: 'জেনার ডায়োড ভোল্টেজ রেগুলেটর', en: 'Zener diode voltage regulator' },
      objective: { bn: 'জেনার ডায়োড দিয়ে লোডের ভোল্টেজ স্থির রাখা এবং জেনার কারেন্ট মাপা।', en: 'Hold the load voltage steady with a zener diode and measure the zener current.' },
      params: r => ({ Vin: pick(r, [10, 12, 15]), Rs: eRange(r, 330, 1000), Vz: pick(r, [4.7, 5.1, 6.2]), RL: eRange(r, 2200, 10000) }),
      build: p => ({ circ: circ(() => [C('VDC', 0, 0, 0, { V: p.Vin }), C('R', 2, -2, 0, { R: p.Rs }), C('AM', 8, 0, 1), C('Z', 8, 4, 3, { Vz: p.Vz }), C('R', 12, 0, 1, { R: p.RL }), C('GND', 0, 6), C('PROBE', 12, -2, 0, { ch: 'A' })], [W(4, -2, 12, -2), W(0, 2, 0, 6), W(0, 6, 12, 6), W(12, 2, 12, 6)]), scope: { tdiv: 1e-3, vA: 2, vB: 5, trig: 0 } }),
      show: p => `Vin = ${p.Vin} V, Rs = ${VL.fmtSI(p.Rs, 'Ω')}, Vz = ${p.Vz} V, RL = ${VL.fmtSI(p.RL, 'Ω')}`,
      steps: [
        { bn: '▶ চালান। লোড RL-এর উপরের ভোল্টেজ (চ্যানেল A বা মিটার) লিখুন।', en: 'Run. Record the load voltage (channel A or the meter).' },
        { bn: 'জেনারের সাথে সিরিজের অ্যামিটার থেকে জেনার কারেন্ট (mA) লিখুন।', en: 'Record the zener current (mA) from the ammeter in series with it.' },
        { bn: 'সোর্সের ভোল্টেজ ২ V বাড়িয়ে দেখুন আউটপুট কতটা বদলায়। এটাই লাইন রেগুলেশন।', en: 'Raise the source by 2 V and see how little the output changes: line regulation.' }
      ],
      fields: [{ k: 'Vo', label: { bn: 'লোড ভোল্টেজ', en: 'Load voltage' }, unit: 'V', tol: 0.03 }, { k: 'Iz', label: { bn: 'জেনার কারেন্ট', en: 'Zener current' }, unit: 'mA', tol: 0.06 }],
      expected: p => { const cir = EXPS[4].build(p).circ, s = dcSolve(cir); const am = cir.comps.find(c => c.type === 'AM'), pr = cir.comps.find(c => c.type === 'PROBE'); return { Vo: s.pinV(pr.id, 0), Iz: Math.abs(s.current(s.elById(am.id))) * 1e3 }; },
      viva: [{ bn: 'লোড কারেন্ট বাড়লে জেনার কারেন্টের কী হয়?', en: 'What happens to zener current when load current rises?' }, { bn: 'সিরিজ রেজিস্টর Rs কেন দরকার?', en: 'Why is the series resistor Rs needed?' }]
    },
    {
      id: 'e6', title: { bn: 'অপ-অ্যাম্প ইনভার্টিং অ্যামপ্লিফায়ার', en: 'Op-amp inverting amplifier' },
      objective: { bn: 'ইনভার্টিং অ্যামপ্লিফায়ারের গেইন মাপা এবং Av = −Rf/Rin যাচাই করা।', en: 'Measure the gain of an inverting amplifier and verify Av = −Rf/Rin.' },
      params: r => { const Rin = eRange(r, 1000, 4700); let Rf; do { Rf = eRange(r, 2200, 47000); } while (Rf / Rin > 10 || Rf / Rin < 1.5); return { Rin, Rf, Vi: pick(r, [0.2, 0.3, 0.5]) }; },
      build: p => ({ circ: circ(() => [C('VAC', 0, 0, 0, { amp: p.Vi, freq: 1000 }), C('R', 2, -2, 0, { R: p.Rin }), C('OPAMP', 6, -1), C('R', 6, -4, 0, { R: p.Rf }), C('GND', 0, 2), C('GND', 4, 0), C('PROBE', 8, -1, 0, { ch: 'A' }), C('PROBE', 0, -2, 0, { ch: 'B' })], [W(4, -2, 4, -4), W(8, -4, 8, -1)]), scope: { tdiv: 2e-4, vA: 2, vB: 0.2, trig: 0 } }),
      show: p => `Rin = ${VL.fmtSI(p.Rin, 'Ω')}, Rf = ${VL.fmtSI(p.Rf, 'Ω')}, Vin = ${p.Vi} V (1 kHz)`,
      steps: [
        { bn: '▶ চালান। B-তে ইনপুট, A-তে আউটপুট। দুটো উল্টো দিকে চলছে কি না দেখুন।', en: 'Run. B is input, A is output. Check that they are inverted.' },
        { bn: 'আউটপুটের Vpp লিখুন।', en: 'Record the output Vpp.' },
        { bn: 'গেইনের মান |Av| = Vout(pp) / Vin(pp) হিসাব করে লিখুন।', en: 'Calculate the gain magnitude |Av| = Vout(pp) / Vin(pp).' },
        { bn: 'Rf বাড়িয়ে দেখুন আউটপুট কোথায় ক্লিপ (স্যাচুরেট) হয়।', en: 'Increase Rf and watch where the output clips (saturates).' }
      ],
      fields: [{ k: 'Vopp', label: { bn: 'আউটপুট Vpp', en: 'Output Vpp' }, unit: 'V', tol: 0.03 }, { k: 'Av', label: { bn: 'গেইন |Av|', en: 'Gain |Av|' }, unit: '', tol: 0.03 }],
      expected: p => ({ Vopp: 2 * p.Vi * p.Rf / p.Rin, Av: p.Rf / p.Rin }),
      viva: [{ bn: 'ভার্চুয়াল গ্রাউন্ড কী?', en: 'What is a virtual ground?' }, { bn: 'আউটপুট কেন ১৮০° ফেজ শিফটেড?', en: 'Why is the output shifted by 180°?' }]
    },
    {
      id: 'e7', title: { bn: 'সিরিজ RLC রেজোন্যান্স', en: 'Series RLC resonance' },
      objective: { bn: 'ফ্রিকোয়েন্সি বদলে সিরিজ RLC সার্কিটের রেজোন্যান্ট ফ্রিকোয়েন্সি খুঁজে বের করা।', en: 'Find the resonant frequency of a series RLC circuit by sweeping the source frequency.' },
      params: r => ({ L: eRange(r, 0.01, 0.047), C: eRange(r, 1e-7, 1e-6), R: 100 }),
      build: p => ({ circ: circ(() => [C('VAC', 0, 0, 0, { amp: 2, freq: 500 }), C('L', 2, -2, 0, { L: p.L }), C('C', 6, -2, 0, { C: p.C }), C('R', 8, 0, 1, { R: p.R }), C('GND', 0, 2), C('PROBE', 8, -2, 0, { ch: 'A' }), C('PROBE', 0, -2, 0, { ch: 'B' })], [W(0, 2, 8, 2)]), scope: { tdiv: 5e-4, vA: 0.5, vB: 1, trig: 0 } }),
      show: p => `L = ${VL.fmtSI(p.L, 'H')}, C = ${VL.fmtSI(p.C, 'F')}, R = 100 Ω, Vin = 2 V`,
      steps: [
        { bn: 'ফাংশন জেনারেটর বাছাই করে freq বদলাতে থাকুন (যেমন ৫০০ Hz থেকে ৫ kHz)।', en: 'Select the function generator and change freq step by step (e.g. 500 Hz to 5 kHz).' },
        { bn: 'প্রতিবার অটো চাপুন, তারপর চ্যানেল A (রেজিস্টরের ভোল্টেজ) দেখুন।', en: 'Press Auto each time and watch channel A (resistor voltage).' },
        { bn: 'যে ফ্রিকোয়েন্সিতে A সবচেয়ে বড়, সেটাই f0। তখনকার পিক ভোল্টেজও লিখুন।', en: 'The frequency where A is largest is f0. Record that and the peak voltage.' },
        { bn: 'তত্ত্বের সাথে মেলান: f0 = 1 / (2π√LC)।', en: 'Compare with theory: f0 = 1 / (2π√LC).' }
      ],
      fields: [{ k: 'f0', label: { bn: 'রেজোন্যান্ট ফ্রিকোয়েন্সি f0', en: 'Resonant frequency f0' }, unit: 'Hz', tol: 0.04 }, { k: 'Vr', label: { bn: 'f0-তে রেজিস্টরের পিক ভোল্টেজ', en: 'Resistor peak voltage at f0' }, unit: 'V', tol: 0.05 }],
      expected: p => { const f0 = 1 / (2 * Math.PI * Math.sqrt(p.L * p.C)); const b = EXPS[6].build(p).circ; b.comps[0].props.freq = f0; const m = measure(b, 'A', 4, f0, 30); return { f0, Vr: m.max }; },
      viva: [{ bn: 'রেজোন্যান্সে সার্কিটের ইম্পিড্যান্স কত?', en: 'What is the circuit impedance at resonance?' }, { bn: 'Q ফ্যাক্টর বাড়লে ব্যান্ডউইডথের কী হয়?', en: 'What happens to bandwidth when Q rises?' }]
    }
  ];
  function pickT(x) { return SCOPE.TDIV.find(v => v >= x) || x; }
  function pickV(x) { return SCOPE.VDIV.find(v => v * 3.5 >= x) || x; }

  const X = window.EXP = { list: EXPS, cur: null, hash, rng };

  // ---------- state ----------
  // mode: practice (random seed per session) or assignment {code, id, name}
  function seedFor(e, a) { return a ? a.code + ':' + String(a.id).trim().toUpperCase() + ':' + e.id : 'practice:' + (X.practiceSeed || (X.practiceSeed = Math.random().toString(36).slice(2))) + ':' + e.id; }
  X.paramsFor = (e, a) => e.params(rng(seedFor(e, a)));

  X.open = function (id, assignment) {
    const e = EXPS.find(x => x.id === id); if (!e) return;
    const p = X.paramsFor(e, assignment);
    const b = e.build(p);
    X.cur = { e, p, a: assignment || null, values: {}, attempts: 0, results: null };
    App.expMode = X.cur;
    App.loadCircuit(b.circ, { scope: b.scope });
    App.setRunning(false);
    renderPanel(); App.sideTab && App.sideTab('exp');
    window.LOG && LOG.ev('exp_open', { id, assigned: !!assignment, seed: assignment ? undefined : X.practiceSeed, p });
  };
  X.close = function () { if (X.cur && X.cur.a && X.cur.a.server && window.PORTAL) PORTAL.leaveAssignment(); X.cur = null; App.expMode = null; renderPanel(); };

  function fmt(v) { return Math.abs(v) >= 100 ? v.toFixed(1) : Math.abs(v) >= 10 ? v.toFixed(2) : v.toPrecision(3); }

  function renderPanel() {
    const box = $('exppanel'); if (!box) return;
    if (!X.cur) {
      box.innerHTML = `<h3>${t('expList')}</h3><ol class="explist">${EXPS.map((e, i) => `<li><button class="expbtn" data-exp="${e.id}"><b>${P(e.title)}</b><span>${P(e.objective)}</span></button></li>`).join('')}</ol>`;
      box.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => X.open(b.dataset.exp));
      return;
    }
    const { e, p, a, values } = X.cur;
    const res = X.cur.results;
    const srv = a && a.server, exam = !!(srv && srv.exam), done = srv && (srv.status === 'submitted' || srv.status === 'graded');
    const locked = srv && (!srv.open || (exam && done));
    const reveal = !a; // only free practice shows the expected numbers
    box.innerHTML = `
      ${srv ? `<a class="btn sm ghost" href="#class-${srv.classId}">${t('pBack')}</a>` : `<button class="btn sm ghost" id="expback">${t('back')}</button>`}
      <h3>${srv ? escapeHtml(srv.title) : P(e.title)}</h3>
      ${srv ? `<p class="muted">${P(e.title)} · <span class="tag ${exam ? 'exam' : ''}">${srv.mode === 'exam' ? t('pExamBadge') : t('pPracticeBadge')}</span>${done ? ` <span class="tag ok">${t('pDone')}${srv.score != null ? ' ' + srv.score + '%' : ''}</span>` : ''}</p>` : ''}
      ${exam ? `<p class="examnote">${t('pExamOn')}</p>` : ''}
      ${srv && srv.instructions ? `<p class="note">${escapeHtml(srv.instructions)}</p>` : ''}
      ${srv && srv.feedback ? `<p class="note"><b>${t('pFeedback')}:</b> ${escapeHtml(srv.feedback)}</p>` : ''}
      ${a && !srv ? `<p class="badge">${t('assignTitle')} ${a.code} · ${escapeHtml(a.name)} (${escapeHtml(a.id)})</p>` : ''}
      <h4>${t('objective')}</h4><p>${P(e.objective)}</p>
      <h4>${t('yourValues')}</h4><p class="mono">${e.show(p)}</p>
      ${exam ? '' : `<h4>${t('procedure')}</h4><ol class="steps">${e.steps.map(s => `<li>${P(s)}</li>`).join('')}</ol>`}
      <h4>${t('dataTable')}</h4>
      <table class="dt"><tbody>${e.fields.map(f => {
        const r = !exam && res && res[f.k];
        return `<tr><td>${P(f.label)}</td><td><input id="v_${f.k}" inputmode="decimal" value="${escapeHtml(values[f.k] ?? '')}" aria-label="${P(f.label)}" ${locked ? 'disabled' : ''}> ${f.unit}</td><td class="${r ? (r.ok ? 'ok' : 'no') : ''}">${r ? (r.ok ? '✓ ' + t('correct') : '✗ ' + t('wrong')) + (reveal && !r.ok ? `<small>${t('expected')} ${fmt(r.exp)} ${f.unit}</small>` : '') + (!r.ok && !reveal ? `<small>${hint(r)}</small>` : '') : ''}</td></tr>`;
      }).join('')}</tbody></table>
      ${res && !exam ? `<p class="score">${t('score')}: <b>${res._score}%</b> · ${t('attempts')}: ${X.cur.attempts}</p>` : ''}
      <div class="row wrap">
        ${exam ? '' : `<button class="btn ${srv ? '' : 'primary'}" id="expcheck">${t('check')}</button>`}
        ${srv && !srv.teacherView && !locked ? `<button class="btn" id="expsave">${t('pSave')}</button><button class="btn primary" id="expfinal">${t('pSubmitFinal')}</button>` : ''}
        <button class="btn" id="expreport">${t('report')}</button>
        ${a && !srv ? `<button class="btn" id="expsubmit">${t('submit')}</button>` : ''}
        ${locked ? '' : `<button class="btn ghost" id="expreload">${t('loadCircuit')}</button>`}
      </div>
      ${exam ? '' : `<h4>${t('viva')}</h4><ul>${e.viva.map(v => `<li>${P(v)}</li>`).join('')}</ul>`}`;
    const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
    on('expback', () => X.close());
    on('expreload', () => { const b = e.build(p); App.loadCircuit(b.circ, { scope: b.scope }); window.LOG && LOG.ev('exp_reload'); });
    e.fields.forEach(f => { $('v_' + f.k).oninput = ev => { values[f.k] = ev.target.value; }; });
    on('expcheck', () => { X.cur.attempts++; X.cur.results = grade(e, p, values); window.LOG && LOG.ev('check', { exp: e.id, values: Object.assign({}, values), score: X.cur.results._score, n: X.cur.attempts }); renderPanel(); });
    on('expreport', () => showReport());
    on('expsubmit', () => showSubmit());
    on('expsave', () => PORTAL.save(false));
    on('expfinal', () => PORTAL.submitFinal());
  }
  // a nudge in the right direction, without giving the number away
  function hint(r) {
    if (!isFinite(r.v) || !r.exp) return '';
    const k = r.v / r.exp;
    if (Math.abs(Math.log10(Math.abs(k))) > 2.5) return t('pHintUnits');
    if (Math.abs(k - 2) < 0.15 || Math.abs(k - 0.5) < 0.05) return t('pHintDouble');
    return k > 1 ? t('pHintHigh') : t('pHintLow');
  }
  X.renderPanel = renderPanel;
  window.addEventListener('langchange', renderPanel);

  const expCache = new Map();
  function expectedFor(e, p) { const k = e.id + JSON.stringify(p); if (!expCache.has(k)) expCache.set(k, e.expected(p)); return expCache.get(k); }
  function grade(e, p, values) {
    const exp = expectedFor(e, p), out = {}; let ok = 0;
    for (const f of e.fields) {
      const v = parseFloat(String(values[f.k] ?? '').replace(',', '.'));
      const good = isFinite(v) && Math.abs(v - exp[f.k]) <= Math.abs(exp[f.k]) * f.tol + 1e-9;
      out[f.k] = { ok: good, exp: exp[f.k], v }; if (good) ok++;
    }
    out._score = Math.round(100 * ok / e.fields.length);
    return out;
  }
  X.grade = grade;

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  X.escapeHtml = escapeHtml;

  // ---------- submission codes ----------
  function b64e(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64d(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
  X.makeCode = function () {
    const c = X.cur, body = JSON.stringify({ v: 1, e: c.e.id, c: c.a.code, i: c.a.id, n: c.a.name, d: c.values, at: c.attempts, ts: Date.now() });
    return 'VLAB-' + b64e(body) + '.' + hash(body + 'labghor').toString(36);
  };
  X.readCode = function (code) {
    try {
      const m = code.trim().match(/^VLAB-([A-Za-z0-9_-]+)\.([a-z0-9]+)$/); if (!m) return null;
      const body = b64d(m[1]); if (hash(body + 'labghor').toString(36) !== m[2]) return null;
      return JSON.parse(body);
    } catch (e) { return null; }
  };

  // ---------- modals ----------
  function modal(html) { const m = $('modal'); delete m.dataset.locked; m.querySelector('.mbody').innerHTML = html; m.hidden = false; m.querySelector('.mbody').scrollTop = 0; return m; }
  X.modal = modal;
  function showSubmit() {
    const code = X.makeCode();
    modal(`<h3>${t('submit')}</h3><p>${t('subCodeNote')}</p><textarea class="code" readonly rows="5">${code}</textarea><div class="row"><button class="btn primary" id="cpy">${t('copy')}</button><button class="btn" onclick="document.getElementById('modal').hidden=true">${t('close')}</button></div>`);
    $('cpy').onclick = ev => copyText(code, ev.target);
  }
  function copyText(txt, btn) {
    const done = () => { if (btn) { const o = btn.textContent; btn.textContent = t('copied'); setTimeout(() => btn.textContent = o, 1500); } };
    try { navigator.clipboard.writeText(txt).then(done, () => { fallbackCopy(txt); done(); }); } catch (e) { fallbackCopy(txt); done(); }
  }
  function fallbackCopy(txt) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove(); }
  X.copyText = copyText;

  function showReport() {
    const c = X.cur, { e, p, values } = c, res = c.results || grade(e, p, values);
    App.fit(); App.renderNow && App.renderNow();
    let board = '', scope = '';
    try { board = $('board').toDataURL('image/png'); scope = $('scope').toDataURL('image/png'); } catch (err) {}
    const today = new Date(), d = `${today.getDate()}/${today.getMonth() + 1}/${today.getFullYear()}`;
    const rows = e.fields.map(f => `<tr><td>${P(f.label)}</td><td>${escapeHtml(values[f.k] ?? '—')} ${f.unit}</td><td>${res[f.k].ok ? '✓' : '✗'}</td></tr>`).join('');
    const txt = [P(e.title), c.a ? `${c.a.name} (${c.a.id})` : '', d, '', t('objective') + ': ' + P(e.objective), t('yourValues') + ': ' + e.show(p), '', ...e.fields.map(f => `${P(f.label)}: ${values[f.k] ?? '—'} ${f.unit}`), '', t('score') + ': ' + res._score + '%'].join('\n');
    modal(`<div class="report"><h2>${P(e.title)}</h2><p class="muted">${c.a ? escapeHtml(c.a.name) + ' · ' + escapeHtml(c.a.id) + ' · ' : ''}${d} · ${(window.APP_CONFIG || {}).name || 'LabGhor'}</p>
      <h4>${t('objective')}</h4><p>${P(e.objective)}</p><h4>${t('yourValues')}</h4><p class="mono">${e.show(p)}</p>
      ${board ? `<img alt="circuit" src="${board}">` : ''}${scope ? `<img alt="oscilloscope" src="${scope}">` : ''}
      <h4>${t('dataTable')}</h4><table class="dt"><tbody>${rows}</tbody></table><p class="score">${t('score')}: <b>${res._score}%</b></p>
      <h4>${t('viva')}</h4><ol>${e.viva.map(v => `<li>${P(v)}</li>`).join('')}</ol></div>
      <div class="row noprint"><button class="btn primary" id="rprint">${t('print')}</button><button class="btn" id="rcopy">${t('copy')}</button><button class="btn" onclick="document.getElementById('modal').hidden=true">${t('close')}</button></div>`);
    $('rcopy').onclick = ev => copyText(txt, ev.target);
    $('rprint').onclick = () => { try { window.print(); } catch (err) {} };
  }

  // ---------- assignment entry ----------
  X.startAssignment = function (expId, code) {
    const e = EXPS.find(x => x.id === expId); if (!e) return;
    let saved = {}; try { saved = JSON.parse(localStorage.getItem('vlab.student') || '{}'); } catch (err) {}
    modal(`<h3>${t('assignTitle')}: ${P(e.title)}</h3><p>${t('assignIntro')}</p>
      <form id="sform" class="fields"><label>${t('studentName')}<input id="sname" required value="${escapeHtml(saved.name || '')}"></label>
      <label>${t('studentId')}<input id="sid" required value="${escapeHtml(saved.id || '')}"></label>
      <div class="row"><button class="btn primary" type="submit">${t('start')}</button></div></form>`);
    $('sform').onsubmit = ev => {
      ev.preventDefault();
      const name = $('sname').value.trim(), id = $('sid').value.trim(); if (!name || !id) return;
      try { localStorage.setItem('vlab.student', JSON.stringify({ name, id })); } catch (err) {}
      $('modal').hidden = true; window.showView && window.showView('elec');
      X.open(expId, { code, id, name });
    };
  };

  // ---------- teacher ----------
  X.renderTeacher = function () {
    const box = $('teacher'); if (!box) return;
    const code = X.tcode || (X.tcode = Math.random().toString(36).slice(2, 8));
    box.innerHTML = `
      <section class="tcard"><h3>${t('tNew')}</h3>
        <div class="fields"><label>${t('tExp')}<select id="texp">${EXPS.map(e => `<option value="${e.id}">${P(e.title)}</option>`).join('')}</select></label>
        <label>${t('tCode')}<input id="tcode" value="${code}" pattern="[a-z0-9]{4,12}"></label></div>
        <div class="row"><button class="btn primary" id="tmake">${t('tMake')}</button></div>
        <div id="tlinkbox"></div>
        <p class="muted">${t('tHow')}</p>
      </section>
      <section class="tcard"><h3>${t('tCheck')}</h3>
        <textarea id="tsubs" rows="6" class="code" placeholder="VLAB-..." aria-label="${t('tPaste')}"></textarea><p class="muted">${t('tPaste')}</p>
        <div class="row"><button class="btn primary" id="tgrade">${t('tGrade')}</button><button class="btn" id="tcsv">${t('tCsv')}</button></div>
        <div id="tresults" class="scroll"></div>
      </section>`;
    $('tmake').onclick = () => {
      const c = ($('tcode').value.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || code); X.tcode = c; $('tcode').value = c;
      let framed = true; try { framed = window.top !== window; } catch (e) {}
      const base = (!framed && /^https?:$/.test(location.protocol)) || !window.VLAB_PUBLIC_URL ? location.href.split('#')[0] : window.VLAB_PUBLIC_URL;
      const link = `${base}#a-${$('texp').value}-${c}`;
      $('tlinkbox').innerHTML = `<p><b>${t('tLink')}</b></p><div class="row"><input class="code" readonly value="${link}" id="tlink"><button class="btn" id="tlcopy">${t('copy')}</button></div>`;
      $('tlcopy').onclick = ev => copyText(link, ev.target);
    };
    let csv = '';
    $('tgrade').onclick = () => {
      const lines = $('tsubs').value.split(/\s+/).filter(Boolean); const rows = []; csv = 'name,id,experiment,assignment,score,attempts,submitted\n';
      for (const ln of lines) {
        const s = X.readCode(ln);
        if (!s) { rows.push(`<tr><td colspan="6" class="no">${t('invalidCode')}: ${escapeHtml(ln.slice(0, 24))}…</td></tr>`); continue; }
        const e = EXPS.find(x => x.id === s.e); if (!e) continue;
        const p = X.paramsFor(e, { code: s.c, id: s.i }); const g = grade(e, p, s.d || {});
        const when = new Date(s.ts).toLocaleString();
        rows.push(`<tr><td>${escapeHtml(s.n)}</td><td>${escapeHtml(s.i)}</td><td>${P(e.title)}</td><td>${e.fields.map(f => (g[f.k].ok ? '✓' : '✗') + ' ' + escapeHtml(s.d[f.k] ?? '—')).join('<br>')}</td><td><b>${g._score}%</b></td><td>${s.at} · ${when}</td></tr>`);
        csv += [s.n, s.i, e.id, s.c, g._score, s.at, when].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',') + '\n';
      }
      $('tresults').innerHTML = `<table class="dt stack"><thead><tr><th>${t('studentName')}</th><th>${t('studentId')}</th><th>${t('tExp')}</th><th>${t('dataTable')}</th><th>${t('score')}</th><th>${t('attempts')}</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
    };
    $('tcsv').onclick = ev => { if (!csv) $('tgrade').click(); copyText(csv, ev.target); };
  };
  window.addEventListener('langchange', () => X.renderTeacher());
})();
