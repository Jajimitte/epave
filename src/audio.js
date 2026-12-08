// Audio (E12) : le contexte Web Audio et ses bus, rien d'autre.
//
// Le contexte ne peut naître qu'après un geste du joueur (règle des navigateurs) : il est
// créé au premier clic, toucher ou touche, puis audio.surPret(fn) prévient les abonnés
// (src/musique.js). Bus : audio.bus.musique et audio.bus.effets (les futurs bruitages s'y
// branchent), réunis dans un gain général (coupure du son) puis un limiteur de sécurité.
// Volumes des Options (0 à 100) : courbe au carré, puis MIXAGE.musiqueMaxDb / effetsMaxDb ;
// jamais de saut de gain (rampes courtes : aucun craquement en bougeant un curseur).
// audio.basculerSon() coupe ou rétablit le son (Options, touche N) ; son coupé ou les deux
// volumes à zéro, le contexte est mis en pause : la musique ne coûte plus rien.
// audio.etat() : { contexte, muet, musique, effets } pour les essais.

import { reglages } from './reglages.js';
import { MIXAGE } from '../data/musique.js';

const abonnes = new Set();
const gainDe = (v, maxDb) => (Math.max(0, Math.min(100, v)) / 100) ** 2 * 10 ** (maxDb / 20);

export const audio = {
  contexte: null,
  bus: { musique: null, effets: null },
  general: null,

  surPret(fn) {
    abonnes.add(fn);
    if (audio.contexte) fn(audio.contexte);
    return () => abonnes.delete(fn);
  },

  demarrer() {
    const c = audio.contexte;
    if (c) { if (c.state === 'suspended' && !silencieux()) c.resume?.(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    let ctx;
    try { ctx = new Ctx({ latencyHint: 'playback' }); } catch { return; }
    const L = MIXAGE.limiteur;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = L.seuil; lim.ratio.value = L.ratio; lim.knee.value = L.genou; lim.attack.value = L.attaque; lim.release.value = L.relache;
    audio.general = ctx.createGain();
    audio.bus.musique = ctx.createGain();
    audio.bus.effets = ctx.createGain();
    audio.bus.musique.connect(audio.general);
    audio.bus.effets.connect(audio.general);
    audio.general.connect(lim).connect(ctx.destination);
    audio.contexte = ctx;
    appliquer(true);
    for (const fn of [...abonnes]) fn(ctx);
  },

  basculerSon() {
    reglages.changer('muet', !reglages.valeurs.muet);
    return reglages.valeurs.muet;
  },

  etat() {
    const v = reglages.valeurs;
    return { contexte: audio.contexte?.state ?? null, muet: Boolean(v.muet), musique: v.volume, effets: v.volumeEffets };
  },
};

function silencieux() {
  const v = reglages.valeurs;
  return Boolean(v.muet) || (v.volume <= 0 && v.volumeEffets <= 0);
}

let pause = null;
function appliquer(immediat = false) {
  const ctx = audio.contexte;
  if (!ctx) return;
  const v = reglages.valeurs, t = ctx.currentTime, tau = immediat ? 0.001 : MIXAGE.coupure / 3;
  audio.bus.musique.gain.setTargetAtTime(gainDe(v.volume, MIXAGE.musiqueMaxDb), t, tau);
  audio.bus.effets.gain.setTargetAtTime(gainDe(v.volumeEffets, MIXAGE.effetsMaxDb), t, tau);
  audio.general.gain.setTargetAtTime(v.muet ? 0 : 1, t, tau);
  clearTimeout(pause);
  if (silencieux()) pause = setTimeout(() => { if (silencieux()) ctx.suspend?.(); }, MIXAGE.coupure * 1000 + 250);
  else if (ctx.state === 'suspended') ctx.resume?.();
}

reglages.surChangement((cle) => {
  if (cle === 'volume' || cle === 'volumeEffets' || cle === 'muet') appliquer();
});

// Premier geste du joueur : le contexte audio peut naître (ou reprendre).
const geste = () => audio.demarrer();
for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, geste, { capture: true, passive: true });
