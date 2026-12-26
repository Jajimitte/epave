// La base en 3D, vivante : le plateau, le phare et son faisceau, les bâtiments debout, la caméra.
//
// creerBase3d(conteneur, { surCadre }) -> {
//   canvas, montrer(liste, { lentille, modele, anime }) : liste = [{ id, n, terrain }] ; un bâtiment
//     nouveau ou plus haut sort du sol (anime) ; les autres ne sont pas refaits.
//   viser({ x, z, h, cote } | null) : la caméra approche (cote : place du panneau, en pixels) ou
//     revient à la vue d'ensemble ; apercu(id, n, terrain) / apercu(null) : hologramme ;
//   survoler(terrain | -1) ; projeter(x, y, z) -> { x, y, k } (k : pixels par mètre) ;
//   lancer(), arreter() }.
// surCadre() est appelé après chaque image où la vue a bougé (les boutons suivent les bâtiments).
// Les ombres ne sont recalculées que si un bâtiment change. Rien n'est créé à chaque image.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { creerBatiments } from './baseBatiments3d.js';
import { creerFluidite } from './fluidite.js';
import { creerAlea } from './alea.js';
import { horloge } from './horloge.js';
import { TERRAINS, PHARE_POSITION as PH } from '../data/base.js';

const VUE = { x: 0, y: 7.5, z: -5, d: 130, el: 0.6 };
const CRANS = [{ dens: 2, ombres: true }, { dens: 1.25, ombres: true }, { dens: 1, ombres: true }, { dens: 0.75, ombres: false }, { dens: 0.5, ombres: false }];
const FUMEE = 48, DUREE = 2.4;
const moinsAnim = matchMedia('(prefers-reduced-motion: reduce)');

function bruitDe(graine) {
  const al = creerAlea(graine), N = 64, t = Float32Array.from({ length: N * N }, () => al()), v = (i, j) => t[(j & 63) * N + (i & 63)];
  const b = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, w = y - j; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const p = v(i, j) + (v(i + 1, j) - v(i, j)) * u, q = v(i, j + 1) + (v(i + 1, j + 1) - v(i, j + 1)) * u; return p + (q - p) * w; };
  return (x, y, o = 4) => { let s = 0, a = 0.5, f = 1; for (let k = 0; k < o; k++) { s += a * b(x * f + k * 17, y * f + k * 31); a *= 0.5; f *= 2; } return s; };
}

