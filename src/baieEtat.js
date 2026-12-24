// Baie d'expédition (étape E7b) : logique pure, sans DOM. Tout se calcule à partir de l'heure
// de l'appareil (horodatages en ms) et de la graine de chaque sortie : le temps passé jeu
// fermé se rattrape exactement comme le temps passé jeu ouvert, et un rechargement redonne
// le même journal.
//
// État (champ baie de la partie) :
//   { recrues: [recrue], graineCandidats, prochainId, signaux: [{ le, profondeur, nom }] }
//   recrue = { id, nom, genre ('f'|'m'), trait, graine (portrait), sorties, reposJusqua,
//     blesse, sortie: null | sortie, derniere: null | sortie terminée (+ finLe) }
//   sortie = { graine, profondeur, duree ('30m'|'2h'|'8h'), objet (null|'stimpak'|'batterie'|
//     'kit'), departLe, rappelLe (null ou heure du rappel), escorte (true si Rhéa l'accompagne) }
//
// API :
// - baieDepart(graine), validerBaie(b) : sauvegarde.
// - candidats(baie) -> [{ nom, genre, trait, graine }] ; recruter(etat, i) -> { ok, manque, plein }
// - phase(recrue, t) -> 'sortie' | 'rappel' | 'repos' | 'quai' ; finSortie(sortie) -> ms
// - envoyer(etat, id, { profondeur, duree, objet }, t, graine) -> { ok, raison }
// - rappeler(etat, id, t) -> { ok, finLe } : retour en la moitié du temps déjà passé dehors.
// - journal(recrue, sortie, t) -> lignes visibles [{ le, type, texte, gains }] (horodatées)
// - resultat(recrue, sortie, { infirmerie }) -> { butin, blessure, signal, finLe, reposJusqua, objetRendu }
//   infirmerie : l'Infirmerie est construite (repos d'un blessé x BAIE.repos.infirmerie).
// - infirmerieConstruite(etat, t) : les blessés déjà au repos profitent aussitôt de l'Infirmerie
//   (le repos qui leur reste est raccourci d'autant).
// - regler(etat, t) -> retours [{ recrue, butin, blessure, signal, reposJusqua, sortie }] :
//   verse le butin des sorties terminées, pose le repos, note les signaux. À appeler dans
//   partie.modifier ; une sortie n'est réglée qu'une fois (elle passe dans derniere).
// - estimation(recrue, params, etat) -> { risque, signal, butin: { id: quantité }, finLe }

import { creerAlea, deriver } from './alea.js';
import { palier, profondeurMax, descente } from './profondeur.js';
import { ajouterConsommable } from './heros.js';
import { serviceActif } from './phareVivant.js'; // Rhéa
import { BAIE, ESCORTE, TRAITS, OBJETS_BAIE, NOMS_BAIE } from '../data/baie.js';
import { JOURNAL_BAIE } from '../data/journalBaie.js';

const RES = Object.keys(BAIE.valeur);
export const dureeDe = (id) => BAIE.durees.find((d) => d.id === id) || null;
export const traitDe = (id) => TRAITS.find((t) => t.id === id) || TRAITS[0];
export const objetDe = (id) => OBJETS_BAIE.find((o) => o.id === id) || null;
const mult = (x, cle) => (x && Number.isFinite(x[cle]) ? x[cle] : 1);
const entier = (v, d = 0) => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : d);
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

// --- Accords et phrases ----------------------------------------------------------------
export function accorder(texte, recrue, extra = {}) {
  const f = recrue?.genre === 'f';
  const v = { nom: recrue?.nom?.split(' ')[0] || '', e: f ? 'e' : '', il: f ? 'elle' : 'il', Il: f ? 'Elle' : 'Il', ...extra };
  return texte.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
}
export const nomTrait = (recrue) => traitDe(recrue.trait).nom[recrue.genre === 'f' ? 'f' : 'm'];

// --- Départ, validation ---------------------------------------------------------------
export function baieDepart(graine = 1) {
  return { recrues: [], graineCandidats: graine >>> 0 || 1, prochainId: 1, signaux: [] };
}

