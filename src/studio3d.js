// Studio photo 3D (étape EV) : un seul rendu WebGL hors écran, partagé, pour faire des images
// fixes d'un objet Three.js (portraits du héros, vignettes des vaisseaux du hangar). Chaque
// photo est copiée aussitôt dans un canvas 2D : l'image reste, le contexte WebGL est réutilisé.
//
// - photographier(THREE, objet, options) -> HTMLCanvasElement (2D) de largeur x hauteur pixels.
//   options : { largeur, hauteur, camera: { position: [x, y, z], cible: [x, y, z], fov },
//   fond: null (transparent) ou couleur, lumieres: 'portrait' | 'hangar', exposition }.
//   L'objet est posé dans la scène le temps de la photo, puis rendu à son parent.
// - studioDisponible() -> false si WebGL manque (les appelants gardent leur dessin 2D).
// Rien n'est fait à chaque image : on photographie seulement quand quelque chose change.

import { tirer } from './pellicule.js';

let studio = null;

// Regardé une seule fois, et le contexte d'essai est rendu aussitôt : le navigateur n'en garde
// qu'une quinzaine et coupe le plus ancien (celui du jeu) quand il y en a trop.
let disponible;
export function studioDisponible() {
  if (disponible !== undefined) return disponible;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    disponible = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { disponible = false; }
  return disponible;
}

function creer(THREE) {
  tirer(THREE);
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(1);
  // Ombres propres (une photo coûte une passe de plus, rien à chaque image).
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 400);
  // Deux éclairages : « portrait » (lampe chaude de trois quarts, contre-jour froid, lueur
  // ambrée par en dessous) et « hangar » (comme hangar3d.js).
  const lumieres = {
    portrait: new THREE.Group(),
    hangar: new THREE.Group(),
    passerelle: new THREE.Group(),
  };
  const P = lumieres.portrait;
  P.add(new THREE.HemisphereLight(0x9aa8b2, 0x14100c, 0.5));
  const cleP = new THREE.DirectionalLight(0xffeadb, 2.3); cleP.position.set(2.6, 3.0, 2.2); P.add(cleP);
  cleP.castShadow = true; cleP.shadow.mapSize.set(1024, 1024); cleP.shadow.bias = -0.0004; cleP.shadow.normalBias = 0.01;
  Object.assign(cleP.shadow.camera, { left: -1.2, right: 1.2, top: 2.2, bottom: -0.2, near: 0.5, far: 10 });
  const contreP = new THREE.DirectionalLight(0x8fb8ff, 3.0); contreP.position.set(-2.5, 2.0, -3.0); P.add(contreP);
  const basP = new THREE.PointLight(0xffb347, 2.2, 4, 2); basP.position.set(0.9, 0.9, 0.9); P.add(basP);
  const H = lumieres.hangar;
  H.add(new THREE.HemisphereLight(0x8fa3b0, 0x0b0d0f, 0.35));
  const cleH = new THREE.DirectionalLight(0xffe2bd, 2.4); cleH.position.set(14, 24, 12); H.add(cleH);
  const contreH = new THREE.DirectionalLight(0x9cc4ff, 1.8); contreH.position.set(-18, 9, -12); H.add(contreH);
  // « passerelle » (visages) : lampe chaude de côté, écrans verts par en dessous, contre-jours tranchés.
  const V = lumieres.passerelle;
  V.add(new THREE.HemisphereLight(0x8fa8a4, 0x14100c, 0.35));
  const cleV = new THREE.SpotLight(0xffdcb4, 620, 40, 0.42, 0.5, 2); cleV.position.set(-6.5, 6.2, 9.5); cleV.target.position.set(0, -0.8, -0.5); V.add(cleV, cleV.target);
  cleV.castShadow = true; cleV.shadow.mapSize.set(2048, 2048); cleV.shadow.bias = -0.0006; cleV.shadow.normalBias = 0.018; cleV.shadow.radius = 3; cleV.shadow.camera.near = 4; cleV.shadow.camera.far = 24;
  const ecranV = new THREE.PointLight(0x7dffc4, 26, 14, 2); ecranV.position.set(2.2, -3.2, 5.2); V.add(ecranV);
  const bordV = new THREE.DirectionalLight(0x9fd8e6, 5.5); bordV.position.set(5.5, 2.6, -5); V.add(bordV);
  const bordG = new THREE.DirectionalLight(0xff8a48, 3.2); bordG.position.set(-6, 1.2, -4.5); V.add(bordG);
  scene.add(P, H, V);
  return { THREE, renderer, scene, camera, lumieres, env: null };
}

export function photographier(THREE, objet, { largeur = 256, hauteur = 256, camera = {}, fond = null, lumieres = 'portrait', exposition = 1 } = {}) {
  if (!studio) studio = creer(THREE);
  const { renderer, scene, camera: cam } = studio;
  if (!studio.env) {
    try {
      // Reflets doux (environnement de studio) si l'extension est déjà chargée par la page.
      const pm = new THREE.PMREMGenerator(renderer);
      const s = new THREE.Scene();
      s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0x3a4248, side: THREE.BackSide })));
      const haut = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      haut.position.y = 9; haut.rotation.x = Math.PI / 2; s.add(haut);
      studio.env = pm.fromScene(s, 0.04).texture;
      pm.dispose();
    } catch { studio.env = false; }
  }
  scene.environment = studio.env || null;
  scene.background = fond === null ? null : new THREE.Color(fond);
  for (const [k, g] of Object.entries(studio.lumieres)) g.visible = k === lumieres;
  renderer.toneMappingExposure = exposition;
  renderer.setClearColor(0x000000, 0);
  renderer.setSize(largeur, hauteur, false);
  cam.fov = camera.fov || 30;
  cam.aspect = largeur / hauteur;
  cam.position.fromArray(camera.position || [0, 1, 4]);
  cam.updateProjectionMatrix();
  cam.lookAt(...(camera.cible || [0, 1, 0]));
  const parent = objet.parent;
  scene.add(objet);
  renderer.render(scene, cam);
  scene.remove(objet);
  if (parent) parent.add(objet);
  const copie = document.createElement('canvas');
  copie.width = largeur; copie.height = hauteur;
  copie.getContext('2d').drawImage(renderer.domElement, 0, 0);
  return copie;
}
