// Fond spatial dessiné sur un canvas plein écran, derrière l'interface.
//
// fond.mode('titre' | 'phare' | 'expedition') change la scène :
// - titre (aussi les écrans de la base) : la nébuleuse (assets/phare/nebuleuse.webp), assombrie ;
//   une seule image, puis plus rien à redessiner.
// - phare : même ciel, plus le faisceau du phare qui balaie lentement ; son origine est
//   donnée par fond.sourceFaisceau(() => ({ x, y })) (pixels écran), fournie par phare.js.
// - expedition : rien (l'écran d'expédition a son propre canvas opaque) ; le fond n'est
//   plus redessiné du tout, pour laisser tout le temps de calcul à la galaxie.
// Performances : ciel pré-rendu dans un canvas hors écran (refait au redimensionnement),
// rendu limité à 30 images/s, résolution plafonnée à 2x, rien n'est dessiné en arrière-plan.
// Si le système demande moins d'animations, une seule image fixe est dessinée.

import { horloge } from './horloge.js';

const canvas = document.getElementById('fond');
const ctx = canvas.getContext('2d', { alpha: false });
const moinsAnim = matchMedia('(prefers-reduced-motion: reduce)');

let L = 0, H = 0, dpr = 1;
let ciel = null;          // canvas hors écran : étoiles fixes + poussière
let arkhal = null;        // sprite de l'étoile
let scintillantes = [];
let modeActuel = 'titre';
let source = null;
let attente = 0;
let t0 = 0;
let nebuleuse = null, voile = null; // la nébuleuse à la taille de l'écran, et la même assombrie
let fige = false; // plus rien à redessiner tant que le mode ne change pas