function validerSortie(s, avecFin = false) {
  if (!s || typeof s !== 'object') return null;
  const d = dureeDe(s.duree);
  const departLe = entier(s.departLe, NaN);
  if (!d || !Number.isFinite(departLe) || departLe < 0) return null;
  const graine = entier(s.graine, 0) >>> 0;
  let rappelLe = s.rappelLe === null || s.rappelLe === undefined ? null : entier(s.rappelLe, NaN);
  if (!Number.isFinite(rappelLe) || rappelLe < departLe || rappelLe >= departLe + d.ms) rappelLe = null;
  const sortie = {
    graine: graine || 1,
    profondeur: borne(entier(s.profondeur, 1), 1, profondeurMax()),
    duree: d.id,
    objet: objetDe(s.objet) ? s.objet : null,
    departLe,
    rappelLe,
    ...(s.escorte === true ? { escorte: true } : {}),
  };
  return avecFin ? { ...sortie, finLe: finSortie(sortie) } : sortie;
}

export function validerBaie(b) {
  const base = baieDepart(entier(b?.graineCandidats, 1));
  if (!b || typeof b !== 'object') return baieDepart(entier(Math.random() * 2 ** 32, 1));
  const vus = new Set();
  const recrues = (Array.isArray(b.recrues) ? b.recrues : []).filter((r) => r && typeof r === 'object'
    && typeof r.nom === 'string' && /^r\d{1,6}$/.test(r.id) && !vus.has(r.id) && vus.add(r.id)).slice(0, BAIE.max).map((r) => ({
    id: r.id,
    nom: r.nom.slice(0, 40),
    genre: r.genre === 'f' ? 'f' : 'm',
    trait: TRAITS.some((t) => t.id === r.trait) ? r.trait : TRAITS[0].id,
    graine: entier(r.graine, 1) >>> 0,
    sorties: Math.max(0, entier(r.sorties)),
    reposJusqua: Math.max(0, entier(r.reposJusqua)),
    blesse: Boolean(r.blesse),
    sortie: validerSortie(r.sortie),
    derniere: validerSortie(r.derniere, true),
  }));
  const signaux = (Array.isArray(b.signaux) ? b.signaux : []).filter((s) => s && Number.isFinite(Number(s.le)))
    .slice(-BAIE.signauxMax).map((s) => ({ le: entier(s.le), profondeur: borne(entier(s.profondeur, 1), 1, profondeurMax()), nom: String(s.nom || '').slice(0, 40) }));
  const max = recrues.reduce((m, r) => Math.max(m, Number(r.id.slice(1))), 0);
  return { recrues, graineCandidats: base.graineCandidats, prochainId: Math.max(max + 1, entier(b.prochainId, 1)), signaux };
}

// --- Recrutement ----------------------------------------------------------------------
export function candidats(baie) {
  const a = creerAlea(deriver(baie.graineCandidats >>> 0, 31));
  const pris = new Set(baie.recrues.map((r) => r.nom.split(' ').at(-1)));
  const prenoms = new Set(baie.recrues.map((r) => r.nom.split(' ')[0])); // un prénom = un visage : jamais deux fois le même
  const familles = NOMS_BAIE.familles.filter((f) => !pris.has(f));
  const traits = [...TRAITS];
  const liste = [];
  for (let i = 0; i < BAIE.candidats; i++) {
    const genre = a() < 0.5 ? 'f' : 'm';
    const famille = familles.splice(Math.floor(a() * familles.length), 1)[0] || NOMS_BAIE.familles[i];
    const trait = traits.splice(Math.floor(a() * traits.length), 1)[0] || TRAITS[0];
    const prenom = a.choisir(NOMS_BAIE[genre].filter((p) => !prenoms.has(p)));
    prenoms.add(prenom);
    liste.push({ nom: `${prenom} ${famille}`, genre, trait: trait.id, graine: deriver(baie.graineCandidats, 77, i) });
  }
  return liste;
}

export const coutRecrutement = (baie) => BAIE.recrutement[Math.min(baie.recrues.length, BAIE.recrutement.length - 1)] || {};

