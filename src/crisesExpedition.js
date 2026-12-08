// Crises de campagne en expédition (étape E10) : déclenchement, quête de remède, suivi dans
// la console. expedition.js crée cet objet et l'appelle à quelques moments précis ; tout le
// reste (logique, écran) vit dans src/crises.js et src/crisesEcran.js.
//
// const c = creerCrisesExpedition(hote) ; hote (expedition.js) :
//   galaxie(), expedition(), vaisseau() ({ x, y }), etatPoi(i), nidDetruit(i),
//   identifier(genre, i) (point ou sortie identifié et brouillard levé autour : cible visible),
//   couperDistorsion(), journal(texte, genre), annoncer(titre, texte, ms, danger),
//   fenetreOuverte().
// - c.element : encart de suivi (sous la contamination) ; un clic ouvre l'écran de crise.
// - c.arrivee() : après le chargement d'une galaxie (départ, saut, reprise) : retour d'une
//   crise après une attente, déclenchement (profondeur), cible de la quête marquée.
// - c.maj(dt) : chaque image où le jeu avance (une vérification par seconde : contamination,
//   temps de jeu) ; ouvre l'écran de crise dès qu'aucune fenêtre n'est ouverte.
// - c.ouvert(p) : panneau d'un point d'intérêt ouvert (quête 'objet' et 'galaxie' : la cible
//   atteinte guérit la crise) ; c.nidDetruit(p) (quête 'nid') ; c.visite(p) (épaves comptées).
// - c.cible : { genre, i, x, y } de la quête dans cette galaxie, ou null (minicarte).
// - c.bloque(action) : texte si la crise bloque cette action ('saut', 'distorsion').
// - c.facteurContamination : multiplicateur de la montée de la contamination (modificateurs,
//   clé contamination), relu une fois par seconde.

import { partie } from './sauvegarde.js';
import { criseActive, candidate, verifier, choisirCible, guerir, compterEpave, objectif, bloque, definition } from './crises.js';
import { ouvrirCrise, ouvrirFinCrise, creerSuiviCrise, listeRessources, textePertes } from './crisesEcran.js';
import { modificateurs } from './modificateurs.js';
import { TEXTES_CRISES as T } from '../data/crises.js';

export function creerCrisesExpedition(hote) {
  const suivi = creerSuiviCrise('suivi-crise-exp');
  let cible = null, t = 0, aOuvrir = false, fin = null, facteur = 1;
  // Contamination (modificateurs, toutes sources) : relue une fois par seconde, pas à chaque image.
  const majFacteur = () => { facteur = Math.max(0, 1 + (modificateurs(partie.etat).contamination || 0) / 100); };
  suivi.definirOuverture(() => { if (!hote.fenetreOuverte()) ouvrir(); });

  function ouvrir() {
    ouvrirCrise({ enExpedition: true, apres: apresChoix });
  }

  function apresChoix(choix, r) {
    const c = criseActive(partie.etat);
    if (choix === 'remede') marquer();
    else if (choix === 'attente' && c) {
      cible = null;
      hote.journal(T.journalAttente.replace('{nom}', c.def.nom).replace('{duree}', c.def.attente.expeditions <= 1 ? T.expeditionsUne : T.expeditionsN.replace('{n}', c.def.attente.expeditions)), 'info');
    } else if (choix === 'sacrifice') {
      cible = null;
      const def = definition(partie.etat.crise.resolues.at(-1)?.id);
      hote.journal(T.sacrificeFait.replace('{liste}', textePertes(r.pertes)), 'alerte');
      if (def) { hote.journal(T.journalGuerie.replace('{nom}', def.nom), 'gain'); ouvrirFinCrise(def, 'sacrifice', r.pertes); }
    }
    suivi.maj();
  }

  function declencher() {
    const g = hote.galaxie(), ex = hote.expedition();
    if (!g || !ex) return;
    const ctx = { enExpedition: true, contamination: ex.contamination, profondeur: g.profondeur };
    if (!candidate(partie.etat, ctx)) return; // rien à écrire : pas de partie.modifier
    let def = null;
    partie.modifier((e) => { def = verifier(e, ctx); });
    if (!def) return;
    partie.sauverMaintenant();
    if (def.gene.bloque?.distorsion) hote.couperDistorsion();
    hote.annoncer(T.declenchee.replace('{nom}', def.nom), `${def.accroche} ${def.gene.resume}`, 6000, true);
    aOuvrir = true;
    suivi.maj();
  }

  // Cible de la quête dans cette galaxie (point ou sortie marqué sur la minicarte).
  function marquer() {
    cible = null;
    const g = hote.galaxie(), c = criseActive(partie.etat);
    if (!g || !c || c.statut !== 'quete') return;
    const v = hote.vaisseau();
    let res = null;
    partie.modifier((e) => { res = choisirCible(e, g, { x: v.x, y: v.y, etatPoi: hote.etatPoi, nidDetruit: hote.nidDetruit }); });
    if (!res) { hote.journal(T.queteSansCible, 'alerte'); return; }
    cible = res;
    hote.identifier(res.genre, res.i);
    hote.journal(T.journalQuete.replace('{objectif}', objectif(partie.etat)), 'alerte');
    hote.journal(T.journalMarque, 'info');
  }

  function reussir() {
    let def = null;
    partie.modifier((e) => { def = guerir(e); });
    if (!def) return;
    partie.sauverMaintenant();
    cible = null;
    hote.journal(T.objetTrouve, 'gain');
    hote.journal(T.journalGuerie.replace('{nom}', def.nom), 'gain');
    hote.journal(listeRessources(def.remede.recompense), 'gain');
    fin = def; // l'écran de fin attend que le panneau du point soit fermé
    suivi.maj();
  }

  return {
    element: suivi.element,
    get cible() { return cible; },
    get facteurContamination() { return facteur; },
    bloque: (action) => bloque(action, partie.etat),

    arrivee() {
      cible = null;
      const c = criseActive(partie.etat);
      if (c?.statut === 'revenue' && !c.a.revenue) {
        partie.modifier((e) => { if (e.crise?.active) e.crise.active.revenue = true; });
        hote.annoncer(T.journalRevient.replace('{nom}', c.def.nom), c.def.gene.resume, 5000, true);
        aOuvrir = true;
      } else if (c && !c.a.vue) aOuvrir = true;
      if (!c) declencher();
      marquer();
      majFacteur();
      suivi.maj();
    },

    maj(dt) {
      t += dt;
      if (t < 1) return;
      t = 0;
      if (!criseActive(partie.etat)) declencher();
      majFacteur();
      if (hote.fenetreOuverte()) return;
      if (fin) { const d = fin; fin = null; ouvrirFinCrise(d, 'remede'); return; }
      if (aOuvrir) { aOuvrir = false; ouvrir(); }
      suivi.maj();
    },

    ouvert(p) {
      if (!cible || cible.genre !== 'poi' || cible.i !== p.i) return;
      const c = criseActive(partie.etat);
      if (c?.statut === 'quete' && c.def.remede.quete.type !== 'nid') reussir();
    },

    nidDetruit(p) {
      if (!cible || cible.genre !== 'poi' || cible.i !== p.i) return;
      const c = criseActive(partie.etat);
      if (c?.statut === 'quete' && c.def.remede.quete.type === 'nid') reussir();
    },

    visite(p) {
      if (p.type === 'epave') partie.modifier((e) => compterEpave(e));
    },
  };
}
