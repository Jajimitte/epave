// Rendu 3D d'une galaxie (étape E2d), vue plongeante façon RTS, avec Three.js 0.160.
//
// const r = creerRendu3D(THREE, extras, { canvas, etiquettes, qualite }) ;
//   extras = { EffectComposer, RenderPass, UnrealBloomPass, OutputPass } (chargés par
//   expedition.js) ; etiquettes : calque DOM des noms et barres de vie.
// r.galaxie(g, brouillard) au chargement d'une galaxie ; r.dimensionner() suit la taille du
// canvas (true si elle a changé) ; r.dessiner(scene) calcule et dessine une image ;
// r.versEcran(x, y) / r.versMonde(x, y) convertissent monde <-> pixels CSS (plan du jeu) ;
// r.empreinte() -> les 4 coins (monde) de la vue au sol, pour la minicarte ;
// r.marquerClic(x, y) : anneau vert à l'endroit touché ; r.changerQualite(id) ;
// r.reduireDensite() : moins de pixels si l'appareil peine ; r.zoom (pixels par unité au
// niveau du vaisseau) ; r.mesures (temps de la dernière image, en ms).
// E2f : r.appliquerPalier({ qualite, densite, bloom }) (palier de la qualité Automatique,
// PALIERS de data/rendu3d.js ; bloom 'plein', 'leger' ou null) ; r.palier (réglage actuel :
// qualité, densité, bloom) ; r.tempsGpu (ms par image, moyenne glissante, null si
// EXT_disjoint_timer_query_webgl2 manque) ; r.tailleRendu ({ l, h } en pixels de rendu) ;
// r.couper(nom, oui) retire une couche pour la mesurer (mode ?mesure=1 et essais : COUCHES) ;
// r.compteurs (envois de la texture du voile à la carte graphique, depuis le début).
//
// scene = { cam: { x, y } (point regardé), champ, decalage (pixels : centre de la zone libre
//   par rapport au centre de l'écran), t, dt, vaisseau: { x, y, vx, vy, angle, poussee, boost (0 à 1, E2e) },
//   cible: { x, y } | null, rayonScanner, pois: [{ p, etat, visite }], sorties: [{ s, etat }],
//   survol: objet | null, lointain: { fraction, eclat }, impulsion: { age, rayon } | null,
//   distorsion: { charge, intensite, eclair }, vibration (pixels), moinsAnim (booléen),
//   obstacles: [{ x0, y0, x1, y1 }] (E2e : rectangles que les noms évitent, repères compris),
//   limites: { h, b } (E2e : bande verticale libre entre les bandeaux et la console) }.
//   L'appelant réutilise le même objet d'une image à l'autre (rien n'est créé par image).
//
// Coordonnées : le monde du jeu est en (x, y) ; en 3D, x reste x et y devient z (vers le bas
// de l'écran), la hauteur est y. Précision : le monde est recentré à chaque image sur le
// point regardé (tout est placé par différence avec lui, en double précision), si bien
// qu'un vaisseau à 10 millions d'unités du centre se dessine aussi net qu'au centre.
//
// Couches : ciel en shader (nébuleuse) et étoiles lointaines, planète géante sous le plan
// (elle suit la caméra), couleur de la galaxie (peinture.js) et sa forme lointaine vue de la
// zone morte, étoiles proches (étirées en distorsion), poussière, astéroïdes instanciés (tirés
// case par case de la graine), points d'intérêt et sorties (objets3d.js), vaisseau, anneaux
// (scanner, destination, charge de la distorsion, onde du radar), étincelles, puis le voile
// du brouillard (texture calculée comme en 2D, posée sur le plan, bord doux), et le bloom.
// Rien n'est recréé à chaque image : les objets sont construits à la découverte puis gardés.
//
// Performance (E2e) : ce qui ne change pas d'une image à l'autre est calculé une seule fois.
// - Ciel : la caméra ne tourne jamais (vue plongeante fixe, elle ne fait que se déplacer),
//   donc la nébuleuse vue à l'écran est toujours la même image. Elle est calculée dans une
//   texture à la taille de l'image (à l'arrivée dans la galaxie et quand la fenêtre change de
//   taille), puis seulement recopiée en fond à chaque image.
// - Planète géante : sa surface est précalculée dans une texture (projection équirectangulaire,
//   largeur QUALITES.planete) ; à chaque image ne restent que l'éclairage, le bord lumineux et
//   la rotation lente.
// - Shaders animés des objets (trou noir, faille, anomalie, porte, planètes) : bruit lu dans
//   une petite texture précalculée au lieu de cinq octaves de bruit par pixel (objets3d.js).
// - Maillages fixes d'un même modèle fusionnés par matériau (beaucoup moins d'appels de dessin).
// - Voile du brouillard : redessiné seulement quand la vue a assez bougé ou qu'une case a été
//   découverte ; le trou du scanner autour du vaisseau est calculé dans le shader.
// - Bloom à la résolution donnée par la qualité ; densité de pixels jamais au-dessus de celle
//   de l'écran ; taille du canvas suivie par un ResizeObserver (aucune mesure de mise en page
//   à chaque image) ; étiquettes DOM touchées seulement quand elles changent et cachées hors
//   de l'écran.

import { creerObjets } from './objets3d.js';
import { ICONES } from './icones.js';
import { peindreGalaxie } from './peinture.js';
import { creerAlea, deriver } from './alea.js';
import { attenuationBord, densiteEtoiles } from './galaxie.js';
import { ALPHA_INCONNU } from './brouillard.js';
import { TYPES_POI, SORTIES, FIN_GALAXIE } from '../data/galaxies.js';
import { PLANETE, QUALITES, CAMERA_3D, OBJETS, AMBIANCES, VOILE, FLUIDITE, BLOOM_LEGER } from '../data/rendu3d.js';

const echelleType = (type) => OBJETS.echelles[type] ?? OBJETS.poi;

const CASE_ROCHERS = 1200;
const ROCHERS_MAX = 700;
const ETOILES_MAX = 3000, POUSSIERE_MAX = 1800, ETINCELLES_MAX = 160;
const BOITE_ETOILES = 14000, BOITE_POUSSIERE = 5000;
const LUMIERES = 3;
// Couches qu'on peut retirer une à une pour mesurer leur coût (E2f, mode ?mesure=1).
export const COUCHES = ['bloom', 'nebuleuse', 'planete', 'lavis', 'voile', 'poussiere', 'asteroides', 'lumieres', 'etincelles', 'objets'];

