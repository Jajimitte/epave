// Écran de l'abordage (E5). Deux vues de la même épave, des mêmes règles et de la même
// sauvegarde : la visière (src/visiere.js : 3D, à la première personne, on fouille soi-même)
// et la vue en coupe d'origine, façon Fallout Shelter, plus légère, où le héros se débrouille.
// vueEpave() -> 'visiere' | 'coupe' : réglage vueEpave (Options) ; 'auto' prend la visière si
// l'appareil a une carte graphique. Si la visière ne démarre pas, la vue en coupe la remplace.
//
// - nouvelAbordage(p, ex) -> état neuf de ex.abordage pour l'épave p (point d'intérêt), le
//   héros au sas, lampe pleine ; ex.epaves[graine] est créé au premier abordage (avec la
//   contamination du moment, qui fixe le nombre d'ennemis de cette épave pour toujours).
// - creerEcranAbordage({ retour }) -> écran { element, entrer, sortir } (ecrans.js) ; retour()
//   ramène à l'expédition (vaisseau dans la galaxie).
// Sauvegarde : ex.abordage (position du héros, santé, lampe, butin ramassé, ennemis blessés,
// salle d'où il vient) et ex.epaves[graine] (salles vues, caisses et consoles ouvertes,
// ennemis tués, fouillée) sont recopiés avant chaque écriture : un rechargement reprend dans
// l'épave, au même endroit (expedition.js renvoie ici tant que ex.abordage existe).
// Sortie par le sas : le butin rejoint la cargaison (ressources), les consommables de la base
// (stimpaks), les journaux et plans de la partie ; ex.pvHeros garde la santé du héros pour
// la suite de l'expédition (il est soigné à la base). Chute : le butin de l'épave est perdu, le
// héros revient au vaisseau avec HEROS_PIED.blesseApresChute de sa santé ; rien d'autre.
// Pendant l'abordage, le temps de l'expédition et la contamination continuent.
// Commandes : clic sur une salle (le héros y va), flèches ou ZQSD (salle voisine ; haut et bas
// dans un puits), molette (zoom), boutons Stimpak, Reculer, Sortir par le sas.

import { el, svg } from './outils.js';
import { ecrans } from './ecrans.js';
import { entree } from './entree.js';
import { sonsAbordage } from './sonsJeu.js'; // ES
import { jouerSon } from './sons.js';
import { creerSas } from './ecranSas.js';
import { creerPoste } from './poste.js';
import { prochaines, GRANDS, sceneIndice } from './escales.js';
import { TEXTES_BOSS } from '../data/textesBoss.js';
import { rescapeIci, sauves, souvenirIci, schemaIci, trouvailleIci } from './rescapes.js';
import { lie, lier } from './comptoir.js';
import { commandesDoigt, auDoigt } from './tactile.js';
import { RESSOURCES } from '../data/ressources.js';
import { TYPES_POI } from '../data/galaxies.js';
import { panneau, recitSignal, listeEffets, boutons } from './panneaux.js';
import { SIGNAUX, PLANETE_EVENEMENTS } from '../data/evenements.js';
import { lieuParGraine } from './secteurs.js';
import { ESPECES_PAR_SECTEUR } from '../data/especes.js';
import { modeleVaisseau } from './vaisseau.js';
import { TEXTES as TP, SOUTE } from '../data/cockpit.js';
import { horloge } from './horloge.js';
import { partie } from './sauvegarde.js';
import { fond } from './fond.js';
import { creerFluidite, renduLogiciel } from './fluidite.js';
import { reglages } from './reglages.js';
import { genererEpave, segmentEn } from './abordageGen.js';
import { habiteDe, TEXTES_EQUIPAGES } from '../data/equipages.js';
import { nefsDe } from './visages.js';
import { genererHabite, echanger } from './vaisseauHabite.js';
import { batimentsDebout } from './base.js';
import { creerAbordage, butinVide, dernierMot, texteButin } from './abordage.js';
import { statsHeros, equiper, utiliserConsommable, ajouterConsommable, consommable } from './heros.js';
import { modificateurs } from './modificateurs.js';
import { menace } from './combat.js';
import { palier } from './profondeur.js';
import { metaGalaxie } from './galaxie.js';
import { ICONES } from './icones.js';
import { HEROS_PIED, LAMPE, SAUVEGARDE_ABORDAGE_MS } from '../data/abordage.js';
import { CONTAMINATION } from '../data/galaxies.js';
import { TEXTES_ABORDAGE as TA, JOURNAUX } from '../data/textesAbordage.js';
import { TEXTES } from '../data/textes.js';
import { TAILLES_TEXTE } from '../data/regles.js';
import { TEXTES_VISIERE as TV, TEMPS_EXPEDITION } from '../data/visiere.js';
import { hotePied, poserPied, moteurPied } from './moteurPied.js';
import { statsVaisseau } from './statsVaisseau.js';
import { destinDe } from './visiereDestins.js';
import { DESTINS } from '../data/destins.js';

const moinsAnim = matchMedia('(prefers-reduced-motion: reduce)');
const fenetreOuverte = () => Boolean(document.querySelector('dialog[open]'));
// Un module de l'importmap (contrat : src/heros3d.js d'EV) : chargé seulement s'il existe.
const moduleConnu = (nom) => Boolean(document.querySelector('script[type="importmap"]')?.textContent.includes(`./src/${nom}.js`));

let visiereEnPanne = false;
export const visiereIndisponible = () => visiereEnPanne;
export const vueEpave = () => (visiereEnPanne ? 'coupe' : vueChoisie());
// Le choix des Options, même si la visière est en panne jusqu'au prochain chargement.
export function vueChoisie() {
  if (renduLogiciel() === false) return 'visiere'; // avec une carte graphique, tout se joue à la première personne
  const v = reglages.valeurs.vueEpave;
  if (v === 'visiere' || v === 'coupe') return v;
  return 'coupe';
}

// Ce lieu n'est pas une épave : un signal, des débris ou un nid, aux commandes du vaisseau.
const enSignal = (a) => Boolean(a?.s || a?.d || a?.n || a?.j || a?.l || a?.ob);
export const PASSAGES_ORDRE = ['troudenoir', 'faille', 'porte']; // abordage.j : rang + 1

