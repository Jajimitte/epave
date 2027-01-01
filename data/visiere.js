// Vue visière (abordage en 3D) : chiffres et textes. Aucune logique ici : src/visiereNiveau.js
// (plan du vaisseau), src/visiereRegles.js (combat à temps figé) et src/visiere.js (rendu)
// lisent ces valeurs. Points de vie et dégâts des ennemis : data/ennemisAbordage.js, comme la
// vue en coupe ; ici un tour de combat vaut DEGATS_TOUR fois un coup.

export const COMBAT = {
  pa: 3,                 // points d'action par tour
  paEmbuscade: 2,        // premier tour d'une embuscade
  portee: 3,             // portée du tir (cases)
  attaquants: 2,         // au plus tant d'ennemis frappent dans un même tour (les autres attendent)
  degatsTour: 3,
  vitesse: { rejeton: 2, carcasse: 1, sentinelle: 1 }, // cases par tour
  porteeEnnemi: { sentinelle: 3 },   // tire de loin (les autres : au contact)
  porteTient: 2,         // tours qu'une porte fermée résiste
  arc: 3,                // plancher électrifié : dégâts, en tirs
  oubli: 10,             // chemin plus long : ils perdent la trace
  maxParSalle: 4,        // la visière montre au plus tant d'ennemis par salle
};

export const NIVEAU = {
  doublePorte: 0.45,     // chance d'une porte entre deux salles voisines
  verrou: 0.6,           // chance que le courant soit coupé (il faut une salle des machines)
  cache: 0.55,           // chance d'une cache secrète, tirée deux fois
  scellee: 0.35,         // part des caisses scellées : les forcer fait du bruit
  fut: { A: 0.6, M: 0.5, L: 0.3, R: 0.3, I: 0.15 }, // chance d'un fût de carburant, selon la salle
  cloison: 0.6,          // chance qu'un couloir du plan devienne une cloison avec sa porte
};

// Marche libre : vitesse (mètres par seconde ; une case fait 4 m), elan (réactivité), rotation aux
// flèches (radians par seconde), souris (radians par pixel), haut (regard au plus haut et au plus
// bas), foulee (mètres entre deux bruits de pas).
export const MARCHE = { vitesse: 4.4, elan: 11, rotation: 2.4, souris: 0.0021, haut: 1.25, foulee: 1.7 };

export const SONDE = { cout: 8, portee: 3.2 }; // résonateur : secondes de lampe, portée en cases
export const LAMPE_ALLUMEE = 0.35;                // secondes de batterie par seconde
// Fouiller soi-même prend plus de temps que regarder le héros faire : dans la visière, le temps
// de l'expédition (et la contamination) avance moins vite. Il s'arrête pendant le temps figé.
export const TEMPS_EXPEDITION = 0.4;
export const EQUIPEMENT_SORTIE = { fusee: 1, leurre: 1 }; // donné à chaque abordage

