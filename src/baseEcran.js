// L'écran de la base : la scène 3D (src/base3d.js), des boutons transparents posés sur les
// bâtiments (leur nom n'apparaît qu'au survol) et un seul panneau, sur le côté, qui n'est là que
// si on a choisi quelque chose. Règles : src/base.js ; textes et coûts : data/base.js.
//
// creerBaseEcran({ ecran, station, boutons, service, garder, journal, entrer }) -> { possible(),
//   entrer() (promesse : vrai si la base est affichée), sortir(), maj(etat), ouvrir(id) (faux :
//   la base n'est pas affichée) }. boutons : les modules, déjà créés par phare.js.

import { el, svg } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { studioDisponible } from './studio3d.js';
import { vueEpave } from './ecranAbordage.js';
import { CORPS, TEXTES_BASE_PIED as TB } from '../data/basePied.js';
import { nefsAllure } from './visages.js';
import { modeleVaisseau } from './vaisseau.js';
import { infirmerieConstruite } from './baieEtat.js';
import { icone, pastilles, texteManque, visage } from './phareVivantEcran.js';
import { emplacementsEtat, installer, construirePlan, plan, attenduAu, occupant, etatPlan, indiceDe } from './phareVivant.js';
import { bloque } from './crises.js';
import { listeQuais } from './quais.js';
import { quais } from './tracteur.js';
import { secteur } from './secteurs.js';
import { ANGLES } from './faisceaux.js';
import { LEGENDES } from '../data/tracteur.js';
import { MODULES } from '../data/modules.js';
import { BATIMENTS, TERRAINS, COEUR_POSITION, NIVEAU_BASE_MAX, QUAIS, PLACES_VISITE, PLACES_SIGNAL, TEXTES_BASE as T } from '../data/base.js';
import { TEXTES_COEUR as TC, COEUR, BOUCLE_MAX } from '../data/coeur.js';
import { jouerSon } from './sons.js';
import { moteurPied, poserPied } from './moteurPied.js';
import { TEXTES_COMPTOIR as TV } from '../data/comptoir.js';
import { TEXTES_RENCONTRES as TX } from '../data/rencontres.js';
import { GENS } from '../data/equipages.js';
import { puissance, verrous, pretACeder, porteOuverte, essaimage, eclos, boucle, dire as direCoeur, nourrir } from './coeur.js';
import { frequentation, palierFrequentation, accueillir, repondre, visite, PLACES_VISITEURS } from './comptoir.js';
import { TEXTES_REGIE as TR, SIGNE_REGIE } from '../data/regie.js';
import { suivre, etatOrdre, cote, transmettre, changerOrdre, lettre } from './regie.js';
import { TEXTES_PHARE_VIVANT as TP } from '../data/phareVivant.js';
import { batiment, nomBatiment, descriptionBatiment, estConstruit, niveau, places, coutConstruction, batir, ameliorer, prochain, actuel, deplacer, manque } from './base.js';

const dire = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
// Le visage de quelqu'un qu'on a croisé dehors (assets/visages/<qui>.webp).
const portrait = (V) => (V.qui ? el('figure', { class: 'visite-qui' }, el('img', { src: new URL(`../assets/visages/${V.qui}.webp`, import.meta.url).href, alt: '', width: 720, height: 900, decoding: 'async', draggable: 'false' }), el('figcaption', {}, el('strong', {}, GENS[V.qui].nom), el('span', {}, GENS[V.qui].role))) : null);
const gains = (g) => pastilles(g, g); // un gain ne manque jamais
const LARGEUR = 460; // place du panneau, en pixels
const PORTE_H = 22;

