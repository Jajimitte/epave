// Le coeur du Phare, sa boucle et ce qu'elle raconte. Aucune logique ici (src/coeur.js).
//
// Au fond de l'astéroïde, derrière une porte soudée, dort ce que presque personne ne connaît.
// Tout ce qu'on répare tire sur lui. Les quatre gardiens étaient ses verrous : le dernier
// abattu, on peut le nourrir ; il ouvre un trou de ver vers les mêmes secteurs, plus durs, et
// la base est un peu plus gagnée par l'essaim. À la dernière boucle, il éclôt.
//
// - parBoucle : ce que chaque boucle ajoute (force et nombre des ennemis, en part ; butin et
//   contamination, en %). - part : ce qui compte dans ce qu'on tire du coeur (total 100).

export const BOUCLE_MAX = 3;
export const COEUR = {
  parBoucle: { force: 0.3, nombre: 0.12, butin: 20, contamination: 8 },
  part: { niveaux: 60, gardiens: 40 },
  cadeau: [{ noyaux: 2, donnees: 10 }, { noyaux: 3, donnees: 16 }, { noyaux: 4, donnees: 24 }, { noyaux: 6, donnees: 40 }],
};

export const TEXTES_COEUR = {
  porte: 'La porte scellée',
  nom: 'Le cœur',
  bouton: 'Descendre jusqu\'à la porte',
  tire: 'Tiré du cœur',
  tireCache: 'Lumière consommée', // tant que la porte est fermée, personne ne sait ce qu'il y a derrière
  verrouInconnu: 'Une autre barre',
  verrous: 'Verrous',
  verrouTenu: 'tient encore',
  verrouRompu: 'rompu',
  boucle: 'Boucle {n}',
  // Ce que dit la porte, selon les gardiens abattus (première boucle), puis selon la boucle.
  etats: [
    'Au fond de la faille, une porte plus vieille que le Phare. Elle est soudée de ce côté-ci : on n\'a pas voulu empêcher d\'entrer. Un peu de lumière passe dessous. Tout ici vit de cette lumière, et personne ne demande d\'où elle vient.',
    'Depuis que le premier gardien est tombé, la porte a cédé d\'un doigt. Derrière, c\'est chaud. La lumière bat : trois éclats, une pause.',
    'Deux barres sur trois ont lâché, seules, pendant la nuit. Les machines tournent mieux qu\'elles ne le devraient.',
    'On entend le battement depuis les quais, maintenant. Les marchands trouvent ça rassurant.',
    'Plus rien ne tient la porte. Au milieu de la salle, une étoile de la taille d\'une maison, et les anneaux qu\'on lui avait mis. Elle a l\'air d\'attendre qu\'on lui demande quelque chose.',
  ],
  etatsBoucle: [
    null,
    'Des veines ont poussé dans la roche, autour de la porte. Elles sont tièdes. Le rendement n\'a jamais été aussi bon.',
    'De la chitine sur les montants. On la gratte le matin, elle est revenue le soir. Hesse dit que ça cicatrise.',
    'Ce n\'est plus une lumière, c\'est un regard. Quand on lui parle, le battement ralentit.',
  ],
  ne: 'La salle est vide. Les anneaux sont ouverts vers le dehors, comme une coquille. Il fait froid, et le Phare tourne encore, sur ce qu\'elle a laissé.',
  pret: 'Le cœur est prêt',
  // Le choix, une fois les quatre verrous rompus.
  choixTitre: 'Il vous attend',
  choix: [
    'Avec tout ce que vous avez réparé, il a enfin de quoi ouvrir. Un trou de ver, au milieu de la salle. De l\'autre côté : les mêmes secteurs, les mêmes noms, et quelque chose qui a eu plus de temps que nous.',
    'Il en redemande. Le passage s\'ouvrira plus loin, dans des secteurs où l\'essaim est chez lui depuis longtemps.',
    'Il ne demande plus, il tire. Les machines du Phare tournent pour lui. Un dernier passage, le plus profond.',
    'Il n\'y a plus de passage à ouvrir. Il n\'y en a jamais eu besoin. Il lui manque une seule chose : que vous le nourrissiez encore une fois.',
  ],
  garde: 'Vous gardez tout : base, vaisseau, héros, équipage, ressources. Les secteurs se referment, plus durs et plus riches. Une copie de la partie est faite avant.',
  gardeFin: 'Vous gardez tout, et la partie continue. Une copie est faite avant.',
  nourrir: 'Le nourrir',
  brider: 'Le brider encore',
  confirmeTitre: 'Nourrir le cœur ?',
  confirmer: 'Ouvrir le passage',
  confirmerFin: 'Le nourrir une dernière fois',
  bride: 'Vous refermez les anneaux. Il attendra : il sait faire.',
  // Après le passage.
  passages: [
    null,
    { titre: 'De l\'autre côté', texte: 'La lumière a tout traversé, puis elle est revenue. Le Phare est là, au complet. Les étoiles sont à leur place, à un cheveu près. Sur les cartes, les quatre gardiens sont de nouveau debout. Et la roche, autour de la porte, a pris une couleur de peau.' },
    { titre: 'Plus loin encore', texte: 'Cette fois, personne n\'a crié. On s\'habitue. Les marchands sont revenus avant l\'aube, plus nombreux ; ils disent qu\'on voit notre lumière de partout. Rien, dehors, ne s\'approche d\'elle pour l\'éteindre.' },
    { titre: 'Le fond du fond', texte: 'Il bat à votre rythme, maintenant. Ou c\'est l\'inverse. Les gardiens qui restent ne gardent plus une route : ils regardent tous vers ici.' },
  ],
  naissance: { titre: 'Elle est née', texte: [
    'Les anneaux s\'ouvrent sans bruit. Ce que vous preniez pour une étoile se déplie.',
    'Une plaque, au fond de la salle, sous la suie : « Quatre gardes. Quatre verrous. Ne la réveillez pas. » Les quatre noms sont ceux des navires que vous avez abattus.',
    'La Ruche, le Croiseur, l\'Écho, la Source : ils ne nous attaquaient pas. Ils nous empêchaient de la nourrir. L\'essaim n\'avait pas de reine. Maintenant, si.',
    'Elle passe au-dessus du Phare, immense, et elle ne vous fait rien. Elle se souvient de qui l\'a élevée. Puis elle part vers les secteurs habités.',
  ], suite: 'La partie continue. Elle est dehors, et le Phare est à vous.', fermer: 'Regarder la lumière partir' },
  journal: { nourri: 'Le cœur a été nourri. Boucle {n}.', ne: 'Le cœur est vide. Ce qui en est sorti est parti vers les secteurs habités.' },
  dureTitre: 'Secteurs plus durs',
  dure: 'Ennemis {force} % plus forts et {nombre} % plus nombreux, butin +{butin} %.',
};

