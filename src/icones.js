// Icônes dessinées en SVG (trait). Chaque entrée est le contenu d'un <svg viewBox="0 0 24 24">.

const T = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';

export const ICONES = {
  // Ressources
  ferraille: `<g ${T}><path d="M4 15l5-9 4 3 5-3 2 8-6 5-7-1z"/><path d="M9 6l1 6 5 1"/></g>`,
  minerai: `<g ${T}><path d="M5 14l3-7 7-2 4 5-1 7-7 3-5-3z"/><path d="M8 7l3 6 7-3M11 13l-1 7"/></g>`,
  carburant: `<g ${T}><rect x="6" y="5" width="12" height="15" rx="2"/><path d="M9 5V3h6v2"/><path d="M12 9c-2 3-2.5 4-2.5 5a2.5 2.5 0 005 0c0-1-.5-2-2.5-5z"/></g>`,
  echantillons: `<g ${T}><path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/><path d="M7.5 15h9"/></g>`,
  donnees: `<g ${T}><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h3M8 12h8M8 15h5"/><circle cx="16" cy="9" r="1"/></g>`,
  noyaux: `<g ${T}><path d="M12 3l7 4v10l-7 4-7-4V7z"/><circle cx="12" cy="12" r="3"/></g>`,

  // Distorsion : chevrons et traits de vitesse.
  distorsion: `<g ${T}><path d="M11 6l6 6-6 6"/><path d="M16 6l6 6-6 6" opacity=".55"/><path d="M2 9h6M3 12h5M2 15h6"/></g>`,

  // Modules
  atelier: `<g ${T}><path d="M14.5 6.5a4 4 0 00-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 005.3-5.3l-2.5 2.5-2.3-.7-.7-2.3z"/></g>`,
  labo: `<g ${T}><path d="M9 3h6M10 3v5l-5 10a2 2 0 002 3h10a2 2 0 002-3l-5-10V3"/><path d="M7 15h10"/><circle cx="11" cy="18" r=".6"/><circle cx="14" cy="17" r=".6"/></g>`,
  cartographie: `<g ${T}><circle cx="12" cy="12" r="8"/><path d="M12 4v2M12 18v2M4 12h2M18 12h2"/><path d="M14.5 9.5l-1.5 4-3.5 1 1.5-4z"/></g>`,
  archives: `<g ${T}><rect x="4" y="4" width="16" height="5" rx="1"/><rect x="5" y="9" width="14" height="11" rx="1"/><path d="M10 13h4"/></g>`,
  marche: `<g ${T}><path d="M12 4v16M6 20h12"/><path d="M5 8h14"/><path d="M5 8l-2.5 6h5zM19 8l-2.5 6h5z"/></g>`,
  infirmerie: `<g ${T}><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></g>`,
  baie: `<g ${T}><path d="M4 14l8-9 8 9"/><path d="M8 14v5h8v-5"/><path d="M12 9v6"/></g>`,

  // Types de points d'intérêt et de sorties (étiquettes, repères du radar), E2e.
  epave: `<g ${T}><path d="M3 13l4-4h7l3 2h4l-2 4h-5l-2 2H7z"/><path d="M10 9v-3M14 9l2-3"/><path d="M5 18l2-1M17 17l2 1"/></g>`,
  planete: `<g ${T}><path d="M4 9.5l6-4 3.2 3.6-1.6 4-5.2.6z"/><path d="M14.5 12.2l5.5-1.4.6 5-4.4 2.4-2.6-2.6z"/><path d="M6.5 17.5l3.4-1 1.4 2.8-3 1.4z"/><path d="M16.5 5.5l2.6 1M3.5 14.6l1.2.8"/></g>`,
  signal: `<g ${T}><path d="M12 21V11"/><circle cx="12" cy="8" r="1.8"/><path d="M8 4.5a5 5 0 000 7M16 4.5a5 5 0 010 7M5.5 2a9 9 0 000 12M18.5 2a9 9 0 010 12"/></g>`,
  nid: `<g ${T}><path d="M5 15c-1-5 3-9 7-9s8 4 7 9c-.6 3-3.5 5-7 5s-6.4-2-7-5z"/><circle cx="12" cy="13" r="2.2"/><path d="M8 8l-2-3M16 8l2-3"/></g>`,
  nidmere: `<g ${T}><path d="M3.5 14c-1-6 3.5-10.5 8.5-10.5S21.5 8 20.5 14c-.7 4-4.4 6.5-8.5 6.5S4.2 18 3.5 14z"/><circle cx="12" cy="12.5" r="3"/><circle cx="12" cy="12.5" r=".8"/><path d="M7 7L4.5 3.5M17 7l2.5-3.5M12 3.5V1.5"/></g>`,
  marchand: `<g ${T}><path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v6.5M12 14.5V21M4.2 7.5l5.6 3.2M14.2 13.3l5.6 3.2"/></g>`,
  anomalie: `<g ${T}><path d="M12 12m-1.5 0a1.5 1.5 0 103 0a1.5 1.5 0 10-3 0"/><path d="M12 6.5a5.5 5.5 0 015.5 5.5M12 17.5A5.5 5.5 0 016.5 12M17 4.5a9 9 0 012.5 9M7 19.5a9 9 0 01-2.5-9"/></g>`,
  gardien: `<g ${T}><path d="M12 2l5 8-5 12-5-12z"/><circle cx="12" cy="10" r="1.6"/><path d="M3 9l3 1M21 9l-3 1M4 16l3-1M20 16l-3-1"/></g>`, // E3
  source: `<g ${T}><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="10" opacity=".55"/></g>`, // E3
  balise: `<g ${T}><path d="M7 21V3"/><path d="M7 4h10l-2.5 3.5L17 11H7"/></g>`, // E3 : balise posée
  phare: `<g ${T}><path d="M10 21l1-12h2l1 12z"/><path d="M9 9h6V6H9z"/><path d="M12 3v3M5 7l3 1M19 7l-3 1M7 21h10"/></g>`, // E3 : le Phare (La descente)
  troudenoir: `<g ${T}><circle cx="12" cy="12" r="3.5" fill="currentColor" fill-opacity=".35"/><ellipse cx="12" cy="12" rx="10" ry="4"/></g>`,
  faille: `<g ${T}><path d="M12 2c-2 4 2 6 0 10s2 6 0 10"/><path d="M8 6c-1.5 3 1 4 0 6.5M16 6c1.5 3-1 4 0 6.5" opacity=".6"/></g>`,
  porte: `<g ${T}><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5.5" stroke-dasharray="2 2"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/></g>`,
  galaxie: `<g ${T}><path d="M12 12c0-3 3-4.5 5.5-3.5M12 12c0 3-3 4.5-5.5 3.5M12 12c3 0 4.5 3 3.5 5.5M12 12c-3 0-4.5-3-3.5-5.5"/><path d="M17.5 8.5C20 10 20 15 16 18M6.5 15.5C4 14 4 9 8 6" opacity=".6"/><circle cx="12" cy="12" r="1"/></g>`,
  inconnu: `<g ${T}><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 114 2c-1 .7-1.6 1.2-1.6 2.5"/><circle cx="12" cy="17" r=".6"/></g>`,

  // Interface
  partir: `<g ${T}><path d="M5 19l4-4M12 4c4 0 8 4 8 8l-6 6-8-8z"/><circle cx="14" cy="10" r="1.5"/><path d="M6 14l-2 2 4 4 2-2"/></g>`,
  options: `<g ${T}><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></g>`,
  menu: `<g ${T}><path d="M4 7h16M4 12h16M4 17h16"/></g>`,
  retour: `<g ${T}><path d="M10 6l-6 6 6 6M4 12h16"/></g>`,
};

