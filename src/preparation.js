// Écran « Préparer l'expédition » (étape E7a), entre le bouton de départ de la base et
// l'expédition. Trois choses à vérifier, puis Partir :
// - le point de départ (profondeurDepart(etat) : champ etat.depart, propriété de la
//   Cartographie ; « Profondeur 1 » s'il n'existe pas ou n'est plus permis). Il n'est que rappelé ici, avec un lien vers la Cartographie ;
// - l'armement : les emplacements (EMPLACEMENTS) à remplir d'un clic avec les armes
//   possédées. On désigne un emplacement (par défaut le premier vide, sinon le premier),
//   puis une arme : elle y est montée. Une arme déjà montée ailleurs change de place avec
//   celle de l'emplacement désigné. Le montage est enregistré tout de suite
//   (etat.vaisseau.armes) : si rien ne change, partir reste à deux clics (Phare, Partir) ;
// - un rappel de la coque, du bouclier et de la soute (statsVaisseau), avec un lien vers
//   le Chantier.
//
// - creerPreparation({ partir, retour, chantier }) -> écran { element, entrer }
//   partir() lance l'expédition ; retour() ramène à la base ; chantier() ouvre le Chantier.
//   Le bouton Cartographie ouvre sa fenêtre (cartographie.js) par-dessus la préparation : le
//   départ choisi s'y affiche dès qu'on la ferme.
// - monterArme(i, id) : monte l'arme id (ou null : vide) sur l'emplacement i ; enregistré.

import { el, svg, nombre } from './outils.js';
import { partie } from './sauvegarde.js';
import { fond } from './fond.js';
import { ICONES } from './icones.js';
import { creerPlan, ICONES_ARMES } from './planVaisseau.js';
import { hangarSurPlan } from './hangar3d.js';
import { statsVaisseau } from './statsVaisseau.js';
import { modeleDe } from './flotte.js';
import { lieuDepart } from './secteurs.js';
import { ouvrirCartographie } from './cartographie.js';
import { ARMES_CHANTIER, TEXTES_CHANTIER as T } from '../data/chantier.js';

const remplir = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const icone = (id, classe = 'icone') => svg(ICONES[id] || ICONES_ARMES[id], `viewBox="0 0 24 24" class="${classe}"`);
const nomArme = (id) => ARMES_CHANTIER.find((a) => a.id === id)?.nom || T.vide;
const FLECHE = '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';

export function monterArme(i, id) {
  const v = partie.etat?.vaisseau;
  if (!v || i < 0 || i >= v.armes.length) return false;
  if (id !== null && !v.armesPossedees.includes(id)) return false;
  if (v.armes[i] === id) return true;
  partie.modifier((e) => {
    const armes = e.vaisseau.armes;
    const ailleurs = id === null ? -1 : armes.indexOf(id);
    if (ailleurs >= 0) armes[ailleurs] = armes[i]; // échange
    armes[i] = id;
  });
  return true;
}

