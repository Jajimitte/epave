// Essai jouable du poste de pilotage : page du jeu ouverte avec ?essai=cockpit (index.html).
// Une seule suite, sans coupure ni sauvegarde : piloter assis, se lever, marcher jusqu'au sas, fouiller
// l'épave en direct (src/visiere.js), revenir, réparer, se taire pendant que quelque chose passe.
// Dehors : src/cockpitEspace.js ; dedans : src/cockpitDecor.js ; chiffres et textes : data/cockpit.js.

import { reglages } from './reglages.js';
import './audio.js';
import { jouerSon, sonContinu } from './sons.js';
import { entree } from './entree.js';
import { genererEpave } from './abordageGen.js';
import { creerAbordage } from './abordage.js';
import { menace } from './combat.js';
import { VOL, LIEUX, ECOUTE, PASSAGE, PANNE, TEXTES as TX } from '../data/cockpit.js';

const SORTIE = { epave: 5933, profondeur: 3, contamination: 25, stats: { pvMax: 110, degats: 12, defense: 1, porteeLampe: 8, batteries: 200, vitesse: 100 } };
const CSS = `#essai{position:fixed;inset:0;z-index:50;background:#050404;--tx:1}#essai .vue{position:absolute;inset:0}
#essai .porte{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 40%,rgba(30,20,12,.80),rgba(4,3,2,.96));color:#efe6d6;font:17px/1.5 'IBM Plex Sans',sans-serif}
#essai .porte[hidden]{display:none}#essai .carte{width:min(780px,92vw);max-height:94vh;overflow:auto}
#essai h1{font:700 34px/1.15 'Exo 2',sans-serif;margin:0 0 6px;color:#ffe2b8}#essai p{margin:0 0 18px;color:#d5c8b2;max-width:62ch}
#essai .choix{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 22px}#essai button{font:inherit;text-align:left;cursor:pointer;padding:16px 18px;color:#efe6d6;background:#17130e;border:1px solid #6b5230}
#essai button b{display:block;font:700 20px 'Exo 2',sans-serif;color:#ffcf8a;margin-bottom:2px}#essai button:hover,#essai button:focus-visible{background:#2a1e11;border-color:#ffb347;outline:none}#essai button:disabled{opacity:.5;cursor:wait}
#essai dl{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:6px 16px;margin:0 0 18px;font-size:16px}#essai dt{color:#ffb347;font-weight:600}#essai dd{margin:0}#essai .note{color:#a2947d;font-size:15px;margin:0}
#essai .bord{position:absolute;inset:0;pointer-events:none;color:#ffe0b0;text-shadow:0 1px 3px #000,0 0 12px rgba(0,0,0,.8)}#essai .bord[hidden]{display:none}
#essai .geste{position:absolute;left:50%;bottom:23%;transform:translateX(-50%);font:600 20px 'Chakra Petch',sans-serif;display:flex;align-items:center;gap:12px;opacity:0;transition:opacity .15s;white-space:nowrap}#essai .geste.on{opacity:1}
#essai .geste i{font-style:normal;min-width:34px;height:34px;display:grid;place-items:center;border:2px solid #ffb347;color:#ffcf8a;background:rgba(20,12,5,.72)}#essai .geste u{position:absolute;left:0;bottom:-10px;height:4px;background:#ffb347;width:0}
#essai .parole{position:absolute;left:50%;bottom:5%;transform:translateX(-50%);width:min(760px,88vw);text-align:center;font:500 21px/1.4 'IBM Plex Sans',sans-serif;padding:8px 24px;background:linear-gradient(90deg,transparent,rgba(8,5,3,.72) 18%,rgba(8,5,3,.72) 82%,transparent);opacity:0;transition:opacity .3s}#essai .parole.on{opacity:1}
#essai .tache{position:absolute;left:4%;top:5%;font:700 18px 'Chakra Petch',sans-serif;border-left:4px solid #ffb347;padding-left:12px;opacity:0;transition:opacity .4s}#essai .tache small{display:block;font:500 16px 'IBM Plex Sans',sans-serif;color:#d5c8b2}#essai .tache.on{opacity:1}
#essai .rep{position:absolute;left:0;top:0;font:600 16px 'Chakra Petch',sans-serif;white-space:nowrap}#essai .rep::before{content:'';position:absolute;left:-13px;top:-13px;width:22px;height:22px;border:2px solid #ffb347;transform:rotate(45deg)}#essai .rep span{position:absolute;left:24px;top:-12px}#essai .rep.gauche span{left:auto;right:24px}
#essai .point{position:absolute;left:50%;top:50%;width:5px;height:5px;margin:-2.5px;border-radius:50%;background:rgba(255,224,176,.75)}
#essai .clic{position:absolute;left:50%;top:38%;transform:translateX(-50%);padding:10px 20px;background:rgba(8,5,3,.8);border:1px solid #ffb347;font:600 19px 'Chakra Petch',sans-serif}#essai .clic[hidden]{display:none}
#essai .noir{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .35s;pointer-events:none;z-index:3}#essai .noir.on{opacity:1}
@media(max-width:700px){#essai .choix{grid-template-columns:1fr}#essai dl{grid-template-columns:auto 1fr}}`;

