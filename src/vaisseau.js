// Modules du vaisseau, tels que l'expédition les lit. Depuis E7a, les niveaux s'achètent au
// Chantier et les chiffres viennent de statsVaisseau(etat) (src/statsVaisseau.js,
// data/chantier.js). Par défaut, ces fonctions lisent la partie chargée, que sauvegarde.js
// leur donne par lireEtatDepuis(() => partie.etat) ; on peut leur passer un autre état.
// Module pur : aucune dépendance au DOM (les essais l'importent dans Node : niveau 1).
//
// - niveauRadar() -> 1 à 5
// - radar() -> { niveau, nom, portee, identifie } (le type est identifié à partir du niveau
//   RADAR_IDENTIFIE_NIVEAU). Même objet tant que le niveau ne change pas.
// - capaciteSoute() -> capacité de la soute de carburant (4 au niveau 1)
// - modeleVaisseau() -> id du modèle piloté (EV : 'canonniere', 'cargo'...), lu par le rendu 3D.

import { statsVaisseau, niveauxVaisseau } from './statsVaisseau.js';
import { RADAR_IDENTIFIE_NIVEAU } from '../data/chantier.js';
import { modeleDe } from './flotte.js';

const NOMS_RADAR = ['Radar de bord', 'Radar étendu', 'Radar analyseur', 'Radar profond', 'Radar abyssal'];
let dernierRadar = null;
let etatActuel = () => null;

// sauvegarde.js : d'où lire la partie chargée.
export function lireEtatDepuis(fn) {
  etatActuel = fn;
}

export function niveauRadar(etat = etatActuel()) {
  return niveauxVaisseau(etat).radar;
}

export function radar(etat = etatActuel()) {
  const niveau = niveauRadar(etat);
  const portee = statsVaisseau(etat).radarPortee;
  if (dernierRadar && dernierRadar.niveau === niveau && dernierRadar.portee === portee) return dernierRadar;
  dernierRadar = Object.freeze({
    niveau,
    nom: NOMS_RADAR[niveau - 1] || NOMS_RADAR[0],
    portee,
    identifie: niveau >= RADAR_IDENTIFIE_NIVEAU,
  });
  return dernierRadar;
}

export function capaciteSoute(etat = etatActuel()) {
  return statsVaisseau(etat).soute;
}

export function modeleVaisseau(etat = etatActuel()) {
  return modeleDe(etat);
}
