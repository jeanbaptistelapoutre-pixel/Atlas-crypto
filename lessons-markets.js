/* Atlas Crypto — Marchés & trading
 * Chapitre 11 : offre, demande et formation des prix.
 * Les données des simulations sont fictives et les schémas conceptuels ne sont pas des données de marché.
 */
window.ATLAS_LESSONS = window.ATLAS_LESSONS || {};
Object.assign(window.ATLAS_LESSONS, {
  11: {
    minutes: 24,
    level: 'Débutant · aucun prérequis de trading',
    objectives: [
      'Distinguer le dernier prix échangé, un prix affiché et une estimation de valeur.',
      'Expliquer comment les ordres d’achat et de vente se rencontrent.',
      'Lire les notions de bid, ask, spread et profondeur dans un carnet simple.',
      'Comprendre pourquoi un ordre au marché peut être exécuté à plusieurs prix.',
      'Relier la liquidité au coût réel d’une transaction, sans la confondre avec la capitalisation.'
    ],
    toc: [
      ['m11-demarrer', 'Avant de regarder un graphique'],
      ['m11-equilibre', 'Offre, demande et prix'],
      ['m11-carnet', 'Le carnet d’ordres'],
      ['m11-liquidite', 'Liquidité, profondeur et slippage'],
      ['m11-simulation', 'Expérience : carnet fin ou profond ?'],
      ['m11-cas', 'Lire une situation de marché'],
      ['m11-glossaire', 'Glossaire'],
      ['m11-retenir', 'À retenir'],
      ['m11-quiz', 'Vérifier ses acquis'],
      ['m11-sources', 'Sources']
    ],
    html: `
      <div class="lesson-objectives" id="m11-demarrer">
        <div class="objectives-main">
          <span class="lesson-kicker">Avant de commencer · 01 / 10 du parcours marchés</span>
          <h2>Un prix n’est pas une vérité : c’est le résultat d’un échange entre des participants, à un instant précis.</h2>
          <p>Imagine deux personnes : l’une souhaite acheter un bitcoin, l’autre souhaite en vendre. Elles ne sont pas obligées d’être d’accord sur sa valeur. Il suffit qu’un acheteur accepte le prix demandé par un vendeur — ou qu’un vendeur accepte le prix proposé par un acheteur — pour qu’une transaction ait lieu.</p>
          <div class="objective-tags"><span>Débutant</span><span>24 min environ</span><span>5 objectifs</span></div>
        </div>
        <aside class="objectives-side">
          <b>À la fin de ce chapitre</b>
          <ol>
            <li>Lire les deux côtés d’un marché</li>
            <li>Comprendre le prix de la dernière transaction</li>
            <li>Repérer le spread</li>
            <li>Expliquer le coût d’un ordre important</li>
            <li>Ne plus confondre capitalisation et liquidité</li>
          </ol>
        </aside>
      </div>

      <section class="lesson-section" id="m11-point-de-depart">
        <span class="lesson-kicker">Le point de départ</span>
        <h2>Ce que signifie réellement « le prix du bitcoin est de 60 000 € »</h2>
        <p>Lorsque tu lis « BTC = 60 000 € », tu vois généralement un prix de référence affiché par une plateforme, un fournisseur de données ou un agrégateur. Ce chiffre peut être le dernier prix échangé, le prix médian entre acheteurs et vendeurs, un indice calculé à partir de plusieurs marchés ou une autre référence. Il faut donc toujours savoir <strong>quel prix est affiché, sur quelle plateforme et selon quelle méthode</strong>.</p>
        <div class="m11-price-anatomy">
          <article><span>01 · PRIX PROPOSÉ</span><b>59 990 €</b><p>Un acheteur indique le montant maximal qu’il est prêt à payer.</p></article>
          <article><span>02 · PRIX DEMANDÉ</span><b>60 010 €</b><p>Un vendeur indique le montant minimal qu’il accepte.</p></article>
          <article><span>03 · DERNIER ÉCHANGE</span><b>60 000 €</b><p>La dernière transaction enregistrée a eu lieu à ce prix.</p></article>
        </div>
        <p class="m11-caption">Exemple purement fictif. Ces trois prix peuvent être différents au même instant.</p>
        <div class="lesson-callout">
          <strong>Une distinction fondamentale</strong>
          <p>Le prix de marché n’est pas nécessairement la « vraie valeur » d’un actif. C’est le prix auquel une transaction s’est effectivement réalisée, ou une référence construite à partir de cotations. La valeur qu’une personne attribue à un actif peut différer de celle d’une autre personne. Le marché ne révèle pas une vérité objective : il agrège des décisions, des contraintes et des informations hétérogènes.</p>
        </div>
        <h3>Pourquoi le prix change-t-il ?</h3>
        <p>Parce que les participants modifient leurs propositions. Certains deviennent prêts à payer davantage ; d’autres acceptent de vendre moins cher. Des ordres arrivent, sont exécutés, modifiés ou annulés. Le prix peut aussi réagir à une information, à un besoin urgent de liquidités ou à un mouvement sur un autre marché. Nous allons séparer deux niveaux : le raisonnement économique général de l’offre et de la demande, puis le mécanisme concret d’un carnet d’ordres électronique.</p>
      </section>

      <section class="lesson-section" id="m11-equilibre">
        <span class="lesson-kicker">02 · Le modèle économique</span>
        <h2>Offre et demande : un modèle pour comprendre les pressions sur le prix</h2>
        <p>La <strong>demande</strong> représente les quantités que des acheteurs souhaitent acquérir à différents prix. Toutes choses égales par ailleurs — c’est-à-dire en supposant que les autres facteurs restent stables — une baisse du prix peut rendre l’achat accessible à davantage de personnes. L’<strong>offre</strong> représente les quantités que des vendeurs souhaitent céder à différents prix. Dans ce même modèle simplifié, un prix plus élevé peut inciter davantage de vendeurs à proposer leur actif.</p>
        <figure class="market-figure">
          <div class="market-figure-heading"><span>MODÈLE CONCEPTUEL</span><b>La rencontre de l’offre et de la demande</b></div>
          <svg class="m11-economics-chart" viewBox="0 0 720 390" role="img" aria-labelledby="m11-chart-title m11-chart-desc">
            <title id="m11-chart-title">Courbes conceptuelles d’offre et de demande</title>
            <desc id="m11-chart-desc">La courbe de demande descend lorsque la quantité augmente, la courbe d’offre monte. Leur intersection représente un prix et une quantité d’équilibre dans ce modèle simplifié.</desc>
            <defs><pattern id="m11-grid" width="48" height="42" patternUnits="userSpaceOnUse"><path d="M48 0H0V42" fill="none" stroke="#526174" stroke-width="1" opacity=".28"/></pattern></defs>
            <rect x="86" y="30" width="570" height="286" fill="url(#m11-grid)"/>
            <path d="M86 30V316H656" fill="none" stroke="#cbd5e1" stroke-width="2"/>
            <path d="M122 62C220 92 352 180 575 286" fill="none" stroke="#ef4444" stroke-width="4" stroke-linecap="round"/>
            <path d="M122 286C254 245 382 151 575 62" fill="none" stroke="#22c55e" stroke-width="4" stroke-linecap="round"/>
            <path d="M351 174V316M86 174H351" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="6 6"/>
            <circle cx="351" cy="174" r="7" fill="#38bdf8" stroke="#101923" stroke-width="3"/>
            <g fill="#e2e8f0" font-family="Arial,sans-serif" font-size="13"><text x="370" y="164">Point d’équilibre</text><text x="363" y="337">Quantité échangée</text><text x="25" y="22">Prix</text><text x="98" y="340" opacity=".7">Faible</text><text x="602" y="340" opacity=".7">Élevée</text></g>
            <text x="500" y="102" fill="#86efac" font-family="Arial,sans-serif" font-size="15" font-weight="700">OFFRE</text>
            <text x="500" y="255" fill="#fca5a5" font-family="Arial,sans-serif" font-size="15" font-weight="700">DEMANDE</text>

          </svg>
          <figcaption>Schéma pédagogique stylisé : il illustre un modèle économique, pas le carnet réel d’une plateforme crypto.</figcaption>
        </figure>
        <h3>Lire le schéma sans se tromper</h3>
        <div class="m11-two-col">
          <article><b>La demande augmente : la courbe se décale vers la droite</b><p>À chaque niveau de prix, les acheteurs souhaitent acquérir davantage. Si l’offre ne change pas, le prix et la quantité d’équilibre tendent tous deux à augmenter.</p></article>
          <article><b>L’offre diminue : la courbe se décale vers la gauche</b><p>À chaque niveau de prix, moins de quantité est proposée. Si la demande ne change pas, le prix d’équilibre tend à augmenter tandis que la quantité échangée tend à diminuer.</p></article>
        </div>
        <p>Une nouvelle règle, une variation des coûts, un changement d’anticipations ou un besoin soudain de vendre peuvent déplacer ces courbes. C’est une manière utile de raisonner sur les pressions économiques. Mais sur une plateforme électronique, les échanges sont réalisés par un moteur de négociation qui confronte des ordres précis, avec des prix et des quantités déterminés.</p>
        <div class="lesson-callout lesson-callout-muted">
          <strong>Ne confonds pas le modèle et le mécanisme</strong>
          <p>Les courbes d’offre et de demande décrivent un équilibre théorique agrégé. Le carnet d’ordres est une liste concrète d’ordres individuels à différents prix. Les deux aident à comprendre la formation des prix, mais ils ne sont pas la même représentation et le prix d’une transaction n’est pas toujours égal à un point d’équilibre théorique.</p>
        </div>
      </section>

      <section class="lesson-section" id="m11-carnet">
        <span class="lesson-kicker">03 · Le mécanisme concret</span>
        <h2>Le carnet d’ordres : les acheteurs d’un côté, les vendeurs de l’autre</h2>
        <p>Sur une plateforme qui utilise un carnet d’ordres, les participants peuvent déposer des ordres indiquant un prix et une quantité. Le carnet regroupe les ordres qui attendent une contrepartie. Il ne montre donc pas toutes les personnes intéressées par le marché : il montre les ordres présents et visibles selon les règles de cette plateforme, à cet instant.</p>
        <figure class="market-figure">
          <div class="market-figure-heading"><span>EXEMPLE FICTIF</span><b>Un carnet d’ordres simplifié</b></div>
          <div class="m11-book">
            <div class="m11-book-side asks">
              <div class="m11-book-title"><span>VENDEURS · ASK</span><small>Prix auxquels certains souhaitent vendre</small></div>
              <div class="m11-book-row"><span>100,10 €</span><i style="--depth:42%"></i><b>4,0</b></div>
              <div class="m11-book-row"><span>100,05 €</span><i style="--depth:27%"></i><b>2,5</b></div>
              <div class="m11-book-row best"><span>100,02 €</span><i style="--depth:16%"></i><b>1,5</b></div>
            </div>
            <div class="m11-book-spread"><span>MEILLEURE VENTE</span><b>100,02 €</b><em>Spread : 0,04 €</em><b>99,98 €</b><span>MEILLEUR ACHAT</span></div>
            <div class="m11-book-side bids">
              <div class="m11-book-title"><span>ACHETEURS · BID</span><small>Prix auxquels certains souhaitent acheter</small></div>
              <div class="m11-book-row best"><span>99,98 €</span><i style="--depth:21%"></i><b>2,0</b></div>
              <div class="m11-book-row"><span>99,95 €</span><i style="--depth:32%"></i><b>3,0</b></div>
              <div class="m11-book-row"><span>99,90 €</span><i style="--depth:52%"></i><b>5,0</b></div>
            </div>
          </div>
          <div class="m11-book-legend"><span><i class="ask-dot"></i> Ordres de vente</span><span><i class="bid-dot"></i> Ordres d’achat</span><span>Quantités en unités fictives</span></div>
          <figcaption>Le meilleur ask est le prix de vente le plus bas disponible ; le meilleur bid est le prix d’achat le plus élevé disponible. Les tailles de barres sont illustratives.</figcaption>
        </figure>
        <div class="m11-definition-grid">
          <article><span>ASK</span><b>100,02 €</b><p>Le vendeur le moins cher propose de vendre à 100,02 €.</p></article>
          <article><span>BID</span><b>99,98 €</b><p>L’acheteur le plus offrant propose d’acheter à 99,98 €.</p></article>
          <article><span>SPREAD</span><b>0,04 €</b><p>La différence entre le meilleur ask et le meilleur bid : 100,02 − 99,98.</p></article>
        </div>
        <h3>Comment un échange peut-il se produire ?</h3>
        <p>Un acheteur qui accepte immédiatement le meilleur prix vendeur peut rencontrer un ordre de vente en attente. Un vendeur qui accepte immédiatement le meilleur prix acheteur peut rencontrer un ordre d’achat en attente. Quand les conditions de prix sont compatibles, la plateforme exécute tout ou partie de l’ordre selon ses règles de priorité et de correspondance. Dans un carnet classique, un achat au marché consomme donc les offres de vente (asks), tandis qu’une vente au marché consomme les offres d’achat (bids).</p>
        <div class="m11-order-compare">
          <article><span class="m11-order-label">ORDRE AU MARCHÉ</span><h3>« Exécute au meilleur prix disponible. »</h3><p>Il cherche une exécution immédiate au meilleur prix disponible, mais ne fixe pas le prix final. Un ordre important peut consommer plusieurs niveaux et obtenir plusieurs prix ; si la profondeur manque, il peut rester partiellement exécuté ou être traité selon les règles propres à la plateforme.</p><div class="m11-order-tradeoff"><b>Priorité :</b> exécution, pas garantie du prix.</div></article>
          <article><span class="m11-order-label">ORDRE LIMITE</span><h3>« N’achète pas au-dessus de ce prix. »</h3><p>Un ordre limite d’achat fixe un prix maximal ; un ordre limite de vente fixe un prix minimal. S’il rencontre un ordre opposé à un prix compatible, il peut être exécuté immédiatement ; sinon, il peut rester en attente. Il contrôle le prix accepté, mais ne garantit pas l’exécution.</p><div class="m11-order-tradeoff"><b>Priorité :</b> contrôle du prix, pas garantie d’exécution.</div></article>
        </div>
        <div class="lesson-callout">
          <strong>Le dernier prix n’est pas nécessairement ton prix d’exécution</strong>
          <p>Le dernier échange peut avoir eu lieu à 100,00 €, alors que le meilleur vendeur propose déjà 100,02 €. Si tu achètes immédiatement, tu peux payer 100,02 € — ou davantage si la quantité demandée dépasse le premier niveau. C’est pourquoi il faut regarder le carnet et pas uniquement le chiffre affiché sur le graphique.</p>
        </div>
      </section>

      <section class="lesson-section" id="m11-liquidite">
        <span class="lesson-kicker">04 · Le coût réel d’un échange</span>
        <h2>Liquidité : pourra-t-on échanger sans trop déplacer le prix ?</h2>
        <p>La liquidité ne se résume pas à un seul chiffre. Pour commencer, observe trois éléments : <strong>le spread</strong> (l’écart entre le meilleur achat et la meilleure vente), <strong>la profondeur</strong> (les quantités disponibles à plusieurs prix) et <strong>l’impact sur le prix</strong> d’un ordre de taille donnée. Le volume échangé apporte une information complémentaire sur l’activité passée, mais il ne garantit pas que des ordres seront encore présents au moment où tu souhaiteras agir.</p>
        <div class="m11-liquidity-triad">
          <article><span>01</span><b>Spread</b><p>Un écart faible réduit généralement le coût immédiat pour entrer puis ressortir, toutes choses égales par ailleurs.</p><small>À regarder : meilleur bid / meilleur ask</small></article>
          <article><span>02</span><b>Profondeur</b><p>Des quantités importantes proches du meilleur prix permettent souvent d’absorber des ordres plus grands avec moins de déplacement.</p><small>À regarder : quantités cumulées par niveau</small></article>
          <article><span>03</span><b>Impact</b><p>Un ordre agressif peut consommer plusieurs niveaux et faire évoluer le prix moyen obtenu.</p><small>À regarder : taille demandée / quantité disponible</small></article>
        </div>
        <h3>Le slippage, expliqué simplement</h3>
        <p>Le <em>slippage</em> est l’écart entre un prix de référence attendu et le prix réellement obtenu à l’exécution. Pour un ordre au marché, le prix peut évoluer entre l’envoi et l’exécution ; une quantité importante peut aussi traverser plusieurs niveaux du carnet. Dans notre simulation, nous isolons volontairement un seul mécanisme : l’impact dû à la profondeur disponible. Les frais, la latence, les annulations et les mouvements du marché ne sont pas simulés.</p>
        <figure class="market-figure">
          <div class="market-figure-heading"><span>À NE PAS CONFONDRE</span><b>Activité passée et liquidité disponible</b></div>
          <div class="m11-volume-depth">
            <div><b>Volume échangé</b><span>Ce qui a été traité pendant une période passée</span><div class="m11-volume-bars"><i style="height:42%"></i><i style="height:72%"></i><i style="height:54%"></i><i style="height:88%"></i><i style="height:65%"></i><i style="height:98%"></i></div><small>Historique des transactions</small></div>
            <div><b>Profondeur du carnet</b><span>Les ordres visibles qui attendent actuellement</span><div class="m11-depth-bars"><i style="height:20%"></i><i style="height:35%"></i><i style="height:50%"></i><i style="height:68%"></i><i style="height:78%"></i><i style="height:92%"></i></div><small>Photographie à un instant donné</small></div>
          </div>
          <figcaption>Illustration qualitative. Le volume passé et la profondeur visible mesurent deux choses différentes.</figcaption>
        </figure>
        <div class="lesson-callout lesson-callout-muted">
          <strong>Un carnet n’est pas une promesse</strong>
          <p>Un ordre visible peut être modifié ou annulé avant d’être exécuté. Une capture du carnet est donc une photographie momentanée, pas une garantie de quantité réellement disponible plus tard. Les ordres cachés, les règles propres à la plateforme et les écarts de données entre fournisseurs compliquent aussi la lecture.</p>
        </div>
      </section>

      <section class="lesson-section" id="m11-simulation">
        <span class="lesson-kicker">05 · Manipuler pour comprendre</span>
        <h2>Expérience interactive : le même ordre dans deux carnets différents</h2>
        <p>Tu souhaites acheter 4 unités. Dans les deux scénarios, le meilleur prix vendeur est identique. La seule différence est la quantité disponible à ce prix et aux niveaux suivants. Modifie la taille de l’ordre et compare le prix moyen obtenu.</p>
        <div class="m11-simulator">
          <div class="m11-sim-head"><div><span>SIMULATION PÉDAGOGIQUE</span><h3>Un achat au marché fictif</h3></div><span class="m11-sim-badge">Données artificielles</span></div>
          <div class="m11-sim-modes" role="group" aria-label="Choisir la profondeur du carnet">
            <button type="button" data-m11-mode="thin" aria-pressed="true">Carnet peu profond</button>
            <button type="button" data-m11-mode="deep" aria-pressed="false">Carnet profond</button>
          </div>
          <div class="m11-sim-layout">
            <div class="m11-sim-book">
              <div class="m11-sim-book-head"><b>Offres de vente disponibles</b><span>Prix en € · Quantité en unités</span></div>
              <div id="m11-sim-levels" class="m11-sim-levels"></div>
            </div>
            <div class="m11-sim-controls">
              <label for="m11-order-size">Quantité à acheter <strong id="m11-order-size-label">4,0 unités</strong></label>
              <input id="m11-order-size" type="range" min="0.5" max="10" step="0.5" value="4">
              <div class="m11-sim-range"><span>0,5</span><span>10 unités</span></div>
              <div class="m11-sim-results">
                <div><span>Prix moyen d’exécution</span><b id="m11-sim-average">—</b></div>
                <div><span>Prix de la première offre</span><b id="m11-sim-best">—</b></div>
                <div><span>Écart au premier prix</span><b id="m11-sim-impact">—</b></div>
                <div><span>Quantité exécutée</span><b id="m11-sim-filled">—</b></div>
              </div>
              <p id="m11-sim-feedback" class="m11-sim-feedback" role="status" aria-live="polite">Choisis un scénario pour observer la différence.</p>
            </div>
          </div>
          <p class="m11-sim-method">La simulation additionne quantité × prix à chaque niveau, puis divise le montant total par la quantité exécutée. Elle ne modélise ni les frais, ni le délai, ni les annulations d’ordres.</p>
        </div>
        <h3>Ce que tu dois observer</h3>
        <ul class="check-list">
          <li>Le meilleur prix peut être identique dans les deux carnets.</li>
          <li>Un carnet plus profond peut absorber un ordre plus important à proximité de ce prix.</li>
          <li>Quand la quantité disponible au meilleur prix est épuisée, l’ordre continue au niveau suivant si une offre y est présente.</li>
          <li>Le prix moyen payé peut donc être différent du premier prix affiché.</li>
        </ul>
      </section>

      <section class="lesson-section" id="m11-cas">
        <span class="lesson-kicker">06 · Mise en situation</span>
        <h2>Trois erreurs fréquentes quand on commence à observer les marchés</h2>
        <div class="m11-misconceptions">
          <article><span>ERREUR 01</span><h3>« Le dernier prix est le prix auquel je peux acheter. »</h3><p><b>Correction :</b> le dernier prix est celui de la dernière transaction. Le meilleur ask indique le prix vendeur actuellement disponible, sous réserve qu’il existe encore au moment de l’envoi et que la quantité suffise.</p></article>
          <article><span>ERREUR 02</span><h3>« Il y a beaucoup de volume, donc je peux forcément exécuter mon ordre. »</h3><p><b>Correction :</b> un volume élevé décrit l’activité réalisée pendant une période. Il ne garantit pas la profondeur présente à cet instant, ni le coût d’un ordre particulier.</p></article>
          <article><span>ERREUR 03</span><h3>« Une capitalisation de 10 milliards signifie qu’il y a 10 milliards disponibles à l’achat. »</h3><p><b>Correction :</b> la capitalisation est généralement calculée en multipliant un prix de référence par une quantité de tokens en circulation. Elle ne représente pas une réserve de liquidités disponible dans le carnet.</p></article>
        </div>
        <div class="m11-application">
          <span>CAS PRATIQUE · FICTIONNEL</span>
          <h3>Tu observes un spread qui s’élargit fortement.</h3>
          <p>Avant de conclure à une hausse imminente ou à une baisse imminente, quelles questions sont pertinentes ?</p>
          <ol>
            <li>Le carnet est-il simplement moins profond qu’avant ?</li>
            <li>Une annonce, une période creuse ou une forte volatilité explique-t-elle le changement ?</li>
            <li>Les autres plateformes affichent-elles des conditions similaires ?</li>
            <li>Le prix affiché est-il un dernier échange, un prix médian ou un indice ?</li>
          </ol>
          <p class="m11-application-end">Un spread plus large signale des conditions de négociation moins favorables ou plus incertaines. À lui seul, il ne donne pas la direction future du prix.</p>
        </div>
      </section>

      <section class="lesson-section" id="m11-glossaire">
        <span class="lesson-kicker">07 · Les mots à connaître</span>
        <h2>Glossaire du chapitre.</h2>
        <p>Ces notions seront réutilisées dans les chapitres sur les chandeliers, le carnet d’ordres et l’order flow. Tu pourras retrouver leur définition directement dans le texte en cliquant ou en passant la souris sur leur première occurrence.</p>
        <div class="market-glossary">
          <details><summary>Carnet d’ordres (order book)</summary><p>Liste des ordres d’achat et de vente en attente sur une plateforme, organisés par niveaux de prix et selon les règles de cette plateforme. Il ne représente pas nécessairement toute la liquidité potentielle du marché.</p></details>
          <details><summary>Bid</summary><p>Meilleur prix proposé par un acheteur, ou côté acheteur d’un carnet. Le meilleur bid est généralement le prix d’achat le plus élevé actuellement affiché.</p></details>
          <details><summary>Ask</summary><p>Meilleur prix demandé par un vendeur, ou côté vendeur d’un carnet. Le meilleur ask est généralement le prix de vente le plus bas actuellement affiché.</p></details>
          <details><summary>Spread</summary><p>Écart entre le meilleur ask et le meilleur bid. Il mesure une partie du coût immédiat de négociation et peut varier rapidement.</p></details>
          <details><summary>Liquidité</summary><p>Capacité à acheter ou vendre une quantité avec un impact limité sur le prix et un coût de transaction raisonnable. Elle dépend du marché, de la taille de l’ordre et du moment.</p></details>
          <details><summary>Profondeur (depth)</summary><p>Quantité d’ordres disponibles à différents niveaux de prix dans le carnet. La profondeur cumulée additionne les quantités jusqu’à un niveau donné.</p></details>
          <details><summary>Slippage</summary><p>Écart entre un prix de référence ou attendu et le prix effectivement obtenu lors de l’exécution. Il peut provenir de la profondeur, de la volatilité, de la latence ou d’autres facteurs.</p></details>
          <details><summary>Ordre au marché (market order)</summary><p>Instruction qui cherche à exécuter immédiatement l’achat ou la vente au meilleur prix disponible. Elle ne garantit pas un prix d’exécution précis.</p></details>
          <details><summary>Ordre limite (limit order)</summary><p>Instruction qui fixe le prix maximal d’achat ou le prix minimal de vente accepté. Elle contrôle le prix, mais peut rester non exécutée.</p></details>
          <details><summary>Capitalisation boursière (market cap)</summary><p>Estimation généralement calculée en multipliant un prix de référence par une quantité d’unités en circulation, dont la définition peut varier selon le fournisseur. Elle ne correspond pas au montant de liquidités disponible pour acheter ou vendre.</p></details>
        </div>
      </section>

      <section class="lesson-section" id="m11-retenir">
        <span class="lesson-kicker">08 · Synthèse</span>
        <h2>Ce qu’il faut absolument retenir.</h2>
        <div class="m11-takeaways">
          <article><span>01</span><b>Un prix dépend du lieu et de la méthode</b><p>Dernier échange, meilleure offre, prix médian et indice ne désignent pas forcément le même chiffre.</p></article>
          <article><span>02</span><b>Les ordres se rencontrent</b><p>Le moteur de négociation confronte des ordres compatibles selon des règles de priorité et d’exécution.</p></article>
          <article><span>03</span><b>Bid et ask encadrent le spread</b><p>Le bid est le meilleur prix acheteur ; l’ask est le meilleur prix vendeur. Leur différence est le spread.</p></article>
          <article><span>04</span><b>La liquidité est multidimensionnelle</b><p>Spread, profondeur et impact doivent être observés ensemble. Un volume historique ne garantit pas la profondeur future.</p></article>
          <article><span>05</span><b>La capitalisation n’est pas un carnet</b><p>Une capitalisation élevée ne signifie pas que le même montant peut être échangé sans déplacer le prix.</p></article>
        </div>
        <div class="lesson-callout"><strong>Le réflexe Atlas Crypto</strong><p>Avant d’interpréter un mouvement, demande-toi : sur quelle plateforme ? Quel prix est affiché ? Quel est le spread ? Quelle quantité est disponible ? Mon ordre pourrait-il consommer plusieurs niveaux ? Cette discipline évite de confondre un chiffre de graphique avec un prix réellement exécutable.</p></div>
      </section>

      <section class="lesson-section" id="m11-quiz">
        <span class="lesson-kicker">09 · Vérification active</span>
        <h2>Vérifier tes acquis.</h2>
        <p>Prends le temps de lire les explications, y compris lorsque ta réponse est correcte. Le but est de comprendre le raisonnement, pas seulement de mémoriser les mots.</p>
        <div class="quiz-progress-wrap"><div class="quiz-progress-track"><span id="quiz-progress-fill"></span></div><b id="quiz-progress-label">0 / 6 réponses</b></div>
        <div class="btc-quiz-set">
          <article class="quiz-question" data-question><span class="question-count">Question 1 / 6 · Prix</span><h3>Le dernier prix affiché est-il nécessairement le prix auquel tu peux acheter immédiatement ?</h3><div class="quiz-options"><button type="button" data-correct="false" data-explanation="Le dernier prix est celui de la dernière transaction. Le meilleur ask peut déjà être différent.">Oui, c’est toujours le prix exécutable</button><button type="button" data-correct="true" data-explanation="Exact. Pour un achat immédiat, il faut regarder les offres de vente disponibles et la quantité souhaitée, pas uniquement la dernière transaction.">Non, il faut regarder les offres de vente disponibles</button><button type="button" data-correct="false" data-explanation="Le prix de référence peut être utile, mais il ne remplace pas l’observation du carnet et des conditions d’exécution.">Non, aucun prix affiché n’a d’utilité</button></div><p class="quiz-feedback" role="status"></p></article>
          <article class="quiz-question" data-question><span class="question-count">Question 2 / 6 · Carnet</span><h3>Quel est le meilleur bid ?</h3><div class="quiz-options"><button type="button" data-correct="true" data-explanation="Exact. Les acheteurs proposent des prix. Le meilleur bid est le plus élevé de ces prix.">Le prix d’achat le plus élevé actuellement proposé</button><button type="button" data-correct="false" data-explanation="Le meilleur ask est le prix de vente le plus bas.">Le prix de vente le plus bas actuellement proposé</button><button type="button" data-correct="false" data-explanation="Le prix médian est souvent calculé entre le meilleur bid et le meilleur ask ; il n’est pas nécessairement un ordre présent dans le carnet.">Le prix moyen de tous les ordres</button></div><p class="quiz-feedback" role="status"></p></article>
          <article class="quiz-question" data-question><span class="question-count">Question 3 / 6 · Spread</span><h3>Si le meilleur bid est à 99,98 € et le meilleur ask à 100,02 €, quel est le spread ?</h3><div class="quiz-options"><button type="button" data-correct="false" data-explanation="0,02 € correspond à la moitié du spread dans cet exemple, pas au spread complet.">0,02 €</button><button type="button" data-correct="true" data-explanation="Exact : 100,02 − 99,98 = 0,04 €.">0,04 €</button><button type="button" data-correct="false" data-explanation="Le spread est l’écart entre ask et bid, et non leur somme.">200,00 €</button></div><p class="quiz-feedback" role="status"></p></article>
          <article class="quiz-question" data-question><span class="question-count">Question 4 / 6 · Types d’ordres</span><h3>Quelle affirmation décrit le mieux un ordre limite ?</h3><div class="quiz-options"><button type="button" data-correct="false" data-explanation="Un ordre limite peut rester en attente si aucune contrepartie n’accepte le prix.">Il garantit une exécution immédiate</button><button type="button" data-correct="true" data-explanation="Exact. Un ordre limite fixe un prix maximal à l’achat ou minimal à la vente, mais l’exécution n’est pas garantie.">Il fixe le prix accepté, sans garantir l’exécution</button><button type="button" data-correct="false" data-explanation="Un ordre limite ne demande pas une exécution à n’importe quel prix : c’est précisément ce qu’il cherche à éviter.">Il accepte n’importe quel prix pour être exécuté</button></div><p class="quiz-feedback" role="status"></p></article>
          <article class="quiz-question" data-question><span class="question-count">Question 5 / 6 · Liquidité</span><h3>Pourquoi un ordre au marché important peut-il obtenir un prix moyen moins favorable ?</h3><div class="quiz-options"><button type="button" data-correct="true" data-explanation="Exact. Lorsque la quantité du premier niveau est épuisée, l’ordre peut rencontrer les prix des niveaux suivants.">Il peut consommer plusieurs niveaux du carnet</button><button type="button" data-correct="false" data-explanation="Un grand ordre n’est pas automatiquement exécuté au même prix ; il dépend de la quantité disponible à chaque niveau.">Le carnet garantit le même prix pour toute quantité</button><button type="button" data-correct="false" data-explanation="Le spread est l’écart entre meilleur bid et meilleur ask ; il ne constitue pas à lui seul l’explication du prix moyen d’un ordre qui traverse le carnet.">Le spread disparaît dès qu’un ordre arrive</button></div><p class="quiz-feedback" role="status"></p></article>
          <article class="quiz-question" data-question><span class="question-count">Question 6 / 6 · Esprit critique</span><h3>Que signifie une capitalisation de 10 milliards d’euros ?</h3><div class="quiz-options"><button type="button" data-correct="false" data-explanation="La capitalisation n’est pas un montant détenu dans une réserve et disponible pour les acheteurs.">Que 10 milliards d’euros attendent dans le carnet</button><button type="button" data-correct="true" data-explanation="Exact. La capitalisation est généralement un prix de référence multiplié par une offre en circulation. Elle ne mesure pas la liquidité exécutable.">Une estimation fondée sur un prix et une quantité en circulation</button><button type="button" data-correct="false" data-explanation="Une capitalisation n’est pas une garantie de stabilité et peut changer lorsque le prix varie.">Que le prix ne peut plus baisser fortement</button></div><p class="quiz-feedback" role="status"></p></article>
          <div class="quiz-summary" id="quiz-summary" aria-live="polite">0 / 6 réponses validées</div>
          <button class="quiz-reset" id="quiz-reset" type="button">Recommencer le quiz</button>
        </div>
      </section>

      <section class="lesson-section" id="m11-sources">
        <span class="lesson-kicker">10 · Références traçables</span>
        <h2>Sources et lectures complémentaires.</h2>
        <p>Les ressources ci-dessous expliquent les types d’ordres, la structure du carnet et les mesures de liquidité. Certaines décrivent les marchés financiers traditionnels ; leurs principes de base sont utiles, mais les règles précises d’exécution doivent toujours être vérifiées sur la plateforme crypto concernée.</p>
        <div class="source-list">
          <a href="https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-14" target="_blank" rel="noopener noreferrer"><span>Éducation des investisseurs · SEC · mis à jour le 18 août 2026</span><b>Understanding Order Types</b><small>Ordres au marché et limites, prix d’exécution, ordres de grande taille et rappel que les instructions disponibles varient selon l’intermédiaire. Les principes sont présentés pour les actions et doivent être rapprochés des règles de chaque plateforme crypto.</small><em>Consulter le bulletin ↗</em></a>
          <a href="https://www.cmegroup.com/education/articles-and-reports/understanding-the-cme-liquidity-tool-methodology" target="_blank" rel="noopener noreferrer"><span>Microstructure · CME Group</span><b>Understanding the CME Liquidity Tool Methodology</b><small>Construction du carnet électronique, mises à jour, spread et mesures de profondeur.</small><em>Lire la méthodologie ↗</em></a>
          <a href="https://support.kraken.com/articles/115000364388-trading-glossary" target="_blank" rel="noopener noreferrer"><span>Marchés crypto · Kraken · mis à jour le 24 août 2026</span><b>Trading Glossary</b><small>Définitions de bid, ask, spread, profondeur, liquidité et slippage dans le contexte des marchés crypto.</small><em>Consulter le glossaire ↗</em></a>
          <a href="https://www.esma.europa.eu/sites/default/files/2024-04/ESMA50-524821-3153_risk_article_crypto_assets_market_structures_and_eu_relevance.pdf" target="_blank" rel="noopener noreferrer"><span>Analyse de marché · ESMA, 10 avril 2024</span><b>Crypto-assets: Market structures and EU relevance</b><small>Analyse des volumes, de la concentration des plateformes et des différences de liquidité entre cryptoactifs.</small><em>Lire l’étude ↗</em></a>
        </div>
        <p class="editorial-note"><b>Note éditoriale :</b> les schémas et quantités de cette fiche sont des exemples pédagogiques fictifs. Les carnets réels évoluent en continu, peuvent différer d’une plateforme à l’autre et ne montrent pas nécessairement toute la liquidité disponible. Cette fiche a un objectif éducatif et ne constitue pas un conseil en investissement ni un signal de trading.</p>
      </section>
    `
  }
});

