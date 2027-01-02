// Combat en direct dans les épaves (essai) : chiffres et textes. Aucune logique ici :
// src/cerveaux.js (ce que font les créatures) et src/visiereDirect.js (arme, écran) les lisent.
// Distances en mètres (une case fait 4 m), temps en secondes. Points de vie et dégâts de base :
// data/ennemisAbordage.js, comme le combat à temps figé.

export const ARME = {
  munitions: 70, munitionsCalme: 112, caisse: [14, 28], // balles au départ (chargeur compris), et par caisse fouillée
  crosse: { force: 1.1, portee: 2.3, repos: 0.75 }, // sans munitions, on n'est jamais sans rien
  force: 0.45,                              // un tir vaut cette part des dégâts du héros : on tire souvent
  chargeur: 14, cadence: 0.2, recharge: 1.35,
  dispersion: 0.016, dispersionVisee: 0.002, dispersionMarche: 0.02,   // radians
  recul: 0.02, portee: 40, bruit: 11,
};
// Ce que change l'arme de l'atelier (data/heros.js, emplacement « arme ») une fois en main. Le reste vient d'ARME.
// perce : le projectile traverse et touche encore derrière, pour cette part. recule : il repousse, en mètres.
// eventail : des traits à plat, écartés d'autant ; membres, machine : dégâts de plus sur un membre, une Sentinelle.
// saut : l'arc passe aux créatures voisines.
export const ARMES = {
  pistolet: {},
  cloueur: { modele: 'arme_cloueur', force: 0.86, chargeur: 8, cadence: 0.42, recharge: 1.6, munitions: 40, munitionsCalme: 64, caisse: [8, 16],
    dispersion: 0.012, dispersionVisee: 0.001, recul: 0.034, perce: 0.7, recule: 0.35, secousse: 0.09, son: 'tir-cloueur' },
  decoupeuse: { modele: 'arme_decoupeuse', force: 0.3, eventail: { traits: 5, angle: 0.2 }, membres: 1.7, portee: 7.5, chargeur: 6, cadence: 0.62, recharge: 1.7, munitions: 36, munitionsCalme: 54, caisse: [6, 12],
    dispersion: 0.01, dispersionVisee: 0.004, dispersionMarche: 0.01, recul: 0.028, bruit: 9, secousse: 0.08, eclat: [0xff7a28, 0.55], son: 'tir-decoupeuse' },
  lancearc: { modele: 'arme_lancearc', force: 0.95, saut: { combien: 2, portee: 4.6, part: 0.6 }, machine: 1.5, portee: 22, chargeur: 5, cadence: 0.7, recharge: 1.8, munitions: 30, munitionsCalme: 45, caisse: [5, 10],
    dispersion: 0.008, dispersionVisee: 0.002, recul: 0.03, secousse: 0.1, eclat: [0xcfe0ea, 0.3], son: 'tir-arc' },
};
// Dégâts selon l'endroit touché (fois un tir).
export const ENDROITS = { tete: 2.5, corps: 1, dos: 1.4, patte: 0.7, jambes: 0.7, bras: 0.7, canon: 0.8 };

// Le souffle retenu : le monde ralentit, vous un peu moins.
export const SOUFFLE = { monde: 0.24, joueur: 0.55, reserve: 4, retour: 0.45, seuil: 0.5 };
// Mode calme : le temps ralentit seul quand un coup se prépare, la visée est aidée.
export const CALME = { monde: 0.28, joueur: 0.75, reste: 0.35, aimant: 0.16, force: 5, degats: 0.75 };

export const CORPS = {
  marche: 1, doux: 0.45, visee: 0.6, recharge: 0.8, esquive: { vitesse: 11, duree: 0.2, invulnerable: 0.32, repos: 1.1 },
  bas: 0.5,                                 // accroupi : les yeux descendent d'autant
};

// Sens des créatures endormies : l'éveil monte de 0 à 1.
export const SENS = {
  pas: 0.55, doux: 0.07, lampe: 0.32,       // par seconde : pas à 2 m, pas doux, lampe en pleine tête
  porteePas: 6, porteeLampe: 9, redescend: 0.08, surprise: 0.35, // salle jamais écoutée : elles dorment moins bien
  voisin: 0.7,                              // quand l'une s'éveille, les autres suivent après tant de secondes
  oubli: 9, rendort: 14,                    // sans vous voir ni vous entendre : cherche, puis se rendort
};

