/* Feel Good : Ma Petite Liste. Tutoriel : quelques écrans qu'on fait glisser, ouvert tout seul à la première visite
   (clé « shopping-tuto-vu »), puis à revoir depuis l'onglet Partager (ou le menu Aide de l'app Mac). */
window.Tuto = function (app) {
  'use strict';
  var dlg = document.getElementById('tuto'), cible = 0, libre = true;   // cible : page visée par « Suivant » ; libre : la personne fait glisser elle-même
  var ico = {
    liste: '<path d="M9 6H20M9 12H20M9 18H20M4 6L5 7L7 5M4 12L5 13L7 11M4 18L5 19L7 17"/>',
    plus: '<path d="M12 5V19M5 12H19"/>',
    livre: '<path d="M12 6C10 4.5 7 4 4 4.5V18.5C7 18 10 18.5 12 20C14 18.5 17 18 20 18.5V4.5C17 4 14 4.5 12 6ZM12 6V20"/>',
    gens: '<circle cx="9" cy="8" r="3"/><path d="M3 20C3 16 6 14 9 14C12 14 15 16 15 20M16 5A3 3 0 0 1 16 11M18 14C20 15 21 17 21 20"/>',
    coche: '<path d="M5 12.5L10 17.5L19 7"/>'
  };
  function slide(couleur, icone, titre, points, extra) {
    return '<section class="tuto-page" style="--c:' + couleur + '"><div class="tuto-ico"><svg viewBox="0 0 24 24" aria-hidden="true">' + icone + '</svg></div>' +
      '<h2 class="f-titre">' + titre + '</h2><ul>' + points.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ul>' + (extra || '') + '</section>';
  }
  function pages() {
    var inst = app.installable() ? '<button class="btn" data-t="installer">Mettre l’icône sur l’écran d’accueil</button>' : '';
    return [
      slide('#FFB020', ico.liste, 'Une liste pour deux', [
        'La même liste de courses sur tous vos téléphones, <b>en direct</b> : ce que l’un ajoute, l’autre le voit en quelques secondes.',
        'Fini les oublis : dès qu’il manque quelque chose, ouvre l’appli et ajoute-le.',
        'Quelques écrans pour tout comprendre. Fais glisser, ou touche <b>Suivant</b>.']),
      slide('#2EE07A', ico.plus, 'Ajouter un produit', [
        'Onglet <b>Ajouter</b> : touche un produit pour le mettre sur la liste, touche-le encore pour l’enlever.',
        'Il n’y est pas ? Écris son nom en haut puis <b>« Créer »</b> : il reste dans le catalogue. Tu peux aussi créer un rayon (<b>+ Rayon</b>).',
        'Touche le nom d’un rayon pour le replier.']),
      slide('#FF8A1F', ico.coche, 'Faire les courses', [
        'Onglet <b>Ma liste</b> : les produits sont rangés par rayon, dans l’ordre du magasin.',
        'En haut, écris un nom pour <b>ajouter un produit sans changer d’onglet</b> : des suggestions apparaissent, touche la bonne.',
        'Touche un produit quand il est dans le caddie. <b>− et +</b> changent la quantité ; touche le <b>chiffre</b> pour choisir une quantité précise : 500 g, 2 L, 1 paquet…',
        'Une fois fini : <b>« Terminé : vider »</b> retire ce qui est dans le caddie.']),
      slide('#A6E22E', ico.livre, 'Recettes', [
        'Onglet <b>Recettes</b> : enregistre une recette depuis un <b>lien</b> (Marmiton…), une <b>photo</b> ou à la main, rangée par catégorie.',
        '<b>« Ajouter à la liste de courses »</b> : décoche ce que tu as déjà, le reste part sur la liste.',
        'Un site bloque la lecture du lien ? Copie le texte de la recette et colle-le dans <b>« Depuis du texte copié »</b> (ou prends une photo).',
        'L’appli ne devine rien : ce qui est mal lu ou manquant te est demandé. Relis toujours avant d’enregistrer.']),
      slide('#FFD43B', ico.plus, 'Mettre de l’ordre', [
        'Il y a des produits ou des rayons que vous n’achetez jamais ? Dans <b>Ajouter</b>, touche <b>« Organiser »</b>.',
        'Les flèches <b>↑ ↓</b> rangent les rayons comme vous voulez (les croquettes avant les fruits !). <b>« Masquer »</b> cache un rayon inutile, et <b>« + Autre magasin »</b> crée un rayon pour ce qu’il faut acheter ailleurs.',
        'Touche un produit pour l’archiver. Rien n’est perdu : tout se remet depuis <b>« Archivés et masqués »</b>, en bas. Les <b>Tâches</b> (colis, cantine…) ont leur onglet, avec un <b>Agenda</b> relié à Google Agenda (le guide est dans l’appli).']),
      slide('#FF8A1F', ico.gens, 'Inviter quelqu’un', [
        'Onglet <b>Partager</b> : touche <b>« Envoyer le lien »</b>. La personne l’ouvre et rejoint votre liste.',
        'Qui a ce lien peut modifier la liste : ne le publie pas.',
        'Tu as reçu un lien ? Touche <b>« J’ai un lien d’invitation »</b> et colle-le.',
        'Toujours dans Partager : <b>« Sauvegarder ma liste »</b> garde une copie (produits, recettes, tâches) dans un fichier, à restaurer au besoin.']),
      slide('#2EE07A', ico.coche, 'Toujours sur toi', [
        'Mets l’icône sur ton écran d’accueil : un toucher et la liste s’ouvre, même sans réseau (sauf lire un lien de recette ou une photo).',
        'Sur ordinateur (PC ou Mac) : onglet <b>Partager</b>, carte <b>« Sur ton ordinateur »</b>.',
        'Pour revoir ce tutoriel : le bouton <b>« ? Tutoriel »</b>, en haut de l’écran.'], inst)
    ];
  }
  function ouvrir() {
    try { localStorage.setItem('shopping-tuto-vu', '1'); } catch (e) { /* sans effet */ }
    var p = pages();
    dlg.innerHTML = '<div class="f-corps tuto"><div class="f-haut"><span class="f-ou">Comment ça marche</span>' +
      '<button type="button" class="f-fermer" data-t="fermer" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6L18 18M18 6L6 18"/></svg></button></div>' +
      '<div class="tuto-piste" id="tuto-piste">' + p.join('') + '</div>' +
      '<div class="tuto-points" id="tuto-points">' + p.map(function (x, i) { return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '</div>' +
      '<div class="tuto-pied"><button class="btn clair" data-t="passer">Passer</button><button class="btn" data-t="suivant">Suivant</button></div></div>';
    if (!dlg.open) dlg.showModal();
    var pi = dlg.querySelector('#tuto-piste'); cible = 0; libre = true;
    pi.addEventListener('scroll', function () { maj(); });
    ['touchstart', 'wheel', 'pointerdown'].forEach(function (ev) { pi.addEventListener(ev, function () { libre = true; }, { passive: true }); });
    maj();
  }
  function maj(force) {
    var pi = dlg.querySelector('#tuto-piste'); if (!pi) return;
    var k = typeof force === 'number' ? force : Math.round(pi.scrollLeft / pi.clientWidth), n = pi.children.length, fin = k >= n - 1;
    dlg.querySelectorAll('#tuto-points i').forEach(function (e, i) { e.className = i === k ? 'on' : ''; });
    dlg.querySelector('[data-t=suivant]').textContent = fin ? 'C’est parti' : 'Suivant';
    dlg.querySelector('[data-t=passer]').hidden = fin;
    dlg.dataset.page = k; if (libre) cible = k;
  }
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg) return dlg.close();
    var b = e.target.closest('[data-t]'); if (!b) return;
    var pi = dlg.querySelector('#tuto-piste');
    if (b.dataset.t === 'fermer' || b.dataset.t === 'passer') dlg.close();
    else if (b.dataset.t === 'installer') { dlg.close(); app.installer(); }
    else if (b.dataset.t === 'suivant') {
      if (cible >= pi.children.length - 1) { dlg.close(); return; }
      libre = false; cible += 1; pi.scrollTo({ left: cible * pi.clientWidth }); maj(cible);
    }
  });
  return { ouvrir: ouvrir, vu: function () { try { return !!localStorage.getItem('shopping-tuto-vu'); } catch (e) { return true; } } };
};
