// Audio (E12, mixage ES) : le contexte Web Audio et ses bus, rien d'autre.
//
// Le contexte ne peut naître qu'après un geste du joueur (règle des navigateurs) : il est
// créé au premier clic, toucher ou touche, puis audio.surPret(fn) prévient les abonnés
// (src/musique.js, src/sons.js).
// Bus (ES) : audio.bus.musique, audio.bus.effets, audio.bus.ambiance, audio.bus.interface,
// chacun avec son volume ; effets, ambiance et interface passent par un passe-haut (pas de
// graves inutiles), la musique par un gain d'esquive (audio.esquiver : elle baisse un peu
// sous les gros bruitages, puis remonte doucement). audio.espace : entrée de la réverbération
// d'espace commune aux bruitages (réponse calculée, voir src/sons.js). Tout se réunit dans
// audio.general (coupure du son, sourdine quand l'onglet est caché), puis le volume général
// (audio.maitre), un compresseur doux et un limiteur en sortie : jamais de saturation.
// Volumes des Options (0 à 100) : courbe au carré, puis MIXAGE.*MaxDb ; jamais de saut de
// gain (rampes : aucun craquement en bougeant un curseur ni en coupant le son).
// audio.basculerSon() coupe ou rétablit le son (Options, touches N et M) ; son coupé, tous
// les volumes à zéro ou onglet caché, le contexte est mis en pause : le son ne coûte rien.
// audio.etat() : { contexte, muet, cache, general, musique, effets, ambiance, interface }.

import { reglages } from './reglages.js';
import { MIXAGE } from '../data/musique.js';

const abonnes = new Set();
const gainDe = (v, maxDb) => (Math.max(0, Math.min(100, v)) / 100) ** 2 * 10 ** (maxDb / 20);
// Réglage, plafond en dB et bus de chaque volume des Options.
const VOLUMES = [['volume', 'musiqueMaxDb', 'musique'], ['volumeEffets', 'effetsMaxDb', 'effets'], ['volumeAmbiance', 'ambianceMaxDb', 'ambiance'], ['volumeInterface', 'interfaceMaxDb', 'interface']];
const cache = () => typeof document !== 'undefined' && document.hidden === true;

export const audio = {
  contexte: null,
  bus: { musique: null, effets: null, ambiance: null, interface: null },
  general: null,
  maitre: null,
  espace: null,
  esquive: null,

  // La musique baisse de `db` (négatif) en `attaque` s, tient `tenue` s, puis remonte en
  // `relache` s. Plusieurs gros bruitages proches : la baisse la plus forte l'emporte.
  esquiver(db = MIXAGE.esquive.db, { attaque = MIXAGE.esquive.attaque, tenue = MIXAGE.esquive.tenue, relache = MIXAGE.esquive.relache } = {}) {
    const ctx = audio.contexte, g = audio.esquive?.gain;
    if (!ctx || !g) return;
    const t = ctx.currentTime;
    let cible = 10 ** (db / 20);
    if (t < finEsquive) cible = Math.min(cible, niveauEsquive);
    niveauEsquive = cible; finEsquive = Math.max(finEsquive, t + attaque + tenue);
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); }
    g.setTargetAtTime(cible, t, attaque / 3);
    g.setTargetAtTime(1, finEsquive, relache / 3);
  },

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
    const L = MIXAGE.limiteur, C = MIXAGE.sortie;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = L.seuil; lim.ratio.value = L.ratio; lim.knee.value = L.genou; lim.attack.value = L.attaque; lim.release.value = L.relache;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = C.seuil; comp.ratio.value = C.ratio; comp.knee.value = C.genou; comp.attack.value = C.attaque; comp.release.value = C.relache;
    audio.general = ctx.createGain();
    audio.maitre = ctx.createGain();
    audio.esquive = ctx.createGain();
    for (const [, , bus] of VOLUMES) audio.bus[bus] = ctx.createGain();
    audio.bus.musique.connect(audio.esquive).connect(audio.general);
    // Passe-haut des bruitages, de l'ambiance et de l'interface (MIXAGE.passeHaut, en Hz).
    for (const bus of ['effets', 'ambiance', 'interface']) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = MIXAGE.passeHaut[bus]; hp.Q.value = 0.6;
      audio.bus[bus].connect(hp).connect(audio.general);
    }
    // Source muette (valeur 0) branchée sur ces bus : sans elle, Chrome ne fait pas avancer le
    // volume d'un bus où rien ne joue (le réglage ne se lit qu'au son suivant). Coût nul.
    const veille = ctx.createConstantSource();
    veille.offset.value = 0;
    for (const bus of ['effets', 'ambiance', 'interface']) veille.connect(audio.bus[bus]);
    veille.start();
    // Réverbération d'espace commune : son entrée (audio.espace) est branchée par src/sons.js,
    // qui calcule sa réponse ; elle revient dans les effets.
    audio.espace = ctx.createGain();
    audio.general.connect(audio.maitre).connect(comp).connect(lim).connect(ctx.destination);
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
    return {
      contexte: audio.contexte?.state ?? null, muet: Boolean(v.muet), cache: cache(),
      general: v.volumeGeneral, musique: v.volume, effets: v.volumeEffets, ambiance: v.volumeAmbiance, interface: v.volumeInterface,
    };
  },
};

let niveauEsquive = 1, finEsquive = 0;

function silencieux() {
  const v = reglages.valeurs;
  return Boolean(v.muet) || cache() || v.volumeGeneral <= 0 || VOLUMES.every(([cle]) => v[cle] <= 0);
}

let pause = null;
function appliquer(immediat = false) {
  const ctx = audio.contexte;
  if (!ctx) return;
  const v = reglages.valeurs, t = ctx.currentTime, tau = immediat ? 0.001 : MIXAGE.coupure / 3;
  for (const [cle, max, bus] of VOLUMES) audio.bus[bus].gain.setTargetAtTime(gainDe(v[cle], MIXAGE[max]), t, tau);
  audio.maitre.gain.setTargetAtTime(gainDe(v.volumeGeneral, 0), t, tau);
  audio.general.gain.setTargetAtTime(v.muet || cache() ? 0 : 1, t, tau);
  clearTimeout(pause);
  if (silencieux()) pause = setTimeout(() => { if (silencieux()) ctx.suspend?.(); }, MIXAGE.coupure * 1000 + 250);
  else if (ctx.state === 'suspended') ctx.resume?.();
}

reglages.surChangement((cle) => {
  if (cle === 'muet' || cle === 'volumeGeneral' || VOLUMES.some(([c]) => c === cle)) appliquer();
});

// Onglet caché (autre onglet, fenêtre réduite) : sourdine en fondu, puis pause du contexte.
document.addEventListener('visibilitychange', () => appliquer());

// Premier geste du joueur : le contexte audio peut naître (ou reprendre).
const geste = () => audio.demarrer();
for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, geste, { capture: true, passive: true });
