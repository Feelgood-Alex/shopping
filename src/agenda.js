/* Feel Good : Ma Petite Liste. « Agenda » (dans l'onglet Tâches) : lit un Google Agenda partagé, sans rien écrire dedans.
   Principe : on colle l'adresse secrète iCal du calendrier ; la fonction Supabase agenda_lire va la chercher (le navigateur ne peut pas),
   puis ce fichier décode les rendez-vous (répétitions simples comprises) et les affiche jour par jour, avec les tâches datées.
   L'adresse est gardée dans la liste (clé « agenda~ », champ u), donc partagée avec les autres personnes de la liste. */
window.Agenda = function (app) {
  'use strict';
  var esc = app.esc, $ = function (s) { return document.querySelector(s); };
  var JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'], MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var JOURS_ICS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  var NB_JOURS = 30;
  var v = { evs: [], maj: 0, occupe: false, err: '', guide: false, essai: '' };
  var URL_OK = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[A-Za-z0-9%._@-]+\/(private-[a-f0-9]+|public)\/basic\.ics$/;

  function lien() { var it = app.liste().items['agenda~']; return it && it.u && !it.x ? it.u : ''; }
  function cleCache() { return 'shopping-agenda-' + app.liste().id; }
  try { var c = JSON.parse(localStorage.getItem(cleCache()) || 'null'); if (c) { v.evs = c.evs || []; v.maj = c.maj || 0; } } catch (e) { /* sans cache */ }

  /* ---------- Dates ---------- */
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function jour0(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function ajJ(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function diffJ(a, b) { return Math.round((jour0(a) - jour0(b)) / 86400000); }
  function libelleJour(e) {
    var d = new Date(e + 'T12:00:00'), n = diffJ(d, new Date());
    if (n === 0) return 'Aujourd’hui'; if (n === 1) return 'Demain';
    return JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
  }

  /* ---------- Lecture du fichier iCal ---------- */
  function valeurDate(val, params) {
    // retourne { d: Date locale (début), jour: bool }
    var m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(val);
    if (!m) return null;
    if (m[4] == null) return { d: new Date(+m[1], +m[2] - 1, +m[3]), jour: true };
    if (m[7]) return { d: new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))), jour: false };
    return { d: new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)), jour: false };   // heure du calendrier = heure d'ici (fuseau d'ici supposé)
  }
  function lireEvenements(ics) {
    var texte = String(ics).replace(/\r/g, '').replace(/\n[ \t]/g, ''), blocs = texte.split('BEGIN:VEVENT').slice(1), evs = [];
    blocs.forEach(function (b) {
      b = b.split('END:VEVENT')[0];
      var e = { ex: {}, rec: null };
      b.split('\n').forEach(function (ligne) {
        var i = ligne.indexOf(':'); if (i < 1) return;
        var tete = ligne.slice(0, i).split(';'), nom = tete[0].toUpperCase(), val = ligne.slice(i + 1);
        if (nom === 'SUMMARY') e.titre = val.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
        else if (nom === 'LOCATION') e.lieu = val.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
        else if (nom === 'UID') e.uid = val;
        else if (nom === 'STATUS') e.statut = val;
        else if (nom === 'DTSTART') e.deb = valeurDate(val);
        else if (nom === 'DTEND') e.fin = valeurDate(val);
        else if (nom === 'RRULE') e.rrule = val;
        else if (nom === 'RECURRENCE-ID') e.rec = valeurDate(val);
        else if (nom === 'EXDATE') val.split(',').forEach(function (x) { var d = valeurDate(x); if (d) e.ex[iso(d.d)] = 1; });
      });
      if (e.deb && e.statut !== 'CANCELLED') evs.push(e);
    });
    return evs;
  }
  function regle(r) {
    var o = {}; String(r || '').split(';').forEach(function (p) { var k = p.split('='); o[k[0]] = k[1]; });
    o.INTERVAL = Math.max(1, +o.INTERVAL || 1); o.COUNT = +o.COUNT || 0;
    o.until = o.UNTIL ? valeurDate(o.UNTIL.replace(/Z$/, '')) : null;
    o.jours = o.BYDAY ? o.BYDAY.split(',') : null;
    return o;
  }
  function correspond(o, deb, d) {
    var n = diffJ(d, deb), jj = JOURS_ICS[d.getDay()];
    if (o.FREQ === 'DAILY') return n % o.INTERVAL === 0;
    if (o.FREQ === 'WEEKLY') {
      var sem = Math.floor((n + ((deb.getDay() + 6) % 7)) / 7);                // semaines depuis la semaine du début (lundi)
      var jours = o.jours ? o.jours.map(function (x) { return x.slice(-2); }) : [JOURS_ICS[deb.getDay()]];
      return sem % o.INTERVAL === 0 && jours.indexOf(jj) >= 0;
    }
    if (o.FREQ === 'MONTHLY') {
      var mois = (d.getFullYear() - deb.getFullYear()) * 12 + d.getMonth() - deb.getMonth();
      if (mois < 0 || mois % o.INTERVAL) return false;
      if (o.jours) {
        var rang = Math.ceil(d.getDate() / 7), dernier = d.getDate() + 7 > new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        return o.jours.some(function (x) { var p = /^(-?\d)?([A-Z]{2})$/.exec(x); return p && p[2] === jj && (!p[1] || (+p[1] === -1 ? dernier : +p[1] === rang)); });
      }
      if (o.BYMONTHDAY) return o.BYMONTHDAY.split(',').indexOf(String(d.getDate())) >= 0;
      return d.getDate() === deb.getDate();
    }
    if (o.FREQ === 'YEARLY') return d.getMonth() === deb.getMonth() && d.getDate() === deb.getDate() && (d.getFullYear() - deb.getFullYear()) % o.INTERVAL === 0;
    return false;
  }
  function etendre(evs, debut, fin) {
    var out = [], remplace = {};
    evs.forEach(function (e) { if (e.rec && e.uid) remplace[e.uid + '|' + iso(e.rec.d)] = 1; });
    function ajouter(e, d0) {
      var h = e.deb.jour ? '' : ('0' + e.deb.d.getHours()).slice(-2) + ':' + ('0' + e.deb.d.getMinutes()).slice(-2);
      var hf = (e.fin && !e.fin.jour && !e.deb.jour) ? ('0' + e.fin.d.getHours()).slice(-2) + ':' + ('0' + e.fin.d.getMinutes()).slice(-2) : '';
      var nbj = e.fin ? Math.max(1, diffJ(e.fin.d, e.deb.d) - (e.deb.jour && e.fin.jour ? 0 : 0)) : 1;
      // évènement sur plusieurs jours : un exemplaire par jour (la fin d'un « toute la journée » est exclusive)
      var dernier = e.deb.jour ? nbj - 1 : (e.fin && e.fin.d.getHours() + e.fin.d.getMinutes() === 0 ? Math.max(0, diffJ(e.fin.d, e.deb.d) - 1) : Math.max(0, diffJ(e.fin ? e.fin.d : e.deb.d, e.deb.d)));
      for (var k = 0; k <= Math.min(dernier, 14); k++) {
        var j = ajJ(d0, k); if (j < debut || j > fin) continue;
        out.push({ e: iso(j), h: k ? '' : h, hf: k ? '' : hf, jour: e.deb.jour || k > 0, s: e.titre || '(sans titre)', l: e.lieu || '' });
      }
    }
    evs.forEach(function (e) {
      if (!e.rrule) { ajouter(e, jour0(e.deb.d)); return; }
      var o = regle(e.rrule), deb = jour0(e.deb.d), compte = 0, depart = o.COUNT ? deb : (deb > debut ? deb : debut);
      if (!o.COUNT && deb < debut) depart = ajJ(debut, -14);                     // pour les évènements qui débordent sur plusieurs jours
      if (depart < deb) depart = deb;
      for (var d = depart, g = 0; d <= fin && g < 20000; d = ajJ(d, 1), g++) {
        if (o.until && d > o.until.d) break;
        if (!correspond(o, deb, d)) continue;
        if (o.COUNT && ++compte > o.COUNT) break;
        var cle = iso(d);
        if (e.ex[cle] || (e.uid && remplace[e.uid + '|' + cle])) continue;
        // l'heure de début est celle du premier exemplaire
        var copie = { deb: { d: new Date(d.getFullYear(), d.getMonth(), d.getDate(), e.deb.d.getHours(), e.deb.d.getMinutes()), jour: e.deb.jour },
          fin: e.fin ? { d: new Date(d.getTime() + (e.fin.d - e.deb.d)), jour: e.fin.jour } : null, titre: e.titre, lieu: e.lieu };
        ajouter(copie, d);
      }
    });
    out.sort(function (a, b) { return a.e.localeCompare(b.e) || (a.jour ? 0 : 1) - (b.jour ? 0 : 1) || a.h.localeCompare(b.h); });
    return out;
  }

  /* ---------- Chargement ---------- */
  function charger(force) {
    var u = lien(); if (!u || !app.SYNC || v.occupe) return;
    if (!force && Date.now() - v.maj < 120000) return;
    v.occupe = true; v.err = ''; app.rendre();
    return app.api('agenda_lire', { p_id: app.liste().id, p_url: u }).then(function (r) {
      if (r && r.erreur) { v.err = r.erreur === 'adresse' ? 'Cette adresse n’est pas reconnue : copie-la de nouveau depuis Google Agenda.' : 'Google n’a pas répondu avec ce calendrier. L’adresse est peut-être périmée : recopie-la.'; return; }
      var debut = jour0(new Date()), fin = ajJ(debut, NB_JOURS);
      v.evs = etendre(lireEvenements(r.ics || ''), debut, fin); v.maj = Date.now();
      try { localStorage.setItem(cleCache(), JSON.stringify({ evs: v.evs, maj: v.maj })); } catch (e) { /* sans effet */ }
    }).catch(function () { v.err = 'Pas de réseau : voici le dernier agenda reçu.'; }).then(function () { v.occupe = false; app.rendre(); });
  }
  setInterval(function () { if (app.vue() === 'taches' && app.mode() === 'agenda' && !document.hidden) charger(false); }, 60000);

  /* ---------- Écran ---------- */
  var COUL = ['#2EE07A', '#FFB020', '#FF8A1F', '#14B88A', '#A6E22E', '#F59F00', '#51CF66'];
  function couleur(nom) { var h = 0; for (var i = 0; i < nom.length; i++) h = (h * 31 + nom.charCodeAt(i)) % 997; return COUL[h % COUL.length]; }
  function titre(s) {
    var m = /^([^:]{2,14})\s*:\s*(.+)$/.exec(s);       // « Léo : dentiste » -> pastille Léo + « dentiste »
    return m ? '<span class="ag-qui" style="background:' + couleur(m[1].trim().toLowerCase()) + '">' + esc(m[1].trim()) + '</span>' + esc(m[2]) : esc(s);
  }
  function guide() {
    var ex = lien();
    return '<section class="carte ag-guide" style="--c:#14B88A"><h2>Relier Google Agenda</h2>' +
      '<p>L’appli <b>lit</b> votre agenda de famille et l’affiche ici, avec les tâches datées. Elle n’y écrit rien : on ajoute les rendez-vous dans Google Agenda comme d’habitude. À faire <b>une seule fois</b>, sur un <b>ordinateur</b> (l’adresse ne se trouve pas dans l’appli Google Agenda du téléphone).</p>' +
      '<ol class="etapes ag-etapes">' +
      '<li><span>1</span><div>Va sur <b>calendar.google.com</b>. À gauche, à côté de « Autres agendas », clique sur <b>+</b> puis <b>« Créer un agenda »</b>. Nomme-le <b>Famille</b>.</div></li>' +
      '<li><span>2</span><div>Ouvre les <b>réglages</b> de cet agenda (⋮ à côté de son nom, puis « Paramètres et partage »). Dans <b>« Partager avec des personnes »</b>, ajoute la personne de la famille, avec le droit <b>« Apporter des modifications »</b>.</div></li>' +
      '<li><span>3</span><div>Chacun ajoute ses rendez-vous dans <b>Famille</b>. Astuce : écris le prénom au début du titre, par exemple <b>« Léo : dentiste »</b>. Il apparaît alors en pastille de couleur dans l’appli.</div></li>' +
      '<li><span>4</span><div>Toujours dans les réglages de <b>Famille</b>, descends jusqu’à <b>« Intégrer l’agenda »</b> et copie l’<b>« Adresse secrète au format iCal »</b> (elle commence par <i>https://calendar.google.com/calendar/ical/</i>).</div></li>' +
      '<li><span>5</span><div>Colle-la ici. Tous ceux qui ont cette liste verront l’agenda : un seul collage suffit.</div></li></ol>' +
      '<form id="ag-form" autocomplete="off"><input id="ag-url" type="url" inputmode="url" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" value="' + esc(v.essai) + '" aria-label="Adresse secrète iCal">' +
      '<button class="btn plein" type="submit"' + (v.occupe ? ' disabled' : '') + '>' + (v.occupe ? 'Vérification…' : 'Relier l’agenda') + '</button></form>' +
      (v.err ? '<p class="rc-msg">' + esc(v.err) + '</p>' : '') +
      '<p class="petit" style="margin-top:10px">Cette adresse est <b>secrète</b> : qui la possède peut lire l’agenda. Ne la publie pas. Si elle fuite, dans les mêmes réglages Google, « Réinitialiser » l’adresse, puis recolle la nouvelle ici.</p>' +
      (ex ? '<button class="btn clair" data-act="ag-delier">Délier l’agenda</button>' : '') + '</section>';
  }
  function dessiner(zone) {
    var a = document.activeElement; if (a && a.id === 'ag-url') return;
    if (!lien() || v.guide) { zone.innerHTML = guide() + (lien() ? '<button class="btn clair" data-act="ag-retour" style="margin-top:10px">Retour à l’agenda</button>' : ''); return; }
    if (!app.SYNC) { zone.innerHTML = '<div class="vide"><h2>Agenda indisponible</h2><p>La synchronisation n’est pas branchée sur cet appareil.</p></div>'; return; }
    var evs = v.evs.slice(), pas = {};
    (app.tachesDatees ? app.tachesDatees() : []).forEach(function (t) {
      var j = t.e; if (diffJ(new Date(j + 'T12:00:00'), new Date()) < 0 || diffJ(new Date(j + 'T12:00:00'), new Date()) > NB_JOURS) return;
      evs.push({ e: j, h: '', jour: true, s: t.n, l: '', tache: true, qui: t.w });
    });
    evs.sort(function (x, y) { return x.e.localeCompare(y.e) || (x.tache ? 1 : 0) - (y.tache ? 1 : 0) || (x.jour ? 0 : 1) - (y.jour ? 0 : 1) || x.h.localeCompare(y.h); });
    var h = '<div class="ag-haut"><a class="btn plein" href="https://calendar.google.com/calendar/render?action=TEMPLATE" target="_blank" rel="noopener">+ Rendez-vous</a>' +
      '<button class="btn clair" data-act="ag-maj"' + (v.occupe ? ' disabled' : '') + '>' + (v.occupe ? 'Mise à jour…' : '↻ Actualiser') + '</button></div>';
    if (v.err) h += '<p class="rc-msg">' + esc(v.err) + '</p>';
    if (!evs.length) h += '<div class="vide"><h2>' + (v.maj ? 'Rien de prévu' : 'Lecture de l’agenda…') + '</h2>' + (v.maj ? '<p>Aucun rendez-vous dans les ' + NB_JOURS + ' prochains jours.</p>' : '') + '</div>';
    var jour = '';
    evs.forEach(function (e) {
      if (e.e !== jour) { jour = e.e; h += '<h2 class="ag-jour' + (diffJ(new Date(jour + 'T12:00:00'), new Date()) === 0 ? ' auj' : '') + '">' + libelleJour(jour) + '</h2>'; }
      h += '<div class="ag-ev' + (e.tache ? ' tache-ag' : '') + '"><div class="ag-h">' + (e.tache ? '✓' : e.h ? e.h + (e.hf ? '<small>' + e.hf + '</small>' : '') : '<small>Journée</small>') + '</div>' +
        '<div class="ag-t">' + (e.tache ? (e.qui ? '<span class="ag-qui" style="background:' + couleur(e.qui.toLowerCase()) + '">' + esc(e.qui) + '</span>' : '') + esc(e.s) : titre(e.s)) +
        (e.l ? '<small>' + esc(e.l) + '</small>' : '') + '</div></div>';
    });
    h += '<p class="petit" style="margin-top:14px">' + (v.maj ? 'Mis à jour à ' + ('0' + new Date(v.maj).getHours()).slice(-2) + ':' + ('0' + new Date(v.maj).getMinutes()).slice(-2) + '. ' : '') + 'Google peut avoir quelques minutes de retard. <button class="lien-bouton" data-act="ag-regl">Réglages</button></p>';
    zone.innerHTML = h;
  }

  function action(b) {
    var a = b.dataset.act.slice(3);
    if (a === 'maj') charger(true);
    else if (a === 'regl') { v.guide = true; app.rendre(); }
    else if (a === 'retour') { v.guide = false; app.rendre(); }
    else if (a === 'delier') {
      if (!window.confirm('Délier l’agenda ? Il ne s’affichera plus ici pour personne. Ton Google Agenda n’est pas touché.')) return;
      app.modifier('agenda~', function (it) { it.n = ''; it.u = ''; it.x = 1; }); v.evs = []; v.maj = 0; v.guide = false;
    }
  }
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'ag-form') return;
    e.preventDefault();
    var u = $('#ag-url').value.trim(); v.essai = u;
    if (!URL_OK.test(u)) { v.err = 'Ce n’est pas la bonne adresse. Elle doit commencer par https://calendar.google.com/calendar/ical/ et finir par basic.ics (« Adresse secrète au format iCal »).'; app.rendre(); return; }
    v.err = ''; v.occupe = true; app.rendre();
    app.modifier('agenda~', function (it) { it.n = ''; it.u = u; it.x = 0; });
    v.occupe = false; v.guide = false; v.essai = ''; v.maj = 0;
    charger(true);
  });

  return {
    rendre: dessiner, action: action,
    ouvrir: function () { v.guide = false; charger(false); },
    relie: function () { return !!lien(); }
  };
};
