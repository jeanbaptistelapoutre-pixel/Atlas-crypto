# Atlas Crypto — encyclopédie pédagogique en évolution

Atlas Crypto est une ressource francophone gratuite consacrée à la monnaie, Bitcoin, la blockchain, l’écosystème crypto, les marchés, le trading et la sécurité. Son principe éditorial : expliquer les mécanismes, distinguer les faits des hypothèses et rendre les limites visibles. Le site ne fournit pas de conseil en investissement.

## Contenu de l’encyclopédie

- 25 chapitres répartis en 5 grandes parties, avec recherche et filtres.
- 7 cours approfondis disponibles : chapitres **1, 2, 3, 5, 6, 11 et 12**.
- Les 18 autres chapitres sont des synthèses introductives à enrichir progressivement.
- Les cours approfondis comprennent, selon le sujet, des objectifs pédagogiques, un plan de lecture, des explications progressives, des schémas, des exemples, des interactions, un glossaire, des quiz et des sources.
- `laboratoire-bitcoin.html` propose des démonstrations pédagogiques autour des transactions UTXO, des empreintes, des arbres de Merkle et de la preuve de travail.

## Atelier Atlas — espace membre en construction

L'environnement de développement `feature/atelier-auth` ajoute un espace membre avec authentification Supabase, confirmation e-mail, récupération de mot de passe, profils et portefeuille Spot synchronisé dans PostgreSQL. La synchronisation est validée en Preview ; la livraison reste en brouillon et n'est pas encore publiée sur le site public. Voir `atelier/CONFIGURATION-SUPABASE.md`.

## Atelier Atlas — portefeuille virtuel Spot

L’Atelier est un espace séparé sous `atelier/`, accessible depuis la navigation du site. La première version fonctionnelle est le portefeuille virtuel Spot :

- capital fictif en USDC, positions longues uniquement, sans levier ni connexion à un wallet ;
- achats et ventes simulés avec frais pédagogiques, aperçu et contrôles comptables ;
- journal des transactions avec filtres par actif et type, affichage progressif, positions détaillées et prix moyen pondéré ;
- P&L réalisé et latent, calculés en unités entières ;
- sauvegarde cloud Supabase associée au compte, copie locale de secours isolée par utilisateur, export/import JSON et export CSV ;
- cours indicatifs et historique journalier provenant des endpoints publics Binance Spot ;
- mécanisme commun de limitation des requêtes, avec persistance locale des délais 418/429 et reprise progressive ;
- courbe de valorisation reconstruite à partir des transactions, avec benchmarks BTC/ETH sur les clôtures UTC communes.

Les données de marché ne sont pas un prix d’exécution garanti. Le MVP n’émule ni la profondeur complète du carnet, ni le spread réel, ni le slippage. Les benchmarks représentent des simulations achat-conservation, pas une promesse ni une recommandation de performance.

Le portefeuille est sauvegardé dans Supabase pour le compte connecté ; une copie locale de secours est isolée par identifiant utilisateur. Les écritures utilisent un contrôle de version optimiste pour détecter les modifications concurrentes. Les limites Binance sont appliquées au niveau IP : le verrouillage local protège les onglets et sessions d'un même profil, mais ne centralise pas les requêtes de plusieurs appareils ou utilisateurs partageant une IP. Une montée en charge publique nécessitera un proxy/cache serveur et une limitation centralisée. En cas de stockage local indisponible, le portefeuille reste référencé dans le cloud.

**État du développement au 28 novembre 2026 :** la livraison est portée par `feature/atelier-auth` et la Pull Request [#7](https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto/pull/7), volontairement laissée en brouillon. La Preview Vercel est prête. La production reste sur `main` et ne doit pas être mise à jour avant la séparation des configurations Supabase dev/prod et la validation finale.

## Atelier Atlas — sauvegarde cloud et comptes

La branche `feature/atelier-auth` ajoute l'authentification et la synchronisation du portefeuille Spot via Supabase. Après exécution de `supabase/migrations/20261128232000_portfolio_cloud.sql`, le portefeuille est chargé depuis le compte et les écritures passent par des fonctions RPC avec contrôle de version. Le stockage local est isolé par utilisateur et conservé comme copie de secours. Un conflit de modification depuis un autre appareil bloque l'écrasement silencieux et demande de recharger la version en ligne. Le site de production n'est pas modifié tant que cette branche n'est pas validée et fusionnée.

## Architecture

- `index.html` : page d’accueil, navigation, catalogue et lecteur de chapitres.
- `data.js` : titres et synthèses des 25 chapitres.
- `lessons.js`, `lessons-ecosystem.js`, `lessons-markets.js`, `lessons-candles.js` : cours approfondis.
- `app.js` : navigation des chapitres, interactions pédagogiques et progression.
- `laboratoire-bitcoin.html` : laboratoire interactif Bitcoin.
- `atelier/index.html`, `atelier/atelier.css`, `atelier/js/` : interface et logique séparées de l’Atelier.
- `atelier/js/portfolio-engine.js` : calculs financiers déterministes.
- `atelier/js/portfolio-store.js` : validation et copie locale de secours par utilisateur.
- `atelier/js/cloud-portfolio-store.js` : synchronisation du portefeuille Spot avec les RPC Supabase et contrôle de version.
- `atelier/js/auth-gate.js` et `atelier/js/supabase-config.js` : session membre et configuration publique Supabase.
- `atelier/js/market-data.js` : adaptateur de cours instantanés, avec repli individuel séquentiel uniquement sur une erreur groupée HTTP 400.
- `atelier/js/binance-rate-limit.js` : temporisation partagée et persistante après HTTP 418/429.
- `atelier/js/history-data.js` : récupération et cache des clôtures historiques.
- `atelier/tests/` : tests automatisés du formatage, des cours, de l’historique, du rate limiting, du moteur, des sessions et de la synchronisation cloud.
- `.github/workflows/atelier-quality.yml` : contrôle continu de la syntaxe, des tests et des différences sur les changements Atelier.

## Tests locaux

Avec Node.js 22 ou une version compatible, depuis la racine du dépôt :

```bash
node --test atelier/tests/*.test.js
```

Le laboratoire Bitcoin peut nécessiter HTTPS ou localhost pour certaines fonctions cryptographiques. Les simulations simplifient volontairement certains paramètres et ne remplacent pas un nœud Bitcoin réel.

## Publication

Le dépôt GitHub est relié à Vercel. La branche `main` alimente la production ; l'Atelier est préparé sur `feature/atelier-auth` et sa Preview. La Pull Request #7 reste en brouillon. Ne pas fusionner ni promouvoir en production avant d'avoir séparé les environnements Supabase et obtenu la validation finale.
