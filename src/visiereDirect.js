// Combat en direct dans la visière : l'arme, le souffle retenu, l'esquive, les portes, et ce qu'on lit
// à l'écran. Les créatures pensent dans src/cerveaux.js ; leurs gestes : src/visiereCreatures.js.
// Chiffres et textes : data/combatDirect.js. Branché par src/visiere.js, qui garde la marche, la
// fouille et le rendu ; le combat à temps figé reste intact à côté (réglage combatEpave).
//
// creerDirect(K) -> { charger(mode), liberer(), actif, calme, maj(dt), rythme(dt) -> facteur du monde,
//   pas (allure du joueur par rapport au monde), mouvement(v), sens (souris), yeux, zoom, ralenti,
//   touche(code, bas), souris(bouton, bas), reveiller(liste), entrer(zone), basculerPorte(cle), presPorte(D), essai }

import { creerCerveaux } from './cerveaux.js';
import { ENNEMIS_ABORDAGE } from '../data/ennemisAbordage.js';
import { TEXTES_ABORDAGE } from '../data/textesAbordage.js';
import { ARME, ARMES, SOUFFLE, CALME, CORPS, SENS, OUTILS, CREATURES, VIE, FUT, TEXTES_DIRECT as T } from '../data/combatDirect.js';
import { DESTINS } from '../data/destins.js';
import { creerFeu } from './cockpitFeu.js';
import { creerRechargement } from './rechargement.js';
import { CELL, HT } from './visiereMonde.js';

const CSS = `#direct{position:absolute;inset:0;pointer-events:none;display:none}
#app.direct #direct{display:block}#app.direct #ret,#app.direct #etqs .etq{display:none!important}
#app.direct.combat :is(#acts,#pad){display:none!important}#app.direct.combat :is(#mapw,#top){display:block!important}#app.direct.combat :is(#mks,#tour,#barre){display:none!important}
#app.direct.combat #bUse.on{display:block!important}#app.direct.combat #bag{display:none!important}
#app.direct.combat #radio{bottom:max(15%,calc(3% + 88px*var(--tx)))}#app.direct.combat #help{display:none}
#rt{position:absolute;left:50%;top:50%}
#rt i{position:absolute;background:#ffe2b0;box-shadow:0 0 3px #000;transition:opacity .12s}
#rt i:nth-child(1),#rt i:nth-child(2){width:9px;height:2px;top:-1px}#rt i:nth-child(3),#rt i:nth-child(4){width:2px;height:9px;left:-1px}
#rt u{position:absolute;left:-1.5px;top:-1.5px;width:3px;height:3px;border-radius:50%;background:#fff3dc;box-shadow:0 0 3px #000}
#rt.cible i{background:#ff6a4a}
#coche{position:absolute;left:50%;top:50%;width:34px;height:34px;transform:translate(-50%,-50%) rotate(45deg);opacity:0}
#coche::before,#coche::after{content:'';position:absolute;background:linear-gradient(90deg,currentColor 32%,transparent 32% 68%,currentColor 68%);left:0;right:0;top:15.5px;height:3px}#coche::after{transform:rotate(90deg)}
#coche{color:#fff3dc}#coche.fort{color:#ffb347}#coche.fin{color:#ff4a3a}#coche.on{animation:coche .28s ease-out}
@keyframes coche{0%{opacity:1;scale:1.5}40%{opacity:1;scale:1}100%{opacity:0}}
#qui{position:absolute;left:50%;top:calc(50% + 46px);transform:translateX(-50%);text-align:center;font-size:calc(16px*var(--tx));color:var(--ivo);opacity:0;transition:opacity .2s;text-shadow:0 1px 3px #000}
#qui.on{opacity:1}#qui div{width:120px;height:4px;margin:3px auto 0;background:rgba(0,0,0,.6)}#qui div b{display:block;height:100%;background:#ff5a42;transition:width .15s}
#chg{position:absolute;right:6.5%;bottom:9%;opacity:0;transition:opacity .3s;text-align:right;color:var(--amb2);text-shadow:0 0 8px #000,0 1px 3px #000}
#app.direct.combat #chg{opacity:1}#chg b{font:700 calc(46px*var(--tx))/1 'Barlow Semi Condensed',sans-serif}#chg small{font-size:calc(21px*var(--tx));color:var(--ivo);margin-left:6px}#chg.bas b{color:#ff6a4a}
#chg p{display:flex;gap:5px;justify-content:flex-end;margin:8px 0 0;height:16px}#chg p i{width:8px;height:16px;background:var(--amb2);clip-path:polygon(0 0,100% 0,100% 100%,25% 100%,0 80%)}#chg.sec small,#chg.sec p i{color:#ff6a4a}#chg.sec p i{background:#ff6a4a}
#chg div{height:4px;width:130px;margin:6px 0 0 auto;background:rgba(0,0,0,.55);opacity:0}#chg div i{display:block;height:100%;background:var(--amb)}#chg.rc div{opacity:1}
#sfl{position:absolute;left:50%;top:calc(50% + 88px);transform:translateX(-50%);width:210px;text-align:center;font-size:calc(16px*var(--tx));color:#e8dcc4;opacity:0;transition:opacity .25s;text-shadow:0 1px 3px #000}
#sfl.on{opacity:1}#sfl div{height:4px;margin-top:4px;background:rgba(0,0,0,.55)}#sfl div i{display:block;height:100%;margin:0 auto;background:#e8dcc4}
#poche{position:absolute;left:50%;bottom:max(7%,calc(3% + 32px*var(--tx)));transform:translateX(-50%);display:none;gap:8px;white-space:nowrap}#app.direct.combat #poche,#app.direct.prise #poche{display:flex}#app.direct.prise :is(#acts,#maphint){display:none!important}#app.direct.prise #radio{bottom:max(15%,calc(3% + 88px*var(--tx)))}
#poche span{padding:6px 12px;background:rgba(14,9,4,.8);border:1px solid rgba(255,179,71,.35);border-radius:3px;color:var(--ivo);font-size:calc(16px*var(--tx));text-shadow:none}#poche span.zero{opacity:.35}#poche kbd{font:600 calc(16px*var(--tx)) 'Barlow Semi Condensed',sans-serif;color:var(--amb);margin-right:7px}
#poche span.piege{background:rgba(120,40,12,.95);border-color:#ff9a5a}
#conseil{position:absolute;left:50%;top:12%;transform:translateX(-50%);max-width:min(620px,80vw);padding:8px 18px;background:rgba(14,9,4,.86);border-left:3px solid var(--amb);color:#fff6e6;font-size:calc(17px*var(--tx));text-align:center;text-shadow:none;opacity:0;transition:opacity .3s}#conseil.on{opacity:1}
#arcs{position:absolute;left:50%;top:50%;width:0;height:0}#arcs i{position:absolute;left:-150px;top:-150px;width:300px;height:300px;border-radius:50%;opacity:0;background:conic-gradient(from -22deg,transparent,#ff4a2a 22deg,transparent 44deg);-webkit-mask:radial-gradient(closest-side,transparent 91%,#000 92%);mask:radial-gradient(closest-side,transparent 91%,#000 92%)}
#arcs i.coup{left:-190px;top:-190px;width:380px;height:380px;-webkit-mask:radial-gradient(closest-side,transparent 82%,#000 84%);mask:radial-gradient(closest-side,transparent 82%,#000 84%)}
#evl{position:absolute;left:50%;top:27%;transform:translateX(-50%);width:190px;text-align:center;font-size:calc(16px*var(--tx));color:#e8dcc4;opacity:0;transition:opacity .3s;text-shadow:0 1px 3px #000}#evl.on{opacity:1}#evl div{height:5px;margin-top:4px;background:rgba(0,0,0,.55)}#evl div i{display:block;height:100%;background:linear-gradient(90deg,#ffcf8a,#ff4a2a)}
/* Le casque n'a pas de fenêtres : des mots posés sur la vitre, et c'est tout. Au doigt, les boutons gardent leur fond. */
#app.direct:not(.doigt) :is(#bag,#poche span:not(.piege)){background:none;border-color:transparent;text-shadow:0 1px 3px #000,0 0 8px rgba(0,0,0,.9)}#app.direct:not(.doigt) #bag{padding-left:0}
#app.direct:not(.doigt) #poche{gap:16px}#app.direct:not(.doigt) #poche span{padding:6px 4px}#app.direct:not(.doigt) #poche kbd{opacity:.8}
#app.direct #map{border:0;border-radius:50%;background:radial-gradient(closest-side,rgba(6,5,4,.62) 62%,transparent)}
#app.direct #radio{background:linear-gradient(90deg,rgba(8,6,4,.74) 60%,transparent)}#app.direct #compass{border-bottom-color:transparent}
#app.direct #conseil{border:0;background:linear-gradient(90deg,transparent,rgba(8,6,4,.78) 16%,rgba(8,6,4,.78) 84%,transparent);padding:8px 44px}
#app.direct #tip{border:0;background:rgba(8,6,4,.72)}#app.direct:not(.doigt) #bUse{background:none;border-color:transparent;text-shadow:0 1px 3px #000,0 0 8px rgba(0,0,0,.9);font-size:calc(19px*var(--tx))}#app.direct:not(.doigt) #bUse small{color:#17120c;background:#e9dcc4;border-radius:3px;padding:2px 9px;text-shadow:none;margin-left:10px}
@media (max-height:520px){#chg b{font-size:28px}#conseil{font-size:calc(16px*var(--tx))}#poche span{padding:3px 8px;font-size:calc(16px*var(--tx))}}
`;
const HTML = `<div id="arcs"></div><div id="rt"><i></i><i></i><i></i><i></i><u></u></div><div id="coche"></div>
<div id="qui"><span></span><div><b></b></div></div><div id="evl"><span>Ça remue</span><div><i></i></div></div>
<div id="conseil"></div><div id="sfl"><span></span><div><i></i></div></div><div id="poche"></div>
<div id="chg"><b></b><small></small><div><i></i></div><p></p></div>`;

