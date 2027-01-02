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
export const ESCALES = { nombre: 3, ici: 260, ecoute: 1.3, duree: 5.5, loin: 620, autour: 4, noms: { indice: 'Un indice', remede: 'Le remède', nidmere: 'Nid-mère', gardien: 'Le gardien', source: 'La Source', vers: 'Vers {nom}', passage: 'Un passage', base: 'Rentrer à la base', remorquer: 'Remorquer {nom}' }, inconnu: 'Écho inconnu', echos: { marchand: 'Ça émet', epave: 'Masse de métal', planete: 'Masse énorme', signal: 'Signal faible', nid: 'Écho qui remue' } };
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

// Les grands nids : le même combat, en plus gros. corps : ce sur quoi ils ont poussé (un rocher, ou une coque de src/coques3d.js).
export const NIDS = {
  nidmere: { corps: 'rocher', rayon: 74, poches: 8, pv: 30, orbite: 205, prise: 260, bas: 36, distance: 520, vitesse: 18, vagues: [{ essaim: 3, garde: 0 }, { essaim: 3, garde: 1 }, { essaim: 5, garde: 0 }, { essaim: 4, garde: 1 }] },
  ruche: { corps: 'minier', rayon: 88, poches: 8, pv: 34, orbite: 200, prise: 260, bas: 30, distance: 520, vitesse: 20, vagues: [{ essaim: 5, garde: 0 }, { essaim: 6, garde: 0 }, { essaim: 5, garde: 1 }] },
  croiseur: { corps: 'cargo', rayon: 120, poches: 9, pv: 38, orbite: 215, prise: 280, bas: 30, distance: 560, vitesse: 18, vagues: [{ essaim: 3, garde: 1 }, { essaim: 4, garde: 1 }, { essaim: 4, garde: 2 }] },
  echo: { corps: 'signal', rayon: 70, poches: 9, pv: 40, orbite: 190, prise: 250, bas: 26, distance: 520, vitesse: 22, vagues: [{ essaim: 5, garde: 1 }, { essaim: 6, garde: 1 }, { essaim: 5, garde: 2 }] },
  source: { corps: 'rocher', rayon: 100, poches: 11, pv: 42, orbite: 245, prise: 310, bas: 44, distance: 620, vitesse: 19, vagues: [{ essaim: 5, garde: 1 }, { essaim: 6, garde: 1 }, { essaim: 6, garde: 2 }, { essaim: 6, garde: 3 }] },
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
  aideAuto: 'Z S choisir · E partir · R scanner · Espace se lever · F tout couper · M piloter à la main',
  seul: 'Accoster tout seul', seulSignal: 'S\'approcher tout seul', sasSignal: { titre: 'En route', etapes: ['Réglage du cap', 'Dans la poussière', 'Moteurs au ralenti', 'Au poste'] }, seulNid: 'Y aller tout seul', carte: 'Retour à la carte', ailleurs: 'Aller ailleurs', bord: 'Carnet de bord', poches: 'Poches {n}',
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
    manuel: 'Ok, je vous laisse le manche.', auto: 'Je reprends le manche. On va où ?', arrive: 'Voilà, on y est. Je bouge plus.',
    troudenoir: 'Bon. C\'est un trou noir, oui. Restez bien en face et ça passe.',
    faille: 'Elle est ouverte, la faille. On vise le milieu et on touche à rien.',
    porte: 'Une porte, et elle a encore du courant. J\'en avais jamais vu une en marche.',
    tire: 'Il nous attire, là. Je tiens plus grand-chose au manche.',
    plonge: 'C\'est parti !',
    nid: 'Le nid est juste devant. Il a pas bougé. Vous me dites quand on y va.',
    nidtour: 'Je tourne autour, vous tirez. Visez les poches qui gonflent.',
    poche: 'Et une ! Encore {n}.',
    nidmort: 'C\'est bon, il est crevé. Plus rien ne sortira de là.',
    nidrecul: 'On prend trop de coups, je dégage. On reviendra, il est déjà bien amoché.',
    signal: 'J\'ai un signal devant, mais c\'est brouillé. Lancez l\'écoute, pour voir.',
    trois: 'J\'ai trois échos. Il y en a deux qui doivent être des débris. Refaites une écoute de plus près.',
    bat: 'Celui-là, c\'est le bon.',
    mort: 'Non, rien. Juste de la tôle.',
    tole: 'Tiens, une caisse au milieu des débris. Ferraille, {n}.',
    surnous: 'Attendez. Le signal vient de chez nous. Il y a un truc collé sur la coque.',
    surnous2: 'Je coupe les moteurs. Il va falloir sortir l\'enlever.',
    dehors: 'Le câble est accroché, vous risquez rien. C\'est tout à l\'arrière, sur le dessus.',
    apres: 'C\'est réglé, on peut repartir.', escales: 'J\'ai trouvé deux ou trois coins à voir. Ils sont sur l\'écran de droite.', enroute: 'C\'est parti, tenez-vous.',
    debris: 'Je me suis mis au plus près. Le sas est au fond du couloir, à droite.',
    grappin: 'Le câble est accroché. Regardez une caisse et tirez, le grappin la ramène.',
    encorecaisse: 'Il en reste {n}.',
    derniere: 'C\'était la dernière. Rentrez.',
    videcaisse: 'Vide, celle-là. On est pas les premiers.',
    arrivee: 'L\'épave est devant nous. Pas de courant, personne à la radio.',
    bredouille: 'Vous revoilà. Rien ramené ? Tant pis, ça arrive.',
    tordu: 'Le sas d\'en face est tordu, je peux pas m\'accrocher. Je me gare à côté et vous traversez en scaphandre.',
    vide: 'Le câble est accroché. La porte est en face, entre les deux lampes rouges.',
    caisse: 'Je la tire à bord. Ferraille, {n}.',
    airbas: 'Vous avez plus beaucoup d\'air. Entrez quelque part, ou rentrez.',
    airvide: 'Plus d\'air ! Je vous ramène.',
    cable: 'Je vous ramène.',
    chasse: 'Ça arrive droit sur nous. Je laisse faire les tourelles.',
    tourelle: 'La tourelle est à vous.',
    vague: 'Il en arrive encore.',
    chauffe: 'Vos canons chauffent trop, lâchez deux secondes.',
    chassefin: 'C\'était le dernier. Tout le monde va bien ?',
    chasseprime: 'C\'était le dernier. J\'ai récupéré ce qui traînait : {n} ferraille.',
    lachent: 'On a pris cher. Mais ils s\'en vont, je sais pas pourquoi et je demande pas.',
    debut: 'On commence doucement. Lancez une écoute, qu\'on sache ce qu\'il y a autour.',
    premier: 'Une balise de la Régie. Elle marche encore, elle est presque en face.',
    prise: 'Je l\'ai. Elle est rangée dans la soute, derrière vous.',
    second: 'Là, à gauche, dans la poussière. Un truc énorme, et pas de signal.',
    vue: 'Ah, la voilà. Allumez le projecteur, on voit rien.',
    amarre: 'C\'est bon, on est accrochés. Le sas est au fond du couloir, à droite.',
    revenu: 'Vous revoilà. J\'ai tout mis dans la soute. On y va ?',
    decroche: 'Je décroche.',
    panne: 'Ça a tapé dans les machines. Il y a le feu derrière, allez voir !',
    pannefin: 'C\'est éteint. Ça tiendra jusqu\'à la maison, je pense.',
    ombre: 'Coupez tout, vite. Moteurs, lumières, tout. Il y a un gros truc dehors.',
    vus: 'Il se tourne vers nous. Coupez tout !',
    choc: 'Il nous a touchés en passant. La coque a tenu.',
    parti: 'C\'est bon, il est parti. Il nous a pas vus.',
    lent: 'On va trop vite, là.', verrou: 'Il y a le vide derrière cette porte.', assis: 'Il faut être assis aux commandes.',
    encore: 'Ça recharge encore.', rien: 'Rien de neuf.', rallume: 'Je rallume.', noir: 'Tout est coupé.',
  },
  // Quand on va à une station plutôt qu'à une épave, ces phrases remplacent les autres.
  station: {
    dire: {
      arrivee: 'C\'est la station. Il y a de la lumière et du monde, ça fait du bien.', vue: 'Ils nous ont vus, ils nous libèrent un quai.',
      amarre: 'On est à quai. Le sas est au fond du couloir, à droite.', revenu: 'Vous revoilà. On repart quand vous voulez.', bredouille: 'Vous revoilà. On repart quand vous voulez.',
    },
    taches: { epave: ['LA STATION', 'On y va'] },
    sas: 'Entrer dans la station',
  },
  // Un vaisseau habité : on l'accoste comme une station, mais c'en est pas une.
  nef: {
    dire: { arrivee: 'Un vaisseau, devant. Ils ont répondu à la radio, ils veulent bien qu\'on monte.', vue: 'C\'est bon, ils nous ouvrent.', amarre: 'On est accrochés. Le sas est au fond du couloir, à droite.' },
    taches: { epave: ['LE VAISSEAU', 'On y va'] },
    sas: 'Monter à bord',
  },
  grands: {
    nidmere: 'C\'est le gros. Je compte huit poches. Je tourne autour et vous tirez, comme d\'habitude.',
    ruche: 'Il y avait un vaisseau, là-dessous. On voit encore les hublots. Attention, il nous a repérés.',
    croiseur: 'C\'était un croiseur, ça. Ils ont poussé dedans. Ses canons bougent encore.',
    echo: 'Ça hurle sur toutes les fréquences. Je coupe la radio, sinon on s\'entend plus.',
    source: 'Voilà. C\'est de là que tout sort. Prenez votre temps, visez bien.',
  },
  // Ce qu'on dit en voyant ce qui appelait, selon l'événement (data/evenements.js).
  vues: {
    balise: 'C\'est une balise. Elle marche encore, on peut la lire.', carcasse: 'C\'est une navette, enfin ce qu\'il en reste. On regarde ?',
    detresse: 'C\'est une capsule de secours. La porte est ouverte.', chant: 'C\'est pas une épave, ça. Ça bouge.', capsule: 'Une capsule fermée. Il y a de la lumière dedans !',
    convoi: 'Je captais un seul signal, mais il y a trois vaisseaux. Ils sont collés ensemble.', phare: 'La lumière vient de s\'éteindre. Je crois qu\'ils nous ont vus.', nid: 'C\'est un nid. On reste à distance, d\'accord ?', ravitailleur: 'Un ravitailleur. Les réservoirs sont pleins et il y a personne dedans.', parasite: 'Là, regardez. Ça bouge.',
  },
  gestes: {
    rester: 'Rester ici',
    prendrearme: 'Prendre : {arme}', armeprete: '{arme} : prêt à partir',
    moteurs: 'Tenir pour pousser les moteurs', tasse: 'Boire un coup', trophees: 'Regarder l\'étagère', radio: 'Écouter la radio', radio2: 'Changer de fréquence', dormir: 'Dormir jusqu\'à l\'arrivée', hublot: 'Regarder dehors', machines: 'Regarder',
    aller: 'Aller', changer: 'Z S : changer', scanner: 'Scanner', couper: 'Tout couper', rallumer: 'Rallumer',
    passer: 'Passer', examiner: 'Examiner', grappin: 'Lancer le grappin', sortir: 'Sortir dans le vide', tole: 'Hisser la caisse', dehors: 'Sortir sur la coque',
    asseoir: 'S\'asseoir aux commandes', lever: 'Se lever', caisse: 'Hisser la caisse à bord', accoster: 'Accoster', sas: 'Entrer dans l\'épave', partir: 'Décrocher',
    eteindre: 'Tenir pour étouffer le feu', vanne: 'Tenir pour fermer la vanne', butin: 'Regarder', couchette: 'Regarder', porte: 'Ouvrir le sas', route: 'Reprendre la route', tourelle: 'Prendre la tourelle', vide: 'Sortir dans le vide', caissevide: 'Accrocher la caisse', rentrer: 'Rentrer à bord',
  },
  lignes: { butin: 'Ce que vous avez ramené. Il faudra trier.', vide: 'Il y a encore rien dans la soute.', couchette: 'Votre lit. Vous l\'avez pas refait.',
    machines: 'Tout va bien de ce côté. En route, vous pouvez le pousser un peu.', pousse: 'Ça va plus vite. Ça secoue un peu, mais ça tient.',
    tasse: ['Il est froid, et beaucoup trop fort.', 'Il reste un fond. Vous le finissez.', 'Café réchauffé. On fait avec.'],
    trophees: ['L\'étagère est vide pour l\'instant.', 'Un trait à la craie, pour le premier.', '{n} traits à la craie.', '{n} traits à la craie. Il va falloir écrire plus petit.'],
    reveil: 'Vous avez dormi un peu. Ça va mieux.',
    radio: ['« …non mais quai trois, on a de la place pour deux vaisseaux, pas plus. Et si vous avez de la tôle, on prend. »', '« Allô ? Est-ce que quelqu\'un m\'entend ? On est onze ici, et on a pas assez d\'air pour onze. »', '« Rappel de la Régie : ce que vous trouvez dans une épave, il faut le déclarer. Merci. »', 'Il y a quelqu\'un qui respire dans le micro. Vous changez de fréquence.', '« …je te jure que ça chantait. Un cargo, tout seul, et ça chantait. Nous on est partis. »', '« Un, deux. Un, deux. Ça marche, ton truc ? … Je crois que ça marche pas. »'],
    hublot: ['Des cailloux et des bouts de tôle.', 'Les tourelles tournent toutes seules, là-haut.', 'Il y a des hublots cassés, là-bas. Des gens vivaient là.'],
    hublotstation: ['Des projecteurs, des vaisseaux à quai, des gens qui bossent.', 'Quelqu\'un vous fait signe derrière une vitre. Vous répondez.'],
    hublotepave: ['Elle est plus grosse que prévu. Tout est éteint.', 'Il y a un grand trou sur le côté. On dirait que ça a été ouvert de l\'intérieur.'],
    route: ['On est sur la bonne route, vous pouvez vous lever si vous voulez.', 'Ça craque un peu. C\'est normal, il est vieux.', 'On y est bientôt.'] },
  ecrans: { carte: 'LA CARTE', rester: 'RESTER,', ou: 'OÙ ALLER', echo: 'ÉCHO', nid: 'LE NID', passage: 'LE PASSAGE', oreille: 'OREILLE', coque: 'COQUE', air: 'AIR', gaz: 'GAZ', vitesse: 'm/s', projecteur: 'PROJECTEUR', moteurs: 'MOTEURS', coupe: 'COUPÉ', marche: 'MARCHE', balise: 'BALISE', epave: 'ÉPAVE', inconnu: '???', caisse: 'CAISSE', bat: 'ÇA BAT', mort: 'TÔLE', poche: 'POCHE' },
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
    { loin: 1, haut: 42, dire: 'Un cargo de la Régie. Je les ai appelés, ils répondent pas. Comme d\'habitude.', nefs: [{ id: 'cargo', long: 95, pos: [0, 0, 0], moteurs: [-0.09, 0.09] }] },
    { loin: 0.85, haut: 34, dire: 'Un marchand, avec deux gars pour le protéger. Il doit transporter du lourd.', nefs: [{ id: 'marchand', long: 62, pos: [0, 0, 0], moteurs: [-0.07, 0.07] }, { id: 'intercepteur', long: 17, pos: [26, 9, 44], moteurs: [0] }, { id: 'intercepteur', long: 17, pos: [6, -7, -46], moteurs: [0] }] },
    { loin: 0.55, haut: 20, dire: 'Trois intercepteurs, pressés. C\'est pas pour nous, tout va bien.', nefs: [{ id: 'intercepteur', long: 21, pos: [22, 0, 0], moteurs: [0] }, { id: 'intercepteur', long: 21, pos: [-8, 5, 27], moteurs: [0] }, { id: 'intercepteur', long: 21, pos: [-10, -3, -27], moteurs: [0] }] },
    { loin: 0.9, haut: 38, dire: 'Un mineur qui rentre. Vu comme il se traîne, il est plein.', nefs: [{ id: 'minier', long: 70, pos: [0, 0, 0], moteurs: [0.1] }] },
  ],
};

// Notre astéroïde, vu en partant (src/cockpitChezNous.js). blocs : [x, y, z, demi-largeurs x y z, tour] ; repère de data/base.js.
export const CHEZ_NOUS = {
  pos: [-190, 6, -275], rayon: 70, penche: 0.46, tour: 0.5, teinte: 0xd8cfc4, lueur: 50, force: 1500, terrasse: 420, coeur: [1.5, 20, -30],
  blocs: [[0, -30, 6, 82, 36, 54, 0.4], [-38, -4, -40, 36, 40, 30, 1.3], [42, -2, -42, 38, 46, 30, 2.6], [6, -46, -14, 62, 44, 50, 4.1]],
  balises: [[-62, 10], [62, 8], [0, 44], [-34, 36], [36, 34]],
  salut: ['Voilà, on est dehors. Regardez un coup à gauche, c\'est chez nous.', 'On a laissé la lumière allumée à la base. C\'est bête, mais j\'aime bien la voir en partant.', 'La base est encore là, à gauche. Choisissez où on va, je m\'occupe du reste.'],
};
