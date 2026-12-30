// Poste de pilotage : les familles de l'essaim vues de près depuis la tourelle.
// Modèles : art/blender/decor/nuee.py (essaim, ombres), nuee_autres.py (squatteurs, abyssaux).
//
// const N = creerNuee(A, racine, { essaim, garde }, espece) ; A : visiere.atelier ; nombres : combien à l'écran au plus.
// await N.pret() ; N.debut() ; N.poser(e, quaternion, t, dt) pour chacun ; N.fin(dt) : cache les autres, fait dériver les morts ; N.liberer().
// N.mourir(e) : son corps se disloque et s'éloigne ; N.vider() : plus rien à l'écran (nouvelle partie).
// e (src/cockpitTourelle.js) : p, garde, etat ('passe' : il attaque), phase, flash. Le quaternion place +z devant.
// Chaque famille a sa façon de bouger : un geste part de l'épaule et gagne le bout du membre avec du retard.

import { creerArticule } from './visiereArticule.js';
import { creerGrain } from './visiereGrain.js';

const { sin, cos } = Math, MORT = 5, EN_PLUS = { essaim: 4, garde: 2 }; // secondes de dérive ; corps en réserve pour les morts
const AILE = [[0, 0, 0], [0.42, -0.13, 0.1], [1.02, -0.06, 0.04], [1.3, 0.16, -0.05]], QUEUE = [[0, 0, 0], [0, 0.26, 0], [0, 0.54, -0.02], [0, 1.1, 0]];

