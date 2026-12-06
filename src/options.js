// Fenêtre Options : mode calme, taille du texte, qualité graphique, volume, commandes du clavier (écran
// Commandes, commandes.js), export et import de la sauvegarde.
// E2f : qualité Automatique (premier choix, le défaut) et bloc Diagnostic : carte graphique,
// accélération, qualité et palier, images par seconde et pire image de la dernière minute,
// temps de la carte graphique, résolution de rendu, version, navigateur ; « Copier le
// diagnostic » copie tout en texte simple. Avec ?mesure=1 dans l'adresse, un bouton mesure en
// plus le coût de chaque couche de la scène (pendant une exploration).
// ouvrirOptions({ apresImport }) : apresImport est appelé quand un code a été chargé.

import { el, texteVersion } from './outils.js';
import { ecrans } from './ecrans.js';
import { reglages } from './reglages.js';
import { partie } from './sauvegarde.js';
import { ouvrirCommandes } from './commandes.js';
import { TEXTES } from '../data/textes.js';
import { TAILLES_TEXTE } from '../data/regles.js';
import { QUALITES, QUALITE_AUTO, PALIERS } from '../data/rendu3d.js';
import { detecterRendu, lireAppareil, navigateur, texteDiagnostic, etatJeu } from './diagnostic.js';

const virgule = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
// « Haute · densité 1,5 · halo plein »
function textePalier(p) {
  const halo = T.halo[p.bloom || 'aucun'] || T.halo.aucun;
  return `${QUALITES[p.qualite]?.nom || p.qualite} · densité ${virgule(p.densite)} · ${halo}`;
}

// Lignes du diagnostic : [[nom, valeur], ...], et ce qu'il faut pour le texte copié.
function lignesDiagnostic() {
  const det = detecterRendu();
  const e = etatJeu() || {};
  const choix = reglages.valeurs.qualite;
  let qualite;
  if (e.palier) {
    qualite = textePalier(e.palier) + (e.modeAuto ? ` (Automatique, palier ${e.indice + 1} sur ${e.nbPaliers}${e.phase === 'calibrage' ? ', mesure en cours' : ''})` : ' (choisie à la main)');
  } else if (choix === QUALITE_AUTO) {
    const p = PALIERS.find((x) => x.id === lireAppareil().palier);
    qualite = p ? `Automatique : ${textePalier({ ...p, densite: Math.min(p.densite, window.devicePixelRatio || 1) })}` : `Automatique (${T.diagNonMesure.toLowerCase()})`;
  } else qualite = `${QUALITES[choix]?.nom || choix} (choisie à la main)`;
  const m = e.minute;
  const ips = m && m.secondes > 1 ? `${Math.round(m.ips)} en moyenne sur la dernière minute, pire image ${Math.round(m.pire)} ms` : T.diagNonMesure;
  const gpu = e.tempsGpu !== null && e.tempsGpu !== undefined ? `${virgule(e.tempsGpu)} ms par image` : e.chronoGpu === false ? T.diagGpuAbsent : T.diagNonMesure;
  const res = e.tailleRendu ? `${e.tailleRendu.l} × ${e.tailleRendu.h} pixels` : T.diagNonMesure;
  const v = window.EPAVE_VERSION;
  return {
    lignes: [
      [T.diagCarte, det.nom || T.diagInconnu],
      [T.diagAcceleration, !det.webgl ? T.diagInconnu : det.accelere ? T.diagOui : T.diagNon],
      [T.diagQualite, qualite],
      [T.diagIps, ips],
      [T.diagGpu, gpu],
      [T.diagResolution, res],
      [T.diagVersion, v ? `${texteVersion()} (${v.jeu})` : T.diagInconnu],
      [T.diagNavigateur, navigateur()],
    ],
    calibrage: e.calibrage || lireAppareil().calibrage || null,
    couches: e.couches ? e.couches.map((c) => ({ nom: T.couches[c.nom] || c.nom, texte: texteCouche(c) })) : null,
    mesurer: e.mesurerCouches,
  };
}
function texteCouche(c) {
  if (c.nom === 'aucune') return `${Math.round(c.ips)} i/s${c.gpu !== null ? `, GPU ${virgule(c.gpu)} ms` : ''}`;
  // Coût = temps par image qu'ajoute la couche (scène complète moins scène sans elle) ; sous
  // 0,5 ms (ou négatif : bruit de la mesure), « négligeable ».
  const un = (x) => virgule(Math.round(x * 10) / 10);
  const sans = `${Math.round(c.ips)} i/s sans`;
  const ms = c.gainMs >= 0.5 ? `${un(c.gainMs)} ms par image (${sans})` : `négligeable (${sans})`;
  if (c.gainGpu === null) return ms;
  return `${ms}, carte graphique ${c.gainGpu >= 0.05 ? `${un(c.gainGpu)} ms` : 'négligeable'}`;
}

