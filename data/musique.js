// Musique du jeu, « Coque » (choix d'Andreas, 24 déc.) : de vrais instruments, enregistrés note par
// note par des musiciens (banque VSCO 2 CE, domaine public CC0), joués et mis dans une même salle
// par outils/musique/fragments.py, puis assemblés en direct par src/musiqueMoteur.js.
// Aucune logique ici : ces chiffres règlent le caractère de chaque situation.
//
// Une situation : { couches, gestes } ou { couches, bloc, mesures, blocs } (ou les deux).
// - niveau : de toute la situation (l'exploration murmure, le combat remplit la pièce) ;
// - couches : niveau de chacune (1 = tel qu'enregistré) ; montee : [part au départ, secondes].
// - gestes : sons qui vivent seuls, placés au hasard. premier et intervalle : secondes, au
//   hasard entre deux bornes ; vitesse (hauteur), vel (force) et pan : pareil.
// - bloc : durée (s) d'une phrase à tempo fixe, coupée en `mesures` ; blocs : ce que chaque
//   couche y joue. des : à partir de la combientième phrase ; proba : chance d'y jouer ;
//   suite : les fichiers dans l'ordre au lieu du hasard. La queue de chaque prise (la salle qui
//   résonne) déborde sur la phrase suivante : aucune couture.

// Mixage commun. Les gains sont en décibels.
export const MIXAGE = {
  musiqueMaxDb: 0,   // musique au curseur à 100 % (le curseur suit une courbe au carré)
  effetsMaxDb: 0,
  ambianceMaxDb: -2, // ES : ambiance (station de la base, air de l'épave, réacteur au repos)
  interfaceMaxDb: -6, // ES : sons de la console (survol, clic, achat, refus...)
  passeHaut: { effets: 32, ambiance: 45, interface: 220 }, // ES : Hz, rien de grave inutile
  // ES : la musique baisse un peu sous les gros bruitages (explosions, boss, saut), puis remonte.
  esquive: { db: -5, attaque: 0.08, tenue: 0.6, relache: 1.6 },
  // ES : compresseur doux de sortie (avant le limiteur) : il rapproche les situations.
  sortie: { seuil: -18, ratio: 2, genou: 12, attaque: 0.02, relache: 0.4 },
  egaliseur: { passeHautHz: 32, aigusHz: 6500, aigusDb: -2 }, // la salle est déjà dans les prises : presque rien à corriger
  compresseur: { seuil: -20, ratio: 2.2, genou: 14, attaque: 0.04, relache: 0.6 },
  limiteur: { seuil: -3, ratio: 20, genou: 2, attaque: 0.002, relache: 0.25 },
  coupure: 0.15,        // secondes : coupure et retour du son (touches N et M), en fondu
  voixMax: 24,          // fragments simultanés au plus par morceau (au-delà, un geste est sauté)
  frequence: 32000,     // Hz : fragments décodés à cette fréquence (musique sombre, moins de mémoire)
  situationsGardees: 4, // situations décodées gardées en mémoire (les autres se redécodent)
  avance: 1.5,          // secondes de musique planifiées d'avance
  pas: 0.1,             // secondes entre deux passages du planificateur
};

// Détection des situations (src/musique.js).
export const DETECTION = {
  periode: 0.25,        // secondes entre deux lectures de l'état du jeu
  stabilite: 0.6,       // une nouvelle situation doit tenir ce temps avant le fondu (sauf le saut)
  combatMaintien: 7,    // secondes de musique de combat après le dernier ennemi agressif
  typesBoss: ['gardien', 'source', 'nidmere', 'boss'], // types d'ennemis (ou ENNEMIS[type].boss)
  criseEnExpedition: false, // une crise en cours change aussi la musique d'exploration
  // ES : un changement de situation attend la fin de la phrase en cours, au plus ce temps (s).
  attentePhrase: { defaut: 2, combat: 1, boss: 1 },
};

// Fondus enchaînés, en secondes : entree (le morceau qui arrive), sortie (celui qui part).
// Vers le saut, le morceau qui part s'efface en sautCoupe secondes.
// ES : 2 à 4 secondes entre situations ; le combat et le boss arrivent en 2,5 s, puis leurs
// percussions montent encore (montee dans SITUATIONS).
export const FONDUS = {
  phare: { entree: 3.5, sortie: 3.5 },
  exploration: { entree: 4, sortie: 3.5 },
  abordage: { entree: 3, sortie: 3 },
  combat: { entree: 2.5, sortie: 4 },
  boss: { entree: 2.5, sortie: 4 },
  crise: { entree: 3, sortie: 3 },
  saut: { entree: 0.05, sortie: 2.5 },
  sautCoupe: 1.5,
};

const serie = (nom, n) => Array.from({ length: n }, (_, i) => `${nom}${i + 1}`);

