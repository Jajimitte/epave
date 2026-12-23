// Maquettes visuelles (propositions du 23 décembre, rien n'est branché dans le jeu) :
// trois versions plus détaillées du vaisseau et quatre familles d'ennemis, faites en code avec
// les matières du jeu. creerMaquettes(THREE, o) ; o = creerObjets(...), o.outils.
import { creerAlea } from '../src/alea.js';

export function creerMaquettes(THREE, o) {
  const { plaque, boite, cylindreX, glow, m, matiereMetal, uvModele, chair } = o.outils;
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
    os: new THREE.MeshStandardMaterial({ color: 0x9a8f7a, roughness: 0.7 }),
    toile: new THREE.MeshStandardMaterial({ color: 0x5c564a, roughness: 0.95, bumpMap: chair.bumpMap, bumpScale: 1.3 }),
    ombre: new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.42, metalness: 0.2 }),
    peau: new THREE.MeshPhysicalMaterial({ color: 0x16262e, roughness: 0.22, transparent: true, opacity: 0.62, emissive: 0x0a3a48, emissiveIntensity: 0.55 }),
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
  // Moteur à nu : tuyère striée, bagues, conduites de carburant.
  function moteur(g, x, y, z, r, l) {
    g.add(C(r * 0.7, r * 0.82, l, M.noir, x, y, z)); g.add(C(r * 1.05, r * 0.8, l * 0.32, M.b, x - l * 0.45, y, z, 18));
    for (let i = 0; i < 5; i++) g.add(C(r * 0.9, r * 0.9, 0.12, i % 2 ? M.c : M.a, x - l * 0.2 + i * l * 0.16, y, z, 18));
    for (let i = 0; i < 5; i++) { const a = i * 1.25; g.add(C(0.07, 0.07, l * 0.9, i % 2 ? M.cuivre : M.noir, x + 0.1, y + Math.cos(a) * r * 0.95, z + Math.sin(a) * r * 0.95, 6)); }
    const t = new THREE.Mesh(new THREE.CircleGeometry(r * 0.8, 18), m.tuyere); t.rotation.y = -Math.PI / 2; t.position.set(x - l * 0.62, y, z); g.add(t);
    const f = glow(0xffa050, 3.6 * r, 0.75); f.position.set(x - l * 0.62 - 0.5, y, z); g.add(f);
  }
  const lampe = (g, x, y, z, t = 1.4, c = 0xffc070, op = 0.85) => { const l = glow(c, t, op); l.position.set(x, y, z); g.add(l); };
  function canon(g, x, y, z, l) {
    g.add(B(1.5, 0.55, 0.7, M.noir, x - 0.5, y, z)); g.add(C(0.15, 0.19, l, M.b, x + l / 2, y, z, 10));
    g.add(C(0.24, 0.24, 0.5, M.noir, x + l, y, z, 10)); for (let i = 0; i < 4; i++) g.add(C(0.23, 0.23, 0.07, M.c, x + 0.6 + i * 0.25, y, z, 10));
  }
  function tourelle(g, x, y, z) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1, 0.4, 12), M.noir); s.position.set(x, y, z); g.add(s);
    g.add(B(1.5, 0.6, 1.2, M.a, x + 0.1, y + 0.45, z)); g.add(B(0.9, 0.35, 0.5, M.c, x - 0.6, y + 0.5, z + 0.7));
    for (const d of [-0.26, 0.26]) { g.add(C(0.11, 0.13, 2.1, M.noir, x + 1.6, y + 0.5, z + d, 8)); g.add(C(0.18, 0.18, 0.35, M.b, x + 2.6, y + 0.5, z + d, 8)); }
  }

  const V = {};
  // 1. Le même vaisseau, vingt ans de service : tôles dépareillées, coque ouverte, tuyaux à nu.
  V.rafistole = () => {
    const g = new THREE.Group(), al = creerAlea(11);
    g.add(P([[-5, -1.5], [-1.5, -2.1], [3, -1.35], [6.3, -0.25], [6.3, 0.25], [3, 1.35], [-1.5, 2.1], [-5, 1.5]], 1.2, M.b, -0.6, 0.2));
    g.add(P([[4.7, -0.75], [6.9, -0.2], [6.9, 0.2], [4.7, 0.75]], 1.0, M.livree, -0.45, 0.2));
    g.add(P([[-4.4, -1], [1.2, -0.85], [3.6, -0.2], [3.6, 0.2], [1.2, 0.85], [-4.4, 1]], 0.55, M.noir, 0.72, 0.14));
    g.add(P([[1.3, -0.52], [2.8, -0.42], [3.5, 0], [2.8, 0.42], [1.3, 0.52]], 0.4, M.verre, 1.35, 0.1));
    for (const x of [1.35, 2.1, 2.85]) g.add(B(0.1, 0.5, 1.08 - (x - 1.3) * 0.25, M.a, x, 1.6, 0));   // montants de verrière
    g.add(B(2.4, 0.1, 0.12, M.a, 2.1, 1.86, 0)); g.add(B(8, 0.5, 0.9, M.noir, 0, -1, 0));
    // Plaques posées par-dessus, chacune d'une autre épave.
    for (const [w, d, x, z, r, mat] of [[1.9, 1.0, 2.5, -0.95, 0.35, M.a], [1.5, 0.8, 4.1, 0.5, -0.3, M.c], [1.8, 1.1, -3.6, 1.2, 0.06, M.c], [1.3, 0.9, -0.3, 1.65, -0.1, M.a], [1.2, 0.7, -1.8, -1.75, 0.1, M.livree]]) g.add(B(w, 0.12, d, mat, x, 0.86, z, r));
    plaie(g, 0.4, 0.88, -1.45, 1.9, 0.75);
    for (const s of [-1, 1]) {
      g.add(P([[-3.6, s * 1.6], [1.4, s * 1.6], [-1.3, s * 5.3], [-4.2, s * 5.8]], 0.36, s > 0 ? M.a : M.b, -0.25, 0.12));
      g.add(B(3.6, 0.16, 0.24, M.noir, -1.2, 0.2, s * 3.2, s * 0.94)); g.add(B(2.4, 0.12, 0.2, M.c, -2.9, 0.18, s * 3.9, s * 0.1));
      for (let i = 0; i < 3; i++) g.add(B(0.9, 0.08, 0.5, [M.c, M.b, M.a][i], -2.9 + i * 0.85, 0.2, s * (4.9 - i * 0.9), s * 0.5)); // volets
      g.add(P([[-1.7, s * 5], [-1.3, s * 5.4], [-4.3, s * 5.9], [-4.4, s * 5.4]], 0.45, M.livree, -0.28, 0.08));
      details(g, al, 13, [-3, 0.2], s > 0 ? [1.9, 4] : [-4, -1.9], 0.24, 0.8);
      moteur(g, -3.9, 0.25, s * 2.5, 1, 4.2);
      canon(g, 0.4, -0.4, s * 3.5, 2.9);
      g.add(tuyau([[1.8, 0.75, s * 1.35], [0.4, 1.15, s * 1.3], [-1.4, 1.1, s * 1.5], [-2.7, 0.9, s * 2.2]], 0.12, M.cuivre));
      g.add(tuyau([[1.2, 0.75, s * 1.55], [-0.4, 1.05, s * 1.6], [-1.9, 0.8, s * 2.1]], 0.08, M.cable));
      lampe(g, 4.4, 0.55, s * 0.85, 1.3); lampe(g, -3.4, 0.35, s * 6, 2, s > 0 ? 0x40ff60 : 0xff3030);
    }
    // Aile droite : un bord arraché.
    g.add(B(1.3, 0.1, 0.12, M.noir, -0.8, -0.05, 4.6, 0.3)); g.add(B(1.1, 0.1, 0.1, M.noir, -0.9, -0.05, 4.95, 0.5));
    details(g, al, 26, [-4.2, 1], [-0.85, 0.85], 1.38, 0.8); details(g, al, 10, [2.6, 4.6], [-0.7, 0.7], 0.88, 0.6);
    tourelle(g, -2.3, 1.45, 0);
    g.add(B(0.07, 2, 0.07, M.noir, -4.2, 2.2, -0.6)); g.add(B(0.07, 1.3, 0.07, M.noir, -4, 1.9, -0.3)); g.add(B(0.9, 0.05, 0.05, M.noir, -4.2, 2.7, -0.6));
    g.add(B(1.2, 0.5, 0.9, M.toile, -4.3, 1.5, 0.45, 0.1)); g.add(B(0.1, 0.56, 0.96, M.cable, -4.3, 1.5, 0.45, 0.1)); // ballot sanglé
    return g;
  };
  // 2. Le remorqueur : trapu, asymétrique, cabine déportée, grue, conteneurs sanglés.
  V.remorqueur = () => {
    const g = new THREE.Group(), al = creerAlea(23);
    g.add(P([[-5.5, -2.4], [3.4, -2.4], [4.8, -1.4], [4.8, 1.2], [3.6, 2.2], [-5.5, 2.2]], 1.6, M.b, -0.9, 0.2));
    g.add(P([[-5, -1.9], [2.6, -1.9], [3.4, -1.1], [3.4, 0.4], [-5, 0.4]], 0.7, M.a, 0.85, 0.12));
    g.add(B(0.8, 1.5, 4.2, M.danger, 4.7, -0.15, -0.1)); for (const z of [-1.7, -0.7, 0.4, 1.4]) g.add(B(0.9, 0.5, 0.45, M.noir, 5.2, -0.5, z)); // pare-chocs
    // Cabine sur un bras, à droite.
    g.add(P([[0.6, 2.2], [3.4, 2.2], [4.4, 2.8], [4.4, 3.6], [3.4, 4.2], [0.6, 4.2]], 1.3, M.livree, -0.4, 0.18));
    g.add(P([[2.4, 2.5], [3.7, 2.6], [4.2, 3.2], [3.7, 3.8], [2.4, 3.9]], 0.6, M.verre, 1.0, 0.1));
    for (const x of [2.5, 3.2]) g.add(B(0.12, 0.75, 1.55, M.noir, x, 1.35, 3.2)); g.add(B(1.9, 0.1, 0.12, M.noir, 3.2, 1.72, 3.2));
    g.add(tuyau([[1, 0.9, 2.4], [0, 1.2, 2.6], [-1.6, 1, 2.3]], 0.16, M.cable)); g.add(tuyau([[1, 0.8, 3.6], [-0.6, 1.1, 3.4], [-2, 0.7, 2.4]], 0.12, M.cuivre));
    // Conteneurs sanglés à gauche.
    for (const [x, mat] of [[-3.7, M.c], [-1.2, M.livree], [1.2, M.b]]) {
      g.add(B(2.2, 1.6, 1.7, mat, x, 0.1, -3.4)); for (let i = 0; i < 6; i++) g.add(B(0.1, 1.64, 1.76, M.noir, x - 0.95 + i * 0.38, 0.1, -3.4));
      g.add(B(0.18, 1.75, 1.9, M.cable, x + 0.5, 0.1, -3.4));
    }
    g.add(B(7.6, 0.2, 0.25, M.danger, -1.2, 1.05, -2.55)); g.add(B(7.6, 0.2, 0.25, M.noir, -1.2, -0.9, -4.2));
    // Grue repliée et sa pince.
    const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 0.8, 12), M.noir); pied.position.set(-3.2, 1.9, -0.7); g.add(pied);
    g.add(B(5.4, 0.4, 0.4, M.danger, -0.7, 2.7, -0.7, 0, 0, 0.1)); g.add(C(0.13, 0.13, 3.2, M.a, -1.4, 2.35, -0.7, 8));
    g.add(B(0.07, 1.1, 0.07, M.cable, 1.9, 2.35, -0.7)); for (const s of [-1, 1]) g.add(B(0.9, 0.15, 0.2, M.a, 2.1, 1.7, -0.7 + s * 0.25, s * 0.3));
    moteur(g, -6.2, 0.1, -1.3, 1.25, 3.4); moteur(g, -6.2, 0.1, 1.2, 1.25, 3.4); moteur(g, -5.2, 0.1, 3.0, 0.7, 2.8);
    canon(g, 2.6, -1.1, 1.4, 3); canon(g, 2.6, -1.1, -1.4, 3);
    tourelle(g, 1.6, 1.75, -0.6);
    plaie(g, -1.6, 0.92, 1.3, 2.4, 1);
    details(g, al, 32, [-4.8, 3], [0.6, 2], 0.95, 0.9); details(g, al, 26, [-4.8, 2.4], [-1.8, 0.2], 1.7, 0.9); details(g, al, 10, [0.8, 2.3], [2.4, 4], 1.1, 0.7);
    for (const z of [-1.5, -0.5, 0.6]) lampe(g, 5.3, 0.6, z, 1.5, 0xffe0a0); lampe(g, -4, 1.4, 2.6, 1.8, 0x40ff60); lampe(g, -4.6, 1.2, -4.3, 1.8, 0xff3030);
    return g;
  };
  // 3. Le veilleur : long, squelettique, un gros projecteur de phare en proue.
  V.veilleur = () => {
    const g = new THREE.Group(), al = creerAlea(37);
    g.add(B(11, 0.7, 0.8, M.noir, -0.8, 0, 0)); g.add(B(10.4, 0.22, 0.34, M.c, -0.8, 0.75, 0));
    for (let i = 0; i < 10; i++) { const x = -5.6 + i * 0.95, r = 1.55 - Math.abs(i - 4) * 0.1; const c = new THREE.Mesh(new THREE.TorusGeometry(r, 0.1, 6, 18, Math.PI * 1.15), i % 3 ? M.b : M.c); c.rotation.set(0, Math.PI / 2, 0); c.position.set(x, 0.05, 0); g.add(c); }
    // Réservoirs dans les côtes.
    for (const [x, z, mat] of [[-4, -0.75, M.a], [-4, 0.75, M.c], [-1.4, -0.75, M.c], [-1.4, 0.75, M.b]]) { g.add(C(0.55, 0.55, 2.1, mat, x, 0.15, z)); for (const d of [-0.8, 0.8]) g.add(C(0.6, 0.6, 0.12, M.noir, x + d, 0.15, z)); }
    // Proue : cage de lanterne.
    g.add(P([[2.4, -1.5], [4.2, -1.3], [5, 0], [4.2, 1.3], [2.4, 1.5]], 1.1, M.a, -0.6, 0.18)); g.add(P([[2.5, -0.55], [3.5, -0.5], [3.9, 0], [3.5, 0.5], [2.5, 0.55]], 0.45, M.verre, 0.6, 0.08));
    g.add(C(1, 0.8, 0.6, M.noir, 5.5, 0, 0, 12)); const v = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.5, 1.3) })); v.rotation.y = Math.PI / 2; v.position.set(5.85, 0, 0); g.add(v);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.add(B(1, 0.09, 0.09, M.c, 6.1, Math.cos(a) * 0.95, Math.sin(a) * 0.95)); }
    const an = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 6, 20), M.c); an.rotation.y = Math.PI / 2; an.position.x = 6.6; g.add(an);
    lampe(g, 6.3, 0, 0, 5, 0xffd08a, 0.9);
    const faisceau = new THREE.Mesh(new THREE.ConeGeometry(3, 15, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float h;varying vec3 n;varying vec3 w;void main(){h=uv.y;vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);w=normalize(-q.xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;varying vec3 n;varying vec3 w;void main(){gl_FragColor=vec4(vec3(1.,.72,.4)*pow(h,2.)*pow(abs(dot(n,w)),1.5)*.35,1.);}' }));
    faisceau.rotation.z = Math.PI / 2; faisceau.position.x = 13.6; faisceau.userData.faisceau = true; g.add(faisceau);
    for (const s of [-1, 1]) {
      g.add(P([[-5.4, s * 1.5], [-3, s * 1.5], [-4.6, s * 4.6], [-6.2, s * 4.8]], 0.24, s > 0 ? M.b : M.a, -0.2, 0.1)); g.add(P([[-4.8, s * 4.2], [-4.6, s * 4.6], [-6.2, s * 4.8], [-6.3, s * 4.4]], 0.3, M.livree, -0.23, 0.06));
      g.add(tuyau([[2.4, 0.3, s * 1.2], [0.6, 0.9, s * 1.5], [-2.4, 0.7, s * 1.6], [-5, 0.5, s * 1.3]], 0.1, s > 0 ? M.cuivre : M.cable));
      moteur(g, -6.9, 0.1, s * 1.25, 0.95, 3); canon(g, 2.2, -0.75, s * 1.3, 2.6); details(g, al, 10, [-5, -3.6], s > 0 ? [1.7, 3.2] : [-3.2, -1.7], 0.12, 0.7);
      g.add(B(0.05, 0.05, 2.4, M.noir, 1.2, 0.8, s * 2.2)); g.add(B(1.3, 0.05, 0.06, M.noir, 1.2, 0.8, s * 3.2)); // antennes
      lampe(g, -5.4, 0.2, s * 4.9, 1.8, s > 0 ? 0x40ff60 : 0xff3030);
    }
    details(g, al, 18, [2.5, 4.4], [-1.2, 1.2], 0.66, 0.6); details(g, al, 22, [-5.6, 2], [-0.3, 0.3], 0.95, 0.7);
    tourelle(g, 0.4, 1.35, 0);
    return g;
  };

  // --- Ennemis --------------------------------------------------------------------------
  const E = {};
  const deforme = (geo, f) => { const p = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; };
  const patte = (g, pts, r, mat) => { for (let i = 0; i < pts.length - 1; i++) { const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]), l = a.distanceTo(b); const c = new THREE.Mesh(new THREE.CylinderGeometry(r * (1 - (i + 1) / pts.length) + 0.02, r * (1 - i / pts.length) + 0.03, l, 6), mat); c.position.copy(a).lerp(b, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(c); const j = new THREE.Mesh(new THREE.SphereGeometry(r * (1 - i / pts.length) * 1.25, 6, 5), mat); j.position.copy(a); g.add(j); } };
  const chairE = chair.clone(); chairE.emissiveIntensity = 0.9;

  // A. L'équipage : des combinaisons vides, portées par la chair.
  E.equipage = () => {
    const g = new THREE.Group();
    const sph = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat); q.position.set(x, y, z); q.scale.set(sx, sy, sz); g.add(q); return q; };
    sph(0.95, M.toile, 0, 0, 0, 1.2, 0.8, 1); sph(0.72, M.toile, 1.55, 0.15, 0); // torse, casque
    sph(0.6, m.noir, 1.86, 0.22, 0, 0.85, 0.85, 0.95);
    const bag = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.1, 8, 20), M.c); bag.rotation.y = Math.PI / 2; bag.position.set(1.02, 0.08, 0); g.add(bag);
    const visr = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 6, 18), M.b); visr.rotation.y = Math.PI / 2; visr.position.set(2.05, 0.25, 0); g.add(visr);
    g.add(B(1, 0.6, 1.1, M.b, -0.2, 0.75, 0)); for (const z of [-0.3, 0.3]) g.add(C(0.22, 0.22, 1.2, M.livree, -0.2, 1.1, z, 10));
    // Sangles, pièces cousues, déchirures d'où sort la chair.
    for (const [x, r] of [[-0.75, 0.72], [0.45, 0.8]]) { const q = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 6, 22), M.cable); q.rotation.y = Math.PI / 2; q.scale.x = 1.22; q.position.x = x; g.add(q); }
    g.add(B(0.5, 0.4, 0.5, M.noir, 0.75, 0.55, -0.45, 0.2)); g.add(B(0.5, 0.12, 0.4, M.c, 1.4, 0.82, 0.1, 0.2));
    for (let i = 0; i < 5; i++) g.add(effile([[0.1 + i * 0.1, 0.6, 0.6], [0.2 + i * 0.12, 1, 0.9 + i * 0.05], [-0.2 + i * 0.3, 0.9, 1.5 + (i % 2) * 0.3]], 0.09, chairE));
    // Chair qui sort de la visière et des manches.
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(effile([[2.1, 0.25, 0], [2.5, 0.25 + Math.sin(a) * 0.45, Math.cos(a) * 0.5], [2.95 + (i % 3) * 0.3, 0.1 + Math.sin(a) * 0.4, Math.cos(a) * 1.05], [3.6 + (i % 3) * 0.5, -0.1, Math.cos(a) * 0.9]], 0.13, chairE)); }
    const membre = (z, dir, l) => { g.add(tuyau([[dir > 0 ? 0.6 : -0.8, 0, z * 0.6], [dir * 1.1, -0.1, z * 1.7], [dir * 2.0, 0.2, z * 1.9]], 0.33, M.toile)); g.add(C(0.36, 0.36, 0.2, M.c, dir * 2, 0.2, z * 1.9, 10));
      for (let i = 0; i < 5; i++) g.add(effile([[dir * 2, 0.2, z * 1.9], [dir * (2.6 + l * 0.3), 0.3 * (i % 2), z * (1.7 + i * 0.22)], [dir * (3 + l + i * 0.25), 0, z * (1.2 + i * 0.35)]], 0.14, chairE)); };
    membre(1, 1, 0.4); membre(-1, 1, 0.8); membre(0.7, -1, 1.6); membre(-0.7, -1, 1.1);
    for (const [y, z, t] of [[0.42, 0.2, 0.9], [0.36, -0.2, 0.7], [0.12, 0.05, 0.45]]) { lampe(g, 2.35, y, z, t, 0xff3018, 1); lampe(g, 2.36, y, z, t * 0.35, 0xffd0a0, 1); } lampe(g, 0.7, 0.9, 0.5, 0.6, 0x62e36c, 0.8);
    return g;
  };
  // B. Les abyssaux : peau translucide, squelette visible, leurre lumineux qui imite une lampe.
  E.abyssal = () => {
    const g = new THREE.Group();
    const corps = new THREE.Mesh(deforme(new THREE.SphereGeometry(1, 30, 18), (v) => { const k = (v.x + 1) / 2; v.x *= 2.1; v.y *= 0.5 + k * 0.45; v.z *= 0.4 + k * 0.75; }), M.peau); g.add(corps);
    for (let i = 0; i < 8; i++) { const x = -1.6 + i * 0.36, k = 0.35 + i * 0.07; const c = new THREE.Mesh(new THREE.TorusGeometry(k, 0.045, 5, 16, Math.PI * 1.3), M.os); c.rotation.y = Math.PI / 2; c.position.x = x; g.add(c); }
    g.add(C(0.07, 0.1, 3.4, M.os, -0.4, 0.35, 0, 6));
    for (let i = 0; i < 13; i++) { for (const s of [-1, 1]) { const a = -1.15 + i * 0.19 + (s > 0 ? 0.095 : 0); const l = 0.6 + (i % 3) * 0.28, d = new THREE.Mesh(new THREE.ConeGeometry(0.075, l, 6), M.os); d.position.set(1.55 + Math.cos(a) * 0.6, s * (0.42 - l * 0.4), Math.sin(a) * 0.95); d.rotation.set(s > 0 ? Math.PI : 0, 0, 0); g.add(d); } }
    for (const s of [-1, 1]) { g.add(P([[-0.9, s * 0.6], [0.5, s * 0.8], [-0.4, s * 2], [-1.9, s * 2.5]], 0.05, M.peau, 0, 0.02)); for (let i = 0; i < 4; i++) g.add(tuyau([[0.2 - i * 0.3, 0.05, s * 0.7], [-0.4 - i * 0.35, 0.05, s * (1.7 + i * 0.1)]], 0.035, M.os)); lampe(g, 1.35, 0.55, s * 0.55, 0.5, 0xbfefff, 0.9); }
    for (let i = 0; i < 5; i++) g.add(effile([[-1.9, 0, 0], [-3, 0.1, (i - 2) * 0.35], [-4.4 - (i % 2) * 0.7, 0, (i - 2) * 0.75]], 0.1, M.peau));
    g.add(tuyau([[0.7, 0.8, 0], [1.6, 1.9, 0], [2.9, 1.5, 0.1]], 0.06, M.noir)); lampe(g, 2.95, 1.4, 0.1, 2.6, 0xffa040, 0.6); const l = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), m.lampe); l.position.set(2.95, 1.45, 0.1); g.add(l);
    for (let i = 0; i < 7; i++) lampe(g, -1.6 + i * 0.4, 0.05, 0.55 + i * 0.05, 0.28, 0x5fd8ff, 0.8);
    return g;
  };
  // C. Les bernards : la chose vit dans un morceau de coque et marche avec.
  E.bernard = () => {
    const g = new THREE.Group(), al = creerAlea(5);
    g.add(P([[-1.6, -1.1], [0.5, -1.4], [1.3, -0.4], [1.0, 0.9], [-0.6, 1.3], [-1.9, 0.6]], 0.55, M.c, 0.45, 0.12)); g.add(B(1.7, 0.12, 1.1, M.livree, -0.3, 1.25, 0.1, 0.3)); g.add(B(1.2, 0.5, 0.7, M.b, -0.9, 1.35, -0.4, -0.2)); g.add(C(0.42, 0.5, 1.2, M.noir, -1.8, 0.9, 0.5, 12));
    details(g, al, 9, [-1, 0.6], [-0.7, 0.8], 1.3, 0.6);
    for (let i = 0; i < 4; i++) g.add(tuyau([[-1.4, 0.9, -0.6 + i * 0.4], [-2.4, 0.7, -0.9 + i * 0.6], [-3 - i * 0.2, 0.3, -1 + i * 0.7]], 0.05, i % 2 ? M.cable : M.cuivre));
    const c = new THREE.Mesh(deforme(new THREE.SphereGeometry(1, 20, 14), (v) => { v.x *= 1.35; v.y *= 0.5; v.z *= 1.0; v.y += Math.sin(v.x * 5 + v.z * 4) * 0.06; }), chairE); c.position.set(0.3, 0.2, 0); g.add(c);
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const x = 0.9 - i * 0.65; patte(g, [[x, 0.2, s * 0.8], [x + 0.5 - i * 0.25, 0.95, s * 1.75], [x + 0.9 - i * 0.55, 0.1, s * 2.5], [x + 1.0 - i * 0.65, -0.6, s * 2.85]], 0.2, i % 2 ? M.os : chairE); } patte(g, [[1.3, 0.2, s * 0.5], [2.1, 0.4, s * 0.95], [2.9, 0.1, s * 0.35]], 0.24, M.os); }
    for (const [y, z, t] of [[0.42, 0.25, 0.45], [0.42, -0.25, 0.45], [0.55, 0.6, 0.3], [0.55, -0.6, 0.3], [0.62, 0.05, 0.3]]) lampe(g, 1.5, y, z, t, 0xffa030, 1);
    return g;
  };
  // D. Les ombres : noires, presque invisibles ; on ne voit que le liseré et les yeux.
  E.ombre = () => {
    const g = new THREE.Group();
    const c = new THREE.Mesh(deforme(new THREE.SphereGeometry(1, 26, 16), (v) => { const k = (v.x + 1) / 2; v.x *= 2.4; v.y *= 0.28 + k * 0.3; v.z *= 0.25 + Math.sin(k * 3) * 0.55; }), M.ombre); g.add(c);
    for (const s of [-1, 1]) { g.add(P([[1.6, s * 0.3], [-0.2, s * 0.5], [-1.6, s * 2.9], [0.4, s * 2.2]], 0.07, M.ombre, 0.05, 0.04)); g.add(P([[-0.6, s * 0.4], [-1.6, s * 0.3], [-3.6, s * 2.2], [-2.0, s * 1.9]], 0.06, M.ombre, 0, 0.04)); patte(g, [[1.9, 0, s * 0.35], [2.8, 0.1, s * 0.75], [3.7, -0.1, s * 0.3]], 0.14, M.ombre); }
    for (let i = 0; i < 5; i++) g.add(effile([[-2, 0, 0], [-3.2, 0.1, (i - 2) * 0.25], [-5 - (i % 2), 0, (i - 2) * 0.7]], 0.13, M.ombre));
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) lampe(g, 2.0 - i * 0.32, 0.35 + i * 0.04, s * (0.2 + i * 0.13), 0.42 - i * 0.07, 0xe8f2ff, 1);
    return g;
  };
  return { V, E, M };
}
