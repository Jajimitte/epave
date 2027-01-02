// Défauts de la relecture de la vague 3 (docs/revue-vague3.md), sans navigateur :
// node tests/revue-vague3.mjs. Points I1 (indice du nid-mère), I2 (sacrifice de l'IA),
// I4 (secteurs dans l'ordre), I6 (sauvegarde plus récente) et M1 (sons du chapitre).
// I3, I5 et l'écran titre demandent une page : vérifiés à la main, pas couverts ici.
import { readFileSync } from 'node:fs';

let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const essai = async (nom, fn) => { try { await fn(); } catch (e) { ok(false, `${nom} : ${e.message}`); } };

// Le strict nécessaire pour charger les modules du jeu dans Node.
const stock = new Map();
globalThis.localStorage = { getItem: (k) => stock.get(k) ?? null, setItem: (k, v) => stock.set(k, String(v)), removeItem: (k) => stock.delete(k) };
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.requestAnimationFrame = () => 0;
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
// Un élément de page factice : tout se lit, tout s'appelle, rien ne se passe.
const rien = () => new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : rien()), apply: () => rien(), set: () => true });
globalThis.Image = function () { return rien(); };
globalThis.document = { getElementById: rien, createElement: rien, querySelector: () => null, addEventListener() {}, documentElement: { classList: { add() {}, toggle() {} }, style: { setProperty() {} }, dataset: {} } };
console.warn = () => {};

const { partie } = await import('../src/sauvegarde.js');
const S = await import('../src/secteurs.js');
const { CRISES } = await import('../data/crises.js');
const { choisir, criseDepart } = await import('../src/crises.js');
const { SONS } = await import('../data/sons.js');
const { creerChapitreExpedition } = await import('../src/chapitreExpedition.js');

await essai('I1', () => {
  const L = S.SECTEURS_LISTE.flatMap((x) => x.galaxies).find((x) => x.objectifs.some((o) => o.type === 'nidmere'));
  const id = S.lieu(L.id).objectifs.find((o) => o.type === 'nidmere').id;
  partie.nouvelle();
  let ex = { cargaison: {} };
  const annonces = [], minuteurs = [], vrai = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms) => { minuteurs.push({ fn, ms }); return 0; };
  const c = creerChapitreExpedition({
    galaxie: () => ({ graine: S.lieu(L.id).graine, pois: [], sorties: [] }), expedition: () => ex, vaisseau: () => ({ x: 0, y: 0 }),
    etatPoi: () => 0, identifier() {}, journal() {}, fenetreOuverte: () => false, nomTouche: () => '',
    annoncer: (t) => annonces.push(t),
    api: { ajouterCargaison(r) { for (const [k, q] of Object.entries(r)) ex.cargaison[k] = (ex.cargaison[k] || 0) + q; return r; } },
  });
  try {
    c.arrivee();
    minuteurs.length = 0;
    c.bossVaincu({ type: 'nidmere', p: { objectif: id } });
    const enregistree = JSON.parse(stock.get('epave.partie'));
    ok(enregistree.secteurs.objectifs.includes(id), 'I1 : nid-mère abattu, indice enregistré tout de suite');
    ok(!annonces.length && minuteurs.some((m) => m.ms === 4500), 'I1 : l\'annonce attend la fin de la victoire');
    ex = null; // retour à la base avant l'annonce
    let erreur = null;
    for (const m of minuteurs.splice(0)) { try { m.fn(); } catch (e) { erreur = e; } }
    ok(!erreur, `I1 : retour à la base avant l'annonce, aucune erreur (${erreur?.message || ''})`);
  } finally { globalThis.setTimeout = vrai; }
});

await essai('I2', () => {
  partie.nouvelle();
  const e = partie.etat;
  e.ressources.donnees = 10; e.descente = { record: 5, balises: [5] };
  e.crise = { ...criseDepart(), active: { id: 'ia', choix: null, attentes: 0, jusqua: 0, quete: null, revenue: false, vue: true } };
  const r = choisir(e, 'sacrifice');
  ok(r.ok && e.ressources.donnees === 5 && e.descente.balises.length === 1, `I2 : sacrifice de l'IA, moitié des données (${e.ressources.donnees})`);
  ok(!CRISES.some((c) => /balise/.test(JSON.stringify(c))), 'I2, M3 : plus de balise dans les textes des crises');
});

