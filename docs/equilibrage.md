# Équilibrage du chapitre 1 par joueurs simulés

Ce rapport mesure l'équilibre du chapitre 1 (secteur 1 : 6 indices, le gardien, le faisceau) avec un banc de parties simulées. Il dit aussi ce qui a été changé dans `data/`, et pourquoi.

Seules deux valeurs de `data/` ont changé : le minage et le prix des niveaux 3 et 4 du Chantier. Aucun code du jeu, aucun visuel, aucune interface, aucun son, rien de la sauvegarde. Les défauts qui relèvent du code sont seulement décrits (section 5).

## 1. Le banc

Lancer :

```bash
node tests/sim/banc.mjs --parties=10 --json=resultats.json
```

Il joue 3 profils × 10 graines, sans navigateur, en environ 10 s. `--detail` affiche le journal de chaque partie, `--profils=prudent` n'en joue qu'un.

**Ce qui vient du vrai jeu.** Les modules purs de `src/` sont chargés tels quels :
- le combat, les boss et les nids : `src/combat.js`, `src/boss.js` ;
- les galaxies, les épaves et l'abordage (salle par salle) : `src/galaxie.js`, `src/abordageGen.js`, `src/abordage.js` ;
- le héros, l'Atelier, les greffes, les crises, les objectifs et le saut ;
- les stats du vaisseau.

Ce que le banc a recopié de l'interface (rochers, sondage des planètes, signaux, distorsion), il le dit en tête de `tests/sim/moteur.mjs`.

**Calibrage du minage.** `tests/sim/calibrage.mjs` (Playwright) compare le minage du banc et celui du vrai jeu : 30 s de tir au laser sur trois champs près du départ. Résultat : 26/26, 47/47 et 40/40 minerai. Identique.

**Les profils** (`tests/sim/profils.mjs`). Aucun n'a de réflexes, sauf l'Optimiseur qui esquive.

| Profil | Lenteur | Rentre quand | Achats | Combat |
|---|---|---|---|---|
| Prudent (« mon père ») | ×1,6, lit tout | coque < 50 % pendant 2,5 s | 1 ou 2 par passage (coque, bouclier), laser après la 1re sortie | évite nids et nid-mère, n'esquive pas |
| Fonceur | ×0,6 | coque < 15 % | coque, bouclier, moteurs, Cloueur | tire sur tout, n'esquive pas |
| Optimiseur | ×1 | coque < 30 % ou contamination 75 | tout ce qui est rentable, Baie, Infirmerie | esquive (copie de `tests/e9-equilibre.mjs`), fouille tout |

**Limites.**
- Les galaxies du secteur 1 ont des graines fixes (EC). Les 10 graines ne changent donc que les choix du joueur : greffes, arrêts en distorsion, critiques, tirages. Les durées varient peu (± 5 min).
- Les joueurs simulés savent où aller et ne se perdent jamais. Un humain mettra plus longtemps, surtout le Prudent : à lire ces durées comme un **minimum**.
- Pas de rendu, pas de pause, pas de réglages.
- Les marchands et les anomalies ne font rien en jeu. Le banc les visite seulement.

## 2. Résultats avant les changements (valeurs de `main`)

Médianes sur 10 parties par profil, données de `main` à `58782d5`.

