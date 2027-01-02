// Poste de pilotage jouable : voler, accoster, se lever, marcher jusqu'au sas, revenir.
// Sert à l'essai (src/essaiCockpit.js, ?essai=cockpit) et à la vraie partie (src/ecranAbordage.js,
// quand on va vers une épave depuis le poste). Dehors : src/cockpitEspace.js ; dedans :
// src/cockpitDecor.js ; chiffres et textes : data/cockpit.js. Rien n'est sauvegardé ici.
//
// const P = creerPoste({ racine, enPause(), entrer(), fin(raison), sonsDehors, touchesDehors }) ;
//   indice() : ce que le vaisseau devine de l'épave, écrit sous les destinations (data/destins.js, releve).
//   racine : l'élément qui porte la vue et reçoit la souris ; entrer() : le sas s'ouvre, à l'hôte de charger
//   l'épave (promesse) ; fin('route' | 'carte' | 'fin') ; sonsDehors : les sons tenus sont réglés par l'hôte (P.son).
// await P.preparer(visiere, progres, { graine, sorte }) : bâtit l'espace (refait si l'épave change) et le poste.
// { signal: id } : l'espace d'un signal (src/cockpitSignal.js) ; o.examiner(id) à l'hôte de montrer les choix, puis P.traite().
// { signal: 'debris', sorte, lots: n } : un champ de débris, fouillé dehors au grappin ; o.lot(i) à l'hôte de verser la caisse (rend ce qu'on en dit).
// { signal: 'passage', passage: type } : un trou noir, une faille, une porte ; o.passer() à l'hôte de noter le saut, puis fin('route').
// { signal: 'nid' } : on attaque un nid à la tourelle ; o.nidCreve() à l'hôte de le noter.
// o.tourelles() : { nombre, precision, cadence } des tourelles automatiques (sans elle, celles d'origine).
// P.commencer('essai' | 'partie' | 'signal', { contamination }) ; P.image(dt) ; P.dedans = true pendant la fouille ;
// await P.revenir(caisses, mot) : de retour au sas, et ce qu'on dit de l'épave ; P.arreter() : tout se tait, P.actif devient faux.

import { jouerSon, sonContinu } from './sons.js';
import { SONS } from '../data/sons.js';
import { entree } from './entree.js';
import { creerAlea, deriver } from './alea.js';
import { VOL, LIEUX, ECOUTE, ESCALES, PASSAGE, PANNE, PARTIE, VIDE, CHASSE, TOURELLE_VUE, CAMERA_COQUE, SIGNAL, DEBRIS, NID, PASSAGES, CHEZ_NOUS, TEXTES as TX } from '../data/cockpit.js';
import { EQUIPEMENT } from '../data/heros.js';

const CSS = `.poste-bord{position:absolute;inset:0;pointer-events:none;color:#ffe0b0;text-shadow:0 1px 3px #000,0 0 12px rgba(0,0,0,.8)}.poste-bord[hidden]{display:none}
.poste-geste{position:absolute;left:50%;bottom:calc(5% + 84px);transform:translateX(-50%);font:600 20px 'Barlow Semi Condensed',sans-serif;display:flex;align-items:center;gap:12px;opacity:0;transition:opacity .15s;white-space:nowrap;}.poste-geste.on{opacity:1}
.poste-geste i{font-style:normal;min-width:34px;height:34px;display:grid;place-items:center;border-radius:3px;color:#17120c;background:#e9dcc4;text-shadow:none}.poste-geste u{position:absolute;left:0;bottom:-10px;height:4px;background:#ffb347;width:0}
.poste-parole{text-wrap:balance;position:absolute;left:50%;bottom:5%;transform:translateX(-50%);width:min(760px,88vw);text-align:center;font:500 21px/1.4 'Barlow',sans-serif;padding:8px 24px;background:linear-gradient(90deg,transparent,rgba(8,5,3,.72) 18%,rgba(8,5,3,.72) 82%,transparent);opacity:0;transition:opacity .3s}.poste-parole.on{opacity:1}
.poste-tache{position:absolute;left:4%;top:5%;font:700 18px 'Barlow Semi Condensed',sans-serif;opacity:0;transition:opacity .4s}.poste-tache small{display:block;font:500 16px 'Barlow',sans-serif;color:#d5c8b2}.poste-tache.on{opacity:1}
.poste-rep{position:absolute;left:0;top:0;font:600 16px 'Barlow Semi Condensed',sans-serif;white-space:nowrap}.poste-rep::before{content:'';position:absolute;left:-13px;top:-13px;width:22px;height:22px;border:2px solid #ffb347;transform:rotate(45deg)}.poste-rep span{position:absolute;left:24px;top:-12px}.poste-rep.gauche span{left:auto;right:24px}
.poste-point{position:absolute;left:50%;top:50%;width:5px;height:5px;margin:-2.5px;border-radius:50%;background:rgba(255,224,176,.75)}
.poste-clic{position:absolute;left:50%;top:38%;transform:translateX(-50%);padding:10px 20px;background:rgba(8,5,3,.8);border:1px solid #ffb347;font:600 19px 'Barlow Semi Condensed',sans-serif}.poste-clic[hidden]{display:none}
.poste-aide{position:absolute;left:0;right:0;bottom:1.2%;text-align:center;font:500 16px 'Barlow',sans-serif;color:#d5c8b2;animation:poste-aide 1.5s 25s forwards}@keyframes poste-aide{to{opacity:0}}.poste-aide[hidden]{display:none}
.poste-chaleur{position:absolute;left:50%;top:66%;width:150px;height:5px;margin-left:-75px;background:rgba(20,12,6,.7)}.poste-chaleur i{display:block;height:100%;background:#ffb347;width:0}.poste-chaleur.trop i{background:#ff5a3a}.poste-chaleur[hidden]{display:none}
.poste-coin{position:absolute;right:2.5%;top:4%;display:flex;gap:10px}.poste-coin button{pointer-events:auto;cursor:pointer;font:600 16px 'Barlow Semi Condensed',sans-serif;color:#ffe0b0;text-shadow:0 1px 3px #000,0 0 8px #000;background:none;border:0;border-bottom:1px solid transparent;min-height:44px;padding:9px 12px}@media(hover:hover){.poste-coin button:hover{border-bottom-color:#ffe0b0}}.poste-coin button:focus{outline:none}.poste-coin button[hidden]{display:none}.poste-coin kbd{font:inherit;opacity:.65;margin-left:8px}
.poste-camera{position:absolute;inset:3%;--c:rgba(255,179,71,.75);background:linear-gradient(var(--c),var(--c)) 0 0/34px 2px,linear-gradient(var(--c),var(--c)) 0 0/2px 34px,linear-gradient(var(--c),var(--c)) 0 100%/34px 2px,linear-gradient(var(--c),var(--c)) 0 100%/2px 34px,linear-gradient(var(--c),var(--c)) 100% 100%/34px 2px,linear-gradient(var(--c),var(--c)) 100% 100%/2px 34px;background-repeat:no-repeat}.poste-camera[hidden]{display:none}.poste-camera span{position:absolute;left:18px;top:14px;font:600 17px 'Barlow Semi Condensed',sans-serif}
.poste-noir{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .35s;pointer-events:none;z-index:3}.poste-noir.on{opacity:1}`;

const borne = (x, a, b) => Math.max(a, Math.min(b, x)), doux = (k) => k * k * (3 - 2 * k), angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const ARMES = new Map(EQUIPEMENT.filter((e) => e.emplacement === 'arme').map((e) => [e.id, e]));

export function creerPoste(o) {
const { racine } = o;
if (!document.getElementById('style-poste')) { const st = document.createElement('style'); st.id = 'style-poste'; st.textContent = CSS; document.head.append(st); }
const bord = document.createElement('div'), noir = document.createElement('div'); bord.className = 'poste-bord'; bord.hidden = true; noir.className = 'poste-noir';
bord.innerHTML = `<div class="poste-point"></div><div class="poste-camera" hidden><span>${TX.cameraTitre}</span></div><div class="poste-clic" hidden>${TX.clic}</div><div class="poste-reps"></div><div class="poste-tache"><span></span><small></small></div><div class="poste-geste"><i></i><span></span><u></u></div><div class="poste-parole" role="status"></div><div class="poste-chaleur" hidden><i></i></div><div class="poste-aide" hidden>${TX.aide}</div><div class="poste-coin"><button type="button" tabindex="-1" class="poste-oeil" hidden><span>${TX.camera}</span><kbd>V</kbd></button><button type="button" tabindex="-1" class="poste-seul" hidden>${TX.seul}<kbd>P</kbd></button><button type="button" tabindex="-1" class="poste-bord-livre" hidden>${TX.bord}<kbd>B</kbd></button><button type="button" tabindex="-1" class="poste-carte" hidden>${TX.carte}<kbd>X</kbd></button></div>`;
racine.append(bord, noir);
const q = (s) => bord.querySelector(`.poste-${s}`), elGeste = q('geste'), elParole = q('parole'), elTache = q('tache'), clic = q('clic'), bCarte = q('carte'), bSeul = q('seul'), bOeil = q('oeil'), bBord = q('bord-livre'); bBord.hidden = !o.barre; if (o.barre) bCarte.firstChild.data = TX.ailleurs; const quitterLieu = () => (o.barre ? (ailleurs(), prendre()) : o.fin('carte'));
bOeil.onclick = () => { regarderDehors(); prendre(); }; bCarte.onclick = () => quitterLieu(); bBord.onclick = () => o.barre?.carnet(); bSeul.onclick = () => { seul(); prendre(); };
let visiere = null, A = null, E = null, I = null, R = null, THREE = null, dedans = false, temps = 0, Tr = null, Sg = null, sansSouris = 0, partie = false, cleEspace = '';
let tCale = 0; // l'écran de cale se relit deux fois par seconde
const palmares = { volants: 0, sentinelles: 0, nids: 0 }; // ce qu'on a abattu depuis qu'on joue : l'étagère du carré
let etat = null; // la sortie en cours (neuf())
const tenues = new Set();

// --- Paroles, gestes, repères -----------------------------------------------------------------------------------
let tParole = 0; const file = [];
const dits = []; // les dernières paroles, pour les essais
let Nef = false, nomNid = ''; // un vaisseau habité plutôt qu'une station ; le nom du grand nid où l'on va
let St = ''; // le nom de la station où l'on va, ou rien : une épave
const phrase = (cle) => (St && ((Nef && TX.nef.dire[cle]) || TX.station.dire[cle])) || TX.dire[cle];
function dire(cle) { file.push(phrase(cle) || cle); }
function paroles(dt) { tParole -= dt; if (tParole > 0) return; if (file.length) { const t = file.shift(); elParole.textContent = t; dits.push(t); if (dits.length > 8) dits.shift(); elParole.classList.add('on'); tParole = Math.max(3.2, t.length * 0.062); } else elParole.classList.remove('on'); }
const bref = (cle) => { if (file.length || (tParole > 0 && elParole.textContent === phrase(cle))) return; tParole = 0; dire(cle); };
const joli = (t) => (t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t); // les écrans du bord écrivent en capitales, pas ce qu'on lit par-dessus
function tache(cle) { etat.tache = cle; const t = etat.tacheMots = (St && ((Nef && TX.nef.taches[cle]) || TX.station.taches[cle])) || (nomNid && cle === 'nid' ? [nomNid.toUpperCase(), TX.taches.nid[1]] : TX.taches[cle]); elTache.children[0].textContent = St && t[0] !== TX.taches[cle]?.[0] || nomNid && cle === 'nid' ? (St || nomNid) : joli(t[0]); elTache.children[1].textContent = t[1]; }

// --- Mise en place ----------------------------------------------------------------------------------------------
async function preparer(v, progres = () => {}, lieu = {}) {
  const cle = `${lieu.graine ?? ''},${lieu.sorte ?? 0},${lieu.coque || ''},${lieu.espece || ''},${lieu.signal || ''},${lieu.lots ?? ''},${lieu.passage || ''},${lieu.station || ''},${lieu.boss || ''},${lieu.chez ? 'chez' + lieu.chez.join(';') : ''}`; St = lieu.station || ''; Nef = Boolean(lieu.nef); nomNid = lieu.nom || ''; if (R && cle === cleEspace) { progres(1); return; }
  if (!visiere) { visiere = v; A = v.atelier; THREE = A.THREE; const style = document.createElement('style'); style.textContent = '#app.nu>:not(canvas#gl){display:none!important}'; A.racine.append(style); }
  const [{ creerEspace }, { creerInterieur }] = await Promise.all([import('./cockpitEspace.js'), import('./cockpitDecor.js')]), { creerTourelle } = await import('./cockpitTourelle.js'); progres(0.1);
  const neufE = await creerEspace(A, lieu); progres(0.6); Tr?.liberer(); Sg?.liberer?.(); E?.liberer(); E = neufE; Sg = lieu.signal === 'passage' ? { id: 'passage', sites: [], passage: await (await import('./cockpitPassage.js')).creerPassage(A, E, { type: lieu.passage, graine: lieu.graine }), image(dt, t) { this.passage.image(dt, t); } } : lieu.signal ? await (await import('./cockpitSignal.js')).creerSignal(A, E, { id: lieu.signal, graine: lieu.graine, sorte: lieu.sorte, n: lieu.lots, boss: lieu.boss || '', chez: lieu.chez }) : null; Tr = creerTourelle(A, E, { espece: lieu.espece }); await Tr.pret(); if (I) I.espace(E); else I = await creerInterieur(A, E, 77); progres(0.8);
  if (R) R.espace(); else R = creerRendu(); cleEspace = cle; neuf(); R.taille(); poser(0); await A.renderer.compileAsync(I.scene, I.camera); await A.renderer.compileAsync(E.scene, E.camera); prechauffer(); etat = null; progres(1);
}
// Deux scènes dans la même image : l'espace d'abord, puis le poste par-dessus (profondeur remise à zéro).
function creerRendu() {
  const { renderer, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass, VISOR } = A;
  const c = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); c.renderTarget1.samples = 0;
  const p1 = new RenderPass(E.scene, E.camera), p2 = new RenderPass(I.scene, I.camera); p2.clear = false; p2.clearDepth = true; c.addPass(p1); c.addPass(p2);
  c.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.42, 0.45, 0.92)); c.addPass(new OutputPass()); const v = new ShaderPass(VISOR); c.addPass(v);
  let L = 0, H = 0, pr = 0, vu = 0;
  return {
    U: v.uniforms, get pr() { return pr; },
    taille() { if (L && ++vu < 20 && renderer.getPixelRatio() === pr) return; vu = 0; /* relire la fenêtre à chaque image forçait le navigateur à tout remesurer */ const w = racine.clientWidth || innerWidth, h = racine.clientHeight || innerHeight, d = renderer.getPixelRatio(); if (w === L && h === H && d === pr) return; L = w; H = h; pr = d; renderer.setSize(w, h, false); c.setPixelRatio(d); c.setSize(w, h); v.uniforms.uRes.value.set(w * d, h * d); for (const k of [E.camera, I.camera]) { k.aspect = w / h; k.updateProjectionMatrix(); } },
    oublier() { L = 0; },
    espace() { p1.camera = E.camera; L = 0; },
    // Depuis une pièce sans fenêtre, l'espace ne se dessine pas.
    dessiner(dehors, seul = false) { p2.enabled = !seul; p1.scene = dehors ? E.scene : vide(); renderer.info.autoReset = false; renderer.info.reset(); c.readBuffer = c.renderTarget2; c.writeBuffer = c.renderTarget1; c.render(); },
  };
}
let sceneVide = null; const vide = () => { if (!sceneVide) { sceneVide = new THREE.Scene(); sceneVide.background = new THREE.Color(0x020202); } return sceneVide; };