await essai('I4', () => {
  const m = S.migrerSecteurs({ record: 12, balises: [10] });
  ok(m.gardiens.join() === '1,2' && [1, 2, 3].every((n) => S.ouvert({ secteurs: m }, n)), `I4 : balise 10 sans la 5, secteurs 1 et 2 libérés (${m.gardiens})`);
  ok(S.validerSecteurs({ gardiens: [2] }).gardiens.join() === '1,2', 'I4 : une partie déjà migrée avec un trou est réparée');
  ok(!S.validerSecteurs({ gardiens: [] }).gardiens.length && S.migrerSecteurs({ record: 1, balises: [] }).gardiens.length === 0, 'I4 : aucune libération sans gardien abattu');
  ok(S.migrerSecteurs({ record: 12, balises: [5, 10] }).gardiens.join() === '1,2', 'I4 : migration ordinaire inchangée');
});

await essai('I6', () => {
  partie.nouvelle();
  const code = partie.exporterCode();
  partie.copieDeSecours();
  const future = JSON.stringify({ ...partie.etat, version: 999, temoin: 'neuve' });
  stock.set('epave.partie', future);
  const intacte = () => stock.get('epave.partie') === future;
  ok(partie.etatStockage().principale === 'plus-recente', `I6 : sauvegarde plus récente reconnue (${partie.etatStockage().principale})`);
  partie.sauverMaintenant();
  ok(intacte(), 'I6 : l\'ancienne page n\'écrase pas la partie plus récente');
  stock.set('epave.partie', future);
  ok(!partie.restaurerCopie(0).ok && intacte(), 'I6 : restauration refusée');
  stock.set('epave.partie', future);
  ok(!partie.importerCode(code).ok && intacte(), 'I6 : import refusé');
  stock.set('epave.partie', future);
  ok(!partie.nouvelle() && intacte(), 'I6 : nouvelle partie refusée');
  stock.set('epave.partie', '{abîmée');
  ok(partie.etatStockage().principale === 'illisible' && partie.restaurerCopie(0).ok, 'I6 : une sauvegarde abîmée se restaure toujours');
  ok(partie.sauverMaintenant() && partie.charger(), 'I6 : écriture et lecture ordinaires inchangées');
});

await essai('M1', () => {
  const src = readFileSync(new URL('../src/chapitreExpedition.js', import.meta.url), 'utf8');
  const noms = ['indice', 'revelation', 'faisceau'];
  ok(noms.every((n) => src.includes(`'${n}'`) && SONS[n]), 'M1 : les trois sons du chapitre existent');
});

// Relecture de la vue visière (docs/revue-visiere.md).
const { validerExpeditionAbordage } = await import('../src/sauvegardeAbordage.js');
const { creerAbordage, butinVide } = await import('../src/abordage.js');
const { genererEpave } = await import('../src/abordageGen.js');

await essai('visière M1 M2', () => {
  const memo = (m) => validerExpeditionAbordage({ abordage: { graine: 5, butin: butinVide(), memo: m } }).abordage.memo;
  for (const m of ['|||0', 'r3|S,c0.1,d4|r5|1', '|r1|r5,r6|0']) ok(memo(m) === m, `M1, M2 : mémoire gardée (${m})`);
  for (const m of ['<b>|||0', 'r3', 42, null, '|r1||7']) ok(memo(m) === undefined, `M1, M2 : mémoire abîmée écartée (${m})`);
});

await essai('visière M6', () => {
  const epave = genererEpave(39595, 3), sas = epave.segments[epave.sas];
  let sorti = 0;
  const rien = () => {};
  const ab = creerAbordage({ epave, etat: { x: sas.cx + 1.2, y: sas.pont, pv: 50 }, persistant: { c: 0, v: '', o: '', m: '' }, stats: { pvMax: 100, batteries: 100, degats: 10, defense: 0 }, menace: 1, multButin: 1,
    hote: { journal: rien, chiffre: rien, tir: rien, mort: rien, entree: rien, ouvert: rien, chute: rien, changement: rien, sas: () => { sorti++; } } });
  ab.main.arriver(epave.sas); ab.sortir();
  ok(sorti === 1, 'M6 : sortir par le sas marche même loin du centre');
});

console.log(echecs ? `\n${echecs} échec(s)` : '\nTout est bon');
process.exit(echecs ? 1 : 0);