export const CREATURES = {
  rejeton: {
    rayon: 0.38, distanceMin: 1.75, vitesse: 4.3, tourne: 3.1, orbite: [3.6, 5.2], coup: 3,
    elan: [2.2, 4.6], prepare: 0.7, bond: 0.42, vitesseBond: 9.5, touche: 0.85, repos: 1.1,
    serre: [0.35, 0.9],                     // trop près pour bondir : il saute de côté, puis mord sur place
    pattes: 2, boite: 0.45,                 // pattes perdues avant de se traîner
  },
  carcasse: {
    rayon: 0.42, distanceMin: 1.35, vitesse: 1.35, enrage: 2.5, seuilRage: 0.45, coup: 2.8,
    elan: [0, 1.9], prepare: 0.9, frappe: 0.3, touche: 2.25, repos: 1.7, boite: 0.4,
  },
  sentinelle: {
    rayon: 0.42, distanceMin: 1.6, vitesse: 1.7, tourne: 2.5, glisse: 1.5, distance: [4.5, 7.5], coup: 2.2, // glisse : elle dérive en visant, puis se fige : c'est le moment d'esquiver
    elan: [0, 12], prepare: 1.35, fige: 0.3, frappe: 0.12, touche: 0.6, repos: 2,
  },
};
export const ENSEMBLE = {
  place: 1.25, attaquants: 2, ecart: 0.75,               // au plus deux coups en préparation, espacés
  titube: 0.4, dureeTitube: 0.55,           // part de la vie perdue d'un coup qui la fait vaciller
  porte: 4, cogne: 0.8,                     // coups qu'une porte fermée encaisse, cadence des coups
  gaine: { attente: 3.5, trajet: [2.2, 3.6], annonce: 0.95 }, // un Rejeton qu'on ne voit pas passe par le plafond
};
// Ce qui les rend vivantes : elles rôdent avant de vous voir, s'écartent sous le feu, crient quand
// l'une tombe, chargent, s'enfuient. Toujours de côté ou pour une raison qu'on voit : jamais d'aller-retour.
export const VIE = {
  rodent: 0.6, allure: 0.3, pause: [1.2, 4],            // part des Rejetons et Sentinelles qui s'affairent au lieu de dormir
  ouvrage: { chance: 0.85, duree: [5, 11], ecart: 1.15, trajet: 10, bruit: [0.7, 1.9] }, // elles vont à une caisse, une console : le Rejeton ronge, la Sentinelle inspecte
  ecart: { duree: 0.27, vitesse: 7, repos: [1.8, 3.6], chance: 0.55 }, // bond de côté quand on lui tire dessus
  feinte: 0.18, dureeFeinte: 0.42,
  cri: 0.85, rage: 5, enrage: 1.2, porteeCri: 9,        // quand l'une meurt, une autre crie et toutes pressent le pas
  charge: { vitesse: 2.9, duree: 1.3, repos: [4, 8], des: 3 }, // la Carcasse se jette en avant, bras tendus
  fuite: { seuil: 0.35, chance: 0.6, duree: 2.2 },      // un Rejeton blessé file dans les gaines et revient
};
export const OUTILS = {
  fusee: { duree: 4, rayon: 7, lancer: 4.4 }, leurre: { duree: 6, portee: 7 }, grille: { duree: 1.1, tirs: 3 },
};

// Ce qu'on change en rechargeant, arme par arme. En mètres, repère de l'arme : x à droite, y en haut, z vers soi.
// boite : où se trouve la pièce ; sort : par où elle quitte son logement ; prise : où la main la tient.
export const RECHARGE = {
  loin: [-0.20, -0.34, 0.16],               // d'où vient la main gauche
  pieces: {
    arme: { boite: [[-0.032, 0.032], [-0.20, -0.052], [-0.058, 0.042]], sort: [0, -0.13, 0.01], prise: [0, -0.035, -0.135] },
    arme_cloueur: { boite: [[-0.14, -0.055], [-0.125, 0.025], [-0.19, -0.04]], sort: [-0.07, -0.03, 0], prise: [-0.035, -0.03, -0.21] },
    arme_decoupeuse: { boite: [[-0.05, 0.05], [-0.15, -0.04], [-0.28, 0.015]], sort: [0, -0.09, 0], prise: [0, 0.0, -0.235] },
    arme_lancearc: { boite: [[-0.06, 0.06], [-0.13, -0.055], [-0.20, 0.0]], sort: [0, -0.09, 0], prise: [0, 0.0, -0.21] },
  },
};

