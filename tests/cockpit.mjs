// Essai du poste de pilotage (?essai=cockpit) : toute la suite, du siège à l'épave et retour, sans saut.
// node tests/cockpit.mjs [dossier des images]. Le temps est avancé à la main : l'affichage logiciel est lent.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const dossier = process.argv[2] || 'captures', PORT = Number(process.env.EPAVE_PORT) || 8893; mkdirSync(dossier, { recursive: true });
await demarrerServeur(PORT); const nav = await lancerNavigateur(), p = await (await nav.newContext({ viewport: { width: 960, height: 540 } })).newPage(), erreurs = [];
let echecs = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
const bruit = (t) => /fonts\.|GL Driver|GPU stall|software WebGL|ERR_|KHR_parallel/.test(t);
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !bruit(m.text())) erreurs.push(m.text().slice(0, 400)); }); p.on('pageerror', (e) => erreurs.push(e.stack));
await p.addInitScript(() => localStorage.setItem('temoin', 'x'));
await p.goto(`http://localhost:${PORT}/?essai=cockpit`); await p.click('#essai [data-mode=calme]'); await p.waitForFunction(() => window.ESSAI.R && document.querySelector('#essai .porte').hidden, null, { timeout: 90000 });
const E = (f, a) => p.evaluate(f, a), av = (s) => E((n) => ESSAI.avancer(n), s), etape = () => E(() => ESSAI.etat?.etape);
const photo = async (n) => { await E(() => { if (!ESSAI.dedans) for (let i = 0; i < 3; i++) ESSAI.dessiner(); }); await p.screenshot({ path: `${dossier}/cockpit-${n}.png` }); };
// Le pilote automatique de l'essai : il regarde le but et tient les gaz, comme un joueur prudent.
await E(() => { window.requestAnimationFrame = () => 0; window.piloter = (but, fini, max = 150) => { const s = ESSAI.etat; let t = 0; for (; t < max && !fini(s); t += 0.05) { const c = but.clone().sub(s.p), d = c.length(), y = Math.atan2(-c.x, -c.z), a = Math.atan2(y - s.yaw, 1) && Math.atan2(Math.sin(y - s.yaw), Math.cos(y - s.yaw)); s.visee = [s.yaw + Math.max(-1, Math.min(1, a)), Math.atan2(c.y, Math.hypot(c.x, c.z))]; ESSAI.tenir('haut', Math.abs(a) < 0.5 && (d > 90 || s.v.length() < 9)); ESSAI.tenir('pousse', d > 350); ESSAI.tenir('bas', d < 90 && s.v.length() > 14); ESSAI.avancer(0.05); } for (const k of ['haut', 'pousse', 'bas']) ESSAI.tenir(k, false); return t; }; window.aller = (x, z, max = 12) => { const s = ESSAI.etat; let t = 0; for (; t < max && Math.hypot(s.x - x, s.z - z) > 0.3; t += 0.05) { s.regard[0] = Math.atan2(-(x - s.x), -(z - s.z)); ESSAI.tenir('haut'); ESSAI.avancer(0.05); } ESSAI.tenir('haut', false); return Math.hypot(s.x - x, s.z - z) <= 0.3; }; });

