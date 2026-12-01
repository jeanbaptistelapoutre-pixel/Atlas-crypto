# Chapitre 13 — Refonte visuelle et interactive

**Version de travail :** 1 décembre 2026  
**Branche prévue :** `feature/chapter13-visualizations`  
**Portée :** encyclopédie publique uniquement. Aucun changement de l'Atelier, de Supabase ou de la configuration Vercel.

## Objectif

Faire du chapitre 13 un cours réellement compréhensible par un lecteur débutant. Les graphiques ne sont pas des illustrations décoratives : chacun est relié à une définition, à une unité, à une méthode de calcul et à une limite d'interprétation.

La progression pédagogique reste :

**ordre affiché → exécution → tape → footprint → Delta/CVD → Open Interest/funding → VWAP → Volume Profile → TPO.**

Le lecteur doit pouvoir répondre à trois questions pour chaque visuel :

1. Quelle donnée est représentée ?
2. Comment cette donnée est-elle construite ?
3. Qu'est-ce qu'elle ne permet pas de conclure ?

## Architecture d'intégration

- `chapter13-visualizations.js` contient les données fictives, les calculs, les rendus SVG et les interactions des nouveaux panneaux.
- `chapter13-visualizations.css` contient uniquement des règles préfixées `m13x-` pour limiter les effets sur les autres chapitres.
- `chapter13-visualizations.test.js` vérifie les calculs et les contrats de rendu.
- Le script doit être chargé après `lessons-markets.js` et `lessons-candles.js`, mais avant `app.js` dans `index.html`.
- La feuille de style dédiée doit être chargée après `microstructure-courses.css`.
- Le script étend le HTML du seul chapitre `13` puis enveloppe `window.initMarketsLessonInteractions` : l'initialiseur existant s'exécute d'abord, puis les nouveaux graphiques sont montés. Les anciens simulateurs du carnet et les exercices d'Open Interest sont conservés.
- Aucun appel réseau, aucune donnée live, aucune bibliothèque externe et aucune instruction adressée à un exchange ne sont ajoutés.

## Données synthétiques et correspondances

Toutes les valeurs sont déterministes et fictives. Elles ne proviennent pas de Binance, Coinbase, d'un agrégateur ou d'un compte utilisateur.

### Bougies et tape

La série de prix comprend 12 bougies de cinq minutes, réparties sur deux sessions. Chaque bougie contient OHLC, volume, volume acheteur classé, volume vendeur classé et une variante de classification estimée.

La première bougie est volontairement réconciliée avec les huit transactions du tape :

- ouverture : 100,05 USDT ; plus haut : 100,20 USDT ; plus bas : 100,05 USDT ; clôture : 100,15 USDT ;
- volume total : 25 unités ;
- volume classé acheteur : 18 unités ;
- volume classé vendeur : 7 unités ;
- Delta : +11 unités.

Les huit lignes du tape agrègent exactement ces 25 unités et alimentent le footprint de cette première bougie. Le POC de ce footprint est le niveau 100,15 USDT, qui concentre 11 unités dans cet exemple.

Le simulateur du carnet existant conserve son propre scénario initial de six niveaux et reste indépendant de cette séquence de huit transactions au-delà des deux premières exécutions déjà partagées (4 unités à 100,05 puis 2 unités à 100,10).

### Delta et CVD

Le Delta de chaque bougie est calculé ainsi :

`volume acheteur classé − volume vendeur classé`.

Le CVD additionne les Deltas successifs. Le lecteur peut choisir :

- un côté agressif fourni dans le jeu de données fictif ;
- une classification estimée simplifiée à partir du mouvement intrabarre ;
- un cumul continu sur la séquence ;
- un cumul remis à zéro au changement de session.

La série contient volontairement un cas de divergence descriptive : le prix atteint un nouveau sommet pendant que le CVD recule. Cette divergence ne constitue ni une preuve d'absorption, ni un signal de retournement, ni une prédiction.

Une deuxième visualisation compare deux **indices normalisés** : un périmètre Spot et un agrégat fictif de marchés dérivés. Ces indices commencent tous deux à zéro et n'ont pas d'unité de volume commune. Ils servent uniquement à montrer que deux périmètres peuvent produire des trajectoires différentes. Ils ne doivent pas être lus comme des volumes bruts comparables.

### Open Interest et funding

Quatre scénarios de huit observations sont disponibles :

- prix en hausse / OI en hausse ;
- prix en hausse / OI en baisse ;
- prix en baisse / OI en hausse ;
- prix en baisse / OI en baisse.

Le prix, l'OI et le funding sont affichés dans trois panneaux synchronisés. Les axes et unités restent distincts : prix en USDT, OI en contrats, funding en pourcentage. Les séries de funding sont fictives et ne constituent pas une règle universelle.

Chaque contrat ouvert associe une position longue et une position courte. L'OI ne mesure donc pas un déséquilibre net entre longs et shorts et ne révèle pas à lui seul l'intention des participants.

### VWAP

Le prix typique de chaque bougie est calculé comme suit :

`(plus haut + plus bas + clôture) / 3`.

La VWAP est calculée par moyenne pondérée par le volume :

`Σ(prix typique × volume) / Σ(volume)`.

Deux ancrages sont montrés :