| | Prudent | Fonceur | Optimiseur |
|---|---|---|---|
| Chapitres finis | 10/10 | 10/10 | 10/10 |
| Durée du chapitre | **1 h 06** (64–67 min) | 0 h 37 (35–38) | 0 h 46 (38–54) |
| 6 indices réunis à | 25 min | 14 min | 27 min |
| Essais du gardien | 4 | 3 | 1 |
| Ferraille / h | 280 | 688 | 469 |
| Minerai / h | 455 | 879 | **2 159** |
| Échantillons / h | 46 | 130 | 75 |
| Données / h | 35 | 78 | 39 |
| Noyaux (par partie) | 0 | 1 | 2 |
| Laser acheté après | 29 min (son choix) | 0 min | 0 min |
| Morts du vaisseau | 0 | 10 (la Ruche, une par partie) | 0 |
| Morts injustes (≥ 30 % de coque 2 s avant) | 0 | 0 | 0 |
| Temps sans rien d'utile (trous de 90 s ou plus) | 28 min | 16 min | 17 min |
| Ferraille gagnée / dépensée / restante | 306 / 135 / 196 | 412 / 356 / 81 | 357 / 254 / 128 |
| Minerai gagné / dépensé / restant | 497 / 59 / **438** | 549 / 149 / 400 | 1 638 / 123 / **1 515** |
| Échantillons gagnés / dépensés | 52 / 0 | 78 / 0 | 56 / 3 |
| Données gagnées / dépensées | 38 / 0 | 47 / 3 | 32 / 0 |

D'où vient la ferraille (moyenne par partie, Prudent / Fonceur / Optimiseur) :

| Source | Prudent | Fonceur | Optimiseur |
|---|---|---|---|
| Épaves | 114 | 241 | 129 |
| Objectifs | 76 | 72 | 108 |
| Planètes | 49 | 38 | 10 |
| Boss | 41 | 62 | 77 |

### Constats

**C1. Le minerai est trop abondant : il ne limite rien (trop facile).**
- Tout le Chantier, les 6 modules jusqu'au niveau 5, coûte 847 minerai.
- L'Optimiseur en ramasse 1 638 avant la fin du chapitre, en 9 min de minage par partie.
- Le Prudent, qui ne mine que 25 s par arrêt, finit avec 438 minerai inutilisés sur 497.
- Le commentaire de `data/chantier.js` prévoit « 15 à 40 minerai des astéroïdes » par sortie. Le Prudent en ramène environ 100 par sortie, l'Optimiseur plus de 500.

Scénario : graine 1, Optimiseur. Il achète le laser au départ et mine 40 s à chaque objectif. Au premier retour (36 min), il a 2 045 minerai et le Chantier ne peut en absorber que 847.

**C2. Le chapitre est trop court pour le Prudent (cible : 1 h 30 à 3 h).**
- Il réunit les 6 indices en 25 min, puis bat la Ruche au 4e essai avec coque 3 et bouclier 3, vers 66 min.
- Il ne manque jamais de ferraille : à la fin, 196 restent sans emploi.
- Le Fonceur finit en 37 min. Il achète d'un coup coque 2, 3, 4 et 5 au premier retour (33 min), avec la ferraille des épaves (241 par partie).

**C3. Les échantillons et les données s'accumulent sans emploi (inutiles au chapitre 1).**
- 50 à 90 échantillons sont ramassés, 0 à 3 dépensés : le Labo est « bientôt », et seule la crise Passager en consomme.
- 30 à 45 données sont ramassées, 0 à 3 dépensées : elles servent aux niveaux 4 et 5 et aux portes.
- Ce n'est pas une affaire de valeurs : il manque un usage (code). Rien n'a été changé.

**C4. Les temps morts.**
- Ce sont surtout les trajets en distorsion vers le repaire, à environ 700 000 km du départ (« saut » : 5 à 7 min par partie), et les vols vers les objectifs.
- Au Phare, le Prudent passe 10 visites sur 50 sans rien pouvoir acheter.

**C5. Aucune mort injuste, aucun blocage définitif.**
- Le Fonceur meurt une fois par partie contre la Ruche. C'est son seuil de 15 % : il voit la coque descendre et reste.
- Aucun blocage définitif. « Rentrer » est toujours possible.

**C6. Deux faux blocages vus en route, qui venaient du banc et non du jeu.**
- Un héros rentré d'une chute à 30 % de ses PV, sans stimpak, entrait dans l'épave suivante pour en ressortir aussitôt (400 fois sur une partie de 3 h 20). Un joueur rentrerait le soigner.
- Depuis la Forge muette, aucune sortie ne mène au repaire. Il faut deux sauts, par Vael-Cendre ou Orra Brisée.

