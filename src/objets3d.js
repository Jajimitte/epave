// Objets 3D de l'exploration (E2d), tous construits en code : géométries, shaders et
// textures procédurales (aucune image importée). Utilisé par rendu3d.js.
//
// const o = creerObjets(THREE, { segments, fusion }) ; segments (0,5 à 1) : finesse des
// sphères ; fusion : mergeGeometries (three/addons/utils/BufferGeometryUtils.js), qui fond
// les pièces fixes d'un même matériau en un seul maillage (un appel de dessin au lieu de
// dizaines) ; sans elle, les pièces restent séparées.
// - o.vaisseau(modele) -> Group du vaisseau du joueur (nez vers +x) ; EV : modele = 'canonniere'
//   (par défaut, construit ici) ou un modèle de vaisseaux3d.js ('cargo', 'intercepteur',
//   'minier', 'epave'), même userData ; userData : corps (Group
//   incliné en virage), moteurs (sprites), feux (feux de navigation), cabine, tourelle
//   (Group qui pivote en y, E2f), bouches (bouts des canons, dernier = tourelle).
// - o.poi(type, graine) -> Group d'un point d'intérêt (épave, planète, marchand, nid,
//   nid-mère, signal, anomalie ; E3 : gardien, source) ; o.sortie(type) -> trou noir, faille, porte ancienne.
//   userData commun : rayon (taille visuelle, unités du modèle), lampes [{ sprite, base, ph }]
//   (lampes qui grésillent), etincelles [Vector3] (points d'où partent des étincelles),
//   tourne [{ objet, axe, vitesse }] (pièces qui tournent), pulse [{ materiau, base, vitesse }].
// - o.inconnu() -> sprite « ? » (point détecté pas encore identifié).
// - o.glow(couleur, taille, opacite) -> sprite lumineux additif.
// - o.temps : uniforme partagé (secondes) des shaders animés ; o.maj(t) le fait avancer.
// - Shaders animés (E2e) : leur bruit est lu dans o.bruit, une texture de bruit fractal
//   (5 octaves, raccord sans couture) calculée une fois au démarrage : fbmT(p) remplace
//   fbm(p) pour deux lectures de texture au lieu de 40 calculs de bruit par pixel.
// - userData.haut : hauteur du sommet du modèle (unités du modèle), pour le garder sous le
//   plan du vaisseau quel que soit son agrandissement.
// Les géométries et matériaux sont partagés entre exemplaires (clone() des Group) ; seuls
// les matériaux qui changent par exemplaire (lampes, teinte d'une planète) sont copiés.

import { creerAlea, deriver } from './alea.js';
import { construireVaisseau, REPERES } from './vaisseaux3d.js';

// Bruit fractal lu dans la texture uBruit (période : 16 unités en x et y) ; en z, deux
// tranches décalées, mélangées en douceur. Même allure que fbm(p), pour bien moins cher.
export const BRUIT_T = `
uniform sampler2D uBruit;
float fbmT(vec3 p){vec2 q=p.xy*.0625;float i=floor(p.z),f=p.z-i;f=f*f*(3.-2.*f);
return mix(texture2D(uBruit,q+i*vec2(.3713,.6179)).r,texture2D(uBruit,q+(i+1.)*vec2(.3713,.6179)).r,f);}`;

