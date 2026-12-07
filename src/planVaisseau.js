// Plan du vaisseau vu de dessus (étape E7a), en SVG, pour le Chantier et la préparation de
// l'expédition. Même silhouette que le vaisseau 3D (DESIGN.md, E2f.1) : canonnière en
// flèche, coque claire à grandes plaques, pont gris acier, livrée rouille (nez, bouts
// d'aile, bande dorsale), verrière ambre, deux moteurs à anneau, deux canons sous les ailes
// (les deux emplacements d'armes) et une tourelle dorsale.
//
// - creerPlan({ baie }) -> { element, allumer(piece|null), armes(liste), choisir(i|null) }
//   baie : true = le vaisseau est amarré dans sa baie (pinces, portique, lampes).
//   allumer('coque' | 'bouclier' | 'radar' | 'scanner' | 'soute' | 'moteurs') éclaire la
//   pièce d'un module ; armes(['canon', null]) dessine les armes montées ; choisir(i)
//   met en évidence l'emplacement i.
// - ICONES_ARMES[id] : contenu d'un <svg viewBox="0 0 24 24"> (trait), une par arme.

import { svg } from './outils.js';

const T = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
export const ICONES_ARMES = {
  canon: `<g ${T}><path d="M3 9.5h11M3 14.5h11"/><rect x="13" y="7" width="7" height="10" rx="1.5"/><path d="M20 10h1.5M20 14h1.5"/></g>`,
  laser: `<g ${T}><rect x="12" y="8" width="8" height="8" rx="1.5"/><path d="M12 12H2.5"/><path d="M5 9.5L2.5 12 5 14.5" opacity=".6"/><circle cx="16" cy="12" r="1.4"/></g>`,
  roquettes: `<g ${T}><path d="M3 12l4-3h9l4 3-4 3H7z"/><path d="M16 9l2-3M16 15l2 3"/><path d="M7 12h6"/></g>`,
  arc: `<g ${T}><path d="M2.5 12h3l2.5-5 3.5 10 3-8 2 3h5"/></g>`,
};

// Positions des deux canons (sous l'aile haute, sous l'aile basse).
const EMPLACEMENTS = [{ x: 192, y: 57 }, { x: 192, y: 170 }];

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
<g class="pv-piece" data-piece="moteurs">
  <ellipse cx="44" cy="105" rx="22" ry="8" fill="url(#pv-flamme)" class="pv-flamme"/>
  <ellipse cx="44" cy="135" rx="22" ry="8" fill="url(#pv-flamme)" class="pv-flamme"/>
  <rect x="58" y="95" width="56" height="20" rx="5" fill="url(#pv-acier)" stroke="#11161a"/>
  <rect x="58" y="125" width="56" height="20" rx="5" fill="url(#pv-acier)" stroke="#11161a"/>
  <path d="M80 95v20M80 125v20M96 95v20M96 125v20" stroke="#2b3237"/>
  <ellipse cx="60" cy="105" rx="4.5" ry="10" fill="#2a1d14" stroke="#c8642c" stroke-width="3"/>
  <ellipse cx="60" cy="135" rx="4.5" ry="10" fill="#2a1d14" stroke="#c8642c" stroke-width="3"/>
  <ellipse cx="59" cy="105" rx="2" ry="5.5" fill="#ffd99a"/>
  <ellipse cx="59" cy="135" rx="2" ry="5.5" fill="#ffd99a"/>
</g>
<g class="pv-piece" data-piece="coque">
  <path d="M268 98L196 30h-24l4 68z" fill="url(#pv-plaque)" stroke="#3a342e" stroke-width="1.2"/>
  <path d="M268 142l-72 68h-24l4-68z" fill="url(#pv-plaque)" stroke="#3a342e" stroke-width="1.2"/>
  <path d="M196 30h-24l.7 12h36z" fill="#c8642c"/>
  <path d="M196 210h-24l.7-12h36z" fill="#c8642c"/>
  <path d="M174 64h46M175 82h59M174 176h46M175 158h59" stroke="#6f6a62" stroke-width="1"/>
  <path d="M392 120l-52-16-60-10H150l-46 6v40l46 6h130l60-10z" fill="url(#pv-plaque)" stroke="#3a342e" stroke-width="1.4"/>
  <path d="M150 94v52M204 94v52M250 94v52M300 97v46M340 104v32" stroke="#7a756c" stroke-width="1"/>
  <g fill="#5a544c"><circle cx="156" cy="99" r="1.3"/><circle cx="156" cy="141" r="1.3"/><circle cx="244" cy="99" r="1.3"/><circle cx="244" cy="141" r="1.3"/><circle cx="294" cy="101" r="1.3"/><circle cx="294" cy="139" r="1.3"/></g>
  <path d="M332 120l-40-11H160l-26 4v14l26 4h132z" fill="#5b636a" stroke="#3a424a"/>
  <path d="M392 120l-36-11v22z" fill="#c8642c"/>
  <rect x="166" y="117" width="122" height="6" fill="#c8642c"/>
  <ellipse cx="318" cy="120" rx="16" ry="7" fill="#ffb347" stroke="#5a3a1a"/>
  <ellipse cx="322" cy="118" rx="7" ry="2.4" fill="#ffd99a" opacity=".8"/>
</g>
<g class="pv-piece" data-piece="soute">
  <rect x="178" y="102" width="56" height="10" rx="2" fill="#3e464d" stroke="#1a1f23"/>
  <rect x="178" y="128" width="56" height="10" rx="2" fill="#3e464d" stroke="#1a1f23"/>
  <path d="M192 102v10M206 102v10M220 102v10M192 128v10M206 128v10M220 128v10" stroke="#1a1f23"/>
  <g fill="#ffd99a"><rect x="181" y="105" width="7" height="4"/><rect x="195" y="105" width="7" height="4" opacity=".6"/><rect x="181" y="131" width="7" height="4" opacity=".8"/></g>
</g>
<g class="pv-piece" data-piece="radar">
  <path d="M150 120h-14" stroke="#30373d" stroke-width="3"/>
  <circle cx="148" cy="120" r="10" fill="#2b3237" stroke="#9aaaa1" stroke-width="1.4"/>
  <path d="M141 113a10 10 0 0 1 14 0M143.5 116a6 6 0 0 1 9 0" fill="none" stroke="#62e36c" stroke-width="1.2"/>
  <circle cx="148" cy="120" r="2" fill="#62e36c"/>
</g>
<g class="pv-piece" data-piece="scanner">
  <path d="M384 105q20 15 0 30M392 100q26 20 0 40" fill="none" stroke="#62e36c" stroke-width="1.2" opacity=".55"/>
  <circle cx="370" cy="120" r="4" fill="#11161a" stroke="#62e36c" stroke-width="1.4"/>
  <circle cx="370" cy="120" r="1.6" fill="#62e36c"/>
</g>
<g class="pv-tourelle">
  <rect x="258" y="117.5" width="32" height="5" rx="1" fill="#4a535b" stroke="#11161a"/>
  <circle cx="256" cy="120" r="10" fill="url(#pv-acier)" stroke="#11161a"/>
  <circle cx="256" cy="120" r="4" fill="#30373d"/>
</g>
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
