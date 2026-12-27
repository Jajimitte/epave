// Interface de l'exploration façon console militaire (E2d) : onglets en haut à gauche,
// cargaison en haut à droite, journal des événements à gauche, panneau contamination et
// soute, et la console en métal en bas : minicarte en direct, panneau central (vaisseau en
// hologramme filaire, héros, état), portrait du héros, grille de commandes (boutons ronds).
// Construit le DOM seulement ; expedition.js le fait vivre.
//
// const c = creerConsole(actions) ; actions = { deplacer, stop, interagir, radar, tir,
//   distorsion, zoomPlus, zoomMoins, rentrer, galaxie, cargaison, options, aide, echelleCarte }.
// c.hud (à poser sur la carte), c.el (éléments nommés : voir plus bas), c.boutons (grille),
// c.journal(texte, genre?) ajoute une ligne (genre : 'alerte', 'gain', 'info'),
// c.majTouches(nomTouche) affiche les touches réattribuables (légende de la grille),
// c.majEtat({ etat, vitesse }) met à jour le panneau central (sans réécrire ce qui n'a pas changé).
// E2e : c.el.ips (compteur d'images par seconde, coin de la minicarte, caché par défaut) et
// c.el.bBoost (bouton Boost à maintenir, montré au doigt seulement, en bas à droite de la carte).
// E2f.2 : PC seulement pour le moment (demande d'Andreas) ; sur téléphone, le Tir reste caché.
// E4 : c.el.holo (hologramme) et c.el.defense (barres de coque et de bouclier, combatHud.js).
// Audit : le bouton Bouclier grisé (« arrive avec le combat ») est retiré : depuis E4, le
// bouclier est passif et se recharge seul (barres sous l'hologramme).

import { kaelReagit } from './consoleVaisseau.js';
import { el, svg } from './outils.js';
import { ICONES } from './icones.js';
import { ICONES_ARMES } from './planVaisseau.js';
import { RESSOURCES } from '../data/ressources.js';
import { TEXTES } from '../data/textes.js';
import { JOURNAL } from '../data/rendu3d.js';

const T = TEXTES.expedition;
const C = TEXTES.console;
const RES_CARGO = RESSOURCES.filter((r) => !r.soute && r.id !== 'noyaux').map((r) => r.id);

// Icônes de la grille (traits, 30 x 30).
const PICTOS = {
  deplacer: 'M5 15h18M17 8l7 7-7 7',
  stop: 'M9 9l12 12M21 9L9 21',
  interagir: 'M5 15h11M12 10l5 5-5 5M22 7v16',
  radar: 'M15 23a8 8 0 1 1 8-8M15 19a4 4 0 1 1 4-4M15 15l7-7',
  distorsion: 'M5 8l7 7-7 7M14 8l7 7-7 7M23 8v14',
  boost: 'M8 22l7-7-7-7M15 22l7-7-7-7',
  zoomPlus: 'M13 6a7 7 0 1 0 .1 0M10 13h6M13 10v6M18 18l6 6',
  zoomMoins: 'M13 6a7 7 0 1 0 .1 0M10 13h6M18 18l6 6',
  rentrer: 'M5 19l3-7 7-4 8 3 3 8-4 6H9zM12 25v-7h6v7M15 3v6M12.5 6.5L15 9l2.5-2.5',
  tir: 'M15 4v6M15 20v6M4 15h6M20 15h6M15 9a6 6 0 1 0 .1 0', // viseur (E2f.2)
};

// Hologramme filaire du vaisseau (vert console), vu de dessus (silhouette du modèle 3D, E2f).
const HOLOGRAMME = '<g fill="none" stroke="currentColor" stroke-width="1.2"><polygon points="16,29 51,25 96,29 132,37 96,45 51,49 16,45"/><polygon points="30,28 80,28 50,5 22,3"/><polygon points="30,46 80,46 50,69 22,71"/><rect x="10" y="18" width="38" height="10" rx="4"/><rect x="10" y="46" width="38" height="10" rx="4"/><polygon points="22,31 78,32 102,37 78,42 22,43"/><path d="M66 21 H100 M66 53 H100 M24 37 H34"/></g><g fill="currentColor" opacity=".3"><polygon points="85,34 99,35 106,37 99,39 85,40"/><circle cx="31" cy="37" r="5"/></g>';
// Portrait du héros : casque, visière ambre qui grésille (CSS).
const PORTRAIT = '<defs><radialGradient id="pfond" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#2a1a0c"/><stop offset="1" stop-color="#030303"/></radialGradient><linearGradient id="pcasque" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b959d"/><stop offset=".5" stop-color="#3a4249"/><stop offset="1" stop-color="#0d1013"/></linearGradient></defs>'
  + '<rect width="88" height="122" fill="url(#pfond)"/><path d="M6 122 L12 88 Q44 74 76 88 L82 122 Z" fill="url(#pcasque)" stroke="#000"/><path d="M18 58 Q18 18 44 16 Q70 18 70 58 L66 80 Q44 92 22 80 Z" fill="url(#pcasque)" stroke="#000"/><path class="visiere" d="M24 46 L64 46 L60 60 L28 60 Z" fill="#ffb347"/><path d="M28 70 h8 M52 70 h8" stroke="#6b3a1c" stroke-width="3"/>';

