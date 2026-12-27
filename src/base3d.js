// La base en 3D : un comptoir creusé dans un astéroïde, et ce qui bat au fond de la faille.
//
// Tout est peint sous Blender, lumière comprise (art/blender/base) : la roche est une image prise
// depuis CAMERA (data/base.js) et projetée sur son relief ; les bâtiments sont de vrais volumes.
// Ici on pose, on fait battre le coeur, passer les vaisseaux, et on suit la caméra.
//
// creerBase3d(conteneur, { surCadre }) -> Promise<{
//   canvas, montrer(liste, { modele, anime, faisceaux, epaves, vie, visiteurs }) : liste = [{ id, n,
//     terrain }] ; anime : le bâtiment qui sort du sol ; vie = { f (fréquentation), e (essaim),
//     porte, puissance, vide }, de 0 à 1 ; visiteurs = [{ id, place, vaisseau }] ;
//     renvoie une promesse : tout est à l'écran ;
//   viser({ x, z, h, y, cote, d } | null) : la caméra approche (cote : place du panneau, en pixels) ou
//     revient à la vue d'ensemble ; apercu(id, n, terrain) / apercu(null) : hologramme ;
//   naitre() : l'envol de la reine, promesse tenue quand elle a disparu ;
//   survoler(terrain | -1) ; projeter(x, y, z) -> { x, y, k } (k : pixels par mètre) ;
//   lancer(), arreter() }>.
// surCadre() est appelé après chaque image où la vue a bougé (les boutons suivent les bâtiments).
// Rien n'est créé à chaque image.

import * as THREE from 'three';
import { pret } from './coques3d.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { outils } from './forgeConsole.js';
import { charger, forme, image, matiere, matiereOmbre, reglerDouceur } from './baseFormes.js';
import { creerFluidite } from './fluidite.js';
import { creerAlea } from './alea.js';
import { horloge } from './horloge.js';
import { TERRAINS, CAMERA, COEUR_POSITION as CO, PLACES_VISITE, PLACES_SIGNAL } from '../data/base.js';

const DE = new THREE.Vector3(...CAMERA.de), VERS = new THREE.Vector3(...CAMERA.vers), FOV = 2 * Math.atan(Math.tan((CAMERA.angle * Math.PI) / 360) * 9 / 16) * 180 / Math.PI;
const orbite = (x, y, z) => { const dx = DE.x - x, dy = DE.y - y, dz = DE.z - z, d = Math.hypot(dx, dy, dz); return { x, y, z, d, el: Math.asin(dy / d), az: Math.atan2(dx, dz) }; };
const VUE = orbite(VERS.x, VERS.y, VERS.z);
const CRANS = [2, 1.25, 1, 0.75, 0.5]; // densité de pixels, du plus fin au plus léger
const BOUFFEES = 48, DUREE = 2.4, COTE_OMBRE = 24, ECART = 0.15;
// D'où sort la fumée (x, y, z), selon le bâtiment et son niveau.
const FUMEES = { atelier: [[-3.2, 11, -1.8, 1], [-0.4, 13, -2.4, 2], [2.6, 13.6, -2.6, 3]], generateur: [[-2.6, 10.8, -5, 3], [2.8, 10.8, -5, 3]] };
const GRUES = [[-26, 4, -5.5, 0.4], [26, 4, -5.5, 2.5]];
// Les routes des vaisseaux de passage : au loin, au-dessus du massif, ou vers les quais (de, vers, taille).
const ROUTES = [
  [[-190, 40, -150], [200, 62, -170], 1.5], [[210, 30, -120], [-200, 44, -140], 1.2], [[-150, 52, -60], [160, 40, -75], 0.9], [[170, 18, 10], [58, 9, 26], 0.8],
  [[-170, 26, 20], [-62, 10, 26], 0.8], [[120, 66, -90], [-160, 30, -40], 0.8], [[-60, -30, 60], [190, 34, -20], 0.6], [[200, 74, -200], [-220, 60, -190], 2.4],
];
const moinsAnim = matchMedia('(prefers-reduced-motion: reduce)');

let courante = null;
export const vueCourante = () => courante; // pour les essais
// Tout ce qu'il faut d'emblée se télécharge pendant l'écran titre.
export const precharger = () => Promise.all([forme('roche'), image('roche1'), image('roche2'), image('lueur1'), image('lueur2'), ...['navette', 'cargo', 'patrouille'].map((n) => charger(n)), charger('grue', { ombre: true })]);

