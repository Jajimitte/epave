// Règles de la vue visière, sans navigateur : node tests/visiere-jeu.mjs
// 1. Plans : 600 épaves (graines et profondeurs variées) : tout est atteignable, chaque caisse,
//    console et ennemi du plan est posé, le disjoncteur n'est jamais derrière sa porte.
// 2. Équilibre : un joueur prudent (il écoute, attaque par surprise, ferme les portes) et un
//    joueur pressé fouillent des épaves entières, avec les vrais chiffres du jeu.
import { genererEpave, genererEnnemis } from '../src/abordageGen.js';
import { creerNiveau, DIRS, cleArete } from '../src/visiereNiveau.js';
import { creerRegles } from '../src/visiereRegles.js';
import { creerAbordage } from '../src/abordage.js';
import { danger } from '../src/profondeur.js';
import { COMBAT, EQUIPEMENT_SORTIE } from '../data/visiere.js';
import { ENNEMIS_ABORDAGE } from '../data/ennemisAbordage.js';

let echecs = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
const dessin = (N) => Array.from({ length: N.H }, (_, z) => Array.from({ length: N.L }, (_, x) => N.zones[N.lab(x, z)]?.t || '.').join('')).join('\n');

let isolees = 0, oublis = 0, coince = 0, memes = 0, verrous = 0, purges = 0, caches = 0, doublons = 0, total = 0;
for (let g = 1; g <= 600; g++) {
  const prof = 1 + (g % 20), e = genererEpave(g * 7919, prof), en = genererEnnemis(e, prof, g % 100);
  const N = creerNiveau(e, en), N2 = creerNiveau(genererEpave(g * 7919, prof), en), R = creerRegles(N);
  total++;
  if (JSON.stringify(N.poses) === JSON.stringify(N2.poses) && dessin(N) === dessin(N2)) memes++;
  const { x, z } = N.depart;
  for (const zo of Object.values(N.zones)) for (const c of zo.cases) if (!R.chemin(x, z, ...c, { verrous: true })) isolees++;
  if (N.verrou) { verrous++; const k = N.poses.find((p) => p.genre === 'courant'); if (!k || !R.chemin(x, z, k.x, k.z)) coince++; }
  if (N.purge) purges++;
  caches += N.poses.filter((p) => p.genre.startsWith('cache')).length;
  const poses = new Set(N.poses.map((p) => p.id));
  for (const s of e.segments) { for (const c of s.caisses) if (!poses.has(c.id)) oublis++; if (s.console && !poses.has(s.console.id)) oublis++; }
  const murs = N.poses.filter((p) => p.dir !== undefined).map((p) => `${p.x},${p.z},${p.dir}`);
  if (new Set(murs).size !== murs.length) doublons++;
}
ok(memes === total, `même graine, même vaisseau (${memes}/${total})`);
ok(isolees === 0, `toutes les cases sont atteignables (${isolees} isolées)`);
ok(oublis === 0, `toutes les caisses et consoles sont posées (${oublis} oubliées)`);
ok(doublons === 0, 'jamais deux objets sur le même mur');
ok(coince === 0 && verrous > total * 0.1, `disjoncteur toujours atteignable (${verrous} épaves sans courant sur ${total})`);
console.log(`info ${purges} épaves avec purge, ${caches} caches`);
if (process.argv.includes('--plan')) for (const g of [3, 8, 21]) console.log(dessin(creerNiveau(genererEpave(g * 7919, 1 + g)))+ '\n');

