# Le Phare vivant : première tranche (21 décembre 2026)

Décision d'Andreas : le Phare ne se construit pas librement. Il se reconstruit par l'aventure, et chaque chose importante laisse une trace visible au Phare. Cette tranche pose les survivants, les plans, les faisceaux, les emplacements fixes et le journal du Phare. Le rayon tracteur et le quai des épaves légendaires sont venus à l'étape suivante : voir docs/rayon-tracteur.md.

DESIGN.md n'est pas modifié : ce document décrit la tranche.

## Pour le joueur

- Rien de nouveau à apprendre : on joue les chapitres comme avant. Certains objectifs des secteurs cachent un survivant ou un plan.
- En expédition, quand un objectif ramène quelqu'un : « Maren est à bord. Elle rentrera au Phare avec vous. » (journal et annonce). Un plan retrouvé : « Plan retrouvé : Serre hydroponique. Il attend au Phare. »
- Au retour au Phare, une fenêtre « Sauvetage » présente chaque survivant (son histoire, son service) avec un gros bouton « Installer au Phare ». « Plus tard » est possible : il attend alors dans la fenêtre du Phare.
- Sous les réserves, un bouton « Le Phare n/12 » (un point ambré quand quelque chose attend) ouvre la fenêtre du Phare : les quatre faisceaux, les douze emplacements, le journal du Phare.
- Sous la lanterne, quatre petits voyants aux couleurs des secteurs : éteint, vacillant (le gardien est repéré), allumé (le gardien est abattu).
- Un module du Phare qui accueille un survivant affiche son nom et son service (« Maren · Troc ») ; son service est dans la fenêtre du module (ou dans l'écran du Chantier pour Orvel).

## Survivants (data/survivants.js)

| Survivant | Métier | Où le trouver (objectif d'EC) | Emplacement | Service |
|---|---|---|---|---|
| Ilse | Archiviste du Phare | épave clé de Vael-Cendre, le ravitailleur Opale (`s1a-epave`) | Salle des archives (module Archives) | Lecture des journaux : les journaux de bord rapportés des épaves se lisent aux Archives |
| Maren | Mineuse de Sel-4 | survivant d'Orra Brisée (`s1b-survivant`) | Comptoir du Marché (module Marché) | Troc : quatre échanges fixes (TROC) ; le Marché, jusque-là en échafaudage, est en service grâce à elle |
| Aron | Navigateur du Veilleur | débris du Halo de Tessk (`s1c-debris`) | Table des cartes (module Cartographie) | Relevés : scanner +15 % (modificateurs, source « phare ») |
| Hesse | Médecin de l'Isonde | épave clé de Vesper-Ossuaire, le transport Isonde (`s2a-epave`) | Poste de l'infirmerie (module Infirmerie) | Soins : un stimpak par retour au Phare, contre 3 échantillons |
| Orvel | Mécanicien des quais | survivant des Quais noyés (`s2b-survivant`) | Poste du Chantier (module Chantier) | Mécanique : niveaux du vaisseau 15 % moins chers (arrondi au-dessus), affiché sur chaque carte du Chantier |
| Vasko | Greffeur défroqué | l'ermite des Voix basses (`s3c-survivant`) | Paillasse du Labo (module Labo) | Greffe gardée : au retour, une greffe au choix est gardée pour le prochain départ ; perdue si le vaisseau tombe |
| Rhéa | Pilote d'escorte | la pilote de la Gorge Ardente (`s4b-survivant`) | Poste d'escorte (module Baie) | Escorte : récupérateurs de la Baie, risque de blessure x 0,6 et butin x 1,2 (`ESCORTE`, data/baie.js) |

Vasko et Rhéa ont été ajoutés le 23 décembre (essai : `tests/vr.mjs`). La greffe gardée est dans `phare.bocal` (`offre` : greffes rapportées, `garde`, `vu`) ; elle est proposée au retour, jamais à la chute, on peut changer d'avis au Labo jusqu'au départ, et le bocal se vide au départ. L'escorte est écrite dans la sortie au moment du départ : une sortie déjà en cours n'est pas recalculée.

Les noms Orvel et « la mineuse de Sel-4 » existaient déjà dans les objectifs d'EC : les survivants les prolongent, sans rien changer à data/secteurs.js. Trois survivants sont dans le secteur 1, pour que le Phare vive dès le premier chapitre.

Cycle : objectif fait (permanent, même si le vaisseau tombe ensuite) → « à bord » → au retour au Phare, sauvé (fenêtre de sauvetage, ligne du journal) → installé (ligne du journal, service ouvert).

## Plans (data/plans.js)

| Plan | Où (épave clé) | Coût (réserves du Phare) | Emplacement rouvert | Effet |
|---|---|---|---|---|
| Serre hydroponique | barge Kessel, Orra Brisée (`s1b-epave`) | 40 ferraille, 25 minerai, 6 échantillons | Serre | 4 échantillons à chaque retour au Phare (à partir du retour suivant) |
| Bloc médical | navette du capitaine, Quais noyés (`s2b-epave`) | 60 ferraille, 40 minerai, 10 échantillons, 4 données | Bloc médical | points de vie de Kael +10 % |
| Générateur auxiliaire | frégate Sans-Nom, Drahn-9 (`s2c-epave`) | 80 ferraille, 60 minerai, 6 données | Salle du générateur | bouclier +10 % |
| Lentille de lanterne | chasseur de primes, Hélice-Grise (`s3b-epave`) | 100 ferraille, 80 minerai, 10 données | Salle de la lanterne | radar +20 % |
| Rayon tracteur | flotte de l'aube, Le Dernier Feu (`s4a-epave`) | 150 ferraille, 120 minerai, 15 données, 2 noyaux | Quai des épaves | remorquer les épaves légendaires (docs/rayon-tracteur.md) |

Un plan retrouvé apparaît au Phare au retour (message, journal, point ambré sur le bouton du Phare). « Construire » dans la fenêtre du Phare : refusé, il dit exactement ce qui manque sans rien retirer ; accepté, il paie et rouvre l'emplacement. Ces plans sont distincts des plans de vaisseau d'EV (`etat.plans`).

## Emplacements (data/phareVivant.js)

Douze emplacements, fixes : sept pour les survivants (chacun lié au module qui accueille son service), quatre salles rouvertes par un plan, et le quai des épaves (rouvert par le rayon tracteur). Chacun attend une seule chose ; vide, il dit laquelle et où chercher (une ligne d'indice). États : vide, à bord, en attente d'installation, occupé, fermé (plan pas trouvé), plan à construire, rouvert.

## Faisceaux

Un faisceau par secteur (src/phareVivant.js, `faisceauxEtat`) :
- éteint : le gardien vit, caché ;
- vacillant : assez d'indices, le gardien est repéré (`gardienRevele` d'EC) ;
- allumé : le gardien est abattu (`gardienBattu` d'EC).

Le secteur 4 mène à la Source : son faisceau ne s'allume pas encore. La fenêtre d'EC « Le Phare rallume un faisceau » et le faisceau dessiné dans le ciel (src/faisceaux.js) sont inchangés ; le Phare vivant ajoute les voyants, l'état dans la fenêtre du Phare et la ligne du journal. Tout est déduit d'`etat.secteurs` : aucune double vérité.

## Journal du Phare

Une ligne sèche et sombre par événement, horodatée, les 40 dernières gardées : arrivée d'un survivant (sa ligne d'arrivée propre), installation, plan retrouvé, salle rouverte (la ligne du plan), faisceau rallumé. Exemple : « Le faisceau orangé brûle de nouveau : Les Cendres d'Arkhal. Quelque part, quelque chose l'a vu. »

## Code

- `data/survivants.js`, `data/plans.js`, `data/phareVivant.js` : nouveaux fichiers, aucune valeur existante de data/ modifiée.
- `src/phareVivant.js` : module pur (essais Node possibles). `synchroniser(etat)` fait arriver au Phare ce qui a été trouvé (seulement sans expédition en cours) ; idempotent. Source de modificateurs « phare » (même objet tant que rien ne change).
- `src/phareVivantEcran.js` : bouton, voyants, fenêtre du Phare, fenêtres de sauvetage (après celles d'EC, avant la crise), blocs de service dans les fenêtres des modules.
- Branchements : `src/phare.js` (bouton, voyants, étiquette des modules, service dans les fenêtres, chaîne des fenêtres d'arrivée), `src/chantier.js` (remise d'Orvel, au paiement et à l'affichage), `src/chapitreExpedition.js` (« à bord », « plan retrouvé » en expédition), `css/phare.css` (même charte : boutons, fenêtres et encarts existants).

## Sauvegarde : version 15

- Migration 14 → 15 : nouveau champ `phare` ; idempotente (un champ `phare` déjà présent est validé et gardé). Rien n'est inventé pendant une expédition : survivants et plans des objectifs déjà faits arrivent au prochain passage au Phare, exactement comme en jeu. Une expédition ou un abordage en cours continuent tels quels.
- Copie de secours automatique avant toute migration : la sauvegarde brute, telle qu'elle était, est copiée dans `epave.partie.avant-migration` (les 3 dernières différentes, jamais effacées par le jeu) avant d'être migrée. `partie.copiesAvantMigration()` et `partie.restaurerAvantMigration(i)` permettent de la relire (bouton « Fichier et copies » des Options).
- Validation : survivants et plans inconnus ignorés, journal borné.

## Essais

`node tests/pv.mjs captures` (port 8796, seul) :
1. sauvetage joué comme un joueur (Orra Brisée, panneau du survivant, « à bord », retour, fenêtre de sauvetage) ;
2. installation (module, journal, compteur, rechargement) ;
3. services : troc refusé puis fait, remise d'Orvel payée au Chantier, stimpak de Hesse une fois par retour, scanner d'Aron mesuré, journaux d'Ilse ;
4. plan : retrouvé, refusé (ce qui manque), construit, récolte une seule fois par retour, rayon tracteur construit, quai rouvert ;
5. faisceaux : éteint, vacillant, allumé avec la fenêtre d'EC, journal, la Source jamais allumée ;
6. migration d'une vraie sauvegarde de main (v14, `tests/donnees/sauvegarde-main-v14.json`, faite par le code de main avec une expédition et un abordage en cours) : copie brute avant, tout gardé, abordage repris, idempotente, survivants et plan au retour ;
7. migration d'une très ancienne sauvegarde (E2f.3, v4, `tests/donnees/sauvegarde-e2f3-v4.json`) et d'une v1 ;
plus des captures en 1366 × 768 et 1920 × 1080, et zéro erreur de console.

## Ce qui reste

- Un bouton dans les Options pour relire les copies d'avant migration.
- Le Labo et la Baie n'ont pas de survivant : une prochaine tranche pourra leur en donner un (la pilote d'escorte de Gorge Ardente, l'ermite des Voix basses, le camp de Lisse).
- Les textes sont provisoires, comme ceux d'EC.
- La refonte visuelle prévue ailleurs reprendra le bouton, les voyants et la fenêtre.
