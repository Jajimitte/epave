// Bruitages (ES) : de vrais enregistrements superposés (assets/bruits/, assemblés par
// outils/bruitages/bruitages.py). Si la banque ne se charge pas, et pour les sons d'interface
// musicaux, les recettes fabriquées en code ci-dessous prennent le relais.
//
// jouerSon(nom, options) : joue un son ponctuel de SONS (data/sons.js). options : { pan (-1 à
//   1), volume (multiplicateur, 1 par défaut), hauteur (demi-tons), retard (s) }. Renvoie la
//   voix, ou null si le son n'est pas joué (audio pas encore prêt, son inconnu, trop proche
//   du précédent). Sans danger avant le premier geste du joueur : rien n'est joué.
// sonContinu(nom) : son tenu de CONTINUS (réacteur, distorsion, laser, ambiances), réglé à
//   chaque instant par c.regler({ niveau 0 à 1, pan, ...paramètres }) ; il change toujours en
//   douceur (lissage) et se débranche tout seul après quelques secondes au niveau 0.
// sons.etat() : { pret, voix, continusActifs, joues, sautes, cout } (essais).
//
// creerMoteurSons(ctx, sorties) fait le travail : ctx est un AudioContext ou un
// OfflineAudioContext (écoute hors temps réel, tests/es-page.js) ; sorties = { effets,
// ambiance, interface, espace, esquiver } (nœuds d'entrée des bus, entrée de la réverbération
// commune, baisse de la musique). Chaque son ponctuel est calculé une fois au premier geste,
// dans des OfflineAudioContext, un son à la fois (rendu hors du fil principal, sans à-coup),
// en `variantes` versions : la lecture ne coûte ensuite qu'une source, un gain et un
// panoramique par voix, débranchés à la fin. Chaque son a une attaque d'au moins 2 ms et une
// fin ramenée à zéro : aucun clic. Voix limitées par son, écart minimal, douceur des rafales,
// légères variations de hauteur et de volume contre la répétition (data/sons.js).

import { audio } from './audio.js';
import { creerAlea } from './alea.js';
import { SONS, CONTINUS, ESPACE, SECOURS } from '../data/sons.js';

const pause = () => new Promise((r) => { setTimeout(r, 0); });
const borne = (x, a, b) => Math.max(a, Math.min(b, x));

// Ordre de calcul : l'interface d'abord (elle sert tout de suite), puis le vaisseau.
const ORDRE = ['survol', 'clic', 'fenetre', 'achat', 'refus', 'canon', 'roquette', 'roquette-impact', 'arc', 'impact-ennemi', 'impact-bouclier', 'impact-coque', 'explosion', 'boost', 'distorsion-charge', 'distorsion-depart', 'distorsion-fin'];
// Coupure douce de chaque son (passe-bas, Hz) : rien de sifflant.
const COUPE = { survol: 6000, clic: 6500, achat: 6000, refus: 4000, explosion: 6500, 'explosion-grosse': 5500, 'explosion-vaisseau': 5000, 'boss-mort': 5000, 'station-tic': 2600, grincement: 4200, goutte: 5000 };

function bruitBlanc(sr, duree) {
  const n = Math.ceil(sr * duree);
  const b = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: sr });
  const d = b.getChannelData(0);
  let s = 4321;
  for (let i = 0; i < n; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; d[i] = s / 2147483648 - 1; }
  return b;
}

// Bruit rose stéréo qui boucle sans raccord (fin fondue dans le début) : fond des sons tenus.
function bruitRose(sr, duree) {
  const n = Math.ceil(sr * duree), recouvre = Math.floor(sr * 0.3);
  const b = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr });
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c), tmp = new Float32Array(n + recouvre);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, s = 2468 + c * 1357;
    for (let i = 0; i < tmp.length; i++) {
      s = (Math.imul(s, 1103515245) + 12345) >>> 0;
      const w = s / 2147483648 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      tmp[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    for (let i = 0; i < n; i++) d[i] = tmp[i];
    for (let i = 0; i < recouvre; i++) { const x = i / recouvre; d[i] = tmp[i] * Math.sqrt(x) + tmp[n + i] * Math.sqrt(1 - x); }
  }
  return b;
}

// Réverbération d'espace commune : bruit stéréo qui décroît, aigus qui s'éteignent d'abord.
function reponseEspace(sr) {
  const R = ESPACE, n = Math.ceil(sr * R.duree), pre = Math.floor(sr * R.preDelai);
  const b = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr });
  const chute = Math.exp(-6.9 / (R.rt60 * sr)), ralenti = Math.exp(-1 / (R.rt60 * 0.3 * sr));
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let s = 777 + c * 4242, lp = 0, env = 1, fc = R.aigusDebut;
    for (let i = pre; i < n; i++) {
      s = (Math.imul(s, 1103515245) + 12345) >>> 0;
      fc = R.aigusFin + (fc - R.aigusFin) * ralenti;
      const x = 2 * Math.PI * fc / sr;
      lp += (x / (1 + x)) * ((s / 2147483648 - 1) - lp);
      const eclos = Math.min(1, (i - pre) / (0.03 * sr));
      d[i] = lp * env * eclos * 0.6;
      env *= chute;
    }
  }
  return b;
}

// --- Atelier de synthèse (dans un OfflineAudioContext) -------------------------------------
function atelier(o, S, bruit) {
  const filtre = (type, f, q = 0.7) => { const b = o.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  // Enveloppe : départ de zéro, montée linéaire (attaque d'au moins 2 ms), puis extinction.
  const env = (param, t, pic, att, tau) => {
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(pic, t + Math.max(0.002, att));
    param.setTargetAtTime(0, t + Math.max(0.002, att), tau);
  };
  function ton({ t = 0, f, f2 = null, glisse = 0.1, onde = 'sine', gain = 0.5, att = 0.003, tau = 0.1, duree = null, filtre: fl = null, vers = S, detune = 0 }) {
    const osc = o.createOscillator();
    osc.type = onde;
    osc.frequency.setValueAtTime(f, t);
    if (f2) osc.frequency.exponentialRampToValueAtTime(f2, t + glisse);
    osc.detune.value = detune;
    const g = o.createGain();
    env(g.gain, t, gain, att, tau);
    let n = osc;
    if (fl) { const b = filtre(...fl); n.connect(b); n = b; }
    n.connect(g).connect(vers);
    osc.start(t);
    osc.stop(t + Math.max(0.002, att) + (duree ?? tau * 8));
    return g;
  }
  function souffle({ t = 0, duree = null, gain = 0.5, att = 0.002, tau = 0.05, type = 'lowpass', f = 1000, f2 = null, glisse = 0.3, q = 0.7, vers = S }) {
    const src = o.createBufferSource();
    src.buffer = bruit; src.loop = true;
    const b = filtre(type, f, q);
    b.frequency.setValueAtTime(f, t);
    if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + glisse);
    const g = o.createGain();
    env(g.gain, t, gain, att, tau);
    src.connect(b).connect(g).connect(vers);
    src.start(t, (t * 7.31) % 1.5);
    src.stop(t + Math.max(0.002, att) + (duree ?? tau * 8));
    return g;
  }
  // Métal : partiels [rapport, amplitude, tenue] d'une plaque ou d'un tube frappé.
  function metal({ t = 0, f, partiels, gain = 0.3, att = 0.002 }) {
    for (const [r, a, tau] of partiels) if (f * r < 12000) ton({ t, f: f * r, gain: gain * a, att, tau });
  }
  // Craquements : petits coups de bruit filtré, épars.
  function craquements({ t = 0, n, sur, gain = 0.15, f = [800, 2000], q = 1.5, a }) {
    for (let i = 0; i < n; i++) souffle({ t: t + a() * sur, gain: gain * (0.4 + 0.6 * a()), tau: 0.008 + a() * 0.02, type: 'bandpass', f: f[0] + a() * (f[1] - f[0]), q });
  }
  return { ton, souffle, metal, craquements, filtre, o, S };
}

