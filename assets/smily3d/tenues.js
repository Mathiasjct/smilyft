/* tenues.js : les tenues de la boutique posées sur Smily (casquette, lunettes, gants, casque, cape, couronne…).
   Formes calculées au premier port, rien à télécharger. Repère : la boule a un rayon de 1, −y devant, z en haut. */
(function () {
"use strict";
const { sin, cos, PI, sqrt, hypot, min, max, abs, exp, atan2, floor } = Math, TAU = 2 * PI, rad = PI / 180;
const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const VERT = lin("#00875a"), FONCE = lin("#00573b"), VIF = lin("#00b67a"), MENTHE = lin("#cfeee2"), BLANC = lin("#f3f6f4"), NOIR = lin("#15191a"), GRIS = lin("#30383a"), OR = lin("#e2a52c"), ACIER = lin("#b9c1c4");
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = hypot(...a) || 1; return a.map(x => x / l); };
const doux = u => { u = min(max(u, 0), 1); return u * u * (3 - 2 * u); }, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
/* courbe douce par des points donnés, v de 0 à 1 */
const courbe = P => v => { const n = P.length - 1, x = min(max(v, 0), 1) * n, i = min(floor(x), n - 1), t = x - i, g = k => P[min(max(k, 0), n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); };

/* une forme = des nappes f(u, v) ; 10 nombres par point : place, normale, couleur, brillance (+ 2 = métal) */
class Forme {
  constructor() { this.v = []; this.t = []; this.nb = 0; }
  nappe(f, nu, nv, coul, sens = 1) {
    const b = this.nb, e = 1e-3, nor = (u, v) => { const a = f(u + e, v), c = f(u - e, v), g = f(u, min(v + e, 1)), h = f(u, max(v - e, 0)); return cross([a[0] - c[0], a[1] - c[1], a[2] - c[2]], [g[0] - h[0], g[1] - h[1], g[2] - h[2]]); };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v); let n = nor(u, v); if (hypot(...n) < 1e-11) n = nor(u, v < .5 ? v + .02 : v - .02); n = unit(n); const c = typeof coul === "function" ? coul(u, v) : coul; this.v.push(...p, n[0] * sens, n[1] * sens, n[2] * sens, ...c); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, d = a + nu + 1; this.t.push(a, a + 1, d, d, a + 1, d + 1); } this.nb += (nu + 1) * (nv + 1); return this;
  }
  /* tourné autour de z : profil(v) → [rayon, hauteur], du haut vers le bas par dehors */
  tour(profil, nu, nv, coul, pose = p => p) { return this.nappe((u, v) => { const [r, z] = profil(v), t = TAU * u; return pose([r * cos(t), r * sin(t), z]); }, nu, nv, coul, -1); }
  /* galet : contour arrondi (k = 2 rond, 5 presque carré), bombé, posé sur surf(x, y, h) */
  galet(surf, a, b, h, coul, k = 4, bombe = .15, nu = 64, nv = 14) {
    return this.nappe((u, v) => { const t = TAU * u, c = cos(t), s = sin(t), q = (abs(c) ** k + abs(s) ** k) ** (-1 / k), x = max(0, v - .6) / .4 * PI / 2, l = min(a, b), r = v < .6 ? v / .6 * (l - h) / l : (l - h + h * sin(x)) / l, z = (v < .6 ? 1 : cos(x)) + bombe * (1 - r * r); const d = l * (1 - r); return surf((a * q - d * q) * c, (b * q - d * q) * s, h * z); }, nu, nv, coul, -1);
  }
  /* boudin : section fermée (w en travers, o vers l'extérieur) promenée le long de C(u) sur la boule ; bouts arrondis */
  boudin(C, w, o, nu, nv, coul, k = 3, bout = .04) {
    return this.nappe((u, v) => { const e = 1e-3, p = C(u), a = C(u + e), b = C(u - e), T = unit([a[0] - b[0], a[1] - b[1], a[2] - b[2]]), O = unit(p), W = unit(cross(T, O)), N = cross(W, T), t = TAU * v, c = cos(t), s = sin(t), q = (abs(c) ** k + abs(s) ** k) ** (-1 / k), x = min(u, 1 - u) / bout, f = x < 1 ? sqrt(max(1 - (1 - x) ** 2, 0)) : 1, ww = (typeof w === "function" ? w(u) : w) * q * c * f, oo = (typeof o === "function" ? o(u) : o) * q * s * f; return [0, 1, 2].map(i => p[i] + W[i] * ww + N[i] * oo); }, nu, nv, coul, -1);
  }
}
/* sur la boule : direction (angle depuis l'axe z, tour depuis l'avant) */
const dir = (f, a) => [sin(f) * sin(a), -sin(f) * cos(a), cos(f)], rx = d => { const c = cos(d * rad), s = sin(d * rad); return p => [p[0], c * p[1] - s * p[2], s * p[1] + c * p[2]]; }, ry = d => { const c = cos(d * rad), s = sin(d * rad); return p => [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]]; };
/* petit haltère en relief (logo) : surf(x, y, h) */
const logo = (F, surf, e, c) => { for (const [x, a, b] of [[0, .40, .055], [-.33, .075, .23], [.33, .075, .23], [-.50, .06, .15], [.50, .06, .15]]) F.galet((X, Y, h) => surf((x + X / e) * e, Y, h), a * e, b * e, .016, c, 5, .1, 40, 8); };

