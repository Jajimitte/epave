// La banque des bruitages (assets/bruits/, fabriquée par outils/bruitages/fabrique.mjs) : 4 bits par échantillon, dépliés ici.
// Aucun décodeur du navigateur : chaque son tombe exactement à sa place, partout.
// lireBanque() -> Promise<Map nom -> [AudioBuffer]> ; chaque son est déplié par petits morceaux, l'image ne saute pas.
const PAS = (() => { const l = []; let v = 7; while (v < 32767) { l.push(Math.floor(v)); v = Math.max(v + 1, v * 1.1); } l.push(32767); return l; })();
const SAUTS = [-1, -1, -1, -1, 2, 4, 6, 8];
const pause = () => new Promise((r) => { setTimeout(r, 0); });

function deplier(o, debut, n, d) {
  let p = 0, k = 0;
  for (let i = 0; i < n; i++) {
    const b = o[debut + (i >> 1)], c = i & 1 ? b >> 4 : b & 15, pas = PAS[k]; let q = pas >> 3;
    if (c & 4) q += pas; if (c & 2) q += pas >> 1; if (c & 1) q += pas >> 2;
    p += c & 8 ? -q : q; if (p > 32767) p = 32767; else if (p < -32768) p = -32768;
    k += SAUTS[c & 7]; if (k < 0) k = 0; else if (k >= PAS.length) k = PAS.length - 1;
    d[i] = p / 32768;
  }
}

let fichiers = null;
const charger = () => (fichiers ||= Promise.all(['banque.json', 'banque.bin'].map((f) => fetch(new URL(`../assets/bruits/${f}`, import.meta.url).href + new URL(import.meta.url).search)))
  .then(([a, b]) => { if (!a.ok || !b.ok) throw new Error('banque absente'); return Promise.all([a.json(), b.arrayBuffer()]); }).catch((e) => { fichiers = null; throw e; }));

export async function lireBanque() {
  const [plan, tampon] = await charger(), o = new Uint8Array(tampon), sortie = new Map(); let t0 = performance.now();
  for (const [nom, l] of Object.entries(plan)) sortie.set(nom, await Promise.resolve(l).then(async (versions) => {
    const r = []; for (const [debut, n, sr] of versions) { if (performance.now() - t0 > 5) { await pause(); t0 = performance.now(); } const b = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: sr }); deplier(o, debut, n, b.getChannelData(0)); r.push(b); }
    return r;
  }));
  return sortie;
}
