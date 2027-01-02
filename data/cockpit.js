// Essai du poste de pilotage (src/essaiCockpit.js) : chiffres et textes. Distances en mètres,
// vitesses en mètres par seconde, angles en radians.

export const VOL = {
  croisiere: 42, pousse: 95, recul: -14, lateral: 16,
  elan: 0.55, frein: 0.9,          // nervosité : à l'accélération, au freinage
  tourne: 0.85, reponse: 2.4,      // vitesse de rotation la plus forte, promptitude du nez
  roulis: 0.32,                    // inclinaison dans les virages
  tete: [1.35, 0.7],               // regard libre, de chaque côté et en hauteur
  assiette: 1.15,                  // piqué ou cabré le plus fort
  souris: 0.0021,
  virage: 0.3, voyage: 40, derive: 26, // tout seul : rotation la plus vive (douce, pour l'estomac), vitesse moyenne, allure quand il s'éloigne
  garde: 26, choc: 13,             // distance où le vaisseau freine seul ; vitesse à partir de laquelle ça cogne
};

export const LIEUX = {
  graine: 4127,
  balise: { pos: [150, -28, -520], portee: 30, lent: 16 },
  epave: { modele: 'epave0', pos: [-980, 60, -1390], cap: 0.55, echelle: 3.4, portee: 110, lent: 22 },
  station: { modele: 'marchand', echelle: 7 },                                 // à la place de l'épave, quand on va à une station
  rochers: { n: 130, proche: 90, loin: 1500, taille: [4, 46] },
  debris: { toles: 90, gros: 5, couloir: 24, loin: 520 },
  soleil: [0.62, 0.3, -0.72],
};

export const ECOUTE = { delai: 6, trait: 14, vitesse: 700, portee: 3200 };  // secondes entre deux écoutes, durée des repères
// Où aller ensuite : combien de lieux à l'écran, à quelle distance (km) on est déjà sur place, le départ (secondes).
export const ESCALES = { nombre: 3, ici: 260, ecoute: 1.3, duree: 5.5, loin: 620, inconnu: 'Écho inconnu', echos: { epave: 'Masse de métal', planete: 'Masse énorme', signal: 'Signal faible', nid: 'Écho qui remue' } };
export const PASSAGE = { duree: 34, tolerance: 5 };                         // le grand passage, secondes de grâce
export const PANNE = { delai: 9, geste: 1.6, air: 90 };                     // l'incident : après le départ ; tenir la touche ; secondes d'air

// Dans la vraie partie : chances qu'il arrive quelque chose après la fouille (le passage est plus probable quand l'épave est contaminée).
export const PARTIE = { avarie: 0.14, chasse: 0.3, passage: 0.12, passageContamine: 0.2, distance: 250 };

// La sortie dans le vide : le collier d'une épave est parfois tordu, on se gare à côté et on y va au bout d'un câble.
export const VIDE = { chance: 0.35, ecart: 26, pousse: 5.5, vmax: 4.2, vite: 6.5, frein: 0.85, air: 160, cable: 95, caisses: 3, ferraille: [4, 9], portee: 3.2 };

// La chasse : l'essaim suit le vaisseau, on tient la tourelle. Vitesses en m/s ; aide : redressement du tir, en radians.
export const CHASSE = {
  prime: 1, haut: 9.4, vagues: [{ essaim: 3, garde: 0 }, { essaim: 4, garde: 0 }, { essaim: 4, garde: 1 }], repos: 2.2,
  pv: 5, pvGarde: 22, passe: 44, fuite: 58, crachat: 74, calme: 0.62, degats: 0.03, degatsCalme: 0.016,
  cadence: 9, chaleur: 0.04, froid: 0.42, aide: 0.018, portee: 210,
  // Les tourelles automatiques : elles défendent le vaisseau toutes seules, on les voit par les vitres.
  // coque : vues du dehors, posées sur le dos (part de la largeur et de la longueur, taille).
  // places : repère du vaisseau, et la taille ; tourne : radians par seconde ; salve, repos : tirs d'affilée, secondes entre deux.
  auto: { places: [[-3.3, 1.0, -2.5, 0.34], [3.3, 1.0, -2.5, 0.34], [-5.4, 0.95, -1.7, 0.4], [5.4, 0.95, -1.7, 0.4], [-5.4, 1.7, -4.6, 0.32], [5.4, 1.7, -4.6, 0.32]], coque: [[0, 0.2, 1.7], [-0.42, 0.72, 1.7], [0.42, 0.72, 1.7], [0, 0.46, 1.5], [-0.2, 0.33, 1.3], [0.2, 0.33, 1.3]], nombre: 3, tourne: 2.6, cadence: 7, salve: [5, 10], repos: [0.35, 0.9], precision: 0.4, portee: 190 },
  // Aux tourelles automatiques, le vaisseau tourne doucement le nez vers ceux qui attaquent : on voit le combat. Radians par seconde ; seuil : écart toléré ; choc : secousse quand la coque encaisse.
  face: { tourne: 0.2, assiette: 0.09, seuil: 0.22, haut: 0.3, degats: 0.75, choc: 0.32 },
};

