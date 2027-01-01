// Gestion des écrans et des fenêtres.
//
// - ecrans.enregistrer(nom, { element, entrer(params), sortir() }) puis ecrans.afficher(nom, params) :
//   un seul écran visible à la fois ; le focus va sur [data-focus-initial] de l'écran.
// - ecrans.fenetre({ titre, contenu, actions, classe }) : ouvre un <dialog> modal (focus
//   piégé, Échap ferme). actions : [{ texte, principal, action(fermer) }]. Renvoie fermer().
// - ecrans.refus(texte) : pareil, pour ce qui n'a pas pu se faire.
// - ecrans.message(texte) : petite annonce temporaire (lue par les lecteurs d'écran).

import { el } from './outils.js';
import { TEXTES } from '../data/textes.js';

const ecransConnus = new Map();
let actuel = null;

export const ecrans = {
  get actuel() { return actuel; },

  enregistrer(nom, def) {
    ecransConnus.set(nom, def);
    def.element.hidden = true;
  },

  afficher(nom, params) {
    const prochain = ecransConnus.get(nom);
    if (!prochain) throw new Error(`Écran inconnu : ${nom}`);
    if (actuel) {
      const ancien = ecransConnus.get(actuel);
      ancien.sortir?.();
      ancien.element.hidden = true;
    }
    actuel = nom;
    document.body.dataset.ecran = nom;
    prochain.element.hidden = false;
    prochain.entrer?.(params);
    const cible = prochain.element.querySelector('[data-focus-initial]:not([hidden])');
    cible?.focus({ preventScroll: true });
  },

  fenetre({ titre, contenu, actions = [], classe = '' }) {
    if (document.pointerLockElement) document.exitPointerLock(); // une fenêtre se lit et se clique : le curseur revient
    const retourFocus = document.activeElement;
    const idTitre = `fen-${Math.random().toString(36).slice(2, 8)}`;
    const dlg = el('dialog', { class: `fenetre ${classe}`, 'aria-labelledby': idTitre });
    let ferme = false;
    const fermer = () => {
      if (ferme) return;
      ferme = true;
      if (dlg.open) dlg.close();
      dlg.remove();
      if (retourFocus && document.contains(retourFocus)) retourFocus.focus({ preventScroll: true });
    };
    // Échap : on ferme nous-mêmes, tout de suite.
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); fermer(); });
    dlg.addEventListener('close', fermer);
    // Un clic sur le fond (hors du cadre) ferme.
    dlg.addEventListener('click', (e) => { if (e.target === dlg) fermer(); });

    const barreActions = actions.length
      ? el('div', { class: 'fenetre-actions' }, actions.map((a) =>
        el('button', {
          class: `bouton ${a.principal ? 'bouton-principal' : ''}`,
          type: 'button',
          'data-focus-fenetre': a.principal ? '' : undefined,
          onclick: () => a.action ? a.action(fermer) : fermer(),
        }, a.texte)))
      : null;

    dlg.append(el('div', { class: 'fenetre-cadre' },
      el('header', { class: 'fenetre-entete' },
        el('h2', { id: idTitre }, titre),
        el('button', { class: 'bouton-fermer', type: 'button', 'aria-label': TEXTES.phare.fermer, onclick: fermer },
          el('span', { 'aria-hidden': 'true' }, '×'))),
      el('div', { class: 'fenetre-corps' }, contenu),
      barreActions));
    document.body.append(dlg);
    dlg.showModal();
    const focus = dlg.querySelector('[data-focus-fenetre]') || dlg.querySelector('.bouton-fermer');
    focus?.focus({ preventScroll: true });
    return fermer;
  },

  // Ce qui n'a pas pu se faire (il manque une ressource, plus de place) : signalé « ! », jamais comme une réussite.
  refus(texte, duree = 3200) { ecrans.message(texte, duree, true); },

  message(texte, duree = 3200, refus = false) {
    const zone = document.getElementById('annonces');
    // « Stimpak fabriqué (4 en stock) » prend la place de « (3 en stock) », et jamais plus de trois messages : ils cachaient la page.
    const forme = texte.replace(/\d+/g, '#'), presents = [...zone.children];
    for (const a of presents) if (a.dataset.forme === forme) a.remove();
    while (zone.children.length > 2) zone.firstElementChild.remove();
    const m = el('div', { class: refus ? 'annonce refus' : 'annonce', 'data-forme': forme }, texte);
    zone.append(m);
    setTimeout(() => {
      m.classList.add('sortie');
      m.addEventListener('animationend', () => m.remove(), { once: true });
      setTimeout(() => m.remove(), 600);
    }, duree);
  },
};
