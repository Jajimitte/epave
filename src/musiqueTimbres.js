// Timbres de la musique (E12), tous fabriqués en code : aucun fichier audio.
//
// fabriquerTimbres(ctx) -> Promise de la banque { piano, cloche, frappe, tambours, pouls,
// grincements, bruit, ir, ondes }, préparée une fois par contexte audio :
// - piano, cloche : { hauteurs: [midi...], tampons: [AudioBuffer...] } ; choisir() donne le
//   tampon le plus proche et la vitesse de lecture qui le transpose à la hauteur voulue.
// - frappe, pouls : un AudioBuffer et sa hauteur ; tambours : { sourd, grave, tom } ;
//   grincements : [AudioBuffer...] (variantes).
// - bruit : bruit rose stéréo de 4 s qui boucle sans raccord ; ir : réponse de la
//   réverbération d'espace (stéréo, queue longue qui s'assombrit).
// - ondes : PeriodicWave des nappes (chaude, froide, sombre, verre), voir ONDES.
// Les notes enregistrées (piano, cloches, tambours...) sont calculées dans des
// OfflineAudioContext, un petit lot à la fois : le navigateur les rend hors du fil
// principal, sur un seul cœur, sans à-coup d'image.
// Seuls le bruit et la réponse de la réverbération (calculs courts) sont faits ici.

import { TIMBRES, ONDES, MIXAGE } from '../data/musique.js';

export const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

// Banque de notes : le tampon le plus proche de la hauteur voulue, et sa vitesse.
export function choisir(banque, midi) {
  const h = banque.hauteurs;
  let k = 0;
  for (let i = 1; i < h.length; i++) if (Math.abs(h[i] - midi) < Math.abs(h[k] - midi)) k = i;
  return { tampon: banque.tampons[k], vitesse: 2 ** ((midi - h[k]) / 12) };
}

const pause = () => new Promise((r) => { setTimeout(r, 0); });

// Rend une suite de notes par petits lots (un OfflineAudioContext à la fois, `lot` notes
// chacun), puis découpe chaque note. Un lot à la fois : le rendu n'occupe qu'un cœur du
// processeur, et le jeu garde les autres (aucune image figée au premier clic).
async function rendreSerie(sr, nombre, duree, construire, lot = 4) {
  const longueur = Math.ceil(sr * duree);
  const tampons = [];
  for (let debut = 0; debut < nombre; debut += lot) {
    const n = Math.min(lot, nombre - debut);
    const o = new OfflineAudioContext(1, longueur * n, sr);
    const bruit = bruitBlanc(o, 0.5);
    for (let i = 0; i < n; i++) construire(o, o.destination, debut + i, i * duree, bruit);
    const rendu = await o.startRendering();
    const source = rendu.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const t = new AudioBuffer({ numberOfChannels: 1, length: longueur, sampleRate: sr });
      const d = t.getChannelData(0);
      d.set(source.subarray(i * longueur, (i + 1) * longueur));
      // Dernières 40 ms ramenées à zéro : une note coupée en fin de tampon ne claque jamais.
      const f = Math.min(longueur, Math.floor(sr * 0.04));
      for (let k = 0; k < f; k++) d[longueur - 1 - k] *= k / f;
      // Chaque note ramenée au même crête (0,8) : le volume se règle ensuite à la lecture.
      let crete = 0;
      for (let k = 0; k < longueur; k++) crete = Math.max(crete, Math.abs(d[k]));
      if (crete > 0) { const g = 0.8 / crete; for (let k = 0; k < longueur; k++) d[k] *= g; }
      tampons.push(t);
    }
    await pause();
  }
  return tampons;
}

function bruitBlanc(ctx, duree) {
  const n = Math.ceil(ctx.sampleRate * duree);
  const b = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: ctx.sampleRate });
  const d = b.getChannelData(0);
  let s = 12345;
  for (let i = 0; i < n; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; d[i] = s / 2147483648 - 1; }
  return b;
}

// Enveloppe de partiel : attaque courte, chute rapide vers `reste`, puis longue extinction.
function enveloppe(g, t0, amp, attaque, tauRapide, reste, tauLent) {
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(amp, t0 + attaque);
  g.gain.setTargetAtTime(amp * reste, t0 + attaque, tauRapide);
  g.gain.setTargetAtTime(0, t0 + attaque + tauRapide * 2.5, tauLent);
}

