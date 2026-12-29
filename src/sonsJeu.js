// Bruitages branchés sur le jeu (ES). Tout passe par jouerSon et sonContinu (src/sons.js).
//
// - sonsCombat(hote, { ecran, vaisseau, combat }) : enveloppe l'hôte du combat de l'expédition
//   (src/combat.js) ; chaque événement garde son effet et joue son son (tir du canon, impacts,
//   coups sur la coque ou le bouclier, morsures, explosions, minerai, vague d'un nid, boss,
//   chute). ecran(x, y) -> position à l'écran ; vaisseau() -> { x, y } ; combat() -> le combat.
// - sonsAbordage(hote, { heros }) : de même pour l'abordage (src/abordage.js) : tirs et coups
//   à pied, créatures abattues, portes, caisses, consoles, stimpak.
// - brancherSons({ expedition, abordage }) (main.js) : sons tenus suivis dix fois par seconde
//   (réacteur qui suit la vitesse, boost, distorsion, laser et minage, tirs des Sentinelles,
//   saut selon la sortie, pas du héros, ambiance de la station au Phare et de l'épave), et
//   sons de l'interface (survol, clic, achat, refus, fenêtre, crise) lus dans le DOM,
//   sans toucher aux écrans. Fenêtre ouverte (pause), les sons tenus s'adoucissent ; rien ne
//   coupe net : chaque son tenu suit son lissage (data/sons.js).
// Stéréo : le panoramique suit la position à l'écran ; un son loin du vaisseau est plus doux.

import { jouerSon, sonContinu, sonsApres } from './sons.js';
import { musique } from './musique.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { VAISSEAU } from '../data/galaxies.js';
import { AMBIANCE } from '../data/sons.js';

const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const fenetreOuverte = () => Boolean(document.querySelector('dialog[open]'));
const panEcran = (x) => borne((x / Math.max(1, innerWidth) - 0.5) * 1.5, -0.85, 0.85);
const entre = ([a, b]) => a + Math.random() * (b - a);

// Garde l'effet d'origine, puis joue le son (une erreur de son ne gêne jamais le jeu).
function envelopper(hote, sons) {
  return new Proxy(hote, {
    get(cible, cle, recepteur) {
      const v = Reflect.get(cible, cle, recepteur);
      if (typeof v !== 'function' || !sons[cle]) return v;
      return (...args) => {
        const r = v.apply(cible, args);
        try { sons[cle](...args); } catch { /* son seulement */ }
        return r;
      };
    },
  });
}

export function sonsCombat(hote, { ecran, vaisseau, combat }) {
  // Panoramique et volume d'un point du monde : à l'écran, et selon la distance au vaisseau.
  const ou = (x, y) => {
    const e = ecran(x, y), v = vaisseau();
    const d = v ? Math.hypot(x - v.x, y - v.y) : 0;
    return { pan: e ? panEcran(e.x) : 0, volume: borne(1 - (d - 700) / 2600, 0.15, 1) };
  };
  let bouclierLa = true;
  return envelopper(hote, {
    tirer: (bouche) => { const v = vaisseau(); if (v) jouerSon('canon', { ...ou(v.x, v.y), hauteur: bouche ? 0.4 : 0 }); },
    impact: (x, y, genre) => {
      if (genre === 'roquette') { jouerSon('roquette-impact', ou(x, y)); return; }
      if (genre === 'projectile') return; // le coup reçu joue déjà son son (touche)
      jouerSon(genre === 'rocher' ? 'impact-rocher' : 'impact-ennemi', { ...ou(x, y), hauteur: genre === 'nid' ? -4 : 0 });
    },
    roquette: (m) => jouerSon('roquette', ou(m.x, m.y)),
    arc: (points, n) => { const p = points[Math.min(1, n - 1)]; jouerSon('arc', ou(p.x, p.y)); },
    touche: ({ surBouclier, surCoque, source }) => {
      const v = vaisseau(), p = v ? ou(v.x, v.y) : {};
      if (surCoque > 0) jouerSon('impact-coque', p);
      else if (surBouclier > 0) jouerSon('impact-bouclier', p);
      if (source?.type === 'rejeton') jouerSon('morsure', p);
      const c = combat();
      if (c && bouclierLa && c.bouclier < 0.5) jouerSon('bouclier-tombe', p);
      if (c) bouclierLa = c.bouclier >= 0.5;
    },
    exploser: (o, texte, genre) => {
      const p = ou(o.x, o.y);
      if (genre === 'nid') jouerSon('explosion-grosse', p);
      else jouerSon('explosion', { ...p, volume: p.volume * (genre === 'sentinelle' ? 1.1 : 0.8), hauteur: genre === 'sentinelle' ? -2 : 1 });
    },
    minerai: (n, r) => jouerSon('roche-eclate', ou(r.x, r.y)),
    message: (cle) => { if (cle === 'vague') jouerSon('nid-vague'); },
    boss: (ev, b) => {
      const p = b ? ou(b.x ?? 0, b.y ?? 0) : {};
      if (ev === 'engage') jouerSon('boss-engage', { pan: p.pan });
      else if (ev === 'phase') jouerSon('boss-phase', { pan: p.pan });
      else if (ev === 'expose') jouerSon('boss-expose', p);
      else if (ev === 'vaincu') jouerSon('boss-mort', { pan: p.pan });
    },
    chute: () => jouerSon('explosion-vaisseau'),
  });
}

