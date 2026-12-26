// Le Phare vivant, à l'écran du Phare (étape du 21 décembre). Logique : src/phareVivant.js.
//
// - creerBoutonPhare() -> { element, maj(etat) } : le bouton « Le Phare · n/10 » sous les
//   réserves (un point ambre quand un survivant attend ou qu'un plan est constructible).
// - creerVoyantsFaisceaux() -> { element, maj(etat) } : les quatre voyants des faisceaux,
//   sous la lanterne (éteint, vacillant, allumé).
// - ouvrirPhareVivant() : la fenêtre du Phare (faisceaux, emplacements, journal du Phare).
// - entreePhare({ apres }) : à l'entrée au Phare, ce qui arrive (survivants, plans, faisceaux
//   notés, récolte) puis une fenêtre de sauvetage pour les survivants ramenés. Renvoie true si une
//   fenêtre s'ouvre ou attend ; apres() est appelé quand tout est vu.
// - blocService(moduleId) -> élément du service du survivant installé (fenêtre du module), ou null.
// - etiquetteModule(etat, moduleId) -> « Maren · Troc », ou null.
// Le style reste celui du Phare (même boutons, mêmes fenêtres, mêmes encarts).

import { el, svg, nombre } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { ICONES } from './icones.js';
import {
  synchroniser, sauvetageVu, installer, construirePlan, emplacementsEtat, faisceauxEtat, occupant,
  occupes, aFaire, troquer, soigner, etatSoins, coutSoins, survivant, emplacement, LISTE_TROC, LISTE_EMPLACEMENTS,
  remiseMecanique, manqueReserves, LISTE_PLANS, bocal, garderGreffe,
} from './phareVivant.js';
import { iconeGreffe } from './greffesExpedition.js';
import { greffe } from './greffes.js';
import { fenetreQuais, listeQuais } from './quais.js'; // RT
import { TEXTES_PHARE_VIVANT as T } from '../data/phareVivant.js';
import { RESSOURCES } from '../data/ressources.js';
import { JOURNAUX } from '../data/textesAbordage.js';

const remplir = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const nomRes = (id, q = 2) => {
  if (id === 'noyaux') return q === 1 ? 'noyau' : 'noyaux';
  const n = RESSOURCES.find((r) => r.id === id)?.nom.toLowerCase() || id;
  return q === 1 && id === 'donnees' ? 'donnée' : q === 1 && id === 'echantillons' ? 'échantillon' : n;
};
const texteRes = (r) => Object.entries(r).map(([id, q]) => `${nombre(q)} ${nomRes(id, q)}`).join(', ');
export function texteManque(m) {
  const l = Object.entries(m).map(([id, q]) => `${nombre(q)} ${nomRes(id, q)}`);
  return remplir(T.manque, { liste: l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0] });
}
export const icone = (id) => svg(ICONES[id] || ICONES.archives, 'viewBox="0 0 24 24" class="icone"');
export const pastilles = (cout, ressources) => el('span', { class: 'pv-cout' }, Object.entries(cout).map(([id, q]) =>
  el('span', { class: `pv-pastille${(ressources?.[id] ?? 0) < q ? ' pv-manque' : ''}`, title: nomRes(id, q) }, icone(id), el('span', {}, nombre(q)),
    el('span', { class: 'visuellement-cache' }, ` ${nomRes(id, q)}`))));
const FMT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// --- Bouton et voyants sur l'écran du Phare ---------------------------------------------------
export function creerBoutonPhare() {
  const compte = el('span', { class: 'pv-bouton-compte' });
  const point = el('span', { class: 'pv-bouton-point', hidden: true, 'aria-hidden': 'true' });
  const element = el('button', { class: 'phare-journal phare-vivant-bouton', type: 'button', 'data-id': 'phare-vivant', title: T.boutonAide, onclick: () => ouvrirPhareVivant() },
    icone('balise'), el('span', {}, T.bouton), compte, point);
  return {
    element,
    maj(etat) {
      if (!etat) return;
      const n = occupes(etat), total = LISTE_EMPLACEMENTS.length, attente = aFaire(etat);
      compte.textContent = `${n}/${total}`;
      point.hidden = !attente;
      element.setAttribute('aria-label', `${T.bouton} : ${remplir(T.emplacementsCompte, { n, total })}${attente ? `, ${attente} en attente` : ''}`);
    },
  };
}