const CEINT = [12, 111], CASQ = [20, 59];          // ceinture, casquette : penchée, ouverture (degrés)
const FAIT = {
  casquette() {
    const F = new Forme(), P = rx(-CASQ[0]), f0 = CASQ[1] * rad, n = 6, serre = u => u - .72 / (TAU * n) * sin(TAU * n * u), couture = u => { let d = (u * n) % 1; d = min(d, 1 - d) / n * TAU; return exp(-((d / .018) ** 2)); };
    const R = f => 1.045 + .045 * sin(min(f / f0, 1) * PI) + .02 * (1 - f / f0);
    F.nappe((u0, v) => { const u = serre(u0), a = TAU * u; let f, r; if (v < .86) { f = f0 * v / .86; r = R(f) - .010 * couture(u) * doux(f / .15); } else { const x = (v - .86) / .14 * PI * .9; f = f0 + .024 * sin(x); r = R(f0) - .024 * (1 - cos(x)); } const d = dir(f, a); return P([d[0] * r, d[1] * r, d[2] * r]); }, 288, 46, (u0, v) => { const u = serre(u0), a = (u * n + .5) % n, devant = a < 1; return [...mix(VERT, FONCE, .55 * couture(u) + (v > .84 ? .25 : 0)), .30]; }, -1);
    F.tour(courbe([[0, 1.115], [.03, 1.113], [.052, 1.098], [.056, 1.075], [.05, 1.05]]), 32, 12, [...FONCE, .35], P);
    /* visière : dessus, dessous, tranche ; bombée, un peu relevée */
    const V = (w, q, h) => { const s = sin(w * PI / 2), a = s * 54 * rad, d = dir(f0, a), m = max(1 - abs(s) ** 2.6, 0) ** .62, L = .41 * m * q; return P([d[0] * 1.054 + s * .16 * L, d[1] * 1.054 - L, d[2] * 1.054 - .012 + L * .10 - .05 * m * q * q - .16 * s * s * m * q + h * (.35 + .65 * min(1, m * 3))]); };
    const cou = q => [...mix(VERT, FONCE, .5 * exp(-((((q * 5) % 1 - .5) / .09) ** 2)) * (q > .25 ? 1 : 0)), .30], bord = v => v < .93 ? [v / .93 * .955, 1] : [.955 + .045 * sin((v - .93) / .07 * PI / 2), cos((v - .93) / .07 * PI / 2)];
    F.nappe((u, v) => { const [q, h] = bord(v); return V(2 * u - 1, q, h * .018); }, 96, 36, (u, v) => cou(v), -1);
    F.nappe((u, v) => { const [q, h] = bord(v); return V(2 * u - 1, q, -h * .018); }, 96, 36, [...FONCE, .15], 1);
    const c = 40 * rad; logo(F, (x, y, h) => { const f = c - y, r = R(f) + h - .002, d = dir(f, x / sin(f)); return P(d.map(q => q * r)); }, .36, [...BLANC, .15]);
    return F;
  },
  lunettes() {
    const F = new Forme(), Q = rx(11), S = (x, z, h) => { const r = 1.045 + h; return [x * r, -sqrt(max(1 - x * x - z * z, .02)) * r, z * r]; };
    for (const s of [-1, 1]) {
      const cx = .302 * s, cz = .345, A = .262, B = .205, k = 3.2;
      F.nappe((u, v) => { const t = TAU * u, c = cos(t), y = sin(t), q = (abs(c) ** k + abs(y) ** k) ** (-1 / k), P = [[0, .038], [.45, .036], [.80, .028], [.835, .030], [.86, .058], [.93, .072], [1, .060], [1.03, .020], [1.0, -.05]], [ro, h] = L1(v); let X = A * q * c * ro, Z = B * q * y * ro; X *= 1 + .10 * Z / B; return S(cx + X * s, cz + Z, h); }, 96, 40, (u, v) => { const [ro] = L1(v), z = sin(TAU * u) * ro; return ro < .845 && v < .7 ? [...mix(lin("#0b2a20"), lin("#050807"), .5 + .5 * z), 1.35] : [...NOIR, .9]; }, -s);
    }
    F.boudin(u => S(-.085 + .17 * u, .415 + .02 * sin(PI * u), .036), .034, .028, 24, 20, [...NOIR, .9], 2.4, .02);
    for (const s of [-1, 1]) F.boudin(u => { const a = (39 + 68 * u) * rad, z = .542 - .11 * doux((u - .66) / .34), r = sqrt(1 - z * z), q = 1.046 + .030 * (1 - doux(u * 4)); return Q([s * r * sin(a) * q, -r * cos(a) * q, z * q]); }, u => .042 - .010 * u, .020, 40, 16, [...NOIR, .9], 3.2, .03);
    return F;
  },
  casque() {
    const F = new Forme(), P = rx(-6), z0 = .20;
    F.boudin(u => { const a = (8 + 164 * u) * rad, r = 1.118 + .012 * sin(PI * u); return P([cos(a) * r, .02, sin(a) * r]); }, u => .070 + .045 * sin(PI * u) ** 1.5, .028, 96, 24, [...VERT, .55], 3.4, .02);
    F.boudin(u => { const a = (52 + 76 * u) * rad, r = 1.062; return P([cos(a) * r, .02, sin(a) * r]); }, .100, .046, 48, 24, [...GRIS, .15], 2.6, .06);
    for (const s of [-1, 1]) { const Q = p => { const g = ry(-s * 11)([s * p[2], p[1], p[0]]); return P([g[0], g[1] + .02, g[2]]); };
      const pose = p => Q(p), sens = s > 0 ? 1 : -1, disque = (prof, nu, nv, c) => F.nappe((u, v) => { const [r, z] = prof(v), t = TAU * u; return pose([r * cos(t), r * sin(t), z]); }, nu, nv, c, sens);
      disque(courbe([[.13, 1.075], [.20, 1.083], [.262, 1.06], [.278, 1.02], [.270, .975], [.24, .93]]), 64, 20, [...GRIS, .12]);
      disque(courbe([[0, 1.200], [.10, 1.198], [.17, 1.190], [.215, 1.172], [.243, 1.14], [.250, 1.10], [.246, 1.06], [.235, 1.03]]), 72, 28, [...VERT, .85]);
      disque(courbe([[.150, 1.190], [.158, 1.204], [.172, 1.208], [.186, 1.200], [.192, 1.178]]), 64, 14, [...ACIER, 2.7]);
      F.boudin(u => { const g = pose([.245 + .09 * u, 0, 1.115]); return g; }, .05, .026, 16, 16, [...FONCE, .5], 3, .1); }
    return F;
  },
  poignet() { const F = new Forme(), Y = p => [p[0], p[2], -p[1]], prof = courbe([[.128, .058], [.158, .066], [.176, .054], [.180, .028], [.180, 0], [.180, -.028], [.176, -.054], [.158, -.066], [.128, -.058]]); F.nappe((u, v) => { const [r, z] = prof(v), t = TAU * u, g = 1 + .006 * sin(46 * t) * sin(150 * z); return Y([r * g * cos(t), r * g * sin(t), z]); }, 184, 40, (u, v) => { const z = abs(prof(v)[1]); return [...(z < .020 ? BLANC : VERT), .05]; }, -1); return F; },
  revers() { const F = new Forme(), Y = p => [p[0], p[2], -p[1]]; F.tour(courbe([[.120, .034], [.150, .038], [.166, .026], [.170, 0], [.166, -.026], [.150, -.038], [.120, -.034]]), 72, 20, [...FONCE, .25], Y); return F; },
  ceinture() {
    /* plus haute dans le dos, passe sous le sourire ; large derrière comme une vraie ceinture de force */
    const F = new Forme(), P = rx(CEINT[0]), fc = CEINT[1] * rad, L = a => .070 + .055 * doux((abs(a) - 1.2) / 1.1);
    const coul = (u, v) => { const x = abs(v - .5) * 2; return x > .62 && x < .70 ? [...VIF, .2] : [...NOIR, .45]; };
    F.nappe((u, v) => { const a = TAU * (u - .5), l = L(a), x = v * 2 - 1, f = fc + l * Math.sign(x) * min(abs(x), .86) / .86, b = max(abs(x) - .86, 0) / .14 * PI / 2, r = 1.040 - .03 * (1 - cos(b)) , d = dir(f + Math.sign(x) * .012 * sin(b), a); return P(d.map(k => k * (b > 0 ? r - .012 * sin(b) : r))); }, 180, 44, coul, -1);
    const S = (a0, x, y, h) => { const f = fc - y, d = dir(f, a0 + x / sin(f)); return P(d.map(k => k * (1.036 + h))); };
    /* boucle d'acier devant */
    F.nappe((u, v) => { const a = TAU * u, k = 5, c0 = cos(a), s0 = sin(a), g = (abs(c0) ** k + abs(s0) ** k) ** (-1 / k), b = TAU * v, r = .016; return S(0, (.125 + r * cos(b)) * g * c0, (.098 + r * cos(b)) * g * s0, .016 + r * sin(b)); }, 72, 14, [...ACIER, 2.9], 1);
    for (const y of [-.035, .035]) F.galet((x, z, h) => S(0, x - .02, y + z, .012 + h), .105, .013, .012, [...ACIER, 2.9], 3, .1, 32, 8);
    logo(F, (x, y, h) => S(PI, x, y, h), .27, [...BLANC, .15]);
    return F;
  },
  couronne() {
    const F = new Forme(), P = p => ry(7)(rx(-4)(p)), n = 6, H = u => { const x = abs(((u * n) % 1 + 1) % 1 - .5) * 2; return .155 + .175 * (x < .06 ? 1 - 0 : 1) * (1 - x) ** 1.0; }, z0 = .775, r = z => .612 + .19 * max(z - z0, 0) ** 1.0;
    const haut = u => { const x = abs(((u * n) % 1 + 1) % 1 - .5) * 2; return .150 + .185 * (1 - sqrt(x * x + .004)) + .02 * exp(-(((x - 1) / .2) ** 2)); };
    const pt = (u, z, d) => { const t = TAU * u, q = r(z) + d; return P([q * sin(t), -q * cos(t), z]); };
    F.nappe((u, v) => pt(u, z0 + haut(u) * (1 - v), .019 * min(1, 1)), 240, 24, [...OR, 2.8], -1);
    F.nappe((u, v) => pt(u, z0 + haut(u) * (1 - v), -.019), 240, 24, [...mix(OR, [0, 0, 0], .25), 2.6], 1);
    F.nappe((u, v) => { const a = PI * v; return pt(u, z0 + haut(u) + .019 * sin(a), .019 * cos(a)); }, 240, 8, [...OR, 2.9], 1);
    for (const [z, e] of [[z0 + .012, .026], [z0 + .112, .016]]) F.nappe((u, v) => { const a = TAU * v; return pt(u, z + e * sin(a), .019 + e * cos(a) * .8); }, 160, 14, [...OR, 2.9], 1);
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n, b = pt(u, z0 + haut(u) + .045, 0), e = .046; F.nappe((x, y) => { const a = TAU * x, c = PI * y; return [b[0] + e * sin(c) * cos(a), b[1] + e * sin(c) * sin(a), b[2] + e * cos(c)]; }, 28, 18, [...OR, 2.95], -1);
      F.galet((x, y, h) => pt(u + x / (TAU * .63), z0 + .062 + y, .019 + h), .042, .030, .020, i % 2 ? [...MENTHE, 1] : [...VIF, 1.1], 2, .5, 32, 10);
    }
    return F;
  },
  /* fermoirs de la cape : le drap, lui, est recalculé à chaque image */
  fermoirs() { const F = new Forme(); for (const s of [-1, 1]) F.galet((x, y, h) => { const a = s * 99 * rad, z = .435 + y, q = 1.055 + h, r = sqrt(1 - z * z), b = a + s * x / r; return [-r * sin(b + PI) * q * 1, r * cos(b + PI) * q, z * q]; }, .085, .085, .030, [...OR, 2.9], 2, .35, 40, 12); F.v.forEach((_, i) => { }); return F; },
};
const L1 = courbe([[0, .040], [.22, .040], [.44, .038], [.66, .034], [.80, .030], [.835, .030], [.850, .040], [.870, .060], [.905, .072], [.950, .074], [.995, .064], [1.02, .040], [1.02, .010], [1.0, -.03]]);

