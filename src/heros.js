// Le héros (étape E8) : niveau et expérience, voies de compétences, équipement, consommables.
// Module de logique pure (aucun DOM, aucune sauvegarde) : chaque fonction reçoit l'état de la
// partie (partie.etat) ; celles qui le changent le font directement, l'appelant les enveloppe
// dans partie.modifier(...). Chiffres et textes : data/heros.js.
//
// Champ heros de la partie (contrat commun) :
//   { niveau, experience, points, voies: { combat, technique, psi }, equipement: { arme,
//     armure, outil, lampe }, pvMax, possedes: [ids d'équipement] }
//   experience : XP accumulée dans le niveau actuel ; points : points de compétence pas encore
//   dépensés ; voies : rang de chaque voie (points investis) ; pvMax : celui de statsHeros,
//   recopié à chaque changement (lecture rapide pour l'abordage).
// Champ consommables : { stimpak, batterie, kit } (gardés au Phare, emportés en expédition).
//
// API :
// - statsHeros(etat) -> { pvMax, degats, defense, porteeLampe, batteries, vitesse } (base,
//   niveau, équipement, puis bonus en % de modificateurs(etat) : héros, greffes, crises...).
// - Source « heros » des modificateurs : bonusHeros(etat) (passives acquises + équipement),
//   même objet gelé tant que voies et équipement ne changent pas.
// - xpPourNiveau(n), xpAction(etat, genre, detail, profondeur) -> XP d'une action ;
//   ajouterXP(etat, n) -> { gagne, niveaux: [niveaux atteints] }.
// - pointsLibres(etat), depenserPoint(etat, voie) -> { ok, rang, competence } ;
//   competencesAcquises(etat), activesAcquises(etat).
// - objetHeros(id), prixObjet(etat, objet) (remise du Maître artisan), acheterObjet(etat, id)
//   -> { ok, manque } (achat ou fabrication, équipé d'office), equiper(etat, id) -> booléen.
// - fabriquerConsommable(etat, id) -> { ok, manque, plein }, ajouterConsommable(etat, id, n)
//   -> nombre ajouté (borné), utiliserConsommable(etat, id) -> effet ou null, trouvaille(graine)
//   -> id d'un consommable trouvé en fouillant (tiré de la graine) ou null.
// - creerActives(etat) : recharges des compétences actives pour l'abordage (E5) :
//   { liste() -> [{ id, nom, recharge, duree, effet }], utiliser(id, t) -> competence ou null,
//   restant(id, t) -> secondes de recharge, bonus(t) -> { % des actives en cours } }.
// - herosDepart(), validerHeros(h), consommablesDepart(), validerConsommables(c) : sauvegarde.

import { NIVEAUX, XP, BASE_HEROS, VOIES, RANG_MAX_VOIE, EMPLACEMENTS_HEROS, EQUIPEMENT, CONSOMMABLES, CONSOMMABLES_DEPART, TROUVAILLES } from '../data/heros.js';
import { enregistrerSource, modificateurs } from './modificateurs.js';
import { danger } from './profondeur.js';
import { creerAlea, deriver } from './alea.js';

const IDS_VOIES = VOIES.map((v) => v.id);
const IDS_EMPL = EMPLACEMENTS_HEROS.map((e) => e.id);
const PAR_ID = new Map(EQUIPEMENT.map((o) => [o.id, o]));
const DEPART_EQUIP = Object.fromEntries(IDS_EMPL.map((e) => [e, EQUIPEMENT.find((o) => o.emplacement === e).id]));
const entier = (x, d = 0) => (Number.isFinite(Number(x)) ? Math.floor(Number(x)) : d);
const borne = (x, min, max) => Math.min(max, Math.max(min, x));

export const objetHeros = (id) => PAR_ID.get(id) || null;
export const consommable = (id) => CONSOMMABLES.find((c) => c.id === id) || null;

// --- Niveaux -----------------------------------------------------------------------------
export function xpPourNiveau(n) {
  return n >= NIVEAUX.max ? Infinity : Math.round(NIVEAUX.base * n ** NIVEAUX.exposant);
}

