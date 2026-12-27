// Essai des prises (ce qui remplace les greffes) : node tests/e6.mjs [dossier-captures]. Port 8806.
// 1. Règles pures ; 2. en vol : essaim, nid, gardien et épave paient dans la soute, une seule fois
// par épave ; soute pleine ; 3. une vieille partie (v18) avec des greffes est convertie sans perte.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { quantites, epavesDues, validerPrises } from '../src/prises.js';
import { PRISES, ECHANTILLONS_PAR_GREFFE } from '../data/prises.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);

for (const o of Object.keys(PRISES)) ok(pareil(quantites(o, 1), PRISES[o]) && Object.keys(PRISES[o]).every((k) => quantites(o, 10)[k] >= PRISES[o][k]), `règles : ${o} ${JSON.stringify(quantites(o, 1))}, au palier 10 ${JSON.stringify(quantites(o, 10))}`);
ok(quantites('nid', 1, true).echantillons > PRISES.nid.echantillons, 'règles : Vasko, plus d\'échantillons');
ok(epavesDues({ epaves: { 5: { f: 1 }, 6: { f: 0 }, 7: { f: 1 } }, prises: ['7'] }).join() === '5', 'règles : une épave fouillée ne paie qu\'une fois');
ok(validerPrises({ greffesEtat: { epaves: ['12', '<b>'] } }).prises.join() === '12' && validerPrises({}).prises.length === 0, 'règles : épaves déjà payées relues, valeurs folles ignorées');

const serveur = await demarrerServeur(8806);
const navigateur = await lancerNavigateur();
const page = await (await navigateur.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
const erreurs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message|GPU stall/.test(m.text())) erreurs.push(m.text()); });
page.on('pageerror', (e) => erreurs.push(e.message));
const pret = () => page.waitForFunction(() => window.EPAVE?.pret);
const voler = () => page.waitForFunction(() => window.EPAVE.expedition.pret && window.EPAVE.ecrans.actuel === 'expedition', null, { timeout: 120000 });
const soute = () => page.evaluate(() => ({ ...window.EPAVE.partie.etat.expedition.cargaison }));
try {
  await page.goto('http://localhost:8806/');
  await pret();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForTimeout(500);
  await page.evaluate(() => window.EPAVE.partir());
  await voler();
  const prof = await page.evaluate(() => window.EPAVE.partie.etat.expedition.profondeur);
  for (const o of ['essaim', 'nid', 'boss']) {
    const a = await soute();
    await page.evaluate((x) => window.EPAVE.expedition.prendre(x), o);
    const b = await soute(), q = quantites(o, prof);
    ok(Object.entries(q).every(([k, n]) => (b[k] || 0) - (a[k] || 0) === n), `en vol : ${o} met ${JSON.stringify(q)} dans la soute`);
  }
  // Un vrai essaim vaincu, par le combat.
  const a = await soute();
  const vaincu = await page.evaluate(() => {
    const x = window.EPAVE.expedition, c = x.combat, v = x.etat.vaisseau || x.vaisseau || { x: x.etat.x, y: x.etat.y };
    c.essai.vider(); c.essai.invulnerable = 1e9;
    const ids = c.essai.ajouter('rejeton', v.x + 200, v.y, 3); for (const i of ids) c.essai.frapper(i, 1e6);
    x.simuler(1 / 30, 5); return ids.length;
  });
  const b = await soute();
  ok(vaincu === 3 && b.echantillons > a.echantillons && b.ferraille > a.ferraille, `en vol : 3 Rejetons abattus, la soute passe de ${JSON.stringify(a)} à ${JSON.stringify(b)}`);
  ok(/Essaim nettoyé/.test(await page.locator('.exp-journal').textContent()), 'en vol : le gain est annoncé au journal');
  await page.screenshot({ path: `${dossier}/e6-prises.png` });

  // Vieille partie v18 : 3 greffes tenues, 1 choix en attente, 1 au bocal.
  const avant = await page.evaluate(() => {
    window.EPAVE.partie.sauverMaintenant();
    const e = JSON.parse(JSON.stringify(window.EPAVE.partie.etat));
    const n = { ressources: { ...e.ressources }, cargaison: { ...e.expedition.cargaison } };
    e.version = 18; delete e.expedition.prises;
    e.expedition.greffes = ['percuteur', 'sangsue', 'filtres']; e.expedition.greffesEtat = { n: 4, attente: [{ c: ['tuyeres'], o: 'nid' }], epaves: ['424242'] };
    e.phare.bocal = { offre: ['percuteur'], garde: 'percuteur', vu: true };
    const cle = Object.keys(localStorage).find((k) => { try { return JSON.parse(localStorage[k]).ressources; } catch { return false; } });
    sessionStorage.setItem('vieille', JSON.stringify([cle, JSON.stringify(e)]));
    return n;
  });
  await page.addInitScript(() => { const v = sessionStorage.getItem('vieille'); if (v) { sessionStorage.removeItem('vieille'); const [k, j] = JSON.parse(v); localStorage.setItem(k, j); } });
  await page.reload(); await pret();
  await page.getByRole('button', { name: 'Continuer' }).click(); await voler();
  const e = await page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
  ok(e.version === 19 && !('greffes' in e.expedition) && !('greffesEtat' in e.expedition) && !('bocal' in e.phare), 'vieille partie : version 19, plus trace de greffe');
  ok(e.expedition.cargaison.echantillons === avant.cargaison.echantillons + 4 * ECHANTILLONS_PAR_GREFFE && e.expedition.cargaison.ferraille === avant.cargaison.ferraille, 'vieille partie : quatre greffes devenues douze échantillons, soute intacte');
  ok((e.ressources.echantillons || 0) === (avant.ressources.echantillons || 0) + ECHANTILLONS_PAR_GREFFE, 'vieille partie : la greffe du bocal aussi, en réserve');
  ok(e.expedition.prises.join() === '424242', 'vieille partie : l\'épave déjà payée ne repaie pas');
} catch (x) { ok(false, x.message.split('\n')[0]); }
ok(!erreurs.length, `console sans erreur ${erreurs.join(' | ')}`);
await navigateur.close();
serveur.close?.();
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
process.exit(echecs ? 1 : 0);