const SIEGE = [0, 1.56, 1.0]; // assez haut pour voir par-dessus le pupitre ce que vise le nez
function neuf() {
  etat = { etape: 'ecouter', tache: 'ecouter', p: new THREE.Vector3(), v: new THREE.Vector3(), yaw: -0.25, tang: 0.02, roulis: 0, vy: 0, vt: 0, visee: [-0.25, 0.02], tete: [0, 0], gaz: 0, boost: 0, assis: true, siege: 1, x: 0, z: 2.9, regard: [Math.PI, 0], pied: 0, marche: 0,
    amarre: false, auto: null, projecteur: false, pk: 0, coupe: false, coque: 1, air: 1, onde: -1, delai: 0, echos: {}, secousse: 0, alerte: false, minute: 0, chocT: 0, bruit: 0, tenir: 0, geste: null, vue: {}, lampe: 0, main: false, choix: 0, allure: 0, connus: false, dits: {} };
  I.butin(0); I.sasExterieur(0); I.panne.on = false; for (const f of I.panne.feux) f.force = 0; E.balise.visible = E.contacts.balise.la = !Sg; E.ombre.t = -1; E.ombre.G.visible = false; tache('ecouter'); file.length = 0; tParole = 0;
}

// Pendant un trajet, quelqu'un nous double au large.
function croiser(dt) {
  const s = etat, C = E.croiseurs; if (!C) return; if (s.croise > 0) { s.croise -= dt; if (s.croise <= 0 && s.auto && !s.vus) { s.vus = true; C.lancer(s.auto.p2.clone().sub(s.p)); } }
  const mot = C.avancer(dt, temps, s.p); if (mot && s.etape !== 'chasse') dire(mot);
}

// Tout dessiner une fois avant d'entrer, même ce qui est caché ou derrière : sinon la première fois qu'on tourne la
// tête, ou que l'essaim arrive, l'image se fige le temps de préparer une matière. Les lampes ne bougent pas : leur nombre compte.
function prechauffer() {
  const remis = [];
  for (const sc of [I.scene, E.scene]) { const eteintes = []; sc.traverse((o) => { if (!o.isLight) return; for (let q = o; q; q = q.parent) if (!q.visible) { eteintes.push(o); break; } }); sc.traverse((o) => { remis.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); for (const l of eteintes) l.visible = false; }
  R.dessiner(true); for (const [o, v, f] of remis) { o.visible = v; o.frustumCulled = f; } R.dessiner(true);
}

// --- Piloter --------------------------------------------------------------------------------------------------------
const qs = () => E.vaisseau.quaternion;
function voler(dt) {
  const s = etat, D = tenu, av = new THREE.Vector3(0, 0, -1).applyQuaternion(qs()), dr = new THREE.Vector3(1, 0, 0).applyQuaternion(qs());
  if (s.auto) { manoeuvre(dt); return; }
  const pilote = s.main && s.assis && !s.coupe && !s.amarre && s.siege > 0.98;
  if (s.tour && s.nid) { orbiter(dt); return; }
  if (s.tour) { s.v.lerp(av.clone().multiplyScalar(16), Math.min(1, dt)); }
  const f = pilote ? (D('haut') ? 1 : 0) - (D('bas') ? 1 : 0) : 0, c = pilote ? (D('droite') ? 1 : 0) - (D('gauche') ? 1 : 0) : 0; s.boost += ((pilote && f > 0 && D('pousse') ? 1 : 0) - s.boost) * Math.min(1, dt * 3);
  if (s.amarre) { s.v.set(0, 0, 0); s.gaz = 0; return; }
  // Le nez suit le regard, avec du poids ; il s'incline dans le virage.
  const lib = !pilote || D('libre'); let ry = 0, rt = 0; if (!lib) { ry = borne(angle(s.visee[0] - s.yaw) * VOL.reponse, -VOL.tourne, VOL.tourne); rt = borne((s.visee[1] - s.tang) * VOL.reponse, -VOL.tourne, VOL.tourne); }
  const guet = !s.main && !s.coupe && s.etape === 'chasse' && !s.tour && Tr.vivants.length; if (guet) [ry, rt] = menace();
  const k = 1 - Math.exp(-dt * (guet || (s.etape === 'chasse' && !s.main) ? 1.1 : 3.4)); s.vy += (ry - s.vy) * k; s.vt += (rt - s.vt) * k; s.yaw += s.vy * dt; s.tang = borne(s.tang + s.vt * dt, -VOL.assiette, VOL.assiette); s.roulis += ((s.vy * VOL.roulis - c * 0.10) - s.roulis) * Math.min(1, dt * 2.2);
  qs().setFromEuler(new THREE.Euler(s.tang, s.yaw, s.roulis, 'YXZ'));
  // Poussée ; rien de tenu : le vaisseau s'arrête tout doucement. Coupé : il glisse.
  const vmax = VOL.croisiere + (VOL.pousse - VOL.croisiere) * s.boost, but = av.clone().multiplyScalar(f > 0 ? vmax : f < 0 ? VOL.recul : 0).addScaledVector(dr, c * VOL.lateral);
  if (!s.main && !s.coupe && ['fuir', 'panne', 'calme', 'chasse'].includes(s.etape)) but.copy(av).multiplyScalar(VOL.derive * (s.etape === 'chasse' ? 0.45 : 1)); // il s'éloigne tout seul, sans se presser
  if (!s.coupe && !s.tour) s.v.lerp(but, 1 - Math.exp(-dt * (f > 0 ? VOL.elan : f < 0 ? VOL.frein * 1.5 : VOL.frein * 0.6)));
  if (pilote) souffler(c); s.gaz += ((f > 0 ? 0.55 + 0.45 * s.boost : f < 0 ? 0.3 : Math.abs(c) * 0.25) - s.gaz) * Math.min(1, dt * 2.5);
  // Les obstacles : il freine seul ; trop vite, ça cogne et on repart en arrière.
  const v = s.v.length(); s.chocT -= dt;
  if (v > 0.5) { const d = s.v.clone().divideScalar(v), o = E.obstacle(s.p, d, v * 2 + VOL.garde); if (o < Infinity) { const lim = Math.max(0, o - 3) * 0.95; if (v > lim) s.v.multiplyScalar(Math.max(lim / v, Math.exp(-dt * 5))); if (o < 2.5 && v > VOL.choc && s.chocT <= 0) cogner(0.08, d); } }
  s.p.addScaledVector(s.v, dt); if (E.repousser(s.p) && s.v.length() > VOL.choc && s.chocT <= 0) cogner(0.05);
}
// Le côté d'où ça vient : la moyenne des assaillants, les plus proches d'abord. Rend la rotation voulue du nez.
function menace() {
  const s = etat, F = CHASSE.face, m = new THREE.Vector3(); for (const e of Tr.vivants) { const u = e.p.clone().sub(s.p), d = u.length(); m.addScaledVector(u, 1 / (d * (d + 60))); }
  if (m.lengthSq() < 1e-12) return [0, 0]; const y = angle(Math.atan2(-m.x, -m.z) - s.yaw), t = borne(Math.atan2(m.y, Math.hypot(m.x, m.z)), -F.haut, F.haut) - s.tang, v = (x, max) => (Math.abs(x) < F.seuil ? 0 : borne((x - Math.sign(x) * F.seuil) * 0.6, -max, max));
  return [v(y, F.tourne), v(t, F.assiette)];
}
// Autour d'un nid : le vaisseau glisse sur son cercle sans tourner, la visée ne dérive pas toute seule.
function orbiter(dt) {
  const s = etat, n = s.nid, D = Sg.nid.D; n.v += (D.vitesse - n.v) * Math.min(1, dt * 0.6); n.a += n.v / D.orbite * dt; const c = Math.cos(n.a), z = Math.sin(n.a); s.p.set(Sg.nid.pos.x + c * D.orbite, Sg.nid.pos.y - D.bas, Sg.nid.pos.z + z * D.orbite); s.v.set(-z * n.v, 0, c * n.v); s.gaz = 0.3;
}
function cogner(n, d) { const s = etat; s.chocT = 1.5; s.coque = Math.max(0.12, s.coque - n); s.secousse = 1; if (d) s.v.addScaledVector(d, -1.35 * s.v.length()); jouerSon('impact-rocher', { hauteur: -6, volume: 1.3 }); jouerSon('impact-coque', { hauteur: -4 }); }
// Accoster, décrocher : le vaisseau fait seul les derniers mètres.
function manoeuvre(dt) {
  const s = etat, m = s.auto; if (m.nez) { // il tourne d'abord le nez, puis part ; jamais plus vite qu'on ne le supporte
    const k = Math.min(1, m.t), u = m.p1.clone().sub(m.p0).multiplyScalar(1 - doux(k)).addScaledVector(m.p2.clone().sub(m.p1), doux(k)), but = k < 0.74 ? cap(u) : m.q1, a = qs().angleTo(but); m.rot += (Math.min(VOL.virage, a * 0.7) - m.rot) * Math.min(1, dt * 1.4); qs().rotateTowards(but, m.rot * dt);
    if (m.pre > 0 && a > 0.25) { m.pre -= dt; s.allure *= Math.exp(-dt); s.gaz += (0.12 - s.gaz) * Math.min(1, dt); return; } const av0 = s.p.clone(); m.vite = (m.vite || 1) + ((m.pousse ? 1.7 : 1) - (m.vite || 1)) * Math.min(1, dt * 0.8); if (!s.assis && !m.dit && m.t > 0.35 && m.t < 0.7 && m.nez && m.duree > 14) { m.dit = true; const L = TX.lignes.route; dire(L[s.dits.route = ((s.dits.route ?? -1) + 1) % L.length]); } m.t += dt * m.vite / m.duree; const e = doux(Math.min(1, m.t)), b = 1 - e; s.v.set(0, 0, 0); s.p.copy(m.p0).multiplyScalar(b * b).addScaledVector(m.p1, 2 * b * e).addScaledVector(m.p2, e * e);
    if (dt > 0) s.allure = av0.distanceTo(s.p) / dt; s.gaz += (0.75 * Math.sin(Math.PI * Math.min(1, m.t)) - s.gaz) * Math.min(1, dt * 1.5); if (m.t >= 1) { s.auto = null; s.allure = 0; m.fin(); } return;
  }
  m.t += dt / m.duree; const k = Math.min(1, m.t), e = m.plonge ? k ** 2.4 : doux(k), a = 1 - e; s.gaz = m.plonge ? 0.4 + 0.6 * k : 0.25 * (1 - k); m.suit?.(k); s.v.set(0, 0, 0);
  s.p.copy(m.p0).multiplyScalar(a * a).addScaledVector(m.p1, 2 * a * e).addScaledVector(m.p2, e * e); qs().copy(m.q0).slerp(m.q1, doux(Math.min(1, k * 1.25)));
  if (k >= 1) { s.auto = null; m.fin(); }
}
const reprendre = () => { const s = etat, e = new THREE.Euler().setFromQuaternion(qs(), 'YXZ'); s.yaw = e.y; s.tang = borne(e.x, -VOL.assiette, VOL.assiette); s.roulis = e.z; s.vy = s.vt = 0; s.visee = [s.yaw, s.tang]; };
function accoster() {
  const s = etat, but = E.quai.pos.clone(); if (s.tordu) but.addScaledVector(E.quai.normale, VIDE.ecart); s.etape = 'manoeuvre'; s.auto = { t: 0, duree: 11, p0: s.p.clone(), p1: E.quai.approche.clone().addScaledVector(E.quai.normale, s.tordu ? VIDE.ecart : 0), p2: but, q0: qs().clone(), q1: E.quai.quat.clone(), fin() { s.amarre = true; if (s.tordu) { s.etape = 'sas'; tache('sas'); dire('tordu'); s.recentre = 1; jouerSon('purge', { volume: 0.5 }); return; } s.secousse = 0.7; jouerSon('sas') || jouerSon('porte', { hauteur: -5 }); jouerSon('impact-coque', { hauteur: -7 }); s.etape = 'sas'; tache('sas'); dire('amarre'); s.recentre = 1; } };
}
function partir() {
  const s = etat; s.amarre = false; dire('decroche'); jouerSon('purge', { volume: 0.7 }); I.sasExterieur(0); s.secousse = 0.4;
  const loin = E.quai.approche.clone().addScaledVector(E.quai.normale, 46), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(-E.quai.normale.x, -E.quai.normale.z), 0, 'YXZ'));
  s.etape = 'manoeuvre'; s.auto = { t: 0, duree: 9, p0: s.p.clone(), p1: E.quai.approche.clone(), p2: loin, q0: qs().clone(), q1, fin() { reprendre(); if (partie && !s.sort) { route(); return; } s.etape = 'fuir'; tache('fuir'); s.minute = PANNE.delai; } };
}

