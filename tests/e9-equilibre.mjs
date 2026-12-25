// Équilibre des boss (étape E9), sans navigateur : node tests/e9-equilibre.mjs [--detail]
// Simule le vrai combat (src/combat.js, src/boss.js) contre chaque boss, à 60 images par
// seconde, avec deux joueurs types :
// - « immobile » : reste là où le combat commence, le tir automatique fait tout (aucun réflexe) ;
// - « esquiveur » : s'écarte des zones rouges, des couloirs, des rayons et des projectiles
//   (au boost si besoin), et reste à portée.
// Les essaims ordinaires de l'amas sont retirés (on mesure le boss et ses renforts seuls).
// Améliorations « raisonnables » du Chantier à chaque palier (NIVEAUX ci-dessous). Vérifie :
// l'immobile gagne (coque restante > 0), l'esquiveur gagne nettement plus vite (au moins
// 20 % de temps en moins) et en perdant moins de coque. Compte les échecs, sort en erreur
// s'il y en a.
import { genererGalaxie } from '../src/galaxie.js';
import { creerCombat } from '../src/combat.js';
import { statsVaisseau } from '../src/statsVaisseau.js';
import { BOSS_TYPES } from '../data/boss.js';

const detail = process.argv.includes('--detail');
let echecs = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };

// Cas : boss, profondeur, niveaux de coque et de bouclier, armes montées.
const CAS = [
  { nom: 'nid-mère, profondeur 1, vaisseau de départ', type: 'nidmere', profondeur: 1, niveaux: { coque: 1, bouclier: 1 }, armes: ['canon', null] },
  { nom: 'nid-mère, profondeur 4, coque 2 bouclier 2', type: 'nidmere', profondeur: 4, niveaux: { coque: 2, bouclier: 2 }, armes: ['canon', 'laser'] },
  { nom: 'vaisseau-ruche, palier 5, coque 2 bouclier 2', type: 'gardien', profondeur: 5, niveaux: { coque: 2, bouclier: 2 }, armes: ['canon', 'laser'] },
  { nom: 'vaisseau-ruche, palier 5, canon seul, coque 3 bouclier 3', type: 'gardien', profondeur: 5, niveaux: { coque: 3, bouclier: 3 }, armes: ['canon', null] },
  { nom: 'nid-mère, palier 9, coque 3 bouclier 3', type: 'nidmere', profondeur: 9, niveaux: { coque: 3, bouclier: 3 }, armes: ['canon', 'laser'] },
  { nom: 'croiseur relevé, palier 10, coque 3 bouclier 3', type: 'gardien', profondeur: 10, niveaux: { coque: 3, bouclier: 3 }, armes: ['canon', 'laser'] },
  { nom: 'entité d\'écho, palier 15, coque 4 bouclier 4', type: 'gardien', profondeur: 15, niveaux: { coque: 4, bouclier: 4 }, armes: ['canon', 'laser'] },
  { nom: 'nid-mère, palier 19, coque 5 bouclier 5', type: 'nidmere', profondeur: 19, niveaux: { coque: 5, bouclier: 5 }, armes: ['canon', 'laser'] },
  { nom: 'la Source, palier 20, coque 5 bouclier 5', type: 'source', profondeur: 20, niveaux: { coque: 5, bouclier: 5 }, armes: ['canon', 'laser'] },
  // 0.22 : roquettes et arc. Les boss doivent rester de vrais combats, même avec trois armes.
  { nom: 'vaisseau-ruche, palier 5, canon et roquettes', type: 'gardien', profondeur: 5, niveaux: { coque: 2, bouclier: 2 }, armes: ['canon', 'roquettes'] },
  { nom: 'croiseur relevé, palier 10, canon et arc', type: 'gardien', profondeur: 10, niveaux: { coque: 3, bouclier: 3 }, armes: ['canon', 'arc'] },
  { nom: 'la Source, palier 20, canon, roquettes et arc', type: 'source', profondeur: 20, niveaux: { coque: 5, bouclier: 5 }, armes: ['canon', 'roquettes', 'arc'] },
];

function simuler(cas, joueur, graine) {
  const g = genererGalaxie(graine, cas.profondeur);
  const p = g.pois.find((q) => q.type === cas.type);
  const etat = { vaisseau: { niveaux: { coque: cas.niveaux.coque, bouclier: cas.niveaux.bouclier, radar: 1, scanner: 1, soute: 1, moteurs: 1 } } };
  const v = { x: 0, y: 0, vx: 0, vy: 0 };
  let tombe = false, fini = false, coupsCoque = 0, phases = 0, expositions = 0, vise = 0, images = 0;
  const c = creerCombat({
    vaisseau: v, stats: () => statsVaisseau(etat), armes: () => cas.armes, contamination: () => 20,
    multiplicateurButin: () => 1, rocherProche: () => null, rochersDetruits: new Set(),
    tirer() {}, exploser() {}, impact() {}, touche({ surCoque }) { coupsCoque += surCoque; }, chiffre() {}, minerai() {},
    butin: () => '', nidDetruit() {}, vieNid() {}, chute() { tombe = true; }, message() {},
    boss(ev) { if (ev === 'vaincu') fini = true; if (ev === 'phase') phases++; if (ev === 'expose') expositions++; },
  });
  c.charger(g, null);
  const b = c.boss.liste.find((x) => x.i === p.i);
  // Départ : à 600 du bord du boss.
  const ang = 0.7;
  v.x = p.x + Math.cos(ang) * (b.D.rayon + 600); v.y = p.y + Math.sin(ang) * (b.D.rayon + 600);
  const dt = 1 / 60;
  let t = 0;
  for (; t < 600 && !fini && !tombe; t += dt) {
    if (joueur === 'esquiveur') esquiver(c, b, v, dt);
    else { v.vx = 0; v.vy = 0; }
    v.x += v.vx * dt; v.y += v.vy * dt;
    // On mesure le boss seul : les essaims ordinaires de l'amas (pas ses renforts) sont retirés.
    for (let k = c.ennemis.length - 1; k >= 0; k--) if (!c.ennemis[k].id.startsWith('w')) { c.ennemis[k].pv = 0; c.ennemis.splice(k, 1); }
    c.maj(dt, { peutTirer: true, ennemisActifs: true, tirActif: false, tirAuto: true });
    images++; if (c.cible?.genre === 'boss') vise++;
  }
  return { t, gagne: fini, tombe, coque: c.coque, coqueMax: c.max().coque, coupsCoque, phases, expositions, vise: Math.round((vise / images) * 100) };
}

