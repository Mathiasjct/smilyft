'use strict';
/*
 * Smilyft sans réseau (3.39). Ce petit programme vit dans le navigateur, à côté du site : il garde les fichiers de l'appli
 * sur l'appareil et les donne à la page à la place du réseau. Les données (séances, repas…) ne passent pas par lui : elles
 * sont déjà sur l'appareil (IndexedDB, voir smilyft-bridge.js).
 *
 * - `APP` : tout ce qu'il faut pour ouvrir Smilyft, avec l'empreinte de chaque fichier. web/offline.py l'écrit à chaque
 *   publication : ce fichier change, le navigateur le voit et prépare la nouvelle version pendant que l'ancienne marche.
 * - Un fichier est rangé sous son empreinte et son nom : une nouvelle version ne télécharge que ce qui a changé, et une
 *   installation coupée en route reprend où elle en était.
 * - Le reste (animations, maison de Smily, émojis rares) est gardé dès qu'il a été vu, ou demandé d'avance par la page
 *   pour les exercices de la personne.
 * - Rien d'autre ne passe par ici : ni Supabase, ni Google, ni Open Food Facts, ni les cartes.
 *
 * Pour tout arrêter : voir CLAUDE.md › « Site sans réseau ».
 */
const VERSION = "3.40.2.46";
const APP = {"9a036e6cf2e7e9793202.wasm":["G0QK+IaRO2VpOzhvQ5Vk7pL9pmkoMgYt0s2qc7zTShU=",26684893],"assets/gv/exercises.json":["afy0GjB8/GMJHHiZMYSICDi+2Yvi6K2lV+O8p0AWdl8=",1004424],"assets/index.json":["We4jeuM9HgzzO/JG646oaYVr9IFcXIE7REivS7lbpZ0=",89257],"assets/smily3d/moteur.js":["4Pi35uX4XDTIjnMQehfoqEFaKrt2HM+kRJeu62z7opQ=",52084],"assets/smily3d/salle.js":["Z4h/lunb/4/soXnetgeiaEInQVQ1sURmpmAXBKA3d4g=",52794],"assets/smily3d/smily3d.bin":["wsYTSUnROVOAD835o/hMeyougPNtUAIBRcfUr6z5Vek=",3326192],"assets/smily3d/smily3d.json":["v+66ozk3DTBjM0L2TC1LNRwdMfJoYBRsK//kFwYTB0U=",85729],"assets/smily3d/tenues.js":["zw8LHGh8+xUW1QptjYT4uMBwkvnL6v+mVYNydF6RPos=",21100],"assets/smily3d/traits.webp":["cN3AGqEQI1soVEqLF9ckp8nVMhFGsMn/Wo+O7RFHIQU=",509322],"composeResources/fr.mathias.elan.resources/drawable/ic_stat_elan.xml":["ryYUZgGqr+2Lg1oX83ujsRI9UCepfhoWSlk2dTAKS3g=",4941],"composeResources/fr.mathias.elan.resources/drawable/smily_content.webp":["7dDyCcoBesVtPrh8ahlNmvJlbtZn+8LNv9Gyn8w8Fyk=",18264],"composeResources/fr.mathias.elan.resources/drawable/smily_decu.webp":["6K5t2p16ii4MPfz/FUNXdriSyx0jy65C+2eXX7U64W4=",14510],"composeResources/fr.mathias.elan.resources/drawable/smily_diete.webp":["Gq/lR4ChK3hXsp4L1L2TQrX9Z2Cl1VryxNaUci+CCKY=",20890],"composeResources/fr.mathias.elan.resources/drawable/smily_equilibre.webp":["rKunHx/1qrq8I/PjE9vc1UAkNv6U3rm/BORT2EyvRx4=",22226],"composeResources/fr.mathias.elan.resources/drawable/smily_fatigue.webp":["fEznTGc0tzmwGMn/D5sDb2sB6tvIvJuV15Gaa9u/c0M=",19948],"composeResources/fr.mathias.elan.resources/drawable/smily_fier.webp":["ivlBsu/SRWz/Po3dun4BczijidCaTtvnw/9GyPckib0=",18730],"composeResources/fr.mathias.elan.resources/drawable/smily_heros.webp":["KVpTcEk83IEt4m6IcXl/gZVjV90z//Aog6iIxLim3Og=",43998],"composeResources/fr.mathias.elan.resources/drawable/smily_heureux.webp":["AVyWu4nEfFdVl9GULxvFzONKWHOJunhrJl7fqS9YJug=",17888],"composeResources/fr.mathias.elan.resources/drawable/smily_hydratation.webp":["lUQw9nKggBXREFD7TrQiTCMYBDF2FfseM5A/YGHuGIs=",22334],"composeResources/fr.mathias.elan.resources/drawable/smily_motive.webp":["oepvWw4xcnfukh7RpgiE3AzaMrH2Ydp9UjDfUhpsFt8=",18372],"composeResources/fr.mathias.elan.resources/drawable/smily_objectifs.webp":["tctFuSu07o/o6IcLLRN2056kp22OU8Re+/lhy509HRQ=",43234],"composeResources/fr.mathias.elan.resources/drawable/smily_repos.webp":["Dayf2qMGVYFwLB9cyJ3IuIe9Qt8BWXV+xrtZu9gjTXA=",19054],"composeResources/fr.mathias.elan.resources/drawable/smily_salut.webp":["GpOVX2JiTnoufndAqeeVl2t5+fYKREMMnIMo3oITtX0=",34566],"composeResources/fr.mathias.elan.resources/drawable/smily_sport.webp":["u5sKmHpXb4MV4AzHYKHzJZXc/vSWYagYFnlJwwOlayY=",23096],"composeResources/fr.mathias.elan.resources/drawable/smily_tete.webp":["LGRDIUu4PG98wP4n9k1xSYOxNd+fLSPW44/sZn5hZqk=",13438],"composeResources/fr.mathias.elan.resources/drawable/tenue_belt.webp":["g+5PWHdHeGFYLmnYDgOjd7eCas5fvNVfzOYJXbJM8gs=",11558],"composeResources/fr.mathias.elan.resources/drawable/tenue_cap.webp":["MBQQsteAA8hQil42c1PRY7n+BTH9Nwbah4LvmTFEYX0=",7424],"composeResources/fr.mathias.elan.resources/drawable/tenue_cape.webp":["J4tJi30PnVxwBdyrgHFzZGBNoCwjWBCk+ZQy224g/6E=",9368],"composeResources/fr.mathias.elan.resources/drawable/tenue_crown.webp":["YsvG4ebvp2oIsMmrrFenJpLNshF+xR5dape1N7/yYyw=",7750],"composeResources/fr.mathias.elan.resources/drawable/tenue_gloves.webp":["kBZ5DeNlvFzGV3oqCwcjrLztwirKrkgJNxOQvSmNvw8=",5392],"composeResources/fr.mathias.elan.resources/drawable/tenue_headband.webp":["+GELrF83fKZ41isBxH0JHljzCy+xmBl4m8rkTxnFS5o=",6672],"composeResources/fr.mathias.elan.resources/drawable/tenue_headphones.webp":["cZ5Dy8IagIu9Xm78Z9mw9vQyxXVWN9JIvOl7nfrQsss=",8576],"composeResources/fr.mathias.elan.resources/drawable/tenue_sunglasses.webp":["eNrGz2RLT36KPq0H6CpaTgpMFp9LGQudqsaCEHK2BgU=",8120],"composeResources/fr.mathias.elan.resources/drawable/tenue_wristbands.webp":["kay5PZndw03yFXj7RffPFFQ+R5M437+9E9/KF/HcIk0=",5470],"composeResources/fr.mathias.elan.resources/font/barlow_condensed_bold.ttf":["fd4wf6iH/GX/WDDPrad6fezF2ujTyBbJ05uj8a8cTtc=",87120],"composeResources/fr.mathias.elan.resources/font/barlow_condensed_semibold.ttf":["DYWvgT/D7YfbDGJlUVaJsu71y696qxeSJSjfyVos1z8=",86636],"composeResources/fr.mathias.elan.resources/font/figtree_bold.ttf":["iKrQv8z0e8Yxq9E1GgyBW+mO31jCyHBvct6ySlMWOdY=",36164],"composeResources/fr.mathias.elan.resources/font/figtree_extrabold.ttf":["QITGDDwk+fo/qSubVXwH0Q0qk+r1HgSOFyhxkELLO/M=",36236],"composeResources/fr.mathias.elan.resources/font/figtree_light.ttf":["1F8q5aDy1YsA09RgVv25KIIBufKSihv5YDQro0fIxmA=",54292],"composeResources/fr.mathias.elan.resources/font/figtree_medium.ttf":["+KkMAbxMMaqEvly/8+gHhL/A2jflqqI+ueBRCLm6Ds4=",35996],"composeResources/fr.mathias.elan.resources/font/figtree_regular.ttf":["gfP8nY1OMH5a4N1DoD0i65DVC2zHIkFVLEYKWbZzGzE=",35976],"composeResources/fr.mathias.elan.resources/font/figtree_semibold.ttf":["tdP+cU+Cg7ByV5yTGMbL6eAoylHWujPu0EEqgo7DMdo=",36216],"dd568dbcd078c0adf7cf.wasm":["WGXn2c3z8ek4hdNzUrVIb6EGZaRw2cEwSu35uWSdXaw=",8293336],"fonts/emojis.ttf":["PFBy8aHaNpPkGF04Svyadj5jixnXVwTcPb/08DabIo8=",1084972],"fonts/symboles.ttf":["K71mlrI7Qf+WFlbfOIBsrkFi+/jtKLPPUnJ21ir60y0=",94844],"google.html":["63rB8JRt+ny736KTDsmXCmEEkmczCQkiO35HTcUDV5s=",2225],"icon-180.png":["k5YFzXdDxLoHeqMnVRlZSGOU1tm0AEUxDxhBKLkeBqI=",20298],"icon-192.png":["XHj3RyrM2/vfsBpe1msvYKcVQlh5aiNCrOEcAmJzKGw=",22194],"icon-512.png":["Zlu01JkNAI9ej3H7RQi0U27KfWNm5cTDnSOMzJ+dXC0=",85135],"index.html":["kiasVtlWyIMY5JPyk5sWRH1hf4vwt+xZyq6kgERawts=",9952],"manifest.webmanifest":["OBcd1VYI7p/rsWsSs3TOV/V9idStvUYtVWH8x/+3Va4=",444],"offline.json":["fm2EcvQlyB9TLqrgiha3FvZcPEtkS0dBQEuYLNylp60=",184660],"smilyft-bridge.js":["rCF+4JWxnKOBxFASlMkc/GhE1C7QdtdAoLp/LCtbrRA=",56757],"smilyft.js":["Qhlp8/X/47foqy0FS6o7Bq4OjbAnexcoel1tk2A7qmk=",554633],"vendor/forge.min.js":["3Gf9EyQnrZbJZmyESzlWVBPEDdsfLQY8U1Evv204ff0=",281650],"vendor/sql-wasm.js":["Q6H0pOQ6OGmuKQxV5n/+FmZSvcWrpVYeDgTu17+WUe4=",48863],"vendor/sql-wasm.wasm":["CDRgs+nUKOu7uqA5GLpV2jPYEOD7NHDUtdhne0YrLCs=",652953],"vendor/zxing.min.js":["18yPad1wvc86wAya5XK/KsufQTK6N5xy34QuTbkYZS0=",336008]}; // chemin -> [sha256 en base64, taille]
const OTHERS = 'offline.json'; // les autres fichiers : dossier -> { nom : début de l'empreinte }
const STORE = 'smilyft';
const HERE = new URL('./', self.location.href);

