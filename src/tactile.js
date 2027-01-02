// Jouer au doigt dans les essais et dans le jeu (poste de pilotage, combat en direct) : un manche sous le pouce gauche, le regard
// en glissant à droite, et de gros boutons. Le doigt envoie les mêmes touches que le clavier : aucune règle ici.
// Un écran tactile sans souris l'active tout seul ; ?doigt l'impose (essais). Mots : data/essais.js, DOIGT.
//
// creerTactile({ racine, enJeu, manche, regarder(dx, dy), boutons }) -> { maj(), touche(code, bas), debout }
//   enJeu(), manche() : faut-il montrer les boutons, le manche ?
//   boutons : { nom, place, code, gros, quand(), appui(bas) } ; code : touche envoyée, tant que le doigt reste ;
//   appui : à la place d'une touche ; place : case de la grille, de 1 (en haut à gauche) à 6 (sous le pouce droit).

import { entree } from './entree.js';
import { DOIGT as T } from '../data/essais.js';
import { TEXTES as TC } from '../data/cockpit.js';
import { TEXTES_DIRECT } from '../data/combatDirect.js';
import { TEXTES_VISIERE } from '../data/visiere.js';

export const auDoigt = () => new URLSearchParams(location.search).has('doigt') || matchMedia('(hover: none) and (pointer: coarse)').matches;

// Les phrases du jeu qui nomment une touche, remplacées sur place.
function remplacer(cible, mots) { for (const k in mots) if (mots[k] && typeof mots[k] === 'object' && !Array.isArray(mots[k])) remplacer(cible[k], mots[k]); else cible[k] = mots[k]; }

const SENS = 2.1, RAYON = 52, SEUIL = 0.34; // regard : pixels de souris par pixel de doigt ; manche : course et zone morte
const CSS = `#doigt{position:absolute;inset:0;z-index:4;pointer-events:none;font:600 16px/1.1 'Barlow Semi Condensed',sans-serif;color:#ffe0b0;user-select:none;-webkit-user-select:none}#doigt[hidden]{display:none}
#doigt .manche{position:absolute;left:max(4%,env(safe-area-inset-left));bottom:7%;width:116px;height:116px;border-radius:50%;border:2px solid rgba(255,179,71,.45);background:rgba(14,9,5,.34)}#doigt .manche i{position:absolute;left:50%;top:50%;width:50px;height:50px;margin:-25px;border-radius:50%;background:rgba(255,179,71,.5);border:2px solid #ffcf8a}
#doigt .boutons{position:absolute;right:max(3%,env(safe-area-inset-right));bottom:5%;display:grid;grid-template-columns:80px 80px 92px;grid-template-rows:60px 92px;gap:8px;align-items:end;justify-items:end}
#doigt button{pointer-events:auto;touch-action:none;width:80px;height:60px;padding:2px;font:inherit;color:#ffe0b0;background:rgba(14,9,5,.7);border:1px solid #a87c3c;border-radius:10px}#doigt button.gros{width:92px;height:92px;border-radius:50%;font-size:19px;border-width:3px;border-color:#ffb347;background:rgba(60,32,8,.72)}#doigt button.bas{background:#8a4f14;border-color:#ffcf8a;color:#fff}
#doigt [hidden]{display:none}#doigt .tourne{position:absolute;inset:0;display:none;place-content:center;text-align:center;gap:10px;padding:24px;background:#070504;pointer-events:auto;font-size:22px}#doigt .tourne span{font:400 17px/1.45 'Barlow',sans-serif;color:#ddd1bc}@media(orientation:portrait) and (max-width:700px){#doigt .tourne{display:grid}}
.au-doigt{touch-action:none}.au-doigt .porte{touch-action:pan-y}.au-doigt :is(.poste-aide,.poste-clic){display:none}.au-doigt .poste-geste.on{pointer-events:auto;touch-action:none;padding:10px 20px 10px 10px}.au-doigt .poste-geste i,.au-doigt .poste-coin kbd{display:none}.au-doigt .poste-coin button{min-height:44px}.au-doigt .poste-geste{left:calc(50% - 70px);bottom:5%;min-height:48px;background:rgba(14,9,5,.7);border:1px solid #a87c3c;border-radius:10px}.au-doigt .poste-parole{left:160px;right:300px;bottom:4%;width:auto;transform:none;padding:6px 14px;font-size:17px;background:rgba(8,5,3,.72)}.au-doigt .poste-geste.on~.poste-parole{bottom:calc(5% + 58px)}`;

const INTERACTIF = 'button,a,input,label,[role=button],#radio,#map,#docov,#poche span,.poste-geste,dialog';
const LETTRES = { E: 'KeyE', R: 'KeyR', F: 'KeyF', L: 'KeyL', X: 'KeyX', Espace: 'Space' };
const codeDe = (lettre) => LETTRES[lettre] || (/^\d$/.test(lettre) ? `Digit${lettre}` : /^[A-Z]$/.test(lettre) ? `Key${lettre}` : '');

