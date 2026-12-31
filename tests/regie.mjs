// La Régie : règles des ordres, sans navigateur. node tests/regie.mjs
import * as R from '../src/regie.js';
import { ORDRES, COTES, TEXTES_REGIE as T } from '../data/regie.js';
import { JOURNAUX } from '../data/textesAbordage.js';
import { nourrir } from '../src/coeur.js';
import { secteursDepart } from '../src/secteurs.js';
import { phareDepart } from '../src/phareVivant.js';
let ko = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) ko++; };
const neuf = () => ({ ressources: { ferraille: 0, minerai: 0, echantillons: 0, donnees: 0, noyaux: 0 }, modules: {}, expeditions: 0, journaux: [], secteurs: secteursDepart(), phare: phareDepart() });
const e = neuf(); R.suivre(e); let o = R.etatOrdre(e);
ok(o.ordre.id === 'reprise' && !o.pret && !R.transmettre(e).ok, 'premier ordre : sortir une fois, pas encore rempli');
e.expeditions = 1; R.suivre(e); ok(R.etatOrdre(e).pret, 'une sortie : rempli'); const r = R.transmettre(e);
ok(r.ok && e.ressources.ferraille === 20 && e.regie.remplis === 1 && R.etatOrdre(e).ordre.id !== 'reprise' && e.phare.journal.length === 1, 'transmis : payé, noté, un autre ordre arrive');
ok(!R.transmettre(e).ok, 'un ordre pas fini ne se transmet pas');
const vus = new Set(); let promus = 0, bloque = 0;
for (let i = 0; i < 60; i++) {
  e.expeditions += 1; e.secteurs.objectifs.push(`x${i}`); if (i < JOURNAUX.length) e.journaux.push(`j${i}`); R.suivre(e); o = R.etatOrdre(e); vus.add(o.ordre.id);
  if (!o.pret && o.ordre.genre === 'livrer') { const x = { ...e.ressources }; for (const k in e.ressources) e.ressources[k] = 0; const q = R.transmettre(e); if (q.ok || !q.manque) bloque++; e.ressources = x; for (const [k, n] of Object.entries(o.ordre.cout)) e.ressources[k] += n; }
  else if (o.ordre.compte === 'niveaux') { const avant = o.ordre.id; ok(R.changerOrdre(e).ok && R.etatOrdre(e).ordre.id !== avant, 'changer d\'ordre : un autre arrive'); }
  if (R.transmettre(e).promu) promus++;
}
ok(!bloque && Object.values(e.ressources).every((q) => q >= 0), 'livraison : jamais sans de quoi payer, jamais de réserve négative');
ok(promus === COTES.length - 1 && !R.cote(e).suite, `toutes les cotes s'atteignent (${R.cote(e).nom})`);
ok(ORDRES.filter((x) => x.boucle[0] === 0).every((x) => vus.has(x.id)), `tous les ordres sortent (${vus.size})`);
{ const f = neuf(); f.regie = { ...R.regieDepart(), remplis: 2, ordre: 'routes' }; f.coeur = { boucle: 0, faits: [] }; f.secteurs.objectifs = ['a']; R.suivre(f); f.secteurs.objectifs.push('b'); R.suivre(f); f.secteurs.gardiens = [1, 2, 3, 4]; ok(nourrir(f).ok, 'le coeur est nourri'); R.suivre(f); ok(f.regie.fait === 1, 'une boucle qui referme les secteurs ne retire rien'); f.secteurs.objectifs.push('c'); R.suivre(f); ok(R.etatOrdre(f).pret && R.lettre(f) === T.lettresBoucle[1], 'l\'ordre se finit après la boucle, et la lettre change'); }
{ const v = R.validerRegie({ remplis: -4, ordre: 'inconnu', fait: 9, vu: { sorties: 'x' }, dernier: { rien: 2 } }), w = R.validerRegie(undefined); ok(v.remplis === 0 && !v.ordre && v.fait === 0 && !Object.keys(v.dernier).length && w.remplis === 0, 'sauvegarde ancienne ou abîmée : repart proprement'); const c = JSON.parse(JSON.stringify(e.regie)); ok(JSON.stringify(R.validerRegie(c)) === JSON.stringify(c), 'sauvegarde relue à l\'identique'); }
console.log(ko ? `${ko} échec(s)` : 'Tout est bon.'); process.exit(ko ? 1 : 0);
