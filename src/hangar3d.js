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
//   choisi } (essais).
// - hangarSurPlan(cadre, plan, { vue, badges }) -> { allumer, armes, choisir, entrer, sortir } :
//   double un plan 2D (planVaisseau.js) ; tout ce qu'on lui dit va aux deux. entrer() charge
//   la 3D et la monte dans le cadre (cadre.dataset.vue = '3d', le plan est alors caché),
//   sortir() l'arrête. Sans 3D, cadre.dataset.vue = '2d' et le plan reste.
//
// Mise en scène : sol de plaques d'acier, plateforme ronde à bandes rouille, berceau sous la
// quille, bornes lumineuses ; parois à nervures, rampes de lampes ambrées, baie vitrée sur
// l'espace ; lumière principale chaude (ombres), contre-jour froid, reflets d'un
// environnement de studio. Au Chantier, le vaisseau tourne lentement (pas si le système
// demande moins d'animations ; en préparation, il reste face aux pastilles) ; on le fait
// pivoter en glissant,
// la molette rapproche. Rien n'est créé à chaque image ; les ombres ne sont recalculées
// qu'au changement d'armes ; si l'affichage peine, l'allègement automatique de l'exploration
// (fluidite.js) baisse la définition puis coupe les ombres (CRANS).

import { creerObjets } from './objets3d.js';
import { horloge } from './horloge.js';
import { creerFluidite } from './fluidite.js';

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

function webgl() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

let promesse = null;
export function chargerHangar() {
  if (!promesse) {
    promesse = (async () => {
      if (!webgl()) throw new Error('webgl');
      const [THREE, { RoomEnvironment }] = await Promise.all([
        import('three'),
        import('three/addons/environments/RoomEnvironment.js'),
      ]);
      return construire(THREE, RoomEnvironment);
    })();
    promesse.catch(() => { promesse = null; });
  }
  return promesse;
}

export function hangarSurPlan(cadre, plan, { vue = 'chantier', badges = [] } = {}) {
  cadre.classList.add('hangar-cadre');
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
    entrer() {
      actif = true;
      chargerHangar().then((x) => {
        if (!actif) return;
        h = x;
        h.monter(cadre, { vue, badges });
        h.armes(etat.armes);
        h.choisir(etat.choisi);
        if (etat.piece) h.allumer(etat.piece);
        cadre.dataset.vue = '3d';
      }, () => { cadre.dataset.vue = '2d'; });
    },
    sortir() {
      actif = false;
      h?.demonter(cadre);
    },
  };
}

// Texture de canvas (sRGB, répétée).
function texture(THREE, taille, dessin, repeter = 1) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = taille;
  dessin(cv.getContext('2d'), taille);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeter, repeter);
  t.anisotropy = 8;
  return t;
}

