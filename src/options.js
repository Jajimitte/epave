// Fenêtre Options : tir automatique sur les ennemis (E4, remplace le mode calme), taille du texte, compteur d'images par seconde, son (E12 : coupure, volumes de la musique et des effets), commandes du clavier (écran
// Commandes, commandes.js), export et import de la sauvegarde.
// ouvrirOptions({ apresImport }) : apresImport est appelé quand un code a été chargé.

import { el, texteVersion } from './outils.js';
import { ecrans } from './ecrans.js';
import { TEXTES_VISIERE } from '../data/visiere.js';
import { vueChoisie, visiereIndisponible } from './ecranAbordage.js';
import { reglages } from './reglages.js';
import { partie } from './sauvegarde.js';
import { ouvrirCommandes } from './commandes.js';
import { audio } from './audio.js';
import { entree } from './entree.js';
import { renduLogiciel, nomCarte } from './fluidite.js';
import { TEXTES } from '../data/textes.js';
import { TAILLES_TEXTE } from '../data/regles.js';
import { TEXTES_COMBAT } from '../data/textesCombat.js';
import { creerSauvegardeOptions } from './sauvegardeOptions.js'; // EC : fichier, copies de secours

const T = TEXTES.options;
let apresImportParDefaut = () => {};

export function definirApresImport(fn) { apresImportParDefaut = fn; }

// E2e.2 : sous la version, ce qui dessine la 3D (diagnostic de fluidité).
function texteRendu() {
  const l = renduLogiciel();
  return l === null ? '' : l ? T.renduLogiciel : T.renduCarte.replace('{nom}', nomCarte() || T.renduInconnue);
}

