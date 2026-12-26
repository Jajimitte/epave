// Onglet « Vaisseaux » du Chantier (étape EV) : les cinq vaisseaux du hangar, celui qu'on
// pilote, les autres en silhouette avec la façon de les obtenir (acheter, fabriquer avec un
// plan trouvé en abordage, ou par l'histoire : « Signal à suivre »). Données :
// data/vaisseaux.js ; règles : src/flotte.js.
//
// - piloterModele(id) -> { ok, retirees: [armes démontées faute d'emplacement] }
// - acheterModele(id) -> { ok } ou { ok: false, manque: { id: quantité } | null }
// - fabriquerModele(id) -> { ok } ou { ok: false, manque | sansPlan: true }
//   Acheter ou fabriquer range le vaisseau au hangar ; on le pilote ensuite d'un clic.
//   Piloter un vaisseau qui a moins d'emplacements démonte les armes en trop (elles restent
//   possédées) ; un vaisseau qui en a plus garde le montage et ajoute des emplacements vides.
// - creerOngletVaisseaux({ vue, annoncer, legende }) -> { element, dessiner(etat),
//   vignettes(hangar) } : vue = hangarSurPlan du Chantier (le vaisseau désigné y est montré,
//   en silhouette s'il n'est pas obtenu) ; legende(fiche | null, etatModele(etat, id)) écrit
//   sous la baie (description, et où trouver le plan qui manque).

import { el, svg, nombre } from './outils.js';
import { partie } from './sauvegarde.js';
import { ICONES } from './icones.js';
import { manque } from './statsVaisseau.js';
import { modeleDe, etatModele, ficheModele, emplacementsModele } from './flotte.js';
import { silhouette } from './silhouettes.js';
import { studioDisponible } from './studio3d.js';
import { VAISSEAUX, TEXTES_VAISSEAUX as T } from '../data/vaisseaux.js';
import { ARMES_CHANTIER } from '../data/chantier.js';
import { RESSOURCES } from '../data/ressources.js';
import { tousObjectifs, lieu, secteur, ouvert, secretConnu } from './secteurs.js';

const remplir = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const nomRes = (id) => RESSOURCES.find((r) => r.id === id)?.nom.toLowerCase() || id;

function payer(e, cout) {
  for (const [id, q] of Object.entries(cout)) e.ressources[id] -= q;
}

// Vaisseau de l'histoire : où le chercher, selon ce que la partie sait déjà.
export function pisteHistoire(etat, id) {
  const o = tousObjectifs().find((x) => x.vaisseau === id);
  if (!o || !ouvert(etat, o.secteur)) return T.histoireCourt;
  const L = lieu(o.lieu);
  if (L.genre === 'secret' && !secretConnu(etat, L.id)) return remplir(T.pisteSecteur, { secteur: secteur(o.secteur).nom });
  return remplir(T.pisteGalaxie, { galaxie: L.nom, hote: lieu(L.hote)?.nom || '' });
}

export function piloterModele(id) {
  const e = partie.etat;
  if (!e) return { ok: false };
  const st = etatModele(e, id).statut;
  if (st === 'pilote') return { ok: true, retirees: [] };
  if (st !== 'possede') return { ok: false };
  const n = emplacementsModele(id);
  let retirees = [];
  partie.modifier((x) => {
    const v = x.vaisseau;
    v.modele = id;
    retirees = v.armes.slice(n).filter(Boolean);
    const armes = v.armes.slice(0, n);
    while (armes.length < n) armes.push(null);
    // Une arme démontée prend la place d'un emplacement vide s'il en reste.
    for (const a of [...retirees]) {
      const k = armes.indexOf(null);
      if (k >= 0) { armes[k] = a; retirees = retirees.filter((r) => r !== a); }
    }
    v.armes = armes;
  });
  partie.sauverMaintenant();
  return { ok: true, retirees };
}

function obtenir(id, cout) {
  const e = partie.etat;
  const m = manque(e.ressources, cout);
  if (Object.keys(m).length) return { ok: false, manque: m };
  partie.modifier((x) => {
    payer(x, cout);
    const l = x.vaisseau.modelesPossedes;
    if (!l.includes(id)) l.push(id);
  });
  partie.sauverMaintenant();
  return { ok: true };
}

export function acheterModele(id) {
  const f = ficheModele(id);
  if (!partie.etat || f.id !== id || f.obtention !== 'achat' || etatModele(partie.etat, id).statut !== 'achat') return { ok: false, manque: null };
  return obtenir(id, f.prix);
}

