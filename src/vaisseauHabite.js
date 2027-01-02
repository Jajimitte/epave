// Vaisseaux habités : le plan du vaisseau, les échanges, le panneau et la conversation.
//
// - genererHabite(rang, graine) -> épave au format de genererEpave (abordageGen.js), avec
//   habite: { ...EQUIPAGES[rang] } ; un seul pont, ni caisse, ni console, ni ennemi.
// - echanger(etat, choix) -> null si c'est fait, sinon la raison (texte). Ne touche qu'à la cale, aux
//   consommables et à la contamination ; le soin est laissé à l'appelant (choix.effet.soin).
// - panneauHabite(p, api) : panneau du point d'intérêt, bouton « Monter à bord ».
// - creerDialogue({ hote, fait, noter, echanger, soigner, fini, son }) -> { ouvrir(id), fermer(), touche(code),
//   avancer(dt), element, ouvert } : la conversation ; hote est l'élément (ou le DOM caché) qui l'accueille.
// - conversationsSansVue(p, ex) : à défaut de 3D, l'équipage dans une fenêtre.

import { el } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { panneau, entete, vignette, boutons } from './panneaux.js';
import { ajouterConsommable, consommable } from './heros.js';
import { creerSprites } from './dessins.js';
import { vueEpave } from './ecranAbordage.js';
import { CASE } from '../data/abordage.js';
import { TEXTES } from '../data/textes.js';
import { CONTAMINATION } from '../data/galaxies.js';
import { habiteDe, GENS, TEXTES_EQUIPAGES as T } from '../data/equipages.js';
import { offres, bourse, empecheAchat, acheterOffre } from './atelierStation.js';
import { avecSauves } from './rescapes.js';
import { lie, lier } from './comptoir.js'; // la base se souvient de certaines réponses

const SORTES = { Q: 'quartiers', A: 'soute', M: 'machines', I: 'infirmerie', P: 'passerelle', L: 'laboratoire', R: 'reserve', S2: 'quartiers' };
const RESSOURCES = ['ferraille', 'echantillons', 'donnees'], CONSOMMABLES = ['stimpak', 'batterie'];

export function genererHabite(rang, graine, etat = null) {
  const habite = avecSauves(habiteDe(rang), etat);
  const segments = [];
  let c = 0;
  const ajouter = (sorte, l, extra = {}) => { segments.push({ i: segments.length, sorte, pont: 0, c0: c, c1: c + l, x0: c * CASE, x1: (c + l) * CASE, cx: (c + l / 2) * CASE, caisses: [], console: null, haut: false, bas: false, fouillable: false, ...extra }); c += l; };
  ajouter('sas', 1); ajouter('couloir', 1);
  for (const s of habite.salles) ajouter(SORTES[s.t], s.l, { fouillable: true, nom: s.nom, gens: s.gens });
  return {
    graine, profondeur: 1, habite, taille: { id: 'petite', nom: habite.genre, ponts: 1 }, ponts: 1, colMin: 0, colMax: c, segments, sas: 0, parPont: [segments],
    voisins: segments.map((s) => [s.i - 1, s.i + 1].filter((i) => i >= 0 && i < segments.length)),
  };
}

// --- Échanges ---------------------------------------------------------------------------------
const enCale = (etat, id) => (RESSOURCES.includes(id) ? etat.expedition.cargaison[id] : etat.consommables[id]) || 0;
export function empeche(etat, ch) {
  if (ch.achat) return empecheAchat(etat, ch);
  const manque = Object.entries(ch.cout || {}).filter(([id, n]) => enCale(etat, id) < n);
  if (manque.length) return T.impossible.replace('{quoi}', manque.map(([id, n]) => `${n - enCale(etat, id)} ${T.noms[id]}`).join(', '));
  // Rien n'est payé pour un objet qu'on ne peut pas porter.
  if (ch.cout && Object.keys(ch.gain || {}).some((id) => CONSOMMABLES.includes(id) && enCale(etat, id) + ch.gain[id] > consommable(id).max)) return T.plein;
  return null;
}
export function echanger(etat, ch) {
  if (ch.achat) return acheterOffre(etat, ch);
  const raison = empeche(etat, ch);
  if (raison) return raison;
  if (ch.lien) lier(etat, ch.lien);
  const x = etat.expedition;
  for (const [signe, lot] of [[-1, ch.cout], [1, ch.gain]]) for (const [id, n] of Object.entries(lot || {})) {
    if (RESSOURCES.includes(id)) x.cargaison[id] = Math.max(0, (x.cargaison[id] || 0) + signe * n); else ajouterConsommable(etat, id, signe * n);
  }
  if (ch.effet?.contamination) x.contamination = Math.min(CONTAMINATION.max, Math.max(0, x.contamination + ch.effet.contamination));
  return null;
}

