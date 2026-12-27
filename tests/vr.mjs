// Essai de Vasko (Labo : une greffe gardée) et de Rhéa (Baie : l'escorte) : node tests/vr.mjs
// [dossier]. Port 8814. 1. Règles pures ; 2. sauvetage, Labo, choix au retour, greffe à bord au
// départ suivant, perdue à la chute ; 3. escorte à la Baie. Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { phareDepart, validerPhare, proposerGreffes, garderGreffe, sortirGreffe, bocal } from '../src/phareVivant.js';
import { estimation, envoyer, resultat, validerBaie, baieDepart, recruter } from '../src/baieEtat.js';
import { SURVIVANTS } from '../data/survivants.js';
import { SECTEURS } from '../data/secteurs.js';
import { GREFFES } from '../data/greffes.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8814, ADRESSE = `http://localhost:${PORT}/`;
let echecs = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
const [A, B, C] = GREFFES.map((g) => g.id);

// --- 1. Règles --------------------------------------------------------------------------------
{
  const objectifs = new Set(SECTEURS.flatMap((S) => [...S.galaxies, S.repaire, ...S.secrets]).filter(Boolean).flatMap((l) => (l.objectifs || []).map((o) => o.id)));
  ok(SURVIVANTS.every((s) => objectifs.has(s.objectif)), 'règles : chaque survivant est caché derrière un vrai objectif');
  const e = { phare: phareDepart(), ressources: {}, expeditions: 1 };
  ok(!proposerGreffes(e, [A, B]) && !bocal(e).offre.length, 'règles : sans Vasko, rien n\'est gardé');
  e.phare.survivants.vasko = 'installe';
  ok(proposerGreffes(e, [A, B, 'faux']) && bocal(e).offre.join() === [A, B].join(), 'règles : avec Vasko, les greffes rapportées sont proposées');
  ok(!garderGreffe(e, C).ok && garderGreffe(e, A).ok && garderGreffe(e, B).ok && bocal(e).garde === B, 'règles : une seule gardée, on peut changer d\'avis');
  ok(JSON.stringify(validerPhare(JSON.parse(JSON.stringify(e.phare)))) === JSON.stringify(e.phare), 'règles : bocal relu à l\'identique');
  ok(sortirGreffe(e) === B && sortirGreffe(e) === null, 'règles : la greffe ne part qu\'une fois');
  const v = validerPhare({ bocal: { offre: ['<b>', A, A], garde: B, vu: 'oui' } }).bocal;
  ok(v.offre.join() === A && v.garde === null && v.vu === false && validerPhare({}).bocal.offre.length === 0, 'règles : bocal abîmé ou absent remis au propre');

  const b = { baie: baieDepart(42), phare: phareDepart(), ressources: {}, consommables: {}, secteurs: {}, profondeurs: { record: 5 }, profondeurMax: 5 };
  recruter(b, 0);
  const r = b.baie.recrues[0], q = { profondeur: 1, duree: '8h', objet: null };
  const s0 = estimation(r, q, 0), s1 = estimation(r, { ...q, escorte: true }, 0);
  ok(Math.abs(s1.risque - s0.risque * 0.6) < 1e-9 && s1.butin.ferraille > s0.butin.ferraille, `règles : escorte, risque ${Math.round(s0.risque * 100)} % puis ${Math.round(s1.risque * 100)} %, plus de butin`);
  let avant = 0, apres = 0;
  for (let g = 1; g <= 400; g++) {
    const s = { ...q, graine: g, departLe: 0, rappelLe: null };
    avant += resultat(r, s).blessure; apres += resultat(r, { ...s, escorte: true }).blessure;
  }
  ok(apres < avant * 0.8, `règles : 400 sorties, ${avant} blessures sans Rhéa, ${apres} avec`);
  b.phare.survivants.rhea = 'installe';
  ok(envoyer(b, r.id, q, 1000, 7).ok && r.sortie.escorte === true && validerBaie(b.baie).recrues[0].sortie.escorte === true, 'règles : l\'escorte est écrite dans la sortie et relue');
  delete r.sortie.escorte;
  ok(!('escorte' in validerBaie(b.baie).recrues[0].sortie), 'règles : une sortie d\'avant reste sans escorte');
}

const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
const ctx = await navigateur.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2 });
await ctx.addInitScript(() => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1800 })); } });
const page = await ctx.newPage();
const erreurs = [];
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GL Driver Message|GPU stall/.test(m.text())) erreurs.push(m.text()); });
page.on('pageerror', (e) => erreurs.push(e.message));
await page.goto(ADRESSE);
await page.waitForFunction(() => window.EPAVE?.pret);
const etat = () => page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
const modifier = (fn, a) => page.evaluate(({ f, a }) => { window.EPAVE.partie.modifier((e) => (0, eval)(f)(e, a)); window.EPAVE.partie.sauverMaintenant(); }, { f: fn.toString(), a });
const recharger = async () => { await page.evaluate(() => window.EPAVE.partie.sauverMaintenant()); await page.reload(); await page.waitForFunction(() => window.EPAVE?.pret); await page.getByRole('button', { name: 'Continuer' }).click(); };
const fermer = async () => { for (let k = 0; k < 8 && await page.locator('dialog[open]').count(); k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); } };
const voler = () => page.waitForFunction(() => window.EPAVE.expedition.pret && window.EPAVE.ecrans.actuel === 'expedition', null, { timeout: 120000 });
const partir = async () => { await page.evaluate(() => window.EPAVE.partir()); await voler(); await page.waitForTimeout(300); };
// La base en 3D : toucher un bâtiment ouvre son panneau ; « Entrer » mène à la salle (le Labo n'en a pas).
const entrer = async (id) => { await page.locator(`.module[data-id="${id}"]`).click(); if (id !== 'labo') await page.locator('.base-entrer').click(); await page.waitForTimeout(300); };
const photo = (n) => page.screenshot({ path: `${dossier}/${n}.png` });