Le banc fait maintenant comme un joueur dans ces deux cas.

## 3. Valeurs changées

| Fichier | Valeur | Avant | Après | Pourquoi |
|---|---|---|---|---|
| `data/galaxies.js` | `TIR.mineraiParTaille` | 1/8 | 1/20 | C1 : moins de minerai par rocher |
| `data/galaxies.js` | `TIR.pvParTaille` | 2,2 | 4,4 | C1 : un rocher se mine deux fois moins vite. Seul, le changement précédent ne suffit pas : les petits rochers donnent toujours « au moins 1 » |
| `data/chantier.js` | ferraille, niveau 3 (coque, bouclier, radar, scanner, soute, moteurs) | 40, 35, 30, 35, 35, 40 | 55, 45, 40, 45, 45, 55 | C2 : +35 % (arrondi à 5) |
| `data/chantier.js` | ferraille, niveau 4 (mêmes modules) | 75, 65, 60, 65, 70, 75 | 100, 90, 80, 90, 95, 100 | C2 : +35 % (arrondi à 5) |

Les niveaux 2 (« payables après une ou deux sorties », comme le veut le commentaire du Chantier) et 5, le laser, les boss et les ennemis ne bougent pas.

Les boss ne sont pas touchés : `tests/e9-equilibre.mjs` montre que la Ruche est au bord de la rupture. Avec 2 300 PV au lieu de 1 900, un vaisseau immobile en coque 2 et bouclier 2 n'en vient plus à bout. Cela casserait la promesse « jouable sans réflexe ».

## 4. Résultats après les changements

| | Prudent | Fonceur | Optimiseur |
|---|---|---|---|
| Durée du chapitre | **1 h 43** (93–105 min) | 0 h 36 (32–36) | 0 h 47 (41–55) |
| Essais du gardien | 6 | 3 | 1 |
| Victoire sur le gardien | coque 4, bouclier 4 (ou 5 et 3), coque au plus bas 68 à 84 % | coque 5, au plus bas 15 % | coque 3, bouclier 3, sans un coup sur la coque |
| Ferraille / h | 233 | 631 | 480 |
| Minerai / h | 288 | 300 | 750 |
| Minerai gagné / dépensé / restant | 437 / 147 / 291 | 179 / 114 / 65 | 585 / 108 / 477 |
| Ferraille gagnée / dépensée / restante | 388 / 365 / 48 | 360 / 342 / 43 | 373 / 257 / 141 |
| Morts (injustes) | 0 (0) | 10 (0), la Ruche | 0 (0) |
| Temps à s'équiper (sorties sans objectif) | 23 min | 10 min | 0 min |
| Phare sans achat possible | 26 visites sur 86 | 10 sur 39 | 0 sur 20 |

**Ce que ça donne.**
- Le Prudent entre dans la cible : 1 h 43, et sans doute plus pour un humain.
- Ses deux ressources servent maintenant : il dépense 94 % de sa ferraille et la moitié de son minerai.
- Le minerai reste en surplus pour l'Optimiseur, qui mine beaucoup, mais plus d'un facteur 10.
- Le Fonceur et l'Optimiseur ne changent presque pas. Leur ferraille vient surtout des épaves et des objectifs. Le Fonceur paie coque 5 avant d'aller voir la Ruche.

**À surveiller.**
- Le Prudent passe 23 min à « s'équiper » : des sorties sans objectif, pour la ferraille.
- Un Prudent humain sera plus lent encore. Si les premiers essais dépassent 3 h, ramener le niveau 4 à +20 %.

**Vérifié après les changements.**
- `node tests/e9-equilibre.mjs` : tout est bon.
- `tests/e7a.mjs` (Chantier) : tout est bon.
- `tests/e2f.mjs` (tir) : tout est bon.
- `tests/e4.mjs` (minage) : tout est bon à deux passages sur trois. Le premier passage a eu 1 échec, non identifié car la sortie était filtrée ; le rendu logiciel tournait à 4 à 8 images/s. Les deux passages suivants n'ont aucun échec.