// Recettes : (k, a, v) -> sons posés à partir de t = 0 ; a : hasard de la variante,
// v : petit facteur de hauteur propre à la variante.
const R = {
  canon(k, a, v) {
    k.ton({ f: 150 * v, f2: 52, glisse: 0.07, gain: 0.9, tau: 0.055 });
    k.souffle({ gain: 0.45, tau: 0.03, type: 'bandpass', f: 1050 * v, q: 0.9 });
    k.souffle({ gain: 0.16, att: 0.004, tau: 0.11, f: 650 });
    k.metal({ t: 0.004, f: 760 * v, partiels: [[1, 0.22, 0.045], [2.3, 0.1, 0.03]], gain: 0.4 });
  },
  // Roquette : le coup sourd du tube, puis le moteur qui s'éloigne en souffle grave.
  roquette(k, a, v) {
    k.ton({ f: 110 * v, f2: 46, glisse: 0.09, gain: 0.7, att: 0.003, tau: 0.07 });
    k.souffle({ gain: 0.5, att: 0.03, tau: 0.2, type: 'bandpass', f: 1300 * v, f2: 380, glisse: 0.7, q: 0.8 });
    k.souffle({ gain: 0.3, att: 0.05, tau: 0.16, f: 420 });
  },
  'roquette-impact'(k, a, v) {
    k.ton({ f: 105 * v, f2: 36, glisse: 0.22, gain: 0.85, att: 0.003, tau: 0.17 });
    k.souffle({ gain: 0.7, att: 0.003, tau: 0.17, f: 2300 * v, f2: 260, glisse: 0.5 });
    k.craquements({ t: 0.04, n: 5, sur: 0.4, gain: 0.12, f: [700, 1800], a });
  },
  // Arc : claquement sec, grésillement haché, bourdon de transformateur dessous.
  arc(k, a, v) {
    k.souffle({ gain: 0.65, tau: 0.025, type: 'bandpass', f: 1900 * v, q: 0.8 });
    k.craquements({ t: 0.01, n: 14, sur: 0.26, gain: 0.34, f: [900, 2700], q: 1.6, a });
    k.ton({ f: 98 * v, onde: 'sawtooth', gain: 0.32, att: 0.006, tau: 0.11, filtre: ['lowpass', 620, 1.5] });
    k.ton({ f: 72 * v, f2: 44, glisse: 0.1, gain: 0.5, tau: 0.08 });
  },
  'tir-sentinelle'(k, a, v) {
    k.ton({ f: 520 * v, f2: 170, glisse: 0.35, onde: 'triangle', gain: 0.45, att: 0.012, tau: 0.17, filtre: ['lowpass', 1700, 2] });
    k.ton({ f: 260 * v, f2: 90, glisse: 0.4, gain: 0.5, att: 0.01, tau: 0.2 });
    k.souffle({ gain: 0.13, att: 0.01, tau: 0.14, type: 'bandpass', f: 2200, f2: 700, glisse: 0.3, q: 1.2 });
  },
  boost(k, a, v) {
    k.souffle({ gain: 0.6, att: 0.14, tau: 0.32, type: 'bandpass', f: 330 * v, f2: 2100 * v, glisse: 0.6, q: 1.1 });
    k.ton({ f: 68 * v, f2: 105, glisse: 0.5, gain: 0.4, att: 0.12, tau: 0.3 });
  },
  'distorsion-charge'(k) {
    k.ton({ f: 70, f2: 280, glisse: 1.6, onde: 'sawtooth', gain: 0.35, att: 1.45, tau: 0.12, filtre: ['lowpass', 850, 1.5] });
    k.ton({ f: 140, f2: 560, glisse: 1.6, gain: 0.18, att: 1.45, tau: 0.12 });
    k.souffle({ gain: 0.22, att: 1.4, tau: 0.1, type: 'bandpass', f: 300, f2: 2600, glisse: 1.5, q: 1.2 });
  },
  'distorsion-depart'(k) {
    k.ton({ f: 92, f2: 30, glisse: 0.5, gain: 0.9, att: 0.005, tau: 0.4 });
    k.souffle({ gain: 0.6, att: 0.006, tau: 0.5, f: 2400, f2: 200, glisse: 1.5 });
    k.souffle({ gain: 0.3, att: 0.02, tau: 0.6, type: 'bandpass', f: 1700, f2: 450, glisse: 1.4, q: 1 });
  },
  'distorsion-fin'(k) {
    k.souffle({ gain: 0.5, att: 0.06, tau: 0.45, type: 'bandpass', f: 1900, f2: 240, glisse: 1.6, q: 1 });
    k.ton({ f: 120, f2: 45, glisse: 1.2, gain: 0.4, att: 0.04, tau: 0.5 });
  },
  'roche-eclate'(k, a, v) {
    k.ton({ f: 120 * v, f2: 58, glisse: 0.08, gain: 0.6, tau: 0.08 });
    k.craquements({ n: 9, sur: 0.5, gain: 0.35, f: [450, 1700], q: 1.4, a });
    k.souffle({ gain: 0.2, att: 0.01, tau: 0.28, f: 700 });
  },
  'impact-ennemi'(k, a, v) {
    k.souffle({ gain: 0.7, tau: 0.03, f: 1300 * v });
    k.ton({ f: 190 * v, f2: 85, glisse: 0.06, gain: 0.6, tau: 0.05 });
  },
  'impact-rocher'(k, a, v) {
    k.souffle({ gain: 0.5, tau: 0.02, type: 'bandpass', f: 2000 * v, q: 2 });
    k.ton({ f: 600 * v, onde: 'triangle', gain: 0.25, tau: 0.03 });
  },
  'impact-coque'(k, a, v) {
    k.souffle({ gain: 0.65, tau: 0.04, f: 1700 });
    k.ton({ f: 95 * v, f2: 58, glisse: 0.1, gain: 0.7, tau: 0.12 });
    k.metal({ f: 205 * v, partiels: [[1, 0.5, 0.34], [2.76, 0.3, 0.22], [5.4, 0.15, 0.12], [8.93, 0.05, 0.07]], gain: 0.5 });
  },
  'impact-bouclier'(k, a, v) {
    k.ton({ f: 330 * v, f2: 610 * v, glisse: 0.25, gain: 0.45, att: 0.012, tau: 0.17 });
    k.ton({ f: 660 * v, f2: 1220 * v, glisse: 0.25, gain: 0.1, att: 0.012, tau: 0.11 });
    k.souffle({ gain: 0.09, att: 0.012, tau: 0.14, type: 'bandpass', f: 3300, q: 3 });
  },
  'bouclier-tombe'(k, a) {
    k.ton({ f: 520, f2: 110, glisse: 1.1, onde: 'sawtooth', gain: 0.32, att: 0.012, tau: 0.5, filtre: ['lowpass', 1300, 2] });
    k.craquements({ t: 0.05, n: 8, sur: 0.8, gain: 0.12, f: [1800, 3000], q: 2, a });
    k.ton({ f: 82, gain: 0.4, att: 0.02, tau: 0.4 });
  },
  morsure(k, a, v) {
    k.souffle({ gain: 0.6, tau: 0.055, type: 'bandpass', f: 640 * v, q: 1.2 });
    k.souffle({ t: 0.06, gain: 0.45, tau: 0.05, type: 'bandpass', f: 520 * v, q: 1.4 });
    k.ton({ f: 140 * v, f2: 70, glisse: 0.08, gain: 0.4, tau: 0.06 });
  },
  explosion(k, a, v) {
    k.ton({ f: 80 * v, f2: 32, glisse: 0.4, gain: 0.9, att: 0.004, tau: 0.34 });
    k.souffle({ gain: 0.8, att: 0.004, tau: 0.42, f: 3000 * v, f2: 240, glisse: 1 });
    k.souffle({ gain: 0.4, att: 0.03, tau: 0.75, f: 380 });
    k.craquements({ t: 0.05, n: 7, sur: 0.7, gain: 0.14, f: [800, 2000], a });
  },
  'explosion-grosse'(k, a, v) {
    k.ton({ f: 62 * v, f2: 25, glisse: 0.7, gain: 1, att: 0.005, tau: 0.6 });
    k.souffle({ gain: 0.8, att: 0.005, tau: 0.75, f: 2200 * v, f2: 150, glisse: 2 });
    k.souffle({ gain: 0.6, att: 0.06, tau: 1.25, f: 240 });
    k.craquements({ t: 0.1, n: 14, sur: 1.6, gain: 0.13, f: [600, 1800], a });
    k.ton({ t: 0.25, f: 70, f2: 48, glisse: 2, onde: 'sawtooth', gain: 0.18, att: 0.25, tau: 0.9, filtre: ['lowpass', 300, 2] });
  },
  'explosion-vaisseau'(k, a) {
    k.ton({ f: 58, f2: 24, glisse: 0.8, gain: 1, att: 0.005, tau: 0.75 });
    k.souffle({ gain: 0.85, att: 0.005, tau: 0.9, f: 2600, f2: 140, glisse: 2.5 });
    k.ton({ t: 0.38, f: 75, f2: 28, glisse: 0.6, gain: 0.8, att: 0.005, tau: 0.6 });
    k.souffle({ t: 0.38, gain: 0.6, att: 0.005, tau: 0.6, f: 1800, f2: 160, glisse: 1.5 });
    k.souffle({ gain: 0.6, att: 0.1, tau: 1.6, f: 220 });
    k.craquements({ t: 0.1, n: 22, sur: 2.6, gain: 0.13, f: [500, 1800], a });
    k.ton({ t: 0.5, f: 66, f2: 40, glisse: 3, onde: 'sawtooth', gain: 0.2, att: 0.4, tau: 1.2, filtre: ['lowpass', 260, 3] });
  },
  'nid-vague'(k, a, v) {
    k.souffle({ gain: 0.6, att: 0.5, tau: 0.55, type: 'bandpass', f: 160 * v, f2: 380 * v, glisse: 1.4, q: 4 });
    k.ton({ f: 55 * v, f2: 72 * v, glisse: 1.4, onde: 'sawtooth', gain: 0.3, att: 0.6, tau: 0.55, filtre: ['lowpass', 420, 3] });
    k.craquements({ t: 0.3, n: 6, sur: 1.2, gain: 0.12, f: [300, 900], q: 3, a });
  },
  'boss-engage'(k) {
    k.ton({ f: 41, f2: 43.5, glisse: 2.5, onde: 'sawtooth', gain: 0.5, att: 1.2, tau: 0.8, filtre: ['lowpass', 330, 2] });
    k.ton({ f: 61.7, f2: 65, glisse: 2.5, onde: 'sawtooth', gain: 0.3, att: 1.2, tau: 0.8, filtre: ['lowpass', 330, 2], detune: 7 });
    k.souffle({ gain: 0.4, att: 1, tau: 0.7, type: 'bandpass', f: 280, f2: 900, glisse: 1.3, q: 2 });
    k.ton({ t: 1.3, f: 72, f2: 30, glisse: 0.5, gain: 0.8, att: 0.006, tau: 0.5 });
  },
  'boss-phase'(k) {
    k.ton({ f: 55, f2: 49, glisse: 3, onde: 'sawtooth', gain: 0.5, att: 0.3, tau: 1, filtre: ['lowpass', 480, 4] });
    k.ton({ f: 82.4, f2: 73.4, glisse: 3, onde: 'sawtooth', gain: 0.35, att: 0.3, tau: 1, filtre: ['lowpass', 480, 4] });
    k.metal({ f: 118, partiels: [[1, 0.5, 1.2], [2.76, 0.3, 0.8], [5.4, 0.12, 0.5]], gain: 0.4 });
    k.ton({ f: 70, f2: 30, glisse: 0.5, gain: 0.7, att: 0.006, tau: 0.5 });
  },
  'boss-expose'(k) {
    k.metal({ f: 330, partiels: [[1, 0.6, 0.5], [2.4, 0.3, 0.3], [3.9, 0.15, 0.2]], gain: 0.4, att: 0.008 });
    k.ton({ f: 165, gain: 0.3, att: 0.02, tau: 0.4 });
  },
  'boss-mort'(k, a) {
    R['explosion-vaisseau'](k, a);
    k.ton({ t: 0.8, f: 98, f2: 36, glisse: 4.5, onde: 'sawtooth', gain: 0.25, att: 0.5, tau: 1.3, filtre: ['lowpass', 380, 4] });
    k.souffle({ t: 1.2, gain: 0.35, att: 0.8, tau: 1.2, type: 'bandpass', f: 600, f2: 160, glisse: 3, q: 2 });
  },
  'saut-trounoir'(k) {
    k.ton({ f: 140, f2: 28, glisse: 3.2, gain: 0.7, att: 0.6, tau: 0.9 });
    k.souffle({ gain: 0.5, att: 0.4, tau: 1, f: 3000, f2: 120, glisse: 3 });
    k.ton({ f: 70, f2: 35, glisse: 3, onde: 'sawtooth', gain: 0.25, att: 1, tau: 0.8, filtre: ['lowpass', 300, 2] });
    k.ton({ t: 2.9, f: 60, f2: 26, glisse: 0.4, gain: 0.8, att: 0.006, tau: 0.45 });
  },
  'saut-faille'(k, a) {
    k.souffle({ gain: 0.45, att: 1.6, tau: 0.6, type: 'bandpass', f: 260, f2: 2400, glisse: 2.4, q: 1.5 });
    for (let i = 0; i < 4; i++) k.craquements({ t: 0.4 + i * 0.55, n: 5, sur: 0.55, gain: 0.04 + i * 0.025, f: [1000, 2400], q: 2, a });
    for (const r of [1, 1.5, 2.24]) k.ton({ f: 440 * r, gain: 0.08, att: 1.8, tau: 0.7 });
    k.souffle({ t: 2.6, gain: 0.6, att: 0.01, tau: 0.5, f: 2000, f2: 300, glisse: 1 });
  },
  'saut-porte'(k) {
    const penta = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27];
    penta.forEach((d, i) => {
      const f = 392 * 2 ** (d / 12);
      k.ton({ t: i * 0.17, f, gain: 0.12, att: 0.006, tau: 0.35 });
      k.ton({ t: i * 0.17, f: f * 2.76, gain: 0.025, att: 0.006, tau: 0.15 });
    });
    k.souffle({ gain: 0.28, att: 2, tau: 0.8, type: 'bandpass', f: 1200, q: 0.7 });
    k.ton({ t: 2.3, f: 98, gain: 0.45, att: 0.05, tau: 1 });
  },
  pas(k, a, v) {
    k.ton({ f: 105 * v, f2: 64, glisse: 0.03, gain: 0.6, tau: 0.03 });
    k.souffle({ gain: 0.32, tau: 0.018, type: 'bandpass', f: 1350 * v, q: 1 });
    k.souffle({ t: 0.03 + a() * 0.02, gain: 0.07, tau: 0.03, type: 'bandpass', f: 2800 * v, q: 4 });
    k.metal({ f: 430 * v, partiels: [[1, 0.15, 0.05], [2.3, 0.07, 0.03]], gain: 0.5 });
  },
  'pas-echelle'(k, a, v) {
    k.metal({ f: 800 * v, partiels: [[1, 0.4, 0.12], [2.47, 0.2, 0.08], [3.8, 0.08, 0.05]], gain: 0.4 });
    k.ton({ f: 140 * v, f2: 80, glisse: 0.03, gain: 0.4, tau: 0.03 });
    k.souffle({ gain: 0.13, tau: 0.02, type: 'bandpass', f: 1900, q: 1 });
  },
  porte(k, a, v) {
    k.souffle({ gain: 0.32, att: 0.01, tau: 0.17, type: 'bandpass', f: 3000 * v, q: 0.8 });
    k.ton({ f: 90 * v, f2: 125 * v, glisse: 0.6, onde: 'sawtooth', gain: 0.22, att: 0.05, tau: 0.22, duree: 0.8, filtre: ['lowpass', 260, 1] });
    k.souffle({ t: 0.05, gain: 0.22, att: 0.1, tau: 0.24, type: 'bandpass', f: 600 * v, q: 1 });
    k.ton({ t: 0.72, f: 120 * v, f2: 60, glisse: 0.05, gain: 0.6, tau: 0.06 });
    k.metal({ t: 0.72, f: 300 * v, partiels: [[1, 0.3, 0.18], [2.7, 0.15, 0.1]], gain: 0.5 });
    k.souffle({ t: 0.72, gain: 0.28, tau: 0.03, f: 1200 });
  },
  caisse(k, a, v) {
    for (const t of [0, 0.07]) k.metal({ t, f: 1750 * v, partiels: [[1, 0.3, 0.015], [2.1, 0.18, 0.01]], gain: 0.6 });
    let t = 0.16;
    for (let i = 0; i < 14; i++) { k.souffle({ t, gain: 0.16 + 0.08 * Math.sin(i * 0.5), tau: 0.011, type: 'bandpass', f: 880 * v, q: 9 }); t += 0.03 * (1 + 0.35 * a()); }
    k.ton({ t: 0.72, f: 110 * v, f2: 58, glisse: 0.06, gain: 0.5, tau: 0.07 });
    k.souffle({ t: 0.72, gain: 0.2, tau: 0.05, f: 800 });
  },
  console(k, a) {
    const notes = [880, 1175, 1320, 990, 1480];
    for (let i = 0; i < 3; i++) k.ton({ t: i * 0.11, f: notes[(i + Math.floor(a() * 3)) % notes.length], gain: 0.24, att: 0.008, tau: 0.05 });
    k.ton({ t: 0.4, f: 1500, f2: 1900, glisse: 0.12, onde: 'square', gain: 0.04, att: 0.01, tau: 0.08, filtre: ['lowpass', 2400, 0.7] });
  },
  grincement(k, a, v) {
    k.ton({ f: 11 + a() * 6, f2: 22 + a() * 14, glisse: 1.5, onde: 'sawtooth', gain: 0.5, att: 0.3, tau: 0.45, duree: 1.6, filtre: ['bandpass', 700 * v, 18] });
    k.ton({ f: 13 + a() * 6, f2: 26 + a() * 10, glisse: 1.5, onde: 'sawtooth', gain: 0.35, att: 0.35, tau: 0.4, duree: 1.6, filtre: ['bandpass', 1550 * v, 20] });
  },
  goutte(k, a, v) {
    k.ton({ f: 1400 * v, f2: 720 * v, glisse: 0.04, gain: 0.4, tau: 0.04 });
    k.ton({ f: 2100 * v, f2: 1500, glisse: 0.03, gain: 0.08, tau: 0.02 });
  },
  'tir-pied'(k, a, v) {
    k.souffle({ gain: 0.6, tau: 0.03, type: 'bandpass', f: 1250 * v, q: 1 });
    k.ton({ f: 170 * v, f2: 70, glisse: 0.05, gain: 0.7, tau: 0.05 });
    k.souffle({ gain: 0.18, att: 0.004, tau: 0.1, f: 700 });
    k.metal({ t: 0.003, f: 1000 * v, partiels: [[1, 0.1, 0.03], [2.2, 0.05, 0.02]], gain: 0.5 });
  },
  'coup-heros'(k, a, v) {
    k.ton({ f: 120 * v, f2: 60, glisse: 0.07, gain: 0.7, tau: 0.07 });
    k.souffle({ gain: 0.4, tau: 0.04, f: 900 });
    k.metal({ f: 255 * v, partiels: [[1, 0.2, 0.12], [2.7, 0.1, 0.06]], gain: 0.5 });
  },
  'mort-creature'(k, a, v) {
    k.souffle({ gain: 0.5, att: 0.012, tau: 0.2, type: 'bandpass', f: 900 * v, f2: 240, glisse: 0.5, q: 3 });
    k.ton({ f: 180 * v, f2: 58, glisse: 0.6, onde: 'sawtooth', gain: 0.28, att: 0.012, tau: 0.24, filtre: ['lowpass', 700, 4] });
    k.craquements({ t: 0.05, n: 5, sur: 0.4, gain: 0.12, f: [300, 900], q: 3, a });
  },
  stimpak(k) {
    k.metal({ f: 2400, partiels: [[1, 0.25, 0.012], [1.8, 0.15, 0.01]], gain: 0.6 });
    k.souffle({ t: 0.03, gain: 0.16, att: 0.01, tau: 0.17, type: 'bandpass', f: 4200, q: 0.7 });
    k.ton({ t: 0.35, f: 660, gain: 0.2, att: 0.01, tau: 0.1 });
    k.ton({ t: 0.47, f: 880, gain: 0.2, att: 0.01, tau: 0.2 });
  },
  'station-tic'(k, a, v) {
    k.metal({ f: (280 + a() * 400) * v, partiels: [[1, 0.4, 0.4], [2.76, 0.2, 0.25], [5.4, 0.1, 0.15]], gain: 0.45, att: 0.003 });
    k.souffle({ gain: 0.1, tau: 0.02, f: 900 });
  },
  survol(k, a, v) {
    k.ton({ f: 2350 * v, gain: 0.2, att: 0.002, tau: 0.011 });
    k.ton({ f: 1175 * v, gain: 0.1, att: 0.002, tau: 0.01 });
  },
  clic(k, a, v) {
    k.metal({ f: 1500 * v, partiels: [[1, 0.3, 0.02], [2.3, 0.15, 0.012]], gain: 0.6 });
    k.metal({ t: 0.018, f: 1350 * v, partiels: [[1, 0.15, 0.015]], gain: 0.6 });
    k.ton({ f: 320 * v, f2: 200, glisse: 0.03, gain: 0.4, tau: 0.02 });
  },
  fenetre(k) {
    k.souffle({ gain: 0.24, att: 0.025, tau: 0.07, type: 'bandpass', f: 650, f2: 1500, glisse: 0.2, q: 1.2 });
    k.metal({ t: 0.18, f: 1400, partiels: [[1, 0.15, 0.015]], gain: 0.6 });
  },
  achat(k) {
    k.metal({ f: 600, partiels: [[1, 0.2, 0.04], [2.4, 0.1, 0.02]], gain: 0.6 });
    k.ton({ f: 523, onde: 'triangle', gain: 0.3, att: 0.01, tau: 0.12 });
    k.ton({ t: 0.1, f: 784, onde: 'triangle', gain: 0.3, att: 0.01, tau: 0.25 });
    k.ton({ t: 0.1, f: 1046, gain: 0.06, att: 0.01, tau: 0.25 });
  },
  refus(k) {
    for (const t of [0, 0.14]) {
      k.ton({ t, f: 196, onde: 'square', gain: 0.32, att: 0.008, tau: 0.05, duree: 0.12, filtre: ['lowpass', 700, 0.7] });
      k.ton({ t, f: 98, gain: 0.3, att: 0.008, tau: 0.05, duree: 0.12 });
    }
  },
  // Chapitre : indice trouvé (deux notes claires), gardien localisé (accord qui s'ouvre sur un
  // grondement), faisceau rallumé (montée grave puis accord large).
  indice(k) {
    k.ton({ f: 392, onde: 'triangle', gain: 0.3, att: 0.012, tau: 0.3 });
    k.ton({ t: 0.16, f: 587, onde: 'triangle', gain: 0.32, att: 0.012, tau: 0.45 });
    k.ton({ t: 0.16, f: 1174, gain: 0.06, att: 0.02, tau: 0.35 });
    k.ton({ f: 98, gain: 0.3, att: 0.03, tau: 0.35 });
  },
  revelation(k) {
    k.ton({ f: 55, f2: 73, glisse: 1.2, gain: 0.6, att: 0.35, tau: 0.6 });
    k.ton({ f: 110, onde: 'sawtooth', gain: 0.2, att: 0.5, tau: 0.6, filtre: ['lowpass', 480, 1] });
    [[0.25, 294], [0.5, 349], [0.75, 440]].forEach(([t, f]) => k.ton({ t, f, onde: 'triangle', gain: 0.22, att: 0.03, tau: 0.55 }));
    k.souffle({ gain: 0.12, att: 0.5, tau: 0.4, type: 'bandpass', f: 400, f2: 1500, glisse: 1.2, q: 1 });
  },
  faisceau(k) {
    k.ton({ f: 49, f2: 98, glisse: 1.1, gain: 0.7, att: 0.6, tau: 0.8 });
    k.souffle({ gain: 0.25, att: 0.9, tau: 0.5, type: 'bandpass', f: 250, f2: 1900, glisse: 1.2, q: 0.9 });
    [196, 294, 392, 494].forEach((f, i) => k.ton({ t: 0.95 + i * 0.05, f, onde: 'triangle', gain: 0.2, att: 0.04, tau: 0.75 }));
    k.ton({ t: 0.95, f: 98, gain: 0.35, att: 0.03, tau: 0.8 });
  },
  crise(k) {
    for (let i = 0; i < 3; i++) {
      const t = i * 0.55;
      k.ton({ t, f: 220, onde: 'square', gain: 0.25, att: 0.02, tau: 0.12, duree: 0.3, filtre: ['lowpass', 900, 0.7] });
      k.ton({ t: t + 0.25, f: 311, onde: 'square', gain: 0.2, att: 0.02, tau: 0.12, duree: 0.3, filtre: ['lowpass', 900, 0.7] });
      k.ton({ t, f: 110, gain: 0.3, att: 0.02, tau: 0.2 });
    }
  },
};

