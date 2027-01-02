// Vue visière : construit une épave en 3D d'après son plan (src/visiereNiveau.js).
//
// creerMonde(X, { niveau, regles, graine, ouverts, courant }) -> { world, blockers, HOT, MOBS,
//   anim, roomCells, roomLights, boites, lotsMaj(x, z), eclairage(courant), effets(dt, t), liberer() }
// X : ce qui est chargé une fois pour toutes (matériaux, pièces du kit, outils, voir src/visiere.js).
// Tout ce qui est propre à cette épave est rangé dans world et rendu par liberer().
// Le hasard du décor suit la graine de l'épave : le même vaisseau à chaque visite.

import { TEXTES_VISIERE } from '../data/visiere.js';
import { creerAlea, deriver } from './alea.js';
import { creerFoyer } from './visiereFoyer.js';
import { DESTINS } from '../data/destins.js';
import { garnir } from './visiereDestins.js';
import { peindre } from './visiereMatieres.js';
import { DIRS, cleArete } from './visiereNiveau.js';
import { ENNEMIS_ABORDAGE } from '../data/ennemisAbordage.js';
import { GENS, AGRANDISSEMENT_TETE, TEXTES_EQUIPAGES } from '../data/equipages.js';
import { corpsDe } from './visages.js';

export const CELL = 4, HT = 3;
const CAISSE = { l: 0.9, p: 0.6, y: 0.735 }; // la caisse du kit : largeur, profondeur, dessus
export const WROT = [0, -Math.PI / 2, Math.PI, Math.PI / 2];

// Ambiance de chaque sorte de salle. tint : teinte des parois ; off / on : lumière sans / avec
// le courant ; neon : plafonnier ; fog : brume.
const TEINTES = {
  S: { tint: 0x9a958e, off: 0xccb898, on: 0xf6e6cc, neon: 0xe8d0a8, fog: 0x15130d },
  c: { tint: 0x8f8a84, off: 0xb9c4ae, on: 0xf2e6cc, neon: 0xd6e2c4, fog: 0x11140f },
  d: { tint: 0x8f8a84, off: 0xd8a070, on: 0xf2e6cc, neon: 0xffb070, fog: 0x14110c },
  A: { tint: 0x8a8272, off: 0xc9b083, on: 0xe8cfa2, neon: 0xe0bd80, fog: 0x1a160d },
  R: { tint: 0x8c8678, off: 0xd4b48a, on: 0xf4dcb4, neon: 0xeec48e, fog: 0x16130d },
  Q: { tint: 0xa08a72, off: 0xc9b89a, on: 0xf6e2c2, neon: 0xeed6b0, fog: 0x13120d },
  I: { tint: 0xc8d6e2, off: 0xa4c0c8, on: 0xd4ecf0, neon: 0xbfe2e6, fog: 0x0d1517 },
  L: { tint: 0xc4d2cc, off: 0xa6cbb2, on: 0xd4f0dc, neon: 0xb4e2c0, fog: 0x0d1611 },
  M: { tint: 0x9a8270, off: 0xf0903c, on: 0xffb868, neon: 0xffa04a, fog: 0x1c1208 },
  P: { tint: 0x7f8a99, off: 0x93a9c4, on: 0xc4d6ec, neon: 0xa4c0e0, fog: 0x0d1218 },
};
const TEINTE = { S: 0xffffff, c: 0xffffff, d: 0xf4f4ff, A: 0xc4b8a4, R: 0xe0d8c8, Q: 0xf2ead8, I: 0xd4e8f4, L: 0xd8ece2, M: 0xffdcb8, P: 0xc4d2ec };
const MURS = { c: ['mur_a', 'mur_b', 'mur_c', 'mur_b', 'mur_c'], d: ['mur_b', 'mur_c'], S: ['mur_a', 'mur_b'], A: ['mur_c', 'mur_d', 'mur_c', 'mur_a'], R: ['mur_c', 'mur_a', 'mur_d'], Q: ['mur_d', 'mur_a', 'mur_d', 'mur_c'], I: ['mur_d', 'mur_d', 'mur_a'], L: ['mur_d', 'mur_a', 'mur_d'], M: ['mur_b', 'mur_c', 'mur_b'], P: ['mur_a', 'mur_d'] };
// Meubles tirés au hasard le long des murs, chance par mur.
const POOL = {
  c: ['case', 'barrel', 'crate'], d: ['case', 'barrel'], S: ['lockers', 'case', 'crate'],
  A: ['stack', 'crate', 'tendrils', 'eggs', 'stack', 'case', 'cocoon', 'barrel'], R: ['rack', 'stack', 'barrel', 'lockers', 'case'],
  Q: ['lockers', 'case', 'crate'], I: ['cabinet', 'bed', 'curtain', 'cabinet', 'bed'], L: ['cabinet', 'console', 'case', 'curtain', 'eggs'],
  M: ['barrel', 'case', 'stack', 'lockers'], P: ['console', 'console', 'lockers'],
};
const CHAIR = ['tendrils', 'eggs', 'cocoon', 'tendrils']; // ce qui a poussé à la place des meubles
const CH = { c: 0.45, d: 0.4, S: 0.6, A: 0.9, R: 0.9, Q: 0.6, I: 0.8, L: 0.8, M: 0.85, P: 0.5 };
// Largeur le long du mur, profondeur (au sol) des meubles.
const WID = { crate: 1, case: 0.9, barrel: 1.25, stack: 1, cabinet: 0.85, bed: 2.1, curtain: 1.4, console: 1.2, lockers: 1.4, rack: 1.4, tendrils: 1.6, eggs: 0.9, cocoon: 1.2 };
const DEP = { crate: 0.42, case: 0.3, barrel: 0.34, stack: 0.42, cabinet: 0.24, bed: 0.46, console: 0.32, lockers: 0.27, rack: 0.22, cocoon: 0.6 };