const T = TEXTES.options;
let apresImportParDefaut = () => {};

export function definirApresImport(fn) { apresImportParDefaut = fn; }

export function ouvrirOptions({ apresImport = apresImportParDefaut } = {}) {
  const v = reglages.valeurs;

  // Mode calme : interrupteur.
  const interrupteur = el('button', {
    class: 'interrupteur', type: 'button', role: 'switch', id: 'opt-calme',
    'aria-checked': String(v.modeCalme), 'aria-describedby': 'opt-calme-aide', 'data-focus-fenetre': '',
    onclick: () => {
      const n = !reglages.valeurs.modeCalme;
      reglages.changer('modeCalme', n);
      interrupteur.setAttribute('aria-checked', String(n));
      etatCalme.textContent = n ? 'Activé' : 'Désactivé';
    },
  }, el('span', { class: 'interrupteur-piste', 'aria-hidden': 'true' }, el('span', { class: 'interrupteur-bouton' })));
  const etatCalme = el('span', { class: 'option-etat' }, v.modeCalme ? 'Activé' : 'Désactivé');

  // Compteur d'images par seconde (E2e) : interrupteur, éteint par défaut.
  const etatIps = el('span', { class: 'option-etat' }, v.ips ? 'Activé' : 'Désactivé');
  const interIps = el('button', {
    class: 'interrupteur', type: 'button', role: 'switch', id: 'opt-ips',
    'aria-checked': String(!!v.ips), 'aria-label': `${T.ips}. ${T.ipsAide}`,
    onclick: () => {
      const n = !reglages.valeurs.ips;
      reglages.changer('ips', n);
      interIps.setAttribute('aria-checked', String(n));
      etatIps.textContent = n ? 'Activé' : 'Désactivé';
    },
  }, el('span', { class: 'interrupteur-piste', 'aria-hidden': 'true' }, el('span', { class: 'interrupteur-bouton' })));

  // Taille du texte : groupe de choix.
  const tailles = el('div', { class: 'choix-groupe', role: 'radiogroup', 'aria-labelledby': 'opt-taille' },
    TAILLES_TEXTE.map((t) => el('button', {
      class: 'choix', type: 'button', role: 'radio', 'aria-checked': String(v.tailleTexte === t.id),
      'data-id': t.id,
      onclick: (e) => {
        reglages.changer('tailleTexte', t.id);
        for (const b of tailles.children) b.setAttribute('aria-checked', String(b.dataset.id === t.id));
        e.currentTarget.focus();
      },
    }, t.nom)));
  tailles.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const liste = [...tailles.children];
    const i = liste.indexOf(document.activeElement);
    const n = liste[(i + (e.key === 'ArrowRight' ? 1 : liste.length - 1)) % liste.length];
    n.click();
  });

  // Qualité graphique : groupe de choix (résolution, halo lumineux, rochers, particules).
  const qualites = el('div', { class: 'choix-groupe', role: 'radiogroup', 'aria-labelledby': 'opt-qualite', 'aria-describedby': 'opt-qualite-aide' },
    [[QUALITE_AUTO, { nom: T.auto }], ...Object.entries(QUALITES)].map(([id, q]) => el('button', {
      class: 'choix', type: 'button', role: 'radio', 'aria-checked': String(v.qualite === id),
      'data-id': id,
      onclick: (e) => {
        reglages.changer('qualite', id);
        for (const b of qualites.children) b.setAttribute('aria-checked', String(b.dataset.id === id));
        e.currentTarget.focus();
      },
    }, q.nom)));
  for (const groupe of [qualites]) groupe.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const liste = [...groupe.children];
    const i = liste.indexOf(document.activeElement);
    liste[(i + (e.key === 'ArrowRight' ? 1 : liste.length - 1)) % liste.length].click();
  });

  // Volume.
  const valeurVolume = el('output', { class: 'option-etat', for: 'opt-volume' }, `${v.volume} %`);
  const curseur = el('input', {
    type: 'range', id: 'opt-volume', min: 0, max: 100, step: 5, value: v.volume, class: 'curseur',
    'aria-describedby': 'opt-volume-aide',
    oninput: (e) => {
      const n = Number(e.target.value);
      valeurVolume.textContent = `${n} %`;
      e.target.style.setProperty('--rempli', `${n}%`);
      reglages.changer('volume', n);
    },
  });
  curseur.style.setProperty('--rempli', `${v.volume}%`);

  // Sauvegarde : export / import.
  const zoneCode = el('div', { class: 'zone-code' });
  const bExport = el('button', { class: 'bouton', type: 'button', onclick: () => afficherExport() }, T.exporter);
  const bImport = el('button', { class: 'bouton', type: 'button', onclick: () => afficherImport() }, T.importer);

  function afficherExport() {
    zoneCode.replaceChildren();
    const code = partie.exporterCode();
    if (!code) { zoneCode.append(el('p', { class: 'texte-secondaire' }, T.aucunePartie)); return; }
    const champ = el('textarea', { class: 'champ-code', readonly: true, rows: 3, 'aria-label': 'Code de sauvegarde', spellcheck: 'false' });
    champ.value = code;
    const bCopier = el('button', { class: 'bouton bouton-principal', type: 'button', onclick: async () => {
      champ.select();
      try { await navigator.clipboard.writeText(code); } catch { document.execCommand?.('copy'); }
      ecrans.message(T.copie);
    } }, T.copier);
    zoneCode.append(champ, el('div', { class: 'rangee' }, bCopier));
    champ.focus();
    champ.select();
  }

  function afficherImport() {
    zoneCode.replaceChildren();
    const champ = el('textarea', { class: 'champ-code', rows: 3, placeholder: T.collerIci, 'aria-label': T.collerIci, spellcheck: 'false' });
    const erreur = el('p', { class: 'texte-alerte', role: 'alert' });
    const bCharger = el('button', { class: 'bouton bouton-principal', type: 'button', onclick: () => {
      const r = partie.importerCode(champ.value);
      if (!r.ok) { erreur.textContent = r.erreur; champ.focus(); return; }
      fermer();
      ecrans.message(T.importOk);
      apresImport();
    } }, T.charger);
    zoneCode.append(champ, erreur, el('div', { class: 'rangee' }, bCharger));
    champ.focus();
  }

  const contenu = el('div', { class: 'options' },
    el('div', { class: 'option' },
      el('div', { class: 'option-tete' },
        el('label', { for: 'opt-calme', class: 'option-nom' }, T.modeCalme),
        el('div', { class: 'option-commande' }, etatCalme, interrupteur)),
      el('p', { id: 'opt-calme-aide', class: 'option-aide' }, T.modeCalmeAide)),
    el('div', { class: 'option' },
      el('div', { class: 'option-nom', id: 'opt-taille' }, T.tailleTexte),
      tailles),
    el('div', { class: 'option' },
      el('div', { class: 'option-nom', id: 'opt-qualite' }, T.qualite),
      qualites,
      el('p', { id: 'opt-qualite-aide', class: 'option-aide' }, T.qualiteAide),
      // Compteur d'images par seconde (E2e), rangé avec la qualité graphique.
      el('div', { class: 'option-tete option-sous' },
        el('label', { for: 'opt-ips', class: 'option-sous-nom', title: T.ipsAide }, T.ips),
        el('div', { class: 'option-commande' }, etatIps, interIps))),
    el('div', { class: 'option' },
      el('div', { class: 'option-tete' },
        el('label', { for: 'opt-volume', class: 'option-nom' }, T.volume), valeurVolume),
      curseur,
      el('p', { id: 'opt-volume-aide', class: 'option-aide' }, T.volumeAide)),
    el('div', { class: 'option' },
      el('div', { class: 'option-tete' },
        el('div', { class: 'option-nom' }, T.commandes),
        el('button', { class: 'bouton', type: 'button', onclick: () => ouvrirCommandes() }, T.commandesBouton)),
      el('p', { class: 'option-aide option-commandes-aide' }, T.commandesAide)),
    el('div', { class: 'option' },
      el('div', { class: 'option-nom' }, T.sauvegarde),
      el('p', { class: 'option-aide' }, T.sauvegardeAide),
      el('div', { class: 'rangee' }, bExport, bImport),
      zoneCode),
    el('p', { class: 'options-version' }, texteVersion() ? T.version.replace('{v}', texteVersion()) : ''));

  // Diagnostic (E2f) : dans l'en-tête, à côté de la croix, pour ne rien faire défiler.
  const bDiagnostic = el('button', { class: 'bouton bouton-diagnostic', type: 'button', onclick: () => ouvrirDiagnostic({ apresImport }) }, T.diagnostic);
  const fermer = ecrans.fenetre({ titre: T.titre, contenu, classe: 'fenetre-options', entete: bDiagnostic });
  return fermer;
}