// Un joueur qui esquive : il fuit ce qui le menace, sinon garde sa distance (portée du canon).
function esquiver(c, b, v, dt) {
  let fx = 0, fy = 0, danger = false;
  for (const m of c.boss.marques) {
    if (!m.actif) continue;
    if (m.forme === 'disque' && m.prog < 1) {
      const dx = v.x - m.x, dy = v.y - m.y, d = Math.hypot(dx, dy) || 1;
      if (d < m.r + 70) { fx += (dx / d) * 3; fy += (dy / d) * 3; danger = true; }
    } else if (m.forme === 'couloir' || m.forme === 'rayon') {
      const cs = Math.cos(m.angle), sn = Math.sin(m.angle);
      const px = v.x - m.x, py = v.y - m.y, l = px * cs + py * sn, d = -px * sn + py * cs;
      if (m.forme === 'rayon') {
        // S'éloigner du rayon dans le sens où il ne tourne pas, ou fuir hors de sa longueur.
        if (l > 0 && l < m.longueur + 60 && Math.abs(d) < 420) { const s = Math.sign(d) || 1; fx += -sn * s * 3; fy += cs * s * 3; danger = true; }
      } else if (l > -100 && l < m.longueur + 100 && Math.abs(d) < m.largeur / 2 + 90) { const s = Math.sign(d) || 1; fx += -sn * s * 3; fy += cs * s * 3; danger = true; }
    }
  }
  for (const p of c.boss.projectiles) {
    if (!p.actif) continue;
    const dx = v.x - p.x, dy = v.y - p.y, d = Math.hypot(dx, dy);
    if (d > 380) continue;
    const vn = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / vn, uy = p.vy / vn;
    if (dx * ux + dy * uy < 0) continue; // il s'éloigne
    const lat = -dx * uy + dy * ux;
    if (Math.abs(lat) > p.rayon + 60) continue;
    const s = Math.sign(lat) || 1;
    fx += -uy * s * 2; fy += ux * s * 2; danger = true;
  }
  // Distance au bord du boss : entre 420 et 620.
  const dx = v.x - b.x, dy = v.y - b.y, d = Math.hypot(dx, dy) || 1, bord = d - b.D.rayon;
  const vers = bord > 620 ? -1 : bord < 420 ? 1 : 0;
  fx += (dx / d) * vers * (danger ? 0.5 : 1); fy += (dy / d) * vers * (danger ? 0.5 : 1);
  const n = Math.hypot(fx, fy);
  const vit = danger ? 750 : 300;
  const k = Math.min(1, dt * 6);
  v.vx += ((n ? (fx / n) * vit : 0) - v.vx) * k; v.vy += ((n ? (fy / n) * vit : 0) - v.vy) * k;
}

for (const cas of CAS) {
  const graines = [1063, 2207, 3301];
  const res = { immobile: [], esquiveur: [] };
  for (const gr of graines) for (const j of Object.keys(res)) res[j].push(simuler(cas, j, gr));
  const moy = (l, f) => l.reduce((a, x) => a + f(x), 0) / l.length;
  const im = res.immobile, es = res.esquiveur;
  const tI = moy(im, (r) => r.t), tE = moy(es, (r) => r.t);
  const cI = moy(im, (r) => r.coque / r.coqueMax), cE = moy(es, (r) => r.coque / r.coqueMax);
  console.log(`— ${cas.nom} : immobile ${tI.toFixed(0)} s, coque ${(cI * 100).toFixed(0)} % (${im.map((r) => (r.gagne ? 'G' : r.tombe ? 'T' : '?')).join('')}) ; esquiveur ${tE.toFixed(0)} s, coque ${(cE * 100).toFixed(0)} % (${es.map((r) => (r.gagne ? 'G' : r.tombe ? 'T' : '?')).join('')}), ${moy(es, (r) => r.expositions).toFixed(1)} expositions`);
  if (detail) for (const j of Object.keys(res)) for (const r of res[j]) console.log(`    ${j} : ${JSON.stringify({ ...r, t: Math.round(r.t), coque: Math.round(r.coque) })}`);
  ok(im.every((r) => r.gagne && r.coque > 0), `${cas.nom} : sans réflexe, on gagne (coque restante ${(cI * 100).toFixed(0)} %)`);
  ok(es.every((r) => r.gagne) && tE <= tI * 0.8, `${cas.nom} : en esquivant, nettement plus vite (${tE.toFixed(0)} s contre ${tI.toFixed(0)} s)`);
  ok(cE > cI, `${cas.nom} : en esquivant, moins de coque perdue (${(cE * 100).toFixed(0)} % contre ${(cI * 100).toFixed(0)} %)`);
  ok(tI >= 25 && tI <= 180, `${cas.nom} : durée raisonnable sans esquiver (${tI.toFixed(0)} s)`);
}
console.log(echecs ? `${echecs} échec(s).` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
