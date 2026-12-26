// Le Phare vivant (étape du 21 décembre) : survivants, plans, emplacements, faisceaux et
// journal du Phare. Module pur : aucune dépendance au DOM (les essais Node l'importent).
// Données : data/survivants.js, data/plans.js, data/phareVivant.js. Écran :
// src/phareVivantEcran.js.
//
// Le Phare se reconstruit par l'aventure, jamais librement :
// - un survivant se trouve en faisant l'objectif d'un secteur qui le cache (secteurs.js) : il
//   est alors « à bord » ; au retour au Phare (synchroniser), il est sauvé (fenêtre de
//   sauvetage), puis installé à son emplacement : son service devient utilisable ;
// - un plan se trouve dans l'épave clé d'un secteur : au retour, il apparaît au Phare ; le
//   construire (ressources des réserves) rouvre son emplacement ;
// - chaque gardien abattu rallume un faisceau (éteint, vacillant quand le gardien est repéré,
//   allumé quand il est abattu) ; la fenêtre « Le Phare rallume un faisceau » d'EC reste
//   celle de src/faisceaux.js, le journal du Phare en garde une ligne.
// Tout se déduit des objectifs faits et des gardiens abattus (etat.secteurs, permanents) : une
// chute ne fait rien perdre, une vieille sauvegarde retrouve ses survivants au retour.
//
// État de la partie : etat.phare = {
//   survivants: { id: 'sauve' (fenêtre de sauvetage à montrer) | 'attend' (vue, pas encore
//     installé) | 'installe' },
//   plans: { id: 'trouve' | 'construit' },
//   faisceaux: secteurs dont le faisceau rallumé est noté au journal,
//   journal: [{ le, t }] (les JOURNAL_PHARE_MAX derniers),
//   soins: numéro de l'expédition après laquelle Hesse a préparé son dernier stimpak (-1),
//   recolte: numéro de l'expédition de la dernière récolte de la serre,
//   bocal: greffe gardée par Vasko { offre, garde, vu },
//   quais: épaves légendaires repérées ou ramenées (src/tracteur.js) }.
//
// - phareDepart(), validerPhare(x) : sauvegarde.
// - survivant(id), plan(id), emplacement(id), survivantDeObjectif(o), planDeObjectif(o)
// - etatSurvivant(etat, id) -> 'inconnu' | 'abord' | 'sauve' | 'attend' | 'installe'
// - etatPlan(etat, id) -> 'inconnu' | 'trouve' | 'construit'
// - synchroniser(etat, maintenant) -> { arrivees, plans, faisceaux, recolte } : au Phare
//   seulement (sans expédition en cours) ; sans effet la seconde fois (idempotent).
// - installer(etat, id, maintenant), construirePlan(etat, id, maintenant),
//   troquer(etat, trocId), soigner(etat), remiseChantier(etat, cout)
// - emplacementsEtat(etat), faisceauxEtat(etat), occupant(etat, moduleId), aFaire(etat)
// - noter(etat, texte, maintenant) : une ligne au journal du Phare.

import { SURVIVANTS, TROC, REMISE_MECANIQUE, SOINS } from '../data/survivants.js';
import { PLANS } from '../data/plans.js';
import { EMPLACEMENTS_PHARE, JOURNAL_PHARE_MAX, TEXTES_PHARE_VIVANT as T } from '../data/phareVivant.js';
import { CONSOMMABLES } from '../data/heros.js';
import { SECTEURS_LISTE, gardienBattu, gardienRevele } from './secteurs.js';
import { enregistrerSource } from './modificateurs.js';
import { validerQuais, quais } from './tracteur.js'; // RT
import { GREFFES_PAR_ID } from './greffes.js';
import { LEGENDES } from '../data/tracteur.js';
import { BATIMENTS } from '../data/base.js';

