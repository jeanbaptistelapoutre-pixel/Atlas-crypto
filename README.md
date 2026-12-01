# Atlas Crypto — encyclopédie pédagogique en évolution

Atlas Crypto est une ressource francophone gratuite consacrée à la monnaie, Bitcoin, la blockchain, l’écosystème crypto, les marchés, le trading et la sécurité. Son principe éditorial : expliquer les mécanismes, distinguer les faits des hypothèses et rendre les limites visibles. Le site ne fournit pas de conseil en investissement.

## Contenu de l’encyclopédie

- 25 chapitres répartis en 5 grandes parties, avec recherche et filtres.
- 9 cours approfondis disponibles : chapitres **1, 2, 3, 4, 5, 6, 11, 12 et 13**.
- Les 16 autres chapitres sont des synthèses introductives à enrichir progressivement.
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
- cours indicatifs et historique journalier provenant de Binance Spot via le service centralisé Atlas en cours de validation sur DEV ;
- mécanisme commun de limitation des requêtes, avec persistance locale des délais 418/429 et reprise progressive ;
- historique de performance reconstruit à partir des transactions et des clôtures UTC complètes ; rendement et drawdown historiques explicitement calculés sur ces clôtures ; courbe Atlas seule par défaut, comparaisons BTC/ETH d’achat-conservation facultatives ; dernier instantané Spot calculé avec la même valeur que le tableau de bord et relié à la dernière clôture par un trait en pointillés, avec un tooltip date/valeur/P&L depuis la création ; survol souris, appui/glissement tactile et navigation clavier ; export CSV distinguant les clôtures des instantanés, sans interpolation ;
- répartition des actifs avec palette de couleurs distinctes ; sélection d'un actif par survol/toucher/clic/clavier pour afficher sa quantité, sa valeur et son poids dans le portefeuille.

Les données de marché ne sont pas un prix d’exécution garanti. Le MVP n’émule ni la profondeur complète du carnet, ni le spread réel, ni le slippage. Les benchmarks représentent des simulations achat-conservation, pas une promesse ni une recommandation de performance.

Le portefeuille est sauvegardé dans Supabase pour le compte connecté ; une copie locale de secours reste isolée par identifiant utilisateur. Les écritures cloud utilisent un contrôle de version optimiste et des RPC limitées au compte authentifié. La nouvelle infrastructure de marché centralisée repose sur l'Edge Function `market-data`, un cache PostgreSQL privé et une réservation amont partagée qui respecte les limites Binance. Elle est déployée et testée sur Supabase DEV uniquement (version 15, JWT obligatoire) ; le projet Supabase Production conserve son ancienne architecture tant que le déploiement backend contrôlé n'a pas été effectué.

Les nouvelles migrations renforcent la validation comptable, la cohérence des clôtures UTC, l'isolation des portefeuilles et la suppression versionnée. Le tombstone de suppression ne conserve ni positions ni historique supprimés ; son payload synthétique vide permet une transition compatible avec l'ancien client. Les tests couvrent aussi les changements de compte en concurrence, les sauvegardes tardives, les quotas du stockage local et la réactivation explicite d'un portefeuille supprimé.

**État du projet au 1er décembre 2026 :** le chapitre 13 et le favicon sont intégrés dans `main`. Le site Production est déployé sur le commit `d12dd8cea08a807ad3a051e3794598c18f0169f2` ; le déploiement Vercel `dpl_EbkcW2xqEcfE8sMteNwRB4ZRnDyj` est `READY`. La CI globale contrôle maintenant le catalogue de 25 chapitres, les neuf cours approfondis, les ancres de navigation, la syntaxe du site et les tests de l'Atelier.

L'infrastructure avancée du portefeuille et du marché est validée séparément sur DEV : **129 tests Node réussis et 6 tests Deno Edge réussis** sur le candidat de livraison. Supabase DEV compte 12 migrations et l'Edge Function `market-data` v15 active ; Supabase Production conserve 3 migrations et aucune fonction `market-data`. Le déploiement du backend Production reste une opération séparée, avec sauvegarde préalable, migrations contrôlées et tests d'authentification. Aucun changement de base Production n'a été effectué dans cette phase.

## Atelier Atlas — authentification et sauvegarde cloud

La livraison de l'authentification et de la synchronisation cloud est intégrée à main depuis la fusion de la PR #7. Le navigateur récupère la configuration via /api/atelier-config ; les variables Vercel distinguent le projet Supabase de développement (Preview ciblée) et celui de Production.

Le portefeuille cloud est associé au compte authentifié. Les fonctions RPC utilisent auth.uid() pour identifier le propriétaire et appliquent un contrôle de version optimiste afin d'éviter l'écrasement silencieux d'une sauvegarde plus récente. Une copie locale de secours, isolée par identifiant utilisateur, reste disponible. La synchronisation cloud conserve un tombstone de suppression partagé entre les appareils. La migration de l'ancienne clé locale non attribuée utilise désormais un verrou exclusif inter-onglets (`navigator.locks`) ; chaque onglet relit le propriétaire et les clés après acquisition du verrou, afin qu'un seul compte puisse recevoir la sauvegarde. Si le navigateur ne fournit pas ce verrou, un marqueur de quarantaine persistant interdit toute attribution automatique ultérieure, même après changement de navigateur ; la donnée historique reste intacte et nécessite une récupération manuelle. Si le navigateur bloque totalement localStorage, l'initialisation du portefeuille cloud continue ; seule la copie de secours devient indisponible et l'interface l'indique. Les échecs de nettoyage local après une suppression cloud sont également signalés.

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
node --test site-quality.test.js atelier/tests/*.test.js
deno check supabase/functions/market-data/index.ts
deno test --allow-env supabase/functions/market-data/index.test.ts
```

Le contrôle automatique GitHub Actions exécute ces vérifications sur les changements du site, de l'Atelier et de Supabase.

Le laboratoire Bitcoin peut nécessiter HTTPS ou localhost pour certaines fonctions cryptographiques. Les simulations simplifient volontairement certains paramètres et ne remplacent pas un nœud Bitcoin réel.

## Publication et préparation du lancement

Le dépôt GitHub est relié à Vercel. La branche `main` alimente la Production.

- Site public : https://atlas-crypto-three.vercel.app/
- Atelier : https://atlas-crypto-three.vercel.app/atelier/
- Laboratoire : https://atlas-crypto-three.vercel.app/laboratoire-bitcoin.html
- Dépôt public : https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto
- PR #20 — favicon : fusionnée dans `main`.
- PR #19 — chapitre 13, synchronisation du catalogue et CI globale : fusionnée dans `main`.
- PR #18 — portefeuille cloud et proxy/cache marché : encore en revue ; code et migrations sont validés sur DEV, mais le backend Supabase Production n'est pas encore livré.

Avant l'ouverture publique de l'Atelier, il faudra terminer le déploiement contrôlé de ses migrations et de l'Edge Function sur Supabase Production, faire une sauvegarde vérifiée, configurer un SMTP personnalisé avec domaine d'envoi vérifié, compléter les pages légales et de confidentialité, et finaliser les contrôles de sécurité, de performances et de supervision.

Les simulations sont pédagogiques et ne constituent ni un service d'exécution d'ordres ni un conseil en investissement.
