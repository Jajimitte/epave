// Fluidité de l'exploration (E2e) : compteur d'images par seconde et baisse automatique.
// Réglages : FLUIDITE (data/rendu3d.js).
//
// const f = creerFluidite() ;
// f.image(dt, compte) à chaque image (compte : false quand le jeu est en pause, onglet caché,
//   fenêtre ouverte : la mesure repart de zéro) ; renvoie ce qu'il faut faire :
//   null, 'densite' (moins de pixels) ou 'proposer' (proposer la qualité en dessous).
//   Règle : sous FLUIDITE.seuil i/s en moyenne pendant FLUIDITE.duree secondes, on baisse
//   d'abord la densité de pixels ; quand elle est au plancher, on propose (une seule fois
//   par expédition) la qualité inférieure. Rien n'est imposé.
// f.plancher() : la densité ne peut plus baisser (le prochain cas sera une proposition) ;
// f.proposer() : vrai la première fois seulement (proposition faite tout de suite).
// f.ips : images par seconde, recalculé toutes les FLUIDITE.compteur secondes ;
//   f.ipsChange : vrai juste après un nouveau calcul (pour n'écrire le compteur qu'alors).
// f.repartir() : nouvelle mesure (changement de qualité, retour d'une fenêtre).
// f.oublier() : nouvelle expédition (la proposition peut revenir).
// E2f : f.minute() -> { ips, pire, secondes } : images par seconde moyennes et pire image (ms)
//   sur la dernière minute d'exploration comptée (60 cases d'une seconde, réutilisées), sans
//   les secondes qui suivent un départ ou un changement de réglage (shaders compilés : une
//   image d'une seconde qui ne dit rien de la fluidité). f.calmer() : changement de palier.
// Cette baisse (densité puis proposition) ne sert plus qu'en qualité choisie à la main ; la
// qualité Automatique a son propre suivi (autoqualite.js).

import { FLUIDITE } from '../data/rendu3d.js';

export function creerFluidite() {
  let attente = FLUIDITE.attenteDepart; // secondes ignorées après un départ ou un changement
  let tFenetre = 0, nFenetre = 0;        // fenêtre de mesure de la baisse automatique
  let tCompteur = 0, nCompteur = 0;
  let auPlancher = false, propose = false;
  // Dernière minute : cases d'une seconde (nombre d'images, durée, pire intervalle).
  const cases = Array.from({ length: 60 }, () => ({ n: 0, t: 0, pire: 0 }));
  let iCase = 0;
  let calme = FLUIDITE.attenteDepart;
  const f = {
    ips: 0,
    ipsChange: false,
    image(dt, compte) {
      f.ipsChange = false;
      // Dernière minute (intervalle réel, saccades comprises jusqu'à 2 s).
      if (compte && calme > 0) calme -= dt;
      else if (compte && dt > 0 && dt < 2) {
        let c = cases[iCase];
        if (c.t >= 1) { iCase = (iCase + 1) % cases.length; c = cases[iCase]; c.n = 0; c.t = 0; c.pire = 0; }
        c.n++; c.t += dt; if (dt > c.pire) c.pire = dt;
      }
      if (!compte || !(dt > 0) || dt > 1) { tFenetre = 0; nFenetre = 0; return null; }
      tCompteur += dt; nCompteur++;

      if (tCompteur >= FLUIDITE.compteur) {
        const n = Math.round(nCompteur / tCompteur);
        if (n !== f.ips) { f.ips = n; f.ipsChange = true; }
        tCompteur = 0; nCompteur = 0;
      }
      if (attente > 0) { attente -= dt; return null; }
      tFenetre += dt; nFenetre++;
      if (tFenetre < FLUIDITE.duree) return null;
      const moyenne = nFenetre / tFenetre;
      tFenetre = 0; nFenetre = 0;
      if (moyenne >= FLUIDITE.seuil) return null;
      attente = FLUIDITE.attenteDepart / 2; // le temps que le changement prenne effet
      if (!auPlancher) return 'densite';
      return f.proposer() ? 'proposer' : null;
    },
    // Vrai la première fois seulement (une proposition par expédition).
    proposer() { if (propose) return false; propose = true; return true; },
    plancher() { auPlancher = true; },
    minute() {
      let nb = 0, t = 0, pire = 0;
      for (const c of cases) { nb += c.n; t += c.t; if (c.pire > pire) pire = c.pire; }
      return { ips: t > 0 ? nb / t : 0, pire: pire * 1000, secondes: t };
    },
    calmer() { calme = FLUIDITE.attenteDepart; },
    repartir() { calme = attente = FLUIDITE.attenteDepart; tFenetre = 0; nFenetre = 0; auPlancher = false; },
    oublier() { f.repartir(); propose = false; },
  };
  return f;
}
