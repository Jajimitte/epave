// Modificateurs de la partie (contrat commun de la vague 2 ; propriétaire E6, version
// minimale créée par E10 en attendant celle d'E6, qui la remplace à la fusion).
//
// - enregistrerSource(nom, fonction) : fonction(partie) renvoie des bonus additifs en
//   pourcentage, par exemple { degatsArmes: 10, bouclierMax: -20, vitesse: 5,
//   degatsHeros: 15, pvHeros: 10, butin: 10, contamination: -10 }, ou null.
//   Un même nom remplace la source précédente.
// - modificateurs(partie) : somme de toutes les sources (clé absente = 0).
// Module pur : aucune dépendance au DOM.

const sources = new Map();

export function enregistrerSource(nom, fonction) {
  sources.set(nom, fonction);
}

export function modificateurs(partie) {
  const total = {};
  for (const fn of sources.values()) {
    let bonus = null;
    try { bonus = fn(partie); } catch { bonus = null; }
    if (!bonus) continue;
    for (const [cle, n] of Object.entries(bonus)) {
      if (Number.isFinite(n)) total[cle] = (total[cle] || 0) + n;
    }
  }
  return total;
}
