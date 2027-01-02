// Le moteur à la première personne (src/visiere.js) n'est chargé qu'une fois : l'épave, la station et la base se le prêtent.
//
// hotePied() -> l'élément qui le contient ; il passe d'un écran à l'autre (poserPied(ecran)).
// moteurPied(progres) -> Promise de la visière. progres(0..1) : appelé pendant le chargement seulement.
import { el } from './outils.js';

let hote = null, promesse = null;
const oreilles = new Set();

export const hotePied = () => (hote ||= el('div', { class: 'ab-visiere', hidden: true }));
// Le même canvas change de place : ni second chargement, ni second contexte 3D.
export function poserPied(ecran, avant = null) { const h = hotePied(); if (h.parentNode !== ecran) ecran.insertBefore(h, avant); return h; }

export function moteurPied(progres) {
  if (progres) oreilles.add(progres);
  promesse ||= import('./visiere.js').then(({ chargerVisiere }) => chargerVisiere(hotePied(), (k) => { for (const f of oreilles) f(k); }));
  const fini = () => { if (progres) oreilles.delete(progres); };
  promesse.then(fini, () => { fini(); promesse = null; });
  return promesse;
}