export function creerTactile({ racine, enJeu, manche = () => true, regarder, boutons }) {
  remplacer(TC, T.mots.cockpit); remplacer(TEXTES_DIRECT, T.mots.combat); remplacer(TEXTES_VISIERE, T.mots.visiere);
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); racine.classList.add('au-doigt');
  const el = document.createElement('div'); el.id = 'doigt'; el.hidden = true;
  el.innerHTML = `<div class="manche"><i></i></div><div class="boutons"></div><div class="tourne"><b>${T.tourne}</b><span>${T.tourneAide}</span></div>`; racine.append(el);
  const rond = el.querySelector('.manche'), bille = rond.firstChild, grille = el.querySelector('.boutons'), tenues = new Map();
  const portrait = matchMedia('(orientation: portrait) and (max-width: 700px)');

  // Les mêmes événements que le clavier ; une touche tenue par deux doigts ne se relâche qu'au dernier.
  function touche(code, bas) {
    const n = (tenues.get(code) || 0) + (bas ? 1 : -1); if (n < 0) return; tenues.set(code, n);
    if (bas ? n === 1 : n === 0) document.body.dispatchEvent(new KeyboardEvent(bas ? 'keydown' : 'keyup', { code, key: code, bubbles: true, cancelable: true }));
  }
  const taper = (code) => { if (code) { touche(code, true); setTimeout(() => touche(code, false), 60); } };

  const liste = boutons.map((b) => {
    const o = document.createElement('button'); o.type = 'button'; o.textContent = b.nom; o.className = b.gros ? 'gros' : ''; o.style.gridArea = `${Math.ceil(b.place / 3)} / ${(b.place - 1) % 3 + 1}`; o.hidden = true; grille.append(o);
    let doigt = null;
    const lacher = (e) => { if (doigt === null || (e && e.pointerId !== doigt)) return; doigt = null; o.classList.remove('bas'); if (b.appui) b.appui(false); else touche(b.code, false); };
    o.addEventListener('pointerdown', (e) => { e.preventDefault(); if (doigt !== null) return; doigt = e.pointerId; try { o.setPointerCapture(doigt); } catch { /* doigt déjà parti */ } o.classList.add('bas'); if (b.appui) b.appui(true); else touche(b.code, true); glisse.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    o.addEventListener('pointerup', lacher); o.addEventListener('pointercancel', lacher); o.addEventListener('lostpointercapture', lacher);
    return { b, o, lacher };
  });

  // Le doigt posé à gauche tient le manche, ailleurs il tourne la tête (y compris en gardant « Tirer » enfoncé).
  const glisse = new Map(), sens = { haut: false, bas: false, gauche: false, droite: false }; let pouce = null, plein = false;
  const pousser = (x, y) => {
    const l = Math.hypot(x, y) || 1, k = Math.min(1, l / RAYON); x = x / l * k; y = y / l * k; bille.style.transform = `translate(${x * RAYON}px,${y * RAYON}px)`;
    for (const [nom, v] of [['haut', -y], ['bas', y], ['gauche', -x], ['droite', x]]) { const oui = v > SEUIL; if (oui !== sens[nom]) { sens[nom] = oui; touche(entree.touche(nom), oui); } }
  };
  const lacherManche = () => { pouce = null; pousser(0, 0); rond.style.left = rond.style.top = rond.style.bottom = ''; };
  const cibleDe = (e) => e.composedPath()[0];
  racine.addEventListener('pointerdown', (e) => {
    if (el.hidden || e.pointerType === 'mouse' && !new URLSearchParams(location.search).has('doigt')) return;
    const c = cibleDe(e), p = c.closest?.('#poche span'), g = c.closest?.('.poste-geste'); // la réserve et l'invite se touchent
    if (p) { taper(codeDe(p.querySelector('kbd').textContent)); return; }
    if (g) { const code = codeDe(g.querySelector('i').textContent.trim()); if (code) { touche(code, true); glisse.set(e.pointerId, { code }); } return; }
    if (c.closest?.(INTERACTIF)) return;
    const r = racine.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (!pouce && manche() && x < r.width * 0.4 && y > r.height * 0.3) { pouce = { id: e.pointerId, x: e.clientX, y: e.clientY }; rond.style.left = `${Math.max(4, x - 58)}px`; rond.style.top = `${Math.min(r.height - 120, y - 58)}px`; rond.style.bottom = 'auto'; } else glisse.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  window.addEventListener('pointermove', (e) => {
    if (pouce?.id === e.pointerId) { pousser(e.clientX - pouce.x, e.clientY - pouce.y); return; }
    const d = glisse.get(e.pointerId); if (!d || d.code) return; regarder((e.clientX - d.x) * SENS, (e.clientY - d.y) * SENS); d.x = e.clientX; d.y = e.clientY;
  });
  const fini = (e) => { if (pouce?.id === e.pointerId) lacherManche(); const d = glisse.get(e.pointerId); if (d?.code) touche(d.code, false); glisse.delete(e.pointerId); };
  window.addEventListener('pointerup', fini); window.addEventListener('pointercancel', fini);
  // Sans cela, le navigateur rejoue le doigt en clic de souris : un tir pour rien, un zoom, ou la fenêtre qui vient de s'ouvrir refermée aussitôt.
  racine.addEventListener('touchstart', (e) => { const c = cibleDe(e); if (!el.hidden && (c.closest?.('#doigt button,#poche span,.poste-geste') || !c.closest?.(INTERACTIF))) e.preventDefault(); }, { passive: false });
  racine.addEventListener('contextmenu', (e) => e.preventDefault());

  const lacherTout = () => { lacherManche(); for (const d of glisse.values()) if (d.code) touche(d.code, false); glisse.clear(); for (const { lacher } of liste) lacher(); };
  window.addEventListener('blur', lacherTout);
  return {
    touche, lacherTout,
    get debout() { return portrait.matches; },
    // Au toucher qui lance la sortie : plein écran et téléphone couché, si le navigateur le permet ; puis on rend l'écran.
    pleinEcran() { if (document.fullscreenElement) return; try { plein = true; document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch { /* sans plein écran, on joue quand même */ } },
    finPleinEcran() { if (!plein) return; plein = false; try { screen.orientation?.unlock?.(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch { /* déjà rendu */ } },
    maj() {
      const on = Boolean(enJeu()); if (el.hidden === on) { el.hidden = !on; if (!on) lacherTout(); } if (!on) return;
      const m = Boolean(manche()); if (rond.hidden === m) { rond.hidden = !m; if (!m) lacherManche(); }
      for (const { b, o, lacher } of liste) { const v = b.quand ? Boolean(b.quand()) : true; if (o.hidden === v) { o.hidden = !v; if (!v) lacher(); } }
    },
  };
}

// Les boutons de l'épave. V() : la visière ; ici() : on y est.
const boutonsEpave = (V, ici) => {
  const arme = () => ici() && V()?.arme, D = () => V().direct; let vise = false;
  return [
    { nom: T.tirer, place: 6, gros: true, quand: arme, appui: (bas) => D().souris(0, bas) },
    { nom: T.viser, place: 5, quand: arme, appui: (bas) => { if (bas) { vise = !vise; D().souris(2, vise); } } },
    { nom: T.esquiver, place: 4, code: 'Space', quand: arme },
    { nom: T.recharger, place: 3, code: 'KeyR', quand: () => arme() && (V().enCombat || D().chargeur > D().balles) },
    { nom: T.ecouter, place: 3, code: 'KeyR', quand: () => arme() && !V().enCombat && D().chargeur <= D().balles },
    { nom: T.crosse, place: 2, code: 'KeyV', quand: () => arme() && V().enCombat },
    { nom: T.ralentir, place: 1, code: 'ShiftLeft', quand: () => arme() && V().enCombat && !D().calme },
    { nom: T.lampe, place: 2, code: 'KeyL', quand: () => arme() && !V().enCombat },
    { nom: T.sortir, place: 1, code: 'KeyX', quand: () => ici() && V()?.enJeu && !V().enCombat },
  ];
};

// Tout ce qu'il faut pour le poste et l'épave. P() : le poste (src/poste.js) ou null ; V() : la visière ; libre() : rien par-dessus.
// Assis, l'invite au centre fait tout ; debout et dehors, le manche ; à la tourelle, « Tirer ».
export function commandesDoigt({ racine, P, V, libre }) {
  const E = () => { const p = P(); return p?.actif && !p.dedans ? p.etat : null; }, assis = () => E()?.assis && !E().tour && !E().vide, vide = () => E()?.vide;
  return creerTactile({ racine, enJeu: () => libre() && (E() || (V()?.arme && V().enJeu)), manche: () => !assis() && !E()?.tour,
    regarder: (x, y) => (E() ? P().regarder(x, y) : V()?.tourner(x, y)),
    boutons: [
      { nom: T.choisir, place: 6, code: 'ArrowDown', quand: () => assis() && E().dest?.length > 1 }, { nom: T.lever, place: 5, code: 'Space', quand: () => assis() && P().leve },
      { nom: T.scanner, place: 3, code: 'KeyR', quand: () => assis() || vide() }, { nom: T.projecteur, place: 2, code: 'KeyL', quand: assis },
      { nom: T.tirer, place: 6, gros: true, quand: () => E()?.tour, appui: (bas) => P().tenir('tir', bas) },
      { nom: T.monter, place: 2, code: 'Space', quand: vide }, { nom: T.descendre, place: 6, code: 'KeyC', quand: vide }, { nom: T.vite, place: 5, code: 'ShiftLeft', quand: vide },
      ...boutonsEpave(V, () => !E())] });
}
