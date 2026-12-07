// Caractéristiques du vaisseau selon les niveaux de ses modules (contrat commun E3/E4/E7a).
// La session du Chantier (E7a) en est propriétaire : à la fusion, garder sa version. Celle-ci
// ne sert qu'à E4 en attendant, avec les valeurs du jeu actuel au niveau 1.
//
// statsVaisseau(etat) -> { coqueMax, bouclierMax, bouclierRecharge, radarPortee,
//   scannerPortee, soute, vitesse, emplacements }
// etat : l'état de la partie (partie.etat) ; son champ vaisseau.niveaux donne les niveaux
// (coque, bouclier, radar, scanner, soute, moteurs : 1 par défaut). bouclierRecharge : points
// de bouclier rendus par seconde (après DEFENSE.delaiRecharge sans dégâts, data/ennemis.js).
// Module pur : aucune dépendance au DOM.

import { RADAR, SCANNER, VAISSEAU } from '../data/galaxies.js';
import { SOUTE } from '../data/regles.js';

export function statsVaisseau(etat) {
  const n = etat?.vaisseau?.niveaux || {};
  const niv = (cle) => Math.max(1, Math.floor(Number(n[cle]) || 1));
  const radar = RADAR.niveaux.find((x) => x.niveau === niv('radar')) || RADAR.niveaux[0];
  return {
    coqueMax: 100 + 25 * (niv('coque') - 1),
    bouclierMax: 50 + 15 * (niv('bouclier') - 1),
    bouclierRecharge: 10 + 2 * (niv('bouclier') - 1),
    radarPortee: radar.portee,
    scannerPortee: SCANNER.rayon * (1 + 0.15 * (niv('scanner') - 1)),
    soute: SOUTE.capaciteDepart + (niv('soute') - 1),
    vitesse: VAISSEAU.vitesseMax * (1 + 0.08 * (niv('moteurs') - 1)),
    emplacements: 2,
  };
}
