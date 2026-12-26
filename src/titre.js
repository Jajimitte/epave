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
import { proposerRestauration, avertirPlusRecente } from './sauvegardeOptions.js'; // EC : sauvegarde illisible

const T = TEXTES.titre;
const AVIS_RENDU = 'epave.avis-rendu';
// 26 déc. : le récupérateur en buste est retiré ; sa photo gardée aussi.
try { localStorage.removeItem('epave.titre-heros'); } catch { /* sans stockage */ }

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
  const plusRecente = () => partie.etatStockage().principale === 'plus-recente';
  const infoContinuer = el('span', { class: 'bouton-detail' });
  const bContinuer = el('button', { class: 'bouton bouton-principal bouton-titre', type: 'button', onclick: () => (plusRecente() ? avertirPlusRecente() : continuer()) },
    el('span', {}, T.continuer), infoContinuer);
  const bNouvelle = el('button', { class: 'bouton bouton-titre', type: 'button', onclick: () => {
    if (plusRecente()) return avertirPlusRecente();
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
  // Les cadres de tôle des fenêtres (forgeConsole.js), quand le navigateur est libre.
  // Le croiseur mort, tout de suite ; le vaisseau du joueur quand le navigateur est libre (decorTitre.js).
  const decor = el('div', { class: 'titre-decor', 'aria-hidden': 'true' },
    el('img', { class: 'titre-fond', src: new URL('../assets/titre/epave.webp', import.meta.url).href, alt: '', draggable: 'false' }));
  element.prepend(decor);
  let attenteDecor = 0;
  function decorer() {
    if (window.innerWidth < 1181 || !element.clientWidth) return;
    clearTimeout(attenteDecor);
    attenteDecor = setTimeout(() => import('./decorTitre.js').then((D) => { if (element.clientWidth) D.poserVaisseau(decor, partie.etat?.vaisseau?.modele || partie.apercu?.()?.vaisseau?.modele || 'canonniere'); }).catch(() => {}), 200);
  }
  const cadres = () => {
    if (window.innerWidth < 1181) { document.documentElement.classList.remove('cadres'); return; }
    import('./forgeConsole.js').then((F) => F.forgerCadres(), () => {});
    decorer();
  };
  if (window.requestIdleCallback) requestIdleCallback(cadres, { timeout: 3000 }); else setTimeout(cadres, 1200);
  window.addEventListener('resize', cadres);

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
    entrer() {
      fond.mode('titre'); rafraichir(); avisRendu(); decorer();
      // EC : la sauvegarde (et celle d'avant) ne se lit plus : une copie de secours en un clic.
      const s = partie.etatStockage();
      if (s.principale === 'plus-recente') {
        if (!document.querySelector('dialog[open]')) avertirPlusRecente();
      } else if (s.principale === 'illisible' && s.secours !== 'ok' && !document.querySelector('dialog[open]')) {
        proposerRestauration({ apresRestauration: () => rafraichir(), options: () => ouvrirOptions({ apresImport: () => rafraichir() }) });
      }
    },
    rafraichir,
  };
}
