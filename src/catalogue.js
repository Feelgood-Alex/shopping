/* Catalogue de départ, dans l'ordre des rayons d'un supermarché. Une couleur par rayon (nuances de vert et de jaune orangé).
   Les produits ajoutés à la main s'ajoutent à ce catalogue (ils sont partagés avec la liste). */
window.CATALOGUE = [
  { id: 'fruits', nom: 'Fruits & légumes', couleur: '#2EE07A', produits: [
    'Bananes', 'Pommes', 'Poires', 'Oranges', 'Clémentines', 'Citrons', 'Raisin', 'Fraises', 'Kiwis', 'Avocats',
    'Tomates', 'Concombre', 'Carottes', 'Courgettes', 'Pommes de terre', 'Oignons', 'Ail', 'Échalotes', 'Salade',
    'Poivrons', 'Champignons', 'Brocolis', 'Haricots verts', 'Aubergines', 'Herbes fraîches', 'Gingembre'] },
  { id: 'pain', nom: 'Boulangerie', couleur: '#FFB020', produits: [
    'Baguette', 'Pain de mie', 'Pain complet', 'Brioche', 'Croissants', 'Pains au chocolat', 'Pains burger',
    'Wraps', 'Biscottes'] },
  { id: 'viande', nom: 'Boucherie & poisson', couleur: '#FF7A1A', produits: [
    'Poulet', 'Steaks hachés', 'Escalopes de dinde', 'Jambon blanc', 'Lardons', 'Saucisses', 'Rôti', 'Côtes de porc',
    'Charcuterie', 'Saumon', 'Poisson blanc', 'Crevettes'] },
  { id: 'frais', nom: 'Frais & crèmerie', couleur: '#A6E22E', produits: [
    'Lait', 'Beurre', 'Œufs', 'Yaourts', 'Fromage blanc', 'Crème fraîche', 'Gruyère râpé', 'Mozzarella', 'Camembert',
    'Chèvre', 'Parmesan', 'Desserts lactés', 'Pâte feuilletée', 'Pâte à pizza', 'Tofu'] },
  { id: 'surgeles', nom: 'Surgelés', couleur: '#14B88A', produits: [
    'Légumes surgelés', 'Frites', 'Pizzas', 'Poisson pané', 'Nuggets', 'Steaks surgelés', 'Fruits rouges surgelés', 'Glaces'] },
  { id: 'epicerie', nom: 'Épicerie salée', couleur: '#FFD43B', produits: [
    'Pâtes', 'Riz', 'Semoule', 'Lentilles', 'Pois chiches', 'Haricots rouges', 'Maïs', 'Thon', 'Sauce tomate',
    'Tomates concassées', 'Soupe', 'Farine', 'Huile d’olive', 'Huile de tournesol', 'Vinaigre', 'Sel', 'Poivre', 'Épices',
    'Moutarde', 'Ketchup', 'Mayonnaise', 'Bouillon cubes'] },
  { id: 'sucre', nom: 'Petit-déj & sucré', couleur: '#E8590C', produits: [
    'Café', 'Thé', 'Céréales', 'Confiture', 'Pâte à tartiner', 'Miel', 'Sucre', 'Chocolat noir', 'Chocolat en poudre',
    'Biscuits', 'Gâteaux', 'Compotes', 'Levure', 'Bonbons'] },
  { id: 'boissons', nom: 'Boissons', couleur: '#51CF66', produits: [
    'Eau', 'Eau gazeuse', 'Jus d’orange', 'Jus de pomme', 'Soda', 'Sirop', 'Bière', 'Vin rouge', 'Vin blanc', 'Lait végétal'] },
  { id: 'apero', nom: 'Apéro & snacks', couleur: '#F59F00', produits: [
    'Chips', 'Cacahuètes', 'Noix de cajou', 'Olives', 'Biscuits apéro', 'Saucisson', 'Houmous'] },
  { id: 'hygiene', nom: 'Hygiène & beauté', couleur: '#0B9F5A', produits: [
    'Papier toilette', 'Dentifrice', 'Brosses à dents', 'Shampoing', 'Gel douche', 'Savon', 'Déodorant', 'Cotons',
    'Mouchoirs', 'Rasoirs', 'Protections hygiéniques', 'Crème hydratante'] },
  { id: 'maison', nom: 'Entretien & maison', couleur: '#C4D600', produits: [
    'Liquide vaisselle', 'Lessive', 'Adoucissant', 'Sacs poubelle', 'Essuie-tout', 'Éponges', 'Produit WC',
    'Nettoyant multi-usage', 'Pastilles lave-vaisselle', 'Papier alu', 'Papier cuisson', 'Sacs congélation', 'Piles', 'Ampoules'] },
  { id: 'bebe', nom: 'Bébé', couleur: '#FFC078', produits: ['Couches', 'Lingettes', 'Lait bébé', 'Petits pots'] },
  { id: 'animaux', nom: 'Animaux', couleur: '#8A9A3B', produits: ['Croquettes', 'Pâtée', 'Litière'] },
  { id: 'autre', nom: 'Autre', couleur: '#7FA08C', produits: [] }
];
