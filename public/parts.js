// Small modelling kit shared by the outfits and the guns.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export function part(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), new T.Vector3(...scl)));
  const c = new T.Color(color), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  g.setAttribute('color', new T.BufferAttribute(a, 3)); return g;
}
export const box = (w, h, d, r = .01) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), cyl = (a, b, h, n = 16) => new T.CylinderGeometry(a, b, h, n), sph = (r, a = 20, b = 14, ...x) => new T.SphereGeometry(r, a, b, ...x), tor = (r, t, a = 28, b = 10, arc = 6.2832) => new T.TorusGeometry(r, t, b, a, arc), cone = (r, h, n = 16) => new T.ConeGeometry(r, h, n);
export const mesh = (parts, mat) => { const m = new T.Mesh(mergeGeometries(parts), mat); m.castShadow = true; m.receiveShadow = true; return m; };
export const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55 }), poly = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .08 }), soft = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92 }), gloss = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .28, metalness: .1, clearcoat: .8, clearcoatRoughness: .2 });
export function label(w, h, px, draw) { const c = document.createElement('canvas'); c.width = px; c.height = px * h / w | 0; draw(c.getContext('2d'), c.width, c.height); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, roughness: .8, transparent: true, side: T.DoubleSide })); return m; }