// Dans la partie : plus rien ne retient, on rentre à la carte quand on veut.
function route() {
  const s = etat; s.ici = null; s.etape = 'route'; tache('route'); s.escales = null; s.choix = 0;
  setTimeout(() => { if (etat !== s || s.etape !== 'route') return; s.onde = 0; jouerSon('sonde', { hauteur: -3 }); }, 300);
  setTimeout(() => { if (etat !== s || s.etape !== 'route') return; s.escales = o.escales?.() || []; if (s.escales.length) { jouerSon('contact'); if (!o.barre) dire('escales'); } }, 300 + ESCALES.ecoute * 1000);
}
// Partir d'ici sans avoir fini : la route s'ouvre tout de suite, et l'endroit reste en tête de liste.
function ailleurs() {
  const s = etat; if (!o.barre || s.auto || s.amarre || s.vide || s.tour || !s.assis || ['route', 'cycle', 'chasse', 'ombre'].includes(s.etape)) return; const d = s.etape, mots = s.tacheMots; route(); s.ici = { d, mots };
}
function revenirIci() { const s = etat, i = s.ici; if (!i) return; s.ici = null; s.etape = i.d; s.tache = i.d; s.tacheMots = i.mots; elTache.children[0].textContent = joli(i.mots[0]); elTache.children[1].textContent = i.mots[1]; s.choix = 0; }
// La suite de la route, sans passer par la carte : il se tourne vers le vide, pousse, et l'hôte fait le trajet.
function cingler(e) {
  const s = etat; if (s.etape !== 'route' || s.auto) return; s.etape = 'manoeuvre'; s.tete = [0, 0]; file.length = 0; tParole = 0; dire('enroute'); jouerSon('courant', { hauteur: -4, volume: 0.6 });
  const pres = Sg ? Sg.nid?.pos || Sg.passage?.pos || viser()?.pos || Sg.centre || null : E.contacts.epave.pos, u = pres ? s.p.clone().sub(pres).setY(0) : new THREE.Vector3(0, 0, -1).applyQuaternion(qs()); if (u.lengthSq() < 1) u.set(0, 0, -1); u.normalize();
  let voile = false, sonne = false; s.auto = { t: 0, plonge: true, duree: ESCALES.duree, p0: s.p.clone(), p1: s.p.clone().addScaledVector(u, 20), p2: s.p.clone().addScaledVector(u, ESCALES.loin), q0: qs().clone(), q1: cap(u), suit(k) {
    s.boost = k * k; s.secousse = Math.max(s.secousse, 0.5 * k ** 3); if (!sonne && k > 0.4) { sonne = true; jouerSon('distorsion-depart'); } if (!voile && k > 0.9) { voile = true; noir.classList.add('on'); }
  }, fin() { s.v.set(0, 0, 0); s.etape = 'cycle'; setTimeout(() => { if (etat !== s) return; if (e.apres) { e.apres(); return; } o.rejoindre(e.i); o.fin('route'); }, 260); } };
}
// Accoster d'où qu'on soit : le couloir devant l'épave est dégagé.
// Un signal : le premier passage libre vers l'écho, puis on s'arrête devant.
function viser() { const s = etat; if (Sg?.passage) return s.etape === 'passage' ? { pos: Sg.passage.pos, r: Sg.passage.r } : null; if (!Sg || Sg.surNous || !['suivre', 'nid'].includes(s.etape)) return null; if (Sg.nid && s.p.distanceTo(Sg.nid.pos) < Sg.nid.D.prise) return null; if (s.sur) return Sg.vrai; let m = null, dm = Infinity; for (const c of Sg.sites) { const d = c.pos.distanceTo(s.p); if (s.entendus.has(c.nom) && !s.morts.has(c.nom) && d < dm) { m = c; dm = d; } } return m; }
function approcher(c) {
  if (Sg.passage) { passer(); return; }
  const s = etat, u = s.p.clone().sub(c.pos).setY((s.p.y - c.pos.y) * 0.4).normalize(), p2 = c.pos.clone().addScaledVector(u, c.r + (Sg.nid ? Sg.nid.D.orbite - c.r : Math.min(SIGNAL.portee * 0.7, 8 + c.r * 0.7))), mi = s.p.clone().lerp(p2, 0.5), d = s.p.distanceTo(p2), cote = new THREE.Vector3(0, 1, 0).cross(u).normalize(), pt1 = new THREE.Vector3();
  if (d < 12) return; let p1 = mi, mieux = -Infinity;
  for (const [a, b] of [[0, 0], [0, 0.35], [0.35, 0], [-0.35, 0], [0, -0.35], [0.6, 0.3], [-0.6, 0.3], [0, 0.8]]) { const q = mi.clone().addScaledVector(cote, a * d).add(new THREE.Vector3(0, b * d, 0)); let libre = Infinity; for (let i = 1; i < 40; i++) { const e = i / 40, f = 1 - e; pt1.copy(s.p).multiplyScalar(f * f).addScaledVector(q, 2 * f * e).addScaledVector(p2, e * e); for (const r of E.rochers) libre = Math.min(libre, pt1.distanceTo(r.p) - r.r); } if (libre > mieux) { mieux = libre; p1 = q; } if (libre > 9) break; }
  const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.asin(borne((c.pos.y - p2.y) / p2.distanceTo(c.pos), -0.8, 0.8)) - 0.17, Math.atan2(u.x, u.z), 0, 'YXZ'));
  s.auto = { t: 0, duree: 6 + d / 42, p0: s.p.clone(), p1, p2, q0: qs().clone(), q1, fin: reprendre }; if (s.main) { s.tete = [0, 0]; return; }
  Object.assign(s.auto, { nez: true, rot: 0, pre: 6, pos: c.pos, fin() { reprendre(); if (Sg && s.etape === 'suivre' && !s.sur) { s.delai = 0; ecouter(true); } } });
}
// --- Choisir où aller : on scanne, on choisit à l'écran, le vaisseau s'y rend. On peut se lever en route. ---
const cap = (u) => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan2(u.y, Math.hypot(u.x, u.z)), Math.atan2(-u.x, -u.z), 0, 'YXZ'));
function voyager(pos, p2, q1, fin) {
  const s = etat, d = s.p.distanceTo(p2); s.recentre = 1; if (!Sg) for (const c of [E.contacts.balise, E.contacts.epave]) if (c.pos.distanceTo(pos) < 200) s.echos[c.nom] ||= { ...c, vif: 0.62 }; // l'écho s'était éteint : on le rallume pour la route
  s.auto = { nez: true, rot: 0, pre: 6, t: 0, duree: Math.max(7, 6 + d / VOL.voyage), p0: s.p.clone(), p1: s.p.clone().lerp(p2, 0.5), p2, q1, pos, fin() { reprendre(); fin?.(); } }; jouerSon('courant', { hauteur: -4, volume: 0.6 }); if (d > 200 && s.etape !== 'chasse') s.croise = 3;
}
function versBalise() { const s = etat, B = E.contacts.balise.pos, u = s.p.clone().sub(B).normalize(), p2 = B.clone().addScaledVector(u, 21).add(new THREE.Vector3(0, 2, 0)); voyager(B, p2, cap(B.clone().sub(p2)), () => dire('arrive')); }
function versEpave() {
  const s = etat; s.etape = 'epave'; tache('epave'); s.projecteur = true; const p2 = E.quai.approche.clone().addScaledVector(E.quai.normale, 50), W = E.contacts.epave.pos; if (s.p.distanceTo(E.quai.approche) < 90) { s.recentre = 1; accoster(); s.auto.pos = W; return; }
  voyager(W, p2, cap(W.clone().sub(p2)), () => { accoster(); s.auto.pos = W; });
}
function destinations() {
  const s = etat, L = []; if (s.main || s.auto || s.coupe || s.amarre || s.vide || s.tour || s.nid || s.alerte) return L; const loin = (p) => p.distanceTo(s.p), T = TX.ecrans;
  if (!Sg) { if (s.etape === 'balise') { if (loin(E.contacts.balise.pos) > LIEUX.balise.portee) L.push({ nom: T.balise, d: loin(E.contacts.balise.pos), go: versBalise }); if (s.connus) L.push({ nom: St ? St.toUpperCase() : T.epave, dit: St, d: loin(E.quai.approche), go: versEpave, note: St ? '' : o.indice?.() }); } else if (s.etape === 'epave') L.push({ nom: St ? St.toUpperCase() : T.epave, dit: St, d: loin(E.quai.approche), go: versEpave, note: St ? '' : o.indice?.() }); }
  else if (Sg.passage) { if (s.etape === 'passage') L.push({ nom: T.passage, d: loin(Sg.passage.pos), go: passer }); }
  else if (Sg.nid) { const c = viser(); if (c) L.push({ nom: nomNid ? nomNid.toUpperCase() : T.nid, dit: nomNid, d: loin(c.pos), go: () => approcher(c) }); }
  else if (s.etape === 'suivre') Sg.sites.forEach((c, i) => { if (s.entendus.has(c.nom) && !s.morts.has(c.nom) && loin(c.pos) > c.r + SIGNAL.portee && !(s.sur && !c.vrai && !c.caisse)) L.push({ nom: c.vrai && s.sur ? T.bat : `${T.echo} ${i + 1}`, d: loin(c.pos), go: () => approcher(c) }); });
  if (s.etape === 'route' && s.assis && s.escales && o.rejoindre) { if (s.ici) L.push({ reste: true, nom: `${T.rester} ${s.ici.mots[0]}`, go: revenirIci }); for (const e of s.escales) L.push({ nom: e.nom.toUpperCase(), dit: e.nom, km: e.d, go: () => (e.go ? e.go() : cingler(e)) }); if (!o.barre) L.push({ nom: T.carte, go: () => o.fin('route') }); }
  s.choix = borne(s.choix, 0, Math.max(0, L.length - 1)); return L;
}
const seLever = () => { const s = etat; return s.assis && s.siege > 0.98 && !s.tour && !s.vide && !['cycle', 'ombre'].includes(s.etape) && (s.auto ? !s.auto.plonge : s.v.length() < 3 || !s.main); };
function basculer() { const s = etat; if (!s.assis || s.auto || s.tour || s.vide) return; s.main = !s.main; reprendre(); s.recentre = 1; s.tete = [0, 0]; tParole = 0; dire(s.main ? 'manuel' : 'auto'); jouerSon('courant'); }
function seul() { const s = etat; const c = viser(); if (c && s.assis && !s.auto && !s.coupe && s.siege > 0.98) { approcher(c); return; } if (partie && s.etape === 'epave' && s.assis && !s.auto && !s.coupe && s.siege > 0.98) { accoster(); s.auto.duree = 11 + s.p.distanceTo(E.quai.approche) / 34; } }

// Le passage : il nous attire ; au bout, on plonge, et l'hôte change la galaxie pendant que tout est blanc (ou noir).
function attirer(dt) {
  const s = etat, P = Sg.passage, D = P.D, u = P.pos.clone().sub(s.p), d = u.length() - P.r, k = borne(1 - d / D.portee, 0, 1); P.force = s.auto ? P.force : k;
  if (s.etape !== 'passage' || s.auto) return; if (D.tire && k > 0) { s.p.addScaledVector(u.normalize(), D.tire * k * k * dt); s.secousse = Math.max(s.secousse, 0.28 * k * k); if (k > 0.25 && !s.vue.tire) { s.vue.tire = 1; dire('tire'); } }
  if (d < D.happe) passer();
}
function passer() {
  const s = etat, P = Sg.passage, D = P.D, d = s.p.distanceTo(P.pos), trou = P.type === 'troudenoir', cote = new THREE.Vector3(0, 1, 0).cross(P.normale).normalize(); if (s.auto || s.etape !== 'passage') return; s.etape = 'manoeuvre'; tParole = 0; file.length = 0; dire('plonge');
  const loin = Math.max(0, d - D.portee), p1 = P.pos.clone().addScaledVector(P.normale, Math.min(d * 0.55, P.r * 3)); if (trou) p1.addScaledVector(cote, P.r * 2.6).add(new THREE.Vector3(0, P.r * 1.6, 0)); const p2 = trou ? P.pos.clone() : P.pos.clone().addScaledVector(P.normale, -P.r * 0.35);
  const q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(trou ? p1 : s.p, P.pos, new THREE.Vector3(trou ? 0.5 : 0, 1, 0))); let sonne = false, voile = false; const f0 = P.force; s.tete = [0, 0];
  s.auto = { t: 0, plonge: true, duree: D.plonge + loin / 70, p0: s.p.clone(), p1, p2, q0: qs().clone(), q1, suit(k) {
    P.force = Math.max(f0, k * k); s.boost = k * k; s.secousse = Math.max(s.secousse, 0.9 * k ** 3); if (!sonne && k > 0.35) { sonne = true; jouerSon(D.son); }
    if (!voile && k > (trou ? 0.86 : 0.9)) { voile = true; noir.style.background = trou ? '#000' : '#f6e6c8'; noir.classList.add('on'); }
  }, fin() { s.v.set(0, 0, 0); s.etape = 'cycle'; o.passer?.(); setTimeout(() => { if (etat !== s) return; o.fin('route'); setTimeout(() => { noir.style.background = ''; }, 400); }, 260); } };
}