export function nouvelAbordage(p, ex, { poste = false, signal = 0, debris = null, nid = 0, passage = 0, large = 0, objectif = 0 } = {}) {
  const cle = String(p.graine);
  ex.epaves ||= {};
  if (!large && !ex.epaves[cle]) ex.epaves[cle] = { c: Math.floor(ex.contamination || 0), v: '', o: '', m: '', f: 0 };
  return { graine: p.graine, poi: p.i, ...(p.equipage !== undefined ? { h: p.equipage + 1 } : {}), butin: butinVide(), blesses: '', precedente: -1, ...(poste ? { poste: 1 } : {}), ...(signal ? { s: signal } : {}), ...(debris ? { d: debris } : {}), ...(nid ? { n: Number(nid) } : {}), ...(large ? { l: large } : {}), ...(objectif ? { ob: objectif } : {}), ...(passage ? { j: passage } : {}), ...(Number.isFinite(ex.pvHeros) ? { pv: ex.pvHeros } : {}) };
}

// Stats du héros à pied : statsHeros (E8, modificateurs déjà appliqués), dans les unités de
// l'abordage : batteries (charges) -> secondes de lampe, vitesse (100 = allure normale) -> 1.
function statsAPied() {
  const s = statsHeros(partie.etat);
  return { ...s, pvMax: Math.round(s.pvMax), batteries: s.batteries * LAMPE.secondesParCharge, vitesse: s.vitesse / 100 };
}

