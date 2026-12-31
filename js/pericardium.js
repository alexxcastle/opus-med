// Pericardio: la membrana di membrane.js tesa sul cuore. Chiuso ha la forma di sempre; tagliato, i lembi si ritirano per la loro
// tensione, poi l'aiuto li porta ai bordi dello sterno e i quattro punti di trazione li tengono su, a formare la culla.
import * as THREE from 'three';
import { Membrane } from './membrane.js';
const { clamp, lerp, smoothstep } = THREE.MathUtils, XM = -.9, Z0 = -10.2, Z1 = 8.8, A0 = -8, A1 = 7.6, STAY = [[-5, -1], [-5, 1], [3.6, -1], [3.6, 1]];

export class Pericardio {
  constructor(pt, mat) { this.pt = pt; this.m = new Membrane(mat); this.mesh = this.m.mesh; this.stay = [0, 0, 0, 0]; this.tip = null; this.bS = 1; this.age = 0; }
  // forma chiusa: appoggiata sul cuore e sull'aorta, fissata sotto lo sterno
  #f = (s, z, o) => {
    const P = this.pt, { cx, b, w } = P.rim(z), W = Math.max(b + .4, 3 * P.o.b), x = cx + s * W, t = clamp(Math.abs(s) * W / (b + .4), 0, 1), yr = P.under(z, w), base = Math.max(P.top(x, z) + .16, yr - 3.2);
    o[0] = x; o[1] = Math.max(Math.min(lerp(base, yr, smoothstep(t, .55, 1)), yr + .7 + (1 - t) * .5), P.topS(x, z) + .16); o[2] = z;
  };
  // dopo ogni cambio di stato della ferita; o.peri: fronte del taglio (-40 intero, 40 finito), o.p: lembi portati ai bordi
  refresh() {
    const m = this.m, o = this.pt.o; this.mesh.visible = o.b > .02; if (!this.pt.topS) return;
    if (o.peri < -39 || !m.cut) { if (m.cut) { m.close(); this.S = null; } m.pose(this.#f, Z0 + .1, Z1 - .1); m.settle(); if (Math.abs((this.bD ?? -1) - o.b) > .02) { m.dressed = 0; this.bD = o.b; } this.#show(); this.asleep = 1; }
    if (o.peri > -39 && o.b > .02) this.#cut();
    if (m.cut && this.asleep && Math.abs(o.b - this.bS) > 1e-4) this.#shut();
  }
  #x(z) { return (this.tip ?? XM) + .045 * Math.sin(z * 5.1) + .035 * Math.sin(z * 11.3 + 1); }
  #cut() {
    const m = this.m, o = this.pt.o, jump = !m.cut && o.peri > 39, n = m.v1; if (!m.cut) { this.S = null; this.bS = o.b; m.cutTo(A0, this.#x(A0)); }
    if (o.peri < 39) m.cutTo(o.peri, this.#x(o.peri));
    else { this.tip = null; const e = jump ? 1 : o.p; for (let z = Math.max(m.z0 + m.v1 / (m.nv - 1) * (m.z1 - m.z0), A0); z < lerp(A1, Z1, e); z += .25) m.cutTo(z, this.#x(z)); m.cutUp(lerp(A0, Z0, e), XM); }
    if (jump) { this.#plan(); this.#lay(); for (let i = 0; i < 26; i++) this.#go(1 / 60, 3); this.#sleep(); } else if (m.topo || n !== m.v1 || (o.p > .001 && o.p < .999)) { this.asleep = 0; m.awake = Math.max(m.awake, 1.6); }
  }
  // dove finiscono bordi e inserzioni quando i lembi sono portati ai lati: lungo la parete della culla, per la lunghezza che il tessuto ha davvero
  #plan() {
    const m = this.m, P = this.pt, { nu, nv, r, k } = m; this.row = [];
    for (let v = 0; v < nv; v++) {
      const z = r[v * nu * 3 + 2], { cx, b, w } = P.rim(z), yr = P.under(z, w), rp = smoothstep(Math.min(z - m.z0, m.z1 - z), .1, 3), R = { z, cx, b, w, yr, rp, deep: [], wall: [] }, c = m.cu[v] < 0 ? 0 : r[(v * nu + m.cu[v]) * 3] - cx, W = Math.abs(r[v * nu * 3] - cx);
      for (const q of [-1, 1]) { const L = Math.max(.5, (W - q * c) / k.teso * 1.02 - .45); let l = 0, pv = P.wall(z, q, 0), d = pv; const T = [pv]; for (let i = 1; i <= 30; i++) { const n = P.wall(z, q, i / 30); T.push(n); const e = Math.hypot(n[0] - pv[0], n[1] - pv[1]); if (l < L) { const t = clamp((L - l) / (e || 1), 0, 1); d = [lerp(pv[0], n[0], t), lerp(pv[1], n[1], t)]; } l += e; pv = n; } R.deep.push(d); R.wall.push(T); }
      this.row.push(R);
    }
    this.st = STAY.map(([z, q]) => ({ v: clamp(Math.round(m.row(z)), 2, nv - 3), q, e: P.edge(z, q) }));
  }
  #edge(R, q, sag) { return [R.cx + q * (R.b * R.rp + .02), R.yr + (.55 - sag) * R.w]; }
  // posa di partenza quando si entra a petto gia' aperto
  #lay() { const m = this.m, { p, q, r, nu, nv } = m; m.settle(); for (let v = 0; v < nv; v++) { const R = this.row[v]; for (let u = 0; u < nu; u++) for (const sd of u === m.cu[v] && m.dup(v) ? [-1, 1] : [Math.sign(u - m.cu[v]) || -1]) { const i = m.id(u, v, sd) * 3, g = sd > 0 ? 1 : 0, t = clamp(sd > 0 ? (u - m.cu[v]) / (nu - 1 - m.cu[v]) : (m.cu[v] - u) / m.cu[v], 0, 1), E = this.#edge(R, sd, 0), D = R.deep[g]; p[i] = lerp(r[i], lerp(E[0], D[0], Math.sin(t * 1.57)), R.rp); p[i + 1] = lerp(r[i + 1], lerp(E[1], D[1], t), R.rp); } } m.topo = 1; m.awake = 3; m.draw(); for (let v = 0; v < nv; v++) if (m.dup(v)) { const R = this.row[v], i = (m.n0 + v) * 3, E = this.#edge(R, 1, 0); p[i] = lerp(r[i], E[0], R.rp); p[i + 1] = lerp(r[i + 1], E[1], R.rp); } q.set(p); }

  #hold = (p, q, h) => {
    const m = this.m, { nu, nv, r } = m, op = this.op, ke = 1 - Math.exp(-h * 11 * op);
    for (let v = 0; v < nv; v++) {
      const R = this.row?.[v], mv = R ? op * R.rp : 0;
      for (const [u, g] of [[0, 0], [nu - 1, 1]]) { const i = (v * nu + u) * 3; for (let c = 0; c < 2; c++) p[i + c] = mv ? lerp(r[i + c], R.deep[g][c], mv) : r[i + c]; p[i + 2] = r[i + 2]; }
      if (!R || !op) continue;
      if (m.dup(v)) for (const sd of [-1, 1]) { const i = m.id(m.cu[v], v, sd) * 3, E = this.#edge(R, sd, this.sag * this.hang[v * 2 + (sd > 0 ? 1 : 0)]), f = ke * (this.sag ? .45 : 1); p[i] += (E[0] - p[i]) * f; p[i + 1] += (E[1] - p[i + 1]) * f; p[i + 2] += (R.z - p[i + 2]) * f * .5; }
      // di lato il pericardio e' unito alla pleura: i lembi aderiscono alla parete e non la attraversano
      if (mv > .3) for (let u = 1; u < nu - 1; u++) for (const sd of u === m.cu[v] ? (m.dup(v) ? [-1, 1] : [1]) : [Math.sign(u - m.cu[v])]) { const i = m.id(u, v, sd) * 3, T = R.wall[sd > 0 ? 1 : 0], y = p[i + 1]; let lim = R.b - .02; if (y < R.yr) { let j = 1; while (j < 30 && T[j][1] > y) j++; const a = T[j - 1], b = T[j]; lim = Math.abs(lerp(a[0], b[0], clamp((a[1] - y) / (a[1] - b[1] || 1), 0, 1)) - R.cx) - .07; } const d = sd * (p[i] - R.cx) - lim; p[i] -= sd * d * (d > 0 ? .5 : .10) * mv; }
    }
    if (op) for (let i = 0; i < 4; i++) { const k = this.sk[i]; if (!k) continue; const s = this.st[i]; if (!m.dup(s.v)) continue; const j = m.id(m.cu[s.v], s.v, s.q) * 3; p[j] = lerp(p[j], s.e.x, k); p[j + 1] = lerp(p[j + 1], s.e.y, k); p[j + 2] = lerp(p[j + 2], s.e.z, k); q[j] = p[j]; q[j + 1] = p[j + 1]; q[j + 2] = p[j + 2]; }
  };
  #go(dt, sub) {
    const m = this.m, o = this.pt.o, { nu, nv, r, a } = m, za = r[m.v0 * nu * 3 + 2], zb = r[m.v1 * nu * 3 + 2]; if (o.p > 0 && !this.row) this.#plan(); this.op = o.peri > 39 ? smoothstep(o.p, 0, 1) : 0; if (o.p <= 0) this.row = null;
    // davanti al taglio il sacco aderisce ancora al cuore: il tessuto si libera man mano che la lama avanza
    for (let v = 0; v < nv; v++) { const z = r[v * nu * 3 + 2], d = Math.max(za - z, z - zb, 0), k = .34 * smoothstep(d, .1, 2.4) * (1 - this.op); for (let u = 0; u < nu; u++) a[v * nu + u] = k; a[m.n0 + v] = k; }
    const on = this.stay.some(Boolean); this.sag = lerp(this.sag || 0, on ? .5 : 0, 1 - Math.exp(-dt * 5)); this.sk = this.stay.map((s, i) => lerp(this.sk?.[i] || 0, s ? 1 : 0, 1 - Math.exp(-dt * 14)));
    if (this.row && on && !this.hang) { this.hang = new Float32Array(nv * 2); for (let v = 0; v < nv; v++) for (let g = 0; g < 2; g++) { let d = 9; STAY.forEach(([z, q]) => { if ((q > 0 ? 1 : 0) === g) d = Math.min(d, Math.abs(z - this.row[v].z)); }); this.hang[v * 2 + g] = smoothstep(d, 0, 3.4); } } this.hang ??= new Float32Array(nv * 2);
    const go = m.step(dt, this.pt.bed, this.#hold, sub); for (const e of [1, -1]) if (!this.op && m.strain(e) > m.k.rotto) { const R = e > 0 ? m.v1 + 1 : m.v0 - 1; if (R > 1 && R < nv - 2) { const z = m.z0 + R / (nv - 1) * (m.z1 - m.z0); e > 0 ? m.cutTo(z, this.#x(z)) : m.cutUp(z, this.#x(z)); this.torn = (this.torn || 0) + 1; } } return go;
  }
  #show() { const m = this.m, W = m.A.w.array, { p, N } = m, P = this.pt; m.draw(); for (let i = 0; i < N; i++) { const k = 1 - smoothstep(p[i * 3 + 1] - P.bed(p[i * 3], p[i * 3 + 2]), .10, .55); W[i * 4 + 2] = W[(N + i) * 4 + 2] = k; } m.rim.forEach(([a, b], i) => { for (let h = 0; h < 4; h++) W[(2 * N + i * 4 + h) * 4 + 2] = W[(h & 1 ? b : a) * 4 + 2]; }); m.A.w.needsUpdate = true; }
  #sleep() { this.asleep = 1; this.S = this.m.p.slice(); this.bS = this.pt.o.b; this.#show(); }
  // chiusura dello sterno: i lembi seguono i margini, senza fisica
  #shut() { const m = this.m, o = this.pt.o, S = this.S ??= m.p.slice(), b0 = this.bS; for (let i = 0; i < m.N; i++) { const k = i * 3, z = S[k + 2], b1 = o.b, { w } = this.pt.rim(z), c0 = lerp(-2, XM, b0), c1 = lerp(-2, XM, b1), W = 6.6 * w; m.p[k] = c1 + (S[k] - c0) * (W * b1 + .4) / (W * b0 + .4); m.p[k + 1] = S[k + 1] + .55 * w * (b1 - b0); } this.#show(); }
  // un fotogramma; vero se la superficie si e' mossa
  step(dt, stay) {
    if (this.asleep && stay.some((s, i) => !!s !== !!this.stay[i])) { this.asleep = 0; this.m.awake = 1.5; } this.stay = stay.map(Boolean); if (this.asleep || !this.m.cut) return false;
    const go = this.#go(Math.max(dt, 1e-3), this.low ? 4 : 6); if (go) this.#show(); else this.#sleep(); this.age += dt; const hd = !go || this.age > .14; if (hd) this.age = 0; return hd;
  }
}
