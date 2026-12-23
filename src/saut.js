// Saut par une sortie (étape E3). Module pur : aucune dépendance au DOM (les essais Node
// l'importent directement).
//
// - appliquerSaut(etat, sortie, graineCourante) : paie le saut et fait passer l'expédition
//   dans la galaxie de destination, d'un seul coup (à appeler dans partie.modifier). Rien
//   n'est fait si l'expédition n'est plus celle de graineCourante (double appui, rechargement)
//   ou si l'on ne peut pas payer. Renvoie { ok: true, galaxie, cout, gardien, source } ou
//   { ok: false, raison: 'perime' | 'max' | 'manque', manque }.
//   L'expédition est remplacée par un nouvel objet : même cargaison (moins les données
//   payées), même contamination, même temps ; carburant moins le coût ; brouillard, points
//   vus et visités, astéroïdes détruits remis à zéro (expedition.js a reporté les points
//   visités dans ex.visites, pour le bilan) ; vaisseau au départ de la nouvelle
//   galaxie ; parcours (galaxies, plusProfond) mis à jour ; note 'arrivee' (annonce affichée
//   à l'arrivée, même après un rechargement). Le record de profondeur de la partie est mis à
//   jour au même moment (E9 : la balise d'un gardien se pose quand on l'abat).
// - creerAnimationSaut({ type, depart: { x, y, angle }, sortie: { x, y }, durees }) -> a :
//   a.avancer(dt) -> 'charger' (une fois, au plus fort de l'éclat : la nouvelle galaxie se
//   charge sous l'éclat), 'fin' (une fois), ou null ; a.passer() saute à l'éclat (puis
//   l'éclat se retire vite) ; a.rendu = { type, x, y, p, eclat, etirement, echelle, visible,
//   cap } : ce que dessinent rendu3d.js et saut3d.js ; a.vaisseau = { x, y, angle } ;
//   a.phase : 'approche' | 'eclat' | 'retour' | 'fini'.
//   Trou noir : le vaisseau spirale vers le centre, étiré de plus en plus. Faille : il
//   accélère tout droit dans la déchirure. Porte : il se place, puis traverse l'anneau.

import { genererGalaxie } from './galaxie.js';
import { profondeurMax, coutSaut, manqueSaut, estGardien, estSource } from './profondeur.js';
import { ANIMATION_SAUT } from '../data/profondeur.js';

export function appliquerSaut(etat, s, graineCourante) {
  const ex = etat?.expedition;
  if (!ex || ex.graine !== graineCourante || !s?.destination) return { ok: false, raison: 'perime' };
  const dest = s.destination;
  if (ex.profondeur >= profondeurMax() || dest.profondeur > profondeurMax()) return { ok: false, raison: 'max' };
  const manque = manqueSaut(s.type, { carburant: ex.carburant, donnees: ex.cargaison?.donnees || 0 });
  if (manque.length) return { ok: false, raison: 'manque', manque };
  const cout = coutSaut(s.type);
  const g = genererGalaxie(dest.graine, dest.profondeur);
  const cargaison = { ...ex.cargaison };
  if (cout.donnees) cargaison.donnees = (cargaison.donnees || 0) - cout.donnees;
  etat.expedition = {
    ...ex,
    graine: dest.graine, profondeur: dest.profondeur,
    x: g.depart.x, y: g.depart.y, angle: Math.atan2(-g.depart.y, -g.depart.x),
    brouillard: '', pois: '', sorties: '', rochers: '',
    tracteur: null, debris: '', // RT : une épave lâchée reste dans la galaxie quittée
    cargaison,
    carburant: ex.carburant - (cout.carburant || 0),
    galaxies: (ex.galaxies || 1) + 1,
    plusProfond: Math.max(ex.plusProfond || ex.profondeur, dest.profondeur),
    departProfondeur: ex.departProfondeur || ex.profondeur,
    note: 'arrivee',
    // Combat (E4) : coque et bouclier continuent ; ennemis, nids et morts sont ceux de
    // l'ancienne galaxie (ids propres à elle), donc oubliés.
    combat: ex.combat ? { coque: ex.combat.coque ?? null, bouclier: ex.combat.bouclier ?? null, morts: '', nids: '', actifs: [] } : null,
  };
  const d = etat.descente || (etat.descente = { record: 1, balises: [] });
  d.record = Math.max(d.record || 1, dest.profondeur);
  // E9 : la balise d'un gardien se pose en l'abattant (expedition.js), plus à l'arrivée.
  return { ok: true, galaxie: g, cout, gardien: estGardien(dest.profondeur), source: estSource(dest.profondeur) };
}