/* la cape : grille recalculée à chaque image (plis, vent de la course, balancement). Tenue par deux fermoirs, elle pend entre les deux dans le dos et passe derrière les bras */
const NU = 88, NV = 26, PLIS = 8.5 * PI, onde = u => .62 * sin(PLIS * u) + .38 * sin(PLIS * .56 * u + 1.7);
function drap(t, vent, bal, o) {
  const m = NU + 1; let k = 0;
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k += 10) {
    const u = 2 * i / NU - 1, v = j / NV, w = cos(u * PI / 2), z = .455 - .13 * w ** 1.4 - (1.60 + .10 * w) * v, tombe = max(v - .24, 0) / .76, a = u * (98 - 40 * doux(v / .36) + 9 * doux((v - .42) / .58)) * rad, rb = z > 0 ? sqrt(max(1 - z * z, 0)) : 1;
    const pli = .62 * sin(PLIS * u + .40 * sin(t * 1.3 + v * 2.2)) + .38 * sin(PLIS * .56 * u + 1.7 - .5 * sin(t * .9 + v)), f = vent * tombe ** 1.4 * (1 + .10 * sin(t * 9 + v * 5 + u * 2)), r = rb * 1.05 + .27 * tombe ** 1.2 + (.010 + .016 * doux(v / .2) + .085 * tombe ** .8) * pli;
    o[k] = r * sin(a) * (1 - .12 * f) + bal * tombe * tombe * .18; o[k + 1] = r * cos(a) + .95 * f; o[k + 2] = z + .55 * f * tombe + .03 * vent * sin(t * 11 + u * 6) * tombe;
  }
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const q = (j, i) => (j * m + i) * 10, a = q(j, min(i + 1, NU)), b = q(j, max(i - 1, 0)), c = q(min(j + 1, NV), i), d = q(max(j - 1, 0), i), n = unit(cross([o[a] - o[b], o[a + 1] - o[b + 1], o[a + 2] - o[b + 2]], [o[c] - o[d], o[c + 1] - o[d + 1], o[c + 2] - o[d + 2]])); k = q(j, i); o[k + 3] = n[0]; o[k + 4] = n[1]; o[k + 5] = n[2]; }
}

