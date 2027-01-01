// Les essais au doigt, téléphone couché (844 x 390) : manche, regard, tir en suivant, réserve, invites ;
// et sur PC, aucune commande tactile. Lancer : node tests/tactile.mjs [dossier de captures]
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const port = Number(process.env.EPAVE_PORT || 8170), dossier = process.argv[2];
await demarrerServeur(port);
const nav = await lancerNavigateur();
let rates = 0;
const ok = (c, t) => { console.log(`${c ? 'OK' : 'ÉCHEC'} ${t}`); if (!c) rates++; };
const erreurs = [];
async function ouvrir(essai, o) {
  const p = await nav.newPage(o); p.on('pageerror', (e) => erreurs.push(e.message)); p.setDefaultTimeout(60000);
  await p.goto(`http://localhost:${port}/?essai=${essai}`); await p.waitForSelector('#essai .choix button');
  const cdp = await p.context().newCDPSession(p), points = new Map();
  const envoyer = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...points].map(([id, [x, y]]) => ({ id, x, y })) });
  return { p,
    poser: (id, x, y) => { points.set(id, [x, y]); return envoyer('touchStart'); },
    glisser: async (id, x, y) => { const [a, b] = points.get(id); for (let i = 1; i <= 5; i++) { points.set(id, [a + (x - a) * i / 5, b + (y - b) * i / 5]); await envoyer('touchMove'); } },
    lever: (id) => { points.delete(id); return envoyer(points.size ? 'touchMove' : 'touchEnd').then(() => (points.size ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [...points].map(([i, [x, y]]) => ({ id: i, x, y })) }) : 0)); },
    bouton: async (nom) => { const b = await p.locator('#doigt button:visible', { hasText: nom }).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; } };
}
const mobile = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
const partir = async (p, mode = 'direct') => { await p.locator(`[data-mode=${mode}]`).tap(); await p.waitForFunction(() => document.querySelector('#essai .porte').hidden, null, { timeout: 120000 }); await p.waitForSelector('#doigt:not([hidden])'); await p.waitForTimeout(1500); };
const chevauchent = (p) => p.evaluate(() => {
  const dans = (q) => { const r = []; const voir = (n) => { for (const e of n.querySelectorAll('*')) { if (e.shadowRoot) voir(e.shadowRoot); if (e.matches(q)) r.push(e); } }; voir(document); return r; };
  const l = dans('#doigt button, #doigt .manche, #bUse.on, #map, #poche span, .poste-geste.on, #radio.on').filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0'), r = [];
  for (let i = 0; i < l.length; i++) { const a = l[i].getBoundingClientRect(); if (a.right > innerWidth + 1 || a.bottom > innerHeight + 1) r.push(`dehors ${l[i].textContent}`); if (l[i].matches('button,span') && (a.width < 43.5 || a.height < 43.5)) r.push(`petit ${l[i].textContent} ${a.width}x${a.height}`);
    for (let j = 0; j < i; j++) { const b = l[j].getBoundingClientRect(); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) r.push(`${l[i].id || l[i].textContent} / ${l[j].id || l[j].textContent}`); } }
  return r;
});

