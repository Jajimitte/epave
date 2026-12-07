// Carte stellaire de la descente (étape E3) : La descente et la Cartographie la montrent.
//
// creerCarteStellaire({ actuelle, record, balises, depart, choisir, hud }) -> élément.
// - Une route qui part du Phare (au bord, près de l'étoile mourante) et serpente à travers
//   des nébuleuses de plus en plus sombres jusqu'au tourbillon de la Source (palier 20).
// - Cinq régions colorées, une par palier de data/profondeur.js (Bordure, Abysses, Fosse,
//   Gouffre, Source), nommées en haut de la carte.
// - Astres : un par profondeur ; gardiens en étoile rouge, la Source au cœur du tourbillon ;
//   la part de la route déjà parcourue (jusqu'au record) brille ; balises en phare vert qui
//   émet ; position actuelle (« Vous êtes ici ») ; départ choisi (réticule doré).
// - choisir(p) : si donné (Cartographie), les astres d'où l'on peut partir (Phare et balises)
//   sont des boutons. hud : texte du cartouche en haut à gauche.
// Coût : le fond (espace, nébuleuses, étoiles) est peint une seule fois dans un canvas, le
// tourbillon aussi ; tout ce qui bouge (tourbillon qui tourne, flux sur la route, balises,
// scintillement) est en animations CSS, rien en JavaScript à chaque image. Les nœuds gardent
// les classes fil-noeud (fil-gardien, fil-source, ici, balise, depart) lues par les essais.

import { el, svg } from './outils.js';
import { creerAlea } from './alea.js';
import { ICONES } from './icones.js';
import { profondeurMax, estGardien, estSource, palier } from './profondeur.js';
import { PALIERS } from '../data/profondeur.js';
import { TEXTES_PROFONDEUR } from '../data/textesProfondeur.js';

const D = TEXTES_PROFONDEUR.descente;
const NS = 'http://www.w3.org/2000/svg';
const icone = (id) => svg(ICONES[id], 'viewBox="0 0 24 24" class="icone"');

// Couleur de chaque région (par palier), du bord tiède au cœur violet.
const TEINTES = { Bordure: [70, 150, 200], Abysses: [40, 110, 190], Fosse: [90, 70, 200], Gouffre: [170, 40, 110], Source: [160, 70, 240] };
const teinte = (p) => TEINTES[palier(p).nom] || [120, 120, 200];

// Position de l'astre i (0 = Phare, max = la Source), en % de la carte.
export function positionAstre(i, max = profondeurMax()) {
  const t = i / max;
  return {
    x: 6 + t * 84,
    y: 54 + 22 * Math.sin(i * 0.62 + 0.5) * (1 - t * 0.9),
  };
}

// Courbe lisse (Catmull-Rom vers Bézier) : un segment par paire d'astres, en coordonnées
// du viewBox 1000 x 400.
function segments(points) {
  const P = points.map((p) => [p.x * 10, p.y * 4]);
  const s = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    const c1 = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const c2 = [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6];
    s.push({ debut: b, texte: `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}` });
  }
  return s;
}
const chemin = (segs, n) => (n <= 0 ? '' : `M${segs[0].debut[0].toFixed(1)} ${segs[0].debut[1].toFixed(1)} ${segs.slice(0, n).map((s) => s.texte).join(' ')}`);

