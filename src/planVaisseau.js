// Plan du vaisseau vu de dessus (étape E7a), en SVG, pour le Chantier et la préparation de
// l'expédition, quand la vraie vue 3D (hangar3d.js) n'est pas disponible : la canonnière
// photographiée de dessus (art/blender/vaisseaux/tableaux.py), les zones de ses modules et
// ses deux emplacements d'armes par-dessus.
//
// - creerPlan({ baie }) -> { element, allumer(piece|null), armes(liste), choisir(i|null) }
//   baie : true = le vaisseau est amarré dans sa baie (pinces, portique, lampes).
//   allumer('coque' | 'bouclier' | 'radar' | 'scanner' | 'soute' | 'moteurs') éclaire la
//   pièce d'un module ; armes(['canon', null]) dessine les armes montées ; choisir(i)
//   met en évidence l'emplacement i.
// - ICONES_ARMES[id] : contenu d'un <svg viewBox="0 0 24 24"> (trait), une par arme.

import { svg } from './outils.js';

const VUE = new URL('../assets/vues/plan.webp', import.meta.url).href + new URL(import.meta.url).search;

const T = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
export const ICONES_ARMES = {
  canon: `<g ${T}><path d="M3 9.5h11M3 14.5h11"/><rect x="13" y="7" width="7" height="10" rx="1.5"/><path d="M20 10h1.5M20 14h1.5"/></g>`,
  laser: `<g ${T}><rect x="12" y="8" width="8" height="8" rx="1.5"/><path d="M12 12H2.5"/><path d="M5 9.5L2.5 12 5 14.5" opacity=".6"/><circle cx="16" cy="12" r="1.4"/></g>`,
  roquettes: `<g ${T}><path d="M3 12l4-3h9l4 3-4 3H7z"/><path d="M16 9l2-3M16 15l2 3"/><path d="M7 12h6"/></g>`,
  arc: `<g ${T}><path d="M2.5 12h3l2.5-5 3.5 10 3-8 2 3h5"/></g>`,
};

// Positions des deux canons (sous l'aile haute, sous l'aile basse).
const EMPLACEMENTS = [{ x: 212, y: 55 }, { x: 212, y: 172 }];

function dessinArme(id, k) {
  const { x, y } = EMPLACEMENTS[k];
  if (!id) {
    return `<rect class="pv-vide" x="${x}" y="${y}" width="56" height="13" rx="2"/>`;
  }
  const corps = `<rect x="${x}" y="${y}" width="24" height="13" rx="2.5" fill="url(#pv-acier)" stroke="#11161a"/>`;
  if (id === 'laser') {
    return corps + `<rect x="${x + 22}" y="${y + 4}" width="34" height="5" rx="1" fill="#3a424a" stroke="#11161a"/>`
      + `<rect x="${x + 52}" y="${y + 3}" width="6" height="7" rx="1.5" fill="#62e36c"/>`
      + `<rect x="${x + 4}" y="${y + 4}" width="8" height="5" fill="#62e36c" opacity=".5"/>`;
  }
  if (id === 'roquettes') {
    return `<rect x="${x}" y="${y - 1}" width="40" height="15" rx="3" fill="url(#pv-acier)" stroke="#11161a"/>`
      + `<circle cx="${x + 34}" cy="${y + 3}" r="2.2" fill="#c8642c"/><circle cx="${x + 34}" cy="${y + 10}" r="2.2" fill="#c8642c"/>`;
  }
  if (id === 'arc') {
    return corps + `<path d="M${x + 22} ${y + 6.5}h8l4-5 4 10 4-5h10" fill="none" stroke="#ffd99a" stroke-width="2"/>`;
  }
  // Canon à rafales : deux tubes.
  return corps + `<rect x="${x + 22}" y="${y + 2}" width="34" height="3.4" rx="1" fill="#4a535b" stroke="#11161a" stroke-width=".8"/>`
    + `<rect x="${x + 22}" y="${y + 7.6}" width="34" height="3.4" rx="1" fill="#4a535b" stroke="#11161a" stroke-width=".8"/>`
    + `<rect x="${x + 4}" y="${y + 3}" width="10" height="2" fill="#c8642c"/>`;
}

const DEFS = `
<defs>
  <linearGradient id="pv-plaque" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#d9d4ca"/><stop offset=".5" stop-color="#b7b1a6"/><stop offset="1" stop-color="#7f7a71"/>
  </linearGradient>
  <linearGradient id="pv-acier" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#8a939b"/><stop offset=".5" stop-color="#5b646c"/><stop offset="1" stop-color="#30373d"/>
  </linearGradient>
  <linearGradient id="pv-metal" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#1c2227"/><stop offset=".45" stop-color="#46505a"/><stop offset="1" stop-color="#1a1f23"/>
  </linearGradient>
  <radialGradient id="pv-flamme" cx="1" cy=".5" r="1">
    <stop offset="0" stop-color="#ffd99a" stop-opacity=".95"/><stop offset=".35" stop-color="#c8642c" stop-opacity=".6"/><stop offset="1" stop-color="#c8642c" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="pv-champ" cx=".5" cy=".5" r=".5">
    <stop offset=".6" stop-color="#62e36c" stop-opacity="0"/><stop offset=".97" stop-color="#62e36c" stop-opacity=".09"/><stop offset="1" stop-color="#62e36c" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="pv-lampe" cx=".5" cy="0" r="1">
    <stop offset="0" stop-color="#ffd99a" stop-opacity=".32"/><stop offset="1" stop-color="#ffd99a" stop-opacity="0"/>
  </radialGradient>
  <pattern id="pv-paroi" width="70" height="40" patternUnits="userSpaceOnUse">
    <rect width="70" height="40" fill="#0c1013"/>
    <path d="M0 39.5h70M69.5 0v40" stroke="#05070a"/><path d="M0 .5h70" stroke="#1a2126"/>
    <circle cx="5" cy="5" r="1.2" fill="#232b31"/><circle cx="65" cy="5" r="1.2" fill="#232b31"/>
  </pattern>
  <pattern id="pv-sol" width="30" height="30" patternUnits="userSpaceOnUse">
    <path d="M30 0H0V30" fill="none" stroke="#1d252b" stroke-width="1"/>
    <circle cx="1.5" cy="1.5" r="1" fill="#2b343b"/>
  </pattern>
</defs>`;

