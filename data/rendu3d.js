// Rendu 3D de l'exploration (étape E2d). Aucune logique ici : on règle l'image en changeant
// ces valeurs. Distances en unités du monde (1 unité = 1 km affiché).

// Qualité graphique : une seule (E2e.1, demande d'Andreas : « une seule qualité, Haute »).
// bloom : halo lumineux léger (E2e.2) : force, seuil (luminosité à partir de laquelle une
// couleur rayonne), poids des deux niveaux de flou (petit halo serré, grand halo doux) ;
// asteroides : nombre maximal de rochers dessinés à la fois ; poussiere, etoiles : points du
// champ proche ; etincelles : particules des épaves ; segments : finesse des modèles.
export const RENDU = { bloom: { force: 0.85, seuil: 0.82, proche: 1.3, loin: 1.6 }, asteroides: 700, poussiere: 1800, etoiles: 3000, etincelles: 160, segments: 1 };

// Image nette (E2e.2, Andreas : « les pixels c'est dégueux ») : la scène est dessinée à la
// définition de l'écran (densite : pixels de rendu par pixel CSS, jamais au-dessus de celle de
// l'écran), puis lissée si elle doit être agrandie. Allègement automatique (FLUIDITE) : si
// l'affichage peine, on passe au cran suivant, sans rien demander : d'abord sans halo lumineux,
// puis une définition un peu plus basse (image un peu plus douce, jamais en gros pixels).
// Le rendu saute directement au cran qui devrait suffire (coût estimé : proportionnel au
// nombre de pixels, halo compté pour un dixième).
// lissage : échantillons par pixel sur les bords (0 : aucun). NETTETE : accentuation de l'image finale.
export const NETTETE = 0.45;
export const ALLEGEMENT = [
  { densite: 1.5, bloom: true, lissage: 4 },
  { densite: 1.5, bloom: false, lissage: 4 },
  { densite: 1, bloom: false, lissage: 2 },
  { densite: 0.85, bloom: false, lissage: 0 },
  { densite: 0.75, bloom: false, lissage: 0 },
  { densite: 0.67, bloom: false, lissage: 0 },
];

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
// Combat lisible (26 déc.) : src/lisibilite3d.js et src/combat3d.js.
export const LISIBILITE = {
  rocher: 0x857d76,                         // les rochers restent au second plan
  ennemis: 1.35,                             // grossissement des ennemis à l'écran
  ombre: { taille: 3.4, force: 0.62 },       // tache sombre sous une unité (en rayons)
  hostile: [0.85, 0.035, 0.02],                // cercle des ennemis qui attaquent
  barre: { min: 30, max: 76, hauteur: 7, bloc: 7 }, // pixels
  tir: [2.6, 4.2, 5.4], tirHalo: [0.3, 0.75, 1.25], // traits du canon : bleu pâle (à nous), le rouge est à eux
};

export const OBJETS = {
  echelleExposant: 0.6, echelleMin: 0.8, echelleMax: 2,
  vaisseau: 12.2,         // facteur du modèle du vaisseau (son modèle mesure environ 12,5 x 15)
  legende: 1.45,          // RT : une épave légendaire, par rapport à une épave ordinaire
  station: 1.7,           // une station où l'on accoste, par rapport à un vaisseau habité
  poi: 4,                 // facteur par défaut des modèles des points d'intérêt
  echelles: {
    epave: 10,            // environ 70 unités de modèle : presque six vaisseaux
    marchand: 12,         // environ 36 de large, bras compris : trois vaisseaux et demi
    nidmere: 8,           // masse d'environ 50 de large (400 du monde)
    nid: 9,               // environ 26 de large, pattes comprises : deux vaisseaux
    planete: 11,          // champ de débris (trois à quatre vaisseaux)
    anomalie: 5,
    signal: 6.5,          // balise : la taille du vaisseau
    troudenoir: 9,
    faille: 9,
    porte: 10,            // un passage entre galaxies : trois vaisseaux
    gardien: 9,           // E3 : environ 46 de large (415 du monde), bien visible
    source: 13,           // E3 : la Source, plus grande que le nid-mère
  },
  profondeur: -22,      // hauteur des points d'intérêt sous le plan du vaisseau
  distanceVue: 1.6,     // objets construits jusqu'à cette fraction de la vue au-delà du bord
};

