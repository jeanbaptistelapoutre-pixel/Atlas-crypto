# Chapitre 13 — Carnet d'ordres et microstructure
## Cadre éditorial, pédagogique et visuel — version de conception 1

- Parcours : Partie III — Marchés
- Position : chapitre 13, après les chapitres 11 (formation des prix) et 12 (chandeliers et volumes)
- Question directrice : **Que se passe-t-il entre une intention, un ordre et une transaction ?**
- Durée cible : environ 50 minutes, hors approfondissements facultatifs
- Public : débutant ayant suivi les chapitres 11 et 12 ; aucun prérequis de trading dérivé
- Données des exemples et simulateurs : fictives, identifiées comme telles
- Référence éditoriale : `docs/PLAN-PARCOURS-MARCHES-11-20.md`

---

## 1. Intention pédagogique

Le chapitre doit faire passer le lecteur de la lecture du prix et du volume à la compréhension de la microstructure : les règles et mécanismes qui organisent la rencontre des ordres et la production des transactions.

Il ne doit pas devenir un catalogue d'indicateurs. Le lecteur suit d'abord le parcours d'un ordre, observe les transactions réellement exécutées, puis découvre les représentations construites à partir de ces données.

**Règle centrale : montrer le mécanisme avant de nommer l'indicateur.**

### Promesse au lecteur

À la fin du cours, le lecteur doit pouvoir expliquer comment un carnet d'ordres fonctionne, distinguer les intentions affichées des échanges exécutés, lire un flux de transactions, comprendre la construction d'un footprint, d'un delta et d'un CVD, situer ces données avec le Volume Profile, la VWAP et le TPO, puis identifier ce que l'Open Interest, le funding et les cartes de liquidations apportent — et surtout ce qu'ils ne prouvent pas.

### Objectifs d'apprentissage observables

Le lecteur saura :

1. Reconstituer le trajet d'un ordre depuis sa soumission jusqu'à son exécution, son exécution partielle, son maintien dans le carnet ou son annulation.
2. Lire les deux côtés d'un carnet : bid, ask, meilleur prix, spread, niveaux et profondeur affichée.
3. Distinguer ordre au marché, ordre limite, liquidité maker et exécution taker, sans supposer que le nom de l'ordre suffit à déterminer son rôle.
4. Lire une liste de transactions exécutées et expliquer ce que désigne le côté agressif lorsque la source le fournit.
5. Expliquer comment un footprint, un delta et un CVD sont construits, et pourquoi leur calcul peut varier selon le fournisseur de données.
6. Distinguer Volume Profile, VWAP et TPO : distribution du volume, moyenne pondérée et temps passé à chaque prix.
7. Définir l'Open Interest et distinguer une création, une clôture et un transfert de positions entre participants.
8. Expliquer le rôle du funding des contrats perpétuels et distinguer une carte de liquidations estimée d'une liquidation réellement exécutée.

### Prérequis et limites

- Le chapitre 11 fournit les bases du prix de transaction, du bid/ask, du spread, de la liquidité et du slippage.
- Le chapitre 12 fournit les bases des chandeliers, du volume, des unités de temps et des limites d'un graphique OHLC.
- Les chapitres 17 et 18 approfondiront la gestion du risque, la marge et la liquidation. Le chapitre 13 ne doit pas se substituer à ces cours.
- Les marchés spot, les futures à échéance et les contrats perpétuels doivent être distingués chaque fois que cela change le sens d'une donnée.
- Un carnet est propre à une plateforme et à un produit. Il ne représente pas nécessairement toute la liquidité disponible sur l'ensemble des marchés.
- Les méthodes de calcul, les champs de données, les priorités d'exécution et les horaires de financement peuvent varier d'une plateforme et d'un contrat à l'autre.

---

## 2. Fil conducteur : suivre un ordre jusqu'à la transaction

Le lecteur suit un même scénario fictif tout au long du cours.

### Carnet initial — exemple entièrement fictif

| Côté vendeur (ask) | Quantité | Prix | Quantité | Côté acheteur (bid) |
|---|---:|---:|---:|---|
| Vente | 4 | 100,05 | — | — |
| Vente | 6 | 100,10 | — | — |
| Vente | 10 | 100,15 | — | — |
| — | — | 100,00 | 5 | Achat |
| — | — | 99,95 | 8 | Achat |
| — | — | 99,90 | 12 | Achat |