export const LISTE_SURVIVANTS = SURVIVANTS;
export const LISTE_PLANS = PLANS;
export const LISTE_EMPLACEMENTS = EMPLACEMENTS_PHARE;
export const survivant = (id) => SURVIVANTS.find((s) => s.id === id) || null;
export const plan = (id) => PLANS.find((p) => p.id === id) || null;
export const emplacement = (id) => EMPLACEMENTS_PHARE.find((e) => e.id === id) || null;
export const survivantDeObjectif = (objId) => SURVIVANTS.find((s) => s.objectif === objId) || null;
export const planDeObjectif = (objId) => PLANS.find((p) => p.objectif === objId) || null;

const remplir = (t, v) => t.replace(/\{(\w+)\}/g, (m, k) => (v[k] ?? m));

// --- Sauvegarde ------------------------------------------------------------------------------
// Bocal de Vasko : offre (greffes rapportées au dernier retour), garde (celle qu'on garde, ou
// null), vu (la fenêtre de choix a été montrée).
const bocalVide = () => ({ offre: [], garde: null, vu: false });
function validerBocal(b) {
  const offre = Array.isArray(b?.offre) ? [...new Set(b.offre.filter((id) => GREFFES_PAR_ID.has(id)))] : [];
  return { offre, garde: offre.includes(b?.garde) ? b.garde : null, vu: b?.vu === true };
}
export function phareDepart() {
  return { survivants: {}, plans: {}, faisceaux: [], journal: [], soins: -1, recolte: 0, quais: {}, bocal: bocalVide() };
}

export function validerPhare(x) {
  const base = phareDepart();
  if (!x || typeof x !== 'object') return base;
  const survivants = {};
  for (const [id, v] of Object.entries(x.survivants || {})) if (survivant(id) && ['sauve', 'attend', 'installe'].includes(v)) survivants[id] = v;
  const plans = {};
  for (const [id, v] of Object.entries(x.plans || {})) {
    if (plan(id) && ['trouve', 'construit'].includes(v)) plans[id] = v;
  }
  const faisceaux = Array.isArray(x.faisceaux)
    ? [...new Set(x.faisceaux.map(Number).filter((s) => SECTEURS_LISTE.some((S) => S.id === s)))].sort((a, b) => a - b) : [];
  const journal = Array.isArray(x.journal)
    ? x.journal.filter((l) => l && typeof l.t === 'string' && l.t.length <= 400).slice(-JOURNAL_PHARE_MAX)
      .map((l) => ({ le: Math.max(0, Math.floor(Number(l.le) || 0)), t: l.t })) : [];
  const entier = (v, d) => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : d);
  return { survivants, plans, faisceaux, journal, soins: Math.max(-1, entier(x.soins, -1)), recolte: Math.max(0, entier(x.recolte, 0)), quais: validerQuais(x.quais), bocal: validerBocal(x.bocal) };
}

const ph = (etat) => etat.phare || (etat.phare = phareDepart());
const objectifFait = (etat, objId) => Boolean(etat?.secteurs?.objectifs?.includes(objId));

export function noter(etat, texte, maintenant = Date.now()) {
  const p = ph(etat);
  p.journal.push({ le: maintenant, t: texte });
  if (p.journal.length > JOURNAL_PHARE_MAX) p.journal.splice(0, p.journal.length - JOURNAL_PHARE_MAX);
}

// --- États -----------------------------------------------------------------------------------
export function etatSurvivant(etat, id) {
  const S = survivant(id);
  if (!S) return 'inconnu';
  const v = etat?.phare?.survivants?.[id];
  if (v) return v;
  return objectifFait(etat, S.objectif) ? 'abord' : 'inconnu';
}

export function etatPlan(etat, id) {
  const P = plan(id);
  if (!P) return 'inconnu';
  const v = etat?.phare?.plans?.[id];
  if (v) return v;
  // Pas encore apparu au Phare (synchroniser le fera au retour) : il est dans la soute.
  return objectifFait(etat, P.objectif) ? 'trouve' : 'inconnu';
}

