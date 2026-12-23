// Le rayon tracteur, le quai des épaves et les épaves légendaires (étape RT, 23 décembre).
// Aucune logique ici : src/tracteur.js, src/tracteurExpedition.js, src/tracteur3d.js et
// src/phareVivantEcran.js lisent ces valeurs. Textes provisoires, comme ceux d'EC.
//
// Deux choses différentes, pour ne pas les confondre :
// - le grappin de bord : tous les vaisseaux l'ont, dès le premier départ. Il attrape tout seul
//   les petits débris qui flottent autour des épaves et les tire jusqu'à la soute ;
// - le rayon tracteur : un plan à retrouver (data/plans.js) et à construire au Phare. Il remorque
//   une épave légendaire jusqu'au faisceau du Phare, qui l'emporte : elle devient un quai.

// Débris autour de chaque épave. Distances en unités du monde (vaisseau : environ 120).
export const GRAPPIN = {
  parEpave: 3,                // débris par épave
  distance: [330, 620],       // du centre de l'épave
  portee: 380,                // le grappin attrape un débris à cette distance du vaisseau
  porteeTracteur: 620,        // avec le rayon tracteur construit
  duree: 1.1,                 // secondes pour ramener un débris
  // Contenu : tiré au sort (poids) pour chaque débris, toujours le même.
  butin: [
    { res: 'ferraille', n: 1, poids: 50 },
    { res: 'ferraille', n: 2, poids: 25 },
    { res: 'minerai', n: 1, poids: 20 },
    { res: 'donnees', n: 1, poids: 5 },
  ],
};

// Remorquage : volontairement court et sans adresse. Le pilote automatique y mène, le tir
// automatique défend ; on peut lâcher et reprendre l'épave quand on veut.
export const REMORQUAGE = {
  trajet: 9000,               // distance entre l'épave et le faisceau du Phare (moins de 40 s de vol)
  vitesse: 0.85,              // part de la vitesse normale ; ni croisière ni distorsion
  boost: 1.4,                 // multiplicateur du boost en remorque (au lieu de 2,5)
  longe: 640,                 // l'épave suit à cette distance (de centre à centre)
  arrivee: 420,               // le faisceau prend l'épave quand le vaisseau en est à cette distance
  depart: 3.2,                // secondes : l'épave s'élève dans le faisceau
  // L'essaim sent la remorque : une vague quand cette part du trajet est faite. n : Rejetons,
  // multipliés par le nombre de danger(profondeur) comme les vagues des nids.
  vagues: [{ a: 0.2, n: 3 }, { a: 0.5, n: 4 }, { a: 0.78, n: 4 }],
  distanceVague: 900,         // d'où ils arrivent
};

// Une épave légendaire par secteur, posée sur une épave de la galaxie lieu (toujours la même).
// - couleur : son feu, encore allumé. indice : ce que la fenêtre du Phare en dit tant qu'on ne
//   l'a pas vue. recit : son panneau. quai : ce qu'on y trouve une fois amarrée (fenêtre du
//   Phare). bonus : modificateurs (source « phare »), permanents. effet : le même, en clair.
// - reserves : ce que le Phare en tire tout de suite, versé aux réserves.
export const LEGENDES = [
  {
    id: 'veuve', nom: 'La Veuve', classe: 'Cargo de ravitaillement', lieu: 's1c', couleur: '#ff9a4a',
    indice: 'Un cargo que personne n\'a vu se vider. On le dit au Halo de Tessk.',
    recit: 'Le plus gros cargo du Phare. Il partait plein et revenait vide, toujours à l\'heure. La dernière fois, il est revenu plein : ses soutes sont soudées de l\'extérieur.',
    quai: 'On a ouvert les soutes de la Veuve une par une. Des provisions pour quarante ans, rangées par date. La dernière caisse porte celle d\'aujourd\'hui.',
    bonus: { butin: 10 }, effet: 'Butin des ennemis et des nids : +10 %.',
    reserves: { ferraille: 80, minerai: 40, noyaux: 1 },
  },
  {
    id: 'cathedrale', nom: 'La Cathédrale', classe: 'Cuirassé de ligne', lieu: 's2c', couleur: '#8ec8ff',
    indice: 'Un cuirassé que la géante de Drahn-9 n\'arrive pas à avaler.',
    recit: 'Un cuirassé haut comme une nef. Ses plaques sont gravées de noms, à l\'intérieur. Le blindage a tenu. L\'équipage s\'est rendu à quelque chose, à genoux, tourné vers la proue.',
    quai: 'La Cathédrale est à quai. On découpe son blindage pour en couvrir le vaisseau. On ne découpe pas les plaques gravées : trois noms sont encore au Phare.',
    bonus: { coqueMax: 15 }, effet: 'Coque du vaisseau : +15 %.',
    reserves: { ferraille: 160, minerai: 60, noyaux: 1 },
  },
  {
    id: 'muette', nom: 'La Muette', classe: 'Navire-hôpital', lieu: 's3d', couleur: '#d9a2ff',
    indice: 'Un navire-hôpital qui n\'émet plus rien, pas même du bruit. Vers le Sillon d\'Aube.',
    recit: 'Un hôpital de guerre aux cloisons doublées de plomb. À bord, on n\'entend plus les voix de Morrow. Les malades ont écrit la même chose sur tous les murs : « enfin ».',
    quai: 'Les récupérateurs qui dorment à bord de la Muette ne rêvent pas. Hesse a demandé une couchette. Tout le monde a demandé une couchette.',
    bonus: { contamination: -15 }, effet: 'La contamination monte 15 % moins vite.',
    reserves: { ferraille: 120, echantillons: 25, noyaux: 2 },
  },
  {
    id: 'aube', nom: 'La Dernière Aube', classe: 'Porte-canons', lieu: 's4c', couleur: '#ffd76a',
    indice: 'La flotte de l\'aube comptait un vaisseau de plus que ses registres. Il a visé les Racines.',
    recit: 'Son canon principal fait toute la longueur du navire. Il est chargé. Les calculs de tir sont au mur, refaits chaque jour pendant onze ans : la cible, c\'était la Source.',
    quai: 'La Dernière Aube est amarrée, son canon tourné vers le vide. Orvel dit qu\'il peut encore tirer. Il ne dit pas sur quoi.',
    bonus: { degatsArmes: 15 }, effet: 'Dégâts des armes du vaisseau : +15 %.',
    reserves: { ferraille: 200, minerai: 120, noyaux: 3 },
  },
];
// Où l'épave est posée : fraction du rayon de la galaxie, depuis le départ.
export const PLACEMENT_LEGENDE = { min: 0.2, max: 0.7 };