// Texture de bruit fractal sans couture : 5 octaves de bruit de valeur sur une grille
// périodique (16 cases au premier octave), 256 x 256, calculée une fois en JavaScript.
function texteBruit(THREE) {
  const N = 256, P = 16;
  const data = new Uint8Array(N * N * 4);
  const a = creerAlea(90731);
  const grilles = [];
  for (let o = 0, p = P; o < 5; o++, p *= 2) {
    const g = new Float32Array(p * p);
    for (let i = 0; i < g.length; i++) g[i] = a();
    grilles.push({ g, p });
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let v = 0, amp = 0.5;
      for (const { g, p } of grilles) {
        const fx = (x / N) * p, fy = (y / N) * p;
        const ix = Math.floor(fx), iy = Math.floor(fy);
        let tx = fx - ix, ty = fy - iy;
        tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        const x1 = (ix + 1) % p, y1 = (iy + 1) % p;
        const h = (i, j) => g[j * p + i];
        const v0 = h(ix, iy) + (h(x1, iy) - h(ix, iy)) * tx;
        const v1 = h(ix, y1) + (h(x1, y1) - h(ix, y1)) * tx;
        v += amp * (v0 + (v1 - v0) * ty);
        amp *= 0.5;
      }
      const k = (y * N + x) * 4;
      data[k] = data[k + 1] = data[k + 2] = Math.round(v * 255); data[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function creerObjets(THREE, { segments = 1, elevation = 53.5, fusion = null } = {}) {
  const seg = (n) => Math.max(6, Math.round(n * segments));
  const temps = { value: 0 };
  const bruit = { value: texteBruit(THREE) };

  // Fond les maillages fixes, enfants directs de « parent », par matériau. exclus : objets
  // qui bougent seuls (pièces qui tournent, chair qui pulse à part, onde...).
  function fondre(parent, exclus = []) {
    if (!fusion) return;
    const parMat = new Map();
    for (const c of [...parent.children]) {
      if (!c.isMesh || exclus.includes(c) || c.children.length) continue;
      if (!parMat.has(c.material)) parMat.set(c.material, []);
      parMat.get(c.material).push(c);
    }
    for (const [mat, liste] of parMat) {
      if (liste.length < 2) continue;
      const geos = liste.map((c) => {
        c.updateMatrix();
        let geo = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        geo = geo.applyMatrix4(c.matrix);
        for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(n)) geo.deleteAttribute(n);
        geo.clearGroups();
        return geo;
      });
      const fondu = fusion(geos, false);
      if (!fondu) continue;
      for (const c of liste) parent.remove(c);
      const m = new THREE.Mesh(fondu, mat);
      m.castShadow = false;
      parent.add(m);
    }
  }
  // Hauteur du sommet du modèle (repère du groupe, sans sa propre rotation).
  function sommet(g) {
    const r = g.rotation.clone();
    g.rotation.set(0, 0, 0);
    g.updateMatrixWorld(true);
    const b = new THREE.Box3(), bm = new THREE.Box3();
    g.traverse((o) => {
      if (!o.isMesh || o.material.blending === THREE.AdditiveBlending) return; // lueurs et voiles exclus
      o.geometry.computeBoundingBox();
      bm.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      b.union(bm);
    });
    g.rotation.copy(r);
    g.updateMatrixWorld(true);
    return Number.isFinite(b.max.y) ? b.max.y : 0;
  }
  const inclinaison = -THREE.MathUtils.degToRad(elevation); // plan tourné vers la caméra

  // --- Textures procédurales ------------------------------------------------------------
  function texCoque(graine, rouille, base = 140) {
    const s = 512, cv = document.createElement('canvas');
    cv.width = cv.height = s;
    const g = cv.getContext('2d');
    const a = creerAlea(graine);
    g.fillStyle = `rgb(${base},${base + 8},${base + 14})`;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      const w = 20 + a() * 140, h = 12 + a() * 80, x = a() * s, y = a() * s, v = (base - 20 + a() * 60) | 0;
      g.fillStyle = `rgb(${v},${v + 6},${v + 12})`; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(20,24,28,.85)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${a() * 0.12})`; g.fillRect(a() * s, a() * s, 2 + a() * 10, 1 + a() * 3); }
    for (let i = 0; i < rouille; i++) {
      const x = a() * s, y = a() * s, rr = 8 + a() * 50;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, 'rgba(110,50,20,.75)'); gr.addColorStop(1, 'rgba(110,50,20,0)');
      g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    for (let i = 0; i < 140; i++) { g.fillStyle = 'rgba(30,34,38,.9)'; g.beginPath(); g.arc(a() * s, a() * s, 1.4, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  function texGlow() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  // Anneau de glyphes de la porte ancienne : signes anguleux, lueur froide.
  function texGlyphes() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 64);
    const a = creerAlea(4471);
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'square';
    for (let k = 0; k < 28; k++) {
      const x0 = k * (1024 / 28) + 8;
      g.beginPath();
      for (let s = 0; s < 4; s++) {
        const x = x0 + Math.floor(a() * 4) * 6, y = 14 + Math.floor(a() * 4) * 10;
        g.moveTo(x, y); g.lineTo(x + (a() < 0.5 ? 18 : 0), y + (a() < 0.5 ? 0 : 18));
      }
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    return t;
  }
  function texPoint(texte, couleur) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.strokeStyle = couleur; g.lineWidth = 6;
    g.beginPath(); g.arc(64, 64, 46, 0, Math.PI * 2); g.stroke();
    g.fillStyle = couleur; g.font = '700 70px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(texte, 64, 68);
    return new THREE.CanvasTexture(c);
  }

  const GLOW = texGlow();
  const texA = texCoque(7, 10, 150), texB = texCoque(91, 45, 130), texC = texCoque(301, 20, 110);

  // --- Matériaux partagés ---------------------------------------------------------------
  const m = {
    coque: new THREE.MeshStandardMaterial({ map: texA, metalness: 0.75, roughness: 0.48 }),
    sombre: new THREE.MeshStandardMaterial({ color: 0x2a3036, metalness: 0.8, roughness: 0.55 }),
    noir: new THREE.MeshStandardMaterial({ color: 0x101316, metalness: 0.6, roughness: 0.7 }),
    epave: new THREE.MeshStandardMaterial({ map: texB, metalness: 0.7, roughness: 0.72, color: 0x9a9a9a }),
    brule: new THREE.MeshStandardMaterial({ color: 0x07080a, metalness: 0.3, roughness: 1, emissive: 0x2a0a00, emissiveIntensity: 0.6 }),
    station: new THREE.MeshStandardMaterial({ map: texC, metalness: 0.7, roughness: 0.5, color: 0xa8b4b0 }),
    lampe: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, 0.6) }),
    cabine: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.8, 0.25) }),
    vert: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.6, 0.7) }),
    rouge: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.3, 0.25) }),
    blanc: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.5, 2.4) }),
    tuyere: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.4, 1.2) }),
  };
  // Chair de l'essaim : sombre, veinée, pulse en rouge (emissive animé par o.maj).
  const chair = new THREE.MeshStandardMaterial({ color: 0x1a0a0c, roughness: 0.85, metalness: 0.05, emissive: 0x7a0a10, emissiveIntensity: 0.5, flatShading: true });

  const glow = (col, taille, op = 1) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: col, blending: THREE.AdditiveBlending, transparent: true, opacity: op, depthWrite: false }));
    s.scale.set(taille, taille, 1);
    return s;
  };
  const boite = (w, h, d, mat, x, y, z, ry = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set(x, y, z); b.rotation.y = ry;
    return b;
  };
  const extrude = (pts, prof, mat, bev = 0.4) => {
    const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    const g = new THREE.ExtrudeGeometry(sh, { depth: prof, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 });
    g.center(); g.rotateX(-Math.PI / 2);
    return new THREE.Mesh(g, mat);
  };
  const cylindreX = (r1, r2, l, mat, x, y, z, n = 14) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, n), mat);
    c.rotation.z = Math.PI / 2; c.position.set(x, y, z);
    return c;
  };

  // --- Vaisseau du joueur ---------------------------------------------------------------
  // Canonnière de récupération (E2f) : coque claire à panneaux, pont gris acier, livrée
  // rouille de la charte (#c8642c : nez, bouts d'aile, bagues des moteurs, comme les bandes de la
  // console), verrière ambre, deux moteurs à tuyère incandescente, deux canons sous les
  // ailes et une tourelle dorsale qui pivote (userData.tourelle, angle local en y).
  // userData.bouches : bouts des canons et de la tourelle (repère du corps), pour les tirs.
  const texV = (() => {
    const t = 256, cv = document.createElement('canvas');
    cv.width = cv.height = t;
    const g = cv.getContext('2d');
    const a = creerAlea(4471);
    g.fillStyle = 'rgb(176,182,188)'; g.fillRect(0, 0, t, t);
    // Grandes plaques régulières, teintes à peine différentes, joints sombres.
    for (let y = 0; y < t; y += 64) for (let x = 0; x < t; x += 64) {
      const v = (168 + a() * 22) | 0;
      g.fillStyle = `rgb(${v},${v + 5},${v + 10})`; g.fillRect(x + 1, y + 1, 62, 62);
      if (a() < 0.5) { g.fillStyle = `rgba(20,24,28,.18)`; g.fillRect(x + 8, y + 8, 20 + a() * 20, 4); }
    }
    g.strokeStyle = 'rgba(28,32,36,.9)'; g.lineWidth = 2;
    for (let k = 0; k <= t; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, t); g.moveTo(0, k); g.lineTo(t, k); g.stroke(); }
    // Usure légère : traînées sombres, rivets.
    for (let k = 0; k < 160; k++) { g.fillStyle = `rgba(0,0,0,${a() * 0.08})`; g.fillRect(a() * t, a() * t, 4 + a() * 16, 1 + a() * 2); }
    g.fillStyle = 'rgba(40,44,48,.8)';
    for (let k = 0; k < 64; k += 8) for (const y of [4, 60]) { g.fillRect(k * 4 + 3, y, 2, 2); }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.12, 0.12);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  })();
  const mv = {
    coque: new THREE.MeshStandardMaterial({ map: texV, metalness: 0.55, roughness: 0.42 }),
    pont: new THREE.MeshStandardMaterial({ color: 0x4c555e, metalness: 0.7, roughness: 0.5 }),
    verre: new THREE.MeshStandardMaterial({ color: 0x140c04, metalness: 0.9, roughness: 0.2, emissive: 0xff9a30, emissiveIntensity: 0.45 }),
    livree: new THREE.MeshStandardMaterial({ color: 0xc8642c, metalness: 0.35, roughness: 0.45, emissive: 0x2a0c00, emissiveIntensity: 0.5 }),
    bague: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.5, 0.45) }),
  };
  // Plaque extrudée posée à plat : points [x, z] (vrais côtés), hauteur prof, base à y.
  const plaque = (pts, prof, mat, y = 0, bev = 0.25) => {
    const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1])));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: prof, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, y, 0);
    return new THREE.Mesh(geo, mat);
  };
  function vaisseau(modele = 'canonniere') {
    if (modele !== 'canonniere') return construireVaisseau(modele, { THREE, plaque, boite, cylindreX, glow, fondre, mv, m });
    const g = new THREE.Group();
    const corps = new THREE.Group();
    g.add(corps);
    // Fuselage en flèche, nez de livrée, pont dorsal sombre, verrière ambre.
    corps.add(plaque([[-5, -1.5], [-1.5, -2.1], [3, -1.35], [6.6, 0], [3, 1.35], [-1.5, 2.1], [-5, 1.5]], 1.2, mv.coque, -0.6, 0.3));
    corps.add(plaque([[4.9, -0.7], [7.1, 0], [4.9, 0.7], [5.4, 0]], 1.3, mv.livree, -0.6, 0.25));
    corps.add(plaque([[-4.4, -1], [1.2, -0.85], [3.6, 0], [1.2, 0.85], [-4.4, 1]], 0.55, mv.pont, 0.75, 0.2));
    // Bande de livrée sur le pont, de la verrière à la poupe.
    corps.add(boite(5, 0.12, 0.34, mv.livree, -1.6, 1.55, 0));
    const verriere = plaque([[1.3, -0.5], [2.8, -0.42], [3.5, 0], [2.8, 0.42], [1.3, 0.5]], 0.32, mv.verre, 1.5, 0.12);
    corps.add(verriere);
    corps.add(boite(0.16, 0.42, 1.05, mv.pont, 1.2, 1.7, 0));
    // Quille sous le ventre.
    corps.add(boite(7, 0.5, 0.8, mv.pont, 0.3, -1.0, 0));
    const moteurs = [], feux = [], bouches = [];
    for (const s of [-1, 1]) {
      // Aile en flèche, bout de livrée.
      corps.add(plaque([[-3.6, s * 1.6], [1.4, s * 1.6], [-1.6, s * 5.7], [-4.4, s * 6.1]], 0.36, mv.coque, -0.25, 0.18));
      corps.add(plaque([[-1.9, s * 5.2], [-1.6, s * 5.7], [-4.4, s * 6.1], [-4.5, s * 5.5]], 0.4, mv.livree, -0.27, 0.12));
      // Nervures de l'aile.
      corps.add(boite(3.4, 0.14, 0.18, mv.pont, -1.4, 0.32, s * 3.1, s * 0.5));
      // Nacelle : corps, bague de livrée, anneau incandescent, tuyère, flamme.
      corps.add(cylindreX(0.82, 0.98, 3.8, mv.pont, -3.7, 0.15, s * 2.5));
      corps.add(cylindreX(1.02, 1.02, 0.45, mv.livree, -2.5, 0.15, s * 2.5));
      corps.add(cylindreX(1.04, 1.04, 0.14, mv.bague, -5.45, 0.15, s * 2.5));
      const tuy = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), m.tuyere);
      tuy.rotation.y = -Math.PI / 2; tuy.position.set(-5.62, 0.15, s * 2.5); corps.add(tuy);
      const fl = glow(0xffa860, 3.2, 0.8); fl.position.set(-6.2, 0.15, s * 2.5); corps.add(fl); moteurs.push(fl);
      // Canon sous l'aile.
      corps.add(cylindreX(0.17, 0.17, 3.4, mv.pont, 1.3, -0.35, s * 3.6, 8));
      corps.add(boite(1.2, 0.45, 0.6, mv.pont, -0.6, -0.35, s * 3.6));
      corps.add(cylindreX(0.22, 0.22, 0.3, mv.livree, 2.9, -0.35, s * 3.6, 8));
      bouches.push(new THREE.Vector3(3.1, -0.35, s * 3.6));
      // Feux de navigation en bout d'aile.
      const nav = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), s > 0 ? m.vert : m.rouge);
      nav.position.set(-3.6, 0.3, s * 6.25); corps.add(nav);
      const halo = glow(s > 0 ? 0x40ff60 : 0xff3030, 2.2, 0.9); halo.position.copy(nav.position); corps.add(halo);
      feux.push({ sprite: halo, base: 0.9, rythme: 0 });
      // Projecteurs ambre de part et d'autre du nez ; prises d'air sombres.
      const proj = glow(0xffc070, 1.2, 0.85); proj.position.set(3.4, 0.4, s * 1.05); corps.add(proj);
      corps.add(boite(1.6, 0.35, 0.5, m.noir, -0.6, 0.72, s * 1.55));
    }
    // Feu blanc de poupe (éclat bref) et antenne.
    corps.add(boite(0.1, 1.2, 0.1, mv.pont, -4, 1.6, -0.55));
    const poupe = glow(0xffffff, 2.4, 0); poupe.position.set(-5.2, 1.1, 0); corps.add(poupe);
    feux.push({ sprite: poupe, base: 1, rythme: 1 });
    fondre(corps);
    // Tourelle dorsale (pièce mobile, hors fusion) : socle, tête, deux tubes.
    const tourelle = new THREE.Group();
    tourelle.position.set(-2.2, 1.35, 0);
    tourelle.add(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.35, 14), mv.pont));
    const tete = boite(1.5, 0.55, 1.15, mv.coque, 0.1, 0.42, 0);
    tourelle.add(tete);
    for (const s of [-1, 1]) {
      const tube = cylindreX(0.11, 0.11, 1.8, mv.pont, 1.4, 0.45, s * 0.24, 8);
      tourelle.add(tube);
    }
    tourelle.add(boite(0.5, 0.08, 1.02, mv.livree, -0.25, 0.66, 0));
    corps.add(tourelle);
    bouches.push(new THREE.Vector3(2.3, 0.45, 0)); // bout des tubes, repère de la tourelle
    g.userData = { corps, moteurs, feux, cabine: verriere, tourelle, bouches, rayon: 8, tourne: [], modele: 'canonniere', reperes: REPERES.canonniere };
    return g;
  }

  // --- Épave : croiseur brisé (trois silhouettes tirées d'une graine) -------------------
  function epave(graine) {
    const a = creerAlea(graine);
    const g = new THREE.Group();
    const L = 0.85 + a() * 0.35;
    const coque = extrude([[-26, -5], [-14, -7.5], [10, -6.5], [18, -9], [30, -6], [36, 0], [30, 6], [18, 9], [10, 6.5], [-14, 7.5], [-26, 5]].map((p) => [p[0] * L, p[1]]), 6, m.epave, 1);
    g.add(coque);
    // Cassure : la poupe est détachée, décalée et tordue.
    const poupe = extrude([[-12, -5], [0, -6], [3, 0], [0, 6], [-12, 5]], 5, m.epave, 0.8);
    poupe.position.set(-34 * L - 6, -1.5, (a() - 0.5) * 6); poupe.rotation.y = (a() - 0.5) * 0.7; poupe.rotation.z = (a() - 0.5) * 0.3;
    g.add(poupe);
    const pont = extrude([[-6, -3], [6, -2.5], [9, 0], [6, 2.5], [-6, 3]], 4, m.epave, 0.6);
    pont.position.set(6 * L, 4.6, 0); g.add(pont);
    g.add(boite(4, 5, 3, m.epave, 4 * L, 8.5, 0));
    for (const s of [-1, 1]) g.add(cylindreX(2.4, 2.8, 10, m.sombre, -34 * L - 14, -1.5, s * 3.5 + poupe.position.z, 16));
    g.add(boite(8, 7, 6, m.brule, -8 * L, 1.5, 5.5, 0.3));
    g.add(boite(6, 6, 5, m.brule, 20 * L, 1, -6.5, -0.4));
    g.add(boite(5, 3, 4, m.brule, -18 * L, 3.2, -2, 0.2));
    // Côtes de coque à nu au bord de la cassure.
    for (let k = 0; k < 6; k++) { const c = boite(0.6, 6 + a() * 3, 0.6, m.sombre, -27 * L, 1, -6 + k * 2.4); c.rotation.z = (a() - 0.5) * 0.6; g.add(c); }
    for (let i = 0; i < 40; i++) {
      g.add(boite(0.6 + a() * 3, 0.5 + a() * 1.5, 0.6 + a() * 2.5, a() < 0.6 ? m.sombre : m.epave, (-24 + a() * 54) * L, 3.4 + a() * 0.6, (a() - 0.5) * 12, a()));
    }
    const lampes = [];
    for (const p of [[-8, 4, 6], [20, 4, -6.5], [8, 11.5, 0], [30, 3.5, 2], [-18, 5, -2], [-2, 3.6, -5]]) {
      p[0] *= L;
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), m.lampe);
      l.position.set(...p); g.add(l);
      const s = glow(0xff9a30, 7, 0.9); s.position.set(...p); g.add(s);
      lampes.push({ sprite: s, base: 0.9, ph: a() * 10, pos: new THREE.Vector3(...p) });
    }
    const tourne = [];
    for (let i = 0; i < 16; i++) {
      const d = boite(0.5 + a() * 2.5, 0.4 + a() * 1.2, 0.5 + a() * 2, a() < 0.5 ? m.epave : m.sombre, 38 * L + a() * 16, (a() - 0.5) * 6, (a() - 0.5) * 16, a() * 3);
      d.rotation.x = a() * 3; g.add(d);
      tourne.push({ objet: d, axe: 'x', vitesse: (a() - 0.5) * 0.6 });
    }
    fondre(g, tourne.map((t) => t.objet));
    g.rotation.z = -0.06; g.rotation.x = 0.05;
    g.userData = { rayon: 40 * L, haut: sommet(g), lampes, tourne, etincelles: [new THREE.Vector3(-8 * L, 4, 6), new THREE.Vector3(20 * L, 4, -6.5)], derive: 0.004 };
    return g;
  }

  // --- Planète : sphère en shader (bandes, taches), atmosphère, anneau --------------------
  const planeteVert = 'varying vec3 vN;varying vec3 vP;varying vec3 vW;void main(){vN=normalize(mat3(modelMatrix)*normal);vP=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  const matPlanete = new THREE.ShaderMaterial({
    uniforms: { uT: temps, uBruit: bruit, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(-0.6, 0.55, 0.3).normalize() }, uGraine: { value: 0 } },
    vertexShader: planeteVert,
    fragmentShader: BRUIT_T + `uniform vec3 uA;uniform vec3 uB;uniform vec3 uSun;uniform float uT;uniform float uGraine;varying vec3 vN;varying vec3 vP;varying vec3 vW;void main(){
      vec3 p=normalize(vP);float n=fbmT(p*vec3(2.5,8.,2.5)+vec3(uGraine,0.,uT*.02));float d=fbmT(p*9.+n*2.+uGraine);
      vec3 c=mix(uA*.25,uA,smoothstep(.3,.7,n));c=mix(c,uB,smoothstep(.6,.8,d)*.7);
      vec3 V=normalize(cameraPosition-vW);float l=max(dot(vN,uSun),0.);float fr=pow(1.-max(dot(vN,V),0.),2.5);
      c=c*(.12+.9*l)+uB*fr*.6;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
  const matAtmo = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color() } }, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: 'varying vec3 vN;varying vec3 vW;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform vec3 uC;varying vec3 vN;varying vec3 vW;void main(){vec3 V=normalize(cameraPosition-vW);float i=pow(max(.0,.62+dot(vN,V)),5.0);gl_FragColor=vec4(uC*i*2.2,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const matAnneau = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color() } }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 uC;varying vec2 vU;void main(){vec2 q=vU-.5;float r=length(q)*2.;float b=.5+.5*sin(r*90.);float a=smoothstep(.62,.66,r)*(1.-smoothstep(.96,1.,r))*(.25+.45*b);gl_FragColor=vec4(uC*(.6+.6*b),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const geoSphere = new THREE.SphereGeometry(1, seg(64), seg(48));
  const geoAnneau = new THREE.RingGeometry(1.3, 2.1, seg(96), 1);
  {
    // UV radiales pour le shader de l'anneau (centre = 0,5).
    const p = geoAnneau.attributes.position, uv = geoAnneau.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 4.2, 0.5 + p.getY(i) / 4.2);
  }
  function planete(graine) {
    const a = creerAlea(graine);
    const g = new THREE.Group();
    const h = a(), r = 7 + a() * 5;
    const mat = matPlanete.clone();
    mat.uniforms.uT = temps;
    mat.uniforms.uBruit = bruit;
    mat.uniforms.uA.value.setHSL(h, 0.45 + a() * 0.3, 0.28 + a() * 0.12);
    mat.uniforms.uB.value.setHSL((h + 0.08 + a() * 0.15) % 1, 0.6, 0.55);
    mat.uniforms.uGraine.value = a() * 50;
    const sph = new THREE.Mesh(geoSphere, mat);
    sph.scale.setScalar(r); g.add(sph);
    const atmo = new THREE.Mesh(geoSphere, matAtmo.clone());
    atmo.material.uniforms.uC.value.copy(mat.uniforms.uB.value);
    atmo.scale.setScalar(r * 1.09); g.add(atmo);
    if (a() < 0.7) {
      const an = new THREE.Mesh(geoAnneau, matAnneau.clone());
      an.material.uniforms.uC.value.setHSL((h + 0.5) % 1, 0.25, 0.65);
      an.scale.setScalar(r); an.rotation.x = -Math.PI / 2 + 0.35 + a() * 0.4; an.rotation.y = (a() - 0.5) * 0.6;
      g.add(an);
    }
    g.userData = { rayon: r * 1.6, haut: r * 1.1, tourne: [{ objet: sph, axe: 'y', vitesse: 0.05 + a() * 0.08 }] };
    return g;
  }

  // --- Marchand nomade : station hexagonale éclairée en vert ------------------------------
  function marchand() {
    const g = new THREE.Group();
    const anneau = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 3, 6, 1, true), m.station);
    g.add(anneau);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 7, 6), m.station));
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(12.6, 12.6, 0.6, 6), m.sombre)).position.y = 1.7;
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2 + Math.PI / 6;
      const bras = boite(8, 0.8, 0.8, m.sombre, Math.cos(ang) * 8, 0, Math.sin(ang) * 8, -ang);
      g.add(bras);
      const f = glow(0x62e36c, 4, 0.9); f.position.set(Math.cos(ang) * 12.5, 1.6, Math.sin(ang) * 12.5); g.add(f);
      // Conteneurs amarrés.
      if (k % 2) g.add(boite(3, 2, 2, m.coque, Math.cos(ang) * 15, 0, Math.sin(ang) * 15, -ang));
    }
    const fanal = glow(0x7dff8a, 10, 0.8); fanal.position.y = 5; g.add(fanal);
    const toit = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 4, 3, 6), m.vert); toit.position.y = 5; g.add(toit);
    fondre(g);
    g.userData = { rayon: 16, haut: sommet(g), tourne: [{ objet: g, axe: 'y', vitesse: 0.08 }], lampes: [{ sprite: fanal, base: 0.8, ph: 0, doux: true }] };
    return g;
  }

  // --- Nid et nid-mère : masse organique sombre qui pulse en rouge -----------------------
  function masse(graine, rayon, detail) {
    const geo = new THREE.IcosahedronGeometry(rayon, detail);
    const p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const h = Math.sin(v.x * 1.9 + v.y * 2.7 + v.z * 3.1 + graine) * 43758.5;
      const n = 0.78 + 0.32 * (h - Math.floor(h)) + 0.15 * Math.sin(v.x * 0.9 + v.z * 1.3 + graine);
      v.multiplyScalar(n); v.y *= 0.6;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }
  const geoNid = masse(1.3, 9, 2);
  const geoNidMere = masse(7.7, 15, 3);
  const geoBulbe = masse(3.1, 2.2, 1);
  function nid(mere) {
    const g = new THREE.Group();
    const mat = chair.clone();
    const corps = new THREE.Mesh(mere ? geoNidMere : geoNid, mat);
    g.add(corps);
    const a = creerAlea(mere ? 77 : 55);
    const n = mere ? 9 : 5, R = mere ? 15 : 9;
    for (let k = 0; k < n; k++) {
      const ang = a() * Math.PI * 2, d = R * (0.6 + a() * 0.5);
      const b = new THREE.Mesh(geoBulbe, mat);
      b.position.set(Math.cos(ang) * d, 1 + a() * 3, Math.sin(ang) * d); b.scale.setScalar(0.8 + a() * 1.3);
      g.add(b);
    }
    // Œil rouge au cœur, et halo (plus grand autour du nid-mère).
    const coeur = glow(0xff2a20, mere ? 16 : 8, 0.8); coeur.position.y = mere ? 6 : 4; g.add(coeur);
    const lampes = [{ sprite: coeur, base: 0.8, ph: a() * 6, doux: true }];
    if (mere) { const h = glow(0xb0101a, 70, 0.45); h.position.y = -4; g.add(h); lampes.push({ sprite: h, base: 0.45, ph: 1, doux: true }); }
    fondre(g, [corps]);
    g.userData = { rayon: R * 1.3, haut: sommet(g), pulse: [{ materiau: mat, base: mere ? 0.8 : 0.55, vitesse: mere ? 1.6 : 2.1 }], lampes, tourne: [{ objet: corps, axe: 'y', vitesse: 0.03 }] };
    return g;
  }

  // --- Signal : balise qui clignote ------------------------------------------------------
  function signal() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 14, 8), m.sombre)).position.y = 3;
    g.add(new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 0), m.coque)).position.y = -4;
    for (const s of [-1, 1]) g.add(boite(6, 0.3, 0.3, m.sombre, 0, 6, 0, s > 0 ? 0 : Math.PI / 2));
    const feu = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), m.lampe); feu.position.y = 10.4; g.add(feu);
    const f = glow(0xffc060, 9, 1); f.position.y = 10.4; g.add(f);
    // Anneau d'onde au sol (pulse).
    const onde = new THREE.Mesh(new THREE.RingGeometry(5, 5.6, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.6), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    onde.rotation.x = -Math.PI / 2; g.add(onde);
    fondre(g, [onde]);
    g.userData = { rayon: 10, haut: sommet(g), lampes: [{ sprite: f, base: 1, ph: 0, clignote: true }], onde };
    return g;
  }

  // --- Anomalie : distorsion lumineuse (disque qui tourbillonne) --------------------------
  const matAnomalie = new THREE.ShaderMaterial({
    uniforms: { uT: temps, uBruit: bruit }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: BRUIT_T + `uniform float uT;varying vec2 vU;void main(){vec2 q=vU-.5;float r=length(q)*2.;float a=atan(q.y,q.x);
      float s=fbmT(vec3(a*1.6+r*5.-uT*.9,r*3.,uT*.2));float b=smoothstep(1.,.15,r)*smoothstep(.0,.25,r);
      float fil=pow(.5+.5*sin(a*3.+r*14.-uT*2.+s*5.),6.);
      vec3 c=mix(vec3(.25,.55,1.3),vec3(1.2,.5,1.4),s)*(s*.9+fil*.8)*b;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
  const geoPlan = new THREE.PlaneGeometry(1, 1);
  function anomalie() {
    const g = new THREE.Group();
    const d = new THREE.Mesh(geoPlan, matAnomalie);
    d.scale.setScalar(34); d.rotation.x = -Math.PI / 2; g.add(d);
    const d2 = new THREE.Mesh(geoPlan, matAnomalie);
    d2.scale.setScalar(20); d2.rotation.x = inclinaison; d2.position.y = 4; g.add(d2);
    const c = glow(0x9fb8ff, 12, 0.7); c.position.y = 4; g.add(c);
    g.userData = { rayon: 14, haut: sommet(g), tourne: [{ objet: d, axe: 'z', vitesse: 0.4 }], lampes: [{ sprite: c, base: 0.7, ph: 2, doux: true }] };
    return g;
  }

  // --- Sorties -----------------------------------------------------------------------------
  const matDisque = new THREE.ShaderMaterial({
    uniforms: { uT: temps, uBruit: bruit }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: BRUIT_T + `uniform float uT;varying vec2 vU;void main(){vec2 q=vU-.5;float r=length(q)*2.;float a=atan(q.y,q.x);
      float n=fbmT(vec3(a*2.+uT*.8-r*6.,r*8.,uT*.1));float band=smoothstep(.34,.42,r)*(1.-smoothstep(.8,1.,r));
      float hot=1.-smoothstep(.36,.75,r);vec3 c=mix(vec3(1.6,.35,.05),vec3(3.2,1.9,.8),hot)*(.35+n*1.1)*band;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
  const matFaille = new THREE.ShaderMaterial({
    uniforms: { uT: temps, uBruit: bruit }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: BRUIT_T + `uniform float uT;varying vec2 vU;void main(){vec2 q=vU-.5;
      float bord=fbmT(vec3(q.y*7.,uT*.4,1.))-.5;float x=q.x-bord*.18*(1.-abs(q.y)*2.);
      float largeur=.035*(1.-pow(abs(q.y)*2.,2.));float coeur=1.-smoothstep(0.,largeur,abs(x));
      float halo=(1.-smoothstep(0.,largeur*6.+.02,abs(x)))*(1.-abs(q.y)*2.);
      float n=fbmT(vec3(q*12.,uT*.6));vec3 c=vec3(2.6,2.,3.2)*coeur+vec3(.7,.35,1.2)*halo*(.5+n);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
  const matPortail = new THREE.ShaderMaterial({
    uniforms: { uT: temps, uBruit: bruit }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: BRUIT_T + `uniform float uT;varying vec2 vU;void main(){vec2 q=vU-.5;float r=length(q)*2.;
      float n=fbmT(vec3(q*5.,uT*.25));float b=(1.-smoothstep(.7,1.,r));vec3 c=vec3(.25,.6,.9)*n*b*.9+vec3(.6,.9,1.2)*pow(n,3.)*b;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
  const texG = texGlyphes();
  function troudenoir() {
    const g = new THREE.Group();
    const trou = new THREE.Mesh(geoSphere, new THREE.MeshBasicMaterial({ color: 0x000000 }));
    trou.scale.setScalar(9); g.add(trou);
    const disque = new THREE.Mesh(geoPlan, matDisque);
    disque.scale.setScalar(64); disque.rotation.x = -Math.PI / 2 + 0.28; g.add(disque);
    const lentille = new THREE.Mesh(geoPlan, matDisque);
    lentille.scale.setScalar(30); lentille.rotation.x = inclinaison; g.add(lentille);
    const h = glow(0xff7a2a, 46, 0.45); g.add(h);
    g.userData = { rayon: 30, haut: sommet(g), tourne: [{ objet: disque, axe: 'z', vitesse: 0.5 }, { objet: lentille, axe: 'z', vitesse: -0.3 }] };
    return g;
  }
  function faille() {
    const g = new THREE.Group();
    const f = new THREE.Mesh(geoPlan, matFaille);
    f.scale.set(30, 62, 1); f.rotation.x = inclinaison; f.position.y = 8; g.add(f);
    const h = glow(0xb080ff, 40, 0.4); h.position.y = 8; g.add(h);
    for (let k = 0; k < 6; k++) {
      const e = boite(1 + k * 0.3, 0.5, 0.8, m.sombre, (k % 2 ? 1 : -1) * (5 + k * 2), -3 + k, (k - 3) * 4, k);
      g.add(e);
    }
    fondre(g, [f]);
    g.userData = { rayon: 26, haut: sommet(g), lampes: [{ sprite: h, base: 0.4, ph: 0, doux: true }] };
    return g;
  }
  function porte() {
    const g = new THREE.Group();
    const support = new THREE.Group(); support.rotation.x = inclinaison + Math.PI / 2; support.position.y = 10; g.add(support);
    const anneau = new THREE.Mesh(new THREE.TorusGeometry(22, 2.6, seg(16), seg(72)), m.station);
    anneau.rotation.x = Math.PI / 2; support.add(anneau);
    const glyphes = new THREE.Mesh(new THREE.CylinderGeometry(19.4, 19.4, 3, seg(72), 1, true),
      new THREE.MeshBasicMaterial({ map: texG, color: new THREE.Color(0.6, 1.6, 2.4), transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
    support.add(glyphes);
    const voile = new THREE.Mesh(geoPlan, matPortail); voile.scale.setScalar(40); voile.rotation.x = -Math.PI / 2; support.add(voile);
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2;
      const p = boite(4, 7, 4, m.sombre, Math.cos(ang) * 23, 0, Math.sin(ang) * 23, -ang); support.add(p);
    }
    const h = glow(0x7fc8ff, 30, 0.35); h.position.y = 10; g.add(h);
    fondre(support, [glyphes, voile]);
    g.userData = { rayon: 26, haut: sommet(g), tourne: [{ objet: glyphes, axe: 'y', vitesse: 0.12 }] };
    return g;
  }

  // --- Gardien (E3) : monolithe d'obsidienne entouré d'éclats qui tournent, œil rouge, grand
  // anneau d'alerte au sol (bien visible de loin) ------------------------------------------
  function gardien() {
    const g = new THREE.Group();
    const corps = new THREE.Mesh(new THREE.OctahedronGeometry(9, 0), m.sombre);
    corps.scale.set(1, 2.2, 1); corps.position.y = 4; g.add(corps);
    const couronne = new THREE.Group();
    const a = creerAlea(5005);
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2;
      const e = new THREE.Mesh(new THREE.TetrahedronGeometry(2.2 + a() * 1.6, 0), m.coque);
      e.position.set(Math.cos(ang) * 17, a() * 6 - 1, Math.sin(ang) * 17); e.rotation.set(a() * 3, a() * 3, a() * 3);
      couronne.add(e);
    }
    g.add(couronne);
    const oeil = glow(0xff3020, 14, 0.95); oeil.position.y = 10; g.add(oeil);
    const halo = glow(0xc02010, 80, 0.4); halo.position.y = 2; g.add(halo);
    const onde = new THREE.Mesh(new THREE.RingGeometry(22, 23.5, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.6, 0.3), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    onde.rotation.x = -Math.PI / 2; g.add(onde);
    g.userData = { rayon: 24, haut: sommet(g), tourne: [{ objet: couronne, axe: 'y', vitesse: 0.25 }], lampes: [{ sprite: oeil, base: 0.95, ph: 0, doux: true }, { sprite: halo, base: 0.4, ph: 1, doux: true }], onde };
    return g;
  }
  // --- La Source (E3, palier 20) : une masse vivante immense, halo violacé ---------------
  function source() {
    const g = nid(true);
    const h = glow(0x8a30ff, 120, 0.5); h.position.y = -2; g.add(h);
    const base = g.userData;
    g.userData = { ...base, lampes: [...base.lampes, { sprite: h, base: 0.5, ph: 2, doux: true }] };
    return g;
  }

  // Modèles de base (construits une fois, puis clonés).
  const modeles = new Map();
  function modele(cle, fabrique) {
    if (!modeles.has(cle)) modeles.set(cle, fabrique());
    return modeles.get(cle);
  }
  // Copie d'un modèle : les géométries et matériaux sont partagés, sauf ceux des lampes,
  // des sprites et de la chair (chaque exemplaire grésille ou pulse à son rythme).
  function copie(base) {
    // clone() recopie userData par JSON : impossible quand il désigne des objets 3D (boucle,
    // ex. un modèle qui se fait tourner lui-même). On le met de côté le temps du clonage.
    const a = [], gardes = [];
    base.traverse((o) => { a.push(o); gardes.push(o.userData); o.userData = {}; });
    const c = base.clone(true);
    a.forEach((o, i) => { o.userData = gardes[i]; });
    const vers = new Map();
    const b = [];
    c.traverse((o) => b.push(o));
    a.forEach((o, i) => { vers.set(o, b[i]); b[i].userData = { ...gardes[i] }; });
    for (const o of b) if (o.isSprite) o.material = o.material.clone();
    const u = base.userData;
    const matsChair = new Map();
    const nouveaux = {
      ...u,
      lampes: u.lampes?.map((l) => ({ ...l, sprite: vers.get(l.sprite) })),
      tourne: u.tourne?.map((t) => ({ ...t, objet: vers.get(t.objet) })),
      pulse: u.pulse?.map((p) => {
        const mat = p.materiau.clone();
        matsChair.set(p.materiau, mat);
        return { ...p, materiau: mat };
      }),
      onde: u.onde ? vers.get(u.onde) : undefined,
    };
    if (matsChair.size) c.traverse((o) => { if (o.isMesh && matsChair.has(o.material)) o.material = matsChair.get(o.material); });
    if (nouveaux.onde) nouveaux.onde.material = nouveaux.onde.material.clone();
    c.userData = nouveaux;
    return c;
  }

  const inconnuTex = texPoint('?', '#ffd99a');
  const matInconnu = new THREE.SpriteMaterial({ map: inconnuTex, color: 0xffffff, transparent: true, depthWrite: false, depthTest: false });

  return {
    temps,
    bruit,
    glow,
    materiaux: m,
    texGlow: GLOW,
    vaisseau,
    poi(type, graine) {
      if (type === 'epave') return copie(modele(`epave${graine % 3}`, () => epave(deriver(5150, graine % 3))));
      if (type === 'planete') return planete(graine); // teinte propre à chaque planète
      if (type === 'marchand') return copie(modele('marchand', marchand));
      if (type === 'nid') return copie(modele('nid', () => nid(false)));
      if (type === 'nidmere') return copie(modele('nidmere', () => nid(true)));
      if (type === 'signal') return copie(modele('signal', signal));
      if (type === 'gardien') return copie(modele('gardien', gardien)); // E3
      if (type === 'source') return copie(modele('source', source)); // E3
      return copie(modele('anomalie', anomalie));
    },
    sortie(type) {
      if (type === 'troudenoir') return copie(modele('troudenoir', troudenoir));
      if (type === 'faille') return copie(modele('faille', faille));
      return copie(modele('porte', porte));
    },
    inconnu() {
      const s = new THREE.Sprite(matInconnu.clone());
      s.renderOrder = 20;
      return s;
    },
    maj(t) { temps.value = t; },
  };
}