export function recruter(etat, i) {
  const baie = etat?.baie;
  if (!baie) return { ok: false };
  if (baie.recrues.length >= BAIE.max) return { ok: false, plein: true };
  const c = candidats(baie)[i];
  if (!c) return { ok: false };
  const cout = coutRecrutement(baie);
  const manque = {};
  for (const [id, q] of Object.entries(cout)) if ((etat.ressources[id] || 0) < q) manque[id] = q - (etat.ressources[id] || 0);
  if (Object.keys(manque).length) return { ok: false, manque };
  for (const [id, q] of Object.entries(cout)) etat.ressources[id] -= q;
  const recrue = { id: `r${baie.prochainId}`, ...c, sorties: 0, reposJusqua: 0, blesse: false, sortie: null, derniere: null };
  baie.prochainId += 1;
  baie.recrues.push(recrue);
  baie.graineCandidats = deriver(baie.graineCandidats, 101) || 1;
  return { ok: true, recrue };
}

// --- Temps ----------------------------------------------------------------------------
export function finSortie(s) {
  if (s.rappelLe !== null && s.rappelLe !== undefined) return s.rappelLe + Math.round((s.rappelLe - s.departLe) / 2);
  return s.departLe + dureeDe(s.duree).ms;
}

export function phase(recrue, t) {
  if (recrue.sortie) return recrue.sortie.rappelLe !== null ? 'rappel' : 'sortie';
  if (recrue.reposJusqua > t) return 'repos';
  return 'quai';
}

// --- Chances --------------------------------------------------------------------------
function chances(recrue, s) {
  const d = dureeDe(s.duree), tr = traitDe(recrue.trait), ob = objetDe(s.objet), es = s.escorte ? ESCORTE : null; // Rhéa
  const p = s.profondeur;
  const risque = Math.min(BAIE.risque.max, (BAIE.risque.base + BAIE.risque.parProfondeur * (p - 1)) * d.risque * mult(tr, 'risque') * mult(ob, 'risque') * mult(es, 'risque'));
  const signal = Math.min(BAIE.signal.max, (BAIE.signal.base + BAIE.signal.parProfondeur * (p - 1)) * d.signal * mult(tr, 'signal') * mult(ob, 'signal'));
  const points = BAIE.butin.parHeure * (d.ms / 3600000) * d.butin * (1 + BAIE.butin.parProfondeur * (p - 1)) * mult(tr, 'butin') * mult(ob, 'butin') * mult(es, 'butin');
  const k = (p - 1) / Math.max(1, profondeurMax() - 1);
  const parts = RES.map((id) => ({ id, poids: (BAIE.partsHaut[id] * (1 - k) + BAIE.partsBas[id] * k) * (tr.ressources?.[id] || 1) }));
  return { risque, signal, points, parts };
}

// --- Plan d'une sortie (toute la durée prévue, tiré de sa graine) -----------------------
function tirer(a, cat, utilises) {
  const liste = JOURNAL_BAIE[cat] || [];
  const deja = utilises.get(cat) || new Set();
  utilises.set(cat, deja);
  const libres = liste.map((_, i) => i).filter((i) => !deja.has(i));
  const i = libres.length ? libres[Math.floor(a() * libres.length)] : Math.floor(a() * liste.length);
  deja.add(i);
  return liste[i] || '';
}

