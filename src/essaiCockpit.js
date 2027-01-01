// Essai jouable du poste de pilotage : page du jeu ouverte avec ?essai=cockpit (index.html).
// Une seule suite, sans coupure ni sauvegarde : le poste (src/poste.js), et l'épave fouillée en direct
// (src/visiere.js) dans le même écran.

import { reglages } from './reglages.js';
import './audio.js';
import { jouerSon, sonContinu } from './sons.js';
import { genererEpave } from './abordageGen.js';
import { creerAbordage, dernierMot } from './abordage.js';
import { menace } from './combat.js';
import { creerPoste } from './poste.js';
import { creerPorte, compter, arme, avecArme, choisirArme, toutesArmes } from './essaiPorte.js';
import { creerTactile, boutonsEpave, auDoigt, motsAuDoigt } from './tactile.js';
import { DOIGT } from '../data/essais.js';
import { TEXTES as TX } from '../data/cockpit.js';
import { TEXTES_DIRECT } from '../data/combatDirect.js';
import { TEXTES_VISIERE } from '../data/visiere.js';
import { DESTINS } from '../data/destins.js';

const SORTIE = { epave: 5933, destins: ['froid', 'lutte', 'feu', 'chair'], profondeur: 3, contamination: 25, stats: { pvMax: 110, degats: 12, defense: 1, porteeLampe: 8, batteries: 200, vitesse: 100 } };
const P = creerPorte({ nom: 'cockpit', direct: TX.direct, calme: TX.calme, touches: TX.touches }), { racine, porte, boutons, annoncer } = P;

let sorties = 0, visiere = null, ab = null, mode = 'calme', avant = 0, epaveSon = null;
const poste = creerPoste({ racine, indice: () => DESTINS[SORTIE.destins[sorties % SORTIE.destins.length]].releve, enPause: () => !porte.hidden || Boolean(doigt && doigt.debout), calme: () => mode === 'calme', entrer, armes: () => ({ possedes: toutesArmes, porte: arme() }), armer: choisirArme, trouve: (n) => { compte.ferraille = (compte.ferraille || 0) + n; }, fin: (quoi, essaim) => { compte.essaim = essaim; annoncer(...TX.fin, bilan()); } });
// Au doigt : assis, l'invite au centre fait tout ; debout et dehors, le manche ; à la tourelle, « Tirer ».
const E = () => (poste.actif && !poste.dedans ? poste.etat : null), assis = () => E()?.assis && !E().tour && !E().vide;
if (auDoigt()) { motsAuDoigt(TX, DOIGT.mots.cockpit); motsAuDoigt(TEXTES_DIRECT, DOIGT.mots.combat); motsAuDoigt(TEXTES_VISIERE, DOIGT.mots.visiere); }
const doigt = auDoigt() && creerTactile({ racine, enJeu: () => porte.hidden && (E() || visiere?.enJeu), manche: () => !assis() && !E()?.tour, regarder: (x, y) => (E() ? poste.regarder(x, y) : visiere.tourner(x, y)), boutons: [
  { nom: DOIGT.choisir, place: 6, code: 'ArrowDown', quand: () => assis() && E().dest?.length > 1 }, { nom: DOIGT.lever, place: 5, code: 'Space', quand: () => assis() && poste.leve },
  { nom: DOIGT.scanner, place: 3, code: 'KeyR', quand: () => assis() || E()?.vide }, { nom: DOIGT.projecteur, place: 2, code: 'KeyL', quand: assis },
  { nom: DOIGT.tirer, place: 6, gros: true, quand: () => E()?.tour, appui: (bas) => poste.tenir('tir', bas) },
  { nom: DOIGT.monter, place: 2, code: 'Space', quand: () => E()?.vide }, { nom: DOIGT.descendre, place: 6, code: 'KeyC', quand: () => E()?.vide }, { nom: DOIGT.vite, place: 5, code: 'ShiftLeft', quand: () => E()?.vide },
  ...boutonsEpave(() => visiere, () => poste.dedans)] });
let compte = {}, debut = 0; const bilan = () => ({ ...compte, temps: (performance.now() - debut) / 1000 });