export const TEXTES_TRACTEUR = {
  type: 'Épave légendaire',
  repere: 'Épave légendaire',
  repereInconnue: 'Masse énorme',
  repereFaisceau: 'Faisceau du Phare',
  // En expédition.
  vueTitre: '{nom}',
  vue: 'Une épave légendaire. Trop lourde pour le vaisseau, pour l\'instant.',
  vuePrete: 'Une épave légendaire. Le rayon tracteur peut la ramener au Phare.',
  journalVue: 'Épave légendaire repérée : {nom}.',
  tropLourde: 'Trop lourde pour le grappin de bord. Il faudrait un rayon tracteur.',
  planInconnu: 'Son plan est encore dehors. {indice}',
  planAConstruire: 'Le plan est au Phare. Il reste à le construire.',
  aide: 'L\'épave suit le vaisseau jusqu\'au faisceau du Phare, à {d}. Pas de distorsion en remorque, et l\'essaim va la sentir passer. Si le vaisseau tombe, elle attendra ici.',
  auQuai: 'Au quai du Phare',
  remorquer: 'Remorquer',
  reprendre: 'Reprendre en remorque',
  enRemorque: 'En remorque',
  lacher: 'Lâcher',
  accrocheeTitre: 'Rayon tracteur',
  accrochee: '{nom} est en remorque. Le faisceau du Phare l\'attend à {d}.',
  lachee: '{nom} est lâchée. Elle dérive ici, vous pourrez la reprendre.',
  vagueTitre: 'L\'essaim arrive',
  vague: 'Il a senti la remorque.',
  suivi: '{nom} en remorque',
  suiviReste: 'Faisceau à {d}',
  bloqueDistorsion: 'Pas de distorsion avec une épave en remorque.',
  bloqueSaut: '{nom} est en remorque : elle ne passera pas. Lâchez-la d\'abord.',
  priseTitre: '{nom}',
  prise: 'Le faisceau du Phare l\'emporte. Elle sera à quai avant vous.',
  journalPrise: 'Le faisceau du Phare emporte {nom}.',
  retour: '{nom} est encore en remorque : elle restera dans cette galaxie, là où elle était. Rien n\'est perdu, il faudra revenir la chercher.',
  grappin: 'Le grappin de bord ramasse les débris tout seul.',
  // Au Phare.
  quaiTitre: 'Un nouveau quai',
  quaiFermer: 'Refermer',
  reserves: 'Versé aux réserves : {liste}.',
  journalQuai: '{nom} est à quai. Le Phare penche un peu de son côté.',
  quaiLibre: 'Quai libre',
  quaiVue: 'Repérée : {lieu}. Il reste à la remorquer.',
  quaiCompte: '{n} sur {total} à quai',
};
