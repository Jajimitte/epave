// Fluidité de l'exploration (E2e) : compteur d'images par seconde et allègement automatique.
// Réglages : FLUIDITE (data/rendu3d.js).
//
// const f = creerFluidite() ;
// f.image(dt, compte) à chaque image (compte : false quand le jeu est en pause, onglet caché,
//   fenêtre ouverte : la mesure repart de zéro) ; quand il faut alléger l'image, renvoie la
//   part du travail d'une image à garder pour atteindre FLUIDITE.vise i/s (moyenne / vise,
//   E2e.2 : le rendu saute directement au bon cran), sinon 0.
//   Règle : sous FLUIDITE.seuil i/s en moyenne pendant FLUIDITE.duree secondes. Rien n'est
//   demandé au joueur.
// f.plancher() : plus rien à alléger (on ne mesure plus pour rien).
// f.ips : images par seconde, recalculé toutes les FLUIDITE.compteur secondes ;
//   f.ipsChange : vrai juste après un nouveau calcul (pour n'écrire le compteur qu'alors).
// f.repartir() : nouvelle mesure (retour d'une fenêtre) ; f.oublier() : nouvelle expédition.
//
// renduLogiciel() (E2e.2) : true si le navigateur dessine la 3D sans la carte graphique (rendu
// logiciel, bien plus lent), false sinon, null si on ne sait pas (pas de WebGL). Lu une fois
// (petit contexte WebGL éphémère), puis gardé ; montré sous la version, dans les Options.

import { FLUIDITE } from '../data/rendu3d.js';

let logiciel;
export function renduLogiciel() {
  if (logiciel !== undefined) return logiciel;
  logiciel = null;
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const nom = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      logiciel = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(nom);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { logiciel = null; }
  return logiciel;
}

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
      if (!compte || !(dt > 0) || dt > 0.25) { tFenetre = 0; nFenetre = 0; return 0; }
      tCompteur += dt; nCompteur++;
      if (tCompteur >= FLUIDITE.compteur) {
        const n = Math.round(nCompteur / tCompteur);
        if (n !== f.ips) { f.ips = n; f.ipsChange = true; }
        tCompteur = 0; nCompteur = 0;
      }
      if (auPlancher) return 0;
      if (attente > 0) { attente -= dt; return 0; }
      tFenetre += dt; nFenetre++;
      if (tFenetre < FLUIDITE.duree) return 0;
      const moyenne = nFenetre / tFenetre;
      tFenetre = 0; nFenetre = 0;
      if (moyenne >= FLUIDITE.seuil) return 0;
      attente = FLUIDITE.attenteDepart; // le temps que le changement prenne effet
      return Math.max(0.05, moyenne / FLUIDITE.vise);
    },
    plancher() { auPlancher = true; },
    repartir() { attente = FLUIDITE.attenteDepart; tFenetre = 0; nFenetre = 0; },
    oublier() { f.repartir(); },
  };
  return f;
}
