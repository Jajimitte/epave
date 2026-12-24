// Visages vivants (24 décembre, demande d'Andreas : « la gueule du capitaine », façon écran radio
// de jeu de stratégie). De vraies têtes 3D, fabriquées par outils/visages (base MakeHuman, CC0) :
// peau, rides, cicatrices, yeux, poils posés un par un ici, armure de bord et casque radio.
//
// - chargerVisage(nom) -> Promise<Visage> ; Visage = { groupe, poser(etat), relief(pixels), liberer() }
//   poser({ paupieres, bouche, levres, large, sourcilsBas, sourcilsHaut, serre, grimace, plisse,
//   regardX, regardY, teteX, teteY, teteZ, souffle }) : valeurs 0-1 (angles en radians).
// - fondPasserelle(x, l, h) : la passerelle floue derrière le capitaine (canvas 2D).
// - CAMERA : cadrage du buste. L'unité est la distance yeux-bouche ; l'origine, entre les yeux.
// Chiffres et réglages : data/visages.js. Rien ne tourne à chaque image : heros3d.js photographie.

import * as THREE from 'three';
import { PERSONNAGES, POILS } from './poils.js';

const RACINE = new URL('./tetes/', import.meta.url);
const TYPES = { int8: Int8Array, uint8: Uint8Array, int16: Int16Array, uint16: Uint16Array };
const promesses = new Map();
const une = (cle, faire) => { if (!promesses.has(cle)) promesses.set(cle, faire().catch((e) => { promesses.delete(cle); throw e; })); return promesses.get(cle); };

const lire = (nom) => une(nom, async () => {
  const r = await fetch(new URL(`${nom}.bin`, RACINE));
  if (!r.ok) throw new Error(`visage ${nom} : ${r.status}`);
  const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = {};
  for (const [k, [type, debut, taille]] of Object.entries(meta.blocs)) o[k] = new TYPES[type](b, 4 + n + debut, taille);
  return { meta, ...o };
});
const image = (nom, couleur) => une(nom, async () => {
  const t = await new THREE.TextureLoader().loadAsync(new URL(nom, RACINE).href);
  if (couleur) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
});

function hasard(graine) { let g = graine; return () => { g = (g * 16807) % 2147483647; return g / 2147483647; }; }
function toile(l, h, dessin, repete) {
  const c = document.createElement('canvas'); c.width = l; c.height = h; dessin(c.getContext('2d'), l, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repete) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repete); }
  return t;
}

// La lumière traverse un peu la peau : le rouge déborde dans l'ombre.
function traverser(mat) {
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
      'float nl0=dot(geometryNormal,directLight.direction);vec3 wr=vec3(.32,.1,.05);vec3 sss=clamp((vec3(nl0)+wr)/(1.+wr),0.,1.);sss*=sss*(3.-2.*sss)*.35+.65;reflectedLight.directDiffuse += directLight.color*sss*BRDF_Lambert( material.diffuseColor );'));
  };
  return mat;
}

function textureOeil(iris) {
  const [r, v, b] = iris;
  return toile(512, 512, (g, t) => {
    const a = hasard(77), m = t / 2;
    g.fillStyle = '#cfc2b4'; g.fillRect(0, 0, t, t);
    const bord = g.createRadialGradient(m, m, t * 0.1, m, m, t * 0.5); bord.addColorStop(0, 'rgba(190,150,130,0)'); bord.addColorStop(0.6, 'rgba(180,110,90,.25)'); bord.addColorStop(1, 'rgba(120,40,30,.8)');
    g.fillStyle = bord; g.fillRect(0, 0, t, t);
    g.lineWidth = 1.2;
    for (let k = 0; k < 46; k++) {
      let w = a() * 6.283, d = t * 0.5; g.strokeStyle = `rgba(150,40,30,${0.15 + a() * 0.35})`; g.beginPath(); g.moveTo(m + Math.cos(w) * d, m + Math.sin(w) * d);
      while (d > t * (0.2 + a() * 0.12)) { d -= 10; w += (a() - 0.5) * 0.12; g.lineTo(m + Math.cos(w) * d, m + Math.sin(w) * d); } g.stroke();
    }
    // Iris : rayon 0,155 de l'image, anneau sombre, fibres.
    const R = t * 0.155, d = g.createRadialGradient(m, m, 0, m, m, R * 1.08);
    d.addColorStop(0, `rgb(${r * 0.75 | 0},${v * 0.65 | 0},${b * 0.5 | 0})`); d.addColorStop(0.45, `rgb(${r},${v},${b})`); d.addColorStop(0.8, `rgb(${r * 0.7 | 0},${v * 0.72 | 0},${b * 0.76 | 0})`); d.addColorStop(0.95, 'rgb(16,18,20)'); d.addColorStop(1, 'rgba(30,24,22,0)');
    g.fillStyle = d; g.beginPath(); g.arc(m, m, R * 1.08, 0, 7); g.fill();
    for (let k = 0; k < 220; k++) { const w = a() * 6.283, i = R * (0.4 + a() * 0.15), e = R * (0.6 + a() * 0.3); g.strokeStyle = a() < 0.5 ? `rgba(230,230,215,${a() * 0.3})` : `rgba(10,12,14,${a() * 0.35})`; g.beginPath(); g.moveTo(m + Math.cos(w) * i, m + Math.sin(w) * i); g.lineTo(m + Math.cos(w + 0.03) * e, m + Math.sin(w + 0.03) * e); g.stroke(); }
    g.fillStyle = '#050505'; g.beginPath(); g.arc(m, m, R * 0.4, 0, 7); g.fill();
  });
}

