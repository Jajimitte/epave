// Écran du Chantier (étape E7a) : le vaisseau amarré dans sa baie, ses six modules à
// améliorer (Coque, Bouclier, Radar, Scanner, Soute, Moteurs ; 5 niveaux) et l'armement.
// Chiffres, textes et prix : data/chantier.js. Statistiques : src/statsVaisseau.js.
//
// - creerChantier({ retour }) -> écran { element, entrer(onglet) } ; ecrans.afficher('chantier',
//   'armement') ouvre directement l'onglet Armement. retour() ramène à la base (bouton, Échap).
// - acheterNiveau(id) -> { ok, niveau } ou { ok: false, manque: { id: quantité } | null }
// - acheterArme(id) -> { ok, emplacement (index monté d'office, ou -1) } ou { ok: false, manque }
//   Acheter ajoute l'arme à armesPossedees et la monte d'office sur le premier emplacement vide.
//
// Mise en page : à gauche, la baie (plan du vaisseau, légende du module désigné, fiche des
// statistiques) ; à droite, trois onglets (Modules, Armement, Vaisseaux : EV,
// hangarVaisseaux.js ; ecrans.afficher('chantier', 'vaisseaux') l'ouvre directement). Tout tient sans défilement
// à 1366 x 768. Une carte de module survolée ou au focus éclaire sa pièce sur le plan.
// Un achat refusé dit ce qui manque (annonce et ligne sous la carte), sans rien retirer.

import { el, svg, nombre } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { fond } from './fond.js';
import { ICONES } from './icones.js';
import { creerPlan, ICONES_ARMES } from './planVaisseau.js';
import { hangarSurPlan } from './hangar3d.js';
import { statsVaisseau, niveauxVaisseau, coutNiveau, manque } from './statsVaisseau.js';
import { remiseChantier, serviceActif, remiseMecanique } from './phareVivant.js'; // Vie de la base : la remise d'Orvel
import { TEXTES_PHARE_VIVANT } from '../data/phareVivant.js';
import { MODULES_VAISSEAU, ARMES_CHANTIER, NIVEAU_MAX, TEXTES_CHANTIER as T } from '../data/chantier.js';
import { RESSOURCES } from '../data/ressources.js';
import { creerOngletVaisseaux, pisteHistoire } from './hangarVaisseaux.js'; // EV
import { modeleDe, ficheModele } from './flotte.js';
import { TEXTES_VAISSEAUX } from '../data/vaisseaux.js';

const RES_CHANTIER = ['ferraille', 'minerai', 'echantillons', 'donnees']; // EV : échantillons (fabrication)
const nomRes = (id) => RESSOURCES.find((r) => r.id === id)?.nom.toLowerCase() || id;
const icone = (id, classe = 'icone') => svg(ICONES[id] || ICONES_ARMES[id], `viewBox="0 0 24 24" class="${classe}"`);
const remplir = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

// Une même annonce n'est pas répétée tant qu'elle est à l'écran (clics frénétiques).
let derniereAnnonce = '', tAnnonce = 0;
function annoncer(t, refus = false) {
  const maintenant = performance.now();
  if (t === derniereAnnonce && maintenant - tAnnonce < 3500) return;
  derniereAnnonce = t; tAnnonce = maintenant;
  ecrans.message(t, undefined, refus);
}

export function texteManque(m) {
  const morceaux = Object.entries(m).map(([id, q]) => `${nombre(q)} ${q === 1 && id === 'donnees' ? 'donnée' : nomRes(id)}`);
  const liste = morceaux.length > 1 ? `${morceaux.slice(0, -1).join(', ')} et ${morceaux.at(-1)}` : morceaux[0];
  return remplir(T.manque, { liste });
}

function payer(e, cout) {
  for (const [id, q] of Object.entries(cout)) e.ressources[id] -= q;
}

export function acheterNiveau(id) {
  const e = partie.etat;
  if (!e) return { ok: false, manque: null };
  const n = niveauxVaisseau(e)[id];
  const cout = remiseChantier(e, coutNiveau(id, n)); // Vie de la base : Orvel installé, -15 %
  if (!cout) return { ok: false, manque: null };
  const m = manque(e.ressources, cout);
  if (Object.keys(m).length) return { ok: false, manque: m };
  partie.modifier((x) => { payer(x, cout); x.vaisseau.niveaux[id] = n + 1; });
  partie.sauverMaintenant();
  return { ok: true, niveau: n + 1 };
}