const VS = `#version 300 es
precision highp float; layout(location=0) in vec3 a_p; layout(location=1) in vec3 a_n; layout(location=2) in vec4 a_c; uniform vec4 u_m[3]; uniform mat3 u_mn; uniform mat4 u_vp; out vec3 v_p, v_n; out vec4 v_c;
void main() { vec4 P = vec4(a_p, 1.); v_p = vec3(dot(u_m[0], P), dot(u_m[1], P), dot(u_m[2], P)); v_n = u_mn * a_n; v_c = a_c; gl_Position = u_vp * vec4(v_p, 1.); }`;
const FS = `in vec3 v_p, v_n; in vec4 v_c; uniform float u_deux; uniform vec3 u_doublure; void main() {
  vec3 n = normalize(v_n), v = vers(v_p), k = v_c.rgb; if (u_deux > .5 && dot(n, v) < 0.) { n = -n; k = u_doublure; }
  vec3 nv = vue(n, v_p), r = reflect(-v, n); vec4 L = lum(nv); float E = ombre(v_p, n, L.r, 1., u_nc), m = step(1.5, v_c.a), g = v_c.a - 2. * m, R = L.b * g;
  if (u_cacheB > 0.) { vec3 d = u_boule.xyz - v_p; float l = length(d), a = asin(min(.999, u_boule.w / max(l, u_boule.w * 1.001))), q = smoothstep(cos(min(a + .45, 3.1)), cos(max(a - .30, 0.)), dot(r, d / l)); R = R * (1. - .9 * q) + q * .018 * g; }
  float fr = pow(1. - max(dot(n, v), 0.), 4.); vec3 M = vec3(0.); if (m > .5) { float e = ciel(u_rv * r, .35); M = k * (e * 2.2 + .25 * E); k *= .30; R *= 2.2; } else if (g > .75) M = vec3((.05 + .5 * fr) * ciel(u_rv * r, .35) * (g - .5));
  vec3 F = m > .5 ? mix(k * 3., vec3(1.), .35) : vec3(1.);
  if (u_jour > .5) { o_c = clair(k * jour(nv) * 1.20 * voile(mix(1., E / max(L.r, .001), .62)) + M * jour(nv) * .95 + F * R * .24); return; }
  o_c = fini(k * E + M + F * R); }`;

