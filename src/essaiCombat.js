// Essai jouable du combat en direct : page du jeu ouverte avec ?essai=combat (index.html).
// Une épave tout de suite, sans partie : ni lecture ni écriture de la sauvegarde.
// Chiffres de l'essai : ESSAI ; tout le reste vient du jeu (src/visiere.js, src/visiereDirect.js).

import { reglages } from './reglages.js';
import './audio.js';
import { jouerSon, sonContinu } from './sons.js';
import { genererEpave } from './abordageGen.js';
import { creerAbordage } from './abordage.js';
import { menace } from './combat.js';

const ESSAI = {
  epaves: [255, 5933, 5678], profondeur: 3, contamination: 25, stimpak: 3, batterie: 2,
  stats: { pvMax: 110, degats: 12, defense: 1, porteeLampe: 8, batteries: 200, vitesse: 100 },
};
const CSS = `#essai{position:fixed;inset:0;z-index:50;background:#050404}#essai .vue{position:absolute;inset:0}
#essai .porte{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 40%,rgba(30,20,12,.82),rgba(4,3,2,.96));color:#efe6d6;font:17px/1.5 'IBM Plex Sans',sans-serif}
#essai .porte[hidden]{display:none}#essai .carte{width:min(780px,92vw);max-height:94vh;overflow:auto}
#essai h1{font:700 34px/1.15 'Exo 2',sans-serif;margin:0 0 6px;color:#ffe2b8}#essai p{margin:0 0 18px;color:#d5c8b2;max-width:62ch}
#essai .choix{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 22px}#essai button{font:inherit;text-align:left;cursor:pointer;padding:16px 18px;color:#efe6d6;background:#17130e;border:1px solid #6b5230}
#essai button b{display:block;font:700 20px 'Exo 2',sans-serif;color:#ffcf8a;margin-bottom:2px}#essai button:hover,#essai button:focus-visible{background:#2a1e11;border-color:#ffb347;outline:none}#essai button:disabled{opacity:.5;cursor:wait}
#essai dl{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:6px 16px;margin:0 0 18px;font-size:16px}#essai dt{color:#ffb347;font-weight:600}#essai dd{margin:0}#essai .note{color:#a2947d;font-size:15px;margin:0}
@media(max-width:700px){#essai .choix{grid-template-columns:1fr}#essai dl{grid-template-columns:auto 1fr}}`;
const TOUCHES = [['Souris', 'regarder'], ['Clic', 'tirer'], ['Z Q S D', 'marcher'], ['Clic droit', 'viser'], ['C', 'marcher sans bruit'], ['Maj', 'ralentir le temps'], ['E', 'fouiller, fermer une porte'], ['Espace', 'esquiver'], ['1', 'stimpak'], ['V', 'coup de crosse'], ['R', 'recharger, ou écouter au calme'], ['3 et 4', 'fusée, leurre'], ['F', 'déclencher un piège']];

const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
const racine = document.createElement('div'); racine.id = 'essai';
racine.innerHTML = `<div class="vue"></div><div class="porte"><div class="carte"><h1></h1><p></p><div class="choix">
<button data-mode="direct"><b>En direct</b>Vous visez, vous tirez. Maj ralentit le temps quelques secondes.</button>
<button data-mode="calme"><b>En direct, calme</b>Le temps ralentit tout seul avant chaque coup. La visée est aidée.</button></div>
<dl>${TOUCHES.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl><p class="note">Essai à part : votre sauvegarde n'est pas touchée. Échap rend la souris.</p></div></div>`;
document.body.append(racine);
const porte = racine.querySelector('.porte'), titre = racine.querySelector('h1'), texte = racine.querySelector('p'), boutons = [...racine.querySelectorAll('button')];
const annoncer = (t, p) => { titre.textContent = t; texte.textContent = p; porte.hidden = false; document.exitPointerLock?.(); };

let ambiance = null; // le fond sonore de l'épave et la respiration dans le casque
let visiere = null, ab = null, n = 0, avant = 0, tues = 0, debut = 0;
function lancer(mode) {
  const epave = genererEpave(ESSAI.epaves[n % ESSAI.epaves.length], ESSAI.profondeur), sac = { stimpak: ESSAI.stimpak, batterie: ESSAI.batterie }; tues = 0; debut = performance.now();
  reglages.valeurs.combatEpave = mode; // pour cette page seulement : rien n'est enregistré
  const fin = (t, p) => { n++; annoncer(t, p); };
  const bilan = () => `${tues} créature${tues > 1 ? 's' : ''} abattue${tues > 1 ? 's' : ''} en ${Math.max(1, Math.round((performance.now() - debut) / 60000))} min. Une autre épave vous attend.`;
  ab = creerAbordage({ epave, etat: {}, persistant: { c: ESSAI.contamination }, stats: ESSAI.stats, menace: menace(ESSAI.profondeur, ESSAI.contamination), multButin: 1, hote: {
    journal: (t, g) => visiere.journal(t, g), chiffre() {}, tir() {}, mort() { tues++; }, entree() {}, ouvert() {}, changement() {},
    chute() { visiere.fin(); setTimeout(() => fin('Vous êtes tombé', bilan()), 1800); }, sas() { setTimeout(() => fin('Rentré vivant', bilan()), 500); },
  } });
  visiere.charger({ epave, ab, stats: ESSAI.stats, reprise: null, memo: null, commandes: {
    contamination: () => ESSAI.contamination, stimpaks: () => sac.stimpak, batteries: () => sac.batterie, changement() {}, etat: () => ({}), echange: () => null,
    stimpak() { if (!sac.stimpak || ab.heros.pv >= ab.heros.pvMax) return false; sac.stimpak--; ab.soigner(0.4); jouerSon('stimpak'); return true; },
    batterie() { if (!sac.batterie) return false; sac.batterie--; ab.recharger(60); return true; },
  } });
  porte.hidden = true;
}
function image(t) { const dt = Math.min(0.1, (t - avant) / 1000); avant = t; if (visiere && ab) visiere.image(dt, porte.hidden && !document.hidden); (ambiance ||= sonContinu('epave'))?.regler({ niveau: ab && porte.hidden ? 0.9 : 0, casque: true, effort: ab ? 1 - ab.heros.pv / ab.heros.pvMax : 0 }); requestAnimationFrame(image); }
for (const b of boutons) b.onclick = async () => {
  for (const x of boutons) x.disabled = true;
  try { const q = document.pointerLockElement ? null : racine.requestPointerLock?.(); q?.catch?.(() => {}); } catch { /* la souris se prendra au premier clic */ }
  try {
    if (!visiere) { titre.textContent = 'Arrimage au sas…'; const { chargerVisiere } = await import('./visiere.js'); visiere = await chargerVisiere(racine.querySelector('.vue'), (p) => { titre.textContent = `Arrimage au sas… ${Math.round(p * 100)} %`; }); }
    lancer(b.dataset.mode);
  } catch (e) { console.error(e); annoncer('La vue 3D n\'a pas pu démarrer', 'Rechargez la page. Si ça recommence, envoyez une capture de cet écran.'); }
  for (const x of boutons) x.disabled = false;
};
annoncer('Essai : le combat en direct', 'Une épave, des créatures endormies, et plus de tour par tour. Marchez doucement et elles ne vous entendent pas. Tirez, et toute la salle se réveille.');
requestAnimationFrame(image);
window.ESSAI = { get visiere() { return visiere; }, get ab() { return ab; }, lancer };