const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
const racine = document.createElement('div'); racine.id = 'essai';
racine.innerHTML = `<div class="vue"></div><div class="bord" hidden><div class="point"></div><div class="clic" hidden></div><div class="reps"></div><div class="tache"><span></span><small></small></div><div class="geste"><i></i><span></span><u></u></div><div class="parole" role="status"></div></div><div class="noir"></div>
<div class="porte"><div class="carte"><h1></h1><p></p><div class="choix"><button data-mode="direct"><b>${TX.direct[0]}</b>${TX.direct[1]}</button><button data-mode="calme"><b>${TX.calme[0]}</b>${TX.calme[1]}</button></div>
<dl>${TX.touches.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl><p class="note">${TX.note}</p></div></div>`;
document.body.append(racine);
const q = (s) => racine.querySelector(s), porte = q('.porte'), titre = q('h1'), texte = q('.carte p'), boutons = [...racine.querySelectorAll('.choix button')], bord = q('.bord'), elGeste = q('.geste'), elParole = q('.parole'), elTache = q('.tache'), noir = q('.noir'), clic = q('.clic'); clic.textContent = TX.clic; let sansSouris = 0;
const annoncer = (t, p) => { titre.textContent = t; texte.textContent = p; porte.hidden = false; bord.hidden = true; document.exitPointerLock?.(); };
const borne = (x, a, b) => Math.max(a, Math.min(b, x)), doux = (k) => k * k * (3 - 2 * k), angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

let visiere = null, A = null, E = null, I = null, R = null, THREE = null, ab = null, mode = 'calme', dedans = false, avant = 0, temps = 0;
let etat = null; // l'essai en cours (neuf())
const tenues = new Set();

// --- Paroles, gestes, repères -----------------------------------------------------------------------------------
let tParole = 0; const file = [];
function dire(cle) { const t = TX.dire[cle] || cle; file.push(t); }
function paroles(dt) { tParole -= dt; if (tParole > 0) return; if (file.length) { const t = file.shift(); elParole.textContent = t; elParole.classList.add('on'); tParole = Math.max(3.2, t.length * 0.062); } else elParole.classList.remove('on'); }
const bref = (cle) => { if (file.length || (tParole > 0 && elParole.textContent === TX.dire[cle])) return; tParole = 0; dire(cle); };
function tache(cle) { etat.tache = cle; elTache.children[0].textContent = TX.taches[cle][0]; elTache.children[1].textContent = TX.taches[cle][1]; }

// --- Mise en place ----------------------------------------------------------------------------------------------
async function preparer(progres) {
  const { chargerVisiere } = await import('./visiere.js'); visiere = await chargerVisiere(q('.vue'), (p) => progres(p * 0.7)); A = visiere.atelier; THREE = A.THREE;
  const style = document.createElement('style'); style.textContent = '#app.nu>:not(canvas#gl){display:none!important}'; A.racine.append(style);
  const [{ creerEspace }, { creerInterieur }] = await Promise.all([import('./cockpitEspace.js'), import('./cockpitDecor.js')]); progres(0.75);
  E = await creerEspace(A); progres(0.9); I = await creerInterieur(A, E, 77); progres(0.97);
  R = creerRendu(); neuf(); R.taille(); poser(0); await A.renderer.compileAsync(I.scene, I.camera); await A.renderer.compileAsync(E.scene, E.camera); R.dessiner(true);
}
// Deux scènes dans la même image : l'espace d'abord, puis le poste par-dessus (profondeur remise à zéro).
function creerRendu() {
  const { renderer, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass, VISOR } = A;
  const c = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); c.renderTarget1.samples = 0;
  const p1 = new RenderPass(E.scene, E.camera), p2 = new RenderPass(I.scene, I.camera); p2.clear = false; p2.clearDepth = true; c.addPass(p1); c.addPass(p2);
  c.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.42, 0.45, 0.92)); c.addPass(new OutputPass()); const v = new ShaderPass(VISOR); c.addPass(v);
  let L = 0, H = 0, pr = 0;
  return {
    U: v.uniforms, get pr() { return pr; },
    taille() { const w = Math.max(1, racine.clientWidth), h = Math.max(1, racine.clientHeight), d = renderer.getPixelRatio(); if (w === L && h === H && d === pr) return; L = w; H = h; pr = d; renderer.setSize(w, h, false); c.setPixelRatio(d); c.setSize(w, h); v.uniforms.uRes.value.set(w * d, h * d); for (const k of [E.camera, I.camera]) { k.aspect = w / h; k.updateProjectionMatrix(); } },
    oublier() { L = 0; },
    // Depuis une pièce sans fenêtre, l'espace ne se dessine pas.
    dessiner(dehors) { p1.scene = dehors ? E.scene : vide(); renderer.info.autoReset = false; renderer.info.reset(); c.readBuffer = c.renderTarget2; c.writeBuffer = c.renderTarget1; c.render(); },
  };
}
let sceneVide = null; const vide = () => { if (!sceneVide) { sceneVide = new THREE.Scene(); sceneVide.background = new THREE.Color(0x020202); } return sceneVide; };

