// L'accueil des essais jouables (?essai=combat, ?essai=cockpit) : une image prise dans le jeu, les deux façons de
// jouer, les touches, et le chemin vers l'autre essai. Le même écran sert au chargement et à la fin.

import { ACCUEIL as TX } from '../data/essais.js';

const CSS = `#essai{position:fixed;inset:0;z-index:50;background:#050404;--tx:1}#essai .vue{position:absolute;inset:0}
#essai .porte{position:absolute;inset:0;z-index:5;overflow:hidden;background:#070504;color:#efe6d6;font:17px/1.5 'IBM Plex Sans',sans-serif}#essai .porte[hidden]{display:none}
#essai .fond{position:absolute;inset:0 0 0 24%;background-size:cover;background-position:center}#essai .fond::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#070504 0,rgba(7,5,4,.86) 22%,rgba(7,5,4,.18) 52%,rgba(7,5,4,0) 70%),linear-gradient(0deg,rgba(7,5,4,.7),rgba(7,5,4,0) 26%)}
#essai .carte{position:absolute;inset:0 auto 0 0;width:min(620px,92vw);padding:4vh 0 4vh clamp(20px,5vw,90px);display:flex;flex-direction:column;justify-content:safe center;overflow:auto;box-sizing:content-box}
#essai h1{font:700 40px/1.1 'Exo 2',sans-serif;margin:0 0 10px;color:#ffe2b8}#essai p{margin:0 0 20px;color:#ddd1bc;max-width:56ch}
#essai .barre{height:4px;margin:0 0 20px;background:rgba(255,179,71,.18);visibility:hidden}#essai .barre i{display:block;height:100%;width:0;background:#ffb347}#essai .charge .barre{visibility:visible}
#essai .choix{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 24px;flex:none;padding:0;border:0;background:none;box-shadow:none}#essai .choix::before,#essai .choix::after{display:none}#essai .choix button{font:inherit;text-align:left;cursor:pointer;padding:16px 18px;color:#efe6d6;background:rgba(23,17,10,.9);border:1px solid #6b5230}
#essai .choix button b{display:block;font:700 21px 'Exo 2',sans-serif;color:#ffcf8a;margin-bottom:3px}#essai .choix button:hover,#essai .choix button:focus-visible{background:#33220f;border-color:#ffb347;outline:none}#essai .choix button:disabled{opacity:.5;cursor:wait}
#essai dl{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:5px 14px;margin:0 0 20px;font-size:16px}#essai dt{color:#ffb347;font-weight:600}#essai dd{margin:0}#essai .note{color:#b3a58d;font-size:15px;margin:0 0 10px}
#essai .liens{display:flex;gap:22px;font-size:16px}#essai .liens a{color:#ffcf8a;text-underline-offset:4px}#essai .liens a:hover,#essai .liens a:focus-visible{color:#fff}
@media(max-width:700px){#essai .fond{inset:0;opacity:.35}#essai .choix{grid-template-columns:1fr}#essai dl{grid-template-columns:auto 1fr}#essai .carte{padding-right:20px;width:auto;right:0}}`;

export function creerPorte({ nom, direct, calme, touches }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const racine = document.createElement('div'); racine.id = 'essai'; const autre = nom === 'combat' ? 'cockpit' : 'combat', bouton = (mode, [t, d]) => `<button data-mode="${mode}"><b>${t}</b>${d}</button>`;
  racine.innerHTML = `<div class="vue"></div><div class="porte"><div class="fond" style="background-image:url(./assets/vues/essai-${nom}.webp)"></div><div class="carte"><h1></h1><p></p><div class="barre"><i></i></div>
<div class="choix">${bouton('direct', direct)}${bouton('calme', calme)}</div><dl>${touches.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>
<p class="note">${TX.note}</p><nav class="liens"><a href="?essai=${autre}">${TX.autre[autre]}</a><a href="./">${TX.jeu}</a></nav></div></div>`;
  document.body.append(racine);
  const q = (s) => racine.querySelector(s), porte = q('.porte'), titre = q('h1'), texte = q('.carte p'), boutons = [...racine.querySelectorAll('.choix button')];
  return {
    racine, porte, boutons, vue: q('.vue'),
    annoncer(t, p) { titre.textContent = t; texte.textContent = p; porte.classList.remove('charge'); porte.hidden = false; document.exitPointerLock?.(); },
    charger(mot, k) { porte.classList.add('charge'); titre.textContent = mot; q('.barre i').style.width = `${Math.round(k * 100)}%`; },
  };
}