let courante = null;
export const vueCourante = () => courante; // pour les essais
export function creerBase3d(conteneur, { surCadre = () => {} } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'base-vue'; canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 5, 600);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture; pm.dispose();
  scene.add(new THREE.HemisphereLight(0x93a3b4, 0x5a2f18, 0.42));
  const cle = new THREE.DirectionalLight(0xffc48c, 3.3); cle.position.set(70, 50, 30); cle.castShadow = true; cle.shadow.mapSize.set(2048, 2048); cle.shadow.bias = -0.0006; cle.shadow.normalBias = 0.08;
  Object.assign(cle.shadow.camera, { left: -62, right: 62, top: 52, bottom: -52, near: 10, far: 190 }); scene.add(cle);
  const contre = new THREE.DirectionalLight(0x7fb0bc, 1.7); contre.position.set(-50, 26, -46); scene.add(contre);
  const lampe = new THREE.PointLight(0xffb45c, 700, 80, 1.6); lampe.position.set(PH[0], 30, PH[1]); scene.add(lampe);

  // Le ciel : la nébuleuse du titre, qui couvre l'écran quelle que soit sa forme.
  const ciel = new THREE.TextureLoader().load(new URL('../assets/phare/nebuleuse.webp', import.meta.url).href, () => { cadrerCiel(); });
  ciel.colorSpace = THREE.SRGBColorSpace; scene.background = ciel; scene.backgroundIntensity = 0.85;
  function cadrerCiel() { const i = ciel.image; if (!i || !L) return; const k = (L / H) / (i.width / i.height); ciel.repeat.set(Math.min(1, k), Math.min(1, 1 / k)); ciel.offset.set((1 - ciel.repeat.x) / 2, (1 - ciel.repeat.y) / 2); ciel.updateMatrix(); }

  // --- Le plateau : un astéroïde au sommet aplani ------------------------------------------------
  const B1 = bruitDe(12), alea = creerAlea(404);
  const texRoche = (() => {
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = (i / N) * 256, w = (j / N) * 256, g = 0.62 * B1(u / 4, w / 4, 4) + 0.5 * B1(u, w, 2), q = Math.min(255, 40 + g * 230), o = (j * N + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = q; im.data[o + 3] = 255; }
    x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  })();
  const roche = new THREE.MeshStandardMaterial({ map: texRoche, bumpMap: texRoche, bumpScale: 9, vertexColors: true, roughness: 0.95, metalness: 0.02, envMapIntensity: 0.18 });
  const plat = (x, z) => { let k = 1; for (const [a, b] of TERRAINS) k = Math.min(k, Math.max(0, (Math.hypot(x - a, z - b) - 8) / 6)); return Math.min(k, Math.max(0, (Math.hypot(x - PH[0], z - PH[1]) - 10) / 5)); };
  const sol = (x, z) => { const r = Math.hypot(x / 55, (z + 6) / 40); return -0.7 + plat(x, z) * (B1(x * 0.09 + 40, z * 0.09 + 40, 4) - 0.42) * 5.5 + Math.max(0, r - 0.86) * 9 * B1(x * 0.2 + 9, z * 0.2 + 3, 2) * plat(x, z); };
  {
    const geo = new THREE.SphereGeometry(1, 220, 130), p = geo.attributes.position, uv = geo.attributes.uv, col = new Float32Array(p.count * 3), v = new THREE.Vector3(), c0 = new THREE.Color(0x8d5e42), c1 = new THREE.Color(0x46342c), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), h = Math.hypot(v.x, v.z), bord = 1 + (B1(Math.cos(a) * 3 + 8, Math.sin(a) * 3 + 8, 4) - 0.46) * 0.34;
      let x, y, z;
      if (v.y > 0) { const t = Math.min(1, Math.acos(Math.min(1, v.y)) / (Math.PI / 2)); x = Math.cos(a) * t * 56 * bord; z = Math.sin(a) * t * 41 * bord - 6; y = sol(x, z) - Math.max(0, t - 0.9) ** 1.5 * 60; } else { const w = 1 + (B1(v.x * 5 + v.y * 4 + 20, v.z * 5 + v.y * 3 + 20, 3) - 0.46) * 0.8, k = Math.max(0.02, h) * bord * w; x = Math.cos(a) * k * 57; z = Math.sin(a) * k * 42 - 6; y = -2.6 + v.y * 34 * (0.72 + w * 0.3); }
      p.setXYZ(i, x, y, z); if (v.y > -0.02) uv.setXY(i, x / 90, z / 90); else uv.setXY(i, (a * 45) / 90, y / 90);
      c.copy(c1).lerp(c0, Math.min(1, Math.max(0, B1(x * 0.06 + 3, z * 0.06 + y * 0.05 + 9, 3) * 1.8 - 0.35))); if (v.y < 0) c.multiplyScalar(0.75); col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, roche); m.receiveShadow = true; m.castShadow = true; scene.add(m);
  }
  // Rochers au bord et petits blocs semés entre les dalles ; d'autres flottent au loin.
  const caillou = new THREE.IcosahedronGeometry(1, 5); { const p = caillou.attributes.position, v = new THREE.Vector3(), c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(0.72 + B1(v.x * 2 + 5 + v.y, v.z * 2 + 5 - v.y, 4) * 0.7); p.setXYZ(i, v.x, v.y, v.z); } for (let i = 0; i < c.length; i += 3) c.set([0.19, 0.125, 0.09], i); caillou.setAttribute('color', new THREE.BufferAttribute(c, 3)); caillou.computeVertexNormals(); }
  const semis = (n, place) => { const m = new THREE.InstancedMesh(caillou, roche, n), q = new THREE.Object3D(); for (let i = 0; i < n; i++) { place(q, i); q.rotation.set(alea() * 6, alea() * 6, alea() * 6); q.updateMatrix(); m.setMatrixAt(i, q.matrix); } scene.add(m); return m; };
  const blocs = semis(90, (q, i) => { let x, z, t = 0; do { const a = alea() * 6.283, r = i < 55 ? 0.84 + alea() * 0.16 : alea() * 0.9; x = Math.cos(a) * r * 53; z = Math.sin(a) * r * 38 - 6; } while (plat(x, z) < 0.35 && ++t < 40); const s = plat(x, z) < 0.35 ? 0.01 : i < 55 ? 0.5 + alea() ** 2 * 2.6 : 0.2 + alea() * 0.6; q.position.set(x, sol(x, z) + s * 0.1, z); q.scale.set(s, s * (0.6 + alea() * 0.5), s); });
  blocs.castShadow = blocs.receiveShadow = true;
  const loin = new THREE.Group(); scene.add(loin); { const m = semis(34, (q) => { const a = alea() * 6.283, r = 84 + alea() * 80; const s = 0.8 + alea() ** 3 * 6; q.position.set(Math.cos(a) * r, -34 + alea() * 46, Math.sin(a) * r * 0.8 - 20); q.scale.setScalar(s); }); loin.add(m); }

  const bat = creerBatiments('canonniere'), M = bat.M;
  // Allées d'acier : du phare à chaque dalle, leurs veilleuses.
  const veille = []; {
    const geoV = new THREE.SphereGeometry(0.2, 8, 6), pts = [];
    for (const [k, [x, z]] of TERRAINS.entries()) {
      const de = k === 0 ? TERRAINS[5] : k === 3 ? TERRAINS[6] : k === 4 ? TERRAINS[5] : k === 7 ? TERRAINS[6] : k === 8 ? TERRAINS[5] : k === 11 ? TERRAINS[6] : PH, dx = x - de[0], dz = z - de[1], L = Math.hypot(dx, dz), a = de === PH ? 8.6 : 8, l = L - a - 7.6, mx = de[0] + (dx / L) * (a + l / 2), mz = de[1] + (dz / L) * (a + l / 2);
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, l), M.acier); m.position.set(mx, -0.28, mz); m.rotation.y = Math.atan2(dx, dz); m.receiveShadow = m.castShadow = true; scene.add(m);
      const n = Math.max(2, Math.round(l / 2.4)); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) pts.push([mx + (dx / L) * (i / n - 0.5) * l + (dz / L) * 1.25 * s, 0.12, mz + (dz / L) * (i / n - 0.5) * l - (dx / L) * 1.25 * s]);
      veille.push({ de, x, z, L, a, l, dx: dx / L, dz: dz / L });
    }
    const im = new THREE.InstancedMesh(geoV, M.fenetre, pts.length), q = new THREE.Object3D(); pts.forEach((p, i) => { q.position.set(...p); q.updateMatrix(); im.setMatrixAt(i, q.matrix); }); scene.add(im);
  }
  const dalles = TERRAINS.map(([x, z]) => { const d = bat.dalle(); d.position.set(x, 0, z); scene.add(d); return d; });

  // Navettes de service : elles vont et viennent sur les allées des bâtiments debout.
  const robots = Array.from({ length: 7 }, (_, i) => { const g = new THREE.Group(), c = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 1.4), i % 2 ? M.orange : M.blanc), f = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.1), M.feu); c.position.y = 0.45; f.position.set(0, 0.5, 0.74); g.add(c, f); scene.add(g); return { g, route: veille[i], t: i * 0.37, v: 0.1 + (i % 3) * 0.025, s: 1 }; });

  // --- Phare et faisceau ---------------------------------------------------------------------------
  let phare = null, nPhare = 0;
  const faisceau = new THREE.Group(); {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vL;varying vec3 vN,vV;void main(){vL=-position.x/150.;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float vL;varying vec3 vN,vV;void main(){float f=pow(abs(dot(vN,vV)),1.6);float l=pow(max(0.,1.-vL),2.2);gl_FragColor=vec4(vec3(1.,.72,.38)*f*l*.3,1.);}' });
    for (const s of [0, Math.PI]) { const c = new THREE.ConeGeometry(11, 150, 40, 1, true); c.rotateZ(-Math.PI / 2); c.translate(-75, 0, 0); const m = new THREE.Mesh(c, mat); m.rotation.y = s; m.rotation.z = s ? -0.03 : 0.03; faisceau.add(m); } scene.add(faisceau);
  }

  // Les faisceaux rallumés, un par gardien abattu : fixes, à la couleur du secteur, ils respirent.
  const rayons = new Map(); let vuRayons = false;
  function rallumer(l) {
    for (const { sid, couleur, angle } of l) {
      if (rayons.has(sid)) continue;
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(couleur) }, uK: { value: vuRayons ? 0 : 1 } }, vertexShader: 'varying float vL;varying vec3 vN,vV;void main(){vL=position.x/130.;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 uC;uniform float uK;varying float vL;varying vec3 vN,vV;void main(){float f=pow(abs(dot(vN,vV)),1.4);float l=pow(max(0.,1.-vL),1.5);gl_FragColor=vec4(uC*f*l*uK*.62,1.);}' });
      const c = new THREE.ConeGeometry(5, 130, 28, 1, true); c.rotateZ(Math.PI / 2); c.translate(65, 0, 0);
      const m = new THREE.Mesh(c, mat); m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(Math.cos(angle), -Math.sin(angle) + 0.12, -0.3).normalize());
      scene.add(m); rayons.set(sid, { m, mat, k: vuRayons ? 0 : 1 });
    }
    for (const [sid, r] of rayons) if (!l.some((x) => x.sid === sid)) { scene.remove(r.m); r.m.geometry.dispose(); r.mat.dispose(); rayons.delete(sid); }
    vuRayons = true; for (const r of rayons.values()) r.m.position.copy(faisceau.position);
  }
  // Les épaves légendaires remorquées flottent à quai, au bord du plateau.
  const aQuai = new Map();
  function amarrer(l) {
    for (const { id, couleur, place } of l) if (!aQuai.has(id)) { const g = bat.epave(id, couleur); g.position.set(...place); g.rotation.y = place[0] < 0 ? 0.35 : Math.PI - 0.35; scene.add(g); aQuai.set(id, { g, y: place[1] }); ombre = true; }
    for (const [id, e] of aQuai) if (!l.some((x) => x.id === id)) { jeter(e.g); aQuai.delete(id); }
  }

  // --- Fumées et poussière : un même lot de sprites, jamais recréé -----------------------------------
  const texF = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(0.5, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const bouffees = Array.from({ length: FUMEE }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texF, color: 0x8d8076, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); return { s, vie: 0, duree: 1, vx: 0, vy: 0, vz: 0, t: 1, op: 0.3 }; });
  let iB = 0; const souffler = (x, y, z, vx, vy, vz, t, duree, op, coul) => { const b = bouffees[iB = (iB + 1) % FUMEE]; b.s.position.set(x, y, z); Object.assign(b, { vx, vy, vz, t, duree, vie: duree, op }); b.s.material.color.setHex(coul); b.s.visible = true; };

  // --- Bâtiments debout ------------------------------------------------------------------------------
  const debout = new Map(); // id -> { g, n, terrain, monte }
  let ombre = true, pilote = null, tFumee = 0;
  const jeter = (g) => { scene.remove(g); g.traverse((o) => { if (o.isMesh && !o.userData.partage) o.geometry.dispose(); }); };
  function montrer(liste, { lentille = false, modele = 'canonniere', anime = null, faisceaux = [], epaves = [] } = {}) {
    if (modele !== pilote) { pilote = modele; bat.piloter(modele); const c = debout.get('chantier'); if (c) c.n = 0; cacheFantome.clear(); }
    const np = lentille ? 2 : 1;
    if (np !== nPhare) { if (phare) jeter(phare); phare = bat.phare(np); phare.position.set(PH[0], 0, PH[1]); scene.add(phare); nPhare = np; faisceau.position.set(PH[0], phare.userData.feu, PH[1]); ombre = true; }
    rallumer(faisceaux); amarrer(epaves);
    const ids = new Set(liste.map((b) => b.id));
    for (const [id, e] of debout) if (!ids.has(id)) { jeter(e.g); debout.delete(id); ombre = true; }
    for (const { id, n, terrain } of liste) {
      let e = debout.get(id);
      if (!e || e.n !== n) { if (e) jeter(e.g); const g = bat.construire(id, n); scene.add(g); e = { g, n, terrain: -1, monte: anime === id && !moinsAnim.matches ? 0 : 1 }; debout.set(id, e); ombre = true; }
      if (e.terrain !== terrain) { if (anime === id && e.terrain >= 0 && !moinsAnim.matches) e.monte = 0; e.terrain = terrain; const [x, z] = TERRAINS[terrain]; e.g.position.set(x, e.monte < 1 ? -e.g.userData.h : 0.26, z); ombre = true; }
    }
  }

  // --- Hologramme du bâtiment qu'on s'apprête à poser --------------------------------------------------
  const holo = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec3 vN,vV;varying float vY;void main(){vY=position.y;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float uT;varying vec3 vN,vV;varying float vY;void main(){float f=pow(1.-abs(dot(vN,vV)),1.5);float l=.72+.28*sin(vY*9.-uT*5.);gl_FragColor=vec4(vec3(.34,.95,.42)*(f*.8+.1)*l,1.);}' });
  let fantome = null; const cacheFantome = new Map();
  function apercu(id, n = 1, terrain = 0) {
    if (fantome) { scene.remove(fantome); fantome = null; }
    if (!id) return;
    const c = `${id}|${n}`; if (!cacheFantome.has(c)) { const g = bat.construire(id, n); g.traverse((o) => { if (o.isMesh) { o.material = holo; o.castShadow = o.receiveShadow = false; } else if (o.isSprite) o.visible = false; }); cacheFantome.set(c, g); }
    fantome = cacheFantome.get(c); fantome.position.set(TERRAINS[terrain][0], 0.3, TERRAINS[terrain][1]); scene.add(fantome);
  }
  const marque = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.16, 6, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.85, 0.26), transparent: true, opacity: 0.95 })); marque.rotation.set(Math.PI / 2, 0, 0); marque.visible = false; scene.add(marque);

  // --- Caméra -------------------------------------------------------------------------------------------
  const cam = { x: VUE.x, y: VUE.y, z: VUE.z, d: VUE.d * 1.12, az: -0.12, el: VUE.el, cote: 0 }, voulu = { ...cam, d: VUE.d, az: 0 }; let zoom = 1, azLibre = 0, visee = null, bouge = true;
  function viser(v) { visee = v; bouge = true; if (!v) { Object.assign(voulu, { x: VUE.x, y: VUE.y, z: VUE.z, el: VUE.el, cote: 0 }); return; } Object.assign(voulu, { x: v.x, y: v.h * 0.42, z: v.z, d: Math.max(46, 34 + v.h * 1.7), el: 0.46, cote: v.cote || 0 }); }
  const tourner = (dx) => { azLibre = Math.min(1, Math.max(-1, azLibre - dx * 0.004)); };
  const approcher = (dy) => { zoom = Math.min(1.12, Math.max(0.5, zoom * Math.exp(dy * 0.0011))); };

  let L = 0, H = 0, cran = 0, stop = null, temps = 0, images = 0; const fluidite = creerFluidite();
  const dens = (c) => Math.min(window.devicePixelRatio || 1, CRANS[c].dens);
  function taille() { const l = conteneur.clientWidth, h = conteneur.clientHeight; if (!l || !h || (l === L && h === H)) return; L = l; H = h; renderer.setPixelRatio(dens(cran)); renderer.setSize(l, h, false); camera.aspect = l / h; bouge = true; cadrerCiel(); }
  function alleger(part) { let c = cran + 1; while (c < CRANS.length - 1 && (dens(c) / dens(cran)) ** 2 > part) c++; cran = Math.min(c, CRANS.length - 1); if (cran === CRANS.length - 1) fluidite.plancher(); cle.castShadow = CRANS[cran].ombres; ombre = true; L = 0; }
  const P = new THREE.Vector3();
  function projeter(x, y, z) { P.set(x, y, z).project(camera); const X = (P.x * 0.5 + 0.5) * L, Y = (0.5 - P.y * 0.5) * H; P.set(x, y, z); return { x: X, y: Y, k: H / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(P)) }; }

  function image(dt) {
    if (document.hidden) return;
    taille(); if (!L) return;
    const part = fluidite.image(dt, !document.querySelector('dialog[open]')); if (part) alleger(part);
    temps += dt; const fixe = moinsAnim.matches;
    // Vue d'ensemble : la distance suit la forme de l'écran, tout le plateau tient.
    if (!visee) voulu.d = VUE.d * zoom * Math.max(1, 1.72 / camera.aspect);
    voulu.az = azLibre + (visee || fixe ? 0 : Math.sin(temps * 0.07) * 0.035);
    const k = fixe ? 1 : 1 - Math.exp(-dt * 3.4); let ecart = 0;
    for (const c in cam) { const q = voulu[c] - cam[c]; ecart += Math.abs(q) * (c === 'az' || c === 'el' ? 40 : c === 'cote' ? 0.1 : 1); cam[c] += q * k; }
    if (ecart > 0.004 || bouge) {
      camera.position.set(cam.x + Math.sin(cam.az) * Math.cos(cam.el) * cam.d, cam.y + Math.sin(cam.el) * cam.d, cam.z + Math.cos(cam.az) * Math.cos(cam.el) * cam.d); camera.lookAt(cam.x, cam.y, cam.z);
      camera.setViewOffset(L, H, cam.cote / 2, 0, L, H); camera.updateMatrixWorld(); bouge = false; surCadre();
    }
    for (const e of debout.values()) {
      if (e.monte < 1) { // il sort du sol, dans la poussière
        e.monte = Math.min(1, e.monte + dt / DUREE); const q = 1 - (1 - e.monte) ** 3; e.g.position.y = 0.26 - (1 - q) * (e.g.userData.h + 1); ombre = true;
        if (Math.random() < dt * 40) { const a = Math.random() * 6.283, [x, z] = TERRAINS[e.terrain]; souffler(x + Math.cos(a) * 7, 0.6, z + Math.sin(a) * 7, Math.cos(a) * 2.4, 1 + Math.random(), Math.sin(a) * 2.4, 2.6, 1.6, 0.4, 0xb08a6a); }
      }
      if (!fixe) for (const t of e.g.userData.tourne) t.objet.rotation[t.axe] += t.v * dt;
    }
    if (!fixe) {
      tFumee += dt; if (tFumee > 0.42) { tFumee = 0; for (const e of debout.values()) if (e.monte >= 1) for (const [x, y, z] of e.g.userData.fumees) if (Math.random() < 0.6) souffler(e.g.position.x + x, y, e.g.position.z + z, 0.5 + Math.random() * 0.4, 1.5, -0.2, 1.3, 4.4, 0.24, 0x9a8c82); }
      for (const b of bouffees) if (b.vie > 0) { b.vie -= dt; if (b.vie <= 0) { b.s.visible = false; continue; } const a = 1 - b.vie / b.duree; b.s.position.x += b.vx * dt; b.s.position.y += b.vy * dt; b.s.position.z += b.vz * dt; b.s.scale.setScalar(b.t * (1 + a * 2.4)); b.s.material.opacity = b.op * Math.min(1, a * 6) * (1 - a); }
      let i = 0; for (const e of aQuai.values()) e.g.position.y = e.y + Math.sin(temps * 0.5 + i++ * 1.9) * 0.5;
      faisceau.rotation.y = temps * 0.32; loin.rotation.y = temps * 0.0035;
      for (const r of robots) { r.t += dt * r.v * r.s; if (r.t > 1) { r.t = 1; r.s = -1; } else if (r.t < 0) { r.t = 0; r.s = 1; r.route = veille[(veille.indexOf(r.route) + 5) % veille.length]; } const q = r.route, u = q.a + 0.6 + r.t * (q.l - 1.2); r.g.position.set(q.de[0] + q.dx * u + q.dz * 0.55 * r.s, -0.02, q.de[1] + q.dz * u - q.dx * 0.55 * r.s); r.g.rotation.y = Math.atan2(q.dx * r.s, q.dz * r.s); }
    }
    if (rayons.size) { const attend = document.querySelector('dialog[open]'); for (const [sid, r] of rayons) { if (r.k < 1 && !attend) r.k = Math.min(1, r.k + dt / 2.4); r.mat.uniforms.uK.value = r.k * r.k * (3 - 2 * r.k) * (fixe ? 1 : 0.82 + 0.18 * Math.sin(temps * 0.9 + sid * 1.7)); } }
    holo.uniforms.uT.value = temps;
    if (ombre) { renderer.shadowMap.needsUpdate = true; ombre = false; }
    renderer.render(scene, camera); images++;
  }
  conteneur.prepend(canvas);
  return courante = {
    canvas, montrer, viser, apercu, projeter, tourner, approcher,
    survoler(t) { marque.visible = t >= 0; if (t >= 0) marque.position.set(TERRAINS[t][0], 0.45, TERRAINS[t][1]); },
    hauteur: (id) => (id === 'phare' ? phare.userData.h : debout.get(id)?.g.userData.h || 1),
    lancer() { fluidite.repartir(); bouge = true; stop ??= horloge.chaqueImage(image); },
    arreter() { stop?.(); stop = null; },
    get etat() { return { images, cran, dessins: renderer.info.render.calls, triangles: renderer.info.render.triangles, faisceaux: [...rayons].filter(([, r]) => r.k > 0.5).map(([sid]) => sid), epaves: [...aQuai.keys()], enTravaux: [...debout].filter(([, e]) => e.monte < 1).map(([id]) => id), visee: Boolean(visee) }; },
  };
}