- VWAP journalière : le cumul repart à zéro au début de la nouvelle session fictive ;
- VWAP hebdomadaire : le cumul se poursuit sur l'ensemble de la séquence.

Les bandes éventuelles ne font pas partie de la VWAP elle-même ; elles reposent sur des calculs supplémentaires.

### Volume Profile et Value Area

Les 10 niveaux du profil totalisent 2 195 unités, soit le même volume agrégé que les 12 bougies. Cette distribution par prix est une **allocation fictive dédiée à l'exercice** : les seuls OHLC d'une bougie ne permettent pas de reconstituer précisément les échanges à chaque prix.

Le POC correspond au niveau qui concentre le plus grand volume. La Value Area peut être réglée de 50 à 85 %, avec 70 % par défaut.

Convention pédagogique utilisée dans cette simulation : partir du POC, comparer les deux niveaux adjacents encore disponibles, ajouter le plus volumineux (le plus proche du POC en cas d'égalité), puis répéter jusqu'à atteindre ou dépasser la cible. Les niveaux sont inclus en entier. Les plateformes peuvent appliquer des méthodes ou paramètres différents ; cette règle n'est pas présentée comme universelle.

### TPO

Le profil TPO utilise quatre blocs fictifs de 15 minutes (A, B, C et D). Chaque lettre représente la présence du prix dans ce bloc. Les prix visités sont déclarés dans le jeu de données ; ils ne sont pas déduits des seules bougies OHLC.

Le nombre de lettres indique le nombre de blocs temporels qui ont visité ce prix. Il ne représente ni le volume échangé ni le nombre de transactions.

## Accessibilité et expérience

- Les graphiques SVG possèdent un titre et une description accessible (`title` / `desc`).
- Les éléments graphiques essentiels disposent de titres natifs au survol pour afficher les valeurs et unités.
- Le footprint possède un tableau associé ; les séries CVD, OI, VWAP, Volume Profile et TPO disposent de tableaux dépliables.
- Les libellés, unités, signes et positions complètent les couleurs ; le sens ne dépend pas exclusivement du vert et du rouge.
- Les interactions principales utilisent des contrôles HTML natifs : curseur, cases à cocher, boutons et sélecteurs.
- Les états et résultats dynamiques sont annoncés avec des zones `role="status"` et `aria-live` lorsque nécessaire.
- Les tableaux peuvent défiler horizontalement sur les petits écrans.
- Les styles respectent une séparation par préfixe et les règles existantes de réduction des animations.

## Validation attendue

La suite `chapter13-visualizations.test.js` contrôle notamment :

- cohérence du jeu de données et correspondance tape / footprint / première bougie ;
- calcul du prix moyen pondéré VWAP et remise à zéro journalière ;
- calcul du Delta et du CVD selon la méthode et l'ancrage ;
- divergence descriptive entre le prix et le CVD ;
- calcul du POC et de la Value Area ;
- distinction entre blocs TPO et volume échangé ;
- présence des quatre combinaisons prix / Open Interest ;
- contrats SVG et repères graphiques ;
- alternatives tabulaires accessibles et structure des panneaux ;
- intégration sur le véritable HTML du chapitre dans la CI, préservation octet pour octet du chapitre 11, du sommaire et du quiz du chapitre 13 ;
- ordre de chargement des scripts et de la feuille de style dans `index.html`.

La validation finale reste à réaliser sur la Preview Vercel correspondant au commit de la PR : chargement du chapitre, interactions, console, navigation du sommaire et rendu à 1440, 768, 390 et 360 px. Les tests Node ne remplacent pas cette recette navigateur.

## Sources de méthode à conserver dans le cours

Les documents de référence aident à expliquer des méthodes propres à des plateformes ; leurs paramètres ne doivent pas être transformés en règles universelles.

- Coinbase — [Advanced Trade order types](https://help.coinbase.com/en/coinbase/trading-and-funding/advanced-trade/order-types) : ordres au marché et limites, exécutions partielles et prix d'exécution.
- TradingView — [Volume Footprint charts](https://www.tradingview.com/support/solutions/43000726164-volume-footprint-charts-a-complete-guide/) : lecture par niveau, bid/ask, Delta, POC et déséquilibres.
- TradingView — [Cumulative Volume Delta](https://www.tradingview.com/support/solutions/43000725058-cumulative-volume-delta/) : méthodes de classement, intrabars et ancrage.
- CME Group — [Open Interest](https://www.cmegroup.com/education/lessons/open-interest) : contrats ouverts et distinction avec le volume.
- CME Group — [What is Volume?](https://www.cmegroup.com/education/courses/introduction-to-futures/what-is-volume) : définition du volume de contrats.
- TradingView — [VWAP](https://www.tradingview.com/support/solutions/43000502018-volume-weighted-average-price-vwap/) : prix typique, pondération et périodes d'ancrage.
- TradingView — [Volume Profile basics](https://www.tradingview.com/support/solutions/43000502040-volume-profile-indicators-basic-concepts/) : POC, Value Area, VAH/VAL et paramètres.
- TradingView — [TPO charts](https://www.tradingview.com/support/solutions/43000725590-time-price-opportunity-charts-explained/) : périodes de temps par prix.

**Note éditoriale :** consulter à nouveau les documents techniques au moment de publier le chapitre. Les séries de démonstration sont fictives, et le cours reste éducatif ; il ne fournit aucun signal ni conseil en investissement.