// --- Écouter --------------------------------------------------------------------------------------------------------
function ecouter(meme = false) {
  const s = etat; if (s.vide && Sg?.debris && !s.vide.auto) { ecouterCaisses(); return; } if ((!s.assis && !meme) || s.auto) return; if (s.coupe) { jouerSon('refus'); return; } if (s.delai > 0) { bref('encore'); jouerSon('refus'); return; }
  s.delai = ECOUTE.delai; s.onde = 0; jouerSon('sonde', { hauteur: -3 });
  if (Sg) { ecouterSignal(); return; }
  const vus = []; if (E.contacts.balise.la) vus.push(E.contacts.balise); if (!E.contacts.balise.la || !s.main) { vus.push(E.contacts.epave); s.connus = true; } if (E.ombre.t >= 0) vus.push({ nom: 'ombre', pos: E.ombre.G.position });
  for (const c of vus) { const d = c.pos.distanceTo(s.p); if (d > ECOUTE.portee) continue; const r = relatif(c.pos); setTimeout(() => { if (etat !== s) return; s.echos[c.nom] = { ...c, vif: 1.6 }; jouerSon(c.nom === 'balise' ? 'indice' : 'grincement', { pan: borne(Math.sin(r.cap), -0.9, 0.9), volume: 1.2, hauteur: c.nom === 'balise' ? 0 : -6 }); }, 350 + d / ECOUTE.vitesse * 1000); }
  if (s.etape === 'ecouter') setTimeout(() => { if (etat === s && s.etape === 'ecouter') { s.etape = 'balise'; tache('balise'); dire('premier'); } }, 1500);
  else if (s.etape === 'retour') setTimeout(() => { if (etat === s && s.etape === 'retour') { s.etape = 'epave'; tache('epave'); dire('second'); } }, 2600);
}
// Dehors, dans les débris : chaque caisse répond, là où elle est.
function ecouterCaisses() {
  const s = etat; if (s.delai > 0) return; s.delai = ECOUTE.delai * 0.5; jouerSon('sonde', { hauteur: -3, volume: 0.6 }); const inv = E.camera.quaternion.clone().invert();
  Sg.lots.forEach((c, i) => { if (c.pris) return; const d = c.pos.distanceTo(s.vide.p), v = c.pos.clone().sub(s.vide.p).applyQuaternion(inv); setTimeout(() => { if (etat !== s || !s.vide || c.pris) return; s.echos[`c${i}`] = { nom: `c${i}`, pos: c.pos, vif: 1.1, mot: TX.ecrans.caisse }; jouerSon('contact', { volume: 1.2, pan: borne(v.x / Math.max(1, d), -0.9, 0.9) }); }, 250 + d * 22); });
}
// Le grappin : ce qu'on regarde, à portée, vient tout seul dans la main.
function saisir(v) { if (v.grappin) return null; const av = new THREE.Vector3(0, 0, -1).applyQuaternion(E.camera.quaternion); let m = null, mieux = DEBRIS.angle; for (const c of Sg.lots) { if (c.pris) continue; const u = c.pos.clone().sub(v.p), d = u.length(); if (d > DEBRIS.grappin) continue; const a = d < 3 ? 0 : u.angleTo(av); if (a < mieux) { mieux = a; m = c; } } return m; }
const main = (v) => v.p.clone().add(new THREE.Vector3(0.3, -0.5, -0.9).applyQuaternion(E.camera.quaternion));
function tirer(dt) {
  const s = etat, v = s.vide, g = v.grappin; if (!g) return; const m = main(v); g.t += dt;
  if (g.t < g.aller) { Sg.fil(m, m.clone().lerp(g.c.pos, g.t / g.aller), 0.35 * (1 - g.t / g.aller)); return; } if (!g.pris) { g.pris = true; jouerSon('tracteur-clic'); jouerSon('impact-tole', { volume: 0.4 }); }
  const u = m.clone().sub(g.c.pos), d = u.length(), pas = DEBRIS.vitesse * Math.min(1, 0.2 + (g.t - g.aller)) * dt; if (d > 0.7 + pas) { g.c.pos.addScaledVector(u, pas / d); g.c.feu.position.copy(g.c.pos); Sg.fil(m, g.c.pos); return; }
  v.grappin = null; Sg.fil(); g.c.pris = true; g.c.o.visible = g.c.feu.visible = false; const i = Sg.lots.indexOf(g.c); delete s.echos[`c${i}`]; s.mains = (s.mains || 0) + 1; I.butin(borne(I.nButin + 1, 0, 6)); jouerSon('ramasse'); s.secousse = 0.15; const t = o.lot?.(i); file.length = 0; tParole = 0; if (t) dire(t);
  const r = Sg.lots.filter((c) => !c.pris).length; dire(r ? TX.dire.encorecaisse.replace('{n}', r) : 'derniere');
}
// Un signal : de loin, trois échos ; celui qui appelle bat trois fois. De près, on est sûr.
function ecouterSignal() {
  const s = etat, tard = (ms, f) => setTimeout(() => { if (etat === s) f(); }, ms); if (E.ombre.t >= 0) s.echos.ombre = { nom: 'ombre', pos: E.ombre.G.position, vif: 1.6 };
  if (Sg.passage) { const c = Sg.passage, r = relatif(c.pos); tard(350 + r.d / ECOUTE.vitesse * 1000, () => { s.echos.site0 = { nom: 'site0', pos: c.pos, vif: 1.6 }; jouerSon('grincement', { hauteur: -12, volume: 1.3, pan: borne(Math.sin(r.cap), -0.9, 0.9) }); }); return; }
  if (Sg.debris) return; if (Sg.surNous) { if (s.fait) return; const pos = Sg.chose.getWorldPosition(new THREE.Vector3()); tard(500, () => { s.echos.site0 = { nom: 'site0', pos, vif: 1.6, mot: TX.ecrans.bat }; for (const k of [0, 420, 840]) tard(k, () => jouerSon('indice', { volume: 1.2 })); }); if (s.etape === 'signal') tard(1900, () => { s.etape = 'dehors'; tache('dehors'); s.amarre = true; s.v.set(0, 0, 0); s.coupe = false; dire('surnous'); dire('surnous2'); jouerSon('courant', { hauteur: -6, volume: 0.6 }); }); return; }
  for (const c of Sg.sites) { const d = c.pos.distanceTo(s.p), r = relatif(c.pos), pan = borne(Math.sin(r.cap), -0.9, 0.9), sur = d < SIGNAL.certitude; if (s.fait) continue;
    tard(350 + d / ECOUTE.vitesse * 1000, () => { s.entendus.add(c.nom); s.echos[c.nom] = { nom: c.nom, pos: c.pos, vif: 1.6, mot: sur || s.morts.has(c.nom) || (c.vrai && s.sur) ? c.vrai ? TX.ecrans.bat : TX.ecrans.mort : '' }; if (c.vrai) for (const k of [0, 420, 840]) tard(k, () => jouerSon('indice', { pan, volume: 1.25 })); else jouerSon('grincement', { pan, volume: 0.8, hauteur: -6 });
      if (sur && c.vrai && !s.sur) { s.sur = true; dire('bat'); } if (sur && !c.vrai && !s.morts.has(c.nom)) { s.morts.add(c.nom); dire('mort'); } }); }
  if (Sg.nid) tard(900, () => crier('appel', { volume: 0.7 }));
  if (s.etape === 'signal') tard(2300, () => { s.etape = 'suivre'; tache('suivre'); dire('trois'); });
}
// Le choix est fait (l'hôte l'a noté) : on repart. Sur la coque, le câble ramène d'abord.
function traite() { const s = etat; if (!s || !Sg || s.fait) return; s.fait = true; s.echos = {}; if (s.vide) { Sg.chose.visible = false; cable(true, 'cable'); return; } if (s.sort === 'chasse') { s.etape = 'fuir'; tache('fuir'); s.minute = 7; dire('apres'); } else route(); }
const cibleV = () => (Sg?.debris ? Sg.centre.clone() : Sg?.surNous ? Sg.chose.getWorldPosition(new THREE.Vector3()) : E.quai.porte.clone());
function relatif(pos) { const v = pos.clone().sub(etat.p), d = v.length(); v.applyQuaternion((etat.tour ? E.camera.quaternion : qs()).clone().invert()); return { d, cap: Math.atan2(v.x, -v.z), haut: v.y / Math.max(1, d) }; }

// --- À pied ---------------------------------------------------------------------------------------------------------
const C = 4;
function marcher(dt) {
  const s = etat, f = (tenu('haut') ? 1 : 0) - (tenu('bas') ? 1 : 0), c = (tenu('droite') ? 1 : 0) - (tenu('gauche') ? 1 : 0); let vx = 0, vz = 0;
  if ((f || c) && !s.tenir) { const n = Math.hypot(f, c), a = s.regard[0], v = tenu('pousse') ? 3.5 : 2.3; vx = (-Math.sin(a) * f + Math.cos(a) * c) / n * v; vz = (-Math.cos(a) * f - Math.sin(a) * c) / n * v; }
  const k = 1 - Math.exp(-dt * 10); s.mx = (s.mx || 0) + (vx - (s.mx || 0)) * k; s.mz = (s.mz || 0) + (vz - (s.mz || 0)) * k; const x0 = s.x, z0 = s.z, n = Math.max(1, Math.ceil(Math.hypot(s.mx, s.mz) * dt / 0.12)); for (let i = 0; i < n; i++) { s.x += s.mx * dt / n; s.z += s.mz * dt / n; contenir(s); }
  const l = Math.hypot(s.x - x0, s.z - z0); s.marche += (Math.min(1, l / Math.max(1e-4, dt) / 2.3) - s.marche) * Math.min(1, dt * 8); s.pied += l; s.foulee = (s.foulee || 0) + l; if (s.foulee > 0.95) { s.foulee = 0; jouerSon('pas'); }
}
function contenir(p) {
  if (p.z < 2.02) { p.x = borne(p.x, -0.5, 0.5); p.z = Math.max(p.z, 1.72); if (p.z < 2.0) return; } // derrière le siège
  for (const o of I.obstacles) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + 0.28; if (o.z > 1.5 && d < m) { const k = d > 0.01 ? m / d : 0; p.x = k ? o.x + dx * k : o.x + m; p.z = k ? o.z + dz * k : o.z; } }
  const X = Math.round(p.x / C), Z = Math.max(1, Math.round(p.z / C)), cx = X * C, cz = Z * C;
  I.DIRS.forEach(([dx, dz]) => { const e = I.regles.arete(X, Z, X + dx, Z + dz); if (e === 'ouvert') return; const vers = dx ? (p.x - cx) * dx : (p.z - cz) * dz; if (vers < 1.46) return; const lat = dx ? p.z - cz : p.x - cx, ext = I.lab(X + dx, Z + dz) === 'dehors';
    if (e === 'porte' && !ext && Math.abs(lat) < 0.64) { const l = borne(lat, -0.45, 0.45); if (dx) p.z = cz + l; else p.x = cx + l; return; } if (dx) p.x = cx + dx * 1.46; else p.z = cz + dz * 1.46; });
}

// --- Dans le vide : au bout du câble, du vaisseau à la porte de l'épave ---------------------------------------------------
const porteV = () => E.vide.porte.clone().applyQuaternion(qs()).add(etat.p), devant = () => E.quai.porte.clone().addScaledVector(E.quai.normale, 1.5);
async function sortirVide() {
  const s = etat; s.etape = 'cycle'; jouerSon('purge', { volume: 0.9 }); s.secousse = 0.2; await attendre(700); noir.classList.add('on'); await attendre(420); if (etat !== s) return;
  const n = new THREE.Vector3(1, 0, 0).applyQuaternion(qs()), b = cibleV().sub(porteV()); E.vide.vise = Sg ? cibleV() : null;
  s.vide = { p: porteV().addScaledVector(n, 1.6), v: n.clone().multiplyScalar(0.7), yaw: Math.atan2(-b.x, -b.z), tang: Math.atan2(b.y, Math.hypot(b.x, b.z)), pen: 0, air: Sg?.debris ? DEBRIS.air : VIDE.air, auto: null, dit: 0, souffle: 0 };
  E.vide.montrer(true); E.vide.lampe = 1; for (const c of E.vide.butins) c.o.visible = !c.pris; s.etape = 'vide'; tache(Sg?.debris ? 'debris' : Sg ? 'coque' : 'vide'); dire(Sg?.debris ? 'grappin' : Sg ? 'dehors' : 'vide'); noir.classList.remove('on');
}
function quitterVide() { const s = etat; if (s) s.vide = null; E.vide.montrer(false); E.vide.lampe = 0; for (const c of E.vide.butins) c.o.visible = false; }
async function rentrerVide(revenu) {
  const s = etat; s.etape = 'cycle'; noir.classList.add('on'); jouerSon('porte', { hauteur: -4 }); await attendre(420); if (etat !== s) return; quitterVide(); jouerSon('purge', { volume: 0.8 }); s.x = 5.0; s.z = 8; s.regard = [Math.PI / 2, 0]; noir.classList.remove('on');
  if (Sg) { if (revenu) { s.amarre = false; route(); } else { s.etape = 'dehors'; tache(Sg.debris ? 'sasdebris' : 'dehors'); } return; }
  if (revenu) { s.etape = 'partir'; tache('partir'); dire(s.mains ? 'revenu' : 'bredouille'); } else { s.etape = 'sas'; tache('sas'); }
}
// Le câble ramène : tout seul, sans se presser.
function cable(revenu, mot) { const v = etat.vide, n = new THREE.Vector3(1, 0, 0).applyQuaternion(qs()), fin = porteV().addScaledVector(n, 1.2), d = v.p.distanceTo(fin); v.auto = { t: 0, duree: Math.max(3, d / 4.2), p0: v.p.clone(), p1: v.p.clone().lerp(fin, 0.5).addScaledVector(Sg ? n : E.quai.normale, Sg ? 7 : 2).add(new THREE.Vector3(0, Sg ? 6 : 2.5, 0)), p2: fin, revenu }; dire(mot); jouerSon('tracteur-clic'); }
function flotter(dt) {
  const s = etat, v = s.vide; v.souffle += dt;
  if (v.auto) { const m = v.auto; if (m.fini) return; m.t += dt / m.duree; const k = Math.min(1, m.t), e = doux(k), a = 1 - e; v.p.copy(m.p0).multiplyScalar(a * a).addScaledVector(m.p1, 2 * a * e).addScaledVector(m.p2, e * e); if (k >= 1) { m.fini = true; rentrerVide(m.revenu); } }
  else {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(v.tang, v.yaw, 0, 'YXZ')), f = (tenu('haut') ? 1 : 0) - (tenu('bas') ? 1 : 0), c = (tenu('droite') ? 1 : 0) - (tenu('gauche') ? 1 : 0), h = (tenu('monte') ? 1 : 0) - (tenu('descend') ? 1 : 0);
    const p = new THREE.Vector3(c, h, -f); if (p.lengthSq()) { p.normalize().applyQuaternion(q); v.v.addScaledVector(p, VIDE.pousse * dt); const lim = tenu('pousse') ? VIDE.vite : VIDE.vmax, n = v.v.length(); if (n > lim) v.v.multiplyScalar(Math.max(lim / n, Math.exp(-dt * 3))); s.jet = (s.jet || 0) - dt; if (s.jet <= 0) { s.jet = 0.5; jouerSon('purge', { volume: 0.14, hauteur: 7 }); } } else { v.v.multiplyScalar(Math.exp(-dt * VIDE.frein)); s.jet = 0; }
    v.pen += (c * 0.05 - v.pen) * Math.min(1, dt * 1.5);
    // Une coque devant : on pose la main et on glisse dessus.
    const l = v.v.length(); if (l > 0.02) { const d = v.v.clone().divideScalar(l), mur = E.vide.mur(v.p, d, 1.1 + l * dt * 2); if (mur) { const k = v.v.dot(mur); if (k < 0) { if (k < -2) { s.secousse = 0.25; jouerSon('impact-coque', { volume: 0.4, hauteur: -8 }); } v.v.addScaledVector(mur, -k * 1.15); } } }
    v.p.addScaledVector(v.v, dt); const po = porteV(), L = v.p.distanceTo(po); if (L > VIDE.cable) { const u = v.p.clone().sub(po).divideScalar(L), k = v.v.dot(u); if (k > 0) v.v.addScaledVector(u, -k); v.p.copy(po).addScaledVector(u, VIDE.cable); }
    const av = v.air; v.air = Math.max(0, v.air - dt); if (av > 40 && v.air <= 40) { bref('airbas'); jouerSon('alarme', { volume: 0.3 }); } if (v.air <= 0) { v.grappin = null; if (Sg?.debris) Sg.fil(); cable(Boolean(Sg?.debris && s.mains), 'airvide'); return; } if (Sg?.debris) tirer(dt);
  }
  const t = `${TX.air.replace('{t}', `${Math.floor(v.air / 60)}:${String(Math.floor(v.air % 60)).padStart(2, '0')}`)}`; if (elTache.children[1].textContent !== t) elTache.children[1].textContent = t;
}
function gestesVide(v, G) {
  if (v.auto || etat.etape !== 'vide') return null;
  for (const c of E.vide.butins) if (!c.pris && c.pos.distanceTo(v.p) < VIDE.portee) return { t: G.caissevide, fn: () => { c.pris = true; c.o.visible = false; etat.mains = (etat.mains || 0) + 1; jouerSon('tracteur-clic'); jouerSon('ramasse'); o.trouve?.(c.n, E.vide.butins.indexOf(c)); tParole = 0; dire(TX.dire.caisse.replace('{n}', `+${c.n}`)); I.butin(borne(I.nButin + 1, 0, 6)); } };
  if (Sg?.debris) { const c = saisir(v); if (c) return { t: G.grappin, fn: () => { v.grappin = { c, t: 0, aller: Math.max(0.12, c.pos.distanceTo(v.p) / 38) }; jouerSon('tracteur-clic', { hauteur: -4 }); } }; }
  else if (Sg) { const d = cibleV().distanceTo(v.p); if (d < 13 && !etat.vue.chose) { etat.vue.chose = 1; tParole = 0; dire(TX.vues[Sg.id]); jouerSon('cc-eveil', { hauteur: -6, volume: 0.6 }); } if (d < VIDE.portee + 1.2) return { t: G.examiner, fn: () => o.examiner(Sg.id) }; }
  else if (devant().distanceTo(v.p) < VIDE.portee + 0.6) return { t: G.sas, fn: entrer };
  if (porteV().distanceTo(v.p) < VIDE.portee) return { t: G.rentrer, muet: v.souffle < 5, fn: () => rentrerVide(Boolean(Sg?.debris && etat.mains)) };
  return null;
}
function poserVide(dt) {
  const s = etat, v = s.vide, k = v.souffle, cam = E.camera; s.secousse *= Math.exp(-dt * 2.6); E.vaisseau.position.copy(s.p); E.vaisseau.updateMatrixWorld();
  cam.position.copy(v.p); cam.position.y += Math.sin(k * 1.5) * 0.02; cam.rotation.set(v.tang + Math.sin(k * 0.9) * 0.006 + Math.sin(temps * 47) * s.secousse * 0.03, v.yaw + Math.sin(k * 0.61) * 0.007, Math.sin(k * 0.43) * 0.02 - v.pen, 'YXZ'); if (cam.fov !== 74) { cam.fov = 74; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
  E.vide.tendre(porteV(), v.p.clone().add(new THREE.Vector3(-0.35, -1.15, 0.45).applyQuaternion(cam.quaternion)), k); if ((v.vu = (v.vu || 0) + 1) % 6 === 1) E.vide.voir(v.p, new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion));
}