{ // --- L'épave ---
  const { p, poser, glisser, lever, bouton } = await ouvrir('combat', mobile);
  ok(/Pouce gauche/.test(await p.locator('.touches').textContent()), 'accueil : les gestes, pas les touches du clavier');
  await partir(p);
  const S = () => p.evaluate(() => { const s = ESSAI.visiere.essai.S; return { x: s.pos.x, z: s.pos.z, yaw: s.yaw, tang: s.tang }; });
  const a = await S(); await poser(1, 120, 300); await glisser(1, 120, 250); await p.waitForTimeout(2500); const b = await S();
  ok(Math.hypot(b.x - a.x, b.z - a.z) > 0.5, `manche : on avance (${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} m)`);
  await poser(2, 560, 200); await glisser(2, 480, 190); await p.waitForTimeout(300); const c = await S();
  ok(Math.abs(c.yaw - b.yaw) > 0.1, 'les deux pouces à la fois : on tourne en marchant');
  await lever(2); await lever(1); await p.waitForTimeout(1200); const d = await S(); await p.waitForTimeout(1200); const e = await S();
  ok(Math.hypot(e.x - d.x, e.z - d.z) < 0.15, 'pouce levé : on s\'arrête');
  const balles = () => p.evaluate(() => Number(ESSAI.visiere.essai.racine.querySelector('#chg b').textContent));
  const n0 = await balles(); await poser(3, 460, 180); await lever(3); await p.waitForTimeout(600); ok(await balles() === n0, 'toucher l\'image ne tire pas');
  const [tx, ty] = await bouton('Tirer'), y0 = (await S()).yaw; await poser(4, tx, ty); await glisser(4, tx - 70, ty); await p.waitForTimeout(900); await lever(4); await p.waitForTimeout(500);
  const n1 = await balles(); ok(n1 < n0, `« Tirer » : le coup part (${n0} -> ${n1})`); ok(Math.abs((await S()).yaw - y0) > 0.1, 'le doigt resté sur « Tirer » suit la cible');
  const lampe = () => p.evaluate(() => ESSAI.visiere.essai.S.lamp), l0 = await lampe();
  if (await p.locator('#doigt button:visible', { hasText: 'Lampe' }).count()) { const [x, y] = await bouton('Lampe'); await poser(5, x, y); await lever(5); await p.waitForTimeout(500); ok(await lampe() !== l0, 'lampe'); }
  const ch = await chevauchent(p); ok(!ch.length, `rien ne se chevauche, cibles de 44 px ${ch.join(' ; ')}`);
  if (dossier) await p.screenshot({ path: `${dossier}/tactile-epave.png` });
  const relever = await p.evaluate(() => { const v = ESSAI.visiere.essai, r = v.racine;
    const [x, z] = v.N.zones[v.S.zone].cases[0]; v.regarder(x, z, 1); v.scan(); const q = r.querySelector('#scanp'), b = q.getBoundingClientRect(), l = [...q.children].map((e) => e.getBoundingClientRect());
    const petits = [...r.querySelectorAll('#hud *')].filter((e) => [...e.childNodes].some((k) => k.nodeType === 3 && k.textContent.trim()) && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 15.9).map((e) => e.textContent.slice(0, 20));
    return { n: l.length, coupe: l.some((e) => e.bottom > b.bottom + 1), boutons: [...document.querySelectorAll('#doigt button')].some((o) => { const c = o.getBoundingClientRect(); return c.width && l.some((e) => e.right > c.left && e.bottom > c.top && e.left < c.right && e.top < c.bottom); }), petits }; });
  ok(relever.n > 0 && !relever.coupe && !relever.boutons, `écouter : ${relever.n} ligne(s) entières, hors des boutons`); ok(!relever.petits.length, `textes de 16 px au moins ${relever.petits.join(' ; ')}`);
  await p.evaluate(() => document.exitFullscreen?.().catch(() => {})); await p.waitForTimeout(500);
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500); ok(await p.locator('#doigt .tourne').isVisible(), 'téléphone debout : on demande de le tourner');
  await p.close();
}
{ // --- Le poste ---
  const { p, poser, glisser, lever, bouton } = await ouvrir('cockpit', mobile); await partir(p);
  const e = () => p.evaluate(() => { const s = ESSAI.etat; return { tete: s.tete[0], assis: s.assis, z: s.z, x: s.x, dest: s.dest?.length, choix: s.choix, auto: Boolean(s.auto), geste: s.geste?.t || '', delai: s.delai }; });
  await p.waitForTimeout(1500); const a = await e(); await poser(1, 500, 150); await glisser(1, 430, 150); await lever(1); ok(Math.abs((await e()).tete - a.tete) > 0.05, 'assis : glisser tourne la tête');
  const ch = await chevauchent(p); ok(!ch.length, `rien ne se chevauche ${ch.join(' ; ')}`); if (dossier) await p.screenshot({ path: `${dossier}/tactile-poste.png` });
  await p.waitForSelector('.poste-geste.on', { timeout: 30000 });
  const [gx, gy] = await p.evaluate(() => { const r = document.querySelector('.poste-geste').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }), d0 = (await e()).delai;
  await poser(2, gx, gy); await lever(2); await p.waitForTimeout(600); ok((await e()).delai > d0, 'l\'invite « Scanner » se touche');
  await p.waitForFunction(() => ESSAI.etat.dest?.length > 1, null, { timeout: 60000 }); const c0 = (await e()).choix, [cx, cy] = await bouton('Autre cap'); await poser(3, cx, cy); await lever(3); await p.waitForTimeout(300); ok((await e()).choix !== c0, '« Autre cap » : la destination change');
  ok(await p.evaluate(() => !document.pointerLockElement), 'le doigt ne capture jamais la souris');
  ok(!/Touche [A-Z]|Z S|Clic/.test(await p.evaluate(() => document.querySelector('.poste-bord').innerText)), 'aucune touche de clavier à l\'écran');
  ok(await p.evaluate(() => { const a = document.querySelector('.poste-parole').getBoundingClientRect(); return [...document.querySelectorAll('#doigt button')].every((b) => { const r = b.getBoundingClientRect(); return !r.width || r.left >= a.right || r.bottom <= a.top; }); }), 'les paroles ne passent pas sous les boutons');
  if (dossier) await p.screenshot({ path: `${dossier}/tactile-poste-choix.png` });
  const [lx, ly] = await bouton('Se lever'); await poser(4, lx, ly); await lever(4); await p.waitForFunction(() => !ESSAI.etat.assis && ESSAI.etat.siege < 0.02); await p.waitForTimeout(400); const z0 = await e();
  ok(await p.locator('#doigt .manche').isVisible(), 'debout : le manche apparaît'); await poser(5, 120, 300); await glisser(5, 120, 350); await p.waitForTimeout(2500); await lever(5); const z1 = await e();
  ok(Math.hypot(z1.z - z0.z, z1.x - z0.x) > 0.3, 'debout : on marche au manche'); if (dossier) await p.screenshot({ path: `${dossier}/tactile-debout.png` });
  // Le trajet entier, rien qu'en touchant l'invite : s'asseoir, partir, accoster, entrer dans l'épave.
  const av = (t) => p.evaluate((n) => ESSAI.avancer(n), t), placer = (x, z, a) => p.evaluate(([px, pz, r]) => Object.assign(ESSAI.etat, { x: px, z: pz, regard: [r, 0] }), [x, z, a]);
  const inviter = async (mot) => { await av(0.3); await p.waitForFunction((m) => { const g = document.querySelector('.poste-geste'); return g.classList.contains('on') && new RegExp(m).test(g.textContent); }, mot, { timeout: 20000 }).catch(() => {});
    const r = await p.evaluate(() => { const q = document.querySelector('.poste-geste'), b = q.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, q.textContent]; }); await poser(8, r[0], r[1]); await lever(8); await p.waitForTimeout(200); return r[2]; };
  await placer(0, 2.2, 0); await inviter('asseoir'); await av(3); ok((await e()).assis, 'toucher l\'invite : assis aux commandes');
  for (let i = 0; i < 4 && !/PAVE/.test(await p.evaluate(() => document.querySelector('.poste-geste').textContent)); i++) { const [x, y] = await bouton('Autre cap'); await poser(7, x, y); await lever(7); await av(0.3); await p.waitForTimeout(300); }
  await inviter('PAVE'); ok((await e()).auto, 'toucher « Aller » : le vaisseau part'); for (let i = 0; i < 12 && !await p.evaluate(() => ESSAI.etat.amarre); i++) await av(10); // il accoste tout seul
  ok(await p.evaluate(() => Boolean(ESSAI.etat.amarre)), 'accosté');
  await inviter('lever'); await av(3); ok(!(await e()).assis, 'debout'); await placer(5.2, 8, -Math.PI / 2); const dit = await inviter('.'); ok(/vide/.test(dit), `au sas : « ${dit} »`);
  // Le collier est tordu : on traverse le vide, au manche.
  ok(await p.waitForFunction(() => ESSAI.etat.vide && ESSAI.etat.etape === 'vide', null, { timeout: 30000 }).then(() => true, () => false), 'par le sas, dans le vide'); await p.waitForTimeout(1200);
  const v = () => p.evaluate(() => ESSAI.etat.vide.p.toArray()), v0 = await v(); ok(await p.locator('#doigt button:visible').count() >= 4, 'dans le vide : monter, descendre, plus vite, écouter'); const c2 = await chevauchent(p); ok(!c2.length, `rien ne se chevauche ${c2.join(' ; ')}`); if (dossier) await p.screenshot({ path: `${dossier}/tactile-vide.png` });
  await poser(9, 120, 300); await glisser(9, 120, 250); await p.waitForTimeout(3000); await lever(9); const v1 = await v(); ok(Math.hypot(...v1.map((x, i) => x - v0[i])) > 0.5, 'on avance au manche');
  await p.evaluate(() => { const q = ESSAI.E.quai, w = ESSAI.etat.vide; w.p.copy(q.porte).addScaledVector(q.normale, 1.5); w.v.set(0, 0, 0); }); await inviter('.'); ok(await p.waitForFunction(() => ESSAI.dedans, null, { timeout: 90000 }).then(() => true, () => false), 'par la porte, dans l\'épave');
  await p.waitForTimeout(2500); ok(await p.locator('#doigt button:visible', { hasText: 'Tirer' }).count() === 1, 'dans l\'épave : « Tirer » est là'); const o = () => p.evaluate(() => { const q = ESSAI.visiere.essai.S.pos; return [q.x, q.z]; }), a0 = await o(); await poser(9, 120, 300); await glisser(9, 120, 250); await p.waitForTimeout(2500); await lever(9); const a1 = await o(); ok(Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) > 0.3, 'on y marche'); await p.evaluate(() => { const r = ESSAI.visiere.essai.racine, q = r.querySelector('#radio'), b = r.querySelector('#bUse'); q.classList.add('on'); q.querySelector('.txt').textContent = 'Le chauffage a lâché le premier. Le reste a suivi, pièce après pièce, et personne ne l\'a écrit.'; b.textContent = 'Électrifier le sol'; b.classList.add('on'); });
  const c3 = await chevauchent(p); ok(!c3.length, `radio et invite côte à côte ${c3.join(' ; ')}`); if (dossier) await p.screenshot({ path: `${dossier}/tactile-dedans.png` }); await p.close();
}
{ // --- Sur PC, rien de tout cela ---
  const p = await nav.newPage({ viewport: { width: 1366, height: 768 } }); await p.goto(`http://localhost:${port}/?essai=combat`); await p.waitForSelector('#essai .choix button');
  ok(await p.evaluate(() => !document.querySelector('#doigt') && /Clic/.test(document.querySelector('.touches').textContent)), 'PC : clavier et souris, aucune commande tactile');
}
ok(!erreurs.length, `aucune erreur ${erreurs.join(' ; ')}`);
await nav.close(); process.exit(rates ? 1 : 0);
