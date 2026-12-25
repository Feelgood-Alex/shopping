/* Feel Good : Ma Petite Liste. Liste de courses partagée.
   1. Données  2. Synchro  3. Écrans (liste, ajouter, partager)  4. Actions  5. Démarrage
   Une liste = { id (clé secrète), nom, items:{ slug : { n nom, c rayon, q quantité (0 = pas sur la liste), d dans le caddie,
   t date de modif, p produit perso, x masqué, b dernier achat, k nombre d'achats, m quantité venue des recettes } }, sale:{ slug : 1 } (à envoyer) }. */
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
  var COULEURS = ['#2EE07A', '#FFB020', '#FF8A1F', '#A6E22E', '#14B88A', '#FFD43B', '#51CF66', '#F59F00'];
  // Rayons de base + rayons créés par l'utilisateur (synchronisés dans la liste, clé « rayon~nom »), rangés avant « Autre »
  function rayons() {
    var L = liste(), mes = Object.keys(L.items).filter(function (k) { var it = L.items[k]; return it.r && !it.x; })
      .sort(function (a, b) { return (L.items[a].o || 0) - (L.items[b].o || 0); })
      .map(function (k) { return { id: k, nom: L.items[k].n, couleur: L.items[k].col || '#7FA08C', produits: [], perso: 1, ailleurs: !!L.items[k].a }; });
    var out = [];
    window.CATALOGUE.forEach(function (r) { if (r.id === 'autre') out = out.concat(mes); out.push(r); });
    // Ordre choisi (clé « ordre~rayons », champ l) : les rayons cités passent dans cet ordre, les nouveaux restent à leur place par défaut
    var o = L.items['ordre~rayons'], ordre = o && o.l;
    if (ordre && ordre.length) {
      var pos = {}; ordre.forEach(function (id, i) { pos[id] = i; });
      var inconnus = out.filter(function (r) { return pos[r.id] == null; });
      var connus = out.filter(function (r) { return pos[r.id] != null; }).sort(function (a, b) { return pos[a.id] - pos[b.id]; });
      // un rayon nouveau (jamais placé) se met juste avant « Autre » s'il est là, sinon à la fin
      inconnus.forEach(function (r) { var i = connus.map(function (x) { return x.id; }).indexOf('autre'); if (i < 0) connus.push(r); else connus.splice(i, 0, r); });
      out = connus;
    }
    return out;
  }
  function deplacerRayon(id, sens) {
    var tous = rayons().map(function (r) { return r.id; }), vis = rayonsActifs().map(function (r) { return r.id; });
    var i = vis.indexOf(id), j = i + sens; if (i < 0 || j < 0 || j >= vis.length) return;
    var a = tous.indexOf(vis[i]), b = tous.indexOf(vis[j]), x = tous[a]; tous[a] = tous[b]; tous[b] = x;
    modifier('ordre~rayons', function (it) { it.n = ''; it.l = tous; });
  }
  function rayon(c) { var l = rayons(); for (var i = 0; i < l.length; i++) if (l[i].id === c) return l[i]; return RAYONS.autre; }
  // Archivage : un rayon archivé (clé « cache~<rayon> », champ z) ou un produit archivé (x) disparaît de « Ajouter » ; il reste retrouvable dans « Organiser ».
  function rayonArchive(id) { var it = liste().items['cache~' + id]; return !!(it && it.z); }
  function rayonsActifs() { return rayons().filter(function (r) { return !rayonArchive(r.id); }); }
  // rayons repliés : propre à chaque téléphone, séparément pour « Ma liste » (l:) et « Ajouter » (a:)
  var rep = {};
  try { rep = JSON.parse(localStorage.getItem('shopping-replies') || '{}') || {}; } catch (e) { rep = {}; }
  function sauverRep() { try { localStorage.setItem('shopping-replies', JSON.stringify(rep)); } catch (e) { /* sans effet */ } }
  function titreRayon(r, vue, n) {
    var k = vue + ':' + r.id, ferme = !!rep[k];
    return '<h2 class="rayon-titre"><button class="rt" data-act="plier" data-k="' + k + '" aria-expanded="' + !ferme + '">' + esc(r.nom) +
      (r.ailleurs ? '<em class="ail">ailleurs</em>' : '') + (n != null ? '<span>' + n + '</span>' : '') + '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9L12 15L18 9"/></svg></button>' +
      (vue === 'a' && ui.org && r.id !== 'autre' ? '<button class="rx" data-act="arch-r" data-id="' + r.id + '" aria-label="Masquer le rayon ' + esc(r.nom) + '">Masquer</button>' : '') + '</h2>';
  }
  function barrePlier(vue, ids) {
    var tout = ids.every(function (id) { return rep[vue + ':' + id]; });
    return '<div class="barre-plier">' + (vue === 'a' ? '<button data-act="org">' + (ui.org ? 'Terminé' : 'Organiser') + '</button>' : '') +
      (ids.length > 1 ? '<button data-act="toutplier" data-v="' + vue + '" data-ids="' + ids.join(',') + '">' + (tout ? 'Tout déplier' : 'Tout replier') + '</button>' : '') + '</div>';
  }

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

  var ui = { vue: 'liste', rechL: '', rech: '', rayon: 'tout', creation: false, org: false };
  var cand = {};            // produits affichés dans « Ajouter » : slug -> { n, c, p }

  function modifier(id, fn) {
    var L = liste(), it = L.items[id] || { n: '', c: 'autre', q: 0, d: false, p: 0 };
    fn(it); it.t = horloge();
    L.items[id] = it; L.sale[id] = 1;
    sauver(); rendre(); pousserBientot();
  }
  // Unités de quantité : pas des boutons − + et quantité proposée quand on change d'unité
  var UNITES = [
    { u: '', l: 'pièce', pas: 1, def: 1 }, { u: 'g', l: 'g', pas: 50, def: 500 }, { u: 'kg', l: 'kg', pas: 0.5, def: 1 },
    { u: 'L', l: 'L', pas: 0.5, def: 1 }, { u: 'cl', l: 'cl', pas: 25, def: 50 }, { u: 'paquet', l: 'paquet', pas: 1, def: 1 },
    { u: 'boîte', l: 'boîte', pas: 1, def: 1 }, { u: 'bouteille', l: 'bouteille', pas: 1, def: 1 }, { u: 'sachet', l: 'sachet', pas: 1, def: 1 }
  ];
  function unite(u) { return UNITES.filter(function (x) { return x.u === (u || ''); })[0] || UNITES[0]; }
  function arrondi(n) { return Math.round(n * 100) / 100; }
  function fmtNb(n) { return String(arrondi(n)).replace('.', ','); }
  function fmtQ(it) {
    var mots = { paquet: 1, 'boîte': 1, bouteille: 1, sachet: 1 };
    return fmtNb(it.q) + (it.u ? ' ' + it.u + (mots[it.u] && it.q > 1 ? 's' : '') : '');
  }
  function surListe(it) { return !!(it && it.q > 0 && !it.x); }
  function ajouter(nom, c, perso) {
    var id = slug(nom);
    modifier(id, function (it) {
      if (!it.n) { it.n = nom; it.c = c; it.p = perso ? 1 : 0; }
      if (!(it.q > 0)) { it.m = ''; it.u = ''; }
      it.q = it.q > 0 ? it.q : 1; it.d = false; it.x = false;
    });
    return id;
  }
  function retirer(id) { modifier(id, function (it) { it.q = 0; it.d = false; it.m = ''; it.u = ''; }); }
  // ingrédient d'une recette : { id, n nom, c rayon, p perso, m quantité de la recette } ; les quantités de plusieurs recettes s'additionnent à l'écran
  function ajouterIngredient(a) {
    modifier(a.id, function (it) {
      if (!it.n || (!(it.q > 0) && it.p)) { it.n = a.n; it.c = a.c; it.p = a.p ? 1 : 0; }
      var deja = it.q > 0 ? it.m : '';
      it.m = [deja, a.m].filter(Boolean).join(' + ').slice(0, 60);
      it.q = it.q > 0 ? it.q : 1; it.d = false; it.x = false;
    });
  }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(function () { t.hidden = true; }, 1600);
  }
  function tic() { if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* sans effet */ } }

  /* ---------- 2. Synchro (Supabase : fonctions lire / fusionner, voir outils/supabase.sql) ---------- */
  var etatSync = SYNC ? 'attente' : 'off', enVol = false, hPousse = 0;
  function api(fn, corps) {
    // Réseau très faible (fond de magasin) : on abandonne au bout de 20 s pour que la synchro puisse réessayer
    var stop = window.AbortController ? new AbortController() : null;
    if (stop) setTimeout(function () { stop.abort(); }, 20000);
    return fetch(CFG.url.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, { signal: stop ? stop.signal : undefined,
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
    var t = { ok: 'En ligne', hors: 'Hors ligne', attente: 'Synchro…', off: 'Cet appareil' }[etatSync];
    b.querySelector('span').textContent = t; b.title = t; b.setAttribute('aria-label', 'Synchronisation : ' + t);
  }

  /* ---------- 3. Écrans ---------- */
  function lignesActives() {
    var L = liste();
    return Object.keys(L.items).map(function (id) { return { id: id, it: L.items[id] }; }).filter(function (o) { return surListe(o.it); });
  }
  function parRayon(objs) {
    var g = {}, rs = rayons(), ok = {}; rs.forEach(function (r) { ok[r.id] = 1; });
    objs.forEach(function (o) { var c = ok[o.it.c] ? o.it.c : 'autre'; (g[c] = g[c] || []).push(o); });
    return rs.filter(function (r) { return g[r.id]; }).map(function (r) {
      g[r.id].sort(function (a, b) { return a.it.n.localeCompare(b.it.n, 'fr'); }); return { r: r, l: g[r.id] };
    });
  }
  function htmlLigne(o) {
    var it = o.it, r = rayon(it.c);
    return '<div class="ligne' + (it.d ? ' fait' : '') + '" style="--c:' + r.couleur + '">' +
      '<button class="coche" data-act="coche" data-id="' + o.id + '" aria-label="' + (it.d ? 'Remettre à acheter' : 'Mettre dans le caddie') + ' : ' + esc(it.n) + '">' +
      '<svg viewBox="0 0 24 24"><path d="M5 12.5L10 17.5L19 7"/></svg></button>' +
      '<button class="nom" data-act="coche" data-id="' + o.id + '">' + esc(it.n) + (it.m ? '<small>' + esc(it.m) + '</small>' : '') + '</button>' +
      '<div class="qte"><button data-act="moins" data-id="' + o.id + '" aria-label="Moins">−</button><output class="qte-n" data-act="qte" data-id="' + o.id + '" role="button" tabindex="0" aria-label="Choisir la quantité : ' + esc(it.n) + '">' + esc(fmtQ(it)) + '</output>' +
      '<button data-act="plus" data-id="' + o.id + '" aria-label="Plus">+</button></div></div>';
  }
  function vueListe() {
    var L = liste(), tous = lignesActives();
    var aprendre = tous.filter(function (o) { return !o.it.d; }), caddie = tous.filter(function (o) { return o.it.d; });
    var h = bandeauInstallation();
    h += '<div class="recherche rech-liste"><div class="champ"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16L21 21"/></svg>' +
      '<input id="rech-l" type="text" inputmode="search" enterkeyhint="done" autocomplete="off" autocapitalize="sentences" placeholder="Ajouter un produit" value="' + esc(ui.rechL) + '" aria-label="Chercher ou ajouter un produit">' +
      '<button id="rech-lx" aria-label="Effacer"' + (ui.rechL ? '' : ' hidden') + '><svg viewBox="0 0 24 24"><path d="M6 6L18 18M18 6L6 18"/></svg></button></div>' +
      '<div id="sug" class="sugs">' + suggestionsListe() + '</div></div>';
    if (!tous.length) {
      return h + '<div class="vide"><h2>Rien à acheter</h2><p>Ajoute les produits dont vous avez besoin\u00a0:<br>tout ce que vous prenez d’habitude est déjà rangé par rayon.</p>' +
        '<button class="btn" data-act="aller" data-v="ajouter">Ajouter des produits</button>' +
        '<p class="petit" style="margin-top:18px">Quelqu\u2019un t\u2019a invité ?</p><button class="btn clair" data-act="lien">J\u2019ai un lien d\u2019invitation</button></div>';
    }
    var groupes = parRayon(aprendre);
    if (groupes.length > 1) h += barrePlier('l', groupes.map(function (g) { return g.r.id; }));
    groupes.forEach(function (g) {
      h += '<section class="rayon' + (rep['l:' + g.r.id] ? ' ferme' : '') + '" style="--c:' + g.r.couleur + '">' + titreRayon(g.r, 'l', g.l.length) +
        '<div class="corps">' + g.l.map(htmlLigne).join('') + '</div></section>';
    });
    if (!aprendre.length) h += '<div class="vide"><h2>Tout est dans le caddie</h2><p>Bravo, il ne manque rien.</p></div>';
    if (caddie.length) {
      caddie.sort(function (a, b) { return a.it.n.localeCompare(b.it.n, 'fr'); });
      h += '<div class="caddie-titre">Dans le caddie<button data-act="vider">Terminé : vider</button></div>' + caddie.map(htmlLigne).join('');
    }
    return h;
  }

  // tous = true : aussi les produits archivés (pour reconnaître un ingrédient de recette)
  function candidats(tous) {
    var L = liste(), m = {};
    function cache(id, c) { var it = L.items[id]; return !tous && ((it && it.x) || rayonArchive(c)); }
    window.CATALOGUE.forEach(function (r) { r.produits.forEach(function (n) { if (!cache(slug(n), r.id)) m[slug(n)] = { n: n, c: r.id, p: 0 }; }); });
    Object.keys(L.items).forEach(function (id) {
      var it = L.items[id];
      if (it.p && (tous || !it.x) && !cache(id, it.c)) m[id] = { n: it.n, c: it.c, p: 1 };
    });
    return m;
  }
  function archives() {
    var L = liste();
    var rs = rayons().filter(function (r) { return rayonArchive(r.id); });
    var ps = Object.keys(L.items).filter(function (id) { var it = L.items[id]; return it.x && !it.r && it.n; })
      .sort(function (a, b) { return L.items[a].n.localeCompare(L.items[b].n, 'fr'); });
    return { rs: rs, ps: ps };
  }
  function htmlTuile(id, c, L) {
    var it = L.items[id], sur = surListe(it), r = rayon(c.c);
    if (ui.org) return '<div class="tw"><button class="tuile org" style="--c:' + r.couleur + '" data-act="arch-p" data-id="' + id + '" aria-label="Archiver ' + esc(c.n) + '">' +
      '<span>' + esc(c.n) + '</span><i class="qb">−</i></button></div>';
    return '<div class="tw"><button class="tuile' + (sur ? ' sur' : '') + '" style="--c:' + r.couleur + '" data-act="tuile" data-id="' + id + '" aria-pressed="' + sur + '">' +
      '<span>' + esc(c.n) + '</span>' + (sur ? '<i class="qb">' + (it.u ? esc(fmtQ(it)) : it.q > 1 ? '×' + fmtNb(it.q) : '✓') + '</i>' : '') + '</button></div>';
  }
  function zoneAjout() {
    var L = liste(), q = norm(ui.rech); cand = candidats();
    var ids = Object.keys(cand), h = '';
    if (q) {
      ids = ids.filter(function (id) { return norm(cand[id].n).indexOf(q) >= 0; });
      ids.sort(function (a, b) { var sa = norm(cand[a].n).indexOf(q) === 0 ? 0 : 1, sb = norm(cand[b].n).indexOf(q) === 0 ? 0 : 1; return sa - sb || cand[a].n.localeCompare(cand[b].n, 'fr'); });
      if (!cand[slug(ui.rech)]) {
        h += ui.creation
          ? '<div class="creer"><h3>« ' + esc(ui.rech.trim()) + ' » : quel rayon ?</h3><div class="puces">' + rayonsActifs().map(function (r) {
            return '<button class="puce" style="border-color:' + r.couleur + '" data-act="creer" data-c="' + r.id + '">' + esc(r.nom) + '</button>'; }).join('') +
            '<button class="puce plus-rayon" data-act="nrayon">+ Nouveau rayon</button></div></div>'
          : '<div class="creer"><button class="btn plein" data-act="creation">+ Créer « ' + esc(ui.rech.trim()) + ' »</button></div>';
      }
      h += ids.length ? '<div class="grille">' + ids.map(function (id) { return htmlTuile(id, cand[id], L); }).join('') + '</div>' : (ui.creation ? '' : '<div class="rien">Aucun produit de ce nom.</div>');
      return h;
    }
    var rs = rayonsActifs(), ok = {}; rs.forEach(function (r) { ok[r.id] = 1; });
    if (ui.rayon !== 'tout' && !ok[ui.rayon]) ui.rayon = 'tout';
    if (ui.rayon === 'tout') h += barrePlier('a', rs.map(function (r) { return r.id; }));
    if (ui.org) {
      h += '<p class="petit rc-note-org">Touche un produit pour l’archiver. Les flèches rangent les rayons (dans « Ma liste » aussi) ; « Masquer » cache un rayon d’« Ajouter ». Tout se remet en bas de page.</p>' +
        '<section class="ordre"><h2 class="rayon-titre">Ordre des rayons</h2>' + rs.map(function (r, i) {
          return '<div class="ordre-l" style="--c:' + r.couleur + '"><span class="nom">' + esc(r.nom) + (r.ailleurs ? ' <em class="ail">ailleurs</em>' : '') + '</span>' +
            '<button data-act="haut" data-id="' + r.id + '" aria-label="Monter ' + esc(r.nom) + '"' + (i ? '' : ' disabled') + '>↑</button>' +
            '<button data-act="bas" data-id="' + r.id + '" aria-label="Descendre ' + esc(r.nom) + '"' + (i < rs.length - 1 ? '' : ' disabled') + '>↓</button>' +
            (r.id !== 'autre' ? '<button class="mq" data-act="arch-r" data-id="' + r.id + '">Masquer</button>' : '') + '</div>';
        }).join('') + '<div class="puces wrap"><button class="puce plus-rayon" data-act="nrayon">+ Rayon</button><button class="puce plus-rayon" data-act="nrayon" data-ailleurs="1">+ Autre magasin</button></div></section>';
    }
    rs.forEach(function (r) {
      if (ui.rayon !== 'tout' && ui.rayon !== r.id) return;
      var mine = ids.filter(function (id) { return (ok[cand[id].c] ? cand[id].c : 'autre') === r.id; });
      mine.sort(function (a, b) { return cand[a].n.localeCompare(cand[b].n, 'fr', { sensitivity: 'base' }); });
      if (!mine.length) {
        if (ui.rayon === r.id) h += titreRayon(r, 'a', null) + '<div class="rien">Rien ici pour l’instant : écris un produit ci-dessus pour l’ajouter.</div>';
        else if (r.perso) h += '<section class="rayon" style="--c:' + r.couleur + '">' + titreRayon(r, 'a', 0) + '</section>';
        return;
      }
      h += '<section class="rayon' + (rep['a:' + r.id] && ui.rayon === 'tout' ? ' ferme' : '') + '" style="--c:' + r.couleur + '">' + titreRayon(r, 'a', mine.length) + '<div class="corps"><div class="grille">' +
        mine.map(function (id) { return htmlTuile(id, cand[id], L); }).join('') + '</div></div></section>';
    });
    if (ui.org && ui.rayon === 'tout') {
      var ar = archives();
      h += '<section class="archives"><h2 class="rayon-titre">Archivés et masqués</h2>' + (ar.rs.length || ar.ps.length
        ? '<div class="puces wrap">' + ar.rs.map(function (r) { return '<button class="puce" data-act="rest-r" data-id="' + r.id + '">↺ Rayon masqué : ' + esc(r.nom) + '</button>'; }).join('') +
          ar.ps.map(function (id) { return '<button class="puce" data-act="rest-p" data-id="' + id + '">↺ ' + esc(L.items[id].n) + '</button>'; }).join('') + '</div>'
        : '<p class="petit">Rien d’archivé pour l’instant.</p>') + '</section>';
    }
    return h;
  }
  function coquilleAjout() {
    return '<div class="recherche"><div class="champ"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16L21 21"/></svg>' +
      '<input id="rech" type="text" inputmode="search" enterkeyhint="done" autocomplete="off" autocapitalize="sentences" placeholder="Chercher ou écrire un produit" value="' + esc(ui.rech) + '" aria-label="Chercher ou ajouter un produit">' +
      '<button id="rech-x" aria-label="Effacer"' + (ui.rech ? '' : ' hidden') + '><svg viewBox="0 0 24 24"><path d="M6 6L18 18M18 6L6 18"/></svg></button></div>' +
      '<div class="puces" id="puces"><button class="puce" data-act="rayon" data-c="tout" aria-pressed="' + (ui.rayon === 'tout') + '">Tout</button>' +
      rayonsActifs().map(function (r) { return '<button class="puce" data-act="rayon" data-c="' + r.id + '" aria-pressed="' + (ui.rayon === r.id) + '">' + esc(r.nom) + '</button>'; }).join('') +
      '<button class="puce plus-rayon" data-act="nrayon">+ Rayon</button><button class="puce plus-rayon" data-act="nrayon" data-ailleurs="1">+ Autre magasin</button></div></div>' +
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
    if (installable() || ordinateur()) h += '<section class="carte" style="--c:#2EE07A"><h2>' + (bureau ? 'Sur ton ordinateur' : 'Sur ton écran d\u2019accueil') + '</h2><p>' +
      (bureau ? 'Un vrai programme : sa propre fenêtre, une icône dans le menu Démarrer ou le Dock, et la même liste en direct que sur les téléphones.' : 'Une icône Ma Petite Liste, comme une vraie appli, qui marche même sans réseau.') +
      '</p><button class="btn" data-act="installer">' + (invite || !bureau ? 'Installer' : 'Comment faire') + '</button></section>';
    h += '<section class="carte" style="--c:#FF8A1F"><h2>Sauvegarde</h2><p>Garde une copie de « ' + esc(L.nom) + ' » (produits, recettes, tâches) dans un fichier. « Restaurer » remet ce qui manque, sans rien effacer.</p>' +
      '<button class="btn" data-act="sauvegarder">Sauvegarder ma liste</button><button class="btn clair" data-act="restaurer">Restaurer un fichier</button></section>';
    h += '<section class="carte" style="--c:#A6E22E"><h2>Comment ça marche</h2><p>Un petit tutoriel pour tout comprendre, en quelques écrans.</p><button class="btn clair" data-act="tuto">Revoir le tutoriel</button></section>';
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
      if (!$('#rech') || $('#puces').children.length !== rayonsActifs().length + 3) { var ancien = $('#rech') && document.activeElement === $('#rech'); main.innerHTML = coquilleAjout(); if (ancien) $('#rech').focus(); }
      $('#zone').innerHTML = zoneAjout();
      $('#rech-x').hidden = !ui.rech;
      document.querySelectorAll('#puces .puce').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.c === ui.rayon)); });
    } else if (ui.vue === 'recettes') {
      recettes.rendre(main);
    } else if (ui.vue === 'taches') {
      taches.rendre(main);
    } else if (ui.vue === 'partager') {
      var a = document.activeElement;
      if (a && a.id === 'nom-liste') return;       // on ne touche pas à la page pendant la frappe
      main.innerHTML = vuePartager();
    } else {
      var foc = document.activeElement && document.activeElement.id === 'rech-l', pos = foc ? document.activeElement.selectionStart : 0;
      main.innerHTML = vueListe();
      if (foc) { var il = $('#rech-l'); il.focus(); try { il.setSelectionRange(pos, pos); } catch (e) { /* sans effet */ } }
    }
  }
  function aller(v) {
    ui.vue = v; ui.creation = false; ui.org = false;
    if (v === 'recettes') recettes.ouvrir();
    if (v === 'taches') taches.ouvrir();
    if (v === 'partager') rapatrier(liste());
    if (v !== 'ajouter') { ui.rech = ''; ui.rayon = 'tout'; }
    ui.rechL = '';
    $('#vue').innerHTML = ''; rendre(); window.scrollTo(0, 0);
  }

  var recettes = window.Recettes({ SYNC: SYNC, api: api, liste: liste, sauver: sauver, rendre: function () { rendre(); }, horloge: horloge, toast: toast,
    esc: esc, norm: norm, slug: slug, candidats: function () { return candidats(true); }, rayons: rayonsActifs, rayon: rayon, ajouterIngredient: ajouterIngredient, vue: function () { return ui.vue; } });

  var agenda = null;
  var taches = window.Taches({ SYNC: SYNC, api: api, liste: liste, sauver: sauver, rendre: function () { rendre(); }, horloge: horloge, toast: toast, esc: esc, vue: function () { return ui.vue; },
    agenda: function () { return agenda; } });
  agenda = window.Agenda({ SYNC: SYNC, api: api, liste: liste, modifier: modifier, rendre: function () { rendre(); }, esc: esc, vue: function () { return ui.vue; },
    mode: function () { return taches.mode(); }, tachesDatees: function () { return taches.datees(); } });

  var tuto = window.Tuto({ installable: function () { return installable(); }, installer: function () { lancerInstallation(); } });
  window.MPL = { tuto: tuto.ouvrir };

  /* ---------- 4. Actions ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.dataset.act, id = b.dataset.id, L = liste();
    if (act.indexOf('rc-') === 0) { recettes.action(b); return; }
    if (act.indexOf('tc-') === 0) { taches.action(b); return; }
    if (act.indexOf('ag-') === 0) { agenda.action(b); return; }
    switch (act) {
      case 'coche': tic(); modifier(id, function (it) { it.d = !it.d; }); break;
      case 'plus': modifier(id, function (it) { it.q = Math.min(9999, arrondi(it.q + unite(it.u).pas)); }); break;
      case 'moins': modifier(id, function (it) { it.q = arrondi(it.q - unite(it.u).pas); if (it.q <= 0) { it.q = 0; it.d = false; it.m = ''; it.u = ''; } }); break;
      case 'qte': ouvrirQte(id); break;
      case 'sug': var cs = candidats()[id]; if (cs) { if (surListe(L.items[id])) toast('Déjà sur la liste'); else { tic(); ajouter(cs.n, cs.c, cs.p); toast('Ajouté : ' + cs.n); } } ui.rechL = ''; rendre(); break;
      case 'sauvegarder': sauvegarder(); break;
      case 'restaurer': $('#restaurer').click(); break;
      case 'sug-creer': ui.rech = ui.rechL.trim(); aller('ajouter'); ui.creation = true; rendre(); break;
      case 'vider':
        if (!window.confirm('Retirer de la liste ce qui est dans le caddie ?')) break;
        Object.keys(L.items).forEach(function (k) {
          var it = L.items[k];
          if (surListe(it) && it.d) modifier(k, function (x) { x.q = 0; x.d = false; x.m = ''; x.u = ''; x.b = Date.now(); x.k = (x.k || 0) + 1; });
        });
        toast('Caddie vidé'); break;
      case 'aller': aller(b.dataset.v); break;
      case 'tuile':
        tic();
        if (surListe(L.items[id])) { retirer(id); toast('Retiré : ' + cand[id].n); }
        else { ajouter(cand[id].n, cand[id].c, cand[id].p); toast('Ajouté : ' + cand[id].n); }
        break;
      case 'org': ui.org = !ui.org; rendre(); break;
      case 'arch-p':
        var np = cand[id];
        modifier(id, function (it) { if (!it.n) { it.n = np.n; it.c = np.c; it.p = np.p ? 1 : 0; } it.x = true; it.q = 0; it.d = false; it.m = ''; it.u = ''; });
        toast('Archivé : ' + np.n); break;
      case 'rest-p': modifier(id, function (it) { it.x = false; }); toast('Remis : ' + L.items[id].n); break;
      case 'arch-r':
        if (window.confirm('Masquer le rayon « ' + rayon(id).nom + ' » ? Il disparaît d’« Ajouter » (ce qui est déjà sur ta liste reste). Tu pourras le remettre.')) {
          modifier('cache~' + id, function (it) { it.z = 1; it.q = 0; }); if (ui.rayon === id) ui.rayon = 'tout'; rendre(); toast('Rayon masqué');
        }
        break;
      case 'rest-r': modifier('cache~' + id, function (it) { it.z = 0; }); toast('Rayon remis'); break;
      case 'haut': deplacerRayon(id, -1); break;
      case 'bas': deplacerRayon(id, 1); break;
      case 'rayon': ui.rayon = b.dataset.c; rendre(); window.scrollTo(0, 0); break;
      case 'creation': ui.creation = true; rendre(); break;
      case 'creer': creerProduit(b.dataset.c); break;
      case 'plier': rep[b.dataset.k] = rep[b.dataset.k] ? 0 : 1; if (!rep[b.dataset.k]) delete rep[b.dataset.k]; sauverRep(); rendre(); break;
      case 'toutplier':
        var cles = b.dataset.ids.split(',').map(function (x) { return b.dataset.v + ':' + x; });
        var tout = cles.every(function (k) { return rep[k]; });
        cles.forEach(function (k) { if (tout) delete rep[k]; else rep[k] = 1; });
        sauverRep(); rendre(); break;
      case 'nrayon':
        var ail = !!b.dataset.ailleurs;
        var rn = window.prompt(ail ? 'Nom du magasin ou du rayon « autre magasin » (ex. Pharmacie, Animalerie) ?' : 'Nom du nouveau rayon ?', ''); rn = rn ? rn.trim().replace(/\s+/g, ' ').slice(0, 30) : '';
        if (!rn) break;
        rn = rn.replace(/^./, function (c) { return c.toUpperCase(); });
        var dej = rayons().filter(function (r) { return norm(r.nom) === norm(rn); })[0];
        if (dej) { toast('« ' + dej.nom + ' » existe déjà'); if (ui.creation && ui.rech.trim()) creerProduit(dej.id); else { ui.rayon = dej.id; rendre(); } break; }
        var cle = 'rayon~' + slug(rn), nb = rayons().filter(function (r) { return r.perso; }).length;
        modifier(cle, function (it) { it.n = rn; it.r = 1; it.x = false; it.q = 0; it.col = ail ? '#9AA7A0' : COULEURS[nb % COULEURS.length]; it.o = Date.now(); if (ail) it.a = 1; });
        if (liste().items['ordre~rayons']) { var ords = rayons().map(function (r) { return r.id; }); modifier('ordre~rayons', function (it) { it.n = ''; it.l = ords; }); }
        toast('Rayon créé : ' + rn);
        if (ui.creation && ui.rech.trim()) creerProduit(cle); else { ui.rayon = cle; rendre(); }
        break;
      case 'suppr-rayon':
        if (window.confirm('Supprimer le rayon « ' + rayon(id).nom + ' » ? Ses produits passent dans « Autre ».')) {
          modifier(id, function (it) { it.x = true; }); ui.rayon = 'tout'; rendre(); toast('Rayon supprimé');
        }
        break;
      case 'envoyer':
        if (navigator.share) navigator.share({ title: 'Liste de courses : ' + L.nom, text: 'Rejoins notre liste de courses :', url: lienInvitation() }).catch(function () { /* annulé */ });
        else copier();
        break;
      case 'copier': copier(); break;
      case 'installer': lancerInstallation(); break;
      case 'tuto': tuto.ouvrir(); break;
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
  function creerProduit(c) {
    tic(); var nom = ui.rech.trim().replace(/^./, function (x) { return x.toUpperCase(); });
    ui.rech = ''; ui.creation = false; $('#rech').value = '';
    ajouter(nom, c, true); toast('Ajouté : ' + nom);
  }
  /* ---------- Quantité : nombre + unité ---------- */
  var dlgQte = $('#quantite'), qd = null;
  function ouvrirQte(id) {
    var it = liste().items[id]; if (!it) return;
    qd = { id: id, q: it.q, u: it.u || '' }; rendreQte(); if (!dlgQte.open) dlgQte.showModal();
    var i = $('#qte-val'); if (i) { i.focus(); i.select(); }
  }
  function rendreQte() {
    var it = liste().items[qd.id];
    dlgQte.innerHTML = '<div class="f-corps"><div class="f-haut"><span class="f-ou">' + esc(it.n) + '</span>' +
      '<button type="button" class="f-fermer" data-qa="fermer" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6L18 18M18 6L6 18"/></svg></button></div>' +
      '<div class="qte-grand"><button data-qa="moins" aria-label="Moins">−</button>' +
      '<input id="qte-val" type="text" inputmode="decimal" autocomplete="off" value="' + fmtNb(qd.q) + '" aria-label="Quantité">' +
      '<button data-qa="plus" aria-label="Plus">+</button></div>' +
      '<div class="puces wrap">' + UNITES.map(function (x) { return '<button class="puce" data-qa="u" data-u="' + x.u + '" aria-pressed="' + (x.u === qd.u) + '">' + x.l + '</button>'; }).join('') + '</div>' +
      '<button class="btn plein" data-qa="ok">OK</button></div>';
  }
  function lireQte() {
    var i = $('#qte-val'); if (!i) return;
    var n = parseFloat(String(i.value).replace(',', '.')); if (n > 0) qd.q = Math.min(9999, arrondi(n));
  }
  dlgQte.addEventListener('click', function (e) {
    if (e.target === dlgQte) return dlgQte.close();
    var b = e.target.closest('[data-qa]'); if (!b || !qd) return;
    lireQte(); var a = b.dataset.qa;
    if (a === 'fermer') return dlgQte.close();
    if (a === 'plus') qd.q = Math.min(9999, arrondi(qd.q + unite(qd.u).pas));
    else if (a === 'moins') qd.q = Math.max(unite(qd.u).pas, arrondi(qd.q - unite(qd.u).pas));
    else if (a === 'u') { var pre = unite(qd.u); qd.u = b.dataset.u; if (qd.q === pre.def || qd.q === 1) qd.q = unite(qd.u).def; }
    else if (a === 'ok') {
      var d = qd; dlgQte.close();
      modifier(d.id, function (it) { it.q = d.q > 0 ? d.q : 1; it.u = d.u; });
      return;
    }
    rendreQte();
  });
  dlgQte.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'qte-val') { e.preventDefault(); dlgQte.querySelector('[data-qa=ok]').click(); } });
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('qte-n')) { e.preventDefault(); e.target.click(); } });

  /* ---------- Recherche depuis « Ma liste » ---------- */
  function suggestionsListe() {
    var q = norm(ui.rechL); if (!q) return '';
    var L = liste(), c = candidats(), ids = Object.keys(c).filter(function (id) { return norm(c[id].n).indexOf(q) >= 0; });
    ids.sort(function (a, b) {
      var A = norm(c[a].n).indexOf(q) === 0 ? 0 : 1, B = norm(c[b].n).indexOf(q) === 0 ? 0 : 1;
      return A - B || c[a].n.localeCompare(c[b].n, 'fr');
    });
    var h = ids.slice(0, 8).map(function (id) {
      var r = rayon(c[id].c), sur = surListe(L.items[id]);
      return '<button class="sug' + (sur ? ' sur' : '') + '" style="--c:' + r.couleur + '" data-act="sug" data-id="' + id + '"><span>' + esc(c[id].n) + '</span><em>' + (sur ? 'déjà sur la liste' : esc(r.nom)) + '</em></button>';
    }).join('');
    if (!c[slug(ui.rechL)]) h += '<button class="sug creer-l" data-act="sug-creer"><span>+ Créer « ' + esc(ui.rechL.trim()) + ' »</span><em>choisir le rayon</em></button>';
    return h;
  }
  function majSuggestions() { var z = $('#sug'); if (z) z.innerHTML = suggestionsListe(); var x = $('#rech-lx'); if (x) x.hidden = !ui.rechL; }

  /* ---------- Sauvegarde dans un fichier ---------- */
  // Recettes et tâches ne sont lues qu'à l'ouverture de leur onglet : on les rapatrie avant de sauvegarder ou de restaurer
  function rapatrier(L) {
    if (!SYNC) return Promise.resolve();
    function un(suffixe, champ, sale) {
      return api('lire', { p_id: L.id + suffixe }).then(function (rem) {
        L[champ] = L[champ] || {}; L[sale] = L[sale] || {};
        Object.keys(rem || {}).forEach(function (k) {
          var r = rem[k]; if (r && typeof r.t === 'number' && (!L[champ][k] || r.t > L[champ][k].t)) { L[champ][k] = r; delete L[sale][k]; }
        });
        sauver();
      }).catch(function () { /* hors ligne : on garde ce que le téléphone connaît */ });
    }
    return Promise.all([un('-recettes', 'rec', 'rsale'), un('-taches', 'tac', 'tsale')]);
  }
  function sauvegarder() {
    var L = liste(), items = {};
    Object.keys(L.items).forEach(function (k) { if (k !== 'agenda~') items[k] = L.items[k]; });   // l'adresse secrète de l'agenda reste hors du fichier
    var jour = new Date().toISOString().slice(0, 10);
    var nom = 'ma-petite-liste-' + (slug(L.nom) || 'courses') + '-' + jour + '.json';
    var texte = JSON.stringify({ format: 'ma-petite-liste', version: 1, date: jour, nom: L.nom, items: items, rec: L.rec || {}, tac: L.tac || {} });
    var fichier = null; try { fichier = new File([texte], nom, { type: 'application/json' }); } catch (e) { /* vieux navigateur */ }
    if (!bureau && fichier && navigator.canShare && navigator.canShare({ files: [fichier] })) {
      navigator.share({ files: [fichier] }).catch(function (e) { if (e && e.name !== 'AbortError') telecharger(texte, nom); });
    } else telecharger(texte, nom);
  }
  function telecharger(texte, nom) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], { type: 'application/json' })); a.download = nom;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
    toast('Sauvegarde créée');
  }
  // Le fichier vient de l'extérieur : on ne garde que des entrées bien formées
  function entreesSures(o) {
    var r = {};
    Object.keys(o && typeof o === 'object' ? o : {}).slice(0, 3000).forEach(function (k) {
      var x = o[k];
      if (!/^[a-z0-9_~-]{1,80}$/i.test(k) || k === '__proto__' || k === 'agenda~' || !x || typeof x !== 'object') return;
      if (x.col && !/^#[0-9a-f]{6}$/i.test(x.col)) delete x.col;
      if (x.src && !/^https?:\/\//i.test(x.src)) x.src = '';
      if (x.c && !/^[a-z0-9_~-]{1,80}$/i.test(x.c)) x.c = 'autre';
      if (x.q !== undefined) x.q = Math.max(0, Math.min(9999, Number(x.q) || 0));
      r[k] = x;
    });
    return r;
  }
  function restaurer(texte) {
    var d; try { d = JSON.parse(texte); } catch (e) { d = null; }
    if (!d || d.format !== 'ma-petite-liste') { toast('Ce fichier n’est pas une sauvegarde'); return; }
    var L = liste();
    if (!window.confirm('Remettre dans « ' + L.nom + ' » ce qui manque, d’après la sauvegarde « ' + String(d.nom || '').slice(0, 40) + ' » du ' + String(d.date || '?').slice(0, 10) + ' ? Rien ne sera effacé.')) return;
    rapatrier(L).then(function () {
      var n = 0;
      [['items', 'sale'], ['rec', 'rsale'], ['tac', 'tsale']].forEach(function (c) {
        var champ = c[0], src = entreesSures(d[champ]); L[champ] = L[champ] || {}; L[c[1]] = L[c[1]] || {};
        Object.keys(src).forEach(function (k) {
          var s = src[k], cur = L[champ][k];
          if (cur && !(cur.x && !s.x) && !(champ === 'items' && !(cur.q > 0) && s.q > 0)) return;
          s.t = horloge(); L[champ][k] = s; L[c[1]][k] = 1; n++;
        });
      });
      sauver(); rendre(); pousserBientot(); window.dispatchEvent(new Event('online'));   // envoie aussi recettes et tâches
      toast(n ? n + (n > 1 ? ' éléments remis' : ' élément remis') : 'Rien ne manquait');
    });
  }
  $('#restaurer').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    if (f.size > 3000000) { toast('Fichier trop gros'); } else { var l = new FileReader(); l.onload = function () { restaurer(String(l.result)); }; l.readAsText(f); }
    e.target.value = '';
  });

  function copier() {
    var t = lienInvitation();
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Lien copié'); }, function () {
      var i = $('#lien'); if (i) { i.select(); toast('Sélectionné : copie-le'); }
    });
  }
  document.addEventListener('input', function (e) {
    if (e.target.id === 'rech-l') { ui.rechL = e.target.value; majSuggestions(); return; }
    if (e.target.id !== 'rech') return;
    ui.rech = e.target.value; ui.creation = false; rendre();
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.id === 'rech-l' && e.key === 'Enter') {
      e.preventDefault(); var ql = norm(ui.rechL); if (!ql) return;
      var cl = candidats(), ex = cl[slug(ui.rechL)], il = Object.keys(cl).filter(function (id) { return norm(cl[id].n).indexOf(ql) >= 0; });
      var idl = ex ? slug(ui.rechL) : (il.length === 1 ? il[0] : null);
      if (idl) { if (!surListe(liste().items[idl])) { ajouter(cl[idl].n, cl[idl].c, cl[idl].p); toast('Ajouté : ' + cl[idl].n); } else toast('Déjà sur la liste'); ui.rechL = ''; rendre(); }
      else { var bs = document.querySelector('[data-act="sug-creer"]'); if (bs) bs.click(); }
      return;
    }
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
    if (e.target.closest('#rech-lx')) { ui.rechL = ''; var il2 = $('#rech-l'); il2.value = ''; majSuggestions(); il2.focus(); }
    if (e.target.closest('#aide')) tuto.ouvrir();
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
    S.listes = S.listes.filter(function (x) { return x === ex || Object.keys(x.items).length > 0 || Object.keys(x.rec || {}).length > 0; });   // la liste vide du premier lancement disparaît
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
  var bureau = !estIOS && !/Android|Mobi/i.test(UA);
  // Ordinateur avec un navigateur (et pas l'app Mac, dont l'identifiant n'a ni Safari ni Chrome) : on propose toujours l'installation
  function ordinateur() { return bureau && /^https?:$/.test(location.protocol) && !estInstallee() && /Chrome|Edg\/|Safari|Firefox/.test(UA); }
  function estInstallee() { return !!window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
  function installable() { return /^https?:$/.test(location.protocol) && !estInstallee() && (estIOS || !!invite || navigator.maxTouchPoints > 0); }
  function majBoutonInstaller() { btnInstaller.hidden = !installable(); if (ui.vue === 'liste' || ui.vue === 'partager') rendre(); }
  function bandeauInstallation() {
    var vu = +localStorage.getItem('shopping-bandeau') || 0;
    if (!installable() || Date.now() - vu < 7 * 864e5) return '';
    return '<div class="bandeau-install"><div><b>Mets Ma Petite Liste sur ton écran d\u2019accueil</b><span>Une icône, un toucher : la liste est toujours sur toi.</span></div>' +
      '<button class="btn" data-act="installer">Installer</button><button class="x" data-act="plus-tard" aria-label="Plus tard">×</button></div>';
  }
  function lancerInstallation() {
    if (invite) { var i = invite; invite = null; i.prompt(); i.userChoice.then(majBoutonInstaller, majBoutonInstaller); return; }
    guideInstallation();
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); invite = e; majBoutonInstaller(); });
  window.addEventListener('appinstalled', function () { invite = null; majBoutonInstaller(); toast('Installée : cherche l\u2019icône Ma Petite Liste'); });
  btnInstaller.addEventListener('click', lancerInstallation);
  function guideInstallation() {
    localStorage.setItem('shopping-guide-vu', '1');
    var autreAppli = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|LinkedInApp|Twitter|GSA\//i.test(UA);
    var etapes = bureau ? [
      'Ouvre ce lien dans <b>Edge</b> ou <b>Chrome</b> (sur Mac : <b>Safari</b> convient aussi).',
      'Clique sur l\u2019icône <b>Installer</b> à droite de la barre d\u2019adresse (un écran avec une flèche). Sinon : menu <b>⋯</b> ou <b>⋮</b>, puis <b>« Applications »</b> et <b>« Installer »</b> (Safari : menu <b>Fichier</b>, <b>« Ajouter au Dock »</b>).',
      'Confirme. Ma Petite Liste s\u2019ouvre dans sa propre fenêtre ; retrouve-la dans le menu <b>Démarrer</b> (Windows) ou le <b>Dock</b>. Tu peux l\u2019épingler à la barre des tâches.'
    ] : estIOS ? [
      'Ouvre le lien dans <b>Safari</b>. Pas dans Messages, WhatsApp ou Mail : ces apps ouvrent le lien dans une mini-fenêtre sans l\u2019option.',
      'Touche <b>Partager</b> <i class="partager-ico"></i> ' + (estIPad ? 'en haut' : 'en bas') + ' de l\u2019écran.',
      'Touche <b>« Sur l\u2019écran d\u2019accueil »</b> (si tu ne le vois pas : <b>« Afficher plus »</b> d\u2019abord).',
      'Touche <b>« Ajouter »</b> en haut à droite. L\u2019icône Ma Petite Liste apparaît sur ton écran.'
    ] : [
      'Ouvre le lien dans <b>Chrome</b>. Pas dans WhatsApp, Messages ou Gmail : ces apps ouvrent le lien dans une mini-fenêtre sans l\u2019option.',
      'Touche le menu <b>⋮</b> en haut à droite (Samsung Internet : le menu <b>≡</b> en bas).',
      'Touche <b>« Installer l\u2019application »</b> ou <b>« Ajouter à l\u2019écran d\u2019accueil »</b>.',
      'Confirme : l\u2019icône Ma Petite Liste apparaît sur ton écran.'
    ];
    // Le lien est donné dans l'étape 1 avec un bouton Copier (on le colle dans Safari / Chrome). Il garde la liste en cours dans l'adresse.
    var lienApp = location.origin + location.pathname + (location.hash || '');
    etapes[0] += '<div class="lien-copie"><code>' + esc(location.origin + location.pathname) + '</code><button type="button" data-i="copier" data-lien="' + esc(lienApp) + '">Copier le lien</button></div>';
    dlgInstall.innerHTML = '<div class="f-corps"><div class="f-haut"><span class="f-ou">Installer l\u2019app</span>' +
      '<button type="button" class="f-fermer" data-i="fermer" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6L18 18M18 6L6 18"/></svg></button></div>' +
      '<h2 class="f-titre" id="installation-titre">Ma Petite Liste sur ton écran d\u2019accueil</h2>' +
      '<ol class="etapes">' + etapes.map(function (t, k) { return '<li><span>' + (k + 1) + '</span><div>' + t + '</div></li>'; }).join('') + '</ol>' +
      (autreAppli ? '<p class="note">Ce lien s\u2019est ouvert dans une autre app (Messenger, Instagram…) : touche d\u2019abord <b>« Ouvrir dans ' + (estIOS ? 'Safari' : 'Chrome') + ' »</b> (menu ⋯ ou ⋮), puis refais ces gestes.</p>' : '') +
      '<p class="note">Une fois installée, l\u2019app s\u2019ouvre en plein écran et marche même sans réseau.</p>' +
      (estIOS && !estIPad ? '<div class="fleche-bas" aria-hidden="true">↓</div>' : '') + '</div>';
    dlgInstall.showModal();
  }
  function copierRepli(t) {
    var x = document.createElement('textarea'); x.value = t; x.style.position = 'fixed'; x.style.opacity = '0';
    document.body.appendChild(x); x.select(); try { document.execCommand('copy'); } catch (e) { /* sans effet */ } x.remove();
  }
  dlgInstall.addEventListener('click', function (e) {
    var cp = e.target.closest('[data-i="copier"]');
    if (cp) {
      var ok = function () { cp.textContent = 'Lien copié ✓'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cp.dataset.lien).then(ok, function () { copierRepli(cp.dataset.lien); ok(); });
      else { copierRepli(cp.dataset.lien); ok(); }
      return;
    }
    if (e.target === dlgInstall || e.target.closest('[data-i="fermer"]')) dlgInstall.close();
  });
  btnInstaller.hidden = !installable();
  // iPhone : le guide s'ouvre tout seul la première fois (Apple ne permet pas mieux)
  // Première visite : le tutoriel s'ouvre d'abord (sa dernière page propose l'installation). Sinon, iPhone : le guide d'installation, une fois.
  if (!tuto.vu()) setTimeout(tuto.ouvrir, 700);
  else if (estIOS && installable() && !localStorage.getItem('shopping-guide-vu')) setTimeout(guideInstallation, 900);

  if (!rejoindre()) { majAdresse(); rendre(); cycle(); }
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0 && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* l'app marche quand même, sans mode hors ligne */ });
    // Mise à jour automatique : au retour dans l'appli (et 4 s après l'ouverture), on compare avec la version en ligne.
    var maVersion = (document.querySelector('meta[name=version]') || {}).content, majEnCours = false;
    function appliquerMaj() {
      if (majEnCours) return; majEnCours = true;
      var recharger = function () { location.reload(); };
      navigator.serviceWorker.addEventListener('controllerchange', recharger);
      navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update(); }).catch(function () { /* sans effet */ });
      setTimeout(recharger, 6000);
    }
    function enSaisie() {
      var e = document.activeElement;
      return !!(e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) || !!document.querySelector('dialog[open]');
    }
    function verifierVersion() {
      if (!maVersion || maVersion === 'dev' || majEnCours || !navigator.onLine) return;
      fetch('version.txt?' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
        t = t.trim(); if (!t || t === maVersion || t.length > 60) return;
        // Une seule tentative automatique par version : pas de rechargements en boucle si la mise à jour échoue (réseau faible)
        var deja = null; try { deja = sessionStorage.getItem('maj-tentee'); } catch (e) { deja = t; }
        if (!enSaisie() && deja !== t) { try { sessionStorage.setItem('maj-tentee', t); } catch (e) { /* sans effet */ } appliquerMaj(); return; }
        if (document.getElementById('maj')) return;
        var b = document.createElement('button'); b.id = 'maj'; b.className = 'bandeau-maj'; b.textContent = 'Nouvelle version : toucher pour mettre à jour';
        b.addEventListener('click', appliquerMaj); document.body.appendChild(b);
      }).catch(function () { /* hors ligne : on réessaiera */ });
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) verifierVersion(); });
    setTimeout(verifierVersion, 4000);
  }
})();