Object.assign(window.ATLAS_LESSONS, {"13":{"minutes":50,"level":"Débutant · après les chapitres 11 et 12","objectives":["Reconstituer le trajet d’un ordre jusqu’à son exécution, son attente ou son annulation.","Lire les côtés bid et ask, le meilleur prix et la profondeur affichée d’un carnet.","Distinguer ordre au marché, ordre limite, maker et taker.","Expliquer ce que montrent le tape et le footprint ainsi que leurs limites.","Calculer un Delta et comprendre le cumul du CVD selon une méthode et un ancrage.","Distinguer Volume Profile, VWAP et TPO des ordres en attente et des volumes classés.","Distinguer le volume de l’Open Interest et raisonner sur les contrats ouverts et fermés.","Expliquer le funding et différencier une liquidation exécutée d’une estimation modélisée."],"toc":[["m13-demarrer","Avant de commencer"],["m13-intention","Cycle de vie d’un ordre"],["m13-dom","Lire le carnet (DOM)"],["m13-matching","Appariement, maker et taker"],["m13-tape","Le tape"],["m13-footprint","Le footprint"],["m13-delta","Delta et CVD"],["m13-oi","Open Interest"],["m13-funding","Funding"],["m13-liquidations","Cartes de liquidations"],["m13-synthese","Cas de synthèse"],["m13-glossaire","Glossaire"],["m13-retenir","À retenir"],["m13-quiz","Vérifier ses acquis"],["m13-sources","Sources"]],"html":"\n<div class=\"lesson-objectives\" id=\"m13-demarrer\">\n  <div class=\"objectives-main\">\n    <span class=\"lesson-kicker\">Avant de commencer · 03 / 10 du parcours marchés</span>\n    <h2>Entre un ordre et un prix affiché, il existe tout un mécanisme. Suivons-le, étape après étape.</h2>\n    <p>Au chapitre 11, tu as découvert comment des offres d’achat et de vente se rencontrent. Au chapitre 12, tu as vu comment les transactions sont résumées par des chandeliers et des volumes. Nous allons maintenant regarder ce qui se passe entre les deux : les ordres en attente, leur confrontation, les transactions exécutées et les données construites à partir de ces échanges.</p>\n    <div class=\"objective-tags\"><span>Débutant · après les chapitres 11 et 12</span><span>50 min environ</span><span>8 objectifs</span></div>\n  </div>\n  <aside class=\"objectives-side\">\n    <b>À la fin de ce chapitre</b>\n    <ol>\n      <li>Suivre le cycle de vie d’un ordre</li>\n      <li>Lire un carnet et sa profondeur visible</li>\n      <li>Distinguer maker, taker et transaction</li>\n      <li>Comprendre le tape et le footprint</li>\n      <li>Expliquer Delta et CVD</li>\n      <li>Utiliser Volume Profile, VWAP et TPO avec leurs limites</li>\n      <li>Lire l’Open Interest et le funding</li>\n      <li>Reconnaître les limites des cartes de liquidations</li>\n    </ol>\n  </aside>\n</div>\n<div class=\"lesson-callout lesson-callout-muted\">\n  <strong>Le fil conducteur</strong>\n  <p>Nous suivrons un même ordre fictif, puis nous observerons comment les informations associées sont représentées. Les prix, quantités, horaires, graphiques et scénarios de ce chapitre sont inventés pour l’apprentissage. Aucune donnée live, aucun compte de trading et aucun ordre réel ne sont utilisés.</p>\n</div>\n\n<section class=\"lesson-section\" id=\"m13-intention\">\n  <span class=\"lesson-kicker\">01 · D’abord, l’intention</span>\n  <h2>Un ordre n’est pas encore une transaction</h2>\n  <p>Imaginons qu’une personne souhaite acheter six unités d’un actif. Cette intention doit devenir une instruction précise : quel instrument, quel côté, quelle quantité, quel type d’ordre et quelles limites de prix éventuelles ? Tant que l’instruction n’a pas rencontré une contrepartie et qu’aucune exécution n’a été confirmée, il n’y a pas encore eu d’échange.</p>\n  <div class=\"m13-flow\" role=\"list\" aria-label=\"Les étapes simplifiées du cycle de vie d’un ordre\">\n    <article role=\"listitem\"><span>01</span><b>Intention</b><small>Un participant souhaite acheter ou vendre.</small></article>\n    <i aria-hidden=\"true\">→</i>\n    <article role=\"listitem\"><span>02</span><b>Ordre reçu</b><small>La plateforme vérifie les paramètres et les règles.</small></article>\n    <i aria-hidden=\"true\">→</i>\n    <article role=\"listitem\"><span>03</span><b>Appariement ou attente</b><small>L’ordre rencontre une offre compatible ou rejoint le carnet.</small></article>\n    <i aria-hidden=\"true\">→</i>\n    <article role=\"listitem\"><span>04</span><b>Exécution</b><small>Une transaction peut être totale ou partielle.</small></article>\n    <i aria-hidden=\"true\">→</i>\n    <article role=\"listitem\"><span>05</span><b>Confirmation</b><small>Les quantités et prix exécutés sont enregistrés.</small></article>\n    <i aria-hidden=\"true\">→</i>\n    <article role=\"listitem\"><span>06</span><b>Mise à jour</b><small>Le carnet et les données de transactions évoluent.</small></article>\n  </div>\n  <p>Un ordre limite qui ne rencontre pas immédiatement de contrepartie peut rester en attente. Il peut aussi être modifié ou annulé selon les règles de la plateforme et son état. Un ordre au marché cherche une exécution immédiate aux prix disponibles, mais son exécution peut se faire en plusieurs morceaux et à plusieurs prix.</p>\n  <div class=\"m13-contrast-grid\">\n    <article><span class=\"m13-label\">ORDRE AFFICHÉ</span><b>Une intention en attente</b><p>Une quantité et un prix proposés. Ils peuvent changer ou disparaître avant d’être exécutés.</p></article>\n    <article><span class=\"m13-label\">TRANSACTION EXÉCUTÉE</span><b>Un échange effectivement réalisé</b><p>Une quantité a rencontré une contrepartie à un prix donné, selon les règles de la place.</p></article>\n  </div>\n  <div class=\"lesson-callout\"><strong>Le réflexe à retenir</strong><p>Ne confonds jamais une quantité visible dans un carnet avec une quantité déjà échangée. Le carnet décrit des ordres en attente ; les transactions décrivent des échanges exécutés.</p></div>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-dom\">\n  <span class=\"lesson-kicker\">02 · Observer les ordres en attente</span>\n  <h2>Le carnet : une photographie partielle de l’offre et de la demande</h2>\n  <p>Le carnet d’ordres, souvent appelé <strong>DOM</strong> pour <em>Depth of Market</em>, organise les ordres limites visibles par niveau de prix. Le côté acheteur est appelé <strong>bid</strong> ; le côté vendeur, <strong>ask</strong>. Le meilleur bid est le prix d’achat le plus élevé affiché. Le meilleur ask est le prix de vente le plus bas affiché.</p>\n  <div class=\"m13-terminal\">\n    <div class=\"m13-terminal-head\"><span>EXEMPLE FICTIF · CARNET DOM</span><b>Actif de démonstration / USDT</b></div>\n    <div class=\"m13-book-static\">\n      <div class=\"m13-book-side m13-asks\">\n        <h3>ASK · ordres de vente</h3>\n        <div class=\"m13-book-line\"><span>100,15</span><b>10,0</b><i style=\"--m13-width:100%\"></i></div>\n        <div class=\"m13-book-line\"><span>100,10</span><b>6,0</b><i style=\"--m13-width:60%\"></i></div>\n        <div class=\"m13-book-line m13-best\"><span>100,05</span><b>4,0</b><i style=\"--m13-width:40%\"></i></div>\n      </div>\n      <div class=\"m13-book-mid\"><small>MEILLEUR ASK</small><b>100,05</b><span>Spread : 0,05</span><b>100,00</b><small>MEILLEUR BID</small></div>\n      <div class=\"m13-book-side m13-bids\">\n        <h3>BID · ordres d’achat</h3>\n        <div class=\"m13-book-line m13-best\"><span>100,00</span><b>5,0</b><i style=\"--m13-width:42%\"></i></div>\n        <div class=\"m13-book-line\"><span>99,95</span><b>8,0</b><i style=\"--m13-width:67%\"></i></div>\n        <div class=\"m13-book-line\"><span>99,90</span><b>12,0</b><i style=\"--m13-width:100%\"></i></div>\n      </div>\n    </div>\n    <div class=\"m13-terminal-foot\"><span>Les barres représentent les quantités affichées à chaque niveau.</span><span>Quantités en unités · prix en USDT</span></div>\n  </div>\n  <p>Dans cet exemple, un acheteur peut immédiatement rencontrer le meilleur ask à 100,05 USDT. Un vendeur peut rencontrer le meilleur bid à 100,00 USDT. L’écart entre les deux est le spread, ici de 0,05 USDT. Les quantités des niveaux suivants indiquent la profondeur affichée au-delà des meilleurs prix.</p>\n  <div class=\"m13-note-grid\">\n    <article><b>Ce que le carnet montre</b><p>Des ordres présents et visibles sur un instrument, sur une plateforme donnée, au moment de la lecture.</p></article>\n    <article><b>Ce qu’il ne garantit pas</b><p>Que ces ordres seront toujours présents, qu’ils seront exécutés, ni qu’ils représentent toute la liquidité disponible ailleurs.</p></article>\n  </div>\n  <p>Certains marchés autorisent des ordres dont seule une partie de la quantité est affichée, par exemple des ordres iceberg. La liquidité peut aussi être fragmentée entre plusieurs plateformes. Un carnet isolé n’est donc pas une photographie complète de l’ensemble du marché.</p>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-matching\">\n  <span class=\"lesson-kicker\">03 · La rencontre des ordres</span>\n  <h2>Comment une instruction devient-elle une exécution ?</h2>\n  <p>Un ordre au marché demande à être exécuté contre les prix disponibles du côté opposé. Si la quantité dépasse le premier niveau, le moteur peut poursuivre aux niveaux suivants. À l’inverse, un ordre limite fixe un prix maximal acceptable pour un achat ou un prix minimal acceptable pour une vente.</p>\n  <div class=\"m13-compare\">\n    <article><span>ORDRE AU MARCHÉ</span><h3>Priorité à l’exécution</h3><p>Il consomme la liquidité disponible. Le prix final n’est pas connu à l’avance et peut différer du dernier prix affiché.</p><small>Risque pédagogique : plusieurs exécutions et un prix moyen moins favorable.</small></article>\n    <article><span>ORDRE LIMITE</span><h3>Priorité à la limite de prix</h3><p>Il fixe le prix accepté. Il peut attendre dans le carnet, être partiellement exécuté ou croiser immédiatement une offre opposée.</p><small>Risque pédagogique : aucune garantie d’exécution, même si le prix souhaité est atteint plus tard.</small></article>\n  </div>\n  <p>Il faut ensuite distinguer le rôle joué dans la rencontre :</p>\n  <ul>\n    <li><strong>Maker</strong> : un ordre ajoute de la liquidité au carnet en attente d’une contrepartie.</li>\n    <li><strong>Taker</strong> : un ordre consomme une liquidité déjà affichée en rencontrant une contrepartie.</li>\n  </ul>\n  <p>Maker et taker décrivent le rôle de l’ordre dans une exécution, pas simplement son étiquette. Un ordre limite peut être immédiatement exécutable et agir comme taker ; un ordre qui reste en attente peut ajouter de la liquidité et agir comme maker. Les règles exactes et les éventuels frais dépendent de la place et du produit.</p>\n  <div class=\"m13-callout-compact\">\n    <b>Exemple de priorité, pas règle universelle</b>\n    <p>Coinbase documente une priorité prix-affichage-temps : le meilleur prix est servi en premier, puis les ordres au même prix sont départagés selon leur ordre d’arrivée et certaines règles d’affichage. D’autres plateformes ou instruments peuvent appliquer des mécanismes différents. Il faut donc consulter les règles de négociation du marché observé.</p>\n  </div>\n  <p>Lorsque plusieurs ordres sont exécutés, le résultat peut être une <strong>exécution partielle</strong> : une partie de la quantité est remplie, tandis que le reste demeure en attente ou n’est pas exécuté, selon le type d’ordre et les règles applicables.</p>\n</section>\n\n  <div class=\"m13-lab\" id=\"m13-order-sim\">\n    <div class=\"m13-lab-heading\"><span>LABORATOIRE INTERACTIF 01</span><b>Simuler un ordre dans le carnet</b></div>\n    <p>Le carnet de départ reprend les six niveaux fictifs présentés dans ce chapitre. Choisis un côté, un type d’ordre et une quantité ; observe les niveaux consommés, les exécutions et la mise à jour du carnet.</p>\n    <div class=\"m13-controls m13-order-controls\">\n      <label for=\"m13-order-side\">Côté de l’ordre</label><select id=\"m13-order-side\"><option value=\"buy\">Achat</option><option value=\"sell\">Vente</option></select>\n      <label for=\"m13-order-type\">Type d’ordre</label><select id=\"m13-order-type\"><option value=\"market\">Au marché</option><option value=\"limit\">Limite</option></select>\n      <label for=\"m13-order-quantity\">Quantité demandée</label><input id=\"m13-order-quantity\" type=\"number\" min=\"0.1\" max=\"1000\" step=\"0.1\" value=\"6\" inputmode=\"decimal\">\n      <div id=\"m13-limit-field\" hidden><label for=\"m13-order-limit\">Prix limite (USDT)</label><input id=\"m13-order-limit\" type=\"number\" min=\"0.01\" step=\"0.01\" value=\"100.10\" inputmode=\"decimal\"></div>\n      <div class=\"m13-order-actions\"><button type=\"button\" class=\"m13-primary\" id=\"m13-order-run\">Exécuter la simulation</button><button type=\"button\" class=\"quiz-reset\" id=\"m13-order-reset\">Réinitialiser</button></div>\n    </div>\n    <div class=\"m13-book-comparison\">\n      <section><h3>Carnet avant l’ordre</h3><div id=\"m13-book-before\" class=\"m13-sim-book\" aria-label=\"Carnet avant simulation\"></div></section>\n      <section><h3>Carnet après l’ordre</h3><div id=\"m13-book-after\" class=\"m13-sim-book\" aria-label=\"Carnet après simulation\"></div></section>\n    </div>\n    <div class=\"m13-sim-metrics\">\n      <div><span>Quantité exécutée</span><b id=\"m13-filled\">—</b></div><div><span>Quantité restante</span><b id=\"m13-remaining\">—</b></div>\n      <div><span>Prix moyen pondéré</span><b id=\"m13-average\">—</b></div><div><span>Slippage défavorable estimé</span><b id=\"m13-slippage\">—</b></div>\n    </div>\n    <div class=\"m13-sim-columns\">\n      <section><h3>Détail des exécutions</h3><div id=\"m13-fill-lines\" class=\"m13-fill-lines\" aria-live=\"polite\"><p class=\"m13-empty\">Aucune exécution simulée pour le moment.</p></div></section>\n      <section><h3>Tape produit par la simulation</h3><div id=\"m13-tape-lines\" class=\"m13-tape-lines\"><p class=\"m13-empty\">Aucune transaction simulée pour le moment.</p></div></section>\n    </div>\n    <p id=\"m13-order-feedback\" class=\"m13-lab-note\" role=\"status\" aria-live=\"polite\">La simulation n’a pas encore commencé.</p>\n    <p class=\"m13-sim-disclaimer\">Modèle pédagogique déterministe : pas de latence, pas de frais, pas d’annulations concurrentes, pas de carnet multi-plateformes ni de véritable file d’attente au même prix. Un reliquat d’ordre limite peut être ajouté au carnet simplifié ; cela ne reproduit pas l’intégralité d’un moteur d’appariement réel.</p>\n  </div>\n\n<section class=\"lesson-section\" id=\"m13-tape\">\n  <span class=\"lesson-kicker\">04 · Passer des intentions aux échanges réalisés</span>\n  <h2>Le tape : la chronologie des transactions exécutées</h2>\n  <p>Le <strong>tape</strong>, aussi nommé <em>Time &amp; Sales</em>, présente les transactions qui ont effectivement été exécutées. Chaque ligne peut contenir un horodatage, un prix, une quantité et, lorsque la donnée est disponible, une indication du côté agressif.</p>\n  <div class=\"m13-tape-example\">\n    <div class=\"m13-tape-title\"><span>TRANSACTIONS EXÉCUTÉES</span><small>Exemple fictif · UTC</small></div>\n    <div class=\"m13-tape-row m13-tape-buy\"><time>14:32:10.120</time><b>100,05</b><span>4,0</span><strong>Achat agressif</strong></div>\n    <div class=\"m13-tape-row m13-tape-buy\"><time>14:32:10.121</time><b>100,10</b><span>2,0</span><strong>Achat agressif</strong></div>\n    <p>Une instruction d’achat de 6 unités a consommé 4 unités à 100,05 puis 2 unités à 100,10. Le dernier prix exécuté du scénario est 100,10 ; le prix moyen pondéré est environ 100,0667.</p>\n  </div>\n  <p>On parle d’achat agressif lorsque l’ordre acheteur vient consommer des offres de vente au prix ask. On parle de vente agressive lorsque l’ordre vendeur consomme des offres d’achat au prix bid. Le côté agressif désigne donc l’initiative prise pour rencontrer une liquidité disponible.</p>\n  <div class=\"m13-callout-compact\">\n    <b>Une transaction a toujours deux contreparties</b>\n    <p>Un achat agressif n’est pas un échange sans vendeur. Chaque transaction exécutée associe un acheteur et un vendeur. Le qualificatif « agressif » décrit le côté qui a traversé le spread pour rencontrer l’ordre opposé ; il ne compte pas le nombre de personnes présentes de chaque côté.</p>\n  </div>\n  <p>Selon la plateforme, le côté agressif peut être fourni directement par la place ou estimé par le fournisseur de données. Lorsque la méthode est estimée, les classements peuvent varier d’un outil à l’autre. Il faut lire la définition de la donnée avant de comparer des tapes ou des statistiques de flux.</p>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-footprint\">\n  <span class=\"lesson-kicker\">05 · Regrouper les échanges par prix</span>\n  <h2>Le footprint : à quels niveaux les transactions ont-elles eu lieu ?</h2>\n  <p>Un <strong>footprint</strong> distribue le volume exécuté à plusieurs niveaux de prix à l’intérieur d’une période. Là où le carnet montre des ordres encore en attente, le footprint regroupe des transactions déjà réalisées. Une représentation courante sépare le volume classé comme achat agressif du volume classé comme vente agressive.</p>\n  <div class=\"m13-footprint\">\n    <div class=\"m13-footprint-head\"><b>FOOTPRINT · PÉRIODE FICTIVE</b><span>Volume par niveau de prix</span></div>\n    <div class=\"m13-footprint-row\"><span>Prix</span><b>Achat classé</b><b>Vente classée</b><b>Delta</b></div>\n    <div class=\"m13-footprint-row\"><strong>100,10</strong><b>120</b><b>30</b><em>+90</em></div>\n    <div class=\"m13-footprint-row m13-poc\"><strong>100,05</strong><b>80</b><b>65</b><em>+15</em></div>\n    <div class=\"m13-footprint-row\"><strong>100,00</strong><b>40</b><b>95</b><em>−55</em></div>\n    <div class=\"m13-footprint-foot\"><span>POC : 100,10 · niveau au volume total le plus élevé (150 unités)</span><span>Total de la période : 430 unités</span></div>\n  </div>\n  <p>Le <strong>POC</strong>, ou <em>Point of Control</em>, désigne souvent le niveau de prix où le volume total de la période est le plus élevé, lorsque cette option est activée. Un déséquilibre — parfois appelé <em>imbalance</em> — compare les volumes classés de part et d’autre à un niveau ou entre niveaux. Sa définition et ses seuils varient selon les outils.</p>\n  <p>Les calculs de footprint peuvent reposer sur le côté agressif fourni par la place, sur les relations entre bid et ask, ou sur des mouvements de prix intrabarres. La granularité et la disponibilité des données historiques peuvent également changer. Deux plateformes ne sont donc pas obligées d’afficher un footprint identique pour la même période.</p>\n  <div class=\"lesson-callout lesson-callout-muted\"><strong>Ce qu’un footprint ne prouve pas</strong><p>Un volume classé comme achat ou vente n’est pas une preuve de l’intention globale des participants, encore moins une preuve de direction future. Il s’agit d’une représentation construite à partir d’une source et d’une méthode qu’il faut connaître.</p></div>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-delta\">\n  <span class=\"lesson-kicker\">06 · Soustraire puis accumuler</span>\n  <h2>Delta et CVD : deux calculs, plusieurs méthodes possibles</h2>\n  <p>Une fois les transactions classées, on peut comparer les volumes. Le <strong>Delta</strong> d’une période est la différence entre le volume classé comme achat agressif et celui classé comme vente agressive :</p>\n  <div class=\"m13-formula\"><span>Delta</span><b>Volume acheteur classé − Volume vendeur classé</b></div>\n  <p>Dans une période fictive avec 120 unités classées à l’achat et 95 à la vente, le Delta vaut +25 unités. Un Delta positif signifie uniquement que, selon la méthode utilisée et sur la période observée, le volume classé à l’achat dépasse le volume classé à la vente.</p>\n  <p>Le <strong>CVD</strong>, pour <em>Cumulative Volume Delta</em>, additionne les deltas successifs à partir d’un point de départ appelé période d’ancrage. Il recommence à zéro au début de la nouvelle période d’ancrage choisie dans l’outil.</p>\n  <div class=\"m13-lab\" id=\"m13-delta-lab\">\n    <div class=\"m13-lab-heading\"><span>LABORATOIRE INTERACTIF 01</span><b>Modifier la méthode, observer le calcul</b></div>\n    <p>Les trois périodes et les volumes sont fictifs. Change la méthode de classement pour voir comment une classification différente peut modifier le Delta et le CVD.</p>\n    <div class=\"m13-controls\">\n      <label for=\"m13-delta-method\">Méthode de classement</label>\n      <select id=\"m13-delta-method\">\n        <option value=\"provided\">Côté agressif fourni dans les données fictives</option>\n        <option value=\"estimate\">Classification estimée simplifiée</option>\n      </select>\n      <label for=\"m13-cvd-anchor\">Ancrage du CVD</label>\n      <select id=\"m13-cvd-anchor\">\n        <option value=\"1\">Début de la séquence · P1</option>\n        <option value=\"2\">Début de P2 · remise à zéro</option>\n      </select>\n      <label for=\"m13-footprint-period\">Période du footprint</label>\n      <select id=\"m13-footprint-period\">\n        <option value=\"1\">Période 1</option><option value=\"2\">Période 2</option><option value=\"3\">Période 3</option>\n      </select>\n    </div>\n    <div class=\"m13-delta-results\">\n      <div><span>Volume classé acheteur · période sélectionnée</span><b id=\"m13-delta-buy\">—</b></div>\n      <div><span>Volume classé vendeur · période sélectionnée</span><b id=\"m13-delta-sell\">—</b></div>\n      <div><span>Delta de la période</span><b id=\"m13-delta-value\">—</b></div>\n      <div><span>CVD à la fin de la période</span><b id=\"m13-cvd-value\">—</b></div>\n    </div>\n    <div id=\"m13-delta-chart\" class=\"m13-delta-chart\" role=\"img\" aria-label=\"CVD cumulé calculé à partir des trois périodes fictives\"></div>\n    <div class=\"m13-lab-note\" id=\"m13-delta-explanation\" role=\"status\" aria-live=\"polite\">La méthode et l’ancrage sélectionnés apparaîtront ici.</div>\n    <div class=\"m13-footprint-live\">\n      <b>Footprint de la période sélectionnée</b>\n      <div class=\"m13-footprint-live-row m13-footprint-live-head\"><b>Prix</b><span>Achat</span><span>Vente</span><strong>Delta</strong><span>Volume total</span></div>\n      <div id=\"m13-footprint-live-rows\"></div>\n    </div>\n    <button class=\"quiz-reset\" id=\"m13-delta-reset\" type=\"button\">Réinitialiser les paramètres</button>\n  </div>\n  <p>La classification peut être estimée à partir des mouvements intrabarres, ou déterminée à partir de données plus fines lorsqu’elles sont disponibles. La période d’ancrage, la granularité, l’historique accessible et la méthode utilisée changent le résultat. Un CVD calculé sur une séquence ou une source différente ne se compare pas toujours directement à un autre.</p>\n  <div class=\"m13-note-grid\">\n    <article><b>À ne pas conclure</b><p>Un Delta positif ne prédit pas une hausse. Il ne prouve pas non plus qu’il existe plus d’acheteurs que de vendeurs en nombre de personnes.</p></article>\n    <article><b>À vérifier avant comparaison</b><p>La source, le produit, la méthode de classement, l’unité, l’intervalle de données et le point de remise à zéro.</p></article>\n  </div>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-oi\">\n  <span class=\"lesson-kicker\">07 · Passer aux contrats dérivés</span>\n  <h2>Open Interest : combien de contrats restent ouverts ?</h2>\n  <p>L’<strong>Open Interest</strong>, souvent abrégé <strong>OI</strong>, représente le nombre de contrats dérivés qui restent ouverts sur un produit donné. Il ne mesure pas le volume échangé pendant la période : le volume compte les contrats négociés, tandis que l’OI décrit le stock de contrats encore ouverts.</p>\n  <p>Un contrat ouvert associe une position longue et une position courte. Chaque contrat ouvert possède donc les deux côtés. L’OI n’est pas un compteur qui permettrait de conclure qu’il y a davantage de longs que de shorts.</p>\n  <div class=\"m13-lab\" id=\"m13-oi-lab\">\n    <div class=\"m13-lab-heading\"><span>LABORATOIRE INTERACTIF 02</span><b>Qui ouvre, qui ferme ?</b></div>\n    <p>Pour chaque transaction fictive, observe les deux contreparties. Choisis ensuite l’effet sur le nombre de contrats ouverts. Un contrat est compté une seule fois dans l’OI, même s’il possède un long et un short.</p>\n    <div class=\"m13-oi-cases\">\n      <article class=\"m13-oi-case\" data-m13-oi-case=\"0\">\n        <span>SCÉNARIO A</span><b>Les deux côtés ouvrent</b>\n        <p>Un participant ouvre un long d’un contrat. Sa contrepartie ouvre simultanément un short sur ce même nouveau contrat.</p>\n        <div class=\"m13-oi-choices\"><button type=\"button\" data-m13-oi-answer=\"up\">L’OI augmente</button><button type=\"button\" data-m13-oi-answer=\"down\">L’OI diminue</button><button type=\"button\" data-m13-oi-answer=\"flat\">L’OI ne change pas</button></div>\n        <p class=\"m13-oi-feedback\" role=\"status\"></p>\n      </article>\n      <article class=\"m13-oi-case\" data-m13-oi-case=\"1\">\n        <span>SCÉNARIO B</span><b>Les deux côtés ferment</b>\n        <p>Un participant ferme un long existant en vendant. Sa contrepartie ferme simultanément le short correspondant en rachetant.</p>\n        <div class=\"m13-oi-choices\"><button type=\"button\" data-m13-oi-answer=\"up\">L’OI augmente</button><button type=\"button\" data-m13-oi-answer=\"down\">L’OI diminue</button><button type=\"button\" data-m13-oi-answer=\"flat\">L’OI ne change pas</button></div>\n        <p class=\"m13-oi-feedback\" role=\"status\"></p>\n      </article>\n      <article class=\"m13-oi-case\" data-m13-oi-case=\"2\">\n        <span>SCÉNARIO C</span><b>Un côté ouvre, l’autre ferme</b>\n        <p>Un nouveau participant achète pour ouvrir un long. En face, un participant vend pour fermer un long qu’il détenait déjà.</p>\n        <div class=\"m13-oi-choices\"><button type=\"button\" data-m13-oi-answer=\"up\">L’OI augmente</button><button type=\"button\" data-m13-oi-answer=\"down\">L’OI diminue</button><button type=\"button\" data-m13-oi-answer=\"flat\">L’OI ne change pas</button></div>\n        <p class=\"m13-oi-feedback\" role=\"status\"></p>\n      </article>\n    </div>\n    <button class=\"quiz-reset\" id=\"m13-oi-reset\" type=\"button\">Recommencer les trois scénarios</button>\n  </div>\n  <p>Dans le scénario A, un nouveau contrat est créé : l’OI augmente d’un. Dans le scénario B, un contrat existant est fermé des deux côtés : l’OI diminue d’un. Dans le scénario C, une position est transférée d’un participant qui ferme à un autre qui ouvre : l’OI reste inchangé. Le volume de la transaction augmente dans les trois situations.</p>\n  <div class=\"lesson-callout lesson-callout-muted\"><strong>Le piège classique</strong><p>Une hausse de l’OI indique qu’un plus grand nombre de contrats restent ouverts, pas que les longs dominent les shorts. Pour interpréter une série, vérifie aussi le produit suivi, l’unité publiée — contrats, base asset, quote asset ou valeur notionnelle — et la plateforme qui fournit les données.</p></div>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-funding\">\n  <span class=\"lesson-kicker\">08 · Une mécanique propre aux perpétuels</span>\n  <h2>Funding : un paiement entre positions opposées</h2>\n  <p>Un contrat à terme classique possède une échéance. Un <strong>contrat perpétuel</strong> n’a pas de date d’expiration fixe. Certaines plateformes utilisent donc un mécanisme de <strong>funding</strong> — ou taux de financement — pour contribuer à rapprocher le prix du contrat perpétuel de son marché de référence.</p>\n  <p>Dans la convention courante documentée par plusieurs plateformes :</p>\n  <div class=\"m13-funding-directions\">\n    <article><span>FUNDING POSITIF</span><b>Longs → Shorts</b><p>Les détenteurs de positions longues versent le paiement aux détenteurs de positions courtes éligibles.</p></article>\n    <article><span>FUNDING NÉGATIF</span><b>Shorts → Longs</b><p>Le sens du paiement est inversé : les détenteurs de positions courtes versent le paiement aux positions longues éligibles.</p></article>\n  </div>\n  <p>Le calcul, la périodicité, les limites et l’heure de règlement dépendent du contrat et de la plateforme. Une plateforme peut modifier l’intervalle dans certaines conditions. Il ne faut donc pas transformer une périodicité observée sur un exchange en règle universelle.</p>\n  <div class=\"m13-formula\"><span>Exemple simplifié</span><b>Valeur notionnelle × taux de funding = paiement théorique</b></div>\n  <div class=\"m13-funding-example\">\n    <div><span>Valeur notionnelle fictive</span><b>10 000 USDT</b></div>\n    <div><span>Taux fictif positif</span><b>+0,01 %</b></div>\n    <div><span>Paiement théorique</span><b>1 USDT</b></div>\n  </div>\n  <p>Le calcul illustratif donne 10 000 × 0,0001 = 1 USDT. Ce montant suppose une position éligible au moment du règlement et un calcul appliquant cette convention. Le funding est transféré entre participants selon les règles du contrat ; il ne doit pas être confondu avec une commission de plateforme.</p>\n  <p>Un funding positif n’annonce pas automatiquement une baisse ; un funding négatif n’annonce pas automatiquement une hausse. Il décrit un paramètre du contrat à un instant donné, avec un périmètre et une méthode qui lui sont propres.</p>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-liquidations\">\n  <span class=\"lesson-kicker\">09 · Distinguer les faits des modèles</span>\n  <h2>Cartes de liquidations : une estimation n’est pas une liquidation exécutée</h2>\n  <p>Sur un marché dérivé, une position peut être liquidée lorsque les conditions de marge prévues par la plateforme ne sont plus respectées. Le prix de référence utilisé pour déclencher ce mécanisme peut différer du dernier prix échangé. Par exemple, Bybit documente l’utilisation d’un <strong>mark price</strong> pour certains calculs de marge et déclenchements de liquidation. Ce choix dépend des règles de chaque contrat : il ne faut pas généraliser la formule d’une plateforme.</p>\n  <div class=\"m13-heatmap-card\">\n    <div class=\"m13-lab-heading\"><span>CARTE FICTIVE · SANS DONNÉES DE MARCHÉ</span><b>Intensité de liquidation modélisée</b></div>\n    <p>Exemple conceptuel d’une heatmap : horizontalement, le temps ; verticalement, le prix. Les cellules indiquent une intensité fictive, sans unité monétaire.</p>\n    <div class=\"m13-heatmap-grid\" role=\"img\" aria-label=\"Carte fictive : cinq niveaux de prix sur trois périodes. Les intensités les plus élevées sont situées autour de 100 et 102, mais il ne s’agit pas de montants réellement liquidés.\">\n      <div class=\"m13-heatmap-y\"><span>103</span><span>102</span><span>101</span><span>100</span><span>99</span></div>\n      <div class=\"m13-heatmap-columns\">\n        <div><span class=\"m13-heat-1\">Faible</span><span class=\"m13-heat-3\">Forte</span><span class=\"m13-heat-1\">Faible</span><span class=\"m13-heat-2\">Moyenne</span><span class=\"m13-heat-1\">Faible</span></div>\n        <div><span class=\"m13-heat-2\">Moyenne</span><span class=\"m13-heat-3\">Forte</span><span class=\"m13-heat-2\">Moyenne</span><span class=\"m13-heat-3\">Forte</span><span class=\"m13-heat-1\">Faible</span></div>\n        <div><span class=\"m13-heat-1\">Faible</span><span class=\"m13-heat-2\">Moyenne</span><span class=\"m13-heat-2\">Moyenne</span><span class=\"m13-heat-3\">Forte</span><span class=\"m13-heat-2\">Moyenne</span></div>\n      </div>\n    </div>\n    <div class=\"m13-heatmap-x\"><span aria-hidden=\"true\"></span><span>t1</span><span>t2</span><span>t3</span></div>\n    <div class=\"m13-heatmap-legend\"><span><i class=\"m13-heat-1\"></i> Faible</span><span><i class=\"m13-heat-2\"></i> Moyenne</span><span><i class=\"m13-heat-3\"></i> Forte</span></div>\n    <p class=\"m13-heatmap-warning\">INTENSITÉ ESTIMÉE · EXEMPLE FICTIF · PAS UN MONTANT EN USDT OU EN DOLLARS</p>\n  </div>\n  <p>Il faut distinguer deux choses :</p>\n  <ul>\n    <li><strong>Liquidations exécutées</strong> : événements rapportés comme effectivement déclenchés et exécutés par une source, avec une couverture qui dépend de cette source.</li>\n    <li><strong>Carte ou heatmap de liquidations estimées</strong> : modèle qui estime où des positions pourraient être exposées à une liquidation selon ses hypothèses.</li>\n  </ul>\n  <p>La documentation de certains agrégateurs précise que l’intensité d’une carte est un résultat de modèle, et non le montant réellement liquidé. Elle ne doit pas être affichée comme une somme en dollars ou en USDT, et l’addition des intensités par niveau ne donne pas un total de liquidations attendu.</p>\n  <div class=\"m13-note-grid\">\n    <article><b>Une zone intense n’est pas une cible</b><p>Elle ne prouve pas que le prix va atteindre ce niveau, ni que les liquidations supposées se produiront.</p></article>\n    <article><b>Un modèle a un périmètre</b><p>Vérifie l’exchange, le contrat, la période, l’unité, la méthode et la date de mise à jour des données.</p></article>\n  </div>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-synthese\">\n  <span class=\"lesson-kicker\">10 · Rassembler les couches d’information</span>\n  <h2>Un mouvement, plusieurs descriptions — aucune certitude automatique</h2>\n  <p>Imaginons une séquence fictive : le prix progresse ; le Delta calculé est positif ; le CVD augmente ; l’OI d’un contrat perpétuel progresse ; le funding est positif ; une heatmap modélisée affiche une intensité élevée à plusieurs niveaux. Que peut-on réellement affirmer ?</p>\n  <div class=\"m13-evidence-grid\">\n    <article><span>FAIT OBSERVÉ</span><b>Le prix a progressé sur la période étudiée.</b><p>Il s’agit d’une observation du marché et de la période effectivement sélectionnés.</p></article>\n    <article><span>DONNÉE CLASSÉE</span><b>Le Delta est positif selon la méthode choisie.</b><p>Le volume classé à l’achat dépasse le volume classé à la vente dans ce calcul.</p></article>\n    <article><span>DONNÉE DE DÉRIVÉS</span><b>L’OI suivi augmente et le funding est positif.</b><p>Davantage de contrats restent ouverts sur le produit étudié ; le taux décrit le transfert prévu par ses règles.</p></article>\n    <article><span>ESTIMATION</span><b>La heatmap indique une intensité modélisée à certains niveaux.</b><p>Il s’agit d’un résultat d’un modèle, non d’une liste de liquidations certaines.</p></article>\n  </div>\n  <h3>Volume Profile, VWAP et TPO : replacer les échanges dans leur contexte</h3>\n  <p>Le <strong>footprint</strong> répartit les volumes classés par prix à l’intérieur d’une période, souvent une bougie. Le <strong>Volume Profile</strong> agrège le volume échangé à différents niveaux de prix sur une plage choisie : session, journée, semaine ou intervalle personnalisé. Il décrit donc une distribution historique des échanges, et non les ordres encore en attente dans le carnet. Attention à la classification : certains outils séparent le volume « up/down » selon la direction des bougies ou des barres intrapériode ; cela ne correspond pas nécessairement à un classement réel des achats et ventes agressifs.</p>\n  <div class=\"m13-note-grid\">\n    <article><b>POC, VAH et VAL</b><p>Le POC est le niveau ayant concentré le plus grand volume du profil sélectionné. Sur la capture de référence, le terminal emploie le libellé <strong>VPOC</strong> pour désigner ce point de contrôle associé au volume ; les noms et conventions peuvent varier selon les outils. Ne le confonds pas avec un repère TPO fondé sur la répartition temporelle. La Value Area regroupe une part définie du volume (souvent 70 % par défaut, mais ce réglage est configurable) ; la VAH en marque la borne haute et la VAL la borne basse. Le calcul précis dépend des paramètres et de la méthode du fournisseur.</p></article>\n    <article><b>VWAP ancrée</b><p>La VWAP est un prix moyen pondéré par le volume depuis un point d’ancrage. Une VWAP journalière et une VWAP hebdomadaire ne couvrent donc pas la même période. La source de prix, le fuseau horaire et la définition de la session doivent être vérifiés avant de comparer deux outils.</p></article>\n  </div>\n  <p>Le <strong>TPO</strong> (Time Price Opportunity), parfois présenté dans un onglet « Market Profile », ressemble visuellement à un profil par prix, mais ne mesure pas la même chose : il représente le temps passé à chaque niveau, découpé en tranches temporelles, tandis que le Volume Profile représente le volume échangé. Une forme similaire ne signifie donc pas une statistique identique.</p>\n  <div class=\"lesson-callout lesson-callout-muted\"><strong>Ne pas confondre les couches</strong><p>Le carnet montre des quantités affichées et potentiellement annulables ; le footprint et le Volume Profile regroupent des transactions exécutées ; le TPO représente une occupation temporelle des prix ; la VWAP calcule une moyenne pondérée. Ces outils ne mesurent ni la même chose ni la même période.</p></div>\n  <h3>Comparer plusieurs CVD sans mélanger leurs périmètres</h3>\n  <p>Sur la capture Market Monkey fournie comme exemple, les courbes intitulées « CVD (3 venues) » et « CVD (7 venues) » affichent des valeurs négatives, tandis que la courbe « CVD Spot » semble remonter. C’est une divergence visuelle intéressante à examiner, mais pas une preuve d’absorption ni un signal de retournement. Les séries peuvent couvrir des univers différents : marchés Spot ou dérivés, plateformes incluses, instruments, unités, méthodes de classement des transactions et ancrages.</p>\n  <p>Avant toute comparaison, vérifie donc la composition des venues, le type de marché, l’unité (base ou quote), la méthode d’identification de l’agresseur, la période et le point de remise à zéro. Les colonnes « Buy vol », « Sell vol » et « % Delta » visibles dans le terminal demandent la même prudence : le dénominateur et la formule du pourcentage doivent être connus. Un CVD négatif sur un agrégat et une courbe Spot en hausse peuvent coexister sans contradiction, simplement parce qu’ils ne décrivent pas le même périmètre.</p>\n  <div class=\"m13-conclusion\">\n    <b>Ce que cette combinaison ne permet pas de conclure</b>\n    <p>Elle ne prouve pas que « les longs contrôlent le marché », que le prix doit continuer à monter, qu’un retournement est imminent ou qu’une zone de liquidation sera atteinte. Pour aller plus loin, il faudrait connaître les méthodes, les périmètres, les autres participants et les conditions d’exécution.</p>\n  </div>\n  <h3>La carte mentale à conserver</h3>\n  <div class=\"m13-layers\">\n    <article><span>1</span><div><b>Carnet</b><small>Ordres affichés en attente</small></div></article>\n    <article><span>2</span><div><b>Appariement</b><small>Règles de rencontre des ordres</small></div></article>\n    <article><span>3</span><div><b>Tape</b><small>Transactions réellement exécutées</small></div></article>\n    <article><span>4</span><div><b>Footprint · Delta · CVD</b><small>Regroupements et classifications calculés à partir des échanges</small></div></article>\n    <article><span>5</span><div><b>Volume Profile · VWAP · TPO</b><small>Distribution du volume, moyenne pondérée et temps passé par niveau</small></div></article>\n    <article><span>6</span><div><b>OI · Funding · Liquidations</b><small>Informations propres aux dérivés et estimations dépendantes des modèles</small></div></article>\n  </div>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-glossaire\">\n  <span class=\"lesson-kicker\">11 · Vocabulaire de référence</span>\n  <h2>Glossaire du chapitre.</h2>\n  <p>Les termes sont regroupés ici pour révision. Dans le texte, ils ont été introduits au moment où le mécanisme correspondant devenait utile.</p>\n  <div class=\"market-glossary m13-glossary\">\n    <details><summary>Carnet d’ordres / DOM</summary><p>Liste organisée des ordres en attente visibles sur un instrument et une plateforme. DOM signifie Depth of Market.</p></details>\n    <details><summary>Bid / Ask</summary><p>Le bid correspond aux prix proposés par les acheteurs ; l’ask correspond aux prix demandés par les vendeurs.</p></details>\n    <details><summary>Spread</summary><p>Écart entre le meilleur ask et le meilleur bid.</p></details>\n    <details><summary>Profondeur</summary><p>Quantités affichées à plusieurs niveaux de prix dans le carnet, selon la source et les règles de visibilité.</p></details>\n    <details><summary>Ordre au marché</summary><p>Instruction qui recherche une exécution immédiate contre les prix disponibles. Le prix n’est pas garanti.</p></details>\n    <details><summary>Ordre limite</summary><p>Instruction qui fixe un prix maximal pour un achat ou minimal pour une vente. L’exécution n’est pas garantie.</p></details>\n    <details><summary>Maker / Taker</summary><p>Maker : rôle d’un ordre qui ajoute de la liquidité au carnet. Taker : rôle d’un ordre qui consomme une liquidité disponible.</p></details>\n    <details><summary>Priorité prix-temps</summary><p>Règle d’appariement qui classe d’abord les prix puis départage certains ordres par leur ordre d’arrivée. La règle exacte dépend de la place.</p></details>\n    <details><summary>Ordre iceberg</summary><p>Ordre dont seule une partie de la quantité est affichée, lorsque les règles de la place permettent ce type d’instruction.</p></details>\n    <details><summary>Exécution partielle</summary><p>Situation dans laquelle seule une partie de la quantité demandée est exécutée.</p></details>\n    <details><summary>Tape / Time &amp; Sales</summary><p>Liste chronologique des transactions exécutées, avec les champs fournis par la source.</p></details>\n    <details><summary>Côté agressif</summary><p>Côté de l’ordre qui vient consommer une liquidité opposée disponible. Il peut être fourni par le marché ou estimé.</p></details>\n    <details><summary>Footprint</summary><p>Représentation du volume exécuté à différents niveaux de prix à l’intérieur d’une période.</p></details>\n    <details><summary>Imbalance</summary><p>Déséquilibre calculé entre les volumes classés de part et d’autre, selon une règle et un seuil définis par l’outil.</p></details>\n    <details><summary>POC</summary><p>Point of Control : niveau de prix qui concentre le plus grand volume total sur une période, selon le calcul affiché.</p></details>\n    <details><summary>Volume Profile / VAH / VAL</summary><p>Profil qui répartit le volume échangé par niveaux de prix sur une plage choisie. Le POC correspond au volume maximal ; la VAH et la VAL encadrent la zone de valeur définie par un pourcentage du volume total.</p></details>\n    <details><summary>VWAP</summary><p>Volume Weighted Average Price : prix moyen pondéré par le volume depuis un ancrage défini, par exemple une session, une journée ou une semaine.</p></details>\n    <details><summary>TPO</summary><p>Time Price Opportunity : représentation du temps passé à chaque niveau de prix en tranches temporelles ; ce n’est pas une mesure du volume échangé.</p></details>\n    <details><summary>Delta</summary><p>Différence entre volume classé comme achat agressif et volume classé comme vente agressive.</p></details>\n    <details><summary>CVD</summary><p>Cumulative Volume Delta : cumul des deltas successifs depuis un point d’ancrage choisi.</p></details>\n    <details><summary>Open Interest (OI)</summary><p>Nombre de contrats dérivés encore ouverts sur un produit, selon l’unité et la méthode du fournisseur.</p></details>\n    <details><summary>Contrat à terme</summary><p>Contrat dérivé qui prévoit une échéance ou une date de règlement selon ses spécifications.</p></details>\n    <details><summary>Contrat perpétuel</summary><p>Contrat dérivé sans échéance fixe, qui peut utiliser un mécanisme de funding.</p></details>\n    <details><summary>Funding rate</summary><p>Taux utilisé pour calculer des paiements périodiques entre positions longues et courtes sur certains contrats perpétuels.</p></details>\n    <details><summary>Mark price</summary><p>Prix de référence calculé selon les règles d’un produit et d’une plateforme, parfois utilisé dans les calculs de marge ou de liquidation.</p></details>\n    <details><summary>Liquidation</summary><p>Fermeture forcée d’une position lorsque les conditions de marge définies par le contrat ne sont plus respectées.</p></details>\n    <details><summary>Liquidation map / heatmap</summary><p>Représentation modélisée de zones de prix et, pour une heatmap, d’une dimension temporelle, où une exposition à des liquidations est estimée.</p></details>\n  </div>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-retenir\">\n  <span class=\"lesson-kicker\">12 · Les idées essentielles</span>\n  <h2>À retenir avant de passer à la suite.</h2>\n  <div class=\"m13-takeaways\">\n    <article><span>01</span><b>Une intention n’est pas un échange</b><p>Un ordre peut rester en attente, être modifié, annulé ou exécuté partiellement.</p></article>\n    <article><span>02</span><b>Le carnet est incomplet par nature</b><p>Il reflète les ordres visibles d’une plateforme à un instant donné.</p></article>\n    <article><span>03</span><b>Le tape décrit les transactions</b><p>Il ne doit pas être confondu avec la liste des ordres qui attendent.</p></article>\n    <article><span>04</span><b>Footprint, Delta et CVD sont calculés</b><p>Le résultat dépend des données, du classement et de la période choisie.</p></article>\n    <article><span>05</span><b>Profil, VWAP et TPO ne mesurent pas la même chose</b><p>Le volume échangé, le prix pondéré et le temps passé par niveau sont trois informations distinctes.</p></article>\n    <article><span>06</span><b>L’OI n’indique pas un camp majoritaire</b><p>Chaque contrat ouvert associe un long et un short ; l’OI compte les contrats encore ouverts.</p></article>\n    <article><span>07</span><b>Funding et liquidations dépendent du contrat</b><p>Les conventions, prix de référence et modèles doivent être vérifiés sur la plateforme observée.</p></article>\n  </div>\n  <div class=\"lesson-callout\"><strong>La méthode Atlas Crypto</strong><p>Avant d’interpréter un indicateur, demande-toi : quelle donnée est observée ? Quelle donnée est classée ? Quelle donnée est estimée ? Sur quel produit, quelle plateforme et quelle période ? Que ne permet-elle pas de conclure ?</p></div>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-quiz\">\n  <span class=\"lesson-kicker\">13 · Vérification active</span>\n  <h2>Vérifier tes acquis.</h2>\n  <p>Treize questions pour vérifier que tu sais distinguer les mécanismes, les données calculées et les estimations. Lis chaque explication, même lorsque ta réponse est correcte.</p>\n  <div class=\"quiz-progress-wrap\"><div class=\"quiz-progress-track\"><span id=\"quiz-progress-fill\"></span></div><b id=\"quiz-progress-label\">0 / 13 réponses</b></div>\n  <div class=\"btc-quiz-set\">\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 1 / 13 · Cycle d’un ordre</span><h3>Une quantité apparaît dans le carnet à un prix donné. Que peux-tu affirmer ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. Le carnet indique une intention visible en attente, pas une transaction déjà réalisée.\">Un ordre est affiché en attente</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Une transaction correspond à une exécution. La présence d’un ordre dans le carnet ne suffit pas.\">La quantité a déjà été échangée</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Les ordres peuvent être modifiés ou annulés avant d’être exécutés, selon les règles de la place.\">La quantité sera nécessairement exécutée</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 2 / 13 · DOM</span><h3>Le meilleur ask correspond à…</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"false\" data-explanation=\"Le meilleur bid est le prix d’achat le plus élevé proposé.\">Le prix d’achat le plus élevé</button><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. Le meilleur ask est le prix de vente le plus bas affiché.\">Le prix de vente le plus bas affiché</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Le dernier prix exécuté et le meilleur ask peuvent être différents.\">Le dernier prix exécuté à coup sûr</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 3 / 13 · Exécution</span><h3>Un ordre au marché achète 6 unités alors que le premier ask n’en affiche que 4. Dans un carnet ayant assez de profondeur au niveau suivant, que peut-il se passer ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. L’ordre peut prendre les 4 unités du premier niveau puis 2 au niveau suivant.\">Il peut consommer plusieurs niveaux de prix</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Le prix moyen dépend des niveaux rencontrés ; le même prix n’est pas garanti pour toute la quantité.\">Les 6 unités seront toutes exécutées au premier ask</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Un ordre au marché recherche une exécution immédiate, sous réserve des limites et protections prévues par la plateforme.\">Il devient automatiquement un ordre limite au prix du dernier échange</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 4 / 13 · Limite</span><h3>Un ordre limite d’achat est placé sous le meilleur ask. Que se passe-t-il généralement s’il ne croise aucune offre ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"false\" data-explanation=\"Sans contrepartie compatible, l’ordre limite ne s’exécute pas immédiatement.\">Il est forcément exécuté tout de suite</button><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. Il peut rester en attente dans le carnet au prix limite, selon les règles et conditions de l’ordre.\">Il peut rester en attente dans le carnet</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Un ordre limite ne devient pas automatiquement un ordre au marché.\">Il accepte le prix du vendeur suivant</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 5 / 13 · Maker / Taker</span><h3>Quel énoncé décrit correctement un taker ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"false\" data-explanation=\"Cela décrit plutôt un ordre qui ajoute de la liquidité et joue le rôle de maker.\">Il ajoute toujours une nouvelle quantité au carnet</button><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. Le taker consomme une liquidité déjà disponible. Un ordre limite peut aussi être taker s’il est immédiatement exécutable.\">Il consomme une liquidité déjà disponible</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Maker et taker décrivent le rôle dans l’exécution, pas simplement le type d’ordre indiqué.\">Il s’agit nécessairement d’un ordre au marché sur toutes les plateformes</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 6 / 13 · Tape</span><h3>Une ligne du tape indique un achat agressif. Quelle lecture est la plus juste ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. L’ordre acheteur a consommé une offre de vente, mais chaque transaction possède toujours un acheteur et un vendeur.\">Un ordre acheteur a consommé une offre de vente</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Chaque transaction exécutée possède un acheteur et un vendeur.\">Il n’y avait pas de vendeur en face</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Le côté agressif ne révèle pas à lui seul le nombre de participants ou leur identité.\">Il y avait plus d’acheteurs que de vendeurs en nombre de personnes</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 7 / 13 · Footprint</span><h3>Quelle différence essentielle sépare un carnet d’un footprint ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"false\" data-explanation=\"Le carnet montre principalement des ordres en attente, tandis que le footprint regroupe des transactions exécutées.\">Le carnet et le footprint montrent uniquement des ordres en attente</button><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. Le footprint distribue le volume exécuté par niveau de prix dans une période.\">Le footprint regroupe du volume exécuté par niveau de prix</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Un footprint n’est pas une liste des ordres annulés.\">Le footprint mesure les ordres annulés avant exécution</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 8 / 13 · Delta</span><h3>Sur une période, 120 unités sont classées à l’achat et 95 à la vente. Quel est le Delta ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"false\" data-explanation=\"Le volume total serait 215 unités, pas le Delta.\">215 unités</button><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. 120 − 95 = +25 unités.\">+25 unités</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Le calcul compare les volumes classés à l’achat et à la vente dans cet ordre.\">−25 unités</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 9 / 13 · CVD</span><h3>Deux CVD du même actif divergent : l’un agrège plusieurs plateformes dérivées, l’autre suit le Spot. Quelle vérification faut-il faire en premier ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. Compare le périmètre des plateformes et instruments, le Spot ou les dérivés, les unités, la classification et l’ancrage avant toute interprétation.\">Comparer les sources, marchés, unités, méthodes et ancrages</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Des périmètres différents peuvent produire des courbes différentes sans contradiction.\">Conclure immédiatement à une absorption certaine</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Une divergence de CVD n’impose pas un retournement du prix.\">Conclure que le prix doit se retourner</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 10 / 13 · Open Interest</span><h3>Deux participants ouvrent chacun leur côté d’un nouveau contrat dérivé. Quelle est la variation de l’OI ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. Le contrat nouvellement créé reste ouvert : l’OI augmente d’un contrat, pas de deux.\">Il augmente d’un contrat</button><button type=\"button\" data-correct=\"false\" data-explanation=\"L’OI n’est pas inchangé lorsqu’un contrat nouveau est créé et reste ouvert.\">Il reste inchangé</button><button type=\"button\" data-correct=\"false\" data-explanation=\"L’OI compte le contrat une seule fois ; il ne diminue pas parce que le contrat possède un long et un short.\">Il diminue de deux contrats</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 11 / 13 · Funding</span><h3>Selon la convention courante d’un contrat dont le funding est positif, qui verse généralement le paiement ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact pour cette convention : les longs paient les shorts. Il faut toujours vérifier les spécifications du contrat et la plateforme.\">Les positions longues versent aux positions courtes</button><button type=\"button\" data-correct=\"false\" data-explanation=\"C’est le sens opposé de la convention courante présentée dans ce cours.\">Les positions courtes versent aux positions longues</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Le funding est un paiement entre détenteurs de positions opposées, selon les règles du contrat.\">La plateforme verse systématiquement le montant</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 12 / 13 · Liquidations</span><h3>Une heatmap affiche une intensité élevée à un prix. Que peux-tu en déduire ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"false\" data-explanation=\"L’intensité d’une heatmap peut être un résultat de modèle, pas le montant réellement liquidé.\">Un montant exact sera liquidé à ce prix</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Une carte ne garantit pas que le prix atteindra une zone.\">Le marché doit nécessairement atteindre ce niveau</button><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. La carte présente une estimation dépendante d’un modèle, d’un périmètre et d’une période.\">Un modèle estime une concentration potentielle, avec ses limites</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <article class=\"quiz-question\" data-question><span class=\"question-count\">Question 13 / 13 · Volume Profile et TPO</span><h3>Quelle différence essentielle existe entre un Volume Profile et un profil TPO ?</h3><div class=\"quiz-options\"><button type=\"button\" data-correct=\"true\" data-explanation=\"Exact. Le Volume Profile répartit le volume échangé par prix ; le TPO représente le temps passé à chaque prix sous forme de blocs temporels.\">Le premier distribue le volume échangé ; le second représente le temps passé à chaque prix</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Le TPO ne mesure pas directement les ordres agressifs. Il représente des intervalles de temps durant lesquels le prix a été observé à certains niveaux.\">Le TPO mesure les achats agressifs et le Volume Profile les ventes agressives</button><button type=\"button\" data-correct=\"false\" data-explanation=\"Les deux profils peuvent partager des repères comme POC et Value Area, mais leur donnée de base est différente.\">Les deux mesurent exactement le même volume, seul le graphisme change</button></div><p class=\"quiz-feedback\" role=\"status\"></p></article>\n    <div class=\"quiz-summary\" id=\"quiz-summary\" aria-live=\"polite\">0 / 13 réponses validées</div>\n    <button class=\"quiz-reset\" id=\"quiz-reset\" type=\"button\">Recommencer le quiz</button>\n  </div>\n</section>\n\n<section class=\"lesson-section\" id=\"m13-sources\">\n  <span class=\"lesson-kicker\">14 · Références traçables</span>\n  <h2>Sources et lectures complémentaires.</h2>\n  <p>Ces documents décrivent des règles ou méthodes propres à un opérateur, un produit ou un outil. Ils servent à vérifier les mécanismes présentés ; ils ne transforment pas les règles d’un fournisseur en règles universelles.</p>\n  <div class=\"source-list\">\n    <a href=\"https://help.coinbase.com/en/coinbase/trading-and-funding/advanced-trade/order-types\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Types d’ordres · Coinbase Help</span><b>Advanced Trade order types</b><small>Ordres au marché et limites, exécutions partielles à plusieurs prix et absence de garantie du prix d’exécution.</small><em>Consulter la documentation ↗</em></a>\n    <a href=\"https://www.coinbase.com/legal/trading_rules\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Règles de marché · Coinbase</span><b>Coinbase Markets Trading Rules</b><small>Exemple documenté d’appariement et de priorité prix-affichage-temps, notamment pour certains ordres iceberg.</small><em>Lire les règles ↗</em></a>\n    <a href=\"https://www.tradingview.com/support/solutions/43000726164-volume-footprint-charts-a-complete-guide/\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Visualisation de volume · TradingView</span><b>Volume Footprint charts: a complete guide</b><small>Distribution du volume par niveau de prix, méthodes de classification et granularité des données intrabarres.</small><em>Lire la méthode ↗</em></a>\n    <a href=\"https://www.tradingview.com/support/solutions/43000725058-cumulative-volume-delta/\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Indicateur · TradingView</span><b>Cumulative Volume Delta</b><small>Calcul du CVD, méthode d’estimation, données tick et période d’ancrage.</small><em>Lire la documentation ↗</em></a>\n    <a href=\"https://fr.tradingview.com/support/solutions/43000502040/\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Volume Profile · TradingView</span><b>Indicateurs de profil de volume : concepts de base</b><small>POC, zone de valeur, VAH/VAL, réglage du pourcentage et limites des volumes up/down.</small><em>Lire la documentation ↗</em></a>\n    <a href=\"https://fr.tradingview.com/support/solutions/43000502018/\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Indicateur · TradingView</span><b>Volume Weighted Average Price (VWAP)</b><small>Principe de la moyenne pondérée, source de prix et périodes d’ancrage possibles.</small><em>Lire la documentation ↗</em></a>\n    <a href=\"https://fr.tradingview.com/support/solutions/43000725590/\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Market Profile · TradingView</span><b>Time Price Opportunity (TPO) charts explained</b><small>Construction des profils TPO à partir de tranches de temps et distinction avec le volume.</small><em>Lire la documentation ↗</em></a>\n    <a href=\"https://www.cmegroup.com/education/lessons/open-interest\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Contrats à terme · CME Group</span><b>Open Interest</b><small>Définition de l’Open Interest, mécanismes d’ouverture et de clôture et différence avec le volume.</small><em>Consulter le cours ↗</em></a>\n    <a href=\"https://www.cmegroup.com/education/courses/introduction-to-futures/what-is-volume\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Contrats à terme · CME Group</span><b>What is Volume?</b><small>Volume des contrats échangés et limites d’interprétation du volume seul.</small><em>Consulter le cours ↗</em></a>\n    <a href=\"https://www.binance.com/en/support/faq/detail/360033525031\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Contrats perpétuels · Binance Futures</span><b>Introduction to Binance Futures Funding Rates</b><small>Paiement du funding, valeur notionnelle, convention de signe et variation possible de la périodicité selon le contrat.</small><em>Lire la FAQ ↗</em></a>\n    <a href=\"https://www.bybit.com/en/help-center/article/Mark-Price-Calculation-Perpetual-Expiry-Contracts\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Prix de référence · Bybit</span><b>Mark Price (Perpetual and Expiry Contracts)</b><small>Exemple de mark price et de mécanisme de liquidation propre à Bybit. Ne pas généraliser sa formule à d’autres plateformes.</small><em>Consulter l’aide ↗</em></a>\n    <a href=\"https://docs.coinglass.com/reference/liquidation-map\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Modèle de données · CoinGlass</span><b>Pair Liquidation Map</b><small>Documentation de l’intensité modélisée, et distinction explicite avec les montants réellement liquidés.</small><em>Lire la documentation ↗</em></a>\n    <a href=\"https://docs.coinglass.com/reference/liquidation-heatmap\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Modèle de données · CoinGlass</span><b>Pair Liquidation Heatmap (Model 1)</b><small>Axes temps/prix, représentation de l’intensité modélisée et limites de comparaison entre modèles.</small><em>Lire la documentation ↗</em></a>\n  </div>\n  <p class=\"editorial-note\"><b>Note éditoriale :</b> les exemples, prix, volumes, horaires et intensités de ce chapitre sont fictifs. Les règles de négociation, les méthodes de classement, les conventions de funding et les prix de référence varient selon la plateforme et le contrat. Sources consultées le 1er décembre 2026. Contenu pédagogique indépendant, sans conseil en investissement ni signal de trading.</p>\n</section>\n"}});