export const TEXTES_VISIERE = {
  ecran: 'Abordage, vue visière',
  chargement: 'Arrimage au sas…',
  echec: 'La vue visière n\'a pas pu démarrer sur cet appareil : vue en coupe.',
  sas: { titre: 'Arrimage', etapes: ['Approche du sas', 'Pinces verrouillées', 'Pression égalisée', 'Ouverture'] },
  objectif: 'Fouiller l\'épave · X pour rentrer quand tu veux',
  objectifCourant: 'Rétablir le courant : {salle}',
  objectifFini: 'Tout est fouillé : X pour rentrer au vaisseau',
  ips: '{n} i/s · finesse {d} %',
  aideTitre: 'Les touches', aideNote: 'Rien ne bouge tant que tu lis.',
  touches: [['Z Q S D', 'marcher'], ['Souris', 'regarder'], ['Clic ou E', 'fouiller, attaquer'], ['R', 'écouter derrière les murs'], ['L', 'lampe'], ['1 2', 'stimpak, batterie'], ['X', 'rentrer au vaisseau'], ['Échap', 'rendre la souris']],
  optionCombat: 'Combat dans les épaves',
  combats: [['tour', 'Temps figé'], ['calme', 'En direct, calme'], ['direct', 'En direct']],
  optionCombatAide: 'Calme : le temps ralentit tout seul avant chaque coup. Pris à la prochaine épave.',
  optionNom: 'Épaves en vue visière',
  optionAide: 'En 3D, dans le casque. Sinon : vue en coupe, plus légère.',
  optionPanne: 'La vue visière n\'a pas pu démarrer : vue en coupe jusqu\'au prochain chargement de la page.',
  // Combat : le temps est arrêté pendant le tour du joueur. {a} et {b} : visière en %.
  combat: {
    aToi: 'À toi', aEux: 'À eux', frappe: '{nom} te frappe', gestesRestants: '{n} gestes', gesteRestant: '1 geste', cout: '{n} gestes',
    debut: {
      embuscade: 'Le temps est arrêté, prends le tien. Clique sur une créature pour lui tirer dessus. Quand tes gestes sont finis, c\'est leur tour.',
      surprise: 'Ils dorment encore : ils ne feront rien ce tour-ci. Clique sur l\'un d\'eux pour tirer.',
      reveil: 'Le temps est arrêté. Clique sur une créature pour tirer, ou choisis un geste en bas. Ensuite, c\'est leur tour.',
    },
    coup: 'Si tu les laisses faire : visière {a} % → {b} %',
    mortel: 'S\'ils frappent maintenant, la visière cède : recule, ferme la porte ou soigne-toi',
    sansCoup: 'Aucun ne peut te toucher ce tour-ci',
    dort: 'dort · clique pour attaquer', veille: 'en veille · clique pour attaquer', abattu: 'Abattu',
    horsPortee: 'Trop loin, ou derrière une porte', plusDeGeste: 'Plus assez de gestes ce tour-ci',
    gestes: {
      tir: 'Tirer', tirAide: 'sur {nom}', recul: 'Reculer', reculAide: 'prendre de la distance', porte: 'Fermer la porte', porteAide: 'elle tient 2 tours',
      fusee: 'Fusée', fuseeAide: 'les aveugle un tour', leurre: 'Leurre', leurreAide: 'ils suivent le bruit', purge: 'Purger la soute', purgeAide: 'tout part dans le vide',
      arc: 'Électrifier le sol', arcAide: 'frappe toute la salle', soin: 'Stimpak', soinAide: 'répare la visière', sas: 'Fuir par le sas', sasAide: 'avec ton butin',
      aucun: 'plus aucun coup ce tour', moins: 'évite {n} % de dégâts',
    },
  },
  salles: {
    S: ['Le sas tient. Derrière, plus rien ne répond.'],
    c: ['Les néons d\'urgence battent encore. Personne ne les regarde depuis longtemps.', 'Une coursive. Mes pas reviennent avec un temps de retard.'],
    d: ['Un puits de service. L\'air y est plus froid.'],
    A: ['La soute. Des caisses sanglées, d\'autres ouvertes de l\'intérieur.', 'Une soute. Ça sent le métal et quelque chose de sucré.'],
    R: ['La réserve. Quelqu\'un a compté les rations sur le mur. Le compte s\'arrête.'],
    Q: ['Les quartiers. Les lits sont faits, sauf un.', 'Des couchettes. On a dormi ici tout habillé, bottes aux pieds.'],
    I: ['L\'infirmerie. Tout est rangé. C\'est ce qui m\'inquiète.', 'Des draps, des sangles. Les sangles ont servi.'],
    L: ['Un laboratoire. Les étiquettes ont été arrachées une par une.'],
    M: ['La salle des machines. Le silence d\'un gros animal qui retient son souffle.'],
    P: ['La passerelle. Dehors, rien n\'a bougé.'],
  },
  examens: {
    couchette: ['Le matelas garde encore une forme. Elle est trop longue.', 'Sous l\'oreiller, un couteau de cuisine.'],
    cryo: ['Un caisson de sommeil. La buée est à l\'intérieur.', 'Vide. Le givre dessine l\'endroit où reposait une main.'],
    moniteur: ['Il cherche un pouls. Il le cherche depuis des années.'],
    generateur: ['Le cœur du vaisseau. Froid.', 'Il ronronne. Le vaisseau respire de nouveau.'],
    fauteuil: ['Le fauteuil du capitaine. Les sangles sont coupées net.'],
    cocon: ['C\'est tiède. Ça bat sous la membrane, lentement.'],
    drone: ['Un drone de maintenance. Il refait la même ronde, sans fin.'],
    baie: ['Des étoiles. Aucune ne clignote.'],
  },
  // Les plaques des casiers : numéro, nom.
  casiers: [['07', 'T. ORN'], ['12', 'M. VARGA'], ['03', 'S. ILUNE'], ['21', 'P. DRESK'], ['09', 'A. KOVEN'], ['16', 'J. SARRO'], ['04', 'L. HADEC'], ['18', 'N. TOLLIS']],
  ecrits: ['NE LES RÉVEILLEZ PAS', 'ILS CONNAISSENT\nNOS NOMS', 'ON EST UN DE PLUS', 'GARDEZ LA LUMIÈRE', 'ÇA CHANTE\nDANS LES CLOISONS', 'NE RÉPONDEZ PAS'],
};
