/* salle.js : la vie de Smily dans sa maison. L'image de la maison est fixe (rendue par Blender) ; Smily, lui, est dessiné en vraie 3D (moteur.js) à la bonne
   place, passe derrière les meubles (carte des hauteurs, carte_maison.py), marche là où il a la place (carte du sol), court, nage, cuisine…
   Unités : u, v = pixels de l'image 1080 × 949 ; x, y, z = maison (coin du fond en 0) ; Smily fait S fois sa taille de modèle. */
(function () {
"use strict";
const { Vue, melange, doux } = window.SmilyVue, { sin, cos, PI, hypot, min, max, abs, exp, atan2, floor, round, random, sqrt } = Math, rad = PI / 180;
const S = .55, W = 1080, H = 949, U0 = 531.49, V0 = 322.18, KU = 51.9, KV = 29.273, KZ = 60.608, EL = 34.33, ELS = 18, K = 73.398, /* Gemini dessine Smily plus de face que sa maison : 18° au lieu de 34° */ EAU = -.07;
const borne = (v, a, b) => min(max(v, a), b), ecart = (a, b) => ((b - a + 540) % 360 + 360) % 360 - 180, image = (x, y, z) => [U0 + KU * (x + y), V0 + KV * (x - y) - KZ * z], sol = (u, v) => { const a = (u - U0) / KU, b = (v - V0) / KV; return [(a + b) / 2, (a - b) / 2]; }, hasard = l => l[floor(random() * l.length)];
const TETE = ["CAP", "HEADPHONES", "CROWN"], VMARCHE = .589, VCOURSE = 1.827, /* maison par seconde, quand les pieds ne glissent pas */ RB = .15, /* ballon de basket */ ANNEAU = [6.50, -.385, 3.22];

/* ---------- image de la maison, Smily par-dessus, meubles devant ---------- */
const VS = `#version 300 es
precision highp float; layout(location=0) in vec2 a_p; void main() { gl_Position = vec4(a_p, 0., 1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D; const float CE = ${cos(EL * rad)}, SE = ${sin(EL * rad)}, CS = ${cos(ELS * rad)}, SS = ${sin(ELS * rad)}; uniform sampler2D u_i, u_p, u_m, u_h, u_m2; uniform vec4 u_v; /* centre u, v ; pixels d'écran par pixel d'image ; tapis en marche */ uniform vec4 u_o; /* Smily : dans l'eau (1) ou non, hauteur du sol sous lui, taille, ligne v de ses pieds dans l'image */ uniform vec4 u_e; /* temps, tapis qui défile, piscine, rien */ uniform vec4 u_n; /* Smily dans la piscine : x, y, remous, nuit */
uniform vec4 u_b; /* ballon : centre u, v dans l'image, rayon en pixels d'image (0 = pas de ballon), hauteur du centre */ uniform vec4 u_c; /* ballon : profondeur par rapport à Smily, tour qu'il a fait, son ombre au sol u, v */ uniform vec2 u_s; /* sac de frappe : décalage du bas quand il balance, en pixels d'image */ uniform vec4 u_y; /* nouveau meuble : centre u, v de la vague de lumière, son rayon (< 0 : pas de vague), éclat */
out vec4 o_c;
vec2 img(vec2 f) { return vec2(u_v.x, u_v.y) + vec2(f.x, -f.y) / u_v.z; }
/* le sac de frappe, au repos : 1 dedans */
float sac(vec2 p, float e) { float w = p.y < 482. ? mix(1.5, 9., clamp((p.y - 464.) / 18., 0., 1.)) : 15.6 * sqrt(clamp(1. - pow(max(abs(p.y - 526.) - 38.3, 0.) / 9., 2.), 0., 1.)); return (1. - smoothstep(w + e - .6, w + e + .6, abs(p.x - 705.4))) * step(464., p.y) * step(p.y, 575. + e); }
vec2 dessac(vec2 q) { return q - u_s * clamp((q.y - 464.) / 109., 0., 1.); }
vec2 derriere(vec2 q) { return vec2(686. - abs(q.x - 689.) * .6, q.y); } /* le parquet qu'on voit à sa place */
float haut(vec2 q) { if (dot(u_s, u_s) > .02 && abs(q.x - 705.) < 48. && abs(q.y - 520.) < 62.) { vec2 r = dessac(q); q = sac(r, 0.) > .5 ? r : sac(q, 0.) > .5 ? derriere(q) : q; } return texture(u_h, q / vec2(1080., 949.)).r * 5.1 - 1.; }
float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
/* ballon de basket : couleur et part du pixel couverte ; n = relief */
vec4 ballon(vec2 q, out vec3 n) { vec2 d = (q - u_b.xy) / u_b.z; float r = length(d), px = 1. / (u_b.z * u_v.z); n = vec3(d.x, -d.y, sqrt(max(1. - r * r, 0.))); float a = u_c.y, c = cos(a), s = sin(a); vec3 m = vec3(n.x, c * n.y - s * n.z, s * n.y + c * n.z); m = vec3(.82 * m.x - .57 * m.z, m.y, .57 * m.x + .82 * m.z); float l = min(min(abs(m.x), abs(m.y)), abs(abs(m.z) - .62 + .22 * m.y * m.y)), t = 1. - smoothstep(.035, .035 + 1.6 * px, l); float k = .56 + .50 * max(dot(n, vec3(.30, .78, .55)), 0.); vec3 o = mix(vec3(.95, .55, .28), vec3(.27, .15, .10), t * .85) * k + .20 * pow(max(dot(n, vec3(.24, .66, .71)), 0.), 26.); return vec4(o, 1. - smoothstep(1. - 1.5 * px, 1. + .5 * px, r)); }
float bruit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }
/* hauteur, au-dessus du sol de la maison, du point de Smily vu à ce pixel */
vec2 zs(float d, vec2 q) { float P = 9. - 18. * d, Y = (u_o.w - q.y) / (73.398 * u_o.z), z = Y * CS + P * SS, g = P * CS - Y * SS; return vec2(u_o.y + u_o.z * (SE * (g * CE + z * SE) + CE * Y), u_o.y + u_o.z * z); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), T = textureSize(u_i, 0) - 1; vec2 f = gl_FragCoord.xy - vec2(T + 1) * .5, q = img(f); vec2 st = q / vec2(1080., 949.); float h = haut(q), a = (q.x - 531.49) / 51.9, b = (q.y - 322.18 + 60.608 * -.07) / 29.273; vec2 w = vec2(a + b, a - b) * .5; /* point de l'eau à ce pixel */
  float bassin = u_e.z * step(7.5, w.x) * step(w.x, 9.41) * step(-6.95, w.y) * step(w.y, -1.52) * step(h, -.03);
  vec2 rid = vec2(0.); if (bassin > 0.) { float t = u_e.x; rid = vec2(bruit(w * 2.1 + vec2(t * .30, t * .19)) - .5, bruit(w * 2.1 + vec2(-t * .24, t * .27) + 7.) - .5); float d = length(w - u_n.xy); rid += normalize(w - u_n.xy + 1e-4) * sin(d * 13. - t * 7.5) * exp(-d * 1.7) * u_n.z * .9; }
  vec3 m = texture(u_m, st + rid * .0022 * bassin).rgb;
  if (u_y.z >= 0.) { /* le nouveau meuble apparaît : une vague de lumière part de lui */ float e = length((q - u_y.xy) * vec2(1., 1.45)) + 7. * (bruit(q * .055) - .5), k = 1. - smoothstep(u_y.z - 46., u_y.z, e); m = mix(texture(u_m2, st).rgb, m, k); float g = exp(-pow((e - u_y.z + 20.) / 24., 2.)) * u_y.w; m += vec3(.16, .62, .44) * g + vec3(.5) * step(.985, h1(floor(q * .5) + floor(u_e.x * 9.))) * g; }
  if (dot(u_s, u_s) > .02 && abs(q.x - 705.) < 48. && abs(q.y - 520.) < 62.) { vec2 r = dessac(q); m = mix(m, texture(u_m, derriere(q) / vec2(1080., 949.)).rgb, sac(q, 1.6)); m = mix(m, texture(u_m, r / vec2(1080., 949.)).rgb, sac(r, 0.)); }
  if (u_b.z > 0. && h < .12 && h > -.05) { vec2 d = (q - u_c.zw) / (u_b.z * vec2(1., .564)); m *= 1. - .42 / (1. + 2.4 * max(u_b.w - .15, 0.)) * (1. - smoothstep(.25, 1.35 + .5 * max(u_b.w - .15, 0.), length(d))); }
  m *= mix(vec3(1.), vec3(.36, .46, .62), u_n.w);
  if (bassin > 0.) { float t = u_e.x; vec2 e = w * 1.7 + rid * .9; float l = abs(bruit(e + vec2(t * .22, -t * .17)) - .5) + abs(bruit(e * 1.9 + vec2(-t * .26, t * .20) + 3.) - .5) * .6; m += ((1. - smoothstep(.0, .16, l)) * .055 + dot(rid, vec2(.035, .045))) * bassin * (1. - .6 * u_n.w); }
  if (u_v.w > 0. && h > .1 && h < .24) { float A = (q.x - 531.49) / 51.9, B = (q.y - 322.18 + 60.608 * .17) / 29.273; vec2 s = vec2(A + B, A - B) * .5; float d = step(1.12, s.x) * step(s.x, 2.10) * step(-5.03, s.y) * step(s.y, -4.42); float e = abs(fract(s.x / .33 - u_e.y) - .5); m *= 1. - .16 * d * u_v.w * (1. - smoothstep(.03, .10, e)); }
  /* le ballon : caché par les meubles plus proches, devant ou derrière Smily */
  vec3 bn; vec4 bl = vec4(0.); float bp = -99.; if (u_b.z > 0. && length(q - u_b.xy) < u_b.z + 2.) { bl = ballon(q, bn); float z = u_b.w + u_b.z / 73.398 * (bn.y * CE + bn.z * SE), v = 0.; for (int i = 0; i < 4; i++) v += step(haut(img(f + vec2(float(i & 1), float(i >> 1)) * .5 - .25)), max(z, .02) + .05); bl.a *= v * .25; bp = u_c.x + bn.z * u_b.z / (73.398 * u_o.z); }
  vec4 c = texelFetch(u_i, p, 0); if (c.a < .004) { o_c = vec4(mix(m, bl.rgb, bl.a), 1.); return; }
  float d = texelFetch(u_p, p, 0).r; for (int i = 0; i < 4; i++) d = min(d, texelFetch(u_p, clamp(p + ivec2(i < 2 ? i * 2 - 1 : 0, i < 2 ? 0 : i * 2 - 5), ivec2(0), T), 0).r);
  bool ombre = d > .9995; vec2 zz = ombre ? vec2(u_o.y) : zs(d, q); float z = zz.x, zr = zz.y, v = 0.;
  for (int i = 0; i < 4; i++) { float k = haut(img(f + vec2(float(i & 1), float(i >> 1)) * .5 - .25)); v += ombre ? step(k, z + .05) * step(z - .6, k) : step(k, max(z, u_o.y) + .05); } v *= .25;
  if (ombre && bassin > 0. && u_o.x > 0.) v *= .5;
  if (!ombre && bassin > 0. && zr < -.055) { /* sous l'eau : on le voit à travers */
    ivec2 r = clamp(p + ivec2(rid * u_v.z * 9.), ivec2(0), T); vec4 c2 = texelFetch(u_i, r, 0); if (c2.a > .5 && texelFetch(u_p, r, 0).r < .9995) c = c2; float g = clamp((-.055 - zr) * 1.6, 0., 1.); c.rgb = mix(c.rgb, m * c.a, .52 + .26 * g); }
  if (!ombre && u_n.z > 0. && bassin > 0.) c.rgb = mix(c.rgb, vec3(1.) * c.a, .75 * (1. - smoothstep(.0, .028, abs(zr + .055)))); /* trait clair de l'eau autour de lui */
  if (u_n.w > 0.) c.rgb *= mix(vec3(1.), vec3(.52, .62, .80), u_n.w);
  vec3 o = c.rgb * v + m * (1. - c.a * v); o_c = vec4(mix(o, bl.rgb, bl.a * (ombre ? 1. : 1. - c.a * v * step(bp, 9. - 18. * d))), 1.);
}`;

/* ---------- où il peut marcher : grille de 5 cm, chemin le plus court, puis coins arrondis ---------- */
class Sol {
  constructor(o) { this.o = o; const s = atob(o.b); this.g = new Uint8Array(o.nx * o.ny); for (let i = 0; i < this.g.length; i++) this.g[i] = s.charCodeAt(i >> 3) >> (7 - (i & 7)) & 1; }
  c(x, y) { const o = this.o, i = floor((x - o.x0) / o.pas), j = floor((y - o.y0) / o.pas); return i < 0 || j < 0 || i >= o.nx || j >= o.ny ? -1 : j * o.nx + i; }
  ok(x, y) { const c = this.c(x, y); return c >= 0 && this.g[c] === 1; }
  p(c) { const o = this.o; return [o.x0 + (c % o.nx + .5) * o.pas, o.y0 + (floor(c / o.nx) + .5) * o.pas]; }
  pres(x, y, dmax = 9) { if (this.ok(x, y)) return [x, y]; let b = null, bd = dmax * dmax; for (let c = 0; c < this.g.length; c++) if (this.g[c]) { const [a, e] = this.p(c), d = (a - x) ** 2 + (e - y) ** 2; if (d < bd) { bd = d; b = [a, e]; } } return b; }
  droit(a, b) { const n = Math.ceil(hypot(b[0] - a[0], b[1] - a[1]) / .025); for (let i = 1; i < n; i++) if (!this.ok(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; }
  chemin(a, b) {
    a = this.pres(...a); const f = this.pres(...b); if (!a || !f) return []; if (this.droit(a, f)) return [f]; const o = this.o, n = o.nx, D = new Float32Array(this.g.length).fill(1e9), V = new Int32Array(this.g.length).fill(-1), s = this.c(...a), t = this.c(...f), tas = [[0, s]], est = c => hypot(c % n - t % n, floor(c / n) - floor(t / n)); D[s] = 0;
    const pousse = e => { let i = tas.push(e) - 1; while (i) { const q = (i - 1) >> 1; if (tas[q][0] <= e[0]) break; tas[i] = tas[q]; i = q; } tas[i] = e; }, tire = () => { const r = tas[0], e = tas.pop(); if (tas.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= tas.length) break; if (k + 1 < tas.length && tas[k + 1][0] < tas[k][0]) k++; if (tas[k][0] >= e[0]) break; tas[i] = tas[k]; i = k; } tas[i] = e; } return r; };
    while (tas.length) { const [, c] = tire(); if (c === t) break; const i = c % n, j = floor(c / n); for (let q = 0; q < 8; q++) { const di = [1, -1, 0, 0, 1, 1, -1, -1][q], dj = [0, 0, 1, -1, 1, -1, 1, -1][q], k = c + dj * n + di; if (i + di < 0 || i + di >= n || j + dj < 0 || j + dj >= o.ny || !this.g[k]) continue; const d = D[c] + (q < 4 ? 1 : 1.4142); if (d < D[k]) { D[k] = d; V[k] = c; pousse([d + est(k), k]); } } }
    if (V[t] < 0) return []; const L = [f]; for (let c = V[t]; c >= 0 && c !== s; c = V[c]) L.push(this.p(c)); L.reverse(); const R = []; let p = a; for (let i = 0; i < L.length;) { let k = L.length - 1; while (k > i && !this.droit(p, L[k])) k--; R.push(L[k]); p = L[k]; i = k + 1; } return R;
  }
}

/* ---------- les endroits de la maison : boîte (pour le doigt) et ce qu'il y fait ---------- */
/* de … a : niveaux où l'endroit existe (rien = toujours) ; v : ce qu'il y fait ; b : x0, x1, y0, y1, z0, z1. Le premier touché gagne : ce qui est devant d'abord. */
const LIEUX = [
  { v: "bronze", de: 12, b: [7.45, 9.35, -1.0, -.25, 0, .8] }, { v: "bronze", de: 12, b: [7.6, 9.3, -.9, .6, 1.9, 2.5] }, { v: "boxe", de: 10, b: [6.2, 6.9, -3.70, -2.70, 0, 2.4] }, { v: "basket", de: 13, b: [6.04, 6.96, -.6, 0, 2.9, 3.75] }, { v: "canape", de: 11, b: [4.42, 5.76, -.98, -.13, 0, .8] },
  { v: "ballon", de: 9, b: [5.72, 6.44, -5.98, -5.26, 0, .74] }, { v: "statue", de: 20, b: [9.1, 9.9, -8.4, -7.55, 0, 1.35] }, { v: "velo", de: 14, b: [7.0, 8.67, -8.1, -7.6, 0, 1.0] }, { v: "halteres", de: 9, b: [.85, 1.3, -6.6, -5.4, 0, .5] }, { v: "etirement", b: [1.2, 2.42, -8.15, -5.55, 0, .06] },
  { v: "deballe", a: 2, b: [.3, 3.1, -3.5, -.2, 0, 1.6] }, { v: "deballe", a: 1, b: [4.6, 6.5, -2.3, -.2, 0, 1.6] }, { v: "deballe", de: 2, a: 3, b: [4.5, 5.5, -1.3, -.3, 0, 1.3] }, { v: "deballe", de: 3, a: 4, b: [.4, 1.6, -5.2, -4.2, 0, 1.1] }, { v: "deballe", de: 4, a: 5, b: [.1, 1.0, -8.1, -5.6, 0, 1.1] },
  { v: "squat", a: 5, b: [5.0, 5.9, -7.95, -6.15, 0, .65] }, { v: "squat", de: 6, b: [4.45, 6.75, -8.26, -6.45, 0, 2.27] }, { v: "halteres", b: [.13, 4.2, -8.30, -7.55, 0, .9] }, { v: "halteres", de: 6, b: [.13, .95, -8.26, -5.55, 0, 1.0] }, { v: "course", de: 5, b: [.42, 2.30, -5.22, -4.22, 0, 1.3] },
  { v: "cuisine", de: 3, b: [2.05, 3.30, -3.45, -1.65, 0, 1.15] }, { v: "cuisine", de: 3, b: [0, 3.3, -2.9, 0, 0, 1.9] }, { v: "boire", de: 2, b: [.15, .95, -3.9, -3.3, 0, 1.5] }, { v: "boire", de: 2, b: [5.84, 6.67, -.66, 0, 0, 1.2] }, { v: "nage", de: 7, b: [7.24, 9.63, -7.15, -1.25, -.1, .08] },
  { v: "sieste", de: 4, b: [-.15, 2.88, -2.93, 0, 2.9, 3.95] }, { v: "sieste", de: 4, b: [2.85, 4.09, -.91, -.16, 0, 3.0] }, { v: "joie", de: 16, b: [1.95, 2.85, -.3, 0, 3.55, 4.15] }, { v: "danse", de: 8, b: [0, .4, -8.05, -7.2, 2.9, 3.75] }, { v: "danse", de: 8, b: [0, .4, -4.1, -3.3, 2.9, 3.75] }, { v: "danse", de: 18, b: [.05, .15, -6.95, -4.1, 2.8, 3.4] },
];
/* où regarder quand le meuble du niveau arrive (u, v, zoom) et ce qu'il essaie tout de suite */
const VEDETTE = { 2: [600, 430, 1.25], 3: [531, 355, 1.9], 4: [531, 200, 1.9], 5: [355, 461, 2.1], 6: [440, 640, 1.7], 7: [749, 691, 1.6], 8: [246, 290, 1.8], 9: [418, 610, 1.9], 10: [705, 530, 2.3], 11: [765, 465, 2.3], 12: [950, 500, 2.2], 13: [858, 340, 2.3], 14: [530, 751, 2.2], 15: [564, 607, 2.1], 16: [651, 170, 2.4], 17: [880, 630, 2.4], 18: [424, 252, 1.7], 19: [495, 200, 1.25], 20: [610, 780, 2.3] };
const ESSAIE = { 2: "boire", 3: "cuisine", 4: "sieste", 5: "course", 6: "squat", 7: "nage", 8: "danse", 9: "ballon", 10: "boxe", 11: "canape", 12: "bronze", 13: "basket", 14: "velo", 15: "danse", 16: "joie", 17: "nage", 18: "danse", 19: "danse", 20: "statue" };
const CARTONS = { 1: [[2.0, -3.4, 0], [3.6, -1.7, 45], [4.8, -2.4, 70]], 2: [[2.0, -3.4, 0], [3.6, -1.7, 45], [4.6, -2.2, 70]], 3: [[4.6, -2.2, 70], [2.5, -4.4, 0]], 4: [[2.5, -4.4, 0], [1.9, -6.4, 20]], 5: [[1.9, -6.4, 20]] };
const ANCIENS = { debut: "n1", jour: "n7" }, niveauDe = p => +String(ANCIENS[p] || p).slice(1) || 1;
/* coins de la boîte vus à l'écran → le doigt est-il dedans ? */
function dedans(u, v, b) {
  const P = []; for (const x of [b[0], b[1]]) for (const y of [b[2], b[3]]) for (const z of [b[4], b[5]]) P.push(image(x, y, z)); P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const tour = L => { const o = []; for (const p of L) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; }, h = tour(P).concat(tour(P.slice().reverse()));
  return h.every((a, i) => { const c = h[(i + 1) % h.length]; return (c[0] - a[0]) * (v - a[1]) - (c[1] - a[1]) * (u - a[0]) >= -1e-6; });
}

class Maison {
  /* vue : le moteur (moteur.js), gardé d'une scène à l'autre ; infos : { piece: "n1" … "n20", image, hauteurs, sol, avant: image du niveau d'avant si le meuble vient d'arriver } */
  constructor(vue, infos) {
    this.toile = vue.toile; this.vue = vue; const gl = this.gl = vue.gl; vue.decor = () => this.compose(); { const j = vue.D.jour; vue.jour = { blanc: new Float32Array(j.blanc), vert: new Float32Array(j.vert), ombre: [.89, 1, 1.244], cle: [0, 0, 1], cadre: [0, 0, 1, 0] }; } this.prog = vue.pmaison = vue.pmaison || vue.prog(VS, FS); this.rig = vue.rig; this.toile.style.background = "";
    const tex = (u, f, mip) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); f(); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    this.tx = [tex(5, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, infos.image), true)]; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); this.tx.push(tex(6, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, infos.hauteurs))); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); if (infos.avant) this.tx.push(tex(7, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, infos.avant), true));
    this.piece = infos.piece; const n = this.n = niveauDe(infos.piece); this.neuf = !!infos.avant; this.vague = this.neuf ? 0 : -1; this.lieux = LIEUX.filter(l => n >= (l.de || 1) && n <= (l.a || 99)); this.sa = 0; this.sv = 0; this.balle = n >= 13 ? { x: 4.35, y: -2.1, z: RB, vx: 0, vy: 0, vz: 0, tour: 0, tenu: "", col: 0, but: 0 } : null; this.sol = new Sol(infos.sol); this.dt = 0; this.t = 0; this.humeur = "WAITING"; this.tenue = new Set(); this.zs = 1.9;
    Object.assign(this, { x: 5.2, y: -4.7, z: 0, cap: 45, v: 0, g: { nom: "salut", t: 0, v: 1 }, de: null, mel: 1, fondu: .3, regard: 0, regarde: 0, clin: 0, remous: 0, defile: 0, tapis: 0, envie: null, dernier: "", vent: 0, bal: 0 });
    this.p = new Float32Array(this.rig.D.repos); this.cu = W / 2; this.cv = H / 2; this.cz = 1; this.mode = "maison"; this.libre = 0; this.scene = this.vie(); this.pousse = [0, 0];
  }
  /* taille voulue en pixels ; un téléphone lent dessine plus petit (qualite) plutôt que saccadé */
  taille(w, h) { this.w0 = w; this.h0 = h; const q = this.qualite || 1, a = max(2, round(w * q)), b = max(2, round(h * q)); this.vue.taille(a, b); this.ech = a / W; }
  regle(o) { if (o.humeur) this.humeur = o.humeur; if (o.tenue) this.tenue = new Set(o.tenue); if (o.zoom) this.zs = o.zoom; if (o.nuit !== undefined && !!o.nuit !== !!this.nuit) { this.nuit = o.nuit ? 1 : 0; this.envie = null; this.etage = this.boxeur = this.soleil = false; this.haut = undefined; this.z = 0; if (this.balle) this.balle.tenu = ""; this.scene = this.vie(); } }
  /* sol sous Smily : tapis de course, eau, canapé, transat, gros ballon, ou parquet */
  sous(x = this.x, y = this.y) { const n = this.n; if (this.haut !== undefined) return this.haut; return n >= 5 && x > 1.0 && x < 2.24 && y > -5.2 && y < -4.25 ? .17 : n >= 7 && x > 7.45 && x < 9.5 && y > -7 && y < -1.45 ? EAU : n >= 11 && x > 4.42 && x < 5.76 && y > -.98 ? .405 : n >= 12 && x > 7.45 && y > -.98 ? .395 : n >= 9 && hypot(x - 6.08, y + 5.62) < .22 ? .70 : 0; }

  /* ---------- gestes ---------- */
  geste(nom, fondu = .30, v = 1, t = 0) { if (this.g.nom === nom) { this.g.v = v; return; } this.de = this.p.slice(); this.mel = 0; this.fondu = fondu; this.g = { nom, t, v }; }
  bouge(dt) {
    this.g.t += dt * this.g.v; let p = this.vue.gestes.a(this.g.nom, this.g.t); if (this.mel < 1) { this.mel = min(1, this.mel + dt / this.fondu); p = melange(this.rig, this.de, p, doux(this.mel)); }
    const i = this.rig.i, voir = borne(ecart(this.cap, 45) * .75, -78, 78) * this.regard + 22 * borne(ecart(this.cap, 45) / 45, -1, 1) * (1 - this.regard); this.p = p.slice(); if (this.g.nom !== "dos") p[i.vz[0]] += voir;
    if (this.tenue.has("HEADBAND")) p[i.bandeau[0]] = 1; else if (TETE.some(n => this.tenue.has(n))) p[i.bandeau[0]] = 0; this.habille(dt); /* une seule chose sur la tête */
    if (this.clin > 0) { this.clin -= dt; const k = i.oeil_g[0], q = i.oeil_d[0], o = this.rig.D.oeils, n = o.indexOf("arc"); if (n >= 0 && p[i.triste[0]] < .5) for (let j = 0; j < o.length; j++) p[k + j] = p[q + j] = j === n ? 1 : 0; }
    return p;
  }
  /* ce qu'il porte en ce moment : rien pour dormir, ni cape ni casque audio dans l'eau ; la cape vole quand il court et balance quand il tourne */
  habille(dt) {
    const s = this.nuit ? new Set() : new Set(this.tenue), n = this.g.nom, tour = ecart(this.capAvant ?? this.cap, this.cap) / max(dt, 1e-3); this.capAvant = this.cap; s.delete("HEADBAND"); if (this.boxeur) s.add("GLOVES"); if (this.soleil) { s.add("SUNGLASSES"); s.delete("CAPE"); s.delete("CAP"); s.delete("HEADPHONES"); } if (this.g.nom === "assis") s.delete("CAPE"); if (this.z < -.02 || n === "crawl" || n === "dos") { s.delete("CAPE"); s.delete("HEADPHONES"); } this.vue.porte = s;
    const vent = n === "course" ? .85 * this.g.v : n === "marche" ? .10 * this.g.v : n === "bond" ? .35 * max(0, sin(PI * borne((this.g.t - .2) / .5, 0, 1))) : 0; this.vent += (vent - this.vent) * min(1, 5 * dt); this.bal += (borne(tour / 260, -1, 1) - this.bal) * min(1, 6 * dt); const T = this.vue.tenues; if (T) { T.t = this.t; T.vent = this.vent; T.bal = this.bal; }
  }
  /* ---------- déplacements (suites d'images : une par tour) ---------- */
  presse() { return !!this.envie; }
  *attend(T, sansPresse) { let t = 0; while (t < T && (sansPresse || !this.presse())) { t += this.dt; yield; } }
  *tourne(cap, vite = 420) { while (abs(ecart(this.cap, cap)) > 1) { const e = ecart(this.cap, cap); this.cap += borne(e, -vite * this.dt, vite * this.dt); yield; } this.cap = cap; }
  *va(x, y, cap, vite) {
    const L = this.sol.chemin([this.x, this.y], [x, y]); if (!L.length) return; let D = 0, a = [this.x, this.y]; for (const b of L) { D += hypot(b[0] - a[0], b[1] - a[1]); a = b; } if (D < .12) { if (cap !== undefined) yield* this.tourne(cap); return; }
    const cours = vite ?? (D > 3.6 && this.humeur !== "SAD" && this.humeur !== "SLEEPY"), V = cours ? VCOURSE : this.humeur === "SAD" ? VMARCHE * 1.05 : VMARCHE * 1.75; let s = 0, i = 0; this.geste(cours ? "course" : "marche", .25); this.regard = 0;
    while (i < L.length) {
      const b = L[i], dx = b[0] - this.x, dy = b[1] - this.y, d = hypot(dx, dy), dernier = i === L.length - 1; let reste = d; for (let k = i; k < L.length - 1; k++) reste += hypot(L[k + 1][0] - L[k][0], L[k + 1][1] - L[k][1]);
      const e = ecart(this.cap, atan2(dx, -dy) / rad); this.cap += borne(e, -430 * this.dt, 430 * this.dt); const but = V * borne(1 - abs(e) / 95, .10, 1) * borne(reste / .45 + .25, .3, 1); s += borne(but - s, -5 * this.dt, 3.2 * this.dt); const f = min(s * this.dt, d); this.x += dx / max(d, 1e-6) * f; this.y += dy / max(d, 1e-6) * f; this.z = this.sous(); this.g.v = s / (cours ? VCOURSE : VMARCHE); if (d - f < (dernier ? .02 : .16)) i++; yield;
    }
    this.geste("repos", .25); if (cap !== undefined) yield* this.tourne(cap);
  }
  /* petit saut jusqu'à (x, y, z) : élan, envol, réception (geste « bond ») */
  *saute(x, y, z, cap, haut = .35, vite = 1) {
    yield* this.tourne(cap ?? atan2(x - this.x, -(y - this.y)) / rad); const x0 = this.x, y0 = this.y, z0 = this.z; this.geste("bond", .12, vite); let t = 0; const T = .90;
    while (t < T) { t += this.dt * vite; const u = borne((t - .26) / .36, 0, 1); if (this.etage) this.haut = u < .5 ? z0 : z; this.x = x0 + (x - x0) * u; this.y = y0 + (y - y0) * u; this.z = z0 + (z - z0) * u + 4 * haut * u * (1 - u); yield; } this.x = x; this.y = y; this.z = z; this.g.t = 0;
  }
  *fait(nom, T, cap = 45, fondu = .35) { yield* this.tourne(cap); this.geste(nom, fondu); yield* this.attend(T); }

  /* ---------- ses activités ---------- */
  *course() { yield* this.va(2.95, -4.74, -90); yield* this.saute(1.74, -4.74, .17, -90, .30); this.geste("course", .3, .2); let t = 0, T = 10 + 4 * random(); this.regard = 1; while (t < T && !this.presse()) { t += this.dt; const k = doux(t / 1.6) * doux((T - t) / 1.2) * .82 + .18; this.g.v = k; this.defile += k * VCOURSE / .33 * this.dt; this.court = 1; this.regard += ((sin(t * .9) > -.55 ? 1 : 0) - this.regard) * min(1, 5 * this.dt); yield; } this.geste("repos", .3); this.regard = 0; yield* this.saute(2.95, -4.74, 0, 90, .28); }
  *etirement() { yield* this.va(1.86, -6.75); yield* this.fait("etirement", 8.8); }
  *halteres() { yield* this.va(1.92, -7.0); yield* this.fait("halteres", 7.8); }
  *squat() { const b = this.n < 6; yield* this.va(b ? 4.4 : 5.9, b ? -6.2 : -5.25); yield* this.fait("squat", 7.2); }
  *cuisine() { yield* this.va(1.52, -2.62, 90, false); if (hypot(this.x - 1.52, this.y + 2.62) > .3) return; let t = 0; while (t < .35) { t += this.dt; this.z = .22 * doux(t / .35); yield; } this.regard = .5; this.geste("cuisine", .35); yield* this.attend(10.8); this.geste("repos"); while (this.z > 0) { this.z = max(0, this.z - .8 * this.dt); yield; } this.regard = 0; yield* this.va(3.6, -4.1, 45, false); if (!this.presse() && random() < .6) { this.geste("boire", .35); yield* this.attend(3.6); } }
  *boire() { yield* this.va(4.3, -3.6); yield* this.fait("boire", 3.6); }
  *danse() { yield* this.va(5.16, -4.58); yield* this.fait("danse", 7.68); }
  *salut() { yield* this.va(5.3, -4.4); yield* this.fait("salut", 4.8); }
  *joie() { yield* this.fait("joie", 3.4, 45, .15); }
  *triste() { yield* this.fait("triste", 8); }
  *deballe() { const [x, y, cap] = hasard(CARTONS[this.n] || CARTONS[5]); yield* this.va(x, y); yield* this.fait("joie", 3.4, cap); yield* this.fait("salut", 2.4); }
  /* devant le vélo, devant sa statue (il prend la pose), une sieste dans son lit */
  *velo() { yield* this.va(6.7, -6.0); yield* this.tourne(20); yield* this.fait("salut", 2.4, 20); yield* this.fait("joie", 1.7); }
  *statue() { yield* this.va(6.7, -6.0); yield* this.tourne(60); this.geste("repos"); yield* this.attend(.8); yield* this.fait("joie", 3.4, 45, .15); }
  *sieste() {
    yield* this.va(4.12, -1.62); if (hypot(this.x - 4.12, this.y + 1.62) > .35 || this.presse()) return; this.etage = true;
    for (const [x, y, z, cap] of [[3.85, -.68, .55, -160], [3.59, -.66, 1.29, -95], [3.315, -.66, 2.04, -90], [3.035, -.66, 2.79, -90], [2.3, -.74, 3.27, -90]]) yield* this.saute(x, y, z, cap, .24, 1.35);
    yield* this.saute(1.12, -.86, 3.75, -85, .36); this.geste("dodo", .7); yield* this.tourne(45, 220); yield* this.attend(9 + 3 * random()); this.geste("salut", .5); yield* this.attend(2.0, true);
    yield* this.saute(2.3, -.74, 3.27, 95, .24); yield* this.saute(4.25, -2.15, 0, 125, .5, .55); this.etage = false; this.haut = undefined; yield* this.fait("joie", 1.7, 45, .15);
  }
  /* gros ballon : il s'assoit dessus et rebondit */
  *ballon() {
    yield* this.va(5.45, -5.0); if (this.presse()) return; yield* this.saute(6.08, -5.62, .70, 135, .55); this.geste("assis", .3); yield* this.tourne(45, 500); let t = 0; const T = 7 + 3 * random();
    while (t < T && !this.presse()) { t += this.dt; const k = doux(t / .8) * doux((T - t) / .8); this.z = .68 + .13 * k * abs(sin(t * 4.4)); this.regard = 1; yield; } this.regard = 0; yield* this.saute(5.3, -4.85, 0, -45, .30);
  }
  /* sac de frappe : les gants, gauche, droite… et le sac balance */
  *boxe() {
    yield* this.va(5.52, -3.24, 92); if (hypot(this.x - 5.52, this.y + 3.24) > .3 || this.presse()) return; this.boxeur = true; this.geste("boxe", .3); this.regard = .25; let t = 0; const T = 9.6;
    while (t < T && !this.presse()) { t += this.dt; const a = (this.g.t - this.dt) % 2.4, b = this.g.t % 2.4; for (const [q, f] of [[.25, 1], [.77, 1.15], [1.45, .9], [1.71, 1.3]]) if (a < q && b >= q && t > .3) this.sv += .62 * f; yield; } this.regard = 0; this.boxeur = false; this.geste("repos", .3); if (!this.presse()) yield* this.fait("joie", 1.7, 45, .15);
  }
  /* canapé : hop, assis, les pieds qui battent la mesure */
  *canape() { yield* this.va(5.0, -1.62); if (hypot(this.x - 5.0, this.y + 1.62) > .4 || this.presse()) return; yield* this.saute(5.22, -.76, .405, 170, .42); this.geste("assis", .3); yield* this.tourne(8, 420); this.regard = .75; yield* this.attend(10 + 4 * random()); this.regard = 0; yield* this.saute(5.0, -1.62, 0, 0, .25); }
  /* transat : lunettes de soleil, mains derrière la tête */
  *bronze() { const p = this.sol.pres(6.95, -1.0, .8); if (!p) return; yield* this.va(...p); if (hypot(this.x - p[0], this.y - p[1]) > .3 || this.presse()) return; this.soleil = true; yield* this.saute(8.02, -.63, .395, 100, .75); this.geste("bronze", .45); yield* this.tourne(90); yield* this.attend(11 + 4 * random()); yield* this.saute(...p, 0, -100, .6); this.soleil = false; }
  /* basket : il va chercher le ballon, dribble, tire ; dedans une fois sur deux ou trois ratés, jamais deux ratés de suite */
  *basket() {
    const B = this.balle; if (!B) return; const pt = hasard([[3.9, -1.62], [4.05, -2.05], [3.8, -2.45]]); let rate = false;
    for (let n = 2 + floor(random() * 2); n > 0 && !this.presse(); n--) {
      let t = 0; while (hypot(B.vx, B.vy) > .5 && t < 2.5) { t += this.dt; if (this.presse()) return; yield; }
      const d = hypot(B.x - this.x, B.y - this.y) || 1; this.vise = true; yield* this.va(B.x + (this.x - B.x) / d * .5, B.y + (this.y - B.y) / d * .5); this.vise = false; if (hypot(B.x - this.x, B.y - this.y) > 1.3) return; if (this.presse()) return;
      yield* this.tourne(atan2(B.x - this.x, -(B.y - this.y)) / rad - 25); this.geste("dribble", .2); B.tenu = "dribble"; B.pas = 0; yield* this.attend(.9); if (this.presse()) { this.lache(); return; }
      yield* this.va(pt[0], pt[1], atan2(ANNEAU[0] - pt[0], -(ANNEAU[1] - pt[1])) / rad, false); if (this.presse()) { this.lache(); return; }
      this.geste("dribble", .2); this.regard = .7; yield* this.attend(.60 * (2 + floor(random() * 3))); this.regard = 0; if (this.presse()) { this.lache(); return; } this.geste("tir", .16); B.tenu = "tir"; while (this.g.nom === "tir" && this.g.t < .77) yield; rate = !rate && random() < .4; this.tire(rate);
      t = 0; while (t < 1.55) { t += this.dt; yield; } if (B.but > 0) { yield* this.fait("joie", 1.7, 45, .15); } else { this.geste("repos", .3); yield* this.attend(.5); } B.but = 0;
    }
    if (!this.presse() && random() < .5) yield* this.fait("danse", 3.84);
  }
  *nage() {
    yield* this.va(6.85, -4.1, 90); yield* this.saute(this.n >= 17 ? 8.10 : 8.46, -4.1, EAU, 90, .95, .85); this.eclabousse(); this.geste("crawl", .45); yield* this.tourne(0, 300); let t = 0, T = 13 + 5 * random(), sens = -1, s = 0; this.remous = 1;
    while (t < T || this.y < -4.6 || !this.sol.ok(6.7, this.y)) {
      if (this.presse() && t < T) t = T; t += this.dt; const but = sens < 0 ? -6.05 : -2.45, d = but - this.y, dir = Math.sign(d); s += (dir * borne(abs(d) * 1.2, .12, sens < 0 ? .95 : .72) - s) * min(1, 3 * this.dt); this.y += s * this.dt; this.z = EAU; this.regard = 0; if (abs(d) < .08) { sens = -sens; this.geste(sens < 0 ? "crawl" : "dos", .75); } yield;
    }
    this.geste("repos", .5); yield* this.tourne(-90, 260); yield* this.saute(6.7, this.y, 0, -90, .9, .9); this.remous = 0; this.eclabousse(.5); yield* this.tourne(45); if (!this.presse()) { this.geste("joie", .15); yield* this.attend(1.7); }
  }
  eclabousse(k = 1) { this.remous = 1 + 1.6 * k; }
  choix() {
    const n = this.n, h = this.humeur, q = (de, ...l) => n >= de ? l : [], cartons = n < 6 ? ["deballe"] : [];
    const L = h === "SLEEPY" ? ["etirement", "boire", "salut", ...cartons, ...q(3, "cuisine"), ...q(4, "sieste"), ...q(7, "nage"), ...q(11, "canape", "canape"), ...q(12, "bronze")]
      : h === "SAD" ? ["triste", "etirement", "squat", ...cartons, ...q(3, "cuisine"), ...q(5, "course"), ...q(7, "nage"), ...q(10, "boxe"), ...q(11, "canape")]
      : ["etirement", "halteres", "squat", "boire", ...cartons, ...q(3, "cuisine"), ...q(5, "course"), ...q(7, "nage"), ...q(8, "danse"), ...q(9, "ballon"), ...q(10, "boxe"), ...q(11, "canape"), ...q(12, "bronze"), ...q(13, "basket"), ...(h === "PROUD" || h === "ON_FIRE" ? ["danse", "joie", "danse"] : ["salut"]), ...(n > 4 ? [ESSAIE[n]] : [])];
    return hasard(L.filter(a => a !== this.dernier));
  }
  *dort() { this.x = 1.86; this.y = -6.75; this.cap = 45; this.geste("dodo", .3); for (;;) { this.envie = null; if (this.clin > 0) { this.geste("salut", .4); yield* this.attend(3, true); this.clin = 0; this.geste("dodo", .8); } yield; } }
  /* le meuble du niveau arrive : la caméra va dessus, il apparaît dans une vague de lumière, Smily saute de joie et court l'essayer */
  *decouvre() {
    this.mode = "vedette"; this.debutVu = true; this.geste("salut", .3); yield* this.attend(1.3, true); let t = 0; const T = 2.1; while (t < T) { t += this.dt; const k = min(1, t / T); this.vague = 1500 * k * k * (.35 + .65 * k); if (t > .5) this.geste("joie", .2); yield; } this.vague = -1; this.neuf = false; yield* this.attend(1.2, true); if (this.mode === "vedette") this.mode = "suit"; if (!this.envie) this.envie = { a: ESSAIE[this.n] || "joie" };
  }
  *vie() {
    if (this.nuit) { yield* this.dort(); return; } if (this.neuf) yield* this.decouvre(); else { this.geste("salut", .3); yield* this.attend(2.4); } for (;;) {
      if (!this.envie) { this.geste(this.humeur === "SAD" ? "triste" : "repos", .4); this.regard = 1; yield* this.tourne(45, 260); yield* this.attend(this.humeur === "SAD" ? 5 : this.humeur === "SLEEPY" ? 4.5 : 1.6 + 1.6 * random()); }
      const e = this.envie; this.envie = null; this.regard = 0; if (e && e.x !== undefined) { yield* this.va(e.x, e.y, 45); if (!this.presse()) { this.geste("salut", .3); yield* this.attend(2.4); } this.dernier = ""; continue; } const a = e ? e.a : this.choix(); this.dernier = a; if (typeof this[a] === "function") yield* this[a]();
    }
  }

  /* ---------- le doigt ---------- */
  aImage(px, py) { const k = this.ech * this.cz; return [this.cu + (px - this.vue.toile.width / 2) / k, this.cv + (py - this.vue.toile.height / 2) / k]; }
  touche(px, py) {
    const [u, v] = this.aImage(px, py), [a, b] = image(this.x, this.y, this.z + 1.2 * S); if (hypot(u - a, v - b) < 1.35 * S * K) { this.clin = 1.4; if (this.z === 0 && ["repos", "salut", "triste", "marche"].includes(this.g.nom)) this.envie = { a: "joie" }; return "smily"; }
    if (this.balle) { const [c, d] = image(this.balle.x, this.balle.y, this.balle.z); if (hypot(u - c, v - d) < 22) { this.envie = { a: "basket" }; return "basket"; } }
    const q = this.lieux.find(l => dedans(u, v, l.b)); if (q) { this.envie = { a: q.v }; return q.v; } const [x, y] = sol(u, v), p = x > -.2 && x < 10.1 && y > -8.7 && y < .1 ? this.sol.pres(x, y, 1.2) : null; if (p) { this.envie = { x: p[0], y: p[1] }; return "sol"; } return "";
  }
  double() { if (this.mode === "suit") { this.mode = "maison"; this.libre = 0; } else { this.mode = "suit"; this.libre = 0; } }
  pince(f, px, py) { const [u, v] = this.aImage(px, py), z = borne(this.cz * f, 1, 4.5), k = this.ech * z; this.cu = u - (px - this.vue.toile.width / 2) / k; this.cv = v - (py - this.vue.toile.height / 2) / k; this.cz = z; this.mode = "libre"; this.libre = 7; this.cadre(); }
  glisse(dx, dy) { const k = this.ech * this.cz; this.cu -= dx / k; this.cv -= dy / k; this.mode = "libre"; this.libre = 7; this.cadre(); }
  cadre() { const a = W / 2 / this.cz, b = H / 2 / this.cz; this.cu = borne(this.cu, a, W - a); this.cv = borne(this.cv, b, H - b); }

  /* ---------- une image ---------- */
  pas(dt) {
    this.dt = dt; this.t += dt; this.court = 0; this.scene.next(); this.tapis += (this.court - this.tapis) * min(1, 4 * dt); this.remous += ((this.n >= 7 && this.z < -.02 ? 1 : 0) - this.remous) * min(1, 1.6 * dt); if (this.mode === "maison" && this.t > 1.3 && this.debutVu !== true) { this.debutVu = true; this.mode = "suit"; }
    if (this.mode === "libre" && (this.libre -= dt) < 0) this.mode = "suit"; if (this.mode !== "libre") { const suit = this.mode === "suit", ved = this.mode === "vedette" && VEDETTE[this.n], z = suit ? this.zs : ved ? ved[2] : 1, [u, v] = suit ? image(this.x, this.y, .5 * (this.z + this.sous()) + 1.0 * S) : ved || [W / 2, H / 2], q = 1 - exp(-dt * 1.7), a = W / 2 / z, b = H / 2 / z; this.cz *= (z / this.cz) ** q; this.cu += (borne(u, a, W - a) - this.cu) * q; this.cv += (borne(v, b, H - b) - this.cv) * q; this.cadre(); }
    this.pose = this.bouge(dt); { const w = 2 * PI / 1.25; this.sv += (-w * w * this.sa - 1.5 * this.sv) * dt; this.sa += this.sv * dt; if (abs(this.sa) + abs(this.sv) < .002) this.sa = this.sv = 0; } if (this.balle) this.roule(dt);
  }
  /* ---------- le ballon de basket : dans ses mains, en l'air, au sol ---------- */
  /* repère de Smily (il regarde vers -y) → maison */
  versMaison(l) { const c = this.cap * rad, z = this.sous(); return [this.x + S * (cos(c) * l[0] - sin(c) * l[1]), this.y + S * (sin(c) * l[0] + cos(c) * l[1]), z + S * l[2]]; }
  versSmily(x, y, z) { const c = this.cap * rad, a = (x - this.x) / S, b = (y - this.y) / S; return [cos(c) * a + sin(c) * b, -sin(c) * a + cos(c) * b, (z - this.sous()) / S]; }
  paume(cote) { const A = this.rig.A, m = A[this.rig.no["main_" + cote]], a = A[this.rig.no["bras3_" + cote]] || A[this.rig.no["bras2_" + cote]], d = [m[3] - a[3], m[7] - a[7], m[11] - a[11]], n = hypot(...d) || 1; return [m[3] + d[0] / n * .17, m[7] + d[1] / n * .17, m[11] + d[2] / n * .17]; }
  roule(dt) {
    const B = this.balle, r = RB / S; let l = null; B.pas = (B.pas || 0) + dt;
    if (B.tenu) {
      this.rig.pose(this.pose); const cote = sin((this.cap - 45) * rad) >= 0 ? -1 : 1, d = this.paume(this.g.nom === "dribble" ? "g" : "d");
      if (B.tenu === "tir") { const g = this.paume("g"); l = [(d[0] + g[0]) / 2, (d[1] + g[1]) / 2 - .06, (d[2] + g[2]) / 2 + .10]; const c = [0, 0, 1.22 + this.pose[this.rig.i.z[0]]], e = l.map((q, i) => q - c[i]), n = hypot(...e), m = 1.03 + r; if (n < m) l = c.map((q, i) => q + e[i] / n * m); }
      else if (this.g.nom === "dribble") { const k = abs(cos(PI * this.g.t / .60)) ** .8, h = max(d[2] - r - .06, r); l = [d[0], d[1] - .05, r + (h - r) * k]; }
      else { const k = abs(cos(PI * B.pas / .46)) ** .8; l = [1.08 * cote, -.40, r + .72 * k]; } /* il marche avec : le ballon rebondit à côté de lui */
      const [x, y, z] = this.versMaison(l), f = min(1, 14 * dt * (.3 + min(B.pas, 1) * 2.2)); B.vx = (x - B.x) / max(dt, .004); B.vy = (y - B.y) / max(dt, .004); B.x += (x - B.x) * f; B.y += (y - B.y) * f; B.z += (z - B.z) * f; B.col += (1 - B.col) * min(1, 7 * dt); B.tour += 5 * dt; return;
    }
    B.col = max(0, B.col - dt / .55);
    if (B.vol !== undefined) { /* tir : une vraie courbe jusqu'à l'anneau */
      B.vol += dt; B.x += B.vx * dt; B.y += B.vy * dt; B.vz -= 8.6 * dt; B.z += B.vz * dt; B.tour -= 7 * dt;
      if (B.vol >= B.T) { delete B.vol; if (B.rate) { B.vy = -abs(B.vy) * .55 - .5; B.vx = B.vx * .4 - .15; B.vz = 1.3; } else { B.x = ANNEAU[0]; B.y = ANNEAU[1]; B.z = ANNEAU[2]; B.vx = -.30; B.vy = -.62; B.vz = -1.0; B.but = 1; B.filet = .22; } } return;
    }
    if (B.filet > 0) { B.filet -= dt; B.z -= 1.5 * dt; B.tour -= 3 * dt; return; } /* il glisse dans le filet */
    const v = hypot(B.vx, B.vy); if (B.z > RB + .001 || abs(B.vz) > .01) { B.vz -= 8.6 * dt; B.z += B.vz * dt; if (B.z <= RB) { B.z = RB; B.vz = abs(B.vz) > .9 ? -B.vz * .66 : 0; B.vx *= .86; B.vy *= .86; } }
    if (v > .015) { const k = exp(-(B.z > RB + .01 ? .05 : .75) * dt), dedans = this.sol.ok(B.x, B.y); let x = B.x + B.vx * dt, y = B.y + B.vy * dt; if (dedans && !this.sol.ok(x, B.y)) { B.vx *= -.6; x = B.x; } if (dedans && !this.sol.ok(B.x, y)) { B.vy *= -.6; y = B.y; } B.x = x; B.y = y; B.vx *= k; B.vy *= k; B.tour -= v / RB * dt * (B.vx - B.vy > 0 ? 1 : -1); } else B.vx = B.vy = 0;
    const e = hypot(B.x - this.x, B.y - this.y); if (!this.vise && this.z < .05 && e < .52 && B.z < .8) { const n = max(e, .05); B.vx += (B.x - this.x) / n * 5 * dt * (1.4 - e); B.vy += (B.y - this.y) / n * 5 * dt * (1.4 - e); } /* il le pousse du pied en passant */
  }
  lache() { const B = this.balle; B.tenu = ""; B.vx = borne(B.vx, -.6, .6); B.vy = borne(B.vy, -.6, .6); B.vz = 0; }
  tire(rate) { const B = this.balle, T = .98, but = rate ? [ANNEAU[0] + hasard([-.22, .2]), -.17 - RB, ANNEAU[2] + .27] : [...ANNEAU]; B.tenu = ""; B.vol = 0; B.T = T; B.rate = rate; B.vx = (but[0] - B.x) / T; B.vy = (but[1] - B.y) / T; B.vz = (but[2] - B.z) / T + .5 * 8.6 * T; }
  /* ballon à l'écran : u, v, rayon, hauteur ; profondeur par rapport à Smily, tour, ombre */
  balleVue() {
    const B = this.balle; if (!B) return null; const a = (45 - this.cap) * rad, e = ELS * rad, l = this.versSmily(B.x, B.y, B.z), D = [sin(a) * cos(e), -cos(a) * cos(e), sin(e)], X = [cos(a), sin(a), 0], Y = [D[1] * X[2] - D[2] * X[1], D[2] * X[0] - D[0] * X[2], D[0] * X[1] - D[1] * X[0]], p = (m) => l[0] * m[0] + l[1] * m[1] + l[2] * m[2];
    const [u, v] = image(B.x, B.y, B.z), [u0, v0] = image(this.x, this.y, this.sous()), k = doux(B.col), o = image(B.x, B.y, 0); return [[u + (u0 + K * S * p(X) - u) * k, v + (v0 - K * S * p(Y) - v) * k, RB * K, B.z], [p(D), B.tour, o[0], o[1]]];
  }
  dessine() {
    const vue = this.vue, t = vue.toile, k = this.ech * this.cz, pxu = k * K * S, s = this.sous(), [u, v] = image(this.x, this.y, s), dx = (u - this.cu) * k, dy = -(v - this.cv) * k, a = (45 - this.cap) * rad, e = ELS * rad, X = [cos(a), sin(a), 0], D = [sin(a) * cos(e), -cos(a) * cos(e), sin(e)], Y = [D[1] * X[2] - D[2] * X[1], D[2] * X[0] - D[0] * X[2], D[0] * X[1] - D[1] * X[0]];
    vue.cam = { a: 45 - this.cap, e: ELS, z: 1, c: [0, 1, 2].map(i => -(dx * X[i] + dy * Y[i]) / pxu), champ: (t.width >= t.height ? t.height : t.width) / pxu, ortho: true, d: 15 }; this.pose[this.rig.i.az[0]] = (this.z - s) / S * cos(EL * rad) / cos(e); vue.force = s < 0 ? .5 : 1; vue.jour.cle = [cos(a) * .7446 - sin(a) * .1704, sin(a) * .7446 + cos(a) * .1704, .6455]; vue.jour.cadre = [this.cu - t.width / 2 / k, this.cv + t.height / 2 / k, k, 0]; vue.rendu(this.pose);
  }
  compose() {
    const gl = this.gl, u = this.prog.u, k = this.ech * this.cz, s = this.sous(); gl.useProgram(this.prog.p); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.vue.ti); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.vue.tp); gl.uniform1i(u.u_i, 3); gl.uniform1i(u.u_p, 4); gl.uniform1i(u.u_m, 5); gl.uniform1i(u.u_h, 6);
    gl.uniform4f(u.u_v, this.cu, this.cv, k, this.tapis); gl.uniform4f(u.u_o, s < 0 ? 1 : 0, s, S, image(this.x, this.y, s)[1]); gl.uniform4f(u.u_e, this.t % 1000, this.defile % 1000, this.n < 7 ? 0 : 1, 0); { const b = this.balleVue(); gl.uniform4fv(u.u_b, b ? b[0] : [0, 0, 0, 0]); gl.uniform4fv(u.u_c, b ? b[1] : [0, 0, 0, 0]); gl.uniform2f(u.u_s, this.sa * KU, this.sa * KV); const y = VEDETTE[this.n] || [0, 0]; gl.uniform4f(u.u_y, y[0], y[1], this.vague, this.vague > 0 ? min(1, this.vague / 120) * max(0, 1 - this.vague / 1300) : 0); gl.uniform1i(u.u_m2, this.vague >= 0 ? 7 : 5); } gl.uniform4f(u.u_n, this.x, this.y, this.remous, this.nuit || 0);
    gl.bindVertexArray(this.vue.carre.vao); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  }
  tourneSeul() {
    let avant = 0, lent = 16, n = 0; const calmes = new Set(["repos", "triste", "dodo", "boire", "etirement"]), f = q => {
      if (this.arret) return; this.id = requestAnimationFrame(f); if (this.pause) { avant = q; return; }
      const calme = calmes.has(this.g.nom) && this.mel >= 1 && this.mode === "suit" && this.z >= 0, passe = q - avant; if (passe < (calme ? 33 : 16) - 4) return; avant = q; this.pas(min(.05, passe / 1000)); this.dessine();
      if (!calme && passe < 250) { lent += (passe - lent) * .05; if (++n > 80 && lent > 25 && (this.qualite || 1) > .5) { this.qualite = max(.5, (this.qualite || 1) * .8); lent = 16; n = 0; this.taille(this.w0, this.h0); } }
      if (this.pret) { const p = this.pret; this.pret = null; p(); }
    }; this.id = requestAnimationFrame(f);
  }
  /* scène quittée : le moteur reste prêt pour la suivante ; fini() rend aussi la carte graphique */
  arrete() { this.arret = true; cancelAnimationFrame(this.id); for (const t of this.tx || []) this.gl.deleteTexture(t); this.tx = null; }
  fini() { this.arrete(); rend(this.vue); }
}
const rend = vue => { const x = vue.gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); };

