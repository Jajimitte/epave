// Visages vivants (src/visages.js) : poils et particularités. Les formes, la peau et les
// cicatrices sont fabriquées par outils/visages (personnages.py).
// Longueurs en « unités de visage » (distance yeux-bouche = 1). aire : surface de référence.
export const POILS = {
  cheveux: { nombre: 26000, aire: 9, longueur: 0.17, epaisseur: 0.005, leve: 0.75, desordre: 0.55, courbe: 0.5 },
  barbe: { nombre: 17000, aire: 4, longueur: 0.075, epaisseur: 0.0036, leve: 0.6, desordre: 0.6, courbe: 0.6 },
  sourcils: { nombre: 1300, aire: 0.2, longueur: 0.13, epaisseur: 0.0042, leve: 0.22, desordre: 0.35, courbe: 0.3 },
};
export const PERSONNAGES = {
  // tenue : 'armure' (défaut) ou 'toile' (col de manteau) ; casque : radio sur les oreilles.
  // cheveux, barbe : réglages de POILS propres à ce personnage.
  kael: {},
  ilse: { tenue: 'toile', casque: false, cheveux: { longueur: 0.5, leve: 0.12, desordre: 0.16, courbe: 0.3, epaisseur: 0.0045 } },
  maren: { tenue: 'toile', casque: false, cheveux: { longueur: 0.1, desordre: 0.9 } },
  aron: { tenue: 'toile', casque: true, cheveux: { longueur: 0.42, leve: 0.3, desordre: 0.5 }, barbe: { longueur: 0.3, desordre: 0.4, leve: 0.4 } },
  hesse: { tenue: 'toile', casque: false, cheveux: { longueur: 0.55, leve: 0.1, desordre: 0.1, courbe: 0.3 } },
  orvel: { tenue: 'toile', casque: false, barbe: { longueur: 0.34, desordre: 0.45, leve: 0.4 } },
  vasko: { tenue: 'toile', casque: false },
  rhea: { tenue: 'armure', casque: true, cheveux: { longueur: 0.3, leve: 0.35, desordre: 0.3 } },
};
