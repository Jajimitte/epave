// Visages vivants (src/visages.js) : poils et particularités. Les formes, la peau et les
// cicatrices sont fabriquées par outils/visages (personnages.py).
// Longueurs en « unités de visage » (distance yeux-bouche = 1). aire : surface de référence.
export const POILS = {
  cheveux: { nombre: 26000, aire: 9, longueur: 0.17, epaisseur: 0.005, leve: 0.75, desordre: 0.55, courbe: 0.5 },
  barbe: { nombre: 17000, aire: 4, longueur: 0.075, epaisseur: 0.0036, leve: 0.6, desordre: 0.6, courbe: 0.6 },
  sourcils: { nombre: 1300, aire: 0.2, longueur: 0.13, epaisseur: 0.0042, leve: 0.22, desordre: 0.35, courbe: 0.3 },
};
export const PERSONNAGES = {
  kael: {},
};