// Au Phare (aucune expédition en cours) : les survivants à bord arrivent, les plans
// retrouvés apparaissent, les faisceaux rallumés sont notés, la serre donne sa récolte.
// Renvoie ce qui vient d'arriver (listes vides la seconde fois).
export function synchroniser(etat, maintenant = Date.now()) {
  const r = { arrivees: [], plans: [], faisceaux: [], recolte: null };
  if (!etat || etat.expedition) return r;
  const p = ph(etat);
  for (const S of SURVIVANTS) {
    if (p.survivants[S.id] || !objectifFait(etat, S.objectif)) continue;
    p.survivants[S.id] = 'sauve';
    noter(etat, remplir(T.journalArrivee, { arrivee: S.arrivee }), maintenant);
    r.arrivees.push(S.id);
  }
  for (const P of PLANS) {
    if (p.plans[P.id] || !objectifFait(etat, P.objectif)) continue;
    p.plans[P.id] = 'trouve';
    noter(etat, remplir(T.journalPlan, { nom: P.nom }), maintenant);
    r.plans.push(P.id);
  }
  for (const sid of etat.secteurs?.gardiens || []) {
    if (p.faisceaux.includes(sid)) continue;
    const S = SECTEURS_LISTE.find((x) => x.id === sid);
    if (!S) continue;
    p.faisceaux.push(sid);
    p.faisceaux.sort((a, b) => a - b);
    noter(etat, remplir(T.journalFaisceau, { couleur: T.couleursFaisceau[sid] || '', secteur: S.nom }), maintenant);
    r.faisceaux.push(sid);
  }
  // Serre : une récolte par retour (numéro d'expédition), à partir du retour suivant sa construction.
  const serre = PLANS.find((x) => x.recolte && p.plans[x.id] === 'construit');
  const n = Math.max(0, Math.floor(Number(etat.expeditions) || 0));
  if (serre && p.recolte < n) {
    p.recolte = n;
    r.recolte = { ...serre.recolte };
    r.recolte.echantillons += BATIMENTS.find((b) => b.id === 'serre').niveaux[(etat.base?.niveaux?.serre || 1) - 2]?.recolte || 0; // niveau de la serre (base)
    for (const [id, q] of Object.entries(r.recolte)) etat.ressources[id] = (etat.ressources[id] || 0) + q;
  }
  return r;
}

// La fenêtre de sauvetage a été vue : le survivant attend son installation.
export function sauvetageVu(etat, id) {
  const p = ph(etat);
  if (p.survivants[id] === 'sauve') p.survivants[id] = 'attend';
}

export function installer(etat, id, maintenant = Date.now()) {
  const S = survivant(id);
  const p = ph(etat);
  if (!S) return { ok: false, raison: 'inconnu' };
  if (p.survivants[id] === 'installe') return { ok: false, raison: 'deja' };
  if (!['sauve', 'attend'].includes(p.survivants[id])) return { ok: false, raison: 'absent' };
  p.survivants[id] = 'installe';
  noter(etat, remplir(T.journalInstalle, { nom: S.nom, lieu: emplacement(S.emplacement)?.nom.toLowerCase() || '', service: S.service.nom }), maintenant);
  return { ok: true };
}

// Ce qu'il manque dans les réserves pour payer cout : { id: quantité } (vide si rien).
export function manqueReserves(etat, cout) {
  const m = {};
  for (const [id, q] of Object.entries(cout || {})) { const d = q - (etat?.ressources?.[id] ?? 0); if (d > 0) m[id] = d; }
  return m;
}
function payer(etat, cout) { for (const [id, q] of Object.entries(cout)) etat.ressources[id] -= q; }

export function construirePlan(etat, id, maintenant = Date.now()) {
  const P = plan(id);
  if (!P) return { ok: false, raison: 'inconnu' };
  const p = ph(etat);
  if (p.plans[id] === 'construit') return { ok: false, raison: 'deja' };
  if (p.plans[id] !== 'trouve') return { ok: false, raison: 'absent' };
  const manque = manqueReserves(etat, P.cout);
  if (Object.keys(manque).length) return { ok: false, raison: 'manque', manque };
  payer(etat, P.cout);
  p.plans[id] = 'construit';
  if (P.recolte) p.recolte = Math.max(p.recolte, Math.floor(Number(etat.expeditions) || 0)); // première récolte au prochain retour
  noter(etat, P.journal, maintenant);
  return { ok: true };
}