const lisse = (u) => u * u * (3 - 2 * u);
const borne = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);

export function creerAnimationSaut({ type, depart, sortie, durees = ANIMATION_SAUT }) {
  const D = durees;
  const dx0 = depart.x - sortie.x, dy0 = depart.y - sortie.y;
  const r0 = Math.max(40, Math.hypot(dx0, dy0));
  const a0 = Math.atan2(dy0, dx0);
  // Sens de la spirale : celui qui tourne déjà vers le cap du vaisseau.
  const sens = Math.sin(depart.angle - a0) >= 0 ? 1 : -1;
  const capDroit = Math.atan2(-dy0, -dx0);
  let t = 0, charge = false, fini = false, accelere = 1;
  const rendu = { type, x: sortie.x, y: sortie.y, p: 0, eclat: 0, etirement: 0, echelle: 1, visible: true, cap: capDroit };
  const vaisseau = { x: depart.x, y: depart.y, angle: depart.angle };
  const fin = D.approche + D.eclat + D.retour;

  function placer(p) {
    rendu.p = p;
    let x, y, cap, et = 0, ech = 1;
    if (type === 'troudenoir') {
      // Aspiré : la spirale se resserre, l'angle tourne de plus en plus vite.
      const r = r0 * (1 - p) ** 1.6;
      const a = a0 + sens * (p * p * 7.5 + p * 1.2);
      x = sortie.x + Math.cos(a) * r; y = sortie.y + Math.sin(a) * r;
      cap = a + sens * (Math.PI / 2 + 0.55 * p); // tangente, qui pique vers le centre
      et = 3.2 * p ** 2.2;
      ech = 1 - 0.55 * p ** 3;
    } else if (type === 'faille') {
      // Un temps pour s'aligner, puis une accélération droit dans la déchirure.
      const u = borne((p - 0.25) / 0.75);
      const k = u ** 2.4;
      x = depart.x - dx0 * k; y = depart.y - dy0 * k;
      cap = capDroit;
      et = 1.8 * u ** 3;
      ech = 1 - 0.35 * u ** 4;
    } else {
      // Porte : les glyphes s'allument (le vaisseau s'aligne), puis il traverse l'anneau.
      const u = borne((p - 0.45) / 0.55);
      const k = lisse(u) * 0.35 + u ** 3 * 0.65;
      x = depart.x - dx0 * k; y = depart.y - dy0 * k;
      cap = capDroit;
      et = 0.9 * u ** 3;
      ech = 1 - 0.7 * u ** 3;
    }
    // Le cap se tourne en douceur depuis celui du vaisseau au début.
    let dc = cap - depart.angle;
    dc = Math.atan2(Math.sin(dc), Math.cos(dc));
    vaisseau.x = x; vaisseau.y = y;
    vaisseau.angle = depart.angle + dc * lisse(borne(p * 4));
    rendu.cap = vaisseau.angle;
    rendu.etirement = et;
    rendu.echelle = ech;
  }
  placer(0);

  return {
    rendu, vaisseau,
    get phase() { return fini ? 'fini' : t < D.approche ? 'approche' : t < D.approche + D.eclat ? 'eclat' : 'retour'; },
    get t() { return t; },
    // Un appui : l'approche se termine tout de suite ; pendant le retour, il finit l'animation.
    passer() {
      if (t < D.passerApres || fini) return false;
      if (t < D.approche) t = D.approche;
      else if (charge) accelere = 4;
      return true;
    },
    avancer(dt) {
      if (fini) return null;
      t += Math.max(0, Math.min(0.1, dt)) * (t >= D.approche + D.eclat ? accelere : 1);
      if (t < D.approche) {
        const p = t / D.approche;
        placer(p);
        rendu.visible = true;
        rendu.eclat = lisse(borne((p - 0.82) / 0.18));
        return null;
      }
      placer(1);
      rendu.visible = false;
      if (!charge) { charge = true; rendu.eclat = 1; return 'charger'; }
      if (t < D.approche + D.eclat) { rendu.eclat = 1; return null; }
      const u = borne((t - D.approche - D.eclat) / D.retour);
      rendu.eclat = 1 - lisse(u);
      if (t >= fin) { fini = true; rendu.eclat = 0; return 'fin'; }
      return null;
    },
  };
}
