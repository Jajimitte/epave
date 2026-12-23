// Rendu du rayon tracteur (étape RT), en couche du rendu 3D (rendu3d.js, r.ajouterCouche) :
// - débris : plaques tordues qui tournent lentement, avec un petit reflet pour les repérer ;
// - rayon : gaine froide et cœur clair, étirés du vaisseau au débris (fin) ou à l'épave
//   (large, avec des anneaux qui remontent vers le vaisseau) ;
// - faisceau du Phare : colonne de lumière ambre où l'épave est attendue, qui grossit quand
//   elle s'y élève ; feu à sa couleur sur une épave légendaire.
// Pools fixes, rien de créé par image. scene : src/tracteurExpedition.js (t.scene).
//
// creerTracteur3D(rendu, scene)

import { couleurHex } from './tracteur.js';

const H_EPAVE = -135; // hauteur du milieu d'une épave légendaire (sous le plan du vaisseau)
const MAX_DEBRIS = 48, MAX_LUEURS = 64, ANNEAUX = 5;

export function creerTracteur3D(rendu, scene) {
  const I = rendu.interne;
  const { THREE, scene: monde, camMonde, objets3d: o } = I;

  // Débris : trois plaques et un tube, fondus en une pièce (environ 3 unités de large).
  const geoDebris = (() => {
    const l = [];
    const plaque = (w, h, d, x, y, z, rx, rz) => { const b = new THREE.BoxGeometry(w, h, d).toNonIndexed(); b.deleteAttribute('uv'); b.rotateX(rx); b.rotateZ(rz); b.translate(x, y, z); l.push(b); };
    plaque(3, 0.22, 1.7, 0, 0, 0, 0.12, 0.08);
    plaque(1.5, 0.2, 1.2, 1.5, 0.45, 0.3, -0.5, 0.75);
    plaque(1.1, 0.7, 0.5, -0.9, 0.4, -0.35, 0.3, -0.2);
    const t = new THREE.CylinderGeometry(0.13, 0.13, 3.4, 6).toNonIndexed(); t.deleteAttribute('uv'); t.rotateZ(1.25); t.translate(-0.4, 0.1, 0.75); l.push(t);
    return I.fusion(l, false);
  })();
  const debris = new THREE.InstancedMesh(geoDebris, new THREE.MeshStandardMaterial({ color: 0xb9a893, metalness: 0.55, roughness: 0.6, emissive: 0x3a2208, emissiveIntensity: 0.5 }), MAX_DEBRIS);
  debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  debris.frustumCulled = false; debris.count = 0; debris.renderOrder = 20;
  monde.add(debris);

  const lueurs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: o.texGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), MAX_LUEURS);
  lueurs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lueurs.setColorAt(0, new THREE.Color(1, 1, 1));
  lueurs.instanceColor.setUsage(THREE.DynamicDrawUsage);
  lueurs.frustumCulled = false; lueurs.count = 0; lueurs.renderOrder = 44;
  monde.add(lueurs);

  // Rayons : [cœur, gaine] pour chaque débris tenu, puis pour l'épave.
  const geoBoite = new THREE.BoxGeometry(1, 1, 1);
  const additif = (r, g, b, a) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false });
  const matCoeur = additif(1.5, 3.2, 3.6, 0.9), matGaine = additif(0.25, 0.9, 1.2, 0.35);
  const rayons = Array.from({ length: scene.tenus.length + 1 }, () => {
    const r = [new THREE.Mesh(geoBoite, matCoeur), new THREE.Mesh(geoBoite, matGaine)];
    for (const m of r) { m.visible = false; m.frustumCulled = false; m.renderOrder = 43; monde.add(m); }
    return r;
  });
  // Colonne du Phare : cylindre ouvert, lumineux en bas et sur les bords, qui s'efface en haut.
  const uCol = { uA: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(1, 0.72, 0.38) } };
  const colonne = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: uCol,
    vertexShader: 'varying vec3 vN;varying vec3 vV;varying vec2 vU;void main(){vec4 w=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-w.xyz);vU=uv;gl_Position=projectionMatrix*w;}',
    fragmentShader: 'uniform float uA;uniform float uT;uniform vec3 uC;varying vec3 vN;varying vec3 vV;varying vec2 vU;void main(){'
      + 'float f=abs(dot(normalize(vN),normalize(vV)));float h=pow(1.-vU.y,1.6)*smoothstep(0.,.16,vU.y);'
      + 'float s=.75+.25*sin(vU.y*40.-uT*3.)*sin(vU.x*50.+uT*.6);gl_FragColor=vec4(uC*(.18+.5*pow(f,1.5))*h*s*uA,1.);}',
  }));
  colonne.visible = false; colonne.frustumCulled = false; colonne.renderOrder = 42;
  monde.add(colonne);

  const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), pos = new THREE.Vector3(), ech = new THREE.Vector3(), col = new THREE.Color();
  const depart = new THREE.Vector3(), arrivee = new THREE.Vector3(), dir = new THREE.Vector3(), axeX = new THREE.Vector3(1, 0, 0);
  const quatLueur = new THREE.Quaternion().setFromEuler(new THREE.Euler(-I.elevation, 0, 0));
  let nD = 0, nL = 0;
  function lueur(x, y, h, taille, r, g, b) {
    if (nL >= MAX_LUEURS) return;
    mat4.compose(pos.set(x - camMonde.x, h, y - camMonde.y), quatLueur, ech.set(taille, taille, 1));
    lueurs.setMatrixAt(nL, mat4);
    lueurs.setColorAt(nL++, col.setRGB(r, g, b));
  }
  function plaque(d, x, y, h, k, t) {
    if (nD >= MAX_DEBRIS) return;
    quat.setFromEuler(eul.set(d.rot + t * 0.31, d.rot * 1.7 + t * 0.42, t * 0.17));
    const s = 9.5 * d.taille * k;
    mat4.compose(pos.set(x - camMonde.x, h, y - camMonde.y), quat, ech.set(s, s, s));
    debris.setMatrixAt(nD++, mat4);
  }
  function rayon(r, x, y, h, large, z, t) {
    arrivee.set(x - camMonde.x, h, y - camMonde.y);
    dir.subVectors(arrivee, depart);
    const l = Math.max(1, dir.length());
    dir.divideScalar(l);
    quat.setFromUnitVectors(axeX, dir);
    const gr = 1 + 0.12 * Math.sin(t * 23) + 0.08 * Math.sin(t * 41);
    for (let k = 0; k < 2; k++) {
      const m = r[k], e = (k ? large * 4 : large) * gr / z;
      m.visible = true;
      m.position.copy(depart).addScaledVector(dir, l / 2);
      m.quaternion.copy(quat);
      m.scale.set(l, e, e);
    }
    return l;
  }

  function dessiner(sc, dt, t) {
    const z = I.zoom, e = I.echelle, v = sc.vaisseau;
    const demi = Math.max(I.largeur, I.hauteur) / z * 0.75 + 200;
    nD = 0; nL = 0;
    for (const r of rayons) r[0].visible = r[1].visible = false;
    depart.set(v.x - camMonde.x, 2, v.y - camMonde.y);
    for (const d of scene.debris) {
      if (d.pris || Math.abs(d.x - camMonde.x) > demi || Math.abs(d.y - camMonde.y) > demi || !sc.pois[d.poi]?.etat) continue;
      plaque(d, d.x, d.y, d.h * e, e, t);
      const eclat = Math.max(0, Math.sin(t * 1.4 + d.rot * 9)) ** 6;
      lueur(d.x, d.y, d.h * e + 6, (26 + 26 * eclat) * e, 0.5 + 1.6 * eclat, 0.34 + 1.2 * eclat, 0.16 + 0.8 * eclat);
    }
    for (let k = 0; k < scene.tenus.length; k++) {
      const s = scene.tenus[k];
      if (!s.d) continue;
      plaque(s.d, s.x, s.y, s.h, e * (1 - 0.6 * s.t), t * 5);
      rayon(rayons[k], s.x, s.y, s.h, 1.1, z, t);
      lueur(s.x, s.y, s.h + 4, 48 * e, 0.5, 1.7, 2);
    }
    // Épave en remorque : rayon large et anneaux de lumière qui remontent vers le vaisseau.
    const p = scene.remorque;
    if (p) {
      rayon(rayons[scene.tenus.length], p.x, p.y, H_EPAVE * e, 2.1, z, t);
      for (let k = 0; k < ANNEAUX; k++) {
        const u = 1 - ((t * 0.55 + k / ANNEAUX) % 1);
        lueur(v.x + (p.x - v.x) * u, v.y + (p.y - v.y) * u, 2 + (H_EPAVE * e - 2) * u, (22 + 40 * u) * e, 0.45, 1.5, 1.8);
      }
      lueur(p.x, p.y, H_EPAVE * e, 420 * e, 0.09, 0.32, 0.4);
    }
    // Feu de l'épave légendaire, encore allumé.
    const L = scene.legende;
    if (L && !L.p.absente && sc.pois[L.p.i]?.etat && Math.abs(L.p.x - camMonde.x) < demi * 1.5 && Math.abs(L.p.y - camMonde.y) < demi * 1.5) {
      const [r, g, b] = couleurHex(L.couleur), s = (0.55 + 0.45 * Math.sin(t * 1.1)) * (L.p.part ?? 1);
      const h = (L.p.leve || 0) * e + H_EPAVE * 0.4 * e;
      lueur(L.p.x, L.p.y, h, 520 * e * (L.p.part ?? 1), r * 0.3 * s, g * 0.3 * s, b * 0.3 * s);
      lueur(L.p.x, L.p.y, h + 10, 90 * e, r * 2.2 * s, g * 2.2 * s, b * 2.2 * s);
    }
    // Faisceau du Phare.
    const f = scene.faisceau;
    colonne.visible = Boolean(f) && Math.abs(f.x - camMonde.x) < demi * 2 && Math.abs(f.y - camMonde.y) < demi * 2;
    if (colonne.visible) {
      const q = scene.prise ? scene.prise.t : 0, fin = q > 0.85 ? Math.max(0, (1 - q) / 0.15) : 1;
      uCol.uA.value = (0.9 + 0.12 * Math.sin(t * 2.3) + Math.min(1, q * 3) * 0.7) * fin;
      uCol.uT.value = t;
      const larg = (250 + 130 * Math.min(1, q * 3)) * e;
      colonne.position.set(f.x - camMonde.x, -260 * e, f.y - camMonde.y);
      colonne.scale.set(larg, 1500 * e, larg);
      lueur(f.x, f.y, H_EPAVE * e, larg * 3.4, 0.55 * fin, 0.36 * fin, 0.17 * fin);
    }
    debris.count = nD; lueurs.count = nL;
    debris.visible = nD > 0; lueurs.visible = nL > 0;
    if (nD) debris.instanceMatrix.needsUpdate = true;
    if (nL) { lueurs.instanceMatrix.needsUpdate = true; lueurs.instanceColor.needsUpdate = true; }
  }
  rendu.ajouterCouche(dessiner);
  return { dessiner };
}
