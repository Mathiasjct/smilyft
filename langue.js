// Langue de ce que la page écrit elle-même, avant ou à côté de l'appli : la même que dans l'appli (`Lang.choose`) : le choix
// des Réglages, sinon celle de l'appareil. smilyT('français', 'anglais') donne le bon des deux.
(function () {
  globalThis.smilyLang = function () {
    var choice = '', own = (navigator.language || '').toLowerCase();
    try { choice = String(JSON.parse(localStorage.getItem('prefs:elan')).language || '').slice(2); } catch (e) {}
    var en = choice ? choice === 'en' : !!own && own.indexOf('fr') !== 0;
    document.documentElement.lang = en ? 'en' : 'fr';
    return en;
  };
  globalThis.smilyT = function (fr, en) { return globalThis.smilyLang() ? en : fr; };
  globalThis.smilyLang();
})();
