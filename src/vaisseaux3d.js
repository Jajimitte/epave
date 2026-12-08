// Modèles 3D des vaisseaux du joueur (étape EV), faits en code comme la canonnière
// (objets3d.js) et avec ses matériaux : même charte (coque claire à plaques, pont acier,
// livrée rouille, verrière ambre, tuyères incandescentes), une silhouette propre à chacun.
//
// - construireVaisseau(id, O) -> Group (nez vers +x) pour 'cargo', 'intercepteur', 'minier',
//   'epave' ; O = outils d'objets3d.js { THREE, plaque, boite, cylindreX, glow, fondre, mv, m }.
//   userData, comme la canonnière : corps (Group incliné en virage), moteurs (sprites des
//   flammes), feux [{ sprite, base, rythme }], cabine, tourelle (Group qui pivote en y),
//   bouches (bouts des canons dans le repère du corps, la dernière = tourelle, dans le repère
//   de la tourelle), rayon ; en plus : montures (un Group par emplacement d'arme, ses enfants
//   sont les canons ; le hangar les cache pour montrer une autre arme), tourne
//   [{ objet, axe, vitesse }] (pièces qui tournent : foreuse du minier, anneau de l'épave).
// - REPERES[id] : où le hangar pose ses repères verts quand on désigne un module (moteurs,
//   radar, scanner, soute, bouclier), dans le repère du corps. La canonnière y est aussi.
//
// Rien n'est créé à chaque image. Les pièces fixes sont fondues par matériau (O.fondre), sauf
// les montures, la tourelle et ce qui tourne.

export const REPERES = {
  canonniere: {
    moteurs: [[-3.2, 0.15, -2.5, 1.35], [-3.2, 0.15, 2.5, 1.35], [-4.6, 0.15, -2.5, 1.35], [-4.6, 0.15, 2.5, 1.35]],
    radar: [[-4, 2.25, -0.55, 0.7], [-4, 2.25, -0.55, 1.2]],
    scanner: 7.1,
    soute: [[-0.6, 0.95, -1.55, 1.1], [-0.6, 0.95, 1.55, 1.1], [0.3, -1.0, 0, 1.6]],
    bouclier: [8.6, 3.4, 7.6, 0.6],
  },
  cargo: {
    moteurs: [[-8.2, 0.1, -3, 0.95], [-8.2, 0.1, -1, 0.95], [-8.2, 0.1, 1, 0.95], [-8.2, 0.1, 3, 0.95]],
    radar: [[3.2, 2.55, 0, 0.8], [3.2, 2.55, 0, 1.3]],
    scanner: 8.6,
    soute: [[-1.3, 1.3, -1.95, 1.7], [-1.3, 1.3, 1.95, 1.7], [-4, 1.3, -1.95, 1.7], [-4, 1.3, 1.95, 1.7]],
    bouclier: [10.4, 3.8, 6.8, 0],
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
    moteurs: [[-6.9, 0.2, -2.2, 1.15], [-6.9, 0.2, 2.2, 1.15], [-7.3, 1.1, 0, 0.8]],
    radar: [[-1.6, 2.9, 0, 0.7], [-1.6, 2.9, 0, 1.2]],
    scanner: 8.4,
    soute: [[-2.5, 0.9, -1.4, 1.2], [-2.5, 0.9, 1.4, 1.2]],
    bouclier: [10.6, 3.6, 9.8, 0.2],
  },
};

