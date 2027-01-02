// La base de la base, un comptoir creusé dans un astéroïde : terrains, bâtiments et niveaux. Aucune logique ici (src/base.js), aucun
// modèle (art/blender/base) : on équilibre en changeant ces valeurs.
//
// - TERRAINS : centres des douze terrains (x vers la droite, z vers le joueur, hauteur) : les six
//   premiers sur la terrasse, au pied du massif. Les changer oblige à repeindre la roche.
// - BATIMENTS : module (data/modules.js) ou plan (data/plans.js) ; terrain : place habituelle,
//   celle des parties d'avant la base ; niveaux[k] : ce qu'il faut pour passer au niveau k + 2,
//   et le bonus TOTAL à ce niveau (clés de src/modificateurs.js ; recolte : la serre).

export const NIVEAU_BASE_MAX = 3;
// Le coeur : au fond de la faille, derrière la porte (x, z, hauteur).
export const COEUR_POSITION = [1.5, -27, 14];
export const TERRAINS = [
  [-47, -1, 4], [-31, 5, 4], [-15.5, 6, 4], [18.5, 6, 4], [34, 4, 4], [49, -2, 4],
  [-40, 18, 0], [-23, 24, 0], [-8, 27, 0], [11, 27, 0], [26, 24, 0], [42, 17, 0],
];
// La caméra d'où la roche a été peinte (art/blender/base/roche.py) : position, point visé, angle.
export const CAMERA = { de: [-15, 90, 150], vers: [0, 7, -2], angle: 51 };

const n2 = (ferraille, minerai, x) => ({ ferraille, minerai, ...x });
export const BATIMENTS = [
  { id: 'chantier', terrain: 10, niveaux: [
    { cout: n2(30, 15), bonus: { coqueMax: 5 }, effet: 'Coque du vaisseau +5 %' },
    { cout: n2(90, 50, { donnees: 3 }), bonus: { coqueMax: 12 }, effet: 'Coque du vaisseau +12 %' }] },
  { id: 'atelier', terrain: 7, niveaux: [
    { cout: n2(35, 12), bonus: { degatsHeros: 6 }, effet: 'Dégâts de Kael +6 %' },
    { cout: n2(95, 40, { donnees: 3 }), bonus: { degatsHeros: 14 }, effet: 'Dégâts de Kael +14 %' }] },
  { id: 'labo', terrain: 8, niveaux: [
    { cout: n2(25, 15, { echantillons: 5 }), bonus: { contamination: -5 }, effet: 'La contamination monte 5 % moins vite' },
    { cout: n2(70, 45, { echantillons: 12 }), bonus: { contamination: -12 }, effet: 'La contamination monte 12 % moins vite' }] },
  { id: 'marche', terrain: 9, niveaux: [
    { cout: n2(45, 20), bonus: { butin: 5 }, effet: 'Butin des combats +5 %' },
    { cout: n2(110, 60, { donnees: 3 }), bonus: { butin: 12 }, effet: 'Butin des combats +12 %' }] },
  { id: 'cartographie', terrain: 0, niveaux: [
    { cout: n2(30, 20), bonus: { radarPortee: 8 }, effet: 'Radar du vaisseau +8 %' },
    { cout: n2(85, 55, { donnees: 4 }), bonus: { radarPortee: 18 }, effet: 'Radar du vaisseau +18 %' }] },
  { id: 'archives', terrain: 3, niveaux: [
    { cout: n2(25, 10, { donnees: 2 }), bonus: { scannerPortee: 8 }, effet: 'Scanner du vaisseau +8 %' },
    { cout: n2(70, 35, { donnees: 6 }), bonus: { scannerPortee: 18 }, effet: 'Scanner du vaisseau +18 %' }] },
  { id: 'infirmerie', terrain: 2, niveaux: [
    { cout: n2(35, 15, { echantillons: 4 }), bonus: { pvHeros: 5 }, effet: 'Points de vie de Kael +5 %' },
    { cout: n2(90, 45, { echantillons: 10 }), bonus: { pvHeros: 12 }, effet: 'Points de vie de Kael +12 %' }] },
  { id: 'baie', terrain: 11, niveaux: [
    { cout: n2(40, 25), bonus: { vitesse: 3 }, effet: 'Vitesse du vaisseau +3 %' },
    { cout: n2(110, 60, { donnees: 3 }), bonus: { vitesse: 7 }, effet: 'Vitesse du vaisseau +7 %' }] },
  { id: 'serre', plan: 'serre', icone: 'echantillons', terrain: 6, niveaux: [
    { cout: n2(35, 25, { echantillons: 4 }), recolte: 2, effet: 'Six échantillons à chaque retour' },
    { cout: n2(90, 60, { echantillons: 10 }), recolte: 5, effet: 'Neuf échantillons à chaque retour' }] },
  { id: 'bloc-medical', plan: 'bloc-medical', icone: 'infirmerie', terrain: 1, niveaux: [
    { cout: n2(45, 30, { echantillons: 6 }), bonus: { pvHeros: 4 }, effet: 'Points de vie de Kael +4 %' },
    { cout: n2(110, 70, { echantillons: 12 }), bonus: { pvHeros: 10 }, effet: 'Points de vie de Kael +10 %' }] },
  { id: 'generateur', plan: 'generateur', icone: 'noyaux', terrain: 4, niveaux: [
    { cout: n2(60, 45), bonus: { bouclierMax: 6 }, effet: 'Bouclier du vaisseau +6 %' },
    { cout: n2(130, 90, { donnees: 5 }), bonus: { bouclierMax: 14 }, effet: 'Bouclier du vaisseau +14 %' }] },
  { id: 'rayon-tracteur', plan: 'rayon-tracteur', icone: 'balise', terrain: 5, niveaux: [
    { cout: n2(80, 60), bonus: { minerai: 8 }, effet: 'Minerai des astéroïdes +8 %' },
    { cout: n2(160, 120, { donnees: 6 }), bonus: { minerai: 18 }, effet: 'Minerai des astéroïdes +18 %' }] },
];

