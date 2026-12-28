// Combat en direct dans les épaves (essai) : chiffres et textes. Aucune logique ici :
// src/cerveaux.js (ce que font les créatures) et src/visiereDirect.js (arme, écran) les lisent.
// Distances en mètres (une case fait 4 m), temps en secondes. Points de vie et dégâts de base :
// data/ennemisAbordage.js, comme le combat à temps figé.

export const ARME = {
  force: 0.45,                              // un tir vaut cette part des dégâts du héros : on tire souvent
  chargeur: 14, cadence: 0.2, recharge: 1.35,
  dispersion: 0.016, dispersionVisee: 0.002, dispersionMarche: 0.02,   // radians
  recul: 0.02, portee: 40, bruit: 11,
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
    pattes: 2, boite: 0.45,                 // pattes perdues avant de se traîner
  },
  carcasse: {
    rayon: 0.42, distanceMin: 1.35, vitesse: 1.35, enrage: 2.5, seuilRage: 0.45, coup: 2.8,
    elan: [0, 1.9], prepare: 0.85, frappe: 0.3, touche: 2.35, repos: 1.0, boite: 0.4,
  },
  sentinelle: {
    rayon: 0.42, distanceMin: 1.6, vitesse: 1.7, distance: [4.5, 7.5], coup: 2.2,
    elan: [0, 12], prepare: 1.35, fige: 0.3, frappe: 0.12, touche: 0.6, repos: 1.5,
  },
};
export const ENSEMBLE = {
  attaquants: 2, ecart: 0.55,               // au plus deux coups en préparation, espacés
  titube: 0.4, dureeTitube: 0.55,           // part de la vie perdue d'un coup qui la fait vaciller
  porte: 4, cogne: 0.8,                     // coups qu'une porte fermée encaisse, cadence des coups
  gaine: { attente: 3.5, trajet: [2.2, 3.6], annonce: 0.95 }, // un Rejeton qu'on ne voit pas passe par le plafond
};
export const OUTILS = {
  fusee: { duree: 4, rayon: 7 }, leurre: { duree: 6, portee: 7 }, grille: { duree: 1.1, tirs: 3 },
};

export const TEXTES_DIRECT = {
  aide: 'ZQSD marcher · clic tirer · clic droit viser · Maj retenir son souffle · Espace esquiver · C pas doux · R recharger ou écouter · E fouiller, fermer une porte · X retour au vaisseau',
  lecons: {
    depart: 'Clic : tirer · E : fouiller · C : marcher sans bruit',
    eveil: 'Clic droit pour viser · Maj ralentit le temps · Espace esquive',
    rejeton: 'Il se ramasse avant de bondir : tire, ou esquive sur le côté',
    carcasse: 'Lente, mais elle frappe fort. Vise la tête, ou coupe-lui les jambes',
    sentinelle: 'Le trait rouge te vise : bouge ou mets-toi derrière un mur',
    vide: 'Chargeur vide · R pour recharger',
  },
  etats: { recharge: 'Recharge', vide: 'Vide', souffle: 'Souffle' },
  porte: { fermer: 'Fermer la porte', ouvrir: 'Rouvrir la porte', cede: 'La porte cède' },
  piege: { purge: 'Purger la soute', grille: 'Électrifier le sol', dedans: '{n} dedans' },
  eveilles: ['Ça bouge.', 'Je ne suis plus seul.', 'Ils m\'ont entendu.'],
  gaine: 'Quelque chose court dans les gaines',
  calme: 'Plus rien ne bouge', semes: 'Ils ont perdu ta trace',
  sas: 'Rejoins le sas pour t\'enfuir', critique: 'Point faible', membre: { patte: 'Patte arrachée', jambes: 'Jambes brisées', bras: 'Bras arraché', canon: 'Canon détruit' },
};
