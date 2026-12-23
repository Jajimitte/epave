// Modèles 3D des vaisseaux du joueur, faits en code, en tôle usée (refonte visuelle du 23 déc. :
// « moins poli, plus de détail » ; matières et petites pièces dans tolerie.js), une silhouette
// propre à chacun.
//
// - construireVaisseau(id, O) -> Group (nez vers +x) pour 'canonniere', 'cargo', 'intercepteur',
//   'minier', 'epave' ; O = outils d'objets3d.js { THREE, plaque, boite, cylindreX, glow, fondre, mv,
//   m, matiereMetal, uvModele }. userData : corps (Group incliné en virage), moteurs (sprites des
//   flammes), feux [{ sprite, base, rythme }], cabine, tourelle (Group qui pivote en y),
//   bouches (bouts des canons dans le repère du corps, la dernière = tourelle, dans le repère
//   de la tourelle), rayon ; en plus : montures (un Group par emplacement d'arme, ses enfants
//   sont les canons ; le hangar les cache pour montrer une autre arme), tourne
//   [{ objet, axe, vitesse }] (pièces qui tournent : foreuse du minier, anneau de l'épave).
// - REPERES[id] : où le hangar pose ses repères verts quand on désigne un module (moteurs,
//   radar, scanner, soute, bouclier), dans le repère du corps.
//
// Rien n'est créé à chaque image. Les pièces fixes sont fondues par matériau (O.fondre), sauf
// les montures, la tourelle et ce qui tourne.

import { amalgamer } from './couches.js';
import { creerAlea } from './alea.js';
import { creerTolerie } from './tolerie.js';

export const REPERES = {
  canonniere: {
    moteurs: [[-3.2, 0.25, -2.5, 1.35], [-3.2, 0.25, 2.5, 1.35], [-5.4, 0.25, -2.5, 1.35], [-5.4, 0.25, 2.5, 1.35]],
    radar: [[-4, 2.25, -0.55, 0.7], [-4, 2.25, -0.55, 1.2]],
    scanner: 7.1,
    soute: [[-0.6, 0.95, -1.55, 1.1], [-0.6, 0.95, 1.55, 1.1], [0.3, -1.0, 0, 1.6]],
    bouclier: [8.6, 3.4, 7.6, 0.6],
  },
  cargo: {
    moteurs: [[-8.0, 0.1, -1.3, 1.45], [-8.0, 0.1, 1.2, 1.45], [-6.6, 0.1, 3, 0.95], [-6.9, 0.1, -3.2, 0.95]],
    radar: [[-3.2, 2.6, -0.7, 0.9], [-3.2, 2.6, -0.7, 1.4]],
    scanner: 5.8,
    soute: [[-3.7, 1.2, -3.4, 1.4], [-1.2, 1.2, -3.4, 1.4], [1.2, 1.2, -3.4, 1.4]],
    bouclier: [9.6, 4, 7, -0.8],
  },
  intercepteur: {
    moteurs: [[-5.4, 0.2, 0, 1.25], [-4.6, 0.1, -1.45, 0.7], [-4.6, 0.1, 1.45, 0.7]],
    radar: [[-2.6, 1.5, 0, 0.6], [-2.6, 1.5, 0, 1.0]],
    scanner: 8.8,
    soute: [[-1.2, 0.3, -1.2, 0.8], [-1.2, 0.3, 1.2, 0.8]],
    bouclier: [9.6, 2.6, 6.6, 1.2],
  },
  minier: {
    moteurs: [[-6.4, 0.3, -1.7, 1.2], [-6.4, 0.3, 1.7, 1.2]],
    radar: [[-3.4, 3.3, 0.6, 0.6], [-3.4, 3.3, 0.6, 1.0]],
    scanner: 10.4,
    soute: [[0.4, 1.2, -3.1, 1.4], [0.4, 1.2, 3.1, 1.4]],
    bouclier: [11, 3.8, 8.4, 1.4],
  },
  epave: {
    moteurs: [[-8.4, 0.1, -1.25, 1.2], [-8.4, 0.1, 1.25, 1.2]],
    radar: [[-3.6, 2.05, 0, 0.9], [-3.6, 2.05, 0, 1.4]],
    scanner: 7,
    soute: [[-4, 0.9, 0, 1.6], [-1.4, 0.9, 0, 1.6]],
    bouclier: [10.6, 3.6, 7.2, -0.8],
  },
};

