// Rien ne se prépare en pleine partie : une matière compilée au premier regard fige l'image sur une vraie carte graphique.
// On fait le tour de l'épave, puis une mission du vaisseau, et on compte les matières nouvelles. node tests/accrocs.mjs
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
const PORT = Number(process.env.EPAVE_PORT) || 8899; await demarrerServeur(PORT); const nav = await lancerNavigateur(), erreurs = [];
let echecs = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
async function essai(quoi, jouer) {
  const p = await (await nav.newContext({ viewport: { width: 320, height: 180 } })).newPage(); p.on('pageerror', (e) => erreurs.push(e.stack));
  await p.goto(`http://localhost:${PORT}/?essai=${quoi}`); await p.click('#essai [data-mode=direct]');
  await p.waitForFunction((q) => (q === 'cockpit' ? window.ESSAI?.etat : window.ESSAI?.visiere?.essai) && document.querySelector('#essai .porte').hidden, quoi, { timeout: 90000 });
  // Seul le nombre de matières compte : on ne dessine pas vraiment, pour aller vite.
  await p.evaluate((q) => {
    window.requestAnimationFrame = () => 0; const R = window.RENDU = q === 'cockpit' ? ESSAI.visiere.atelier.renderer : ESSAI.visiere.essai.moteur.renderer, gl = R.getContext(), dessin = R.renderBufferDirect; window.NEUVES = []; let n = R.info.programs.length;
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'blitFramebuffer']) gl[f] = () => {};
    R.renderBufferDirect = function (cam, sc, g, mat, o) { const r = dessin.apply(this, arguments); if (R.info.programs.length !== n) { n = R.info.programs.length; NEUVES.push(`${mat.type} ${mat.name || o.material?.name || o.name}`); } return r; };
  }, quoi);
  const r = await p.evaluate(jouer); r.neuves = await p.evaluate(() => NEUVES); await p.close(); return r;
}
const e = await essai('combat', () => {
  const v = ESSAI.visiere, x = v.essai, vus = new Set(); let images = 0; const tour = (n) => { for (let j = 0; j < n; j++, images++) { x.S.yaw += 0.12; x.S.yawT = x.S.yaw; v.image(1 / 60, true); } };
  for (const h of x.monde.HOT) { const a = Math.round(h.o.position.x / 4), b = Math.round(h.o.position.z / 4), k = `${a},${b}`; if (vus.has(k)) continue; vus.add(k); try { x.regarder(a, b, 0); } catch { continue; } tour(54); }
  // Puis un combat contre chaque sorte, jusqu'à la mort, avec fusée et leurre.
  const S = x.S, morts = [], pas = (n) => { for (let j = 0; j < n; j++, images++) v.image(1 / 30, true); }; for (const o of x.mobs) o.e.pv = Math.max(o.e.pv, 1);
  for (const type of ['rejeton', 'carcasse', 'sentinelle']) {
    const m = x.mobs.find((q) => q.type === type && q.state !== 'mort'); if (!m) continue; const cx = Math.round(m.pos.x / 4), cz = Math.round(m.pos.z / 4), z = x.N.lab(cx, cz), c = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [cx + a, cz + b]).find((q) => x.N.lab(...q) === z); x.regarder(...c, 0); x.combat('alerte', m.zone); pas(10); x.direct.essai.fusee?.(); pas(10); x.direct.essai.leurre?.(); pas(10);
    for (let i = 0; i < 900 && m.state !== 'mort'; i++) { ESSAI.ab.heros.pv = ESSAI.ab.heros.pvMax; x.direct.essai.P.balles = 14; m.e.pv = Math.min(m.e.pv, 6); const dx = m.pos.x - S.pos.x, dz = m.pos.z - S.pos.z; S.yaw = S.yawT = Math.atan2(-dx, -dz); S.tang = Math.atan2(m.mk.g.position.y + x.creatures.hauteur(m) - 1.62 + x.direct.yeux, Math.hypot(dx, dz)); x.direct.souris(0, i % 8 < 4); pas(1); }
    x.direct.souris(0, false); if (m.state === 'mort') morts.push(type); pas(80);
  }
  return { images, salles: vus.size, morts: morts.join(' ') };
});
ok(e.images > 400, `tour de l'épave (${e.salles} endroits, ${e.images} images)`); ok(e.morts.split(' ').length === 3, `une de chaque sorte abattue (${e.morts})`); ok(!e.neuves.length, `épave : aucune matière préparée en pleine partie ${e.neuves.join(', ')}`);
const c = await essai('cockpit', () => { let images = 0; const etapes = new Set(); for (let i = 0; i < 1500 && ESSAI.etat; i++, images++) { if (i === 200) { const s = ESSAI.etat; s.p.set(-400, 200, -300); s.etape = 'calme'; s.sort = 'chasse'; s.minute = 0; } // ils attaquent
  ESSAI.etat.yaw += 0.02; etapes.add(ESSAI.etat.etape); ESSAI.avancer(0.05, 0.05); ESSAI.dessiner(); } return { images, etapes: [...etapes].join(' ') }; });
ok(c.images > 1000 && /chasse/.test(c.etapes), `mission du vaisseau, attaque comprise (${c.etapes})`); ok(!c.neuves.length, `vaisseau : aucune matière préparée en pleine partie ${c.neuves.join(', ')}`);
ok(!erreurs.length, `aucune erreur ${erreurs.slice(0, 2).join(' | ')}`); await nav.close(); process.exit(echecs ? 1 : 0);