const installe = (etat, id) => etat?.phare?.survivants?.[id] === 'installe';
export const serviceActif = (etat, serviceId) => SURVIVANTS.some((S) => S.service.id === serviceId && installe(etat, S.id));

// Le survivant installé dont le service est accueilli par ce module du Phare, ou null.
export function occupant(etat, moduleId) {
  for (const E of EMPLACEMENTS_PHARE) {
    if (E.module !== moduleId || !E.attend.survivant) continue;
    if (installe(etat, E.attend.survivant)) return survivant(E.attend.survivant);
  }
  return null;
}

// Le survivant prévu pour ce module du Phare, ou null.
export function attenduAu(moduleId) {
  const E = EMPLACEMENTS_PHARE.find((x) => x.module === moduleId && x.attend.survivant);
  return E ? survivant(E.attend.survivant) : null;
}

// --- Services --------------------------------------------------------------------------------
export const LISTE_TROC = TROC;

export function troquer(etat, trocId) {
  const x = TROC.find((t) => t.id === trocId);
  if (!x || !serviceActif(etat, 'troc')) return { ok: false, raison: 'ferme' };
  const manque = manqueReserves(etat, x.donne);
  if (Object.keys(manque).length) return { ok: false, raison: 'manque', manque };
  payer(etat, x.donne);
  for (const [id, q] of Object.entries(x.recoit)) etat.ressources[id] = (etat.ressources[id] || 0) + q;
  return { ok: true };
}

// Soins de Hesse : un stimpak par retour au Phare (numéro d'expédition), contre SOINS.cout.
export function etatSoins(etat) {
  if (!serviceActif(etat, 'soins')) return 'ferme';
  const c = CONSOMMABLES.find((x) => x.id === SOINS.consommable);
  if ((etat.consommables?.[c.id] || 0) >= c.max) return 'plein';
  if (ph(etat).soins >= (Math.floor(Number(etat.expeditions) || 0))) return 'deja';
  return 'pret';
}
export function soigner(etat) {
  const e = etatSoins(etat);
  if (e !== 'pret') return { ok: false, raison: e };
  const manque = manqueReserves(etat, SOINS.cout);
  if (Object.keys(manque).length) return { ok: false, raison: 'manque', manque };
  payer(etat, SOINS.cout);
  etat.consommables[SOINS.consommable] = (etat.consommables[SOINS.consommable] || 0) + 1;
  ph(etat).soins = Math.floor(Number(etat.expeditions) || 0);
  return { ok: true };
}
// Vasko (Labo) : une greffe gardée d'une sortie à l'autre. proposerGreffes au retour (jamais à
// la chute), garderGreffe au Phare (null : aucune ; on peut changer d'avis jusqu'au départ),
// sortirGreffe au départ : rend la greffe gardée (ou null) et vide le bocal.
export const bocal = (etat) => ph(etat).bocal || (ph(etat).bocal = bocalVide());
export function proposerGreffes(etat, liste) {
  if (!serviceActif(etat, 'greffon')) return false;
  ph(etat).bocal = { ...bocalVide(), offre: [...new Set(liste || [])].filter((id) => GREFFES_PAR_ID.has(id)) };
  return ph(etat).bocal.offre.length > 0;
}
export function garderGreffe(etat, id) {
  const b = bocal(etat);
  if (!serviceActif(etat, 'greffon') || (id !== null && !b.offre.includes(id))) return { ok: false };
  b.garde = id; b.vu = true;
  return { ok: true };
}
export function sortirGreffe(etat) {
  const id = bocal(etat).garde;
  ph(etat).bocal = bocalVide();
  return id;
}
export const coutSoins = () => SOINS.cout;

