/* Records what learners do in the lab and sends it to the server in small batches. */
(function () {
  const q = [];
  const session = (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).replace(/[^a-z0-9]/g, '').slice(0, 16).padEnd(16, '0');
  const LOG = window.LOG = { session, ctx: {} };
  LOG.ev = function (e, d) {
    if (!window.API || !API.online) return;
    const item = { e, t: Date.now() };
    if (d !== undefined) item.d = d;
    if (LOG.ctx.classId) item.c = LOG.ctx.classId;
    if (LOG.ctx.asgId) item.a = LOG.ctx.asgId;
    q.push(item);
    if (q.length > 250) flush();
  };
  function flush(beacon) {
    if (!q.length || !API.online) return;
    const events = q.splice(0, 300);
    const body = JSON.stringify({ session, csrf: API.csrf, events });
    try {
      if (beacon && navigator.sendBeacon) { navigator.sendBeacon(API.base + '?a=log', new Blob([body], { type: 'text/plain' })); return; }
      fetch(API.base + '?a=log', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60000 }).catch(() => { q.unshift(...events); });
    } catch (e) {}
  }
  LOG.flush = flush;
  setInterval(() => flush(false), 15000);
  addEventListener('pagehide', () => flush(true));
  document.addEventListener('visibilitychange', () => {
    LOG.ev(document.hidden ? 'tab_hidden' : 'tab_visible');
    if (document.hidden) { flush(true); if (LOG.onHidden) LOG.onHidden(); }
  });
  window.addEventListener('error', e => LOG.ev('js_error', { m: String(e.message).slice(0, 300), f: String(e.filename || '').split('/').pop(), l: e.lineno }));
})();