const caches = new Map();
function plan(recrue, s) {
  const cle = `${recrue.id}|${recrue.trait}|${s.graine}|${s.profondeur}|${s.duree}|${s.objet}|${s.departLe}|${s.escorte ? 1 : 0}`;
  if (caches.has(cle)) return caches.get(cle);
  const a = creerAlea(s.graine >>> 0);
  const d = dureeDe(s.duree);
  const c = chances(recrue, s);
  const n = d.entrees;
  const utilises = new Map();
  // Instants : un par tranche, avec du jeu.
  const temps = Array.from({ length: n }, (_, i) => Math.round(d.ms * (i + 0.2 + a() * 0.6) / (n + 0.25)));
  // Rôles : blessure, signal, objet, une ligne de la région, le reste partagé entre
  // trouvailles (environ 60 %), calme et danger.
  const libres = Array.from({ length: n }, (_, i) => i);
  const prendre = (min = 0) => {
    const c2 = libres.filter((i) => i >= min);
    if (!c2.length) return -1;
    const i = c2[Math.floor(a() * c2.length)];
    libres.splice(libres.indexOf(i), 1);
    return i;
  };
  const roles = new Array(n).fill(null);
  const blessure = a() < c.risque;
  const signal = a() < c.signal;
  if (blessure) roles[prendre(1)] = 'blessure';
  if (signal) roles[prendre()] = 'signal';
  if (s.objet && s.objet !== 'stimpak') { const i = prendre(); if (i >= 0) roles[i] = s.objet; }
  { const i = prendre(); if (i >= 0) roles[i] = 'region'; }
  for (const i of [...libres]) {
    const r = a();
    roles[i] = r < 0.62 ? 'trouvaille' : r < 0.82 ? 'calme' : 'danger';
  }
  let nTrouvailles = roles.filter((r) => r === 'trouvaille').length;
  if (!nTrouvailles) { const i = roles.indexOf('calme') >= 0 ? roles.indexOf('calme') : roles.indexOf('danger'); if (i >= 0) { roles[i] = 'trouvaille'; nTrouvailles = 1; } }
  const region = palier(s.profondeur).nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const extra = { p: s.profondeur };
  let blesse = false;
  const lignes = roles.map((role, i) => {
    let cat = role, gains = null;
    if (role === 'trouvaille') {
      const r = a.pondere(c.parts);
      const part = (c.points / Math.max(1, nTrouvailles)) * (0.6 + 0.8 * a()) * (blesse ? BAIE.butin.apresBlessure : 1);
      gains = { [r.id]: Math.max(1, Math.round(part / BAIE.valeur[r.id])) };
      cat = r.id;
    } else if (role === 'blessure') {
      cat = s.objet === 'stimpak' ? 'blessureSoignee' : 'blessure';
      blesse = true;
    } else if (role === 'region') cat = JOURNAL_BAIE[region] ? region : 'calme';
    return { t: temps[i], type: role, texte: accorder(tirer(a, cat, utilises), recrue, extra), gains };
  });
  const p = {
    lignes,
    depart: accorder(tirer(a, 'depart', utilises), recrue, extra),
    rappel: accorder(tirer(a, 'rappel', utilises), recrue, extra),
    retour: accorder(tirer(a, 'retour', utilises), recrue, extra),
    retourBlesse: accorder(tirer(a, 'retourBlesse', utilises), recrue, extra),
  };
  if (caches.size > 60) caches.clear();
  caches.set(cle, p);
  return p;
}

// Lignes du plan qui ont eu lieu (avant le rappel s'il y en a un).
const coupe = (s) => (s.rappelLe !== null && s.rappelLe !== undefined ? s.rappelLe - s.departLe : Infinity);

export function resultat(recrue, s, { infirmerie = false } = {}) {
  const p = plan(recrue, s);
  const lim = coupe(s);
  const butin = {};
  let blessure = false, signal = false;
  for (const l of p.lignes) {
    if (l.t > lim) continue;
    if (l.gains) for (const [id, q] of Object.entries(l.gains)) butin[id] = (butin[id] || 0) + q;
    if (l.type === 'blessure') blessure = true;
    if (l.type === 'signal') signal = true;
  }
  const finLe = finSortie(s);
  const d = dureeDe(s.duree), tr = traitDe(recrue.trait), ob = objetDe(s.objet);
  const dehors = finLe - s.departLe;
  const repos = blessure
    ? (BAIE.repos.blesseMs + BAIE.repos.blesseParProfondeurMs * s.profondeur) * d.reposBlesse * mult(tr, 'repos') * mult(ob, 'reposBlesse') * (infirmerie ? BAIE.repos.infirmerie : 1)
    : Math.max(BAIE.repos.minMs, dehors * BAIE.repos.fraction) * mult(tr, 'repos');
  return { butin, blessure, signal, finLe, reposJusqua: finLe + Math.round(repos), objetRendu: Boolean(ob?.rendu && !blessure) };
}

export function journal(recrue, s, t) {
  const p = plan(recrue, s);
  const lim = Math.min(coupe(s), t - s.departLe);
  const lignes = [{ le: s.departLe, type: 'depart', texte: p.depart, gains: null }];
  for (const l of p.lignes) if (l.t <= lim) lignes.push({ le: s.departLe + l.t, type: l.type, texte: l.texte, gains: l.gains });
  if (s.rappelLe !== null && s.rappelLe !== undefined && s.rappelLe <= t) lignes.push({ le: s.rappelLe, type: 'rappel', texte: p.rappel, gains: null });
  const finLe = finSortie(s);
  if (finLe <= t) {
    const r = resultat(recrue, s);
    lignes.push({ le: finLe, type: 'retour', texte: r.blessure ? p.retourBlesse : p.retour, gains: r.butin });
  }
  return lignes;
}

