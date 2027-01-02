// La base de la base : quel bâtiment est debout, à quel niveau, sur quel terrain. Module pur
// (aucun DOM). Données : data/base.js ; écran : src/baseEcran.js ; 3D : src/base3d.js.
//
// État de la partie : etat.base = { niveaux: { id: 2 | 3 }, places: { id: terrain } }. Le
// niveau 1 n'est pas noté : c'est « construit », que seuls etat.modules et etat.phare.plans
// disent. Une partie d'avant la base retrouve donc tout, chaque bâtiment à sa place habituelle.

import { BATIMENTS, NIVEAU_BASE_MAX, TERRAINS } from '../data/base.js';
import { MODULES } from '../data/modules.js';
import { enregistrerSource } from './modificateurs.js';
import { occupant, etatPlan, plan, manqueReserves, construirePlan } from './phareVivant.js';

export const batiment = (id) => BATIMENTS.find((b) => b.id === id) || null;
const moduleDe = (id) => MODULES.find((m) => m.id === id) || null;
export const nomBatiment = (id) => (moduleDe(id) || plan(batiment(id)?.plan))?.nom || id;
export const descriptionBatiment = (id) => (moduleDe(id) || plan(batiment(id)?.plan))?.description || '';

export const baseDepart = () => ({ niveaux: {}, places: {} });
export function validerBase(x) {
  const r = baseDepart(), pris = new Set();
  for (const b of BATIMENTS) {
    const n = Math.floor(Number(x?.niveaux?.[b.id]));
    if (n > 1) r.niveaux[b.id] = Math.min(NIVEAU_BASE_MAX, n);
    const t = x?.places?.[b.id];
    if (Number.isInteger(t) && t >= 0 && t < TERRAINS.length && !pris.has(t)) { r.places[b.id] = t; pris.add(t); }
  }
  return r;
}
const ba = (etat) => etat.base || (etat.base = baseDepart());

export function estConstruit(etat, id) {
  const m = moduleDe(id);
  if (m) return Boolean(etat?.modules?.[id]?.construit || (!m.constructible && occupant(etat, id)));
  const b = batiment(id);
  return Boolean(b?.plan) && etatPlan(etat, b.plan) === 'construit';
}
export const niveau = (etat, id) => (estConstruit(etat, id) ? etat.base?.niveaux?.[id] || 1 : 0);

// Terrain de chaque bâtiment debout : le sien, sinon sa place habituelle, sinon le premier libre.
export function places(etat) {
  const r = {}, pris = new Set(), reste = [];
  for (const b of BATIMENTS) {
    if (!estConstruit(etat, b.id)) continue;
    const t = etat.base?.places?.[b.id];
    if (Number.isInteger(t) && !pris.has(t)) { r[b.id] = t; pris.add(t); } else reste.push(b);
  }
  for (const b of reste) {
    const t = !pris.has(b.terrain) ? b.terrain : TERRAINS.findIndex((_, k) => !pris.has(k));
    r[b.id] = t; pris.add(t);
  }
  return r;
}
// Un bâtiment posé ne bouge plus tout seul quand un autre arrive.
function fixer(etat) { ba(etat).places = places(etat); }

// Coût pour bâtir (null : pas encore possible, il manque un plan ou quelqu'un).
export function coutConstruction(etat, id) {
  if (estConstruit(etat, id)) return null;
  const m = moduleDe(id);
  if (m) return m.constructible ? { noyaux: m.cout } : null;
  return etatPlan(etat, id) === 'trouve' ? plan(id).cout : null;
}
export const manque = manqueReserves;
const payer = (etat, cout) => { for (const [id, q] of Object.entries(cout)) etat.ressources[id] -= q; };

export function batir(etat, id, terrain, maintenant = Date.now()) {
  const cout = coutConstruction(etat, id);
  if (!cout) return { ok: false, raison: 'impossible' };
  const m = manqueReserves(etat, cout);
  if (Object.keys(m).length) return { ok: false, raison: 'manque', manque: m };
  fixer(etat);
  if (!TERRAINS[terrain] || Object.values(etat.base.places).includes(terrain)) return { ok: false, raison: 'occupe' };
  if (moduleDe(id)) { payer(etat, cout); etat.modules[id].construit = true; } else {
    const r = construirePlan(etat, id, maintenant);
    if (!r.ok) return r;
  }
  etat.base.places[id] = terrain;
  return { ok: true };
}

export const prochain = (etat, id) => { const n = niveau(etat, id); return n && n < NIVEAU_BASE_MAX ? batiment(id).niveaux[n - 1] : null; };
export const actuel = (etat, id) => { const n = niveau(etat, id); return n > 1 ? batiment(id).niveaux[n - 2] : null; };
export function ameliorer(etat, id) {
  const p = prochain(etat, id);
  if (!p) return { ok: false, raison: 'max' };
  const m = manqueReserves(etat, p.cout);
  if (Object.keys(m).length) return { ok: false, raison: 'manque', manque: m };
  payer(etat, p.cout);
  ba(etat).niveaux[id] = niveau(etat, id) + 1;
  return { ok: true, niveau: etat.base.niveaux[id] };
}

// Déplacer : vers un terrain libre, ou échange avec le bâtiment qui l'occupe.
export function deplacer(etat, id, terrain) {
  if (!estConstruit(etat, id) || !TERRAINS[terrain]) return { ok: false };
  fixer(etat);
  const P = etat.base.places, autre = Object.keys(P).find((x) => P[x] === terrain);
  if (autre && autre !== id) P[autre] = P[id];
  P[id] = terrain;
  return { ok: true };
}

let cle = '', dernier = null;
enregistrerSource('base', (etat) => {
  if (!etat?.base) return null;
  let c = '';
  for (const b of BATIMENTS) { const n = etat.base.niveaux[b.id]; if (n > 1 && estConstruit(etat, b.id)) c += `${b.id}${n};`; }
  if (c === cle) return dernier;
  cle = c;
  const r = {};
  for (const b of BATIMENTS) for (const [k, v] of Object.entries(actuel(etat, b.id)?.bonus || {})) r[k] = (r[k] || 0) + v;
  return (dernier = c ? Object.freeze(r) : null);
});

// Ce qui est debout, pour qui dessine la base de loin : [[nom du modèle, terrain]].
export const batimentsDebout = (etat) => { const ou = places(etat); return BATIMENTS.filter((b) => ou[b.id] !== undefined).map((b) => [`${b.id}${niveau(etat, b.id)}`, ou[b.id]]); };
