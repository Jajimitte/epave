// L'accueil des essais jouables (?essai=combat, ?essai=cockpit) : une image prise dans le jeu, les deux façons de
// jouer, les touches, et le chemin vers l'autre essai. Le même écran sert au chargement et à la fin.

import { ACCUEIL as TX, DOIGT } from '../data/essais.js';
import { auDoigt } from './tactile.js';
import { EQUIPEMENT } from '../data/heros.js';

// L'arme prise pour l'essai (adresse : ?arme=cloueur) : les mêmes qu'à l'atelier.
const ARMES = EQUIPEMENT.filter((e) => e.emplacement === 'arme');
let choisie = ARMES.find((e) => e.id === new URLSearchParams(location.search).get('arme')) || ARMES[0];
export const arme = () => choisie.id, toutesArmes = ARMES.map((e) => e.id);
export const choisirArme = (id) => { choisie = ARMES.find((e) => e.id === id) || choisie; const c = document.querySelector('#essai')?.querySelector(`[name=arme][value=${choisie.id}]`); if (c) { c.checked = true; c.closest('.armes').querySelector('p').textContent = choisie.description; } return true; }; // aussi depuis le râtelier du vaisseau
export const avecArme = (stats) => ({ ...stats, degats: stats.degats + (choisie.stats.degats || 0) });

const CSS = `#essai{position:fixed;inset:0;z-index:50;background:#050404;--tx:1}#essai .vue{position:absolute;inset:0}
#essai .porte{position:absolute;inset:0;z-index:5;overflow:hidden;background:#070504;color:#efe6d6;font:17px/1.5 'IBM Plex Sans',sans-serif}#essai .porte[hidden]{display:none}
#essai .fond{position:absolute;inset:0 0 0 24%;background-size:cover;background-position:center}#essai .fond::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#070504 0,rgba(7,5,4,.86) 22%,rgba(7,5,4,.18) 52%,rgba(7,5,4,0) 70%),linear-gradient(0deg,rgba(7,5,4,.7),rgba(7,5,4,0) 26%)}
#essai .carte{position:absolute;inset:0 auto 0 0;width:min(620px,92vw);padding:4vh 0 4vh clamp(20px,5vw,90px);display:flex;flex-direction:column;justify-content:safe center;overflow:auto;box-sizing:content-box}
#essai h1{font:700 40px/1.1 'Exo 2',sans-serif;margin:0 0 10px;color:#ffe2b8}#essai p{margin:0 0 20px;color:#ddd1bc;max-width:56ch}
#essai .barre{height:4px;margin:0 0 20px;background:rgba(255,179,71,.18);visibility:hidden}#essai .barre i{display:block;height:100%;width:0;background:#ffb347}#essai .charge .barre{visibility:visible}
#essai .choix{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 24px;flex:none;padding:0;border:0;background:none;box-shadow:none}#essai .choix::before,#essai .choix::after{display:none}#essai .choix button{font:inherit;text-align:left;cursor:pointer;padding:16px 18px;color:#efe6d6;background:rgba(23,17,10,.9);border:1px solid #6b5230}
#essai .choix button b{display:block;font:700 21px 'Exo 2',sans-serif;color:#ffcf8a;margin-bottom:3px}#essai .choix button:hover,#essai .choix button:focus-visible{background:#33220f;border-color:#ffb347;outline:none}#essai .choix button:disabled{opacity:.5;cursor:wait}
#essai .armes{margin:0 0 20px;padding:0;border:0;flex:none}#essai .armes legend{padding:0;margin:0 0 8px;color:#ffb347;font-weight:600}#essai .armes div{display:grid;grid-template-columns:repeat(4,minmax(max-content,1fr));gap:8px}#essai .armes label{position:relative;display:grid;align-items:center;min-height:44px;padding:4px 4px 8px;text-align:center;white-space:nowrap;font-size:16px;cursor:pointer;background:rgba(23,17,10,.9);border:1px solid #6b5230}#essai .armes img{display:block;width:0;min-width:100%;height:56px;object-fit:contain}#essai .armes input{position:absolute;inset:0;opacity:0;margin:0;width:100%;height:100%;cursor:pointer}#essai .armes label:hover{border-color:#ffb347}#essai .armes label:has(:checked){background:#33220f;border-color:#ffb347;color:#ffcf8a}#essai .armes label:has(:focus-visible){outline:2px solid #ffe2b8;outline-offset:2px}#essai .armes p{margin:8px 0 0;font-size:16px;min-height:1.5em}
#essai .bilan{display:flex;flex-wrap:wrap;gap:12px 30px;margin:0 0 6px}#essai .bilan[hidden]{display:none}#essai .bilan div{display:flex;flex-direction:column-reverse}#essai .bilan dt{color:#d5c8b2;font-weight:400;font-size:15px}#essai .bilan dd{font:700 30px/1.1 'Exo 2',sans-serif;color:#ffe2b8}
#essai .touches{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:5px 14px;margin:0 0 20px;font-size:16px}#essai dt{color:#ffb347;font-weight:600}#essai dd{margin:0}#essai .note{color:#b3a58d;font-size:15px;margin:0 0 10px}
#essai .liens{display:flex;gap:22px;font-size:16px}#essai .liens a{color:#ffcf8a;text-underline-offset:4px}#essai .liens a:hover,#essai .liens a:focus-visible{color:#fff}
@media(max-height:800px) and (min-width:701px){#essai .carte{padding-top:2vh;padding-bottom:2vh}#essai .barre{margin-bottom:0}#essai .touches{gap:1px 14px}#essai .choix,#essai .armes{margin-bottom:12px}#essai .armes img{height:40px}#essai .armes label{padding:2px 4px 5px}}
@media(max-width:700px){#essai .fond{inset:0;opacity:.35}#essai .choix{grid-template-columns:1fr}#essai .armes div{grid-template-columns:1fr 1fr}#essai .touches{grid-template-columns:auto 1fr}#essai .carte{padding-right:20px;width:auto;right:0}}`;

