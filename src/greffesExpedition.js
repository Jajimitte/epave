// Greffes en expédition (étape E6) : quand en proposer, l'écran de choix (1 parmi 3) et la
// barre des greffes de la console. expedition.js crée cet objet et l'appelle à quelques moments
// précis ; la logique pure est dans src/greffes.js, les chiffres et textes dans data/greffes.js.
//
// const c = creerGreffesExpedition(hote) ; hote (expedition.js) :
//   expedition() (ex), galaxie() (g), journal(texte, genre), annoncer(titre, texte, ms),
//   enPause() (fenêtre ouverte, saut, chute : pas de choix maintenant), apresChoix() (les
//   statistiques du vaisseau ont pu changer : scanner, vitesse...).
// - c.element : barre « Greffes » posée sur la grille de commandes (icônes, infobulles, combos,
//   bouton d'une greffe en attente). Cachée tant qu'il n'y a ni greffe ni choix en attente.
// - c.arrivee() : après le chargement d'une galaxie ou le retour d'une épave (les épaves
//   fouillées depuis la dernière fois donnent leur choix).
// - c.offrir(origine) : tire 3 greffes (nid, essaim, epave, boss) et les met en attente.
//   c.nidDetruit(), c.groupeVaincu(), c.bossVaincu() : raccourcis.
// - c.maj(dt) : chaque image où le jeu avance ; ouvre le choix en attente après un court délai.
// - c.ouvrir() : ouvre le premier choix en attente (aussi par le bouton de la barre).
// - c.effets() : effets des greffes tenues (effetsGreffes), lus par le combat à chaque image.
// Un choix fermé sans rien prendre (Échap) reste en attente ; rien n'est perdu ni retiré.
// localStorage « epave.greffes-manuel » = '1' (posé par tests/navigateur.mjs pour les essais
// des autres étapes) : le choix ne s'ouvre jamais tout seul, il attend sur le bouton de la barre.

import { el, svg, nombre } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { statsVaisseau } from './statsVaisseau.js';
import { deriver } from './alea.js';
import { greffe, tirer, synergies, comboAvec, partenaires, effetsGreffes } from './greffes.js';
import { CATEGORIES, RARETES, ORIGINES, TIRAGE, TEXTES_GREFFES as T } from '../data/greffes.js';

const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
const RAR = Object.fromEntries(RARETES.map((r) => [r.id, r]));
const MANUEL = (() => { try { return localStorage.getItem('epave.greffes-manuel') === '1'; } catch { return false; } })();

// Icône d'une greffe : tracé de data/greffes.js dans un cadre (couleur de catégorie).
export function iconeGreffe(g, classe = 'greffe-icone') {
  const i = svg(`<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${g.icone}</g>`, `viewBox="0 0 24 24" class="${classe}"`);
  i.style.color = CAT[g.categorie].couleur;
  return i;
}