// --- La tourelle : la vue passe sur le dos du vaisseau, qui file tout droit ------------------------------------------------
async function tourelle() {
  const s = etat; s.etape = 'cycle'; Tr.defendre(false); jouerSon('porte', { hauteur: -3 }); noir.classList.add('on'); await attendre(380); if (etat !== s) return;
  s.tour = { yaw: Math.PI, tang: 0.06, tir: 0, pose: 0 }; { const c = [...Tr.vivants].sort((x, y) => x.p.distanceTo(s.p) - y.p.distanceTo(s.p))[0]; if (c) { const u = c.p.clone().sub(s.p).applyQuaternion(qs().clone().invert()); s.tour.yaw = Math.atan2(-u.x, -u.z); } } s.projecteur = false; E.vide.vaisseau(true); Tr.montrer(true); s.etape = 'chasse'; tache('tourelle'); dire('tourelle'); noir.classList.remove('on');
}
async function quitterTourelle(mot, n = 0) {
  const s = etat; if (!s.tour) { // les tourelles ont fait le travail : on reste où l'on est, rien ne se coupe
    s.etape = 'apres'; dire(n ? TX.dire[mot].replace('{n}', n) : mot); tache('fuir'); if (Tr.actif) Tr.fuir(); await attendre(Tr.actif ? 6500 : 3500); if (etat !== s || s.etape !== 'apres') return; Tr.arreter(); for (const n in s.echos) if (n[0] === 'x') delete s.echos[n]; if (partie) route(); else { s.etape = 'calme'; s.minute = 4; } return;
  }
  s.etape = 'cycle'; dire(n ? TX.dire[mot].replace('{n}', n) : mot); await attendre(1500); if (etat !== s) return; noir.classList.add('on'); await attendre(380); if (etat !== s) return;
  s.tour = null; Tr.arreter(); E.vide.vaisseau(false); for (const n in s.echos) if (n[0] === 'x') delete s.echos[n]; noir.classList.remove('on'); reprendre(); if (partie) route(); else { s.etape = 'calme'; s.minute = 4; tache('fuir'); }
}
function chasser(dt) {
  const s = etat, T = s.tour, calme = Tr.calme, r = Tr.avancer(dt, temps, { yaw: T?.yaw ?? Math.PI, tang: T?.tang ?? 0, tir: Boolean(T && (tenu('tir') || tenu('monte'))), occupe: s.etape === 'chasse' });
  const pan = (p) => { const v = p.clone().sub(s.p).applyQuaternion(E.camera.quaternion.clone().invert()); return borne(v.x / Math.max(1, v.length()), -0.9, 0.9); };
  if (r.tir) { jouerSon('tourelle-tir'); s.secousse = Math.max(s.secousse, 0.11); } if (r.touche) { crier('touche', { volume: T ? r.tue || r.poche ? 0.4 : 0.8 : 0.3 }); if (T) T.pose = 1; } for (const p of r.tirs) { jouerSon('tourelle-tir', { pan: pan(p), volume: 0.5, etouffe: 0.35, hauteur: -1 }); /* rien ne tremble : elles tirent sans cesse, et l'image qui vibre donne la nausée */ } if (r.crache) crier('crache', { pan: pan(r.crache) }); if (r.passe) crier('passe', { pan: pan(r.passe) });
  if (r.tue) { const d = r.ou.distanceTo(s.p); crier('meurt', { pan: pan(r.ou), volume: borne(150 / d, 0.45, 1.15), etouffe: borne((d - 60) / 400, 0, 0.6) }); } if (r.bloque) { bref('chauffe'); jouerSon('tourelle-chauffe'); }
  if (r.recu) { s.coque = Math.max(0.12, s.coque - r.recu * (calme ? CHASSE.degatsCalme : CHASSE.degats) * (T ? 1 : CHASSE.face.degats)); s.secousse = T ? 0.7 : CHASSE.face.choc; jouerSon('impact-coque', { hauteur: -5 }); if (s.coque < 0.6 && s.coque > 0.16) jouerSon('coque-plie', { retard: 0.25 }); if (s.coque < 0.16 && s.etape === 'chasse') { if (s.nid) reculer(); else quitterTourelle('lachent'); return; } }
  if (s.nid) { chasserNid(r); if (etat !== s || s.etape !== 'chasse') return; }
  if (r.tue) { s.abattus = (s.abattus || 0) + r.tue; abattu('volants', r.tue); }
  if (r.fin && s.etape === 'chasse' && !s.nid) { const n = CHASSE.prime * (s.abattus || 0); if (partie && n) o.prime?.(n); quitterTourelle(partie && n ? 'chasseprime' : 'chassefin', n); return; }
  if (Tr.vague > (s.vagueVue ?? 0)) { s.vagueVue = Tr.vague; bref('vague'); crier('appel'); }
  for (const n in s.echos) if (n[0] === 'x') delete s.echos[n]; Tr.vivants.forEach((e, i) => { s.echos[`x${i}`] = { nom: `x${i}`, pos: e.p, vif: 1.2 }; }); if (s.nid) Sg.nid.poches.forEach((x, i) => { if (x.pv > 0) s.echos[`xp${i}`] = { nom: `xp${i}`, pos: x.p, vif: 1.2 }; });
  // Aux tourelles automatiques, une ligne dit où en est le combat.
  if (!T && !s.nid && s.etape === 'chasse') { const t = TX.defense.replace('{v}', Math.min(CHASSE.vagues.length, Tr.vague + 1)).replace('{t}', CHASSE.vagues.length).replace(' · encore {n}', Tr.vivants.length ? ` · encore ${Tr.vivants.length}` : '').replace('{c}', Math.round(s.coque * 100)); if (elTache.children[1].textContent !== t) elTache.children[1].textContent = t; }
  if (T) { T.pose = Math.max(0, T.pose - dt * 7); const c = q('point'); c.style.transform = `scale(${1 + 1.6 * T.pose})`; const t = `${TX.coqueC.replace('{c}', Math.round(s.coque * 100))}${s.nid ? ` · ${TX.poches.replace('{n}', Sg.nid.reste)}` : ''}`; if (elTache.children[1].textContent !== t) elTache.children[1].textContent = t; const g = q('chaleur'); g.firstElementChild.style.width = `${Tr.chaleur * 100}%`; g.classList.toggle('trop', Tr.bloque); }
}
// Le nid : on prend la tourelle, le vaisseau tient son cercle ; ce qui est crevé le reste, même si l'on doit reculer.
async function attaquerNid() {
  const s = etat; s.etape = 'cycle'; s.auto = null; jouerSon('porte', { hauteur: -3 }); noir.classList.add('on'); await attendre(380); if (etat !== s) return;
  const d = s.p.clone().sub(Sg.nid.pos), a = Math.atan2(d.z, d.x); s.nid = { a, v: 2 }; s.yaw = -a; s.tang = s.roulis = 0; qs().setFromEuler(new THREE.Euler(0, s.yaw, 0, 'YXZ')); s.coupe = false; orbiter(0);
  // Le nez suit le cercle ; le nid est par le travers, un peu au-dessus.
  const u = Sg.nid.pos.clone().sub(s.p).applyQuaternion(qs().clone().invert()); s.tour = { yaw: Math.atan2(-u.x, -u.z), tang: Math.atan2(u.y, Math.hypot(u.x, u.z)), tir: 0, pose: 0 }; s.vagueVue = 0; s.projecteur = false; E.vide.vaisseau(true); Tr.montrer(true); Tr.commencer({ calme: o.calme?.(), nid: Sg.nid });
  s.etape = 'chasse'; tache('tourelle'); file.length = 0; tParole = 0; dire('nidtour'); jouerSon('alarme', { volume: 0.4 }); noir.classList.remove('on');
}
function chasserNid(r) {
  const s = etat; if (r.poche) { s.secousse = 0.5; jouerSon('nid-poche'); const n = Sg.nid.reste; tParole = 0; file.length = 0; if (n) dire(TX.dire.poche.replace('{n}', n)); else { s.secousse = 1; o.nidCreve?.(); abattu('nids'); jouerSon('nid-meurt'); dire('nidmort'); } }
  if (r.fin) quitterNid();
}
async function reculer() { const s = etat; s.etape = 'cycle'; tParole = 0; file.length = 0; dire('nidrecul'); await attendre(900); if (etat === s) quitterNid(true); }
async function quitterNid(recul) {
  const s = etat; s.etape = 'cycle'; await attendre(recul ? 0 : 900); if (etat !== s) return; noir.classList.add('on'); await attendre(380); if (etat !== s) return; const n = s.nid; s.nid = s.tour = null; Tr.arreter(); E.vide.vaisseau(false); for (const k in s.echos) if (k[0] === 'x') delete s.echos[k];
  // De retour au siège, le nez vers lui ; à bonne distance s'il a fallu fuir.
  if (recul) { s.p.set(Sg.nid.pos.x + Math.cos(n.a) * (Sg.nid.D.orbite + 40), Sg.nid.pos.y - 8, Sg.nid.pos.z + Math.sin(n.a) * (Sg.nid.D.orbite + 40)); s.coque = Math.max(s.coque, 0.7); }
  s.v.set(0, 0, 0); const d = Sg.nid.pos.clone().sub(s.p); qs().setFromEuler(new THREE.Euler(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0, 'YXZ')); reprendre(); noir.classList.remove('on'); if (recul) { s.etape = 'nid'; tache('nid'); } else { s.fait = true; route(); }
}
function poserTour(dt) {
  const s = etat, T = s.tour; s.secousse *= Math.exp(-dt * 4); E.vaisseau.position.copy(s.p); E.vaisseau.updateMatrixWorld(); Tr.placer(E.camera, T.yaw, T.tang, dt); const b = s.secousse * 0.02; E.camera.rotateX(Math.sin(temps * 53) * b); E.camera.rotateY(Math.sin(temps * 41) * b); T.oeil = (T.oeil || TOURELLE_VUE.repos) + ((tenu('tir') ? TOURELLE_VUE.tir : TOURELLE_VUE.repos) - (T.oeil || TOURELLE_VUE.repos)) * Math.min(1, dt * 3.5); /* en tirant, on se penche sur la hausse : ce qu'on vise grossit */ if (Math.abs(E.camera.fov - T.oeil) > 0.02) { E.camera.fov = T.oeil; E.camera.updateProjectionMatrix(); } E.camera.updateMatrixWorld();
}

