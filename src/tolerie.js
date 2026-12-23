// Tôlerie : la matière et les petites pièces des vaisseaux usés (refonte visuelle, 23 déc.).
// « Moins poli, plus de détail » : tôles dépareillées qui rouillent, trous dans la coque,
// tuyaux à nu, trappes, vannes et conduites semées partout. Tout est fait en code, puis fondu
// par matière (objets3d.js, fondre) : une douzaine d'appels de dessin par vaisseau.
//
// const T = creerTolerie(O) ; O = outils d'objets3d.js { THREE, plaque, boite, cylindreX, glow,
//   m, matiereMetal, uvModele }. Gardée d'un vaisseau à l'autre (les textures coûtent).
// T.M (matières : a, b, c tôles ; noir, livree, danger, cable, cuivre, verre, toile),
// T.P (plaque extrudée), T.B (boîte tournée), T.C (cylindre en x), T.tuyau, T.effile,
// T.details(g, alea, n, [x0, x1], [z0, z1], y, echelle), T.plaie(g, x, y, z, long, large).

const gardees = new WeakMap();
export function creerTolerie(O) {
  if (gardees.has(O.matiereMetal)) return gardees.get(O.matiereMetal);
  const { THREE, plaque, boite, cylindreX, glow, m, matiereMetal, uvModele } = O;
  const tole = (g, opt, mat = {}) => new THREE.MeshStandardMaterial({ ...matiereMetal(g, opt), bumpScale: 2.2, metalness: 0.62, roughness: 0.85, ...mat });
  // Trois tôles dépareillées, un acier noirci, une livrée écaillée.
  const M = {
    a: tole(71, { rouille: 26, base: 128, plaque: 32, brule: 2, teinte: [4, 6, 6] }),
    b: tole(72, { rouille: 14, base: 92, plaque: 64, brule: 3, teinte: [0, 6, 10] }),
    c: tole(73, { rouille: 60, base: 104, plaque: 64, brule: 4, teinte: [12, 4, -4] }),
    noir: tole(74, { rouille: 12, base: 44, plaque: 32, teinte: [2, 3, 4] }, { roughness: 0.95 }),
    livree: tole(75, { rouille: 40, base: 120, plaque: 64, brule: 3, teinte: [96, 0, -50] }, { metalness: 0.35 }),
    danger: tole(76, { rouille: 26, base: 128, plaque: 32, teinte: [70, 38, -70] }, { metalness: 0.35 }),
    cable: new THREE.MeshStandardMaterial({ color: 0x120f0e, roughness: 0.8 }),
    cuivre: new THREE.MeshStandardMaterial({ color: 0x8a4a22, metalness: 0.85, roughness: 0.45 }),
    verre: new THREE.MeshStandardMaterial({ color: 0x100a04, metalness: 0.9, roughness: 0.15, emissive: 0xff9a30, emissiveIntensity: 0.7 }),
    toile: new THREE.MeshStandardMaterial({ color: 0x5c564a, roughness: 0.95 }),
  };
  const uv = (mesh, cote = 7) => { uvModele(mesh.geometry, cote); return mesh; };
  const P = (pts, h, mat, y, b = 0.18) => uv(plaque(pts, h, mat, y, b));
  const B = (w, h, d, mat, x, y, z, ry = 0, rx = 0, rz = 0) => { const q = uv(boite(w, h, d, mat, x, y, z, ry)); q.rotation.x = rx; q.rotation.z = rz; return q; };
  const C = (r1, r2, l, mat, x, y, z, n = 16) => cylindreX(r1, r2, l, mat, x, y, z, n);
  const tuyau = (pts, r, mat) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), pts.length * 7, r, 7), mat);

  // Tuyau qui s'affine jusqu'à une pointe (tentacules, filaments).
  const effile = (pts, r, mat) => {
    const t = tuyau(pts, r, mat), p = t.geometry.attributes.position, c = t.geometry.parameters.path, n = pts.length * 7, v = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const k = Math.max(0.04, 1 - (i / n) ** 1.6); for (let j = 0; j < 8; j++) { const a = i * 8 + j; v.fromBufferAttribute(p, a).sub(q).multiplyScalar(k).add(q); p.setXYZ(a, v.x, v.y, v.z); } }
    return t;
  };
  // Petites pièces semées sur une zone : trappes, boîtiers, évents, vannes, conduites.
  function details(g, al, n, [x0, x1], [z0, z1], y, echelle = 1) {
    for (let k = 0; k < n; k++) {
      const x = x0 + al() * (x1 - x0), z = z0 + al() * (z1 - z0), t = al(), e = echelle * (0.7 + al() * 0.7), mat = [M.a, M.b, M.noir, M.noir, M.c][(al() * 5) | 0];
      const yy = typeof y === 'function' ? y(x, z) : y;
      if (t < 0.35) { g.add(B(0.7 * e, 0.16 * e, 0.4 * e, mat, x, yy, z)); g.add(B(0.5 * e, 0.06, 0.1 * e, M.noir, x, yy + 0.09 * e, z)); }
      else if (t < 0.55) { for (let i = 0; i < 4; i++) g.add(B(0.07, 0.13 * e, 0.5 * e, M.noir, x + i * 0.15 * e, yy, z)); }
      else if (t < 0.72) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * e, 0.2 * e, 0.2 * e, 8), mat); c.position.set(x, yy + 0.05, z); g.add(c); }
      else if (t < 0.88) g.add(C(0.07 * e, 0.07 * e, 1.3 * e, al() < 0.4 ? M.cuivre : M.noir, x, yy + 0.05, z, 6));
      else g.add(B(0.4 * e, 0.3 * e, 0.3 * e, mat, x, yy + 0.08, z, al()));
    }
  }
  // Trou dans la coque : cadre noir, membrures, câbles à nu, une braise dedans.
  function plaie(g, x, y, z, l, w) {
    g.add(B(l, 0.1, w, m.noir, x, y, z));
    for (let i = 0; i < 4; i++) g.add(B(0.09, 0.14, w, M.c, x - l / 2 + (i + 0.5) * (l / 4), y + 0.05, z));
    for (let i = 0; i < 3; i++) g.add(tuyau([[x - l / 2, y + 0.04, z - w / 3 + i * w / 3], [x, y + 0.16, z - w / 4 + i * w / 5], [x + l / 2, y + 0.04, z + w / 4 - i * w / 4]], 0.045, i ? M.cable : M.cuivre));
    const b = glow(0xff6a20, w * 1.2, 0.4); b.position.set(x, y + 0.2, z); g.add(b);
  }
  const T = { M, P, B, C, tuyau, effile, details, plaie };
  gardees.set(matiereMetal, T);
  return T;
}