function construire(THREE, RoomEnvironment) {
  const canvas = document.createElement('canvas');
  canvas.className = 'hangar-canvas';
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
  const contre = new THREE.DirectionalLight(0x9cc4ff, 1.6);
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

  // Sans fusion des pièces : les canons des ailes restent des maillages à part, qu'on peut
  // cacher pour montrer une autre arme.
  const objets = creerObjets(THREE, { segments: 1, fusion: null });
  const objetsHalo = objets.glow;

  // --- Hangar -----------------------------------------------------------------------------
  const texSol = texture(THREE, 512, (g, t) => {
    g.fillStyle = '#161b20'; g.fillRect(0, 0, t, t);
    const n = 4, c = t / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 22 + ((x * 7 + y * 13) % 5) * 3;
      g.fillStyle = `rgb(${v},${v + 4},${v + 8})`; g.fillRect(x * c + 2, y * c + 2, c - 4, c - 4);
      g.fillStyle = 'rgba(255,255,255,.04)';
      for (let k = 0; k < 6; k++) g.fillRect(x * c + 10 + k * 18, y * c + 10, 6, c - 20);
      g.fillStyle = '#3a434b';
      for (const [a, b] of [[8, 8], [c - 10, 8], [8, c - 10], [c - 10, c - 10]]) g.fillRect(x * c + a, y * c + b, 3, 3);
    }
    g.strokeStyle = '#05070a'; g.lineWidth = 3;
    for (let k = 0; k <= t; k += c) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, t); g.moveTo(0, k); g.lineTo(t, k); g.stroke(); }
  }, 14);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ map: texSol, metalness: 0.55, roughness: 0.62, envMapIntensity: 0.35 }));
  sol.rotation.x = -Math.PI / 2;
  sol.receiveShadow = true;
  scene.add(sol);

  // Plateforme : disque d'acier, couronne à bandes rouille, anneau de lampes ambrées.
  const texBandes = texture(THREE, 256, (g, t) => {
    g.fillStyle = '#14100c'; g.fillRect(0, 0, t, t);
    g.fillStyle = '#c8642c';
    for (let k = -t; k < t * 2; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 16, 0); g.lineTo(k + 16 + t, t); g.lineTo(k + t, t); g.fill(); }
  });
  texBandes.repeat.set(24, 1);
  const disque = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 9.6, 0.24, 64),
    new THREE.MeshStandardMaterial({ color: 0x1d2329, metalness: 0.7, roughness: 0.5, envMapIntensity: 0.22 }));
  disque.position.y = 0.12;
  disque.receiveShadow = true;
  scene.add(disque);
  const couronne = new THREE.Mesh(new THREE.RingGeometry(9.6, 10.8, 96, 1),
    new THREE.MeshStandardMaterial({ map: texBandes, metalness: 0.3, roughness: 0.6 }));
  couronne.rotation.x = -Math.PI / 2;
  couronne.position.y = 0.03;
  couronne.receiveShadow = true;
  scene.add(couronne);
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(9.45, 0.07, 6, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.0, 0.35) }));
  anneau.rotation.x = Math.PI / 2;
  anneau.position.y = 0.26;
  scene.add(anneau);
  for (let k = 0; k < 4; k++) { // repères en croix sur le disque
    const r = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.02, 0.18), new THREE.MeshBasicMaterial({ color: 0x8a4220 }));
    const a = (k * Math.PI) / 2;
    r.position.set(Math.cos(a) * 7.6, 0.25, Math.sin(a) * 7.6);
    r.rotation.y = -a;
    scene.add(r);
  }

  // Berceau et pinces d'amarrage.
  const acier = new THREE.MeshStandardMaterial({ color: 0x39424a, metalness: 0.8, roughness: 0.4, envMapIntensity: 0.7 });
  const sombre = new THREE.MeshStandardMaterial({ color: 0x1b2025, metalness: 0.7, roughness: 0.5 });
  const rouille = new THREE.MeshStandardMaterial({ color: 0xc8642c, metalness: 0.35, roughness: 0.5 });
  const piece = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  // Berceau sous la quille : socle, colonne, sabot.
  piece(new THREE.CylinderGeometry(1.5, 2.1, 0.5, 24), sombre, -0.6, 0.49, 0);
  piece(new THREE.CylinderGeometry(0.55, 0.8, 1.4, 16), acier, -0.6, 1.2, 0);
  piece(new THREE.BoxGeometry(4.6, 0.3, 1.1), rouille, -0.2, 1.75, 0);
  // Bornes lumineuses aux quatre coins de la plateforme.
  const lampeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.6, 0.7) });
  for (let k = 0; k < 4; k++) {
    const an = Math.PI / 4 + (k * Math.PI) / 2;
    const x = Math.cos(an) * 11.6, z = Math.sin(an) * 11.6;
    piece(new THREE.BoxGeometry(0.9, 1.6, 0.9), acier, x, 0.8, z);
    piece(new THREE.BoxGeometry(0.94, 0.25, 0.94), rouille, x, 1.2, z);
    const l = piece(new THREE.BoxGeometry(0.6, 0.14, 0.6), lampeMat, x, 1.66, z);
    l.castShadow = false;
    const h = objetsHalo(0xffb347, 2.4, 0.55);
    h.position.set(x, 1.9, z);
    scene.add(h);
  }

  // Parois du hangar : cylindre vu de l'intérieur, nervures, rampe de lampes ambrées,
  // bandes de danger au pied, grande baie vitrée sur l'espace.
  const PAROI = { l: 2048, h: 512 };
  const dessinParoi = (lampes) => (g) => {
    g.fillStyle = lampes ? '#000' : '#14191e';
    g.fillRect(0, 0, PAROI.l, PAROI.h);
    const pas = PAROI.l / 8;
    for (let k = 0; k < 8; k++) {
      const x = k * pas;
      if (!lampes) {
        for (let r = 0; r < 4; r++) {
          const v = 24 + ((k * 3 + r * 5) % 4) * 4;
          g.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
          g.fillRect(x + 14, 40 + r * 100, pas - 28, 92);
        }
        g.fillStyle = '#0a0d10'; g.fillRect(x, 0, 14, PAROI.h);       // nervure
        g.fillStyle = '#2c343b'; g.fillRect(x + 14, 0, 4, PAROI.h);
      }
      // Rampe de lampes horizontale.
      g.fillStyle = lampes ? '#ffb347' : '#3a2a18';
      g.fillRect(x + 30, 150, pas - 60, 8);
      // Petits feux de position verts.
      g.fillStyle = lampes ? '#62e36c' : '#1c3320';
      g.fillRect(x + pas / 2 - 4, 60, 8, 8);
    }
    // Baie vitrée sur deux panneaux (l'espace et ses étoiles).
    const bx = pas * 3 + 20, bl = pas * 2 - 40, by = 200, bh = 210;
    g.fillStyle = lampes ? '#000' : '#05070a';
    g.fillRect(bx, by, bl, bh);
    if (lampes) {
      let graine = 7;
      const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
      for (let k = 0; k < 140; k++) {
        const c = 120 + alea() * 135 | 0;
        g.fillStyle = `rgb(${c},${c},${Math.min(255, c + 30)})`;
        const t = alea() < 0.1 ? 3 : 1.5;
        g.fillRect(bx + alea() * bl, by + alea() * bh, t, t);
      }
      const neb = g.createRadialGradient(bx + bl * 0.65, by + bh * 0.4, 5, bx + bl * 0.65, by + bh * 0.4, bh);
      neb.addColorStop(0, 'rgba(200,100,44,.35)'); neb.addColorStop(1, 'rgba(200,100,44,0)');
      g.fillStyle = neb; g.fillRect(bx, by, bl, bh);
    } else {
      g.strokeStyle = '#2c343b'; g.lineWidth = 10; g.strokeRect(bx, by, bl, bh);
      g.fillStyle = '#2c343b';
      for (let k = 1; k < 4; k++) g.fillRect(bx + (bl * k) / 4 - 3, by, 6, bh);
    }
    // Bandes de danger au pied.
    g.save(); g.beginPath(); g.rect(0, PAROI.h - 46, PAROI.l, 46); g.clip();
    g.fillStyle = lampes ? '#000' : '#14100c'; g.fillRect(0, PAROI.h - 46, PAROI.l, 46);
    g.fillStyle = lampes ? '#000' : '#8a4220';
    for (let k = 0; k < PAROI.l + 60; k += 48) { g.beginPath(); g.moveTo(k, PAROI.h); g.lineTo(k + 24, PAROI.h); g.lineTo(k + 70, PAROI.h - 46); g.lineTo(k + 46, PAROI.h - 46); g.fill(); }
    g.restore();
  };
  const texParoi = (lampes) => {
    const cv = document.createElement('canvas');
    cv.width = PAROI.l; cv.height = PAROI.h;
    const g = cv.getContext('2d');
    dessinParoi(lampes)(g);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.anisotropy = 4;
    return t;
  };
  const paroi = new THREE.Mesh(new THREE.CylinderGeometry(33, 33, 18, 96, 1, true),
    new THREE.MeshStandardMaterial({ map: texParoi(false), emissiveMap: texParoi(true), emissive: 0xffffff, emissiveIntensity: 1.4,
      metalness: 0.6, roughness: 0.7, envMapIntensity: 0.25, side: THREE.BackSide }));
  paroi.position.y = 9;
  scene.add(paroi);
  // Plafond sombre et poutres.
  const plafond = new THREE.Mesh(new THREE.CircleGeometry(33, 64), new THREE.MeshStandardMaterial({ color: 0x0b0e11, roughness: 0.9, metalness: 0.3 }));
  plafond.rotation.x = Math.PI / 2;
  plafond.position.y = 18;
  scene.add(plafond);
  for (let k = 0; k < 3; k++) {
    const poutre = new THREE.Mesh(new THREE.BoxGeometry(66, 0.9, 0.7), sombre);
    poutre.position.y = 17.4;
    poutre.rotation.y = (k * Math.PI) / 3;
    scene.add(poutre);
  }

  // --- Vaisseau ---------------------------------------------------------------------------
  const vaisseau = objets.vaisseau();
  vaisseau.position.y = 2.75;
  scene.add(vaisseau);
  const corps = vaisseau.userData.corps;
  const coqueMats = new Set();
  const tuyeres = [];
  vaisseau.traverse((o) => {
    if (!o.isMesh) return;
    // Tuyères : au repos dans le hangar, elles rougeoient à peine (pleine poussée quand on
    // désigne les moteurs).
    if (o.material.isMeshBasicMaterial && o.material.color.r > 3.5 && o.geometry.type === 'CircleGeometry') {
      o.material = o.material.clone();
      tuyeres.push(o.material);
    }
    o.castShadow = true;
    o.receiveShadow = true;
    if (o.material.isMeshStandardMaterial) {
      o.material.envMapIntensity = 0.9;
      if (o.material.map) coqueMats.add(o.material); // plaques de la coque
    }
  });

  // Armes des deux emplacements (emplacement 1 : aile gauche, z < 0).
  const COTES = [-1, 1];
  const canons = COTES.map((s) => corps.children.filter((c) => c.isMesh && Math.abs(c.position.z - s * 3.6) < 0.01 && Math.abs(c.position.y + 0.35) < 0.01));
  const laserVert = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 3, 0.9) });
  const jaune = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.1, 0.8) });
  const cyl = (r, l, mat, x, n = 12) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, n), mat);
    c.rotation.z = Math.PI / 2; c.position.x = x; c.castShadow = true;
    return c;
  };
  const boite = (w, h, d, mat, x, y = 0, z = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set(x, y, z); b.castShadow = true;
    return b;
  };
  function modeleArme(id) {
    const g = new THREE.Group();
    if (id === 'laser') {
      g.add(boite(1.5, 0.55, 0.65, acier, -0.5));
      g.add(cyl(0.13, 3.6, sombre, 1.6));
      for (const x of [0.5, 1.0, 1.5]) g.add(cyl(0.24, 0.12, rouille, x, 14));
      g.add(cyl(0.2, 0.4, laserVert, 3.5));
      const halo = objets.glow(0x62e36c, 1.6, 0.9); halo.position.x = 3.7; g.add(halo);
    } else if (id === 'roquettes') {
      g.add(boite(2.4, 0.8, 0.9, acier, 0.4));
      for (const [y, z] of [[0.18, 0.2], [0.18, -0.2], [-0.18, 0.2], [-0.18, -0.2]]) {
        const t = cyl(0.12, 0.2, rouille, 1.62); t.position.y = y; t.position.z = z; g.add(t);
      }
    } else if (id === 'arc') {
      g.add(boite(1.3, 0.55, 0.6, acier, -0.5));
      for (const x of [0.4, 0.9, 1.4, 1.9]) g.add(cyl(0.26, 0.1, jaune, x, 14));
      g.add(cyl(0.08, 2.2, sombre, 1.2));
      const halo = objets.glow(0xffd99a, 1.4, 0.8); halo.position.x = 2.4; g.add(halo);
    } else {
      g.add(boite(0.9, 0.3, 0.45, sombre, -0.5)); // support vide
    }
    return g;
  }
  const montures = COTES.map((s) => {
    const g = new THREE.Group();
    g.position.set(0, -0.35, s * 3.6);
    corps.add(g);
    return g;
  });
  const modeles = new Map(); // `${id}:${k}` -> Group
  let armesActuelles = [null, null];
  function armes(liste) {
    armesActuelles = [liste[0] ?? null, liste[1] ?? null];
    renderer.shadowMap.needsUpdate = true;
    montures.forEach((m, k) => {
      const id = armesActuelles[k];
      for (const c of canons[k]) c.visible = id === 'canon';
      for (const enfant of [...m.children]) m.remove(enfant);
      if (id === 'canon') return;
      const cle = `${id}:${k}`;
      if (!modeles.has(cle)) modeles.set(cle, modeleArme(id));
      m.add(modeles.get(cle));
    });
  }

  // --- Surlignage des modules et des emplacements -------------------------------------------
  const vert = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 0.6), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const vertDoux = new THREE.MeshBasicMaterial({ color: 0x62e36c, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const repere = (r, x, y, z, axe = 'y') => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 48), vert);
    if (axe === 'y') t.rotation.x = Math.PI / 2; else if (axe === 'x') t.rotation.y = Math.PI / 2;
    t.position.set(x, y, z);
    return t;
  };
  const groupes = {};
  const marque = (id, ...objs) => {
    const g = new THREE.Group();
    g.add(...objs);
    g.visible = false;
    corps.add(g);
    groupes[id] = g;
  };
  marque('moteurs', repere(1.35, -3.2, 0.15, -2.5, 'x'), repere(1.35, -3.2, 0.15, 2.5, 'x'), repere(1.35, -4.6, 0.15, -2.5, 'x'), repere(1.35, -4.6, 0.15, 2.5, 'x'));
  marque('radar', repere(0.7, -4, 2.25, -0.55), repere(1.2, -4, 2.25, -0.55));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, 7, 32, 1, true), vertDoux);
  cone.rotation.z = Math.PI / 2;
  cone.position.set(10.4, 0, 0);
  marque('scanner', cone, repere(0.9, 7.1, 0, 0, 'x'));
  marque('soute', repere(1.1, -0.6, 0.95, -1.55), repere(1.1, -0.6, 0.95, 1.55), repere(1.6, 0.3, -1.0, 0));
  const bulle = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float uT; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1. - abs(dot(vN, vV)), 2.6); float b = .55 + .45 * sin(uT * 2.4); gl_FragColor = vec4(vec3(.38,.89,.42) * (f * 1.6 * b + .03), 1.); }',
  }));
  bulle.scale.set(8.6, 3.4, 7.6);
  bulle.position.x = 0.6;
  marque('bouclier', bulle);
  const choixArme = COTES.map((s) => repere(1.0, 1.0, -0.35, s * 3.6, 'x'));
  for (const c of choixArme) { c.scale.set(1, 1, 1); c.visible = false; corps.add(c); }

  let pieceActive = null;
  let choisi = null;
  function allumer(p) {
    pieceActive = p;
    for (const [id, g] of Object.entries(groupes)) g.visible = id === p;
    for (const m of coqueMats) { m.emissive.setHex(p === 'coque' ? 0x2fae3a : 0x000000); m.emissiveIntensity = p === 'coque' ? 0.35 : 1; }
    viser(p ? VUES[p] : VUES[vue]);
  }
  function choisir(i) {
    choisi = i;
    choixArme.forEach((c, k) => { c.visible = k === i; });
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
  const bouts = COTES.map((s) => new THREE.Vector3(1.2, -0.35, s * 3.6));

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
    vaisseau.position.y = 2.75 + (ma || vue !== 'chantier' ? 0 : Math.sin(temps * 1.1) * 0.06);
    const plein = pieceActive === 'moteurs';
    puissance += ((plein ? 1 : 0) - puissance) * (1 - Math.exp(-dt * 2.5));
    for (const f of vaisseau.userData.moteurs) {
      f.material.opacity = (0.2 + 0.4 * puissance) + (ma ? 0 : Math.sin(temps * 9 + f.position.z) * 0.05);
      const t = 2.2 + 1.6 * puissance;
      f.scale.set(t, t, 1);
    }
    for (const m of tuyeres) m.color.setRGB(1.2 + 1.6 * puissance, 0.55 + 1.0 * puissance, 0.25 + 0.45 * puissance);
    for (const f of vaisseau.userData.feux) f.sprite.material.opacity = f.rythme ? (temps % 2.2 < 0.12 ? 1 : 0) : f.base * (0.7 + 0.3 * Math.sin(temps * 2));
    const pulse = 0.55 + 0.45 * Math.sin(temps * 3);
    vert.opacity = 0.45 + 0.5 * pulse;
    bulle.material.uniforms.uT.value = temps;
    lueurSol.intensity = pieceActive ? 18 * pulse : 0;
    renderer.render(scene, camera);
    images++;
    calcul += (performance.now() - t0 - calcul) * 0.1;
    // Badges des emplacements (préparation).
    for (let i = 0; i < badges.length; i++) {
      proj.copy(bouts[i]);
      corps.localToWorld(proj);
      proj.project(camera);
      const t = `translate(${Math.round(((proj.x + 1) / 2) * largeur)}px, ${Math.round(((1 - proj.y) / 2) * hauteur)}px) translate(-50%, -50%)`;
      if (badges[i].style.transform !== t) badges[i].style.transform = t;
    }
  }

  armes(['canon', null]);
  return {
    canvas,
    get etat() { return { images, calcul, cran, densite: renderer.getPixelRatio(), vue, piece: pieceActive, armes: [...armesActuelles], choisi }; },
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
  };
}
