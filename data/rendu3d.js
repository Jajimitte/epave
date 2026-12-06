// Rendu 3D de l'exploration (étape E2d). Aucune logique ici : on règle l'image en changeant
// ces valeurs. Distances en unités du monde (1 unité = 1 km affiché).

// Qualité graphique (Options). densite : pixels de rendu par pixel CSS au plus (jamais
// au-dessus de celle de l'écran) ; bloom : halo lumineux (null = sans), resolution = taille
// de son premier calque par rapport à l'image (0,5 = moitié de chaque côté), force ; asteroides :
// nombre maximal de rochers dessinés à la fois ; poussiere, etoiles : points du champ proche ;
// etincelles : particules des épaves ; antialias : lissage des bords (au démarrage de la
// scène ; sans effet avec le bloom, qui dessine dans des calques sans lissage) ; planete :
// largeur (texels) de la surface précalculée de la planète géante (E2e : ciel, planète et
// bruit des objets sont calculés une fois, puis seulement lus à chaque image).
export const QUALITES = {
  basse: { nom: 'Basse', densite: 0.75, bloom: null, asteroides: 140, poussiere: 500, etoiles: 900, etincelles: 40, segments: 0.5, antialias: false, planete: 1024 },
  moyenne: { nom: 'Moyenne', densite: 1, bloom: { resolution: 0.5, force: 0.8 }, asteroides: 360, poussiere: 1100, etoiles: 1800, etincelles: 90, segments: 0.75, antialias: false, planete: 2048 },
  haute: { nom: 'Haute', densite: 1.5, bloom: { resolution: 0.5, force: 0.85 }, asteroides: 700, poussiere: 1800, etoiles: 3000, etincelles: 160, segments: 1, antialias: false, planete: 4096 },
};
// Par défaut (E2f) : « auto » (qualité Automatique) sur ordinateur et téléphone ; le jeu mesure
// et choisit lui-même un palier de PALIERS. Avant E2f : moyenne au doigt, haute sinon
// (QUALITE_DEFAUT_E2E, pour la migration des réglages).
export const QUALITE_AUTO = 'auto';
export const QUALITE_DEFAUT = { tactile: QUALITE_AUTO, ordinateur: QUALITE_AUTO };
export const QUALITE_DEFAUT_E2E = { tactile: 'moyenne', ordinateur: 'haute' };

// Paliers de la qualité Automatique (E2f), du plus beau au plus léger. Dans l'ordre : densité
// de pixels, puis halo lumineux (bloom) allégé puis coupé, puis qualité inférieure. densite
// est un plafond (jamais au-dessus de celle de l'écran : les paliers qui ne changent rien sur
// un écran donné sont sautés) ; bloom : 'plein' (celui de la qualité), 'leger' (calques à
// BLOOM_LEGER de l'image au lieu de la moitié) ou null (sans halo).
export const PALIERS = [
  { id: 'h15', qualite: 'haute', densite: 1.5, bloom: 'plein' },
  { id: 'h125', qualite: 'haute', densite: 1.25, bloom: 'plein' },
  { id: 'h1', qualite: 'haute', densite: 1, bloom: 'plein' },
  { id: 'hl', qualite: 'haute', densite: 1, bloom: 'leger' },
  { id: 'hs', qualite: 'haute', densite: 1, bloom: null },
  { id: 'm', qualite: 'moyenne', densite: 1, bloom: null },
  { id: 'b', qualite: 'basse', densite: 0.75, bloom: null },
];
export const BLOOM_LEGER = 0.25;

// Caméra RTS : vue plongeante. elevation : angle au-dessus du plan de jeu (degrés), fov :
// champ vertical (degrés). La distance de la caméra suit le « champ » réglé par le zoom
// (CAMERA dans galaxies.js) : le champ reste la largeur du monde visible sur le plus petit
// côté de l'écran, au niveau du vaisseau.
export const CAMERA_3D = { fov: 38, elevation: 53.5 };

// Taille des objets : grandeurs de référence (unités du monde) au zoom par défaut ; au zoom
// large, tout grandit un peu (exposant) pour rester lisible, jusqu'à echelleMax.
// E2e : chaque type de point d'intérêt a son facteur (echelles), pour des échelles cohérentes
// avec le vaisseau (environ 12,5 unités de modèle de long, soit 119 unités du monde) : une
// épave fait 3 à 4 fois sa longueur (comme le croiseur du prototype), la station marchande
// et le nid-mère sont grands, le signal (balise) petit.
export const OBJETS = {
  echelleExposant: 0.6, echelleMin: 0.8, echelleMax: 2,
  vaisseau: 9.5,          // facteur du modèle du vaisseau (son modèle mesure environ 12,5 x 15)
  poi: 4,                 // facteur par défaut des modèles des points d'intérêt
  echelles: {
    epave: 7.5,           // coque d'environ 62 unités de modèle (465 du monde, 3,9 vaisseaux), poupe arrachée comprise : 5,5 vaisseaux
    marchand: 9,          // station d'environ 36 de large (325 du monde, 2,7 vaisseaux)
    nidmere: 8,           // masse d'environ 50 de large (400 du monde)
    nid: 4.5,             // nid ordinaire : 1,6 vaisseau
    planete: 6,           // planète (rayon 7 à 12, anneau compris : 2 à 3 vaisseaux)
    anomalie: 5,
    signal: 2.4,          // balise : un peu plus petite que le vaisseau
    troudenoir: 6,
    faille: 6,
    porte: 6,
  },
  profondeur: -22,      // hauteur des points d'intérêt sous le plan du vaisseau
  distanceVue: 1.6,     // objets construits jusqu'à cette fraction de la vue au-delà du bord
};

