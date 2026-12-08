// Abordage d'une épave (E5) : chiffres de la génération, du héros à pied, de la lampe et du
// butin. Aucune logique ici : src/abordageGen.js et src/abordage.js lisent ces valeurs.
// Unités : mètres (une case = CASE m de large, un pont = PONT m de haut), secondes.

export const CASE = 4;
export const PONT = 3.4;

// Taille d'une épave : tirée de sa graine (poids), plus souvent grande en profondeur.
// ponts : nombre de ponts ; cases : [min, max] de cases par pont (le pont le plus long au
// milieu, la coque s'affine aux extrémités) ; puits : nombre de liaisons entre deux ponts.
export const TAILLES_EPAVE = [
  { id: 'petite', nom: 'petite', ponts: 2, cases: [7, 9], puits: [1, 2], poids: 40 },
  { id: 'moyenne', nom: 'moyenne', ponts: 3, cases: [9, 11], puits: [1, 2], poids: 40 },
  { id: 'grande', nom: 'grande', ponts: 4, cases: [11, 13], puits: [2, 2], poids: 20 },
];
export const TAILLE_PROFONDEUR = 0.03; // par profondeur, poids des petites épaves vers les grandes

// Sortes de salles (largeur en cases). Le sas est toujours à gauche d'un pont du milieu.
export const SALLES = {
  sas: { nom: 'Sas', largeur: 1 },
  couloir: { nom: 'Couloir', largeur: 1 },
  echelle: { nom: 'Échelle', largeur: 1 },
  ascenseur: { nom: 'Ascenseur', largeur: 1 },
  // Salles qu'on fouille : caisses [min, max], chance d'une console.
  quartiers: { nom: 'Quartiers', largeur: [2, 3], caisses: [1, 2], console: 0.2, poids: 20 },
  soute: { nom: 'Soute', largeur: [2, 3], caisses: [2, 3], console: 0.1, poids: 18 },
  machines: { nom: 'Salle des machines', largeur: [2, 3], caisses: [0, 2], console: 0.45, poids: 16 },
  infirmerie: { nom: 'Infirmerie', largeur: [2, 2], caisses: [1, 2], console: 0.3, poids: 10 },
  passerelle: { nom: 'Passerelle', largeur: [3, 3], caisses: [0, 1], console: 1, poids: 6 },
  laboratoire: { nom: 'Laboratoire', largeur: [2, 2], caisses: [1, 1], console: 0.6, poids: 10 },
  reserve: { nom: 'Réserve', largeur: [2, 2], caisses: [2, 3], console: 0, poids: 12 },
};
export const CHANCE_COULOIR = 0.22;   // entre deux salles d'un pont
export const CHANCE_ASCENSEUR = 0.4;  // sinon une échelle

// Le héros à pied (vitesses en m/s ; une échelle se monte plus lentement qu'un ascenseur).
export const HEROS_PIED = {
  marche: 3.2,
  fuite: 4.2,             // vers le sas ou en reculant
  echelle: 1.5,
  ascenseur: 2.6,
  fouille: 1.3,           // secondes pour ouvrir une caisse
  lecture: 1.8,           // secondes pour lire une console
  portee: 7,              // portée de son arme (m), dans la salle
  cadence: 0.8,           // secondes entre deux tirs
  variation: 0.25,        // dégâts de x (1 - v) à x (1 + v)
  stimpak: 0.5,           // soin par défaut de ab.soigner (en jeu : le stimpak d'E8, data/heros.js)
  blesseApresChute: 0.3,  // part des points de vie au retour au vaisseau après une chute
};

// Lampe : batteries = secondes d'autonomie (statsHeros().batteries). Vide : la lampe faiblit
// (FAIBLE de sa lumière) et les ennemis frappent plus fort (ennemisAbordage.js).
// Elle se recharge sur le vaisseau entre deux abordages.
export const LAMPE = {
  secondesParCharge: 100, // autonomie d'une charge de batterie (statsHeros().batteries : E8)
  faible: 0.28,
  alerte: 0.2,            // sous cette part : jauge rouge, message
};

// Butin (avant multiplicateurs de la galaxie, de la profondeur et de la contamination).
export const BUTIN_CAISSE = {
  ferraille: [1, 3],
  echantillons: { chance: 0.3, quantite: [1, 1] },
  donnees: { chance: 0.12, quantite: [1, 1] },
  stimpak: { chance: 0.12 },
  plan: { chance: 0.04 },
};
export const BUTIN_CONSOLE = {
  donnees: [1, 1],
  journal: 0.65,          // chance d'un journal de bord
};
// Plans de vaisseau trouvables (identifiants libres, utilisés par l'étape des vaisseaux).
export const PLANS = ['plan.eclaireur', 'plan.cargo', 'plan.fregate', 'plan.brise-glace'];

// Contamination : à partir de ces seuils, touches organiques dans l'épave (chair, veines).
export const ORGANIQUE = { debut: 20, fort: 60 };

export const SAUVEGARDE_ABORDAGE_MS = 3000; // position du héros écrite au plus tard après ce délai