window.initMarketsLessonInteractions = function(chapterNumber) {
  if (chapterNumber === 13) { initChapter13Interactions(); return; }
  if (chapterNumber !== 11) return;
  const quantityInput = document.querySelector('#m11-order-size');
  const levelsElement = document.querySelector('#m11-sim-levels');
  if (!quantityInput || !levelsElement) return;

  const books = {
    thin: [
      { price: 100.02, quantity: 1.0 },
      { price: 100.10, quantity: 2.0 },
      { price: 100.25, quantity: 4.0 }
    ],
    deep: [
      { price: 100.02, quantity: 8.0 },
      { price: 100.03, quantity: 12.0 },
      { price: 100.05, quantity: 20.0 }
    ]
  };
  let mode = 'thin';
  const fmtQty = value => value.toLocaleString('fr-FR', {minimumFractionDigits: 1, maximumFractionDigits: 1});
  const fmtPrice = value => value.toLocaleString('fr-FR', {style:'currency', currency:'EUR', minimumFractionDigits:2, maximumFractionDigits:2});

  const calculate = requested => {
    let remaining = requested, filled = 0, notional = 0;
    const usage = books[mode].map(level => {
      const used = Math.min(level.quantity, remaining);
      remaining -= used;
      filled += used;
      notional += used * level.price;
      return used;
    });
    return {filled, remaining, notional, average: filled ? notional / filled : 0, usage};
  };

  const render = () => {
    const requested = Number(quantityInput.value);
    const levels = books[mode];
    const result = calculate(requested);
    const best = levels[0].price;
    const impact = result.filled ? (result.average - best) / best * 100 : 0;
    const maxQuantity = Math.max(...levels.map(level => level.quantity));

    levelsElement.replaceChildren();
    levels.forEach((level, index) => {
      const used = result.usage[index];
      const row = document.createElement('div');
      row.className = 'm11-sim-level' + (used >= level.quantity ? ' is-consumed' : used > 0 ? ' is-partial' : '');
      const price = document.createElement('b');
      price.textContent = fmtPrice(level.price);
      const track = document.createElement('span');
      track.className = 'm11-sim-track';
      const fill = document.createElement('i');
      fill.style.width = (level.quantity / maxQuantity * 100) + '%';
      track.append(fill);
      const qty = document.createElement('span');
      qty.className = 'm11-sim-qty';
      qty.textContent = fmtQty(level.quantity) + (used > 0 ? ' · exécuté ' + fmtQty(used) : '');
      row.append(price, track, qty);
      row.setAttribute('aria-label', 'Offre à ' + fmtPrice(level.price) + ', quantité ' + fmtQty(level.quantity) + ', utilisée ' + fmtQty(used));
      levelsElement.append(row);
    });

    document.querySelector('#m11-order-size-label').textContent = fmtQty(requested) + ' unités';
    document.querySelector('#m11-sim-average').textContent = result.filled ? fmtPrice(result.average) : '—';
    document.querySelector('#m11-sim-best').textContent = fmtPrice(best);
    document.querySelector('#m11-sim-impact').textContent = result.filled ? impact.toLocaleString('fr-FR', {minimumFractionDigits:3, maximumFractionDigits:3}) + ' %' : '—';
    document.querySelector('#m11-sim-filled').textContent = fmtQty(result.filled) + ' / ' + fmtQty(requested);
    const feedback = document.querySelector('#m11-sim-feedback');
    if (result.remaining > 0) {
      feedback.textContent = 'Le carnet fictif ne contient pas assez de quantité pour exécuter tout l’ordre. Une partie reste non exécutée.';
    } else if (result.usage.filter(value => value > 0).length === 1) {
      feedback.textContent = 'Tout l’ordre est exécuté au premier niveau. Dans ce scénario simplifié, le prix moyen reste égal au meilleur ask.';
    } else {
      feedback.textContent = 'L’ordre consomme plusieurs niveaux. Le prix moyen augmente par rapport au premier ask : la profondeur disponible influence le coût de l’exécution.';
    }
  };

  document.querySelectorAll('[data-m11-mode]').forEach(button => {
    button.addEventListener('click', () => {
      mode = button.dataset.m11Mode;
      document.querySelectorAll('[data-m11-mode]').forEach(item => {
        const selected = item === button;
        item.setAttribute('aria-pressed', String(selected));
      });
      render();
    });
  });
  quantityInput.addEventListener('input', render);
  render();
};