// --- Joueur simulé -------------------------------------------------------------------------
function jouer(graine, prof, { prudent, stats }) {
  const epave = genererEpave(graine, prof), hote = { journal() {}, chiffre() {}, tir() {}, mort() {}, entree() {}, ouvert() {}, chute() {}, sas() {}, changement() {} };
  const ab = creerAbordage({ epave, etat: {}, persistant: { c: 15 }, stats, menace: danger(prof).force * 1.05, hote });
  const N = creerNiveau(epave, ab.ennemis), R = creerRegles(N), h = ab.heros;
  let stim = 2, combats = 0, tours = 0;
  const sac = { fusee: EQUIPEMENT_SORTIE.fusee, leurre: EQUIPEMENT_SORTIE.leurre };
  for (const zo of Object.values(N.zones)) {
    if (zo.seg < 0 || !zo.id.startsWith('r')) continue;
    if (h.pv <= 0) break;
    let mobs = N.mobs.filter((m) => m.zone === zo.id).map((m) => ({ id: m.e.id, type: m.e.type, x: m.x, z: m.z, e: m.e, get pv() { return m.e.pv; } }));
    let pos = N.caseDe(zo.seg);
    if (!mobs.length) continue;
    combats++;
    const c = { heros: pos, mobs, plan: [], fermees: new Set(), aveugles: new Set(prudent ? mobs.map((m) => m.id) : []), pa: prudent ? COMBAT.pa : COMBAT.paEmbuscade, fusees: sac.fusee, leurres: sac.leurre, tir: Math.round(stats.degats), degats: (t) => ab.main.degatsRecus(ENNEMIS_ABORDAGE[t].degats * COMBAT.degatsTour), resiste: {} };
    for (let t = 0; t < 40 && mobs.length && h.pv > 0; t++) {
      tours++;
      // Glouton : à chaque point d'action, l'action qui laisse le moins de dégâts, puis le moins de vie ennemie.
      c.plan = [];
      for (;;) {
        const st = R.simuler(c);
        if (st.pa <= 0) break;
        const choix = [];
        for (const m of mobs) if (R.tirable(m, st)) choix.push({ t: 'tir', m: m.id, cost: 1 });
        if (prudent) {
          for (const [x, z] of R.reculs(c, st)) choix.push({ t: 'recul', x, z, cost: 1 });
          for (const k in R.portes) if (R.portePrete(k, st)) choix.push({ t: 'porte', k, cost: 1 });
          if (st.fusees > 0) choix.push({ t: 'fusee', cost: 1 });
        }
        const note = (s) => s.degats * 1.2 + Object.values(s.pv).reduce((n, v) => n + Math.max(0, v), 0) * 0.5;
        let mieux = null, nm = Infinity;
        for (const a of choix) { c.plan.push(a); const n = note(R.simuler(c)) + (a.t === 'fusee' ? 8 : a.t === 'tir' ? 0 : 4); c.plan.pop(); if (n < nm) { nm = n; mieux = a; } }
        if (!mieux) break;
        c.plan.push(mieux);
      }
      const st = R.simuler(c);
      for (const m of mobs) { const n = m.pv - st.pv[m.id]; if (n > 0) ab.main.tirer(m.e, n); }
      sac.fusee = c.fusees = st.fusees; c.fermees = st.fermees; c.heros = [st.px, st.pz];
      const cognees = new Set();
      for (const I of st.intentions) {
        [I.m.x, I.m.z] = I.path.at(-1);
        if (I.bang && !cognees.has(I.bang)) { cognees.add(I.bang); c.resiste[I.bang] = (c.resiste[I.bang] ?? COMBAT.porteTient) - 1; if (c.resiste[I.bang] <= 0) R.portes[I.bang].casse = true; }
        if (I.atk) ab.main.subir(ENNEMIS_ABORDAGE[I.m.type].degats * COMBAT.degatsTour, null);
      }
      mobs = c.mobs = mobs.filter((m) => !m.e.mort);
      c.aveugles = new Set(); c.pa = COMBAT.pa;
      if (R.semes(c)) break;
    }
    while (h.pv > 0 && stim && h.pv <= h.pvMax - 45) { stim--; h.pv = Math.min(h.pvMax, h.pv + 40); }
  }
  return { mort: h.pv <= 0, pv: Math.max(0, h.pv / h.pvMax), stim: 2 - stim, combats, tours };
}
const base = { pvMax: 100, degats: 10, defense: 0, batteries: 200, vitesse: 1 };
const mene = { pvMax: 170, degats: 30, defense: 8, batteries: 300, vitesse: 1 };
const resume = (nom, prof, o) => {
  const l = Array.from({ length: 300 }, (_, k) => jouer(9001 + k * 131, prof, o)), moy = (f) => l.reduce((n, x) => n + f(x), 0) / l.length;
  const r = { morts: moy((x) => x.mort), pv: moy((x) => x.pv), combats: moy((x) => x.combats), tours: moy((x) => x.tours / Math.max(1, x.combats)), stim: moy((x) => x.stim) };
  console.log(`info ${nom}, profondeur ${prof} : chutes ${Math.round(r.morts * 100)} %, santé à la fin ${Math.round(r.pv * 100)} %, ${r.combats.toFixed(1)} combats de ${r.tours.toFixed(1)} tours, ${r.stim.toFixed(1)} stimpak`);
  return r;
};
const p1 = resume('prudent', 1, { prudent: true, stats: base }), v1 = resume('pressé', 1, { prudent: false, stats: base });
const p8 = resume('prudent équipé', 8, { prudent: true, stats: mene }), v8 = resume('pressé équipé', 8, { prudent: false, stats: mene });
ok(p1.morts < 0.12, 'débutant prudent : il finit presque toujours l\'épave');
ok(v1.morts > p1.morts + 0.1, 'foncer sans écouter coûte cher');
ok(p8.morts < 0.2, 'profondeur 8, équipé et prudent : jouable');
console.log(echecs ? `${echecs} échec(s).` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
