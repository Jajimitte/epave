// Hangar 3D (étape E7a, demande d'Andreas du 7 décembre) : le vrai vaisseau du joueur, le
// même modèle que l'exploration (objets3d.js), amarré dans le hangar du Chantier et montré
// dans « Préparer l'expédition ». Trois.js est chargé à la première ouverture.
//
// - chargerHangar() -> Promise<hangar> (une seule scène, un seul canvas, partagés par les
//   deux écrans) ; rejetée sans WebGL ou si Three.js ne se charge pas (les écrans gardent
//   alors le plan 2D, planVaisseau.js).
// - hangar.monter(conteneur, { vue: 'chantier' | 'preparation', badges }) : place le canvas
//   dans le conteneur et lance l'animation ; badges : éléments HTML posés à l'écran sur les
//   deux emplacements d'armes (préparation). hangar.demonter(conteneur) : arrête tout (sans
//   effet si le canvas est déjà monté ailleurs).
// - hangar.allumer(piece | null) : éclaire un module ('coque', 'bouclier', 'radar',
//   'scanner', 'soute', 'moteurs') et tourne doucement la caméra vers lui.
// - hangar.armes(['canon', 'laser']) : armes montées (null = emplacement vide) ;
//   hangar.choisir(i) : met l'emplacement i en évidence.
// - hangar.etat : { images, calcul (ms JS par image), cran, densite, vue, piece, armes,
//   choisi, modele, silhouette, emplacements } (essais).
// - EV : hangar.modele(id, { silhouette }) : montre ce vaisseau (modèles d'objets3d.js et de
//   vaisseaux3d.js, gardés une fois construits) ; silhouette : sombre à liseré froid, sans
//   lueurs ni armes montées (vaisseau pas encore obtenu). Armes et repères suivent le modèle.
//   hangar.vignette(id, silhouette, largeur, hauteur) -> image (data URL) du vaisseau de
//   trois quarts, faite une fois (studio3d.js), pour les cartes du hangar.
// - hangarSurPlan(cadre, plan, { vue, badges }) -> { allumer, armes, choisir, modele, hangar, entrer, sortir } :
//   double un plan 2D (planVaisseau.js) ; tout ce qu'on lui dit va aux deux. entrer() charge
//   la 3D et la monte dans le cadre (cadre.dataset.vue = '3d', le plan est alors caché),
//   sortir() l'arrête. Sans 3D, cadre.dataset.vue = '2d' et le plan reste.
//
// Mise en scène : un quai taillé dans l'astéroïde (art/blender/vaisseaux/hangar.py), sa grande
// porte ouverte sur l'espace ; lumière principale chaude (ombres), contre-jour froid, reflets d'un
// environnement de studio. Au Chantier, le vaisseau tourne lentement (pas si le système
// demande moins d'animations ; en préparation, il reste face aux pastilles) ; on le fait
// pivoter en glissant,
// la molette rapproche. Rien n'est créé à chaque image ; les ombres ne sont recalculées
// qu'au changement d'armes ; si l'affichage peine, l'allègement automatique de l'exploration
// (fluidite.js) baisse la définition puis coupe les ombres (CRANS).

import { creerAlea } from './alea.js';
import { tirer } from './pellicule.js';
import { VAISSEAUX } from '../data/vaisseaux.js';
import { pret, matiere, piece as coque, LUEUR } from './coques3d.js';
import { creerObjets } from './objets3d.js';
import { horloge } from './horloge.js';
import { creerFluidite } from './fluidite.js';
import { photographier, studioDisponible } from './studio3d.js';

const moinsAnim = matchMedia('(prefers-reduced-motion: reduce)');

