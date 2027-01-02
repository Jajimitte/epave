// La base : scène principale. Une tour centrale (le phare et sa lanterne), des modules
// accrochés de chaque côté par des passerelles, la barre des ressources en haut et les
// actions en bas.
//
// Les modules viennent de data/modules.js (colonne, rang, coût). Construit : panneau éclairé.
// Pas encore construit : échafaudage verrouillé avec son coût en noyaux. Chaque module est
// un vrai bouton (souris, toucher, Tab, Entrée) ; les flèches passent d'un module à l'autre.
// Toucher un module : le Chantier ouvre son écran, la Cartographie sa fenêtre (cartographie.js),
// les autres une fenêtre provisoire (description, ce qui arrive bientôt).
// E7b : la Baie se construit depuis sa fenêtre d'échafaudage (noyaux), puis ouvre son écran
// (baie()) ; les Archives listent les signaux captés par la Baie.
// E8 : l'Atelier ouvre son écran (atelier()) ; le bouton du héros, sous les réserves, ouvre la
// fiche du héros (niveau, points à dépenser signalés).

import { el, svg, nombre, pluriel } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { fond } from './fond.js';
import { ouvrirOptions } from './options.js';
import { ICONES, VAISSEAU_AMARRE } from './icones.js';
import { ouvrirCartographie } from './cartographie.js';
import { ouvrirJournal } from './journalChapitre.js';
import { TEXTES_PROFONDEUR } from '../data/textesProfondeur.js';
import { creerFaisceaux, fenetresSecteurs, texteSecteurPhare } from './faisceaux.js';
import { MODULES } from '../data/modules.js';
import { RESSOURCES } from '../data/ressources.js';
import { TEXTES } from '../data/textes.js';
import { ouvrirFicheHeros } from './ficheHeros.js';
import { TEXTES_HEROS } from '../data/heros.js';
import { creerSuiviCrise, ouvrirCrise, ouvrirFinCrise, garderModule } from './crisesEcran.js';
import { bloque, criseActive, candidate, verifier, definition } from './crises.js';
import { TEXTES_CRISES } from '../data/crises.js';
import { notesArchives } from './baie.js';
import { infirmerieConstruite } from './baieEtat.js';
import { TEXTES_BAIE } from '../data/baie.js';
import { creerBoutonPhare, creerVoyantsFaisceaux, entreePhare, blocService, etiquetteModule, ouvrirPhareVivant } from './phareVivantEcran.js'; // Vie de la base
import { attenduAu, indiceDe } from './phareVivant.js';
import { TEXTES_PHARE_VIVANT } from '../data/phareVivant.js';
import { creerQuais } from './quais.js'; // RT
import { modeleVaisseau } from './vaisseau.js';
import { creerBaseEcran } from './baseEcran.js'; // la base en 3D

const T = TEXTES.phare;
// Réserves de la base : le carburant n'y est plus (c'est la soute du vaisseau, depuis E2b).
const RESSOURCES_PHARE = RESSOURCES.filter((r) => !r.soute);

const LANTERNE = `
  <defs>
    <radialGradient id="lueur" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffd99a" stop-opacity=".9"/>
      <stop offset=".45" stop-color="#ffd99a" stop-opacity=".25"/>
      <stop offset="1" stop-color="#ffd99a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="metal" x1="0" x2="1">
      <stop offset="0" stop-color="#1c1916"/><stop offset=".45" stop-color="#4a433c"/><stop offset="1" stop-color="#171412"/>
    </linearGradient>
  </defs>
  <circle class="lanterne-lueur" cx="80" cy="66" r="62" fill="url(#lueur)"/>
  <path d="M80 4v16" stroke="#6b6158" stroke-width="2"/>
  <circle cx="80" cy="4" r="2.5" fill="#e0453a" class="balise-rouge"/>
  <path d="M56 40c0-14 11-22 24-22s24 8 24 22z" fill="url(#metal)" stroke="#5a524a"/>
  <rect x="58" y="40" width="44" height="44" fill="#2a1f14" stroke="#5a524a"/>
  <rect class="lanterne-feu" x="64" y="46" width="32" height="34" fill="#ffd99a"/>
  <path d="M69 40v44M80 40v44M91 40v44" stroke="#3a342e" stroke-width="3"/>
  <path d="M40 84h80v8H40z" fill="url(#metal)" stroke="#5a524a"/>
  <path d="M44 84v-10M56 84v-10M104 84v-10M116 84v-10M42 74h76" stroke="#6b6158" stroke-width="1.5" fill="none"/>
  <path d="M56 92h48l-4 48H60z" fill="url(#metal)" stroke="#3a342e"/>
  <path d="M60 104h40M61 118h38" stroke="#2c2723" stroke-width="2"/>
`;

