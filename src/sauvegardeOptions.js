// Sauvegardes blindées (étape EC), dans la fenêtre Options et sur l'écran titre.
//
// - creerSauvegardeOptions({ fermer, apresImport }) -> bouton « Fichier et copies · n » (sur
//   la ligne du titre « Sauvegarde » des Options) qui ouvre sa fenêtre : « Exporter un fichier » et
//   « Importer un fichier » (le fichier contient le code d'export, vérifié par sa somme de
//   contrôle), puis les copies de secours (les trois dernières, une à chaque retour à la base)
//   avec « Restaurer » (confirmation).
// - proposerRestauration({ apresRestauration, options }) : écran titre, sauvegarde illisible :
//   fenêtre qui propose la copie la plus récente en un clic (et les autres).
// - avertirPlusRecente() : la partie vient d'une version plus récente du jeu : recharger la page.
// - dateCopie(ms) : « 8 déc., 14:32 ».

import { el, svg } from './outils.js';
import { ICONES } from './icones.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { TEXTES_SECTEURS } from '../data/textesSecteurs.js';

const T = TEXTES_SECTEURS.sauvegarde;

export function dateCopie(ms) {
  try {
    return new Date(ms).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch { return String(ms); }
}

function texteResume(r) {
  if (!r) return T.copieIllisible;
  return T.copieResume.replace('{expeditions}', r.expeditions).replace('{s}', r.expeditions > 1 ? 's' : '')
    .replace('{niveau}', r.niveau).replace('{secteur}', r.secteur);
}

function telecharger(nom, texte) {
  const url = URL.createObjectURL(new Blob([texte], { type: 'text/plain' }));
  const a = el('a', { href: url, download: nom, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Ligne d'une copie : date, résumé, bouton Restaurer.
function ligneCopie(c, restaurer, resume = texteResume(c.resume)) {
  return el('li', { class: `copie-secours${c.lisible ? '' : ' illisible'}`, 'data-copie': String(c.i) },
    el('span', { class: 'copie-textes' },
      el('strong', {}, T.copie.replace('{date}', dateCopie(c.le))),
      el('span', { class: 'texte-secondaire' }, resume)),
    el('button', { class: 'bouton', type: 'button', disabled: !c.lisible, onclick: () => restaurer(c) }, T.restaurer));
}

export function creerSauvegardeOptions({ fermer, apresImport }) {
  let fermerFenetre = null; // la fenêtre « Fichier et copies »
  const erreur = el('p', { class: 'fichier-erreur', role: 'alert' }); // pas .texte-alerte : celle du code texte reste seule
  const entreeFichier = el('input', { type: 'file', accept: '.epave,.txt,text/plain', hidden: true, 'data-id': 'fichier-import' });
  entreeFichier.addEventListener('change', async () => {
    const f = entreeFichier.files?.[0];
    entreeFichier.value = '';
    if (!f) return;
    let texte = '';
    try { texte = await f.text(); } catch { erreur.textContent = T.fichierIllisible; return; }
    const r = partie.importerCode(texte);
    if (!r.ok) { erreur.textContent = /^EPAVE/.test(texte.trim()) ? r.erreur : T.fichierIllisible; return; }
    fermerFenetre?.();
    fermer();
    ecrans.message(T.fichierCharge);
    apresImport();
  });
  const bExporter = el('button', { class: 'bouton', type: 'button', 'data-id': 'fichier-export', title: T.fichierAide, onclick: () => {
    erreur.textContent = '';
    const f = partie.exporterFichier();
    if (!f) return;
    telecharger(f.nom, f.texte);
    ecrans.message(T.fichierOk);
  } }, T.fichierExporter);
  const bImporter = el('button', { class: 'bouton', type: 'button', 'data-id': 'fichier-importer', onclick: () => { erreur.textContent = ''; entreeFichier.click(); } }, T.fichierImporter);

  // Copies de secours : une petite fenêtre à part (la fenêtre Options tient dans l'écran).
  function restaurer(c, fermerListe, appliquer = (i) => partie.restaurerCopie(i)) {
    const date = dateCopie(c.le);
    ecrans.fenetre({
      titre: T.restaurerTitre,
      contenu: el('p', {}, T.restaurerTexte.replace('{date}', date)),
      actions: [
        { texte: T.annuler, principal: true },
        { texte: T.restaurerOui, action: (f) => {
          f();
          const r = appliquer(c.i);
          if (!r.ok) { erreur.textContent = r.erreur; return; }
          fermerListe();
          fermer();
          ecrans.message(T.restauree.replace('{date}', date));
          apresImport();
        } },
      ],
    });
  }
  // Une seule fenêtre « Fichier et copies » : fichier (export, import) et copies de secours.
  // Dans les Options, un seul bouton, dans la rangée des codes : la fenêtre garde sa hauteur.
  function ouvrirCopies() {
    const copies = partie.copies();
    const liste = el('ul', { class: 'copies-secours' });
    const avant = partie.copiesAvantMigration();
    const listeAvant = el('ul', { class: 'copies-secours' });
    const f = ecrans.fenetre({
      titre: T.fichierEtCopies, classe: 'fenetre-copies',
      contenu: el('div', { class: 'sauvegarde-blindee' },
        el('p', { class: 'texte-secondaire' }, T.fichierAide),
        el('div', { class: 'rangee' }, bExporter, bImporter, entreeFichier),
        erreur,
        el('h3', { class: 'copies-titre' }, T.copies),
        el('p', { class: 'texte-secondaire' }, T.copiesAide), liste,
        avant.length ? [el('h3', { class: 'copies-titre' }, T.avantMaj), el('p', { class: 'texte-secondaire' }, T.avantMajAide), listeAvant] : null),
      actions: [{ texte: T.fermer, principal: true }],
    });
    fermerFenetre = f;
    listeAvant.replaceChildren(...avant.map((c) => ligneCopie(c, (x) => restaurer(x, f, (i) => partie.restaurerAvantMigration(i)),
      c.lisible ? T.avantMajResume.replace('{de}', c.de).replace('{vers}', c.vers) : T.copieIllisible)));
    liste.replaceChildren(...(copies.length ? copies.map((c) => ligneCopie(c, (x) => restaurer(x, f))) : [el('li', { class: 'texte-secondaire' }, T.copiesAucune)]));
  }
  const n = partie.copies().length;
  // Sur la ligne du titre « Sauvegarde » (comme « Régler les touches ») : aucune hauteur en plus.
  return el('button', { class: 'bouton bouton-fichier', type: 'button', 'data-id': 'copies-secours', title: T.copiesAide, onclick: ouvrirCopies },
    svg(ICONES.archives, 'viewBox="0 0 24 24" class="icone"'), T.fichierEtCopiesBouton, el('span', { class: 'bouton-fichier-n' }, ` · ${n}`));
}

// Écran titre : la sauvegarde principale (et celle d'avant) ne se lit plus.
export function avertirPlusRecente() {
  return ecrans.fenetre({
    titre: T.plusRecenteTitre, contenu: [el('p', {}, T.plusRecenteTexte), el('p', { class: 'texte-secondaire' }, T.plusRecenteAide)], classe: 'fenetre-plus-recente',
    actions: [{ texte: T.illisiblePlusTard }, { texte: T.plusRecenteRecharger, principal: true, action: () => location.reload() }],
  });
}

export function proposerRestauration({ apresRestauration, options }) {
  const copies = partie.copies().filter((c) => c.lisible);
  const contenu = el('div', { class: 'restauration' },
    el('p', {}, T.illisibleTexte),
    copies.length
      ? el('ul', { class: 'copies-secours' }, copies.map((c) => ligneCopie(c, (x) => {
        const r = partie.restaurerCopie(x.i);
        if (!r.ok) return;
        fermer();
        ecrans.message(T.restauree.replace('{date}', dateCopie(x.le)));
        apresRestauration();
      })))
      : el('p', { class: 'texte-secondaire' }, T.illisibleSansCopie));
  const fermer = ecrans.fenetre({
    titre: T.illisibleTitre, contenu, classe: 'fenetre-restauration',
    actions: [{ texte: T.illisiblePlusTard }, { texte: T.illisibleOptions, principal: !copies.length, action: (f) => { f(); options(); } }],
  });
  // La copie la plus récente reçoit le focus : Entrée la restaure.
  document.querySelector('dialog.fenetre-restauration .copie-secours:not(.illisible) .bouton')?.focus();
  return fermer;
}
