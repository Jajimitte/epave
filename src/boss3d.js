// Rendu des nids-mères et des gardiens (étape E9), en couche du rendu 3D (rendu3d.js,
// r.ajouterCouche), comme combat3d.js. Tout est construit en code, dans la charte :
// - nid-mère : masse de chair veinée, aplatie, qui respire ; une carapace de plaques d'os qui
//   tombent une à une pendant la première phase, puis le cœur rouge bat à nu ; des tentacules
//   qui ondulent autour ;
// - vaisseau-ruche : coque de transport allongée, mangée par la chair (côtes, épines dorsales),
//   hangars qui rougeoient avant de lâcher leur couvée, moteur rouille ;
// - croiseur relevé : longue carcasse brisée, ponts ouverts, chair accrochée aux plaques, quatre
//   tourelles qui suivent le vaisseau, réacteur pâle qui s'ouvre en deuxième phase ;
// - entité d'écho : noyau noir, anneaux de lumière froide sur trois axes, éclats en orbite ;
//   elle s'efface et reparaît ailleurs.
// Attaques annoncées au sol (zones rouges qui se remplissent, couloir de charge, trait fin
// puis rayon), projectiles lumineux à traîne (couleur propre à chaque boss), lueurs d'alerte
// (évents, hangars, bouches des tourelles). Mort : explosions en chaîne, puis le modèle reste,
// éteint (galaxie éteinte : chair grise).
// Le modèle du point d'intérêt (rendu3d.js) est masqué : celui-ci le remplace.
// Performance : quelques maillages par boss (deux boss au plus par galaxie), un lot fixe de
// marques au sol et un maillage instancié pour toutes les lueurs ; rien de créé à chaque image.
//
// const b3 = creerBoss3D(rendu, combat) ; b3.charger() (nouvelle galaxie : modèles des boss
// de combat.boss.liste) ; b3.mourir(b) (explosions) ; b3.visible(i) (essais).

const MAX_LUEURS = 360;
const COULEURS_PROJ = {
  nidmere: [2.3, 0.45, 0.38], ruche: [2.5, 0.95, 0.3], croiseur: [2.6, 1.9, 0.85], echo: [1.1, 0.95, 2.8], source: [2.5, 1.35, 0.5],
};
const COULEUR_ALERTE = { nidmere: [2.6, 0.35, 0.25], ruche: [2.8, 0.7, 0.2], croiseur: [2.8, 1.6, 0.5], echo: [1.2, 1, 2.8], source: [2.6, 1.3, 0.45] };

