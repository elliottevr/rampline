// Character: skinned body + outfit, animation blending, IK, weapons in hand.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { part, box, cyl, sph, mesh, metal, poly, gloss } from './parts.js';
import { SKINS } from './skins.js';
export { SKINS };

const V = (x, y, z) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp, damp = T.MathUtils.damp, lerp = T.MathUtils.lerp;
const UP = V(0, 1, 0), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), v6 = V(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), m1 = new T.Matrix4();

// ---------- cloth shader detail (folds + weave in bind space, so it sticks to the body)
function clothMat(o) {
  const m = new T.MeshStandardMaterial(o);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 bindP;varying vec4 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=bindP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vB;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float clothH(vec3 p){float a=n3(p*vec3(9,17,9)+n3(p*6.)*3.),b=n3(p*vec3(22,38,22));return (a*.75+b*.25)*vB.w;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{float ch=clothH(vB.xyz);diffuseColor.rgb*=.80+.34*ch+(1.-vB.w)*.12;float wv=sin(vB.x*900.)*sin(vB.y*900.)*sin(vB.z*900.);diffuseColor.rgb*=1.+.05*wv*vB.w;}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float H=clothH(vB.xyz)*.016;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1);vec3 g=sign(det)*(dFdx(H)*r1+dFdy(H)*r2);normal=normalize(abs(det)*normal-g*.9);}`);
  };
  return m;
}
const Z = [Math.PI / 2, 0, 0], X90 = [0, 0, Math.PI / 2];
// ---------- weapons. Barrel +Z, origin at the pistol grip.
const D = 0x1d2026, G = 0x3a3f48, L = 0x6b727e;
export function makeGun(kind) {
  const g = new T.Group(); let p = [], muzzle, fore, grip = V(0, -.02, -.005);
  if (kind === 'ar') {
    p = [part(box(.055, .085, .34, .014), G, [0, .06, .08]), part(box(.05, .05, .2, .012), 0x3d6fd6, [0, .055, .33]), part(box(.058, .02, .2, .006), D, [0, .09, .33]), part(cyl(.013, .013, .26), D, [0, .062, .53], Z), part(cyl(.021, .021, .075), G, [0, .062, .66], Z), part(box(.04, .11, .055, .014), D, [0, -.025, -.01], [.3, 0, 0]),
    part(box(.034, .15, .068, .01), L, [0, -.04, .16], [-.16, 0, 0]), part(box(.035, .035, .13, .01), D, [0, .055, -.14]), part(box(.044, .115, .1, .016), G, [0, .028, -.24]), part(box(.046, .118, .018, .006), 0x111318, [0, .028, -.293]),
    part(box(.024, .014, .3, .004), D, [0, .11, .1]), part(cyl(.026, .026, .1), D, [0, .145, .09], Z), part(cyl(.021, .021, .104), 0x2a6cff, [0, .145, .09], Z), part(box(.018, .03, .04, .004), D, [0, .122, .09]), part(box(.012, .03, .012, .002), D, [0, .112, .42]), part(new T.TorusGeometry(.024, .005, 6, 14), D, [0, .002, .062], [0, Math.PI / 2, 0])];
    muzzle = V(0, .062, .7); fore = V(0, .03, .34);
  } else if (kind === 'pump') {
    p = [part(box(.056, .08, .24, .016), G, [0, .055, .05]), part(cyl(.019, .019, .5), D, [0, .078, .4], Z), part(cyl(.017, .017, .44), G, [0, .038, .37], Z), part(cyl(.024, .024, .03), L, [0, .078, .64], Z), part(box(.035, .062, .02, .006), D, [0, .058, .56]),
    part(box(.042, .1, .055, .016), 0x7a4a26, [0, -.015, -.045], [.65, 0, 0]), part(box(.044, .09, .23, .022), 0x7a4a26, [0, .008, -.19], [-.16, 0, 0]), part(box(.046, .112, .02, .008), 0x111318, [0, -.012, -.305], [-.16, 0, 0]), part(new T.TorusGeometry(.024, .005, 6, 14), D, [0, .0, .04], [0, Math.PI / 2, 0]), part(box(.01, .014, .012, .002), 0xffc21a, [0, .104, .64])];
    for (let i = 0; i < 4; i++) p.push(part(cyl(.009, .009, .05, 8), 0xc4312a, [-.036, .035 + (i % 2) * .024, .0 + (i >> 1) * .03], [0, 0, 0]));
    const pump = mesh([part(box(.054, .05, .15, .02), 0x7a4a26, [0, 0, 0]), ...[-.05, -.025, 0, .025, .05].map(z => part(box(.058, .054, .008, .003), 0x4c2c15, [0, 0, z]))], poly); pump.position.set(0, .036, .36); g.add(pump); g.userData.pump = pump;
    muzzle = V(0, .078, .67); fore = V(0, .01, .36);
  } else {
    p = [part(box(.054, .075, .4, .014), 0x46513a, [0, .05, .08]), part(box(.046, .05, .26, .014), 0x46513a, [0, .04, .38]), part(cyl(.013, .016, .62), D, [0, .072, .72], Z), part(box(.034, .034, .09, .008), G, [0, .072, 1.06]), part(box(.04, .11, .055, .014), 0x343c2b, [0, -.025, -.02], [.35, 0, 0]), part(box(.044, .1, .24, .02), 0x46513a, [0, .02, -.22], [-.06, 0, 0]), part(box(.038, .03, .14, .01), 0x343c2b, [0, .085, -.2]), part(box(.046, .12, .02, .008), 0x111318, [0, .012, -.345]),
    part(cyl(.022, .022, .26), D, [0, .15, .08], Z), part(cyl(.034, .024, .07), D, [0, .15, .24], Z), part(cyl(.027, .024, .05), D, [0, .15, -.07], Z), part(cyl(.029, .029, .072), 0x5a2bd0, [0, .15, .2405], Z), part(box(.016, .04, .025, .004), D, [0, .11, .02]), part(box(.016, .04, .025, .004), D, [0, .11, .15]), part(box(.036, .07, .08, .01), D, [0, -.0, .13]), part(cyl(.007, .007, .06, 8), L, [-.05, .07, .0], X90), part(sph(.013, 10, 8), L, [-.082, .066, 0])];
    muzzle = V(0, .072, 1.12); fore = V(0, .012, .36);
  }
  g.add(mesh(p, metal)); g.userData = { ...g.userData, muzzle, fore, grip, kind }; return g;
}
function makeBlueprint() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 180; const x = c.getContext('2d'); x.fillStyle = '#1c5fd0'; x.fillRect(0, 0, 256, 180); x.strokeStyle = '#ffffff55'; for (let i = 0; i < 256; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 180); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
  x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(40, 40, 90, 100); x.beginPath(); x.moveTo(30, 44); x.lineTo(85, 14); x.lineTo(140, 44); x.moveTo(160, 140); x.lineTo(225, 60); x.lineTo(225, 140); x.closePath(); x.stroke(); x.lineWidth = 8; x.strokeRect(4, 4, 248, 172);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const g = new T.PlaneGeometry(.4, .28, 16, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .5 * p.getX(i) ** 2 + .015 * Math.sin(p.getX(i) * 18)); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: .7, emissive: 0x2a6fff, emissiveMap: t, emissiveIntensity: .25 })); m.castShadow = true; const o = new T.Group(); o.add(m); return o;
}
const makePencil = () => mesh([part(cyl(.009, .009, .16, 6), 0xffc21a), part(cyl(.009, .001, .03, 6), 0xe9cfa3, [0, -.095, 0]), part(cyl(.0095, .0095, .02, 6), 0xd8556b, [0, .09, 0])], poly);

// ---------- body
let SRC;
export async function loadHero(src) { // url or ArrayBuffer
  const g = await (typeof src === 'string' ? new GLTFLoader().loadAsync(src) : new GLTFLoader().parseAsync(src, '')); SRC = { scene: g.scene, clips: Object.fromEntries(g.animations.map(c => [c.name, c])) };
  g.scene.updateMatrixWorld(true); const sk = []; g.scene.traverse(o => o.isSkinnedMesh && sk.push(o)); SRC.sk = sk;
  const geos = sk.map(s => { const n = new T.BufferGeometry(); for (const k of ['position', 'skinIndex', 'skinWeight']) n.setAttribute(k, s.geometry.attributes[k]); n.setIndex(s.geometry.index); return n; });
  SRC.base = mergeVertices(geos.length > 1 ? mergeGeometries(geos) : geos[0], 1e-4); SRC.bones = sk[0].skeleton.bones.map(b => b.name);
  SRC.bind = {}; g.scene.traverse(o => o.isBone && (SRC.bind[o.name] = { q: o.getWorldQuaternion(new T.Quaternion()), p: o.getWorldPosition(V()), l: o.quaternion.clone(), lp: o.position.clone() }));
  return SRC;
}
const REG = n => /^Head/.test(n) ? 'head' : /neck/.test(n) ? 'neck' : /foot|ball/.test(n) ? 'boot' : /calf|thigh|pelvis/.test(n) ? 'pants' : /hand|index|middle|ring|pinky|thumb/.test(n) ? 'glove' : 'cloth';
const geoCache = new Map();
function bodyGeo(skin) {
  if (geoCache.has(skin)) return geoCache.get(skin);
  const g = SRC.base.clone(), p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight; g.computeVertexNormals(); const n = g.attributes.normal.clone();
  const reg = [], bone = [], bp = new Float32Array(p.count * 4);
  const N3 = (x, y, z) => Math.sin(x * 31 + Math.sin(y * 23) * 1.7) * Math.sin(y * 37 + z * 19) * .5 + Math.sin(y * 61 + x * 17 + z * 29) * .3;
  for (let i = 0; i < p.count; i++) {
    let b = 0, w = -1; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > w) { w = sw.getComponent(i, k); b = si.getComponent(i, k); }
    const nm = SRC.bones[b], r = REG(nm), x = p.getX(i), y = p.getY(i), z = p.getZ(i); reg.push(r); bone.push(nm); bp.set([x, y, z, r === 'glove' || r === 'boot' ? .35 : r === 'head' ? 0 : 1], i * 4);
    let d = 0, f = N3(x, y, z);
    if (r === 'pants') { const k = y < .55 ? T.MathUtils.smoothstep(y, .12, .3) : 1; d = .012 + .02 * k + .006 * f * k + (y < .34 && y > .2 ? .008 : 0); if (y > .86) d = .012; }
    else if (r === 'cloth') { const ax = Math.abs(x); d = ax > .2 ? .016 + .008 * f + (ax > .6 ? .006 : 0) : .012 + .003 * f + .03 * Math.exp(-(((y - 1.09) / .09) ** 2)) + (y < 1.05 ? .012 : 0); }
    else if (r === 'boot') d = y > .1 ? .02 : .006; else if (r === 'glove') d = .004;
    p.setXYZ(i, x + n.getX(i) * d, Math.max(y + n.getY(i) * d, .001), z + n.getZ(i) * d);
  }
  g.setAttribute('bindP', new T.BufferAttribute(bp, 4)); g.computeVertexNormals();
  const idx = g.index.array, keep = []; for (let i = 0; i < idx.length; i += 3) if (![0, 1, 2].every(k => reg[idx[i + k]] === 'head' && p.getY(idx[i + k]) > 1.6)) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  g.setIndex(keep); const o = g.toNonIndexed(), P = o.attributes.position, c = new Float32Array(P.count * 3), C = {}; for (const k in skin) if (typeof skin[k] === 'number') C[k] = new T.Color(skin[k]);
  for (let t = 0; t < keep.length; t += 3) {
    const rs = [0, 1, 2].map(k => reg[keep[t + k]]), r = rs[1] === rs[2] ? rs[1] : rs[0], x = (P.getX(t) + P.getX(t + 1) + P.getX(t + 2)) / 3, y = (P.getY(t) + P.getY(t + 1) + P.getY(t + 2)) / 3, z = (P.getZ(t) + P.getZ(t + 1) + P.getZ(t + 2)) / 3, ax = Math.abs(x);
    let k = r === 'pants' ? C.pants : r === 'boot' ? C.boot : r === 'glove' ? C.glove : r === 'neck' || r === 'head' ? C.vest : C.cloth;
    if (r === 'cloth' && ax >= .47) k = C.cloth2; if (r === 'pants' && y < .19) k = C.boot;
    if (skin.paint) k = skin.paint(r, x, y, z, C, k) || k;
    for (let j = 0; j < 3; j++) k.toArray(c, (t + j) * 3);
  }
  o.setAttribute('color', new T.BufferAttribute(c, 3)); o.computeBoundingSphere(); geoCache.set(skin, o); return o;
}

const LOCO = { Walk_Loop: { L: 1.36, off: .2 }, Jog_Fwd_Loop: { L: 5.4, off: 0 }, Sprint_Loop: { L: 5.6, off: .01 }, Crouch_Fwd_Loop: { L: 1.75, off: .2 } };

export class Hero {
  constructor(skin = SKINS[0]) {
    this.skin = skin; const root = this.root = new T.Group(), model = this.model = skClone(SRC.scene); root.add(model); const B = this.B = {}; model.traverse(o => o.isBone && (B[o.name] = o));
    const sks = []; model.traverse(o => o.isSkinnedMesh && sks.push(o)); const s0 = sks[0], sm = new T.SkinnedMesh(bodyGeo(skin), clothMat({ vertexColors: true, roughness: .82, metalness: .02 })); sm.castShadow = sm.receiveShadow = true; sm.frustumCulled = false; s0.parent.add(sm); sm.position.copy(s0.position); sm.quaternion.copy(s0.quaternion); sm.scale.copy(s0.scale); sm.bind(s0.skeleton, s0.bindMatrix); sks.forEach(s => s.removeFromParent()); this.body = sm; this.own = [];
    this.mats = [sm.material]; this.outfit(skin);
    this.mx = new T.AnimationMixer(model); this.A = {}; for (const n in SRC.clips) { const a = this.mx.clipAction(SRC.clips[n]); a.play(); a.setEffectiveWeight(0); this.A[n] = a; if (!/Loop/.test(n)) { a.setLoop(T.LoopOnce); a.clampWhenFinished = true; } }
    this.phase = 0; this.w = { idle: 1, loco: 0, crouch: 0, air: 0, land: 0, dead: 0 }; this.spd = 0; this.hipOff = 0; this.back = false; this.dip = 0; this.dipV = 0; this.lean = V(); this.pv = V(); this.airT = 0; this.landT = 9; this.t = Math.random() * 9; this.ground = null; this.legW = 1; this.hold = 'ar'; this.pose = { sprint: 0, build: 0, ads: 0 }; this.kick = 0; this.recoil = 0; this.fh = [0, 0]; this.pelvisY = 0; this.reload = 0; this.swap = 0; this.place = 0;
    this.guns = {}; for (const k of ['ar', 'pump', 'sniper']) { const g = this.guns[k] = makeGun(k); g.visible = false; root.add(g); } this.plan = makeBlueprint(); this.pencil = makePencil(); root.add(this.plan, this.pencil);
    this.curl('r', 1.15, .9); this.curl('l', .8, .5); this.legPole = [V(0, 0, 1), V(0, 0, 1)];
  }
  attach(bone, m, wp) { // place with bind-pose world coordinates, then ride the bone
    const b = SRC.bind[bone], q = b.q.clone().invert(); m.position.sub(b.p).applyQuaternion(q); m.quaternion.premultiply(q); this.B[bone].add(m); return m;
  }
  outfit(s) {
    const at = (bone, parts, mat = poly) => this.attach(bone, mesh(parts, mat)); const sy = [1, -1];
    const att = (b, p, m) => at(b, p, m);
    if (s.head) s.head(att, this); else {
    const h = 1.715, zc = .022; const shell = sph(.163, 32, 22, 0, 6.2832, 0, 1.95);
    at('Head', [part(shell, s.helmet, [0, h, zc - .012], [-.12, 0, 0], [.92, 1, 1.08]), part(new T.TorusGeometry(.132, .02, 10, 28, 3.5), s.helmet, [0, h - .092, zc + .005], [Math.PI / 2, 0, -.18], [1, 1.12, 2.2]), part(new T.TorusGeometry(.162, .017, 8, 30, 2.3), s.trim, [0, h - .004, zc - .02], [0, -Math.PI / 2, 0], [1.03, 1, 1.5]), ...sy.map(k => part(cyl(.036, .036, .03, 20), s.trim, [k * .148, h - .015, zc - .01], X90)), ...sy.map(k => part(cyl(.022, .022, .036, 16), s.vest, [k * .149, h - .015, zc - .01], X90))], gloss);
    const vis = new T.Mesh(sph(.158, 30, 14, .52, 2.1, 1.12, .78), new T.MeshPhysicalMaterial({ color: 0x0a0f1a, roughness: .08, metalness: .6, clearcoat: 1, emissive: s.visor, emissiveIntensity: .55 })); vis.position.set(0, h + .012, zc + .008); vis.scale.set(.965, 1.05, 1.12); this.attach('Head', vis); this.visor = vis;
    at('Head', [part(box(.1, .012, .012, .004), s.vest, [0, h - .1, zc + .158]), part(box(.07, .012, .012, .004), s.vest, [0, h - .122, zc + .154])]);
    }
    // chest rig + pack
    if (s.rig !== false) at('spine_03', [part(box(.33, .25, .07, .03), s.vest, [0, 1.31, .145], [-.12, 0, 0]), part(box(.33, .27, .06, .03), s.vest, [0, 1.32, -.14]), ...sy.map(k => part(box(.055, .05, .28, .02), s.vest, [k * .115, 1.487, .0], [0, 0, k * -.16])), ...[-.1, 0, .1].map(x => part(box(.082, .11, .045, .014), s.pants, [x, 1.25, .2], [-.12, 0, 0])), ...[-.1, 0, .1].map(x => part(box(.084, .03, .05, .01), s.trim, [x, 1.295, .195], [-.12, 0, 0])), part(box(.09, .035, .02, .008), s.trim, [.085, 1.395, .172], [-.12, 0, 0])]);
    if (s.pack) s.pack(att, this); else at('spine_03', [part(box(.27, .33, .14, .05), s.cloth2, [0, 1.31, -.215]), part(box(.2, .13, .06, .025), s.pants, [0, 1.235, -.295]), part(box(.205, .022, .064, .008), s.trim, [0, 1.285, -.296]), part(cyl(.05, .05, .3, 18), s.trim, [0, 1.515, -.2], X90), ...sy.map(k => part(cyl(.053, .053, .022, 18), s.vest, [k * .09, 1.515, -.2], X90)), ...sy.map(k => part(box(.03, .3, .02, .008), s.vest, [k * .09, 1.31, -.289]))], poly);
    s.extra?.(att, this); if (s.rig === false) return;
    // belt, pouches
    at('pelvis', [part(new T.TorusGeometry(.152, .024, 10, 30), s.vest, [0, 1.005, -.012], [Math.PI / 2, 0, 0], [1.08, .83, 1.5]), part(box(.07, .05, .025, .01), s.trim, [0, 1.005, .128]), part(box(.1, .1, .055, .018), s.vest, [.12, .985, -.125], [0, -.5, 0]), part(box(.08, .09, .05, .018), s.vest, [-.12, .985, -.125], [0, .5, 0])]);
    sy.forEach((k, i) => {
      const S = 'lr'[i];
      at('thigh_' + S, [part(box(.05, .15, .12, .02), k > 0 ? s.vest : s.pants, [k * .185, .74, .0]), part(new T.TorusGeometry(.092, .013, 8, 24), s.vest, [k * .092, .74, .0], [Math.PI / 2, 0, 0], [1.02, 1.06, 1.3])]);
      at('calf_' + S, [part(sph(.075, 18, 12), s.vest, [k * .089, .525, .05], [0, 0, 0], [.86, 1.12, .52]), part(sph(.05, 16, 10), s.trim, [k * .089, .53, .078], [0, 0, 0], [.8, 1, .42]), part(new T.TorusGeometry(.066, .012, 8, 22), s.vest, [k * .089, .205, -.03], [Math.PI / 2, 0, 0], [.98, 1.0, 1.6])]);
      at('foot_' + S, [part(box(.098, .03, .17, .012), 0x0c0d10, [k * .089, .015, -.025]), part(box(.09, .07, .09, .03), s.boot, [k * .089, .08, .03], [.5, 0, 0]), part(box(.094, .012, .05, .005), s.trim, [k * .089, .118, .02], [.5, 0, 0])]);
      at('ball_' + S, [part(box(.102, .028, .13, .013), 0x0c0d10, [k * .089, .014, .13]), part(sph(.05, 16, 10), s.boot, [k * .089, .034, .135], [0, 0, 0], [.98, .86, 1.1])]);
      at('upperarm_' + S, [part(sph(.095, 20, 12, 0, 6.2832, 0, 1.75), s.vest, [k * .215, 1.448, -.062], [0, 0, k * -.55], [1.02, .86, .92]), part(sph(.098, 20, 4, 0, 6.2832, 1.35, .3), s.trim, [k * .215, 1.448, -.062], [0, 0, k * -.55], [1.02, .86, .92])]);
      at('lowerarm_' + S, [part(sph(.055, 16, 10), s.trim, [k * .475, 1.44, -.108], [0, 0, 0], [1.05, .85, .5]), part(cyl(.052, .047, .035, 20), s.vest, [k * .7, 1.441, -.066], X90)]);
    });
  }
  curl(s, f, th) { // wrap the fingers around whatever is held
    const k = s === 'l' ? 1 : -1, F = V(k, 0, 0), ax = v1.crossVectors(F, V(0, -1, 0)).normalize().clone(); this.fing ??= {}; const L = this.fing[s] = [];
    for (const n of ['index', 'middle', 'ring', 'pinky']) for (const j of ['01', '02', '03']) { const b = this.B[`${n}_${j}_${s}`], par = SRC.bind[b.parent.name].q; L.push([b, par.clone().invert().multiply(new T.Quaternion().setFromAxisAngle(ax, f * (j === '01' ? .8 : 1.05))).multiply(par).multiply(SRC.bind[b.name].l)]); }
    for (const j of ['02', '03']) { const b = this.B[`thumb_${j}_${s}`], par = SRC.bind[b.parent.name].q; L.push([b, par.clone().invert().multiply(new T.Quaternion().setFromAxisAngle(V(0, k, 0), -th * .5)).multiply(par).multiply(SRC.bind[b.name].l)]); }
  }
  setWorldQ(b, q) { b.parent.getWorldQuaternion(q3); b.quaternion.copy(q3.invert().multiply(q)); b.updateMatrixWorld(true); }
  rotW(b, axis, ang) { b.getWorldQuaternion(q1); q2.setFromAxisAngle(axis, ang).multiply(q1); this.setWorldQ(b, q2); }
  ik(a, b, c, target, pole, w = 1) { // analytic two-bone IK in world space
    a.getWorldPosition(v1); b.getWorldPosition(v2); c.getWorldPosition(v3); const tgt = v4.copy(target); if (w < 1) tgt.lerpVectors(v3, target, w);
    const l1 = v1.distanceTo(v2), l2 = v2.distanceTo(v3), dir = v5.subVectors(tgt, v1); let d = dir.length(); dir.normalize(); d = clamp(d, Math.abs(l1 - l2) + .01, (l1 + l2) * .9985);
    const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca); v6.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
    const e = v6.multiplyScalar(l1 * sa).addScaledVector(dir, l1 * ca).add(v1), end = v1.clone().addScaledVector(dir, d);
    q2.setFromUnitVectors(v2.clone().sub(v1).normalize(), e.clone().sub(v1).normalize()); a.getWorldQuaternion(q1); this.setWorldQ(a, q2.multiply(q1));
    b.getWorldPosition(v2); c.getWorldPosition(v3); q2.setFromUnitVectors(v3.sub(v2).normalize(), end.sub(v2).normalize()); b.getWorldQuaternion(q1); this.setWorldQ(b, q2.multiply(q1));
  }
  handQ(s, F, Uh, out) { // world rotation that points fingers along F with the back of the hand along Uh
    const k = s === 'l' ? 1 : -1, basis = (f, u) => { const z = u.clone().addScaledVector(f, -u.dot(f)).normalize(), x = f.clone().normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, z, x.clone().cross(z))); };
    return out.copy(basis(F, Uh)).multiply(basis(V(k, 0, 0), UP).invert()).multiply(SRC.bind['hand_' + s].q);
  }
  /* st: {pos, yaw, pitch, vel(Vector3), grounded, crouch, sprint, ads, build, gun, dead, h(x,z)=>ground height} */
  dispose() { this.root.traverse(o => { if (o.isMesh && o !== this.body) { o.geometry.dispose(); if (o.material.map?.isCanvasTexture) { o.material.map.dispose(); o.material.dispose(); } } }); this.body.material.dispose(); this.body.skeleton.dispose(); this.mx.stopAllAction(); this.root.removeFromParent(); }
  setHead(k) { this.headK = k; this.B.Head.scale.setScalar(k); }
  update(dt, st) {
    const w = this.w, B = this.B; this.t += dt; const vx = st.vel.x, vz = st.vel.z, sp = Math.hypot(vx, vz); this.spd = damp(this.spd, sp, 14, dt);
    this.root.position.copy(st.pos); this.root.rotation.y = 0;
    // --- which way do the legs run, relative to where the player is looking
    const moving = this.spd > .35; let off = 0; if (moving && sp > .2) { const th = wrap(Math.atan2(vx, vz) - st.yaw), a = Math.abs(th); if (this.back ? a < 1.45 : a > 1.9) this.back = !this.back; off = this.back ? wrap(th + Math.PI) : th; off = clamp(off, -1.35, 1.35); } else if (!moving) this.back = false;
    this.hipOff = damp(this.hipOff, off, st.grounded ? 11 : 6, dt);
    // --- weights
    const k = st.grounded ? 12 : 16; w.air = damp(w.air, st.grounded ? 0 : 1, st.grounded ? 16 : 15, dt); w.loco = damp(w.loco, moving ? 1 : 0, k, dt); w.crouch = damp(w.crouch, st.crouch && st.grounded ? 1 : 0, 12, dt); w.dead = damp(w.dead, st.dead ? 1 : 0, 14, dt);
    if (!st.grounded) { if (this.was) { this.airT = 0; } this.airT += dt; this.lastVy = st.vel.y; }
    if (st.grounded && !this.was && this.was !== undefined) { const f = clamp(-(this.lastVy || 0) / 11, .15, 1); this.dipV -= 2.6 * f; this.landT = 0; this.landF = f; } this.landT += dt; this.was = st.grounded;
    w.land = !moving && this.landT < .55 ? damp(w.land, clamp(this.landF * 1.1, 0, .8), 25, dt) : damp(w.land, 0, 9, dt);
    // --- gait: blend by speed, one shared phase, cadence from real stride length so feet do not slide
    const s = this.spd, wj = clamp((s - 1.3) / 4.1, 0, 1), ws = clamp((s - 6.2) / 1.6, 0, 1), g = { Walk_Loop: (1 - wj), Jog_Fwd_Loop: wj * (1 - ws), Sprint_Loop: ws }; let Ls = 0; for (const n in g) Ls += g[n] * LOCO[n].L; Ls = lerp(Ls, lerp(1.75, 2.6, clamp((s - 1) / 2, 0, 1)), w.crouch);
    const cad = clamp(s / Ls, 0, 2.1) * (st.grounded ? 1 : .3); this.phase = (this.phase + dt * cad * (this.back ? -1 : 1) + 1) % 1;
    const a = this.A, set = (n, wt, ph) => { a[n].setEffectiveWeight(wt); if (ph !== undefined) a[n].time = ((ph + LOCO[n].off) % 1) * a[n].getClip().duration; };
    const live = 1 - w.dead, air = w.air * live, gnd = (1 - air) * live, airLoco = air * .22 * w.loco, L = w.loco * (1 - w.crouch) * (1 - w.land), base = gnd;
    for (const n in g) set(n, base * L * g[n] + airLoco * g[n], this.phase); set('Crouch_Fwd_Loop', base * w.loco * w.crouch, this.phase);
    const idle = base * (1 - w.loco) * (1 - w.land); a.Idle_Loop.setEffectiveWeight(idle * (1 - w.crouch) * .15); a.Pistol_Idle_Loop.setEffectiveWeight(idle * (1 - w.crouch) * .85); a.Crouch_Idle_Loop.setEffectiveWeight(idle * w.crouch); a.Idle_Loop.time = this.t % 2.5; a.Pistol_Idle_Loop.time = this.t % 1.66; a.Crouch_Idle_Loop.time = this.t % 2.9;
    a.Jump_Start.setEffectiveWeight(air - airLoco); a.Jump_Start.time = clamp(.13 + this.airT * 1.05, 0, 1.32); a.Jump_Land.setEffectiveWeight(base * w.land); a.Jump_Land.time = clamp(.1 + this.landT * 1.6, 0, 1.2);
    if (st.dead) { this.deadT = (this.deadT || 0) + dt; } else this.deadT = 0; a.Death01.setEffectiveWeight(w.dead); a.Death01.time = clamp(this.deadT * 1.3, 0, 2.38);
    for (const n of ['Roll', 'Hit_Chest', 'Jump_Loop', 'Dance_Loop']) a[n].setEffectiveWeight(0);
    if (st.dance) { for (const n in a) a[n].setEffectiveWeight(n === 'Dance_Loop' ? 1 : 0); a.Dance_Loop.time = this.t % 1; }
    for (const n in a) a[n].enabled = true, a[n].paused = false; this.mx.update(0);
    // --- body lean into acceleration
    const ax = (vx - this.pv.x) / Math.max(dt, .004), az = (vz - this.pv.z) / Math.max(dt, .004); this.pv.set(vx, 0, vz); this.lean.x = damp(this.lean.x, clamp(ax * .006, -.16, .16), 7, dt); this.lean.z = damp(this.lean.z, clamp(az * .006, -.16, .16), 7, dt);
    const hipYaw = st.yaw + this.hipOff; this.model.rotation.set(0, 0, 0); this.model.quaternion.setFromAxisAngle(UP, hipYaw); const la = Math.hypot(this.lean.x, this.lean.z); if (la > .001) this.model.quaternion.premultiply(q1.setFromAxisAngle(v1.set(this.lean.z / la, 0, -this.lean.x / la), la * live));
    // --- landing spring (knees absorb it, feet stay planted)
    this.dipV += (-this.dip * 260 - this.dipV * 22) * dt; this.dip = clamp(this.dip + this.dipV * dt, -.3, .06);
    if (st.spin) { const c = v1.set(0, .95, 0), q = q1.setFromAxisAngle(st.spinAx, st.spin); this.model.quaternion.premultiply(q); this.model.position.copy(c).sub(c.clone().applyQuaternion(q)); } else if (st.dead || st.dance) this.model.position.set(0, 0, 0); else this.model.position.x = this.model.position.z = 0;
    this.skin.tick?.(this, dt);
    this.root.updateMatrixWorld(true);
    if (!st.dead && !st.dance) { this.feet(dt, st, air); this.upper(dt, st, hipYaw); } else { this.setHeld(null); }
    this.root.updateMatrixWorld(true);
  }
  feet(dt, st, air) {
    const B = this.B, gy = st.pos.y, H = st.h, on = 1 - air, S = ['l', 'r'], T0 = [], ex = [];
    for (let i = 0; i < 2; i++) { const f = B['foot_' + S[i]]; f.getWorldPosition(v1); T0.push(v1.clone()); let h = 0; if (H && st.grounded) { const y = H(v1.x, v1.z, gy); if (y !== null && Math.abs(y - gy) < .75) h = y - gy; } this.fh[i] = damp(this.fh[i], h * on, 22, dt); }
    const drop = Math.min(0, this.fh[0], this.fh[1]); this.pelvisY = damp(this.pelvisY, drop, 18, dt); const py = this.pelvisY + this.dip * on;
    if (Math.abs(py) > .002 || Math.abs(this.fh[0]) + Math.abs(this.fh[1]) > .004) {
      this.model.position.y = py; this.model.updateMatrixWorld(true);
      for (let i = 0; i < 2; i++) { const s = S[i], c = B['calf_' + s], t = B['thigh_' + s], f = B['foot_' + s]; f.getWorldQuaternion(q1); const fq = q1.clone(); t.getWorldPosition(v1); c.getWorldPosition(v2); f.getWorldPosition(v3); const pole = v2.clone().sub(v1.add(v3).multiplyScalar(.5)); pole.addScaledVector(v1.set(Math.sin(st.yaw + this.hipOff), 0, Math.cos(st.yaw + this.hipOff)), .06); ex[i] = T0[i].clone(); ex[i].y += this.fh[i]; this.ik(t, c, f, ex[i], pole); this.setWorldQ(f, fq); }
    } else this.model.position.y = 0;
  }
  setHeld(h) { for (const k in this.guns) this.guns[k].visible = k === h; this.plan.visible = this.pencil.visible = h === 'build'; }
  upper(dt, st, hipYaw) {
    const B = this.B, P = this.pose, tw = -this.hipOff, fw = v1.set(Math.sin(st.yaw), 0, Math.cos(st.yaw)).clone(), rt = V(-fw.z, 0, fw.x); // rt = character's right
    P.sprint = damp(P.sprint, st.sprint && !st.build && st.grounded !== undefined && this.spd > 6 ? 1 : 0, 11, dt); P.build = damp(P.build, st.build ? 1 : 0, 18, dt); P.ads = damp(P.ads, st.ads ? 1 : 0, 16, dt); P.air = this.w.air;
    // untwist the spine so the chest faces the crosshair while the legs go their own way
    const chest = lerp(1, .8, P.sprint), pit = st.pitch * lerp(.55, .15, P.sprint) - P.sprint * .02; for (const n of ['spine_01', 'spine_02', 'spine_03']) { this.rotW(B[n], UP, tw * chest / 3 - (st.build ? 0 : .1 * (1 - P.sprint))); this.rotW(B[n], rt, pit / 3); }
    // steady the chest while aiming: cancels most of the shoulder swing baked into the run
    { const c = B.spine_03; c.getWorldQuaternion(q2); const want = q1.setFromAxisAngle(rt, .1 + st.pitch * .55).clone().multiply(q3.setFromAxisAngle(UP, st.yaw - (st.build ? .05 : .32))).multiply(SRC.bind.spine_03.q); this.setWorldQ(c, q2.clone().slerp(want, .62 * (1 - P.sprint))); }
    // head keeps looking at the target, ignores most of the run bob
    const hd = B.Head, look = q1.setFromAxisAngle(rt, st.pitch * .85).clone().multiply(q2.setFromAxisAngle(UP, st.yaw)).multiply(SRC.bind.Head.q); hd.getWorldQuaternion(q2); const mix = q2.clone().slerp(look, .85); this.setWorldQ(hd, mix);
    this.recoil = damp(this.recoil, 0, 13, dt); this.swap = Math.max(0, this.swap - dt * 4.5); this.place = Math.max(0, this.place - dt * 5);
    const held = st.build ? 'build' : st.gun; this.setHeld(held); const sh = B.upperarm_r.getWorldPosition(V()), ch = B.spine_03.getWorldPosition(V()), rp = this.root.position; const loc = (g, p) => { g.position.copy(p).sub(rp); };
    const aimQ = new T.Quaternion().setFromAxisAngle(rt, st.pitch).multiply(new T.Quaternion().setFromAxisAngle(UP, st.yaw)), F = V(0, 0, 1).applyQuaternion(aimQ), U = V(0, 1, 0).applyQuaternion(aimQ);
    if (held === 'build') {
      const bob = Math.sin(this.phase * 12.566) * .012 * this.w.loco, pp = ch.clone().addScaledVector(fw, .36 + this.place * .03).addScaledVector(rt, -.15).addScaledVector(UP, -.02 + bob);
      loc(this.plan, pp.clone().addScaledVector(UP, .1)); this.plan.quaternion.copy(q1.setFromAxisAngle(UP, st.yaw + Math.PI + .25)).multiply(q2.setFromAxisAngle(V(1, 0, 0), -.75)); const hl = pp.clone().addScaledVector(rt, -.13).addScaledVector(UP, .02).addScaledVector(fw, -.06);
      this.ik(B.upperarm_l, B.lowerarm_l, B.hand_l, hl, V(0, -1, 0).addScaledVector(rt, -.55)); this.setWorldQ(B.hand_l, this.handQ('l', fw.clone().addScaledVector(UP, .35).addScaledVector(rt, .5), V(0, -1, 0).addScaledVector(rt, -.4).addScaledVector(fw, .3), new T.Quaternion()));
      const sw = Math.sin(this.place * Math.PI), hr = pp.clone().addScaledVector(rt, .3 - sw * .1).addScaledVector(UP, -.02 + sw * .1).addScaledVector(fw, -.12 + sw * .12); this.ik(B.upperarm_r, B.lowerarm_r, B.hand_r, hr, V(0, -1, 0).addScaledVector(rt, .6)); this.setWorldQ(B.hand_r, this.handQ('r', fw.clone().addScaledVector(rt, -.7).addScaledVector(UP, .1), rt.clone().addScaledVector(UP, .7), new T.Quaternion()));
      const ph = B.hand_r.getWorldPosition(V()).addScaledVector(fw, .07).addScaledVector(rt, -.06).addScaledVector(UP, .015); loc(this.pencil, ph); this.pencil.quaternion.setFromUnitVectors(UP, V(0, .8, 0).addScaledVector(rt, .4).addScaledVector(fw, -.4).normalize());
    } else if (held) {
      const g = this.guns[held], u = g.userData, ads = P.ads, sp = P.sprint, rl = this.reload;
      // ready / aim: stock in the shoulder
      const pa = sh.clone().addScaledVector(F, lerp(.2, .24, ads) - this.recoil * .06).addScaledVector(U, lerp(-.13, -.045, ads)).addScaledVector(rt, lerp(-.05, -.075, ads)); const q = aimQ.clone().multiply(q1.setFromAxisAngle(V(1, 0, 0), -this.recoil * .06 + (1 - ads) * .05 + rl * .28 + this.swap * .9)).multiply(q2.setFromAxisAngle(V(0, 1, 0), (1 - ads) * .06));
      if (rl) q.multiply(q1.setFromAxisAngle(V(0, 0, 1), rl * .35));
      // sprint: carried across the chest, swinging with the shoulders
      const sq = B.spine_03.getWorldQuaternion(new T.Quaternion()).multiply(SRC.bind.spine_03.q.clone().invert()), sF = V(0, 0, 1).applyQuaternion(sq); const pc = ch.clone().addScaledVector(rt, .12).addScaledVector(sF, .24).addScaledVector(UP, -.17); const qc = sq.clone().multiply(q1.setFromEuler(new T.Euler(-.45, .95, .15, 'YXZ')));
      const e = sp * sp * (3 - 2 * sp); pa.lerp(pc, e); q.slerp(qc, e); loc(g, pa); g.quaternion.copy(q); g.updateMatrixWorld(true);
      if (u.pump) u.pump.position.z = .36 - .1 * Math.sin(clamp(this.kick, 0, 1) * Math.PI); this.kick = Math.max(0, this.kick - dt * 2.6);
      const gF = V(0, 0, 1).applyQuaternion(q), gU = V(0, 1, 0).applyQuaternion(q), gR = V(-1, 0, 0).applyQuaternion(q), hr = pa.clone().addScaledVector(gF, -.075).addScaledVector(gU, -.005).addScaledVector(gR, .02);
      this.ik(B.upperarm_r, B.lowerarm_r, B.hand_r, hr, V(0, -1, 0).addScaledVector(rt, .75).addScaledVector(fw, -.25)); this.setWorldQ(B.hand_r, this.handQ('r', gF.clone().addScaledVector(gU, -.35).addScaledVector(gR, -.12), gR.clone().addScaledVector(gU, .3), new T.Quaternion()));
      const fz = u.pump ? u.pump.position.z : u.fore.z, lr = Math.sin(rl * Math.PI), hl = pa.clone().addScaledVector(gF, lerp(fz - .05, .13, lr)).addScaledVector(gU, u.fore.y - .055 - lr * .14).addScaledVector(gR, -.055);
      this.ik(B.upperarm_l, B.lowerarm_l, B.hand_l, hl, V(0, -1, 0).addScaledVector(rt, -.45)); this.setWorldQ(B.hand_l, this.handQ('l', gF.clone().multiplyScalar(.7).addScaledVector(gR, .75).addScaledVector(gU, .12), gU.clone().multiplyScalar(-1).addScaledVector(gR, -.55), new T.Quaternion()));
    }
    if (held) for (const s of ['l', 'r']) for (const [b, q] of this.fing[s]) b.quaternion.copy(q);
  }
  muzzleWorld(kind) { const g = this.guns[kind]; g.updateMatrixWorld(true); return g.localToWorld(g.userData.muzzle.clone()); }
  shoot() { this.recoil = 1; this.kick = 1; }
}