export function ouvrirOptions({ apresImport = apresImportParDefaut } = {}) {
  const v = reglages.valeurs;

  // Tir automatique sur les ennemis (E4) : interrupteur, activé par défaut.
  const interrupteur = el('button', {
    class: 'interrupteur', type: 'button', role: 'switch', id: 'opt-tir-auto',
    'aria-checked': String(v.tirAuto !== false), 'aria-describedby': 'opt-tir-auto-aide', 'data-focus-fenetre': '',
    onclick: () => {
      const n = reglages.valeurs.tirAuto === false;
      reglages.changer('tirAuto', n);
      interrupteur.setAttribute('aria-checked', String(n));
      etatTirAuto.textContent = n ? 'Activé' : 'Désactivé';
    },
  }, el('span', { class: 'interrupteur-piste', 'aria-hidden': 'true' }, el('span', { class: 'interrupteur-bouton' })));
  const etatTirAuto = el('span', { class: 'option-etat' }, v.tirAuto !== false ? 'Activé' : 'Désactivé');

  // Compteur d'images par seconde (E2e) : interrupteur, éteint par défaut.
  const etatIps = el('span', { class: 'option-etat' }, v.ips ? 'Activé' : 'Désactivé');
  const interIps = el('button', {
    class: 'interrupteur', type: 'button', role: 'switch', id: 'opt-ips',
    'aria-checked': String(!!v.ips), 'aria-describedby': 'opt-ips-aide',
    onclick: () => {
      const n = !reglages.valeurs.ips;
      reglages.changer('ips', n);
      interIps.setAttribute('aria-checked', String(n));
      etatIps.textContent = n ? 'Activé' : 'Désactivé';
    },
  }, el('span', { class: 'interrupteur-piste', 'aria-hidden': 'true' }, el('span', { class: 'interrupteur-bouton' })));

  // Vue des épaves : visière (3D) ou en coupe ; prend effet au prochain abordage.
  const etatVue = el('span', { class: 'option-etat' }, vueChoisie() === 'visiere' ? 'Activé' : 'Désactivé');
  const interVue = el('button', {
    class: 'interrupteur', type: 'button', role: 'switch', id: 'opt-visiere',
    'aria-checked': String(vueChoisie() === 'visiere'), 'aria-describedby': 'opt-visiere-aide',
    onclick: () => {
      const n = vueChoisie() !== 'visiere';
      reglages.changer('vueEpave', n ? 'visiere' : 'coupe');
      interVue.setAttribute('aria-checked', String(n));
      etatVue.textContent = n ? 'Activé' : 'Désactivé';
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

  // Combat dans les épaves : un bouton qui passe d'une manière à l'autre ; pris à la prochaine épave.
  const nomCombat = () => TEXTES_VISIERE.combats.find(([id]) => id === reglages.valeurs.combatEpave)[1];
  const bCombat = el('button', { class: 'bouton', type: 'button', id: 'opt-combat', title: TEXTES_VISIERE.optionCombatAide, onclick: () => {
    const l = TEXTES_VISIERE.combats, n = l.findIndex(([id]) => id === reglages.valeurs.combatEpave); reglages.changer('combatEpave', l[(n + 1) % l.length][0]); bCombat.textContent = nomCombat();
  } }, nomCombat());

  // Son (E12) : interrupteur (coupure rapide, aussi à la touche Couper le son), volume de la
  // musique et volume des effets, réglés séparément.
  const ligneVolume = (id, nom, cle) => {
    const valeur = el('output', { class: 'option-etat', for: id }, `${v[cle]} %`);
    const c = el('input', {
      type: 'range', id, min: 0, max: 100, step: 5, value: v[cle], class: 'curseur',
      'aria-describedby': 'opt-son-aide',
      oninput: (e) => {
        const n = Number(e.target.value);
        valeur.textContent = `${n} %`;
        e.target.style.setProperty('--rempli', `${n}%`);
        reglages.changer(cle, n);
      },
    });
    c.style.setProperty('--rempli', `${v[cle]}%`);
    return el('div', { class: 'son-ligne' }, el('label', { for: id, class: 'son-nom' }, nom), c, valeur);
  };
  const etatSon = el('span', { class: 'option-etat' }, v.muet ? T.sonCoupe.replace('.', '') : 'Activé');
  const interSon = el('button', {
    class: 'interrupteur', type: 'button', role: 'switch', id: 'opt-son',
    'aria-checked': String(!v.muet), 'aria-describedby': 'opt-son-aide',
    onclick: () => audio.basculerSon(),
  }, el('span', { class: 'interrupteur-piste', 'aria-hidden': 'true' }, el('span', { class: 'interrupteur-bouton' })));
  const suivreSon = reglages.surChangement((cle) => {
    if (!interSon.isConnected) { suivreSon(); return; }
    if (cle !== 'muet') return;
    interSon.setAttribute('aria-checked', String(!reglages.valeurs.muet));
    etatSon.textContent = reglages.valeurs.muet ? T.sonCoupe.replace('.', '') : 'Activé';
  });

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
        el('label', { for: 'opt-tir-auto', class: 'option-nom' }, TEXTES_COMBAT.optionTirAuto),
        el('div', { class: 'option-commande' }, etatTirAuto, interrupteur)),
      el('p', { id: 'opt-tir-auto-aide', class: 'option-aide' }, TEXTES_COMBAT.optionTirAutoAide)),
    el('div', { class: 'option' },
      el('div', { class: 'option-nom', id: 'opt-taille' }, T.tailleTexte),
      tailles),
    // Compteur d'images par seconde (E2e). E2e.1 : une seule qualité graphique, plus de choix.
    // Vue des épaves (VV) dans le même bloc : la grille des Options (css/son.css) compte les blocs.
    el('div', { class: 'option' },
      ...(renduLogiciel() === false && !visiereIndisponible() ? [] : [ // avec une carte graphique, tout est à la première personne : rien à choisir
      el('div', { class: 'option-tete' },
        el('label', { for: 'opt-visiere', class: 'option-nom' }, TEXTES_VISIERE.optionNom),
        el('div', { class: 'option-commande' }, etatVue, interVue)),
      el('p', { id: 'opt-visiere-aide', class: 'option-aide' }, visiereIndisponible() ? TEXTES_VISIERE.optionPanne : TEXTES_VISIERE.optionAide)]),
      el('div', { class: 'option-tete' },
        el('label', { for: 'opt-ips', class: 'option-nom' }, T.ips),
        el('div', { class: 'option-commande' }, etatIps, interIps)),
      el('p', { id: 'opt-ips-aide', class: 'option-aide' }, T.ipsAide)),
    el('div', { class: 'option option-son' },
      el('div', { class: 'option-tete' },
        el('label', { for: 'opt-son', class: 'option-nom' }, T.son),
        el('div', { class: 'option-commande' }, etatSon, interSon)),
      ligneVolume('opt-general', T.general, 'volumeGeneral'), // ES
      ligneVolume('opt-volume', T.musique, 'volume'),
      ligneVolume('opt-effets', T.effets, 'volumeEffets'),
      ligneVolume('opt-ambiance', T.ambiance, 'volumeAmbiance'), // ES
      ligneVolume('opt-interface', T.interface, 'volumeInterface'), // ES
      el('p', { id: 'opt-son-aide', class: 'option-aide' }, T.sonAide.replace('{t}', entree.nomTouche('son') || 'N')),
      // Dans le même bloc, pour la place : la grille compte les blocs.
      el('div', { class: 'option-tete option-combat' }, el('label', { for: 'opt-combat', class: 'option-nom' }, TEXTES_VISIERE.optionCombat), bCombat)),
    el('div', { class: 'option' },
      el('div', { class: 'option-tete' },
        el('div', { class: 'option-nom' }, T.commandes),
        el('button', { class: 'bouton', type: 'button', onclick: () => ouvrirCommandes() }, T.commandesBouton)),
      el('p', { class: 'option-aide option-commandes-aide' }, T.commandesAide),
      el('p', { class: 'option-aide option-credits' }, T.credits, ' ', el('a', { href: T.creditsLien, target: '_blank', rel: 'noopener' }, T.creditsLienNom), T.creditsSuite)),
    el('div', { class: 'option' },
      el('div', { class: 'option-tete' },
        el('div', { class: 'option-nom' }, T.sauvegarde),
        creerSauvegardeOptions({ fermer: () => fermer(), apresImport: () => apresImport() })), // EC : fichier, copies de secours
      el('p', { class: 'option-aide' }, T.sauvegardeAide),
      el('div', { class: 'rangee' }, bExport, bImport),
      zoneCode),
    texteVersion() ? el('p', { class: 'options-version' }, T.version.replace('{v}', texteVersion()) + texteRendu()) : null);

  const fermer = ecrans.fenetre({ titre: T.titre, contenu, classe: 'fenetre-options' });
  return fermer;
}
