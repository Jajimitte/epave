// Essai de la base à pied, comme un vrai joueur : node tests/basePied.mjs [dossier-captures]
// Marcher au clavier, construire, améliorer, déplacer, entrer dans un écran et revenir, partir par le sas, téléphone.
// Plus rapide et plus juste avec une vraie carte : EPAVE_GPU=1.
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const PORT = Number(process.env.EPAVE_PORT) || 8827, dossier = process.argv[2] || null, t0 = Date.now();
let echecs = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} [${((Date.now() - t0) / 1000).toFixed(1)}s] ${t}`); if (!c) echecs++; };
await demarrerServeur(PORT); const nav = await lancerNavigateur(), erreurs = [];
async function jeu(o = {}) {
  const ctx = await nav.newContext({ viewport: { width: 1366, height: 768 }, sansCarte: true, ...o }), p = await ctx.newPage(); p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /Base à pied|sans vue/.test(m.text())) erreurs.push(m.text()); });
  await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.EPAVE?.pret, null, { timeout: 60000 }); await p.evaluate(() => window.EPAVE.reglages?.changer?.('vueEpave', 'visiere'));
  await p.getByRole('button', { name: 'Nouvelle partie' }).click(); await chezSoi(p);
  await p.evaluate(async () => { window.PIED = (await (await import('/src/moteurPied.js')).moteurPied()).essai; });
  return p;
}
const chezSoi = (p) => p.waitForFunction(() => document.querySelector('.base-pied') && !document.querySelector('.base-attend'), null, { timeout: 60000 });
const photo = async (p, n) => { if (!dossier) return; const s = await p.context().newCDPSession(p), { data } = await s.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); (await import('node:fs')).writeFileSync(`${dossier}/${n}.jpg`, Buffer.from(data, 'base64')); await s.detach(); };
const p = await jeu(), ou = () => p.evaluate(() => [PIED.S.x, PIED.S.z, PIED.N.zones[PIED.S.zone].nom]), etat = () => p.evaluate(() => { const e = window.EPAVE.partie.etat; return JSON.parse(JSON.stringify({ base: e.base, r: e.ressources, m: e.modules })); });
// Marche au clavier vers une case, en passant par les portes : on vise avec la souris, on avance avec Z.
const aller = async (...cases) => { for (const [x, z] of cases) { await p.evaluate(([x, z]) => { const S = PIED.S, dx = x * 4 - S.pos.x, dz = z * 4 - S.pos.z; S.yaw = S.yawT = Math.atan2(-dx, -dz); S.tang = 0; window.VISE = [x, z]; }, [x, z]); await p.keyboard.down('KeyW'); await p.waitForFunction(() => { const S = PIED.S, [x, z] = window.VISE; const dx = x * 4 - S.pos.x, dz = z * 4 - S.pos.z; S.yaw = S.yawT = Math.atan2(-dx, -dz); return Math.hypot(dx, dz) < 0.5; }, null, { timeout: 4000 }).catch(() => {}); await p.keyboard.up('KeyW'); } };
// Se tourner vers un objet, s'en approcher jusqu'à ce que le jeu le propose, et appuyer sur E.
const utiliser = async (id) => { await p.evaluate((id) => { const h = PIED.objets.find((q) => q.id === id), v = h.o.getWorldPosition(h.o.position.clone()), S = PIED.S; S.yaw = S.yawT = Math.atan2(-(v.x - S.pos.x), -(v.z - S.pos.z)); S.tang = -0.25; }, id); await p.keyboard.down('KeyW'); await p.waitForFunction((id) => { const h = PIED.objets.find((q) => q.id === id); return Math.hypot(h.o.position.x - PIED.S.pos.x, h.o.position.z - PIED.S.pos.z) < 2.3; }, id, { timeout: 2500 }).catch(() => {}); await p.keyboard.up('KeyW'); await p.waitForTimeout(450); await p.keyboard.press('KeyE'); await p.waitForTimeout(500); };
const titre = () => p.evaluate(() => document.querySelector('.base-panneau:not([hidden]) h2')?.textContent || ''), action = (id) => p.locator(`.base-panneau [data-action="${id}"]`);

ok((await ou())[2] === 'Le quai', 'on arrive à pied, sur le quai'); await photo(p, 'pied-quai');
await aller([7, 4], [7, 3], [7, 2]); ok((await ou())[2] === 'Le hall', `marcher au clavier : ${await ou()}`);
await aller([6, 2], [5, 2], [3, 2], [3, 1]); ok((await ou())[2] === 'Salle vide', `une salle vide : ${await ou()}`);
await utiliser('b1'); ok(await p.locator('.base-choix').count() === 2, `la borne ouvre les constructions (${await titre()})`); await photo(p, 'pied-construire');
await action('construire-infirmerie').click(); ok(!(await etat()).m.infirmerie.construit, 'sans de quoi payer : refusé');
await p.evaluate(() => window.EPAVE.partie.modifier((e) => Object.assign(e.ressources, { noyaux: 1, ferraille: 400, minerai: 400, echantillons: 60, donnees: 60 }))); await action('construire-infirmerie').click(); await p.waitForTimeout(900);
let e = await etat(); ok(e.m.infirmerie.construit && e.base.places.infirmerie === 1, 'construite dans la salle où on est'); ok((await ou())[2] === 'Infirmerie', `la salle a changé autour de nous : ${await ou()}`);
await action('ameliorer').click(); await p.waitForTimeout(700); ok((await etat()).base.niveaux.infirmerie === 2, 'améliorée sur place'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); ok(await titre() === '', 'Échap ferme la borne'); await photo(p, 'pied-infirmerie');
{ const a = await p.evaluate(() => PIED.S.pos.z); await p.keyboard.down('KeyS'); await p.waitForTimeout(600); await p.keyboard.up('KeyS'); ok(Math.abs(await p.evaluate(() => PIED.S.pos.z) - a) > 0.3, 'la marche reprend après la borne'); }
await aller([3, 1]); await utiliser('b1'); await action('deplacer').click(); await action('salle-5').click(); await p.waitForTimeout(700); ok((await etat()).base.places.infirmerie === 5, 'déplacée dans une autre salle'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
await aller([3, 2], [6, 2], [9, 2], [11, 2], [11, 3]); await utiliser('b10'); const T = await titre(); ok(T === 'Chantier', `un bâtiment d'origine : ${T}`);
await p.locator('.base-entrer').click(); await p.waitForTimeout(600); ok(await p.evaluate(() => window.EPAVE.ecrans.actuel) !== 'phare', `on entre dans son écran (${await p.evaluate(() => window.EPAVE.ecrans.actuel)})`);
const av = await ou(); await p.evaluate(() => window.EPAVE.ecrans.afficher('phare')); await chezSoi(p); await p.waitForTimeout(900); ok(JSON.stringify(await ou()) === JSON.stringify(av), `en sortant, on est là où on était : ${await ou()}`);
await aller([11, 3], [11, 2], [8, 2], [7, 3], [7, 4], [7, 5]); ok((await ou())[2] === 'Le quai', 'retour au quai');
await p.keyboard.press('KeyX'); await p.waitForTimeout(300); ok(await p.evaluate(() => window.EPAVE.ecrans.actuel) === 'phare', 'un seul X ne fait pas partir'); await p.keyboard.press('KeyX'); await p.waitForTimeout(1200); ok(await p.evaluate(() => window.EPAVE.ecrans.actuel) !== 'phare', `deux X : on part (${await p.evaluate(() => window.EPAVE.ecrans.actuel)})`);
await p.context().close();

// Téléphone couché : la même base, des commandes au doigt, rien qui déborde.
const t = await jeu({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await t.waitForTimeout(800); await photo(t, 'pied-tel');
ok(await t.evaluate(() => Boolean(document.querySelector('.base-pied #doigt:not([hidden]) .manche'))), 'téléphone : commandes au doigt'); ok(await t.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'téléphone : rien ne déborde');
ok(!erreurs.length, `aucune erreur ${erreurs.slice(0, 3).join(' | ')}`); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon.');
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(echecs ? 1 : 0);
