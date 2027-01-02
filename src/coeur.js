// Le coeur de la base : ce qu'on tire de lui, ses verrous, la boucle, l'éclosion. Module pur
// (aucun DOM). Données : data/coeur.js ; écran : src/baseEcran.js (la porte, au fond de la faille).
//
// État de la partie : etat.coeur = { boucle (0 à BOUCLE_MAX), ne (l'éclosion a eu lieu), faits
// (objectifs faits aux boucles passées : ce qu'ils ont donné reste acquis) }.
//
// Nourrir referme les secteurs (objectifs, gardiens, faisceaux) et rien d'autre : base, vaisseau,
// héros, survivants, plans, épaves à quai, réserves et galaxies connues restent.

import { BOUCLE_MAX, COEUR, TEXTES_COEUR as T, DERNIERS_MOTS } from '../data/coeur.js';
import { BATIMENTS, NIVEAU_BASE_MAX } from '../data/base.js';
import { SECTEURS_LISTE, secteursDepart, objectif } from './secteurs.js';
import { niveau } from './base.js';
import { synchroniser, noter } from './phareVivant.js';
import { reglerBoucle } from './profondeur.js';
import { enregistrerSource } from './modificateurs.js';

export const coeurDepart = () => ({ boucle: 0, ne: false, faits: [] });
export function validerCoeur(x) {
  return { boucle: Math.min(BOUCLE_MAX, Math.max(0, Math.floor(Number(x?.boucle) || 0))), ne: x?.ne === true, faits: Array.isArray(x?.faits) ? [...new Set(x.faits.filter((id) => objectif(id)))] : [] };
}
const co = (etat) => etat.coeur || (etat.coeur = coeurDepart());
export const boucle = (etat) => etat?.coeur?.boucle || 0;
export const eclos = (etat) => Boolean(etat?.coeur?.ne);
const gardiens = (etat) => etat?.secteurs?.gardiens?.length || 0;

// Ce qu'on tire du coeur, de 0 à 100 : les niveaux de la base et les verrous rompus.
export function puissance(etat) {
  const n = BATIMENTS.reduce((s, b) => s + niveau(etat, b.id), 0);
  return Math.round((n / (BATIMENTS.length * NIVEAU_BASE_MAX)) * COEUR.part.niveaux + (gardiens(etat) / SECTEURS_LISTE.length) * COEUR.part.gardiens);
}
export const verrous = (etat) => SECTEURS_LISTE.map((S) => ({ sid: S.id, nom: S.nom, rompu: Boolean(etat?.secteurs?.gardiens?.includes(S.id)) }));
export const pretACeder = (etat) => !eclos(etat) && !etat?.expedition && gardiens(etat) >= SECTEURS_LISTE.length;

// De 0 (roche nue) à 1 (tout est gagné par l'essaim) ; la porte : 0 soudée, 1 forcée.
export function essaimage(etat) { const b = boucle(etat); return b ? Math.min(1, (b + (gardiens(etat) / SECTEURS_LISTE.length) * 0.7) / 3.6 + (b === BOUCLE_MAX ? 0.1 : 0)) : 0; }
export const porteOuverte = (etat) => boucle(etat) > 0 || gardiens(etat) >= 2;

export function dire(etat) {
  if (eclos(etat)) return T.ne;
  return (boucle(etat) && gardiens(etat) < SECTEURS_LISTE.length ? T.etatsBoucle[boucle(etat)] : boucle(etat) ? T.choix[boucle(etat)] : T.etats[gardiens(etat)]) || T.etats[0];
}
export const derniersMots = (etat, sid) => DERNIERS_MOTS[sid]?.[boucle(etat)] || '';

// Le nourrir : à la dernière boucle il éclôt ; avant, les secteurs se referment, plus durs.
export function nourrir(etat, maintenant = Date.now()) {
  if (!pretACeder(etat)) return { ok: false };
  synchroniser(etat, maintenant); // rien de ce qui vient d'être trouvé ne doit se perdre
  const c = co(etat), cadeau = COEUR.cadeau[c.boucle] || {};
  for (const [id, q] of Object.entries(cadeau)) etat.ressources[id] = (etat.ressources[id] || 0) + q;
  if (c.boucle >= BOUCLE_MAX) { c.ne = true; noter(etat, T.journal.ne, maintenant); return { ok: true, ne: true, cadeau }; }
  c.boucle++;
  c.faits = [...new Set([...c.faits, ...etat.secteurs.objectifs])];
  const s = etat.secteurs, neuf = secteursDepart();
  etat.secteurs = { ...neuf, visites: s.visites, secrets: s.secrets };
  if (etat.phare) etat.phare.faisceaux = [];
  noter(etat, T.journal.nourri.replace('{n}', c.boucle), maintenant);
  accorder(etat);
  return { ok: true, ne: false, boucle: c.boucle, cadeau };
}

// Les ennemis suivent la boucle de la partie ouverte (appelé avec les bonus, à chaque image en vol).
export function accorder(etat) { const b = boucle(etat); reglerBoucle(1 + COEUR.parBoucle.force * b, 1 + COEUR.parBoucle.nombre * b); }

const parBoucle = Array.from({ length: BOUCLE_MAX + 1 }, (_, b) => (b ? Object.freeze({ butin: COEUR.parBoucle.butin * b, contamination: COEUR.parBoucle.contamination * b }) : null));
enregistrerSource('coeur', (etat) => { accorder(etat); return parBoucle[boucle(etat)]; });