/* ---------- Smily tout seul (repos entre deux séries, records, boutique) : lumière du studio, fond uni donné par la page, socle lumineux ; il tourne sous le doigt ----------
   regle({ gestes: ["danse", "boire"…] joués l'un après l'autre, fond: "#rrggbb" ou "", lueur: "#rrggbb" du socle ou "", tenue }) */
const TOURS = { danse: 3, halteres: 3, squat: 3, etirement: 2, salut: 2, joie: 2, course: 10, marche: 5, cuisine: 2, triste: 2 }, CHAMP = 4.05, MIL = 1.52, VUE = 9;
/* cadrages : "" = en entier sur son socle ; "buste" = en grand en haut du profil, éteint vers le bas (image fixe au même cadrage : carte.js, POSES=buste).
   a, e : angle et hauteur de vue ; z : hauteur du centre ; bas : début et fin du fondu en % ; t : instant où le premier geste démarre (la pose de l'image fixe) ; calme : repos plus longs */
const PLANS = { "": { a: 0, e: VUE, z: MIL, champ: CHAMP }, buste: { a: -10, e: 6, z: 1.75, champ: 3.3, bas: [66, 95], t: .9, calme: 3 } };
class Seul {
  constructor(vue) {
    this.vue = vue; this.toile = vue.toile; this.gl = vue.gl; this.rig = vue.rig; vue.decor = null; vue.jour = null; vue.force = .8; vue.rayon = 1.95; /* ombre jamais coupée par le bord */
    Object.assign(this, { piece: "seul", mode: "suit", dt: 0, t: 0, z: 0, cap: 45, tenue: new Set(), g: { nom: "repos", t: 0, v: 1 }, de: null, mel: 1, fondu: .3, regard: 0, clin: 0, vent: 0, bal: 0, liste: ["repos"], rang: 0, extra: "", angle: 0, elan: 0, libre: 0, fond: "", lueur: "", cadre: "" }); this.p = new Float32Array(this.rig.D.repos);
  }
  taille(w, h) { this.w0 = w; this.h0 = h; const q = this.qualite || 1; this.vue.taille(max(2, round(w * q)), max(2, round(h * q))); this.peint(); }
  regle(o) {
    const neuf = !this.w0 || (o.cadre !== undefined && o.cadre !== this.cadre); if (o.cadre !== undefined) this.cadre = o.cadre;
    if (o.tenue) this.tenue = new Set(o.tenue); if (o.fond !== undefined) this.fond = o.fond; if (o.lueur !== undefined) this.lueur = o.lueur; this.peint();
    if (o.gestes && o.gestes.length && (neuf || o.gestes.join() !== this.liste.join())) {
      this.liste = o.gestes; this.rang = 0; this.extra = ""; const t = this.plan.t;
      if (neuf && t) { this.g = { nom: o.gestes[0], t, v: 1 }; this.mel = 1; this.angle = this.elan = this.libre = 0; } /* déjà dans la pose de l'image qu'il remplace */
      else if (this.g.nom !== o.gestes[0]) this.geste(o.gestes[0], .35); else this.g.t = 0;
    }
  }
  get plan() { return PLANS[this.cadre] || PLANS[""]; }
  /* fond et socle : dessinés par le navigateur sous la toile (transparente) ; fondu du bas : un masque sur la toile */
  peint() {
    const m = this.plan.bas; this.toile.style.maskImage = this.toile.style.webkitMaskImage = m ? `linear-gradient(#000 ${m[0]}%, transparent ${m[1]}%)` : "";
    const w = this.w0, h = this.h0; if (!w) return; const u = min(w, h) / CHAMP, L = appli.transparent ? "" : this.fond, y = 50 + MIL * cos(VUE * rad) * u / h * 100, a = 1.42 * u / w * 100, b = 1.42 * sin((VUE + 3) * rad) * u / h * 100;
    this.toile.style.background = (this.lueur ? `radial-gradient(${a.toFixed(2)}% ${b.toFixed(2)}% at 50% ${y.toFixed(2)}%, ${this.lueur}40 0%, ${this.lueur}24 72%, ${this.lueur}b0 84%, ${this.lueur}30 92%, ${this.lueur}00 100%)` : "") + (this.lueur && L ? ", " : "") + L;
  }
  suivant() { this.extra = ""; this.rang = (this.rang + 1) % this.liste.length; this.geste(this.liste[this.rang], .35); }
  touche() { this.clin = 1.2; this.extra = "joie"; this.geste("joie", .15); return "smily"; }
  double() { this.elan = 640; this.libre = 3; }
  pince() { }
  glisse(dx) { const d = -dx / this.vue.toile.width * 230; this.angle += d; this.elan = .6 * this.elan + .4 * d / max(this.dt, 1 / 60); this.libre = 6; this.tire = .06; }
  pas(dt) {
    this.dt = dt; this.t += dt; const T = this.rig.D.gestes[this.g.nom].T;
    if (this.extra ? this.g.t >= 2 * T : this.liste.length > 1 && this.g.t >= T * (this.g.nom === "repos" && this.plan.calme || TOURS[this.g.nom] || 1)) this.suivant();
    /* lancé par le doigt, il ralentit ; laissé tranquille, il se remet de face */
    if ((this.tire = (this.tire || 0) - dt) < 0) { this.angle += this.elan * dt; this.elan *= exp(-2.6 * dt); } if ((this.libre -= dt) < 0 && abs(this.elan) < 20) { const f = round(this.angle / 360) * 360; this.angle += (f - this.angle) * min(1, 3 * dt); }
    this.cap = 45 - this.angle; this.pose = this.bouge(dt);
  }
  dessine() { const vue = this.vue, q = this.plan; vue.cam = { a: this.angle + q.a, e: q.e, z: 1, c: [0, 0, q.z], champ: q.champ, ortho: false, d: 15 }; vue.rendu(this.pose); }
}
for (const n of ["geste", "bouge", "habille", "tourneSeul", "arrete", "fini"]) Seul.prototype[n] = Maison.prototype[n];