function icone(id) {
  return svg(ICONES[id] || ICONES.archives, 'viewBox="0 0 24 24" class="icone"');
}

export function creerPhare({ partir, menu, chantier, atelier, baie }) {
  // --- Barre des ressources ---------------------------------------------------------
  const valeurs = {};
  const barreRes = el('button', { class: 'barre-ressources', type: 'button', 'aria-label': T.stockTitre, onclick: ouvrirStock },
    RESSOURCES_PHARE.map((r) => {
      valeurs[r.id] = el('span', { class: 'ressource-valeur' }, '0');
      return el('span', { class: `ressource ressource-${r.id}`, title: r.nom },
        icone(r.id), el('span', { class: 'ressource-nom' }, r.nom), valeurs[r.id]);
    }));

  // --- Station ----------------------------------------------------------------------
  const boutons = new Map();
  const station = el('div', { class: 'station', role: 'group', 'aria-label': 'Modules de la base' });
  station.append(
    el('div', { class: 'tour', 'aria-hidden': 'true' }, el('div', { class: 'tour-fut' })),
    el('div', { class: 'lanterne', 'aria-hidden': 'true' }, svg(LANTERNE, 'viewBox="0 0 160 140" class="lanterne-svg"')),
  );
  // Vie de la base : les voyants des faisceaux, sous la lanterne (éteint, vacillant, allumé).
  const voyants = creerVoyantsFaisceaux();
  station.querySelector('.lanterne').append(voyants.element);
  const quais = creerQuais(); // RT : épaves légendaires amarrées, de part et d'autre de la lanterne
  station.querySelector('.lanterne').append(quais.element);
  for (const m of MODULES) {
    const etat = el('span', { class: 'module-etat' });
    const visuel = m.id === 'chantier'
      ? el('span', { class: 'module-visuel module-vaisseau' }, svg(VAISSEAU_AMARRE, 'viewBox="0 0 120 56" class="vaisseau"'))
      : el('span', { class: 'module-visuel' }, icone(m.id));
    const b = el('button', {
      class: `module module-${m.colonne}`, type: 'button', 'data-id': m.id,
      style: `grid-row:${m.rang + 2};grid-column:${m.colonne === 'gauche' ? 1 : 3}`,
      onclick: () => ouvrirModule(m),
    },
    el('span', { class: 'module-passerelle', 'aria-hidden': 'true' }),
    visuel,
    el('span', { class: 'module-texte' }, el('span', { class: 'module-nom' }, m.nom), el('span', { class: 'module-role' }, m.role), etat),
    el('span', { class: 'module-fenetres', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')));
    b._etat = etat;
    boutons.set(m.id, b);
    station.append(b);
  }
  boutons.get('chantier').setAttribute('data-focus-initial', '');

  // Flèches : déplacement du focus entre modules (même grille que l'affichage).
  station.addEventListener('keydown', (e) => {
    const b = e.target.closest('.module');
    if (!b || element.classList.contains('phare-base')) return; // la base a ses propres flèches
    const m = MODULES.find((x) => x.id === b.dataset.id);
    let cible = null;
    if (e.key === 'ArrowUp') cible = MODULES.find((x) => x.colonne === m.colonne && x.rang === m.rang - 1);
    else if (e.key === 'ArrowDown') {
      cible = MODULES.find((x) => x.colonne === m.colonne && x.rang === m.rang + 1);
      if (!cible) { e.preventDefault(); bPartir.focus(); return; }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const col = e.key === 'ArrowLeft' ? 'gauche' : 'droite';
      cible = MODULES.find((x) => x.colonne === col && x.rang === m.rang);
    } else return;
    e.preventDefault();
    if (cible) boutons.get(cible.id).focus();
  });

  // --- Actions ----------------------------------------------------------------------
  const sousPartir = el('span', { class: 'partir-sous', hidden: true }); // la base : le lieu de départ, dans le bouton
  const bPartir = el('button', { class: 'bouton bouton-principal bouton-partir', type: 'button', onclick: partir },
    icone('partir'), el('span', { class: 'partir-textes' }, el('span', {}, T.partir), sousPartir));
  const bOptions = el('button', { class: 'bouton bouton-icone', type: 'button', onclick: () => ouvrirOptions() },
    icone('options'), el('span', { class: 'bouton-libelle' }, T.options));
  const bMenu = el('button', { class: 'bouton bouton-icone', type: 'button', onclick: menu },
    icone('menu'), el('span', { class: 'bouton-libelle' }, T.menu));
  bPartir.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); boutons.get(element.classList.contains('phare-base') ? 'labo' : 'marche').focus(); }
  });

  // EC : secteur en cours, indices et départ (Cartographie), et le journal du chapitre (J).
  const valRecord = el('span', { class: 'phare-record-valeur' });
  const valDepart = el('span', { class: 'phare-depart-valeur' });
  const record = el('button', { class: 'phare-record', type: 'button', onclick: () => ouvrirCartographie() },
    icone('cartographie'), valRecord, el('span', { class: 'phare-record-sep', 'aria-hidden': 'true' }, '·'), valDepart);
  const bJournal = el('button', { class: 'phare-journal', type: 'button', 'data-id': 'journal', title: TEXTES_PROFONDEUR.descente.journalAide, onclick: () => ouvrirJournal() },
    icone('archives'), el('span', {}, 'Journal'), el('kbd', { 'aria-hidden': 'true' }, 'J'));
  const faisceaux = creerFaisceaux();
  const bPhareVivant = creerBoutonPhare(); // Vie de la base : emplacements, faisceaux, journal de la base
  // E8 : le héros (fiche), sous les réserves, à côté du record.
  const valHeros = el('span', { class: 'phare-heros-valeur' });
  const bHeros = el('button', { class: 'phare-heros', type: 'button', title: TEXTES_HEROS.ficheTitre,
    onclick: () => ouvrirFicheHeros({ atelier }) }, valHeros);
  // E10 : crise en cours, sous les réserves (un clic ouvre l'écran de crise).
  const suiviCrise = creerSuiviCrise('suivi-crise-phare');
  const element = el('section', { id: 'ecran-phare', class: 'ecran', 'aria-label': 'La base' },
    el('header', { class: 'phare-haut' }, barreRes, el('div', { class: 'phare-haut-ligne' }, record, bJournal, bPhareVivant.element, bHeros), suiviCrise.element),
    el('div', { class: 'scene' }, station, faisceaux.element),
    el('nav', { class: 'phare-bas', 'aria-label': 'Actions' }, bPartir, el('div', { class: 'phare-bas-secondaire' }, bOptions, bMenu)));

  // La base en 3D remplace la station dessinée (PC avec WebGL) ; sinon, l'ancien écran reste.
  const base = creerBaseEcran({ ecran: element, station, boutons, partir, registre: () => ouvrirJournal(), service: (id) => [id === 'archives' ? notesArchives(partie.etat) : null, blocService(id)],
    garder: garderModule, journal: () => ouvrirPhareVivant(), entrer: { chantier, atelier, baie, cartographie: () => ouvrirCartographie() } });
  let vueModule = null; // forgePhare.js, une fois chargé
  // --- Fenêtres ---------------------------------------------------------------------
  function ouvrirModule(m) {
    if (base.ouvrir(m.id)) return;
    if (garderModule(m.id)) return; // E10 : module tenu par une crise
    if (m.id === 'chantier') { chantier(); return; } // E7a : écran du Chantier
    if (m.id === 'cartographie') { ouvrirCartographie(); return; } // E3 : choix du départ
    if (m.id === 'atelier' && atelier) { atelier(); return; } // E8 : écran de l'Atelier
    // Vie de la base : un survivant installé ouvre un module qui n'était pas constructible (le Marché).
    const construit = partie.etat?.modules[m.id]?.construit || (!m.constructible && Boolean(etiquetteModule(partie.etat, m.id)));
    if (m.id === 'baie' && construit && baie) { baie(); return; } // E7b : écran de la Baie
    const noyaux = partie.etat?.ressources.noyaux ?? 0;
    const attente = attenduAu(m.id); // le survivant que ce module attend
    const vue = vueModule?.(m.id);
    const contenu = el('div', { class: `fiche-module${vue ? ' fiche-avec-vue' : ''}` },
      vue ? el('div', { class: 'fiche-vue', 'aria-hidden': 'true' }, vue) : null,
      el('div', { class: 'fiche-tete' },
        el('span', { class: 'fiche-icone' }, icone(m.id)),
        el('span', { class: `etiquette ${construit ? 'etiquette-ok' : 'etiquette-verrou'}` }, construit ? T.enService : T.echafaudage)),
      el('p', {}, m.description),
      construit && !m.effet && etiquetteModule(partie.etat, m.id) ? null // Vie de la base : le service du survivant suit
        : construit
        ? el('div', { class: 'encart' }, m.effet
          ? el('p', {}, el('strong', {}, `${T.enService} : `), m.effet)
          : attente ? el('p', {}, `${TEXTES_PHARE_VIVANT.attendSurvivant.replace('{metier}', attente.metier)} ${indiceDe(partie.etat, attente)}`)
          : el('p', {}, el('strong', {}, `${T.arriveBientot} : `), m.bientot.toLowerCase() + '.'))
        : el('div', { class: 'encart' },
          el('p', {}, el('strong', {}, `${T.construction} : `), pluriel(m.cout, 'noyau', 'noyaux'),
            ` (vous en avez ${nombre(noyaux)}).`),
          el('p', { class: 'texte-secondaire' }, m.constructible
            ? `${TEXTES_BAIE.apresConstruction} : ${m.bientot.toLowerCase()}.`
            : attente ? `${TEXTES_PHARE_VIVANT.attendSurvivant.replace('{metier}', attente.metier)} ${indiceDe(partie.etat, attente)}`
            : `${T.arriveBientot} : la construction, puis ${m.bientot.toLowerCase()}.`)),
      m.id === 'archives' ? notesArchives(partie.etat) : null, // E7b : signaux captés par la Baie
      blocService(m.id)); // Vie de la base : le service du survivant installé ici
    // E7b : un module constructible se construit ici, avec des noyaux.
    const actions = !construit && m.constructible
      ? [{ texte: T.fermer }, { texte: TEXTES_BAIE.construire.replace('{cout}', pluriel(m.cout, 'noyau', 'noyaux')), principal: true, action: (fermer) => construire(m, fermer) }]
      : [{ texte: T.fermer, principal: true }];
    ecrans.fenetre({ titre: m.nom, contenu, actions, classe: vue ? 'fenetre-module' : '' });
  }

  function construire(m, fermer) {
    const e = partie.etat;
    if (!e || e.modules[m.id]?.construit) { fermer(); return; }
    const manque = m.cout - (e.ressources.noyaux || 0);
    if (manque > 0) { ecrans.refus(TEXTES_BAIE.manqueNoyaux.replace('{n}', manque)); return; }
    partie.modifier((x) => {
      x.ressources.noyaux -= m.cout;
      x.modules[m.id].construit = true;
      if (m.id === 'infirmerie') infirmerieConstruite(x, Date.now()); // E7b : les blessés au repos en profitent
    });
    partie.sauverMaintenant();
    fermer();
    ecrans.message(TEXTES_BAIE.construite.replace('{nom}', m.nom)); // Baie et Infirmerie : féminin
    if (m.id === 'baie' && baie) baie();
  }

  function ouvrirStock() {
    const r = partie.etat?.ressources || {};
    const contenu = el('ul', { class: 'liste-stock' }, RESSOURCES_PHARE.map((x) =>
      el('li', {},
        el('span', { class: `stock-icone ressource-${x.id}` }, icone(x.id)),
        el('span', { class: 'stock-texte' }, el('strong', {}, x.nom), el('span', { class: 'texte-secondaire' }, x.description)),
        el('span', { class: 'stock-valeur' }, nombre(r[x.id] ?? 0)))));
    ecrans.fenetre({ titre: T.stockTitre, contenu, actions: [{ texte: T.fermer, principal: true }] });
  }

  // --- Mise à jour depuis l'état ----------------------------------------------------
  function rafraichir(etat) {
    if (!etat) return;
    const sp = texteSecteurPhare(etat); // EC : « Secteur n · nom · indices x/y » et le départ
    valRecord.replaceChildren(el('span', { class: 'phare-record-long' }, sp.long), el('span', { class: 'phare-record-court', 'aria-hidden': 'true' }, sp.court));
    valDepart.textContent = sp.depart; sousPartir.textContent = sp.depart; sousPartir.hidden = false;
    for (const r of RESSOURCES_PHARE) valeurs[r.id].textContent = nombre(etat.ressources[r.id]);
    const pts = etat.heros?.points || 0;
    valHeros.replaceChildren(el('strong', {}, TEXTES_HEROS.nom), ` · Niv. ${etat.heros?.niveau || 1}`,
      ...(pts ? [el('span', { class: 'phare-heros-points' }, ` · ${pts} pt${pts > 1 ? 's' : ''}`)] : []));
    bHeros.setAttribute('aria-label', `${TEXTES_HEROS.ficheTitre} : ${TEXTES_HEROS.nom}, niveau ${etat.heros?.niveau || 1}${pts ? `, ${pts} point${pts > 1 ? 's' : ''} à dépenser` : ''}`);
    for (const m of MODULES) {
      const b = boutons.get(m.id);
      const occupe = etiquetteModule(etat, m.id); // Vie de la base : « Maren · Troc »
      const construit = etat.modules[m.id]?.construit || (!m.constructible && Boolean(occupe));
      const tenu = bloque(`module:${m.id}`, etat); // E10
      b.classList.toggle('module-crise', Boolean(tenu));
      b.classList.toggle('module-construit', construit);
      b.classList.toggle('module-echafaudage', !construit);
      b._etat.replaceChildren(tenu ? el('span', { class: 'module-bloque' }, TEXTES_CRISES.etiquetteBloque) : occupe && construit
        ? el('span', { class: 'module-occupant' }, occupe)
        : construit
        ? T.enService
        : el('span', { class: 'cout' }, el('span', { class: 'cout-mot' }, `${occupe ? occupe.split(' · ')[0] : T.echafaudage} · `), icone('noyaux'), pluriel(m.cout, 'noyau', 'noyaux')));
      b.setAttribute('aria-label', `${m.nom}, ${occupe ? `${occupe}, ` : ''}${construit ? T.enService : `${T.echafaudage}, ${pluriel(m.cout, 'noyau', 'noyaux')}`}`);
    }
    base.maj(etat);
    bPhareVivant.maj(etat);
    voyants.maj(etat);
    quais.maj(etat);
  }
  partie.surChangement(rafraichir);
  partie.surChangement((etat) => suiviCrise.maj(etat));

  // E10 : à la base, les crises du temps de jeu et des épaves se déclenchent ; une crise pas
  // encore montrée ouvre son écran (« Décider plus tard » ne le rouvre plus : le suivi reste).
  let minuterieCrise = null;
  function verifierCrise() {
    let def = null;
    if (candidate(partie.etat, { enExpedition: false })) partie.modifier((e) => { def = verifier(e, { enExpedition: false }); });
    if (def) { partie.sauverMaintenant(); ecrans.message(`${TEXTES_CRISES.declenchee.replace('{nom}', def.nom)}. ${def.accroche}`, 5000); }
    const c = criseActive(partie.etat);
    clearTimeout(minuterieCrise);
    if (c && !c.a.vue) {
      minuterieCrise = setTimeout(() => {
        if (ecrans.actuel === 'phare' && !document.querySelector('dialog[open]')) ouvrirCrise({ apres: apresChoix });
      }, 350);
    }
  }
  function apresChoix(choix, r) {
    if (choix !== 'sacrifice') return;
    const def = definition(partie.etat.crise.resolues.at(-1)?.id);
    if (def) ouvrirFinCrise(def, 'sacrifice', r.pertes);
  }
  suiviCrise.definirOuverture(() => ouvrirCrise({ apres: apresChoix }));

  const lanterne = station.querySelector('.lanterne-svg');
  // La station en vraie 3D (forgePhare.js), refaite quand la taille ou un module change.
  let attenteForge = 0;
  function forger() {
    if (ecrans.actuel !== 'phare') return;
    if (base.possible()) { base.entrer().then((ok) => { if (!ok) forgerSecours(); }); return; }
    forgerSecours();
  }
  function forgerSecours() {
    base.sortir(); element.classList.remove('base-attend');
    // Petit écran : l'ancien dessin suffit, la 3D n'est même pas chargée.
    if (window.innerWidth < 1181 || window.innerHeight < 600) { element.classList.remove('phare-forge'); return; }
    const construits = [...boutons].filter(([, b]) => b.classList.contains('module-construit')).map(([id]) => id);
    import('./forgePhare.js').then(async (F) => { vueModule = F.vueModule; await F.pret(modeleVaisseau()); if (ecrans.actuel === 'phare') F.forgerPhare({ ecran: element, station, construits, modele: modeleVaisseau() }); })
      .catch((e) => { element.classList.remove('phare-forge'); console.warn('Base 3D indisponible', e); });
  }
  const forgerBientot = (ms) => { clearTimeout(attenteForge); attenteForge = setTimeout(forger, ms); };
  window.addEventListener('resize', () => forgerBientot(180));
  partie.surChangement(() => forgerBientot(60));
  return {
    element,
    entrer() {
      // Le temps que la base se charge : le ciel seul, jamais l'ancien écran.
      element.classList.toggle('base-attend', base.possible() && !element.classList.contains('phare-base'));
      rafraichir(partie.etat);
      suiviCrise.maj(partie.etat);
      // EC : migration, faisceau rallumé ; puis Vie de la base : survivants ramenés (sauvetage) ; puis la crise.
      const suite = () => { if (!entreePhare({ apres: verifierCrise })) verifierCrise(); };
      if (!fenetresSecteurs({ faisceaux, apres: suite })) suite();
      fond.mode('titre');
      fond.sourceFaisceau(() => {
        const r = lanterne.getBoundingClientRect();
        if (!r.width) return null;
        return { x: r.left + r.width / 2, y: r.top + r.height * (63 / 140) };
      });
      if (!base.possible()) faisceaux.entrer(lanterne);
      forgerBientot(0);
    },
    sortir() { faisceaux.sortir(); base.sortir(); },
  };
}
