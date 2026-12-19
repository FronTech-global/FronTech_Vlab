/* Wiring the page together: views, palette, toolbar, language, saved state */
{
  const $ = id => document.getElementById(id);
  const t = k => I18N.t(k);
  const PARTS = ['R', 'POT', 'C', 'L', 'VDC', 'VAC', 'D', 'LED', 'Z', 'NPN', 'OPAMP', 'SCR', 'SW', 'AM', 'GND', 'PROBE'];

  function buildPalette() {
    const g = $('pgrid'); g.innerHTML = '';
    for (const p of PARTS) {
      const b = document.createElement('button'); b.dataset.part = p; b.title = App.partName(p);
      b.appendChild(DRAW.makeIcon(p, 44)); const s = document.createElement('span'); s.textContent = App.partName(p); b.appendChild(s);
      b.onclick = () => { if (App.tool === 'place' && App.placeType === p) App.setTool('select'); else { App.ghostRot = (p === 'VDC' || p === 'VAC') ? 0 : 0; App.setTool('place', p); } };
      g.appendChild(b);
    }
  }

  // ---------- views ----------
  const VIEWS = { elec: 'electronics', robot: 'robotics', teacher: 'teacher', portal: 'classroom' };
  window.showView = function (v, keepHash) {
    document.body.className = 'v-' + v + (window.PORTAL && PORTAL.cur && PORTAL.cur.exam ? ' exam' : '');
    document.body.dataset.online = window.API && API.online ? '1' : '0';
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-current', b.dataset.view === v));
    if (!keepHash && location.hash.slice(1) !== VIEWS[v]) { try { history.replaceState(null, '', '#' + VIEWS[v]); } catch (e) { location.hash = VIEWS[v]; } }
    if (v === 'teacher') EXP.renderTeacher();
    if (showView.last !== v) { window.LOG && LOG.ev('view', { v }); showView.last = v; }
    App.dirty = true;
  };
  function route() {
    let h = location.hash.slice(1);
    if (window.PORTAL && PORTAL.cur && h !== 'asg-' + PORTAL.cur.a.id) { const k = PORTAL.cur.a.kind; PORTAL.leaveAssignment(); if (k !== 'robot') EXP.close(); PORTAL.renderRobotBar(); }
    if (API.online && h === 'teacher') h = 'classroom';
    if (window.PORTAL && PORTAL.route(h)) return;
    const m = h.match(/^a-(e\d+)-([a-z0-9]{3,16})$/);
    if (m) { showView('elec', true); EXP.startAssignment(m[1], m[2]); return; }
    const v = Object.keys(VIEWS).find(k => VIEWS[k] === h) || 'elec';
    showView(v, true);
  }

  // ---------- side tabs ----------
  function sideTab(which) {
    $('tab-exp').setAttribute('aria-selected', which === 'exp'); $('tab-props').setAttribute('aria-selected', which === 'props');
    $('exppanel').hidden = which !== 'exp'; $('props').hidden = which !== 'props';
  }
  App.sideTab = sideTab;
  App.onSel = () => { if (App.sel && App.sel.kind === 'comp' && !App.expMode) sideTab('props'); };

  function langLabel() { $('langbtn').textContent = I18N.lang === 'bn' ? 'English' : 'বাংলা'; }

  // ---------- demo circuit ----------
  function demo() {
    const e = EXP.list[2];
    const b = e.build({ Vm: 10, RL: 1000 });
    // add a filter-less LED indicator branch for a lively first screen
    App.loadCircuit(b.circ, { scope: b.scope });
  }

  function init() {
    I18N.apply(); langLabel();
    App.initEditor(); buildPalette(); App.setTool('select');
    document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => App.setTool(b.dataset.tool));
    $('rotbtn').onclick = () => App.rotateSel();
    $('runbtn').onclick = () => App.setRunning(!App.running);
    $('resetbtn').onclick = () => App.resetSim();
    $('diagbtn').onclick = () => App.diagnose();
    $('undobtn').onclick = () => App.undo(); $('redobtn').onclick = () => App.redo();
    $('zinbtn').onclick = () => { const c = $('board'); App.zoomAt(c.clientWidth / 2, c.clientHeight / 2, 1.2); };
    $('zoutbtn').onclick = () => { const c = $('board'); App.zoomAt(c.clientWidth / 2, c.clientHeight / 2, 1 / 1.2); };
    $('clearbtn').onclick = () => { EXP.close(); App.clearAll(); };
    $('speed').onchange = e => App.speed = +e.target.value;
    $('tab-exp').onclick = () => sideTab('exp'); $('tab-props').onclick = () => sideTab('props');
    $('langbtn').onclick = () => { I18N.set(I18N.lang === 'bn' ? 'en' : 'bn'); window.LOG && LOG.ev('lang', { l: I18N.lang }); };
    $('savebtn').onclick = () => PORTAL.saveProject('circuit'); $('rsavebtn').onclick = () => PORTAL.saveProject('robot');
    document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => showView(b.dataset.view));
    $('modal').addEventListener('click', e => { if (e.target.id === 'modal' && !e.currentTarget.dataset.locked) e.currentTarget.hidden = true; });
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('modal').dataset.locked) $('modal').hidden = true; });
    window.addEventListener('langchange', () => { langLabel(); buildPalette(); App.setTool(App.tool, App.placeType); App.setRunning(App.running); App.renderProps(); });
    window.addEventListener('hashchange', route);

    // restore a saved free-build circuit, else the demo
    let restored = false;
    const hot = window.claude && window.claude.hot;
    const boot = data => {
      try {
        const d = (data && data.circ) ? data : JSON.parse(localStorage.getItem('vlab.draft') || 'null');
        if (d && (d.circ || d.c) && (d.circ || d.c).comps.length) { App.loadCircuit(d.circ || d.c); restored = true; }
      } catch (err) {}
      if (!restored) demo();
      if (data && data.code) { $('code').value = data.code; ROBOT.code = data.code; }
      EXP.renderPanel(); sideTab('exp');
      App.setRunning(true);
      setTimeout(() => { const src = App.circ.comps.find(c => c.type === 'VAC'); SCOPE.autoset(src ? +src.props.freq : null); App.computeDt(); App.syncScopeUI(); }, 600);
      route();
    };
    ROBOT.init();
    API.init().then(online => {
      document.body.dataset.online = online ? '1' : '0';
      PORTAL.renderUser();
      if (online) LOG.ev('session_start', { w: innerWidth, h: innerHeight, lang: I18N.lang, ua: navigator.userAgent.slice(0, 160) });
      if (online || /^(login|register|classroom|join-|class-|asg-|grades-)/.test(location.hash.slice(1))) route();
    });
    if (hot && hot.snapshot) hot.snapshot(() => ({ circ: App.expMode ? null : App.circ, code: ROBOT.code }));
    if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
}
