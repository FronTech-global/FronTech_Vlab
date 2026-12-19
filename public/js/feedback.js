/* Feedback from anywhere: a corner button that takes a screenshot of the current screen,
   lets the user mark it up with a note, and sends it. Admins read them on #admin-feedback. */
(function () {
  I18N.add({
    fbBtn: ['মতামত / সমস্যা', 'Feedback'], fbTitle: ['কোনো সমস্যা বা পরামর্শ?', 'Found a problem or have an idea?'],
    fbKind: ['ধরন', 'Type'], fb_bug: ['সমস্যা / ভুল', 'Problem / bug'], fb_idea: ['নতুন আইডিয়া', 'Idea'], fb_question: ['প্রশ্ন', 'Question'], fb_other: ['অন্যান্য', 'Other'],
    fbMsg: ['কী হয়েছে, কোথায়? যত বিস্তারিত তত ভালো।', 'What happened, and where? The more detail the better.'],
    fbShot: ['এই স্ক্রিনের ছবি যুক্ত হবে', 'A picture of this screen will be attached'], fbRemoveShot: ['ছবি বাদ দিন', 'Remove picture'], fbAttach: ['অন্য ছবি দিন', 'Attach another picture'],
    fbEmail: ['ইমেইল (উত্তর পেতে চাইলে)', 'Email (if you want a reply)'], fbSend: ['পাঠান', 'Send'], fbThanks: ['ধন্যবাদ! আপনার বার্তা পৌঁছেছে।', 'Thank you! Your message has been received.'],
    fbCapturing: ['স্ক্রিনের ছবি নেওয়া হচ্ছে…', 'Taking a picture of the screen…'], fbAdmin: ['ব্যবহারকারীদের মতামত', 'User feedback'],
    fbNew: ['নতুন', 'New'], fbSeen: ['দেখা হয়েছে', 'Seen'], fbDone: ['সমাধান', 'Done'], fbAll: ['সব', 'All']
  });
  const t = k => I18N.t(k), $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let shot = null;

  // html-to-image 1.11.11 (MIT, served from vendor/): the browser itself draws the page into an SVG, so every CSS feature
  // the page uses (color-mix, light-dark, canvases) comes out as the user sees it.
  function loadLib() {
    if (window.htmlToImage) return Promise.resolve();
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/html-to-image.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  const SKIP = new Set(['fbbtn', 'modal', 'campip', 'toast']);
  async function capture() {
    try {
      await loadLib();
      const k = Math.min(1, 1600 / innerWidth), root = document.documentElement;
      const full = await htmlToImage.toCanvas(document.body, {
        pixelRatio: k, skipFonts: false, cacheBust: false, backgroundColor: getComputedStyle(document.body).backgroundColor,
        width: innerWidth, height: Math.max(innerHeight, root.scrollHeight), filter: el => !(el.id && SKIP.has(el.id)) });
      // keep only what is on screen right now
      const c = document.createElement('canvas'); c.width = Math.round(innerWidth * k); c.height = Math.round(innerHeight * k);
      c.getContext('2d').drawImage(full, 0, Math.round(scrollY * k), c.width, c.height, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.8);
    } catch (e) { console.warn('screen capture failed', e && (e.message || e.type || e)); return null; }
  }

  async function open() {
    const btn = $('fbbtn'); btn.disabled = true; btn.textContent = t('fbCapturing');
    shot = await capture();
    btn.disabled = false; btn.textContent = t('fbBtn');
    const u = window.API && API.user;
    EXP.modal(`<form id="fbform" class="fields"><h3>${t('fbTitle')}</h3>
      <label>${t('fbKind')}<select id="fb_kind">${['bug', 'idea', 'question', 'other'].map(k => `<option value="${k}">${t('fb_' + k)}</option>`).join('')}</select></label>
      <label>${t('fbMsg')}<textarea id="fb_msg" rows="4" required maxlength="5000"></textarea></label>
      ${u ? '' : `<label>${t('fbEmail')}<input id="fb_email" type="email" autocomplete="email"></label>`}
      <div id="fbshot">${shotHtml()}</div>
      <label class="small">${t('fbAttach')}<input id="fb_file" type="file" accept="image/png,image/jpeg"></label>
      <p id="fb_err" class="err" hidden></p>
      <div class="row"><button class="btn primary" type="submit">${t('fbSend')}</button><button class="btn" type="button" id="fb_cancel">${t('close')}</button></div></form>`);
    wireShot();
    $('fb_file').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      const img = new Image(), url = URL.createObjectURL(f);
      img.onload = () => { const k = Math.min(1, 1600 / img.width), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); shot = c.toDataURL('image/jpeg', 0.85); URL.revokeObjectURL(url); $('fbshot').innerHTML = shotHtml(); wireShot(); };
      img.src = url;
    };
    $('fb_cancel').onclick = () => $('modal').hidden = true;
    $('fbform').onsubmit = async ev => {
      ev.preventDefault();
      const body = { kind: $('fb_kind').value, message: $('fb_msg').value, page: location.href.split('#')[0] + location.hash, screenshot: shot || '', email: $('fb_email') ? $('fb_email').value : '',
        context: { view: document.body.className, lang: I18N.lang, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, ua: navigator.userAgent.slice(0, 200), parts: window.App ? App.circ.comps.length : 0 } };
      try {
        if (!window.API || !API.online) throw { error: 'offline' };
        await API.post('feedback', body); LOG.ev('feedback_sent', { kind: body.kind });
        EXP.modal(`<h3>${t('fbThanks')}</h3><div class="row"><button class="btn primary" onclick="document.getElementById('modal').hidden=true">${t('close')}</button></div>`);
      } catch (e) { const er = $('fb_err'); er.hidden = false; er.textContent = e.error === 'offline' ? 'Offline preview: feedback is saved only on the live site.' : (I18N.t('e_' + e.error) !== 'e_' + e.error ? I18N.t('e_' + e.error) : t('e_generic')); }
    };
  }
  const shotHtml = () => shot ? `<figure class="fbfig"><img alt="" src="${shot}"><figcaption>${t('fbShot')} <button type="button" class="btn sm ghost" id="fb_rm">${t('fbRemoveShot')}</button></figcaption></figure>` : '';
  function wireShot() { const b = $('fb_rm'); if (b) b.onclick = () => { shot = null; $('fbshot').innerHTML = ''; }; }

  // ---------- admin list ----------
  window.FEEDBACK = {
    open,
    async renderAdmin(status) {
      const box = $('portal');
      let d; try { d = await API.get('feedback_list', status ? { status } : {}); } catch (e) { box.innerHTML = `<p class="err">${esc(e.error)}</p>`; return; }
      box.innerHTML = `<div class="classpage"><header class="chead"><a href="#classroom" class="muted">← ${t('pClassroom')}</a><h1>${t('fbAdmin')}</h1>
        <div class="seg small">${[['', 'fbAll'], ['new', 'fbNew'], ['seen', 'fbSeen'], ['done', 'fbDone']].map(([k, l]) => `<button data-st="${k}" aria-pressed="${(status || '') === k}">${t(l)}</button>`).join('')}</div></header>
        <div class="fblist">${d.items.map(f => `<article class="card fbitem"><div class="fbhead"><span class="tag">${t('fb_' + f.kind)}</span><span class="muted small">${esc(f.created_at)} · ${esc(f.name || f.email || '—')}</span></div>
          <p>${esc(f.message)}</p><p class="small muted">${esc(f.page || '')}</p>
          ${+f.has_image ? `<a href="${API.base}?a=feedback_image&id=${f.id}" target="_blank" rel="noopener"><img class="fbthumb" loading="lazy" alt="" src="${API.base}?a=feedback_image&id=${f.id}"></a>` : ''}
          <div class="row">${['new', 'seen', 'done'].map(s => `<button class="btn sm ${f.status === s ? 'primary' : ''}" data-id="${f.id}" data-set="${s}">${t('fb' + s[0].toUpperCase() + s.slice(1))}</button>`).join('')}</div></article>`).join('') || '<p class="muted">—</p>'}</div></div>`;
      box.querySelectorAll('[data-st]').forEach(b => b.onclick = () => FEEDBACK.renderAdmin(b.dataset.st));
      box.querySelectorAll('[data-set]').forEach(b => b.onclick = async () => { await API.post('feedback_update', { id: +b.dataset.id, status: b.dataset.set }); FEEDBACK.renderAdmin(status); });
    }
  };
  document.addEventListener('DOMContentLoaded', () => { const b = $('fbbtn'); if (b) b.onclick = open; });
  window.addEventListener('langchange', () => { const b = $('fbbtn'); if (b) b.textContent = t('fbBtn'); });
})();