// Regarder son vaisseau du dehors : centre (repère du vaisseau), recul et ses bornes, angles de départ, hauteur la plus basse et la plus haute.
// suit : promptitude à suivre le vaisseau qui tourne (douce : le décor ne balaie pas l'écran).
export const CAMERA_COQUE = { centre: [0, 1, 8.5], recul: 40, bornes: [24, 90], cap: 0.75, haut: 0.3, limites: [-0.7, 1.2], suit: 1.3, angle: 46 };

export const TOURELLE_VUE = { repos: 62, tir: 50 }; // angle de vue à la tourelle, en degrés ; en tirant, il se resserre

// Remonter un signal : trois échos, un seul appelle. Distances des échos, angle entre eux, tôle récupérée sur les faux.
export const SIGNAL = { distance: [420, 760], ecart: 0.95, certitude: 330, portee: 34, lent: 20, vue: 170, ferraille: [2, 4], chasse: 0.3 };

// Attaquer un nid : on tourne autour, à la tourelle, et on crève ses poches une par une. Il lâche ce qu'il a ;
// chaque poche crevée en réveille d'autres. rayon : sa taille ; orbite, vitesse : le tour qu'on en fait ; bas : on passe dessous.
export const NID = {
  distance: 430, rayon: 46, poches: 5, pv: 24, large: 7, orbite: 150, vitesse: 11, bas: 26, prise: 190, repos: 3.5, debut: 3,
  vagues: [{ essaim: 2, garde: 0 }, { essaim: 3, garde: 0 }, { essaim: 3, garde: 1 }], renfort: 1,
};

// Changer de galaxie aux commandes. r : taille ; happe : distance (depuis son bord) où il nous prend tout seul ;
// portee : où l'on peut décider d'y aller ; plonge : secondes du dernier bout ; tire : ce qu'il nous attire, en m/s.
export const PASSAGES = {
  troudenoir: { distance: 900, r: 30, influence: 11, pas: 60, happe: 105, portee: 330, plonge: 8, tire: 20, son: 'saut-trounoir' },
  faille: { distance: 620, r: 74, haut: 2.1, happe: 45, portee: 260, plonge: 6, tire: 7, son: 'saut-faille' },
  porte: { distance: 620, r: 62, cadre: 1.27, happe: 40, portee: 260, plonge: 6.5, tire: 0, son: 'saut-porte' },
};

// Fouiller un champ de débris à la main : on est garé à côté, le grappin ramène ce qu'on regarde.
export const DEBRIS = { echelle: 1.7, ecart: 24, cable: 95, caisses: 4, grappin: 16, angle: 0.3, vitesse: 13, air: 200, chasse: 0.25 };

// Le vaisseau vu du dedans, case par case : le poste est devant (au nord), le sas à droite.
export const PLAN = {
  zones: {
    Q: { t: 'Q', nom: 'Carré', cases: [[-1, 1], [0, 1]] },
    C: { t: 'c', nom: 'Coursive', cases: [[0, 2]] },
    S: { t: 'S', nom: 'Sas', cases: [[1, 2]] },
    A: { t: 'A', nom: 'Soute', cases: [[-1, 2], [-1, 3]] },
    M: { t: 'M', nom: 'Machines', cases: [[0, 3], [1, 3]] },
  },
  poste: [0, 0], dehors: [2, 2], noms: { poste: 'Poste', dehors: 'Dehors' }, // ce que disent les plaques des portes
  // d'une case à l'autre ; la dernière donne sur le vide
  portes: [[[0, 1], [0, 0]], [[0, 1], [0, 2]], [[-1, 2], [0, 2]], [[0, 2], [1, 2]], [[0, 2], [0, 3]], [[1, 2], [2, 2]]],
};

