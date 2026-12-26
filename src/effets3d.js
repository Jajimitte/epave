// Effets de l'exploration (EG, 8 déc. : « des effets qui claquent »), construits par rendu3d.js
// et dessinés juste avant chaque image. Tout est fait en code (shaders, pools fixes, rien de
// créé par image ; un appel de dessin par sorte d'effet).
//
// const fx = creerEffets3D(THREE, { scene, camMonde, bruit, elevation, materiaux, qualite }) ;
// fx.explosion(x, y, h, taille, genre) : explosion en couches, taille = diamètre de la boule de
//   feu (unités du monde) ; genre : 'feu' (métal, défaut), 'roche' (éclats et poussière),
//   'chair' (giclée organique, brume rouge qui se dissout), 'nid' et 'boss' (chair, en grand,
//   avec onde de choc), 'vaisseau' (le vaisseau du joueur), 'roquette' (feu bref et léger : il
//   en tombe quatre à la fois).
//   Couches : éclair blanc, boule de feu qui roule et se dissout dans le bruit, fumée sombre qui
//   gonfle et monte, débris de métal qui tournent et brillent encore, onde de choc au sol.
// fx.panache(x, y, h, t0, t1) : une bouffée de fumée grise d'un missile (réserve à part : elle
//   ne vole pas la fumée des explosions).
// fx.onde(x, y, h, rayon, r, g, b) : anneau qui s'élargit (choc, bouclier qui tombe...).
// fx.momentFort(genre) : petite secousse et ralenti très court (nid détruit, boss vaincu).
// fx.secousse : secousse en cours (pixels), ajoutée à celle du jeu par rendu3d.js.
// fx.echelleTemps(dt) : dt du jeu pendant un ralenti (rendu3d, puis expedition.js).
// fx.flash : éclat blanc de tout l'écran (0 à 1), lu par la passe finale.
// fx.maj(dt, t, quat, zoom) : à chaque image (quat : orientation des plans face à la caméra).
// fx.qualite(n) : 0 (plein) à 2 (allégé : moins de fumée et de débris, EG : les paliers bas
//   de l'allègement automatique coupent ce qui coûte).

const MAX_PANACHE = 96, MAX_FEU = 64, MAX_FUMEE = 72, MAX_DEBRIS = 140, MAX_CHAIR = 120, MAX_ONDES = 16;