export function creerPreparation({ partir, retour, chantier }) {
  let choisi = 0;

  const bRetour = el('button', { class: 'bouton ch-retour', type: 'button', title: T.retourAide, onclick: () => retour() },
    svg(FLECHE, 'viewBox="0 0 24 24" class="icone"'), el('span', {}, T.retour));

  // --- Point de départ ----------------------------------------------------------------
  const valDepart = el('strong', { class: 'prep-depart-valeur' });
  const blocDepart = el('section', { class: 'prep-bloc prep-depart', 'aria-labelledby': 'prep-depart-titre' },
    el('h3', { id: 'prep-depart-titre', class: 'ch-sous-titre' }, T.depart),
    el('div', { class: 'prep-depart-ligne' },
      el('span', { class: 'prep-depart-icone' }, icone('cartographie')),
      valDepart),
    el('p', { class: 'texte-secondaire' }, T.departAide),
    el('button', { class: 'bouton', type: 'button', onclick: () => ouvrirCartographie() }, icone('cartographie'), el('span', {}, T.cartographie)));

  // --- Rappel du vaisseau -------------------------------------------------------------
  const rappel = el('dl', { class: 'ch-fiche prep-rappel' });
  const blocVaisseau = el('section', { class: 'prep-bloc', 'aria-labelledby': 'prep-vaisseau-titre' },
    el('h3', { id: 'prep-vaisseau-titre', class: 'ch-sous-titre' }, T.vaisseau),
    rappel,
    el('button', { class: 'bouton', type: 'button', onclick: () => chantier() },
      svg('<path d="M4 18h16M6 18V9l6-4 6 4v9M10 18v-5h4v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>', 'viewBox="0 0 24 24" class="icone"'),
      el('span', {}, T.chantierLien)));

  // --- Armement -----------------------------------------------------------------------
  const plan = creerPlan({ baie: false });
  plan.element.setAttribute('aria-label', 'Le vaisseau et ses emplacements d’armes');
  // Pastilles posées sur les armes du modèle 3D ; un clic désigne l'emplacement. EV : jusqu'à
  // trois (le hangar cache celles que le vaisseau piloté n'a pas).
  const pastilles = [0, 1, 2].map((k) => el('button', { class: 'hangar-pastille', type: 'button', tabindex: '-1', 'aria-hidden': 'true',
    'data-pastille': String(k), onclick: () => { choisi = k; dessiner(partie.etat); } }, String(k + 1)));
  const cadrePlan = el('div', { class: 'prep-plan' }, plan.element, ...pastilles);
  const vue = hangarSurPlan(cadrePlan, plan, { vue: 'preparation', badges: pastilles });
  const emplacements = el('div', { class: 'prep-emplacements', role: 'radiogroup', 'aria-label': T.armement });
  const armes = el('div', { class: 'prep-armes', role: 'group', 'aria-label': T.armesPossedees });
  const avis = el('p', { class: 'prep-avis', role: 'status' });
  const recap = el('strong', { class: 'prep-recap-armes' });
  const recapDepart = el('strong', {});
  const bPartir = el('button', { class: 'bouton bouton-principal prep-partir', type: 'button', 'data-focus-initial': '', onclick: () => partir() },
    icone('partir'), el('span', {}, T.partir));
  const blocPartir = el('section', { class: 'prep-bloc prep-lancement', 'aria-label': T.partir },
    el('dl', { class: 'ch-fiche prep-rappel' },
      el('div', {}, el('dt', {}, T.depart), el('dd', {}, recapDepart)),
      el('div', {}, el('dt', {}, T.armement), el('dd', {}, recap))),
    bPartir);
  const blocArmement = el('section', { class: 'prep-bloc prep-armement', 'aria-labelledby': 'prep-armement-titre' },
    el('div', { class: 'prep-armement-tete' },
      el('h3', { id: 'prep-armement-titre', class: 'ch-sous-titre' }, T.armement),
      el('span', { class: 'texte-secondaire' }, T.armementAide)),
    cadrePlan,
    emplacements,
    el('h4', { class: 'prep-petit-titre' }, T.armesPossedees),
    armes,
    avis);

  emplacements.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const n = partie.etat.vaisseau.armes.length;
    choisi = (choisi + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? n - 1 : 1)) % n;
    dessiner(partie.etat);
    emplacements.querySelectorAll('.prep-emplacement')[choisi]?.focus({ preventScroll: true });
  });

  function dessiner(etat) {
    if (!etat || element.hidden) return;
    const v = etat.vaisseau;
    if (choisi >= v.armes.length) choisi = 0; // EV : vaisseau changé, moins d'emplacements
    const s = statsVaisseau(etat);
    valDepart.textContent = recapDepart.textContent = lieuDepart(etat).nom // EC : galaxie de départ du secteur;
    rappel.replaceChildren(
      el('div', {}, el('dt', {}, T.coque), el('dd', {}, `${nombre(s.coqueMax)} pts`)),
      el('div', {}, el('dt', {}, T.bouclier), el('dd', {}, `${nombre(s.bouclierMax)} pts`)),
      el('div', {}, el('dt', {}, T.soute), el('dd', {}, remplir(T.carburant, { n: s.soute }))));

    const focusAvant = document.activeElement;
    const focusArme = focusAvant?.dataset?.arme;
    const focusEmpl = focusAvant?.classList?.contains('prep-emplacement');
    emplacements.dataset.n = String(v.armes.length); // EV : 1 à 3 emplacements
    emplacements.replaceChildren(...v.armes.map((a, k) => {
      const b = el('div', { class: `prep-emplacement${k === choisi ? ' choisi' : ''}${a ? '' : ' vide'}`, role: 'radio',
        tabindex: k === choisi ? '0' : '-1', 'aria-checked': String(k === choisi), 'data-emplacement': String(k),
        'aria-label': `${remplir(T.emplacement, { n: k + 1 })} : ${nomArme(a)}`,
        onclick: () => { choisi = k; dessiner(partie.etat); },
        onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choisi = k; dessiner(partie.etat); } } },
      el('span', { class: 'ch-emplacement-num', 'aria-hidden': 'true' }, String(k + 1)),
      a ? icone(a, 'icone ch-arme-icone') : el('span', { class: 'prep-vide-icone', 'aria-hidden': 'true' }),
      el('span', { class: 'prep-emplacement-texte' },
        el('span', { class: 'texte-secondaire ch-emplacement-titre' }, remplir(T.emplacement, { n: k + 1 })),
        el('strong', {}, nomArme(a))));
      if (a) {
        b.append(el('button', { class: 'bouton prep-vider', type: 'button', 'aria-label': `${T.vider} : ${remplir(T.emplacement, { n: k + 1 })}`,
          onclick: (e) => { e.stopPropagation(); choisi = k; monterArme(k, null); } }, T.vider));
      }
      return b;
    }));
    armes.replaceChildren(...v.armesPossedees.map((id) => {
      const ou = v.armes.indexOf(id);
      const ici = ou === choisi;
      return el('button', {
        class: `prep-arme${ou >= 0 ? ' montee' : ''}${ici ? ' ici' : ''}`, type: 'button', 'data-arme': id,
        'aria-pressed': String(ici),
        onclick: () => {
          const n = choisi + 1;
          if (monterArme(choisi, id)) avis.textContent = remplir(T.monteSur, { nom: nomArme(id), n });
        },
      },
      icone(id, 'icone'),
      el('span', { class: 'prep-arme-texte' }, el('strong', {}, nomArme(id)),
        el('span', { class: 'texte-secondaire' }, ou >= 0 ? `${T.montee} · ${remplir(T.emplacement, { n: ou + 1 }).toLowerCase()}` : T.possedee)));
    }));
    if (!v.armes.some(Boolean)) avis.textContent = T.aucuneArme;
    else if (avis.textContent === T.aucuneArme) avis.textContent = '';
    avis.classList.toggle('prep-avis-alerte', !v.armes.some(Boolean));
    recap.textContent = v.armes.some(Boolean) ? v.armes.filter(Boolean).map(nomArme).join(' + ') : T.vide;
    vue.modele(modeleDe(etat)); // EV : le vaisseau piloté
    vue.armes(v.armes);
    vue.choisir(choisi);
    pastilles.forEach((p, k) => p.classList.toggle('choisi', k === choisi));
    if (focusArme) armes.querySelector(`[data-arme="${focusArme}"]`)?.focus({ preventScroll: true });
    else if (focusEmpl) emplacements.querySelectorAll('.prep-emplacement')[choisi]?.focus({ preventScroll: true });
  }
  partie.surChangement(dessiner);

  const element = el('section', { id: 'ecran-preparation', class: 'ecran', 'aria-labelledby': 'prep-titre' },
    el('header', { class: 'ch-haut' },
      bRetour,
      el('div', { class: 'ch-titres' }, el('h2', { id: 'prep-titre' }, T.prepTitre)),
      el('span', { class: 'ch-haut-vide' })),
    el('div', { class: 'prep-corps' },
      el('div', { class: 'prep-colonne' }, blocDepart, blocVaisseau, blocPartir),
      blocArmement));
  element.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); retour(); }
  });

  return {
    element,
    entrer() {
      fond.mode('titre');
      const v = partie.etat?.vaisseau;
      const vide = v ? v.armes.indexOf(null) : -1;
      choisi = vide >= 0 ? vide : 0;
      dessiner(partie.etat);
      vue.entrer();
    },
    sortir() {
      vue.sortir();
    },
  };
}