// Le carré, là où l'on vit (src/cockpitCarre.js). seuils : combien d'assaillants abattus pour chaque trophée.
// photos : image, place sur le mur du fond (x, y), largeur, hauteur en mètres, travers en radians.
export const CARRE = {
  seuils: { queue: 1, aile: 10 },
  photos: [['vues/quai', -2.72, 1.88, 0.3, 0.19, 0.04], ['visages/ilse', -2.55, 1.55, 0.15, 0.19, -0.06], ['visages/orvel', -2.76, 1.53, 0.15, 0.19, 0.05], ['visages/lise', -2.97, 1.56, 0.15, 0.19, -0.03]],
};

// L'écran de cale, dans la soute.
export const SOUTE = { titre: 'CALE', vide: 'Rien à bord', noms: { ferraille: 'Ferraille', minerai: 'Minerai', echantillons: 'Échantillons', donnees: 'Données' } };

export const TEXTES = {
  caisses: 'Caisses à bord',
  titre: 'Essai : le poste de pilotage',
  intro: 'Vous êtes à bord, seul, dans la ceinture. Vous scannez, vous choisissez où aller à l\'écran, et le vaisseau s\'y rend pendant que vous vous levez, vous marchez jusqu\'au sas, vous entrez dans l\'épave. Aucune coupure.',
  touches: [['Souris', 'regarder autour'], ['R', 'scanner'], ['Z et S', 'choisir où aller'], ['E', 'y aller, agir'], ['Espace', 'se lever'], ['L', 'le projecteur'], ['V', 'voir le vaisseau du dehors'], ['F', 'tout couper'], ['M', 'piloter à la main']],
  direct: ['En direct', 'Dans l\'épave, vous visez et vous tirez.'],
  calme: ['En direct, calme', 'Dans l\'épave, le temps ralentit tout seul avant chaque coup.'],
  aide: 'Souris regarder · Z S gaz · Q D côté · Maj pousser · R scanner · L projecteur · M le laisser faire',
  aideAuto: 'R scanner · Z S choisir où aller · E partir · Espace se lever · V voir le vaisseau · F tout couper · M piloter à la main',
  seul: 'Accoster tout seul', seulSignal: 'S\'approcher tout seul', sasSignal: { titre: 'En route', etapes: ['Réglage du cap', 'Dans la poussière', 'Moteurs au ralenti', 'Au poste'] }, seulNid: 'Y aller tout seul', carte: 'Retour à la carte', poches: 'Poches {n}',
  sas: { titre: 'En approche', etapes: ['Réglage du cap', 'Freinage', 'Moteurs froids', 'Au poste'] },
  aideVide: 'Z S Q D avancer · Espace monter · C descendre · Maj plus vite · E agir · lâcher les touches freine',
  aideDebris: 'Z S Q D avancer · Espace monter · C descendre · Maj plus vite · R écouter · E grappin · lâcher les touches freine',
  aideAuto2: 'Les tourelles tirent toutes seules · E en prendre une · Espace se lever',
  aideTour: 'Souris viser · clic tirer (maintenir) · le tir se corrige tout seul',
  canons: 'Canons', coqueC: 'Coque {c} %', defense: 'Vague {v} sur {t} · encore {n} · coque {c} %',
  air: 'Air {t}',
  camera: 'Voir le vaisseau', cameraRetour: 'Revenir au poste', cameraTitre: 'Caméra de coque',
  aideCamera: 'Souris tourner autour · molette s\'approcher · V revenir au poste',
  clic: 'Cliquez pour reprendre le regard',
  taches: {
    voyage: ['EN ROUTE', 'Il s\'y rend tout seul'], ecouter: ['SCANNER', 'Touche R'], balise: ['LA BALISE', 'Hissez sa caisse'], retour: ['SCANNER ENCORE', 'Touche R'],
    epave: ['L\'ÉPAVE', 'On y va'], accoster: ['ACCOSTER', 'Touche E'], sas: ['LE SAS', 'À droite de la coursive'],
    partir: ['PARTIR', 'Au poste, touche E'], panne: ['AVARIE', 'Salle des machines'], fuir: ['S\'ÉLOIGNER', 'Il s\'en charge'],
    passage: ['LE PASSAGE', 'Droit dedans'],
    nid: ['LE NID', 'Approchez'],
    signal: ['LE SIGNAL', 'Touche R : scanner'], suivre: ['TROIS ÉCHOS', 'Un seul appelle'], dehors: ['SUR LA COQUE', 'Le sas, à droite'], sasdebris: ['LES DÉBRIS', 'Le sas, à droite'], debris: ['LES DÉBRIS', ''], coque: ['SUR LA COQUE', ''],
    chasse: ['ILS ARRIVENT', 'Les tourelles tirent'], tourelle: ['LA TOURELLE', ''], silence: ['SILENCE', 'Touche F'], vide: ['LE VIDE', ''], fin: ['RENTRER', ''], route: ['OÙ ALLER', 'Z S choisir · E partir'],
  },
  dire: {
    manuel: 'Commandes en main.', auto: 'Je reprends les commandes. Choisissez où aller.', arrive: 'On y est. Je tiens la position.',
    troudenoir: 'Le voilà. La lumière tourne autour et ne ressort pas. Nous, si.',
    faille: 'La faille est ouverte. De l\'autre côté, ce n\'est pas le même ciel.',
    porte: 'La porte est encore debout. Personne ne sait qui l\'a posée là.',
    tire: 'Il nous tire. Le manche ne répond presque plus.',
    plonge: 'On passe.',
    nid: 'Le nid est droit devant. Il dort encore. Dites-moi quand on y va.',
    nidtour: 'Je tourne autour. Crevez les poches, celles qui battent.',
    poche: 'Une de moins. Encore {n}.',
    nidmort: 'Il se vide. Tout ce qui en sortait tombe avec lui.',
    nidrecul: 'La coque est ouverte de partout. Je nous sors de là. Le nid saigne, on peut y retourner.',
    signal: 'Ça émet, quelque part devant. Tendez l\'oreille.',
    trois: 'Trois échos. Deux ne sont que de la tôle. Écoutez encore, de plus près.',
    bat: 'Celui-là bat. C\'est lui.',
    mort: 'Rien. De la tôle qui grince.',
    tole: 'Une caisse, prise dans les débris. Ferraille, {n}.',
    surnous: 'Dix mètres à peine. Ça vient de notre coque.',
    surnous2: 'Je coupe les moteurs. Il faut aller voir, dehors.',
    dehors: 'Le câble est accroché. C\'est à l\'arrière, sur le dos du vaisseau.',
    apres: 'On ne reste pas ici.', escales: 'J\'ai de quoi faire autour. Choisissez, je nous y mène.', enroute: 'Accrochez-vous.',
    debris: 'Garé au plus près. Le sas est à droite, au fond de la coursive.',
    grappin: 'Le câble est accroché. Regardez une caisse, le grappin fait le reste.',
    encorecaisse: 'Encore {n}. Écoutez, elles répondent.',
    derniere: 'C\'était la dernière. On rentre.',
    videcaisse: 'Vide. Quelqu\'un est passé avant nous.',
    arrivee: 'L\'épave est droit devant. Aucun signal, aucune lumière.',
    bredouille: 'De retour à bord, les mains vides.',
    tordu: 'Son collier est tordu, on ne s\'arrimera pas. Je reste à côté. Il faudra traverser.',
    vide: 'Le câble est accroché. Sa porte est en face, entre les deux feux rouges.',
    caisse: 'Accrochée au câble. Ferraille, {n}.',
    airbas: 'L\'air baisse. Il faut choisir une porte.',
    airvide: 'Plus d\'air. Le câble vous ramène.',
    cable: 'Le câble vous ramène.',
    chasse: 'Des échos droit devant, et ils sont vivants. Les tourelles s\'en chargent.',
    tourelle: 'Tourelle en main. Laissez-les venir.',
    vague: 'D\'autres arrivent.',
    chauffe: 'Les canons sont brûlants. Laissez-les respirer.',
    chassefin: 'Plus rien autour. C\'est fini.',
    chasseprime: 'Plus rien autour. Leur tôle flotte autour de nous : {n} ferraille, embarquée.',
    lachent: 'La coque est ouverte de partout. Ils se détournent, ils en ont eu assez.',
    debut: 'Moteurs froids, coque froide. On commence par tendre l\'oreille.',
    premier: 'Une balise de la Régie. Elle bat encore, presque droit devant.',
    prise: 'Caisse à bord. Elle est dans la soute, derrière vous.',
    second: 'Là. Quelque chose de grand, et qui ne bat pas. À gauche, dans la poussière.',
    vue: 'La voilà. Pas une lumière. Éclairez-la.',
    amarre: 'Verrous engagés. Elle tient. Le sas est à droite, au fond de la coursive.',
    revenu: 'De retour à bord. Le sac est vidé dans la soute. On ne traîne pas.',
    decroche: 'Verrous lâchés.',
    panne: 'Choc dans les machines. Ça brûle, là-bas derrière.',
    pannefin: 'C\'est éteint. Ça tiendra jusqu\'à la maison.',
    ombre: 'Coupez tout. Moteurs, projecteur, tout. Il y a quelque chose dehors.',
    vus: 'Il se tourne vers vous. Coupez tout !',
    choc: 'Il vous a frôlé. La coque a tenu.',
    parti: 'Il est passé. Il n\'a rien entendu.',
    lent: 'Trop vite. Ralentissez.', verrou: 'De l\'autre côté, c\'est le vide.', assis: 'Il faut être assis aux commandes.',
    encore: 'L\'écoute se recharge.', rien: 'Rien de nouveau.', rallume: 'Tout se rallume.', noir: 'Tout est coupé.',
  },
  // Quand on va à une station plutôt qu'à une épave, ces phrases remplacent les autres.
  station: {
    dire: {
      arrivee: 'La station est droit devant. Lumières allumées, radio ouverte. Ça change.', vue: 'Ils nous ont vus. Un quai vient de passer au vert.',
      amarre: 'Arrimés. On nous attend. Le sas est à droite, au fond de la coursive.', revenu: 'De retour à bord. On repart quand vous voulez.', bredouille: 'De retour à bord. On repart quand vous voulez.',
    },
    taches: { epave: ['LA STATION', 'On y va'] },
    sas: 'Entrer dans la station',
  },
  // Ce qu'on dit en voyant ce qui appelait, selon l'événement (data/evenements.js).
  vues: {
    detresse: 'Une capsule. Son sas est ouvert.', chant: 'Ce n\'est pas une épave. Ça respire.', capsule: 'Une capsule fermée. Il y a de la lumière au hublot.',
    convoi: 'Un seul écho. Trois coques. Elles ont poussé ensemble.', phare: 'La lumière s\'est éteinte. Elle nous a vus.', nid: 'Il respire. Ne traînons pas trop près.', ravitailleur: 'Un ravitailleur. Réservoirs pleins, personne aux commandes.', parasite: 'Là. Ça bat.',
  },
  gestes: {
    prendrearme: 'Prendre : {arme}', armeprete: '{arme} : prêt à partir',
    moteurs: 'Tenir pour pousser les moteurs', tasse: 'Boire un coup', trophees: 'Regarder l\'étagère', radio: 'Écouter la radio', radio2: 'Changer de fréquence', dormir: 'Dormir jusqu\'à l\'arrivée', hublot: 'Regarder dehors', machines: 'Regarder',
    aller: 'Aller', changer: 'Z S : changer', scanner: 'Scanner', couper: 'Tout couper', rallumer: 'Rallumer',
    passer: 'Passer', examiner: 'Examiner', grappin: 'Lancer le grappin', sortir: 'Sortir dans le vide', tole: 'Hisser la caisse', dehors: 'Sortir sur la coque',
    asseoir: 'S\'asseoir aux commandes', lever: 'Se lever', caisse: 'Hisser la caisse à bord', accoster: 'Accoster', sas: 'Entrer dans l\'épave', partir: 'Décrocher',
    eteindre: 'Tenir pour étouffer le feu', vanne: 'Tenir pour fermer la vanne', butin: 'Regarder', couchette: 'Regarder', porte: 'Ouvrir le sas', route: 'Reprendre la route', tourelle: 'Prendre la tourelle', vide: 'Sortir dans le vide', caissevide: 'Accrocher la caisse', rentrer: 'Rentrer à bord',
  },
  lignes: { butin: 'Ce que vous avez ramené. Rien n\'est encore trié.', vide: 'La soute est vide.', couchette: 'Un lit défait. Vous dormez mal depuis Arkhal.',
    machines: 'Il tourne rond. En route, on peut le pousser d\'ici.', pousse: 'Il monte dans les tours. On y sera plus vite.',
    tasse: ['Froid. Et trop fort.', 'Le fond est amer. Vous en gardez pour le retour.', 'La tasse tremble avec les moteurs.'],
    trophees: ['L\'étagère est vide. Il y a de la place.', 'Un seul bâton à la craie. Il faut bien commencer.', '{n} bâtons à la craie. Vous n\'êtes pas sûr d\'avoir compté juste.', '{n} bâtons. Il va falloir un autre mur.'],
    reveil: 'Vous avez dormi. Pour une fois, sans rêver.',
    radio: ['« …quai trois, on a de la place pour deux. Apportez de la tôle, on n\'en a plus. »', '« …si quelqu\'un m\'entend. On est onze. On a de l\'air pour neuf. »', '« La Régie rappelle que toute épave est sa propriété. La Régie vous remercie. »', 'Rien. Puis une respiration, très lente. Vous changez de fréquence.', '« …il chantait, je vous dis. Le cargo chantait. On n\'est pas restés. »', '« Un, deux. Un, deux. Ici personne. Terminé. »'],
    hublot: ['De la tôle, des pierres, et rien qui appelle.', 'Les tourelles balaient le noir. Vous dormez mieux depuis qu\'elles sont là.', 'Quelqu\'un vivait là-dessous, avant.'],
    hublotstation: ['Des grues, des projecteurs, des gens. On en oublierait le reste.', 'Quelqu\'un fait signe derrière une vitre. Vous répondez.'],
    hublotepave: ['Elle grossit. Pas une lampe allumée à bord.', 'Son flanc est ouvert. Quelque chose est sorti par là, ou entré.'],
    route: ['Le cap est bon. Vous pouvez lâcher la vitre des yeux.', 'La coque travaille. C\'est normal, elle est vieille.', 'Encore un peu. Profitez-en pour souffler.'] },
  ecrans: { carte: 'LA CARTE', ou: 'OÙ ALLER', echo: 'ÉCHO', nid: 'LE NID', passage: 'LE PASSAGE', oreille: 'OREILLE', coque: 'COQUE', air: 'AIR', gaz: 'GAZ', vitesse: 'm/s', projecteur: 'PROJECTEUR', moteurs: 'MOTEURS', coupe: 'COUPÉ', marche: 'MARCHE', balise: 'BALISE', epave: 'ÉPAVE', inconnu: '???', caisse: 'CAISSE', bat: 'ÇA BAT', mort: 'TÔLE', poche: 'POCHE' },
  fin: ['Fin de l\'essai', 'Vous êtes sorti de la ceinture en un seul morceau. Dites ce qui vous a plu, ce qui vous a gêné, et ce qui manque.'],
  tombe: ['Vous êtes tombé dans l\'épave', 'Le vaisseau est toujours arrimé dehors. Recommencez depuis le début.'],
  erreur: ['La vue 3D n\'a pas pu démarrer', 'Rechargez la page. Si ça recommence, envoyez une capture de cet écran.'],
};

