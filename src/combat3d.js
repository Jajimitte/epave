// Rendu du combat dans l'espace (E4), en couche du rendu 3D (rendu3d.js, r.ajouterCouche).
// Tout est construit en code, dans la charte (rien de cartoon) :
// - Rejetons et Sentinelles : une famille par secteur (data/especes.js), modèles, matières et
//   ondulations dans ennemis3d.js ; ici, leur place, leurs yeux et la lueur avant chaque tir.
// - Projectiles des Sentinelles : boules rouge orangé, lentes, avec une traîne : bien visibles.
// - Laser minier : rayon continu ambre depuis la tourelle dorsale, point d'impact qui grésille.
// - Roquettes et arc électrique : armes3d.js.
// - Bouclier : bulle froide autour du vaisseau, qui s'allume quand elle encaisse.
// - Impacts (étincelles), éclatement des ennemis (rouge pour la chair, ambre pour le métal),
//   chiffres de dégâts discrets, explosion du vaisseau à la chute.
// Performance : quelques maillages instanciés (un appel de dessin par sorte), pools fixes,
// rien de créé à chaque image.
//
// const c3 = creerCombat3D(rendu, combat, { secteur }) ; secteur() -> 1 à 4 ; c3.toucheBouclier(), c3.toucheCoque(),
// c3.impact(x, y, genre), c3.eclater(objet, genre), c3.chiffre(x, y, n, genre),
// c3.roquette(m) (départ d'un missile), c3.arc(points, n), c3.exploserVaisseau(x, y), c3.remettre() (nouvelle galaxie, vaisseau visible).

import { creerModelesEnnemis } from './ennemis3d.js';
import { creerArmes3D } from './armes3d.js';
import { creerLisibilite } from './lisibilite3d.js';
import { LISIBILITE, OBJETS } from '../data/rendu3d.js';
import { ESPECES, ESPECES_PAR_SECTEUR, PART_ETRANGERE } from '../data/especes.js';

const MAX_REJETONS = 72, MAX_SENTINELLES = 24, MAX_LUEURS = 460, MAX_ETINCELLES = 260, MAX_CHIFFRES = 24;

