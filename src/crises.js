// Crises de campagne (étape E10). Module pur : aucune dépendance au DOM (les essais Node
// l'importent directement). Données : data/crises.js. Interface : src/crisesEcran.js
// (écran de crise, suivi au Phare et dans la console) ; branchement en expédition :
// src/crisesExpedition.js.
//
// État : champ crise de la partie (sauvegarde.js, version 8) :
//   { active: null | A, resolues: [{ id, par: 'remede' | 'sacrifice' }], repitJusqua, epaves }
//   A = { id, depuis (expédition où elle est apparue), vue (écran déjà montré),
//         choix: null | 'remede' | 'attente', attentes (combien de fois mise en attente),
//         jusqua (dernière expédition couverte par l'attente), revenue (attente finie, déjà signalée),
//         quete: null | { graine, genre: 'poi' | 'sortie', i, dest } }
//   repitJusqua : aucune nouvelle crise tant que partie.expeditions <= repitJusqua.
//   epaves : épaves visitées depuis le début de la partie (déclencheur du Passager).
// Une seule crise active à la fois ; chacune n'arrive qu'une fois ; jamais avant la 3e
// expédition ni avant REGLES_CRISES.tempsJeuMinMs de jeu.
//
// API :
// - brancherEtat(fn) : fn() renvoie la partie chargée (crisesEcran.js y met partie.etat).
// - bloque(action, etat?) -> texte ou null. action : 'saut', 'distorsion', 'module:<id>'.
//   (Contrat de la vague 2 : le saut et le Phare l'appellent.)
// - criseDepart(), validerCrise(x) : champ neuf ; champ propre d'une sauvegarde.
// - criseActive(etat) -> { def, a, statut } ou null ; statut : 'nouvelle' (aucun choix),
//   'quete', 'attente' (gêne levée), 'revenue' (attente finie : les trois choix reviennent).
// - geneActive(etat) : la gêne s'applique (crise active, pas en attente).
// - candidate(etat, ctx) -> def qui se déclencherait, sans rien changer ;
//   verifier(etat, { enExpedition, contamination, profondeur }) -> def déclenchée ou null.
//   À appeler dans partie.modifier (change etat.crise), seulement si candidate() répond.
// - choisir(etat, choix, { enExpedition }) -> { ok, raison?, manque?, pertes? } ; choix :
//   'remede' (la quête commence), 'attente' (paie le coût dans les réserves du Phare),
//   'sacrifice' (perte définitive, fin de la crise).
// - prixAttente(etat), apercuSacrifice(etat) : ce que coûteraient l'attente et le sacrifice.
// - choisirCible(etat, g, info) -> cible de quête pour la galaxie g ({ genre, i, x, y }) ou
//   null, enregistrée dans a.quete. info = { x, y (vaisseau), etatPoi(i), nidDetruit(i) }.
// - guerir(etat) -> def : quête réussie, récompense versée aux réserves du Phare.
// - compterEpave(etat).
// La source « crises » des modificateurs (src/modificateurs.js) donne les modificateurs de
// la gêne tant qu'elle s'applique.

import { CRISES, REGLES_CRISES } from '../data/crises.js';
import { MODULES_VAISSEAU, NIVEAU_MAX } from '../data/chantier.js';
import { enregistrerSource } from './modificateurs.js';

const PAR_ID = new Map(CRISES.map((c) => [c.id, c]));
export const definition = (id) => PAR_ID.get(id) || null;

let lireEtat = () => null;
export function brancherEtat(fn) { lireEtat = fn; }

export function criseDepart() {
  return { active: null, resolues: [], repitJusqua: 0, epaves: 0 };
}

const entier = (x, d = 0) => (Number.isFinite(Number(x)) && Number(x) >= 0 ? Math.floor(Number(x)) : d);

export function validerCrise(x) {
  const c = criseDepart();
  if (!x || typeof x !== 'object') return c;
  c.repitJusqua = entier(x.repitJusqua);
  c.epaves = entier(x.epaves);
  if (Array.isArray(x.resolues)) {
    for (const r of x.resolues) {
      if (r && PAR_ID.has(r.id) && !c.resolues.some((q) => q.id === r.id)) c.resolues.push({ id: r.id, par: r.par === 'sacrifice' ? 'sacrifice' : 'remede' });
    }
  }
  const a = x.active;
  if (a && typeof a === 'object' && PAR_ID.has(a.id) && !c.resolues.some((r) => r.id === a.id)) {
    const q = a.quete;
    c.active = {
      id: a.id,
      depuis: entier(a.depuis),
      vue: Boolean(a.vue),
      choix: a.choix === 'remede' || a.choix === 'attente' ? a.choix : null,
      attentes: entier(a.attentes),
      jusqua: entier(a.jusqua),
      revenue: Boolean(a.revenue),
      quete: q && typeof q === 'object' && Number.isInteger(Number(q.graine)) && (q.genre === 'poi' || q.genre === 'sortie') && Number.isInteger(Number(q.i))
        ? { graine: Number(q.graine), genre: q.genre, i: Number(q.i), dest: Number.isInteger(Number(q.dest)) ? Number(q.dest) : null }
        : null,
    };
  }
  return c;
}

