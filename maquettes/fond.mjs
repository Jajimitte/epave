// node maquettes/fond.mjs dossier : une vue du jeu sans interface, et le portrait du héros en grand.
import { writeFileSync } from 'node:fs';
import { demarrerServeur } from '../tests/serveur.mjs';
import { lancerNavigateur } from '../tests/navigateur.mjs';
const D = process.argv[2]; const srv = await demarrerServeur(8821), nav = await lancerNavigateur();
const ctx = await nav.newContext({ viewport: { width: 1600, height: 900 } }), p = await ctx.newPage(); p.on('pageerror', (e) => console.log(e.message));
await ctx.addInitScript(() => localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1800 })));
await p.goto('http://localhost:8821/'); await p.waitForFunction(() => window.EPAVE?.pret);
await p.getByRole('button', { name: 'Nouvelle partie' }).click(); await p.waitForTimeout(300);
const b64 = await p.evaluate(async () => { const m = await import('./src/ficheHeros.js'); const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:760px;z-index:99'; document.body.append(c); await new Promise((r) => setTimeout(r, 300)); m.dessinerPortraitHeros(c, window.EPAVE.partie.etat.heros.equipement); await new Promise((r) => setTimeout(r, 5000)); const u = c.toDataURL('image/png'); c.remove(); return u; });
writeFileSync(`${D}/heros.png`, Buffer.from(b64.split(',')[1], 'base64'));
await p.evaluate(() => window.EPAVE.partir(1063, 3)); await p.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
await p.evaluate(() => { const x = window.EPAVE.expedition; x.combat.essai.vider(); const e = x.etat.pois.find((q) => q.type === 'epave'); x.teleporter(e.x - 420, e.y + 210); x.identifierPres(1500); x.combat.essai.vider(); });
await p.waitForTimeout(3500); await p.screenshot({ path: `${D}/jeu-actuel.png` });
await p.addStyleTag({ content: '.exp-hud,.exp-reperes,.exp-etiquettes,.exp-bandeau,.etiquettes,[class*=repere],[class*=etiquette]{visibility:hidden!important}.exp-hud *{visibility:hidden!important}' });
await p.waitForTimeout(1500); await p.screenshot({ path: `${D}/jeu-nu.png` });
await nav.close(); srv.close?.(); process.exit(0);