export function fabriquerModele(id) {
  const f = ficheModele(id);
  if (!partie.etat || f.id !== id || f.obtention !== 'plans') return { ok: false, manque: null };
  const st = etatModele(partie.etat, id);
  if (st.statut !== 'plans') return { ok: false, manque: null };
  if (!st.planTrouve) return { ok: false, sansPlan: true };
  return obtenir(id, f.fabrication);
}

function texteManque(m) {
  const morceaux = Object.entries(m).map(([id, q]) => `${nombre(q)} ${q === 1 && id === 'donnees' ? 'donnée' : nomRes(id)}`);
  const liste = morceaux.length > 1 ? `${morceaux.slice(0, -1).join(', ')} et ${morceaux.at(-1)}` : morceaux[0];
  return `Il manque ${liste}.`;
}

const icone = (id) => svg(ICONES[id], 'viewBox="0 0 24 24" class="icone"');
function pastilles(cout, ressources) {
  return el('span', { class: 'ch-cout' }, Object.entries(cout).map(([id, q]) =>
    el('span', { class: `ch-pastille ch-p-${id}${(ressources[id] ?? 0) < q ? ' ch-manque' : ''}`, title: RESSOURCES.find((r) => r.id === id)?.nom || id },
      icone(id), el('span', {}, nombre(q)), el('span', { class: 'visuellement-cache' }, ` ${nomRes(id)}`))));
}

