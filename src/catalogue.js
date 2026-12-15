/* Catalogue de départ, dans l'ordre des rayons d'un supermarché. Une couleur par rayon.
   Les produits ajoutés à la main s'ajoutent à ce catalogue (ils sont partagés avec la liste). */
window.CATALOGUE = [
  { id: 'fruits', nom: 'Fruits & légumes', couleur: '#2EE07A', produits: [
    'Bananes', 'Pommes', 'Poires', 'Oranges', 'Clémentines', 'Citrons', 'Raisin', 'Fraises', 'Kiwis', 'Avocats',
    'Tomates', 'Concombre', 'Carottes', 'Courgettes', 'Pommes de terre', 'Oignons', 'Ail', 'Échalotes', 'Salade',
    'Poivrons', 'Champignons', 'Brocolis', 'Haricots verts', 'Aubergines', 'Herbes fraîches', 'Gingembre'] },
  { id: 'pain', nom: 'Boulangerie', couleur: '#FFC400', produits: [
    'Baguette', 'Pain de mie', 'Pain complet', 'Brioche', 'Croissants', 'Pains au chocolat', 'Pains burger',
    'Wraps', 'Biscottes'] },
  { id: 'viande', nom: 'Boucherie & poisson', couleur: '#FF3D8B', produits: [
    'Poulet', 'Steaks hachés', 'Escalopes de dinde', 'Jambon blanc', 'Lardons', 'Saucisses', 'Rôti', 'Côtes de porc',
    'Charcuterie', 'Saumon', 'Poisson blanc', 'Crevettes'] },
  { id: 'frais', nom: 'Frais & crèmerie', couleur: '#00C2E0', produits: [
    'Lait', 'Beurre', 'Œufs', 'Yaourts', 'Fromage blanc', 'Crème fraîche', 'Gruyère râpé', 'Mozzarella', 'Camembert',
    'Chèvre', 'Parmesan', 'Desserts lactés', 'Pâte feuilletée', 'Pâte à pizza', 'Tofu'] },
  { id: 'surgeles', nom: 'Surgelés', couleur: '#5B8CFF', produits: [
    'Légumes surgelés', 'Frites', 'Pizzas', 'Poisson pané', 'Nuggets', 'Steaks surgelés', 'Fruits rouges surgelés', 'Glaces'] },
  { id: 'epicerie', nom: 'Épicerie salée', couleur: '#FF8A1F', produits: [
    'Pâtes', 'Riz', 'Semoule', 'Lentilles', 'Pois chiches', 'Haricots rouges', 'Maïs', 'Thon', 'Sauce tomate',
    'Tomates concassées', 'Soupe', 'Farine', 'Huile d’olive', 'Huile de tournesol', 'Vinaigre', 'Sel', 'Poivre', 'Épices',
    'Moutarde', 'Ketchup', 'Mayonnaise', 'Bouillon cubes'] },
  { id: 'sucre', nom: 'Petit-déj & sucré', couleur: '#A58BFF', produits: [
    'Café', 'Thé', 'Céréales', 'Confiture', 'Pâte à tartiner', 'Miel', 'Sucre', 'Chocolat noir', 'Chocolat en poudre',
    'Biscuits', 'Gâteaux', 'Compotes', 'Levure', 'Bonbons'] },
  { id: 'boissons', nom: 'Boissons', couleur: '#19D3B0', produits: [
    'Eau', 'Eau gazeuse', 'Jus d’orange', 'Jus de pomme', 'Soda', 'Sirop', 'Bière', 'Vin rouge', 'Vin blanc', 'Lait végétal'] },
  { id: 'apero', nom: 'Apéro & snacks', couleur: '#FF6B5B', produits: [
    'Chips', 'Cacahuètes', 'Noix de cajou', 'Olives', 'Biscuits apéro', 'Saucisson', 'Houmous'] },
  { id: 'hygiene', nom: 'Hygiène & beauté', couleur: '#1F4BFF', produits: [
    'Papier toilette', 'Dentifrice', 'Brosses à dents', 'Shampoing', 'Gel douche', 'Savon', 'Déodorant', 'Cotons',
    'Mouchoirs', 'Rasoirs', 'Protections hygiéniques', 'Crème hydratante'] },
  { id: 'maison', nom: 'Entretien & maison', couleur: '#8B66F5', produits: [
    'Liquide vaisselle', 'Lessive', 'Adoucissant', 'Sacs poubelle', 'Essuie-tout', 'Éponges', 'Produit WC',
    'Nettoyant multi-usage', 'Pastilles lave-vaisselle', 'Papier alu', 'Papier cuisson', 'Sacs congélation', 'Piles', 'Ampoules'] },
  { id: 'bebe', nom: 'Bébé', couleur: '#FF9EC6', produits: ['Couches', 'Lingettes', 'Lait bébé', 'Petits pots'] },
  { id: 'animaux', nom: 'Animaux', couleur: '#B58B5A', produits: ['Croquettes', 'Pâtée', 'Litière'] },
  { id: 'autre', nom: 'Autre', couleur: '#7A87B5', produits: [] }
];