// Matériaux et textures propres aux nouveaux modèles : créés une fois par jeu d'outils.
const caches = new WeakMap();
function materiaux(O) {
  if (caches.has(O)) return caches.get(O);
  const { THREE } = O;
  const toile = (l, h, dessin, rep = [1, 1]) => {
    const cv = document.createElement('canvas');
    cv.width = l; cv.height = h;
    dessin(cv.getContext('2d'), l, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep[0], rep[1]);
    t.anisotropy = 4;
    return t;
  };
  let graine = 91;
  const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  // Conteneur à nervures : tôle ondulée, coulures, numéro pochoir.
  const conteneur = (fond, nervure) => toile(256, 128, (g, l, h) => {
    g.fillStyle = fond; g.fillRect(0, 0, l, h);
    for (let x = 0; x < l; x += 10) { g.fillStyle = nervure; g.fillRect(x, 0, 4, h); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x + 4, 0, 2, h); }
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 6; g.strokeRect(3, 3, l - 6, h - 6);
    for (let k = 0; k < 18; k++) { g.fillStyle = `rgba(70,32,12,${0.15 + alea() * 0.3})`; g.fillRect(alea() * l, alea() * h * 0.4, 2 + alea() * 4, 20 + alea() * 70); }
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(0,0,0,${alea() * 0.25})`; g.fillRect(alea() * l, alea() * h, 3 + alea() * 12, 1 + alea() * 3); }
    g.fillStyle = 'rgba(230,237,232,.55)'; g.font = '700 30px sans-serif';
    g.fillText(`${(alea() * 90 + 10) | 0}-${String.fromCharCode(65 + ((alea() * 20) | 0))}`, 20, h - 22);
  });
  // Bandes de danger noir et jaune usées (navire minier).
  const danger = toile(128, 128, (g, l, h) => {
    g.fillStyle = '#16130c'; g.fillRect(0, 0, l, h);
    g.fillStyle = '#c9a22e';
    for (let k = -l; k < l * 2; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 16, 0); g.lineTo(k + 16 + h, h); g.lineTo(k + h, h); g.fill(); }
    for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(0,0,0,${alea() * 0.45})`; g.fillRect(alea() * l, alea() * h, 2 + alea() * 8, 1 + alea() * 3); }
  }, [3, 1]);
  // Coque ancienne de l'épave relevée : plaques sombres et irrégulières, rainures froides.
  const ancienne = toile(512, 512, (g, l, h) => {
    g.fillStyle = '#2a3034'; g.fillRect(0, 0, l, h);
    // Rainures gravées (signes anguleux), que la lumière froide fait ressortir.
    g.strokeStyle = 'rgba(150,200,220,.16)'; g.lineWidth = 2;
    for (let k = 0; k < 40; k++) {
      const x = alea() * l, y = alea() * h;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (alea() < 0.5 ? 14 : 0), y + (alea() < 0.5 ? 0 : 14)); g.stroke();
    }
    for (let k = 0; k < 90; k++) {
      const v = (34 + alea() * 26) | 0, x = alea() * l, y = alea() * h, w = 30 + alea() * 120, hh = 10 + alea() * 40;
      g.fillStyle = `rgb(${v},${v + 6},${v + 10})`; g.fillRect(x, y, w, hh);
      g.strokeStyle = 'rgba(8,10,12,.9)'; g.lineWidth = 2; g.strokeRect(x, y, w, hh);
    }
    for (let k = 0; k < 30; k++) {
      const x = alea() * l, y = alea() * h, r = 10 + alea() * 50;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let k = 0; k < 14; k++) {
      const x = alea() * l, y = alea() * h, r = 5 + alea() * 18;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(110,48,20,.55)'); gr.addColorStop(1, 'rgba(110,48,20,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, [0.14, 0.14]);
  const mats = {
    conteneurs: [
      new THREE.MeshStandardMaterial({ map: conteneur('#6e3a1f', '#4f2814'), metalness: 0.45, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ map: conteneur('#4c5a4a', '#323d31'), metalness: 0.45, roughness: 0.62 }),
      new THREE.MeshStandardMaterial({ map: conteneur('#56616c', '#39424b'), metalness: 0.5, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ map: conteneur('#8a6a2a', '#5e4718'), metalness: 0.45, roughness: 0.6 }),
    ],
    danger: new THREE.MeshStandardMaterial({ map: danger, metalness: 0.4, roughness: 0.55 }),
    ancienne: new THREE.MeshStandardMaterial({ map: ancienne, metalness: 0.7, roughness: 0.6 }),
    os: new THREE.MeshStandardMaterial({ color: 0x3b3f40, metalness: 0.6, roughness: 0.75 }),
    froid: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.6, 2.6) }),
    froidBague: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.9, 3.2) }),
    roche: new THREE.MeshStandardMaterial({ color: 0x5a4636, metalness: 0.1, roughness: 0.95, flatShading: true }),
    minerai: new THREE.MeshStandardMaterial({ color: 0xc8642c, metalness: 0.5, roughness: 0.4, emissive: 0x3a1200, emissiveIntensity: 0.6, flatShading: true }),
    foret: new THREE.MeshStandardMaterial({ color: 0x8a9096, metalness: 0.9, roughness: 0.3 }),
    caoutchouc: new THREE.MeshStandardMaterial({ color: 0x0c0d0e, metalness: 0.1, roughness: 0.9 }),
  };
  caches.set(O, mats);
  return mats;
}

