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
- cours indicatifs et historique journalier provenant des endpoints publics Binance Spot via une passerelle API Atlas côté serveur ;
- cache CDN Vercel partagé par route et paramètres autorisés : cache court pour les tickers, cache plus long pour les clôtures journalières ; les réponses HTTP 418/429 et leur délai Retry-After sont propagés au navigateur ;
- historique de performance reconstruit à partir des transactions et des clôtures UTC complètes ; rendement et drawdown indisponibles avant deux clôtures complètes ; benchmarks BTC/ETH d’achat-conservation construits sur les dates UTC communes, sans interpolation.

Les données de marché sont publiques, indicatives et servies par les routes same-origin `/api/market/ticker` et `/api/market/klines`. La passerelle limite les actifs aux huit paires USDC prévues, fixe elle-même l'intervalle journalier et le plafond de 1 000 clôtures, nettoie les réponses Binance et applique un cache CDN Vercel. Les tickers sont mis en cache 20 secondes (avec 40 secondes de stale-while-revalidate) ; les clôtures journalières 30 minutes (avec une heure de stale-while-revalidate). Les erreurs ne sont jamais mises en cache et les délais 418/429 sont propagés. Le cache CDN réduit les requêtes redondantes, mais il est régional et ne constitue pas un limiteur global distribué : aucun Redis/token bucket global n'est installé à ce stade. Une hausse importante du trafic devra être accompagnée d'une mesure des réponses 418/429 et, si nécessaire, d'une limitation distribuée explicite.

Les données de marché ne sont pas un prix d’exécution garanti. Le MVP n’émule ni la profondeur complète du carnet, ni le spread réel, ni le slippage. Les benchmarks représentent des simulations achat-conservation, pas une promesse ni une recommandation de performance.

Le portefeuille est sauvegardé dans Supabase pour le compte connecté ; une copie locale de secours est isolée par identifiant utilisateur. Les écritures utilisent un contrôle de version optimiste pour détecter les modifications concurrentes. Le navigateur interroge désormais la passerelle same-origin Atlas plutôt que Binance directement. Les payloads ticker et clôtures journalières transportent l'heure de récupération upstream, conservée avec la réponse CDN afin que l'interface ne confonde pas l'heure de lecture du cache et l'heure de fraîcheur de la donnée. Le cache CDN réduit les appels redondants entre sessions, mais n'est pas un limiteur global partagé entre régions : la passerelle propage les réponses 418/429 et le navigateur conserve un délai de reprise local. Une limitation distribuée dédiée sera évaluée selon les mesures de trafic et les réponses de l'upstream. En cas de stockage local indisponible, le portefeuille reste référencé dans le cloud.

**État au 30 novembre 2026 :** les livraisons #7, #8, #9, #10, #13, #14 et #12 sont fusionnées dans `main`. La dernière fusion est la PR [#12 — lisibilité de l’historique de performance](https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto/pull/12), fusionnée en squash le 30 novembre. Le HEAD Production est `c2c5004a03464d451d2d1cf67fc8e08aa600709f` ; le déploiement Vercel `dpl_v888KpBiy5ytDAj98VS8g85NAUGi` est `READY`. Deux commits de nettoyage ont été ajoutés après la livraison documentaire, sans différence de fichiers nette par rapport au HEAD précédent. La CI de `main` a exécuté 90 tests avec 0 échec. La séparation des projets Supabase DEV/Production est conservée. Le contrôle final de lecture du portefeuille Production après cette dernière livraison reste à effectuer manuellement, sans opération destructive. Le chantier de passerelle marché est en cours sur la branche `feat/atelier-market-data-gateway` et n'est pas encore livré dans `main`.

## Atelier Atlas — authentification et sauvegarde cloud

La livraison de l'authentification et de la synchronisation cloud est intégrée à main depuis la fusion de la PR #7. Le navigateur récupère la configuration via /api/atelier-config ; les variables Vercel distinguent le projet Supabase de développement (Preview ciblée) et celui de Production.

Le portefeuille cloud est associé au compte authentifié. Les fonctions RPC utilisent auth.uid() pour identifier le propriétaire et appliquent un contrôle de version optimiste afin d'éviter l'écrasement silencieux d'une sauvegarde plus récente. Une copie locale de secours, isolée par identifiant utilisateur, reste disponible. Si le navigateur bloque totalement localStorage, l'initialisation du portefeuille cloud continue ; seule la copie locale de secours devient indisponible et l'interface l'indique.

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

Le dépôt GitHub est relié à Vercel. La branche `main` alimente la Production.

- Site public : https://atlas-crypto-three.vercel.app/
- Atelier : https://atlas-crypto-three.vercel.app/atelier/
- Laboratoire : https://atlas-crypto-three.vercel.app/laboratoire-bitcoin.html
- Dépôt : https://github.com/jeanbaptistelapoutre-pixel/Atlas-crypto
- PR #7 : livraison initiale de l'Atelier, fusionnée.
- PR #8 : documentation et configuration Supabase/Production, fusionnée.
- PR #9 : gestion des limitations Binance HTTP 418/429 sur l'historique, fusionnée.
- PR #10 : récupération de l'interface après erreurs Supabase/réseau pendant la déconnexion, fusionnée.
- PR #13 : synchronisation de la documentation après les correctifs Binance et Auth, fusionnée.
- PR #14 : initialisation cloud maintenue lorsque le stockage local du navigateur est bloqué, fusionnée.
- PR #12 : maturité de l'historique et lisibilité du graphique de performance, fusionnée le 30 novembre 2026.
- HEAD Production : `51307d0d1005e5fb7bfe2d25949d06bb1140268c` ; déploiement Vercel `dpl_CfsB6ggTR27Y2xAZ9qQuxxPDQm6Q`, état `READY`.
- CI de la PR #12 et CI après fusion sur `main` : 90 tests réussis, 0 échec ; syntaxe JavaScript et `git diff --check` validés.
- Preview DEV finale de la PR #12 : déploiement READY sur le commit `f75a66b75076418fa8eb85484d66fdc8bc7aa768`. Le rendu desktop/mobile avait été validé sur le code d'interface avant la synchronisation, qui n'a pas modifié ces fichiers.
- Le contrôle Runtime Vercel effectué juste après le passage du déploiement à READY n'a remonté aucune erreur ; cette vérification très précoce ne constitue pas une observation prolongée de stabilité.

Avant d'ouvrir largement les inscriptions à l'Atelier, renforcer d'abord la validation comptable côté serveur des portefeuilles RPC sur DEV, puis préparer une livraison Production séparée. Configurer également un SMTP personnalisé avec domaine d'envoi vérifié et développer un proxy/cache de marché avec limitation centralisée avant une montée en charge : les appels de marché restent actuellement effectués depuis le navigateur.
