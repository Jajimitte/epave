// Vue visière : les créatures en 3D (Rejeton, Carcasse, Sentinelle), leurs gestes et leur mort.
//
// creerCreatures(X) -> { ajouter(world, pose, n, nom) -> m, animer(m, dt, t, pos), hauteur(m) }
// m : { e (ennemi des règles, src/abordage.js), id, type, zone, x, z (case), pos, tpos (mètres),
//   state: 'dort' | 'combat' | 'mort', lunge, hitT, mk (pièces du modèle) }.
// Matériaux partagés par toutes : à la mort, chacun est remplacé par sa version éteinte.

import { CELL, HT } from './visiereMonde.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { creerAlea } from './alea.js';

// L'équipage perdu : la chair a tissé les scaphandres au plafond. Tant qu'elle dort, une Carcasse
// pend comme les autres ; réveillée, elle se décroche. creerPendu(n) fait les vides (décor).
const PENDU = 0.52; // les bottes, au-dessus du sol (mètres)

export function creerCreatures(X) {
  const { THREE, KM, M, kit, mesh, emit } = X;
  const DEAD = new Map();
  { const d = KM.essaim.clone(); d.color.set(0x6a6460); DEAD.set(KM.essaim, d); const e = KM.oeil.clone(); e.emissiveIntensity = 0.03; DEAD.set(KM.oeil, e); }
  // Sentinelle : l'œil et le phare rouges, éteints à sa mort.
  const oeilS = KM.oeil.clone(); oeilS.emissive.set(0xff3a18); oeilS.emissiveIntensity = 5; { const d = oeilS.clone(); d.emissiveIntensity = 0; DEAD.set(oeilS, d); }
  const gBox = new THREE.BoxGeometry(1, 1, 1), gCyl = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2);

function makeRejeton(){const g=new THREE.Group(),b=new THREE.Group();g.add(b);const E=(n,p)=>{const o=kit(n,.4);p.add(o);return o},Gr=(p,x,y,z,sx=1)=>{const o=new THREE.Group();o.position.set(x,y,z);o.scale.x=sx;p.add(o);return o};
  // V4 : il se blinde avec la tôle du vaisseau (art/blender/decor/essaim.py)
  E('rj_corps',b);const ab=Gr(b,0,.5,-.36);E('rj_abdomen',ab);const hd=Gr(b,0,.56,.3);E('rj_tete',hd);const mand=[],legs=[],arms=[];
  for(const s of[-1,1]){const mg=Gr(hd,s*.075,-.06,.17,s);E('rj_mandibule',mg);mand.push({mg,s});
    [.16,0,-.18].forEach((z,i)=>{const hip=Gr(b,s*.17,.5,z,s),base=(1-i)*-s*.42;E('rj_patte',hip);hip.rotation.y=base;legs.push({hip,ph:i*2.1+(s>0?Math.PI:0),base,s})});
    const sh=Gr(b,s*.15,.6,.2,s);E('rj_bras',sh);const fa=Gr(sh,.1,.2,.12);E('rj_faux',fa);fa.rotation.x=1.15;arms.push({sh,fa,s})}
  g.scale.setScalar(1.25);return{g,b,legs,arms,mand,hd,ab}}
