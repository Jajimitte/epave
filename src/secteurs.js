// Secteurs et chapitres (étape EC). Module pur : aucune dépendance au DOM (les essais Node
// l'importent directement). Données : data/secteurs.js.
//
// Un « lieu » est une galaxie fixe d'un secteur : principale, repaire (le gardien, ou la
// Source au secteur 4) ou secrète. Sa graine est fixe : genererGalaxie (src/galaxie.js) la
// reconnaît (lieuParGraine) et lui impose nom, taille, particularité, sorties (vers les
// autres galaxies du secteur) et points des objectifs (marquerObjectifs).
//
// État de la partie : etat.secteurs = {
//   depart: id du lieu de départ choisi à la Cartographie,
//   visites: lieux déjà atteints, objectifs: objectifs faits, secrets: secrets connus,
//   gardiens: secteurs dont le gardien est abattu, faisceaux: faisceaux déjà montrés à la base,
//   annonce: null | { record, balises, gardiens } (message de migration, montré une fois) }.
// Le reste se déduit : un secteur est ouvert si c'est le premier ou si le gardien du
// précédent est abattu ; les indices d'un secteur sont ses objectifs faits ; le gardien est
// révélé quand ils atteignent indicesRequis.
//
// - lieu(id), lieuParGraine(g), secteur(id), objectif(id), lieuxDuSecteur(id)
// - sortiesLieu(id) -> [{ type, vers }] : les sorties d'une galaxie du secteur.
// - marquerObjectifs(pois, L, { depart, rayon, graine }) : pose sur des points d'intérêt les
//   objectifs du lieu L (p.objectif = id, type ajusté si besoin), toujours les mêmes.
// - secteursDepart(), validerSecteurs(x), migrerSecteurs(descente)
// - ouvert(etat, s), indices(etat, s), gardienRevele(etat, s), gardienBattu(etat, s),
//   secretConnu(etat, id), verrouSortie(etat, versId) -> null | { raison, n, requis }
// - departsPossibles(etat) -> [ids], lieuDepart(etat) -> lieu, secteurCourant(etat)
// - visiter(etat, id), completer(etat, objId) -> { nouveau, revele, secrets, indices }
//   liberer(etat, s) -> { nouveau, suivant }
// - progression(etat, s) : tout ce qu'affichent la Cartographie et le journal.

import { SECTEURS, CHAPITRES } from '../data/secteurs.js';
import { deriver } from './alea.js';

export const LIEUX_LISTE = [];
const LIEUX = new Map();
const PAR_GRAINE = new Map();
const OBJECTIFS = new Map();
function inscrire(def, genre, s, rang = 0) {
  const L = { ...def, genre, secteur: s.id, rang, objectifs: def.objectifs || [] };
  LIEUX.set(L.id, L); LIEUX_LISTE.push(L);
  PAR_GRAINE.set(L.graine, L);
  for (const o of L.objectifs) OBJECTIFS.set(o.id, { ...o, lieu: L.id, secteur: s.id, indice: o.indice ?? 1 });
}
for (const s of SECTEURS) {
  s.galaxies.forEach((g, k) => inscrire(g, 'principale', s, k));
  inscrire(s.repaire, 'repaire', s);
  s.secrets.forEach((x, k) => inscrire(x, 'secret', s, k));
}

export const SECTEURS_LISTE = SECTEURS;
export const secteur = (id) => SECTEURS.find((s) => s.id === Number(id)) || null;
export const lieu = (id) => LIEUX.get(id) || null;
export const lieuParGraine = (g) => PAR_GRAINE.get(Number(g)) || null;
export const tousObjectifs = () => [...OBJECTIFS.values()];
export const objectif = (id) => OBJECTIFS.get(id) || null;
export const lieuxDuSecteur = (sid) => [...LIEUX.values()].filter((l) => l.secteur === Number(sid));
export const nombreSecteurs = () => SECTEURS.length;

// --- Sorties d'une galaxie du secteur ---------------------------------------------------------
// Principale : vers les autres principales (trous noirs et failles en alternance), vers le
// repaire du gardien (verrouillée tant qu'il n'est pas révélé) et vers ses secrets (porte
// ancienne). Secrète : retour par une porte vers sa galaxie hôte, et les autres principales.
// Repaire : les principales, et l'entrée du secteur suivant (verrouillée tant que le gardien vit).
export function sortiesLieu(id) {
  const L = lieu(id);
  if (!L) return [];
  const S = secteur(L.secteur);
  const principales = S.galaxies.map((g) => g.id);
  const alterne = (k) => (k % 2 ? 'faille' : 'troudenoir');
  const out = [];
  if (L.genre === 'principale') {
    principales.filter((m) => m !== id).forEach((m, k) => out.push({ type: alterne(k + L.rang), vers: m }));
    out.push({ type: 'faille', vers: S.repaire.id });
    for (const x of S.secrets) if (x.hote === id) out.push({ type: 'porte', vers: x.id });
  } else if (L.genre === 'secret') {
    out.push({ type: 'porte', vers: L.hote });
    principales.filter((m) => m !== L.hote).forEach((m, k) => out.push({ type: alterne(k), vers: m }));
  } else if (!L.source) {
    principales.forEach((m, k) => out.push({ type: alterne(k), vers: m }));
    const suivant = secteur(L.secteur + 1);
    if (suivant) out.push({ type: 'faille', vers: suivant.galaxies[0].id });
  }
  return out;
}