// --- Panneau du point d'intérêt ---------------------------------------------------------------
let sprites = null;
export function panneauHabite(p, api) {
  sprites ??= creerSprites(Math.min(window.devicePixelRatio || 1, 2));
  const E = habiteDe(p.equipage ?? 0), connu = Boolean(api.etatEpave(p));
  api.marquerVisite(p);
  const vig = vignette((x) => { const s = sprites.marchand, t = s.taille * 1.3; x.drawImage(s, 32 - t / 2, 32 - t / 2, t, t); });
  const { montrer, fermer } = panneau(E.nom);
  montrer([
    entete(vig, E.genre, null, connu ? { texte: T.connu, classe: 'etiquette-ok' } : null),
    el('p', {}, E.approche)], [
    el('p', { class: 'texte-secondaire' }, E.station ? T.station.aide : T.aide),
    boutons([
      ...(E.station && vueEpave() === 'visiere' ? [{ texte: T.station.piloter, principal: true, touche: 'interagir', id: 'piloter', action: () => { fermer(); api.aborder(p, { poste: true }); } }] : []),
      { texte: E.station ? T.station.bouton : T.bouton, ...(E.station && vueEpave() === 'visiere' ? {} : { principal: true, touche: 'interagir' }), id: 'aborder', action: () => { fermer(); api.aborder(p); } },
      { texte: TEXTES.panneaux.plusTard, action: fermer },
    ])]);
}

// --- Conversation -----------------------------------------------------------------------------
const STYLE = `
.dlg{position:absolute;left:50%;bottom:5.5%;transform:translateX(-50%);width:min(920px,86%);z-index:30;font-family:"Chakra Petch",system-ui,sans-serif;color:#efe4d2;font-size:calc(17px*var(--tx,1));line-height:1.5;opacity:0;pointer-events:none;transition:opacity .25s}
.dlg.on{opacity:1;pointer-events:auto}

.dlg-fixe{position:static;transform:none;width:100%}.dlg-fixe:not(.on){display:none}
.dlg-boite{position:relative;padding:16px 26px 18px;background:linear-gradient(180deg,rgba(26,20,15,.94),rgba(12,9,7,.97));clip-path:polygon(16px 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%,0 16px);border-left:4px solid #c8792c}
.dlg-tete{display:flex;align-items:baseline;gap:14px;margin-bottom:8px}
.dlg-nom{font-size:1.24em;font-weight:700;color:#ffc27a;letter-spacing:.02em}.dlg-role{color:#a8977f;font-size:.88em}
.dlg-cale{margin-left:auto;color:#a8977f;font-size:.82em}.dlg-cale b{color:#efe4d2;font-weight:600}
.dlg-texte{min-height:3em;margin:0 0 12px;max-width:74ch}
.dlg-choix{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:8px}
.dlg-choix button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;min-height:46px;padding:8px 14px;cursor:pointer;background:#2a2018;border:1px solid #5d4630;color:#efe4d2}
.dlg-choix button:hover,.dlg-choix button:focus-visible{background:#4a2f17;border-color:#e8923a;outline:none}
.dlg-choix button[aria-disabled=true]{opacity:.5;cursor:default;background:#1b1612;border-color:#3b2f24}
.dlg-choix kbd{font:inherit;font-weight:700;color:#e8923a;min-width:1ch}.dlg-choix span{flex:1}
.dlg-choix em{font-style:normal;font-size:.82em;text-align:right;color:#a8977f}.dlg-choix em i{display:block;font-style:normal}.dlg-choix em .plus{color:#a9d29a}.dlg-choix em .moins{color:#e8a878}
.dlg-choix small{display:block;font-size:max(16px,.84em);color:#a9d29a;white-space:nowrap}.dlg-choix em i{white-space:nowrap}
.dlg-choix .offre{flex-wrap:wrap;row-gap:0}.dlg-choix .offre em{font-size:max(16px,.84em);flex-basis:100%;display:flex;gap:14px;padding-left:calc(1ch + 12px);text-align:left}
.dlg-choix .partir{background:transparent;border-style:dashed}
.dlg-mot:empty{display:none}.dlg-mot{margin:10px 0 0;color:#e8a878;font-size:.9em}`;

