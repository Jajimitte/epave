// Banc d'équilibrage par joueurs simulés, sans navigateur ni rendu :
//   node tests/sim/banc.mjs [--parties=10] [--profils=prudent,fonceur,optimiseur]
//                           [--json=fichier.json] [--detail] [--graine=1]
// Joue des parties complètes du chapitre 1 (secteur 1 : indices, gardien, faisceau) avec trois
// profils (tests/sim/profils.mjs) et des graines différentes (choix du joueur : greffes,
// arrêts aux coupures de distorsion, critiques...). Les galaxies du secteur sont fixes (EC :
// graines fixes), comme dans le jeu. Affiche les chiffres par profil ; --json écrit tout
// (chaque partie, ses événements) ; --detail affiche le journal de chaque partie.
// Moteur : tests/sim/moteur.mjs (ce qui vient du vrai jeu et ce qui est modélisé y est dit).
import { writeFileSync } from 'node:fs';
import { jouerPartie } from './partie.mjs';
import { PROFILS } from './profils.mjs';

const arg = (nom, defaut) => { const a = process.argv.find((x) => x.startsWith(`--${nom}=`)); return a ? a.slice(nom.length + 3) : defaut; };
const N = Number(arg('parties', 10));
const premiere = Number(arg('graine', 1));
const profils = arg('profils', 'prudent,fonceur,optimiseur').split(',');
const detail = process.argv.includes('--detail');
const fichier = arg('json', null);

const h = (s) => (s === null || s === undefined ? '—' : `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')}`);
const mn = (s) => (s === null || s === undefined ? '—' : `${Math.round(s / 60)} min`);
const med = (l) => { const x = l.filter((v) => v !== null && v !== undefined).sort((a, b) => a - b); if (!x.length) return null; const k = x.length >> 1; return x.length % 2 ? x[k] : (x[k - 1] + x[k]) / 2; };
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const mm = (l) => { const x = l.filter((v) => v !== null && v !== undefined); return x.length ? `${Math.round(Math.min(...x))}–${Math.round(Math.max(...x))}` : '—'; };

const tout = {};
const debut = Date.now();
for (const id of profils) {
  const P = PROFILS[id];
  const parties = [];
  for (let k = 0; k < N; k++) {
    const m = jouerPartie(P, premiere + k);
    parties.push(m);
    if (detail) { console.log(`\n--- ${P.nom}, graine ${m.graine}`); console.log(m.evenements.join('\n')); }
  }
  tout[id] = parties;
}