await av(1); ok(await E(() => ESSAI.etat.assis && ESSAI.etat.siege === 1), 'assis aux commandes'); await photo('1-depart');
await p.keyboard.press('r'); await p.waitForTimeout(2300); await av(0.2); ok(await etape() === 'balise', 'R : une balise répond'); ok(await E(() => document.querySelectorAll('#essai .rep').length === 1), 'son repère est sur la vitre');
const t1 = await E(() => piloter(ESSAI.E.contacts.balise.pos, (s) => s.p.distanceTo(ESSAI.E.contacts.balise.pos) < 26 && s.v.length() < 15)); ok(t1 < 60, `la balise est atteinte (${t1.toFixed(0)} s)`); await photo('2-balise');
await p.keyboard.press('e'); ok(await E(() => ESSAI.I.nButin === 1) && await etape() === 'retour', 'E : la caisse est dans la soute');
await av(6); await p.keyboard.press('r'); await p.waitForTimeout(5200); await av(0.2); ok(await etape() === 'epave', 'on réécoute : l\'épave');
await p.keyboard.press('l'); ok(await E(() => ESSAI.etat.projecteur), 'L : le projecteur');
const t2 = await E(() => piloter(ESSAI.E.quai.approche, (s) => s.p.distanceTo(ESSAI.E.quai.approche) < 95 && s.v.length() < 20)); ok(t2 < 90, `l'épave est atteinte (${t2.toFixed(0)} s)`); ok(await E(() => ESSAI.etat.coque > 0.9), 'sans choc'); await photo('3-epave');
await p.keyboard.press('e'); await av(6); await photo('4-accostage'); await av(6); ok(await E(() => ESSAI.etat.amarre), 'accosté'); await av(0.3); await photo('5-amarre');
await p.keyboard.press('e'); await av(1); ok(await E(() => !ESSAI.etat.assis && ESSAI.etat.siege === 0), 'E : debout');
ok(await E(() => aller(0, 4) && aller(0, 8) && aller(5.1, 8)), 'à pied jusqu\'au sas'); await av(0.2); await photo('6-sas');
ok(await E(() => { const s = ESSAI.etat, x = s.x; s.regard[0] = -Math.PI / 2; ESSAI.tenir('haut'); ESSAI.avancer(1.5); ESSAI.tenir('haut', false); return s.x < 5.6 && x > 4; }), 'la porte du vide ne se traverse pas');
await p.keyboard.press('e'); await p.waitForFunction(() => ESSAI.dedans, null, { timeout: 60000 }); ok(await E(() => Boolean(ESSAI.ab) && ESSAI.visiere.essai.S.zone === 'S'), 'dans le sas de l\'épave, combat en direct prêt');
await E(() => ESSAI.visiere.image(0.05, true)); await photo('7-dans-epave');
await E(() => { ESSAI.ab.ouverts.add('k1'); ESSAI.ab.ouverts.add('k2'); ESSAI.visiere.essai.racine.getElementById('bExit').click(); }); await p.waitForFunction(() => !ESSAI.dedans && ESSAI.etat?.etape === 'partir', null, { timeout: 20000 }); ok(await E(() => ESSAI.I.nButin === 2), 'de retour : la soute s\'est remplie');
ok(await E(() => aller(0, 8) && aller(-3, 8) && aller(-3.4, 10.6)), 'on peut aller voir la soute'); await E(() => { ESSAI.etat.regard = [Math.PI + 0.35, -0.2]; }); await av(0.2); await photo('8-soute');
ok(await E(() => aller(-3, 8) && aller(0, 8) && aller(0, 4) && aller(0, 2.2)), 'retour au poste'); await av(0.1); await p.keyboard.press('e'); await av(1); await p.keyboard.press('e'); await av(10); ok(await etape() === 'fuir', 'décroché');
await E(() => { ESSAI.tenir('haut'); ESSAI.avancer(10); ESSAI.tenir('haut', false); }); ok(await etape() === 'panne', 'l\'avarie se déclare'); await photo('9-alerte');
await av(3); await p.keyboard.press('e'); await av(1); ok(await E(() => aller(0, 4) && aller(0, 8) && aller(0, 11.4)), 'jusqu\'aux machines'); await E(() => { ESSAI.etat.regard = [-2, -0.1]; }); await av(0.2); await photo('10-feu');
ok(await E(() => { for (const f of ESSAI.I.panne.feux) { aller(f.pos.x + (f.pos.x > 0 ? -0.9 : 0.9), 12.0, 6); let n = 0; while (f.force > 0 && n++ < 80) { ESSAI.tenir('agir'); ESSAI.avancer(0.05); } ESSAI.tenir('agir', false); } return ESSAI.I.panne.reste === 0; }), 'les foyers sont éteints en tenant E'); await av(0.2); ok(!await E(() => ESSAI.etat.alerte), 'l\'alerte cesse');
ok(await E(() => aller(0, 11) && aller(0, 8) && aller(0, 4) && aller(0, 2.2)), 'on remonte au poste'); await av(0.1); await p.keyboard.press('e'); await av(5); ok(await etape() === 'ombre', 'quelque chose approche'); await p.keyboard.press('f'); ok(await E(() => ESSAI.etat.coupe), 'F : tout est coupé');
await av(10); await E(() => { const s = ESSAI.etat, d = ESSAI.E.ombre.G.position.clone().sub(s.p).applyQuaternion(ESSAI.E.vaisseau.quaternion.clone().invert()); s.tete = [Math.max(-1.6, Math.min(1.6, Math.atan2(-d.x, -d.z))), 0.05]; }); await av(0.1); await photo('11-ombre'); await av(25); ok(await etape() === 'fin' && await E(() => ESSAI.etat.vus === 0), 'il passe sans nous voir');
await av(10); ok(await E(() => !document.querySelector('#essai .porte').hidden && /Fin/.test(document.querySelector('#essai h1').textContent)), 'fin de l\'essai');
ok(await E(() => localStorage.getItem('temoin') === 'x' && !Object.keys(localStorage).some((k) => /sauvegarde|partie/i.test(k))), `la sauvegarde n'est pas touchée (${await E(() => Object.keys(localStorage).join(', '))})`); ok(!erreurs.length, `aucune erreur ${[...new Set(erreurs)].join('\n').slice(0, 1500)}`);
await nav.close(); process.exit(echecs ? 1 : 0);
