/* Synchronisation entre téléphones (Supabase, projet « shopping », plan gratuit). La clé « publishable » est publique par conception :
   la table est fermée (RLS), on n'y accède que par les fonctions lire / fusionner avec l'identifiant secret d'une liste.
   Si ces deux lignes sont vides, la liste reste sur l'appareil. */
window.SHOPPING_SYNC = {
  url: 'https://rplnndfzbauoegbjmmtd.supabase.co',
  key: 'sb_publishable_3hw-WBpIFsV0Iy7tUj2Lqg_lYYwOPpE'
};