class Tenues {
  constructor(vue) {
    this.vue = vue; this.P = vue.prog(VS, vue.fs(FS)); this.F = {}; this.t = 0; this.vent = 0; this.bal = 0;
  }
  forme(n) { if (this.F[n]) return this.F[n]; const f = FAIT[n](); return this.F[n] = this.envoie(new Float32Array(f.v), f.t); }
  envoie(v, t, dyn) {
    const gl = this.vue.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); });
    const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(t), gl.STATIC_DRAW); return { vao, b, n: t.length, v };
  }
  cape() {
    if (!this.F.cape) { const v = new Float32Array((NU + 1) * (NV + 1) * 10), t = []; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const k = (j * (NU + 1) + i) * 10, b = max(exp(-(((NV - j) / 1.2) ** 2)), exp(-((min(i, NU - i) / 1.1) ** 2)) * (j > 2 ? 1 : 0), 0); const creux = max(-onde(2 * i / NU - 1), 0) * doux((j / NV - .1) / .6); v.set([...mix(VERT, FONCE, max(.55 * b, .55 * creux)), .22], k + 6); if (j < NV && i < NU) { const a = j * (NU + 1) + i, d = a + NU + 1; t.push(a, a + 1, d, d, a + 1, d + 1); } } this.F.cape = this.envoie(v, t, true); }
    const c = this.F.cape, gl = this.vue.gl; drap(this.t, this.vent, this.bal, c.v); gl.bindBuffer(gl.ARRAY_BUFFER, c.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, c.v); return c;
  }
  /* contacts sur la boule : [normale du plan, distance, largeur, force, force devant, côté couvert (+1 au-dessus, −1 au-dessous)] */
  contacts(porte) {
    const o = [], H = this.H, tour = p => [0, 1, 2].map(i => H[i * 4] * p[0] + H[i * 4 + 1] * p[1] + H[i * 4 + 2] * p[2]), met = (n, d, l, k, a, s) => o.push([...n, d, l, k, a, s]);
    if (porte.has("CAP")) met(tour([0, sin(CASQ[0] * rad), cos(CASQ[0] * rad)]), cos((CASQ[1] + 1) * rad), .09, .26, .30, 1);
    if (porte.has("HEADBAND")) { }
    if (porte.has("CROWN")) { const n = tour(ry(7)([0, sin(4 * rad), cos(4 * rad)])); met(n, .775, .09, .34, 0, 1); met(n, .80, .20, .42, 0, -1); }
    if (porte.has("BELT")) { const n = [0, -sin(CEINT[0] * rad), cos(CEINT[0] * rad)], f = CEINT[1] * rad; met(n, cos(f - .078), .05, .30, 0, -1); met(n, cos(f + .078), .06, .34, 0, 1); }
    if (porte.has("HEADPHONES")) for (const s of [-1, 1]) met(rx(-6)([s * cos(11 * rad), .02, sin(11 * rad)]), cos(.275), .07, .36, 0, 1);
    return o;
  }
  dessine(p, porte) {
    const vue = this.vue, gl = vue.gl, rig = vue.rig, A = rig.A, no = rig.no, S = window.SmilyVue, D = vue.D.lum, blanc = mir => vue.obstacles(mir || "", false), v = n => rig.v(p, n)[0] ?? rig.v(p, n), B = A[no.boule];
    const pose = (f, M, ob, o = {}) => { const u = vue.commun(this.P, 1, ob); gl.uniform4fv(u.u_m, new Float32Array(M)); const k = S.inv(M), N = [k[0], k[4], k[8], k[1], k[5], k[9], k[2], k[6], k[10]]; gl.uniformMatrix3fv(u.u_mn, true, new Float32Array(N)); gl.uniform1f(u.u_deux, o.deux ? 1 : 0); gl.uniform3fv(u.u_doublure, o.doublure || [0, 0, 0]); gl.bindVertexArray(f.vao); gl.drawElements(gl.TRIANGLES, f.n, gl.UNSIGNED_INT, 0); };
    const ob = blanc(), tete = S.mul(B, [...this.H]), nez = A[no.visage];
    if (porte.has("CAP")) pose(this.forme("casquette"), tete, ob); if (porte.has("CROWN")) pose(this.forme("couronne"), tete, ob); if (porte.has("HEADPHONES")) pose(this.forme("casque"), B, ob); if (porte.has("SUNGLASSES")) pose(this.forme("lunettes"), nez, ob); if (porte.has("BELT")) pose(this.forme("ceinture"), B, ob);
    for (const k of ["g", "d"]) { const w = porte.has("WRISTBANDS"), g = porte.has("GLOVES"); if (!w && !g) break; const m = A[no["bras6_" + k]].slice(), y = w ? .035 : .068; for (let i = 0; i < 3; i++) m[i * 4 + 3] += m[i * 4 + 1] * y; pose(this.forme(w ? "poignet" : "revers"), m, blanc("bras_" + k)); }
    if (porte.has("CAPE") && !this.sansCape) { pose(this.cape(), B, ob, { deux: true, doublure: MENTHE }); pose(this.forme("fermoirs"), B, ob); }
  }
  /* repère du chapeau : il suit le regard à gauche et à droite, et un peu de haut en bas */
  repere(p) { const S = window.SmilyVue, r = this.vue.rig.r, q = n => this.vue.rig.v(p, n), R = S.R3(S.R3(S.rx(r.REGARD), S.rz(q("vz"))), S.R3(S.rx(-r.REGARD + .4 * (r.REGARD - q("vx"))), S.ry(.5 * q("vr")))); this.H = [R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0]; }
}
window.SmilyTenues = Tenues;
})();