const champ = (etat) => (etat && typeof etat === 'object' ? (etat.crise ||= criseDepart()) : null);

export function criseActive(etat = lireEtat()) {
  const a = etat?.crise?.active;
  if (!a) return null;
  const def = PAR_ID.get(a.id);
  if (!def) return null;
  let statut = 'nouvelle';
  if (a.choix === 'remede') statut = 'quete';
  else if (a.choix === 'attente') statut = (etat.expeditions || 0) <= a.jusqua ? 'attente' : 'revenue';
  return { def, a, statut };
}

export function geneActive(etat = lireEtat()) {
  const c = criseActive(etat);
  return Boolean(c && c.statut !== 'attente');
}

export function bloque(action, etat = lireEtat()) {
  const c = criseActive(etat);
  if (!c || c.statut === 'attente') return null;
  return c.def.gene.bloque?.[action] || null;
}

enregistrerSource('crises', (partie) => {
  const c = criseActive(partie);
  return c && c.statut !== 'attente' ? { ...c.def.gene.modificateurs } : null;
});

// --- Déclenchement -----------------------------------------------------------------------

function remplie(def, etat, ctx) {
  const d = def.declencheur;
  switch (d.type) {
    case 'contamination': return Boolean(ctx.enExpedition) && (ctx.contamination || 0) >= d.seuil;
    case 'profondeur': return Boolean(ctx.enExpedition) && (ctx.profondeur || 0) >= d.seuil;
    case 'epaves': return (etat.crise?.epaves || 0) >= d.seuil;
    case 'tempsJeu': return (etat.tempsJeuMs || 0) >= d.seuil * 60000;
    default: return false;
  }
}

export function peutDeclencher(etat) {
  const c = etat?.crise;
  return Boolean(etat) && !c?.active
    && (etat.expeditions || 0) >= REGLES_CRISES.expeditionMin
    && (etat.tempsJeuMs || 0) >= REGLES_CRISES.tempsJeuMinMs
    && (etat.expeditions || 0) > (c?.repitJusqua || 0);
}

// La crise qui se déclencherait maintenant, sans rien changer (pour ne passer par
// partie.modifier, donc par une écriture, que si c'est le cas).
export function candidate(etat, ctx = {}) {
  if (!peutDeclencher(etat)) return null;
  const resolues = etat.crise?.resolues || [];
  for (const def of CRISES) {
    if (resolues.some((r) => r.id === def.id)) continue;
    if (remplie(def, etat, ctx)) return def;
  }
  return null;
}

export function verifier(etat, ctx = {}) {
  const def = candidate(etat, ctx);
  if (!def) return null;
  champ(etat).active = { id: def.id, depuis: etat.expeditions || 0, vue: false, choix: null, attentes: 0, jusqua: 0, revenue: false, quete: null };
  return def;
}

export function compterEpave(etat) {
  const c = champ(etat);
  if (c) c.epaves += 1;
}

// --- Choix -------------------------------------------------------------------------------

export function prixAttente(etat = lireEtat()) {
  const c = criseActive(etat);
  if (!c) return {};
  const k = 1 + REGLES_CRISES.attenteHausse * c.a.attentes;
  return Object.fromEntries(Object.entries(c.def.attente.cout).map(([id, n]) => [id, Math.ceil(n * k)]));
}

export function manqueRessources(ressources, cout) {
  const m = {};
  for (const [id, n] of Object.entries(cout)) {
    const d = n - (ressources?.[id] || 0);
    if (d > 0) m[id] = d;
  }
  return m;
}

// Pertes du sacrifice : [{ genre: 'niveau', id, de, a } | { genre: 'balise', n } |
// { genre: 'ressource', id, n }].
export function apercuSacrifice(etat = lireEtat()) {
  const c = criseActive(etat);
  if (!c) return [];
  const p = c.def.sacrifice.perte;
  const pertes = [];
  const sinon = () => {
    for (const [id, n] of Object.entries(p.sinon || {})) {
      const q = Math.min(n, etat.ressources?.[id] || 0);
      if (q > 0) pertes.push({ genre: 'ressource', id, n: q });
    }
  };
  if (p.niveau) {
    const de = Math.min(NIVEAU_MAX, Math.max(1, Math.floor(Number(etat.vaisseau?.niveaux?.[p.niveau]) || 1)));
    if (de > 1) pertes.push({ genre: 'niveau', id: p.niveau, de, a: de - 1 });
    else sinon();
  } else if (p.balise) {
    const b = etat.descente?.balises || [];
    if (b.length) pertes.push({ genre: 'balise', n: b[b.length - 1] });
    else sinon();
  } else if (p.part) {
    for (const id of p.ressources) {
      const q = Math.floor((etat.ressources?.[id] || 0) * p.part);
      if (q > 0) pertes.push({ genre: 'ressource', id, n: q });
    }
  }
  return pertes;
}