// Calcule les variantes d'un son dans un OfflineAudioContext (mono), les découpe, ramène
// la fin à zéro et la crête à 0,8.
// Banque d'enregistrements : trois fichiers, découpés d'après banque.json. Le décodeur MP3 peut
// décaler le tout de quelques dizaines de millisecondes : le top du début donne ce décalage.
// Adoucir : un son criard fatigue et sonne maigre. On mesure la part des aigus ; si elle domine, on les
// rabat juste assez (sans décaler la phase), puis on rend la force perdue : le corps du son passe devant.
// GRAVE : enregistrements joués plus lentement, donc plus graves (rapport).
const GRAVE = { 'rj-menace': 0.55, culasse: 0.72, 'sn-mal': 0.68, 'fusee-main': 0.8, membre: 0.7, 'rj-mal': 0.85, 'rj-eveil': 0.85 };
const DOUX = { coupe: 1500, part: 0.075, plancher: 0.05 };
function adoucir(d, sr, boucle = false) {
  const n = d.length, bas = new Float32Array(n), k = 1 - Math.exp(-2 * Math.PI * DOUX.coupe / sr), amorce = boucle ? Math.min(n, 2000) : 0;
  let y = 0, crete = 0, force = 0; for (let i = n - amorce; i < n; i++) y += (d[i] - y) * k;
  for (let i = 0; i < n; i++) { y += (d[i] - y) * k; bas[i] = y; crete = Math.max(crete, Math.abs(d[i])); force += d[i] * d[i]; }
  y = 0; for (let i = amorce - 1; i >= 0; i--) y += (bas[i] - y) * k;
  let eb = 0, eh = 0; for (let i = n - 1; i >= 0; i--) { y += (bas[i] - y) * k; bas[i] = y; const h = d[i] - y; eb += y * y; eh += h * h; }
  if (!(eh > 0) || eh / (eb + eh) <= DOUX.part) return;
  const g = Math.max(DOUX.plancher, Math.min(1, Math.sqrt(DOUX.part * eb / ((1 - DOUX.part) * eh)))); let c2 = 0, f2 = 0;
  for (let i = 0; i < n; i++) { const v = bas[i] + (d[i] - bas[i]) * g; d[i] = v; c2 = Math.max(c2, Math.abs(v)); f2 += v * v; }
  const q = Math.min(Math.sqrt(force / (f2 || 1)), Math.max(0.8, crete) / (c2 || 1)); for (let i = 0; i < n; i++) d[i] *= q;
}
let fichiers = null;
const chargerBanque = () => (fichiers ||= Promise.all(['banque.json', 'banque0.mp3', 'banque1.mp3', 'banque2.mp3'].map((f) => fetch(new URL(`../assets/bruits/${f}`, import.meta.url).href + new URL(import.meta.url).search)))
  .then((l) => { if (l.some((r) => !r.ok)) throw new Error('banque absente'); return Promise.all(l.map((r, i) => (i ? r.arrayBuffer() : r.json()))); }));