export function creerVoyantsFaisceaux() {
  const element = el('div', { class: 'pv-voyants', role: 'img' });
  return {
    element,
    maj(etat) {
      if (!etat) return;
      const f = faisceauxEtat(etat);
      element.replaceChildren(...f.map((x) => el('i', { class: `pv-voyant pv-${x.etat}`, style: `--secteur:${x.couleur}`, 'data-secteur': x.sid, 'data-etat': x.etat })));
      element.setAttribute('aria-label', `${T.faisceauxTitre} : ${f.map((x) => `${x.nom}, ${T.etatsFaisceau[x.etat].toLowerCase()}`).join(' ; ')}`);
    },
  };
}

// Le visage d'un survivant (src/visages.js), photographié une fois affiché à sa taille.
export function visage(S, classe) {
  const c = el('canvas', { class: `pv-visage ${classe}`, 'aria-hidden': 'true' });
  requestAnimationFrame(() => import('./heros3d.js').then((m) => { if (c.isConnected) m.dessinerVisage(c, null, S.id); }, () => c.remove()));
  return c;
}

// --- Fenêtre du Phare --------------------------------------------------------------------------
function carteEmplacement(x, etat, redessiner) {
  const { E, survivant: S, plan: P } = x;
  let ligne, action = null;
  if (x.etat === 'vide' || x.etat === 'abord') {
    ligne = el('p', { class: 'texte-secondaire' }, remplir(T.attendSurvivant, { metier: S.metier }), ' ', el('span', { class: 'pv-indice' }, S.indice));
  } else if (x.etat === 'attente') {
    ligne = el('p', {}, remplir(T.survivantAttend, { nom: S.nom }));
    action = el('button', { class: 'bouton bouton-principal pv-action', type: 'button', 'data-installer': S.id, onclick: () => {
      let r = null;
      partie.modifier((e) => { r = installer(e, S.id); });
      partie.sauverMaintenant();
      if (r?.ok) ecrans.message(remplir(T.installeMessage, { nom: S.nom, service: S.service.nom }));
      redessiner();
    } }, remplir(T.installer, { nom: S.nom }));
  } else if (x.etat === 'occupe') {
    ligne = el('p', {}, el('strong', {}, remplir(T.installe, { nom: S.nom, metier: S.metier })), el('br'),
      el('span', { class: 'texte-secondaire' }, S.service.texte));
  } else if (x.etat === 'ferme') {
    ligne = el('p', { class: 'texte-secondaire' }, remplir(T.attendPlan, { nom: P.nom.toLowerCase() }), ' ', el('span', { class: 'pv-indice' }, P.indice));
  } else if (x.etat === 'plan') {
    ligne = el('p', {}, el('strong', {}, remplir(T.planTrouve, { nom: P.nom })), ' ', el('span', { class: 'texte-secondaire' }, P.effet));
    const refus = el('span', { class: 'pv-refus', role: 'status' });
    action = el('span', { class: 'pv-pied' }, pastilles(P.cout, etat.ressources),
      el('button', { class: `bouton pv-action${Object.keys(manqueReserves(etat, P.cout)).length ? '' : ' bouton-principal'}`, type: 'button', 'data-construire': P.id, onclick: () => {
        let r = null;
        partie.modifier((e) => { r = construirePlan(e, P.id); });
        if (r?.ok) { partie.sauverMaintenant(); ecrans.message(P.journal); redessiner(); } else if (r?.manque) { refus.textContent = texteManque(r.manque); }
      } }, T.construire), refus);
  } else { // rouvert
    ligne = el('p', {}, el('strong', {}, `${T.construit} : ${P.nom}.`), ' ', el('span', { class: 'texte-secondaire' }, P.effet));
    if (E.id === 'quai') action = listeQuais(etat); // RT : les épaves légendaires, ici ou à trouver
  }
  const present = x.etat === 'attente' || x.etat === 'occupe';
  return el('li', { class: `pv-emplacement pv-e-${x.etat}${present ? ' pv-avec-visage' : ''}`, 'data-emplacement': E.id, 'data-etat': x.etat },
    present ? visage(S, 'pv-visage-petit') : null,
    el('span', { class: 'pv-emplacement-nom' }, E.nom), ligne, action);
}

