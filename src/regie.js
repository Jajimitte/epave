// La Régie et ses ordres : un seul à la fois, sans délai ni punition. Module pur (aucun DOM).
// Données : data/regie.js ; écran : src/baseEcran.js (une plaque, et le panneau de la base).
//
// État de la partie : etat.regie = { remplis: ordres remplis, ordre: id, fait: avancement,
// vu: { compte: dernière valeur lue }, dernier: { id: numéro d'ordre auquel il a été reçu } }.
// L'avancement s'ajoute par différence : une boucle qui referme les secteurs ne retire rien.

import { COTES, ORDRES, TEXTES_REGIE as T } from '../data/regie.js';
import { BATIMENTS } from '../data/base.js';
import { JOURNAUX } from '../data/textesAbordage.js';
import { niveau } from './base.js';
import { boucle, eclos } from './coeur.js';
import { manqueReserves, noter } from './phareVivant.js';

const COMPTES = {
  sorties: (e) => Math.max(0, Math.floor(Number(e.expeditions) || 0)),
  niveaux: (e) => BATIMENTS.reduce((s, b) => s + niveau(e, b.id), 0),
  objectifs: (e) => e.secteurs?.objectifs?.length || 0,
  journaux: (e) => e.journaux?.length || 0,
};
const PLEIN = { niveaux: BATIMENTS.length * 3, journaux: JOURNAUX.length, objectifs: Infinity, sorties: Infinity };
const entier = (x) => Math.max(0, Math.floor(Number(x) || 0));
export const ordre = (id) => ORDRES.find((o) => o.id === id) || null;
export const regieDepart = () => ({ remplis: 0, ordre: null, fait: 0, vu: {}, dernier: {} });
export function validerRegie(x) {
  const r = regieDepart(); r.remplis = entier(x?.remplis);
  if (ordre(x?.ordre)) { r.ordre = x.ordre; r.fait = entier(x.fait); }
  for (const k of Object.keys(COMPTES)) if (Number.isFinite(Number(x?.vu?.[k]))) r.vu[k] = entier(x.vu[k]);
  for (const [id, n] of Object.entries(x?.dernier || {})) if (ordre(id)) r.dernier[id] = entier(n);
  return r;
}
const rg = (etat) => etat.regie || (etat.regie = regieDepart());

function possibles(etat, sauf = null) {
  const r = rg(etat), b = boucle(etat);
  return ORDRES.filter((o) => o.id !== sauf && r.remplis >= o.min && b >= o.boucle[0] && b <= o.boucle[1] && (o.genre === 'livrer' || COMPTES[o.compte](etat) + o.n <= PLEIN[o.compte]));
}
// Le plus longtemps oublié d'abord, dans l'ordre de la liste.
function choisir(etat, sauf = null) {
  const r = rg(etat), l = possibles(etat, sauf); if (!l.length) return false;
  const o = l.reduce((a, c) => ((r.dernier[c.id] ?? -1) < (r.dernier[a.id] ?? -1) ? c : a));
  r.ordre = o.id; r.fait = 0; r.dernier[o.id] = Math.max(0, ...Object.values(r.dernier)) + 1; return true;
}

// À la base : reçoit un ordre s'il n'y en a pas, compte ce qui a été fait depuis la dernière fois.
// Renvoie vrai si quelque chose a changé.
export function suivre(etat) {
  const r = rg(etat); let change = false;
  if (!ordre(r.ordre)) change = choisir(etat);
  const o = ordre(r.ordre);
  for (const [k, lire] of Object.entries(COMPTES)) {
    const v = lire(etat), d = v - (r.vu[k] ?? v);
    if (d > 0 && o?.compte === k && r.fait < o.n) r.fait = Math.min(o.n, r.fait + d);
    if (r.vu[k] !== v) { r.vu[k] = v; change = true; }
  }
  return change;
}

export function etatOrdre(etat) {
  const r = rg(etat), o = ordre(r.ordre); if (!o) return null;
  const manque = o.genre === 'livrer' ? manqueReserves(etat, o.cout) : {};
  return { ordre: o, numero: r.remplis + 1, fait: o.genre === 'faire' ? Math.min(o.n, r.fait) : 0, pret: o.genre === 'livrer' ? !Object.keys(manque).length : r.fait >= o.n, manque };
}
export function cote(etat) {
  const n = rg(etat).remplis, k = COTES.findLastIndex((c) => n >= c.seuil), suite = COTES[k + 1] || null;
  return { ...COTES[k], rang: k, suite, reste: suite ? suite.seuil - n : 0 };
}
export function transmettre(etat, maintenant = Date.now()) {
  const e = etatOrdre(etat); if (!e) return { ok: false };
  if (!e.pret) return { ok: false, manque: Object.keys(e.manque).length ? e.manque : undefined };
  const avant = cote(etat).rang, r = rg(etat), o = e.ordre;
  for (const [id, q] of Object.entries(o.cout || {})) etat.ressources[id] -= q;
  for (const [id, q] of Object.entries(o.gain)) etat.ressources[id] = (etat.ressources[id] || 0) + q;
  r.remplis += 1; r.ordre = null; noter(etat, T.journal.replace('{titre}', o.titre), maintenant);
  choisir(etat, o.id) || choisir(etat);
  const c = cote(etat); return { ok: true, ordre: o, promu: c.rang > avant ? c : null };
}
export function changerOrdre(etat) { const r = rg(etat); return { ok: choisir(etat, r.ordre) }; }
export function lettre(etat) {
  if (eclos(etat)) return T.lettreNee;
  const b = boucle(etat); return b ? T.lettresBoucle[Math.min(b, T.lettresBoucle.length - 1)] : T.lettres[Math.min(T.lettres.length - 1, etat.secteurs?.gardiens?.length || 0)];
}