function terminer(etat, par) {
  const c = champ(etat);
  const id = c.active.id;
  c.resolues.push({ id, par });
  c.active = null;
  c.repitJusqua = (etat.expeditions || 0) + REGLES_CRISES.repit;
}

export function choisir(etat, choix, { enExpedition = false } = {}) {
  const c = criseActive(etat);
  if (!c) return { ok: false, raison: 'aucune' };
  const a = c.a;
  if (choix === 'remede') {
    if (a.choix !== 'remede') { a.choix = 'remede'; a.quete = null; a.revenue = false; }
    a.vue = true;
    return { ok: true };
  }
  if (choix === 'attente') {
    if (c.statut === 'attente') return { ok: false, raison: 'deja' };
    const cout = prixAttente(etat);
    const manque = manqueRessources(etat.ressources, cout);
    if (Object.keys(manque).length) return { ok: false, raison: 'manque', manque };
    for (const [id, n] of Object.entries(cout)) etat.ressources[id] -= n;
    a.choix = 'attente';
    a.attentes += 1;
    // Une attente prise en expédition couvre celle en cours.
    a.jusqua = (etat.expeditions || 0) + c.def.attente.expeditions - (enExpedition ? 1 : 0);
    a.quete = null; a.revenue = false; a.vue = true;
    return { ok: true, cout };
  }
  if (choix === 'sacrifice') {
    const pertes = apercuSacrifice(etat);
    for (const p of pertes) {
      if (p.genre === 'niveau') etat.vaisseau.niveaux[p.id] = p.a;
      else if (p.genre === 'ressource') etat.ressources[p.id] = Math.max(0, (etat.ressources[p.id] || 0) - p.n);
      else if (p.genre === 'balise') {
        etat.descente.balises = etat.descente.balises.filter((b) => b !== p.n);
        if (etat.depart === p.n) etat.depart = 1;
      }
    }
    terminer(etat, 'sacrifice');
    return { ok: true, pertes };
  }
  return { ok: false, raison: 'inconnu' };
}

export function guerir(etat) {
  const c = criseActive(etat);
  if (!c) return null;
  for (const [id, n] of Object.entries(c.def.remede.recompense || {})) {
    if (id in (etat.ressources || {})) etat.ressources[id] += n;
  }
  terminer(etat, 'remede');
  return c.def;
}

// --- Quête ------------------------------------------------------------------------------

// Cible de la quête dans la galaxie g : le point (ou la sortie) admissible le plus proche du
// vaisseau. Une cible déjà choisie dans cette galaxie est gardée tant qu'elle reste valable.
export function choisirCible(etat, g, info) {
  const c = criseActive(etat);
  if (!c || c.statut !== 'quete' || !g) return null;
  const a = c.a, Q = c.def.remede.quete;
  const valable = (q) => {
    if (!q || q.graine !== g.graine) return null;
    if (q.genre === 'sortie') return g.sorties[q.i] || null;
    const p = g.pois[q.i];
    if (!p) return null;
    if (Q.type === 'nid') return p.type === 'nid' && !info.nidDetruit(p.i) ? p : null;
    return p;
  };
  const deja = valable(a.quete);
  if (deja) return { genre: a.quete.genre, i: a.quete.i, x: deja.x, y: deja.y };
  let genre = 'poi', liste;
  if (Q.type === 'nid') liste = g.pois.filter((p) => p.type === 'nid' && !info.nidDetruit(p.i));
  else if (Q.type === 'galaxie' && a.quete?.dest !== g.graine) {
    genre = 'sortie';
    liste = g.sorties;
  } else liste = g.pois.filter((p) => Q.pois.includes(p.type) && info.etatPoi(p.i) < 3);
  let meilleur = null, dm = Infinity;
  for (const o of liste) {
    const d = Math.hypot(o.x - info.x, o.y - info.y);
    if (d < dm) { dm = d; meilleur = o; }
  }
  if (!meilleur) return null;
  a.quete = {
    graine: g.graine, genre, i: meilleur.i,
    // Quête 'galaxie' : la galaxie marquée est la destination de la sortie marquée ; une fois
    // dedans, elle le reste (dest inchangée) et la cible devient un point.
    dest: genre === 'sortie' ? meilleur.destination?.graine ?? null : (Q.type === 'galaxie' ? g.graine : null),
  };
  return { genre, i: meilleur.i, x: meilleur.x, y: meilleur.y };
}

// L'objectif affiché pour la quête en cours (texte), selon l'étape.
export function objectif(etat = lireEtat()) {
  const c = criseActive(etat);
  if (!c || c.statut !== 'quete') return null;
  const R = c.def.remede;
  if (R.quete.type === 'galaxie' && c.a.quete?.genre !== 'poi') return R.objectifSortie;
  return R.objectif;
}

// Noms lisibles pour les pertes.
export function nomModuleVaisseau(id) {
  return MODULES_VAISSEAU.find((m) => m.id === id)?.nom || id;
}