// Vues de caméra : azimut (0 = devant le nez), élévation, distance.
const VUES = {
  chantier: { az: 0.85, el: 0.42, d: 27 },
  preparation: { az: Math.PI - 0.55, el: 0.85, d: 25 },
  coque: { az: 0.9, el: 0.45, d: 22 },
  bouclier: { az: 0.9, el: 0.45, d: 25 },
  radar: { az: 2.5, el: 0.7, d: 22 },
  scanner: { az: 0.3, el: 0.3, d: 21 },
  soute: { az: 1.5, el: 0.8, d: 22 },
  moteurs: { az: 2.75, el: 0.3, d: 23 },
};
// Allègement automatique (fluidite.js, comme l'exploration) : si l'affichage peine, on saute
// au cran qui devrait suffire (coût estimé : nombre de pixels, ombres comptées +15 %).
const CRANS = [
  { densite: 1.5, ombres: true },
  { densite: 1, ombres: true },
  { densite: 1, ombres: false },
  { densite: 0.85, ombres: false },
  { densite: 0.67, ombres: false },
];
const ROTATION = 0.11;   // radians par seconde (plateau tournant)
const REPRISE = 3;       // secondes avant que la rotation reprenne après un geste

let promesse = null;
export function chargerHangar() {
  if (!promesse) {
    promesse = (async () => {
      if (!studioDisponible()) throw new Error('webgl');
      const [THREE, { RoomEnvironment }, { mergeGeometries }] = await Promise.all([
        import('three'),
        import('three/addons/environments/RoomEnvironment.js'),
        import('three/addons/utils/BufferGeometryUtils.js'),
        ...[...VAISSEAUX.map((v) => v.id), 'quai', 'hall', 'armes'].map(pret), // les coques : mesurées et photographiées dès l'ouverture
      ]);
      return construire(THREE, RoomEnvironment, mergeGeometries);
    })();
    promesse.catch(() => { promesse = null; });
  }
  return promesse;
}

export function hangarSurPlan(cadre, plan, { vue = 'chantier', badges = [], surPret = null } = {}) {
  cadre.classList.add('hangar-cadre');
  // Le plan 2D n'apparaît que si la 3D est impossible ; en attendant elle, la baie est éteinte.
  cadre.dataset.vue = 'attente';
  const aide = document.createElement('span');
  aide.className = 'hangar-aide';
  aide.textContent = 'Glisser pour tourner';
  cadre.append(aide);
  const etat = { piece: null, armes: [null, null], choisi: null };
  let h = null, actif = false;
  return {
    allumer(p) { etat.piece = p; plan.allumer(p); h?.allumer(p); },
    armes(l) { etat.armes = [...l]; plan.armes(l); h?.armes(l); },
    choisir(i) { etat.choisi = i; plan.choisir(i); h?.choisir(i); },
    modele(id, o = {}) { etat.modele = [id, o]; h?.modele(id, o); },
    get hangar() { return h; },
    entrer() {
      actif = true;
      chargerHangar().then((x) => {
        if (!actif) return;
        h = x;
        h.monter(cadre, { vue, badges });
        if (etat.modele) h.modele(...etat.modele);
        h.armes(etat.armes);
        h.choisir(etat.choisi);
        if (etat.piece) h.allumer(etat.piece);
        cadre.dataset.vue = '3d';
        surPret?.(h); // EV : vignettes des vaisseaux
      }, () => { cadre.dataset.vue = '2d'; });
    },
    sortir() {
      actif = false;
      h?.demonter(cadre);
    },
  };
}

