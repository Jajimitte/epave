// Écran d'expédition (E2 à E4) : explorer une galaxie, sauter vers la suivante, combattre.
//
// L'expédition en cours vit dans partie.etat.expedition (voir sauvegarde.js) ; ce module
// régénère la galaxie depuis sa graine, puis tient en mémoire ce qui change à chaque image
// (position, vitesse, brouillard) et le recopie dans l'état juste avant chaque écriture
// (partie.avantEcriture). Les événements notables (sondage, choix, visite) passent par
// partie.modifier, donc sont sauvegardés tout de suite.
//
// - nouvelleExpedition(graine, profondeur) -> état d'expédition neuf, vaisseau au départ,
//   soute de carburant pleine (capaciteSoute()).
// - creerExpedition({ terminer }) -> écran { element, entrer, sortir, ... }.
//   terminer(bilan) est appelé après confirmation de « Rentrer à la base », une fois la
//   cargaison déchargée dans les réserves de la base et l'expédition effacée (la soute n'est
//   pas gardée : elle sera pleine au prochain départ).
//
// Déplacement : les deux modes en même temps, via entree.js. Toucher/cliquer un point :
// le vaisseau y va seul (repère de destination) ; toucher un point d'intérêt ou une sortie :
// il va s'y amarrer puis ouvre son panneau. Clavier et joystick : pilotage direct, qui
// annule la destination. Le vaisseau accélère et freine en douceur. Croisière : en tenant
// le même cap, la vitesse monte doucement (VAISSEAU.croisiere) et retombe en approche.
// Pas de bordure : au-delà du disque commence la zone morte (vide ; annoncée à l'entrée et
// à la sortie ; un repère au bord de l'écran montre la galaxie et sa distance).
// Scanner : lève le brouillard dans son rayon ; un point est d'abord un « ? » (détecté au
// bord du scanner), puis identifié plus près. Radar (module du vaisseau, niveau donné par
// vaisseau.js) : à chaque balayage, une onde part du vaisseau ; les trois choses non
// détectées les plus proches dans sa portée ont un repère au bord de l'écran (direction,
// distance, « inconnu »), qu'on touche pour y aller. Rien dans la zone morte.
// Zoom : molette, pincement, boutons + et -, touches ; champ visible mémorisé (réglages).
// Distorsion (E2c, distorsion.js) : bouton à l'écran et touche (F par défaut). Charge,
// puis très grande vitesse ; on tourne doucement, on ne freine pas net. Elle s'arrête quand
// on rappuie, quand un point encore inconnu passe à moins de DISTORSION.coupure (message
// « Distorsion coupée : signal proche »), à l'arrivée d'une destination (sortie anticipée,
// puis approche normale) et en sortant de la galaxie (on peut la relancer dans la zone
// morte). Toucher un point lointain ou un repère (au-delà de DISTORSION.seuilAuto) la lance
// d'elle-même. Le scanner balaie tout le segment parcouru entre deux images (aucun trou
// dans le brouillard) ; le radar balaie plus souvent. La caméra suit sans retard.
// Temps, contamination : comptés seulement quand l'écran est visible et qu'aucun panneau
// n'est ouvert (zone morte comprise).
// Tir (E2f.2, revu en E4) : le bouton Tir ou sa touche (G) l'active ou le coupe, pour les
// cibles passives (nids, et astéroïdes au laser minier). Coupé en distorsion et dans la zone
// morte. Un rocher détruit donne du minerai (cargaison) ; les rochers détruits sont gardés
// dans ex.rochers (ids séparés par « ; ») et ne reviennent pas.
// Sauts (E3, saut.js, saut3d.js, panneauxProfondeur.js) : le panneau d'une sortie (ouvert à
// l'approche, ou par la touche Interagir près d'elle) propose « Sauter ». À la confirmation,
// le saut est payé et l'expédition passe dans la galaxie de destination en une seule
// écriture (un rechargement reprend là-bas) ; puis l'animation (2 à 3 s, propre au type de
// sortie, un appui la passe) se joue sur l'ancienne galaxie, la nouvelle se charge sous
// l'éclat final. Pendant l'animation, tout est bloqué (comme avec une fenêtre ouverte), la
// distorsion et le tir sont coupés, et les ennemis lâchent prise (aucun coup ne porte) ; ceux de
// l'ancienne galaxie disparaissent au chargement de la nouvelle. Profondeur (data/profondeur.js) : la contamination monte un peu plus
// vite plus profond ; l'onglet « Secteur » (EC) montre le secteur et ses indices et ouvre la
// Cartographie des secteurs (cartographie.js), l'onglet « Journal » le journal du chapitre. Gardien (paliers 5, 10, 15) et Source (palier 20) : identifiés dès
// l'arrivée, avec un repère au bord de l'écran tant qu'ils ne sont pas visités.
// Rayon tracteur (RT, tracteurExpedition.js, tracteur3d.js) : le grappin de bord ramasse seul
// les débris près des épaves ; une épave légendaire se remorque jusqu'au faisceau de la base
// (vitesse réduite, ni croisière, ni distorsion, ni saut). État dans ex.tracteur et ex.debris.
// Combat (E4, combat.js, combat3d.js, combatHud.js) : le tir devient celui des armes montées
// (partie.etat.vaisseau.armes). Le tir automatique (option, activé par défaut) vise et tire
// seul sur les ennemis agressifs ; le Tir (G) garde son rôle pour les cibles passives (nids,
// et astéroïdes si un laser minier est monté : le canon ne mine pas). Coque et bouclier
// (statsVaisseau) : barres dans la console, hologramme abîmé ; le bouclier se recharge après
// quelques secondes sans dégâts, la coque seulement à la base (au retour, gratuitement). État du
// combat dans ex.combat (recopié avant chaque écriture). Coque à 0 : le vaisseau explose,
// écran « Vaisseau perdu », la cargaison est perdue, retour à la base et bilan.
// Boss (E9, boss.js, boss3d.js, bossHud.js, panneauxBoss.js) : nid-mère (un par galaxie) et
// gardien (paliers 5, 10, 15). Le panneau du boss s'ouvre une fois à son approche (« Affronter »
// : le vaisseau se place à portée) ; tout près, le combat s'engage seul. Barre de vie en haut
// de l'écran. Nid-mère détruit : +1 noyau dans les réserves de la base, galaxie éteinte (fond
// gris et froid, ennemis affaiblis). Gardien abattu : sa balise est posée (elle n'est plus posée
// à l'arrivée, règle provisoire d'E3).
// Prises (prises.js) : un essaim vaincu, un nid détruit, une épave fouillée ou un gardien abattu
// paient tout de suite en matériaux.
// Abordage (E5, ecranAbordage.js) : le bouton « Aborder » d'une épave passe à l'écran
// d'abordage ; tant que ex.abordage existe, entrer ici renvoie là-bas (rechargement compris).
// Crises (E10, crisesExpedition.js) : déclenchées à l'arrivée et une fois par seconde ; la
// crise peut bloquer le saut (sauter() et le panneau de sortie) et la distorsion ; la cible
// d'une quête de remède a un repère « Quête » (majRepereSpecial) et un losange sur la minicarte.
// Secteurs (EC, chapitreExpedition.js, secteurs.js) : les galaxies des secteurs ont leurs
// objectifs (indices vers le gardien) : panneau d'objectif, repère « Indice » ; les sorties
// mènent dans le secteur, certaines verrouillées (gardien pas encore localisé, secret
// inconnu) ; le gardien du repaire abattu libère le secteur. L'onglet « Secteur » ouvre la
// Cartographie des secteurs, l'onglet « Journal » (touche J) le journal du chapitre.

import { enPoche } from './rescapes.js';
import { el, svg, nombre, duree } from './outils.js';
import { MINICARTE, FLUIDITE } from '../data/rendu3d.js';
import { ecrans } from './ecrans.js';
import { entree } from './entree.js';
import { horloge } from './horloge.js';
import { fond } from './fond.js';
import { partie } from './sauvegarde.js';
import { reglages } from './reglages.js';
import { ICONES } from './icones.js';
import { genererGalaxie } from './galaxie.js';
import { Brouillard } from './brouillard.js';
import { creerConsole } from './console.js';
import { creerMinicarte } from './minicarte.js';
import { ouvrirOptions } from './options.js';
import { radar, capaciteSoute, modeleVaisseau } from './vaisseau.js';
import { optionsPoste, lieux } from './escales.js';
import { ESCALES } from '../data/cockpit.js';
import { deriver } from './alea.js';
import { STATION, TEXTES_EQUIPAGES as TE } from '../data/equipages.js';
import { majConsoleVaisseau, kaelReagit } from './consoleVaisseau.js';
import { statsVaisseau } from './statsVaisseau.js';
import { creerDistorsion } from './distorsion.js';
import { creerFluidite } from './fluidite.js';
import { studioDisponible } from './studio3d.js';
import { ouvrirPanneauPoi, appliquerSignal } from './panneaux.js';
import { SIGNAUX } from '../data/evenements.js';
import { nouvelAbordage, vueEpave } from './ecranAbordage.js';
import { conversationsSansVue } from './vaisseauHabite.js';
import { ouvrirPanneauSortie, ouvrirPanneauProfondeur } from './panneauxProfondeur.js';
import { appliquerSaut, creerAnimationSaut } from './saut.js';
import { palier, estGardien, estSource, profondeurMax } from './profondeur.js';
import { ouvrirCartographie } from './cartographie.js'; // EC : la carte des secteurs remplace La descente
import { ouvrirJournal } from './journalChapitre.js'; // EC : journal du chapitre (touche J)
import { creerChapitreExpedition } from './chapitreExpedition.js'; // EC : objectifs, indices, gardien
import { creerTracteurExpedition } from './tracteurExpedition.js'; // RT
import { creerTracteur3D } from './tracteur3d.js';
import { TEXTES_TRACTEUR, REMORQUAGE } from '../data/tracteur.js';
import { TEXTES_PROFONDEUR } from '../data/textesProfondeur.js';
import { RESSOURCES } from '../data/ressources.js';
import { TEXTES } from '../data/textes.js';
import { SAUVEGARDE } from '../data/regles.js';
import { VAISSEAU, SCANNER, CAMERA, CONTAMINATION, TYPES_POI, SORTIES, RADAR, ZONE_MORTE, DISTANCES, DISTORSION, TIR } from '../data/galaxies.js';
import { ARMES } from '../data/armes.js';
import { creerCombat } from './combat.js';
import { jouerSon } from './sons.js';
import { sonsCombat } from './sonsJeu.js'; // ES : bruitages du combat
import { ESPECES } from '../data/especes.js'; // les visages de l'essaim, un par secteur
import { creerCombat3D } from './combat3d.js';
import { creerCombatHud } from './combatHud.js';
import { TEXTES_COMBAT as TC } from '../data/textesCombat.js';
import { RETOURS, DEFENSE, ENNEMIS } from '../data/ennemis.js';
import { creerBoss3D } from './boss3d.js';
import { creerBossHud, nomBoss } from './bossHud.js';
import { ouvrirPanneauBoss } from './panneauxBoss.js';
import { TEXTES_BOSS as TB } from '../data/textesBoss.js';
import { ETEINTE, BOSS } from '../data/boss.js';
import { creerHerosExpedition } from './herosExpedition.js';
import { modificateurs } from './modificateurs.js';
import { creerCrisesExpedition } from './crisesExpedition.js'; // E10 : crises de campagne
import { serviceActif } from './phareVivant.js';
import { quantites, epavesDues } from './prises.js';
import { TEXTES_PRISES as TPR } from '../data/prises.js';
import { TEXTES_CRISES } from '../data/crises.js';

const T = TEXTES.expedition;
const RES_CARGO = RESSOURCES.filter((r) => !r.soute && r.id !== 'noyaux').map((r) => r.id);
const moinsAnim = matchMedia('(prefers-reduced-motion: reduce)');
// Distance au carré de (px, py) au segment (ax, ay)-(bx, by).
function distSegment2(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = ax + dx * t - px, ey = ay + dy * t - py;
  return ex * ex + ey * ey;
}

// « 1 échantillon », « 2 échantillons ».
const nomQuantite = (id, q) => { const r = RESSOURCES.find((x) => x.id === id); return q === 1 && r.singulier ? r.singulier : r.nom.toLowerCase(); };

export function nouvelleExpedition(graine, profondeur = 1) {
  const g = genererGalaxie(graine, profondeur);
  const cargaison = {};
  for (const r of RESSOURCES) if (!r.soute) cargaison[r.id] = 0;
  return {
    graine, profondeur,
    x: g.depart.x, y: g.depart.y, angle: Math.atan2(-g.depart.y, -g.depart.x),
    brouillard: '', pois: '', sorties: '',
    cargaison, carburant: capaciteSoute(),
    contamination: 0, dureeMs: 0, commenceLe: horloge.maintenant(),
    galaxies: 1, plusProfond: profondeur, departProfondeur: profondeur, // E3 : parcours
    prises: [], // épaves fouillées déjà payées (prises.js)
  };
}

export function texteDistance(d) {
  const x = d * DISTANCES.facteur;
  const arrondi = x < 1000 ? Math.round(x / 10) * 10 : x < 100000 ? Math.round(x / 100) * 100 : Math.round(x / 1000) * 1000;
  return `${nombre(arrondi)} ${DISTANCES.unite}`;
}

function niveauContamination(c) {
  let n = CONTAMINATION.seuils[0];
  for (const s of CONTAMINATION.seuils) if (c >= s.de) n = s;
  return n;
}

// Avec la vue 3D, la carte ne se montre plus : on choisit sa route depuis le poste. (EPAVE_CARTE : les essais de la carte elle-même.)
const sansCarte = () => vueEpave() === 'visiere' && !window.EPAVE_CARTE;
// Pendant un saut (E3), tout est bloqué comme quand une fenêtre est ouverte.
let sautActif = false;
const fenetreOuverte = () => sautActif || Boolean(document.querySelector('dialog[open]'));
const TP = TEXTES_PROFONDEUR;
const SPECIAUX = ['gardien', 'source'];
const FLECHE = '<path d="M4 12h13M12 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
// Écho d'une sortie : flèche courte et deux ondes derrière elle (elles pulsent, voir CSS).
const FLECHE_ECHO = '<path d="M10 12h9M15 7l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
  + '<path class="onde" d="M7 8a6 6 0 0 0 0 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
  + '<path class="onde onde-2" d="M3.5 5.5a10 10 0 0 0 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
const bornerChamp = (c) => Math.min(CAMERA.champMax, Math.max(CAMERA.champMin, c));

