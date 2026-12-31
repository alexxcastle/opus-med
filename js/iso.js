// Superfici implicite per i vasi: tubi a raggio variabile uniti in modo morbido, poligonizzati con "surface nets". Unita' in cm.
import * as THREE from 'three';
const { clamp, lerp } = THREE.MathUtils;

// catena di coni arrotondati lungo una Catmull-Rom. pts: [x, y, z, r]; flat < 1 schiaccia la sezione in verticale (vene)
export function tube(pts, step = .3, flat = 1) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), L = c.getLength(), n = Math.max(2, Math.ceil(L / step)), m = pts.length - 1, S = [], v = new THREE.Vector3(); let q = null;
  for (let i = 0; i <= n; i++) { const t = i / n, k = Math.min(m - 1, Math.floor(t * m)), f = t * m - k, s = f * f * (3 - 2 * f); c.getPoint(t, v); const o = [v.x, v.y, v.z, lerp(pts[k][3], pts[k + 1][3], s)]; if (q) S.push([...q, ...o, (q[2] + o[2]) / 2, Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) / 2 + Math.max(q[3], o[3])]); q = o; }
  const f = (x, y, z) => { let b = 1e9; for (const s of S) { if (Math.abs(z - s[8]) - s[9] > b) continue; const ax = x - s[0], ay = (y - s[1]) / flat, az = z - s[2], bx = s[4] - s[0], by = (s[5] - s[1]) / flat, bz = s[6] - s[2], t = clamp((ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz), 0, 1), d = Math.hypot(ax - bx * t, ay - by * t, az - bz * t) - (s[3] + (s[7] - s[3]) * t); if (d < b) b = d; } return b * (flat < 1 ? flat + (1 - flat) * .5 : 1); };
  f.curve = c; f.box = S.reduce((b, s) => { for (const o of [0, 4]) for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], s[o + a] - s[o + 3]); b[a + 3] = Math.max(b[a + 3], s[o + a] + s[o + 3]); } return b; }, [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]);
  return f;
}
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
// unione morbida di piu' tubi
export function tree(tubes, k = .3) {
  const f = (x, y, z) => { let d = tubes[0](x, y, z); for (let i = 1; i < tubes.length; i++) d = smin(d, tubes[i](x, y, z), k); return d; };
  f.box = tubes.reduce((b, t) => b.map((v, i) => i < 3 ? Math.min(v, t.box[i]) : Math.max(v, t.box[i])), [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]); return f;
}
// quota piu' alta della superficie sopra (x, z)
export function topY(f, x, z, y1 = 1.5, y0 = -6) { let y = y1; for (let i = 0; i < 60 && y > y0; i++) { const d = f(x, y, z); if (d < .004) return y; y -= Math.max(d * .85, .006); } return y0; }

// f: distanza con segno; box: [x0,y0,z0,x1,y1,z1]; h: passo; w(p, n) -> [x, y, z, w] per l'attributo _w
export function net(f, box, h, w) {
  const [x0, y0, z0, x1, y1, z1] = box, nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, D = new Float32Array(nx * ny * nz), B = 6, R = h * B * .5 * 1.7321 + h * 1.6, I = (i, j, k) => (k * ny + j) * nx + i;
  for (let c = 0; c < nz; c += B) for (let b = 0; b < ny; b += B) for (let a = 0; a < nx; a += B) {
    const m = f(x0 + (a + B / 2) * h, y0 + (b + B / 2) * h, z0 + (c + B / 2) * h), far = Math.abs(m) > R;
    for (let k = c; k < Math.min(nz, c + B); k++) for (let j = b; j < Math.min(ny, b + B); j++) for (let i = a; i < Math.min(nx, a + B); i++) D[I(i, j, k)] = far ? m : f(x0 + i * h, y0 + j * h, z0 + k * h);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], X = [], C = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = I(i, j, k); let s = 0; for (let e = 0; e < 8; e++) if (D[q + C[e]] < 0) s |= 1 << e; if (!s || s === 255) continue;
    let n = 0, x = 0, y = 0, z = 0; for (const [a, b] of E) { const u = D[q + C[a]], v = D[q + C[b]]; if ((u < 0) === (v < 0)) continue; const t = u / (u - v), g = o => [(o & 1), (o >> 1) & 1, (o >> 2) & 1], A = g(a), Z = g(b); x += lerp(A[0], Z[0], t); y += lerp(A[1], Z[1], t); z += lerp(A[2], Z[2], t); n++; }
    id[q] = P.length / 3; P.push(x0 + (i + x / n) * h, y0 + (j + y / n) * h, z0 + (k + z / n) * h);
  }
  const sx = 1, sy = nx, sz = nx * ny, quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? X.push(a, b, c, a, c, d) : X.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = I(i, j, k), v = D[q] < 0;
    if (v !== D[q + sx] < 0) quad(id[q - sy - sz], id[q - sz], id[q], id[q - sy], v);
    if (v !== D[q + sy] < 0) quad(id[q - sz - sx], id[q - sx], id[q], id[q - sz], v);
    if (v !== D[q + sz] < 0) quad(id[q - sx - sy], id[q - sy], id[q], id[q - sx], v);
  }
  const n = P.length / 3, N = new Float32Array(n * 3), W = new Float32Array(n * 4), e = h * .45;
  for (let i = 0; i < n; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], gx, gy, gz, l;
    for (let r = 0; r < 2; r++) { const d = r ? 0 : f(x, y, z); gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (!r) { const m = clamp(d, -h * .6, h * .6); x -= gx * m; y -= gy * m; z -= gz * m; } }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; N.set([gx, gy, gz], i * 3); W.set(w ? w(x, y, z, gx, gy, gz) : [0, 0, 0, 1], i * 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('_w', new THREE.BufferAttribute(W, 4)); g.setIndex(X); return g;
}