// Poids de tirage des points d'intérêt (menace dominante du secteur), ou {}.
export const poidsMenace = (L) => secteur(L?.secteur)?.menace?.poids || {};

// --- Objectifs posés sur les points d'intérêt ----------------------------------------------
const TYPES_POINT = { epave: ['epave'], signal: ['signal'], nid: ['nid'], survivant: ['planete'], debris: ['anomalie', 'planete'] };

// pois : points déjà placés (le nid-mère est pois[0]) ; on choisit, pour chaque objectif, un
// point du bon type, loin du départ, hors de l'amas de départ, écarté des autres objectifs.
// S'il n'y en a pas, on prend un point ordinaire et on change son type (avant que les noms
// ne soient donnés). Toujours les mêmes choix pour une même galaxie.
export function marquerObjectifs(pois, L, { depart, rayon, graine }) {
  if (!L?.objectifs?.length) return;
  const pris = new Set();
  const choisis = [];
  const dDep = (p) => Math.hypot(p.x - depart.x, p.y - depart.y);
  const { min, max } = CHAPITRES.placement;
  const ordinaire = (p) => !['nidmere', 'gardien', 'source'].includes(p.type) && !pris.has(p);
  L.objectifs.forEach((o, k) => {
    if (o.type === 'nidmere') {
      const nm = pois.find((p) => p.type === 'nidmere');
      if (nm) { nm.objectif = o.id; pris.add(nm); }
      return;
    }
    const types = TYPES_POINT[o.type] || ['epave'];
    const dansBande = (p, f = 1) => { const d = dDep(p); return d >= rayon * min * f && d <= rayon * Math.min(1.6, max / f); };
    let cand = pois.filter((p) => ordinaire(p) && types.includes(p.type) && p.amas !== 0 && dansBande(p));
    if (!cand.length) cand = pois.filter((p) => ordinaire(p) && types.includes(p.type) && p.amas !== 0);
    let changer = false;
    if (!cand.length) { cand = pois.filter((p) => ordinaire(p) && p.amas !== 0 && dansBande(p, 0.5)); changer = true; }
    if (!cand.length) { cand = pois.filter((p) => ordinaire(p)); changer = true; }
    if (!cand.length) return;
    // Quelques candidats tirés de la graine ; on garde le plus écarté des objectifs déjà posés.
    let meilleur = null, dm = -1;
    for (let e = 0; e < 10; e++) {
      const p = cand[deriver(graine, 7100 + k, e) % cand.length];
      const m = choisis.length ? Math.min(...choisis.map((q) => Math.hypot(p.x - q.x, p.y - q.y))) : 1;
      if (m > dm) { dm = m; meilleur = p; }
    }
    if (changer) meilleur.type = types[0];
    meilleur.objectif = o.id;
    pris.add(meilleur);
    choisis.push(meilleur);
  });
}

// --- État de la partie --------------------------------------------------------------------
// Les secteurs se libèrent dans l'ordre : un gardien abattu suppose les précédents. Une vieille
// partie peut avoir un trou (balise 10 sans la 5) : on le comble, sans rien retirer.
const sansTrou = (gardiens) => SECTEURS.map((S) => S.id).filter((id) => id <= Math.max(0, ...gardiens));

export function secteursDepart() {
  return { depart: SECTEURS[0].galaxies[0].id, visites: [], objectifs: [], secrets: [], gardiens: [], faisceaux: [], annonce: null };
}

export function validerSecteurs(x) {
  const base = secteursDepart();
  if (!x || typeof x !== 'object') return base;
  const ids = (l, ok) => (Array.isArray(l) ? [...new Set(l.filter(ok))] : []);
  const s = {
    depart: typeof x.depart === 'string' && lieu(x.depart) ? x.depart : base.depart,
    visites: ids(x.visites, (v) => Boolean(lieu(v))),
    objectifs: ids(x.objectifs, (v) => Boolean(objectif(v))),
    secrets: ids(x.secrets, (v) => lieu(v)?.genre === 'secret'),
    gardiens: sansTrou(ids(x.gardiens, (v) => Boolean(secteur(v))).map(Number)),
    faisceaux: ids(x.faisceaux, (v) => Boolean(secteur(v))).map(Number).sort((a, b) => a - b),
    annonce: x.annonce && typeof x.annonce === 'object'
      ? { record: Math.max(1, Math.floor(Number(x.annonce.record) || 1)), gardiens: ids(x.annonce.gardiens, (v) => Boolean(secteur(v))).map(Number), visites: Math.max(0, Math.floor(Number(x.annonce.visites) || 0)) }
      : null,
  };
  return s;
}

