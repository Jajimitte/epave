// Le chapitre en expédition (étape EC) : objectifs et indices de la galaxie, sorties du
// secteur verrouillées, gardien abattu. expedition.js crée cet objet et l'appelle à quelques
// moments précis (comme crisesExpedition.js) ; la logique est dans src/secteurs.js.
//
// const c = creerChapitreExpedition(hote) ; hote (expedition.js) :
//   galaxie(), expedition(), vaisseau() ({ x, y }), etatPoi(i), identifier(genre, i),
//   journal(texte, genre), annoncer(titre, texte, ms, danger), fenetreOuverte(), api (celle
//   des panneaux : ajouterCargaison, changerContamination, marquerVisite, aborder, etatEpave,
//   attaquerNid, etatNid, capaciteSoute), nomTouche(action).
// - c.lieu : le lieu du secteur (src/secteurs.js) de la galaxie, ou null (galaxie d'avant EC).
// - c.arrivee() : après le chargement d'une galaxie (départ, saut, reprise, retour d'une
//   épave) : galaxie visitée, épaves clés fouillées comptées, repère « Indice ».
// - c.annoncerArrivee() -> true si l'annonce d'arrivée est celle du secteur.
// - c.ouvrir(p) -> true si le panneau du point est celui d'un objectif (signal, survivant,
//   débris, épave clé, nid marqué) ; le nid-mère garde le panneau du boss.
// - c.nidDetruit(p), c.bossVaincu(b) -> null | { titre, texte } (gardien du secteur abattu :
//   texte de la victoire).
// - c.verrou(sortie) -> texte si la sortie est verrouillée (gardien inconnu, secret inconnu,
//   secteur fermé), sinon null ; c.nomDestination(sortie) -> nom affiché (« Galaxie inconnue »).
// - c.cible : point d'intérêt de l'objectif le plus proche pas encore fait (repère « Indice »).
// - c.meta() : ligne sous le nom de la galaxie (« Cendres · Petite · Gravité lourde »).

import { el, svg } from './outils.js';
import { partie } from './sauvegarde.js';
import { panneau, entete, vignette, boutons } from './panneaux.js';
import { creerSprites } from './dessins.js';
import { ICONES } from './icones.js';
import { survivantDeObjectif, planDeObjectif } from './phareVivant.js'; // Vie de la base
import { TEXTES_PHARE_VIVANT as TPV } from '../data/phareVivant.js';
import { lieuParGraine, lieu, secteur, objectif, visiter, completer, liberer, verrouSortie, secretConnu, recompense, indices, gardienBattu } from './secteurs.js';
import { RESSOURCES } from '../data/ressources.js';
import { debloquerModele, ficheModele } from './flotte.js';
import { TYPES_POI } from '../data/galaxies.js';
import { CHAPITRES } from '../data/secteurs.js';
import { TEXTES_SECTEURS } from '../data/textesSecteurs.js';

const T = TEXTES_SECTEURS.expedition;
const TO = TEXTES_SECTEURS.objectifs;
const nomRes = (id) => RESSOURCES.find((r) => r.id === id)?.nom.toLowerCase() || id;
let sprites = null;

// jouerSon (src/sons.js, étape ES) n'existe peut-être pas encore : appel protégé, et chargé
// seulement s'il est dans la carte des modules d'index.html (aucune erreur 404 sinon).
let sons = null;
if (document.querySelector('script[type="importmap"]')?.textContent.includes('./src/sons.js')) import('./sons.js').then((m) => { sons = m; }, () => {});
export const jouer = (nom, options) => { try { sons?.jouerSon?.(nom, options); } catch { /* pas de son */ } };