const pointsGagnes = (niveau) => (niveau - 1) * NIVEAUX.pointsParNiveau;
const pointsInvestis = (voies) => IDS_VOIES.reduce((s, v) => s + (voies?.[v] || 0), 0);
export function pointsLibres(etat) {
  const h = etat?.heros;
  return h ? Math.max(0, pointsGagnes(h.niveau) - pointsInvestis(h.voies)) : 0;
}

// XP d'une action : genre 'rejeton' | 'sentinelle' | 'nid' | 'minerai' (detail = quantité) |
// 'fouille' (detail = type du point d'intérêt). Multipliée par la menace de la profondeur.
export function xpAction(etat, genre, detail, profondeur = 1) {
  let base = 0;
  if (genre === 'minerai') base = XP.minerai * (Number(detail) || 0);
  else if (genre === 'fouille') base = XP.fouille[detail] ?? XP.fouille.defaut;
  else base = XP[genre] || 0;
  return Math.round(base * danger(Math.max(1, profondeur || 1)).force);
}

// Ajoute de l'XP (bonus « xp » des modificateurs compris) ; plusieurs niveaux d'un coup si
// besoin ; rien au-delà du niveau maximal.
export function ajouterXP(etat, n) {
  const h = etat?.heros;
  const res = { gagne: 0, niveaux: [] };
  if (!h || !(n > 0) || h.niveau >= NIVEAUX.max) return res;
  const bonus = modificateurs(etat).xp || 0;
  res.gagne = Math.max(1, Math.round(n * (1 + bonus / 100)));
  h.experience += res.gagne;
  while (h.niveau < NIVEAUX.max && h.experience >= xpPourNiveau(h.niveau)) {
    h.experience -= xpPourNiveau(h.niveau);
    h.niveau += 1;
    res.niveaux.push(h.niveau);
  }
  if (h.niveau >= NIVEAUX.max) h.experience = 0;
  synchroniser(etat);
  return res;
}

// --- Voies ---------------------------------------------------------------------------------
export function competencesAcquises(etat) {
  const voies = etat?.heros?.voies || {};
  const r = [];
  for (const v of VOIES) for (const c of v.competences) if ((voies[v.id] || 0) >= c.rang) r.push({ ...c, voie: v.id });
  return r;
}
export const activesAcquises = (etat) => competencesAcquises(etat).filter((c) => c.active);

export function depenserPoint(etat, voie) {
  const h = etat?.heros;
  const v = VOIES.find((x) => x.id === voie);
  if (!h || !v || pointsLibres(etat) < 1 || h.voies[voie] >= RANG_MAX_VOIE) return { ok: false };
  h.voies[voie] += 1;
  synchroniser(etat);
  return { ok: true, rang: h.voies[voie], competence: v.competences.find((c) => c.rang === h.voies[voie]) || null };
}

// --- Source « heros » des modificateurs ----------------------------------------------------
let cacheBonus = null;
const derniers = { combat: -1, technique: -1, psi: -1, arme: '', armure: '', outil: '', lampe: '' };
export function bonusHeros(etat) {
  const h = etat?.heros;
  if (!h) return null;
  let pareil = cacheBonus !== null;
  for (const v of IDS_VOIES) if (derniers[v] !== h.voies[v]) { pareil = false; derniers[v] = h.voies[v]; }
  for (const e of IDS_EMPL) if (derniers[e] !== h.equipement[e]) { pareil = false; derniers[e] = h.equipement[e]; }
  if (pareil) return cacheBonus;
  const b = {};
  const ajouter = (bonus) => { for (const [k, q] of Object.entries(bonus || {})) b[k] = (b[k] || 0) + q; };
  for (const c of competencesAcquises(etat)) if (!c.active) ajouter(c.bonus);
  for (const e of IDS_EMPL) ajouter(PAR_ID.get(h.equipement[e])?.bonus);
  cacheBonus = Object.freeze(b);
  return cacheBonus;
}
enregistrerSource('heros', bonusHeros);