export function creerCombat3D(rendu, combat, { secteur = () => 1 } = {}) {
  const I = rendu.interne;
  const { THREE, scene, camMonde, objets3d: o, vaisseau, etiquettes } = I;

  // Ennemis : une famille par secteur (data/especes.js, ennemis3d.js), faite au premier regard.
  const modeles = creerModelesEnnemis(THREE, { scene });
  let secteurPret = 0;
  // La forme d'une bande : celle du secteur, parfois celle d'un secteur déjà traversé. Tirée du
  // nom de la bande : toute la bande se ressemble, et elle ne change pas au rechargement.
  function especeDe(en) {
    const n = Math.max(1, Math.min(ESPECES_PAR_SECTEUR.length, secteur()));
    let h = 7; const cle = String(en.groupe ?? en.id);
    for (let i = 0; i < cle.length; i++) h = (h * 31 + cle.charCodeAt(i)) % 9973;
    const k = n > 1 && (h % 100) / 100 < PART_ETRANGERE ? h % (n - 1) : n - 1;
    return ESPECES_PAR_SECTEUR[k];
  }

  // Lueurs : plans additifs tournés vers la caméra (yeux, projectiles, éclairs, impacts).
  const lueurs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: o.texGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), MAX_LUEURS);
  lueurs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lueurs.setColorAt(0, new THREE.Color(1, 1, 1));
  lueurs.instanceColor.setUsage(THREE.DynamicDrawUsage);
  lueurs.frustumCulled = false; lueurs.count = 0; lueurs.renderOrder = 44;
  scene.add(lueurs);
  // Laser : cœur fin et gaine plus large, additifs, étirés entre la tourelle et la cible.
  const geoBoite = new THREE.BoxGeometry(1, 1, 1);
  const laserCoeur = new THREE.Mesh(geoBoite, new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.6, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  const laserGaine = new THREE.Mesh(geoBoite, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.75, 0.25), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  for (const m of [laserCoeur, laserGaine]) { m.visible = false; m.frustumCulled = false; m.renderOrder = 43; scene.add(m); }
  // Bouclier : bulle aplatie, bord plus lumineux que le centre (couleur froide).
  const bulle = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    // Onde qui part du point touché (uDir, uOnde de 0 à 1).
    uniforms: { uA: { value: 0 }, uC: { value: new THREE.Color(0.32, 0.85, 1.35) }, uT: { value: 0 }, uDir: { value: new THREE.Vector3(1, 0, 0) }, uOnde: { value: 1 } },
    vertexShader: 'varying vec3 vN;varying vec3 vV;varying vec3 vP;void main(){vec4 w=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-w.xyz);vP=position;gl_Position=projectionMatrix*w;}',
    fragmentShader: 'uniform float uA;uniform vec3 uC;uniform float uT;uniform vec3 uDir;uniform float uOnde;varying vec3 vN;varying vec3 vV;varying vec3 vP;'
      // Un dôme net : liseré bleu, tache vive là où ça touche, et une onde qui en part.
      + 'void main(){float f=pow(1.-abs(dot(vN,vV)),2.6);float d=distance(normalize(vP),uDir);float o=1.-uOnde;'
      + 'float onde=exp(-pow((d-uOnde*2.)*5.,2.))*o;float tache=exp(-d*d*9.)*o;'
      + 'gl_FragColor=vec4(uC*(f*.55+onde*.75*(.35+f)+tache*.8+.03)*uA,1.);}',
  }));
  bulle.visible = false; bulle.renderOrder = 38; bulle.frustumCulled = false;
  scene.add(bulle);
  // Étincelles des impacts : points additifs, une seule géométrie.
  const posEt = new Float32Array(MAX_ETINCELLES * 3), colEt = new Float32Array(MAX_ETINCELLES * 3);
  const geoEt = new THREE.BufferGeometry();
  geoEt.setAttribute('position', new THREE.BufferAttribute(posEt, 3).setUsage(THREE.DynamicDrawUsage));
  geoEt.setAttribute('color', new THREE.BufferAttribute(colEt, 3).setUsage(THREE.DynamicDrawUsage));
  const etincelles = new THREE.Points(geoEt, new THREE.PointsMaterial({ size: 3, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  etincelles.frustumCulled = false; etincelles.renderOrder = 45;
  scene.add(etincelles);
  const etats = Array.from({ length: MAX_ETINCELLES }, () => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, vie: 0, r: 0, g: 0, b: 0 }));
  let prochaine = 0;
  // Éclairs brefs (impacts, éclatements, bouches de tir) : lueurs qui grandissent et s'éteignent.
  const eclairs = Array.from({ length: 24 }, () => ({ x: 0, y: 0, h: 0, age: 1, duree: 0.2, taille: 10, r: 1, g: 1, b: 1 }));
  let prochainEclair = 0;
  // Chiffres de dégâts (DOM, discrets) : petits nombres qui montent et s'effacent.
  const chiffres = [];
  for (let i = 0; i < MAX_CHIFFRES; i++) {
    const e = document.createElement('span'); e.className = 'degat-flottant'; e.hidden = true; etiquettes.appendChild(e);
    chiffres.push({ e, x: 0, y: 0, age: 1, dx: 0, genre: '' });
  }
  let prochainChiffre = 0;

  // --- Outils ------------------------------------------------------------------------------
  const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), pos = new THREE.Vector3(), ech = new THREE.Vector3(), col = new THREE.Color();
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
  function eclair(x, y, h, taille, duree, r, g, b) {
    const f = eclairs[prochainEclair]; prochainEclair = (prochainEclair + 1) % eclairs.length;
    f.x = x; f.y = y; f.h = h; f.taille = taille; f.duree = duree; f.age = 0; f.r = r; f.g = g; f.b = b;
  }
  let graine = 12345;
  const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  function gerbe(x, y, h, n, vitesse, vie, r, g, b) {
    for (let k = 0; k < n; k++) {
      const p = etats[prochaine]; prochaine = (prochaine + 1) % MAX_ETINCELLES;
      const a = alea() * Math.PI * 2, v = vitesse * (0.35 + alea() * 0.9);
      p.x = x; p.y = y; p.h = h; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.vh = (alea() - 0.2) * v * 0.5;
      p.vie = vie * (0.5 + alea() * 0.7); p.r = r; p.g = g; p.b = b;
    }
  }

  const armes3 = creerArmes3D(I, { lueur, eclair, gerbe, alea });
  const lisible = creerLisibilite(I, MAX_REJETONS + MAX_SENTINELLES + 1);

  // --- Une image -----------------------------------------------------------------------------
  let tBouclier = 0, tCoque = 0, vaisseauDetruit = false, vx = 0, vy = 0;
  // EG : direction du coup sur le bouclier : projectile ou ennemi le plus proche du vaisseau.
  function directionCoup() {
    let best = Infinity, dx = 1, dy = 0;
    for (const p of combat.projectiles) if (p.actif) { const d = (p.x - vx) ** 2 + (p.y - vy) ** 2; if (d < best) { best = d; dx = p.x - vx; dy = p.y - vy; } }
    if (best > 300 * 300) for (const en of combat.ennemis) { const d = (en.x - vx) ** 2 + (en.y - vy) ** 2; if (d < best) { best = d; dx = en.x - vx; dy = en.y - vy; } }
    bulle.material.uniforms.uDir.value.set(dx, 0.25 * Math.hypot(dx, dy), dy).normalize();
    bulle.material.uniforms.uOnde.value = 0;
  }
  const bouche = new THREE.Vector3();
  const cible3 = new THREE.Vector3(), dir = new THREE.Vector3(), axeX = new THREE.Vector3(1, 0, 0);
  function dessiner(sc, dt, t) {
    const z = I.zoom, e = I.echelle, v = sc.vaisseau;
    const demi = Math.max(I.largeur, I.hauteur) / z * 0.75 + 300;
    nLueurs = 0;
    modeles.temps(t);
    if (secteur() !== secteurPret) { secteurPret = secteur(); ESPECES_PAR_SECTEUR.slice(0, secteurPret).reverse().forEach(modeles.preparer); } // avant la première rencontre
    lisible.debut();
    if (!vaisseauDetruit && !sc.saut) lisible.unite(v.x, v.y, 8, OBJETS.vaisseau * e * 7, -1, 0);
    for (const en of combat.ennemis) {
      if (Math.abs(en.x - camMonde.x) > demi || Math.abs(en.y - camMonde.y) > demi) continue;
      const garde = en.type !== 'rejeton', agressif = en.etat === 'agressif';
      if (!en.espece) { en.espece = especeDe(en); en.eveil = 0; }
      en.eveil += ((agressif ? 1 : 0) - en.eveil) * Math.min(1, dt * 3);
      const L = modeles.lot(en.espece, garde ? 'garde' : 'essaim', garde ? MAX_SENTINELLES : MAX_REJETONS), R = L.reglages, oeil = L.espece.oeil;
      const k = R.taille * LISIBILITE.ennemis * e, h = garde ? en.h + Math.sin(t * 1.7 + en.ph) * 3 : en.h;
      if (garde) { eul.set(0, -en.angle + Math.sin(t * 0.9 + en.ph) * 0.05, Math.sin(t * 1.3 + en.ph) * 0.08); ech.set(k, k, k); } else {
        // Nage : légère ondulation (lacet et roulis) et pulsation du corps.
        const ond = Math.sin(t * 11 + en.ph * 5);
        eul.set(ond * 0.25, -en.angle + ond * 0.18, 0);
        ech.set(k * (1 + 0.05 * ond), k * (1 - 0.05 * ond), k);
      }
      quat.setFromEuler(eul);
      pos.set(en.x - camMonde.x, h, en.y - camMonde.y);
      mat4.compose(pos, quat, ech);
      if (!L.poser(mat4, (en.ph * 0.159) % 1, en.tFlash > 0 ? 0.35 : 0, en.eveil)) continue;
      lisible.unite(en.x, en.y, h, k * (garde ? 2.9 : 2.3), en.pv / en.pvMax, en.eveil);
      // Yeux (et, pour un garde, le point de tir : il s'allume avant le coup).
      const ca = Math.cos(en.angle) * k, sa = Math.sin(en.angle) * k, i = 0.5 + 0.6 * en.eveil;
      for (const [ox, oh, oz, ot] of R.yeux) lueur(en.x + ox * ca - oz * sa, en.y + ox * sa + oz * ca, h + oh * k, ot * k * 1.5, oeil[0] * i, oeil[1] * i, oeil[2] * i);
      if (R.tir) {
        const charge = agressif ? Math.max(0, 1 - en.tTir / 0.8) : 0, j = 0.35 + 0.5 * en.eveil + charge * 1.4 + (en.tTirFlash > 0 ? 1.4 : 0);
        lueur(en.x + R.tir[0] * ca, en.y + R.tir[0] * sa, h + R.tir[1] * k, (1.1 + charge) * k, oeil[0] * j, oeil[1] * j, oeil[2] * j);
      }
    }
    for (const L of modeles.lots.values()) L.finir(1.5 / (z * L.reglages.taille * LISIBILITE.ennemis * e));
    lisible.fin();

    // Projectiles : cœur clair, halo rouge orangé et traîne (deux lueurs plus petites derrière).
    for (const p of combat.projectiles) {
      if (!p.actif) continue;
      const pul = 1 + 0.15 * Math.sin(t * 22 + p.x * 0.01);
      const vn = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / vn, uy = p.vy / vn;
      lueur(p.x - ux * 34, p.y - uy * 34, 9, 26, 0.9, 0.1, 0.03);
      lueur(p.x - ux * 17, p.y - uy * 17, 9, 36, 1.4, 0.16, 0.05);
      lueur(p.x, p.y, 9, 62 * pul, 2.4, 0.26, 0.08);
      lueur(p.x, p.y, 9, 18, 3.5, 1.9, 1.3);
    }

    // Laser minier : de la tourelle à la cible.
    const L = combat.laser;
    const lc = L.actif ? L.cible : null;
    laserCoeur.visible = laserGaine.visible = Boolean(lc) && !vaisseauDetruit;
    // Bouche de la tourelle dorsale : le laser et l'arc en partent.
    vaisseau.updateMatrixWorld(true);
    const ud = vaisseau.userData;
    bouche.copy(ud.bouches[ud.bouches.length - 1]);
    ud.tourelle.localToWorld(bouche);
    armes3.dessiner(combat.missiles, bouche, dt, t);
    if (laserCoeur.visible) {
      cible3.set(lc.x + Math.sin(t * 0.05 + (lc.ph || 0)) * (lc.d || 0) * 4 - camMonde.x, lc.h ?? 0, lc.y - camMonde.y);
      dir.subVectors(cible3, bouche);
      const l = dir.length();
      dir.normalize();
      quat.setFromUnitVectors(axeX, dir);
      const gr = 1 + 0.25 * Math.sin(t * 47) + 0.15 * Math.sin(t * 83);
      for (const [m, ep] of [[laserCoeur, 1.6], [laserGaine, 5]]) {
        m.position.copy(bouche).addScaledVector(dir, l / 2);
        m.quaternion.copy(quat);
        m.scale.set(l, ep * gr / z * 1.1, ep * gr / z * 1.1);
      }
      const ix = cible3.x + camMonde.x, iy = cible3.z + camMonde.y;
      lueur(ix, iy, cible3.y + 2, (26 + 8 * gr) / z, 3, 2, 1);
      lueur(bouche.x + camMonde.x, bouche.z + camMonde.y, bouche.y, 14 / z, 3, 2.2, 1.2);
      if (alea() < dt * 30) gerbe(ix, iy, cible3.y, 1, 120, 0.35, 3, 1.8, 0.6);
    }

    // Bouclier : s'allume quand il encaisse, puis s'efface.
    tBouclier = Math.max(0, tBouclier - dt * 2.2);
    tCoque = Math.max(0, tCoque - dt * 3);
    vx = v.x; vy = v.y;
    bulle.visible = tBouclier > 0.01 && !vaisseauDetruit;
    if (bulle.visible) {
      bulle.material.uniforms.uOnde.value = Math.min(1, bulle.material.uniforms.uOnde.value + dt * 2.4);
      bulle.position.set(v.x - camMonde.x, 8, v.y - camMonde.y);
      const r = OBJETS.vaisseau * 7.2 * e;
      bulle.scale.set(r, r * 0.42, r);
      bulle.material.uniforms.uA.value = tBouclier;
      bulle.material.uniforms.uT.value = t;
    }

    // Éclairs et étincelles.
    for (const f of eclairs) {
      if (f.age >= 1) continue;
      f.age += dt / f.duree;
      if (f.age >= 1) continue;
      const a = 1 - f.age;
      lueur(f.x, f.y, f.h, f.taille * (0.6 + f.age * 0.8), f.r * a, f.g * a, f.b * a);
    }
    let n = 0;
    for (const p of etats) {
      if (p.vie <= 0) continue;
      p.vie -= dt;
      if (p.vie <= 0) continue;
      p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt;
      p.vx *= 1 - 2.5 * dt; p.vy *= 1 - 2.5 * dt; p.vh *= 1 - 2.5 * dt;
      const k = n * 3, a = Math.min(1, p.vie * 3);
      posEt[k] = p.x - camMonde.x; posEt[k + 1] = p.h; posEt[k + 2] = p.y - camMonde.y;
      colEt[k] = p.r * a; colEt[k + 1] = p.g * a; colEt[k + 2] = p.b * a;
      n++;
    }
    geoEt.setDrawRange(0, n);
    if (n) { geoEt.attributes.position.needsUpdate = true; geoEt.attributes.color.needsUpdate = true; }
    etincelles.visible = n > 0;
    etincelles.material.size = 3.5 * Math.min(2, I.dpr);

    lueurs.count = nLueurs;
    if (nLueurs) { lueurs.instanceMatrix.needsUpdate = true; lueurs.instanceColor.needsUpdate = true; }

    // Chiffres de dégâts.
    for (const c of chiffres) {
      if (c.age >= 1) continue;
      c.age += dt / 0.9;
      if (c.age >= 1) { c.e.hidden = true; continue; }
      const p = I.versEcran(c.x, c.y, 10);
      c.e.style.transform = `translate(${(p.x + c.dx).toFixed(1)}px, ${(p.y - 22 - c.age * 30).toFixed(1)}px) translate(-50%, -100%)`;
      c.e.style.opacity = String(Math.min(1, (1 - c.age) * 3));
    }
    if (vaisseauDetruit) vaisseau.visible = false;
  }
  rendu.ajouterCouche(dessiner);

  return {
    toucheBouclier() { tBouclier = 1; directionCoup(); },
    toucheCoque(x, y) { tCoque = 1; gerbe(x, y, 8, 10, 220, 0.5, 3.2, 1.2, 0.4); eclair(x, y, 10, 70, 0.22, 2.5, 0.7, 0.3); },
    // Départ d'un trait du canon : éclair à la bouche (rendu3d.js donne la place exacte).
    bouche(x, y, h) { eclair(x, y, h + 2, 44, 0.09, 1.1, 2, 2.6); },
    roquette(m) { armes3.depart(m); },
    arc(points, n) { armes3.decharge(points, n); },
    impact(x, y, genre) {
      if (genre === 'roquette') { armes3.eclater(x, y); return; }
      if (genre === 'ennemi' || genre === 'nid') { gerbe(x, y, 12, 7, 260, 0.3, 1.4, 2.4, 3.2); eclair(x, y, 14, 58, 0.14, 1.2, 2, 2.6); } else if (genre === 'rocher') eclair(x, y, 4, 18, 0.1, 2, 1.1, 0.5);
      else if (genre === 'projectile') { gerbe(x, y, 9, 12, 200, 0.45, 3, 0.9, 0.3); eclair(x, y, 10, 90, 0.25, 3, 0.9, 0.3); }
      // E6 : explosion d'une charge volatile (rouille vive), onde du bouclier (bleu pâle, large).
      else if (genre === 'explosion') { gerbe(x, y, 10, 16, 260, 0.5, 3, 1.3, 0.35); eclair(x, y, 12, 150, 0.3, 3, 1.2, 0.35); }
      else if (genre === 'onde') { gerbe(x, y, 8, 20, 420, 0.45, 0.9, 1.6, 3); eclair(x, y, 10, 230, 0.35, 1, 1.8, 3); }
    },
    // Éclatement d'un ennemi ou d'un nid (en plus de l'explosion ambre du rendu).
    eclater(obj, genre) {
      const teinte = obj.espece ? ESPECES[obj.espece].lueur : null; // le sang de sa famille
      const chair = genre === 'rejeton' || genre === 'nid';
      const n = genre === 'nid' ? 60 : genre === 'sentinelle' ? 26 : 18;
      gerbe(obj.x, obj.y, obj.h ?? 8, n, genre === 'nid' ? 320 : 220, 0.8, ...(chair ? teinte || [2.4, 0.25, 0.2] : [3, 1.6, 0.6]));
      eclair(obj.x, obj.y, (obj.h ?? 8) + 6, genre === 'nid' ? 240 : genre === 'sentinelle' ? 120 : 55, 0.3, ...(chair ? [1.9, 0.32, 0.16] : [2.4, 1.4, 0.55]));
      // EG : explosion en couches (effets3d.js) ; un nid détruit est un moment fort.
      I.effets?.explosion(obj.x, obj.y, obj.h ?? 8, genre === 'nid' ? 220 : genre === 'sentinelle' ? 120 : 100, genre === 'nid' ? 'nid' : chair ? 'chair' : 'feu');
      if (genre === 'nid') I.effets?.momentFort('nid');
    },
    // Les barres de vie disent le reste : un chiffre seulement pour la coque et un boss.
    chiffre(x, y, nombre, genre) {
      if (genre === 'ennemi' || genre === 'nid' || genre === 'bouclier') return;
      const c = chiffres[prochainChiffre]; prochainChiffre = (prochainChiffre + 1) % MAX_CHIFFRES;
      c.x = x; c.y = y; c.age = 0; c.dx = (alea() - 0.5) * 18;
      if (c.genre !== genre) { c.genre = genre; c.e.dataset.genre = genre; }
      c.e.textContent = genre === 'vaisseau' || genre === 'bouclier' ? `-${nombre}` : String(nombre);
      c.e.hidden = false;
    },
    exploserVaisseau(x, y) {
      for (let k = 0; k < 5; k++) {
        const a = k * 1.3, d = k ? 30 + k * 12 : 0;
        I.exploser({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, h: 8, s: 14 - k * 2, d: 0, ph: 0 }, null);
      }
      gerbe(x, y, 8, 90, 360, 1.4, 3.2, 1.4, 0.5);
      eclair(x, y, 12, 200, 0.6, 2.2, 1.1, 0.45);
      eclair(x, y, 12, 130, 1.1, 1.8, 0.45, 0.15);
      I.effets?.explosion(x, y, 10, 170, 'vaisseau');
      I.effets?.momentFort('vaisseau');
      vaisseauDetruit = true;
    },
    remettre() { armes3.effacer(); vaisseauDetruit = false; vaisseau.visible = true; tBouclier = 0; for (const c of chiffres) { c.age = 1; c.e.hidden = true; } },
  };
}