export function acheterArme(id) {
  const e = partie.etat;
  const arme = ARMES_CHANTIER.find((a) => a.id === id);
  if (!e || !arme || !arme.prix || arme.bientot || e.vaisseau.armesPossedees.includes(id)) return { ok: false, manque: null };
  const m = manque(e.ressources, arme.prix);
  if (Object.keys(m).length) return { ok: false, manque: m };
  let emplacement = -1;
  partie.modifier((x) => {
    payer(x, arme.prix);
    x.vaisseau.armesPossedees.push(id);
    emplacement = x.vaisseau.armes.indexOf(null);
    if (emplacement >= 0) x.vaisseau.armes[emplacement] = id;
  });
  partie.sauverMaintenant();
  return { ok: true, emplacement };
}

// Prix ou coût : une pastille par ressource, en alerte si elle manque.
function pastillesCout(cout, ressources) {
  return el('span', { class: 'ch-cout' }, Object.entries(cout).map(([id, q]) =>
    el('span', { class: `ch-pastille ch-p-${id}${(ressources[id] ?? 0) < q ? ' ch-manque' : ''}`, title: nomRes(id) },
      icone(id), el('span', {}, nombre(q)), el('span', { class: 'visuellement-cache' }, ` ${nomRes(id)}`))));
}

function format(effet, valeur, niveau) {
  if (effet.format) return effet.format(valeur, niveau);
  return `${nombre(valeur)}${effet.unite || ''}`;
}
const valeurEffet = (m, effet, n) => (effet.cle ? m.niveaux[n - 1].valeurs[effet.cle] : null);
function texteValeur(m, effet, n) {
  const v = valeurEffet(m, effet, n);
  if (effet.cle === 'bouclierRecharge') return `${String(v).replace('.', ',')}${effet.unite}`;
  return format(effet, v, n);
}

