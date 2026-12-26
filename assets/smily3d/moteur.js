/* moteur.js : Smily animable dans une page (WebGL 2, sans bibliothèque).
   Données : window.SMILY3D (web_export.py). Pose = 90 nombres (voir smily_anime.py) → os → image. Lumière, ombres et relief des traits : relevés sur les originaux Gemini. */
(function () {
"use strict";
const { sin, cos, PI, sqrt, hypot, min, max, abs, exp } = Math, rad = PI / 180;
const doux = u => { u = min(max(u, 0), 1); return u * u * (3 - 2 * u); };
/* ---------- matrices : tableaux de 12 nombres (3 lignes de 4) ---------- */
const mul = (a, b) => { const o = new Float64Array(12); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) o[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0); return o; };
const inv = m => { const [a, b, c, x, d, e, f, y, g, h, i, z] = m, A = e * i - f * h, B = c * h - b * i, C = b * f - c * e, D = f * g - d * i, E = a * i - c * g, F = c * d - a * f, G = d * h - e * g, H = b * g - a * h, I = a * e - b * d, q = 1 / (a * A + b * D + c * G), o = [A, B, C, 0, D, E, F, 0, G, H, I, 0].map(v => v * q); for (let k = 0; k < 3; k++) o[k * 4 + 3] = -(o[k * 4] * x + o[k * 4 + 1] * y + o[k * 4 + 2] * z); return o; };
const M = (R, t) => [R[0], R[1], R[2], t[0], R[3], R[4], R[5], t[1], R[6], R[7], R[8], t[2]];
const R3 = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
const rx = d => { const c = cos(d * rad), s = sin(d * rad); return [1, 0, 0, 0, c, -s, 0, s, c]; }, ry = d => { const c = cos(d * rad), s = sin(d * rad); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, rz = d => { const c = cos(d * rad), s = sin(d * rad); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const rot = m => [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]], pt = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]], v3 = (R, p) => [R[0] * p[0] + R[1] * p[1] + R[2] * p[2], R[3] * p[0] + R[4] * p[1] + R[5] * p[2], R[6] * p[0] + R[7] * p[1] + R[8] * p[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => hypot(a[0], a[1], a[2]), unit = a => { const l = max(len(a), 1e-12); return [a[0] / l, a[1] / l, a[2] / l]; }, col = (x, y, z) => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
const autour = (k, d) => { k = unit(k); const a = d * rad, s = sin(a), c = 1 - cos(a), [x, y, z] = k; return [1 + c * (x * x - 1), -s * z + c * x * y, s * y + c * x * z, s * z + c * x * y, 1 + c * (y * y - 1), -s * x + c * y * z, -s * y + c * x * z, s * x + c * y * z, 1 + c * (z * z - 1)]; };
const amene = (a, b) => { a = unit(a); b = unit(b); const v = cross(a, b), c = dot(a, b); if (c < -.99999) return autour(abs(a[1]) < .9 ? cross(a, [0, 1, 0]) : cross(a, [1, 0, 0]), 180); const k = 1 / (1 + c), [x, y, z] = v; return [1 + k * (-y * y - z * z), -z + k * x * y, y + k * x * z, z + k * x * y, 1 + k * (-x * x - z * z), -x + k * y * z, -y + k * x * z, x + k * y * z, 1 + k * (-x * x - y * y)]; };
const repere = (t, w, s) => { t = unit(t); w = unit(add(w, t, -dot(w, t))); const x = [-s * w[0], -s * w[1], -s * w[2]]; return col(x, t, cross(x, t)); };
const devant = (t, f) => { t = unit(t); const z = unit(add(f, t, -dot(f, t))); return col(cross(t, z), t, z); };
/* un morceau de bras glisse sur la boule au lieu d'y entrer */
const HORS = [0, 1.045, 1.125, 1.13], LM = .22, HPOING = .13, dehors = (o, d, l, r, q) => { const e = [q ** -.5, q ** -.5, q]; for (let i = 0; i < 5; i++) { const E = add(o, d, l).map((v, j) => v / e[j]), n = len(E); if (n >= r - 1e-4) break; d = unit(sub(E.map((v, j) => v * r / n * e[j]), o)); } return d; };
/* courbe douce de a à b (tangentes u, v × l) : point et sens */
const hermite = (a, b, u, v, l, t) => { const q = t * t, w = q * t, h = [2 * w - 3 * q + 1, (w - 2 * q + t) * l, 3 * q - 2 * w, (w - q) * l], g = [6 * q - 6 * t, (3 * q - 4 * t + 1) * l, 6 * t - 6 * q, (3 * q - 2 * t) * l], m = k => [0, 1, 2].map(i => k[0] * a[i] + k[1] * u[i] + k[2] * b[i] + k[3] * v[i]); return [m(h), unit(m(g))]; };
const dir = (s, a, f) => { a *= rad; f *= rad; return [s * cos(a) * cos(f), -sin(f), sin(a) * cos(f)]; };

/* ---------- pose : nombres → matrice de chaque os ---------- */
class Rig {
  constructor(D) {
    this.D = D; this.r = D.rig; this.i = {}; let k = 0; for (const [n, c] of D.champs) { this.i[n] = [k, c]; k += c; } this.n = k;
    this.os = D.os; this.no = {}; D.os.forEach((o, i) => { this.no[o.n] = i; o.inv = inv(o.m); }); for (const o of D.os) o.rel = o.p ? mul(D.os[this.no[o.p]].inv, o.m) : o.m; this.A = D.os.map(() => null);
  }
  v(p, n) { const [k, c] = this.i[n]; return c === 1 ? p[k] : p.subarray ? p.subarray(k, k + c) : p.slice(k, k + c); }
  pose(p) {
    const r = this.r, A = this.A, no = this.no, os = this.os, v = n => this.v(p, n), pose = (n, m) => { A[no[n]] = m; return m; };
    const local = (n, R, t, s) => { const o = os[no[n]], L = R || t || s ? (() => { const q = R || [1, 0, 0, 0, 1, 0, 0, 0, 1], e = s || [1, 1, 1], d = t || [0, 0, 0]; return [q[0] * e[0], q[1] * e[1], q[2] * e[2], d[0], q[3] * e[0], q[4] * e[1], q[5] * e[2], d[1], q[6] * e[0], q[7] * e[1], q[8] * e[2], d[2]]; })() : null, b = o.p ? mul(A[no[o.p]], o.rel) : o.rel; return pose(n, L ? mul(b, L) : b); };
    const Wr = pose("racine", M(rz(v("tour")), [v("ax"), v("ay"), v("az")])), C = pose("corps", mul(Wr, M(R3(R3(rz(v("cap")), rx(v("pen"))), ry(v("rou"))), [v("x"), v("y"), r.BZ + v("z")]))), Rc = rot(C), q = v("sq"); local("boule", null, null, [q ** -.5, q ** -.5, q]);
    local("visage", R3(R3(R3(rx(r.REGARD), rz(v("vz"))), rx(-v("vx"))), ry(v("vr"))));
    const tr = v("triste"), bo = v("bouche"), cil = v("cil"), O = this.D.oeils, eg = v("oeil_g"), ed = v("oeil_d"); this.traits = [];
    for (const o of os) {
      if (o.p !== "visage" || o.n === "bandeau") continue; const f = o.n.split("_")[0], c = o.n.endsWith("_g") ? eg : ed; let w, sx = 1, sz = 1;
      if (f === "sourire") { w = 1 - tr; sx = bo[0]; sz = bo[1]; } else if (f === "bouche" || f === "joue") w = tr; else if (f === "sourcil") w = tr; else if (f === "tombe") w = tr * cil; else w = (tr < .5 ? 1 : 0) * (c[O.indexOf(f)] || 0);
      if (w <= .004) { A[no[o.n]] = null; continue; }
      if (f === "sourire" || f === "bouche" || f === "joue" || f === "sourcil") { sx *= max(w, .02); sz *= max(w, .02); } else { sx *= 1 + .10 * (1 - w); sz *= max(w, .10); }
      local(o.n, null, null, [sx, 1, sz]); this.traits.push({ n: o.n, w, sx, sz });
    }
    const opt = (n, w, R, t) => w > .004 ? local(n, R, t, [w, w, w]) : (A[no[n]] = null); opt("bandeau", v("bandeau"), R3(rx(-.4 * (v("vx") - r.REGARD)), ry(.5 * v("vr"))));
    for (const [s, k] of [[-1, "g"], [1, "d"]]) {
      /* le bras plie comme une tige souple : une courbe sans cassure par le coude et le poignet, un os tous les 6es, et la torsion répartie jusqu'à la main (bras() de smily_anime.py) */
      { const b = v("b" + k), t0 = [s * cos(r.A0), 0, -sin(r.A0)], Q = [], P = [add([r.S0[0] * s, r.S0[1], r.S0[2]], dir(s, b[0], b[1]), -r.RENTRE * doux((b[0] + 28) / 40))]; let t = t0, w = [0, -1, 0], e = w;
      for (let i = 0; i < 4; i++) { const l = i < 3 ? r.SEG[i] : LM, d = dehors(P[i], dir(s, b[2 * i], b[2 * i + 1]), l, HORS[i] - (i === 3 ? HPOING * v("m" + k)[2] : 0), q); w = v3(amene(t, d), w); t = d; P.push(add(P[i], d, l)); Q.push(d); }
      const T = [unit(add(Q[0].map(q => 1.5 * q), Q[1], -.5)), unit(add(Q[0], Q[1])), unit(add(Q[1], Q[2])), Q[3]], S = r.SEG, lo = [0, S[0], S[0] + S[1]], N = r.NB, hb = (lo[2] + S[2]) / N, F = []; t = t0;
      for (let j = 0; j < N; j++) { const x = j * hb, i = x < lo[1] ? 0 : x < lo[2] ? 1 : 2, [a, d] = hermite(P[i], P[i + 1], T[i], T[i + 1], S[i], (x - lo[i]) / S[i]); e = v3(amene(t, d), e); t = d; F.push([a, d, e]); }
      e = v3(amene(t, Q[3]), e); const tor = Math.atan2(dot(cross(e, w), Q[3]), dot(e, w)) / rad - s * b[8]; F.forEach(([a, d, u], j) => pose(`bras${j + 1}_${k}`, mul(C, M(repere(d, v3(autour(d, tor * j / N), u), s), a)))); pose("main_" + k, mul(C, M(repere(Q[3], v3(autour(Q[3], -s * b[8]), w), s), P[3]))); }
      const H = A[no["main_" + k]], ax = col([H[1], H[5], H[9]], [-s * H[0], -s * H[4], -s * H[8]], [H[2], H[6], H[10]]), ho = [H[3], H[7], H[11]], m = v("m" + k);
      r.ND.forEach((d, j) => {
        const g = [[0, 0, 0], [0, 0, 0]]; let gr = 0; r.GABARIT.forEach((G, a) => { gr += m[a] * r.GROS[a][j]; for (let u = 0; u < 2; u++) for (let e = 0; e < 3; e++) g[u][e] += m[a] * G[j][u][e]; }); const a = [r.DOIGTS[d][0], r.DOIGTS[d][1], 0], L = os[no[`${d}2_${k}`]].l;
        [[a, g[0]], [g[0], g[1]]].forEach(([u, z], i) => { const e = sub(z, u), R = repere(v3(ax, unit(e)), v3(ax, [0, 1, 0]), s), st = len(e) / L, m4 = M(R, add(ho, v3(ax, u))); for (let y = 0; y < 3; y++) { m4[y * 4] *= gr; m4[y * 4 + 1] *= st; m4[y * 4 + 2] *= gr; } pose(`${d}${i + 1}_${k}`, m4); });
      });
      opt("haltere_" + k, v("haltere"));
      const [dx, dy, h, tan, tou, bas] = v("p" + k), Rp = R3(R3(rz(tou), rx(tan)), ry(bas)); let zm = 9; for (const e of r.SEMELLE) zm = min(zm, Rp[6] * e[0] * s + Rp[7] * e[1] + Rp[8] * e[2]);
      const c = pt(Wr, [s * r.CHEVILLE[0] + dx, r.CHEVILLE[1] + dy, h - zm]), hh = pt(C, [r.HANCHE[0] * s, r.HANCHE[1], r.HANCHE[2]]), e0 = sub(c, hh), Dd = len(e0), L = max(r.LJ, Dd / 2 * 1.0005), e = unit(e0); let f = v3(Rc, [s * .18, -1, 0]); f = unit(add(f, e, -dot(f, e))); const g = add(add(hh, c).map(q => q / 2), f, sqrt(max(L * L - Dd * Dd / 4, 0)));
      pose("cuisse_" + k, M(devant(sub(g, hh), f), hh)); pose("tibia_" + k, M(devant(sub(c, g), f), g)); pose("pied_" + k, M(R3(rot(Wr), Rp), c));
    }
    opt("gourde", v("gourde")); for (const n of ["z1", "z2", "z3"]) { const q = v(n); opt(n, q[0], null, [q[1], q[2], q[3]]); }
    v("etoiles").forEach((w, i) => opt("etoile" + (i + 1), w, ry(25 * (1 - w)), [0, 0, v("etz")])); v("traits").forEach((w, i) => opt("trait" + (i + 1), w)); return A;
  }
}

/* ---------- animations : images à 30 par seconde, reliées ; passage d'un geste à l'autre en douceur ---------- */
class Gestes {
  constructor(D, bin) { this.D = D; this.rig = null; this.G = {}; for (const n in D.gestes) { const g = D.gestes[n]; this.G[n] = { ...g, q: new Uint16Array(bin, g.o, g.n * g.v.length) }; } this.n = D.repos.length; }
  a(nom, t, o) {
    const g = this.G[nom], c = g.v.length; o = o || new Float32Array(this.n); o.set(g.lo); let u = ((t / g.T) % 1 + 1) % 1 * g.n, i = Math.floor(u), f = u - i, j = (i + 1) % g.n; i %= g.n;
    for (let k = 0; k < c; k++) o[g.v[k]] += (g.q[i * c + k] * (1 - f) + g.q[j * c + k] * f) / 65535 * g.e[k]; return o;
  }
}
function melange(rig, a, b, u) {
  const o = new Float32Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * u;
  for (const n of ["oeil_g", "oeil_d"]) { const [k, c] = rig.i[n]; let fa = 0, fb = 0; for (let i = 1; i < c; i++) { if (a[k + i] > a[k + fa]) fa = i; if (b[k + i] > b[k + fb]) fb = i; } if (fa !== fb) for (let i = 0; i < c; i++) o[k + i] = u < .5 ? a[k + i] * max(1 - 2.2 * u, .1) : b[k + i] * max(2.2 * u - 1.2, .1); }
  const t = rig.i.triste[0]; if (a[t] !== b[t]) o[t] = doux((u - .25) * 2) > .5 ? max(b[t], .0) : a[t]; return o;
}

/* ---------- couleurs et lumière ---------- */
const COMMUN = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D u_lum, u_env, u_tr; uniform vec3 u_dev; /* t, k, (libre) */ uniform vec2 u_vert; /* rho, bleu */ uniform mat3 u_rv; /* monde → caméra */ uniform vec3 u_oeil; uniform float u_ortho;
uniform float u_lod; uniform vec4 u_boule; uniform float u_cacheB; uniform int u_nc; uniform vec4 u_ca[20]; uniform vec4 u_cb[20]; uniform float u_sol;
const float A_[8] = float[8](ANGLES);
vec2 octa(vec3 d) { d /= abs(d.x) + abs(d.y) + abs(d.z); vec2 p = d.xy; if (d.z < 0.) p = (1. - abs(p.yx)) * vec2(p.x >= 0. ? 1. : -1., p.y >= 0. ? 1. : -1.); return p * .5 + .5; }
float env(vec3 d, float couche) { vec2 p = octa(d) * 31. / 32. + .5 / 32.; float c = clamp(couche, 0., 8.), a = floor(c), f = c - a; p = clamp(p, .5 / 32., 31.5 / 32.); float x = texture(u_env, vec2((p.x + a) / 9., p.y)).r; return f > .001 ? mix(x, texture(u_env, vec2((p.x + a + 1.) / 9., p.y)).r, f) : x; }
float irr(vec3 n) { return env(n, 0.); }
float ciel(vec3 d, float a) { int i = 0; for (int k = 0; k < 7; k++) if (a > A_[k + 1]) i = k + 1; float f = i < 7 ? clamp((a - A_[i]) / (A_[i + 1] - A_[i]), 0., 1.) : 0.; return env(d, 1. + float(i) + f); }
/* part du ciel cachée par une boule (formule exacte, coupée à l'horizon) */
float cachee(vec3 p, vec3 n, vec3 c, float r) { vec3 d = c - p; float l = length(d), h = max(l / r, 1.0001), nl = dot(n, d) / l, h2 = h * h, k2 = 1. - h2 * nl * nl, o = max(0., nl) / h2; if (k2 > .001) { o = nl * acos(clamp(-nl * sqrt((h2 - 1.) / max(1. - nl * nl, 1e-5)), -1., 1.)) - sqrt(k2 * (h2 - 1.)); o = (o / h2 + atan(sqrt(k2 / (h2 - 1.)))) / 3.14159265; } return max(o, 0.); }
vec3 vers(vec3 p) { return u_ortho > .5 ? u_oeil : normalize(u_oeil - p); }
/* normale vue de la caméra, corrigée de la perspective */
vec3 vue(vec3 n, vec3 p) { vec3 a = u_rv * n; if (u_ortho > .5) return a; vec3 v = u_rv * vers(p); vec3 x = normalize(cross(vec3(0., 1., 0.), v)), y = cross(v, x); return vec3(dot(a, x), dot(a, y), dot(a, v)); }
vec4 lum(vec3 nv) { vec2 q = nv.xy; float l = length(q); if (nv.z < 0.) q /= max(l, 1e-4); q *= min(1., .985 / max(l, .985)); return texture(u_lum, vec2(q.x, -q.y) * (128. / 129.) * .5 + .5); }
/* lumière perdue derrière la boule, les bras, les jambes, les chaussures ; une surface blanche en renvoie une partie */
float ombre(vec3 p, vec3 n, float E, float creux, int nc) {
  float o = 0.;
  if (u_cacheB > 0.) { vec3 c = u_boule.xyz; float f = cachee(p + n * .002, n, c, u_boule.w * .998); if (f > .002) { vec3 d = normalize(c - p); float a = asin(min(.999, u_boule.w / max(length(c - p), u_boule.w * 1.001))); vec3 dv = u_rv * d; o += f * max(ciel(dv, a) - .8 * irr(-dv) * mix(.35, .9, clamp(length(c - p) - u_boule.w, 0., 1.)), 0.) * u_cacheB; } }
  for (int i = 0; i < nc; i++) { vec3 a = u_ca[i].xyz, b = u_cb[i].xyz, ab = b - a; float h = clamp(dot(p + n * .04 - a, ab) / max(dot(ab, ab), 1e-6), 0., 1.), r = u_ca[i].w; vec3 c = a + ab * h, d = c - p; float l2 = dot(d, d); if (r * r < .004 * l2 || (u_cacheB > 0. && l2 < r * r * .78)) continue; float f = cachee(p, n, c, r) * (u_cacheB > 0. ? smoothstep(.78, .93, l2 / (r * r)) : 1.); if (f > .001) { vec3 dv = u_rv * (d / sqrt(l2)); o += f * max(ciel(dv, asin(min(.999, r / sqrt(l2)))) - u_cb[i].w * irr(-dv), 0.); } }
  if (u_sol > 0.) { float f = .5 - .5 * n.z; if (f > .001) o += f * exp(-max(p.z, 0.) * 1.1) * max(ciel(u_rv * vec3(0., 0., -1.), 1.5) - .05, 0.) * u_sol; }
  float v = max(E * creux - o * mix(.6, 1., creux), 0.) / max(E, 1e-4); return E * min(sqrt(v * v + .016), max(v, 1.));
}
vec3 courbe(vec3 x) { x *= u_dev.y; float t = u_dev.x; return mix(x, t + (1. - t) * (1. - exp(-(max(x, vec3(t)) - t) / (1. - t))), step(vec3(t), x)); }
vec3 srgb(vec3 v) { return mix(v * 12.92, 1.055 * pow(max(v, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), v)); }
vec4 fini(vec3 c) {
  c = clamp(srgb(courbe(max(c, vec3(0.)))), 0., 1.) * 255.; float L = dot(c, vec3(.299, .587, .114)), u = pow(clamp((238. - L) / 95., 0., 1.), .8), m = max(max(c.r, c.g), c.b) - min(min(c.r, c.g), c.b), w = clamp((26. - m) / 16., 0., 1.) * clamp(L / 60., 0., 1.);
  c = c * (1. - .6 * w) + L * .6 * w + w * u * vec3(2.9, -.7, -3.7) + w * (1. - u) * vec3(.2, 0., -.8); return vec4(clamp(c / 255., 0., 1.), 1.);
}
/* dans sa maison : la lumière relevée sur le Smily de Gemini (lumiere_maison.py), au lieu de celle du studio */
uniform float u_jour; uniform vec3 u_jb[9], u_jv[4];
vec3 jour(vec3 n) { n.z = max(n.z, 0.); n = normalize(n); return max(u_jb[0] + u_jb[1] * n.x + u_jb[2] * n.y + u_jb[3] * n.z + u_jb[4] * n.x * n.y + u_jb[5] * n.y * n.z + u_jb[6] * n.x * n.z + u_jb[7] * (n.x * n.x - n.y * n.y) + u_jb[8] * (3. * n.z * n.z - 1.), vec3(0.)); }
vec3 jourv(vec3 n) { n.z = max(n.z, 0.); n = normalize(n); return mix(max(u_jv[0] + u_jv[1] * n.x + u_jv[2] * n.y + u_jv[3] * n.z, vec3(.0005, .008, .003)), vec3(.013, .19, .095), .30); }
vec3 voile(float o) { return vec3(o) * mix(vec3(1.), vec3(1.06, .99, .88), clamp(1. - o, 0., 1.)); } /* ce qui est à l'ombre prend la couleur du parquet */
vec4 clair(vec3 c) { return vec4(clamp(srgb(max(c, vec3(0.))), 0., 1.), 1.); }
vec3 relief(vec4 q) { return vec3(q.r * 1.275, q.g * q.g * 3., q.b * q.b); }
out vec4 o_c;
`;
const VS_PEAU = `#version 300 es
precision highp float; layout(location=0) in vec4 a_p; layout(location=1) in vec4 a_n; layout(location=2) in uvec4 a_b; layout(location=3) in vec4 a_w; layout(location=4) in vec4 a_o;
uniform vec3 u_ech, u_mil; uniform vec4 u_os[45]; uniform vec4 u_on[45]; uniform mat4 u_vp; uniform float u_mir; uniform float u_mains[5]; uniform int u_im; uniform vec3 u_pa[4], u_pc[2]; uniform vec4 u_pb, u_pz; /* pli du poignet : bras tendu (départ, sens, pouce, paume), sens du pli et du bras, puis (côté du pli, hauteur, tassement) */ layout(location=5) in vec3 a_c1; layout(location=6) in vec3 a_d1; layout(location=7) in vec3 a_c2; layout(location=8) in vec3 a_d2; layout(location=9) in vec3 a_c3; layout(location=10) in vec3 a_d3; layout(location=11) in vec3 a_c4; layout(location=12) in vec3 a_d4;
out vec3 v_p, v_n, v_l; out float v_c; flat out float v_m;
void main() {
  vec3 p = a_p.xyz * u_ech + u_mil, n = a_n.xyz; v_l = p;
  if (u_mir > .5) { p.x = -p.x; n.x = -n.x; } vec4 P = vec4(p, 1.), X = vec4(0.), Y = vec4(0.), Z = vec4(0.); vec3 N = vec3(0.), C0 = N, C1 = N, C2 = N;
  for (int i = 0; i < 4; i++) { float w = a_w[i]; if (w <= 0.) continue; int b = int(a_b[i]) * 3; X += w * u_os[b]; Y += w * u_os[b + 1]; Z += w * u_os[b + 2]; N += w * vec3(dot(u_on[b].xyz, n), dot(u_on[b + 1].xyz, n), dot(u_on[b + 2].xyz, n)); if (u_im >= 0) { b = min(b, u_im * 3); C0 += w * u_os[b].xyz; C1 += w * u_os[b + 1].xyz; C2 += w * u_os[b + 2].xyz; } }
  v_p = vec3(dot(X, P), dot(Y, P), dot(Z, P)); v_n = N;
  if (u_im >= 0 && u_pb.z > 0.) { /* le creux du poignet plié se remplit comme de la pâte, au lieu de se pincer */
    vec3 q = v_l - u_pa[0]; vec2 c = vec2(dot(q, u_pa[2]), dot(q, u_pa[3])); float y = (dot(q, u_pa[1]) - u_pz.x) / u_pz.y, h = u_pb.z * exp(-y * y) * smoothstep(0., u_pz.z, dot(c, u_pb.xy) / max(length(c), 1e-4)); v_p += h * u_pc[0]; N += u_pc[1] * (h * 2. * y / u_pz.y * u_pb.w); v_n = N;
  }
  if (u_im >= 0) { /* main sculptée : la correction tourne avec le bras et la main, à la dose de chaque os (le poignet se plie sans cran) */
    vec3 c = .35 * (u_mains[1] * a_c1 + u_mains[2] * a_c2 + u_mains[3] * a_c3 + u_mains[4] * a_c4), d = 2. * (u_mains[1] * a_d1 + u_mains[2] * a_d2 + u_mains[3] * a_d3 + u_mains[4] * a_d4); if (u_mir > .5) { c.x = -c.x; d.x = -d.x; }
    v_p += vec3(dot(C0, c), dot(C1, c), dot(C2, c)); v_n = normalize(N) + vec3(dot(C0, d), dot(C1, d), dot(C2, d));
  }
  v_c = a_p.w * u_mains[0] + dot(a_o, vec4(u_mains[1], u_mains[2], u_mains[3], u_mains[4])); gl_Position = u_vp * vec4(v_p, 1.);
}`;
/* u_fond : là où le haut du bras sort de la boule, sa lumière rejoint celle de la boule (même normale, mêmes ombres) : plus d'arête vive à l'épaule. La main, elle, reste une main quand elle touche la boule (u_ep : départ et sens du bras tendu) */
const FS_BLANC = `in vec3 v_p, v_n, v_l; in float v_c; uniform float u_fond; uniform vec3 u_ep[2]; uniform vec4 u_bi[3]; uniform mat3 u_bn; uniform int u_ntout; uniform float u_gant; void main() {
  vec3 n = normalize(v_n), b = n; float k = 1.; if (u_fond > 0.) { vec4 P = vec4(v_p, 1.); vec3 l = vec3(dot(u_bi[0], P), dot(u_bi[1], P), dot(u_bi[2], P)); k = max(smoothstep(0., u_fond, length(l) - 1.), smoothstep(.24, .42, dot(v_l - u_ep[0], u_ep[1]))); b = normalize(u_bn * l); k = max(k, 1. - smoothstep(-.10, .45, dot(n, b))); n = normalize(mix(b, n, k)); } /* le dessous du bras, tourné vers la boule, garde son ombre */
  vec4 L = lum(vue(n, v_p)); float E = ombre(v_p, n, L.r, clamp(v_c, 0., 1.), u_nc); if (k < 1.) { float e = lum(vue(b, v_p)).r; E = mix(ombre(v_p, b, e, 1., u_ntout), E, k); }
  if (u_gant > .5 && dot(v_l - u_ep[0], u_ep[1]) > .60) { vec3 nv = vue(n, v_p); E = max(E, .34 * L.r); if (u_jour > .5) o_c = clair(jourv(nv) * voile(mix(1., E / max(L.r, .001), .55)) + L.b * .16); else o_c = fini(vec3(.001, u_vert.x, u_vert.x * u_vert.y) * E + L.b * .7); return; } if (u_jour > .5) { o_c = clair(mix(jour(vue(n, v_p)), vec3(.84, .83, .79), .45) * voile(mix(1., E / max(L.r, .001), .75))); return; } o_c = fini(vec3(E * L.g / max(L.r, .001))); }`;
const FS_VERT = `in vec3 v_p, v_n, v_l; in float v_c; uniform vec3 u_teinte, u_jt; uniform float u_brille; void main() {
  vec3 n = normalize(v_n), nv = vue(n, v_p); vec4 L = lum(nv); float E = ombre(v_p, n, L.r, 1., u_nc), R = L.b * u_brille; vec3 v = vers(v_p), r = reflect(-v, n);
  if (u_cacheB > 0.) { vec3 d = u_boule.xyz - v_p; float l = length(d), a = asin(min(.999, u_boule.w / max(l, u_boule.w * 1.001))), k = smoothstep(cos(min(a + .45, 3.1)), cos(max(a - .30, 0.)), dot(r, d / l)); R = R * (1. - .9 * k) + k * .018 * u_brille; }
  if (u_jour > .5) { o_c = clair(jourv(nv) * u_jt * voile(mix(1., E / max(L.r, .001), .45) * (1. - .6 * exp(-max(v_p.z, 0.) * 9.) * smoothstep(.75, -.5, n.z))) + R * .22); return; }
  o_c = fini(u_teinte * E + R); }`;
const VS_BOULE = `#version 300 es
precision highp float; layout(location=0) in vec3 a_p; uniform vec4 u_m[3]; uniform mat4 u_vp; out vec3 v_p, v_l; void main() { v_l = a_p; vec4 P = vec4(a_p, 1.); v_p = vec3(dot(u_m[0], P), dot(u_m[1], P), dot(u_m[2], P)); gl_Position = u_vp * vec4(v_p, 1.); }`;
const FS_BOULE = `in vec3 v_p, v_l; uniform mat3 u_mn, u_vis; uniform int u_nt; uniform vec4 u_ta[9], u_tb[9], u_tc[9]; uniform int u_nk; uniform vec4 u_ka[8], u_kb[8]; /* contacts des tenues (tenues.js) : plan ; largeur, force, force devant, côté couvert */ /* ta : centre x, z, 1/échelle x, z ; tb : coin et taille dans l'image ; tc : coin en unités du visage, force */
void main() {
  vec3 l = normalize(v_l), n = normalize(u_mn * l), nv = vue(n, v_p), f = u_vis * l; vec4 L = lum(nv); float s = 1.; vec2 TS = vec2(textureSize(u_tr, 0));
  if (f.y < .05) for (int i = 0; i < u_nt; i++) { vec2 q = (f.xz - u_ta[i].xy) * u_ta[i].zw + u_ta[i].xy, c = vec2(q.x - u_tc[i].x, u_tc[i].y - q.y) * U_; if (c.x > .5 && c.y > .5 && c.x < u_tb[i].z - .5 && c.y < u_tb[i].w - .5) { float m = .5 * exp2(u_lod); s *= mix(1., textureLod(u_tr, (u_tb[i].xy + clamp(c, vec2(m), u_tb[i].zw - m)) / TS, u_lod).r * 1.275, u_tc[i].z); } }
  float E = ombre(v_p, n, L.r, 1., u_nc), T = 1.; for (int i = 0; i < u_nk; i++) { float d = (u_ka[i].w - dot(l, u_ka[i].xyz)) * u_kb[i].w; T *= 1. - (u_kb[i].y + u_kb[i].z * smoothstep(.15, .85, -l.y)) * exp(-max(d, 0.) / u_kb[i].x) * smoothstep(-.03, 0., d); } E *= T; if (u_jour > .5) { o_c = clair(jour(nv) * voile(E / max(L.r, .001)) * s); return; } o_c = fini(vec3(E * s * L.g / max(L.r, .001)));
}`;
/* traits du visage : ils grandissent, se ferment et glissent en restant posés sur la boule. v_l : point au repos, v_f : point déplacé (repère du visage) */
const VS_TRAIT = `#version 300 es
precision highp float; layout(location=0) in vec4 a_p; uniform vec3 u_ech, u_mil; uniform mat4 u_vinv, u_vp; uniform vec4 u_m[3], u_tq; out vec3 v_p, v_l, v_f;
void main() { v_l = (u_vinv * vec4(a_p.xyz * u_ech + u_mil, 1.)).xyz; float r = length(v_l); vec2 f = (v_l.xz / r - u_tq.xy) * u_tq.zw + u_tq.xy; v_f = vec3(f.x, -sqrt(max(1. - dot(f, f), .001)), f.y) * r; vec4 P = vec4(v_f, 1.); v_p = vec3(dot(u_m[0], P), dot(u_m[1], P), dot(u_m[2], P)); gl_Position = u_vp * vec4(v_p, 1.); }`;
const FS_TRAIT = `in vec3 v_p, v_l, v_f; uniform mat3 u_mn, u_visT; uniform vec4 u_tb1, u_tc1;
void main() {
  vec3 q = v_l; vec2 TS = vec2(textureSize(u_tr, 0)), c = clamp(vec2(q.x - u_tc1.x, u_tc1.y - q.z) * U_, vec2(max(1., .5 * exp2(u_lod))), u_tb1.zw - max(1., .5 * exp2(u_lod))); vec3 O = relief(textureLod(u_tr, (u_tb1.xy + c) / TS, u_lod));
  vec3 l = normalize(v_f), n = normalize(u_mn * (u_visT * l)), nv = vue(n, v_p); vec4 L = lum(nv); float E = ombre(v_p, n, L.r, 1., u_nc); if (u_jour > .5) { o_c = clair((O.b * jour(nv) * L.r / max(L.g, .001) + O.g * jourv(nv)) * voile(E / max(L.r, .001)) + min(O.g, 1.) * L.b * .35); return; } o_c = fini(vec3(O.b, u_vert.x * O.g + O.b, u_vert.x * u_vert.y * O.g + O.b) * E + min(O.g, 1.) * L.b * E / max(L.r, .001));
}`;
const VS_PLEIN = `#version 300 es
precision highp float; layout(location=0) in vec2 a_p; out vec2 v_t; void main() { v_t = a_p * .5 + .5; gl_Position = vec4(a_p, 0., 1.); }`;
/* netteté des originaux : contours renforcés (luminance), couleurs un peu étalées, à la taille d'un pixel d'original ; petit grain contre les paliers */
const FS_FIN = `#version 300 es
precision highp float; in vec2 v_t; uniform sampler2D u_i; uniform float u_k; out vec4 o_c;
const vec3 Y = vec3(.299, .587, .114);
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), T = textureSize(u_i, 0) - 1; vec4 c = texelFetch(u_i, p, 0); if (c.a < .02) { o_c = c; return; }
  vec3 b = c.rgb / c.a; float L = dot(b, Y), s1 = .6 * u_k, s2 = 2.1 * u_k, S = 0., N = 0., M = 0.; vec3 C = vec3(0.); int r = int(clamp(ceil(s2 * 2.), 1., 5.));
  for (int j = -r; j <= r; j++) for (int i = -r; i <= r; i++) { vec4 q = texelFetch(u_i, clamp(p + ivec2(i, j), ivec2(0), T), 0); vec3 v = q.a > .98 ? q.rgb : b; float d = float(i * i + j * j), w = exp(-d / (2. * s1 * s1 + 1e-5)), z = exp(-d / (2. * s2 * s2 + 1e-5)); S += w * dot(v, Y); N += w; C += z * v; M += z; }
  C /= M; float l = L + .8 * (L - S / N); vec3 o = l + (C - dot(C, Y)); o = mix(b, o, clamp((c.a - .9) * 10., 0., 1.)); float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5; o_c = vec4(clamp(o + g / 255., 0., 1.) * c.a, c.a);
}`;
/* sol : ombre douce, et contact sous les chaussures */
const VS_SOL = `#version 300 es
precision highp float; layout(location=0) in vec2 a_p; uniform mat4 u_vp; uniform vec3 u_c; out vec3 v_p; void main() { v_p = vec3(a_p * u_c.z + u_c.xy, 0.); gl_Position = u_vp * vec4(v_p, 1.); }`;
const FS_SOL = `in vec3 v_p; uniform vec3 u_c; uniform vec4 u_tapis; uniform float u_force; uniform sampler2D u_piece; uniform vec4 u_cadre; uniform vec3 u_ombre, u_cle; void main() { vec3 n = vec3(0., 0., 1.); float E = irr(u_rv * n), O = 0.;
  if (u_jour > .5) {
    vec3 c = u_boule.xyz, d = c - v_p; O = cachee(v_p, n, c, u_boule.w) * (.042 + 2.571 * pow(max(dot(normalize(d), u_cle), 0.), 5.72));
    for (int i = 0; i < u_nc; i++) { vec3 a = u_ca[i].xyz, b = u_cb[i].xyz, ab = b - a; float h = clamp(dot(v_p - a, ab) / max(dot(ab, ab), 1e-6), 0., 1.), r = u_ca[i].w; c = a + ab * h; c.z = max(c.z, r * .75); d = c - v_p; if (r * r < .004 * dot(d, d)) continue; O += cachee(v_p, n, c, r) * (.042 + 2.571 * pow(max(dot(normalize(d), u_cle), 0.), 5.72)); }
    float s = .47 * (1. - exp(-O / .47)) * u_force * (1. - smoothstep(.72, 1., length(v_p.xy - u_c.xy) / u_c.z)); vec2 p = u_cadre.xy + vec2(gl_FragCoord.x, -gl_FragCoord.y) / u_cadre.z; float A = min(1., s * 1.244); o_c = vec4(texture(u_piece, p / vec2(1080., 949.)).rgb * (A - s * u_ombre), A); return;
  }
  { vec3 c = u_boule.xyz; float f = cachee(v_p, n, c, u_boule.w); vec3 d = c - v_p; O += f * ciel(u_rv * normalize(d), asin(min(.999, u_boule.w / max(length(d), u_boule.w * 1.001)))); }
  for (int i = 0; i < u_nc; i++) { vec3 a = u_ca[i].xyz, b = u_cb[i].xyz, ab = b - a; float h = clamp(dot(v_p - a, ab) / max(dot(ab, ab), 1e-6), 0., 1.), r = u_ca[i].w; vec3 c = a + ab * h; c.z = max(c.z, r * .75); vec3 d = c - v_p; float l2 = dot(d, d); if (r * r < .004 * l2) continue; O += cachee(v_p, n, c, r) * ciel(u_rv * (d / sqrt(l2)), asin(min(.999, r / sqrt(max(l2, r * r * 1.01))))); }
  float s = clamp(O / E, 0., .92) * u_force, q = 1. - smoothstep(.55, 1., length(v_p.xy - u_c.xy) / u_c.z), t = u_tapis.a * (1. - smoothstep(.30, .98, length(v_p.xy - u_c.xy) / u_c.z)); s *= q; vec3 k = u_tapis.rgb * (1. - s) * t; float a = t + s * (1. - t); o_c = vec4(k, a); }`;
const VS_FIL = `#version 300 es
precision highp float; layout(location=0) in vec3 a_p; layout(location=1) in vec4 a_c; uniform mat4 u_vp; uniform float u_pt; out vec4 v_c; void main() { v_c = a_c; gl_Position = u_vp * vec4(a_p, 1.); gl_PointSize = u_pt; }`;
const FS_FIL = `#version 300 es
precision highp float; in vec4 v_c; uniform float u_rond; out vec4 o_c; void main() { float a = v_c.a; if (u_rond > .5) { float d = length(gl_PointCoord - .5) * 2.; a *= 1. - smoothstep(.8, 1., d); if (a < .01) discard; } o_c = vec4(v_c.rgb * a, a); }`;

/* maille affinée au chargement : une arête trop longue est coupée en deux et le nouveau point est posé sur la courbe donnée par les normales (contours lisses de près, sans rien télécharger de plus) */
function affine(bin, P, lmax, fois, poids, nb) {
  const pas = P.pas, h = pas / 2; let nv = P.nv, B = new Uint8Array(bin, P.v, nv * pas).slice(), T = new Uint16Array(bin, P.t, P.nt);
  for (let f = 0; f < fois; f++) {
    const S = new Int16Array(B.buffer), K = new Map(), A = [], O = [], E = P.ech.map(e => e / 32767), lon = (i, j) => hypot((S[i * h] - S[j * h]) * E[0], (S[i * h + 1] - S[j * h + 1]) * E[1], (S[i * h + 2] - S[j * h + 2]) * E[2]);
    const mi = (i, j) => { const k = i < j ? i * 1048576 + j : j * 1048576 + i; let v = K.get(k); if (v === undefined) { v = lon(i, j) > lmax ? nv + A.length / 2 : -1; if (v >= 0) A.push(i, j); K.set(k, v); } return v; };
    for (let q = 0; q < T.length; q += 3) {
      let a = T[q], b = T[q + 1], c = T[q + 2], x = mi(a, b), y = mi(b, c), z = mi(c, a); const n = (x >= 0) + (y >= 0) + (z >= 0);
      if (n === 3) { O.push(a, x, z, x, b, y, z, y, c, x, y, z); continue; } if (!n) { O.push(a, b, c); continue; }
      while (n === 1 ? x < 0 : z >= 0) [a, b, c, x, y, z] = [b, c, a, y, z, x];
      if (n === 1) O.push(a, x, c, x, b, c); else if (lon(a, b) > lon(b, c)) O.push(x, b, y, a, x, c, x, y, c); else O.push(x, b, y, a, x, y, a, y, c);
    }
    if (!A.length) break; const nn = nv + A.length / 2, C = new Uint8Array(nn * pas), D = new Int16Array(C.buffer); C.set(B);
    for (let e = 0; e < A.length; e += 2) {
      const i = A[e] * h, j = A[e + 1] * h, k = (nv + e / 2) * h; for (let m = 0; m < h; m++) if (m < 8 || m >= 14) D[k + m] = (S[i + m] + S[j + m]) / 2;
      let u = 0, v = 0; for (let m = 0; m < 3; m++) { const d = (S[j + m] - S[i + m]) * E[m] / 32767; u += d * S[i + 4 + m]; v -= d * S[j + 4 + m]; } for (let m = 0; m < 3; m++) D[k + m] -= (u * S[i + 4 + m] + v * S[j + 4 + m]) / 32767 / 8 / E[m];
      const I = A[e] * pas, J = A[e + 1] * pas, Q = (nv + e / 2) * pas, w = {}; for (let m = 0; m < 4; m++) { w[B[I + 16 + m]] = (w[B[I + 16 + m]] || 0) + B[I + 20 + m]; w[B[J + 16 + m]] = (w[B[J + 16 + m]] || 0) + B[J + 20 + m]; C[Q + 24 + m] = (B[I + 24 + m] + B[J + 24 + m]) / 2; }
      const f = poids && Object.keys(w).every(o => +o <= nb || !w[o]) ? poids(D[k] * E[0] + P.mil[0], D[k + 1] * E[1] + P.mil[1], D[k + 2] * E[2] + P.mil[2]) : w, L = Object.entries(f).filter(x => x[1]).sort((x, y) => y[1] - x[1]).slice(0, 4), s = L.reduce((x, y) => x + y[1], 0); let r = 255; L.forEach(([o, g], m) => { const q = Math.round(g / s * 255); C[Q + 16 + m] = +o; C[Q + 20 + m] = q; r -= q; }); C[Q + 20] += r;
    }
    B = C; nv = nn; T = O;
  }
  return { v: B, t: nv > 65535 ? new Uint32Array(T) : new Uint16Array(T), nv };
}

class Vue {
  constructor(toile, D, image) {
    this.toile = toile; this.D = D; const gl = this.gl = toile.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: !!D.garde }); if (!gl) throw new Error("webgl2");
    if (!D.buf) { const s = atob(D.bin), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); D.buf = b.buffer; D.bin = null; } const bin = D.buf; this.rig = new Rig(D); this.gestes = new Gestes(D, bin);
    const C = COMMUN.replace("ANGLES", D.lum.angles.map(a => a.toFixed(6)).join(",")), fs = this.fs = q => C + q.replaceAll("U_", D.traits.u.toFixed(1)); this.P = { blanc: this.prog(VS_PEAU, fs(FS_BLANC)), vert: this.prog(VS_PEAU, fs(FS_VERT)), boule: this.prog(VS_BOULE, fs(FS_BOULE)), trait: this.prog(VS_TRAIT, fs(FS_TRAIT)), sol: this.prog(VS_SOL, fs(FS_SOL)), fin: this.prog(VS_PLEIN, FS_FIN), fil: this.prog(VS_FIL, FS_FIL) };
    gl.getExtension("OES_texture_float_linear"); const tex = (u, f) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); f(); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const L = D.lum; tex(0, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, L.n, L.n, 0, gl.RGBA, gl.HALF_FLOAT, new Uint16Array(bin, L.mat, L.n * L.n * 4))); tex(1, () => { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, L.ne * 9, L.ne, 0, gl.RED, gl.HALF_FLOAT, new Uint16Array(bin, L.env, L.ne * L.ne * 9)); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); });
    tex(2, () => { gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D); }); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const b1 = this.rig.os[this.rig.no.bras1_d].m, N = this.rig.r.NB, hb = this.rig.r.SEG.reduce((x, y) => x + y) / N, souple = (x, y, z) => { const s = ((x - b1[3]) * b1[1] + (y - b1[7]) * b1[5] + (z - b1[11]) * b1[9]) / hb, o = new Array(N + 1).fill(0), y1 = s - N; o[N] = y1 < -.5 ? .5 * max(y1 + 1.5, 0) ** 2 : 1 - .5 * max(.5 - y1, 0) ** 2; let r = 1 - o[N]; for (let k = 1; k < N; k++) { const d = abs(s - k); r -= o[k] = d < .5 ? .75 - d * d : .5 * max(1.5 - d, 0) ** 2; } o[0] = max(r, 0); return o; };          // poids des os le long du bras (mains_poids de smily_anime.py)
    this.pieces = D.pieces.map(p => { const F = p.pas > 28 ? affine(bin, p, .03, 3, souple, N) : { v: new Uint8Array(bin, p.v, p.nv * p.pas), t: new Uint16Array(bin, p.t, p.nt) }, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const v = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, F.v, gl.STATIC_DRAW); const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, F.t, gl.STATIC_DRAW); [[0, 4, gl.SHORT, 1, 0], [1, 4, gl.SHORT, 1, 8], [3, 4, gl.UNSIGNED_BYTE, 1, 20], [4, 4, gl.UNSIGNED_BYTE, 1, 24]].slice(0, p.pas > 8 ? 4 : 1).forEach(([i, n, t, q, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, !!q, p.pas, o); }); if (p.pas > 8) { gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, p.pas, 16); } if (p.pas > 28) for (let i = 0; i < 8; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 3, gl.SHORT, true, p.pas, 28 + 6 * i); } return { ...p, vao, nt: F.t.length, ty: F.t.BYTES_PER_ELEMENT > 2 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }; });
    const n = 144, k = 72, co = [], ti = []; for (let i = 0; i <= k; i++) for (let j = 0; j < n; j++) { const a = PI * i / k, t = 2 * PI * j / n; co.push(sin(a) * cos(t), sin(a) * sin(t), cos(a)); } for (let i = 0; i < k; i++) for (let j = 0; j < n; j++) { const a = i * n + j, d = i * n + (j + 1) % n; if (i) ti.push(a, a + n, d); if (i < k - 1) ti.push(d, a + n, d + n); }
    this.boule = this.maille(new Float32Array(co), 3, new Uint16Array(ti)); this.carre = this.maille(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2, new Uint16Array([0, 1, 2, 2, 1, 3])); this.vfil = gl.createVertexArray(); this.bfil = gl.createBuffer(); gl.bindVertexArray(this.vfil); gl.bindBuffer(gl.ARRAY_BUFFER, this.bfil); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); gl.bindVertexArray(null);
    this.cam = { a: 0, e: 9, z: 1, c: [0, 0, 1.22], champ: 3.5, ortho: false, d: 15 }; this.tapis = [0, 0, 0, 0]; this.os = false; this.force = .8; this.env = 1; this.fondu = .12; const ms = min(gl.getParameter(gl.MAX_SAMPLES), 4); this.ms = ms;
  }
  prog(v, f) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = gl.getUniformLocation(p, a.name); } return { p, u }; }
  maille(v, n, t) { const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, n, gl.FLOAT, false, 0, 0); const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, t, gl.STATIC_DRAW); return { vao, n: t.length }; }
  taille(w, h) {
    const gl = this.gl, t = this.toile; if (t.width === w && t.height === h && this.fb && !this.tp === !this.decor) return; t.width = w; t.height = h; if (this.fb) { gl.deleteFramebuffer(this.fb); gl.deleteFramebuffer(this.fb2); gl.deleteRenderbuffer(this.rc); gl.deleteRenderbuffer(this.rd); gl.deleteTexture(this.ti); if (this.tp) gl.deleteTexture(this.tp); this.tp = null; }
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); this.rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.ms, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.rc); this.rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.ms, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rd);
    this.fb2 = gl.createFramebuffer(); this.ti = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.ti); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.ti, 0);
    if (this.decor) { this.tp = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tp); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tp, 0); } /* décor (salle.js) : il a besoin de la profondeur */
  }
  camera() {
    const c = this.cam, w = this.toile.width, h = this.toile.height, a = c.a * rad, e = c.e * rad, D = [sin(a) * cos(e), -cos(a) * cos(e), sin(e)], X = [cos(a), sin(a), 0], Y = cross(D, X), k = c.champ / c.z / 2, asp = w / h, sx = asp < 1 ? k : k * asp, sy = asp < 1 ? k / asp : k, T = c.c, d = c.d, n = d - 6, f = d + 8; this.rv = col([X[0], Y[0], D[0]], [X[1], Y[1], D[1]], [X[2], Y[2], D[2]]); this.dirv = D; this.oeil = c.ortho ? D : add(T, D, d); this.pxu = w / 2 / sx;
    const V = [...X, -dot(X, T), ...Y, -dot(Y, T), ...D, -dot(D, T)]; let P; if (c.ortho) P = [1 / sx, 0, 0, 0, 0, 1 / sy, 0, 0, 0, 0, -1 / 9, 0, 0, 0, 0, 1]; else P = [d / sx, 0, 0, 0, 0, d / sy, 0, 0, 0, 0, -(f + n) / (f - n), -2 * f * n / (f - n) + d * (f + n) / (f - n), 0, 0, -1, d];
    const o = new Float32Array(16), v = [V.slice(0, 4), V.slice(4, 8), V.slice(8, 12), [0, 0, 0, 1]]; v.forEach((q, i) => { v[i] = q; }); const Vm = [[X[0], X[1], X[2], -dot(X, T)], [Y[0], Y[1], Y[2], -dot(Y, T)], [D[0], D[1], D[2], -dot(D, T)], [0, 0, 0, 1]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let m = 0; m < 4; m++) s += P[i * 4 + m] * Vm[m][j]; o[j * 4 + i] = s; } this.vp = o;
  }
  /* pli du poignet (web_export.pli) */
  pli(u, k) {
    const gl = this.gl, A = this.rig.A, no = this.rig.no, r = this.rig.r.PLI, c = k === "g" ? -1 : 1, un = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, co = (n, j) => { const m = A[no[n + "_" + k]]; return un([m[j], m[4 + j], m[8 + j]]); }, y5 = co("bras5", 1), ym = co("main", 1), w = co("bras6", 0).map(x => -c * x), n = co("bras6", 2), d = sub(ym, y5), a = dot(d, w), b = dot(d, n), K = Math.hypot(a, b);
    if (K < 1e-4) { gl.uniform4f(u.u_pb, 0, 0, 0, 0); return; } const e = this.rig.os[no.bras1_d].m;
    gl.uniform3fv(u.u_pa, [e[3], e[7], e[11], e[1], e[5], e[9], -e[0], -e[4], -e[8], e[2], e[6], e[10]]); gl.uniform3fv(u.u_pc, [...w.map((x, i) => (a * x + b * n[i]) / K), ...un(add(ym, y5, 1))]); gl.uniform4f(u.u_pb, a / K, b / K, r[0] * K ** r[1], 1 / max(1 - .75 * K, .3)); gl.uniform4f(u.u_pz, r[2], r[3], r[4], 0);
  }
  /* bras, mains, jambes, chaussures : bâtons ronds qui cachent la lumière. sauf : pièces qui ne se cachent pas elles-mêmes */
  obstacles(sauf, court) {
    const A = this.rig.A, no = this.rig.no, r = this.rig.r, a = [], b = [], met = (p, q, ray, al) => { if (a.length < 64) { a.push(...p, ray); b.push(...q, al); } }, o = n => { const m = A[no[n]]; return [m[3], m[7], m[11]]; };
    const soi = sauf.startsWith("bras_") ? sauf.slice(5) : "", bras = k => { const p2 = o("bras3_" + k), p3 = o("bras5_" + k), H = A[no["main_" + k]], h0 = o("main_" + k), h1 = pt(H, [0, .20, .03]); met(add(p2, sub(o("bras2_" + k), p2), .7), p2, .152, .5); met(p2, p3, .156, .5); met(p3, h0, .152, .5); met(h0, h1, .135, .5); }; let nb = 0;
    for (const k of ["g", "d"]) {
      if (sauf !== "bras_" + k) bras(k);
      if (sauf !== "jambe_" + k && !court) { const c = o("pied_" + k), g = o("tibia_" + k), h = o("cuisse_" + k); met(c, add(g, sub(h, g), .6), .160, .45); }
      if (sauf !== "chaussure_" + k) { const m = A[no["pied_" + k]], s = k === "g" ? -1 : 1, q = 35 * rad * s; met(pt(m, [s * .02, .02, -.125]), pt(m, [.21 * sin(q), -.11 - .13 * cos(q) + .02, -.13]), .128, .12); }
    }
    nb = a.length / 4; if (soi) bras(soi);
    return { n: nb, tout: a.length / 4, a: new Float32Array(a), b: new Float32Array(b) };
  }
  commun(P, cacheB, ob) { const gl = this.gl, u = P.u, L = this.D.lum; gl.useProgram(P.p); gl.uniform1i(u.u_lum, 0); gl.uniform1i(u.u_env, 1); if (u.u_tr) gl.uniform1i(u.u_tr, 2); gl.uniform3f(u.u_dev, L.t, L.k, 0); if (u.u_vert) gl.uniform2f(u.u_vert, L.rho, L.bleu); if (u.u_lod) gl.uniform1f(u.u_lod, max(0, Math.log2(this.D.traits.u / this.pxu) - .4)); gl.uniformMatrix3fv(u.u_rv, true, this.rv); gl.uniform3fv(u.u_oeil, this.oeil); gl.uniform1f(u.u_ortho, this.cam.ortho ? 1 : 0); const B = this.rig.A[this.rig.no.boule]; gl.uniform4f(u.u_boule, B[3], B[7], B[11], 1); if (u.u_cacheB) gl.uniform1f(u.u_cacheB, cacheB); gl.uniform1i(u.u_nc, ob ? ob.n : 0); if (ob && ob.tout) { gl.uniform4fv(u.u_ca, ob.a); gl.uniform4fv(u.u_cb, ob.b); } if (u.u_sol) gl.uniform1f(u.u_sol, this.jour ? 0 : this.env * .55); if (u.u_jour) { gl.uniform1f(u.u_jour, this.jour ? 1 : 0); if (this.jour) { if (u.u_jb) gl.uniform3fv(u.u_jb, this.jour.blanc); if (u.u_jv) gl.uniform3fv(u.u_jv, this.jour.vert); } } gl.uniformMatrix4fv(u.u_vp, false, this.vp); return u; }
  rendu(p) {
    const gl = this.gl, rig = this.rig, A = rig.pose(p), no = rig.no, w = this.toile.width, h = this.toile.height; this.camera(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    const tout = this.obstacles("", false), porte = this.porte && this.porte.size && window.SmilyTenues ? this.porte : null, tn = porte ? this.tenues || (this.tenues = new window.SmilyTenues(this)) : null; if (tn) tn.repere(p);
    if (this.force > 0 && this.dirv[2] > 0) { const u = this.commun(this.P.sol, 1, tout), B = A[no.boule]; gl.uniform3f(u.u_c, B[3], B[7], this.jour ? 3.4 : this.rayon || 2.3); gl.uniform4fv(u.u_tapis, this.tapis); gl.uniform1f(u.u_force, this.force); if (this.jour) { gl.uniform1i(u.u_piece, 5); gl.uniform4fv(u.u_cadre, this.jour.cadre); gl.uniform3fv(u.u_ombre, this.jour.ombre); gl.uniform3fv(u.u_cle, this.jour.cle); } gl.depthMask(false); gl.bindVertexArray(this.carre.vao); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); }
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); /* une facette vue par la tranche a une profondeur imprécise : on la recule, sinon des points blancs percent le vert */
    /* boule */
    const T = this.D.traits, B = A[no.boule], Rb = rot(B), mn = rot(inv(B)), mnT = [mn[0], mn[3], mn[6], mn[1], mn[4], mn[7], mn[2], mn[5], mn[8]], Vl = mul(inv(B), A[no.visage]), vT = rot(inv(Vl)); { const u = this.commun(this.P.boule, 0, tout); gl.uniform4fv(u.u_m, new Float32Array(B)); gl.uniformMatrix3fv(u.u_mn, true, mnT); gl.uniformMatrix3fv(u.u_vis, true, vT); const a = [], b = [], c = [], vi = rig.os[no.visage].inv; for (const t of rig.traits) { const q = T.t[t.n], m = mul(vi, rig.os[no[t.n]].m); a.push(m[3], m[11], 1 / t.sx, 1 / t.sz); b.push(q.x, q.y, q.w, q.h); c.push(q.x0, q.z0, min(1, t.w * 1.6), 0); } { const k = tn ? tn.contacts(porte) : []; gl.uniform1i(u.u_nk, k.length); if (k.length) { gl.uniform4fv(u.u_ka, k.flatMap(q => q.slice(0, 4))); gl.uniform4fv(u.u_kb, k.flatMap(q => q.slice(4))); } } gl.uniform1i(u.u_nt, rig.traits.length); gl.uniform4fv(u.u_ta, new Float32Array(a)); gl.uniform4fv(u.u_tb, new Float32Array(b)); gl.uniform4fv(u.u_tc, new Float32Array(c)); gl.bindVertexArray(this.boule.vao); gl.drawElements(gl.TRIANGLES, this.boule.n, gl.UNSIGNED_SHORT, 0); }
    const os = new Float32Array(180), on = new Float32Array(180), peau = (u, P, mir) => { P.os.forEach((n, i) => { if (mir) n = n.replace("_d", "_g"); const o = rig.os[no[n]], m = mul(A[no[n]], o.inv), k = inv(m); os.set(m, i * 12); for (let r = 0; r < 3; r++) { on[i * 12 + r * 4] = k[r]; on[i * 12 + r * 4 + 1] = k[4 + r]; on[i * 12 + r * 4 + 2] = k[8 + r]; } }); gl.uniform4fv(u.u_os, os); gl.uniform4fv(u.u_on, on); gl.uniform3fv(u.u_ech, P.ech); gl.uniform3fv(u.u_mil, P.mil); gl.uniform1f(u.u_mir, mir ? 1 : 0); gl.uniform1i(u.u_im, P.pas > 28 ? P.os.indexOf("main_d") : -1); gl.bindVertexArray(P.vao); gl.drawElements(gl.TRIANGLES, P.nt, P.ty, 0); };
    const L = this.D.lum, vert = [0, L.rho, L.rho * L.bleu];
    for (const P of this.pieces) {
      const m0 = A[no[P.os[0]]]; if (!m0 || Math.hypot(m0[0], m0[4], m0[8]) < .01) continue; /* rangé : rien à dessiner */
      if (P.mat === "visage") { const u = this.commun(this.P.trait, 0, tout), q = T.t[P.nom], vi = rig.os[no.visage].inv; gl.uniformMatrix3fv(u.u_mn, true, mnT); gl.uniformMatrix3fv(u.u_visT, true, rot(Vl)); gl.uniform4f(u.u_tb1, q.x, q.y, q.w, q.h); gl.uniform4f(u.u_tc1, q.x0, q.z0, 0, 0); gl.uniformMatrix4fv(u.u_vinv, true, new Float32Array([...vi, 0, 0, 0, 1])); const m = mul(vi, rig.os[no[P.nom]].m), t = rig.traits.find(x => x.n === P.nom); gl.uniform4f(u.u_tq, m[3], m[11], t.sx, t.sz); gl.uniform4fv(u.u_m, new Float32Array(A[no.visage])); gl.uniform3fv(u.u_ech, P.ech); gl.uniform3fv(u.u_mil, P.mil); gl.bindVertexArray(P.vao); gl.drawElements(gl.TRIANGLES, P.nt, P.ty, 0); continue; }
      if (P.mat === "blanc") { for (const mir of P.nom === "bras_d" ? [false, true] : [false]) { const n = mir ? "bras_g" : P.nom, ob = this.obstacles(n, P.nom === "bras_d"), u = this.commun(this.P.blanc, 1, ob); this.nob = ob.tout; const br = P.nom === "bras_d"; gl.uniform1f(u.u_fond, br ? this.fondu : 0); if (br) { const e = rig.os[no.bras1_d].m; gl.uniform3fv(u.u_ep, [e[3], e[7], e[11], e[1], e[5], e[9]]); gl.uniform4fv(u.u_bi, new Float32Array(inv(B))); gl.uniformMatrix3fv(u.u_bn, true, mnT); gl.uniform1i(u.u_ntout, this.nob); } if (u.u_gant) gl.uniform1f(u.u_gant, br && this.porte && this.porte.has("GLOVES") ? 1 : 0); gl.uniform1fv(u.u_mains, br ? rig.v(p, mir ? "mg" : "md") : [1, 0, 0, 0, 0]); if (br) this.pli(u, mir ? "g" : "d"); peau(u, P, mir); } continue; }
      const u = this.commun(this.P.vert, 1, this.obstacles(P.nom, false)); gl.uniform1fv(u.u_mains, [1, 0, 0, 0, 0]); gl.uniform3fv(u.u_teinte, P.mat === "clair" ? [.03, .46, .22] : P.mat === "accessoire" ? [.001, vert[1] * .98, vert[2] * 1.0] : vert); if (u.u_jt) gl.uniform3fv(u.u_jt, P.mat === "clair" ? [3, 1.9, 2] : [1, 1, 1]); gl.uniform1f(u.u_brille, P.mat === "accessoire" ? .8 : 1); peau(u, P, false);
    }
    if (tn) tn.dessine(p, porte); gl.disable(gl.POLYGON_OFFSET_FILL); if (this.os) this.squelette();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb2); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); if (this.decor) gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); if (this.decor) { this.decor(this); return; } gl.useProgram(this.P.fin.p); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.ti); gl.uniform1i(this.P.fin.u.u_i, 3); gl.uniform1f(this.P.fin.u.u_k, this.pxu / 604.4); gl.bindVertexArray(this.carre.vao); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  }
  squelette() {
    const gl = this.gl, A = this.rig.A, no = this.rig.no, o = n => { const m = A[no[n]]; return [m[3], m[7], m[11]]; }, bout = (n, l) => pt(A[no[n]], [0, l, 0]), F = [], P = [], f = (a, b) => { F.push(...a, 1, .45, .2, .95, ...b, 1, .75, .3, .95); }, j = a => P.push(...a, 1, 1, 1, 1);
    for (const k of ["g", "d"]) { const n = this.rig.r.NB, L = [o("corps")]; for (let i = 1; i <= n; i++) L.push(o(`bras${i}_${k}`)); L.push(o("main_" + k)); L.slice(1).forEach((q, i) => { f(L[i], q); if (i % 2 === 0) j(q); }); for (const d of this.rig.r.ND) { const a = o(d + "1_" + k), b = o(d + "2_" + k), c = bout(d + "2_" + k, this.rig.os[no[d + "2_" + k]].l); f(L[n + 1], a); f(a, b); f(b, c); j(b); } const J = [o("corps"), o("cuisse_" + k), o("tibia_" + k), o("pied_" + k), pt(A[no["pied_" + k]], [.12 * (k === "g" ? -1 : 1), -.3, -.13])]; J.slice(1).forEach((q, i) => { f(J[i], q); if (i < 3) j(q); }); } j(o("corps"));
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const u = this.P.fil.u; gl.useProgram(this.P.fil.p); gl.uniformMatrix4fv(u.u_vp, false, this.vp); gl.bindVertexArray(this.vfil); gl.bindBuffer(gl.ARRAY_BUFFER, this.bfil); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(F.concat(P)), gl.DYNAMIC_DRAW); gl.uniform1f(u.u_rond, 0); gl.uniform1f(u.u_pt, 1); gl.drawArrays(gl.LINES, 0, F.length / 7); gl.uniform1f(u.u_rond, 1); gl.uniform1f(u.u_pt, max(5, this.pxu * .035)); gl.drawArrays(gl.POINTS, F.length / 7, P.length / 7); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  }
}
window.SmilyVue = { Vue, Rig, Gestes, melange, doux, mul, inv, R3, rx, ry, rz };
})();
