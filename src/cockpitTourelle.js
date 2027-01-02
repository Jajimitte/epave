// Poste de pilotage, la tourelle : l'essaim poursuit le vaisseau, on le repousse depuis le dos de la coque.
//
// const T = creerTourelle(A, E, { espece }) ; A : visiere.atelier ; E : src/cockpitEspace.js.
// await T.pret() ; T.commencer({ calme }) ; T.avancer(dt, t, { yaw, tang, tir, occupe }) -> ce qui s'est passé :
//   { tir, touche, tue, recu, fin } (yaw, tang : le regard dans le repère du vaisseau) ; T.placer(camera, yaw, tang) ;
// T.vivants : [{ pos }] ; T.chaleur (0 à 1), T.bloque ; T.arreter() ; T.liberer().
// commencer({ calme, nid }) : on attaque un nid (Sg.nid, src/cockpitSignal.js) ; r.poche : celle qui vient de crever ; fin quand il n'en reste plus.
// T.armer({ nombre, precision, cadence }) : ce que le Chantier a monté.
// T.defendre(oui) : les tourelles automatiques tirent (r.tirs : [position] de chaque coup) ; T.veiller(dt, t, vues) : au repos ; T.fuir() : ils abandonnent.
// Ils passent en rase-mottes, crachent en approchant, puis s'éloignent. Les chiffres : data/cockpit.js (CHASSE).

import { creerFeu, flammeDeBouche } from './cockpitFeu.js';
import { creerNuee } from './cockpitNuee.js';
import { CHASSE as D, NID } from '../data/cockpit.js';

const NT = 22, NC = 24;

