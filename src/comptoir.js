// La vie du comptoir : fréquentation (de 0 à 1) et visiteurs. Module pur (aucun DOM).
// Données : data/comptoir.js ; écran : src/baseEcran.js.
//
// État de la partie : etat.comptoir = { visiteurs: [{ id, place }], faits: { id: numéro de
// l'expédition après laquelle on lui a répondu }, tour: numéro de la dernière expédition après
// laquelle quelqu'un est venu, liens: { 'sujet:réponse': numéro de l'expédition } }. Un visiteur attend sa réponse aussi longtemps qu'il faut.

import { FREQUENTATION, VISITES, VISITEURS_MAX, TEXTES_COMPTOIR as T } from '../data/comptoir.js';
import { RENCONTRES } from '../data/rencontres.js'; // la suite des équipages croisés
import { GENS } from '../data/equipages.js';
import { BATIMENTS } from '../data/base.js';
import { niveau } from './base.js';
import { boucle, eclos } from './coeur.js';
import { deriver } from './alea.js';
import { manqueReserves, noter } from './phareVivant.js';
import { SOUVENIRS } from '../data/souvenirs.js';
import { SCHEMAS } from '../data/schemas.js';
import { TROUVAILLES } from '../data/trouvailles.js';

export const PLACES_VISITEURS = 4;
export const visite = (id) => VISITES.find((v) => v.id === id) || RENCONTRES.find((v) => v.id === id) || null;
export const comptoirDepart = () => ({ visiteurs: [], faits: {}, tour: 0, liens: {} });

// --- Ce qu'on a répondu aux gens croisés : 'sujet:réponse', une réponse par sujet ------------------------
const LIENS = new Set([...Object.values(GENS).flatMap((G) => Object.values(G.n).flatMap((n) => n.choix)), ...RENCONTRES.flatMap((v) => v.choix)].map((c) => c.lien).filter(Boolean).concat([...SOUVENIRS, ...SCHEMAS].map((s) => `${s.id}:trouve`), TROUVAILLES.map((s) => `chose-${s.id}:vu`)));
const sujet = (l) => l.split(':')[0];
// Lié à une réponse précise ('ade:oui') ou au sujet, quelle que soit la réponse ('ade').
export const lie = (etat, l) => { const m = etat?.comptoir?.liens || {}; return l.includes(':') ? m[l] !== undefined : Object.keys(m).some((k) => sujet(k) === l); };
export function lier(etat, l) {
  if (!LIENS.has(l)) return false;
  const m = cp(etat).liens ||= {};
  for (const k of Object.keys(m)) if (sujet(k) === sujet(l) && k !== l) delete m[k]; // la dernière réponse l'emporte
  m[l] ??= sorties(etat); return true;
}
export function validerComptoir(x) {
  const r = comptoirDepart(), pris = new Set();
  for (const v of Array.isArray(x?.visiteurs) ? x.visiteurs : []) {
    const place = Math.floor(Number(v?.place));
    if (visite(v?.id) && !r.visiteurs.some((w) => w.id === v.id) && place >= 0 && place < PLACES_VISITEURS && !pris.has(place) && r.visiteurs.length < VISITEURS_MAX) { r.visiteurs.push({ id: v.id, place }); pris.add(place); }
  }
  for (const [id, n] of Object.entries(x?.faits || {})) if (visite(id)) r.faits[id] = Math.max(0, Math.floor(Number(n) || 0));
  for (const [l, n] of Object.entries(x?.liens || {})) if (LIENS.has(l)) r.liens[l] = Math.max(0, Math.floor(Number(n) || 0));
  r.tour = Math.max(0, Math.floor(Number(x?.tour) || 0));
  return r;
}
const cp = (etat) => etat.comptoir || (etat.comptoir = comptoirDepart());
const sorties = (etat) => Math.max(0, Math.floor(Number(etat?.expeditions) || 0));

const INSTALLES = ['tardive:quai', 'familles:ici', 'familles:faille', 'cadence:veille']; // ceux qui sont restés font vivre l'endroit
export function frequentation(etat) {
  const compte = {
    expeditions: sorties(etat), niveaux: BATIMENTS.reduce((s, b) => s + niveau(etat, b.id), 0),
    survivants: Object.values(etat?.phare?.survivants || {}).length + INSTALLES.filter((l) => lie(etat, l)).length, gardiens: etat?.coeur?.boucle ? 4 : etat?.secteurs?.gardiens?.length || 0,
  };
  let f = 0;
  for (const [k, [poids, plein]] of Object.entries(FREQUENTATION)) f += poids * Math.min(1, compte[k] / plein);
  return Math.min(1, f);
}
export const palierFrequentation = (etat) => T.paliers[Math.min(T.paliers.length - 1, Math.floor(frequentation(etat) * T.paliers.length))];

// Au retour d'une expédition : quelqu'un se présente. Idempotent (une fois par expédition).
export function accueillir(etat) {
  const n = sorties(etat), c = cp(etat);
  if (etat.expedition || n < 1 || c.tour >= n) return null;
  c.tour = n;
  if (c.visiteurs.length >= VISITEURS_MAX) return null;
  const f = frequentation(etat), b = boucle(etat);
  const l = VISITES.filter((v) => f >= v.min && b >= v.boucle[0] && b <= v.boucle[1] && !(eclos(etat) && v.une) && !c.visiteurs.some((w) => w.id === v.id)
    && (c.faits[v.id] === undefined || (!v.une && n - c.faits[v.id] > 3)));
  // Quelqu'un qu'on a croisé dehors passe avant les autres ; le plus ancien souvenir d'abord.
  const age = (v) => Math.max(...v.si.map((q) => c.liens?.[q] ?? Infinity));
  const suite = eclos(etat) ? null : RENCONTRES.filter((v) => b >= v.boucle[0] && b <= v.boucle[1] && c.faits[v.id] === undefined && !c.visiteurs.some((w) => w.id === v.id) && v.si.every((q) => lie(etat, q)) && n - age(v) >= (v.apres || 0)).sort((v, w) => age(v) - age(w))[0];
  if (!suite && !l.length) return null;
  const V = suite || l.find((v) => v.une) || l[deriver(7331, n, b) % l.length];
  let place = deriver(7332, n, b) % PLACES_VISITEURS;
  while (c.visiteurs.some((w) => w.place === place)) place = (place + 1) % PLACES_VISITEURS;
  c.visiteurs.push({ id: V.id, place });
  return V;
}

export function repondre(etat, id, k, maintenant = Date.now()) {
  const c = cp(etat), V = visite(id), C = V?.choix[k];
  if (!C || !c.visiteurs.some((w) => w.id === id)) return { ok: false, raison: 'parti' };
  const manque = manqueReserves(etat, C.cout);
  if (Object.keys(manque).length) return { ok: false, raison: 'manque', manque };
  for (const [r, q] of Object.entries(C.cout || {})) etat.ressources[r] -= q;
  for (const [r, q] of Object.entries(C.gain || {})) etat.ressources[r] = (etat.ressources[r] || 0) + q;
  c.visiteurs = c.visiteurs.filter((w) => w.id !== id);
  c.faits[id] = sorties(etat);
  if (C.lien) lier(etat, C.lien);
  noter(etat, T.journal.replace('{titre}', V.titre).replace('{resultat}', C.resultat), maintenant);
  return { ok: true, choix: C };
}