export function ouvrirPhareVivant() {
  const etat0 = partie.etat;
  if (!etat0) return;
  const corps = el('div', { class: 'pv-fenetre' });
  function dessiner() {
    const etat = partie.etat;
    const f = faisceauxEtat(etat);
    const empl = emplacementsEtat(etat);
    const journal = [...(etat.phare?.journal || [])].reverse().slice(0, 8);
    corps.replaceChildren(
      el('p', { class: 'pv-intro texte-secondaire' }, T.intro),
      el('div', { class: 'pv-colonnes' },
        el('div', { class: 'pv-gauche' },
          el('h3', { class: 'ch-sous-titre' }, T.faisceauxTitre),
          el('ul', { class: 'pv-faisceaux' }, f.map((x) => el('li', { class: `pv-faisceau pv-${x.etat}`, style: `--secteur:${x.couleur}`, 'data-secteur': x.sid, 'data-etat': x.etat },
            el('i', { class: `pv-voyant pv-${x.etat}`, 'aria-hidden': 'true' }),
            el('span', { class: 'pv-faisceau-nom' }, x.nom),
            el('strong', { class: 'pv-faisceau-etat' }, T.etatsFaisceau[x.etat]),
            el('span', { class: 'pv-faisceau-aide texte-secondaire' }, x.source && x.etat === 'eteint' ? T.aideFaisceau.source : T.aideFaisceau[x.source && x.etat === 'allume' ? 'sourceAllume' : x.etat])))),
          el('h3', { class: 'ch-sous-titre' }, T.journalTitre),
          journal.length
            ? el('ul', { class: 'pv-journal' }, journal.map((l) => el('li', {}, el('span', { class: 'pv-journal-date' }, FMT.format(new Date(l.le))), ' ', l.t)))
            : el('p', { class: 'texte-secondaire' }, T.journalVide)),
        el('div', { class: 'pv-droite' },
          el('h3', { class: 'ch-sous-titre' }, T.emplacementsTitre, ' ',
            el('span', { class: 'texte-secondaire' }, remplir(T.emplacementsCompte, { n: occupes(etat), total: empl.length }))),
          el('ul', { class: 'pv-emplacements' }, empl.map((x) => carteEmplacement(x, etat, dessiner))))));
  }
  dessiner();
  ecrans.fenetre({ titre: T.titre, contenu: corps, classe: 'fenetre-phare-vivant', actions: [{ texte: T.fermer, principal: true }] });
}

// --- Entrée au Phare : arrivées, puis fenêtres de sauvetage ----------------------------------
function apresFermeture(contenu, fn) {
  const obs = new MutationObserver(() => { if (!contenu.isConnected) { obs.disconnect(); fn(); } });
  obs.observe(document.body, { childList: true });
}

