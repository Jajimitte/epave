// Le héros pendant l'expédition (étape E8) : expérience gagnée (combat, minage, fouille),
// niveau affiché dans la console (sous le nom, avec une fine barre d'XP), portrait qui ouvre la
// fiche du héros, consommables trouvés en fouillant, et kit de réparation utilisable en vol
// (petit bouton rond dans le coin du panneau du héros, avec le nombre de kits). expedition.js le crée et l'appelle à quelques endroits :
//
// const h = creerHerosExpedition({ ihm, profondeur: () => n, reparer: (part) -> coque rendue,
//   coqueIntacte: () => bool, enPause: () => bool });
// h.entrer() : au chargement d'une expédition (textes, stock) ;
// h.xp(genre, detail) : genre 'rejeton' | 'sentinelle' | 'nid' | 'minerai' (detail : quantité) ;
// h.fouille(p) : point d'intérêt visité (XP et peut-être un consommable, tiré de sa graine).
// Le niveau gagné est annoncé dans le journal ; l'XP n'y est écrite que pour les gros gains.
// Rien n'est créé à chaque image : tout passe par des événements.

import { el, svg } from './outils.js';
import { partie } from './sauvegarde.js';
import { ajouterXP, xpAction, xpPourNiveau, trouvaille, ajouterConsommable, utiliserConsommable, consommable } from './heros.js';
import { ouvrirFicheHeros } from './ficheHeros.js';
import { NIVEAUX, TEXTES_HEROS as T } from '../data/heros.js';
import { TEXTES } from '../data/textes.js';

const remplir = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const KIT = '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M12 10v7M8.5 13.5h7"/></g>';

export function creerHerosExpedition({ ihm, profondeur, reparer, coqueIntacte, enPause, enSaut }) {
  const E = ihm.el;
  // Barre d'XP sous « Récupérateur · Niveau n ».
  const rempli = el('span', { class: 'hr-xp-rempli' });
  const barre = el('span', { class: 'hr-xp hr-xp-console', role: 'meter', 'aria-label': 'Expérience', 'aria-valuemin': '0' }, rempli);
  E.metierHeros.after(barre);
  // Portrait : ouvre la fiche du héros.
  const portrait = E.portrait;
  if (portrait) {
    portrait.removeAttribute('aria-hidden');
    portrait.setAttribute('role', 'button');
    portrait.setAttribute('tabindex', '0');
    portrait.setAttribute('aria-label', T.ficheAide);
    portrait.title = T.ficheAide;
    const ouvrir = () => { if (!enPause()) ouvrirFicheHeros(); };
    // Clics répétés sur « Sauter » (le portrait est dessous) : tant que la série dure, pendant le
    // saut et juste après, aucun n'ouvre la fiche.
    let serie = 0;
    portrait.addEventListener('click', () => {
      const n = performance.now();
      if (enSaut?.() || n < serie) { serie = n + 700; return; }
      ouvrir();
    });
    portrait.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrir(); } });
  }
  // Kit de réparation (en vol), dans le coin du panneau du héros (rien ne grandit en haut à droite).
  const nKit = el('span', { class: 'hr-kit-n' }, '0');
  const bKit = el('button', { class: 'hr-kit', type: 'button', 'aria-label': T.kitBouton, title: T.kitBouton, onclick: () => utiliserKit() },
    svg(KIT, 'viewBox="0 0 24 24" class="icone"'), nKit);
  (E.metierHeros.closest('.console-info') || E.cote).append(bKit);

  function majNiveau() {
    const h = partie.etat?.heros;
    if (!h) return;
    E.metierHeros.textContent = TEXTES.console.metier.replace('{n}', h.niveau);
    const seuil = xpPourNiveau(h.niveau);
    const part = h.niveau >= NIVEAUX.max ? 1 : h.experience / seuil;
    rempli.style.width = `${(part * 100).toFixed(1)}%`;
    barre.setAttribute('aria-valuemax', String(h.niveau >= NIVEAUX.max ? 1 : seuil));
    barre.setAttribute('aria-valuenow', String(h.niveau >= NIVEAUX.max ? 1 : h.experience));
  }
  function majKit() {
    const n = partie.etat?.consommables?.kit || 0;
    nKit.textContent = String(n);
    bKit.classList.toggle('hr-kit-vide', n <= 0);
  }

  function donnerXP(n) {
    if (!(n > 0)) return;
    let r = null;
    partie.modifier((e) => { r = ajouterXP(e, n); });
    if (!r) return;
    if (r.gagne >= 25) ihm.journal(remplir(T.xpGain, { n: r.gagne }), 'info');
    for (const niv of r.niveaux) ihm.journal(remplir(T.niveauGagne, { n: niv }), 'gain');
    majNiveau();
  }

  function utiliserKit() {
    if (enPause()) return;
    if (!(partie.etat?.consommables?.kit > 0)) { ihm.journal(T.kitAucun, 'alerte'); return; }
    if (coqueIntacte()) { ihm.journal(T.kitInutile, 'info'); return; }
    let effet = null;
    partie.modifier((e) => { effet = utiliserConsommable(e, 'kit'); });
    if (!effet) return;
    const rendu = reparer(effet.coque / 100);
    ihm.journal(remplir(T.kitUtilise, { n: Math.round(rendu) }), 'gain');
    majKit();
  }

  return {
    entrer() { majNiveau(); majKit(); },
    xp(genre, detail) { donnerXP(xpAction(partie.etat, genre, detail, profondeur())); },
    fouille(p) {
      donnerXP(xpAction(partie.etat, 'fouille', p.type, profondeur()));
      const id = trouvaille((p.graine ?? p.i) + 977 * profondeur());
      if (!id) return;
      let n = 0;
      partie.modifier((e) => { n = ajouterConsommable(e, id, 1); });
      const c = consommable(id);
      ihm.journal(remplir(n ? T.trouvaille : T.sacPlein, { nom: c.nom }), n ? 'gain' : 'info');
      majKit();
    },
    utiliserKit,
  };
}
