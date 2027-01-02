// Fabrique les bruitages du jeu, sans aucun enregistrement : node outils/bruitages/fabrique.mjs [--mesure] [--ecoute page.html]
// Écrit assets/bruits/banque.bin (tous les sons à la suite, 4 bits par échantillon) et banque.json (place de chacun), lus par
// src/sonsBanque.js. --mesure : affiche ce qu'on peut vérifier en chiffres. --ecoute : une page avec les versions à comparer.
// Le calcul se partage entre plusieurs fils ; le résultat ne dépend ni de leur nombre ni de leur ordre.
import { writeFileSync, readFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import * as M from './matiere.mjs';
import { SONS, BOUCLES, VERSIONS, GRAVES, CRETES } from './recettes.mjs';

const graine = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function un([genre, nom, v]) {
  if (genre === 'ecoute') { const y = M.finir(VERSIONS[nom][v][2](0, M.alea(graine(nom + v))), { pic: 0.85, grave: nom === 'saut' ? 0.66 : nom === 'moteurs' ? 0.5 : 0.42 }); return { b: M.serrer(y), n: y.length, sr: M.SR, m: M.mesure(y) }; }
  let y, sr = 32000; const r = M.alea(graine(`${nom}/${v}`));
  if (genre === 'boucle') { const [d, f, t = 32000] = BOUCLES[nom]; sr = t; y = M.niveau(M.boucler(M.equilibre(M.haut(f(d + 1, r), 26), GRAVES[nom] ?? 0.5), d), CRETES[nom] ?? 0.7); } else y = M.finir(SONS[nom][1](v, r), { grave: GRAVES[nom] ?? 0.5 });
  if (!y.every(Number.isFinite)) throw new Error(`${nom} ${v} : nombre invalide`);
  const x = M.reechantillonne(y, sr); return { b: M.serrer(x), n: x.length, sr, m: M.mesure(y) };
}
if (!isMainThread) { parentPort.on('message', (k) => parentPort.postMessage([k, un(workerData[k])])); } else {
  const args = process.argv.slice(2), ecoute = args.includes('--ecoute') && args[args.indexOf('--ecoute') + 1], filtre = args.find((a) => a.startsWith('--seul='))?.slice(7).split(',');
  const taches = ecoute ? Object.entries(VERSIONS).flatMap(([f, F]) => ['A', 'B', 'C'].filter((k) => F[k]).map((k) => ['ecoute', f, k])) : [...Object.entries(SONS).flatMap(([n, [c]]) => Array.from({ length: c }, (_, v) => ['son', n, v])), ...Object.keys(BOUCLES).map((n) => ['boucle', n, 0])].filter(([, n]) => !filtre || filtre.includes(n));
  const faits = Array(taches.length); let suite = 0, reste = taches.length;
  await new Promise((ok, ko) => { for (let i = 0; i < Math.min(taches.length, Math.max(1, Math.min(8, cpus().length - 2))); i++) { const w = new Worker(new URL(import.meta.url), { workerData: taches }); const donner = () => (suite < taches.length ? w.postMessage(suite++) : w.terminate()); w.on('message', ([k, f]) => { faits[k] = f; if (--reste === 0) ok(); donner(); }); w.on('error', ko); donner(); } });
  if (args.includes('--mesure')) taches.forEach(([, n, v], i) => { if (!v || ecoute) console.log(`${n}${ecoute ? ` ${v}` : ''}`.padEnd(20), Object.entries(faits[i].m).map(([k, x]) => `${k} ${x}`).join('  ')); });
  if (ecoute) {
    const sons = Object.fromEntries(taches.map(([, f, k], i) => [f + k, { n: faits[i].n, d: Buffer.from(faits[i].b).toString('base64') }])), familles = Object.entries(VERSIONS).map(([id, F]) => ({ id, titre: F.titre, quoi: F.quoi, versions: ['A', 'B', 'C'].filter((k) => F[k]).map((k) => ({ k, nom: F[k][0], quoi: F[k][1] })) }));
    writeFileSync(ecoute, readFileSync(new URL('./ecoute.html', import.meta.url), 'utf8').replace('/*DONNEES*/', () => `const FAMILLES=${JSON.stringify(familles)},SONS=${JSON.stringify(sons)},PAS=${JSON.stringify(M.PAS)},SAUTS=${JSON.stringify(M.SAUTS)},SR=${M.SR};`)); console.log(ecoute);
  } else if (!filtre) {
    const plan = {}, ICI = new URL('../../assets/bruits/', import.meta.url); let place = 0, total = 0; taches.forEach(([, n], i) => { const { b, n: l, sr } = faits[i]; (plan[n] ||= []).push([place, l, sr]); place += b.length; total += l / sr; });
    writeFileSync(new URL('banque.bin', ICI), Buffer.concat(faits.map((f) => f.b))); writeFileSync(new URL('banque.json', ICI), JSON.stringify(plan)); console.log(`${Object.keys(plan).length} sons, ${total.toFixed(0)} s, ${(place / 1048576).toFixed(2)} Mo`);
  }
  process.exit(0);
}
