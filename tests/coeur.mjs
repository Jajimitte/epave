// Règles du coeur et du comptoir, sans navigateur (moins d'une seconde) : node tests/coeur.mjs
import * as C from '../src/coeur.js';
import * as K from '../src/comptoir.js';
import { danger } from '../src/profondeur.js';
import { modificateurs } from '../src/modificateurs.js';
import { secteursDepart } from '../src/secteurs.js';
import { phareDepart } from '../src/phareVivant.js';
import { VISITES, VISITEURS_MAX } from '../data/comptoir.js';
import { BOUCLE_MAX, COEUR, DERNIERS_MOTS } from '../data/coeur.js';

let echecs = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) echecs++; };
const neuf = () => ({ ressources: { ferraille: 100, minerai: 40, echantillons: 20, donnees: 0, noyaux: 1 }, modules: {}, expeditions: 0, secteurs: { ...secteursDepart(), objectifs: ['s1a-epave', 's1b-survivant'] }, phare: phareDepart(), coeur: C.coeurDepart(), comptoir: K.comptoirDepart() });
const e = neuf(); C.accorder(e); const f0 = danger(5).force;
ok(!C.porteOuverte(e) && C.essaimage(e) === 0 && !C.nourrir(e).ok, 'au départ : porte soudée, aucune trace de l\'essaim, rien à nourrir');
e.secteurs.gardiens = [1, 2, 3]; ok(!C.nourrir(e).ok, 'trois verrous sur quatre : refusé');
let essaim = 0;
for (let b = 0; b < BOUCLE_MAX; b++) {
  e.secteurs.gardiens = [1, 2, 3, 4]; e.expedition = {}; ok(!C.nourrir(e).ok, 'en pleine expédition : refusé'); e.expedition = null;
  const avant = { ...e.ressources }, r = C.nourrir(e);
  ok(r.ok && !r.ne && C.boucle(e) === b + 1 && !e.secteurs.gardiens.length && !e.secteurs.objectifs.length, `boucle ${b + 1} : les secteurs se referment`);
  ok(Object.entries(COEUR.cadeau[b]).every(([id, q]) => e.ressources[id] === avant[id] + q), `boucle ${b + 1} : le cadeau est versé, rien n'est retiré`);
  ok(Math.abs(danger(5).force / f0 - (1 + COEUR.parBoucle.force * (b + 1))) < 0.02 && modificateurs(e).butin === COEUR.parBoucle.butin * (b + 1), `boucle ${b + 1} : ennemis plus forts, butin plus riche`);
  ok(C.essaimage(e) > essaim, `boucle ${b + 1} : l'essaim gagne`); essaim = C.essaimage(e);
}
ok(e.coeur.faits.includes('s1b-survivant'), 'ce qui a été fait reste acquis');
e.secteurs.gardiens = [1, 2, 3, 4]; const r = C.nourrir(e); ok(r.ne && C.eclos(e) && e.secteurs.gardiens.length === 4 && !C.nourrir(e).ok, 'dernière boucle : l\'éclosion, une seule fois');
ok(Object.values(DERNIERS_MOTS).every((m) => m.length === BOUCLE_MAX + 1 && m.every(Boolean)), 'chaque gardien a ses derniers mots à chaque boucle');
{ const x = C.validerCoeur({ boucle: 99, faits: ['inconnu', 's1a-epave'] }), y = C.validerCoeur(null); ok(x.boucle === BOUCLE_MAX && x.faits.length === 1 && y.boucle === 0, 'sauvegarde abîmée ou ancienne : remise d\'aplomb'); }
C.accorder(neuf()); ok(danger(5).force === f0, 'une autre partie ouverte ensuite : dangers d\'origine');

const g = neuf(); let vus = new Set(), max = 0, double = false, impaye = 0, trop = false;
for (let i = 1; i <= 60; i++) {
  g.expeditions = i; const v = K.accueillir(g); if (K.accueillir(g)) double = true; if (v) vus.add(v.id ?? v);
  max = Math.max(max, g.comptoir.visiteurs.length); if (new Set(g.comptoir.visiteurs.map((x) => x.place)).size !== g.comptoir.visiteurs.length) trop = true;
  if (i % 2) for (const w of [...g.comptoir.visiteurs]) { const V = K.visite(w.id); Object.assign(g.ressources, { ferraille: 0 }); const k = V.choix.findIndex((c) => c.cout?.ferraille); if (k >= 0 && K.repondre(g, w.id, k).ok) impaye++; Object.assign(g.ressources, { ferraille: 500, minerai: 500, echantillons: 500, donnees: 500, noyaux: 50 }); K.repondre(g, w.id, 0); }
}
ok(!double, 'une seule visite par expédition'); ok(max <= VISITEURS_MAX && !trop, `jamais plus de ${VISITEURS_MAX} à la fois, chacun sa place`); ok(!impaye, 'sans de quoi payer : refusé'); ok(vus.size >= 5, `des visites variées (${vus.size} sur ${VISITES.length})`);
ok(VISITES.every((v) => v.titre && v.texte && v.choix.length >= 2 && v.choix.some((c) => !c.cout) && v.choix.every((c) => c.texte && c.resultat)), 'chaque visite a toujours une réponse gratuite');
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon.'); process.exit(echecs ? 1 : 0);
