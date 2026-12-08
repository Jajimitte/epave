// Modificateurs (contrat commun de la vague 2 ; propriétaire : E6, Greffes). Créé par E8 et E10
// en attendant E6, gardé tel quel par E6 (même interface, rien recalculé quand rien ne change).
//
// - enregistrerSource(nom, fonction) : fonction(partie) renvoie des bonus additifs en
//   pourcentage, par exemple { degatsArmes: 10, bouclierMax: -20, vitesse: 5, degatsHeros: 15,
//   pvHeros: 10, butin: 10, contamination: -10 } (ou null). Le héros (E8), les greffes (E6),
//   les crises (E10) et les vaisseaux (EV) enregistrent chacun la leur. Un même nom remplace.
// - modificateurs(partie) : somme de toutes les sources, { clé: % } (clés absentes = 0), gelée.
//   Si chaque source renvoie le même objet tant que rien ne change (c'est le cas du héros), le
//   même total est renvoyé sans rien recalculer ni créer : on peut l'appeler à chaque image.
// Module pur (aucun DOM) : partie est l'état de la partie (partie.etat), pas l'objet sauvegarde.
// Sources : « heros » (E8), « greffes » (E6, src/greffes.js), « crises » (E10), « vaisseaux » (EV).
// Clés lues par le jeu : degatsArmes, degatsLaser (E6), degatsRecus (E6, négatif = moins de dégâts
// reçus) et minerai (EV) par src/combat.js ; coqueMax, bouclierMax, bouclierRecharge (E6),
// vitesse, soute, radarPortee, scannerPortee par src/statsVaisseau.js ; butin (combat) et
// contamination (vitesse de montée) par src/expedition.js ; degatsHeros, pvHeros... par
// src/heros.js.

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