export function creerTourelle(A, E, { espece = 'essaim' }) {
  const { THREE, T } = A, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), racine = new THREE.Group(), hasard = (a, b) => a + Math.random() * (b - a);
  racine.visible = false; E.scene.add(racine);
  const nuee = creerNuee(A, racine, { essaim: 8, garde: 3 }, espece);

  // --- La pièce : le modèle du chantier, posé sur le dos du vaisseau. L'oeil est entre les canons.
  const socle = V(0, D.haut, 11), affut = new THREE.Group(), arme = new THREE.Group(); affut.visible = false; affut.rotation.order = 'YXZ'; E.vaisseau.add(affut); affut.add(arme);
  const lueur = (c, taille, o = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o, fog: false })); s.scale.setScalar(taille); return s; };
  // Modelée sous Blender (art/blender/decor/tourelle.py) : l'affût, puis de chaque côté un corps et un tube qui recule seul. Chargée par pret().
  const PX = 0.92, PY = -0.68, PZ = -1.2, BOUCHE = PZ - 3.2, tubes = []; let chaud = null;
  const tFeu = flammeDeBouche(THREE), eclats = [-1, 1].map((c) => { const s = lueur(0xffc070, 1, 0), h = lueur(0xff8a40, 2.6, 0); s.material.map = tFeu; s.material.color.multiplyScalar(2.6); s.position.set(c * PX, PY, BOUCHE - 0.12); h.position.copy(s.position); s.halo = h; arme.add(h, s); return s; });
  function monter() {
    const a = A.kit('tourelle_affut'); a.position.set(0, 0.1, -0.65); arme.add(a);
    chaud = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.2, 0.025), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    for (const c of [-1, 1]) { const g = new THREE.Group(), t = A.kit('tourelle_tube'), b = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.077, 0.95, 20, 1, true).rotateX(-Math.PI / 2), chaud); g.position.set(c * PX, PY, PZ); g.scale.x = c; b.position.z = -2.2; t.add(b); g.add(A.kit('tourelle_corps'), t); arme.add(g); tubes.push(t); }
  }

  // Les tourelles automatiques : la même pièce, plus petite, sur un bras. Chacune suit le plus proche et tire par salves.
  const autos = [], mBras = new THREE.MeshStandardMaterial({ color: 0x2a2925, roughness: 0.6, metalness: 0.7 }), gBras = new THREE.CylinderGeometry(0.16, 0.24, 1, 10).translate(0, -0.5, 0), gPied = new THREE.CylinderGeometry(0.55, 0.62, 0.3, 16);
  function monterAutos() {
    for (const [x, y, z, k] of D.auto.places) {
      const g = new THREE.Group(), pivot = new THREE.Group(), tb = []; pivot.rotation.order = 'YXZ'; g.position.set(x, y, z); g.scale.setScalar(k); const pied = new THREE.Mesh(gPied, mBras), bras = new THREE.Mesh(gBras, mBras); pied.position.y = -0.95; bras.position.y = -1; bras.scale.set(1.3, 5, 1.3); bras.rotation.z = x < 0 ? -0.5 : 0.5; g.add(pied, bras, pivot);
      const a = A.kit('tourelle_affut'); a.position.set(0, 0.1, 0.1); pivot.add(a); for (const c of [-1, 1]) { const h = new THREE.Group(), t = A.kit('tourelle_tube'); h.position.set(c * 0.6, -0.3, -0.3); h.scale.x = c; h.add(A.kit('tourelle_corps'), t); pivot.add(h); tb.push(t); }
      const e = lueur(0xffc070, 1, 0), h = lueur(0xff8a40, 4.5, 0); e.material.map = tFeu; pivot.add(e, h); E.vaisseau.add(g); autos.push({ g, bras, pivot, tb, e, h, x, yaw: 0, tang: 0.1, phase: autos.length * 2.1, salve: 0, repos: 0, delai: 0, cote: 0, recul: [0, 0] });
    }
  }
  // Vues du dehors, elles sont posées sur la coque ; du poste, sur les bras qu'on voit par les vitres. Les tirs partent d'où elles sont.
  let poses = null;
  function surCoque(oui) {
    const H = E.vide.hors, coque = H.children[0];
    if (oui && !poses) {
      E.vaisseau.updateMatrixWorld(true); const m = new THREE.Box3(), rc = new THREE.Raycaster(), inv = E.vaisseau.matrixWorld.clone().invert(), p = V(), haut = V(0, 1, 0).transformDirection(E.vaisseau.matrixWorld);
      coque.geometry.computeBoundingBox(); m.copy(coque.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, coque.matrixWorld));
      poses = D.auto.coque.map(([cote, long, k]) => { p.set((m.min.x + m.max.x) / 2 + cote * (m.max.x - m.min.x) / 2, m.max.y + 5, m.min.z + long * (m.max.z - m.min.z)).applyMatrix4(E.vaisseau.matrixWorld); rc.set(p, haut.clone().negate()); const t = rc.intersectObject(coque, false)[0]; return t ? [...t.point.applyMatrix4(inv).add(V(0, 1.05 * k, 0)).toArray(), k] : null; });
    }
    autos.forEach((u, i) => { const [x, y, z, k] = (oui && poses[i]) || D.auto.places[i]; u.g.position.set(x, y, z); u.g.scale.setScalar(k); u.bras.visible = !oui || !poses[i]; });
  }
  let defend = false, fuite = 0; const force = { nombre: D.auto.nombre, precision: D.auto.precision, cadence: D.auto.cadence };
  function veiller(dt, t, vues = true) { for (const [i, u] of autos.entries()) { u.g.visible = vues && i < force.nombre; if (!u.g.visible) continue; const c = u.cible, y = Math.sin(t * 0.21 + u.phase) * 0.9 - Math.sign(u.x) * 0.35, h = 0.1 + Math.sin(t * 0.33 + u.phase) * 0.08; if (!c) tourner(u, y, h, dt, 0.5); u.e.material.opacity *= Math.exp(-dt * 28); u.h.material.opacity *= Math.exp(-dt * 16); u.tb.forEach((m, i) => { u.recul[i] = Math.max(0, u.recul[i] - dt * 8); m.position.z = 0.3 * u.recul[i]; }); } }
  function tourner(u, yaw, tang, dt, v = 1) { const m = D.auto.tourne * v * dt, dy = Math.atan2(Math.sin(yaw - u.yaw), Math.cos(yaw - u.yaw)), dt2 = Math.max(-0.35, Math.min(1.3, tang)) - u.tang; u.yaw += Math.max(-m, Math.min(m, dy)); u.tang += Math.max(-m, Math.min(m, dt2)); u.pivot.rotation.set(u.tang, u.yaw, 0); return Math.hypot(dy, dt2); }
  function defense(dt, r, vq) {
    const O = D.auto; r.tirs = [];
    for (const u of autos.slice(0, force.nombre)) {
      if (u.cible && (u.cible.pv <= 0 || !ennemis.includes(u.cible))) u.cible = null; const o = u.g.getWorldPosition(oeil);
      if (!u.cible || Math.random() < dt * 0.8) { let n = O.portee; u.cible = null; for (const e of ennemis) { const d = e.p.distanceTo(o) * (autos.some((w) => w !== u && w.cible === e) ? 1.35 : 1); a.copy(e.p).sub(o).applyQuaternion(q.copy(vq).invert()); if (d < n && a.y > -0.3 * a.length()) { n = d; u.cible = e; } } }
      const c = u.cible; if (!c) continue; const d = c.p.distanceTo(o); a.copy(c.p).addScaledVector(c.v, d / 640).sub(o).applyQuaternion(q.copy(vq).invert()); const ecart = tourner(u, Math.atan2(-a.x, -a.z), Math.atan2(a.y, Math.hypot(a.x, a.z)), dt);
      u.delai -= dt; if (u.salve <= 0) { u.repos -= dt; if (u.repos <= 0) u.salve = Math.round(hasard(...O.salve)); continue; } if (ecart > 0.09 || u.delai > 0 || d > O.portee) continue;
      u.delai = 1 / force.cadence; u.cote ^= 1; u.recul[u.cote] = 1; if (--u.salve <= 0) u.repos = hasard(...O.repos); const bx = u.cote ? 0.6 : -0.6; u.e.position.set(bx, -0.3, -3.7); u.h.position.copy(u.e.position); u.e.material.opacity = 1; u.e.material.color.setRGB(2.6, 1.4, 0.43); u.e.material.rotation = Math.random() * 6; u.e.scale.setScalar(hasard(1.6, 2.8)); u.h.material.opacity = 0.5;
      const tr = traits[ie = (ie + 1) % NT], bien = Math.random() < force.precision * (calme ? 1.4 : 1); u.g.updateWorldMatrix(true, true); u.pivot.localToWorld(tr.p.set(bx, -0.3, -3.6)); tr.d.copy(c.p); if (!bien) tr.d.add(b.set(hasard(-1, 1), hasard(-1, 1), hasard(-1, 1)).normalize().multiplyScalar(c.r * 1.5 + 3)); tr.d.sub(tr.p); tr.reste = tr.d.length() * (bien ? 1 : 1.8); tr.d.normalize(); tr.gros = 2.6; tr.m.visible = true; tr.m.position.copy(tr.p); tr.m.lookAt(b.copy(tr.p).add(tr.d)); r.tirs.push(tr.p);
      if (bien) { c.pv--; c.flash = 1; r.touche = 1; a.copy(c.p); flamme(a, 3.6, 0.28); gerbe(a, c.v, 5, 12); if (c.pv <= 0) { mourir(c); r.tue++; r.ou = c.p.clone(); ennemis.splice(ennemis.indexOf(c), 1); u.cible = null; if (!ennemis.length) attente = D.repos; } }
    }
  }

  // --- Ce qui vole : traits, crachats, feux, éclats. Tout est créé une fois.
  const barre = new THREE.CylinderGeometry(0.05, 0.05, 1, 5).rotateX(Math.PI / 2), mTrait = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.4, 1.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const traits = Array.from({ length: NT }, () => { const m = new THREE.Mesh(barre, mTrait); m.visible = false; racine.add(m); return { m, p: V(), d: V(), reste: 0 }; });
  const feu = creerFeu(THREE, racine, espece), { flamme, gerbe } = feu, crachats = Array.from({ length: NC }, () => ({ la: false, p: V(), v: V(), t: 0 })); let ie = 0;

  let nid = null, agonie = 0, ennemis = [], vague = -1, attente = 0, calme = false, delai = 0, cote = 0, actif = false; const S = { chaleur: 0, bloque: false, recul: 0, tubes: [0, 0] };
  const q = new THREE.Quaternion(), ech = V(), a = V(), b = V(), regard = V(), oeil = V(), HAUT = V(0, 1, 0), base = new THREE.Matrix4(), q2 = new THREE.Quaternion(), AVANT = V(0, 0, 1), devant = V(), droite = V(), haut = V();
  // Un point où s'éloigner : jamais sous la coque, là où la tourelle ne voit pas.
  const loin = (d) => { const u = defend ? -Math.PI / 2 + hasard(-0.8, 0.8) : Math.random() * 6.283; /* en défense, on les suit des yeux par la verrière */ return V(Math.cos(u) * d, defend ? hasard(6, 0.24 * d) : hasard(12, 0.42 * d), Math.sin(u) * d); };
  // Un nid lâche les siens par une poche encore vivante, du côté du vaisseau si possible.
  function pondre(n) {
    const L = typeof n === 'number' ? (nid.D || NID).vagues[Math.min(n, (nid.D || NID).vagues.length - 1)] : n, vp = E.vaisseau.position, vives = nid.poches.filter((x) => x.pv > 0).sort((x, y) => x.p.distanceTo(vp) - y.p.distanceTo(vp)); if (!vives.length) return;
    for (let i = 0; i < L.essaim + L.garde; i++) { const garde = i >= L.essaim; if (ennemis.filter((e) => e.garde === garde).length >= (garde ? 3 : 8)) continue; const x = vives[i % Math.min(2, vives.length)], v = x.n.clone().multiplyScalar(hasard(26, 40)).add(V(hasard(-9, 9), hasard(0, 14), hasard(-9, 9)));
      ennemis.push({ garde, p: x.p.clone().addScaledVector(x.n, 5 + i), v, pv: garde ? D.pvGarde : D.pv, r: garde ? 11 : 8, etat: 'degage', but: loin(hasard(110, 170)), delai: hasard(1.5, 3), t: 6.5 - i * 0.4, phase: Math.random(), flash: 0, roulis: 0 }); }
    for (const x of vives.slice(0, 2)) { flamme(x.p, 20, 0.9, null, 0.5); gerbe(x.p, x.n.clone().multiplyScalar(20), 14, 14); }
  }
  function lever(n) {
    if (nid) { pondre(n); return; }
    const L = D.vagues[n], cap = (defend ? -Math.PI / 2 : Math.PI / 2) + hasard(-0.9, 0.9) * (defend ? 0.6 : 1), pince = defend && n % 2 === 1; // une vague sur deux : en tenaille, des deux côtés à la fois. ils arrivent par l'arrière ; quand les tourelles se défendent seules, de face : on voit tout
    for (let i = 0; i < L.essaim + L.garde; i++) { const garde = i >= L.essaim, d = hasard(260, 330), u = (pince ? -Math.PI / 2 + (i % 2 ? 1 : -1) * 0.75 : cap) + hasard(-0.35, 0.35); ennemis.push({ garde, p: V(Math.cos(u) * d, defend ? hasard(8, 62) : hasard(30, 110), Math.sin(u) * d).applyQuaternion(E.vaisseau.quaternion).add(E.vaisseau.position), v: V(), pv: garde ? D.pvGarde : D.pv, r: garde ? 11 : 8, etat: 'passe', but: V(hasard(-9, 9), hasard(5, 13), hasard(-4, 20)), delai: hasard(0.5, 2.5), phase: Math.random(), flash: 0, t: 0, roulis: 0 }); }
  }
  function mourir(e) { nuee.mourir(e); const k = e.garde ? 1.6 : 1, v = e.v.clone().multiplyScalar(0.4); flamme(e.p, 9 * k, 0.45, v, 0.1); for (let i = 0; i < 4; i++) flamme(e.p.clone().add(V(hasard(-4, 4), hasard(-4, 4), hasard(-4, 4))), hasard(7, 13) * k, hasard(1.6, 3.2), v.clone().add(V(hasard(-4, 4), hasard(-3, 5), hasard(-4, 4))), hasard(0.6, 1)); gerbe(e.p, e.v.clone().multiplyScalar(0.5), e.garde ? 50 : 28, 26); }

  function avancer(dt, t, { yaw, tang, tir, occupe }) {
    const r = { tir: 0, touche: 0, tue: 0, recu: 0, fin: false, pan: 0, tirs: [] }; veiller(dt, t, !affut.visible); if (!actif) { if (racine.visible) dessiner(t, dt); return r; } const k = calme ? D.calme : 1, vp = E.vaisseau.position, vq = E.vaisseau.quaternion;
    if (nid && !nid.reste) { // plus une poche : ceux qui restent tombent un à un, puis c'est fini
      agonie += dt; if (ennemis.length && agonie > 0.5) { agonie = 0.2; const e = ennemis.pop(); mourir(e); r.tue++; r.ou = e.p.clone(); } if (!ennemis.length && agonie > 3.2) { r.fin = true; actif = false; return r; }
      if (Math.random() < dt * 7) flamme(a.set(hasard(-1, 1), hasard(-0.6, 1), hasard(-1, 1)).normalize().multiplyScalar(nid.r * 0.9).add(nid.pos).clone(), hasard(14, 36), hasard(1.6, 3.2), null, hasard(0.3, 1));
    } else if (nid && ennemis.length <= 1) { attente -= dt; if (attente <= 0) { vague++; lever(vague); r.vague = 1; attente = NID.repos; } }
    else if (!nid && !ennemis.length) { attente -= dt; if (attente <= 0) { vague++; if (vague >= D.vagues.length) { r.fin = true; actif = false; return r; } lever(vague); attente = D.repos; } }
    if (fuite > 0) { fuite -= dt; if (fuite <= 0) { ennemis = []; r.fin = true; actif = false; return r; } }
    for (const e of ennemis) {
      if (fuite > 0 && e.etat !== 'parti') { e.etat = 'parti'; e.but = loin(900).setY(260); }
      e.t += dt; e.flash = Math.max(0, e.flash - dt * 6); a.copy(e.but).applyQuaternion(vq).add(vp).sub(e.p); const d = a.length(), dv = e.p.distanceTo(vp);
      if (e.etat === 'passe' && dv < 46) { e.etat = 'degage'; e.but = loin(hasard(170, 250)); e.t = 0; r.passe = e.p.clone(); } else if (e.etat === 'degage' && (d < 40 || e.t > 9)) { e.etat = 'passe'; e.but = V(hasard(-9, 9), hasard(5, 13), hasard(-4, 20)); e.t = 0; }
      a.divideScalar(Math.max(d, 0.1)); const vit = (e.etat === 'passe' ? D.passe : D.fuite) * k * (e.garde ? 0.75 : 1); b.copy(a).multiplyScalar(vit).add(ech.set(Math.sin(t * 1.7 + e.phase * 9), Math.cos(t * 1.3 + e.phase * 7), Math.sin(t * 1.1 + e.phase * 5)).multiplyScalar(7 * k)).sub(e.v); const kv = Math.min(1, dt * 1.35 * k); e.v.addScaledVector(b, kv); e.roulis += (Math.max(-1, Math.min(1, b.dot(droite.set(1, 0, 0).applyQuaternion(E.camera.quaternion)) * 0.03)) - e.roulis) * Math.min(1, dt * 2);
      e.p.addScaledVector(e.v, dt); a.copy(e.p).sub(vp); const l = a.length(); if (l < 27) e.p.copy(vp).addScaledVector(a, 27 / l); if (nid && e.t < 6) { a.copy(e.p).sub(nid.pos); const m = a.length(), R = nid.r + 9; if (m < R) e.p.copy(nid.pos).addScaledVector(a, R / Math.max(m, 0.1)); }
      // Cracher : seulement de face, à bonne distance.
      e.delai -= dt * k; if (occupe && e.etat === 'passe' && e.delai <= 0 && dv < 190 && dv > 55) { e.delai = (e.garde ? 0.75 : 1.9) + Math.random(); const c = crachats.find((x) => !x.la); if (c) { c.la = true; c.p.copy(e.p).addScaledVector(a.copy(e.v).normalize(), 8); a.set(hasard(-7, 7), hasard(0, 8), hasard(0, 18)).applyQuaternion(vq).add(vp).sub(e.p).normalize(); c.v.copy(a).multiplyScalar(D.crachat * k); c.t = 6; r.crache = e.p; } }
    }
    for (const c of crachats) if (c.la) { c.p.addScaledVector(c.v, dt); c.t -= dt; b.copy(c.p).sub(vp).applyQuaternion(q.copy(vq).invert()); if (Math.abs(b.x) < 6 && b.y > -4 && b.y < 6 && b.z > -5 && b.z < 25) { c.la = false; r.recu++; flamme(c.p, 7, 0.7, null, 0.5); gerbe(c.p, V(), 14, 16); } else if (c.t <= 0) c.la = false; }

    if (defend && !fuite) defense(dt, r, vq);
    // --- Tirer : deux canons, l'un après l'autre. Le coup se redresse un peu vers ce qu'on suit.
    oeil.copy(socle).applyQuaternion(vq).add(vp); q.setFromEuler(new THREE.Euler(tang, yaw, 0, 'YXZ')).premultiply(vq); regard.set(0, 0, -1).applyQuaternion(q); delai -= dt; S.recul = Math.max(0, S.recul - dt * 9); S.chaleur = Math.max(0, S.chaleur - dt * D.froid * (S.bloque ? 1.25 : tir ? 0.25 : 1)); if (S.bloque && S.chaleur < 0.25) S.bloque = false;
    if (tir && occupe && !S.bloque && delai <= 0) {
      delai = 1 / D.cadence; cote ^= 1; S.recul = S.tubes[cote] = 1; S.chaleur += D.chaleur; if (S.chaleur >= 1) { S.chaleur = 1; S.bloque = true; r.bloque = true; } r.tir = 1; { const f = eclats[cote]; f.material.opacity = 1; f.material.rotation = Math.random() * 6; f.halo.material.opacity = 0.42; f.scale.set(hasard(1.7, 2.9), hasard(1.7, 2.9), 1); }
      let vu = null, mieux = Infinity; for (const e of ennemis) { a.copy(e.p).sub(oeil); const d = a.length(); if (d > D.portee) continue; const an = Math.acos(Math.max(-1, Math.min(1, a.dot(regard) / d))), lim = e.r / d + (calme ? D.aide * 1.7 : D.aide); if (an < lim && an / lim < mieux) { mieux = an / lim; vu = e; } }
      if (nid) for (const x of nid.poches) { if (x.pv <= 0) continue; a.copy(x.p).sub(oeil); const d = a.length(), an = a.angleTo(regard), lim = x.r / d + D.aide; if (a.dot(x.n) < 0.15 * d && an < lim && an / lim < mieux) { mieux = an / lim; vu = x; } }
      const tr = traits[ie = (ie + 1) % NT]; tr.p.set(cote ? PX : -PX, PY, BOUCHE).applyQuaternion(q).add(oeil); if (vu) tr.d.copy(vu.p).sub(tr.p); else { let L = 420; if (nid) { b.copy(nid.pos).sub(oeil); const k = b.dot(regard), h2 = b.lengthSq() - k * k, R = nid.r * 0.85; if (k > 0 && h2 < R * R) { L = k - Math.sqrt(R * R - h2); a.copy(regard).multiplyScalar(L).add(oeil); flamme(a, 3, 0.3); gerbe(a, V(), 3, 9); } } tr.d.copy(regard).multiplyScalar(L).add(oeil).sub(tr.p); } tr.reste = tr.d.length(); tr.gros = 1; tr.d.divideScalar(tr.reste); tr.m.visible = true; tr.m.position.copy(tr.p); tr.m.lookAt(b.copy(tr.p).add(tr.d));
      if (vu?.n) { vu.pv--; vu.flash = 1; r.touche = 1; a.copy(vu.p).addScaledVector(vu.n, 4); flamme(a, 4.6, 0.3); gerbe(a, vu.n.clone().multiplyScalar(10), 5, 12); if (vu.pv <= 0) { nid.crever(vu); r.poche = vu; for (let i = 0; i < 7; i++) flamme(vu.p.clone().add(V(hasard(-6, 6), hasard(-6, 6), hasard(-6, 6))), hasard(15, 32), i ? hasard(1.6, 3.4) : 0.5, vu.n.clone().multiplyScalar(12), i ? hasard(0.4, 1) : 0); gerbe(vu.p, vu.n.clone().multiplyScalar(24), 70, 30); agonie = 0; if (nid.reste) pondre({ essaim: NID.renfort, garde: 0 }); else nid.mourir(); } }
      else if (vu) { vu.pv--; vu.flash = 1; r.touche = 1; a.copy(vu.p).addScaledVector(regard, -vu.r * 0.6); flamme(a, 3.6, 0.28); gerbe(a, vu.v, 5, 12); if (vu.pv <= 0) { mourir(vu); r.tue++; r.ou = vu.p.clone(); ennemis.splice(ennemis.indexOf(vu), 1); if (!ennemis.length) attente = D.repos; } }
    }
    for (const s of eclats) { s.material.opacity *= Math.exp(-dt * 30); s.halo.material.opacity *= Math.exp(-dt * 17); s.scale.multiplyScalar(1 + dt * 5); const o = Math.min(1, s.material.opacity * 1.6); s.material.color.setRGB(2.6, 0.25 + 1.15 * o, 0.03 + 0.4 * o * o); }
    tubes.forEach((m, i) => { S.tubes[i] = Math.max(0, S.tubes[i] - dt * 7.5); m.position.z = 0.24 * S.tubes[i] ** 2; }); if (chaud) chaud.opacity = Math.max(0, S.chaleur - 0.3) ** 1.6 * (S.bloque ? 1.3 : 1);
    for (const x of traits) if (x.m.visible) { const l = Math.min(x.reste, 640 * dt + 0.01); x.p.addScaledVector(x.d, l); x.reste -= l; const g = x.gros || 1, L = Math.min(g > 1 ? 30 : 16, Math.max(1, x.reste)); x.m.scale.set(g, g, L); x.m.position.copy(x.p).addScaledVector(x.d, L / 2); if (x.reste <= 0.5) x.m.visible = false; }
    dessiner(t, dt); return r;
  }
  function dessiner(t, dt) { // +z devant, un peu penché dans le virage
    nuee.debut();
    for (const e of ennemis) { devant.copy(e.v).normalize(); if (!devant.lengthSq()) devant.set(1, 0, 0); droite.copy(HAUT).cross(devant).normalize(); haut.copy(devant).cross(droite); base.makeBasis(droite, haut, devant); q.setFromRotationMatrix(base).multiply(q2.setFromAxisAngle(AVANT, e.roulis)); nuee.poser(e, q, t, dt); }
    nuee.fin(dt); crachats.forEach((c, i) => (c.la ? feu.crachat(i, c.p, c.v) : feu.sans(i))); feu.avancer(dt, t);
  }
  return {
    armer(f) { for (const k in force) if (f?.[k]) force[k] = f[k]; },
    async pret() { await Promise.all([(A.KP.tourelle_corps ? Promise.resolve() : A.pieces('tourelle')).then(() => { if (!tubes.length) { monter(); monterAutos(); } }), nuee.pret()]); },
    commencer(o = {}) { calme = Boolean(o.calme); nid = o.nid || null; agonie = 0; ennemis = []; vague = -1; fuite = 0; defend = false; for (const u of autos) u.cible = null; attente = nid ? NID.debut : 0.1; actif = true; nuee.vider(); feu.vider(); S.chaleur = 0; S.bloque = false; racine.visible = true; for (const c of crachats) c.la = false; },
    avancer,
    placer(cam, yaw, tang, dt) { affut.position.copy(socle); affut.rotation.set(tang, yaw, 0); arme.position.z = 0.035 * S.recul; cam.position.copy(socle).applyMatrix4(E.vaisseau.matrixWorld); cam.quaternion.copy(E.vaisseau.quaternion).multiply(affut.quaternion); },
    espece, // sa voix : data/sons.js, `${espece}-appel`…
    defendre(oui) { defend = oui; if (!oui) for (const u of autos) u.cible = null; }, veiller, surCoque, fuir() { fuite = 6; }, get autos() { return autos; },
    montrer(oui) { affut.visible = oui; },
    get vivants() { return ennemis; }, get chaleur() { return S.chaleur; }, get bloque() { return S.bloque; }, get actif() { return actif; }, get calme() { return calme; }, get vague() { return vague; },
    arreter() { actif = defend = false; for (const u of autos) u.cible = null; ennemis = []; racine.visible = false; affut.visible = false; },
    liberer() { racine.removeFromParent(); affut.removeFromParent(); for (const u of autos) u.g.removeFromParent(); mBras.dispose(); gBras.dispose(); gPied.dispose(); nuee.liberer(); feu.liberer(); barre.dispose(); chaud?.dispose(); for (const t of tubes) t.children.at(-1).geometry.dispose(); mTrait.dispose(); tFeu.dispose(); },
  };
}
