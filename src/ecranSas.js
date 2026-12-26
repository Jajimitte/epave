// L'arrimage (26 déc.) : pendant que l'épave se charge, on attend devant sa vraie porte.
// La plaque lumineuse au-dessus se remplit avec le chargement ; prêt, les vantaux s'ouvrent et on
// passe le seuil : l'intérieur est derrière, déjà vivant. Images : assets/sas/, tirées du décor du jeu.
//
// creerSas(textes) -> { element, avancer(part), ouvrir() -> promesse tenue quand le seuil est passé }

import { el } from './outils.js';

const DOSSIER = new URL('../assets/sas/', import.meta.url);
const image = (n) => el('img', { class: `sas-${n}`, src: new URL(`${n}.webp`, DOSSIER).href, alt: '', draggable: 'false' });

export function creerSas(T) {
  const etape = el('p', { class: 'sas-etape', role: 'status' }, T.etapes[0]);
  const chiffre = el('span', { class: 'sas-part', 'aria-hidden': 'true' }, '0 %');
  const scene = el('div', { class: 'sas-scene' }, image('vantail-g'), image('vantail-d'), image('cadre'),
    el('div', { class: 'sas-jauge' }, el('i')), el('div', { class: 'sas-gyro' }));
  const element = el('div', { class: 'sas' }, scene, el('div', { class: 'sas-texte' }, el('strong', {}, T.titre), etape, chiffre));
  let vu = 0;
  return {
    element,
    avancer(part) {
      vu = Math.max(vu, Math.min(1, part));
      scene.style.setProperty('--part', vu.toFixed(3));
      chiffre.textContent = `${Math.round(vu * 100)} %`;
      const t = T.etapes[Math.min(T.etapes.length - 1, Math.floor(vu * T.etapes.length))];
      if (etape.textContent !== t) etape.textContent = t;
    },
    ouvrir() {
      this.avancer(1);
      element.classList.add('ouvert');
      const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
      return new Promise((fin) => setTimeout(fin, calme ? 250 : 1500));
    },
  };
}