function portraitProvisoire(c) {
  const x = c.getContext('2d');
  const l = c.width, h = c.height;
  const g = x.createRadialGradient(l / 2, h * 0.35, 4, l / 2, h / 2, l * 0.7);
  g.addColorStop(0, '#29241a'); g.addColorStop(1, '#090b0c');
  x.fillStyle = g; x.fillRect(0, 0, l, h);
  x.fillStyle = '#202120';
  x.beginPath(); x.ellipse(l / 2, h * 1.02, l * 0.42, h * 0.38, 0, Math.PI, 0); x.fill();
  x.fillStyle = '#2e302f'; x.beginPath(); x.arc(l / 2, h * 0.42, l * 0.22, 0, 6.3); x.fill();
  x.fillStyle = '#f4b761'; x.fillRect(l * 0.36, h * 0.38, l * 0.28, h * 0.07);
  x.fillStyle = 'rgba(251, 218, 162,.25)'; x.fillRect(l * 0.36, h * 0.45, l * 0.28, h * 0.02);
  x.strokeStyle = '#815234'; x.lineWidth = 3; x.beginPath(); x.arc(l / 2, h * 0.42, l * 0.22, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
}

const PICTO = {
  stimpak: '<path d="M6 18l6-6M10 8l6 6M13 5l6 6-8 8-6-6zM17 3l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  reculer: '<path d="M10 6l-6 6 6 6M4 12h16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  sortir: '<path d="M4 4h9v16H4zM13 12h8M18 8l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8.5" cy="12" r="2" fill="currentColor"/>',
  lampe: '<path d="M8 3h8l-1 6H9zM9 9h6v4H9zM12 13v3M7 21l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  coeur: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor"/>',
};

export function creerEcranAbordage({ retour, barre = () => null }) {
  const canvas = el('canvas', { class: 'ab-canvas' });
  const calque = el('div', { class: 'ab-calque', 'aria-hidden': 'true' });
  const message = el('div', { class: 'ab-message', hidden: true });
  const scene = el('div', { class: 'ab-scene', tabindex: '0', 'data-focus-initial': '', role: 'application', 'aria-label': TA.aide }, canvas, calque, message);

  // Bandeau du haut : épave, salle actuelle, état.
  const nomEpave = el('strong', { class: 'ab-nom' }, TA.titre);
  const infoEpave = el('span', { class: 'ab-info' });
  const nomSalle = el('strong', { class: 'ab-salle' });
  const etatHeros = el('span', { class: 'ab-etat' });
  const haut = el('header', { class: 'ab-haut' },
    el('div', { class: 'ab-plaque metal' }, nomEpave, infoEpave),
    el('div', { class: 'ab-plaque metal ab-plaque-salle' }, nomSalle, etatHeros),
    el('p', { class: 'ab-aide' }, TA.aide));

  // Console du bas : portrait, santé et lampe, commandes, butin, journal.
  const portrait = el('canvas', { class: 'ab-portrait', width: 168, height: 168, 'aria-hidden': 'true' });
  const jauge = (classe, picto, libelle) => {
    const rempli = el('i');
    const valeur = el('strong', { class: 'ab-jauge-valeur' });
    const piste = el('span', { class: 'ab-jauge-piste' }, rempli);
    const bloc = el('div', { class: `ab-jauge ${classe}`, role: 'meter', 'aria-label': libelle, 'aria-valuemin': '0', 'aria-valuemax': '100' },
      el('span', { class: 'ab-jauge-titre' }, svg(picto, 'viewBox="0 0 24 24" class="icone"'), libelle), valeur, piste);
    return { bloc, rempli, valeur, pc: -1, texte: '' };
  };
  const jPv = jauge('ab-jauge-pv', PICTO.coeur, TA.pv);
  const jLampe = jauge('ab-jauge-lampe', PICTO.lampe, TA.lampe);
  const bouton = (id, picto, texte, aide, action) => el('button', { class: `bouton ab-commande ab-${id}`, type: 'button', 'data-id': id, title: aide, onclick: action },
    svg(picto, 'viewBox="0 0 24 24" class="icone"'), el('span', {}, texte));
  const nbStimpak = el('span', { class: 'ab-compte' }, '0');
  const bStimpak = bouton('stimpak', PICTO.stimpak, TA.stimpak, TA.stimpakAide.replace('{n}', consommable('stimpak')?.effet.soin ?? ''), () => utiliserStimpak());
  bStimpak.append(nbStimpak);
  const bReculer = bouton('reculer', PICTO.reculer, TA.reculer, TA.reculerAide, () => { if (ab && !fenetreOuverte()) ab.reculer(); });
  const bSortir = bouton('sortir', PICTO.sortir, TA.sortir, TA.sortirAide, () => { if (ab && !fenetreOuverte()) ab.sortir(); });
  bSortir.classList.add('bouton-principal');
  const listeButin = el('ul', { class: 'ab-butin-liste' });
  const journal = el('ol', { class: 'ab-journal ecran-vert', 'aria-live': 'polite' });
  const bas = el('footer', { class: 'ab-console' },
    el('div', { class: 'ab-bloc metal ab-bloc-heros' }, el('div', { class: 'ab-cadre-portrait' }, portrait), el('div', { class: 'ab-jauges' }, jPv.bloc, jLampe.bloc)),
    el('div', { class: 'ab-bloc metal ab-commandes' }, bStimpak, bReculer, bSortir),
    el('div', { class: 'ab-bloc metal ab-butin' }, el('h3', {}, TA.butin), listeButin, el('p', { class: 'ab-butin-aide' }, TA.butinAide)),
    el('div', { class: 'ab-bloc metal ab-bloc-journal' }, journal));
  const hoteVisiere = hotePied(); // prêté aussi à la base (src/basePied.js)
  const voileRouge = el('div', { class: 'ab-voile-rouge', 'aria-hidden': 'true' });
  const hotePoste = el('div', { class: 'ab-poste', hidden: true });
  const element = el('section', { id: 'ecran-abordage', class: 'ecran', 'aria-label': TA.titre }, scene, voileRouge, haut, bas, hotePoste);
  const doigt = auDoigt() && commandesDoigt({ racine: element, P: () => poste, V: () => (enVisiere && ab ? visiere : null), libre: () => message.hidden && !fenetreOuverte() }); // sans souris : manche et boutons (src/tactile.js)

  let rendu = null, chargement = null;
  let visiere = null, chargementVisiere = null, enVisiere = false;
  let ab = null, ex = null, epave = null, p = null;
  let stop = null, retirerAvant = null, jeton = 0;
  const retraits = [];
  let survol = -1, tSauve = 0, aSauver = false, tAnim = 0, dirAvant = { x: 0, y: 0 }, taux = 0;
  let affichage = { salle: -2, etat: '', butin: '', stimpak: -1 };
  let tauxPvAffiche = -1;
  // Fluidité : comme l'exploration, la définition baisse seule si l'image peine (fluidite.js).
  const fluidite = creerFluidite();
  let fluiditeAuto = true;

  function ligneJournal(texte, genre = 'info') {
    if (enVisiere) visiere?.journal(texte, genre);
    journal.append(el('li', { class: `ab-ligne ab-ligne-${genre}` }, texte));
    while (journal.children.length > 4) journal.firstElementChild.remove();
  }

  let sas = null; // l'écran d'arrimage en cours
  function preparerVisiere() {
    chargementVisiere ||= moteurPied((part) => {
      sas?.avancer(partie.etat?.expedition?.abordage?.poste ? part * 0.6 : part);
    }).then((v) => { visiere = v; return v; });
    const arme = partie.etat?.heros?.equipement?.arme; chargementVisiere.then((v) => v.chargerArme?.(arme)).catch(() => {}); // en chemin : elle sera là en entrant
    chargementVisiere.catch(() => { chargementVisiere = null; });
    return chargementVisiere;
  }

  // Vers l'épave depuis le poste de pilotage (src/poste.js) : voler, accoster, fouiller, revenir à bord. Tant qu'on
  // n'est pas entré, recharger la page reprend à l'approche ; une fois revenu à bord, le butin est déjà compté.
  let graineVol = 0; // le lieu où l'on est allé (l'abordage est déjà clos quand un signal est traité)
  let poste = null, sorties = 0; // la première sortie est toujours tranquille
  function creerLePoste() {
    if (poste) return poste;
    poste = creerPoste({
      get barre() { return barre(); }, remorque: () => partie.etat.expedition?.abordage?.l === 2 && !partie.modifier((etat) => { etat.expedition.abordage.l = 1; }),
      indice: () => (rescapeIci(graineVol, partie.etat) ? TEXTES_EQUIPAGES.rescape : DESTINS[destinDe({ graine: graineVol })].releve),
      racine: hotePoste, sonsDehors: true, calme: () => reglages.valeurs.combatEpave !== 'direct', enPause: () => fenetreOuverte() || document.hidden || !message.hidden || Boolean(doigt && doigt.debout),
      // Une caisse accrochée dehors : dans la cargaison tout de suite, et notée pour cette épave (elle ne revient pas).
      prime: (n) => partie.modifier((etat) => { const c = etat.expedition.cargaison; c.ferraille = (c.ferraille || 0) + n; }), // la tôle arrachée à ceux qui nous suivaient
      trouve: (n, i) => partie.modifier((etat) => { const x = etat.expedition, e = x.epaves[String(graineVol)]; x.cargaison.ferraille = (x.cargaison.ferraille || 0) + n; e.o = [e.o, `c99${i}`].filter(Boolean).join(';'); }),
      entrer: () => { stop?.(); stop = null; hotePoste.classList.add('dedans'); demarrer(); },
      cale: () => { const c = partie.etat.expedition?.cargaison || {}, l = Object.entries(SOUTE.noms).map(([id, nom]) => [nom, Math.floor(c[id] || 0)]); return { lignes: l, total: l.reduce((n, [, q]) => n + q, 0) }; }, // pas de plein : la « soute » des modules est celle du carburant
      armes: () => ({ possedes: partie.etat.heros.possedes, porte: partie.etat.heros.equipement.arme }),
      armer: (id) => { let ok = false; partie.modifier((etat) => { ok = equiper(etat, id); }); if (ok) partie.sauverMaintenant(); return ok; },
      palmares: () => partie.etat.palmares, abattu: (sorte, n) => partie.modifier((etat) => { etat.palmares[sorte] += n; }),
      tourelles: () => { const v = statsVaisseau(partie.etat); return { nombre: v.tourelles, precision: v.tourellesPrecision / 100, cadence: v.tourellesCadence }; },
      examiner: () => examiner(), lot: (i) => lot(i),
      passer: () => { // le saut est payé et fait au retour, par la carte
        const a = ex?.abordage; if (!a?.j) return; partie.modifier((etat) => { const x = etat.expedition; x.signalFait = { i: a.poi, s: 0, k: 0, j: 1 }; x.abordage = null; }); partie.sauverMaintenant(); },
      nidCreve: () => { // noté tout de suite : la carte le détruit au retour, avec son butin
        const a = ex?.abordage; if (!a?.n) return; partie.modifier((etat) => { const x = etat.expedition; x.signalFait = { i: a.poi, s: 0, k: 0, n: 1 }; x.abordage = null; }); partie.sauverMaintenant(); },
      escales: () => barre()?.lieux() || prochaines(partie.etat), rejoindre: (i) => { renoncer(); partie.modifier((etat) => { etat.expedition.escale = i; }); partie.sauverMaintenant(); }, // la carte fait le trajet (src/expedition.js, escaler)
      fin: () => { renoncer(); retour(); },
    });
    barre()?.filer((fn) => poste.filer(fn));
    return poste;
  }
  // Devant ce qui appelait : le récit et les choix du signal. Le choix est noté tout de suite, la carte l'applique au retour.
  function examiner() {
    if (ex?.abordage?.ob) { barre().indice(ex.abordage.poi, () => { renoncer(); poste.traite(); }, () => poste.prendre()); return; }
    const a = ex?.abordage, ev = SIGNAUX[(a?.s || 0) - 1]; if (!ev || fenetreOuverte()) return;
    const { montrer, fermer } = panneau(ev.titre), repartir = () => { poste.prendre(); fermer(); }; let fait = false;
    const dlg = document.querySelector('dialog.fenetre-panneau[open]'); dlg?.addEventListener('close', () => { if (fait) poste.traite(); }, { once: true });
    recitSignal(ev, { montrer, fermer: repartir, suite: repartir, tete: () => null, choisir(k, c) {
      if (fait) return null; fait = true; const faits = {}; for (const [id, q] of Object.entries(c.resultat.ressources || {})) { const n = id === 'carburant' ? q : Math.max(q, -(ex.cargaison[id] || 0)); if (n) faits[id] = n; }
      partie.modifier((etat) => { const x = etat.expedition; x.signalFait = { i: a.poi, s: a.s, k }; x.abordage = null; }); partie.sauverMaintenant(); return [faits, undefined];
    } });
  }
  // Une caisse des débris : versée tout de suite, notée ; dès la première, le champ est fouillé pour de bon.
  function lot(i) {
    const a = ex?.abordage, d = a?.d, c = d?.l[i]; if (!c) return '';
    const premier = !ex.signalFait, e = premier && d.t ? PLANETE_EVENEMENTS[d.t - 1] : null, dit = [];
    partie.modifier((etat) => { const x = etat.expedition, m = x.epaves[String(graineVol)]; m.o = [m.o, `c99${i}`].filter(Boolean).join(';'); x.signalFait = { i: a.poi, s: 0, k: 0 };
      for (const [id, q] of Object.entries(c)) { if (id === 'carburant') { const y = Math.min(d.q, x.carburant + q); if (y > x.carburant) dit.push([id, y - x.carburant]); x.carburant = y; } else { x.cargaison[id] = (x.cargaison[id] || 0) + q; dit.push([id, q]); } }
      if (premier && d.c) x.contamination = Math.min(100, Math.max(0, x.contamination + d.c)); });
    partie.sauverMaintenant(); const faits = Object.fromEntries(dit);
    if (e) { const { montrer, fermer } = panneau(TYPES_POI.planete.nom); montrer([el('p', { class: 'panneau-recit' }, e.texte)], [listeEffets(faits, d.c, null, d.q), boutons([{ texte: TEXTES.panneaux.continuer, principal: true, action: () => { poste.prendre(); fermer(); } }])]); return ''; }
    return dit.length ? `${dit.map(([id, q]) => `${RESSOURCES.find((r) => r.id === id).nom} +${q}`).join(', ')}.` : 'videcaisse';
  }
  function renoncer() {
    if (!partie.etat?.expedition?.abordage) return;
    partie.modifier((etat) => { etat.expedition.abordage = null; }); partie.sauverMaintenant();
  }
  // Ceux qu'on va rencontrer : l'équipage, ou celui qui attend dans l'épave ; à la station, aussi ceux qu'on a ramenés.
  let rescapesLa = false;
  async function chargerLesGens(a) {
    const E = a.h ? habiteDe(a.h - 1) : null; if (E) await Promise.all(nefsDe(E.salles.flatMap((s) => s.gens)).map((n) => visiere.chargerGens(n)));
    // Sans leur modèle, l'épave est simplement vide.
    const la = E ? (E.station ? sauves(partie.etat, E.id) : []) : [rescapeIci(a.graine, partie.etat)].filter(Boolean);
    rescapesLa = la.length ? await Promise.all(nefsDe(la).map((n) => visiere.chargerGens(n))).then(() => true, () => false) : false;
  }
  function demarrerPoste() {
    ex = partie.etat.expedition; graineVol = ex.abordage.graine; hoteVisiere.hidden = hotePoste.hidden = false; hotePoste.classList.remove('dedans');
    poste.commencer(enSignal(ex.abordage) ? 'signal' : 'partie', { contamination: ex.contamination, calme: !sorties++, pris: (i) => (ex.epaves[String(ex.abordage.graine)]?.o || '').split(';').includes(`c99${i}`) });
    stop = horloge.chaqueImage((dt) => imagePoste(dt));
  }
  function imagePoste(dt) {
    if (doigt) doigt.maj(); if (poste.dedans) return; const x = partie.etat?.expedition; if (x !== ex) return;
    if (!fenetreOuverte() && !document.hidden) x.dureeMs += dt * 1000;
    const B = barre(); if (B && !poste.etat?.auto?.plonge) { B.maj(dt); let m; while ((m = B.radio())) poste.dire(m); }
    poste.image(dt);
  }
  // Le rapport de fouille se referme : on est dans son sas, le butin est dans la soute.
  let revenu = false;
  async function rentrerABord(butin, mot) {
    if (revenu) return; revenu = true; stop?.(); stop = null; retirerAvant?.(); retirerAvant = null; ab = null; enVisiere = false; const j = jeton;
    const n = butin.ferraille + butin.echantillons + butin.donnees + butin.journaux.length + butin.plans.length + butin.stimpak + (butin.minerai || 0) + (butin.batterie || 0);
    await poste.revenir(n ? Math.min(6, 1 + Math.floor(n / 12)) : 0, mot); hotePoste.classList.remove('dedans'); if (j === jeton) stop = horloge.chaqueImage((dt) => imagePoste(dt));
  }

  function preparerRendu() {
    if (rendu) return Promise.resolve(rendu);
    chargement ||= (async () => {
      const [THREE, { mergeGeometries }, { creerRenduAbordage }, heros3d] = await Promise.all([
        import('three'),
        import('three/addons/utils/BufferGeometryUtils.js'),
        import('./abordage3d.js'),
        moduleConnu('heros3d') ? import('./heros3d.js').catch(() => null) : Promise.resolve(null),
      ]);
      if (heros3d?.dessinerPortrait) dessinerPortraitHeros = heros3d.dessinerPortrait;
      rendu = creerRenduAbordage(THREE, { canvas, calque, mergeGeometries, creerModeleHeros: heros3d?.creerModeleHeros || null });
      return rendu;
    })();
    chargement.catch(() => { chargement = null; });
    return chargement;
  }
  let dessinerPortraitHeros = null;

  function synchroniser(etat) {
    if (!ab || !etat.expedition || etat.expedition !== ex || !ex.abordage) return;
    const { etat: e, persistant } = ab.exporter();
    Object.assign(ex.abordage, e);
    if (enVisiere) { ex.abordage.vis = visiere.position(); ex.abordage.memo = visiere.memoire(); } else { delete ex.abordage.vis; delete ex.abordage.memo; }
    ex.epaves[String(p.graine)] = { ...persistant, ...qui() };
  }
  const qui = () => (epave.habite || !enVisiere ? {} : { r: epave.rescape || '' });

  // L'affaire de quelqu'un, au fond d'une caisse : dans la poche tout de suite, on ne la perd pas en tombant.
  function trouver(objet, r, genre) {
    if (genre !== 'caisse') return; const e = partie.etat, note = (l) => { partie.modifier((x) => lier(x, l)); aSauver = true; };
    const q = enVisiere ? souvenirIci(epave, e) : null; if (q?.caisse === objet.id) { note(`${q.s.id}:trouve`); r.souvenir = q.s; return; }
    const P = enVisiere ? schemaIci(epave, e) : null; if (P?.caisse === objet.id) { note(`${P.s.id}:trouve`); r.schema = P.s; return; }
    const c = trouvailleIci(epave, objet); if (!c) return; for (const [id, n] of Object.entries(c.gain)) r[id] = (r[id] || 0) + n; r.chose = { ...c, neuve: !lie(e, `chose-${c.id}`) }; if (r.chose.neuve) note(`chose-${c.id}:vu`);
  }

  function demarrer() {
    ex = partie.etat.expedition;
    const a = ex.abordage;
    p = { graine: a.graine, i: a.poi };
    epave = a.h ? genererHabite(a.h - 1, a.graine, rescapesLa ? partie.etat : null) : genererEpave(a.graine, ex.profondeur);
    if (!a.h && enVisiere && rescapesLa) epave.rescape = rescapeIci(a.graine, partie.etat);
    const persistant = ex.epaves?.[String(a.graine)] || { c: Math.floor(ex.contamination), v: '', o: '', m: '', f: 0 };
    ex.epaves ||= {};
    ex.epaves[String(a.graine)] = persistant;
    const m = modificateurs(partie.etat);
    const part = metaGalaxie(ex.graine, ex.profondeur).particularite;
    const multButin = (part.butin || 1) * palier(ex.profondeur).butin * (1 + (ex.contamination / CONTAMINATION.max) * CONTAMINATION.bonusButinMax) * (1 + (m.butin || 0) / 100);
    taux = (CONTAMINATION.parMinute / 60) * palier(ex.profondeur).contamination * Math.max(0, 1 + (m.contamination || 0) / 100);
    journal.replaceChildren();
    const stats = statsAPied(), rendu3D = !enVisiere;
    ab = creerAbordage({
      lus: partie.etat.journaux || [],
      epave, etat: a, persistant, stats,
      menace: menace(ex.profondeur, persistant.c || 0), multButin,
      hote: sonsAbordage({ // ES : tirs, coups, portes, caisses, consoles, stimpak
        journal: (t, g) => ligneJournal(t, g),
        chiffre: (x, y, n, genre, o) => rendu3D && rendu.chiffre(genre === 'ennemi' ? x : x - 0.6, y, n, genre, genre === 'ennemi' && o ? (o.type === 'rejeton' ? 1.2 : o.type === 'carcasse' ? 2.1 : 2) : 2.5),
        tir: (de, vers, genre) => rendu3D && rendu.tir(de, vers, genre),
        mort: (e) => { if (e.type === 'sentinelle') { partie.etat.palmares.sentinelles++; aSauver = true; } if (rendu3D) rendu.mort(e); },
        entree: () => { aSauver = true; },
        trouver,
        ouvert: (objet) => { if (rendu3D) rendu.ouvert(objet); },
        chute: () => chute(),
        sas: () => sortieSas(),
        changement: () => { aSauver = true; },
      }, { heros: () => ab?.heros }),
    });
    if (enVisiere) {
      hoteVisiere.hidden = false;
      hoteVisiere.style.setProperty('--tx', String((TAILLES_TEXTE.find((t) => t.id === reglages.valeurs.tailleTexte)?.px || 16) / 16));
      if (doigt) visiere.auDoigt(!epave.habite && reglages.valeurs.combatEpave !== 'tour');
      visiere.charger({
        epave, ab, stats, arme: partie.etat.heros?.equipement?.arme, reprise: a.vis || (Number.isFinite(a.x) ? '-' : null), memo: a.memo,
        commandes: {
          contamination: () => ex.contamination,
          stimpaks: () => partie.etat.consommables?.stimpak || 0,
          batteries: () => partie.etat.consommables?.batterie || 0,
          stimpak: () => utiliserStimpak(),
          batterie: () => changerBatterie(Infinity),
          changement: () => { aSauver = true; },
          etat: () => partie.etat, // vaisseaux habités : ce qu'on a en cale, et les échanges
          echange: (c) => { let r = null; partie.modifier((e) => { r = echanger(e, c); }); aSauver = true; return r; },
        },
      });
      retirerAvant = partie.avantEcriture(synchroniser);
      aSauver = true;
      partie.sauverMaintenant();
      stop = horloge.chaqueImage((dt) => imageVisiere(dt));
      return;
    }
    const taille = epave.taille;
    nomEpave.textContent = TA.titre;
    infoEpave.textContent = TA.tailleEpave.replace('{taille}', taille.nom).replace('{ponts}', epave.ponts);
    rendu.charger(epave, ab, { contamination: persistant.c || 0, equipement: partie.etat.heros?.equipement || null });
    const cx = portrait.getContext('2d'); cx.clearRect(0, 0, portrait.width, portrait.height);
    if (dessinerPortraitHeros) { try { dessinerPortraitHeros(portrait, partie.etat.heros?.equipement || null); } catch { portraitProvisoire(portrait); } } else portraitProvisoire(portrait);
    if (!a.x && a.x !== 0) ligneJournal(TA.journal.entree, 'info');
    affichage = { salle: -2, etat: '', butin: '', stimpak: -1 };
    tauxPvAffiche = -1;
    retirerAvant = partie.avantEcriture(synchroniser);
    retraits.push(
      entree.surDesignation(scene, ({ x, y }) => designer(x, y)),
      entree.surZoom(scene, (f) => rendu.zoomer(f), 0.0012),
    );
    const survoler = (e) => { survol = segmentSous(e.clientX, e.clientY); };
    scene.addEventListener('pointermove', survoler);
    scene.addEventListener('pointerleave', () => { survol = -1; });
    retraits.push(() => scene.removeEventListener('pointermove', survoler));
    aSauver = true;
    partie.sauverMaintenant();
    fluidite.oublier();
    rendu.dimensionner();
    stop = horloge.chaqueImage((dt) => image(dt));
  }

  function segmentSous(cx, cy) {
    if (!rendu || !epave) return -1;
    const r = scene.getBoundingClientRect();
    if (cy < libre().h + r.top || cy > r.bottom - libre().b) return -1;
    const m = rendu.versMonde(cx, cy);
    return m ? segmentEn(epave, m.x, m.pont) : -1;
  }
  function designer(x, y) {
    if (!ab || fenetreOuverte() || ab.finie) return;
    const r = scene.getBoundingClientRect();
    const s = segmentSous(x + r.left, y + r.top);
    if (s >= 0) ab.aller(s);
  }
  // Flèches et ZQSD : salle voisine sur le pont, ou d'un pont à l'autre dans un puits.
  function clavier() {
    const v = entree.vecteur();
    const dx = Math.abs(v.x) > 0.5 ? Math.sign(v.x) : 0, dy = Math.abs(v.y) > 0.5 ? Math.sign(v.y) : 0;
    if ((dx && dx !== dirAvant.x) || (dy && dy !== dirAvant.y)) {
      const s = epave.segments[ab.heros.seg];
      let cible = -1;
      if (dx) cible = epave.voisins[s.i].find((j) => epave.segments[j].pont === s.pont && (dx > 0 ? epave.segments[j].c0 === s.c1 : epave.segments[j].c1 === s.c0)) ?? -1;
      else cible = epave.voisins[s.i].find((j) => epave.segments[j].pont === s.pont + dy) ?? -1;
      if (cible >= 0) ab.aller(cible);
    }
    dirAvant = { x: dx, y: dy };
  }
  function libre() {
    return { h: haut.offsetHeight + 8, b: bas.offsetHeight + 8 };
  }
  let zoneLibre = { h: 0, b: 0 }, tMesure = 0;

  function utiliserStimpak() {
    if (!ab || fenetreOuverte() || ab.finie) return false;
    const c = partie.etat.consommables || {};
    if (!(c.stimpak > 0)) { ligneJournal(TA.stimpakAucun, 'alerte'); return false; }
    if (ab.heros.pv >= ab.heros.pvMax - 0.5) { ligneJournal(TA.stimpakPlein, enVisiere ? 'alerte' : 'info'); return false; }
    // Consommable d'E8 (heros.js) : retiré du stock, son effet { soin } est appliqué ici.
    let effet = null;
    partie.modifier((e) => { effet = utiliserConsommable(e, 'stimpak'); });
    if (effet?.soin) ab.soigner(effet.soin / ab.heros.pvMax);
    aSauver = true;
    return true;
  }
  // Batterie (consommable d'E8) : changée d'elle-même quand la lampe s'éteint, tant qu'il en
  // reste ; le joueur n'a rien à gérer.
  function changerBatterie(dt) {
    if (ab.finie || ab.heros.batterie > dt || ab.heros.batterie >= ab.heros.batterieMax) return false;
    if (!(partie.etat.consommables?.batterie > 0)) return false;
    let effet = null;
    partie.modifier((e) => { effet = utiliserConsommable(e, 'batterie'); });
    if (effet?.batterie) ab.recharger(effet.batterie * LAMPE.secondesParCharge);
    aSauver = true;
    return true;
  }

  function image(dt) {
    if (!ab || partie.etat?.expedition !== ex) return;
    if (rendu.dimensionner()) tMesure = 0;
    tMesure -= dt;
    if (tMesure <= 0) { zoneLibre = libre(); tMesure = 1; }
    const actif = !fenetreOuverte() && !document.hidden;
    const part = fluidite.image(dt, actif && dt > 0);
    if (part && fluiditeAuto && !rendu.alleger(part)) fluidite.plancher();
    if (actif) {
      if (!ab.finie) clavier();
      changerBatterie(dt);
      ab.maj(dt);
      if (!ab.finie) {
        ex.dureeMs += dt * 1000;
        if (!epave.habite) ex.contamination = Math.min(CONTAMINATION.max, ex.contamination + taux * dt);
      }
    }
    tAnim += dt;
    rendu.dessiner(actif ? dt : 0, tAnim, { survol, cibleSeg: ab.chemin.length ? segmentEn(epave, ab.chemin.at(-1).x, ab.chemin.at(-1).y) : -1, moinsAnim: moinsAnim.matches, libre: zoneLibre });
    majInterface();
    tSauve += dt * 1000;
    if (tSauve >= SAUVEGARDE_ABORDAGE_MS) { tSauve = 0; if (aSauver || ab.heros.etat === 'marche' || ab.heros.etat === 'fuite') { aSauver = false; partie.programmer(); } }
  }

  function imageVisiere(dt) {
    if (!ab || partie.etat?.expedition !== ex) return;
    if (doigt) doigt.maj(); const actif = !fenetreOuverte() && !document.hidden && !(doigt && visiere.arme && doigt.debout); // debout, on demande de coucher le téléphone
    visiere.image(dt, actif);
    if (!ab) return;
    if (actif && !ab.finie && visiere.enJeu) {
      ex.dureeMs += dt * 1000 * TEMPS_EXPEDITION;
      if (!epave.habite) ex.contamination = Math.min(CONTAMINATION.max, ex.contamination + taux * dt * TEMPS_EXPEDITION);
    }
    tSauve += dt * 1000;
    if (tSauve >= SAUVEGARDE_ABORDAGE_MS) { tSauve = 0; if (aSauver) { aSauver = false; partie.programmer(); } }
  }

  function majJauge(j, part, texte, alerte) {
    const pc = Math.round(part * 1000) / 10;
    if (pc !== j.pc) { j.pc = pc; j.rempli.style.transform = `scaleX(${(pc / 100).toFixed(3)})`; j.bloc.setAttribute('aria-valuenow', String(Math.round(pc))); }
    if (texte !== j.texte) { j.texte = texte; j.valeur.textContent = texte; }
    j.bloc.classList.toggle('alerte', alerte);
  }
  function majInterface() {
    const h = ab.heros;
    majJauge(jPv, h.pv / h.pvMax, `${Math.ceil(h.pv)} / ${h.pvMax}`, h.pv / h.pvMax <= 0.3);
    const partL = h.batterie / h.batterieMax;
    majJauge(jLampe, partL, h.batterie <= 0 ? TA.lampeVide : `${Math.ceil(h.batterie)} s`, partL <= LAMPE.alerte);
    const pvPart = Math.round((1 - h.pv / h.pvMax) * 10) / 10;
    if (pvPart !== tauxPvAffiche) { tauxPvAffiche = pvPart; voileRouge.style.opacity = String(h.pv / h.pvMax < 0.35 ? (0.35 - h.pv / h.pvMax) * 2.2 : 0); }
    if (h.seg !== affichage.salle) {
      affichage.salle = h.seg;
      nomSalle.textContent = epave.segments[h.seg].nom;
    }
    const etat = TA.etats[h.etat] || '';
    if (etat !== affichage.etat) { affichage.etat = etat; etatHeros.textContent = etat; etatHeros.dataset.etat = h.etat; }
    const st = partie.etat.consommables?.stimpak || 0;
    if (st !== affichage.stimpak) { affichage.stimpak = st; nbStimpak.textContent = String(st); bStimpak.classList.toggle('vide', st <= 0); }
    const b = ab.butin;
    const cle = `${b.ferraille}|${b.echantillons}|${b.donnees}|${b.stimpak}|${b.minerai}|${b.batterie}|${b.journaux.length}|${b.plans.length}`;
    if (cle !== affichage.butin) {
      affichage.butin = cle;
      const lignes = [];
      const ligne = (icone, texte, n) => el('li', {}, icone ? svg(ICONES[icone], 'viewBox="0 0 24 24" class="icone"') : el('span', { class: 'ab-puce' }), el('span', {}, texte), el('strong', {}, String(n)));
      if (b.ferraille) lignes.push(ligne('ferraille', 'Ferraille', b.ferraille));
      if (b.echantillons) lignes.push(ligne('echantillons', 'Échantillons', b.echantillons));
      if (b.donnees) lignes.push(ligne('donnees', 'Données', b.donnees));
      if (b.minerai) lignes.push(ligne('minerai', 'Minerai', b.minerai));
      if (b.stimpak) lignes.push(ligne(null, 'Stimpaks', b.stimpak));
      if (b.batterie) lignes.push(ligne(null, 'Batteries', b.batterie));
      if (b.journaux.length) lignes.push(ligne(null, 'Journaux', b.journaux.length));
      if (b.plans.length) lignes.push(ligne(null, 'Plans', b.plans.length));
      listeButin.replaceChildren(...(lignes.length ? lignes : [el('li', { class: 'ab-vide' }, TA.butinVide)]));
    }
  }

  // --- Fins de l'abordage ------------------------------------------------------------------
  function verserButin(etat, butin) {
    const x = etat.expedition;
    for (const id of ['ferraille', 'minerai', 'echantillons', 'donnees']) x.cargaison[id] = (x.cargaison[id] || 0) + (butin[id] || 0);
    if (butin.batterie) ajouterConsommable(etat, 'batterie', butin.batterie);
    if (butin.stimpak) ajouterConsommable(etat, 'stimpak', butin.stimpak); // E8 : plafonné
    etat.journaux = [...new Set([...(etat.journaux || []), ...butin.journaux])];
    etat.plans = [...new Set([...(etat.plans || []), ...butin.plans])];
  }
  // Aucune des deux vues n'a pu se charger : on sort avec ce qui est déjà ramassé.
  function sortirSansVue() {
    partie.modifier((etat) => {
      const x = etat.expedition, a = x?.abordage;
      if (!a) return;
      verserButin(etat, { ...butinVide(), ...a.butin });
      if (a.pv > 0) x.pvHeros = a.pv;
      x.abordage = null;
    });
    partie.sauverMaintenant();
    retour();
  }
  function quitter(gagne) {
    const exp = partie.etat?.expedition;
    if (!exp || exp !== ex || !exp.abordage) return null;
    const { etat: e, persistant } = ab.exporter();
    const butin = e.butin;
    partie.modifier((etat) => {
      const x = etat.expedition;
      x.epaves[String(p.graine)] = { ...persistant, ...qui() };
      if (gagne) {
        verserButin(etat, butin);
        x.pvHeros = e.pv >= ab.heros.pvMax ? null : e.pv;
      } else {
        x.pvHeros = Math.max(1, Math.round(ab.heros.pvMax * HEROS_PIED.blesseApresChute));
      }
      x.abordage = null;
    });
    partie.sauverMaintenant();
    return butin;
  }
  function listeRapport(butin, signe = '+') {
    const l = [];
    const N = TA.nomsButin;
    for (const id of ['ferraille', 'minerai', 'echantillons', 'donnees']) if (butin[id] > 0) l.push(el('li', { class: 'effet-gain' }, svg(ICONES[id], 'viewBox="0 0 24 24" class="icone"'), `${signe}${butin[id]} ${N[id]}`));
    for (const id of ['stimpak', 'batterie']) if (butin[id] > 0) l.push(el('li', { class: 'effet-gain' }, `${signe}${butin[id]} ${N[id]}`));
    const maj = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    for (const j of butin.journaux) l.push(el('li', { class: 'effet-gain' }, `${maj(N.journal)} : « ${JOURNAUX.find((x) => x.id === j)?.titre || j} »`));
    for (let k = 0; k < butin.plans.length; k++) l.push(el('li', { class: 'effet-gain' }, maj(N.plan)));
    return l;
  }
  function sortieSas() {
    const blesse = ab.heros.pv < ab.heros.pvMax * 0.5, mot = epave.habite ? '' : dernierMot(epave, ab.ouverts);
    const butin = quitter(true);
    if (!butin) return;
    if (epave.habite) { if (poste?.dedans) { revenu = false; rentrerABord(butin, ''); } else retour(); return; } // une visite : rien à compter
    const aBord = Boolean(poste?.dedans), suite = () => { if (aBord) rentrerABord(butin, mot); else retour(); }; revenu = false;
    const lignes = listeRapport(butin);
    const journaux = butin.journaux.map((id) => JOURNAUX.find((x) => x.id === id)).filter(Boolean);
    ecrans.fenetre({
      titre: TA.retour.titre,
      classe: 'fenetre-abordage',
      contenu: el('div', { class: 'ab-rapport' },
        el('h3', {}, TA.retour.rapporte),
        lignes.length ? el('ul', { class: 'liste-effets' }, lignes) : el('p', { class: 'texte-secondaire' }, TA.retour.rien),
        journaux.map((j) => el('blockquote', { class: 'ab-journal-texte' }, el('strong', {}, j.titre), el('p', {}, j.texte))),
        lignes.length ? el('p', { class: 'texte-secondaire' }, TA.retour.versCargaison) : null,
        blesse ? el('p', { class: 'texte-alerte' }, TA.retour.blesse) : null,
        aBord ? null : el('p', { class: 'ab-dernier-mot' }, mot)), // à bord, Kael le dit lui-même
      actions: [{ texte: TA.retour.continuer, principal: true, action: (fermer) => { fermer(); suite(); } }],
    });
    const dlg = document.querySelector('dialog.fenetre-abordage');
    dlg?.addEventListener('close', () => { if (ecrans.actuel === 'abordage') suite(); }, { once: true });
  }
  function chute() {
    // La chute compte tout de suite (recharger la page ne l'évite pas) ; quelques instants pour
    // voir le héros tomber, puis l'écran de chute.
    const butin = quitter(false);
    if (!butin) return;
    if (enVisiere) visiere.fin();
    setTimeout(() => {
      if (!ab || partie.etat?.expedition !== ex) return;
      const lignes = listeRapport(butin, '−').map((li) => { li.className = 'effet-perte'; return li; });
      ecrans.fenetre({
        titre: TA.chute.titre,
        classe: 'fenetre-abordage fenetre-chute-heros',
        contenu: el('div', { class: 'ab-rapport' },
          el('p', { class: 'panneau-recit' }, TA.chute.texte),
          el('h3', {}, TA.chute.perdu),
          lignes.length ? el('ul', { class: 'liste-effets' }, lignes) : el('p', { class: 'texte-secondaire' }, TA.chute.rien)),
        actions: [{ texte: TA.chute.continuer, principal: true, action: (fermer) => { fermer(); retour(); } }],
      });
      const dlg = document.querySelector('dialog.fenetre-chute-heros');
      dlg?.addEventListener('close', () => { if (ecrans.actuel === 'abordage') retour(); }, { once: true });
    }, 1700);
  }

  function arreter() {
    if (doigt) { doigt.finPleinEcran(); doigt.lacherTout(); doigt.maj(); }
    if (document.pointerLockElement) document.exitPointerLock();
    stop?.(); stop = null;
    while (retraits.length) retraits.pop()();
    if (ab && ex?.abordage && partie.etat?.expedition === ex) partie.sauverMaintenant();
    retirerAvant?.(); retirerAvant = null;
    ab = null;
    if (enVisiere) { visiere?.liberer(); hoteVisiere.hidden = true; }
    if (poste?.actif) { if (poste.dedans) visiere?.liberer(); poste.arreter(); hoteVisiere.hidden = true; }
    hotePoste.hidden = true;
  }

  return {
    element,
    entrer() {
      const x = partie.etat?.expedition;
      if (!x?.abordage) { retour(); return; }
      if (enSignal(x.abordage) && vueEpave() !== 'visiere') { renoncer(); retour(); return; } // sans la vue 3D, un signal se traite sur la carte
      fond.mode?.('expedition');
      const j = ++jeton;
      poserPied(element, hotePoste);
      message.hidden = false;
      const vol = Boolean(x.abordage.poste && !x.abordage.vis) && vueEpave() === 'visiere';
      const porte = vueEpave() === 'visiere' ? creerSas(vol ? enSignal(x.abordage) ? TP.sasSignal : TP.sas : TV.sas) : null;
      // Prise ici, pendant le clic : le navigateur ne la donne pas sans geste du joueur.
      if (porte && matchMedia('(pointer: fine)').matches) { try { document.documentElement.requestPointerLock?.()?.catch?.(() => {}); } catch { /* la visière la proposera */ } }
      if (porte && doigt && (vol || (reglages.valeurs.combatEpave !== 'tour' && !x.abordage.h))) doigt.pleinEcran();
      sas = porte;
      message.classList.remove('passe');
      message.replaceChildren(porte ? porte.element : el('p', { class: 'exp-chargement' }, TA.chargement));
      const lancer = async () => {
        enVisiere = vueEpave() === 'visiere';
        if (enVisiere) {
          try { await preparerVisiere(); if (vol && j === jeton) { creerLePoste(); await poste.preparer(visiere, (k) => sas?.avancer(0.6 + k * 0.4), { graine: x.abordage.graine, sorte: x.abordage.graine % 3, coque: modeleVaisseau(), passage: PASSAGES_ORDRE[(x.abordage.j || 0) - 1], chez: x.abordage.l === 1 && x.profondeur === 1 && x.dureeMs < 90000 ? batimentsDebout(partie.etat) : null, signal: x.abordage.j ? 'passage' : x.abordage.l ? 'large' : x.abordage.ob ? sceneIndice(x.abordage.ob) : x.abordage.n ? 'nid' : x.abordage.d ? 'debris' : SIGNAUX[(x.abordage.s || 0) - 1]?.id || '', lots: x.abordage.d?.l.length, boss: x.abordage.n > 1 ? GRANDS[x.abordage.n - 1] : '', nom: x.abordage.n > 1 ? TEXTES_BOSS.types[GRANDS[x.abordage.n - 1]].nom : '', nef: Boolean(x.abordage.h) && !habiteDe(x.abordage.h - 1).station, station: x.abordage.h ? habiteDe(x.abordage.h - 1).nom : '', dehors: x.abordage.h ? habiteDe(x.abordage.h - 1).id : '', espece: ESPECES_PAR_SECTEUR[Math.min(ESPECES_PAR_SECTEUR.length, lieuParGraine(x.graine)?.secteur || 1 + Math.floor((x.profondeur - 1) / 5)) - 1] }); await chargerLesGens(x.abordage); if (j === jeton) demarrerPoste(); return; } if (partie.etat.expedition?.abordage) await chargerLesGens(partie.etat.expedition.abordage); if (j === jeton) demarrer(); return; } catch (e) {
            console.info('Visière :', e);
            visiereEnPanne = true; enVisiere = false; visiere?.liberer();
            if (j === jeton) { hoteVisiere.hidden = true; ecrans.refus(TV.echec, 5000); if (enSignal(x.abordage)) { renoncer(); retour(); return; } }
          }
        }
        await preparerRendu();
        if (j === jeton) demarrer();
      };
      lancer().then(() => {
        if (j !== jeton) return;
        if (!porte || !enVisiere) { message.hidden = true; return; }
        // L'épave est là, derrière la porte : elle s'ouvre, on passe le seuil.
        message.classList.add('passe');
        jouerSon('porte');
        porte.ouvrir().then(() => { if (j === jeton) { message.hidden = true; message.replaceChildren(); } });
      }, () => {
        if (j !== jeton) return;
        message.replaceChildren(el('h2', {}, TEXTES.console.webglTitre), el('p', {}, TA.chargementEchec),
          el('button', { class: 'bouton bouton-principal', type: 'button', onclick: () => location.reload() }, TA.recharger),
          el('button', { class: 'bouton', type: 'button', onclick: sortirSansVue }, TA.sortir));
      });
    },
    sortir() {
      jeton++;
      message.hidden = true;
      arreter();
    },
    // Essais automatiques.
    get pret() { return Boolean(stop); },
    get ab() { return ab; },
    get poste() { return poste?.actif ? poste : null; },
    // En combat : dans la visière, on peut être dans une salle occupée sans être repéré.
    get enCombat() { return Boolean(enVisiere ? visiere?.enCombat : ab?.enCombat); },
    get visiere() { return enVisiere ? visiere : null; },
    get epave() { return epave; },
    get rendu() { return rendu; },
    versEcran(x, y, h = 1) {
      const e = rendu.versEcran(x, y, h);
      const r = scene.getBoundingClientRect();
      return { x: e.x + r.left, y: e.y + r.top };
    },
    set fluiditeAuto(oui) { fluiditeAuto = Boolean(oui); if (!fluiditeAuto) rendu?.remettre(); },
    simuler(dt, n = 1) { for (let k = 0; k < n && ab && !fenetreOuverte(); k++) { ab.maj(dt); } },
    mesurerImage() { image(0); },
  };
}
