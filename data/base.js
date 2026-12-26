// La base du Phare : terrains, bâtiments et niveaux. Aucune logique ici (src/base.js), aucun
// modèle (src/baseBatiments3d.js) : on équilibre en changeant ces valeurs.
//
// - TERRAINS : centres des douze dalles du plateau (x vers la droite, z vers le joueur).
// - BATIMENTS : module (data/modules.js) ou plan (data/plans.js) ; terrain : place habituelle,
//   celle des parties d'avant la base ; niveaux[k] : ce qu'il faut pour passer au niveau k + 2,
//   et le bonus TOTAL à ce niveau (clés de src/modificateurs.js ; recolte : la serre).

export const NIVEAU_BASE_MAX = 3;
export const PHARE_POSITION = [0, -8];
export const TERRAINS = [
  [-31, -23], [-12.5, -29], [12.5, -29], [31, -23],
  [-40, -3], [-20, -7], [20, -7], [40, -3],
  [-30, 16], [-10, 15], [10, 15], [30, 16],
];

const n2 = (ferraille, minerai, x) => ({ ferraille, minerai, ...x });
export const BATIMENTS = [
  { id: 'chantier', terrain: 8, niveaux: [
    { cout: n2(30, 15), bonus: { coqueMax: 5 }, effet: 'Coque du vaisseau +5 %' },
    { cout: n2(90, 50, { donnees: 3 }), bonus: { coqueMax: 12 }, effet: 'Coque du vaisseau +12 %' }] },
  { id: 'atelier', terrain: 5, niveaux: [
    { cout: n2(35, 12), bonus: { degatsHeros: 6 }, effet: 'Dégâts de Kael +6 %' },
    { cout: n2(95, 40, { donnees: 3 }), bonus: { degatsHeros: 14 }, effet: 'Dégâts de Kael +14 %' }] },
  { id: 'labo', terrain: 9, niveaux: [
    { cout: n2(25, 15, { echantillons: 5 }), bonus: { contamination: -5 }, effet: 'La contamination monte 5 % moins vite' },
    { cout: n2(70, 45, { echantillons: 12 }), bonus: { contamination: -12 }, effet: 'La contamination monte 12 % moins vite' }] },
  { id: 'marche', terrain: 4, niveaux: [
    { cout: n2(45, 20), bonus: { butin: 5 }, effet: 'Butin des combats +5 %' },
    { cout: n2(110, 60, { donnees: 3 }), bonus: { butin: 12 }, effet: 'Butin des combats +12 %' }] },
  { id: 'cartographie', terrain: 3, niveaux: [
    { cout: n2(30, 20), bonus: { radarPortee: 8 }, effet: 'Radar du vaisseau +8 %' },
    { cout: n2(85, 55, { donnees: 4 }), bonus: { radarPortee: 18 }, effet: 'Radar du vaisseau +18 %' }] },
  { id: 'archives', terrain: 6, niveaux: [
    { cout: n2(25, 10, { donnees: 2 }), bonus: { scannerPortee: 8 }, effet: 'Scanner du vaisseau +8 %' },
    { cout: n2(70, 35, { donnees: 6 }), bonus: { scannerPortee: 18 }, effet: 'Scanner du vaisseau +18 %' }] },
  { id: 'infirmerie', terrain: 10, niveaux: [
    { cout: n2(35, 15, { echantillons: 4 }), bonus: { pvHeros: 5 }, effet: 'Points de vie de Kael +5 %' },
    { cout: n2(90, 45, { echantillons: 10 }), bonus: { pvHeros: 12 }, effet: 'Points de vie de Kael +12 %' }] },
  { id: 'baie', terrain: 11, niveaux: [
    { cout: n2(40, 25), bonus: { vitesse: 3 }, effet: 'Vitesse du vaisseau +3 %' },
    { cout: n2(110, 60, { donnees: 3 }), bonus: { vitesse: 7 }, effet: 'Vitesse du vaisseau +7 %' }] },
  { id: 'serre', plan: 'serre', icone: 'echantillons', terrain: 0, niveaux: [
    { cout: n2(35, 25, { echantillons: 4 }), recolte: 2, effet: 'Six échantillons à chaque retour' },
    { cout: n2(90, 60, { echantillons: 10 }), recolte: 5, effet: 'Neuf échantillons à chaque retour' }] },
  { id: 'bloc-medical', plan: 'bloc-medical', icone: 'infirmerie', terrain: 1, niveaux: [
    { cout: n2(45, 30, { echantillons: 6 }), bonus: { pvHeros: 4 }, effet: 'Points de vie de Kael +4 %' },
    { cout: n2(110, 70, { echantillons: 12 }), bonus: { pvHeros: 10 }, effet: 'Points de vie de Kael +10 %' }] },
  { id: 'generateur', plan: 'generateur', icone: 'noyaux', terrain: 2, niveaux: [
    { cout: n2(60, 45), bonus: { bouclierMax: 6 }, effet: 'Bouclier du vaisseau +6 %' },
    { cout: n2(130, 90, { donnees: 5 }), bonus: { bouclierMax: 14 }, effet: 'Bouclier du vaisseau +14 %' }] },
  { id: 'rayon-tracteur', plan: 'rayon-tracteur', icone: 'balise', terrain: 7, niveaux: [
    { cout: n2(80, 60), bonus: { minerai: 8 }, effet: 'Minerai des astéroïdes +8 %' },
    { cout: n2(160, 120, { donnees: 6 }), bonus: { minerai: 18 }, effet: 'Minerai des astéroïdes +18 %' }] },
];

// Où flottent les épaves légendaires, une fois remorquées (x, y, z).
export const QUAIS = { veuve: [-50, 5, -34], cathedrale: [50, 5, -36], muette: [-33, 9, -52], aube: [33, 9, -54] };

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
  phare: 'Le Phare',
  phareTexte: 'Chaque gardien abattu rallume un faisceau. Tout le reste de la base en vit.',
  phareJournal: 'Faisceaux et journal',
  lentille: 'Monter la lentille',
  sansModule: 'En attendant son bâtiment, {nom} travaille au pied du phare.',
  fermer: 'Fermer',
  aide: 'Glisser pour tourner, molette pour approcher',
  installer: 'Installer {nom}',
};
