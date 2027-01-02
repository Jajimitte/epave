// Les épaves légendaires à quai, à l'écran de la base (étape RT). Règles : src/tracteur.js.
//
// - creerQuais() -> { element, maj(etat) } : silhouettes amarrées de part et d'autre de la
//   lanterne (rien tant qu'aucune épave n'est à quai).
// - fenetreQuais(apres) -> true si une épave vient d'arriver : sa fenêtre s'ouvre (récit, bonus,
//   ce que la base en tire), le journal de la base la note ; apres() à la fermeture.
// - listeQuais(etat) -> élément : les quatre places du quai, dans la fenêtre de la base.

import { el, svg, nombre } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { noter } from './phareVivant.js';
import { jouer } from './chapitreExpedition.js';
import { lieu } from './secteurs.js';
import { etatLegende, acquise, accueillir, quais } from './tracteur.js';
import { LEGENDES, TEXTES_TRACTEUR as T } from '../data/tracteur.js';
import { RESSOURCES } from '../data/ressources.js';

const remplir = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const nomRes = (id, q) => (id === 'noyaux' ? (q > 1 ? 'noyaux' : 'noyau') : RESSOURCES.find((r) => r.id === id)?.nom.toLowerCase() || id);

// Silhouettes de profil (viewBox 0 0 150 46), proue à droite, abîmées. {c} : leur feu.
const S = 'fill="#1d2226" stroke="#59636b" stroke-width="1.2" stroke-linejoin="round"';
const F = 'fill="none" stroke="#39424a" stroke-width="1"';
const DESSINS = {
  // Cargo : longue poutre, soutes soudées, passerelle à l'arrière.
  veuve: `<path ${S} d="M4 26l6-9h14v-7h13v7h4l2 4h88l9 6-9 7H22l-10 2z"/><path ${S} d="M46 12h17v9H46zM66 12h17v9H66zM86 14l16-2 1 9H86zM106 12h16v9h-16z"/><path ${F} d="M46 16h17M66 16h17M106 16h16M24 27h104M50 12v9M118 12v9"/><circle cx="31" cy="14" r="1.8" fill="{c}"/>`,
  // Cuirassé : nef haute, contreforts, éperon.
  cathedrale: `<path ${S} d="M4 30l5-12 13-3 5-10 5 9 12-1 6-11 6 11 15 1 5-8 5 9 30 5 34 7-36 8-48 5H18z"/><path ${F} d="M22 15v22M44 13v26M62 13v26M81 16v21M97 19v15M12 27h120"/><path d="M50 21h3v7h-3zM70 21h3v7h-3z" fill="{c}" opacity=".75"/>`,
  // Navire-hôpital : coque ronde, anneau brisé.
  muette: `<path ${S} d="M8 27c0-9 12-12 34-12h58c22 0 38 6 42 12-6 6-20 11-42 11H42C20 38 8 35 8 27z"/><path ${S} d="M62 3l13-1 3 13H60zM62 38h16l-3 6-9-1z"/><path ${F} d="M20 27h110M40 16v21M58 15v23M80 15v23M102 16v21"/><path d="M90 21h3v4h4v3h-4v4h-3v-4h-4v-3h4z" fill="{c}" opacity=".85"/>`,
  // Porte-canons : le canon fait toute la longueur.
  aube: `<path ${S} d="M4 25l8-8h20l5-6h16l6 6h28l4 5h55v7H92l-7 7H44l-8 4H16z"/><path ${F} d="M34 25h112M44 17v18M66 17v18M84 18v17"/><path ${S} d="M108 19h9v13h-9zM130 20h6v11h-6z"/><circle cx="144" cy="25.5" r="2.2" fill="{c}"/>`,
};
const silhouette = (D, classe) => svg(DESSINS[D.id].replaceAll('{c}', D.couleur), `viewBox="0 0 150 46" class="${classe}" aria-hidden="true"`);

export function creerQuais() {
  const element = el('div', { class: 'quais', role: 'img', hidden: true });
  let cle = '';
  return {
    element,
    maj(etat) {
      const l = quais(etat), c = l.map((D) => D.id).join(';');
      if (c === cle) return;
      cle = c;
      element.hidden = !l.length;
      element.setAttribute('aria-label', `${T.auQuai} : ${l.map((D) => D.nom).join(', ')}`);
      element.replaceChildren(...l.map((D) => el('span', { class: 'quai-epave', 'data-legende': D.id, style: `--feu:${D.couleur}`, title: `${D.nom} · ${D.effet}` },
        silhouette(D, 'quai-silhouette'), el('span', { class: 'quai-nom' }, D.nom))));
    },
  };
}

export function fenetreQuais(apres) {
  const l = LEGENDES.filter((D) => etatLegende(partie.etat, D.id) === 'arrivee');
  if (!l.length) return false;
  partie.modifier((e) => { for (const D of l) if (accueillir(e, D.id)) noter(e, remplir(T.journalQuai, { nom: D.nom })); });
  partie.sauverMaintenant();
  jouer('faisceau');
  const contenu = el('div', { class: 'quai-arrivee' }, l.map((D) => el('section', { class: 'quai-carte', 'data-legende': D.id, style: `--feu:${D.couleur}` },
    silhouette(D, 'quai-grande'),
    el('p', { class: 'pv-sauvetage-nom' }, el('strong', {}, D.nom), ' · ', el('span', { class: 'texte-secondaire' }, D.classe)),
    el('p', {}, D.quai),
    el('div', { class: 'encart' }, el('p', {}, el('strong', {}, D.effet), el('br'),
      el('span', { class: 'texte-secondaire' }, remplir(T.reserves, { liste: Object.entries(D.reserves).map(([id, q]) => `${nombre(q)} ${nomRes(id, q)}`).join(', ') })))))));
  ecrans.fenetre({ titre: T.quaiTitre, contenu, classe: 'fenetre-sauvetage', actions: [{ texte: T.quaiFermer, principal: true }] });
  const obs = new MutationObserver(() => { if (!contenu.isConnected) { obs.disconnect(); apres(); } });
  obs.observe(document.body, { childList: true });
  return true;
}

export function listeQuais(etat) {
  return el('div', { class: 'quai-liste' },
    el('p', { class: 'texte-secondaire' }, remplir(T.quaiCompte, { n: quais(etat).length, total: LEGENDES.length })),
    el('ul', {}, LEGENDES.map((D) => {
      const e = etatLegende(etat, D.id), la = acquise(etat, D.id);
      return el('li', { class: la ? 'quai-la' : 'quai-vide', 'data-legende': D.id, 'data-etat': e, style: `--feu:${D.couleur}` },
        la ? silhouette(D, 'quai-silhouette') : null,
        el('span', {}, el('strong', {}, e === 'inconnue' ? T.quaiLibre : D.nom), ' ',
          el('span', { class: la ? '' : 'texte-secondaire' }, la ? D.effet : e === 'vue' ? remplir(T.quaiVue, { lieu: lieu(D.lieu)?.nom || '' }) : D.indice)));
    })));
}