## 5. Défauts du code

D1, D2 et D3 sont corrigés depuis la branche `correction-defauts` (16 décembre). D4, D5 et D6 restent ouverts : ce sont des fonctions qui manquent ou des choix de conception, pas des erreurs.

**D1. Cliquer sur le boss au lieu d'« Affronter » colle le vaisseau à son bord, où chaque salve touche en entier.**
- `src/expedition.js:1075-1082` : une cible « boss vivant » s'arrête à `rayon + BOSS.contact + 30` du centre, soit 40 à 70 unités du bord.
- Les salves en éventail (`spores` du nid-mère, `bordee` de la Ruche) ne s'écartent pas à cette distance : tous les projectiles frappent.
- Mesuré avec une première version du banc qui plaçait le vaisseau ainsi :
  - nid-mère au palier 2, coque 100 : −24 puis −24 de coque en 0,8 s ;
  - Ruche, coque 190 : −41 puis −41 en 0,5 s.
- Dans ces conditions, le Fonceur mourait 5 à 8 fois sur 10 de 42 à 50 % de coque en moins de 2 s.
- Placé par « Affronter » (à 420 du bord), le même vaisseau ne prend qu'un projectile par salve.
- Un joueur qui ne connaît pas le panneau risque une mort qu'il ne peut pas comprendre.
- Précision (vérifiée dans le vrai jeu) : hors combat, l'engagement à 700 du bord efface déjà la cible, et le vaisseau s'arrête vers 640. Le défaut touche le clic sur un boss **déjà en combat**. Sur `main`, le vaisseau finit alors à 73 du bord.
- **Corrigé** : un clic sur un boss vivant arrête le vaisseau à `BOSS.engagement × 0,6` du bord (420), comme « Affronter ». Vérifié par `tests/e9.mjs` (section « clic » : 423 du bord, contre 73 sur `main`).

**D2. Abattre le gardien ne rapporte aucune XP.**
- `src/expedition.js:1567` appelle `herosExp.xp(b.type)`.
- Pour la Ruche, `b.type` vaut `'ruche'` (comme `'croiseur'` et `'echo'` pour les autres gardiens), alors que `data/heros.js` (XP) n'a qu'une clé `gardien: 250`.
- Résultat : 0 XP au lieu de 250. Le nid-mère, lui, a bien sa clé `nidmere`.
- **Corrigé** : tout boss autre que le nid-mère donne l'XP `gardien`. Vérifié par `tests/e9.mjs`. Au banc, l'Optimiseur finit le chapitre au niveau 6 au lieu de 5 ; les durées ne changent pas.

**D3. La Batterie de l'Atelier ne sert à rien en abordage.**
- Pendant l'abordage, aucun bouton ne l'utilise.
- Seule la Baie (sorties des récupérateurs) la consomme.
- **Corrigé** : quand la lampe s'éteint, une batterie du stock est changée d'elle-même (+100 s, ligne « Batterie changée » au journal). Pas de bouton en plus : le joueur n'a rien à gérer, et la console d'abordage n'a pas la place d'un quatrième bouton. Vérifié par `tests/e5.mjs`.

**D4. Les marchands et les anomalies ne font rien.**
- Ils rapportent seulement l'XP de visite (5 et 20).
- Le Marché du Phare est « bientôt ».

**D5. Les échantillons n'ont pas d'usage au chapitre 1 (voir C3).**
- Le Labo est « bientôt ». Tant qu'il ne l'est plus, les échantillons s'empilent.
- On pourrait les retirer des butins du secteur 1, ou leur donner un usage.

**D6. Les planètes et les caisses repoussent à chaque expédition.**
- L'état des points d'intérêt est par expédition. Les mêmes planètes, dans la même galaxie, redonnent le même butin à chaque sortie.
- C'est ce qui permet au Prudent de « s'équiper » sans fin. Choix de conception ou oubli : à trancher.
