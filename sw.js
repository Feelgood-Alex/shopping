/* Feel Good : Shopping. Garde l'app sur le téléphone : elle s'ouvre même sans réseau (magasin, sous-sol…).
   VERSION : à changer à chaque mise en ligne, pour que les téléphones prennent la nouvelle version. */
var VERSION = '20261225-1932-c336ebdc';
var CACHE = 'shopping-' + VERSION;
var POLICES = 'polices-v1';   // gardé d'une version à l'autre : les polices restent disponibles sans réseau
var FEUILLE_POLICES = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,700;0,800;1,800;1,900&family=Inter:wght@400;500;600;700&display=swap';
// Met les polices de côté dès l'installation (alphabet latin seulement), pour qu'elles soient là sans réseau
function garderPolices() {
  return caches.open(POLICES).then(function (c) {
    return fetch(FEUILLE_POLICES).then(function (rep) {
      if (!rep.ok) return;
      return rep.clone().text().then(function (css) {
        var urls = css.split('/* ').filter(function (b) { return /^latin(-ext)? \*\//.test(b); })
          .map(function (b) { var m = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/.exec(b); return m && m[1]; }).filter(Boolean);
        return Promise.all(urls.map(function (u) { return c.match(u).then(function (m) { return m || c.add(u); }); }))
          .then(function () { return c.put(FEUILLE_POLICES, rep); });
      });
    });
  }).catch(function () { /* pas de réseau : au prochain lancement */ });
}
var FICHIERS = ['./', 'index.html', 'styles.css', 'config.js', 'src/catalogue.js', 'src/app.js', 'src/recettes.js', 'src/agenda.js', 'src/taches.js', 'src/tuto.js', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FICHIERS.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  garderPolices();   // sans faire attendre l'application
  e.waitUntil(caches.keys().then(function (cles) {
    return Promise.all(cles.filter(function (k) { return k.indexOf('shopping-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// Fichiers de l'app : depuis le téléphone. Les appels de synchro (autre domaine) ne passent jamais par ici.
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (r) {
      return r || (req.mode === 'navigate' ? caches.match('index.html') : null) || fetch(req).then(function (rep) {
        // copie effacée : on la reconstitue (seulement les fichiers de l'app)
        var lui = url.origin + url.pathname, connu = FICHIERS.some(function (f) { return new URL(f, self.location).href === lui; });
        if (connu && rep.ok) { var copie = rep.clone(); caches.open(CACHE).then(function (c) { c.put(lui, copie); }); }
        return rep;
      });
    }));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(POLICES).then(function (c) {
      return c.match(req, { ignoreVary: true }).then(function (r) {
        var reseau = fetch(req).then(function (rep) { c.put(req, rep.clone()); return rep; }).catch(function () { return r; });
        return r || reseau;
      });
    }));
  }
});