async function decouperBanque(ctx) {
  const [plan, ...mp3] = await chargerBanque(), sortie = new Map();
  for (let k = 0; k < mp3.length; k++) await decouper(ctx, plan.lots[k], plan.top, mp3[k], sortie);
  return sortie;
}
async function decouper(ctx, place, haut, mp3, sortie) {
  const tout = await ctx.decodeAudioData(mp3.slice(0)), sr = tout.sampleRate;
  // Jamais getChannelData sur le fichier entier : tout recopier d'un coup fige l'image. Morceau par morceau.
  const lire = (i, n) => { const x = new Float32Array(n); tout.copyFromChannel(x, 0, i); return x; };
  let top = 0;
  const fin = Math.floor(sr * 0.35), tete = lire(0, fin);
  for (let i = 0; i < fin; i++) if (Math.abs(tete[i]) > 0.3) { top = i; break; }
  const decalage = top ? top - Math.round(haut * sr) : 0;
  let t0 = performance.now();
  for (const [nom, l] of Object.entries(place)) {
    const tampons = []; sortie.set(nom, tampons);
    for (const [deb, dur] of l) {
      if (performance.now() - t0 > 5) { await pause(); t0 = performance.now(); } // par petits morceaux : l'image ne saute pas
      const lent = GRAVE[nom] || 1, n = Math.floor(dur * sr / lent), i0 = Math.max(0, Math.round(deb * sr) + decalage);
      const b = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: sr }), d = b.getChannelData(0);
      if (lent === 1) tout.copyFromChannel(d, 0, i0); else { const src = lire(i0, Math.ceil(n * lent) + 2); for (let i = 0; i < n; i++) { const x = i * lent, j = Math.floor(x), u = x - j; d[i] = (src[j] || 0) * (1 - u) + (src[j + 1] || 0) * u; } }
      adoucir(d, sr, nom.startsWith('boucle-'));
      if (!nom.startsWith('boucle-')) { const f = Math.floor(sr * 0.002); for (let i = 0; i < f; i++) { d[i] *= i / f; d[n - 1 - i] *= i / f; } }
      tampons.push(b);
    }
  }
}
async function rendreSon(nom, sr, bruit) {
  const D = SONS[nom], n = D.variantes, longueur = Math.ceil(sr * D.duree);
  const o = new OfflineAudioContext(1, longueur * n, sr);
  for (let i = 0; i < n; i++) {
    // Chaque variante passe par son propre passe-bas doux, ouvert à partir de son début.
    const S = o.createGain(), lp = o.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = COUPE[nom] || 8000; lp.Q.value = 0.5;
    S.connect(lp).connect(o.destination);
    const a = creerAlea(1000 + i * 7919 + nom.length * 31);
    const k = atelier(o, S, bruit);
    const t0 = i * D.duree;
    // Les recettes posent leurs sons à partir de 0 : on décale tout l'atelier de t0.
    const decale = (f) => (opts = {}) => f({ ...opts, t: (opts.t || 0) + t0 });
    const kk = { ...k, ton: decale(k.ton), souffle: decale(k.souffle), metal: decale(k.metal), craquements: (opts) => k.craquements({ ...opts, t: (opts.t || 0) + t0 }) };
    R[nom](kk, a, 1 + (a() - 0.5) * 0.08);
  }
  const rendu = await o.startRendering();
  const source = rendu.getChannelData(0), tampons = [];
  for (let i = 0; i < n; i++) {
    const t = new AudioBuffer({ numberOfChannels: 1, length: longueur, sampleRate: sr });
    const d = t.getChannelData(0);
    d.set(source.subarray(i * longueur, (i + 1) * longueur));
    adoucir(d, sr);
    const f = Math.min(longueur, Math.floor(sr * 0.03));
    for (let j = 0; j < f; j++) d[longueur - 1 - j] *= j / f;
    let crete = 0;
    for (let j = 0; j < longueur; j++) crete = Math.max(crete, Math.abs(d[j]));
    if (crete > 0) { const g = 0.8 / crete; for (let j = 0; j < longueur; j++) d[j] *= g; }
    tampons.push(t);
  }
  return tampons;
}