function construire(THREE, RoomEnvironment, mergeGeometries) {
  const canvas = document.createElement('canvas');
  canvas.className = 'hangar-canvas';
  tirer(THREE);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Les ombres ne changent qu'avec le montage des armes : calculées à la demande.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090b);
  scene.fog = new THREE.Fog(0x07090b, 45, 110);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 200);
  const cible = new THREE.Vector3(0.4, 2.3, 0);

  // --- Lumières ---------------------------------------------------------------------------
  scene.add(new THREE.HemisphereLight(0x8fa3b0, 0x0b0d0f, 0.25));
  const cle = new THREE.DirectionalLight(0xffe2bd, 2.2);
  cle.position.set(14, 24, 12);
  cle.castShadow = true;
  cle.shadow.mapSize.set(1024, 1024);
  Object.assign(cle.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 5, far: 60 });
  cle.shadow.bias = -0.0005;
  cle.shadow.normalBias = 0.02;
  scene.add(cle);
  const contre = new THREE.DirectionalLight(0xa9c6d6, 1.5);
  contre.position.set(-18, 9, -12);
  scene.add(contre);
  for (const z of [-9, 9]) {
    const l = new THREE.PointLight(0xffb347, 55, 26, 2);
    l.position.set(-1, 11, z);
    scene.add(l);
  }
  const lueurSol = new THREE.PointLight(0x62e36c, 0, 14, 2); // monte quand un module est désigné
  lueurSol.position.set(0, 0.8, 0);
  scene.add(lueurSol);

  // Pièces fondues, comme en exploration. Les canons sont dans les groupes « montures » : on peut
  // toujours les cacher pour montrer une autre arme.
  const objets = creerObjets(THREE, { segments: 1, fusion: mergeGeometries });

  // --- Hangar : sculpté (art/blender/vaisseaux/hangar.py) ----------------------------------
  // quai : le plateau, le berceau, les outils ; hall : le sol, les parois, la grande porte ouverte.
  // Le décor reste plus sombre que le vaisseau. Tout ce qui dépasse 12,5 m est coupé : la caméra
  // peut monter et regarder d'en haut sans se retrouver derrière le plafond.
  const coupe = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 12.5)], lueurHall = LUEUR.clone();
  renderer.localClippingEnabled = true; lueurHall.clippingPlanes = coupe;
  for (const [id, teinte] of [['quai', 0x8c8a88], ['hall', 0x56585c]]) {
    const mat = matiere(id); mat.userData.teinte = teinte; mat.color.setHex(teinte);
    const p = coque(id, 'corps'), m = new THREE.Mesh(p.geo, mat);
    if (id === 'hall') mat.clippingPlanes = coupe;
    m.receiveShadow = true; m.castShadow = id === 'quai';
    scene.add(m, new THREE.Mesh(p.lueurs, id === 'hall' ? lueurHall : LUEUR));
  }
  // Par la grande porte : la nuit et ses étoiles.
  const etoiles = new Float32Array(900), al = creerAlea(7);
  for (let k = 0; k < etoiles.length; k += 3) { const an = -2.45 + (al() - 0.5) * 1.6; etoiles[k] = Math.cos(an) * 90; etoiles[k + 1] = -12 + al() * 50; etoiles[k + 2] = Math.sin(an) * 90; }
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(etoiles, 3)), new THREE.PointsMaterial({ color: 0xcfd6d8, size: 0.35, fog: false })));

  // --- Vaisseaux (EV) ---------------------------------------------------------------------
  // Un modèle par vaisseau (objets3d.js, vaisseaux3d.js), préparé à la première demande puis
  // gardé : changer de vaisseau ne fait qu'échanger deux maillages. Chaque modèle a ses
  // emplacements d'armes (userData.montures, sinon les canons d'aile de la canonnière) et ses
  // repères de modules (userData.reperes). En silhouette, toutes ses pièces prennent un
  // matériau sombre à liseré froid (vaisseau pas encore obtenu).
  const COTES = [-1, 1];
  const HALOS_ARMES = { laser: [0x62e36c, 1.4, 0.8, 3.7, 0.3], arc: [0xffd99a, 1.2, 0.7, 2.7, 0.42] };
  function modeleArme(id) {
    const p = coque('armes', ['laser', 'roquettes', 'arc'].includes(id) ? id : 'vide'), g = new THREE.Group(), h = HALOS_ARMES[id];
    g.add(new THREE.Mesh(p.geo, matiere('armes', 'hangar')), new THREE.Mesh(p.lueurs, LUEUR));
    if (h) { const halo = objets.glow(h[0], h[1], h[2]); halo.position.set(h[3], h[4], 0); g.add(halo); }
    return g;
  }

  const vert = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 0.6), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const vertDoux = new THREE.MeshBasicMaterial({ color: 0x62e36c, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const repere = (r, x, y, z, axe = 'y') => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 48), vert);
    if (axe === 'y') t.rotation.x = Math.PI / 2; else if (axe === 'x') t.rotation.y = Math.PI / 2;
    t.position.set(x, y, z);
    return t;
  };
  const geoBulle = new THREE.SphereGeometry(1, 48, 24);
  const matBulle = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float uT; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1. - abs(dot(vN, vV)), 2.6); float b = .55 + .45 * sin(uT * 2.4); gl_FragColor = vec4(vec3(.38,.89,.42) * (f * 1.6 * b + .03), 1.); }',
  });
  const geoCone = new THREE.ConeGeometry(3.2, 7, 32, 1, true);
  // Silhouette : presque noir, liseré froid sur les contours (vaisseau à obtenir).
  const silhouetteMat = () => new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1. - abs(dot(vN, vV)), 2.2); float h = max(vN.y, 0.) * .07; gl_FragColor = vec4(vec3(.05,.062,.07) + h + vec3(.45,.6,.68) * f, 1.); }',
  });
  const matSilhouette = silhouetteMat();

  function preparer(id) {
    const v = objets.vaisseau(id);
    v.position.y = 2.75;
    const ud = v.userData, corps = ud.corps;
    // Les grands vaisseaux (cargo, minier, épave) sont un peu réduits : tout tient sur le plateau.
    v.scale.setScalar(Math.min(1, 8 / (ud.rayon || 8)));
    const coqueMats = new Set(), tuyeres = [], lueurs = [];
    v.traverse((o) => {
      if (o.isSprite) { lueurs.push(o); return; }
      if (!o.isMesh) return;
      // Tuyères : au repos dans le hangar, elles rougeoient à peine (pleine poussée quand on
      // désigne les moteurs).
      if (o.material === objets.outils.m.tuyere) {
        o.material = o.material.clone();
        tuyeres.push(o.material);
      }
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.material.isMeshStandardMaterial) {
        if (o.material.userData.coque) { o.material = matiere(id, 'hangar'); coqueMats.add(o.material); } // la sienne : le surlignage ne déteint pas ailleurs
        o.material.envMapIntensity = 0.9;
      }
    });
    // Emplacements d'armes : canons d'origine + un groupe pour l'arme montée à leur place.
    const montures = (ud.montures || COTES.map((s) => {
      const canons = corps.children.filter((c) => c.isMesh && Math.abs(c.position.z - s * 3.6) < 0.01 && Math.abs(c.position.y + 0.35) < 0.01);
      return { canons, position: new THREE.Vector3(0, -0.35, s * 3.6) };
    })).map((x) => {
      const position = x.isGroup ? x.position.clone() : x.position;
      const canons = x.isGroup ? [...x.children] : x.canons;
      const alt = new THREE.Group();
      if (x.isGroup) x.add(alt); else { alt.position.copy(position); corps.add(alt); }
      const choix = repere(1.0, (x.isGroup ? 0 : position.x) + 1.0, x.isGroup ? 0 : position.y, x.isGroup ? 0 : position.z, 'x');
      choix.visible = false;
      (x.isGroup ? x : corps).add(choix);
      return { canons, alt, choix, bout: new THREE.Vector3(position.x + 1.2, position.y, position.z), modeles: new Map() };
    });
    const originaux = [];
    v.traverse((o) => { if (o.isMesh && o.material !== vert) originaux.push([o, o.material]); });
    // Repères des modules.
    const R = ud.reperes || {};
    const groupes = {};
    const marque = (id2, ...objs) => {
      const g = new THREE.Group();
      g.add(...objs);
      g.visible = false;
      corps.add(g);
      groupes[id2] = g;
    };
    marque('moteurs', ...(R.moteurs || []).map(([x, y, z, r]) => repere(r, x, y, z, 'x')));
    marque('radar', ...(R.radar || []).map(([x, y, z, r]) => repere(r, x, y, z)));
    const cone = new THREE.Mesh(geoCone, vertDoux);
    cone.rotation.z = Math.PI / 2;
    cone.position.set((R.scanner ?? 7) + 3.3, 0, 0);
    marque('scanner', cone, repere(0.9, R.scanner ?? 7, 0, 0, 'x'));
    marque('soute', ...(R.soute || []).map(([x, y, z, r]) => repere(r, x, y, z)));
    const bulle = new THREE.Mesh(geoBulle, matBulle);
    const [bx, by, bz, bp] = R.bouclier || [8.6, 3.4, 7.6, 0.6];
    bulle.scale.set(bx, by, bz);
    bulle.position.x = bp;
    marque('bouclier', bulle);
    return { id, v, corps, coqueMats, tuyeres, lueurs, montures, originaux, groupes, tourne: ud.tourne || [], silhouette: false };
  }

  const cache = new Map();
  let E = null;            // modèle affiché
  let armesActuelles = [null, null];
  let pieceActive = null;
  let choisi = null;

  function appliquerSilhouette(e, oui) {
    if (e.silhouette === oui) return;
    e.silhouette = oui;
    for (const [o, mat] of e.originaux) o.material = oui ? matSilhouette : mat;
    for (const s of e.lueurs) s.visible = !oui;
    for (const t of e.tuyeres) t.visible = !oui;
  }
  function modele(id, { silhouette = false } = {}) {
    let e = cache.get(id);
    if (!e) { e = preparer(id); cache.set(id, e); }
    appliquerSilhouette(e, silhouette);
    if (E !== e) {
      if (E) scene.remove(E.v);
      scene.add(e.v);
      E = e;
      for (const [k, g] of Object.entries(E.groupes)) g.visible = k === pieceActive;
    }
    armes(armesActuelles);
    choisir(choisi);
    renderer.shadowMap.needsUpdate = true;
  }

  function armes(liste) {
    armesActuelles = [...liste];
    renderer.shadowMap.needsUpdate = true;
    if (!E) return;
    E.montures.forEach((m, k) => {
      const id = E.silhouette ? 'canon' : (armesActuelles[k] ?? null);
      for (const c of m.canons) c.visible = id === 'canon';
      for (const enfant of [...m.alt.children]) m.alt.remove(enfant);
      if (id === 'canon') return;
      if (!m.modeles.has(id)) m.modeles.set(id, modeleArme(id));
      m.alt.add(m.modeles.get(id));
    });
  }

  // --- Surlignage des modules et des emplacements -------------------------------------------
  function allumer(p) {
    pieceActive = p;
    if (E) {
      for (const [id, g] of Object.entries(E.groupes)) g.visible = id === p;
      for (const m of E.coqueMats) { m.emissive.setHex(p === 'coque' ? 0x2fae3a : 0x000000); m.emissiveIntensity = p === 'coque' ? 0.35 : 1; }
    }
    viser(p ? VUES[p] : VUES[vue]);
  }
  function choisir(i) {
    choisi = i;
    E?.montures.forEach((m, k) => { m.choix.visible = k === i; });
  }

  // Vignettes du hangar (cartes des vaisseaux) : un exemplaire à part de chaque modèle,
  // photographié une fois (studio3d.js), éclairé ou en silhouette.
  const vignettes = new Map();
  const pourPhoto = new Map();
  const matSilhouettePhoto = silhouetteMat();
  function vignette(id, silhouette = false, largeur = 320, hauteur = 168) {
    const cle = `${id}|${silhouette}|${largeur}x${hauteur}`;
    if (vignettes.has(cle)) return vignettes.get(cle);
    let v = pourPhoto.get(id);
    if (!v) {
      v = objets.vaisseau(id);
      const mats = [];
      v.traverse((o) => { if (o.isMesh) mats.push([o, o.material]); });
      v.userData.mats = mats;
      pourPhoto.set(id, v);
    }
    for (const [o, mat] of v.userData.mats) o.material = silhouette ? matSilhouettePhoto : mat;
    v.traverse((o) => { if (o.isSprite) o.visible = !silhouette; });
    const photo = photographier(THREE, v, {
      largeur, hauteur, lumieres: 'hangar', exposition: 1.05,
      camera: { position: [17.5, 15, 19], cible: [0.2, -0.6, 0], fov: 30 },
    });
    const url = photo.toDataURL('image/png');
    vignettes.set(cle, url);
    return url;
  }

  // --- Caméra et gestes -------------------------------------------------------------------
  let vue = 'chantier';
  const cam = { az: VUES.chantier.az, el: VUES.chantier.el, d: VUES.chantier.d };
  const voulu = { ...cam };
  let tGeste = 99, glisse = null, zoom = 1;
  function viser(v) {
    if (!v) return;
    // Tourner par le plus court chemin.
    let a = v.az;
    while (a - cam.az > Math.PI) a -= Math.PI * 2;
    while (cam.az - a > Math.PI) a += Math.PI * 2;
    voulu.az = a; voulu.el = v.el; voulu.d = v.d;
    tGeste = 0;
  }
  canvas.addEventListener('pointerdown', (e) => {
    glisse = { x: e.clientX, y: e.clientY, az: voulu.az, el: voulu.el };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!glisse) return;
    voulu.az = glisse.az + (e.clientX - glisse.x) * 0.008;
    voulu.el = Math.min(1.25, Math.max(0.12, glisse.el + (e.clientY - glisse.y) * 0.006));
    tGeste = 0;
  });
  const lacher = () => { glisse = null; };
  canvas.addEventListener('pointerup', lacher);
  canvas.addEventListener('pointercancel', lacher);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoom = Math.min(1.5, Math.max(0.65, zoom * Math.exp(e.deltaY * 0.0012)));
    tGeste = 0;
  }, { passive: false });

  // --- Allègement --------------------------------------------------------------------------
  const fluidite = creerFluidite();
  let cran = 0;
  const densiteCran = (c) => Math.min(window.devicePixelRatio || 1, CRANS[c].densite);
  const coutCran = (c) => densiteCran(c) ** 2 * (CRANS[c].ombres ? 1.15 : 1);
  function alleger(part) {
    let c = cran + 1;
    while (c < CRANS.length - 1 && coutCran(c) / coutCran(cran) > part) c++;
    cran = Math.min(c, CRANS.length - 1);
    if (cran === CRANS.length - 1) fluidite.plancher();
    if (cle.castShadow !== CRANS[cran].ombres) {
      cle.castShadow = CRANS[cran].ombres;
      renderer.shadowMap.needsUpdate = true;
    }
    largeur = 0; // nouvelle densité appliquée à la prochaine image
  }

  // --- Boucle -----------------------------------------------------------------------------
  let conteneur = null, badges = [], desabonner = null, observateur = null;
  let largeur = 0, hauteur = 0, temps = 0, images = 0, puissance = 0, calcul = 0;
  const proj = new THREE.Vector3();

  function taille() {
    if (!conteneur) return;
    const l = conteneur.clientWidth, h = conteneur.clientHeight;
    if (!l || !h || (l === largeur && h === hauteur)) return;
    largeur = l; hauteur = h;
    renderer.setPixelRatio(densiteCran(cran));
    renderer.setSize(l, h, false);
    camera.aspect = l / h;
    camera.updateProjectionMatrix();
  }

  function image(dt) {
    if (!conteneur || document.hidden) return;
    const t0 = performance.now();
    taille();
    if (!largeur) return;
    const part = fluidite.image(dt, true);
    if (part) alleger(part);
    temps += dt;
    tGeste += dt;
    objets.maj?.(temps);
    // Plateau tournant (sauf geste récent, module désigné ou moins d'animations).
    if (!glisse && !pieceActive && vue === 'chantier' && tGeste > REPRISE && !moinsAnim.matches) voulu.az += ROTATION * dt;
    const k = 1 - Math.exp(-dt * 3.2);
    cam.az += (voulu.az - cam.az) * k;
    cam.el += (voulu.el - cam.el) * k;
    cam.d += (voulu.d - cam.d) * k;
    // Recul selon la forme du cadre : le vaisseau tient toujours en entier.
    const recul = Math.min(1.2, Math.max(1, 1.35 / camera.aspect)) * zoom;
    const d = Math.min(29, cam.d * recul); // toujours à l'intérieur des parois
    camera.position.set(cible.x + Math.cos(cam.el) * Math.cos(cam.az) * d, cible.y + Math.sin(cam.el) * d, cible.z + Math.cos(cam.el) * Math.sin(cam.az) * d);
    camera.lookAt(cible);
    // Vaisseau en vol stationnaire, feux et moteurs qui respirent.
    const ma = moinsAnim.matches;
    const vaisseau = E.v;
    vaisseau.position.y = 2.75 + (ma || vue !== 'chantier' ? 0 : Math.sin(temps * 1.1) * 0.06);
    if (!ma) for (const p of E.tourne) p.objet.rotation[p.axe] += p.vitesse * dt; // foret, antenne
    const plein = pieceActive === 'moteurs';
    puissance += ((plein ? 1 : 0) - puissance) * (1 - Math.exp(-dt * 2.5));
    for (const f of vaisseau.userData.moteurs) {
      f.material.opacity = (0.2 + 0.4 * puissance) + (ma ? 0 : Math.sin(temps * 9 + f.position.z) * 0.05);
      const t = 2.2 + 1.6 * puissance;
      f.scale.set(t, t, 1);
    }
    for (const m of E.tuyeres) m.color.setRGB(1.2 + 1.6 * puissance, 0.55 + 1.0 * puissance, 0.25 + 0.45 * puissance);
    for (const f of vaisseau.userData.feux) f.sprite.material.opacity = f.rythme ? (temps % 2.2 < 0.12 ? 1 : 0) : f.base * (0.7 + 0.3 * Math.sin(temps * 2));
    const pulse = 0.55 + 0.45 * Math.sin(temps * 3);
    vert.opacity = 0.45 + 0.5 * pulse;
    matBulle.uniforms.uT.value = temps;
    lueurSol.intensity = pieceActive ? 18 * pulse : 0;
    renderer.render(scene, camera);
    images++;
    calcul += (performance.now() - t0 - calcul) * 0.1;
    // Badges des emplacements (préparation).
    for (let i = 0; i < badges.length; i++) {
      const m = E.montures[i];
      const cache = !m || E.silhouette;
      if (badges[i].hidden !== cache) badges[i].hidden = cache;
      if (cache) continue;
      proj.copy(m.bout);
      E.corps.localToWorld(proj);
      proj.project(camera);
      const t = `translate(${Math.round(((proj.x + 1) / 2) * largeur)}px, ${Math.round(((1 - proj.y) / 2) * hauteur)}px) translate(-50%, -50%)`;
      if (badges[i].style.transform !== t) badges[i].style.transform = t;
    }
  }

  modele('canonniere');
  armes(['canon', null]);
  return {
    canvas,
    get etat() { return { images, calcul, cran, densite: renderer.getPixelRatio(), vue, piece: pieceActive, armes: [...armesActuelles], choisi, modele: E.id, silhouette: E.silhouette, emplacements: E.montures.length }; },
    monter(c, opts = {}) {
      if (conteneur !== c) {
        conteneur = c;
        c.append(canvas);
        observateur?.disconnect();
        observateur = new ResizeObserver(() => taille());
        observateur.observe(c);
        largeur = hauteur = 0;
      }
      badges = opts.badges || [];
      vue = opts.vue || 'chantier';
      const v = VUES[vue];
      Object.assign(cam, { az: v.az - 0.5, el: v.el, d: v.d * 1.15 });
      Object.assign(voulu, v);
      zoom = 1; tGeste = 99;
      fluidite.repartir();
      allumer(null);
      choisir(null);
      desabonner ??= horloge.chaqueImage(image);
    },
    demonter(c) {
      if (c && c !== conteneur) return;
      desabonner?.();
      desabonner = null;
    },
    allumer,
    armes,
    choisir,
    modele,
    vignette,
  };
}
