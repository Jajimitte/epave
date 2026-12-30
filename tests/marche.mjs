// Où peut-on aller à pied ? Un remplissage de proche en proche depuis le sas, avec les murs, les portes et les meubles du jeu.
// À installer dans la page : p.evaluate(`window.marche = ${marche}`) ; marche(visiere.essai) -> { P: [[x, z]…], loin: cases hors d'atteinte, n }.
export function marche(v) {
  const M = v.monde, N = v.N, pas = 0.16, ob = M.obstacles.map((o) => [o.x, o.z, o.r + 0.3]);
  const mur = (x, z, d) => v.R.arete(x, z, x + [0, 1, 0, -1][d], z + [-1, 0, 1, 0][d]);
  const libre = (x, z) => { const cx = Math.round(x / 4), cz = Math.round(z / 4), a = x - cx * 4, b = z - cz * 4; if (N.lab(cx, cz) === '.') return false; for (let d = 0; d < 4; d++) { const e = mur(cx, cz, d), k = [-b, a, b, -a][d], lat = d % 2 ? b : a; if (e === 'ouvert' || k < 1.46) continue; if (e === 'porte' && Math.abs(lat) < 0.46) continue; return false; } return ob.every(([ox, oz, r]) => Math.hypot(ox - x, oz - z) >= r); };
  const [sx, sz] = N.zones.S.cases[0], vu = new Set(), file = [], voir = (i, j) => { const k = `${i},${j}`; if (!vu.has(k) && libre(i * pas, j * pas)) { vu.add(k); file.push([i, j]); } };
  for (let i = -4; i <= 4 && !file.length; i++) for (let j = -4; j <= 4 && !file.length; j++) voir(Math.round(sx * 4 / pas) + i * 2, Math.round(sz * 4 / pas) + j * 2);
  while (file.length) { const [i, j] = file.pop(); voir(i + 1, j); voir(i - 1, j); voir(i, j + 1); voir(i, j - 1); }
  const P = [...vu].map((k) => k.split(',').map((n) => n * pas)), cases = Object.values(N.zones).flatMap((z) => z.cases);
  return { P, loin: cases.filter(([x, z]) => !P.some(([a, b]) => Math.hypot(a - x * 4, b - z * 4) < 1.3)), n: cases.length };
}
