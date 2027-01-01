// Le carré du vaisseau, là où l'on vit : étagère à trophées, fusil au mur, photos, bâtons à la craie,
// lampe et tasses qui se balancent quand le vaisseau tourne, radio.
//
// const K = await creerCarre(A, scene, monde) ; K.image(dt, t, nez, secousse) (nez : quaternion du vaisseau) ;
// K.ranger({ possedes, porte }) : les armes au râtelier ; K.visee(camera) : celle qu'on regarde ;
// K.trophees({ volants, sentinelles, nids }) : ce qu'on a abattu, montré au mur ; K.radio(oui) ; K.balance : l'angle de la lampe.
// Aucune vraie lumière en plus : chacune coûterait sur tout l'écran.

import { CARRE as D } from '../data/cockpit.js';
import { ARMES as TIRS } from '../data/combatDirect.js';
import { EQUIPEMENT } from '../data/heros.js';

const ARMES = EQUIPEMENT.filter((e) => e.emplacement === 'arme').map((e) => ({ id: e.id, modele: TIRS[e.id]?.modele || 'arme' }));

// Les armes sont modelées avec la main qui les tient : au mur, elle n'a rien à faire là. On retire les morceaux qui
// sont à sa place (derrière et sous la poignée, mêmes bornes que art/blender/decor/armes_portraits.py), la poignée reste.
function sansMain(THREE, g) {
  const po = g.attributes.position, ix = g.index, n = po.count, chef = new Int32Array(n), vus = new Map(), tete = (i) => { while (chef[i] !== i) i = chef[i] = chef[chef[i]]; return i; };
  for (let i = 0; i < n; i++) { const c = `${Math.round(po.getX(i) * 500)},${Math.round(po.getY(i) * 500)},${Math.round(po.getZ(i) * 500)}`, d = vus.get(c); chef[i] = d ?? i; if (d === undefined) vus.set(c, i); }
  for (let k = 0; k < ix.count; k += 3) { const a = tete(ix.getX(k)); chef[tete(ix.getX(k + 1))] = a; chef[tete(ix.getX(k + 2))] = a; }
  const iles = new Map(); for (let i = 0; i < n; i++) { const t = tete(i); let l = iles.get(t); if (!l) iles.set(t, l = { n: 0, x: 0, y: 0, z: 0, bas: 9, haut: -9 }); const y = po.getY(i) / 6; l.n++; l.x += po.getX(i) / 6; l.y += y; l.z += po.getZ(i) / 6; l.bas = Math.min(l.bas, y); l.haut = Math.max(l.haut, y); }
  for (const l of iles.values()) { const x = Math.abs(l.x / l.n), y = l.y / l.n, z = l.z / l.n; l.main = (z > 0.105 && y < -0.045 && !(x < 0.004 && l.bas > -0.195 && l.haut > -0.06)) || (z > 0.095 && z < 0.135 && y > -0.17 && y < -0.07 && x > 0.008); }
  const garde = []; for (let k = 0; k < ix.count; k += 3) if (!iles.get(tete(ix.getX(k))).main) garde.push(ix.getX(k), ix.getX(k + 1), ix.getX(k + 2));
  const f = new THREE.BufferGeometry(); for (const a in g.attributes) f.setAttribute(a, g.attributes[a]); f.setIndex(garde);
  const b = f.boundingBox = new THREE.Box3(), v = new THREE.Vector3(); for (const i of garde) b.expandByPoint(v.fromBufferAttribute(po, i)); f.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); return f;
}

