// Vaisseaux habités : règles (dialogues, échanges, galaxies), puis une vraie visite dans la visière et une
// autre en vue en coupe, et ce que ça change à la base. node tests/habite.mjs [regles|visite|coupe|suite|vol|rescape]
// RANG=0..4 : un équipage ; RANG=90 : la première station (visite, atelier, sauvegarde).
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
const partie1 = process.argv[2];
let ko = 0, avantStations = null; const ok = (c, t) => { console.log(`${c ? 'ok ' : 'KO '} ${t}`); if (!c) ko++; };
const { EQUIPAGES, STATIONS, STATION, habiteDe, GENS, COUS } = await import('../data/equipages.js');

if (!partie1 || partie1 === 'regles') {
  const { genererGalaxie } = await import('../src/galaxie.js');
  for (const [id, G] of Object.entries(GENS)) {
    const vus = new Set(), file = [G.debut, G.retour, ...Object.values(G.liens || {}), ...(G.n.cantine ? ['cantine'] : [])]; let mauvais = 0;
    while (file.length) { const n = file.pop(); if (vus.has(n)) continue; vus.add(n); if (!G.n[n]) { mauvais++; continue; } for (const c of G.n[n].choix) { if (c.vers) file.push(c.vers); if (!c.t) mauvais++; } }
    ok(!mauvais && Object.keys(G.n).every((n) => vus.has(n)), `${G.nom} : chaque réplique existe et s'atteint`);
    ok(G.machine || COUS[id] || (COUS[G.allure?.tete] && COUS[G.allure.corps]), `${G.nom} : a son modèle`);
    ok(Object.values(G.n).every((n) => n.texte.length < 330 && n.choix.filter((c) => !c.siLien && !c.aRendre).length <= 5 && n.choix.filter((c) => !c.siLien?.endsWith?.(':trouve')).length <= 8), `${G.nom} : textes courts`);
  }
  ok(Object.keys(GENS).slice(0, 12).join() === 'seraphin,basile,nour,ade,tomas,lise,corvin,mirek,intendant,yse,oriane,anselme', 'les anciens gardent leur rang : les rencontres déjà faites ne se mélangent pas');
  for (const E of EQUIPAGES) {
    const ids = E.salles.flatMap((s) => s.gens).flatMap((g) => Object.values(GENS[g].n).flatMap((n) => n.choix.map((c) => [g, c.id]))).filter((x) => x[1]), par = new Map(); let partage = 0;
    for (const [g, i] of ids) { if (par.has(i) && par.get(i) !== g) partage++; par.set(i, g); }
    ok(!partage && E.salles.at(-1).t === 'P', `${E.nom} : numéros uniques, passerelle au bout`);
  }
  // Ceux qu'on cherche : une place dans chaque épave concernée, sans rien déplacer d'autre ; sauvés, ils sont à la cantine.
  const { rescapeIci, sauves, avecSauves } = await import('../src/rescapes.js'), { genererEpave } = await import('../src/abordageGen.js'), { creerNiveau } = await import('../src/visiereNiveau.js'), { comptoirDepart, lier } = await import('../src/comptoir.js');
  { const e = { comptoir: comptoirDepart(), expedition: { cargaison: {} }, consommables: {} }; let avec = 0, places = 0, bouge = 0; for (let k = 1; k <= 90; k++) { const gr = k * 7919 + 3, q = rescapeIci(gr, e); if (!q) continue; avec++; const E = genererEpave(gr, 1 + k % 6), a = JSON.stringify(creerNiveau(E, []).poses); E.rescape = q; const l = creerNiveau(E, []).poses, p = l.find((x) => x.genre === 'personne'); if (p?.qui === q) places++; if (JSON.stringify(l.filter((x) => x !== p)) !== a) bouge++; }
    ok(avec > 15 && avec < 50 && places === avec && !bouge, `quelqu'un à trouver dans ${avec} épaves sur 90, toujours en place, rien d'autre ne bouge`);
    const c = GENS.rocher.n.debut.choix.find((x) => x.lien); lier(e, c.lien); ok(sauves(e).join() === 'rocher' && Array.from({ length: 90 }, (_, k) => rescapeIci(k * 7919 + 3, e)).every((q) => q !== 'rocher'), 'sauvée une fois, on ne la retrouve plus dans une épave');
    ok(avecSauves(STATIONS[0], e).salles.at(-1).gens.join() === 'odile,rocher' && !STATIONS[0].salles.at(-1).gens.includes('rocher') && avecSauves(EQUIPAGES[0], e) === EQUIPAGES[0], 'elle est à la cantine de la station'); }
  { // Les affaires que des gens cherchent : une par épave, jamais deux fois la même, et Odile a un mot pour chacune.
    const { souvenirIci, aRendre } = await import('../src/rescapes.js'), { SOUVENIRS } = await import('../data/souvenirs.js'), { validerComptoir, lie } = await import('../src/comptoir.js'), e = { comptoir: comptoirDepart(), expedition: { cargaison: {} }, consommables: {} }; let epaves = 0;
    for (let k = 1; k <= 90 && SOUVENIRS.some((s) => !lie(e, `${s.id}:trouve`)); k++) { epaves++; const E = genererEpave(k * 7919 + 3, 1), q = souvenirIci(E, e); if (q && E.segments.some((s) => s.caisses.some((c) => c.id === q.caisse))) lier(e, `${q.s.id}:trouve`); }
    ok(SOUVENIRS.every((s) => lie(e, `${s.id}:trouve`)) && epaves < 70, `${SOUVENIRS.length} affaires retrouvées en ${epaves} épaves`);
    const mur = GENS.odile.n.mur.choix; ok(aRendre(e) && mur.length === SOUVENIRS.filter((s) => !s.pour).length, 'Odile les attend toutes'); mur.forEach((c) => lier(e, c.lien)); ok(!aRendre(e) && mur.every((c) => GENS.odile.n[c.vers] && Object.keys(c.gain).every((g) => ['ferraille', 'echantillons', 'donnees', 'stimpak', 'batterie'].includes(g))), 'rendues, chacune a sa réponse et sa récompense');
    for (const s of SOUVENIRS) if (s.pour) lier(e, `rendu-${s.id}:dit`);
    ok(Object.keys(validerComptoir(JSON.parse(JSON.stringify(e.comptoir))).liens).length === 2 * SOUVENIRS.length, 'et la sauvegarde s\'en souvient'); }
  { // Les plans d'atelier, les trouvailles, et chacun de ceux qu'on sauve rentre à sa station.
    const { schemaIci, trouvailleIci, sauves: S, avecSauves: A } = await import('../src/rescapes.js'), { SCHEMAS } = await import('../data/schemas.js'), { TROUVAILLES } = await import('../data/trouvailles.js'), { RESCAPES } = await import('../data/equipages.js'), { modificateurs } = await import('../src/modificateurs.js'), { lie, lier: L, comptoirDepart: C } = await import('../src/comptoir.js'), { validerExpeditionAbordage } = await import('../src/sauvegardeAbordage.js');
    const e = { comptoir: C(), expedition: { cargaison: {}, epaves: {} }, consommables: {} }, vues = new Set(); let n = 0, caisses = 0, plans = 0;
    for (let k = 1; k <= 300; k++) { const E = genererEpave(k * 7919 + 3, 1 + k % 6), q = schemaIci(E, e); if (q) { plans++; L(e, `${q.s.id}:trouve`); } for (const s of E.segments) for (const c of s.caisses) { caisses++; const t = trouvailleIci(E, c); if (t) { n++; vues.add(t.id); } } }
    ok(SCHEMAS.every((s) => lie(e, `${s.id}:trouve`)), `${SCHEMAS.length} plans d'atelier trouvés en ${plans} épaves qui en gardent un`);
    ok(n / caisses > 0.28 && n / caisses < 0.4 && vues.size === TROUVAILLES.length, `${vues.size} trouvailles différentes, dans ${Math.round((n / caisses) * 100)} % des caisses`);
    ok(Object.keys(modificateurs(e)).length === 0, 'un plan trouvé ne donne rien tant qu\'il n\'est pas monté'); for (const s of SCHEMAS) L(e, `${s.id}-fait:oui`); ok(modificateurs(e).coqueMax === 8 && modificateurs(e).contamination === -10, 'monté, il change le vaisseau');
    const g = Array.from({ length: 90 }, (_, k) => k * 7919 + 3).find((x) => rescapeIci(x, e)), q0 = rescapeIci(g, e); e.expedition.epaves[g] = { c: 0, v: '', o: '', m: '', f: 0, r: q0 }; L(e, `${q0}:sauve`); ok(rescapeIci(g, e) === '' && validerExpeditionAbordage(JSON.parse(JSON.stringify(e.expedition))).epaves[g].r === q0, 'quelqu\'un de parti laisse la place vide, même après rechargement');
    for (const q of RESCAPES) { const c = Object.values(GENS[q].n).flatMap((x) => x.choix).find((x) => x.lien === `${q}:sauve`); L(e, c.lien); } const chez = STATIONS.map((E) => [E, S(e, E.id)]); ok(chez.reduce((t, [, l]) => t + l.length, 0) === RESCAPES.length && chez.every(([E, l]) => l.length), `${RESCAPES.length} personnes à sauver, chacune rentre chez elle (${chez.map(([E, l]) => `${E.nom} ${l.length}`).join(', ')})`);
    ok(chez.filter(([E]) => E.plan).every(([E, l]) => { const H = A(E, e), N = creerNiveau({ graine: 5, habite: H, segments: E.salles.map((s, i) => ({ i: i + 1, lettre: s.lettre })) }), p = N.poses.filter((x) => x.genre === 'personne'); return l.every((q) => p.some((x) => x.qui === q)) && new Set(p.map((x) => `${x.x},${x.z}`)).size === p.length; }), 'et chacune a sa place'); }
  const { PARTICULARITES } = await import('../data/galaxies.js'); let sans = 0, n = 0, morte = 0, double = 0; const vus = new Set();
  for (let g = 1; g <= 60; g++) { const G = genererGalaxie(g * 7919, 1 + (g % 8)), l = G.pois.filter((p) => p.type === 'marchand'); if (G.particularite.id === 'morte') { morte += l.length; continue; } n++; if (!l.length) sans++; if (new Set(l.map((p) => p.equipage)).size !== l.length) double++; l.forEach((p) => { if (p.equipage !== undefined) vus.add(p.equipage); }); }
  ok(PARTICULARITES.length > 0 && sans === 0, `un vaisseau habité dans chaque galaxie vivante (${n - sans}/${n})`); ok(double === 0, 'jamais deux fois le même équipage dans une galaxie'); ok(morte === 0, 'aucun dans une galaxie morte'); ok(vus.size === EQUIPAGES.length + STATIONS.length, 'tous les équipages se rencontrent');
  // Les stations : toujours une dans la première galaxie, toujours le dernier point ; l'atelier paie juste, une seule fois.
  let mal = 0, premieres = 0, ecart = Infinity; const P1 = Array.from({ length: 40 }, (_, k) => genererGalaxie(k * 104729 + 11, 1));
  for (const G of P1) { const i = G.pois.findIndex((p) => p.equipage >= STATION), vif = G.particularite.id !== 'morte'; if (!vif) { if (i >= 0) mal++; continue; } premieres++; if (i < 0 || i !== G.pois.length - 1) { mal++; continue; } const q = G.pois[i]; ecart = Math.min(ecart, ...G.pois.slice(0, i).map((p) => Math.hypot(p.x - q.x, p.y - q.y))); }
  ok(!mal && premieres > 10, `première galaxie : une station, à la fin de la liste (${premieres} galaxies, ${mal} en défaut)`); ok(ecart > 400, `jamais collée à un autre lieu (${Math.round(ecart)} km au plus près)`);
  { // Les stations dessinées (data/stations.js) : plan juste, tout le monde à sa place, on va partout à pied, et on les croise toutes.
    const D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]]; let defauts = [];
    STATIONS.forEach((E) => { if (!E.plan) return; const N = creerNiveau({ graine: 5, habite: E, segments: E.salles.map((s, i) => ({ i: i + 1, lettre: s.lettre })) }), libres = Object.values(N.zones).flatMap((z) => z.cases), vus = new Set([libres[0].join()]), file = [libres[0]];
      while (file.length) { const [x, z] = file.pop(); for (const [dx, dz] of D4) { const a = x + dx, b = z + dz, porte = Object.values(N.portes).some((p) => (p.a.join() === `${x},${z}` && p.b.join() === `${a},${b}`) || (p.b.join() === `${x},${z}` && p.a.join() === `${a},${b}`)); if (N.lab(a, b) === '.' || (N.lab(a, b) !== N.lab(x, z) && !porte) || vus.has(`${a},${b}`)) continue; vus.add(`${a},${b}`); file.push([a, b]); } }
      if (vus.size !== libres.length) defauts.push(`${E.nom} : ${libres.length - vus.size} cases hors d'atteinte`);
      for (const p of N.poses) if (N.lab(p.x, p.z) === '.') defauts.push(`${E.nom} : ${p.qui || p.genre} dans le vide`); if (N.poses.filter((p) => p.genre === 'personne').length !== E.salles.flatMap((s) => s.gens).length) defauts.push(`${E.nom} : il manque quelqu'un`);
      for (const [x, z, d] of E.plan.portes) if (N.lab(x, z) === '.' || N.lab(x + D4[d][0], z + D4[d][1]) === '.' || N.lab(x, z) === N.lab(x + D4[d][0], z + D4[d][1])) defauts.push(`${E.nom} : porte ${x},${z} dans rien`);
      for (const [x, z, d] of E.plan.baies || []) if (N.lab(x + D4[d][0], z + D4[d][1]) !== '.') defauts.push(`${E.nom} : baie ${x},${z} sur une pièce`); });
    ok(!defauts.length, `les stations dessinées se parcourent en entier${defauts.length ? ' : ' + defauts.join(' ; ') : ''}`);
    const la = new Set(); for (let g = 1; g <= 40; g++) for (let d = 1; d <= 6; d++) for (const p of genererGalaxie(g * 7919, d).pois) if (p.equipage >= STATION) { la.add(habiteDe(p.equipage).id); if (d === 1 && habiteDe(p.equipage).id !== 'carene') la.add('ERREUR'); } ok(la.size === STATIONS.length && !la.has('ERREUR'), `on croise ${la.size} stations, la Carène toujours en premier`);
    const C = Object.values(GENS).flatMap((G) => Object.values(G.n).flatMap((n) => n.choix)), donnes = new Set([...C.map((c) => c.lien), ...[...(await import('../data/souvenirs.js')).SOUVENIRS, ...(await import('../data/schemas.js')).SCHEMAS].map((s) => `${s.id}:trouve`)]), seuls = C.flatMap((c) => c.siLien || []).flat().filter((l) => !(l.includes(':') ? donnes.has(l) : [...donnes].some((d) => d?.startsWith(l + ':')))); ok(!seuls.length, `chaque quête a son début${seuls.length ? ' : ' + seuls.join() : ''}`);
    const { offres: O } = await import('../src/atelierStation.js'), { vaisseauDepart: VD } = await import('../src/statsVaisseau.js'), e = { vaisseau: VD(), ressources: {}, expedition: { carburant: 1, cargaison: {} } }, t = (l) => Object.values(l.find((o) => o.achat === 'coque').cout).reduce((a, b) => a + b, 0); ok(t(O(e, 'modules:coque')) < t(O(e, 'modules')) && O(e, 'modules:coque').length === 1, 'la spécialité d\'une station coûte moins cher'); }
  const { offres, acheterOffre, bourse } = await import('../src/atelierStation.js'), { vaisseauDepart, statsVaisseau } = await import('../src/statsVaisseau.js');
  const e = { vaisseau: vaisseauDepart(), ressources: { ferraille: 400, minerai: 200, donnees: 20 }, expedition: { carburant: 1, cargaison: { ferraille: 10 } } };
  const total = () => ['ferraille', 'minerai', 'donnees'].reduce((n, id) => n + bourse(e, id), 0), coque = offres(e, 'modules').find((o) => o.achat === 'coque'), t0 = total(), cale0 = statsVaisseau(e).coqueMax;
  ok(acheterOffre(e, coque) === null && e.vaisseau.niveaux.coque === 2 && statsVaisseau(e).coqueMax > cale0 && t0 - total() === Object.values(coque.cout).reduce((a, b) => a + b, 0) && e.expedition.cargaison.ferraille === 0, `coque au niveau 2 : ${cale0} puis ${statsVaisseau(e).coqueMax}, la cale paie d'abord`);
  e.ressources = { ferraille: 0, minerai: 0, donnees: 0 }; const gele = JSON.stringify(e); ok(/manque/.test(acheterOffre(e, coque) || '') && JSON.stringify(e) === gele, 'sans de quoi payer, rien ne bouge');
  e.ressources.ferraille = 50; const plein = offres(e, 'plein')[0]; ok(acheterOffre(e, plein) === null && e.expedition.carburant === statsVaisseau(e).soute && !offres(e, 'plein').length && acheterOffre(e, plein) !== null, 'le plein se paie une fois');
  e.ressources = { ferraille: 9999, minerai: 9999, donnees: 999 }; for (const g of ['modules', 'tourelles']) for (let k = 0; k < 60 && offres(e, g).length; k++) acheterOffre(e, offres(e, g)[0]);
  ok(Object.values(e.vaisseau.niveaux).every((n) => n === 5) && !offres(e, 'modules').length && !offres(e, 'tourelles').length, 'tout monte au niveau 5, puis plus rien à vendre');
  if (partie1) process.exit(ko ? 1 : 0);
}


