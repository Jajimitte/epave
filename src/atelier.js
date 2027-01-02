// Écran de l'Atelier (étape E8) : l'équipement du héros (arme, armure, outil, lampe), achat en
// ferraille ou fabrication en ferraille, minerai et échantillons ; les consommables (stimpak,
// batterie, kit de réparation) fabriqués à l'unité ; les voies de compétences (points à
// dépenser). Même charte que le Chantier (en-tête, panneaux de métal riveté, pastilles de coût).
//
// - creerAtelier({ retour }) -> écran { element, entrer(onglet) } ; onglets 'equipement',
//   'consommables', 'competences'. retour() ramène à la base (bouton, Échap).
// - Désigner un objet (survol, focus) montre à gauche les statistiques qu'il donnerait
//   (« 12 → 18 »). Acheter ou fabriquer l'équipe d'office ; un refus dit ce qui manque.
// Logique (prix, stock, effets) : src/heros.js ; chiffres : data/heros.js.

import { el, svg, nombre } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { fond } from './fond.js';
import { ICONES } from './icones.js';
import { statsHeros, acheterObjet, equiper, prixObjet, fabriquerConsommable, bonusHeros } from './heros.js';
import { dessinerPortraitHeros, blocNiveau, blocStats, blocEquipement, blocVoies, investir, texteBonus } from './ficheHeros.js';
import { texteManque } from './chantier.js';
import { modificateurs } from './modificateurs.js';
import { EMPLACEMENTS_HEROS, EQUIPEMENT, CONSOMMABLES, NOMS_BONUS, TEXTES_HEROS as T } from '../data/heros.js';
import { RESSOURCES } from '../data/ressources.js';

const RES = ['ferraille', 'minerai', 'echantillons'];
const nomRes = (id) => RESSOURCES.find((r) => r.id === id)?.nom || id;
const icone = (id, classe = 'icone') => svg(ICONES[id] || ICONES.atelier, `viewBox="0 0 24 24" class="${classe}"`);
const remplir = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const NOMS_STATS = { degats: 'dégâts', defense: 'défense', pvMax: 'PV', porteeLampe: 'm de lampe', batteries: 'batterie', vitesse: '% d\'allure' };

// Petites icônes des emplacements (traits, 24 x 24).
const PICTOS = {
  arme: '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3 14h11l3-3h4v4h-3l-2 2H9l-2 4H4l1-4H3z"/><path d="M14 11V8"/></g>',
  armure: '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M7 4l5 2 5-2 3 4-2 3v9H6v-9L4 8z"/><path d="M12 6v14M8 12h8"/></g>',
  outil: ICONES.atelier,
  lampe: '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="9" cy="12" r="4"/><path d="M13 9l7-3v12l-7-3M3 12h2M9 4v2M9 18v2"/></g>',
};

// Dessins des consommables (traits, 48 x 48).
const TR = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const VISUELS = {
  stimpak: `<g ${TR}><path d="M30 6l12 12M34 10l-20 20-6 2 2-6 20-20M20 16l12 12M11 37l-5 5"/><path d="M17 23l4 4M21 19l4 4" opacity=".6"/></g><path d="M13 27l8-8 6 6-8 8z" fill="#c8642c" opacity=".55"/>`,
  batterie: `<g ${TR}><rect x="9" y="12" width="26" height="26" rx="3"/><path d="M35 20h4v10h-4M15 6h14v6H15"/></g><path d="M24 16l-6 11h6l-3 9 8-12h-6l3-8z" fill="currentColor" opacity=".8"/>`,
  kit: `<g ${TR}><rect x="5" y="14" width="38" height="26" rx="3"/><path d="M17 14V9h14v5M24 20v14M17 27h14"/><path d="M5 22h6M37 22h6" opacity=".6"/></g>`,
};

let derniereAnnonce = '', tAnnonce = 0;
function annoncer(t, refus = false) {
  const m = performance.now();
  if (t === derniereAnnonce && m - tAnnonce < 3500) return;
  derniereAnnonce = t; tAnnonce = m;
  ecrans.message(t, undefined, refus);
}

function texteObjet(o) {
  const morceaux = Object.entries(o.stats || {}).filter(([, q]) => q).map(([k, q]) => `${q > 0 ? '+' : '−'}${Math.abs(q)} ${NOMS_STATS[k]}`);
  const b = texteBonus(o.bonus);
  if (b) morceaux.push(b);
  return morceaux.join(', ') || 'De départ';
}

function pastilles(cout, ressources) {
  return el('span', { class: 'ch-cout' }, Object.entries(cout).map(([id, q]) =>
    el('span', { class: `ch-pastille ch-p-${id}${(ressources[id] ?? 0) < q ? ' ch-manque' : ''}`, title: nomRes(id) },
      icone(id), el('span', {}, nombre(q)), el('span', { class: 'visuellement-cache' }, ` ${nomRes(id).toLowerCase()}`))));
}

