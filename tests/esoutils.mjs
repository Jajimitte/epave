// Outils d'écoute de l'étape ES (son) : analyse d'un enregistrement PCM 16 bits stéréo
// (celui que rendent tests/e12outils.mjs et tests/es-ecoute.mjs), en Node, sans dépendance.
// analyser(pcm, sr) -> {
//   duree, creteDb, rmsDb, crete (facteur de crête en dB : élevé = notes nues, pointues),
//   sonieMaxDb (pire fenêtre de 400 ms), clics, sature, aigus (part de l'énergie entre 2,5 et
//   7 kHz, la zone qui fatigue l'oreille, en %), tresAigus (au-dessus de 7 kHz, en %),
//   graves (sous 120 Hz, en %), trouMax (plus long silence sous -50 dBFS, en s),
//   attaquesSeches (départs de plus de 18 dB en moins de 10 ms, par minute) }.
// Seuils d'alerte (alertes()) : ce qui « accroche » à l'écoute.

export function canaux(pcm) {
  const n = pcm.length / 4, g = new Float32Array(n), d = new Float32Array(n);
  for (let k = 0; k < n; k++) { g[k] = pcm.readInt16LE(4 * k) / 32768; d[k] = pcm.readInt16LE(4 * k + 2) / 32768; }
  return { g, d };
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let l = 2; l <= n; l <<= 1) {
    const a = -2 * Math.PI / l, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += l) {
      let cr = 1, ci = 0;
      for (let k = 0; k < l / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + l / 2] * cr - im[i + k + l / 2] * ci, vi = re[i + k + l / 2] * ci + im[i + k + l / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + l / 2] = ur - vr; im[i + k + l / 2] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

const db = (x) => (x > 0 ? 20 * Math.log10(x) : -120);

export function analyser(pcm, sr = 44100) {
  const { g, d } = canaux(pcm);
  const n = g.length, m = new Float32Array(n);
  let crete = 0, somme = 0, sature = 0, clics = 0;
  for (let k = 0; k < n; k++) {
    m[k] = (g[k] + d[k]) / 2;
    const a = Math.max(Math.abs(g[k]), Math.abs(d[k]));
    if (a > crete) crete = a;
    if (a > 0.998) sature++;
    somme += m[k] * m[k];
  }
  // Clics : dérivée seconde très au-dessus de celle de son voisinage (même règle que tests/e12outils.mjs).
  for (const x of [g, d]) {
    for (let b = 2; b < n; b += 512) {
      const fin = Math.min(n, b + 512);
      let s = 0;
      for (let k = b; k < fin; k++) { const q = x[k] - 2 * x[k - 1] + x[k - 2]; s += q * q; }
      const rms = Math.sqrt(s / (fin - b));
      for (let k = b; k < fin; k++) { const q = Math.abs(x[k] - 2 * x[k - 1] + x[k - 2]); if (q > 0.02 && q > 12 * rms) clics++; }
    }
  }
  // Fenêtres de 400 ms (sonie, silences) et de 10 ms (attaques).
  const f400 = Math.floor(sr * 0.4), f10 = Math.floor(sr * 0.01);
  let sonieMax = 0, trou = 0, trouMax = 0;
  for (let k = 0; k + f400 <= n; k += f400) {
    let s = 0;
    for (let j = k; j < k + f400; j++) s += m[j] * m[j];
    const r = Math.sqrt(s / f400);
    sonieMax = Math.max(sonieMax, r);
    if (db(r) < -50) { trou += 0.4; trouMax = Math.max(trouMax, trou); } else trou = 0;
  }
  let attaques = 0, avant = 0;
  for (let k = 0; k + f10 <= n; k += f10) {
    let s = 0;
    for (let j = k; j < k + f10; j++) s += m[j] * m[j];
    const r = db(Math.sqrt(s / f10));
    if (r > -40 && r - avant > 18) attaques++;
    avant = Math.max(r, avant - 1.5); // l'enveloppe retombe doucement
  }
  // Spectre moyen (fenêtres de 4096, une sur quatre).
  const N = 4096, bandes = { graves: 0, aigus: 0, tresAigus: 0, total: 0 };
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let k = 0; k + N <= n; k += N * 4) {
    for (let j = 0; j < N; j++) { re[j] = m[k + j] * (0.5 - 0.5 * Math.cos(2 * Math.PI * j / N)); im[j] = 0; }
    fft(re, im);
    for (let j = 1; j < N / 2; j++) {
      const f = j * sr / N, p = re[j] * re[j] + im[j] * im[j];
      bandes.total += p;
      if (f < 120) bandes.graves += p;
      else if (f >= 2500 && f < 7000) bandes.aigus += p;
      else if (f >= 7000) bandes.tresAigus += p;
    }
  }
  const rms = Math.sqrt(somme / n), pc = (x) => Math.round((1000 * x) / (bandes.total || 1)) / 10;
  return {
    duree: Math.round(n / sr * 10) / 10,
    creteDb: Math.round(db(crete) * 10) / 10,
    rmsDb: Math.round(db(rms) * 10) / 10,
    crete: Math.round((db(crete) - db(rms)) * 10) / 10,
    sonieMaxDb: Math.round(db(sonieMax) * 10) / 10,
    clics, sature,
    aigus: pc(bandes.aigus), tresAigus: pc(bandes.tresAigus), graves: pc(bandes.graves),
    trouMax: Math.round(trouMax * 10) / 10,
    attaquesSeches: Math.round(attaques / (n / sr / 60)),
  };
}

// Ce qui accroche, en clair (pour la pull request).
export function alertes(a, { musique = true } = {}) {
  const l = [];
  if (a.clics) l.push(`${a.clics} craquement(s)`);
  if (a.sature) l.push(`${a.sature} échantillons saturés`);
  if (a.creteDb > -1) l.push(`crête trop haute (${a.creteDb} dBFS)`);
  if (a.aigus > 12) l.push(`aigus agressifs (${a.aigus} % entre 2,5 et 7 kHz)`);
  if (a.tresAigus > 4) l.push(`sifflant (${a.tresAigus} % au-dessus de 7 kHz)`);
  if (musique && a.crete > 22) l.push(`notes nues, pointues (facteur de crête ${a.crete} dB)`);
  if (musique && a.attaquesSeches > 40) l.push(`${a.attaquesSeches} attaques sèches par minute`);
  if (musique && a.trouMax >= 4) l.push(`trou de silence de ${a.trouMax} s`);
  if (musique && a.rmsDb < -36) l.push(`trop faible (${a.rmsDb} dBFS RMS)`);
  if (a.sonieMaxDb > -8) l.push(`trop fort par moments (${a.sonieMaxDb} dBFS sur 400 ms)`);
  return l;
}
