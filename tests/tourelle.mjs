// La tourelle (src/cockpitTourelle.js) : trois tireurs, du bon au maladroit, en direct et en calme.
// node tests/tourelle.mjs [dossier des images]. Une minute.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const dossier = process.argv[2] || 'captures', PORT = Number(process.env.EPAVE_PORT) || 8899; mkdirSync(dossier, { recursive: true });
await demarrerServeur(PORT); const nav = await lancerNavigateur(), p = await (await nav.newContext({ viewport: { width: 960, height: 540 } })).newPage(), erreurs = [];
let echecs = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
p.on('pageerror', (e) => erreurs.push(e.stack)); p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.|ERR_/.test(m.text())) erreurs.push(m.text().slice(0, 300)); });
const E = (f, a) => p.evaluate(f, a);
await p.goto(`http://localhost:${PORT}/?essai=cockpit`); await p.click('#essai [data-mode=direct]'); await p.waitForFunction(() => window.ESSAI.R && document.querySelector('#essai .porte').hidden, null, { timeout: 90000 });
await E(() => { window.requestAnimationFrame = () => 0; });
// vit : radians par seconde ; trouble : erreur de visée ; retard : secondes de réaction.
const partie = (calme, tireur, arret) => E(({ calme, tireur, arret }) => {
  const s = ESSAI.etat, T = ESSAI.poste.tourelle, M = Math; if (!s.tour) { s.coque = 1; s.etape = 'chasse'; s.tache = 'tourelle'; document.querySelector('.poste-tache span').textContent = 'LA TOURELLE'; T.commencer({ calme }); s.tour = { yaw: M.PI, tang: 0.06, tir: 0, pose: 0 }; s.vagueVue = 0; ESSAI.E.vide.vaisseau(true); T.montrer(true); s.p.set(-400, 200, -300); }
  const essai = ESSAI.poste; let t = 0, ex = 0, ey = 0, tirs = 0; const dt = 0.05;
  for (; t < 260 && s.tour && s.etape === 'chasse'; t += dt) {
    const l = [...T.vivants].sort((a, b) => a.p.distanceTo(s.p) - b.p.distanceTo(s.p))[0]; ex += (-ex * 1.5 + (M.random() - 0.5) * 40 * tireur.trouble) * dt; ey += (-ey * 1.5 + (M.random() - 0.5) * 40 * tireur.trouble) * dt; let vise = false;
    if (l) { const d = l.p.clone().addScaledVector(l.v, -tireur.retard).sub(ESSAI.E.camera.position).applyQuaternion(ESSAI.E.vaisseau.quaternion.clone().invert()), y = M.atan2(-d.x, -d.z) + ex, a = M.atan2(M.sin(y - s.tour.yaw), M.cos(y - s.tour.yaw)), h = M.max(-0.32, M.asin(d.y / d.length())) + ey - s.tour.tang, m = tireur.vit * dt; s.tour.yaw += M.max(-m, M.min(m, a)); s.tour.tang += M.max(-m, M.min(m, h)); vise = M.abs(a) < 0.12 && M.abs(h) < 0.12 && l.p.distanceTo(s.p) < 230; }
    ESSAI.tenir('tir', vise); essai.avancer(dt); if (arret && T.vague >= 1 && T.vivants.some((e) => { const c = e.p.clone().project(ESSAI.E.camera); return c.z < 1 && M.abs(c.x) < 0.7 && M.abs(c.y) < 0.5 && e.p.distanceTo(s.p) < arret; })) return { t, arret: true };
  }
  ESSAI.tenir('tir', false); return { t: M.round(t), coque: M.round(s.coque * 100), reste: T.vivants.length, vague: T.vague };
}, { calme, tireur, arret });
const fini = () => p.waitForFunction(() => !ESSAI.etat.tour, null, { timeout: 15000 });
const BON = { vit: 3, trouble: 0.02, retard: 0 }, MOYEN = { vit: 1.6, trouble: 0.07, retard: 0.25 }, PERE = { vit: 0.7, trouble: 0.12, retard: 0.5 };
await partie(false, MOYEN, 95); await E(() => { for (let i = 0; i < 3; i++) ESSAI.dessiner(); }); await p.screenshot({ path: `${dossier}/tourelle-1.png` }); let r = await partie(false, MOYEN); await fini();
ok(r.coque >= 25 && r.coque < 100 && r.reste === 0, `tireur moyen, en direct : ${JSON.stringify(r)}`);
r = await partie(false, BON); await fini(); ok(r.reste === 0 && r.t > 20, `bon tireur, en direct : ${JSON.stringify(r)}`);
r = await partie(true, PERE); await fini(); ok(r.reste === 0 && r.coque > 30, `sans réflexes, en calme : ${JSON.stringify(r)}`);
r = await partie(false, { vit: 0, trouble: 0, retard: 0 }); await fini(); ok(r.coque < 20, `sans rien faire, en direct : ils finissent par se détourner ${JSON.stringify(r)}`); ok(await E(() => ESSAI.etat && ESSAI.etat.etape === 'calme'), 'et la partie continue');
ok(await E(async () => { const { SONS } = await import('/data/sons.js'); return ['essaim', 'squatteurs', 'abyssaux', 'ombres'].every((f) => ['touche', 'meurt', 'passe', 'crache', 'appel'].every((k) => SONS[`${f}-${k}`])); }), 'chaque famille a sa voix');
// Les quatre familles, vues de près : elles se montent, bougent, se cachent et se rendent.
for (const f of ['essaim', 'squatteurs', 'abyssaux', 'ombres']) {
  const v = await E(async (f) => {
    const { creerNuee } = await import('/src/cockpitNuee.js'), A = ESSAI.visiere.atelier, { THREE: T } = A, G = new T.Group(), N = creerNuee(A, G, { essaim: 8, garde: 3 }, f); ESSAI.E.scene.add(G); await N.pret();
    const q = new T.Quaternion(), L = Array.from({ length: 11 }, (_, i) => ({ garde: i > 7, etat: i % 2 ? 'passe' : 'degage', phase: i / 11, flash: 0, p: ESSAI.E.camera.position.clone().add(new T.Vector3((i - 5) * 14, 0, 0).add(ESSAI.E.camera.getWorldDirection(new T.Vector3()).multiplyScalar(80))) }));
    const pose = (t) => { N.debut(); for (const e of L) N.poser(e, q, t, 0.05); N.fin(); G.updateMatrixWorld(true); const o = []; G.traverseVisible((x) => { if (x.isBone) { const m = x.matrixWorld.elements; o.push(m[12], m[13], m[14]); } }); return o; };
    const a = pose(1); ESSAI.dessiner(); const b = pose(1.4), nets = b.every(Number.isFinite), bouge = b.reduce((n, x, i) => n + (Math.abs(x - a[i]) > 0.01 ? 1 : 0), 0) / b.length, la = G.children.filter((x) => x.visible).length;
    L.length = 2; pose(1.5); const restent = G.children.filter((x) => x.visible).length; // La mort : le corps reste, se disloque, puis rend sa place ; tuer plus que la réserve ne casse rien.
    L[0].v = new T.Vector3(1, 0, 0); N.mourir(L[0]); L.shift(); pose(1.6); const morts = N.morts, reste = G.children.filter((x) => x.visible).length; for (let i = 0; i < 120; i++) { N.debut(); N.fin(0.05); } const finis = N.morts + G.children.filter((x) => x.visible).length;
    for (let i = 0; i < 40; i++) { const e = { garde: false, etat: 'passe', phase: 0.3, flash: 0, p: new T.Vector3(i, 0, 0), v: new T.Vector3(1, 0, 0) }; N.debut(); N.poser(e, q, 1, 0.05); N.fin(0.05); N.mourir(e); } const foule = N.morts; N.vider(); const vide = N.morts;
    N.liberer(); const apres = G.children.length; G.removeFromParent(); return { nets, bouge: Math.round(bouge * 100), la, restent, apres, morts, reste, finis, foule, vide };
  }, f);
  ok(v.nets && v.bouge > 50 && v.la === 11 && v.restent === 2 && v.apres === 0 && v.morts === 1 && v.reste === 2 && v.finis === 0 && v.foule === 12 && v.vide === 0, `${f}, vus de près : ${JSON.stringify(v)}`);
}
// Le feu : quatre crachats bien différents, des réserves qui se recyclent et s'éteignent.
{ const v = await E(async () => { const { creerFeu } = await import('/src/cockpitFeu.js'), T = ESSAI.visiere.atelier.THREE, sorties = new Set(), r = []; for (const f of ['essaim', 'squatteurs', 'abyssaux', 'ombres']) { const G = new T.Group(), F = creerFeu(T, G, f), o = new T.Vector3(); ESSAI.E.scene.add(G); sorties.add(G.children[2].material.vertexShader); for (let i = 0; i < 200; i++) F.flamme(o, 5, 1, null, 0.5); F.gerbe(o, new T.Vector3(1, 0, 0), 900, 20); F.crachat(0, o, new T.Vector3(1, 0, 0)); F.avancer(0.05, 1); ESSAI.dessiner(); const plein = [F.feux, F.etincelles]; for (let i = 0; i < 60; i++) F.avancer(0.05, 1); r.push([...plein, F.feux + F.etincelles].join()); F.liberer(); G.removeFromParent(); if (G.children.length) r.push('reste'); } return { formes: sorties.size, r: [...new Set(r)] }; });
  ok(v.formes === 4 && v.r.join() === '48,220,0', `feu, étincelles et crachats : ${JSON.stringify(v)}`); }
ok(!erreurs.length, `aucune erreur ${[...new Set(erreurs)].join('\n').slice(0, 1200)}`); await nav.close(); process.exit(echecs ? 1 : 0);