// Générateur pseudo-aléatoire à graine : le ciel est identique à chaque visite.
function rng(graine) {
  let s = graine >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Surface d'Arkhal, calculée une seule fois, comme une plaque photographique d'une vraie étoile :
// granulation fine, bancs plus sombres, taches éteintes qui la rongent, bord assombri.
let surface = null;
function surfaceArkhal() {
  if (surface) return surface;
  const N = 600, c = document.createElement('canvas'), x = c.getContext('2d'), im = x.createImageData(N, N), G = 32, al = rng(7);
  c.width = c.height = N;
  const table = Float32Array.from({ length: G * G * G }, () => al());
  const v = (i, j, k) => table[((k & 31) * G + (j & 31)) * G + (i & 31)];
  const bruit = (px, py, pz) => {
    const i = Math.floor(px), j = Math.floor(py), k = Math.floor(pz); let u = px - i, w = py - j, z = pz - k;
    u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); z = z * z * (3 - 2 * z);
    const m = (a, b, t) => a + (b - a) * t;
    return m(m(m(v(i, j, k), v(i + 1, j, k), u), m(v(i, j + 1, k), v(i + 1, j + 1, k), u), w), m(m(v(i, j, k + 1), v(i + 1, j, k + 1), u), m(v(i, j + 1, k + 1), v(i + 1, j + 1, k + 1), u), w), z);
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const nx = (i + 0.5) / N * 2 - 1, ny = (j + 0.5) / N * 2 - 1, d = nx * nx + ny * ny, o = (j * N + i) * 4;
    if (d > 1) continue;
    const nz = Math.sqrt(1 - d), t = bruit(nx * 2.2 + 9, ny * 2.2 + 4, nz * 2.2 + 7), px = nx * 3.4 + t * 1.6 + 20, py = ny * 3.4 - t * 1.2 + 20, pz = nz * 3.4 + 20;
    // Granulation étirée par la rotation ; petites taches serrées sur deux bandes ; plages plus vives autour.
    const lat = ny * 0.96 + nx * 0.28, gy = lat * 13 + 40, gx = nx * 9 + t * 1.6 + 40, gz = nz * 9 + 40;
    const banc = bruit(gx * 0.5, gy * 0.75, gz * 0.5), fin = bruit(gx * 2.6, gy * 2.4, gz * 2.6) * 0.4 + bruit(gx * 5.7, gy * 5.2, gz * 5.7) * 0.35 + bruit(gx * 11.3, gy * 10.4, gz * 11.3) * 0.25;
    const bande = Math.exp(-(((lat - 0.34) / 0.17) ** 2)) + 0.8 * Math.exp(-(((lat + 0.3) / 0.13) ** 2)), m = bruit(gx * 0.72 + 7, gy * 0.9 + 3, gz * 0.72) + (fin - 0.5) * 0.3 + bande * 0.17;
    const tache = Math.min(1, Math.max(0, (m - 0.9) / 0.06)), penombre = Math.min(1, Math.max(0, (m - 0.83) / 0.07)), vive = Math.max(0, bande * (banc - 0.42)) * (1 - penombre);
    let q = (0.47 + (banc - 0.5) * 0.2 + (fin - 0.5) * 0.62 + vive * 0.45) * (0.26 + 0.8 * nz ** 0.55);
    q *= (1 - penombre * 0.34) * (1 - tache * 0.68);
    q = Math.max(0, q * (0.92 - nx * 0.16 - ny * 0.16));
    im.data[o] = Math.min(255, 10 + q ** 0.86 * 455); im.data[o + 1] = Math.min(255, 5 + q ** 1.42 * 352); im.data[o + 2] = Math.min(255, 4 + q ** 2.0 * 250); im.data[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return (surface = c);
}

function preparer() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  L = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(L * dpr);
  canvas.height = Math.round(H * dpr);

  // Ciel : deux fois la largeur pour la dérive en boucle.
  ciel = document.createElement('canvas');
  ciel.width = Math.round(L * 2 * dpr);
  ciel.height = Math.round(H * dpr);
  const c = ciel.getContext('2d');
  c.scale(dpr, dpr);
  c.fillStyle = '#0b0a09';
  c.fillRect(0, 0, L * 2, H);
  const r = rng(1337);
  // Poussière : grandes taches très sombres et chaudes.
  // Chaque tache est posée aussi à gauche et à droite : le ciel boucle sans couture.
  for (let i = 0; i < 6; i++) {
    const x = r() * L, y = r() * H, rad = (0.25 + r() * 0.35) * Math.max(L, H), teinte = `${60 + r() * 26 | 0}, ${32 + r() * 15 | 0}, ${24 + r() * 10 | 0}`, force = 0.10 + r() * 0.08;
    for (const d of [-L, 0, L]) {
      const g = c.createRadialGradient(x + d, y, 0, x + d, y, rad);
      g.addColorStop(0, `rgba(${teinte}, ${force})`);
      g.addColorStop(1, 'rgba(11, 10, 9, 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, L, H);
    }
  }
  const nb = Math.round((L * 2 * H) / 2600);
  for (let i = 0; i < nb; i++) {
    const x = r() * L * 2, y = r() * H, a = 0.15 + r() * 0.55, taille = r() < 0.92 ? 0.8 : 1.5;
    c.fillStyle = r() < 0.15 ? `rgba(251, 218, 162,${a})` : `rgba(238, 229, 209,${a})`;
    c.fillRect(x, y, taille, taille);
  }
  // Raccord de la boucle : la seconde moitié reprend la première sur une bande.
  c.drawImage(ciel, 0, 0, L * dpr, H * dpr, L, 0, L, H);

  scintillantes = Array.from({ length: 28 }, () => ({
    x: r(), y: r(), phase: r() * Math.PI * 2, vitesse: 0.6 + r() * 1.4, taille: 1 + r() * 1.2,
  }));

  // Arkhal : sprite pré-rendu.
  const R = Math.round(Math.min(L, H) * (L < H ? 0.30 : 0.24));
  arkhal = document.createElement('canvas');
  arkhal.width = arkhal.height = Math.round(R * 4 * dpr);
  const a = arkhal.getContext('2d');
  a.scale(dpr, dpr);
  const cx = R * 2;
  const halo = a.createRadialGradient(cx, cx, R * 0.6, cx, cx, R * 2);
  halo.addColorStop(0, 'rgba(194, 104, 52,0.32)');
  halo.addColorStop(0.35, 'rgba(135, 54, 30,0.14)');
  halo.addColorStop(1, 'rgba(58, 22, 12,0)');
  a.fillStyle = halo;
  a.fillRect(0, 0, R * 4, R * 4);
  a.save();
  a.beginPath(); a.arc(cx, cx, R, 0, Math.PI * 2); a.clip();
  a.drawImage(surfaceArkhal(), cx - R, cx - R, R * 2, R * 2);
  // Assombrissement du bord (l'étoile paraît sphérique).
  const bord = a.createRadialGradient(cx, cx, R * 0.55, cx, cx, R);
  bord.addColorStop(0, 'rgba(28, 9, 5,0)');
  bord.addColorStop(1, 'rgba(23, 7, 4,0.72)');
  a.fillStyle = bord;
  a.fillRect(cx - R, cx - R, R * 2, R * 2);
  a.restore();
  arkhal.rayon = R;
  attente = 1;
  fige = false;
  cadrerNebuleuse();
}

// La nébuleuse remplace le ciel dessiné dès qu'elle est lue ; sans elle, l'ancien ciel reste.
const image = new Image();
image.onload = () => { cadrerNebuleuse(); fige = false; attente = 1; };
image.src = new URL('../assets/phare/nebuleuse.webp', import.meta.url).href;
function cadrerNebuleuse() {
  if (!image.naturalWidth || !L) return;
  const faire = (ombre) => {
    const c = document.createElement('canvas'), x = c.getContext('2d', { alpha: false }), k = Math.max((L * dpr) / image.naturalWidth, (H * dpr) / image.naturalHeight);
    c.width = Math.round(L * dpr); c.height = Math.round(H * dpr);
    x.imageSmoothingQuality = 'high';
    x.drawImage(image, (c.width - image.naturalWidth * k) / 2, (c.height - image.naturalHeight * k) / 2, image.naturalWidth * k, image.naturalHeight * k);
    if (ombre) { x.fillStyle = `rgba(7, 8, 9, ${ombre})`; x.fillRect(0, 0, c.width, c.height); }
    return c;
  };
  nebuleuse = faire(0); voile = faire(0.5);
}

function positionArkhal() {
  if (modeActuel === 'phare') return L < H ? { x: L * 0.86, y: H * 0.20 } : { x: L * 0.84, y: H * 0.26 };
  return L < H ? { x: L * 0.78, y: H * 0.16 } : { x: L * 0.86, y: H * 0.27 };
}

function dessiner(t) {
  const s = (t - t0) / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (nebuleuse && modeActuel !== 'expedition') {
    ctx.drawImage(modeActuel === 'phare' ? nebuleuse : voile, 0, 0, L, H);
    if (modeActuel === 'phare') dessinerFaisceau(s); else fige = true;
    return;
  }

  // Ciel qui dérive (très lentement).
  const derive = moinsAnim.matches ? 0 : (s * 4) % L;
  ctx.drawImage(ciel, derive * dpr, 0, L * dpr, H * dpr, 0, 0, L, H);

  if (modeActuel === 'expedition') {
    ctx.fillStyle = '#070605';
    ctx.fillRect(0, 0, L, H);
    fige = true;
    return;
  }

  // Étoiles qui scintillent.
  for (const e of scintillantes) {
    const a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(s * e.vitesse + e.phase));
    ctx.fillStyle = `rgba(238, 229, 209,${a.toFixed(3)})`;
    ctx.fillRect(e.x * L, e.y * H, e.taille, e.taille);
  }

  // Arkhal, immobile.
  const p = positionArkhal();
  const pulse = 1, lum = 0.9; // 26 déc. : elle ne respire plus
  const d = arkhal.rayon * 4 * pulse;
  ctx.globalAlpha = moinsAnim.matches ? 0.92 : lum;
  ctx.drawImage(arkhal, p.x - d / 2, p.y - d / 2, d, d);
  ctx.globalAlpha = 1;

  dessinerFaisceau(s);
}

// Faisceau du phare.
function dessinerFaisceau(s) {
  if (modeActuel === 'phare' && source) {
    const o = source();
    if (o) {
      const ang = moinsAnim.matches ? -2.4 : -Math.PI / 2 + Math.sin(s * 0.16 + 1.1) * 1.2;
      const longueur = Math.hypot(L, H);
      const ouverture = 0.11;
      const vacille = 0.75 + 0.25 * Math.sin(s * 7.1) * Math.sin(s * 2.3);
      const g = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, longueur);
      g.addColorStop(0, `rgba(251, 218, 162,${(0.42 * vacille).toFixed(3)})`);
      g.addColorStop(0.3, `rgba(251, 218, 162,${(0.11 * vacille).toFixed(3)})`);
      g.addColorStop(1, 'rgba(251, 218, 162,0)');
      ctx.fillStyle = g;
      for (const sens of [0, Math.PI]) {
        const a = ang + sens;
        ctx.beginPath();
        ctx.moveTo(o.x, o.y);
        ctx.lineTo(o.x + Math.cos(a - ouverture) * longueur, o.y + Math.sin(a - ouverture) * longueur);
        ctx.lineTo(o.x + Math.cos(a + ouverture) * longueur, o.y + Math.sin(a + ouverture) * longueur);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

export const fond = {
  mode(m) { modeActuel = m; attente = 1; fige = false; },
  sourceFaisceau(fn) { source = fn; },
};

preparer();
t0 = performance.now();
window.addEventListener('resize', preparer);
horloge.chaqueImage((dt, t) => {
  if (document.hidden || fige) return;
  attente += dt;
  if (attente < 1 / 30) return;
  if (moinsAnim.matches && attente < 1) return;
  attente = 0;
  dessiner(t);
});