function construire(tete, perso, peau, relief) {
  const { meta } = perso, k = 1 / meta.unite, E = [0, (meta.yeux.G[1]), meta.yeux.G[2]]; // origine : entre les yeux
  const nv = perso.sommets.length / 3, base = new Float32Array(nv * 3), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), masques = perso.masques;
  for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) base[i * 3 + c] = (perso.sommets[i * 3 + c] * meta.echelle + meta.centre[c] - E[c]) * k;
  // Sommets de rendu : un par couple (sommet, uv).
  const couples = new Map(), origine = [], uvs = [], indices = [[], [], [], [], []], nf = tete.genre.length;
  const sommet = (a, u) => { const cle = a * 65536 + u; let r = couples.get(cle); if (r === undefined) { r = origine.length; couples.set(cle, r); origine.push(a); uvs.push(tete.uv[u * 2] / 65535, tete.uv[u * 2 + 1] / 65535); } return r; };
  for (let f = 0; f < nf; f++) {
    const s = [0, 1, 2, 3].map((q) => sommet(tete.faces[f * 4 + q], tete.facesUv[f * 4 + q])), L = indices[tete.genre[f]];
    L.push(s[0], s[1], s[2], s[0], s[2], s[3]);
  }
  const geo = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(origine.length * 3), 3), N = new THREE.BufferAttribute(new Float32Array(origine.length * 3), 3);
  geo.setAttribute('position', P); geo.setAttribute('normal', N); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices.flat()); let o = 0; indices.forEach((L, i) => { geo.addGroup(o, L.length, i); o += L.length; });
  const dents = new THREE.MeshStandardMaterial({ color: 0x4c4231, roughness: 0.28, metalness: 0 });
  const mats = [
    traverser(new THREE.MeshPhysicalMaterial({ map: peau, bumpMap: relief, bumpScale: 1.5, roughness: 0.56, metalness: 0, specularIntensity: 0.75, sheen: 0.2, sheenRoughness: 0.5, sheenColor: new THREE.Color(0.5, 0.35, 0.3) })),
    dents, dents, new THREE.MeshStandardMaterial({ color: 0x6a2a24, roughness: 0.4 }),
    new THREE.MeshStandardMaterial({ color: 0x14100d, roughness: 0.8, side: THREE.DoubleSide, transparent: true, opacity: 0.35 }),
  ];
  const peauM = new THREE.Mesh(geo, mats); peauM.castShadow = peauM.receiveShadow = true;
  const tetePivot = new THREE.Group(), haut = new THREE.Group(); tetePivot.position.set(0, -1.75, -1.05); haut.position.set(0, 1.75, 1.05); tetePivot.add(haut); haut.add(peauM);

  // --- Yeux ----------------------------------------------------------------------------------
  const texO = textureOeil(meta.iris), yeux = [];
  for (const c of ['G', 'D']) {
    const [x, y, z, r] = meta.yeux[c], R = r * k * 0.985, g = new THREE.Group(); g.position.set((x - E[0]) * k, (y - E[1]) * k, (z - E[2]) * k);
    const sg = new THREE.SphereGeometry(R, 40, 30), p = sg.attributes.position, u = sg.attributes.uv;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i) / R, Y = p.getY(i) / R, Z = p.getZ(i) / R, w = Math.acos(Math.max(-1, Math.min(1, Z))) / Math.PI, h = Math.hypot(X, Y) || 1; u.setXY(i, 0.5 + X / h * w, 0.5 + Y / h * w); }
    const oeil = new THREE.Mesh(sg, new THREE.MeshPhysicalMaterial({ map: texO, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04 })); oeil.receiveShadow = true;
    // La cornée bombe un peu : c'est elle qui accroche la lumière.
    const cornee = new THREE.Mesh(new THREE.SphereGeometry(R * 0.62, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0x000000, transparent: true, opacity: 0.16, roughness: 0.02, metalness: 0, specularIntensity: 1, depthWrite: false })); cornee.position.z = R * 0.46;
    g.add(oeil, cornee); haut.add(g); yeux.push(g);
  }

  // --- Poils : racines tirées sur la peau, chacun suit la peau quand le visage bouge ----------
  const peauTri = indices[0], a = hasard(meta.graine || 4242), H = meta.poils, aires = [];
  const dens = [0, 1, 2].map((ch) => { const cum = new Float32Array(peauTri.length / 3); let s = 0; for (let t = 0; t < cum.length; t++) {
    const i = origine[peauTri[t * 3]] , j = origine[peauTri[t * 3 + 1]], l = origine[peauTri[t * 3 + 2]], w = (masques[i * 4 + ch] + masques[j * 4 + ch] + masques[l * 4 + ch]) / 765;
    if (w > 0.03) { const ax = base[j * 3] - base[i * 3], ay = base[j * 3 + 1] - base[i * 3 + 1], az = base[j * 3 + 2] - base[i * 3 + 2], bx = base[l * 3] - base[i * 3], by = base[l * 3 + 1] - base[i * 3 + 1], bz = base[l * 3 + 2] - base[i * 3 + 2]; s += Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) * w; } cum[t] = s; } aires.push(s); return cum; });
  const especes = [['cheveux', H.cheveux], ['barbe', H.barbe], ['sourcils', 1]], brins = [];
  const vagues = (x, y, z) => Math.sin(x * 5.1 + z * 3.3) * 0.5 + Math.sin(y * 6.7 - x * 2.9 + z * 4.1) * 0.5;
  especes.forEach(([nom, quantite], ch) => {
    const D = { ...POILS[nom], ...(PERSONNAGES[meta.nom]?.[nom] || {}) }, n = Math.round(D.nombre * quantite * (nom === 'sourcils' ? 1 : Math.min(1.4, aires[ch] / D.aire))), cum = dens[ch], total = cum[cum.length - 1];
    if (!total) return;
    for (let q = 0; q < n; q++) {
      const v = a() * total; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < v) lo = m + 1; else hi = m; }
      let u = a(), w = a(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
      brins.push({ i: origine[peauTri[lo * 3]], j: origine[peauTri[lo * 3 + 1]], l: origine[peauTri[lo * 3 + 2]], u, w, ch, long: D.longueur * (0.55 + a() * 0.75), ep: D.epaisseur * (0.7 + a() * 0.6), hx: a() - 0.5, hy: a() - 0.5, hz: a() - 0.5, gris: a() < H.gris * (ch === 1 ? 2 : 1), clair: 0.65 + a() * 0.7, D });
    }
  });
  const nb = brins.length, PP = new Float32Array(nb * 15), PN = new Float32Array(nb * 15), PC = new Float32Array(nb * 15), PI = new Uint32Array(nb * 9), teinte = new THREE.Color().setRGB(...H.couleur.map((x) => x / 255), THREE.SRGBColorSpace);
  brins.forEach((b, q) => { const v = q * 5; PI.set([v, v + 1, v + 2, v + 1, v + 3, v + 2, v + 2, v + 3, v + 4], q * 9); const c = b.gris ? [0.2, 0.19, 0.17] : [teinte.r * b.clair, teinte.g * b.clair, teinte.b * b.clair]; for (let s = 0; s < 5; s++) { const e = [0.45, 0.45, 0.85, 0.85, 1.25][s]; PC.set([c[0] * e, c[1] * e, c[2] * e], (v + s) * 3); } });
  const pg = new THREE.BufferGeometry(); for (const [n, t] of [['position', PP], ['normal', PN], ['color', PC]]) pg.setAttribute(n, new THREE.BufferAttribute(t, 3)); pg.setIndex(new THREE.BufferAttribute(PI, 1));
  const poils = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, envMapIntensity: 0.4, side: THREE.DoubleSide })); poils.castShadow = false; poils.receiveShadow = true; poils.frustumCulled = false; peauM.frustumCulled = false; haut.add(poils);
  function coiffer(tout) {
    for (let q = 0; q < nb; q++) {
      const b = brins[q]; if (!tout && b.ch === 0) continue;
      const { i, j, l, u, w, D } = b, t = 1 - u - w, m = (T, c) => T[i * 3 + c] * t + T[j * 3 + c] * u + T[l * 3 + c] * w;
      const x = m(pos, 0), y = m(pos, 1), z = m(pos, 2); let nx = m(nor, 0), ny = m(nor, 1), nz = m(nor, 2); const r = Math.hypot(nx, ny, nz) || 1; nx /= r; ny /= r; nz /= r;
      const f = vagues(x, y, z), s = Math.sign(x) || 1;
      // Sens du poil : cheveux couchés vers l'arrière, barbe vers le bas, sourcils vers la tempe.
      let cx, cy, cz; if (b.ch === 0) { cx = f * 0.35; cy = -0.25 + (z > 0.6 ? 0.5 : 0); cz = z > 0.3 ? -0.5 : -0.75; } else if (b.ch === 1) { cx = -s * 0.05 + f * 0.3; cy = -1; cz = 0.12; } else { cx = s; cy = Math.abs(x) < 0.42 ? 0.75 : 0.05 - Math.abs(x) * 0.25; cz = -0.1; }
      const dn = cx * nx + cy * ny + cz * nz; cx -= dn * nx; cy -= dn * ny; cz -= dn * nz; const cr = Math.hypot(cx, cy, cz) || 1, lev = D.leve, h = D.desordre;
      let dx = nx * lev + cx / cr + b.hx * h, dy = ny * lev + cy / cr + b.hy * h, dz = nz * lev + cz / cr + b.hz * h; const dr = Math.hypot(dx, dy, dz) || 1; dx /= dr; dy /= dr; dz /= dr;
      const L = b.long * (b.ch === 2 ? 1 - Math.abs(x) * 0.25 : 1);
      // Largeur : perpendiculaire au poil et à la peau.
      let ex = dy * nz - dz * ny, ey = dz * nx - dx * nz, ez = dx * ny - dy * nx; const er = Math.hypot(ex, ey, ez) || 1, ep = b.ep; ex *= ep / er; ey *= ep / er; ez *= ep / er;
      const o = q * 15, mx = x + dx * L * 0.55, my = y + dy * L * 0.55, mz = z + dz * L * 0.55, g = D.courbe * L;
      const bx = x + (dx - nx * g) * L + cx / cr * g * 0.6, by = y + (dy - ny * g) * L + cy / cr * g * 0.6, bz = z + (dz - nz * g) * L + cz / cr * g * 0.6, e = 0.004;
      PP[o] = x - ex - nx * e; PP[o + 1] = y - ey - ny * e; PP[o + 2] = z - ez - nz * e; PP[o + 3] = x + ex - nx * e; PP[o + 4] = y + ey - ny * e; PP[o + 5] = z + ez - nz * e;
      PP[o + 6] = mx - ex * 0.8; PP[o + 7] = my - ey * 0.8; PP[o + 8] = mz - ez * 0.8; PP[o + 9] = mx + ex * 0.8; PP[o + 10] = my + ey * 0.8; PP[o + 11] = mz + ez * 0.8; PP[o + 12] = bx; PP[o + 13] = by; PP[o + 14] = bz;
      for (let v = 0; v < 5; v++) { PN[o + v * 3] = nx + b.hx * 0.7; PN[o + v * 3 + 1] = ny + b.hy * 0.7; PN[o + v * 3 + 2] = nz + b.hz * 0.7; }
    }
    pg.attributes.position.needsUpdate = pg.attributes.normal.needsUpdate = true;
  }

  // --- Expressions : somme des déplacements, normales refaites sur le maillage fermé ----------
  const EX = Object.entries(tete.meta.expressions).map(([nom, e]) => ({ nom, e: e * k, i: tete[`i_${nom}`], d: tete[`d_${nom}`] })), F = tete.faces;
  let premiere = true;
  function deformer(w) {
    pos.set(base);
    for (const { nom, e, i, d } of EX) { const p = (w[nom] || 0) * e; if (p) for (let q = 0; q < i.length; q++) { const s = i[q] * 3; pos[s] += d[q * 3] * p; pos[s + 1] += d[q * 3 + 1] * p; pos[s + 2] += d[q * 3 + 2] * p; } }
    nor.fill(0);
    for (let f = 0; f < F.length; f += 4) {
      const p = F[f] * 3, q = F[f + 1] * 3, r = F[f + 2] * 3, s = F[f + 3] * 3, ax = pos[r] - pos[p], ay = pos[r + 1] - pos[p + 1], az = pos[r + 2] - pos[p + 2], bx = pos[s] - pos[q], by = pos[s + 1] - pos[q + 1], bz = pos[s + 2] - pos[q + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      nor[p] += nx; nor[p + 1] += ny; nor[p + 2] += nz; nor[q] += nx; nor[q + 1] += ny; nor[q + 2] += nz; nor[r] += nx; nor[r + 1] += ny; nor[r + 2] += nz; nor[s] += nx; nor[s + 1] += ny; nor[s + 2] += nz;
    }
    for (let q = 0; q < origine.length; q++) { const s = origine[q] * 3, o3 = q * 3, r = Math.hypot(nor[s], nor[s + 1], nor[s + 2]) || 1; P.array[o3] = pos[s]; P.array[o3 + 1] = pos[s + 1]; P.array[o3 + 2] = pos[s + 2]; N.array[o3] = nor[s] / r; N.array[o3 + 1] = nor[s + 1] / r; N.array[o3 + 2] = nor[s + 2] / r; }
    P.needsUpdate = N.needsUpdate = true;
    coiffer(premiere); premiere = false;
  }

  const groupe = new THREE.Group(), buste = (deformer({}), geo.computeBoundingSphere(), armure(meta, haut, new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', P).setIndex(indices[0]), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))); groupe.add(tetePivot, buste);
  function poser(e = {}) {
    const ry = e.regardY || 0;
    deformer({ ...e, paupiereG: Math.min(1, (e.paupieres || 0) + Math.max(0, ry) * 0.5), paupiereD: Math.min(1, (e.paupieres || 0) + Math.max(0, ry) * 0.5) });
    for (const y of yeux) y.rotation.set(ry, e.regardX || 0, 0);
    tetePivot.rotation.set(e.teteX || 0, e.teteY || 0, e.teteZ || 0);
    const s = e.souffle || 0; buste.position.y = s * 0.03; tetePivot.position.y = -1.75 + s * 0.02;
  }
  poser({});
  // Le relief de Three.js dépend de la taille à l'écran : on lui donne le nombre de pixels par unité.
  const relief_ = (pixels) => { mats[0].bumpScale = pixels * 0.045; };
  return { groupe, poser, relief: relief_, liberer() { geo.dispose(); pg.dispose(); } };
}

// --- Armure de bord : col massif, épaulières de tôle, casque radio -----------------------------
let MA = null;
function toileUsee(couleur, graine) {
  const m = toile(512, 512, (g, t) => {
    const a = hasard(graine); g.fillStyle = couleur; g.fillRect(0, 0, t, t);
    for (let k = 0; k < t; k += 3) { g.fillStyle = `rgba(0,0,0,${0.12 + a() * 0.12})`; g.fillRect(0, k, t, 1); g.fillStyle = `rgba(255,240,220,${a() * 0.08})`; g.fillRect(k, 0, 1, t); }
    for (let k = 0; k < 60; k++) { const x = a() * t, y = a() * t, r = 20 + a() * 90, d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, a() < 0.7 ? 'rgba(10,8,6,.3)' : 'rgba(190,170,140,.1)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); }
  }, [3, 2]);
  return new THREE.MeshStandardMaterial({ map: m, bumpMap: m, bumpScale: 6, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
}
function matieres() {
  if (MA) return MA;
  const tole = (fond, ecail, bande) => (g, t) => {
    const a = hasard(991 + fond.length + ecail.length); g.fillStyle = fond; g.fillRect(0, 0, t, t);
    for (let k = 0; k < 2600; k++) { const c = a() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${c},${c},${c},${a() * 0.05})`; g.fillRect(a() * t, a() * t, 2 + a() * 26, 1 + a() * 2); }
    if (bande) { g.fillStyle = bande; g.fillRect(0, t * 0.4, t, t * 0.13); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, t * 0.39, t, 3); g.fillRect(0, t * 0.53, t, 3); }
    g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 3; for (const y of [0.12, 0.72, 0.9]) { g.beginPath(); g.moveTo(0, t * y); g.lineTo(t, t * y); g.stroke(); } for (const x of [0.2, 0.55, 0.86]) { g.beginPath(); g.moveTo(t * x, t * 0.72); g.lineTo(t * x, t * 0.9); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.75)'; for (let k = 0; k < 16; k++) { g.beginPath(); g.arc(t * (k + 0.5) / 16, t * 0.16, 3, 0, 7); g.fill(); }
    for (let k = 0; k < 150; k++) { const x = a() * t, y = a() * t, r = 2 + a() * a() * 16; g.fillStyle = a() < 0.7 ? ecail : 'rgba(96,44,20,.75)'; g.beginPath(); g.moveTo(x + r, y); for (let i = 1; i < 9; i++) { const w = i / 9 * 6.283, q = r * (0.4 + a() * 0.8); g.lineTo(x + Math.cos(w) * q * 1.6, y + Math.sin(w) * q); } g.fill(); }
    g.lineWidth = 1; for (let k = 0; k < 120; k++) { const x = a() * t, y = a() * t; g.strokeStyle = `rgba(200,200,195,${a() * 0.35})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (a() - 0.5) * 90, y + (a() - 0.5) * 36); g.stroke(); }
    for (let k = 0; k < 30; k++) { const x = a() * t, y = a() * t, r = 30 + a() * 90, d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, `rgba(12,9,6,${0.2 + a() * 0.35})`); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); }
  };
  const mat = (fond, ecail, bande, o = {}) => { const m = toile(1024, 1024, tole(fond, ecail, bande), [1, 1]); return new THREE.MeshStandardMaterial({ map: m, bumpMap: m, bumpScale: 1.2, roughness: 0.42, metalness: 0.62, side: THREE.DoubleSide, ...o }); };
  MA = {
    peinte: mat('#4d565a', 'rgba(168,172,172,.85)', '#a65a26'), nue: mat('#5d6265', 'rgba(150,154,156,.6)', null, { roughness: 0.34, metalness: 0.85 }), sombre: mat('#1f2325', 'rgba(110,114,116,.5)', null, { roughness: 0.5, metalness: 0.7 }),
    joint: new THREE.MeshStandardMaterial({ color: 0x0f1011, roughness: 0.75, metalness: 0.2 }), tissu: new THREE.MeshStandardMaterial({ color: 0x24251f, roughness: 0.95 }),
    manteau: toileUsee('#4a453a', 71), laine: toileUsee('#5c3a2a', 37),
    vert: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 2.6, 1.3) }), ambre: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.5) }), rouge: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 0.35, 0.2) }),
  };
  return MA;
}
// Moule d'un crâne : distance de la peau dans chaque direction, puis surfaces posées dessus.
// moule((azimut, v) => [hauteur en degrés, épaisseur], tours, étages) -> géométrie ; azimut 0 = devant.
const CENTRE = [0, 0.45, -1.05];
function creerMoule(peau) {
  const NA = 96, NH = 48, H0 = -45, grille = new Float32Array(NA * NH), rayon = new THREE.Raycaster(), o = new THREE.Vector3(...CENTRE), d = new THREE.Vector3();
  const dir = (az, h) => d.set(Math.sin(az) * Math.cos(h), Math.sin(h), Math.cos(az) * Math.cos(h));
  for (let i = 0; i < NA; i++) for (let j = 0; j < NH; j++) {
    rayon.set(o, dir(i / NA * Math.PI * 2, THREE.MathUtils.degToRad(H0 + j / (NH - 1) * (90 - H0))));
    grille[i * NH + j] = rayon.intersectObject(peau, false).at(-1)?.distance || 1.3;
  }
  // Lissé : un tissu ne suit pas les orbites ni les oreilles.
  for (let k = 0; k < 2; k++) { const g = grille.slice(); for (let i = 0; i < NA; i++) for (let j = 0; j < NH; j++) { let s = 0; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) s += g[((i + a + NA) % NA) * NH + Math.min(NH - 1, Math.max(0, j + b))]; grille[i * NH + j] = Math.max(s / 5, g[i * NH + j] - 0.02); } }
  const lire2 = (az, h) => { const x = ((az / (Math.PI * 2)) % 1 + 1) % 1 * NA, y = Math.min(NH - 1.001, Math.max(0, (h - H0) / (90 - H0) * (NH - 1))), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, G = (a, b) => grille[(a % NA) * NH + b]; return (G(i, j) * (1 - u) + G(i + 1, j) * u) * (1 - v) + (G(i, j + 1) * (1 - u) + G(i + 1, j + 1) * u) * v; };
  const point = (az, h, e) => dir(az, THREE.MathUtils.degToRad(h)).clone().multiplyScalar(lire2(az, h) + e).add(o);
  const moule = (f, tours, etages) => {
    const P = [], U = [], I = [];
    for (let i = 0; i <= tours; i++) for (let j = 0; j <= etages; j++) { const az = i / tours * Math.PI * 2, v = j / etages, [h, e] = f(az, v); P.push(...point(az, h, e).toArray()); U.push(i / tours, v); }
    for (let i = 0; i < tours; i++) for (let j = 0; j < etages; j++) { const a = i * (etages + 1) + j, b = a + etages + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  moule.point = point; return moule;
}
function armure(meta, tete, peau) {
  const P = PERSONNAGES[meta.nom] || {}, M = { ...matieres() }, g = new THREE.Group();
  const moule = P.bonnet || P.lunettes || P.bandeau ? creerMoule(peau) : null;
  const pose = (parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); m.scale.set(...s); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const tour = (pts, seg = 72, a = 0, l = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg, a, l);
  const boite = (l, h, p, b = 0.05) => { const s = new THREE.Shape(), x = l / 2 - b, y = h / 2 - b; s.moveTo(-x, -y - b); s.lineTo(x, -y - b); s.lineTo(x + b, -y); s.lineTo(x + b, y); s.lineTo(x, y + b); s.lineTo(-x, y + b); s.lineTo(-x - b, y); s.lineTo(-x - b, -y); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: p - 2 * b * 0.6, bevelEnabled: true, bevelSize: b * 0.5, bevelThickness: b * 0.6, bevelSegments: 2 }); e.translate(0, 0, -(p - 2 * b * 0.6) / 2); const u = e.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.3 + 0.5, u.getY(i) * 0.3 + 0.5); return e; };
  // Col : anneau de joint, puis la grande collerette ouverte devant.
  const cz = -0.75;
  if (P.teinte) { M.manteau = M.manteau.clone(); M.manteau.color.setHex(P.teinte); }
  if (P.tenue === 'toile') {
    // Manteau de survie : col relevé en deux épaisseurs, écharpe, sangles, épaules tombantes.
    pose(g, tour([[1.12, -2.9], [1.24, -2.35], [1.16, -2.0], [1.08, -2.05], [1.06, -2.5], [1.02, -2.9]]), M.laine, [0, 0, cz]); pose(g, tour([[1.2, -3.0], [1.42, -2.6], [1.3, -2.3], [1.16, -2.4]]), M.laine, [0.03, -0.05, cz + 0.05], [0.08, 0.4, 0.05]);
    pose(g, tour([[1.5, -3.1], [1.78, -2.4], [1.92, -1.7], [1.86, -1.62], [1.74, -1.68], [1.62, -2.3], [1.4, -3.0]], 72, 0.75, Math.PI * 2 - 1.5), M.manteau, [0, 0, cz], [-0.06, 0, 0]);
    pose(g, tour([[0.3, -6.2], [2.9, -6], [3.2, -4.8], [3.0, -3.8], [2.4, -3.25], [1.6, -2.85], [1.3, -2.8]]), M.manteau, [0, 0, cz], [0, 0, 0], [1.18, 1, 0.78]);
    for (const s of [-1, 1]) { pose(g, boite(0.42, 3.4, 0.12, 0.04), M.joint, [s * 1.35, -4.2, cz + 1.95], [-0.32, 0, s * 0.12]); pose(g, boite(0.5, 0.36, 0.16, 0.04), M.nue, [s * 1.4, -3.75, cz + 1.95], [-0.42, 0, s * 0.12]); }
    pose(g, boite(0.12, 2.6, 0.08, 0.02), M.nue, [0, -4.3, cz + 2.28], [-0.2, 0, 0]);
  } else {
  pose(g, tour([[1.15, -2.7], [1.2, -2.25], [1.1, -1.95], [1.02, -1.9], [1.0, -2.3], [1.05, -2.7]]), M.tissu, [0, 0, cz]);
  for (let k = 0; k < 3; k++) pose(g, new THREE.TorusGeometry(1.24 + k * 0.05, 0.06, 10, 60), M.joint, [0, -2.2 - k * 0.14, cz], [Math.PI / 2, 0, 0]);
  const ouvre = 0.62, col = [[1.42, -2.95], [1.62, -2.5], [1.74, -1.75], [1.72, -1.52], [1.62, -1.47], [1.52, -1.55], [1.48, -1.9], [1.4, -2.5], [1.32, -2.9]];
  pose(g, tour(col, 72, ouvre, Math.PI * 2 - ouvre * 2), M.peinte, [0, 0, cz]);
  pose(g, tour([[1.5, -3.0], [1.85, -2.72], [1.9, -2.4], [1.78, -2.3], [1.6, -2.34], [1.5, -2.6]]), M.nue, [0, 0, cz]);
  for (const s of [-1, 1]) {
    pose(g, boite(0.3, 1.3, 0.46), M.sombre, [s * Math.sin(ouvre) * 1.6, -2.18, cz + Math.cos(ouvre) * 1.6], [0.1, s * ouvre, 0]);
    pose(g, boite(0.09, 0.34, 0.06, 0.02), s > 0 ? M.vert : M.ambre, [s * Math.sin(ouvre) * 1.76, -2.0, cz + Math.cos(ouvre) * 1.83], [0.1, s * ouvre, 0]);
    // Épaulières : trois tôles qui se chevauchent, boudin de bord, vérin.
    const e = new THREE.Group(); e.position.set(s * 2.75, -3.1, cz - 0.05); e.rotation.set(0.05, 0, -s * 0.28); g.add(e);
    [[1.62, 0], [1.44, 0.2], [1.24, 0.4]].forEach(([r, d], i) => { const o = pose(e, new THREE.SphereGeometry(r, 48, 24, 0, Math.PI * 2, 0, 1.28), [M.sombre, M.nue, M.peinte][i], [-s * 0.08 * i, d, 0], [0, s * 0.4, 0], [1, 0.82, 1.06]); o.material = [M.sombre, M.nue, M.peinte][i]; pose(e, new THREE.TorusGeometry(r * Math.sin(1.28), 0.055, 10, 60), M.nue, [-s * 0.08 * i, d + r * 0.82 * Math.cos(1.28), 0], [Math.PI / 2, 0, 0], [1, 1.06, 1]); });
    for (let k = 0; k < 5; k++) { const w = 0.35 + k * 0.42; pose(e, new THREE.CylinderGeometry(0.07, 0.08, 0.08, 6), M.nue, [Math.sin(w * s + 0.3) * 1.15, 0.92, Math.cos(w) * 1.05], [0.8, 0, 0]); }
    pose(e, boite(0.3, 0.2, 0.3), M.sombre, [-s * 0.5, 1.02, 1.02], [-0.7, 0, 0]); pose(e, new THREE.CylinderGeometry(0.075, 0.075, 0.06, 20), M.rouge, [-s * 0.5, 1.13, 1.12], [0.85, 0, 0]);
    // Tuyaux du col vers la poitrine.
    for (let k = 0; k < 2; k++) { const c = new THREE.CatmullRomCurve3([[1.55 - k * 0.18, -2.62, 0.72], [1.5 - k * 0.2, -2.9, 1.25 + k * 0.1], [1.15 - k * 0.2, -3.6, 1.45 + k * 0.1], [0.95 - k * 0.2, -4.6, 1.4]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z + cz + 0.55))); pose(g, new THREE.TubeGeometry(c, 40, 0.1, 12), k ? M.joint : M.nue); for (let q = 0; q < 9; q++) { const p = c.getPoint(0.05 + q * 0.07), t = c.getTangent(0.05 + q * 0.07), m = pose(g, new THREE.TorusGeometry(0.105, 0.022, 8, 20), M.joint, p.toArray()); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t); } }
  }
  // Plastron.
  pose(g, tour([[0.4, -5.4], [2.1, -5.2], [2.35, -4.2], [2.1, -3.3], [1.5, -2.85], [1.2, -2.8]]), M.peinte, [0, 0, cz], [0, 0, 0], [1, 1, 0.86]);
  pose(g, boite(1.15, 0.8, 0.35), M.sombre, [0, -3.42, cz + 1.78], [-0.42, 0, 0]);
  pose(g, boite(0.8, 0.36, 0.08), M.nue, [0, -3.34, cz + 1.99], [-0.42, 0, 0]);
  for (let k = 0; k < 4; k++) pose(g, boite(0.11, 0.11, 0.05, 0.02), [M.vert, M.vert, M.ambre, M.rouge][k], [-0.27 + k * 0.18, -3.32, cz + 2.05], [-0.42, 0, 0]);
  }
  // Accessoires des récupérateurs, moulés sur le crâne : bonnet, lunettes de soudeur, bandeau sur un œil.
  if (P.bonnet) {
    const laine = toileUsee('#8a8a8a', 53); laine.color.setHex(P.bonnet).multiplyScalar(1.5); laine.map.repeat.set(9, 3);
    const bas = (az) => -4 + 17 * Math.cos(az), cote = (az) => 0.014 * Math.cos(az * 62);
    pose(tete, moule((az, v) => [bas(az) + (90 - bas(az)) * v, 0.07 + 0.2 * v * v + cote(az) * (1 - v)], 480, 40), laine);
    // Revers roulé.
    pose(tete, moule((az, v) => [bas(az) - 2 + 17 * v, 0.03 + 0.15 * Math.sqrt(Math.sin(Math.PI * Math.min(1, 0.02 + v * 0.98))) + cote(az)], 480, 16), laine);
  }
  if (P.lunettes) {
    const haut = (az) => 13 + 7 * Math.cos(az), verre = new THREE.MeshStandardMaterial({ color: 0x24382a, roughness: 0.06, metalness: 0.6 });
    pose(tete, moule((az, v) => [haut(az) - 4 + 8 * v, 0.035 + 0.05 * Math.sqrt(Math.sin(Math.PI * v))], 160, 8), M.joint);
    for (const s of [-1, 1]) {
      const c = new THREE.Group(), p = moule.point(s * 0.33, haut(0.33) + 1, 0.06); c.position.copy(p); c.rotation.set(-0.3, s * 0.3, 0); tete.add(c);
      pose(c, new THREE.CylinderGeometry(0.31, 0.36, 0.3, 40), M.sombre, [0, 0, 0.05], [Math.PI / 2, 0, 0]); pose(c, new THREE.TorusGeometry(0.29, 0.045, 12, 40), M.nue, [0, 0, 0.2]);
      pose(c, new THREE.SphereGeometry(0.42, 32, 12, 0, Math.PI * 2, 0, 0.72), verre, [0, 0, -0.13], [Math.PI / 2, 0, 0]);
    }
    const m = moule.point(0, haut(0) + 1, 0.12); pose(tete, boite(0.2, 0.1, 0.1, 0.03), M.nue, m.toArray(), [-0.3, 0, 0]);
  }
  if (P.bandeau) {
    const s = P.bandeau, x = Math.abs(meta.yeux.G[0]) / meta.unite, cuir = new THREE.MeshStandardMaterial({ color: 0x1c1613, roughness: 0.6 });
    pose(tete, new THREE.SphereGeometry(1, 40, 24), cuir, [s * x, 0.0, 0.06], [-0.05, s * 0.32, 0], [0.4, 0.35, 0.3]);
    pose(tete, moule((az, v) => [8 - 34 * Math.cos(az - s * 1.05) - 1.6 + 3.2 * v, 0.02 + 0.025 * Math.sqrt(Math.sin(Math.PI * v))], 160, 6), cuir);
  }
  // Casque radio : serre-tête, écouteurs, micro devant la bouche.
  const oreille = P.casque !== false;
  if (oreille) {
    const c = new THREE.Group(); tete.add(c); const X = 1.3, y = -0.2, z = -1.18;
    pose(c, new THREE.TorusGeometry(1.36, 0.06, 10, 60, Math.PI), M.sombre, [0, y + 0.18, z], [-0.12, 0, 0], [1, 1.12, 2.4]);
    for (const s of [-1, 1]) {
      pose(c, new THREE.CylinderGeometry(0.42, 0.46, 0.16, 36), M.joint, [s * (X - 0.02), y, z], [0, 0, Math.PI / 2]);
      pose(c, new THREE.CylinderGeometry(0.34, 0.42, 0.17, 36), M.peinte, [s * (X + 0.14), y, z], [0, 0, -s * Math.PI / 2]); pose(c, new THREE.CylinderGeometry(0.19, 0.22, 0.07, 24), M.nue, [s * (X + 0.25), y, z], [0, 0, -s * Math.PI / 2]);
      pose(c, boite(0.12, 0.4, 0.26, 0.03), M.nue, [s * (X + 0.08), y + 0.5, z]);
    }
    pose(c, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), M.vert, [X + 0.29, y + 0.1, z + 0.1], [0, 0, Math.PI / 2]);
    const bras = new THREE.CatmullRomCurve3([[X + 0.18, y - 0.2, z + 0.2], [X + 0.12, y - 0.62, z + 0.75], [1.0, -1.05, 0.05], [0.6, -1.22, 0.42]].map((p) => new THREE.Vector3(...p))); pose(c, new THREE.TubeGeometry(bras, 30, 0.032, 8), M.nue); pose(c, new THREE.CapsuleGeometry(0.08, 0.14, 6, 14), M.joint, [0.54, -1.23, 0.45], [0, 0.6, 1.4]);
  }
  return g;
}