/* fichiers d'un dossier : le moteur (Smily) et chaque maison */
function lit(base, version = "") {
  const q = async (n, f) => { const r = await fetch(base + n + (version ? "?v=" + version : "")); if (!r.ok) throw new Error(n + " " + r.status); return f(r); }, img = n => q(n, async r => createImageBitmap(await r.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }));
  return {
    async moteur(toile) { const [D, bin, traits] = await Promise.all([q("smily3d.json", r => r.json()), q("smily3d.bin", r => r.arrayBuffer()), img("traits.webp")]); D.buf = bin; return () => new Vue(toile, D, traits); },
    async piece(p, neuf) { const n = ANCIENS[p] || p, k = niveauDe(n), [image, hauteurs, sol, avant] = await Promise.all([img(n + ".webp"), img(n + "_haut.webp"), q(n + "_sol.json", r => r.json()), neuf && k > 1 ? img("n" + borne(neuf === true ? k - 1 : +neuf, 1, k - 1) + ".webp") : null]); return { image, hauteurs, sol, avant, piece: n }; },
  };
}
async function charge(toile, base, piece, version, neuf) { const L = lit(base, version), [m, p] = await Promise.all([L.moteur(toile), piece === "seul" ? null : L.piece(piece, neuf)]), vue = m(); return p ? new Maison(vue, p) : new Seul(vue); }
/* point d'entrée de l'appli Android et du site : les mêmes ordres pour les deux.
   ouvre(toile, dossier, {piece: "n1" … "n20" | "seul", nouveau: niveau d'avant quand un meuble vient d'arriver, 0 sinon, …}, dit) ; dit("pret") à la première image, dit("rate") si la 3D n'est pas possible.
   Passer d'une scène à l'autre garde le moteur : seules les images de la maison sont relues. */
