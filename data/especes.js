// Les visages de l'essaim (refonte visuelle, 23 déc.) : une famille par secteur. Aucune
// logique : src/ennemis3d.js fait les modèles, src/combat3d.js les anime. Les règles du combat
// (points de vie, vitesse, dégâts) restent celles de data/ennemis.js, quelle que soit la forme.
//
// Pour chaque famille :
// - premier : la ligne du journal à la première rencontre ;
// - bord : couleur du liseré (retrouver l'ennemi sur le fond noir), en lumière linéaire ;
// - lueur : couleur de la chair ou des feux qui battent ; oeil : couleur des yeux (lueurs) ;
// - contour : vrai trait lumineux autour de la silhouette (les ombres sont noires : sans lui,
//   on les perdrait ; demande d'Andreas : jamais deux points jaunes perdus dans la poussière) ;
// - essaim, garde : taille du modèle, et yeux [x, hauteur, côté, taille] dans son repère ;
//   tir : le point d'où part le projectile du garde (il s'allume avant le tir).
export const ESPECES = {
  essaim: {
    premier: "Ils courent sur la coque, dehors, sans rien pour respirer.",
    bord: [0.7, 0.12, 0.06], lueur: [2.4, 0.26, 0.08], oeil: [2.9, 0.5, 0.14],
    essaim: { taille: 11, yeux: [[2.0, 0.42, 0.34, 0.7], [2.0, 0.42, -0.34, 0.7]] },
    garde: { taille: 17, yeux: [[1.5, 0.95, 0.5, 0.6], [1.5, 0.95, -0.5, 0.6]], tir: [3.5, 0.2, 0] },
  },
  squatteurs: {
    premier: "Je croyais que c'était un débris. Il a sorti des pattes.",
    bord: [0.6, 0.3, 0.08], lueur: [2.1, 0.42, 0.08], oeil: [2.8, 1.1, 0.2],
    essaim: { taille: 11.5, yeux: [[1.6, 0.4, 0.32, 0.6], [1.6, 0.4, -0.32, 0.6]] },
    garde: { taille: 19, yeux: [[1.8, 0.2, 0.6, 0.6], [1.8, 0.2, -0.6, 0.6]], tir: [3.3, 1.75, 0] },
  },
  abyssaux: {
    premier: "C'était pas une lampe.",
    bord: [0.12, 0.85, 1.1], lueur: [0.25, 1.5, 2.1], oeil: [0.9, 2.2, 2.6],
    essaim: { taille: 11, yeux: [[1.45, 0.55, 0.6, 0.6], [1.45, 0.55, -0.6, 0.6]] },
    garde: { taille: 20, yeux: [[1.45, 0.6, 0.7, 0.5], [1.45, 0.6, -0.7, 0.5]], tir: [3.0, 1.35, 0] },
  },
  ombres: {
    premier: 'Il manque des étoiles. Elles bougent.',
    bord: [0.55, 0.1, 0.05], lueur: [1.7, 0.24, 0.07], oeil: [1.8, 0.3, 0.08], contour: [0.46, 0.055, 0.02],
    essaim: { taille: 11.5, yeux: [[2.0, 0.45, 0.32, 0.7], [2.0, 0.45, -0.32, 0.7]] },
    garde: { taille: 19, yeux: [[1.9, 0.6, 0.45, 0.8], [1.9, 0.6, -0.45, 0.8], [1.3, 0.7, 0.8, 0.5], [1.3, 0.7, -0.8, 0.5]], tir: [2.9, 0.2, 0] },
  },
};

// Secteur 1, 2, 3, 4. Une bande sur cinq vient d'un secteur déjà traversé (surprise).
export const ESPECES_PAR_SECTEUR = ['essaim', 'squatteurs', 'abyssaux', 'ombres'];
export const PART_ETRANGERE = 0.2;