export const CAMERA = { position: [1.35, -0.12, 9.2], cible: [0.02, -0.62, -0.5], fov: 27 };

// La passerelle, floue, derrière le capitaine : poutres, voyants, hublot.
export function fondPasserelle(x, l, h, alerte = 0) {
  const f = document.createElement('canvas'); f.width = 160; f.height = Math.max(40, Math.round(160 * h / l)); const g = f.getContext('2d'), H = f.height, a = hasard(515);
  const d = g.createLinearGradient(0, 0, 0, H); d.addColorStop(0, '#0d1413'); d.addColorStop(0.6, '#0a0f10'); d.addColorStop(1, '#040505'); g.fillStyle = d; g.fillRect(0, 0, 160, H);
  g.fillStyle = '#172120'; for (const X of [6, 48, 104, 146]) g.fillRect(X, 0, 9, H); g.fillStyle = '#1d2826'; g.fillRect(0, H * 0.16, 160, 7); g.fillRect(0, H * 0.62, 160, 9);
  for (let k = 0; k < 46; k++) { const r = a(); g.fillStyle = r < 0.5 ? 'rgba(80,210,150,.75)' : r < 0.85 ? 'rgba(255,170,70,.8)' : 'rgba(255,70,50,.8)'; g.fillRect(a() * 160, H * (0.28 + a() * 0.32), 2 + a() * 4, 1.5); }
  g.fillStyle = 'rgba(120,235,190,.28)'; g.fillRect(110, H * 0.26, 30, H * 0.2); g.fillStyle = 'rgba(255,180,90,.2)'; g.fillRect(16, H * 0.3, 26, H * 0.14);
  x.save(); x.imageSmoothingQuality = 'high'; x.filter = `blur(${Math.max(2, l / 60)}px)`; x.drawImage(f, -l * 0.05, -h * 0.05, l * 1.1, h * 1.1); x.restore();
  if (alerte) { x.fillStyle = `rgba(150,20,10,${0.35 * alerte})`; x.fillRect(0, 0, l, h); }
}

