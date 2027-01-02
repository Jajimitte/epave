// Cartographie des secteurs (étape EC) : elle remplace La descente. Une fenêtre, à la base
// (module Cartographie, bouton du secteur sous les réserves, préparation) et en expédition
// (onglet « Secteur »).
//
// ouvrirCartographie({ actuelle, secteurVu }) : actuelle = graine de la galaxie de
// l'expédition en cours (« Vous êtes ici »), ou rien à la base.
// - En haut, les quatre secteurs (ouvert, repris, fermé), un clic montre sa carte.
// - La carte du secteur : ses galaxies principales (anneau des objectifs faits), le repaire du
//   gardien (« ? » tant qu'il n'est pas localisé), les galaxies secrètes (« ? » tant
//   qu'inconnues), les routes connues, la galaxie de départ (réticule doré).
// - À droite, la galaxie choisie : récit, objectifs, et « Partir d'ici » si elle a déjà été
//   visitée (ou si c'est l'entrée du secteur) : le prochain départ en expédition s'y fera.
// - En bas : indices trouvés sur combien, gardien, secrets, la question du mystère.
// Le fond est peint une fois dans un canvas ; ce qui bouge est en CSS.

import { el, svg } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { ICONES } from './icones.js';
import { creerAlea } from './alea.js';
import { garderModule } from './crisesEcran.js';
import { bloque } from './crises.js';
import { SECTEURS_LISTE, progression, departsPossibles, lieuDepart, lieuParGraine, lieu, secteur, recompense, sortiesLieu, secretConnu } from './secteurs.js';
import { TAILLES, PARTICULARITES } from '../data/galaxies.js';
import { RESSOURCES } from '../data/ressources.js';
import { TEXTES_SECTEURS } from '../data/textesSecteurs.js';

const T = () => TEXTES_SECTEURS.carto;
const TO = TEXTES_SECTEURS.objectifs;
const icone = (id, classe = 'icone') => svg(ICONES[id], `viewBox="0 0 24 24" class="${classe}"`);
const NS = 'http://www.w3.org/2000/svg';
const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));

