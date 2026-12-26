// Rendu 3D d'une galaxie (étape E2d), vue plongeante façon RTS, avec Three.js 0.160.
//
// const r = creerRendu3D(THREE, extras, { canvas, etiquettes, modele }) ; modele() (EV) donne
//   l'identifiant du vaisseau piloté (data/vaisseaux.js), suivi à chaque image ;
//   extras = { mergeGeometries } (chargé par expedition.js) ; etiquettes : calque DOM des noms
//   et barres de vie.
// r.galaxie(g, brouillard) au chargement d'une galaxie ; r.dimensionner() suit la taille du
// canvas (true si elle a changé) ; r.dessiner(scene) calcule et dessine une image ;
// r.versEcran(x, y) / r.versMonde(x, y) convertissent monde <-> pixels CSS (plan du jeu) ;
// r.empreinte() -> les 4 coins (monde) de la vue au sol, pour la minicarte ;
// r.marquerClic(x, y, objet) : anneau vert qui se referme sur l'endroit (ou l'objet) touché ;
// r.alleger() : cran suivant de l'allègement automatique si l'appareil peine (false au
// dernier cran) ; r.zoom (pixels CSS par unité au niveau du vaisseau) ; r.mesures (temps de la
// dernière image, en ms) ; r.densite (pixels de rendu par pixel CSS) ; r.cranAllegement ;
// r.bloom (halo lumineux actif) ; r.finir() (attend la fin du dessin) et r.remettre()
// (premier cran) servent au calibrage (E2e.3).
// Tir (E2f.2) : les astéroïdes sont tirés case par case de la graine, chacun avec un id stable
// « cx,cy,i ». r.rochersDetruits = Set d'ids (jamais dessinés) ; r.rocherProche(x, y, portee,
// tailleMin) -> rocher { id, x, y, s } le plus proche, ou null ; r.rocher(id) -> rocher ou null ;
// r.tirer(bouche, rocher, duree) lance un trait depuis une bouche du vaisseau (index de
// userData.bouches) qui arrive sur le rocher en duree secondes ; r.exploser(rocher, texte)
// fait éclater le rocher (étincelles, éclair, texte qui monte, par exemple « +2 minerai »).
// Combat (E4) : r.tirer et r.exploser acceptent aussi un ennemi ou un nid (objet { x, y, h, s,
// d: 0, ph }) ; le réticule devient rouge sur un ennemi ou un nid (genre). r.ajouterCouche(fn)
// : fn(scene, dt, t) appelée à chaque image juste avant le dessin (combat3d.js) ; r.interne :
// ce dont une couche a besoin (THREE, scène, placer, versEcran, vaisseau, zoom...).
// r.vieObjet(genre, i, part) : barre de vie d'un point d'intérêt (nid) ; r.eteindre(genre, i) :
// nid détruit (plus de lueur ni de pulsation) ; r.vieVaisseau(part) : barre du vaisseau.
// E9 : r.masquer(genre, i, 'modele' | 'tout') : un boss (boss3d.js) remplace le modèle d'un point
// d'intérêt (et son nom avec 'tout') ; r.teinte(r, v, b) multiplie le fond (galaxie éteinte).
// scene.secousse (pixels) : légère secousse de l'image quand le vaisseau est touché.
//
// Image nette (E2e.2, ALLEGEMENT dans data/rendu3d.js) : le canvas couvre la carte, dessiné à
// la définition de l'écran (densité plafonnée à 1,5). L'allègement retire d'abord le halo
// lumineux, puis baisse la définition (l'image est alors agrandie avec lissage).
//
// scene = { cam: { x, y } (point regardé), champ, decalage (pixels : centre de la zone libre
//   par rapport au centre de l'écran), t, dt, vaisseau: { x, y, vx, vy, angle, poussee, boost (0 à 1, E2e) },
//   cible: { x, y } | null, rayonScanner, pois: [{ p, etat, visite }], sorties: [{ s, etat }],
//   survol: objet | null, lointain: { fraction, eclat }, impulsion: { age, rayon } | null,
//   distorsion: { charge, intensite, eclair }, vibration (pixels), moinsAnim (booléen),
//   obstacles: [{ x0, y0, x1, y1 }] (E2e : rectangles que les noms évitent, repères compris),
//   limites: { h, b } (E2e : bande verticale libre entre les bandeaux et la console),
//   tir: { cible: rocher | null } (E2f.2 : la tourelle se tourne vers la cible, réticule),
//   saut: rendu de l'animation de saut (E3, saut.js et saut3d.js) ou null }.
//   L'appelant réutilise le même objet d'une image à l'autre (rien n'est créé par image).
//
// Coordonnées : le monde du jeu est en (x, y) ; en 3D, x reste x et y devient z (vers le bas
// de l'écran), la hauteur est y. Précision : le monde est recentré à chaque image sur le
// point regardé (tout est placé par différence avec lui, en double précision), si bien
// qu'un vaisseau à 10 millions d'unités du centre se dessine aussi net qu'au centre.
//
// Couches : fond lointain (E2e.2 : deux couches de nébuleuses et des étoiles, très loin sous
// le plan, fixes dans le monde : elles défilent lentement, en parallaxe), couleur de la galaxie (peinture.js) et sa forme lointaine vue de la
// zone morte, étoiles proches (étirées en distorsion), poussière, astéroïdes instanciés (tirés
// case par case de la graine), points d'intérêt et sorties (objets3d.js), vaisseau, anneaux
// (scanner, destination, charge de la distorsion, onde du radar), étincelles, puis le voile
// du brouillard (texture calculée comme en 2D, posée sur le plan, bord doux), et le bloom.
// Rien n'est recréé à chaque image : les objets sont construits à la découverte puis gardés.
//
// Performance (E2e) : ce qui ne change pas d'une image à l'autre est calculé une seule fois.
// - Fond lointain : les nébuleuses sont calculées une fois par galaxie dans deux textures qui
//   se répètent sans couture ; à chaque image, une seule passe sur l'écran lit les deux couches
//   (la plus proche est retrouvée par le calcul du rayon de vue, sans seconde passe).
// - Shaders animés des objets (trou noir, faille, anomalie, porte) : bruit lu dans
//   une petite texture précalculée au lieu de cinq octaves de bruit par pixel (objets3d.js).
// - Maillages fixes d'un même modèle fusionnés par matériau (beaucoup moins d'appels de dessin).
// - Voile du brouillard : redessiné seulement quand la vue a assez bougé ou qu'une case a été
//   découverte ; le trou du scanner autour du vaisseau est calculé dans le shader.
// - Halo lumineux léger (E2e.2) : seuil et flou au quart puis au huitième de la taille, ajouté
//   dans la passe finale (rendu des couleurs compris) : une seule passe pleine taille en plus
//   de la scène ; densité de pixels jamais au-dessus de celle de l'écran ; taille du canvas suivie par un ResizeObserver (aucune mesure de mise en page
//   à chaque image) ; étiquettes DOM touchées seulement quand elles changent et cachées hors
//   de l'écran.

import { surveillerContexte } from './contexte3d.js';
import { tirer, FINITION, GRAIN, imageDuFilm } from './pellicule.js';
import { creerObjets } from './objets3d.js';
import { creerEffetsSaut } from './saut3d.js';
import { creerEffets3D } from './effets3d.js';
import { ICONES } from './icones.js';
import { peindreGalaxie } from './peinture.js';
import { creerAlea, deriver } from './alea.js';
import { attenuationBord, densiteEtoiles } from './galaxie.js';
import { ALPHA_INCONNU } from './brouillard.js';
import { TYPES_POI, SORTIES, FIN_GALAXIE, TIR } from '../data/galaxies.js';
import { RENDU, ALLEGEMENT, FOND, CAMERA_3D, OBJETS, AMBIANCES, PELLICULE, VOILE, MATIERES, LISIBILITE } from '../data/rendu3d.js';

const echelleType = (type) => OBJETS.echelles[type] ?? OBJETS.poi;
// RT : une épave légendaire est plus grande ; emportée par le faisceau, elle rapetisse (ref.part).
const echelleObjet = (ref) => echelleType(ref?.type) * (ref?.legende ? OBJETS.legende * (ref.part ?? 1) : 1);

const CASE_ROCHERS = 1200;
const ROCHERS_MAX = 1500; // réserve : le seuil de taille glisse au lieu de sauter
// Taille affichée des rochers par rapport à leur taille de jeu (E2f.2b : au zoom normal, ils
// faisaient quelques pixels sombres et on ne les voyait pas).
const ROCHER_VISUEL = 2.4;
const HISTO = 40; // cases de l'histogramme des tailles (une par unité de taille)
const ETOILES_MAX = 3000, POUSSIERE_MAX = 1800, ETINCELLES_MAX = 160;
const BOITE_ETOILES = 14000, BOITE_POUSSIERE = 5000;
const LUMIERES = 3;

