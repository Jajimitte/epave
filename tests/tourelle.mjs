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
ok(!erreurs.length, `aucune erreur ${[...new Set(erreurs)].join('\n').slice(0, 1200)}`); await nav.close(); process.exit(echecs ? 1 : 0);