export function creerBaseEcran({ ecran, station, boutons, service, garder, journal, entrer, partir, registre }) {
  let aDeplacer = null, vue = null, actif = false, dernier = 'chantier', ouvert = null, enDeplacement = null, venu = null;
  const icones = Object.fromEntries(BATIMENTS.map((b) => [b.id, b.icone || b.id]));

  // --- Points cliquables : modules (déjà là), autres bâtiments, terrains, phare ----------------------
  const autres = new Map(), terrains = [];
  const point = (classe, id, nom, action) => el('button', { class: `module base-point ${classe}`, type: 'button', 'data-id': id, onclick: action }, el('span', { class: 'module-texte' }, el('span', { class: 'module-nom' }, nom), el('span', { class: 'module-etat' })));
  for (const b of BATIMENTS) if (b.plan) autres.set(b.id, point('base-seul', b.id, nomBatiment(b.id), () => choisir(b.id)));
  autres.set('phare', point('base-seul', 'phare', TC.porte, () => choisir('phare')));
  TERRAINS.forEach((_, k) => terrains.push(point('base-seul base-terrain', `terrain-${k}`, T.terrain, () => choisir(`terrain-${k}`))));
  // Les épaves légendaires à quai : leur nom au survol, le registre du quai au clic.
  const epaves = new Map(LEGENDES.map((D) => [D.id, point('base-seul base-quai base-absent', `quai-${D.id}`, D.nom, () => choisir(estConstruit(partie.etat, 'rayon-tracteur') ? 'rayon-tracteur' : 'phare'))]));
  // Les visiteurs et les signaux : un repère qu'on voit sans survoler, tant qu'on n'a pas répondu.
  const visiteurs = Array.from({ length: PLACES_VISITEURS }, (_, k) => { const b = point('base-seul base-visite base-absent', `visite-${k}`, '', () => choisir(`visite-${k}`)); b.append(el('span', { class: 'base-appel-visite', 'aria-hidden': 'true' }, '!')); return b; });
  const auPoste = (k) => partie.etat?.comptoir?.visiteurs.find((v) => v.place === k) || null;
  const lieu = (k) => (visite(auPoste(k)?.id)?.vaisseau ? PLACES_VISITE : PLACES_SIGNAL)[k];
  station.append(...autres.values(), ...terrains, ...epaves.values(), ...visiteurs);
  const signaux = new Map(); // petite icône au-dessus d'un bâtiment : seulement s'il y a quelque chose à y faire
  for (const [id, b] of [...boutons, ...autres]) { const s = el('span', { class: 'base-signal', hidden: true, 'aria-hidden': 'true' }); b.append(s); signaux.set(id, s); b.querySelector('.module-nom').after(el('span', { class: 'base-nv' })); }

  const panneau = el('aside', { class: 'base-panneau', hidden: true, 'aria-live': 'polite' });
  const consigne = el('p', { class: 'base-consigne', hidden: true }, T.deplacerAide);
  // La Régie : une seule plaque, sous les réserves. Son ordre en cours, et rien d'autre tant qu'on ne clique pas.
  const signe = () => svg(SIGNE_REGIE, 'viewBox="0 0 24 24" class="regie-signe"');
  const regie = el('button', { class: 'regie-plaque base-seul', type: 'button', 'data-id': 'regie', onclick: () => choisir('regie') }, signe(), el('span', { class: 'regie-titre' }), el('span', { class: 'regie-fait' }));
  ecran.append(regie, panneau, consigne);

  // --- Placement : chaque bouton suit son bâtiment ------------------------------------------------------
  let ou = {};
  const poser = (b, x, z, h, r, y = 0) => {
    const a = vue.projeter(x, y + h / 2, z), l = Math.round(r * 2 * a.k), ht = Math.max(48, Math.round((h * 0.86 + r * 0.7) * a.k)), t = `translate(${Math.round(a.x - l / 2)}px, ${Math.round(a.y - ht / 2)}px)`;
    if (b.style.transform === t && b.style.width === `${l}px`) return;
    b.style.transform = t; b.style.width = `${l}px`; b.style.height = `${ht}px`; b.style.zIndex = String(100 + Math.round(z));
  };
  function placerTout() {
    if (!vue || !actif || vue.pied) return;
    for (const [id, b] of [...boutons, ...autres]) if (ou[id] !== undefined) { const [x, z, y] = TERRAINS[ou[id]]; poser(b, x, z, Math.max(3, vue.hauteur(id)), 6.6, y); }
    const pris = new Set(Object.values(ou)); terrains.forEach((b, k) => { if (!pris.has(k)) { const [x, z, y] = TERRAINS[k]; poser(b, x, z, 1, 7, y); } });
    visiteurs.forEach((b, k) => { if (!b.classList.contains('base-absent')) { const [x, y, z] = lieu(k); poser(b, x, z, 5, 7, y - 1); } });
    for (const [id, b] of epaves) if (!b.classList.contains('base-absent')) { const [x, y, z] = QUAIS[id]; poser(b, x, z, 6, 9, y - 2); }
    poser(autres.get('phare'), COEUR_POSITION[0], COEUR_POSITION[1] + 8, PORTE_H, 6.4, 4);
  }

  // Ce qui attend le joueur sur un bâtiment : quelqu'un à installer, ou de quoi l'améliorer.
  const arrivant = (etat, id) => emplacementsEtat(etat).find((x) => x.etat === 'attente' && x.E.module === id)?.survivant || null;
  const payable = (etat, cout) => Boolean(cout) && !Object.keys(manque(etat, cout)).length;
  const constructibles = (etat) => BATIMENTS.filter((b) => coutConstruction(etat, b.id));

  let anime = null, pose = null;
  function maj(etat) {
    if (!vue || !actif || !etat) return;
    ou = places(etat);
    { const O = etatOrdre(etat); regie.hidden = !O; if (O) { regie.classList.toggle('prete', O.pret); regie.querySelector('.regie-titre').textContent = O.ordre.titre; regie.querySelector('.regie-fait').textContent = O.pret ? TR.pret : O.ordre.genre === 'faire' ? `${O.fait}/${O.ordre.n}` : ''; regie.setAttribute('aria-label', `${TR.nom}. ${O.ordre.titre}`); } }
    const pris = new Set(Object.values(ou)), aBatir = constructibles(etat).some((b) => payable(etat, coutConstruction(etat, b.id)));
    const debout = BATIMENTS.filter((b) => ou[b.id] !== undefined).map((b) => ({ id: b.id, n: niveau(etat, b.id), terrain: ou[b.id] }));
    if (vue.pied) pose = vue.montrer(debout, aPied(etat, debout)).catch((e) => console.warn('Base à pied : une pièce manque', e));
    else pose = vue.montrer(debout, { modele: modeleVaisseau(), anime,
      vie: { f: frequentation(etat), e: essaimage(etat), porte: porteOuverte(etat) ? 1 : 0, puissance: puissance(etat) / 100 + (etatPlan(etat, 'lentille') === 'construit' ? 0.2 : 0), vide: eclos(etat) ? 1 : 0 },
      visiteurs: (etat.comptoir?.visiteurs || []).map((v) => ({ ...v, vaisseau: visite(v.id).vaisseau })),
      faisceaux: (etat.secteurs?.faisceaux || []).map((sid) => ({ sid, couleur: secteur(sid)?.couleur, angle: ANGLES[sid] ?? -1.57 })).filter((x) => x.couleur),
      epaves: quais(etat).map((D) => ({ id: D.id, couleur: D.couleur, place: QUAIS[D.id] })) }).then(placerTout).catch((e) => console.warn('Base : une pièce manque', e));
    { const la = new Set(quais(etat).map((D) => D.id)); for (const [id, b] of epaves) b.classList.toggle('base-absent', !la.has(id)); }
    visiteurs.forEach((b, k) => { const V = visite(auPoste(k)?.id); b.classList.toggle('base-absent', !V); if (V) { b.querySelector('.module-nom').textContent = V.titre; b.setAttribute('aria-label', V.titre); } });
    autres.get('phare').querySelector('.module-nom').textContent = porteOuverte(etat) ? TC.nom : TC.porte;
    anime = null;
    for (const [id, b] of [...boutons, ...autres]) {
      const la = id === 'phare' || ou[id] !== undefined; b.classList.toggle('base-absent', !la); if (!la) continue;
      const p = id !== 'phare' && prochain(etat, id), qui = arrivant(etat, id), s = signaux.get(id), quoi = bloque(`module:${id}`, etat) ? 'crise' : qui ? 'survivant' : id === 'phare' ? (pretACeder(etat) || etatPlan(etat, 'lentille') === 'trouve' ? 'ameliorer' : '') : payable(etat, p?.cout) ? 'ameliorer' : '';
      s.hidden = !quoi; if (s.dataset.quoi !== quoi) { s.dataset.quoi = quoi; s.textContent = { crise: '!', survivant: '+', ameliorer: '▲' }[quoi] || ''; }
      if (id !== 'phare') { b.dataset.niveau = niveau(etat, id); b.querySelector('.base-nv').textContent = dire(T.niveau, { n: niveau(etat, id) }); }
    }
    // Un nouveau venu dont le module n'est pas encore debout (le Marché) attend au pied du phare.
    const sans = emplacementsEtat(etat).find((x) => x.etat === 'attente' && x.E.module && ou[x.E.module] === undefined);
    if (sans) { const s = signaux.get('phare'); s.hidden = false; s.dataset.quoi = 'survivant'; s.textContent = '+'; }
    terrains.forEach((b, k) => { b.classList.toggle('base-absent', pris.has(k)); b.classList.toggle('base-appel', aBatir && !pris.has(k)); });
    placerTout();
    if (ouvert && !panneau.hidden) remplir();
  }

  // Ce que la base à pied doit savoir : les écrans des bornes, qui est où, qui appelle.
  function aPied(etat, debout) {
    const noms = {}, bornes = {}, gens = {};
    for (const { id, n } of debout) {
      const p = prochain(etat, id), S = MODULES.some((m) => m.id === id) && occupant(etat, id), C = S && CORPS[S.id]; noms[id] = nomBatiment(id);
      bornes[id] = [noms[id].toUpperCase().slice(0, 24), `${TB.bornes.niveau} ${n} / ${NIVEAU_BASE_MAX}`, '', bloque(`module:${id}`, etat) ? TB.bornes.crise : arrivant(etat, id) ? TB.bornes.arrive : payable(etat, p?.cout) ? TB.bornes.pret : TB.bornes.ouvrir];
      if (C) gens[id] = [{ qui: S.id, nom: S.nom, nefs: nefsAllure(C), allure: C }];
    }
    const O = etatOrdre(etat);
    return { noms, bornes, gens, modele: modeleVaisseau(), regie: O ? { pret: Boolean(O.pret) } : null, porte: { nom: porteOuverte(etat) ? TC.nom : TC.porte, ouverte: Boolean(porteOuverte(etat)), force: Math.round(puissance(etat) / 10) / 10, verrous: verrous(etat).map((v) => (v.rompu ? 1 : 0)) },
      appels: (etat.comptoir?.visiteurs || []).map((v) => ({ place: v.place, titre: visite(v.id).titre })) };
  }

  // --- Panneau ---------------------------------------------------------------------------------------------
  const bouton = (texte, action, o = {}) => el('button', { class: `bouton ${o.classe || ''}`, type: 'button', 'data-action': o.id, disabled: Boolean(o.attend), onclick: action }, texte);
  // Le panneau change sous la souris après un achat : le second clic d'un double-clic ne doit rien payer.
  let achat = -1e9;
  const agir = (fn, ok) => { if (performance.now() - achat < 450) return null; let r = null; partie.modifier((e) => { r = fn(e); if (r?.ok) suivre(e); }); if (r?.ok) { achat = performance.now(); partie.sauverMaintenant(); ok?.(r); } else if (r?.manque) { ecrans.refus(texteManque(r.manque)); } return r; };
  const ficheArrivant = (S) => el('div', { class: 'base-arrivant' }, visage(S, 'pv-visage-petit'), el('div', {}, el('strong', {}, `${S.nom}, ${S.metier}`), el('p', {}, S.service.texte),
    bouton(dire(T.installer, { nom: S.nom }), () => { anime = S && emplacementsEtat(partie.etat).find((x) => x.survivant === S)?.E.module; agir((e) => installer(e, S.id), () => ecrans.message(dire(TP.installeMessage, { nom: S.nom, service: S.service.nom }))); }, { classe: 'base-orange', id: 'installer' })));

  function ficheBatiment(id) {
    const etat = partie.etat, n = niveau(etat, id), p = prochain(etat, id), a = actuel(etat, id), S = arrivant(etat, id), m = MODULES.find((x) => x.id === id), P = plan(batiment(id).plan);
    const habite = m && occupant(etat, id), attente = m && !habite && !S ? attenduAu(id) : null;
    return [
      el('div', { class: 'base-niveau', role: 'img', 'aria-label': dire(T.niveau, { n }) }, Array.from({ length: NIVEAU_BASE_MAX }, (_, k) => el('i', { class: k < n ? 'plein' : '' })), el('span', {}, n >= NIVEAU_BASE_MAX ? T.niveauMax : dire(T.niveau, { n }))),
      el('p', { class: 'base-texte' }, descriptionBatiment(id)),
      entrer[id] ? bouton(T.entrer[id], () => { if (!garder(id)) entrer[id](); }, { classe: 'base-orange base-entrer', id: 'entrer' }) : null,
      S ? ficheArrivant(S) : null,
      ...(m ? service(id) : []),
      id === 'rayon-tracteur' ? listeQuais(etat) : null, // les épaves légendaires, à quai ou à trouver
      el('dl', { class: 'base-effets' }, el('dt', {}, T.actuel), el('dd', {}, [m?.effet || P?.effet, a?.effet].filter(Boolean).join(' ') || T.sansBonus), p ? el('dt', {}, dire(T.prochain, { n: n + 1 })) : null, p ? el('dd', { class: 'base-gain' }, p.effet) : null),
      p ? el('div', { class: 'base-payer' }, pastilles(p.cout, etat.ressources), bouton(T.ameliorer, () => { anime = id; agir((e) => ameliorer(e, id), (r) => ecrans.message(dire(T.ameliore, { nom: nomBatiment(id), n: r.niveau }))); }, { classe: payable(etat, p.cout) ? 'base-orange' : 'base-terne', id: 'ameliorer' })) : null,
      attente ? el('p', { class: 'base-attente' }, dire(TP.attendSurvivant, { metier: attente.metier }), ' ', indiceDe(partie.etat, attente)) : null,
      bouton(T.deplacer, () => commencerDeplacement(id), { classe: 'base-discret', id: 'deplacer' }),
    ];
  }
  function ficheTerrain(k) {
    const etat = partie.etat, l = constructibles(etat), reste = BATIMENTS.filter((b) => !estConstruit(etat, b.id) && !coutConstruction(etat, b.id));
    return [
      el('p', { class: 'base-texte' }, l.length ? T.terrainAide : T.rienABatir),
      ...l.map((b) => { const cout = coutConstruction(etat, b.id), m = MODULES.find((x) => x.id === b.id); return el('section', { class: 'base-choix', 'data-choix': b.id, onpointerenter: () => vue.apercu(b.id, 1, k), onfocusin: () => vue.apercu(b.id, 1, k), onpointerleave: () => vue.apercu(null) }, el('h3', {}, icone(icones[b.id]), nomBatiment(b.id)), el('p', {}, m?.effet || plan(b.plan)?.effet || descriptionBatiment(b.id)), el('div', { class: 'base-payer' }, pastilles(cout, etat.ressources), bouton(T.construire, () => { anime = b.id; vue.apercu(null); const r = agir((e) => { const x = batir(e, b.id, k); if (x.ok && b.id === 'infirmerie') infirmerieConstruite(e, Date.now()); return x; }, () => { ecrans.message(dire(T.construit, { nom: nomBatiment(b.id) })); choisir(b.id); }); if (!r?.ok) anime = null; }, { classe: payable(etat, cout) ? 'base-orange' : 'base-terne', id: `construire-${b.id}` }))); }),
      reste.length ? el('details', { class: 'base-reste' }, el('summary', {}, `${T.aTrouver} (${reste.length})`), el('ul', {}, reste.map((b) => { const S = !b.plan && attenduAu(b.id), P = plan(b.plan); return el('li', {}, el('strong', {}, nomBatiment(b.id)), ' ', S || P ? indiceDe(etat, S || P) : ''); }))) : null,
    ];
  }
  function fichePhare() {
    const etat = partie.etat, loges = MODULES.filter((m) => occupant(etat, m.id) && !estConstruit(etat, m.id)), L = plan('lentille'), v = etatPlan(etat, 'lentille'), sans = emplacementsEtat(etat).filter((x) => x.etat === 'attente' && x.E.module && ou[x.E.module] === undefined);
    const tire = puissance(etat), su = porteOuverte(etat) ? TC.tire : TC.tireCache, V = verrous(etat), pret = pretACeder(etat), b = boucle(etat);
    return [
      el('p', { class: 'base-texte' }, direCoeur(etat)),
      eclos(etat) ? null : el('div', { class: 'coeur-tire' }, el('span', {}, su), el('i', { role: 'meter', 'aria-valuenow': tire, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': su, style: `--part:${tire}%` }), el('strong', {}, `${tire} %`)),
      !b && !V.some((v) => v.rompu) ? null : el('ul', { class: 'coeur-verrous', 'aria-label': TC.verrous }, V.map((v) => el('li', { class: v.rompu ? 'rompu' : '' }, el('i', { 'aria-hidden': 'true' }), el('span', {}, b || v.rompu ? v.nom : TC.verrouInconnu), el('em', {}, v.rompu ? TC.verrouRompu : TC.verrouTenu)))),
      b ? el('p', { class: 'base-attente' }, `${dire(TC.boucle, { n: b })}. ${dire(TC.dure, { force: Math.round(COEUR.parBoucle.force * b * 100), nombre: Math.round(COEUR.parBoucle.nombre * b * 100), butin: COEUR.parBoucle.butin * b })}`) : null,
      pret ? el('section', { class: 'base-choix coeur-choix' }, el('h3', {}, TC.choixTitre), b ? null : el('p', {}, TC.choix[0]), el('p', { class: 'base-attente' }, b < BOUCLE_MAX ? TC.garde : TC.gardeFin), el('div', { class: 'base-payer' }, bouton(TC.brider, () => { ecrans.message(TC.bride); fermer(true); }, { id: 'brider' }), bouton(TC.nourrir, confirmerNourrir, { classe: 'base-orange', id: 'nourrir' }))) : null,
      el('dl', { class: 'base-effets' }, el('dt', {}, TV.frequentation), el('dd', {}, `${palierFrequentation(etat)}. ${TV.grandit}`)),
      ...sans.map((x) => ficheArrivant(x.survivant)),
      ...loges.flatMap((m) => [el('p', { class: 'base-attente' }, dire(T.sansModule, { nom: occupant(etat, m.id).nom })), ...service(m.id)]),
      v === 'trouve' ? el('section', { class: 'base-choix' }, el('h3', {}, L.nom), el('p', {}, L.effet), el('div', { class: 'base-payer' }, pastilles(L.cout, etat.ressources), bouton(T.lentille, () => agir((e) => construirePlan(e, 'lentille'), () => ecrans.message(L.journal)), { classe: payable(etat, L.cout) ? 'base-orange' : 'base-terne', id: 'lentille' }))) : v === 'construit' ? el('dl', { class: 'base-effets' }, el('dt', {}, L.nom), el('dd', {}, L.effet)) : null,
      bouton(T.phareJournal, journal, { id: 'journal' })];
  }
  // Tout s'efface, on la regarde partir. N'importe quel clic ou touche rend la main.
  function envol() {
    if (!vue) return; ecran.classList.add('base-envol'); jouerSon('boss-engage');
    const rendre = () => { ecran.classList.remove('base-envol'); window.removeEventListener('pointerdown', rendre); window.removeEventListener('keydown', rendre); };
    setTimeout(() => { window.addEventListener('pointerdown', rendre); window.addEventListener('keydown', rendre); }, 900);
    vue.naitre().then(rendre, rendre);
  }
  // Nourrir le coeur : toujours une confirmation, et une copie de la partie avant.
  function confirmerNourrir() {
    const b = boucle(partie.etat), fin = b >= BOUCLE_MAX;
    ecrans.fenetre({ titre: TC.confirmeTitre, classe: 'fenetre-coeur', contenu: el('div', {}, el('p', {}, TC.choix[b]), el('p', { class: 'texte-secondaire' }, fin ? TC.gardeFin : TC.garde)), actions: [
      { texte: TC.brider },
      { texte: fin ? TC.confirmerFin : TC.confirmer, principal: true, action: (f) => {
        f(); partie.copieDeSecours(); let r = null; partie.modifier((e) => { r = nourrir(e); }); if (!r?.ok) return; partie.sauverMaintenant(); fermer();
        ecran.classList.add('coeur-eclat'); setTimeout(() => ecran.classList.remove('coeur-eclat'), 2600);
        const P = r.ne ? TC.naissance : TC.passages[r.boucle]; jouerSon(r.ne ? 'boss-phase' : 'saut-trounoir');
        setTimeout(() => ecrans.fenetre({ titre: P.titre, classe: 'fenetre-coeur', contenu: el('div', {}, [].concat(P.texte).map((x) => el('p', {}, x)), el('div', { class: 'base-payer' }, gains(r.cadeau)), r.ne ? el('p', { class: 'texte-secondaire' }, P.suite) : null), actions: [{ texte: r.ne ? P.fermer : T.fermer, principal: true, action: r.ne ? (g) => { g(); envol(); } : undefined }] }), 1500);
      } }] });
  }
  // Ce que la réponse a donné : on le lit au calme, face à la personne, puis on ferme.
  let suite = null;
  const ficheSuite = ({ V, C }) => [portrait(V), el('p', { class: 'visite-reponse' }, C.texte), el('p', { class: 'base-texte visite-resultat' }, C.resultat),
    el('div', { class: 'base-payer' }, C.gain ? el('span', { class: 'visite-gain' }, TV.recu, gains(C.gain)) : null, bouton(T.fermer, () => fermer(true), { classe: 'base-orange', id: 'fin' }))];
  function ficheVisite(V) {
    const etat = partie.etat;
    return [portrait(V), el('p', { class: 'base-texte' }, V.texte),
      ...V.choix.map((C, k) => el('section', { class: 'base-choix visite-choix' }, el('h3', {}, C.texte),
        el('div', { class: 'base-payer' }, C.cout ? pastilles(C.cout, etat.ressources) : null, C.gain ? el('span', { class: 'visite-gain' }, C.cout ? '→ ' : '', gains(C.gain)) : null,
          bouton(TV.choisir, () => { const s = { V, C }; suite = s; if (!agir((e) => repondre(e, V.id, k))?.ok && suite === s) suite = null; }, { classe: payable(etat, C.cout || {}) ? (C.gain ? 'base-orange' : '') : 'base-terne', id: `repondre-${k}` })))),
      el('p', { class: 'base-attente' }, TV.attend)];
  }
  function ficheRegie() {
    const etat = partie.etat, O = etatOrdre(etat), C = cote(etat); if (!O) return [];
    const o = O.ordre, faire = o.genre === 'faire';
    return [
      el('section', { class: 'base-choix regie-ordre' }, el('h3', {}, el('small', {}, dire(TR.ordre, { n: O.numero })), o.titre), el('p', {}, o.texte),
        faire ? el('div', { class: 'coeur-tire' }, el('span', {}, TR.avance), el('i', { role: 'meter', 'aria-valuenow': O.fait, 'aria-valuemin': 0, 'aria-valuemax': o.n, 'aria-label': o.titre, style: `--part:${O.fait / o.n * 100}%` }), el('strong', {}, dire(TR.enCours, { fait: O.fait, n: o.n }))) : null,
        el('div', { class: 'base-payer' }, faire ? null : pastilles(o.cout, etat.ressources), el('span', { class: 'visite-gain' }, faire ? '' : '→ ', gains(o.gain)),
          bouton(TR.encaisser, () => agir(transmettre, (r) => { jouerSon('boss-engage'); ecrans.message(dire(r.promu ? TR.promu : TR.recu, { nom: r.promu?.nom, devise: TR.devise }), 5000); }), { classe: O.pret ? 'base-orange' : 'base-terne', id: 'transmettre', attend: faire && !O.pret }))),
      el('dl', { class: 'base-effets' }, el('dt', {}, TR.cote), el('dd', {}, C.suite ? dire(TR.coteSuite, { nom: C.nom, n: C.reste, suite: C.suite.nom }) : dire(TR.coteFin, { nom: C.nom }))),
      el('blockquote', { class: 'regie-lettre' }, el('p', {}, lettre(etat)), el('footer', {}, signe(), TR.devise)),
      el('p', { class: 'base-attente' }, TR.autreAide),
      bouton(TR.autre, () => agir(changerOrdre), { classe: 'base-discret', id: 'autre-ordre' })];
  }
  let fichePosee = '';
  function remplir() {
    if (!suite && ouvert.startsWith('visite-') && !auPoste(Number(ouvert.slice(7)))) { fermer(true); return; }
    const V = suite ? suite.V : ouvert.startsWith('visite-') ? visite(auPoste(Number(ouvert.slice(7))).id) : null;
    const t = ouvert.startsWith('terrain-') ? Number(ouvert.slice(8)) : -1;
    if (!V && t < 0 && ouvert !== 'phare' && ouvert !== 'regie' && !estConstruit(partie.etat, ouvert)) { fermer(); return; }
    const focus = panneau.contains(document.activeElement) ? document.activeElement.dataset.action : null, haut = panneau.querySelector('.base-corps')?.scrollTop || 0;
    panneau.dataset.id = ouvert;
    const titre = V ? V.titre : ouvert === 'regie' ? TR.nom : t >= 0 ? (vue.pied ? TB.vide : T.terrain) : ouvert === 'phare' ? (porteOuverte(partie.etat) ? TC.nom : TC.porte) : nomBatiment(ouvert);
    panneau.setAttribute('aria-label', titre);
    const fiche = [el('header', {}, el('h2', {}, titre), el('button', { class: 'bouton-fermer', type: 'button', 'aria-label': T.fermer, onclick: () => fermer(true) }, '×')), el('div', { class: 'base-corps' }, (suite ? ficheSuite(suite) : V ? ficheVisite(V) : ouvert === 'regie' ? ficheRegie() : t >= 0 ? ficheTerrain(t) : ouvert === 'phare' ? fichePhare() : aDeplacer === ouvert ? ficheDeplacer() : ficheBatiment(ouvert)).filter(Boolean))];
    // Rien n'a changé : on ne touche à rien, sinon un clic commencé sur un bouton remplacé serait perdu.
    const trace = ouvert + fiche.map((n) => n.outerHTML).join(''); if (trace === fichePosee && panneau.childElementCount) return;
    fichePosee = trace; panneau.replaceChildren(...fiche);
    panneau.querySelector('.base-corps').scrollTop = haut;
    if (focus) panneau.querySelector(`[data-action="${focus}"]`)?.focus({ preventScroll: true });
  }
  function choisir(id) {
    if (glisse) return; aDeplacer = null; if (id === 'journal') { registre(); return; }
    const t = id.startsWith('terrain-') ? Number(id.slice(8)) : -1, w = id.startsWith('visite-') ? Number(id.slice(7)) : -1;
    if (enDeplacement) { const k = t >= 0 ? t : ou[id]; if (k !== undefined) finirDeplacement(k); return; }
    if (id === 'regie') { fermer(); suite = null; ouvert = id; panneau.hidden = false; ecran.classList.add('base-proche'); remplir(); panneau.querySelector('.bouton-fermer')?.focus({ preventScroll: true }); return; }
    if (t < 0 && w < 0 && garder(id)) return; // une crise tient ce bâtiment
    if (t < 0 && w < 0 && id !== 'phare' && ou[id] === undefined) return; // pas encore bâti : rien à montrer
    suite = null; ouvert = id; if (t < 0 && w < 0) dernier = id; vue.apercu(null);
    const [x, z, y] = w >= 0 ? [lieu(w)[0], lieu(w)[2], lieu(w)[1]] : t >= 0 ? TERRAINS[t] : id === 'phare' ? [COEUR_POSITION[0], COEUR_POSITION[1] + 8, 4] : TERRAINS[ou[id]];
    vue.viser({ x, z, y, h: w >= 0 ? 5 : t >= 0 ? 7 : id === 'phare' ? PORTE_H : vue.hauteur(id), cote: LARGEUR, d: id === 'phare' ? 124 : 0 }); vue.survoler(t);
    panneau.hidden = false; ecran.classList.add('base-proche'); remplir();
    panneau.querySelector('.base-corps button, .bouton-fermer')?.focus({ preventScroll: true });
  }
  function fermer(focus = false) {
    suite = null; aDeplacer = null; if (!ouvert) return;
    const b = (ouvert === 'regie' && regie) || boutons.get(ouvert) || autres.get(ouvert) || station.querySelector(`[data-id="${ouvert}"]`); ouvert = null; panneau.hidden = true; ecran.classList.remove('base-proche');
    vue?.viser(null); vue?.survoler(-1); vue?.apercu(null); if (vue?.pied) vue.essai.racine.getElementById('app').focus({ preventScroll: true }); else if (focus) b?.focus({ preventScroll: true });
  }
  // À pied, on choisit la salle dans le panneau ; vu de haut, on la montre du doigt.
  function ficheDeplacer() {
    const etat = partie.etat, qui = Object.fromEntries(Object.entries(ou).map(([id, k]) => [k, id]));
    return [el('p', { class: 'base-texte' }, TB.deplacerOu), el('div', { class: 'base-salles' }, TERRAINS.map((_, k) => bouton(`${dire(TB.salle, { n: k + 1 })} · ${qui[k] ? (qui[k] === aDeplacer ? nomBatiment(qui[k]) : dire(TB.echange, { nom: nomBatiment(qui[k]) })) : TB.libre}`, () => { const id = aDeplacer; aDeplacer = null; agir((e) => deplacer(e, id, k)); remplir(); }, { classe: 'base-discret', id: `salle-${k}`, attend: qui[k] === aDeplacer }))), bouton(T.annuler, () => { aDeplacer = null; remplir(); }, { id: 'annuler' })].filter(() => etat);
  }
  function commencerDeplacement(id) { if (vue.pied) { aDeplacer = id; remplir(); return; } fermer(); enDeplacement = id; consigne.hidden = false; ecran.classList.add('base-deplace'); maj(partie.etat); }
  function finirDeplacement(k) {
    const id = enDeplacement; enDeplacement = null; consigne.hidden = true; ecran.classList.remove('base-deplace'); vue.apercu(null); vue.survoler(-1);
    if (k !== null && k !== ou[id]) { anime = id; if (!agir((e) => deplacer(e, id, k))?.ok) maj(partie.etat); } else maj(partie.etat);
  }

  // --- Souris : glisser tourne la vue (sans déclencher le clic), molette, survol ------------------------------
  let appui = null, glisse = false;
  station.addEventListener('pointerdown', (e) => { if (actif && e.button === 0) { appui = { x: e.clientX, y: e.clientY }; glisse = false; } });
  window.addEventListener('pointermove', (e) => { if (!appui) return; if (!glisse && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) < 7) return; glisse = true; vue?.tourner(e.clientX - appui.x); appui = { x: e.clientX, y: e.clientY }; ecran.classList.add('base-tourne'); });
  window.addEventListener('pointerup', () => { appui = null; ecran.classList.remove('base-tourne'); setTimeout(() => { glisse = false; }, 0); });
  station.addEventListener('click', (e) => { if (actif && e.target === station && !glisse) { if (enDeplacement) finirDeplacement(null); else fermer(); } });
  station.addEventListener('wheel', (e) => { if (!actif) return; e.preventDefault(); vue.approcher(e.deltaY); }, { passive: false });
  station.addEventListener('pointerover', (e) => { const b = actif && e.target.closest?.('.module'); if (!b || (ouvert && !enDeplacement)) return; const id = b.dataset.id, k = id.startsWith('terrain-') ? Number(id.slice(8)) : ou[id]; vue.survoler(k ?? -1); if (enDeplacement && k !== undefined) vue.apercu(enDeplacement, niveau(partie.etat, enDeplacement), k); });
  station.addEventListener('pointerout', (e) => { if (actif && !ouvert && e.target.closest?.('.module')) { vue.survoler(-1); if (enDeplacement) vue.apercu(null); } });
  // Flèches : le bâtiment ou le terrain le plus proche dans cette direction ; en bas de tout, Partir.
  const centre = (b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  station.addEventListener('keydown', (e) => {
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key], b = d && actif && e.target.closest('.module'); if (!b) return;
    e.preventDefault(); const [x, y] = centre(b); let mieux = null, note = Infinity;
    for (const c of station.querySelectorAll('.module:not(.base-absent)')) { if (c === b) continue; const [u, v] = centre(c), av = (u - x) * d[0] + (v - y) * d[1], ec = Math.abs((u - x) * d[1]) + Math.abs((v - y) * d[0]); if (av > 8 && ec < av * 2.5 && av + ec * 2 < note) { note = av + ec * 2; mieux = c; } }
    if (mieux) mieux.focus({ preventScroll: true }); else if (e.key === 'ArrowDown') ecran.querySelector('.bouton-partir')?.focus();
  });
  // Le nom s'affiche au survol, ou sur le bâtiment choisi au clavier.
  document.addEventListener('keydown', (e) => { if (actif && (e.key === 'Tab' || e.key.startsWith('Arrow'))) ecran.classList.add('base-clavier'); });
  document.addEventListener('pointermove', () => { if (actif) ecran.classList.remove('base-clavier'); });
  document.addEventListener('keydown', (e) => { if (!actif || e.key !== 'Escape' || document.querySelector('dialog[open]')) return; if (enDeplacement) finirDeplacement(null); else if (ouvert) fermer(true); });

  // À pied dès qu'il y a une carte graphique, sur tous les écrans. Sinon la vue de haut, et sur un petit écran l'ancien dessin.
  const aPiedPossible = () => !aPiedEnPanne && !window.EPAVE_CARTE && studioDisponible() && vueEpave() === 'visiere';
  // Au titre, la partie n'est pas encore ouverte : on regarde seulement qui il faudra charger.
  const survivantsGardes = () => { try { return (partie.etat || JSON.parse(localStorage.getItem('epave.partie')))?.phare?.survivants || {}; } catch { return {}; } };
  const possible = () => aPiedPossible() || (window.innerWidth >= 1181 && window.innerHeight >= 600 && studioDisponible());
  let aPiedEnPanne = false, pied = null, haute = null;
  async function choisirVue() {
    if (aPiedPossible()) { try { return await (pied ??= import('./basePied.js').then((m) => m.creerBasePied(ecran, { choisir, partir }))); } catch (e) { console.warn('Base à pied indisponible', e); aPiedEnPanne = true; if (!possible()) throw e; } }
    return haute ??= import('./base3d.js').then((m) => m.creerBase3d(ecran, { surCadre: placerTout }));
  }
  // Le code de la scène se télécharge pendant l'écran titre : la base est là dès l'arrivée.
  setTimeout(() => { if (aPiedPossible()) moteurPied().then((V) => Promise.all([...new Set(Object.entries(survivantsGardes()).filter(([, v]) => v === 'installe').flatMap(([id]) => (CORPS[id] ? nefsAllure(CORPS[id]) : [])))].map((nef) => V.chargerGens(nef)))).catch(() => {}); else if (possible()) import('./base3d.js').then((m) => m.precharger()).catch(() => {}); }, 2500);
  return {
    possible,
    ouvrir(id) { if (!actif) return false; choisir(id); return true; },
    maj,
    async entrer() {
      if (!possible()) return false;
      try { const v = await choisirVue(); if (vue && vue !== v && actif) { vue.arreter(); actif = false; } vue = v; } catch (e) { console.warn('Base 3D indisponible', e); return false; }
      if (ecrans.actuel !== 'phare') return true; // déjà reparti : la vue 3D est à l'écran d'après
      ecran.classList.toggle('base-pied', Boolean(vue.pied)); if (vue.pied) poserPied(ecran, ecran.firstChild);
      if (!partie.etat.expedition && (partie.etat.comptoir?.tour || 0) < (partie.etat.expeditions || 0)) { let V = null; partie.modifier((e) => { V = accueillir(e); }); partie.sauverMaintenant(); if (V?.si) venu = V; }
      if (!partie.etat.expedition) partie.modifier((e) => { suivre(e); });
      if (!actif) { actif = true; ecran.classList.add('phare-base'); ecran.classList.remove('phare-forge'); maj(partie.etat); await pose; if (!actif) return true; ecran.classList.remove('base-attend'); vue.lancer(); vue.canvas.classList.add('prete');
        if (venu) { const V = venu; venu = null; setTimeout(() => { if (actif) ecrans.message(dire(TX.arrive, { nom: V.qui && V.vaisseau ? GENS[V.qui].nom : V.titre }), 5000); }, 1600); }
        if (!document.querySelector('dialog[open]') && !vue.pied && (document.activeElement === document.body || !ecran.contains(document.activeElement))) (boutons.get(dernier) || autres.get(dernier))?.focus({ preventScroll: true }); }
      return true;
    },
    sortir() { if (enDeplacement) finirDeplacement(null); fermer(); if (!actif) return; actif = false; vue.arreter(); ecran.classList.remove('phare-base', 'base-pied'); for (const b of [...boutons.values(), ...autres.values(), ...terrains, ...epaves.values(), ...visiteurs]) for (const q of ['transform', 'width', 'height', 'zIndex']) b.style[q] = ''; },
    get vue() { return vue; },
  };
}
