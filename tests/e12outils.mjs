// Outils des essais de la musique (E12) : rendu hors temps réel et écriture WAV.
// rendre(page, suite, duree, graine, reglage) : page ouverte sur tests/vide.html ; suite =
// [[situation, debut], ...] ; reglage(SITUATIONS, MIXAGE) optionnel, appliqué avant le rendu
// (texte d'une fonction, pour les essais de mixage). Renvoie { b64 (PCM 16 bits stéréo), ms, crete }.
export async function rendre(page, suite, duree, graine, reglage = null) {
  return page.evaluate(async ({ suite, duree, graine, reglage }) => {
    const { creerMoteurMusique } = await import('/src/musiqueMoteur.js');
    const data = await import('/data/musique.js');
    if (reglage) (0, eval)(`(${reglage})`)(data.SITUATIONS, data.MIXAGE);
    const sr = 44100;
    const o = new OfflineAudioContext(2, Math.ceil(sr * duree), sr);
    const lim = o.createDynamicsCompressor();
    lim.threshold.value = -2; lim.ratio.value = 20; lim.knee.value = 2; lim.attack.value = 0.003; lim.release.value = 0.25;
    lim.connect(o.destination);
    const mot = creerMoteurMusique(o, lim, { graine });
    await mot.pret;
    const pas = 0.5;
    let i = 0;
    const etape = (t) => {
      while (i < suite.length && suite[i][1] <= t + 1e-6) { mot.changer(suite[i][0], suite[i][1]); i++; }
      mot.planifier(t + 1.5);
      if (t + pas < duree) o.suspend(t + pas).then(() => { etape(t + pas); o.resume(); });
    };
    etape(0);
    const t0 = performance.now();
    const rendu = await o.startRendering();
    const ms = performance.now() - t0;
    const g = rendu.getChannelData(0), d = rendu.getChannelData(1);
    const pcm = new Int16Array(g.length * 2);
    let crete = 0;
    for (let k = 0; k < g.length; k++) {
      crete = Math.max(crete, Math.abs(g[k]), Math.abs(d[k]));
      pcm[2 * k] = Math.max(-32768, Math.min(32767, Math.round(g[k] * 32767)));
      pcm[2 * k + 1] = Math.max(-32768, Math.min(32767, Math.round(d[k] * 32767)));
    }
    const octets = new Uint8Array(pcm.buffer);
    let bin = '';
    for (let k = 0; k < octets.length; k += 0x8000) bin += String.fromCharCode.apply(null, octets.subarray(k, k + 0x8000));
    return { b64: btoa(bin), ms, crete };
  }, { suite, duree, graine, reglage: reglage && String(reglage) });
}

export function wav(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24);
  h.writeUInt32LE(44100 * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}


// Détecteur de craquements, à évaluer dans la page : fonction (x: Float32Array, etat) qui
// cumule dans etat { echantillons, clics, crete, nan, sature }. Un clic : une dérivée seconde
// |x[n] - 2x[n-1] + x[n-2]| plus de 12 fois la moyenne quadratique du bloc de 512 voisins et
// au-dessus de 0,02 (une note, un tambour ou un souffle filtré n'en font jamais).
export const DETECTEUR = `(x, etat) => {
  etat.echantillons += x.length;
  for (let b = 2; b < x.length; b += 512) {
    const fin = Math.min(x.length, b + 512);
    let s = 0;
    for (let n = b; n < fin; n++) { const d = x[n] - 2 * x[n - 1] + x[n - 2]; s += d * d; }
    const rms = Math.sqrt(s / (fin - b));
    for (let n = b; n < fin; n++) {
      const v = x[n];
      if (v !== v) { etat.nan++; continue; }
      const a = Math.abs(v);
      if (a > etat.crete) etat.crete = a;
      if (a > 0.999) etat.sature++;
      const d = Math.abs(v - 2 * x[n - 1] + x[n - 2]);
      if (d > 0.02 && d > 12 * rms) { etat.clics++; if (etat.ou.length < 20) etat.ou.push(etat.echantillons - x.length + n); }
    }
  }
}`;
