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

let logiciel, carte = '';
export function renduLogiciel() {
  if (logiciel !== undefined) return logiciel;
  logiciel = null;
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const nom = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      carte = nom;
      logiciel = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(nom);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { logiciel = null; }
  return logiciel;
}

// Le nom de la carte qui dessine, tel que le navigateur le donne, débarrassé de son enrobage :
// « ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x2504) Direct3D11 vs_5_0…) » -> « NVIDIA GeForce RTX 3060 ».
export function nomCarte() {
  renduLogiciel();
  const m = /^ANGLE \([^,]*, (.+)\)$/.exec(carte);
  const brut = (m ? m[1] : carte).trim();
  return (brut.replace(/ANGLE Metal Renderer: /, '').replace(/ ?(\(0x[0-9a-f]+\)|Direct3D|OpenGL|D3D|Vulkan|,).*$/i, '').trim() || brut).slice(0, 60);
}

// La finesse d'image trouvée dans l'épave (0 : la meilleure), gardée d'une visite à l'autre à part de
// la partie. Au bout d'un jour, on retente un cran de mieux : un ralentissement passager ne reste pas.
const CLE = 'epave.finesse';
export const finesse = {
  lire() {
    try {
      const d = JSON.parse(localStorage.getItem(CLE) || 'null');
      if (!Number.isInteger(d?.cran) || d.cran < 0) return 0;
      return Math.max(0, d.cran - (Date.now() - d.le < FLUIDITE.memoire ? 0 : 1));
    } catch { return 0; }
  },
  garder(cran) { try { localStorage.setItem(CLE, JSON.stringify({ cran, le: Date.now() })); } catch { /* sans stockage : retrouvée à chaque visite */ } },
};

// La finesse dans l'épave et le vaisseau : quel cran convient à cet ordinateur. Rien que des
// nombres (tests/fluidite.mjs la fait tourner sur des ordinateurs simulés).
// const r = creerReglage({ crans, cran, densite }) ; r.image(ms) à chaque image : rend le cran à
// prendre quand il change, sinon null ; r.ips : images par seconde, null tant que rien n'est mesuré.
// - Deux raisons de baisser : une moyenne sous 58, ou des images en retard (plus de 25 ms) deux
//   mesures de suite. 55 images par seconde de moyenne, c'est cinq accrocs par seconde quand on tourne.
// - On ne juge qu'après avoir retiré au moins 30 % des pixels : un petit cran ne prouve rien.
// - Si ça n'a rien gagné (écran à 30 images, processeur trop lent), on rend toute la netteté.
export function creerReglage({ crans, cran = 0, densite = () => 1, mesure = 1500, tard = 25 }) {
  let temps = 0, n = 0, retards = 0, pire = 0, suite = 0, depart = null, fini = false;
  const finesse = (c) => Math.min(densite(), crans[c]), r = { get cran() { return cran; }, ips: null, retards: 0, image };
  function baisser() { const avant = finesse(cran); while (cran < crans.length - 1 && finesse(++cran) >= avant); return finesse(cran) < avant; }
  function image(ms) {
    if (!(ms > 0) || ms > 1500) { temps = n = retards = pire = suite = 0; return null; }
    temps += ms; n++; if (ms > tard) retards++; if (ms > pire) pire = ms;
    if (temps < mesure) return null;
    const f = n > 4 ? (n - 1) / (temps - pire) * 1000 : n / temps * 1000, part = retards / n; r.ips = n / temps * 1000; r.retards = part; temps = n = retards = pire = 0; // sans la pire image : un seul blocage (chargement) ne juge pas l'ordinateur
    suite = part > 0.02 ? suite + 1 : 0; const mal = f < 58 || suite >= 2;
    if (!mal) { if (!suite) depart = null; return null; }
    if (fini && f >= 24) return null;
    if (depart && f >= 24 && (finesse(cran) / finesse(depart.cran)) ** 2 <= 0.7) {
      if (f < depart.f * 1.04 && part > depart.part * 0.6) { fini = true; cran = depart.cran; depart = null; return cran; }
      depart = null; // la baisse sert : on repart de là
    }
    const d = depart || { f, part, cran }; if (!baisser()) return null;
    depart = d; suite = 0; return cran;
  }
  return r;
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
