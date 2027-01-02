// Vue visière : les créatures en 3D (Rejeton, Carcasse, Sentinelle), leurs gestes et leur mort.
//
// creerCreatures(X) -> { ajouter(world, pose, n, nom) -> m, animer(m, dt, t, pos), hauteur(m) }
// m : { e (ennemi des règles, src/abordage.js), id, type, zone, x, z (case), pos, tpos (mètres),
//   state: 'dort' | 'combat' | 'mort', lunge, hitT, mk (pièces du modèle) }.
// Matériaux partagés par toutes : à la mort, chacun est remplacé par sa version éteinte.

import { CELL, HT } from './visiereMonde.js';
import { creerAlea } from './alea.js';
import { creerTenues } from './visiereTenues.js';
import { creerGrain } from './visiereGrain.js';
import { ALLURES } from '../data/combatDirect.js';
import { creerArticule } from './visiereArticule.js';

// L'équipage perdu : la chair a tissé les scaphandres au plafond. Tant qu'elle dort, une Carcasse
// pend comme les autres ; réveillée, elle se décroche.
// Un scaphandre pendu est toujours une vraie Carcasse : jamais de faux ennemi dans le décor.
const PENDU = 0.52; // les bottes, au-dessus du sol (mètres)

export function creerCreatures(X) {
  const { THREE, KM, M, kit, mesh, emit, mergeGeometries } = X;
  const articuler = creerArticule(THREE), tenues = creerTenues(THREE);
  const DEAD = new Map(), grain0 = creerGrain(THREE), grain = (m, o) => grain0(m, { ...o, etat: X.patine?.etat }); grain(KM.essaim, { lisere: 0.4, loin: 1 }); if (KM.nid?.map) grain(KM.nid);
  { const d = KM.essaim.clone(); d.color.set(0x6a6460); DEAD.set(KM.essaim, grain(d)); const e = KM.oeil.clone(); e.emissiveIntensity = 0.03; DEAD.set(KM.oeil, e); }
  // Les pattes du Rejeton : plus claires que son corps, c'est à elles qu'on lit son élan.
  const patteS = KM.essaim.clone(); patteS.color.setRGB(2.8, 2.3, 1.9); grain(patteS, { lisere: 0.5, loin: 1 }); DEAD.set(patteS, DEAD.get(KM.essaim));
  // Les peaux : la même matière, d'autres teintes. Chacune a sa version de patte et sa version éteinte.
  const PEAUX = Object.fromEntries(Object.entries(ALLURES).map(([type, A]) => [type, A.peaux.map((c) => {
    if (!c) return new Map(); const t = new Map();
    for (const [base, lisere] of [[KM.essaim, 0.4], [patteS, 0.5]]) { const v = base.clone(), d = DEAD.get(base).clone(); v.color.r *= c[0]; v.color.g *= c[1]; v.color.b *= c[2]; d.color.r *= c[0] ** 0.6; d.color.g *= c[1] ** 0.6; d.color.b *= c[2] ** 0.6; grain(v, { lisere, loin: 1 }); DEAD.set(v, grain(d)); t.set(base, v); }
    return t; })]));
  // Sentinelle : l'œil et le phare rouges, éteints à sa mort.
  const oeilS = KM.oeil.clone(); oeilS.emissive.set(0xff3a18); oeilS.emissiveIntensity = 5; { const d = oeilS.clone(); d.emissiveIntensity = 0; DEAD.set(oeilS, d); }
  const gBox = new THREE.BoxGeometry(1, 1, 1);

const clair=o=>{o.traverse(q=>{if(q.material===KM.essaim)q.material=patteS});return o};
function makeRejeton(){const g=new THREE.Group(),b=new THREE.Group();g.add(b);const E=(n,p)=>{const o=kit(n,.4);p.add(o);return o},Gr=(p,x,y,z,sx=1)=>{const o=new THREE.Group();o.position.set(x,y,z);o.scale.x=sx;p.add(o);return o};
  // V4 : il se blinde avec la tôle du vaisseau (art/blender/decor/creatures.py)
  E('rj_corps',b);const ab=Gr(b,0,.5,-.36);const dos=articuler(E('rj_abdomen',ab),[[0,-.04,0],[0,.22,0],[0,.48,-.06],[0,.9,.1]],{flou:.09});const hd=Gr(b,0,.56,.3);E('rj_tete',hd);const mand=[],legs=[],arms=[];
  for(const s of[-1,1]){const mg=Gr(hd,s*.075,-.06,.17,s);E('rj_mandibule',mg);mand.push({mg,s});
    [.16,0,-.18].forEach((z,i)=>{const hip=Gr(b,s*.17,.5,z,s),base=(1-i)*-s*.42;const[ge,ch]=articuler(clair(E('rj_patte',hip)),[[0,0,0],[.318,0,.312],[.585,0,.1],[.8,0,-.5]],{flou:.035});hip.rotation.y=base;legs.push({hip,ge,ch,ph:i*2.1+(s>0?Math.PI:0),base,s})});
    const sh=Gr(b,s*.15,.6,.2,s);E('rj_bras',sh);const fa=Gr(sh,.1,.2,.12);E('rj_faux',fa);fa.rotation.x=1.15;arms.push({sh,fa,s})}
  g.scale.setScalar(1.25);return{g,b,legs,arms,mand,hd,ab,dos}}
function makeCarcasse(n0=0){const g=new THREE.Group(),b=new THREE.Group(),porte=ALLURES.carcasse.tenues[n0%ALLURES.carcasse.tenues.length];g.add(b);const E=(n,p)=>{const o=tenues.porter(kit(n,.4),porte[n]);p.add(o);return o},Gr=(p,x,y,z,sx=1)=>{const o=new THREE.Group();o.position.set(x,y,z);o.scale.x=sx;p.add(o);return o};
  // V4 : un membre d'équipage, dans ce qui reste de son scaphandre
  const bas=new THREE.Group();b.add(bas);E('cc_bassin',bas);const jambes=[[-1,'g'],[1,'d']].map(([s,c])=>{const h=Gr(bas,s*.1,.93,0);E('cc_cuisse_'+c,h);const ge=Gr(h,s*.04,-.4,.075);E('cc_tibia_'+c,ge);return{h,ge,s}});const tor=Gr(b,0,1,0);tor.rotation.x=.45;E('cc_torse',tor);const hd=Gr(tor,0,.84,.05);hd.rotation.x=-.3;E('cc_tete',hd);const jaw=Gr(hd,0,-.08,.08);E('cc_machoire',jaw);
  const arms=[];for(const s of[-1,1]){const sh=Gr(tor,s*.3,.65,0,s);const[co,po]=articuler(E(s>0?'cc_bras_g':'cc_bras',sh),s>0?[[.03,0,0],[.085,-.09,-.4],[.04,-.41,-.86],[.04,-.5,-1.05]]:[[.02,0,-.02],[.065,-.09,-.4],[.03,-.36,-.76],[.04,-.47,-1]],{flou:s>0?.09:.06});arms.push({sh,co,po,s,plie:-.12})}
  return{g,b,tor,arms,hd,jaw,jambes,grow:[]}}
  // Drone de sécurité : un œil blindé sous une hélice carénée, deux canons jumelés, le regard rouge.
  function makeSentinelle() {
    const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
    const piece = (nom, x, sx = 1) => { const o = kit(nom, 0.4), p = new THREE.Group(); o.traverse((q) => { if (q.material === KM.oeil) q.material = oeilS; }); p.position.x = x; p.scale.x = sx; p.add(o); b.add(p); return p; };
    piece('sn_corps', 0); const queue = piece('sn_queue', 0), anneaux = articuler(queue.children[0], [[0, 0, 0], [0, 0.045, -0.17], [0, 0.035, -0.34], [0, -0.015, -0.5], [0, -0.045, -0.62]], { flou: 0.06 }); queue.position.set(0, -0.18, -0.07); // ce qui pend sous la coque
    // Son regard : une lueur que la brume ne mange pas, pour qu'on sache toujours qui vise, même de loin dans le noir.
    const lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.T.glow, color: 0xff4a1c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); lueur.raycast = () => {}; lueur.position.set(0, 0.02, 0.34); b.add(lueur);
    return { g, b, queue, anneaux, lueur, canons: [-1, 1].map((s) => piece('sn_canon', s * 0.47, s)) };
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
// Filaments : des fibres tordues, rouge sombre, presque noires par endroits, où passe un nerf pâle.
  const matLien = (() => {
    const al = creerAlea(88), c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#3a110d'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 70; i++) { const y = al() * 128, e = 1 + al() * 5, k = al(); x.strokeStyle = k < 0.5 ? `rgba(14,5,4,${0.3 + al() * 0.4})` : k < 0.9 ? `rgba(110,40,28,${0.15 + al() * 0.3})` : `rgba(190,140,104,${0.2 + al() * 0.3})`; x.lineWidth = e; for (const d of [-128, 0, 128]) { x.beginPath(); x.moveTo(0, y + d); x.bezierCurveTo(40, y + d + 16, 90, y + d - 16, 128, y + d); x.stroke(); } }
    const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.wrapS = m.wrapT = THREE.RepeatWrapping; m.repeat.set(5, 1); m.anisotropy = 4;
    const plat = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); plat.needsUpdate = true;
    return grain(new THREE.MeshStandardMaterial({ map: m, normalMap: plat, roughness: 0.42, metalness: 0, envMapIntensity: M.org.envMapIntensity }), { maille: 0.7, force: 0.8 });
  })();
  // Voyant du scaphandre, sur la poitrine : il bat encore.
  function temoin(tor) { const o = new THREE.Mesh(gBox, matTemoin); o.scale.set(0.035, 0.018, 0.02); o.position.set(0.2, 0.52, 0.2); tor.add(o); return o; }
  const liens = (n) => { const o = new THREE.Mesh(LIENS[n % 3], matLien); o.position.y = HT; o.rotation.y = n * 2.1; o.castShadow = true; return o; };
  // Jambes : p, la phase du pas ; v, l'allure (0 à 1) ; plie, les genoux qui lâchent ; traine, elles pendent derrière.
  function marcher(k, p, v, plie = 0, traine = 0) {
    for (const j of k.jambes) { const q = p + (j.s > 0 ? Math.PI : 0), libre = (1 - plie) * (1 - traine); j.h.rotation.x = (-Math.sin(q) * 0.52 * v + j.s * 0.05) * libre - plie * 0.3 + traine * 1.25; j.ge.rotation.x = (0.06 + Math.max(0, Math.cos(q)) * 0.95 * v) * libre + plie * 1.8 + traine * (0.35 + 0.15 * j.s); j.h.rotation.z = j.s * 0.03 * libre; }
  }
  function pendre(k, t, n) { // membres ballants, tête tombée
    k.tor.rotation.set(0.16, 0, Math.sin(t * 0.4 + n) * 0.03); k.hd.rotation.set(0.62, 0, Math.sin(t * 0.31 + n * 2) * 0.06); k.jaw.rotation.x = 0.4;
    for (const j of k.jambes) { j.h.rotation.x = 0.06 + j.s * 0.1 + Math.sin(t * 0.45 + n + j.s) * 0.03; j.ge.rotation.x = 0.28 + j.s * 0.08; }
    for (const a of k.arms) { a.sh.rotation.x = 0.12 + Math.sin(t * 0.5 + n + a.s) * 0.05; a.plie = a.co.rotation.x = -0.1 - Math.sin(t * 0.5 + n + a.s - 0.8) * 0.06; a.po.rotation.x = -0.12; }
  }
  // Les articulations suivent toujours avec un peu de retard : c'est ce retard qui donne le poids.
  function coudes(k, dt, vise, vite = 9) { for (const a of k.arms) { const v = vise(a); a.plie += (v - a.plie) * Math.min(1, dt * vite * (a.s > 0 ? 0.75 : 1)); a.co.rotation.x = a.plie; a.po.rotation.x = -0.1 + (v - a.plie) * 0.8; } }
  // L'échine et la queue ondulent d'anneau en anneau. tend : relevées ; bat : ampleur ; vite : allure.
  const onduler = (os, t, n, tend, bat, vite = 1.9) => os.forEach((o, i) => { o.rotation.x = tend + Math.sin(t * vite + n - (i + 1) * 0.9) * bat; o.rotation.y = 0; o.rotation.z = Math.cos(t * vite * 0.72 + n * 2 - (i + 1) * 0.8) * bat; });
  const remuer = (os, t, n, tend, bat, vite) => os.forEach((o, i) => { o.rotation.x = tend + Math.sin(t * vite * 0.6 + n - i) * bat * 0.4; o.rotation.y = Math.sin(t * vite + n - i * 0.9) * bat; });
  const FAIRE = { rejeton: makeRejeton, carcasse: makeCarcasse, sentinelle: makeSentinelle };
  const hauteur = (m) => (m.type === 'rejeton' ? 0.6 : m.type === 'carcasse' ? 1.2 : 1.45);

  function ajouter(world, { e, zone, x, z, ox, oz }, n, nom) {
    const pos = new THREE.Vector3(x * CELL + ox, 0, z * CELL + oz);
    const m = { e, id: e.id, n, nom, type: e.type, zone, x, z, home: pos.clone(), pos, tpos: pos.clone(), state: 'dort', hitT: 0, dieT: 0, lunge: 0, lettre: '', get pv() { return e.pv; }, mk: FAIRE[e.type](n), world };
    singulariser(m, n); m.mk.g.position.copy(pos); m.mk.g.rotation.y = Math.random() * 6; m.rang = new THREE.Group(); m.rang.matrixAutoUpdate = false; m.rang.add(m.mk.g); world.add(m.rang); // rang : caché derrière une porte close (visiere.js)
    if (e.type === 'carcasse') { m.liens = liens(n); m.liens.position.x = pos.x; m.liens.position.z = pos.z; m.rang.add(m.liens); m.temoin = temoin(m.mk.tor); m.haut = PENDU; m.vy = 0; m.yaw = m.mk.g.rotation.y; }
    m.mk.g.traverse((o) => { if (o.isMesh) { o.userData.mob = m; o.castShadow = true; } });
    return m;
  }

  // Pas deux pareilles : la peau, la taille, une tête ou un bras plus gros, et parfois ce qui a poussé en trop.
  function singulariser(m, n) {
    const A = ALLURES[m.type], al = creerAlea(907 + n * 131 + m.type.length), k = m.mk, entre = ([a, b]) => a + al() * (b - a), peau = PEAUX[m.type][(n + (al() < 0.3 ? 1 : 0)) % A.peaux.length];
    k.g.scale.multiplyScalar(entre(A.taille)); k.hd?.scale.multiplyScalar(entre(A.tete)); for (const a of k.arms || []) a.sh.scale.multiplyScalar(entre(A.bras));
    if (n % 2 && m.type !== 'rejeton') k.g.scale.x *= -1; // une sur deux en miroir : le gros bras, la chair qui déborde changent de côté
    for (const [ou, nom, p, r, t] of A.excroissances[(n * 2 + 1) % A.excroissances.length]) { const o = kit(nom, 0.4); o.position.set(...p); o.rotation.set(...r); o.scale.setScalar(t); (ou === 'dos0' ? k.dos[1] : k[ou]).add(o); }
    if (m.type === 'rejeton' && A.excroissances[(n * 2 + 1) % A.excroissances.length][0]?.[0] === 'dos0') m.bosse = 0.08; // mort, il repose sur ses lames
    k.g.traverse((o) => { if (o.isMesh && peau.has(o.material)) o.material = peau.get(o.material); });
  }

  const _md = new THREE.Vector3(), _ml = new THREE.Vector3();
  // Les Rejetons bondissent d'une case à l'autre, les Carcasses titubent, les Sentinelles glissent.
  function animer(m, dt, t, cible) {
    const g = m.mk.g;
    if (m.state === 'mort') { deathAnim(m, dt, t); return; }
    if (m.ia && (m.state !== 'dort' || m.ia.rode)) { animerDirect(m, dt, t); return; }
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
      if (m.state === 'dort') { g.position.y = PENDU; g.rotation.x = 0; g.rotation.y = m.yaw + Math.sin(t * 0.17 + m.n) * 0.08; m.mk.b.scale.set(1, 1, 1); pendre(m.mk, t, m.n); return; }
      decrocher(m, dt); g.position.y += m.haut;
    }
    g.rotation.x = m.type === 'rejeton' ? -hop * 0.5 + kb * 0.6 : kb * 0.4;
    if (m.state === 'dort') m.mk.b.scale.set(1, 1 + Math.sin(t * 1.5 + m.n) * 0.03, 1); else m.mk.b.scale.set(1, 1, 1);
    idleAnim(m, t, mv || m.lunge > 0, lu, hop);
  }
  // En direct (src/cerveaux.js) : le corps suit ce que fait la créature, geste par geste.
  function animerDirect(m, dt, t) {
    const g = m.mk.g, b = m.mk.b, a = m.ia, k = a.k, M_ = a.mode, prep = M_ === 'prepare' ? k : M_ === 'feinte' ? Math.sin(k * Math.PI) * 0.75 : 0, lever = M_ === 'sursaut' && a.t >= a.delai, tasse = lever ? Math.sin(Math.min(1, k / 0.38) * Math.PI) : 0, // au réveil : elle se tasse d'un coup, puis se dresse et hurle
      cri = M_ === 'crie' ? Math.min(1, Math.sin(k * Math.PI) * 1.6) : lever && k > 0.3 ? Math.min(1, Math.sin((k - 0.3) / 0.7 * Math.PI) * 1.5) : 0, saut = M_ === 'ecart' ? Math.sin(k * Math.PI) : 0, att = M_ === 'attaque' ? k : -1, las = M_ === 'repos' ? 1 - Math.max(0, Math.min(1, (k - 0.55) / 0.45)) ** 2 : 0, halete = las * Math.sin(t * 8 + m.n), /* le coup parti, elle reste emportée par son poids et souffle : c'est le moment de tirer */ tit = M_ === 'titube' ? Math.sin(k * Math.PI) : 0, cogne = a.frappe > 0 ? Math.sin((0.3 - a.frappe) / 0.3 * Math.PI) : 0;
    if (M_ === 'gaine') return; if (m.hitT > 0) m.hitT -= dt; const kb = m.hitT > 0 ? m.hitT / 0.15 : 0, v = Math.min(1, a.allure / 2.2), sx = Math.sin(a.cap), sz = Math.cos(a.cap); m.tpos.copy(m.pos);
    m.phase = (m.phase || m.n) + dt * (m.type === 'rejeton' ? 5 + a.allure * 4.2 : 1.6 + a.allure * 3.1); const p = m.phase, tr = (prep * prep + cri * 0.7) * Math.sin(t * 60) * 0.02;
    // Un corps qui réagit : chaque balle le secoue et il se remet, il penche dans ses virages, sa tête vous suit.
    if (m.hitT > (m.hitP || 0)) { m.sv = (m.sv || 0) + 5; m.rv = (m.rv || 0) + (Math.random() < 0.5 ? -5 : 5); } m.hitP = m.hitT; { const e = Math.min(dt, 0.04); for (const [q, w] of [['sp', 'sv'], ['rp', 'rv']]) { m[w] = (m[w] || 0) + (-(m[q] || 0) * 150 - (m[w] || 0) * 11) * e; m[q] = (m[q] || 0) + m[w] * e; } }
    const tourne = Math.atan2(Math.sin(a.cap - g.rotation.y), Math.cos(a.cap - g.rotation.y)); m.penche = (m.penche || 0) + (Math.max(-0.3, Math.min(0.3, tourne * 1.2)) * v - (m.penche || 0)) * Math.min(1, dt * 6);
    const flaire = m.state === 'dort' ? (v < 0.15 ? 1 : 0.3) : 0, alerte = m.state === 'dort' && a.eveil > 0.3 ? 1 : 0; m.flaire = (m.flaire || 0) + (flaire * (1 - alerte) - (m.flaire || 0)) * Math.min(1, dt * 3);
    let vers = 0; if (a.vu && m.state !== 'dort') { vers = Math.atan2(a.vu.x - m.pos.x, a.vu.z - m.pos.z) - g.rotation.y; vers = Math.max(-1, Math.min(1, Math.atan2(Math.sin(vers), Math.cos(vers)))); } else vers = Math.sin(t * 0.9 + m.n * 2) * 0.6 * m.flaire; m.regard = (m.regard || 0) + (vers - (m.regard || 0)) * Math.min(1, dt * (m.type === 'carcasse' ? 5 : 12));
    const o_ = m.ouvre = (m.ouvre || 0) + ((m.state === 'dort' && a.travail ? 1 : 0) - (m.ouvre || 0)) * Math.min(1, dt * 4), ronge = o_ * Math.sin(t * 13 + m.n); // à l'ouvrage : penchée sur ce qu'elle ronge ou qu'elle inspecte
    const cote = saut * (Math.sign(a.vx * Math.cos(a.cap) - a.vz * Math.sin(a.cap)) || 1);
    g.rotation.y += Math.atan2(Math.sin(a.cap - g.rotation.y), Math.cos(a.cap - g.rotation.y)) * Math.min(1, dt * 14); g.rotation.x = g.rotation.z = 0;
    if (m.type === 'rejeton') {
      let y = saut * 0.3; if (att >= 0) y = Math.sin(att * Math.PI) * 0.7; if (M_ === 'surgit') { y = (HT - 0.5) * (1 - k * k); g.rotation.z = (1 - k) * Math.PI; }
      const boite = m.mk.legs.length <= 4 ? 0.14 : 0; g.position.set(m.pos.x - sx * kb * 0.12 + tr, y, m.pos.z - sz * kb * 0.12);
      b.position.y = -prep * 0.17 - tasse * 0.14 - las * 0.09 + halete * 0.022 - boite - tit * 0.12 + v * Math.abs(Math.sin(p)) * 0.045 + cri * 0.12 - m.flaire * 0.05; b.rotation.x = -prep * 0.42 - cri * 0.62 + m.flaire * 0.1 + o_ * 0.2 + m.sp * 0.6 + (att >= 0 ? 0.15 + att * 0.4 : 0) + kb * 0.25; b.rotation.z = tit * 0.5 * a.sens - m.penche - cote * 0.4 + m.rp * 0.6 + (boite ? Math.sin(p * 0.5) * 0.14 : 0); b.rotation.y = tit * 0.4; b.scale.set(1, 1, 1);
      for (const l of m.mk.legs) { const s = Math.sin(p + l.ph); if (y > 0.05) { l.hip.rotation.y = l.base * 0.5; l.hip.rotation.z = -l.s * 0.35; l.ge.rotation.z = att >= 0 ? 0.55 - att * 0.7 : 0.2; l.ch.rotation.z = 0.35; } else { // le pied se lève, se replie, se repose ; quand il se tasse, les genoux montent et les pieds restent au sol
          const leve = Math.max(0, Math.cos(p + l.ph)) * v, tape = v < 0.1 ? Math.max(0, Math.sin(t * 2.3 + l.ph * 3) - 0.9) * 2.5 : 0; l.hip.rotation.y = l.base + s * 0.5 * v; l.hip.rotation.z = l.s * (leve * 0.55 + tape * 0.3 + prep * 0.45 + tit * 0.2); l.ge.rotation.z = -leve * 0.5 - tape * 0.4 - prep * 0.42 - tit * 0.35; l.ch.rotation.z = leve * 0.35 - prep * 0.1; } }
      for (const r of m.mk.arms) { r.sh.rotation.x = Math.sin(t * 9 + r.s) * 0.05 - prep * 1.25 - cri * 1.9 + (att >= 0 ? -1.2 + att * 1.7 : 0) - cogne - o_ * 0.85 + ronge * r.s * 0.3; r.fa.rotation.x = 1.15 - prep * 0.9 - (att >= 0 ? 1.1 - att * 0.4 : 0) - cogne; }
      const mo = 0.35 + (prep || att >= 0 ? 0.55 : Math.abs(Math.sin(t * (v > 0.3 ? 18 : 6))) * 0.3) + (M_ === 'sursaut' ? k * 0.5 : 0) + cri * 0.7; for (const q of m.mk.mand) q.mg.rotation.y = -q.s * mo;
      m.mk.hd.rotation.x = Math.sin(t * 3.3 + m.n) * 0.07 + prep * 0.3 + m.flaire * (0.3 + Math.sin(t * 7 + m.n) * 0.08) + ronge * 0.14 - cri * 0.35 - alerte * 0.25; m.mk.hd.rotation.y = m.regard * 0.8; m.mk.ab.scale.setScalar(1 + Math.sin(t * 5 + m.n) * 0.035 + prep * 0.12); remuer(m.mk.dos, t, m.n, prep * 0.4 - (att >= 0 ? 0.3 * (1 - att) : 0), 0.08 + v * 0.13, 3 + v * 6); return;
    }
    if (m.type === 'sentinelle') {
      m.eveil = (m.eveil ?? 0) + (1 - (m.eveil ?? 0)) * Math.min(1, dt * 4); const casse = m.mk.canons.length < 2; if (m.hoquet > 0) m.hoquet -= dt; const hq = m.hoquet > 0 ? Math.sin(m.hoquet * 40) * m.hoquet * 0.5 : 0; m.alt = (m.alt || 0) + (((att >= 0 || prep ? 0.12 : Math.sin(t * 0.8 + m.n * 3) * 0.24) * (m.state === 'dort' ? 0.4 : 1)) - (m.alt || 0)) * Math.min(1, dt * 2.5); // elle monte pour viser, redescend, ne tient jamais en place
      g.position.set(m.pos.x - sx * (kb * 0.1 + (att >= 0 ? 0.12 * (1 - att) : 0)), 0, m.pos.z - sz * (kb * 0.1)); b.position.y = 0.95 + m.eveil * 0.5 + Math.sin(t * 2.1 + m.n) * 0.04 - tit * 0.35 + m.alt + saut * 0.12 + hq * 0.6 + (casse ? Math.sin(t * 9) * 0.02 : 0);
      { const lat = a.vx * Math.cos(a.cap) - a.vz * Math.sin(a.cap); m.virage = (m.virage || 0) + (Math.max(-0.45, Math.min(0.45, -lat * 0.15)) * (1 - saut) - (m.virage || 0)) * Math.min(1, dt * 6); } luire(m, t, m.state === 'dort' ? o_ * (0.16 + 0.12 * Math.max(0, Math.sin(t * 2.4))) : 0.42 * m.eveil * (1 - tit), M_ === 'prepare' ? k : 0);
      b.rotation.x = (1 - m.eveil) * 0.4 + tit * 0.5 + (M_ === 'aveugle' ? 0.35 : 0) - m.sp * 0.5 + m.flaire * 0.18; b.rotation.z = -cote * 0.75 - m.penche + m.rp * 0.7 + hq + Math.sin(t * 1.3 + m.n) * 0.05 + m.virage + tit * 0.6 + (casse ? 0.22 : 0) + tr; b.rotation.y = Math.sin(t * 1.1 + m.n) * 0.8 * m.flaire;
      m.mk.queue.rotation.set((1 - m.eveil) * 0.95 + v * 0.45 + Math.sin(t * 1.9 + m.n) * 0.12 - prep * 0.75 + (att >= 0 ? 0.5 * (1 - att) : 0) + tit * 0.7 + kb * 0.4, 0, Math.sin(t * 1.4 + m.n * 2) * 0.13 - v * 0.25 * a.sens); onduler(m.mk.anneaux, t, m.n, (1 - m.eveil) * 0.3 + v * 0.14 - prep * 0.34 + (att >= 0 ? 0.55 * (1 - att) : 0) + tit * 0.3, 0.14 + v * 0.06 + (casse ? 0.12 : 0), 1.9 + v * 1.5 + tit * 6); for (const c of m.mk.canons) c.position.z = att >= 0 ? -0.14 * (1 - att) : prep * 0.05; return;
    }
    // Carcasse : elle traîne les pieds, lève les bras, abat tout son poids.
    if (m.liens) { m.temoin.visible = (t * 1.4 + m.n * 0.37) % 1 < 0.3; if (M_ !== 'sursaut' || a.t >= a.delai) decrocher(m, dt); }
    const rampe = a.jambes ? 1 : 0; m.rampe = (m.rampe ?? 0) + (rampe - (m.rampe ?? 0)) * Math.min(1, dt * 6); g.position.set(m.pos.x - sx * kb * 0.08 + tr, (m.haut || 0) + Math.abs(Math.sin(p)) * 0.05 * v - m.rampe * 0.52, m.pos.z - sz * kb * 0.08); if (att >= 0) { const l = Math.sin(att * Math.PI) * 0.45; g.position.x += sx * l; g.position.z += sz * l; }
    g.rotation.z = Math.sin(p) * 0.09 * (0.3 + v); b.position.y = 0; b.rotation.set(0, Math.sin(p) * 0.16 * v, tit * 0.25 * a.sens - m.penche * 0.5 + m.rp * 0.35); const ch = m.charge = (m.charge || 0) + ((a.charge > 0 ? 1 : 0) - (m.charge || 0)) * Math.min(1, dt * 6);
    m.mk.tor.rotation.x = 0.45 + ch * 0.3 - cri * 0.85 + tasse * 0.5 + las * 0.52 + halete * 0.075 - m.sp * 1.15 - prep * 0.55 + (att >= 0 ? Math.sin(Math.min(1, att * 1.6) * Math.PI / 2) * 0.75 - 0.55 * (1 - att) : 0) - tit * 0.5 - kb * 0.12 + m.rampe * 0.35; m.mk.tor.rotation.z = Math.sin(p * 0.5) * 0.1 + m.rp * 0.5 + las * 0.16; m.mk.tor.rotation.y = -las * 0.3 + m.regard * 0.3 + m.rp * 0.8;
    // Le gros bras se lève, coude plié, et retombe de tout son poids ; l'autre se tend devant pour attraper. Au sol, elle se hisse d'un bras sur l'autre.
    for (const r of m.mk.arms) { const gros = r.s > 0 ? 1 : 0, bal = Math.sin(p + (gros ? Math.PI : 0)); r.sh.rotation.x = ((gros ? 0.02 : -0.3) + bal * (gros ? 0.24 : 0.38) * (0.35 + v)) * (1 - m.rampe) + m.rampe * (-1.7 + bal * 0.65) - prep * (gros ? 2.5 : 1.35) - ch * (gros ? 0.75 : 1.15) - las * (gros ? 0.75 : 0.3) - halete * 0.06 + cri * 0.5 + m.sp * (gros ? 0.9 : 1.5) - tasse * 0.35 + (att >= 0 ? (gros ? -2.5 * (1 - Math.min(1, att * 2.2)) - 0.5 : -1.35 * (1 - att * 0.5)) : 0) - cogne * 1.5; r.sh.rotation.z = -r.s * (0.1 - Math.abs(m.rp) * 0.8 - cri * 0.85 + prep * (gros ? 0.35 : 0.12)); }
    coudes(m.mk, dt, (r) => (att >= 0 ? -0.08 : -0.28 - Math.max(0, Math.sin(p + (r.s > 0 ? Math.PI : 0) - 0.7)) * 0.5 * (0.3 + v) - prep * (r.s > 0 ? 1.25 : 0.25) - m.rampe * (0.5 + 0.5 * Math.cos(p + (r.s > 0 ? Math.PI : 0))) - tit * 0.5), att >= 0 ? 22 : 9);
    marcher(m.mk, p, att >= 0 ? 0.6 : v, tit * 0.25 + (m.haut > 0 ? 0.15 : 0), m.rampe);
    m.mk.hd.rotation.y = m.regard * 0.7; m.mk.hd.rotation.x = -0.3 + tasse * 0.6 - las * 0.42 + halete * 0.05 - m.sp * 0.8 + kb * 0.3 - tit * 0.3 - cri * 0.4; m.mk.hd.rotation.z = Math.sin(t * 7.3) * Math.sin(t * 1.1) * 0.22; m.mk.jaw.rotation.x = 0.25 + Math.abs(Math.sin(t * 2.2)) * 0.3 + prep * 0.5 + cri * 0.6 + las * 0.25 + halete * 0.15 + ch * 0.25 + (att >= 0 ? 0.5 : 0);
  }
  // Les liens cèdent : elle tombe sur ses bottes, ils se rétractent au plafond.
  function decrocher(m, dt) {
    if (m.haut > 0) { m.vy += dt * 9; m.haut = Math.max(0, m.haut - m.vy * dt); }
    m.liens.scale.y = Math.max(0.3, m.liens.scale.y - dt * 1.6);
  }
  function luire(m, t, force, vise) { const l = m.mk.lueur; l.material.opacity = (force + vise * 0.5) * (m.hoquet > 0 ? 0.3 : 1) * (0.92 + Math.sin(t * 9 + m.n) * 0.08); l.scale.setScalar(0.42 + vise * 0.35); }
  function sentinelleAnim(m, dt, t, mv, lu, kb, look) {
    const { g, b, canons } = m.mk, eveil = m.state !== 'dort';
    m.eveil = (m.eveil ?? 0) + ((eveil ? 1 : 0) - (m.eveil ?? 0)) * Math.min(1, dt * 4);
    g.position.set(m.pos.x - look.x * (lu * 0.18 + kb), 0, m.pos.z - look.z * (lu * 0.18 + kb));
    b.position.y = 0.95 + m.eveil * 0.5 + Math.sin(t * 2.1 + m.n) * 0.04;
    b.rotation.x = (1 - m.eveil) * 0.4 - lu * 0.15; b.rotation.z = Math.sin(t * 1.3 + m.n) * 0.05 + (mv ? 0.12 : 0);
    m.mk.queue.rotation.set((1 - m.eveil) * 0.95 + (mv ? 0.4 : 0) + Math.sin(t * 1.9 + m.n) * 0.12 - lu * 0.4 + kb, 0, Math.sin(t * 1.4 + m.n * 2) * 0.13);
    onduler(m.mk.anneaux, t, m.n, (1 - m.eveil) * 0.3 + (mv ? 0.12 : 0) - lu * 0.3, 0.13); for (const c of canons) c.position.z = -lu * 0.12;
    luire(m, t, eveil ? 0.42 : 0, lu);
    if (!eveil) g.rotation.y += Math.sin(t * 0.5 + m.n) * dt * 0.25;
  }
