// Banc de simulation : une partie jouée de bout en bout par un profil, jusqu'à la fin du
// chapitre 1 (secteur 1 repris : indices, gardien abattu, retour au Phare où le faisceau se
// rallume), ou jusqu'à la limite de temps (blocage).
import { creerSimulation, FinExpedition } from './moteur.mjs';
import { graineMath } from './environnement.mjs';
import { lieu, indices, gardienBattu, secretConnu } from '../../src/secteurs.js';
import { departsPossibles, verrouSortie } from '../../src/secteurs.js';
import { SECTEURS } from '../../data/secteurs.js';

const S1 = SECTEURS[0];
const LIMITE = 8 * 3600;          // au-delà : blocage de progression
const LIMITE_EXPEDITION = 3 * 3600;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function jouerPartie(profil, graine) {
  graineMath(graine * 7919 + 13);
  const sim = creerSimulation({ profil, graine });
  const { m, P } = sim;
  let sansProgres = 0, indicesAvant = 0;
  const echecs = new Map();
  sim.echecs = echecs;
  while (m.tChapitre === null && m.t < LIMITE) {
    // --- Phare
    const t0 = m.t;
    m.phareVisites++;
    sim.verifierCrises(true);
    const n = P.auPhare(sim);
    if (!n && m.expeditions > 0) m.phareSansAchat++;
    sim.avancer((P.tPhare + n * P.tAchat) * (m.expeditions ? 1 : 1.5), 'phare');
    m.temps.phare += 0; // compté par avancer
    if (m.t - t0 > 0 && m.expeditions > 0 && !n) m.tempsMorts.push({ t: Math.round(t0), duree: Math.round(m.t - t0), quoi: 'Phare : rien d\'abordable' });
    // --- Départ : la galaxie visitée la plus utile (Cartographie)
    const depart = choisirDepart(sim);
    sim.partir(depart);
    let fin = 'fin';
    try {
      expedition(sim);
    } catch (e) {
      if (!(e instanceof FinExpedition)) throw e;
      fin = e.genre;
    }
    // Un objectif (ou le gardien) raté : on ne le retente qu'avec un vaisseau mieux équipé.
    if ((fin === 'chute' || fin === 'coque') && sim.enCours) echecs.set(sim.enCours, sim.sommeNiveaux());
    sim.enCours = null;
    if (fin === 'chute') sim.tomber(); else if (sim.ex) sim.rentrer(fin);
    const ind = indices(sim.etat, 1);
    if (ind === indicesAvant && !gardienBattu(sim.etat, 1)) sansProgres++; else sansProgres = 0;
    indicesAvant = ind;
    if (sansProgres >= 12) { m.blocages.push({ t: Math.round(m.t), raison: `12 expéditions de suite sans indice ni gardien (indices ${ind}, tentatives du gardien ${m.gardien.tentatives})` }); break; }
  }
  if (m.tChapitre === null && !m.blocages.length) m.blocages.push({ t: Math.round(m.t), raison: `chapitre non fini en ${LIMITE / 3600} h (indices ${indices(sim.etat, 1)}, gardien ${m.gardien.tentatives} tentatives)` });
  m.final = { ressources: { ...sim.etat.ressources }, niveaux: { ...sim.etat.vaisseau.niveaux }, armes: [...sim.etat.vaisseau.armesPossedees], heros: sim.etat.heros.niveau, equipement: { ...sim.etat.heros.equipement }, consommables: { ...sim.etat.consommables }, modules: Object.entries(sim.etat.modules).filter(([, x]) => x.construit).map(([k]) => k), plans: [...(sim.etat.plans || [])], indices: indices(sim.etat, 1), journaux: (sim.etat.journaux || []).length };
  return m;
}

