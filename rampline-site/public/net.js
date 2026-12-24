// Online 1v1 over the page's live room. Everything rides in presence: the latest pose, plus a short
// list of numbered actions that keeps being resent, so a dropped message never loses a wall or a hit.
export class Net {
  constructor() { this.room = null; this.me = null; this.foe = null; this.seen = 0; this.ops = []; this.id = 0; this.duel = null; }
  async init() { try { this.room = await Promise.race([window.claude?.use?.('room') ?? null, new Promise(r => setTimeout(r, 65000, null))]); } catch { this.room = null; } return !!this.room; }
  get ready() { return !!this.room && this.room.connected(); }
  async quick(cb) { this.want = true; await this.room.presence({ lfg: 1 }); const go = () => { if (!this.want) return; const q = this.room.peers().filter(p => p.kind === 'viewer' && p.presence?.lfg).map(p => p.peer).sort(), me = this.room.peers().find(p => p.sameTab)?.peer, i = q.indexOf(me), o = q[i ^ 1]; if (me && i >= 0 && o) { this.want = false; this.un?.(); setTimeout(() => this.room.presence({ lfg: null }).catch(() => { }), 1500); this.join('d-' + [me, o].sort()[0].toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40), cb); } }; this.un = this.room.onPeers(go); go(); }
  async join(name, cb) { this.leave(); this.want = false; this.name = name; const d = this.duel = await this.room.join(name); this.foe = null; this.seen = -1; this.ops = []; this.id = 0; this.cb = cb; d.presence({ hi: 1 }); this.offs = [d.onPeers(ch => this.tick(ch))]; }
  tick(ch) {
    const ps = this.duel?.peers().filter(p => p.kind === 'viewer') || [], me = ps.find(p => p.sameTab); if (!me) return; this.me = me.peer;
    if (!this.foe) { const o = ps.filter(p => !p.sameTab).sort((a, b) => a.peer < b.peer ? -1 : 1)[0]; if (o) { this.foe = o.peer; this.cb.start(me.peer < o.peer ? 0 : 1); } }
    if (this.foe) { const o = ps.find(p => p.peer === this.foe); if (!o) { if (ch.left.some(p => p.peer === this.foe)) this.cb.left(); return; } const P = o.presence; if (Array.isArray(P.s)) this.cb.state(P.s, P.k | 0); if (Array.isArray(P.o)) for (const q of P.o) if (Array.isArray(q) && q[0] > this.seen) { this.seen = q[0]; this.cb.op(q.slice(1)); } }
  }
  op(...a) { if (!this.duel) return; this.ops.push([++this.id, ...a]); if (this.ops.length > 36) this.ops.shift(); this.dirty = true; }
  state(s, k) { if (!this.duel) return; this.duel.presence({ s, k, o: this.ops.slice() }).catch(() => { }); }
  cancel() { this.want = false; this.un?.(); this.room?.presence({ lfg: null }).catch(() => { }); this.leave(); }
  leave() { this.offs?.forEach(f => f()); this.offs = null; this.duel?.leave().catch(() => { }); this.duel = null; this.foe = null; }
}