// Matériaux et textures propres aux nouveaux modèles : créés une fois par jeu d'outils.
const caches = new WeakMap();
function materiaux(O) {
  if (caches.has(O.glow)) return caches.get(O.glow);
  const { THREE } = O;
  const mats = {
    froid: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.6, 2.6) }),
    froidBague: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.9, 3.2) }),
    roche: new THREE.MeshStandardMaterial({ color: 0x5a4636, metalness: 0.1, roughness: 0.95, flatShading: true }),
    minerai: new THREE.MeshStandardMaterial({ color: 0xc8642c, metalness: 0.5, roughness: 0.4, emissive: 0x3a1200, emissiveIntensity: 0.6, flatShading: true }),
    foret: new THREE.MeshStandardMaterial({ color: 0x8a9096, metalness: 0.9, roughness: 0.3 }),
  };
  caches.set(O.glow, mats);
  return mats;
}

export function construireVaisseau(id, O) {
  const { THREE, cylindreX, glow, fondre, m } = O;
  const X = materiaux(O);
  const T = creerTolerie(O);
  const { M, P, B, C, tuyau, details, plaie } = T;
  // Matières et outils des anciens plans (intercepteur, minier), en tôle usée.
  const mv = { coque: M.a, pont: M.noir, verre: M.verre, livree: M.livree, bague: O.mv.bague };
  const plaque = P, boite = B;
  const g = new THREE.Group();
  const corps = new THREE.Group();
  g.add(corps);
  const moteurs = [], feux = [], bouches = [], montures = [], tourne = [];

  // --- Pièces communes --------------------------------------------------------------------
  // Moteur à nu : tuyère striée, bagues dépareillées, conduites de carburant, flamme.
  function moteur(x, y, z, r, l, { froid = false, flamme = 3.2 } = {}) {
    const c = x + l * 0.62;
    corps.add(C(r * 0.7, r * 0.82, l, M.noir, c, y, z), C(r * 1.05, r * 0.8, l * 0.32, M.b, c - l * 0.45, y, z, 18));
    for (let i = 0; i < 5; i++) corps.add(C(r * 0.9, r * 0.9, 0.12, i % 2 ? M.c : M.a, c - l * 0.2 + i * l * 0.16, y, z, 18));
    for (let i = 0; i < 5; i++) { const a = i * 1.25; corps.add(C(0.07, 0.07, l * 0.9, i % 2 ? M.cuivre : M.noir, c + 0.1, y + Math.cos(a) * r * 0.95, z + Math.sin(a) * r * 0.95, 6)); }
    corps.add(cylindreX(r * 1.06, r * 1.06, 0.12, froid ? X.froidBague : mv.bague, x + 0.05, y, z));
    const tuy = new THREE.Mesh(new THREE.CircleGeometry(r * 0.8, 16), m.tuyere);
    tuy.rotation.y = -Math.PI / 2; tuy.position.set(x - 0.05, y, z); corps.add(tuy);
    const fl = glow(froid ? 0x8fd0ff : 0xffa860, flamme * r, 0.8); fl.position.set(x - 0.7 * r, y, z); corps.add(fl);
    moteurs.push(fl);
  }
  // Emplacement d'arme : un Group au pied du canon (repère du corps), ses canons dedans.
  function monture(x, y, z, { double = false, long = 3.4 } = {}) {
    const mo = new THREE.Group();
    mo.position.set(x, y, z);
    mo.add(B(1.5, 0.55, double ? 1.2 : 0.7, M.noir, -0.6, 0, 0));
    for (const dz of double ? [-0.32, 0.32] : [0]) {
      mo.add(C(0.15, 0.19, long, M.b, long / 2 - 0.4, 0, dz, 8), C(0.24, 0.24, 0.45, M.noir, long - 0.5, 0, dz, 8));
      for (let i = 0; i < 4; i++) mo.add(C(0.23, 0.23, 0.07, M.c, 0.5 + i * 0.25, 0, dz, 8)); // ailettes
      bouches.push(new THREE.Vector3(x + long - 0.3, y, z + dz));
    }
    fondre(mo);
    corps.add(mo);
    montures.push(mo);
    return mo;
  }
  function feu(x, y, z, vert) {
    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), vert ? m.vert : m.rouge);
    nav.position.set(x, y, z); corps.add(nav);
    const halo = glow(vert ? 0x40ff60 : 0xff3030, 2.2, 0.9); halo.position.copy(nav.position); corps.add(halo);
    feux.push({ sprite: halo, base: 0.9, rythme: 0 });
  }
  function poupe(x, y, z) {
    const p = glow(0xffffff, 2.4, 0); p.position.set(x, y, z); corps.add(p);
    feux.push({ sprite: p, base: 1, rythme: 1 });
  }
  // Tourelle dorsale : socle, tête, deux tubes ; bouche dans son repère.
  function tourelle(x, y, z = 0, echelle = 1) {
    const t = new THREE.Group();
    t.position.set(x, y, z);
    t.scale.setScalar(echelle);
    const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.38, 12), M.noir);
    t.add(socle, B(1.5, 0.58, 1.15, M.a, 0.1, 0.44, 0), B(0.9, 0.35, 0.45, M.c, -0.5, 0.5, 0.68), B(0.5, 0.08, 1.02, M.livree, -0.25, 0.75, 0), B(0.5, 0.2, 0.3, M.noir, 0.5, 0.8, -0.3));
    for (const s of [-1, 1]) t.add(C(0.1, 0.12, 1.9, M.noir, 1.35, 0.45, s * 0.24, 8), C(0.17, 0.17, 0.32, M.b, 2.15, 0.45, s * 0.24, 8));
    fondre(t);
    corps.add(t);
    return t;
  }
  const lampe = (x, y, z, t = 1.4, c = 0xffc070, op = 0.85) => { const l = glow(c, t, op); l.position.set(x, y, z); corps.add(l); return l; };
  const verriere = (pts, y, h = 0.3) => { const v = plaque(pts, h, mv.verre, y, 0.1); corps.add(v); return v; };
  const ajouter = (...o) => { corps.add(...o); return o[0]; };
  const sym = (fn) => { for (const s of [-1, 1]) fn(s); };

  let cabine = null, tour = null, rayon = 8;

  if (id === 'canonniere') {
    // Canonnière : vingt ans de service. Tôles dépareillées, coque ouverte, tuyaux à nu, un bord
    // d'aile arraché, un ballot sanglé sur le dos.
    const al = creerAlea(11);
    ajouter(P([[-5, -1.5], [-1.5, -2.1], [3, -1.35], [6.3, -0.25], [6.3, 0.25], [3, 1.35], [-1.5, 2.1], [-5, 1.5]], 1.2, M.b, -0.6, 0.2));
    ajouter(P([[4.7, -0.75], [6.9, -0.2], [6.9, 0.2], [4.7, 0.75]], 1.0, M.livree, -0.45, 0.2));
    ajouter(P([[-4.4, -1], [1.2, -0.85], [3.6, -0.2], [3.6, 0.2], [1.2, 0.85], [-4.4, 1]], 0.55, M.noir, 0.72, 0.14));
    cabine = ajouter(P([[1.3, -0.52], [2.8, -0.42], [3.5, 0], [2.8, 0.42], [1.3, 0.52]], 0.4, M.verre, 1.35, 0.1));
    for (const x of [1.35, 2.1, 2.85]) ajouter(B(0.1, 0.5, 1.08 - (x - 1.3) * 0.25, M.a, x, 1.6, 0));   // montants de verrière
    ajouter(B(2.4, 0.1, 0.12, M.a, 2.1, 1.86, 0)); ajouter(B(8, 0.5, 0.9, M.noir, 0, -1, 0));
    // Plaques posées par-dessus, chacune d'une autre épave.
    for (const [w, d, x, z, r, mat] of [[1.9, 1.0, 2.5, -0.95, 0.35, M.a], [1.5, 0.8, 4.1, 0.5, -0.3, M.c], [1.8, 1.1, -3.6, 1.2, 0.06, M.c], [1.3, 0.9, -0.3, 1.65, -0.1, M.a], [1.2, 0.7, -1.8, -1.75, 0.1, M.livree]]) ajouter(B(w, 0.12, d, mat, x, 0.86, z, r));
    plaie(corps, 0.4, 0.88, -1.45, 1.9, 0.75);
    for (const s of [-1, 1]) {
      ajouter(P([[-3.6, s * 1.6], [1.4, s * 1.6], [-1.3, s * 5.3], [-4.2, s * 5.8]], 0.36, s > 0 ? M.a : M.b, -0.25, 0.12));
      ajouter(B(3.6, 0.16, 0.24, M.noir, -1.2, 0.2, s * 3.2, s * 0.94)); ajouter(B(2.4, 0.12, 0.2, M.c, -2.9, 0.18, s * 3.9, s * 0.1));
      for (let i = 0; i < 3; i++) ajouter(B(0.9, 0.08, 0.5, [M.c, M.b, M.a][i], -2.9 + i * 0.85, 0.2, s * (4.9 - i * 0.9), s * 0.5)); // volets
      ajouter(P([[-1.7, s * 5], [-1.3, s * 5.4], [-4.3, s * 5.9], [-4.4, s * 5.4]], 0.45, M.livree, -0.28, 0.08));
      details(corps, al, 13, [-3, 0.2], s > 0 ? [1.9, 4] : [-4, -1.9], 0.24, 0.8);
      moteur(-6.50, 0.25, s * 2.5, 1, 4.2);
      ajouter(tuyau([[1.8, 0.75, s * 1.35], [0.4, 1.15, s * 1.3], [-1.4, 1.1, s * 1.5], [-2.7, 0.9, s * 2.2]], 0.12, M.cuivre));
      ajouter(tuyau([[1.2, 0.75, s * 1.55], [-0.4, 1.05, s * 1.6], [-1.9, 0.8, s * 2.1]], 0.08, M.cable));
      lampe(4.4, 0.55, s * 0.85, 1.3); feu(-3.4, 0.3, s * 6, s > 0);
    }
    // Aile droite : un bord arraché.
    ajouter(B(1.3, 0.1, 0.12, M.noir, -0.8, -0.05, 4.6, 0.3)); ajouter(B(1.1, 0.1, 0.1, M.noir, -0.9, -0.05, 4.95, 0.5));
    details(corps, al, 26, [-4.2, 1], [-0.85, 0.85], 1.38, 0.8); details(corps, al, 10, [2.6, 4.6], [-0.7, 0.7], 0.88, 0.6);
    ajouter(B(0.07, 2, 0.07, M.noir, -4.2, 2.2, -0.6)); ajouter(B(0.07, 1.3, 0.07, M.noir, -4, 1.9, -0.3)); ajouter(B(0.9, 0.05, 0.05, M.noir, -4.2, 2.7, -0.6));
    ajouter(B(1.2, 0.5, 0.9, M.toile, -4.3, 1.5, 0.45, 0.1)); ajouter(B(0.1, 0.56, 0.96, M.cable, -4.3, 1.5, 0.45, 0.1)); // ballot sanglé
    poupe(-5.2, 1.5, 0);
    fondre(corps);
    for (const s of [-1, 1]) monture(0.4, -0.4, s * 3.5, { long: 3.2 });
    tour = tourelle(-2.3, 1.4, 0, 1);
    rayon = 8;
  } else if (id === 'cargo') {
    // Cargo lourd : un remorqueur trapu et de travers, cabine déportée sur un bras, conteneurs
    // sanglés de l'autre côté, grue repliée, pare-chocs de caoutchouc.
    const al = creerAlea(23);
    ajouter(P([[-5.5, -2.4], [3.4, -2.4], [4.8, -1.4], [4.8, 1.2], [3.6, 2.2], [-5.5, 2.2]], 1.6, M.b, -0.9, 0.2));
    ajouter(P([[-5, -1.9], [2.6, -1.9], [3.4, -1.1], [3.4, 0.4], [-5, 0.4]], 0.7, M.a, 0.85, 0.12));
    ajouter(B(0.8, 1.5, 4.2, M.danger, 4.7, -0.15, -0.1)); for (const z of [-1.7, -0.7, 0.4, 1.4]) ajouter(B(0.9, 0.5, 0.45, M.noir, 5.2, -0.5, z)); // pare-chocs
    // Cabine sur un bras, à droite.
    ajouter(P([[0.6, 2.2], [3.4, 2.2], [4.4, 2.8], [4.4, 3.6], [3.4, 4.2], [0.6, 4.2]], 1.3, M.livree, -0.4, 0.18));
    cabine = ajouter(P([[2.4, 2.5], [3.7, 2.6], [4.2, 3.2], [3.7, 3.8], [2.4, 3.9]], 0.6, M.verre, 1.0, 0.1));
    for (const x of [2.5, 3.2]) ajouter(B(0.12, 0.75, 1.55, M.noir, x, 1.35, 3.2)); ajouter(B(1.9, 0.1, 0.12, M.noir, 3.2, 1.72, 3.2));
    ajouter(tuyau([[1, 0.9, 2.4], [0, 1.2, 2.6], [-1.6, 1, 2.3]], 0.16, M.cable)); ajouter(tuyau([[1, 0.8, 3.6], [-0.6, 1.1, 3.4], [-2, 0.7, 2.4]], 0.12, M.cuivre));
    // Conteneurs sanglés à gauche.
    for (const [x, mat] of [[-3.7, M.c], [-1.2, M.livree], [1.2, M.b]]) {
      ajouter(B(2.2, 1.6, 1.7, mat, x, 0.1, -3.4)); for (let i = 0; i < 6; i++) ajouter(B(0.1, 1.64, 1.76, M.noir, x - 0.95 + i * 0.38, 0.1, -3.4));
      ajouter(B(0.18, 1.75, 1.9, M.cable, x + 0.5, 0.1, -3.4));
    }
    ajouter(B(7.6, 0.2, 0.25, M.danger, -1.2, 1.05, -2.55)); ajouter(B(7.6, 0.2, 0.25, M.noir, -1.2, -0.9, -4.2));
    // Grue repliée et sa pince.
    const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 0.8, 12), M.noir); pied.position.set(-3.2, 1.9, -0.7); ajouter(pied);
    ajouter(B(5.4, 0.4, 0.4, M.danger, -0.7, 2.7, -0.7, 0, 0, 0.1)); ajouter(C(0.13, 0.13, 3.2, M.a, -1.4, 2.35, -0.7, 8));
    ajouter(B(0.07, 1.1, 0.07, M.cable, 1.9, 2.35, -0.7)); for (const s of [-1, 1]) ajouter(B(0.9, 0.15, 0.2, M.a, 2.1, 1.7, -0.7 + s * 0.25, s * 0.3));
    moteur(-8.31, 0.1, -1.3, 1.25, 3.4); moteur(-8.31, 0.1, 1.2, 1.25, 3.4); moteur(-6.94, 0.1, 3.0, 0.7, 2.8);
    moteur(-7.10, 0.1, -3.2, 0.75, 2.4);
    plaie(corps, -1.6, 0.92, 1.3, 2.4, 1);
    details(corps, al, 32, [-4.8, 3], [0.6, 2], 0.95, 0.9); details(corps, al, 26, [-4.8, 2.4], [-1.8, 0.2], 1.7, 0.9); details(corps, al, 10, [0.8, 2.3], [2.4, 4], 1.1, 0.7);
    for (const z of [-1.5, -0.5, 0.6]) lampe(5.3, 0.6, z, 1.5, 0xffe0a0); feu(-4, 1.2, 2.5, true); feu(-4.6, 1.1, -4.3, false);
    poupe(-5.6, 1.6, 0);
    fondre(corps);
    monture(2.8, -1.35, 0, { double: true, long: 3.4 });
    tour = tourelle(1.2, 1.55, -0.6, 0.95);
    rayon = 8.5;
  } else if (id === 'intercepteur') {
    // Intercepteur : fuseau en aiguille, ailes delta fines, deux dérives, un gros moteur
    // central et deux petits ; bulle de pilotage loin devant.
    ajouter(plaque([[-5.0, -0.95], [1.5, -0.9], [5.5, -0.45], [9.2, 0], [5.5, 0.45], [1.5, 0.9], [-5.0, 0.95]], 0.8, mv.coque, -0.4, 0.22));
    ajouter(plaque([[-4.6, -0.7], [2, -0.6], [6.4, 0], [2, 0.6], [-4.6, 0.7]], 0.5, mv.pont, 0.45, 0.14));
    ajouter(plaque([[7.4, -0.28], [9.6, 0], [7.4, 0.28], [7.9, 0]], 0.7, mv.livree, -0.35, 0.14)); // pointe
    ajouter(boite(7.5, 0.1, 0.22, mv.livree, -0.8, 1.12, 0));                                     // bande dorsale
    cabine = verriere([[2.3, -0.42], [3.6, -0.38], [4.7, 0], [3.6, 0.38], [2.3, 0.42]], 0.95, 0.32);
    sym((s) => {
      ajouter(plaque([[-4.4, s * 0.8], [-0.2, s * 0.8], [-3.0, s * 4.4], [-4.9, s * 4.5]], 0.22, mv.coque, -0.15, 0.1));
      ajouter(plaque([[-3.2, s * 3.9], [-3.0, s * 4.4], [-4.9, s * 4.5], [-4.95, s * 4.0]], 0.26, mv.livree, -0.17, 0.08));
      ajouter(plaque([[3.4, s * 0.5], [4.6, s * 0.5], [3.6, s * 1.6], [3.0, s * 1.6]], 0.14, mv.pont, -0.05, 0.06)); // canards
      const derive = plaque([[-4.6, 0], [-2.6, 0], [-3.9, 1.9], [-4.9, 1.9]], 0.14, mv.coque, 0, 0.06);
      derive.rotation.x = -Math.PI / 2 + s * 0.35; derive.position.set(0, 0.6, s * 0.55); ajouter(derive);
      ajouter(boite(2.6, 0.12, 0.16, mv.pont, -2.1, 0.12, s * 2.3, s * 0.62));                     // nervure
      feu(-4.7, 0.0, s * 4.55, s > 0);
      moteur(-5.3, 0.1, s * 1.45, 0.48, 2.2, { flamme: 3.0 });
      const p = glow(0xffc070, 0.9, 0.8); p.position.set(5.6, 0.25, s * 0.5); ajouter(p);
    });
    moteur(-6.1, 0.2, 0, 0.95, 3.1, { flamme: 3.6 });
    ajouter(boite(0.08, 0.9, 0.08, mv.pont, -2.6, 1.4, 0));
    // Usure : plaques rapportées, une plaie sur le flanc, conduites et trappes.
    const al = creerAlea(61);
    ajouter(B(1.5, 0.1, 0.8, M.c, 1.2, 0.72, -0.5, 0.2)); ajouter(B(1.1, 0.1, 0.6, M.b, 4.6, 0.62, 0.2, -0.15)); ajouter(B(1.3, 0.1, 0.9, M.c, -3.3, 0.22, 2.9, 0.4));
    plaie(corps, -1.2, 0.98, 0.42, 1.5, 0.45);
    for (const s of [-1, 1]) {
      ajouter(tuyau([[3, 0.6, s * 0.75], [1, 0.95, s * 0.8], [-1.6, 0.9, s * 1.0], [-3.4, 0.6, s * 1.3]], 0.08, s > 0 ? M.cuivre : M.cable));
      details(corps, al, 9, [-3.8, -1.4], s > 0 ? [1.1, 2.6] : [-2.6, -1.1], 0.14, 0.55);
    }
    details(corps, al, 20, [-4.4, 1.6], [-0.6, 0.6], 1.12, 0.55); details(corps, al, 8, [4.4, 6.6], [-0.3, 0.3], 0.68, 0.4);
    poupe(-6.4, 0.9, 0);
    fondre(corps);
    for (const s of [-1, 1]) monture(-1.2, -0.3, s * 2.35, { long: 4.2 });
    tour = tourelle(0.2, 0.95, 0, 0.65);
    rayon = 8;
  } else if (id === 'minier') {
    // Navire minier : coque trapue, collier de danger, bras de forage en proue (le foret
    // tourne), trémies pleines de minerai sur les flancs, grue dorsale, passerelle haute à
    // l'arrière, projecteurs jaunes.
    ajouter(plaque([[-5.4, -2.3], [2.8, -2.5], [4.6, -1.7], [4.6, 1.7], [2.8, 2.5], [-5.4, 2.3]], 1.9, mv.coque, -1.1, 0.25));
    ajouter(plaque([[-5.0, -1.7], [2.4, -1.8], [3.6, -1.2], [3.6, 1.2], [2.4, 1.8], [-5.0, 1.7]], 0.4, mv.pont, 0.95, 0.12));
    ajouter(boite(0.7, 1.95, 5.2, M.danger, 4.35, -0.12, 0));                                        // collier de danger
    ajouter(boite(9.6, 0.45, 1.2, m.noir, -0.5, -1.4, 0));
    // Bras de forage : deux longerons, vérins, palier, puis le foret qui tourne.
    sym((s) => {
      ajouter(boite(3.0, 0.42, 0.42, mv.pont, 6.0, 0.0, s * 0.95));
      ajouter(cylindreX(0.16, 0.16, 2.2, mv.livree, 5.8, 0.55, s * 0.7, 8));
    });
    ajouter(cylindreX(1.05, 1.05, 0.7, mv.pont, 7.5, 0, 0, 18));
    ajouter(cylindreX(1.12, 1.12, 0.16, M.danger, 7.2, 0, 0, 18));
    const foret = new THREE.Group();
    foret.position.set(7.85, 0, 0);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.4, 18, 1), X.foret);
    cone.rotation.z = -Math.PI / 2; cone.position.x = 1.7; foret.add(cone);
    for (let i = 0; i < 6; i++) {                                                                      // filets du foret
      const r = 0.92 - i * 0.15;
      const filet = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 5, 18), mv.pont);
      filet.rotation.y = Math.PI / 2; filet.rotation.x = 0.35; filet.position.x = 0.35 + i * 0.5;
      foret.add(filet);
    }
    for (let i = 0; i < 4; i++) {                                                                      // dents
      const d = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 6), mv.livree);
      const a = (i * Math.PI) / 2;
      d.position.set(0.25, Math.cos(a) * 0.95, Math.sin(a) * 0.95); d.rotation.x = a;
      foret.add(d);
    }
    corps.add(foret);
    tourne.push({ objet: foret, axe: 'x', vitesse: 2.2 });
    // Trémies sur les flancs, pleines de minerai.
    const roches = new THREE.DodecahedronGeometry(0.42, 0);
    sym((s) => {
      ajouter(plaque([[-2.6, s * 2.3], [3.0, s * 2.4], [2.6, s * 3.9], [-2.2, s * 3.9]], 1.4, mv.pont, -0.6, 0.12));
      ajouter(boite(5.0, 0.2, 0.2, M.danger, 0.2, 0.95, s * 3.95));
      for (let i = 0; i < 9; i++) {
        const r = new THREE.Mesh(roches, i % 3 === 0 ? X.minerai : X.roche);
        r.position.set(-1.8 + (i % 5) * 0.95, 1.0 + (i % 2) * 0.16, s * (2.85 + ((i * 7) % 3) * 0.35));
        r.rotation.set(i, i * 1.7, i * 0.6);
        r.scale.setScalar(0.8 + (i % 3) * 0.2);
        ajouter(r);
      }
      moteur(-7.6, 0.3, s * 1.7, 0.95, 2.6, { flamme: 3.4 });
      feu(-1.9, 0.6, s * 4.05, s > 0);
      const p = glow(0xffe080, 1.6, 0.9); p.position.set(4.9, 1.1, s * 1.9); ajouter(p);    // projecteurs
      ajouter(boite(0.4, 0.4, 0.5, mv.pont, 4.7, 1.1, s * 1.9));
    });
    // Passerelle haute à l'arrière (cabine), mât radar.
    ajouter(plaque([[-4.6, -1.3], [-2.0, -1.2], [-1.4, 0], [-2.0, 1.2], [-4.6, 1.3]], 1.1, mv.coque, 1.3, 0.15));
    cabine = verriere([[-2.4, -1.0], [-1.85, -0.95], [-1.4, 0], [-1.85, 0.95], [-2.4, 1.0]], 2.0, 0.32);
    ajouter(boite(0.12, 1.2, 0.12, mv.pont, -3.4, 3.0, 0.6));
    ajouter(boite(2.6, 0.12, 0.3, mv.livree, -3.2, 2.48, 0));
    // Grue dorsale : pied, flèche, câble, griffe.
    ajouter(cylindreX(0.3, 0.3, 0.5, mv.pont, -0.6, 1.6, 0, 10)).rotation.z = 0;
    const fleche = boite(4.2, 0.32, 0.32, M.danger, 1.3, 2.25, 0);
    fleche.rotation.z = 0.28; ajouter(fleche);
    ajouter(boite(0.06, 1.1, 0.06, m.noir, 3.2, 2.35, 0));
    ajouter(boite(0.5, 0.18, 0.5, mv.pont, 3.2, 1.75, 0));
    // Usure : boue de roche, plaies, conduites hydrauliques vers le foret.
    const al = creerAlea(83);
    ajouter(B(2, 0.12, 1.2, M.c, 1.8, 1.42, 1, 0.12)); ajouter(B(1.6, 0.12, 0.9, M.b, 0.4, 1.42, -1.2, -0.1)); ajouter(B(1.1, 0.12, 0.8, M.livree, 3, 1.4, -0.4, 0.3));
    plaie(corps, -0.6, 1.45, 1.35, 1.9, 0.6);
    for (const s of [-1, 1]) {
      ajouter(tuyau([[1.5, 1.4, s * 1.5], [3.8, 1.4, s * 1.4], [5.6, 0.8, s * 1.1], [7.2, 0.4, s * 0.6]], 0.11, s > 0 ? M.cuivre : M.cable));
      ajouter(tuyau([[-4.8, 1.2, s * 1.9], [-2, 1.5, s * 1.9], [1, 1.3, s * 2.1]], 0.09, M.cable));
    }
    details(corps, al, 26, [-1, 3.4], [-1.6, 1.6], 1.4, 0.75); details(corps, al, 14, [-4.6, -2.2], [-1, 1], 2.45, 0.6); details(corps, al, 8, [5, 7], [-0.9, 0.9], 0.25, 0.45);
    poupe(-5.6, 1.5, 0);
    fondre(corps);
    for (const s of [-1, 1]) monture(1.4, -0.95, s * 3.2, { long: 3.2 });
    tour = tourelle(1.4, 1.35, 0, 0.85);
    rayon = 9.5;
  } else {
    // Épave relevée : un squelette de vaisseau, réservoirs coincés entre les côtes, et en
    // proue une lanterne de phare dont le faisceau froid fouille le noir.
    const al = creerAlea(37);
    ajouter(B(11, 0.7, 0.8, M.noir, -0.8, 0, 0)); ajouter(B(10.4, 0.22, 0.34, M.c, -0.8, 0.75, 0));
    for (let i = 0; i < 10; i++) { const x = -5.6 + i * 0.95, r = 1.55 - Math.abs(i - 4) * 0.1; const c = new THREE.Mesh(new THREE.TorusGeometry(r, 0.1, 6, 18, Math.PI * 1.15), i % 3 ? M.b : M.c); c.rotation.set(0, Math.PI / 2, 0); c.position.set(x, 0.05, 0); ajouter(c); }
    // Réservoirs dans les côtes.
    for (const [x, z, mat] of [[-4, -0.75, M.a], [-4, 0.75, M.c], [-1.4, -0.75, M.c], [-1.4, 0.75, M.b]]) { ajouter(C(0.55, 0.55, 2.1, mat, x, 0.15, z)); for (const d of [-0.8, 0.8]) ajouter(C(0.6, 0.6, 0.12, M.noir, x + d, 0.15, z)); }
    // Proue : cage de lanterne.
    ajouter(P([[2.4, -1.5], [4.2, -1.3], [5, 0], [4.2, 1.3], [2.4, 1.5]], 1.1, M.a, -0.6, 0.18)); cabine = ajouter(P([[2.5, -0.55], [3.5, -0.5], [3.9, 0], [3.5, 0.5], [2.5, 0.55]], 0.45, M.verre, 0.6, 0.08));
    ajouter(C(1, 0.8, 0.6, M.noir, 5.5, 0, 0, 12)); const v = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.9, 3.4) })); v.rotation.y = Math.PI / 2; v.position.set(5.85, 0, 0); ajouter(v);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ajouter(B(1, 0.09, 0.09, M.c, 6.1, Math.cos(a) * 0.95, Math.sin(a) * 0.95)); }
    const an = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 6, 20), M.c); an.rotation.y = Math.PI / 2; an.position.x = 6.6; ajouter(an);
    const phare = lampe(6.3, 0, 0, 5, 0xbfe2ff, 0.9); feux.push({ sprite: phare, base: 0.9, rythme: 0 });
    const faisceau = new THREE.Mesh(new THREE.ConeGeometry(3, 15, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float h;varying vec3 n;varying vec3 w;void main(){h=uv.y;vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);w=normalize(-q.xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;varying vec3 n;varying vec3 w;void main(){gl_FragColor=vec4(vec3(.62,.86,1.)*pow(h,2.)*pow(abs(dot(n,w)),1.5)*.35,1.);}' }));
    faisceau.rotation.z = Math.PI / 2; faisceau.position.x = 13.6; faisceau.renderOrder = 20; ajouter(faisceau);
    for (const s of [-1, 1]) {
      ajouter(P([[-5.4, s * 1.5], [-3, s * 1.5], [-4.6, s * 4.6], [-6.2, s * 4.8]], 0.24, s > 0 ? M.b : M.a, -0.2, 0.1)); ajouter(P([[-4.8, s * 4.2], [-4.6, s * 4.6], [-6.2, s * 4.8], [-6.3, s * 4.4]], 0.3, M.livree, -0.23, 0.06));
      ajouter(tuyau([[2.4, 0.3, s * 1.2], [0.6, 0.9, s * 1.5], [-2.4, 0.7, s * 1.6], [-5, 0.5, s * 1.3]], 0.1, s > 0 ? M.cuivre : M.cable));
      moteur(-8.76, 0.1, s * 1.25, 0.95, 3); details(corps, al, 10, [-5, -3.6], s > 0 ? [1.7, 3.2] : [-3.2, -1.7], 0.12, 0.7);
      ajouter(B(0.05, 0.05, 2.4, M.noir, 1.2, 0.8, s * 2.2)); ajouter(B(1.3, 0.05, 0.06, M.noir, 1.2, 0.8, s * 3.2)); // antennes
      feu(-5.4, 0.2, s * 4.9, s > 0);
    }
    details(corps, al, 18, [2.5, 4.4], [-1.2, 1.2], 0.66, 0.6); details(corps, al, 22, [-5.6, 2], [-0.3, 0.3], 0.95, 0.7);
    // Antenne : un anneau froid qui tourne lentement au-dessus de l'échine.
    ajouter(B(0.12, 1, 0.12, M.noir, -3.6, 1.4, 0));
    const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 6, 28), X.froid);
    anneau.position.set(-3.6, 2.05, 0); anneau.rotation.x = Math.PI / 2; ajouter(anneau);
    tourne.push({ objet: anneau, axe: 'z', vitesse: 0.7 });
    poupe(-6.4, 1.2, 0);
    fondre(corps, [anneau]);
    for (const s of [-1, 1]) monture(2.2, -0.75, s * 1.3, { long: 3.2 });
    monture(3.0, -1.0, 0, { long: 3.8 });
    tour = tourelle(0.4, 1.15, 0, 0.9);
    rayon = 9;
  }

  bouches.push(new THREE.Vector3(2.3, 0.45, 0)); // bout des tubes, repère de la tourelle
  // Combat : les canons tirent par les bouches 0 et 1 ; un emplacement unique et double en a deux.
  while (bouches.length < 3) bouches.unshift(bouches[0].clone());
  amalgamer(g, O); // une seule matière pour toute la tôle (couches.js)
  g.userData = { corps, moteurs, feux, cabine, tourelle: tour, bouches, rayon, montures, tourne, modele: id, reperes: REPERES[id] };
  return g;
}