const SIEGE = [0, 1.47, 1.0];
function neuf() {
  etat = { etape: 'ecouter', tache: 'ecouter', p: new THREE.Vector3(), v: new THREE.Vector3(), yaw: -0.25, tang: 0.02, roulis: 0, vy: 0, vt: 0, visee: [-0.25, 0.02], tete: [0, 0], gaz: 0, boost: 0, assis: true, siege: 1, x: 0, z: 2.9, regard: [Math.PI, 0], pied: 0, marche: 0,
    amarre: false, auto: null, projecteur: false, pk: 0, coupe: false, coque: 1, air: 1, onde: -1, delai: 0, echos: {}, secousse: 0, alerte: false, minute: 0, chocT: 0, bruit: 0, tenir: 0, geste: null, vue: {}, lampe: 0 };
  I.butin(0); I.sasExterieur(0); I.panne.on = false; for (const f of I.panne.feux) f.force = 0; E.balise.visible = true; E.contacts.balise.la = true; E.ombre.t = -1; E.ombre.G.visible = false; tache('ecouter'); file.length = 0; tParole = 0;
}

// --- Piloter --------------------------------------------------------------------------------------------------------
const qs = () => E.vaisseau.quaternion;
function voler(dt) {
  const s = etat, D = tenu, av = new THREE.Vector3(0, 0, -1).applyQuaternion(qs()), dr = new THREE.Vector3(1, 0, 0).applyQuaternion(qs());
  if (s.auto) { manoeuvre(dt); return; }
  const pilote = s.assis && !s.coupe && !s.amarre && s.siege > 0.98;
  const f = pilote ? (D('haut') ? 1 : 0) - (D('bas') ? 1 : 0) : 0, c = pilote ? (D('droite') ? 1 : 0) - (D('gauche') ? 1 : 0) : 0; s.boost += ((pilote && f > 0 && D('pousse') ? 1 : 0) - s.boost) * Math.min(1, dt * 3);
  if (s.amarre) { s.v.set(0, 0, 0); s.gaz = 0; return; }
  // Le nez suit le regard, avec du poids ; il s'incline dans le virage.
  const lib = !pilote || D('libre'); let ry = 0, rt = 0; if (!lib) { ry = borne(angle(s.visee[0] - s.yaw) * VOL.reponse, -VOL.tourne, VOL.tourne); rt = borne((s.visee[1] - s.tang) * VOL.reponse, -VOL.tourne, VOL.tourne); }
  const k = 1 - Math.exp(-dt * 3.4); s.vy += (ry - s.vy) * k; s.vt += (rt - s.vt) * k; s.yaw += s.vy * dt; s.tang = borne(s.tang + s.vt * dt, -VOL.assiette, VOL.assiette); s.roulis += ((s.vy * VOL.roulis - c * 0.10) - s.roulis) * Math.min(1, dt * 2.2);
  qs().setFromEuler(new THREE.Euler(s.tang, s.yaw, s.roulis, 'YXZ'));
  // Poussée ; rien de tenu : le vaisseau s'arrête tout doucement. Coupé : il glisse.
  const vmax = VOL.croisiere + (VOL.pousse - VOL.croisiere) * s.boost, but = av.clone().multiplyScalar(f > 0 ? vmax : f < 0 ? VOL.recul : 0).addScaledVector(dr, c * VOL.lateral);
  if (!s.coupe) s.v.lerp(but, 1 - Math.exp(-dt * (f > 0 ? VOL.elan : f < 0 ? VOL.frein * 1.5 : VOL.frein * 0.6)));
  s.gaz += ((f > 0 ? 0.55 + 0.45 * s.boost : f < 0 ? 0.3 : Math.abs(c) * 0.25) - s.gaz) * Math.min(1, dt * 2.5);
  // Les obstacles : il freine seul ; trop vite, ça cogne et on repart en arrière.
  const v = s.v.length(); s.chocT -= dt;
  if (v > 0.5) { const d = s.v.clone().divideScalar(v), o = E.obstacle(s.p, d, v * 2 + VOL.garde); if (o < Infinity) { const lim = Math.max(0, o - 3) * 0.95; if (v > lim) s.v.multiplyScalar(Math.max(lim / v, Math.exp(-dt * 5))); if (o < 2.5 && v > VOL.choc && s.chocT <= 0) cogner(0.08, d); } }
  s.p.addScaledVector(s.v, dt); if (E.repousser(s.p) && s.v.length() > VOL.choc && s.chocT <= 0) cogner(0.05);
}
function cogner(n, d) { const s = etat; s.chocT = 1.5; s.coque = Math.max(0.12, s.coque - n); s.secousse = 1; if (d) s.v.addScaledVector(d, -1.35 * s.v.length()); jouerSon('impact-rocher', { hauteur: -6, volume: 1.3 }); jouerSon('impact-coque', { hauteur: -4 }); }
// Accoster, décrocher : le vaisseau fait seul les derniers mètres.
function manoeuvre(dt) {
  const s = etat, m = s.auto; m.t += dt / m.duree; const k = Math.min(1, m.t), e = doux(k), a = 1 - e; s.gaz = 0.25 * (1 - k); s.v.set(0, 0, 0);
  s.p.copy(m.p0).multiplyScalar(a * a).addScaledVector(m.p1, 2 * a * e).addScaledVector(m.p2, e * e); qs().copy(m.q0).slerp(m.q1, doux(Math.min(1, k * 1.25)));
  if (k >= 1) { s.auto = null; m.fin(); }
}
const reprendre = () => { const s = etat, e = new THREE.Euler().setFromQuaternion(qs(), 'YXZ'); s.yaw = e.y; s.tang = borne(e.x, -VOL.assiette, VOL.assiette); s.roulis = e.z; s.vy = s.vt = 0; s.visee = [s.yaw, s.tang]; };
function accoster() {
  const s = etat; s.etape = 'manoeuvre'; s.auto = { t: 0, duree: 11, p0: s.p.clone(), p1: E.quai.approche.clone(), p2: E.quai.pos.clone(), q0: qs().clone(), q1: E.quai.quat.clone(), fin() { s.amarre = true; s.secousse = 0.7; jouerSon('sas') || jouerSon('porte', { hauteur: -5 }); jouerSon('impact-coque', { hauteur: -7 }); s.etape = 'sas'; tache('sas'); dire('amarre'); s.tete = [0, 0]; } };
}
function partir() {
  const s = etat; s.amarre = false; dire('decroche'); jouerSon('purge', { volume: 0.7 }); I.sasExterieur(0); s.secousse = 0.4;
  const loin = E.quai.approche.clone().addScaledVector(E.quai.normale, 46), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(-E.quai.normale.x, -E.quai.normale.z), 0, 'YXZ'));
  s.etape = 'manoeuvre'; s.auto = { t: 0, duree: 9, p0: s.p.clone(), p1: E.quai.approche.clone(), p2: loin, q0: qs().clone(), q1, fin() { reprendre(); s.etape = 'fuir'; tache('fuir'); s.minute = PANNE.delai; } };
}

