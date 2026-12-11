// Écoute hors temps réel des bruitages (ES), chargée dans la page par tests/es-ecoute.mjs et
// tests/es.mjs. Même moteur que le jeu (creerMoteurSons), même chaîne de sortie qu'audio.js
// (passe-haut des bus, compresseur doux, limiteur), dans un OfflineAudioContext.
// SCENARIOS_ECOUTE : pour chaque son, la façon dont le jeu le joue pendant 30 s (le canon en
// tir automatique continu, les pas d'une marche, le réacteur qui accélère puis ralentit...).
// rendreEcoute(nom, secondes) -> { b64 (PCM 16 bits stéréo 44,1 kHz), ms }.
import { creerMoteurSons } from '/src/sons.js';
import { SONS, CONTINUS } from '/data/sons.js';
import { MIXAGE } from '/data/musique.js';

const repete = (nom, intervalle, opts = {}) => (s, fin) => { const l = []; let k = 0; for (let t = 0.2; t < fin; t += intervalle) l.push([t, (retard) => s.jouer(nom, { pan: [-0.5, 0, 0.5][k++ % 3], ...opts, retard })]); return l; };
const rafales = (nom) => (s, fin) => { const l = []; for (let t = 0.2; t < fin; t += 2 / 9 + 0.32 + 1 / 9) for (let i = 0; i < 3; i++) l.push([t + i / 9, (retard) => s.jouer(nom, { hauteur: i % 2 ? 0.4 : 0, retard })]); return l; };
const tenu = (nom, regle) => (s, fin) => { const c = s.continu(nom), l = []; for (let t = 0; t < fin; t += 0.1) l.push([t, () => c.regler(regle(t / fin, t))]); return l; };

export const SCENARIOS_ECOUTE = {};
for (const [nom, D] of Object.entries(SONS)) SCENARIOS_ECOUTE[nom] = repete(nom, Math.max(1.2, D.duree + 0.4));
Object.assign(SCENARIOS_ECOUTE, {
  canon: rafales('canon'),
  'impact-ennemi': rafales('impact-ennemi'),
  'tir-pied': repete('tir-pied', 0.45),
  pas: repete('pas', 0.42),
  'pas-echelle': repete('pas-echelle', 0.5),
  survol: repete('survol', 0.35),
  clic: repete('clic', 0.6),
  morsure: repete('morsure', 0.7),
  reacteur: tenu('reacteur', (x) => ({ niveau: 0.4 + 0.6 * Math.sin(Math.PI * x), vitesse: Math.sin(Math.PI * x), boost: x > 0.4 && x < 0.6 ? 1 : 0 })),
  distorsion: tenu('distorsion', (x) => ({ niveau: x < 0.9 ? 1 : 0, intensite: Math.min(1, x * 3) })),
  laser: tenu('laser', (x, t) => ({ niveau: Math.floor(t / 3) % 2 ? 0 : 1, grain: Math.floor(t / 6) % 2 })),
  station: tenu('station', () => ({ niveau: 1 })),
  epave: tenu('epave', () => ({ niveau: 1 })),
});
for (const nom of Object.keys(CONTINUS)) if (!SCENARIOS_ECOUTE[nom]) SCENARIOS_ECOUTE[nom] = tenu(nom, () => ({ niveau: 1 }));

const cache = new Map(); // sons calculés une fois pour toutes les écoutes

export async function rendreEcoute(nom, secondes = 30) {
  const sr = 44100, o = new OfflineAudioContext(2, sr * secondes, sr);
  const L = MIXAGE.limiteur, C = MIXAGE.sortie;
  const lim = o.createDynamicsCompressor();
  lim.threshold.value = L.seuil; lim.ratio.value = L.ratio; lim.knee.value = L.genou; lim.attack.value = L.attaque; lim.release.value = L.relache;
  const comp = o.createDynamicsCompressor();
  comp.threshold.value = C.seuil; comp.ratio.value = C.ratio; comp.knee.value = C.genou; comp.attack.value = C.attaque; comp.release.value = C.relache;
  const general = o.createGain();
  general.connect(comp).connect(lim).connect(o.destination);
  const bus = {};
  for (const [b, vol] of [['effets', 0.64], ['ambiance', 0.49], ['interface', 0.36]]) {
    bus[b] = o.createGain(); bus[b].gain.value = vol;
    const hp = o.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = MIXAGE.passeHaut[b]; hp.Q.value = 0.6;
    bus[b].connect(hp).connect(general);
  }
  const espace = o.createGain();
  const mot = creerMoteurSons(o, { ...bus, espace, esquiver: null }, { cache });
  await mot.pret;
  // Les événements sont posés au fil du rendu (suspend), comme le jeu le fait en direct.
  const evts = SCENARIOS_ECOUTE[nom](mot, secondes - 2).sort((a, b) => a[0] - b[0]);
  const pas = 0.1;
  let i = 0;
  const etape = (t) => {
    while (i < evts.length && evts[i][0] < t + pas) { const [te, f] = evts[i++]; f(te - t); }
    const s = Math.round((t + pas) * 1000) / 1000;
    if (s < secondes - pas / 2) o.suspend(s).then(() => { etape(t + pas); o.resume(); });
  };
  // Le moteur joue « maintenant + retard » : chaque événement reçoit son retard.
  etape(0);
  const t0 = performance.now();
  const rendu = await o.startRendering();
  const ms = performance.now() - t0;
  const g = rendu.getChannelData(0), d = rendu.getChannelData(1), pcm = new Int16Array(g.length * 2);
  for (let k = 0; k < g.length; k++) {
    pcm[2 * k] = Math.max(-32768, Math.min(32767, Math.round(g[k] * 32767)));
    pcm[2 * k + 1] = Math.max(-32768, Math.min(32767, Math.round(d[k] * 32767)));
  }
  const octets = new Uint8Array(pcm.buffer);
  let bin = '';
  for (let k = 0; k < octets.length; k += 0x8000) bin += String.fromCharCode.apply(null, octets.subarray(k, k + 0x8000));
  return { b64: btoa(bin), ms };
}
