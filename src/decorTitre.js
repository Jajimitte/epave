// Écran titre (26 déc., choix d'Andreas : « Face à l'épave ») : le croiseur mort est une image du
// décor du jeu (assets/titre/epave.webp, là dès l'ouverture) ; le vaisseau que le joueur pilote est
// photographié une fois par-dessus, sous la même lumière. Rien n'est recalculé à chaque image.
//
// poserVaisseau(cadre, modele) : cadre = .titre-decor (toujours en 16/9) ; refait si la taille ou le
// vaisseau change. PC avec WebGL seulement ; sinon l'épave reste seule.

import * as THREE from 'three';
import { pret } from './coques3d.js';
import { outils } from './forgeConsole.js';
import { studioDisponible } from './studio3d.js';

export async function poserVaisseau(cadre, modele = 'canonniere') {
  const L = Math.min(2560, Math.round(cadre.clientWidth * Math.min(2, window.devicePixelRatio || 1))), H = Math.round((L * 9) / 16);
  if (!L || !studioDisponible()) return;
  const cle = `${L}|${modele}`;
  if (cadre.dataset.vaisseau === cle) return;
  cadre.dataset.vaisseau = cle;
  if (!await pret(modele)) { cadre.dataset.vaisseau = ''; return; }
  if (cadre.dataset.vaisseau !== cle) return; // taille ou vaisseau changés entre-temps
  const { O } = outils(), scene = new THREE.Scene(), r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.setClearColor(0, 0); r.setPixelRatio(1); r.setSize(L, H, false);
  // Même caméra et mêmes lumières que l'image du fond.
  const cam = new THREE.PerspectiveCamera(34, 16 / 9, 1, 900); cam.position.set(0, 0, 120);
  const h = 2 * 80 * Math.tan(THREE.MathUtils.degToRad(17)), nef = O.vaisseau(modele);
  // Un faisceau de lumière ne se découpe pas sur fond transparent (il sortirait noir) : retiré.
  const faisceaux = []; nef.traverse((o) => { if (o.isMesh && o.material.blending === THREE.AdditiveBlending) faisceaux.push(o); });
  for (const o of faisceaux) o.removeFromParent();
  // Les cinq vaisseaux n'ont pas la même taille : ici, tous tiennent dans la même place.
  const t = new THREE.Box3().setFromObject(nef).getSize(new THREE.Vector3());
  nef.scale.setScalar(THREE.MathUtils.clamp(17 / Math.max(t.x, t.y, t.z), 0.55, 1.25));
  nef.rotation.set(0.62, -0.75, 0.3); nef.position.set(-0.08 * h * (16 / 9), -0.3 * h, 40); scene.add(nef);
  const cleL = new THREE.DirectionalLight(0xffa860, 7); cleL.position.set(60, 60, -10).add(nef.position); cleL.target = nef; cleL.castShadow = true;
  cleL.shadow.mapSize.set(2048, 2048); cleL.shadow.bias = -0.0008; cleL.shadow.normalBias = 0.05; Object.assign(cleL.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 200 });
  const froid = new THREE.DirectionalLight(0x5ab4d8, 3.2); froid.position.set(-70, 10, 40);
  const face = new THREE.DirectionalLight(0xffe8d0, 1.6); face.position.set(-10, 40, 100);
  scene.add(cleL, froid, face, new THREE.HemisphereLight(0xb08a78, 0x2a3a44, 1.2));
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0x141214, side: THREE.BackSide })));
  for (const [x, y, z, a, c] of [[6, 5, -5, 6, 0xffb070], [-7, 2, 4, 4, 0x6aa8c8]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(a, a), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3), side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p); }
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(s, 0.03).texture; pm.dispose();
  scene.traverse((o) => { if (o.isMesh && !o.material.isMeshBasicMaterial) { o.castShadow = true; o.receiveShadow = true; } });
  r.render(scene, cam);
  const c = document.createElement('canvas'); c.width = L; c.height = H; c.getContext('2d').drawImage(r.domElement, 0, 0);
  scene.environment.dispose(); cleL.shadow.map?.dispose(); r.dispose(); r.forceContextLoss();
  c.className = 'titre-vaisseau'; c.setAttribute('aria-hidden', 'true');
  cadre.querySelector('.titre-vaisseau')?.remove(); cadre.append(c);
}