export function creerExpedition({ terminer }) {
  let herosExp = null; // E8 : le héros en expédition (herosExpedition.js), créé après la console
  // --- Interface --------------------------------------------------------------------
  const canvas = el('canvas', { class: 'exp-canvas' });
  const calqueEtiquettes = el('div', { class: 'exp-etiquettes', 'aria-hidden': 'true' });
  const messageScene = el('div', { class: 'exp-message', hidden: true });
  const carte = el('div', {
    class: 'exp-carte', tabindex: '0', 'data-focus-initial': '', role: 'application',
    'aria-label': T.aideCarte, 'aria-roledescription': 'carte',
  }, canvas, calqueEtiquettes, messageScene);

  const ihm = creerConsole({
    deplacer: () => armerDeplacer(),
    stop: () => arreter(),
    interagir: () => examinerProche(),
    radar: () => { if (!fenetreOuverte() && g) { tRadar = 0; balayer(); } },
    tir: () => { if (!fenetreOuverte() && g) basculerTir(); },
    distorsion: () => { if (performance.now() - toucheDistorsionLevee > 700) basculerDistorsion(); },
    zoomPlus: () => zoomer(CAMERA.pas),
    zoomMoins: () => zoomer(1 / CAMERA.pas),
    rentrer: () => demanderRetour(),
    galaxie: () => ouvrirInfosGalaxie(),
    cargaison: () => ouvrirCargaison(),
    options: () => { if (!fenetreOuverte()) ouvrirOptions(); },
    aide: () => ouvrirAide(),
    echelleCarte: () => { minicarte.basculer(); },
  });
  const E = ihm.el;
  herosExp = creerHerosExpedition({
    ihm, profondeur: () => g?.profondeur || 1, enPause: () => fenetreOuverte() || !g || chuteEnCours,
    // Le portrait est sous le bouton « Sauter » : un clic de trop pendant le saut n'ouvre pas la fiche.
    enSaut: () => Boolean(saut),
    reparer: (part) => { const n = combat.reparer(part); aSauver = true; return n; },
    coqueIntacte: () => combat.coque >= combat.max().coque - 0.5,
  });
  // Temps de l'expédition : « mm:ss » (journal) ou « h:mm:ss » au-delà d'une heure.
  const deux = (n) => String(n).padStart(2, '0');
  const horodate = () => {
    const s = Math.floor((ex?.dureeMs || 0) / 1000);
    const h = Math.floor(s / 3600);
    return h ? `${h}:${deux(Math.floor(s / 60) % 60)}:${deux(s % 60)}` : `${deux(Math.floor(s / 60))}:${deux(s % 60)}`;
  };
  ihm.definirHorodateur(horodate);
  const { bGalaxie, nomGalaxie, metaGalaxie, valContamination, niveau, rempli, jauge, valSoute, cellules, soute, cargo, valeursCargo, bAction, libelleAction, toucheAction } = E;
  const bDistorsion = ihm.boutons.distorsion;
  const bZoomPlus = ihm.boutons.zoomPlus, bZoomMoins = ihm.boutons.zoomMoins;
  const bInteragir = ihm.boutons.interagir;
  const minicarte = creerMinicarte(E.miniCanvas, { designer: (x, y) => { if (!fenetreOuverte() && g) { cible = { x, y, objet: null }; rendu?.marquerClic(x, y); distorsionAuto(); } } });

  // Distorsion au doigt : le bouton réagit au lever du doigt (touché par le second pouce
  // pendant que l'autre tient le joystick, le navigateur n'envoie pas toujours de « click »).
  let doigtDistorsion = null, toucheDistorsionLevee = -1e9;
  bDistorsion.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') doigtDistorsion = e.pointerId; });
  bDistorsion.addEventListener('pointercancel', () => { doigtDistorsion = null; });
  bDistorsion.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || e.pointerId !== doigtDistorsion) return;
    doigtDistorsion = null;
    const r = bDistorsion.getBoundingClientRect();
    if (e.clientX < r.left - 8 || e.clientX > r.right + 8 || e.clientY < r.top - 8 || e.clientY > r.bottom + 8) return;
    toucheDistorsionLevee = performance.now();
    basculerDistorsion();
  });

  // Repères au bord de l'écran (radar, galaxie vue de la zone morte) et bandeau d'annonce.
  const calqueReperes = el('div', { class: 'exp-reperes' });
  const bandeauTitre = el('strong', {});
  const bandeauTexte = el('span', {});
  const bandeau = el('div', { class: 'exp-bandeau', role: 'status', 'aria-live': 'polite' }, bandeauTitre, bandeauTexte);
  const hud = ihm.hud;
  const element = el('section', { id: 'ecran-expedition', class: 'ecran', 'aria-label': T.titre }, carte, calqueReperes, bandeau, hud);
  // E3 : onglet « Descente » (profondeur toujours affichée ; ouvre La descente) et voile de
  // l'éclat du saut (couleur propre au type de sortie).
  // EC : l'onglet montre le secteur (« Secteur 1 · 3/6 » : indices) et ouvre la Cartographie
  // des secteurs ; l'onglet Journal (touche J) ouvre le journal du chapitre.
  const valProfondeur = el('strong', { class: 'descente-valeur' }, '1');
  const valIndices = el('span', { class: 'descente-max', 'aria-hidden': 'true' }, '');
  const bDescente = el('button', { class: 'onglet onglet-court onglet-descente', type: 'button', title: TP.descente.boutonAide,
    onclick: () => { if (!fenetreOuverte() && g) ouvrirCartographie({ actuelle: ex?.graine }); } },
  svg(ICONES.balise, 'viewBox="0 0 24 24" class="icone"'), el('span', { class: 'descente-mot' }, TP.descente.bouton), valProfondeur, valIndices);
  const bJournal = el('button', { class: 'onglet onglet-court onglet-journal', type: 'button', title: TP.descente.journalAide,
    onclick: () => { if (!fenetreOuverte() && g) ouvrirJournal(); } }, TP.descente.journal);
  E.onglets.append(bDescente, bJournal);
  const aidePasser = el('p', { class: 'saut-passer', hidden: true }, TP.saut.passer);
  const voileSaut = el('div', { class: 'saut-voile', hidden: true, 'aria-hidden': 'true' });
  carte.append(voileSaut, aidePasser);
  const hudCombat = creerCombatHud({ ihm, parent: element, calqueReperes });
  const hudBoss = creerBossHud({ parent: element, profondeur: () => g?.profondeur || 1 });

  // Rendu 3D : Three.js est chargé à la première expédition (le titre et la base n'en ont
  // pas besoin). Sans WebGL, un message clair remplace la scène.
  let rendu = null;
  let chargementRendu = null;
  let jeton = 0;
  let enCours = false;

  // --- État en mémoire --------------------------------------------------------------
  let ex = null;          // partie.etat.expedition
  let g = null;           // galaxie générée
  let brouillard = null;
  let etatsPois = null;   // Uint8Array : 0 inconnu, 1 détecté, 2 identifié, 3 visité
  let etatsSorties = null;
  const v = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, poussee: 0, boost: 0 };
  let vitesseBase = VAISSEAU.vitesseMax; // E7a : vitesse normale des moteurs (statsVaisseau)
  const cam = { x: 0, y: 0 };
  let cible = null;       // { x, y, objet: { genre: 'poi'|'sortie', ref } | null, radar?: { genre, ref } }
  let trainee = [];
  let tTrainee = 0;
  let dernierScan = null;
  let tSauvegarde = 0;
  let aSauver = false;
  let proche = null, procheLoin = false; // objet à examiner ; procheLoin : il faut d'abord s'en approcher
  const sortiesProches = new Set(); // sorties dont le panneau s'est déjà ouvert à cette approche
  let tAnim = 0;
  let stop = null, joystick = null, retirerDesignation = null, retirerAvant = null;
  const retraits = [];
  let afficheContamination = -1;
  let decalage = 0;
  let zoneLibre = { g: 0, d: 0, h: 0, b: 0 };
  let scenePois = [], sceneSorties = [];
  // Croisière : 0 (vitesse normale) à 1 (pleine croisière) ; cap tenu depuis tCap secondes.
  let croisiere = 0, capRef = null, tCap = 0;
  // Distorsion ; points qui ont déjà coupé la distorsion (ou étaient tout près au lancement).
  const dist = creerDistorsion();
  const signales = new Set();
  let etatBouton = '';
  // Caméra : écart avec le vaisseau, lissé (aucun retard dû à la vitesse, même en distorsion).
  const ecartCam = { x: 0, y: 0 };
  // Zoom : champ visible (unités du monde sur le plus petit côté), visé et affiché.
  let rapproche = 0, tRapproche = 0, zoomLibre = false; // vue rapprochée en combat (CAMERA.combat)
  let champ = bornerChamp(reglages.valeurs.champ), champVise = champ, minuterieZoom = null;
  // Zone morte et radar.
  let zoneMorte = false;
  let tRadar = 0, ageImpulsion = 1;
  let reperes = [];       // [{ genre, ref, bouton, ... }]
  let echos = [];         // écho des sorties (même forme que reperes)
  let repereGalaxie = null;
  let obstacleBandeau = null;
  let minuterieBandeau = null;
  // Fluidité (E2e, src/fluidite.js) : compteur d'i/s et allègement automatique (sans halo, puis
  // définition plus basse, E2e.2), sans rien demander. fluiditeAuto : coupée par les mesures.
  const fluidite = creerFluidite();
  let fluiditeAuto = true;
  // Boost (E2e) : action maintenue (Maj, ou bouton au doigt) ; boost lissé de 0 à 1 (effet).
  let boostVoulu = false;
  // Paramètres de l'image passés au rendu : un seul objet, réutilisé (rien de créé par image).
  const sceneRendu = { distorsion: { charge: 0, intensite: 0, eclair: 0 }, impulsion: null, vibration: DISTORSION.vibration, tir: { cible: null } };
  const impulsionRendu = { age: 0, rayon: 0 };
  const refsReperes = [], refsEchos = [];
  // Étiquettes et repères ne se recouvrent pas : les panneaux, les repères (image précédente)
  // et le bandeau sont des obstacles pour les noms des objets.
  const obstaclesEtiquettes = [];
  const journal = { x0: 0, x1: 0, bas: 0, h: 0, n: -1 };

  function synchroniser(etat) {
    if (!etat.expedition || etat.expedition !== ex || !g) return;
    ex.x = Math.round(v.x * 10) / 10;
    ex.y = Math.round(v.y * 10) / 10;
    ex.angle = Math.round(v.angle * 1000) / 1000;
    ex.brouillard = brouillard.encoder();
    ex.pois = Array.from(etatsPois).join('');
    ex.sorties = Array.from(etatsSorties).join('');
    ex.rochers = Array.from(rochersDetruits).join(';');
    ex.combat = combat.exporter();
    tracteurExp.exporter(ex); // RT
  }

  // E7a : rayon du scanner et vitesse selon les modules achetés au Chantier (et, E6, les
  // relu quand un bonus change).
  function majStatsVaisseau() {
    const sv = statsVaisseau(partie.etat);
    g.rayonScanner = sv.scannerPortee * g.particularite.scanner;
    vitesseBase = sv.vitesse;
    dist.croisiere = vitesseBase * VAISSEAU.croisiere.multiplicateur; // la distorsion rend la main à cette vitesse
  }
  function charger() {
    ex = partie.etat.expedition;
    g = galaxiePrete && galaxiePrete.graine === ex.graine && galaxiePrete.profondeur === ex.profondeur ? galaxiePrete : genererGalaxie(ex.graine, ex.profondeur);
    galaxiePrete = null;
    majStatsVaisseau();
    brouillard = new Brouillard(g.rayon);
    if (ex.brouillard) brouillard.decoder(ex.brouillard);
    etatsPois = new Uint8Array(g.pois.length);
    // Une partie d'avant les stations a un point de moins (la station est le dernier) : ses points visités le restent.
    if (ex.pois.length === g.pois.length || (ex.pois.length === g.pois.length - 1 && g.pois.at(-1).equipage >= STATION)) for (let i = 0; i < ex.pois.length; i++) etatsPois[i] = Number(ex.pois[i]);
    etatsSorties = new Uint8Array(g.sorties.length);
    if (ex.sorties.length === g.sorties.length) for (let i = 0; i < g.sorties.length; i++) etatsSorties[i] = Math.min(2, Number(ex.sorties[i]));
    // Position : partout, zone morte comprise ; remise au départ seulement si elle est absurde.
    const d = Math.hypot(ex.x, ex.y);
    if (!Number.isFinite(d) || d > ZONE_MORTE.limiteMonde) { v.x = g.depart.x; v.y = g.depart.y; } else { v.x = ex.x; v.y = ex.y; }
    v.vx = 0; v.vy = 0; v.angle = Number.isFinite(ex.angle) ? ex.angle : 0; v.poussee = 0;
    cam.x = v.x; cam.y = v.y;
    cible = null; trainee = []; dernierScan = null; proche = null; cleProche = ''; bAction.hidden = true;
    croisiere = 0; capRef = null; tCap = 0;
    dist.arreter(); signales.clear(); ecartCam.x = 0; ecartCam.y = 0;
    sortiesProches.clear();
    v.boost = 0; boostVoulu = false;
    rochersDetruits = new Set(typeof ex.rochers === 'string' && ex.rochers ? ex.rochers.split(';') : []);
    if (rendu) rendu.rochersDetruits = rochersDetruits;
    tirActif = false; majBoutonTir();
    chargerCombat();
    // Reprise à côté d'une sortie : son panneau ne se rouvre pas tout seul.
    for (const s of g.sorties) if (Math.hypot(s.x - v.x, s.y - v.y) < VAISSEAU.porteeSortie * 1.6) sortiesProches.add(s.i);
    scenePois = g.pois.map((p) => ({ p, etat: 0, visite: false }));
    sceneSorties = g.sorties.map((s) => ({ s, etat: 0 }));
    rendu?.galaxie(g, brouillard);
    minicarte.galaxie(g, brouillard, rendu?.peinture);
    nomGalaxie.textContent = g.nom;
    chapitreExp.arrivee(); // EC : galaxie du secteur visitée, objectifs marqués
    tracteurExp.arrivee(); // RT : débris, épave légendaire (là où on l'a laissée)
    metaGalaxie.textContent = chapitreExp.meta() || `${T.profondeur} ${g.profondeur} · ${g.taille.nom} · ${g.particularite.nom}`;
    bGalaxie.setAttribute('aria-label', `${g.nom}, ${metaGalaxie.textContent}. ${T.infosGalaxie}`);
    afficheContamination = -1;
    zoneMorte = Math.hypot(v.x, v.y) > g.rayon;
    viderReperes();
    tRadar = RADAR.intervalle; // premier balayage tout de suite
    rafraichirCargaison();
    herosExp.entrer(); // E8 : niveau, barre d'XP, kit de réparation
    if (!aBord) majConsoleVaisseau(ihm.el, () => mesurerDecalage()); // EV : hologramme du vaisseau piloté, portrait 3D du héros
    ihm.viderJournal();
    scanner(true);
    ihm.journal(TEXTES.console.arrivee.replace('{nom}', g.nom));
    // E3 : gardien et Source identifiés dès l'arrivée (bien visibles), profondeur affichée.
    for (const p of g.pois) if (SPECIAUX.includes(p.type) && etatsPois[p.i] < 2) { etatsPois[p.i] = 2; brouillard.reveler(p.x, p.y, g.rayonScanner * 0.8); }
    // Une station émet pour qui veut l'entendre : on sait tout de suite où elle est.
    for (const p of g.pois) if (p.equipage >= STATION && etatsPois[p.i] < 2) { etatsPois[p.i] = 2; brouillard.reveler(p.x, p.y, g.rayonScanner * 0.8); ihm.journal(TE.station.signale.replace('{nom}', p.nom), 'info'); }
    majOngletSecteur();
    tauxContamination = (CONTAMINATION.parMinute / 60) * palier(g.profondeur).contamination;
    if (repriseCombat) ihm.journal(TC.reprise, 'info');
    if (ex.note === 'arrivee') {
      annoncerArrivee();
      partie.modifier(() => { delete ex.note; });
    } else if (ex.note === 'migreeE2' || ex.note === 'migreeE2b') {
      annoncer(T.migreeTitre, T.migreeTexte, 6000);
      partie.modifier(() => { delete ex.note; });
    } else if (zoneMorte) annoncer(T.zoneMorteTitre, T.zoneMorteTexte);
    crisesExp.arrivee(); // E10 : crise (retour, déclenchement), cible de la quête
    payerEpaves(); // prises : les épaves fouillées depuis la dernière fois
  }

  // EC : onglet « Secteur n · indices/requis » (ou la profondeur, galaxie d'avant EC).
  function majOngletSecteur() {
    const Sct = chapitreExp.secteur;
    valProfondeur.textContent = Sct ? String(Sct.id) : String(g.profondeur);
    valIndices.textContent = Sct ? ` · ${chapitreExp.indices()}/${Sct.indicesRequis}` : `/${profondeurMax()}`;
    bDescente.setAttribute('aria-label', Sct ? `${TP.descente.secteurAria.replace('{nom}', Sct.nom).replace('{n}', chapitreExp.indices()).replace('{requis}', Sct.indicesRequis)}`
      : `${TP.descente.titre} : ${TP.descente.profondeur.replace('{n}', g.profondeur)} / ${profondeurMax()}`);
  }
  function annoncerArrivee() {
    if (chapitreExp.annoncerArrivee()) return; // EC : arrivée dans une galaxie du secteur
    const S = TP.saut;
    const n = g.profondeur;
    if (estSource(n)) annoncer(S.sourceTitre.replace('{n}', n), S.sourceTexte, 7000);
    else if (estGardien(n)) {
      // E9 : la balise se pose en abattant le gardien (plus à l'arrivée).
      const deja = partie.etat.descente?.balises?.includes(n);
      annoncer(TB.arriveeGardienTitre.replace('{n}', n), deja ? TB.arriveeGardienBalise : TB.arriveeGardien, 7000);
    } else annoncer(S.arriveeTitre.replace('{n}', n), S.arriveeTexte.replace('{nom}', g.nom).replace('{taille}', g.taille.nom).replace('{particularite}', g.particularite.nom), 5000);
  }

  // --- Saut (E3) ----------------------------------------------------------------------
  // saut = { anim, sortie, charge } pendant l'animation, sinon null.
  let saut = null, tauxContamination = CONTAMINATION.parMinute / 60, opaciteVoile = -1;
  const passerSaut = (e) => {
    if (!saut) return;
    if (e.type === 'keydown' && (e.repeat || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key))) return;
    saut.anim.passer();
  };
  function sauter(s) {
    if (saut || !g || !ex || partie.etat?.expedition !== ex || !g.sorties.includes(s)) return false;
    if (crisesExp.bloque('saut')) return false; // E10 : la Nécrose bloque le saut
    if (chapitreExp.verrou(s)) return false; // EC : gardien pas localisé, secret inconnu
    if (tracteurExp.bloque('saut')) return false; // RT : une épave en remorque
    let r = null;
    synchroniser(partie.etat);
    ex.combat = combat.exporter(); // coque et bouclier du moment, gardés par le saut
    const visites = visitesIci(ex.visites); // pour le bilan : points visités de toute l'expédition
    partie.modifier((etat) => { r = appliquerSaut(etat, s, g.graine); if (r.ok) etat.expedition.visites = visites; });
    if (!r?.ok) return false;
    partie.sauverMaintenant();
    ihm.journal(TP.saut.journal.replace('{nom}', s.destination.nom).replace('{n}', s.destination.profondeur), 'sortie');
    const anim = creerAnimationSaut({ type: s.type, depart: { x: v.x, y: v.y, angle: v.angle }, sortie: { x: s.x, y: s.y } });
    anim.rendu.i = s.i;
    saut = { anim, sortie: s, charge: false, galaxie: r.galaxie };
    rendu?.preparerFond(r.galaxie); // calculé par bandes pendant l'approche (pas d'à-coup à l'arrivée)
    sautActif = true;
    cible = null; dist.arreter(); croisiere = 0; v.vx = 0; v.vy = 0; v.boost = 0; boostVoulu = false;
    tirActif = false; majBoutonTir();
    if (modeDeplacer) armerDeplacer(false);
    bAction.hidden = true; proche = null; cleProche = '';
    voileSaut.dataset.type = s.type;
    voileSaut.hidden = false; opaciteVoile = -1;
    aidePasser.hidden = false; calqueReperes.hidden = true;
    window.addEventListener('keydown', passerSaut, true);
    carte.addEventListener('pointerdown', passerSaut);
    return true;
  }
  function avancerSaut(dt) {
    const ev = saut.anim.avancer(dt);
    // Les ennemis de la galaxie quittée lâchent prise (aucun tir, aucun coup) jusqu'au chargement.
    if (!saut.charge) combat.maj(dt, { peutTirer: false, ennemisActifs: false, tirActif: false, tirAuto: false });
    if (!saut.charge) {
      const a = saut.anim.vaisseau;
      v.x = a.x; v.y = a.y; v.angle = a.angle; v.vx = 0; v.vy = 0;
      v.poussee += (1.6 - v.poussee) * Math.min(1, dt * 4);
    }
    if (ev === 'charger') {
      saut.charge = true;
      aidePasser.hidden = true; calqueReperes.hidden = false;
      // La nouvelle galaxie (déjà générée par le paiement) se charge sous l'éclat.
      galaxiePrete = saut.galaxie;
      charger();
      fluidite.repartir();
    }
    const o = Math.round(saut.anim.rendu.eclat * 100) / 100;
    if (o !== opaciteVoile) { opaciteVoile = o; voileSaut.style.opacity = String(o); }
    if (ev === 'fin') finirSaut();
  }
  function finirSaut() {
    window.removeEventListener('keydown', passerSaut, true);
    carte.removeEventListener('pointerdown', passerSaut);
    voileSaut.hidden = true;
    aidePasser.hidden = true; calqueReperes.hidden = false;
    saut = null;
    sautActif = false;
    fluidite.repartir();
  }
  let galaxiePrete = null;

  // --- Cargaison, soute et contamination --------------------------------------------
  function rafraichirCargaison() {
    for (const id of RES_CARGO) {
      const n = ex.cargaison[id] || 0;
      valeursCargo[id].textContent = nombre(n);
      valeursCargo[id].parentElement.classList.toggle('vide', !n);
    }
    const contenu = RES_CARGO.filter((id) => ex.cargaison[id])
      .map((id) => `${ex.cargaison[id]} ${RESSOURCES.find((r) => r.id === id).nom.toLowerCase()}`).join(', ');
    cargo.setAttribute('aria-label', `${T.cargaison} : ${contenu || T.cargaisonVide}`);
    const cap = capaciteSoute();
    valSoute.textContent = `${ex.carburant}/${cap}`;
    soute.setAttribute('aria-valuemax', String(cap));
    soute.setAttribute('aria-valuenow', String(ex.carburant));
    soute.setAttribute('aria-valuetext', `${T.soute} : ${ex.carburant} sur ${cap}`);
    if (cellules.childElementCount !== cap) cellules.replaceChildren(...Array.from({ length: cap }, () => el('i')));
    [...cellules.children].forEach((c, k) => c.classList.toggle('pleine', k < ex.carburant));
    soute.classList.toggle('vide', !ex.carburant);
  }

  function animer(n, gain) {
    if (!n) return;
    n.classList.remove('gain', 'perte');
    void n.offsetWidth; // relance l'animation
    n.classList.add(gain ? 'gain' : 'perte');
  }

  function rafraichirContamination() {
    const c = Math.floor(ex.contamination);
    if (c === afficheContamination) return;
    afficheContamination = c;
    const n = niveauContamination(c);
    valContamination.textContent = `${c} %`;
    E.consoleBas.style.setProperty('--chair', String(Math.min(1, Math.max(0, (c - 8) / 70)))); // la chair gagne le cadre
    niveau.textContent = n.nom;
    rempli.style.transform = `scaleX(${c / CONTAMINATION.max})`;
    jauge.dataset.niveau = CONTAMINATION.seuils.indexOf(n);
    jauge.setAttribute('aria-valuenow', String(c));
    jauge.setAttribute('aria-valuetext', `${c} %, ${n.nom.toLowerCase()}`);
  }

  // API donnée aux panneaux : tout ce qui change l'expédition passe par ici.
  const api = {
    get galaxie() { return g; },
    get contamination() { return ex.contamination; },
    get carburant() { return ex.carburant; },
    get donnees() { return ex.cargaison.donnees || 0; },
    // Points repérés (identifiés) jamais visités, laissés derrière par un saut.
    nonVisites() { let n = 0; for (const e of etatsPois) if (e === 2) n++; return n; },
    sauter: (s) => sauter(s),
    get barre() { return aBord; },
    nidDetruit: (i) => combat.nidDetruitId(i),
    // E5 : abordage d'une épave (ecranAbordage.js) ; état gardé dans ex.epaves (fouillée...).
    etatEpave: (p) => ex.epaves?.[String(p.graine)] || null,
    aborder(p, o, deja = false) {
      if (aBord && !deja && ecrans.actuel === 'abordage') { hoteBarre.filer(() => { quitterLieu(); api.aborder(p, o, true); }); return; } // le vaisseau s'élance d'abord
      if (ex.abordage || chuteEnCours) return;
      if (!o?.signal && !o?.debris && !o?.nid && !o?.passage && !o?.large && !o?.objectif && etatsPois[p.i] !== 3) { etatsPois[p.i] = 3; crisesExp.visite(p); } // un signal n'est traité qu'une fois le choix fait
      // Vaisseau habité sans la vue 3D : on parle à l'équipage dans une fenêtre.
      if (p.equipage !== undefined && !o?.large && vueEpave() === 'coupe') { conversationsSansVue(p, ex); return; }
      partie.modifier(() => { synchroniser(partie.etat); ex.abordage = nouvelAbordage(p, ex, o); });
      partie.sauverMaintenant();
      ecrans.afficher('abordage');
    },
    bloqueSaut: (s) => crisesExp.bloque('saut') || chapitreExp.verrou(s) || tracteurExp.bloque('saut'), // E10 ; EC : sortie verrouillée ; RT
    nomDestination: (s) => chapitreExp.nomDestination(s), // EC : « Galaxie inconnue »
    capaciteSoute,
    // E9 : boss (panneauxBoss.js).
    etatBoss: (i) => combat.boss.etat(i),
    affronter: (p) => affronter(p),
    get baliseDeja() { return Boolean(partie.etat.descente?.balises?.includes(g.profondeur)); },
    etatPoi: (i) => etatsPois[i],
    marquerVisite(p) {
      if (etatsPois[p.i] === 3) return;
      etatsPois[p.i] = 3;
      crisesExp.visite(p); // E10 : épaves visitées (Passager)
      partie.modifier(() => synchroniser(partie.etat));
      herosExp.fouille(p); // E8 : XP de fouille, consommable trouvé
    },
    // Ajoute (ou retire, si négatif) des ressources ; renvoie ce qui a vraiment changé.
    // Le carburant va dans la soute, jamais au-delà de sa capacité : le surplus est perdu
    // et rapporté dans fait.perdu (propriété non énumérable).
    ajouterCargaison(res = {}) {
      const fait = {};
      let perdu = 0;
      partie.modifier(() => {
        for (const [id, q] of Object.entries(res)) {
          if (id === 'carburant') {
            const avant = ex.carburant;
            const voulu = Math.max(0, avant + Math.round(q));
            ex.carburant = Math.min(capaciteSoute(), voulu);
            perdu += voulu - ex.carburant;
            if (ex.carburant !== avant) fait[id] = ex.carburant - avant;
            continue;
          }
          const avant = ex.cargaison[id] || 0;
          ex.cargaison[id] = Math.max(0, avant + Math.round(q));
          if (ex.cargaison[id] !== avant) fait[id] = ex.cargaison[id] - avant;
        }
      });
      rafraichirCargaison();
      for (const id of Object.keys(fait)) animer(id === 'carburant' ? soute : valeursCargo[id]?.parentElement, fait[id] > 0);
      if (perdu > 0 && !fait.carburant) animer(soute, false);
      const gains = Object.entries(fait).filter(([, q]) => q > 0).map(([id, q]) => `${q} ${nomQuantite(id, q)}`);
      if (gains.length) ihm.journal(TEXTES.console.gain.replace('{liste}', gains.join(', ')), 'gain');
      if (perdu > 0) ihm.journal(TEXTES.console.perdu, 'alerte');
      Object.defineProperty(fait, 'perdu', { value: perdu, enumerable: false });
      return fait;
    },
    // Combat (E4) : état d'un nid (null s'il n'a pas encore été approché) et attaque demandée
    // depuis son panneau (le Tir s'active et vise ce nid en priorité).
    etatNid: (i) => combat.etatNid(i),
    attaquerNid(p) {
      combat.attaquerNid(p.i);
      if (!tirActif) { tirActif = true; combat.tirBascule(); majBoutonTir(); }
      ihm.journal(TC.nidAttaque, 'info');
    },
    changerContamination(n) {
      partie.modifier(() => { ex.contamination = Math.min(CONTAMINATION.max, Math.max(0, ex.contamination + n)); });
      rafraichirContamination();
    },
    // Localise le point d'intérêt non identifié le plus proche de (x, y) ; le renvoie, ou null.
    reveler(x, y) {
      let meilleur = null, dm = Infinity;
      for (const p of g.pois) {
        if (etatsPois[p.i] >= 2) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < dm) { dm = d; meilleur = p; }
      }
      if (!meilleur) return null;
      etatsPois[meilleur.i] = 2;
      brouillard.reveler(meilleur.x, meilleur.y, g.rayonScanner * 0.6);
      partie.modifier(() => synchroniser(partie.etat));
      return meilleur;
    },
  };

  // Un signal traité aux commandes (ecranAbordage.js) : son effet arrive ici, une seule fois.
  function signalTraite() {
    const f = ex.signalFait; if (!f) return;
    if (f.j) { const s = g.sorties[f.i]; partie.modifier(() => { delete ex.signalFait; }); if (aBord) { if (s) sauterNet(s); } else if (s && sauter(s)) saut.anim.passer(); partie.sauverMaintenant(); return; } // passé aux commandes : la carte arrive de l'autre côté
    const p = g.pois[f.i], c = SIGNAUX[f.s - 1]?.choix[f.k]; partie.modifier(() => { delete ex.signalFait; });
    if (f.n && p && SPECIAUX_NID.includes(p.type)) { api.marquerVisite(p); combat.boss.abattre(p.i); }
    if (p?.type === 'nid' && f.n) combat.creverNid(p); // crevé à la tourelle : butin et suites comme sur la carte
    if (p?.type === 'planete' && !f.s) api.marquerVisite(p); // des débris fouillés à la main : tout est déjà versé
    if (p?.type === 'signal' && c) { const e = appliquerSignal(p, c, api); if (e?.[1]) ihm.journal(`${TEXTES.panneaux.revele} : ${e[1].nom || TYPES_POI[e[1].type].nom}.`, 'info'); }
    partie.sauverMaintenant();
  }

  // La suite de la route, choisie aux commandes (src/escales.js) : le même trajet qu'à la carte, sans la regarder passer.
  function escaler() {
    const i = ex.escale, p = g.pois[i]; if (i === undefined) return false; partie.modifier(() => { delete ex.escale; }); const o = p && !saut && !chuteEnCours && !(p.type === 'nid' && combat.nidDetruitId(i)) ? optionsPoste(p, api, aBord ? chapitreExp.fiche(p) : null) : null; if (!o && !(aBord && p)) return false;
    const s = Math.hypot(p.x - v.x, p.y - v.y) / (vitesseBase * VAISSEAU.croisiere.multiplicateur); ex.dureeMs += s * 1000; api.changerContamination(tauxContamination * crisesExp.facteurContamination * s);
    Object.assign(v, { x: p.x - 160, y: p.y, vx: 0, vy: 0 }); if (etatsPois[i] < 2) etatsPois[i] = 2; brouillard.reveler(p.x, p.y, g.rayonScanner * 0.6); if (aBord) { scanner(); partie.modifier(() => synchroniser(partie.etat)); crisesExp.ouvert(p); const F = chapitreExp.fiche(p); if (F && o && !o.objectif) radio.push(F.recit); }
    if (!o) return false; api.aborder(p, o, true); return true;
  }

  // --- Tout depuis le poste de pilotage ------------------------------------------------
  // Le joueur ne voit jamais cet écran : il garde la galaxie, les voyages et les comptes ; src/ecranAbordage.js montre le reste.
  let aBord = false;
  const radio = []; // ce que le copilote dira à la première occasion
  const SPECIAUX_NID = ['nidmere', 'gardien', 'source'];
  // On part de là où on est : ce qu'on y a fait est compté avant d'aller plus loin.
  function quitterLieu() { partie.modifier(() => { ex.abordage = null; }); signalTraite(); }
  const hoteBarre = { filer: (fn) => fn() };
  function aLaBarre() {
    aBord = true; retirerAvant?.(); retirerAvant = null;
    charger(); if (!ex) return;
    retirerAvant = partie.avantEcriture(synchroniser);
    if (combat.tombe) { perdreEtRentrer(); return; }
    if (ex.abordage) { ecrans.afficher('abordage'); return; }
    signalTraite();
    if (!escaler()) auLarge();
  }
  function auLarge(remorque = false) { api.aborder({ i: 0, graine: deriver(g.graine, 9100 + Math.abs(Math.round(v.x / 300) * 31 + Math.round(v.y / 300)) % 4000) }, { poste: true, large: remorque ? 2 : 1 }, true); }
  // Un saut sans la carte : payé, puis on est de l'autre côté.
  function sauterNet(s) {
    if (crisesExp.bloque('saut') || chapitreExp.verrou(s)) return;
    let r = null; synchroniser(partie.etat); ex.combat = combat.exporter(); const visites = visitesIci(ex.visites);
    partie.modifier((etat) => { r = appliquerSaut(etat, s, g.graine); if (r.ok) etat.expedition.visites = visites; });
    if (!r?.ok) return;
    partie.sauverMaintenant(); galaxiePrete = r.galaxie; charger();
  }
  // Ce que le poste demande (o.barre).
  const barre = {
    lieux() {
      synchroniser(partie.etat);
      const o = tracteurExp.bord, L = o && { nom: o.pret ? ESCALES.noms.remorquer.replace('{nom}', o.nom) : o.nom, d: Math.hypot(o.p.x - v.x, o.p.y - v.y), ...(o.pret ? { go: () => ouvrirIci(() => tracteurExp.ouvrir(o.p)) } : { i: o.p.i }) };
      return lieux(partie.etat, { g, v, pois: etatsPois, sorties: etatsSorties, objectif: chapitreExp.cible, fiche: chapitreExp.fiche, crise: crisesExp.cible?.genre === 'poi' ? g.pois[crisesExp.cible.i] : null,
        mort: (i) => combat.boss.etat(i)?.etat === 'mort', legende: L, destination: (s) => chapitreExp.nomDestination(s) || s.destination.nom,
        passage: (s) => ouvrirIci(() => { etatsSorties[s.i] = 2; ouvrirPanneauSortie(s, api); }), rentrer: () => ouvrirIci(demanderRetour) });
    },
    maj(dt) { crisesExp.maj(dt); },
    radio: () => radio.shift(),
    indice(i, fini, sinon) {
      const p = g.pois[i], F = chapitreExp.fiche(p); if (!F) { fini(); return; }
      chapitreExp.ouvrir(p); const dlg = document.querySelector('dialog.fenetre-panneau[open]');
      dlg?.addEventListener('close', () => { sinon(); if (!chapitreExp.fiche(p)) fini(); }, { once: true });
    },
    filer(f) { hoteBarre.filer = f; },
    carnet: () => ouvrirCarnet(),
  };
  const ouvrirIci = (fn) => { if (!fenetreOuverte()) fn(); };
  function ouvrirCarnet() {
    if (fenetreOuverte() || !g) return;
    const ligne = (a, b) => el('li', {}, el('span', { class: 'texte-secondaire' }, a), el('strong', {}, b)), L = TEXTES.carnet;
    const fermer = ecrans.fenetre({ titre: L.titre, contenu: el('div', { class: 'fiche-galaxie' }, el('ul', { class: 'liste-faits' },
      ligne(L.region, g.nom), ligne(T.tempsPasse, duree(ex.dureeMs)), ligne(L.contamination, `${Math.floor(ex.contamination)} %`), ligne(L.carburant, `${ex.carburant}/${capaciteSoute()}`),
      RES_CARGO.map((id) => ligne(RESSOURCES.find((r) => r.id === id).nom, nombre(ex.cargaison[id] || 0))),
      enPoche(partie.etat).map((q) => ligne(L.odile, q.nom)))),
      actions: [{ texte: L.options, action: (f) => { f(); ouvrirOptions(); } }, { texte: L.enquete, action: (f) => { f(); ouvrirJournal(); } }, { texte: TEXTES.phare.fermer, principal: true }] });
    return fermer;
  }

  // --- Scanner ----------------------------------------------------------------------
  // Le scanner balaie tout le segment parcouru depuis la dernière fois (capsule) : à la
  // vitesse de la distorsion, ni trou dans le brouillard ni point sauté.
  function scanner(force = false) {
    if (!force && dernierScan && Math.hypot(v.x - dernierScan.x, v.y - dernierScan.y) < 6) return;
    const a = dernierScan && !force ? dernierScan : { x: v.x, y: v.y };
    dernierScan = { x: v.x, y: v.y };
    const R = g.rayonScanner;
    // Zone morte : le brouillard ne couvre que la galaxie, et il n'y a rien à détecter.
    if (Math.min(Math.hypot(v.x, v.y), Math.hypot(a.x, a.y)) > g.rayon + R) return;
    if (brouillard.revelerSegment(a.x, a.y, v.x, v.y, R)) aSauver = true;
    const ident2 = (R * SCANNER.identification) ** 2, R2 = R * R;
    const examiner = (liste, etats) => {
      for (const o of liste) {
        if (etats[o.i] >= 2) continue;
        const d2 = distSegment2(o.x, o.y, a.x, a.y, v.x, v.y);
        const n = d2 <= ident2 ? 2 : d2 <= R2 ? 1 : 0;
        if (n > etats[o.i]) {
          etats[o.i] = n; aSauver = true;
          if (n === 2 && !force) journalIdentifie(o, liste === g.sorties);
        }
      }
    };
    examiner(g.pois, etatsPois);
    examiner(g.sorties, etatsSorties);
  }

  function journalIdentifie(o, sortie) {
    const nom = sortie ? SORTIES.types[o.type].nom : nomPoi(o);
    const feminin = sortie ? o.type !== 'troudenoir' : ['epave', 'anomalie'].includes(o.type) || (o.type === 'planete' && o.graine % 3 === 1); // « Station éventrée »
    ihm.journal((feminin ? TEXTES.console.identifiee : TEXTES.console.identifie).replace('{nom}', nom), sortie ? 'sortie' : '');
  }

  // --- Radar ------------------------------------------------------------------------
  // Les plus proches choses non détectées (état 0) dans la portée du radar ; rien dans la zone morte.
  function balayer() {
    ageImpulsion = 0;
    const R = radar();
    const trouves = [];
    if (!zoneMorte) {
      const ajouter = (genre, liste, etats) => {
        for (const o of liste) {
          if (etats[o.i] !== 0) continue;
          const d = Math.hypot(o.x - v.x, o.y - v.y);
          if (d <= R.portee) trouves.push({ genre, ref: o, d });
        }
      };
      ajouter('poi', g.pois, etatsPois);
      ajouter('sortie', g.sorties, etatsSorties);
    }
    trouves.sort((a, b) => a.d - b.d);
    const garder = trouves.slice(0, RADAR.reperes);
    // On réutilise les boutons existants (pas de clignotement d'un balayage à l'autre).
    const anciens = new Map(reperes.map((r) => [`${r.genre}${r.ref.i}`, r]));
    reperes = garder.map((t) => {
      const cle = `${t.genre}${t.ref.i}`;
      const r = anciens.get(cle) || creerRepere('radar', t.genre, t.ref);
      anciens.delete(cle);
      return r;
    });
    for (const r of anciens.values()) r.bouton.remove();
    // Écho des sorties : celles qui ne sont pas déjà un repère radar, même hors de portée.
    const anciensEchos = new Map(echos.map((r) => [r.ref.i, r]));
    echos = [];
    if (!zoneMorte) {
      const E = RADAR.echo;
      for (const s of g.sorties) {
        if (etatsSorties[s.i] !== 0 || reperes.some((r) => r.genre === 'sortie' && r.ref === s)) continue;
        if (Math.hypot(s.x - v.x, s.y - v.y) > E.portee) continue;
        const r = anciensEchos.get(s.i) || creerRepere('echo', 'sortie', s);
        anciensEchos.delete(s.i);
        echos.push(r);
      }
    }
    for (const r of anciensEchos.values()) r.bouton.remove();
  }

  function creerRepere(genre, genreCible, ref) {
    const nom = el('span', { class: 'repere-nom' });
    const dist = el('span', { class: 'repere-dist' });
    const fleche = el('span', { class: 'repere-fleche' }, svg(genre === 'echo' ? FLECHE_ECHO : FLECHE, 'viewBox="0 0 24 24"'));
    // Icône du type (E2e) : seulement quand le type est connu (radar identifiant, galaxie).
    const icone = el('span', { class: 'repere-icone', hidden: true });
    const r = { genre: genreCible, ref, nom, dist, fleche, icone, type: '', texte: '', l: 0, h: 0, px: NaN, py: NaN, angle: NaN,
      aria: genre === 'echo' ? T.repereEcho : genre === 'galaxie' ? T.repereGalaxie : T.repereRadar };
    r.bouton = el('button', {
      class: `exp-repere repere-${genre}`, type: 'button', 'data-cible': ref ? `${genre === 'echo' ? 'echo-' : ''}${genreCible}${ref.i}` : 'galaxie',
      onclick: (e) => { e.stopPropagation(); suivreRepere(r, genre); },
    }, fleche, icone, el('span', { class: 'repere-textes' }, nom, dist));
    calqueReperes.append(r.bouton);
    return r;
  }

  function viderReperes() {
    for (const r of [...reperes, ...echos]) r.bouton.remove();
    reperes = [];
    echos = [];
    repereGalaxie?.bouton.remove();
    repereGalaxie = null;
    repereSpecial?.bouton.remove();
    repereSpecial = null;
    obstaclesEtiquettes.length = 0;
  }

  function suivreRepere(r, genre) {
    if (fenetreOuverte() || !g) return;
    if (genre === 'galaxie') {
      // Vers le point du bord le plus proche, juste à l'intérieur.
      const d = Math.hypot(v.x, v.y) || 1;
      const k = (g.rayon * 0.97) / d;
      cible = { x: v.x * k, y: v.y * k, objet: null };
    } else {
      cible = { x: r.ref.x, y: r.ref.y, objet: null, radar: { genre: r.genre, ref: r.ref } };
    }
    distorsionAuto();
    carte.focus({ preventScroll: true });
  }

  // Rectangles réutilisés d'une image à l'autre (aucun objet créé par image) : obstacles des
  // repères (vaisseau, panneaux, bandeau, repères déjà placés).
  const rects = [];
  let nRects = 0;
  function rect(x0, y0, x1, y1) {
    const o = rects[nRects] || (rects[nRects] = { x0: 0, y0: 0, x1: 0, y1: 0 });
    nRects++;
    o.x0 = x0; o.y0 = y0; o.x1 = x1; o.y1 = y1;
    return o;
  }
  function rectLibre(cx, cy, l, h) {
    const x0 = cx - l / 2, x1 = cx + l / 2, y0 = cy - h / 2, y1 = cy + h / 2;
    for (let i = 0; i < nRects; i++) {
      const o = rects[i];
      if (x1 >= o.x0 && x0 <= o.x1 && y1 >= o.y0 && y0 <= o.y1) return false;
    }
    return true;
  }

  // Ce qu'on voit à l'écran et qu'on peut toucher (même taille que dans designer) : un repère posé
  // dessus prendrait le clic à sa place, et le vaisseau partirait ailleurs. À éviter, sauf s'il ne
  // reste vraiment aucune autre place.
  const objetsVus = [];
  let nObjets = 0;
  function noterObjet(genre, ref) {
    if (Math.abs(ref.x - v.x) > 4000 || Math.abs(ref.y - v.y) > 4000) return;
    const e = rendu.versEcran(ref.x, ref.y), z = zoneLibre;
    if (e.x < z.g || e.x > z.d || e.y < z.h || e.y > z.b) return;
    const o = objetsVus[nObjets] || (objetsVus[nObjets] = { x: 0, y: 0, r: 0 });
    nObjets++;
    o.x = e.x; o.y = e.y; o.r = Math.max(30, Math.min(90, rendu.rayonEcran(genre, ref))) * 0.8;
  }
  function surObjet(cx, cy, l, h) {
    for (let i = 0; i < nObjets; i++) {
      const o = objetsVus[i];
      if (Math.abs(cx - o.x) < l / 2 + o.r && Math.abs(cy - o.y) < h / 2 + o.r) return true;
    }
    return false;
  }

  // Place un repère au bord de la zone libre, dans la direction de (wx, wy).
  function placerRepere(r, wx, wy, nomTexte, distance, type) {
    // distance : un nombre (km) ou un texte déjà prêt (écho : « lointain », « proche »).
    const dTexte = typeof distance === 'string' ? distance : texteDistance(distance);
    if (type !== r.type) {
      r.type = type;
      r.icone.hidden = !type;
      r.bouton.dataset.type = type || '';
      if (type) r.icone.replaceChildren(svg(ICONES[type] || ICONES.inconnu, 'viewBox="0 0 24 24"'));
      r.texte = '';
    }
    if (nomTexte !== r.nomTexte || dTexte !== r.dTexte) {
      const mesurer = nomTexte !== r.nomTexte || dTexte.length !== r.dTexte?.length || !r.l;
      r.nomTexte = nomTexte; r.dTexte = dTexte;
      if (r.nom.textContent !== nomTexte) r.nom.textContent = nomTexte;
      r.dist.textContent = dTexte;
      r.bouton.setAttribute('aria-label', r.aria.replace('{nom}', nomTexte).replace('{d}', dTexte));
      // Mesure (mise en page forcée) seulement si la largeur peut changer : chiffres à
      // chasse fixe, donc seulement quand le nom ou le nombre de caractères change.
      if (mesurer) { r.l = r.bouton.offsetWidth; r.h = r.bouton.offsetHeight; }
    }
    const s = rendu.versEcran(v.x, v.y);
    const sx = s.x, sy = s.y;
    const p = rendu.versEcran(wx, wy);
    const dx = p.x - sx, dy = p.y - sy;
    const angle = Math.atan2(dy, dx);
    const z = zoneLibre;
    const gx = z.g + r.l / 2, dxm = z.d - r.l / 2, hy = z.h + r.h / 2, by = z.b - r.h / 2;
    let x, y;
    if (p.x >= gx && p.x <= dxm && p.y >= hy && p.y <= by) { x = p.x; y = p.y; } else {
      // Intersection du rayon vaisseau -> cible avec le rectangle libre.
      let t = Infinity;
      if (dx > 0) t = Math.min(t, (dxm - sx) / dx); else if (dx < 0) t = Math.min(t, (gx - sx) / dx);
      if (dy > 0) t = Math.min(t, (by - sy) / dy); else if (dy < 0) t = Math.min(t, (hy - sy) / dy);
      if (!Number.isFinite(t) || t < 0) t = 0;
      x = Math.min(dxm, Math.max(gx, sx + dx * t));
      y = Math.min(by, Math.max(hy, sy + dy * t));
    }
    // Pas de chevauchement (autres repères, vaisseau, panneaux, bandeau) : parmi des places
    // proches dans la zone libre, on prend la plus proche de la place idéale qui est libre.
    // Sur un petit écran, les repères s'empilent au lieu de se superposer.
    if (!rectLibre(x, y, r.l, r.h) || surObjet(x, y, r.l, r.h)) {
      const px = (r.l + 8) / 3, py = (r.h + 8) / 2;
      let mx = NaN, my = NaN, dMieux = Infinity;
      for (let i = -9; i <= 9; i++) {
        for (let j = -12; j <= 12; j++) {
          const cx = Math.min(dxm, Math.max(gx, x + i * px)), cy = Math.min(by, Math.max(hy, y + j * py));
          let d = (cx - x) ** 2 + (cy - y) ** 2;
          // Le milieu de l'écran (vaisseau et ce qu'il approche) en dernier recours seulement.
          if (Math.abs(cx - sx) - r.l / 2 < (z.d - z.g) * 0.17 && Math.abs(cy - sy) - r.h / 2 < (z.b - z.h) * 0.3) d += 1e6;
          if (surObjet(cx, cy, r.l, r.h)) d += 5e5;
          if (d < dMieux && rectLibre(cx, cy, r.l, r.h)) { mx = cx; my = cy; dMieux = d; }
        }
      }
      if (dMieux < Infinity) { x = mx; y = my; }
    }
    rect(x - r.l / 2 - 4, y - r.h / 2 - 4, x + r.l / 2 + 4, y + r.h / 2 + 4);
    if (Math.abs(x - r.px) > 0.4 || Math.abs(y - r.py) > 0.4 || Number.isNaN(r.px)) {
      r.px = x; r.py = y;
      r.bouton.style.transform = `translate(${(x - r.l / 2).toFixed(1)}px, ${(y - r.h / 2).toFixed(1)}px)`;
    }
    if (Math.abs(angle - r.angle) > 0.01 || Number.isNaN(r.angle)) {
      r.angle = angle;
      r.fleche.style.transform = `rotate(${angle.toFixed(3)}rad)`;
    }
  }

  function majReperes() {
    // Obstacles fixes : vaisseau, panneaux posés dans la zone libre, bandeau.
    nRects = 0;
    const s = rendu.versEcran(v.x, v.y);
    // Vaisseau et sa barre de vie : deux rectangles serrés (sur un écran de 320 px, les
    // repères doivent encore tenir à côté du vaisseau).
    rect(s.x - 47, s.y - 62, s.x + 47, s.y - 38);
    rect(s.x - 36, s.y - 38, s.x + 36, s.y + 36);
    for (const o of zoneLibre.obstacles) rect(o.x0, o.y0, o.x1, o.y1);
    if (obstacleBandeau) rect(obstacleBandeau.x0, obstacleBandeau.y0, obstacleBandeau.x1, obstacleBandeau.y1);
    const nj = E.journal.childElementCount;
    if (nj !== journal.n) { journal.n = nj; journal.h = nj ? E.journal.offsetHeight + 12 : 0; }
    if (journal.h) rect(journal.x0, journal.bas - journal.h, journal.x1, journal.bas);
    nObjets = 0;
    for (const q of g.pois) if (etatsPois[q.i] && !q.absente && !q.emportee) noterObjet('poi', q);
    for (const q of g.sorties) if (etatsSorties[q.i]) noterObjet('sortie', q);
    // Repère de la galaxie, dans la zone morte.
    if (zoneMorte) {
      repereGalaxie ??= creerRepere('galaxie', 'galaxie', null);
      const d = Math.hypot(v.x, v.y);
      placerRepere(repereGalaxie, 0, 0, g.nom, Math.max(0, d - g.rayon), 'galaxie');
    } else if (repereGalaxie) { repereGalaxie.bouton.remove(); repereGalaxie = null; }
    majRepereSpecial();
    const R = radar();
    let garde = 0;
    for (const r of reperes) {
      const etats = r.genre === 'poi' ? etatsPois : etatsSorties;
      if (etats[r.ref.i] !== 0 || zoneMorte) { r.bouton.remove(); continue; }
      const nom = R.identifie ? (r.genre === 'poi' ? TYPES_POI[r.ref.type].nom : SORTIES.types[r.ref.type].nom) : T.inconnu;
      placerRepere(r, r.ref.x, r.ref.y, nom, Math.hypot(r.ref.x - v.x, r.ref.y - v.y), R.identifie ? r.ref.type : '');
      reperes[garde++] = r;
    }
    reperes.length = garde;
    // Échos ensuite (les repères radar, plus précis, gardent leur place idéale).
    garde = 0;
    for (const r of echos) {
      if (etatsSorties[r.ref.i] !== 0 || zoneMorte) { r.bouton.remove(); continue; }
      const d = Math.hypot(r.ref.x - v.x, r.ref.y - v.y);
      placerRepere(r, r.ref.x, r.ref.y, T.echo, d <= RADAR.echo.proche ? T.echoProche : T.echoLointain, '');
      echos[garde++] = r;
    }
    echos.length = garde;
    // Pour les noms des objets (rendu.etiqueter, juste après) : panneaux, repères placés, bandeau.
    obstaclesEtiquettes.length = 0;
    for (let i = 2; i < nRects; i++) obstaclesEtiquettes.push(rects[i]);
  }

  // E3 : repère du gardien ou de la Source, au bord de l'écran, tant qu'il n'est pas visité
  // (caché quand il est dans la vue : son nom suffit).
  let repereSpecial = null;
  function majRepereSpecial() {
    let p = zoneMorte || saut ? null : g.pois.find((q) => SPECIAUX.includes(q.type) && etatsPois[q.i] !== 3);
    // E10 : sinon, la cible d'une quête de crise (point ou sortie marqué), repère rouge « Quête ».
    const q = !p && !zoneMorte && !saut ? crisesExp.cible : null;
    if (q) p = q.genre === 'poi' ? g.pois[q.i] : g.sorties[q.i];
    // RT : l'épave remorquée d'abord (vers le faisceau), sinon l'épave légendaire à remorquer.
    const rt = zoneMorte || saut ? null : tracteurExp.cible;
    if (rt && (tracteurExp.enRemorque || !p)) p = rt.ref;
    // EC : sinon, l'objectif du chapitre le plus proche, repère ambre « Indice ».
    const ind = !p && !zoneMorte && !saut ? chapitreExp.cible : null;
    if (ind) p = ind;
    if (!p) { if (repereSpecial) { repereSpecial.bouton.remove(); repereSpecial = null; } return; }
    const remorque = Boolean(rt) && p === rt.ref;
    const nom = remorque ? rt.nom : q ? TEXTES_CRISES.repere : ind ? TP.descente.repereIndice : TYPES_POI[p.type].nom;
    if (!repereSpecial || repereSpecial.ref !== p) {
      repereSpecial?.bouton.remove();
      repereSpecial = creerRepere('radar', !remorque && q?.genre === 'sortie' ? 'sortie' : 'poi', p);
      repereSpecial.aria = `${nom}, {d}. Toucher pour y aller.`;
      repereSpecial.bouton.classList.toggle('repere-quete', Boolean(q) && !remorque);
      repereSpecial.bouton.classList.toggle('repere-indice', Boolean(ind) || remorque);
    }
    const e = rendu.versEcran(p.x, p.y), z = zoneLibre;
    const dedans = e.x > z.g + 40 && e.x < z.d - 40 && e.y > z.h + 40 && e.y < z.b - 40;
    if (repereSpecial.bouton.hidden !== dedans) repereSpecial.bouton.hidden = dedans;
    if (!dedans) placerRepere(repereSpecial, p.x, p.y, nom, Math.hypot(p.x - v.x, p.y - v.y), remorque ? rt.type : q?.genre === 'sortie' ? 'sortie' : p.type);
  }

  // --- Zone morte -------------------------------------------------------------------
  function annoncer(titre, texte, dureeMs = 4500, danger = false) {
    if (aBord) { if (titre !== T.zoneMorteTitre) radio.push(`${titre.replace(' · ', ', ')}. ${texte}`); return; }
    ihm.journal(`${titre}. ${texte}`, 'alerte');
    bandeau.classList.toggle('danger', danger); // E4 : annonce rouge (coque critique)
    bandeauTitre.textContent = titre;
    bandeauTexte.textContent = texte;
    bandeau.classList.add('visible');
    // Tant qu'elle est affichée, l'annonce est un obstacle pour les repères.
    const l = bandeau.offsetWidth, h = bandeau.offsetHeight, x = carte.clientWidth / 2;
    obstacleBandeau = { x0: x - l / 2 - 6, x1: x + l / 2 + 6, y0: bandeau.offsetTop - 6, y1: bandeau.offsetTop + h + 6 };
    clearTimeout(minuterieBandeau);
    minuterieBandeau = setTimeout(() => { bandeau.classList.remove('visible'); obstacleBandeau = null; }, dureeMs);
  }

  function majZoneMorte() {
    const d = Math.hypot(v.x, v.y);
    if (!zoneMorte && d > g.rayon + ZONE_MORTE.marge) {
      zoneMorte = true;
      // En sortant de la galaxie, la distorsion se coupe (on peut la relancer dans le vide).
      const coupee = dist.couper();
      annoncer(T.zoneMorteTitre, coupee ? T.zoneMorteDistorsion : T.zoneMorteTexte);
      balayer();
    } else if (zoneMorte && d < g.rayon - ZONE_MORTE.marge) {
      zoneMorte = false;
      annoncer(T.retourGalaxie.replace('{nom}', g.nom), T.retourGalaxieTexte);
      tRadar = RADAR.intervalle;
    }
  }

  // Étoiles lointaines : de plus en plus rares et sombres en s'éloignant dans la zone morte.
  const lointain = { fraction: 1, eclat: 1 };
  function majLointain() {
    const au = Math.hypot(v.x, v.y) - g.rayon;
    if (au <= 0) { lointain.fraction = 1; lointain.eclat = 1; return; }
    const u = 1 - Math.exp(-au / (ZONE_MORTE.distanceExtinction / 3));
    lointain.fraction = 1 - u * (1 - ZONE_MORTE.etoilesMin);
    lointain.eclat = 1 - u * (1 - ZONE_MORTE.eclatMin);
  }

  // --- Déplacement ------------------------------------------------------------------
  function designer(p) {
    if (fenetreOuverte() || !g || !rendu || chuteEnCours) return;
    const libre = modeDeplacer;
    if (modeDeplacer) armerDeplacer(false);
    // Un point d'intérêt ou une sortie sous le doigt ? (au moins 30 px, ou la taille de l'objet
    // à l'écran ; le plus proche en proportion de sa taille). « Déplacer » ignore les objets.
    let meilleur = null, dm = 1;
    const tester = (genre, ref, etat) => {
      if (!etat || libre) return;
      const e = rendu.versEcran(ref.x, ref.y);
      const r = Math.max(30, Math.min(90, rendu.rayonEcran(genre, ref)));
      const d = Math.hypot(e.x - p.x, e.y - p.y) / r;
      if (d < dm) { dm = d; meilleur = { genre, ref }; }
    };
    for (const s of g.sorties) tester('sortie', s, etatsSorties[s.i]);
    for (const q of g.pois) if (!q.absente && !q.emportee) tester('poi', q, etatsPois[q.i]);
    // Chaque ordre se voit et s'entend : marque au sol, bip de radio, Kael qui répond.
    jouerSon('radio', { volume: 0.55 }); kaelReagit('parle', 700);
    if (meilleur) { cible = { x: meilleur.ref.x, y: meilleur.ref.y, objet: meilleur }; rendu.marquerClic(meilleur.ref.x, meilleur.ref.y, true); distorsionAuto(); return; }
    const m = rendu.versMonde(p.x, p.y);
    cible = { x: m.x, y: m.y, objet: null };
    rendu.marquerClic(m.x, m.y);
    distorsionAuto();
  }

  // « Déplacer » : le prochain point touché est une destination simple (sans amarrage).
  let modeDeplacer = false;
  function armerDeplacer(oui = !modeDeplacer) {
    modeDeplacer = oui && !fenetreOuverte();
    ihm.boutons.deplacer.setAttribute('aria-pressed', String(modeDeplacer));
    carte.classList.toggle('mode-deplacer', modeDeplacer);
    if (modeDeplacer) annoncerCourt(TEXTES.console.deplacerArme);
  }
  function annoncerCourt(texte) { ihm.journal(texte, 'info'); }

  // « Stop » : plus de destination, la distorsion se coupe, le vaisseau freine.
  function arreter() {
    if (fenetreOuverte() || !g || chuteEnCours) return;
    cible = null;
    if (dist.etat === 'charge' || dist.etat === 'active') dist.couper();
    capRef = null; tCap = 0; croisiere = 0;
    majBoutonDistorsion();
  }

  // --- Distorsion -------------------------------------------------------------------
  // Destination lointaine : la distorsion se lance d'elle-même.
  function distorsionAuto() {
    if (cible && Math.hypot(cible.x - v.x, cible.y - v.y) > DISTORSION.seuilAuto) lancerDistorsion();
  }

  // Un amas entier compte comme un seul signal : marquer un point marque tout son amas.
  function signalerAmas(amasVus) {
    if (!amasVus.size) return;
    for (const o of g.pois) if (amasVus.has(o.amas)) signales.add(o);
    for (const o of g.sorties) if (amasVus.has(o.amas)) signales.add(o);
  }

  function lancerDistorsion() {
    const bloqueCrise = crisesExp.bloque('distorsion') || tracteurExp.bloque('distorsion'); // E10 : la Brèche bloque la distorsion ; RT : la remorque aussi
    if (bloqueCrise) { if (performance.now() - distorsionRefusee > 4000) { distorsionRefusee = performance.now(); ihm.journal(bloqueCrise, 'alerte'); } return; }
    if (!dist.lancer()) return;
    ihm.journal(TEXTES.console.distorsionEngagee, 'info');
    // Ce qui est déjà tout près au lancement ne coupera pas la distorsion : on s'en va.
    const amasVus = new Set();
    for (const [liste, etats] of [[g.pois, etatsPois], [g.sorties, etatsSorties]]) {
      for (const o of liste) {
        if (etats[o.i] === 0 && Math.hypot(o.x - v.x, o.y - v.y) < DISTORSION.coupure) { signales.add(o); if (o.amas >= 0) amasVus.add(o.amas); }
      }
    }
    signalerAmas(amasVus);
  }

  let distorsionRefusee = -1e9;
  function basculerDistorsion() {
    if (fenetreOuverte() || !g || chuteEnCours) return;
    if (dist.etat === 'charge' || dist.etat === 'active') dist.couper(); else lancerDistorsion();
    majBoutonDistorsion();
  }

  // Un point encore inconnu (ni détecté ni déjà signalé) passe près : coupure.
  function verifierCoupure() {
    if (zoneMorte || (dist.etat !== 'active' && dist.etat !== 'charge')) return;
    const vise = cible?.radar?.ref || cible?.objet?.ref || null;
    const c2 = DISTORSION.coupure ** 2;
    const amasVus = new Set();
    let trouve = false;
    for (const [liste, etats] of [[g.pois, etatsPois], [g.sorties, etatsSorties]]) {
      for (const o of liste) {
        // La destination et son amas ne coupent pas (on y va).
        if (etats[o.i] !== 0 || o === vise || signales.has(o) || (vise && vise.amas >= 0 && o.amas === vise.amas)) continue;
        if ((o.x - v.x) ** 2 + (o.y - v.y) ** 2 > c2) continue;
        signales.add(o);
        if (o.amas >= 0) amasVus.add(o.amas);
        trouve = true;
      }
    }
    if (!trouve) return;
    signalerAmas(amasVus);
    dist.couper();
    annoncer(T.distorsionCoupee, T.signalProche);
    balayer();
  }

  function majBoutonDistorsion() {
    const e = dist.etat;
    if (e !== etatBouton) {
      etatBouton = e;
      bDistorsion.dataset.etat = e;
      const enCours = e === 'charge' || e === 'active';
      bDistorsion.setAttribute('aria-pressed', String(enCours));
      const libelle = e === 'charge' ? T.distorsionCharge : e === 'active' ? T.distorsionActive : e === 'sortie' ? T.distorsionSortie : T.distorsion;
      bDistorsion.setAttribute('aria-label', `${libelle}. ${enCours ? T.distorsionCouper : T.distorsionLancer}`);
      bDistorsion.dataset.nom = libelle;
      majToucheAction();
    }
    if (e === 'charge') bDistorsion.style.setProperty('--charge', dist.charge.toFixed(3));
  }

  function bouger(dt) {
    const V = VAISSEAU, C = V.croisiere;
    const entreeV = entree.vecteur();
    const force = Math.hypot(entreeV.x, entreeV.y);
    // Cible radar devenue identifiée : on s'y amarre.
    if (cible?.radar) {
      const { genre, ref } = cible.radar;
      if ((genre === 'poi' ? etatsPois : etatsSorties)[ref.i] >= 2) cible = { x: ref.x, y: ref.y, objet: { genre, ref } };
    }
    let dirX = 0, dirY = 0, reste = Infinity, voulu = 0;
    if (force > 0) {
      cible = null;
      dirX = entreeV.x / force; dirY = entreeV.y / force; voulu = force;
    } else if (cible) {
      // E9 : amarrage à un boss vivant : on s'arrête à portée de tir, là où « Affronter » place le
      // vaisseau (BOSS.engagement x 0,6 du bord), et un boss mobile est suivi là où il est. Collé
      // à son bord, chaque salve en éventail toucherait en entier.
      const eb = cible.objet?.genre === 'poi' ? combat.boss.etat(cible.objet.ref.i) : null;
      const vivant = eb && eb.etat !== 'mort';
      if (vivant) { cible.x = eb.x; cible.y = eb.y; }
      const dx = cible.x - v.x, dy = cible.y - v.y;
      const d = Math.hypot(dx, dy);
      reste = d - (vivant ? eb.rayon + BOSS.engagement * 0.6 : cible.objet ? V.distanceAmarrage : 0);
      if (dist.engagee) { dirX = dx / d; dirY = dy / d; voulu = 1; } else if (reste < 4) {
        const objet = cible.objet;
        cible = null;
        if (objet) ouvrir(objet);
      } else { dirX = dx / d; dirY = dy / d; voulu = 1; }
    }
    // Boost (E2e) : tant que l'action est maintenue et qu'on avance, hors distorsion.
    boostVoulu = voulu > 0 && !dist.engagee && entree.maintenue('boost');
    // Distorsion : elle déplace le vaisseau elle-même (le cap tourne doucement).
    if (dist.avancer(dt, v, voulu > 0 ? { x: dirX, y: dirY } : null, reste)) {
      boostVoulu = false;
      croisiere = 1;
      capRef = Math.atan2(v.vy, v.vx); tCap = C.attente + 1;
      finMouvement(dt, 1.6);
      return;
    }
    if (dist.vientDeSortir) { croisiere = 1; capRef = Math.atan2(v.vy, v.vx); tCap = C.attente + 1; }
    // Croisière : cap tenu (pleine poussée ou destination), loin de l'arrivée.
    if (voulu > 0.85) {
      const cap = Math.atan2(dirY, dirX);
      const ecart = capRef === null ? Infinity : Math.abs(Math.atan2(Math.sin(cap - capRef), Math.cos(cap - capRef)));
      if (ecart > C.toleranceCap) { capRef = cap; tCap = 0; } else tCap += dt;
    } else { capRef = null; tCap = 0; }
    const remorque = tracteurExp.enRemorque; // RT : plus lent, sans croisière
    const monte = !remorque && capRef !== null && tCap > C.attente && reste > C.approche;
    croisiere = monte ? Math.min(1, croisiere + dt / C.montee) : Math.max(0, croisiere - dt / C.descente);
    const vMax = vitesseBase * tracteurExp.vitesse * (1 + croisiere * croisiere * (C.multiplicateur - 1) + (boostVoulu ? (remorque ? REMORQUAGE.boost : V.boost.multiplicateur) - 1 : 0));
    let vx = 0, vy = 0; // vitesse voulue
    if (voulu > 0) {
      // Arrivée en douceur : vitesse limitée pour pouvoir freiner à temps.
      const vit = Number.isFinite(reste) ? Math.min(vMax, Math.sqrt(2 * V.freinage * 0.8 * reste)) : vMax * voulu;
      vx = dirX * vit; vy = dirY * vit;
    }
    const dvx = vx - v.vx, dvy = vy - v.vy;
    const dv = Math.hypot(dvx, dvy);
    // Accélérer dans le sens de la marche : douceur ; freiner ou changer de cap : plus vif
    // (d'autant plus qu'on va vite, pour ne pas glisser trop loin après la croisière).
    const vVoulue = Math.hypot(vx, vy), vActuelle = Math.hypot(v.vx, v.vy);
    const accelere = vVoulue > vActuelle - 1;
    const aligne = vActuelle < 20 || (vx * v.vx + vy * v.vy) > 0.8 * vVoulue * vActuelle;
    const frein = V.freinage * Math.max(1, vActuelle / vitesseBase);
    const maxDv = (accelere && aligne ? V.acceleration * (boostVoulu ? V.boost.acceleration : 1) : frein) * dt;
    if (dv > maxDv) { v.vx += (dvx / dv) * maxDv; v.vy += (dvy / dv) * maxDv; } else { v.vx = vx; v.vy = vy; }
    v.x += v.vx * dt;
    v.y += v.vy * dt;
    finMouvement(dt, (accelere ? voulu * (1 + croisiere * 0.6) : voulu * 0.3));
  }

  // Après le déplacement : garde-fou, orientation, flamme du moteur, traînée.
  function finMouvement(dt, pousseeVoulue) {
    const V = VAISSEAU;
    // Garde-fou : jamais au-delà de la limite du monde (on y mettrait des jours).
    const dc = Math.hypot(v.x, v.y);
    if (dc > ZONE_MORTE.limiteMonde) { v.x *= ZONE_MORTE.limiteMonde / dc; v.y *= ZONE_MORTE.limiteMonde / dc; v.vx = 0; v.vy = 0; }
    const vit = Math.hypot(v.vx, v.vy);
    if (vit > 8) {
      let diff = Math.atan2(v.vy, v.vx) - v.angle;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      v.angle += diff * Math.min(1, dt * V.virage);
      v.angle = Math.atan2(Math.sin(v.angle), Math.cos(v.angle));
    }
    v.poussee += (pousseeVoulue - v.poussee) * Math.min(1, dt * 8);
    v.boost += ((boostVoulu ? 1 : 0) - v.boost) * Math.min(1, dt * 6);
    if (v.boost < 0.001) v.boost = 0;
    // Traînée : un point toutes les 40 ms ; elle se résorbe à l'arrêt. En distorsion, les
    // étoiles étirées la remplacent (elle traverserait tout l'écran).
    tTrainee += dt;
    if (tTrainee >= 0.04) {
      tTrainee = 0;
      if (dist.engagee) trainee.length = 0;
      else if (vit > 15) trainee.push({ x: v.x - Math.cos(v.angle) * 12, y: v.y - Math.sin(v.angle) * 12 });
      if (trainee.length > 26 || (vit <= 15 && trainee.length)) trainee.shift();
    }
  }

  // Le vaisseau est centré dans la zone libre entre les deux bandeaux (mesurée au
  // redimensionnement seulement, pas à chaque image). La zone libre sert aussi aux repères.
  function bandeaux(liste) {
    const rc = carte.getBoundingClientRect();
    let haut = 0, bas = rc.height;
    for (const n of liste) {
      const r = n.getBoundingClientRect();
      if (!r.height) continue;
      if (r.top + r.height / 2 < rc.top + rc.height / 2) haut = Math.max(haut, r.bottom - rc.top);
      else bas = Math.min(bas, r.top - rc.top);
    }
    return { rc, haut, bas };
  }

  // Bandeaux : en haut, les onglets (et, sur téléphone, la jauge) ; en bas, la console. Le
  // vaisseau est centré entre les deux (décalage de la caméra). La cargaison n'est qu'un
  // obstacle (E2e) : sur un petit téléphone, elle descend sous la jauge, à droite, et la place
  // à sa gauche reste aux repères.
  function mesurerDecalage() {
    const { rc, haut, bas } = bandeaux([E.onglets, E.cote, E.consoleBas]);
    decalage = bas > haut + 80 ? (haut + bas) / 2 - rc.height / 2 : 0;
    mesurerZoneLibre();
  }

  function mesurerZoneLibre() {
    const { rc, haut, bas } = bandeaux([E.onglets, E.cote, E.consoleBas]);
    // Obstacles pour les repères : panneaux posés dans la zone libre (jauge, cargaison,
    // Examiner, Boost).
    const obstacles = [];
    let hautMessages = haut; // le bandeau passe aussi sous la cargaison
    for (const n of [E.cote, cargo, bAction, E.bBoost, tracteurExp.element]) { // RT : encart de remorque
      if (n.hidden) continue;
      const r = n.getBoundingClientRect();
      if (r.width && r.bottom - rc.top > haut + 1 && r.top - rc.top < bas - 1) obstacles.push({ x0: r.left - rc.left - 6, x1: r.right - rc.left + 6, y0: r.top - rc.top - 6, y1: r.bottom - rc.top + 6 });
      if (n === cargo && r.height && r.bottom - rc.top < rc.height / 2) hautMessages = Math.max(haut, r.bottom - rc.top);
    }
    // Console forgée : ses plaques dépassent d'une quarantaine de pixels, les cornes du portrait un peu plus.
    const forgee = !!E.consoleBas.dataset.forge;
    if (forgee) { const r = E.portrait.getBoundingClientRect(); obstacles.push({ x0: r.left - rc.left - 22, x1: r.right - rc.left + 22, y0: r.top - rc.top - 46, y1: rc.height }); }
    zoneLibre = { g: 8, d: rc.width - 8, h: haut + 8, b: bas - (forgee ? 44 : 8), obstacles };
    // E9 : la barre du boss, en haut au centre, repousse les repères et l'annonce plus bas.
    // À côté des onglets s'il y a la place : elle ne cache alors rien du combat.
    const ro = E.onglets.lastElementChild.getBoundingClientRect(), droite = Math.min(rc.right, ...[cargo, ...E.cote.children].map((n) => n.getBoundingClientRect()).filter((r) => r.width && r.top < ro.bottom + 6).map((r) => r.left));
    const enTete = hudBoss.placer(hautMessages + 10, { x0: ro.right - rc.left + 14, x1: droite - rc.left - 14, y: ro.top - rc.top });
    calqueReperes.classList.toggle('combat-boss', hudBoss.visible); // les flèches du radar attendront
    if (hudBoss.visible && !enTete) { hautMessages += hudBoss.hauteur + 12; zoneLibre.h = Math.max(zoneLibre.h, hautMessages + 4); }
    // Journal (E2e) : ses lignes sont un obstacle tant qu'il y en a (hauteur relue seulement
    // quand leur nombre change, dans majReperes).
    const rj = E.journal.getBoundingClientRect();
    journal.x0 = rj.left - rc.left - 6; journal.x1 = rj.right - rc.left + 6; journal.bas = rj.bottom - rc.top + 6;
    journal.n = -1;
    bandeau.style.top = `${Math.round(hautMessages + 10)}px`;
  }

  function zoom() {
    if (rendu) return Math.min(rendu.largeur || 1, rendu.hauteur || 1) / champ;
    const r = carte.getBoundingClientRect();
    return Math.min(r.width || 1, r.height || 1) / champ;
  }

  const champEcran = () => champ > CAMERA.combat.champ ? champ + (CAMERA.combat.champ - champ) * rapproche : champ;
  function zoomer(facteur) {
    if (!g) return;
    if (tRapproche > 0) { champ = champEcran(); rapproche = 0; zoomLibre = true; champVise = champ; } // il reprend la main
    champVise = bornerChamp(champVise / facteur);
    bZoomPlus.setAttribute('aria-disabled', String(champVise <= CAMERA.champMin + 0.5));
    bZoomMoins.setAttribute('aria-disabled', String(champVise >= CAMERA.champMax - 0.5));
    clearTimeout(minuterieZoom);
    minuterieZoom = setTimeout(() => { minuterieZoom = null; reglages.changer('champ', Math.round(champVise)); }, 400);
  }

  // La caméra suit le vaisseau avec un écart lissé : celui d'E2b à vitesse normale (un peu
  // en avant, moins le retard du suivi), loin devant en distorsion (on voit venir).
  function suivreCamera(dt) {
    champ += (champVise - champ) * (1 - Math.exp(-CAMERA.lissage * dt));
    if (Math.abs(champVise - champ) < 0.5) champ = champVise;
    const Z = CAMERA.combat, l2 = Z.distance ** 2;
    tRapproche = Math.max(0, tRapproche - dt);
    for (const e of combat.ennemis) if (e.etat === 'agressif' && (e.x - v.x) ** 2 + (e.y - v.y) ** 2 < l2) { tRapproche = Z.reste; break; }
    if (!tRapproche) zoomLibre = false;
    const but = tRapproche && !zoomLibre && champ > Z.champ && champ < Z.plusLarge ? 1 : 0;
    rapproche += (but - rapproche) * (1 - Math.exp(-Z.douceur * dt));
    const vit = Math.hypot(v.vx, v.vy);
    let ox = 0, oy = 0;
    if (vit > 1) {
      const ux = v.vx / vit, uy = v.vy / vit;
      const normal = Math.min(vit * CAMERA.anticipation, CAMERA.anticipationMax) - Math.min(vit, dist.croisiere) / CAMERA.suivi;
      const loin = champ * 0.16;
      const k = dist.intensite;
      const l = normal * (1 - k) + loin * k;
      ox = ux * l; oy = uy * l;
    }
    const kk = 1 - Math.exp(-CAMERA.suivi * dt);
    ecartCam.x += (ox - ecartCam.x) * kk;
    ecartCam.y += (oy - ecartCam.y) * kk;
    cam.x = v.x + ecartCam.x;
    cam.y = v.y + ecartCam.y;
  }

  // --- Proximité : bouton « Examiner », panneau automatique des sorties ----------------
  function majProximite() {
    let meilleur = null, dm = VAISSEAU.porteeRejoindre;
    for (const p of g.pois) {
      if (!etatsPois[p.i] || p.absente || p.emportee) continue;
      // Déjà fouillé : seulement de près, pour ne pas y ramener le vaisseau sans le vouloir.
      const d = Math.hypot(p.x - v.x, p.y - v.y);
      if (etatsPois[p.i] === 3 && d > VAISSEAU.porteeExamen) continue;
      if (d < dm) { dm = d; meilleur = { genre: 'poi', ref: p }; }
    }
    for (const s of g.sorties) {
      if (!etatsSorties[s.i]) continue;
      const d = Math.hypot(s.x - v.x, s.y - v.y);
      if (d < VAISSEAU.porteeSortie && etatsSorties[s.i] >= 2) {
        if (!sortiesProches.has(s.i) && !(cible && cible.objet)) {
          sortiesProches.add(s.i);
          cible = null;
          ouvrir({ genre: 'sortie', ref: s });
          return;
        }
        if (!meilleur || d < dm) { dm = d; meilleur = { genre: 'sortie', ref: s }; }
      } else {
        if (d > VAISSEAU.porteeSortie * 1.6) sortiesProches.delete(s.i);
        if (d < dm) { dm = d; meilleur = { genre: 'sortie', ref: s }; }
      }
    }
    if (combat.boss.liste.some((b) => b.etat === 'combat')) meilleur = null; // face à un boss : ni bouton, ni départ ailleurs
    const loin = Boolean(meilleur) && dm > (meilleur.genre === 'sortie' ? VAISSEAU.porteeSortie : VAISSEAU.porteeExamen);
    const cle = meilleur ? `${nomProche(meilleur)}${meilleur.ref.i}${loin ? '~' : ''}` : '';
    proche = meilleur; procheLoin = loin;
    if (cle === cleProche) return;
    cleProche = cle;
    bAction.hidden = !proche;
    bInteragir.setAttribute('aria-disabled', 'false');
    bInteragir.classList.toggle('pret', Boolean(proche));
    if (proche) libelleAction.textContent = `${loin ? T.rejoindre : T.examiner} : ${nomProche(proche)}`;
    mesurerZoneLibre();
  }

  let cleProche = '';
  const nomProche = ({ genre, ref }) => ((genre === 'poi' ? etatsPois : etatsSorties)[ref.i] < 2 ? T.inconnu : genre === 'poi' ? nomPoi(ref) : SORTIES.types[ref.type].nom);
  function nomPoi(p) {
    return p.type === 'planete' || p.legende || p.equipage >= STATION ? p.nom : TYPES_POI[p.type].nom;
  }

  function examinerProche() {
    if (fenetreOuverte() || chuteEnCours || saut) return;
    if (!proche) { if (!combat.boss.actif) annoncer(T.rienTitre, T.rienAExaminer); return; }
    if (!procheLoin) { cible = null; ouvrir(proche); return; }
    // Trop loin pour ouvrir : le vaisseau y va tout seul et ouvre en arrivant.
    cible = { x: proche.ref.x, y: proche.ref.y, objet: proche };
    rendu?.marquerClic(proche.ref.x, proche.ref.y);
    ihm.journal(T.rejoint.replace('{nom}', nomProche(proche)));
  }

  function ouvrir(objet) {
    if (fenetreOuverte()) return;
    v.vx = 0; v.vy = 0; croisiere = 0; dist.arreter();
    if (objet.genre === 'poi') {
      if (etatsPois[objet.ref.i] < 2) { etatsPois[objet.ref.i] = 2; aSauver = true; }
      if (combat.boss.etat(objet.ref.i)) ouvrirPanneauBoss(objet.ref, api); // E9
      else if (SPECIAUX.includes(objet.ref.type)) ouvrirPanneauProfondeur(objet.ref, api);
      else if (!chapitreExp.ouvrir(objet.ref) && !tracteurExp.ouvrir(objet.ref)) ouvrirPanneauPoi(objet.ref, api); // EC : objectif du chapitre ; RT : épave légendaire
      crisesExp.ouvert(objet.ref); // E10 : cible d'une quête de remède atteinte
    } else {
      etatsSorties[objet.ref.i] = 2;
      sortiesProches.add(objet.ref.i);
      ouvrirPanneauSortie(objet.ref, api);
    }
    poserVue(objet);
  }
  // La fenêtre montre l'objet lui-même, en gros plan ; sans image, elle reste comme avant.
  function poserVue(objet) {
    const dlg = document.querySelector('dialog.fenetre-panneau[open]');
    if (!dlg || dlg.classList.contains('avec-vue') || !document.documentElement.classList.contains('cadres')) return;
    try {
      const c = rendu.photo(objet.genre, objet.ref);
      if (!c) return;
      dlg.querySelector('.fenetre-corps').prepend(el('div', { class: 'fiche-vue panneau-vue', 'aria-hidden': 'true' }, c));
      dlg.classList.add('avec-vue');
    } catch (e) { console.warn('Vue indisponible', e); }
  }

  // --- Fenêtres de l'écran ----------------------------------------------------------
  function ouvrirInfosGalaxie() {
    const vus = Array.from(etatsPois).filter((x) => x >= 2).length;
    const visites = Array.from(etatsPois).filter((x) => x === 3).length;
    const sortiesVues = Array.from(etatsSorties).filter((x) => x >= 2).length;
    const ligne = (a, b) => el('li', {}, el('span', { class: 'texte-secondaire' }, a), el('strong', {}, b));
    ecrans.fenetre({
      titre: g.nom,
      contenu: el('div', { class: 'fiche-galaxie' },
        el('ul', { class: 'liste-faits' },
          ligne(T.profondeur, String(g.profondeur)),
          ligne(T.taille, g.taille.nom),
          ligne(T.particularite, g.particularite.nom),
          ligne(T.pointsIdentifies, `${vus} (${visites} ${visites > 1 ? T.visites : T.visite})`),
          ligne(T.sortiesTrouvees, String(sortiesVues)),
          ligne(T.tempsPasse, duree(ex.dureeMs))),
        el('div', { class: 'encart' }, el('p', {}, el('strong', {}, `${g.particularite.nom} : `), g.particularite.resume)),
        el('p', { class: 'texte-secondaire' }, aideCommandes)),
      actions: [{ texte: TEXTES.phare.fermer, principal: true }],
    });
  }

  function ouvrirCargaison() {
    const ligne = (id, valeur) => {
      const r = RESSOURCES.find((x) => x.id === id);
      return el('li', {},
        el('span', { class: `stock-icone ressource-${id}` }, svg(ICONES[id], 'viewBox="0 0 24 24" class="icone"')),
        el('span', { class: 'stock-texte' }, el('strong', {}, r.nom)),
        el('span', { class: 'stock-valeur' }, valeur));
    };
    const contenu = el('div', { class: 'fiche-galaxie' },
      el('ul', { class: 'liste-stock' },
        RES_CARGO.map((id) => ligne(id, nombre(ex.cargaison[id] || 0))),
        ligne('carburant', `${ex.carburant}/${capaciteSoute()}`)),
      el('p', { class: 'texte-secondaire' }, T.cargaisonAide));
    ecrans.fenetre({ titre: T.cargaison, contenu, actions: [{ texte: TEXTES.phare.fermer, principal: true }] });
  }

  function ouvrirAide() {
    if (fenetreOuverte()) return;
    ecrans.fenetre({
      titre: TEXTES.console.aideTitre,
      contenu: el('div', { class: 'fiche-galaxie' }, el('p', {}, aideCommandes)),
      actions: [{ texte: TEXTES.phare.fermer, principal: true }],
    });
  }

  function demanderRetour() {
    if (fenetreOuverte() || !ex || chuteEnCours) return;
    ecrans.fenetre({
      titre: T.retourTitre,
      contenu: el('div', { class: 'fiche-galaxie' }, el('p', {}, T.retourTexte),
        tracteurExp.enRemorque ? el('p', {}, el('strong', {}, TEXTES_TRACTEUR.retour.replace('{nom}', tracteurExp.nom))) : null),
      actions: [
        { texte: T.rester },
        { texte: T.rentrer, principal: true, action: (fermer) => { fermer(); if (aBord) hoteBarre.filer(rentrer); else rentrer(); } },
      ],
    });
  }

  // Bilan de fin de sortie (retour ou chute) : temps, contamination, parcours (E3), points
  // visités dans la dernière galaxie.
  // visites : galaxies déjà quittées (ex.visites, gardé par le saut) plus celle-ci.
  function visitesIci(base = {}) {
    const visites = { ...base };
    g.pois.forEach((p) => { if (etatsPois[p.i] === 3 && p.absente !== 'avant') visites[p.type] = (visites[p.type] || 0) + 1; });
    return visites;
  }
  function faireBilan() {
    const visites = visitesIci(ex.visites);
    return {
      nom: g.nom, profondeur: g.profondeur, dureeMs: ex.dureeMs,
      contamination: Math.floor(ex.contamination),
      cargaison: { ...ex.cargaison },
      visites,
      nbVisites: Object.values(visites).reduce((a, b) => a + b, 0),
      galaxies: ex.galaxies || 1, plusProfond: ex.plusProfond || g.profondeur, departProfondeur: ex.departProfondeur || g.profondeur,
      carburant: ex.carburant, capacite: capaciteSoute(),
    };
  }

  function rentrer() {
    if (!partie.etat?.expedition || partie.etat.expedition !== ex) return;
    if (aBord && ex.abordage) { partie.modifier(() => { ex.abordage = null; synchroniser(partie.etat); }); }
    if (aBord) { charger(); signalTraite(); radio.length = 0; }
    const bilan = faireBilan();
    bilan.coqueReparee = combat.coque < combat.max().coque - 0.5; // E4 : réparée à la base, gratuitement
    partie.modifier((e) => {
      for (const [id, q] of Object.entries(bilan.cargaison)) if (id in e.ressources) e.ressources[id] += q;
      e.expedition = null; // la contamination retombe à 0 avec elle ; la soute n'est pas gardée
    });
    partie.sauverMaintenant();
    terminer(bilan);
  }

  // Touches (E2e) : migration des réglages d'E2d (une fois) et conflits (à chaque départ).
  let migrationSignalee = false, aideCommandes = '';
  function signalerTouches() {
    const C = TEXTES.console;
    if (!migrationSignalee && reglages.migration.length) {
      ihm.journal(C.touchesMigrees.replace('{distorsion}', entree.nomTouche('distorsion')).replace('{boost}', entree.nomTouche('boost')), 'info');
    }
    migrationSignalee = true;
    for (const [a, b] of reglages.conflits()) ihm.journal(C.touchesConflit.replace('{a}', a.nom).replace('{b}', b.nom), 'alerte');
  }

  function majToucheAction() {
    const n = entree.nomTouche('interagir');
    toucheAction.textContent = n;
    bAction.setAttribute('aria-keyshortcuts', n);
    ihm.majTouches((id) => (['interagir', 'distorsion', 'zoomPlus', 'zoomMoins', 'stop', 'radar', 'tir'].includes(id) ? entree.nomTouche(id) : ''));
    // Aides : noms des touches actuelles (boost, distorsion).
    const k = (t) => t.replace('{boost}', entree.nomTouche('boost') || '-').replace('{distorsion}', entree.nomTouche('distorsion') || '-');
    carte.setAttribute('aria-label', k(T.aideCarte));
    aideCommandes = k(T.aideCommandes);
    E.bBoost.setAttribute('aria-keyshortcuts', entree.nomTouche('boost'));
  }

  // Ce qui avance avec le temps (pilotage, scanner, zone morte, radar, contamination).
  // --- Tir et combat (E2f.2, E4) --------------------------------------------------------
  let tirActif = false, rochersDetruits = new Set();
  let combat3d = null;
  let secousse = 0, chuteEnCours = false, chuteAffichee = false, tChute = 0, partCoque = -1;
  let bouclierTombe = false, coqueBasseSignalee = false, sansLaserAnnonce = false, repriseCombat = false;
  const formesVues = new Set(); // première rencontre de chaque forme (une ligne au journal)
  const groupesSignales = new Set();
  const armesMontees = () => partie.etat?.vaisseau?.armes || ['canon', null];
  const aLaser = () => armesMontees().includes('laser');
  const combat = creerCombat(sonsCombat({ // ES : chaque événement joue aussi son bruitage
    get vaisseau() { return v; },
    stats: () => statsVaisseau(partie.etat),
    armes: armesMontees,
    contamination: () => ex?.contamination || 0,
    multiplicateurButin: () => (g?.particularite.butin || 1) * (1 + (CONTAMINATION.bonusButinMax * (ex?.contamination || 0)) / CONTAMINATION.max)
      * Math.max(0, 1 + (modificateurs(partie.etat).butin || 0) / 100), // E8 : héros, crises...
    mods: () => modificateurs(partie.etat),
    groupeVaincu: () => prendre('essaim'),
    rocherProche: (x, y, p, m) => rendu?.rocherProche(x, y, p, m) || null,
    get rochersDetruits() { return rochersDetruits; },
    tirer: (b, c, d) => rendu?.tirer(b, c, d),
    exploser: (o, texte, genre) => { rendu?.exploser(o, texte); combat3d?.eclater(o, genre); herosExp.xp(genre); }, // E8 : XP du combat
    impact: (x, y, genre) => combat3d?.impact(x, y, genre),
    roquette: (m) => combat3d?.roquette(m), // 0.22
    arc: (points, n) => combat3d?.arc(points, n),
    chiffre: (x, y, n, genre) => combat3d?.chiffre(x, y, n, genre),
    touche: ({ surBouclier, surCoque }) => {
      if (surCoque > 0) kaelReagit('douleur');
      aSauver = true;
      if (surBouclier > 0) combat3d?.toucheBouclier();
      if (surCoque > 0) combat3d?.toucheCoque(v.x, v.y);
      secousse = Math.min(12, secousse + (surCoque > 0 ? RETOURS.secousse.touche : RETOURS.secousse.bouclier));
      hudCombat.coup(surCoque > 0);
      if (surCoque > 0) combat3d?.chiffre(v.x, v.y, Math.round(surCoque), 'vaisseau');
      else combat3d?.chiffre(v.x, v.y, Math.round(surBouclier), 'bouclier');
      if (combat.bouclier < 0.5 && !bouclierTombe) { bouclierTombe = true; ihm.journal(TC.bouclierBas, 'alerte'); }
      const M = combat.max();
      if (combat.coque > 0 && combat.coque <= M.coque * DEFENSE.coqueBasse && !coqueBasseSignalee) {
        coqueBasseSignalee = true;
        annoncer(TC.coqueCritique, TC.coqueBasse, 5000, true);
      }
    },
    minerai: (n, r) => {
      ex.cargaison.minerai = (ex.cargaison.minerai || 0) + n;
      rafraichirCargaison();
      aSauver = true;
      rendu.exploser(r, T.gainMinerai.replace('{n}', n));
      herosExp.xp('minerai', n); // E8
    },
    butin: (res) => {
      const fait = api.ajouterCargaison(res);
      return Object.entries(fait).filter(([, q]) => q > 0).map(([id, q]) => TC.gain.replace('{n}', q).replace('{res}', nomQuantite(id, q))).join(' ') || null;
    },
    nidDetruit: (p) => {
      rendu?.eteindre('poi', p.i);
      if (etatsPois[p.i] < 3) etatsPois[p.i] = 3;
      ihm.journal(TC.nidDetruit, 'gain');
      aSauver = true;
      partie.programmer();
      crisesExp.nidDetruit(p); // E10 : nid marqué d'une quête
      prendre('nid');
      chapitreExp.nidDetruit(p); majOngletSecteur(); // EC : nid d'un objectif
    },
    vieNid: (i, part) => rendu?.vieObjet('poi', i, part),
    boss: (ev, b, d) => evenementBoss(ev, b, d),
    chute: () => declencherChute(false),
    message: (cle) => {
      if (cle === 'vague') ihm.journal(TC.vague, 'alerte');
      if (cle === 'sansLaser') {
        if (!sansLaserAnnonce) { sansLaserAnnonce = true; annoncer(TC.sansLaserTitre, TC.sansLaser, 6000); } else ihm.journal(TC.sansLaserCourt, 'info');
      }
    },
  }, { ecran: (x, y) => rendu?.versEcran(x, y), vaisseau: () => v, combat: () => combat }));
  // E10 : crises de campagne (crisesExpedition.js) ; encart de suivi sous la contamination.
  // RT : débris, épaves légendaires et remorquage (tracteurExpedition.js).
  const tracteurExp = creerTracteurExpedition({
    galaxie: () => g, expedition: () => ex, vaisseau: () => v, api,
    remorquer: () => aBord && (hoteBarre.filer(() => { quitterLieu(); tracteurExp.livrer(); auLarge(true); }), true),
    etatPoi: (i) => etatsPois[i],
    journal: (t, genre) => ihm.journal(t, genre),
    annoncer: (titre, texte, ms, danger) => annoncer(titre, texte, ms, danger),
    viser: (x, y) => { cible = { x, y, objet: null }; },
    arreterDistorsion: () => { if (dist.etat !== 'arret') dist.arreter(); croisiere = 0; },
    renfort: (k, n, d) => combat.renfort(k, n, d),
    encartChange: () => mesurerZoneLibre(),
  });
  const crisesExp = creerCrisesExpedition({
    galaxie: () => g, expedition: () => ex, vaisseau: () => v,
    etatPoi: (i) => etatsPois[i], nidDetruit: (i) => combat.nidDetruitId(i),
    identifier(genre, i) {
      const o = genre === 'poi' ? g.pois[i] : g.sorties[i];
      if (!o) return;
      if (genre === 'poi') { if (etatsPois[i] < 2) etatsPois[i] = 2; } else etatsSorties[i] = 2;
      brouillard.reveler(o.x, o.y, g.rayonScanner * 0.6);
      aSauver = true;
    },
    couperDistorsion: () => { if (dist.etat !== 'arret') dist.arreter(); },
    journal: (t, genre) => ihm.journal(t, genre),
    annoncer: (titre, texte, ms, danger) => annoncer(titre, texte, ms, danger),
    fenetreOuverte,
  });
  ihm.hud.append(crisesExp.element, tracteurExp.element); // RT : l'encart de remorque passe sous celui de la crise
  // EC : le chapitre du secteur (chapitreExpedition.js).
  const chapitreExp = creerChapitreExpedition({
    galaxie: () => g, expedition: () => ex, vaisseau: () => v, api,
    etatPoi: (i) => etatsPois[i],
    identifier(genre, i) {
      const o = genre === 'poi' ? g.pois[i] : g.sorties[i];
      if (!o) return;
      if (genre === 'poi') { if (etatsPois[i] < 2) etatsPois[i] = 2; } else etatsSorties[i] = 2;
      brouillard.reveler(o.x, o.y, g.rayonScanner * 0.6);
      aSauver = true;
    },
    journal: (t, genre) => { ihm.journal(t, genre); if (g) majOngletSecteur(); },
    annoncer: (titre, texte, ms, danger) => { if (ex && partie.etat?.expedition === ex) annoncer(titre, texte, ms, danger); },
    fenetreOuverte,
    nomTouche: (a) => entree.nomTouche(a),
  });
  // Prises (prises.js) : la victoire paie tout de suite, dans la soute.
  function prendre(origine) {
    const voulu = quantites(origine, g?.profondeur || 1, serviceActif(partie.etat, 'prelevement')), fait = api.ajouterCargaison(voulu);
    const gain = Object.entries(fait).filter(([, q]) => q > 0).map(([id, q]) => `+${q} ${nomQuantite(id, q)}`).join(', ');
    if (gain) ihm.journal(TPR[origine].replace('{gain}', gain), 'gain');
    if (Object.entries(voulu).some(([id, q]) => (fait[id] || 0) < q)) ihm.journal(TPR.plein, 'info');
    aSauver = true;
    return fait;
  }
  function payerEpaves() {
    const l = epavesDues(ex);
    if (!l.length) return;
    partie.modifier(() => { ex.prises = [...(ex.prises || []), ...l]; });
    for (let i = 0; i < l.length; i++) prendre('epave');
  }
  function chargerCombat() {
    rendu?.oublierCombat();
    combat.charger(g, ex.combat);
    for (const id of combat.morts) if (id[0] === 'n' || id[0] === 'b') rendu?.eteindre('poi', Number(id.slice(1)));
    combat3d?.remettre();
    hudCombat.vider();
    boss3d?.charger(); hudBoss.vider();
    teinteVoulue = combat.boss.eteinte ? 1 : 0; teinteCourante = teinteVoulue; majTeinte();
    groupesSignales.clear();
    secousse = 0; chuteEnCours = false; chuteAffichee = false; partCoque = -1;
    bouclierTombe = combat.bouclier < 0.5; coqueBasseSignalee = combat.coque <= combat.max().coque * DEFENSE.coqueBasse;
    if (combat.tombe) declencherChute(true);
    repriseCombat = !combat.tombe && Boolean(ex.combat?.actifs?.length);
  }
  // --- Boss (E9) ------------------------------------------------------------------------
  let boss3d = null, teinteVoulue = 0, teinteCourante = 0;
  function majTeinte() {
    const k = teinteCourante, c = ETEINTE.teinte;
    rendu?.teinte(1 + (c[0] - 1) * k, 1 + (c[1] - 1) * k, 1 + (c[2] - 1) * k);
  }
  const victoire = (V) => { if (aBord) radio.push(`${V.titre}. ${V.texte}`); else hudBoss.victoire(V); };
  function evenementBoss(ev, b, d) {
    const nom = nomBoss(b);
    if (ev === 'approche') {
      // Le panneau du boss s'ouvre une fois, à son approche (s'il est identifié).
      // Renvoie false tant qu'il n'a pas pu s'ouvrir (point pas encore identifié, autre fenêtre).
      if (etatsPois[b.i] < 2 || fenetreOuverte() || chuteEnCours || saut) return false;
      cible = null; ouvrir({ genre: 'poi', ref: b.p });
    } else if (ev === 'engage') {
      if (cible?.objet?.ref === b.p) cible = null; // le vaisseau ne cherche plus à s'amarrer dedans
      if (etatsPois[b.i] < 2) etatsPois[b.i] = 2;
      annoncer(TB.engageTitre.replace('{nom}', nom), b.type === 'nidmere' ? TB.engageNidmere : b.type === 'source' ? TB.engageSource : TB.engageGardien, 6000, true);
      ihm.journal(TB.journalEngage.replace('{nom}', nom), 'alerte');
    } else if (ev === 'phase') {
      const ph = TB.types[b.type].phases[b.phase];
      annoncer(TB.phaseTitre.replace('{phase}', ph), TB.phaseTextes[b.type][b.phase] || '', 4500, true);
      ihm.journal(TB.journalPhase.replace('{nom}', nom).replace('{phase}', ph), 'alerte');
      secousse = Math.min(12, secousse + 8);
    } else if (ev === 'expose') ihm.journal(TB.journalExpose, 'info');
    else if (ev === 'repli') ihm.journal(TB.journalRepli.replace('{nom}', nom), 'info');
    else if (ev === 'vaincu') {
      boss3d?.mourir(b);
      // E8 : XP du boss, en plus de celle de l'explosion. Les gardiens ont leur propre type
      // (ruche, croiseur, echo) mais une seule clé d'XP : « gardien ».
      herosExp.xp(b.type === 'nidmere' ? 'nidmere' : 'gardien');
      prendre('boss');
      rendu?.eteindre('poi', b.i);
      if (etatsPois[b.i] < 3) etatsPois[b.i] = 3;
      secousse = 14;
      const n = g.profondeur;
      if (b.type === 'nidmere') {
        partie.modifier((e) => { e.ressources.noyaux = (e.ressources.noyaux || 0) + (b.D.noyaux || 1); });
        teinteVoulue = 1;
        victoire({ titre: TB.eteinteTitre, texte: TB.eteinteTexte.replace('{galaxie}', g.nom), gain: [TB.eteinteNoyau, d?.butin].filter(Boolean).join(' '), genre: 'eteinte' });
        chapitreExp.bossVaincu(b); // EC : nid-mère d'un objectif (indice compté après la victoire)
        ihm.journal(TB.journalEteinte, 'gain');
      } else if (b.type === 'source') { // E11 : le boss final (aucune balise : on en repart par la Cartographie)
        partie.modifier((e) => { e.ressources.noyaux = (e.ressources.noyaux || 0) + (b.D.noyaux || 0); });
        const ch = chapitreExp.bossVaincu(b);
        teinteVoulue = 1;
        victoire({ titre: TB.sourceTitre, texte: ch || !chapitreExp.lieu ? TB.sourceTexte : TB.sourceEncore, gain: [TB.sourceNoyaux, d?.butin].filter(Boolean).join(' '), genre: 'eteinte' });
        ihm.journal(TB.journalSource, 'gain');
      } else {
        let deja = false;
        partie.modifier((e) => {
          const ds = e.descente || (e.descente = { record: 1, balises: [] });
          deja = ds.balises.includes(n);
          if (!deja) ds.balises = [...ds.balises, n].sort((x, y) => x - y);
          ds.record = Math.max(ds.record || 1, n);
        });
        const ch = chapitreExp.bossVaincu(b); // EC : le gardien du secteur libère le secteur
        victoire({ titre: (ch?.titre || TB.gardienTitre).replace('{nom}', nom), texte: ch ? ch.texte : chapitreExp.lieu ? TB.gardienTexteSecteur : (deja ? TB.gardienTexteDeja : TB.gardienTexte).replace('{n}', n), gain: d?.butin || '', genre: 'gardien' });
        // Dans un secteur (EC), la profondeur n'est plus montrée ; sa libération a sa propre ligne.
        if (!chapitreExp.lieu) ihm.journal(TB.journalGardien.replace('{n}', n), 'gain');
        else if (!ch) ihm.journal(TB.journalGardienSecteur, 'gain');
      }
      aSauver = true;
      partie.sauverMaintenant();
    }
  }
  // « Affronter » (panneau du boss) : le combat s'engage et le vaisseau se place à portée.
  function affronter(p) {
    const e = combat.boss.etat(p.i);
    if (!e || e.etat === 'mort' || chuteEnCours) return;
    combat.boss.engager(p.i);
    const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy) || 1;
    const r = e.rayon + BOSS.engagement * 0.6;
    if (d > r + 40) { cible = { x: e.x + (dx / d) * r, y: e.y + (dy / d) * r, objet: null }; rendu?.marquerClic(cible.x, cible.y); }
  }
  function majBoutonTir() { for (const b of [ihm.boutons.tir]) b.setAttribute('aria-pressed', String(tirActif)); }
  function basculerTir() {
    if (chuteEnCours) return;
    tirActif = !tirActif;
    combat.tirBascule();
    majBoutonTir();
    if (!tirActif) { annoncerCourt(reglages.valeurs.tirAuto !== false ? TC.tirCoupe : TC.tirCoupeSansAuto); return; }
    if (!armesMontees().some(Boolean)) { annoncerCourt(TC.sansArme); return; }
    const laser = aLaser();
    const rocher = rendu && rendu.rocherProche(v.x, v.y, Math.min(TIR.portee, ARMES.laser.portee), TIR.tailleMin); // comme combat.js
    const portee = Math.max(...armesMontees().map((a) => ARMES[a]?.portee || 0));
    const nid = g.pois.some((p) => p.type === 'nid' && !combat.nidDetruitId(p.i) && Math.hypot(p.x - v.x, p.y - v.y) < portee);
    if (!laser && rocher && !nid) { sansLaserAnnonce = true; annoncer(TC.sansLaserTitre, TC.sansLaser, 6000); }
    annoncerCourt(nid || (laser && rocher) ? (laser ? TC.tirActifLaser : TC.tirActif) : TC.tirRien);
  }
  function tirPossible() { return !zoneMorte && dist.etat === 'arret' && !chuteEnCours; }
  function majCombat(dt) {
    combat.maj(dt, {
      peutTirer: tirPossible(),
      ennemisActifs: !zoneMorte && dist.etat !== 'active' && dist.etat !== 'sortie' && !chuteEnCours,
      tirActif, tirAuto: reglages.valeurs.tirAuto !== false,
    });
    for (const e of combat.ennemis) {
      if (e.etat !== 'agressif' || groupesSignales.has(e.groupe)) continue;
      groupesSignales.add(e.groupe);
      ihm.journal(TC.contact.replace('{nom}', e.type === 'rejeton' ? TC.essaim : TC.sentinelle), 'alerte');
      if (e.espece && !formesVues.has(e.espece)) { formesVues.add(e.espece); ihm.journal(ESPECES[e.espece].premier, 'alerte'); }
    }
    if (bouclierTombe && combat.bouclier >= combat.max().bouclier - 0.01) { bouclierTombe = false; ihm.journal(TC.bouclierRecharge, 'info'); }
  }
  // Coque à 0 : explosion, puis (quelques instants après) l'écran « Vaisseau perdu ».
  function declencherChute(immediat) {
    if (chuteEnCours) return;
    chuteEnCours = true; chuteAffichee = false;
    tirActif = false; majBoutonTir();
    cible = null; v.vx = 0; v.vy = 0; dist.arreter(); croisiere = 0;
    if (!immediat) { combat3d?.exploserVaisseau(v.x, v.y); secousse = 14; }
    tChute = immediat ? 0 : RETOURS.explosionChute;
    aSauver = true;
    partie.sauverMaintenant();
  }
  function majChute(dt) {
    if (!chuteEnCours || chuteAffichee) return;
    tChute -= dt;
    if (tChute > 0) return;
    chuteAffichee = true;
    hudCombat.chute(ex.cargaison, () => perdreEtRentrer());
  }
  // Chute : la cargaison est perdue ; rien d'autre.
  function perdreEtRentrer() {
    if (!partie.etat?.expedition || partie.etat.expedition !== ex) return;
    const bilan = faireBilan();
    bilan.perdu = bilan.cargaison; bilan.cargaison = {}; bilan.chute = true;
    partie.modifier((e) => { e.expedition = null; });
    partie.sauverMaintenant();
    hudCombat.cacherChute();
    terminer(bilan);
  }

  function logique(dt) {
    bouger(dt);
    majCombat(dt);
    scanner();
    majZoneMorte();
    verifierCoupure();
    majProximite();
    ex.dureeMs += dt * 1000;
    ex.contamination = Math.min(CONTAMINATION.max, ex.contamination + tauxContamination * crisesExp.facteurContamination * dt); // E10 ; E8 : le bonus du héros passe par modificateurs()
    crisesExp.maj(dt); // E10
    tracteurExp.maj(dt, { distorsion: dist.engagee }); // RT
    rafraichirContamination();
    tRadar += dt;
    if (tRadar >= (dist.engagee ? RADAR.intervalleDistorsion : RADAR.intervalle)) { tRadar = 0; balayer(); }
  }

  // --- Boucle -----------------------------------------------------------------------
  function image(dt) {
    if (!ex || (partie.etat?.expedition !== ex && !saut)) return;
    majFluidite(dt);
    if (!moinsAnim.matches) dt = rendu.echelleTemps?.(dt) ?? dt; // EG : ralenti très court (moments forts)
    if (rendu.dimensionner()) mesurerDecalage();
    if (saut) avancerSaut(dt);
    else if (!fenetreOuverte() && !document.hidden && !chuteEnCours) logique(dt);
    if (!ex || (partie.etat?.expedition !== ex && !saut)) return;
    majChute(dt);
    secousse = Math.max(0, secousse - secousse * RETOURS.secousse.decroissance * dt - dt);
    tAnim += dt;
    ageImpulsion = Math.min(1, ageImpulsion + dt / RADAR.dureeImpulsion);
    suivreCamera(dt);
    // Saut : la caméra garde le vaisseau et la sortie dans la vue, et se rapproche un peu.
    const enSaut = saut && !saut.charge;
    if (enSaut) {
      const k = 0.45 * Math.min(1, saut.anim.rendu.p * 2);
      cam.x = v.x + (saut.sortie.x - v.x) * k; cam.y = v.y + (saut.sortie.y - v.y) * k;
      ecartCam.x = cam.x - v.x; ecartCam.y = cam.y - v.y;
    }
    majLointain();
    // Sauvegarde régulière de la position et du brouillard (l'écriture recopie l'état).
    tSauvegarde += dt * 1000;
    majBoutonDistorsion();
    if (tSauvegarde >= (dist.engagee ? DISTORSION.sauvegardeMs : SAUVEGARDE.intervalleExpeditionMs)) {
      tSauvegarde = 0;
      if (aSauver || Math.hypot(v.x - ex.x, v.y - ex.y) > 1) { aSauver = false; partie.programmer(); }
    }
    for (const o of scenePois) { const e = o.p.absente ? 0 : etatsPois[o.p.i]; o.etat = Math.min(2, e); o.visite = e === 3; }
    for (const o of sceneSorties) o.etat = etatsSorties[o.s.i];
    // Panneau central : réécrit seulement quand l'état ou la vitesse affichée change.
    const etatTexte = etatVaisseau(), vit10 = Math.round(Math.hypot(v.vx, v.vy) / 10) * 10;
    if (etatTexte !== etatAffiche || vit10 !== vitesseAffichee) {
      etatAffiche = etatTexte; vitesseAffichee = vit10;
      ihm.majEtat({ etat: etatTexte, vitesse: TEXTES.console.vitesse.replace('{v}', nombre(vit10)) });
    }
    tHorloge += dt;
    if (tHorloge > 0.5 || dt === 0) { tHorloge = 0; E.horlogeExp.textContent = horodate(true); }
    tMinicarte += dt;
    if (tMinicarte >= 1 / MINICARTE.frequence || dt === 0) {
      tMinicarte = 0;
      refsReperes.length = 0; for (const r of reperes) refsReperes.push(r.ref);
      refsEchos.length = 0; for (const r of echos) refsEchos.push(r.ref);
      const cb = combat.cible;
      ihm.majArmes(armesMontees());
      ihm.majCible(cb && cb.genre !== 'boss' && cb.pvMax ? { nom: cb.genre === 'nid' ? ENNEMIS.nid.nom : ENNEMIS[cb.type]?.nom || TEXTES.console.cibleRocher, part: cb.pv / cb.pvMax, pv: Math.max(1, Math.ceil(cb.pv)), nombre: combat.ennemis.filter((e) => e.etat === 'agressif').length } : null);
      minicarte.dessiner({ ennemis: combat.ennemis, rayonScanner: g.rayonScanner, x: v.x, y: v.y, angle: v.angle, pois: scenePois, sorties: sceneSorties, reperes: refsReperes, echos: refsEchos, empreinte: rendu.empreinte(), zoneMorte, quete: crisesExp.cible, faisceau: tracteurExp.scene.faisceau });
    }
    const s = sceneRendu, ma = moinsAnim.matches;
    s.saut = enSaut ? saut.anim.rendu : null;
    s.cam = cam; s.champ = enSaut ? champ * (1 - 0.2 * Math.min(1, saut.anim.rendu.p * 1.5)) : champEcran(); s.rapproche = rapproche; s.decalage = decalage; s.dt = dt; s.moinsAnim = ma; s.t = tAnim; s.vaisseau = v; s.trainee = trainee;
    s.rayonScanner = g.rayonScanner;
    s.cible = cible && !cible.objet ? cible : null;
    s.survol = cible?.objet ? cible.objet.ref : proche ? proche.ref : null;
    s.pois = scenePois; s.sorties = sceneSorties; s.lointain = lointain;
    if (ageImpulsion < 1 && !ma) { s.impulsion = impulsionRendu; impulsionRendu.age = ageImpulsion; impulsionRendu.rayon = radar().portee; } else s.impulsion = null;
    s.distorsion.charge = dist.etat === 'charge' ? dist.charge : 0; s.distorsion.intensite = dist.intensite; s.distorsion.eclair = dist.eclair;
    s.nomsApres = true;
    s.tir.cible = chuteEnCours ? null : combat.cible;
    s.secousse = secousse;
    rendu.dessiner(s);
    majReperes(); rendu.etiqueter(obstaclesEtiquettes, zoneLibre);
    // Combat : barres, hologramme, barre du vaisseau, repères des ennemis hors champ.
    const M = combat.max();
    hudCombat.majDefense(combat.coque, M.coque, combat.bouclier, M.bouclier);
    const pc = Math.ceil((combat.coque / M.coque) * 12) / 12;
    if (pc !== partCoque) { partCoque = pc; rendu.vieVaisseau(pc); }
    hudCombat.majReperes(combat.ennemis, rendu.versEcran, zoneLibre, rendu.versEcran(v.x, v.y));
    // E9 : barre du boss (la place prise change : zone libre remesurée), teinte de la galaxie éteinte.
    if (hudBoss.maj(chuteEnCours ? null : combat.boss.actif)) mesurerZoneLibre();
    if (teinteCourante !== teinteVoulue) {
      teinteCourante = teinteVoulue > teinteCourante ? Math.min(teinteVoulue, teinteCourante + dt / 3) : Math.max(teinteVoulue, teinteCourante - dt / 3);
      majTeinte();
    }
  }

  // Fluidité : compteur (écrit seulement quand le nombre change) et allègement automatique.
  function majFluidite(dt) {
    const compte = dt > 0 && !document.hidden && !fenetreOuverte();
    const a = fluidite.image(dt, compte);
    if (fluidite.ipsChange && reglages.valeurs.ips) E.ips.textContent = TEXTES.console.ips.replace('{n}', fluidite.ips);
    if (a && fluiditeAuto && !rendu.alleger(a)) fluidite.plancher();
  }

  function majCompteur() {
    const oui = Boolean(reglages.valeurs.ips);
    E.ips.hidden = !oui;
    if (oui) E.ips.textContent = fluidite.ips ? TEXTES.console.ips.replace('{n}', fluidite.ips) : '…';
  }

  let tHorloge = 0, tMinicarte = 0, etatAffiche = '', vitesseAffichee = -1;
  function etatVaisseau() {
    const C = TEXTES.console;
    if (saut) return TP.saut.etat;
    if (zoneMorte) return C.etatZoneMorte;
    if (dist.etat === 'charge') return C.etatCharge;
    if (dist.etat === 'active') return C.etatDistorsion;
    if (dist.etat === 'sortie') return C.etatSortie;
    if (v.boost > 0.5) return C.etatBoost;
    if (croisiere > 0.5) return C.etatCroisiere;
    return Math.hypot(v.vx, v.vy) > 8 ? C.etatRoute : C.etatArret;
  }

  // --- Chargement du rendu 3D -----------------------------------------------------------
  function preparerRendu() {
    if (rendu) return Promise.resolve(rendu);
    if (!chargementRendu) {
      chargementRendu = (async () => {
        if (!studioDisponible()) throw new Error('webgl');
        // E2e.2 : halo lumineux fait maison (rendu3d.js), plus de modules de post-traitement.
        const [THREE, { mergeGeometries }, { creerRendu3D }] = await Promise.all([
          import('three'),
          import('three/addons/utils/BufferGeometryUtils.js'),
          import('./rendu3d.js'),
          import('./coques3d.js').then((C) => C.pret(modeleVaisseau())), // la coque avant le premier regard
        ]);
        rendu = creerRendu3D(THREE, { mergeGeometries }, {
          canvas, etiquettes: calqueEtiquettes, modele: () => modeleVaisseau(), // EV
        });
        combat3d = creerCombat3D(rendu, combat, { secteur: () => chapitreExp.secteur?.id || 1 + Math.floor(((g?.profondeur || 1) - 1) / 5) });
        rendu.surDepart((x, y, h) => combat3d.bouche(x, y, h));
        boss3d = creerBoss3D(rendu, combat);
        creerTracteur3D(rendu, tracteurExp.scene); // RT
        return rendu;
      })();
      chargementRendu.catch(() => { chargementRendu = null; });
    }
    return chargementRendu;
  }

  function afficherErreurRendu(erreur) {
    messageScene.hidden = false;
    messageScene.replaceChildren(
      el('h2', {}, TEXTES.console.webglTitre),
      el('p', {}, erreur?.message === 'webgl' ? TEXTES.console.webglTexte : TEXTES.console.chargementEchec),
      el('button', { class: 'bouton', type: 'button', onclick: () => ecrans.afficher('phare') }, TEXTES.console.retourPhare),
    );
  }

  return {
    element,
    // Pour les essais automatiques.
    get etat() {
      if (!g || !ex) return null;
      return {
        x: v.x, y: v.y, vx: v.vx, vy: v.vy, angle: v.angle, vitesse: Math.hypot(v.vx, v.vy), croisiere,
        distorsion: dist.etat, intensiteDistorsion: dist.intensite, morceauxBrouillard: brouillard.nombreMorceaux,
        cible: cible ? { x: cible.x, y: cible.y, objet: cible.objet ? `${cible.objet.genre}${cible.objet.ref.i}` : null, radar: cible.radar ? `${cible.radar.genre}${cible.radar.ref.i}` : null } : null,
        graine: g.graine, profondeur: g.profondeur, nom: g.nom, taille: g.taille.id, particularite: g.particularite.id, rayon: g.rayon,
        boost: v.boost, rayonScanner: g.rayonScanner, zoom: rendu.zoom, densite: rendu.densite, cranAllegement: rendu.cranAllegement, bloom: rendu.bloom, distanceCamera: rendu.distance, mesures: rendu.mesures, champ, champVise, decorEnCache: rendu.decorEnCache,
        cam: { ...cam }, zoneMorte, lointain: { ...lointain },
        reperes: reperes.map((r) => `${r.genre}${r.ref.i}`), echos: echos.map((r) => `sortie${r.ref.i}`), repereGalaxie: Boolean(repereGalaxie),
        pois: g.pois.map((p) => ({ i: p.i, graine: p.graine, legende: p.legende, type: p.type, nom: p.nom, x: p.x, y: p.y, etat: etatsPois[p.i], objectif: p.objectif })),
        sorties: g.sorties.map((s) => ({ i: s.i, type: s.type, x: s.x, y: s.y, etat: etatsSorties[s.i], destination: s.destination, vers: s.vers })),
        casesVues: brouillard.vues,
        contamination: ex.contamination, cargaison: { ...ex.cargaison }, carburant: ex.carburant, capacite: capaciteSoute(),
        proche: proche ? `${proche.genre}${proche.ref.i}` : null,
        saut: saut ? { phase: saut.anim.phase, t: saut.anim.t, type: saut.sortie.type, charge: saut.charge } : null,
        quete: crisesExp.cible ? { ...crisesExp.cible } : null, // E10 : cible d'une quête de crise
        galaxies: ex.galaxies, plusProfond: ex.plusProfond,
        tir: { actif: tirActif, cible: combat.cible && !combat.cible.genre ? { id: combat.cible.id, x: combat.cible.x, y: combat.cible.y, s: combat.cible.s } : null, detruits: rochersDetruits.size, laser: combat.laser.actif },
        combat: {
          coque: combat.coque, bouclier: combat.bouclier, max: combat.max(), tombe: combat.tombe, chute: chuteEnCours, ecranChute: chuteAffichee,
          cible: combat.cible ? { id: combat.cible.id, genre: combat.cible.genre || 'rocher', x: combat.cible.x, y: combat.cible.y } : null,
          ennemis: combat.ennemis.map((e) => ({ id: e.id, type: e.type, etat: e.etat, x: e.x, y: e.y, pv: e.pv, pvMax: e.pvMax })),
          projectiles: combat.projectiles.filter((p) => p.actif).length, morts: combat.morts.size, armes: [...armesMontees()],
        },
        // E9 : boss de la galaxie, barre affichée, galaxie éteinte.
        boss: combat.boss.liste.map((b) => ({ i: b.i, type: b.type, etat: b.etat, pv: b.pv, pvMax: b.pvMax, phase: b.phase, phases: b.D.phases.length, expose: b.expose, x: b.x, y: b.y, rayon: b.D.rayon, attaque: b.att ? b.att.nom : null })),
        tracteur: tracteurExp.etatEssai, // RT
        barreBoss: hudBoss.visible, eteinte: combat.boss.eteinte,
      };
    },
    versEcran: (x, y) => {
      const e = rendu.versEcran(x, y);
      const r = carte.getBoundingClientRect();
      return { x: e.x + r.left, y: e.y + r.top };
    },
    // Essais de fluidité : calcule et dessine une image (sans faire avancer le temps).
    mesurerImage() { image(0); },
    // Essais : fait avancer le jeu de n pas de dt secondes, sans dessiner (longs trajets).
    simuler(dt, n = 1) { for (let k = 0; k < n && !fenetreOuverte(); k++) logique(dt); },
    // Essais : comme le bouton de distorsion.
    basculerDistorsion() { basculerDistorsion(); },
    // Essais : taille de la sauvegarde du brouillard (caractères).
    get tailleTrace() { return brouillard.encoder().length; },
    // Essais et captures : lève tout le brouillard.
    revelerTout() { brouillard.reveler(v.x, v.y, 12000); },
    // Essais : sonde du brouillard (case vue ?) et de la sauvegarde du trajet.
    vu: (x, y) => brouillard.vu(x, y),
    // Essais : place le vaisseau directement (sans passer par le pilotage).
    teleporter(x, y) {
      v.x = x; v.y = y; v.vx = 0; v.vy = 0; croisiere = 0; trainee = []; dist.arreter();
      ecartCam.x = 0; ecartCam.y = 0;
      cam.x = x; cam.y = y; cible = null; scanner(true);
      viderReperes(); tRadar = RADAR.intervalle;
    },
    // Essais et captures : identifie (et rend visibles) les objets à moins de r du vaisseau.
    identifierPres(r) {
      for (const p of g.pois) if (Math.hypot(p.x - v.x, p.y - v.y) < r && etatsPois[p.i] < 2) etatsPois[p.i] = 2;
      for (const s of g.sorties) if (Math.hypot(s.x - v.x, s.y - v.y) < r) { etatsSorties[s.i] = 2; sortiesProches.add(s.i); }
      aSauver = true;
    },
    // Essais : ajoute (ou retire) des ressources, comme un butin (carburant : soute).
    ajouter(res) { return api.ajouterCargaison(res); },
    // Essais : lance un balayage radar tout de suite.
    balayer() { balayer(); },
    // Essais de fluidité : coupe (ou remet) la baisse automatique de la densité.
    // E2e.3 : couper l'allègement remet aussi le premier cran (mesures à qualité de référence).
    set fluiditeAuto(oui) { fluiditeAuto = Boolean(oui); if (!fluiditeAuto) rendu?.remettre(); },
    get fluidite() { return { ips: fluidite.ips }; },

    entrer() {
      if (!partie.etat?.expedition) { ecrans.afficher('phare'); return; }
      if (sansCarte()) { aLaBarre(); return; }
      aBord = false;
      if (partie.etat.expedition.abordage) { ecrans.afficher('abordage'); return; } // E5 : reprise dans l'épave
      fond.mode('expedition');
      enCours = true;
      const j = ++jeton;
      messageScene.hidden = false;
      messageScene.replaceChildren(el('p', { class: 'exp-chargement' }, TEXTES.console.chargement));
      preparerRendu().then(() => {
        if (j !== jeton || !enCours) return;
        demarrer();
        calibrer();
        messageScene.hidden = true;
        signalTraite(); escaler();
      }, (erreur) => {
        if (j !== jeton || !enCours) return;
        afficherErreurRendu(erreur);
      });
    },
    // Le poste de pilotage (src/ecranAbordage.js) ; null quand la carte sert encore (sans carte graphique).
    get barre() { return aBord ? barre : null; },
    get galaxie() { return g; }, // essais
    // Essais : le rendu 3D est prêt et la boucle tourne.
    get pret() { return Boolean(stop); },
    get rendu() { return rendu; },
    get combat() { return combat; },
    prendre, // prises (essais)
    get chapitre() { return chapitreExp; }, // EC (essais)
    get tracteur() { return tracteurExp; }, // RT (essais)
    sauter: (i) => sauter(g.sorties[i]), // RT (essais) : comme « Sauter » dans le panneau d'une sortie
    // E12 : la musique passe au saut pendant l'animation.
    get enSaut() { return Boolean(saut); },
    // ES : ce que les bruitages suivent (src/sonsJeu.js), lu dix fois par seconde.
    get sonore() {
      if (!stop || !ex) return null;
      const lc = combat.laser.actif && combat.laser.cible ? combat.laser.cible : null, el = lc && rendu?.versEcran(lc.x, lc.y);
      let n = 0, tirPan = 0;
      for (const p of combat.projectiles) if (p.actif) { n++; if (p.age < 0.15) tirPan = ((rendu?.versEcran(p.x, p.y).x ?? innerWidth / 2) / innerWidth - 0.5) * 1.5; }
      return { v, dist, boost: boostVoulu, chute: chuteEnCours, saut: saut && !saut.charge ? saut.sortie.type : null, laser: lc ? { x: el?.x, rocher: !lc.genre } : null, projectiles: n, tirPan, tracteur: tracteurExp.enRemorque ? 1 : tracteurExp.scene.tenus.some((s) => s.d) ? 0.5 : 0 };
    },
    basculerTir() { basculerTir(); },
    sortir() {
      enCours = false;
      jeton++;
      messageScene.hidden = true;
      if (!stop) return;
      fermerExpedition();
    },
  };

  // Calibrage (E2e.3, demande d'Andreas : « aucun lag au début, pour chaque joueur ») : pendant
  // l'écran de chargement, quelques images sont dessinées et chronométrées jusqu'à la fin réelle
  // du dessin ; si elles sont trop lentes pour FLUIDITE.vise i/s, le rendu saute tout de suite au
  // bon cran d'allègement (au plus trois essais), avant que le joueur ne voie la scène. La mesure
  // continue ensuite en jeu (fluidite.js) pour les cas que le calibrage n'a pas vus.
  function calibrer() {
    if (!stop || !fluiditeAuto) return;
    const budget = 1000 / FLUIDITE.vise;
    for (let essai = 0; essai < 3; essai++) {
      image(0); rendu.finir(); // première image d'un cran : tailles et calques mis en place
      const t = [];
      for (let i = 0; i < 3; i++) {
        const t0 = performance.now();
        image(0);
        rendu.finir();
        t.push(performance.now() - t0);
      }
      t.sort((a, b) => a - b);
      const part = budget / t[1];
      if (part >= 1 || !rendu.alleger(part)) break;
    }
    fluidite.repartir();
  }

  function demarrer() {
    charger();
    rafraichirContamination();
    majToucheAction();
    champ = champVise = bornerChamp(reglages.valeurs.champ);
    zoomer(1);
    joystick = entree.creerJoystick(carte);
    retirerDesignation = entree.surDesignation(carte, designer);
    retirerAvant = partie.avantEcriture(synchroniser);
    retraits.push(
      entree.surAction('valider', (e) => {
        if (document.activeElement === carte || document.activeElement === document.body) { e.preventDefault(); examinerProche(); }
      }),
      entree.surAction('interagir', (e) => { e.preventDefault(); examinerProche(); }),
      entree.surAction('distorsion', (e) => { e.preventDefault(); basculerDistorsion(); }),
      entree.surAction('zoomPlus', (e) => { e.preventDefault(); zoomer(CAMERA.pas); }),
      entree.surAction('zoomMoins', (e) => { e.preventDefault(); zoomer(1 / CAMERA.pas); }),
      entree.surZoom(carte, (f) => zoomer(f), CAMERA.molette),
      entree.surAction('stop', (e) => { e.preventDefault(); arreter(); }),
      entree.surAction('radar', (e) => { e.preventDefault(); tRadar = 0; balayer(); }),
      entree.surAction('tir', (e) => { e.preventDefault(); basculerTir(); }),
      reglages.surChangement((cle) => {
        if (cle === 'touches') majToucheAction();
        if (cle === 'ips') majCompteur();
        if (cle === 'tailleTexte') {
          // Le texte change de taille : noms des objets et repères à remesurer.
          rendu.remesurer();
          for (const r of [...reperes, ...echos, repereGalaxie]) if (r) { r.l = 0; r.nomTexte = null; }
          mesurerDecalage();
        }
      }),
      entree.boutonMaintenu(E.bBoost, 'boost'),
      entree.surPeripherique(() => requestAnimationFrame(() => { if (stop) mesurerZoneLibre(); })),
    );
    fluidite.oublier();
    majCompteur();
    signalerTouches();
    tSauvegarde = 0;
    rendu.dimensionner();
    mesurerDecalage();
    cam.x = v.x; cam.y = v.y;
    ecartCam.x = 0; ecartCam.y = 0;
    majBoutonDistorsion();
    stop = horloge.chaqueImage((dt) => image(dt));
  }

  function fermerExpedition() {
    stop?.(); stop = null;
    if (saut) finirSaut();
    joystick?.detruire(); joystick = null;
    retirerDesignation?.(); retirerDesignation = null;
    while (retraits.length) retraits.pop()();
    clearTimeout(minuterieBandeau);
    hudCombat.cacherChute();
    bandeau.classList.remove('visible');
    obstacleBandeau = null;
    if (minuterieZoom) { clearTimeout(minuterieZoom); minuterieZoom = null; reglages.changer('champ', Math.round(champVise)); }
    viderReperes();
    if (ex && partie.etat?.expedition === ex) partie.sauverMaintenant();
    retirerAvant?.(); retirerAvant = null;
    ex = null;
  }
}
