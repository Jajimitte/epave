// Vue visière : ce qu'une créature porte encore. Une pièce du modèle est faite de morceaux séparés (casque, épaulière,
// toile, manche) : on en retire, ou on en double un en miroir, sans autre fichier à charger.
//
// const T = creerTenues(THREE) ; T.porter(objet, { sans: [tailles], miroir: [tailles] }) : change les géométries de l'objet ;
// T.liberer(). Un morceau se reconnaît à son nombre de triangles, donné par art/blender/decor/creatures.py.

export function creerTenues(THREE) {
  const cache = new Map();
  function morceaux(g) { // chaque triangle, rangé sous la taille de son morceau
    const P = g.attributes.position, I = g.index, n = P.count, par = Int32Array.from({ length: n }, (_, i) => i), lieu = new Map();
    const f = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    for (let i = 0; i < n; i++) { const c = `${Math.round(P.getX(i) * 2000)},${Math.round(P.getY(i) * 2000)},${Math.round(P.getZ(i) * 2000)}`, j = lieu.get(c); if (j === undefined) lieu.set(c, i); else par[f(i)] = f(j); }
    for (let q = 0; q < I.count; q += 3) { const r = f(I.getX(q)); par[f(I.getX(q + 1))] = r; par[f(I.getX(q + 2))] = f(r); }
    const L = new Map(); for (let q = 0; q < I.count; q += 3) { const r = f(I.getX(q)); if (!L.has(r)) L.set(r, []); L.get(r).push(I.getX(q), I.getX(q + 1), I.getX(q + 2)); }
    return [...L.values()];
  }
  function tailler(g, { sans = [], miroir = [] }) {
    const L = morceaux(g), garde = L.filter((m) => !sans.includes(m.length / 3)).flat(), double = L.filter((m) => miroir.includes(m.length / 3)).flat(); if (garde.length === g.index.count && !double.length) return g;
    const r = new THREE.BufferGeometry(); if (!double.length) { for (const k in g.attributes) r.setAttribute(k, g.attributes[k]); r.setIndex(garde); return r; }
    const n = g.attributes.position.count, vus = [...new Set(double)], place = new Map(vus.map((v, i) => [v, n + i]));
    for (const [nom, a] of Object.entries(g.attributes)) { const t = a.itemSize, d = new a.array.constructor((n + vus.length) * t), s = nom === 'position' || nom === 'normal' || nom === 'tangent'; for (let i = 0; i < n + vus.length; i++) for (let k = 0; k < t; k++) { const v = a.isInterleavedBufferAttribute ? a.data.array[(i < n ? i : vus[i - n]) * a.data.stride + a.offset + k] : a.array[(i < n ? i : vus[i - n]) * t + k]; d[i * t + k] = i >= n && s && k === 0 ? -v : v; } r.setAttribute(nom, new THREE.BufferAttribute(d, t, a.normalized)); }
    for (let q = 0; q < double.length; q += 3) garde.push(place.get(double[q]), place.get(double[q + 2]), place.get(double[q + 1])); r.setIndex(garde); return r;
  }
  return {
    porter(o, tenue) {
      if (!tenue) return o;
      o.traverse((m) => { if (!m.isMesh || !m.geometry.index) return; const c = m.geometry.uuid + JSON.stringify(tenue); if (!cache.has(c)) { const g = tailler(m.geometry, tenue); if (g !== m.geometry) { g.computeBoundingSphere(); g.computeBoundingBox(); } cache.set(c, g); } m.geometry = cache.get(c); }); return o;
    },
    liberer() { for (const g of cache.values()) g.dispose(); cache.clear(); },
  };
}