console.log(`\nBanc d'équilibrage : ${N} parties par profil, ${((Date.now() - debut) / 1000).toFixed(1)} s de calcul.\n`);
const resume = {};
for (const [id, parties] of Object.entries(tout)) {
  const P = PROFILS[id];
  const finies = parties.filter((m) => m.tChapitre !== null);
  const duree = (m) => m.tChapitre ?? m.t;
  const parHeure = (r) => parties.map((m) => (m.gains[r] / duree(m)) * 3600);
  const causes = {};
  for (const m of parties) for (const x of m.morts) causes[x.cause] = (causes[x.cause] || 0) + 1;
  const morts = parties.reduce((n, m) => n + m.morts.length, 0);
  const mortsP1 = parties.reduce((n, m) => n + m.morts.filter((x) => x.profondeur === 1).length, 0);
  const injustes = parties.flatMap((m) => m.morts.filter((x) => x.injuste).map((x) => `${x.cause} p${x.profondeur} (${x.coque2s} % 2 s avant)`));
  const chutesH = parties.reduce((n, m) => n + m.chutesHeros.length, 0);
  const tempsMorts = parties.map((m) => m.tempsMorts.reduce((a, b) => a + b.duree, 0));
  const genresMorts = {};
  for (const m of parties) for (const x of m.tempsMorts) { const k = x.quoi; genresMorts[k] = (genresMorts[k] || 0) + x.duree; }
  const finalRes = (r) => moy(parties.map((m) => m.final.ressources[r]));
  const gains = (r) => moy(parties.map((m) => m.gains[r]));
  const dep = (r) => moy(parties.map((m) => m.depenses[r]));
  const R = {
    nom: P.nom, parties: parties.length, finies: finies.length,
    chapitre: { mediane: med(finies.map((m) => m.tChapitre)), plage: mm(finies.map((m) => m.tChapitre / 60)) },
    parHeure: Object.fromEntries(['ferraille', 'minerai', 'echantillons', 'donnees', 'noyaux'].map((r) => [r, Math.round(med(parHeure(r)) * 10) / 10])),
    tLaser: { mediane: med(parties.map((m) => m.tLaser)), sans: parties.filter((m) => m.tLaser === null).length },
    morts, mortsP1, injustes, causes, chutesHeros: chutesH,
    retours: Object.entries(parties.flatMap((m) => m.retours.map((r) => r.raison)).reduce((o, k) => { o[k] = (o[k] || 0) + 1; return o; }, {})),
    expeditions: med(parties.map((m) => m.expeditions)),
    gardien: { tentatives: med(parties.map((m) => m.gardien.tentatives)), essais: parties.flatMap((m) => m.gardien.essais) },
    stock: Object.fromEntries(['ferraille', 'minerai', 'echantillons', 'donnees', 'noyaux'].map((r) => [r, { gagne: Math.round(gains(r)), depense: Math.round(dep(r)), reste: Math.round(finalRes(r)) }])),
    tempsMorts: { mediane: med(tempsMorts), genres: Object.fromEntries(Object.entries(genresMorts).map(([k, v]) => [k, Math.round(v / parties.length)])) },
    temps: Object.fromEntries(Object.keys(parties[0].temps).map((k) => [k, Math.round(moy(parties.map((m) => m.temps[k] / 60)))])),
    farm: Math.round(moy(parties.map((m) => (m.farm || 0) / 60))),
    coupures: med(parties.map((m) => m.coupures)),
    crises: parties.flatMap((m) => m.crises.map((c) => `${c.id}:${c.choix}${c.gueri ? '+' : ''}`)),
    blocages: parties.flatMap((m) => m.blocages.map((b) => `graine ${m.graine} : ${b.raison}`)),
    niveauxFinaux: parties.map((m) => Object.values(m.final.niveaux).join('')),
    herosFinal: med(parties.map((m) => m.final.heros)),
    greffes: med(parties.map((m) => m.greffes)),
    sources: (() => { const o = {}; for (const m of parties) for (const [src, r] of Object.entries(m.sources || {})) for (const [id, q] of Object.entries(r)) { o[src] ||= {}; o[src][id] = (o[src][id] || 0) + q / parties.length; } for (const r of Object.values(o)) for (const id of Object.keys(r)) r[id] = Math.round(r[id]); return o; })(),
    phareSansAchat: `${parties.reduce((n, m) => n + m.phareSansAchat, 0)}/${parties.reduce((n, m) => n + m.phareVisites, 0)}`,
  };
  resume[id] = R;
  console.log(`== ${P.nom} : ${R.finies}/${R.parties} chapitres finis ; durée médiane ${h(R.chapitre.mediane)} (plage ${R.chapitre.plage} min), ${R.expeditions} expéditions`);
  console.log(`   gains par heure (médiane) : ferraille ${R.parHeure.ferraille}, minerai ${R.parHeure.minerai}, échantillons ${R.parHeure.echantillons}, données ${R.parHeure.donnees}, noyaux ${R.parHeure.noyaux}`);
  console.log(`   laser acheté après ${mn(R.tLaser.mediane)} (jamais : ${R.tLaser.sans}) ; morts ${R.morts} (profondeur 1 : ${R.mortsP1}, injustes : ${R.injustes.length}) ${JSON.stringify(R.causes)} ; héros à terre ${R.chutesHeros}`);
  console.log(`   gardien : ${R.gardien.tentatives} tentatives (médiane) ; retours ${JSON.stringify(Object.fromEntries(R.retours))}`);
  console.log(`   ramassé par source (moyenne par partie) : ${Object.entries(R.sources).map(([k, r]) => `${k} ${Object.entries(r).map(([id, q]) => `${q} ${id}`).join(', ')}`).join(' ; ')}`);
  console.log(`   stock (gagné / dépensé / reste) : ${Object.entries(R.stock).map(([k, v]) => `${k} ${v.gagne}/${v.depense}/${v.reste}`).join(' ; ')}`);
  console.log(`   temps (min, moyenne) : ${Object.entries(R.temps).map(([k, v]) => `${k} ${v}`).join(', ')}, s'équiper ${R.farm}`);
  console.log(`   temps sans rien d'utile : ${mn(R.tempsMorts.mediane)} (médiane) ${JSON.stringify(R.tempsMorts.genres)} ; Phare sans achat ${R.phareSansAchat}`);
  console.log(`   niveaux finaux (coque bouclier radar scanner soute moteurs) : ${R.niveauxFinaux.join(' ')} ; héros niv. ${R.herosFinal} ; greffes ${R.greffes}`);
  if (R.crises.length) console.log(`   crises : ${R.crises.join(', ')}`);
  if (R.injustes.length) console.log(`   morts injustes (coque ≥ 30 % deux secondes avant) : ${R.injustes.join(', ')}`);
  for (const b of R.blocages) console.log(`   BLOCAGE ${b}`);
  console.log('');
}
if (fichier) {
  writeFileSync(fichier, JSON.stringify({ date: new Date().toISOString(), parties: N, resume, detail: tout }, null, 1));
  console.log(`Écrit : ${fichier}`);
}