// Le vaisseau amarré, dessiné plus grand (viewBox 0 0 120 56).
export const VAISSEAU_AMARRE = `
  <defs>
    <linearGradient id="coque" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5a524a"/><stop offset=".5" stop-color="#3a342e"/><stop offset="1" stop-color="#1c1916"/>
    </linearGradient>
  </defs>
  <path d="M2 28h10M2 18v20" stroke="#6b6158" stroke-width="3" fill="none"/>
  <path d="M12 22h8l6-8h44l28 10 14 4-14 4-28 10H26l-6-8h-8z" fill="url(#coque)" stroke="#8a7f73" stroke-width="1.2"/>
  <path d="M26 14l-4 14 4 14M70 14v28" stroke="#2c2723" stroke-width="1.4" fill="none"/>
  <path d="M84 21l14 4" stroke="#c8642c" stroke-width="1.6"/>
  <rect x="34" y="23" width="6" height="3" fill="#ffd99a" opacity=".9"/>
  <rect x="44" y="23" width="6" height="3" fill="#ffd99a" opacity=".55"/>
  <rect x="54" y="23" width="6" height="3" fill="#ffd99a" opacity=".8"/>
  <path d="M98 28h12" stroke="#ffd99a" stroke-width="1.5" opacity=".7"/>
`;
