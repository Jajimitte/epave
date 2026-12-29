// Essai jouable du poste de pilotage : page du jeu ouverte avec ?essai=cockpit (index.html).
// Une seule suite, sans coupure ni sauvegarde : le poste (src/poste.js), et l'épave fouillée en direct
// (src/visiere.js) dans le même écran.

import { reglages } from './reglages.js';
import './audio.js';
import { jouerSon, sonContinu } from './sons.js';
import { genererEpave } from './abordageGen.js';
import { creerAbordage } from './abordage.js';
import { menace } from './combat.js';
import { creerPoste } from './poste.js';
import { TEXTES as TX } from '../data/cockpit.js';

const SORTIE = { epave: 5933, profondeur: 3, contamination: 25, stats: { pvMax: 110, degats: 12, defense: 1, porteeLampe: 8, batteries: 200, vitesse: 100 } };
const CSS = `#essai{position:fixed;inset:0;z-index:50;background:#050404;--tx:1}#essai .vue{position:absolute;inset:0}
#essai .porte{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 40%,rgba(30,20,12,.80),rgba(4,3,2,.96));color:#efe6d6;font:17px/1.5 'IBM Plex Sans',sans-serif}
#essai .porte[hidden]{display:none}#essai .carte{width:min(780px,92vw);max-height:94vh;overflow:auto}
#essai h1{font:700 34px/1.15 'Exo 2',sans-serif;margin:0 0 6px;color:#ffe2b8}#essai p{margin:0 0 18px;color:#d5c8b2;max-width:62ch}
#essai .choix{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 22px}#essai button{font:inherit;text-align:left;cursor:pointer;padding:16px 18px;color:#efe6d6;background:#17130e;border:1px solid #6b5230}
#essai button b{display:block;font:700 20px 'Exo 2',sans-serif;color:#ffcf8a;margin-bottom:2px}#essai button:hover,#essai button:focus-visible{background:#2a1e11;border-color:#ffb347;outline:none}#essai button:disabled{opacity:.5;cursor:wait}
#essai dl{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:6px 16px;margin:0 0 18px;font-size:16px}#essai dt{color:#ffb347;font-weight:600}#essai dd{margin:0}#essai .note{color:#a2947d;font-size:15px;margin:0}
@media(max-width:700px){#essai .choix{grid-template-columns:1fr}#essai dl{grid-template-columns:auto 1fr}}`;

const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
const racine = document.createElement('div'); racine.id = 'essai';
racine.innerHTML = `<div class="vue"></div>
<div class="porte"><div class="carte"><h1></h1><p></p><div class="choix"><button data-mode="direct"><b>${TX.direct[0]}</b>${TX.direct[1]}</button><button data-mode="calme"><b>${TX.calme[0]}</b>${TX.calme[1]}</button></div>
<dl>${TX.touches.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl><p class="note">${TX.note}</p></div></div>`;
document.body.append(racine);
const q = (s) => racine.querySelector(s), porte = q('.porte'), titre = q('h1'), texte = q('.carte p'), boutons = [...racine.querySelectorAll('.choix button')];
const annoncer = (t, p) => { titre.textContent = t; texte.textContent = p; porte.hidden = false; document.exitPointerLock?.(); };

let visiere = null, ab = null, mode = 'calme', avant = 0, epaveSon = null;
const poste = creerPoste({ racine, enPause: () => !porte.hidden, calme: () => mode === 'calme', entrer, fin: () => annoncer(...TX.fin) });

function entrer() {
  const epave = genererEpave(SORTIE.epave, SORTIE.profondeur), sac = { stimpak: 3, batterie: 2 }; reglages.valeurs.combatEpave = mode; // pour cette page seulement : rien n'est enregistré
  ab = creerAbordage({ epave, etat: {}, persistant: { c: SORTIE.contamination }, stats: SORTIE.stats, menace: menace(SORTIE.profondeur, SORTIE.contamination), multButin: 1, hote: { journal: (t, g) => visiere.journal(t, g), chiffre() {}, tir() {}, mort() {}, entree() {}, ouvert() {}, changement() {},
    chute() { visiere.fin(); setTimeout(() => { visiere.liberer(true); poste.arreter(); ab = null; annoncer(...TX.tombe); }, 1800); }, sas() { setTimeout(revenir, 350); } } });
  visiere.charger({ epave, ab, stats: SORTIE.stats, reprise: null, memo: null, commandes: { contamination: () => SORTIE.contamination, stimpaks: () => sac.stimpak, batteries: () => sac.batterie, changement() {}, etat: () => ({}), echange: () => null,
    stimpak() { if (!sac.stimpak || ab.heros.pv >= ab.heros.pvMax) return false; sac.stimpak--; ab.soigner(0.4); jouerSon('stimpak'); return true; }, batterie() { if (!sac.batterie) return false; sac.batterie--; ab.recharger(60); return true; } } });
}
async function revenir() { const n = ab ? ab.ouverts.size : 0; await poste.revenir(Math.max(1, 1 + Math.ceil(n / 2))); ab = null; }

function image(ti) {
  requestAnimationFrame(image); const dt = Math.min(0.1, (ti - avant) / 1000); avant = ti; if (document.hidden) return;
  if (poste.dedans && ab) visiere.image(dt, porte.hidden); else poste.image(dt);
  if (visiere) (epaveSon ||= sonContinu('epave'))?.regler({ niveau: poste.dedans && porte.hidden ? 0.9 : 0, casque: true, effort: ab ? 1 - ab.heros.pv / ab.heros.pvMax : 0 });
}
async function lancer(m) {
  mode = m; const p = (k) => { titre.textContent = `Mise en route… ${Math.round(k * 100)} %`; };
  if (!visiere) { p(0); const { chargerVisiere } = await import('./visiere.js'); visiere = await chargerVisiere(q('.vue'), (k) => p(k * 0.7)); }
  await poste.preparer(visiere, (k) => p(0.7 + k * 0.3)); porte.hidden = true; poste.commencer('essai');
}
for (const b of boutons) b.onclick = async () => {
  for (const x of boutons) x.disabled = true; poste.prendre();
  try { await lancer(b.dataset.mode); } catch (e) { console.error(e); annoncer(...TX.erreur); }
  for (const x of boutons) x.disabled = false;
};
annoncer(TX.titre, TX.intro);
requestAnimationFrame(image);
window.ESSAI = { get visiere() { return visiere; }, get ab() { return ab; }, get etat() { return poste.etat; }, get E() { return poste.E; }, get I() { return poste.I; }, get R() { return poste.R; }, get dedans() { return poste.dedans; }, poste, lancer, avancer: (t, pas = 0.05) => { for (let i = 0; i < t && poste.etat && !poste.dedans; i += pas) poste.avancer(pas); }, dessiner: poste.dessiner, regarder: poste.regarder, tenir: poste.tenir, agir: poste.agir, ecouter: poste.ecouter, couper: poste.couper, revenir };