// --- Fond : espace profond, l'étoile mourante, nébuleuses par région, étoiles ---------------
function peindreFond(c, max) {
  const l = c.clientWidth, h = c.clientHeight;
  if (!l || !h) return false;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.round(l * dpr); c.height = Math.round(h * dpr);
  const x = c.getContext('2d');
  x.scale(dpr, dpr);
  const a = creerAlea(7341);
  const fond = x.createLinearGradient(0, 0, l, 0);
  fond.addColorStop(0, '#0b0a10'); fond.addColorStop(0.35, '#070b14'); fond.addColorStop(0.75, '#0b0618'); fond.addColorStop(1, '#040208');
  x.fillStyle = fond; x.fillRect(0, 0, l, h);
  x.globalCompositeOperation = 'lighter';
  // L'étoile mourante, à gauche, d'où part la route.
  const ark = x.createRadialGradient(-l * 0.02, h * 0.28, 0, -l * 0.02, h * 0.28, h * 0.75);
  ark.addColorStop(0, 'rgba(255,170,90,.55)'); ark.addColorStop(0.25, 'rgba(220,90,40,.22)'); ark.addColorStop(1, 'rgba(120,30,10,0)');
  x.fillStyle = ark; x.fillRect(0, 0, l, h);
  // Nébuleuses : des nuages le long de la route, teintés par région, plus denses en profondeur.
  for (let p = 1; p <= max; p++) {
    const { x: px, y: py } = positionAstre(p, max);
    const [r, g, b] = teinte(p);
    const n = 2 + Math.round((p / max) * 2);
    for (let k = 0; k < n; k++) {
      const cx = (px / 100) * l + (a() - 0.5) * l * 0.08, cy = (py / 100) * h + (a() - 0.5) * h * 0.7;
      const rad = h * (0.12 + a() * 0.25);
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
      const al = 0.05 + a() * 0.09;
      gr.addColorStop(0, `rgba(${r},${g},${b},${al})`); gr.addColorStop(0.5, `rgba(${r},${g},${b},${al * 0.45})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      x.fillStyle = gr;
      x.beginPath(); x.ellipse(cx, cy, rad * (1.3 + a()), rad, a() * Math.PI, 0, Math.PI * 2); x.fill();
    }
  }
  // Le halo du cœur, autour de la Source.
  const s = positionAstre(max, max);
  const cg = x.createRadialGradient((s.x / 100) * l, (s.y / 100) * h, 0, (s.x / 100) * l, (s.y / 100) * h, h * 0.62);
  cg.addColorStop(0, 'rgba(190,110,255,.35)'); cg.addColorStop(0.4, 'rgba(110,40,200,.14)'); cg.addColorStop(1, 'rgba(40,0,80,0)');
  x.fillStyle = cg; x.fillRect(0, 0, l, h);
  // Étoiles : beaucoup de petites, quelques brillantes avec leurs aigrettes.
  const nb = Math.round((l * h) / 900);
  for (let i = 0; i < nb; i++) {
    const sx = a() * l, sy = a() * h, r = a() < 0.92 ? 0.35 + a() * 0.6 : 0.9 + a() * 0.7;
    const t = a();
    x.fillStyle = t < 0.2 ? `rgba(255,220,180,${0.35 + a() * 0.6})` : t < 0.5 ? `rgba(180,210,255,${0.35 + a() * 0.6})` : `rgba(255,255,255,${0.3 + a() * 0.6})`;
    x.beginPath(); x.arc(sx, sy, r, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 14; i++) {
    const sx = a() * l, sy = a() * h, r = 4 + a() * 6;
    const gl = x.createRadialGradient(sx, sy, 0, sx, sy, r * 2.2);
    gl.addColorStop(0, 'rgba(255,255,255,.9)'); gl.addColorStop(0.2, 'rgba(200,220,255,.35)'); gl.addColorStop(1, 'rgba(160,190,255,0)');
    x.fillStyle = gl; x.fillRect(sx - r * 2.2, sy - r * 2.2, r * 4.4, r * 4.4);
    x.strokeStyle = 'rgba(220,235,255,.35)'; x.lineWidth = 0.7;
    x.beginPath(); x.moveTo(sx - r * 2.4, sy); x.lineTo(sx + r * 2.4, sy); x.moveTo(sx, sy - r * 2.4); x.lineTo(sx, sy + r * 2.4); x.stroke();
  }
  x.globalCompositeOperation = 'source-over';
  return true;
}

// --- Le tourbillon de la Source (peint une fois ; il tourne en CSS) --------------------------
function peindreTourbillon(c) {
  const n = 360;
  c.width = c.height = n;
  const x = c.getContext('2d');
  const m = n / 2;
  x.globalCompositeOperation = 'lighter';
  const a = creerAlea(2020);
  for (let bras = 0; bras < 4; bras++) {
    const depart = (bras / 4) * Math.PI * 2;
    for (let k = 0; k < 520; k++) {
      const t = k / 520;
      const ang = depart + t * Math.PI * 3.2 + (a() - 0.5) * 0.25;
      const r = 14 + t * (m - 24) + (a() - 0.5) * 10 * t;
      const px = m + Math.cos(ang) * r, py = m + Math.sin(ang) * r;
      const al = (1 - t) * 0.55 * (0.4 + a() * 0.6);
      const rr = 1 + (1 - t) * 3.5 * a();
      x.fillStyle = t < 0.25 ? `rgba(255,230,255,${al})` : t < 0.6 ? `rgba(200,140,255,${al})` : `rgba(130,70,230,${al})`;
      x.beginPath(); x.arc(px, py, rr, 0, Math.PI * 2); x.fill();
    }
  }
  x.globalCompositeOperation = 'source-over';
  const coeur = x.createRadialGradient(m, m, 0, m, m, 30);
  coeur.addColorStop(0, 'rgba(0,0,0,1)'); coeur.addColorStop(0.55, 'rgba(10,0,20,1)'); coeur.addColorStop(0.8, 'rgba(230,180,255,.9)'); coeur.addColorStop(1, 'rgba(160,80,255,0)');
  x.fillStyle = coeur; x.beginPath(); x.arc(m, m, 30, 0, Math.PI * 2); x.fill();
}

export function creerCarteStellaire({ actuelle = null, record = 1, balises = [], depart = null, choisir = null, hud = null }) {
  const max = profondeurMax();
  const pts = [];
  for (let i = 0; i <= max; i++) pts.push(positionAstre(i, max));
  const segs = segments(pts);
  const atteint = Math.max(record, actuelle || 1);

  // Fond et tourbillon.
  const fond = el('canvas', { class: 'carte-fond', 'aria-hidden': 'true' });
  const tour = el('canvas', { class: 'carte-tourbillon-toile', 'aria-hidden': 'true' });
  peindreTourbillon(tour);
  const s = pts[max];
  const tourbillon = el('div', { class: 'carte-tourbillon', style: `left:${s.x}%;top:${s.y}%`, 'aria-hidden': 'true' },
    el('span', { class: 'carte-tourbillon-halo' }), tour);

  // La route : tracé complet en pointillé, part parcourue lumineuse, flux qui descend.
  const route = (classe, d) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', classe); p.setAttribute('vector-effect', 'non-scaling-stroke'); return p; };
  const toile = (classe, ...chemins) => {
    const v = document.createElementNS(NS, 'svg');
    v.setAttribute('class', classe); v.setAttribute('viewBox', '0 0 1000 400'); v.setAttribute('preserveAspectRatio', 'none'); v.setAttribute('aria-hidden', 'true');
    v.append(...chemins);
    return v;
  };
  const routeFond = toile('carte-route', route('route-entiere', chemin(segs, max)));
  const routeLueur = toile('carte-route carte-route-lueur', route('route-atteinte', chemin(segs, atteint)));
  const routeFlux = toile('carte-route', route('route-flux', chemin(segs, atteint)));

  // Régions : nom en haut, frontières discrètes.
  const zones = el('div', { class: 'carte-zones', 'aria-hidden': 'true' });
  PALIERS.forEach((z, k) => {
    const de = z.de, a = (PALIERS[k + 1]?.de ?? max + 1) - 1;
    const x0 = k === 0 ? 0 : (pts[de - 1].x + pts[de].x) / 2;
    const x1 = a >= max ? 100 : (pts[a].x + pts[a + 1].x) / 2;
    const [r, g, b] = TEINTES[z.nom] || [150, 150, 200];
    zones.append(el('span', { class: 'carte-zone', style: `left:${x0}%;width:${x1 - x0}%;--teinte:rgb(${r},${g},${b})` },
      el('span', { class: 'carte-zone-nom' }, z.nom)));
  });

  // Astres.
  const noeuds = [];
  const tags = (p) => [
    p === actuelle ? el('span', { class: 'astre-tag astre-tag-ici' }, D.ici) : null,
    p === depart && p !== 1 ? el('span', { class: 'astre-tag astre-tag-depart' }, D.depart) : null,
    p === record && p !== actuelle && p !== depart && p > 1 ? el('span', { class: 'astre-tag' }, D.record) : null,
    balises.includes(p) ? el('span', { class: 'astre-drapeau' }, icone('balise')) : null,
  ].filter(Boolean);
  for (let p = 0; p <= max; p++) {
    const phare = p === 0, g = estGardien(p), so = estSource(p);
    const cle = phare ? 1 : p; // le Phare vaut le départ « profondeur 1 »
    const classes = ['fil-noeud', 'astre', phare ? 'fil-phare' : '', p === 1 ? 'pres-phare' : '', g ? 'fil-gardien' : '', so ? 'fil-source' : '',
      !phare && p <= atteint ? 'atteint' : '', p === actuelle ? 'ici' : '', balises.includes(p) ? 'balise' : '',
      (phare && depart === 1) || (!phare && p === depart && p !== 1) ? 'depart' : ''].filter(Boolean).join(' ');
    const etats = phare ? [] : [g ? D.gardien : '', so ? D.source : '', p === actuelle ? D.ici : '', p === record ? D.record : '',
      balises.includes(p) ? D.balise : '', p === depart ? D.depart : ''].filter(Boolean);
    const nom = phare ? D.phare : `${D.profondeur.replace('{n}', p)}${etats.length ? ` : ${etats.join(', ')}` : ''}`;
    const choisissable = choisir && (phare || balises.includes(p));
    const corps = el('span', { class: 'astre-corps', 'aria-hidden': 'true' }, phare ? icone('phare') : g ? icone('gardien') : null);
    const contenu = [
      el('span', { class: 'astre-haut', 'aria-hidden': 'true' }, phare && depart === 1 ? [el('span', { class: 'astre-tag astre-tag-depart' }, D.depart)] : tags(p)),
      choisissable
        ? el('button', { class: 'astre-bouton', type: 'button', 'data-depart': String(cle), 'aria-label': `${nom} : ${TEXTES_PROFONDEUR.cartographie.choisirAstre}`, 'aria-pressed': String(depart === cle), onclick: () => choisir(cle) }, corps)
        : corps,
      el('span', { class: 'astre-bas', 'aria-hidden': 'true' },
        el('span', { class: 'astre-num' }, phare ? D.phare : String(p)),
        (g || so) ? el('span', { class: 'astre-nom' }, so ? D.source : D.gardien) : null),
    ];
    const [r, gg, b] = teinte(Math.max(1, p));
    noeuds.push(el('li', { class: classes, style: `left:${pts[p].x}%;top:${pts[p].y}%;--teinte:rgb(${r},${gg},${b})`, 'aria-label': nom }, contenu));
  }

  // Quelques étoiles qui scintillent (CSS).
  const a = creerAlea(99);
  const scintille = el('div', { class: 'carte-scintille', 'aria-hidden': 'true' },
    Array.from({ length: 14 }, () => el('span', { style: `left:${(a() * 100).toFixed(1)}%;top:${(a() * 100).toFixed(1)}%;animation-delay:${(-a() * 4).toFixed(2)}s;animation-duration:${(2.5 + a() * 3).toFixed(2)}s` })));

  const carte = el('div', { class: 'carte-stellaire fil' },
    fond, scintille, zones, routeFond, routeLueur, routeFlux, tourbillon,
    el('ol', { class: 'fil-noeuds', 'aria-label': D.paliers }, noeuds),
    el('span', { class: 'carte-trame', 'aria-hidden': 'true' }),
    ['hg', 'hd', 'bg', 'bd'].map((c) => el('span', { class: `carte-coin carte-coin-${c}`, 'aria-hidden': 'true' })),
    hud ? el('div', { class: 'carte-hud' }, hud) : null);

  // Le fond se peint dès que la carte a sa taille (la fenêtre vient de s'ouvrir).
  let essais = 0;
  const peindre = () => { if (!carte.isConnected || !peindreFond(fond, max)) { if (++essais < 30) requestAnimationFrame(peindre); } };
  requestAnimationFrame(peindre);
  return carte;
}