// Piano feutré : partiels légèrement inharmoniques (cordes raides), deux cordes à peine
// désaccordées par partiel (battements lents), aigus qui s'éteignent avant les graves,
// marteau de feutre (souffle bref), le tout adouci par un filtre. Une note mono.
function notePiano(o, sortie, midi, t0, bruit) {
  const P = TIMBRES.piano;
  const f0 = mtof(midi);
  const fin = t0 + P.duree;
  const filtre = o.createBiquadFilter();
  filtre.type = 'lowpass';
  filtre.frequency.value = Math.min(7500, f0 * 10 + 600);
  filtre.Q.value = 0.4;
  filtre.connect(sortie);
  const tauLent = Math.max(0.9, Math.min(7, 6 * (mtof(48) / f0) ** 0.5));
  const B = P.inharmonie * (1 + Math.max(0, midi - 60) / 24);
  for (let n = 1; n <= 12; n++) {
    const fn = n * f0 * Math.sqrt(1 + B * n * n);
    if (fn > 9000) break;
    // Marteau frappant vers 1/9 de la corde : quelques partiels plus faibles.
    const position = 0.3 + 0.7 * Math.abs(Math.sin(Math.PI * n * P.feutre * 0.9 + 0.2));
    // Dans le grave, la fondamentale d'un piano est plus faible que ses premiers partiels.
    const fond = n === 1 ? Math.min(1, (f0 / 160) ** 0.8) : n === 2 ? Math.min(1, (f0 / 90) ** 0.5) : 1;
    const amp = (0.34 / n ** 1.45) * position * fond;
    const g = o.createGain();
    const tau = tauLent / (1 + 0.5 * (n - 1));
    enveloppe(g, t0, amp, 0.004 + 0.0012 * n, tau * 0.09, 0.42, tau);
    g.connect(filtre);
    for (const d of [-1, 1]) {
      const osc = o.createOscillator();
      osc.frequency.value = fn * (1 + d * P.desaccord * (0.6 + 0.08 * n));
      osc.connect(g);
      osc.start(t0);
      osc.stop(fin);
    }
  }
  const m = o.createBufferSource();
  m.buffer = bruit;
  const bp = o.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = Math.min(4000, f0 * 3); bp.Q.value = 0.7;
  const gm = o.createGain();
  gm.gain.setValueAtTime(0, t0);
  gm.gain.linearRampToValueAtTime(P.marteau, t0 + 0.002);
  gm.gain.setTargetAtTime(0, t0 + 0.002, 0.012);
  m.connect(bp).connect(gm).connect(filtre);
  m.start(t0, (midi * 0.031) % 0.3, 0.2);
}

// Cloche : partiels inharmoniques doublés (deux modes proches qui battent), longue tenue.
function noteCloche(o, sortie, f0, t0, partiels, tenue, bruit, duree) {
  for (const [rapport, amp, tenueRel] of partiels) {
    const f = f0 * rapport;
    if (f > 12000) continue;
    const g = o.createGain();
    const tau = tenue * tenueRel / 3;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(amp * 0.22, t0 + 0.003);
    g.gain.setTargetAtTime(0, t0 + 0.003, tau);
    g.connect(sortie);
    for (const d of [0, 0.0009 + rapport * 0.0003]) {
      const osc = o.createOscillator();
      osc.frequency.value = f * (1 + d);
      osc.connect(g);
      osc.start(t0);
      osc.stop(t0 + duree);
    }
  }
  const m = o.createBufferSource();
  m.buffer = bruit;
  const hp = o.createBiquadFilter();
  hp.type = 'bandpass'; hp.frequency.value = Math.min(6000, f0 * 4); hp.Q.value = 1.2;
  const gm = o.createGain();
  gm.gain.setValueAtTime(0.025, t0);
  gm.gain.setTargetAtTime(0, t0, 0.006);
  m.connect(hp).connect(gm).connect(sortie);
  m.start(t0, 0.1, 0.1);
}

