/* Feel Good : Shopping. Liste de courses partagée.
   1. Données  2. Synchro  3. Écrans (liste, ajouter, partager)  4. Actions  5. Démarrage
   Une liste = { id (clé secrète), nom, items:{ slug : { n nom, c rayon, q quantité (0 = pas sur la liste), d dans le caddie,
   t date de modif, p produit perso, x masqué, b dernier achat, k nombre d'achats } }, sale:{ slug : 1 } (à envoyer) }. */
(function () {
  'use strict';

  var CLE = 'shopping-v1';
  var CFG = window.SHOPPING_SYNC || {};
  var SYNC = !!(CFG.url && CFG.key);
  var RAYONS = {}, BASE = {};
  window.CATALOGUE.forEach(function (r) {
    RAYONS[r.id] = r;
    r.produits.forEach(function (n) { BASE[slug(n)] = { n: n, c: r.id }; });
  });

  var $ = function (s) { return document.querySelector(s); };
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function slug(s) { return norm(s).replace(/ /g, '-'); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rayon(c) { return RAYONS[c] || RAYONS.autre; }

  /* ---------- 1. Données ---------- */
  var derT = 0;
  function horloge() { derT = Math.max(Date.now(), derT + 1); return derT; }
  function nouvelId() {
    var a = new Uint8Array(16); (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function nouvelleListe(nom, id) { return { id: id || nouvelId(), nom: nom || 'Courses', items: {}, sale: {} }; }

  var S;
  try { S = JSON.parse(localStorage.getItem(CLE)); } catch (e) { S = null; }
  if (!S || !S.listes || !S.listes.length) { var l0 = nouvelleListe('Courses'); S = { listes: [l0], actif: l0.id }; }
  function sauver() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { /* stockage plein : on continue */ } }
  function liste() {
    for (var i = 0; i < S.listes.length; i++) if (S.listes[i].id === S.actif) return S.listes[i];
    S.actif = S.listes[0].id; return S.listes[0];
  }

  var ui = { vue: 'liste', rech: '', rayon: 'tout', creation: false };
  var cand = {};            // produits affichés dans « Ajouter » : slug -> { n, c, p }

  function modifier(id, fn) {
    var L = liste(), it = L.items[id] || { n: '', c: 'autre', q: 0, d: false, p: 0 };
    fn(it); it.t = horloge();
    L.items[id] = it; L.sale[id] = 1;
    sauver(); rendre(); pousserBientot();
  }
  function surListe(it) { return !!(it && it.q > 0 && !it.x); }
  function ajouter(nom, c, perso) {
    var id = slug(nom);
    modifier(id, function (it) {
      if (!it.n) { it.n = nom; it.c = c; it.p = perso ? 1 : 0; }
      it.q = it.q > 0 ? it.q : 1; it.d = false; it.x = false;
    });
    return id;
  }
  function retirer(id) { modifier(id, function (it) { it.q = 0; it.d = false; }); }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(function () { t.hidden = true; }, 1600);
  }
  function tic() { if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* sans effet */ } }

  /* ---------- 2. Synchro (Supabase : fonctions lire / fusionner, voir outils/supabase.sql) ---------- */
  var etatSync = SYNC ? 'attente' : 'off', enVol = false, hPousse = 0;
  function api(fn, corps) {
    return fetch(CFG.url.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key, Authorization: 'Bearer ' + CFG.key },
      body: JSON.stringify(corps)
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function fusion(L, rem) {
    var change = false;
    Object.keys(rem || {}).forEach(function (id) {
      var r = rem[id], l = L.items[id];
      if (r && typeof r.t === 'number' && (!l || r.t > l.t)) { L.items[id] = r; delete L.sale[id]; change = true; if (r.t > derT) derT = r.t; }
    });
    return change;
  }
  function cycle() {
    if (!SYNC || enVol || document.hidden) return Promise.resolve();
    enVol = true;
    var L = liste(), ids = Object.keys(L.sale), p;
    if (ids.length) {
      var envoi = {}, vers = {};
      ids.forEach(function (id) { envoi[id] = L.items[id]; vers[id] = L.items[id].t; });
      p = api('fusionner', { p_id: L.id, p_items: envoi }).then(function (rem) {
        ids.forEach(function (id) { if (L.items[id] && L.items[id].t === vers[id]) delete L.sale[id]; });
        return rem;
      });
    } else p = api('lire', { p_id: L.id });
    return p.then(function (rem) {
      var ancien = etatSync; etatSync = 'ok';
      var ch = fusion(L, rem); sauver();
      if (ch || ancien !== 'ok') rendre(); else majSynchro();
    }).catch(function () { etatSync = 'hors'; majSynchro(); }).then(function () { enVol = false; });
  }
  function pousserBientot() { clearTimeout(hPousse); hPousse = setTimeout(cycle, 250); }
  function majSynchro() {
    var b = $('#synchro'); b.dataset.etat = etatSync;
    b.querySelector('span').textContent = { ok: 'En ligne', hors: 'Hors ligne', attente: 'Synchro…', off: 'Cet appareil' }[etatSync];
  }

  /* ---------- 3. Écrans ---------- */
  function lignesActives() {
    var L = liste();
    return Object.keys(L.items).map(function (id) { return { id: id, it: L.items[id] }; }).filter(function (o) { return surListe(o.it); });
  }
  function parRayon(objs) {
    var g = {}; objs.forEach(function (o) { var c = RAYONS[o.it.c] ? o.it.c : 'autre'; (g[c] = g[c] || []).push(o); });
    return window.CATALOGUE.filter(function (r) { return g[r.id]; }).map(function (r) {
      g[r.id].sort(function (a, b) { return a.it.n.localeCompare(b.it.n, 'fr'); }); return { r: r, l: g[r.id] };
    });
  }
  function htmlLigne(o) {
    var it = o.it, r = rayon(it.c);
    return '<div class="ligne' + (it.d ? ' fait' : '') + '" style="--c:' + r.couleur + '">' +
      '<button class="coche" data-act="coche" data-id="' + o.id + '" aria-label="' + (it.d ? 'Remettre à acheter' : 'Mettre dans le caddie') + ' : ' + esc(it.n) + '">' +
      '<svg viewBox="0 0 24 24"><path d="M5 12.5L10 17.5L19 7"/></svg></button>' +
      '<button class="nom" data-act="coche" data-id="' + o.id + '">' + esc(it.n) + '</button>' +
      '<div class="qte"><button data-act="moins" data-id="' + o.id + '" aria-label="Moins">−</button><output>' + it.q + '</output>' +
      '<button data-act="plus" data-id="' + o.id + '" aria-label="Plus">+</button></div></div>';
  }
  function vueListe() {
    var L = liste(), tous = lignesActives();
    var aprendre = tous.filter(function (o) { return !o.it.d; }), caddie = tous.filter(function (o) { return o.it.d; });
    var h = bandeauInstallation();
    var pc = tous.length ? Math.round(caddie.length / tous.length * 100) : 0;
    h += '<section class="resume" style="--acc:#FFB020"><div class="resume-ligne"><div class="resume-nom">' + esc(L.nom) + '</div></div>' +
      '<div class="resume-etat">' + (tous.length ? aprendre.length + ' à prendre · ' + caddie.length + ' dans le caddie' : 'Liste vide') + '</div>' +
      '<div class="jauge" aria-hidden="true"><i style="width:' + pc + '%"></i></div></section>';
    if (!tous.length) {
      return h + '<div class="vide"><h2>Rien à acheter</h2><p>Ajoute les produits dont vous avez besoin :<br>tout ce que vous prenez d’habitude est déjà rangé par rayon.</p>' +
        '<button class="btn" data-act="aller" data-v="ajouter">Ajouter des produits</button>' +
        '<p class="petit" style="margin-top:18px">Quelqu\u2019un t\u2019a invité ?</p><button class="btn clair" data-act="lien">J\u2019ai un lien d\u2019invitation</button></div>';
    }
    parRayon(aprendre).forEach(function (g) {
      h += '<section class="rayon" style="--c:' + g.r.couleur + '"><h2 class="rayon-titre">' + esc(g.r.nom) + '<span>' + g.l.length + '</span></h2>' + g.l.map(htmlLigne).join('') + '</section>';
    });
    if (!aprendre.length) h += '<div class="vide"><h2>Tout est dans le caddie</h2><p>Bravo, il ne manque rien.</p></div>';
    if (caddie.length) {
      caddie.sort(function (a, b) { return a.it.n.localeCompare(b.it.n, 'fr'); });
      h += '<div class="caddie-titre">Dans le caddie<button data-act="vider">Terminé : vider</button></div>' + caddie.map(htmlLigne).join('');
    }
    return h;
  }

  function candidats() {
    var L = liste(), m = {};
    window.CATALOGUE.forEach(function (r) { r.produits.forEach(function (n) { m[slug(n)] = { n: n, c: r.id, p: 0 }; }); });
    Object.keys(L.items).forEach(function (id) {
      var it = L.items[id];
      if (it.p && !it.x) m[id] = { n: it.n, c: it.c, p: 1 };
    });
    return m;
  }
  function htmlTuile(id, c, L) {
    var it = L.items[id], sur = surListe(it), r = rayon(c.c);
    return '<div class="tw"><button class="tuile' + (sur ? ' sur' : '') + '" style="--c:' + r.couleur + '" data-act="tuile" data-id="' + id + '" aria-pressed="' + sur + '">' +
      '<span>' + esc(c.n) + '</span>' + (sur ? '<i class="qb">' + (it.q > 1 ? '×' + it.q : '✓') + '</i>' : '') + '</button>' +
      (c.p && !sur ? '<button class="perso" data-act="masquer" data-id="' + id + '" aria-label="Supprimer ' + esc(c.n) + ' du catalogue">×</button>' : '') + '</div>';
  }
  function zoneAjout() {
    var L = liste(), q = norm(ui.rech); cand = candidats();
    var ids = Object.keys(cand), h = '';
    if (q) {
      ids = ids.filter(function (id) { return norm(cand[id].n).indexOf(q) >= 0; });
      ids.sort(function (a, b) { var sa = norm(cand[a].n).indexOf(q) === 0 ? 0 : 1, sb = norm(cand[b].n).indexOf(q) === 0 ? 0 : 1; return sa - sb || cand[a].n.localeCompare(cand[b].n, 'fr'); });
      if (!cand[slug(ui.rech)]) {
        h += ui.creation
          ? '<div class="creer"><h3>« ' + esc(ui.rech.trim()) + ' » : quel rayon ?</h3><div class="puces">' + window.CATALOGUE.map(function (r) {
            return '<button class="puce" style="border-color:' + r.couleur + '" data-act="creer" data-c="' + r.id + '">' + esc(r.nom) + '</button>'; }).join('') + '</div></div>'
          : '<div class="creer"><button class="btn plein" data-act="creation">+ Créer « ' + esc(ui.rech.trim()) + ' »</button></div>';
      }
      h += ids.length ? '<div class="grille">' + ids.map(function (id) { return htmlTuile(id, cand[id], L); }).join('') + '</div>' : (ui.creation ? '' : '<div class="rien">Aucun produit de ce nom.</div>');
      return h;
    }
    window.CATALOGUE.forEach(function (r) {
      if (ui.rayon !== 'tout' && ui.rayon !== r.id) return;
      var mine = ids.filter(function (id) { return cand[id].c === r.id; });
      if (!mine.length) { if (ui.rayon === r.id) h += '<div class="rien">Rien ici pour l’instant : écris un produit ci-dessus pour l’ajouter.</div>'; return; }
      h += '<section class="rayon" style="--c:' + r.couleur + '"><h2 class="rayon-titre">' + esc(r.nom) + '</h2><div class="grille">' +
        mine.map(function (id) { return htmlTuile(id, cand[id], L); }).join('') + '</div></section>';
    });
    return h;
  }
  function coquilleAjout() {
    return '<div class="recherche"><div class="champ"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16L21 21"/></svg>' +
      '<input id="rech" type="text" inputmode="search" enterkeyhint="done" autocomplete="off" autocapitalize="sentences" placeholder="Chercher ou écrire un produit" value="' + esc(ui.rech) + '" aria-label="Chercher ou ajouter un produit">' +
      '<button id="rech-x" aria-label="Effacer"' + (ui.rech ? '' : ' hidden') + '><svg viewBox="0 0 24 24"><path d="M6 6L18 18M18 6L6 18"/></svg></button></div>' +
      '<div class="puces" id="puces"><button class="puce" data-act="rayon" data-c="tout" aria-pressed="' + (ui.rayon === 'tout') + '">Tout</button>' +
      window.CATALOGUE.map(function (r) { return '<button class="puce" data-act="rayon" data-c="' + r.id + '" aria-pressed="' + (ui.rayon === r.id) + '">' + esc(r.nom) + '</button>'; }).join('') + '</div></div>' +
      '<div id="zone"></div>';
  }

  function lienInvitation() {
    var L = liste();
    return location.origin + location.pathname + '#/rejoindre/' + L.id + '/' + encodeURIComponent(L.nom);
  }
  function vuePartager() {
    var L = liste(), h = '';
    if (SYNC) {
      h += '<section class="carte" style="--c:#FF8A1F"><h2>Inviter quelqu’un</h2><p>Envoie ce lien : la personne ouvre la liste « ' + esc(L.nom) + ' » et vous la voyez changer en direct, chacun sur son téléphone.</p>' +
        '<input class="lien" id="lien" readonly value="' + esc(lienInvitation()) + '" aria-label="Lien d’invitation">' +
        '<button class="btn" data-act="envoyer">Envoyer le lien</button><button class="btn clair" data-act="copier">Copier</button>' +
        '<p class="petit" style="margin-top:10px">Qui a ce lien peut modifier la liste. Ne le publie pas.</p></section>';
    } else {
      h += '<section class="carte alerte"><h2>Partage pas encore branché</h2><p>Pour l’instant la liste reste sur ce téléphone. Pour la partager en direct, il faut brancher la synchronisation (un compte Supabase gratuit, 10 minutes, une seule fois) : les étapes sont dans le fichier CLAUDE.md du projet.</p></section>';
    }
    if (installable()) h += '<section class="carte" style="--c:#2EE07A"><h2>Sur ton écran d\u2019accueil</h2><p>Une icône Shopping, comme une vraie appli, qui marche même sans réseau.</p><button class="btn" data-act="installer">Installer</button></section>';
    h += '<section class="carte" style="--c:#FFB020"><h2>Cette liste</h2><div class="nom-liste"><input id="nom-liste" value="' + esc(L.nom) + '" maxlength="40" aria-label="Nom de la liste"><button class="btn clair" data-act="renommer">OK</button></div>' +
      '<div class="mes-listes">' + S.listes.map(function (x) { return '<button data-act="choisir" data-id="' + x.id + '" aria-current="' + (x.id === S.actif) + '"><span>' + esc(x.nom) + '</span></button>'; }).join('') + '</div>' +
      '<button class="btn clair" data-act="nouvelle">+ Nouvelle liste</button><button class="btn clair" data-act="lien">J\u2019ai un lien</button>' +
      (S.listes.length > 1 ? '<button class="btn clair" data-act="quitter">Retirer d’ici</button>' : '') + '</section>';
    return h;
  }

  function rendre() {
    var main = $('#vue');
    document.querySelectorAll('.onglets a').forEach(function (a) {
      if (a.dataset.onglet === ui.vue) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var n = lignesActives().filter(function (o) { return !o.it.d; }).length, p = $('#pastille');
    p.hidden = !n; p.textContent = n;
    majSynchro();
    if (ui.vue === 'ajouter') {
      if (!$('#rech')) main.innerHTML = coquilleAjout();
      $('#zone').innerHTML = zoneAjout();
      $('#rech-x').hidden = !ui.rech;
      document.querySelectorAll('#puces .puce').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.c === ui.rayon)); });
    } else if (ui.vue === 'partager') {
      var a = document.activeElement;
      if (a && a.id === 'nom-liste') return;       // on ne touche pas à la page pendant la frappe
      main.innerHTML = vuePartager();
    } else main.innerHTML = vueListe();
  }
  function aller(v) {
    ui.vue = v; ui.creation = false;
    if (v !== 'ajouter') { ui.rech = ''; ui.rayon = 'tout'; }
    $('#vue').innerHTML = ''; rendre(); window.scrollTo(0, 0);
  }

  /* ---------- 4. Actions ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.dataset.act, id = b.dataset.id, L = liste();
    switch (act) {
      case 'coche': tic(); modifier(id, function (it) { it.d = !it.d; }); break;
      case 'plus': modifier(id, function (it) { it.q = Math.min(99, it.q + 1); }); break;
      case 'moins': modifier(id, function (it) { it.q -= 1; if (it.q <= 0) { it.q = 0; it.d = false; } }); break;
      case 'vider':
        if (!window.confirm('Retirer de la liste ce qui est dans le caddie ?')) break;
        Object.keys(L.items).forEach(function (k) {
          var it = L.items[k];
          if (surListe(it) && it.d) modifier(k, function (x) { x.q = 0; x.d = false; x.b = Date.now(); x.k = (x.k || 0) + 1; });
        });
        toast('Caddie vidé'); break;
      case 'aller': aller(b.dataset.v); break;
      case 'tuile':
        tic();
        if (surListe(L.items[id])) { retirer(id); toast('Retiré : ' + cand[id].n); }
        else { ajouter(cand[id].n, cand[id].c, cand[id].p); toast('Ajouté : ' + cand[id].n); }
        break;
      case 'masquer':
        if (window.confirm('Supprimer « ' + cand[id].n + ' » du catalogue ?')) modifier(id, function (it) { it.x = true; it.q = 0; it.d = false; });
        break;
      case 'rayon': ui.rayon = b.dataset.c; rendre(); window.scrollTo(0, 0); break;
      case 'creation': ui.creation = true; rendre(); break;
      case 'creer':
        tic(); var nom = ui.rech.trim().replace(/^./, function (c) { return c.toUpperCase(); });
        ui.rech = ''; ui.creation = false; $('#rech').value = '';
        ajouter(nom, b.dataset.c, true); toast('Ajouté : ' + nom); break;
      case 'envoyer':
        if (navigator.share) navigator.share({ title: 'Liste de courses : ' + L.nom, text: 'Rejoins notre liste de courses :', url: lienInvitation() }).catch(function () { /* annulé */ });
        else copier();
        break;
      case 'copier': copier(); break;
      case 'installer': lancerInstallation(); break;
      case 'plus-tard': localStorage.setItem('shopping-bandeau', String(Date.now())); rendre(); break;
      case 'lien':
        var t = window.prompt('Colle ici le lien d\u2019invitation reçu :', '');
        if (t) { if (!rejoindre(t)) toast('Lien non reconnu'); }
        break;
      case 'renommer':
        var v = $('#nom-liste').value.trim(); if (v) { L.nom = v; sauver(); majAdresse(); rendre(); toast('Renommée'); } break;
      case 'choisir': S.actif = id; sauver(); majAdresse(); rendre(); cycle(); break;
      case 'nouvelle':
        var n = window.prompt('Nom de la nouvelle liste ?', 'Courses'); if (n && n.trim()) { var nl = nouvelleListe(n.trim().slice(0, 40)); S.listes.push(nl); S.actif = nl.id; sauver(); majAdresse(); rendre(); }
        break;
      case 'quitter':
        if (window.confirm('Retirer « ' + L.nom + ' » de ce téléphone ? Les autres personnes la gardent.')) {
          S.listes = S.listes.filter(function (x) { return x.id !== L.id; }); S.actif = S.listes[0].id; sauver(); majAdresse(); rendre();
        }
        break;
    }
  });
  function copier() {
    var t = lienInvitation();
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Lien copié'); }, function () {
      var i = $('#lien'); if (i) { i.select(); toast('Sélectionné : copie-le'); }
    });
  }
  document.addEventListener('input', function (e) {
    if (e.target.id !== 'rech') return;
    ui.rech = e.target.value; ui.creation = false; rendre();
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.id === 'rech' && e.key === 'Enter') {
      var q = norm(ui.rech); if (!q) return;
      var exact = cand[slug(ui.rech)], ids = Object.keys(cand).filter(function (id) { return norm(cand[id].n).indexOf(q) >= 0; });
      var id = exact ? slug(ui.rech) : (ids.length === 1 ? ids[0] : null);
      if (id) { if (!surListe(liste().items[id])) { ajouter(cand[id].n, cand[id].c, cand[id].p); toast('Ajouté : ' + cand[id].n); } else toast('Déjà sur la liste'); ui.rech = ''; e.target.value = ''; rendre(); }
      else { ui.creation = true; rendre(); }
      e.preventDefault();
    }
    if (e.target.id === 'nom-liste' && e.key === 'Enter') { e.preventDefault(); document.querySelector('[data-act="renommer"]').click(); }
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('#rech-x')) { ui.rech = ''; ui.creation = false; $('#rech').value = ''; rendre(); $('#rech').focus(); }
    var o = e.target.closest('.onglets a'); if (o) { e.preventDefault(); aller(o.dataset.onglet); }
    if (e.target.closest('#synchro')) aller('partager');
  });

  /* ---------- 5. Démarrage ---------- */
  /* Rejoint une liste d'après un lien (adresse de la page, ou lien collé par la personne). Retourne false si le lien n'est pas reconnu. */
  function rejoindre(texte, silencieux) {
    var m = /\/rejoindre\/([A-Za-z0-9_-]{16,64})\/?([^\s#?]*)/.exec(typeof texte === 'string' ? texte : location.hash); if (!m) return false;
    var nom = 'Courses'; try { nom = decodeURIComponent(m[2]) || nom; } catch (e) { /* nom illisible */ }
    var ex = S.listes.filter(function (x) { return x.id === m[1]; })[0], neuve = false;
    if (!ex) { ex = nouvelleListe(nom.slice(0, 40), m[1]); S.listes.push(ex); neuve = true; }
    S.actif = ex.id;
    S.listes = S.listes.filter(function (x) { return x === ex || Object.keys(x.items).length > 0; });   // la liste vide du premier lancement disparaît
    sauver(); majAdresse();
    ui.vue = 'liste'; rendre(); if (neuve && !silencieux) toast('Liste « ' + ex.nom + ' » rejointe'); cycle();
    return true;
  }
  /* La liste active reste dans l'adresse de la page : sur iPhone, « Sur l'écran d'accueil » garde alors la bonne liste. */
  function majAdresse() {
    var L = liste();
    try { history.replaceState(null, '', location.pathname + location.search + '#/rejoindre/' + L.id + '/' + encodeURIComponent(L.nom)); } catch (e) { /* sans effet */ }
  }
  window.addEventListener('hashchange', function () { rejoindre(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) cycle(); });
  window.addEventListener('online', cycle);
  window.addEventListener('offline', function () { if (SYNC) { etatSync = 'hors'; majSynchro(); } });
  setInterval(cycle, 3000);


  /* ---------- Installer sur l'écran d'accueil ----------
     Android / Chrome : un toucher sur « Installer », puis « Installer » dans la fenêtre du navigateur (beforeinstallprompt).
     iPhone : Apple interdit tout ajout automatique aux sites web. Le guide s'ouvre donc tout seul à la première visite
     (une fois), avec une flèche vers le bouton Partager de Safari : trois gestes, pas un de plus. */
  var btnInstaller = $('#installer'), dlgInstall = $('#installation'), invite = null;
  var UA = navigator.userAgent;
  var estIPad = /iPad/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var estIOS = /iPhone|iPod/.test(UA) || estIPad;
  function estInstallee() { return !!window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
  function installable() { return /^https?:$/.test(location.protocol) && !estInstallee() && (estIOS || !!invite || navigator.maxTouchPoints > 0); }
  function majBoutonInstaller() { btnInstaller.hidden = !installable(); if (ui.vue === 'liste' || ui.vue === 'partager') rendre(); }
  function bandeauInstallation() {
    var vu = +localStorage.getItem('shopping-bandeau') || 0;
    if (!installable() || Date.now() - vu < 7 * 864e5) return '';
    return '<div class="bandeau-install"><div><b>Mets Shopping sur ton écran d\u2019accueil</b><span>Une icône, un toucher : la liste est toujours sur toi.</span></div>' +
      '<button class="btn" data-act="installer">Installer</button><button class="x" data-act="plus-tard" aria-label="Plus tard">×</button></div>';
  }
  function lancerInstallation() {
    if (invite) { var i = invite; invite = null; i.prompt(); i.userChoice.then(majBoutonInstaller, majBoutonInstaller); return; }
    guideInstallation();
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); invite = e; majBoutonInstaller(); });
  window.addEventListener('appinstalled', function () { invite = null; majBoutonInstaller(); toast('Installée : cherche l\u2019icône Shopping'); });
  btnInstaller.addEventListener('click', lancerInstallation);
  function guideInstallation() {
    localStorage.setItem('shopping-guide-vu', '1');
    var autreAppli = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|LinkedInApp|Twitter|GSA\//i.test(UA);
    var etapes = estIOS ? [
      'Touche <b>Partager</b> <i class="partager-ico"></i> ' + (estIPad ? 'en haut' : 'en bas') + ' de l\u2019écran.',
      'Touche <b>« Sur l\u2019écran d\u2019accueil »</b> (si tu ne le vois pas : <b>« Afficher plus »</b> d\u2019abord).',
      'Touche <b>« Ajouter »</b> en haut à droite. L\u2019icône Shopping apparaît sur ton écran.'
    ] : [
      'Ouvre le menu <b>⋮</b> de ton navigateur (Samsung Internet : le menu <b>≡</b>).',
      'Touche <b>« Installer l\u2019application »</b> ou <b>« Ajouter à l\u2019écran d\u2019accueil »</b>.',
      'Confirme : l\u2019icône Shopping apparaît sur ton écran.'
    ];
    dlgInstall.innerHTML = '<div class="f-corps"><div class="f-haut"><span class="f-ou">Installer l\u2019app</span>' +
      '<button type="button" class="f-fermer" data-i="fermer" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6L18 18M18 6L6 18"/></svg></button></div>' +
      '<h2 class="f-titre" id="installation-titre">Shopping sur ton écran d\u2019accueil</h2>' +
      '<ol class="etapes">' + etapes.map(function (t, k) { return '<li><span>' + (k + 1) + '</span><div>' + t + '</div></li>'; }).join('') + '</ol>' +
      (autreAppli ? '<p class="note">Ce lien s\u2019est ouvert dans une autre app (Messenger, Instagram…) : touche d\u2019abord <b>« Ouvrir dans ' + (estIOS ? 'Safari' : 'Chrome') + ' »</b> (menu ⋯ ou ⋮), puis refais ces gestes.</p>' : '') +
      '<p class="note">Une fois installée, l\u2019app s\u2019ouvre en plein écran et marche même sans réseau.</p>' +
      (estIOS && !estIPad ? '<div class="fleche-bas" aria-hidden="true">↓</div>' : '') + '</div>';
    dlgInstall.showModal();
  }
  dlgInstall.addEventListener('click', function (e) { if (e.target === dlgInstall || e.target.closest('[data-i="fermer"]')) dlgInstall.close(); });
  btnInstaller.hidden = !installable();
  // iPhone : le guide s'ouvre tout seul la première fois (Apple ne permet pas mieux)
  if (estIOS && installable() && !localStorage.getItem('shopping-guide-vu')) setTimeout(guideInstallation, 900);

  if (!rejoindre()) { majAdresse(); rendre(); cycle(); }
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0 && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* l'app marche quand même, sans mode hors ligne */ });
  }
})();