// La main gauche, quand on se sert de la ceinture. Repère de la caméra, en mètres ; pas : [moment, x, y, z, et trois angles].
// lache : à quel moment l'objet quitte la main (1 : jamais). Rien n'attend le geste : l'effet part à la touche.
const BAS = [-0.34, -0.52, -0.30, 0, 0, 0.2];
export const MAIN = {
  paume: [0, 0.12, -0.125],
  stimpak: { duree: 1.0, lache: 1, pas: [[0, ...BAS], [0.28, -0.13, -0.11, -0.46, 0.1, 0, -0.35], [0.45, -0.12, -0.08, -0.46, 0.2, 0, -0.5], [0.56, -0.07, -0.22, -0.34, 0.7, 0, -0.75], [0.74, -0.07, -0.22, -0.34, 0.7, 0, -0.75], [1, ...BAS]] },
  batterie: { duree: 1.0, lache: 0.62, pas: [[0, ...BAS], [0.32, -0.15, -0.12, -0.46, 0.15, 0.2, -0.3], [0.58, 0.02, -0.20, -0.44, 0.3, 0.2, -0.9], [0.7, 0.02, -0.21, -0.44, 0.3, 0.2, -0.9], [1, ...BAS]] },
  fusee: { duree: 0.62, lache: 0.34, pas: [[0, -0.28, -0.24, -0.30, 0.5, 0, 0.2], [0.36, -0.15, -0.05, -0.62, -0.2, 0, -0.1], [0.55, -0.13, -0.13, -0.64, -0.3, 0, -0.2], [1, ...BAS]] },
  leurre: { duree: 0.62, lache: 0.34, pas: [[0, -0.28, -0.24, -0.30, 0.5, 0, 0.2], [0.36, -0.15, -0.08, -0.62, -0.2, 0, -0.1], [0.55, -0.13, -0.16, -0.64, -0.3, 0, -0.2], [1, ...BAS]] },
};

// Les fûts de carburant : une balle, et tout ce qui est autour prend. Vous aussi, si vous êtes trop près.
export const FUT = {
  rayon: 3.9, force: 3.4,                   // dégâts au centre, en tirs du héros ; un tiers au bord
  heros: 0.26, rayonHeros: 3.1,             // part de la vie au plus près : ça fait mal, ça ne tue pas quelqu'un en forme
  egare: 0.8,                               // un tir de Sentinelle qui vous manque passe aussi près : il saute
  bruit: 24, chaine: 0.22, vu: 9,           // ce qui l'entend, retard du fût voisin, d'où l'on vous prévient
};