export function sonsAbordage(hote, { heros }) {
  const pan = (x) => { const h = heros(); return h ? borne((x - h.x) / 14, -0.7, 0.7) : 0; };
  return envelopper(hote, {
    tir: (de, vers, genre) => {
      if (genre === 'heros') jouerSon('tir-pied', { pan: pan(de.x) * 0.3 });
      else if (genre === 'sentinelle') jouerSon('tir-sentinelle', { pan: pan(de.x), volume: 0.8 });
      else jouerSon('morsure', { pan: pan(de.x), hauteur: genre === 'carcasse' ? -4 : 0 });
    },
    chiffre: (x, y, n, genre) => {
      if (genre === 'heros') jouerSon('coup-heros', { pan: pan(x) });
      else if (genre === 'soin') jouerSon('stimpak');
    },
    mort: (e) => jouerSon({ rejeton: 'rj-mort', carcasse: 'cc-mort', sentinelle: 'sn-mort' }[e.type] || 'mort-creature', { pan: pan(e.x) }),
    entree: () => jouerSon('porte', { volume: 0.8 }),
    ouvert: (objet, r, genre) => jouerSon(genre === 'caisse' ? 'caisse' : 'console', { pan: objet ? pan(objet.x ?? 0) : 0 }),
    chute: () => jouerSon('coup-heros', { hauteur: -5, volume: 1.3 }),
    sas: () => jouerSon('porte'),
  });
}