export function creerDialogue({ enStation = () => false, hote, fait, noter, etat, echange, soigner, fini, son = () => {} }) {
  const nom = el('span', { class: 'dlg-nom' }), role = el('span', { class: 'dlg-role' }), cale = el('span', { class: 'dlg-cale' });
  const texte = el('p', { class: 'dlg-texte', 'aria-live': 'polite' }), liste = el('div', { class: 'dlg-choix' }), mot = el('p', { class: 'dlg-mot', role: 'status' });
  const element = el('div', { class: 'dlg', role: 'dialog', 'aria-label': T.verbe }, el('style', {}, STYLE), el('div', { class: 'dlg-boite' }, el('div', { class: 'dlg-tete' }, nom, role, cale), texte, liste, mot));
  hote.append(element);
  let qui = null, noeud = null, ecrit = 0, force = false;

  function prix(ch) {
    const l = [];
    for (const [id, n] of Object.entries(ch.cout || {})) l.push(['moins', `−${n} ${T.noms[id]}`]);
    if (ch.cout || !ch.vers) for (const [id, n] of Object.entries(ch.gain || {})) l.push(['plus', `+${n} ${T.noms[id]}`]);
    if (ch.effet?.contamination) l.push([ch.effet.contamination > 0 ? 'moins' : 'plus', `${ch.effet.contamination > 0 ? '+' : '−'}${Math.abs(ch.effet.contamination)} % ${T.contamination}`]);
    if (ch.effet?.soin) l.push(['plus', T.soin]);
    return l;
  }
  function dessiner() {
    const e = etat(), N = GENS[qui].n[noeud];
    const A = N.atelier ? offres(e, N.atelier) : null; // ce qu'on peut faire monter, et tout ce qu'on peut dépenser
    if (A) cale.replaceChildren(`${T.atelier.bourse} : `, ...['ferraille', 'minerai', 'donnees'].flatMap((id, i) => [i ? ' · ' : '', el('b', {}, String(bourse(e, id))), ` ${T.noms[id]}`]));
    else cale.replaceChildren(`${T.cale} : `, ...RESSOURCES.flatMap((id, i) => [i ? ' · ' : '', el('b', {}, String(enCale(e, id))), ` ${T.noms[id]}`]));
    const choix = [...(A || []), ...N.choix].filter((c) => !(c.id && fait(c.id)) && !(c.si && !fait(c.si)) && !(c.sauf && fait(c.sauf)) && !(c.lien && lie(e, c.lien.split(':')[0])) && !(c.siLien && !lie(e, c.siLien)));
    // Un cadeau qu'on vous tend : pas moyen de l'oublier en partant.
    force = choix.length === 1 && Boolean(choix[0].id && choix[0].gain && !choix[0].cout && !choix[0].vers);
    const bouton = (n, t, l, non, f, classe, detail) => el('button', { type: 'button', class: detail ? 'offre' : classe || '', 'data-n': String(n), 'aria-disabled': non ? 'true' : 'false', onclick: (ev) => { ev.stopPropagation(); if (non) { mot.textContent = non; return; } f(); } },
      el('kbd', {}, String(n)), el('span', {}, t, detail ? el('small', {}, detail) : null), l.length ? el('em', {}, l.map(([k, v]) => el('i', { class: k }, v))) : null);
    liste.replaceChildren(...choix.map((c, i) => bouton(i + 1, c.t, prix(c), empeche(e, c), () => choisir(c), '', c.detail)), ...(force ? [] : [bouton(choix.length + 1, T.partir, [], null, fermer, 'partir')]));
  }
  // Plus rien à monter : on le dit, au lieu de proposer une liste vide.
  const texteDe = () => { const N = GENS[qui].n[noeud]; return N.atelier && !offres(etat(), N.atelier).length ? (N.atelier === 'plein' ? `${T.atelier.dejaPlein}.` : T.atelier.tout) : N.texte; };
  function aller(n) { noeud = n; ecrit = 0; texte.textContent = ''; mot.textContent = ''; dessiner(); }
  function choisir(c) {
    const raison = c.cout || c.gain || c.effet || c.lien || c.achat ? echange(c) : null;
    if (raison) { mot.textContent = raison; dessiner(); return; }
    if (c.id) noter(c.id);
    if (c.effet?.soin) soigner(c.effet.soin);
    son(c.cout || c.gain ? 'ramasse' : 'survol');
    if (c.achat) { aller(noeud); ecrit = 1e9; texte.textContent = texteDe(); return; } // on reste à l'établi
    if (c.vers) aller(c.vers); else fermer();
  }
  function ouvrir(id) {
    qui = id; const G = GENS[id], deja = fait(`9${Object.keys(GENS).indexOf(id) + 10}`);
    const chezEux = enStation(); nom.textContent = G.nom; role.textContent = chezEux && G.n.cantine ? T.station.rescape : G.role; element.classList.add('on'); { const l = Object.keys(G.liens || {}).find((q) => lie(etat(), q)); aller(l ? (chezEux && G.n.cantine ? 'cantine' : G.liens[l]) : deja ? G.retour : G.debut); }
    noter(`9${Object.keys(GENS).indexOf(id) + 10}`);
  }
  function fermer() { if (!qui) return; qui = null; element.classList.remove('on'); fini?.(); }
  return {
    element, ouvrir, fermer,
    get ouvert() { return qui; },
    get noeud() { return noeud; },
    avancer(dt) { if (!qui) return; const t = texteDe(); if (ecrit < t.length) { ecrit = Math.min(t.length, ecrit + dt * 62); texte.textContent = t.slice(0, Math.ceil(ecrit)); } },
    // Clavier : un chiffre choisit, Échap s'en va, Espace affiche toute la phrase.
    touche(code) {
      if (!qui) return false;
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
      if (n) liste.querySelector(`[data-n="${n}"]`)?.click();
      else if (code === 'Escape' || code === 'KeyX') { if (force) liste.querySelector('button').click(); else fermer(); } else if (code === 'Space' || code === 'Enter') { const t = texteDe(); if (ecrit < t.length) { ecrit = t.length; texte.textContent = t; } else return false; } else return false;
      return true;
    },
  };
}

