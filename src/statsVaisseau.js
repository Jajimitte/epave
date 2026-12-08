// Statistiques du vaisseau (étape E7a), seule source des chiffres du vaisseau (coque, bouclier,
// radar, scanner, soute, vitesse) pour tout le jeu. Module pur : aucune
// dépendance au DOM ni à la sauvegarde, l'état est passé en argument.
//
// - statsVaisseau(etat) -> { coqueMax, bouclierMax, bouclierRecharge, radarPortee,
//   scannerPortee, soute, vitesse, emplacements } d'après etat.vaisseau.niveaux et
//   data/chantier.js. Sans état ou sans champ vaisseau : tout au niveau 1 (valeurs du jeu
//   d'avant le Chantier). Le résultat est gelé et réutilisé tant que les niveaux ne changent
//   pas : on peut l'appeler à chaque image sans rien créer.
//   E8 : avec un état, les bonus en % de modificateurs(etat) (héros, greffes...) s'appliquent à
//   coqueMax, bouclierMax et vitesse (arrondis) ; même résultat gelé tant qu'ils ne changent pas.
// - niveauxVaisseau(etat) -> { coque, bouclier, radar, scanner, soute, moteurs } (1 à 5).
// - vaisseauDepart() -> champ vaisseau d'une nouvelle partie :
//   { niveaux: { tout à 1 }, armes: ['canon', null], armesPossedees: ['canon'] }.
// - validerVaisseau(v) -> champ vaisseau propre (sauvegarde abîmée ou absente) : niveaux
//   entiers de 1 à 5, armes connues seulement, canon toujours possédé, chaque arme montée
//   possédée et montée une seule fois, exactement EMPLACEMENTS emplacements.
// - coutNiveau(id, niveauActuel) -> coût du niveau suivant, ou null au niveau maximal.
// - manque(ressources, cout) -> { id: quantité manquante } (vide si tout est payable).

import { MODULES_VAISSEAU, ARMES_CHANTIER, EMPLACEMENTS, NIVEAU_MAX } from '../data/chantier.js';
import { modificateurs } from './modificateurs.js';

const IDS_MODULES = MODULES_VAISSEAU.map((m) => m.id);
const IDS_ARMES = ARMES_CHANTIER.map((a) => a.id);
const borner = (n) => {
  const x = Math.floor(Number(n));
  return Number.isFinite(x) ? Math.min(NIVEAU_MAX, Math.max(1, x)) : 1;
};

export function niveauxVaisseau(etat) {
  const src = etat?.vaisseau?.niveaux || {};
  const n = {};
  for (const id of IDS_MODULES) n[id] = borner(src[id] ?? 1);
  return n;
}

// Cache : dernier résultat et les niveaux qui l'ont produit.
let cache = null;
const derniers = new Array(IDS_MODULES.length).fill(0);

let cacheMods = null, baseMods = null, modsMods = null;
export function statsVaisseau(etat) {
  const base = statsNiveaux(etat);
  if (!etat) return base;
  const m = modificateurs(etat);
  if (!m.coqueMax && !m.bouclierMax && !m.vitesse) return base;
  if (cacheMods && baseMods === base && modsMods === m) return cacheMods;
  const k = (c) => 1 + (m[c] || 0) / 100;
  baseMods = base; modsMods = m;
  cacheMods = Object.freeze({ ...base, coqueMax: Math.round(base.coqueMax * k('coqueMax')), bouclierMax: Math.round(base.bouclierMax * k('bouclierMax')), vitesse: Math.round(base.vitesse * k('vitesse')) });
  return cacheMods;
}

function statsNiveaux(etat) {
  const src = etat?.vaisseau?.niveaux;
  let pareil = cache !== null;
  for (let i = 0; i < IDS_MODULES.length; i++) {
    const n = borner(src?.[IDS_MODULES[i]] ?? 1);
    if (n !== derniers[i]) { pareil = false; derniers[i] = n; }
  }
  if (pareil) return cache;
  const s = { coqueMax: 0, bouclierMax: 0, bouclierRecharge: 0, radarPortee: 0, scannerPortee: 0, soute: 0, vitesse: 0, emplacements: EMPLACEMENTS };
  MODULES_VAISSEAU.forEach((m, i) => Object.assign(s, m.niveaux[derniers[i] - 1].valeurs));
  cache = Object.freeze(s);
  return cache;
}

export function vaisseauDepart() {
  const niveaux = {};
  for (const id of IDS_MODULES) niveaux[id] = 1;
  const armes = new Array(EMPLACEMENTS).fill(null);
  armes[0] = 'canon';
  return { niveaux, armes, armesPossedees: ['canon'] };
}

export function validerVaisseau(v) {
  if (!v || typeof v !== 'object') return vaisseauDepart();
  const niveaux = niveauxVaisseau({ vaisseau: v });
  const possedees = ['canon'];
  if (Array.isArray(v.armesPossedees)) {
    for (const a of v.armesPossedees) if (IDS_ARMES.includes(a) && !possedees.includes(a)) possedees.push(a);
  }
  const armes = new Array(EMPLACEMENTS).fill(null);
  if (Array.isArray(v.armes)) {
    for (let i = 0; i < EMPLACEMENTS; i++) {
      const a = v.armes[i];
      if (possedees.includes(a) && !armes.includes(a)) armes[i] = a;
    }
  }
  return { niveaux, armes, armesPossedees: possedees };
}

export function coutNiveau(id, niveauActuel) {
  const m = MODULES_VAISSEAU.find((x) => x.id === id);
  if (!m || niveauActuel >= NIVEAU_MAX) return null;
  return m.niveaux[niveauActuel]?.cout || null;
}

export function manque(ressources, cout) {
  const r = {};
  for (const [id, q] of Object.entries(cout || {})) {
    const d = q - (ressources?.[id] ?? 0);
    if (d > 0) r[id] = d;
  }
  return r;
}
