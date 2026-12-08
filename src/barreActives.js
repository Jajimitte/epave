// Barre des compétences actives du héros (étape E8), pour l'abordage (E5) : un bouton rond par
// active acquise (au plus 6 : deux par voie), avec sa recharge en cercle qui se vide et les
// secondes restantes. L'abordage la pose dans son interface et la fait avancer.
//
// const b = creerBarreActives({ etat: () => partie.etat, surUtilisation(competence) }) ;
//   b.element : à poser ; b.maj(t) : à chaque image (t en secondes, horloge de l'abordage) :
//   le DOM n'est touché que quand l'affichage change (dixième de tour, seconde affichée) ;
//   b.utiliser(id) : comme un clic ; b.bonus(t) : bonus en % des actives en cours (à ajouter
//   aux modificateurs le temps de l'effet) ; b.actives : le moteur creerActives (heros.js).
// Touches 1 à 6 : à brancher par l'abordage (b.utiliser(b.ids[n - 1])).

import { el } from './outils.js';
import { creerActives } from './heros.js';
import { VOIES } from '../data/heros.js';

const COULEUR = Object.fromEntries(VOIES.map((v) => [v.id, v.couleur]));

export function creerBarreActives({ etat, surUtilisation = () => {} }) {
  const element = el('div', { class: 'hr-barre-actives', role: 'group', 'aria-label': 'Compétences actives' });
  let actives = creerActives(etat());
  let t = 0;
  const boutons = new Map();
  const affiche = new Map(); // id -> dernier affichage « cran:secondes »
  const ids = [];

  function construire() {
    actives = creerActives(etat());
    boutons.clear(); affiche.clear(); ids.length = 0;
    element.replaceChildren(...actives.liste().map((c, k) => {
      ids.push(c.id);
      const reste = el('span', { class: 'hr-active-reste', 'aria-hidden': 'true' });
      const b = el('button', {
        class: 'hr-active-bouton', type: 'button', 'data-active': c.id, style: `--voie:${COULEUR[c.voie]}`,
        'aria-label': `${c.nom} (${k + 1}) : ${c.description}`, title: `${c.nom} · ${c.description}`,
        onclick: () => utiliser(c.id),
      }, el('span', { class: 'hr-active-nom' }, c.nom), el('kbd', { class: 'touche-clavier' }, String(k + 1)), reste);
      b._reste = reste;
      boutons.set(c.id, b);
      return b;
    }));
  }

  function utiliser(id) {
    const c = actives.utiliser(id, t);
    if (!c) return null;
    surUtilisation(c);
    majBouton(id);
    return c;
  }

  function majBouton(id) {
    const b = boutons.get(id);
    const c = actives.liste().find((x) => x.id === id);
    if (!b || !c) return;
    const r = actives.restant(id, t);
    const cran = r > 0 ? Math.ceil((r / c.recharge) * 40) : 0;
    const cle = `${cran}:${Math.ceil(r)}:${actives.enCours(id, t)}`;
    if (affiche.get(id) === cle) return;
    affiche.set(id, cle);
    b.style.setProperty('--recharge', String(cran / 40));
    b.classList.toggle('hr-en-recharge', r > 0);
    b.classList.toggle('hr-en-cours', actives.enCours(id, t));
    b.setAttribute('aria-disabled', String(r > 0));
    b._reste.textContent = r > 0 ? String(Math.ceil(r)) : '';
  }

  construire();
  return {
    element,
    get ids() { return ids; },
    get actives() { return actives; },
    reconstruire: construire,
    utiliser,
    bonus: (tt = t) => actives.bonus(tt),
    maj(tt) {
      t = tt;
      for (const id of ids) majBouton(id);
    },
  };
}