export function creerDirect(K) {
  const { THREE, S, SFX, camera, gun, enMain, muzzle, flashSprite, trPool, emit, ichor, flash, scene, racine, jouerSon, ou, toast, X } = K, geste = creerRechargement({ THREE, enMain, camera });
  const $ = (id) => racine.getElementById(id);
  { const st = document.createElement('style'); st.textContent = CSS; racine.append(st); const d = document.createElement('div'); d.id = 'direct'; d.innerHTML = HTML; $('hud').append(d); }
  $('sfl').firstElementChild.textContent = T.etats.souffle;
  const app = $('app'), rt = $('rt').children;
  let AR = ARME, nomArme = ''; // l'arme en main : data/combatDirect.js
  let C = null, actif = false, calme = false, jeu = null, mob = [], bouches = [], membres = [], ralenti = 0, zoom = 0, pas = 1, tCombat = 0;
  const P = {}; // le joueur
  const zero = () => Object.assign(P, { balles: AR.chargeur, tir: 0, recharge: 0, vise: false, gachette: false, souffle: SOUFFLE.reserve, retient: false, epuise: false, esquive: 0, invul: 0, reposEsq: 0, dx: 0, dz: 0, doux: false, bas: 0, recul: 0, disp: 0, arme: 0, vu: {}, quiT: 0, qui: null, calmeT: 0, conseilT: 0, renfort: 0, tir0: 0, tangRecul: 0 });
  zero();

  // --- Ce qui se voit dans la scène : impacts, trait de visée, lueur du coup qui vient, membres ---
  const impG = new THREE.CircleGeometry(0.045, 8), impM = new THREE.MeshBasicMaterial({ color: 0x060403, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const impacts = Array.from({ length: 28 }, () => { const o = new THREE.Mesh(impG, impM); o.visible = false; scene.add(o); return o; }); let nImp = 0;
  const traitM = () => new THREE.MeshBasicMaterial({ color: 0xff2a14, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const traitG = new THREE.BoxGeometry(1, 1, 1, 1, 1, 8).translate(0, 0, 0.5); { const p = traitG.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(Math.pow(1 - p.getZ(i), 0.6), i * 3, i * 3 + 3); traitG.setAttribute('color', new THREE.BufferAttribute(c, 3)); } // il se perd en arrivant sur vous, sans bout coupé net
  const traits = [0, 1].map(() => { const o = new THREE.Mesh(traitG, traitM()); o.visible = false; o.frustumCulled = false; scene.add(o); return o; });
  const lueurs = [0, 1, 2].map(() => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.T.glow, color: 0xff5a20, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); scene.add(o); return o; });
  const ray = new THREE.Raycaster(), nul = new THREE.Vector2(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), nor = new THREE.Matrix3();
  const cadreM = new THREE.MeshStandardMaterial({ color: 0x2b2723, roughness: 0.7, metalness: 0.6 }), noirM = new THREE.MeshBasicMaterial({ color: 0x010101 });
  const trouG = new THREE.PlaneGeometry(0.7, 0.7).rotateX(Math.PI / 2), fondre = (l) => { const g = X.mergeGeometries(l); l.forEach((x) => x.dispose()); return g; };
  const lamesG = fondre([0, 1, 2, 3, 4, 5].map((i) => new THREE.BoxGeometry(0.66, 0.02, 0.05).rotateX(0.6).translate(0, -0.02, -0.28 + i * 0.112)));
  const cadreG = fondre([0, 1, 2, 3].map((i) => new THREE.BoxGeometry(0.8, 0.06, 0.07).rotateY(i > 1 ? Math.PI / 2 : 0).translate([0, 0, 0.37, -0.37][i], -0.02, [0.37, -0.37, 0, 0][i])));
  // Une bouche d'aération par salle : c'est par là qu'ils tombent. La grille saute à la première fois.
  function poserBouches() {
    const N = K.N(); bouches = [];
    for (const id in N.zones) for (const [k, [x, z]] of N.zones[id].cases.entries()) {
      if (k % 2 || N.zones[id].t === 'S') continue;
      const g = new THREE.Group(), grille = new THREE.Group(), s = (x * 7 + z * 13) % 4; g.position.set(x * CELL + [-0.9, 0.9, -0.9, 0.9][s], HT - 0.03, z * CELL + [-0.9, -0.9, 0.9, 0.9][s]);
      g.add(new THREE.Mesh(trouG, noirM), new THREE.Mesh(cadreG, cadreM), grille); grille.add(new THREE.Mesh(lamesG, cadreM)); K.monde().ranger(g, [x, z]); bouches.push({ g, grille, x: g.position.x, z: g.position.z, ouverte: false });
    }
  }
  const bouche = (m) => bouches.reduce((a, b) => (!a || (b.x - m.pos.x) ** 2 + (b.z - m.pos.z) ** 2 < (a.x - m.pos.x) ** 2 + (a.z - m.pos.z) ** 2 ? b : a), null);
  // Un morceau arraché part en l'air, rebondit et reste au sol.
  function arracher(o, dx, dz) { if (!o?.parent) return; K.monde().world.attach(o); o.traverse((q) => { delete q.userData.mob; }); membres.push({ o, vx: dx * 2.4 + (Math.random() - 0.5) * 2, vy: 2.6 + Math.random() * 1.6, vz: dz * 2.4 + (Math.random() - 0.5) * 2, r: (Math.random() - 0.5) * 14, t: 0 }); }

  // --- Créatures : chaque pièce touchée sait ce qu'elle est ---
  function adopter(m) {
    C.adopter(m); m.tpos.copy(m.pos); const k = m.mk, mettre = (g, part, ref) => g?.traverse((o) => { if (o.isMesh) { o.userData.part = part; o.userData.ref = ref; } });
    mettre(k.b, 'corps');
    if (m.type === 'rejeton') { mettre(k.ab, 'dos'); mettre(k.hd, 'tete'); for (const l of k.legs) mettre(l.hip, 'patte', l); }
    if (m.type === 'carcasse') { mettre(k.b.children[0], 'jambes'); mettre(k.tor, 'corps'); mettre(k.hd, 'tete'); for (const a of k.arms) mettre(a.sh, 'bras', a); }
    if (m.type === 'sentinelle') for (const c of k.canons) mettre(c, 'canon', c);
    return m;
  }
  const vivants = () => mob.filter((m) => m.state === 'combat');
  const hote = {
    eveil(m) { conseil('eveil'); for (const [t, f] of [['rejeton', SFX.screech], ['carcasse', SFX.groan], ['sentinelle', SFX.reveil]]) if (m.type === t) f(m.pos); S.shake = Math.max(S.shake, 0.18); if (!P.vu.dit) { P.vu.dit = 1; K.dire(T.eveilles[Math.floor(Math.random() * T.eveilles.length)]); } },
    son(n, m) {
      if (n === 'prepare') { conseil(m.type); SFX.voix(m, 'menace'); }
      if (n === 'attaque') { if (m.type === 'sentinelle') jouerSon('tir-sentinelle', ou(m.pos)); else SFX.voix(m, 'coup'); } if (n === 'chute') { SFX.hit(m.pos); emit(m.pos.x, 0.1, m.pos.z, 24, 0x9a8a70, 2, 0.6, -2, 3); S.shake = Math.max(S.shake, 0.2); }
      if (n === 'cri') { const h = Math.random() * 5 - 2; jouerSon(m.type === 'carcasse' ? 'cc-eveil' : 'rj-eveil', { ...ou(m.pos), hauteur: h }); vivants().filter((w) => w !== m && w.type !== 'sentinelle').slice(0, 2).forEach((w, i) => plusTard(0.45 + i * 0.35 + Math.random() * 0.2, () => { if (w.state === 'combat') SFX.voix(w, 'menace'); })); /* les autres répondent */ S.shake = Math.max(S.shake, 0.1); }
      if (n === 'charge') { SFX.voix(m, 'menace'); if (((m.pos.x - S.pos.x) * -Math.sin(S.yaw) + (m.pos.z - S.pos.z) * -Math.cos(S.yaw)) < 0) arc(m, '', 0.8); }
      if (n === 'ecart') { if (m.type !== 'sentinelle') SFX.pasMob(m.pos); emit(m.pos.x, 0.06, m.pos.z, 7, 0x9a8a70, 1.1, 0.5, -2, 1.6); }
      if (n === 'ouvrage') { const o = ou(m.pos); if (m.type === 'sentinelle') jouerSon('station-tic', { ...o, hauteur: 3 }); else { jouerSon('grincement', { ...o, hauteur: 7 + Math.random() * 4, volume: (o.volume ?? 1) * 0.35 }); emit(m.pos.x + Math.sin(m.ia.cap) * 0.7, 0.5, m.pos.z + Math.cos(m.ia.cap) * 0.7, 3, 0xffb060, 1, 0.25, -5, 1); } }
      if (n === 'eveil' && Math.random() < 0.5) SFX.pasMob(m.pos);
    },
    frappe(m) { const ab = K.ab(); ab.main.subir(ENNEMIS_ABORDAGE[m.type].degats * C.degats(m) * (calme ? CALME.degats : 1), m.e); K.blessure(m); arc(m, 'coup', 1.1); K.noter(); },
    tir(m, touche) { const tr = trPool[K.trace() % trPool.length], a = tr.tl.geometry.attributes.position, h = m.mk.b.position.y; a.setXYZ(0, m.pos.x, h, m.pos.z); const L = touche ? 1 : 1.6; a.setXYZ(1, m.pos.x + (m.ia.visee.x - m.pos.x) * L, h + (1.45 - h) * L, m.pos.z + (m.ia.visee.z - m.pos.z) * L); const fu = touche ? null : futVise(m); if (fu) { a.setXYZ(1, fu.x, 0.5, fu.z); sauter(fu); } a.needsUpdate = true; tr.a = 1.6; emit(m.pos.x, h, m.pos.z, 12, 0xff5030, 2, 0.25, 0, 3); jouerSon('tir-pied', { ...ou(m.pos), hauteur: -5 }); if (!touche) { flash(0.08, 0xff5030); S.shake = Math.max(S.shake, 0.1); } },
    porte(k, casse) { const D = K.portes()[k]; SFX.hit(D.mid); S.shake = Math.max(S.shake, 0.14); emit(D.mid.x, 1.2, D.mid.z, 14, 0xffb060, 2.4, 0.5, -6, 1.5); if (casse) { toast(T.porte.cede); SFX.hit(D.mid); S.shake = 0.35; } },
    gaine(m, quand) {
      const b = bouche(m); if (quand === 'part') { m.mk.g.visible = false; if (!P.vu.gaine) { P.vu.gaine = 1; toast(T.gaine); } jouerSon('gaine', ou(m.pos)); emit(m.pos.x, HT - 0.2, m.pos.z, 20, 0x9a8a70, 1, 0.7, -3, 2); return; }
      if (quand === 'annonce') { if (b) { m.pos.x = b.x; m.pos.z = b.z; m.x = Math.round(b.x / CELL); m.z = Math.round(b.z / CELL); } jouerSon('gaine', { ...ou(m.pos), hauteur: 2 }); m.poussiere = 0.95; return; }
      m.mk.g.visible = true; m.poussiere = 0; if (b && !b.ouverte) { b.ouverte = true; arracher(b.grille, 0, 0); } SFX.screech(m.pos);
    },
    calme(m) { m.tpos.copy(m.pos); m.home?.copy(m.pos); },
  };
  // Là où les créatures s'affairent : devant ce qui se fouille ou s'allume, du côté du milieu de la case.
  const ouvrages = () => K.objets().filter((h) => h.zone !== 'S' && !h.hidden && h.pose.genre !== 'grille').map((h) => {
    const { x, z } = h.o.position, cx = h.cell[0] * CELL, cz = h.cell[1] * CELL, dx = cx - x, dz = cz - z, d = Math.hypot(dx, dz), e = VIE.ouvrage.ecart, [ux, uz] = d > 0.3 ? [dx / d, dz / d] : [0, 1]; return { x: x + ux * e, z: z + uz * e, tx: x, tz: z, zone: h.zone };
  });
  const effet = () => DESTINS[K.N().destin]?.effet || {}; // ce qui est arrivé ici change la règle, un peu
  function conseil(id) { if (id === 'destin' && (jeu?.direct || !DESTINS[K.N().destin]?.conseil)) return; if (id === 'depart' && jeu?.direct) { plusTard(4, () => conseil('depart')); return; } if (P.vu[`c${id}`] || (P.conseilT > 0 && id === 'eveil')) return; P.vu[`c${id}`] = 1; const e = $('conseil'); e.textContent = id === 'destin' ? DESTINS[K.N().destin].conseil : T.lecons[id]; e.classList.add('on'); P.conseilT = jeu?.direct ? 4.5 : 6; }

  // --- L'arme ---
  const enPrise = () => K.prise();
  function direction(d) { ray.setFromCamera(enPrise() ? nul : K.souris, camera); const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * d; v1.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(camera.quaternion); ray.ray.direction.add(v1).normalize(); ray.far = AR.portee; }
  const touchables = (m) => m.state !== 'mort' && m.ia.mode !== 'gaine' && m.mk.g.visible;
  function viser(tous) { const l = []; for (const m of mob) if (touchables(m)) l.push(m.mk.g); for (const b of K.murs()) l.push(b); for (const f of K.monde().FUTS) if (!f.saute) l.push(f.o); const t = ray.intersectObjects(l, true).filter((h) => h.distance <= AR.portee); return tous ? t : t[0] || null; }
  // Une balle qui frôle compte : la marge est plus large en mode calme.
  function presque(max) {
    let mieux = null, n = max; for (const m of mob) { if (!touchables(m)) continue; v2.copy(m.mk.g.position); v2.y += X.creatures.hauteur(m); v2.sub(ray.ray.origin); const d = v2.length(), a = d > AR.portee ? 9 : v2.angleTo(ray.ray.direction), marge = Math.atan(0.3 / d); if (a - marge < n && C.voit(S.pos, m.pos)) { n = a - marge; mieux = m; } }
    return mieux;
  }
  function tirer() {
    if (P.recharge > 0 || P.tir > 0 || K.gele()) return;
    if (P.balles <= 0) { if (reserve() <= 0) { conseil('plus'); crosse(); return; } P.tir = 0.3; jouerSon('tir-vide'); conseil('vide'); recharger(); return; }
    P.balles--; S.munitions--; P.tir = AR.cadence; P.tir0 = 0.5; const marche = Math.min(1, S.marche || 0);
    direction((P.vise ? AR.dispersionVisee : AR.dispersion + marche * AR.dispersionMarche) * (1 + P.disp)); P.disp = Math.min(1.6, P.disp + 0.3);
    const [teinte, lueur] = AR.eclat || [0xffc070, 1], haut = ralenti > 0.5 ? -5 : 0; muzzle.color.set(teinte); muzzle.intensity = 16; flashSprite.material.color.set(teinte).multiplyScalar(2.6); flashSprite.material.opacity = lueur; flashSprite.rotation.z = Math.random() * 6; flashSprite.scale.setScalar(0.7 + Math.random() * 0.6);
    P.recul = 1; const r = AR.recul * (P.vise ? 0.6 : 1) * (calme ? 0.5 : 1); S.tang = Math.min(1.25, S.tang + r); P.tangRecul += r; S.yaw = S.yawT += (Math.random() - 0.5) * r * 0.7;
    jouerSon(AR.son || 'tir-pied', { hauteur: haut }); SFX.queue(haut); S.shake = Math.max(S.shake, AR.secousse || 0.05); flashSprite.getWorldPosition(v3);
    C.bruit(S.pos.x, S.pos.z, AR.bruit, mob); if (AR.eventail) trancher(); else percuter();
    if (P.balles <= 0) plusTard(0.35, recharger);
  }
  const gueule = new THREE.Vector3();
  // Un seul projectile : une balle, un rivet (il traverse), un arc (il saute).
  function percuter() {
    gueule.copy(v3); const tous = viser(true), hit = tous[0] || null; let bout = hit ? hit.point : v2.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 20).clone(), m = hit?.object.userData.mob, part = hit?.object.userData.part, ref = hit?.object.userData.ref;
    if (!m) { const p = presque(calme ? 0.05 : 0.008); if (p) { m = p; part = 'corps'; ref = null; bout = v2.copy(p.mk.g.position).setY(p.mk.g.position.y + X.creatures.hauteur(p)).clone(); } }
    // Le rivet ressort : la créature suivante sur la même ligne, avant le premier mur.
    let apres = null; if (AR.perce && m) for (const h of tous) { const q = h.object.userData.mob; if (!q) break; if (q !== m) { apres = h; break; } }
    if (AR.perce && m && !apres) { // de justesse : à moins d'une demi-épaule de la ligne, elle prend aussi
      const d = ray.ray.direction, n = Math.hypot(d.x, d.z) || 1, loin = (q) => ((q.pos.x - S.pos.x) * d.x + (q.pos.z - S.pos.z) * d.z) / n; let mieux = 9;
      for (const q of mob) { if (q === m || !touchables(q)) continue; const l = loin(q) - loin(m); if (l > 0.3 && l < mieux && Math.abs((q.pos.x - S.pos.x) * d.z - (q.pos.z - S.pos.z) * d.x) / n < 0.42 && C.voit(S.pos, q.pos)) { mieux = l; const o = q.mk.g.position.clone(); o.y += X.creatures.hauteur(q); apres = { point: o, object: { userData: { mob: q, part: 'corps', ref: null } } }; } }
    }
    if (AR.saut) eclair(gueule, bout); else { const fin = apres ? apres.point : bout, tr = trPool[K.trace() % trPool.length], a = tr.tl.geometry.attributes.position; a.setXYZ(0, gueule.x, gueule.y, gueule.z); a.setXYZ(1, fin.x, fin.y, fin.z); a.needsUpdate = true; tr.a = 0.8; }
    emit(gueule.x, gueule.y, gueule.z, 5, AR.eclat?.[0] || 0xffc070, 2, 0.15, 0, 4);
    const fut = !m && hit?.object.userData.fut; if (fut) sauter(fut);
    if (m) {
      const dx = ray.ray.direction.x, dz = ray.ray.direction.z; toucher(m, part, ref, bout);
      if (AR.recule && m.state !== 'mort' && m.type !== 'sentinelle') { const av = m.pos.clone(), n = Math.hypot(dx, dz) || 1; m.pos.x += dx / n * AR.recule; m.pos.z += dz / n * AR.recule; C.contenir(m.pos, av, CREATURES[m.type].rayon); }
      if (apres) { const u = apres.object.userData; toucher(u.mob, u.part, u.ref, apres.point, AR.force * AR.perce); }
      if (AR.saut) sauterArc(m, bout);
    } else if (hit && !fut) { jouerSon('ricochet', ou(bout)); marquer(hit); }
  }
  // L'arc passe d'une créature à ses voisines.
  function sauterArc(m, de) {
    const l = mob.filter((q) => q !== m && touchables(q) && Math.hypot(q.pos.x - m.pos.x, q.pos.z - m.pos.z) < AR.saut.portee && C.voit(m.pos, q.pos)).sort((a, b) => a.pos.distanceTo(m.pos) - b.pos.distanceTo(m.pos)).slice(0, AR.saut.combien), dep = de.clone();
    l.forEach((q, i) => plusTard(0.06 + i * 0.07, () => { if (!touchables(q)) return; const la = q.mk.g.position.clone(); la.y += X.creatures.hauteur(q); eclair(dep, la); ray.ray.direction.copy(la).sub(dep).setY(0).normalize(); toucher(q, 'corps', null, la, AR.force * AR.saut.part); }));
  }
  // La découpeuse : une lame de plasma à plat. Une créature prend autant de traits qu'il en passe par elle.
  function trancher() {
    gueule.copy(v3); const { traits: n, angle } = AR.eventail, face = ray.ray.direction.clone(), haut = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), pris = new Map(); let son = null; foyer.visible = true; tFeu = Math.max(tFeu, 0.6);
    for (let i = 0; i < n; i++) {
      ray.ray.direction.copy(face).applyAxisAngle(haut, (i / (n - 1) - 0.5) * angle); const hit = viser(), d = hit ? hit.distance : AR.portee, u = hit?.object.userData, v = ray.ray.direction.clone();
      for (let k = 1; k <= 5; k++) { const q = k / 5; feu.flamme(v1.copy(camera.position).addScaledVector(v, Math.min(d, 4.5)).sub(gueule).multiplyScalar(q).add(gueule), 0.06 + q * 0.17, 0.2 + q * 0.14, v2.copy(v).multiplyScalar(3.5), 0); }
      if (u?.mob) { const c = pris.get(u.mob) || { n: 0, f: 0, part: null, hit }; c.n++; c.f += 1 - 0.5 * Math.min(1, d / AR.portee); if (!c.part || (c.part === 'corps' && u.part !== 'corps')) { c.part = u.part; c.ref = u.ref; c.hit = hit; } pris.set(u.mob, c); } else if (u?.fut) sauter(u.fut); else if (hit) { marquer(hit, 5); son = hit; }
    }
    ray.ray.direction.copy(face); if (!pris.size) { const p = presque(calme ? 0.05 : 0.01); if (p && p.pos.distanceTo(S.pos) < AR.portee) { const o = p.mk.g.position.clone(); o.y += X.creatures.hauteur(p); pris.set(p, { f: 2, part: 'corps', ref: null, hit: { point: o } }); } }
    for (const [m, c] of pris) toucher(m, c.part, c.ref, c.hit.point.clone(), AR.force * c.f); if (son && !pris.size) jouerSon('ricochet', ou(son.point));
  }
  // Ce qu'un tir laisse sur le mur : un impact, et des étincelles qui jaillissent de la surface, vers nous.
  function marquer(hit, combien = 14) {
    const o = impacts[nImp++ % impacts.length]; o.visible = true; v1.copy(hit.face.normal).applyNormalMatrix(nor.getNormalMatrix(hit.object.matrixWorld)); if (v1.dot(ray.ray.direction) > 0) v1.negate(); o.position.copy(hit.point).addScaledVector(v1, 0.012);
    const p = o.position, jet = (n, c, e, vie, g, f) => emit(p.x + v1.x * 0.03, p.y + v1.y * 0.03, p.z + v1.z * 0.03, n, c, e, vie, g, 1.1, v1.x * f, v1.y * f + 0.5, v1.z * f); jet(combien, 0xffc880, 2.6, 0.3, -5, 2.9); jet(combien >> 1, 0xff9a40, 1.7, 0.95, -9, 1.8);
    o.lookAt(v2.copy(o.position).add(v1)); o.scale.setScalar(0.7 + Math.random() * 0.7);
  }
  // Un arc électrique : un ruban brisé, redessiné à chaque image tant qu'il dure.
  const NA = 13, arcs = Array.from({ length: 5 }, () => { const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NA * 6), 3)); for (let i = 0; i < NA - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 2.7, 3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); o.frustumCulled = false; o.visible = false; scene.add(o); return { o, t: 0, a: new THREE.Vector3(), b: new THREE.Vector3() }; }); let nEclair = 0;
  function eclair(de, vers) { for (let i = 0; i < 2; i++) { const e = arcs[nEclair++ % arcs.length]; e.a.copy(de); e.b.copy(vers); e.t = 0.16 + i * 0.05; e.fin = i; tordre(e); } emit(vers.x, vers.y, vers.z, 16, 0xe4f0f6, 3, 0.25, -4, 1.2); }
  const pa = new THREE.Vector3(), cote = new THREE.Vector3(), axe = new THREE.Vector3();
  function tordre(e) {
    const P3 = e.o.geometry.attributes.position, L = e.a.distanceTo(e.b), h = () => (Math.random() - 0.5) * Math.min(0.5, L * 0.13); axe.copy(e.b).sub(e.a).normalize(); cote.copy(camera.position).sub(e.a).cross(axe).normalize();
    for (let i = 0; i < NA; i++) { const k = i / (NA - 1), m = Math.sin(k * Math.PI) ** 0.5, l = (e.fin ? 0.006 : 0.013) * (0.6 + Math.random() * 0.8); pa.copy(e.a).lerp(e.b, k); pa.x += h() * m; pa.y += h() * m; pa.z += h() * m; P3.setXYZ(i * 2, pa.x + cote.x * l, pa.y + cote.y * l, pa.z + cote.z * l); P3.setXYZ(i * 2 + 1, pa.x - cote.x * l, pa.y - cote.y * l, pa.z - cote.z * l); }
    P3.needsUpdate = true; e.o.visible = true; e.o.material.opacity = Math.min(1, e.t * 9);
  }
  // Les munitions : S.munitions compte tout, chargeur compris. Les caisses en rendent (src/visiere.js).
  const reserve = () => Math.max(0, S.munitions - P.balles);
  // Coup de crosse : court, lourd, il repousse. À sec, c'est ce qui reste.
  function crosse() {
    if (!actif || P.tir > 0 || P.crosse > 0 || K.gele()) return; P.crosse = P.tir = AR.crosse.repos; P.recharge = 0; jouerSon('esquive'); S.shake = Math.max(S.shake, 0.08);
    plusTard(0.13, () => {
      direction(0); let c = null, n = AR.crosse.portee; for (const m of mob) { if (!touchables(m)) continue; const x = m.pos.x - S.pos.x, z = m.pos.z - S.pos.z, d = Math.hypot(x, z); if (d < n && (x * -Math.sin(S.yaw) + z * -Math.cos(S.yaw)) / (d || 1) > 0.6 && C.voit(S.pos, m.pos)) { n = d; c = m; } } C.bruit(S.pos.x, S.pos.z, 4, mob); if (!c) return;
      const ici = c.mk.g.position.clone(); ici.y += X.creatures.hauteur(c); ici.lerp(camera.position, 0.15); S.shake = 0.3; ray.ray.direction.set(c.pos.x - S.pos.x, 0, c.pos.z - S.pos.z).normalize(); const dx = ray.ray.direction.x, dz = ray.ray.direction.z; toucher(c, 'corps', null, ici, AR.crosse.force);
      if (c.state !== 'mort') { const av = c.pos.clone(); c.pos.x += dx * 0.5; c.pos.z += dz * 0.5; C.contenir(c.pos, av, CREATURES[c.type].rayon); c.ia.vx = dx * 3; c.ia.vz = dz * 3; }
    });
  }
  function toucher(m, part, ref, ici, force = AR.force) {
    if (AR.membres && (part === 'patte' || part === 'jambes' || part === 'bras' || part === 'canon')) force *= AR.membres; if (AR.machine && m.type === 'sentinelle') force *= AR.machine;
    const ab = K.ab(); if (m.type === 'sentinelle' && part === 'corps') { v1.copy(ici); m.mk.b.worldToLocal(v1); if (v1.z > 0.1 && Math.abs(v1.x) < 0.2) part = 'tete'; }
    const dormait = m.state === 'dort', r = C.blesser(m, part, K.stats().degats * force * (dormait ? 2 : 1)), dx = ray.ray.direction.x, dz = ray.ray.direction.z;
    // La machine fait des étincelles ; la chair gicle vers nous, et goutte.
    if (m.type === 'sentinelle') { emit(ici.x, ici.y, ici.z, r.critique ? 22 : 13, 0xffc880, 2.6, 0.3, -5, 1.1, -dx * 2.6, 0.6, -dz * 2.6); emit(ici.x, ici.y, ici.z, r.critique ? 12 : 6, 0xff9a40, 1.8, 0.9, -9, 1.1, -dx * 1.6, 0.8, -dz * 1.6); }
    else ichor.gicler(v2.copy(ici).addScaledVector(ray.ray.direction, -0.12), (r.membre ? 0.62 : r.critique ? 0.5 : 0.34) * Math.min(1, Math.max(0.35, ici.distanceTo(camera.position) / 2.8)), ray.ray.direction);
    m.hitT = 0.15; jouerSon(m.type === 'sentinelle' ? 'impact-tole' : r.critique ? 'impact-os' : 'impact-chair', ou(m.pos)); if (r.membre) jouerSon('membre', ou(m.pos));
    if (dormait) C.reveillerSalle(m, mob);
    ab.main.tirer(m.e, r.n); const mort = m.e.mort; if (!mort && !dormait && (r.critique || r.membre || Math.random() < 0.4)) SFX.voix(m, 'mal');
    if (r.membre) { arracherMembre(m, r.membre, ref, dx, dz); K.chiffre(m, T.membre[r.membre]); } else if (r.critique && !P.vu.crit) { P.vu.crit = 1; K.chiffre(m, T.critique); }
    if (mort) { m.sens = Math.max(-1, Math.min(1, ((ici.x - m.pos.x) * -dz + (ici.z - m.pos.z) * dx) * 5)) || 0; if (Math.abs(m.sens) < 0.3) m.sens = 0; /* il verse du côté touché */ { const pres = Math.hypot(m.pos.x - S.pos.x, m.pos.z - S.pos.z) < 2.9, l = pres ? 1.1 : m.type === 'rejeton' ? 0.8 : 0.5; m.dos = pres && m.type === 'carcasse'; /* de près, le coup la renverse sur le dos : jamais à travers la visière */ m.tpos.copy(m.pos).add(v1.set(dx * l, 0, dz * l)); } C.contenir(m.tpos, m.pos, 0.4); if (m.type !== 'sentinelle') { m.mk.b.position.set(0, 0, 0); m.mk.b.rotation.set(0, 0, 0); } m.mk.g.rotation.x = 0; K.tomber(m); C.deuil(m, mob); if (P.qui === m) P.quiT = 0.6; }
    const c = $('coche'); c.className = mort ? 'fin' : r.critique || r.membre ? 'fort' : ''; void c.offsetWidth; c.classList.add('on'); P.qui = m; P.quiT = mort ? 0.6 : 2.2; K.noter();
  }
  function arracherMembre(m, membre, ref, dx, dz) {
    const k = m.mk, oter = (l, f) => { const i = l.findIndex(f); return i >= 0 ? l.splice(i, 1)[0] : null; };
    if (membre === 'patte') { const l = oter(k.legs, (v) => v === ref) || k.legs.pop(); if (l) arracher(l.hip, dx, dz); }
    if (membre === 'bras') { const a = oter(k.arms, (v) => v === ref) || k.arms.pop(); if (a) arracher(a.sh, dx, dz); }
    if (membre === 'canon') { const c = oter(k.canons, (v) => v === ref) || k.canons.pop(); if (c) arracher(c, dx, dz); }
  }
  function recharger() { if (!actif || P.recharge > 0 || P.balles >= AR.chargeur || K.gele()) return; if (reserve() <= 0) { if (P.balles <= 0) conseil('plus'); return; } P.recharge = AR.recharge; jouerSon('chargeur-sort'); plusTard(AR.recharge * 0.52, () => jouerSon('chargeur-entre')); plusTard(AR.recharge * 0.82, () => jouerSon('culasse')); }
  // Petites attentes au rythme du jeu (elles ralentissent avec lui).
  let attentes = []; const plusTard = (t, f) => attentes.push({ t, f });

  function esquiver() {
    if (P.reposEsq > 0 || K.gele() || S.mt < 1) return; const E = CORPS.esquive, v = K.vit; let dx = v.x, dz = v.y; if (Math.hypot(dx, dz) < 0.6) { dx = Math.sin(S.yaw); dz = Math.cos(S.yaw); } // sans direction : en arrière
    const n = Math.hypot(dx, dz); P.dx = dx / n; P.dz = dz / n; P.esquive = E.duree; P.invul = E.invulnerable; P.reposEsq = E.repos; jouerSon('esquive'); S.shake = Math.max(S.shake, 0.06);
  }
  // Jusqu'où va ce qu'on lance droit devant : le premier mur l'arrête.
  function portee(loin) { let d = 0.4; while (d + 0.4 <= loin && C.voit(S.pos, { x: S.pos.x - Math.sin(S.yaw) * (d + 0.6), z: S.pos.z - Math.cos(S.yaw) * (d + 0.6) })) d += 0.4; return d; }
  function fusee() { if (S.fusees <= 0 || K.gele()) return; S.fusees--; geste.sortir('fusee'); const d = portee(OUTILS.fusee.lancer); K.lancerFusee(d); const x = S.pos.x - Math.sin(S.yaw) * d, z = S.pos.z - Math.cos(S.yaw) * d; plusTard(0.4, () => { C.aveugler(x, z, mob); }); K.noter(); }
  // Le leurre : il vole, rebondit, puis clignote et appelle tant qu'il attire ; les créatures ne l'entendent qu'une fois tombé.
  const appat = geste.copie('leurre'); appat.scale.setScalar(1.5); scene.add(appat); let jet = null;
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff9a3c, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); { const n = halo.geometry.attributes.position.count, c = new Float32Array(n * 3); c.fill(1, 0, 3); halo.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); } halo.visible = false; scene.add(halo); // plein au centre, nul au bord
  function leurre() {
    if (S.leurres <= 0 || K.gele()) return; S.leurres--; geste.sortir('leurre'); const d = portee(OUTILS.leurre.portee), sx = -Math.sin(S.yaw), sz = -Math.cos(S.yaw);
    jet = { t: -0.2, x0: S.pos.x + sz * 0.15, y0: 1.5, z0: S.pos.z - sx * 0.15, x: S.pos.x + sx * d, z: S.pos.z + sz * d, tombe: 0, appel: 0 }; K.noter();
  }
  function suivreLeurre(dt) {
    if (!jet) return; const v = jet, D = 0.5; v.t += dt; if (v.t < 0) return; appat.visible = true;
    if (v.t < D + 0.5) { // un grand arc, puis deux petits rebonds
      const k = Math.min(1, v.t / D), r = v.t - D, h = r < 0 ? v.y0 * (1 - k) + Math.sin(k * Math.PI) * 0.45 : r < 0.3 ? Math.sin(r / 0.3 * Math.PI) * 0.16 : Math.sin((r - 0.3) / 0.2 * Math.PI) * 0.05, f = k * 0.9 + Math.min(1, Math.max(0, r / 0.5)) * 0.1;
      appat.position.set(v.x0 + (v.x - v.x0) * f, 0.02 + h, v.z0 + (v.z - v.z0) * f); const reste = Math.max(0, 1 - v.t / (D + 0.5)); appat.rotation.set(reste * 11, 0, reste * 5);
      if (r >= 0 && !v.tombe) { v.tombe = 1; C.leurrer(v.x, v.z); jouerSon('impact-tole', ou(appat.position)); }
    } else {
      appat.position.set(v.x, 0.02, v.z); appat.rotation.set(0, 0, 0); v.appel -= dt; const fin = D + OUTILS.leurre.duree; const bat = v.t > fin ? 0 : Math.max(0, 1 - ((v.t * 1.9) % 1) * 1.8); appat.userData.feu.emissiveIntensity = bat * 4; halo.visible = bat > 0; halo.position.set(v.x, 0.03, v.z); halo.material.opacity = bat * 0.5; halo.scale.setScalar(0.7 + (1 - bat) * 0.5);
      if (v.appel <= 0 && v.t < fin - 0.6) { v.appel = 1.7; jouerSon('leurre', ou({ x: v.x, z: v.z })); emit(v.x, 0.12, v.z, 10, 0xffb050, 1.6, 0.5, -3, 1.4); }
      if (v.t > fin) { emit(v.x, 0.1, v.z, 8, 0xff8a3c, 1, 0.5, -4, 1); jet = null; } // éteint, il reste par terre
    }
  }
  function pieges() {
    const N = K.N(), ici = K.lab(S.x, S.z), l = [], dans = (z) => vivants().filter((m) => m.ia.mode !== 'gaine' && K.lab(m.x, m.z) === z);
    if (S.purge && ici !== N.purge) { const d = dans(N.purge); if (d.length) l.push({ id: 'purge', zone: N.purge, d }); }
    for (const z of S.grilles) if (ici !== z) { const d = dans(z); if (d.length) l.push({ id: 'grille', zone: z, d }); }
    return l;
  }
  function piege() {
    const p = pieges()[0]; if (!p || K.gele()) return;
    if (p.id === 'purge') { SFX.alarm(); SFX.purge(); K.souffle(); for (const m of p.d) { m.tpos.copy(m.pos); m.tpos.z -= 8; K.ab().main.tirer(m.e, m.e.pv); K.tomber(m); } K.purgerRenforts(); flash(0.25, 0xff3020); } else {
      S.grilles.delete(p.zone); for (let i = 0; i < 6; i++) plusTard(i * 0.14, () => { K.eclairs(p.d, p.zone); jouerSon('arc'); }); plusTard(0.7, () => { for (const m of p.d) if (m.state === 'combat') { K.ab().main.tirer(m.e, K.stats().degats * OUTILS.grille.tirs); if (m.e.mort) { m.tpos.copy(m.pos); K.tomber(m); } } K.noter(); });
    }
    K.noter();
  }
  function basculerPorte(k) { const D = K.portes()[k]; if (!D || D.verrou || D.casse) return; D.shut = !D.shut; D.tient ??= 4; SFX.door(); C.bruit(S.pos.x, S.pos.z, 3.5, mob); }

  // --- Touches et souris. Renvoie vrai si la touche a servi. ---
  function touche(code, bas) {
    if (!actif) return false;
    if (code === 'ShiftLeft' || code === 'ShiftRight') { if (bas && !P.retient && !P.epuise && !calme) jouerSon('ralenti'); P.retient = bas; return true; }
    if (!bas) return false;
    if (code === 'Space') { if (!jeu?.on && K.radio()) return false; esquiver(); return true; }
    if (code === 'KeyC') { P.doux = !P.doux; return true; }
    if (code === 'KeyR') { if (jeu.on || P.balles < AR.chargeur) { recharger(); return true; } return false; }
    if (code === 'KeyF') { piege(); return true; } if (code === 'KeyV') { crosse(); return true; } if (code === 'Digit3') { fusee(); return true; } if (code === 'Digit4') { leurre(); return true; }
    return false;
  }
  function souris(b, bas) { if (!actif) return; if (b === 0) { P.gachette = bas; if (bas) tirer(); } if (b === 2) P.vise = bas; }

  // --- À l'écran ---
  const nArc = []; function arc(m, classe = '', t = 0.3) { let o = nArc.find((a) => a.m === m && a.classe === classe); if (!o) { o = nArc.find((a) => a.t <= 0) || nArc[nArc.push({ e: $('arcs').appendChild(document.createElement('i')) }) - 1]; } Object.assign(o, { m, classe, t, t0: t }); o.e.className = classe; }
  const cache = {}; const mettre = (k, v, f) => { if (cache[k] !== v) { cache[k] = v; f(v); } };
  function ecran(dt) {
    const e = 5 + (P.vise ? 0 : 5) + P.disp * 9 + Math.min(1, S.marche || 0) * 6 + P.bas * -3, w = [-e - 9, e, -e - 9, e]; rt[0].style.left = `${w[0]}px`; rt[1].style.left = `${w[1]}px`; rt[2].style.top = `${w[2]}px`; rt[3].style.top = `${w[3]}px`;
    const s = K.souris; $('rt').style.left = enPrise() ? '50%' : `${(s.x + 1) * 50}%`; $('rt').style.top = enPrise() ? '50%' : `${(1 - s.y) * 50}%`;
    const c = $('chg'); mettre('b', P.balles, (v) => { c.children[0].textContent = v; c.classList.toggle('bas', v <= AR.chargeur * 0.3); }); mettre('res', reserve(), (v) => { c.children[1].textContent = v ? `/ ${v}` : T.etats.sec; c.classList.toggle('sec', v < AR.chargeur); const n = Math.min(10, Math.ceil(v / AR.chargeur)); c.lastElementChild.replaceChildren(...Array.from({ length: n }, (_, i) => { const e = document.createElement('i'); if (i === n - 1 && v % AR.chargeur) e.style.opacity = 0.45; return e; })); }); mettre('rc', P.recharge > 0, (v) => c.classList.toggle('rc', v)); if (P.recharge > 0) c.children[2].firstChild.style.width = `${(1 - P.recharge / AR.recharge) * 100}%`;
    mettre('sf', ralenti > 0.1 || (!calme && P.souffle < SOUFFLE.reserve - 0.05), (v) => $('sfl').classList.toggle('on', v)); $('sfl').lastElementChild.firstChild.style.width = `${(calme ? 1 : P.souffle / SOUFFLE.reserve) * 100}%`;
    P.quiT -= dt; const q = P.quiT > 0 ? P.qui : null; mettre('qon', Boolean(q), (v) => $('qui').classList.toggle('on', v)); if (q) { mettre('qn', q.nom, (v) => { $('qui').firstElementChild.textContent = v; }); $('qui').lastElementChild.firstChild.style.width = `${Math.max(0, q.pv / q.e.pvMax) * 100}%`; }
    const l = pieges()[0], po = [['1', 'Stimpak', K.cmd().stimpaks()], ['3', 'Fusée', S.fusees], ['4', 'Leurre', S.leurres]]; if (!jeu.on) po.splice(1, 0, ['2', 'Batterie', K.cmd().batteries()]);
    mettre('po', `${po.map((v) => v[0] + v[2])}|${l ? l.id + l.d.length : ''}`, () => { $('poche').replaceChildren(...[...(l ? [['F', `${T.piege[l.id]} · ${T.piege.dedans.replace('{n}', l.d.length)}`]] : []), ...po].map(([k, n, x]) => { const d = document.createElement('span'), b = document.createElement('kbd'); b.textContent = k; d.append(b, x === undefined ? n : `${n} ×${x}`); d.className = x === undefined ? 'piege' : x ? '' : 'zero'; return d; })); });
    const ev = Math.max(0, ...mob.filter((m) => m.state === 'dort' && m.ia.d0 < 9).map((m) => m.ia.eveil)); mettre('ev', ev > 0.12, (v) => $('evl').classList.toggle('on', v)); if (ev > 0.12) $('evl').lastElementChild.firstChild.style.width = `${Math.min(1, ev) * 100}%`;
    for (const a of nArc) { a.t -= dt; if (a.t > 0) { const an = Math.atan2(a.m.pos.x - S.pos.x, -(a.m.pos.z - S.pos.z)) + S.yaw; a.e.style.transform = `rotate(${an}rad)`; a.e.style.opacity = Math.min(1, a.t / a.t0 * 1.6) * 0.9; } else if (a.e.style.opacity !== '0') a.e.style.opacity = 0; }
    if (P.conseilT > 0) { P.conseilT -= dt; if (P.conseilT <= 0) $('conseil').classList.remove('on'); }
  }

  // --- Rythme : le monde d'un côté, vous de l'autre ---
  const menace = () => mob.some((m) => m.state === 'combat' && ((m.ia.mode === 'prepare' && m.ia.d < (m.type === 'sentinelle' ? 14 : 6)) || (m.ia.mode === 'attaque' && m.ia.d < 5)));
  function rythme(dt) {
    if (!actif || K.gele()) { pas = 1; return 1; }
    let but = 0;
    if (calme) { P.calmeT = menace() ? CALME.reste : P.calmeT - dt; but = P.calmeT > 0 || P.retient ? 1 : 0; } else {
      if (P.retient && !P.epuise && P.souffle > 0) { but = 1; P.souffle -= dt; if (P.souffle <= 0) P.epuise = true; } else P.souffle = Math.min(SOUFFLE.reserve, P.souffle + dt * SOUFFLE.retour); if (P.epuise && P.souffle > SOUFFLE.seuil * 2) P.epuise = false;
    }
    ralenti += (but - ralenti) * Math.min(1, dt * 9); if (ralenti < 0.004) ralenti = 0;
    const R = calme ? CALME : SOUFFLE, km = 1 + (R.monde - 1) * ralenti, kj = 1 + (R.joueur - 1) * ralenti; pas = kj / km; return km;
  }

  // De vraies boules de feu, qui se déchirent et laissent une fumée noire (les mêmes que dehors).
  const foyer = new THREE.Group(); foyer.visible = false; scene.add(foyer); const feu = creerFeu(THREE, foyer); let tFeu = 0;
  function embraser(x, z) {
    const h = (a, b) => a + Math.random() * (b - a), p = new THREE.Vector3(), v = new THREE.Vector3(); tFeu = 4; foyer.visible = true;
    feu.flamme(p.set(x, 0.8, z), 2.1, 0.5, null, 0.1);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + h(-0.3, 0.3), r = h(0.3, 0.8); feu.flamme(p.set(x + Math.cos(a) * r, h(0.35, 1.5), z + Math.sin(a) * r), h(0.8, 1.4), h(0.6, 1.2), v.set(Math.cos(a) * h(0.8, 2.2), h(0.4, 1.6), Math.sin(a) * h(0.8, 2.2)), h(0.1, 0.5)); }
    for (let i = 0; i < 5; i++) feu.flamme(p.set(x + h(-0.7, 0.7), h(1, 1.9), z + h(-0.7, 0.7)), h(1, 1.6), h(1.8, 3.2), v.set(h(-0.4, 0.4), h(0.1, 0.35), h(-0.4, 0.4)), 1);
  }
  // Un tir de Sentinelle qui vous manque finit dans le premier fût sur sa route.
  function futVise(m) {
    const dx = m.ia.visee.x - m.pos.x, dz = m.ia.visee.z - m.pos.z, n = Math.hypot(dx, dz) || 1; let c = null, loin = AR.portee;
    for (const f of K.monde().FUTS) { if (f.saute) continue; const x = f.x - m.pos.x, z = f.z - m.pos.z, l = (x * dx + z * dz) / n; if (l > 0.5 && l < loin && Math.abs(x * dz - z * dx) / n < FUT.egare && C.voit(m.pos, f)) { c = f; loin = l; } }
    return c;
  }
  // Un fût de carburant saute : le feu prend tout ce qu'il voit autour de lui, créatures, autres fûts, et vous.
  function sauter(f) {
    if (f.saute) return; f.saute = true; K.ab().main.noter(f.id); K.monde().bruler(f);
    const { x, z } = f, d = Math.hypot(x - S.pos.x, z - S.pos.z), vu = C.voit(S.pos, f), pres = Math.max(0, 1 - d / 12);
    emit(x, 0.6, z, 130, 0xffb050, 7, 0.8, -6, 1.5, 0, 2.2, 0); emit(x, 0.5, z, 60, 0xff6a24, 3.6, 0.9, 1.5, 2); emit(x, 0.9, z, 60, 0x2c2620, 1.7, 3, 0.9, 1.6);
    embraser(x, z); boum.position.set(x, 1, z); tBoum = vu ? 1 : 0; gBoum = 1.9; K.eclat(x, z); if (vu && d < 7) flash(0.28 * (1 - d / 9), 0xffa050);
    jouerSon('explosion-grosse', { ...ou(f), volume: 0.5 + pres * 0.5 }); jouerSon('impact-tole', { ...ou(f), hauteur: -6 }); S.shake = Math.max(S.shake, 0.15 + pres * 0.55);
    for (const m of mob) {
      if (!touchables(m)) continue; const dx = m.pos.x - x, dz = m.pos.z - z, e = Math.hypot(dx, dz); if (e > FUT.rayon || !C.voit(f, m.pos)) continue;
      const ici = m.mk.g.position.clone(); ici.y += X.creatures.hauteur(m); ray.ray.direction.set(dx, 0, dz).normalize(); const ux = ray.ray.direction.x, uz = ray.ray.direction.z;
      toucher(m, 'corps', null, ici, FUT.force * (1 - 0.66 * e / FUT.rayon)); if (m.state !== 'mort') { m.ia.vx = ux * 5; m.ia.vz = uz * 5; }
    }
    for (const g of K.monde().FUTS) if (!g.saute && Math.hypot(g.x - x, g.z - z) < FUT.rayon && C.voit(f, g)) plusTard(FUT.chaine, () => sauter(g));
    C.bruit(x, z, FUT.bruit, mob);
    if (d < FUT.rayonHeros && vu && P.invul <= 0) { const ab = K.ab(), n = ab.heros.pvMax * FUT.heros * (1 - 0.6 * d / FUT.rayonHeros) * (calme ? CALME.degats : 1); ab.main.subir(n * n / ab.main.degatsRecus(n), null); /* la même part de vie à toute profondeur */ K.blessure({ pos: v2.set(x, 0, z).clone() }); }
    K.noter();
  }
  // La Sentinelle abattue touche le sol : son cœur saute, un canon part en l'air.
  function eclater(m) {
    m.eclate = true; const h = 0.35, d = Math.hypot(m.pos.x - S.pos.x, m.pos.z - S.pos.z), pres = Math.max(0, 1 - d / 9), an = Math.random() * 6.28;
    emit(m.pos.x, h, m.pos.z, 90, 0xffc070, 5.4, 0.9, -8, 1.2, 0, 1.6, 0); emit(m.pos.x, h, m.pos.z, 20, 0xff6a24, 2.6, 0.55, -2, 2); emit(m.pos.x, h, m.pos.z, 26, 0x3c342c, 1.1, 1.9, 0.7, 1.9);
    const c = m.mk.canons.pop(); if (c) arracher(c, Math.sin(an), Math.cos(an)); boum.position.set(m.pos.x, 0.75, m.pos.z); tBoum = C.voit(S.pos, m.pos) ? 1 : 0; gBoum = 1; K.eclat(m.pos.x, m.pos.z);
    jouerSon('explosion', { ...ou(m.pos), volume: 0.35 + pres * 0.5, hauteur: 5 }); jouerSon('arc', ou(m.pos)); S.shake = Math.max(S.shake, 0.12 + pres * 0.3); if (d < 3) flash(0.1, 0xffa050);
  }
  const boum = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.T.glow, color: 0xffa050, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, opacity: 0, fog: false })); boum.visible = false; scene.add(boum); let tBoum = 0, gBoum = 1;
  // On l'entend voler, tourner, et monter en régime quand elle vise.
  const vol = K.sonContinu('vol'); let tVol = 0;
  function voler() {
    let q = null, dq = 13; for (const m of mob) if (m.type === 'sentinelle' && (m.state === 'combat' || m.ia.rode)) { const d = Math.hypot(m.pos.x - S.pos.x, m.pos.z - S.pos.z); if (d < dq) { dq = d; q = m; } }
    clearTimeout(tVol); if (!q) { vol.regler({ niveau: 0 }); return; } const o = ou(q.pos), a = q.ia;
    vol.regler({ niveau: (1 - dq / 13) ** 1.4 * (q.state === 'combat' ? 1 : 0.45) * (1 - 0.6 * (o.etouffe || 0)), pan: o.pan, etouffe: o.etouffe || 0, vitesse: Math.min(1, a.allure / 3), vise: a.mode === 'prepare' ? a.k : 0 });
    tVol = setTimeout(() => vol.regler({ niveau: 0 }), 500); // jeu en pause : elle se tait
  }

  function maj(dt) {
    if (!actif) return; const dj = dt * pas, enCours = jeu.on;
    mob = K.mobs(); for (const m of mob) if (!m.ia) adopter(m);
    for (const m of mob) if (m.type === 'sentinelle' && m.state === 'mort' && m.tombe && !m.eclate) eclater(m); voler();
    for (const e of arcs) if (e.t > 0) { e.t -= dt; if (e.t > 0) tordre(e); else e.o.visible = false; }
    if (tFeu > 0) { tFeu -= dt; feu.avancer(dt, tFeu); if (tFeu <= 0) foyer.visible = false; }
    if (tBoum > 0 || boum.visible) { tBoum = Math.max(0, tBoum - dt * 2.6); boum.visible = tBoum > 0; boum.material.opacity = tBoum * tBoum; boum.scale.setScalar((1.4 + (1 - tBoum) * 2.6) * gBoum); }
    // Leurs pas : on les entend venir, de la gauche ou de la droite, avant de les voir.
    for (const m of mob) if ((m.state === 'combat' || m.ia.rode) && m.type !== 'sentinelle' && m.ia.mode !== 'gaine' && m.ia.mode !== 'surgit') { const a = m.ia, q = Math.hypot(m.pos.x - (a.px ?? m.pos.x), m.pos.z - (a.pz ?? m.pos.z)); a.px = m.pos.x; a.pz = m.pos.z; a.foulee = (a.foulee || 0) + Math.min(q, 0.5); if (a.foulee > (m.type === 'carcasse' ? 0.8 : 1.3)) { a.foulee = 0; if (m.type === 'carcasse') jouerSon('cc-pas', ou(m.pos)); else SFX.pasMob(m.pos); } }
    if (P.crosse > 0) P.crosse -= dj; P.tir -= dj; P.reposEsq -= dj; P.invul -= dj; P.tir0 -= dj; P.disp = Math.max(0, P.disp - dj * 3.4); P.recul = Math.max(0, P.recul - dj * 7); if (P.esquive > 0) P.esquive -= dj;
    if (P.tangRecul > 0 && !P.gachette) { const r = Math.min(P.tangRecul, dj * 0.16); P.tangRecul -= r; S.tang -= r; } if (!P.gachette && P.tir0 <= -1) P.tangRecul = 0;
    if (P.recharge > 0) { P.recharge -= dj; if (P.recharge <= 0) P.balles = Math.min(AR.chargeur, S.munitions); }
    for (const a of attentes) a.t -= dj; const pretes = attentes.filter((a) => a.t <= 0); if (pretes.length) { attentes = attentes.filter((a) => a.t > 0); for (const a of pretes) a.f(); }
    if (P.gachette) tirer(); if (!enCours && P.balles < AR.chargeur && P.tir0 < -2) recharger();
    P.bas += ((P.doux ? 1 : 0) - P.bas) * Math.min(1, dj * 8); zoom += ((P.vise && P.recharge <= 0 ? 1 : 0) - zoom) * Math.min(1, dj * 13);
    // Les créatures.
    const H = { x: S.pos.x, z: S.pos.z, allure: Math.min(1.2, S.marche || 0), doux: P.doux, lampe: S.lamp, dx: -Math.sin(S.yaw), dz: -Math.cos(S.yaw), intouchable: P.invul > 0, feu: P.tir0 > 0.25, calme };
    C.maj(dt, H, mob);
    let nl = 0, nt = 0;
    for (const m of mob) {
      if (m.state === 'mort') continue; const a = m.ia; a.d0 = Math.hypot(m.pos.x - S.pos.x, m.pos.z - S.pos.z);
      if (m.poussiere > 0) { m.poussiere -= dt; if (Math.random() < dt * 40) emit(m.pos.x + (Math.random() - 0.5) * 0.5, HT - 0.1, m.pos.z + (Math.random() - 0.5) * 0.5, 2, 0x9a8a70, 0.4, 0.8, -4, 1); arc(m); }
      if (m.type === 'sentinelle' && m.state === 'combat' && m.e.pv < m.e.pvMax * 0.45 && Math.random() < dt * 3.5) { const h = m.mk.b.position.y; emit(m.pos.x, h, m.pos.z, 9, 0xffc880, 1.6, 0.5, -8, 1.1); m.hoquet = 0.25; if (Math.random() < 0.3) jouerSon('arc', { ...ou(m.pos), volume: 0.5 }); } // blessée, elle crache des étincelles et hoquette
      if (a.mode === 'prepare') {
        // Hors de vue : un arc rouge dit d'où ça vient.
        if (((m.pos.x - S.pos.x) * H.dx + (m.pos.z - S.pos.z) * H.dz) / (a.d0 || 1) < 0.72) arc(m); if (nl < lueurs.length) { const o = lueurs[nl++], k = a.k; o.position.copy(m.mk.g.position); o.position.x += Math.sin(a.cap) * 0.35; o.position.z += Math.cos(a.cap) * 0.35; o.position.y += m.type === 'carcasse' ? 1.75 : m.type === 'sentinelle' ? m.mk.b.position.y : 0.75; o.material.opacity = k * k * (m.type === 'carcasse' ? 0.35 : 0.7); o.scale.setScalar(0.25 + k * 0.55); }
        if (m.type === 'sentinelle' && nt < traits.length) { const o = traits[nt++], fige = a.t > CREATURES.sentinelle.prepare - CREATURES.sentinelle.fige, h = m.mk.b.position.y; o.visible = true; o.position.set(m.pos.x, h, m.pos.z); v1.set(a.visee.x, 1.15 - P.bas * 0.3, a.visee.z); o.lookAt(v1); const l = Math.max(0.5, o.position.distanceTo(v1) - 0.3), w = fige ? 0.024 : 0.009; o.scale.set(w, w, l); o.material.opacity = fige ? 1 : 0.35 + a.k * 0.4; }
      }
    }
    for (; nl < lueurs.length; nl++) lueurs[nl].material.opacity = 0; for (; nt < traits.length; nt++) traits[nt].visible = false;
    for (const q of membres) { if (q.t > 3) continue; q.t += dt; q.vy -= 11 * dt; const p = q.o.position; p.x += q.vx * dt; p.y += q.vy * dt; p.z += q.vz * dt; q.o.rotation.x += q.r * dt; q.o.rotation.z += q.r * 0.7 * dt; if (p.y < 0.08) { p.y = 0.08; q.vy *= -0.32; q.vx *= 0.5; q.vz *= 0.5; q.r *= 0.4; } }
    // En mode calme, la visée glisse vers la créature la plus proche du viseur.
    if (calme && enPrise() && enCours) { ray.setFromCamera(nul, camera); let c = null, n = CALME.aimant; for (const m of mob) { if (m.state !== 'combat' || !touchables(m) || !C.voit(S.pos, m.pos)) continue; v2.copy(m.mk.g.position); v2.y += X.creatures.hauteur(m); v2.sub(camera.position); const a = v2.angleTo(ray.ray.direction); if (a < n) { n = a; c = v2.clone(); } } if (c) { const y = Math.atan2(-c.x, -c.z), t = Math.atan2(c.y, Math.hypot(c.x, c.z)), e = Math.atan2(Math.sin(y - S.yawT), Math.cos(y - S.yawT)), k = Math.min(1, dj * CALME.force * (P.vise ? 1.6 : 1)); S.yaw = S.yawT += e * k; S.tang += (t - S.tang) * k; } }
    if (!P.vu.cfut && !(P.conseilT > 0) && K.monde().FUTS.some((f) => !f.saute && Math.hypot(f.x - S.pos.x, f.z - S.pos.z) < FUT.vu && (f.x - S.pos.x) * H.dx + (f.z - S.pos.z) * H.dz > 1 && C.voit(S.pos, f))) conseil('fut');
    // Début et fin du combat.
    const n = vivants().length;
    P.renfort -= dt; if (P.renfort <= 0) { P.renfort = 0.6; const m = K.renfort((p) => !C.voit(S.pos, p)); if (m) { adopter(m); mob = K.mobs(); if (enCours) C.eveiller(m, 0.4); } }
    if (n && !jeu.on) { toast(''); Object.assign(jeu, { on: true, direct: true, phase: 'direct', zone: vivants()[0].zone }); app.classList.add('combat'); tCombat = 0; K.noter(); } else if (!n && jeu.on) { tCombat += dt; if (tCombat > 1.1) finir(); } else if (n) tCombat = 0;
    // L'arme en main.
    const cr = P.crosse > 0 ? Math.sin(Math.min(1, (1 - P.crosse / AR.crosse.repos) * 2) * Math.PI) : 0, G = geste.jouer(P.recharge > 0 ? Math.max(0.001, 1 - P.recharge / AR.recharge) : 0), rc = G.incline, z = zoom; geste.suivre(dj); suivreLeurre(dj);
    P.arme += dj * (S.marche || 0) * 9; const bx = Math.sin(P.arme * 0.5) * 0.008 * (1 - z), by = Math.abs(Math.cos(P.arme * 0.5)) * 0.008 * (1 - z);
    gun.position.set(0.235 - 0.235 * z + bx, -0.215 + 0.112 * z - by + rc * 0.125 + (G.choc - (G.retrait || 0)) * 0.012 + cr * 0.12, -0.5 + 0.02 * z + P.recul * 0.065 - rc * 0.03 + G.choc * 0.012 - cr * 0.24); gun.position.x -= cr * 0.2 + rc * 0.03; gun.rotation.set(0.03 - 0.03 * z + P.recul * 0.07 + rc * 0.3 + G.choc * 0.05 + cr * 0.35, 0.1 * (1 - z) + rc * 0.28 + cr * 1.15, -rc * 0.95 - cr * 0.5 + (P.esquive > 0 ? 0.12 : 0));
    ecran(dj);
  }
  function finir() { P.conseilT = 0; $('conseil').classList.remove('on'); const semes = mob.some((m) => m.state === 'dort' && m.ia.crie === false && m.ia.eveil > 0); Object.assign(jeu, { on: false, direct: false, phase: '' }); app.classList.remove('combat'); K.finCombat(semes ? T.semes : T.calme); P.vu.dit = 0; }

  return {
    charger(mode, CB, arme) {
      AR = { ...ARME, ...ARMES[arme] }; nomArme = arme; for (const e of arcs) { e.t = 0; e.o.visible = false; }
      actif = mode === 'direct' || mode === 'calme'; calme = mode === 'calme'; S.munitions ??= calme ? AR.munitionsCalme : AR.munitions; jeu = CB; app.classList.toggle('direct', actif); attentes = []; membres = []; ralenti = zoom = 0; pas = 1; CB.direct = false; zero(); P.balles = Math.min(AR.chargeur, S.munitions); P.crosse = 0; jet = null; appat.visible = halo.visible = false; for (const o of impacts) o.visible = false; for (const o of lueurs) o.material.opacity = 0; for (const o of traits) o.visible = false; for (const a of nArc) a.t = 0; $('conseil').classList.remove('on'); $('evl').classList.remove('on'); for (const k in cache) delete cache[k];
      gun.position.set(0.235, -0.215, -0.5); gun.rotation.set(0.03, 0.1, 0);
      if (!actif) { C = null; mob = []; return; }
      C = creerCerveaux({ R: K.R(), lab: K.lab, portes: K.portes(), obstacles: K.monde().obstacles, postes: ouvrages(), hote, effet: effet() }); mob = K.mobs(); for (const m of mob) adopter(m); poserBouches(); plusTard(6.5, () => conseil('depart')); plusTard(14, () => conseil('destin')); if (T.lecons[arme]) plusTard(21, () => conseil(arme));
    },
    liberer() { actif = false; feu.vider(); tFeu = 0; foyer.visible = false; clearTimeout(tVol); vol.regler({ niveau: 0 }); C = null; mob = []; membres = []; bouches = []; app.classList.remove('direct'); },
    reveiller(l) { l.forEach((m, i) => { if (!m.ia) adopter(m); C.eveiller(m, 0.2 + i * SENS.voisin * 0.6); }); if (l[0]) hote.eveil(l[0]); },
    entrer(zone, ecoutee) { if (!ecoutee) for (const m of mob) if (m.state === 'dort' && m.zone === zone) m.ia.eveil = Math.max(m.ia.eveil, SENS.surprise); },
    mouvement(vx, vz) { if (P.esquive > 0) { K.vit.set(P.dx * CORPS.esquive.vitesse, P.dz * CORPS.esquive.vitesse); return null; } const k = P.doux ? CORPS.doux : P.vise ? CORPS.visee : P.recharge > 0 ? CORPS.recharge : 1; return [vx * k, vz * k]; },
    presPorte(D) { return mob.some((m) => m.state === 'combat' && m.ia.mode !== 'gaine' && Math.hypot(m.pos.x - D.mid.x, m.pos.z - D.mid.z) < 1.9); },
    trouver() { const [a, b] = AR.caisse, n = Math.round((Math.random() < 0.35 ? b : a) * (effet().balles ?? 1)); S.munitions += n; jouerSon('chargeur-entre'); K.noter(); const k = n / AR.chargeur; return { n, texte: k === 1 ? 'Chargeur' : Number.isInteger(k) ? `Chargeur ×${k}` : `Balles ×${n}` }; }, // une caisse fouillée
    lacher() { P.gachette = P.vise = P.retient = false; },
    sortir: geste.sortir, maj, rythme, touche, souris, basculerPorte, piege, get actif() { return actif; }, get chargeur() { return AR.chargeur; }, get balles() { return P.balles; }, get arme() { return nomArme; }, get calme() { return calme; }, get pas() { return pas; }, blesse(t) { if (t !== TEXTES_ABORDAGE.journal.pvBas) return false; P.vu.cblesse = P.vu.cblesseSec = 0; conseil(K.cmd().stimpaks() > 0 ? 'blesse' : 'blesseSec'); return true; }, get presse() { return mob.some((m) => m.state === 'combat' && m.ia.d < 6); }, get conseille() { return P.conseilT > 0; }, get zoom() { return zoom; }, get ralenti() { return ralenti; }, get yeux() { return P.bas * CORPS.bas; }, get sens() { return 1 - zoom * 0.45; },
    get essai() { return { modele: () => { const l = []; gun.traverse((o) => { if (o.isMesh) l.push(o.material.name); }); return l; }, P, C, geste, crosse, reserve, tirer, recharger, esquiver, sauter, hote, fusee, leurre, piege, vivants, conseil }; },
  };
}
