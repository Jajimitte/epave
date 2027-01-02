// Ceux qu'on cherche : quelqu'un de coincé dans une épave, qu'on envoie vers son vaisseau et qu'on retrouve à la station.
// Le souvenir est un lien du comptoir (« rocher:sauve », data/equipages.js). Module pur.
//
// - rescapeIci(graine, etat) -> qui attend dans cette épave, ou '' ; toujours la même réponse tant qu'il n'est pas sauvé.
// - avecSauves(habite, etat) -> la station, avec eux à la cantine.
// - sauves(etat) -> ceux qu'on a ramenés ; ils mangent à la cantine de la station.
import { RESCAPES } from '../data/equipages.js';
import { lie } from './comptoir.js';
import { deriver } from './alea.js';

export const sauves = (etat) => RESCAPES.filter((q) => lie(etat, `${q}:sauve`));
// Ceux qu'on a ramenés sont à table, à la cantine de la station.
export function avecSauves(habite, etat) {
  const la = habite.station && etat ? sauves(etat) : []; return la.length ? { ...habite, retrouves: la, salles: habite.salles.map((s) => (s.t === 'Q' ? { ...s, gens: [...s.gens, ...la] } : s)) } : habite;
}
export function rescapeIci(graine, etat) {
  if (deriver(graine, 131) % 3) return '';
  const q = RESCAPES[deriver(graine, 132) % RESCAPES.length]; return lie(etat, q) ? '' : q;
}