export function construireVaisseau(id, O) {
  const { THREE, plaque, boite, cylindreX, glow, fondre, mv, m } = O;
  const X = materiaux(O);
  const g = new THREE.Group();
  const corps = new THREE.Group();
  g.add(corps);
  const moteurs = [], feux = [], bouches = [], montures = [], tourne = [];

  // --- Pièces communes --------------------------------------------------------------------
  // Moteur : corps, bague de livrée, anneau incandescent, tuyère, flamme.
  function moteur(x, y, z, r, l, { froid = false, flamme = 3.2 } = {}) {
    corps.add(cylindreX(r * 0.82, r, l, mv.pont, x + l / 2, y, z));
    corps.add(cylindreX(r * 1.04, r * 1.04, l * 0.12, mv.livree, x + l * 0.75, y, z));
    corps.add(cylindreX(r * 1.06, r * 1.06, 0.14, froid ? X.froidBague : mv.bague, x + 0.07, y, z));
    const tuy = new THREE.Mesh(new THREE.CircleGeometry(r * 0.72, 16), m.tuyere);
    tuy.rotation.y = -Math.PI / 2; tuy.position.set(x - 0.1, y, z); corps.add(tuy);
    const fl = glow(froid ? 0x8fd0ff : 0xffa860, flamme * r, 0.8); fl.position.set(x - 0.7 * r, y, z); corps.add(fl);
    moteurs.push(fl);
  }
  // Emplacement d'arme : un Group au pied du canon (repère du corps), ses canons dedans.
  function monture(x, y, z, { double = false, long = 3.4 } = {}) {
    const mo = new THREE.Group();
    mo.position.set(x, y, z);
    mo.add(boite(1.2, 0.45, double ? 1.1 : 0.6, mv.pont, -0.6, 0, 0));
    for (const dz of double ? [-0.32, 0.32] : [0]) {
      mo.add(cylindreX(0.17, 0.17, long, mv.pont, long / 2 - 0.4, 0, dz, 8));
      mo.add(cylindreX(0.22, 0.22, 0.3, mv.livree, long - 0.5, 0, dz, 8));
      bouches.push(new THREE.Vector3(x + long - 0.3, y, z + dz));
    }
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
  function tourelle(x, y, echelle = 1) {
    const t = new THREE.Group();
    t.position.set(x, y, 0);
    t.scale.setScalar(echelle);
    t.add(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.35, 14), mv.pont));
    t.add(boite(1.5, 0.55, 1.15, mv.coque, 0.1, 0.42, 0));
    for (const s of [-1, 1]) t.add(cylindreX(0.11, 0.11, 1.8, mv.pont, 1.4, 0.45, s * 0.24, 8));
    t.add(boite(0.5, 0.08, 1.02, mv.livree, -0.25, 0.66, 0));
    corps.add(t);
    return t;
  }
  const verriere = (pts, y, h = 0.3) => { const v = plaque(pts, h, mv.verre, y, 0.1); corps.add(v); return v; };
  const ajouter = (...o) => { corps.add(...o); return o[0]; };
  const sym = (fn) => { for (const s of [-1, 1]) fn(s); };

  let cabine = null, tour = null, rayon = 8;

  if (id === 'cargo') {
    // Cargo lourd : une poutre dorsale qui porte deux rangées de conteneurs, une cabine en
    // proue, quatre moteurs en batterie sous un bloc de poupe.
    ajouter(boite(13.6, 1.0, 1.3, mv.pont, -1.2, 0.0, 0));                                  // poutre
    ajouter(boite(13.2, 0.5, 4.6, mv.pont, -1.4, -0.9, 0));                                 // plancher
    ajouter(boite(12.4, 0.35, 0.5, m.noir, -1.4, -1.25, 0));                                // quille
    ajouter(plaque([[4.6, -2.4], [7.2, -1.9], [8.6, -0.8], [8.6, 0.8], [7.2, 1.9], [4.6, 2.4]], 1.9, mv.coque, -1.0, 0.22));
    ajouter(plaque([[7.6, -1.5], [8.9, -0.7], [8.9, 0.7], [7.6, 1.5]], 0.5, mv.livree, -1.05, 0.12)); // menton
    ajouter(plaque([[4.6, -2.0], [6.9, -1.6], [7.6, 0], [6.9, 1.6], [4.6, 2.0]], 0.7, mv.pont, 0.95, 0.15));
    cabine = verriere([[6.0, -1.35], [7.2, -1.1], [7.75, 0], [7.2, 1.1], [6.0, 1.35]], 1.2, 0.35);
    ajouter(boite(0.18, 0.5, 2.6, mv.pont, 5.8, 1.55, 0));
    // Mât et antenne radar (soucoupe).
    ajouter(cylindreX(0.08, 0.08, 1.2, mv.pont, 3.2, 2.05, 0, 6)).rotation.z = 0;
    const antenne = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), mv.pont);
    antenne.position.set(3.2, 2.45, 0); antenne.rotation.x = Math.PI; ajouter(antenne);
    // Conteneurs : 2 rangées x 4, un manquant (place vide sur le plancher).
    const xs = [2.4, -0.25, -2.9, -5.55];
    let k = 0;
    for (const z of [-1.95, 1.95]) {
      xs.forEach((x, i) => {
        k++;
        if (z > 0 && i === 2) return; // trou : un conteneur perdu
        const c = boite(2.5, 1.9, 1.75, X.conteneurs[(k * 3 + i) % X.conteneurs.length], x, 0.45, z);
        ajouter(c);
        ajouter(boite(2.56, 0.12, 1.8, m.noir, x, 1.42, z));                               // cerclage haut
      });
    }
    sym((s) => {
      ajouter(boite(11.2, 0.22, 0.22, mv.livree, -1.6, 1.62, s * 3.0));                      // rails de grue
      for (const x of [3.75, 1.1, -1.55, -4.2, -6.85]) ajouter(boite(0.22, 2.3, 0.22, mv.pont, x, 0.55, s * 3.0)); // montants
      ajouter(boite(0.3, 0.3, 6.2, mv.pont, -1.6, 1.62, 0));                                 // traverse
    });
    for (const x of [3.75, -1.55, -6.85]) ajouter(boite(0.26, 0.26, 6.2, mv.pont, x, 1.62, 0));
    // Bloc de poupe et quatre moteurs.
    ajouter(plaque([[-8.1, -3.9], [-6.6, -3.9], [-6.6, 3.9], [-8.1, 3.9]], 2.0, mv.coque, -1.0, 0.2));
    ajouter(boite(1.4, 0.25, 7.9, mv.livree, -7.35, 1.1, 0));
    for (const z of [-3, -1, 1, 3]) moteur(-9.6, 0.1, z, 0.78, 1.8, { flamme: 3.4 });
    sym((s) => { feu(-7.3, 1.3, s * 4.15, s > 0); ajouter(boite(1.3, 0.35, 0.5, m.noir, 5.6, -0.2, s * 2.55)); });
    poupe(-8.4, 1.4, 0);
    sym((s) => { const p = glow(0xffc070, 1.3, 0.85); p.position.set(8.5, 0.0, s * 1.2); ajouter(p); });
    fondre(corps);
    monture(6.4, -1.45, 0, { double: true, long: 3.2 });
    tour = tourelle(-1.6, 1.8);
    rayon = 9.5;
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
    poupe(-6.4, 0.9, 0);
    fondre(corps);
    for (const s of [-1, 1]) monture(-1.2, -0.3, s * 2.35, { long: 4.2 });
    tour = tourelle(0.2, 0.95, 0.65);
    rayon = 8;
  } else if (id === 'minier') {
    // Navire minier : coque trapue, collier de danger, bras de forage en proue (le foret
    // tourne), trémies pleines de minerai sur les flancs, grue dorsale, passerelle haute à
    // l'arrière, projecteurs jaunes.
    ajouter(plaque([[-5.4, -2.3], [2.8, -2.5], [4.6, -1.7], [4.6, 1.7], [2.8, 2.5], [-5.4, 2.3]], 1.9, mv.coque, -1.1, 0.25));
    ajouter(plaque([[-5.0, -1.7], [2.4, -1.8], [3.6, -1.2], [3.6, 1.2], [2.4, 1.8], [-5.0, 1.7]], 0.4, mv.pont, 0.95, 0.12));
    ajouter(boite(0.7, 1.95, 5.2, X.danger, 4.35, -0.12, 0));                                        // collier de danger
    ajouter(boite(9.6, 0.45, 1.2, m.noir, -0.5, -1.4, 0));
    // Bras de forage : deux longerons, vérins, palier, puis le foret qui tourne.
    sym((s) => {
      ajouter(boite(3.0, 0.42, 0.42, mv.pont, 6.0, 0.0, s * 0.95));
      ajouter(cylindreX(0.16, 0.16, 2.2, mv.livree, 5.8, 0.55, s * 0.7, 8));
    });
    ajouter(cylindreX(1.05, 1.05, 0.7, mv.pont, 7.5, 0, 0, 18));
    ajouter(cylindreX(1.12, 1.12, 0.16, X.danger, 7.2, 0, 0, 18));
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
      ajouter(boite(5.0, 0.2, 0.2, X.danger, 0.2, 0.95, s * 3.95));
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
    const fleche = boite(4.2, 0.32, 0.32, X.danger, 1.3, 2.25, 0);
    fleche.rotation.z = 0.28; ajouter(fleche);
    ajouter(boite(0.06, 1.1, 0.06, m.noir, 3.2, 2.35, 0));
    ajouter(boite(0.5, 0.18, 0.5, mv.pont, 3.2, 1.75, 0));
    poupe(-5.6, 1.5, 0);
    fondre(corps);
    for (const s of [-1, 1]) monture(1.4, -0.95, s * 3.2, { long: 3.2 });
    tour = tourelle(1.4, 1.35, 0.85);
    rayon = 9.5;
  } else {
    // Épave relevée : une coque ancienne et asymétrique, côtes à nu sur le dos, lueurs
    // froides en rainures, rapiécée de plaques neuves et de livrée rouille ; trois moteurs
    // dépareillés, dont un à l'anneau froid. Trois emplacements d'armes.
    ajouter(plaque([[-6.0, -1.6], [-1, -2.2], [4.0, -1.6], [6.4, -0.6], [6.4, 0.6], [4.0, 1.6], [-1, 2.2], [-6.0, 1.6]], 1.4, X.ancienne, -0.7, 0.3));
    ajouter(plaque([[-5.6, -1.0], [1.8, -0.8], [2.4, 0], [1.8, 0.8], [-5.6, 1.0]], 0.5, X.os, 0.7, 0.12));
    // Signes froids sur les flancs (lueurs en pointillé).
    sym((s) => { for (let i = 0; i < 7; i++) ajouter(boite(0.32, 0.14 + (i % 3) * 0.12, 0.06, X.froid, -4.6 + i * 1.25, 0.05, s * (1.95 - Math.max(0, i - 4) * 0.12))); });
    // Côtes sur le dos : arcs ouverts.
    for (let i = 0; i < 6; i++) {
      const x = -4.6 + i * 1.5, r = 1.55 - Math.abs(i - 2.5) * 0.12;
      const cote = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 6, 16, Math.PI), X.os);
      cote.rotation.y = Math.PI / 2; cote.position.set(x, 0.75, 0); ajouter(cote);
    }
    ajouter(boite(7.4, 0.12, 0.16, X.froid, -1.6, 1.38, 0));                                          // rainure froide
    // Aile gauche longue et intacte, aile droite brisée (moignon et longerons à nu).
    ajouter(plaque([[-4.2, -1.7], [1.6, -1.9], [-2.6, -6.0], [-5.4, -6.4]], 0.34, X.ancienne, -0.25, 0.16));
    ajouter(plaque([[-2.4, -5.5], [-2.6, -6.0], [-5.4, -6.4], [-5.3, -5.8]], 0.38, mv.livree, -0.27, 0.1));
    ajouter(boite(4.4, 0.08, 0.1, X.froid, -1.8, 0.12, -3.6, -0.62));
    ajouter(plaque([[-4.0, 1.7], [1.2, 1.9], [-0.6, 3.6], [-3.8, 3.9]], 0.34, X.ancienne, -0.25, 0.16));
    for (const [x, l, a] of [[-1.2, 3.0, 0.55], [-2.8, 2.6, 0.75], [-3.9, 2.2, 0.35]]) {
      const lg = boite(l, 0.16, 0.18, X.os, x, -0.05, 4.4, a);
      ajouter(lg);
    }
    // Plaques neuves rivetées (la remise en état) et rapiéçages de livrée.
    ajouter(boite(2.2, 0.1, 1.5, mv.coque, 2.0, 0.78, -0.6, 0.1));
    ajouter(boite(1.6, 0.1, 1.2, mv.livree, -2.8, 0.78, 0.9, -0.2));
    ajouter(boite(1.8, 0.12, 1.4, mv.coque, -3.4, 0.0, -4.2, -0.4));
    // Proue : mâchoire fendue, verrière étroite (réparée, ambre), lueur froide au fond.
    sym((s) => ajouter(plaque([[4.6, s * 0.3], [9.8, s * 0.32], [8.3, s * 1.05], [4.3, s * 1.75]], 0.75, X.os, -0.45, 0.14)));
    ajouter(boite(0.3, 0.9, 0.6, X.froid, 6.45, -0.05, 0));
    const coeur = glow(0x8fd0ff, 3.2, 0.95); coeur.position.set(7.0, 0.1, 0); ajouter(coeur);
    feux.push({ sprite: coeur, base: 0.9, rythme: 0 });
    cabine = verriere([[2.6, -0.32], [4.3, -0.22], [4.8, 0], [4.3, 0.22], [2.6, 0.32]], 0.72, 0.28);
    // Antenne : anneau qui tourne lentement au-dessus de la poupe.
    ajouter(boite(0.14, 1.3, 0.14, X.os, -1.6, 2.1, 0));
    const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.08, 6, 28), X.froid);
    anneau.position.set(-1.6, 2.9, 0); anneau.rotation.x = Math.PI / 2;
    corps.add(anneau);
    tourne.push({ objet: anneau, axe: 'z', vitesse: 0.7 });
    // Moteurs dépareillés.
    moteur(-8.0, 0.2, -2.2, 1.0, 2.8, { flamme: 3.2 });
    moteur(-8.0, 0.2, 2.2, 0.9, 2.4, { flamme: 3.0 });
    moteur(-8.0, 1.1, 0, 0.7, 2.2, { froid: true, flamme: 3.4 });
    feu(-5.0, 0.2, -6.5, false);
    feu(-3.7, 0.2, 4.1, true);
    poupe(-6.4, 1.6, 0);
    fondre(corps);
    monture(0.2, -0.4, -3.4, { long: 3.6 });
    monture(0.2, -0.4, 3.2, { long: 3.2 });
    monture(2.2, -1.15, 0, { long: 4.2 });
    tour = tourelle(-3.4, 1.35, 0.85);
    rayon = 9;
  }

  bouches.push(new THREE.Vector3(2.3, 0.45, 0)); // bout des tubes, repère de la tourelle
  // Combat : les canons tirent par les bouches 0 et 1 ; un emplacement unique et double en a deux.
  while (bouches.length < 3) bouches.unshift(bouches[0].clone());
  g.userData = { corps, moteurs, feux, cabine, tourelle: tour, bouches, rayon, montures, tourne, modele: id, reperes: REPERES[id] };
  return g;
}