// --- La caméra de coque : son vaisseau vu du dehors, pendant que tout continue -----------------------------------------------
const peutSortirCamera = () => { const s = etat; return Boolean(s && s.assis && s.siege > 0.98 && !s.vide && !s.tour && !s.coupe && s.etape !== 'cycle' && s.etape !== 'ombre'); };
function regarderDehors(oui = !etat?.hors) {
  const s = etat; if (!s || oui === Boolean(s.hors) || (oui && !peutSortirCamera())) return;
  if (oui) { const C = CAMERA_COQUE; s.hors = { cap: s.yaw, a: C.cap, h: C.haut, d: C.recul, loin: C.recul }; tenues.clear(); } else { s.hors = null; s.recentre = 1; }
  E.vide.vaisseau(oui); Tr.surCoque(oui); jouerSon('lampe'); q('camera').hidden = !oui; q('point').hidden = oui; bOeil.firstChild.textContent = oui ? TX.cameraRetour : TX.camera;
  noir.classList.add('on'); setTimeout(() => { if (etat === s && s.etape !== 'cycle' && !s.dort) noir.classList.remove('on'); }, 90);
}
function poserHors(dt) {
  const s = etat, H = s.hors, C = CAMERA_COQUE; s.secousse *= Math.exp(-dt * 2.6); E.vaisseau.position.copy(s.p); E.vaisseau.updateMatrixWorld();
  H.cap += angle(s.yaw - H.cap) * (1 - Math.exp(-dt * C.suit)); const y = H.cap + H.a, cible = new THREE.Vector3(...C.centre).applyMatrix4(E.vaisseau.matrixWorld), dir = new THREE.Vector3(Math.sin(y) * Math.cos(H.h), Math.sin(H.h), Math.cos(y) * Math.cos(H.h));
  // Un rocher, l'épave : la caméra se rapproche plutôt que d'entrer dedans.
  const libre = E.obstacle(cible.clone().addScaledVector(dir, 15), dir, H.d); const d = Math.min(H.d, Math.max(18, 13 + libre)); H.loin += (d - H.loin) * (d < H.loin ? 1 : 1 - Math.exp(-dt * 3));
  E.camera.position.copy(cible).addScaledVector(dir, H.loin); E.camera.up.set(0, 1, 0); E.camera.lookAt(cible); if (E.camera.fov !== C.angle) { E.camera.fov = C.angle; E.camera.updateProjectionMatrix(); } E.camera.updateMatrixWorld();
}

// --- Ce que la touche E ferait -----------------------------------------------------------------------------------------
function gestes() {
  const s = etat, G = TX.gestes; if (s.vide) return gestesVide(s.vide, G); if (s.tour) return null; if (s.hors) return null; if (s.etape === 'chasse' && s.assis && s.siege > 0.98) return { t: G.tourelle, fn: tourelle }; const pres = (x, z, d) => Math.hypot(s.x - x, s.z - z) < d; if (s.siege > 0.02 && s.siege < 0.98) return null; if (s.auto) { if (s.assis) return seLever() ? { t: G.lever, fn: lever } : null; if (!pres(0, 1.9, 0.95) && !pres(-4, 12.6, 1.5) && !pres(-5.3, 4, 1.1) && !pres(-0.9, 2.8, 1.15) && !pres(-3.7, 3, 1.2) && !pres(4.3, 12, 1.7) && !(s.z > 2.4 && s.z < 5.9 && s.x > 0.1)) return null; }
  if (s.assis) {
    if (s.etape === 'ombre') return s.coupe ? null : { t: G.couper, touche: 'F', fn: couper }; // quelque chose passe : une seule chose à faire, puis attendre
    if (s.coupe && !s.amarre) return { t: G.rallumer, touche: 'F', fn: couper };
    if (s.etape === 'balise') { const d = s.p.distanceTo(E.contacts.balise.pos); if (d < LIEUX.balise.portee) { if (s.v.length() > LIEUX.balise.lent) bref('lent'); else return { t: G.caisse, fn: hisser }; } }
    if (s.etape === 'epave' && s.main) { const d = s.p.distanceTo(E.quai.approche); if (d < LIEUX.epave.portee) { if (s.v.length() > LIEUX.epave.lent) bref('lent'); else return { t: G.accoster, fn: accoster }; } }
    if (s.etape === 'passage' && s.p.distanceTo(Sg.passage.pos) < Sg.passage.D.portee + Sg.passage.r) return { t: G.passer, fn: passer };
    if (s.etape === 'nid' && s.p.distanceTo(Sg.nid.pos) < Sg.nid.D.prise) return { t: G.tourelle, fn: attaquerNid };
    if (s.etape === 'suivre') for (const c of Sg.sites) { if ((!c.vrai && !c.caisse) || c.pos.distanceTo(s.p) > c.r + SIGNAL.portee) continue; if (s.v.length() > SIGNAL.lent) { bref('lent'); continue; }
      return c.vrai ? { t: G.examiner, fn: () => o.examiner(Sg.id) } : { t: G.tole, fn: () => { Sg.prendre(c); s.morts.add(c.nom); I.butin(borne(I.nButin + 1, 0, 6)); jouerSon('tracteur-clic'); jouerSon('ramasse'); s.secousse = 0.3; o.trouve?.(c.n, Sg.sites.indexOf(c)); tParole = 0; dire(TX.dire.tole.replace('{n}', `+${c.n}`)); } }; }
    if (s.etape === 'partir') return { t: G.partir, fn: partir };
    if (s.etape === 'route' && !s.dest.length && !o.barre) return { t: G.route, fn: () => o.fin('route') };
    if (s.dest.length) { const c = s.dest[s.choix]; return { t: `${c.reste ? G.rester : `${s.etape === 'epave' ? G.accoster : G.aller} : ${c.dit || joli(c.nom)}`}${s.dest.length > 1 ? ` · ${G.changer}` : ''}`, fn: () => { c.go(); s.choix = 0; } }; }
    if (!s.main && !s.coupe && s.delai <= 0 && ['ecouter', 'signal'].includes(s.etape)) return { t: G.scanner, touche: 'R', fn: () => ecouter() }; // la première chose à faire, avant de se lever
    return s.v.length() < 3 || !s.main || s.amarre || s.alerte ? { t: G.lever, fn: lever, muet: s.main && !s.amarre && !s.alerte } : null;
  }
  if (s.alerte) for (const f of I.panne.feux) if (f.force > 0 && Math.hypot(s.x - f.pos.x, s.z - f.pos.z) < 2.3) return { t: f.sorte === 'feu' ? G.eteindre : G.vanne, tenir: (dt) => { f.force = Math.max(0, f.force - dt / PANNE.geste); s.bruitE = (s.bruitE || 0) - dt; if (s.bruitE <= 0) { s.bruitE = 0.7; jouerSon(f.sorte === 'feu' ? 'purge' : 'grincement', { volume: 0.7, hauteur: 5 }); } if (f.force <= 0.02) { f.force = 0; jouerSon('courant'); } }, k: () => 1 - f.force };
  if (pres(0, 1.9, 0.95)) return { t: G.asseoir, fn: asseoir };
  if (s.etape === 'dehors' && pres(5.3, 8, 1.1)) return { t: Sg.debris ? G.sortir : G.dehors, fn: () => sortirVide() };
  if (pres(5.3, 8, 1.1)) return s.amarre && s.etape === 'sas' ? s.tordu ? { t: G.vide, fn: () => sortirVide() } : { t: St ? (Nef ? TX.nef : TX.station).sas : G.sas, fn: entrer } : { t: G.porte, fn: () => { bref('verrou'); jouerSon('refus'); } };
  if (pres(-4, 12.6, 1.5)) return { t: G.butin, fn: () => { tParole = 0; dire(I.nButin ? TX.lignes.butin : TX.lignes.vide); } };
  // À bord, pendant qu'il se conduit : pousser les moteurs, regarder dehors, souffler.
  const face = (x, z) => { const d = Math.hypot(x - s.x, z - s.z) || 1; return ((x - s.x) * -Math.sin(s.regard[0]) + (z - s.z) * -Math.cos(s.regard[0])) / d > 0.6; };
  const une = (nom) => () => { const L = TX.lignes[nom], n = s.dits[nom] = (s.dits[nom] ?? -1) + 1; tParole = 0; dire(L[n % L.length]); };
  if (pres(4.3, 12, 1.7) && face(4.3, 12)) return s.auto?.nez && !s.auto.pousse ? { t: G.moteurs, tenir: (dt) => { const m = s.auto; if (!m) return; m.main = (m.main || 0) + dt / 1.4; s.secousse = Math.max(s.secousse, 0.05 * m.main); s.bruitE = (s.bruitE || 0) - dt; if (s.bruitE <= 0) { s.bruitE = 0.45; jouerSon('courant', { hauteur: -8 + m.main * 6, volume: 0.6 }); } if (m.main >= 1) { m.pousse = true; s.secousse = 0.25; tParole = 0; dire(TX.lignes.pousse); jouerSon('coque-plie', { volume: 0.5 }); } }, k: () => s.auto?.main || 0 } : { t: G.machines, fn: () => { tParole = 0; dire(TX.lignes.machines); } };
  if (pres(-0.9, 2.8, 1.15) && face(-0.9, 2.8)) return { t: G.tasse, fn: () => { jouerSon('ramasse', { volume: 0.4 }); une('tasse')(); } };
  if (pres(-3.7, 3, 1.2) && face(s.x, 0)) return { t: G.hublot, fn: une(s.etape !== 'epave' ? 'hublot' : St ? 'hublotstation' : 'hublotepave') };
  if (I.carre.etagere.x - s.x < 1.8) { const id = I.carre.visee(I.camera); if (id) { const a = ARMES.get(id), prete = id === I.carre.portee; return { t: (prete ? G.armeprete : G.prendrearme).replace('{arme}', a.nom), fn: () => { if (!prete && (o.armer ? o.armer(id) === false : false)) return; if (!prete) { jouerSon('chargeur'); s.secousse = Math.max(s.secousse, 0.03); ratelier(id); } tParole = 0; dire(`${a.nom}. ${a.tir}.`); } }; } }
  { const e = I.carre.etagere, dz = Math.abs(s.z - e.z); if (e.x - s.x < 1.35 && dz < 1.5 && face(e.x, s.z)) { const n = palmares.volants + palmares.sentinelles + palmares.nids; // la radio est au bout, à droite
    if (s.z - e.z > 0.5) return { t: I.carre.allumee ? G.radio2 : G.radio, fn: () => { I.carre.radio(true); jouerSon('radio'); une('radio')(); } };
    return { t: G.trophees, fn: () => { const L = TX.lignes.trophees; tParole = 0; dire(L[n > 1 ? (n > 60 ? 3 : 2) : n].replace('{n}', n)); } }; } }
  if (pres(-5.3, 4, 1.1) && s.auto?.nez && !s.dort && s.auto.t < 0.8) return { t: G.dormir, fn: dormir };
  if (pres(-5.3, 4, 1.1)) return { t: G.couchette, fn: () => { tParole = 0; dire(TX.lignes.couchette); } };
  return null;
}
function abattu(sorte, n = 1) { if (o.abattu) o.abattu(sorte, n); else palmares[sorte] += n; accrocher(); }
// Le râtelier du carré : ce qu'on possède, et l'arme qui part avec nous.
function ratelier(id) { const r = o.armes?.(); if (r) I?.carre.ranger(id ? { ...r, porte: id } : r); }
function accrocher() { Object.assign(palmares, o.palmares?.()); I?.carre.trophees(palmares); ratelier(); } // dans une partie, c'est la sauvegarde qui compte
// Dormir pendant le trajet : le noir, et l'on se réveille presque arrivé.
async function dormir() {
  const s = etat, m = s.auto; if (!m?.nez) return; noir.classList.add('on'); jouerSon('pas', { hauteur: -4 }); s.dort = true; await attendre(1300); if (etat !== s) return;
  if (s.auto === m && m.t < 0.88) { m.t = 0.88; m.pre = 0; m.dit = true; qs().copy(m.q1); s.croise = 0; } s.dort = false; noir.classList.remove('on'); tParole = 0; file.length = 0; dire(TX.lignes.reveil);
}
function hisser() { const s = etat; E.prendre(); I.butin(1); delete s.echos.balise; jouerSon('tracteur-clic') || jouerSon('porte', { hauteur: -4 }); jouerSon('ramasse'); s.secousse = 0.3; s.etape = s.connus && !s.main ? 'epave' : 'retour'; tache(s.etape); dire('prise'); s.delai = Math.min(s.delai, 1.5); }
function lever() { const s = etat; s.assis = false; s.x = 0; s.z = 1.85; s.mx = s.mz = 0; s.regard = [s.tete[0], s.tete[1]]; jouerSon('pas', { hauteur: -2 }); }
function asseoir() { const s = etat; s.assis = true; s.tete = [angle(s.regard[0]), s.regard[1]]; s.visee = [s.yaw, s.tang]; s.recentre = 1; jouerSon('pas', { hauteur: -3 }); if (Sg?.debris && s.etape === 'route' && s.sort === 'chasse') { s.etape = 'fuir'; tache('fuir'); s.minute = 5; } }
function couper() { const s = etat; if (!s.assis || s.auto || s.amarre) return; s.coupe = !s.coupe; if (s.coupe) { s.projecteur = false; jouerSon('courant', { hauteur: -9 }); dire('noir'); } else { jouerSon('courant'); reprendre(); dire('rallume'); } }

// --- L'épave : la visière du jeu, dans le même écran ----------------------------------------------------------------------
async function entrer() {
  const s = etat; s.etape = 'cycle'; if (!s.vide) I.sasExterieur(1); jouerSon('purge', { volume: 0.8 }); jouerSon('porte'); s.secousse = 0.2; await attendre(700); noir.classList.add('on'); await attendre(420); if (etat !== s) return;
  bord.hidden = true; tenues.clear(); A.racine.getElementById('app').classList.remove('nu'); dedans = true; taire();
  await o.entrer(); R.oublier(); noir.classList.remove('on');
}
function sortir() { dedans = false; visiere.liberer(true); A.racine.getElementById('app').classList.add('nu'); R.oublier(); }
async function revenir(caisses, mot = '') {
  const s = etat; noir.classList.add('on'); jouerSon('porte'); await attendre(420); if (!s || etat !== s) return; sortir(); prendre(); accrocher(); bord.hidden = false; I.butin(borne(caisses + (s.mains || 0), 0, 6)); if (s.vide) { const v = s.vide, b = porteV().sub(E.quai.porte); s.mains = (s.mains || 0) + caisses; v.p.copy(devant()); v.v.set(0, 0, 0); v.yaw = Math.atan2(-b.x, -b.z); v.tang = Math.atan2(b.y, Math.hypot(b.x, b.z)); s.etape = 'vide'; cable(true, 'cable'); if (mot) dire(mot); noir.classList.remove('on'); return; } s.x = 5.2; s.z = 8; s.regard = [Math.PI / 2, 0]; I.sasExterieur(0); noir.classList.remove('on'); s.etape = 'partir'; tache('partir'); dire(partie && !caisses ? 'bredouille' : 'revenu'); if (mot) dire(mot);
}
const attendre = (ms) => new Promise((r) => { setTimeout(r, ms); });