export function creerBoss3D(rendu, combat) {
  const I = rendu.interne;
  const { THREE, scene, camMonde, objets3d: o } = I;
  const B = combat.boss;
  const M = o.materiaux;

  // --- Outils de géométrie ---------------------------------------------------------------
  const deformer = (geo, f) => {
    const p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); }
    geo.computeVertexNormals();
    return geo;
  };
  const bosse = (v, k, a) => Math.sin(v.x * k + v.z * k * 0.7 + a) * Math.cos(v.y * k * 1.3 - v.z * k * 0.4);

  // Matériaux propres aux boss (émissifs animés), un par boss.
  const chair = () => new THREE.MeshStandardMaterial({ color: 0x3a0d10, roughness: 0.5, metalness: 0.1, emissive: 0x5a0a10, emissiveIntensity: 0.6, flatShading: true });
  const os = new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 0.75, metalness: 0.05, flatShading: true });
  const acier = M.coque || new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.5, metalness: 0.7 });
  const sombre = M.sombre || new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.6, metalness: 0.6 });
  const additif = (c, op = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });

  // --- Modèles (unités du monde, haut du modèle sous le plan du vaisseau) -----------------
  function nidmere() {
    const g = new THREE.Group();
    const mat = chair();
    const corps = new THREE.Mesh(deformer(new THREE.IcosahedronGeometry(150, 3), (v) => {
      const h = bosse(v, 0.035, 1.3) * 0.14 + bosse(v, 0.09, 4.1) * 0.05;
      v.multiplyScalar(1 + h); v.y *= 0.5;
    }), mat);
    g.add(corps);
    // Cœur : sphère émissive au sommet, sous la carapace.
    const matCoeur = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.25, 0.18) });
    const coeur = new THREE.Mesh(new THREE.IcosahedronGeometry(48, 2), matCoeur);
    coeur.position.y = 52; g.add(coeur);
    // Carapace : plaques d'os autour du sommet.
    const plaques = [];
    const geoPlaque = deformer(new THREE.DodecahedronGeometry(62, 0), (v) => { v.y *= 0.3; v.x *= 1.15; });
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2 + (k % 2) * 0.2, r = k < 6 ? 52 : 108, y = k < 6 ? 78 : 50;
      const p = new THREE.Mesh(geoPlaque, os);
      p.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      p.rotation.set(Math.sin(ang) * (k < 6 ? 0.35 : 0.7), -ang, Math.cos(ang) * (k < 6 ? 0.35 : 0.7));
      p.userData.base = p.position.clone(); p.userData.ang = ang;
      g.add(p); plaques.push(p);
    }
    // Tentacules : cônes qui ondulent autour de la base.
    const tentacules = [];
    const geoT = new THREE.ConeGeometry(16, 230, 6); geoT.rotateZ(-Math.PI / 2); geoT.translate(115, 0, 0);
    for (let k = 0; k < 9; k++) {
      const t = new THREE.Mesh(geoT, mat);
      const ang = (k / 9) * Math.PI * 2 + 0.3;
      t.position.set(Math.cos(ang) * 120, -10, Math.sin(ang) * 120);
      t.rotation.y = -ang; t.userData.ang = ang;
      g.add(t); tentacules.push(t);
    }
    // Évents à spores (lueurs) autour du cœur.
    const events = [0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 95, 70, Math.sin(a) * 95); });
    return { g, mat, coeur, matCoeur, plaques, tentacules, events, haut: 120, coeurY: 52 };
  }

  function ruche() {
    const g = new THREE.Group();
    const mat = chair();
    const coque = new THREE.Mesh(deformer(new THREE.IcosahedronGeometry(100, 2), (v) => {
      v.x *= 2.2; v.y *= 0.55; v.z *= 0.85;
      const h = bosse(v, 0.05, 2) * 0.08; v.multiplyScalar(1 + h);
      if (v.x > 120) { v.z *= 0.7; v.y *= 0.8; } // proue effilée
    }), mat);
    g.add(coque);
    // Plaques de l'ancien transport encore accrochées (acier) et côtes de chair.
    for (let k = 0; k < 5; k++) {
      const x = -150 + k * 70;
      const cote = new THREE.Mesh(new THREE.TorusGeometry(80 - Math.abs(x) * 0.18, 9, 5, 14, Math.PI), os);
      cote.position.set(x, 4, 0); cote.rotation.set(0, Math.PI / 2, 0); cote.scale.set(1, 0.7, 1);
      g.add(cote);
    }
    for (const s of [-1, 1]) {
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(170, 12, 46), acier);
      plaque.position.set(-20, 20, s * 70); plaque.rotation.set(s * 0.25, 0, 0.04 * s); g.add(plaque);
      const plaque2 = new THREE.Mesh(new THREE.BoxGeometry(90, 10, 36), sombre);
      plaque2.position.set(110, 14, s * 52); plaque2.rotation.set(s * 0.3, 0.2 * s, 0); g.add(plaque2);
    }
    // Épines dorsales.
    const geoE = new THREE.ConeGeometry(9, 70, 5);
    for (let k = 0; k < 6; k++) { const e = new THREE.Mesh(geoE, os); e.position.set(-140 + k * 52, 50, 0); e.rotation.z = -0.5; g.add(e); }
    // Moteur arrière (anneau rouille).
    const moteur = new THREE.Mesh(new THREE.TorusGeometry(34, 8, 6, 18), sombre);
    moteur.position.set(-225, 0, 0); moteur.rotation.y = Math.PI / 2; g.add(moteur);
    const hangars = [[-60, 76], [40, 72], [-60, -76], [40, -72]].map(([x, z]) => new THREE.Vector3(x, 18, z));
    const proue = new THREE.Vector3(210, 10, 0), poupe = new THREE.Vector3(-235, 0, 0);
    return { g, mat, hangars, proue, poupe, haut: 70 };
  }

  function croiseur() {
    const g = new THREE.Group();
    const mat = chair();
    // Coque en tronçons, avec des brèches.
    const troncons = [[-330, 140, 120], [-170, 150, 150], [0, 150, 160], [170, 150, 150], [320, 120, 110]];
    troncons.forEach(([x, l, w], k) => {
      const t = new THREE.Mesh(new THREE.BoxGeometry(l, 54, w), k === 2 ? sombre : acier);
      t.position.set(x, 0, (k % 2 ? 6 : -4)); t.rotation.set(0.02 * (k - 2), 0.03 * (k % 3 - 1), 0.04 * (k - 2)); g.add(t);
      const pont = new THREE.Mesh(new THREE.BoxGeometry(l * 0.8, 16, w * 0.55), sombre);
      pont.position.set(x, 34, 0); g.add(pont);
    });
    // Proue brisée (coin) et poupe.
    const proue = new THREE.Mesh(new THREE.ConeGeometry(70, 160, 4), acier);
    proue.rotation.z = -Math.PI / 2; proue.position.set(460, 0, 0); proue.scale.set(1, 1, 0.6); g.add(proue);
    const pont = new THREE.Mesh(new THREE.BoxGeometry(90, 50, 70), sombre); pont.position.set(-250, 58, 0); g.add(pont);
    for (const s of [-1, 1]) { const m2 = new THREE.Mesh(new THREE.CylinderGeometry(26, 30, 60, 10), sombre); m2.rotation.z = Math.PI / 2; m2.position.set(-420, 0, s * 42); g.add(m2); }
    // Chair accrochée à la carcasse.
    const geoC = deformer(new THREE.IcosahedronGeometry(40, 1), (v) => { v.y *= 0.5; v.multiplyScalar(1 + bosse(v, 0.15, 1) * 0.2); });
    [[-120, 50, 30], [60, 48, -40], [250, 40, 20], [-300, 40, -30], [140, 44, 55]].forEach(([x, y, z], k) => {
      const c = new THREE.Mesh(geoC, mat); c.position.set(x, y - 18, z); c.scale.setScalar(0.8 + (k % 3) * 0.35); g.add(c);
    });
    // Réacteur au centre (s'ouvre en phase 2).
    const matReacteur = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.6, 1.8) });
    const reacteur = new THREE.Mesh(new THREE.IcosahedronGeometry(42, 1), matReacteur); reacteur.position.set(0, 40, 0); g.add(reacteur);
    const capots = [-1, 1].map((s) => { const c = new THREE.Mesh(new THREE.BoxGeometry(110, 14, 80), acier); c.position.set(0, 64, s * 42); g.add(c); return c; });
    // Tourelles (base fixe, tête qui pivote).
    const tourelles = [-0.34, -0.12, 0.12, 0.34].map((f) => {
      const t = new THREE.Group(); t.position.set(f * 820, 50, 0);
      t.add(new THREE.Mesh(new THREE.CylinderGeometry(26, 30, 18, 10), sombre));
      const tete = new THREE.Group(); tete.position.y = 14; t.add(tete);
      tete.add(new THREE.Mesh(new THREE.BoxGeometry(46, 22, 38), acier));
      for (const z of [-9, 9]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 56, 6), sombre); c.rotation.z = -Math.PI / 2; c.position.set(40, 2, z); tete.add(c); }
      g.add(t);
      return { t, tete };
    });
    return { g, mat, reacteur, matReacteur, capots, tourelles, haut: 90 };
  }

  function echo() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x07070c, roughness: 0.15, metalness: 0.9, emissive: 0x1a1240, emissiveIntensity: 0.8, flatShading: true });
    const noyau = new THREE.Mesh(deformer(new THREE.OctahedronGeometry(70, 1), (v) => { v.y *= 1.3; v.multiplyScalar(1 + bosse(v, 0.06, 0.5) * 0.12); }), mat);
    g.add(noyau);
    const matAnneau = additif([0.55, 0.6, 1.5], 0.9);
    const anneaux = [0, 1, 2].map((k) => { const a = new THREE.Mesh(new THREE.TorusGeometry(110 + k * 26, 2.2, 6, 64), matAnneau); a.rotation.set(Math.PI / 2 + k * 0.5, k * 0.9, 0); g.add(a); return a; });
    const matEclat = additif([0.5, 0.45, 1.3], 0.75);
    const eclats = new THREE.Group();
    const geoE = new THREE.TetrahedronGeometry(16, 0);
    for (let k = 0; k < 10; k++) { const e = new THREE.Mesh(geoE, matEclat); const a = (k / 10) * Math.PI * 2; e.position.set(Math.cos(a) * 150, (k % 3 - 1) * 26, Math.sin(a) * 150); e.rotation.set(k, k * 2, k * 3); eclats.add(e); }
    g.add(eclats);
    return { g, mat, noyau, anneaux, matAnneau, eclats, matEclat, haut: 120 };
  }

  // La Source (E11) : une couronne de chair d'où partent de longues racines ; quatre valves se
  // referment sur une lanterne de phare (verre, montants, feu ambré qui tourne).
  function source() {
    const g = new THREE.Group();
    const mat = chair();
    const socle = new THREE.Mesh(deformer(new THREE.TorusGeometry(175, 78, 9, 30), (v) => {
      v.multiplyScalar(1 + bosse(v, 0.03, 0.7) * 0.13); v.z *= 0.55;
    }), mat);
    socle.rotation.x = -Math.PI / 2; g.add(socle);
    const racines = [];
    const geoR = deformer(new THREE.CylinderGeometry(4, 34, 420, 7, 9), (v) => { const k = (v.y + 210) / 420; v.x += Math.sin(k * 5) * 26; v.z += Math.cos(k * 4) * 16; });
    geoR.translate(0, 210, 0); geoR.rotateZ(-Math.PI / 2);
    for (let k = 0; k < 13; k++) {
      const r = new THREE.Mesh(geoR, k % 3 ? mat : os);
      const ang = (k / 13) * Math.PI * 2 + (k % 2) * 0.12;
      r.position.set(Math.cos(ang) * 205, -14, Math.sin(ang) * 205);
      r.scale.setScalar(0.8 + (k % 4) * 0.13); r.rotation.y = -ang; r.userData.ang = ang;
      g.add(r); racines.push(r);
    }
    // Lanterne : socle d'acier, huit montants, coupole, feu.
    const lanterne = new THREE.Group(); lanterne.position.y = 16; g.add(lanterne);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(74, 84, 26, 8), sombre); lanterne.add(base);
    const geoM = new THREE.BoxGeometry(6, 92, 6);
    for (let k = 0; k < 8; k++) { const m = new THREE.Mesh(geoM, acier), a = (k / 8) * Math.PI * 2; m.position.set(Math.cos(a) * 64, 56, Math.sin(a) * 64); lanterne.add(m); }
    const anneau = new THREE.Mesh(new THREE.TorusGeometry(64, 6, 6, 8), acier); anneau.rotation.x = Math.PI / 2; anneau.position.y = 102; lanterne.add(anneau);
    const matVerre = additif([0.9, 0.5, 0.16], 0.3);
    const verre = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 90, 8, 1, true), matVerre); verre.position.y = 56; lanterne.add(verre);
    const matCoeur = new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.2, 0.4) });
    const coeur = new THREE.Mesh(new THREE.OctahedronGeometry(34, 1), matCoeur); coeur.position.y = 62; lanterne.add(coeur);
    // Valves de chair et d'os, fermées sur la lanterne ; elles s'écartent phase après phase.
    const geoV = deformer(new THREE.SphereGeometry(150, 12, 8, 0, Math.PI / 2, 0, Math.PI / 2), (v) => { v.multiplyScalar(1 + bosse(v, 0.05, 2.2) * 0.1); v.y *= 0.95; });
    const matValve = mat.clone(); matValve.side = THREE.DoubleSide;
    const valves = [0, 1, 2, 3].map((k) => {
      const pivot = new THREE.Group(); pivot.rotation.y = (k / 4) * Math.PI * 2; g.add(pivot);
      const v = new THREE.Mesh(geoV, matValve); pivot.add(v);
      const dent = new THREE.Mesh(new THREE.ConeGeometry(15, 90, 5), os); dent.position.set(-88, 112, 88); dent.rotation.set(-0.5, 0, -0.5); pivot.add(dent);
      return { v, dent };
    });
    return { g, mat, matValve, racines, lanterne, matCoeur, matVerre, valves, ouvert: 0, haut: 150 };
  }

  const FABRIQUES = { nidmere, ruche, croiseur, echo, source };
  const modeles = new Map(); // i -> { b, m }

  // --- Lueurs (yeux, évents, projectiles, éclairs) : un maillage instancié ----------------
  const lueurs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: o.texGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), MAX_LUEURS);
  lueurs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lueurs.setColorAt(0, new THREE.Color(1, 1, 1));
  lueurs.instanceColor.setUsage(THREE.DynamicDrawUsage);
  lueurs.frustumCulled = false; lueurs.count = 0; lueurs.renderOrder = 46;
  scene.add(lueurs);
  const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), pos = new THREE.Vector3(), ech = new THREE.Vector3(), col = new THREE.Color(), tmp = new THREE.Vector3();
  const quatLueur = new THREE.Quaternion().setFromEuler(new THREE.Euler(-I.elevation, 0, 0));
  let nLueurs = 0;
  function lueur(x, y, h, taille, r, g, b) {
    if (nLueurs >= MAX_LUEURS) return;
    pos.set(x - camMonde.x, h, y - camMonde.y);
    ech.set(taille, taille, 1);
    mat4.compose(pos, quatLueur, ech);
    lueurs.setMatrixAt(nLueurs, mat4);
    lueurs.setColorAt(nLueurs, col.setRGB(r, g, b));
    nLueurs++;
  }

  // --- Marques au sol : un lot de plans, un shader (disque ou bande) ----------------------
  const geoPlan = new THREE.PlaneGeometry(1, 1); geoPlan.rotateX(-Math.PI / 2);
  const fragMarque = `uniform float uProg;uniform float uFeu;uniform float uBande;uniform vec3 uC;uniform float uT;varying vec2 vU;void main(){
    float a=0.;
    if(uBande<.5){float d=length(vU-.5)*2.;if(d>1.)discard;
      float bord=smoothstep(.9,.97,d)*(1.-smoothstep(.985,1.,d));
      float rempli=step(d,uProg)*(.16+.1*sin(d*28.-uT*9.));
      float front=smoothstep(uProg-.05,uProg,d)*(1.-smoothstep(uProg,uProg+.02,d))*step(uProg,.999);
      a=bord*(.75+.25*sin(uT*14.))+rempli+front*.9+uFeu*(1.-d*.6)*1.6;}
    else if(uBande<1.5){float e=abs(vU.y-.5)*2.;float bord=smoothstep(.86,.95,e)*(1.-smoothstep(.97,1.,e));
      float rempli=step(vU.x,uProg)*(.14+.08*sin(vU.x*60.-uT*12.));
      float fleche=step(.5,fract(vU.x*14.-uT*3.))*(1.-e)*.18;
      a=bord*(.7+.3*sin(uT*14.))+rempli+fleche+uFeu*(1.-e)*1.2;}
    else {float e=abs(vU.y-.5)*2.;float fin=1.-smoothstep(.85,1.,vU.x);
      float trait=(1.-smoothstep(.0,.08,e))*(.55+.45*sin(uT*20.))*(1.-uFeu);
      float coeur=(1.-smoothstep(.0,.35,e))*uFeu*(1.4+.4*sin(vU.x*40.-uT*30.));float gaine=(1.-e)*uFeu*.7;
      a=(trait+coeur+gaine)*fin;}
    gl_FragColor=vec4(uC*a,1.);}`;
  const marques3 = B.marques.map(() => {
    const m = new THREE.Mesh(geoPlan, new THREE.ShaderMaterial({
      uniforms: { uProg: { value: 0 }, uFeu: { value: 0 }, uBande: { value: 0 }, uC: { value: new THREE.Color() }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: fragMarque, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
    }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 36;
    scene.add(m);
    return m;
  });

  // --- Morts : explosions en chaîne -------------------------------------------------------
  const chaines = []; // { b, t, k }
  function mourir(b) { chaines.push({ b, t: 0, k: 0 }); }

  function charger() {
    for (const { m } of modeles.values()) { scene.remove(m.g); }
    modeles.clear();
    chaines.length = 0;
    for (const b of B.liste) {
      const m = FABRIQUES[b.type]();
      m.g.visible = false;
      m.g.traverse((x) => { x.frustumCulled = false; x.renderOrder = 28; });
      scene.add(m.g);
      modeles.set(b.i, { b, m, plaquesTombees: 0, chute: m.plaques ? m.plaques.map(() => 0) : null });
      rendu.masquer('poi', b.i, b.D.mobile ? 'tout' : 'modele');
    }
  }

  // --- Une image -----------------------------------------------------------------------
  function dessiner(sc, dt, t) {
    nLueurs = 0;
    const e = I.echelle, v = sc.vaisseau;
    const demi = Math.max(I.largeur, I.hauteur) / I.zoom * 0.9 + 900;
    for (const { b, m, chute } of modeles.values()) {
      const vis = Math.abs(b.x - camMonde.x) < demi && Math.abs(b.y - camMonde.y) < demi && (b.etat === 'combat' || (sc.pois?.[b.i]?.etat ?? 0) >= 2);
      m.g.visible = vis;
      if (!vis) continue;
      const mort = b.etat === 'mort';
      const combat = b.etat === 'combat';
      const fl = b.tFlash > 0 ? 1 : 0, ex = b.expose > 0 ? 1 : 0;
      I.placer(m.g, b.x, b.y, -m.haut * e - 6);
      m.g.scale.setScalar(e);
      m.g.rotation.y = -b.angle;
      const pouls = 0.5 + 0.5 * Math.sin(t * (combat ? 3.2 : 1.4) + b.i);
      const al = b.alerte, ca = COULEUR_ALERTE[b.type];
      if (b.type === 'nidmere') {
        m.mat.emissiveIntensity = mort ? 0.02 : 0.6 + 0.5 * pouls + fl * 1.2 + ex * 0.6;
        m.mat.color.setHex(mort ? 0x2a2a2c : 0x6a2026);
        const ph = b.phase;
        const partCarapace = ph === 0 ? Math.max(0, (b.pv / b.pvMax - b.D.phases[1].seuil) / (1 - b.D.phases[1].seuil)) : 0;
        const restantes = mort ? 0 : Math.ceil(partCarapace * m.plaques.length);
        m.plaques.forEach((p, k) => {
          const tombe = k >= restantes;
          chute[k] = tombe ? Math.min(1, chute[k] + dt * 0.8) : 0;
          const c = chute[k];
          p.visible = c < 1;
          if (!p.visible) return;
          const a = p.userData.ang;
          p.position.set(p.userData.base.x + Math.cos(a) * c * 160, p.userData.base.y + c * 30 - c * c * 160, p.userData.base.z + Math.sin(a) * c * 160);
          p.scale.setScalar(1 - c * 0.5);
        });
        const k = mort ? 0 : ph === 0 ? 0.35 + pouls * 0.3 : 1.2 + pouls * 1.1 + ex;
        m.matCoeur.color.setRGB(mort ? 0.08 : 1.6 * k, mort ? 0.08 : 0.25 * k, mort ? 0.08 : 0.18 * k);
        m.coeur.scale.setScalar(1 + (mort ? 0 : 0.08 * pouls + (ph ? 0.12 : 0)));
        m.tentacules.forEach((tt, j) => { tt.rotation.z = mort ? -0.25 : Math.sin(t * 1.3 + j * 1.7) * 0.18 - 0.05; tt.rotation.y = -tt.userData.ang + (mort ? 0 : Math.sin(t * 0.9 + j) * 0.12); });
        if (!mort) {
          // Évents : rougeoient avant une salve de spores, cœur : halo qui bat.
          const ch = al && (al.genre === 'salve' || al.genre === 'anneau') ? al.prog : 0;
          for (const ev of m.events) { tmp.copy(ev).multiplyScalar(e).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -b.angle); lueur(b.x + tmp.x, b.y + tmp.z, 14, (30 + ch * 60) * e, ca[0] * (0.3 + ch), ca[1] * (0.3 + ch), ca[2] * (0.3 + ch)); }
          lueur(b.x, b.y, 10, (ph ? 260 : 150) * e * (0.85 + 0.25 * pouls), ph ? 1.6 : 0.7, 0.12, 0.1);
        }
      } else if (b.type === 'ruche') {
        m.mat.emissiveIntensity = mort ? 0.02 : 0.3 + 0.35 * pouls + fl * 1.2 + ex * 0.6;
        m.mat.color.setHex(mort ? 0x262626 : 0x3a0d10);
        if (!mort) {
          const ch = al && al.genre === 'renforts' ? al.prog : 0, sa = al && al.genre === 'salve' ? al.prog : 0;
          for (const hg of m.hangars) { tmp.copy(hg).multiplyScalar(e).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -b.angle); lueur(b.x + tmp.x, b.y + tmp.z, 16, (26 + ch * 70 + sa * 30) * e, ca[0] * (0.35 + ch + sa), ca[1] * (0.35 + ch + sa * 0.6), ca[2] * 0.4); }
          tmp.copy(m.poupe).multiplyScalar(e).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -b.angle);
          const charge = b.att?.A.type === 'charge' && b.att.etape === 'actif' ? 1 : 0;
          lueur(b.x + tmp.x, b.y + tmp.z, 8, (60 + charge * 110) * e, 2.4, 0.9 + charge, 0.3);
          tmp.copy(m.proue).multiplyScalar(e).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -b.angle);
          const cc = al && al.genre === 'charge' ? al.prog : 0;
          lueur(b.x + tmp.x, b.y + tmp.z, 14, (22 + cc * 60) * e, 2.8, 0.4 + cc, 0.2);
          if (b.etourdi > 0) lueur(b.x, b.y, 20, 120 * e * (0.7 + 0.3 * Math.sin(t * 18)), 1.4, 1.2, 0.6);
        }
      } else if (b.type === 'croiseur') {
        m.mat.emissiveIntensity = mort ? 0.02 : 0.25 + 0.3 * pouls + fl;
        m.mat.color.setHex(mort ? 0x262626 : 0x3a0d10);
        const ouvert = mort ? 0 : b.phase >= 1 ? 1 : 0;
        m.capots.forEach((c, j) => { const s = j ? 1 : -1; c.position.z += ((s * (42 + ouvert * 70)) - c.position.z) * Math.min(1, dt * 2); c.rotation.x = s * ouvert * 0.5; });
        const kr = mort ? 0.05 : (0.6 + ouvert * (0.8 + 0.6 * pouls) + ex * 0.8);
        m.matReacteur.color.setRGB(1.3 * kr, 1.6 * kr, 1.8 * kr);
        const sa = al && al.genre === 'salve' ? al.prog : 0;
        const ry = al && al.genre === 'rayon' ? al.prog : 0;
        for (const tr of m.tourelles) {
          tr.t.getWorldPosition(tmp);
          const vise = Math.atan2(v.y - (tmp.z + camMonde.y), v.x - (tmp.x + camMonde.x));
          if (!mort) { let da = (-vise + b.angle) - tr.tete.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); tr.tete.rotation.y += da * Math.min(1, dt * 3); }
          if (!mort && sa > 0) lueur(tmp.x + camMonde.x + Math.cos(vise) * 44 * e, tmp.z + camMonde.y + Math.sin(vise) * 44 * e, 24, (14 + sa * 30) * e, 2.8, 1.6, 0.6);
        }
        if (!mort) lueur(b.x, b.y, 30, (90 + ouvert * 120 + ry * 140) * e * (0.85 + 0.2 * pouls), 0.9 + ry, 1.2 + ry, 1.5 + ry);
      } else if (b.type === 'source') {
        // Trois éclats, une pause : le rythme de la lanterne du Phare. Éteinte une fois abattue.
        const c3 = (t * (combat ? 1.1 : 0.7)) % 4, eclat = mort || c3 > 3 ? 0 : Math.max(0, Math.sin((c3 % 1) * Math.PI)) ** 2;
        const voulu = mort ? 1 : b.phase / 2;
        m.ouvert += (voulu - m.ouvert) * Math.min(1, dt * 1.4);
        const ouv = m.ouvert;
        m.mat.emissiveIntensity = mort ? 0.02 : 0.35 + 0.35 * pouls + fl * 1.1 + ex * 0.6;
        m.matValve.emissiveIntensity = m.mat.emissiveIntensity;
        m.mat.color.setHex(mort ? 0x2a2a2c : 0x4a1826); m.matValve.color.copy(m.mat.color);
        for (const q of m.valves) {
          const e2 = ouv * 95; // chaque quart s'écarte et s'affaisse vers l'extérieur
          q.v.position.set(-e2, -ouv * 62, e2); q.v.rotation.set(ouv * 0.55, 0, ouv * 0.55);
          q.dent.position.set(-88 - e2 * 1.25, 112 - ouv * 88, 88 + e2 * 1.25);
        }
        m.racines.forEach((r, j) => {
          const coup = al && al.genre === 'zone' ? al.prog : 0;
          r.rotation.z = mort ? -0.12 : Math.sin(t * 0.8 + j * 1.3) * 0.07 + coup * 0.28 * (j % 2);
          r.rotation.y = -r.userData.ang + (mort ? 0 : Math.sin(t * 0.5 + j) * 0.08);
        });
        m.lanterne.rotation.y += mort ? 0 : dt * (0.5 + b.phase * 0.5);
        const kl = mort ? 0.05 : 0.35 + eclat * 1.6 + ex * 0.5;
        m.matCoeur.color.setRGB(2 * kl, 1.2 * kl, 0.4 * kl); m.matVerre.opacity = mort ? 0.04 : 0.12 + eclat * 0.35;
        if (!mort) {
          const ch = al ? al.prog : 0;
          lueur(b.x, b.y, 26, (150 + ouv * 170 + ch * 60) * e * (0.8 + 0.3 * eclat), (0.35 + ouv * 0.4) * (0.4 + 0.6 * eclat) + ch * 0.3, (0.18 + ouv * 0.22) * (0.4 + 0.6 * eclat) + ch * 0.14, 0.04 + ouv * 0.05);
          for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2 - b.angle; lueur(b.x + Math.cos(a) * 190 * e, b.y + Math.sin(a) * 190 * e, 12, (30 + ch * 60) * e, ca[0] * (0.2 + ch), ca[1] * (0.2 + ch) * 0.6, ca[2] * (0.2 + ch)); }
        }
      } else {
        // Écho : s'efface pendant un clignement, anneaux qui tournent, éclats en orbite.
        const fond = b.att?.A.type === 'clignement' && b.att.etape === 'alerte' ? b.att.t / b.att.A.alerte : 0;
        const vis2 = mort ? 0.25 : Math.max(0.05, 1 - fond) * (1 - b.voile * 0.7) * (0.85 + 0.15 * Math.sin(t * 23 + b.i) * (b.phase === 2 ? 1 : 0.3));
        m.mat.emissiveIntensity = mort ? 0 : (0.6 + 0.6 * pouls + fl + ex) * vis2;
        m.matAnneau.opacity = 0.9 * vis2; m.matEclat.opacity = 0.75 * vis2;
        m.anneaux.forEach((a, j) => { a.rotation.x += dt * (0.3 + j * 0.2) * (mort ? 0.05 : 1); a.rotation.y += dt * (0.2 - j * 0.15) * (mort ? 0.05 : 1); });
        m.eclats.rotation.y += dt * (mort ? 0.02 : 0.5 + b.phase * 0.25);
        if (!mort) {
          const sa = al && (al.genre === 'salve' || al.genre === 'anneau' || al.genre === 'rayon') ? al.prog : 0;
          lueur(b.x, b.y, 20, (120 + sa * 140) * e * vis2, (0.7 + sa) * vis2, (0.6 + sa * 0.6) * vis2, (1.8 + sa) * vis2);
        }
      }
      if (!mort && ex) lueur(b.x, b.y, 24, b.D.rayon * 2.2 * e * (0.9 + 0.1 * Math.sin(t * 10)), 0.9, 0.55, 0.12);
    }
    // Morts : explosions en chaîne pendant 1,6 s, puis un grand éclair.
    for (let k = chaines.length - 1; k >= 0; k--) {
      const c = chaines[k];
      c.t += dt;
      const b = c.b;
      while (c.k < 9 && c.t > c.k * 0.17) {
        const a = c.k * 2.4, r = b.D.rayon * (0.25 + (c.k % 3) * 0.3);
        I.exploser({ x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r, h: 10, s: 18 + (c.k % 3) * 6, d: 0, ph: 0 }, null);
        c.k++;
      }
      // EG : la dernière, en grand (chair, onde de choc), avec secousse et ralenti très court.
      if (c.t >= 1.6 && !c.fin) { c.fin = true; I.effets?.explosion(b.x, b.y, 14, b.D.rayon * 2.6 * e, 'boss'); I.effets?.explosion(b.x, b.y, 18, b.D.rayon * 1.6 * e, 'feu'); I.effets?.momentFort('boss'); }
      const f = c.t < 1.6 ? 0 : Math.max(0, 1 - (c.t - 1.6) / 0.9);
      if (c.t >= 1.6 && f > 0) lueur(b.x, b.y, 30, b.D.rayon * 6 * e * (1.2 - f * 0.4), 2.6 * f, 1.6 * f, 0.9 * f);
      if (c.t > 2.6) chaines.splice(k, 1);
    }
    // Projectiles des boss : cœur clair, halo coloré, traîne.
    for (const p of B.projectiles) {
      if (!p.actif) continue;
      const c = COULEURS_PROJ[p.boss.type];
      const vn = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / vn, uy = p.vy / vn;
      const pul = 1 + 0.15 * Math.sin(t * 22 + p.x * 0.01);
      lueur(p.x - ux * 36, p.y - uy * 36, 9, 26, c[0] * 0.35, c[1] * 0.35, c[2] * 0.35);
      lueur(p.x - ux * 18, p.y - uy * 18, 9, 38, c[0] * 0.55, c[1] * 0.55, c[2] * 0.55);
      lueur(p.x, p.y, 9, p.rayon * 2.1 * pul, c[0], c[1], c[2]);
      lueur(p.x, p.y, 9, 18, 3, 2.6, 2.2);
    }
    // Marques au sol.
    B.marques.forEach((mq, k) => {
      const m3 = marques3[k];
      m3.visible = mq.actif;
      if (!mq.actif) return;
      const u = m3.material.uniforms;
      const c = mq.forme === 'arrivee' ? COULEURS_PROJ.echo : mq.forme === 'rayon' ? COULEURS_PROJ[mq.boss.type] : [2.4, 0.32, 0.2];
      u.uC.value.setRGB(c[0], c[1], c[2]);
      u.uT.value = t;
      u.uProg.value = mq.prog;
      if (mq.forme === 'disque' || mq.forme === 'arrivee') {
        u.uBande.value = 0;
        u.uFeu.value = mq.feu > 0 ? Math.min(1, mq.feu / 0.35) : 0;
        I.placer(m3, mq.x, mq.y, 2);
        m3.scale.set(mq.r * 2, 1, mq.r * 2);
        m3.rotation.y = 0;
      } else {
        u.uBande.value = mq.forme === 'couloir' ? 1 : 2;
        u.uFeu.value = mq.forme === 'rayon' ? (mq.prog >= 1 ? Math.min(1, mq.feu * 4) : 0) : (mq.feu > 0 ? 0.6 : 0);
        const cx = mq.x + Math.cos(mq.angle) * mq.longueur / 2, cy = mq.y + Math.sin(mq.angle) * mq.longueur / 2;
        I.placer(m3, cx, cy, mq.forme === 'rayon' ? 6 : 2);
        m3.scale.set(mq.longueur, 1, mq.forme === 'rayon' ? mq.largeur * (mq.prog >= 1 ? 1.6 : 1) : mq.largeur);
        m3.rotation.y = -mq.angle;
      }
    });
    lueurs.count = nLueurs;
    if (nLueurs) { lueurs.instanceMatrix.needsUpdate = true; lueurs.instanceColor.needsUpdate = true; }
  }
  rendu.ajouterCouche(dessiner);

  return {
    charger,
    mourir,
    visible: (i) => Boolean(modeles.get(i)?.m.g.visible),
  };
}