export async function chargerVisage(nom = 'kael') {
  const [tete, perso, peau, relief] = await Promise.all([lire('tete'), lire(nom), image(`${nom}-peau.jpg`, true), image(`${nom}-relief.jpg`)]);
  perso.meta.nom = nom;
  return construire(tete, perso, peau, relief);
}

// Photo d'un visage posé dans un cadre l x h : rendue plus grande puis réduite, fond et vignette compris.
export function tirerVisage(photographier, visage, l, h, pose, zoom = 1) {
  const c = document.createElement('canvas'); c.width = l; c.height = h; const q = c.getContext('2d'), camera = { ...CAMERA }, aspect = l / h;
  // On garde la largeur du visage quand le cadre est étroit.
  const demi = Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2)) / zoom * Math.max(1, 0.72 / aspect); camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(demi));
  const e = h < 700 ? 2 : 1.5;
  visage.poser(pose); visage.relief(h * e / (2 * Math.hypot(...camera.position) * demi));
  fondPasserelle(q, l, h, pose.alerte || 0);
  q.imageSmoothingQuality = 'high';
  q.drawImage(photographier(THREE, visage.groupe, { largeur: Math.round(l * e), hauteur: Math.round(h * e), lumieres: 'passerelle', exposition: 1.15, camera }), 0, 0, l, h);
  const v = q.createRadialGradient(l / 2, h * 0.45, Math.min(l, h) * 0.45, l / 2, h / 2, Math.max(l, h) * 0.78); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); q.fillStyle = v; q.fillRect(0, 0, l, h);
  if (pose.alerte) { q.fillStyle = `rgba(190,30,15,${0.16 * pose.alerte})`; q.fillRect(0, 0, l, h); }
  return c;
}