// --- Ce qui arrive --------------------------------------------------------------------------------------------------------
function suite(dt) {
  const s = etat, reste = () => { s.minute -= dt; return s.minute <= 0; };
  if (s.etape === 'epave' && !s.vue.epave && s.p.distanceTo(E.contacts.epave.pos) < 430) { s.vue.epave = 1; dire('vue'); }
  if (Sg && !Sg.passage && !Sg.surNous && !Sg.debris && !Sg.large && !s.vue.chose && Sg.vrai.pos.distanceTo(s.p) < Sg.vrai.r + SIGNAL.vue) { s.vue.chose = 1; s.sur = true; tParole = 0; dire(TX.vues[Sg.id]); if (Sg.id === 'phare') { Sg.eteindre(); jouerSon('courant', { hauteur: -8 }); } if (Sg.id === 'chant' || Sg.id === 'convoi') jouerSon('cc-eveil', { hauteur: -12 }); }
  if (partie && s.sort === 'ombre' && s.etape === 'fuir') { s.etape = 'calme'; s.minute = 5; }
  if (s.sort === 'chasse' && s.etape === (partie ? 'fuir' : 'calme') && (!s.main || (s.assis && s.siege > 0.98)) && !s.vide && reste()) { s.sort = ''; s.etape = 'chasse'; tache('chasse'); Tr.commencer({ calme: o.calme?.() }); Tr.defendre(true); dire('chasse'); s.secousse = 0.4; jouerSon('alarme', { volume: 0.5 }); crier('appel', { retard: 0.3 }); return; }
  if (s.etape === 'fuir' && reste()) { s.etape = 'panne'; tache('panne'); s.alerte = true; s.secousse = 1; I.panne.allumer(); jouerSon('explosion', { hauteur: -3, volume: 0.8 }); dire('panne'); s.air = 1; s.sirene = 0.5; }
  if (s.etape === 'panne') { s.air = Math.max(0.12, s.air - dt / PANNE.air); s.sirene -= dt; if (s.sirene <= 0) { s.sirene = 2.6; jouerSon('alarme', { volume: 0.5 }); } if (I.panne.reste <= 0.01) { s.alerte = false; I.panne.on = false; dire('pannefin'); if (partie) { route(); s.air = 1; } else { s.etape = 'calme'; s.minute = 3; tache('fuir'); } } }
  if (s.etape === 'calme') { s.air = Math.min(1, s.air + dt * 0.05); if (s.assis && s.siege > 0.98 && reste()) { s.etape = 'ombre'; tache('silence'); E.ombre.lancer(s.p, qs()); s.vus = 0; dire('ombre'); s.echos.ombre = { nom: 'ombre', pos: E.ombre.G.position, vif: 9 }; s.plainte = 1.5; } }
  if (s.etape === 'ombre') {
    s.plainte -= dt; const d = E.ombre.G.position.distanceTo(s.p), pan = borne(Math.sin(relatif(E.ombre.G.position).cap), -0.8, 0.8); if (s.plainte <= 0) { s.plainte = 5.5; jouerSon('cc-eveil', { hauteur: -12, volume: borne(700 / d, 0.4, 1.8), pan }); jouerSon('grincement', { hauteur: -10, pan }); }
    s.secousse = Math.max(s.secousse, borne(0.22 - d / 2600, 0, 0.2)); const bruyant = !s.coupe && E.ombre.t * PASSAGE.duree > PASSAGE.tolerance; E.ombre.regard = borne(E.ombre.regard + dt * (bruyant ? 0.28 : -0.22), 0, 1);
    if (E.ombre.regard > 0.35 && s.vus < 1) { s.vus = 1; bref('vus'); jouerSon('boss-expose', { hauteur: -6 }); } if (E.ombre.regard >= 1 && s.vus < 2) { s.vus = 2; cogner(0.3); dire('choc'); jouerSon('cc-coup', { hauteur: -9, volume: 1.6 }); s.v.add(new THREE.Vector3(18, -6, 4)); }
    if (E.ombre.t < 0) { delete s.echos.ombre; dire('parti'); if (partie) route(); else { s.etape = 'fin'; tache('fin'); s.minute = 9; } }
  }
  if (s.etape === 'fin' && reste()) { const n = s.abattus || 0; arreter(); o.fin('fin', n); }
}

