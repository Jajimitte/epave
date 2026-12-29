// Remonter un signal aux commandes : trois échos dans la poussière, un seul appelle (src/poste.js).
//
// const Sg = await creerSignal(A, E, { id, graine }) ; A : visiere.atelier ; E : l'espace (cockpitEspace.js, `signal`) ;
// id : l'événement de data/evenements.js (sa scène est dans SCENES, à défaut une balise).
// Sg.sites : [{ nom, pos, r, vrai, caisse }] ; Sg.vrai ; Sg.surNous : la chose est sur notre propre coque (sortie à pied) ;
// Sg.image(dt, t, oeil) ; Sg.eteindre() : ce qui brillait s'arrête (le faux phare) ; Sg.prendre(site) : sa caisse n'est plus là.
// Un champ de débris (id 'debris', sorte, n caisses) : Sg.lots : [{ o, pos, pris, tour, feu }] ; Sg.centre ; Sg.fil(a, b) : le grappin tendu (sans argument : rangé).
// Ce qui est posé ici vit dans E.scene : E.liberer() l'emporte.

import { piece, matiere, pret, LUEUR } from './coques3d.js';
import { creerAlea, deriver } from './alea.js';
import { SIGNAL, DEBRIS } from '../data/cockpit.js';

export async function creerSignal(A, E, { id, graine, sorte = 0, n = 0 }) {
  const { THREE } = A, { glow, detail } = E.outils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), h = creerAlea(deriver(graine, 41)), surNous = id === 'parasite', debris = id === 'debris';
  const modeles = { convoi: ['cargo', 'marchand', 'minier'], ravitailleur: ['cargo'], phare: ['signal'], chant: ['rocher'] }[id] || [];
  await Promise.all([...modeles, 'debris0', 'debris1', 'debris2'].map(pret));
  const feux = [], tourne = []; let eteint = false, force = 1;
  const coque = (m, ech, lum = true) => { const o = new THREE.Mesh(piece(m, 'corps').geo, detail(matiere(m, 'cockpit'), ech)); if (lum) o.add(new THREE.Mesh(piece(m, 'corps').lueurs, LUEUR)); o.scale.setScalar(ech); return o; };
  const feu = (g, x, y, z, taille, couleur, plus = {}) => { const s = glow(couleur, taille, 1); s.position.set(x, y, z); g.add(s); feux.push({ s, ph: h() * 6, ...plus }); return s; };
  const metal = (c) => detail(new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.65 }), 1);
  // Une capsule de survie : un fût court, son nez, ses patins, une porte.
  function capsule(ouverte) {
    const g = new THREE.Group(), blanc = metal(0x8d8574), noir = metal(0x2c2a27), m = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
    m(new THREE.CylinderGeometry(2.1, 2.1, 5.4, 20).rotateX(Math.PI / 2), blanc); m(new THREE.CylinderGeometry(1.05, 2.1, 1.5, 20).rotateX(-Math.PI / 2), blanc, 0, 0, -3.45); m(new THREE.CylinderGeometry(1.5, 1.0, 1.1, 16).rotateX(-Math.PI / 2), noir, 0, 0, 3.2);
    for (const z of [-2, -0.7, 0.7, 2]) m(new THREE.TorusGeometry(2.13, 0.1, 8, 28), noir, 0, 0, z);
    for (const a of [0.7, 2.44, 3.84, 5.58]) { const t = m(new THREE.CylinderGeometry(0.22, 0.22, 4.6, 8).rotateX(Math.PI / 2), noir, Math.cos(a) * 2.35, Math.sin(a) * 2.35, 0.2); t.scale.set(1, 1, 1); }
    const p = new THREE.Group(); p.position.set(2.0, -1.2, 0); p.rotation.y = Math.PI / 2; g.add(p); const c = A.kit('cadre', 0.86); p.add(c);
    if (ouverte) { const v = A.kit('vantail_g', 0.86); v.position.set(-0.95, 0.1, 0.25); v.rotation.set(0.1, -0.7, 0.2); p.add(v); const l = new THREE.PointLight(0xff6a3a, 14, 14, 1.8); l.position.set(0.6, 0, 0); g.add(l); }
    else for (const [n, x] of [['vantail_g', -0.35], ['vantail_d', 0.35]]) { const v = A.kit(n, 0.86); v.position.x = x; p.add(v); }
    // Le hublot du nez : embué, tiède.
    const b = m(new THREE.CircleGeometry(0.78, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(ouverte ? 0x120805 : 0xffb870).multiplyScalar(ouverte ? 1 : 0.9) }), 0, 0, -4.21); b.rotation.y = Math.PI; m(new THREE.TorusGeometry(0.86, 0.12, 8, 24), noir, 0, 0, -4.2);
    feu(g, 0, 2.7, 1.6, 6, 0xff5a30, { bat: 2.2 }); return g;
  }
  const chair = (g, n, ech, p, r) => { const o = A.kit(n, ech); o.position.set(...p); o.rotation.set(...r); g.add(o); return o; };
  // Ce qui appelle : [rayon à ne pas franchir, fabrique]. Les tailles sont en mètres.
  const SCENES = {
    detresse: [7, (g) => { const c = capsule(true); c.rotation.set(0.3, 0.8, 0.5); g.add(c); tourne.push([c, 0.05, 0.03]); }],
    capsule: [7, (g) => { const c = capsule(false); g.add(c); tourne.push([c, 0.13, 0.09]); }],
    chant: [15, (g) => { // un rocher qu'on a couvert de grappes, et qui respire
      const r = new THREE.Mesh(piece('rocher', 'corps').geo, detail(matiere('rocher', 'cockpit'), 9, 0)); r.scale.set(11, 8, 10); g.add(r); r.updateMatrixWorld(true); const rc = new THREE.Raycaster();
      for (let i = 0; i < 34; i++) { const d = V(h() - 0.5, h() - 0.5, h() - 0.5).normalize(); rc.set(d.clone().multiplyScalar(40), d.clone().negate()); const t = rc.intersectObject(r, false)[0]; if (!t) continue; const n = t.face.normal.clone().transformDirection(r.matrixWorld), o = i % 7 === 3 ? A.kit('racines', 1.5 + h()) : A.kit(i % 3 === 0 ? 'cocon' : 'grappe', 2.6 + h() * 3); o.position.copy(t.point).addScaledVector(n, -0.3); o.quaternion.setFromUnitVectors(V(0, 1, 0), n); g.add(o); }
      for (const d of [V(9, 5, 5), V(-9, 4, 6), V(2, 9, -6), V(3, -8, 8)]) { const l = new THREE.PointLight(0xff4a20, 60, 46, 1.6); l.position.copy(d).multiplyScalar(1.4); g.add(l); feux.push({ l, ph: 0, souffle: 60 }); } tourne.push([g, 0.02, 0.012]); }],
    convoi: [36, (g) => { // trois coques qui n'en font plus qu'une
      [['cargo', 4.4, [0, 0, 0], [0, 0, 0.1]], ['minier', 4, [9, 7, -8], [0.5, 1.1, -0.4]], ['marchand', 1.5, [-13, -7, 6], [-0.3, 2.2, 0.6]]].forEach(([m, e, p, r]) => { const o = coque(m, e, m === 'cargo'); o.position.set(...p); o.rotation.set(...r); g.add(o); });
      for (let i = 0; i < 15; i++) chair(g, i % 4 === 0 ? 'racines' : i % 2 ? 'cocon' : 'grappe', i % 4 === 0 ? 3 : 4 + h() * 4, [(h() - 0.5) * 26, (h() - 0.5) * 14, (h() - 0.5) * 16], [h() * 6, h() * 6, h() * 6]);
      for (const x of [-16, 0, 15]) feu(g, x, 9, 3, 7, 0xff5a30, { bat: 1.6, ph: 0 }); const l = new THREE.PointLight(0xff5a2a, 160, 70, 1.6); l.position.set(0, 14, 18); g.add(l); feux.push({ l, ph: 0, souffle: 160 }); tourne.push([g, 0.012, 0.006]); }],
    phare: [16, (g) => { const o = coque('signal', 1.7); g.add(o); const s = feu(g, 0, 8, 0, 46, 0xffd9a0, { phare: 1 }); s.material.color.multiplyScalar(3); const l = new THREE.PointLight(0xffd9a0, 0, 160, 1.3); l.position.y = 9; g.add(l); feux.push({ l, ph: 0, phare: 900 }); tourne.push([o, 0.06, 0]); }],
    ravitailleur: [24, (g) => { const o = coque('cargo', 5, false); o.rotation.set(0.12, 0, 0.22); g.add(o); feu(g, 0, 8, 0, 7, 0xffa040, { bat: 1.3 }); for (const x of [-7, -2.5, 2, 6.5]) { const c = new THREE.Mesh(new THREE.CapsuleGeometry(1.9, 5, 8, 18).rotateX(Math.PI / 2), metal(0x9a5a30)); c.position.set(x, -4.6, 0); g.add(c); } tourne.push([g, 0.02, 0.01]); }],
    balise: [14, (g) => { g.add(coque('signal', 1.2)); feu(g, 0, 7, 0, 9, 0xff5a30, { bat: 2 }); }],
  };

  // --- Où : trois directions devant nous, bien séparées ; la bonne n'est jamais à la même place.
  const sites = [], lots = []; let vrai = null, chose = null, centre = null, fil = null, crochet = null;
  if (debris) {
    // La carcasse, à droite du sas, assez près pour le câble ; des caisses tout autour, chacune avec son feu.
    const ech = DEBRIS.echelle, g = new THREE.Group(), corps = coque(`debris${sorte}`, ech, true); g.add(corps); corps.rotation.set((h() - 0.5) * 0.5, h() * 6.28, (h() - 0.5) * 0.5); g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(corps, true), dx = DEBRIS.ecart - b.min.x; g.position.copy(E.vide.porte).add(V(dx, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2)); centre = g.position; E.scene.add(g); g.updateMatrixWorld(true); E.vide.solides.push(corps); E.degager(V(), g.position, 30, 60);
    const rc = new THREE.Raycaster(); let essais = 0;
    while (lots.length < n && essais++ < 400) {
      const d = V(h() - 0.62, (h() - 0.5) * 0.9, h() - 0.5).normalize(), c = b.getCenter(V()).add(g.position); rc.set(c.clone().addScaledVector(d, 80), d.clone().negate()); const t = rc.intersectObject(corps, false)[0]; if (!t) continue;
      const pos = t.point.clone().addScaledVector(d, 1.6 + h() * 3.2); if (pos.distanceTo(E.vide.porte) > DEBRIS.cable - 12 || (essais < 300 && lots.some((l) => l.pos.distanceTo(pos) < 14))) continue;
      const o = A.kit('coffre', 1.15); o.traverse((m) => { if (m.isMesh) { const f = (x) => { const y = x.clone(); y.color.multiplyScalar(0.42); return y; }; m.material = Array.isArray(m.material) ? m.material.map(f) : f(m.material); } }); o.position.copy(pos); o.rotation.set(h() * 6, h() * 6, h() * 6); E.scene.add(o); const s = glow(0xffa040, 2.6, 1); s.position.copy(pos).add(V(0, 0.9, 0)); E.scene.add(s); feux.push({ s, ph: lots.length * 1.7, bat: 1.5 });
      lots.push({ o, pos: o.position, feu: s, pris: false, tour: V(h() - 0.5, h() - 0.5, h() - 0.5).multiplyScalar(0.25) });
    }
    for (const [x, y, z] of [[-10, 8, 6], [8, 5, -9]]) { const l = new THREE.PointLight(0xffa050, 0, 60, 1.5); l.position.set(x, y, z); g.add(l); feux.push({ l, ph: h() * 6, bat: 0.9, souffle: 90 }); }
    // Le câble : une fine tresse, avec un peu de mou, et le crochet au bout.
    fil = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 5, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4a443a, roughness: 0.7, metalness: 0.5 })); fil.visible = false; fil.frustumCulled = false; E.scene.add(fil); const po = fil.geometry.attributes.position, y0 = Array.from({ length: po.count }, (_, i) => po.getY(i));
    fil.userData.mou = (k) => { for (let i = 0; i < po.count; i++) po.setY(i, y0[i] - k * (1 - 4 * po.getZ(i) ** 2)); po.needsUpdate = true; };
    crochet = new THREE.Group(); for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 5, 8, 2.4), A.M.metal), r = new THREE.Group(); t.position.x = 0.09; r.rotation.z = i * 2.094; t.rotation.x = Math.PI / 2; r.add(t); crochet.add(r); } crochet.visible = false; E.scene.add(crochet);
    for (const s of E.bancs) s.position.sub(E.epave.position).multiplyScalar(0.8).add(g.position); E.vide.proches = lots; vrai = { nom: 'site0', pos: centre, r: 20, vrai: true }; chose = g;
  } else if (surNous) {
    // Sur le dos de la coque, à l'arrière, près des réservoirs.
    const H = E.vide.hors, corps = H.children[0]; H.visible = true; E.vaisseau.position.set(0, 0, 0); E.vaisseau.quaternion.identity(); E.vaisseau.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(corps, true), rc = new THREE.Raycaster(V((b.min.x + b.max.x) / 2 + 1.5, b.max.y + 10, b.max.z - (b.max.z - b.min.z) * 0.24), V(0, -1, 0)), t = rc.intersectObject(corps, false)[0];
    const p = t ? t.point : V(0, b.max.y, b.max.z * 0.7), g = chose = new THREE.Group(); g.position.copy(p); H.add(g); H.visible = false; E.vide.hautCoque = b.max.y;
    for (let i = 0; i < 4; i++) chair(g, 'grappe', 1.4 + h() * 0.7, [(h() - 0.5) * 2.2, -0.2, (h() - 0.5) * 2.2], [0, h() * 6, 0]); chair(g, 'cocon', 1.7, [0.2, -0.3, 0.2], [0.2, 1, 0.3]); for (let i = 0; i < 5; i++) chair(g, 'racines', 0.45 + h() * 0.3, [Math.cos(i * 1.26) * 1.3, 0, Math.sin(i * 1.26) * 1.3], [0, i * 1.26, 0]);
    const l = new THREE.PointLight(0xff4a20, 34, 16, 1.7); l.position.y = 3; g.add(l); feux.push({ l, ph: 0, souffle: 34 }); vrai = { nom: 'site0', pos: V(), r: 0, vrai: true };
  } else {
    const [rayon, faire] = SCENES[id] || SCENES.balise, bon = Math.floor(h() * 3), cap0 = (h() - 0.5) * 1.2;
    for (let i = 0; i < 3; i++) {
      const a = cap0 + (i - 1) * SIGNAL.ecart + (h() - 0.5) * 0.3, d = SIGNAL.distance[0] + h() * (SIGNAL.distance[1] - SIGNAL.distance[0]), g = new THREE.Group(), s = { nom: `site${i}`, pos: V(-Math.sin(a) * d, (h() - 0.5) * 130, -Math.cos(a) * d), r: i === bon ? rayon : 13, vrai: i === bon, g };
      g.position.copy(s.pos); if (s.vrai) { faire(g); vrai = s; chose = g; } else { const o = coque(`debris${Math.floor(h() * 3)}`, 0.9, false); o.rotation.set(h() - 0.5, h() * 6, h() - 0.5); g.add(o); tourne.push([g, 0.02 * (h() - 0.5), 0.02]); const c = A.kit('coffre', 1.6); c.position.set(0, 9, 5); g.add(c); s.coffre = c; s.n = SIGNAL.ferraille[0] + Math.floor(h() * (SIGNAL.ferraille[1] - SIGNAL.ferraille[0] + 1)); s.caisse = true; }
      E.scene.add(g); E.degager(V(), s.pos, 30, s.r + 40); E.rochers.push({ p: s.pos, r: s.r, i: -1 }); sites.push(s);
    }
    // Les bancs de poussière gardent ce qui appelle : on l'entend avant de le voir.
    for (const b of E.bancs) b.position.sub(E.epave.position).multiplyScalar(0.75).add(vrai.pos);
  }

  function image(dt, t) {
    force += ((eteint ? 0 : 1) - force) * Math.min(1, dt * 5);
    for (const f of feux) { const k = f.phare ? Math.pow(Math.max(0, Math.sin(t * 1.05)), 5) * force : f.souffle ? 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.5), 2) : 0.1 + 0.9 * Math.pow(Math.max(0, Math.sin(t * f.bat + f.ph)), 14); if (f.s) f.s.material.opacity = k; else f.l.intensity = k * (f.phare || f.souffle); }
    for (const c of lots) if (!c.pris) { c.o.rotation.x += c.tour.x * dt; c.o.rotation.y += c.tour.y * dt; c.o.rotation.z += c.tour.z * dt; }
    for (const [o, a, b] of tourne) { o.rotation.y += a * dt; o.rotation.x += b * dt; }
  }
  return { id, debris, lots, centre, fil(a, b, mou = 0) { fil.visible = crochet.visible = Boolean(a); if (a) { fil.userData.mou(mou); crochet.position.copy(b); crochet.lookAt(a); fil.position.lerpVectors(a, b, 0.5); fil.scale.z = Math.max(0.01, a.distanceTo(b)); fil.lookAt(b); } }, sites, vrai, chose, surNous, image, eteindre() { eteint = true; }, get eteint() { return eteint; }, prendre(s) { s.caisse = false; if (s.coffre) s.coffre.visible = false; } };
}