// Statistiques qu'aurait le héros avec l'objet o à la place de l'actuel.
function apercu(etat, o) {
  if (!o || etat.heros.equipement[o.emplacement] === o.id) return null;
  const essai = { ...etat, heros: { ...etat.heros, equipement: { ...etat.heros.equipement, [o.emplacement]: o.id } } };
  return statsHeros(essai, modificateurs(essai));
}

export function creerAtelier({ retour }) {
  const valeurs = {};
  const barre = el('div', { class: 'ch-ressources', role: 'group', 'aria-label': 'Réserves de la base' },
    RES.map((id) => {
      valeurs[id] = el('span', { class: 'ch-res-valeur' }, '0');
      return el('span', { class: `ch-res ch-res-${id}`, title: nomRes(id) }, icone(id), el('span', { class: 'ch-res-nom' }, nomRes(id)), valeurs[id]);
    }));
  const bRetour = el('button', { class: 'bouton ch-retour', type: 'button', title: T.retourAide, onclick: () => retour() },
    svg('<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>', 'viewBox="0 0 24 24" class="icone"'),
    el('span', {}, T.retour));

  // --- Gauche : le héros ------------------------------------------------------------------
  const portrait = el('canvas', { class: 'at-portrait', 'aria-hidden': 'true' });
  // Kael en transmission, comme dans la console de bord ; il s'arrête quand l'écran est caché.
  let anime = false;
  function montrerKael() {
    if (anime || !portrait.clientWidth || !partie.etat) return;
    anime = true;
    import('./heros3d.js').then((m) => m.animerPortrait(portrait, partie.etat.heros.equipement), () => dessinerPortraitHeros(portrait, partie.etat.heros.equipement));
  }
  const zonePorte = el('div', {});
  const zoneNiveau = el('div', {});
  const zoneStats = el('div', {});
  const legende = el('p', { class: 'at-legende', 'aria-live': 'polite' });
  const zoneBonus = el('ul', { class: 'at-bonus' });
  const gauche = el('section', { class: 'ch-baie at-heros', 'aria-label': T.ficheTitre },
    el('div', { class: 'at-identite' }, portrait,
      el('div', { class: 'at-identite-texte' }, el('h3', { class: 'hr-nom' }, T.nom), el('span', { class: 'hr-metier' }, T.metier), zoneNiveau)),
    el('h3', { class: 'ch-sous-titre' }, T.stats), zoneStats,
    el('h3', { class: 'ch-sous-titre' }, T.bonusTitre), zoneBonus,
    el('h3', { class: 'ch-sous-titre' }, T.equipement), zonePorte, legende);

  // --- Droite : onglets -------------------------------------------------------------------
  const ONGLETS = [['equipement', T.ongletEquipement], ['consommables', T.ongletConsommables], ['competences', T.ongletCompetences]];
  const onglets = {}, panneaux = {};
  const liste = el('div', { class: 'ch-onglets', role: 'tablist', 'aria-label': T.atelierTitre });
  for (const [id, nom] of ONGLETS) {
    onglets[id] = el('button', { class: 'ch-onglet', type: 'button', role: 'tab', id: `at-onglet-${id}`, 'aria-controls': `at-panneau-${id}`, onclick: () => montrer(id, true) }, nom);
    panneaux[id] = el('div', { class: `ch-panneau at-panneau-${id}`, role: 'tabpanel', id: `at-panneau-${id}`, 'aria-labelledby': `at-onglet-${id}` });
    liste.append(onglets[id]);
  }
  liste.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = ONGLETS.findIndex(([id]) => id === actif);
    montrer(ONGLETS[(i + (e.key === 'ArrowRight' ? 1 : ONGLETS.length - 1)) % ONGLETS.length][0], true);
  });
  let actif = 'equipement', designe = null;
  function montrer(id, focus = false) {
    actif = id;
    for (const [k] of ONGLETS) {
      onglets[k].setAttribute('aria-selected', String(k === id));
      onglets[k].tabIndex = k === id ? 0 : -1;
      panneaux[k].hidden = k !== id;
    }
    if (focus) onglets[id].focus({ preventScroll: true });
    designer(null);
  }

  function designer(o) {
    designe = o;
    const e = partie.etat;
    if (!e) return;
    zoneStats.replaceChildren(blocStats(e, apercu(e, o)));
    legende.replaceChildren(o ? el('strong', {}, o.nom) : el('strong', {}, T.atelierSous), ' ', o ? o.description : 'Désignez un objet pour comparer.');
  }

  // --- Équipement -------------------------------------------------------------------------
  function dessinerEquipement(e) {
    const h = e.heros;
    panneaux.equipement.replaceChildren(el('div', { class: 'at-emplacements' }, EMPLACEMENTS_HEROS.map((em) =>
      el('section', { class: `at-emplacement at-empl-${em.id}`, 'aria-label': em.nom },
        el('h3', { class: 'at-empl-titre' }, svg(PICTOS[em.id], 'viewBox="0 0 24 24" class="icone"'), em.nom),
        el('ul', { class: 'at-objets' }, EQUIPEMENT.filter((o) => o.emplacement === em.id).map((o) => {
          const equipe = h.equipement[em.id] === o.id;
          const possede = h.possedes.includes(o.id);
          const cout = prixObjet(e, o);
          let action;
          if (equipe) action = el('span', { class: 'etiquette etiquette-ok' }, T.equipe);
          else if (possede) action = el('button', { class: 'bouton at-bouton', type: 'button', 'data-equiper': o.id, onclick: () => clicEquiper(o) }, T.equiper);
          else {
            const trop = Object.entries(cout).some(([k, q]) => (e.ressources[k] ?? 0) < q);
            action = [pastilles(cout, e.ressources),
              el('button', { class: `bouton at-bouton${trop ? ' ch-trop-cher' : ' bouton-principal'}`, type: 'button', 'data-objet': o.id,
                'aria-label': `${o.prix ? T.acheter : T.fabriquer} : ${o.nom}`, onclick: () => clicAcheter(o) }, o.prix ? T.acheter : T.fabriquer)];
          }
          const li = el('li', { class: `at-objet${equipe ? ' at-equipe' : ''}${possede ? ' at-possede' : ''}`, 'data-id': o.id, title: `${o.nom} : ${texteObjet(o)}` },
            o.tir ? el('img', { class: 'at-arme-image', src: new URL(`../assets/armes/${o.id}.webp`, import.meta.url).href, width: 640, height: 280, alt: '', decoding: 'async' }) : null,
            el('span', { class: 'at-objet-texte' }, el('strong', { class: 'at-objet-nom' }, o.nom), o.tir ? el('span', { class: 'at-arme-tir' }, o.tir) : null, el('span', { class: 'at-objet-effet' }, texteObjet(o).replace(/ ([%m])/g, '\u00a0$1'))),
            action, el('span', { class: 'ch-refus at-refus', role: 'status' }));
          li.addEventListener('pointerenter', () => designer(o));
          li.addEventListener('focusin', () => designer(o));
          li.addEventListener('pointerleave', () => { if (!li.contains(document.activeElement)) designer(null); });
          return li;
        }))))));
  }

  function refuser(li, m) {
    const t = texteManque(m);
    const r = li?.querySelector('.at-refus');
    if (r) r.textContent = t;
    li?.classList.remove('ch-secousse'); void li?.offsetWidth; li?.classList.add('ch-secousse');
    annoncer(t, true);
  }
  function clicAcheter(o) {
    let r = { ok: false };
    partie.modifier((e) => { r = acheterObjet(e, o.id); });
    const li = () => panneaux.equipement.querySelector(`.at-objet[data-id="${o.id}"]`);
    if (!r.ok) { if (r.manque) refuser(li(), r.manque); return; }
    partie.sauverMaintenant();
    annoncer(remplir(o.prix ? T.achete : T.fabrique, { nom: o.nom }));
    li()?.classList.add('ch-eclat');
    designer(null);
  }
  function clicEquiper(o) {
    let ok = false;
    partie.modifier((e) => { ok = equiper(e, o.id); });
    if (!ok) return;
    partie.sauverMaintenant();
    annoncer(remplir(T.equipeAnnonce, { nom: o.nom }));
    designer(null);
  }

  // --- Consommables -----------------------------------------------------------------------
  function dessinerConsommables(e) {
    panneaux.consommables.replaceChildren(el('div', { class: 'at-consos' }, CONSOMMABLES.map((c) => {
      const n = e.consommables[c.id] || 0;
      const plein = n >= c.max;
      const cout = prixObjet(e, c);
      const trop = Object.entries(cout).some(([k, q]) => (e.ressources[k] ?? 0) < q);
      return el('article', { class: 'at-conso', 'data-id': c.id },
        el('header', { class: 'at-conso-tete' },
          el('h3', { class: 'at-conso-nom' }, c.nom),
          el('span', { class: 'etiquette at-ou' }, T.ou[c.ou])),
        el('div', { class: 'at-conso-visuel', 'aria-hidden': 'true' }, svg(VISUELS[c.id], 'viewBox="0 0 48 48"')),
        el('p', { class: 'at-conso-desc' }, c.description),
        el('div', { class: 'at-stock' },
          el('span', { class: 'at-crans', 'aria-hidden': 'true' }, Array.from({ length: c.max }, (_, k) => el('i', { class: k < n ? 'plein' : '' }))),
          el('span', { class: 'at-stock-texte', 'data-stock': c.id }, remplir(T.stock, { n, max: c.max }))),
        el('div', { class: 'ch-pied' },
          plein ? el('span', { class: 'etiquette etiquette-ok' }, T.stockPlein) : pastilles(cout, e.ressources),
          el('button', { class: `bouton at-bouton${trop || plein ? ' ch-trop-cher' : ' bouton-principal'}`, type: 'button', 'data-fabriquer': c.id,
            disabled: plein || undefined, 'aria-label': `${T.fabriquerUn} : ${c.nom}`, onclick: () => clicFabriquer(c) }, T.fabriquerUn)),
        el('p', { class: 'ch-refus', role: 'status' }));
    })), el('div', { class: 'at-encart' }, el('strong', {}, T.emporteTitre), el('span', {}, T.emporteTexte)));
  }
  function clicFabriquer(c) {
    let r = { ok: false };
    partie.modifier((e) => { r = fabriquerConsommable(e, c.id); });
    const carte = panneaux.consommables.querySelector(`.at-conso[data-id="${c.id}"]`);
    if (!r.ok) {
      if (r.manque) {
        const t = texteManque(r.manque);
        carte.querySelector('.ch-refus').textContent = t;
        carte.classList.remove('ch-secousse'); void carte.offsetWidth; carte.classList.add('ch-secousse');
        annoncer(t, true);
      }
      return;
    }
    partie.programmer();
    annoncer(remplir(T.consommableFabrique, { nom: c.nom, n: r.n }));
    carte.classList.remove('ch-eclat'); void carte.offsetWidth; carte.classList.add('ch-eclat');
  }

  // --- Compétences ------------------------------------------------------------------------
  function dessinerCompetences(e) {
    panneaux.competences.replaceChildren(blocVoies(e, { depenser: (v) => { investir(v); } }));
  }

  // --- Mise à jour --------------------------------------------------------------------------
  function rafraichir(e) {
    if (!e || element.hidden) return;
    const f = document.activeElement?.dataset || {};
    for (const id of RES) valeurs[id].textContent = nombre(e.ressources[id] ?? 0);
    zoneNiveau.replaceChildren(blocNiveau(e));
    const b = Object.entries(bonusHeros(e) || {}).filter(([, q]) => q);
    zoneBonus.replaceChildren(...(b.length ? b.map(([k, q]) => el('li', { class: q < 0 && k !== 'contamination' && k !== 'prixAtelier' ? 'at-malus' : '' },
      el('span', {}, NOMS_BONUS[k] || k), el('strong', {}, `${q > 0 ? '+' : '−'}${Math.abs(q)} %`)))
      : [el('li', { class: 'at-bonus-vide' }, T.bonusAucun)]));
    zonePorte.replaceChildren(blocEquipement(e));
    dessinerEquipement(e);
    dessinerConsommables(e);
    dessinerCompetences(e);
    designer(designe && document.querySelector(`.at-objet[data-id="${designe.id}"]:hover`) ? designe : null);
    montrerKael();
    onglets.competences.classList.toggle('at-a-depenser', e.heros.points > 0);
    // Focus gardé sur le bouton cliqué (il est redessiné).
    const sel = f.objet ? `.at-bouton[data-objet="${f.objet}"]` : f.fabriquer ? `[data-fabriquer="${f.fabriquer}"]` : f.voie ? `.hr-investir[data-voie="${f.voie}"]` : null;
    if (sel || f.equiper) {
      const c = sel && element.querySelector(sel);
      (c && !c.disabled ? c : onglets[actif]).focus({ preventScroll: true });
    }
  }
  partie.surChangement(rafraichir);

  const element = el('section', { id: 'ecran-atelier', class: 'ecran', 'aria-labelledby': 'at-titre' },
    el('header', { class: 'ch-haut' }, bRetour,
      el('div', { class: 'ch-titres' }, el('h2', { id: 'at-titre' }, T.atelierTitre), el('span', { class: 'ch-sur' }, T.atelierSous)),
      barre),
    el('div', { class: 'ch-corps at-corps' }, gauche, el('section', { class: 'ch-atelier at-droite' }, liste, ...Object.values(panneaux))));
  element.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); retour(); }
  });

  return {
    element,
    entrer(onglet) {
      fond.mode('titre');
      for (const c of element.querySelectorAll('.ch-refus')) c.textContent = '';
      montrer(ONGLETS.some(([id]) => id === onglet) ? onglet : 'equipement');
      for (const [k] of ONGLETS) onglets[k].toggleAttribute('data-focus-initial', k === actif);
      rafraichir(partie.etat);
      requestAnimationFrame(montrerKael);
    },
  };
}
