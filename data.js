// Données statiques de l'interface + catalogue de départ (importable par l'admin).
export const CATEGORIES = [
  { id: "cacao-cafe", label: "Cacao & café", color: "#6B3A22", shape: "sachet" },
  { id: "miel", label: "Miel", color: "#D9A21B", shape: "bocal" },
  { id: "karite-huile", label: "Karité & huiles", color: "#C8561E", shape: "bouteille" },
  { id: "epices", label: "Épices & piment", color: "#B3261E", shape: "sachet" },
  { id: "cereales", label: "Fonio & attiéké", color: "#C9A66B", shape: "epi" },
  { id: "noix", label: "Noix", color: "#9A6B3F", shape: "noix" },
  { id: "tisanes", label: "Tisanes", color: "#8E1B4A", shape: "sachet" },
  { id: "sauces", label: "Sauces", color: "#7A2A14", shape: "bocal" }
];
export const PAY_METHODS = {
  CM: ["MTN MoMo", "Orange Money"], CI: ["Orange Money", "Wave", "MTN MoMo", "Moov Money"],
  SN: ["Wave", "Orange Money"], TG: ["Moov Money", "MTN MoMo"],
  BJ: ["MTN MoMo", "Moov Money"], GA: ["Airtel Money", "Moov Money"]
};
export const SLOTS = [["matin", "Matin"], ["apres-midi", "Après-midi"], ["soir", "Soir"]];
export const STEPS = ["recue", "emballee", "expediee", "en_route", "livree"];
export const TIERS = {
  pousse: { label: "Pousse", perks: ["1 graine pour 1 000 FCFA livrés"] },
  arbuste: { label: "Arbuste", perks: ["Livraison offerte dès un seuil réduit de 20 %", "Accès anticipé aux récoltes"] },
  baobab: { label: "Baobab", perks: ["Livraison offerte dès un seuil réduit de 40 %", "Accès anticipé aux récoltes", "Coffret cadeau annuel"] }
};
export const KINDS = {
  achat: "Achat", depot: "Dépôt validé", retrait_reserve: "Retrait demandé", retrait_rendu: "Retrait refusé (rendu)",
  remboursement: "Remboursement", bon_utilise: "Bon utilisé", bon_rendu: "Bon rendu", bon_parrainage: "Bon de parrainage"
};
// Producteurs et produits de démonstration (fictifs) : à remplacer par les vrais.
export const SEED = {
  producers: [
    { name: "Coopérative Cacao de Mbalmayo", region: "Centre", country: "Cameroun", story: "Une coopérative de familles de cacaoculteurs." },
    { name: "Ruchers de la Mé", region: "Agnéby-Tiassa", country: "Côte d'Ivoire", story: "Apiculteurs de forêt." },
    { name: "Femmes du Karité de Sikasso", region: "Savanes", country: "Togo", story: "Groupement de transformatrices de karité." },
    { name: "Fermes de Penja", region: "Littoral", country: "Cameroun", story: "Producteurs de poivre et piment." }
  ],
  products: [
    { prod: 0, category: "cacao-cafe", name: "Cacao en fèves", description: "Fèves fermentées et séchées au soleil.", origin_region: "Centre", origin_story: "Récolté à la main puis fermenté six jours en caisses de bois. Séché au soleil sur claies.", harvest_season: "Oct. à fév.", organic: true, variants: [["Sachet 250 g", 2500, 40], ["Sachet 500 g", 4500, 30]] },
    { prod: 0, category: "cacao-cafe", name: "Café robusta moulu", description: "Torréfaction artisanale, goût corsé.", origin_region: "Centre", origin_story: "Cerises triées à la main. Torréfié en petits lots chaque semaine.", harvest_season: "Nov. à fév.", organic: false, variants: [["Sachet 250 g", 3000, 40]] },
    { prod: 1, category: "miel", name: "Miel de forêt", description: "Miel brut, non chauffé.", origin_region: "Agnéby-Tiassa", origin_story: "Récolté dans des ruches de forêt, filtré sans chauffage.", harvest_season: "Mars à mai", organic: true, variants: [["Bocal 250 g", 3500, 30], ["Bocal 500 g", 6000, 20]] },
    { prod: 2, category: "karite-huile", name: "Beurre de karité brut", description: "Pressé à froid, non raffiné.", origin_region: "Savanes", origin_story: "Les noix sont ramassées, concassées puis barattées à la main.", harvest_season: "Juin à sept.", organic: true, variants: [["Bocal 200 g", 3000, 35]] },
    { prod: 0, category: "karite-huile", name: "Huile de palme rouge", description: "Huile artisanale, parfum puissant.", origin_region: "Centre", origin_story: "Régimes cuits puis pressés au village.", harvest_season: "Toute l'année", organic: false, variants: [["Bouteille 1 L", 2500, 50]] },
    { prod: 3, category: "epices", name: "Piment moulu", description: "Piment fort séché, moulu à la pierre.", origin_region: "Littoral", origin_story: "Cueilli à maturité, séché trois jours au soleil.", harvest_season: "Déc. à avr.", organic: false, variants: [["Sachet 100 g", 2000, 60]] },
    { prod: 2, category: "cereales", name: "Fonio précuit", description: "Prêt en 5 minutes.", origin_region: "Savanes", origin_story: "Petite céréale ancienne, décortiquée et précuite à la vapeur.", harvest_season: "Oct. à déc.", organic: true, variants: [["Sachet 500 g", 2500, 45]] },
    { prod: 1, category: "noix", name: "Noix de cajou", description: "Décortiquées, grillées à sec.", origin_region: "Agnéby-Tiassa", origin_story: "Noix séchées au soleil puis décortiquées à la main.", harvest_season: "Fév. à mai", organic: false, variants: [["Sachet 250 g", 3500, 40]] },
    { prod: 2, category: "tisanes", name: "Bissap séché", description: "Fleurs d'hibiscus pour boisson rouge.", origin_region: "Savanes", origin_story: "Calices cueillis puis séchés à l'ombre.", harvest_season: "Nov. à jan.", organic: true, variants: [["Sachet 100 g", 1500, 80]] }
  ],
  bundles: [
    { name: "Petit-déjeuner camerounais", description: "Cacao, café et miel pour bien démarrer.", price: 8000, items: [["Cacao en fèves", "Sachet 250 g", 1], ["Café robusta moulu", "Sachet 250 g", 1], ["Miel de forêt", "Bocal 250 g", 1]] },
    { name: "Cuisine ivoirienne", description: "Huile, piment et fonio pour la table.", price: 6000, items: [["Huile de palme rouge", "Bouteille 1 L", 1], ["Piment moulu", "Sachet 100 g", 1], ["Fonio précuit", "Sachet 500 g", 1]] },
    { name: "Cadeau du Sahel", description: "Karité, bissap, cajou et miel à offrir.", price: 9900, items: [["Beurre de karité brut", "Bocal 200 g", 1], ["Bissap séché", "Sachet 100 g", 1], ["Noix de cajou", "Sachet 250 g", 1], ["Miel de forêt", "Bocal 250 g", 1]] }
  ]
};