// --- Écouter --------------------------------------------------------------------------------------------------------
function ecouter() {
  const s = etat; if (!s.assis || s.auto) return; if (s.coupe) { jouerSon('refus'); return; } if (s.delai > 0) { bref('encore'); jouerSon('refus'); return; }
  s.delai = ECOUTE.delai; s.onde = 0; jouerSon('sonde', { hauteur: -3 });
  const vus = []; if (E.contacts.balise.la) vus.push(E.contacts.balise); else vus.push(E.contacts.epave); if (E.ombre.t >= 0) vus.push({ nom: 'ombre', pos: E.ombre.G.position });
  for (const c of vus) { const d = c.pos.distanceTo(s.p); if (d > ECOUTE.portee) continue; const r = relatif(c.pos); setTimeout(() => { if (etat !== s) return; s.echos[c.nom] = { ...c, vif: 1.6 }; jouerSon(c.nom === 'balise' ? 'indice' : 'grincement', { pan: borne(Math.sin(r.cap), -0.9, 0.9), volume: 1.2, hauteur: c.nom === 'balise' ? 0 : -6 }); }, 350 + d / ECOUTE.vitesse * 1000); }
  if (s.etape === 'ecouter') setTimeout(() => { if (etat === s && s.etape === 'ecouter') { s.etape = 'balise'; tache('balise'); dire('premier'); } }, 1500);
  else if (s.etape === 'retour') setTimeout(() => { if (etat === s && s.etape === 'retour') { s.etape = 'epave'; tache('epave'); dire('second'); } }, 2600);
}
function relatif(pos) { const v = pos.clone().sub(etat.p), d = v.length(); v.applyQuaternion(qs().clone().invert()); return { d, cap: Math.atan2(v.x, -v.z), haut: v.y / Math.max(1, d) }; }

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

