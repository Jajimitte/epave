// Changer de galaxie aux commandes (src/cockpitPassage.js).
// node tests/passage.mjs [dossier des images] [partie] ; 0 : depuis la carte jusque dans l'autre galaxie ; 1 : les trois passages (LISTE=faille,porte).
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
const dossier = process.argv[2] || 'captures', PARTIE = Number(process.argv[3]) || 0, PORT = (Number(process.env.EPAVE_PORT) || 8898) + PARTIE; mkdirSync(dossier, { recursive: true });
await demarrerServeur(PORT); const nav = await lancerNavigateur(), p = await (await nav.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: Number(process.env.ECHELLE) || 1 })).newPage(), erreurs = [];
let echecs = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
const bruit = (t) => /fonts\.|GL Driver|GPU stall|software WebGL|ERR_|KHR_parallel/.test(t);
p.on('console', (m) => { if ((['error', 'warning'].includes(m.type()) || /^Visière/.test(m.text())) && !bruit(m.text())) erreurs.push(m.text().slice(0, 600)); }); p.on('pageerror', (e) => erreurs.push(e.stack));
await p.addInitScript(() => { if (!localStorage.getItem('epave.options')) localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1100, vueEpave: 'visiere', combatEpave: 'direct' })); });
const E = (f, a) => p.evaluate(f, a), photo = async (n) => { await E(() => { for (let i = 0; i < 2; i++) EPAVE.abordage.poste?.dessiner(); }); await p.screenshot({ path: `${dossier}/passage-${n}.png` }); };
const PRET = () => EPAVE.abordage.poste?.etat && document.querySelector('.ab-message').hidden, etat = (k) => E((n) => EPAVE.abordage.poste?.etat?.[n], k), attendre = (ms) => p.waitForTimeout(ms);
const av = (s) => E((n) => { const P = EPAVE.abordage.poste; for (let i = 0; i < n && P?.etat; i += 0.05) P.avancer(0.05); }, s);
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.EPAVE?.pret, null, { timeout: 60000 }); await p.getByRole('button', { name: 'Nouvelle partie' }).click(); await E(() => EPAVE.partir(1063)); await p.waitForFunction(() => EPAVE.expedition.pret, null, { timeout: 60000 });
if (PARTIE === 0) {
  const s = await E(() => { const x = EPAVE.expedition, e = x.etat.sorties[0]; EPAVE.partie.modifier((q) => { q.expedition.carburant = 9; q.expedition.cargaison.donnees = 9; }); x.teleporter(e.x + 150, e.y); x.combat.essai.vider?.(); return { i: e.i, type: e.type, graine: EPAVE.partie.etat.expedition.graine, vers: e.destination.graine }; }); await attendre(700);
  const c = await E((i) => { const x = EPAVE.expedition, e = x.etat.sorties[i]; return x.versEcran(e.x, e.y); }, s.i); await p.mouse.click(c.x, c.y);
  await p.locator('dialog[open] button[data-id="sauter"]').click({ timeout: 20000 }); await p.locator('dialog[open] button[data-id="piloter"]').click(); await p.waitForFunction(PRET, null, { timeout: 100000 });
  ok(await etat('etape') === 'passage' && await E(() => EPAVE.abordage.poste.signal.passage.type) === s.type, `aux commandes, devant : ${s.type}`); await av(0.6); ok(await p.locator('.poste-coin button:visible').count() === 1 && await E(() => EPAVE.abordage.poste.etat.dest.length === 1), 'les boutons de bord sont là'); await photo('0-devant');
  ok(await E(() => EPAVE.partie.etat.expedition.graine) === s.graine, 'rien n\'est payé tant qu\'on n\'est pas passé');
  await E(() => EPAVE.partie.sauverMaintenant()); await p.reload(); await p.waitForFunction(() => window.EPAVE?.pret); await p.getByRole('button', { name: /^Continuer/ }).click(); await p.waitForFunction(PRET, null, { timeout: 100000 }); ok(await etat('etape') === 'passage', 'recharger la page : toujours devant');
  const f0 = await E(() => EPAVE.partie.etat.expedition.carburant); await p.keyboard.press('p'); await av(3); ok(await etat('etape') === 'manoeuvre', 'P : il y va tout seul'); await av(30); await p.waitForFunction((g) => EPAVE.partie.etat.expedition.graine === g, s.vers, { timeout: 60000 }).catch(() => {});
  const fin = await E(() => { const x = EPAVE.partie.etat.expedition; return { g: x.graine, c: x.carburant, d: x.cargaison.donnees, ab: x.abordage, f: x.signalFait }; }); ok(fin.g === s.vers, 'de l\'autre côté : la galaxie a changé'); ok(fin.c < f0 || fin.d < 9, `le saut est payé une fois (carburant ${f0} -> ${fin.c}, données ${fin.d})`); ok(!fin.ab && !fin.f, 'rien ne reste en suspens'); await attendre(4000); ok(await E(() => EPAVE.expedition.pret), 'la carte est prête'); await p.screenshot({ path: `${dossier}/passage-1-arrivee.png` });
} else for (const type of (process.env.LISTE || 'troudenoir,faille,porte').split(',')) {
  await E((j) => { const x = EPAVE.partie.etat.expedition; x.abordage = { graine: 777000 + j, poi: 0, butin: {}, blesses: '', precedente: -1, poste: 1, j }; x.epaves ||= {}; EPAVE.partie.sauverMaintenant(); }, ['troudenoir', 'faille', 'porte'].indexOf(type) + 1); await p.reload(); await p.waitForFunction(() => window.EPAVE?.pret); await p.getByRole('button', { name: /^Continuer/ }).click(); await p.waitForFunction(PRET, null, { timeout: 100000 });
  await av(1); ok(await E(() => EPAVE.abordage.poste.signal.passage?.type) === type, type); await photo(`${type}-0`);
  await E(() => { const P = EPAVE.abordage.poste, s = P.etat, G = P.signal.passage; s.p.copy(G.pos).addScaledVector(G.normale, G.D.happe + G.r + 90); const u = G.pos.clone().sub(s.p); s.yaw = Math.atan2(-u.x, -u.z); s.tang = Math.atan2(u.y, Math.hypot(u.x, u.z)); s.visee = [s.yaw, s.tang]; }); await av(0.5); await photo(`${type}-1`);
  await E(() => EPAVE.abordage.poste.agir()); await av(3.6); await photo(`${type}-2`); await E(() => { EPAVE.abordage.poste.arreter(); });
}
ok(!erreurs.length, `aucune erreur ${erreurs.slice(0, 3).join(' | ')}`); await nav.close(); process.exit(echecs ? 1 : 0);