// --- La caméra, puis l'image ---------------------------------------------------------------------------------------------
function poser(dt) {
  if (etat.vide) { poserVide(dt); return; } if (etat.tour) { poserTour(dt); return; } if (etat.hors) { poserHors(dt); return; } suivre(); const s = etat, cam = I.camera; s.siege = borne(s.siege + dt * (s.assis ? 1.5 : -1.5), 0, 1); const e = doux(s.siege), h = 1.64 + Math.sin(s.pied * 6.6) * 0.022 * s.marche;
  if (s.recentre) { const k = Math.exp(-dt * 4); s.tete[0] *= k; s.tete[1] *= k; if (Math.abs(s.tete[0]) + Math.abs(s.tete[1]) < 0.02) s.recentre = 0; }
  const lx = s.assis ? s.tete[0] : angle(s.regard[0]), ly = s.assis ? s.tete[1] : s.regard[1]; s.secousse *= Math.exp(-dt * 2.6);
  const t = temps, b = s.secousse * 0.035 + s.gaz * s.gaz * 0.0014 * (1 + s.boost), sx = (Math.sin(t * 47) + Math.sin(t * 31.7)) * b, sy = (Math.sin(t * 53) + Math.cos(t * 37.1)) * b;
  cam.position.set(SIEGE[0] * e + s.x * (1 - e) + sx * 0.4 - s.vy * 0.035 * e, SIEGE[1] * e + h * (1 - e) + sy * 0.4, SIEGE[2] * e + s.z * (1 - e) + (0.03 * s.gaz) * e);
  cam.rotation.set(ly - 0.08 * e + sy * 0.5, lx + sx * 0.5, sx * 0.4 - s.roulis * 0.25 * e, 'YXZ'); cam.fov = 74 + 5 * s.boost * e; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  E.vaisseau.position.copy(s.p); E.vaisseau.updateMatrixWorld(); E.camera.position.copy(cam.position).applyMatrix4(E.vaisseau.matrixWorld); E.camera.quaternion.copy(qs()).multiply(cam.quaternion); if (E.camera.fov !== cam.fov) { E.camera.fov = cam.fov; E.camera.updateProjectionMatrix(); } E.camera.updateMatrixWorld();
}
const elReps = new Map(), pt = { v: null };
function reperes(dt) {
  const s = etat, vus = new Set(), bords = { g: [], d: [] }; pt.v ||= new THREE.Vector3(); let liste = [];
  for (const nom in s.echos) { const c = s.echos[nom]; c.vif -= dt / ECOUTE.trait * 1.3; if (s.auto?.nez && s.auto.pos && c.pos.distanceTo(s.auto.pos) < 200) c.vif = Math.max(c.vif, Math.min(0.62, (s.p.distanceTo(s.auto.pos) - 160) / 150)); /* là où l'on va reste affiché tout le trajet */ if (c.vif <= 0) { delete s.echos[nom]; continue; } const r = relatif(c.pos); liste.push({ nom, vif: c.vif, mot: c.mot, ...r }); if ((!s.assis && !s.vide) || s.coupe) continue;
    vus.add(nom); let el = elReps.get(nom); if (!el) { el = document.createElement('div'); el.className = 'poste-rep'; el.append(document.createElement('span')); q('reps').append(el); elReps.set(nom, el); }
    pt.v.copy(c.pos).project(E.camera); const der = pt.v.z > 1; let x = pt.v.x, y = pt.v.y; if (der) { x = r.cap > 0 ? 1 : -1; y = 0; } const hors = der || Math.abs(x) > 0.92; const vif = nom[0] === 'x'; if (vif && !hors && (r.d < 170 || nom[1] === 'p')) { el.style.opacity = 0; continue; } x = borne(x, -0.92, 0.92); y = borne(y, -0.55, x < -0.55 ? Math.max(0, 1 - 250 / racine.clientHeight) : 0.8); /* en haut à gauche, la tâche en cours garde sa place */ if (hors) bords[x > 0 ? 'd' : 'g'].push({ el, d: r.d, x, y, ennemi: vif }); el.style.transform = `translate(${(x + 1) / 2 * racine.clientWidth}px,${(1 - y) / 2 * racine.clientHeight}px)`; el.style.opacity = Math.min(vif && !hors ? 0.55 : 1, c.vif * 1.6); el.classList.toggle('gauche', x > 0.4); const t = vif && !hors ? '' : `${c.mot ? `${c.mot} · ` : ''}${hors ? (r.cap > 0 ? '› ' : '‹ ') : ''}${r.d > 999 ? `${(r.d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(r.d)} m`}`; if (el.firstChild.textContent !== t) el.firstChild.textContent = t; }
  for (const [n, el] of elReps) if (!vus.has(n)) { el.remove(); elReps.delete(n); }
  // Au bord de l'écran, les distances s'écrivaient l'une sur l'autre : un seul repère par côté pour les ennemis (le plus proche, et combien), les autres écartés.
  for (const k in bords) { const L = bords[k], en = L.filter((b) => b.ennemi).sort((a, b) => a.d - b.d); for (const b of en.slice(1)) b.el.style.opacity = 0; if (en.length > 1) en[0].el.firstChild.textContent = en[0].el.firstChild.textContent.replace(' ', ` ${en.length} à `);
    const R = [...L.filter((b) => !b.ennemi), ...en.slice(0, 1)].sort((a, b) => b.y - a.y); for (let i = 1; i < R.length; i++) if (R[i - 1].y - R[i].y < 0.1) { R[i].y = R[i - 1].y - 0.1; R[i].el.style.transform = `translate(${(R[i].x + 1) / 2 * racine.clientWidth}px,${(1 - R[i].y) / 2 * racine.clientHeight}px)`; } }
  return liste;
}
const son = { casque: 0, niveau: 0, vitesse: 0, boost: 0, station: 0 }; let reacteur = null, ambiance = null, souffle = null, pres = null, presNom = '';
// Chaque famille a sa voix (data/sons.js) ; ce qui n'en a pas prend celle de l'essaim.
function crier(quoi, options) { const n = `${Tr?.espece || 'essaim'}-${quoi}`; return jouerSon(n in SONS ? n : `essaim-${quoi}`, options); }
function sonner() { if (o.sonsDehors) return; (reacteur ||= sonContinu('reacteur'))?.regler(son); (ambiance ||= sonContinu('station'))?.regler({ niveau: son.station }); if (son.casque || souffle) (souffle ||= sonContinu('epave'))?.regler({ niveau: son.casque ? 0.12 : 0, casque: true, effort: son.casque }); }
// Ce qui est dehors et qu'on sent dans la coque : le nid, le passage. De près, la tôle travaille.
function sentirDehors(dt) {
  if (o.sonsDehors) return; const s = etat, nom = Sg?.nid ? 'nid' : Sg?.passage?.type; if (pres && presNom !== nom) { pres.arreter(); pres = null; } if (!nom) return; pres ||= sonContinu(`dehors-${presNom = nom}`);
  const N = Sg.nid || Sg.passage, d = N.pos.distanceTo(s.p) - N.r, f = Sg.nid ? (Sg.nid.reste ? borne(1 - d / 420, 0, 1) : 0) : Math.max(N.force || 0, borne(1 - d / (N.D.portee * 2.6), 0, 1) * 0.5), r = relatif(N.pos);
  pres.regler({ niveau: f * (s.vide || s.amarre ? 0.5 : 1) * (0.5 + 0.5 * f), force: f, pan: borne(Math.sin(r.cap), -0.7, 0.7) });
  if (nom === 'troudenoir' && f > 0.2) { s.plie = (s.plie ?? 1.5) - dt * (0.6 + f * 1.6); if (s.plie <= 0) { s.plie = 2 + Math.random() * 3; jouerSon('coque-plie', { volume: 0.5 + 0.7 * f, pan: Math.random() * 1.6 - 0.8 }); } }
}
// Les petites tuyères : un souffle quand on glisse de côté ou qu'on vire sec.
function souffler(c) { const s = etat, v = c || (Math.abs(s.vy) > 0.32 ? Math.sign(s.vy) : 0); if (v !== (s.tuyere || 0)) { s.tuyere = v; if (v) jouerSon('jet', { pan: -0.6 * v }); } }
function taire() { pres?.arreter(); pres = null; son.casque = son.niveau = son.station = son.boost = 0; sonner(); }
function image(dt) {
  if (!R || !etat || dedans) return;
  if (!o.enPause()) avancer(dt); if (!etat || dedans) return;
  A.qualite(); dessiner();
}
function avancer(dt) {
  const s = etat; sansSouris = document.pointerLockElement ? 0 : sansSouris + dt; if (clic.hidden !== sansSouris < 0.8) clic.hidden = sansSouris < 0.8; temps += dt; s.delai -= dt; if (s.onde >= 0) { s.onde += dt / 1.6; if (s.onde > 1) s.onde = -1; }
  voler(dt); if (Sg?.passage) attirer(dt); E.passer(dt, temps); croiser(dt); Sg?.image(dt, temps); if (!s.assis && s.siege < 0.02) { if (s.vide) flotter(dt); else marcher(dt); } if (Tr.actif || s.tour) chasser(dt); else Tr.veiller(dt, temps, !s.vide); if (etat !== s) return; suite(dt); if (etat !== s) return; poser(dt); paroles(dt);
  s.pk += ((s.projecteur && !s.coupe ? 1 : 0) - s.pk) * Math.min(1, dt * 9); s.dest = destinations(); const G = s.geste = gestes(); elGeste.classList.toggle('on', Boolean(G && !G.muet)); if (G && !G.muet) { const t = G.touche || 'E'; elGeste.children[0].textContent = t; if (elGeste.children[1].textContent !== G.t) elGeste.children[1].textContent = G.t; elGeste.children[2].style.width = G.k ? `${G.k() * 100}%` : '0'; }
  s.tenir = G?.tenir && tenu('agir') ? 1 : 0; if (s.tenir) G.tenir(dt); elTache.classList.toggle('on', !s.assis || Boolean(s.tour)); if (q('chaleur').hidden === Boolean(s.tour)) q('chaleur').hidden = !s.tour;
  const echos = reperes(dt), but = s.auto?.pos ? s.auto.pos : s.etape === 'balise' ? E.contacts.balise.pos : s.etape === 'epave' ? E.quai.approche : s.etape === 'passage' ? Sg.passage.pos : (s.etape === 'suivre' || s.etape === 'nid') && s.sur ? Sg.vrai.pos : null; s.liste = echos; s.but = but && relatif(but); s.dt = dt;
  son.niveau = s.coupe || s.amarre ? 0 : 0.35 + 0.65 * s.gaz; son.vitesse = s.gaz; son.boost = s.boost; son.station = s.vide ? 0 : s.coupe ? 0.06 : 0.42; son.casque = s.vide ? 0.25 + 0.6 * (1 - s.vide.air / VIDE.air) : 0; sonner(); sentirDehors(dt);
  if (s.hors && !peutSortirCamera()) regarderDehors(false); { const la = Boolean(s.hors) || peutSortirCamera(); if (bOeil.hidden === la) bOeil.hidden = !la; }
  const carte = partie && !s.auto && s.etape !== 'cycle' && !s.alerte && !s.vide?.auto && !s.tour && !(o.barre && (!s.assis || s.amarre || s.vide || ['route', 'chasse', 'ombre'].includes(s.etape))); if (bCarte.hidden === carte) bCarte.hidden = !carte; const sl = partie && (s.etape === 'epave' || Boolean(viser())) && s.assis && !s.auto && s.main; { const m = Sg?.nid || Sg?.passage ? TX.seulNid : Sg ? TX.seulSignal : TX.seul; if (bSeul.firstChild.data !== m) bSeul.firstChild.data = m; } { const vd = Boolean(s.vide), t = s.hors ? TX.aideCamera : s.tour ? TX.aideTour : vd ? Sg?.debris ? TX.aideDebris : TX.aideVide : s.main ? TX.aide : s.etape === 'chasse' ? TX.aideAuto2 : TX.aideAuto, on = Boolean(s.hors) || vd || sl || (!s.main && s.assis && !s.auto && !s.amarre) || Boolean(s.tour) || s.etape === 'signal'; if (q('aide').textContent !== t) q('aide').textContent = t; q('aide').hidden = !on; } if (bSeul.hidden === sl) { bSeul.hidden = !sl; }
}
function eclairer() { if (!Sg) { const d = Math.min(E.quai.porte.distanceTo(etat.p), E.contacts.epave.pos.distanceTo(etat.p) * 0.8); return { pres: Math.max(12, d) }; } if (Sg.surNous || Sg.debris || Sg.passage || Sg.large) return {}; let m = null, dm = Infinity; for (const c of Sg.sites) { const d = c.pos.distanceTo(etat.p); if (d < dm) { dm = d; m = c; } } return { pres: Math.max(6, dm - m.r * 0.4), vers: m.pos, large: m.r }; }
function dessiner() {
  const s = etat, dt = o.enPause() ? 0 : s.dt || 0, dehors = s.assis || s.siege > 0 || s.z < 6.5; R.taille(); if (s.vide || s.tour || s.hors) { E.image(dt, temps, { projecteur: s.pk, px: R.pr }); R.U.uT.value = temps; R.U.uFrost.value = 0; R.dessiner(true, true); return; } E.image(dt, temps, { projecteur: s.pk, px: R.pr, ...eclairer() });
  if ((tCale -= dt) < 0) { tCale = 0.5; I.soute.manifeste(o.cale?.() || { lignes: [[TX.caisses, I.nButin]], total: I.nButin, place: 6 }); }
  I.image(dt, temps, { secousse: s.secousse, coupe: s.coupe, alerte: s.alerte, assis: s.assis, amarre: s.amarre, vitesse: s.auto?.nez ? s.allure : s.v.length(), dest: s.assis ? s.dest || [] : [], choix: s.choix, gaz: s.gaz, coque: s.coque, air: s.air, projecteur: s.projecteur, onde: s.onde, echos: s.liste || [], pretEcoute: s.delai <= 0, tache: s.auto?.nez ? TX.taches.voyage : s.tacheMots || TX.taches[s.tache], but: s.but, jouer: (n) => jouerSon(n, { volume: 0.7 }) });
  R.U.uT.value = temps; R.U.uFrost.value = 0; R.dessiner(dehors);
}

// --- Clavier et souris ------------------------------------------------------------------------------------------------------
const tenu = (a) => tenues.has(a);
const action = (c) => ({ ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite', ShiftLeft: 'pousse', ShiftRight: 'pousse', KeyE: 'agir', Enter: 'agir', KeyR: 'ecouter', KeyL: 'projecteur', KeyF: 'couper', KeyX: 'carte', KeyB: 'livre', KeyP: 'seul', KeyM: 'main', KeyV: 'hors', Semicolon: 'main', Space: 'monte', KeyC: 'descend' }[c] || ['haut', 'bas', 'gauche', 'droite'].find((a) => entree.touche(a) === c));
document.addEventListener('keydown', (e) => {
  if (dedans || !etat || o.enPause() || e.ctrlKey || e.metaKey || e.altKey) return; const a = action(e.code); if (!a) return; e.preventDefault(); e.stopPropagation(); if (e.repeat) return; tenues.add(a); if (a === 'carte') { if (!bCarte.hidden) quitterLieu(); return; } if (a === 'livre') { o.barre?.carnet(); return; } if (a === 'seul') { seul(); return; } if (a === 'hors') { regarderDehors(); return; } if (etat.hors) { if (a === 'agir' || a === 'monte') { tenues.delete(a); regarderDehors(false); return; } if (a === 'couper') regarderDehors(false); } if (a === 'main') { basculer(); return; }
  if (etat.assis && !etat.main && !etat.tour) { if ((a === 'haut' || a === 'bas') && etat.dest?.length > 1) { choisir(a === 'bas' ? 1 : -1); return; } if (a === 'monte' && seLever()) { lever(); tenues.delete('monte'); return; } }
  if (a === 'agir' && etat.geste?.fn) etat.geste.fn(); if (a === 'ecouter') ecouter(); if (a === 'couper') couper(); if (a === 'projecteur' && !etat.coupe) { etat.projecteur = !etat.projecteur; jouerSon('lampe'); }
}, true);
document.addEventListener('keyup', (e) => { const a = action(e.code); if (a) tenues.delete(a); }, true);
addEventListener('blur', () => tenues.clear());
function choisir(n) { const s = etat, l = s.dest.length; s.choix = (s.choix + n + l) % l; jouerSon('survol'); }
racine.addEventListener('wheel', (e) => { if (!dedans && etat?.hors) { etat.hors.d = borne(etat.hors.d * (e.deltaY > 0 ? 1.12 : 0.89), ...CAMERA_COQUE.bornes); return; } if (!dedans && etat?.assis && !etat.main && etat.dest?.length > 1) choisir(e.deltaY > 0 ? 1 : -1); }, { passive: true });
racine.addEventListener('contextmenu', (e) => { if (etat) e.preventDefault(); });
racine.addEventListener('mousedown', (e) => { if (dedans || !etat || o.enPause() || e.target.closest?.('button')) return; if (!document.pointerLockElement) prendre(); if (e.button === 2) tenues.add('libre'); if (e.button === 0 && etat.tour) tenues.add('tir'); });
addEventListener('mouseup', (e) => { if (e.button === 0) tenues.delete('tir'); if (e.button === 2) { tenues.delete('libre'); if (etat?.assis) etat.recentre = 1; } });
function prendre() { if (racine.closest('.au-doigt')) return; try { const r = racine.requestPointerLock?.(); r?.catch?.(() => {}); } catch { /* au prochain clic */ } }
function regarder(dx, dy) {
  const s = etat; dx = borne(dx, -200, 200) * VOL.souris; dy = borne(dy, -200, 200) * VOL.souris;
  if (s.hors) { s.hors.a -= dx * 1.3; s.hors.h = borne(s.hors.h + dy * 1.1, ...CAMERA_COQUE.limites); return; }
  if (s.tour) { const k = 0.8 * (s.tour.oeil || TOURELLE_VUE.repos) / 70; s.tour.yaw -= dx * k; s.tour.tang = borne(s.tour.tang - dy * k, -0.32, 1.25); return; }
  if (s.vide) { s.vide.yaw -= dx; s.vide.tang = borne(s.vide.tang - dy, -1.4, 1.4); return; }
  if (!s.assis) { s.regard[0] -= dx; s.regard[1] = borne(s.regard[1] - dy, -1.35, 1.3); return; }
  if (!s.main || s.auto || s.amarre || s.coupe || tenu('libre')) { s.recentre = 0; s.tete[0] = borne(s.tete[0] - dx, -VOL.tete[0] * 1.5, VOL.tete[0] * 1.5); s.tete[1] = borne(s.tete[1] - dy, -0.9, VOL.tete[1]); return; }
  const v0 = s.visee[0]; s.visee[0] = s.yaw + borne(angle(v0 - s.yaw) - dx, -VOL.tete[0], VOL.tete[0]); s.visee[1] = borne(s.visee[1] - dy, Math.max(-VOL.assiette, s.tang - VOL.tete[1]), Math.min(VOL.assiette, s.tang + VOL.tete[1]));
}
document.addEventListener('mousemove', (e) => { if (!dedans && etat && !o.enPause() && document.pointerLockElement) regarder(e.movementX, e.movementY); });
// Assis et libre de tourner : la tête vise plus loin que le nez, qui la rattrape.
const suivre = () => { const s = etat; if (s && s.main && s.assis && !s.auto && !s.amarre && !s.coupe && !tenu('libre') && !s.recentre) { s.tete[0] = borne(angle(s.visee[0] - s.yaw), -VOL.tete[0], VOL.tete[0]); s.tete[1] = s.visee[1] - s.tang; } };

function arreter() { if (etat?.hors) regarderDehors(false); if (etat?.vide) quitterVide(); if (R) { Tr.arreter(); E.vide.vaisseau(false); } etat = null; dedans = false; partie = false; tenues.clear(); bord.hidden = true; noir.classList.remove('on'); taire(); if (R) { A.racine.getElementById('app').classList.remove('nu'); I.panne.on = false; } }
// Un signal : on est dans la poussière, et quelque chose émet.
function commencerSignal(calme, pris) {
  const s = etat, h = creerAlea(deriver(Number(cleEspace.split(',')[0]) || 0, 93)); s.p.set(0, 0, 0); s.yaw = (h() - 0.5) * 0.3; s.tang = 0; s.visee = [s.yaw, 0]; s.entendus = new Set(); s.morts = new Set(); s.sur = false; s.etape = 'signal'; tache('signal');
  for (const c of E.vide.butins) c.pris = true;
  if (Sg.large) { poser(0); if (o.remorque?.()) { s.sort = 'chasse'; s.etape = 'fuir'; tache('fuir'); s.minute = 5; } else { route(); if (Sg.chezNous) dire(CHEZ_NOUS.salut[Math.floor(Math.random() * CHEZ_NOUS.salut.length)]); } return; }
  if (Sg.passage) { const u = Sg.passage.pos; s.etape = 'passage'; s.yaw = Math.atan2(-u.x, -u.z) + 0.18; s.visee = [s.yaw, 0]; tache('passage'); poser(0); dire(Sg.passage.type); return; }
  if (Sg.nid) { s.sur = true; s.etape = 'nid'; s.yaw = 0.12; s.visee = [0.12, 0]; tache('nid'); s.sort = ''; for (const x of Sg.nid.poches) { x.pv = x.pvMax; x.t = 0; x.peau.color.set(0x7a2412); } poser(0); dire(TX.grands[Sg.nid.boss] || 'nid'); return; }
  if (Sg.debris) { // déjà garé : on se lève et on sort
    s.yaw = 0; s.visee = [0, 0]; s.amarre = true; s.etape = 'dehors'; tache('sasdebris'); Sg.lots.forEach((c, i) => { c.pris = Boolean(pris?.(i)); c.o.visible = c.feu.visible = !c.pris; if (c.pris) s.mains = (s.mains || 0) + 1; }); I.butin(borne(s.mains || 0, 0, 6)); s.sort = !calme && h() < DEBRIS.chasse ? 'chasse' : ''; poser(0); dire('debris'); return;
  }
  Sg.sites.forEach((c, i) => { if (c.caisse && pris?.(i)) Sg.prendre(c); }); s.sort = !calme && !Sg.surNous && h() < SIGNAL.chasse ? 'chasse' : ''; poser(0); dire('signal');
}
// Une partie : on arrive en vue de l'épave, face à elle. Après la fouille, il peut arriver quelque chose (tiré de sa graine).
function commencer(quoi, { contamination = 0, calme = false, pris = null } = {}) {
  A.racine.getElementById('app').classList.add('nu'); partie = quoi !== 'essai'; neuf(); accrocher(); Tr.armer(o.tourelles?.()); R.oublier(); bord.hidden = false; sansSouris = 0; if (quoi === 'signal') { commencerSignal(calme, pris); return; }
  if (!partie) { etat.tordu = true; etat.sort = 'chasse'; for (const c of E.vide.butins) c.pris = false; dire('debut'); return; }
  const s = etat, h = creerAlea(deriver(Number(cleEspace.split(',')[0]) || 0, 91)), d = E.arrivee; s.p.copy(d.pos); s.yaw = d.yaw + (h() - 0.5) * 0.5; s.tang = d.tang; s.visee = [s.yaw, s.tang]; poser(0);
  E.prendre(); s.etape = 'epave'; tache('epave'); s.vue.epave = 1; dire('arrivee'); const n = h(), pa = PARTIE.avarie, po = PARTIE.passage + PARTIE.passageContamine * contamination / 100; s.tordu = !calme && !St && h() < VIDE.chance; for (const [i, c] of E.vide.butins.entries()) c.pris = Boolean(pris?.(i)); s.sort = calme || St ? '' : n < pa ? 'panne' : n < pa + po ? 'ombre' : n < pa + po + PARTIE.chasse ? 'chasse' : '';
}
return {
  preparer, commencer, dire: (t) => { if (etat && file.length < 6) file.push(t); }, filer(apres) { if (etat?.etape !== 'route' || etat.auto) { apres(); return; } cingler({ apres }); }, rafraichir() { if (etat?.etape === 'route') etat.escales = o.escales?.() || []; }, image, avancer, dessiner, regarder, ecouter, couper, revenir, arreter, prendre, son, seul, traite,
  get leve() { return Boolean(etat && seLever()); },
  tenir: (a, oui = true) => (oui ? tenues.add(a) : tenues.delete(a)), agir: () => etat?.geste?.fn?.(),
  abattu, palmares, dits, get tourelle() { return Tr; }, get actif() { return Boolean(etat); }, get etat() { return etat; }, get dedans() { return dedans; }, get E() { return E; }, get signal() { return Sg; }, get I() { return I; }, get R() { return R; }, get pret() { return Boolean(R); },
};
}