// --- Ce que la touche E ferait -----------------------------------------------------------------------------------------
function gestes() {
  const s = etat, G = TX.gestes, pres = (x, z, d) => Math.hypot(s.x - x, s.z - z) < d; if (s.auto || (s.siege > 0.02 && s.siege < 0.98)) return null;
  if (s.assis) {
    if (s.etape === 'balise') { const d = s.p.distanceTo(E.contacts.balise.pos); if (d < LIEUX.balise.portee) { if (s.v.length() > LIEUX.balise.lent) bref('lent'); else return { t: G.caisse, fn: hisser }; } }
    if (s.etape === 'epave') { const d = s.p.distanceTo(E.quai.approche); if (d < LIEUX.epave.portee) { if (s.v.length() > LIEUX.epave.lent) bref('lent'); else return { t: G.accoster, fn: accoster }; } }
    if (s.etape === 'partir') return { t: G.partir, fn: partir };
    return s.v.length() < 3 || s.amarre || s.alerte ? { t: G.lever, fn: lever, muet: !s.amarre && !s.alerte } : null;
  }
  if (s.alerte) for (const f of I.panne.feux) if (f.force > 0 && Math.hypot(s.x - f.pos.x, s.z - f.pos.z) < 2.3) return { t: f.sorte === 'feu' ? G.eteindre : G.vanne, tenir: (dt) => { f.force = Math.max(0, f.force - dt / PANNE.geste); s.bruitE = (s.bruitE || 0) - dt; if (s.bruitE <= 0) { s.bruitE = 0.7; jouerSon(f.sorte === 'feu' ? 'purge' : 'grincement', { volume: 0.7, hauteur: 5 }); } if (f.force <= 0.02) { f.force = 0; jouerSon('courant'); } }, k: () => 1 - f.force };
  if (pres(0, 1.9, 0.95)) return { t: G.asseoir, fn: asseoir };
  if (pres(5.3, 8, 1.1)) return s.amarre && s.etape === 'sas' ? { t: G.sas, fn: entrer } : { t: G.porte, fn: () => { bref('verrou'); jouerSon('refus'); } };
  if (pres(-4, 12.6, 1.5)) return { t: G.butin, fn: () => { tParole = 0; dire(I.nButin ? TX.lignes.butin : TX.lignes.vide); } };
  if (pres(-5.3, 4, 1.1)) return { t: G.couchette, fn: () => { tParole = 0; dire(TX.lignes.couchette); } };
  return null;
}
function hisser() { const s = etat; E.prendre(); I.butin(1); delete s.echos.balise; jouerSon('tracteur-clic') || jouerSon('porte', { hauteur: -4 }); jouerSon('ramasse'); s.secousse = 0.3; s.etape = 'retour'; tache('retour'); dire('prise'); s.delai = Math.min(s.delai, 1.5); }
function lever() { const s = etat; s.assis = false; s.x = 0; s.z = 1.85; s.mx = s.mz = 0; s.regard = [s.tete[0], s.tete[1]]; jouerSon('pas', { hauteur: -2 }); }
function asseoir() { const s = etat; s.assis = true; s.tete = [angle(s.regard[0]), s.regard[1]]; s.visee = [s.yaw, s.tang]; s.recentre = 1; jouerSon('pas', { hauteur: -3 }); }
function couper() { const s = etat; if (!s.assis || s.auto || s.amarre) return; s.coupe = !s.coupe; if (s.coupe) { s.projecteur = false; jouerSon('courant', { hauteur: -9 }); dire('noir'); } else { jouerSon('courant'); reprendre(); dire('rallume'); } }

// --- L'épave : le combat en direct du jeu, dans le même écran ------------------------------------------------------------
async function entrer() {
  const s = etat; s.etape = 'cycle'; I.sasExterieur(1); jouerSon('purge', { volume: 0.8 }); jouerSon('porte'); s.secousse = 0.2; await attendre(700); noir.classList.add('on'); await attendre(420); if (etat !== s) return;
  const epave = genererEpave(SORTIE.epave, SORTIE.profondeur), sac = { stimpak: 3, batterie: 2 }; reglages.valeurs.combatEpave = mode; // pour cette page seulement : rien n'est enregistré
  ab = creerAbordage({ epave, etat: {}, persistant: { c: SORTIE.contamination }, stats: SORTIE.stats, menace: menace(SORTIE.profondeur, SORTIE.contamination), multButin: 1, hote: { journal: (t, g) => visiere.journal(t, g), chiffre() {}, tir() {}, mort() {}, entree() {}, ouvert() {}, changement() {},
    chute() { visiere.fin(); setTimeout(() => { sortir(); annoncer(...TX.tombe); etat = null; }, 1800); }, sas() { setTimeout(revenir, 350); } } });
  bord.hidden = true; for (const t of tenues) tenues.delete(t); A.racine.getElementById('app').classList.remove('nu'); dedans = true;
  visiere.charger({ epave, ab, stats: SORTIE.stats, reprise: null, memo: null, commandes: { contamination: () => SORTIE.contamination, stimpaks: () => sac.stimpak, batteries: () => sac.batterie, changement() {}, etat: () => ({}), echange: () => null,
    stimpak() { if (!sac.stimpak || ab.heros.pv >= ab.heros.pvMax) return false; sac.stimpak--; ab.soigner(0.4); jouerSon('stimpak'); return true; }, batterie() { if (!sac.batterie) return false; sac.batterie--; ab.recharger(60); return true; } } });
  R.oublier(); noir.classList.remove('on');
}
function sortir() { dedans = false; visiere.liberer(true); ab = null; A.racine.getElementById('app').classList.add('nu'); R.oublier(); }
async function revenir() {
  const s = etat; noir.classList.add('on'); jouerSon('porte'); await attendre(420); if (!s || etat !== s) return; const n = ab ? ab.ouverts.size : 0; sortir(); prendre(); bord.hidden = false; I.butin(borne(1 + Math.ceil(n / 2), 1, 6)); s.x = 5.2; s.z = 8; s.regard = [Math.PI / 2, 0]; I.sasExterieur(0); noir.classList.remove('on'); s.etape = 'partir'; tache('partir'); dire('revenu');
}
const attendre = (ms) => new Promise((r) => { setTimeout(r, ms); });

