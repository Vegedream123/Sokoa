# Sokoa : le terroir africain livré chez toi

Boutique mobile (PWA) en HTML/JS pur, sans étape de build, avec Supabase comme base de données. Tous les fichiers sont à la racine.

## Installation
1. Décompresse le zip et pousse tous les fichiers à la racine d'un dépôt GitHub.
2. Crée un projet sur supabase.com.
3. Ouvre **SQL Editor**, colle le contenu de `schema.sql`, puis **Run**.
4. Ouvre `config.js` et remplace l'URL et la clé **publique (anon)** (Project Settings → API). N'utilise jamais la clé `service_role`.

## Configuration Supabase
- Authentication → Providers → Email : **désactive « Confirm email »** (les comptes sont créés avec `<numéro>@sokoa.app`, sans SMS ni e-mail réel).
- **Le premier compte créé devient administrateur** (règle en base). Crée-le toi-même avant de partager le lien.
- Dans l'app (Moi → Espace admin → Catalogue), clique sur « Importer le catalogue de départ » (produits fictifs de démonstration).
- Dans le **Table Editor**, renseigne : `payment_accounts` (comptes Mobile Money par pays), `relay_points`, `promo_codes`, et ajuste `countries` (tarifs, seuils) et `settings` (WhatsApp, horaires, paliers).

## Déploiement
- **GitHub Pages** : Settings → Pages → Deploy from a branch → `main` / racine.
- **Vercel** : importe le dépôt, framework « Other », sans commande de build.

## Tests manuels à faire
1. Créer le 1er compte : il apparaît avec « Espace admin ». Un 2e compte n'a pas ce bouton.
2. Importer le catalogue, parcourir la boutique, rechercher, filtrer, ouvrir une fiche d'origine.
3. Commander avec Mobile Money : la commande est « paiement en attente » ; l'admin confirme, puis fait avancer l'état jusqu'à « livree ».
4. Déposer sur la cagnotte (capture) puis valider côté admin ; commander avec la cagnotte ; demander un retrait, puis refuser pour vérifier que le montant est rendu.
5. Parrainage : un compte créé avec `?ref=CODE` ; sa 1re commande livrée d'au moins 10 000 FCFA crédite 2 000 FCFA de bon aux deux comptes.
6. Avis : visible après une commande livrée. Mode avion : le catalogue déjà consulté reste lisible.
7. Sécurité : depuis la console du navigateur, un `update` direct sur `wallets`, `orders` ou `profiles` doit être refusé.

## Ce qui n'est PAS fait ou pas testé (honnêtement)
- **Rien n'a été testé dans un navigateur ni sur Supabase.** Seule la syntaxe JavaScript a été vérifiée. Attends-toi à corriger des bugs au premier lancement, y compris dans `schema.sql`, jamais exécuté.
- Les politiques RLS sont écrites mais **non testées**.
- **Espace admin partiel** : aperçu, commandes, dépôts (avec capture), retraits et import du catalogue. Il n'y a **pas** d'écran pour modifier produits, producteurs, coffrets, pays, relais, comptes de paiement, codes promo, réglages, clients ni de journal d'activité : passe par le Table Editor (le journal `activity_log` existe en base).
- Pas d'avis modifiables depuis l'admin, pas de champ photo dans l'admin (la colonne `image_url` existe).
- Le coffret cadeau annuel des Baobab est à créer comme un coffret avec `min_tier = 'baobab'`.
- Les produits et producteurs fournis sont fictifs.
- Le paiement Mobile Money est manuel : le client envoie l'argent au compte configuré, l'admin confirme dans l'app. Aucune intégration d'API de paiement.
- Le service worker met en cache l'application ; les données viennent du réseau, avec repli sur le dernier catalogue consulté (localStorage).