// Fenêtre Diagnostic (E2f), ouverte depuis les Options.
export function ouvrirDiagnostic({ apresImport = apresImportParDefaut } = {}) {
  // Diagnostic (E2f).
  const diag = el('dl', { class: 'diagnostic' });
  const zoneCouches = el('div', { class: 'diagnostic-couches' });
  const modeMesure = /[?&]mesure=1\b/.test(location.search);
  function remplirDiagnostic() {
    const d = lignesDiagnostic();
    diag.replaceChildren(...d.lignes.flatMap(([n, v]) => [el('dt', {}, n), el('dd', {}, v)]));
    zoneCouches.replaceChildren();
    if (d.couches) {
      zoneCouches.append(el('p', { class: 'option-sous-nom' }, T.diagCouches),
        el('ul', { class: 'diagnostic-liste' }, d.couches.map((c) => el('li', {}, `${c.nom} : ${c.texte}`))));
    }
    if (modeMesure && !d.mesurer) zoneCouches.append(el('p', { class: 'option-aide' }, T.diagMesureHors));
    return d;
  }
  // Mesure par couche (?mesure=1, en exploration) : bouton à côté de Copier ; la mesure se
  // fait fenêtre fermée (la scène doit tourner seule à l'écran).
  async function mesurer(d) {
    fermer();
    document.querySelector('dialog.fenetre-options')?.close();
    await d.mesurer({});
    ouvrirDiagnostic({ apresImport });
  }
  async function copier() {
    const texte = texteDiagnostic(remplirDiagnostic());
    let ok = false;
    try { await navigator.clipboard.writeText(texte); ok = true; } catch { ok = false; }
    if (!ok) {
      // Sans accès au presse-papiers : copie par une zone de texte temporaire.
      const z = el('textarea', { class: 'champ-code', readonly: true, rows: 2, 'aria-hidden': 'true' });
      z.value = texte;
      contenu.append(z);
      z.select();
      try { document.execCommand('copy'); } catch { /* rien de plus à tenter */ }
      z.remove();
    }
    ecrans.message(T.diagCopie);
  }

  const contenu = el('div', { class: 'diagnostic-bloc' },
    el('p', { class: 'option-aide' }, T.diagnosticAide), diag, zoneCouches);
  const d0 = remplirDiagnostic();
  const actions = [{ texte: T.diagCopier, principal: true, action: () => copier() }];
  if (modeMesure && d0.mesurer) actions.unshift({ texte: T.diagMesurer, action: () => mesurer(d0) });
  const fermer = ecrans.fenetre({ titre: T.diagnostic, contenu, classe: 'fenetre-diagnostic', actions });
  return fermer;
}