// Ciel et planète géante, propres à chaque galaxie : teintes tirées de la graine autour de
// la teinte de la particularité (degrés HSL), luminosité, densité de la nébuleuse, taille
// de la planète (relative à la distance de la caméra).
export const AMBIANCES = {
  nebuleuse: { teinte: 285, ecart: 30, planeteTeinte: 356, planeteEcart: 16, nebuleuse: 1.45, eclat: 1, planete: 1, poussiere: 1.4 },
  lourde: { teinte: 300, ecart: 26, planeteTeinte: 4, planeteEcart: 14, nebuleuse: 1, eclat: 1, planete: 1.22, poussiere: 1 },
  morte: { teinte: 270, ecart: 26, planeteTeinte: 352, planeteEcart: 12, nebuleuse: 0.45, eclat: 0.55, planete: 0.88, poussiere: 0.35 },
};

// Brouillard en 3D : opacité du voile (0 à 1) sur une zone jamais vue, et sur une zone déjà
// vue (le scanner l'efface autour du vaisseau). resolution : côté de la texture du voile.
// Planète géante sous le plan de jeu : centre vu à (ecranX, ecranY) en tangentes du champ de
// la caméra (bas droite), ecranX plafonné à bordX de la demi-largeur ; rayon en fraction de sa
// profondeur (rayon apparent), profondeur en distances de caméra.
export const PLANETE = { ecranX: 0.72, bordX: 0.9, ecranY: -0.5, profondeur: 14, rayon: 0.42 };

export const VOILE = { inconnu: 0.84, resolution: 256, couleur: [3, 5, 6] };

// Minicarte : rayon montré autour du vaisseau (unités) en vue locale ; la vue « galaxie »
// montre tout le disque. Rafraîchie au plus « frequence » fois par seconde.
export const MINICARTE = { rayonLocal: 9000, frequence: 10 };

// Journal des événements : lignes gardées et durée avant qu'elles s'estompent (secondes).
export const JOURNAL = { lignes: 5, duree: 14 };

// Fluidité (E2e). compteur : rafraîchissement du compteur d'images par seconde (Options).
// Baisse automatique : si la moyenne reste sous seuil i/s pendant duree secondes (fenêtre
// glissante, mesurée seulement quand la page est visible et sans fenêtre ouverte), la densité
// de pixels baisse d'un cran (pasDensite, jusqu'à densiteMin) ; une fois au plancher, le jeu
// propose (sans l'imposer) la qualité inférieure, au plus une fois par expédition.
export const FLUIDITE = { compteur: 0.5, seuil: 45, duree: 3, pasDensite: 0.25, densiteMin: 0.75, attenteDepart: 2 };

// Qualité Automatique (E2f, src/autoqualite.js). Calibrage (premier lancement, nouvelle
// version, autre écran ou autre carte graphique) : pendant les premières secondes
// d'exploration, chaque palier est mesuré (attente puis fenetre secondes) en partant du plus
// beau ; on garde le premier qui « tient » : au moins ipsTenue i/s en moyenne et 95 % des
// images en moins de saccadeMs. Très loin du compte (sous saut2 ou saut3 i/s), on descend de
// 2 ou 3 paliers d'un coup. Ensuite (suivi) : sous FLUIDITE.seuil i/s pendant FLUIDITE.duree
// secondes, un palier de moins, sans rien demander (au plus une ligne dans le journal par
// expédition). Remontée d'un palier après hausse secondes de marge (au moins ipsMarge i/s,
// images régulières, et temps GPU sous margeGpu du budget s'il est mesurable) ; le palier
// essayé doit tenir pendant essai secondes, sinon on redescend et l'attente avant le
// prochain essai double (anti yoyo), jusqu'à essaisMax échecs par palier et par session.
export const AUTO = {
  attente: 1.2, attenteChangement: 0.8, fenetre: 2, ipsTenue: 55, saccadeMs: 25, saut2: 38, saut3: 25,
  hausse: 60, ipsMarge: 57, margeGpu: 0.6, essai: 8, essaisMax: 2,
};
