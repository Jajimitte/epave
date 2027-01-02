// Essai de la Source (E11, boss final) : node tests/e11.mjs [dossier]. Port 8815. 1. Règles ;
// 2. arrivée, panneau, combat par ses trois phases, rechargement en plein combat, victoire ;
// 3. fin à la base (quatrième faisceau, bilan du voyage), puis le jeu continue. L'équilibre est
// dans tests/e9-equilibre.mjs. Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { genererGalaxie } from '../src/galaxie.js';
import { typeBoss } from '../src/boss.js';
import { BOSS_TYPES } from '../data/boss.js';
import { TEXTES_BOSS } from '../data/textesBoss.js';
import { SECTEURS } from '../data/secteurs.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8815, ADRESSE = `http://localhost:${PORT}/`;
let echecs = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
const LIEU = SECTEURS[3].repaire;
{
  const g = genererGalaxie(LIEU.graine, LIEU.profondeur), p = g.pois.filter((q) => q.type === 'source');
  ok(p.length === 1 && typeBoss(p[0], 20) === 'source' && !g.sorties.length, 'règles : une Source au fond, aucune sortie');
  const D = BOSS_TYPES.source, T = TEXTES_BOSS;
  ok(D.phases.every((P) => P.attaques.every((a) => D.attaques[a])) && T.types.source.phases.length === D.phases.length && T.phaseTextes.source.length === D.phases.length, 'règles : attaques et textes de chaque phase');
}
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
const ctx = await navigateur.newContext({ viewport: { width: 1366, height: 768 } });
await ctx.addInitScript(() => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1800 })); } });
const page = await ctx.newPage();
const erreurs = [];
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GL Driver Message|GPU stall/.test(m.text())) erreurs.push(m.text()); });
page.on('pageerror', (e) => erreurs.push(e.message));
const photo = (n) => page.screenshot({ path: `${dossier}/${n}.png` });
const etat = () => page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
const pret = () => page.waitForFunction(() => window.EPAVE.expedition.pret && window.EPAVE.ecrans.actuel === 'expedition', null, { timeout: 120000 });
const boss = (i) => page.evaluate((i) => { const b = window.EPAVE.expedition.combat.boss.etat(i); return b && { ...b }; }, i);
const simuler = (s) => page.evaluate((n) => window.EPAVE.expedition.simuler(1 / 30, n), Math.round(s * 30));
const fermer = async () => { for (let k = 0; k < 8 && await page.locator('dialog[open]').count(); k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); } };
try {
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForTimeout(300);
  // Les trois premiers gardiens sont tombés, la Source est localisée.
  await page.evaluate(() => { window.EPAVE.partie.modifier((e) => { e.secteurs.gardiens = [1, 2, 3]; e.secteurs.faisceaux = [1, 2, 3]; e.secteurs.objectifs.push('s4a-epave', 's4a-signal', 's4a-nidmere', 's4b-nid', 's4b-survivant', 's4b-epave', 's4c-debris', 's4c-signal'); }); });
  await page.evaluate(({ g, p }) => window.EPAVE.partir(g, p), { g: LIEU.graine, p: LIEU.profondeur });
  await pret();
  // L'annonce s'affiche après un saut : on rejoue l'arrivée par une faille.
  await page.evaluate(() => { window.EPAVE.partie.modifier((e) => { e.expedition.note = 'arrivee'; }); window.EPAVE.partie.sauverMaintenant(); });
  await page.reload(); await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click(); await pret();
  await page.waitForFunction(() => /Source/.test(document.querySelector('.exp-bandeau')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const bandeau = await page.locator('.exp-bandeau').textContent();
  ok(/Source est ici/.test(bandeau) && !/E11/.test(bandeau), `arrivée (${bandeau}) : la Source est annoncée`);
  const src = await page.evaluate(() => { const x = window.EPAVE.expedition; x.combat.essai.vider(); return x.etat.pois.find((p) => p.type === 'source'); });
  await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 1500, p.y + 500); x.identifierPres(2500); x.combat.essai.vider(); x.combat.essai.invulnerable = 1e9; }, src);
  await page.waitForSelector('dialog[open] [data-id="affronter"]', { timeout: 20000 });
  await page.waitForTimeout(500);
  const txt = await page.locator('dialog[open]').textContent();
  ok(/La Source/.test(txt) && /Racines · 2\. Chœur · 3\. Lanterne/.test(txt) && !/E11|étape/.test(txt), 'panneau : la Source, ses trois phases');
  await photo('e11-1-panneau');
  await page.locator('dialog[open] [data-id="affronter"]').click();
  await page.evaluate((p) => window.EPAVE.expedition.teleporter(p.x + 380, p.y - 470), src);
  await page.waitForTimeout(400);
  let b = await boss(src.i);
  ok(b.etat === 'combat' && b.phase === 0 && await page.locator('.boss-barre').isVisible(), 'combat engagé, barre de vie affichée');
  await simuler(3.6); await page.waitForTimeout(600); await photo('e11-2-racines');
  await page.evaluate((i) => { const B = window.EPAVE.expedition.combat.boss; const b = B.etat(i); B.essai.blesser(i, b.pv - b.pvMax * 0.6); }, src.i);
  b = await boss(src.i);
  ok(b.phase === 1 && b.phases === 3, 'phase 2 : le Chœur');
  await simuler(5); await page.waitForTimeout(600); await photo('e11-3-choeur');
  // Rechargé en plein combat : la Source garde ses blessures.
  const pv = (await boss(src.i)).pv;
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.reload(); await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click(); await pret();
  b = await boss(src.i);
  ok(b.phase === 1 && Math.abs(b.pv - pv) < b.pvMax * 0.05, `rechargement : blessures et phase gardées (${Math.round(b.pv)} / ${b.pvMax})`);
  await page.evaluate((p) => { const x = window.EPAVE.expedition; x.combat.essai.invulnerable = 1e9; x.teleporter(p.x + 380, p.y - 470); x.combat.boss.engager(p.i); const b = x.combat.boss.etat(p.i); x.combat.boss.essai.blesser(p.i, b.pv - b.pvMax * 0.3); }, src);
  await simuler(4.4); await page.waitForTimeout(1500);
  b = await boss(src.i);
  ok(b.phase === 2 && b.etat === 'combat', 'phase 3 : la Lanterne');
  await photo('e11-4-lanterne');
  const noyaux = (await etat()).ressources.noyaux;
  await page.evaluate((i) => window.EPAVE.expedition.combat.boss.essai.abattre(i), src.i);
  await page.waitForTimeout(1500);
  ok(/La Source s'est tue/.test(await page.locator('.boss-victoire').textContent()), 'victoire : « La Source s\'est tue »');
  await photo('e11-5-victoire');
  let e = await etat();
  ok(e.ressources.noyaux === noyaux + 3 && e.secteurs.gardiens.join() === '1,2,3,4' && !e.descente.balises.includes(20), 'victoire : 3 noyaux, dernier secteur repris');
  await simuler(3); await fermer(); await page.waitForTimeout(3000); await fermer(); await photo('e11-6-eteinte');

  // --- Fin à la base ---
  await page.getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.tempsJeuMs = 19 * 3600000; e.expeditions = 40; }));
  await page.locator('#ecran-bilan').getByRole('button', { name: 'Retour à la base' }).click();
  await page.waitForSelector('dialog.fenetre-faisceau[open]', { timeout: 15000 });
  await page.waitForTimeout(500);
  const fin = await page.locator('dialog.fenetre-faisceau[open]').textContent();
  ok(/La Source s'est tue/.test(fin) && /Votre voyage/.test(fin) && /19 h/.test(fin) && /8 \/ \d+/.test(fin), 'fin : la réponse et le bilan du voyage');
  const defile = await page.evaluate(() => { const c = document.querySelector('dialog[open] .fenetre-corps'); return c.scrollHeight > c.clientHeight + 1; });
  ok(!defile, 'fin : tout tient dans la fenêtre (1366 x 768)');
  await photo('e11-7-fin');
  await fermer(); await page.waitForTimeout(1000); await fermer(); await page.waitForTimeout(3200);
  ok(await page.locator('.pv-voyants [data-secteur="4"]').getAttribute('data-etat') === 'allume', 'Phare : le quatrième faisceau brûle');
  await photo('e11-8-phare');
  await page.evaluate(() => window.EPAVE.partir()); await pret();
  e = await etat();
  ok(Boolean(e.expedition), 'après la fin : on peut repartir, le jeu continue');
} catch (x) { ok(false, x.message.split('\n')[0]); await photo('e11-erreur'); }
ok(!erreurs.length, `console sans erreur ${erreurs.join(' | ')}`);
await navigateur.close();
serveur.close?.();
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
process.exit(echecs ? 1 : 0);
