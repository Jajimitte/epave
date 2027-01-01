// Essai jouable du combat en direct : page du jeu ouverte avec ?essai=combat (index.html).
// Une épave tout de suite, sans partie : ni lecture ni écriture de la sauvegarde.
// Chiffres de l'essai : ESSAI ; tout le reste vient du jeu (src/visiere.js, src/visiereDirect.js).

import { reglages } from './reglages.js';
import './audio.js';
import { TEXTES_DIRECT } from '../data/combatDirect.js';
import { TEXTES_VISIERE } from '../data/visiere.js';
import { DOIGT } from '../data/essais.js';
import { jouerSon, sonContinu } from './sons.js';
import { genererEpave } from './abordageGen.js';
import { creerAbordage } from './abordage.js';
import { menace } from './combat.js';
import { creerPorte, compter, arme, avecArme } from './essaiPorte.js';
import { creerTactile, boutonsEpave, auDoigt, motsAuDoigt } from './tactile.js';

const ESSAI = {
  // une histoire différente à chaque épave (data/destins.js) ; ?destin=froid impose la même
  destins: ['lutte', 'froid', 'chair', 'feu', 'abandon'],
  epaves: [255, 5933, 5678], profondeur: 3, contamination: 25, stimpak: 3, batterie: 2,
  stats: { pvMax: 110, degats: 12, defense: 1, porteeLampe: 8, batteries: 200, vitesse: 100 },
};
const TOUCHES = [['Souris', 'regarder'], ['Clic', 'tirer'], ['Z Q S D', 'marcher'], ['Clic droit', 'viser'], ['C', 'marcher sans bruit'], ['Maj', 'ralentir le temps'], ['E', 'fouiller, fermer une porte'], ['Espace', 'esquiver'], ['1', 'stimpak'], ['V', 'coup de crosse'], ['R', 'recharger, ou écouter au calme'], ['3 et 4', 'fusée, leurre'], ['F', 'déclencher un piège']];

const P = creerPorte({ nom: 'combat', touches: TOUCHES, direct: ['En direct', 'Vous visez, vous tirez. Maj ralentit le temps quelques secondes.'],
  calme: ['En direct, calme', 'Le temps ralentit tout seul avant chaque coup. La visée est aidée.'] }), { racine, porte, boutons, annoncer } = P;

let ambiance = null; // le fond sonore de l'épave et la respiration dans le casque
const parametre = (n) => new URLSearchParams(location.search).get(n);
if (auDoigt()) { motsAuDoigt(TEXTES_DIRECT, DOIGT.mots.combat); motsAuDoigt(TEXTES_VISIERE, DOIGT.mots.visiere); }
const doigt = auDoigt() && creerTactile({ racine, enJeu: () => porte.hidden && visiere?.enJeu, regarder: (x, y) => visiere.tourner(x, y), boutons: boutonsEpave(() => visiere) });
let visiere = null, ab = null, n = 0, avant = 0, tues = 0, debut = 0;
function lancer(mode) {
  const epave = genererEpave(ESSAI.epaves[n % ESSAI.epaves.length], ESSAI.profondeur), sac = { stimpak: ESSAI.stimpak, batterie: ESSAI.batterie }, stats = avecArme(ESSAI.stats); epave.destin = parametre('destin') || ESSAI.destins[n % ESSAI.destins.length]; tues = 0; debut = performance.now();
  reglages.valeurs.combatEpave = mode; // pour cette page seulement : rien n'est enregistré
  const fin = (t, p) => { n++; annoncer(t, p, compter({ creatures: tues, temps: (performance.now() - debut) / 1000 }, ab)); };
  ab = creerAbordage({ epave, etat: {}, persistant: { c: ESSAI.contamination }, stats, menace: menace(ESSAI.profondeur, ESSAI.contamination), multButin: 1, hote: {
    journal: (t, g) => visiere.journal(t, g), chiffre() {}, tir() {}, mort() { tues++; }, entree() {}, ouvert() {}, changement() {},
    chute() { visiere.fin(); setTimeout(() => fin('Vous êtes tombé', 'Une autre épave vous attend.'), 1800); }, sas() { setTimeout(() => fin('Rentré vivant', 'Une autre épave vous attend.'), 500); },
  } });
  visiere.charger({ epave, ab, stats, arme: arme(), reprise: null, memo: null, commandes: {
    contamination: () => ESSAI.contamination, stimpaks: () => sac.stimpak, batteries: () => sac.batterie, changement() {}, etat: () => ({}), echange: () => null,
    stimpak() { if (!sac.stimpak || ab.heros.pv >= ab.heros.pvMax) return false; sac.stimpak--; ab.soigner(0.4); jouerSon('stimpak'); return true; },
    batterie() { if (!sac.batterie) return false; sac.batterie--; ab.recharger(60); return true; },
  } });
  porte.hidden = true;
}
function image(t) { const dt = Math.min(0.1, (t - avant) / 1000); avant = t; if (doigt) doigt.maj(); if (visiere && ab) visiere.image(dt, porte.hidden && !document.hidden && !(doigt && doigt.debout)); (ambiance ||= sonContinu('epave'))?.regler({ niveau: ab && porte.hidden ? 0.9 : 0, casque: true, effort: ab ? 1 - ab.heros.pv / ab.heros.pvMax : 0 }); requestAnimationFrame(image); }
for (const b of boutons) b.onclick = async () => {
  for (const x of boutons) x.disabled = true;
  if (doigt) doigt.pleinEcran(); else try { const q = document.pointerLockElement ? null : racine.requestPointerLock?.(); q?.catch?.(() => {}); } catch { /* la souris se prendra au premier clic */ }
  try {
    if (!visiere) { P.charger('Arrimage au sas…', 0); const { chargerVisiere } = await import('./visiere.js'); visiere = await chargerVisiere(P.vue, (p) => { P.charger('Arrimage au sas…', p); }); if (doigt) visiere.auDoigt(); }
    await visiere.chargerArme(arme()).catch(() => {});
    lancer(b.dataset.mode);
  } catch (e) { console.error(e); annoncer('La vue 3D n\'a pas pu démarrer', 'Rechargez la page. Si ça recommence, envoyez une capture de cet écran.'); }
  for (const x of boutons) x.disabled = false;
};
annoncer('Essai : le combat en direct', 'Une épave, des créatures endormies, et plus de tour par tour. Marchez doucement et elles ne vous entendent pas. Tirez, et toute la salle se réveille.');
requestAnimationFrame(image);
window.ESSAI = { get visiere() { return visiere; }, get ab() { return ab; }, lancer };