export const SITUATIONS = {
  // La base : un piano droit et un violoncelle dans une pièce vide. Le seul endroit où une
  // mélodie va jusqu'au bout ; la ferraille travaille encore, loin derrière.
  phare: {
    niveau: 0.32,
    couches: { piano: { niveau: 1 }, cordes: { niveau: 0.9 }, metal: { niveau: 0.5 } },
    bloc: 16 * 60 / 54, mesures: 4,
    blocs: [
      { couche: 'piano', fichiers: serie('phare-piano', 4), suite: true },
      { couche: 'cordes', fichiers: ['phare-corde3', 'phare-corde4', 'phare-corde1', 'phare-corde2'], suite: true, des: 1, proba: 0.8 },
    ],
    gestes: [{ couche: 'metal', fichiers: ['expl-metal1', 'expl-metal2', 'expl-metal4', 'expl-souffle1'], premier: [14, 25], intervalle: [25, 50], vel: [0.5, 1], pan: [-0.5, 0.5], vitesse: [0.9, 1] }],
  },
  // Exploration : presque pas de musique. La coque travaille, un cœur bat trop lentement, deux
  // notes appellent et rien ne répond.
  exploration: {
    niveau: 0.3,
    couches: { nappe: { niveau: 1 }, metal: { niveau: 0.9 }, coeur: { niveau: 0.9 }, appel: { niveau: 1 }, souffle: { niveau: 0.7 } },
    gestes: [
      { couche: 'nappe', fichiers: serie('expl-nappe', 5), premier: [0, 0], intervalle: [10.5, 12.5], vel: [0.8, 1], pan: [-0.2, 0.2], vitesse: [1, 1] },
      { couche: 'metal', fichiers: serie('expl-metal', 7), premier: [5, 11], intervalle: [8, 21], vel: [0.45, 1], pan: [-0.6, 0.6], vitesse: [0.88, 1.06] },
      { couche: 'coeur', fichiers: serie('expl-coeur', 2), premier: [4, 9], intervalle: [7, 19], vel: [0.6, 1], pan: [0, 0], vitesse: [0.97, 1] },
      { couche: 'appel', fichiers: serie('expl-appel', 6), premier: [12, 22], intervalle: [19, 44], vel: [0.6, 1], pan: [-0.4, 0.4], vitesse: [1, 1] },
      { couche: 'souffle', fichiers: serie('expl-souffle', 2), premier: [0, 6], intervalle: [32, 65], vel: [0.6, 1], pan: [-0.3, 0.3], vitesse: [0.9, 1] },
    ],
  },
  // Abordage : l'orgue au plus bas, et quelque chose qui gratte de l'autre côté de la cloison.
  abordage: {
    niveau: 0.5,
    couches: { nappe: { niveau: 1 }, metal: { niveau: 1 }, aigu: { niveau: 0.8 }, coeur: { niveau: 0.9 }, glas: { niveau: 0.9 } },
    gestes: [
      { couche: 'nappe', fichiers: serie('abord-nappe', 4), premier: [0, 0], intervalle: [11, 14], vel: [0.75, 1], pan: [0, 0], vitesse: [1, 1] },
      { couche: 'metal', fichiers: serie('abord-metal', 7), premier: [3, 7], intervalle: [6, 17], vel: [0.35, 1], pan: [-0.8, 0.8], vitesse: [0.8, 1.05] },
      { couche: 'aigu', fichiers: serie('abord-aigu', 2), premier: [12, 25], intervalle: [22, 45], vel: [0.6, 1], pan: [-0.2, 0.2], vitesse: [1, 1] },
      { couche: 'coeur', fichiers: serie('expl-coeur', 2), premier: [6, 12], intervalle: [8, 24], vel: [0.7, 1], pan: [0, 0], vitesse: [0.94, 1] },
      { couche: 'glas', fichiers: ['abord-glas1'], premier: [20, 40], intervalle: [40, 75], vel: [0.7, 1], pan: [0, 0], vitesse: [0.94, 1] },
    ],
  },
  // Combat : cinq temps qui boitent, tambour géant, enclume, grappes de cuivres.
  combat: {
    niveau: 0.75,
    couches: { tambours: { niveau: 0.8 }, frisson: { niveau: 0.8 }, basse: { niveau: 0.8, montee: [0.35, 6] }, enclume: { niveau: 0.7 }, cuivres: { niveau: 0.7 } },
    bloc: 20 * 60 / 92, mesures: 4,
    blocs: [
      { couche: 'tambours', fichiers: serie('combat-tambour', 3) },
      { couche: 'frisson', fichiers: serie('combat-frisson', 2), proba: 0.7 },
      { couche: 'basse', fichiers: serie('combat-basse', 3) },
      { couche: 'enclume', fichiers: serie('combat-enclume', 2), des: 1, proba: 0.7 },
      { couche: 'cuivres', fichiers: serie('combat-cuivre', 4), des: 1, proba: 0.8 },
    ],
  },
  // Boss : l'appel de deux notes de l'exploration revient, hurlé par les cuivres sur l'orgue.
  boss: {
    niveau: 0.52,
    couches: { tambours: { niveau: 0.8 }, orgue: { niveau: 0.8 }, cuivres: { niveau: 0.8 }, cordes: { niveau: 0.8 } },
    bloc: 16 * 60 / 66, mesures: 4,
    blocs: [
      { couche: 'tambours', fichiers: serie('boss-tambour', 3) },
      { couche: 'orgue', fichiers: serie('boss-orgue', 2), proba: 0.85 },
      { couche: 'cuivres', fichiers: serie('boss-cuivre', 3), proba: 0.85 },
      { couche: 'cordes', fichiers: serie('boss-cordes', 2), des: 1, proba: 0.8 },
    ],
  },
  // Crise : un cœur, une alarme de deux notes, des archets qui tremblent.
  crise: {
    niveau: 0.4,
    couches: { coeur: { niveau: 1 }, cordes: { niveau: 1 }, alarme: { niveau: 0.8 } },
    bloc: 16, mesures: 4,
    blocs: [
      { couche: 'coeur', fichiers: serie('crise-coeur', 2) },
      { couche: 'cordes', fichiers: serie('crise-cordes', 2) },
      { couche: 'alarme', fichiers: serie('crise-alarme', 3), proba: 0.75 },
    ],
  },
  // Saut : une seule prise (2,3 s de montée, le choc, puis le vide).
  saut: { niveau: 0.8, couches: { saut: { niveau: 0.8 } }, gestes: [{ couche: 'saut', fichiers: ['saut1'], premier: [0, 0], intervalle: null, vel: [1, 1], pan: [0, 0], vitesse: [1, 1] }] },
};
