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
  // Récupérateurs de la Baie (recrues.py). teinte : couleur du manteau ; bonnet, lunettes, bandeau.
  'r-ilse': { tenue: 'toile', casque: false, teinte: 0x9fb0b4, cheveux: { longueur: 0.5, leve: 0.12, desordre: 0.2 } },
  'r-maren': { tenue: 'toile', casque: false, teinte: 0xc88a5a, lunettes: true, cheveux: { longueur: 0.35, leve: 0.3, desordre: 0.5 } },
  'r-sanna': { tenue: 'armure', casque: true, cheveux: { longueur: 0.5, leve: 0.1, desordre: 0.12 } },
  'r-edda': { tenue: 'toile', casque: false, bandeau: 1, cheveux: { longueur: 0.45, leve: 0.2, desordre: 0.4 } },
  'r-vesna': { tenue: 'toile', casque: true, teinte: 0xa0a878, cheveux: { longueur: 0.12, desordre: 0.7 } },
  'r-tove': { tenue: 'toile', casque: false, bonnet: 0x8a3c2a, cheveux: { longueur: 0.05, leve: 0.1 } },
  'r-halla': { tenue: 'toile', casque: false, teinte: 0xb09a80, cheveux: { longueur: 0.4, leve: 0.25, desordre: 0.4 } },
  'r-runa': { tenue: 'toile', casque: false, lunettes: true, cheveux: { longueur: 0.45, leve: 0.12, desordre: 0.2 } },
  'r-oda': { tenue: 'armure', casque: false, cheveux: { longueur: 0.07, desordre: 1 } },
  'r-yara': { tenue: 'toile', casque: true, teinte: 0xc0a060, cheveux: { longueur: 0.1, desordre: 1 } },
  'r-liv': { tenue: 'toile', casque: false, teinte: 0x8fa0a8 },
  'r-nell': { tenue: 'toile', casque: false, bonnet: 0x4e5b4a, cheveux: { longueur: 0.05, leve: 0.1 } },
  'r-arvo': { tenue: 'toile', casque: false, bonnet: 0x5a5148, cheveux: { longueur: 0.05, leve: 0.1 }, barbe: { longueur: 0.1 } },
  'r-bram': { tenue: 'armure', casque: true, cheveux: { longueur: 0.14 }, barbe: { longueur: 0.3, desordre: 0.5, leve: 0.4 } },
  'r-cassel': { tenue: 'toile', casque: false, teinte: 0x90a090, cheveux: { longueur: 0.06, desordre: 1 }, barbe: { longueur: 0.06, desordre: 0.9 } },
  'r-dag': { tenue: 'toile', casque: false, lunettes: true, teinte: 0xb88a60 },
  'r-evrard': { tenue: 'toile', casque: false, cheveux: { longueur: 0.4, leve: 0.3, desordre: 0.6 }, barbe: { longueur: 0.4, desordre: 0.4, leve: 0.35 } },
  'r-ivo': { tenue: 'toile', casque: true, teinte: 0x9aa4b0, cheveux: { longueur: 0.36, leve: 0.4, desordre: 0.7 } },
  'r-joren': { tenue: 'armure', casque: false, cheveux: { longueur: 0.09, desordre: 1 }, barbe: { longueur: 0.1, desordre: 0.8 } },
  'r-milo': { tenue: 'toile', casque: false, bonnet: 0x9a6a2e, cheveux: { longueur: 0.05, leve: 0.1 } },
  'r-teodor': { tenue: 'toile', casque: false, bandeau: -1, cheveux: { longueur: 0.32, leve: 0.2, desordre: 0.3 }, barbe: { longueur: 0.14 } },
  'r-varen': { tenue: 'armure', casque: true },
  'r-yann': { tenue: 'toile', casque: false, teinte: 0xa89878, cheveux: { longueur: 0.2, leve: 0.6, desordre: 0.6 } },
  'r-osk': { tenue: 'toile', casque: false, lunettes: true, barbe: { longueur: 0.16, desordre: 0.9 } },
  rhea: { tenue: 'armure', casque: true, cheveux: { longueur: 0.3, leve: 0.35, desordre: 0.3 } },
};