// --- Moteur ------------------------------------------------------------------------------------
export function creerMoteurSons(ctx, sorties, { cache = null, apres = null } = {}) {
  const sr = ctx.sampleRate;
  // cache : Map de sons déjà calculés à la même fréquence (essais d'écoute), réutilisée.
  const banque = cache || new Map(), actives = new Map(), derniers = new Map(), continus = new Set();
  const stats = { joues: 0, sautes: 0, parNom: {} };
  let bruitTenu = null, libere = false;
  const espace = ctx.createConvolver(), retourEspace = ctx.createGain();
  retourEspace.gain.value = ESPACE.retour;
  sorties.espace.connect(espace).connect(retourEspace).connect(sorties.effets);

  const pret = (async () => {
    await pause(); // le premier geste du joueur rend la main tout de suite
    if (apres) await apres; // apres : promesse (la musique d'abord, ses timbres sont plus longs)
    try { for (const [nom, l] of await decouperBanque(ctx)) if (!banque.has(nom)) banque.set(nom, l); } catch { /* recettes en code */ }
    const bruit = bruitBlanc(sr, 1.5);
    const noms = [...ORDRE, ...Object.keys(SONS).filter((n) => !ORDRE.includes(n))];
    for (const nom of noms) {
      if (libere) return;
      if (!R[nom] || banque.has(nom)) continue;
      banque.set(nom, await rendreSon(nom, sr, bruit));
      await pause();
    }
    for (const [nom, autre] of Object.entries(SECOURS)) if (!banque.has(nom) && banque.has(autre)) banque.set(nom, banque.get(autre));
    bruitTenu = bruitRose(sr, 4);
    await pause();
    espace.buffer = reponseEspace(sr);
  })();

  // etouffe (0 à 1) : derrière une cloison ou une porte, les aigus restent de l'autre côté. salle : ce que la pièce renvoie.
  let salle = 1;
  function jouer(nom, { pan = 0, volume = 1, hauteur = 0, retard = 0, etouffe = 0 } = {}) {
    const D = SONS[nom], liste = banque.get(nom);
    if (libere || !D || !liste || !(volume > 0.001)) return null;
    const t = ctx.currentTime + Math.max(0, retard);
    const d = derniers.get(nom) || { t: -9, v: -1, rafale: 0 };
    if (t - d.t < D.ecart) { stats.sautes++; return null; }
    let db = D.gain + (Math.random() * 2 - 1) * (D.volumeAlea || 0);
    if (D.rafale) { d.rafale = t - d.t < D.rafale.fenetre ? Math.max(D.rafale.plancher, d.rafale - D.rafale.baisse) : 0; db += d.rafale; }
    const v = liste.length > 1 ? (d.v + 1 + Math.floor(Math.random() * (liste.length - 1))) % liste.length : 0;
    d.t = t; d.v = v;
    derniers.set(nom, d);
    // Limite de voix : la plus ancienne s'efface en 30 ms (jamais coupée net).
    let act = actives.get(nom);
    if (!act) { act = []; actives.set(nom, act); }
    while (act.length >= D.voix) {
      const o = act.shift();
      o.g.gain.cancelScheduledValues(t);
      o.g.gain.setValueAtTime(o.g.gain.value, t);
      o.g.gain.setTargetAtTime(0, t, 0.01);
      try { o.src.stop(t + 0.08); } catch { /* déjà arrêtée */ }
    }
    const src = ctx.createBufferSource();
    src.buffer = liste[v];
    src.playbackRate.value = 2 ** ((hauteur + (Math.random() * 2 - 1) * (D.hauteur || 0)) / 12);
    const g = ctx.createGain(), p = ctx.createStereoPanner();
    g.gain.value = 10 ** (db / 20) * volume * (1 - 0.4 * etouffe);
    p.pan.value = borne(pan, -1, 1);
    let f = null; if (etouffe > 0.02) { f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = 9000 * (380 / 9000) ** Math.min(1, etouffe); }
    (f ? src.connect(f) : src).connect(g).connect(p).connect(sorties[D.bus]);
    let e = null;
    if (D.espace) { e = ctx.createGain(); e.gain.value = Math.min(1, D.espace * (D.bus === 'interface' ? 1 : salle) * (1 + etouffe)); p.connect(e).connect(sorties.espace); }
    src.start(t);
    const voix = { src, g, t };
    act.push(voix);
    src.onended = () => {
      src.disconnect(); f?.disconnect(); g.disconnect(); p.disconnect(); e?.disconnect();
      const i = act.indexOf(voix);
      if (i >= 0) act.splice(i, 1);
    };
    if (D.esquive) sorties.esquiver?.(D.esquive);
    stats.joues++;
    stats.parNom[nom] = (stats.parNom[nom] || 0) + 1;
    return voix;
  }

  // --- Sons tenus -------------------------------------------------------------------------
  const CONSTRUIRE = {
    reacteur(n, D) {
      const corps = n.boucle('boucle-reacteur'), poussee = n.boucle('boucle-poussee');
      if (corps && poussee) {
        const lp = n.filtre('lowpass', 500, 0.6), g = n.gain(0.8), lp2 = n.filtre('lowpass', 900, 0.6), g2 = n.gain(0);
        corps.connect(lp).connect(g).connect(n.sortie); poussee.connect(lp2).connect(g2).connect(n.sortie);
        return (c, t, tau) => {
          const vit = borne(c.vitesse ?? 0, 0, 1), bo = borne(c.boost ?? 0, 0, 1);
          corps.playbackRate.setTargetAtTime(0.85 + 0.4 * vit, t, tau); lp.frequency.setTargetAtTime(420 + 1400 * vit, t, tau);
          poussee.playbackRate.setTargetAtTime(0.85 + 0.3 * vit + 0.25 * bo, t, tau); lp2.frequency.setTargetAtTime(500 + 2200 * vit + 3000 * bo, t, tau);
          g2.gain.setTargetAtTime(0.55 * vit + 0.55 * bo, t, tau);
        };
      }
      const lp = n.filtre('lowpass', D.souffle[0], 0.6), gb = n.gain(0.7);
      n.bruit().connect(lp).connect(gb).connect(n.sortie);
      const lpo = n.filtre('lowpass', 170, 0.8), go = n.gain(0.5);
      const os = [n.osc('sawtooth', D.grondement), n.osc('sawtooth', D.grondement * 1.008)];
      for (const o of os) o.connect(lpo);
      lpo.connect(go).connect(n.sortie);
      const bp = n.filtre('bandpass', D.boost, 1), gboost = n.gain(0);
      n.bruit().connect(bp).connect(gboost).connect(n.sortie);
      return (c, t, tau) => {
        const vit = borne(c.vitesse ?? 0, 0, 1);
        lp.frequency.setTargetAtTime(D.souffle[0] + (D.souffle[1] - D.souffle[0]) * vit * vit, t, tau);
        gb.gain.setTargetAtTime(0.45 + 0.55 * vit, t, tau);
        for (const o of os) o.frequency.setTargetAtTime(D.grondement * (1 + 0.35 * vit) * (o === os[1] ? 1.008 : 1), t, tau);
        gboost.gain.setTargetAtTime(0.5 * borne(c.boost ?? 0, 0, 1), t, tau);
      };
    },
    distorsion(n, D) {
      const b = n.boucle('boucle-distorsion');
      if (b) {
        const lp = n.filtre('lowpass', 800, 0.6), g = n.gain(0.8);
        b.connect(lp).connect(g).connect(n.sortie);
        return (c, t, tau) => { const i = borne(c.intensite ?? 1, 0, 1); b.playbackRate.setTargetAtTime(0.8 + 0.5 * i, t, tau); lp.frequency.setTargetAtTime(700 + 5200 * i, t, tau); };
      }
      const lp = n.filtre('lowpass', 160, 0.7), gg = n.gain(0.8);
      n.bruit().connect(lp).connect(gg).connect(n.sortie);
      const bp = n.filtre('bandpass', D.air[0], 1.4), ga = n.gain(0.35);
      n.bruit().connect(bp).connect(ga).connect(n.sortie);
      const o = n.osc('sine', D.grave), go = n.gain(0.35);
      o.connect(go).connect(n.sortie);
      return (c, t, tau) => {
        const i = borne(c.intensite ?? 1, 0, 1);
        bp.frequency.setTargetAtTime(D.air[0] + (D.air[1] - D.air[0]) * i, t, tau);
        o.frequency.setTargetAtTime(D.grave * (1 + 0.3 * i), t, tau);
        ga.gain.setTargetAtTime(0.2 + 0.3 * i, t, tau);
      };
    },
    laser(n, D) {
      const b = n.boucle('boucle-laser'), roche = n.boucle('boucle-roche');
      if (b && roche) {
        const g = n.gain(0.8), gr = n.gain(0);
        b.connect(g).connect(n.sortie); roche.connect(gr).connect(n.sortie);
        return (c, t, tau) => { const k = borne(c.grain ?? 0, 0, 1); gr.gain.setTargetAtTime(0.7 * k, t, tau); b.playbackRate.setTargetAtTime(1 - 0.07 * k, t, tau); };
      }
      const lp = n.filtre('lowpass', D.filtre, 3), gt = n.gain(0.5);
      const os = [n.osc('sawtooth', D.note), n.osc('sawtooth', D.note * 1.012)];
      const lfo = n.osc('sine', 6.5), prof = n.gain(9);
      lfo.connect(prof);
      for (const o of os) { o.connect(lp); prof.connect(o.detune); }
      lp.connect(gt).connect(n.sortie);
      const bp = n.filtre('bandpass', 3000, 5), gh = n.gain(0.06);
      n.bruit().connect(bp).connect(gh).connect(n.sortie);
      // Grain du minage : bruit filtré haché par un battement lent.
      const bg = n.filtre('bandpass', D.grain, 3), gg = n.gain(0), hache = n.osc('square', 14), profG = n.gain(0);
      hache.connect(profG).connect(gg.gain);
      n.bruit().connect(bg).connect(gg).connect(n.sortie);
      return (c, t, tau) => {
        const gr = borne(c.grain ?? 0, 0, 1);
        gg.gain.setTargetAtTime(0.25 * gr, t, tau);
        profG.gain.setTargetAtTime(0.2 * gr, t, tau);
        lp.frequency.setTargetAtTime(D.filtre * (1 - 0.3 * gr), t, tau);
      };
    },
    // RT : deux notes graves qui battent l'une contre l'autre, sous un filtre qui respire.
    tracteur(n, D) {
      const b = n.boucle('boucle-tracteur');
      if (b) { b.connect(n.sortie); return () => {}; }
      const lp = n.filtre('lowpass', 420, 2), g = n.gain(0.6);
      for (const o of [n.osc('triangle', D.note), n.osc('triangle', D.note * 1.5 + D.bat), n.osc('sawtooth', D.note + 0.7)]) o.connect(lp);
      const lfo = n.osc('sine', D.bat / 4), prof = n.gain(130);
      lfo.connect(prof).connect(lp.frequency);
      lp.connect(g).connect(n.sortie);
      return () => {};
    },
    vol(n, D) {
      const air = n.boucle('boucle-poussee') || n.bruit(), mot = n.boucle('boucle-tracteur'), bp = n.filtre('bandpass', D.bande[0], 1.1), ga = n.gain(1.1), gm = n.gain(0.8), lp = n.filtre('lowpass', 900, 0.6);
      air.connect(bp).connect(ga).connect(n.sortie); const o = mot || n.osc('sawtooth', D.grave); o.connect(lp).connect(gm).connect(n.sortie);
      const lfo = n.osc('sine', 13), prof = n.gain(0.22); lfo.connect(prof).connect(ga.gain); // les pales battent
      return (c, t, tau) => {
        const v = borne(c.vitesse ?? 0, 0, 1), x = borne(c.vise ?? 0, 0, 1);
        bp.frequency.setTargetAtTime(D.bande[0] + (D.bande[1] - D.bande[0]) * (0.35 * v + 0.65 * x), t, tau); lfo.frequency.setTargetAtTime(11 + 6 * v + 12 * x, t, tau);
        if (mot) mot.playbackRate.setTargetAtTime(1.15 + 0.25 * v + 0.75 * x, t, tau); else o.frequency.setTargetAtTime(D.grave * (1 + 0.3 * v + 0.8 * x), t, tau);
        lp.frequency.setTargetAtTime(borne(1 - (c.etouffe ?? 0), 0.15, 1) * (900 + 1100 * x), t, tau);
      };
    },
    'dehors-nid': dehors, 'dehors-troudenoir': dehors, 'dehors-faille': dehors, 'dehors-porte': dehors,
    station: (n, D) => ambianceTenue(n, D),
    epave: (n, D) => ambianceTenue(n, D),
  };
  // Ce qui est dehors, senti par la coque : plus on approche (force, 0 à 1), plus c'est clair et rapide.
  function dehors(n, D) {
    const b = n.boucle(D.boucle), lp = n.filtre('lowpass', D.sourd[0], 0.7); (b || n.bruit()).connect(lp).connect(n.sortie);
    return (c, t, tau) => { const f = borne(c.force ?? 0, 0, 1); lp.frequency.setTargetAtTime(D.sourd[0] * (D.sourd[1] / D.sourd[0]) ** f, t, tau); b?.playbackRate.setTargetAtTime(0.85 + 0.3 * f, t, tau); };
  }
  function ambianceTenue(n, D) {
    const b = n.boucle(D.boucle);
    if (b) {
      b.connect(n.sortie);
      // Dans l'épave : la respiration dans le casque, plus forte quand la visière cède.
      const air = D.respire ? n.boucle('boucle-souffle') : null, g = n.gain(0);
      air?.connect(g).connect(n.sortie);
      return (c, t, tau) => { if (air) { const e = borne(c.effort ?? 0, 0, 1); g.gain.setTargetAtTime(c.casque ? 0.25 + 0.75 * e : 0, t, tau); air.playbackRate.setTargetAtTime(0.9 + 0.35 * e, t, tau); } };
    }
    const os = [n.osc('sine', D.bourdon), n.osc('sine', D.bourdon * 2.003), n.osc('sine', D.bourdon * 3.01)];
    const gos = [0.5, 0.25, 0.08].map((x) => n.gain(x));
    const lp = n.filtre('lowpass', 320, 0.7);
    os.forEach((o, i) => o.connect(gos[i]).connect(lp));
    lp.connect(n.sortie);
    const lv = n.filtre('lowpass', D.vent, 0.6), gv = n.gain(0.5), lfo = n.osc('sine', D.souffle), prof = n.gain(0.3);
    lfo.connect(prof).connect(gv.gain);
    n.bruit().connect(lv).connect(gv).connect(n.sortie);
    return () => {};
  }

  function continu(nom) {
    const D = CONTINUS[nom];
    const cible = { niveau: 0, pan: 0 };
    let noeuds = null, tZero = 0;
    const c = {
      nom,
      get actif() { return Boolean(noeuds); },
      regler(p = {}) {
        Object.assign(cible, p);
        if (libere || !D) return;
        const t = ctx.currentTime;
        if (!noeuds && cible.niveau > 0.001 && bruitTenu) noeuds = construireTenu(nom, D);
        if (!noeuds) return;
        const tau = D.lissage;
        noeuds.sortie.gain.setTargetAtTime(10 ** (D.gain / 20) * borne(cible.niveau, 0, 1.5), t, tau);
        noeuds.pan.pan.setTargetAtTime(borne(cible.pan || 0, -1, 1), t, tau);
        noeuds.appliquer(cible, t, tau);
        if (cible.niveau > 0.001) tZero = 0; else if (!tZero) tZero = t;
      },
      // Débranche le son resté au niveau 0 assez longtemps (il est alors silencieux).
      ranger() {
        if (!noeuds || !tZero) return;
        if (ctx.currentTime - tZero > Math.max(D.repos, D.lissage * 8)) { noeuds.liberer(); noeuds = null; tZero = 0; }
      },
      arreter() { cible.niveau = 0; c.regler(); },
    };
    continus.add(c);
    return c;
  }

  function construireTenu(nom, D) {
    const sources = [], noeuds = [];
    const sortie = ctx.createGain(), pan = ctx.createStereoPanner();
    sortie.gain.value = 0;
    sortie.connect(pan).connect(sorties[D.bus]);
    noeuds.push(sortie, pan);
    const n = {
      sortie,
      gain(v) { const g = ctx.createGain(); g.gain.value = v; noeuds.push(g); return g; },
      filtre(type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; noeuds.push(b); return b; },
      osc(type, f) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); sources.push(o); return o; },
      // Boucle enregistrée ; null si la banque manque.
      boucle(b, vitesse = 1) { const l = banque.get(b); if (!l) return null; const s = ctx.createBufferSource(); s.buffer = l[0]; s.loop = true; s.playbackRate.value = vitesse; s.start(ctx.currentTime, Math.random() * l[0].duration); sources.push(s); return s; },
      bruit() { const s = ctx.createBufferSource(); s.buffer = bruitTenu; s.loop = true; s.start(ctx.currentTime, Math.random() * 3); sources.push(s); return s; },
    };
    const appliquer = CONSTRUIRE[nom](n, D);
    return {
      sortie, pan, appliquer,
      liberer() {
        for (const s of sources) { try { s.stop(); } catch { /* déjà arrêtée */ } s.disconnect(); }
        for (const x of noeuds) x.disconnect();
      },
    };
  }

  return {
    pret,
    salle(k = 1) { salle = k; },
    jouer,
    continu,
    ranger() { for (const c of continus) c.ranger(); },
    etat() {
      let voix = 0;
      for (const l of actives.values()) voix += l.length;
      const parSon = {};
      for (const [n, l] of actives) if (l.length) parSon[n] = l.length;
      return { pret: Object.keys(SONS).every((n) => banque.has(n)) && Boolean(espace.buffer), sons: banque.size, voix, parSon, continusActifs: [...continus].filter((c) => c.actif).map((c) => c.nom), ...stats, parNom: { ...stats.parNom } };
    },
    liberer() {
      libere = true;
      for (const c of continus) c.arreter();
      for (const l of actives.values()) for (const o of l) { try { o.src.stop(); } catch { /* déjà arrêtée */ } }
    },
  };
}

