/* Feel Good : Ma Petite Liste. Onglet « Recettes » : ajouter (photo, lien, main), ranger par catégorie, envoyer les ingrédients sur la liste.
   Règle : on ne devine jamais. Ce qui est illisible ou absent est demandé à la personne.
   Recette = { n titre, cat, pers, ing:[lignes], prep, src, t date de modif, x supprimée }.
   Les recettes d'une liste sont synchronisées à part (ligne « <id>-recettes ») : la liste est relue toutes les 3 s, les recettes non. */
window.Recettes = function (app) {
  'use strict';
  var CATS = [['entree', 'Entrée', '#2EE07A'], ['plat', 'Plat', '#FF8A1F'], ['dessert', 'Dessert', '#FFB020'],
    ['apero', 'Apéro', '#F59F00'], ['petitdej', 'Petit-déj', '#A6E22E'], ['autre', 'Autre', '#7FA08C']];
  var OCR = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  var esc = app.esc, $ = function (s) { return document.querySelector(s); };
  var v = { ecran: 'liste', cat: 'tout', id: null, f: null, choix: {}, occupe: '', msg: '' };

  function cat(c) { return CATS.filter(function (x) { return x[0] === c; })[0] || CATS[5]; }
  function donnees() { var L = app.liste(); L.rec = L.rec || {}; L.rsale = L.rsale || {}; return L; }
  function montrer(ecran) { v.ecran = ecran; dessiner($('#vue'), true); window.scrollTo(0, 0); }

  /* ---------- Synchro ---------- */
  var enVol = false;
  function synchro() {
    if (!app.SYNC || enVol || document.hidden) return;
    enVol = true;
    var L = donnees(), ids = Object.keys(L.rsale), envoi = {}, vers = {}, p;
    ids.forEach(function (id) { envoi[id] = L.rec[id]; vers[id] = L.rec[id].t; });
    p = ids.length ? app.api('fusionner', { p_id: L.id + '-recettes', p_items: envoi }) : app.api('lire', { p_id: L.id + '-recettes' });
    p.then(function (rem) {
      var change = false;
      ids.forEach(function (id) { if (L.rec[id] && L.rec[id].t === vers[id]) delete L.rsale[id]; });
      Object.keys(rem || {}).forEach(function (id) {
        var r = rem[id];
        if (r && typeof r.t === 'number' && (!L.rec[id] || r.t > L.rec[id].t)) { L.rec[id] = r; delete L.rsale[id]; change = true; }
      });
      app.sauver(); if (change) app.rendre();
    }).catch(function () { /* hors ligne : on réessaiera */ }).then(function () { enVol = false; });
  }
  setInterval(function () { if (app.vue() === 'recettes' || Object.keys(donnees().rsale).length) synchro(); }, 10000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && app.vue() === 'recettes') synchro(); });
  window.addEventListener('online', synchro);
  function enregistrerRec(id, r) {
    var L = donnees(); r.t = app.horloge(); L.rec[id] = r; L.rsale[id] = 1; app.sauver(); synchro();
  }

  /* ---------- Ingrédient -> produit de la liste ---------- */
  // Correspondance exacte uniquement (au singulier/pluriel près) : sinon le produit garde son nom et la personne choisit le rayon.
  function cle(s) { return app.norm(String(s).replace(/œ/gi, 'oe')).split(' ').map(function (m) { return m.length > 2 ? m.replace(/[sx]$/, '') : m; }).join(' '); }
  var QTE = /^((?:\d+(?:\s*[.,\/]\s*\d+)?|[½¼¾])(?:\s*(?:kg|mg|g|cl|ml|dl|l)(?![a-zà-ÿ])|\s*(?:cuill[eè]res?|cuil\.|c\.)\s*(?:à|a)\s*(?:soupe|café|cafe|s\.|c\.)|\s*c\.?à\.?[sc]\.?|\s+(?:pincées?|sachets?|tranches?|gousses?|brins?|boîtes?|pots?|verres?|tasses?|feuilles?|bottes?|briques?)(?![a-zà-ÿ]))?)\s*(?:(?:de|des)\s+|d['’]\s*)?(.+)$/i;
  function analyser(ligne, cand) {
    var t = String(ligne).trim().replace(/^[-•*·]\s*/, ''), m = QTE.exec(t), mention = m ? m[1].trim() : '', nom = (m ? m[2] : t).trim();
    var k = cle(nom), id = Object.keys(cand).filter(function (i) { return cle(cand[i].n) === k; })[0];
    if (id) return { id: id, n: cand[id].n, c: cand[id].c, p: cand[id].p, m: mention, connu: true };
    nom = nom.replace(/^./, function (c) { return c.toUpperCase(); });
    return { id: app.slug(nom.replace(/œ/gi, 'oe')), n: nom, c: 'autre', p: 1, m: mention, connu: false };
  }

  /* ---------- Écrans ---------- */
  function vueListe() {
    var L = donnees(), ids = Object.keys(L.rec).filter(function (i) { return !L.rec[i].x; });
    ids.sort(function (a, b) { return L.rec[a].n.localeCompare(L.rec[b].n, 'fr'); });
    var h = '<button class="btn plein rc-neuf" data-act="rc-nouvelle">+ Ajouter une recette</button>';
    if (!ids.length) return h + '<div class="vide"><h2>Pas encore de recette</h2><p>Depuis une photo, un lien Marmiton ou à la main.<br>Ses ingrédients iront sur la liste de courses.</p></div>';
    h += '<div class="puces">' + [['tout', 'Tout']].concat(CATS).map(function (c) {
      return '<button class="puce" data-act="rc-filtre" data-c="' + c[0] + '" aria-pressed="' + (v.cat === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>';
    var vus = 0;
    CATS.forEach(function (c) {
      if (v.cat !== 'tout' && v.cat !== c[0]) return;
      var mine = ids.filter(function (i) { return cat(L.rec[i].cat)[0] === c[0]; });
      if (!mine.length) return;
      vus += mine.length;
      h += '<section class="rayon" style="--c:' + c[2] + '"><h2 class="rayon-titre rc-titre">' + c[1] + '</h2>' + mine.map(function (i) {
        var r = L.rec[i];
        return '<button class="rc-carte" data-act="rc-ouvrir" data-id="' + i + '"><b>' + esc(r.n) + '</b><span>' + r.ing.length + ' ingrédients' + (r.pers ? ' · ' + esc(r.pers) : '') + '</span></button>';
      }).join('') + '</section>';
    });
    return h + (vus ? '' : '<div class="rien">Aucune recette dans cette catégorie.</div>');
  }

  function entete(titre) { return '<div class="rc-haut"><button class="rc-retour" data-act="rc-retour">‹ Recettes</button></div><h2 class="rc-h">' + titre + '</h2>'; }
  function vueNouvelle() {
    if (v.occupe) return entete('Un instant') + '<div class="rien" id="rc-occupe">' + esc(v.occupe) + '</div>';
    return entete('Nouvelle recette') + (v.msg ? '<p class="rc-msg" role="alert">' + esc(v.msg) + '</p>' : '') +
      '<section class="carte" style="--c:#FF8A1F"><h2>Depuis un lien</h2><p>Marmiton (bouton Partager, puis Copier le lien), 750g, CuisineAZ…</p>' +
      '<input class="lien" id="rc-url" type="url" inputmode="url" placeholder="Colle le lien ici" aria-label="Lien de la recette"><button class="btn" data-act="rc-url">Lire la recette</button></section>' +
      '<section class="carte" style="--c:#A6E22E"><h2>Depuis du texte copié</h2><p>Un site bloque le lien ? Sur la page, sélectionne la recette, copie-la, puis colle-la ici.</p>' +
      '<textarea class="rc-champ" id="rc-texte" rows="5" placeholder="Colle le texte de la recette ici" aria-label="Texte de la recette"></textarea><button class="btn" data-act="rc-texte">Lire le texte</button></section>' +
      '<section class="carte" style="--c:#FFB020"><h2>Depuis une photo</h2><p>Cadre seulement la liste des ingrédients, bien à plat et bien éclairée. La préparation se photographie ensuite.</p>' +
      '<label class="btn rc-photo">Photo des ingrédients<input type="file" accept="image/*" data-photo="ing"></label></section>' +
      '<section class="carte" style="--c:#2EE07A"><h2>À la main</h2><button class="btn clair" data-act="rc-main">Écrire la recette</button></section>';
  }

  function manques() {
    var f = v.f, m = [];
    if (!f.titre.trim()) m.push('le titre');
    if (!f.cat) m.push('la catégorie');
    if (!f.lignes.some(function (l) { return l.t.trim(); })) m.push('les ingrédients');
    var d = f.lignes.filter(function (l) { return l.doute && l.t.trim(); }).length;
    if (d) m.push(d + (d > 1 ? ' lignes à vérifier' : ' ligne à vérifier'));
    return m;
  }
  function vueForm() {
    var f = v.f, m = manques();
    return '<div id="rc-form">' + entete(v.id ? 'Modifier' : 'Vérifie la recette') +
      (v.msg ? '<p class="rc-msg" role="alert">' + esc(v.msg) + '</p>' : '') +
      '<label class="rc-label" for="rc-titre">Titre</label><input class="rc-champ" id="rc-titre" data-f="titre" value="' + esc(f.titre) + '" maxlength="90">' +
      '<div class="rc-label">Catégorie</div><div class="puces rc-cats">' + CATS.map(function (c) {
        return '<button class="puce" data-act="rc-cat" data-c="' + c[0] + '" aria-pressed="' + (f.cat === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      '<label class="rc-label" for="rc-pers">Pour combien (facultatif)</label><input class="rc-champ" id="rc-pers" data-f="pers" value="' + esc(f.pers) + '" maxlength="30" placeholder="4 personnes">' +
      '<div class="rc-label">Ingrédients, un par ligne</div>' + f.lignes.map(function (l, k) {
        return '<div class="rc-ligne' + (l.doute ? ' doute' : '') + '"><input data-ligne="' + k + '" value="' + esc(l.t) + '" aria-label="Ingrédient ' + (k + 1) + '">' +
          (l.doute ? '<button class="ok" data-act="rc-ok" data-k="' + k + '" aria-label="La ligne est juste">✓</button>' : '') +
          '<button data-act="rc-oter" data-k="' + k + '" aria-label="Retirer la ligne">×</button></div>' + (l.doute ? '<div class="rc-note">Mal lu : corrige, ou touche ✓ si c’est juste.</div>' : '');
      }).join('') +
      '<button class="btn clair" data-act="rc-plusligne">+ Ligne</button>' +
      '<label class="rc-label" for="rc-prep">Préparation (facultatif)</label><textarea class="rc-champ" id="rc-prep" data-f="prep" rows="7">' + esc(f.prep) + '</textarea>' +
      '<label class="btn clair rc-photo">Photo de la préparation<input type="file" accept="image/*" data-photo="prep"></label>' +
      (v.occupe ? '<p class="rc-msg" id="rc-occupe">' + esc(v.occupe) + '</p>' : '') +
      '<p class="rc-msg" id="rc-manque"' + (m.length ? '' : ' hidden') + '>Il manque : ' + m.join(', ') + '.</p>' +
      '<button class="btn plein" data-act="rc-enregistrer">Enregistrer</button></div>';
  }

  function vueDetail() {
    var r = donnees().rec[v.id];
    if (!r || r.x) { v.ecran = 'liste'; return vueListe(); }
    var cand = app.candidats(), rayons = app.rayons(), n = 0;
    var lignes = r.ing.map(function (t, k) {
      var a = analyser(t, cand), ch = v.choix[k] || (v.choix[k] = { oui: true, c: a.c });
      if (ch.oui) n++;
      return '<div class="rc-ing' + (ch.oui ? '' : ' non') + '"><label><input type="checkbox" data-coche="' + k + '"' + (ch.oui ? ' checked' : '') + '><span>' + esc(t) + '</span></label>' +
        (a.connu ? '<small>→ ' + esc(a.n) + ' · ' + esc(app.rayon(a.c).nom) + '</small>'
          : '<small>→ ' + esc(a.n) + ' · <select data-rayon="' + k + '" aria-label="Rayon de ' + esc(a.n) + '">' + rayons.map(function (y) {
            return '<option value="' + y.id + '"' + (y.id === ch.c ? ' selected' : '') + '>' + esc(y.nom) + '</option>'; }).join('') + '</select></small>') + '</div>';
    }).join('');
    return entete(esc(r.n)) + '<p class="petit">' + cat(r.cat)[1] + (r.pers ? ' · ' + esc(r.pers) : '') +
      (/^https:\/\//.test(r.src || '') ? ' · <a href="' + esc(r.src) + '" target="_blank" rel="noopener">voir la page d’origine</a>' : '') + '</p>' +
      '<div class="rc-label">Ingrédients : décoche ce que tu as déjà</div>' + lignes +
      '<button class="btn plein" data-act="rc-courses"' + (n ? '' : ' disabled') + '>Ajouter ' + n + ' à la liste de courses</button>' +
      (r.prep ? '<div class="rc-label">Préparation</div><div class="rc-prep">' + esc(r.prep) + '</div>' : '') +
      '<button class="btn clair" data-act="rc-modifier">Modifier</button><button class="btn clair" data-act="rc-supprimer">Supprimer</button>';
  }

  function dessiner(main, force) {
    if (app.vue() !== 'recettes') return;
    // on ne redessine pas pendant que la personne écrit ou choisit
    if (!force && ((v.ecran === 'form' && $('#rc-form')) || (v.ecran === 'nouvelle' && $('#rc-url')) || (document.activeElement && document.activeElement.tagName === 'SELECT'))) return;
    main.innerHTML = v.ecran === 'form' ? vueForm() : v.ecran === 'detail' ? vueDetail() : v.ecran === 'nouvelle' ? vueNouvelle() : vueListe();
  }

  /* ---------- Ajouter : à la main, par lien, par photo ---------- */
  function formulaire(o, msg) {
    v.f = { titre: o.titre || '', cat: o.cat || '', pers: o.pers || '', prep: o.prep || '', src: o.src || '', lignes: (o.lignes && o.lignes.length ? o.lignes : [{ t: '' }]) };
    v.msg = msg || ''; v.occupe = ''; montrer('form');
  }
  function texte(s) { var t = document.createElement('textarea'); t.innerHTML = String(s == null ? '' : s).replace(/<[^>]*>/g, ' '); return t.value.replace(/\s+/g, ' ').trim(); }
  function chercherRecette(o) {
    if (!o || typeof o !== 'object') return null;
    if ([].concat(o['@type']).indexOf('Recipe') >= 0) return o;
    var k = Array.isArray(o) ? o : [].concat(o['@graph'] || [], o.mainEntity || []);
    for (var i = 0; i < k.length; i++) { var r = chercherRecette(k[i]); if (r) return r; }
    return null;
  }
  function etapes(x) {
    if (!x) return [];
    if (typeof x === 'string') return [texte(x)];
    if (Array.isArray(x)) return x.reduce(function (a, y) { return a.concat(etapes(y)); }, []);
    return x.itemListElement ? etapes(x.itemListElement) : [texte(x.text || x.name)];
  }
  function lireLien(saisie) {
    var m = /https?:\/\/\S+/.exec(saisie || '');
    if (!m) { v.msg = 'Colle un lien qui commence par https://'; return montrer('nouvelle'); }
    var url = m[0].replace(/^http:/, 'https:'), L = app.liste();
    v.id = null; v.msg = ''; v.occupe = 'Je lis la page…'; montrer('nouvelle');
    app.api('fusionner', { p_id: L.id, p_items: {} }).then(function () { return app.api('recette_lire', { p_id: L.id, p_url: url }); }).then(function (rep) {
      if (rep.erreur === 'site') return formulaire({ src: url }, 'Ce lien ne peut pas être lu. Copie l’adresse complète de la page (https://…), ou écris la recette.');
      if (rep.erreur === 'page') return formulaire({ src: url }, 'Ce site refuse la lecture automatique de ses pages (c’est le cas de certains blogs). Copie le texte de la recette et colle-le dans « Depuis du texte copié », ou prends une photo : le lien est gardé.');
      var r = null;
      (rep.blocs || []).some(function (b) { try { r = chercherRecette(JSON.parse(b.replace(/[\u0000-\u001f]+/g, ' '))); } catch (e) { /* bloc illisible */ } return !!r; });
      if (!r) return formulaire({ src: url }, 'Je n’ai pas trouvé de recette sur cette page. Vérifie le lien, ou complète à la main.');
      var c = app.norm([].concat(r.recipeCategory || '').join(' ')), pers = texte([].concat(r.recipeYield || '').pop());
      formulaire({
        src: url, titre: texte(r.name), pers: /^\d+$/.test(pers) ? pers + ' parts' : pers,
        cat: /dessert/.test(c) ? 'dessert' : /entree/.test(c) ? 'entree' : /aperitif|amuse/.test(c) ? 'apero' : /petit dej/.test(c) ? 'petitdej' : /plat/.test(c) ? 'plat' : '',
        lignes: [].concat(r.recipeIngredient || []).map(function (i) { return { t: texte(i) }; }),
        prep: etapes(r.recipeInstructions).filter(Boolean).join('\n\n')
      });
    }).catch(function () { v.occupe = ''; v.msg = 'Impossible de lire le lien (pas de réseau ?). Réessaie, ou écris la recette.'; montrer('nouvelle'); });
  }

  // Texte collé : « Ingrédients » ouvre la liste, « Préparation / Étapes » ouvre les étapes. Rien n'est deviné : tout est relu dans le formulaire.
  function lireTexte(brut) {
    var l = String(brut || '').replace(/\r/g, '').split('\n').map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    if (!l.length) { v.msg = 'Colle d’abord le texte de la recette.'; return montrer('nouvelle'); }
    var iIng = -1, iPrep = -1;
    l.forEach(function (x, i) {
      var n = app.norm(x.replace(/[:：]$/, ''));
      if (iIng < 0 && /^ingredients?( .{0,25})?$/.test(n)) iIng = i;
      else if (iIng >= 0 && iPrep < 0 && /^(preparation|etapes?|instructions?|la recette|deroulement|realisation|methode)( .{0,25})?$/.test(n)) iPrep = i;
    });
    var titre = '', ing, prep = '';
    if (iIng >= 0) {
      if (iIng > 0 && l[0].length < 90) titre = l[0];
      ing = l.slice(iIng + 1, iPrep >= 0 ? iPrep : l.length);
      if (iPrep >= 0) prep = l.slice(iPrep + 1).join('\n\n');
    } else { ing = l; }
    var lignes = ing.map(function (x) { return { t: x.replace(/^[\s•▢☐□*·–—-]+/, '').trim(), doute: iIng < 0 }; }).filter(function (x) { return x.t; });
    v.id = null;
    formulaire({ titre: titre, lignes: lignes, prep: prep }, iIng < 0
      ? 'Je n’ai pas trouvé le mot « Ingrédients » : tout le texte est dans les ingrédients. Trie les lignes, retire ce qui n’en est pas, puis écris ou colle la préparation.'
      : 'Relis tout : titre, ingrédients et préparation viennent du texte collé. Choisis la catégorie.');
  }
  function chargerOCR() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise(function (ok, non) { var s = document.createElement('script'); s.src = OCR; s.onload = ok; s.onerror = non; document.head.appendChild(s); });
  }
  function reduire(fichier) {
    return new Promise(function (ok, non) {
      var img = new Image(), u = URL.createObjectURL(fichier);
      img.onload = function () {
        var k = Math.min(1, 2200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c);
      };
      img.onerror = non; img.src = u;
    });
  }
  function avancer(msg) { v.occupe = msg; var e = $('#rc-occupe'); if (e) e.textContent = msg; }
  function lirePhoto(fichier, quoi) {
    var worker;
    v.msg = ''; v.occupe = 'Lecture de la photo… (la première fois, c’est un peu long)'; montrer(quoi === 'ing' ? 'nouvelle' : 'form');
    chargerOCR().then(function () {
      return window.Tesseract.createWorker('fra', 1, { logger: function (p) { if (p.status === 'recognizing text') avancer('Lecture de la photo… ' + Math.round(p.progress * 100) + ' %'); } });
    }).then(function (w) { worker = w; return reduire(fichier); }).then(function (img) { return worker.recognize(img); }).then(function (res) {
      worker.terminate();
      var d = res.data, lignes = (d.lines || []).map(function (l) {
        var t = l.text.replace(/\s+/g, ' ').trim();
        return { t: t, doute: l.confidence < 80 || /[|_~^{}<>\\=#]/.test(t) || (l.words || []).some(function (w) { return w.confidence < 65; }) };
      }).filter(function (l) { return /[a-z0-9à-ÿ]{2}/i.test(l.t); });
      v.occupe = '';
      var illisible = !lignes.length || d.confidence < 40;
      var msg = illisible ? 'La photo n’est pas lisible. Reprends-la (de face, sans ombre) ou écris le texte.' : 'Relis tout avant d’enregistrer : la lecture peut se tromper, même sur les lignes non signalées.';
      if (quoi === 'ing') { v.id = null; formulaire({ lignes: illisible ? [] : lignes }, msg); return; }
      if (!illisible) v.f.prep = (v.f.prep ? v.f.prep + '\n\n' : '') + d.text.trim();
      v.msg = msg; montrer('form');
    }).catch(function () {
      if (worker) worker.terminate();
      v.occupe = ''; v.msg = 'La lecture de la photo n’a pas marché (réseau nécessaire). Réessaie, ou écris la recette.';
      montrer(quoi === 'ing' ? 'nouvelle' : 'form');
    });
  }

  /* ---------- Actions ---------- */
  function action(b) {
    var act = b.dataset.act.slice(3), k = +b.dataset.k, L = donnees(), r = L.rec[v.id];
    switch (act) {
      case 'nouvelle': v.msg = ''; v.occupe = ''; montrer('nouvelle'); break;
      case 'retour': v.msg = ''; v.occupe = ''; montrer('liste'); break;
      case 'filtre': v.cat = b.dataset.c; dessiner($('#vue'), true); break;
      case 'ouvrir': v.id = b.dataset.id; v.choix = {}; montrer('detail'); break;
      case 'main': v.id = null; formulaire({}); break;
      case 'url': lireLien($('#rc-url').value); break;
      case 'texte': lireTexte($('#rc-texte').value); break;
      case 'cat': v.f.cat = b.dataset.c; redessiner(); break;
      case 'ok': v.f.lignes[k].doute = false; redessiner(); break;
      case 'oter': v.f.lignes.splice(k, 1); redessiner(); break;
      case 'plusligne': v.f.lignes.push({ t: '' }); redessiner(); var i = document.querySelectorAll('[data-ligne]'); i[i.length - 1].focus(); break;
      case 'enregistrer':
        var m = manques(); if (m.length) { app.toast('Il manque : ' + m[0]); break; }
        var f = v.f, id = v.id || 'r' + app.horloge().toString(36) + Math.random().toString(36).slice(2, 6);
        enregistrerRec(id, { n: f.titre.trim(), cat: f.cat, pers: f.pers.trim(), prep: f.prep.trim(), src: f.src,
          ing: f.lignes.map(function (l) { return l.t.trim(); }).filter(Boolean) });
        v.id = id; v.choix = {}; v.msg = ''; montrer('detail'); app.toast('Recette enregistrée'); break;
      case 'modifier': formulaire({ titre: r.n, cat: r.cat, pers: r.pers, prep: r.prep, src: r.src, lignes: r.ing.map(function (t) { return { t: t }; }) }); break;
      case 'supprimer':
        if (window.confirm('Supprimer la recette « ' + r.n + ' » pour tout le monde ?')) {
          enregistrerRec(v.id, { n: r.n, cat: r.cat, ing: [], x: true }); montrer('liste'); app.toast('Recette supprimée');
        }
        break;
      case 'courses':
        var cand = app.candidats(), n = 0;
        var envoi = r.ing.map(function (t, j) { var a = analyser(t, cand); if (!a.connu && v.choix[j]) a.c = v.choix[j].c; return v.choix[j] && v.choix[j].oui ? a : null; }).filter(Boolean);
        envoi.forEach(function (a) { if (a.id) { app.ajouterIngredient(a); n++; } });
        app.toast(n + (n > 1 ? ' ingrédients ajoutés' : ' ingrédient ajouté')); break;
    }
  }
  function redessiner() { var y = window.scrollY; dessiner($('#vue'), true); window.scrollTo(0, y); }

  document.addEventListener('input', function (e) {
    var t = e.target; if (!v.f || v.ecran !== 'form') return;
    if (t.dataset.f) v.f[t.dataset.f] = t.value;
    else if (t.dataset.ligne != null) {
      var l = v.f.lignes[+t.dataset.ligne]; l.t = t.value;
      if (l.doute) { l.doute = false; var bloc = t.parentNode; bloc.classList.remove('doute'); var o = bloc.querySelector('.ok'); if (o) o.remove(); if (bloc.nextElementSibling && bloc.nextElementSibling.className === 'rc-note') bloc.nextElementSibling.remove(); }
    } else return;
    var m = manques(), z = $('#rc-manque'); z.hidden = !m.length; z.textContent = 'Il manque : ' + m.join(', ') + '.';
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.photo && t.files && t.files[0]) lirePhoto(t.files[0], t.dataset.photo);
    else if (t.dataset.coche != null) { v.choix[+t.dataset.coche].oui = t.checked; redessiner(); }
    else if (t.dataset.rayon != null) v.choix[+t.dataset.rayon].c = t.value;
  });

  return {
    rendre: dessiner,
    action: action,
    ouvrir: function () { v.ecran = 'liste'; v.msg = ''; v.occupe = ''; synchro(); }
  };
};
