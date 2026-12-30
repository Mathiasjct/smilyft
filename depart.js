// Démarrage du site, après smilyft-bridge.js. Rien n'est écrit dans index.html même : la page refuse tout script qui n'est
// pas un fichier du site (Content-Security-Policy).
(function () {
  var box = document.getElementById('smily-loading'), started = false, V = '?v=' + globalThis.SMILYFT_VERSION;
  function show(lines, link) {
    box.innerHTML = '<img src="icon-192.png" alt=""><div>Smilyft</div><div class="err"></div>';
    var err = box.querySelector('.err');
    // Toujours du texte, jamais du HTML : le message d'une erreur peut contenir n'importe quoi.
    lines.forEach(function (line, i) {
      if (i) err.appendChild(document.createElement('br'));
      err.appendChild(document.createElement(i ? 'small' : 'span')).textContent = String(line).slice(0, 300);
    });
    if (link) {
      var a = err.appendChild(document.createElement('p')).appendChild(document.createElement('a'));
      a.href = location.pathname; a.target = '_blank'; a.rel = 'noopener'; a.textContent = link; a.style.color = '#fff';
    }
  }
  // Smilyft affiché dans la page de quelqu'un d'autre : un piège connu (faire toucher un bouton sans le savoir). Il ne démarre pas.
  if (globalThis.top !== globalThis.self) { show([smilyT('Smilyft ne s\'ouvre pas à l\'intérieur d\'un autre site.', 'Smilyft doesn\'t open inside another website.')], smilyT('Ouvrir Smilyft', 'Open Smilyft')); return; }
  function fail(lines) {
    show(lines);
    try { globalThis.smily.rescue(); } catch (e) {}
  }
  // WebAssembly avec ramasse-miettes : Safari 18.2+ (iOS 18.2), Chrome 119+, Firefox 120+.
  var OLD = smilyT('Smilyft ne démarre pas dans ce navigateur. Mets à jour ton iPhone (iOS 18.2 ou plus) ou utilise Chrome, Edge ou Firefox à jour.',
    'Smilyft can\'t start in this browser. Update your iPhone (iOS 18.2 or later) or use an up-to-date Chrome, Edge or Firefox.');
  window.addEventListener('unhandledrejection', function (e) { if (!started) fail([OLD, e.reason && e.reason.message || e.reason]); });
  window.addEventListener('error', function (e) { if (!started) fail([OLD, e.message]); });
  globalThis.smily.ready.then(function () {
    var s = document.createElement('script');
    s.src = 'smilyft.js' + V;
    s.onerror = function () { fail([smilyT('Impossible de charger Smilyft. Vérifie ta connexion puis recharge la page.', 'Couldn\'t load Smilyft. Check your connection, then reload the page.')]); };
    document.body.appendChild(s);
  }, function (e) { fail([smilyT('Erreur au démarrage :', 'Error while starting:'), e]); });
  // L'appli tourne. L'écran vert reste jusqu'à ce qu'elle ait ses polices (`smilyReady`) : sans elles, les titres sont
  // des carrés vides. Au pire 4 s de plus.
  globalThis.smilyStarted = function () { started = true; setTimeout(globalThis.smilyReady, 4000); globalThis.smily.started(); };
  globalThis.smilyReady = function () { box.remove(); };
})();