// The same interface for the public site: a small game server finds the match. Friend matches then go
// directly between the two players when the network allows it; matches with strangers always stay on the
// server, because a direct connection would show each player's IP address to the other.
export class WsNet {
  constructor(base) { this.base = base; this.ok = false; this.pid = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(''); this.duel = null; this.foe = null; this.name = ''; this.seen = -1; this.ops = []; this.id = 0; this.sent = 0; }
  async init() { for (let i = 0; i < 4; i++) { try { if ((await fetch(this.base + '/ping', { cache: 'no-store' })).ok) return this.ok = true; } catch { } await new Promise(r => setTimeout(r, 1500 * (i + 1))); } return false; }
  get ready() { return this.ok; }
  get room() { return { onConnection: f => f(true) }; }
  sock(path) { const u = new URL(this.base + path, location.href); u.protocol = u.protocol.replace('http', 'ws'); const w = new WebSocket(u), iv = setInterval(() => w.readyState === 1 && w.send('p'), 12000); w.addEventListener('close', () => clearInterval(iv)); return w; }
  async quick(cb) {
    this.cancel(); this.want = true; const go = () => { if (!this.want) return; const w = this.lob = this.sock('/lobby?id=' + this.pid); w.onmessage = e => { if (e.data === 'q') return; const m = JSON.parse(e.data); if (m.t !== 'match' || !this.want) return; this.want = false; w.onclose = null; w.close(); this.join('quick-' + m.code, cb); clearTimeout(this.noShow); this.noShow = setTimeout(() => { if (this.duel && !this.foe) this.quick(cb); }, 9000); }; w.onclose = () => setTimeout(go, 1500); }; go();
  }
  async join(name, cb) {
    this.leave(); this.want = false; this.name = name; this.cb = cb; this.foe = null; this.p2p = name.startsWith('code-'); const D = this.duel = { tries: 0 }, path = '/room/' + name.replace(/^\w+-/, '');
    const open = re => new Promise((res, rej) => {
      const w = D.ws = this.sock(`${path}?id=${this.pid}${re ? '&re=1' : ''}`); w.onopen = () => { D.tries = 0; res(); }; w.onmessage = e => { if (D === this.duel && e.data !== 'q') this.hear(JSON.parse(e.data)); };
      w.onclose = e => { rej(Error('closed')); if (D !== this.duel) return; if (D.tries++ > 8) { if (!this.direct) this.lost(); return; } setTimeout(() => D === this.duel && open(!!this.foe).catch(() => { }), Math.min(4000, 400 * 1.6 ** D.tries)); };
    }); await open(false);
  }
  hear(m) {
    if (m.s || m.o) { this.data(m); return; }
    if (m.t === 'full') { this.full = true; const cb = this.cb; this.leave(); cb.full?.(); return; }
    if (m.t === 'start') { clearTimeout(this.noShow); clearTimeout(this.goneT); this.unpeer(); this.foe = 'x'; this.seen = -1; this.ops = []; this.side = m.side; this.cb.start(m.side); if (this.p2p) this.peer(m.side === 0); }
    else if (m.t === 'gone') { clearTimeout(this.goneT); this.goneT = setTimeout(() => { if (!this.direct || performance.now() - this.lastD > 3000) this.lost(); }, 9000); } else if (m.t === 'back') clearTimeout(this.goneT); else if (m.t === 'bye') this.lost(); else if (m.t === 'rtc') this.signal(m.d);
  }
  lost() { if (!this.duel || !this.foe) return; const cb = this.cb; this.leave(); cb.left(); }
  data(m) { this.lastD = performance.now(); if (!this.foe) return; if (Array.isArray(m.s)) this.cb.state(m.s, m.k | 0, m.q); if (Array.isArray(m.o)) for (const q of m.o) if (Array.isArray(q) && q[0] > this.seen) { this.seen = q[0]; this.cb.op(q.slice(1)); } }
  op(...a) { if (!this.duel) return; this.ops.push([++this.id, ...a]); if (this.ops.length > 36) this.ops.shift(); }
  get direct() { return this.dc?.readyState === 'open'; }
  state(s, k) { // 30 a second directly, 15 through the server
    if (!this.duel) return; const now = performance.now(); if (now - this.sent < (this.direct ? 30 : 62)) return; this.sent = now; const m = JSON.stringify({ s, k, o: this.ops, q: ++this.sq || (this.sq = 1) }); if (this.direct) { if (this.dc.bufferedAmount < 20000) this.dc.send(m); } else if (this.duel.ws?.readyState === 1 && this.duel.ws.bufferedAmount < 40000) this.duel.ws.send(m);
  }
  tell(o) { const w = this.duel?.ws; if (w?.readyState === 1) w.send(JSON.stringify(o)); }
  peer(first) { if (!window.RTCPeerConnection) return; try { const pc = this.pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] }); this.ice = []; const dc = this.dc = pc.createDataChannel('g', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }); dc.onmessage = e => { if (this.pc === pc) try { this.hear(JSON.parse(e.data)); } catch { } }; pc.onicecandidate = e => e.candidate && this.tell({ t: 'rtc', d: { c: e.candidate } }); if (first) pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => this.tell({ t: 'rtc', d: { d: pc.localDescription } })).catch(() => { }); } catch { this.unpeer(); } }
  async signal(d) { const pc = this.pc; if (!pc || !d) return; try { if (d.d) { await pc.setRemoteDescription(d.d); if (d.d.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); this.tell({ t: 'rtc', d: { d: pc.localDescription } }); } for (const c of this.ice.splice(0)) await pc.addIceCandidate(c); } else if (d.c) pc.remoteDescription ? await pc.addIceCandidate(d.c) : this.ice.push(d.c); } catch { } }
  unpeer() { this.pc?.close(); this.pc = this.dc = null; }
  cancel() { this.want = false; clearTimeout(this.noShow); if (this.lob) { this.lob.onclose = null; this.lob.close(); this.lob = null; } this.leave(); }
  leave() { if (this.foe) this.tell({ t: 'bye' }); clearTimeout(this.goneT); this.unpeer(); const D = this.duel; this.duel = null; this.foe = null; D?.ws?.close(); }
}
export const SERVER = document.querySelector('meta[name="rampline-server"]')?.content || '';
export const makeNet = () => SERVER ? new WsNet(SERVER) : new Net();
