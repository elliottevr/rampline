// Grid building: wood pieces, editing, support, collision and ray tests.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, wood } from './tex.js';
export const W = 4.4, H = 3.4, CH = 2.0, TH = .16, HALF = 9; // cell size, storey height, cone height, slab thickness, arena half-size in cells
export const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // 0:+z 1:+x 2:-z 3:-x
const V = (x, y, z) => new T.Vector3(x, y, z);

// ---- geometry -------------------------------------------------------------
const BOARD = [0xffcf94, 0xf4bd7e, 0xffdca8, 0xecb070, 0xffd49c, 0xe6a765], BEAM = [0x8a5a3a, 0x7a4c30, 0x946240];

let TEX;
function finish(g, color, order, seed, ctr) { // tint + build-in order + board centre
  const n = g.attributes.position.count, c = new T.Color(color), r = rng(seed * 977 + 13), k = .9 + r() * .2, col = new Float32Array(n * 3), aO = new Float32Array(n), aC = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; aO[i] = order; aC.set(ctr, i * 3); }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('aO', new T.BufferAttribute(aO, 1)); g.setAttribute('aC', new T.BufferAttribute(aC, 3)); return g;
}
// board: length along local Y, then placed by matrix
function board(w, len, d, mtx, color, order, seed) {
  const g = new RoundedBoxGeometry(w, len, d, 1, Math.min(.018, d / 3)), p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv, r = rng(seed * 31 + 7), ru = r(), rv = r();
  for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.abs(nn.getX(i)) > .7 ? p.getZ(i) : p.getX(i)) * .8 + ru, p.getY(i) / 2.4 + rv);
  g.applyMatrix4(mtx); const e = mtx.elements; for (const k of ['uv1']) g.deleteAttribute(k); return finish(g, color, order, seed, [e[12], e[13], e[14]]);
}
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(1, 1, 1));
const B = i => BOARD[i % BOARD.length], K = i => BEAM[i % 3];
// flat panel of boards in the XY plane, cols x rows tiles, mask bit = removed
function panel(w, h, cols, rows, per, mask, seed) {
  const out = [], bw = w / (cols * per), th = h / rows, r = rng(seed + 5), gone = (c, q) => c < 0 || q < 0 || c >= cols || q >= rows || (mask >> (q * cols + c)) & 1;
  for (let c = 0; c < cols; c++) for (let j = 0; j < per; j++) { const x = -w / 2 + (c * per + j + .5) * bw; let q = 0; while (q < rows) { if (gone(c, q)) { q++; continue; } let e = q; while (e < rows && !gone(c, e)) e++; const len = (e - q) * th, ord = (c * per + j) / (cols * per); out.push(board(bw * (.9 + r() * .07), len - .02 - r() * .05, .055 + r() * .02, M(x, (q + (e - q) / 2) * th, .035 + r() * .012, 0, 0, (r() - .5) * .012), B((c * per + j) * 7 + seed + (r() * 6 | 0)), ord, seed * 50 + c * 9 + j + q * 100)); q = e; } }
  // frame behind the boards, following the opening
  for (let q = 0; q <= rows; q++) { let c = 0; while (c < cols) { if (gone(c, q) && gone(c, q - 1)) { c++; continue; } let e = c; while (e < cols && !(gone(e, q) && gone(e, q - 1))) e++; if (q === 0 || q === rows || rows < 3 || mask) out.push(board(.13, (e - c) * w / cols, .09, M(-w / 2 + (c + e) / 2 * w / cols, Math.min(h - .065, Math.max(.065, q * th)), -.035, 0, 0, Math.PI / 2), K(q), .15 + q * .2, seed * 9 + q * 7 + c)); c = e; } }
  for (let c = 0; c <= cols; c++) { let q = 0; while (q < rows) { if (gone(c, q) && gone(c - 1, q)) { q++; continue; } let e = q; while (e < rows && !(gone(c, e) && gone(c - 1, e))) e++; const edge = gone(c, q) || gone(c - 1, q); if (c === 0 || c === cols || edge) out.push(board(.13, (e - q) * th, .1, M(Math.min(w / 2 - .065, Math.max(-w / 2 + .065, -w / 2 + c * w / cols)), (q + e) / 2 * th, -.04), K(c + 1), .1 + c * .2, seed * 11 + c * 5 + q)); q = e; } }
  if (rows === 3 && !mask) { const L = Math.hypot(w * .92, h * .9); out.push(board(.12, L, .06, M(0, h / 2, -.05, 0, 0, Math.atan2(w * .92, h * .9)), K(2), .7, seed + 3)); }
  return out;
}
function slabQuad(a, b, c, d, th, color, order, seed) { // tapered board from 4 top corners (a-b lower edge, d-c upper edge)
  const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(), g = new T.BufferGeometry(), P = [], U = [], dn = n.clone().multiplyScalar(-th), r = rng(seed), ru = r(), rv = r(), lo = [a, b, c, d].map(p => p.clone().add(dn)), ax = b.clone().sub(a).normalize(), up = n.clone().cross(ax);
  const f = (p, q, s, t) => { for (const v of [p, q, s, p, s, t]) { P.push(v.x, v.y, v.z); U.push(v.dot(up) * .8 + ru + v.y * .1, v.dot(ax) / 2.4 + rv); } };
  f(a, b, c, d); f(lo[1], lo[0], lo[3], lo[2]); f(lo[0], lo[1], b, a); f(d, c, lo[2], lo[3]); f(b, lo[1], lo[2], c); f(lo[0], a, d, lo[3]);
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); const m = a.clone().add(b).add(c).add(d).multiplyScalar(.25); return finish(g, color, order, seed, m.toArray());
}
const cache = new Map();
export function pieceGeo(type, mask = 0, variant = 0) {
  const key = type + mask + '.' + variant; if (cache.has(key)) return cache.get(key); let ps = []; const s = variant * 17 + 3;
  if (type === 'wall') ps = panel(W, H, 3, 3, 3, mask, s);
  else if (type === 'floor') { ps = panel(W, W, 2, 2, 5, mask, s + 40); const m = M(0, 0, 0, -Math.PI / 2).multiply(M(0, -W / 2, -.03)); ps.forEach(g => { g.applyMatrix4(m); const c = g.attributes.aC, v = V(); for (let i = 0; i < c.count; i++) { v.fromBufferAttribute(c, i).applyMatrix4(m); c.setXYZ(i, v.x, v.y, v.z); } }); }
  else if (type === 'ramp') { // rises toward +z
    const L = Math.hypot(W, H), a = Math.atan2(W, H), r = rng(s + 9), n = 10, bw = W / n; for (let i = 0; i < n; i++) ps.push(board(bw * (.9 + r() * .07), L - .02 - r() * .08, .06, M(-W / 2 + (i + .5) * bw, H / 2, 0, a, 0, (r() - .5) * .01).multiply(M(0, 0, .03 - r() * .012)), B(i * 5 + s), i / n, s * 60 + i));
    for (const t of [-.46, 0, .46]) ps.push(board(.14, W, .1, M(0, H / 2 + t * H, t * W, a, 0, 0).multiply(M(0, 0, .11, 0, 0, Math.PI / 2)), K(t * 9 + 9 | 0), .5 + t, s + t * 10 + 20)); for (const x of [-1, 1]) ps.push(board(.12, L, .15, M(x * (W / 2 - .06), H / 2, 0, a).multiply(M(0, 0, .06)), K(x + 1), .3, s + x + 30));
  } else { // cone: concentric boards on four faces
    const R = 5; for (let f = 0; f < 4; f++) { const rot = new T.Matrix4().makeRotationY(f * Math.PI / 2), pt = (x, k) => V(x * W / 2 * (1 - k), CH * k, W / 2 * (1 - k)).applyMatrix4(rot); for (let i = 0; i < R; i++) { const k0 = i / R + .012, k1 = (i + 1) / R - .008; ps.push(slabQuad(pt(-.985, k0), pt(.985, k0), pt(.985, k1), pt(-.985, k1), .06, B(i * 3 + f * 2 + s), i / R, s * 7 + f * 10 + i)); }
      const c0 = V(W / 2 - .05, -.06, W / 2 - .05).applyMatrix4(rot), c1 = V(0, CH - .08, 0), len = c0.distanceTo(c1), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), c1.clone().sub(c0).normalize()); ps.push(board(.13, len, .13, new T.Matrix4().compose(c0.add(c1).multiplyScalar(.5), q, V(1, 1, 1)), K(f), .4, s + f + 70)); }
  }
  const g = mergeGeometries(ps); g.computeBoundingSphere(); cache.set(key, g); return g;
}
// ---- material: PBR wood that arrives as a glowing blueprint, board by board
export function woodMat() {
  TEX ??= wood(); const m = new T.MeshStandardMaterial({ ...TEX, vertexColors: true, roughness: 1, metalness: 0, normalScale: new T.Vector2(1, 1) }); m.userData = { uB: { value: 1 }, uH: { value: 0 }, uD: { value: 0 }, uT: { value: 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aO;attribute vec3 aC;uniform float uB;varying vec3 vL;').replace('#include <begin_vertex>', `#include <begin_vertex>
vL=position;{float s=clamp((uB-aO*.55)/.45,0.,1.);s=1.-pow(1.-s,3.);transformed=mix(aC,transformed,s)+vec3(0.,(1.-s)*.55,0.);}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uH,uD,uT;varying vec3 vL;').replace('#include <color_fragment>', `#include <color_fragment>
{float g=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.72,1.)*(.35+g*1.1),uH);diffuseColor.rgb*=1.-uD*.45;}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{vec3 q=abs(fract(vL*.9+vec3(0.,uT*.6,0.))-.5);float ln=smoothstep(.485,.5,max(q.x,max(q.y,q.z)));float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.);totalEmissiveRadiance+=uH*(vec3(.08,.22,.75)*(.35+fr)+vec3(.7,.9,1.4)*ln);}`);
  }; m.customProgramCacheKey = () => 'wood'; return m;
}

// ---- world of pieces -------------------------------------------------------
export class Builds {
  constructor(scene) { this.scene = scene; this.map = new Map(); this.mat = woodMat(); this.free = []; this.anim = []; this.group = new T.Group(); scene.add(this.group); this.onBreak = () => { }; }
  key(t, i, L, k, d) { return t === 'wall' ? `${d}|${i},${L},${k}` : `${t === 'floor' ? 'F' : 'S'}|${i},${L},${k}`; } // wall d: 'x' spans x on plane z=k*W, 'z' spans z on plane x=i*W
  corners(p) {
    const { i, L, k, t, d } = p; if (t === 'wall') { const b = d === 'x' ? [i + 1, k] : [i, k + 1]; return [[i, L, k], [b[0], L, b[1]], [i, L + 1, k], [b[0], L + 1, b[1]]]; }
    if (t === 'ramp') { const lo = L, hi = L + 1, h = (a, b) => { const [dx, dz] = DIR[d], s = dx * (a - .5) + dz * (b - .5); return s > 0 ? hi : lo; }; return [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => [i + a, h(a, b), k + b]); }
    return [[i, L, k], [i + 1, L, k], [i, L, k + 1], [i + 1, L, k + 1]];
  }
  touches(cs, skip) { // on the ground, or shares an edge with something standing
    if (cs.filter(c => c[1] === 0).length >= 2) return true; const S = new Set(cs.map(String)); for (const p of this.map.values()) if (p !== skip) { let n = 0; for (const c of p.cs) if (S.has(String(c)) && ++n > 1) return true; } return false;
  }
  valid(p) { const m = Math.max(Math.abs(p.i + .5), Math.abs(p.k + .5)); return p.L >= 0 && p.L < 14 && p.i >= -HALF && p.k >= -HALF && p.i <= HALF - (p.t === 'wall' && p.d === 'z' ? 0 : 1) && p.k <= HALF - (p.t === 'wall' && p.d === 'x' ? 0 : 1) && !this.map.has(this.key(p.t, p.i, p.L, p.k, p.d)) && this.touches(this.corners(p)); }
  xf(o, p) { const { i, L, k, t, d } = p; if (t === 'wall') { d === 'x' ? o.position.set((i + .5) * W, L * H, k * W) : o.position.set(i * W, L * H, (k + .5) * W); o.rotation.set(0, (d === 'x' ? 0 : Math.PI / 2) + (p.f ? Math.PI : 0), 0); } else { o.position.set((i + .5) * W, L * H + (t === 'floor' ? .03 : 0), (k + .5) * W); o.rotation.set(0, t === 'ramp' ? d * Math.PI / 2 : 0, 0); } }
  add(p, owner = 0, quick) {
    const key = this.key(p.t, p.i, p.L, p.k, p.d); if (this.map.has(key)) return null; const q = { ...p, key, owner, hp: quick ? 150 : 70, max: 150, mask: p.mask || 0, cs: this.corners(p), t0: 0, born: this.now?.() ?? 0, v: Math.abs(p.i * 3 + p.k * 5 + p.L * 7) % 3, sh: 0 };
    const mat = this.free.pop() || woodMat(); const m = q.mesh = new T.Mesh(pieceGeo(p.t, q.mask, q.v), quick ? this.mat : mat); m.castShadow = m.receiveShadow = true; this.xf(m, q); q.py = m.position.clone(); this.group.add(m); if (!quick) { mat.userData.uB.value = 0; mat.userData.uH.value = 1; q.mat = mat; this.anim.push(q); } else this.free.push(mat); this.map.set(key, q); return q;
  }
  edit(q, mask) { q.mask = mask; q.mesh.geometry = pieceGeo(q.t, mask, q.v); q.hp = Math.min(q.max, q.hp + 10); }
  remove(q, quiet) { if (!this.map.delete(q.key)) return; this.group.remove(q.mesh); if (q.mat) { this.free.push(q.mat); q.mat = null; } q.dead = true; if (!quiet) this.onBreak(q); }
  damage(q, n) { q.hp -= n; q.sh = 1; if (q.hp <= 0) { this.remove(q); this.collapse(); return true; } }
  collapse() { // anything no longer connected to the ground falls
    const by = new Map(); for (const p of this.map.values()) for (const c of p.cs) { const s = String(c); (by.get(s) || by.set(s, []).get(s)).push(p); }
    const ok = new Set(), st = []; for (const p of this.map.values()) if (p.cs.filter(c => c[1] === 0).length >= 2) { ok.add(p); st.push(p); }
    while (st.length) { const p = st.pop(), n = new Map(); for (const c of p.cs) for (const o of by.get(String(c))) if (!ok.has(o)) n.set(o, (n.get(o) || 0) + 1); for (const [o, c] of n) if (c > 1) { ok.add(o); st.push(o); } }
    let d = 0; for (const p of [...this.map.values()]) if (!ok.has(p)) { p.hp = 0; setTimeout(() => !p.dead && this.remove(p), 60 + 70 * Math.min(8, d++)); }
  }
  clear() { for (const p of [...this.map.values()]) this.remove(p, true); this.anim.length = 0; }
  update(dt, time) {
    for (let i = this.anim.length; i--;) { const q = this.anim[i]; if (q.dead) { this.anim.splice(i, 1); continue; } q.t0 += dt; const u = q.mat.userData; u.uB.value = Math.min(1, q.t0 / .28); u.uH.value = Math.max(0, 1 - Math.max(0, q.t0 - .25) / 1.5) ** 1.3; u.uT.value = time; if (q.t0 < 2) q.hp = Math.min(q.max, q.hp + 40 * dt); else { q.mesh.material = this.mat; this.free.push(q.mat); q.mat = null; this.anim.splice(i, 1); } }
    for (const q of this.map.values()) if (q.sh > 0) { q.sh = Math.max(0, q.sh - dt * 5); q.mesh.position.set(q.py.x + (Math.random() - .5) * .06 * q.sh, q.py.y, q.py.z + (Math.random() - .5) * .06 * q.sh); }
  }
  // ---- queries
  hAt(q, x, z) { // top surface of a slab at x,z inside its cell (null if edited away)
    const u = x / W - q.i, w = z / W - q.k, y = q.L * H; if (q.t === 'floor') return this.floorGone(q, u, w) ? null : y + .06; if (q.t === 'ramp') { const [dx, dz] = DIR[q.d]; return y + H * (dx > 0 ? u : dx < 0 ? 1 - u : dz > 0 ? w : 1 - w) + .02; } return y + CH * (1 - 2 * Math.max(Math.abs(u - .5), Math.abs(w - .5))) + .02;
  }
  floorGone(q, u, w) { if (!q.mask) return false; const c = u < .5 ? 0 : 1, r = w < .5 ? 1 : 0; return (q.mask >> (r * 2 + c)) & 1; }
  slabs(x, z, y0, y1, fn) { const i = Math.floor(x / W), k = Math.floor(z / W); for (let L = Math.max(0, Math.floor(y0 / H) - 1); L <= Math.floor(y1 / H) + 1; L++) for (const t of 'SF') { const q = this.map.get(`${t}|${i},${L},${k}`); if (q) { const h = this.hAt(q, x, z); if (h !== null) fn(h, q); } } }
  walls(x, z, r, y0, y1, fn) { const i = Math.floor(x / W), k = Math.floor(z / W); for (let L = Math.max(0, Math.floor(y0 / H)); L <= Math.floor(y1 / H); L++) for (let a = -1; a <= 1; a++) for (let b = 0; b <= 1; b++) { const p = this.map.get(`x|${i + a},${L},${k + b}`), q = this.map.get(`z|${i + b},${L},${k + a}`); if (p) fn(p); if (q) fn(q); } }
  tileGone(q, c, r) { if (!q.mask) return false; if (q.d === 'z' !== !!q.f) c = 2 - c; return (q.mask >> (r * 3 + c)) & 1; }
  support(x, z, top) { let s = 0; this.slabs(x, z, top - H, top, h => { if (h <= top && h > s) s = h; }); this.walls(x, z, 0, Math.max(0, top - H), top, q => { const y = (q.L + 1) * H; if (y <= top && y > s && !q.mask) { const a = q.d === 'x' ? Math.abs(z - q.k * W) : Math.abs(x - q.i * W), b = q.d === 'x' ? x / W - q.i : z / W - q.k; if (a < .2 && b >= 0 && b <= 1) s = y; } }); return s; }
  // ray vs everything; returns {t, q} (q null = ground)
  ray(o, d, max = 300) {
    let best = max, hit = null; if (d.y < -1e-5) { const t = -o.y / d.y; if (t > 0 && t < best) { best = t; hit = { t, q: null }; } }
    for (const q of this.map.values()) {
      const c = q.mesh.position, ox = c.x - o.x, oy = c.y + H / 2 - o.y, oz = c.z - o.z, tc = ox * d.x + oy * d.y + oz * d.z; if (tc < -4 || tc > best + 4 || ox * ox + oy * oy + oz * oz - tc * tc > 14) continue; let t = 1e9;
      if (q.t === 'wall') { const X = q.d === 'x', pl = X ? q.k * W : q.i * W, dd = X ? d.z : d.x; if (Math.abs(dd) < 1e-6) continue; const s = (pl - (X ? o.z : o.x)) / dd; if (s > .001 && s < best) { const y = (o.y + d.y * s) / H - q.L, a = X ? (o.x + d.x * s) / W - q.i : (o.z + d.z * s) / W - q.k; if (y >= 0 && y <= 1 && a >= 0 && a <= 1 && !this.tileGone(q, Math.min(2, a * 3 | 0), Math.min(2, y * 3 | 0))) t = s; } }
      else { // planes: point p on plane, normal n
        const y0 = q.L * H, cx = (q.i + .5) * W, cz = (q.k + .5) * W, P = q.t === 'floor' ? [[0, 0, y0 + .04]] : q.t === 'ramp' ? [[DIR[q.d][0] * H / W, DIR[q.d][1] * H / W, y0 + H / 2]] : DIR.map(([a, b]) => [-a * 2 * CH / W, -b * 2 * CH / W, y0 + CH]);
        for (const [a, b, c0] of P) { const den = d.y - a * d.x - b * d.z; if (Math.abs(den) < 1e-6) continue; const s = (c0 + a * (o.x - cx) + b * (o.z - cz) - o.y) / den; if (s < .001 || s >= Math.min(best, t)) continue; const x = o.x + d.x * s, z = o.z + d.z * s, u = x / W - q.i, w = z / W - q.k; if (u < 0 || u > 1 || w < 0 || w > 1) continue; if (q.t === 'cone' && Math.abs(this.hAt(q, x, z) - .02 - (o.y + d.y * s)) > .02) continue; if (q.t === 'floor' && this.floorGone(q, u, w)) continue; t = s; }
      }
      if (t < best) { best = t; hit = { t, q }; }
    }
    return hit || { t: max, q: undefined };
  }
}