// Objets du plan : pièce, distance au centre de la case, nom, verbe.
const OBJETS = {
  caisse: { off: 1.3, nom: 'Caisse', verbe: 'Fouiller' },
  console: { off: 1.4, nom: 'Console de bord', verbe: 'Lire', ecran: [['JOURNAL DE BORD', 'DERNIÈRE ENTRÉE', '', '> lire'], '#ffb347'] },
  courant: { off: 1.4, nom: 'Disjoncteur principal', verbe: 'Rétablir le courant', ecran: [['DISJONCTEUR', 'ALIM. : 0 %', 'PORTES : VERROU', '> RÉTABLIR'], '#ff6a4a'] },
  grille: { off: 1.4, nom: 'Grille électrique du plancher', verbe: 'Armer', ecran: [['GRILLE PLANCHER', 'TENSION : 0', '', '> ARMER'], '#6fd6e0'] },
  purge: { off: 1.45, nom: 'Commande de purge de la soute', verbe: 'Armer', ecran: [['PURGE · SOUTE', 'SAS DE CHARGE', 'ÉTAT : FERMÉ', '> ARMER'], '#ff6a4a'] },
  borne: { off: 1.4, nom: 'Borne', verbe: 'Utiliser', ecran: [['', '', '', ''], '#ffb347'] },
  sas: { off: 1.4, nom: 'Commande du sas', verbe: 'Quitter l\'épave', ecran: [['SAS', 'VAISSEAU : ARRIMÉ', 'PRESSION : OK', '> SORTIR'], '#7fffa8'] },
  decorConsole: { off: 1.4, ecran: [['NAVIGATION', 'CAP : ---', 'MOTEURS : 0 %', ''], '#ffb347'] },
  couchette: { off: 1.45, nom: 'Couchette', verbe: 'Examiner' },
  cryo: { off: 1.2, nom: 'Caisson cryogénique', verbe: 'Examiner' },
  moniteur: { off: 1.45, nom: 'Moniteur cardiaque', verbe: 'Examiner' },
  brancard: { off: 1.25 },
  fut: { off: 1.38 },
  generateur: { nom: 'Générateur', verbe: 'Examiner' },
  fauteuil: { nom: 'Fauteuil de pilotage', verbe: 'Examiner' },
  drone: { nom: 'Drone de maintenance', verbe: 'Écouter' },
  cachePanneau: { off: 1.66, y: 1.05, nom: 'Panneau qui sonne creux', verbe: 'Arracher', cache: 'Cavité derrière la cloison' },
  cacheTrappe: { nom: 'Trappe de maintenance', verbe: 'Ouvrir', cache: 'Cavité sous le plancher' },
};

