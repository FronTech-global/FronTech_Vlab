/* Accounts and classrooms: sign in, classes, join links, assignments, submissions, grading */
(function () {
  I18N.add({
    pClassroom: ['ক্লাসরুম', 'Classroom'], pLogin: ['লগইন', 'Sign in'], pRegister: ['নতুন অ্যাকাউন্ট', 'Create account'], pLogout: ['লগআউট', 'Sign out'],
    pEmail: ['ইমেইল', 'Email'], pPassword: ['পাসওয়ার্ড', 'Password'], pPassHint: ['কমপক্ষে ৮ অক্ষর', 'At least 8 characters'], pName: ['পুরো নাম', 'Full name'],
    pIam: ['আমি একজন', 'I am a'], pStudent: ['শিক্ষার্থী', 'Student'], pTeacher: ['শিক্ষক', 'Teacher'],
    pInst: ['প্রতিষ্ঠান (বিশ্ববিদ্যালয়/কলেজ/স্কুল)', 'Institution (university/college/school)'], pSno: ['স্টুডেন্ট আইডি / রোল', 'Student ID / roll'],
    pConsent: ['আমি গোপনীয়তা নীতি পড়েছি এবং সম্মত যে ল্যাবে আমার কাজের তথ্য (সার্কিট, কোড, রিডিং, স্কোর ও কার্যকলাপ) সংরক্ষণ করা হবে এবং শিক্ষককে রিপোর্ট, প্ল্যাটফর্ম উন্নয়ন ও AI মডেল প্রশিক্ষণে ব্যবহার হতে পারে। আমার বয়স ১৮-এর কম হলে অভিভাবকের অনুমতি নিয়েছি।', 'I have read the privacy notice and agree that my lab work (circuits, code, readings, scores and activity) is stored and may be used for teacher reports, improving the platform and training AI models. If I am under 18, a parent or guardian has agreed.'],
    pPrivacy: ['গোপনীয়তা নীতি', 'Privacy notice'], pOr: ['অথবা', 'or'], pGoogle: ['Google দিয়ে চালিয়ে যান', 'Continue with Google'],
    pChooseRole: ['আপনি কীভাবে ব্যবহার করবেন?', 'How will you use the lab?'], pChooseRoleNote: ['এটা একবারই বাছাই করা যাবে।', 'You choose this once.'], pContinue: ['চালিয়ে যান', 'Continue'],
    pGuestNote: ['লগইন ছাড়াও ল্যাব ব্যবহার করা যায়। ক্লাসে যোগ দিতে, কাজ সেভ ও জমা দিতে লগইন করুন।', 'You can use the lab without signing in. Sign in to join classes, save and submit work.'],
    pMyClasses: ['আমার ক্লাস', 'My classes'], pTeaching: ['যে ক্লাস পড়াচ্ছি', 'Classes I teach'], pNewClass: ['নতুন ক্লাস খুলুন', 'Create a class'],
    pClassName: ['ক্লাসের নাম', 'Class name'], pSection: ['সেকশন', 'Section'], pSubject: ['বিষয় / কোর্স কোড', 'Subject / course code'], pCreate: ['তৈরি করুন', 'Create'],
    pJoin: ['ক্লাসে যোগ দিন', 'Join a class'], pJoinCode: ['ক্লাস কোড', 'Class code'], pJoinBtn: ['যোগ দিন', 'Join'], pJoinLink: ['যোগদানের লিংক', 'Join link'],
    pStudents: ['শিক্ষার্থী', 'Students'], pAssignments: ['অ্যাসাইনমেন্ট', 'Assignments'], pNoClasses: ['এখনো কোনো ক্লাস নেই।', 'No classes yet.'],
    pNewAsg: ['নতুন অ্যাসাইনমেন্ট', 'New assignment'], pTitle: ['শিরোনাম', 'Title'], pType: ['ধরন', 'Type'], pExpType: ['গাইডেড এক্সপেরিমেন্ট', 'Guided experiment'], pRobotType: ['রোবোটিক্স টাস্ক', 'Robotics task'],
    pMode: ['মোড', 'Mode'], pPractice: ['অনুশীলন (গাইড ও হিন্ট সহ)', 'Practice (with guide and hints)'], pExam: ['পরীক্ষা (গাইড ও হিন্ট বন্ধ)', 'Exam (no guide or hints)'],
    pDue: ['জমার শেষ সময়', 'Due'], pInstructions: ['নির্দেশনা', 'Instructions'], pGive: ['অ্যাসাইন করুন', 'Assign'],
    pOpen: ['খুলুন', 'Open'], pGrades: ['গ্রেড শিট', 'Grade sheet'], pClose: ['জমা বন্ধ', 'Close'], pReopen: ['আবার খুলুন', 'Reopen'], pDelete: ['মুছুন', 'Delete'],
    pSubmitted: ['জমা পড়েছে', 'submitted'], pNotStarted: ['শুরু হয়নি', 'Not started'], pSaved: ['সেভ করা', 'Saved'], pDone: ['জমা দেওয়া', 'Submitted'], pGraded: ['গ্রেড', 'Graded'],
    pClosed: ['বন্ধ', 'Closed'], pExamBadge: ['পরীক্ষা', 'Exam'], pPracticeBadge: ['অনুশীলন', 'Practice'],
    pSave: ['সেভ', 'Save'], pSubmitFinal: ['জমা দিন', 'Submit'], pSubmitConfirm: ['জমা দেওয়ার পর পরীক্ষায় আর বদলানো যাবে না। জমা দেবেন?', 'In exam mode you cannot change it after submitting. Submit now?'],
    pSavedOk: ['সেভ হয়েছে', 'Saved'], pSubmittedOk: ['জমা হয়েছে', 'Submitted'], pBack: ['← ক্লাসে ফিরুন', '← Back to class'],
    pExamOn: ['পরীক্ষা মোড: গাইড, হিন্ট ও উত্তর যাচাই বন্ধ। ট্যাব বদলালে শিক্ষক দেখতে পাবেন।', 'Exam mode: guide, hints and answer checks are off. Switching tabs is visible to your teacher.'],
    pAuto: ['স্বয়ংক্রিয় স্কোর', 'Auto score'], pTeacherScore: ['শিক্ষকের স্কোর', 'Teacher score'], pFeedback: ['মন্তব্য', 'Feedback'], pTabs: ['ট্যাব বদল', 'Tab switches'],
    pEvents: ['কার্যকলাপ', 'Actions'], pStatus: ['অবস্থা', 'Status'], pSaveGrades: ['গ্রেড সেভ করুন', 'Save grades'], pLive: ['লাইভ (১০ সেকেন্ড পরপর)', 'Live (every 10 s)'],
    pRefresh: ['রিফ্রেশ', 'Refresh'], pViewCode: ['কোড দেখুন', 'View code'], pRemove: ['বাদ দিন', 'Remove'], pNewCode: ['নতুন কোড', 'New code'],
    pMyWork: ['আমার সেভ করা কাজ', 'My saved work'], pNoWork: ['এখনো কিছু সেভ করা নেই। ল্যাবের "সেভ" বোতাম দিয়ে রাখুন।', 'Nothing saved yet. Use Save in a lab.'],
    pSaveAs: ['কী নামে সেভ করবেন?', 'Save as'], pJoinedAs: ['আপনি যোগ দিচ্ছেন', 'You are joining'], pBy: ['শিক্ষক', 'Teacher'],
    pLoginToJoin: ['যোগ দিতে প্রথমে লগইন বা নতুন অ্যাকাউন্ট করুন।', 'Sign in or create an account to join.'],
    pRobotSubmitNote: ['আপনার কোড, ল্যাপ টাইম ও সিরিয়াল আউটপুট জমা হবে।', 'Your code, lap times and serial output will be submitted.'],
    pHintUnits: ['মানটা প্রায় ১০০০ গুণ আলাদা। এককটা দেখুন (যেমন mA বনাম A, ms বনাম s)।', 'The value is about 1000× off. Check the unit (mA vs A, ms vs s).'],
    pHintDouble: ['মানটা প্রায় দ্বিগুণ বা অর্ধেক। Vpp (পিক-টু-পিক) আর পিক গুলিয়ে ফেলেননি তো?', 'The value is about double or half. Did you mix up peak-to-peak and peak?'],
    pHintHigh: ['আপনার মান বেশি এসেছে। সঠিক চ্যানেল ও সঠিক রিডআউট (Max/Avg) দেখছেন কি?', 'Your value is high. Are you reading the right channel and readout (Max/Avg)?'],
    pHintLow: ['আপনার মান কম এসেছে। সার্কিট স্থির হওয়া পর্যন্ত চালিয়ে তারপর মাপুন।', 'Your value is low. Let the circuit settle, then measure.'],
    e_bad_login: ['ইমেইল বা পাসওয়ার্ড ভুল', 'Wrong email or password'], e_email_taken: ['এই ইমেইলে আগেই অ্যাকাউন্ট আছে', 'An account with this email already exists'],
    e_short_password: ['পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে', 'Password must be at least 8 characters'], e_consent_required: ['চালিয়ে যেতে সম্মতি দিন', 'Please agree to continue'],
    e_bad_code: ['ক্লাস কোড পাওয়া যায়নি', 'Class code not found'], e_too_many: ['অনেকবার ভুল হয়েছে, ১৫ মিনিট পর চেষ্টা করুন', 'Too many attempts, try again in 15 minutes'],
    e_closed: ['জমার সময় শেষ', 'Submissions are closed'], e_already_submitted: ['আগেই জমা দেওয়া হয়েছে', 'Already submitted'], e_google_failed: ['Google লগইন যাচাই হয়নি', 'Google sign-in could not be verified'],
    e_bad_email: ['ইমেইল ঠিক নেই', 'Invalid email'], e_bad_token: ['লিংকটার মেয়াদ শেষ বা আগে ব্যবহার হয়েছে। আবার রিসেট চান।', 'This link has expired or was already used. Ask for a new one.'],
    e_duration_required: ['লাইভ অ্যাসাইনমেন্টে সময়সীমা (মিনিট) দিতে হবে', 'A live assignment needs a time limit in minutes'], e_not_open_yet: ['এই অ্যাসাইনমেন্ট এখনো খোলেনি', 'This assignment has not opened yet'],
    e_not_started: ['আগে পরীক্ষা শুরু করুন', 'Start the exam first'], e_ended: ['পরীক্ষা শেষ হয়ে গেছে', 'The exam has ended'],
    pForgot: ['পাসওয়ার্ড ভুলে গেছেন?', 'Forgot your password?'], pForgotTitle: ['পাসওয়ার্ড রিসেট', 'Reset your password'],
    pForgotNote: ['আপনার অ্যাকাউন্টের ইমেইল দিন। রিসেট লিংক পাঠানো হবে (৬০ মিনিট কাজ করবে)।', 'Enter your account email and we will send a reset link (valid for 60 minutes).'],
    pSendLink: ['লিংক পাঠান', 'Send link'], pLinkSent: ['এই ইমেইলে অ্যাকাউন্ট থাকলে কয়েক মিনিটের মধ্যে রিসেট লিংক পৌঁছাবে। স্প্যাম ফোল্ডারও দেখুন।', 'If an account uses this email, a reset link will arrive within a few minutes. Check the spam folder too.'],
    pNewPass: ['নতুন পাসওয়ার্ড', 'New password'], pSetPass: ['পাসওয়ার্ড সেট করুন', 'Set password'],
    pDelivery: ['কীভাবে নেবেন', 'How it runs'], pDeadline: ['নির্দিষ্ট তারিখ পর্যন্ত খোলা', 'Open until a date'], pLiveD: ['লাইভ, সময় বাঁধা', 'Live, timed'],
    pOpens: ['খুলবে', 'Opens'], pDuration: ['সময়সীমা (মিনিট, শুরু করার পর থেকে)', 'Time limit (minutes from start)'], pLeave: ['স্ক্রিন ছাড়লে', 'If a student leaves the screen'],
    pLeaveTrack: ['শুধু রেকর্ড রাখুন', 'Record it only'], pLeaveEnd: ['এতবারের বেশি হলে পরীক্ষা শেষ', 'End the exam after this many'], pCamera: ['ক্যামেরা দিয়ে নজরদারি (রিমোট পরীক্ষা)', 'Camera proctoring (remote exams)'],
    pFull: ['ফুলস্ক্রিনে চালাতে হবে', 'Require full screen'], pDays: ['দিন', 'days'], pTimed: ['মিনিট', 'min'], pCamBadge: ['ক্যামেরা', 'Camera'], pLiveBadge: ['লাইভ', 'Live'], pFeedbackAdmin: ['মতামত', 'Feedback'], e_csrf: ['সেশন শেষ হয়েছে, পেজ রিলোড করুন', 'Session expired, reload the page'], e_generic: ['কিছু একটা ভুল হয়েছে', 'Something went wrong']
  });
  const t = k => I18N.t(k), P = o => I18N.pick(o), $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const errText = e => (e && e.error && I18N.t('e_' + e.error) !== 'e_' + e.error) ? I18N.t('e_' + e.error) : t('e_generic');
  const fmtDate = s => { if (!s) return ''; const d = new Date(String(s).replace(' ', 'T')); return isNaN(d) ? s : d.toLocaleString(I18N.lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  const box = () => $('portal');

  const PT = window.PORTAL = { cur: null };

  // ---------- header user area ----------
  PT.renderUser = function () {
    const u = API.user, el = $('userbox'); if (!el) return;
    if (!API.online) { el.innerHTML = ''; return; }
    el.innerHTML = u ? `<span class="uname">${u.avatar ? `<img src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer">` : ''}${esc(u.name)} · ${t(u.role === 'teacher' ? 'pTeacher' : u.role === 'admin' ? 'pTeacher' : 'pStudent')}</span>${u.role === 'admin' ? `<a class="lang" href="#admin-feedback">${t('pFeedbackAdmin')}</a>` : ''}<button class="lang" id="logoutbtn">${t('pLogout')}</button>`
      : `<button class="lang" id="loginbtn">${t('pLogin')}</button>`;
    const lo = $('logoutbtn'); if (lo) lo.onclick = async () => { LOG.ev('logout'); LOG.flush(); await API.post('logout').catch(() => {}); API.user = null; await API.init(); PT.renderUser(); go('login'); };
    const li = $('loginbtn'); if (li) li.onclick = () => go('login');
    document.querySelectorAll('.needs-login').forEach(b => b.hidden = !u);
  };
  function go(h) { if (location.hash.slice(1) === h) PT.route(h); else location.hash = h; }
  PT.go = go;

  // ---------- routing (called by app.js) ----------
  PT.route = function (h) {
    if (!API.online) return false;
    let m;
    if (h === 'login' || h === 'register') { showView('portal', true); return renderAuth(h), true; }
    if (h === 'classroom' || h === 'home') { showView('portal', true); if (!API.user) return renderAuth('login'), true; if (API.needsRole) return renderRole(), true; return renderHome(), true; }
    if (h === 'forgot') { showView('portal', true); return renderForgot(), true; }
    if ((m = h.match(/^reset-([a-f0-9]{64})$/))) { showView('portal', true); return renderReset(m[1]), true; }
    if ((m = h.match(/^monitor-(\d+)$/))) { showView('portal', true); if (!API.user) return renderAuth('login'), true; return EXAM.renderMonitor(+m[1]), true; }
    if (h === 'admin-feedback') { showView('portal', true); if (!API.user) return renderAuth('login'), true; return FEEDBACK.renderAdmin(''), true; }
    if ((m = h.match(/^join-([a-z0-9]{5,10})$/))) { showView('portal', true); return renderJoin(m[1]), true; }
    if ((m = h.match(/^class-(\d+)$/))) { showView('portal', true); if (!API.user) return renderAuth('login'), true; return renderClass(+m[1]), true; }
    if ((m = h.match(/^grades-(\d+)$/))) { showView('portal', true); if (!API.user) return renderAuth('login'), true; return renderGrades(+m[1]), true; }
    if ((m = h.match(/^asg-(\d+)$/))) { if (!API.user) { showView('portal', true); return renderAuth('login'), true; } openAssignment(+m[1]); return true; }
    return false;
  };

  // ---------- sign in / register ----------
  function renderAuth(which) {
    PT.afterLogin = PT.afterLogin || (location.hash.match(/^#(join-|class-|asg-)/) ? location.hash.slice(1) : null);
    box().innerHTML = `<section class="auth card">
      <div class="seg"><button id="t-login" aria-pressed="${which === 'login'}">${t('pLogin')}</button><button id="t-reg" aria-pressed="${which === 'register'}">${t('pRegister')}</button></div>
      ${API.googleId ? `<div id="gbtn" class="gbtn"></div><p class="or"><span>${t('pOr')}</span></p>` : ''}
      <form id="authform" class="fields">
        ${which === 'register' ? `<label>${t('pName')}<input id="a_name" required autocomplete="name"></label>` : ''}
        <label>${t('pEmail')}<input id="a_email" type="email" required autocomplete="email"></label>
        <label>${t('pPassword')}<input id="a_pass" type="password" required minlength="${which === 'register' ? 8 : 1}" autocomplete="${which === 'register' ? 'new-password' : 'current-password'}" placeholder="${which === 'register' ? t('pPassHint') : ''}"></label>
        ${which === 'register' ? roleFields() : ''}
        <p id="autherr" class="err" hidden></p>
        <button class="btn primary" type="submit">${which === 'register' ? t('pRegister') : t('pLogin')}</button>
        ${which === 'login' ? `<a href="#forgot" class="small">${t('pForgot')}</a>` : ''}
      </form>
      <p class="muted small">${t('pGuestNote')} <a href="privacy.html" target="_blank" rel="noopener">${t('pPrivacy')}</a></p>
    </section>`;
    $('t-login').onclick = () => go('login'); $('t-reg').onclick = () => go('register');
    wireRole();
    $('authform').onsubmit = async ev => {
      ev.preventDefault(); const er = $('autherr'); er.hidden = true;
      try {
        let r;
        if (which === 'register') r = await API.post('register', { name: $('a_name').value, email: $('a_email').value, password: $('a_pass').value, role: roleVal(), institution: $('a_inst').value, student_no: $('a_sno') ? $('a_sno').value : '', consent: $('a_consent').checked, lang: I18N.lang });
        else r = await API.post('login', { email: $('a_email').value, password: $('a_pass').value });
        signedIn(r);
      } catch (e) { er.textContent = errText(e); er.hidden = false; }
    };
    if (API.googleId) loadGoogle(() => {
      google.accounts.id.initialize({ client_id: API.googleId, callback: async resp => {
        try { const r = await API.post('google', { credential: resp.credential, lang: I18N.lang }); signedIn(r); }
        catch (e) { const er = $('autherr'); er.textContent = errText(e); er.hidden = false; }
      } });
      google.accounts.id.renderButton($('gbtn'), { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', width: 300, locale: I18N.lang === 'bn' ? 'bn' : 'en' });
    });
  }
  function renderForgot() {
    box().innerHTML = `<section class="auth card"><h2>${t('pForgotTitle')}</h2><p class="muted">${t('pForgotNote')}</p>
      <form id="fgform" class="fields"><label>${t('pEmail')}<input id="fg_email" type="email" required autocomplete="email"></label><p id="fgmsg" class="small" hidden></p>
      <button class="btn primary" type="submit">${t('pSendLink')}</button><a href="#login" class="small">← ${t('pLogin')}</a></form></section>`;
    $('fgform').onsubmit = async ev => {
      ev.preventDefault(); const msg = $('fgmsg'); msg.hidden = false; msg.className = 'small';
      try { await API.post('forgot_password', { email: $('fg_email').value, lang: I18N.lang }); msg.textContent = t('pLinkSent'); ev.target.querySelector('button').disabled = true; }
      catch (e) { msg.className = 'err'; msg.textContent = errText(e); }
    };
  }
  function renderReset(token) {
    box().innerHTML = `<section class="auth card"><h2>${t('pForgotTitle')}</h2>
      <form id="rsform" class="fields"><label>${t('pNewPass')}<input id="rs_pass" type="password" required minlength="8" autocomplete="new-password" placeholder="${t('pPassHint')}"></label>
      <p id="rserr" class="err" hidden></p><button class="btn primary" type="submit">${t('pSetPass')}</button></form></section>`;
    $('rsform').onsubmit = async ev => {
      ev.preventDefault();
      try { const r = await API.post('reset_password', { token, password: $('rs_pass').value }); history.replaceState(null, '', '#classroom'); signedIn(r); }
      catch (e) { $('rserr').hidden = false; $('rserr').textContent = errText(e); }
    };
  }
  function roleFields() {
    return `<fieldset class="role"><legend>${t('pIam')}</legend>
      <label class="pill"><input type="radio" name="a_role" value="student" checked> ${t('pStudent')}</label>
      <label class="pill"><input type="radio" name="a_role" value="teacher"> ${t('pTeacher')}</label></fieldset>
      <label>${t('pInst')}<input id="a_inst" autocomplete="organization"></label>
      <label id="snowrap">${t('pSno')}<input id="a_sno"></label>
      <label class="check"><input type="checkbox" id="a_consent" required> <span>${t('pConsent')} <a href="privacy.html" target="_blank" rel="noopener">${t('pPrivacy')}</a></span></label>`;
  }
  const roleVal = () => (document.querySelector('input[name=a_role]:checked') || {}).value;
  function wireRole() { document.querySelectorAll('input[name=a_role]').forEach(r => r.onchange = () => { $('snowrap').hidden = roleVal() !== 'student'; }); }
  function loadGoogle(cb) {
    if (window.google && google.accounts) return cb();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = cb; document.head.appendChild(s);
  }
  function signedIn(r) {
    API.user = r.user; API.needsRole = !!r.needs_role; PT.renderUser(); LOG.ev('login');
    if (API.needsRole) return renderRole();
    const next = PT.afterLogin; PT.afterLogin = null; go(next || 'classroom');
  }
  function renderRole() {
    box().innerHTML = `<section class="auth card"><h2>${t('pChooseRole')}</h2><p class="muted">${t('pChooseRoleNote')}</p>
      <form id="roleform" class="fields">${roleFields()}<p id="autherr" class="err" hidden></p><button class="btn primary" type="submit">${t('pContinue')}</button></form></section>`;
    wireRole();
    $('roleform').onsubmit = async ev => {
      ev.preventDefault();
      try { const r = await API.post('set_role', { role: roleVal(), institution: $('a_inst').value, student_no: $('a_sno').value, consent: $('a_consent').checked }); API.user = r.user; API.needsRole = false; PT.renderUser(); const n = PT.afterLogin; PT.afterLogin = null; go(n || 'classroom'); }
      catch (e) { $('autherr').textContent = errText(e); $('autherr').hidden = false; }
    };
  }

  // ---------- home ----------
  async function renderHome() {
    const u = API.user; const isT = u.role !== 'student';
    box().innerHTML = `<div class="loading">…</div>`;
    let d, pr;
    try { [d, pr] = await Promise.all([API.get('classes'), API.get('projects')]); } catch (e) { box().innerHTML = `<p class="err">${errText(e)}</p>`; return; }
    const cards = (list, teacher) => list.length ? `<div class="cgrid">${list.map(c => `<a class="ccard ${+c.archived ? 'arch' : ''}" href="#class-${c.id}"><b>${esc(c.name)}</b><span>${esc([c.section, c.subject].filter(Boolean).join(' · '))}</span>
      <span class="muted">${teacher ? `${c.students} ${t('pStudents')} · ${c.assignments} ${t('pAssignments')} · <code>${esc(c.join_code)}</code>` : `${t('pBy')}: ${esc(c.teacher)}${+c.open_assignments ? ` · <b class="acc">${c.open_assignments} ${t('pAssignments')}</b>` : ''}`}</span></a>`).join('')}</div>` : `<p class="muted">${t('pNoClasses')}</p>`;
    box().innerHTML = `<div class="home">
      <section>
        ${isT ? `<div class="sechead"><h2>${t('pTeaching')}</h2></div>${cards(d.teaching, true)}
        <form id="newclass" class="card fields inline"><h3>${t('pNewClass')}</h3>
          <label>${t('pClassName')}<input id="c_name" required placeholder="EEE 2104 Electronics Lab"></label>
          <label>${t('pSection')}<input id="c_sec" placeholder="A"></label><label>${t('pSubject')}<input id="c_sub"></label>
          <button class="btn primary" type="submit">${t('pCreate')}</button></form>` : ''}
        <div class="sechead"><h2>${t('pMyClasses')}</h2></div>${cards(d.learning, false)}
        <form id="joinform" class="card fields inline"><h3>${t('pJoin')}</h3><label>${t('pJoinCode')}<input id="j_code" required maxlength="10" autocapitalize="off" placeholder="abc23xy"></label><p id="joinerr" class="err" hidden></p><button class="btn primary" type="submit">${t('pJoinBtn')}</button></form>
      </section>
      <aside><h2>${t('pMyWork')}</h2>${pr.projects.length ? `<ul class="plist">${pr.projects.map(p => `<li><button class="link" data-proj="${p.id}" data-kind="${p.kind}"><span class="tag">${p.kind === 'robot' ? t('tabRobot') : t('tabElec')}</span> ${esc(p.title)}</button><span class="muted">${fmtDate(p.updated_at)}</span><button class="btn sm ghost" data-pdel="${p.id}" aria-label="${t('pDelete')}">✕</button></li>`).join('')}</ul>` : `<p class="muted">${t('pNoWork')}</p>`}</aside>
    </div>`;
    const nc = $('newclass'); if (nc) nc.onsubmit = async ev => { ev.preventDefault(); const r = await API.post('class_create', { name: $('c_name').value, section: $('c_sec').value, subject: $('c_sub').value }); LOG.ev('class_create', { id: r.id }); go('class-' + r.id); };
    $('joinform').onsubmit = async ev => { ev.preventDefault(); try { const r = await API.post('class_join', { code: $('j_code').value.trim().toLowerCase() }); LOG.ev('class_join', { id: r.id }); go('class-' + r.id); } catch (e) { $('joinerr').textContent = errText(e); $('joinerr').hidden = false; } };
    box().querySelectorAll('[data-proj]').forEach(b => b.onclick = () => openProject(+b.dataset.proj));
    box().querySelectorAll('[data-pdel]').forEach(b => b.onclick = async () => { await API.post('project_delete', { id: +b.dataset.pdel }); renderHome(); });
  }

  // ---------- join link ----------
  async function renderJoin(code) {
    let c;
    try { c = (await API.get('class_preview', { code })).class; } catch (e) { box().innerHTML = `<section class="auth card"><p class="err">${errText(e)}</p></section>`; return; }
    if (!API.user) { PT.afterLogin = 'join-' + code; box().innerHTML = `<section class="auth card"><p class="muted">${t('pJoinedAs')}</p><h2>${esc(c.name)}</h2><p>${esc([c.section, c.subject, c.institution].filter(Boolean).join(' · '))}<br>${t('pBy')}: ${esc(c.teacher)}</p><p>${t('pLoginToJoin')}</p><div class="row"><button class="btn primary" id="jl">${t('pLogin')}</button><button class="btn" id="jr">${t('pRegister')}</button></div></section>`; $('jl').onclick = () => renderAuth('login'); $('jr').onclick = () => renderAuth('register'); return; }
    if (API.needsRole) { PT.afterLogin = 'join-' + code; return renderRole(); }
    const r = await API.post('class_join', { code }); LOG.ev('class_join', { id: r.id, via: 'link' }); go('class-' + r.id);
  }

  // ---------- one class ----------
  async function renderClass(id) {
    let d; try { d = await API.get('class', { id }); } catch (e) { box().innerHTML = `<p class="err">${errText(e)}</p>`; return; }
    LOG.ctx = { classId: id };
    const c = d.class, isT = d.is_teacher;
    const link = location.href.split('#')[0] + '#join-' + c.join_code;
    const status = a => { const m = a.mine; if (!m) return `<span class="tag">${t('pNotStarted')}</span>`; if (m.score != null) return `<span class="tag ok">${t('pGraded')} ${m.score}%</span>`; if (m.status !== 'started') return `<span class="tag ok">${t('pDone')}</span>`; return `<span class="tag">${t('pSaved')}</span>`; };
    const expName = a => a.kind === 'robot' ? t('pRobotType') : P((EXP.list.find(e => e.id === a.experiment_id) || {}).title);
    box().innerHTML = `<div class="classpage">
      <header class="chead"><a href="#classroom" class="muted">← ${t('pClassroom')}</a><h1>${esc(c.name)}</h1><p>${esc([c.section, c.subject, c.institution].filter(Boolean).join(' · '))}</p>
      ${isT ? `<div class="joinbox"><div><span class="muted">${t('pJoinCode')}</span><b class="code">${esc(c.join_code)}</b></div><input class="code" readonly value="${esc(link)}" aria-label="${t('pJoinLink')}"><button class="btn" id="cplink">${t('copy')}</button><button class="btn ghost" id="regen">${t('pNewCode')}</button></div>` : ''}</header>
      <div class="ccols">
        <section><h2>${t('pAssignments')}</h2>
          ${d.assignments.length ? `<ul class="alist">${d.assignments.map(a => `<li class="${+a.closed ? 'closed' : ''}">
            <div><b>${esc(a.title)}</b> <span class="tag ${a.mode === 'exam' ? 'exam' : ''}">${a.mode === 'exam' ? t('pExamBadge') : t('pPracticeBadge')}</span>${a.delivery === 'live' ? ` <span class="tag live">${t('pLiveBadge')}</span>` : ''}${a.duration_min ? ` <span class="tag">${a.duration_min} ${t('pTimed')}</span>` : ''}${a.camera === 'required' ? ` <span class="tag">${t('pCamBadge')}</span>` : ''}${+a.closed ? ` <span class="tag">${t('pClosed')}</span>` : ''}
            <span class="muted">${esc(expName(a))}${a.due_at ? ' · ' + t('pDue') + ' ' + fmtDate(a.due_at) : ''}</span>${a.instructions ? `<p class="small">${esc(a.instructions)}</p>` : ''}</div>
            <div class="row wrap">${isT ? `<a class="btn sm primary" href="#grades-${a.id}">${t('pGrades')} (${a.submitted})</a>${EXAM.needsSession(a) ? `<a class="btn sm" href="#monitor-${a.id}">${t('mOpenMonitor')}</a>` : ''}<a class="btn sm" href="#asg-${a.id}">${t('pOpen')}</a>
              <button class="btn sm" data-close="${a.id}" data-v="${+a.closed ? 0 : 1}">${+a.closed ? t('pReopen') : t('pClose')}</button><button class="btn sm ghost" data-del="${a.id}">${t('pDelete')}</button>`
              : `${status(a)}<a class="btn sm primary" href="#asg-${a.id}">${t('pOpen')}</a>`}</div></li>`).join('')}</ul>` : `<p class="muted">—</p>`}
          ${isT ? `<form id="newasg" class="card fields"><h3>${t('pNewAsg')}</h3>
            <label>${t('pTitle')}<input id="as_title" required placeholder="Lab 3: Half-wave rectifier"></label>
            <label>${t('pType')}<select id="as_exp">${EXP.list.map(e => `<option value="${e.id}">${P(e.title)}</option>`).join('')}<option value="robot">${t('pRobotType')}</option></select></label>
            <fieldset class="role"><legend>${t('pDelivery')}</legend>
              <label class="pill"><input type="radio" name="as_del" value="deadline" checked> ${t('pDeadline')}</label>
              <label class="pill"><input type="radio" name="as_del" value="live"> ${t('pLiveD')}</label></fieldset>
            <label>${t('pMode')}<select id="as_mode"><option value="practice">${t('pPractice')}</option><option value="exam">${t('pExam')}</option></select></label>
            <div class="two"><label>${t('pOpens')}<input id="as_open" type="datetime-local"></label>
              <label>${t('pDue')}<input id="as_due" type="datetime-local"><span class="row quick">${[3, 7, 10, 15].map(n => `<button type="button" class="btn sm ghost" data-days="${n}">+${n} ${t('pDays')}</button>`).join('')}</span></label></div>
            <label>${t('pDuration')}<input id="as_dur" type="number" min="1" max="600" inputmode="numeric" placeholder="45"></label>
            <div class="two"><label>${t('pLeave')}<select id="as_leave"><option value="track">${t('pLeaveTrack')}</option><option value="end">${t('pLeaveEnd')}</option></select></label>
              <label>&nbsp;<input id="as_maxl" type="number" min="0" max="20" value="2" inputmode="numeric" aria-label="max leaves"></label></div>
            <label class="check"><input type="checkbox" id="as_cam"> <span>${t('pCamera')}</span></label>
            <label class="check"><input type="checkbox" id="as_full"> <span>${t('pFull')}</span></label>
            <label>${t('pInstructions')}<textarea id="as_ins" rows="3"></textarea></label>
            <button class="btn primary" type="submit">${t('pGive')}</button></form>` : ''}
        </section>
        ${isT ? `<aside><h2>${t('pStudents')} (${d.members.filter(m => m.role === 'student').length})</h2><ul class="mlist">${d.members.map(m => `<li><span><b>${esc(m.name)}</b><span class="muted">${esc(m.student_no || m.email)}</span></span><button class="btn sm ghost" data-rm="${m.id}">${t('pRemove')}</button></li>`).join('')}</ul></aside>` : ''}
      </div></div>`;
    if (isT) {
      $('cplink').onclick = ev => EXP.copyText(link, ev.target);
      $('regen').onclick = async () => { await API.post('class_update', { id, regen_code: 1 }); renderClass(id); };
      $('newasg').onsubmit = async ev => {
        ev.preventDefault(); const v = $('as_exp').value;
        const del = (document.querySelector('input[name=as_del]:checked') || {}).value;
        try {
          await API.post('assignment_create', { class_id: id, title: $('as_title').value, kind: v === 'robot' ? 'robot' : 'experiment', experiment_id: v === 'robot' ? null : v, mode: $('as_mode').value,
            delivery: del, opens_at: $('as_open').value, due_at: $('as_due').value, duration_min: +$('as_dur').value || 0, leave_policy: $('as_leave').value, max_leaves: +$('as_maxl').value,
            camera: $('as_cam').checked ? 'required' : 'off', fullscreen: $('as_full').checked ? 1 : 0, instructions: $('as_ins').value });
        } catch (e) { toast(errText(e), true); return; }
        LOG.ev('assignment_create', { exp: v, mode: $('as_mode').value }); renderClass(id);
      };
      box().querySelectorAll('[data-days]').forEach(b => b.onclick = () => { const d = new Date(Date.now() + b.dataset.days * 864e5); d.setHours(23, 59, 0, 0); const p = n => String(n).padStart(2, '0'); $('as_due').value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T23:59`; });
      document.querySelectorAll('input[name=as_del]').forEach(r => r.onchange = () => { const live = r.value === 'live' && r.checked; if (live) { $('as_mode').value = 'exam'; if (!$('as_dur').value) $('as_dur').value = 45; } });
      box().querySelectorAll('[data-close]').forEach(b => b.onclick = async () => { await API.post('assignment_update', { id: +b.dataset.close, closed: +b.dataset.v }); renderClass(id); });
      box().querySelectorAll('[data-del]').forEach(b => b.onclick = () => confirmBox(t('pDelete') + '?', async () => { await API.post('assignment_update', { id: +b.dataset.del, delete: 1 }); renderClass(id); }));
      box().querySelectorAll('[data-rm]').forEach(b => b.onclick = () => confirmBox(t('pRemove') + '?', async () => { await API.post('member_remove', { class_id: id, user_id: +b.dataset.rm }); renderClass(id); }));
    }
  }

  function confirmBox(msg, yes) {
    EXP.modal(`<p>${esc(msg)}</p><div class="row"><button class="btn primary" id="cyes">${t('pContinue')}</button><button class="btn" id="cno">${t('close')}</button></div>`);
    $('cyes').onclick = () => { $('modal').hidden = true; yes(); }; $('cno').onclick = () => { $('modal').hidden = true; };
  }
  PT.confirm = confirmBox;

  // ---------- doing an assignment ----------
  let autosave = null, tabSwitches = 0;
  async function openAssignment(id) {
    let d; try { d = await API.get('assignment', { id }); } catch (e) { showView('portal', true); box().innerHTML = `<p class="err">${errText(e)}</p>`; return; }
    const a = d.assignment; LOG.ctx = { classId: +a.class_id, asgId: +a.id };
    tabSwitches = 0;
    const exam = a.mode === 'exam' && !d.is_teacher;
    PT.cur = { a, d, exam };
    document.body.classList.toggle('exam', exam);
    LOG.ev('assignment_open', { kind: a.kind, exp: a.experiment_id, mode: a.mode });
    const mine = d.mine || {};
    if (a.kind === 'robot') {
      showView('robot', true);
      if (mine.circuit_json) { try { const s = JSON.parse(mine.circuit_json); if (s && s.code) { $('code').value = s.code; ROBOT.code = s.code; $('code').dispatchEvent(new Event('input')); } } catch (e) {} }
      renderRobotBar();
    } else {
      showView('elec', true);
      const server = { asgId: +a.id, mode: a.mode, exam, open: d.open, teacherView: d.is_teacher, title: a.title, instructions: a.instructions, classId: +a.class_id, status: mine.status, score: mine.score, feedback: mine.feedback };
      EXP.open(a.experiment_id, { code: a.seed, id: d.seed_key, name: API.user.name, server });
      try { const v = JSON.parse(mine.values_json || '{}'); if (v && typeof v === 'object') Object.assign(EXP.cur.values, v); } catch (e) {}
      EXP.cur.attempts = +mine.attempts || 0;
      if (mine.circuit_json) { try { const c = JSON.parse(mine.circuit_json); if (c && c.comps) App.loadCircuit(c); } catch (e) {} }
      EXP.renderPanel();
    }
    clearInterval(autosave);
    const working = !d.is_teacher && d.open && mine.status !== 'submitted' && mine.status !== 'graded';
    if (working) autosave = setInterval(() => PT.save(false, true), 30000);
    if (working && EXAM.needsSession(a)) { EXAM.gate(a, mine); $('modal').dataset.locked = '1'; }
  }
  PT.leaveAssignment = function () { if (EXAM.active) { LOG.ev('exam_navigate_away'); EXAM.stop(); } clearInterval(autosave); autosave = null; PT.cur = null; LOG.ctx = {}; document.body.classList.remove('exam'); };
  LOG.onHidden = () => { if (PT.cur && PT.cur.exam) { tabSwitches++; LOG.ev('exam_tab_switch', { n: tabSwitches }); } };

  PT.save = async function (final, quiet, reason) {
    const c = PT.cur; if (!c) return;
    const a = c.a; let body;
    if (a.kind === 'robot') {
      const vm = ROBOT.vm || {};
      body = { assignment_id: +a.id, values: { laps: (vm.laps || []).map(x => +(x / 1000).toFixed(2)), crashed: !!vm.crashed, serial: (ROBOT.serial || []).join('').slice(-2000) }, circuit: { code: ROBOT.code, arena: ROBOT.arena }, attempts: ROBOT.runs || 0, tab_switches: tabSwitches, final };
    } else {
      const x = EXP.cur; const g = EXP.grade(x.e, x.p, x.values);
      body = { assignment_id: +a.id, values: x.values, circuit: App.circ, attempts: x.attempts, client_score: g._score, tab_switches: tabSwitches, final };
    }
    if (reason) body.reason = reason;
    try {
      await API.post('submit', body); tabSwitches = 0;
      LOG.ev(final ? 'submit' : 'autosave', final ? { values: body.values, attempts: body.attempts } : undefined);
      if (final) { clearInterval(autosave); if (c.d.mine) c.d.mine.status = 'submitted'; else c.d.mine = { status: 'submitted' }; if (EXP.cur && EXP.cur.a && EXP.cur.a.server) EXP.cur.a.server.status = 'submitted'; }
      if (!quiet) toast(final ? t('pSubmittedOk') : t('pSavedOk'));
      if (a.kind !== 'robot') EXP.renderPanel(); else renderRobotBar();
    } catch (e) { if (!quiet) toast(errText(e), true); }
  };
  PT.submitFinal = function () {
    const done = () => { if (EXAM.active) EXAM.stop(); };
    if (PT.cur && PT.cur.a.mode === 'exam') confirmBox(t('pSubmitConfirm'), () => PT.save(true).then(done)); else PT.save(true).then(done);
  };

  function renderRobotBar() {
    const bar = $('rasg'), c = PT.cur; if (!bar) return;
    if (!c || c.a.kind !== 'robot') { bar.hidden = true; return; }
    const st = (c.d.mine || {}).status, done = st === 'submitted' || st === 'graded';
    bar.hidden = false;
    bar.innerHTML = `<div><a href="#class-${c.a.class_id}" class="muted">${t('pBack')}</a> <b>${esc(c.a.title)}</b> ${c.exam ? `<span class="tag exam">${t('pExamBadge')}</span>` : ''}${c.a.instructions ? `<p class="small">${esc(c.a.instructions)}</p>` : ''}<p class="small muted">${t('pRobotSubmitNote')}</p></div>
      ${c.d.is_teacher ? '' : `<div class="row">${done ? `<span class="tag ok">${t('pDone')}${(c.d.mine || {}).score != null ? ' ' + c.d.mine.score + '%' : ''}</span>` : ''}${c.d.open && !(done && c.exam) ? `<button class="btn sm" id="rsave">${t('pSave')}</button><button class="btn sm primary" id="rsubmit">${t('pSubmitFinal')}</button>` : ''}</div>`}`;
    const s = $('rsave'); if (s) s.onclick = () => PT.save(false); const f = $('rsubmit'); if (f) f.onclick = () => PT.submitFinal();
  }
  PT.renderRobotBar = renderRobotBar;

  function toast(msg, bad) { const el = $('toast'); el.textContent = msg; el.className = bad ? 'bad' : ''; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2500); }
  PT.toast = toast;

  // ---------- grade sheet ----------
  let liveTimer = null;
  async function renderGrades(id, keep) {
    let d; try { d = await API.get('submissions', { assignment_id: id }); } catch (e) { box().innerHTML = `<p class="err">${errText(e)}</p>`; return; }
    const a = d.assignment, e = EXP.list.find(x => x.id === a.experiment_id);
    LOG.ctx = { classId: +a.class_id, asgId: +a.id };
    const rows = d.rows.map(r => {
      let vals = {}; try { vals = JSON.parse(r.values_json || '{}') || {}; } catch (er) {}
      let g = null;
      if (e && r.values_json) { const p = EXP.paramsFor(e, { code: a.seed, id: 'u' + r.user_id }); g = EXP.grade(e, p, vals); }
      return Object.assign(r, { vals, g });
    });
    const shown = r => r.teacher_score ?? (r.g ? r.g._score : r.verified_score);
    const statusTxt = r => !r.status ? t('pNotStarted') : r.status === 'started' ? t('pSaved') : r.status === 'graded' ? t('pGraded') : t('pDone');
    box().innerHTML = `<div class="classpage"><header class="chead"><a href="#class-${a.class_id}" class="muted">${t('pBack')}</a><h1>${esc(a.title)}</h1>
      <p>${e ? P(e.title) : t('pRobotType')} · <span class="tag ${a.mode === 'exam' ? 'exam' : ''}">${a.mode === 'exam' ? t('pExamBadge') : t('pPracticeBadge')}</span>${a.due_at ? ' · ' + t('pDue') + ' ' + fmtDate(a.due_at) : ''}</p>
      <div class="row wrap"><button class="btn primary" id="gsave">${t('pSaveGrades')}</button><button class="btn" id="gcsv">${t('tCsv')}</button><button class="btn" id="grefresh">${t('pRefresh')}</button>
      <label class="check"><input type="checkbox" id="glive" ${liveTimer ? 'checked' : ''}> ${t('pLive')}</label>
      <button class="btn ghost" id="gmode">${a.mode === 'exam' ? t('pPractice') : t('pExam')}</button></div></header>
      <div class="scroll"><table class="dt grades stack"><thead><tr><th>${t('studentName')}</th><th>${t('studentId')}</th><th>${t('pStatus')}</th>${e ? e.fields.map(f => `<th>${esc(P(f.label))} (${f.unit})</th>`).join('') : `<th>${t('rLap')}</th>`}<th>${t('pAuto')}</th><th>${t('pTeacherScore')}</th><th>${t('pFeedback')}</th><th>${t('attempts')}</th><th>${t('pTabs')}</th><th>${t('pEvents')}</th></tr></thead><tbody>
      ${rows.map(r => `<tr data-u="${r.user_id}"><td><b>${esc(r.name)}</b></td><td>${esc(r.student_no || r.email)}</td><td>${statusTxt(r)}${r.submitted_at ? `<small class="muted"> ${fmtDate(r.submitted_at)}</small>` : ''}</td>
        ${e ? e.fields.map(f => { const gv = r.g && r.g[f.k]; const v = r.vals[f.k]; return `<td class="${gv ? (gv.ok ? 'ok' : 'no') : ''}">${v != null && v !== '' ? esc(v) + (gv ? (gv.ok ? ' ✓' : ' ✗') : '') : '—'}${gv && !gv.ok ? `<small>${t('expected')} ${(+gv.exp).toPrecision(3)}</small>` : ''}</td>`; }).join('')
          : `<td>${esc((r.vals.laps || []).join(', ') || '—')} ${r.status ? `<button class="btn sm" data-code="${r.user_id}">${t('pViewCode')}</button>` : ''}</td>`}
        <td><b>${r.g ? r.g._score + '%' : (r.verified_score ?? '—')}</b></td>
        <td><input class="ts" inputmode="numeric" value="${r.teacher_score ?? ''}" aria-label="${t('pTeacherScore')}" style="width:64px"></td>
        <td><input class="fb" value="${esc(r.feedback || '')}" aria-label="${t('pFeedback')}"></td>
        <td>${r.attempts ?? '—'}</td><td class="${+r.tab_switches > 0 ? 'no' : ''}">${r.tab_switches ?? 0}</td><td>${r.events}</td></tr>`).join('')}
      </tbody></table></div></div>`;
    $('gsave').onclick = async ev => {
      const grades = rows.map(r => { const tr = box().querySelector(`tr[data-u="${r.user_id}"]`); return { user_id: r.user_id, verified_score: r.g ? r.g._score : null, teacher_score: tr.querySelector('.ts').value, feedback: tr.querySelector('.fb').value }; }).filter(g => rows.find(r => r.user_id === g.user_id).status);
      await API.post('grades_save', { assignment_id: id, grades }); toast(t('pSavedOk')); LOG.ev('grades_save', { n: grades.length });
    };
    $('gcsv').onclick = ev => {
      const head = ['name', 'id', 'status', ...(e ? e.fields.map(f => f.k) : ['laps']), 'auto_score', 'teacher_score', 'attempts', 'tab_switches', 'submitted_at'];
      const lines = rows.map(r => [r.name, r.student_no || r.email, r.status || '', ...(e ? e.fields.map(f => r.vals[f.k] ?? '') : [(r.vals.laps || []).join(' ')]), r.g ? r.g._score : '', r.teacher_score ?? '', r.attempts ?? '', r.tab_switches ?? '', r.submitted_at ?? ''].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(','));
      EXP.copyText(head.join(',') + '\n' + lines.join('\n'), ev.target);
    };
    $('grefresh').onclick = () => renderGrades(id);
    $('glive').onchange = ev => { clearInterval(liveTimer); liveTimer = ev.target.checked ? setInterval(() => { if (location.hash === '#grades-' + id && !document.activeElement.matches('.ts,.fb')) renderGrades(id, true); else if (location.hash !== '#grades-' + id) { clearInterval(liveTimer); liveTimer = null; } }, 10000) : null; };
    $('gmode').onclick = async () => { await API.post('assignment_update', { id, mode: a.mode === 'exam' ? 'practice' : 'exam' }); renderGrades(id); };
    box().querySelectorAll('[data-code]').forEach(b => b.onclick = async () => {
      // the teacher's own view of a robot submission
      const r = rows.find(x => x.user_id === +b.dataset.code);
      EXP.modal(`<h3>${esc(r.name)}</h3><p class="muted">${esc(JSON.stringify(r.vals.laps || []))}</p><pre class="codeview">${esc((r.vals.serial || '').slice(-1500))}</pre><p class="muted small">${t('pViewCode')}: ${t('pOpen')} → ${t('tabRobot')}</p>`);
    });
  }

  // ---------- saved projects ----------
  PT.saveProject = function (kind) {
    if (!API.user) return go('login');
    EXP.modal(`<form id="psave" class="fields"><label>${t('pSaveAs')}<input id="p_title" required maxlength="150" value="${kind === 'robot' ? 'Robot ' : 'Circuit '}${new Date().toLocaleDateString()}"></label><div class="row"><button class="btn primary" type="submit">${t('pSave')}</button><button class="btn" type="button" id="pcancel">${t('close')}</button></div></form>`);
    $('pcancel').onclick = () => $('modal').hidden = true;
    $('psave').onsubmit = async ev => {
      ev.preventDefault();
      const data = kind === 'robot' ? { code: ROBOT.code, arena: ROBOT.arena } : App.circ;
      try { await API.post('project_save', { kind, title: $('p_title').value, data }); $('modal').hidden = true; toast(t('pSavedOk')); LOG.ev('project_save', { kind }); } catch (e) { toast(errText(e), true); }
    };
  };
  async function openProject(id) {
    const p = (await API.get('project', { id })).project; let data = {}; try { data = JSON.parse(p.data); } catch (e) {}
    if (p.kind === 'robot') { location.hash = 'robotics'; $('code').value = ROBOT.code = data.code || ''; $('code').dispatchEvent(new Event('input')); }
    else { EXP.close(); location.hash = 'electronics'; setTimeout(() => App.loadCircuit(data), 50); }
    LOG.ev('project_open', { kind: p.kind });
  }

  window.addEventListener('langchange', () => { PT.renderUser(); const h = location.hash.slice(1); if (document.body.classList.contains('v-portal')) PT.route(h); renderRobotBar(); });
})();