export function creerRendu3D(THREE, extras, { canvas, etiquettes, qualite = 'moyenne' }) {
  let Q = QUALITES[qualite] || QUALITES.moyenne;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.antialias, powerPreference: 'high-performance' });
  // Textures précalculées en sRGB 8 bits (le matériel encode à l'écriture et décode à la
  // lecture : pas de bandes dans les teintes sombres) ; WebGL 1 : linéaire.
  const ESPACE_CUIT = renderer.capabilities.isWebGL2 ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA_3D.fov, 1, 1, 10000);
  const ELEV = THREE.MathUtils.degToRad(CAMERA_3D.elevation);
  const DIR_CAM = new THREE.Vector3(0, Math.sin(ELEV), Math.cos(ELEV));
  const TAN = Math.tan(THREE.MathUtils.degToRad(CAMERA_3D.fov) / 2);
  const o = creerObjets(THREE, { segments: Q.segments, elevation: CAMERA_3D.elevation, fusion: extras.mergeGeometries });

  let L = 1, H = 1, dpr = 1, densiteMax = 2;
  // Halo lumineux : 'plein' (celui de la qualité), 'leger' (calques réduits) ou null (coupé).
  let modeBloom = 'plein';
  const coupees = new Set(); // couches retirées pour une mesure (E2f)
  const compteurs = { voile: 0 };
  let distance = 2000, zoomCourant = 1, echelle = 1;
  const camMonde = { x: 0, y: 0 };
  let g = null, brouillard = null, ambiance = AMBIANCES.lourde;
  let mesures = { image: 0 };

  // --- Chrono GPU (E2f) -------------------------------------------------------------------
  // Temps passé par la carte graphique sur le rendu de chaque image (extension
  // EXT_disjoint_timer_query_webgl2, souvent absente ou masquée) : quelques requêtes en vol,
  // réutilisées, lues quand le résultat est prêt ; moyenne glissante dans gpuMs.
  const gl = renderer.getContext();
  let extTimer = null;
  try { extTimer = renderer.capabilities.isWebGL2 ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null; } catch { extTimer = null; }
  const requetesLibres = [], requetesEnVol = [];
  let gpuMs = null;
  function lireChronos() {
    while (requetesEnVol.length) {
      const q = requetesEnVol[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      requetesEnVol.shift();
      const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
      requetesLibres.push(q);
      if (gl.getParameter(extTimer.GPU_DISJOINT_EXT)) continue;
      const ms = ns / 1e6;
      gpuMs = gpuMs === null ? ms : gpuMs * 0.9 + ms * 0.1;
    }
  }
  function debutChrono() {
    if (!extTimer) return null;
    lireChronos();
    if (requetesEnVol.length >= 4) return null;
    const q = requetesLibres.pop() || gl.createQuery();
    gl.beginQuery(extTimer.TIME_ELAPSED_EXT, q);
    return q;
  }
  function finChrono(q) {
    if (!q) return;
    gl.endQuery(extTimer.TIME_ELAPSED_EXT);
    requetesEnVol.push(q);
  }

  // --- Post-traitement -----------------------------------------------------------------
  let composer = null, bloom = null;
  const bloomActif = () => Boolean(Q.bloom && modeBloom && !coupees.has('bloom'));
  function preparerBloom() {
    if (!Q.bloom || !modeBloom) return;
    if (!composer) {
      composer = new extras.EffectComposer(renderer);
      composer.addPass(new extras.RenderPass(scene, camera));
      bloom = new extras.UnrealBloomPass(new THREE.Vector2(256, 256), Q.bloom.force, 0.55, 0.82);
      composer.addPass(bloom);
      composer.addPass(new extras.OutputPass());
    }
    bloom.strength = Q.bloom.force;
  }
  preparerBloom();

  // --- Lumières --------------------------------------------------------------------------
  const SOLEIL = new THREE.Vector3(-0.6, 0.55, 0.3).normalize();
  const hemi = new THREE.HemisphereLight(0x6a7aa0, 0x3a0610, 0.55);
  scene.add(hemi);
  const cle = new THREE.DirectionalLight(0xfff1e0, 3.2);
  cle.position.copy(SOLEIL).multiplyScalar(100);
  scene.add(cle);
  const contre = new THREE.DirectionalLight(0xff3050, 2.2);
  contre.position.set(0.5, -0.6, -1).multiplyScalar(100);
  scene.add(contre);
  // Lampes des épaves : un petit nombre fixe de lumières (jamais recréées : changer le
  // nombre de lumières recompilerait tous les matériaux), données aux lampes les plus proches.
  const lumieres = Array.from({ length: LUMIERES }, () => {
    const l = new THREE.PointLight(0xff8a30, 0, 100, 2);
    scene.add(l);
    return l;
  });

  // --- Ciel : nébuleuse en shader, étoiles lointaines ----------------------------------
  const uCiel = {
    uC1: { value: new THREE.Color(0.3, 0.04, 0.14) }, uC2: { value: new THREE.Color(0.1, 0.03, 0.16) },
    uDens: { value: 1 }, uDecal: { value: new THREE.Vector3(3.1, 0, 0) },
  };
  // Calcul (une fois) : la sphère du ciel, seule dans sa scène, rendue dans rtCiel.
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: uCiel,
    vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: o.NOISE + `uniform vec3 uC1;uniform vec3 uC2;uniform float uDens;uniform vec3 uDecal;varying vec3 vD;void main(){vec3 d=normalize(vD);
      float n=fbm(d*2.2+uDecal);float m=fbm(d*5.0+n*1.5);
      vec3 c=vec3(.004,.003,.008);
      c+=uC1*smoothstep(.45,.85,n)*m*1.3*uDens;
      c+=uC2*smoothstep(.35,.7,m)*.8*uDens;
      c*=1.0-.6*smoothstep(.55,.75,fbm(d*9.0));
      gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }));
  ciel.frustumCulled = false;
  const sceneCiel = new THREE.Scene();
  sceneCiel.add(ciel);
  let rtCiel = null, cleCiel = '', versionAmbiance = 0;
  // Couleur de la galaxie (« lavis ») : la peinture de la galaxie, posée sur un plan sous le jeu
  // (hauteur uLavY), ajoutée à la lumière. E2f : ce n'est plus une couche transparente de plus
  // sur tout l'écran ; le fond du ciel (et la planète géante, seule chose opaque qu'elle
  // recouvrait) la calculent eux-mêmes, en suivant le rayon de la caméra jusqu'au plan. Même
  // image, une couche plein écran de moins. sortie() refait ce que faisaient les deux couches
  // séparées : mappage des tons et sRGB de chacune (qualité Basse), puis addition.
  const uLav = {
    uLavTex: { value: null }, uLavCentre: { value: new THREE.Vector2() }, uLavEtendue: { value: 1 }, uLavForce: { value: 0 },
    uLavDemi: { value: 1 }, uLavY: { value: -260 },
  };
  const LAVIS = `uniform sampler2D uLavTex;uniform vec2 uLavCentre;uniform float uLavEtendue;uniform float uLavForce;uniform float uLavDemi;uniform float uLavY;
    vec3 lavisLe(vec3 cam,vec3 d){if(uLavForce<=0.||d.y>=0.)return vec3(0.);vec2 vL=cam.xz+d.xz*((uLavY-cam.y)/d.y);
      if(max(abs(vL.x),abs(vL.y))>uLavDemi)return vec3(0.);vec2 uv=(vL-uLavCentre)/(2.*uLavEtendue)+.5;uv.y=1.-uv.y;vec4 t=texture2D(uLavTex,uv);return t.rgb*t.a*uLavForce;}
    vec3 sortie(vec3 c){
    #ifdef TONE_MAPPING
    c=toneMapping(c);
    #endif
    return linearToOutputTexel(vec4(c,1.)).rgb;}`;
  const LAVIS_FORCE = 2.4;
  // Fond de chaque image : la texture du ciel recopiée pixel pour pixel (éclat variable), plus
  // la couleur de la galaxie vue à travers ce pixel.
  const uFond = { uTex: { value: null }, uTaille: { value: new THREE.Vector2(1, 1) }, uEclat: { value: 1 }, uInvVP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, ...uLav };
  const fondCiel = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: uFond,
    // Le point du fond vu à travers chaque coin de l'écran (coordonnées homogènes) est calculé
    // aux quatre sommets : interpolé, il donne le rayon de chaque pixel sans calcul de matrice.
    vertexShader: 'uniform mat4 uInvVP;varying vec4 vP;void main(){vP=uInvVP*vec4(position.xy,1.,1.);gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `uniform sampler2D uTex;uniform vec2 uTaille;uniform float uEclat;uniform vec3 uCam;varying vec4 vP;${LAVIS}
      void main(){vec3 c=texture2D(uTex,gl_FragCoord.xy/uTaille).rgb*uEclat;vec3 l=vec3(0.);
      if(uLavForce>0.)l=lavisLe(uCam,vP.xyz/vP.w-uCam);
      gl_FragColor=vec4(sortie(c)+sortie(l),1.);}`,
  }));
  fondCiel.renderOrder = -10;
  fondCiel.frustumCulled = false;
  scene.add(fondCiel);
  function cuireCiel() {
    const t = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (!rtCiel) {
      rtCiel = new THREE.WebGLRenderTarget(t.x, t.y, { depthBuffer: false, colorSpace: ESPACE_CUIT });
      rtCiel.texture.generateMipmaps = false;
    } else rtCiel.setSize(t.x, t.y);
    uFond.uTex.value = rtCiel.texture;
    uFond.uTaille.value.copy(t);
    ciel.position.copy(camera.position);
    ciel.scale.setScalar(distance * 40);
    renderer.setRenderTarget(rtCiel);
    renderer.render(sceneCiel, camera);
    renderer.setRenderTarget(null);
  }
  const etoilesLoin = (() => {
    const n = 4000, a = new Float32Array(n * 3), c = new Float32Array(n * 3);
    const al = creerAlea(1789);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(al() * 2 - 1, al() * 2 - 1, al() * 2 - 1).normalize();
      a.set([v.x, v.y, v.z], i * 3);
      const b = 0.25 + al() ** 3 * 1.2;
      c.set([b, b * 0.95, b * 1.05], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, transparent: true }));
    p.frustumCulled = false;
    p.renderOrder = -9;
    scene.add(p);
    return p;
  })();

  // --- Planète géante sous le plan de jeu (elle suit la caméra) ------------------------
  const uPlanete = {
    uSun: { value: SOLEIL }, uT: o.temps,
    uSombre: { value: new THREE.Color(0.03, 0.002, 0.006) }, uMilieu: { value: new THREE.Color(0.26, 0.01, 0.035) },
    uChaud: { value: new THREE.Color(0.85, 0.08, 0.12) }, uBord: { value: new THREE.Color(1, 0.06, 0.16) }, uEclat: { value: 1 },
  };
  const planeteVert = 'varying vec3 vN;varying vec3 vP;varying vec3 vW;void main(){vN=normalize(mat3(modelMatrix)*normal);vP=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  // Surface (couleur avant éclairage) calculée une fois par galaxie dans une texture
  // équirectangulaire : u = longitude, v = latitude (même correspondance à la lecture).
  const uSurface = { uSombre: uPlanete.uSombre, uMilieu: uPlanete.uMilieu, uChaud: uPlanete.uChaud };
  const cuissonSurface = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: uSurface,
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: o.NOISE + `uniform vec3 uSombre;uniform vec3 uMilieu;uniform vec3 uChaud;varying vec2 vU;void main(){
      float lo=(vU.x-.5)*6.2831853,la=(vU.y-.5)*3.1415927;vec3 p=vec3(cos(la)*cos(lo),sin(la),cos(la)*sin(lo));
      float n=fbm(p*vec3(3.,9.,3.));float d=fbm(p*14.+n*2.);
      vec3 c=mix(uSombre,uMilieu,smoothstep(.3,.7,n));c=mix(c,uChaud,smoothstep(.66,.82,d)*.6);
      c*=.6+.6*d;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }));
  cuissonSurface.frustumCulled = false;
  const sceneCuisson = new THREE.Scene();
  sceneCuisson.add(cuissonSurface);
  const camCuisson = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let rtSurface = null;
  function cuireSurface() {
    const l = Math.min(Q.planete, renderer.capabilities.maxTextureSize);
    if (rtSurface && rtSurface.width !== l) { rtSurface.dispose(); rtSurface = null; }
    if (!rtSurface) {
      rtSurface = new THREE.WebGLRenderTarget(l, l / 2, { depthBuffer: false, colorSpace: ESPACE_CUIT, wrapS: THREE.RepeatWrapping });
      rtSurface.texture.generateMipmaps = false; // pas de couture à la longitude 0
    }
    uPlanete.uSurface.value = rtSurface.texture;
    renderer.setRenderTarget(rtSurface);
    renderer.render(sceneCuisson, camCuisson);
    renderer.setRenderTarget(null);
  }
  uPlanete.uSurface = { value: null };
  const planete = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.ShaderMaterial({
    uniforms: { ...uPlanete, ...uLav }, vertexShader: planeteVert,
    fragmentShader: `uniform sampler2D uSurface;uniform vec3 uSun;uniform vec3 uBord;uniform float uEclat;varying vec3 vN;varying vec3 vP;varying vec3 vW;${LAVIS}void main(){
      vec3 p=normalize(vP);vec2 uv=vec2(atan(p.z,p.x)*.15915494+.5,asin(clamp(p.y,-1.,1.))*.31830989+.5);
      vec3 c=texture2D(uSurface,uv).rgb;
      vec3 V=normalize(cameraPosition-vW);float l=max(dot(vN,uSun),0.);float fr=pow(1.-max(dot(vN,V),0.),2.5);
      c=c*(.15+.8*l)+uBord*fr*.55;
      gl_FragColor=vec4(sortie(c*uEclat)+sortie(lavisLe(cameraPosition,vW-cameraPosition)),1.);}`,
  }));
  planete.frustumCulled = false;
  scene.add(planete);
  const uAtmo = { uC: { value: new THREE.Color(1, 0.06, 0.18) }, uEclat: { value: 1 } };
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.07, 96, 64), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: uAtmo,
    vertexShader: 'varying vec3 vN;varying vec3 vW;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform vec3 uC;uniform float uEclat;varying vec3 vN;varying vec3 vW;void main(){vec3 V=normalize(cameraPosition-vW);float i=pow(max(.0,.62+dot(vN,V)),6.0);gl_FragColor=vec4(uC*i*3.2*uEclat,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  atmo.frustumCulled = false;
  scene.add(atmo);

  // --- Couleur de la galaxie (voile coloré sous le plan) et sa forme vue de loin --------
  let texGalaxie = null, texSilhouette = null, peinture = null;
  // (le plan coloré lui-même est calculé par le fond du ciel et la planète : uLav plus haut)
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  halo.rotation.x = -Math.PI / 2;
  halo.renderOrder = -4;
  halo.visible = false;
  scene.add(halo);

  // --- Étoiles proches (parallaxe, étirées en distorsion) et poussière ------------------
  // Un nuage de points dans une boîte qui se répète autour de la caméra (modulo calculé
  // dans le shader à partir d'un décalage en double précision) ; chaque point a un seuil :
  // il n'est visible que si la densité locale (bras, cœur, fin de galaxie) le dépasse.
  function nuage(n, boite, yMin, yMax, graine, etire) {
    const al = creerAlea(graine);
    const nv = etire ? n * 2 : n;
    const pos = new Float32Array(nv * 3), seuil = new Float32Array(nv), bout = new Float32Array(nv), eclat = new Float32Array(nv);
    for (let i = 0; i < n; i++) {
      const x = al() * boite, y = yMin + al() * (yMax - yMin), z = al() * boite, s = al(), e = 0.35 + al() ** 2 * 0.9;
      for (let k = 0; k < (etire ? 2 : 1); k++) {
        const j = etire ? i * 2 + k : i;
        pos.set([x, y, z], j * 3); seuil[j] = s; bout[j] = k; eclat[j] = e;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('seuil', new THREE.BufferAttribute(seuil, 1));
    geo.setAttribute('bout', new THREE.BufferAttribute(bout, 1));
    geo.setAttribute('eclat', new THREE.BufferAttribute(eclat, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    return geo;
  }
  const vertNuage = `attribute float seuil;attribute float bout;attribute float eclat;uniform vec2 uDecal;uniform float uBoite;uniform float uDens;uniform vec3 uEtir;uniform float uTaille;varying float vA;
    void main(){vec3 p=position;p.xz=mod(p.xz-uDecal,uBoite)-uBoite*.5;p+=uEtir*bout;vA=seuil<uDens?eclat:0.;
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uTaille;}`;
  const fragNuage = 'uniform vec3 uC;uniform float uOp;varying float vA;void main(){if(vA<=0.)discard;gl_FragColor=vec4(uC*vA,uOp*min(1.,vA));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  function matNuage(couleur, taille, boite) {
    return new THREE.ShaderMaterial({
      uniforms: { uDecal: { value: new THREE.Vector2() }, uBoite: { value: boite }, uDens: { value: 1 }, uEtir: { value: new THREE.Vector3() }, uTaille: { value: taille }, uC: { value: new THREE.Color(couleur) }, uOp: { value: 1 } },
      vertexShader: vertNuage, fragmentShader: fragNuage, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
  }
  const etoilesProches = new THREE.Points(nuage(ETOILES_MAX, BOITE_ETOILES, -2600, -500, 71, false), matNuage(0xe9e2d6, 2, BOITE_ETOILES));
  const traits = new THREE.LineSegments(nuage(ETOILES_MAX, BOITE_ETOILES, -2600, -500, 71, true), matNuage(0xffe7c4, 1, BOITE_ETOILES));
  const poussiere = new THREE.Points(nuage(POUSSIERE_MAX, BOITE_POUSSIERE, -140, 60, 72, false), matNuage(0xb09aa8, 1.6, BOITE_POUSSIERE));
  for (const p of [etoilesProches, traits, poussiere]) { p.frustumCulled = false; scene.add(p); }
  traits.visible = false;
  poussiere.material.uniforms.uOp.value = 0.55;

  // --- Astéroïdes instanciés ------------------------------------------------------------
  const geoRocher = new THREE.IcosahedronGeometry(1, 2);
  {
    const p = geoRocher.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const h = Math.sin(v.x * 12.9 + v.y * 78.2 + v.z * 37.7) * 43758.5;
      const n = 0.72 + 0.42 * (h - Math.floor(h)) + 0.18 * Math.sin(v.x * 4 + v.z * 3);
      v.multiplyScalar(n); v.y *= 0.8;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geoRocher.computeVertexNormals();
  }
  const rochers = new THREE.InstancedMesh(geoRocher, new THREE.MeshStandardMaterial({ color: 0x6a605a, roughness: 0.95, metalness: 0.05, flatShading: true }), ROCHERS_MAX);
  rochers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rochers.frustumCulled = false;
  rochers.count = 0;
  scene.add(rochers);
  const casesRochers = new Map();
  let poisParCase = new Map();
  // Rochers d'une case : parfois un champ dense, souvent quelques rochers épars ; aucun sur
  // un point d'intérêt ; raréfiés sur la bande de fin de galaxie (aucun dans la zone morte).
  function lireCaseRochers(cx, cy) {
    const k = `${cx},${cy}`;
    let c = casesRochers.get(k);
    if (c) return c;
    if (casesRochers.size > 400) casesRochers.clear();
    const a = creerAlea(deriver(g.graine, 310, cx, cy));
    const C = CASE_ROCHERS;
    const dense = a() < 0.38;
    const n = dense ? 30 + Math.floor(a() * 40) : 2 + Math.floor(a() * 6);
    const ox = (cx + 0.2 + a() * 0.6) * C, oy = (cy + 0.2 + a() * 0.6) * C;
    const voisins = poisParCase.get(k) || [];
    const liste = [];
    for (let i = 0; i < n; i++) {
      let x, y;
      if (dense) { const ang = a() * Math.PI * 2, d = (a() ** 0.7) * C * 0.55; x = ox + Math.cos(ang) * d; y = oy + Math.sin(ang) * d * 0.7; } else { x = (cx + a()) * C; y = (cy + a()) * C; }
      const gros = a() < 0.08;
      const s = gros ? 16 + a() * 18 : 2 + a() ** 2 * 15;
      const r = { x, y, h: -40 + a() * 60 - (gros ? 30 : 0), s, rx: a() * 6, ry: a() * 6, rz: a() * 6, wx: (a() - 0.5) * 0.4, wy: (a() - 0.5) * 0.4, wz: (a() - 0.5) * 0.4, d: (a() - 0.5) * 6, ph: a() * 6 };
      if (a() > attenuationBord(g, Math.hypot(x, y))) continue;
      if (voisins.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 160 * 160)) continue;
      liste.push(r);
    }
    liste.sort((p, q) => q.s - p.s);
    c = liste;
    casesRochers.set(k, c);
    return c;
  }
  const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), vec = new THREE.Vector3(), vec2 = new THREE.Vector3();

  // --- Vaisseau, anneaux, marqueurs ----------------------------------------------------
  const vaisseau = o.vaisseau();
  scene.add(vaisseau);
  const vertAnneau = new THREE.Color(0.25, 0.9, 0.3);
  const anneauSelection = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), new THREE.MeshBasicMaterial({ color: vertAnneau, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  anneauSelection.rotation.x = -Math.PI / 2;
  scene.add(anneauSelection);
  const anneauScanner = new THREE.Mesh(new THREE.RingGeometry(0.995, 1, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.38, 0.89, 0.42), transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
  anneauScanner.rotation.x = -Math.PI / 2;
  scene.add(anneauScanner);
  const onde = new THREE.Mesh(new THREE.RingGeometry(0.99, 1, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.76, 0.6), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  onde.rotation.x = -Math.PI / 2;
  scene.add(onde);
  const charge = new THREE.Group();
  {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 1), transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const r = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), mat);
    r.rotation.x = -Math.PI / 2; charge.add(r);
    for (let k = 0; k < 4; k++) {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.03), mat);
      c.rotation.x = -Math.PI / 2; c.rotation.z = (k * Math.PI) / 2; c.position.set(Math.cos((k * Math.PI) / 2) * 1.13, 0, -Math.sin((k * Math.PI) / 2) * 1.13);
      charge.add(c);
    }
    charge.userData.mat = mat;
  }
  scene.add(charge);
  const eclairDist = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.8, 0.4), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  eclairDist.rotation.x = -Math.PI / 2;
  scene.add(eclairDist);
  const lueurMoteur = o.glow(0xd0602a, 1, 0);
  scene.add(lueurMoteur);
  // Destination : anneau vert qui pulse et trait pointillé depuis le vaisseau.
  const destination = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.5, 0.6), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
  destination.rotation.x = -Math.PI / 2;
  scene.add(destination);
  const trait = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]),
    new THREE.LineDashedMaterial({ color: new THREE.Color(0.4, 1.6, 0.5), dashSize: 1, gapSize: 1, transparent: true, opacity: 0.5, depthWrite: false }));
  trait.frustumCulled = false;
  scene.add(trait);
  const marqueur = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.5, 0.6), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  marqueur.rotation.x = -Math.PI / 2;
  marqueur.visible = false;
  scene.add(marqueur);
  let tMarqueur = 0;
  const clic = { x: 0, y: 0 };
  // Mise en évidence (objet visé ou à portée) : quatre crans couleur lampe qui tournent.
  const crans = new THREE.Group();
  {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 1.1), transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
    for (let k = 0; k < 4; k++) {
      const c = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 12, 1, k * Math.PI / 2 + Math.PI / 4 - 0.3, 0.6), mat);
      c.rotation.x = -Math.PI / 2; crans.add(c);
    }
  }
  scene.add(crans);

  // --- Étincelles des épaves -----------------------------------------------------------
  const etinPos = new Float32Array(ETINCELLES_MAX * 3).fill(0);
  const etinVie = Array.from({ length: ETINCELLES_MAX }, () => ({ x: 0, y: -1e6, z: 0, vx: 0, vy: 0, vz: 0, vie: 0 }));
  const geoEtin = new THREE.BufferGeometry();
  geoEtin.setAttribute('position', new THREE.BufferAttribute(etinPos, 3));
  const etincelles = new THREE.Points(geoEtin, new THREE.PointsMaterial({ color: new THREE.Color(3, 1.8, 0.6), size: 2.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  etincelles.frustumCulled = false;
  scene.add(etincelles);

  // --- Voile du brouillard -------------------------------------------------------------
  const voileCanvas = document.createElement('canvas');
  voileCanvas.width = voileCanvas.height = VOILE.resolution;
  const vctx = voileCanvas.getContext('2d');
  const texVoile = new THREE.CanvasTexture(voileCanvas);
  texVoile.generateMipmaps = false;
  texVoile.minFilter = THREE.LinearFilter;
  const uVoile = { uTex: { value: texVoile }, uC: { value: new THREE.Color(...VOILE.couleur.map((c) => c / 255)) }, uCentre: { value: new THREE.Vector2() }, uR: { value: 1 }, uFin: { value: 1 }, uScan: { value: new THREE.Vector3(0, 0, 1) } };
  const voile = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: uVoile,
    vertexShader: 'varying vec2 vU;varying vec2 vL;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vL=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
    // Hors de la galaxie, le voile s'efface doucement (il ne couvre que la galaxie). Le
    // scanner retire le voile autour du vaisseau (dégradé : 100 % au centre, 92 % aux 72 %
    // du rayon, 0 au bord), calculé ici pour suivre le vaisseau sans redessiner la texture.
    fragmentShader: 'uniform sampler2D uTex;uniform vec3 uC;uniform vec2 uCentre;uniform float uR;uniform float uFin;uniform vec3 uScan;varying vec2 vU;varying vec2 vL;void main(){float a=texture2D(uTex,vU).a;float r=length(vL-uCentre);a*=1.-smoothstep(uR-uFin,uR+uFin*.6,r);'
      + 'float t=length(vL-uScan.xy)/uScan.z;float g=t<.72?1.-.08*t/.72:max(0.,.92*(1.-(t-.72)/.28));a*=1.-g;if(a<.002)discard;gl_FragColor=vec4(uC,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  voile.rotation.x = -Math.PI / 2;
  voile.renderOrder = 50;
  scene.add(voile);

  // --- Points d'intérêt et sorties -----------------------------------------------------
  const objets = new Map(); // cle -> { groupe, inconnu, type, genre, ref, etat, etiquette }
  const lampesVisibles = [];
  const poolLampes = []; // entrées réutilisées (rien de créé par image)
  const parDistance = (a, b) => a.gr.position.lengthSq() - b.gr.position.lengthSq();
  const lampesEp = new Map();
  const sourcesEtincelles = [];
  function objetDe(genre, ref) {
    const k = `${genre}${ref.i}`;
    let e = objets.get(k);
    if (!e) { e = { cle: k, genre, ref, groupe: null, inconnu: null, etiquette: null, vu: false }; objets.set(k, e); }
    return e;
  }
  function vider() {
    for (const e of objets.values()) {
      if (e.groupe) scene.remove(e.groupe);
      if (e.inconnu) scene.remove(e.inconnu);
      e.etiquette?.remove();
    }
    objets.clear();
  }
  // Étiquette DOM : icône du type et nom dans un cadre sombre sous l'objet, barre de vie en
  // blocs au-dessus pour ce qui en aura une (nids, nid-mère, vaisseau). Sa taille est mesurée
  // une fois (et après un changement de taille du texte) : la résolution des chevauchements
  // n'a besoin d'aucune mesure par image.
  function creerEtiquette(nom, vie, type) {
    const racine = document.createElement('div');
    racine.className = 'etiquette-3d';
    if (type) racine.dataset.type = type;
    const t = document.createElement('div');
    t.className = 'etiquette-nom';
    if (type && ICONES[type]) {
      const i = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      i.setAttribute('viewBox', '0 0 24 24');
      i.setAttribute('class', 'etiquette-icone');
      i.setAttribute('aria-hidden', 'true');
      i.innerHTML = ICONES[type];
      t.append(i);
    }
    const n = document.createElement('span');
    n.textContent = nom;
    t.append(n);
    racine.append(t);
    let barre = null;
    if (vie) {
      barre = document.createElement('div');
      barre.className = 'etiquette-vie';
      barre.innerHTML = '<i></i>'.repeat(vie);
      barre.dataset.couleur = vie > 12 ? 'rouge' : 'vert';
      etiquettes.append(barre);
    }
    etiquettes.append(racine);
    return { racine, nom: n, barre, x: NaN, y: NaN, bx: NaN, by: NaN, l: 0, h: 0, bl: 0, bh: 0, visible: true, cache: false, montre: true, remove() { racine.remove(); barre?.remove(); } };
  }
  function mesurerEtiquette(et) {
    et.l = et.racine.offsetWidth; et.h = et.racine.offsetHeight + 4;
    if (et.barre) { et.bl = et.barre.offsetWidth; et.bh = et.barre.offsetHeight; }
  }
  const nomObjet = (genre, ref) => (genre === 'sortie' ? SORTIES.types[ref.type].nom : ref.type === 'planete' ? ref.nom : TYPES_POI[ref.type].nom);
  const VIE = { nid: 12, nidmere: 20 };
  const etiquetteVaisseau = creerEtiquette('', 12);
  etiquetteVaisseau.racine.style.visibility = 'hidden';
  etiquetteVaisseau.cache = true;

  // --- Ambiance de la galaxie ----------------------------------------------------------
  function appliquerAmbiance() {
    ambiance = AMBIANCES[g.particularite.id] || AMBIANCES.lourde;
    const a = creerAlea(deriver(g.graine, 77));
    // Nébuleuse violacée (teinte de la particularité, variée par la graine), planète rouge.
    const h = (((ambiance.teinte + (a() - 0.5) * ambiance.ecart) % 360) + 360) % 360 / 360;
    uCiel.uC1.value.setHSL(h, 0.7, 0.16);
    uCiel.uC2.value.setHSL((h + 0.05 + a() * 0.05) % 1, 0.55, 0.09);
    uCiel.uDens.value = ambiance.nebuleuse;
    uCiel.uDecal.value.set(a() * 40, a() * 40, a() * 40);
    const hp = ((((ambiance.planeteTeinte + (a() - 0.5) * ambiance.planeteEcart) % 360) + 360) % 360) / 360;
    uPlanete.uSombre.value.setHSL(hp, 0.85, 0.02);
    uPlanete.uMilieu.value.setHSL(hp, 0.9, 0.14);
    uPlanete.uChaud.value.setHSL((hp + 0.02) % 1, 0.83, 0.47);
    uPlanete.uBord.value.setHSL(hp, 1, 0.53);
    uAtmo.uC.value.setHSL(hp, 1, 0.53);
    versionAmbiance++;
    cuireSurface();
  }

  // --- Calculs de vue ------------------------------------------------------------------
  const ndc = new THREE.Vector3(), rayon = new THREE.Ray(), solPlan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), touche = new THREE.Vector3();
  function versEcran(wx, wy, h = 0) {
    ndc.set(wx - camMonde.x, h, wy - camMonde.y).project(camera);
    return { x: (ndc.x * 0.5 + 0.5) * L, y: (-ndc.y * 0.5 + 0.5) * H };
  }
  function versMonde(sx, sy) {
    ndc.set((sx / L) * 2 - 1, -(sy / H) * 2 + 1, 0.5).unproject(camera);
    rayon.origin.copy(camera.position);
    rayon.direction.copy(ndc).sub(camera.position).normalize();
    if (!rayon.intersectPlane(solPlan, touche)) return { x: camMonde.x, y: camMonde.y };
    return { x: touche.x + camMonde.x, y: touche.z + camMonde.y };
  }
  function empreinte() {
    return [[0, 0], [L, 0], [L, H], [0, H]].map(([x, y]) => versMonde(x, y));
  }

  function placer(objet, wx, wy, h) {
    objet.position.set(wx - camMonde.x, h, wy - camMonde.y);
  }

  // --- Mise à jour du voile ------------------------------------------------------------
  // La texture couvre un carré un peu plus grand que la vue, centré là où elle a été
  // dessinée ; le plan reste à cet endroit du monde quand la caméra bouge. On ne la redessine
  // que si la vue en approche du bord, si le champ change nettement, ou si le scanner a
  // découvert des cases (b.vues change).
  // E2f : une case découverte près du vaisseau est déjà dégagée par le trou du scanner (calculé
  // dans le shader) ; la texture n'est donc renvoyée pour de nouvelles cases que quand le
  // vaisseau a avancé d'un dixième du rayon du scanner (ou toutes les demi-secondes), au lieu
  // de chaque image en vol.
  const dessinVoile = { x: NaN, y: NaN, demi: 0, vues: -1, vx: NaN, vy: NaN, t: -1e9 };
  function majVoile(scene3, demi, rayonScanner) {
    const v = scene3.vaisseau;
    uVoile.uScan.value.set(v.x - camMonde.x, v.y - camMonde.y, Math.max(1, rayonScanner));
    uVoile.uCentre.value.set(-camMonde.x, -camMonde.y);
    uVoile.uR.value = g.rayon;
    uVoile.uFin.value = Math.max(1500, g.rayon * 0.03);
    const d = dessinVoile;
    const ecart = Math.max(Math.abs(camMonde.x - d.x), Math.abs(camMonde.y - d.y));
    const casesAJour = brouillard.vues === d.vues || (d.vues >= 0 && Math.hypot(v.x - d.vx, v.y - d.vy) < rayonScanner * 0.1 && scene3.t - d.t < 0.5);
    const aJour = casesAJour && ecart <= d.demi * 0.18 && demi <= d.demi * 0.98 && demi >= d.demi * 0.6;
    if (!aJour) {
      d.x = camMonde.x; d.y = camMonde.y; d.demi = demi * 1.25; d.vues = brouillard.vues;
      d.vx = v.x; d.vy = v.y; d.t = scene3.t;
      compteurs.voile++;
      const N = VOILE.resolution;
      const x0 = d.x - d.demi, y0 = d.y - d.demi, cote = d.demi * 2;
      vctx.globalCompositeOperation = 'source-over';
      vctx.clearRect(0, 0, N, N);
      vctx.fillStyle = `rgba(0,0,0,${VOILE.inconnu})`;
      vctx.fillRect(0, 0, N, N);
      vctx.globalCompositeOperation = 'destination-out';
      const e = N / cote;
      vctx.imageSmoothingEnabled = true;
      for (const b of brouillard.morceaux(x0, y0, x0 + cote, y0 + cote)) {
        vctx.drawImage(b.texture(), (b.x - x0) * e, (b.y - y0) * e, b.cote * e, b.cote * e);
      }
      texVoile.needsUpdate = true;
      voile.scale.set(cote, cote, 1);
    }
    voile.position.set(d.x - camMonde.x, 0, d.y - camMonde.y);
  }

  // --- Une image -----------------------------------------------------------------------
  let angleAvant = 0, roulis = 0;
  function dessiner(sc) {
    const debut = performance.now();
    const t = sc.t, dt = Math.max(0, Math.min(0.1, sc.dt || 0));
    o.maj(t);
    // Caméra : distance donnée par le champ (le « zoom » de E2b), centre décalé vers la
    // zone libre de l'interface, légère vibration en distorsion.
    distance = (sc.champ * H) / (2 * TAN * Math.min(L, H));
    zoomCourant = Math.min(L, H) / sc.champ;
    echelle = Math.min(OBJETS.echelleMax, Math.max(OBJETS.echelleMin, (sc.champ / 1800) ** OBJETS.echelleExposant));
    camMonde.x = sc.cam.x; camMonde.y = sc.cam.y;
    camera.near = distance * 0.05;
    camera.far = distance * 80;
    camera.position.copy(DIR_CAM).multiplyScalar(distance);
    const dis = sc.distorsion || { charge: 0, intensite: 0, eclair: 0 };
    if (dis.intensite > 0 && !sc.moinsAnim) {
      const amp = (sc.vibration * dis.intensite) / zoomCourant;
      camera.position.x += amp * (Math.sin(t * 47) * 0.6 + Math.sin(t * 89 + 1.3) * 0.4);
      camera.position.z += amp * (Math.sin(t * 53 + 0.7) * 0.6 + Math.sin(t * 97 + 2.1) * 0.4);
    }
    camera.lookAt(camera.position.x - DIR_CAM.x * distance, 0, camera.position.z - DIR_CAM.z * distance);
    camera.setViewOffset(L, H, 0, -Math.round(sc.decalage || 0), L, H);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Ciel, planète, couleur de la galaxie.
    const lo = sc.lointain || { fraction: 1, eclat: 1 };
    // Le ciel ne dépend que de la forme de l'image et de la galaxie : recalculé seulement
    // quand l'une change (la caméra ne tourne jamais).
    const cle = `${L}x${H}@${dpr}|${Math.round(sc.decalage || 0)}|${versionAmbiance}`;
    if (cle !== cleCiel) { cleCiel = cle; cuireCiel(); }
    etoilesLoin.scale.setScalar(distance * 36);
    etoilesLoin.position.copy(camera.position);
    etoilesLoin.geometry.setDrawRange(0, Math.floor(4000 * lo.fraction));
    etoilesLoin.material.opacity = lo.eclat;
    uFond.uEclat.value = ambiance.eclat * (0.35 + 0.65 * lo.eclat);
    // Planète géante : sous le plan, dans le coin bas droit de la vue (quelle que soit la forme
    // de l'écran), à une profondeur fixe en unités de la caméra : même taille à tout zoom.
    const P = PLANETE;
    const kx = Math.min(P.ecranX, TAN * (L / H) * P.bordX);
    const pr = P.profondeur * distance;
    planete.position.set(kx * pr, DIR_CAM.z * P.ecranY * pr - DIR_CAM.y * pr, -DIR_CAM.y * P.ecranY * pr - DIR_CAM.z * pr).add(camera.position);
    const rp = P.rayon * pr * ambiance.planete;
    planete.scale.setScalar(rp);
    planete.rotation.y += dt * 0.002;
    atmo.scale.setScalar(rp);
    atmo.position.copy(planete.position);
    // Dans la zone morte, la planète s'éteint avec les étoiles (vide, sombre).
    uPlanete.uEclat.value = ambiance.eclat * (0.12 + 0.88 * lo.eclat * lo.eclat);
    uAtmo.uEclat.value = uPlanete.uEclat.value;

    const coins = empreinte();
    let demi = 0;
    for (const c of coins) demi = Math.max(demi, Math.abs(c.x - camMonde.x), Math.abs(c.y - camMonde.y));
    demi = Math.max(demi * 1.12, sc.rayonScanner * 1.2);
    // Couleur de la galaxie : un plan sous le jeu qui lit la peinture de la galaxie.
    if (peinture) {
      uLav.uLavForce.value = coupees.has('lavis') ? 0 : LAVIS_FORCE;
      uLav.uLavDemi.value = demi * 1.3;
      uLav.uLavCentre.value.set(-camMonde.x, -camMonde.y);
      uLav.uLavEtendue.value = peinture.etendue;
      uFond.uInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      uFond.uCam.value.copy(camera.position);
      // Forme lointaine vue de la zone morte (objet à l'infini : distance fixe, taille qui
      // diminue en s'éloignant) ; elle apparaît doucement en quittant la bande de bord.
      const H2 = FIN_GALAXIE.halo;
      const d = Math.hypot(camMonde.x, camMonde.y) || 1;
      const a0 = H2.debut * g.rayon, a1 = H2.plein * g.rayon;
      const u = Math.min(1, Math.max(0, (d - a0) / (a1 - a0)));
      const w = u * u * (3 - 2 * u);
      halo.visible = w > 0.01;
      if (halo.visible) {
        const ra = H2.taille * Math.min(1, g.rayon / d) * (distance / 2400);
        const taille = 2 * (peinture.etendue / g.rayon) * ra * 1.6;
        halo.scale.set(taille, taille, 1);
        const cd = H2.centre * (distance / 2400);
        halo.position.set((-camMonde.x / d) * cd, -300, (-camMonde.y / d) * cd);
        halo.material.opacity = w * H2.eclat * 1.6;
      }
    }

    // Étoiles proches et poussière : densité locale ; en distorsion, traits étirés.
    const densite = g ? Math.min(1, densiteEtoiles(g, camMonde.x, camMonde.y) / 1.1 + 0.08) * attenuationBord(g, Math.hypot(camMonde.x, camMonde.y)) : 0;
    const v = sc.vaisseau;
    const vn = Math.hypot(v.vx, v.vy) || 1;
    for (const [p, boite] of [[etoilesProches, BOITE_ETOILES], [traits, BOITE_ETOILES], [poussiere, BOITE_POUSSIERE]]) {
      const u = p.material.uniforms;
      u.uDecal.value.set(((camMonde.x % boite) + boite) % boite, ((camMonde.y % boite) + boite) % boite);
    }
    const nEt = Q.etoiles;
    etoilesProches.geometry.setDrawRange(0, nEt);
    traits.geometry.setDrawRange(0, nEt * 2);
    poussiere.geometry.setDrawRange(0, Q.poussiere);
    etoilesProches.material.uniforms.uDens.value = densite;
    traits.material.uniforms.uDens.value = densite * 0.6;
    poussiere.material.uniforms.uDens.value = Math.min(1, densite * ambiance.poussiere + 0.1) * (densite > 0 ? 1 : 0);
    const k = dis.intensite;
    traits.visible = k > 0.03;
    etoilesProches.material.uniforms.uOp.value = 1 - Math.min(1, k * 1.5);
    if (traits.visible) {
      const l = 900 * k;
      traits.material.uniforms.uEtir.value.set((-v.vx / vn) * l, 0, (-v.vy / vn) * l);
      traits.material.uniforms.uOp.value = Math.min(1, k * 1.4);
    }
    poussiere.material.uniforms.uTaille.value = Math.max(1, 1.6 * Math.min(1.4, zoomCourant * 2.4)) * Math.min(dpr, 2);
    etoilesProches.material.uniforms.uTaille.value = 2 * Math.min(dpr, 2);

    // Astéroïdes des cases visibles (les plus gros d'abord ; au zoom large, les tout petits
    // ne sont plus dessinés).
    let n = 0;
    if (g && Math.hypot(camMonde.x, camMonde.y) < g.rayon * 1.02) {
      const C = CASE_ROCHERS, max = Math.min(ROCHERS_MAX, Q.asteroides);
      const sMin = 2.4 / zoomCourant / 2.6;
      const cx0 = Math.floor((camMonde.x - demi) / C), cx1 = Math.floor((camMonde.x + demi) / C);
      const cy0 = Math.floor((camMonde.y - demi) / C), cy1 = Math.floor((camMonde.y + demi) / C);
      for (let cy = cy0; cy <= cy1 && n < max; cy++) {
        for (let cx = cx0; cx <= cx1 && n < max; cx++) {
          for (const r of lireCaseRochers(cx, cy)) {
            if (n >= max || r.s < sMin) break;
            const px = r.x + Math.sin(t * 0.05 + r.ph) * r.d * 4;
            if (Math.abs(px - camMonde.x) > demi || Math.abs(r.y - camMonde.y) > demi) continue;
            eul.set(r.rx + r.wx * t, r.ry + r.wy * t, r.rz + r.wz * t);
            quat.setFromEuler(eul);
            vec.set(px - camMonde.x, r.h, r.y - camMonde.y);
            vec2.setScalar(r.s * Math.min(1.5, echelle));
            mat4.compose(vec, quat, vec2);
            rochers.setMatrixAt(n++, mat4);
          }
        }
      }
    }
    rochers.count = n;
    rochers.instanceMatrix.needsUpdate = true;

    // Vaisseau : position, cap, roulis en virage, flottement, moteurs, feux.
    placer(vaisseau, v.x, v.y, 8 + Math.sin(t * 1.4) * 1.2);
    vaisseau.scale.setScalar(OBJETS.vaisseau * echelle);
    let dA = v.angle - angleAvant;
    dA = Math.atan2(Math.sin(dA), Math.cos(dA));
    angleAvant = v.angle;
    const vitAng = dt > 0 ? dA / dt : 0;
    roulis += (Math.max(-0.6, Math.min(0.6, vitAng * 0.35)) - roulis) * Math.min(1, dt * 4);
    vaisseau.rotation.y = -v.angle;
    vaisseau.userData.corps.rotation.x = roulis;
    const ud = vaisseau.userData;
    // Boost (E2e) : flammes plus grandes et plus blanches, petite lueur derrière.
    const b = v.boost || 0;
    for (const m of ud.moteurs) {
      const s = 2.4 + v.poussee * 1.6 + b * 2.4 + k * 4 + Math.sin(t * (30 + b * 20)) * (0.25 + b * 0.35);
      m.scale.set(s, s, 1);
      m.material.color.setRGB(1, 0.66 - k * 0.25 + b * 0.26 * (1 - k), 0.38 - k * 0.2 + b * 0.42 * (1 - k));
    }
    for (const f of ud.feux) {
      f.sprite.material.opacity = f.rythme ? (t % 1.4 < 0.08 ? 1 : 0) : f.base * (0.75 + 0.25 * Math.sin(t * 2));
    }
    const ec = OBJETS.vaisseau * echelle;
    anneauSelection.position.set(v.x - camMonde.x, 1, v.y - camMonde.y);
    anneauSelection.scale.setScalar(ec * 8.6);
    anneauScanner.position.copy(anneauSelection.position);
    anneauScanner.scale.setScalar(sc.rayonScanner);
    // Lueur rouille derrière le vaisseau en distorsion ; anneau de charge qui se resserre.
    lueurMoteur.visible = k > 0.02 || b > 0.02;
    if (lueurMoteur.visible) {
      const lx = v.x - Math.cos(v.angle) * ec * 6, ly = v.y - Math.sin(v.angle) * ec * 6;
      placer(lueurMoteur, lx, ly, 8);
      const tl = (k > b * 0.4 ? 40 + 50 * k : 22 + 10 * b) / zoomCourant * 2;
      lueurMoteur.scale.set(tl, tl, 1);
      lueurMoteur.material.opacity = Math.max(0.75 * k, 0.4 * b);
    }
    charge.visible = dis.charge > 0;
    if (charge.visible) {
      const c = dis.charge, e2 = 1 - (1 - c) ** 2;
      const rr = (74 - 50 * e2) / zoomCourant;
      charge.position.set(v.x - camMonde.x, 10, v.y - camMonde.y);
      charge.scale.setScalar(rr);
      charge.rotation.y = c * 1.2;
      charge.userData.mat.opacity = 0.25 + 0.7 * c;
    }
    eclairDist.visible = dis.eclair > 0;
    if (eclairDist.visible) {
      const u = 1 - dis.eclair;
      eclairDist.position.set(v.x - camMonde.x, 6, v.y - camMonde.y);
      eclairDist.scale.setScalar((24 + u * 160) / zoomCourant);
      eclairDist.material.opacity = 0.6 * dis.eclair;
    }
    // Onde du radar.
    const imp = sc.impulsion;
    onde.visible = Boolean(imp);
    if (imp) {
      const rMax = Math.min(imp.rayon, Math.hypot(L, H) * 0.75 / zoomCourant);
      onde.position.copy(anneauSelection.position);
      onde.scale.setScalar(Math.max(sc.rayonScanner, rMax * (0.15 + 0.85 * imp.age)));
      onde.material.opacity = 0.45 * (1 - imp.age) ** 1.5;
    }
    // Destination et marqueur de clic.
    destination.visible = trait.visible = Boolean(sc.cible);
    if (sc.cible) {
      const p = 1 + 0.15 * Math.sin(t * 5);
      placer(destination, sc.cible.x, sc.cible.y, 2);
      destination.scale.setScalar((15 * p) / zoomCourant);
      const pos = trait.geometry.attributes.position;
      pos.setXYZ(0, v.x - camMonde.x, 2, v.y - camMonde.y);
      pos.setXYZ(1, sc.cible.x - camMonde.x, 2, sc.cible.y - camMonde.y);
      pos.needsUpdate = true;
      trait.computeLineDistances();
      trait.material.dashSize = 6 / zoomCourant; trait.material.gapSize = 9 / zoomCourant;
    }
    if (marqueur.visible) {
      tMarqueur += dt;
      placer(marqueur, clic.x, clic.y, 3);
      marqueur.scale.setScalar(((16 + tMarqueur * 40) / zoomCourant));
      marqueur.material.opacity = Math.max(0, 1 - tMarqueur * 1.6);
      if (tMarqueur > 0.6) marqueur.visible = false;
    }

    // Points d'intérêt et sorties : construits à la découverte, montrés près de la vue.
    lampesVisibles.length = 0;
    lampesEp.clear();
    const portee2 = (demi * OBJETS.distanceVue + 400) ** 2;
    const montrer = (genre, ref, etat, visite) => {
      const proche = (ref.x - camMonde.x) ** 2 + (ref.y - camMonde.y) ** 2 < portee2;
      if (!etat || (!proche && !objets.has(`${genre}${ref.i}`))) return;
      const e = objetDe(genre, ref);
      const voir = proche && etat > 0;
      if (etat === 1 && voir) {
        if (!e.inconnu) { e.inconnu = o.inconnu(); scene.add(e.inconnu); }
        e.inconnu.visible = true;
        placer(e.inconnu, ref.x, ref.y, 20);
        const s = (40 / zoomCourant) * (0.9 + 0.1 * Math.sin(t * 3 + ref.i));
        e.inconnu.scale.set(s, s, 1);
        e.inconnu.material.opacity = 0.75 + 0.25 * Math.sin(t * 3 + ref.i);
      } else if (e.inconnu) e.inconnu.visible = false;
      const montre = voir && etat >= 2;
      if (montre && !e.groupe) {
        e.groupe = genre === 'sortie' ? o.sortie(ref.type) : o.poi(ref.type, ref.graine ?? ref.i);
        e.groupe.rotation.y = ((ref.graine ?? ref.i * 977) % 628) / 100;
        scene.add(e.groupe);
      }
      if (e.groupe) e.groupe.visible = montre;
      if (e.etiquette) {
        e.etiquette.visible = montre;
        if (!montre) positionnerEtiquette(e.etiquette, 0, 0, 0, 0); // la cache
      }
      if (!montre) return;
      if (!e.etiquette) e.etiquette = creerEtiquette(nomObjet(genre, ref), genre === 'poi' ? VIE[ref.type] : 0, ref.type);
      if (e.etiquette.visite !== Boolean(visite)) { e.etiquette.visite = Boolean(visite); e.etiquette.racine.classList.toggle('visite', e.etiquette.visite); }
      const gr = e.groupe;
      // Échelle propre au type ; le haut du modèle reste sous le plan du vaisseau.
      const ep = echelleType(ref.type) * echelle;
      const hPoi = OBJETS.profondeur * echelle - (gr.userData.haut || 0) * ep;
      placer(gr, ref.x, ref.y, hPoi);
      gr.scale.setScalar(ep);
      const u = gr.userData;
      if (u.tourne) for (const r of u.tourne) r.objet.rotation[r.axe] += r.vitesse * dt;
      if (u.derive) gr.rotation.y += u.derive * dt;
      if (u.pulse) for (const p of u.pulse) p.materiau.emissiveIntensity = p.base * (0.55 + 0.45 * Math.sin(t * p.vitesse + ref.i));
      if (u.onde) { const f = (t * 0.6 + ref.i * 0.13) % 1; u.onde.scale.setScalar(1 + f * 2.2); u.onde.material.opacity = 0.8 * (1 - f); }
      if (u.lampes) {
        lampesEp.set(gr, ep);
        for (const l of u.lampes) {
          let f;
          if (l.clignote) f = (t + ref.i * 0.3) % 1.6 < 0.18 ? 1 : 0.12;
          else if (l.doux) f = 0.7 + 0.3 * Math.sin(t * 1.7 + l.ph + ref.i);
          else f = Math.sin(t * 3 + l.ph) > -0.85 && Math.random() > 0.03 ? 1 : 0.15; // grésille
          l.sprite.material.opacity = l.base * f;
          if (l.pos) {
            const o = poolLampes[lampesVisibles.length] || (poolLampes[lampesVisibles.length] = { l: null, gr: null, f: 0 });
            o.l = l; o.gr = gr; o.f = f;
            lampesVisibles.push(o);
          }
        }
      }
      // Étiquette sous l'objet, barre de vie au-dessus.
      const r = (u.rayon || 12) * ep;
      positionnerEtiquette(e.etiquette, ref.x, ref.y, r, hPoi);
    };
    if (g) {
      for (const { s, etat } of sc.sorties) montrer('sortie', s, etat, false);
      for (const { p, etat, visite } of sc.pois) montrer('poi', p, etat, visite);
    }
    // Étiquette du vaisseau : seulement sa barre de vie (en blocs).
    positionnerEtiquette(etiquetteVaisseau, v.x, v.y, ec * 9, 8);
    placerEtiquettes(sc.obstacles || [], sc.limites);

    // Mise en évidence.
    crans.visible = Boolean(sc.survol);
    if (sc.survol) {
      const e = objets.get(`${'saut' in sc.survol ? 'sortie' : 'poi'}${sc.survol.i}`);
      const r = Math.max(30 / zoomCourant, ((e?.groupe?.userData.rayon || 12) * echelleType(sc.survol.type) * echelle) * 1.15);
      placer(crans, sc.survol.x, sc.survol.y, 4);
      crans.scale.setScalar(r * (1 + 0.04 * Math.sin(t * 4)));
      crans.rotation.y = t * 0.4;
    }

    // Lampes des épaves : les plus proches du vaisseau reçoivent les vraies lumières.
    lampesVisibles.sort(parDistance);
    for (let i = 0; i < LUMIERES; i++) {
      const lv = lampesVisibles[i];
      const lum = lumieres[i];
      if (!lv) { lum.intensity = 0; continue; }
      lum.position.copy(lv.l.pos).applyMatrix4(lv.gr.matrixWorld);
      const ep = lampesEp.get(lv.gr) || OBJETS.poi * echelle;
      lum.position.y += 1.5 * ep;
      lum.distance = 40 * ep;
      lum.intensity = 40 * ep * ep * lv.f;
    }
    // Étincelles : elles partent des épaves visibles.
    const sources = sourcesEtincelles;
    sources.length = 0;
    for (const e of objets.values()) if (e.groupe?.visible && e.groupe.userData.etincelles) for (const p of e.groupe.userData.etincelles) sources.push(p, e.groupe);
    const ep = echelleType('epave') * echelle;
    const NS = Math.min(ETINCELLES_MAX, Q.etincelles);
    for (let i = 0; i < ETINCELLES_MAX; i++) {
      const s = etinVie[i];
      s.vie -= dt;
      if (i < NS && s.vie <= 0 && sources.length && Math.random() < 0.08) {
        const k = (i % (sources.length / 2)) * 2;
        const p = sources[k], gr = sources[k + 1];
        vec.copy(p).applyMatrix4(gr.matrixWorld);
        s.x = vec.x; s.y = vec.y; s.z = vec.z;
        s.vx = (Math.random() - 0.5) * 8 * ep; s.vy = Math.random() * 7 * ep; s.vz = (Math.random() - 0.5) * 8 * ep;
        s.vie = 0.4 + Math.random() * 0.8;
        s.cx = camMonde.x; s.cy = camMonde.y;
      }
      s.vy -= dt * 4 * ep;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      const on = s.vie > 0;
      // Les étincelles vivent dans le monde : on les recale quand la caméra bouge.
      etinPos[i * 3] = on ? s.x + (s.cx - camMonde.x) : 0;
      etinPos[i * 3 + 1] = on ? s.y : -1e6;
      etinPos[i * 3 + 2] = on ? s.z + (s.cy - camMonde.y) : 0;
    }
    geoEtin.attributes.position.needsUpdate = true;
    etincelles.material.size = 2.2 * ep / 4;

    // Voile du brouillard.
    if (brouillard) majVoile(sc, demi, sc.rayonScanner);

    // Couches retirées pour une mesure (E2f) : réappliqué à chaque image (rien sinon).
    appliquerCoupes();
    // Rendu.
    const q = debutChrono();
    if (composer && bloomActif()) composer.render(dt); else renderer.render(scene, camera);
    finChrono(q);
    mesures = { image: performance.now() - debut, rochers: n, objets: objets.size };
  }

  let coupeesAvant = 0;
  function appliquerCoupes() {
    if (!coupees.size && !coupeesAvant) return;
    coupeesAvant = coupees.size;
    const c = (n) => !coupees.has(n);
    fondCiel.visible = etoilesLoin.visible = c('nebuleuse');
    planete.visible = atmo.visible = c('planete');
    voile.visible = c('voile');
    rochers.visible = c('asteroides');
    etincelles.visible = c('etincelles');
    for (const l of lumieres) l.visible = c('lumieres');
    etoilesProches.visible = poussiere.visible = c('poussiere');
    if (!c('poussiere')) traits.visible = false;
    if (!c('lavis')) halo.visible = false;
    if (!c('objets')) for (const e of objets.values()) { if (e.groupe) e.groupe.visible = false; if (e.inconnu) e.inconnu.visible = false; }
  }

  // Étiquettes : chaque image, on calcule la place voulue (positionnerEtiquette), puis
  // placerEtiquettes() règle les chevauchements et n'écrit dans le DOM que ce qui change.
  // Une étiquette reste entière dans l'écran (décalée vers l'intérieur près d'un bord) ;
  // hors de l'écran, sous un repère ou sous une autre étiquette impossible à décaler, elle
  // est cachée.
  const aPlacer = [];
  function positionnerEtiquette(et, wx, wy, r, h) {
    if (!et.visible) { et.veut = false; aPlacer.push(et); return; }
    if (!et.l) mesurerEtiquette(et);
    const bas = versEcran(wx, wy + r * 0.8, h);
    et.veut = true;
    et.cx = bas.x; et.cy = bas.y + 4; // haut du cadre du nom, centré en x
    if (et.barre) { const haut = versEcran(wx, wy - r * 0.8, h); et.cbx = haut.x; et.cby = haut.y; }
    aPlacer.push(et);
  }
  // Rectangles déjà pris (réutilisés d'une image à l'autre : rien de créé par image).
  const pris = [];
  let nPris = 0, obstaclesCourants = [];
  const prendre = (x0, x1, y0, y1) => {
    const o = pris[nPris] || (pris[nPris] = { x0: 0, x1: 0, y0: 0, y1: 0 });
    nPris++;
    o.x0 = x0; o.x1 = x1; o.y0 = y0; o.y1 = y1;
  };
  const chevauche = (x0, y0, x1, y1) => {
    for (const o of obstaclesCourants) if (x0 < o.x1 && x1 > o.x0 && y0 < o.y1 && y1 > o.y0) return true;
    for (let i = 0; i < nPris; i++) { const o = pris[i]; if (x0 < o.x1 + 2 && x1 > o.x0 - 2 && y0 < o.y1 + 2 && y1 > o.y0 - 2) return true; }
    return false;
  };
  // Le vaisseau d'abord, puis du haut vers le bas de l'écran.
  const ordreEtiquettes = (a, b) => (a === etiquetteVaisseau ? -1 : b === etiquetteVaisseau ? 1 : (a.cy || 0) - (b.cy || 0));
  function placerEtiquettes(obstacles, limites) {
    nPris = 0; obstaclesCourants = obstacles;
    const marge = 4;
    // Bande verticale libre (entre les bandeaux du haut et la console) : un nom n'en sort pas.
    const yMin = limites ? Math.max(marge, limites.h - 4) : marge, yMax = limites ? Math.min(H - marge, limites.b + 4) : H - marge;
    aPlacer.sort(ordreEtiquettes);
    for (const et of aPlacer) {
      let montre = et.veut && et.cx > -et.l * 0.25 && et.cx < L + et.l * 0.25 && et.cy > yMin - 3 * et.h && et.cy < yMax + et.h;
      let x = 0, y = 0;
      if (montre && et !== etiquetteVaisseau) {
        x = Math.min(L - marge - et.l / 2, Math.max(marge + et.l / 2, et.cx));
        y = Math.min(yMax - et.h, Math.max(yMin, et.cy));
        // Chevauchement : on essaie juste en dessous, puis juste au-dessus de l'objet.
        let ok = !chevauche(x - et.l / 2, y, x + et.l / 2, y + et.h);
        for (let k = 0; k < 2 && !ok; k++) {
          y += k === 0 ? et.h + 2 : -2 * (et.h + 2);
          ok = y >= yMin && y + et.h <= yMax && !chevauche(x - et.l / 2, y, x + et.l / 2, y + et.h);
        }
        montre = ok;
        if (montre) prendre(x - et.l / 2, x + et.l / 2, y, y + et.h);
      }
      let barre = et.barre && et.veut && et.cbx > 0 && et.cbx < L && (et === etiquetteVaisseau ? et.cby > 0 && et.cby < H : et.cby - et.bh > yMin && et.cby < yMax);
      if (barre) {
        const x0 = et.cbx - et.bl / 2, y0 = et.cby - et.bh;
        barre = !chevauche(x0, y0, x0 + et.bl, et.cby) || et === etiquetteVaisseau;
        if (barre) prendre(x0, x0 + et.bl, y0, et.cby);
      }
      const cacheNom = !montre || et === etiquetteVaisseau;
      if (cacheNom !== et.cache) { et.cache = cacheNom; et.racine.style.visibility = cacheNom ? 'hidden' : ''; }
      if (et.barre && Boolean(barre) !== et.barreMontree) { et.barreMontree = Boolean(barre); et.barre.style.visibility = barre ? '' : 'hidden'; }
      if (montre && !cacheNom && !(Math.abs(x - et.x) <= 0.4 && Math.abs(y - et.y) <= 0.4)) {
        et.x = x; et.y = y;
        et.racine.style.transform = `translate3d(${(x - et.l / 2).toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }
      if (barre && !(Math.abs(et.cbx - et.bx) <= 0.4 && Math.abs(et.cby - et.by) <= 0.4)) {
        et.bx = et.cbx; et.by = et.cby;
        et.barre.style.transform = `translate3d(${(et.cbx - et.bl / 2).toFixed(1)}px, ${(et.cby - et.bh).toFixed(1)}px, 0)`;
      }
    }
    aPlacer.length = 0;
  }

  function appliquerDensite() {
    dpr = Math.min(window.devicePixelRatio || 1, Q.densite, densiteMax);
    renderer.setPixelRatio(dpr);
    renderer.setSize(L, H, false);
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(L, H);
      // UnrealBloomPass ignore sa « resolution » après sa création (défaut d'E2d : le réglage
      // n'avait aucun effet) : on lui donne directement la taille voulue. Son premier calque
      // fait la moitié de ce qu'on lui donne.
      const res = modeBloom === 'leger' ? BLOOM_LEGER : Q.bloom?.resolution;
      if (bloom && Q.bloom && modeBloom) bloom.setSize(Math.max(2, Math.round(L * dpr * res * 2)), Math.max(2, Math.round(H * dpr * res * 2)));
    }
  }
  // Taille du canvas suivie sans mesure à chaque image.
  let tailleSale = true;
  const observateur = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { tailleSale = true; }) : null;
  observateur?.observe(canvas);
  if (!observateur) window.addEventListener('resize', () => { tailleSale = true; });

  return {
    get zoom() { return zoomCourant; },
    get densite() { return dpr; },
    get largeur() { return L; },
    get hauteur() { return H; },
    get distance() { return distance; },
    get mesures() { return mesures; },
    get qualite() { return Object.keys(QUALITES).find((k) => QUALITES[k] === Q); },
    get decorEnCache() { return casesRochers.size; },
    get info() { return renderer.info.render; },
    // Essais seulement (tests/e2d.mjs) : accès aux objets internes de la scène.
    get _debug() { return { voileCanvas, voile, uVoile, camera, scene, planete, atmo, onde, composer, renderer }; },
    versEcran: (x, y) => versEcran(x, y, 0),
    versMonde,
    empreinte,
    galaxie(galaxie, b) {
      g = galaxie;
      brouillard = b;
      vider();
      casesRochers.clear();
      poisParCase = new Map();
      for (const p of [...g.pois, ...g.sorties]) {
        const cx = Math.floor(p.x / CASE_ROCHERS), cy = Math.floor(p.y / CASE_ROCHERS);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          const k = `${cx + dx},${cy + dy}`;
          if (!poisParCase.has(k)) poisParCase.set(k, []);
          poisParCase.get(k).push(p);
        }
      }
      dessinVoile.vues = -1;
      peinture = peindreGalaxie(g);
      texGalaxie?.dispose(); texSilhouette?.dispose();
      texGalaxie = new THREE.CanvasTexture(peinture.canvas);
      texGalaxie.colorSpace = THREE.SRGBColorSpace;
      uLav.uLavTex.value = texGalaxie;
      texSilhouette = new THREE.CanvasTexture(peinture.silhouette);
      texSilhouette.colorSpace = THREE.SRGBColorSpace;
      halo.material.map = texSilhouette;
      halo.material.needsUpdate = true;
      appliquerAmbiance();
    },
    get peinture() { return peinture; },
    dimensionner() {
      const nd = Math.min(window.devicePixelRatio || 1, Q.densite, densiteMax);
      if (!tailleSale && nd === dpr) return false;
      tailleSale = false;
      const r = canvas.getBoundingClientRect();
      const nL = Math.max(1, Math.round(r.width)), nH = Math.max(1, Math.round(r.height));
      if (nL === L && nH === H && nd === dpr) return false;
      L = nL; H = nH;
      camera.aspect = L / H;
      appliquerDensite();
      return true;
    },
    // Baisse automatique (expedition.js) : un cran de densité de moins ; false au plancher.
    reduireDensite() {
      if (dpr <= FLUIDITE.densiteMin + 0.01) return false;
      densiteMax = Math.max(FLUIDITE.densiteMin, dpr - FLUIDITE.pasDensite);
      appliquerDensite();
      return true;
    },
    changerQualite(id) {
      if (!QUALITES[id]) return;
      const avant = Q;
      Q = QUALITES[id];
      densiteMax = 2;
      modeBloom = 'plein';
      preparerBloom();
      appliquerDensite();
      if (avant.planete !== Q.planete && g) cuireSurface();
    },
    // Palier de la qualité Automatique (E2f) : qualité, plafond de densité, halo.
    appliquerPalier(p) {
      if (!QUALITES[p.qualite]) return;
      const avant = Q;
      Q = QUALITES[p.qualite];
      densiteMax = p.densite;
      modeBloom = p.bloom;
      preparerBloom();
      appliquerDensite();
      if (avant.planete !== Q.planete && g) cuireSurface();
    },
    get palier() { return { qualite: Object.keys(QUALITES).find((k) => QUALITES[k] === Q), densite: dpr, bloom: Q.bloom ? modeBloom : null }; },
    get tempsGpu() { return gpuMs; },
    get chronoGpu() { return Boolean(extTimer); },
    get tailleRendu() { return { l: Math.round(L * dpr), h: Math.round(H * dpr) }; },
    get compteurs() { return compteurs; },
    couper(nom, oui = true) {
      if (oui) coupees.add(nom); else coupees.delete(nom);
      if (nom === 'bloom') appliquerDensite();
    },
    // Rayon approximatif (pixels) d'un objet à l'écran, pour viser au doigt.
    rayonEcran(genre, ref) {
      const e = ref && objets.get(`${genre}${ref.i}`);
      const r = e?.groupe?.userData.rayon || (genre === 'sortie' ? 18 : 12);
      return r * 0.75 * echelleType(ref?.type) * echelle * zoomCourant;
    },
    marquerClic(x, y) { clic.x = x; clic.y = y; tMarqueur = 0; marqueur.visible = true; },
    nomVaisseau(nom) { etiquetteVaisseau.nom.textContent = nom; },
    // Après un changement de taille du texte : les étiquettes seront remesurées.
    remesurer() { for (const e of objets.values()) if (e.etiquette) e.etiquette.l = 0; etiquetteVaisseau.l = 0; },
    dessiner,
    detruire() {
      observateur?.disconnect();
      rtCiel?.dispose(); rtSurface?.dispose();
      vider();
      etiquetteVaisseau.remove();
      composer?.dispose?.();
      renderer.dispose();
    },
  };
}