Un ordre d'achat au marché de 6 unités arrive :

- 4 unités sont exécutées à 100,05 ;
- 2 unités sont exécutées à 100,10 ;
- le prix moyen pondéré est environ 100,0667 ;
- le premier niveau vendeur est consommé et le second est réduit de 2 unités ;
- le dernier prix exécuté est 100,10 dans ce scénario.

Le lecteur voit en parallèle :
- le carnet avant et après l'ordre ;
- les deux exécutions qui apparaissent dans le tape ;
- la quantité consommée à chaque niveau ;
- le prix moyen par rapport au meilleur ask initial ;
- le calcul de slippage, présenté comme un résultat de cet exemple et non comme une promesse de prix.

Ce même événement sert ensuite à expliquer le volume exécuté, le côté agressif, le footprint et le delta.

### Garde-fou du scénario

Les chiffres ci-dessus sont pédagogiques. Le simulateur n'est ni connecté à une plateforme, ni une reproduction complète d'un moteur d'appariement. Les règles de priorité sont présentées comme un exemple de fonctionnement propre à certaines places, pas comme une règle universelle de tous les exchanges.

---

## 3. Plan détaillé du cours

### Ouverture — Le prix ne raconte pas toute l'histoire

**Question d'accroche :** deux périodes affichent une bougie presque identique. Les transactions et les ordres qui ont produit cette bougie sont-ils nécessairement les mêmes ?

Introduire l'idée que plusieurs couches d'information coexistent :
- le prix résume des transactions passées ou en cours ;
- le carnet présente des ordres visibles en attente ;
- le tape présente des transactions exécutées ;
- les outils d'order flow classent ou regroupent les échanges selon des règles de calcul ;
- les données de dérivés décrivent des contrats et des positions ouvertes, et non le marché spot dans son ensemble.

Ne pas donner les acronymes dès l'ouverture.

### Section 1 — Une intention n'est pas encore une transaction

**Objectif :** comprendre le cycle de vie d'un ordre.

Déroulé :
1. Un participant choisit un instrument, un côté, une quantité et des conditions.
2. La plateforme valide et reçoit l'ordre.
3. L'ordre est soit immédiatement apparié, soit inscrit dans le carnet, soit rejeté/annulé selon ses conditions.
4. Une exécution peut être complète ou partielle.
5. Les exécutions alimentent les données de transactions.
6. Le carnet est mis à jour à la suite des exécutions, annulations et nouveaux ordres.

Visuel : chaîne animée en six étapes « intention → ordre reçu → appariement ou attente → exécution(s) → tape et mise à jour du carnet ».

Point de vigilance : un ordre affiché peut être modifié ou annulé avant exécution. Une transaction, elle, correspond à un échange effectivement exécuté selon les règles de la place.

### Section 2 — Lire le carnet d'ordres (DOM)

Introduire le terme **Depth of Market (DOM)** après avoir montré deux colonnes d'ordres en attente.

Notions :
- bid : prix et quantités proposés à l'achat ;
- ask : prix et quantités proposés à la vente ;
- meilleur bid et meilleur ask ;
- spread ;
- niveaux de prix ;
- profondeur affichée ;
- quantité disponible à proximité du meilleur prix.

Expliquer que la profondeur affichée est un état observable à un instant donné, pas une promesse de liquidité future. Les ordres peuvent disparaître, être déplacés ou n'être que partiellement visibles. Certaines places autorisent des ordres iceberg ou des quantités non affichées.

Visuel : carnet vertical lisible, niveaux de prix, colonnes quantité, barres de profondeur et repères du meilleur bid/ask. Les couleurs doivent être doublées de libellés, signes ou positions afin que l'information ne dépende jamais uniquement de la couleur.

À ne pas conclure : une grande quantité affichée ne prouve ni qu'elle sera exécutée, ni qu'elle appartient à un acteur unique, ni qu'elle représente toute la liquidité du marché.

### Section 3 — Comment un ordre rencontre l'autre

Présenter le mécanisme de confrontation avant les termes maker/taker.

