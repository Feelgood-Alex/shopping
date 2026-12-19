/* Feel Good : Ma Petite Liste. Onglet « Tâches » : à faire à plusieurs (colis, cantine, rdv à prendre…).
   Tâche = { n titre, w qui s'en occupe, e échéance 'AAAA-MM-JJ' (ou ''), f faite, x supprimée, t date de modif }.
   Les personnes proposées sont gardées dans la tâche spéciale « pers~ » (champ l = prénoms).
   Synchronisées à part (ligne « <id>-taches »), comme les recettes : la liste de courses est relue toutes les 3 s, les tâches non. */
window.Taches = function (app) {
  'use strict';
  var esc = app.esc, $ = function (s) { return document.querySelector(s); };
  var v = { mode: 'taches', qui: 'tous', nv: { n: '', w: '', e: '' } };

  function donnees() { var L = app.liste(); L.tac = L.tac || {}; L.tsale = L.tsale || {}; return L; }

  /* ---------- Synchro ---------- */
  var enVol = false;
  function synchro() {
    if (!app.SYNC || enVol || document.hidden) return;
    enVol = true;
    var L = donnees(), ids = Object.keys(L.tsale), envoi = {}, vers = {}, p;
    ids.forEach(function (id) { envoi[id] = L.tac[id]; vers[id] = L.tac[id].t; });
    p = ids.length ? app.api('fusionner', { p_id: L.id + '-taches', p_items: envoi }) : app.api('lire', { p_id: L.id + '-taches' });
    p.then(function (rem) {
      var change = false;
      ids.forEach(function (id) { if (L.tac[id] && L.tac[id].t === vers[id]) delete L.tsale[id]; });
      Object.keys(rem || {}).forEach(function (id) {
        var r = rem[id];
        if (r && typeof r.t === 'number' && (!L.tac[id] || r.t > L.tac[id].t)) { L.tac[id] = r; delete L.tsale[id]; change = true; }
      });
      app.sauver(); if (change) app.rendre();
    }).catch(function () { /* hors ligne : on réessaiera */ }).then(function () { enVol = false; });
  }
  setInterval(function () { if (app.vue() === 'taches' || Object.keys(donnees().tsale).length) synchro(); }, 8000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && app.vue() === 'taches') synchro(); });
  window.addEventListener('online', synchro);
  function enregistrer(id, fn) {
    var L = donnees(), r = L.tac[id] || { n: '', w: '', e: '', f: 0 };
    fn(r); r.t = app.horloge(); L.tac[id] = r; L.tsale[id] = 1; app.sauver(); synchro(); app.rendre();
  }

  /* ---------- Dates ---------- */
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function aujourdhui() { return iso(new Date()); }
  function jours(e) { var a = new Date(e + 'T12:00:00'), b = new Date(aujourdhui() + 'T12:00:00'); return Math.round((a - b) / 86400000); }
  var JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'], MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function libelle(e) {
    var n = jours(e), d = new Date(e + 'T12:00:00');
    if (n === 0) return ['Aujourd’hui', 'auj']; if (n === 1) return ['Demain', 'dem']; if (n === -1) return ['Hier', 'retard'];
    var t = JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
    return [n < 0 ? 'En retard : ' + t : t, n < 0 ? 'retard' : ''];
  }
  // Lien « Google Agenda » : ouvre un évènement tout prêt (c'est Google Agenda qui fait ensuite le rappel)
  function lienAgenda(r) {
    var d = new Date(r.e + 'T12:00:00'), f = new Date(d.getTime() + 86400000);
    function j(x) { return iso(x).replace(/-/g, ''); }
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(r.n) + '&dates=' + j(d) + '/' + j(f) +
      (r.w ? '&details=' + encodeURIComponent('À faire par : ' + r.w) : '');
  }

  /* ---------- Écran ---------- */
  function personnes() {
    var L = donnees(), p = L.tac['pers~'], l = (p && p.l) ? p.l.slice() : [];
    Object.keys(L.tac).forEach(function (i) { var w = L.tac[i].w; if (w && l.indexOf(w) < 0) l.push(w); });
    return l;
  }
  function ligne(i, r) {
    var lab = r.e ? libelle(r.e) : null;
    return '<div class="tache' + (r.f ? ' fait' : '') + '"><button class="coche" data-act="tc-coche" data-id="' + i + '" aria-label="' + (r.f ? 'Remettre à faire' : 'Marquer comme fait') + '" aria-pressed="' + !!r.f + '">' +
      '<svg viewBox="0 0 24 24"><path d="M5 12.5L10 17.5L19 7"/></svg></button>' +
      '<div class="tc-corps"><div class="tc-n">' + esc(r.n) + '</div><div class="tc-m">' +
      (r.w ? '<span class="qui">' + esc(r.w) + '</span>' : '') + (lab ? '<span class="date ' + lab[1] + '">' + esc(lab[0]) + '</span>' : '') +
      (lab && !r.f ? '<a class="agenda" href="' + lienAgenda(r) + '" target="_blank" rel="noopener">+ Google Agenda</a>' : '') + '</div></div>' +
      '<button class="tc-x" data-act="tc-suppr" data-id="' + i + '" aria-label="Supprimer">×</button></div>';
  }
  function segment() {
    return '<div class="seg" role="tablist"><button data-act="tc-mode" data-m="taches" aria-pressed="' + (v.mode === 'taches') + '">À faire</button>' +
      '<button data-act="tc-mode" data-m="agenda" aria-pressed="' + (v.mode === 'agenda') + '">Agenda</button></div>';
  }
  function dessiner(main) {
    if (v.mode === 'agenda') {
      var ag = $('#ag');
      if (!ag) { main.innerHTML = segment() + '<div id="ag"></div>'; ag = $('#ag'); }
      app.agenda().rendre(ag); return;
    }
    var L = donnees(), pers = personnes();
    var ids = Object.keys(L.tac).filter(function (i) { var r = L.tac[i]; return i !== 'pers~' && !r.x; });
    if (v.qui !== 'tous' && v.qui !== 'fait' && pers.indexOf(v.qui) < 0) v.qui = 'tous';
    var a = document.activeElement; if (a && (a.id === 'tc-n' || a.id === 'tc-e')) return;
    var h = segment() + '<form class="tc-neuf" id="tc-form" autocomplete="off"><input id="tc-n" type="text" enterkeyhint="done" maxlength="80" value="' + esc(v.nv.n) + '" placeholder="Une chose à faire : colis, cantine…" aria-label="Nouvelle tâche">' +
      '<div class="tc-opts"><label>Qui ?<select id="tc-w"><option value="">Tout le monde</option>' + pers.map(function (p) { return '<option' + (v.nv.w === p ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') +
      '<option value="+">+ Nouvelle personne…</option></select></label><label>Pour quand ?<input id="tc-e" type="date" value="' + esc(v.nv.e) + '"></label></div>' +
      '<button class="btn plein" type="submit">+ Ajouter la tâche</button></form>';
    h += '<div class="puces">' + [['tous', 'À faire']].concat(pers.map(function (p) { return [p, p]; })).concat([['fait', 'Fait']]).map(function (c) {
      return '<button class="puce" data-act="tc-qui" data-q="' + esc(c[0]) + '" aria-pressed="' + (v.qui === c[0]) + '">' + esc(c[1]) + '</button>'; }).join('') + '</div>';
    var liste = ids.filter(function (i) {
      var r = L.tac[i];
      if (v.qui === 'fait') return !!r.f;
      return !r.f && (v.qui === 'tous' || r.w === v.qui || !r.w);
    });
    liste.sort(function (x, y) {
      var a = L.tac[x], b = L.tac[y];
      if (v.qui === 'fait') return b.t - a.t;
      return (a.e || '9999').localeCompare(b.e || '9999') || a.t - b.t;
    });
    if (!liste.length) h += '<div class="vide"><h2>' + (v.qui === 'fait' ? 'Rien de fait pour l’instant' : 'Rien à faire') + '</h2>' + (v.qui === 'fait' ? '' : '<p>Colis à aller chercher, cantine à payer, rendez-vous à prendre…<br>Ajoute-le ci-dessus : l’autre le voit tout de suite.</p>') + '</div>';
    else h += liste.map(function (i) { return ligne(i, L.tac[i]); }).join('');
    if (v.qui === 'fait' && liste.length) h += '<button class="btn clair" data-act="tc-vider" style="margin-top:12px">Effacer les tâches faites</button>';
    main.innerHTML = h;
  }

  function action(b) {
    var a = b.dataset.act.slice(3), id = b.dataset.id, L = donnees();
    if (a === 'mode') { v.mode = b.dataset.m; $('#vue').innerHTML = ''; if (v.mode === 'agenda') app.agenda().ouvrir(); app.rendre(); }
    else if (a === 'qui') { v.qui = b.dataset.q; app.rendre(); }
    else if (a === 'coche') enregistrer(id, function (r) { r.f = r.f ? 0 : 1; });
    else if (a === 'suppr') { if (window.confirm('Supprimer « ' + L.tac[id].n + ' » ?')) enregistrer(id, function (r) { r.x = 1; }); }
    else if (a === 'vider') {
      if (!window.confirm('Effacer toutes les tâches faites ?')) return;
      Object.keys(L.tac).forEach(function (i) { if (i !== 'pers~' && L.tac[i].f && !L.tac[i].x) enregistrer(i, function (r) { r.x = 1; }); });
    }
  }
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'tc-form') return;
    e.preventDefault();
    var n = $('#tc-n').value.trim().replace(/\s+/g, ' '); if (!n) { $('#tc-n').focus(); return; }
    var w = $('#tc-w').value, ee = $('#tc-e').value;
    if (w === '+') { app.toast('Choisis d’abord une personne'); return; }
    var id = 't' + app.horloge().toString(36);
    v.nv = { n: '', w: w, e: '' }; $('#tc-n').blur();
    enregistrer(id, function (r) { r.n = n.replace(/^./, function (c) { return c.toUpperCase(); }); r.w = w; r.e = ee; r.f = 0; });
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'tc-n') v.nv.n = e.target.value; });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'tc-w') {
      if (e.target.value === '+') {
        var nom = window.prompt('Prénom de la personne ?', ''); nom = nom ? nom.trim().replace(/\s+/g, ' ').slice(0, 20) : '';
        if (nom) {
          nom = nom.replace(/^./, function (c) { return c.toUpperCase(); });
          var pers = personnes(); if (pers.indexOf(nom) < 0) pers.push(nom);
          v.nv.w = nom;
          enregistrer('pers~', function (r) { r.n = ''; r.l = pers; r.x = 0; });
        } else v.nv.w = '';
        app.rendre();
      } else v.nv.w = e.target.value;
    } else if (e.target.id === 'tc-e') v.nv.e = e.target.value;
  });

  return {
    rendre: dessiner, action: action,
    ouvrir: function () { v.qui = 'tous'; synchro(); if (v.mode === 'agenda') app.agenda().ouvrir(); },
    mode: function () { return v.mode; },
    datees: function () { var L = donnees(); return Object.keys(L.tac).filter(function (i) { var r = L.tac[i]; return i !== 'pers~' && !r.x && !r.f && r.e; }).map(function (i) { return L.tac[i]; }); },
    // nombre de tâches à faire, pour la pastille de l'onglet
    nb: function () { var L = donnees(); return Object.keys(L.tac).filter(function (i) { var r = L.tac[i]; return i !== 'pers~' && !r.x && !r.f && r.e && jours(r.e) <= 0; }).length; }
  };
};