const place = (path, mark) => new URL('~' + mark + '/' + path, HERE).href;
const mark = (sha) => sha.slice(0, 10).replace(/\+/g, '-').replace(/\//g, '_');
const placeOf = (path) => place(path, mark(APP[path][0]));
/** Même adresse que celle demandée par la page : ce qu'elle vient de télécharger est repris au lieu d'être redemandé. */
const address = (path) => new URL(path + (/^smilyft[^/]*\.js$|^assets\/smily3d\//.test(path) ? '?v=' + VERSION : ''), HERE);

/** Fait [work] pour chaque élément, [many] à la fois ; s'arrête à la première erreur. */
async function each(list, many, work) {
  const left = list.slice();
  let failed = null;
  await Promise.all(Array.from({ length: many }, async () => {
    while (left.length && !failed) try { await work(left.shift()); } catch (e) { failed = failed || e; }
  }));
  if (failed) throw failed;
}

async function tell(message) {
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage(message);
}

/** Ce qui est déjà gardé. */
const kept = async (store) => new Set((await store.keys()).map((r) => r.url));

// ---------- l'appli elle-même ----------

/** Va chercher un fichier de l'appli et le range, seulement si c'est exactement celui de cette version. */
async function bring(store, path) {
  let why;
  // « reload » : juste après une publication, le navigateur ou le serveur peut encore donner l'ancien.
  for (const cache of ['default', 'reload']) {
    try {
      const r = await fetch(address(path), { cache, integrity: 'sha256-' + APP[path][0] });
      if (r.ok && !r.redirected) { await store.put(placeOf(path), r); return; }
      why = new Error(path + ' : ' + r.status);
    } catch (e) { why = e; }
  }
  throw why;
}

async function install() {
  const store = await caches.open(STORE), have = await kept(store), all = Object.keys(APP);
  const size = (list) => list.reduce((n, p) => n + APP[p][1], 0);
  const todo = all.filter((p) => !have.has(placeOf(p))), total = size(all);
  let done = total - size(todo);
  tell({ smily: 'install', done, total });
  await each(todo, 4, async (p) => {
    await bring(store, p);
    done += APP[p][1];
    tell({ smily: 'install', done, total });
  });
}

/** Efface ce qui n'est plus de cette version. */
async function tidy() {
  const store = await caches.open(STORE), others = await otherMarks();
  if (!others.size) return;
  const keep = new Set(Object.keys(APP).map(placeOf));
  for (const [p, m] of others) keep.add(place(p, m));
  for (const r of await store.keys()) if (!keep.has(r.url)) await store.delete(r);
}

self.addEventListener('install', (e) => e.waitUntil(install()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim().then(tidy)));

async function appFile(e, path) {
  const store = await caches.open(STORE), hit = await store.match(placeOf(path));
  if (hit) return hit;
  e.waitUntil(bring(store, path).catch(() => {}));
  return fetch(e.request);
}

// ---------- les autres fichiers ----------

let marks = null;
/** Chemin -> début de l'empreinte. */
function otherMarks() {
  if (!marks) marks = (async () => {
    const out = new Map(), hit = await (await caches.open(STORE)).match(placeOf(OTHERS));
    const list = await (hit || await fetch(address(OTHERS))).json();
    for (const [dir, files] of Object.entries(list)) for (const [name, m] of Object.entries(files)) out.set(dir + '/' + name, m);
    return out;
  })().catch(() => { marks = null; return new Map(); });
  return marks;
}

async function markOf(body) {
  const sha = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return mark(btoa(String.fromCharCode(...sha)));
}

/** Range [body] s'il a la bonne empreinte ; faux sinon (ancienne version encore donnée par le navigateur). */
async function keepIf(store, path, m, body, type) {
  if (await markOf(body) !== m) return false;
  await store.put(place(path, m), new Response(body, { headers: { 'content-type': type || 'application/octet-stream' } }));
  return true;
}

async function otherFile(e, path) {
  const m = (await otherMarks()).get(path);
  if (!m) return fetch(e.request);
  const store = await caches.open(STORE), hit = await store.match(place(path, m));
  if (hit) return hit;
  const r = await fetch(e.request);
  if (r.status === 200) {
    const copy = r.clone();
    e.waitUntil(copy.arrayBuffer().then((b) => keepIf(store, path, m, b, copy.headers.get('content-type'))).catch(() => {}));
  }
  return r;
}

/** Garde d'avance [paths], demandés par la page. */
async function keep(paths) {
  const store = await caches.open(STORE), others = await otherMarks(), have = await kept(store);
  await each(paths.filter((p) => others.has(p) && !have.has(place(p, others.get(p)))), 4, async (p) => {
    for (const cache of ['default', 'reload']) {
      const r = await fetch(address(p), { cache });
      if (r.status === 200 && await keepIf(store, p, others.get(p), await r.arrayBuffer(), r.headers.get('content-type'))) return;
    }
    throw new Error(p);
  });
}

/** Parmi [paths] (ou tout ce qui commence par [under]) : combien existent, et lesquels ne sont pas encore gardés. */
async function missing(paths, under) {
  const others = await otherMarks(), have = await kept(await caches.open(STORE));
  const want = under ? [...others.keys()].filter((p) => p.startsWith(under)) : paths.filter((p) => others.has(p));
  return { total: want.length, missing: want.filter((p) => !have.has(place(p, others.get(p)))) };
}

// ---------- ce que la page demande ----------

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== HERE.origin || !u.pathname.startsWith(HERE.pathname) || r.headers.has('range')) return;
  const path = decodeURIComponent(u.pathname.slice(HERE.pathname.length)) || 'index.html';
  if (Object.hasOwn(APP, path)) e.respondWith(appFile(e, path).catch(() => fetch(r)));
  else if (/^(assets|fonts)\//.test(path)) e.respondWith(otherFile(e, path));
});

self.addEventListener('message', (e) => {
  const m = e.data || {}, port = e.ports[0];
  const answer = (work) => e.waitUntil(work.then((r) => port.postMessage(r || {}), (x) => port.postMessage({ error: String(x && x.message || x) })));
  if (m.ask === 'take') self.skipWaiting(); // la page a démarré : la version qui attendait peut prendre la place
  else if (m.ask === 'version') answer(Promise.resolve({ version: VERSION }));
  else if (m.ask === 'missing') answer(missing(m.paths || [], m.under));
  else if (m.ask === 'keep') answer(keep(m.paths || []));
});