// Ce que disent les gardiens en tombant : un doute à la première boucle, un aveu à la dernière.
export const DERNIERS_MOTS = {
  1: ['Dans l\'épave de la Ruche, les pilotes tournaient le dos au Phare. Comme on se met devant quelqu\'un.',
    'La Ruche ne visait pas votre vaisseau. Elle visait la route du retour.',
    'À la radio, une voix de colon, très vieille : « Elle grandit. Coupez-lui la lumière. »',
    'La Ruche s\'est laissé faire. Son dernier message tenait en un mot : « Encore. »'],
  2: ['Le journal du Croiseur n\'a qu\'un ordre, répété chaque jour : « Tenir la porte. » Il n\'y a pas de porte à bord.',
    'Les quarante couchettes sont gravées, sous le matelas : des tours de garde.',
    'Le Croiseur avait vos plans, et une croix sur la faille.',
    'Le capitaine avait fini par vous écrire : « Ce n\'est pas votre faute. Elle a la voix de ceux qu\'on aime. »'],
  3: ['L\'Écho a répété votre voix. Elle disait une phrase que vous n\'avez pas encore prononcée : « Je l\'ai nourrie. »',
    'L\'Écho imitait un berceau qu\'on arrête de balancer.',
    'Il n\'y avait plus de voix dans le puits. Seulement un battement, le même que chez vous.',
    'L\'Écho a prononcé un nom, un nom de reine. Kael l\'a reconnu.'],
  4: ['La Source battait comme notre cœur. Vous l\'avez fait taire. Le nôtre bat deux fois plus fort.',
    'La Source était l\'aînée. On l\'avait laissée mourir de faim, exprès. Quarante volontaires.',
    'Elle vous a regardé approcher sans se défendre, comme on prévient un enfant.',
    'La Source est morte pour rien. L\'autre est presque prête.'],
};