// --- Statistiques ------------------------------------------------------------------------
const CLES_POURCENT = { pvMax: 'pvHeros', degats: 'degatsHeros', defense: 'defenseHeros', porteeLampe: 'porteeLampe', batteries: 'batteries', vitesse: 'vitesse' };
export function statsHeros(etat, mods = modificateurs(etat)) {
  const h = etat?.heros || herosDepart();
  const B = BASE_HEROS;
  const s = {
    pvMax: B.pvMax + B.pvParNiveau * (h.niveau - 1),
    degats: B.degats + B.degatsParNiveau * (h.niveau - 1),
    defense: B.defense, porteeLampe: B.porteeLampe, batteries: B.batteries, vitesse: B.vitesse,
  };
  for (const e of IDS_EMPL) for (const [k, q] of Object.entries(PAR_ID.get(h.equipement?.[e])?.stats || {})) s[k] += q;
  for (const [k, cle] of Object.entries(CLES_POURCENT)) s[k] *= 1 + (mods[cle] || 0) / 100;
  // Arrondis : entiers, sauf la portée de la lampe (au dixième de mètre).
  return {
    pvMax: Math.max(1, Math.round(s.pvMax)), degats: Math.max(1, Math.round(s.degats)), defense: Math.max(0, Math.round(s.defense)),
    porteeLampe: Math.max(1, Math.round(s.porteeLampe * 10) / 10), batteries: Math.max(1, Math.round(s.batteries)), vitesse: Math.max(10, Math.round(s.vitesse)),
  };
}

// Recopie ce qui se déduit (points libres, pvMax) après un changement.
export function synchroniser(etat) {
  const h = etat?.heros;
  if (!h) return;
  h.points = pointsLibres(etat);
  h.pvMax = statsHeros(etat, bonusHeros(etat) || {}).pvMax; // permanent : sans greffes ni crises
}

// --- Équipement --------------------------------------------------------------------------
export function prixObjet(etat, o) {
  const cout = o?.prix || o?.fabrication;
  if (!cout) return null;
  const remise = Math.min(0, modificateurs(etat).prixAtelier || 0);
  const r = {};
  for (const [k, q] of Object.entries(cout)) r[k] = Math.max(1, Math.ceil(q * (1 + remise / 100)));
  return r;
}
function manque(ressources, cout) {
  const m = {};
  for (const [id, q] of Object.entries(cout || {})) { const d = q - (ressources?.[id] ?? 0); if (d > 0) m[id] = d; }
  return m;
}
export function acheterObjet(etat, id) {
  const o = PAR_ID.get(id);
  const h = etat?.heros;
  if (!o || !h || h.possedes.includes(id)) return { ok: false, manque: null };
  const cout = prixObjet(etat, o);
  if (!cout) return { ok: false, manque: null };
  const m = manque(etat.ressources, cout);
  if (Object.keys(m).length) return { ok: false, manque: m };
  for (const [k, q] of Object.entries(cout)) etat.ressources[k] -= q;
  h.possedes.push(id);
  h.equipement[o.emplacement] = id;
  synchroniser(etat);
  return { ok: true };
}
export function equiper(etat, id) {
  const o = PAR_ID.get(id);
  const h = etat?.heros;
  if (!o || !h || !h.possedes.includes(id) || h.equipement[o.emplacement] === id) return false;
  h.equipement[o.emplacement] = id;
  synchroniser(etat);
  return true;
}

// --- Consommables ------------------------------------------------------------------------
export function ajouterConsommable(etat, id, n = 1) {
  const c = consommable(id);
  if (!c || !etat?.consommables) return 0;
  const avant = etat.consommables[id] || 0;
  etat.consommables[id] = borne(avant + n, 0, c.max);
  return etat.consommables[id] - avant;
}
export function fabriquerConsommable(etat, id) {
  const c = consommable(id);
  if (!c || !etat?.consommables) return { ok: false, manque: null };
  if ((etat.consommables[id] || 0) >= c.max) return { ok: false, manque: null, plein: true };
  const cout = prixObjet(etat, c);
  const m = manque(etat.ressources, cout);
  if (Object.keys(m).length) return { ok: false, manque: m };
  for (const [k, q] of Object.entries(cout)) etat.ressources[k] -= q;
  ajouterConsommable(etat, id, 1);
  return { ok: true, n: etat.consommables[id] };
}
// Retire un consommable du stock et renvoie son effet ({ soin } | { batterie } | { coque }),
// ou null s'il n'en reste pas. L'appelant applique l'effet (abordage : E5 ; coque : expédition).
export function utiliserConsommable(etat, id) {
  const c = consommable(id);
  if (!c || !(etat?.consommables?.[id] > 0)) return null;
  etat.consommables[id] -= 1;
  return c.effet;
}
export function trouvaille(graine) {
  const a = creerAlea(deriver(graine >>> 0, 7701));
  if (a() >= TROUVAILLES.chance) return null;
  const poids = Object.entries(TROUVAILLES.poids);
  let t = a() * poids.reduce((s, [, p]) => s + p, 0);
  for (const [id, p] of poids) { t -= p; if (t < 0) return id; }
  return poids[0][0];
}