function idleAnim(m,t,mv,lu=0,hop=0){const k=m.mk,aw=m.state!=='dort';
  if(m.type==='rejeton'){const f=mv?16:2,a=mv?.45:.06;
    k.legs.forEach(l=>{if(hop>.05){l.hip.rotation.y=l.base*.6;l.hip.rotation.z=-l.s*.3*hop/.6;l.ge.rotation.z=.4*hop/.6;l.ch.rotation.z=.3*hop/.6}else{l.hip.rotation.y=l.base+Math.sin(t*f+l.ph)*a;const u=Math.max(0,Math.sin(t*f+l.ph));l.hip.rotation.z=l.s*u*(mv?.5:.03);l.ge.rotation.z=-u*(mv?.45:.05);l.ch.rotation.z=mv?u*.3:0}});remuer(k.dos,t,m.n,lu*.3,aw?.1:.03,aw?4:1.2);
    k.b.position.y=mv?Math.abs(Math.sin(t*16))*.04:0;
    // bras-faux : repliés, qui tremblent quand il est réveillé, et frappent en avant
    k.arms.forEach(a=>{a.sh.rotation.x=-lu*1.1+(aw?Math.sin(t*9+a.s)*.06:0);a.fa.rotation.x=1.15-lu*1.3});
    k.mand.forEach(q=>q.mg.rotation.y=-q.s*(.35+(aw?Math.abs(Math.sin(t*(mv?22:7)))*.35:0)));
    k.hd.rotation.x=aw?Math.sin(t*3.3+m.n)*.08-lu*.3:0;k.ab.scale.setScalar(1+Math.sin(t*(aw?5:1.6)+m.n)*.035)}
  else{const f=mv?3:1;k.tor.rotation.z=Math.sin(t*f)*.12;k.arms.forEach(a=>{a.sh.rotation.x=Math.sin(t*f+a.s)*.35-.2-lu*(a.s>0?1.9:1.3);a.sh.rotation.z=-a.s*.1});coudes(k,1/60,a=>-.3-Math.max(0,Math.sin(t*f+a.s-.7))*.35+lu*.3);k.b.position.y=mv?Math.abs(Math.sin(t*3))*.06:0;marcher(k,t*3,mv?.8:0);
    k.hd.rotation.z=aw?Math.sin(t*7.3)*Math.sin(t*1.1)*.25:.1;k.jaw.rotation.x=.25+(aw?Math.abs(Math.sin(t*2.2))*.35:0)+lu*.5;
    k.grow.forEach((o,i)=>{const s=1+Math.sin(t*2+i*1.7)*.08;o.scale.setScalar(o.userData.r||(o.userData.r=o.scale.x));o.scale.multiplyScalar(s)})}}
  const CHUTE = 0.98, YEUX = new Map([...DEAD].filter(([m]) => m === KM.oeil || m === oeilS)); // CHUTE : le corps d'une Carcasse touche le sol (son bruit est calé dessus, cc-mort)
  // La peau se ternit par paliers, une fois à terre : jamais d'un coup.
  const PALIERS = [...DEAD].filter(([m]) => !YEUX.has(m)).map(([vif, mort]) => { const l = [0.3, 0.6].map((f) => { const m = vif.clone(); m.color.lerp(mort.color, f); return grain(m); }); l.push(mort); return [vif, ...l]; });
  const TERNIR = [0, 1, 2].map((i) => new Map(PALIERS.map((l) => [l[i], l[i + 1]])));
  const eteindre = (g, table) => g.traverse((o) => { if (o.isMesh && table.has(o.material)) o.material = table.get(o.material); });
  function deathAnim(m, dt, t) {
    const g = m.mk.g, k = m.mk; m.dieT += dt; m.pos.lerp(m.tpos, Math.min(1, dt * 3));
    if (!m.dim) {
      m.dim = 1; eteindre(g, YEUX); // les yeux s'éteignent tout de suite ; la peau, quand le corps touche le sol
      m.chute = m.sens || (Math.random() < 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.65); // de quel côté il verse, de -1 à 1
      if (m.type === 'sentinelle') emit(m.pos.x, hauteur(m), m.pos.z, 40, 0xffb050, 3.2, 0.9, -7, 1.8); else X.gicle?.(m.pos.x, hauteur(m), m.pos.z);
      const sp = new THREE.Mesh(X.G.taches[m.type === 'sentinelle' ? 0 : 1], X.M.stain); sp.position.set(m.pos.x, 0.015, m.pos.z); sp.scale.setScalar(0.01); sp.rotation.y = Math.random() * 6; m.world.add(sp); m.splat = sp;
    }
    const sol = m.type === 'carcasse' ? CHUTE : m.type === 'rejeton' ? 0.62 : 0.55, apres = m.dieT - sol; // l'instant du choc
    if (apres >= 0 && !m.tombe) { // tout le poids d'un coup : la poussière se lève, le plancher répond
      m.tombe = true; if (m.type !== 'sentinelle') for (let i = 0; i < 3; i++) emit(m.pos.x, 0.25, m.pos.z, m.type === 'carcasse' ? 12 : 9, [0x5a1410, 0x3a0c0a, 0x7a2a1c][i], 2.2, 0.7, -8, 0.8, 0, 1.1, 0);
      const lourd = m.type === 'carcasse' ? 1 : 0.5, d = X.S?.pos ? Math.hypot(m.pos.x - X.S.pos.x, m.pos.z - X.S.pos.z) : 9;
      for (let i = 0; i < 5; i++) { const a = i * 1.257 + m.n; emit(m.pos.x + Math.cos(a) * 0.4, 0.05, m.pos.z + Math.sin(a) * 0.4, Math.round(6 * lourd), 0x6a5a44, 0.5, 0.75, -0.6, 3.2, Math.cos(a) * 1.7 * lourd, 0.35, Math.sin(a) * 1.7 * lourd); }
      if (X.S) X.S.shake = Math.max(X.S.shake || 0, 0.16 * lourd * Math.max(0, 1 - d / 7));
    }
    while (apres > 0.25 + (m.terne || 0) * 0.55 && (m.terne || 0) < 3) { eteindre(g, TERNIR[m.terne || 0]); m.terne = (m.terne || 0) + 1; }
    const rebond = apres > 0 ? Math.abs(Math.sin(apres * 11)) * Math.exp(-apres * 6.5) : 0, e1 = 1 - (1 - Math.min(1, m.dieT / 0.7)) ** 3;
    { const s = (m.type === 'carcasse' ? 2.9 : 2.2) * (1 - (1 - Math.min(1, Math.max(0, apres) / 2.2)) ** 2) + 0.01; m.splat.scale.set(s, 1, s * (0.8 + 0.2 * Math.sin(m.n))); m.splat.position.x = m.pos.x; m.splat.position.z = m.pos.z; }
    if (m.mk.lueur) m.mk.lueur.material.opacity *= Math.exp(-dt * 9);
    if (m.type === 'sentinelle') { // il décroche, tombe et finit couché sur un canon
      const k1 = Math.min(1, m.dieT / 0.55), y = 1.45 - 1.2 * k1 * k1 + (k1 >= 1 ? Math.max(0, Math.sin((m.dieT - 0.55) * 9)) * 0.12 * Math.max(0, 1 - (m.dieT - 0.55) * 1.5) : 0);
      g.position.set(m.pos.x, 0, m.pos.z); k.b.position.y = y; if (m.ia && k1 < 1) g.rotation.y += dt * 13 * (1 - k1 * 0.5) * (m.chute > 0 ? 1 : -1); /* en vrille */ k.b.rotation.set(k1 * 0.5, 0, k1 * 1.1); k.queue.rotation.set(k1 * 0.7, 0, k1 * 0.75); onduler(k.anneaux, t, m.n, k1 * 0.25, 0.3 * Math.max(0, 1 - m.dieT / 1.2), 14);
      if (k1 < 1) emit(m.pos.x, y, m.pos.z, 2, 0x4a4038, 0.5, 1.1, 0.6, 1.5); if (m.dieT < 2.6 && Math.random() < dt * (m.dieT < 1.6 ? 9 : 3)) emit(m.pos.x, y, m.pos.z, 4, 0xffb050, 1.6, 0.4, -6, 1.2);
      return;
    }
  if(m.type==='rejeton'){// sursaut, il se retourne, les pattes se recroquevillent en tressautant
    const j=Math.sin(Math.min(1,m.dieT/.45)*Math.PI)*.55;g.position.set(m.pos.x,j+e1*(.86*g.scale.y/1.25+(m.bosse||0))-rebond*.06,m.pos.z);g.rotation.x=0;g.rotation.z=(m.chute>0?1:-1)*(e1*Math.PI*.95+rebond*.1);
    const tw=Math.max(0,1-m.dieT/1.8);k.legs.forEach(l=>{l.hip.rotation.z=l.s*e1*(.55+.2*Math.sin(l.ph*5))+Math.sin(t*34+l.ph)*.16*tw;l.hip.rotation.y=l.base*(1-e1*.5);l.ge.rotation.z=-e1*(1.25+.25*Math.sin(l.ph*7))+Math.sin(t*41+l.ph*2)*.2*tw;l.ch.rotation.z=-e1*.55});k.dos.forEach(o=>{o.rotation.x=-e1*.4;o.rotation.y*=.9});
    k.arms.forEach(a=>{a.fa.rotation.x=1.15+e1*1.2;a.sh.rotation.x=e1*.4});k.mand.forEach(q=>q.mg.rotation.y=-q.s*.9)}
  else{// les genoux lâchent, puis il bascule en avant
    // Chacune à sa façon : une épaule part la première, le corps pivote en tombant, accélère, cogne, rebondit à peine.
    const c=m.chute,k1=Math.min(1,m.dieT/.5)**1.6,q=Math.max(0,Math.min(1,(m.dieT-.42)/(CHUTE-.42))),k2=q*q*(.35+.65*q),v=1-Math.min(1,Math.max(0,apres)/.5);decrocher(m,dt);m.temoin.visible=false;
    if(m.capMort===undefined)m.capMort=g.rotation.y;g.rotation.y=m.capMort+c*.55*k2;
    g.position.set(m.pos.x,m.haut-k1*.42*(1-k2)+k2*(m.dos?.07:.2)+rebond*.05,m.pos.z);marcher(k,0,0,k1*(1-k2));g.rotation.x=0;g.rotation.z=0;
    k.b.rotation.x=k2*1.5-rebond*.07;k.b.rotation.z=c*(.16*k1*(1-k2)+.13*k2);k.tor.rotation.x=.45+k1*.35-k2*.72+rebond*.1;k.tor.rotation.z=c*(k1*.22-k2*.12);
    if(m.dos){k.b.rotation.x=-k2*1.5+rebond*.07;k.tor.rotation.x=.45-k1*.75+k2*.25}
    k.arms.forEach(a=>{const p=a.s*c>0?1:.55;a.sh.rotation.x=m.dos?-k1*1.25*(1-k2)-k2*(p===1?3.3:-.12)+rebond*.25:-k2*(a.s>0?1.5:.9)*(.7+.3*p)-(1-k2)*k1*.35*p+rebond*.22;a.sh.rotation.z=-a.s*(k2*.35+k1*(1-k2)*.18*p)});coudes(k,dt,a=>-.15-k1*(1-k2)*.5-k2*(m.dos?.1:a.s>0?.25:.7),7);
    k.hd.rotation.x=k1*(1-k2)*.5-k2*.25+rebond*.3;k.hd.rotation.z=k2*.5*(c>0?1:-1)+c*.2*k1*(1-k2);k.jaw.rotation.x=.7}}
  return { ajouter, animer, hauteur, liberer() { articuler.liberer(); tenues.liberer(); } };
}
