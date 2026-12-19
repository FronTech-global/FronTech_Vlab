/* Exam session in the student's browser: start gate, server-synced timer, screen-leave tracking,
   camera snapshots and automatic submission. Plus the teacher's live monitor. */
(function () {
  I18N.add({
    xStartTitle: ['পরীক্ষা শুরুর আগে', 'Before you start'], xStart: ['পরীক্ষা শুরু করুন', 'Start the exam'],
    xRuleTime: ['সময়: শুরু করার পর {n} মিনিট। সময় শেষ হলে উত্তর নিজে থেকে জমা হবে।', 'Time: {n} minutes from when you start. Your answers are submitted automatically when time runs out.'],
    xRuleDue: ['শেষ সময়: {d}। তখন উত্তর নিজে থেকে জমা হবে।', 'Ends at {d}. Your answers are submitted automatically then.'],
    xRuleLeaveTrack: ['পরীক্ষার স্ক্রিন ছাড়লে (অন্য ট্যাব, অ্যাপ বা মিনিমাইজ) শিক্ষক তা দেখতে পাবেন।', 'Leaving the exam screen (another tab, app or minimising) is shown to your teacher.'],
    xRuleLeaveEnd: ['পরীক্ষার স্ক্রিন {n} বারের বেশি ছাড়লে পরীক্ষা সঙ্গে সঙ্গে শেষ হয়ে জমা হয়ে যাবে।', 'If you leave the exam screen more than {n} times, the exam ends and is submitted at once.'],
    xRuleCam: ['ক্যামেরা চালু থাকবে। শিক্ষক প্রতি মিনিটে একটা ছবি দেখতে পাবেন। ক্যামেরার অনুমতি দিতে হবে।', 'Your camera stays on and your teacher sees a picture every minute. You must allow camera access.'],
    xRuleFull: ['পরীক্ষা পুরো স্ক্রিনে (ফুলস্ক্রিন) চলবে।', 'The exam runs in full screen.'],
    xCamNeeded: ['এই পরীক্ষায় ক্যামেরা লাগবে। ব্রাউজারে ক্যামেরার অনুমতি দিয়ে আবার চেষ্টা করুন।', 'This exam needs your camera. Allow camera access in the browser and try again.'],
    xLeft: ['আপনি পরীক্ষার স্ক্রিন ছেড়েছিলেন', 'You left the exam screen'], xBack: ['পরীক্ষায় ফিরুন', 'Return to the exam'],
    xTimeLeft: ['বাকি সময়', 'Time left'], xEnded: ['পরীক্ষা শেষ, আপনার উত্তর জমা হয়েছে।', 'The exam has ended and your answers were submitted.'],
    xEnd_time_up: ['সময় শেষ', 'Time is up'], xEnd_left_screen: ['স্ক্রিন বারবার ছাড়ার কারণে পরীক্ষা শেষ', 'Ended for leaving the screen'], xEnd_teacher: ['শিক্ষক পরীক্ষা শেষ করেছেন', 'Ended by the teacher'],
    xCamOn: ['ক্যামেরা চালু', 'Camera on'],
    mTitle: ['লাইভ মনিটর', 'Live monitor'], mActive: ['পরীক্ষায় আছে', 'In exam'], mAway: ['স্ক্রিনের বাইরে', 'Away'], mOffline: ['সংযোগ নেই', 'Offline'],
    mSubmitted: ['জমা দিয়েছে', 'Submitted'], mNotStarted: ['শুরু করেনি', 'Not started'], mEndAll: ['সবার পরীক্ষা এখনই শেষ করুন', 'End the exam for everyone now'],
    mLeaves: ['স্ক্রিন ছাড়া', 'Left screen'], mPhotos: ['ছবি', 'Photos'], mLeftTime: ['বাকি', 'Left'], mOpenMonitor: ['লাইভ মনিটর', 'Live monitor']
  });
  const t = k => I18N.t(k), $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tpl = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);

  const X = window.EXAM = { active: false };
  let hbTimer = null, tick = null, camTimer = null, stream = null, offset = 0, deadline = null, leaves = 0, away = false, ending = false;

  // Does this assignment run as a supervised session?
  X.needsSession = a => a.mode === 'exam' || a.delivery === 'live' || !!a.duration_min;

  X.gate = function (a, mine, onStart) {
    const rules = [];
    if (a.duration_min) rules.push(tpl(t('xRuleTime'), { n: a.duration_min }));
    else if (a.due_at) rules.push(tpl(t('xRuleDue'), { d: new Date(a.due_at.replace(' ', 'T')).toLocaleString() }));
    rules.push(a.leave_policy === 'end' ? tpl(t('xRuleLeaveEnd'), { n: a.max_leaves }) : t('xRuleLeaveTrack'));
    if (a.camera === 'required') rules.push(t('xRuleCam'));
    if (+a.fullscreen) rules.push(t('xRuleFull'));
    EXP.modal(`<h3>${t('xStartTitle')}</h3><p><b>${esc(a.title)}</b></p><ul class="rules">${rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
      <p id="xerr" class="err" hidden></p><div class="row"><button class="btn primary" id="xgo">${t('xStart')}</button><a class="btn" href="#class-${a.class_id}">${t('pBack')}</a></div>`);
    $('xgo').onclick = async () => {
      $('xgo').disabled = true;
      try {
        if (a.camera === 'required') await startCamera();
        if (+a.fullscreen) { try { await document.documentElement.requestFullscreen(); } catch (e) {} }
        const r = await API.post('exam_start', { assignment_id: +a.id });
        $('modal').hidden = true; begin(a, r); onStart && onStart();
      } catch (e) {
        $('xgo').disabled = false; const er = $('xerr'); er.hidden = false;
        er.textContent = e && e.name === 'NotAllowedError' || e && e.name === 'NotFoundError' || e === 'camera' ? t('xCamNeeded') : (e && e.error ? (I18N.t('e_' + e.error) || e.error) : t('e_generic'));
      }
    };
  };

  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw 'camera';
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, facingMode: 'user' }, audio: false });
    const v = $('camview'); v.srcObject = stream; await v.play().catch(() => {});
    $('campip').hidden = false;
    stream.getVideoTracks()[0].addEventListener('ended', () => { if (X.active) leave('camera_off'); });
  }
  function snap(asgId) {
    const v = $('camview'); if (!stream || !v.videoWidth) return;
    const c = document.createElement('canvas'); c.width = 320; c.height = Math.round(320 * v.videoHeight / v.videoWidth);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    API.post('snapshot', { assignment_id: asgId, image: c.toDataURL('image/jpeg', 0.6) }).catch(() => {});
  }

  function begin(a, r) {
    X.active = true; X.a = a; ending = false; leaves = (PORTAL.cur && PORTAL.cur.d.mine && +PORTAL.cur.d.mine.leave_count) || 0;
    offset = (r.server_ms || Date.now()) - Date.now();
    deadline = r.deadline_ms || null;
    document.body.classList.add('in-exam');
    const bar = $('exambar'); bar.hidden = false;
    clearInterval(tick); tick = setInterval(render, 500); render();
    clearInterval(hbTimer); hbTimer = setInterval(beat, 20000); beat();
    if (stream) { snap(+a.id); clearInterval(camTimer); camTimer = setInterval(() => snap(+a.id), 60000); }
    LOG.ev('exam_begin', { deadline, camera: !!stream });
  }
  function render() {
    const bar = $('exambar'); if (!X.active || !bar) return;
    let left = deadline ? Math.max(0, deadline - (Date.now() + offset)) : null;
    const mm = left == null ? '' : `${String(Math.floor(left / 60000)).padStart(2, '0')}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
    bar.innerHTML = `<b>${esc(X.a.title)}</b>${left != null ? `<span class="clock ${left < 60000 ? 'low' : ''}">${t('xTimeLeft')} ${mm}</span>` : ''}<span class="lv">${t('mLeaves')}: ${leaves}${X.a.leave_policy === 'end' ? ' / ' + X.a.max_leaves : ''}</span>`;
    if (left === 0) finish('time_up');
  }
  async function beat() {
    if (!X.active) return;
    try {
      const r = await API.post('heartbeat', { assignment_id: +X.a.id, state: away ? 'away' : 'active', leaves });
      offset = r.server_ms - Date.now(); if (r.deadline_ms) deadline = r.deadline_ms;
      if (r.end) finish(r.end);
    } catch (e) {}
  }
  function leave(why) {
    if (!X.active || ending) return;
    leaves++; LOG.ev('exam_leave', { why, n: leaves });
    beat();
    if (X.a.leave_policy === 'end' && leaves > X.a.max_leaves) return finish('left_screen');
    const w = $('examwarn'); w.hidden = false;
    w.innerHTML = `<div><h3>${t('xLeft')}</h3><p>${t('mLeaves')}: <b>${leaves}</b>${X.a.leave_policy === 'end' ? ' / ' + X.a.max_leaves : ''}</p><button class="btn primary" id="xret">${t('xBack')}</button></div>`;
    $('xret').onclick = async () => { w.hidden = true; if (+X.a.fullscreen && !document.fullscreenElement) { try { await document.documentElement.requestFullscreen(); } catch (e) {} } };
  }
  async function finish(reason) {
    if (!X.active || ending) return; ending = true;
    LOG.ev('exam_end', { reason });
    try { await PORTAL.save(true, true, reason); } catch (e) {}
    stop();
    EXP.modal(`<h3>${t('xEnded')}</h3><p>${esc(t('xEnd_' + reason) !== 'xEnd_' + reason ? t('xEnd_' + reason) : '')}</p><div class="row"><a class="btn primary" href="#class-${X.a.class_id}">${t('pBack')}</a></div>`);
  }
  function stop() {
    X.active = false; clearInterval(hbTimer); clearInterval(tick); clearInterval(camTimer);
    if (stream) { stream.getTracks().forEach(tr => tr.stop()); stream = null; }
    const p = $('campip'); if (p) p.hidden = true; const b = $('exambar'); if (b) b.hidden = true; const w = $('examwarn'); if (w) w.hidden = true;
    document.body.classList.remove('in-exam');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  X.stop = stop; X.finish = finish;

  // leaving the screen: tab switch, minimise, other app, closing the window, leaving full screen
  document.addEventListener('visibilitychange', () => { if (!X.active) return; if (document.hidden) { away = true; leave('hidden'); } else { away = false; beat(); } });
  window.addEventListener('blur', () => { if (X.active && !document.hidden) { away = true; setTimeout(() => { if (X.active && !document.hasFocus()) leave('blur'); }, 1500); } });
  window.addEventListener('focus', () => { if (X.active) away = false; });
  document.addEventListener('fullscreenchange', () => { if (X.active && +X.a.fullscreen && !document.fullscreenElement) leave('fullscreen_exit'); });
  window.addEventListener('beforeunload', e => { if (X.active) { LOG.ev('exam_unload'); LOG.flush(true); e.preventDefault(); e.returnValue = ''; } });

  // ---------- teacher: live monitor ----------
  let monTimer = null;
  X.renderMonitor = async function (id) {
    const box = $('portal'); clearInterval(monTimer);
    const load = async () => {
      if (location.hash !== '#monitor-' + id) { clearInterval(monTimer); return; }
      let d; try { d = await API.get('monitor', { assignment_id: id }); } catch (e) { box.innerHTML = `<p class="err">${esc(e.error || '')}</p>`; return; }
      const a = d.assignment, now = d.server_ms;
      const state = r => {
        if (!r.status) return ['idle', t('mNotStarted')];
        if (r.status !== 'started') return ['done', t('mSubmitted') + (r.ended_reason ? ' · ' + (t('xEnd_' + r.ended_reason) !== 'xEnd_' + r.ended_reason ? t('xEnd_' + r.ended_reason) : '') : '')];
        if (r.seen_ago == null || r.seen_ago > 60) return ['off', t('mOffline')];
        return r.live_state === 'away' ? ['away', t('mAway')] : ['live', t('mActive')];
      };
      const left = r => { if (!r.deadline_ms || r.status !== 'started') return '—'; const ms = +r.deadline_ms - now; return ms <= 0 ? '0:00' : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`; };
      const counts = { live: 0, away: 0, off: 0, done: 0, idle: 0 }; d.rows.forEach(r => counts[state(r)[0]]++);
      box.innerHTML = `<div class="classpage"><header class="chead"><a href="#class-${a.class_id}" class="muted">${t('pBack')}</a><h1>${esc(a.title)}</h1><p>${t('mTitle')} · ${new Date().toLocaleTimeString()}</p>
        <div class="mstats">${['live', 'away', 'off', 'done', 'idle'].map(k => `<span class="st ${k}"><b>${counts[k]}</b> ${t({ live: 'mActive', away: 'mAway', off: 'mOffline', done: 'mSubmitted', idle: 'mNotStarted' }[k])}</span>`).join('')}</div>
        <div class="row wrap">${+a.closed ? '' : `<button class="btn" id="mend" style="border-color:var(--no);color:var(--no)">${t('mEndAll')}</button>`}<a class="btn" href="#grades-${a.id}">${t('pGrades')}</a></div></header>
        <div class="mgrid">${d.rows.map(r => { const [k, label] = state(r); return `<article class="moncard ${k}"><div class="mphoto">${r.last_snapshot ? `<img alt="" loading="lazy" src="${API.base}?a=snapshot_image&id=${r.last_snapshot}" data-user="${r.user_id}">` : '<span></span>'}</div>
          <div class="minfo"><b>${esc(r.name)}</b><span class="muted">${esc(r.student_no || '')}</span><span class="badge2 ${k}">${esc(label)}</span>
          <span class="small">${t('mLeftTime')} ${left(r)} · ${t('mLeaves')} <b class="${+r.leave_count ? 'warnc' : ''}">${r.leave_count ?? 0}</b> · ${t('mPhotos')} ${r.snapshot_count ?? 0}</span></div></article>`; }).join('')}</div></div>`;
      const me = $('mend'); if (me) me.onclick = () => PORTAL.confirm(t('mEndAll') + '?', async () => { await API.post('assignment_update', { id, closed: 1 }); load(); });
      box.querySelectorAll('img[data-user]').forEach(img => img.onclick = async () => {
        const s = (await API.get('snapshots', { assignment_id: id, user_id: img.dataset.user })).snapshots;
        EXP.modal(`<div class="gallery">${s.map(x => `<figure><img loading="lazy" alt="" src="${API.base}?a=snapshot_image&id=${x.id}"><figcaption>${esc(x.created_at)}</figcaption></figure>`).join('')}</div>`);
      });
    };
    await load(); monTimer = setInterval(load, 5000);
  };
})();