- Un ordre au marché cherche une exécution immédiate aux prix disponibles ; il peut consommer plusieurs niveaux et être exécuté partiellement si la quantité disponible ou les protections de la plateforme l'imposent.
- Un ordre limite fixe un prix maximal d'achat ou minimal de vente. Il peut rester en attente, mais peut aussi être immédiatement exécutable s'il croise les ordres opposés.
- **Maker** : ordre qui ajoute de la liquidité au carnet.
- **Taker** : ordre qui consomme une liquidité déjà disponible.

Présenter la priorité prix-temps comme un exemple explicite : sur une place appliquant cette règle, le meilleur prix passe avant les prix moins avantageux, puis les ordres au même prix sont départagés selon leur ordre d'arrivée. Ne jamais présenter cette règle comme universelle.

Encadré « trois confusions à éviter » :
- ordre limite ne signifie pas toujours maker ;
- ordre au marché ne garantit pas un prix ;
- une exécution partielle n'est pas nécessairement une erreur.

### Section 4 — Le tape : regarder les échanges réellement exécutés

Introduire **Time & Sales**, ou tape, comme une liste chronologique des transactions exécutées.

Champs possibles à montrer :
- horodatage ;
- prix ;
- quantité ;
- identifiant ou séquence de transaction lorsque disponible ;
- côté agressif lorsque fourni par la source.

Expliquer le côté agressif avec une transaction simple :
- un ordre acheteur qui vient consommer un ask est classé comme achat agressif ;
- un ordre vendeur qui vient consommer un bid est classé comme vente agressive.

Chaque transaction possède toujours un acheteur et un vendeur. « Achat agressif » ne signifie donc pas qu'il y avait un acheteur sans vendeur, ni qu'il existe davantage d'acheteurs que de vendeurs en nombre de personnes.

Les données peuvent fournir directement le côté agressif ou obliger le fournisseur à l'estimer. Il faut nommer la méthode employée et signaler son niveau de précision.

Visuel : le simulateur du carnet fait apparaître deux transactions dans le tape au moment où le marché achète les niveaux ask.

### Section 5 — Le footprint : où le volume a-t-il été exécuté ?

Introduire le **volume footprint** après le carnet et le tape.

Expliquer qu'un footprint répartit le volume exécuté entre plusieurs niveaux de prix à l'intérieur d'une bougie. Il ne montre pas les ordres encore en attente dans le carnet.

Présenter :
- colonne achat agressif et colonne vente agressive ;
- volume total par niveau ;
- delta par niveau ;
- déséquilibre (imbalance) ;
- POC (niveau de prix où le volume de la période est le plus élevé), si ce repère est activé.

Illustration : reprendre le scénario fictif du carnet, puis montrer comment les deux exécutions à 100,05 et 100,10 peuvent apparaître dans une représentation par niveau de prix.

Garde-fou essentiel : le classement achat/vente dépend des données et de l'algorithme. Certaines plateformes utilisent le côté agressif fourni par la place ; d'autres déduisent le sens à partir de données intrabarres, des bid/ask ou du mouvement des ticks. Les footprints ne sont donc pas nécessairement identiques entre fournisseurs.

Ne pas présenter un déséquilibre comme une preuve de mouvement futur.

### Section 6 — Delta et CVD : classer, soustraire, accumuler

Commencer avec deux quantités fictives :
- volume classé comme achat agressif : 120 unités ;
- volume classé comme vente agressive : 95 unités.

`Delta = volume acheteur agressif − volume vendeur agressif`

Delta de l'exemple : +25 unités.

Puis expliquer le **Cumulative Volume Delta (CVD)** : il additionne les deltas successifs pendant une période d'ancrage définie. Le point de départ, la période de remise à zéro, la granularité intrabarre et la méthode de classification influencent le résultat.

Interaction :
- choisir entre trois fenêtres fictives ;
- modifier la méthode de classification ;
- observer l'effet sur le delta et le CVD ;
- afficher clairement la période d'ancrage et la méthode utilisée.

