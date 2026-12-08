// Modificateurs (contrat commun de la vague 2 ; propriétaire : E6, Greffes). Version minimale
// créée en parallèle par E8 et E10 tant que celle d'E6 n'est pas dans main (même interface ;
// à la fusion, celle-ci, qui ne recalcule rien quand rien ne change) : garder celle d'E6.
//
// - enregistrerSource(nom, fonction) : fonction(partie) renvoie des bonus additifs en
//   pourcentage, par exemple { degatsArmes: 10, bouclierMax: -20, vitesse: 5, degatsHeros: 15,
//   pvHeros: 10, butin: 10, contamination: -10 } (ou null). Le héros (E8), les greffes (E6),
//   les crises (E10) et les vaisseaux (EV) enregistrent chacun la leur. Un même nom remplace.
// - modificateurs(partie) : somme de toutes les sources, { clé: % } (clés absentes = 0), gelée.
//   Si chaque source renvoie le même objet tant que rien ne change (c'est le cas du héros), le
//   même total est renvoyé sans rien recalculer ni créer : on peut l'appeler à chaque image.
// Module pur (aucun DOM) : partie est l'état de la partie (partie.etat), pas l'objet sauvegarde.

const sources = new Map();
let liste = []; // mêmes fonctions, en tableau : parcours sans rien créer à chaque appel
let dernierePartie = null, derniersBonus = [], dernierTotal = Object.freeze({});

export function enregistrerSource(nom, fonction) {
  sources.set(nom, fonction);
  liste = [...sources.values()];
  dernierePartie = null;
}

export function modificateurs(partie) {
  let k = 0, pareil = partie === dernierePartie && derniersBonus.length === liste.length;
  for (let i = 0; i < liste.length; i++) {
    let bonus = null;
    try { bonus = liste[i](partie) || null; } catch (e) { console.warn('Source de modificateurs en erreur :', e.message); }
    if (derniersBonus[k] !== bonus) { pareil = false; derniersBonus[k] = bonus; }
    k++;
  }
  if (pareil) return dernierTotal;
  derniersBonus.length = k;
  dernierePartie = partie;
  const total = {};
  for (const bonus of derniersBonus) {
    if (!bonus) continue;
    for (const [c, v] of Object.entries(bonus)) {
      const n = Number(v);
      if (Number.isFinite(n) && n !== 0) total[c] = (total[c] || 0) + n;
    }
  }
  dernierTotal = Object.freeze(total);
  return dernierTotal;
}