// Ciel propre à chaque galaxie : teinte des nébuleuses tirée de la graine autour de la teinte
// de la particularité (degrés HSL), densité des nébuleuses, éclat du fond, poussière.
// EG (8 déc., « chaque galaxie a sa teinte et son ambiance ») : chaque particularité a sa
// palette et son étalonnage. saturation : des nuages ; accent : décalage de teinte (degrés) des
// volutes proches et des cœurs lumineux ; cle et contre : couleurs de la lumière de l'étoile et
// du contre-jour (liseré) ; etalonnage : couleur des ombres (ajoutée), gain des lumières
// (multiplié), saturation et contraste de l'image, vignette (0 à 1). La teinte de chaque
// galaxie varie autour de la valeur de sa particularité (ecart), tirée de sa graine.
export const AMBIANCES = {
  // Nébuleuse : bancs de brume vert-de-gris, percés d'ocre ; dense.
  nebuleuse: { teinte: 196, ecart: 30, saturation: 0.72, accent: -150, nebuleuse: 1.15, eclat: 0.62, poussiere: 1.4,
    cle: 0xfff0dc, contre: 0x9fc4c8, etalonnage: { ombres: [0.004, 0.006, 0.006], gain: [1.02, 1, 0.96], saturation: 1, contraste: 1.06, vignette: 0.25 } },
  // Gravité lourde : rouille, ambre et cuivre, contre-jour froid ; lourde et chaude.
  lourde: { teinte: 18, ecart: 22, saturation: 0.85, accent: 175, nebuleuse: 0.95, eclat: 0.6, poussiere: 1.15,
    cle: 0xffcc96, contre: 0x4a8cff, etalonnage: { ombres: [0.014, 0.006, 0.002], gain: [1.08, 1, 0.9], saturation: 1.08, contraste: 1.1, vignette: 0.28 } },
  // Galaxie morte : gris acier et bleu glacé, presque sans couleur, peu de nuages.
  morte: { teinte: 200, ecart: 10, saturation: 0.5, accent: -18, nebuleuse: 1, eclat: 0.9, poussiere: 0.4,
    cle: 0xdde6ea, contre: 0x7fa3b4, etalonnage: { ombres: [0.003, 0.007, 0.009], gain: [0.95, 1, 1.03], saturation: 0.95, contraste: 1.12, vignette: 0.3 } },
};

// 26 déc., « trop fade » : le tirage garde presque toute la couleur, les ombres sont ouvertes.
// Pellicule (24 déc., src/pellicule.js) : tirage d'un vieux film. couleur : ce qui reste de la
// couleur (0 = noir et blanc) ; couleurFeu : pour le feu, les lampes, le sang ; feu : à partir de
// quel écart un rouge compte comme du feu ; violet : ce que perdent les violets ; noirs : plus
// c'est grand, plus les ombres se bouchent ; lumiere ; teinte (rouge, vert, bleu) ; grain [partout,
// en plus dans les gris] ; halation : teinte de la lueur autour des lumières fortes (la pellicule
// rougit là où elle est brûlée).
export const PELLICULE = { couleur: 0.86, couleurFeu: 1.05, feu: 2.4, violet: 0.3, noirs: 0.009, lumiere: 1.2, teinte: [1.02, 1, 0.96], grain: [0.002, 0.007], halation: [1.25, 0.72, 0.5] };

// Matières (EG) : reflets de l'espace sur les métaux (carte d'environnement calculée une fois
// par galaxie, aux couleurs de son ciel), intensité de ces reflets.
export const MATIERES = { environnement: 1, tailleEnvironnement: 128 };

// Fond lointain (E2e.2, Andreas : « l'arrière-plan devrait bouger aussi », « des nébuleuses,
// au fond, au loin ») : deux couches de nébuleuses posées très loin sous le plan de jeu, plus
// un champ d'étoiles lointaines. Elles sont fixes dans le monde : quand le vaisseau avance, elles
// défilent d'autant moins vite qu'elles sont profondes (parallaxe). profondeur : sous le plan de
// jeu (unités du monde) ; tuile : côté du motif, qui se répète (unités du monde) ; texture :
// côté de l'image précalculée (pixels) ; echelle : finesse du bruit ; eclat.
// Au zoom par défaut, la couche lointaine défile à environ un dixième de la vitesse du jeu, la
// plus proche à un quart. etoiles : nombre, boîte (côté de la zone qui se répète), profondeurs.
export const FOND = {
  loin: { profondeur: 22000, tuile: 90000, texture: 1024, echelle: 1.6, eclat: 1 },
  // EG : couche proche en 2048 (à 1024, ses volutes paraissaient pixelisées en plein écran).
  pres: { profondeur: 7000, tuile: 36000, texture: 2048, echelle: 2.4, eclat: 0.9 },
  etoiles: { nombre: 4000, boite: 90000, haut: -9000, bas: -26000 },
  // EG : grosses étoiles brillantes à aigrettes (peu nombreuses), aussi lointaines.
  phares: { nombre: 90, boite: 90000, haut: -9000, bas: -22000 },
};

// Brouillard en 3D : opacité du voile (0 à 1) sur une zone jamais vue, et sur une zone déjà
// vue (le scanner l'efface autour du vaisseau). resolution : côté de la texture du voile.
export const VOILE = { inconnu: 0.5, resolution: 256, couleur: [3, 5, 6] };

// Minicarte : rayon montré autour du vaisseau (unités) en vue locale ; la vue « galaxie »
// montre tout le disque. Rafraîchie au plus « frequence » fois par seconde.
export const MINICARTE = { rayonLocal: 6500, frequence: 10 };

// Journal des événements : lignes gardées et durée avant qu'elles s'estompent (secondes).
export const JOURNAL = { lignes: 5, duree: 14 };

// Fluidité (E2e). compteur : rafraîchissement du compteur d'images par seconde (Options).
// Allègement automatique : si la moyenne reste sous seuil i/s pendant duree secondes (fenêtre
// glissante, mesurée seulement quand la page est visible et sans fenêtre ouverte), on passe au
// cran d'ALLEGEMENT qui devrait donner vise i/s (E2e.2), sans rien demander au joueur ; rien
// n'est retenu au rechargement.
export const FLUIDITE = { compteur: 0.5, seuil: 45, vise: 58, duree: 3, attenteDepart: 2, memoire: 24 * 3600e3 };