// --- Sans 3D (vue en coupe) : l'équipage dans une fenêtre ----------------------------------------
export function conversationsSansVue(p, ex) {
  const E = habiteDe(p.equipage ?? 0), gens = E.salles.flatMap((s) => s.gens), cle = String(p.graine);
  ex.epaves ||= {};
  const E0 = (ex.epaves[cle] ||= { c: 0, v: '', o: '', m: '', f: 0 });
  const faits = () => new Set(E0.o ? E0.o.split(';') : []);
  const hote = el('div', { class: 'habite-hote', style: 'position:relative;display:grid;gap:14px' });
  const cartes = el('div', { class: 'rangee-boutons', style: 'display:flex;flex-wrap:wrap;gap:10px' });
  hote.append(el('p', { class: 'panneau-recit' }, `« ${E.accueil[1]} »`), cartes);
  const d = creerDialogue({
    hote, etat: () => partie.etat, fait: (id) => faits().has(`k${id}`),
    noter: (id) => partie.modifier(() => { const s = faits(); s.add(`k${id}`); E0.o = [...s].join(';'); }),
    echange: (c) => { let r = null; partie.modifier((e) => { r = echanger(e, c); }); return r; },
    soigner: () => partie.modifier(() => { ex.pvHeros = null; }),
  });
  cartes.append(...gens.map((id) => el('button', { type: 'button', class: 'bouton', 'data-qui': id, onclick: () => d.ouvrir(id) }, el('img', { src: new URL(`../assets/visages/${id}.webp`, import.meta.url).href, alt: '', width: 56, height: 70, style: 'object-fit:cover;margin:-2px 10px -2px -8px' }), `${GENS[id].nom} · ${GENS[id].role}`)));
  d.element.classList.add('dlg-fixe');
  const minuteur = setInterval(() => { if (!hote.isConnected) { clearInterval(minuteur); return; } d.avancer(0.05); }, 50);
  ecrans.fenetre({ titre: `${T.sansVue} : ${E.nom}`, classe: 'fenetre-abordage fenetre-habite', contenu: hote, actions: [{ texte: T.sas, principal: true, action: (fermer) => fermer() }] });
}