// --- Compétences actives (abordage) --------------------------------------------------------
// t : temps en secondes (horloge de l'abordage). Une active utilisée donne ses bonus pendant
// duree secondes, puis se recharge (recharge secondes, comptées dès l'utilisation).
export function creerActives(etat) {
  const fin = new Map();      // id -> fin de l'effet
  const pret = new Map();     // id -> moment où elle est de nouveau prête
  const liste = () => activesAcquises(etat);
  return {
    liste,
    restant: (id, t) => Math.max(0, (pret.get(id) ?? -Infinity) - t),
    utiliser(id, t) {
      const c = liste().find((x) => x.id === id);
      if (!c || (pret.get(id) ?? -Infinity) > t) return null;
      fin.set(id, t + c.duree);
      pret.set(id, t + c.recharge);
      return c;
    },
    enCours: (id, t) => (fin.get(id) ?? -Infinity) > t,
    bonus(t) {
      const b = {};
      for (const c of liste()) if ((fin.get(c.id) ?? -Infinity) > t) for (const [k, q] of Object.entries(c.bonus || {})) b[k] = (b[k] || 0) + q;
      return b;
    },
  };
}

// --- Sauvegarde --------------------------------------------------------------------------
export function herosDepart() {
  const voies = Object.fromEntries(IDS_VOIES.map((v) => [v, 0]));
  return { niveau: 1, experience: 0, points: 0, voies, equipement: { ...DEPART_EQUIP }, pvMax: BASE_HEROS.pvMax, possedes: Object.values(DEPART_EQUIP) };
}

// Champ heros propre (sauvegarde abîmée, ancienne ou absente) : niveau 1 à max, XP sous le
// seuil du niveau, voies de 0 à RANG_MAX_VOIE sans dépasser les points gagnés, équipement
// possédé et à sa place, objets de départ toujours possédés.
export function validerHeros(h) {
  const d = herosDepart();
  if (!h || typeof h !== 'object') return d;
  const niveau = borne(entier(h.niveau, 1), 1, NIVEAUX.max);
  const experience = niveau >= NIVEAUX.max ? 0 : borne(entier(h.experience, 0), 0, xpPourNiveau(niveau) - 1);
  let reste = pointsGagnes(niveau);
  const voies = {};
  for (const v of IDS_VOIES) { voies[v] = Math.min(reste, borne(entier(h.voies?.[v], 0), 0, RANG_MAX_VOIE)); reste -= voies[v]; }
  const possedes = [...d.possedes];
  if (Array.isArray(h.possedes)) for (const id of h.possedes) if (PAR_ID.has(id) && !possedes.includes(id)) possedes.push(id);
  const equipement = {};
  for (const e of IDS_EMPL) {
    const id = h.equipement?.[e];
    equipement[e] = PAR_ID.get(id)?.emplacement === e && possedes.includes(id) ? id : DEPART_EQUIP[e];
  }
  const r = { niveau, experience, points: 0, voies, equipement, pvMax: 0, possedes };
  synchroniser({ heros: r });
  return r;
}

export const consommablesDepart = () => ({ ...CONSOMMABLES_DEPART });
export function validerConsommables(c) {
  const r = {};
  for (const x of CONSOMMABLES) r[x.id] = c && typeof c === 'object' ? borne(entier(c[x.id], 0), 0, x.max) : CONSOMMABLES_DEPART[x.id] || 0;
  return r;
}
