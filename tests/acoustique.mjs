// La place du son à pied : derrière une porte close c'est sourd, chaque salle a sa résonance et ses bruits,
// et ce qui dort à côté s'entend. node tests/acoustique.mjs
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
const PORT = Number(process.env.EPAVE_PORT) || 8896; await demarrerServeur(PORT); const nav = await lancerNavigateur(), p = await (await nav.newContext({ viewport: { width: 640, height: 360 } })).newPage(), err = []; let echecs = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; }; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') err.push(m.text()); });
await p.goto(`http://localhost:${PORT}/tests/vide.html`);
// Hors temps réel : le même son, clair puis étouffé, dans une soute puis dans un dortoir.
const r = await p.evaluate(async () => {
  const { creerMoteurSons } = await import('/src/sons.js'), { SALLES, VIE_A_BORD, DERRIERE, SONS } = await import('/data/sons.js');
  const rendre = async (nom, opt, salle) => {
    const o = new OfflineAudioContext(2, 44100 * 3, 44100), g = () => { const x = o.createGain(); x.connect(o.destination); return x; }, sec = g(), esp = o.createGain(), an = o.createGain(); esp.connect(an); an.gain.value = 0;
    const m = creerMoteurSons(o, { effets: sec, ambiance: sec, interface: sec, espace: esp, esquiver: null }); await m.pret; m.salle(salle ?? 1); const al = Math.random; Math.random = () => 0.5; m.jouer(nom, opt); Math.random = al;
    const b = (await o.startRendering()).getChannelData(0); let e = 0, h = 0, av = 0; for (const x of b) { e += x * x; h += (x - av) ** 2; av = x; } return { e, clair: h / e };
  };
  const inconnus = [...Object.values(SALLES).flatMap((s) => s.bruits), ...VIE_A_BORD, ...Object.values(DERRIERE).flat()].filter(([n]) => !SONS[n]).map(([n]) => n);
  return { net: await rendre('cc-eveil', { etouffe: 0 }), sourd: await rendre('cc-eveil', { etouffe: 0.82 }), inconnus };
});
ok(!r.inconnus.length, `tous les bruits de salle existent ${r.inconnus}`); ok(r.net.e > 0 && r.sourd.e > 0 && r.sourd.e < r.net.e && r.sourd.clair < r.net.clair * 0.4, `derrière une porte : plus bas et sans aigus (${(r.sourd.clair / r.net.clair * 100).toFixed(0)} % des aigus)`);
await p.goto(`http://localhost:${PORT}/?essai=combat`); await p.waitForFunction(() => window.ESSAI); await p.click('button[data-mode="direct"]'); await p.waitForFunction(() => window.ESSAI.visiere?.essai.S.pos, null, { timeout: 90000 }); await p.waitForTimeout(1500);
const j = await p.evaluate(async () => {
  const v = ESSAI.visiere, e = v.essai, S = e.S, { sons } = await import(performance.getEntriesByType('resource').map((x) => x.name).find((n) => /\/src\/sons\.js/.test(n))); v.image = () => {}; for (const D of Object.values(e.N.portes)) if (D.pl) D.shut = true; for (let i = 0; i < 40; i++) e.avancer1(0.05);
  const at = (m) => e.monde.atteint.has(`${m.x},${m.z}`), loin = e.mobs.find((m) => !at(m)), avant = sons.etat().parNom; for (let i = 0; i < 40; i++) { e.bruitsDeSalle(20); await new Promise((r) => setTimeout(r, 60)); } const apres = sons.etat().parNom;
  return { loin: loin && e.ou(loin.pos), ici: e.ou({ x: S.pos.x + 1.6, z: S.pos.z }), joues: Object.keys(apres).filter((n) => apres[n] > (avant[n] || 0)) };
});
ok(j.loin?.etouffe > 0.8, 'une créature derrière une porte close : étouffée'); ok(j.ici.etouffe < 0.25, 'ce qui est dans la pièce : net'); ok(j.joues.length >= 2, `la salle fait ses bruits (${j.joues.join(', ')})`);
ok(!err.length, `aucune erreur ${err.slice(0, 3).join(' | ')}`); await nav.close(); process.exit(echecs ? 1 : 0);