// Migration d'une partie d'avant EC (record de palier et balises) : chaque gardien abattu
// (balise 5, 10, 15) libère son secteur ; les galaxies principales et repaires de profondeur
// inférieure ou égale au record sont visitées (départs possibles), sans rien de fait dedans
// (leurs objectifs restent à faire et à toucher). Le message l'explique une fois.
export function migrerSecteurs(descente) {
  const s = secteursDepart();
  const record = Math.max(1, Math.floor(Number(descente?.record) || 1));
  const balises = Array.isArray(descente?.balises) ? descente.balises.map(Number) : [];
  for (const S of SECTEURS) if (balises.includes(S.repaire.profondeur) && !S.repaire.source) s.gardiens.push(S.id);
  s.gardiens = sansTrou(s.gardiens);
  const ouvertM = (sid) => sid === 1 || s.gardiens.includes(sid - 1);
  for (const L of LIEUX.values()) {
    if (L.genre === 'secret' || !ouvertM(L.secteur)) continue;
    if (L.profondeur <= record || s.gardiens.includes(L.secteur)) s.visites.push(L.id);
  }
  // Les faisceaux des gardiens déjà abattus sont allumés d'office (le message les montre).
  s.faisceaux = [...s.gardiens];
  // Départ : l'entrée du secteur le plus loin ouvert.
  const dernier = [...SECTEURS].reverse().find((S) => ouvertM(S.id));
  s.depart = dernier.galaxies[0].id;
  if (record > 1 || balises.length) s.annonce = { record, gardiens: [...s.gardiens], visites: s.visites.length };
  return s;
}

const etatS = (etat) => etat?.secteurs || secteursDepart();
export const ouvert = (etat, sid) => Number(sid) === 1 || etatS(etat).gardiens.includes(Number(sid) - 1);
export const gardienBattu = (etat, sid) => etatS(etat).gardiens.includes(Number(sid));

export function indices(etat, sid) {
  const faits = etatS(etat).objectifs;
  let n = 0;
  for (const id of faits) { const o = objectif(id); if (o?.secteur === Number(sid)) n += o.indice; }
  return n;
}
// Indices qu'on peut trouver dans les galaxies principales (les secrets en ajoutent).
export function indicesDisponibles(sid) {
  const S = secteur(sid);
  return S ? S.galaxies.reduce((n, g) => n + g.objectifs.reduce((m, o) => m + (o.indice ?? 1), 0), 0) : 0;
}
export const gardienRevele = (etat, sid) => gardienBattu(etat, sid) || indices(etat, sid) >= (secteur(sid)?.indicesRequis ?? Infinity);

// Profondeurs couvertes par un secteur (signaux de la Baie).
function plage(sid) {
  const l = lieuxDuSecteur(sid).map((x) => x.profondeur);
  return [Math.min(...l), Math.max(...l)];
}

export function secretConnu(etat, id) {
  const L = lieu(id);
  if (!L || L.genre !== 'secret') return false;
  const s = etatS(etat);
  if (s.secrets.includes(id) || s.visites.includes(id)) return true;
  if (L.revele === 'objectif') return [...OBJECTIFS.values()].some((o) => o.revele === id && s.objectifs.includes(o.id));
  if (L.revele === 'baie') {
    const [a, b] = plage(L.secteur);
    return (etat?.baie?.signaux || []).some((x) => x.profondeur >= a && x.profondeur <= b);
  }
  return false; // porte : connu en y entrant
}

// Peut-on sauter vers ce lieu ? null si oui ; sinon la raison :
// { raison: 'gardien', n, requis } (position inconnue), { raison: 'secret' } (coordonnées
// inconnues), { raison: 'secteur' } (le gardien du secteur garde encore le passage).
export function verrouSortie(etat, versId) {
  const L = lieu(versId);
  if (!L) return null;
  if (!ouvert(etat, L.secteur)) return { raison: 'secteur' };
  if (L.genre === 'repaire' && !gardienRevele(etat, L.secteur)) return { raison: 'gardien', n: indices(etat, L.secteur), requis: secteur(L.secteur).indicesRequis };
  if (L.genre === 'secret' && L.revele !== 'porte' && !secretConnu(etat, versId)) return { raison: 'secret' };
  return null;
}

