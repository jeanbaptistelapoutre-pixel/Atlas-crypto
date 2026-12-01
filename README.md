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

Le portefeuille est sauvegardé dans Supabase pour le compte connecté ; une copie locale de secours est isolée par identifiant utilisateur. Les écritures utilisent un contrôle de version optimiste pour détecter les modifications concurrentes. Une architecture de proxy/cache marché partagée (Edge Function authentifiée, cache PostgreSQL privé et réservation amont pondérée) est en cours de validation sur DEV ; l'Edge Function `market-data` est en version 15 ACTIVE sur DEV uniquement ; son code actif a été comparé au fichier source de la branche. Les premières captures confirment les huit cours Spot et ont révélé une attente du verrou global trop courte pour les appels concurrents de tickers et d'historique. Le correctif distingue maintenant contention normale et cooldown 418/429, avec une attente bornée à 5 secondes. Le bail amont global est de 45 secondes au maximum, contrôlé côté PostgreSQL ; le délai réseau reste actif jusqu'à la lecture complète du corps de réponse et non jusqu'à l'arrivée des seuls en-têtes. La capture suivante confirme que l'historique de performance se charge avec deux clôtures complètes. La dernière évolution UX ajoute un instantané Spot exact au bout de la courbe, relié en pointillés aux clôtures UTC, un tooltip aligné sur la valorisation du tableau de bord et une répartition multicolore interactive (quantité, valeur, poids). Les benchmarks restent masqués par défaut. Le HEAD contrôlé compte **125 tests Node.js réussis, sans échec**, plus **6 tests Deno Edge réussis** ; la CI de qualité PR #433 est verte, avec vérification de syntaxe, `deno check` et `git diff --check`. La version 15 de l'Edge Function est déployée sur DEV et son code actif correspond octet pour octet au fichier source de la branche. Les réponses reconstruites suppriment les anciens en-têtes de transport, les cours ticker périmés en cache ne conservent pas un horodatage futur et les historiques refusent les horodatages autres que les clôtures UTC exactes à 23:59:59.999. Le cache local et le moteur de performance appliquent la même validation. Le validateur comptable côté client et serveur refuse désormais les horodatages de création et de transactions situés à plus de cinq minutes dans le futur ; les migrations DEV correspondantes ne sont pas appliquées en Production. Huit tests supplémentaires couvrent l'endpoint de configuration publique Supabase et ses protections DEV/PROD, clés, URL et headers. Les erreurs RPC/cache sont maintenant identifiées et renvoyées avec un statut contrôlé ; les entrées ticker et historique du cache sont validées avant utilisation. Les demandes d'actualisation forcées sont conservées lorsqu'une requête est déjà en cours, les comparaisons BTC/ETH sont indépendantes et les prix sans horodatage vérifiable sont refusés. Les caches historiques détectent et réparent les clôtures UTC initiales ou intermédiaires manquantes, retentent leur récupération après un délai contrôlé et réduisent leur TTL autour de la prochaine clôture. Après acquisition du verrou partagé, le service relit le cache : les requêtes concurrentes ticker et historique réutilisent une réponse que le premier appel vient de mettre en cache, sans refaire un appel amont. Le test Deno simule les deux parcours concurrents et vérifie un seul appel Binance par paire de requêtes. Le test SQL de sécurité confirme le cloisonnement de la table portefeuille et le filtrage par utilisateur dans les RPC. Les tests de stockage vérifient également qu'une suppression cloud réussie ne réimporte pas une ancienne copie locale même si `removeItem` échoue, grâce à un tombstone versionné côté Supabase, partagé entre les appareils du compte, complété par un marqueur local par compte ; une nouvelle sauvegarde explicite réactive la ligne avec sa version attendue. Ils couvrent aussi le cas où le navigateur est plein : si l'écriture du marqueur échoue, le système tente quand même de supprimer l'ancienne copie locale lorsque `removeItem` reste disponible. Le stockage local indisponible est distingué d'un portefeuille local corrompu : le premier cas n'empêche pas de créer/utiliser le portefeuille cloud, avec un avertissement visible. Le service cloud capture le client, l'identifiant, la version et la file de sauvegarde par session ; une réponse tardive d'un ancien compte ou une sauvegarde en vol ne peut pas écrire dans la copie locale du compte suivant. Deux tests de concurrence vérifient ces transitions. Le flux de réinitialisation affiche l'avertissement de nettoyage local incomplet et ne répète pas une opération de suppression qui aurait déjà échoué. Un avertissement Auth reste à traiter : la protection contre les mots de passe compromis est désactivée sur DEV et Production. Supabase indique que cette protection est disponible sur Pro et supérieur et qu'elle se règle dans Authentication → Settings → Password Security ; l'éligibilité des projets doit être confirmée avant activation. Une Preview visuelle du commit `5c8bf1522bc26efa3ff3e64734d907188578482c` est disponible à `https://atlas-crypto-98h5ksnsv-jeanbaptistelapoutre-6483.vercel.app/atelier/` et a été contrôlée en HTTP 200 avec configuration DEV. Elle contient les évolutions graphiques, mais précède le dernier correctif de session cloud : ne pas l'utiliser pour valider la sécurité des changements de compte. Le déploiement du HEAD complet reste bloqué par la limite Vercel `api-deployments-free-per-day` (HTTP 402). La Production reste inchangée. Cette architecture n'est pas encore intégrée à `main` ni déployée en Production ; l'environnement Production conserve le chemin de marché précédent jusqu'à une livraison séparée. En cas de stockage local indisponible, le portefeuille reste référencé dans le cloud.

**État au 30 novembre 2026 :** les PR #7, #8, #9, #10, #12, #13, #14, #15 et #16 sont fusionnées dans `main`. Le HEAD Production est `44b232d3b7e2baa51bcdf167d7ecebcd22056a09` ; le déploiement Vercel `dpl_2gJzZWBVYodvi7Dxsstg2E6Koxb8` est `READY`. La CI #74 de `main` est passée. La nouvelle infrastructure de marché est développée séparément sur `feat/market-data-edge-cache` et reste DEV/Preview uniquement ; elle n'est pas livrée en Production.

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
