// Ceux qu'on cherche : quelqu'un de coincé dans une épave, qu'on envoie vers son vaisseau et qu'on retrouve à la station.
// Le souvenir est un lien du comptoir (« rocher:sauve », data/equipages.js). Module pur.
//
// - souvenirIci(epave, etat) -> { s, caisse } : l'affaire que quelqu'un cherche, et dans quelle caisse elle est, ou null ;
//   aRendre(etat) : y en a-t-il une qu'Odile n'a pas encore vue.
// - rescapeIci(graine, etat) -> qui attend dans cette épave, ou '' ; toujours la même réponse tant qu'il n'est pas sauvé.
// - avecSauves(habite, etat) -> la station, avec eux à la cantine.
// - sauves(etat) -> ceux qu'on a ramenés ; ils mangent à la cantine de la station.
import { RESCAPES } from '../data/equipages.js';
import { SOUVENIRS } from '../data/souvenirs.js';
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
// Deux épaves sur trois, quand personne n'y attend ; la première qu'on n'a pas encore, à partir d'un rang tiré de l'épave.
export function souvenirIci(epave, etat) {
  const g = epave.graine, caisses = epave.segments.flatMap((x) => x.caisses); if (epave.habite || epave.rescape || !caisses.length || deriver(g, 133) % 3 === 0) return null;
  const n = SOUVENIRS.length, r = deriver(g, 134) % n, s = Array.from({ length: n }, (_, i) => SOUVENIRS[(r + i) % n]).find((x) => !lie(etat, `${x.id}:trouve`));
  return s ? { s, caisse: caisses[deriver(g, 135) % caisses.length].id } : null;
}
export const enPoche = (etat) => SOUVENIRS.filter((s) => lie(etat, `${s.id}:trouve`) && !lie(etat, `rendu-${s.id}`)); // trouvées, pas encore rendues
export const aRendre = (etat) => enPoche(etat).length > 0;
