# Le rayon tracteur, le quai et les épaves légendaires (RT, 23 décembre 2026)

Suite du Phare vivant : « une épave légendaire ramenée au rayon tracteur devient un quai », et la récupération de débris au rayon, avec un effet visible. DESIGN.md n'est pas modifié.

## Pour le joueur

- **Débris, dès le premier départ.** Trois débris flottent autour de chaque épave repérée. En passant à côté, le grappin de bord les attrape tout seul et les tire jusqu'à la soute (1 ou 2 ferraille, parfois un minerai ou une donnée). Aucun bouton, aucun réflexe.
- **Quatre épaves légendaires**, une par secteur, plus grandes que les autres, avec un feu encore allumé. On les croise dès le secteur 1, trop lourdes : leur panneau dit pourquoi et où chercher le plan. On peut quand même les aborder.
- **Le rayon tracteur** se construit au Phare, avec le plan de la flotte de l'aube (Le Dernier Feu, secteur 4), au prix déjà prévu. Il rouvre le quai et allonge la portée du grappin.
- **Remorquer** : un bouton dans le panneau. Le pilote automatique mène l'épave au faisceau du Phare, à 9 000 km (environ 40 secondes). Vitesse réduite, ni distorsion ni saut. L'essaim attaque trois fois ; le tir automatique suffit.
- **Rien ne se perd.** On peut lâcher l'épave et la reprendre. Si le vaisseau tombe ou rentre avant l'arrivée, elle retrouve sa place pour l'expédition suivante. Une fois prise par le faisceau, elle est au Phare pour toujours, même si le vaisseau tombe ensuite.
- **Au retour**, une fenêtre raconte ce qu'on trouve à bord. L'épave reste amarrée à côté de la lanterne, avec un bonus permanent.

## Les épaves (data/tracteur.js)

| Épave | Galaxie | Bonus permanent | Versé aux réserves |
|---|---|---|---|
| La Veuve, cargo | Halo de Tessk (s1c) | butin des ennemis et des nids +10 % | 80 ferraille, 40 minerai, 1 noyau |
| La Cathédrale, cuirassé | Drahn-9 (s2c) | coque +15 % | 160 ferraille, 60 minerai, 1 noyau |
| La Muette, navire-hôpital | Sillon d'Aube (s3d) | contamination 15 % moins vite | 120 ferraille, 25 échantillons, 2 noyaux |
| La Dernière Aube, porte-canons | Les Racines (s4c) | dégâts des armes +15 % | 200 ferraille, 120 minerai, 3 noyaux |

Une épave légendaire est une épave ordinaire de sa galaxie, marquée : aucun point n'est ajouté ni déplacé, donc les expéditions en cours restent justes.

## Code

- `data/tracteur.js` : tous les nombres et les textes.
- `src/tracteur.js` : règles pures (marquage, débris, trajet, changements, validation).
- `src/tracteurExpedition.js` : débris, panneau, remorque, vagues, prise ; appelé par `src/expedition.js`.
- `src/tracteur3d.js` : rayon, débris, faisceau du Phare, feu des épaves. Pools fixes.
- `src/quais.js` : silhouettes au Phare, fenêtre d'arrivée, liste du quai.
- Branchements : `src/galaxie.js` (marquage), `src/combat.js` (`renfort`), `src/rendu3d.js` (taille, nom), `src/minicarte.js`, `src/phareVivant.js` (bonus, source « phare »), `src/sons.js` (bourdon du rayon).

## Sauvegarde : version 16

`phare.quais` (vide), et pour une expédition en cours `tracteur` (aucune remorque) et `debris` (aucun ramassé). Rien d'autre ne bouge. La copie brute avant migration est faite comme d'habitude.

## Essai

`node tests/rt.mjs captures` (port 8813, seul).

## Ce qui reste

- Équilibrage à sentir en jouant : la difficulté des trois vagues dans les secteurs 3 et 4, les bonus.
- Le plan arrive tard (secteur 4), comme décidé pour le Phare vivant : les épaves légendaires font revenir dans les premiers secteurs.
- Les textes sont provisoires, comme ceux d'EC.
