// Écran titre : ÉPAVE, Continuer (si une sauvegarde existe), Nouvelle partie, Options.
// E2e.4 : au premier passage, si le navigateur dessine sans la carte graphique (renduLogiciel),
// une fenêtre explique comment activer l'accélération graphique. Montrée une seule fois
// (clé AVIS_RENDU du localStorage, posée à l'ouverture) ; le jeu marche sans.

import { el, duree, texteVersion } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { horloge } from './horloge.js';
import { fond } from './fond.js';
import { ouvrirOptions } from './options.js';
import { TEXTES } from '../data/textes.js';
import { metaGalaxie } from './galaxie.js';
import { renduLogiciel } from './fluidite.js';

const T = TEXTES.titre;
const AVIS_RENDU = 'epave.avis-rendu';

function avisRendu() {
  try {
    if (localStorage.getItem(AVIS_RENDU) || renduLogiciel() !== true) return;
    localStorage.setItem(AVIS_RENDU, '1');
  } catch { return; } // sans stockage, on ne le répète pas à chaque lancement
  ecrans.fenetre({
    titre: T.avisRenduTitre,
    contenu: [el('p', {}, T.avisRenduTexte), el('p', {}, T.avisRenduAide)],
    actions: [{ texte: T.avisRenduOk, principal: true }],
  });
}

export function creerTitre({ commencer, continuer }) {
  const infoContinuer = el('span', { class: 'bouton-detail' });
  const bContinuer = el('button', { class: 'bouton bouton-principal bouton-titre', type: 'button', onclick: continuer },
    el('span', {}, T.continuer), infoContinuer);
  const bNouvelle = el('button', { class: 'bouton bouton-titre', type: 'button', onclick: () => {
    if (!partie.existe()) return commencer();
    ecrans.fenetre({
      titre: T.ecraserTitre,
      contenu: el('p', {}, T.ecraserTexte),
      actions: [
        { texte: T.annuler, principal: true },
        { texte: T.ecraserOui, action: (fermer) => { fermer(); commencer(); } },
      ],
    });
  } }, T.nouvellePartie);
  const bOptions = el('button', { class: 'bouton bouton-titre', type: 'button', onclick: () => ouvrirOptions() }, T.options);

  const element = el('section', { id: 'ecran-titre', class: 'ecran', 'aria-label': 'Écran titre' },
    el('div', { class: 'titre-bloc' },
      el('h1', { class: 'titre-jeu' }, 'ÉPAVE'),
      el('p', { class: 'titre-sous' }, T.sousTitre)),
    el('nav', { class: 'titre-menu', 'aria-label': 'Menu principal' }, bContinuer, bNouvelle, bOptions),
    el('p', { class: 'titre-version', title: 'Version du jeu' }, texteVersion()));

  function rafraichir() {
    const existe = partie.existe();
    bContinuer.hidden = !existe;
    bContinuer.toggleAttribute('data-focus-initial', existe);
    bNouvelle.toggleAttribute('data-focus-initial', !existe);
    bNouvelle.classList.toggle('bouton-principal', !existe);
    if (existe) {
      const d = partie.apercu();
      const h = d?.derniereHeure;
      const ms = h ? horloge.ecouleDepuis(h) : 0;
      const quand = !h ? '' : `${T.derniereVisite} : ${ms < 60000 ? "à l'instant" : `il y a ${duree(ms)}`}`;
      infoContinuer.textContent = d?.expedition ? `${T.enExpedition} ${metaGalaxie(d.expedition.graine).nom}` : quand;
    }
  }

  return {
    element,
    entrer() { fond.mode('titre'); rafraichir(); avisRendu(); },
    rafraichir,
  };
}