export const TEXTES_DIRECT = {
  touches: [['Z Q S D', 'marcher'], ['Clic', 'tirer'], ['Clic droit', 'viser'], ['R', 'écouter, recharger'], ['E', 'fouiller, fermer une porte'], ['Espace', 'esquiver'], ['Maj', 'ralentir le temps'], ['C', 'marcher sans bruit'],
    ['V', 'coup de crosse'], ['L', 'lampe'], ['1 2', 'stimpak, batterie'], ['3 4', 'fusée, leurre'], ['X', 'rentrer au vaisseau'], ['Échap', 'rendre la souris']],
  lecons: {
    depart: 'Clic : tirer · E : fouiller · C : marcher sans bruit',
    eveil: 'Clic droit pour viser · Maj ralentit le temps · Espace esquive',
    rejeton: 'Il se ramasse avant de bondir : tire, ou esquive sur le côté',
    carcasse: 'Lente, mais elle frappe fort. Vise la tête, ou coupe-lui les jambes',
    sentinelle: 'Le trait rouge te vise : bouge ou mets-toi derrière un mur',
    fut: 'Fût de carburant : tire dessus quand ils passent à côté, et reste loin',
    cloueur: 'Les rivets traversent : aligne deux créatures, le coup porte sur les deux',
    decoupeuse: 'Elle coupe à plat, de près : vise les pattes, les bras, les canons',
    lancearc: 'L\'arc saute d\'une créature à l\'autre : tire dans le tas. Il grille les machines',
    blesse: 'Tu es gravement blessé · 1 : stimpak', blesseSec: 'Tu es gravement blessé · recule, ou rejoins le sas',
    vide: 'Chargeur vide · R pour recharger', plus: 'Plus de munitions · V : coup de crosse · les caisses en contiennent',
  },
  etats: { sec: 'à sec', recharge: 'Recharge', vide: 'Vide', souffle: 'Souffle' },
  porte: { fermer: 'Fermer la porte', ouvrir: 'Rouvrir la porte', cede: 'La porte cède' },
  piege: { purge: 'Purger la soute', grille: 'Électrifier le sol', dedans: '{n} dedans' },
  eveilles: ['Ça bouge.', 'Je ne suis plus seul.', 'Ils m\'ont entendu.'],
  gaine: 'Quelque chose court dans les gaines',
  calme: 'Plus rien ne bouge', semes: 'Ils ont perdu ta trace',
  sas: 'Rejoins le sas pour t\'enfuir', critique: 'Point faible', membre: { patte: 'Patte arrachée', jambes: 'Jambes brisées', bras: 'Bras arraché', canon: 'Canon détruit' },
};

// L'allure de chaque créature (src/visiereCreatures.js) : jamais deux pareilles dans une épave.
// peaux : teintes multipliées (null : celle d'origine) ; taille, tete, bras : de tant à tant ;
// excroissances : une liste tirée au sort, [où, pièce du décor, position, rotation, taille].
export const ALLURES = {
  rejeton: { peaux: [null, [2.1, 1.75, 1.4], [1.7, 0.85, 0.6]], taille: [0.86, 1.18], tete: [0.9, 1.25], bras: [0.85, 1.3],
    excroissances: [[], [['dos0', 'rj_faux', [0.05, 0.12, 0.1], [-2.2, 0.4, 0], 0.55], ['dos0', 'rj_faux', [-0.06, 0.1, 0.25], [-2.4, -0.5, 0], 0.45]], [['hd', 'rj_mandibule', [0.09, 0.08, 0.02], [-1.2, 0.5, 0.4], 0.8]]] },
  // tenues : pièce du modèle -> morceaux retirés (sans) ou doublés de l'autre côté (miroir), reconnus à leur nombre de triangles.
  carcasse: { tenues: [
    {}, // la rescapée : le casque éclaté, l'épaulière, la combinaison
    { cc_tete: { sans: [489, 181, 128, 116] }, cc_torse: { sans: [1322, 364, 266] } }, // l'écorchée : plus rien sur le dos
    { cc_tete: { miroir: [489, 181] }, cc_torse: { sans: [364, 266] } }, // l'enfermée : le casque s'est refermé sur elle
  ], peaux: [null, [1.55, 1.4, 1.2], [1.35, 0.85, 0.68]], taille: [0.93, 1.1], tete: [0.92, 1.12], bras: [0.94, 1.14],
    excroissances: [[], [['tor', 'rj_faux', [-0.22, 0.72, -0.12], [-0.9, -0.5, 0.3], 0.95], ['tor', 'rj_faux', [0.1, 0.6, -0.2], [-1.3, 0.5, 0], 0.7]], [['tor', 'rj_abdomen', [0.02, 0.42, -0.16], [0.5, 0, 0.15], 0.62]]] },
  sentinelle: { peaux: [null, [1.5, 1.45, 1.3], [1.6, 1.0, 0.6]], taille: [0.95, 1.12], tete: [1, 1], bras: [1, 1],
    excroissances: [[], [['b', 'rj_faux', [0.12, 0.2, -0.12], [-1.4, 0.4, 0.2], 0.6], ['b', 'rj_faux', [-0.14, 0.18, -0.1], [-1.5, -0.5, 0], 0.5]], [['b', 'rj_abdomen', [0, 0.1, -0.2], [0.3, 0, 0], 0.4]]] },
};