const PORT = partie1 === 'coupe' ? 8842 : partie1 === 'suite' ? 8843 : partie1 === 'vol' ? 8844 : partie1 === 'rescape' ? 8845 + Number(process.env.DECALE || 0) : 8841 + Number(process.env.RANG || 0) * 10;
const serveur = await demarrerServeur(PORT), nav = await lancerNavigateur(), erreurs = [];
async function arriver(vueEpave) {
  const c = await nav.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  await p.addInitScript((v) => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1100, vueEpave: v })); } }, vueEpave);
  await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.EPAVE?.pret, null, { timeout: 60000 });
  await p.setViewportSize({ width: 640, height: 400 }); await p.getByRole('button', { name: 'Nouvelle partie' }).click();
  await p.evaluate(() => window.EPAVE.partir(1063)); await voler(p);
  return p;
}
const voler = (p) => p.waitForFunction(() => window.EPAVE.expedition.pret && window.EPAVE.ecrans.actuel === 'expedition', null, { timeout: 90000 });
// Se pose à côté du vaisseau habité (rang : l'équipage voulu), clique dessus et monte à bord.
async function monter(p, rang, comment = 'aborder') {
  const w = await p.evaluate((r) => { const x = window.EPAVE.expedition, v = x.etat.pois.find((q) => q.nom === r); x.teleporter(v.x + 160, v.y); x.combat?.essai?.vider?.(); x.combat.essai.invulnerable = 1e9; return { x: v.x, y: v.y }; }, habiteDe(rang).nom);
  await p.waitForTimeout(700); const e = await p.evaluate((v) => window.EPAVE.expedition.versEcran(v.x, v.y), w);
  await p.mouse.click(e.x, e.y); await p.locator(`dialog[open] button[data-id="${comment}"]`).click();
}
const attendre = (p) => p.waitForFunction(() => window.EPAVE.abordage.pret && window.EPAVE.abordage.visiere?.essai.S.pos, null, { timeout: 120000 });
const V = (p, f, a) => p.evaluate(`(${f})(window.EPAVE.abordage.visiere.essai, ${JSON.stringify(a ?? null)})`);
const cale = (p) => p.evaluate(() => { const e = window.EPAVE.partie.etat, c = e.expedition.cargaison; return { f: c.ferraille || 0, e: c.echantillons || 0, d: c.donnees || 0, s: e.consommables.stimpak || 0, b: e.consommables.batterie || 0, c: e.expedition.contamination }; });
const photo = async (p, n) => { if (!process.env.PHOTOS) return; await V(p, (v) => { v.rendu = 1; }); await p.waitForTimeout(900); await p.screenshot({ path: `${process.env.PHOTOS}/hb-${n}.png` }); await V(p, (v) => { v.rendu = 0.4; }); };
setTimeout(() => { console.log('KO  temps dépassé'); process.exit(1); }, 170000).unref();