function entrer() {
  const epave = genererEpave(SORTIE.epave, SORTIE.profondeur), sac = { stimpak: 3, batterie: 2 }, stats = avecArme(SORTIE.stats); epave.destin = SORTIE.destins[sorties++ % SORTIE.destins.length]; reglages.valeurs.combatEpave = mode; // pour cette page seulement : rien n'est enregistré
  ab = creerAbordage({ epave, etat: {}, persistant: { c: SORTIE.contamination }, stats, menace: menace(SORTIE.profondeur, SORTIE.contamination), multButin: 1, hote: { journal: (t, g) => visiere.journal(t, g), chiffre() {}, tir() {}, mort(e) { compte.creatures = (compte.creatures || 0) + 1; if (e?.type === 'sentinelle') poste.abattu('sentinelles'); }, entree() {}, ouvert() {}, changement() {},
    chute() { visiere.fin(); setTimeout(() => { compter(compte, ab); visiere.liberer(true); poste.arreter(); ab = null; annoncer(...TX.tombe, bilan()); }, 1800); }, sas() { setTimeout(revenir, 350); } } });
  visiere.charger({ epave, ab, stats, arme: arme(), reprise: null, memo: null, commandes: { contamination: () => SORTIE.contamination, stimpaks: () => sac.stimpak, batteries: () => sac.batterie, changement() {}, etat: () => ({}), echange: () => null,
    stimpak() { if (!sac.stimpak || ab.heros.pv >= ab.heros.pvMax) return false; sac.stimpak--; ab.soigner(0.4); jouerSon('stimpak'); return true; }, batterie() { if (!sac.batterie) return false; sac.batterie--; ab.recharger(60); return true; } } });
}
async function revenir() { if (ab) compter(compte, ab); const n = ab ? [...ab.ouverts].filter((id) => id[0] !== 'f').length : 0; await poste.revenir(Math.max(1, 1 + Math.ceil(n / 2)), ab ? dernierMot(ab.epave, ab.ouverts) : ''); ab = null; }

function image(ti) {
  requestAnimationFrame(image); const dt = Math.min(0.1, (ti - avant) / 1000); avant = ti; if (document.hidden) return; if (doigt) doigt.maj();
  if (poste.dedans && ab) visiere.image(dt, porte.hidden && !(doigt && doigt.debout)); else poste.image(dt);
  if (visiere) (epaveSon ||= sonContinu('epave'))?.regler({ niveau: poste.dedans && porte.hidden ? 0.9 : 0, casque: true, effort: ab ? 1 - ab.heros.pv / ab.heros.pvMax : 0 });
}
async function lancer(m) {
  mode = m; const p = (k) => P.charger('Mise en route…', k);
  if (!visiere) { p(0); const { chargerVisiere } = await import('./visiere.js'); visiere = await chargerVisiere(P.vue, (k) => p(k * 0.7)); if (doigt) visiere.auDoigt(); }
  await visiere.chargerArme(arme()).catch(() => {});
  await poste.preparer(visiere, (k) => p(0.7 + k * 0.3)); porte.hidden = true; compte = {}; debut = performance.now(); poste.commencer('essai');
}
for (const b of boutons) b.onclick = async () => {
  for (const x of boutons) x.disabled = true; if (doigt) doigt.pleinEcran(); else poste.prendre();
  try { await lancer(b.dataset.mode); } catch (e) { console.error(e); annoncer(...TX.erreur); }
  for (const x of boutons) x.disabled = false;
};
annoncer(TX.titre, TX.intro);
requestAnimationFrame(image);
window.ESSAI = { get visiere() { return visiere; }, get ab() { return ab; }, get etat() { return poste.etat; }, get E() { return poste.E; }, get I() { return poste.I; }, get R() { return poste.R; }, get dedans() { return poste.dedans; }, poste, lancer, avancer: (t, pas = 0.05) => { for (let i = 0; i < t && poste.etat && !poste.dedans; i += pas) poste.avancer(pas); }, dessiner: poste.dessiner, regarder: poste.regarder, tenir: poste.tenir, agir: poste.agir, ecouter: poste.ecouter, couper: poste.couper, revenir };