export function creerGreffesExpedition(hote) {
  const liste = el('div', { class: 'greffes-liste', role: 'list' });
  const combos = el('div', { class: 'greffes-combos' });
  const bAttente = el('button', { class: 'greffes-attente', type: 'button', hidden: true, title: T.enAttenteAide, onclick: () => { if (!hote.enPause()) ouvrir(); } },
    el('span', { class: 'greffes-attente-plus', 'aria-hidden': 'true' }, '+'), el('span', {}, T.enAttente));
  const bulle = el('div', { class: 'greffes-bulle', role: 'tooltip', hidden: true });
  const element = el('div', { class: 'greffes-barre metal', hidden: true, 'aria-label': T.console },
    el('span', { class: 'greffes-titre' }, T.console), liste, combos, bAttente, bulle);
  let t = 0, auto = false, dlg = null, derniere = null;
  const ouverte = () => Boolean(dlg?.isConnected);

  const ex = () => hote.expedition();
  const tenues = () => ex()?.greffes || [];
  const etatG = () => ex()?.greffesEtat || { n: 0, attente: [], epaves: [] };

  // --- Barre de la console ---------------------------------------------------------------
  function texteBulle(g, liste) {
    const c = CAT[g.categorie], r = RAR[g.rarete];
    const actifs = synergies(liste).filter((s) => s.greffes.includes(g.id));
    const possibles = partenaires(g.id).filter((s) => !actifs.includes(s));
    return [
      el('strong', { class: `greffes-bulle-nom rarete-${g.rarete}` }, g.nom),
      el('span', { class: 'greffes-bulle-meta' }, `${c.nom} · ${r.nom}`),
      el('span', {}, g.effet),
      ...actifs.map((s) => el('span', { class: 'greffes-bulle-combo' }, `${T.comboActif.replace('{nom}', s.nom)} : ${s.effet}`)),
      ...possibles.map((s) => el('span', { class: 'greffes-bulle-piste' }, T.combo.replace('{nom}', greffe(s.greffes.find((x) => x !== g.id)).nom))),
      el('em', {}, g.recit),
    ];
  }
  function montrerBulle(b, g) {
    bulle.replaceChildren(...texteBulle(g, tenues()));
    bulle.className = `greffes-bulle rarete-${g.rarete}`;
    bulle.hidden = false;
    const r = b.getBoundingClientRect(), p = element.getBoundingClientRect();
    const l = bulle.offsetWidth;
    bulle.style.left = `${Math.max(0, Math.min(p.width - l, r.left - p.left + r.width / 2 - l / 2))}px`;
  }
  function rendre() {
    const l = tenues(), e = etatG();
    const actifs = synergies(l);
    const enCombo = new Set(actifs.flatMap((s) => s.greffes));
    liste.replaceChildren(...l.map((id) => {
      const g = greffe(id);
      const b = el('button', { class: `greffes-case rarete-${g.rarete}${enCombo.has(id) ? ' combo' : ''}${id === derniere ? ' nouvelle' : ''}`, type: 'button', role: 'listitem', 'aria-label': `${g.nom} : ${g.effet}`, 'data-id': id },
        iconeGreffe(g));
      b.addEventListener('pointerenter', () => montrerBulle(b, g));
      b.addEventListener('focus', () => montrerBulle(b, g));
      b.addEventListener('pointerleave', () => { bulle.hidden = true; });
      b.addEventListener('blur', () => { bulle.hidden = true; });
      return b;
    }));
    combos.replaceChildren(...actifs.map((s) => el('span', { class: 'greffes-combo', title: s.effet, 'data-id': s.id }, s.nom)));
    bAttente.hidden = !e.attente.length;
    element.hidden = !l.length && !e.attente.length;
    bulle.hidden = true;
    derniere = null;
  }

  // --- Tirage et attente -------------------------------------------------------------------
  function offrir(origine, delai = TIRAGE.delai) {
    const x = ex();
    if (!x) return null;
    const e = etatG();
    const g = hote.galaxie();
    const dejaProposees = e.attente.flatMap((o) => o.c);
    const choix = tirer(deriver(x.graine >>> 0, 6060, e.n), [...tenues(), ...dejaProposees], g?.profondeur || 1, origine);
    if (!choix.length) return null;
    partie.modifier(() => { x.greffesEtat = { ...e, n: e.n + 1, attente: [...e.attente, { o: origine, c: choix }] }; });
    hote.journal(T.journalOffre.replace('{origine}', (ORIGINES[origine] || origine).toLowerCase()), 'gain');
    t = Math.max(t, delai); auto = true;
    rendre();
    return choix;
  }
  // Épaves fouillées (E5 : ex.epaves[graine].f) pas encore récompensées.
  function verifierEpaves() {
    const x = ex();
    if (!x?.epaves) return;
    const e = etatG();
    const nouvelles = Object.entries(x.epaves).filter(([k, v]) => v?.f && !e.epaves.includes(k)).map(([k]) => k);
    if (!nouvelles.length) return;
    partie.modifier(() => { x.greffesEtat = { ...etatG(), epaves: [...e.epaves, ...nouvelles] }; });
    for (let i = 0; i < nouvelles.length; i++) offrir('epave');
  }

  // --- Écran de choix --------------------------------------------------------------------
  // Aperçu chiffré : ce que la greffe changerait au vaisseau (« Coque 100 → 120 »).
  const STATS = [['coqueMax', 'Coque', 0], ['bouclierMax', 'Bouclier', 0], ['bouclierRecharge', 'Recharge du bouclier', 1], ['vitesse', 'Vitesse', 0],
    ['scannerPortee', 'Scanner', 0], ['radarPortee', 'Radar', 0]];
  function apercu(id, l) {
    const avant = statsVaisseau(partie.etat);
    const apres = statsVaisseau({ ...partie.etat, expedition: { ...ex(), greffes: [...l, id] } });
    statsVaisseau(partie.etat); // le cache revient à la partie
    const f = (n, d) => (d ? n.toFixed(d).replace('.', ',') : nombre(Math.round(n)));
    const lignes = STATS.filter(([k]) => Math.abs(apres[k] - avant[k]) > 0.05)
      .map(([k, nom, d]) => el('li', { class: apres[k] > avant[k] ? 'plus' : 'moins' }, el('span', {}, nom), el('strong', {}, `${f(avant[k], d)} → ${f(apres[k], d)}`)));
    return lignes.length ? el('ul', { class: 'greffe-carte-chiffres ecran-vert' }, lignes) : null;
  }
  function carte(id, l, prendre, n) {
    const g = greffe(id), c = CAT[g.categorie], r = RAR[g.rarete];
    const s = comboAvec(id, l);
    return el('button', {
      class: `greffe-carte rarete-${g.rarete}${s ? ' avec-combo' : ''}`, type: 'button', 'data-id': id, 'data-focus-fenetre': n === 0 ? '' : undefined,
      style: `--cat: ${c.couleur}`, onclick: () => prendre(id),
    },
    el('span', { class: 'greffe-carte-tete' }, el('span', { class: 'greffe-carte-cat' }, c.nom), el('span', { class: 'greffe-carte-rarete' }, r.nom)),
    el('span', { class: 'greffe-carte-sceau' }, iconeGreffe(g, 'greffe-carte-icone')),
    el('strong', { class: 'greffe-carte-nom' }, g.nom),
    el('span', { class: 'greffe-carte-effet' }, g.effet),
    apercu(id, l),
    s ? el('span', { class: 'greffe-carte-combo' },
      el('span', { class: 'greffe-carte-combo-titre' }, T.combo.replace('{nom}', greffe(s.greffes.find((x) => x !== id)).nom)),
      el('span', {}, `${s.nom} : ${s.effet}`)) : null,
    el('em', { class: 'greffe-carte-recit' }, g.recit),
    el('kbd', { class: 'greffe-carte-touche', 'aria-hidden': 'true' }, String(n + 1)));
  }
  function ouvrir() {
    const x = ex(), offre = etatG().attente[0];
    if (!x || !offre || ouverte()) return;
    const l = tenues();
    let fermer = null, pris = false;
    const prendre = (id) => {
      if (pris || partie.etat?.expedition !== x) return;
      pris = true;
      const avant = synergies(l);
      partie.modifier(() => {
        x.greffes = [...(x.greffes || []), id];
        const e = etatG();
        x.greffesEtat = { ...e, attente: e.attente.slice(1) };
      });
      partie.sauverMaintenant();
      fermer();
      derniere = id;
      hote.journal(T.journalPrise.replace('{nom}', greffe(id).nom), 'gain');
      for (const s of synergies(x.greffes)) {
        if (avant.includes(s)) continue;
        hote.annoncer(T.annonceComboTitre.replace('{nom}', s.nom), s.effet, 5000);
      }
      hote.apresChoix();
      if (etatG().attente.length) { auto = true; t = 0.6; } // le choix suivant, juste après
      rendre();
    };
    const cartes = el('div', { class: 'greffes-cartes' }, offre.c.map((id, n) => carte(id, l, prendre, n)));
    fermer = ecrans.fenetre({
      titre: `${T.titre} · ${ORIGINES[offre.o] || ''}`.replace(/ · $/, ''),
      classe: 'fenetre-greffes',
      contenu: el('div', { class: 'greffes-choix' },
        el('p', { class: 'greffes-choix-titre' }, T.choisir),
        cartes,
        el('p', { class: 'texte-secondaire greffes-choix-aide' }, T.aide)),
    });
    dlg = document.querySelector('dialog.fenetre-greffes');
    dlg?.addEventListener('keydown', (e) => {
      const k = Number(e.key);
      if (k >= 1 && k <= offre.c.length && !e.repeat) { e.preventDefault(); prendre(offre.c[k - 1]); }
    });
    // Fermée sans rien prendre (Échap, croix, fond) : le choix reste en attente (bouton de la
    // barre), sans se rouvrir tout seul avant la prochaine greffe proposée.
    auto = false; t = 0;
  }

  return {
    element,
    arrivee() { dlg = null; t = Math.max(t, TIRAGE.delai); auto = etatG().attente.length > 0; rendre(); verifierEpaves(); },
    offrir,
    nidDetruit: () => offrir('nid'),
    groupeVaincu: () => offrir('essaim'),
    bossVaincu: () => offrir('boss', TIRAGE.delaiBoss),
    maj(dt) {
      if (dlg && !dlg.isConnected) { dlg = null; rendre(); }
      if (MANUEL || !auto || ouverte() || !etatG().attente.length) return;
      t -= dt;
      if (t <= 0 && !hote.enPause()) ouvrir();
    },
    ouvrir,
    effets: () => effetsGreffes(tenues()),
    get ouverte() { return ouverte(); },
  };
}
