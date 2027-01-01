// Le jeu complet au doigt, téléphone couché : piloter, entrer dans l'épave, tirer ; aborder directement ;
// et le combat « Temps figé » garde sa croix. Lancer : node tests/tactile-partie.mjs [dossier de captures]
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const port = Number(process.env.EPAVE_PORT || 8171), dossier = process.argv[2];
await demarrerServeur(port);
const nav = await lancerNavigateur();
let rates = 0;
const ok = (c, t) => { console.log(`${c ? 'OK' : 'ÉCHEC'} ${t}`); if (!c) rates++; };
const erreurs = [];
async function partir(combat) {
  const ctx = await nav.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(); p.on('pageerror', (e) => erreurs.push(e.stack)); p.setDefaultTimeout(60000);
  await p.addInitScript((c) => { localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1100, vueEpave: 'visiere', combatEpave: c })); }, combat);
  await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => window.EPAVE?.pret); await p.getByRole('button', { name: 'Nouvelle partie' }).click();
  await p.evaluate(() => EPAVE.partir(1063)); await p.waitForFunction(() => EPAVE.expedition.pret, null, { timeout: 90000 });
  const i = await p.evaluate(() => { const x = EPAVE.expedition, e = x.etat.pois.find((q) => q.type === 'epave' && !q.legende && !q.objectif); x.teleporter(e.x + 160, e.y); x.identifierPres(500); x.combat.essai.vider(); x.combat.essai.invulnerable = 1e9; return e.i; });
  await p.waitForTimeout(400); const c = await p.evaluate((n) => { const x = EPAVE.expedition, e = x.etat.pois.find((q) => q.i === n); return x.versEcran(e.x, e.y); }, i);
  await p.touchscreen.tap(c.x, c.y); await p.waitForSelector('dialog[open] button[data-id="piloter"]', { timeout: 30000 }); return p;
}
const pouce = async (p, x0, y0, x1, y1, ms) => { const c = await p.context().newCDPSession(p), e = (type, t) => c.send('Input.dispatchTouchEvent', { type, touchPoints: t }); await e('touchStart', [{ id: 1, x: x0, y: y0 }]); for (let k = 1; k <= 5; k++) await e('touchMove', [{ id: 1, x: x0 + (x1 - x0) * k / 5, y: y0 + (y1 - y0) * k / 5 }]); await p.waitForTimeout(ms); await e('touchEnd', []); };
const pos = (p) => p.evaluate(() => { const q = EPAVE.abordage.visiere.essai.S.pos; return [q.x, q.z]; }), loin = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const bouton = (p, t) => p.locator('#doigt button:visible', { hasText: t }).first();