export function creerConsole(actions) {
  // --- Grille de commandes ---------------------------------------------------------------
  const legende = el('div', { class: 'cmd-legende', 'aria-hidden': 'true' }, C.commandes);
  const boutons = {};
  // Info-bulle au-dessus de la grille : nom, touche, ce que fait la commande.
  const bulleNom = el('strong', {}), bulleTouche = el('kbd', { class: 'touche-clavier' }), bulleTexte = el('p', {});
  const bulle = el('div', { class: 'cmd-bulle', 'aria-hidden': 'true', hidden: true }, el('div', {}, bulleNom, bulleTouche), bulleTexte);
  const bouton = (id, nom, { classe = '', secondaire = false } = {}) => {
    const b = el('button', {
      class: `cmd-bouton ${classe} ${secondaire ? 'secondaire' : ''}`.trim(), type: 'button', 'aria-label': nom, 'data-id': id,
      onclick: () => { if (b.getAttribute('aria-disabled') !== 'true') actions[id]?.(); },
    }, el('span', { class: 'o' }, svg(`<path d="${PICTOS[id]}"/>`, 'viewBox="0 0 30 30"')));
    b.dataset.nom = nom;
    const montrer = () => {
      legende.textContent = b.dataset.legende || nom;
      bulleNom.textContent = nom; bulleTouche.textContent = b.dataset.touche || ''; bulleTouche.hidden = !b.dataset.touche;
      bulleTexte.textContent = C.aidesCommandes[id] || ''; bulle.hidden = false;
    };
    const cacher = () => { legende.textContent = C.commandes; bulle.hidden = true; };
    b.addEventListener('pointerenter', montrer);
    b.addEventListener('focus', montrer);
    b.addEventListener('pointerleave', cacher);
    b.addEventListener('blur', cacher);
    boutons[id] = b;
    return b;
  };
  const grille = el('div', { class: 'cmd-grille', role: 'group', 'aria-label': C.commandes },
    bouton('deplacer', C.deplacer, { secondaire: true }),
    bouton('stop', C.stop),
    bouton('interagir', C.interagir, { classe: 'exp-interagir' }),
    bouton('radar', C.radar, { secondaire: true }),
    bouton('distorsion', T.distorsion, { classe: 'exp-distorsion' }),
    bouton('zoomPlus', T.zoomPlus, { classe: 'exp-zoom-bouton' }),
    bouton('zoomMoins', T.zoomMoins, { classe: 'exp-zoom-bouton' }),
    bouton('rentrer', T.rentrer, { classe: 'bouton-rentrer' }),
    bouton('tir', C.tir, { classe: 'exp-tir', secondaire: true }));
  // Charge de la distorsion : jauge sous l'orbe (comme en E2c).
  boutons.distorsion.append(el('span', { class: 'exp-distorsion-jauge', 'aria-hidden': 'true' }));
  boutons.distorsion.setAttribute('aria-pressed', 'false');
  boutons.distorsion.dataset.etat = 'arret';
  boutons.deplacer.setAttribute('aria-pressed', 'false');
  boutons.tir.setAttribute('aria-pressed', 'false'); // E2f.2 : tir activé ou coupé
  const cmd = el('div', { class: 'console-cmd metal' }, el('div', { class: 'hachures', 'aria-hidden': 'true' }), legende, el('div', { class: 'ecran-vert cmd-ecran' }, grille), bulle);

  // --- Minicarte -----------------------------------------------------------------------
  const miniCanvas = el('canvas', { class: 'minicarte ecran-vert', 'aria-label': C.minicarte, role: 'img' });
  const bEchelle = el('button', { class: 'bouton-petit', type: 'button', 'aria-label': C.echelleGalaxie, title: C.echelleGalaxie, onclick: () => actions.echelleCarte?.() },
    svg('<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5l5 5"/>', 'viewBox="0 0 24 24" class="icone"'));
  const horlogeExp = el('span', { class: 'console-horloge' }, '00:00');
  const ips = el('span', { class: 'console-ips', hidden: true, 'aria-hidden': 'true' });
  const mm = el('div', { class: 'console-mm metal' }, horlogeExp, ips, el('div', { class: 'hachures', 'aria-hidden': 'true' }), miniCanvas, bEchelle);

  // --- Panneau central -----------------------------------------------------------------
  const etatTexte = el('span', { class: 'info-etat' }, '');
  const vitesseTexte = el('span', { class: 'info-vitesse' }, '');
  const nomHeros = el('strong', { class: 'info-nom' }, C.heros);
  const metierHeros = el('span', { class: 'info-metier' }, '');
  // E4 : sous l'hologramme, les barres de coque et de bouclier (remplies par combatHud.js).
  const defense = el('div', { class: 'info-defense' });
  const holo = el('div', { class: 'info-holo' }, svg(HOLOGRAMME, 'viewBox="0 0 140 74" class="hologramme"'), defense);
  const info = el('div', { class: 'console-info metal' },
    el('div', { class: 'ecran-vert info-ecran' },
      holo,
      el('div', { class: 'info-textes' }, nomHeros, metierHeros, etatTexte, vitesseTexte)));
  // Cible en cours : nom, vie, nombre d'ennemis qui attaquent.
  const cibleNom = el('strong', {}), cibleRempli = el('i', {}), ciblePv = el('span', { class: 'cible-pv' }), cibleNb = el('span', { class: 'cible-nombre' });
  const cibleEl = el('div', { class: 'info-cible', hidden: true }, el('span', { class: 'cible-titre' }, C.cible), cibleNom, el('span', { class: 'cible-piste' }, cibleRempli), el('span', { class: 'cible-bas' }, ciblePv, cibleNb));
  const armesEl = el('div', { class: 'info-armes' });
  info.firstElementChild.append(armesEl, cibleEl);
  let cibleAff = '', armesAff = '';
  const portrait = el('div', { class: 'console-portrait metal', 'aria-hidden': 'true' }, svg(PORTRAIT, 'viewBox="0 0 88 122" class="portrait-svg"'));
  const consoleBas = el('div', { class: 'exp-console' }, mm, info, portrait, cmd);

  // --- Onglets (haut gauche) -------------------------------------------------------------
  const nomGalaxie = el('span', { class: 'exp-nom' });
  const metaGalaxie = el('span', { class: 'exp-meta' });
  const bGalaxie = el('button', { class: 'onglet exp-galaxie', type: 'button', onclick: () => actions.galaxie() }, nomGalaxie, metaGalaxie);
  const bOptions = el('button', { class: 'onglet onglet-court', type: 'button', onclick: () => actions.options() }, C.options);
  const bAide = el('button', { class: 'onglet onglet-court onglet-aide', type: 'button', onclick: () => actions.aide() }, C.aide);
  const onglets = el('nav', { class: 'exp-onglets', 'aria-label': C.onglets }, bGalaxie, bOptions, bAide);

  // --- Cargaison (haut droite) ------------------------------------------------------------
  const valeursCargo = {};
  const cargo = el('button', { class: 'exp-cargaison', type: 'button', 'aria-label': T.cargaison, onclick: () => actions.cargaison() },
    el('span', { class: 'exp-cargaison-liste' }, RES_CARGO.map((id) => {
      valeursCargo[id] = el('span', { class: 'exp-cargo-valeur' }, '0');
      return el('span', { class: `exp-cargo ressource-${id}`, 'data-id': id, title: RESSOURCES.find((r) => r.id === id).nom },
        svg(ICONES[id], 'viewBox="0 0 24 24" class="icone"'), valeursCargo[id]);
    })));

  // --- Contamination et soute -----------------------------------------------------------
  const valContamination = el('span', { class: 'exp-jauge-valeur' });
  const niveau = el('span', { class: 'exp-jauge-niveau' });
  const rempli = el('span', { class: 'exp-jauge-rempli' });
  const jauge = el('div', {
    class: 'exp-contamination', role: 'meter', 'aria-label': T.contamination, 'aria-valuemin': '0', 'aria-valuemax': '100',
  },
  el('div', { class: 'exp-jauge-tete' }, el('span', { class: 'exp-jauge-nom' }, T.contamination), niveau, valContamination),
  el('div', { class: 'exp-jauge-piste', 'aria-hidden': 'true' }, rempli));
  const valSoute = el('span', { class: 'exp-soute-valeur' });
  const cellules = el('span', { class: 'exp-soute-cellules', 'aria-hidden': 'true' });
  const soute = el('div', { class: 'exp-soute ressource-carburant', role: 'meter', 'aria-label': T.soute, 'aria-valuemin': '0' },
    svg(ICONES.carburant, 'viewBox="0 0 24 24" class="icone"'),
    el('span', { class: 'exp-soute-nom' }, T.soute), cellules, valSoute);
  const cote = el('div', { class: 'exp-cote' }, jauge, soute);

  // --- Journal -------------------------------------------------------------------------
  const journalEl = el('div', { class: 'exp-journal', role: 'log', 'aria-live': 'off' });
  let horodateur = () => '00:00';

  // --- Bouton Examiner (au-dessus de la console) ---------------------------------------
  const libelleAction = el('span', { class: 'exp-action-texte' });
  const toucheAction = el('kbd', { class: 'touche-clavier', 'aria-hidden': 'true' });
  const bAction = el('button', { class: 'bouton bouton-principal exp-action', type: 'button', hidden: true, onclick: () => actions.interagir() }, libelleAction, toucheAction);

  // --- Boost au doigt (E2e) : à maintenir, sous le pouce libre (l'autre tient le joystick).
  const bBoost = el('button', { class: 'exp-boost', type: 'button', 'aria-label': T.boostAide, title: T.boostAide },
    svg(`<path d="${PICTOS.boost}"/>`, 'viewBox="0 0 30 30" class="icone"'), el('span', {}, T.boost));

  const hud = el('div', { class: 'exp-hud' }, onglets, cargo, journalEl, cote, bAction, bBoost, consoleBas);

  let etatAffiche = '', vitesseAffichee = '';
  return {
    hud,
    boutons,
    el: {
      miniCanvas, bEchelle, horlogeExp, bGalaxie, nomGalaxie, metaGalaxie, cargo, valeursCargo, valContamination, niveau, rempli, jauge,
      valSoute, cellules, soute, bAction, libelleAction, toucheAction, consoleBas, onglets, cote, journal: journalEl, metierHeros, nomHeros, legende,
      ips, bBoost, holo, defense, portrait, // E8 : portrait (ouvre la fiche du héros, herosExpedition.js)
    },
    definirHorodateur(fn) { horodateur = fn; },
    journal(texte, genre = '') {
      if (genre === 'alerte' || genre === 'info' || genre === 'sortie') kaelReagit('parle', Math.min(3200, 500 + texte.length * 32)); // il parle dans son micro
      const ligne = el('div', { class: `journal-ligne ${genre}` }, el('span', { class: 't' }, `[${horodateur()}]`), ' ', texte);
      ligne.style.animationDuration = `${JOURNAL.duree}s`;
      ligne.addEventListener('animationend', () => ligne.remove());
      journalEl.append(ligne);
      while (journalEl.childElementCount > JOURNAL.lignes) journalEl.firstElementChild.remove();
    },
    viderJournal() { journalEl.replaceChildren(); },
    majTouches(nomTouche) {
      for (const [id, b] of Object.entries(boutons)) {
        const k = nomTouche(id);
        b.dataset.legende = k ? `${b.dataset.nom} · ${k}` : b.dataset.nom;
        if (k) { b.setAttribute('aria-keyshortcuts', k); b.dataset.touche = k.length > 3 ? '' : k; } else { b.removeAttribute('aria-keyshortcuts'); b.dataset.touche = ''; }
      }
    },
    // Armement monté : une case par emplacement, vide comprise.
    majArmes(ids) {
      const cle = ids.join();
      if (cle === armesAff) return;
      armesAff = cle;
      armesEl.replaceChildren(el('span', { class: 'armes-titre' }, C.armement), ...ids.map((id) => el('span', { class: id ? 'arme-case' : 'arme-case vide' },
        id ? svg(ICONES_ARMES[id], 'viewBox="0 0 24 24"') : null, el('span', {}, id ? C.armes[id] : C.armeVide))));
    },
    majCible(c) {
      const cle = c ? `${c.nom}|${c.pv}|${c.nombre}` : '';
      if (cle === cibleAff) return;
      cibleAff = cle; cibleEl.hidden = !c; info.classList.toggle('avec-cible', Boolean(c));
      if (!c) return;
      cibleNom.textContent = c.nom; ciblePv.textContent = `${c.pv} PV`; cibleRempli.style.transform = `scaleX(${c.part.toFixed(3)})`;
      cibleNb.textContent = c.nombre > 1 ? C.cibleNombre.replace('{n}', c.nombre) : '';
    },
    majEtat({ etat, vitesse }) {
      if (etat !== etatAffiche) { etatAffiche = etat; etatTexte.textContent = etat; }
      if (vitesse !== vitesseAffichee) { vitesseAffichee = vitesse; vitesseTexte.textContent = vitesse; }
    },
  };
}
