// Smilyft web : tout ce que l'appli Kotlin (WebAssembly) demande au navigateur passe par globalThis.smily.
// - base SQLite (sql.js) gardée dans IndexedDB,
// - « fichiers » de l'appli (photos, sauvegardes…) gardés dans IndexedDB, lus sans attendre depuis la mémoire,
// - fichiers livrés avec l'appli (assets/ : animations Gym visual…), préférences, réseau, partage, photos, code-barres,
// - un seul onglet à la fois, et l'ouverture sans réseau (avec sw.js).
(function () {
  'use strict';
  // Écrits sur <html> à la publication (.github/workflows/web.yml). Google « non » : l'adresse de google.html n'est pas encore
  // déclarée chez Google, les boutons sont cachés.
  const PAGE = document.documentElement.dataset;
  globalThis.SMILYFT_VERSION = (PAGE.version || '_').startsWith('_') ? 'web' : PAGE.version;
  globalThis.SMILYFT_GOOGLE = PAGE.google !== 'non';
  const IDB_NAME = 'smilyft';
  const files = new Map(); // chemin -> Uint8Array
  let idb = null;
  let db = null;
  let saveTimer = null;

  // ---------- octets <-> base64 (les octets passent en texte entre Kotlin et JavaScript) ----------
  function toB64(u8) {
    let s = '';
    const step = 0x8000;
    for (let i = 0; i < u8.length; i += step) s += String.fromCharCode.apply(null, u8.subarray(i, i + step));
    return btoa(s);
  }
  function fromB64(b64) {
    const s = atob(b64);
    const u8 = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
    return u8;
  }

  // ---------- émojis rares ----------
  // Le navigateur ne prête pas ses émojis à l'appli : la police du départ a les plus courants. Les autres sont dans deux
  // fichiers demandés seulement quand un texte reçu ou écrit en a besoin (voir web/fonts_subset.py).
  const emojis = {
    PICTURE: /\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|[\u{E0020}-\u{E007F}]/gu,
    TEXT: new Set([0x25AA, 0x25AB, 0x25B6, 0x25C0, 0x25FB, 0x25FC, 0x25FD, 0x25FE, 0x2714, 0x2716, 0x27A1]), // dans « symboles.ttf »
    known: null, call: null, level: 0,
    early: new Set(), // vus avant que la police du départ soit lue
    /** Caractères que la police du départ sait dessiner (sa table « cmap »). */
    start(buffer) {
      const v = new DataView(buffer), out = new Set();
      for (let i = 0; i < v.getUint16(4); i++) {
        const at = 12 + i * 16;
        if (v.getUint32(at) !== 0x636d6170) continue;
        const cmap = v.getUint32(at + 8);
        for (let k = 0; k < v.getUint16(cmap + 2); k++) {
          const sub = cmap + v.getUint32(cmap + 8 + k * 8);
          if (v.getUint16(sub) !== 12) continue;
          for (let g = 0; g < v.getUint32(sub + 12); g++) for (let p = sub + 16 + g * 12, c = v.getUint32(p); c <= v.getUint32(p + 4); c++) out.add(c);
        }
      }
      this.known = out;
      // Déjà servie sur cet appareil (elle est dans le cache du navigateur) : des textes gardés ici en ont besoin.
      let kept = 0;
      try { kept = Number(localStorage.getItem('smilyft-emojis')) || 0; } catch (e) {}
      this.want(Math.max(kept, ...[...this.early].map((c) => this.need(c))));
    },
    /** 0 = déjà là ; 1 = « emojis-suite » ; 2 = « emojis-tous » (couleurs de peau, drapeaux). */
    need(c) {
      if (this.known.has(c) || c < 0x2300 || this.TEXT.has(c)) return 0;
      return (c >= 0x1F3FB && c <= 0x1F3FF) || (c >= 0x1F1E6 && c <= 0x1F1FF) || c >= 0xE0020 ? 2 : 1;
    },
    look(text) {
      if (this.level >= 2) return;
      let most = 0;
      for (const m of text.matchAll(this.PICTURE)) {
        const c = m[0].codePointAt(0);
        if (!this.known) this.early.add(c); else most = Math.max(most, this.need(c));
      }
      this.want(most);
    },
    want(level) {
      if (level <= this.level) return;
      this.level = level;
      try { localStorage.setItem('smilyft-emojis', String(level)); } catch (e) {}
      if (this.call) this.call(level);
    },
    ask(cb) { this.call = cb; if (this.level) cb(this.level); },
    /** Pas arrivée (réseau coupé) : redemandée au prochain texte. */
    missed() { this.level = 0; },
  };

  // ---------- PBKDF2-SHA256 (600 000 tours : écrit serré pour rester rapide) ----------
  const K = new Int32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  const IV = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const W = new Int32Array(64);
  /** Un bloc : w[0..15] déjà rempli, état [from] -> [to]. */
  function shaBlock(from, to) {
    let a = from[0], b = from[1], c = from[2], d = from[3], e = from[4], f = from[5], g = from[6], h = from[7];
    for (let i = 0; i < 64; i++) {
      if (i > 15) {
        const x = W[i - 15], y = W[i - 2];
        W[i] = (W[i - 16] + W[i - 7] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3)) + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10))) | 0;
      }
      const t1 = (h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      const t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    to[0] = from[0] + a; to[1] = from[1] + b; to[2] = from[2] + c; to[3] = from[3] + d;
    to[4] = from[4] + e; to[5] = from[5] + f; to[6] = from[6] + g; to[7] = from[7] + h;
  }
  /** Fin d'un message dont [state] a déjà avalé un bloc de 64 octets. */
  function shaFinish(state, bytes, out) {
    const n = (bytes.length + 9 + 63) >> 6;
    const buf = new Uint8Array(n * 64);
    buf.set(bytes); buf[bytes.length] = 0x80;
    const v = new DataView(buf.buffer);
    v.setUint32(buf.length - 4, (bytes.length + 64) * 8);
    let s = state;
    for (let k = 0; k < n; k++) { for (let i = 0; i < 16; i++) W[i] = v.getInt32(k * 64 + i * 4); shaBlock(s, out); s = out; }
  }
  function pbkdf2Sha256(pw, salt, rounds, len) {
    if (pw.length > 64) pw = noble.sha256(pw);
    const pads = [0x36, 0x5c].map((x) => {
      const b = new Uint8Array(64).fill(x); pw.forEach((c, i) => { b[i] ^= c; });
      const v = new DataView(b.buffer), s = new Int32Array(8);
      for (let i = 0; i < 16; i++) W[i] = v.getInt32(i * 4);
      shaBlock(IV, s); return s;
    });
    const out = new Uint8Array(Math.ceil(len / 32) * 32), ov = new DataView(out.buffer);
    const u = new Int32Array(8), t = new Int32Array(8);
    // Bloc de 32 octets + fin de message (longueur 96 octets).
    const load = () => { for (let i = 0; i < 8; i++) W[i] = u[i]; W[8] = 0x80000000 | 0; for (let i = 9; i < 15; i++) W[i] = 0; W[15] = 768; };
    for (let block = 1; block * 32 <= out.length; block++) {
      const first = new Uint8Array(salt.length + 4); first.set(salt); new DataView(first.buffer).setUint32(salt.length, block);
      shaFinish(pads[0], first, u); load(); shaBlock(pads[1], u); t.set(u);
      for (let r = 1; r < rounds; r++) {
        load(); shaBlock(pads[0], u); load(); shaBlock(pads[1], u);
        for (let i = 0; i < 8; i++) t[i] ^= u[i];
      }
      for (let i = 0; i < 8; i++) ov.setInt32((block - 1) * 32 + i * 4, t[i]);
    }
    return out.slice(0, len);
  }

  // ---------- IndexedDB ----------
  function openIdb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('db');
        req.result.createObjectStore('files');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function idbPut(store, key, value) {
    if (!idb || aside) return;
    const tx = idb.transaction(store, 'readwrite');
    if (value === undefined) tx.objectStore(store).delete(key); else tx.objectStore(store).put(value, key);
    // Sans attendre la réponse du navigateur : une page qu'on ferme à cet instant ne la recevrait jamais, et tout serait annulé.
    if (tx.commit) tx.commit();
    return tx;
  }
  function idbAll(store) {
    return new Promise((resolve) => {
      const out = new Map();
      const req = idb.transaction(store).objectStore(store).openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (c) { out.set(c.key, c.value); c.continue(); } else resolve(out);
      };
      req.onerror = () => resolve(out);
    });
  }

  // ---------- un seul onglet à la fois (3.39) ----------
  // Chaque onglet a toute la base en mémoire et la réenregistre en entier : deux onglets ouverts en même temps effaceraient
  // chacun ce que l'autre vient de noter. Le dernier ouvert prend la place ; l'autre enregistre, puis dit où est Smilyft.
  const TAB = 'smilyft-base', ASIDE = 'smilyft-a-part';
  let aside = false;  // un autre onglet a pris la place : plus rien n'est écrit d'ici
  let leaveTab = null; // rend la place (null = on ne l'a pas encore)
  function stepAside() { aside = true; window.name = ASIDE; location.reload(); }
  function takeTab() {
    if (!navigator.locks || !window.BroadcastChannel) return Promise.resolve();
    const line = new BroadcastChannel(TAB);
    return new Promise((mine) => {
      const hold = () => { mine(); return new Promise((ok) => { leaveTab = ok; }); };
      const patience = new AbortController();
      // Onglet endormi par le téléphone : il ne répondra pas. Il a tout enregistré quand on l'a quitté (voir flush).
      const timer = setTimeout(() => patience.abort(), 2500);
      navigator.locks.request(TAB, { signal: patience.signal }, () => { clearTimeout(timer); return hold(); })
        .catch((e) => { if (leaveTab) throw e; return navigator.locks.request(TAB, { steal: true }, hold); })
        .catch(() => { if (leaveTab && !aside) stepAside(); else mine(); }); // place prise de force pendant qu'on dormait
      const leave = () => saveWait().then(() => { if (saveTimer) return leave(); aside = true; leaveTab(); stepAside(); });
      line.onmessage = () => { if (leaveTab && !aside) leave(); };
      line.postMessage('place');
    });
  }
  /** Onglet mis de côté : attend qu'on touche « Continuer ici », ou que l'autre soit fermé. */
  function waitForTab() {
    const box = document.getElementById('smily-loading'), before = box.innerHTML;
    box.innerHTML = '<img src="icon-192.png" alt=""><div>' + smilyT('Smilyft est ouvert dans un autre onglet.', 'Smilyft is open in another tab.') + '</div><button type="button">' + smilyT('Continuer ici', 'Continue here') + '</button>';
    return new Promise((go) => {
      let timer = 0;
      const here = () => { clearInterval(timer); window.name = ''; box.innerHTML = before; go(); };
      const look = () => { if (!document.hidden) navigator.locks.request(TAB, { ifAvailable: true }, (free) => { if (free) here(); }); };
      box.querySelector('button').onclick = here;
      timer = setInterval(look, 2000);
      setTimeout(look, 500);
    });
  }

  /**
   * iPhone : Safari efface tout ce qu'un site a gardé quand on ne l'ouvre pas pendant 7 jours, sauf s'il est posé sur l'écran
   * d'accueil (webkit.org/tracking-prevention). Il y a son propre stockage et repart de zéro : autant l'installer avant de
   * commencer. Dit une seule fois ; [begun] = il y a déjà des données ici, l'appli le dit alors elle-même sans rien bloquer.
   */
  function installFirst(begun) {
    try { if (!site.iphone || localStorage.getItem('smilyft-iphone')) return; localStorage.setItem('smilyft-iphone', 'vu'); } catch (e) { return; }
    if (begun) return site.warn();
    const box = document.getElementById('smily-loading'), before = box.innerHTML, ua = navigator.userAgent;
    const icon = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
    const share = icon('M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2'), plus = icon('M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4M12 8v8M8 12h8');
    // Page ouverte dans Instagram, Snapchat… : de là, rien ne s'installe.
    const inside = !/ Safari\/[\d.]+$/.test(ua.trim());
    box.className = 'dark';
    box.innerHTML = '<div class="install"><b>' + smilyT('SUR', 'ON') + ' ' + (/iPhone|iPod/.test(ua) ? 'IPHONE' : 'IPAD') + '</b>' + (inside
      ? '<h1>' + smilyT('Ouvre Smilyft dans Safari', 'Open Smilyft in Safari') + '</h1><p>' + smilyT('Le navigateur de cette appli ne garde pas tes données.', 'This app\'s browser doesn\'t keep your data.') + '</p>'
        + '<div>' + share + '<span>' + smilyT('Touche ⋯ ou Partager', 'Tap ⋯ or Share') + '</span></div><div>' + icon('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M15.5 8.5l-2 5-5 2 2-5z') + '<span>' + smilyT('Ouvrir dans Safari', 'Open in Safari') + '</span></div>'
      : '<h1>' + smilyT('Installe Smilyft', 'Install Smilyft') + '</h1><p>' + smilyT('Safari efface un site pas ouvert pendant 7 jours. Installé, tu gardes tout.', 'Safari erases a site you haven\'t opened for 7 days. Installed, you keep everything.') + '</p>'
        + '<div>' + share + '<span>' + smilyT('Touche Partager', 'Tap Share') + '<small>' + smilyT('derrière ⋯ sur certains iPhone', 'behind ⋯ on some iPhones') + '</small></span></div><div>' + plus + '<span>' + smilyT('Sur l\'écran d\'accueil', 'Add to Home Screen') + '</span></div>'
        + '<div><img src="icon-192.png" alt=""><span>' + smilyT('Ouvre Smilyft de là', 'Open Smilyft from there') + '</span></div>')
      + '<button type="button">' + (inside ? smilyT('Continuer ici', 'Continue here') : smilyT('Continuer dans Safari', 'Continue in Safari')) + '</button></div>';
    return new Promise((go) => { box.querySelector('button').onclick = () => { box.className = ''; box.innerHTML = before; go(); }; });
  }

  async function start() {
    if (window.name === ASIDE) await waitForTab();
    await takeTab();
    try {
      idb = await openIdb();
      for (const [k, v] of await idbAll('files')) files.set(k, v);
    } catch (e) {
      console.warn('Smilyft : stockage du navigateur indisponible', e);
    }
    // Demande au navigateur de ne pas effacer les données (Safari les garde si le site est sur l'écran d'accueil).
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    const SQL = await initSqlJs({ locateFile: (f) => 'vendor/' + f });
    let saved = null;
    if (idb) saved = (await idbAll('db')).get('elan.db') || null;
    db = saved ? new SQL.Database(saved) : new SQL.Database();
    await installFirst(!!saved);
  }

  function saveNow() {
    saveTimer = null;
    if (!db || aside) return;
    const tx = idbPut('db', 'elan.db', db.export());
    db.run('PRAGMA foreign_keys = ON'); // export() rouvre la base : ce réglage est perdu
    if (tx) tx.onabort = () => site.say('plein', String(tx.error && tx.error.name || ''));
    return tx;
  }
  // Enregistre maintenant et attend que ce soit vraiment écrit (synchro : à faire avant d'envoyer quelque chose).
  // Sans stockage (navigation privée), rien ne survit à la page : il n'y a rien à attendre.
  // Répond '' si c'est fait, sinon le message d'erreur (jamais de promesse refusée : Kotlin l'attendrait sans fin).
  function saveWait() {
    if (saveTimer) clearTimeout(saveTimer);
    return new Promise((resolve) => {
      let tx;
      try { tx = saveNow(); } catch (e) { return resolve(String(e && e.message || e)); }
      if (!tx) return resolve('');
      tx.oncomplete = () => resolve('');
      tx.onerror = tx.onabort = () => resolve(String(tx.error && tx.error.message || 'écriture refusée'));
    });
  }
  // Page fermée ou mise en arrière-plan : ne pas perdre la dernière modification.
  function flush() { if (saveTimer) { clearTimeout(saveTimer); saveNow(); } }
  addEventListener('pagehide', flush);
  /** Dernier moment où la page a commencé à se fermer (voir http). */
  let leaving = -1e9;
  for (const e of ['beforeunload', 'pagehide']) addEventListener(e, () => { leaving = performance.now(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  // ---------- compte Google (3.34) ----------
  // La page de Google s'ouvre dans une fenêtre à part (un onglet sur téléphone), puis renvoie sur google.html, qui laisse
  // sa réponse dans le stockage du site. Fenêtre impossible (site installé sur un téléphone, navigateur qui la bloque) :
  // Google prend la place de Smilyft, et la réponse est lue au redémarrage. Ce qu'on faisait est rangé à côté, parce qu'un
  // téléphone peut aussi fermer l'onglet de Smilyft pendant qu'on est chez Google.
  const google = (() => {
    const KEPT = 'smilyft-google', ANSWER = 'smilyft-google-reponse', TOO_OLD = 600000;
    const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const put = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };
    let end = null; // demande en cours : arrête de l'attendre

    /** 'non' = adresse de google.html pas déclarée chez Google, 'appli' = navigateur d'une autre appli, que Google refuse. */
    function state() {
      if (!globalThis.SMILYFT_GOOGLE) return 'non';
      return /FBAN|FBAV|FB_IAB|Instagram|Snapchat|BytedanceWebview|musical_ly|TikTok|; wv\)/.test(navigator.userAgent) ? 'appli' : 'oui';
    }
    const page = () => new URL('google.html', location.origin + location.pathname).href;

    /** À appeler dans le toucher lui-même, sinon la fenêtre est bloquée. [cb] reçoit la réponse, '' si la fenêtre est fermée. */
    function go(url, kept, cb) {
      if (end) end();
      let win = null;
      const touch = matchMedia('(pointer: coarse)').matches;
      const installed = navigator.standalone === true || (touch && matchMedia('(display-mode: standalone)').matches);
      if (!installed) {
        const w = 500, h = 680, left = Math.round(screenX + (outerWidth - w) / 2), top = Math.round(screenY + (outerHeight - h) / 2);
        try { win = window.open(url, 'smilyft-google', innerWidth >= 700 ? `popup,width=${w},height=${h},left=${left},top=${top}` : ''); } catch (e) {}
      }
      put(ANSWER, null);
      put(KEPT, JSON.stringify({ kept, at: Date.now(), here: !win }));
      if (!win) {
        // « Retour » depuis la page Google : le navigateur peut rendre Smilyft tel qu'il était.
        const shown = (e) => { if (e.persisted) end(); };
        end = () => { end = null; removeEventListener('pageshow', shown); cb(''); };
        addEventListener('pageshow', shown);
        saveWait().then(() => { location.href = url; });
        return;
      }
      let alone = 0;
      const look = () => {
        const answer = get(ANSWER);
        if (answer !== null) {
          put(ANSWER, null); put(KEPT, null);
          try { win.close(); window.focus(); } catch (e) {}
          return end(answer);
        }
        // Fenêtre fermée sans réponse. Google peut couper le lien entre les deux fenêtres, qui semble alors fermée trop
        // tôt : on attend que Smilyft soit de nouveau devant depuis un moment. Une réponse tardive passe par `late`.
        if (!win.closed || document.hidden || !(touch || document.hasFocus())) alone = 0;
        else if (!alone) alone = Date.now();
        else if (Date.now() - alone > 1500) end();
      };
      const timer = setInterval(look, 400);
      end = (answer = '') => { end = null; clearInterval(timer); removeEventListener('storage', look); cb(answer); };
      addEventListener('storage', look);
    }

    /** Réponse que plus personne n'attend ici : Smilyft a redémarré, ou l'attente était finie. [cb] reçoit { kept, answer }. */
    function late(cb) {
      const read = () => {
        const answer = get(ANSWER);
        if (end) return;
        let k = null;
        try { k = JSON.parse(get(KEPT)); } catch (e) {}
        const old = !k || Date.now() - k.at > TOO_OLD;
        if (old || answer !== null) put(KEPT, null);
        if (answer === null) return;
        put(ANSWER, null);
        if (!old) cb(JSON.stringify({ kept: k.kept, answer }));
      };
      read();
      // Un autre onglet de Smilyft l'attend peut-être : il passe d'abord.
      addEventListener('storage', (e) => { if (e.key === ANSWER && e.newValue) setTimeout(read, 1000); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(read, 1000); });
    }
    return { state, page, go, late };
  })();

  // ---------- fichier choisi par la personne ----------
  function pickFile(accept, capture, cb) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept || '*/*';
    if (capture) input.setAttribute('capture', capture);
    input.style.display = 'none';
    let done = false;
    input.onchange = () => {
      done = true;
      const f = input.files && input.files[0];
      input.remove();
      if (!f) { cb(null); return; }
      f.arrayBuffer().then((b) => cb(JSON.stringify({ name: f.name, type: f.type, b64: toB64(new Uint8Array(b)) })), () => cb(null));
    };
    // Fenêtre fermée sans choix : le navigateur renvoie « cancel » (sinon rien).
    input.addEventListener('cancel', () => { if (!done) { done = true; input.remove(); cb(null); } });
    document.body.appendChild(input);
    input.click();
  }

  // ---------- lecteur de code-barres (caméra dans la page) ----------
  function scanBarcode(qr, withGallery, cb) {
    const overlay = document.createElement('div');
    overlay.className = 'smily-scan';
    overlay.innerHTML =
      '<video playsinline muted autoplay></video>' +
      '<div class="smily-scan-frame' + (qr ? ' qr' : '') + '"></div>' +
      '<div class="smily-scan-bar">' +
      '<button class="smily-scan-btn" data-a="close" aria-label="' + smilyT('Fermer', 'Close') + '">✕</button>' +
      '<span>' + (qr ? smilyT('Vise le QR code', 'Aim at the QR code') : smilyT('Vise le code-barres', 'Aim at the barcode')) + '</span>' +
      (withGallery ? '<button class="smily-scan-btn" data-a="gallery" aria-label="' + smilyT('Galerie', 'Gallery') + '">🖼</button>' : '<span></span>') +
      '</div><div class="smily-scan-foot">' +
      (qr ? '' : '<form class="smily-scan-type"><input inputmode="numeric" autocomplete="off" maxlength="20" placeholder="' + smilyT('Ou écris le numéro du code', 'Or type the code number') + '" aria-label="' + smilyT('Numéro du code-barres', 'Barcode number') + '"><button>OK</button></form>') +
      '</div>';
    document.body.appendChild(overlay);
    const video = overlay.querySelector('video');
    let stream = null;
    let finished = false;
    let timer = null;
    const finish = (value) => {
      if (finished) return;
      finished = true;
      if (timer) clearInterval(timer);
      if (zxing) try { zxing.reset(); } catch (e) {}
      if (stream) stream.getTracks().forEach((t) => t.stop());
      overlay.remove();
      closeScan = null;
      cb(value);
    };
    closeScan = () => finish(null); // touche Échap, bouton retour du navigateur
    const typing = overlay.querySelector('form');
    if (typing) typing.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const code = typing.querySelector('input').value.replace(/\D/g, '');
      if (code.length >= 6) finish(code); else alertBanner(overlay, smilyT('Écris tous les chiffres sous les barres (8 ou 13)', 'Type all the digits under the bars (8 or 13)'));
    });
    overlay.addEventListener('click', (ev) => {
      const a = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-a');
      if (a === 'close') finish(null);
      if (a === 'gallery') {
        pickFile('image/*', null, (json) => {
          if (!json) return;
          decodeImage(JSON.parse(json).b64, qr).then((code) => { if (code) finish(code); else alertBanner(overlay, smilyT('Aucun code trouvé sur la photo', 'No code found in the photo')); });
        });
      }
    });
    const formats = qr ? ['qr_code', 'data_matrix'] : ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'];
    const native = ('BarcodeDetector' in window) ? new window.BarcodeDetector({ formats }) : null;
    const zxing = (!native && window.ZXing) ? zxingReader(qr) : null;
    const camera = navigator.mediaDevices
      ? navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false })
      : Promise.reject(new DOMException('', 'NotFoundError'));
    camera
      .then((s) => {
        stream = s;
        // Fermé pendant que le navigateur demandait l'autorisation : la caméra ne reste pas allumée.
        if (finished) { s.getTracks().forEach((t) => t.stop()); return; }
        video.srcObject = s;
        if (native) {
          timer = setInterval(() => {
            if (video.readyState < 2) return;
            native.detect(video).then((codes) => { if (codes && codes.length) finish(codes[0].rawValue); }, () => {});
          }, 250);
        } else if (zxing) {
          zxing.decodeFromStream(s, video, (result) => { if (result) finish(result.getText()); });
        } else {
          alertBanner(overlay, smilyT('Lecteur de code-barres indisponible dans ce navigateur', 'Barcode reader not available in this browser'));
        }
      })
      .catch((e) => {
        if (finished) return;
        const none = e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError');
        overlay.querySelector('.smily-scan-frame').remove();
        alertBanner(overlay, none
          ? smilyT('Pas de caméra sur cet appareil.', 'No camera on this device.') + (qr ? '' : smilyT(' Écris le numéro sous le code-barres', ' Type the number under the barcode') + (withGallery ? smilyT(', ou choisis une photo.', ', or choose a photo.') : '.'))
          : smilyT('Caméra refusée : autorise-la dans les réglages du navigateur.', 'Camera blocked: allow it in the browser settings.'));
        const input = overlay.querySelector('input');
        if (input) input.focus();
      });
  }
  /** Ferme le lecteur ouvert (null = pas ouvert). */
  let closeScan = null;
  function alertBanner(overlay, text) {
    let b = overlay.querySelector('.smily-scan-msg');
    if (!b) { b = document.createElement('div'); b.className = 'smily-scan-msg'; overlay.querySelector('.smily-scan-foot').prepend(b); }
    b.textContent = text;
  }
  /** Lecteur ZXing (Safari, Firefox) : seulement les codes attendus, et en cherchant aussi de travers. */
  function zxingReader(qr) {
    const F = ZXing.BarcodeFormat, H = ZXing.DecodeHintType;
    const hints = new Map();
    hints.set(H.POSSIBLE_FORMATS, qr ? [F.QR_CODE, F.DATA_MATRIX] : [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39]);
    hints.set(H.TRY_HARDER, true);
    return new ZXing.BrowserMultiFormatReader(hints, 200);
  }
  /** Photo lue à plusieurs tailles, droite puis tournée d'un quart de tour, entière puis le milieu. */
  function zxingBitmap(bmp, qr) {
    const reader = zxingReader(qr);
    for (const crop of [1, 0.6]) for (const max of [1000, 1800, 600]) for (const turn of [false, true]) {
      const sw = bmp.width * crop, sh = bmp.height * crop;
      const k = Math.min(1, max / Math.max(sw, sh));
      const w = Math.round(sw * k), h = Math.round(sh * k);
      const canvas = document.createElement('canvas');
      canvas.width = turn ? h : w; canvas.height = turn ? w : h;
      const g = canvas.getContext('2d', { willReadFrequently: true });
      if (turn) { g.translate(h, 0); g.rotate(Math.PI / 2); }
      g.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, 0, 0, w, h);
      try {
        const source = new ZXing.HTMLCanvasElementLuminanceSource(canvas);
        return reader.decodeBitmap(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(source))).getText();
      } catch (e) {}
    }
    return null;
  }
  async function decodeImage(b64, qr) {
    const blob = new Blob([fromB64(b64)]);
    const bmp = await createImageBitmap(blob);
    if ('BarcodeDetector' in window) {
      try {
        const formats = qr ? ['qr_code', 'data_matrix'] : ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'];
        const codes = await new window.BarcodeDetector({ formats }).detect(bmp);
        if (codes && codes.length) return codes[0].rawValue;
      } catch (e) {}
    }
    if (window.ZXing) {
      return zxingBitmap(bmp, qr);
    }
    return null;
  }

  globalThis.smily = {
    ready: null,

    // --- base ---
    run(sql, argsJson) {
      try {
        const args = JSON.parse(argsJson);
        const stmt = db.prepare(sql);
        try {
          stmt.bind(args);
          const cols = stmt.getColumnNames();
          const rows = [];
          while (stmt.step()) rows.push(stmt.get());
          const out = { c: cols, r: rows, n: db.getRowsModified() };
          if (/^\s*INSERT/i.test(sql)) out.id = db.exec('SELECT last_insert_rowid()')[0].values[0][0];
          return JSON.stringify(out);
        } finally { stmt.free(); }
      } catch (e) {
        return JSON.stringify({ e: String(e && e.message || e) });
      }
    },
    save() {
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(saveNow, 400);
    },
    saveWait,

    // --- fichiers de l'appli ---
    fsRead(path) { const f = files.get(path); return f ? toB64(f) : null; },
    fsWrite(path, b64) { const u8 = fromB64(b64); files.set(path, u8); idbPut('files', path, u8); return true; },
    fsDelete(path) {
      let any = false;
      for (const k of Array.from(files.keys())) {
        if (k === path || k.startsWith(path + '/')) { files.delete(k); idbPut('files', k, undefined); any = true; }
      }
      return any;
    },
    fsExists(path) {
      if (files.has(path)) return true;
      for (const k of files.keys()) if (k.startsWith(path + '/')) return true;
      return false;
    },
    fsList(dir) {
      const pre = dir.endsWith('/') ? dir : dir + '/';
      const out = new Set();
      for (const k of files.keys()) if (k.startsWith(pre)) out.add(k.substring(pre.length).split('/')[0]);
      return JSON.stringify(Array.from(out));
    },

    // --- fichiers livrés avec l'appli ---
    asset(path) { const f = assets.get(path); return f ? toB64(f) : null; },
    assetHere(path) { return assets.held.has(path); },
    assetBring(paths) { return Promise.all(JSON.parse(paths).map((p) => assets.bring(p))).then((l) => l.every(Boolean)); },
    assetList(dir) { return JSON.stringify(assets.index[dir.replace(/\/$/, '')] || []); },

    // --- sans réseau, nouvelle version, installation ---
    site(cb) { site.listen(cb); },
    siteAsk(message) { return site.ask(JSON.parse(message)).then((r) => JSON.stringify(r)); },
    siteInstall() { site.install(); },
    siteReload() { flush(); location.reload(); },

    // --- préférences ---
    prefsGet(name) { try { return localStorage.getItem('prefs:' + name); } catch (e) { return null; } },
    prefsSet(name, json) { if (!aside) try { localStorage.setItem('prefs:' + name, json); } catch (e) {} },

    // --- réseau ---
    http(method, url, headersJson, bodyB64, timeoutMs) {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const init = { method, headers: JSON.parse(headersJson), signal: ctrl.signal };
      if (bodyB64 !== null && bodyB64 !== undefined) init.body = fromB64(bodyB64);
      return fetch(url, init)
        .then((r) => r.arrayBuffer().then((b) => {
          if (/json|text/.test(r.headers.get('content-type') || '') && b.byteLength < 3e6) emojis.look(new TextDecoder().decode(b));
          return JSON.stringify({ code: r.status, b64: toB64(new Uint8Array(b)) });
        }))
        .catch((e) => {
          const answer = JSON.stringify({ code: -1, error: ctrl.signal.aborted ? 'timeout' : String(e && e.message || e) });
          // Page qu'on recharge ou qu'on ferme : le navigateur coupe tout, ce n'est pas une panne de réseau. La page
          // va disparaître avant la réponse, rien ne doit noter « raté » (un premier branchement reprend au retour).
          return performance.now() - leaving < 5000 ? new Promise((ok) => setTimeout(() => ok(answer), 5000)) : answer;
        })
        .finally(() => clearTimeout(t));
    },

    // --- chiffrement des sauvegardes (vendor/noble.min.js : calcul immédiat, sans attendre) ---
    random(n) { const u8 = new Uint8Array(n); crypto.getRandomValues(u8); return toB64(u8); },
    pbkdf2(password, saltB64, iterations, keyBytes) {
      return toB64(pbkdf2Sha256(new TextEncoder().encode(password), fromB64(saltB64), iterations, keyBytes));
    },
    /** AES bloc par bloc (ECB, sans remplissage) : le mode GCM est calculé côté Kotlin (domain/Gcm.kt). */
    aesEcb(keyB64, blocksB64) {
      return toB64(noble.aesEcb(fromB64(keyB64), fromB64(blocksB64)));
    },

    // --- partage ---
    shareText(text, title) {
      if (navigator.share) { navigator.share({ title, text }).catch(() => {}); return true; }
      try { navigator.clipboard.writeText(text); } catch (e) {}
      return true;
    },
    shareFile(name, b64, mime, title) {
      const file = new File([fromB64(b64)], name, { type: mime });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title }).catch(() => {});
        return true;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      return true;
    },

    // --- photos, fichiers, code-barres ---
    pickFile(accept, capture, cb) { pickFile(accept, capture || null, cb); },
    scanBarcode(qr, withGallery, cb) { scanBarcode(qr, withGallery, cb); },
    decodeBarcode(b64, cb) { decodeImage(b64, false).then((c) => c || decodeImage(b64, true)).then((c) => cb(c || null), () => cb(null)); },
    /** QR code : une ligne de 0 / 1 par rangée de carrés (null si impossible). */
    qr(text) {
      try {
        const m = ZXing.QRCodeEncoder.encode(text, ZXing.QRCodeDecoderErrorCorrectionLevel.M).getMatrix();
        const out = [];
        for (let y = 0; y < m.getHeight(); y++) { let l = ''; for (let x = 0; x < m.getWidth(); x++) l += m.get(x, y) ? '1' : '0'; out.push(l); }
        return out.join('\n');
      } catch (e) { console.warn(e); return null; }
    },
    hasBarcodeReader() { return ('BarcodeDetector' in window) || !!window.ZXing; },

    // --- divers ---
    vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} },
    beep(long) {
      try {
        const ctx = this._audio || (this._audio = new (window.AudioContext || window.webkitAudioContext)());
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = long ? 660 : 880;
        g.gain.value = 0.15;
        o.connect(g); g.connect(ctx.destination);
        o.start(); o.stop(ctx.currentTime + (long ? 0.6 : 0.15));
      } catch (e) {}
    },
    say(text, interrupt, lang) {
      try {
        if (!('speechSynthesis' in window)) return;
        if (interrupt) speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang;
        speechSynthesis.speak(u);
      } catch (e) {}
    },
    sayStop() { try { speechSynthesis.cancel(); } catch (e) {} },
    wakeLock(on) {
      try {
        if (on && navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { this._lock = l; }, () => {});
        if (!on && this._lock) { this._lock.release(); this._lock = null; }
      } catch (e) {}
    },
    // --- position (course) ---
    watchLocation(cb) {
      this.stopLocation();
      if (!navigator.geolocation) return;
      this._watch = navigator.geolocation.watchPosition((p) => {
        const c = p.coords, no = (v) => (v === null || v === undefined || Number.isNaN(v)) ? -9999 : v;
        this._last = [c.latitude, c.longitude];
        cb(c.latitude, c.longitude, no(c.altitude), no(c.speed), no(c.accuracy));
      }, (e) => console.warn('position', e.message), { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    },
    seaAltitude: () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent),
    stopLocation() { if (this._watch !== undefined) { navigator.geolocation.clearWatch(this._watch); this._watch = undefined; } },
    lastLocation() { return this._last ? this._last.join(',') : null; },
    font(path) {
      return fetch(path).then((r) => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.arrayBuffer(); }).then((b) => {
        if (path.endsWith('/emojis.ttf')) emojis.start(b);
        return toB64(new Uint8Array(b));
      });
    },
    moreEmojis(cb) { emojis.ask(cb); },
    emojisMissed() { emojis.missed(); },
    openUrl(url) { window.open(url, '_blank', 'noopener'); },
    backInit(depth, page, back, leaveField) { backInit(depth, page, back, leaveField); },
    userAgent() { return navigator.userAgent; },
    google,
    noticeState, noticeAsk, noticeShow, noticeClear, badge,
    noticeTap(cb) { onNotice = cb; },
    // --- Smily en 3D ---
    smilyOpen(scene, cb) { smilyStage.open(JSON.parse(scene), cb); },
    smilyRule(scene) { smilyStage.with((a) => a.regle(JSON.parse(scene))); },
    smilyPlace(x, y, w, h) { smilyStage.place(x, y, w, h); },
    smilyShow(on) { smilyStage.show(on); },
    smilyBack(css) { smilyStage.behind(css); },
    smilyTap(x, y) { smilyStage.with((a) => a.touche(x, y)); },
    smilyDouble() { smilyStage.with((a) => a.double()); },
    smilyPinch(f, x, y) { smilyStage.with((a) => a.pince(f, x, y)); },
    smilyDrag(x, y) { smilyStage.with((a) => a.glisse(x, y)); },
  };

  // ---------- Smily en 3D : une toile WebGL SOUS celle de l'appli, vue par un trou que Compose y découpe (SmilyStage.web.kt) ----------
  const smilyStage = {
    box: null, scripts: null, at: null, back: '', w: 0, h: 0, on: false, cb: null, bye: 0,
    /** Les trois scripts du moteur, chargés au premier besoin (les mêmes fichiers que l'appli Android). */
    load() {
      const v = globalThis.SMILYFT_VERSION || '';
      const one = (name) => new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = 'assets/smily3d/' + name + '?v=' + v; s.onload = ok; s.onerror = () => no(new Error(name));
        document.head.appendChild(s);
      });
      return this.scripts || (this.scripts = one('moteur.js').then(() => one('tenues.js')).then(() => one('salle.js')).catch((e) => { this.scripts = null; throw e; }));
    },
    with(f) { try { if (globalThis.SmilyMaison) f(SmilyMaison.appli); } catch (e) { console.warn('Smily 3D', e); } },
    open(scene, cb) {
      if (!this.box) {
        this.box = document.createElement('div');
        this.box.id = 'smily3d';
        this.box.appendChild(document.createElement('canvas'));
        const app = document.getElementById('app');
        app.insertBefore(this.box, app.firstChild);
        this.show(this.on);
        this.behind(this.back);
        if (this.at) this.place(...this.at); // la page est souvent mise en place avant que la scène soit demandée
      }
      this.cb = cb;
      this.load().then(() => {
        const a = SmilyMaison.appli;
        a.visible(this.on);
        if (this.w) a.taille(this.w, this.h);
        a.ouvre(this.box.querySelector('canvas'), 'assets/smily3d/', scene, cb, globalThis.SMILYFT_VERSION || '');
      }, () => cb('rate'));
    },
    /** Place en pixels CSS dans la page ; la toile garde au plus 1 440 points de large. */
    place(x, y, w, h) {
      this.at = [x, y, w, h];
      if (!this.box) return;
      const s = this.box.style;
      s.transform = 'translate(' + x + 'px,' + y + 'px)'; s.width = w + 'px'; s.height = h + 'px';
      const d = Math.min(window.devicePixelRatio || 1, 1440 / Math.max(1, w)), W = Math.round(w * d), H = Math.round(h * d);
      if (W > 1 && H > 1 && (W !== this.w || H !== this.h)) { this.w = W; this.h = H; this.with((a) => a.taille(W, H)); }
    },
    /** Ce que la page montre à cet endroit (couleur unie, halo) : vu autour de Smily tout seul, la toile est transparente. */
    behind(css) { this.back = css; if (this.box) this.box.style.background = css; },
    /** Page quittée : la scène reste prête 5 minutes (une séance de muscu enchaîne les repos), puis la carte graphique est rendue. */
    show(on) {
      this.on = on;
      if (this.box) this.box.style.visibility = on ? 'visible' : 'hidden';
      this.with((a) => a.visible(on));
      clearTimeout(this.bye);
      if (!on && this.cb) this.bye = setTimeout(() => {
        const cb = this.cb;
        this.cb = null; this.with((a) => a.ferme()); cb('ferme');
      }, 300000);
    },
  };

  // Safari ne joue un son qu'après un toucher : le son est réveillé au premier.
  addEventListener('pointerdown', () => {
    const s = globalThis.smily;
    try { s._audio = s._audio || new (window.AudioContext || window.webkitAudioContext)(); s._audio.resume(); } catch (e) {}
  }, { capture: true });

  // --- notifications de la Communauté ---
  // Seulement sur un ordinateur : un téléphone endort l'onglet dès qu'on le quitte.
  const notices = new Map(); // nom → notification encore affichée
  let onNotice = null;       // toucher une notification : l'appli ouvre sa page
  function noticeState() {
    if (!('Notification' in window) || !matchMedia('(any-pointer: fine)').matches) return 'none';
    return Notification.permission;
  }
  function noticeAsk(cb) {
    try { Notification.requestPermission().then(() => cb(), () => cb()); } catch (e) { cb(); }
  }
  /** Vrai si l'ordinateur la montre : Smilyft est derrière une autre fenêtre ou un autre onglet, et c'est autorisé. */
  function noticeShow(tag, title, body, icon, link) {
    if (noticeState() !== 'granted' || (!document.hidden && document.hasFocus())) return false;
    try {
      const n = new Notification(title, { body, tag, icon, badge: 'icon-192.png', renotify: true });
      n.onclick = () => { window.focus(); n.close(); if (onNotice) onNotice(link); };
      n.onclose = () => { if (notices.get(tag) === n) notices.delete(tag); };
      notices.set(tag, n);
      return true;
    } catch (e) { return false; }
  }
  function noticeClear(prefix) {
    [...notices].forEach(([tag, n]) => { if (tag.startsWith(prefix)) { notices.delete(tag); n.close(); } });
  }
  addEventListener('pagehide', () => noticeClear(''));
  /** Nombre de nouveautés : titre de l'onglet, icône du site installé sur l'ordinateur. */
  function badge(n) {
    document.title = n > 0 ? `(${n > 99 ? '99+' : n}) Smilyft` : 'Smilyft';
    try {
      const done = n > 0 ? navigator.setAppBadge && navigator.setAppBadge(n) : navigator.clearAppBadge && navigator.clearAppBadge();
      if (done) done.catch(() => {});
    } catch (e) { /* pas sur ce navigateur */ }
  }

  // --- bouton retour du navigateur, touche Échap ---
  // Le bouton retour (ou le geste du téléphone) fermait le site. On ajoute à l'historique autant d'entrées qu'il y a de
  // pages ouvertes, plus deux d'avance pour les fenêtres ; chaque retour ferme la fenêtre ou la page du dessus. Les
  // entrées sont ajoutées après un toucher seulement : le navigateur saute celles qu'un site ajoute tout seul.
  function backInit(depth, page, back, leaveField) {
    const SPARE = 2;
    const old = history.state && history.state.smily !== undefined ? history.state : null;
    let at = old ? old.smily : 0; // notre place : 0 = l'entrée par laquelle on est arrivé
    const below = old ? old.below : history.length > 1; // une autre page avant Smilyft dans cet onglet
    if (!old) history.replaceState({ smily: 0, below }, '');
    let quiet = false, sending = false, wait = 0, typedIn = null;
    /** Échap donné à Compose : ferme la fenêtre ou le menu du dessus. Vrai si quelque chose s'est fermé. */
    const escape = () => {
      const canvas = document.querySelector('#app > canvas');
      if (!canvas) return false;
      const ev = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true });
      if (ev.keyCode !== 27) Object.defineProperty(ev, 'keyCode', { get: () => 27 });
      sending = true;
      try { canvas.dispatchEvent(ev); } finally { sending = false; }
      return ev.defaultPrevented;
    };
    const grow = () => {
      clearTimeout(wait);
      wait = setTimeout(() => { for (const want = depth() + SPARE; at < want;) history.pushState({ smily: ++at, below }, ''); }, 400);
    };
    addEventListener('pointerup', grow, true);
    addEventListener('keyup', grow, true);
    addEventListener('popstate', (e) => {
      const to = (e.state && e.state.smily) || 0, before = at;
      at = to;
      if (quiet) { quiet = false; return; }
      if (to >= before) return; // bouton « Suivant » : rien à rouvrir
      if (closeScan) { closeScan(); return; }
      if (escape() || back()) return;
      // Déjà à l'accueil : on quitte vraiment (page d'avant), ou on se place pour que le prochain retour ferme l'onglet.
      if (below) history.go(-(at + 1)); else if (at > 0) { quiet = true; history.go(-at); }
    });
    addEventListener('keydown', (e) => {
      if (sending || e.isComposing) return;
      if (e.key !== 'Escape') { if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) typedIn = page(); return; }
      if (closeScan) { closeScan(); return; }
      if (e.defaultPrevented) return; // une fenêtre s'est fermée
      // Tablette avec un clavier : après un toucher, la touche n'arrive pas à la toile, les fenêtres ne l'ont pas vue.
      if (e.target === document.body && escape()) return;
      // On vient d'écrire dans la page : la première fois, Échap sort seulement du champ.
      if (typedIn === page()) { typedIn = null; leaveField(); } else back();
    });
  }

  // --- clavier du téléphone ---
  // Compose 1.7 suit mal les claviers Android / iPhone : le mot en cours de frappe est « provisoire » et l'espace
  // qui suit le remplaçait (tout s'effaçait). Ici, on compare ce que le clavier a écrit dans la zone cachée avec ce
  // que Compose connaît, puis on lui envoie seulement la différence (effacer / écrire), jamais de texte provisoire.
  const graphemes = (t) => (window.Intl && Intl.Segmenter) ? [...new Intl.Segmenter('fr').segment(t)].length : [...t].length;
  const known = new WeakMap(); // zone cachée → { text, s, e } connu de Compose
  function follow(area) {
    if (known.has(area)) return known.get(area);
    const k = { text: area.value, s: area.selectionStart, e: area.selectionEnd };
    known.set(area, k);
    area.style.pointerEvents = 'none'; // toucher le texte = Compose place le curseur (sinon la zone cachée le prenait pour elle)
    const proto = HTMLTextAreaElement.prototype, value = Object.getOwnPropertyDescriptor(proto, 'value');
    // Réécrire le même texte ou le même curseur couperait le mot en cours du clavier : on ne le fait que s'il change.
    Object.defineProperty(area, 'value', {
      configurable: true,
      get() { return value.get.call(this); },
      set(v) { k.text = v; if (value.get.call(this) !== v) value.set.call(this, v); },
    });
    area.setSelectionRange = function (s, e) {
      k.s = Math.min(s, e); k.e = Math.max(s, e);
      if (this.selectionStart !== k.s || this.selectionEnd !== k.e) proto.setSelectionRange.call(this, s, e);
    };
    return k;
  }
  let relaying = false;
  function press(area, key, code) {
    const ev = new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true });
    if (ev.keyCode !== code) Object.defineProperty(ev, 'keyCode', { get: () => code });
    area.dispatchEvent(ev);
  }
  function relay(area) {
    const k = known.get(area), old = k.text, now = area.value;
    let p = 0, q = 0;
    while (p < k.s && p < now.length && old[p] === now[p]) p++;
    while (q < old.length - k.e && q < now.length - p && old[old.length - 1 - q] === now[now.length - 1 - q]) q++;
    // Jamais au milieu d'un émoji.
    if (p > 0 && /[\uD800-\uDBFF]/.test(old[p - 1])) p--;
    if (q > 0 && /[\uDC00-\uDFFF]/.test(old[old.length - q])) q--;
    const before = graphemes(old.slice(p, k.s)), after = graphemes(old.slice(k.e, old.length - q)), added = now.slice(p, now.length - q);
    relaying = true;
    try {
      if (k.e > k.s && (before || after || !added)) press(area, 'Backspace', 8);
      for (let i = 0; i < before; i++) press(area, 'Backspace', 8);
      for (let i = 0; i < after; i++) press(area, 'Delete', 46);
      if (added) area.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: added }));
    } finally { relaying = false; }
    k.text = now; k.s = k.e = p + added.length;
    if (added) emojis.look(added);
  }
  document.addEventListener('paste', (e) => { if (e.clipboardData) emojis.look(e.clipboardData.getData('text')); }, true);
  document.addEventListener('focusin', (e) => { if (e.target instanceof HTMLTextAreaElement) follow(e.target); }, true);
  document.addEventListener('input', (e) => {
    const area = e.target;
    if (relaying || !(area instanceof HTMLTextAreaElement) || !known.has(area)) return;
    e.stopImmediatePropagation();
    if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') {
      area.value = known.get(area).text;
      relaying = true;
      try { press(area, 'Enter', 13); } finally { relaying = false; }
    } else relay(area);
  }, true);

  // Clavier ouvert : l'appli se resserre au-dessus au lieu de passer dessous (l'iPhone ne le fait pas tout seul).
  if (window.visualViewport) {
    const fit = () => {
      const app = document.getElementById('app'), v = visualViewport;
      if (!app || v.scale > 1.01) return;
      const hidden = Math.round(innerHeight - v.height - v.offsetTop), open = innerHeight - v.height > 120;
      const top = open ? Math.round(v.offsetTop) + 'px' : '', bottom = open ? Math.max(0, hidden) + 'px' : '';
      if (app.style.top === top && app.style.bottom === bottom) return;
      app.style.top = top; app.style.bottom = bottom;
      dispatchEvent(new Event('resize'));
    };
    visualViewport.addEventListener('resize', fit);
    visualViewport.addEventListener('scroll', fit);
  }

  // ---------- fichiers livrés avec l'appli (dossier assets/) ----------
  // Un téléphone les a dans l'appli et les lit d'un coup. Ici ils arrivent par le réseau, ou de la réserve de sw.js : l'appli
  // les demande d'avance (`bring`) puis lit ceux qui sont arrivés (`get`). Les derniers servis restent en mémoire.
  const assets = {
    MAX: 24e6, held: new Map(), size: 0, index: {}, coming: new Map(),
    get(path) {
      const f = this.held.get(path);
      if (f) { this.held.delete(path); this.held.set(path, f); }
      return f;
    },
    /** Vrai quand le fichier est là, faux s'il n'est pas arrivé (réseau coupé et pas dans la réserve). */
    bring(path) {
      if (this.held.has(path)) return Promise.resolve(true);
      let c = this.coming.get(path);
      if (!c) {
        c = fetch('assets/' + path).then((r) => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.arrayBuffer(); })
          .then((b) => { this.put(path, new Uint8Array(b)); return true; }, () => false)
          .finally(() => this.coming.delete(path));
        this.coming.set(path, c);
      }
      return c;
    },
    put(path, f) {
      this.held.set(path, f);
      this.size += f.length;
      for (const [old, o] of this.held) {
        if (this.size <= this.MAX || old === path) break;
        this.held.delete(old);
        this.size -= o.length;
      }
    },
  };

  // ---------- sans réseau (3.39) ----------
  // sw.js garde l'appli sur l'appareil (explications là-bas) : ici, on l'installe une fois Smilyft démarré, on laisse la
  // nouvelle version prendre la place dès qu'elle est prête, et on dit à l'appli où on en est.
  const site = (() => {
    const VERSION = globalThis.SMILYFT_VERSION, sw = VERSION !== 'web' && navigator.serviceWorker;
    // `ready` : Smilyft s'ouvre sans réseau ; `done` / `total` : octets de l'installation ; `fresh` : une version plus récente est prête.
    const now = { able: !!sw, ready: !!(sw && sw.controller), done: 0, total: 0, fresh: false, net: navigator.onLine !== false, install: '', warn: false };
    let tell = null, started = false, looked = 0, reg = null, prompt = null, rescuing = false;
    const news = [];
    const send = () => { if (tell) while (news.length) tell(...news.shift()); };
    /** [what] : 'etat' (tout ce qui est au-dessus) ou 'plein' (le navigateur refuse d'enregistrer). */
    function say(what, more) { news.push([what, more === undefined ? JSON.stringify(now) : more]); send(); }

    function ask(message) {
      return new Promise((ok) => {
        const worker = sw && (sw.controller || (reg && reg.active));
        if (!worker) return ok({ error: 'absent' });
        const c = new MessageChannel(), t = setTimeout(() => ok({ error: 'silence' }), 120000);
        c.port1.onmessage = (e) => { clearTimeout(t); ok(e.data); };
        worker.postMessage(message, [c.port2]);
      });
    }

    /** La version qui attend prend la place : seulement une fois la page démarrée, qui a alors tous ses fichiers. */
    const swap = () => { if (reg && reg.waiting && (started || rescuing)) reg.waiting.postMessage({ ask: 'take' }); };
    function follow(worker) { if (worker) worker.addEventListener('statechange', () => { if (worker.state === 'installed') swap(); }); }

    async function register() {
      if (!sw || reg) return;
      try {
        // Avant l'installation, sinon le premier message d'avancement serait perdu.
        sw.addEventListener('message', (e) => {
          const m = e.data || {};
          if (m.smily === 'install') { now.done = m.done; now.total = m.total; say('etat'); }
        });
        sw.addEventListener('controllerchange', async () => {
          if (rescuing) return location.reload();
          const v = (await ask({ ask: 'version' })).version;
          now.ready = true;
          now.fresh = !!v && v !== VERSION;
          say('etat');
        });
        reg = await sw.register('sw.js', { updateViaCache: 'none' });
        looked = Date.now();
        reg.addEventListener('updatefound', () => follow(reg.installing));
        follow(reg.installing);
        if (reg.active) now.ready = true; // page rechargée en forçant : elle vient du réseau, la réserve est là quand même
        say('etat');
        swap();
      } catch (e) { now.able = false; say('etat'); console.warn('Smilyft sans réseau', e); }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !reg || Date.now() - looked < 3600000) return;
      looked = Date.now();
      reg.update().catch(() => {});
    });
    for (const e of ['online', 'offline']) addEventListener(e, () => { now.net = e === 'online'; say('etat'); });

    // « Installer l'application » : proposé dans les réglages au lieu de la bande du navigateur.
    const alone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const iphone = !alone && apple;
    if (iphone) now.install = 'iphone';
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; now.install = 'oui'; say('etat'); });
    addEventListener('appinstalled', () => { prompt = null; now.install = ''; say('etat'); });

    return {
      say, ask, iphone,
      /** Des données sont déjà ici, dans Safari : l'appli dit une fois qu'elles peuvent être effacées. */
      warn() { now.warn = true; },
      listen(cb) { tell = cb; say('etat'); },
      install() { if (prompt) { prompt.prompt(); prompt = null; now.install = ''; say('etat'); } },
      /** L'appli tourne : on prépare l'ouverture sans réseau, sans gêner ses premières secondes. */
      started() {
        started = true;
        setTimeout(() => { if (reg) swap(); else register(); }, 3000);
      },
      /** Cette version ne démarre pas : la suivante, si elle existe, prend sa place toute seule (une fois). */
      rescue() {
        if (!sw || !sw.controller || started || rescuing) return;
        try { if (Date.now() - Number(sessionStorage.getItem('smilyft-secours') || 0) < 60000) return; sessionStorage.setItem('smilyft-secours', String(Date.now())); } catch (e) { return; }
        rescuing = true;
        register().then(() => { if (reg) reg.update().then(swap, () => {}); });
      },
    };
  })();
  globalThis.smily.started = site.started;
  globalThis.smily.rescue = site.rescue;

  // Liste des exercices animés et des dossiers : demandées tout de suite, en même temps que la base s'ouvre.
  const library = Promise.all([
    fetch('assets/index.json').then((r) => r.ok ? r.json() : {}).then((l) => { assets.index = l; }, () => {}),
    assets.bring('gv/exercises.json'),
  ]);
  globalThis.smily.ready = start().then(() => library);
})();
