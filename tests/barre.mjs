// Le jeu sans la carte (2 janvier) : on part, on choisit sa route depuis le poste, on change de galaxie, on crève un
// gardien, on rentre. CAS=route|boss|indices|doigt (chacun une minute environ). EPAVE_THREE comme les autres.
import { demarrerServeur } from './serveur.mjs'; import { lancerNavigateur } from './navigateur.mjs';
const CAS = process.env.CAS || 'route', PORT = Number(process.env.EPAVE_PORT) || 8971 + ['route', 'boss', 'indices', 'doigt'].indexOf(CAS), D = process.env.CAP;
await demarrerServeur(PORT); const nav = await lancerNavigateur(), p = await (await nav.newContext({ sansCarte: true, ...(CAS === 'doigt' ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 960, height: 540 } }) })).newPage(), erreurs = []; let rate = 0;
p.on('pageerror', (e) => erreurs.push(e.stack.slice(0, 400)));
p.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_/.test(m.text())) erreurs.push(m.text().slice(0, 300)); });
await p.addInitScript(() => localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1100, vueEpave: 'visiere', combatEpave: 'direct' })));
const ok = (v, t) => { console.log(v ? 'ok' : 'KO', t); if (!v) rate++; }, E = (f, a) => p.evaluate(f, a), attendre = (ms) => p.waitForTimeout(ms);
const pret = () => p.waitForFunction(() => window.EPAVE.abordage.poste?.etat && document.querySelector('.ab-message').hidden, null, { timeout: 50000 }).catch((e) => { console.log('KO le poste ne vient pas', erreurs.join(' | ')); process.exit(1); });
const av = (s) => E((n) => { const P = window.EPAVE.abordage.poste; for (let i = 0; i < n && P?.etat && !P.dedans; i += 0.05) P.avancer(0.05); }, s);
const etat = () => E(() => { const s = window.EPAVE.abordage.poste.etat, x = window.EPAVE.partie.etat.expedition; return { etape: s.etape, dest: s.dest.map((c) => c.nom), dits: window.EPAVE.abordage.poste.dits.slice(-4), ecran: window.EPAVE.ecrans.actuel, a: x.abordage && { l: x.abordage.l, n: x.abordage.n, j: x.abordage.j, ob: x.abordage.ob, poi: x.abordage.poi }, graine: x.graine, profondeur: x.profondeur, signalFait: x.signalFait || null }; });
const photo = async (n) => { if (!D) return; await E(() => { for (let i = 0; i < 2; i++) window.EPAVE.abordage.poste?.dessiner(); }); await p.screenshot({ path: `${D}/barre-${n}.png` }); };
const clic = async (id) => { await attendre(300); const v = await E((i) => { const b = document.querySelector(i ? `dialog[open] [data-id=${i}]` : 'dialog[open] .bouton-principal'); b?.click(); return Boolean(b); }, id); await attendre(300); return v; };
const choisir = async (n) => { await E((k) => { const s = window.EPAVE.abordage.poste.etat; s.choix = k < 0 ? s.dest.length + k : k; }, n); await av(0.2); await p.keyboard.press('e'); await attendre(200); };
const arriver = async () => { await av(7); await attendre(1200); await pret(); await av(3); };
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.EPAVE?.pret, null, { timeout: 60000 }); await p.getByRole('button', { name: 'Nouvelle partie' }).click(); await attendre(300);
await E(() => window.EPAVE.partir()); await pret(); await attendre(1800); await av(3);
const d = await etat();
if (CAS === 'route') {
  ok(d.ecran === 'abordage' && d.etape === 'route' && d.a.l === 1, `on part droit aux commandes (${d.ecran}, ${d.etape})`);
  ok(d.dest.length >= 5 && d.dest.at(-1) === 'RENTRER À LA BASE', `où aller : ${d.dest.join(' · ')}`); await photo('depart'); ok(await E(() => window.EPAVE.abordage.poste.signal.chezNous), 'notre base est là, par la vitre');
  await p.keyboard.press('b'); await attendre(300); ok(await E(() => /Carburant/.test(document.querySelector('dialog[open]')?.innerText || '')), 'B ouvre le carnet de bord'); await p.keyboard.press('Escape'); await attendre(200);
  await choisir(0); await arriver(); const e = await etat(); ok(e.etape === 'epave' && !e.a.l && e.a.poi !== undefined, `le premier indice est une épave, et on y est (${e.etape})`);
  await p.keyboard.press('x'); await attendre(1800); await av(1); const r = await etat(); ok(r.etape === 'route' && r.dest[0].startsWith('RESTER'), `X : ailleurs, sans la carte (${r.dest[0]})`);
  await choisir(-2); ok(await clic('sauter') && await clic('confirmer'), 'le passage dit où il mène et ce qu\'il coûte'); await arriver(); const q = await etat(); ok(q.etape === 'passage' && q.a.j, `le passage est devant (${q.etape})`); await photo('passage');
  await av(1); await p.keyboard.press('e'); await av(45); await attendre(1500); await pret(); await attendre(1800); await av(3); const s = await etat(); ok(s.graine !== d.graine && s.profondeur === 2 && s.etape === 'route' && s.a.l === 1, `de l'autre côté, on choisit encore (profondeur ${s.profondeur})`);
  await choisir(-1); ok(await clic(), 'rentrer demande confirmation'); await av(7); await attendre(1500); ok(await E(() => window.EPAVE.ecrans.actuel === 'bilan' && !window.EPAVE.partie.etat.expedition), 'retour à la base : le bilan');
} else if (CAS === 'doigt') { // le même chemin, téléphone couché, sans toucher au clavier
  const vus = () => E(() => [...document.querySelectorAll('#doigt button, .poste-coin button, .poste-geste.on')].filter((b) => b.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((b) => { const r = b.getBoundingClientRect(); return { t: b.innerText.replace(/\s+/g, ' ').trim(), x: r.x + r.width / 2, y: r.y + r.height / 2, l: Math.round(r.width), h: Math.round(r.height), dedans: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; }));
  const toucher = async (re) => { const b = (await vus()).find((x) => re.test(x.t)); if (!b) { ok(false, `bouton ${re} (${(await vus()).map((x) => x.t).join(' · ')})`); return; } await p.touchscreen.tap(b.x, b.y); await attendre(300); };
  const v = await vus(); console.log(JSON.stringify(v)); ok(v.every((b) => b.l >= 44 && b.h >= 44 && b.dedans), 'chaque bouton fait 44 px et tient à l\'écran'); await photo('doigt-route');
  await toucher(/Carnet/); ok(await E(() => /Carburant/.test(document.querySelector('dialog[open]')?.innerText || '')), 'le carnet s\'ouvre au doigt'); await p.screenshot({ path: `${D || '/tmp'}/barre-doigt-carnet.png` }); await E(() => document.querySelector('dialog[open] .fenetre-fermer, dialog[open] [aria-label=Fermer]')?.click()); await attendre(200);
  await av(0.3); await toucher(/^Aller :/); await arriver(); ok((await etat()).etape === 'epave', `un doigt suffit pour partir (${(await etat()).etape})`); await photo('doigt-epave'); console.log((await vus()).map((x) => x.t).join(' · '));
  await toucher(/ailleurs/i); await attendre(1800); await av(1); ok((await etat()).etape === 'route', 'aller ailleurs au doigt'); await photo('doigt-ailleurs');
} else if (CAS === 'boss') {
  const i = await E(() => window.EPAVE.expedition.galaxie.pois.find((x) => x.type === 'nidmere').i); await E((k) => { const P = window.EPAVE.abordage.poste; P.etat.escales.unshift({ i: k, d: 9, nom: 'Nid-mère' }); }, i); await av(0.3); await choisir(0); await arriver(); const e = await etat();
  ok(e.etape === 'nid' && e.a.n === 2, `le nid-mère est devant (${e.etape}, ${JSON.stringify(e.a)})`); await photo('boss'); console.log(e.dits.join(' / '));
  await choisir(0); await av(20); await p.keyboard.press('e'); await attendre(300); await av(0.5); await photo('boss2');
  const r = await E(() => { const P = window.EPAVE.abordage.poste, N = P.signal.nid, Tr = P.tourelle, n0 = N.poches.length; for (const x of N.poches) x.pv = Math.min(x.pv, 2);
    for (let i = 0; i < 85 && P.etat?.tour && P.etat.etape === 'chasse'; i += 0.05) { P.etat.coque = 1; const cam = P.E.camera, c = N.poches.filter((x) => x.pv > 0 && cam.position.clone().sub(x.p).normalize().dot(x.n) > 0.2).sort((a, b) => a.p.distanceTo(cam.position) - b.p.distanceTo(cam.position))[0];
      if (c) { const u = c.p.clone().sub(cam.position).applyQuaternion(P.E.vaisseau.quaternion.clone().invert()); P.etat.tour.yaw = Math.atan2(-u.x, -u.z); P.etat.tour.tang = Math.atan2(u.y, Math.hypot(u.x, u.z)); } P.tenir('tir', Boolean(c) && !Tr.bloque && Tr.chaleur < 0.85); P.avancer(0.05); } P.tenir('tir', false); return [n0, N.reste, P.etat?.etape]; });
  ok(r[0] === 8 && r[1] === 0, `huit poches, toutes crevées (${r})`); await av(30); await attendre(800); await av(5); await attendre(2500); await av(3); const f = await etat(); ok(f.etape === 'route' && f.signalFait?.n, `le nid-mère est mort, la route est libre (${f.etape}, ${JSON.stringify(f.signalFait)})`);
  await choisir(-1); await clic(); await av(7); await attendre(1500); ok(await E(() => window.EPAVE.ecrans.actuel === 'bilan' && (window.EPAVE.partie.etat.ressources.noyaux || 0) >= 1), 'son noyau est à la base');
} else {
  const objs = await E(() => window.EPAVE.expedition.galaxie.pois.filter((x) => x.objectif && ['signal', 'survivant', 'debris', 'nid'].includes(x.type)).map((x) => ({ i: x.i, type: x.type }))); console.log(JSON.stringify(objs)); let lance = 0;
  for (const o of objs) { await E((k) => { const P = window.EPAVE.abordage.poste; P.etat.escales.unshift({ i: k, d: 9, nom: 'Un indice' }); }, o.i); await av(0.3); await choisir(0); await arriver(); const e = await etat(); ok(o.type === 'nid' ? e.a?.n === 1 : e.a?.ob > 0, `${o.type} : on y est (${e.etape}, ${JSON.stringify(e.a)})`); await photo(`indice-${o.type}`); console.log(e.dits.join(' / '));
    if (o.type === 'nid') { await p.keyboard.press('x'); await attendre(1800); await av(1); continue; }
    await p.keyboard.press('r'); await attendre(3200); await av(0.2); if (o.type === 'signal') { ok((await etat()).etape === 'suivre', 'R : des échos'); await E(() => { const P = window.EPAVE.abordage.poste; P.signal.sites.forEach((x) => P.etat.entendus.add(x.nom)); P.etat.morts = new Set(P.signal.sites.filter((x) => !x.vrai).map((x) => x.nom)); }); }
    await p.keyboard.press('p'); await av(34); ok(/Examiner/.test(await E(() => window.EPAVE.abordage.poste.etat.geste?.t || '')), `${o.type} : devant, on peut l'examiner`); await photo(`devant-${o.type}`); await p.keyboard.press('e'); await attendre(400); lance++; ok(await E(() => Boolean(document.querySelector('dialog[open]'))), `${o.type} : on l'examine`); await photo(`examen-${o.type}`);
    await clic(); await attendre(400); await clic(); await attendre(900); await av(3); const f = await etat(); ok(f.etape === 'route', `${o.type} : trouvé, la route est libre (${f.etape})`); await attendre(1500); await av(1); }
  ok(lance > 0 || objs.length === 0, `${lance} indices examinés`);
}
ok(!erreurs.length, `aucune erreur ${erreurs.join(' | ')}`); await nav.close(); process.exit(rate ? 1 : 0);