export function creerChantier({ retour }) {
  // --- En-tête : retour, titre, ressources --------------------------------------------
  const valeurs = {};
  const barre = el('div', { class: 'ch-ressources', role: 'group', 'aria-label': 'Réserves de la base' },
    RES_CHANTIER.map((id) => {
      valeurs[id] = el('span', { class: 'ch-res-valeur' }, '0');
      return el('span', { class: `ch-res ch-res-${id}`, title: RESSOURCES.find((r) => r.id === id).nom },
        icone(id), el('span', { class: 'ch-res-nom' }, RESSOURCES.find((r) => r.id === id).nom), valeurs[id]);
    }));
  const bRetour = el('button', { class: 'bouton ch-retour', type: 'button', title: T.retourAide, onclick: () => retour() },
    svg('<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>', 'viewBox="0 0 24 24" class="icone"'),
    el('span', {}, T.retour));

  // --- Baie : plan, légende, fiche ----------------------------------------------------
  const plan = creerPlan({ baie: true });
  plan.element.setAttribute('aria-label', 'Le vaisseau amarré dans sa baie');
  const cadrePlan = el('div', { class: 'ch-plan' }, plan.element);
  const vue = hangarSurPlan(cadrePlan, plan, { vue: 'chantier', surPret: (h) => ongletVaisseaux.vignettes(h) });
  const legendeNom = el('strong', { class: 'ch-legende-nom' });
  const legendeTexte = el('span', { class: 'ch-legende-texte' });
  const legende = el('p', { class: 'ch-legende', 'aria-live': 'polite' }, legendeNom, legendeTexte);
  const fiche = el('dl', { class: 'ch-fiche' });

  // --- Onglets ------------------------------------------------------------------------
  const onglets = {};
  const panneaux = {};
  const liste = el('div', { class: 'ch-onglets', role: 'tablist', 'aria-label': T.titre });
  for (const [id, nom] of [['modules', T.ongletModules], ['armement', T.ongletArmement], ['vaisseaux', TEXTES_VAISSEAUX.onglet]]) {
    onglets[id] = el('button', { class: 'ch-onglet', type: 'button', role: 'tab', id: `ch-onglet-${id}`, 'aria-controls': `ch-panneau-${id}`, onclick: () => montrer(id, true) }, nom);
    panneaux[id] = el('div', { class: `ch-panneau ch-panneau-${id}`, role: 'tabpanel', id: `ch-panneau-${id}`, 'aria-labelledby': `ch-onglet-${id}` });
    liste.append(onglets[id]);
  }
  liste.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const ids = Object.keys(onglets);
    montrer(ids[(ids.indexOf(actif) + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length], true);
  });
  let actif = 'modules';
  function montrer(id, focus = false) {
    actif = id;
    for (const k of Object.keys(onglets)) {
      const oui = k === id;
      onglets[k].setAttribute('aria-selected', String(oui));
      onglets[k].tabIndex = oui ? 0 : -1;
      panneaux[k].hidden = !oui;
    }
    if (focus) onglets[id].focus({ preventScroll: true });
    vue.allumer(null);
    ongletVaisseaux.oublier();
    if (partie.etat) vue.modele(modeleDe(partie.etat), { silhouette: false });
    majLegende(null);
  }

  // --- Vaisseaux (EV) -----------------------------------------------------------------
  const ongletVaisseaux = creerOngletVaisseaux({
    vue, annoncer,
    legende(f, st) {
      if (!f) { majLegende(null); return; }
      const cache = st?.statut === 'histoire';
      legendeNom.textContent = cache ? TEXTES_VAISSEAUX.inconnu : `${f.nom} · ${f.classe}`;
      legendeTexte.textContent = cache ? pisteHistoire(partie.etat, f.id)
        : st?.statut === 'plans' && !st.planTrouve ? `${f.description} ${TEXTES_VAISSEAUX.planManque}` : f.description;
    },
  });
  panneaux.vaisseaux.append(ongletVaisseaux.element);

  // --- Cartes des modules -------------------------------------------------------------
  const cartes = new Map();
  for (const m of MODULES_VAISSEAU) {
    const carte = el('article', { class: 'ch-module', 'data-id': m.id, 'aria-labelledby': `ch-nom-${m.id}` });
    carte.addEventListener('pointerenter', () => designer(m));
    carte.addEventListener('focusin', () => designer(m));
    carte.addEventListener('pointerleave', () => { if (!carte.contains(document.activeElement)) designer(null); });
    carte.addEventListener('focusout', (e) => { if (!carte.contains(e.relatedTarget)) designer(null); });
    cartes.set(m.id, carte);
    if (!m.onglet) panneaux.modules.append(carte); // les tourelles sont dans l'onglet Armement
  }

  function designer(m) {
    vue.allumer(m ? m.piece : null);
    majLegende(m);
  }
  function majLegende(m) {
    if (m) {
      legendeNom.textContent = m.nom;
      legendeTexte.textContent = m.description;
    } else {
      legendeNom.textContent = partie.etat ? ficheModele(modeleDe(partie.etat)).nom : T.sousTitre;
      legendeTexte.textContent = actif === 'armement' ? T.montageAide : actif === 'vaisseaux' ? TEXTES_VAISSEAUX.vueAide : 'Désignez un module pour voir la pièce sur le vaisseau.';
    }
  }

  function dessinerModule(m, etat, n) {
    const carte = cartes.get(m.id);
    const cout = remiseChantier(etat, coutNiveau(m.id, n)); // Vie de la base : Orvel installé, -15 %
    const max = n >= NIVEAU_MAX;
    const crans = el('span', { class: 'ch-crans', 'aria-hidden': 'true' },
      Array.from({ length: NIVEAU_MAX }, (_, k) => el('i', { class: k < n ? 'plein' : '' })));
    const effets = el('ul', { class: 'ch-effets' }, m.effets.map((ef) => {
      const actuel = texteValeur(m, ef, n);
      const suivant = max ? null : texteValeur(m, ef, n + 1);
      const change = suivant && suivant !== actuel;
      return el('li', {},
        el('span', { class: 'ch-effet-nom' }, ef.nom),
        el('span', { class: 'ch-effet-valeurs' },
          el('span', { class: 'ch-actuel' }, actuel),
          change ? el('span', { class: 'ch-fleche', 'aria-label': 'puis' }, '→') : null,
          change ? el('span', { class: 'ch-suivant' }, suivant) : null));
    }));
    const message = carte.querySelector('.ch-refus')?.textContent || '';
    const pied = max
      ? el('div', { class: 'ch-pied' }, el('span', { class: 'etiquette etiquette-ok' }, T.niveauMax))
      : el('div', { class: 'ch-pied' },
        pastillesCout(cout, etat.ressources),
        serviceActif(etat, 'mecanique') ? el('span', { class: 'ch-remise', 'data-remise': '' }, remplir(TEXTES_PHARE_VIVANT.remise, { n: remiseMecanique() })) : null,
        el('button', {
          class: `bouton ch-acheter${Object.keys(manque(etat.ressources, cout)).length ? ' ch-trop-cher' : ' bouton-principal'}`,
          type: 'button', 'data-achat': m.id,
          'aria-label': `${T.ameliorer} ${m.nom} : niveau ${n + 1}`,
          onclick: () => clicNiveau(m),
        }, T.ameliorer));
    carte.replaceChildren(
      el('header', { class: 'ch-module-tete' },
        el('h3', { id: `ch-nom-${m.id}`, class: 'ch-module-nom' }, m.nom),
        el('span', { class: 'ch-niveau' }, el('span', {}, `${T.niveau} ${n}`, el('span', { class: 'texte-secondaire' }, `/${NIVEAU_MAX}`)), crans)),
      el('p', { class: 'ch-module-desc' }, m.description),
      effets, pied,
      el('p', { class: 'ch-refus', role: 'status' }, message));
  }

  function clicNiveau(m) {
    const r = acheterNiveau(m.id);
    const carte = cartes.get(m.id);
    if (!r.ok) {
      if (!r.manque) return;
      const t = texteManque(r.manque);
      carte.querySelector('.ch-refus').textContent = t;
      carte.classList.remove('ch-secousse');
      void carte.offsetWidth;
      carte.classList.add('ch-secousse');
      annoncer(t, true);
      return;
    }
    annoncer(remplir(T.achete, { nom: m.nom, n: r.niveau }));
    carte.classList.remove('ch-eclat');
    void carte.offsetWidth;
    carte.classList.add('ch-eclat');
    carte.querySelector('.ch-refus').textContent = '';
    // Garder le focus sur le bouton de la carte (il est redessiné).
    (carte.querySelector('.ch-acheter') || carte).focus({ preventScroll: true });
  }

  // --- Armement -----------------------------------------------------------------------
  function dessinerArmement(etat) {
    const v = etat.vaisseau;
    const montage = el('section', { class: 'ch-montage', 'aria-label': T.montage },
      el('h3', { class: 'ch-sous-titre' }, T.montage),
      el('div', { class: 'ch-emplacements', 'data-n': String(v.armes.length) }, v.armes.map((a, k) => {
        const arme = ARMES_CHANTIER.find((x) => x.id === a);
        return el('div', { class: `ch-emplacement${a ? '' : ' ch-emplacement-vide'}` },
          el('span', { class: 'ch-emplacement-num' }, String(k + 1)),
          a ? icone(a, 'icone ch-arme-icone') : null,
          el('span', {}, el('span', { class: 'texte-secondaire ch-emplacement-titre' }, remplir(T.emplacement, { n: k + 1 })),
            el('strong', {}, arme ? arme.nom : T.vide)));
      })),
      el('p', { class: 'texte-secondaire' }, T.montageAide));
    const armes = el('section', { class: 'ch-armes', 'aria-label': T.armesTitre },
      ARMES_CHANTIER.map((a) => {
        const possedee = v.armesPossedees.includes(a.id);
        const montee = v.armes.indexOf(a.id);
        let etatArme;
        if (a.bientot) etatArme = el('span', { class: 'etiquette etiquette-bientot' }, T.bientot);
        else if (montee >= 0) etatArme = el('span', { class: 'etiquette etiquette-ok' }, `${T.montee} · ${montee + 1}`);
        else if (possedee) etatArme = el('span', { class: 'etiquette etiquette-ok' }, T.possedee);
        else {
          etatArme = el('span', { class: 'ch-pied' }, pastillesCout(a.prix, etat.ressources),
            el('button', {
              class: `bouton ch-acheter${Object.keys(manque(etat.ressources, a.prix)).length ? ' ch-trop-cher' : ' bouton-principal'}`,
              type: 'button', 'data-arme': a.id, 'aria-label': `${T.acheter} : ${a.nom}`,
              onclick: () => clicArme(a),
            }, T.acheter));
        }
        return el('article', { class: `ch-arme${a.bientot ? ' ch-arme-bientot' : ''}${possedee ? ' ch-arme-possedee' : ''}`, 'data-id': a.id },
          el('span', { class: 'ch-arme-visuel' }, icone(a.id, 'icone')),
          el('div', { class: 'ch-arme-texte' },
            el('h3', { class: 'ch-arme-nom' }, a.nom),
            el('p', { class: 'ch-arme-desc' }, a.description),
            etatArme,
            el('p', { class: 'ch-refus', role: 'status' })));
      }));
    panneaux.armement.replaceChildren(montage, armes, ...MODULES_VAISSEAU.filter((m) => m.onglet === 'armement').map((m) => cartes.get(m.id)));
    vue.armes(v.armes);
  }

  function clicArme(a) {
    const r = acheterArme(a.id);
    if (!r.ok) {
      if (!r.manque) return;
      const t = texteManque(r.manque);
      const carte = panneaux.armement.querySelector(`.ch-arme[data-id="${a.id}"]`);
      carte.querySelector('.ch-refus').textContent = t;
      carte.classList.remove('ch-secousse');
      void carte.offsetWidth;
      carte.classList.add('ch-secousse');
      annoncer(t, true);
      return;
    }
    annoncer(r.emplacement >= 0 ? remplir(T.armeAcheteeMontee, { nom: a.nom, n: r.emplacement + 1 }) : remplir(T.armeAchetee, { nom: a.nom }));
    panneaux.armement.querySelector(`.ch-arme[data-id="${a.id}"]`)?.classList.add('ch-eclat');
    onglets.armement.focus({ preventScroll: true });
  }

  // --- Fiche du vaisseau --------------------------------------------------------------
  function dessinerFiche(etat) {
    const s = statsVaisseau(etat);
    const km = (n) => `${nombre(n)} km`;
    const lignes = [
      ['Coque', `${s.coqueMax} pts`], ['Bouclier', `${s.bouclierMax} pts`],
      ['Radar', km(s.radarPortee)], ['Scanner', km(s.scannerPortee)],
      ['Soute', `${s.soute} carburant`], ['Vitesse', `${s.vitesse} km/s`],
    ];
    fiche.replaceChildren(...lignes.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b))));
  }

  // --- Mise à jour --------------------------------------------------------------------
  function rafraichir(etat) {
    if (!etat || element.hidden) return;
    for (const id of RES_CHANTIER) valeurs[id].textContent = nombre(etat.ressources[id] ?? 0);
    const n = niveauxVaisseau(etat);
    const focus = document.activeElement;
    const achatFocus = focus?.dataset?.achat;
    for (const m of MODULES_VAISSEAU) dessinerModule(m, etat, n[m.id]);
    dessinerArmement(etat);
    ongletVaisseaux.dessiner(etat);
    dessinerFiche(etat);
    if (achatFocus) cartes.get(achatFocus)?.querySelector('.ch-acheter')?.focus({ preventScroll: true });
  }
  partie.surChangement(rafraichir);

  const element = el('section', { id: 'ecran-chantier', class: 'ecran', 'aria-labelledby': 'ch-titre' },
    el('header', { class: 'ch-haut' },
      bRetour,
      el('div', { class: 'ch-titres' }, el('h2', { id: 'ch-titre' }, T.titre), el('span', { class: 'ch-sur' }, T.sousTitre)),
      barre),
    el('div', { class: 'ch-corps' },
      el('section', { class: 'ch-baie', 'aria-label': T.sousTitre },
        cadrePlan,
        legende,
        el('div', { class: 'ch-fiche-cadre' }, el('h3', { class: 'ch-sous-titre' }, T.ficheTitre), fiche)),
      el('section', { class: 'ch-atelier' }, liste, panneaux.modules, panneaux.armement, panneaux.vaisseaux)));
  element.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); retour(); }
  });

  return {
    element,
    entrer(onglet) {
      fond.mode('titre');
      for (const c of element.querySelectorAll('.ch-refus')) c.textContent = '';
      montrer(['armement', 'vaisseaux'].includes(onglet) ? onglet : 'modules');
      rafraichir(partie.etat);
      for (const k of Object.keys(onglets)) onglets[k].toggleAttribute('data-focus-initial', k === actif);
      vue.entrer();
    },
    sortir() {
      vue.sortir();
    },
  };
}