export function creerEffets3D(THREE, { scene, camMonde, bruit, materiaux }) {
  let alea = 98765;
  const A = () => { alea = (alea * 16807) % 2147483647; return alea / 2147483647; };
  let niveau = 0;

  // --- Plans tournés vers la caméra, instanciés (feu, fumée, ondes) ----------------------
  const vertPlan = `attribute float aVie;attribute float aGraine;attribute vec3 aCouleur;varying vec2 vU;varying float vVie;varying float vG;varying vec3 vC;
    void main(){vU=uv;vVie=aVie;vG=aGraine;vC=aCouleur;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`;
  function pool(max, fragmentShader, additif, ordre) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const vie = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    const gr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    const co = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aVie', vie); geo.setAttribute('aGraine', gr); geo.setAttribute('aCouleur', co);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uBruit: bruit, uT: { value: 0 } }, vertexShader: vertPlan, fragmentShader,
      transparent: true, depthWrite: false, blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.count = 0; m.renderOrder = ordre;
    scene.add(m);
    const etats = Array.from({ length: max }, () => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, age: 1, duree: 1, t0: 1, t1: 1, rot: 0, vr: 0, g: 0, r: 1, gg: 1, b: 1, sol: false }));
    return { m, vie, gr, co, etats, n: 0, prochain: 0 };
  }
  // Boule de feu : bord irrégulier qui roule (bruit), cœur blanc qui tire vers l'orange puis le
  // rouge sombre en vieillissant, et se dissout par plaques.
  const feu = pool(MAX_FEU, `uniform sampler2D uBruit;uniform float uT;varying vec2 vU;varying float vVie;varying float vG;varying vec3 vC;void main(){
    vec2 q=vU-.5;float r=length(q)*2.;
    float n=texture2D(uBruit,q*.55+vec2(vG,vG*1.7)+uT*.03).r;float n2=texture2D(uBruit,q*1.4+vec2(vG*3.1,vG)-uT*.05).r;
    float bord=.62+.42*(n-.5);float forme=1.-smoothstep(bord-.3,bord,r+(n2-.5)*.35*vVie);
    float dis=smoothstep(vVie*1.15-.2,vVie*1.15+.1,n*.7+n2*.6);
    float a=forme*dis;if(a<.01)discard;
    float ch=(1.-r*.9)*(1.-vVie)*(.6+.8*n2);
    vec3 c=mix(vec3(.45,.05,.02),vec3(1.9,.62,.12),smoothstep(.05,.45,ch));c=mix(c,vec3(4.2,3.,1.9),smoothstep(.42,.85,ch));
    gl_FragColor=vec4(c*vC*a,a);}`, true, 46);
  // Fumée : volute sombre (normale, pas additive) qui gonfle et monte ; éclairée de feu au début.
  const FUMEE = `uniform sampler2D uBruit;uniform float uT;varying vec2 vU;varying float vVie;varying float vG;varying vec3 vC;void main(){
    vec2 q=vU-.5;float r=length(q)*2.;
    float n=texture2D(uBruit,q*.7+vec2(vG*2.3,vG)+uT*.015).r;float n2=texture2D(uBruit,q*1.8-vec2(vG,vG*2.)).r;
    float a=(1.-smoothstep(.35+.3*n,.95,r))*smoothstep(.25,.6,n*.6+n2*.6);
    a*=(1.-vVie)*(1.-vVie)*.8*smoothstep(0.,.08,vVie);if(a<.01)discard;
    vec3 c=vC*(.55+.45*n2)+vec3(.9,.35,.08)*pow(max(0.,1.-vVie*3.),2.)*(1.-r);
    gl_FragColor=vec4(c,a);}`;
  const fumee = pool(MAX_FUMEE, FUMEE, false, 45), panaches = pool(MAX_PANACHE, FUMEE, false, 42);
  // Onde de choc : anneau fin et vif qui s'élargit à plat, avec un voile léger à l'intérieur.
  const ondes = pool(MAX_ONDES, `varying vec2 vU;varying float vVie;varying float vG;varying vec3 vC;void main(){
    float r=length(vU-.5)*2.;float anneau=smoothstep(.86,.97,r)*(1.-smoothstep(.97,1.,r));float voile=smoothstep(.45,.97,r)*(1.-smoothstep(.97,1.,r))*.07;
    float a=(anneau+voile)*pow(1.-vVie,1.6)*.8;if(a<.005)discard;gl_FragColor=vec4(vC*a,a);}`, true, 44);

  // --- Débris (métal, roche) et chair : petits solides qui tournent ---------------------
  const geoDebris = (() => {
    const g = new THREE.TetrahedronGeometry(1, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 1.6, p.getY(i) * 0.45, p.getZ(i));
    g.computeVertexNormals();
    return g;
  })();
  const matDebris = new THREE.MeshStandardMaterial({ map: materiaux.sombre.map, bumpMap: materiaux.sombre.bumpMap, color: 0xb0a8a0, metalness: 0.7, roughness: 0.6, emissive: 0xff5a14, emissiveIntensity: 0.35, emissiveMap: materiaux.sombre.roughnessMap });
  const ch = materiaux.chair || {};
  const matChair = new THREE.MeshStandardMaterial({ map: ch.map || null, emissiveMap: ch.emissiveMap || null, bumpMap: ch.bumpMap || null, bumpScale: 1.5, color: 0xc08890, roughness: 0.3, metalness: 0.05, emissive: 0xff3a20, emissiveIntensity: 1.4 });
  function solides(geo, mat, max) {
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color(1, 1, 1));
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.count = 0; m.renderOrder = 31;
    scene.add(m);
    const etats = Array.from({ length: max }, () => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, age: 1, duree: 1, s: 1, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, c: 1 }));
    return { m, etats, prochain: 0 };
  }
  const debris = solides(geoDebris, matDebris, MAX_DEBRIS);
  const chair = solides(new THREE.IcosahedronGeometry(1, 1), matChair, MAX_CHAIR);

  // --- Traînées des réacteurs : un ruban lumineux par moteur ------------------------------
  const MOTEURS = 4, POINTS = 28;
  const posT = new Float32Array(MOTEURS * POINTS * 2 * 3), alphaT = new Float32Array(MOTEURS * POINTS * 2);
  const geoT = new THREE.BufferGeometry();
  geoT.setAttribute('position', new THREE.BufferAttribute(posT, 3).setUsage(THREE.DynamicDrawUsage));
  geoT.setAttribute('aA', new THREE.BufferAttribute(alphaT, 1).setUsage(THREE.DynamicDrawUsage));
  {
    const idx = [];
    for (let m = 0; m < MOTEURS; m++) for (let i = 0; i < POINTS - 1; i++) {
      const a = (m * POINTS + i) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geoT.setIndex(idx);
  }
  const uTrainee = { uC: { value: new THREE.Color(1.6, 0.7, 0.25) }, uBlanc: { value: 0 } };
  const trainees = new THREE.Mesh(geoT, new THREE.ShaderMaterial({
    uniforms: uTrainee, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute float aA;varying float vA;void main(){vA=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 uC;uniform float uBlanc;varying float vA;void main(){vec3 c=mix(uC,vec3(1.6,1.5,1.4),uBlanc*vA);gl_FragColor=vec4(c*vA*vA,1.);}',
  }));
  trainees.frustumCulled = false; trainees.renderOrder = 29;
  scene.add(trainees);
  const histo = Array.from({ length: MOTEURS }, () => ({ pts: Array.from({ length: POINTS }, () => ({ x: 0, y: 0, h: 0 })), n: 0, tete: 0 }));
  let tTrace = 0;

  // --- Moments forts ------------------------------------------------------------------------
  let secousse = 0, ralenti = 0, ralentiDuree = 0, flash = 0;
  const MOMENTS = { nid: { secousse: 9, ralenti: 0.35, flash: 0.25 }, boss: { secousse: 16, ralenti: 0.75, flash: 0.6 }, vaisseau: { secousse: 14, ralenti: 0.5, flash: 0.4 } };

  // --- Lancer -------------------------------------------------------------------------------
  function plan(P, x, y, h, t0, t1, duree, r, g, b, vx = 0, vy = 0, vh = 0, sol = false) {
    const p = P.etats[P.prochain]; P.prochain = (P.prochain + 1) % P.etats.length;
    Object.assign(p, { x, y, h, vx, vy, vh, age: 0, duree, t0, t1, rot: A() * 6.28, vr: (A() - 0.5) * 1.2, g: A() * 10, r, gg: g, b, sol });
  }
  function solide(S, x, y, h, s, v, duree, c = 1) {
    const p = S.etats[S.prochain]; S.prochain = (S.prochain + 1) % S.etats.length;
    const an = A() * Math.PI * 2, vv = v * (0.3 + A() * 0.9);
    Object.assign(p, { x, y, h, vx: Math.cos(an) * vv, vy: Math.sin(an) * vv, vh: (A() - 0.2) * vv * 0.6, age: 0, duree: duree * (0.6 + A() * 0.6), s: s * (0.4 + A() * 0.9),
      rx: A() * 6, ry: A() * 6, rz: A() * 6, wx: (A() - 0.5) * 14, wy: (A() - 0.5) * 14, wz: (A() - 0.5) * 14, c });
  }
  function onde(x, y, h, rayon, r = 1.6, g = 1.1, b = 0.6, duree = 0.55) { plan(ondes, x, y, h, rayon * 0.15, rayon * 2, duree, r, g, b, 0, 0, 0, true); }
  function explosion(x, y, h = 8, taille = 80, genre = 'feu') {
    const T = taille, peu = niveau >= 2 ? 0.5 : 1;
    const organique = genre === 'chair' || genre === 'nid' || genre === 'boss';
    if (genre === 'roche') {
      // Roche : éclair bref, poussière claire qui s'étale, éclats de pierre (pas de boule de feu).
      plan(feu, x, y, h + 2, T * 0.4, T * 0.9, 0.25, 1.4, 1.2, 1);
      for (let k = 0; k < 5 * peu; k++) plan(fumee, x + (A() - 0.5) * T * 0.3, y + (A() - 0.5) * T * 0.3, h, T * 0.5, T * (1.3 + A() * 0.6), 1.5 + A() * 0.7, 0.62, 0.55, 0.48, (A() - 0.5) * T * 0.6, (A() - 0.5) * T * 0.6, T * 0.15);
      for (let k = 0; k < 14 * peu; k++) solide(debris, x, y, h, T * 0.06, T * 2.6, 1.5, 0.75);
      return;
    }
    if (organique) {
      // Chair : giclée de lambeaux qui retombent et fondent, brume rouge sombre qui se dissout,
      // un éclat rouge au cœur (pas de flamme de métal).
      const n = genre === 'chair' ? 14 : genre === 'nid' ? 30 : 44;
      const q = genre === 'chair' ? 0.6 : 1; // un Rejeton qui crève ne doit pas cacher le combat
      plan(feu, x, y, h + 4, T * 0.5 * q, T * 1.3 * q, 0.22 + 0.08 * q, 1.8, 0.45, 0.3);
      if (q === 1) plan(feu, x, y, h + 3, T * 0.4, T * 0.95, 0.6, 1.1, 0.28, 0.2, 0, 0, T * 0.1);
      else onde(x, y, 3, T * 0.75, 1.5, 0.3, 0.2, 0.3);
      for (let k = 0; k < n * peu; k++) solide(chair, x, y, h + 2, T * (genre === 'chair' ? 0.09 : 0.06), T * 3.5, 1.6, 1);
      for (let k = 0; k < (genre === 'chair' ? 1 : 6) * peu; k++) plan(fumee, x + (A() - 0.5) * T * 0.4, y + (A() - 0.5) * T * 0.4, h, T * 0.6 * q, T * q * (1.5 + A() * 0.6), 1.6 + A() * 0.8, 0.42, 0.05, 0.06, (A() - 0.5) * T * 0.5, (A() - 0.5) * T * 0.5, T * 0.1);
      if (genre !== 'chair') {
        onde(x, y, 3, T * 1.6, 1.7, 0.32, 0.24, 0.8);
        for (let k = 0; k < 4; k++) plan(feu, x + (A() - 0.5) * T * 0.8, y + (A() - 0.5) * T * 0.8, h + 6, T * 0.3, T * (0.8 + A() * 0.5), 0.6 + A() * 0.4, 1.4, 0.4, 0.25);
      }
      return;
    }
    if (genre === 'roquette') {
      plan(feu, x, y, h + 6, T * 0.5, T * 1.2, 0.14, 2, 2, 2);
      for (let k = 0; k < 2; k++) plan(feu, x + (A() - 0.5) * T * 0.3, y + (A() - 0.5) * T * 0.3, h + 4 + k, T * 0.45, T * (1.05 + A() * 0.35), 0.45 + A() * 0.25, 1, 1, 1);
      plan(fumee, x, y, h + 2, T * 0.4, T * 1.5, 1.3, 0.07, 0.06, 0.06, 0, 0, T * 0.2);
      for (let k = 0; k < 4 * peu; k++) solide(debris, x, y, h + 2, T * 0.04, T * 3, 1.1, 1);
      onde(x, y, 3, T * 1.1, 1.5, 0.9, 0.4, 0.35);
      return;
    }
    // Feu (métal) : éclair, boules de feu décalées, fumée, débris, onde.
    plan(feu, x, y, h + 6, T * 0.5, T * 1.25, 0.16, 2.2, 2.2, 2.2);
    const nb = T > 200 ? 5 : 3;
    for (let k = 0; k < nb; k++) {
      const d = k ? T * 0.22 : 0, an = A() * 6.28;
      plan(feu, x + Math.cos(an) * d, y + Math.sin(an) * d, h + 4 + k, T * (0.45 + A() * 0.2), T * (1.1 + A() * 0.4), 0.7 + A() * 0.5, 1, 1, 1, Math.cos(an) * T * 0.3, Math.sin(an) * T * 0.3, T * 0.1);
    }
    for (let k = 0; k < Math.round((T > 200 ? 7 : 4) * peu); k++) plan(fumee, x + (A() - 0.5) * T * 0.4, y + (A() - 0.5) * T * 0.4, h + 2, T * 0.45, T * (1.4 + A() * 0.7), 1.8 + A() * 1.2, 0.07, 0.06, 0.06, (A() - 0.5) * T * 0.5, (A() - 0.5) * T * 0.5, T * 0.22);
    for (let k = 0; k < Math.round((T > 200 ? 22 : 10) * peu); k++) solide(debris, x, y, h + 2, T * 0.04, T * 3, 1.8, 1);
    onde(x, y, 3, T * (genre === 'vaisseau' ? 2.4 : 1.4), 2, 1.25, 0.6, 0.5);
  }
  function momentFort(genre) {
    const M = MOMENTS[genre] || MOMENTS.nid;
    secousse = Math.max(secousse, M.secousse);
    ralenti = ralentiDuree = M.ralenti;
    flash = Math.max(flash, M.flash);
  }

  // --- Une image ------------------------------------------------------------------------------
  const mat4 = new THREE.Matrix4(), pos = new THREE.Vector3(), ech = new THREE.Vector3(), q = new THREE.Quaternion(), qz = new THREE.Quaternion(), eul = new THREE.Euler(), col = new THREE.Color();
  const axeZ = new THREE.Vector3(0, 0, 1), qSol = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  function majPlans(P, dt, quatCam, monte) {
    let n = 0;
    for (const p of P.etats) {
      if (p.age >= 1) continue;
      p.age += dt / p.duree;
      if (p.age >= 1) continue;
      const k = 1 - Math.exp(-dt * 3);
      p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt * monte;
      p.vx -= p.vx * k; p.vy -= p.vy * k; p.vh -= p.vh * k;
      p.rot += p.vr * dt;
      const u = 1 - (1 - p.age) ** 2.2, s = p.t0 + (p.t1 - p.t0) * u;
      pos.set(p.x - camMonde.x, p.h, p.y - camMonde.y);
      if (p.sol) q.copy(qSol); else { qz.setFromAxisAngle(axeZ, p.rot); q.copy(quatCam).multiply(qz); }
      ech.set(s, s, 1);
      mat4.compose(pos, q, ech);
      P.m.setMatrixAt(n, mat4);
      P.vie.array[n] = p.age; P.gr.array[n] = p.g;
      P.co.array[n * 3] = p.r; P.co.array[n * 3 + 1] = p.gg; P.co.array[n * 3 + 2] = p.b;
      n++;
    }
    P.m.count = n;
    if (n) { P.m.instanceMatrix.needsUpdate = true; P.vie.needsUpdate = true; P.gr.needsUpdate = true; P.co.needsUpdate = true; }
    P.m.visible = n > 0;
  }
  function majSolides(S, dt, chute) {
    let n = 0;
    for (const p of S.etats) {
      if (p.age >= 1) continue;
      p.age += dt / p.duree;
      if (p.age >= 1) continue;
      const k = 1 - Math.exp(-dt * 1.6);
      p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt;
      p.vx -= p.vx * k; p.vy -= p.vy * k; p.vh -= chute * dt;
      p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt;
      const s = p.s * (S === chair ? (1 - p.age) ** 0.7 : Math.min(1, (1 - p.age) * 4));
      pos.set(p.x - camMonde.x, p.h, p.y - camMonde.y);
      eul.set(p.rx, p.ry, p.rz); q.setFromEuler(eul);
      if (S === chair) ech.set(s * 1.3, s * 0.5, s * 0.8); else ech.setScalar(s); // lambeaux aplatis
      mat4.compose(pos, q, ech);
      S.m.setMatrixAt(n, mat4);
      const lum = S === chair ? 1 : p.c * (0.55 + 0.45 * (1 - p.age));
      S.m.setColorAt(n, col.setRGB(lum, lum, lum));
      n++;
    }
    S.m.count = n;
    if (n) { S.m.instanceMatrix.needsUpdate = true; S.m.instanceColor.needsUpdate = true; }
    S.m.visible = n > 0;
  }
  // Traînées : les points sont gardés dans le monde (recalés sur la caméra à chaque image) ;
  // le ruban est large au moteur et s'amincit en s'effaçant.
  const vM = new THREE.Vector3();
  function majTrainees(dt, vaisseau, v, zoom, boost, distorsion) {
    const moteurs = vaisseau.userData.moteurs || [];
    const vit = Math.hypot(v.vx, v.vy);
    const actif = vaisseau.visible && vit > 20 && distorsion < 0.5;
    tTrace += dt;
    const pas = tTrace >= 1 / 40;
    if (pas) tTrace = 0;
    vaisseau.updateMatrixWorld(true);
    let ni = 0;
    for (let m = 0; m < MOTEURS; m++) {
      const H = histo[m];
      const sp = moteurs[m];
      if (sp && actif) {
        sp.getWorldPosition(vM);
        if (pas || !H.n) { H.tete = (H.tete + 1) % POINTS; H.n = Math.min(POINTS, H.n + 1); }
        const t = H.pts[H.tete]; t.x = vM.x + camMonde.x; t.y = vM.z + camMonde.y; t.h = vM.y;
      } else if (pas && H.n) H.n--;
      const largeur = (5 + boost * 5) / Math.max(0.05, zoom) * 0.9;
      for (let i = 0; i < POINTS; i++) {
        const b = (m * POINTS + i) * 2;
        if (i >= H.n || H.n < 2) { for (let j = b; j <= b + 1; j++) { posT[j * 3] = posT[j * 3 + 1] = posT[j * 3 + 2] = 0; alphaT[j] = 0; } continue; }
        const P0 = H.pts[(H.tete - i + POINTS) % POINTS], P1 = H.pts[(H.tete - Math.min(H.n - 1, i + 1) + POINTS) % POINTS];
        let dx = P0.x - P1.x, dy = P0.y - P1.y;
        const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const u = i / (H.n - 1), w = largeur * (1 - u * 0.75);
        const px = P0.x - camMonde.x, pz = P0.y - camMonde.y;
        posT[b * 3] = px - dy * w; posT[b * 3 + 1] = P0.h; posT[b * 3 + 2] = pz + dx * w;
        posT[(b + 1) * 3] = px + dy * w; posT[(b + 1) * 3 + 1] = P0.h; posT[(b + 1) * 3 + 2] = pz - dx * w;
        alphaT[b] = alphaT[b + 1] = (1 - u) * (0.55 + 0.45 * boost) * Math.min(1, vit / 160);
      }
      ni++;
    }
    geoT.attributes.position.needsUpdate = true; geoT.attributes.aA.needsUpdate = true;
    trainees.visible = ni > 0;
    uTrainee.uBlanc.value = boost;
  }

  return {
    explosion, onde, momentFort,
    panache(x, y, h, t0, t1) { if (niveau < 2 || A() < 0.5) plan(panaches, x, y, h, t0, t1, 0.75 + A() * 0.35, 0.3, 0.28, 0.26, (A() - 0.5) * 14, (A() - 0.5) * 14, 4); },
    get secousse() { return secousse; },
    get flash() { return flash; },
    echelleTemps(dt) {
      if (ralenti <= 0) return dt;
      ralenti = Math.max(0, ralenti - dt);
      // Un vrai coup d'arrêt bref, puis le temps revient en douceur.
      const u = 1 - ralenti / Math.max(0.01, ralentiDuree);
      return dt * (0.12 + 0.88 * u * u);
    },
    qualite(n) { niveau = n; },
    maj(dt, t, quatCam, { vaisseau, v, zoom, boost = 0, distorsion = 0 }) {
      feu.m.material.uniforms.uT.value = t; fumee.m.material.uniforms.uT.value = t; panaches.m.material.uniforms.uT.value = t;
      majPlans(feu, dt, quatCam, 1);
      majPlans(fumee, dt, quatCam, 1);
      majPlans(panaches, dt, quatCam, 1);
      majPlans(ondes, dt, quatCam, 0);
      majSolides(debris, dt, 30);
      majSolides(chair, dt, 60);
      if (vaisseau) majTrainees(dt, vaisseau, v, zoom, boost, distorsion);
      secousse = Math.max(0, secousse - dt * (6 + secousse * 3));
      flash = Math.max(0, flash - dt * 3.5);
    },
    // Préchauffage : réserves visibles le temps de compiler leurs shaders (rendu3d, prechauffer),
    // au lieu d'un à-coup à la première explosion.
    prechauffe(oui) {
      for (const P of [feu, fumee, panaches, ondes, debris, chair]) P.m.visible = oui || P.m.count > 0;
      if (oui) trainees.visible = true;
    },
    effacer() {
      for (const P of [feu, fumee, panaches, ondes, debris, chair]) for (const p of P.etats) p.age = 1;
      for (const H of histo) H.n = 0;
      secousse = 0; ralenti = 0; flash = 0;
    },
  };
}