export function entreePhare({ apres = () => {} } = {}) {
  if (!partie.etat || partie.etat.expedition) return false;
  { // synchroniser est idempotent : rien de neuf la seconde fois
    let r = null;
    partie.modifier((e) => { r = synchroniser(e, Date.now()); });
    if (r.arrivees.length || r.plans.length || r.faisceaux.length || r.recolte) partie.sauverMaintenant();
    if (r.recolte) ecrans.message(remplir(T.recolteMessage, { n: r.recolte.echantillons || 0 }), 4000);
    for (const id of r.plans) ecrans.message(remplir(T.planTrouve, { nom: planNom(id) }), 4500);
  }
  // RT : une épave légendaire vient d'arriver à quai (sa fenêtre d'abord, les survivants après).
  const suite = () => setTimeout(() => { if (ecrans.actuel === 'phare' && !entreePhare({ apres })) apres(); }, 400);
  if (Object.values(partie.etat.phare?.quais || {}).includes('arrivee')) {
    if (document.querySelector('dialog[open]')) suite(); else fenetreQuais(suite);
    return true;
  }
  // Tous les survivants ramenés par ce retour, dans une seule fenêtre, un seul bouton.
  const ids = Object.entries(partie.etat.phare?.survivants || {}).filter(([, v]) => v === 'sauve').map(([id]) => id);
  if (!ids.length && !bocalAMontrer()) return false;
  // Une fenêtre est déjà ouverte (bilan, faisceau) : on attend qu'elle se ferme.
  if (document.querySelector('dialog[open]')) {
    setTimeout(() => { if (ecrans.actuel === 'phare' && !entreePhare({ apres })) apres(); }, 500);
    return true;
  }
  if (!ids.length) { fenetreBocal(suite); return true; }
  partie.modifier((e) => { for (const id of ids) sauvetageVu(e, id); });
  partie.sauverMaintenant();
  const liste = ids.map(survivant);
  const contenu = el('div', { class: `pv-sauvetage${liste.length > 1 ? ' pv-sauvetage-plusieurs' : ''}`, 'data-survivants': ids.join(' ') },
    liste.map((S) => el('section', { class: 'pv-rescape', 'data-survivant': S.id },
      visage(S, 'pv-visage-grand'),
      el('p', { class: 'pv-sauvetage-nom' }, el('strong', {}, S.nom), ' · ', el('span', { class: 'texte-secondaire' }, S.metier)),
      el('p', { class: 'faisceau-texte' }, remplir(S.genre === 'f' ? T.sauvetageTexteF : T.sauvetageTexte, { nom: S.nom })),
      el('p', {}, S.histoire),
      el('div', { class: 'encart' }, el('p', {}, el('strong', {}, `${emplacement(S.emplacement).nom} · ${S.service.nom}`), el('br'), S.service.texte)))));
  ecrans.fenetre({ titre: T.sauvetageTitre, contenu, classe: 'fenetre-sauvetage', actions: [
    { texte: T.sauvetagePlusTard },
    { texte: liste.length > 1 ? T.sauvetageInstallerTous : T.sauvetageInstaller, principal: true, action: (f) => {
      const faits = [];
      partie.modifier((e) => { for (const S of liste) if (installer(e, S.id).ok) faits.push(S); });
      partie.sauverMaintenant();
      f();
      for (const S of faits) ecrans.message(remplir(T.installeMessage, { nom: S.nom, service: S.service.nom }), 4000);
    } }] });
  apresFermeture(contenu, () => setTimeout(() => { if (ecrans.actuel === 'phare' && !entreePhare({ apres })) apres(); }, 400));
  return true;
}

const planNom = (id) => LISTE_PLANS.find((p) => p.id === id)?.nom || id;

// --- Vasko : la greffe gardée -------------------------------------------------------------------
const bocalAMontrer = () => { const b = bocal(partie.etat); return b.offre.length > 0 && !b.vu; };

// Les greffes rapportées, une ligne chacune ; apres(id) une fois le choix fait.
function choixGreffes(apres) {
  const b = bocal(partie.etat);
  return el('ul', { class: 'pv-greffes' }, b.offre.map(greffe).filter(Boolean).map((g) => el('li', { class: `rarete-${g.rarete}${b.garde === g.id ? ' gardee' : ''}` },
    iconeGreffe(g), el('span', {}, el('strong', {}, g.nom), el('br'), el('span', { class: 'texte-secondaire' }, g.effet)),
    el('button', { class: `bouton pv-action${b.garde === g.id ? '' : ' bouton-principal'}`, type: 'button', 'data-greffe': g.id, 'aria-pressed': String(b.garde === g.id),
      'aria-label': `${b.garde === g.id ? T.bocalGardee : T.bocalGarder} : ${g.nom}`, onclick: () => {
        partie.modifier((e) => garderGreffe(e, g.id));
        partie.sauverMaintenant();
        ecrans.message(remplir(T.bocalFait, { nom: g.nom }));
        apres(g.id);
      } }, b.garde === g.id ? T.bocalGardee : T.bocalGarder))));
}

function fenetreBocal(suite) {
  let fermer = null;
  partie.modifier((e) => { bocal(e).vu = true; });
  partie.sauverMaintenant();
  const contenu = el('div', { class: 'pv-bocal' }, el('p', {}, T.bocalTexte), choixGreffes(() => fermer()));
  fermer = ecrans.fenetre({ titre: T.bocalTitre, contenu, classe: 'fenetre-bocal', actions: [{ texte: T.bocalAucune }] });
  apresFermeture(contenu, suite);
}