// Objectifs encore à faire que le profil accepte de faire maintenant, galaxie par galaxie.
function objectifsVoulus(sim, lieuId) {
  const L = lieu(lieuId);
  const ind = indices(sim.etat, 1);
  return L.objectifs.filter((o) => !sim.objectifFait(o.id) && (ind < S1.indicesRequis || L.genre === 'secret' ? true : false)
    && (!sim.P.objectifsEvites.includes(o.type) || besoinCombat(sim)) && pret(sim, o.id));
}
// Après un échec, on attend d'avoir amélioré le vaisseau ou l'équipement.
function pret(sim, id) {
  const n = sim.echecs.get(id);
  return n === undefined || sim.sommeNiveaux() > n;
}
// Le Prudent fait les objectifs de combat seulement s'il n'y a plus d'autre moyen d'avoir ses
// indices.
function besoinCombat(sim) {
  const ind = indices(sim.etat, 1);
  const pacifiques = S1.galaxies.flatMap((g) => g.objectifs).filter((o) => !sim.objectifFait(o.id) && !sim.P.objectifsEvites.includes(o.type)).length;
  return ind + pacifiques < S1.indicesRequis;
}
function galaxiesUtiles(sim) {
  const l = [];
  const ind = indices(sim.etat, 1);
  for (const G of S1.galaxies) if (objectifsVoulus(sim, G.id).length) l.push(G.id);
  if (sim.P.secrets) {
    const X = S1.secrets[0];
    if (lieu(X.id).objectifs.some((o) => !sim.objectifFait(o.id))) l.push(X.id);
  }
  if (ind >= S1.indicesRequis && !gardienBattu(sim.etat, 1) && sim.P.pretPourGardien(sim) && pret(sim, 'gardien')) l.unshift(S1.repaire.id);
  return l;
}
function choisirDepart(sim) {
  const possibles = departsPossibles(sim.etat);
  const utiles = galaxiesUtiles(sim);
  for (const id of utiles) if (possibles.includes(id)) return id;
  // Rien d'utile tant que le vaisseau n'est pas mieux équipé : on va s'équiper dans la
  // galaxie la plus sûre (l'entrée du secteur).
  return S1.galaxies[0].id;
}

function expedition(sim) {
  const { m, P } = sim;
  const t0 = m.t;
  let visites = 0;
  for (;;) {
    if (m.t - t0 > LIMITE_EXPEDITION) throw new FinExpedition('durée');
    if ((sim.ex.contamination || 0) >= P.retourContamination) throw new FinExpedition('contamination');
    const g = sim.g, L = sim.L;
    // Quête de crise d'abord (le point est marqué tout près).
    const q = sim.cibleQuete();
    if (q && dist(q, sim.v) < 250000) { faire(sim, q); continue; }
    // Gardien du secteur.
    if (L?.genre === 'repaire' && !gardienBattu(sim.etat, 1)) {
      const p = g.pois.find((x) => x.type === 'gardien');
      if (indices(sim.etat, 1) < S1.indicesRequis) { allerVers(sim, S1.galaxies[0].id); continue; }
      if (!pret(sim, 'gardien') || !P.pretPourGardien(sim)) { farmer(sim); throw new FinExpedition('équipement'); }
      sim.enCours = 'gardien';
      sim.aller(p);
      m.gardien.tentatives++;
      const gagne = sim.affronter(p);
      sim.enCours = null;
      if (gagne) throw new FinExpedition('gardien');
      continue;
    }
    // Objectifs de cette galaxie.
    const objs = L ? objectifsVoulus(sim, L.id) : [];
    const points = objs.map((o) => g.pois.find((p) => p.objectif === o.id)).filter(Boolean).sort((a, b) => dist(a, sim.v) - dist(b, sim.v));
    if (points.length) {
      // Le plus proche, parfois le suivant (le joueur suit le repère « Indice » ou son idée).
      const p = points.length > 1 && sim.alea() < 0.3 ? points[1] : points[0];
      sim.enCours = p.objectif;
      const arrive = sim.aller(p, { onCoupure: (amas) => explorerCoupure(sim, amas) });
      if (!arrive) continue;
      faireObjectif(sim, p);
      sim.enCours = null;
      explorerAutour(sim, p);
      visites++;
      continue;
    }
    // Rien à faire ici : galaxie suivante.
    const utiles = galaxiesUtiles(sim).filter((id) => id !== L?.id);
    if (!utiles.length) { farmer(sim); throw new FinExpedition('équipement'); }
    allerVers(sim, utiles[0]);
  }
}

