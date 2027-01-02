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
    'Il y a une porte au fond de la faille, plus vieille que le Phare. Elle est soudée, et de ce côté-ci. Un peu de lumière passe dessous. Toute la base tourne là-dessus, et personne ne sait ce que c\'est.',
    'Depuis que vous avez tué le premier gardien, la porte s\'est ouverte d\'un doigt. Il fait chaud derrière. La lumière clignote : trois fois, puis une pause.',
    'Deux des trois barres sont tombées toutes seules cette nuit. Et les machines marchent mieux que jamais.',
    'On entend battre depuis les quais, maintenant. Les marchands aiment bien, ils disent que ça berce.',
    'Plus rien ne retient la porte. Au milieu de la salle il y a une espèce d\'étoile, grosse comme une maison, avec des anneaux autour. On dirait qu\'elle attend.',
  ],
  etatsBoucle: [
    null,
    'Des veines ont poussé dans la roche autour de la porte. Elles sont tièdes. Les machines n\'ont jamais aussi bien tourné.',
    'Il y a de la carapace sur le cadre de la porte. On la gratte le matin, et le soir elle est revenue. Hesse dit que ça cicatrise.',
    'C\'est plus vraiment une lumière. Ça vous regarde. Quand on lui parle, ça bat moins vite.',
  ],
  ne: 'La salle est vide. Les anneaux sont ouverts vers l\'extérieur et il fait froid. Le Phare tourne encore, avec ce qu\'elle a laissé.',
  pret: 'Le cœur est prêt',
  // Le choix, une fois les quatre verrous rompus.
  choixTitre: 'Il vous attend',
  choix: [
    'Avec tout ce que vous avez réparé, il y a assez d\'énergie pour ouvrir un trou de ver, au milieu de la salle. De l\'autre côté, ce sont les mêmes secteurs, avec les mêmes noms. Mais l\'essaim y est depuis plus longtemps.',
    'Il en veut encore. Le prochain passage mènera plus loin, là où l\'essaim est installé depuis des années.',
    'Il prend l\'énergie tout seul, maintenant. Toutes les machines tournent pour lui. C\'est le dernier passage, et le plus profond.',
    'Il n\'y a plus de passage à ouvrir. Il y en avait pas besoin, en fait. Il veut juste que vous lui donniez de l\'énergie une dernière fois.',
  ],
  garde: 'Vous gardez tout : la base, le vaisseau, le héros, l\'équipage et les ressources. Les secteurs recommencent, plus difficiles et plus riches. Une copie de la partie est faite avant.',
  gardeFin: 'Vous gardez tout, et la partie continue. Une copie est faite avant.',
  nourrir: 'Le nourrir',
  brider: 'Le brider encore',
  confirmeTitre: 'Nourrir le cœur ?',
  confirmer: 'Ouvrir le passage',
  confirmerFin: 'Le nourrir une dernière fois',
  bride: 'Vous refermez les anneaux. Il attendra.',
  // Après le passage.
  passages: [
    null,
    { titre: 'De l\'autre côté', texte: 'La lumière est passée à travers tout, et puis elle est revenue. Le Phare est entier, tout le monde va bien. Sur les cartes, les quatre gardiens sont de nouveau là. Et la roche autour de la porte est devenue rose.' },
    { titre: 'Plus loin encore', texte: 'Cette fois, personne n\'a crié. Les marchands étaient revenus avant le matin, encore plus nombreux. Ils disent qu\'on voit la lumière de partout.' },
    { titre: 'Le fond du fond', texte: 'Il bat en même temps que votre cœur. Et les gardiens qui restent sont tous tournés vers chez nous.' },
  ],
  naissance: { titre: 'Elle est née', texte: [
    'Les anneaux s\'ouvrent sans bruit. C\'était pas une étoile. Ça se déplie.',
    'Il y a une plaque au fond de la salle, sous la suie : « Quatre gardes. Quatre verrous. Ne la réveillez pas. » En dessous, quatre noms. Ce sont ceux des vaisseaux que vous avez détruits.',
    'La Ruche, le Croiseur, l\'Écho, la Source. Ils ne nous attaquaient pas, ils voulaient nous empêcher de la nourrir. L\'essaim n\'avait pas de reine. Maintenant il en a une.',
    'Elle passe au-dessus du Phare. Elle est immense, et elle ne vous fait rien. Elle vous connaît, c\'est vous qui l\'avez nourrie. Puis elle part vers les secteurs habités.',
  ], suite: 'La partie continue. Elle est dehors, et le Phare est toujours à vous.', fermer: 'Regarder la lumière partir' },
  journal: { nourri: 'Le cœur a été nourri. Boucle {n}.', ne: 'Le cœur est vide. Ce qui en est sorti est parti vers les secteurs habités.' },
  dureTitre: 'Secteurs plus durs',
  dure: 'Ennemis {force} % plus forts et {nombre} % plus nombreux, butin +{butin} %.',
};

// Ce que disent les gardiens en tombant : un doute à la première boucle, un aveu à la dernière.
export const DERNIERS_MOTS = {
  1: ['Dans la Ruche, les pilotes avaient tous le dos tourné au Phare. Comme s\'ils le protégeaient.',
    'La Ruche ne visait pas votre vaisseau. Elle visait la route pour rentrer chez vous.',
    'On a reçu un message radio, une très vieille voix : « Elle grandit. Coupez-lui la lumière. »',
    'La Ruche ne s\'est presque pas défendue. Son dernier message, c\'était : « Encore. »'],
  2: ['Dans le journal du Croiseur il y a le même ordre tous les jours : « Tenir la porte. » Il n\'y a pas de porte spéciale à bord.',
    'Il y a des choses gravées sous les quarante matelas. Ce sont des tours de garde.',
    'Le Croiseur avait les plans de votre base, avec une croix sur la faille.',
    'Le capitaine vous avait écrit : « Ce n\'est pas votre faute. Elle prend la voix des gens qu\'on aime. »'],
  3: ['L\'Écho a parlé avec votre voix. Il a dit : « Je l\'ai nourrie. » Vous n\'avez jamais dit ça.',
    'L\'Écho faisait un bruit de berceau. Et puis ça s\'est arrêté.',
    'On entend plus de voix dans le puits. Juste un battement, le même que chez nous.',
    'L\'Écho a dit un prénom. Kael le connaissait.'],
  4: ['La Source battait comme notre cœur à nous. Maintenant qu\'elle est morte, le nôtre bat deux fois plus fort.',
    'La Source était la première. Ils l\'avaient laissée mourir de faim, exprès. Il avait fallu quarante volontaires.',
    'Elle vous a laissé approcher sans rien faire. On aurait dit qu\'elle voulait vous prévenir.',
    'La Source est morte pour rien. L\'autre est presque prête.'],
};
