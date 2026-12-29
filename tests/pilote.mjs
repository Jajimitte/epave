// Le vaisseau se conduit seul : on scanne, on choisit à l'écran, on se promène pendant le trajet.
// node tests/pilote.mjs [dossier des images].
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const dossier = process.argv[2] || 'captures', PORT = Number(process.env.EPAVE_PORT) || 8898; mkdirSync(dossier, { recursive: true });
await demarrerServeur(PORT); const nav = await lancerNavigateur(), p = await (await nav.newContext({ viewport: { width: 960, height: 540 } })).newPage(), erreurs = [];
let echecs = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
p.on('pageerror', (e) => erreurs.push(e.stack));
await p.goto(`http://localhost:${PORT}/?essai=cockpit`); await p.click('#essai [data-mode=direct]'); await p.waitForFunction(() => window.ESSAI?.etat && document.querySelector('#essai .porte').hidden, null, { timeout: 90000 });
const E = (f, a) => p.evaluate(f, a), photo = async (n) => { await E(() => { for (let i = 0; i < 3; i++) ESSAI.dessiner(); }); await p.screenshot({ path: `${dossier}/pilote-${n}.png` }); };
// Avancer en notant la rotation la plus vive et le plus grand à-coup : c'est ce qui donne mal au cœur.
await E(() => { window.requestAnimationFrame = () => 0; window.pire = 0; window.saut = 0; let w0 = 0; window.av = (s, fini) => { const q = ESSAI.E.vaisseau.quaternion; let t = 0; for (; t < s && !fini?.(ESSAI.etat); t += 0.05) { const a = q.clone(); ESSAI.avancer(0.05); const w = a.angleTo(q) / 0.05; window.pire = Math.max(window.pire, w); window.saut = Math.max(window.saut, Math.abs(w - w0)); w0 = w; } return t; }; });
ok(await E(() => { const K = ESSAI.visiere.atelier.KM; let n = 0, v = 0; ESSAI.I.scene.traverse((o) => { if (!o.isMesh) return; if ([K.murs, K.sols, K.portes].includes(o.material)) n++; if (/vaisseau/.test(o.material.name)) v++; }); return n === 0 && v > 10; }), 'le vaisseau a ses matières, pas celles des épaves');
await E(() => av(1)); const cap0 = await E(() => ESSAI.E.vaisseau.quaternion.toArray()); await E(() => { ESSAI.regarder(150, 0); av(1); }); ok(await E((q) => ESSAI.E.vaisseau.quaternion.toArray().every((v, i) => Math.abs(v - q[i]) < 1e-6) && Math.abs(ESSAI.etat.tete[0]) > 0.2, cap0), 'la souris tourne la tête, pas le vaisseau');
await E(() => { ESSAI.tenir('haut'); av(1); ESSAI.tenir('haut', false); }); ok(await E(() => ESSAI.etat.v.length() < 0.1), 'les touches ne poussent plus les moteurs'); await E(() => ESSAI.regarder(-150, 0));
await p.keyboard.press('r'); await p.waitForFunction(() => { ESSAI.avancer(0.05); return ESSAI.etat.dest?.length === 2; }, null, { timeout: 15000, polling: 100 }); ok(true, 'on scanne : deux destinations à l\'écran'); await p.waitForTimeout(3500); await E(() => av(0.2)); await photo('1-choix');
await p.keyboard.press('ArrowDown'); await E(() => av(0.1)); ok(await E(() => ESSAI.etat.choix === 1), 'la flèche change le choix'); await p.keyboard.press('ArrowUp'); await E(() => av(0.1));
await p.keyboard.press('e'); await E(() => av(3)); ok(await E(() => Boolean(ESSAI.etat.auto)), 'E : il part tout seul');
await p.keyboard.press('Space'); await E(() => av(1.5)); ok(await E(() => !ESSAI.etat.assis && Boolean(ESSAI.etat.auto)), 'Espace : debout pendant le trajet');
await E(() => { const s = ESSAI.etat; s.x = 0; s.z = 4; s.regard = [0.4, 0]; av(0.2); }); await photo('2-debout'); const x0 = await E(() => { const s = ESSAI.etat; s.regard[0] = Math.PI; ESSAI.tenir('haut'); av(1.2); ESSAI.tenir('haut', false); return s.z; }); ok(x0 > 5, `on marche à bord (${x0.toFixed(1)} m)`);
const t1 = await E(() => av(60, (s) => !s.auto)); ok(t1 < 40 && await E(() => ESSAI.etat.p.distanceTo(ESSAI.E.contacts.balise.pos) < 28), `il s'arrête devant la balise (${t1.toFixed(0)} s)`);
await E(() => { ESSAI.etat.x = 0; ESSAI.etat.z = 2; av(0.1); }); await p.keyboard.press('e'); await E(() => av(1.5)); await photo('3-balise'); await p.keyboard.press('e'); await E(() => av(0.3)); ok(await E(() => ESSAI.I.nButin === 1 && ESSAI.etat.etape === 'epave'), 'la caisse est à bord, l\'épave reste au choix');
await p.keyboard.press('e'); await E(() => av(24)); await photo('4-route'); const t2 = await E(() => av(120, (s) => s.amarre)); ok(await E(() => ESSAI.etat.amarre && ESSAI.etat.coque === 1), `il accoste seul, sans un choc (${(24 + t2).toFixed(0)} s)`); await E(() => av(0.3)); await photo('5-amarre');
const r = await E(() => [window.pire, window.saut]); ok(r[0] < 0.45, `jamais de virage vif (${(r[0] * 57.3).toFixed(0)}° par seconde au plus)`); ok(r[1] < 0.12, `ni d'à-coup (${(r[1] * 57.3).toFixed(1)}° par seconde)`);
ok(!erreurs.length, `aucune erreur ${[...new Set(erreurs)].join('\n').slice(0, 1500)}`); await nav.close(); process.exit(echecs ? 1 : 0);