// Dans le vide, tout ce qui n'est pas au soleil est noir : un liseré détache la silhouette, et plus elle est loin,
// plus elle luit : on doit toujours savoir où tirer. fr : le bord ; loin : 0 de près, 1 au-delà de 200 m.
const chair = (bord, fond) => `totalEmissiveRadiance += (vec3(${bord}) + diffuseColor.rgb * 1.1) * pow(fr, 2.6) * .55 + diffuseColor.rgb * .10 + (vec3(${fond}) + diffuseColor.rgb * 2.2) * loin * (.30 + .75 * pow(fr, 2.6));`;
const ailee = {
  fichier: 'nuee', corps: 'nu_corps', gros: 'nu_garde', taille: { essaim: 6.2, garde: 7.8 }, k: 1.25, canons: [0.3, -0.12, 0.3], vit: [5.2, 3.1],
  membres: [{ piece: 'nu_aile', os: AILE, flou: 0.13, x: [0.2, 0.32], y: 0.03, z: 0.04 }], queue: { piece: 'nu_queue', os: QUEUE, flou: 0.09, z: -0.51 },
  // Un battement ; en piqué, les ailes se tendent vers l'arrière et la faux passe devant.
  membre(m, p, b, s, mal) { const amp = 0.62 - 0.34 * b.pique, [coude, poignet] = m.os; m.a.rotation.set(0, s * (0.10 + b.pique * 0.22), s * (sin(p) * amp + 0.10 + mal)); coude.rotation.z = sin(p - 0.75) * amp * 0.75 + 0.05; poignet.rotation.z = sin(p - 1.5) * amp * 0.8; poignet.rotation.y = -0.25 * b.pique; },
  traine(b, p, mal) { b.q.rotation.x = sin(p * 0.5) * 0.12 - 0.10; b.queue.forEach((o, i) => { o.rotation.x = sin(p * 0.5 - (i + 1) * 0.8) * 0.24 - b.pique * 0.10; o.rotation.y = cos(p * 0.37 - i * 0.9) * 0.24 + mal; }); },
  saut: (p, b) => sin(p) * -0.12 * (0.62 - 0.34 * b.pique),
};
const FAMILLES = {
  essaim: { ...ailee, env: 1.7, oeil: 0xff5a1c, lueur: chair('.30, .13, .06', '.62, .24, .08') },
  ombres: { ...ailee, env: 0.25, teinte: [0.1, 0.09, 0.1], oeil: 0xff2408, lueur: 'totalEmissiveRadiance += vec3(.95, .13, .035) * pow(fr, 3.4) * (.6 + 1.5 * loin) + vec3(.10, .014, .005) * loin;' },
  // Une maison de tôle portée par six pattes : elles rament deux à deux ; pour saisir, tout s'ouvre vers l'avant.
  squatteurs: {
    fichier: 'squatteurs', corps: 'sq_corps', gros: 'sq_garde', taille: { essaim: 5.6, garde: 6.6 }, k: 1.22, env: 1.3, oeil: 0xff8a20, eclat: 3, lueur: chair('.28, .15, .06', '.60, .30, .09'), vit: [4.4, 2.9],
    membres: [[0.2, 34], [-0.04, -2], [-0.28, -36]].map(([z, cap], i) => ({ piece: 'sq_patte', os: [[0, 0, 0], [0.4, -0.04, 0.24], [0.84, 0, -0.04], [1.1, 0.05, -0.52]], flou: 0.05, x: [0.24, 0.3], y: -0.02, z, cap: cap * Math.PI / 180, i })),
    queue: { piece: 'sq_cables', os: [[0, 0, 0], [0, 0.3, 0], [0, 0.65, 0], [0, 1.3, 0]], flou: 0.14, z: -0.44 },
    membre(m, p, b, s, mal) {
      const i = m.d.i, q = p + i * 1.05 + (s > 0 ? Math.PI * 0.5 : 0), rame = 1 - 0.75 * b.pique, [genou, pied] = m.os, ouvre = b.pique * (i === 0 ? 1 : i === 1 ? 0.55 : 0.1);
      m.a.rotation.set(0, -s * (m.d.cap + sin(q) * 0.42 * rame + ouvre * 0.55), s * (cos(q) * 0.24 * rame + 0.08 + ouvre * 0.5 + mal)); genou.rotation.z = sin(q - 0.8) * 0.3 * rame + ouvre * 0.45; pied.rotation.z = sin(q - 1.5) * 0.35 * rame + ouvre * 0.5;
    },
    traine(b, p, mal) { b.queue.forEach((o, i) => { o.rotation.x = sin(p * 0.41 - (i + 1) * 0.9) * 0.26; o.rotation.y = cos(p * 0.31 - i * 1.1) * 0.3 + mal; }); },
    saut: (p) => sin(p * 2) * 0.02,
  },
  // Un poisson des grands fonds : tout ondule, lentement ; la lampe pend devant la gueule, et elle s'emballe quand il fond sur nous.
  abyssaux: {
    fichier: 'abyssaux', corps: 'ab_corps', gros: 'ab_garde', taille: { essaim: 6, garde: 6.8 }, k: 1.3, env: 1.5, oeil: 0xbfeaff, eclat: 3.5, lueur: chair('.05, .19, .22', '.10, .42, .50'), vit: [3.4, 2.3], lampe: [0x9fe0f0, 0x5fc8e0],
    membres: [{ z: 0.12, cap: 0, e: 1 }, { z: -0.3, cap: -0.38, e: 0.6 }].map((d, i) => ({ piece: 'ab_nageoire', os: [[0, 0, 0], [0.38, 0.12, 0], [0.74, 0.26, 0], [1.15, 0.4, 0]], flou: 0.16, x: [0.17, 0.22], y: -0.02, i, ...d })),
    queue: { piece: 'ab_queue', os: [[0, 0, 0], [0, 0.36, 0], [0, 0.74, 0], [0, 1.4, 0]], flou: 0.13, z: -0.55 },
    membre(m, p, b, s, mal) { const q = p - m.d.i * 0.9, amp = 0.42 - 0.2 * b.pique, [k1, k2] = m.os; m.a.rotation.set(sin(q - 0.6) * 0.16, -s * (m.d.cap - b.pique * 0.35), s * (sin(q) * amp + mal)); k1.rotation.z = sin(q - 0.9) * amp * 0.8; k2.rotation.z = sin(q - 1.8) * amp; },
    traine(b, p, mal) { b.q.rotation.y = sin(p * 0.9) * 0.16; b.queue.forEach((o, i) => { o.rotation.y = sin(p * 0.9 - (i + 1) * 0.95) * 0.34 + mal; }); b.corps.rotation.y = sin(p * 0.9 + 0.7) * -0.07;
      if (b.tige) { b.tige[0].rotation.set(sin(p * 0.5) * 0.12, 0, cos(p * 0.37) * 0.16); b.tige[1].rotation.set(sin(p * 0.5 - 0.8) * 0.2, 0, cos(p * 0.37 - 0.7) * 0.2); b.halo.material.opacity = 0.17 + 0.04 * sin(p * 0.7) + b.pique * (0.12 + 0.09 * sin(p * 6)); } },
    saut: (p) => sin(p) * -0.05,
  },
};