// Les poses de Kael, rejouées par src/heros3d.js (PLANCHE) dans cet ordre : calme, parle, douleur.
const pause = (t, a, b) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
export const POSES = {
  // Une boucle de 4,5 s : regard vers la carte, retour, clin d'œil, coup d'œil aux écrans du bas.
  calme: Array.from({ length: 48 }, (_, i) => {
    const t = i / 48, g = pause(t, 0.12, 0.17) - pause(t, 0.36, 0.41), bas = pause(t, 0.62, 0.66) - pause(t, 0.82, 0.86), s = Math.sin(t * Math.PI * 4);
    const cil = [4, 20, 21, 34].includes(i) ? 0.95 : [5, 22, 33, 35].includes(i) ? 0.4 : 0;
    return { regardX: -0.36 * g + 0.2 * bas, regardY: 0.26 * bas, teteY: -0.2 * g + 0.08 * bas, teteX: 0.05 * bas + s * 0.008, teteZ: 0.03 * g, souffle: s, paupieres: cil, sourcilsBas: 0.45 + 0.25 * bas, serre: 0.25 * g, plisse: 0.15 * bas };
  }),
  parle: [[0.1, 0, 0.3], [0.42, 0.1, 0.4], [0.2, 0.7, 0], [0.5, 0, 0.2], [0.08, 0.2, 0.1], [0.3, 0.55, 0], [0.36, 0, 0.7], [0.14, 0, 0]].map(([bouche, levres, large], i) => ({ bouche, levres, large, sourcilsBas: 0.7 - (i % 3) * 0.25, teteX: 0.02 + (i % 2) * 0.02, teteY: 0.05 - (i % 4) * 0.02, regardX: 0.06, paupieres: i === 4 ? 0.9 : 0 })),
  douleur: [[1, -0.3, 0.12], [0.8, -0.2, 0.09], [0.45, -0.1, 0.05], [0.2, -0.04, 0.02]].map(([f, y, z]) => ({ grimace: f, plisse: f, sourcilsBas: 0.5 + 0.5 * f, large: 0.75 * f, bouche: 0.26 * f, teteY: y, teteZ: z, teteX: 0.06 * f, alerte: f })),
};
export const NOMS = Object.keys(PERSONNAGES);
export const POSE_FIXE = { sourcilsBas: 0.5, teteY: 0.08, regardX: 0.05 };
