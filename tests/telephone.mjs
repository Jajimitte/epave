// Écrans étroits : tout se lit et s'atteint au doigt (390 x 844). Rien ne dépasse à droite, rien
// n'est coupé en hauteur sans pouvoir défiler, aucune carte n'en recouvre une autre.
// Lancer : node tests/telephone.mjs [dossier de captures]
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const port = Number(process.env.EPAVE_PORT || 8160), dossier = process.argv[2];
await demarrerServeur(port);
const nav = await lancerNavigateur();
let rates = 0;
const ok = (c, t) => { console.log(`${c ? 'OK' : 'ÉCHEC'} ${t}`); if (!c) rates++; };
const page = await nav.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message));
await page.goto(`http://localhost:${port}/`);
await page.waitForFunction(() => window.EPAVE?.pret);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();

// Ce qui dépasse, et les cartes sœurs qui se recouvrent.
const defauts = (cartes) => page.evaluate((cartes) => {
  const r = [];
  const vus = [...document.querySelectorAll(cartes)].filter((e) => e.getClientRects().length);
  for (const e of vus) {
    const b = e.getBoundingClientRect();
    if (b.right > innerWidth + 1 || b.left < -1) r.push(`dépasse : ${e.className}`);
    if (e.scrollHeight > e.clientHeight + 3 && getComputedStyle(e).overflowY !== 'visible') r.push(`coupé : ${e.className} ${e.scrollHeight}/${e.clientHeight}`);
    for (const f of vus) if (e !== f && e.parentElement === f.parentElement) {
      const c = f.getBoundingClientRect();
      if (Math.min(b.right, c.right) - Math.max(b.left, c.left) > 2 && Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top) > 2) r.push(`recouvre : ${e.className} / ${f.className}`);
    }
  }
  return [vus.length, [...new Set(r)]];
}, cartes);
// Le dernier élément se laisse amener à l'écran.
const atteint = (sel) => page.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].filter((x) => x.getClientRects().length).at(-1); e.scrollIntoView({ block: 'end' }); const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight + 1 && b.height > 20; }, sel);
const photo = (n) => dossier && page.screenshot({ path: `${dossier}/telephone-${n}.png` });
const essai = async (nom, cartes) => {
  await page.waitForTimeout(700);
  const [n, d] = await defauts(cartes);
  ok(n > 0 && !d.length, `${nom} : ${n} cartes, rien de coupé ni de recouvert${d.length ? ' ' + d.slice(0, 4).join(' ; ') : ''}`);
  await photo(nom);
  ok(await atteint(cartes), `${nom} : on descend jusqu'au bout`);
};
const ecran = (e) => page.evaluate((e) => window.EPAVE.ecrans.afficher(e), e);

ok(await page.evaluate(() => getComputedStyle(document.querySelector('#ecran-phare'), '::before').backgroundImage.includes('asteroide') && !document.querySelector('#ecran-phare .tour').getClientRects().length), "accueil : l'astéroïde, plus le vieux phare");
await essai('accueil', '.station .module');
// Texte agrandi : les bâtiments ne montent pas sur la ligne du haut et rien n'est coupé.
const taille = async (nom) => { await page.locator('.phare-bas-secondaire .bouton-icone').first().click(); await page.getByRole('radio', { name: nom, exact: true }).click(); await page.locator('dialog[open] .bouton-fermer').click(); };
for (const t of ['grand', 'tresgrand']) {
  await taille(t === 'grand' ? 'Grande' : 'Très grande');
  await essai(`accueil-${t}`, '.station .module');
  ok(await page.evaluate(() => { const B = (e) => e.getBoundingClientRect(), h = [...document.querySelectorAll('.phare-haut button')].filter((b) => b.getClientRects().length).map(B); return [...document.querySelectorAll('.station .module')].filter((e) => e.getClientRects().length).map(B).every((m) => h.every((b) => m.top >= b.bottom - 1 || b.right <= m.left || b.left >= m.right)); }), `accueil-${t} : la ligne du haut reste libre`);
}
await taille('Normale');
await ecran('chantier');
ok(await page.evaluate(() => [...document.querySelectorAll('.ch-onglet')].every((b) => b.getBoundingClientRect().right <= document.querySelector('.ch-onglets').parentElement.getBoundingClientRect().right && b.scrollWidth <= b.clientWidth + 1)), 'chantier : les trois onglets tiennent dans la largeur');
for (const t of ['Modules', 'Armement', 'Vaisseaux']) { await page.getByRole('tab', { name: t }).click(); await essai(`chantier-${t.toLowerCase()}`, '.ch-module, .hv-carte, .ch-arme'); }
await ecran('preparation'); await essai('preparation', '.prep-bloc');
await ecran('atelier'); await essai('atelier', '.at-objet');
await ecran('baie'); await essai('baie', '.ba-carte');
await ecran('phare');
await page.evaluate(async () => (await import('./src/cartographie.js')).ouvrirCartographie({}));
await essai('cartographie', '.secteur-onglet, .secteur-detail, .secteur-bilan > div');
// Couché : l'accueil tient, chaque bouton se touche du doigt.
await page.evaluate(() => document.querySelector('dialog[open]')?.close());
await page.setViewportSize({ width: 844, height: 390 });
await essai('accueil-couche', '.station .module');
ok(await page.evaluate(() => [...document.querySelectorAll('#ecran-phare button')].filter((b) => b.getClientRects().length).every((b) => { const r = b.getBoundingClientRect(); return r.height >= 43.5 && r.bottom <= innerHeight + 1; })), 'accueil-couche : boutons de 44 px au moins, tous à l\'écran');
// Tablette : même règle, rien ne se chevauche.
await page.setViewportSize({ width: 1024, height: 768 });
await ecran('chantier'); await page.getByRole('tab', { name: 'Modules' }).click(); await essai('tablette-chantier', '.ch-module');
await ecran('preparation'); await essai('tablette-preparation', '.prep-bloc');
await ecran('atelier'); await essai('tablette-atelier', '.at-objet');
await ecran('baie'); await essai('tablette-baie', '.ba-carte');
ok(!erreurs.length, `aucune erreur ${erreurs.join(' ; ')}`);
await nav.close();
process.exit(rates ? 1 : 0);