if (!partie1 || partie1 === 'visite') {
  const rang = Number(process.env.RANG || 0), p = await arriver('visiere');
  await monter(p, rang); await attendre(p); await p.setViewportSize(process.env.PHOTOS ? { width: 1600, height: 900 } : { width: 800, height: 450 }); await V(p, (v) => { v.rendu = 0.4; }); await p.waitForTimeout(2500);
  ok(await V(p, (v) => v.prise), 'la souris est prise dès l\'entrée, sans autre clic');
  const E = habiteDe(rang), gens = E.salles.flatMap((s) => s.gens);
  const l = await V(p, (v) => v.objets.filter((h) => h.pose.genre === 'personne').map((h) => ({ qui: h.pose.qui, x: h.o.position.x, z: h.o.position.z, c: h.cell })));
  ok(l.length === gens.length && gens.every((g) => l.some((q) => q.qui === g)), `${E.nom} : tout l'équipage est là (${l.map((q) => q.qui).join(', ')})`);
  ok(await V(p, (v) => v.mobs.length === 0 && v.objets.every((h) => !h.pose.objet)), 'ni créature, ni caisse à piller');
  await photo(p, `${rang}-sas`);
  // S'approcher de la première personne, à pied, et lui parler avec la touche E.
  const appr = async (q, d = 1.9) => { await V(p, (v, q) => { v.regarder(q.c[0], q.c[1], 0); const h = v.objets.find((o) => o.pose.qui === q.qui), f = h.pose.face, S = v.S; S.pos.set(h.o.position.x + Math.sin(f) * q.d, 0, h.o.position.z + Math.cos(f) * q.d); S.yaw = S.yawT = f; S.tang = -0.06; v.avancer(0.6); }, { ...q, d }); await p.waitForTimeout(700); };
  for (const q of l) { await appr(q, 2.3); await photo(p, `${rang}-${q.qui}`); await V(p, (v, g) => v.parler(g), q.qui); await p.waitForTimeout(2600); await V(p, (v) => v.avancer(2.5)); await photo(p, `${rang}-${q.qui}-parle`); await V(p, (v) => v.dialogue.fermer()); }
  await appr(l[0]); await p.keyboard.press('KeyE'); await p.waitForTimeout(500);
  ok(await V(p, (v) => v.dialogue.ouvert) === l[0].qui, 'la touche E ouvre la conversation');
  if (rang === 0) {
    await p.evaluate(() => window.EPAVE.partie.modifier((e) => { e.expedition.cargaison.ferraille = 20; e.consommables.stimpak = 0; e.expedition.contamination = 30; }));
    await p.keyboard.press('Digit1'); await p.waitForTimeout(200); const avant = await cale(p);
    await p.keyboard.press('Digit1'); await p.waitForTimeout(200); const apres = await cale(p);
    ok(avant.f === 20 && apres.f === 4 && apres.s === 1, `troc : ferraille ${avant.f} puis ${apres.f}, stimpaks ${avant.s} puis ${apres.s}`);
    await p.keyboard.press('Digit1'); await p.keyboard.press('Digit1'); await p.waitForTimeout(200); const sans = await cale(p), mot = await p.evaluate(() => document.querySelector('.ab-visiere').shadowRoot.querySelector('.dlg-mot').textContent);
    ok(sans.f === 4 && sans.s === 1 && /manque/.test(mot), `sans de quoi payer, rien ne change (« ${mot} »)`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok(!(await V(p, (v) => v.dialogue.ouvert)), 'Échap finit la conversation');
    await p.waitForFunction(() => window.EPAVE.abordage.visiere.essai.prise, null, { timeout: 8000 }).catch(() => {}); ok(await V(p, (v) => v.prise), 'et la souris revient au regard');
    // Un choix unique : le bol de soupe, qui ne revient pas après un rechargement.
    await V(p, (v) => v.parler('basile')); await p.waitForTimeout(200); await p.keyboard.press('Digit1'); await p.waitForTimeout(200); await V(p, (v) => v.dialogue.fermer());
    await p.evaluate(() => window.EPAVE.partie.sauverMaintenant()); await p.setViewportSize({ width: 640, height: 400 }); await p.reload(); await p.waitForFunction(() => window.EPAVE?.pret); await p.getByRole('button', { name: 'Continuer' }).click(); await attendre(p);
    ok(await V(p, (v) => v.objets.filter((h) => h.pose.genre === 'personne').length) === 3, 'après un rechargement, on est encore à bord');
    await V(p, (v) => v.parler('basile')); await p.waitForTimeout(200); ok(await V(p, (v) => v.dialogue.noeud) === 'encore', 'il se souvient de nous');
    await V(p, (v) => v.dialogue.fermer());
  } else if (rang >= STATION) {
    const niv = () => p.evaluate(() => { const e = window.EPAVE.partie.etat; return { ...e.vaisseau.niveaux, f: (e.ressources.ferraille || 0) + (e.expedition.cargaison.ferraille || 0), c: e.expedition.carburant }; });
    await p.evaluate(() => window.EPAVE.partie.modifier((e) => { e.ressources.ferraille = 300; e.ressources.minerai = 200; e.ressources.donnees = 9; e.expedition.carburant = 1; }));
    const dans = (f) => p.evaluate(`(${f})(document.querySelector('.ab-visiere').shadowRoot)`), n = () => dans((r) => r.querySelectorAll('.dlg [data-n]').length);
    await p.keyboard.press('Digit1'); await p.waitForTimeout(300); const a = await niv(), nb = await n();
    ok(nb === 8, `l'atelier propose les six modules (${nb} choix)`); await photo(p, `${rang}-atelier`);
    await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(300);
    ok(await dans((r) => [...r.querySelectorAll('.dlg [data-n]')].every((b) => { const q = b.getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight && q.left >= 0 && q.right <= innerWidth; })), 'et tous tiennent à l\'écran en 1280 × 720'); await p.setViewportSize({ width: 800, height: 450 });
    await p.keyboard.press('Digit1'); await p.waitForTimeout(300); const b = await niv(); ok(b.coque === a.coque + 1 && b.f === a.f - 20, `coque : niveau ${a.coque} puis ${b.coque}, ferraille ${a.f} puis ${b.f}`); ok(await n() === 8, 'on reste à l\'établi');
    await V(p, (v) => v.dialogue.fermer()); await V(p, (v) => v.parler('lothar')); await p.waitForTimeout(200); await p.keyboard.press('Digit1'); await p.waitForTimeout(200); await p.keyboard.press('Digit1'); await p.waitForTimeout(200); ok((await niv()).tourelles === a.tourelles + 1, 'l\'armurier monte une tourelle');
    await V(p, (v) => v.dialogue.fermer()); await V(p, (v) => v.parler('garance')); await p.waitForTimeout(200); await p.keyboard.press('Digit2'); await p.waitForTimeout(200); await p.keyboard.press('Digit1'); await p.waitForTimeout(200); ok((await niv()).c > 1, `le plein est fait (${(await niv()).c})`); await V(p, (v) => v.dialogue.fermer());
    // Une partie d'avant les stations : un point de moins dans la sauvegarde, et rien d'oublié.
    const points = await p.evaluate(() => { const x = window.EPAVE.partie.etat.expedition, n = x.pois.length; window.EPAVE.partie.modifier((e) => { e.expedition.pois = `3${'0'.repeat(n - 2)}`; }); window.EPAVE.partie.sauverMaintenant(); return { n, garde: window.EPAVE.partie.etat.expedition.pois.length }; });
    await p.setViewportSize({ width: 640, height: 400 }); await p.reload(); await p.waitForFunction(() => window.EPAVE?.pret); await p.getByRole('button', { name: 'Continuer' }).click(); await attendre(p); avantStations = points;
    ok((await niv()).coque === b.coque && (await V(p, (v) => v.objets.filter((h) => h.pose.genre === 'personne').length)) === gens.length, 'après un rechargement : toujours à la station, et l\'amélioration aussi');
  } else await V(p, (v) => v.dialogue.fermer());
  await p.waitForTimeout(300); await p.keyboard.press('KeyX'); await p.waitForTimeout(200); if (await p.evaluate(() => window.EPAVE.ecrans.actuel === 'abordage')) await p.keyboard.press('KeyX');
  await p.waitForFunction(() => window.EPAVE.ecrans.actuel === 'expedition', null, { timeout: 20000 }).catch(() => {});
  ok(await p.evaluate(() => window.EPAVE.ecrans.actuel === 'expedition' && !window.EPAVE.partie.etat.expedition.abordage), 'X ramène au vaisseau');
  if (avantStations) { await voler(p); const q = await p.evaluate(() => window.EPAVE.expedition.etat.pois.map((x) => x.etat)); ok(avantStations.garde === avantStations.n - 1 && q.length === avantStations.n && q[0] === 3, `partie d'avant les stations (${avantStations.garde} points sur ${avantStations.n}) : ce qui était visité le reste`); await p.waitForTimeout(500); if (process.env.PHOTOS) { await p.setViewportSize({ width: 1600, height: 900 }); await p.waitForTimeout(2500); await p.screenshot({ path: `${process.env.PHOTOS}/hb-${rang}-dehors.png` }); } }
  await p.context().close();
}
if (!partie1 || partie1 === 'coupe') {
  const p = await arriver('coupe'); await monter(p, 0); const f = p.locator('dialog.fenetre-habite');
  ok(await f.count() === 1, 'vue en coupe : l\'équipage dans une fenêtre'); await p.setViewportSize({ width: 1280, height: 720 });
  await p.evaluate(() => window.EPAVE.partie.modifier((e) => { e.expedition.cargaison.ferraille = 20; }));
  await f.locator('[data-qui="nour"]').click(); await f.locator('.dlg [data-n="1"]').click(); const c0 = await cale(p); await f.locator('.dlg [data-n="1"]').click(); const c1 = await cale(p);
  ok(c1.f === c0.f - 6, `vue en coupe : l'échange se fait (${c0.f} puis ${c1.f})`); if (process.env.PHOTOS) { await p.waitForTimeout(1500); await p.screenshot({ path: `${process.env.PHOTOS}/hb-coupe.png` }); }
  await p.context().close();
}
if (!partie1 || partie1 === 'suite') { // dire oui à Adé, rentrer : le Quatrième Enfant est à quai
  const p = await arriver('coupe'); await monter(p, 1); const f = p.locator('dialog.fenetre-habite'), n = (k) => f.locator(`.dlg [data-n="${k}"]`).click(); await p.setViewportSize({ width: 1280, height: 720 });
  await f.locator('[data-qui="ade"]').click(); await n(1); await n(1); ok(await p.evaluate(() => 'ade:oui' in window.EPAVE.partie.etat.comptoir.liens), '« Oui. Venez. » est retenu');
  await p.evaluate(() => window.EPAVE.partie.sauverMaintenant()); await p.reload(); await p.waitForFunction(() => window.EPAVE?.pret); await p.getByRole('button', { name: 'Continuer' }).click(); ok(await p.evaluate(() => 'ade:oui' in window.EPAVE.partie.etat.comptoir.liens), 'et reste dans la sauvegarde');
  await p.evaluate(() => { window.EPAVE.partie.modifier((e) => { e.expedition = null; }); window.EPAVE.ecrans.afficher('phare'); });
  await p.waitForFunction(() => window.EPAVE.partie.etat.comptoir.visiteurs.some((v) => v.id === 'r-familles'), null, { timeout: 60000 }); const v = p.locator('.base-visite:not(.base-absent)').first(); await v.waitFor({ timeout: 60000 }); await v.click({ force: true });
  const s = p.locator('.base-panneau[data-id^="visite"]'); await s.waitFor({ timeout: 20000 }); await p.waitForFunction(() => document.querySelector('.visite-qui img')?.naturalWidth > 300, null, { timeout: 10000 }).catch(() => {});
  ok(/Adé/.test(await s.textContent()) && await p.evaluate(() => document.querySelector('.visite-qui img')?.naturalWidth > 300), 'à la base : Adé, avec son visage'); if (process.env.PHOTOS) await p.screenshot({ path: `${process.env.PHOTOS}/hb-suite.png` });
  await s.locator('.visite-choix button').nth(1).click(); await p.waitForFunction(() => 'familles:faille' in window.EPAVE.partie.etat.comptoir.liens, null, { timeout: 5000 }).catch(() => {});
  ok(await p.evaluate(() => 'familles:faille' in window.EPAVE.partie.etat.comptoir.liens && !window.EPAVE.partie.etat.comptoir.visiteurs.length), 'ma réponse compte à son tour'); ok(await s.isVisible() && /endormis d'un coup/.test(await s.textContent()), 'et on lit ce qu\'elle donne'); if (process.env.PHOTOS) await p.screenshot({ path: `${process.env.PHOTOS}/hb-suite2.png` }); await s.locator('[data-action="fin"]').click(); ok(await s.isHidden(), 'la fiche se ferme');
  await p.context().close();
}
if (!partie1 || partie1 === 'vol') { // jusqu'à la station depuis le poste : voler, s'arrimer, entrer, revenir à bord
  const p = await arriver('visiere'), P = (f, x) => p.evaluate(`(${f})(window.EPAVE.abordage.poste, ${JSON.stringify(x ?? null)})`);
  await monter(p, STATION, 'piloter'); await p.waitForFunction(() => window.EPAVE.abordage.poste?.etat && !document.querySelector('.ab-message:not([hidden])'), null, { timeout: 120000 });
  const clic = async (n) => { if (process.env.PHOTOS) { await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(1500); await p.screenshot({ path: `${process.env.PHOTOS}/hb-vol-${n}.png` }); await p.setViewportSize({ width: 640, height: 400 }); } };
  await p.waitForTimeout(800); ok(await P((q) => !q.etat.tordu && !q.etat.sort && q.etat.dest?.[0]?.nom === 'LA CARÈNE' && !q.etat.dest[0].note), `à l'écran : ${await P((q) => q.etat.dest?.[0]?.nom)}`); await clic('loin');
  await p.keyboard.press('KeyE'); await p.waitForFunction(() => window.EPAVE.abordage.poste.etat.auto || window.EPAVE.abordage.poste.etat.amarre, null, { timeout: 8000 }); const avancer = (n) => P((q, n) => { for (let i = 0; i < n * 20; i++) { if (q.etat.amarre) break; q.avancer(0.05); } }, n); await avancer(20); await clic('approche'); for (let i = 0; i < 12 && !(await P((q) => q.etat.amarre)); i++) { await avancer(6); await p.waitForTimeout(60); }
  ok(await P((q) => q.etat.amarre && q.etat.etape === 'sas'), 'arrimé au quai'); await clic('quai');
  const geste = await P((q) => { Object.assign(q.etat, { assis: false, siege: 0, x: 5.2, z: 8, regard: [-Math.PI / 2, 0] }); q.avancer(0.2); const t = q.etat.geste?.t; q.agir(); return t; }); ok(geste === 'Entrer dans la station', `au sas : ${geste}`); await attendre(p); ok(await V(p, (v) => v.objets.filter((h) => h.pose.genre === 'personne').length) === 3, 'dans la station, tout le monde est là'); await p.waitForTimeout(600);
  await p.keyboard.press('KeyX'); await p.waitForTimeout(300); await p.waitForFunction(() => window.EPAVE.abordage.poste && !window.EPAVE.abordage.poste.dedans, null, { timeout: 20000 }).catch(() => {});
  ok(await p.evaluate(() => window.EPAVE.ecrans.actuel === 'abordage' && !window.EPAVE.abordage.poste?.dedans && !window.EPAVE.partie.etat.expedition.abordage), 'X ramène dans notre sas, pas sur la carte'); await clic('retour');
  // La suite de la route, sans la carte : il scanne, propose, et nous y mène.
  await p.waitForFunction(() => window.EPAVE.abordage.poste.etat.etape === 'partir', null, { timeout: 15000 }); await P((q) => { Object.assign(q.etat, { x: 0, z: 2.2 }); q.avancer(0.1); q.agir(); for (let i = 0; i < 30; i++) q.avancer(0.05); q.agir(); for (let i = 0; i < 260 && q.etat.etape !== 'route'; i++) q.avancer(0.05); });
  ok(await P((q) => q.etat.etape) === 'route', 'décroché, la route est libre'); await p.waitForFunction(() => window.EPAVE.abordage.poste.etat.escales, null, { timeout: 8000 }); await P((q) => q.avancer(0.05));
  const l = await P((q) => q.etat.dest.map((c) => c.nom)), e0 = await p.evaluate(() => { const x = window.EPAVE.partie.etat.expedition, e = window.EPAVE.abordage.poste.etat.escales[0]; return { x: x.x, y: x.y, c: x.contamination, i: e.i, d: e.d }; });
  ok(l.length >= 2 && l.length <= 4 && l.at(-1) === 'LA CARTE', `où aller : ${l.join(' · ')}`); ok(!l.slice(0, -1).includes('LA CARÈNE'), 'jamais le lieu qu\'on quitte'); await clic('escales');
  await P((q) => { q.agir(); for (let i = 0; i < 140 && q.etat.auto; i++) q.avancer(0.05); });
  await p.waitForFunction((i) => window.EPAVE.ecrans.actuel === 'abordage' && window.EPAVE.partie.etat.expedition.abordage?.poi === i && window.EPAVE.abordage.poste?.etat && document.querySelector('.ab-message').hidden, e0.i, { timeout: 90000 }).catch(() => {});
  const e1 = await p.evaluate(() => { const x = window.EPAVE.partie.etat.expedition; return { poi: x.abordage?.poi, poste: x.abordage?.poste, x: x.x, y: x.y, c: x.contamination, escale: x.escale, etape: window.EPAVE.abordage.poste?.etat?.etape }; });
  ok(e1.poi === e0.i && e1.poste === 1 && e1.escale === undefined, `arrivé aux commandes au lieu choisi (${e1.etape})`); ok(Math.abs(Math.hypot(e1.x - e0.x, e1.y - e0.y) - e0.d) < 400 && e1.c > e0.c, `le trajet compte : ${Math.round(e0.d)} km, contamination ${e0.c.toFixed(2)} puis ${e1.c.toFixed(2)}`); await clic('arrivee');
  await p.context().close();
}
if (!partie1 || partie1 === 'rescape') { // quelqu'un de coincé dans une épave : le trouver, l'envoyer à bord, le revoir à la cantine
  const p = await arriver('visiere'), grand = async (v) => { if (process.env.PHOTOS) await p.setViewportSize(v ? { width: 1600, height: 900 } : { width: 640, height: 400 }); };
  const qui = await p.evaluate(`(${(async () => { const { rescapeIci } = await import('/src/rescapes.js'), x = window.EPAVE.expedition, e = x.etat.pois.find((q) => q.type === 'epave' && !q.legende && !q.objectif && rescapeIci(q.graine, window.EPAVE.partie.etat)); window.EPAVE.partie.modifier((s) => { (s.expedition.epaves ||= {})[String(e.graine)] = { c: 0, v: '', o: '', m: '', f: 0, r: QUI }; s.consommables.stimpak = 2; s.consommables.batterie = 2; }); x.teleporter(e.x + 160, e.y); x.identifierPres(500); x.combat.essai.vider(); x.combat.essai.invulnerable = 1e9; window.cible = e; return rescapeIci(e.graine, window.EPAVE.partie.etat); }).toString().replaceAll('QUI', JSON.stringify(process.env.QUI || 'rocher'))})()`);
  await p.waitForTimeout(700); const c = await p.evaluate(() => window.EPAVE.expedition.versEcran(window.cible.x, window.cible.y)); await p.mouse.click(c.x, c.y); await p.waitForSelector('dialog[open] button[data-id="aborder"]');
  ok(/point chaud/.test(await p.locator('dialog[open]').innerText()), 'le panneau annonce une trace de chaleur'); await p.locator('dialog[open] button[data-id="aborder"]').click(); await attendre(p); await p.waitForTimeout(1500);
  const voir = () => V(p, (v) => { const h = v.objets.find((o) => o.pose.genre === 'personne'); return h && { qui: h.pose.qui, cache: h.hidden, c: h.cell }; }); let h = await voir(); ok(h?.qui === qui && !h.cache, `${qui} est là`);
  const devant = (d, tour = 0) => V(p, (v, a) => { const h = v.objets.find((o) => o.pose.genre === 'personne'), f = h.pose.face, S = v.S; v.regarder(h.cell[0], h.cell[1], 0); S.pos.set(h.o.position.x + Math.sin(f) * a[0], 0, h.o.position.z + Math.cos(f) * a[0]); S.yaw = S.yawT = f + a[1]; S.tang = -0.06; v.avancer(0.3); }, [d, tour]);
  await grand(1); await devant(2.4); await photo(p, `rescape-${qui}`); await V(p, (v, q) => v.parler(q), qui); await p.waitForTimeout(500); await V(p, (v) => v.avancer(2.5)); await photo(p, `rescape-${qui}-parle`); await grand(0);
  for (let k = 0; k < 3 && !await p.evaluate((q) => `${q}:sauve` in window.EPAVE.partie.etat.comptoir.liens, qui); k++) { await p.keyboard.press('Digit1'); await p.waitForTimeout(300); }
  ok(await p.evaluate((q) => `${q}:sauve` in window.EPAVE.partie.etat.comptoir.liens, qui), '« venez » est retenu'); await V(p, (v) => { v.dialogue.fermer(); v.avancer(0.2); }); ok(!(await voir()).cache, 'tant qu\'on regarde, la personne est là');
  await devant(2.4, Math.PI); h = await voir(); ok(h.cache, 'on tourne le dos : elle est partie vers le sas');
  await p.evaluate(() => window.EPAVE.partie.sauverMaintenant()); await p.reload(); await p.waitForFunction(() => window.EPAVE?.pret); await p.getByRole('button', { name: 'Continuer' }).click(); await attendre(p); ok(!(await voir()), 'après un rechargement, elle n\'est plus dans l\'épave');
  await p.waitForTimeout(600); await p.keyboard.press('KeyX'); await p.waitForTimeout(250); await p.keyboard.press('KeyX'); const suite = p.locator('dialog.fenetre-abordage[open] .bouton-principal'); await suite.waitFor({ timeout: 20000 }).catch(() => {}); if (await suite.count()) await suite.click(); await voler(p);
  if (qui === 'rocher') {
  await monter(p, STATION); await attendre(p); await p.waitForTimeout(1500); const l = await V(p, (v) => v.objets.filter((o) => o.pose.genre === 'personne').map((o) => o.pose.qui)); ok(l.length === 4 && l.includes(qui), `à la station : ${l.join(', ')}`);
  await grand(1); await V(p, (v, q) => { const h = v.objets.find((o) => o.pose.qui === q), f = h.pose.face, S = v.S; v.regarder(h.cell[0], h.cell[1], 0); S.pos.set(h.o.position.x + Math.sin(f) * 2.6, 0, h.o.position.z + Math.cos(f) * 2.6); S.yaw = S.yawT = f; v.avancer(0.4); }, qui); await photo(p, 'rescape-cantine'); await V(p, (v, q) => v.parler(q), qui); await p.waitForTimeout(300); ok(await V(p, (v) => v.dialogue.noeud) === 'cantine', 'une autre conversation, à table'); await V(p, (v) => v.dialogue.fermer());
  await V(p, (v) => v.parler('odile')); await p.waitForTimeout(300); const r = p.locator('.ab-visiere .dlg-choix button', { hasText: 'retrouvé' }); ok(await r.count() === 1, 'Odile attend la nouvelle'); const f0 = (await cale(p)).f; await r.click(); await p.waitForTimeout(300); ok((await cale(p)).f === f0 + 30, 'la récompense est versée, une fois'); ok(await V(p, (v) => v.dialogue.noeud) === 'retrouve', 'et elle répond'); await grand(0); }
  await p.context().close();
}
ok(!erreurs.length, `aucune erreur${erreurs.length ? ` : ${erreurs.slice(0, 3).join(' | ')}` : ''}`);
await nav.close(); serveur.close?.(); process.exit(ko ? 1 : 0);