export function creerNuee(A, racine, nombres, espece = 'essaim') {
  const { THREE, KM } = A, F = FAMILLES[espece] || FAMILLES.essaim, articuler = creerArticule(THREE), betes = { essaim: [], garde: [] }, corps = new Map(); let peau = null, oeil = null, ampoule = null, tour = 0; const halos = [], eteints = new Map(); let temoin = null; const va = new THREE.Vector3(), hasard = (a, b) => a + Math.random() * (b - a);
  function matieres() {
    const base = KM[F.fichier]; peau = base.clone(); creerGrain(THREE)(peau, { maille: 11, force: 0.5 }); peau.envMapIntensity = F.env; if (F.teinte) peau.color.setRGB(...F.teinte); const avant = peau.onBeforeCompile;
    // Le soleil rasant brûlait en blanc sur les membranes mouillées : son reflet est plafonné.
    peau.onBeforeCompile = (sh) => { avant(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.directSpecular *= min(1., .7 / max(max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.g), .001));\n#include <aomap_fragment>')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ float fr = 1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), loin = smoothstep(55., 210., length(vViewPosition)); ${F.lueur} }`); };
    peau.customProgramCacheKey = () => `nuee-${espece}`; oeil = KM.oeil.clone(); oeil.emissive.set(F.oeil); oeil.emissiveIntensity = F.eclat || 7; if (F.lampe) { ampoule = oeil.clone(); ampoule.emissive.set(F.lampe[0]); ampoule.emissiveIntensity = 4.5; }
    // Mort : la même peau, charbonneuse, sans le liseré qui dit où tirer ; les yeux s'éteignent.
    const m = base.clone(); creerGrain(THREE)(m, { maille: 11, force: 0.5, lisere: 0.12 }); m.color.setRGB(0.42, 0.36, 0.33); if (F.teinte) m.color.setRGB(...F.teinte); eteints.set(peau, m); for (const x of [oeil, ampoule]) if (x) { const n = x.clone(); n.emissiveIntensity = 0.04; eteints.set(x, n); }
  }
  function faire(sorte) {
    const g = new THREE.Group(), gros = sorte === 'garde' ? 1 : 0, k = gros ? F.k : 1, Mb = KM[F.fichier];
    const K = (nom, p, e = 0.4) => { const o = A.kit(nom, e); for (const m of o.children) m.material = m.material === KM.oeil ? oeil : m.material === Mb ? peau : m.material; p.add(o); return o; };
    const Gr = (p, x, y, z, e = 1) => { const o = new THREE.Group(); o.position.set(x, y, z); o.scale.setScalar(e); p.add(o); return o; };
    const b = { g, corps: K(gros ? F.gros : F.corps, g), membres: [], pique: 0, n: Math.random() * 6 };
    for (const d of F.membres) for (const s of [-1, 1]) { const a = Gr(g, s * d.x[gros], d.y, d.z * (gros ? F.k : 1), k * (d.e || 1)); a.scale.x *= s; b.membres.push({ a, d, s, os: articuler(K(d.piece, a), d.os, { flou: d.flou }) }); }
    b.q = Gr(g, 0, 0.03, F.queue.z * (gros && F.fichier !== 'nuee' ? F.k : 1), k); b.queue = articuler(K(F.queue.piece, b.q), F.queue.os, { flou: F.queue.flou });
    if (gros && F.canons) for (const s of [-1, 1]) { const [x, y, z] = F.canons; K('sn_canon', Gr(g, s * x, y, z)); }
    if (F.lampe) {
      const t = Gr(g, 0, 0.24 * k, 0.52 * k, k), P = [[0, 0, 0], [0, -0.05, 0.22], [0, -0.24, 0.4], [0, -0.71, 0.175]]; b.tige = articuler(K('ab_lampe', t), P, { flou: 0.05 }); const bout = b.tige[1].children.find((o) => o.isBone) || b.tige[1]; // l'ampoule suit le dernier os, dans son échelle à lui
      const L = K('ab_ampoule', bout, 1); L.position.set(0, (0.175 - 0.4) * 2.5, (0.71 - 0.24) * 2.5); for (const m of L.children) m.material = ampoule;
      b.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: A.T.glow, color: F.lampe[1], transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); b.halo.scale.setScalar(2.4); L.add(b.halo); halos.push(b.halo.material);
    }
    b.parts = [...b.membres.map((m) => m.a), b.q, ...(b.tige ? [b.tige[0].parent.parent.parent] : [])].map((o) => ({ o, p0: o.position.clone(), v: new THREE.Vector3(), w: new THREE.Vector3(), part: false }));
    g.traverse((o) => { if (o.isMesh && [peau, oeil, ampoule].includes(o.material)) (b.vives ||= []).push([o, o.material]); });
    g.scale.setScalar(F.taille[sorte]); g.visible = false; racine.add(g); return b;
  }
  // Un corps par ennemi, le même jusqu'au bout. S'il n'en reste pas de libre, le plus vieux mort rend le sien.
  function prendre(e, sorte) {
    const L = betes[sorte]; let b = L.find((x) => !x.qui && !x.mort); if (!b) { b = L.filter((x) => x.mort).sort((x, y) => y.mort.t - x.mort.t)[0]; if (!b) return null; rendre(b); }
    b.qui = e; b.pique = 0; corps.set(e, b); return b;
  }
  function rendre(b) {
    if (b.qui) corps.delete(b.qui); b.qui = null; b.g.visible = false; if (!b.mort) return; b.mort = null; b.g.scale.setScalar(b.g.userData.taille);
    for (const x of b.parts) { x.o.position.copy(x.p0); x.o.rotation.set(0, 0, 0); } for (const [o, m] of b.vives) o.material = m; if (b.halo) b.halo.visible = true;
  }
  function deriver(b, dt) {
    const M = b.mort; M.t += dt; if (M.t > MORT) { rendre(b); return; }
    b.g.position.addScaledVector(M.v, dt); b.g.rotateOnAxis(M.axe, M.w * dt);
    for (const x of b.parts) if (x.part) { x.o.position.addScaledVector(x.v, dt); x.o.rotation.x += x.w.x * dt; x.o.rotation.y += x.w.y * dt; x.o.rotation.z += x.w.z * dt; }
    const k = Math.min(1, dt * 0.9); for (const m of b.membres) for (const o of m.os) o.rotation.z += (-0.75 - o.rotation.z) * k; // ce qui tient encore se recroqueville
    if (M.t > MORT - 0.8) b.g.scale.setScalar(b.g.userData.taille * Math.max(0.001, (MORT - M.t) / 0.8));
  }
  return {
    async pret() { if (!A.KP[F.corps]) await A.pieces(F.fichier); if (!peau) matieres(); for (const s in betes) while (betes[s].length < nombres[s] + EN_PLUS[s]) { const b = faire(s); b.g.userData.taille = F.taille[s]; betes[s].push(b); }
      // Un mort caché, pour que sa peau soit prête avant le combat : sinon l'image se figeait à la première bête abattue.
      if (!temoin) { temoin = faire('essaim'); for (const [o, m] of temoin.vives) o.material = eteints.get(m); } },
    debut() { tour++; },
    poser(e, quat, t, dt) {
      const sorte = e.garde ? 'garde' : 'essaim', b = corps.get(e) || prendre(e, sorte); if (!b) return; b.tour = tour; b.g.visible = true; b.g.position.copy(e.p); b.g.quaternion.copy(quat);
      b.pique += ((e.etat === 'passe' ? 1 : 0) - b.pique) * Math.min(1, dt * 2.2); const p = t * F.vit[e.garde ? 1 : 0] + e.phase * 6.28 + b.n, mal = e.flash * sin(t * 60) * 0.35;
      for (const m of b.membres) F.membre(m, p, b, m.s, mal); F.traine(b, p, mal); b.g.position.y += F.saut(p, b) * F.taille[sorte];
    },
    fin(dt = 0) { for (const s in betes) for (const b of betes[s]) if (b.mort) deriver(b, dt); else if (b.qui && b.tour !== tour) rendre(b); },
    mourir(e) {
      const b = corps.get(e); if (!b) return; corps.delete(e); b.qui = null; b.mort = { t: 0, v: e.v.clone().multiplyScalar(0.45), axe: new THREE.Vector3(hasard(-1, 1), hasard(-1, 1), hasard(-1, 1)).normalize(), w: hasard(0.8, 2.6) };
      for (const [o, m] of b.vives) o.material = eteints.get(m); if (b.halo) b.halo.visible = false;
      // Une bonne moitié des membres s'arrache, chacun de son côté ; toujours au moins un.
      const sur = Math.floor(Math.random() * b.parts.length); b.parts.forEach((x, i) => { x.part = i === sur || Math.random() < 0.55; if (!x.part) return; va.copy(x.p0).add(x.o.position).setY(hasard(-0.3, 0.5)).normalize(); x.v.copy(va).multiplyScalar(hasard(0.5, 1.5)); x.w.set(hasard(-2.5, 2.5), hasard(-2.5, 2.5), hasard(-2.5, 2.5)); });
    },
    get morts() { return Object.values(betes).flat().filter((b) => b.mort).length; },
    vider() { for (const s in betes) for (const b of betes[s]) rendre(b); },
    liberer() { articuler.liberer(); for (const s in betes) for (const b of betes[s]) b.g.removeFromParent(); temoin?.g.removeFromParent(); peau?.dispose(); oeil?.dispose(); ampoule?.dispose(); for (const m of eteints.values()) m.dispose(); for (const m of halos) m.dispose(); },
  };
}
