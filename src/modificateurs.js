// Modificateurs (contrat commun de la vague 2, propriétaire E6 ; version minimale créée par
// E5 en attendant celle d'E6, à garder à la fusion si elle existe).
//
// enregistrerSource(nom, fonction) : fonction(partie) renvoie des bonus additifs en pourcentage,
//   par exemple { degatsArmes: 10, bouclierMax: -20, vitesse: 5, degatsHeros: 15, pvHeros: 10,
//   butin: 10, contamination: -10 }. Une source du même nom remplace la précédente.
// modificateurs(partie) : somme de toutes les sources (clé absente = 0).

const sources = new Map();

export function enregistrerSource(nom, fonction) {
  sources.set(nom, fonction);
}

export function modificateurs(partie) {
  const total = {};
  for (const f of sources.values()) {
    let r = null;
    try { r = f(partie); } catch { r = null; }
    if (!r || typeof r !== 'object') continue;
    for (const [cle, val] of Object.entries(r)) if (Number.isFinite(val)) total[cle] = (total[cle] || 0) + val;
  }
  return total;
}