// Ceux qui croisent notre route pendant un trajet (src/cockpitCroiseurs.js) : un convoi par lieu, tiré au sort.
// debut, bout : [devant nous, de côté], en mètres ; allure : la nôtre, pour son cap ; duree : combien de temps on le voit ;
// loin : plus ou moins au large ; haut : au-dessus de nous ; long : mètres ; moteurs : où, en travers de la coque.
export const CROISEMENTS = {
  debut: [150, -300], bout: [235, 400], allure: 40, duree: 30,
  convois: [
    { loin: 1, haut: 42, dire: 'Un cargo de la Régie, sur la route haute. Il ne répond pas. Ils ne répondent jamais.', nefs: [{ id: 'cargo', long: 95, pos: [0, 0, 0], moteurs: [-0.09, 0.09] }] },
    { loin: 0.85, haut: 34, dire: 'Un marchand et son escorte. Ils passent au large, tous feux allumés.', nefs: [{ id: 'marchand', long: 62, pos: [0, 0, 0], moteurs: [-0.07, 0.07] }, { id: 'intercepteur', long: 17, pos: [26, 9, 44], moteurs: [0] }, { id: 'intercepteur', long: 17, pos: [6, -7, -46], moteurs: [0] }] },
    { loin: 0.55, haut: 20, dire: 'Trois intercepteurs, serrés. Ils cherchent quelque chose. Pas nous.', nefs: [{ id: 'intercepteur', long: 21, pos: [22, 0, 0], moteurs: [0] }, { id: 'intercepteur', long: 21, pos: [-8, 5, 27], moteurs: [0] }, { id: 'intercepteur', long: 21, pos: [-10, -3, -27], moteurs: [0] }] },
    { loin: 0.9, haut: 38, dire: 'Un mineur qui rentre, la soute pleine. Il a eu plus de chance que nous.', nefs: [{ id: 'minier', long: 70, pos: [0, 0, 0], moteurs: [0.1] }] },
  ],
};
