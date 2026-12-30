// Retour de la page de connexion Google (voir « compte Google » dans smilyft-bridge.js). La réponse est dans l'adresse,
// après « # » : elle ne va sur aucun serveur, et ne reste ni dans l'adresse ni dans l'historique.
(function () {
  var answer = location.hash.slice(1) || location.search.slice(1), here = !answer;
  history.replaceState(null, '', location.pathname);
  if (answer) {
    try { here = JSON.parse(localStorage.getItem('smilyft-google')).here; } catch (e) {}
    try { localStorage.setItem('smilyft-google-reponse', answer); } catch (e) {}
  }
  // Elle avait pris la place de Smilyft : il redémarre et lit la réponse.
  if (here) { location.replace('./'); return; }
  if (globalThis.smilyLang()) { document.querySelector('p').textContent = 'Close this window: the rest is in Smilyft.'; document.querySelector('a').textContent = 'Open Smilyft'; document.querySelector('h1').textContent = 'One moment…'; }
  window.close();
  // Le navigateur refuse parfois de fermer une fenêtre.
  setTimeout(function () {
    document.querySelector('h1').textContent = smilyT("C'est fait", 'Done');
    document.querySelector('p').hidden = document.querySelector('a').hidden = false;
  }, 1000);
})();