// Vers la galaxie id : par la sortie qui y mène (le carburant et les crises décident).
function allerVers(sim, id) {
  const g = sim.g;
  let s = g.sorties.find((x) => x.vers === id);
  if (!s || verrouSortie(sim.etat, id)) {
    // Pas de sortie directe (secret) : passer par sa galaxie hôte.
    const hote = lieu(id)?.hote;
    s = hote && g.sorties.find((x) => x.vers === hote);
  }
  // Toujours rien (la Forge muette ne mène pas au repaire) : un saut vers une galaxie ouverte.
  if (!s) s = g.sorties.find((x) => x.type !== 'porte' && !verrouSortie(sim.etat, x.vers) && lieu(x.vers)?.genre !== 'secret');
  if (!s) throw new FinExpedition('pas de route');
  if (sim.ex.carburant < 1) throw new FinExpedition('carburant');
  if (s.type === 'porte' && (sim.ex.cargaison.donnees || 0) < 2) throw new FinExpedition('données pour la porte');
  sim.aller(s, { onCoupure: (amas) => explorerCoupure(sim, amas) });
  const r = sim.sauter(s);
  if (!r.ok) throw new FinExpedition(r.raison === 'crise' ? 'crise (saut bloqué)' : `saut refusé (${r.raison})`);
}

function faireObjectif(sim, p) {
  const t = { signal: 1, planete: 1, anomalie: 1 };
  if (sim.objectifFait(p.objectif)) return;
  if (p.type === 'epave') sim.aborder(p);
  else if (p.type === 'nid') sim.attaquerNid(p);
  else if (p.type === 'nidmere') sim.affronter(p);
  else if (t[p.type]) { sim.marquerVisite(p); sim.humain(sim.P.tPanneau * 1.6); sim.atteindre(p.objectif); }
}

function faire(sim, p) {
  if (!sim.aller(p)) return;
  if (p.type === 'epave') sim.aborder(p, { complet: false });
  else if (p.type === 'nid') sim.attaquerNid(p);
  else if (p.type === 'planete') sim.sonder(p);
  else if (p.type === 'signal') sim.signal(p);
  else sim.examiner(p);
}

// Autour d'un objectif : ce que le profil fouille (rayon, types, nombre), puis le minage.
function explorerAutour(sim, centre) {
  const E = sim.P.explorer;
  const g = sim.g;
  let n = 0;
  for (;;) {
    if (n >= E.max) break;
    const p = g.pois.filter((x) => E.types.includes(x.type) && sim.etatsPois[x.i] >= 1 && sim.etatsPois[x.i] < 3 && !x.objectif && dist(x, centre) < E.rayon
      && !(x.type === 'nid' && sim.combat.nidDetruitId(x.i))).sort((a, b) => dist(a, sim.v) - dist(b, sim.v))[0];
    if (!p) break;
    faire(sim, p);
    n++;
  }
  if (E.minage) sim.miner(E.minage);
}
// Distorsion coupée par un amas inconnu : le profil s'y arrête (au hasard selon son goût).
function explorerCoupure(sim, amas) {
  if (sim.alea() >= sim.P.arretCoupure) return false;
  const pts = sim.g.pois.filter((p) => p.amas === amas && sim.P.explorer.types.includes(p.type) && !p.objectif);
  if (!pts.length) return false;
  const c = pts.sort((a, b) => dist(a, sim.v) - dist(b, sim.v))[0];
  faire(sim, c);
  explorerAutour(sim, c);
  return false; // on reprend la route vers la destination
}

// S'équiper : fouiller et miner autour de soi (types du profil) pendant farm.duree, puis
// rentrer dépenser au Phare.
function farmer(sim) {
  const F = sim.P.farm;
  const t0 = sim.m.t;
  sim.m.farm = (sim.m.farm || 0);
  try {
    while (sim.m.t - t0 < F.duree) {
      if ((sim.ex.contamination || 0) >= sim.P.retourContamination) break;
      const p = sim.g.pois.filter((x) => F.types.includes(x.type) && sim.etatsPois[x.i] < 3 && !x.objectif && dist(x, sim.v) < 40000
        && !(x.type === 'nid' && sim.combat.nidDetruitId(x.i))).sort((a, b) => dist(a, sim.v) - dist(b, sim.v))[0];
      if (!p) break;
      faire(sim, p);
      if (F.minage) sim.miner(F.minage);
    }
  } finally {
    sim.m.farm += sim.m.t - t0;
  }
}