// --- Ce qui arrive --------------------------------------------------------------------------------------------------------
function suite(dt) {
  const s = etat, reste = () => { s.minute -= dt; return s.minute <= 0; };
  if (s.etape === 'epave' && !s.vue.epave && s.p.distanceTo(E.contacts.epave.pos) < 430) { s.vue.epave = 1; dire('vue'); }
  if (s.etape === 'fuir' && reste()) { s.etape = 'panne'; tache('panne'); s.alerte = true; s.secousse = 1; I.panne.allumer(); jouerSon('explosion', { hauteur: -3, volume: 0.8 }); dire('panne'); s.air = 1; s.sirene = 0.5; }
  if (s.etape === 'panne') { s.air = Math.max(0.12, s.air - dt / PANNE.air); s.sirene -= dt; if (s.sirene <= 0) { s.sirene = 2.6; jouerSon('alarme', { volume: 0.5 }); } if (I.panne.reste <= 0.01) { s.alerte = false; I.panne.on = false; s.etape = 'calme'; s.minute = 3; tache('fuir'); dire('pannefin'); } }
  if (s.etape === 'calme') { s.air = Math.min(1, s.air + dt * 0.05); if (s.assis && s.siege > 0.98 && reste()) { s.etape = 'ombre'; tache('silence'); E.ombre.lancer(s.p, qs()); s.vus = 0; dire('ombre'); s.echos.ombre = { nom: 'ombre', pos: E.ombre.G.position, vif: 9 }; s.plainte = 1.5; } }
  if (s.etape === 'ombre') {
    s.plainte -= dt; const d = E.ombre.G.position.distanceTo(s.p), pan = borne(Math.sin(relatif(E.ombre.G.position).cap), -0.8, 0.8); if (s.plainte <= 0) { s.plainte = 5.5; jouerSon('cc-eveil', { hauteur: -12, volume: borne(700 / d, 0.4, 1.8), pan }); jouerSon('grincement', { hauteur: -10, pan }); }
    s.secousse = Math.max(s.secousse, borne(0.22 - d / 2600, 0, 0.2)); const bruyant = !s.coupe && E.ombre.t * PASSAGE.duree > PASSAGE.tolerance; E.ombre.regard = borne(E.ombre.regard + dt * (bruyant ? 0.28 : -0.22), 0, 1);
    if (E.ombre.regard > 0.35 && s.vus < 1) { s.vus = 1; bref('vus'); jouerSon('boss-expose', { hauteur: -6 }); } if (E.ombre.regard >= 1 && s.vus < 2) { s.vus = 2; cogner(0.3); dire('choc'); jouerSon('cc-coup', { hauteur: -9, volume: 1.6 }); s.v.add(new THREE.Vector3(18, -6, 4)); }
    if (E.ombre.t < 0) { s.etape = 'fin'; tache('fin'); delete s.echos.ombre; dire('parti'); s.minute = 9; }
  }
  if (s.etape === 'fin' && reste()) { etat = null; annoncer(...TX.fin); }
}