// Où flottent les épaves légendaires, une fois remorquées (x, y, z).
export const QUAIS = { veuve: [-74, 6, -4], cathedrale: [75, 8, -8], muette: [-72, 24, -30], aube: [72, 26, -32] };
// Où se présentent les visiteurs (x, y, z) : au-dessus du bord, côté joueur.
export const PLACES_VISITE = [[-58, 9, 32], [58, 8, 33], [-24, 5, 44], [28, 5, 44]];
// Les signaux qui n'ont pas de vaisseau sont dans la roche, devant la faille.
export const PLACES_SIGNAL = [[-7, 5, -8], [10, 5, -8], [-24, 5, -5], [26, 5, -5]];

export const TEXTES_BASE = {
  niveau: 'Niveau {n}',
  niveauMax: 'Niveau maximal',
  actuel: 'En ce moment',
  prochain: 'Au niveau {n}',
  sansBonus: 'Aucun bonus pour l\'instant',
  ameliorer: 'Améliorer',
  ameliore: '{nom} : niveau {n}.',
  construire: 'Construire ici',
  construit: '{nom} : en service.',
  deplacer: 'Déplacer',
  deplacerAide: 'Choisissez un terrain. Échap pour annuler.',
  annuler: 'Annuler',
  terrain: 'Terrain libre',
  terrainAide: 'Que voulez-vous bâtir ici ?',
  rienABatir: 'Rien à bâtir pour le moment. Les plans et les gens qui manquent sont encore dehors.',
  aTrouver: 'Encore à trouver',
  entrer: { chantier: 'Entrer au Chantier', atelier: 'Entrer à l\'Atelier', cartographie: 'Ouvrir la carte', baie: 'Entrer dans la Baie' },
  phareJournal: 'Faisceaux et journal',
  lentille: 'Monter la lentille',
  sansModule: 'En attendant son bâtiment, {nom} travaille devant la faille.',
  fermer: 'Fermer',
  aide: 'Molette pour approcher',
  installer: 'Installer {nom}',
};