// Baie d'amarrage : sol quadrillé, portiques haut et bas, quatre pinces, lampes ambrées.
const BAIE = `
<g class="pv-baie">
  <rect x="-500" y="0" width="1420" height="240" fill="url(#pv-sol)"/>
  <rect x="-500" y="-400" width="1420" height="400" fill="url(#pv-paroi)"/>
  <rect x="-500" y="240" width="1420" height="400" fill="url(#pv-paroi)"/>
  <path d="M40 120H8M412 120h-14" stroke="#c8642c" stroke-width="2" stroke-dasharray="6 6" opacity=".5"/>
  <rect x="-500" y="0" width="1420" height="12" fill="url(#pv-metal)"/>
  <rect x="-500" y="228" width="1420" height="12" fill="url(#pv-metal)"/>
  <path d="M-500 12h1420M-500 228h1420" stroke="#0a0c0e" stroke-width="2"/>
  <g fill="#ffd99a" class="pv-lampes">
    <rect x="60" y="11" width="16" height="3"/><rect x="200" y="11" width="16" height="3"/><rect x="340" y="11" width="16" height="3"/>
    <rect x="60" y="226" width="16" height="3"/><rect x="200" y="226" width="16" height="3"/><rect x="340" y="226" width="16" height="3"/>
  </g>
  <path d="M28 14h80l-14 60H42zM168 14h80l-14 60h-52zM308 14h80l-14 60h-52z" fill="url(#pv-lampe)"/>
  <g fill="url(#pv-metal)" stroke="#0a0c0e">
    <path d="M132 12h14v68l6 10h-26l6-10z"/><path d="M298 12h14v76l6 10h-26l6-10z"/>
    <path d="M132 228h14v-68l6-10h-26l6 10z"/><path d="M298 228h14v-76l6-10h-26l6 10z"/>
  </g>
  <path d="M139 20v52M305 20v60M139 220v-52M305 220v-60" stroke="#c8642c" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7"/>
  <text x="406" y="222" text-anchor="end" class="pv-marquage">BAIE 01</text>
</g>`;

const VAISSEAU = `
<g class="pv-piece" data-piece="bouclier">
  <ellipse cx="222" cy="120" rx="196" ry="104" fill="url(#pv-champ)" stroke="#62e36c" stroke-opacity=".28" stroke-width="1.2" stroke-dasharray="3 7"/>
</g>
<image href="${VUE}" x="0" y="0" width="420" height="240"/>
<g class="pv-piece pv-zone" data-piece="moteurs"><rect x="82" y="70" width="70" height="100" rx="4"/></g>
<g class="pv-piece pv-zone" data-piece="coque"><rect x="82" y="14" width="244" height="212" rx="4"/></g>
<g class="pv-piece pv-zone" data-piece="soute"><rect x="104" y="94" width="50" height="52" rx="4"/></g>
<g class="pv-piece pv-zone" data-piece="radar"><circle cx="170" cy="120" r="20"/></g>
<g class="pv-piece pv-zone" data-piece="scanner"><circle cx="318" cy="120" r="18"/></g>
<g class="pv-emplacement" data-emplacement="0"></g>
<g class="pv-emplacement" data-emplacement="1"></g>
<g class="pv-numeros">
  <text x="186" y="68" text-anchor="end">1</text>
  <text x="186" y="181" text-anchor="end">2</text>
</g>`;

// Identifiants des dégradés propres à chaque plan (deux plans vivent dans la page).
let compteur = 0;

export function creerPlan({ baie = false } = {}) {
  const pre = `pv${++compteur}-`;
  const propre = (t) => t.replaceAll('#pv-', `#${pre}`).replaceAll('id="pv-', `id="${pre}`);
  const element = svg(propre(DEFS + (baie ? BAIE : '') + VAISSEAU),
    `viewBox="0 0 420 240" class="plan-vaisseau${baie ? ' plan-baie' : ''}" role="img"`);
  element.removeAttribute('aria-hidden');
  const pieces = new Map([...element.querySelectorAll('[data-piece]')].map((g) => [g.dataset.piece, g]));
  const emplacements = [...element.querySelectorAll('[data-emplacement]')];
  return {
    element,
    allumer(piece) {
      for (const [id, g] of pieces) g.classList.toggle('allume', id === piece);
      element.classList.toggle('plan-allume', Boolean(piece));
    },
    armes(liste) {
      emplacements.forEach((g, k) => {
        g.innerHTML = propre(dessinArme(liste[k] || null, k));
        g.dataset.arme = liste[k] || '';
      });
    },
    choisir(i) {
      emplacements.forEach((g, k) => g.classList.toggle('choisi', k === i));
    },
  };
}