// Tambour sourd : membrane dont la hauteur retombe, deuxième mode, souffle feutré, légère
// saturation douce.
function noteTambour(o, sortie, t0, [f, depart, tenue], bruit) {
  const sat = o.createWaveShaper();
  const courbe = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; courbe[i] = Math.tanh(1.6 * x) / Math.tanh(1.6); }
  sat.curve = courbe;
  const lp = o.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 1800;
  sat.connect(lp).connect(sortie);
  for (const [mult, amp, t] of [[1, 0.8, tenue], [1.59, 0.22, tenue * 0.45]]) {
    const osc = o.createOscillator();
    osc.frequency.setValueAtTime(f * mult * depart, t0);
    osc.frequency.exponentialRampToValueAtTime(f * mult, t0 + 0.07);
    const g = o.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.003);
    g.gain.setTargetAtTime(0, t0 + 0.003, t);
    osc.connect(g).connect(sat);
    osc.start(t0);
    osc.stop(t0 + 1.4);
  }
  const m = o.createBufferSource();
  m.buffer = bruit;
  const bp = o.createBiquadFilter();
  bp.type = 'lowpass'; bp.frequency.value = 520;
  const gm = o.createGain();
  gm.gain.setValueAtTime(0.35, t0);
  gm.gain.setTargetAtTime(0, t0, 0.025);
  m.connect(bp).connect(gm).connect(sat);
  m.start(t0, 0.2, 0.2);
}

// Pulsation grave : sinus et deux harmoniques, attaque ronde, chute courte.
function notePouls(o, sortie, t0) {
  const P = TIMBRES.pouls;
  const f = mtof(P.hauteur);
  for (const [n, a] of [[1, 0.75], [2, 0.3], [3, 0.1]]) {
    const osc = o.createOscillator();
    osc.frequency.value = f * n;
    const g = o.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(a, t0 + 0.008);
    g.gain.setTargetAtTime(0, t0 + 0.008, P.tenue / (n * 0.7 + 0.3));
    osc.connect(g).connect(sortie);
    osc.start(t0);
    osc.stop(t0 + P.duree);
  }
}

// Grincement : frottement métal contre métal. Une suite d'à-coups (adhérence puis
// glissement) à cadence irrégulière excite des modes résonants étroits qui glissent un peu.
function noteGrincement(o, sortie, i, t0) {
  const G = TIMBRES.grincements;
  const sr = o.sampleRate;
  const n = Math.ceil(G.duree * sr);
  const exc = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: sr });
  const d = exc.getChannelData(0);
  let s = 777 + i * 9301;
  const hasard = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const cadence = 14 + hasard() * 30, ampleur = 0.4 + hasard() * 0.5, phase = hasard() * 6.28, vagues = 1 + hasard() * 2;
  let t = 0.05;
  while (t < G.duree - 0.05) {
    const x = t / G.duree;
    const env = Math.sin(Math.PI * x) ** 0.7;
    const k = Math.floor(t * sr);
    const a = env * (0.5 + 0.5 * hasard());
    for (let j = 0; j < 40 && k + j < n; j++) d[k + j] += a * (hasard() * 2 - 1) * Math.exp(-j / 8);
    const r = cadence * (1 + ampleur * Math.sin(phase + x * 6.28 * vagues));
    t += (1 / r) * (0.7 + 0.6 * hasard());
  }
  const src = o.createBufferSource();
  src.buffer = exc;
  const somme = o.createGain();
  somme.gain.value = 0.9;
  const hp = o.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 180;
  somme.connect(hp).connect(sortie);
  const decal = 0.75 + hasard() * 0.5;
  G.modes.forEach((f0, m) => {
    const bp = o.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 22 + m * 6;
    const f = f0 * decal * (1 + (hasard() - 0.5) * 0.08);
    bp.frequency.setValueAtTime(f, t0);
    bp.frequency.linearRampToValueAtTime(f * (1 + (hasard() - 0.3) * 0.08), t0 + G.duree);
    const g = o.createGain();
    g.gain.value = (0.6 + hasard()) / (1 + m * 0.35);
    src.connect(bp).connect(g).connect(somme);
  });
  src.start(t0);
}

// Bruit rose stéréo (filtre de Paul Kellet), bouclé sans raccord (fin fondue dans le début).
function bruitRose(sr, duree) {
  const n = Math.ceil(sr * duree), recouvre = Math.floor(sr * 0.25);
  const b = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr });
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    const tmp = new Float32Array(n + recouvre);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, s = 99 + c * 7777;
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

