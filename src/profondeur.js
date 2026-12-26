// Profondeur, sauts et balises (étape E3). Module pur : aucune dépendance au DOM.
//
// - profondeurMax() -> 20 : la seule limite que le saut consulte (une sortie ne mène jamais
//   au-delà ; au palier max, la galaxie de la Source n'a aucune sortie).
// - palier(p) -> la ligne de PALIERS qui s'applique à la profondeur p (effets modestes :
//   butin, contamination, nids, tailles des galaxies).
// - danger(p) -> { profondeur, palier, nombre, force } : multiplicateurs du nombre et de la
//   force des ennemis (1 au palier 1), lus par le combat (src/combat.js).
// - estGardien(p), estSource(p) : paliers 5, 10, 15 et palier 20.
// - coutSaut(type) -> { carburant, donnees? } ; manqueSaut(type, { carburant, donnees })
//   -> [{ id, manque }] (vide si l'on peut payer).
// - descente(etat) -> { record, balises: [...] } ; departsPossibles(etat) -> [1, balises...] ;
//   profondeurDepart(etat) -> le départ choisi à la Cartographie s'il est encore permis, sinon 1.

import { DESCENTE, COUT_SAUT, PALIERS, DANGER } from '../data/profondeur.js';

export function profondeurMax() {
  return DESCENTE.max;
}

export function palier(p) {
  let choisi = PALIERS[0];
  for (const l of PALIERS) if (p >= l.de) choisi = l;
  return choisi;
}

// La boucle du coeur (src/coeur.js) durcit toutes les profondeurs.
let kForce = 1, kNombre = 1;
export function reglerBoucle(force = 1, nombre = 1) { kForce = force; kNombre = nombre; }

export function danger(p) {
  const n = Math.max(1, Math.min(profondeurMax(), Math.floor(Number(p) || 1)));
  const l = palier(n);
  return {
    profondeur: n,
    palier: l.nom,
    nombre: l.danger.nombre * kNombre,
    force: Math.round(l.danger.force * (1 + DANGER.forceParProfondeur * (n - l.de)) * kForce * 1000) / 1000,
  };
}

export const estGardien = (p) => DESCENTE.gardiens.includes(p);
export const estSource = (p) => p === DESCENTE.source;
export const paliersGardiens = () => [...DESCENTE.gardiens];

export function coutSaut(type) {
  return { ...(COUT_SAUT[type] || COUT_SAUT.troudenoir) };
}

export function manqueSaut(type, dispo) {
  const cout = coutSaut(type);
  const manques = [];
  for (const [id, q] of Object.entries(cout)) {
    const a = Math.max(0, Math.floor(dispo[id] || 0));
    if (a < q) manques.push({ id, manque: q - a });
  }
  return manques;
}

export function descente(etat) {
  const d = etat?.descente;
  return { record: d?.record || 1, balises: Array.isArray(d?.balises) ? d.balises : [] };
}

export function departsPossibles(etat) {
  return [1, ...descente(etat).balises.filter((b) => b > 1).sort((a, b) => a - b)];
}

export function profondeurDepart(etat) {
  const d = Math.floor(Number(etat?.depart) || 1);
  return departsPossibles(etat).includes(d) ? d : 1;
}