Limites :
- un delta positif n'est pas une prévision haussière ;
- un CVD ne représente pas un décompte de personnes ;
- comparer CVD Spot et CVD multi-venues exige de vérifier l'univers de marchés, les plateformes, les unités, la méthode de classement et l'ancrage ;
- le classement peut être estimé ;
- une granularité plus fine peut améliorer la précision locale, mais réduire la profondeur historique disponible ;
- deux fournisseurs peuvent produire des valeurs différentes à partir de méthodes ou de données distinctes.

### Complément de synthèse — Volume Profile, VWAP et TPO

Ne pas confondre ces représentations avec le carnet ou le footprint :
- **Volume Profile** : histogramme du volume échangé par niveau de prix sur une plage sélectionnée ; POC pour le niveau de volume maximal, VAH/VAL pour les bornes de la zone de valeur calculée selon un pourcentage paramétrable (souvent 70 % par défaut sur certains outils).
- **VWAP** : prix moyen pondéré par le volume depuis un ancrage ; les variantes journalière et hebdomadaire couvrent des fenêtres distinctes. La source de prix, la session et le fuseau horaire peuvent influer sur le calcul.
- **TPO / Market Profile** : répartition du temps passé à chaque niveau, en tranches temporelles ; ce n'est pas une mesure du volume échangé.

Garde-fous : un niveau POC, VAH, VAL ou VWAP est un repère descriptif, pas un support/résistance garanti. Certains Volume Profiles séparent le volume « up/down » à partir de la direction des barres ; cela ne correspond pas nécessairement à un classement réel bid/ask ou achat/vente agressif. Vérifier la méthodologie du fournisseur.

### Section 7 — Open Interest : combien de contrats restent ouverts ?

Réserver explicitement cette partie aux **marchés dérivés**.

Définition : l'Open Interest (OI) représente le nombre de contrats encore ouverts, ou leur valeur selon l'unité publiée par le fournisseur. Ce n'est pas le volume échangé pendant la période.

Construire une table de cas :
- un participant ouvre une position et sa contrepartie ouvre la position opposée : OI augmente d'un contrat ;
- les deux participants ferment leurs positions opposées : OI diminue d'un contrat ;
- un côté ouvre tandis que l'autre ferme : OI reste inchangé.

Chaque contrat ouvert associe une position longue et une position courte. L'OI seul ne montre donc pas un déséquilibre net entre longs et shorts et ne permet pas de déduire à lui seul qui « accumule ».

Expliquer les unités : contrats, base asset, quote asset ou valeur notionnelle selon le produit et la plateforme. Comparer uniquement des séries de même périmètre et d'unité compatible.

Interaction : trois transactions fictives ; le lecteur choisit si l'OI monte, baisse ou reste stable, puis reçoit une explication.

### Section 8 — Funding : le mécanisme propre aux contrats perpétuels

Introduire le funding après avoir distingué spot, futures à échéance et perpétuels.

Définition : paiement périodique entre détenteurs de positions longues et courtes sur certains contrats perpétuels, destiné notamment à rapprocher le prix du contrat de son marché de référence.

Convention courante :
- funding positif : les longs paient les shorts ;
- funding négatif : les shorts paient les longs.

Préciser que le calcul, les limites, la périodicité et l'heure de règlement dépendent du contrat et de la plateforme. Ne pas enseigner « toutes les huit heures » comme une règle universelle.

Exemple chiffré simple :
- valeur notionnelle fictive : 10 000 USDT ;
- funding fictif : +0,01 % ;
- paiement théorique : 1 USDT pour une position éligible au moment du règlement, selon les règles du contrat.

Ne pas faire croire que le funding est une commission de plateforme ou qu'un taux positif constitue à lui seul un signal de retournement.

Visuel : frise montrant contrat perpétuel, prix de référence, prime/décote et transfert entre positions opposées. Éviter les formules propres à un fournisseur au milieu du cours général ; les placer en note de source ou en complément.

### Section 9 — Cartes de liquidations : observer une estimation, pas une certitude

Expliquer d'abord le mécanisme général : une position dérivée peut être liquidée lorsque les conditions de marge prévues par la plateforme ne sont plus respectées. Le prix de référence utilisé pour déclencher la liquidation peut être un mark price et non le dernier prix échangé ; cela dépend des règles du contrat.