// Mécanique d'Orvel : le coût d'un niveau du Chantier, avec sa remise (arrondie au-dessus).
export function remiseChantier(etat, cout) {
  if (!cout || !serviceActif(etat, 'mecanique')) return cout;
  const k = 1 - REMISE_MECANIQUE / 100;
  return Object.fromEntries(Object.entries(cout).map(([id, q]) => [id, Math.max(1, Math.ceil(q * k))]));
}
export const remiseMecanique = () => REMISE_MECANIQUE;

// --- Emplacements et faisceaux -----------------------------------------------------------------
// Chaque emplacement : { E, etat, survivant, plan } ; etat : 'vide' (attend un survivant pas
// encore trouvé), 'abord' (survivant à bord, en route), 'attente' (survivant au Phare, à
// installer), 'occupe', 'ferme' (attend un plan pas encore trouvé), 'plan' (plan retrouvé, à
// construire), 'rouvert'.
export function emplacementsEtat(etat) {
  return EMPLACEMENTS_PHARE.map((E) => {
    if (E.attend.survivant) {
      const S = survivant(E.attend.survivant);
      const v = etatSurvivant(etat, S.id);
      const e = v === 'installe' ? 'occupe' : v === 'sauve' || v === 'attend' ? 'attente' : v === 'abord' ? 'abord' : 'vide';
      return { E, etat: e, survivant: S, plan: null };
    }
    const P = plan(E.attend.plan);
    const v = etatPlan(etat, P.id);
    const e = v === 'construit' ? 'rouvert' : v === 'trouve' ? 'plan' : 'ferme';
    return { E, etat: e, survivant: null, plan: P };
  });
}
export const occupes = (etat) => emplacementsEtat(etat).filter((x) => x.etat === 'occupe' || x.etat === 'rouvert').length;

// Ce qui attend le joueur au Phare : survivants à installer, plans constructibles retrouvés.
export function aFaire(etat) {
  return emplacementsEtat(etat).filter((x) => x.etat === 'attente' || x.etat === 'plan').length;
}

// Faisceaux du Phare, un par secteur : 'eteint' (gardien vivant et caché), 'vacillant'
// (gardien repéré, pas encore abattu), 'allume' (gardien abattu ; secteur 4 : la Source s'est
// tue, E11).
export function faisceauxEtat(etat) {
  return SECTEURS_LISTE.map((S) => {
    const source = Boolean(S.repaire.source);
    const e = gardienBattu(etat, S.id) ? 'allume' : gardienRevele(etat, S.id) ? 'vacillant' : 'eteint';
    return { sid: S.id, nom: S.nom, couleur: S.couleur, etat: e, source };
  });
}

// --- Modificateurs (source « phare ») : survivants installés, salles rouvertes, épaves à quai. Même objet
// renvoyé tant que rien ne change (modificateurs.js ne recalcule alors rien).
let cleBonus = '', dernierBonus = null;
enregistrerSource('phare', (etat) => {
  const p = etat?.phare;
  if (!p) return null;
  let cle = '';
  for (const S of SURVIVANTS) if (S.bonus && p.survivants[S.id] === 'installe') cle += `s${S.id};`;
  for (const P of PLANS) if (P.bonus && p.plans[P.id] === 'construit') cle += `p${P.id};`;
  for (const D of LEGENDES) if (p.quais?.[D.id] && p.quais[D.id] !== 'vue') cle += `q${D.id};`; // RT : épaves à quai
  if (cle === cleBonus) return dernierBonus;
  cleBonus = cle;
  if (!cle) { dernierBonus = null; return null; }
  const b = {};
  const ajouter = (x) => { for (const [k, v] of Object.entries(x)) b[k] = (b[k] || 0) + v; };
  for (const S of SURVIVANTS) if (S.bonus && p.survivants[S.id] === 'installe') ajouter(S.bonus);
  for (const P of PLANS) if (P.bonus && p.plans[P.id] === 'construit') ajouter(P.bonus);
  for (const D of quais(etat)) ajouter(D.bonus);
  dernierBonus = Object.freeze(b);
  return dernierBonus;
});