export async function creerBase3d(conteneur, { surCadre = () => {} } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'base-vue'; canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.8; renderer.info.autoReset = true;
  reglerDouceur(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  await precharger();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 5, 900), alea = creerAlea(404);
  // Ces lampes n'éclairent que le vaisseau du joueur et les rochers du lointain.
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture; pm.dispose();
  const soleil = new THREE.DirectionalLight(0xffc48c, 3); soleil.position.set(-70, 48, 34); scene.add(soleil);
  const contre = new THREE.DirectionalLight(0x7fb0bc, 1.4); contre.position.set(50, 26, -46); scene.add(contre);

  // Le ciel : la nébuleuse du titre, qui couvre l'écran quelle que soit sa forme.
  const ciel = new THREE.TextureLoader().load(new URL('../assets/phare/nebuleuse.webp', import.meta.url).href, () => { cadrerCiel(); });
  ciel.colorSpace = THREE.SRGBColorSpace; scene.background = ciel; scene.backgroundIntensity = 0.8;
  function cadrerCiel() { const i = ciel.image; if (!i || !L) return; const k = (L / H) / (i.width / i.height); ciel.repeat.set(Math.min(1, k), Math.min(1, 1 / k)); ciel.offset.set((1 - ciel.repeat.x) / 2, (1 - ciel.repeat.y) / 2); ciel.updateMatrix(); }

  // --- La roche ------------------------------------------------------------------------------------
  const lum = { uPouls: { value: 0 }, uTeinte: { value: new THREE.Color(1, 0.55, 0.24) }, uCoeur: { value: new THREE.Vector3(CO[0], CO[2], CO[1] + 12) } };
  const peintre = new THREE.PerspectiveCamera(FOV, 16 / 9, 5, 900); peintre.position.copy(DE); peintre.lookAt(VERS); peintre.updateMatrixWorld();
  const noir = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); noir.needsUpdate = true;
  const matRoche = new THREE.ShaderMaterial({
    uniforms: { uR1: { value: await image('roche1') }, uR2: { value: await image('roche2') }, uR3: { value: noir }, uL1: { value: await image('lueur1') }, uL2: { value: await image('lueur2') }, uL3: { value: noir },
      uPeintre: { value: new THREE.Matrix4().multiplyMatrices(peintre.projectionMatrix, peintre.matrixWorldInverse) }, uF: { value: 0 }, uE: { value: 0 }, uPorte: { value: 0 }, uPouls: lum.uPouls, uCoeur: lum.uCoeur },
    vertexShader: 'uniform mat4 uPeintre;varying vec4 vQ;varying vec3 vP;void main(){vP=position;vQ=uPeintre*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D uR1,uR2,uR3,uL1,uL2,uL3;uniform float uF,uE,uPorte,uPouls;varying vec4 vQ;varying vec3 vP;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float b(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 u=vQ.xy/vQ.w*.5+.5;float g=b(vP.xz*.9+vP.y*.7)*.6+b(vP.xz*3.1-vP.y*2.3)*.4;
// la ville gagne quartier par quartier : du plus près de l'allée au plus loin
float d=length(vec2((vP.x-1.5)/1.35,vP.z+6.)),q=clamp(d/52.+(b(vP.xz*.11+7.)-.5)*.3,0.,1.),v=smoothstep(q-.05,q+.05,uF*1.15);
float porte=step(abs(vP.x-1.5),10.)*step(vP.z,-10.)*step(3.,vP.y);v=mix(v,uPorte,porte);
vec3 c=mix(texture2D(uR1,u).rgb,texture2D(uR2,u).rgb,v),l=mix(texture2D(uL1,u).rgb,texture2D(uL2,u).rgb,mix(uPorte,v,.0));
if(uE>0.){float r=length(vec2(vP.x-1.5,vP.z+22.))/88.+(g-.5)*.12,e=smoothstep(r-.06,r+.06,uE*1.2-.04);e=mix(e,smoothstep(.6,.75,uE),porte);
c=mix(c,texture2D(uR3,u).rgb,e);l=mix(l,texture2D(uL3,u).rgb,smoothstep(.0,.8,uE));}
c*=.9+.2*g;l*=uPouls;gl_FragColor=vec4(1.-(1.-c)*(1.-min(l,1.)),1.);}`,
  });
  const roche = new THREE.Mesh(await forme('roche'), matRoche); roche.matrixAutoUpdate = false; scene.add(roche);
  // Hauteur du sol, lue une fois dans le relief : pour ce qui roule dessus.
  const sol = (() => { const p = roche.geometry.attributes.position, N = 96, t = new Float32Array(N * N).fill(-99); for (let i = 0; i < p.count; i++) { const a = Math.round((p.getX(i) + 72) / 1.5), b = Math.round((p.getZ(i) + 60) / 1.5); if (a >= 0 && b >= 0 && a < N && b < N && p.getY(i) < 9) t[b * N + a] = Math.max(t[b * N + a], p.getY(i)); } return (x, z) => { const a = Math.round((x + 72) / 1.5), b = Math.round((z + 60) / 1.5); let m = -99; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) m = Math.max(m, t[(b + j) * N + a + i] ?? -99); return m < -50 ? 0 : m; }; })();
  // D'autres rochers dérivent au loin.
  const loin = new THREE.Group(); scene.add(loin); {
    const c = new THREE.IcosahedronGeometry(1, 3), p = c.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(0.8 + 0.35 * Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 4.3) + 0.2 * Math.sin(v.z * 7 + v.x * 5)); p.setXYZ(i, v.x, v.y, v.z); } c.computeVertexNormals();
    const m = new THREE.InstancedMesh(c, new THREE.MeshStandardMaterial({ color: 0x4a3226, roughness: 1, envMapIntensity: 0.15, flatShading: true }), 40), o = new THREE.Object3D();
    for (let i = 0; i < 40; i++) { const a = alea() * 6.283, r = 96 + alea() * 90, s = 0.7 + alea() ** 3 * 5; o.position.set(Math.cos(a) * r, -40 + alea() * 70, Math.sin(a) * r * 0.8 - 50); if (o.position.z > 40) o.position.z -= 90; o.scale.set(s, s * (0.6 + alea() * 0.5), s); o.rotation.set(alea() * 6, alea() * 6, alea() * 6); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } loin.add(m);
  }

  const texLueur = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.4)'); g.addColorStop(0.6, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const lueur = (coul, t, op, cible = scene) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texLueur, color: coul, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.scale.setScalar(t); cible.add(s); return s; };
  // Le coeur : la lumière qui déborde de la faille.
  const halo = lueur(0xffa04a, 46, 0.3); halo.position.set(CO[0], CO[2] + 1, CO[1] + 14); halo.material.depthTest = false;

  // --- Poser une pièce ------------------------------------------------------------------------------
  const plan = new THREE.PlaneGeometry(COTE_OMBRE, COTE_OMBRE); plan.rotateX(-Math.PI / 2);
  const mats = new Map(), mat = (nom, t) => { if (!mats.has(nom)) mats.set(nom, matiere(t, lum)); return mats.get(nom); };
  function piece(nom, P) {
    const g = new THREE.Group(), m = new THREE.Mesh(P.geo, mat(nom, P.tex)); g.add(m); g.userData = { corps: m, ombre: null, h: P.h };
    if (P.ombre) { const o = new THREE.Mesh(plan, matiereOmbre(P.ombre)); o.position.y = 0.16; o.renderOrder = 1; scene.add(o); g.userData.ombre = o; }
    return g;
  }
  const oter = (g) => { scene.remove(g); const o = g.userData.ombre; if (o) { scene.remove(o); o.material.dispose(); } };
  const grues = []; for (const [x, y, z, a] of GRUES) { const g = piece('grue', await charger('grue', { ombre: true })); g.position.set(x, y, z); g.rotation.y = a > 1 ? Math.PI : 0; oter(g); g.userData.ombre = null; grues.push(g); }

  // --- Vaisseaux de passage, visiteurs, chariots -----------------------------------------------------
  const coques = {}; for (const n of ['navette', 'cargo', 'patrouille']) coques[n] = await charger(n);
  const noms = Object.keys(coques);
  function vaisseau(nom) { const g = new THREE.Group(); g.add(new THREE.Mesh(coques[nom].geo, mat(nom, coques[nom].tex))); for (const s of [-1, 1]) { const l = lueur(0x9fd4e8, 5, 0.8, g); l.position.set(nom === 'cargo' ? -12.4 : -10, 1, s * 0.9); } g.visible = false; scene.add(g); return g; }
  const trafic = Array.from({ length: 8 }, (_, i) => ({ g: vaisseau(noms[i % 3]), r: ROUTES[i], t: alea(), v: 0, repos: i * 1.7 }));
  const AX = new THREE.Vector3(1, 0, 0), dir = new THREE.Vector3(), A = new THREE.Vector3(), Z = new THREE.Vector3();
  function voler(n, dt) {
    for (let i = 0; i < trafic.length; i++) {
      const w = trafic[i]; if (i >= n && w.t <= 0) { w.g.visible = false; continue; }
      if (w.repos > 0) { w.repos -= dt; w.g.visible = false; if (w.repos <= 0) { w.t = 0.001; w.v = (13 + Math.random() * 9) * (w.r[2] > 1 ? 0.8 : 1); } continue; }
      A.set(...w.r[0]); Z.set(...w.r[1]); const l = A.distanceTo(Z), quai = l < 140; let k = w.t;
      if (quai) k = w.t < 0.5 ? 1 - (1 - w.t * 2) ** 2.2 : 1 - (w.t * 2 - 1) ** 2.2; // il arrive, se pose un instant, repart
      w.t += (dt * w.v) / l * (quai ? 0.35 : 1); w.g.visible = true; w.g.scale.setScalar(w.r[2]);
      dir.subVectors(Z, A).normalize(); if (quai && w.t > 0.5) dir.negate();
      w.g.position.lerpVectors(A, Z, k); w.g.position.y += Math.sin(w.t * 9 + i) * 0.6; w.g.quaternion.setFromUnitVectors(AX, dir);
      if (w.t >= 1) { w.t = 0; w.repos = 2 + Math.random() * (16 - n); }
    }
  }
  const hotes = new Map(); // visiteurs : id -> { g, place, arrive }
  const chariots = 18, matChariot = new THREE.MeshBasicMaterial({ toneMapped: false }), flotte = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.6, 1.3), matChariot, chariots), feux = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.2, 0.1), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), chariots), O3 = new THREE.Object3D(); {
    const c = new THREE.Color(); for (let i = 0; i < chariots; i++) flotte.setColorAt(i, c.set([0x6b4a1c, 0x5a2a1a, 0x6d6354, 0x3b4040][i % 4])); flotte.frustumCulled = feux.frustumCulled = false; scene.add(flotte, feux); }
  // Deux allées : de la porte au bord, et le long de la terrasse basse.
  const voies = [[[0, -12], [0, 34]], [[3, 34], [3, -12]], [[-48, 12.5], [48, 12.5]], [[48, 14], [-48, 14]]].map(([a, b]) => { const n = 40, p = Array.from({ length: n + 1 }, (_, i) => { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; return [x, sol(x, z) + 0.35, z]; }); return { p, n, l: Math.hypot(b[0] - a[0], b[1] - a[1]), r: Math.atan2(b[0] - a[0], b[1] - a[1]) }; });
  function rouler(n) { flotte.count = feux.count = n; for (let i = 0; i < n; i++) { const w = voies[i % 4], u = ((temps * (2.2 + (i % 5) * 0.35) + i * 23.7) % w.l) / w.l * w.n, k = Math.min(w.n - 1, Math.floor(u)), a = w.p[k], b = w.p[k + 1], f = u - k; O3.position.set(a[0], a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); O3.position.x += (b[0] - a[0]) * f; O3.rotation.set(0, w.r, 0); O3.scale.setScalar(u > w.n - 1 || u < 1 ? 0.01 : 1); O3.updateMatrix(); flotte.setMatrixAt(i, O3.matrix); O3.translateZ(0.68); O3.updateMatrix(); feux.setMatrixAt(i, O3.matrix); } flotte.instanceMatrix.needsUpdate = feux.instanceMatrix.needsUpdate = true; }

  // Les faisceaux rallumés, un par gardien abattu : ils sortent de la faille, à la couleur du secteur.
  const rayons = new Map(); let vuRayons = false;
  function rallumer(l) {
    for (const { sid, couleur, angle } of l) {
      if (rayons.has(sid)) continue;
      const m0 = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(couleur) }, uK: { value: vuRayons ? 0 : 1 } }, vertexShader: 'varying float vL;varying vec3 vN,vV;void main(){vL=position.x/150.;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 uC;uniform float uK;varying float vL;varying vec3 vN,vV;void main(){float f=pow(abs(dot(vN,vV)),1.5);float l=pow(max(0.,1.-vL),1.6)*smoothstep(0.,.06,vL);gl_FragColor=vec4(uC*f*l*uK*.42,1.);}' });
      const c = new THREE.ConeGeometry(5, 150, 28, 1, true); c.rotateZ(Math.PI / 2); c.translate(75, 0, 0);
      const m = new THREE.Mesh(c, m0); m.position.set(CO[0], 34, CO[1]); m.quaternion.setFromUnitVectors(AX, dir.set(Math.cos(angle), -Math.sin(angle) + 0.25, -0.35).normalize());
      scene.add(m); rayons.set(sid, { m, mat: m0, k: vuRayons ? 0 : 1 });
    }
    for (const [sid, r] of rayons) if (!l.some((x) => x.sid === sid)) { scene.remove(r.m); r.m.geometry.dispose(); r.mat.dispose(); rayons.delete(sid); }
    vuRayons = true;
  }

  // --- Fumées et poussière : un même lot de sprites, jamais recréé -----------------------------------
  const bouffees = Array.from({ length: BOUFFEES }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texLueur, color: 0x8d8076, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); s.visible = false; scene.add(s); return { s, vie: 0, duree: 1, vx: 0, vy: 0, vz: 0, t: 1, op: 0.3 }; });
  let iB = 0; const souffler = (x, y, z, vx, vy, vz, t, duree, op, coul) => { const b = bouffees[iB = (iB + 1) % BOUFFEES]; b.s.position.set(x, y, z); b.vx = vx; b.vy = vy; b.vz = vz; b.t = t; b.duree = b.vie = duree; b.op = op; b.s.material.color.setHex(coul); b.s.visible = true; };

  // --- Bâtiments debout ------------------------------------------------------------------------------
  const debout = new Map(), aQuai = new Map(); // id -> { g, n, terrain, monte } ; épaves légendaires
  const vie = { f: 0, e: 0, porte: 0, puissance: 0, vide: 0 }, vu = { ...vie }; let premiere = true, tour = 0, joueur = null, pilote = null, atelier3d = null;
  async function vaisseauJoueur(modele, e) { // le vraie coque du joueur, posée dans la cale du Chantier
    if (joueur && (pilote !== modele || joueur.parent !== e?.g)) { joueur.removeFromParent(); joueur = null; }
    if (!e || joueur) return;
    if (!await pret(modele) || joueur || !e.g.parent) return;
    atelier3d ??= outils().O; const v = atelier3d.vaisseau(modele), bt = new THREE.Box3().setFromObject(v), t = bt.getSize(new THREE.Vector3());
    joueur = new THREE.Group(); v.position.copy(bt.getCenter(new THREE.Vector3())).multiplyScalar(-1); joueur.add(v); const s = 9.4 / Math.max(t.x, t.z); joueur.scale.setScalar(s); joueur.position.set(0, 2.2 + (t.y * s) / 2, 0.4); joueur.rotation.y = -0.16; pilote = modele; e.g.add(joueur);
  }
  const placer = (e) => { const [x, z, y] = TERRAINS[e.terrain]; e.g.position.set(x, y - (e.monte < 1 ? e.g.userData.h + 1 : 0), z); const o = e.g.userData.ombre; if (o) { o.position.set(x, y + 0.16, z); o.material.uniforms.uK.value = e.monte < 1 ? 0 : 1; } };
  const manque = (e) => { console.warn('Base : une pièce manque', e); return null; };
  async function montrer(liste, { modele = 'canonniere', anime = null, faisceaux = [], epaves = [], vie: V = {}, visiteurs = [] } = {}) {
    const moi = ++tour; Object.assign(vie, V); if (premiere) { Object.assign(vu, vie); premiere = false; }
    rallumer(faisceaux);
    if (vie.e > 0 && matRoche.uniforms.uR3.value === noir) { const [r, l] = await Promise.all([image('roche3'), image('lueur3')]).catch(manque) || []; if (r) { matRoche.uniforms.uR3.value = r; matRoche.uniforms.uL3.value = l; } else vie.e = 0; }
    const P = await Promise.all(liste.map((b) => { const e = debout.get(b.id); return e && e.n === b.n ? null : charger(`${b.id}${b.n}`, { ombre: true }).catch(manque); })), Q = await Promise.all(epaves.map((e) => charger(e.id).catch(manque)));
    if (moi !== tour) return; // l'état a encore changé pendant le chargement : le dernier appel l'emporte
    const ids = new Set(liste.map((b) => b.id));
    for (const [id, e] of debout) if (!ids.has(id)) { oter(e.g); debout.delete(id); }
    liste.forEach(({ id, n, terrain }, k) => {
      let e = debout.get(id);
      if (P[k]) { if (e) oter(e.g); const g = piece(`${id}${n}`, P[k]); scene.add(g); e = { g, n, terrain: -1, monte: anime === id && !moinsAnim.matches ? 0 : 1 }; debout.set(id, e); }
      if (!e) return; // sa pièce n'a pas pu se charger : on réessaiera au prochain passage
      if (e.terrain !== terrain) { if (anime === id && e.terrain >= 0 && !moinsAnim.matches) e.monte = 0; e.terrain = terrain; placer(e); }
    });
    vaisseauJoueur(modele, debout.get('chantier'));
    epaves.forEach(({ id, place }, k) => { if (aQuai.has(id) || !Q[k]) return; const g = piece(id, Q[k]); g.position.set(...place); g.rotation.y = place[0] < 0 ? 0.35 : Math.PI - 0.35; g.scale.setScalar(1.25); const l = lueur(epaves[k].couleur, 12, 0.5, g); l.position.set(-9, 1.5, 0); scene.add(g); aQuai.set(id, { g, y: place[1] }); });
    for (const [id, e] of aQuai) if (!epaves.some((x) => x.id === id)) { oter(e.g); aQuai.delete(id); }
    for (const [id, h] of hotes) if (!visiteurs.some((v) => v.id === id)) { h.part = 0.001; hotes.delete(id); partants.push(h); }
    for (const v of visiteurs) if (!hotes.has(v.id)) { const g = v.vaisseau ? vaisseau(v.vaisseau) : new THREE.Group(), p = (v.vaisseau ? PLACES_VISITE : PLACES_SIGNAL)[v.place]; if (!v.vaisseau) scene.add(g); const l = lueur(v.vaisseau ? 0xffb45c : 0xff5a36, 9, 0.8, g); l.position.y = v.vaisseau ? 4.4 : 1; hotes.set(v.id, { g, p, l, vol: Boolean(v.vaisseau), arrive: moinsAnim.matches ? 1 : 0, part: 0 }); }
    if (vie.e > 0.8 && !vie.vide) charger('reine').catch(() => {}); // elle est prête avant qu'on la réveille
    for (const g of grues) { if (vie.f > 0.3) scene.add(g); else scene.remove(g); }
    bouge = true;
  }
  const partants = [];

  // --- Hologramme du bâtiment qu'on s'apprête à poser --------------------------------------------------
  const holo = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec3 vP;varying float vY;void main(){vY=position.y;vec4 m=modelMatrix*vec4(position,1.);vP=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;}', fragmentShader: 'uniform float uT;varying vec3 vP;varying float vY;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float f=.25+.75*pow(1.-abs(dot(n,normalize(cameraPosition-vP))),1.5);float l=.66+.34*step(.35,fract(vY*1.6-uT*.7));gl_FragColor=vec4(vec3(.24,.62,.30)*f*l*.6,1.);}' });
  let fantome = null, veut = '';
  async function apercu(id, n = 1, terrain = 0) {
    veut = id ? `${id}${n}|${terrain}` : ''; if (fantome) { scene.remove(fantome); fantome = null; }
    if (!id) return;
    const c = veut, P = await charger(`${id}${n}`, { ombre: true }).catch(() => null); if (!P || c !== veut) return;
    fantome = new THREE.Mesh(P.geo, holo); const [x, z, y] = TERRAINS[terrain]; fantome.position.set(x, y + 0.1, z); scene.add(fantome);
  }
  const marque = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0x8fe08a, toneMapped: false, transparent: true, opacity: 0.9 }); for (let i = 0; i < 4; i++) for (const q of [0, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(q ? 0.22 : 3, 0.12, q ? 3 : 0.22), m), sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1; b.position.set(sx * (7.4 - (q ? 0 : 1.4)), 0, sz * (6.6 - (q ? 1.4 : 0))); marque.add(b); } marque.visible = false; scene.add(marque); }

  // --- L'envol de la reine : une seule fois, à la dernière boucle ---------------------------------------
  let reine = null;
  async function naitre() {
    const P = await charger('reine').catch(manque); if (!P || moinsAnim.matches || reine) return;
    const m = matiere(P.tex, lum), g = new THREE.Mesh(P.geo, m); m.side = THREE.DoubleSide; g.frustumCulled = false; scene.add(g);
    // Sa route est tracée dans l'image (x, y de -1 à 1, distance) : elle reste en vue, passe tout près, puis s'éteint au loin.
    const vers = ([x, y, d]) => { const v = new THREE.Vector3(x, y, 0.5).unproject(camera).sub(camera.position).normalize(); return v.multiplyScalar(d).add(camera.position); };
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(1.5, 6, -24), new THREE.Vector3(1.5, 30, -12), ...[[-0.3, 0.5, 150], [-0.5, 0.12, 118], [-0.12, -0.12, 96], [0.36, 0.1, 104], [0.42, 0.46, 170], [0.1, 0.72, 330], [-0.12, 0.8, 640]].map(vers)], false, 'centripetal');
    await new Promise((fin) => { reine = { g, m, c, t: 0, fin }; });
  }
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), W = new THREE.Vector3(), B4 = new THREE.Matrix4();
  function volerReine(dt) {
    const r = reine; r.t += dt / 16; if (r.t >= 1) { scene.remove(r.g); r.m.dispose(); reine = null; r.fin(); return; }
    const u = r.t; // même durée d'un point à l'autre : lente près de nous, rapide au loin
    r.c.getPoint(u, r.g.position); r.c.getTangent(u, X); W.crossVectors(X, Y.set(0, 1, 0)).normalize();
    r.c.getTangent(Math.min(1, u + 0.04), A); Y.crossVectors(W, X).addScaledVector(W, Math.max(-0.7, Math.min(0.7, A.dot(W) * 2.2))).normalize(); W.crossVectors(X, Y); // elle penche dans les virages
    r.g.quaternion.setFromRotationMatrix(B4.makeBasis(X, Y, W)); const s = 0.12 + 1.23 * Math.min(1, r.t / 0.2) ** 0.7; r.g.scale.setScalar(s);
    r.m.uniforms.uBat.value = Math.max(-1, 1.9 - r.t * 9) * (r.t < 0.24 ? 1 : 0) + (r.t < 0.24 ? 0 : Math.sin((r.t - 0.24) * 40) * 0.5); // d'abord repliée, puis elle bat
  }

  // --- Caméra -------------------------------------------------------------------------------------------
  // On approche toujours le long du regard du peintre : la roche garde ses vraies couleurs.
  const cam = { x: VUE.x, y: VUE.y, z: VUE.z, d: VUE.d * 1.12, az: VUE.az - 0.06, el: VUE.el, cote: 0 }, voulu = { ...cam, d: VUE.d, az: VUE.az }; let zoom = 1, azLibre = 0, visee = null, bouge = true, azBase = VUE.az;
  function viser(v) { visee = v; bouge = true; const o = v ? orbite(v.x, (v.y || 0) + v.h * 0.45, v.z) : VUE; azBase = o.az; Object.assign(voulu, o, { cote: v?.cote || 0 }); if (v) voulu.d = v.d || Math.max(62, 44 + v.h * 1.9); }
  const tourner = (dx) => { azLibre = Math.min(ECART, Math.max(-ECART, azLibre - dx * 0.0012)); };
  const approcher = (dy) => { zoom = Math.min(1.08, Math.max(0.55, zoom * Math.exp(dy * 0.0011))); };

  let L = 0, H = 0, cran = 0, stop = null, temps = 0, images = 0; const fluidite = creerFluidite();
  const dens = (c) => Math.min(window.devicePixelRatio || 1, CRANS[c]);
  function taille() { const l = conteneur.clientWidth, h = conteneur.clientHeight; if (!l || !h || (l === L && h === H)) return; L = l; H = h; renderer.setPixelRatio(dens(cran)); renderer.setSize(l, h, false); camera.aspect = l / h; bouge = true; cadrerCiel(); }
  function alleger(part) { let c = cran + 1; while (c < CRANS.length - 1 && (dens(c) / dens(cran)) ** 2 > part) c++; cran = Math.min(c, CRANS.length - 1); if (cran === CRANS.length - 1) fluidite.plancher(); L = 0; }
  const P3 = new THREE.Vector3();
  function projeter(x, y, z) { P3.set(x, y, z).project(camera); const X = (P3.x * 0.5 + 0.5) * L, Y = (0.5 - P3.y * 0.5) * H; P3.set(x, y, z); return { x: X, y: Y, k: H / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(P3)) }; }
  // Le battement : trois éclats, une pause.
  const battre = (t) => { const u = t % 5.2; let s = 0; for (let i = 0; i < 3; i++) { const d = u - i * 0.72; if (d > 0) s = Math.max(s, Math.exp(-d * 2.6) * Math.min(1, d * 9)); } return s; };

  function image3d(dt) {
    if (document.hidden) return;
    taille(); if (!L) return;
    const part = fluidite.image(dt, !document.querySelector('dialog[open]')); if (part) alleger(part);
    temps += dt; const fixe = moinsAnim.matches;
    if (!visee) voulu.d = VUE.d * zoom * Math.max(1, 1.72 / camera.aspect);
    voulu.az = azBase + azLibre + (visee || fixe ? 0 : Math.sin(temps * 0.07) * 0.02);
    const k = fixe ? 1 : 1 - Math.exp(-dt * 3.4); let ecart = 0;
    for (const c in cam) { const q = voulu[c] - cam[c]; ecart += Math.abs(q) * (c === 'az' || c === 'el' ? 40 : c === 'cote' ? 0.1 : 1); cam[c] += q * k; }
    if (ecart > 0.004 || bouge) {
      camera.position.set(cam.x + Math.sin(cam.az) * Math.cos(cam.el) * cam.d, cam.y + Math.sin(cam.el) * cam.d, cam.z + Math.cos(cam.az) * Math.cos(cam.el) * cam.d); camera.lookAt(cam.x, cam.y, cam.z);
      camera.setViewOffset(L, H, cam.cote / 2, 0, L, H); camera.updateMatrixWorld(); bouge = false; surCadre();
    }
    // La ville, la porte et l'essaim avancent doucement vers leur état.
    for (const c in vu) vu[c] += Math.sign(vie[c] - vu[c]) * Math.min(Math.abs(vie[c] - vu[c]), dt * 0.22);
    const U = matRoche.uniforms; U.uF.value = vu.f; U.uE.value = vu.e; U.uPorte.value = vu.porte;
    const s = fixe ? 0.5 : battre(temps * (1 + vu.e * 0.25)), fort = (0.34 + 0.5 * vu.puissance) * (1 - vu.vide * 0.9);
    lum.uPouls.value = fort * (0.72 + 0.5 * s); lum.uTeinte.value.setRGB(1, 0.55 - 0.33 * vu.e, 0.24 - 0.14 * vu.e);
    halo.material.color.copy(lum.uTeinte.value); halo.material.opacity = (0.07 + 0.36 * vu.porte) * lum.uPouls.value; halo.scale.setScalar(40 + 8 * s);
    for (const e of debout.values()) if (e.monte < 1) { // il sort du sol, dans la poussière
      e.monte = Math.min(1, e.monte + dt / DUREE); const q = 1 - (1 - e.monte) ** 3, [x, z, y] = TERRAINS[e.terrain]; e.g.position.y = y - (1 - q) * (e.g.userData.h + 1); if (e.g.userData.ombre) e.g.userData.ombre.material.uniforms.uK.value = q;
      if (Math.random() < dt * 40) { const a = Math.random() * 6.283; souffler(x + Math.cos(a) * 7, y + 0.6, z + Math.sin(a) * 7, Math.cos(a) * 2.4, 1 + Math.random(), Math.sin(a) * 2.4, 3.4, 1.6, 0.4, 0xb08a6a); }
    }
    for (const h of hotes.values()) { h.arrive = Math.min(1, h.arrive + dt / 3); const q = 1 - (1 - h.arrive) ** 3; h.g.visible = true; h.g.position.set(h.p[0] + (h.vol ? (1 - q) * Math.sign(h.p[0]) * 130 : 0), h.p[1] + (h.vol ? Math.sin(temps * 0.8 + h.p[0]) * 0.5 : 0), h.p[2]); h.g.rotation.y = h.p[0] < 0 ? -0.3 : Math.PI + 0.3; h.l.material.opacity = 0.45 + 0.4 * Math.sin(temps * 3); }
    for (let i = partants.length - 1; i >= 0; i--) { const h = partants[i]; h.part += dt / 3; h.g.position.x += Math.sign(h.p[0]) * h.part * dt * 90; h.g.position.y += h.part * dt * 16; h.l.visible = false; if (h.part >= 1 || !h.vol) { scene.remove(h.g); partants.splice(i, 1); } }
    if (reine) volerReine(dt);
    if (!fixe) {
      voler(Math.round(1 + vu.f * 7), dt); rouler(Math.round(vu.f * chariots));
      tFumee += dt; if (tFumee > 0.42) { tFumee = 0; for (const [id, e] of debout) if (e.monte >= 1) for (const [x, y, z, n] of FUMEES[id] || []) if (n <= e.n && Math.random() < 0.6) souffler(e.g.position.x + x, e.g.position.y + y, e.g.position.z + z, 0.5 + Math.random() * 0.4, 1.5, -0.2, 2.2, 4.4, 0.2, 0x7d6f64); }
      for (const b of bouffees) if (b.vie > 0) { b.vie -= dt; if (b.vie <= 0) { b.s.visible = false; continue; } const a = 1 - b.vie / b.duree; b.s.position.x += b.vx * dt; b.s.position.y += b.vy * dt; b.s.position.z += b.vz * dt; b.s.scale.setScalar(b.t * (1 + a * 2.4)); b.s.material.opacity = b.op * Math.min(1, a * 6) * (1 - a); }
      let i = 0; for (const e of aQuai.values()) e.g.position.y = e.y + Math.sin(temps * 0.5 + i++ * 1.9) * 0.5;
      loin.rotation.y = Math.sin(temps * 0.01) * 0.06;
    } else rouler(0);
    if (rayons.size) { const attend = document.querySelector('dialog[open]'); for (const [sid, r] of rayons) { if (r.k < 1 && !attend) r.k = Math.min(1, r.k + dt / 2.4); r.mat.uniforms.uK.value = r.k * r.k * (3 - 2 * r.k) * (fixe ? 1 : 0.82 + 0.18 * Math.sin(temps * 0.9 + sid * 1.7)); } }
    holo.uniforms.uT.value = temps;
    renderer.render(scene, camera); images++;
  }
  let tFumee = 0;
  conteneur.prepend(canvas);
  return courante = {
    canvas, montrer, naitre, viser, apercu, projeter, tourner, approcher,
    survoler(t) { marque.visible = t >= 0; if (t >= 0) marque.position.set(TERRAINS[t][0], TERRAINS[t][2] + 0.4, TERRAINS[t][1]); },
    hauteur: (id) => debout.get(id)?.g.userData.h || 6,
    lancer() { fluidite.repartir(); bouge = true; stop ??= horloge.chaqueImage(image3d); },
    arreter() { stop?.(); stop = null; },
    get etat() { return { images, cran, dessins: renderer.info.render.calls, triangles: renderer.info.render.triangles, faisceaux: [...rayons].filter(([, r]) => r.k > 0.5).map(([sid]) => sid), epaves: [...aQuai.keys()], debout: [...debout.keys()], visiteurs: [...hotes.keys()], enVol: trafic.filter((w) => w.g.visible).length, vie: { ...vu }, enTravaux: [...debout].filter(([, e]) => e.monte < 1).map(([id]) => id), visee: Boolean(visee), reine: reine ? reine.t : null }; },
  };
}