Distinguer soigneusement :
1. **Liquidations exécutées** : événements rapportés par une source de marché pour des positions effectivement liquidées, avec les limites de couverture de cette source.
2. **Carte ou heatmap de liquidations estimées** : représentation modélisée de zones de prix où des positions pourraient être liquidées selon des hypothèses.

Mention obligatoire : les intensités fournies par certains agrégateurs sont calculées par modèle et ne sont ni les montants réellement liquidés, ni une somme certaine en dollars/USDT.

Visuel : heatmap fictive avec échelle temporelle et niveaux de prix, assortie d'une légende indiquant « intensité estimée — données fictives ». L'utilisateur peut sélectionner un niveau pour lire les hypothèses et limites.

Ne pas enseigner que le prix est « attiré » vers une zone, qu'une liquidation va nécessairement se produire ou qu'une carte permet de prédire une cible.

### Section 10 — Cas de synthèse : plusieurs couches, une seule observation

Présenter une séquence fictive où :
- le prix progresse ;
- le delta classé est positif ;
- le CVD augmente ;
- l'OI augmente sur un contrat dérivé ;
- le funding est positif ;
- une carte modélisée montre une concentration potentielle à certains niveaux.

Demander au lecteur de séparer :
- les faits directement observés ;
- les données classées ou estimées ;
- les hypothèses possibles ;
- les conclusions impossibles à tirer.

Réponse attendue : davantage de volume a été classé dans le sens acheteur selon la méthode indiquée ; l'OI du contrat suivi a progressé ; le funding est positif selon les conventions de ce contrat ; la carte représente une estimation de zones possibles. Cela ne permet pas de conclure que « les longs contrôlent le marché », que le prix doit monter ou qu'une zone de liquidation sera atteinte.

### Synthèse finale

Récapitulatif visuel en cinq couches :

1. **Carnet** : intentions affichées et profondeur visible.
2. **Matching** : règles qui confrontent les ordres.
3. **Tape** : transactions exécutées.
4. **Footprint / Delta / CVD** : regroupements et classifications des échanges.
5. **Volume Profile / VWAP / TPO** : contexte de volume, prix moyen pondéré et temps passé par niveau.
6. **OI / Funding / Liquidations** : informations propres aux contrats dérivés, à interpréter selon leur méthode et leur périmètre.

---

## 4. Expériences interactives à construire

### Interaction A — Simulateur « du carnet au tape » (expérience principale)

Contrôles :
- côté : achat ou vente ;
- type : marché ou limite ;
- quantité ;
- prix limite lorsque nécessaire ;
- bouton d'exécution ;
- bouton de réinitialisation.

Éléments réactifs :
- carnet avant/après ;
- niveaux consommés ;
- exécutions produites ;
- tape chronologique ;
- quantité exécutée et restante ;
- prix moyen ;
- slippage par rapport au meilleur prix initial ;
- explication textuelle du résultat.

