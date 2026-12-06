// Détection du rendu graphique et diagnostic (E2f).
//
// - detecterRendu() -> { nom, logiciel, accelere, webgl, webgl2 } : nom du moteur graphique
//   (WEBGL_debug_renderer_info, sinon le renderer standard) lu sur un contexte WebGL
//   temporaire, aussitôt libéré, et essai d'un contexte avec failIfMajorPerformanceCaveat
//   (refusé quand le navigateur n'utilise pas la carte graphique). logiciel : SwiftShader,
//   llvmpipe, Microsoft Basic Render, « Software »... ou contexte refusé pour performances.
//   Calculé une fois par session. Essais : window.EPAVE_RENDU_FORCE = 'logiciel' | 'materiel'
//   (avant le chargement) remplace la conclusion, pas le nom.
// - appareil : fiche de cet appareil, gardée à part de la partie et des réglages (clé
//   epave.appareil) : { cle, palier, calibrage, logicielSignale }. cle (cleAppareil) réunit la
//   version du jeu, l'écran (taille, densité) et la carte graphique : si elle change, la
//   qualité Automatique refait sa mesure.
// - navigateur() : « Chrome 131 · Windows » (sans jargon de user agent).
// - texteDiagnostic(d) : le bloc Diagnostic en texte simple, pour « Copier le diagnostic ».

const LOGICIEL = /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render|gdi generic|mesa offscreen|microsoft basic/i;
const CLE = 'epave.appareil';

let detection = null;

function lireNom(gl) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const n = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    return String(n || gl.getParameter(gl.RENDERER) || '').trim();
  } catch { return ''; }
}
function liberer(gl) {
  try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* rien à libérer */ }
}

export function detecterRendu() {
  if (detection) return detection;
  const d = { nom: '', logiciel: false, accelere: true, webgl: false, webgl2: false, refusPerformances: false };
  try {
    // 1. Contexte qui refuse un rendu sans carte graphique.
    const c1 = document.createElement('canvas');
    const strict = c1.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) || c1.getContext('webgl', { failIfMajorPerformanceCaveat: true });
    // 2. Contexte normal : nom du moteur graphique.
    const c2 = document.createElement('canvas');
    const gl2 = c2.getContext('webgl2');
    const gl = gl2 || c2.getContext('webgl');
    d.webgl = Boolean(gl);
    d.webgl2 = Boolean(gl2);
    if (gl) d.nom = lireNom(gl);
    d.refusPerformances = d.webgl && !strict;
    d.logiciel = d.webgl && (LOGICIEL.test(d.nom) || d.refusPerformances);
    if (strict) liberer(strict);
    if (gl) liberer(gl);
  } catch { /* WebGL absent : d.webgl reste faux */ }
  const force = typeof window !== 'undefined' ? window.EPAVE_RENDU_FORCE : null;
  if (force === 'logiciel') d.logiciel = true;
  if (force === 'materiel') d.logiciel = false;
  d.accelere = d.webgl && !d.logiciel;
  detection = d;
  return d;
}

// --- Fiche de l'appareil ------------------------------------------------------------------
export function lireAppareil() {
  try {
    const a = JSON.parse(localStorage.getItem(CLE) || '{}');
    return a && typeof a === 'object' ? a : {};
  } catch { return {}; }
}
export function ecrireAppareil(changements) {
  const a = { ...lireAppareil(), ...changements };
  try { localStorage.setItem(CLE, JSON.stringify(a)); } catch { /* sans stockage : mesuré à chaque lancement */ }
  return a;
}
export function cleAppareil(nomRendu) {
  const v = typeof window !== 'undefined' ? window.EPAVE_VERSION : null;
  const ecran = typeof screen !== 'undefined' ? `${screen.width}x${screen.height}` : '?';
  return `${v ? `${v.etape}-${v.jeu}` : '?'}|${ecran}@${window.devicePixelRatio || 1}|${nomRendu || '?'}`;
}

// --- Navigateur ---------------------------------------------------------------------------
export function navigateur() {
  const ua = navigator.userAgent || '';
  let nom = 'Navigateur inconnu';
  let m;
  if ((m = ua.match(/Edg\/(\d+)/))) nom = `Edge ${m[1]}`;
  else if ((m = ua.match(/OPR\/(\d+)/))) nom = `Opera ${m[1]}`;
  else if ((m = ua.match(/Firefox\/(\d+)/))) nom = `Firefox ${m[1]}`;
  else if ((m = ua.match(/Chrome\/(\d+)/))) nom = `Chrome ${m[1]}`;
  else if ((m = ua.match(/Version\/(\d+)[^ ]* .*Safari/))) nom = `Safari ${m[1]}`;
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${nom} · ${os}` : nom;
}

// --- Texte copié --------------------------------------------------------------------------
// d = { lignes: [[nom, valeur], ...], couches: [...] | null } (préparé par options.js).
export function texteDiagnostic(d) {
  const t = ['Épave · diagnostic', ...d.lignes.map(([n, v]) => `${n} : ${v}`)];
  if (d.calibrage?.length) t.push(`Mesure automatique : ${d.calibrage.map((c) => `${c.id} ${c.ips} i/s (pire ${c.pire} ms)`).join(', ')}`);
  if (d.couches?.length) {
    t.push('Coût par couche (temps par image en plus) :');
    for (const c of d.couches) t.push(`- ${c.nom} : ${c.texte}`);
  }
  t.push(`Écran : ${screen.width}x${screen.height}, densité ${window.devicePixelRatio || 1}, fenêtre ${innerWidth}x${innerHeight}`);
  t.push(`Processeur : ${navigator.hardwareConcurrency || '?'} cœurs`);
  t.push(`Détail navigateur : ${navigator.userAgent}`);
  return t.join('\n');
}

// --- État du jeu pour le bloc Diagnostic --------------------------------------------------
// expedition.js fournit une fonction qui décrit la qualité et la fluidité actuelles ; les
// Options la lisent sans dépendre de l'expédition.
let fournisseur = () => null;
export function fournirEtat(fn) { fournisseur = fn; }
export function etatJeu() {
  try { return fournisseur(); } catch { return null; }
}
