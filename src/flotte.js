// Flotte du joueur (étape EV) : quel vaisseau on pilote, ceux qu'on possède, ce que chacun
// apporte. Données : data/vaisseaux.js. Module pur (aucun DOM, aucune sauvegarde) : l'état
// de la partie est passé en argument. Les achats et la fabrication sont dans
// src/hangarVaisseaux.js (écran du Chantier).
//
// - modeleDe(etat) -> id du vaisseau piloté ('canonniere' si absent ou pas possédé).
// - ficheModele(id) -> fiche de data/vaisseaux.js (la canonnière si id inconnu).
// - emplacementsModele(id) -> nombre d'emplacements d'armes du modèle.
// - etatModele(etat, id) -> { statut: 'pilote' | 'possede' | 'achat' | 'plans' | 'histoire',
//   planTrouve (obtention par plans) }.
// - validerFlotte(v) -> { modele, modelesPossedes } propres (canonnière toujours possédée,
//   modèles connus seulement, modèle piloté possédé).
// - debloquerModele(etat, id) : ajoute id aux modèles possédés (à appeler dans
//   partie.modifier ; pour l'histoire, l'épave relevée). Renvoie true s'il est nouveau.
// - vaisseauxHistoire(etat, tousObjectifs) : débloque ceux dont l'objectif (champ vaisseau de
//   data/secteurs.js) est fait ; à la lecture d'une sauvegarde, pour une partie qui l'avait
//   déjà fait avant la 0.22. Renvoie les ids débloqués.
// - Source de modificateurs « vaisseaux » (contrat commun) : les bonus du vaisseau piloté,
//   même objet gelé tant qu'on garde le même vaisseau (rien n'est créé à chaque image).

import { VAISSEAUX, MODELE_DEPART } from '../data/vaisseaux.js';
import { enregistrerSource } from './modificateurs.js';

const PAR_ID = new Map(VAISSEAUX.map((v) => [v.id, v]));
const BONUS = new Map(VAISSEAUX.map((v) => [v.id, Object.freeze({ ...v.bonus })]));

export const IDS_MODELES = VAISSEAUX.map((v) => v.id);

export function ficheModele(id) {
  return PAR_ID.get(id) || PAR_ID.get(MODELE_DEPART);
}

export function emplacementsModele(id) {
  return ficheModele(id).emplacements;
}

export function modeleDe(etat) {
  const v = etat?.vaisseau;
  const id = v?.modele;
  if (!id || !PAR_ID.has(id)) return MODELE_DEPART;
  if (id !== MODELE_DEPART && Array.isArray(v.modelesPossedes) && !v.modelesPossedes.includes(id)) return MODELE_DEPART;
  return id;
}

export function etatModele(etat, id) {
  const f = ficheModele(id);
  const possedes = etat?.vaisseau?.modelesPossedes || [MODELE_DEPART];
  const planTrouve = Boolean(f.plan && Array.isArray(etat?.plans) && etat.plans.includes(f.plan));
  if (modeleDe(etat) === f.id) return { statut: 'pilote', planTrouve };
  if (possedes.includes(f.id) || f.obtention === 'depart') return { statut: 'possede', planTrouve };
  return { statut: f.obtention, planTrouve };
}

export function validerFlotte(v) {
  const possedes = [MODELE_DEPART];
  if (Array.isArray(v?.modelesPossedes)) {
    for (const id of v.modelesPossedes) if (PAR_ID.has(id) && !possedes.includes(id)) possedes.push(id);
  }
  const modele = possedes.includes(v?.modele) ? v.modele : MODELE_DEPART;
  return { modele, modelesPossedes: possedes };
}

export function debloquerModele(etat, id) {
  if (!etat?.vaisseau || !PAR_ID.has(id)) return false;
  const l = etat.vaisseau.modelesPossedes || (etat.vaisseau.modelesPossedes = [MODELE_DEPART]);
  if (l.includes(id)) return false;
  l.push(id);
  return true;
}

export function vaisseauxHistoire(etat, tousObjectifs) {
  const faits = [...(etat?.secteurs?.objectifs || []), ...(etat?.coeur?.faits || [])];
  return tousObjectifs.filter((o) => o.vaisseau && faits.includes(o.id) && debloquerModele(etat, o.vaisseau)).map((o) => o.vaisseau);
}

enregistrerSource('vaisseaux', (etat) => BONUS.get(modeleDe(etat)) || null);
