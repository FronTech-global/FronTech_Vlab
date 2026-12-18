/* Talks to the PHP API. If there is no API (e.g. a static preview), the lab runs in guest mode. */
(function () {
  const API = window.API = { online: false, user: null, csrf: '', googleId: '', base: 'api/' };
  API.get = async function (a, params) {
    const qs = new URLSearchParams(Object.assign({ a }, params || {})).toString();
    const r = await fetch(API.base + '?' + qs, { credentials: 'same-origin' });
    return handle(r);
  };
  API.post = async function (a, body) {
    const r = await fetch(API.base + '?a=' + a, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF': API.csrf }, body: JSON.stringify(body || {}) });
    return handle(r);
  };
  async function handle(r) {
    let j = null; try { j = await r.json(); } catch (e) { throw { error: 'network', status: r.status }; }
    if (j && j.csrf) API.csrf = j.csrf;
    if (!r.ok || (j && j.error)) throw Object.assign({ status: r.status }, j || { error: 'network' });
    return j;
  }
  API.init = async function () {
    try {
      const j = await API.get('me');
      API.online = true; API.user = j.user; API.needsRole = j.needs_role; API.googleId = j.google_client_id || ''; API.csrf = j.csrf;
    } catch (e) { API.online = false; API.initError = e; }
    return API.online;
  };
})();