// --- Sons tenus et interface -------------------------------------------------------------------
export function brancherSons({ expedition, abordage }) {
  // Au premier geste, la musique prépare ses timbres d'abord (10 s au plus), puis les bruitages.
  sonsApres(() => new Promise((fin) => {
    const t0 = performance.now();
    const voir = () => { if (musique.etat().pret || performance.now() - t0 > 10000) fin(); else setTimeout(voir, 150); };
    voir();
  }));
  const reacteur = sonContinu('reacteur'), distorsion = sonContinu('distorsion'), laser = sonContinu('laser'), tracteur = sonContinu('tracteur');
  const station = sonContinu('station'), epave = sonContinu('epave');
  let etatDist = 'arret', boostAvant = false, sautVu = null, projectiles = 0;
  let prochainTic = 0, prochainGrincement = 0, prochaineGoutte = 0, tPas = 0, posPas = null;

  function expeditionSons(t, pause) {
    const s = expedition.sonore;
    if (!s) { reacteur.arreter(); distorsion.arreter(); laser.arreter(); tracteur.arreter(); return; }
    const vit = Math.hypot(s.v.vx, s.v.vy), ref = VAISSEAU.vitesseMax;
    const k = pause ? 0.25 : 1;
    // Réacteur : il suit la vitesse ; sous la distorsion, il se retire derrière elle.
    reacteur.regler({ niveau: k * (s.chute ? 0 : (0.4 + 0.6 * borne(vit / (ref * 2.5), 0, 1)) * (s.dist.engagee ? 0.45 : 1)), vitesse: borne(vit / (ref * 2.5), 0, 1), boost: s.boost ? 1 : 0 });
    if (s.boost && !boostAvant && !pause) jouerSon('boost');
    boostAvant = s.boost;
    // Distorsion : charge, départ, tenue, fin.
    const e = s.dist.etat;
    if (e !== etatDist) {
      if (e === 'charge') jouerSon('distorsion-charge');
      else if (e === 'active' && etatDist === 'charge') jouerSon('distorsion-depart');
      else if ((e === 'sortie' || e === 'arret') && etatDist === 'active') jouerSon('distorsion-fin');
      etatDist = e;
    }
    distorsion.regler({ niveau: k * (s.dist.engagee ? 0.3 + 0.7 * s.dist.intensite : 0), intensite: s.dist.intensite });
    // Laser minier : rayon continu ; sur un astéroïde, le grain du minage.
    const lc = s.laser;
    laser.regler({ niveau: lc && !pause ? 1 : 0, grain: lc?.rocher ? 1 : 0, pan: lc?.x != null ? panEcran(lc.x) : 0 });
    tracteur.regler({ niveau: k * (s.tracteur || 0) }); // RT : épave ou débris au bout du rayon
    // Tirs des Sentinelles : un projectile de plus en vol.
    if (s.projectiles > projectiles) jouerSon('tir-sentinelle', { pan: s.tirPan ?? 0 });
    projectiles = s.projectiles;
    // Saut : un son par sortie, au départ de l'animation.
    if (s.saut && s.saut !== sautVu) jouerSon(s.saut === 'troudenoir' ? 'saut-trounoir' : s.saut === 'porte' ? 'saut-porte' : 'saut-faille');
    sautVu = s.saut;
  }

  function abordageSons(t, dt, pause) {
    const h = abordage?.ab?.heros;
    // En visière, on s'entend respirer ; plus vite quand le verre cède ou qu'on est repéré.
    const casque = Boolean(abordage?.visiere), pv = h ? h.pv / h.pvMax : 1;
    epave.regler({ niveau: pause ? 0.5 : 1, casque, effort: borne((1 - pv) * 0.9 + (casque && abordage.enCombat ? 0.45 : 0), 0, 1) });
    if (t > prochainGrincement) { if (prochainGrincement) jouerSon('grincement', { pan: Math.random() * 1.4 - 0.7 }); prochainGrincement = t + entre(AMBIANCE.epave.grincement); }
    if (t > prochaineGoutte) { if (prochaineGoutte) jouerSon('goutte', { pan: Math.random() * 1.6 - 0.8 }); prochaineGoutte = t + entre(AMBIANCE.epave.goutte); }
    // Pas du héros : tant qu'il avance ; échelons dans un puits (pont fractionnaire).
    if (!h || pause) { posPas = null; return; }
    const pos = { x: h.x, y: h.y };
    if (posPas && (Math.abs(pos.x - posPas.x) > 0.02 || Math.abs(pos.y - posPas.y) > 0.005)) {
      const echelle = Math.abs(pos.y - Math.round(pos.y)) > 0.04;
      tPas -= dt;
      if (tPas <= 0) { jouerSon(echelle ? 'pas-echelle' : 'pas'); tPas = echelle ? AMBIANCE.pas.echelle : AMBIANCE.pas.cadence; }
    } else tPas = Math.min(tPas, 0.05);
    posPas = pos;
  }

  let tAvant = performance.now() / 1000;
  setInterval(() => {
    const t = performance.now() / 1000, dt = Math.min(0.5, t - tAvant);
    tAvant = t;
    const ecran = ecrans.actuel, pause = fenetreOuverte() || document.hidden;
    try {
      if (ecran === 'expedition' && partie.etat?.expedition) expeditionSons(t, pause);
      else if (ecran === 'abordage' && abordage?.poste && !abordage.poste.dedans) reacteur.regler(pause ? { niveau: 0 } : abordage.poste.son);
      else { reacteur.arreter(); distorsion.arreter(); laser.arreter(); tracteur.arreter(); etatDist = 'arret'; sautVu = null; }
      const casque = ecran === 'abordage' && !pause && abordage?.poste && !abordage.poste.dedans ? abordage.poste.son.casque : 0; // dans le vide, on n'entend que soi
      if (casque) epave.regler({ niveau: 0.12, casque: true, effort: casque });
      else if (ecran === 'abordage' && !(abordage?.poste && !abordage.poste.dedans)) abordageSons(t, dt, pause);
      else { epave.arreter(); prochainGrincement = 0; prochaineGoutte = 0; posPas = null; }
      // Le Phare et ses écrans : la station respire, des bruits lointains de temps en temps.
      const auPhare = ecran && !['expedition', 'abordage', 'titre'].includes(ecran);
      station.regler({ niveau: auPhare ? 1 : ecran === 'abordage' && abordage?.poste && !pause ? abordage.poste.son.station : 0 });
      if (auPhare && t > prochainTic) { if (prochainTic) jouerSon('station-tic', { pan: Math.random() * 1.6 - 0.8 }); prochainTic = t + entre(AMBIANCE.station.tic); } else if (!auPhare) prochainTic = 0;
    } catch { /* son seulement */ }
  }, 100);

  brancherInterface();
}

