// Musique composée en code (E12) : réglages de chaque situation. Aucune logique ici ; on
// retouche ces chiffres pour changer le caractère d'un morceau sans toucher au code.
// Lus par src/musiqueTimbres.js (timbres), src/musiqueMoteur.js (composition) et
// src/musique.js (situations et fondus).
//
// Hauteurs en notes MIDI (60 = do central, 69 = la 440). Un accord : { basse, notes } en
// demi-tons depuis la tonique du morceau (la basse est jouée une octave plus bas).
// Les gammes (mode) sont des demi-tons depuis la tonique. Tempos en noires par minute.
// niveau : gain de la couche (1 = plein) ; sec et hum : part envoyée telle quelle et part
// envoyée à la réverbération d'espace. Tout est original : aucune mélodie reprise.

// Mixage commun. Les gains sont en décibels.
export const MIXAGE = {
  musiqueMaxDb: 0,   // musique au curseur à 100 % (le curseur suit une courbe au carré)
  effetsMaxDb: 0,
  ambianceMaxDb: -2, // ES : ambiance (station du Phare, air de l'épave, réacteur au repos)
  interfaceMaxDb: -6, // ES : sons de la console (survol, clic, achat, refus...)
  passeHaut: { effets: 32, ambiance: 45, interface: 220 }, // ES : Hz, rien de grave inutile
  // ES : la musique baisse un peu sous les gros bruitages (explosions, boss, saut), puis remonte.
  esquive: { db: -5, attaque: 0.08, tenue: 0.6, relache: 1.6 },
  // ES : compresseur doux de sortie (avant le limiteur) : il rapproche les situations.
  sortie: { seuil: -18, ratio: 2, genou: 12, attaque: 0.02, relache: 0.4 },
  reverb: { duree: 4, rt60: 3.4, preDelai: 0.035, aigusDebut: 8500, aigusFin: 700, eclosion: 0.07, retour: 0.85 },
  echo: { gauche: 0.47, droite: 0.71, retour: 0.3, filtre: 2400, niveau: 0.18 },
  egaliseur: { passeHautHz: 42, gravesHz: 130, gravesDb: -3.5, aigusHz: 4800, aigusDb: -6.5 }, // ES : moins de boue dans le grave, aigus plus doux
  compresseur: { seuil: -20, ratio: 2.2, genou: 14, attaque: 0.04, relache: 0.6 },
  limiteur: { seuil: -3, ratio: 20, genou: 2, attaque: 0.002, relache: 0.25 },
  coupure: 0.15,        // secondes : coupure et retour du son (touches N et M), en fondu
  voixMax: 48,          // voix simultanées au plus par morceau (au-delà, une note est sautée)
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

// Timbres préparés une fois (src/musiqueTimbres.js).
export const TIMBRES = {
  // Piano feutré : une note enregistrée tous les `pas` demi-tons, transposée entre deux.
  piano: { de: 36, a: 96, pas: 4, duree: 5.5, inharmonie: 0.0003, desaccord: 0.0004, feutre: 0.11, marteau: 0.03 }, // ES : marteau plus feutré
  // Cloche lointaine : partiels inharmoniques [rapport, amplitude, tenue relative].
  cloche: {
    hauteurs: [48, 60, 72, 84], duree: 8, tenue: 6.5,
    partiels: [[0.5, 0.55, 1.3], [1, 1, 1], [1.19, 0.55, 0.8], [1.5, 0.32, 0.7], [2, 0.42, 0.6], [2.51, 0.2, 0.42], [2.66, 0.16, 0.38], [3.01, 0.14, 0.32], [4.07, 0.08, 0.22], [5.43, 0.05, 0.16]],
  },
  // Frappe métallique sourde (plaque) : boss.
  frappe: { hauteur: 40, duree: 4, partiels: [[1, 1, 1.6], [2.76, 0.5, 0.9], [5.4, 0.3, 0.5], [8.93, 0.15, 0.3], [1.5, 0.25, 1.2]] },
  // Tambours sourds : fondamentale (Hz), départ (multiple), tenue (s).
  tambours: { sourd: [62, 1.9, 0.26], grave: [50, 2.2, 0.4], tom: [92, 1.6, 0.2] },
  // Pulsation grave (la 1, transposée).
  pouls: { hauteur: 33, tenue: 0.17, duree: 0.9 },
  // Grincements métalliques (frottement) : nombre de variantes, durée, modes résonants (Hz).
  grincements: { variantes: 5, duree: 2.6, modes: [290, 470, 810, 1230, 1960, 2870] },
};

// Ondes des nappes : amplitude de chaque harmonique = 1 / n^pente, pairs multipliés par pairs.
export const ONDES = {
  chaude: { harmoniques: 24, pente: 1.7, pairs: 0.6 },
  froide: { harmoniques: 32, pente: 1.05, pairs: 1.25, fondamentale: 0.55 },
  sombre: { harmoniques: 28, pente: 1.25, pairs: 0.85 },
  verre: { harmoniques: 9, pente: 2.4, pairs: 1.6 },
};

// Rythmes de phrases (durées en temps) et pas de mélodie (degrés de la gamme).
const RYTHMES_LENTS = [[1, 1, 2], [2, 1, 1, 2], [1.5, 0.5, 2], [1, 0.5, 0.5, 2], [0.5, 0.5, 1, 1, 3], [3, 1, 2], [1, 1, 1, 1, 2]];
const PAS_MELODIE = [-2, -1, -1, -1, 1, 1, 2, 0, 3, -3, 4];

export const SITUATIONS = {
  // Le Phare : piano lent et lointain sur nappes chaudes. Ré majeur, couleurs maj7 et 9.
  phare: {
    tempo: [54, 62], temps: 4, mesuresParAccord: 2, tonique: 62,
    mode: [0, 2, 4, 5, 7, 9, 11],
    accords: {
      I: { basse: 0, notes: [4, 7, 11, 14] },
      vi: { basse: -3, notes: [0, 4, 7, 11] },
      IV: { basse: -7, notes: [-3, 0, 4, 7] },
      V: { basse: -5, notes: [-3, 0, 2, 7] },
      iii: { basse: -8, notes: [-5, -1, 2, 4] },
      ii: { basse: -10, notes: [-7, -3, 0, 4] },
    },
    progressions: [['IV', 'V', 'iii', 'vi'], ['I', 'vi', 'IV', 'V'], ['vi', 'IV', 'I', 'V'], ['IV', 'iii', 'ii', 'V'], ['I', 'iii', 'IV', 'IV']],
    changeProgression: 0.35, changeMotif: 0.4,
    melodie: { registre: [67, 86], phrase: 0.62, vel: [0.24, 0.4], rythmes: RYTHMES_LENTS, pas: PAS_MELODIE, notes: [3, 6], echo: 0.25, rubato: 0.025 },
    arpege: { proba: 0.3, registre: [50, 66], vel: [0.1, 0.17] },
    couches: {
      piano: { niveau: 0.95, sec: 0.34, hum: 1, coupure: 3000 },
      basse: { niveau: 0.62, sec: 0.5, hum: 0.65, coupure: 1300 },
      nappe: { niveau: 0.1, sec: 0.6, hum: 0.6, coupure: 1200 },
    },
    nappe: { onde: 'chaude', octave: 0, attaque: 4, relache: 5.5, desaccord: 6, vel: 0.5, coupure: [650, 1300], respire: 0.3 },
  },

  // Exploration : nappes froides, cloches lointaines, une note grave qui revient. Mi éolien.
  exploration: {
    tonique: 52, mode: [0, 2, 3, 5, 7, 8, 10], pentatonique: [0, 3, 5, 7, 10],
    accords: [
      { basse: 0, notes: [7, 12, 14, 19] },
      { basse: -4, notes: [7, 12, 15, 19] },
      { basse: -7, notes: [3, 7, 12, 14] },
      { basse: -2, notes: [5, 10, 12, 17] },
      { basse: -5, notes: [2, 7, 10, 14] },
    ],
    accordDuree: [13, 19],
    cloches: { intervalle: [5.5, 12], registre: [72, 88], vel: [0.1, 0.2], figure: 0.3 },
    grave: { intervalle: [17, 27], notes: [40, 47], voisine: -2, proba: 0.35, tenue: 5 },
    souffle: { frequence: [900, 2800], q: 0.8, vel: 0.06 },
    pianoLointain: { intervalle: [35, 70], proba: 0.5, registre: [69, 84], vel: [0.14, 0.22] },
    couches: {
      nappe: { niveau: 0.2, sec: 0.5, hum: 0.8, coupure: 2400 },
      cloches: { niveau: 0.8, sec: 0.15, hum: 1, coupure: 4200 },
      grave: { niveau: 0.08, sec: 0.7, hum: 0.5, coupure: 420 },
      souffle: { niveau: 1.58, sec: 0.5, hum: 0.6, coupure: 6000 },
      piano: { niveau: 0.5, sec: 0.2, hum: 1, coupure: 2600 },
    },
    nappe: { onde: 'froide', octave: 0, attaque: 5, relache: 6.5, desaccord: 9, vel: 0.5, coupure: [1100, 2400], respire: 0.35 },
  },

  // Abordage : drones sombres, grincements métalliques, silence tendu. Do dièse.
  abordage: {
    tonique: 37,
    bourdon: { notes: [0, 7, 13], vel: [0.5, 0.3, 0.12], coupure: [120, 280], intervalle: [3, 6] },
    silence: { apres: [22, 38], tenue: [6, 10], niveau: 0.12 },
    grincements: { intervalle: [5, 14], vitesse: [0.6, 1.15], vel: [0.25, 0.55] },
    aigu: { intervalle: [20, 36], registre: [84, 91], vel: 0.16, tenue: 7 },
    glas: { intervalle: [40, 75], note: 43, vel: 0.22 },
    souffle: { frequence: [100, 180], q: 1.4, vel: 0.22 },
    couches: {
      bourdon: { niveau: 0.09, sec: 0.8, hum: 0.35, coupure: 520 },
      grincements: { niveau: 1.12, sec: 0.3, hum: 0.9, coupure: 4200 },
      aigu: { niveau: 0.06, sec: 0.3, hum: 1, coupure: 6000 },
      glas: { niveau: 0.67, sec: 0.3, hum: 1, coupure: 2500 },
      souffle: { niveau: 1.33, sec: 0.6, hum: 0.4, coupure: 800 },
      coup: { niveau: 0.75, sec: 0.7, hum: 0.5, coupure: 900 },
    },
  },

  // Combat : pulsations graves et percussions sourdes, sans perdre la mélancolie. La mineur.
  combat: {
    tempo: [92, 100], temps: 4, mesuresParAccord: 2, tonique: 57,
    mode: [0, 2, 3, 5, 7, 8, 10],
    accords: {
      i: { basse: 0, notes: [3, 7, 10, 14] },
      VI: { basse: -4, notes: [3, 7, 12, 15] },
      III: { basse: -9, notes: [5, 7, 10, 15] },
      VII: { basse: -2, notes: [2, 5, 7, 10] },
      iv: { basse: -7, notes: [0, 5, 8, 12] },
    },
    progressions: [['i', 'VI', 'III', 'VII'], ['i', 'iv', 'VI', 'VII'], ['VI', 'VII', 'i', 'i'], ['i', 'VII', 'VI', 'VII']],
    changeProgression: 0.4, changeMotif: 0.45,
    melodie: { registre: [69, 84], phrase: 0.55, vel: [0.22, 0.36], rythmes: [[2, 2, 4], [3, 1, 4], [2, 1, 1, 4], [4, 2, 2]], pas: PAS_MELODIE, notes: [3, 4], echo: 0.15, rubato: 0.012 },
    pouls: { motif: [1, 0.42, 0.68, 0.42, 0.9, 0.42, 0.68, 0.55], trou: 0.08, souffle: 8 },
    tambours: {
      motifs: [[[0, 'sourd', 1], [2.5, 'sourd', 0.6]], [[0, 'sourd', 1], [1.5, 'tom', 0.4], [2, 'sourd', 0.75]], [[0, 'sourd', 1], [2, 'sourd', 0.7], [3.5, 'tom', 0.45]]],
      relance: [[0, 'sourd', 0.9], [2, 'tom', 0.5], [2.5, 'tom', 0.55], [3, 'tom', 0.6], [3.5, 'sourd', 0.8]],
    },
    couches: {
      nappe: { niveau: 0.095, sec: 0.6, hum: 0.55, coupure: 1300 },
      pouls: { niveau: 0.21, sec: 0.9, hum: 0.15, coupure: 300 },
      tambours: { niveau: 0.24, sec: 0.75, hum: 0.4, coupure: 950 },
      melodie: { niveau: 0.5, sec: 0.3, hum: 0.95, coupure: 2800 },
      cloches: { niveau: 0.34, sec: 0.2, hum: 1, coupure: 4000 },
    },
    // ES : montée progressive : [part du niveau au départ, secondes pour l'atteindre].
    montee: { tambours: [0.15, 12], pouls: [0.35, 8], melodie: [0.4, 10], cloches: [0.3, 10] },
    nappe: { onde: 'sombre', octave: 0, attaque: 2, relache: 3.5, desaccord: 7, vel: 0.5, coupure: [700, 1300], respire: 0.2 },
  },

  // Boss : plus lourd, dissonant. Ré phrygien, grappes, tambours lents, frappes de métal.
  boss: {
    tempo: [70, 76], temps: 4, mesuresParAccord: 2, tonique: 50,
    accords: [
      { basse: 0, notes: [1, 7, 12, 13] },
      { basse: -4, notes: [3, 6, 10, 13] },
      { basse: 1, notes: [6, 10, 13, 16] },
      { basse: -6, notes: [0, 6, 10, 13] },
    ],
    bourdon: { notes: [-12, -11], vel: [0.5, 0.3], coupure: [150, 320] },
    pouls: { motif: [0, 0, 1, 0, 0, 0, 1, 6], vel: [1, 0.5, 0.7, 0.5, 0.85, 0.5, 0.7, 0.6] },
    tambours: [[0, 'grave', 1], [2, 'sourd', 0.7], [3.5, 'sourd', 0.5]],
    glas: { toutesLes: 4, notes: [74, 80], vel: 0.24 },
    couches: {
      bourdon: { niveau: 0.075, sec: 0.8, hum: 0.3, coupure: 450 },
      nappe: { niveau: 0.075, sec: 0.6, hum: 0.55, coupure: 1000 },
      pouls: { niveau: 0.23, sec: 0.9, hum: 0.15, coupure: 290 },
      tambours: { niveau: 0.27, sec: 0.75, hum: 0.45, coupure: 850 },
      frappe: { niveau: 0.3, sec: 0.35, hum: 0.9, coupure: 2000 },
      glas: { niveau: 0.42, sec: 0.2, hum: 1, coupure: 2800 },
      grincements: { niveau: 0.45, sec: 0.3, hum: 0.9, coupure: 3500 },
    },
    montee: { tambours: [0.2, 10], pouls: [0.4, 6], frappe: [0.2, 10] },
    nappe: { onde: 'sombre', octave: 0, attaque: 1.8, relache: 3.5, desaccord: 12, vel: 0.5, coupure: [500, 1000], respire: 0.2 },
  },

  // Crise : lourd et inquiet, une alarme lointaine en triton. Do mineur à septième majeure.
  crise: {
    tempo: [64, 70], temps: 4, mesuresParAccord: 2, tonique: 48,
    accords: [
      { basse: 0, notes: [3, 7, 11, 14] },
      { basse: -4, notes: [0, 4, 8, 11] },
      { basse: -7, notes: [8, 12, 16, 17] },
      { basse: -11, notes: [5, 8, 12, 13] },
    ],
    alarme: { notes: [81, 87], vel: 0.15, repos: 0.3 },
    coeur: { decalage: 0.42, vel: [0.85, 0.55] },
    bourdon: { notes: [-12], vel: [0.4], coupure: [130, 240] },
    couches: {
      nappe: { niveau: 0.08, sec: 0.6, hum: 0.6, coupure: 1100 },
      alarme: { niveau: 0.42, sec: 0.12, hum: 1, coupure: 3200 },
      pouls: { niveau: 0.22, sec: 0.9, hum: 0.2, coupure: 290 },
      bourdon: { niveau: 0.1, sec: 0.8, hum: 0.3, coupure: 450 },
      grincements: { niveau: 0.5, sec: 0.3, hum: 0.9, coupure: 3500 },
    },
    nappe: { onde: 'sombre', octave: 0, attaque: 3, relache: 4.5, desaccord: 10, vel: 0.5, coupure: [550, 1050], respire: 0.25 },
  },

  // Saut : montée courte (souffle qui s'ouvre, grappe qui monte d'une octave, éclat de cloches).
  saut: {
    duree: 2.3, tonique: 45, grappe: [0, 7, 14], montee: 12, cloches: [81, 88, 93],
    couches: {
      souffle: { niveau: 0.38, sec: 0.6, hum: 0.8, coupure: 7000 },
      grappe: { niveau: 0.2, sec: 0.6, hum: 0.8, coupure: 3500 },
      cloches: { niveau: 0.32, sec: 0.25, hum: 1, coupure: 4500 }, // ES : éclat moins pointu (le bruitage du saut porte l'arrivée)
    },
  },
};