export function creerChapitreExpedition(hote) {
  let L = null, S = null, cible = null, tCible = 0;

  const fait = (id) => partie.etat?.secteurs?.objectifs?.includes(id);
  const pointsObjectifs = () => (hote.galaxie()?.pois || []).filter((p) => p.objectif);

  // Récompense : ressources dans la cargaison, noyaux tout de suite aux réserves de la base.
  function verser(res) {
    if (!hote.expedition()) return { faits: {}, noyaux: 0 }; // plus d'expédition : plus de soute
    const cargo = {}, noyaux = res.noyaux || 0;
    for (const [id, q] of Object.entries(res)) if (id !== 'noyaux') cargo[id] = q;
    const faits = hote.api.ajouterCargaison(cargo);
    if (noyaux) partie.modifier((e) => { e.ressources.noyaux = (e.ressources.noyaux || 0) + noyaux; });
    return { faits, noyaux };
  }

  // Un objectif est atteint : indice compté (permanent, même si le vaisseau tombe ensuite),
  // récompense versée, annonces. Renvoie ce qui a été versé. attente : ms avant les annonces
  // et leurs sons (la victoire sur un nid-mère passe d'abord) ; l'indice, lui, compte tout de suite.
  function atteindre(objId, attente = 0) {
    if (fait(objId)) return null;
    let r = null;
    let navire = null;
    partie.modifier((e) => { r = completer(e, objId); const w = objectif(objId)?.vaisseau; if (r.nouveau && w && debloquerModele(e, w)) navire = ficheModele(w); });
    if (!r?.nouveau) return null;
    const o = objectif(objId);
    const verse = verser(recompense(objId));
    partie.sauverMaintenant();
    const plusTard = (ms, fn) => { if (attente + ms > 0) setTimeout(fn, attente + ms); else fn(); };
    plusTard(0, () => { if (hote.expedition()) jouer(r.revele ? 'revelation' : 'indice'); });
    const reste = Math.max(0, r.requis - r.indices);
    hote.journal(`${T.fait} : ${o.titre} (${r.indices}/${r.requis}).`, 'gain');
    if (r.revele) {
      const nom = lieu(S.repaire.id).nom;
      plusTard(0, () => hote.annoncer(T.revelationTitre, T.revelationTexte.replace('{nom}', nom), 7000));
    } else {
      plusTard(0, () => hote.annoncer(T.indiceTitre.replace('{n}', r.indices).replace('{requis}', r.requis),
        (reste ? T.indiceTexte.replace('{reste}', reste) : T.indiceTexteAssez).replace('{titre}', o.titre), 5000));
    }
    for (const id of r.secrets) {
      const x = lieu(id);
      plusTard(r.revele ? 7200 : 5200, () => hote.annoncer(T.secretTitre, T.secretTexte.replace('{nom}', x.nom).replace('{hote}', lieu(x.hote).nom), 6500));
      hote.journal(T.secretTexte.replace('{nom}', x.nom).replace('{hote}', lieu(x.hote).nom), 'sortie');
    }
    // Vie de la base : un survivant monte à bord, un plan est retrouvé ; ils arrivent à la base au retour.
    const sv = survivantDeObjectif(objId), pl = planDeObjectif(objId);
    const tard = r.revele ? 7200 : 5200;
    if (sv) {
      const t = (sv.genre === 'f' ? TPV.aBord : TPV.aBordM).replace('{nom}', sv.nom);
      hote.journal(t, 'gain');
      plusTard(tard, () => hote.annoncer(TPV.aBordTitre, t, 6000));
    }
    if (pl) {
      const t = TPV.planExpedition.replace('{nom}', pl.nom);
      hote.journal(t, 'gain');
      plusTard(sv ? tard + 6200 : tard, () => hote.annoncer(TPV.planTitre, t, 6000));
    }
    // 0.22 : un vaisseau de l'histoire suit le nôtre jusqu'à la base.
    if (navire) {
      const t = T.navireTexte.replace('{nom}', navire.nom);
      hote.journal(t, 'gain');
      plusTard(tard, () => { if (hote.expedition()) jouer('revelation'); hote.annoncer(T.navireTitre, t, 8000); });
    }
    majCible(true);
    return verse;
  }

  // --- Panneau d'un objectif ----------------------------------------------------------
  function lignesRecompense(res) {
    const l = [];
    for (const [id, q] of Object.entries(res)) {
      if (id === 'noyaux') l.push(el('li', { class: 'effet-gain' }, svg(ICONES.noyaux, 'viewBox="0 0 24 24" class="icone"'), (q > 1 ? T.noyaux : T.noyau).replace('{n}', q)));
      else l.push(el('li', { class: 'effet-gain' }, svg(ICONES[id], 'viewBox="0 0 24 24" class="icone"'), `+${q} ${nomRes(id)}`));
    }
    l.push(el('li', { class: 'effet-indice' }, svg(ICONES.balise, 'viewBox="0 0 24 24" class="icone"'), T.indice));
    return el('ul', { class: 'liste-effets objectif-recompense' }, l);
  }
  function vig(type) {
    sprites ??= creerSprites(Math.min(window.devicePixelRatio || 1, 2));
    const s = sprites[type] || sprites.signal;
    return vignette((x) => { const t = s.taille * 1.3; x.drawImage(s, 32 - t / 2, 32 - t / 2, t, t); });
  }

  function ouvrirObjectif(p, o) {
    const api = hote.api;
    const deja = fait(o.id);
    const D = TO[o.type];
    const { montrer, fermer } = panneau(D.nom);
    const tete = (ok) => entete(vig(p.type), o.titre, T.sousTitre.replace('{secteur}', S.nom),
      ok ? { texte: T.fait, classe: 'etiquette-ok' } : { texte: D.nom, classe: 'etiquette-indice' });
    const recit = el('p', { class: 'panneau-recit' }, o.recit);
    if (deja && o.type !== 'epave' && o.type !== 'nid') {
      montrer([tete(true), recit], [el('p', { class: 'texte-secondaire' }, T.fait), boutons([{ texte: T.fermer, principal: true, action: fermer }])]);
      return;
    }
    const res = recompense(o.id);
    const gauche = [tete(deja), recit];
    if (o.type === 'epave') {
      const etat = api.etatEpave(p);
      api.marquerVisite(p);
      const fouillee = Boolean(etat?.f);
      montrer(gauche, [
        el('div', { class: 'encart encart-indice' }, el('p', {}, deja ? T.fait : D.aide)),
        deja ? null : el('p', { class: 'texte-secondaire' }, `${T.recompense} :`), deja ? null : lignesRecompense(res),
        boutons([
          { texte: D.action, principal: true, touche: fouillee ? undefined : 'interagir', desactive: fouillee, id: 'aborder', action: () => { fermer(); api.aborder(p); } },
          { texte: T.plusTard, action: fermer },
        ])]);
      return;
    }
    if (o.type === 'nid') {
      api.marquerVisite(p);
      const e = api.etatNid?.(p.i);
      const detruit = Boolean(e?.detruit) || deja;
      montrer(gauche, [
        el('div', { class: 'encart encart-indice' }, el('p', {}, detruit ? T.fait : D.aide)),
        detruit ? null : el('p', { class: 'texte-secondaire' }, `${T.recompense} :`), detruit ? null : lignesRecompense(res),
        boutons(detruit ? [{ texte: T.fermer, principal: true, action: fermer }]
          : [{ texte: D.action, principal: true, touche: 'interagir', id: 'attaquer-nid', action: () => { fermer(); api.attaquerNid(p); } }, { texte: T.plusTard, action: fermer }])]);
      return;
    }
    // Signal, survivant, débris : un geste, et l'indice est à bord.
    const conta = CHAPITRES.contamination[o.type] || 0;
    montrer(gauche, [
      el('div', { class: 'encart encart-indice' }, el('p', {}, D.aide)),
      el('p', { class: 'texte-secondaire' }, `${T.recompense} :`), lignesRecompense(res),
      conta ? el('p', { class: 'texte-secondaire' }, T.contamination.replace('{n}', conta)) : null,
      boutons([
        { texte: D.action, principal: true, touche: 'interagir', id: 'objectif', action: () => {
          if (fait(o.id)) return; // double appui
          if (conta) api.changerContamination(conta);
          api.marquerVisite(p);
          const v = atteindre(o.id);
          montrer([tete(true), recit], [
            el('p', { class: 'panneau-choix-fait' }, D.action),
            v ? lignesResultat(v) : null,
            el('p', { class: 'texte-secondaire' }, T.versCargaison),
            boutons([{ texte: T.continuer, principal: true, action: fermer }])]);
        } },
        { texte: T.plusTard, action: fermer },
      ])]);
  }
  function lignesResultat({ faits, noyaux }) {
    const l = Object.entries(faits).filter(([, q]) => q > 0).map(([id, q]) => el('li', { class: 'effet-gain' }, svg(ICONES[id], 'viewBox="0 0 24 24" class="icone"'), `+${q} ${nomRes(id)}`));
    if (noyaux) l.push(el('li', { class: 'effet-gain' }, svg(ICONES.noyaux, 'viewBox="0 0 24 24" class="icone"'), (noyaux > 1 ? T.noyaux : T.noyau).replace('{n}', noyaux)));
    l.push(el('li', { class: 'effet-indice' }, svg(ICONES.balise, 'viewBox="0 0 24 24" class="icone"'), T.fait));
    return el('ul', { class: 'liste-effets objectif-recompense' }, l);
  }

  // Épaves clés fouillées entièrement (E5 : ex.epaves[graine].f) : l'indice est compté.
  function verifierEpaves() {
    const ex = hote.expedition();
    if (!ex?.epaves) return;
    for (const p of pointsObjectifs()) {
      const o = objectif(p.objectif);
      if (o?.type === 'epave' && !fait(o.id) && ex.epaves[String(p.graine)]?.f) atteindre(o.id);
    }
  }

  // Repère « Indice » : l'objectif pas fait le plus proche (relu deux fois par seconde).
  function majCible(force = false) {
    const t = performance.now();
    if (!force && t - tCible < 500) return;
    tCible = t;
    const v = hote.vaisseau();
    let m = null, dm = Infinity;
    for (const p of pointsObjectifs()) {
      if (fait(p.objectif)) continue;
      const d = (p.x - v.x) ** 2 + (p.y - v.y) ** 2;
      if (d < dm) { dm = d; m = p; }
    }
    cible = m;
  }

  return {
    get lieu() { return L; },
    get secteur() { return S; },
    get cible() { majCible(); return cible; },

    arrivee() {
      const g = hote.galaxie();
      L = g ? lieuParGraine(g.graine) : null;
      S = L ? secteur(L.secteur) : null;
      cible = null;
      if (!L) return;
      if (!partie.etat.secteurs?.visites?.includes(L.id)) { partie.modifier((e) => { visiter(e, L.id); }); partie.sauverMaintenant(); }
      // Les objectifs se découvrent comme le reste (brouillard, scanner) : le repère
      // « Indice » donne la direction du plus proche.
      verifierEpaves();
      majCible(true);
    },

    annoncerArrivee() {
      if (!L) return false;
      const objs = L.objectifs;
      const faits = objs.filter((o) => fait(o.id)).length;
      const titre = T.arriveeTitre.replace('{secteur}', S.nom).replace('{nom}', L.nom);
      let texte = (hote.api.barre ? (faits < objs.length ? T.arriveeDite : T.arriveeFini) : T.arriveeTexte).replace('{reste}', objs.length - faits).replace('{faits}', faits).replace('{total}', objs.length).replace('{touche}', hote.nomTouche('journal') || 'J');
      if (L.genre === 'repaire') texte = L.source ? (gardienBattu(partie.etat, S.id) ? T.arriveeSourceLibere : T.arriveeSource) : gardienBattu(partie.etat, S.id) ? T.arriveeRepaireLibere : T.arriveeRepaire;
      else if (L.genre === 'secret') texte = `${T.arriveeSecret} ${texte}`;
      hote.annoncer(titre, texte, 6500);
      return true;
    },

    meta() {
      const g = hote.galaxie();
      if (!L || !g) return null;
      return T.meta.replace('{secteur}', S.court).replace('{taille}', g.taille.nom).replace('{particularite}', g.particularite.nom);
    },

    // La fiche de l'indice que porte ce point, tant qu'il n'est pas trouvé.
    fiche(p) { const o = L && p?.objectif ? objectif(p.objectif) : null; return o && !fait(o.id) ? o : null; },

    ouvrir(p) {
      if (!L || !p.objectif) return false;
      const o = objectif(p.objectif);
      if (!o || o.type === 'nidmere') return false;
      if (o.type === 'epave' && fait(o.id)) return false; // fouillée : le panneau ordinaire
      ouvrirObjectif(p, o);
      return true;
    },

    nidDetruit(p) {
      if (L && p.objectif && objectif(p.objectif)?.type === 'nid') atteindre(p.objectif);
    },

    bossVaincu(b) {
      if (!L) return null;
      if (b.type === 'nidmere') {
        if (b.p?.objectif) atteindre(b.p.objectif, 4500); // annoncé après la victoire
        return null;
      }
      if (L.genre !== 'repaire') return null;
      let r = null;
      partie.modifier((e) => { r = liberer(e, S.id); });
      partie.sauverMaintenant();
      if (!r?.nouveau) return null;
      jouer('faisceau');
      hote.journal(T.journalLibere.replace('{secteur}', S.nom), 'gain');
      if (r.suivant) setTimeout(() => hote.annoncer(r.suivant.nom, T.libereSuivant.replace('{nom}', r.suivant.nom), 6500), 6500);
      return { titre: T.libereTitre, texte: T.libereTexte };
    },

    verrou(s) {
      const v = s?.vers ? verrouSortie(partie.etat, s.vers) : null;
      if (!v) return null;
      if (v.raison === 'gardien') return T.verrouGardien.replace('{n}', v.n).replace('{requis}', v.requis);
      if (v.raison === 'secret') return T.verrouSecret;
      return T.verrouSecteur;
    },

    nomDestination(s) {
      const D = s?.vers ? lieu(s.vers) : null;
      if (!D) return null;
      if (D.genre === 'secret' && !secretConnu(partie.etat, D.id)) return T.inconnue;
      if (D.genre === 'repaire' && verrouSortie(partie.etat, D.id)) return T.inconnue;
      return null;
    },

    // Essais : objectifs de la galaxie (point, fait).
    objectifs() { return pointsObjectifs().map((p) => ({ id: p.objectif, i: p.i, type: objectif(p.objectif)?.type, poi: p.type, x: p.x, y: p.y, fait: Boolean(fait(p.objectif)) })); },
    indices: () => (S ? indices(partie.etat, S.id) : 0),
    texteType: (p) => (p?.objectif ? TYPES_POI[p.type]?.nom : null),
  };
}