const appli = {
  m: null, n: 0, k: 0, o: {}, vu: true, w: 0, h: 0, vue: null, attend: null, transparent: false,
  prete(toile, L) {
    const k = this.k; if (!this.attend) { if (toile.dataset.vu) { const t = toile.cloneNode(false); toile.replaceWith(t); toile = t; } toile.dataset.vu = "1"; /* une toile fermée ne redonne pas de 3D : on en met une neuve */
      const a = this.attend = L.moteur(toile).then(f => { if (k !== this.k) throw new Error("fermé"); const vue = this.vue = f(); toile.addEventListener("webglcontextlost", () => { if (this.vue === vue) { this.ferme(); this.dit("rate"); } }); return vue; }); a.catch(() => { if (this.attend === a) this.attend = null; }); }
    return this.attend;
  },
  async ouvre(toile, base, o, dit, version) {
    const n = ++this.n, nom = o.piece || "n7", L = lit(base, version); if (this.m) this.m.arrete(); this.m = null; this.dit = dit; this.o = { ...o };
    try { const [vue, p] = await Promise.all([this.prete(toile, L), nom === "seul" ? null : L.piece(nom, o.nouveau)]); if (n !== this.n) return; const m = this.m = p ? new Maison(vue, p) : new Seul(vue); vue.toile.style.maskImage = vue.toile.style.webkitMaskImage = ""; m.regle(this.o); if (this.w) m.taille(this.w, this.h); m.pause = !this.vu; m.pret = () => dit("pret"); m.tourneSeul(); } catch (e) { if (n === this.n) { console.warn("Smily 3D", e); this.ferme(); dit("rate"); } }
  },
  regle(o) { Object.assign(this.o, o); if (this.m) this.m.regle(o); },
  taille(w, h) { this.w = w; this.h = h; if (this.m) this.m.taille(w, h); },
  visible(v) { this.vu = v; if (this.m) this.m.pause = !v; },
  /* le doigt : positions en fraction de la toile */
  touche(x, y) { return this.m ? this.m.touche(x * this.m.vue.toile.width, y * this.m.vue.toile.height) : ""; },
  double() { if (this.m) this.m.double(); },
  pince(f, x, y) { if (this.m) this.m.pince(f, x * this.m.vue.toile.width, y * this.m.vue.toile.height); },
  glisse(x, y) { if (this.m) this.m.glisse(x * this.m.vue.toile.width, y * this.m.vue.toile.height); },
  ferme() { this.n++; this.k++; this.attend = null; if (this.m) this.m.arrete(); this.m = null; const v = this.vue; this.vue = null; if (v) rend(v); },
};
window.SmilyMaison = { Maison, Seul, charge, image, sol, dedans, appli };
})();
