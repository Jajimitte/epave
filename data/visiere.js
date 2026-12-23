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
  cloison: 0.6,          // chance qu'un couloir du plan devienne une cloison avec sa porte
};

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
  chargementPc: 'Arrimage au sas… {n} %',
  objectif: 'Fouiller l\'épave, puis revenir au sas',
  objectifCourant: 'Rétablir le courant : {salle}',
  objectifFini: 'Tout est fouillé : revenir au sas',
  aide: 'Z/↑ avancer · S/↓ reculer · Q/← et D/→ tourner · clic : fouiller ou tirer · R résonance · L lampe · 1 stimpak · 2 batterie',
  optionNom: 'Épaves en vue visière',
  optionAide: 'En 3D, dans le casque. Sinon : vue en coupe, plus légère.',
  optionPanne: 'La vue visière n\'a pas pu démarrer : vue en coupe jusqu\'au prochain chargement de la page.',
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
  ecrits: ['NE LES RÉVEILLEZ PAS', 'ILS CONNAISSENT\nNOS NOMS', 'ON EST UN DE PLUS', 'GARDEZ LA LUMIÈRE', 'ÇA CHANTE\nDANS LES CLOISONS', 'NE RÉPONDEZ PAS'],
};
