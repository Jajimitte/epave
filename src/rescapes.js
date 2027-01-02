// Ceux qu'on cherche : quelqu'un de coincé dans une épave, qu'on envoie vers son vaisseau et qu'on retrouve à la station.
// Le souvenir est un lien du comptoir (« rocher:sauve », data/equipages.js). Module pur.
//
// - rescapeIci(graine, etat) -> qui attend dans cette épave, ou '' ; toujours la même réponse tant qu'il n'est pas sauvé.
// - sauves(etat) -> ceux qu'on a ramenés ; ils mangent à la cantine de la station.
import { RESCAPES } from '../data/equipages.js';
import { lie } from './comptoir.js';
import { deriver } from './alea.js';

export const sauves = (etat) => RESCAPES.filter((q) => lie(etat, `${q}:sauve`));
export function rescapeIci(graine, etat) {
  if (deriver(graine, 131) % 3) return '';
  const q = RESCAPES[deriver(graine, 132) % RESCAPES.length]; return lie(etat, q) ? '' : q;
}
