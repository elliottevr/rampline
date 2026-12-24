// Procedural textures: every surface in the game is generated here, no image files.
import * as T from 'three';
export const rng = s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s), (s ^ s >>> 14) >>> 0) / 4294967296);
const P = new Float32Array(65536); { const r = rng(7); for (let i = 0; i < 65536; i++) P[i] = r(); }
// tileable value noise, px/py = period in cells
export function noise(x, y, px, py) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (a, b) => P[(((a % px + px) % px) * 157 + ((b % py + py) % py) * 1013) & 65535];
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, p, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f, p * f, p * f); a *= .5; f *= 2; } return s; }
const S = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// fn(u,v) -> [r,g,b, height, roughness]; returns {map, normalMap, roughnessMap}
export function pbr(n, fn, bump = 3, aniso = 8) {
  const col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4), rou = new Uint8Array(n * n * 4), H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, r = fn(x / n, y / n); H[i] = r[3];
    for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.max(0, Math.min(255, r[k] * 255)); col[i * 4 + 3] = 255;
    rou[i * 4] = rou[i * 4 + 2] = 0; rou[i * 4 + 1] = r[4] * 255; rou[i * 4 + 3] = 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = (H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n]) * bump * n / 256, dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * bump * n / 256, l = 1 / Math.hypot(dx, dy, 1);
    nor[i * 4] = (-dx * l * .5 + .5) * 255; nor[i * 4 + 1] = (-dy * l * .5 + .5) * 255; nor[i * 4 + 2] = (l * .5 + .5) * 255; nor[i * 4 + 3] = 255;
  }
  const mk = (d, srgb) => { const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(col, 1), normalMap: mk(nor), roughnessMap: mk(rou) };
}
// wood grain runs along V. Near-white so vertex colour tints each board.
export const wood = () => pbr(512, (u, v) => {
  const w = fbm(u * 4, v * 4, 4, 2) * .12;
  let k = 0; for (const [kx, ky, r] of [[.27, .3, .05], [.72, .78, .04]]) { const d = Math.hypot((u - kx) * 1.6, (v - ky) * .7); k += Math.exp(-d * d / (r * r)); }
  const rings = .5 + .5 * Math.sin((u + w + k * .06) * 6.283 * 11 + k * 6), fib = noise(u * 180, v * 5, 180, 5), fine = noise(u * 90, v * 14, 90, 14), crack = S(.8, .93, noise(u * 40 + w * 30, v * 3, 40, 3));
  const h = .5 + .22 * (rings - .5) + .3 * (fib - .5) - .6 * crack - .25 * k, t = .86 + .1 * (rings - .5) + .17 * (fib - .5) + .08 * (fine - .5) - .34 * crack - .3 * Math.min(1, k);
  return [t, t * .97, t * .92, h, .62 + .2 * fib];
}, 1.6);
export const grass = () => pbr(512, (u, v) => {
  const a = fbm(u * 5, v * 5, 5, 4), b = fbm(u * 22, v * 22, 22, 3), c = noise(u * 150, v * 150, 150, 150), t = .55 + .5 * a + .35 * (b - .5) + .28 * (c - .5);
  return [t * (.36 + .22 * a), t * .56, t * .16, b * .6 + c * .5, .92];
}, 2.2);
export const concrete = () => pbr(512, (u, v) => {
  const a = fbm(u * 6, v * 6, 6, 5), b = noise(u * 170, v * 170, 170, 170), g = Math.min(u, 1 - u, v, 1 - v), j = S(.0, .008, g), e = S(.008, .05, g), crack = S(.6, .75, fbm(u * 3 + 7, v * 3 + 3, 3, 2)) * S(.492, .5, a) * (1 - S(.5, .508, a)) * .25;
  const t = (.74 + .2 * (a - .5) + .1 * (b - .5) - crack * .5) * (.45 + .55 * j) * (.93 + .07 * e);
  return [t * .96, t * .98, t * 1.03, j * .8 + b * .12 + a * .3 - crack, .72 + .2 * b];
}, 2);
export const rock = () => pbr(512, (u, v) => { const a = fbm(u * 4, v * 4, 4, 6), r = Math.abs(a - .48) * 6, t = .5 + .34 * (a - .5) - .07 * S(.4, 0, r) + .08 * (noise(u * 60, v * 60, 60, 60) - .5); return [t * 1.02, t * .95, t * .86, a + .3 * Math.min(1, r), .9]; }, 5);
export const waves = () => pbr(512, (u, v) => { const h = fbm(u * 5, v * 7, 1e9, 1) * 0 + (() => { let s = 0; for (const [a, b, p, w] of [[2, 3, .3, .5], [-3, 5, 1.1, .4], [7, 2, 2.2, .22], [-6, -8, .7, .2], [13, 5, 4, .12], [-11, 15, 2.9, .09]]) s += w * Math.sin(6.2832 * (a * u + b * v) + p + 1.6 * Math.sin(6.2832 * (b * u - a * v) * .5 * 2)); return s; })(); return [1, 1, 1, h * .4 + noise(u * 40, v * 40, 40, 40) * .12, .1]; }, 1.4).normalMap;
