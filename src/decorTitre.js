// Décor de l'écran titre (refonte visuelle, 24 déc.) : un croiseur mort devant Arkhal, et le petit
// vaisseau du joueur qui l'éclaire. Photographié une fois à la taille de l'écran, puis rapproché tout
// doucement par le CSS (css/cadres.css, .titre-epave) : rien n'est recalculé à chaque image.
// Chargé quand le navigateur est libre (titre.js) ; PC seulement, sinon l'écran reste comme avant.
//
// poserDecor(ecran, modele) : modele = vaisseau piloté. Refait si la taille ou le vaisseau change.

import * as THREE from 'three';
import { outils } from './forgeConsole.js';
import { studioDisponible } from './studio3d.js';

export function poserDecor(ecran, modele = 'canonniere') {
  const L = ecran.clientWidth, H = ecran.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  if (!L || L < 1181 || H < 600 || !studioDisponible()) return;
  const cle = `${L}x${H}x${dpr}|${modele}`;
  if (ecran.dataset.decor === cle) return;
  ecran.dataset.decor = cle;
  const { O } = outils(), scene = new THREE.Scene(), r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.setClearColor(0, 0); r.setPixelRatio(1); r.setSize(Math.round(L * dpr), Math.round(H * dpr), false);
  const cam = new THREE.PerspectiveCamera(32, L / H, 1, 600); cam.position.set(0, 0, 120);
  // Position à l'écran (fractions de la largeur et de la hauteur) à une profondeur donnée.
  const ici = (fx, fy, z) => { const h = 2 * (120 - z) * Math.tan(THREE.MathUtils.degToRad(16)), l = (h * L) / H; return new THREE.Vector3((fx - 0.5) * l, (0.5 - fy) * h, z); };

  const epave = O.poi('epave', 3); epave.rotation.set(0.42, 2.62, 0.16, 'XYZ'); epave.position.copy(ici(0.825, 0.72, 0)); epave.scale.setScalar(0.86); scene.add(epave);
  const nef = O.vaisseau(modele); nef.scale.setScalar(0.42); nef.position.copy(ici(0.485, 0.885, 26)); nef.rotation.set(0.35, 0.5, 0.1); scene.add(nef);
  const cible = epave.position.clone().add(new THREE.Vector3(-3, -1, 6));
  const phare = new THREE.SpotLight(0xffe2b0, 5200, 160, 0.2, 0.7, 1.6); phare.position.copy(nef.position).add(new THREE.Vector3(2, 1, 0)); phare.target.position.copy(cible); scene.add(phare, phare.target);

  // Arkhal, derrière en haut à droite, découpe la coque ; le reste est presque noir.
  const arkhal = new THREE.DirectionalLight(0xff8a48, 6.5); arkhal.position.copy(ici(0.93, 0.02, -60)); arkhal.target.position.copy(epave.position); arkhal.castShadow = true;
  arkhal.shadow.mapSize.set(2048, 2048); arkhal.shadow.normalBias = 0.1; arkhal.shadow.bias = -0.001; Object.assign(arkhal.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 260 });
  const froid = new THREE.DirectionalLight(0x7f9fd8, 0.75); froid.position.set(-60, 40, 80);
  scene.add(arkhal, arkhal.target, froid, new THREE.HemisphereLight(0x5a4a50, 0x120c0a, 0.7));
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0x0c0d10, side: THREE.BackSide })));
  for (const [x, y, z, a, c] of [[6, 5, -5, 5, 0xff8a40], [-7, 2, 4, 3, 0x51688c]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(a, a), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p); }
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(s, 0.03).texture; pm.dispose();
  scene.traverse((o) => { if (o.isMesh && !o.material.isMeshBasicMaterial) { o.castShadow = true; o.receiveShadow = true; } });
  r.render(scene, cam);
  const c = document.createElement('canvas'); c.width = r.domElement.width; c.height = r.domElement.height;
  const x = c.getContext('2d');
  // Le faisceau, derrière la coque : un cône de poussière, du nez du vaisseau à la plaie.
  const ec = (v) => { const p = v.clone().project(cam); return [((p.x + 1) / 2) * c.width, ((1 - p.y) / 2) * c.height]; };
  x.drawImage(r.domElement, 0, 0);
  const [ax, ay] = ec(phare.position), [bx, by] = ec(cible), d = Math.hypot(bx - ax, by - ay), g = x.createLinearGradient(ax, ay, bx, by);
  g.addColorStop(0, 'rgba(255,226,176,.34)'); g.addColorStop(0.5, 'rgba(255,214,160,.1)'); g.addColorStop(1, 'rgba(255,214,160,0)');
  x.globalCompositeOperation = 'lighter'; x.filter = `blur(${Math.round(5 * dpr)}px)`; x.fillStyle = g; x.beginPath(); const nx = -(by - ay) / d, ny = (bx - ax) / d, e = d * 0.17; x.moveTo(ax, ay); x.lineTo(bx + nx * e, by + ny * e); x.lineTo(bx - nx * e, by - ny * e); x.fill();
  scene.environment.dispose(); arkhal.shadow.map?.dispose(); r.dispose(); r.forceContextLoss();
  c.className = 'titre-epave'; c.setAttribute('aria-hidden', 'true');
  ecran.querySelector('.titre-epave')?.remove(); ecran.prepend(c);
}
