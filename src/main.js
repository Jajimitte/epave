// Point d'entrée : crée les écrans, branche la sauvegarde et l'horloge, affiche le titre.

import './reglages.js';
import { audio } from './audio.js';
import { musique } from './musique.js';
import { sons } from './sons.js'; // ES : bruitages
import { brancherSons } from './sonsJeu.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { horloge } from './horloge.js';
import { duree } from './outils.js';
import { definirApresImport } from './options.js';
import { creerTitre } from './titre.js';
import { creerPhare } from './phare.js';
import { creerExpedition, nouvelleExpedition } from './expedition.js';
import { creerBilan } from './bilan.js';
import { creerChantier } from './chantier.js';
import { creerPreparation } from './preparation.js';
import { creerEcranAbordage } from './ecranAbordage.js';
import { creerAtelier } from './atelier.js';
import { creerBaie, baieEssais } from './baie.js';
import { garderModule } from './crisesEcran.js';
import { profondeurDepart } from './profondeur.js';
import { lieuDepart } from './secteurs.js'; // EC
import { TEXTES } from '../data/textes.js';
import { HORLOGE } from '../data/regles.js';

const racine = document.getElementById('jeu');

const titre = creerTitre({
  commencer: () => { partie.nouvelle(); ecrans.afficher('phare'); },
  continuer: () => {
    const depuis = partie.derniereHeureEnregistree();
    partie.charger();
    if (!partie.etat) { titre.rafraichir(); return; }
    // Temps passé hors du jeu : prévient les abonnés (la Baie d'expédition règle les retours, E7b).
    horloge.rattraper(depuis, 'ouverture');
    // Une expédition en cours reprend dans sa galaxie, au même endroit.
    ecrans.afficher(partie.etat.expedition ? 'expedition' : 'phare');
  },
});
// EC : départ depuis la galaxie du secteur choisie à la Cartographie (sa graine est fixe).
// graine et profondeur : pour les essais seulement (une galaxie tirée au hasard, comme avant EC).
function partir(graine = null, profondeur = null) {
  if (!partie.etat) return;
  if (!partie.etat.expedition) {
    const l = lieuDepart(partie.etat);
    const gr = graine ?? l.graine;
    const p = graine === null ? l.profondeur : profondeur ?? profondeurDepart(partie.etat);
    partie.modifier((e) => {
      e.expeditions += 1;
      e.expedition = nouvelleExpedition(gr, p);
    });
    partie.sauverMaintenant();
  }
  ecrans.afficher('expedition');
}
// E7a : le bouton de départ passe par « Préparer l'expédition » (sauf expédition en cours).
const phare = creerPhare({
  partir: () => ecrans.afficher(partie.etat?.expedition ? 'expedition' : 'preparation'),
  chantier: () => ecrans.afficher('chantier'),
  atelier: () => ecrans.afficher('atelier'), // E8
  baie: () => ecrans.afficher('baie'), // E7b
  menu: () => { partie.sauverMaintenant(); ecrans.afficher('titre'); },
});
// EC : une copie de secours à chaque retour à la base (les trois dernières sont gardées).
const expedition = creerExpedition({ terminer: (bilan) => { partie.copieDeSecours(); ecrans.afficher('bilan', bilan); } });
const bilan = creerBilan({ continuer: () => ecrans.afficher('phare') });
const chantier = creerChantier({ retour: () => ecrans.afficher('phare') });
const atelier = creerAtelier({ retour: () => ecrans.afficher('phare') });
const baie = creerBaie({ retour: () => ecrans.afficher('phare') }); // E7b
const preparation = creerPreparation({
  partir: () => partir(),
  retour: () => ecrans.afficher('phare'),
  chantier: () => { if (!garderModule('chantier')) ecrans.afficher('chantier', 'armement'); }, // E10 : l'IA parasite peut tenir le Chantier
});

// E5 : abordage d'une épave ; retour au vaisseau dans la galaxie.
const abordage = creerEcranAbordage({ retour: () => ecrans.afficher(partie.etat?.expedition ? 'expedition' : 'phare'), barre: () => expedition.barre });
racine.append(titre.element, phare.element, expedition.element, bilan.element, chantier.element, preparation.element, atelier.element, abordage.element, baie.element);
musique.brancher({ expedition, abordage }); // E12 : la musique suit l'expédition et l'abordage
brancherSons({ expedition, abordage }); // ES : bruitages et ambiances
ecrans.enregistrer('abordage', abordage);
ecrans.enregistrer('titre', titre);
ecrans.enregistrer('phare', phare);
ecrans.enregistrer('expedition', expedition);
ecrans.enregistrer('bilan', bilan);
ecrans.enregistrer('chantier', chantier);
ecrans.enregistrer('preparation', preparation);
ecrans.enregistrer('atelier', atelier);
ecrans.enregistrer('baie', baie);

definirApresImport(() => ecrans.afficher(partie.etat?.expedition ? 'expedition' : 'phare'));

// Pour l'instant, seule une annonce discrète signale une longue absence.
horloge.surRattrapage((ms, raison) => {
  if (ms >= HORLOGE.absenceSignaleeMs && partie.etat) ecrans.message(`${TEXTES.general.absence} ${duree(ms)}.`);
  if (raison === 'retour') partie.programmer();
});

partie.surErreurEcriture((e) => ecrans.refus(e?.plusRecente ? e.message : TEXTES.general.sauvegardeImpossible, 5000));

ecrans.afficher('titre');
document.documentElement.classList.add('pret');
// Accès pour les essais automatiques (tests/e1.mjs, tests/e2.mjs).
window.EPAVE = { ecrans, partie, horloge, expedition, abordage, baie: baieEssais, partir, audio, musique, sons, pret: true };

// Le navigateur garde ses gestes pour lui : ni sélection (Ctrl+A compris), ni image traînée, ni menu du clic droit en jeu.
const saisie = (e) => e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]');
for (const type of ['selectstart', 'dragstart']) document.addEventListener(type, (e) => { if (!saisie(e)) e.preventDefault(); });
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !saisie(e)) e.preventDefault(); });