// Réverbération d'espace : bruit stéréo décorrélé qui décroît (rt60), dont les aigus
// s'éteignent plus vite que les graves, avec une éclosion douce au début (son lointain) et
// quelques premières réflexions.
function reponseEspace(sr) {
  const R = MIXAGE.reverb;
  const n = Math.ceil(sr * R.duree), pre = Math.floor(sr * R.preDelai);
  const b = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr });
  const chute = Math.exp(-6.9 / (R.rt60 * sr));
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let s = 4242 + c * 31337, lp = 0, env = 1, fc = R.aigusDebut;
    const ralenti = Math.exp(-1 / (R.rt60 * 0.3 * sr));
    for (let i = pre; i < n; i++) {
      s = (Math.imul(s, 1103515245) + 12345) >>> 0;
      const w = s / 2147483648 - 1;
      fc = R.aigusFin + (fc - R.aigusFin) * ralenti;
      const x = 2 * Math.PI * fc / sr;
      lp += (x / (1 + x)) * (w - lp);
      const eclos = Math.min(1, (i - pre) / (R.eclosion * sr));
      d[i] = lp * env * eclos * eclos;
      env *= chute;
    }
    for (let k = 0; k < 6; k++) {
      const i = pre + Math.floor(sr * (0.011 + k * 0.013 + c * 0.004));
      if (i < n) d[i] += (c === k % 2 ? 0.5 : 0.3) * 0.7 ** k;
    }
  }
  return b;
}

// Ondes des nappes : harmoniques en 1/n^pente, pairs pondérés, fondamentale réglable.
function onde(ctx, { harmoniques, pente, pairs, fondamentale = 1 }) {
  const reel = new Float32Array(harmoniques + 1), imag = new Float32Array(harmoniques + 1);
  for (let n = 1; n <= harmoniques; n++) imag[n] = (n === 1 ? fondamentale : 1) * (n % 2 ? 1 : pairs) / n ** pente;
  return ctx.createPeriodicWave(reel, imag);
}

export async function fabriquerTimbres(ctx) {
  const sr = ctx.sampleRate;
  const P = TIMBRES.piano, C = TIMBRES.cloche, F = TIMBRES.frappe, T = TIMBRES.tambours, G = TIMBRES.grincements;
  const hauteursPiano = [];
  for (let m = P.de; m <= P.a; m += P.pas) hauteursPiano.push(m);
  const nomsTambours = Object.keys(T);
  const piano = await rendreSerie(sr, hauteursPiano.length, P.duree, (o, s, i, t0, b) => notePiano(o, s, hauteursPiano[i], t0, b));
  const cloche = await rendreSerie(sr, C.hauteurs.length, C.duree, (o, s, i, t0, b) => noteCloche(o, s, mtof(C.hauteurs[i]), t0, C.partiels, C.tenue * (60 / C.hauteurs[i]) ** 0.5, b, C.duree));
  const frappe = await rendreSerie(sr, 1, F.duree, (o, s, i, t0, b) => noteCloche(o, s, mtof(F.hauteur), t0, F.partiels, 2.2, b, F.duree));
  const tambours = await rendreSerie(sr, nomsTambours.length, 1.5, (o, s, i, t0, b) => noteTambour(o, s, t0, T[nomsTambours[i]], b));
  const pouls = await rendreSerie(sr, 1, TIMBRES.pouls.duree, (o, s, i, t0) => notePouls(o, s, t0));
  const grincements = await rendreSerie(sr, G.variantes, G.duree, (o, s, i, t0) => noteGrincement(o, s, i, t0));
  const ondes = {};
  for (const [nom, def] of Object.entries(ONDES)) ondes[nom] = onde(ctx, def);
  // Calculs en JavaScript séparés par une pause : jamais une longue tâche qui fige une image.
  await pause();
  const bruit = bruitRose(sr, 4);
  await pause();
  const ir = reponseEspace(sr);
  return {
    piano: { hauteurs: hauteursPiano, tampons: piano },
    cloche: { hauteurs: C.hauteurs, tampons: cloche },
    frappe: { hauteurs: [F.hauteur], tampons: frappe },
    tambours: Object.fromEntries(nomsTambours.map((n, i) => [n, tambours[i]])),
    pouls: { hauteurs: [TIMBRES.pouls.hauteur], tampons: pouls },
    grincements,
    bruit,
    ir,
    ondes,
  };
}