// --- Services, dans la fenêtre des modules ----------------------------------------------------
export function etiquetteModule(etat, moduleId) {
  const S = occupant(etat, moduleId);
  return S ? `${S.nom} · ${S.service.nom}` : null;
}

// Le refus s'écrit sous l'échange ; si le panneau vient d'être redessiné, il s'annonce en bas de l'écran.
const refuser = (refus, texte) => { refus.textContent = texte; if (texte && !refus.isConnected) ecrans.message(texte); };

export function blocService(moduleId) {
  const etat = partie.etat;
  const S = occupant(etat, moduleId);
  if (!S) return null;
  const bloc = el('div', { class: 'encart pv-service', 'data-service': S.service.id });
  function dessiner() {
    const e = partie.etat;
    const tete = el('p', {}, el('strong', {}, `${T.serviceTitre} · ${S.service.nom}`), ' — ', remplir(T.occupePar, { nom: S.nom, metier: S.metier }), el('br'),
      el('span', { class: 'texte-secondaire' }, S.service.texte));
    const refus = el('p', { class: 'pv-refus', role: 'status' });
    let corps = null;
    if (S.service.id === 'troc') {
      corps = el('ul', { class: 'pv-troc' }, LISTE_TROC.map((x) => el('li', {},
        pastilles(x.donne, e.ressources), el('span', { class: 'pv-fleche', 'aria-label': 'contre' }, '→'), pastilles(x.recoit, {}),
        el('button', { class: `bouton pv-action${Object.keys(manqueReserves(e, x.donne)).length ? '' : ' bouton-principal'}`, type: 'button', 'data-troc': x.id,
          'aria-label': `${T.trocEchanger} ${texteRes(x.donne)} contre ${texteRes(x.recoit)}`, onclick: () => {
            let r = null;
            partie.modifier((y) => { r = troquer(y, x.id); });
            if (r?.ok) { partie.sauverMaintenant(); ecrans.message(T.trocFait); dessiner(); } else if (r?.manque) refuser(refus, texteManque(r.manque));
          } }, T.trocEchanger))));
    } else if (S.service.id === 'soins') {
      const s = etatSoins(e);
      corps = el('p', { class: 'pv-pied' }, pastilles(coutSoins(), e.ressources),
        el('button', { class: `bouton pv-action${s === 'pret' ? ' bouton-principal' : ''}`, type: 'button', 'data-soins': '', onclick: () => {
          let r = null;
          partie.modifier((y) => { r = soigner(y); });
          if (r?.ok) { partie.sauverMaintenant(); ecrans.message(T.soinsFait); dessiner(); return; }
          refuser(refus, r?.manque ? texteManque(r.manque) : r?.raison === 'plein' ? T.soinsPlein : T.soinsDeja);
        } }, T.soinsBouton),
        s === 'deja' ? el('span', { class: 'texte-secondaire' }, T.soinsDeja) : s === 'plein' ? el('span', { class: 'texte-secondaire' }, T.soinsPlein) : null);
    } else if (S.service.id === 'archives') {
      const lus = (e.journaux || []).map((id) => JOURNAUX.find((j) => j.id === id)).filter(Boolean);
      corps = lus.length
        ? el('div', { class: 'pv-archives' }, el('h3', { class: 'ch-sous-titre' }, `${T.archivesTitre} (${lus.length})`),
          el('ul', {}, lus.map((j) => el('li', {}, el('strong', {}, j.titre), el('br'), el('span', { class: 'texte-secondaire' }, j.texte)))))
        : el('p', { class: 'texte-secondaire' }, T.archivesVides);
    } else if (S.service.id === 'greffon') {
      corps = bocal(e).offre.length ? choixGreffes(dessiner) : el('p', { class: 'texte-secondaire' }, T.bocalVide);
    } else if (S.service.id === 'mecanique') {
      corps = el('p', { class: 'texte-secondaire' }, remplir(T.remise, { n: remiseMecanique() }));
    }
    bloc.replaceChildren(tete, corps, refus);
  }
  dessiner();
  return bloc;
}