// --- Fond : espace, nébuleuses à la couleur du secteur, étoiles ------------------------------
function peindreFond(c, S, prog) {
  const l = c.clientWidth, h = c.clientHeight;
  if (!l || !h) return false;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.round(l * dpr); c.height = Math.round(h * dpr);
  const x = c.getContext('2d');
  x.scale(dpr, dpr);
  const a = creerAlea(5100 + S.id * 17);
  const [r, g, b] = rgb(S.couleur);
  const fond = x.createLinearGradient(0, 0, l, h);
  fond.addColorStop(0, '#08080a'); fond.addColorStop(0.6, '#05060a'); fond.addColorStop(1, '#0b0805');
  x.fillStyle = fond; x.fillRect(0, 0, l, h);
  x.globalCompositeOperation = 'lighter';
  // Nébuleuses : autour de chaque galaxie, et une grande traînée vers le repaire.
  const points = [...S.galaxies, S.repaire, ...S.secrets];
  for (const p of points) {
    for (let k = 0; k < 3; k++) {
      const cx = (p.x / 100) * l + (a() - 0.5) * l * 0.12, cy = (p.y / 100) * h + (a() - 0.5) * h * 0.3;
      const rad = h * (0.14 + a() * 0.22);
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
      const al = (prog.libere ? 0.08 : 0.06) + a() * 0.07;
      const t = a() < 0.35 ? [r * 0.5 + 40, g * 0.5 + 52, b * 0.5 + 56] : [r, g, b];
      gr.addColorStop(0, `rgba(${t[0] | 0},${t[1] | 0},${t[2] | 0},${al})`); gr.addColorStop(1, 'rgba(0, 0, 0,0)');
      x.fillStyle = gr;
      x.beginPath(); x.ellipse(cx, cy, rad * (1.2 + a()), rad, a() * Math.PI, 0, Math.PI * 2); x.fill();
    }
  }
  // Le repaire : une lueur rouge sombre (ou la Source, jaune de bile), plus forte une fois localisé.
  const R = S.repaire;
  const rr = x.createRadialGradient((R.x / 100) * l, (R.y / 100) * h, 0, (R.x / 100) * l, (R.y / 100) * h, h * 0.45);
  const c0 = R.source ? '214,190,70' : '255,70,40';
  rr.addColorStop(0, `rgba(${c0},${prog.gardienRevele ? 0.3 : 0.12})`); rr.addColorStop(1, `rgba(${c0},0)`);
  x.fillStyle = rr; x.fillRect(0, 0, l, h);
  // Étoiles.
  const nb = Math.round((l * h) / 800);
  for (let i = 0; i < nb; i++) {
    const sx = a() * l, sy = a() * h, rad = a() < 0.93 ? 0.3 + a() * 0.6 : 0.9 + a() * 0.8;
    const t = a();
    x.fillStyle = t < 0.25 ? `rgba(${r},${g},${b},${0.4 + a() * 0.5})` : `rgba(243, 240, 233,${0.25 + a() * 0.6})`;
    x.beginPath(); x.arc(sx, sy, rad, 0, Math.PI * 2); x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  return true;
}

// --- Les routes connues ----------------------------------------------------------------------
function routes(S, etat, prog) {
  const v = document.createElementNS(NS, 'svg');
  v.setAttribute('class', 'secteur-routes'); v.setAttribute('viewBox', '0 0 1000 1000');
  v.setAttribute('preserveAspectRatio', 'none'); v.setAttribute('aria-hidden', 'true');
  const vues = new Set();
  const visites = etat?.secteurs?.visites || [];
  for (const g of [...S.galaxies, ...S.secrets, S.repaire]) {
    const L = lieu(g.id);
    if (L.genre === 'secret' && !secretConnu(etat, L.id)) continue;
    for (const s of sortiesLieu(L.id)) {
      const D = lieu(s.vers);
      if (!D || D.secteur !== S.id) continue;
      const cle = [L.id, D.id].sort().join('|');
      if (vues.has(cle)) continue;
      vues.add(cle);
      const inconnu = (D.genre === 'secret' && !secretConnu(etat, D.id)) || (D.genre === 'repaire' && !prog.gardienRevele);
      const parcourue = visites.includes(L.id) && visites.includes(D.id);
      const p = document.createElementNS(NS, 'path');
      const x0 = L.x * 10, y0 = L.y * 10, x1 = D.x * 10, y1 = D.y * 10;
      const mx = (x0 + x1) / 2 + (y1 - y0) * 0.12, my = (y0 + y1) / 2 - (x1 - x0) * 0.12;
      p.setAttribute('d', `M${x0} ${y0} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x1} ${y1}`);
      p.setAttribute('vector-effect', 'non-scaling-stroke');
      p.setAttribute('class', `secteur-route${inconnu ? ' inconnue' : ''}${parcourue ? ' parcourue' : ''}${D.genre === 'repaire' ? ' vers-repaire' : ''}`);
      v.append(p);
    }
  }
  return v;
}

// Anneau des objectifs d'une galaxie (segments faits / à faire).
function anneau(objectifs) {
  const n = objectifs.length;
  if (!n) return null;
  const v = document.createElementNS(NS, 'svg');
  v.setAttribute('class', 'galaxie-anneau'); v.setAttribute('viewBox', '-20 -20 40 40'); v.setAttribute('aria-hidden', 'true');
  const ecart = 0.32;
  objectifs.forEach((o, k) => {
    const a0 = (k / n) * Math.PI * 2 - Math.PI / 2 + ecart / 2, a1 = ((k + 1) / n) * Math.PI * 2 - Math.PI / 2 - ecart / 2;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', `M${(Math.cos(a0) * 17).toFixed(2)} ${(Math.sin(a0) * 17).toFixed(2)} A17 17 0 0 1 ${(Math.cos(a1) * 17).toFixed(2)} ${(Math.sin(a1) * 17).toFixed(2)}`);
    p.setAttribute('class', o.fait ? 'fait' : '');
    v.append(p);
  });
  return v;
}

export function ouvrirCartographie({ actuelle = null, secteurVu = null } = {}) {
  if (!actuelle && garderModule('cartographie')) return null; // E10 : le Passager peut bloquer la Cartographie
  const C = T();
  const corps = el('div', { class: 'cartographie-secteurs' });
  const fermer = ecrans.fenetre({ titre: C.titre, contenu: corps, classe: 'fenetre-secteurs', actions: [{ texte: C.fermer, principal: true }] });
  const ici = actuelle ? lieuParGraine(actuelle) : null;
  let sid = Number(secteurVu) || (ici ? ici.secteur : lieuDepart(partie.etat).secteur);
  let choix = null; // id du lieu montré à droite

  function dessiner() {
    const etat = partie.etat;
    const S = secteur(sid);
    const prog = progression(etat, sid);
    const departs = departsPossibles(etat);
    const depart = lieuDepart(etat).id;
    if (!choix || lieu(choix)?.secteur !== sid) choix = ici?.secteur === sid ? ici.id : lieu(depart).secteur === sid ? depart : S.galaxies[0].id;

    // Onglets des secteurs.
    const onglets = el('div', { class: 'secteurs-onglets', role: 'tablist', 'aria-label': C.secteurs },
      SECTEURS_LISTE.map((X) => {
        const p = progression(etat, X.id);
        const etatTxt = p.libere ? C.repris : p.ouvert ? C.enCours.replace('{n}', p.indices).replace('{requis}', p.requis) : C.ferme;
        return el('button', {
          class: `secteur-onglet${X.id === sid ? ' actif' : ''}${p.libere ? ' repris' : ''}${p.ouvert ? '' : ' ferme'}`, type: 'button', role: 'tab',
          'aria-selected': String(X.id === sid), 'data-secteur': String(X.id), style: `--secteur:${X.couleur}`,
          onclick: () => { sid = X.id; choix = null; dessiner(); corps.querySelector(`[data-secteur="${X.id}"]`)?.focus({ preventScroll: true }); },
        },
        el('span', { class: 'secteur-num' }, String(X.id)),
        el('span', { class: 'secteur-textes' }, el('strong', {}, p.ouvert ? X.nom : C.inconnu), el('span', {}, etatTxt)),
        p.libere ? el('span', { class: 'secteur-faisceau', title: C.faisceau, 'aria-label': C.faisceau }) : p.ouvert ? null : icone('inconnu', 'icone secteur-cadenas'));
      }));

    // Carte du secteur.
    const fond = el('canvas', { class: 'carte-fond', 'aria-hidden': 'true' });
    const noeuds = [];
    const noeud = (L, genre, info) => {
      const inconnu = (genre === 'secret' && !info.connu) || (genre === 'repaire' && !prog.gardienRevele) || !prog.ouvert;
      const classes = ['secteur-noeud', `noeud-${genre}`, info.visitee ? 'visitee' : '', inconnu ? 'inconnu' : '', L.id === choix ? 'choisi' : '',
        ici?.id === L.id ? 'ici' : '', depart === L.id ? 'depart' : '', L.source ? 'noeud-source' : '', genre === 'repaire' && prog.libere ? 'abattu' : ''].filter(Boolean).join(' ');
      const nom = inconnu ? '?' : L.nom;
      const faits = info.objectifs.filter((o) => o.fait).length;
      const corpsN = el('span', { class: 'noeud-corps', 'aria-hidden': 'true' },
        genre === 'principale' ? anneau(info.objectifs) : null,
        el('span', { class: 'noeud-coeur' }, inconnu ? '?' : genre === 'repaire' ? icone(L.source ? 'source' : 'gardien') : genre === 'secret' ? icone('porte') : null));
      const etiquette = el('span', { class: 'noeud-etiquette' },
        el('strong', {}, inconnu ? (genre === 'repaire' ? (L.source ? C.source : C.gardien) : genre === 'secret' ? C.secret : C.inconnu) : nom),
        inconnu ? null : el('span', {}, genre === 'repaire' ? (L.source ? (prog.libere ? C.sourceTue : C.source) : prog.libere ? C.gardienAbattu : C.gardienLocalise)
          : info.objectifs.length ? C.indicesGalaxie.replace('{n}', faits).replace('{t}', info.objectifs.length) : ''));
      const tags = el('span', { class: 'noeud-tags' },
        ici?.id === L.id ? el('span', { class: 'astre-tag astre-tag-ici' }, C.ici) : null,
        depart === L.id && !ici ? el('span', { class: 'astre-tag astre-tag-depart' }, C.depart) : null);
      const label = `${nom}${info.visitee ? `, ${C.visitee}` : ''}${depart === L.id ? `, ${C.depart}` : ''}`;
      noeuds.push(el('li', { class: classes, style: `left:${L.x}%;top:${L.y}%`, 'data-lieu': L.id },
        tags,
        el('button', { class: 'noeud-bouton', type: 'button', 'aria-label': label, 'aria-pressed': String(L.id === choix), onclick: () => { choix = L.id; dessiner(); corps.querySelector(`[data-lieu="${L.id}"] .noeud-bouton`)?.focus({ preventScroll: true }); } }, corpsN),
        etiquette));
    };
    prog.galaxies.forEach((x) => noeud(lieu(x.id), 'principale', x));
    noeud(lieu(S.repaire.id), 'repaire', prog.repaire);
    prog.secrets.forEach((x) => noeud(lieu(x.id), 'secret', x));
    const carte = el('div', { class: `carte-stellaire carte-secteur${prog.ouvert ? '' : ' fermee'}`, style: `--secteur:${S.couleur}` },
      fond, prog.ouvert ? routes(S, etat, prog) : null,
      el('ol', { class: 'secteur-noeuds', 'aria-label': S.nom }, noeuds),
      el('span', { class: 'carte-trame', 'aria-hidden': 'true' }),
      ['hg', 'hd', 'bg', 'bd'].map((c) => el('span', { class: `carte-coin carte-coin-${c}`, 'aria-hidden': 'true' })),
      el('div', { class: 'carte-hud' },
        el('span', { class: 'carte-hud-titre' }, C.secteurN.replace('{n}', S.id)),
        el('strong', {}, prog.ouvert ? S.nom : C.inconnu),
        el('span', { class: 'carte-hud-region' }, prog.ouvert ? `${C.menace} : ${S.menace.nom}` : C.fermeAide)),
      prog.ouvert ? null : el('p', { class: 'carte-fermee-texte' }, C.fermeTexte.replace('{nom}', secteur(sid - 1)?.nom || '')));
    let essais = 0;
    const peindre = () => { if (!carte.isConnected || !peindreFond(fond, S, prog)) { if (++essais < 30) requestAnimationFrame(peindre); } };
    requestAnimationFrame(peindre);

    // La galaxie choisie.
    const L = lieu(choix);
    const infoL = [...prog.galaxies, prog.repaire, ...prog.secrets].find((x) => x.id === choix);
    const inconnu = !prog.ouvert || (L.genre === 'secret' && !infoL.connu) || (L.genre === 'repaire' && !prog.gardienRevele);
    const peutPartir = departs.includes(L.id);
    // Ouverte en vol malgré le Passager : on consulte la carte, on ne change pas le départ.
    const tenue = bloque('module:cartographie', etat);
    const taille = TAILLES.find((t) => t.id === L.taille)?.nom, part = PARTICULARITES.find((t) => t.id === L.particularite)?.nom;
    const genreTxt = L.genre === 'principale' ? C.principale : L.genre === 'secret' ? C.secrete : L.source ? C.source : C.repaire;
    const objectifs = infoL.objectifs.map((o) => el('li', { class: `objectif-ligne${o.fait ? ' fait' : ''}` },
      el('span', { class: 'objectif-coche', 'aria-hidden': 'true' }, o.fait ? '✓' : ''),
      el('span', { class: 'objectif-textes' }, el('strong', {}, o.titre),
        el('span', { class: 'texte-secondaire' }, TO[o.type].nom, ' · ', el('span', { class: 'objectif-etat' }, o.fait ? C.fait : texteRecompense(o.id))))));
    const detail = el('aside', { class: 'secteur-detail', style: `--secteur:${S.couleur}` },
      el('span', { class: 'detail-genre' }, genreTxt),
      el('h3', { class: 'detail-nom' }, inconnu ? C.inconnu : L.nom),
      inconnu ? null : el('p', { class: 'detail-meta' }, `${taille} · ${part}`),
      el('div', { class: 'detail-defile' }, el('p', { class: 'detail-recit' }, inconnu ? (L.genre === 'repaire' ? C.repaireInconnu.replace('{n}', prog.indices).replace('{requis}', prog.requis) : !prog.ouvert ? C.fermeAide : secretAide(L)) : L.recit),
      !inconnu && infoL.objectifs.length ? el('ul', { class: 'objectifs-liste' }, objectifs) : null),
      el('div', { class: 'detail-actions' },
        peutPartir && tenue ? el('p', { class: 'texte-secondaire', 'data-id': 'depart-bloque' }, tenue)
          : peutPartir
          ? el('button', { class: `bouton ${depart === L.id ? '' : 'bouton-principal'} carto-partir`, type: 'button', 'data-id': 'partir-ici', 'aria-pressed': String(depart === L.id),
            title: etat?.expedition ? C.enExpedition : undefined, // en expédition : vaut pour le prochain départ
            onclick: () => { partie.modifier((e) => { e.secteurs.depart = L.id; }); partie.sauverMaintenant(); dessiner(); corps.querySelector('[data-id="partir-ici"]')?.focus({ preventScroll: true }); } },
          icone('partir'), depart === L.id ? C.departChoisi : C.partirIci)
          : el('p', { class: 'texte-secondaire' }, inconnu ? '' : C.pasVisitee)));

    // Bilan du secteur.
    const crans = Array.from({ length: prog.requis }, (_, k) => el('i', { class: k < prog.indices ? 'plein' : '' }));
    const secretsTxt = prog.secrets.map((x) => (x.connu ? x.nom : '?')).join(' · ');
    const bilan = el('div', { class: 'secteur-bilan', style: `--secteur:${S.couleur}` },
      el('div', { class: 'bilan-indices' },
        el('span', { class: 'bilan-titre' }, C.indices),
        el('span', { class: 'bilan-crans', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(prog.requis), 'aria-valuenow': String(Math.min(prog.requis, prog.indices)), 'aria-label': C.indices }, crans),
        el('strong', {}, C.indicesSur.replace('{n}', prog.indices).replace('{requis}', prog.requis).replace('{t}', prog.disponibles))),
      el('div', { class: 'bilan-case' }, el('span', { class: 'bilan-titre', title: C.galaxiesFaites }, C.galaxiesCourt),
        el('strong', {}, `${prog.galaxies.filter((x) => x.faits === x.objectifs.length).length} / ${prog.galaxies.length} ${C.terminees}`)),
      el('div', { class: 'bilan-case' }, el('span', { class: 'bilan-titre' }, S.repaire.source ? C.source : C.gardien),
        el('strong', {}, prog.libere ? (S.repaire.source ? C.sourceTue : C.gardienAbattu) : prog.gardienRevele ? C.gardienLocalise : C.gardienInconnu)),
      el('div', { class: 'bilan-case' }, el('span', { class: 'bilan-titre' }, C.secrets), el('strong', {}, secretsTxt || '—')),
      el('div', { class: 'bilan-question' }, el('span', { class: 'bilan-titre' }, C.question),
        el('strong', {}, S.question.texte), prog.libere ? el('span', { class: 'texte-secondaire' }, C.reponduePhare) : null));

    corps.replaceChildren(...[onglets, el('div', { class: 'secteur-corps' }, carte, detail), prog.ouvert ? bilan : null].filter(Boolean));
  }
  function texteRecompense(id) {
    const r = recompense(id);
    return Object.entries(r).map(([k, q]) => `+${q} ${RESSOURCES.find((x) => x.id === k)?.nom.toLowerCase() || k}`).join(' · ');
  }
  function secretAide(L) {
    const C = T();
    if (L.revele === 'porte') return C.secretPorte;
    if (L.revele === 'baie') return C.secretBaie;
    return C.secretObjectif;
  }
  dessiner();
  return fermer;
}

