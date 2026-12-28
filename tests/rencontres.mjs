// Rencontres : ce qu'on répond à bord a une suite à la base. Règles, sans navigateur. node tests/rencontres.mjs
import { existsSync } from 'node:fs';
import * as K from '../src/comptoir.js';
import { RENCONTRES } from '../data/rencontres.js';
import { VISITEURS_MAX } from '../data/comptoir.js';
import { GENS } from '../data/equipages.js';
import { secteursDepart } from '../src/secteurs.js';
import { phareDepart } from '../src/phareVivant.js';
let ko = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) ko++; };
const neuf = () => ({ ressources: { ferraille: 99, minerai: 99, echantillons: 99, donnees: 99, noyaux: 9 }, consommables: {}, modules: {}, expeditions: 1, expedition: { cargaison: {}, contamination: 0 }, journaux: [], secteurs: secteursDepart(), phare: phareDepart() });
const choixLies = Object.entries(GENS).flatMap(([q, G]) => Object.values(G.n).flatMap((n) => n.choix.filter((c) => c.lien).map((c) => [q, c])));
const liens = new Set([...choixLies.map(([, c]) => c.lien), ...RENCONTRES.flatMap((v) => v.choix.map((c) => c.lien)).filter(Boolean)]);
ok(RENCONTRES.every((v) => v.si.every((l) => liens.has(l))), 'chaque rencontre peut arriver : quelqu\'un donne le lien qu\'elle attend');
ok(RENCONTRES.every((v) => v.une && v.titre && v.texte.length < 420 && v.choix.length >= 2 && v.choix.some((c) => !c.cout) && v.choix.every((c) => c.texte && c.resultat)), 'chaque rencontre a toujours une réponse gratuite');
ok(RENCONTRES.every((v) => !v.qui || (GENS[v.qui] && existsSync(new URL(`../assets/visages/${v.qui}.webp`, import.meta.url)))), 'chaque visage existe');
ok(Object.values(GENS).every((G) => Object.entries(G.liens || {}).every(([l, n]) => liens.has(l) && G.n[n])), 'les conversations de quelqu\'un qu\'on connaît existent');

// Ade : oui, puis la suite au retour.
{ const e = neuf(), oui = GENS.ade.n.ou.choix.find((c) => c.lien === 'ade:oui'); ok(K.lier(e, oui.lien) && K.lie(e, 'ade:oui') && K.lie(e, 'ade') && !K.lie(e, 'ade:non'), '« Oui. Venez. » : la base s\'en souvient');
  ok(K.accueillir(e) === null, 'rien n\'arrive pendant l\'expédition'); e.expedition = null; const v = K.accueillir(e); ok(v?.id === 'r-familles', 'au retour, le Quatrième Enfant est à quai'); ok(K.accueillir(e) === null, 'une seule arrivée par retour');
  const f0 = K.frequentation(e), r = K.repondre(e, 'r-familles', 1); ok(r.ok && K.lie(e, 'familles:faille') && K.frequentation(e) > f0, 'les loger contre la faille : ils restent, l\'endroit se remplit');
  const vus = []; for (let i = 2; i < 9; i++) { e.expeditions = i; const w = K.accueillir(e); if (w) { vus.push([i, w.id]); K.repondre(e, w.id, w.choix.findIndex((c) => !c.cout)); } } const q = vus.find((x) => x[1] === 'r-compte'); ok(q && q[0] >= 3, `et Adé compte, deux sorties plus tard (${vus.map((x) => x.join(' ')).join(', ')})`);
  ok(!vus.some((x) => x[1] === 'r-familles'), 'une rencontre n\'arrive qu\'une fois');
  K.lier(e, 'familles:ici'); ok(K.lie(e, 'familles:ici') && !K.lie(e, 'familles:faille'), 'une seule réponse par sujet'); }
// Toutes les réponses de tous les équipages, longtemps : tout ce qui est attendu arrive, rien ne se bloque.
for (const variante of [0, 1]) {
  const e = neuf(); for (const [, c] of choixLies) if (!K.lie(e, c.lien.split(':')[0]) || variante) K.lier(e, c.lien); e.expedition = null; const vus = new Set(); let trop = false;
  for (let i = 2; i < 60; i++) { e.expeditions = i; const w = K.accueillir(e); if (w?.si) vus.add(w.id); if (e.comptoir.visiteurs.length > VISITEURS_MAX) trop = true; for (const x of [...e.comptoir.visiteurs]) { const V = K.visite(x.id), k = V.choix.findIndex((c) => c.lien); if (!K.repondre(e, x.id, k < 0 ? 0 : k).ok) K.repondre(e, x.id, V.choix.findIndex((c) => !c.cout)); } }
  const attendus = RENCONTRES.filter((v) => v.si.every((l) => K.lie(e, l))).map((v) => v.id); ok(!trop && attendus.length > 4 && attendus.every((id) => vus.has(id)), `${attendus.length} rencontres attendues, toutes venues (variante ${variante + 1})`);
}
// Sauvegarde : une ancienne partie, une partie abîmée.
{ const a = K.validerComptoir({ visiteurs: [{ id: 'r-familles', place: 1 }], faits: { 'r-large': 3 }, tour: 4 }), b = K.validerComptoir({ liens: { 'ade:oui': 3, 'inconnu:rien': 2, 'ade:non': 'x' } }), c = K.validerComptoir(JSON.parse(JSON.stringify(b)));
  ok(Object.keys(a.liens).length === 0 && a.visiteurs.length === 1 && a.faits['r-large'] === 3 && b.liens['ade:oui'] === 3 && !('inconnu:rien' in b.liens) && JSON.stringify(b) === JSON.stringify(c), 'sauvegarde : ancienne partie reprise, liens inconnus écartés'); }
console.log(ko ? `${ko} échec(s)` : 'Tout est bon.'); process.exit(ko ? 1 : 0);