function initChapter13Interactions() {
  const lab = document.querySelector('#m13-delta-lab');
  if (lab) {
    const method = lab.querySelector('#m13-delta-method');
    const anchor = lab.querySelector('#m13-cvd-anchor');
    const period = lab.querySelector('#m13-footprint-period');
    const buyOut = lab.querySelector('#m13-delta-buy');
    const sellOut = lab.querySelector('#m13-delta-sell');
    const deltaOut = lab.querySelector('#m13-delta-value');
    const cvdOut = lab.querySelector('#m13-cvd-value');
    const chart = lab.querySelector('#m13-delta-chart');
    const footprint = lab.querySelector('#m13-footprint-live-rows');
    const explanation = lab.querySelector('#m13-delta-explanation');
    const trades = [
      {period:1,price:100.05,qty:120,provided:'buy',estimate:'buy'},
      {period:1,price:100.05,qty:95,provided:'sell',estimate:'sell'},
      {period:1,price:100.10,qty:40,provided:'buy',estimate:'sell'},
      {period:2,price:100.10,qty:70,provided:'buy',estimate:'sell'},
      {period:2,price:100.05,qty:120,provided:'sell',estimate:'buy'},
      {period:2,price:100.00,qty:50,provided:'sell',estimate:'sell'},
      {period:3,price:100.10,qty:155,provided:'buy',estimate:'buy'},
      {period:3,price:100.05,qty:70,provided:'sell',estimate:'buy'},
      {period:3,price:100.00,qty:40,provided:'sell',estimate:'sell'}
    ];
    const format = value => Math.round(value).toLocaleString('fr-FR');
    const signed = value => (value > 0 ? '+' : '') + format(value);
    const getSide = trade => method.value === 'provided' ? trade.provided : trade.estimate;
    const aggregate = selectedPeriod => {
      const rows = new Map();
      trades.filter(t => t.period === selectedPeriod).forEach(t => {
        const key = t.price.toFixed(2);
        if (!rows.has(key)) rows.set(key,{price:t.price,buy:0,sell:0});
        rows.get(key)[getSide(t)] += t.qty;
      });
      return [...rows.values()].sort((a,b)=>b.price-a.price).map(row=>({...row,delta:row.buy-row.sell,total:row.buy+row.sell}));
    };
    const calculateTotals = () => [1,2,3].map(p => {
      const entries=trades.filter(t=>t.period===p);
      const buy=entries.filter(t=>getSide(t)==='buy').reduce((s,t)=>s+t.qty,0);
      const sell=entries.filter(t=>getSide(t)==='sell').reduce((s,t)=>s+t.qty,0);
      return {period:p,buy,sell,delta:buy-sell};
    });
    const render = () => {
      const totals = calculateTotals();
      const selected=Number(period.value);
      const selectedTotals=totals[selected-1];
      const start=Number(anchor.value);
      let running=0;
      const cvd=totals.map(row=>{
        if(row.period<start)return {...row,cvd:null};
        running+=row.delta;
        return {...row,cvd:running};
      });
      const current=cvd[selected-1].cvd;
      buyOut.textContent=format(selectedTotals.buy)+' unités';
      sellOut.textContent=format(selectedTotals.sell)+' unités';
      deltaOut.textContent=signed(selectedTotals.delta)+' unités';
      cvdOut.textContent=current===null?'Non comptabilisé avant l’ancrage':signed(current)+' unités';
      chart.replaceChildren();
      cvd.forEach(row=>{
        const item=document.createElement('div');
        item.className='m13-cvd-point'+(row.cvd===null?' is-outside':'');
        const label=document.createElement('span');
        label.textContent='P'+row.period;
        const value=document.createElement('b');
        value.textContent=row.cvd===null?'—':signed(row.cvd);
        const track=document.createElement('div');
        track.className='m13-cvd-track';
        const bar=document.createElement('i');
        if(row.cvd!==null){
          const extent=Math.max(8,Math.min(100,Math.abs(row.cvd)/200*100));
          bar.style.width=extent+'%';
          bar.classList.toggle('is-negative',row.cvd<0);
          bar.classList.toggle('is-positive',row.cvd>0);
        }
        track.append(bar);
        item.append(label,value,track);
        chart.append(item);
      });
      const rows=aggregate(selected);
      footprint.replaceChildren();
      const max=Math.max(1,...rows.map(r=>r.total));
      rows.forEach(row=>{
        const line=document.createElement('div');
        line.className='m13-footprint-live-row';
        const priceEl=document.createElement('b');priceEl.textContent=row.price.toFixed(2).replace('.',',');
        const buyEl=document.createElement('span');buyEl.textContent=format(row.buy);
        const sellEl=document.createElement('span');sellEl.textContent=format(row.sell);
        const deltaEl=document.createElement('strong');deltaEl.textContent=signed(row.delta);
        const track=document.createElement('i');track.className='m13-footprint-live-track';
        const fill=document.createElement('i');fill.style.width=(row.total/max*100)+'%';track.append(fill);
        line.append(priceEl,buyEl,sellEl,deltaEl,track);
        footprint.append(line);
      });
      explanation.textContent=(method.value==='provided'
        ? 'Méthode sélectionnée : côté agressif fourni dans ce jeu de données fictif.'
        : 'Méthode sélectionnée : classement estimé simplifié. Il ne reproduit pas l’algorithme d’un fournisseur réel.')
        +' Ancrage CVD : P'+start+'. Les résultats sont uniquement ceux de cet exemple.';
    };
    [method,anchor,period].forEach(el=>el.addEventListener('change',render));
    lab.querySelector('#m13-delta-reset')?.addEventListener('click',()=>{
      method.value='provided';anchor.value='1';period.value='1';render();
    });
    render();
  }

  const oiLab=document.querySelector('#m13-oi-lab');
  if(oiLab){
    const outcomes=[
      {correct:'up',text:'L’OI augmente d’un contrat : les deux côtés ouvrent une nouvelle position opposée. Le volume augmente également d’un contrat.'},
      {correct:'down',text:'L’OI diminue d’un contrat : les deux côtés ferment le contrat déjà ouvert. Le volume de la transaction augmente malgré la baisse du stock de contrats ouverts.'},
      {correct:'flat',text:'L’OI reste inchangé : un participant ouvre tandis que l’autre ferme. Le contrat continue d’exister, mais change de détenteur d’un côté.'}
    ];
    oiLab.querySelectorAll('[data-m13-oi-case]').forEach(card=>{
      const index=Number(card.dataset.m13OiCase);
      const feedback=card.querySelector('.m13-oi-feedback');
      card.querySelectorAll('[data-m13-oi-answer]').forEach(button=>{
        button.addEventListener('click',()=>{
          if(card.dataset.answered==='1')return;
          card.dataset.answered='1';
          const correct=button.dataset.m13OiAnswer===outcomes[index].correct;
          card.querySelectorAll('button').forEach(item=>{
            item.disabled=true;
            if(item.dataset.m13OiAnswer===outcomes[index].correct)item.classList.add('is-correct');
          });
          if(!correct)button.classList.add('is-wrong');
          feedback.textContent=(correct?'Exact. ':'Pas tout à fait. ')+outcomes[index].text;
          feedback.classList.add(correct?'is-correct':'is-wrong');
        });
      });
    });
    oiLab.querySelector('#m13-oi-reset')?.addEventListener('click',()=>{
      oiLab.querySelectorAll('[data-m13-oi-case]').forEach(card=>{
        delete card.dataset.answered;
        card.querySelectorAll('button').forEach(button=>{
          button.disabled=false;button.classList.remove('is-correct','is-wrong');
        });
        const feedback=card.querySelector('.m13-oi-feedback');
        feedback.textContent='';feedback.classList.remove('is-correct','is-wrong');
      });
    });
  }

  const sim=document.querySelector('#m13-order-sim');
  if(sim){
    const initial={
      asks:[{price:100.05,qty:4},{price:100.10,qty:6},{price:100.15,qty:10}],
      bids:[{price:100.00,qty:5},{price:99.95,qty:8},{price:99.90,qty:12}]
    };
    let book=JSON.parse(JSON.stringify(initial));
    let tape=[];
    const side=sim.querySelector('#m13-order-side');
    const type=sim.querySelector('#m13-order-type');
    const quantity=sim.querySelector('#m13-order-quantity');
    const limit=sim.querySelector('#m13-order-limit');
    const limitField=sim.querySelector('#m13-limit-field');
    const before=sim.querySelector('#m13-book-before');
    const after=sim.querySelector('#m13-book-after');
    const fillsOut=sim.querySelector('#m13-fill-lines');
    const tapeOut=sim.querySelector('#m13-tape-lines');
    const avgOut=sim.querySelector('#m13-average');
    const filledOut=sim.querySelector('#m13-filled');
    const remainingOut=sim.querySelector('#m13-remaining');
    const slippageOut=sim.querySelector('#m13-slippage');
    const feedback=sim.querySelector('#m13-order-feedback');
    let executionNumber=0;
    const fmtPrice=v=>Number(v).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' USDT';
    const fmtQty=v=>Number(v).toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:4});
    const unitLabel=v=>fmtQty(v)+(Number(v)===1?' unité':' unités');
    const snapshot=()=>JSON.parse(JSON.stringify(book));
    const bookMarkup=current=>{
      const rows=(levels,kind)=>levels.map(level=>'<div class="m13-sim-book-row '+kind+'"><span>'+fmtPrice(level.price)+'</span><b>'+fmtQty(level.qty)+'</b></div>').join('');
      return '<div class="m13-sim-book-side"><b>ASK · VENTES</b>'+rows([...current.asks].sort((a,b)=>b.price-a.price),'ask')+'</div><div class="m13-sim-book-mid">SPREAD<br><b>'+(current.asks.length&&current.bids.length?fmtPrice(Math.min(...current.asks.map(x=>x.price))-Math.max(...current.bids.map(x=>x.price))):'—')+'</b></div><div class="m13-sim-book-side"><b>BID · ACHATS</b>'+rows([...current.bids].sort((a,b)=>b.price-a.price),'bid')+'</div>';
    };
    const renderTape=()=>{
      tapeOut.replaceChildren();
      if(!tape.length){
        const empty=document.createElement('p');empty.className='m13-empty';empty.textContent='Aucune transaction simulée pour le moment.';tapeOut.append(empty);return;
      }
      tape.slice().reverse().forEach(item=>{
        const row=document.createElement('div');row.className='m13-tape-row '+(item.side==='buy'?'m13-tape-buy':'m13-tape-sell');
        const time=document.createElement('time');time.textContent='SIM-'+String(item.number).padStart(2,'0');
        const price=document.createElement('b');price.textContent=fmtPrice(item.price);
        const qty=document.createElement('span');qty.textContent=fmtQty(item.qty);
        const aggressor=document.createElement('strong');aggressor.textContent=item.side==='buy'?'Achat agressif':'Vente agressive';
        row.append(time,price,qty,aggressor);tapeOut.append(row);
      });
    };
    const renderBook=()=>{
      const current=snapshot();
      const empty=current=>'<p class="m13-empty">Aucune offre visible à ce niveau dans ce carnet fictif.</p>';
      after.innerHTML=bookMarkup(current);
      if(!current.asks.length||!current.bids.length){
        if(!current.asks.length)after.querySelector('.m13-sim-book-side:first-child').insertAdjacentHTML('beforeend',empty());
        if(!current.bids.length)after.querySelector('.m13-sim-book-side:last-child').insertAdjacentHTML('beforeend',empty());
      }
    };
    const render=()=>{
      limitField.hidden=type.value!=='limit';
      before.innerHTML=bookMarkup(initial);
      renderBook();renderTape();
    };
    const run=()=>{
      const requested=Number(quantity.value);
      const limitPrice=Number(limit.value);
      if(!Number.isFinite(requested)||requested<=0||requested>1000||!quantity.checkValidity()){
        feedback.textContent='Saisis une quantité comprise entre 0,1 et 1 000 unités, par pas de 0,1.';
        feedback.classList.add('is-alert');return;
      }
      if(type.value==='limit'&&(!Number.isFinite(limitPrice)||limitPrice<=0||!limit.checkValidity())){
        feedback.textContent='Saisis un prix limite positif, par pas de 0,01 USDT.';
        feedback.classList.add('is-alert');return;
      }
      const currentBefore=snapshot();
      before.innerHTML=bookMarkup(currentBefore);
      const buy=side.value==='buy';
      const opposite=buy?book.asks:book.bids;
      const bestBefore=opposite.length?(buy?Math.min(...opposite.map(x=>x.price)):Math.max(...opposite.map(x=>x.price))):null;
      const eligible=level=>type.value==='market'||(buy?level.price<=limitPrice:level.price>=limitPrice);
      let remaining=requested,filled=0,notional=0;
      const executions=[];
      opposite.sort((a,b)=>buy?a.price-b.price:b.price-a.price);
      for(let i=0;i<opposite.length&&remaining>0;i++){
        const level=opposite[i];
        if(!eligible(level))break;
        const amount=Math.min(level.qty,remaining);
        if(amount<=0)continue;
        executions.push({price:level.price,qty:amount});
        level.qty=Number((level.qty-amount).toFixed(8));
        remaining=Number((remaining-amount).toFixed(8));
        filled=Number((filled+amount).toFixed(8));
        notional+=amount*level.price;
      }
      if(type.value==='limit'&&remaining>0){
        const own=buy?book.bids:book.asks;
        const existing=own.find(level=>Math.abs(level.price-limitPrice)<0.0000001);
        if(existing)existing.qty=Number((existing.qty+remaining).toFixed(8));
        else own.push({price:limitPrice,qty:remaining});
      }
      book.asks=book.asks.filter(level=>level.qty>0).sort((a,b)=>b.price-a.price);
      book.bids=book.bids.filter(level=>level.qty>0).sort((a,b)=>b.price-a.price);
      const average=filled?notional/filled:null;
      const slippage=filled&&bestBefore!==null?(buy?(average-bestBefore)/bestBefore:(bestBefore-average)/bestBefore)*100:null;
      executions.forEach(item=>{
        executionNumber++;
        const row={...item,side:side.value,number:executionNumber};
        tape.push(row);
      });
      fillsOut.replaceChildren();
      if(executions.length){
        executions.forEach(item=>{
          const row=document.createElement('div');row.className='m13-fill-row';
          const q=document.createElement('span');q.textContent=unitLabel(item.qty);
          const at=document.createElement('b');at.textContent='à '+fmtPrice(item.price);
          row.append(q,at);fillsOut.append(row);
        });
      }else{
        const none=document.createElement('p');none.className='m13-empty';none.textContent='Aucune exécution : aucune offre compatible n’a été rencontrée.';fillsOut.append(none);
      }
      avgOut.textContent=average===null?'—':fmtPrice(average);
      filledOut.textContent=fmtQty(filled)+' / '+fmtQty(requested)+' '+(requested===1?'unité':'unités');
      remainingOut.textContent=unitLabel(remaining);
      slippageOut.textContent=slippage===null?'—':slippage.toLocaleString('fr-FR',{minimumFractionDigits:3,maximumFractionDigits:3})+' %';
      renderBook();renderTape();
      feedback.classList.remove('is-alert');
      if(filled===0&&type.value==='limit'){
        feedback.textContent='L’ordre limite n’a rencontré aucune contrepartie compatible. Il est ajouté au carnet comme ordre en attente dans ce modèle simplifié.';
      }else if(type.value==='market'&&remaining>0){
        feedback.textContent='Exécution partielle : la profondeur visible du carnet fictif ne suffisait pas. La quantité restante est indiquée comme non exécutée.';
      }else if(type.value==='limit'&&remaining>0){
        feedback.textContent='Une partie a été exécutée ; le reliquat de l’ordre limite est ajouté au carnet au prix limite. La file d’attente n’est pas simulée.';
      }else if(executions.length>1){
        feedback.textContent='L’ordre a consommé plusieurs niveaux. Le prix moyen est pondéré par les quantités exécutées à chaque prix.';
      }else if(filled>0){
        feedback.textContent='L’ordre a été exécuté sur un seul niveau du carnet. Le simulateur n’intègre ni frais, ni latence, ni ordres concurrents.';
      }else{
        feedback.textContent='Aucune contrepartie disponible dans le carnet fictif.';
      }
    };
    sim.querySelector('#m13-order-run')?.addEventListener('click',run);
    sim.querySelector('#m13-order-reset')?.addEventListener('click',()=>{
      book=JSON.parse(JSON.stringify(initial));tape=[];executionNumber=0;
      fillsOut.replaceChildren();
      avgOut.textContent='—';filledOut.textContent='—';remainingOut.textContent='—';slippageOut.textContent='—';
      feedback.textContent='Carnet réinitialisé. Tu peux lancer une nouvelle simulation.';
      feedback.classList.remove('is-alert');render();
    });
    side.addEventListener('change',()=>{
      if(side.value==='buy'&&Number(limit.value)<100.05)limit.value='100.10';
      if(side.value==='sell'&&Number(limit.value)>100.00)limit.value='99.95';
    });
    type.addEventListener('change',render);
    render();
  }
}