// --- 2. Vasko ------------------------------------------------------------------------------------
try {
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForTimeout(500);
  await fermer();
  await entrer('labo');
  ok(/[Gg]reffeur défroqué/.test(await page.locator('.base-panneau').textContent()), 'Labo fermé : il dit qui il attend et où chercher');
  await fermer();
  await modifier((e) => { e.secteurs.objectifs.push('s3c-survivant', 's4b-survivant'); });
  await recharger();
  await page.waitForSelector('dialog.fenetre-sauvetage[open]');
  await page.waitForTimeout(400);
  await photo('vr-1-sauvetage');
  await page.locator('dialog[open]').getByRole('button', { name: 'Les installer au Phare' }).click();
  let e = await etat();
  ok(e.phare.survivants.vasko === 'installe' && e.phare.survivants.rhea === 'installe', 'sauvetage : Vasko et Rhéa installés');
  await page.waitForTimeout(700);
  ok(/Vasko · Greffe gardée/.test(await page.locator('.module[data-id="labo"]').textContent()), 'Labo en service : « Vasko · Greffe gardée »');
  await photo('vr-2-phare');
  await entrer('labo');
  ok(/bocal est vide/.test(await page.locator('.base-panneau [data-service="greffon"]').textContent()), 'Labo : bocal vide au début');
  await fermer();

  await partir();
  await modifier((e, l) => { e.expedition.greffes = l; }, [A, B, C]);
  await page.getByRole('button', { name: 'Rentrer au Phare' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Rentrer au Phare' }).click();
  await page.waitForFunction(() => !window.EPAVE.partie.etat.expedition, null, { timeout: 20000 });
  await page.waitForFunction(() => window.EPAVE.ecrans.actuel === 'bilan');
  ok(/Greffes rapportées \(3\)/.test(await page.locator('#ecran-bilan').textContent()), 'bilan : « Greffes rapportées », plus « perdues »');
  await page.locator('#ecran-bilan').getByRole('button', { name: 'Retour au Phare' }).click();
  await page.waitForSelector('dialog.fenetre-bocal[open]', { timeout: 15000 });
  await page.waitForTimeout(400);
  await photo('vr-3-bocal');
  ok(await page.locator('dialog.fenetre-bocal [data-greffe]').count() === 3, 'retour : Vasko propose les trois greffes');
  await page.locator(`dialog.fenetre-bocal [data-greffe="${B}"]`).click();
  await page.waitForTimeout(700);
  e = await etat();
  ok(e.phare.bocal.garde === B && !(await page.locator('dialog.fenetre-bocal[open]').count()), 'retour : une greffe gardée, la fenêtre se ferme');
  await recharger();
  await page.waitForTimeout(1200);
  ok(!(await page.locator('dialog.fenetre-bocal[open]').count()) && (await etat()).phare.bocal.garde === B, 'rechargement : toujours gardée, pas redemandée');
  await fermer();
  await entrer('labo');
  await page.waitForTimeout(400);
  await photo('vr-4-labo');
  await page.locator(`.base-panneau [data-greffe="${A}"]`).click();
  await page.waitForTimeout(200);
  ok((await etat()).phare.bocal.garde === A && /Gardée/.test(await page.locator(`.base-panneau [data-greffe="${A}"]`).textContent()), 'Labo : on peut changer d\'avis');
  await fermer();
  await partir();
  e = await etat();
  ok(e.expedition.greffes.join() === A && e.phare.bocal.garde === null && await page.locator(`.greffes-case[data-id="${A}"]`).count() === 1, 'départ suivant : la greffe est à bord, le bocal est vide');
  await photo('vr-5-depart');
  await page.evaluate(() => { const c = window.EPAVE.expedition.combat; c.essai.invulnerable = 0; c.essai.blesser(99999); });
  await page.waitForSelector('.combat-chute.visible', { timeout: 20000 });
  await page.waitForTimeout(700);
  await page.locator('.combat-chute').getByRole('button', { name: 'Retour au Phare' }).click();
  await page.waitForFunction(() => !window.EPAVE.partie.etat.expedition, null, { timeout: 30000 }).catch(() => {});
  e = await etat();
  ok(!e.expedition && !e.phare.bocal.offre.length, 'chute : la greffe est perdue, rien n\'est proposé');
} catch (x) { ok(false, `Vasko : ${x.message.split('\n')[0]}`); }

// --- 3. Rhéa ---------------------------------------------------------------------------------------
try {
  await modifier((e) => { e.expedition = null; e.modules.baie = { ...(e.modules.baie || {}), construit: true }; });
  await recharger(); await page.waitForTimeout(800); await fermer();
  await entrer('baie');
  await page.waitForFunction(() => window.EPAVE.ecrans.actuel === 'baie');
  await page.getByRole('button', { name: 'Recruter' }).first().click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Engager' }).first().click();
  await page.waitForTimeout(600); await fermer();
  ok(await page.locator('.ba-escorte').isVisible(), 'Baie : « Rhéa escorte les sorties »');
  await photo('vr-6-baie');
  await page.getByRole('button', { name: /^Envoyer/ }).click();
  await page.waitForTimeout(300);
  ok((await etat()).baie.recrues[0].sortie?.escorte === true, 'Baie : la sortie part avec Rhéa');
} catch (x) { ok(false, `Rhéa : ${x.message.split('\n')[0]}`); await photo('vr-erreur'); }
ok(!erreurs.length, `console sans erreur ${erreurs.join(' | ')}`);
await navigateur.close();
serveur.close?.();
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
process.exit(echecs ? 1 : 0);
