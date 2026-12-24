// Écran titre : ÉPAVE, Continuer (si une sauvegarde existe), Nouvelle partie, Options.
// E2e.4 : au premier passage, si le navigateur dessine sans la carte graphique (renduLogiciel),
// une fenêtre explique comment activer l'accélération graphique. Montrée une seule fois
// (clé AVIS_RENDU du localStorage, posée à l'ouverture) ; le jeu marche sans.
// EV : le récupérateur en buste (src/heros3d.js, chargé à la demande), en bas à gauche, fondu
// dans le noir ; il porte l'équipement de la partie enregistrée. Sans WebGL ou sur petit
// écran : rien.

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
const HEROS_TITRE = 'epave.titre-heros'; // EV : photo du héros de l'écran titre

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
  // EV : le héros, photographié une fois (Three.js chargé quand le navigateur est libre),
  // puis gardé en image (localStorage) : les lancements suivants l'affichent sans 3D.
  const heros = el('img', { class: 'titre-heros', alt: '', 'aria-hidden': 'true', draggable: 'false' });
  heros.addEventListener('load', () => heros.classList.add('pret'));
  element.prepend(heros);
  let cleHeros = '';
  function dessinerHeros() {
    const eq = partie.etat?.heros?.equipement || partie.apercu?.()?.heros?.equipement || {};
    const l = heros.clientWidth, h = heros.clientHeight;
    if (!l || !h) return; // caché (petit écran)
    const cle = `${JSON.stringify(eq)}|${l}x${h}|${window.devicePixelRatio || 1}`;
    if (cle === cleHeros) return;
    cleHeros = cle;
    try {
      const garde = JSON.parse(localStorage.getItem(HEROS_TITRE) || 'null');
      if (garde?.cle === cle && garde.url) { heros.src = garde.url; return; }
    } catch { /* pas de stockage : on photographie */ }
    const photo = () => import('./heros3d.js').then((m) => {
      if (!heros.isConnected || cle !== cleHeros) return;
      const c = document.createElement('canvas');
      c.style.cssText = `position:absolute;width:${l}px;height:${h}px;visibility:hidden`;
      document.body.append(c);
      m.dessinerPortrait(c, eq, { fond: false });
      c.remove();
      const url = c.toDataURL('image/webp', 0.86);
      heros.src = url;
      try { localStorage.setItem(HEROS_TITRE, JSON.stringify({ cle, url })); } catch { /* plein : tant pis */ }
    }, () => {});
    if (window.requestIdleCallback) requestIdleCallback(photo, { timeout: 4000 }); else setTimeout(photo, 1500);
  }
  // Les cadres de tôle des fenêtres (forgeConsole.js), quand le navigateur est libre.
  // Le croiseur mort derrière le titre (decorTitre.js).
  let attenteDecor = 0;
  function decorer() {
    if (window.innerWidth < 1181 || !element.clientWidth) return;
    clearTimeout(attenteDecor);
    attenteDecor = setTimeout(() => import('./decorTitre.js').then((D) => { if (element.clientWidth) D.poserDecor(element, partie.etat?.vaisseau?.modele || partie.apercu?.()?.vaisseau?.modele || 'canonniere'); }).catch(() => {}), 200);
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
      fond.mode('titre'); rafraichir(); avisRendu(); requestAnimationFrame(dessinerHeros); decorer();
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