function makeCarcasse(){const g=new THREE.Group(),b=new THREE.Group();g.add(b);const E=(n,p)=>{const o=kit(n,.4);p.add(o);return o},Gr=(p,x,y,z,sx=1)=>{const o=new THREE.Group();o.position.set(x,y,z);o.scale.x=sx;p.add(o);return o};
  // V4 : un membre d'équipage, dans ce qui reste de son scaphandre
  E('cc_jambes',b);const tor=Gr(b,0,1,0);tor.rotation.x=.45;E('cc_torse',tor);const hd=Gr(tor,0,.84,.05);hd.rotation.x=-.3;E('cc_tete',hd);const jaw=Gr(hd,0,-.08,.08);E('cc_machoire',jaw);
  const arms=[];for(const s of[-1,1]){const sh=Gr(tor,s*.3,.65,0,s);E('cc_bras',sh);arms.push({sh,s})}
  return{g,b,tor,arms,hd,jaw,grow:[]}}
  // Drone de sécurité : le caisson des drones de bord, blindé, deux canons, un œil rouge.
  function makeSentinelle() {
    const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
    const corps = kit('drone', 1.9); corps.traverse((o) => { if (o.material === KM.oeil) o.material = oeilS; }); b.add(corps);
    const piece = (geo, m, x, y, z, sx, sy, sz) => { const o = mesh(geo, m, x, y, z, b); o.scale.set(sx, sy, sz); return o; };
    const canons = [];
    for (const s of [-1, 1]) {
      piece(gBox, M.metal, s * 0.4, 0.04, 0.02, 0.1, 0.34, 0.44).rotation.z = s * 0.18;
      piece(gBox, M.dark, s * 0.31, 0.0, 0.0, 0.12, 0.08, 0.1);
      canons.push(piece(gCyl, M.dark, s * 0.4, -0.12, 0.3, 0.035, 0.035, 0.5));
      piece(gCyl, oeilS, s * 0.4, -0.12, 0.555, 0.018, 0.018, 0.01);
    }
    piece(gBox, oeilS, 0, 0.3, 0.12, 0.26, 0.02, 0.02);
    return { g, b, canons };
  }
  // Les liens : des filaments de chair, de la nuque et des épaules jusqu'au plafond (origine au plafond).
  const LIENS = [0, 1, 2].map((v) => {
    const al = creerAlea(500 + v), h = HT - PENDU, V = (x, y, z) => new THREE.Vector3(x, y - HT + PENDU, z), l = [];
    for (let k = 0; k < 13; k++) {
      const s = k % 2 ? 1 : -1, nuque = k < 5, x0 = nuque ? (al() - 0.5) * 0.2 : s * (0.18 + al() * 0.16), y0 = nuque ? 1.55 + al() * 0.25 : 1.5 + al() * 0.12, z0 = nuque ? -0.12 : -0.05, a = al() * 6.28, r = 0.25 + al() * 0.75;
      const x1 = x0 * 0.6 + Math.cos(a) * r, z1 = z0 + Math.sin(a) * r, c = new THREE.CatmullRomCurve3([V(x0, y0, z0), V(x0 * 0.7, y0 + 0.24, z0 - 0.04), V((x0 + x1) / 2 + (al() - 0.5) * 0.2, (y0 + h) / 2 + 0.1, (z0 + z1) / 2), V(x1, h + 0.04, z1)]);
      const g = new THREE.TubeGeometry(c, 14, k < 3 ? 0.03 : 0.008 + al() * 0.014, 6), q = g.attributes.position, w = new THREE.Vector3(), p = new THREE.Vector3();
      for (let i = 0; i <= 14; i++) { c.getPointAt(i / 14, w); const e = 0.7 + 1.3 * Math.abs(i / 14 - 0.45) ** 1.3 * 2 + al() * 0.35; for (let j = 0; j <= 6; j++) { p.fromBufferAttribute(q, i * 7 + j).sub(w).multiplyScalar(e).add(w); q.setXYZ(i * 7 + j, p.x, p.y, p.z); } }
      l.push(g);
    }
    const g = mergeGeometries(l); g.computeVertexNormals(); return g;
  });
  const matTemoin = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.35, 0.12) });
  const matLien = M.org.clone(); matLien.color.set(0x4e1511); matLien.roughness = 0.38; matLien.flatShading = false;
  // Voyant du scaphandre, sur la poitrine : il bat encore.
  function temoin(tor) { const o = new THREE.Mesh(gBox, matTemoin); o.scale.set(0.035, 0.018, 0.02); o.position.set(0.2, 0.52, 0.2); tor.add(o); return o; }
  const liens = (n) => { const o = new THREE.Mesh(LIENS[n % 3], matLien); o.position.y = HT; o.rotation.y = n * 2.1; o.castShadow = true; return o; };
  function pendre(k, t, n) { // membres ballants, tête tombée
    k.tor.rotation.set(0.16, 0, Math.sin(t * 0.4 + n) * 0.03); k.hd.rotation.set(0.62, 0, Math.sin(t * 0.31 + n * 2) * 0.06); k.jaw.rotation.x = 0.4;
    for (const a of k.arms) a.sh.rotation.x = 0.12 + Math.sin(t * 0.5 + n + a.s) * 0.05;
  }
  // Un scaphandre vide, pour le décor : { g, animer(t) }.
  function creerPendu(n) {
    const k = makeCarcasse(), g = new THREE.Group(); k.g.position.y = PENDU; g.add(k.g, liens(n));
    const v = temoin(k.tor), oeil = [];
    k.g.traverse((o) => { if (o.isMesh) { if (o.material === KM.oeil) oeil.push(o); o.castShadow = true; } }); for (const o of oeil) o.visible = false; // personne dedans
    pendre(k, 0, n);
    return { g, animer(t) { k.g.rotation.y = Math.sin(t * 0.17 + n) * 0.35; pendre(k, t, n); v.visible = (t * 0.45 + n * 0.37) % 1 < 0.12; } };
  }
  const FAIRE = { rejeton: makeRejeton, carcasse: makeCarcasse, sentinelle: makeSentinelle };
  const hauteur = (m) => (m.type === 'rejeton' ? 0.6 : m.type === 'carcasse' ? 1.2 : 1.45);

  function ajouter(world, { e, zone, x, z, ox, oz }, n, nom) {
    const pos = new THREE.Vector3(x * CELL + ox, 0, z * CELL + oz);
    const m = { e, id: e.id, n, nom, type: e.type, zone, x, z, home: pos.clone(), pos, tpos: pos.clone(), state: 'dort', hitT: 0, dieT: 0, lunge: 0, lettre: '', get pv() { return e.pv; }, mk: FAIRE[e.type](), world };
    m.mk.g.position.copy(pos); m.mk.g.rotation.y = Math.random() * 6; world.add(m.mk.g);
    if (e.type === 'carcasse') { m.liens = liens(n); m.liens.position.x = pos.x; m.liens.position.z = pos.z; world.add(m.liens); m.temoin = temoin(m.mk.tor); m.haut = PENDU; m.vy = 0; m.yaw = m.mk.g.rotation.y; }
    m.mk.g.traverse((o) => { if (o.isMesh) { o.userData.mob = m; o.castShadow = true; } });
    return m;
  }

  const _md = new THREE.Vector3(), _ml = new THREE.Vector3();
  // Les Rejetons bondissent d'une case à l'autre, les Carcasses titubent, les Sentinelles glissent.
  function animer(m, dt, t, cible) {
    const g = m.mk.g;
    if (m.state === 'mort') { deathAnim(m, dt, t); return; }
    const d = _md.copy(m.tpos).sub(m.pos), dl = d.length(), mv = dl > 0.05;
    if (!m.lt) { m.lt = m.tpos.clone(); m.hopD = 0; }
    if (!m.lt.equals(m.tpos)) { m.hopD = Math.max(0.01, dl); m.lt.copy(m.tpos); }
    m.pos.addScaledVector(d, Math.min(1, dt * 6)); if (m.lunge > 0) m.lunge -= dt; if (m.hitT > 0) m.hitT -= dt;
    const look = _ml.set(cible.x, 0, cible.z).sub(m.pos);
    if (m.state !== 'dort') { const ty = Math.atan2(look.x, look.z); g.rotation.y += ((ty - g.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 8); }
    look.normalize();
    const lu = m.lunge > 0 ? Math.sin((0.35 - m.lunge) / 0.35 * Math.PI) * 0.9 : 0, kb = m.hitT > 0 ? m.hitT / 0.15 * 0.22 : 0;
    if (m.type === 'sentinelle') { sentinelleAnim(m, dt, t, mv, lu, kb, look); return; }
    let hop = 0; if (mv && m.hopD > 0.3) { const k = 1 - Math.min(1, dl / m.hopD); hop = Math.sin(k * Math.PI) * (m.type === 'rejeton' ? 0.6 : 0.1) * Math.min(1, m.hopD / 2); }
    g.position.set(m.pos.x + look.x * (lu * 0.6 - kb), (m.type === 'rejeton' ? lu * 0.35 : 0) + hop, m.pos.z + look.z * (lu * 0.6 - kb));
    if (m.liens) {
      m.temoin.visible = (t * 0.45 + m.n * 0.37) % 1 < 0.12;
      if (m.state === 'dort') { g.position.y = PENDU; g.rotation.x = 0; g.rotation.y = m.yaw + Math.sin(t * 0.17 + m.n) * 0.35; m.mk.b.scale.set(1, 1, 1); pendre(m.mk, t, m.n); return; }
      decrocher(m, dt); g.position.y += m.haut;
    }
    g.rotation.x = m.type === 'rejeton' ? -hop * 0.5 + kb * 0.6 : kb * 0.4;
    if (m.state === 'dort') m.mk.b.scale.set(1, 1 + Math.sin(t * 1.5 + m.n) * 0.03, 1); else m.mk.b.scale.set(1, 1, 1);
    idleAnim(m, t, mv || m.lunge > 0, lu, hop);
  }
  // Les liens cèdent : elle tombe sur ses bottes, ils se rétractent au plafond.
  function decrocher(m, dt) {
    if (m.haut > 0) { m.vy += dt * 9; m.haut = Math.max(0, m.haut - m.vy * dt); }
    m.liens.scale.y = Math.max(0.3, m.liens.scale.y - dt * 1.6);
  }
  function sentinelleAnim(m, dt, t, mv, lu, kb, look) {
    const { g, b, canons } = m.mk, eveil = m.state !== 'dort';
    m.eveil = (m.eveil ?? 0) + ((eveil ? 1 : 0) - (m.eveil ?? 0)) * Math.min(1, dt * 4);
    g.position.set(m.pos.x - look.x * (lu * 0.18 + kb), 0, m.pos.z - look.z * (lu * 0.18 + kb));
    b.position.y = 0.95 + m.eveil * 0.5 + Math.sin(t * 2.1 + m.n) * 0.04;
    b.rotation.x = (1 - m.eveil) * 0.4 - lu * 0.15; b.rotation.z = Math.sin(t * 1.3 + m.n) * 0.05 + (mv ? 0.12 : 0);
    for (const c of canons) c.position.z = 0.3 - lu * 0.1;
    if (!eveil) g.rotation.y += Math.sin(t * 0.5 + m.n) * dt * 0.25;
  }
function idleAnim(m,t,mv,lu=0,hop=0){const k=m.mk,aw=m.state!=='dort';
  if(m.type==='rejeton'){const f=mv?16:2,a=mv?.45:.06;
    k.legs.forEach(l=>{if(hop>.05){l.hip.rotation.y=l.base*.6;l.hip.rotation.z=-l.s*.5*hop/.6}else{l.hip.rotation.y=l.base+Math.sin(t*f+l.ph)*a;l.hip.rotation.z=l.s*Math.max(0,Math.sin(t*f+l.ph))*(mv?.35:.02)}});
    k.b.position.y=mv?Math.abs(Math.sin(t*16))*.04:0;
    // bras-faux : repliés, qui tremblent quand il est réveillé, et frappent en avant
    k.arms.forEach(a=>{a.sh.rotation.x=-lu*1.1+(aw?Math.sin(t*9+a.s)*.06:0);a.fa.rotation.x=1.15-lu*1.3});
    k.mand.forEach(q=>q.mg.rotation.y=-q.s*(.35+(aw?Math.abs(Math.sin(t*(mv?22:7)))*.35:0)));
    k.hd.rotation.x=aw?Math.sin(t*3.3+m.n)*.08-lu*.3:0;k.ab.scale.setScalar(1+Math.sin(t*(aw?5:1.6)+m.n)*.035)}
  else{const f=mv?3:1;k.tor.rotation.z=Math.sin(t*f)*.12;k.arms.forEach(a=>a.sh.rotation.x=Math.sin(t*f+a.s)*.35-.2-lu*1.6);k.b.position.y=mv?Math.abs(Math.sin(t*3))*.06:0;
    k.hd.rotation.z=aw?Math.sin(t*7.3)*Math.sin(t*1.1)*.25:.1;k.jaw.rotation.x=.25+(aw?Math.abs(Math.sin(t*2.2))*.35:0)+lu*.5;
    k.grow.forEach((o,i)=>{const s=1+Math.sin(t*2+i*1.7)*.08;o.scale.setScalar(o.userData.r||(o.userData.r=o.scale.x));o.scale.multiplyScalar(s)})}}
  function deathAnim(m, dt, t) {
    const g = m.mk.g, k = m.mk; m.dieT += dt; m.pos.lerp(m.tpos, Math.min(1, dt * 3));
    if (!m.dim) {
      m.dim = 1; g.traverse((o) => { if (o.isMesh && DEAD.has(o.material)) o.material = DEAD.get(o.material); });
      emit(m.pos.x, hauteur(m), m.pos.z, 40, m.type === 'sentinelle' ? 0xffb050 : 0xb05a20, 3.2, 0.9, -7, 1.8);
      const sp = new THREE.Mesh(X.G.taches[m.type === 'sentinelle' ? 0 : 1], X.M.stain); sp.position.set(m.pos.x, 0.015, m.pos.z); sp.scale.setScalar(0.01); sp.rotation.y = Math.random() * 6; m.world.add(sp); m.splat = sp;
    }
    const e1 = 1 - (1 - Math.min(1, m.dieT / 0.7)) ** 3;
    { const s = (m.type === 'carcasse' ? 2.9 : 2.2) * (1 - (1 - Math.min(1, m.dieT / 1.4)) ** 2); m.splat.scale.set(s, 1, s * (0.8 + 0.2 * Math.sin(m.n))); m.splat.position.x = m.pos.x; m.splat.position.z = m.pos.z; }
    if (m.type === 'sentinelle') { // il décroche, tombe et finit couché sur un canon
      const k1 = Math.min(1, m.dieT / 0.55), y = 1.45 - 1.2 * k1 * k1 + (k1 >= 1 ? Math.max(0, Math.sin((m.dieT - 0.55) * 9)) * 0.12 * Math.max(0, 1 - (m.dieT - 0.55) * 1.5) : 0);
      g.position.set(m.pos.x, 0, m.pos.z); k.b.position.y = y; k.b.rotation.set(k1 * 0.5, 0, k1 * 1.1);
      if (m.dieT < 1.6 && Math.random() < 0.3) emit(m.pos.x, y, m.pos.z, 3, 0xffb050, 1.6, 0.4, -6, 1.2);
      return;
    }
  if(m.type==='rejeton'){// sursaut, il se retourne, les pattes se recroquevillent en tressautant
    const j=Math.sin(Math.min(1,m.dieT/.45)*Math.PI)*.55;g.position.set(m.pos.x,j,m.pos.z);g.rotation.x=0;g.rotation.z=e1*Math.PI*.95;
    const tw=Math.max(0,1-m.dieT/1.8);k.legs.forEach(l=>{l.hip.rotation.z=l.s*(-e1*1.15)+Math.sin(t*34+l.ph)*.2*tw;l.hip.rotation.y=l.base*(1-e1*.5)});
    k.arms.forEach(a=>{a.fa.rotation.x=1.15+e1*1.2;a.sh.rotation.x=e1*.4});k.mand.forEach(q=>q.mg.rotation.y=-q.s*.9)}
  else{// les genoux lâchent, puis il bascule en avant
    const k1=Math.min(1,m.dieT/.45),k2=Math.max(0,Math.min(1,(m.dieT-.35)/.55));decrocher(m,dt);m.temoin.visible=false;g.position.set(m.pos.x,m.haut-k1*.42,m.pos.z);g.rotation.x=0;g.rotation.z=0;
    k.b.rotation.x=k2*k2*1.4;k.tor.rotation.x=.45+k1*.35;k.arms.forEach(a=>a.sh.rotation.x=-k2*1.3);k.hd.rotation.x=k2*.6;k.jaw.rotation.x=.7}}
  return { ajouter, animer, hauteur, creerPendu };
}