Critères :
- le moteur de simulation doit utiliser des calculs déterministes ;
- les quantités et prix doivent respecter la précision choisie ;
- une quantité supérieure à la profondeur disponible doit produire une exécution partielle et une quantité restante explicite ;
- le simulateur doit signaler les hypothèses simplificatrices (pas de latence, pas d'annulations concurrentes, pas de frais, pas de carnet multi-plateformes) ;
- aucune donnée réelle ni ordre réel ne doit être transmis.

### Interaction B — Constructeur Delta / CVD / Footprint

Contrôles :
- volumes fictifs par transaction et par niveau ;
- méthode de classification (agresseur fourni ou estimation simplifiée) ;
- période d'ancrage du CVD ;
- regroupement temporel.

Affichages :
- volumes acheteur/vendeur classés ;
- delta par niveau et par période ;
- CVD cumulé ;
- mention visible de la méthode de calcul.

Critères :
- une méthode de classification doit être explicitée ;
- les valeurs du CVD doivent se réinitialiser exactement selon la période sélectionnée ;
- aucun indicateur ne doit être décrit comme une preuve de direction future.

### Interaction C — Comprendre l'Open Interest

Proposer trois cartes de transactions successives. Pour chaque cas, demander au lecteur de prédire la variation de l'OI avant de révéler le résultat.

Montrer les deux contreparties et indiquer explicitement si chacune ouvre ou ferme sa position.

### Éventuel complément visuel — heatmap

Une heatmap fictive peut être interactive au survol/clic, mais elle ne doit pas représenter de données live ou de montants de liquidation certains.

---

## 5. Quiz et évaluation

Prévoir 12 à 13 questions, avec réponse et explication après chaque choix, en conservant une couverture équilibrée des mécanismes essentiels et des outils de contextualisation ajoutés.

Répartition recommandée :
1. Un ordre en attente est-il une transaction ?
2. Que représente le meilleur bid et le meilleur ask ?
3. Qu'arrive-t-il à un ordre au marché plus grand que le premier niveau ?
4. Une limite peut-elle être exécutée immédiatement ?
5. Que signifie maker/taker dans le contexte de la place étudiée ?
6. Que décrit le côté agressif d'une transaction ?
7. Quelle différence entre carnet et tape ?
8. Comment le Delta est-il calculé et pourquoi varie-t-il selon la méthode ?
9. Que mesure le CVD et quand son cumul est-il réinitialisé ?
10. Dans quels cas l'OI augmente-t-il, baisse-t-il ou reste-t-il stable ?
11. Que signifie un funding positif selon la convention du contrat étudié ?
12. Une carte de liquidations montre-t-elle les montants réellement exécutés ?
13. Quelle différence entre la distribution de volume du Volume Profile et la représentation du temps passé à chaque prix dans un TPO ?

Le quiz doit tester la compréhension des mécanismes, pas la mémorisation brute des acronymes. Au moins trois questions doivent présenter un mini-scénario et demander une interprétation prudente. Une question doit tester le périmètre des CVD Spot et multi-venues ; une autre doit distinguer Volume Profile et TPO.

---

## 6. Glossaire prévisionnel

Définir au premier usage et inclure dans le glossaire contextuel :
- carnet d'ordres ;
- DOM (Depth of Market) ;
- bid ;
- ask ;
- spread ;
- profondeur ;
- ordre au marché ;
- ordre limite ;
- ordre maker ;
- ordre taker ;
- priorité prix-temps ;
- ordre iceberg ;
- exécution partielle ;
- tape / Time & Sales ;
- côté agressif / aggressor side ;
- footprint ;
- imbalance ;
- POC (Point of Control) ;
- VPOC (Volume Point of Control), libellé utilisé par certains outils pour préciser le POC issu du volume ;
- Volume Profile ;
- VAH / VAL (Value Area High / Low) ;
- VWAP (Volume Weighted Average Price) ;
- TPO (Time Price Opportunity) ;
- delta ;
- CVD (Cumulative Volume Delta) ;
- Open Interest ;
- contrat à terme ;
- contrat perpétuel ;
- funding rate ;
- mark price ;
- liquidation ;
- liquidation heatmap.

Ne pas présenter tous les termes dans l'introduction. Ils apparaissent au fil du cours, après l'explication de leur mécanisme.

---

## 7. Direction visuelle et expérience utilisateur

### Langage graphique

S'appuyer sur la famille visuelle des chapitres 11 et 12 et leurs feuilles CSS existantes. Ne pas créer un thème graphique indépendant.

Ambiance : terminal de marché pédagogique, mais moins dense qu'un terminal professionnel. Chaque visuel doit rester compréhensible pour un débutant.

### Composants majeurs

1. **Schéma de cycle d'ordre** : animation ou séquence étape par étape.
2. **Carnet DOM** : colonne des bids, colonne des asks, meilleur prix, spread et barres de profondeur.
3. **Tape** : tableau horodaté des transactions avec côté agressif explicitement étiqueté.
4. **Footprint** : grille prix × volumes classés, avec un POC clairement indiqué.
5. **Delta / CVD** : petit graphique synchronisé avec le prix et une explication de la méthode.
6. **Volume Profile / VWAP / TPO** : distinguer histogramme de volume, moyenne pondérée et temps passé par niveau ; afficher les ancrages et unités.
7. **Open Interest / Funding** : panneaux séparés du spot, avec un badge textuel « dérivés ».
8. **Heatmap** : échelle et avertissement « intensité modélisée, pas montants réalisés ».

### Règles d'accessibilité

- Aucun sens transmis uniquement par vert/rouge.
- Légendes, unités et descriptions textuelles pour chaque graphique.
- Interactions utilisables à la souris, au toucher et au clavier.
- Focus visible, libellés accessibles, retours de calcul annoncés correctement.
- Les tableaux du DOM restent lisibles sur mobile ; privilégier un affichage simplifié et non une compression illisible.
- Respect de `prefers-reduced-motion`.
- Chaque expérience possède un état initial, une action de réinitialisation et un retour explicatif.

---

## 8. Architecture technique envisagée

Fichier de contenu : `lessons-markets.js`, où le chapitre 11 est déjà déclaré. Le chapitre 13 doit s'ajouter dans le même objet `window.ATLAS_LESSONS`, sans modifier le contenu du chapitre 11.

Feuille CSS : créer un fichier de styles dédié au chapitre 13 si cela devient nécessaire, puis l'inclure explicitement dans `index.html`. Réutiliser les conventions de `market-courses.css` et `markets-visual-refresh.css` avant de créer de nouvelles classes.

JavaScript :
- interactions initialisées par le mécanisme existant `initLessonInteractions` de `app.js` ;
- fonctions isolées et nommées avec le préfixe `m13-` ou `atlasM13` ;
- aucune dépendance externe nécessaire ;
- aucun appel réseau ;
- aucune donnée de marché live ;
- pas de modification de la progression ou de la navigation globale sauf nécessité démontrée.

Les chapitres 11 et 12, leur CSS et leur contenu doivent rester intacts.

---

## 9. Sources et garde-fous documentaires

Les sources servent à vérifier les mécanismes. Les règles propres à un exchange ne doivent pas être transformées en règles universelles.

### Matching, carnet et types d'ordres

- Coinbase — [Advanced Trade order types](https://help.coinbase.com/en/coinbase/trading-and-funding/advanced-trade/order-types) : différences entre ordres au marché et limites, exécutions en plusieurs prix et risques de prix.
- Coinbase — [Trading Rules](https://www.coinbase.com/legal/trading_rules) : exemple documenté d'appariement, de priorité prix-affichage-temps et d'ordres iceberg. À utiliser comme exemple de règles d'une place, non comme standard universel.

### Volume, footprint, profils et VWAP

- TradingView — [Volume Profile indicators: basic concepts](https://fr.tradingview.com/support/solutions/43000502040/) : POC, VAH/VAL, Value Area, méthode d'affectation up/down et paramètres du profil. La page décrit la méthode TradingView, pas une règle universelle.
- TradingView — [Volume Weighted Average Price (VWAP)](https://www.tradingview.com/support/solutions/43000502018-volume-weighted-average-price-vwap/) : pondération par volume, source de prix et périodes d'ancrage.
- TradingView — [Time Price Opportunity (TPO) charts explained](https://www.tradingview.com/support/solutions/43000725590-time-price-opportunity-charts-explained/) : construction des profils temporels et tranches de temps.

### Volume, footprint et delta

- TradingView — [Volume Footprint charts](https://www.tradingview.com/support/solutions/43000726164-volume-footprint-charts-a-complete-guide/) : distribution par niveau de prix, classification des volumes, méthodes fondées sur le côté agressif, le bid/ask ou les mouvements intrabarres, et limites de profondeur des données tick.
- TradingView — [Cumulative Volume Delta](https://www.tradingview.com/support/solutions/43000725058-cumulative-volume-delta/) : principe du calcul, période d'ancrage et méthodes de classification.
- CME Group — [What is Volume?](https://www.cmegroup.com/education/courses/introduction-to-futures/what-is-volume) : le volume compte les contrats échangés mais ne révèle pas à lui seul si les participants ouvrent ou ferment leurs positions.

### Open Interest

- CME Group — [Open Interest](https://www.cmegroup.com/education/lessons/open-interest) : nombre de contrats encore ouverts et distinction avec le volume échangé.
- Binance Developer Documentation — [Open Interest Statistics, COIN-M Futures](https://developers.binance.com/docs/derivatives/coin-margined-futures/market-data/rest-api/Get-Funding-Info) : exemple de champs, unités et granularités publiés par une API. Vérifier la spécification exacte de l'endpoint avant toute citation technique dans le cours.

### Funding et mark price

- Binance Futures — [Introduction to Funding Rates](https://www.binance.com/en/support/faq/detail/360033525031) : paiements entre positions longues et courtes, rôle de l'ancrage et variabilité possible de l'intervalle de financement.
- Bybit — [Mark Price Calculation](https://www.bybit.com/en/help-center/article/Mark-Price-Calculation-Perpetual-Expiry-Contracts) : exemple de mark price et de mécanisme de liquidation propre à une plateforme. Ne pas généraliser sa formule à tous les exchanges.

### Cartes de liquidations

- CoinGlass — [Pair Liquidation Map](https://docs.coinglass.com/reference/liquidation-map) : documentation explicite sur l'intensité de liquidation calculée par modèle et la différence avec les montants réellement exécutés.
- CoinGlass — [Pair Liquidation Heatmap](https://docs.coinglass.com/reference/liquidation-heatmap) : données sur axes temps/prix et intensité modélisée.

### Discipline de publication

- Date de consultation des sources de cette version : 1er décembre 2026.
- À la rédaction du cours, vérifier à nouveau les pages techniques, les URL, les définitions et les éventuels changements de règles.
- Dater les affirmations susceptibles d'évoluer.
- Indiquer la place, le produit et l'unité lorsqu'une statistique dépend de ces paramètres.
- Distinguer documentation officielle, documentation d'un fournisseur d'outil et modèle propriétaire d'un agrégateur.

---

## 10. Critères d'acceptation éditoriaux et fonctionnels

Le chapitre ne sera considéré comme prêt que lorsque les points suivants auront été vérifiés :

### Pédagogie
- [ ] Chaque terme est introduit après une explication concrète du mécanisme.
- [ ] Le cours distingue clairement ordres affichés, ordres exécutés et estimations.
- [ ] Spot, futures à échéance et perpétuels ne sont jamais confondus.
- [ ] Les limites du côté agressif, du footprint, du delta et du CVD sont expliquées, y compris les différences de périmètre entre CVD Spot et multi-venues.
- [ ] Volume Profile, VWAP et TPO sont distingués et leurs paramètres sont explicités.
- [ ] L'OI n'est jamais présenté comme une mesure de biais net long/short.
- [ ] Le funding n'est pas présenté comme un signal directionnel autonome.
- [ ] Les cartes de liquidations sont explicitement qualifiées d'estimations lorsqu'elles sont modélisées.
- [ ] Les données fictives sont signalées dans les textes et les graphiques.
- [ ] Le quiz possède des explications exactes pour chaque choix.

### Visuel et interactivité
- [ ] Le simulateur du carnet produit des exécutions cohérentes avec son carnet fictif.
- [ ] Les prix moyens, quantités exécutées et quantités restantes sont mathématiquement cohérents.
- [ ] Les évolutions du carnet et du tape sont synchronisées.
- [ ] Le Delta et le CVD suivent précisément la méthode sélectionnée.
- [ ] Les simulations sont réinitialisables.
- [ ] Les graphiques ont titre, axes, unités, légende et description accessible.
- [ ] Le rendu desktop et mobile est lisible.
- [ ] Le clavier et les technologies d'assistance peuvent utiliser les interactions.

### Intégration
- [ ] Le chapitre 13 apparaît comme approfondi dans le catalogue.
- [ ] La navigation interne pointe sur les bons identifiants.
- [ ] Le glossaire contextuel fonctionne sans dégrader le texte.
- [ ] La progression et le quiz utilisent les mécanismes existants.
- [ ] Les chapitres 11 et 12 n'ont pas été modifiés.
- [ ] Aucun changement de Production ou de la PR #18 n'a été effectué.

---

## Décision de conception

Le chapitre 13 sera une leçon progressive qui suit un ordre unique :

**intention → ordre → carnet → appariement → transaction → tape → footprint → delta/CVD → Volume Profile/VWAP/TPO → OI/funding → estimations de liquidations.**

La réussite du chapitre ne sera pas mesurée au nombre d'indicateurs affichés, mais à la capacité du lecteur à expliquer précisément ce que chaque couche de données montre, ce qu'elle masque et quelles conclusions restent impossibles.
