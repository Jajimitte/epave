// Ceux qu'on cherche : quelqu'un de coincé dans une épave, qu'on envoie vers son vaisseau et qu'on retrouve à la station.
// Le souvenir est un lien du comptoir (« rocher:sauve », data/equipages.js). Module pur.
//
// - souvenirIci(epave, etat) -> { s, caisse } : l'affaire que quelqu'un cherche, et dans quelle caisse elle est, ou null ;
//   aRendre(etat) : y en a-t-il une qu'Odile n'a pas encore vue.
// - rescapeIci(graine, etat) -> qui attend dans cette épave, ou '' ; toujours la même réponse tant qu'il n'est pas sauvé.
// - avecSauves(habite, etat) -> la station, avec eux à la cantine.
// - sauves(etat) -> ceux qu'on a ramenés ; ils mangent à la cantine de la station.
import { RESCAPES, GENS } from '../data/equipages.js';
import { SOUVENIRS } from '../data/souvenirs.js';
import { SCHEMAS } from '../data/schemas.js';
import { TROUVAILLES, CHANCE } from '../data/trouvailles.js';
import { lie } from './comptoir.js';
import { enregistrerSource } from './modificateurs.js';
import { destinDe } from './visiereDestins.js';
import { deriver } from './alea.js';

export const sauves = (etat, chez = '') => RESCAPES.filter((q) => lie(etat, `${q}:sauve`) && (!chez || (GENS[q].chez || 'carene') === chez));
// Ceux qu'on a ramenés sont rentrés chacun à sa station : à la cantine de la Carène, ou à leur place dans les autres (data/stations.js).
export function avecSauves(habite, etat) {
  const la = habite.station && etat ? sauves(etat, habite.id) : []; if (la.length && habite.plan) return { ...habite, retrouves: la };
  return la.length ? { ...habite, retrouves: la, salles: habite.salles.map((s) => (s.t === 'Q' ? { ...s, gens: [...s.gens, ...la] } : s)) } : habite;
}
export function rescapeIci(graine, etat) {
  const note = etat?.expedition?.epaves?.[String(graine)]?.r; if (note !== undefined) return note && !lie(etat, note) ? note : ''; // on y est déjà entré : c'est lui, et personne d'autre
  if (deriver(graine, 131) % 3) return '';
  const r = deriver(graine, 132) % RESCAPES.length; for (let i = 0; i < RESCAPES.length; i++) { const q = RESCAPES[(r + i) % RESCAPES.length]; if (!lie(etat, q)) return q; } return '';
}
// Deux épaves sur trois, quand personne n'y attend ; la première qu'on n'a pas encore, à partir d'un rang tiré de l'épave.
export function souvenirIci(epave, etat) {
  const g = epave.graine, caisses = epave.segments.flatMap((x) => x.caisses); if (epave.habite || epave.rescape || !caisses.length || deriver(g, 133) % 3 === 0) return null;
  const n = SOUVENIRS.length, r = deriver(g, 134) % n, s = Array.from({ length: n }, (_, i) => SOUVENIRS[(r + i) % n]).find((x) => !lie(etat, `${x.id}:trouve`));
  return s ? { s, caisse: caisses[deriver(g, 135) % caisses.length].id } : null;
}
// Un plan d'atelier (data/schemas.js) : une épave sur quatre, celles où il n'y a ni quelqu'un ni une affaire à rendre, puis au hasard.
export function schemaIci(epave, etat) {
  const g = epave.graine, caisses = epave.segments.flatMap((x) => x.caisses); if (epave.habite || !caisses.length || deriver(g, 136) % 5 > 1) return null;
  const n = SCHEMAS.length, r = deriver(g, 137) % n, s = Array.from({ length: n }, (_, i) => SCHEMAS[(r + i) % n]).find((x) => !lie(etat, `${x.id}:trouve`));
  return s ? { s, caisse: caisses[deriver(g, 138) % caisses.length].id } : null;
}
// Une trouvaille dans cette caisse (data/trouvailles.js), ou null.
export function trouvailleIci(epave, caisse) {
  const a = deriver(caisse.graine ?? epave.graine, 139); if (epave.habite || (a % 1000) / 1000 >= CHANCE) return null;
  const sorte = epave.segments.find((x) => x.caisses.some((c) => c.id === caisse.id))?.sorte, d = destinDe(epave), l = TROUVAILLES.filter((q) => (q.destin ? q.destin === d : q.salles.includes(sorte)));
  return l.length ? l[deriver(a, 1) % l.length] : null;
}
// Ce qu'apportent les plans qu'on a fait monter.
let cle = null, total = null;
enregistrerSource('schemas', (etat) => {
  const faits = SCHEMAS.filter((s) => lie(etat, `${s.id}-fait`)), k = faits.map((s) => s.id).join(); if (k === cle) return total;
  cle = k; total = faits.length ? {} : null; for (const s of faits) for (const [id, v] of Object.entries(s.bonus)) total[id] = (total[id] || 0) + v; return total;
});
export const enPoche = (etat) => SOUVENIRS.filter((s) => lie(etat, `${s.id}:trouve`) && !lie(etat, `rendu-${s.id}`)); // trouvées, pas encore rendues
export const aRendre = (etat) => enPoche(etat).some((s) => !s.pour); // pour : rendu à quelqu'un d'autre, qui le demande lui-même (data/stations.js)