export async function creerCarre(A, scene, monde) {
  const { THREE, KP, KM, kit, T } = A, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), G = new THREE.Group(); G.userData.garde = true; // garde sa peau
  await Promise.all([KP.nu_aile ? 0 : A.pieces('nuee'), KP.grappe ? 0 : A.pieces('nid')]);
  // Où est vraiment le mur : on le touche du bout d'un rayon, avant de rien accrocher.
  scene.updateMatrixWorld(true); const ray = new THREE.Raycaster(), mur = (x, y, z, dx, dz, defaut) => { ray.set(V(x, y, z), V(dx, 0, dz)); ray.far = 4; const l = ray.intersectObject(monde.world, true).filter((h) => h.object.visible); return l.length ? l[0].distance : defaut; };
  const XD = 0.2 + Math.min(...[3.3, 4, 4.7].map((z) => mur(0.2, 1.75, z, 1, 0, 1.4))), ZF = 4.4 + Math.min(...[-4.4, -3.7, -3].map((x) => mur(x, 1.75, 4.4, 0, 1, 1.2)));
  scene.add(G);

  const metal = new THREE.MeshStandardMaterial({ color: 0x2c302b, roughness: 0.5, metalness: 0.75 }), bois = new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.72 }), laiton = new THREE.MeshStandardMaterial({ color: 0x9a7433, roughness: 0.35, metalness: 0.9 }), email = [0xb9ab8c, 0x4f6257, 0x9c4f26].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.1 }));
  const boite = (l, h, p, m, x, y, z, ou = G) => { const o = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; ou.add(o); return o; };
  const rond = (r1, r2, h, m, x, y, z, ou = G, n = 16, ouvert = false) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n, 1, ouvert), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; ou.add(o); return o; };
  // Une pièce du kit ramenée à une taille donnée, centrée sur elle-même.
  const piece = (nom, taille, axe) => { const g = new THREE.Group(), k = kit(nom), b = new THREE.Box3().setFromObject(k), c = b.getCenter(V()), t = b.getSize(V()); k.position.copy(c).negate(); g.add(k); g.scale.setScalar(taille / t[axe]); g.userData.t = t.multiplyScalar(taille / t[axe]); return g; };

  // --- L'étagère, contre le mur de droite : une planche, deux équerres, un rebord de laiton.
  const YE = 1.36, ZE = 4.15; boite(0.27, 0.035, 2.1, bois, XD - 0.145, YE, ZE); boite(0.012, 0.03, 2.1, laiton, XD - 0.285, YE + 0.03, ZE);
  for (const z of [ZE - 0.85, ZE + 0.85]) { boite(0.24, 0.02, 0.03, metal, XD - 0.13, YE - 0.03, z); boite(0.02, 0.2, 0.03, metal, XD - 0.015, YE - 0.11, z); }
  // --- Le râtelier, au-dessus : un rail, une place par arme, une veilleuse sous celle qu'on emportera.
  const YR = 1.99, ZR = 4.02, place = (i) => ZR + (i - (ARMES.length - 1) / 2) * 0.735, eteint = new THREE.MeshStandardMaterial({ color: 0x1a120a, roughness: 0.5 }), allume = new THREE.MeshStandardMaterial({ color: 0x1a0c02, emissive: 0xff8a2c, emissiveIntensity: 2.4 }), veilleuses = [], pendues = {};
  boite(0.02, 0.055, 2.86, metal, XD - 0.012, YR + 0.005, ZR); ARMES.forEach((a, i) => { boite(0.03, 0.035, 0.15, metal, XD - 0.014, YR - 0.19, place(i)); const v = boite(0.012, 0.014, 0.11, eteint, XD - 0.032, YR - 0.19, place(i)); v.castShadow = false; veilleuses.push(v); });
  let portee = '', rangement = Promise.resolve();
  function pendreArme(id, i) {
    const nom = ARMES[i].modele, g = new THREE.Group(), b = new THREE.Box3(), formes = KP[nom].map((q) => { const f = sansMain(THREE, q.g); b.union(f.boundingBox); return [f, q.m]; }), e = 0.68 / (b.max.z - b.min.z), c = b.getCenter(V());
    for (const [f, m] of formes) { if (!f.index.count) continue; const o = new THREE.Mesh(f, m); o.scale.setScalar(e); o.position.copy(c).multiplyScalar(-e); o.castShadow = o.receiveShadow = true; g.add(o); }
    const p = formes[0][0], po = p.attributes.position, sous = (z) => { let y = 9; for (let k = 0; k < p.index.count; k++) { const n = p.index.getX(k); if (Math.abs((po.getZ(n) - c.z) * e - z) < 0.02) y = Math.min(y, (po.getY(n) - c.y) * e); } return y === 9 ? 0 : y; }; // où la poser sur ses deux crochets
    for (const z of [-0.2, 0.02]) { const y = sous(z); boite(0.12, 0.014, 0.018, metal, 0.03, y - 0.007, z, g); boite(0.014, 0.05, 0.018, metal, -0.03, y + 0.015, z, g); }
    g.position.set(XD - 0.09, YR + 0.03, place(i)); G.add(g); pendues[id] = g; for (const [, m] of formes) for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) A.renderer.initTexture(t); // sur la carte tout de suite, pas au premier regard
  }
  // Celles qu'on possède, une à une : chaque modèle ne se charge que pour qui l'a.
  function ranger({ possedes = [], porte = '' } = {}) {
    portee = porte; ARMES.forEach((a, i) => { veilleuses[i].material = a.id === portee ? allume : eteint; });
    rangement = rangement.then(async () => { for (const [i, a] of ARMES.entries()) if (possedes.includes(a.id) && !pendues[a.id]) { await A.chargerArme(a.id).then(() => pendreArme(a.id, i)).catch(() => {}); await new Promise((r) => { setTimeout(r, 120); }); } });
    return rangement;
  }
  // L'arme que l'on regarde, ou null.
  const oeil = V(), vers = V();
  function visee(camera) { camera.getWorldPosition(oeil); camera.getWorldDirection(vers); const k = (XD - 0.09 - oeil.x) / vers.x; if (!(k > 0 && k < 3)) return null; const y = oeil.y + vers.y * k, z = oeil.z + vers.z * k; if (y < YR - 0.2 || y > YR + 0.3) return null; const i = ARMES.findIndex((a, n) => Math.abs(place(n) - z) < 0.36); return i >= 0 && pendues[ARMES[i].id] ? ARMES[i].id : null; }

  // --- Les trophées : cachés tant qu'on ne les a pas gagnés.
  const sec = new Map(), secher = (g) => { g.traverse((o) => { if (!o.isMesh) return; if (!sec.has(o.material)) { const m = o.material.clone(); m.color.multiply(new THREE.Color(0.5, 0.62, 0.55)); m.roughness = 1; m.emissiveIntensity = 0; sec.set(o.material, m); } o.material = sec.get(o.material); }); return g; }; // une peau morte depuis longtemps
  const L = {}, trophee = (nom, o) => { o.visible = false; G.add(o); L[nom] = o; return o; };
  { const g = new THREE.Group(), q = secher(piece('nu_queue', 0.62, 'z')); q.position.set(0, 0.62 * 0.11 + 0.03, 0); g.add(q); boite(0.16, 0.03, 0.3, bois, 0, 0.015, 0, g); g.position.set(XD - 0.15, YE + 0.018, ZE - 0.62); trophee('queue', g); }
  { const g = new THREE.Group(), d = piece('drone', 0.32, 'x'); d.rotation.y = -Math.PI / 2 + 0.25; d.position.y = 0.19; g.add(d); rond(0.05, 0.075, 0.05, metal, 0, 0.025, 0, g); g.position.set(XD - 0.15, YE + 0.018, ZE + 0.02); trophee('sentinelle', g); }
  { const g = new THREE.Group(), d = piece('grappe', 0.3, 'x'); d.rotation.y = -Math.PI / 2; d.position.y = d.userData.t.y / 2; g.add(d); g.position.set(XD - 0.15, YE + 0.018, ZE + 0.46); trophee('nid', g); }
  { const g = new THREE.Group(), a = secher(piece('nu_aile', 1.5, 'x')); a.rotation.x = Math.PI / 2; a.position.z = -0.12; g.add(a); g.position.set(-4.15, 2.04, ZF - 0.05); g.rotation.z = -0.06; trophee('aile', g); }
  // Les bâtons à la craie, par cinq. Redessinés seulement quand le compte change.
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 320; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const craie = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.42), new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })); craie.position.set(-3.95, 1.36, ZF - 0.012); craie.rotation.y = Math.PI; craie.receiveShadow = true; G.add(craie);
  function batons(n) {
    const c = cv.getContext('2d'); c.clearRect(0, 0, 1024, 320); c.strokeStyle = '#2b1d14'; c.lineCap = 'round'; const h = (i) => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s) - 0.5; };
    for (let i = 0; i < Math.min(n, 120); i++) { const p = Math.floor(i / 5), k = i % 5, x = 40 + (p % 12) * 82, y = 20 + Math.floor(p / 12) * 150; for (let e = 0; e < 3; e++) { c.lineWidth = 5 - e * 1.4; c.globalAlpha = 0.42; c.beginPath(); if (k < 4) { c.moveTo(x + k * 14 + h(i) * 5 + e, y + h(i + 9) * 12); c.lineTo(x + k * 14 + h(i + 5) * 6 - e, y + 108 + h(i + 3) * 14); } else { c.moveTo(x - 12, y + 84 + h(i) * 12 + e); c.lineTo(x + 56, y + 22 + h(i + 1) * 12 - e); } c.stroke(); } }
    tx.needsUpdate = true;
  }
  let vus = -1; function trophees({ volants = 0, sentinelles = 0, nids = 0 } = {}) { const n = volants + sentinelles + nids; if (n === vus) return; vus = n; L.queue.visible = volants >= D.seuils.queue; L.aile.visible = volants >= D.seuils.aile; L.sentinelle.visible = sentinelles > 0; L.nid.visible = nids > 0; batons(n); }

  // --- Les photos, scotchées près de la couchette : ceux qui dormaient ici, et le quai.
  const ld = new THREE.TextureLoader(), papier = new THREE.MeshStandardMaterial({ color: 0xcbbf9f, roughness: 0.9 }), scotch = new THREE.MeshStandardMaterial({ color: 0xa8905a, roughness: 0.6, transparent: true, opacity: 0.75 });
  await Promise.all(D.photos.map(async ([f, x, y, l, h, r]) => {
    const t = await ld.loadAsync(new URL(`../assets/${f}.webp`, import.meta.url).href).catch(() => null); if (!t) return; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const im = t.image.width / t.image.height, but = l / h; if (im > but) { t.repeat.x = but / im; t.offset.x = (1 - t.repeat.x) / 2; } else { t.repeat.y = im / but; t.offset.y = 1 - t.repeat.y; } // cadrer sans étirer
    const g = new THREE.Group(), p = new THREE.Mesh(new THREE.PlaneGeometry(l + 0.022, h + 0.05), papier), i = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ map: t, color: 0xb8a78c, roughness: 0.82 })), s = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.022), scotch);
    i.position.set(0, 0.012, 0.002); s.position.set(0.01, h / 2 + 0.022, 0.004); s.rotation.z = -r * 2; p.receiveShadow = i.receiveShadow = true; g.add(p, i, s); g.position.set(x, y, ZF - 0.014); g.rotation.set(0, Math.PI, r); G.add(g);
  }));

  // --- La radio, au bout de l'étagère : son cadran s'allume.
  const cadran = new THREE.MeshStandardMaterial({ color: 0x120a05, emissive: 0xffa040, emissiveIntensity: 0.12, roughness: 0.4 });
  { const g = new THREE.Group(); boite(0.15, 0.17, 0.3, email[1], 0, 0.085, 0, g); const c = boite(0.006, 0.05, 0.13, cadran, -0.077, 0.12, 0.05, g); c.castShadow = false; for (let i = 0; i < 5; i++) boite(0.006, 0.006, 0.1, metal, -0.077, 0.04 + i * 0.022, -0.08, g); for (const z of [0.02, 0.1]) { const b = rond(0.018, 0.018, 0.025, laiton, -0.085, 0.05, z, g); b.rotation.z = Math.PI / 2; } const a = rond(0.003, 0.004, 0.42, metal, 0.03, 0.36, -0.11, g, 6); a.rotation.x = -0.25; g.position.set(XD - 0.14, YE + 0.018, ZE + 0.86); g.rotation.y = 0.12; G.add(g); }

  // --- Ce qui pend. Chaque balancier : une longueur, une phase, sa vitesse ; tous reçoivent les mêmes secousses.
  const balanciers = [], pendre = (o, x, y, z, l, frein = 0.55) => { o.position.set(x, y, z); G.add(o); balanciers.push({ o, l, frein, x: 0, z: 0, vx: 0, vz: 0, p: balanciers.length * 1.7 }); return o; };
  { const g = new THREE.Group(), vert = new THREE.MeshStandardMaterial({ color: 0x2f3d33, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide }), amp = new THREE.MeshStandardMaterial({ color: 0x1a1208, emissive: 0xffc27a, emissiveIntensity: 2.2 });
    rond(0.006, 0.006, 0.52, metal, 0, -0.26, 0, g, 6); const ab = new THREE.Mesh(new THREE.LatheGeometry([[0.03, 0.12], [0.045, 0.1], [0.06, 0.06], [0.15, 0.0], [0.165, -0.015]].map(([x, y]) => new THREE.Vector2(x, y)), 28), vert); ab.position.y = -0.62; ab.castShadow = false; g.add(ab); const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), amp); b.position.y = -0.6; g.add(b);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xffb468, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.3, fog: false })); halo.scale.setScalar(0.55); halo.position.y = -0.66; g.add(halo); g.userData.feu = [amp, halo.material]; pendre(g, -0.95, 2.72, 2.85, 0.62, 0.4); }
  const profil = [[0, 0], [0.036, 0], [0.04, 0.008], [0.04, 0.08], [0.037, 0.08], [0.036, 0.012], [0, 0.01]].map(([x, y]) => new THREE.Vector2(x, y)), gTasse = new THREE.LatheGeometry(profil, 20), gAnse = new THREE.TorusGeometry(0.026, 0.005, 6, 14, Math.PI * 1.1);
  email.forEach((m, i) => { const g = new THREE.Group(), t = new THREE.Mesh(gTasse, m), a = new THREE.Mesh(gAnse, m); a.position.set(0, -0.024, 0); a.rotation.z = -0.1; t.rotation.z = Math.PI / 2; t.position.set(0.02, -0.075, 0); t.castShadow = true; g.add(t, a); g.rotation.y = i * 0.3; const c = new THREE.Group(); c.add(g); pendre(c, XD - 0.2, YE - 0.05, ZE - 0.35 + i * 0.2, 0.09, 0.8); rond(0.003, 0.003, 0.05, laiton, XD - 0.2, YE - 0.035, ZE - 0.35 + i * 0.2, G, 6); });
  { const g = new THREE.Group(); rond(0.0025, 0.0025, 0.3, laiton, 0, -0.15, 0, g, 5); for (const s of [-1, 1]) { const p = boite(0.03, 0.05, 0.003, laiton, s * 0.008, -0.32, s * 0.003, g); p.rotation.z = s * 0.12; } pendre(g, -4.86, 1.98, 3.02, 0.3, 0.35); } // des plaques, au montant de la couchette

  // --- Le coin du fond : un casier, des caisses.
  { const c = kit('casier'); c.position.set(-5.3, 0, ZF - 0.36); c.rotation.y = Math.PI; G.add(c); monde.obstacles.push({ x: -5.3, z: ZF - 0.36, r: 0.45 }); const q = kit('coffre', 0.8); q.position.set(-4.55, 0, ZF - 0.36); q.rotation.y = Math.PI + 0.2; G.add(q); monde.obstacles.push({ x: -4.55, z: ZF - 0.36, r: 0.36 }); }

  // Les petites pièces fixes, regroupées par matière : une cinquantaine d'objets deviennent huit.
  { const fixes = new Map(), bouge = new Set([...veilleuses, ...Object.values(L), ...balanciers.map((b) => b.o)]), M = [metal, bois, laiton, papier, scotch, ...email]; G.updateMatrixWorld(true);
    const voir = (o) => { if (bouge.has(o)) return; for (const e of o.children) voir(e); if (o.isMesh && M.includes(o.material)) { if (!fixes.has(o.material)) fixes.set(o.material, []); fixes.get(o.material).push(o); } }; voir(G);
    for (const [m, l] of fixes) { const o = new THREE.Mesh(A.X.mergeGeometries(l.map((e) => e.geometry.clone().applyMatrix4(e.matrixWorld))), m); o.castShadow = m !== papier && m !== scotch; o.receiveShadow = true; G.add(o); for (const e of l) { e.removeFromParent(); e.geometry.dispose(); } } }

  let allumee = false; const avant = new THREE.Quaternion(), dq = new THREE.Quaternion(); let pret = false, ox = 0, oz = 0, secAvant = 0; batons(0);
  return {
    trophees, pendre, ranger, visee, get portee() { return portee; }, get pendues() { return Object.keys(pendues); }, get nombre() { return Object.values(L).filter((o) => o.visible).length; }, etagere: V(XD, YE, ZE), radio(oui) { allumee = oui; cadran.emissiveIntensity = oui ? 1.8 : 0.12; }, get allumee() { return allumee; }, get balance() { return Math.hypot(balanciers[0].x, balanciers[0].z); },
    image(dt, t, nez, secousse, courant = 1) {
      if (dt <= 0) return; const d = Math.min(dt, 0.05);
      if (!pret) { avant.copy(nez); pret = true; } dq.copy(avant).invert().multiply(nez); avant.copy(nez); const w = 2 * Math.sign(dq.w || 1) / dt, wy = Math.max(-1, Math.min(1, dq.y * w)), wx = Math.max(-1, Math.min(1, dq.x * w)); ox += (wx - ox) * Math.min(1, dt * 5); oz += (wy - oz) * Math.min(1, dt * 5);
      const choc = secousse - secAvant; secAvant = secousse;
      for (const b of balanciers) { // le vaisseau tourne : tout penche ; il encaisse : tout saute ; sinon, les moteurs les font frémir
        const g = 9.8 / (b.l + 0.12), cx = ox * 0.55 + Math.sin(t * 0.9 + b.p) * 0.012, cz = oz * 0.75 + Math.sin(t * 0.7 + b.p * 2) * 0.014, coup = secousse > 0.02 ? secousse * 14 : 0; if (choc > 0.15) { const an = Math.random() * 6.28; b.vx += Math.cos(an) * choc * 1.3; b.vz += Math.sin(an) * choc * 1.3; }
        b.vx += ((cx - b.x) * g - b.vx * b.frein + (Math.random() - 0.5) * coup) * d; b.vz += ((cz - b.z) * g - b.vz * b.frein + (Math.random() - 0.5) * coup) * d;
        b.x = Math.max(-0.7, Math.min(0.7, b.x + b.vx * d)); b.z = Math.max(-0.7, Math.min(0.7, b.z + b.vz * d)); b.o.rotation.x = b.x; b.o.rotation.z = b.z; }
      const [amp, halo] = balanciers[0].o.userData.feu; amp.emissiveIntensity = 2.2 * courant + 0.02; halo.opacity = 0.3 * courant; if (allumee) cadran.emissiveIntensity = (1.6 + Math.sin(t * 23) * Math.sin(t * 7) * 0.3) * courant;
    },
  };
}
