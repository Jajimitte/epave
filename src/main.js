// Point d'entrée : crée les écrans, branche la sauvegarde et l'horloge, affiche le titre.

import './reglages.js';
import './audio.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { horloge } from './horloge.js';
import { duree } from './outils.js';
import { definirApresImport } from './options.js';
import { creerTitre } from './titre.js';
import { creerPhare } from './phare.js';
import { creerExpedition, nouvelleExpedition } from './expedition.js';
import { creerBilan } from './bilan.js';
import { nouvelleGraine } from './alea.js';
import { profondeurDepart } from './profondeur.js';
import { TEXTES } from '../data/textes.js';
import { HORLOGE } from '../data/regles.js';

const racine = document.getElementById('jeu');

const titre = creerTitre({
  commencer: () => { partie.nouvelle(); ecrans.afficher('phare'); },
  continuer: () => {
    const depuis = partie.derniereHeureEnregistree();
    partie.charger();
    if (!partie.etat) { titre.rafraichir(); return; }
    // Temps passé hors du jeu : prévient les abonnés (la future Baie d'expédition).
    horloge.rattraper(depuis, 'ouverture');
    // Une expédition en cours reprend dans sa galaxie, au même endroit.
    ecrans.afficher(partie.etat.expedition ? 'expedition' : 'phare');
  },
});
// Départ avec une nouvelle graine à chaque sortie, depuis la profondeur choisie à la
// Cartographie (E3 : 1 ou une balise posée). profondeur : pour les essais seulement.
function partir(graine = nouvelleGraine(), profondeur = null) {
  if (!partie.etat) return;
  if (!partie.etat.expedition) {
    const p = profondeur ?? profondeurDepart(partie.etat);
    partie.modifier((e) => { e.expeditions += 1; e.expedition = nouvelleExpedition(graine, p); });
    partie.sauverMaintenant();
  }
  ecrans.afficher('expedition');
}
const phare = creerPhare({
  partir: () => partir(),
  menu: () => { partie.sauverMaintenant(); ecrans.afficher('titre'); },
});
const expedition = creerExpedition({ terminer: (bilan) => ecrans.afficher('bilan', bilan) });
const bilan = creerBilan({ continuer: () => ecrans.afficher('phare') });

racine.append(titre.element, phare.element, expedition.element, bilan.element);
ecrans.enregistrer('titre', titre);
ecrans.enregistrer('phare', phare);
ecrans.enregistrer('expedition', expedition);
ecrans.enregistrer('bilan', bilan);

definirApresImport(() => ecrans.afficher(partie.etat?.expedition ? 'expedition' : 'phare'));

// Pour l'instant, seule une annonce discrète signale une longue absence.
horloge.surRattrapage((ms, raison) => {
  if (ms >= HORLOGE.absenceSignaleeMs && partie.etat) ecrans.message(`${TEXTES.general.absence} ${duree(ms)}.`);
  if (raison === 'retour') partie.programmer();
});

partie.surErreurEcriture(() => ecrans.message(TEXTES.general.sauvegardeImpossible, 5000));

ecrans.afficher('titre');
document.documentElement.classList.add('pret');
// Accès pour les essais automatiques (tests/e1.mjs, tests/e2.mjs).
window.EPAVE = { ecrans, partie, horloge, expedition, partir, pret: true };