export function creerOngletVaisseaux({ vue, annoncer, legende }) {
  const element = el('div', { class: 'hv-liste', role: 'list', 'aria-label': T.onglet });
  const cartes = new Map();
  let hangar = null;
  let designe = null;

  function montrer(id) {
    designe = id;
    const e = partie.etat;
    const cible = id || modeleDe(e);
    const st = etatModele(e, cible);
    vue.modele(cible, { silhouette: st.statut !== 'pilote' && st.statut !== 'possede' });
    legende(id ? ficheModele(id) : null, st);
  }

  for (const f of VAISSEAUX) {
    const carte = el('article', { class: 'hv-carte', role: 'listitem', 'data-id': f.id, 'aria-labelledby': `hv-nom-${f.id}` });
    carte.addEventListener('pointerenter', () => montrer(f.id));
    carte.addEventListener('focusin', () => montrer(f.id));
    carte.addEventListener('pointerleave', () => { if (!carte.contains(document.activeElement)) montrer(null); });
    carte.addEventListener('focusout', (ev) => { if (!carte.contains(ev.relatedTarget)) montrer(null); });
    cartes.set(f.id, carte);
    element.append(carte);
  }

  function visuel(f, sombre) {
    const url = hangar ? hangar.vignette(f.id, sombre) : null;
    if (url) return el('img', { class: 'hv-vignette', src: url, alt: '', draggable: 'false' });
    // La 3D arrive : place vide plutôt que l'ancien dessin.
    if (!hangar && studioDisponible()) return el('span', { class: 'hv-vignette hv-attente', 'aria-hidden': 'true' });
    return svg(silhouette(f.id), `viewBox="0 0 140 74" class="hv-vignette hv-vignette-2d${sombre ? ' sombre' : ''}" aria-hidden="true"`);
  }

  function dessinerCarte(f, etat) {
    const carte = cartes.get(f.id);
    const st = etatModele(etat, f.id);
    const obtenu = st.statut === 'pilote' || st.statut === 'possede';
    carte.dataset.statut = st.statut;
    const message = carte.querySelector('.ch-refus')?.textContent || '';
    // Colonne de droite : un seul bouton (ou étiquette) ; le prix et le plan vont sous les forces.
    let action, pied = null;
    if (st.statut === 'pilote') {
      action = el('span', { class: 'etiquette etiquette-ok hv-pilote' }, T.pilote);
    } else if (st.statut === 'possede') {
      action = el('button', { class: 'bouton bouton-principal hv-action', type: 'button', 'data-piloter': f.id, 'aria-label': `${T.piloter} : ${f.nom}`, onclick: () => clic(f, 'piloter') }, T.piloter);
      pied = el('span', { class: 'hv-plan trouve' }, T.possede);
    } else if (st.statut === 'achat') {
      const cher = Object.keys(manque(etat.ressources, f.prix)).length > 0;
      pied = pastilles(f.prix, etat.ressources);
      action = el('button', { class: `bouton hv-action${cher ? ' ch-trop-cher' : ' bouton-principal'}`, type: 'button', 'data-acheter': f.id, 'aria-label': `${T.acheter} : ${f.nom}`, onclick: () => clic(f, 'acheter') }, T.acheter);
    } else if (st.statut === 'plans') {
      const cher = !st.planTrouve || Object.keys(manque(etat.ressources, f.fabrication)).length > 0;
      pied = [el('span', { class: `hv-plan${st.planTrouve ? ' trouve' : ''}`, title: st.planTrouve ? '' : T.planManque }, st.planTrouve ? T.planTrouve : T.planAbsent),
        pastilles(f.fabrication, etat.ressources)];
      action = el('button', { class: `bouton hv-action${cher ? ' ch-trop-cher' : ' bouton-principal'}`, type: 'button', 'data-fabriquer': f.id, 'aria-label': `${T.fabriquer} : ${f.nom}`, onclick: () => clic(f, 'fabriquer') }, T.fabriquer);
    } else {
      action = el('span', { class: 'etiquette hv-verrou' },
        svg('<path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>', 'viewBox="0 0 24 24" class="icone"'),
        T.verrouille);
    }
    const cache = st.statut === 'histoire'; // rien n'est dit de lui avant l'histoire
    carte.replaceChildren(
      el('div', { class: 'hv-cadre' }, visuel(f, !obtenu), el('span', { class: 'hv-empl', title: remplir(T.emplacements, { n: f.emplacements }) },
        ...Array.from({ length: f.emplacements }, () => el('i')))),
      el('div', { class: 'hv-texte' },
        el('header', { class: 'hv-tete' },
          el('h3', { id: `hv-nom-${f.id}`, class: 'hv-nom' }, cache ? T.inconnu : f.nom),
          cache ? null : el('span', { class: 'hv-classe' }, f.classe)),
        el('p', { class: 'hv-forces' }, cache ? pisteHistoire(etat, f.id) : f.forces.join(' · ')),
        // Le message de refus prend la place du pied le temps qu'on le lise.
        el('div', { class: `hv-pied${message ? ' refus' : ''}` }, ...[pied].flat().filter(Boolean)),
        el('p', { class: 'ch-refus', role: 'status' }, message)),
      el('div', { class: 'hv-actions' }, action));
  }

  function secouer(carte, t) {
    carte.querySelector('.ch-refus').textContent = t;
    carte.querySelector('.hv-pied')?.classList.add('refus');
    carte.classList.remove('ch-secousse');
    void carte.offsetWidth;
    carte.classList.add('ch-secousse');
    annoncer(t);
  }

  function clic(f, quoi) {
    const carte = cartes.get(f.id);
    let r;
    if (quoi === 'piloter') r = piloterModele(f.id);
    else if (quoi === 'acheter') r = acheterModele(f.id);
    else r = fabriquerModele(f.id);
    if (!r.ok) {
      if (r.sansPlan) secouer(carte, T.sansPlan);
      else if (r.manque) secouer(carte, texteManque(r.manque));
      return;
    }
    carte.querySelector('.ch-refus').textContent = '';
    carte.querySelector('.hv-pied')?.classList.remove('refus');
    carte.classList.remove('ch-eclat');
    void carte.offsetWidth;
    carte.classList.add('ch-eclat');
    if (quoi === 'piloter') {
      let t = remplir(T.change, { nom: f.nom });
      if (r.retirees.length) t += ` ${remplir(T.armesRetirees, { liste: r.retirees.map((a) => ARMES_CHANTIER.find((x) => x.id === a)?.nom || a).join(', ') })}`;
      annoncer(t);
    } else annoncer(remplir(quoi === 'acheter' ? T.achete : T.fabrique, { nom: f.nom }));
    montrer(f.id);
    // Garder le focus dans la carte (elle est redessinée).
    (carte.querySelector('button') || carte).focus?.({ preventScroll: true });
  }

  function dessiner(etat) {
    if (!etat) return;
    const focus = document.activeElement;
    const idFocus = focus?.closest?.('.hv-carte')?.dataset.id;
    for (const f of VAISSEAUX) dessinerCarte(f, etat);
    if (idFocus && element.contains(focus) === false) cartes.get(idFocus)?.querySelector('button')?.focus({ preventScroll: true });
    if (!designe) vue.modele(modeleDe(etat), { silhouette: false });
  }

  return {
    element,
    dessiner,
    montrer,
    vignettes(h) {
      hangar = h;
      if (partie.etat) dessiner(partie.etat);
    },
    oublier() { designe = null; },
  };
}
