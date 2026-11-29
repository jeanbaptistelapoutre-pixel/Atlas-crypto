# Atlas Crypto — encyclopédie pédagogique en évolution

Atlas Crypto est une ressource francophone gratuite consacrée à la monnaie, Bitcoin, la blockchain, l’écosystème crypto, les marchés, le trading et la sécurité. Son principe éditorial : expliquer les mécanismes, distinguer les faits des hypothèses et rendre les limites visibles. Le site ne fournit pas de conseil en investissement.

## Contenu de l’encyclopédie

- 25 chapitres répartis en 5 grandes parties, avec recherche et filtres.
- 7 cours approfondis disponibles : chapitres **1, 2, 3, 5, 6, 11 et 12**.
- Les 18 autres chapitres sont des synthèses introductives à enrichir progressivement.
- Les cours approfondis comprennent, selon le sujet, des objectifs pédagogiques, un plan de lecture, des explications progressives, des schémas, des exemples, des interactions, un glossaire, des quiz et des sources.
- `laboratoire-bitcoin.html` propose des démonstrations pédagogiques autour des transactions UTXO, des empreintes, des arbres de Merkle et de la preuve de travail.

## Atelier Atlas — espace membre et environnement de pratique

L'Atelier Atlas est accessible depuis le site public à l'adresse /atelier/. Il s'agit d'un espace membre distinct de l'encyclopédie, avec authentification Supabase, confirmation e-mail, récupération de mot de passe et sauvegarde cloud des données personnelles.

Le premier module fonctionnel est le portefeuille virtuel Spot. Trois autres modules sont présentés dans l'interface mais restent à construire :

- Journal de trading : en préparation.
- Replay de marché : en préparation.
- Défis interactifs : en préparation.

L'Atelier est exclusivement pédagogique : aucun portefeuille réel, aucune clé privée, aucun dépôt et aucun ordre n'est connecté à un exchange. La confirmation e-mail reste activée. Le SMTP intégré de Supabase est actuellement utilisé pour les essais ; un SMTP personnalisé avec domaine d'envoi vérifié sera nécessaire avant une ouverture publique des inscriptions.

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

**État au 29 novembre 2026 :** la Pull Request [#7](https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto/pull/7) a été fusionnée le 28 novembre 2026. Le commit `65ff7592f1b0d64208956eb60d9da55903ce7837` est sur `main` et a été déployé en Production sur [atlas-crypto-three.vercel.app](https://atlas-crypto-three.vercel.app/). La configuration Supabase DEV/PROD est séparée et l'authentification Production ainsi que la sauvegarde cloud ont fait l'objet d'une recette initiale.

## Atelier Atlas — authentification et sauvegarde cloud

La livraison de l'authentification et de la synchronisation cloud est intégrée à main depuis la fusion de la PR #7. Le navigateur récupère la configuration via /api/atelier-config ; les variables Vercel distinguent le projet Supabase de développement (Preview ciblée) et celui de Production.

Le portefeuille cloud est associé au compte authentifié. Les fonctions RPC utilisent auth.uid() pour identifier le propriétaire et appliquent un contrôle de version optimiste afin d'éviter l'écrasement silencieux d'une sauvegarde plus récente. Une copie locale de secours, isolée par identifiant utilisateur, reste disponible.

La recette DEV multi-comptes a vérifié la séparation des profils et portefeuilles. Une recette initiale Production a également validé l'inscription/connexion et la persistance du portefeuille. Le détail des environnements, migrations, avertissements de sécurité et contrôles est documenté dans atelier/CONFIGURATION-SUPABASE.md.

**Prérequis avant ouverture publique :** configurer un SMTP personnalisé avec un domaine d'envoi vérifié. Ne pas désactiver la confirmation e-mail pour contourner les limitations du SMTP intégré.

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

Le dépôt GitHub est relié à Vercel. La branche main alimente la Production.

- Site public : https://atlas-crypto-three.vercel.app/
- Atelier : https://atlas-crypto-three.vercel.app/atelier/
- Laboratoire : https://atlas-crypto-three.vercel.app/laboratoire-bitcoin.html
- Dépôt : https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto
- PR #7 : fusionnée le 28 novembre 2026.
- HEAD Production vérifié le 29 novembre : 65ff7592f1b0d64208956eb60d9da55903ce7837 ; déploiement Vercel correspondant : READY.
- CI sur main : 85 tests réussis, 0 échec.
- PR #8 (documentation) : ouverte ; README et configuration Supabase actualisés, CI réussie sur la version corrigée.
- PR #9 (historique Binance) : ouverte ; CI réussie, 86 tests, Preview Vercel READY. Le correctif séquence les requêtes historiques et arrête la séquence après HTTP 418/429.
- PR #10 (déconnexion) : ouverte ; CI réussie, 87 tests, Preview Vercel READY. Le correctif restaure le bouton en cas d'erreur Supabase ou d'exception réseau.
- PR #11 (graphique de performance) : ouverte en brouillon ; CI réussie, 86 tests, Preview Vercel READY. La recette manuelle a confirmé l'état explicatif avec une seule clôture et le maintien du même message sur 7J, 30J, 90J et Tout. La PR ajoute un repère de maturité des données, une explication Atlas vs benchmarks et des améliorations responsive ; ces derniers ajouts restent à vérifier visuellement.
- Les PR #9, #10 et #11 ne sont pas fusionnées et ne sont donc pas déployées en Production.

Avant d'ouvrir largement les inscriptions à l'Atelier, configurer un SMTP personnalisé et vérifier le domaine d'envoi. Les limites Binance restent également à traiter avant une montée en charge : les appels sont encore réalisés depuis le navigateur et ne bénéficient pas d'une limitation centralisée à l'échelle de plusieurs utilisateurs partageant une IP.