// --- Le moteur du jeu, branché sur audio.js ---------------------------------------------------
let moteur = null;
const enAttente = new Set(); // sons tenus demandés avant le premier geste
// Coût sur le fil principal (ms) : total, pire, et les 256 derniers appels (médiane, 95e centile).
const cout = { appels: 0, ms: 0, max: 0, derniers: [] };
const centile = (l, p) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };

// sonsApres(fn) : le calcul attend la promesse fn() (src/sonsJeu.js : les timbres de la musique).
let apres = null;
export function sonsApres(fn) { apres = fn; }

audio.surPret((ctx) => {
  moteur = creerMoteurSons(ctx, {
    effets: audio.bus.effets, ambiance: audio.bus.ambiance, interface: audio.bus.interface,
    espace: audio.espace, esquiver: (db) => audio.esquiver(db),
  }, { apres: apres?.() });
  moteur.pret.then(() => { for (const c of enAttente) c.reprendre(); });
  setInterval(() => moteur.ranger(), 1000);
});

export function jouerSon(nom, options) {
  // Contexte en pause (son coupé, onglet caché) : son temps est figé, tout ce qu'on lancerait
  // partirait d'un coup à la reprise.
  if (!moteur || audio.contexte?.state !== 'running') return null;
  const d0 = performance.now();
  const r = moteur.jouer(nom, options);
  const d = performance.now() - d0;
  cout.appels++; cout.ms += d; cout.max = Math.max(cout.max, d);
  cout.derniers[cout.appels % 256] = d;
  return r;
}

// Son tenu : on peut le régler avant que l'audio existe ; il prend vie au premier geste.
export function sonContinu(nom) {
  let reel = null, dernier = {};
  const c = {
    regler(p) {
      Object.assign(dernier, p);
      if (!reel && moteur) reel = moteur.continu(nom);
      if (reel) reel.regler(p); else enAttente.add(c);
    },
    reprendre() { if (!reel && moteur) reel = moteur.continu(nom); reel?.regler(dernier); },
    arreter() { c.regler({ niveau: 0 }); },
    get actif() { return Boolean(reel?.actif); },
  };
  return c;
}

export const sons = {
  // Ce que la pièce renvoie (1 : comme partout) : SALLES, data/sons.js.
  salle(k = 1) { moteur?.salle(k); },
  jouer: (nom, options) => jouerSon(nom, options),
  etat() { return { ...(moteur?.etat() ?? { pret: false, sons: 0, voix: 0, parSon: {}, continusActifs: [], joues: 0, sautes: 0, parNom: {} }), cout: { appels: cout.appels, ms: cout.ms, max: cout.max, mediane: centile(cout.derniers, 0.5), p95: centile(cout.derniers, 0.95) } }; },
};