export function creerRendu3D(THREE, extras, { canvas, etiquettes, modele = null }) {
  const Q = RENDU;
  tirer(THREE);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  surveillerContexte(canvas);
  renderer.setPixelRatio(1); // le canvas est dimensionné à la main (densité de l'allègement)
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA_3D.fov, 1, 1, 10000);
  const ELEV = THREE.MathUtils.degToRad(CAMERA_3D.elevation);
  const DIR_CAM = new THREE.Vector3(0, Math.sin(ELEV), Math.cos(ELEV));
  const TAN = Math.tan(THREE.MathUtils.degToRad(CAMERA_3D.fov) / 2);
  const o = creerObjets(THREE, { segments: Q.segments, elevation: CAMERA_3D.elevation, fusion: extras.mergeGeometries });

  // L, H : taille du canvas (pixels CSS) ; dpr : pixels du canvas par pixel CSS ; bw, bh :
  // taille du canvas en pixels ; cran : rang dans ALLEGEMENT ; bloomActif : halo lumineux.
  let L = 1, H = 1, dpr = 1, cran = 0, bw = 1, bh = 1, bloomActif = true, sansBloomEssai = false;
  let distance = 2000, zoomCourant = 1, echelle = 1;
  const camMonde = { x: 0, y: 0 };
  let g = null, brouillard = null, ambiance = AMBIANCES.lourde;
  let mesures = { image: 0 };

  // --- Halo lumineux léger (E2e.2) ------------------------------------------------------
  // La scène est dessinée dans un calque (couleurs non bornées, demi-flottants). Ce qui dépasse
  // le seuil est réduit au quart de la taille (16 pixels lus en 4 lectures lissées), flouté
  // (deux passes de 5 lectures), réduit encore de moitié et flouté de même (halo large). La
  // passe finale ajoute les deux halos à la scène, puis fait le rendu des couleurs (ACES) et
  // l'encodage de l'écran, comme l'ancien OutputPass. Sans halo (allègement), la passe finale
  // reste (mêmes couleurs : les mélanges se font avant le rendu des couleurs, comme avec le
  // halo), seules les passes du halo sont sautées.
  const B = Q.bloom;
  const optCalque = { type: THREE.HalfFloatType, depthBuffer: false };
  const rtScene = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const rtQuart = [new THREE.WebGLRenderTarget(1, 1, optCalque), new THREE.WebGLRenderTarget(1, 1, optCalque)];
  const rtHuit = [new THREE.WebGLRenderTarget(1, 1, optCalque), new THREE.WebGLRenderTarget(1, 1, optCalque)];
  const camPost = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const scenePost = new THREE.Scene();
  scenePost.add(quad);
  const vertPost = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const passe = (fragmentShader, uniforms, final = false) => new THREE.ShaderMaterial({ uniforms, vertexShader: vertPost, fragmentShader, depthTest: false, depthWrite: false, toneMapped: final });
  // Réduction : 4 lectures lissées à un pixel de la source couvrent un carré de 4 x 4 pixels.
  const fragReduire = 'uniform sampler2D uTex;uniform vec2 uTexel;uniform float uSeuil;varying vec2 vU;void main(){vec2 d=uTexel;'
    + 'vec3 c=(texture2D(uTex,vU+vec2(-d.x,-d.y)).rgb+texture2D(uTex,vU+vec2(d.x,-d.y)).rgb+texture2D(uTex,vU+vec2(-d.x,d.y)).rgb+texture2D(uTex,vU+vec2(d.x,d.y)).rgb)*.25;'
    + 'gl_FragColor=vec4(max(c-uSeuil,0.),1.);}';
  // Flou gaussien de 9 pixels en 5 lectures lissées (poids et décalages classiques).
  const fragFlou = 'uniform sampler2D uTex;uniform vec2 uDir;varying vec2 vU;void main(){'
    + 'vec3 c=texture2D(uTex,vU).rgb*.2270270;'
    + 'c+=(texture2D(uTex,vU+uDir*1.3846154).rgb+texture2D(uTex,vU-uDir*1.3846154).rgb)*.3162162;'
    + 'c+=(texture2D(uTex,vU+uDir*3.2307692).rgb+texture2D(uTex,vU-uDir*3.2307692).rgb)*.0702703;'
    + 'gl_FragColor=vec4(c,1.);}';
  // Étalonnage (EG) : propre à la particularité de la galaxie (AMBIANCES.etalonnage) : couleur
  // ajoutée aux ombres, gain des lumières, saturation (avant le rendu des couleurs), puis
  // contraste et vignette (après). Quelques opérations par pixel, dans la passe finale qui
  // existait déjà : aucun coût de passe en plus.
  const ETALONNAGE = 'uniform vec3 uOmbres;uniform vec3 uGain;uniform float uSat;uniform float uContraste;uniform float uVignette;uniform float uFlash;'
    + 'vec3 etalonner(vec3 c){c=c*uGain+uOmbres*(1.-clamp(dot(c,vec3(.3333))*3.,0.,1.));float l=dot(c,vec3(.2126,.7152,.0722));return max(vec3(0.),mix(vec3(l),c,uSat))*(1.+uFlash)+uFlash*.012;}'
    + GRAIN + 'vec3 finir(vec3 c,vec2 u){c=clamp((c-.5)*uContraste+.5,0.,1.);vec2 d=u-.5;d.x*=1.25;float v=1.-uVignette*smoothstep(.25,.95,dot(d,d)*2.2);return grainer(c*v);}';
  const fragFinal = 'uniform sampler2D uScene;uniform sampler2D uProche;uniform sampler2D uLoin;uniform float uForce;uniform vec3 uTeinteHalo;uniform float uPoidsProche;uniform float uPoidsLoin;varying vec2 vU;' + ETALONNAGE + 'void main(){'
    + 'vec3 c=texture2D(uScene,vU).rgb+uTeinteHalo*uForce*(uPoidsProche*texture2D(uProche,vU).rgb+uPoidsLoin*texture2D(uLoin,vU).rgb);'
    + 'gl_FragColor=vec4(etalonner(c),1.);' + FINITION + 'gl_FragColor.rgb=finir(gl_FragColor.rgb,vU);}';
  const uEtal = { uOmbres: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1 }, uContraste: { value: 1 }, uVignette: { value: 0 }, uFlash: { value: 0 }, uGrain: { value: 0 } };
  const v2 = () => ({ value: new THREE.Vector2() });
  const matSeuil = passe(fragReduire, { uTex: { value: rtScene.texture }, uTexel: v2(), uSeuil: { value: B.seuil } });
  const matReduire = passe(fragReduire, { uTex: { value: rtQuart[0].texture }, uTexel: v2(), uSeuil: { value: 0 } });
  const flous = [
    passe(fragFlou, { uTex: { value: rtQuart[0].texture }, uDir: v2() }), passe(fragFlou, { uTex: { value: rtQuart[1].texture }, uDir: v2() }),
    passe(fragFlou, { uTex: { value: rtHuit[0].texture }, uDir: v2() }), passe(fragFlou, { uTex: { value: rtHuit[1].texture }, uDir: v2() }),
  ];
  const matFinal = passe(fragFinal, {
    uScene: { value: rtScene.texture }, uProche: { value: rtQuart[0].texture }, uLoin: { value: rtHuit[0].texture },
    uForce: { value: B.force }, uTeinteHalo: { value: new THREE.Vector3(...PELLICULE.halation) }, uPoidsProche: { value: B.proche }, uPoidsLoin: { value: B.loin }, ...uEtal,
  }, true);
  // Sans halo, la passe finale ne lit que la scène (une lecture par pixel au lieu de trois :
  // sensible quand le navigateur calcule l'image sans la carte graphique).
  const matCopie = passe('uniform sampler2D uScene;varying vec2 vU;' + ETALONNAGE + 'void main(){gl_FragColor=vec4(etalonner(texture2D(uScene,vU).rgb),1.);' + FINITION + 'gl_FragColor.rgb=finir(gl_FragColor.rgb,vU);}', { uScene: { value: rtScene.texture }, ...uEtal }, true);
  function postPasse(mat, cible) {
    quad.material = mat;
    renderer.setRenderTarget(cible);
    renderer.render(scenePost, camPost);
  }
  function tailleHalo() {
    const qw = Math.max(1, Math.ceil(bw / 4)), qh = Math.max(1, Math.ceil(bh / 4));
    const hw = Math.max(1, Math.ceil(qw / 2)), hh = Math.max(1, Math.ceil(qh / 2));
    rtScene.setSize(bw, bh);
    for (const r of rtQuart) r.setSize(qw, qh);
    for (const r of rtHuit) r.setSize(hw, hh);
    matSeuil.uniforms.uTexel.value.set(1 / bw, 1 / bh);
    matReduire.uniforms.uTexel.value.set(1 / qw, 1 / qh);
    flous[0].uniforms.uDir.value.set(1 / qw, 0); flous[1].uniforms.uDir.value.set(0, 1 / qh);
    flous[2].uniforms.uDir.value.set(1 / hw, 0); flous[3].uniforms.uDir.value.set(0, 1 / hh);
  }
  function rendre() {
    uEtal.uGrain.value = imageDuFilm(performance.now() / 1000);
    renderer.setRenderTarget(rtScene);
    renderer.render(scene, camera);
    const halo = bloomActif && !sansBloomEssai;
    if (!halo) { postPasse(matCopie, null); return; }
    postPasse(matSeuil, rtQuart[0]);
    postPasse(flous[0], rtQuart[1]);
    postPasse(flous[1], rtQuart[0]);
    postPasse(matReduire, rtHuit[0]);
    postPasse(flous[2], rtHuit[1]);
    postPasse(flous[3], rtHuit[0]);
    postPasse(matFinal, null);
  }

  // --- Lumières --------------------------------------------------------------------------
  // EG : l'étoile éclaire de biais (volume), le contre-jour découpe les silhouettes par
  // derrière ; leurs couleurs suivent la particularité de la galaxie (appliquerAmbiance).
  const SOLEIL = new THREE.Vector3(-0.6, 0.55, 0.3).normalize();
  const hemi = new THREE.HemisphereLight(0x9aa6c0, 0x4a2418, 0.9);
  scene.add(hemi);
  const cle = new THREE.DirectionalLight(0xfff1e0, 5);
  cle.position.copy(SOLEIL).multiplyScalar(100);
  scene.add(cle);
  const contre = new THREE.DirectionalLight(0xff3050, 2.6);
  contre.position.set(0.5, -0.35, -1).multiplyScalar(100);
  scene.add(contre);
  // Lampes des épaves : un petit nombre fixe de lumières (jamais recréées : changer le
  // nombre de lumières recompilerait tous les matériaux), données aux lampes les plus proches.
  const lumieres = Array.from({ length: LUMIERES }, () => {
    const l = new THREE.PointLight(0xff8a30, 0, 100, 2);
    scene.add(l);
    return l;
  });

  // --- Fond lointain (E2e.2) : nébuleuses en parallaxe ---------------------------------
  // Deux couches de nébuleuses, très loin sous le plan de jeu (FOND), fixes dans le monde.
  // Leur image est calculée une fois par galaxie (cuireFond) dans une texture qui se répète
  // sans couture : bruit fractal sur une grille périodique (chaque octave a une période entière),
  // déformé par lui-même pour des volutes. À chaque image, un seul grand plan, posé à la
  // profondeur de la couche lointaine, couvre la vue ; son shader lit la couche lointaine à
  // l'endroit du plan, puis prolonge le rayon de vue jusqu'à la profondeur de la couche proche
  // et la lit là (parallaxe exacte des deux couches, en une seule passe).
  const BRUIT_PERIODIQUE = `
float hp(vec2 i,float per,float gr){i=mod(i,per);vec3 p=fract(vec3(i,gr)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float np(vec2 x,float per,float gr){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(hp(i,per,gr),hp(i+vec2(1,0),per,gr),f.x),mix(hp(i+vec2(0,1),per,gr),hp(i+vec2(1,1),per,gr),f.x),f.y);}
float fbmp(vec2 u,float per,float gr){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*np(u*per,per,gr);per*=2.;a*=.5;}return v;}`;
  const uNeb = {
    uC1: { value: new THREE.Color(0.3, 0.04, 0.14) }, uC2: { value: new THREE.Color(0.1, 0.03, 0.16) }, uC3: { value: new THREE.Color(0.1, 0.05, 0.2) },
    uC4: { value: new THREE.Color(0.5, 0.4, 0.3) },
    uDens: { value: 1 }, uGraine: { value: 0 }, uPer: { value: 4 }, uPres: { value: 0 },
  };
  // Couche lointaine : grands nuages (couleur opaque) ; couche proche (uPres = 1) : volutes plus
  // fines et plus claires, transparentes (alpha), par-dessus. Les couleurs sont rangées en
  // racine carrée dans des textures 8 bits ordinaires (pas de bandes dans les teintes sombres)
  // et remises au carré à la lecture : moins coûteux qu'une texture sRGB quand le navigateur
  // calcule l'image sans la carte graphique.
  const cuissonFond = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: uNeb, toneMapped: false,
    vertexShader: vertPost,
    // EG : nuages en couches de couleurs (teinte principale, voisine, accent), cœurs lumineux
    // qui tirent vers le blanc chaud, lisières claires. Plus aucun filament noir :
    // ils se lisaient comme des traits noirs en travers de l'image (retour du 26 déc.).
    fragmentShader: BRUIT_PERIODIQUE + `uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uC3;uniform vec3 uC4;uniform float uDens;uniform float uGraine;uniform float uPer;uniform float uPres;varying vec2 vU;void main(){
      float g=uGraine;
      vec2 w=vec2(fbmp(vU,uPer,g+1.),fbmp(vU+.37,uPer,g+2.));
      float n=fbmp(vU+(w-.5)*.35,uPer,g+3.);
      float m=fbmp(vU+(w-.5)*.42,uPer*2.,g+4.);
      float sombre=smoothstep(.42,.8,fbmp(vU+(w-.5)*.4,uPer*2.,g+5.));
      float zone=smoothstep(.35,.7,fbmp(vU,uPer*.5+1.,g+7.));
      if(uPres<.5){
        vec3 c=vec3(.003,.003,.006);
        float vide=mix(.15,1.,smoothstep(.3,.68,fbmp(vU+(w-.5)*.2,uPer*.5+1.,g+9.)));float nuage=smoothstep(.47,.8,n)*m*vide;
        vec3 teinte=mix(uC1,uC3*.8,zone*.55);
        c+=teinte*nuage*1.05*uDens;
        c+=uC2*smoothstep(.45,.8,m)*(.12+.4*vide)*uDens;
        c+=uC4*pow(smoothstep(.62,.95,n*m*1.45),2.)*.5*vide*uDens;
        c+=mix(uC3,uC4,.35)*smoothstep(.3,.55,n)*(1.-smoothstep(.55,.8,n))*m*.3*vide*uDens;
        c*=1.-.2*sombre;
        gl_FragColor=vec4(sqrt(c),1.);
      }else{
        float a=smoothstep(.46,.88,n*.6+m*.5)*1.15;
        vec3 c=mix(uC2,uC3,smoothstep(.45,.75,m))*.95+uC4*pow(a,3.)*.2;
        gl_FragColor=vec4(sqrt(c*a*uDens),a*.45);
      }
    }`,
  }));
  cuissonFond.frustumCulled = false;
  const sceneCuisson = new THREE.Scene();
  sceneCuisson.add(cuissonFond);
  const coucheFond = (c) => {
    const r = new THREE.WebGLRenderTarget(c.texture, c.texture, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: false, minFilter: THREE.LinearFilter });
    return r;
  };
  // Deux paires de couches : celle qu'on voit, et une de réserve où le fond de la galaxie
  // suivante se calcule pendant l'approche d'un saut (preparerFond), quelques bandes par image :
  // d'un seul coup, ce calcul figeait l'image d'arrivée (plusieurs centaines de ms sans carte
  // graphique). À l'arrivée, les deux paires s'échangent.
  let fondVu = [coucheFond(FOND.loin), coucheFond(FOND.pres)], fondReserve = [coucheFond(FOND.loin), coucheFond(FOND.pres)];
  const BANDES_FOND = 10; // bandes par couche (20 images de l'approche, qui en compte bien plus)
  let cuisson = null; // { graine, params, k } : fond d'une galaxie à venir, k bandes déjà faites
  // Teintes et graine du fond d'une galaxie (tirées de sa graine).
  function paramsFond(gx) {
    const amb = AMBIANCES[gx.particularite.id] || AMBIANCES.lourde;
    const a = creerAlea(deriver(gx.graine, 77));
    // Nébuleuses (teinte de la particularité, variée par la graine).
    const h = (((amb.teinte + (a() - 0.5) * amb.ecart) % 360) + 360) % 360 / 360;
    const s = amb.saturation ?? 0.7;
    const c1 = new THREE.Color().setHSL(h, s, 0.16);
    const c2 = new THREE.Color().setHSL((h + 0.05 + a() * 0.05) % 1, s * 0.8, 0.085);
    // Volutes de la couche proche : la teinte d'accent de la particularité (EG), pour la profondeur.
    const ha = (h + (amb.accent ?? 0) / 360 + (a() - 0.5) * 0.08 + 1) % 1;
    const c3 = new THREE.Color().setHSL(ha, s * 0.95, 0.15);
    // Cœurs lumineux : la teinte principale qui tire vers le blanc chaud.
    const c4 = new THREE.Color().setHSL((h + 0.03) % 1, s * 0.7, 0.24);
    return { c1, c2, c3, c4, dens: amb.nebuleuse, graine: Math.floor(a() * 1e6), h, ha };
  }
  // Calcule la bande k (0 à 2 × BANDES_FOND - 1 ; couche lointaine puis proche) dans les couches cible.
  function cuireBande(cible, p, k) {
    const pres = k < BANDES_FOND ? 0 : 1, b = k % BANDES_FOND;
    const rt = cible[pres], c = pres ? FOND.pres : FOND.loin;
    uNeb.uC1.value.copy(p.c1); uNeb.uC2.value.copy(p.c2); uNeb.uC3.value.copy(p.c3); uNeb.uC4.value.copy(p.c4); uNeb.uDens.value = p.dens;
    uNeb.uPres.value = pres;
    uNeb.uPer.value = Math.round(c.echelle * 2.5);
    uNeb.uGraine.value = (p.graine % 997) + pres * 13;
    cuissonFond.material.uniformsNeedUpdate = true;
    const y0 = Math.floor((rt.height * b) / BANDES_FOND), y1 = Math.floor((rt.height * (b + 1)) / BANDES_FOND);
    rt.scissor.set(0, y0, rt.width, y1 - y0);
    rt.scissorTest = true;
    renderer.setRenderTarget(rt);
    renderer.render(sceneCuisson, camPost);
    rt.scissorTest = false;
  }
  function montrerFond() { uFond.uLoin.value = fondVu[0].texture; uFond.uPres.value = fondVu[1].texture; }
  // Fond de la galaxie g : fini s'il était en préparation (puis échange), sinon calculé d'un coup.
  function cuireFond(gx) {
    const avant = renderer.getRenderTarget();
    if (cuisson && cuisson.graine === gx.graine && cuisson.profondeur === gx.profondeur) {
      while (cuisson.k < 2 * BANDES_FOND) cuireBande(fondReserve, cuisson.params, cuisson.k++);
      [fondVu, fondReserve] = [fondReserve, fondVu];
      montrerFond();
    } else {
      const p = paramsFond(gx);
      for (let k = 0; k < 2 * BANDES_FOND; k++) cuireBande(fondVu, p, k);
    }
    cuisson = null;
    renderer.setRenderTarget(avant);
  }
  const uFond = {
    uLoin: { value: fondVu[0].texture }, uPres: { value: fondVu[1].texture },
    uOffLoin: v2(), uOffPres: v2(), uTuileLoin: { value: FOND.loin.tuile }, uTuilePres: { value: FOND.pres.tuile },
    uProfLoin: { value: FOND.loin.profondeur }, uProfPres: { value: FOND.pres.profondeur }, uCam: { value: new THREE.Vector3() },
    uEclat: { value: 1 }, uEclatPres: { value: FOND.pres.eclat }, uTeinte: { value: new THREE.Vector3(1, 1, 1) },
  };
  const fond = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: uFond,
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D uLoin;uniform sampler2D uPres;uniform vec2 uOffLoin;uniform vec2 uOffPres;uniform float uTuileLoin;uniform float uTuilePres;
      uniform float uProfLoin;uniform float uProfPres;uniform vec3 uCam;uniform float uEclat;uniform float uEclatPres;uniform vec3 uTeinte;varying vec3 vW;void main(){
      vec3 c=texture2D(uLoin,uOffLoin+vW.xz/uTuileLoin).rgb;c*=c;
      vec2 q=uCam.xz+(vW.xz-uCam.xz)*((uCam.y+uProfPres)/(uCam.y+uProfLoin));
      vec4 p=texture2D(uPres,uOffPres+q/uTuilePres);p.rgb*=p.rgb;
      c=c*(1.-p.a*.35)+p.rgb*uEclatPres;
      gl_FragColor=vec4(c*uEclat*uTeinte,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }));
  fond.rotation.x = -Math.PI / 2;
  fond.renderOrder = -10;
  fond.frustumCulled = false;
  scene.add(fond);
  // Le plan du fond couvre exactement la vue : les quatre coins de l'écran projetés à sa
  // profondeur (la caméra regarde toujours vers le bas : chaque rayon le touche).
  const coinFond = new THREE.Vector3(), planFond = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function couvrirFond() {
    planFond.constant = FOND.loin.profondeur;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [nx, ny] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      coinFond.set(nx, ny, 0.5).unproject(camera);
      rayon.origin.copy(camera.position);
      rayon.direction.copy(coinFond).sub(camera.position).normalize();
      if (!rayon.intersectPlane(planFond, coinFond)) continue;
      x0 = Math.min(x0, coinFond.x); x1 = Math.max(x1, coinFond.x); z0 = Math.min(z0, coinFond.z); z1 = Math.max(z1, coinFond.z);
    }
    if (!Number.isFinite(x0)) return;
    const m = 1.05;
    fond.position.set((x0 + x1) / 2, -FOND.loin.profondeur, (z0 + z1) / 2);
    fond.scale.set((x1 - x0) * m, (z1 - z0) * m, 1);
  }
  const fract = (v, t) => (((v % t) + t) % t) / t;

  // --- Couleur de la galaxie (voile coloré sous le plan) et sa forme vue de loin --------
  let texGalaxie = null, texSilhouette = null, peinture = null;
  const uLavis = { uTex: { value: null }, uCentre: { value: new THREE.Vector2() }, uEtendue: { value: 1 }, uForce: { value: 2.4 } };
  const lavis = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: uLavis,
    vertexShader: 'varying vec2 vL;void main(){vec4 w=modelMatrix*vec4(position,1.);vL=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform sampler2D uTex;uniform vec2 uCentre;uniform float uEtendue;uniform float uForce;varying vec2 vL;void main(){vec2 uv=(vL-uCentre)/(2.*uEtendue)+.5;uv.y=1.-uv.y;vec4 t=texture2D(uTex,uv);gl_FragColor=vec4(t.rgb*t.a*uForce,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  lavis.rotation.x = -Math.PI / 2;
  lavis.renderOrder = -5;
  lavis.visible = false;
  scene.add(lavis);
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
    // EG : couleur (température de l'étoile : bleu-blanc, blanc, jaune, orange, rouge) et taille
    // propres à chaque point : la plupart petits, quelques-uns bien plus gros.
    const teinte = new Float32Array(nv * 3), taille = new Float32Array(nv);
    for (let i = 0; i < n; i++) {
      const x = al() * boite, y = yMin + al() * (yMax - yMin), z = al() * boite, s = al(), e = 0.35 + al() ** 2 * 0.9;
      const tc = al(), c = tc < 0.22 ? [0.72, 0.84, 1.2] : tc < 0.62 ? [1, 0.98, 0.96] : tc < 0.84 ? [1.12, 0.98, 0.78] : tc < 0.95 ? [1.2, 0.82, 0.55] : [1.2, 0.6, 0.48];
      const t = 0.75 + al() ** 5 * 2.6;
      for (let k = 0; k < (etire ? 2 : 1); k++) {
        const j = etire ? i * 2 + k : i;
        pos.set([x, y, z], j * 3); seuil[j] = s; bout[j] = k; eclat[j] = e;
        teinte.set(c, j * 3); taille[j] = t;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('seuil', new THREE.BufferAttribute(seuil, 1));
    geo.setAttribute('bout', new THREE.BufferAttribute(bout, 1));
    geo.setAttribute('eclat', new THREE.BufferAttribute(eclat, 1));
    geo.setAttribute('teinte', new THREE.BufferAttribute(teinte, 3));
    geo.setAttribute('taille', new THREE.BufferAttribute(taille, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    return geo;
  }
  const vertNuage = `attribute float seuil;attribute float bout;attribute float eclat;attribute vec3 teinte;attribute float taille;uniform vec2 uDecal;uniform float uBoite;uniform float uDens;uniform vec3 uEtir;uniform float uTaille;varying float vA;varying vec3 vT;
    void main(){vec3 p=position;p.xz=mod(p.xz-uDecal,uBoite)-uBoite*.5;p+=uEtir*bout;vA=seuil<uDens?eclat:0.;vT=teinte;
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
    #ifdef ROND
    gl_PointSize=uTaille*taille*1.5;vA*=min(1.,taille*.9);
    #else
    gl_PointSize=uTaille;
    #endif
    }`;
  // Points ronds et doux (EG) : cœur net, halo léger ; les lignes (distorsion) restent pleines.
  const fragNuage = `uniform vec3 uC;uniform float uOp;varying float vA;varying vec3 vT;void main(){if(vA<=0.)discard;
    #ifdef ROND
    vec2 q=gl_PointCoord-.5;float r=length(q)*2.;float f=max(0.,1.-r);f=f*f*1.6+smoothstep(.45,0.,r);if(f<=.01)discard;
    gl_FragColor=vec4(uC*vT*vA*f,uOp*min(1.,vA));
    #else
    gl_FragColor=vec4(uC*vT*vA,uOp*min(1.,vA));
    #endif
    \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`;
  function matNuage(couleur, taille, boite, rond = true) {
    return new THREE.ShaderMaterial({
      uniforms: { uDecal: { value: new THREE.Vector2() }, uBoite: { value: boite }, uDens: { value: 1 }, uEtir: { value: new THREE.Vector3() }, uTaille: { value: taille }, uC: { value: new THREE.Color(couleur) }, uOp: { value: 1 } },
      vertexShader: vertNuage, fragmentShader: fragNuage, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      defines: rond ? { ROND: 1 } : {},
    });
  }
  const etoilesProches = new THREE.Points(nuage(ETOILES_MAX, BOITE_ETOILES, -2600, -500, 71, false), matNuage(0xe9e2d6, 2, BOITE_ETOILES));
  const traits = new THREE.LineSegments(nuage(ETOILES_MAX, BOITE_ETOILES, -2600, -500, 71, true), matNuage(0xffe7c4, 1, BOITE_ETOILES, false));
  const poussiere = new THREE.Points(nuage(POUSSIERE_MAX, BOITE_POUSSIERE, -140, 60, 72, false), matNuage(0xb09aa8, 1.6, BOITE_POUSSIERE));
  // Étoiles lointaines (E2e.2) : le même nuage qui se répète, mais très profond (FOND.etoiles) :
  // elles défilent lentement, avec les nébuleuses.
  const FE = FOND.etoiles;
  const etoilesLoin = new THREE.Points(nuage(FE.nombre, FE.boite, FE.bas, FE.haut, 73, false), matNuage(0xdcd8ee, 1.6, FE.boite));
  etoilesLoin.renderOrder = -9;
  // EG : quelques grosses étoiles brillantes, à aigrettes en croix (comme vues à travers une
  // optique), très loin : elles donnent l'échelle et la profondeur du ciel.
  const FP = FOND.phares;
  const phares = new THREE.Points(nuage(FP.nombre, FP.boite, FP.bas, FP.haut, 74, false), new THREE.ShaderMaterial({
    uniforms: { uDecal: { value: new THREE.Vector2() }, uBoite: { value: FP.boite }, uDens: { value: 1 }, uEtir: { value: new THREE.Vector3() }, uTaille: { value: 9 }, uC: { value: new THREE.Color(1, 1, 1) }, uOp: { value: 1 } },
    vertexShader: vertNuage, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: { ROND: 1 },
    fragmentShader: `uniform vec3 uC;uniform float uOp;varying float vA;varying vec3 vT;void main(){if(vA<=0.)discard;
      vec2 q=(gl_PointCoord-.5)*2.;float r=length(q);
      float c=exp(-r*r*28.)*2.2+exp(-r*r*5.)*.25;
      float a=max(0.,1.-abs(q.x)*14.)*max(0.,1.-abs(q.y))+max(0.,1.-abs(q.y)*14.)*max(0.,1.-abs(q.x));
      float f=c+a*a*.5;if(f<.01)discard;
      gl_FragColor=vec4(uC*vT*f*vA,uOp);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }));
  phares.renderOrder = -8;
  for (const p of [etoilesProches, traits, poussiere, etoilesLoin, phares]) { p.frustumCulled = false; scene.add(p); }
  traits.visible = false;
  poussiere.material.uniforms.uOp.value = 0.55;

  // --- Astéroïdes instanciés ------------------------------------------------------------
  // EG : rocher plus fin (bosses, arêtes et cratères en ondes superposées), normales lissées
  // sur les arêtes douces, creux assombris (couleur par sommet, comme une occlusion), et une
  // matière de roche (strates, grain, éclats clairs) avec relief : fini les facettes plates.
  const geoRocher = new THREE.IcosahedronGeometry(1, 3);
  {
    const p = geoRocher.attributes.position, v = new THREE.Vector3();
    const creux = new Float32Array(p.count);
    const cratere = [[0.8, 0.3, 0.5], [-0.4, 0.7, -0.6], [0.1, -0.5, 0.86]].map((c) => new THREE.Vector3(...c).normalize());
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const h = Math.sin(v.x * 12.9 + v.y * 78.2 + v.z * 37.7) * 43758.5;
      let n = 0.84 + 0.16 * Math.sin(v.x * 2.3 + 1) * Math.cos(v.z * 2.9) + 0.1 * Math.sin(v.x * 5.1 + v.y * 4.3 + v.z * 3.7)
        + 0.06 * Math.abs(Math.sin(v.y * 9 + v.x * 7)) + 0.04 * (h - Math.floor(h));
      for (const c of cratere) { const d = v.distanceTo(c); if (d < 0.42) n -= 0.12 * Math.cos((d / 0.42) * Math.PI * 0.5) ** 2; }
      creux[i] = n;
      v.multiplyScalar(n); v.y *= 0.8;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    // Normales lissées : moyenne des faces autour de chaque position (la géométrie n'est pas indexée).
    geoRocher.computeVertexNormals();
    const nr = geoRocher.attributes.normal, somme = new Map();
    const cle = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    for (let i = 0; i < p.count; i++) { const k = cle(i); const s = somme.get(k) || [0, 0, 0]; s[0] += nr.getX(i); s[1] += nr.getY(i); s[2] += nr.getZ(i); somme.set(k, s); }
    for (let i = 0; i < p.count; i++) { const s = somme.get(cle(i)); v.set(s[0], s[1], s[2]).normalize(); nr.setXYZ(i, v.x, v.y, v.z); }
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = Math.max(0.35, Math.min(1.1, (creux[i] - 0.66) * 2.6)); col[i * 3] = k; col[i * 3 + 1] = k * 0.97; col[i * 3 + 2] = k * 0.94; }
    geoRocher.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const texRoche = (() => {
    const s = 256, a = creerAlea(4242);
    const cv = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = s; return c; });
    const [gc, gb] = cv.map((c) => c.getContext('2d'));
    gc.fillStyle = '#6e655c'; gc.fillRect(0, 0, s, s); gb.fillStyle = '#808080'; gb.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) { const v = 0.5 + 0.5 * Math.sin(y * 0.11 + Math.sin(y * 0.03) * 3); gc.fillStyle = `rgba(${v > 0.6 ? '150,135,118' : '40,34,30'},${0.12 + 0.1 * a()})`; gc.fillRect(0, y, s, 2); }
    for (let i = 0; i < 2600; i++) {
      const x = a() * s, y = a() * s, r = 0.6 + a() * 2.4, c = a();
      gc.fillStyle = c < 0.5 ? `rgba(20,16,14,${0.25 + a() * 0.4})` : c < 0.9 ? `rgba(160,148,132,${0.2 + a() * 0.3})` : `rgba(200,120,60,${0.3 + a() * 0.3})`;
      gc.fillRect(x, y, r, r);
      gb.fillStyle = c < 0.5 ? 'rgba(30,30,30,.5)' : 'rgba(220,220,220,.5)'; gb.fillRect(x, y, r, r);
    }
    for (let i = 0; i < 40; i++) {
      const x = a() * s, y = a() * s, l = 8 + a() * 30, an = a() * 7;
      gb.strokeStyle = 'rgba(20,20,20,.7)'; gb.lineWidth = 1.2; gb.beginPath(); gb.moveTo(x, y); gb.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); gb.stroke();
      gc.strokeStyle = 'rgba(18,14,12,.55)'; gc.lineWidth = 1; gc.beginPath(); gc.moveTo(x, y); gc.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); gc.stroke();
    }
    const t = cv.map((c, k) => { const x = new THREE.CanvasTexture(c); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(2, 1); if (!k) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x; });
    return { map: t[0], bumpMap: t[1] };
  })();
  const rochers = new THREE.InstancedMesh(geoRocher, new THREE.MeshStandardMaterial({ ...texRoche, vertexColors: true, color: LISIBILITE.rocher, emissive: 0x0b0a0a, roughness: 0.9, metalness: 0.08, bumpScale: 3 }), ROCHERS_MAX);
  // Fondu d'apparition, par rocher : grain fin qui se remplit (tramage), sans transparence à trier.
  const fonduRochers = new THREE.InstancedBufferAttribute(new Float32Array(ROCHERS_MAX), 1); fonduRochers.setUsage(THREE.DynamicDrawUsage);
  geoRocher.setAttribute('aFondu', fonduRochers);
  rochers.material.onBeforeCompile = (sh) => {
    sh.vertexShader = `attribute float aFondu;varying float vFondu;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFondu=aFondu;');
    sh.fragmentShader = `varying float vFondu;\n${sh.fragmentShader}`.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vFondu<.995&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=vFondu)discard;');
  };
  let seuilRochers = 0, tRochers = 0;
  rochers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rochers.frustumCulled = false;
  rochers.count = 0;
  scene.add(rochers);
  const casesRochers = new Map();
  const histoTailles = new Uint16Array(HISTO);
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
    for (let i = 0; i < liste.length; i++) liste[i].id = `${cx},${cy},${i}`;
    c = liste;
    casesRochers.set(k, c);
    return c;
  }
  const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), vec = new THREE.Vector3(), vec2 = new THREE.Vector3();

  // --- Tir (E2f.2) ---------------------------------------------------------------------
  // Rochers détruits (ids), le plus proche dans une portée, traits, éclats et gains affichés.
  let detruits = new Set();
  function rocherProche(x, y, portee, tailleMin) {
    if (!g) return null;
    const C = CASE_ROCHERS;
    let meilleur = null, dMin = portee * portee;
    for (let cy = Math.floor((y - portee) / C); cy <= Math.floor((y + portee) / C); cy++) {
      for (let cx = Math.floor((x - portee) / C); cx <= Math.floor((x + portee) / C); cx++) {
        for (const r of lireCaseRochers(cx, cy)) {
          if (r.s < tailleMin) break;
          if (detruits.has(r.id)) continue;
          const d = (r.x - x) ** 2 + (r.y - y) ** 2;
          if (d < dMin) { dMin = d; meilleur = r; }
        }
      }
    }
    return meilleur;
  }
  function rocherParId(id) {
    if (!g || typeof id !== 'string') return null;
    const [cx, cy, i] = id.split(',').map(Number);
    return lireCaseRochers(cx, cy)[i] || null;
  }
  // Position dessinée d'un rocher (il dérive un peu), coordonnées de la scène.
  function posRocher(r, t, cible) {
    return cible.set(r.x + Math.sin(t * 0.05 + r.ph) * r.d * 4 - camMonde.x, r.h, r.y - camMonde.y);
  }
  const TRAITS_MAX = 24;
  const geoTrait = new THREE.BoxGeometry(1, 1, 1);
  const matTrait = new THREE.MeshBasicMaterial({ color: new THREE.Color(...LISIBILITE.tir), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const matHalo = new THREE.MeshBasicMaterial({ color: new THREE.Color(...LISIBILITE.tirHalo), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  let auDepart = null;
  const traitsTir = [];
  for (let i = 0; i < TRAITS_MAX; i++) {
    const m = new THREE.Mesh(geoTrait, matTrait);
    m.visible = false; m.frustumCulled = false; m.renderOrder = 40;
    const halo = new THREE.Mesh(geoTrait, matHalo); halo.scale.set(1.12, 3.4, 3.4); halo.frustumCulled = false; halo.renderOrder = 39; m.add(halo);
    scene.add(m);
    traitsTir.push({ m, actif: false, x: 0, y: 0, h: 0, r: null, age: 0, duree: 0.1 });
  }
  const departs = []; // tirs demandés, lancés au prochain dessin (position des bouches à jour)
  // Éclats : points additifs (une seule géométrie), éclairs (sprites), textes qui montent.
  const ECLATS_MAX = 240;
  const geoEclats = new THREE.BufferGeometry();
  const posEclats = new Float32Array(ECLATS_MAX * 3);
  geoEclats.setAttribute('position', new THREE.BufferAttribute(posEclats, 3).setUsage(THREE.DynamicDrawUsage));
  const eclats = new THREE.Points(geoEclats, new THREE.PointsMaterial({ color: new THREE.Color(3.2, 1.7, 0.6), size: 3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  eclats.frustumCulled = false; eclats.renderOrder = 41;
  scene.add(eclats);
  const etatEclats = Array.from({ length: ECLATS_MAX }, () => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, vie: 0 }));
  let prochainEclat = 0;
  const eclairs = [];
  for (let i = 0; i < 4; i++) { const sp = o.glow(0xffb060, 1, 0); sp.visible = false; sp.renderOrder = 42; scene.add(sp); eclairs.push({ sp, x: 0, y: 0, h: 0, age: 1, taille: 1 }); }
  const gains = [];
  for (let i = 0; i < 6; i++) { const e = document.createElement('span'); e.className = 'gain-flottant'; e.hidden = true; etiquettes.appendChild(e); gains.push({ e, x: 0, y: 0, age: 1 }); }
  let prochainGain = 0, prochainEclair = 0;
  const aleaEclats = creerAlea(9917);
  function exploser(r, texte) {
    const x = r.x + Math.sin(tCourant * 0.05 + r.ph) * r.d * 4, y = r.y;
    const n = Math.min(60, 14 + Math.round(r.s * 1.5));
    for (let k = 0; k < n; k++) {
      const p = etatEclats[prochainEclat]; prochainEclat = (prochainEclat + 1) % ECLATS_MAX;
      const ang = aleaEclats() * Math.PI * 2, v = (40 + aleaEclats() * 160) * (0.6 + r.s / 25);
      p.x = x; p.y = y; p.h = r.h; p.vx = Math.cos(ang) * v; p.vy = Math.sin(ang) * v; p.vh = (aleaEclats() - 0.3) * v * 0.6; p.vie = 0.5 + aleaEclats() * 0.6;
    }
    const f = eclairs[prochainEclair]; prochainEclair = (prochainEclair + 1) % eclairs.length;
    f.x = x; f.y = y; f.h = r.h + 4; f.age = 0; f.taille = 30 + r.s * 4;
    if (texte) { const gn = gains[prochainGain]; prochainGain = (prochainGain + 1) % gains.length; gn.x = x; gn.y = y; gn.age = 0; gn.e.textContent = texte; gn.e.hidden = false; }
    // EG : explosion en couches (effets3d.js). Un ennemi ou un nid (genre) : combat3d s'en charge.
    if (!r.genre) fx.explosion(x, y, r.h ?? 0, r.rx !== undefined ? r.s * ROCHER_VISUEL * echelle * 2.2 : r.s * 7, r.rx !== undefined ? 'roche' : 'feu');
  }
  let tCourant = 0;
  const vBouche = new THREE.Vector3(), vCible = new THREE.Vector3(), vDir = new THREE.Vector3(), axeX = new THREE.Vector3(1, 0, 0);
  function majTir(sc, dt, t) {
    const ud = vaisseau.userData;
    // Tourelle : se tourne vers la cible (angle local), revient dans l'axe sans cible.
    const cib = sc.tir?.cible || null;
    let vise = 0;
    if (cib) {
      const a = Math.atan2(cib.y - sc.vaisseau.y, cib.x - sc.vaisseau.x);
      vise = -Math.atan2(Math.sin(a - sc.vaisseau.angle), Math.cos(a - sc.vaisseau.angle));
    }
    let dA = vise - ud.tourelle.rotation.y;
    dA = Math.atan2(Math.sin(dA), Math.cos(dA));
    const pas = TIR.pivot * dt;
    ud.tourelle.rotation.y += Math.max(-pas, Math.min(pas, dA));
    // Réticule autour de la cible.
    reticule.visible = Boolean(cib);
    const rouge = Boolean(cib?.genre);
    if (rouge !== reticuleRouge) { reticuleRouge = rouge; reticule.material.color.setRGB(...(rouge ? [3, 0.35, 0.25] : [2.2, 0.75, 0.3])); }
    if (cib) {
      posRocher(cib, t, reticule.position); reticule.position.y = 2;
      reticule.scale.setScalar(Math.max(22 / zoomCourant, cib.s * ROCHER_VISUEL * Math.min(1.5, echelle) * 1.5));
      reticule.rotation.z = t * 1.2;
    }
    // Départs demandés : position des bouches maintenant que le vaisseau est placé.
    if (departs.length) {
      vaisseau.updateMatrixWorld(true);
      for (const d of departs) {
        const tr = traitsTir.find((x) => !x.actif);
        if (!tr) break;
        const tour = d.bouche >= ud.bouches.length - 1;
        vBouche.copy(ud.bouches[Math.min(d.bouche, ud.bouches.length - 1)]);
        (tour ? ud.tourelle : ud.corps).localToWorld(vBouche);
        tr.actif = true; tr.x = vBouche.x + camMonde.x; tr.y = vBouche.z + camMonde.y; tr.h = vBouche.y; tr.r = d.r; tr.age = 0; tr.duree = Math.max(0.03, d.duree);
        auDepart?.(tr.x, tr.y, tr.h);
      }
      departs.length = 0;
    }
    // Traits : du point de départ (fixe dans le monde) vers le rocher, allongés dans leur axe.
    const long = 58 / zoomCourant, epais = 3 / zoomCourant; // taille constante à l'écran
    for (const tr of traitsTir) {
      if (!tr.actif) continue;
      tr.age += dt;
      const u = tr.age / tr.duree;
      if (u >= 1) { tr.actif = false; tr.m.visible = false; continue; }
      posRocher(tr.r, t, vCible);
      vBouche.set(tr.x - camMonde.x, tr.h, tr.y - camMonde.y);
      vDir.subVectors(vCible, vBouche);
      const dist = vDir.length();
      tr.m.position.copy(vBouche).addScaledVector(vDir, u);
      vDir.normalize();
      tr.m.quaternion.setFromUnitVectors(axeX, vDir);
      tr.m.scale.set(Math.min(long, dist), epais, epais);
      tr.m.visible = true;
    }
    // Éclats.
    let n = 0;
    for (const p of etatEclats) {
      if (p.vie <= 0) continue;
      p.vie -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt;
      p.vx *= 1 - 2 * dt; p.vy *= 1 - 2 * dt; p.vh *= 1 - 2 * dt;
      if (p.vie <= 0) continue;
      posEclats[n * 3] = p.x - camMonde.x; posEclats[n * 3 + 1] = p.h; posEclats[n * 3 + 2] = p.y - camMonde.y;
      n++;
    }
    geoEclats.setDrawRange(0, n);
    if (n) geoEclats.attributes.position.needsUpdate = true;
    eclats.visible = n > 0;
    eclats.material.size = 4 * Math.min(2, dpr);
    for (const f of eclairs) {
      if (f.age >= 1) { f.sp.visible = false; continue; }
      f.age += dt * 3;
      f.sp.visible = f.age < 1;
      placer(f.sp, f.x, f.y, f.h);
      const tl = f.taille * (0.6 + f.age);
      f.sp.scale.set(tl, tl, 1);
      f.sp.material.opacity = 1 - f.age;
    }
    for (const gn of gains) {
      if (gn.age >= 1) continue;
      gn.age += dt / 1.4;
      if (gn.age >= 1) { gn.e.hidden = true; continue; }
      const p = versEcran(gn.x, gn.y, 10);
      gn.e.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y - 18 - gn.age * 40).toFixed(1)}px) translate(-50%, -100%)`;
      gn.e.style.opacity = String(Math.min(1, (1 - gn.age) * 2.5));
    }
  }

  // --- Vaisseau, anneaux, marqueurs ----------------------------------------------------
  // EV : un support fixe (combat3d et saut3d le gardent) dont l'enfant est le modèle du
  // vaisseau piloté ; modele() (option) donne son identifiant, vérifié à chaque image.
  const vaisseau = new THREE.Group();
  const modeles = new Map();
  let modeleActuel = null;
  function changerModele(id) {
    let m = modeles.get(id);
    if (!m) { m = o.vaisseau(id); modeles.set(id, m); }
    if (modeleActuel) vaisseau.remove(modeles.get(modeleActuel));
    vaisseau.add(m);
    vaisseau.userData = m.userData;
    modeleActuel = id;
  }
  changerModele(modele?.() || 'canonniere');
  scene.add(vaisseau);
  const effetsSaut = creerEffetsSaut(THREE, scene, { glow: o.glow, inclinaison: -THREE.MathUtils.degToRad(CAMERA_3D.elevation) });
  // EG : explosions en couches, ondes de choc, traînées des moteurs, moments forts.
  const fx = creerEffets3D(THREE, { scene, camMonde, bruit: o.bruit, materiaux: { ...o.materiaux, chair: o.chair } });
  const quatCam = new THREE.Quaternion().setFromEuler(new THREE.Euler(-ELEV, 0, 0));
  const vertAnneau = new THREE.Color(0.25, 0.9, 0.3);
  // Quatre arcs fins et leurs repères (plus un gros cercle plein : le vaisseau se suffit).
  const matSelection = new THREE.MeshBasicMaterial({ color: vertAnneau, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
  matSelection.opacity = 0.5;
  const anneauSelection = new THREE.Mesh(extras.mergeGeometries([0, 1, 2, 3].flatMap((k) => [
    new THREE.RingGeometry(0.972, 1, 20, 1, k * Math.PI / 2 + 0.28, Math.PI / 2 - 0.56),
    new THREE.RingGeometry(1.03, 1.1, 2, 1, k * Math.PI / 2 + Math.PI / 4 - 0.03, 0.06)])), matSelection);
  anneauSelection.rotation.x = -Math.PI / 2;
  scene.add(anneauSelection);
  // Réticule de la cible du tir (E2f.2) : quatre crochets rouille qui tournent lentement.
  const reticule = new THREE.Mesh(extras.mergeGeometries([0, 1, 2, 3].map((k) => new THREE.RingGeometry(0.86, 1, 8, 1, k * Math.PI / 2 + 0.3, Math.PI / 2 - 0.6))),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.75, 0.3), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  reticule.rotation.order = 'XZY'; reticule.rotation.x = -Math.PI / 2;
  reticule.visible = false; reticule.renderOrder = 39;
  scene.add(reticule);
  let reticuleRouge = false;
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
  let clicObjet = false; // un objet visé : l'anneau se referme sur lui au lieu de s'ouvrir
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
      + 'float t=length(vL-uScan.xy)/uScan.z;float g=t<.72?1.-.08*t/.72:max(0.,.92*(1.-(t-.72)/.28));a*=1.-g;gl_FragColor=vec4(uC,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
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
  // Préchauffage (E2e.1) : au chargement d'une galaxie, un exemplaire de chaque sorte d'objet
  // qu'elle contient est construit et ses shaders sont compilés tout de suite (pour le calque
  // où la scène est dessinée), au lieu de l'être au premier passage, en plein vol (à-coup).
  // Les modèles restent en cache (objets3d.js) : les exemplaires suivants ne sont que des copies.
  function prechauffer() {
    const chauffe = new THREE.Group();
    const vus = new Set();
    for (const p of g.pois) {
      const graine = p.graine ?? p.i;
      const k = p.type === 'epave' ? `epave${graine % 3}` : p.type;
      if (!vus.has(k)) { vus.add(k); chauffe.add(o.poi(p.type, graine)); }
    }
    for (const sortie of g.sorties) if (!vus.has(sortie.type)) { vus.add(sortie.type); chauffe.add(o.sortie(sortie.type)); }
    chauffe.add(o.inconnu());
    chauffe.position.set(0, -1e6, 0); // hors de la vue
    scene.add(chauffe);
    effetsSaut.prechauffe(true);
    fx.prechauffe(true);
    const avant = renderer.getRenderTarget();
    renderer.setRenderTarget(rtScene);
    // EG : les maillages encore cachés (bouclier, tirs, réserves d'effets du combat) sont compilés
    // aussi, sinon leur premier affichage en plein combat coûte une longue image.
    const caches = [];
    scene.traverse((x) => { if (!x.isLight && !x.visible) { caches.push(x); x.visible = true; } });
    renderer.compile(scene, camera);
    // EG : une image dessinée tout de suite, maillages cachés compris, pour envoyer textures et
    // géométries (ciel, matières, reflet, traits de la distorsion) à la carte graphique pendant le
    // chargement plutôt qu'aux premières images du vol. Elle est effacée par l'image suivante.
    renderer.render(scene, camera);
    for (const x of caches) x.visible = false;
    // Les programmes compilés ne sont vérifiés qu'à leur premier usage : on le force ici.
    for (const p of renderer.info.programs) p.getUniforms();
    fx.prechauffe(false);
    effetsSaut.prechauffe(false);
    renderer.setRenderTarget(null);
    for (const m of [matFinal, matCopie]) { quad.material = m; renderer.compile(scenePost, camPost); }
    renderer.setRenderTarget(avant);
    scene.remove(chauffe);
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
  const nomObjet = (genre, ref) => (genre === 'sortie' ? SORTIES.types[ref.type].nom : ref.type === 'planete' || ref.legende ? ref.nom : TYPES_POI[ref.type].nom);
  const VIE = { nid: 12, nidmere: 20, gardien: 30 }; // E3 : le gardien (la Source n'a pas de barre)
  // Combat (E4) : vie des points d'intérêt (part de 0 à 1) et nids éteints (détruits).
  const viesObjets = new Map(), eteints = new Set(), couches = [], masques = new Map();
  function majBarre(barre, part) {
    if (!barre) return;
    const n = barre.childElementCount, k = Math.ceil(Math.max(0, Math.min(1, part)) * n - 1e-6);
    for (let j = 0; j < n; j++) barre.children[j].classList.toggle('vide', j >= k);
  }
  const etiquetteVaisseau = creerEtiquette('', 12);
  etiquetteVaisseau.racine.style.visibility = 'hidden';
  etiquetteVaisseau.cache = true;

  // --- Ambiance de la galaxie ----------------------------------------------------------
  // EG : lumière de l'étoile et contre-jour aux couleurs de la particularité, étalonnage, et
  // carte d'environnement (les métaux reflètent le ciel de la galaxie : sans elle, un métal
  // n'a rien à refléter et paraît noir, comme les épaves d'avant).
  const pmrem = new THREE.PMREMGenerator(renderer);
  const sceneEnv = new THREE.Scene();
  const uEnv = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uS: { value: new THREE.Color() }, uSoleil: { value: SOLEIL.clone() } };
  sceneEnv.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: uEnv,
    vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // Ciel vu par un métal : sombre en bas, nuages de la galaxie, l'étoile (tache chaude) et
    // une bande de contre-jour en face, quelques panneaux clairs pour des reflets nets.
    fragmentShader: 'uniform vec3 uA;uniform vec3 uB;uniform vec3 uS;uniform vec3 uSoleil;varying vec3 vD;void main(){vec3 d=normalize(vD);'
      + 'float h=d.y*.5+.5;vec3 c=mix(uA*.25,uA*1.4,smoothstep(.1,.9,h));c+=uB*1.6*pow(max(0.,dot(d,-uSoleil)),3.);'
      + 'float s=max(0.,dot(d,uSoleil));c+=uS*(pow(s,48.)*30.+pow(s,6.)*1.4);'
      + 'c+=vec3(.5)*step(.93,abs(sin(d.x*7.))*abs(sin(d.z*5.)))*smoothstep(.4,.8,h);'
      + 'gl_FragColor=vec4(c,1.);}',
  })));
  let envRT = null;
  const cCle = new THREE.Color(), cContre = new THREE.Color();
  function appliquerAmbiance() {
    ambiance = AMBIANCES[g.particularite.id] || AMBIANCES.lourde;
    cuireFond(g);
    const p = paramsFond(g);
    cCle.set(ambiance.cle ?? 0xfff1e0); cContre.set(ambiance.contre ?? 0xff3050);
    cle.color.copy(cCle); contre.color.copy(cContre);
    hemi.color.setHSL(p.h, 0.35, 0.42); hemi.groundColor.setHSL(p.ha, 0.5, 0.12);
    const E = ambiance.etalonnage || {};
    uEtal.uOmbres.value.fromArray(E.ombres || [0, 0, 0]); uEtal.uGain.value.fromArray(E.gain || [1, 1, 1]);
    uEtal.uSat.value = E.saturation ?? 1; uEtal.uContraste.value = E.contraste ?? 1; uEtal.uVignette.value = E.vignette ?? 0;
    // Carte d'environnement : calculée une fois par galaxie (quelques millisecondes).
    // Ciel du reflet à moitié désaturé : les métaux prennent la couleur de la galaxie sans virer.
    const gris = (p.c1.r + p.c1.g + p.c1.b) / 3;
    uEnv.uA.value.setRGB(gris, gris, gris).lerp(p.c1, 0.45).multiplyScalar(1.5 * MATIERES.environnement);
    uEnv.uB.value.copy(cContre).multiplyScalar(0.3 * MATIERES.environnement); uEnv.uS.value.copy(cCle).multiplyScalar(MATIERES.environnement);
    const avant = renderer.getRenderTarget();
    const ancien = envRT;
    envRT = pmrem.fromScene(sceneEnv, 0, 0.1, 100);
    ancien?.dispose();
    renderer.setRenderTarget(avant);
    scene.environment = envRT.texture;
  }
  // H1 : contexte perdu puis rendu : fond et reflets, calculés une fois par galaxie, sont refaits.
  canvas.addEventListener('webglcontextrestored', () => { cuisson = null; if (g) appliquerAmbiance(); });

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
  const dessinVoile = { x: NaN, y: NaN, demi: 0, vues: -1 };
  function majVoile(scene3, demi, rayonScanner) {
    const v = scene3.vaisseau;
    uVoile.uScan.value.set(v.x - camMonde.x, v.y - camMonde.y, Math.max(1, rayonScanner));
    uVoile.uCentre.value.set(-camMonde.x, -camMonde.y);
    uVoile.uR.value = g.rayon;
    uVoile.uFin.value = Math.max(1500, g.rayon * 0.03);
    const d = dessinVoile;
    const ecart = Math.max(Math.abs(camMonde.x - d.x), Math.abs(camMonde.y - d.y));
    const aJour = brouillard.vues === d.vues && ecart <= d.demi * 0.18 && demi <= d.demi * 0.98 && demi >= d.demi * 0.6;
    if (!aJour) {
      d.x = camMonde.x; d.y = camMonde.y; d.demi = demi * 1.25; d.vues = brouillard.vues;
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
    // Fond de la galaxie à venir (saut) : une bande par image.
    if (cuisson && cuisson.k < 2 * BANDES_FOND) { cuireBande(fondReserve, cuisson.params, cuisson.k++); renderer.setRenderTarget(null); }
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
    // Secousse quand le vaisseau est touché (E4) : courte, lisse, jamais en mode réduit.
    const secousse = (sc.secousse || 0) + fx.secousse;
    if (secousse > 0 && !sc.moinsAnim) {
      const amp = secousse / zoomCourant;
      camera.position.x += amp * (Math.sin(t * 61) * 0.7 + Math.sin(t * 37 + 0.4) * 0.3);
      camera.position.z += amp * (Math.sin(t * 57 + 1.1) * 0.7 + Math.sin(t * 43 + 2.3) * 0.3);
    }
    camera.lookAt(camera.position.x - DIR_CAM.x * distance, 0, camera.position.z - DIR_CAM.z * distance);
    camera.setViewOffset(L, H, 0, -Math.round(sc.decalage || 0), L, H);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Fond lointain (nébuleuses et étoiles lointaines), couleur de la galaxie.
    const lo = sc.lointain || { fraction: 1, eclat: 1 };
    couvrirFond();
    uFond.uCam.value.copy(camera.position);
    uFond.uOffLoin.value.set(fract(camMonde.x, FOND.loin.tuile), fract(camMonde.y, FOND.loin.tuile));
    uFond.uOffPres.value.set(fract(camMonde.x, FOND.pres.tuile), fract(camMonde.y, FOND.pres.tuile));
    // Dans la zone morte, le fond s'assombrit et les étoiles lointaines se raréfient.
    uFond.uEclat.value = FOND.loin.eclat * ambiance.eclat * (0.35 + 0.65 * lo.eclat);
    const ul = etoilesLoin.material.uniforms;
    ul.uDecal.value.set(fract(camMonde.x, FE.boite) * FE.boite, fract(camMonde.y, FE.boite) * FE.boite);
    ul.uDens.value = lo.fraction;
    ul.uOp.value = lo.eclat;
    ul.uTaille.value = 1.6 * Math.min(dpr, 2);
    const up = phares.material.uniforms;
    up.uDecal.value.set(fract(camMonde.x, FP.boite) * FP.boite, fract(camMonde.y, FP.boite) * FP.boite);
    up.uDens.value = lo.fraction; up.uOp.value = lo.eclat * ambiance.eclat; up.uTaille.value = 9 * Math.min(dpr, 2);

    const coins = empreinte();
    let demi = 0;
    for (const c of coins) demi = Math.max(demi, Math.abs(c.x - camMonde.x), Math.abs(c.y - camMonde.y));
    demi = Math.max(demi * 1.12, sc.rayonScanner * 1.2);
    // Couleur de la galaxie : un plan sous le jeu qui lit la peinture de la galaxie.
    if (peinture) {
      lavis.visible = true;
      lavis.scale.set(demi * 2.6, demi * 2.6, 1);
      lavis.position.set(0, -260, 0);
      uLavis.uCentre.value.set(-camMonde.x, -camMonde.y);
      uLavis.uEtendue.value = peinture.etendue;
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
    // Au zoom large, plus de rochers visibles que le plafond : on garde les plus gros partout
    // (seuil de taille choisi d'après un histogramme des tailles), au lieu de couper des champs
    // entiers une fois le plafond atteint (E2f.3).
    let n = 0;
    if (g && Math.hypot(camMonde.x, camMonde.y) < g.rayon * 1.02) {
      const C = CASE_ROCHERS, max = Q.asteroides;
      // La marge couvre la hauteur des rochers et leur taille : ils entrent toujours hors de l'écran.
      const large = demi * 1.12 + 160;
      let sMin = 2.4 / zoomCourant / 2.6;
      const cx0 = Math.floor((camMonde.x - large) / C), cx1 = Math.floor((camMonde.x + large) / C);
      const cy0 = Math.floor((camMonde.y - large) / C), cy1 = Math.floor((camMonde.y + large) / C);
      histoTailles.fill(0);
      let total = 0;
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          for (const r of lireCaseRochers(cx, cy)) {
            if (r.s < sMin) break;
            if (detruits.has(r.id) || Math.abs(r.x - camMonde.x) > large || Math.abs(r.y - camMonde.y) > large) continue;
            histoTailles[Math.min(HISTO - 1, Math.floor(r.s))]++;
            total++;
          }
        }
      }
      if (total > max) {
        let b = 0;
        while (b < HISTO - 1 && total - histoTailles[b] > max) total -= histoTailles[b++];
        // Seuil fin à l'intérieur de la case de l'histogramme : pas de marche d'escalier.
        sMin = Math.max(sMin, b + (histoTailles[b] ? (total - max) / histoTailles[b] : 0));
      }
      // Le seuil glisse vers sa valeur (environ une seconde) ; arrivée dans une galaxie : direct.
      const dtR = t - tRochers; tRochers = t;
      seuilRochers = dtR < 0 || dtR > 1 || !seuilRochers ? sMin : seuilRochers + (sMin - seuilRochers) * (1 - Math.exp(-dtR * 1.6));
      const bas = seuilRochers, bande = Math.max(0.6, bas * 0.35), fonduMin = bas - bande;
      for (let cy = cy0; cy <= cy1 && n < ROCHERS_MAX; cy++) {
        for (let cx = cx0; cx <= cx1 && n < ROCHERS_MAX; cx++) {
          for (const r of lireCaseRochers(cx, cy)) {
            if (n >= ROCHERS_MAX || r.s < fonduMin) break;
            if (detruits.has(r.id)) continue;
            const px = r.x + Math.sin(t * 0.05 + r.ph) * r.d * 4;
            if (Math.abs(px - camMonde.x) > large || Math.abs(r.y - camMonde.y) > large) continue;
            const f = Math.min(1, (r.s - fonduMin) / bande);
            eul.set(r.rx + r.wx * t, r.ry + r.wy * t, r.rz + r.wz * t);
            quat.setFromEuler(eul);
            vec.set(px - camMonde.x, r.h, r.y - camMonde.y);
            vec2.setScalar(r.s * ROCHER_VISUEL * Math.min(1.5, echelle));
            mat4.compose(vec, quat, vec2);
            fonduRochers.array[n] = f * f * (3 - 2 * f);
            rochers.setMatrixAt(n++, mat4);
          }
        }
      }
      fonduRochers.needsUpdate = true;
    }
    rochers.count = n;
    rochers.instanceMatrix.needsUpdate = true;

    // Vaisseau : position, cap, roulis en virage, flottement, moteurs, feux.
    const idModele = modele?.() || 'canonniere';
    if (idModele !== modeleActuel) changerModele(idModele);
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
    for (const r of ud.tourne) r.objet.rotation[r.axe] += r.vitesse * dt; // foret, antenne (EV)
    tCourant = t;
    // Saut (E3, saut3d.js) : vaisseau étiré ou caché, effets propres à la sortie.
    if (sc.saut) effetsSaut.maj(sc.saut, { placer, vaisseau, ech: OBJETS.vaisseau * echelle, zoom: zoomCourant, echelle, t, groupe: objets.get(`sortie${sc.saut.i}`)?.groupe || null });
    else if (effetsSaut.actif || !vaisseau.visible) { effetsSaut.cacher(); vaisseau.visible = true; }
    majTir(sc, dt, t);
    for (const c of couches) c(sc, dt, t);
    fx.qualite(cran >= 2 ? 2 : 0);
    fx.maj(dt, t, quatCam, { vaisseau: sc.saut ? null : vaisseau, v, zoom: zoomCourant, boost: b, distorsion: k });
    uEtal.uFlash.value = sc.moinsAnim ? 0 : fx.flash * 0.7;
    const ec = OBJETS.vaisseau * echelle;
    anneauSelection.position.set(v.x - camMonde.x, 1, v.y - camMonde.y);
    anneauSelection.scale.setScalar(ec * 8.6);
    anneauScanner.position.copy(anneauSelection.position);
    anneauScanner.scale.setScalar(sc.rayonScanner);
    anneauScanner.visible = !(sc.rapproche > 0.6); // il ne barre pas le combat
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
      marqueur.scale.setScalar((clicObjet ? 90 - tMarqueur * 90 : 34 - tMarqueur * 45) / zoomCourant);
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
      const masque = masques.get(e.cle); // E9 : modèle remplacé par celui d'un boss (boss3d.js)
      const montre = voir && etat >= 2 && masque !== 'tout';
      if (montre && !e.groupe) {
        e.groupe = genre === 'sortie' ? o.sortie(ref.type) : o.poi(ref.type, ref.graine ?? ref.i);
        e.groupe.rotation.y = ((ref.graine ?? ref.i * 977) % 628) / 100;
        scene.add(e.groupe);
      }
      if (e.groupe) e.groupe.visible = montre && !masque;
      if (e.etiquette) {
        e.etiquette.visible = montre;
        if (!montre) positionnerEtiquette(e.etiquette, 0, 0, 0, 0); // la cache
      }
      if (!montre) return;
      if (!e.etiquette) {
        e.etiquette = creerEtiquette(nomObjet(genre, ref), genre === 'poi' ? VIE[ref.type] : 0, ref.type);
        if (e.etiquette.barre && genre === 'poi' && (ref.type === 'nid' || ref.type === 'nidmere')) e.etiquette.barre.dataset.couleur = 'rouge';
        if (viesObjets.has(e.cle)) majBarre(e.etiquette.barre, viesObjets.get(e.cle));
        if (eteints.has(e.cle)) { e.etiquette.racine.classList.add('eteint'); if (e.etiquette.barre) e.etiquette.barre.hidden = true; }
      }
      if (e.etiquette.visite !== Boolean(visite)) { e.etiquette.visite = Boolean(visite); e.etiquette.racine.classList.toggle('visite', e.etiquette.visite); }
      const gr = e.groupe;
      // Échelle propre au type ; le haut du modèle reste sous le plan du vaisseau.
      const ep = echelleObjet(ref) * echelle;
      const hPoi = OBJETS.profondeur * echelle - (gr.userData.haut || 0) * ep + (ref.leve || 0) * echelle;
      placer(gr, ref.x, ref.y, hPoi);
      gr.scale.setScalar(ep);
      const u = gr.userData;
      if (u.tourne) for (const r of u.tourne) r.objet.rotation[r.axe] += r.vitesse * dt;
      if (u.derive) gr.rotation.y += u.derive * dt;
      const eteint = eteints.has(e.cle);
      if (u.pulse) for (const p of u.pulse) p.materiau.emissiveIntensity = eteint ? 0.03 : p.base * (0.55 + 0.45 * Math.sin(t * p.vitesse + ref.i));
      if (u.onde) { const f = (t * 0.6 + ref.i * 0.13) % 1; u.onde.scale.setScalar(1 + f * 2.2); u.onde.material.opacity = 0.8 * (1 - f); }
      if (u.lampes) {
        lampesEp.set(gr, ep);
        for (const l of u.lampes) {
          let f;
          if (l.clignote) f = (t + ref.i * 0.3) % 1.6 < 0.18 ? 1 : 0.12;
          else if (l.doux) f = 0.7 + 0.3 * Math.sin(t * 1.7 + l.ph + ref.i);
          else f = Math.sin(t * 3 + l.ph) > -0.85 && Math.random() > 0.03 ? 1 : 0.15; // grésille
          l.sprite.material.opacity = eteint ? 0 : l.base * f;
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
    etiquetteVaisseau.visible = !sc.saut; // E3 : pas de barre de vie pendant le saut
    positionnerEtiquette(etiquetteVaisseau, v.x, v.y, ec * 9, 8);
    placerEtiquettes(sc.obstacles || [], sc.limites);

    // Mise en évidence.
    crans.visible = Boolean(sc.survol);
    if (sc.survol) {
      const e = objets.get(`${'saut' in sc.survol ? 'sortie' : 'poi'}${sc.survol.i}`);
      const r = Math.max(30 / zoomCourant, ((e?.groupe?.userData.rayon || 12) * echelleObjet(sc.survol) * echelle) * 1.15);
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

    // Rendu.
    rendre();
    mesures = { image: performance.now() - debut, rochers: n, objets: objets.size };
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

  // Taille du canvas : la carte entière, à la densité du cran d'allègement (jamais au-dessus
  // de celle de l'écran).
  function appliquerTaille(cL, cH) {
    const pas = ALLEGEMENT[cran];
    dpr = Math.min(window.devicePixelRatio || 1, pas.densite);
    bloomActif = Boolean(Q.bloom && pas.bloom);
    L = cL; H = cH;
    bw = Math.max(1, Math.round(cL * dpr));
    bh = Math.max(1, Math.round(cH * dpr));
    camera.aspect = cL / cH;
    renderer.setSize(bw, bh, false);
    canvas.style.width = `${cL}px`;
    canvas.style.height = `${cH}px`;
    tailleHalo();
  }
  const unPixel = new Uint8Array(4);
  // Réglage effectif d'un cran sur cet écran (deux crans identiques ici sont sautés).
  const reglageCran = (c) => `${Math.min(window.devicePixelRatio || 1, ALLEGEMENT[c].densite)}|${Boolean(Q.bloom && ALLEGEMENT[c].bloom)}`;
  // Taille du canvas suivie sans mesure à chaque image.
  let tailleSale = true;
  const cadre = canvas.parentElement || canvas;
  const observateur = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { tailleSale = true; }) : null;
  observateur?.observe(cadre);
  if (!observateur) window.addEventListener('resize', () => { tailleSale = true; });

  return {
    get zoom() { return zoomCourant; },
    get densite() { return dpr; },
    get largeur() { return L; },
    get hauteur() { return H; },
    get distance() { return distance; },
    get mesures() { return mesures; },
    get cranAllegement() { return cran; },
    get bloom() { return bloomActif && !sansBloomEssai; },
    get decorEnCache() { return casesRochers.size; },
    set rochersDetruits(ens) { detruits = ens; },
    rocherProche, rocher: rocherParId,
    surDepart(f) { auDepart = f; },
    tirer(bouche, r, duree) { if (departs.length < TRAITS_MAX) departs.push({ bouche, r, duree }); },
    exploser,
    // EG : ralenti très court des moments forts (expedition.js ralentit le jeu avec).
    echelleTemps: (dt) => fx.echelleTemps(dt),
    get info() { return renderer.info.render; },
    // Essais seulement (tests/e2d.mjs) : accès aux objets internes de la scène.
    get _debug() {
      return {
        voileCanvas, voile, uVoile, camera, scene, fond, etoilesLoin, onde, anneauScanner, renderer,
        set sansBloom(oui) { sansBloomEssai = Boolean(oui); },
      };
    },
    versEcran: (x, y) => versEcran(x, y, 0),
    versMonde,
    empreinte,
    galaxie(galaxie, b) {
      g = galaxie;
      brouillard = b;
      vider();
      fx.effacer();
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
      uLavis.uTex.value = texGalaxie;
      texSilhouette = new THREE.CanvasTexture(peinture.silhouette);
      texSilhouette.colorSpace = THREE.SRGBColorSpace;
      halo.material.map = texSilhouette;
      halo.material.needsUpdate = true;
      appliquerAmbiance();
      prechauffer();
    },
    get peinture() { return peinture; },
    dimensionner() {
      if (!tailleSale) return false;
      tailleSale = false;
      const r = cadre.getBoundingClientRect();
      const nL = Math.max(1, Math.round(r.width)), nH = Math.max(1, Math.round(r.height));
      const avant = `${bw}x${bh}|${bloomActif}`;
      appliquerTaille(nL, nH);
      return avant !== `${bw}x${bh}|${bloomActif}`;
    },
    // Allègement automatique (expedition.js) : part = part du travail d'une image à garder
    // (0 à 1, mesurée par fluidite.js). On saute au premier cran d'ALLEGEMENT dont le coût
    // estimé (pixels, halo compté pour un dixième) tient dans cette part, au moins d'un cran,
    // au plus jusqu'au dernier ; false s'il n'y a plus rien à alléger.
    alleger(part = 1) {
      const ecran = window.devicePixelRatio || 1;
      const d = (c) => Math.min(ecran, ALLEGEMENT[c].densite);
      const h = (c) => Boolean(Q.bloom && ALLEGEMENT[c].bloom);
      let choisi = -1;
      for (let c = cran + 1; c < ALLEGEMENT.length; c++) {
        if (reglageCran(c) === reglageCran(cran)) continue;
        choisi = c;
        if ((d(c) / d(cran)) ** 2 * (h(cran) && !h(c) ? 0.9 : 1) <= part) break;
      }
      if (choisi < 0) return false;
      cran = choisi;
      tailleSale = true;
      return true;
    },
    // Calibrage (E2e.3, expedition.js) : finir() attend la fin réelle du dessin (lecture d'un
    // pixel) ; remettre() revient au premier cran (essais de fluidité, allègement coupé).
    finir() {
      const gl = renderer.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, unPixel);
    },
    remettre() {
      if (!cran) return;
      cran = 0;
      tailleSale = true;
    },
    // Rayon approximatif (pixels) d'un objet à l'écran, pour viser au doigt.
    rayonEcran(genre, ref) {
      const e = ref && objets.get(`${genre}${ref.i}`);
      const r = e?.groupe?.userData.rayon || (genre === 'sortie' ? 18 : 12);
      return r * 0.75 * echelleObjet(ref) * echelle * zoomCourant;
    },
    // Gros plan d'un objet pour sa fenêtre : la même scène, cadrée serré, puis l'image normale est
    // refaite dans la foulée (rien ne clignote). r : rayon à l'écran, en pixels.
    photo(genre, ref, l = 360, h = 250) {
      if (!L || !H) return null;
      const c = document.createElement('canvas'), k = Math.min(2, window.devicePixelRatio || 1), p = versEcran(ref.x, ref.y);
      const sh = Math.max(64, Math.min(H * 0.8, this.rayonEcran(genre, ref) * 3)), sw = (sh * L) / H;
      const caches = [onde, anneauScanner, marqueur, crans, reticule, destination, anneauSelection, vaisseau].filter((q) => q?.visible);
      const avant = { ...camera.view };
      for (const q of caches) q.visible = false;
      camera.setViewOffset(L, H, p.x - sw / 2 + avant.offsetX, p.y - sh / 2 + avant.offsetY, sw, sh);
      try {
        rendre();
        c.width = l * k; c.height = h * k;
        const ph = canvas.height, pl = Math.min(canvas.width, (ph * l) / h);
        c.getContext('2d').drawImage(canvas, (canvas.width - pl) / 2, 0, pl, ph, 0, 0, c.width, c.height);
      } finally {
        camera.setViewOffset(L, H, avant.offsetX, avant.offsetY, L, H);
        for (const q of caches) q.visible = true;
        rendre();
      }
      return c;
    },
    marquerClic(x, y, objet = false) { clic.x = x; clic.y = y; tMarqueur = 0; marqueur.visible = true; clicObjet = objet; },
    // Combat (E4).
    ajouterCouche(fn) { couches.push(fn); },
    get interne() {
      return { THREE, fusion: extras.mergeGeometries, scene, camera, rochers, fonduRochers, camMonde, placer, versEcran, objets3d: o, vaisseau, exploser, effets: fx, etiquettes, elevation: ELEV, get zoom() { return zoomCourant; }, get echelle() { return echelle; }, get dpr() { return dpr; }, get largeur() { return L; }, get hauteur() { return H; } };
    },
    vieObjet(genre, i, part) {
      const cle = `${genre}${i}`;
      viesObjets.set(cle, part);
      majBarre(objets.get(cle)?.etiquette?.barre, part);
    },
    eteindre(genre, i) {
      const cle = `${genre}${i}`;
      eteints.add(cle);
      const et = objets.get(cle)?.etiquette;
      if (et) { et.racine.classList.add('eteint'); if (et.barre) et.barre.hidden = true; }
    },
    oublierCombat() { viesObjets.clear(); eteints.clear(); masques.clear(); },
    // E9 : masquer(genre, i, 'modele' | 'tout') : le modèle d'un point d'intérêt (et, avec
    // 'tout', son nom) n'est plus dessiné, un boss le remplace ; teinte(r, v, b) : multiplie
    // le fond (galaxie éteinte), 1, 1, 1 par défaut.
    masquer(genre, i, mode) { masques.set(`${genre}${i}`, mode); },
    teinte(r, v, b) { uFond.uTeinte.value.set(r, v, b); },
    vieVaisseau(part) { majBarre(etiquetteVaisseau.barre, part); etiquetteVaisseau.barre.dataset.couleur = part < 0.3 ? 'rouge' : 'vert'; },
    nomVaisseau(nom) { etiquetteVaisseau.nom.textContent = nom; },
    // Après un changement de taille du texte : les étiquettes seront remesurées.
    remesurer() { for (const e of objets.values()) if (e.etiquette) e.etiquette.l = 0; etiquetteVaisseau.l = 0; },
    dessiner,
    // Saut (expedition.js) : commence à calculer le fond de la galaxie d'arrivée.
    preparerFond(gx) { cuisson = { graine: gx.graine, profondeur: gx.profondeur, params: paramsFond(gx), k: 0 }; },
    detruire() {
      observateur?.disconnect();
      for (const r of [rtScene, ...rtQuart, ...rtHuit, ...fondVu, ...fondReserve]) r.dispose();
      envRT?.dispose(); pmrem.dispose();
      vider();
      etiquetteVaisseau.remove();
      renderer.dispose();
    },
  };
}