// --- Actions --------------------------------------------------------------------------
export function envoyer(etat, id, { profondeur, duree, objet = null }, t, graine) {
  const r = etat?.baie?.recrues.find((x) => x.id === id);
  if (!r) return { ok: false, raison: 'inconnu' };
  const ph = phase(r, t);
  if (ph === 'sortie' || ph === 'rappel') return { ok: false, raison: 'dehors' };
  if (ph === 'repos') return { ok: false, raison: 'repos' };
  const d = dureeDe(duree);
  const p = Math.floor(Number(profondeur));
  if (!d || !(p >= 1 && p <= descente(etat).record)) return { ok: false, raison: 'parametres' };
  if (objet) {
    if (!objetDe(objet)) return { ok: false, raison: 'parametres' };
    if (!(etat.consommables?.[objet] > 0)) return { ok: false, raison: 'objet' };
    etat.consommables[objet] -= 1;
  }
  r.sortie = { graine: (graine >>> 0) || 1, profondeur: p, duree: d.id, objet: objet || null, departLe: t, rappelLe: null, ...(serviceActif(etat, 'escorte') ? { escorte: true } : {}) };
  r.blesse = false;
  return { ok: true };
}

export function rappeler(etat, id, t) {
  const r = etat?.baie?.recrues.find((x) => x.id === id);
  const s = r?.sortie;
  if (!s || s.rappelLe !== null || t >= s.departLe + dureeDe(s.duree).ms || t < s.departLe) return { ok: false };
  s.rappelLe = t;
  return { ok: true, finLe: finSortie(s) };
}

export function regler(etat, t) {
  const retours = [];
  for (const r of etat?.baie?.recrues || []) {
    if (!r.sortie || finSortie(r.sortie) > t) continue;
    const s = r.sortie;
    const res = resultat(r, s, { infirmerie: Boolean(etat.modules?.infirmerie?.construit) });
    for (const [id, q] of Object.entries(res.butin)) etat.ressources[id] = (etat.ressources[id] || 0) + q;
    if (res.objetRendu && etat.consommables) ajouterConsommable(etat, s.objet, 1);
    if (res.signal) {
      etat.baie.signaux.push({ le: res.finLe, profondeur: s.profondeur, nom: r.nom });
      etat.baie.signaux = etat.baie.signaux.slice(-BAIE.signauxMax);
    }
    r.derniere = { ...s, finLe: res.finLe };
    r.sortie = null;
    r.sorties += 1;
    r.blesse = res.blessure;
    r.reposJusqua = res.reposJusqua;
    retours.push({ recrue: r, sortie: r.derniere, ...res });
  }
  return retours;
}

export function infirmerieConstruite(etat, t) {
  for (const r of etat?.baie?.recrues || []) {
    if (r.sortie || !r.blesse || r.reposJusqua <= t) continue;
    r.reposJusqua = t + Math.round((r.reposJusqua - t) * BAIE.repos.infirmerie);
  }
}

export function prochaineFin(etat) {
  let m = Infinity;
  for (const r of etat?.baie?.recrues || []) if (r.sortie) m = Math.min(m, finSortie(r.sortie));
  return m;
}

export function estimation(recrue, { profondeur, duree, objet, escorte = false }, t) {
  const s = { profondeur, duree, objet, escorte, departLe: t, rappelLe: null };
  const c = chances(recrue, s);
  const total = c.parts.reduce((x, p) => x + p.poids, 0);
  const butin = {};
  for (const p of c.parts) {
    const q = Math.round((c.points * p.poids) / total / BAIE.valeur[p.id] * (1 - c.risque * 0.25));
    if (q > 0) butin[p.id] = q;
  }
  return { risque: c.risque, signal: c.signal, butin, finLe: t + dureeDe(duree).ms };
}

export function niveauRisque(r) {
  return BAIE.niveauxRisque.find((n) => r <= n.max) || BAIE.niveauxRisque.at(-1);
}
