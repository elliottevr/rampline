// Rampline game server. Static files are served by Cloudflare; this handles matchmaking and passes
// messages between the two players of a match. Nothing is stored and no personal data is asked for.
import { DurableObject } from 'cloudflare:workers';

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/') { // link previews need a full address for the picture
      const page = await env.ASSETS.fetch(req); return new HTMLRewriter().on('meta[property="og:image"]', { element(e) { e.setAttribute('content', url.origin + '/card.jpg'); } }).transform(page);
    }
    if (url.pathname === '/ws/ping') return new Response('ok');
    const m = /^\/ws\/(lobby|room\/([a-z0-9]{4,16}))$/.exec(url.pathname);
    if (!m) return new Response('Not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const from = req.headers.get('Origin'); // only this site's own pages may connect
    if (!from || new URL(from).host !== url.host) return new Response('Forbidden', { status: 403 });
    if (!/^[a-z0-9]{8,32}$/.test(url.searchParams.get('id') || '')) return new Response('Bad id', { status: 400 });
    return env.DUEL.get(env.DUEL.idFromName(m[2] ? 'room-' + m[2] : 'lobby')).fetch(req);
  },
};

const STALE = 35000, code = () => 'q' + Array.from(crypto.getRandomValues(new Uint8Array(11)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b & 31]).join('');

export class Duel extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q')); }
  info(ws) { return ws.deserializeAttachment() || {}; }
  live() { // sockets that are open and have pinged lately
    const now = Date.now(); return this.ctx.getWebSockets().filter(ws => { const a = this.info(ws), seen = Math.max(a.at || 0, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() || 0); if (ws.readyState === 1 && !a.done && now - seen < STALE) return true; if (ws.readyState === 1 && !a.done) this.drop(ws, 4000, 'stale'); return false; });
  }
  drop(ws, c, why) { ws.serializeAttachment({ ...this.info(ws), done: true }); try { ws.close(c, why); } catch { } }
  say(ws, o) { try { ws.send(JSON.stringify(o)); } catch { } }
  async fetch(req) {
    const url = new URL(req.url), id = url.searchParams.get('id'), lobby = url.pathname === '/ws/lobby', [mine, theirs] = Object.values(new WebSocketPair()), others = [];
    let back = null; for (const ws of this.live()) if (this.info(ws).id === id) { back = this.info(ws); this.drop(ws, 4001, 'replaced'); } else others.push(ws);
    this.ctx.acceptWebSocket(theirs); const at = Date.now();
    if (lobby) {
      theirs.serializeAttachment({ id, at, lobby }); const o = others[0];
      if (o) { const c = code(); for (const ws of [o, theirs]) { this.say(ws, { t: 'match', code: c }); ws.serializeAttachment({ ...this.info(ws), done: true }); } }
    } else if (others.length >= 2) { theirs.serializeAttachment({ id, at, done: true }); this.say(theirs, { t: 'full' }); }
    else {
      const o = others[0], oa = o && this.info(o), side = o ? 1 - oa.side : back?.side ?? 0; theirs.serializeAttachment({ id, at, side, with: o ? oa.id : null });
      if (o) { const same = oa.with === id && url.searchParams.get('re') === '1'; o.serializeAttachment({ ...oa, with: id }); if (same) { this.say(theirs, { t: 'back' }); this.say(o, { t: 'back' }); } else { this.say(o, { t: 'start', side: oa.side }); this.say(theirs, { t: 'start', side }); } } else this.say(theirs, { t: 'wait' });
    }
    return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage(ws, msg) {
    const a = this.info(ws); if (a.lobby || a.done || typeof msg !== 'string') return; if (msg.length > 12000) return this.drop(ws, 4003, 'too big');
    const s = Date.now() / 1000 | 0, r = this.rate.get(ws) || { s, n: 0 }; if (r.s !== s) { r.s = s; r.n = 0; } this.rate.set(ws, r); if (++r.n > 80) return this.drop(ws, 4004, 'too fast');
    for (const o of this.ctx.getWebSockets()) if (o !== ws && o.readyState === 1 && !this.info(o).done) try { o.send(msg); } catch { }
  }
  webSocketClose(ws) { this.gone(ws); } webSocketError(ws) { this.gone(ws); }
  gone(ws) { const a = this.info(ws); this.rate.delete(ws); try { ws.close(1000); } catch { } if (a.lobby || a.done) return; for (const o of this.ctx.getWebSockets()) if (o !== ws && o.readyState === 1 && !this.info(o).done) this.say(o, { t: 'gone' }); }
}
