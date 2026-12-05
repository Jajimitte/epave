// Fluidité de l'exploration (E2e) : compteur d'images par seconde et allègement automatique.
// Réglages : FLUIDITE (data/rendu3d.js).
//
// const f = creerFluidite() ;
// f.image(dt, compte) à chaque image (compte : false quand le jeu est en pause, onglet caché,
//   fenêtre ouverte : la mesure repart de zéro) ; renvoie true quand il faut alléger l'image
//   (E2e.1 : pixels du jeu un cran plus gros), sinon false.
//   Règle : sous FLUIDITE.seuil i/s en moyenne pendant FLUIDITE.duree secondes. Rien n'est
//   demandé au joueur.
// f.plancher() : plus rien à alléger (on ne mesure plus pour rien).
// f.ips : images par seconde, recalculé toutes les FLUIDITE.compteur secondes ;
//   f.ipsChange : vrai juste après un nouveau calcul (pour n'écrire le compteur qu'alors).
// f.repartir() : nouvelle mesure (retour d'une fenêtre) ; f.oublier() : nouvelle expédition.

import { FLUIDITE } from '../data/rendu3d.js';

export function creerFluidite() {
  let attente = FLUIDITE.attenteDepart; // secondes ignorées après un départ ou un changement
  let tFenetre = 0, nFenetre = 0;        // fenêtre de mesure de l'allègement
  let tCompteur = 0, nCompteur = 0;
  let auPlancher = false;
  const f = {
    ips: 0,
    ipsChange: false,
    image(dt, compte) {
      f.ipsChange = false;
      if (!compte || !(dt > 0) || dt > 0.25) { tFenetre = 0; nFenetre = 0; return false; }
      tCompteur += dt; nCompteur++;
      if (tCompteur >= FLUIDITE.compteur) {
        const n = Math.round(nCompteur / tCompteur);
        if (n !== f.ips) { f.ips = n; f.ipsChange = true; }
        tCompteur = 0; nCompteur = 0;
      }
      if (auPlancher) return false;
      if (attente > 0) { attente -= dt; return false; }
      tFenetre += dt; nFenetre++;
      if (tFenetre < FLUIDITE.duree) return false;
      const moyenne = nFenetre / tFenetre;
      tFenetre = 0; nFenetre = 0;
      if (moyenne >= FLUIDITE.seuil) return false;
      attente = FLUIDITE.attenteDepart; // le temps que le changement prenne effet
      return true;
    },
    plancher() { auPlancher = true; },
    repartir() { attente = FLUIDITE.attenteDepart; tFenetre = 0; nFenetre = 0; },
    oublier() { f.repartir(); },
  };
  return f;
}