{ // --- Piloter, puis l'épave en direct ---
  const p = await partir('direct'); await p.locator('dialog[open] button[data-id="piloter"]').tap();
  await p.waitForFunction(() => EPAVE.abordage.poste?.etat && document.querySelector('.ab-message').hidden, null, { timeout: 120000 }); await p.waitForSelector('#doigt:not([hidden])');
  ok(await bouton(p, 'Scanner').isVisible(), 'au poste : les boutons sont là'); if (dossier) await p.screenshot({ path: `${dossier}/tactile-partie-poste.png` });
  const t0 = await p.evaluate(() => EPAVE.abordage.poste.etat.tete[0]); await pouce(p, 480, 150, 400, 150, 100); ok(Math.abs(await p.evaluate(() => EPAVE.abordage.poste.etat.tete[0]) - t0) > 0.05, 'glisser tourne la tête');
  await p.evaluate(() => { const s = EPAVE.abordage.poste.etat; s.tordu = false; s.sort = ''; });
  await p.waitForSelector('.poste-geste.on'); await p.locator('.poste-geste').tap(); await p.waitForTimeout(400); ok(await p.evaluate(() => Boolean(EPAVE.abordage.poste.etat.auto)), `toucher l'invite : le vaisseau part`);
  for (let k = 0; k < 14 && !await p.evaluate(() => EPAVE.abordage.poste.etat.amarre); k++) await p.evaluate(() => { const q = EPAVE.abordage.poste; for (let n = 0; n < 10; n += 0.05) q.avancer(0.05); });
  ok(await p.evaluate(() => Boolean(EPAVE.abordage.poste.etat.amarre)), 'accosté');
  await p.evaluate(() => { const s = EPAVE.abordage.poste.etat; Object.assign(s, { assis: false, siege: 0, x: 5.2, z: 8, regard: [-Math.PI / 2, 0] }); }); await p.waitForTimeout(800); await p.locator('.poste-geste').tap();
  ok(await p.waitForFunction(() => EPAVE.abordage.poste.dedans && EPAVE.abordage.visiere?.enJeu, null, { timeout: 90000 }).then(() => true, () => false), 'par le sas, dans l\'épave'); await p.waitForTimeout(1500);
  ok(await bouton(p, 'Tirer').isVisible(), '« Tirer » est là'); const a = await pos(p); await pouce(p, 120, 300, 120, 250, 2500); ok(loin(a, await pos(p)) > 0.3, 'on marche au manche'); if (dossier) await p.screenshot({ path: `${dossier}/tactile-partie-epave.png` }); await p.context().close();
}
{ // --- Aborder tout de suite, puis ressortir ---
  const p = await partir('direct'); await p.locator('dialog[open] .bouton-principal').tap(); await p.waitForFunction(() => EPAVE.abordage.visiere?.enJeu && document.querySelector('.ab-message').hidden, null, { timeout: 120000 }); await p.waitForTimeout(1500);
  ok(await bouton(p, 'Tirer').isVisible(), 'aborder en direct : « Tirer » est là'); const n = () => p.evaluate(() => EPAVE.abordage.visiere.direct.balles), n0 = await n(); await bouton(p, 'Tirer').tap(); await p.waitForTimeout(600); ok(await n() < n0, 'le coup part');
  await p.evaluate(() => { EPAVE.abordage.ab.butin.ferraille += 30; });
  await bouton(p, 'Retour au sas').tap(); await p.waitForSelector('dialog.fenetre-abordage[open]', { timeout: 60000 }); await p.waitForTimeout(300); ok(!await p.locator('#doigt').isVisible(), 'rapport de fouille : plus aucun bouton par-dessus');
  await p.locator('dialog.fenetre-abordage[open] .bouton-principal').tap(); await p.waitForFunction(() => EPAVE.ecrans.actuel === 'expedition'); await p.waitForTimeout(800); ok(!await p.locator('#doigt').isVisible() && await p.evaluate(() => !document.fullscreenElement), 'retour à la carte : commandes rangées, plein écran rendu'); await p.context().close();
}
{ // --- Temps figé : rien ne change ---
  const p = await partir('tour'); await p.locator('dialog[open] .bouton-principal').tap(); await p.waitForFunction(() => EPAVE.abordage.visiere?.enJeu && document.querySelector('.ab-message').hidden, null, { timeout: 120000 }); await p.waitForTimeout(1500);
  ok(!await p.locator('#doigt').isVisible() && await p.evaluate(() => EPAVE.abordage.visiere.essai.racine.querySelector('#pad').getClientRects().length > 0), 'temps figé : la croix habituelle, pas de manche');
  const a = await pos(p); await p.evaluate(() => { const b = EPAVE.abordage.visiere.essai.racine.querySelector('#bF').getBoundingClientRect(); window.B = [b.x + b.width / 2, b.y + b.height / 2]; }); const [x, y] = await p.evaluate(() => B); await pouce(p, x, y, x, y, 1500); ok(loin(a, await pos(p)) > 0.3, 'et elle fait avancer'); await p.context().close();
}
ok(!erreurs.length, `aucune erreur ${erreurs.join(' ; ')}`);
await nav.close(); process.exit(rates ? 1 : 0);