export function creerMonde(X, { niveau: N, regles, graine, ouverts, courant }) {
  const { THREE, M, KP, kit, mesh, props, creatures, screenTex, decalTex, starMat, mergeGeometries, emit, SFX } = X;
  // Matière des ombres seules : elle ne dessine rien.
  const ombres = new Map(); function OMBRE(m) { if (!ombres.has(m)) { const q = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, map: m.name.startsWith('poil_') ? m.map : null, alphaTest: m.alphaTest, side: m.side }); q.shadowSide = m.shadowSide; ombres.set(m, q); } return ombres.get(m); }
  let R = creerAlea(deriver(graine, 70)); // à la base, chaque mur a son propre hasard : bâtir ici ne change rien là-bas
  const world = new THREE.Group();
  const corbeille = [];                       // géométries, textures et matériaux de cette épave
  const jeter = (o) => { corbeille.push(o); return o; };
  const blockers = [], HOT = [], anim = [], swing = [], WALLS = [], LOTS = {}, NEON = {}, FOGC = {}, WM = {};
  const { lab, portes: DOORS, zones } = N, tmpP = new THREE.Vector3();
  const edge = regles.arete;
  // Ce qui est arrivé ici déteint sur les lampes et sur l'air (data/destins.js).
  const destin = N.destin || 'abandon', DE = DESTINS[destin], TH = {}, versT = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), DE.part).getHex(), sombre = creerAlea(deriver(graine, 95));
  for (const t in TEINTES) { const o = TEINTES[t], q = DE.teinte; TH[t] = q ? { ...o, on: versT(o.on, q.lampe), off: versT(o.off, q.lampe), neon: versT(o.neon, q.neon), fog: versT(o.fog, q.air) } : o; }
  for (const t in TH) {
    FOGC[t] = new THREE.Color(TH[t].fog);
    WM[t] = M.wall; // parois invisibles (elles arrêtent la lampe et les clics) : le mur vu est dans le kit
  }
  const plafonniers = [], BLANC = new THREE.Color(0xfff4e6);
  for (const id in zones) NEON[id] = jeter(new THREE.MeshStandardMaterial({ color: 0x101010, emissive: N.habite ? new THREE.Color(zones[id].lampe || TH[zones[id].t].neon).lerp(BLANC, 0.5) : TH[zones[id].t].neon, emissiveIntensity: 1.6 }));

  // --- Pièces répétées : dessinées en lots, limitées aux cases proches du joueur ---
  function kitIn(n, x, y, z, ry, cx, cz, tint = 0xffffff, skip, c2) { const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); (LOTS[n] = LOTS[n] || { skip, l: [] }).l.push({ m, cx, cz, c2, c: new THREE.Color(tint) }); }
  function lotsInit() {
    for (const n in LOTS) {
      const L = LOTS[n];
      L.im = KP[n].filter((q) => q.m.name !== L.skip).map((q) => {
        const im = jeter(new THREE.InstancedMesh(q.g, q.m, L.l.length));
        im.frustumCulled = false; im.castShadow = !/sol|plafond/.test(n); im.receiveShadow = true; im.matrixAutoUpdate = false;
        // Un plafonnier n'éclaire qu'à quelques mètres : son ombre ne compte que les pièces proches.
        im.onBeforeShadow = (r, o, c, sc) => { im.count = sc.far < 10 ? im.userData.pres : im.userData.tous; }; im.onBeforeRender = im.onAfterShadow = () => { im.count = im.userData.tous; };
        im.setColorAt(0, L.l[0].c); world.add(im); return im;
      });
    }
  }
  // Les cases qu'on peut atteindre du regard : de proche en proche, sans traverser ni mur ni porte close.
  // cloisons (partie seulement) : ce qui est derrière une porte fermée n'est ni dessiné, ni compté dans les ombres.
  const atteint = new Set(), rangs = []; // rangs : un groupe par case, pour ce qui n'est pas en lot
  function regarder(x, z) {
    atteint.clear(); atteint.add(`${x},${z}`);
    for (const file = [[x, z]]; file.length;) {
      const [a, b] = file.pop();
      for (const [dx, dz] of DIRS) {
        const c = a + dx, d = b + dz, n = `${c},${d}`; if (atteint.has(n) || Math.hypot(c - x, d - z) > 6.5) continue;
        const e = edge(a, b, c, d); if (e === 'mur' || (e === 'porte' && !(DOORS[cleArete(a, b, c, d)].open > 0.004))) continue;
        atteint.add(n); file.push([c, d]);
      }
    }
  }
  let lotKey = '';
  function ranger(o, ...cases) { const g = new THREE.Group(); g.matrixAutoUpdate = false; world.add(g); g.add(o); lotKey = ''; rangs.push({ g, cases: cases.map((c) => c.join(',')) }); return g; }
  const vus = (q) => atteint.has(`${q.cx},${q.cz}`) || (q.c2 && atteint.has(q.c2));
  function lotsMaj(x, z, cloisons = false) {
    let k = `${x},${z}`; if (cloisons) for (const n in DOORS) k += DOORS[n].open > 0.004 ? '1' : '0'; if (k === lotKey) return; lotKey = k;
    if (cloisons) { regarder(x, z); for (const r of rangs) r.g.visible = r.cases.some((c) => atteint.has(c)); }
    for (const n in LOTS) {
      const L = LOTS[n]; let i = 0; for (const q of L.l) q.d = Math.hypot(q.cx - x, q.cz - z); L.l.sort((a, b) => a.d - b.d); // du plus près au plus loin : ce qui est caché derrière un mur ne se calcule pas
      L.pres = 0; for (const q of L.l) { if (q.d > 5.6) break; if (cloisons && !vus(q)) continue; if (q.d < 3.7) L.pres = i + 1; for (const im of L.im) { im.setMatrixAt(i, q.m); im.setColorAt(i, q.c); } i++; }
      for (const im of L.im) { im.count = im.userData.tous = i; im.userData.pres = L.pres; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    }
  }

  // --- Décor fixe, posé dans « deco » puis fondu en un maillage par matériau et par zone de 4 cases ---
  const deco = new THREE.Group();
  function dm(g, m, x, y, z, p, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, ns) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); if (ns) o.userData.ns = 1; (p || deco).add(o); return o; }
  const _p = new THREE.Vector3();
  function bakeDeco() {
    deco.updateMatrixWorld(true); const by = new Map();
    deco.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      g.applyMatrix4(o.matrixWorld); g.computeBoundingBox(); const b = g.boundingBox; b.getCenter(_p); // l'encombrement réel : un câble n'a pas de position à lui
      const key = `${o.material.uuid}${o.userData.ns ? 'n' : 's'}${Math.floor(_p.x / 16)},${Math.floor(_p.z / 16)}`;
      if (!by.has(key)) by.set(key, { m: o.material, s: !o.userData.ns, gs: [], cases: new Set() });
      const B = by.get(key); B.gs.push(g); for (let i = Math.round(b.min.x / CELL - 0.05); i <= Math.round(b.max.x / CELL + 0.05); i++) for (let j = Math.round(b.min.z / CELL - 0.05); j <= Math.round(b.max.z / CELL + 0.05); j++) B.cases.add(`${i},${j}`);
    });
    for (const { m, s, gs, cases } of by.values()) { const g = jeter(mergeGeometries(gs, false)); gs.forEach((x) => x.dispose()); const me = new THREE.Mesh(g, m); me.castShadow = s; me.receiveShadow = true; me.matrixAutoUpdate = false; me.updateMatrix(); world.add(me); rangs.push({ g: me, cases: [...cases] }); }
  }
  const gBox = X.G.box, gCylU = X.G.cylU, gPlaneV = X.G.planeV, gTube = X.G.tube;

  // --- Cases, murs, baies, portes ---
  const ecrits = new Map(N.ecrits.map((e) => [`${e.x},${e.z},${e.dir}`, e]));
  const baies = new Set(N.baies.map(([x, z, d = 0]) => `${x},${z},${d}`)); // une baie regarde le nord, sauf à la base
  const milieuBaie = {}, fonds = new Set(); // le ciel, derrière les baies d'une station dessinée
  const cielStation = () => { const t = X.ciel ||= new THREE.TextureLoader().load(new URL('../assets/phare/nebuleuse.webp', import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; return t; };
  for (const [x, z] of N.baies) (milieuBaie[lab(x, z)] ||= []).push(x);
  // Le plafond, un peu plus haut que son modèle : ses goussets et ses tuyaux perçaient les plaques inclinées des murs.
  const LEVE = N.habite === 'vaisseau' ? 0 : 0.18;
  // À droite de chaque porte, des deux côtés : une plaque émaillée qui dit ce qu'il y a derrière. Un seul dessin pour toute l'épave.
  const PANNEAU = { l: 0.68, h: 0.52, x: 1.47, y: 1.735, z: 0.168, px: 384, py: 294 }; const nomDe = (id) => zones[id]?.nom || N.noms?.[id] || 'Régie'; let panneaux = null;
  function enseigne(vers, d = 0) {
    if (!panneaux) {
      const noms = [...new Set([...Object.keys(zones), ...Object.keys(N.noms || {})].map(nomDe).concat('Régie'))], c = document.createElement('canvas'), W = PANNEAU.px, H = PANNEAU.py, col = Math.ceil(Math.sqrt(noms.length)), rg = Math.ceil(noms.length / col); c.width = W * col; c.height = H * rg; const g = c.getContext('2d');
      const map = jeter(new THREE.CanvasTexture(c)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
      peindre(map, ['700 60px "Barlow Semi Condensed"', '600 30px "Barlow Semi Condensed"'], () => noms.forEach((nom, i) => {
        const X0 = (i % col) * W, Y0 = Math.floor(i / col) * H, [gros, petit] = nom.toUpperCase().split(', '); g.save(); g.beginPath(); g.rect(X0, Y0, W, H); g.clip(); g.translate(X0, Y0);
        g.fillStyle = '#1f201c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#a3977a'; g.lineWidth = 5; g.strokeRect(13, 13, W - 26, H - 26); g.fillStyle = '#d8ccab'; g.textAlign = 'center';
        const mots = gros.split(' '); let l = [gros]; if (mots.length > 1) { let m = 99; for (let k = 1; k < mots.length; k++) { const a = mots.slice(0, k).join(' '), b = mots.slice(k).join(' '), q = Math.max(a.length, b.length); if (q < m) { m = q; l = [a, b]; } } }
        const bas = H - 46; l.forEach((t, k) => { g.font = `700 ${l.length > 1 ? 56 : 68}px "Barlow Semi Condensed",sans-serif`; g.fillText(t, W / 2, (l.length > 1 ? 84 : 122) + k * 62, W - 52); });
        g.fillRect(34, bas - 42, W - 68, 3); g.beginPath(); g.moveTo(40, bas - 6); g.lineTo(74, bas - 28); g.lineTo(74, bas - 13); g.lineTo(122, bas - 13); g.lineTo(122, bas + 1); g.lineTo(74, bas + 1); g.lineTo(74, bas + 16); g.fill();
        g.font = '600 30px "Barlow Semi Condensed",sans-serif'; g.textAlign = 'right'; g.fillText(petit || 'RÉGIE', W - 38, bas + 5, 210);
        for (const [x, y] of [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]]) { g.fillStyle = '#6f6754'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.fillStyle = '#2a271f'; g.fillRect(x - 6, y - 1, 12, 2); }
        for (let k = 0; k < 120; k++) { const a = ((k * 73 + i * 41) % 97) / 97, b = ((k * 57 + i * 29) % 89) / 89, q = ((k * 31 + i * 17) % 23) / 23; g.fillStyle = k % 3 ? `rgba(24,20,14,${0.25 + q * 0.4})` : `rgba(150,120,80,${0.1 + q * 0.25})`; g.fillRect(a * W, b * H, 2 + q * 16, 1 + (k % 3)); }
        g.restore();
      }));
      panneaux = { noms, col, rg, mat: jeter(new THREE.MeshStandardMaterial({ map, roughness: 0.6, metalness: 0.2 })) };
    }
    const i = panneaux.noms.indexOf(nomDe(vers)), q = new THREE.BoxGeometry(PANNEAU.l, PANNEAU.h, 0.03), uv = q.attributes.uv, n = q.attributes.normal;
    for (let k = 0; k < uv.count; k++) { const u = n.getZ(k) > 0.5 ? uv.getX(k) : 0.01, v = n.getZ(k) > 0.5 ? uv.getY(k) : 0.99; uv.setXY(k, (i % panneaux.col + u) / panneaux.col, 1 - (Math.floor(i / panneaux.col) + 1 - v) / panneaux.rg); }
    return q.translate(PANNEAU.x, PANNEAU.y, PANNEAU.z).rotateY(d);
  }
  const cadreGeo = { cote: X.G.cote, lint: X.G.lint, barre: X.G.barre, feuille: X.G.feuille };
  for (const id in zones) for (const [x, z] of zones[id].cases) {
    const L = zones[id].t, cx = x * CELL, cz = z * CELL;
    const alongX = (lab(x - 1, z) !== '.' || lab(x + 1, z) !== '.') && L === 'c', ry = alongX ? Math.PI / 2 : 0;
    kitIn(L === 'c' || L === 'd' || L === 'S' || (L === 'M' && (x + z) % 2) ? 'sol_grille' : 'sol_tole', cx, 0, cz, ry, x, z, TEINTE[L]);
    kitIn('plafond', cx, LEVE, cz, ry, x, z, TEINTE[L], 'neon');
    // Sans le courant, un plafonnier sur trois est mort.
    { const vit = courant || N.habite || ((x * 13 + z * 7) % 3 !== 0 && !(DE.mortes && sombre() < DE.mortes)); plafonniers.push({ x: cx, z: cz, zone: id, color: new THREE.Color(), vif: vit ? 1 : 0.06, d: 0, force: 0 }); }
    for (const k of [-0.12, 0.12]) dm(gTube, NEON[id], cx + (alongX ? 0 : k), 2.785 + LEVE, cz + (alongX ? k : 0), null, 1, 1, 1, 0, ry, 0, 1);
    for (let d = 0; d < 4; d++) {
      const [dx, dz] = DIRS[d], e = edge(x, z, x + dx, z + dz);
      if (e === 'ouvert') continue;
      const grp = new THREE.Group(); grp.position.set(cx + dx * CELL / 2, 0, cz + dz * CELL / 2); grp.rotation.y = WROT[d]; if (e === 'porte') ranger(grp, [x, z], [x + dx, z + dz]); else ranger(grp, [x, z]);
      const dg = new THREE.Group(); dg.position.copy(grp.position); dg.rotation.y = WROT[d]; deco.add(dg);
      if (e === 'mur') {
        const w = mesh(X.G.wall, WM[L], 0, HT / 2, 0, grp); w.visible = false; blockers.push(w);
        if (baies.has(`${x},${z},${d}`)) {
          const xs = milieuBaie[id], mil = xs.reduce((n, v) => n + v, 0) / xs.length;
          if (N.habite?.plan && !fonds.has(`${id}${d}`)) { fonds.add(`${id}${d}`); const f = new THREE.Mesh(new THREE.PlaneGeometry(70, 39), new THREE.MeshBasicMaterial({ map: cielStation(), fog: false, color: new THREE.Color(2.2, 2.2, 2.2) })); f.position.set(6, 3, -26); grp.add(f); } else if (!N.habite?.base && !N.habite?.plan) { const st = new THREE.Mesh(X.G.etoiles, starMat); st.position.set((mil - x) * CELL, HT / 2, -6); grp.add(st); } // la base a un vrai dehors (src/basePied.js)
          const gl = mesh(X.G.vitre, M.winGlass, 0, 1.65, 0, grp); gl.castShadow = false;
          kitIn('mur_baie', grp.position.x, 0, grp.position.z, WROT[d], x, z, TEINTE.P);
          continue;
        }
        const ecrit = ecrits.get(`${x},${z},${d}`), choisi = N.murs?.[`${x},${z},${d}`], pl = N.habite && MURS[L].length > 1 ? MURS[L].filter((m) => m !== 'mur_c') : MURS[L]; // chez quelqu'un, pas de plaque arrachée
        const mur = ecrit ? 'mur_d' : choisi || pl[(((x * 7 + z * 5 + d * 3) % pl.length) + pl.length) % pl.length]; kitIn(mur, grp.position.x, 0, grp.position.z, WROT[d], x, z, TEINTE[L]);
        if (ecrit) {
          const map = jeter(decalTex(ecrit.texte));
          const o = new THREE.Mesh(X.G.decal, jeter(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })));
          o.position.set(0, 1.86, 0.16); grp.add(o);
        } else WALLS.push({ L, x, z, d, dg, mur });
      } else {
        const D = DOORS[cleArete(x, z, x + dx, z + dz)];
        if (D.a[0] !== x || D.a[1] !== z) continue;
        const cache = (o) => { o.visible = false; blockers.push(o); };
        for (const px of [-1.4, 1.4]) cache(mesh(cadreGeo.cote, M.wall, px, HT / 2, 0, grp));
        cache(mesh(cadreGeo.lint, M.wall, 0, 2.3 + (HT - 2.3) / 2, 0, grp));
        for (const q of [0, Math.PI]) kitIn('cadre', grp.position.x, 0, grp.position.z, WROT[d] + q, x, z, undefined, undefined, `${x + dx},${z + dz}`);
        { const g = jeter(mergeGeometries([enseigne(lab(x + dx, z + dz)), enseigne(lab(x, z), Math.PI)])), o = new THREE.Mesh(g, panneaux.mat); o.receiveShadow = true; grp.add(o); }
        D.verrou = D.verrou && !courant;
        const bar = mesh(cadreGeo.barre, D.verrou ? M.redLed : M.amberLed, 0, 2.43, 0, grp); bar.castShadow = false;
        const feuille = (n, px) => { const h = new THREE.Group(); h.position.x = px; h.add(kit(n)); grp.add(h); const o = mesh(cadreGeo.feuille, M.metal, 0, 1.15, 0, h); o.visible = false; blockers.push(o); return h; };
        Object.assign(D, { pl: feuille('vantail_g', -0.4), pr: feuille('vantail_d', 0.4), frame: bar, mid: new THREE.Vector3(grp.position.x, 1.2, grp.position.z), open: 0, shut: false });
      }
    }
  }

  // --- Lumières : une par salle, une toutes les trois cases dans une coursive ---
  const roomCells = {}, roomLights = {}, boites = {}, centres = {};
  for (const id in zones) {
    const cs = roomCells[id] = zones[id].cases, c = zones[id].t === 'c';
    const paquets = c ? cs.reduce((l, v, i) => { if (i % 3 === 0) l.push([]); l.at(-1).push(v); return l; }, []) : [cs];
    const moy = (l) => l.reduce((a, v) => [a[0] + v[0] / l.length, a[1] + v[1] / l.length], [0, 0]);
    centres[id] = moy(cs);
    const xs = cs.map((v) => v[0]), zs = cs.map((v) => v[1]);
    boites[id] = { x0: Math.min(...xs) * CELL - 2, x1: Math.max(...xs) * CELL + 2, z0: Math.min(...zs) * CELL - 2, z1: Math.max(...zs) * CELL + 2 };
    roomLights[id] = paquets.map((l) => { const [x, z] = moy(l); return { position: new THREE.Vector3(x * CELL, 2.15, z * CELL), color: new THREE.Color(0xd0c4a4), intensity: 3, distance: 11, base: 5 }; });
  }
  let penombre = 1; // un équipage qui vit à la bougie baisse ses plafonniers
  function eclairage(power) {
    for (const id in roomLights) {
      const t = zones[id].t, th = N.habite ? { ...TH[t], on: new THREE.Color(zones[id].lampe || TH[t].on).lerp(BLANC, 0.68).getHex() } : TH[t];
      for (const l of roomLights[id]) { l.color.set(power ? th.on : th.off); l.base = power ? (t === 'c' ? 4 : 7) : t === 'c' ? 1.6 : t === 'A' ? 4.5 : t === 'S' || t === 'd' ? 2.2 : 3.6; l.distance = power ? 15 : 13; l.base *= (0.35 + 0.65 * penombre) * (zones[id].sombre ? 0.45 : 1); }
      for (const p of plafonniers) if (p.zone === id) { p.color.set(power ? th.on : th.neon); if (power) p.vif = penombre * (zones[id].sombre ? 0.25 : 1); }
      NEON[id].emissive.set(power ? th.on : th.neon); NEON[id].userData.base = (power ? 2.4 : 1.6) * (0.3 + 0.7 * penombre) * (zones[id].sombre ? 0.25 : 1);
    }
  }

  // --- Objets du plan ---
  const poser = (o, x, z, dir, off, dl, y = 0) => {
    if (dir === undefined) o.position.set(x * CELL + off[0], y, z * CELL + off[1]);
    else { const a = WROT[dir]; o.position.set(x * CELL + DIRS[dir][0] * off + dl * Math.cos(a), y, z * CELL + DIRS[dir][1] * off - dl * Math.sin(a)); o.rotation.y = a; }
    ranger(o, [x, z]); return o;
  };
  // Une plaque par casier : la même porte, mais jamais deux fois le même nom côte à côte.
  const CASIERS = TEXTES_VISIERE.casiers; let nCasier = graine % CASIERS.length, plaques = null;
  function plaque(p, x = 0) {
    if (!plaques) {
      const n = CASIERS.length, c = document.createElement('canvas'); c.width = 256; c.height = 208 * n; const g = c.getContext('2d');
      const map = jeter(new THREE.CanvasTexture(c)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      peindre(map, ['112px "Saira Stencil One"', '600 32px "Barlow Semi Condensed"'], () => CASIERS.forEach(([num, nom], i) => {
        const y = i * 208; g.fillStyle = '#23241f'; g.fillRect(0, y, 256, 208); g.strokeStyle = '#8d8268'; g.lineWidth = 5; g.strokeRect(9, y + 9, 238, 190);
        g.fillStyle = '#cfc4a6'; g.textAlign = 'center'; g.font = '112px "Saira Stencil One",Impact,sans-serif'; g.fillText(num, 128, y + 122); g.font = '600 32px "Barlow Semi Condensed",sans-serif'; g.fillText(nom, 128, y + 172, 220);
        for (let k = 0; k < 70; k++) { const a = ((k * 73 + i * 41) % 97) / 97, b = ((k * 57 + i * 29) % 89) / 89; g.fillStyle = k % 3 ? 'rgba(20,18,14,.55)' : 'rgba(150,140,115,.35)'; g.fillRect(a * 250, y + b * 204, 2 + (k * 7) % 13, 1 + k % 3); }
      }));
      const m = jeter(new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0.25 }));
      plaques = CASIERS.map((_, i) => { const q = jeter(new THREE.PlaneGeometry(0.4, 0.33)), uv = q.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / n); return new THREE.Mesh(q, m); });
    }
    const q = plaques[nCasier++ % CASIERS.length].clone(); q.position.set(x - 0.06, 1.385, 0.286); q.receiveShadow = true; p.add(q);
  }
  const hot = (pose, o, label, verb) => { o.traverse((m) => { if (m.isMesh) { m.userData.hot = pose.id; m.castShadow = m.receiveShadow = true; } }); const h = { id: pose.id, o, cell: [pose.x, pose.z], zone: lab(pose.x, pose.z), label, verb, done: false, pose }; HOT.push(h); return h; };
  // Le sas : sa commande, sur un mur libre.
  { const [sx, sz] = zones.S.cases[0], dir = [3, 0, 2, 1].find((d) => edge(sx, sz, sx + DIRS[d][0], sz + DIRS[d][1]) === 'mur');
    if (dir !== undefined) N.poses.push({ genre: 'sas', id: 'sas', x: sx, z: sz, dir, dl: 0 }); }
  const FUTS = []; let rouge = null, bande = null; // fûts de carburant : repeints en rouge, une bande claire, pour qu'on les reconnaisse
  function peindreFut(o) {
    if (!rouge) {
      rouge = new Map(); const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const g = c.getContext('2d'), map = jeter(new THREE.CanvasTexture(c)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      peindre(map, ['62px "Saira Stencil One"'], () => { g.fillStyle = '#b9ab88'; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#4a1a10'; g.fillRect(0, 0, 1024, 7); g.fillRect(0, 89, 1024, 7); g.font = '62px "Saira Stencil One",Impact,sans-serif'; g.textAlign = 'center'; for (const x of [256, 768]) g.fillText('INFLAMMABLE', x, 70, 440); for (let k = 0; k < 130; k++) { g.fillStyle = k % 3 ? 'rgba(40,18,10,.5)' : 'rgba(120,60,35,.45)'; g.fillRect((k * 73) % 1021, (k * 37) % 93, 2 + (k * 7) % 19, 1 + k % 4); } });
      bande = new THREE.Mesh(jeter(new THREE.CylinderGeometry(0.297, 0.297, 0.17, 28, 1, true)), jeter(new THREE.MeshStandardMaterial({ map, roughness: 0.7, metalness: 0.15 })));
    }
    o.traverse((m) => { if (!m.isMesh) return; if (!rouge.has(m.material)) { const q = jeter(m.material.clone()); q.color.multiply(new THREE.Color(1.25, 0.3, 0.2)); rouge.set(m.material, q); } m.material = rouge.get(m.material); });
    const b = bande.clone(); b.position.y = 0.47; o.add(b);
  }
  // Ce qu'il en reste : une brûlure au sol.
  function bruler(f) { f.o.visible = false; const t = new THREE.Mesh(X.G.taches[3], M.stain); t.position.set(f.x, 0.02, f.z); t.scale.set(3.1, 1, 3.1); t.rotation.y = f.x * 7; t.receiveShadow = true; ranger(t, f.cell); const i = obstacles.indexOf(f.obstacle); if (i >= 0) obstacles.splice(i, 1); }
  const BRANCARDS = []; // rien à y fouiller, mais on ne passe pas au travers
  for (const p of N.poses) {
    if (p.genre === 'personne') { personne(p); continue; }
    const D = OBJETS[p.genre];
    let o, nom = p.nom || D.nom, verbe = p.verbe || D.verbe;
    if (p.genre === 'sas' && N.habite) verbe = N.habite.verbeSas || TEXTES_EQUIPAGES.sas;
    if (p.genre === 'caisse') { o = kit(p.modele); if (p.modele === 'casier') { nom = 'Casier'; verbe = 'Ouvrir'; plaque(o); } if (p.scellee) { nom = 'Caisse scellée'; verbe = 'Forcer (bruyant)'; } }
    else if (D.ecran) o = props.console(jeter(screenTex(...(p.ecran || D.ecran))), jeter);
    else if (p.genre === 'cachePanneau') { o = kit('panneau'); o.rotation.order = 'YXZ'; }
    else if (p.genre === 'cacheTrappe') o = kit('trappe');
    else if (p.genre === 'cryo') o = props.cryo(jeter);
    else if (p.genre === 'moniteur') o = props.moniteur(anim, jeter);
    else if (p.genre === 'generateur') o = props.generateur(jeter);
    else o = kit(p.genre, p.genre === 'drone' ? 1.25 : 1);
    const off = p.dir === undefined ? p.libre : p.modele === 'casier' ? 1.52 : D.off;
    poser(o, p.x, p.z, p.dir, off, p.dl || 0, D.y || (p.genre === 'cacheTrappe' ? 0.005 : 0));
    if (p.genre === 'fauteuil') o.rotation.y = Math.PI;
    if (p.genre === 'brancard') { const a = o.rotation.y; BRANCARDS.push({ o, bouts: [-0.6, 0, 0.6].map((k) => [o.position.x + Math.cos(a) * k, o.position.z - Math.sin(a) * k]) }); }
    if (p.genre === 'fut') { peindreFut(o); const f = { id: p.id, o, x: o.position.x, z: o.position.z, cell: [p.x, p.z], zone: lab(p.x, p.z), saute: ouverts.has(p.id) }; o.traverse((m) => { if (m.isMesh) { m.userData.fut = f; m.castShadow = m.receiveShadow = true; } }); FUTS.push(f); }
    if (!nom) continue;
    const h = hot(p, o, nom, verbe);
    if (D.cache) { h.hidden = true; h.secretCell = [p.x, p.z]; h.what = D.cache; }
    if (p.genre === 'drone') { h.dyn = true; const ax = p.x * CELL + 0.4, az = p.z * CELL + 0.4; let a = 0; anim.push((t, dt) => { a += dt * 0.6; o.position.set(ax + Math.cos(a) * 0.9, 1.4 + Math.sin(t * 2) * 0.05, az + Math.sin(a) * 0.9); o.rotation.y = -a; }); }
    if (ouverts.has(p.id)) { h.done = true; h.hidden = false; ouvrirVisuel(h); }
  }
  // Quelqu'un de l'équipage : le corps respire, la tête suit celui qui approche. La machine de bord flotte.
  function personne(p) {
    const o = new THREE.Group(), qui = p.modele || p.qui, G = p.allure ? { nom: p.nom, allure: p.allure } : GENS[qui], ph = p.x * 3.1 + p.z; let tete, haut;
    if (G.machine) { tete = new THREE.Group(); tete.position.y = haut = 1.5; tete.add(kit('intendant', 0.37)); o.add(tete); } else {
      const B = corpsDe(THREE, kit, KP, p.allure ? p.qui : qui, G, AGRANDISSEMENT_TETE), c = B.cou, corps = B.corps; o.add(corps); tete = new THREE.Group(); tete.position.set(...c); tete.rotation.order = 'YXZ'; tete.add(B.tete); o.add(tete); haut = c[1] + 0.17;
      anim.push((t) => { const r = Math.sin(t * 1.35 + ph); corps.scale.set(1 + r * 0.004, 1 + r * 0.0022, 1 + r * 0.007); tete.position.y = c[1] * (1 + r * 0.0022); });
    }
    o.position.set(p.x * CELL + p.libre[0], 0, p.z * CELL + p.libre[1]); o.rotation.y = p.face; ranger(o, [p.x, p.z]);
    const h = hot(p, o, p.nom || G.nom, TEXTES_EQUIPAGES.verbe), deLoin = [], dePres = [];
    // De loin (art/blender/loin.mjs) : mêmes sommets, trois fois moins de triangles. Les ombres s'en contentent toujours :
    // de près, la version légère ne sert qu'à elles et n'écrit rien à l'image.
    o.traverse((m) => { if (m.isMesh && m.userData.loin) dePres.push(m); });
    for (const m of dePres) { const l = new THREE.Mesh(m.userData.loin, m.material); l.scale.copy(m.scale); l.receiveShadow = l.castShadow = true; l.raycast = () => {}; m.castShadow = false; m.parent.add(l); deLoin.push([l, m.material, OMBRE(m.material)]); }
    let loin = null; if (dePres.length) anim.push((t, dt, pos) => { const d = Math.hypot(pos.x - o.position.x, pos.z - o.position.z), v = d > (loin ? 3.1 : 3.5); if (v === loin) return; loin = v; for (const m of dePres) m.visible = !v; for (const [l, plein, ombre] of deLoin) l.material = v ? plein : ombre; }); h.ctr = new THREE.Vector3(o.position.x, haut, o.position.z); h.tete = tete; h.ecoute = false;
    let ly = 0, lx = 0;
    anim.push((t, dt, pos) => {
      const dx = pos.x - o.position.x, dz = pos.z - o.position.z, d = Math.hypot(dx, dz); let a = Math.atan2(dx, dz) - p.face; a = Math.atan2(Math.sin(a), Math.cos(a));
      const pres = d < 6.5, k = 1 - Math.exp(-dt * 3.2);
      // Trop de côté, tout le corps se tourne ; sinon la tête seule. Un léger mouvement, jamais figé.
      if (pres && (h.ecoute || Math.abs(a) > 1.1)) { p.face += a * (1 - Math.exp(-dt * 1.6)); o.rotation.y = p.face; }
      const y = (pres ? Math.max(-1, Math.min(1, a)) : Math.sin(t * 0.21 + ph) * 0.45) + Math.sin(t * 0.63 + ph * 2) * 0.035, x = (pres ? Math.max(-0.22, Math.min(0.22, -Math.atan2(1.6 - haut, Math.max(0.8, d)))) : 0.05) + Math.sin(t * 0.8 + ph) * 0.018;
      ly += (y - ly) * k; lx += (x - lx) * k; tete.rotation.set(lx, ly, Math.sin(t * 0.37 + ph) * 0.02);
      if (G.machine) tete.position.y = haut + Math.sin(t * 1.1 + ph) * 0.05;
    });
  }
  // Une seule règle pour tout le vaisseau : caisse fermée au voyant allumé = à fouiller ; couvercle
  // de travers et voyant éteint = vide (le décor, et ce qu'on a déjà ouvert).
  function couvercle(p, fixe) {
    const pose = (m, x, y, z, sx, sy, sz, rx, rz) => {
      if (fixe) return dm(gBox, m, x, y, z, p, sx, sy, sz, rx, 0, rz);
      const o = mesh(gBox, m, x, y, z, p); o.scale.set(sx, sy, sz); o.rotation.set(rx, 0, rz); return o;
    };
    pose(M.fond, 0, CAISSE.y + 0.004, 0, CAISSE.l * 0.84, 0.012, CAISSE.p * 0.8, 0, 0);
    pose(M.metal, 0, CAISSE.y + 0.2, -CAISSE.p * 0.52, CAISSE.l * 0.96, 0.045, CAISSE.p * 0.92, 1.18, 0.03);
  }
  // Ce qui a été ouvert reste ouvert.
  function ouvrirVisuel(h) {
    const o = h.o, g = h.pose.genre;
    if (o.userData.ouvert) return;
    if (g === 'caisse') {
      o.userData.ouvert = true;
      o.traverse((m) => { if (m.isMesh && m.material.name === 'temoin') m.visible = false; }); // voyant éteint
      if (h.pose.modele !== 'casier') couvercle(o, false);
    }
    if (g === 'cachePanneau') { o.rotation.z = 0.9; o.position.y = 0.4; } else if (g === 'cacheTrappe') { o.rotation.x = -1.4; o.position.z -= 0.5; }
  }

  // --- Créatures ---
  const MOBS = N.mobs.map((m, n) => creatures.ajouter(world, m, n, ENNEMIS_ABORDAGE[m.e.type].nom));

  // Ce qu'on contourne en marchant : { x, z, r, h? }. Le mur derrière un meuble arrête déjà le reste.
  const obstacles = [];
  for (const b of BRANCARDS) for (const [x, z] of b.bouts) obstacles.push({ x, z, r: 0.36 });
  for (const f of FUTS) { if (f.saute) bruler(f); else obstacles.push(f.obstacle = { x: f.x, z: f.z, r: 0.38 }); }
  for (const h of HOT) {
    const g = h.pose.genre; if (h.dyn || g.startsWith('cache')) continue;
    obstacles.push({ x: h.o.position.x, z: h.o.position.z, r: g === 'personne' ? 0.5 : g === 'generateur' ? 0.95 : g === 'caisse' ? (h.pose.modele === 'casier' ? 0.3 : 0.45) : 0.35, h });
  }

  // --- Décor au hasard, loin de ce qui se fouille et de ce qui dort ---
  {
    const V = (x, y, z) => new THREE.Vector3(x, y, z), occ = [];
    for (const b of BRANCARDS) for (const [x, z] of b.bouts) occ.push([x, z, 0.5]);
    for (const f of FUTS) occ.push([f.x, f.z, 0.7]);
    for (const h of HOT) occ.push([h.o.position.x, h.o.position.z, h.pose.genre === 'generateur' ? 1.3 : 1]);
    // Habité : ni racines, ni œufs, ni débris ; des caisses fermées, un sol tenu.
    const propre = Boolean(N.habite), VIVANT = /tendrils|eggs|cocoon/;
    for (const m of MOBS) occ.push([m.home.x, m.home.z, 0.8]);
    for (const k in DOORS) occ.push([DOORS[k].mid.x, DOORS[k].mid.z, 1.3]);
    const free = (x, z, r) => { for (const [a, b, rr] of occ) if (Math.hypot(a - x, b - z) < r + rr) return false; return true; };
    const wp = (w, lx, lz) => { const a = WROT[w.d], gx = w.dg.position.x, gz = w.dg.position.z; return [gx + lx * Math.cos(a) + lz * Math.sin(a), gz - lx * Math.sin(a) + lz * Math.cos(a)]; };
    const dk3 = (n, p, x = 0, y = 0, z = 0, sc = 1, ry = 0) => { for (const q of KP[n]) dm(q.g, q.m, x, y, z, p, sc, sc, sc, 0, ry, 0); };
    const vide = (p, x = 0, y = 0, z = 0, sc = 1, ry = 0, ouvre = true) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(sc); g.rotation.y = ry; p.add(g);
      for (const q of KP.caisse) if (q.m.name !== 'temoin') dm(q.g, q.m, 0, 0, 0, g);
      if (ouvre && !propre) couvercle(g, true);
    };
    // Chez quelqu'un : d'abord ses affaires (data/foyer.js), le reste au hasard dans ce qui reste de place.
    const chez = N.habite ? creerFoyer({ THREE, KP, M, N, graine, dm, deco, jeter, peindre, WALLS, occ, free, wp, obstacles, anim, HOT, BRANCARDS, CELL }) : null, foyer = N.habite?.id ? chez : null; world.userData.chez = chez; if (foyer) { world.userData.foyer = foyer; penombre = foyer.penombre; }
    const P = {
      crate(p) { vide(p, 0, 0, 0, 0.9 + R() * 0.2); },
      case(p) { const deux = R() < 0.5; vide(p, 0, 0, 0, 0.72, 0, !deux); if (deux) vide(p, 0.05, 0.525, 0, 0.55, 0.35); },
      barrel(p) { const n = R() < 0.5 ? 1 : 2; for (let i = 0; i < n; i++) dk3('fut', p, i * 0.66 - 0.33 * (n - 1), 0, i * 0.05, 1, R() * 6); },
      stack(p) { vide(p, 0, 0, 0, 1, 0, false); vide(p, 0.06, 0.735, 0, 0.8, (R() - 0.5) * 0.5); },
      cabinet(p) { dk3('casier', p); plaque(p); if (R() < 0.5) vide(p, 0.75, 0, 0.05, 0.6, 0.3); },
      bed(p) { if (foyer) foyer.brancard(p); else dk3('brancard', p); },
      curtain(p) { dk3('paravent', p, 0, 0, 0.45); },
      console(p) { dk3('console', p); dm(gPlaneV, M.screen, 0, 1.08, 0.045, p, 0.85, 0.53, 1, -0.5, 0, 0, 1); },
      lockers(p) { for (const x of [-0.34, 0.34]) { dk3('casier', p, x); plaque(p, x); } },
      rack(p) { for (const y of [0.5, 1.1, 1.7]) dm(gBox, M.dark, 0, y, 0, p, 1.4, 0.05, 0.4); for (const x of [-0.68, 0.68]) dm(gBox, M.metal, x, 1, 0, p, 0.04, 2, 0.4); for (let k = 0; k < 5; k++) vide(p, -0.45 + R() * 0.9, [0.525, 1.125, 1.725][k % 3], 0, 0.3 + R() * 0.12, (R() - 0.5) * 0.6, false); },
      tendrils(p) { dk3('racines', p, 0, 0, -0.3); },
      eggs(p) { dk3('grappe', p, 0, 0, 0, 1); },
      cocoon(p) { dk3('cocon', p, 0, 0, 0, 0.9 + R() * 0.25, R() * 6); },
    };
    for (const w of WALLS) {
      if (N.habite?.base) { if (N.zones[lab(w.x, w.z)].nu) continue; R = creerAlea(deriver(graine, 70, w.x, w.z, w.d)); }
      if (R() > CH[w.L] * (foyer ? 0.4 : 1)) continue;
      const pool = propre ? POOL[w.L].filter((k) => !VIVANT.test(k)) : POOL[w.L], kind = DE.vivant && R() < DE.vivant ? CHAIR[Math.floor(R() * CHAIR.length)] : pool[Math.floor(R() * pool.length)], wd = WID[kind], dp = DEP[kind] || 0;
      const lx = (R() - 0.5) * Math.max(0, 3.4 - wd), [wx, wz] = wp(w, lx, dp + 0.2);
      if (!free(wx, wz, Math.max(0.45, wd / 2))) continue;
      const pg = new THREE.Group(); pg.position.set(lx, 0, dp ? dp + 0.32 : 0.3); if (dp) pg.rotation.y = (R() - 0.5) * 0.25;
      w.dg.add(pg); P[kind](pg); occ.push([wx, wz, Math.max(0.45, wd / 2)]);
      if (kind !== 'curtain' && kind !== 'tendrils') obstacles.push({ x: wx, z: wz, r: Math.min(0.5, Math.max(0.3, wd / 2)) });
    }
    for (const id in zones) for (const [x, z] of zones[id].cases) {
      const L = zones[id].t, cx = x * CELL, cz = z * CELL, corr = L === 'c' || L === 'd';
      // Taches au sol : huile, résine, sang séché, brûlure.
      const ns = propre ? 0 : L === 'A' ? 2 : R() < 0.6 ? 1 : 0;
      for (let i = 0; i < ns; i++) {
        const q = L === 'A' ? 1 : L === 'I' || L === 'L' ? (R() < 0.5 ? 2 : 0) : [0, 0, 3, 2][Math.floor(R() * 4)], long = corr && (lab(x + 1, z) === id || lab(x - 1, z) === id), s = corr ? 0.7 + R() * 0.35 : 1 + R() * 1.6, bord = (R() < 0.5 ? -1 : 1) * (1.28 + R() * 0.12), va = (R() - 0.5) * 2.4;
        // Au milieu d'une coursive, c'est une grille : rien n'y tient, la tache reste sur le côté.
        dm(X.G.taches[q], M.stain, cx + (corr && !long ? bord : va), 0.012 + i * 0.003, cz + (corr && long ? bord : corr ? va : (R() - 0.5) * 2.4), null, s, 1, s, 0, R() * 6, 0, 1);
      }
      const nd = propre ? 0 : Math.floor(R() * 3);
      for (let i = 0; i < nd; i++) { const a = R() * 6.28, rr = 1.25 + R() * 0.5, px = cx + Math.cos(a) * rr, pz = cz + Math.sin(a) * rr; if (!free(px, pz, 0.15)) continue; const s = 0.06 + R() * 0.16; dm(gBox, R() < 0.5 ? M.dark : M.metal, px, s * 0.3, pz, null, s * (1 + R()), s * 0.6, s, 0, R() * 6, R() * 0.4); }
      // Câbles en guirlande sous le plafond.
      if (R() < (corr || L === 'M' ? 0.55 : 0.3)) {
        const ax = R() < 0.5, side = (R() < 0.5 ? -1 : 1) * (1.3 + R() * 0.4), p0 = ax ? V(cx - 2, HT - 0.1, cz + side) : V(cx + side, HT - 0.1, cz - 2), p2 = ax ? V(cx + 2, HT - 0.1, cz + side + (R() - 0.5) * 0.6) : V(cx + side + (R() - 0.5) * 0.6, HT - 0.1, cz + 2);
        const mid = p0.clone().lerp(p2, 0.5); mid.y -= 0.35 + R() * 0.6;
        dm(jeter(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, mid, p2), 16, 0.022, 5, false)), R() < 0.3 ? M.cableY : M.cable, 0, 0, 0, null, 1, 1, 1, 0, 0, 0, 1);
      }
      // Câbles arrachés (certains se balancent et crachent des étincelles), filaments dans les soutes.
      if (!propre && (corr || L === 'A' || L === 'M' || L === 'S') && R() < (L === 'A' ? 0.7 : 0.35)) {
        const ox = (R() < 0.5 ? -1 : 1) * (1.15 + R() * 0.5), oz = (R() < 0.5 ? -1 : 1) * (1.15 + R() * 0.5), len = 0.7 + R() * (L === 'A' ? 1.6 : 1.1);
        const pts = [V(0, 0, 0), V((R() - 0.5) * 0.15, -len * 0.4, (R() - 0.5) * 0.15), V((R() - 0.5) * 0.3, -len * 0.8, (R() - 0.5) * 0.3), V((R() - 0.5) * 0.35, -len, (R() - 0.5) * 0.35)];
        const g = jeter(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, L === 'A' ? 0.03 : 0.02, 5, false));
        if (L !== 'A' && swing.length < 6) {
          const sg = new THREE.Group(); sg.position.set(cx + ox, HT - 0.05 + LEVE, cz + oz); ranger(sg, [x, z]);
          const m1 = new THREE.Mesh(g, M.cable); m1.castShadow = true; sg.add(m1);
          const tip = new THREE.Mesh(gCylU, M.copper); tip.scale.set(0.014, 0.09, 0.014); tip.position.copy(pts[3]); sg.add(tip);
          swing.push({ sg, ph: R() * 6, tip, cd: R() * 4 });
        } else dm(g, L === 'A' ? M.org : M.cable, cx + ox, HT - 0.05 + LEVE, cz + oz, null, 1, 1, 1, 0, 0, 0, 1);
      }
    }
    world.userData.destin = { id: destin, poses: garnir({ THREE, KP, destin, graine, dm, deco, jeter, WALLS, occ, free, obstacles, zones, portes: DOORS, anim, emit, CELL, HT }) };
  }
  const tmp = new THREE.Vector3();
  anim.push((t, dt, pos) => {
    for (const s of swing) {
      s.sg.rotation.x = Math.sin(t * 0.7 + s.ph) * 0.07; s.sg.rotation.z = Math.cos(t * 0.53 + s.ph * 1.3) * 0.06;
      s.cd -= dt;
      if (s.cd <= 0) { s.cd = 2.5 + Math.random() * 6; s.tip.getWorldPosition(tmp); const d = tmp.distanceTo(pos); if (d < 16) emit(tmp.x, tmp.y, tmp.z, 12, 0xffb050, 1.8, 0.55, -7, 1.2); if (d < 6) SFX.buzz(); }
    }
  });
  bakeDeco(); lotsInit(); eclairage(courant || Boolean(N.habite));

  return {
    world, blockers, HOT, MOBS, FUTS, bruler, anim, roomCells, roomLights, boites, centres, NEON, FOGC, plafonniers, lotsMaj, ranger, atteint, eclairage, ouvrirVisuel, obstacles, brancards: BRANCARDS,
    retablir() { for (const k in DOORS) if (DOORS[k].verrou) { DOORS[k].verrou = false; DOORS[k].frame.material = M.amberLed; } eclairage(true); },
    liberer() { world.removeFromParent(); for (const o of corbeille) o.dispose?.(); world.clear(); },
  };
}