// Départs possibles : l'entrée de chaque secteur ouvert, et les galaxies déjà visitées des
// secteurs ouverts (repaire et secrets compris).
export function departsPossibles(etat) {
  const s = etatS(etat);
  const l = [];
  for (const S of SECTEURS) {
    if (!ouvert(etat, S.id)) continue;
    for (const L of lieuxDuSecteur(S.id)) if (L.id === S.galaxies[0].id || s.visites.includes(L.id)) l.push(L.id);
  }
  return l;
}
export function lieuDepart(etat) {
  const d = etatS(etat).depart;
  return lieu(departsPossibles(etat).includes(d) ? d : SECTEURS[0].galaxies[0].id);
}

// Secteur en cours : celui de la galaxie de l'expédition, sinon celui du départ choisi.
export function secteurCourant(etat) {
  const L = lieuParGraine(etat?.expedition?.graine);
  return secteur(L ? L.secteur : lieuDepart(etat).secteur);
}

// --- Changements (à appeler dans partie.modifier) ----------------------------------------
export function visiter(etat, id) {
  const L = lieu(id);
  if (!L) return false;
  const s = etat.secteurs || (etat.secteurs = secteursDepart());
  let nouveau = false;
  if (!s.visites.includes(id)) { s.visites.push(id); nouveau = true; }
  if (L.genre === 'secret' && !s.secrets.includes(id)) s.secrets.push(id);
  return nouveau;
}

// Objectif fait : indice compté. Renvoie { nouveau, revele (gardien révélé à l'instant),
// secrets (secrets révélés à l'instant), indices, requis }.
export function completer(etat, objId) {
  const o = objectif(objId);
  const s = etat.secteurs || (etat.secteurs = secteursDepart());
  if (!o || s.objectifs.includes(objId)) return { nouveau: false, revele: false, secrets: [], indices: o ? indices(etat, o.secteur) : 0 };
  const avant = gardienRevele(etat, o.secteur);
  const secretsAvant = secteur(o.secteur).secrets.filter((x) => secretConnu(etat, x.id)).map((x) => x.id);
  s.objectifs.push(objId);
  if (o.revele && !s.secrets.includes(o.revele)) s.secrets.push(o.revele);
  const secrets = secteur(o.secteur).secrets.filter((x) => secretConnu(etat, x.id) && !secretsAvant.includes(x.id)).map((x) => x.id);
  return { nouveau: true, revele: !avant && gardienRevele(etat, o.secteur), secrets, indices: indices(etat, o.secteur), requis: secteur(o.secteur).indicesRequis };
}

// Gardien abattu : le secteur est libéré, le suivant s'ouvre (le faisceau sera montré à la base).
export function liberer(etat, sid) {
  const s = etat.secteurs || (etat.secteurs = secteursDepart());
  if (s.gardiens.includes(Number(sid))) return { nouveau: false, suivant: null };
  s.gardiens.push(Number(sid));
  s.gardiens.sort((a, b) => a - b);
  const suivant = secteur(Number(sid) + 1);
  return { nouveau: true, suivant };
}

// Récompense d'un objectif, multipliée par le secteur (arrondie, au moins 1).
export function recompense(objId) {
  const o = objectif(objId);
  if (!o?.recompense) return {};
  const k = secteur(o.secteur).recompense || 1;
  const r = {};
  for (const [id, q] of Object.entries(o.recompense)) r[id] = id === 'noyaux' || id === 'carburant' ? q : Math.max(1, Math.round(q * k));
  return r;
}

// Tout ce que montrent la Cartographie et le journal de chapitre, pour le secteur sid.
export function progression(etat, sid) {
  const S = secteur(sid);
  const s = etatS(etat);
  const fait = (o) => s.objectifs.includes(o.id);
  const galaxie = (L) => ({
    id: L.id, nom: L.nom, genre: L.genre, x: L.x, y: L.y, recit: L.recit, source: Boolean(L.source),
    visitee: s.visites.includes(L.id),
    objectifs: (L.objectifs || []).map((o) => ({ ...objectif(o.id), fait: fait(o) })),
    faits: (L.objectifs || []).filter(fait).length,
  });
  return {
    secteur: S,
    ouvert: ouvert(etat, sid),
    libere: gardienBattu(etat, sid),
    indices: indices(etat, sid),
    requis: S.indicesRequis,
    disponibles: indicesDisponibles(sid),
    gardienRevele: gardienRevele(etat, sid),
    galaxies: S.galaxies.map((g) => galaxie(lieu(g.id))),
    repaire: { ...galaxie(lieu(S.repaire.id)), revele: gardienRevele(etat, sid) },
    secrets: S.secrets.map((x) => ({ ...galaxie(lieu(x.id)), connu: secretConnu(etat, x.id) })),
  };
}