// Interface : survol et clic des boutons, achat (réserves qui baissent), refus (message de
// refus qui apparaît), fenêtres qui s'ouvrent (crise).
function brancherInterface() {
  const BOUTONS = 'button, [role="button"], [role="switch"], [role="radio"], .choix, a[href]';
  let survole = null;
  const pan = (e) => { const r = e.getBoundingClientRect?.(); return r ? panEcran(r.left + r.width / 2) * 0.6 : 0; };
  const reserves = () => { const r = partie.etat?.ressources; return r ? Object.values(r).reduce((a, b) => a + (Number(b) || 0), 0) : 0; };
  // Messages de refus affichés (Chantier, Atelier, hangar, crise) : un nouveau = un refus.
  const refus = () => [...document.querySelectorAll('.ch-refus, .at-refus, .crise-manque')].map((x) => x.textContent.trim()).filter(Boolean);
  document.addEventListener('pointerover', (e) => {
    const b = e.target.closest?.(BOUTONS);
    if (b === survole) return;
    survole = b;
    if (b && !b.disabled && e.pointerType !== 'touch' && !b.closest('.carte, canvas')) jouerSon('survol', { pan: pan(b) });
  }, { passive: true });
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.(BOUTONS);
    if (!b) return;
    const avant = reserves(), refusAvant = new Set(refus());
    const p = pan(b);
    // Après le clic : le jeu a réagi (achat, refus...) ; on joue le son qui va avec.
    setTimeout(() => {
      if (refus().some((t) => !refusAvant.has(t))) jouerSon('refus', { pan: p });
      else if (reserves() < avant) jouerSon('achat', { pan: p });
      else jouerSon('clic', { pan: p });
    }, 0);
  }, true);
  // Fenêtres : ajoutées directement dans <body> (ecrans.fenetre).
  new MutationObserver((liste) => {
    for (const m of liste) {
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1 || n.tagName !== 'DIALOG') continue;
        // Le son de la fenêtre attend qu'elle soit remplie et ouverte.
        setTimeout(() => {
          if (n.querySelector('.crise')) jouerSon('crise');
          else jouerSon('fenetre');
        }, 0);
      }
    }
  }).observe(document.body, { childList: true });
}