// Ce qu'une épave a rapporté, ajouté au compte.
export function compter(compte, ab) { const b = ab.butin; compte.fouilles = (compte.fouilles || 0) + [...ab.ouverts].filter((id) => id[0] !== 'f').length; /* un fût sauté n'est pas une fouille */ for (const k of ['ferraille', 'echantillons', 'donnees']) compte[k] = (compte[k] || 0) + Math.floor(b[k] || 0); compte.journaux = (compte.journaux || 0) + b.journaux.length; return compte; }

export function creerPorte({ nom, direct, calme, touches }) {
  if (auDoigt()) touches = DOIGT.touches[nom];
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const racine = document.createElement('div'); racine.id = 'essai'; const autre = nom === 'combat' ? 'cockpit' : 'combat', bouton = (mode, [t, d]) => `<button data-mode="${mode}"><b>${t}</b>${d}</button>`;
  racine.innerHTML = `<div class="vue"></div><div class="porte"><div class="fond" style="background-image:url(./assets/vues/essai-${nom}.webp)"></div><div class="carte"><h1></h1><p></p><dl class="bilan" hidden></dl><div class="barre"><i></i></div>
<fieldset class="armes"><legend>${TX.arme}</legend><div>${ARMES.map((e) => `<label><input type="radio" name="arme" value="${e.id}"${e === choisie ? ' checked' : ''}><img src="${new URL(`../assets/armes/${e.id}.webp`, import.meta.url).href}" width="640" height="280" alt="" decoding="async">${e.nom}</label>`).join('')}</div><p></p></fieldset>
<div class="choix">${bouton('direct', direct)}${bouton('calme', calme)}</div><dl class="touches">${touches.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>
<p class="note">${TX.note}</p><nav class="liens"><a href="?essai=${autre}">${TX.autre[autre]}</a><a href="./">${TX.jeu}</a></nav></div></div>`;
  document.body.append(racine);
  const q = (s) => racine.querySelector(s), porte = q('.porte'), titre = q('h1'), texte = q('.carte p'), boutons = [...racine.querySelectorAll('.choix button')], dire = () => { q('.armes p').textContent = choisie.description; }; dire();
  q('.armes').addEventListener('change', (e) => { choisie = ARMES.find((a) => a.id === e.target.value); dire(); });
  return {
    racine, porte, boutons, vue: q('.vue'),
    // compte : { temps (s), creatures, essaim, fouilles, ferraille… } ; sans lui, pas de bilan.
    annoncer(t, p, compte = null) {
      const b = q('.bilan'); b.hidden = !compte; if (compte) b.replaceChildren(...Object.entries(TX.bilan).filter(([k]) => compte[k]).map(([k, nom]) => { const d = document.createElement('div'), n = document.createElement('dt'), v = document.createElement('dd'); n.textContent = nom; v.textContent = k === 'temps' ? `${Math.floor(compte[k] / 60)}:${String(Math.floor(compte[k] % 60)).padStart(2, '0')}` : compte[k]; d.append(n, v); return d; }));
      titre.textContent = t; texte.textContent = p; porte.classList.remove('charge'); porte.hidden = false; document.exitPointerLock?.();
    },
    charger(mot, k) { porte.classList.add('charge'); titre.textContent = mot; q('.barre i').style.width = `${Math.round(k * 100)}%`; },
  };
}