// --- La caméra, puis l'image ---------------------------------------------------------------------------------------------
function poser(dt) {
  suivre(); const s = etat, cam = I.camera; s.siege = borne(s.siege + dt * (s.assis ? 1.5 : -1.5), 0, 1); const e = doux(s.siege), h = 1.64 + Math.sin(s.pied * 6.6) * 0.022 * s.marche;
  if (s.recentre) { const k = Math.exp(-dt * 4); s.tete[0] *= k; s.tete[1] *= k; if (Math.abs(s.tete[0]) + Math.abs(s.tete[1]) < 0.02) s.recentre = 0; }
  const lx = s.assis ? s.tete[0] : angle(s.regard[0]), ly = s.assis ? s.tete[1] : s.regard[1]; s.secousse *= Math.exp(-dt * 2.6);
  const t = temps, b = s.secousse * 0.035 + s.gaz * s.gaz * 0.0014 * (1 + s.boost), sx = (Math.sin(t * 47) + Math.sin(t * 31.7)) * b, sy = (Math.sin(t * 53) + Math.cos(t * 37.1)) * b;
  cam.position.set(SIEGE[0] * e + s.x * (1 - e) + sx * 0.4 - s.vy * 0.035 * e, SIEGE[1] * e + h * (1 - e) + sy * 0.4, SIEGE[2] * e + s.z * (1 - e) + (0.03 * s.gaz) * e);
  cam.rotation.set(ly - 0.05 * e + sy * 0.5, lx + sx * 0.5, sx * 0.4 - s.roulis * 0.25 * e, 'YXZ'); cam.fov = 74 + 5 * s.boost * e; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  E.vaisseau.position.copy(s.p); E.vaisseau.updateMatrixWorld(); E.camera.position.copy(cam.position).applyMatrix4(E.vaisseau.matrixWorld); E.camera.quaternion.copy(qs()).multiply(cam.quaternion); if (E.camera.fov !== cam.fov) { E.camera.fov = cam.fov; E.camera.updateProjectionMatrix(); } E.camera.updateMatrixWorld();
}
const elReps = new Map(), pt = { v: null };
function reperes(dt) {
  const s = etat, vus = new Set(); pt.v ||= new THREE.Vector3(); let liste = [];
  for (const nom in s.echos) { const c = s.echos[nom]; c.vif -= dt / ECOUTE.trait * 1.3; if (c.vif <= 0) { delete s.echos[nom]; continue; } const r = relatif(c.pos); liste.push({ nom, vif: c.vif, ...r }); if (!s.assis || s.coupe) continue;
    vus.add(nom); let el = elReps.get(nom); if (!el) { el = document.createElement('div'); el.className = 'rep'; el.append(document.createElement('span')); q('.reps').append(el); elReps.set(nom, el); }
    pt.v.copy(c.pos).project(E.camera); const der = pt.v.z > 1; let x = pt.v.x, y = pt.v.y; if (der) { x = r.cap > 0 ? 1 : -1; y = 0; } const hors = der || Math.abs(x) > 0.92; x = borne(x, -0.92, 0.92); y = borne(y, -0.55, 0.8); el.style.transform = `translate(${(x + 1) / 2 * racine.clientWidth}px,${(1 - y) / 2 * racine.clientHeight}px)`; el.style.opacity = Math.min(1, c.vif * 1.6); el.classList.toggle('gauche', x > 0.4); const t = `${hors ? (r.cap > 0 ? '› ' : '‹ ') : ''}${r.d > 999 ? `${(r.d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(r.d)} m`}`; if (el.firstChild.textContent !== t) el.firstChild.textContent = t; }
  for (const [n, el] of elReps) if (!vus.has(n)) { el.remove(); elReps.delete(n); }
  return liste;
}
let reacteur = null, ambiance = null, epaveSon = null;
function image(ti) {
  requestAnimationFrame(image); const dt = Math.min(0.1, (ti - avant) / 1000); avant = ti; if (document.hidden || !R) return;
  if (dedans) { visiere.image(dt, porte.hidden); (epaveSon ||= sonContinu('epave'))?.regler({ niveau: porte.hidden ? 0.9 : 0, casque: true, effort: ab ? 1 - ab.heros.pv / ab.heros.pvMax : 0 }); ambiance?.regler({ niveau: 0 }); reacteur?.regler({ niveau: 0 }); return; }
  epaveSon?.regler({ niveau: 0 }); if (!etat) { ambiance?.regler({ niveau: 0 }); reacteur?.regler({ niveau: 0 }); return; }
  if (porte.hidden) avancer(dt);
  A.qualite(); dessiner();
}
function avancer(dt) {
  const s = etat; sansSouris = document.pointerLockElement ? 0 : sansSouris + dt; if (clic.hidden !== sansSouris < 0.8) clic.hidden = sansSouris < 0.8; temps += dt; s.delai -= dt; if (s.onde >= 0) { s.onde += dt / 1.6; if (s.onde > 1) s.onde = -1; }
  voler(dt); E.passer(dt, temps); if (!s.assis && s.siege < 0.02) marcher(dt); suite(dt); if (etat !== s) return; poser(dt); paroles(dt);
  s.pk += ((s.projecteur && !s.coupe ? 1 : 0) - s.pk) * Math.min(1, dt * 9); const G = s.geste = gestes(); elGeste.classList.toggle('on', Boolean(G && !G.muet)); if (G && !G.muet) { const t = 'E'; elGeste.children[0].textContent = t; if (elGeste.children[1].textContent !== G.t) elGeste.children[1].textContent = G.t; elGeste.children[2].style.width = G.k ? `${G.k() * 100}%` : '0'; }
  s.tenir = G?.tenir && tenu('agir') ? 1 : 0; if (s.tenir) G.tenir(dt); elTache.classList.toggle('on', !s.assis);
  const echos = reperes(dt), but = s.etape === 'balise' ? E.contacts.balise.pos : s.etape === 'epave' ? E.quai.approche : null; s.liste = echos; s.but = but && relatif(but); s.dt = dt;
  (reacteur ||= sonContinu('reacteur'))?.regler({ niveau: s.coupe || s.amarre ? 0 : 0.35 + 0.65 * s.gaz, vitesse: s.gaz, boost: s.boost }); (ambiance ||= sonContinu('station'))?.regler({ niveau: s.coupe ? 0.06 : 0.42 });
}
function dessiner() {
  const s = etat, dt = porte.hidden ? s.dt || 0 : 0, dehors = s.assis || s.siege > 0 || s.z < 6.5; R.taille(); E.image(dt, temps, { projecteur: s.pk, px: R.pr });
  I.image(dt, temps, { coupe: s.coupe, alerte: s.alerte, assis: s.assis, amarre: s.amarre, vitesse: s.v.length(), gaz: s.gaz, coque: s.coque, air: s.air, projecteur: s.projecteur, onde: s.onde, echos: s.liste || [], pretEcoute: s.delai <= 0, tache: TX.taches[s.tache], but: s.but, jouer: (n) => jouerSon(n, { volume: 0.7 }) });
  R.U.uT.value = temps; R.U.uFrost.value = 0; R.dessiner(dehors);
}

// --- Clavier et souris ------------------------------------------------------------------------------------------------------
const tenu = (a) => tenues.has(a);
const action = (c) => ({ ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite', ShiftLeft: 'pousse', ShiftRight: 'pousse', KeyE: 'agir', Enter: 'agir', KeyR: 'ecouter', KeyL: 'projecteur', KeyF: 'couper' }[c] || ['haut', 'bas', 'gauche', 'droite'].find((a) => entree.touche(a) === c));
document.addEventListener('keydown', (e) => {
  if (dedans || !etat || !porte.hidden || e.ctrlKey || e.metaKey || e.altKey) return; const a = action(e.code); if (!a) return; e.preventDefault(); if (e.repeat) return; tenues.add(a);
  if (a === 'agir' && etat.geste?.fn) etat.geste.fn(); if (a === 'ecouter') ecouter(); if (a === 'couper') couper(); if (a === 'projecteur' && !etat.coupe) { etat.projecteur = !etat.projecteur; jouerSon('lampe'); }
}, true);
document.addEventListener('keyup', (e) => { const a = action(e.code); if (a) tenues.delete(a); }, true);
addEventListener('blur', () => tenues.clear());
racine.addEventListener('contextmenu', (e) => e.preventDefault());
racine.addEventListener('mousedown', (e) => { if (dedans || !porte.hidden) return; if (!document.pointerLockElement) prendre(); if (e.button === 2) tenues.add('libre'); });
addEventListener('mouseup', (e) => { if (e.button === 2) { tenues.delete('libre'); if (etat?.assis) etat.recentre = 1; } });
function prendre() { try { const r = racine.requestPointerLock?.(); r?.catch?.(() => {}); } catch { /* au prochain clic */ } }
function regarder(dx, dy) {
  const s = etat; dx = borne(dx, -200, 200) * VOL.souris; dy = borne(dy, -200, 200) * VOL.souris;
  if (!s.assis) { s.regard[0] -= dx; s.regard[1] = borne(s.regard[1] - dy, -1.35, 1.3); return; }
  if (s.auto || s.amarre || s.coupe || tenu('libre')) { s.recentre = 0; s.tete[0] = borne(s.tete[0] - dx, -VOL.tete[0] * 1.5, VOL.tete[0] * 1.5); s.tete[1] = borne(s.tete[1] - dy, -0.9, VOL.tete[1]); return; }
  const v0 = s.visee[0]; s.visee[0] = s.yaw + borne(angle(v0 - s.yaw) - dx, -VOL.tete[0], VOL.tete[0]); s.visee[1] = borne(s.visee[1] - dy, Math.max(-VOL.assiette, s.tang - VOL.tete[1]), Math.min(VOL.assiette, s.tang + VOL.tete[1]));
}
document.addEventListener('mousemove', (e) => { if (!dedans && etat && porte.hidden && document.pointerLockElement) regarder(e.movementX, e.movementY); });
// Assis et libre de tourner : la tête vise plus loin que le nez, qui la rattrape.
const suivre = () => { const s = etat; if (s && s.assis && !s.auto && !s.amarre && !s.coupe && !tenu('libre') && !s.recentre) { s.tete[0] = borne(angle(s.visee[0] - s.yaw), -VOL.tete[0], VOL.tete[0]); s.tete[1] = s.visee[1] - s.tang; } };

async function lancer(m) {
  mode = m; if (!R) { titre.textContent = 'Mise en route…'; await preparer((p) => { titre.textContent = `Mise en route… ${Math.round(p * 100)} %`; }); }
  A.racine.getElementById('app').classList.add('nu'); neuf(); bord.hidden = false; porte.hidden = true; dire('debut');
}
for (const b of boutons) b.onclick = async () => {
  for (const x of boutons) x.disabled = true; prendre();
  try { await lancer(b.dataset.mode); } catch (e) { console.error(e); annoncer(...TX.erreur); }
  for (const x of boutons) x.disabled = false;
};
annoncer(TX.titre, TX.intro);
requestAnimationFrame(image);
window.ESSAI = { get visiere() { return visiere; }, get ab() { return ab; }, get etat() { return etat; }, get E() { return E; }, get I() { return I; }, get R() { return R; }, get dedans() { return dedans; }, lancer, avancer: (t, pas = 0.05) => { for (let i = 0; i < t && etat && !dedans; i += pas) avancer(pas); }, dessiner, regarder, tenir: (a, oui = true) => (oui ? tenues.add(a) : tenues.delete(a)), agir: () => etat.geste?.fn?.(), ecouter, couper, revenir };
