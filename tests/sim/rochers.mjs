// Astéroïdes minables, sans Three.js : copie exacte du tirage de src/rendu3d.js
// (lireCaseRochers, rocherProche ; cases de 1 200 unités, graine deriver(g.graine, 310, cx, cy)).
// Si ce tirage change dans rendu3d.js, le recopier ici.
import { creerAlea, deriver } from '../../src/alea.js';
import { attenuationBord } from '../../src/galaxie.js';

const C = 1200; // CASE_ROCHERS de src/rendu3d.js

export function creerRochers(g) {
  const cases = new Map();
  const poisParCase = new Map();
  for (const p of [...g.pois, ...g.sorties]) {
    const cx = Math.floor(p.x / C), cy = Math.floor(p.y / C);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const k = `${cx + dx},${cy + dy}`;
      if (!poisParCase.has(k)) poisParCase.set(k, []);
      poisParCase.get(k).push(p);
    }
  }
  function lireCase(cx, cy) {
    const k = `${cx},${cy}`;
    let c = cases.get(k);
    if (c) return c;
    if (cases.size > 4000) cases.clear();
    const a = creerAlea(deriver(g.graine, 310, cx, cy));
    const dense = a() < 0.38;
    const n = dense ? 30 + Math.floor(a() * 40) : 2 + Math.floor(a() * 6);
    const ox = (cx + 0.2 + a() * 0.6) * C, oy = (cy + 0.2 + a() * 0.6) * C;
    const voisins = poisParCase.get(k) || [];
    const liste = [];
    for (let i = 0; i < n; i++) {
      let x, y;
      if (dense) { const ang = a() * Math.PI * 2, d = (a() ** 0.7) * C * 0.55; x = ox + Math.cos(ang) * d; y = oy + Math.sin(ang) * d * 0.7; } else { x = (cx + a()) * C; y = (cy + a()) * C; }
      const gros = a() < 0.08;
      const s = gros ? 16 + a() * 18 : 2 + a() ** 2 * 15;
      // Les 9 autres tirages de rendu3d (h, rx, ry, rz, wx, wy, wz, d, ph) avancent l'aléa.
      for (let j = 0; j < 9; j++) a();
      if (a() > attenuationBord(g, Math.hypot(x, y))) continue;
      if (voisins.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 160 * 160)) continue;
      liste.push({ x, y, s });
    }
    liste.sort((p, q) => q.s - p.s);
    for (let i = 0; i < liste.length; i++) liste[i].id = `${cx},${cy},${i}`;
    cases.set(k, liste);
    return liste;
  }
  return {
    dense(cx, cy) { return lireCase(cx, cy).length >= 20; },
    // Case dense (champ d'astéroïdes) la plus proche de (x, y), dans un rayon de r cases.
    champProche(x, y, r = 3, detruits = new Set()) {
      const x0 = Math.floor(x / C), y0 = Math.floor(y / C);
      let mieux = null, dMin = Infinity;
      for (let cy = y0 - r; cy <= y0 + r; cy++) for (let cx = x0 - r; cx <= x0 + r; cx++) {
        const l = lireCase(cx, cy).filter((o) => o.s >= 5 && !detruits.has(o.id));
        if (l.length < 12) continue;
        const mx = l.reduce((s, o) => s + o.x, 0) / l.length, my = l.reduce((s, o) => s + o.y, 0) / l.length;
        const d = Math.hypot(mx - x, my - y);
        if (d < dMin) { dMin = d; mieux = { x: mx, y: my, n: l.length }; }
      }
      return mieux;
    },
    rocherProche(x, y, portee, tailleMin, detruits) {
      let meilleur = null, dMin = portee * portee;
      for (let cy = Math.floor((y - portee) / C); cy <= Math.floor((y + portee) / C); cy++) {
        for (let cx = Math.floor((x - portee) / C); cx <= Math.floor((x + portee) / C); cx++) {
          for (const r of lireCase(cx, cy)) {
            if (r.s < tailleMin) break;
            if (detruits.has(r.id)) continue;
            const d = (r.x - x) ** 2 + (r.y - y) ** 2;
            if (d < dMin) { dMin = d; meilleur = r; }
          }
        }
      }
      return meilleur;
    },
  };
}
