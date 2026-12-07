// Interface du combat (E4), en DOM, posée par expedition.js :
// - barres de coque et de bouclier sous l'hologramme de la console (chiffres lisibles) ;
// - l'hologramme montre les dégâts : il vire à l'ambre puis au rouge, des fissures
//   apparaissent par paliers, il grésille quand la coque est touchée ; un halo froid autour
//   de lui montre le bouclier ;
// - bord de l'écran rouge (qui pulse doucement) quand la coque est basse, et bref voile
//   rouge quand la coque est touchée ;
// - repères rouges au bord de la zone libre pour les ennemis agressifs hors de l'écran ;
// - écran sobre « Vaisseau perdu » à la chute (ce qui est perdu, ce qui est gardé).
// Le DOM n'est touché que quand une valeur affichée change (rien de créé à chaque image).
//
// const h = creerCombatHud({ ihm, parent, calqueReperes }) ;
// h.majDefense(coque, coqueMax, bouclier, bouclierMax) ; h.coup(surCoque) ;
// h.majReperes(ennemis, versEcran, zone, vaisseauEcran) ; h.chute(cargaison, continuer) ;
// h.cacherChute() ; h.vider().

import { el, svg, nombre } from './outils.js';
import { ICONES } from './icones.js';
import { RESSOURCES } from '../data/ressources.js';
import { TEXTES_COMBAT as T } from '../data/textesCombat.js';
import { DEFENSE, RETOURS } from '../data/ennemis.js';

// Fissures de l'hologramme (même repère que la silhouette, 140 x 74), par palier de dégâts.
const FISSURES = '<g class="holo-fissures" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">'
  + '<path class="f1" d="M60 30 l6 5 -3 5 7 4"/><path class="f1" d="M30 8 l5 7 -4 4"/>'
  + '<path class="f2" d="M96 33 l-8 4 4 6 -6 3"/><path class="f2" d="M34 60 l7 -5 -2 -6 6 -2"/>'
  + '<path class="f3" d="M112 37 l-10 -2 -3 6 -9 -1"/><path class="f3" d="M18 22 l9 6 -2 8 8 4 -3 6"/></g>'
  + '<ellipse class="holo-bouclier" cx="70" cy="37" rx="68" ry="35" fill="none" stroke-width="1.4"/>';

export function creerCombatHud({ ihm, parent, calqueReperes }) {
  // --- Barres (sous l'hologramme) ---------------------------------------------------------
  const barre = (classe, nom) => {
    const rempli = el('i', { class: 'def-rempli' });
    const val = el('span', { class: 'def-val' });
    const ligne = el('div', { class: `def-ligne ${classe}` }, el('span', { class: 'def-nom' }, nom), el('span', { class: 'def-piste' }, rempli), val);
    return { ligne, rempli, val, aff: -1, max: -1 };
  };
  const bC = barre('def-coque', T.coque), bB = barre('def-bouclier', T.bouclier);
  const defense = ihm.el.defense;
  defense.setAttribute('role', 'group');
  defense.replaceChildren(bC.ligne, bB.ligne);
  const holo = ihm.el.holo;
  const svgHolo = holo.querySelector('.hologramme');
  svgHolo.insertAdjacentHTML('beforeend', FISSURES);

  // --- Voiles rouges et repères ----------------------------------------------------------
  const alerte = el('div', { class: 'combat-alerte', 'aria-hidden': 'true' });
  const coupEl = el('div', { class: 'combat-coup', 'aria-hidden': 'true' });
  parent.append(alerte, coupEl);
  const reperes = [];
  for (let i = 0; i < RETOURS.reperesMax; i++) {
    const r = el('div', { class: 'repere-ennemi', hidden: true, 'aria-hidden': 'true', title: T.repereEnnemi },
      svg('<path d="M6 4 L20 12 L6 20 L10 12 Z"/>', 'viewBox="0 0 24 24"'));
    calqueReperes.append(r);
    reperes.push({ r, x: NaN, y: NaN, a: NaN, montre: false });
  }

  let etatHolo = '', fissures = -1, basse = false, bouclierAff = -1;
  function majBarre(b, v, max) {
    const a = Math.ceil(v), m = Math.round(max);
    if (a === b.aff && m === b.max) return false;
    b.aff = a; b.max = m;
    b.val.textContent = nombre(a);
    b.rempli.style.transform = `scaleX(${(max ? v / max : 0).toFixed(3)})`;
    return true;
  }

  // Liste réutilisée des ennemis hors champ (rien de créé par image).
  const horsChamp = [];
  return {
    majDefense(coque, coqueMax, bouclier, bouclierMax) {
      const ch = majBarre(bC, coque, coqueMax);
      const bh = majBarre(bB, bouclier, bouclierMax);
      if (!ch && !bh) return;
      const p = coqueMax ? coque / coqueMax : 0;
      bC.ligne.dataset.niveau = p <= DEFENSE.coqueBasse ? 'critique' : p <= 0.6 ? 'abime' : 'ok';
      bB.ligne.classList.toggle('vide', bouclier < 0.5);
      defense.setAttribute('aria-label', T.defenseAria.replace('{c}', Math.ceil(coque)).replace('{cm}', Math.round(coqueMax)).replace('{b}', Math.ceil(bouclier)).replace('{bm}', Math.round(bouclierMax)));
      const etat = p <= DEFENSE.coqueBasse ? 'critique' : p <= 0.6 ? 'abime' : 'intact';
      if (etat !== etatHolo) { etatHolo = etat; holo.dataset.etat = etat; }
      const f = p > 0.8 ? 0 : p > 0.55 ? 1 : p > 0.3 ? 2 : 3;
      if (f !== fissures) { fissures = f; holo.dataset.fissures = String(f); }
      const bp = bouclierMax ? Math.round((bouclier / bouclierMax) * 20) / 20 : 0;
      if (bp !== bouclierAff) { bouclierAff = bp; holo.style.setProperty('--bouclier', String(bp)); }
      const b = p <= DEFENSE.coqueBasse && coque > 0;
      if (b !== basse) { basse = b; alerte.classList.toggle('visible', b); }
    },
    // Coup encaissé : voile rouge bref si la coque est touchée, l'hologramme grésille.
    coup(surCoque) {
      for (const n of surCoque ? [coupEl, holo] : [holo]) {
        n.classList.remove('touche');
        void n.offsetWidth; // relance l'animation
        n.classList.add('touche');
      }
    },
    // Repères rouges : ennemis agressifs hors de la zone libre, les plus proches d'abord.
    majReperes(ennemis, versEcran, zone, s) {
      horsChamp.length = 0;
      for (const e of ennemis) {
        if (e.etat !== 'agressif') continue;
        const p = versEcran(e.x, e.y);
        if (p.x >= zone.g && p.x <= zone.d && p.y >= zone.h && p.y <= zone.b) continue;
        e.ecranX = p.x; e.ecranY = p.y; e.dEcran = (p.x - s.x) ** 2 + (p.y - s.y) ** 2;
        horsChamp.push(e);
      }
      horsChamp.sort((a, b) => a.dEcran - b.dEcran);
      // Un seul repère par direction (un essaim n'en montre qu'un).
      let n = 0;
      for (const e of horsChamp) {
        if (n >= reperes.length) break;
        const ang = Math.atan2(e.ecranY - s.y, e.ecranX - s.x);
        let proche = false;
        for (let k = 0; k < n; k++) { let d = ang - reperes[k].a; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 0.35) { proche = true; break; } }
        if (proche) continue;
        const R = reperes[n++];
        const dx = Math.cos(ang), dy = Math.sin(ang);
        let t = Infinity;
        const m = 22;
        if (dx > 0) t = Math.min(t, (zone.d - m - s.x) / dx); else if (dx < 0) t = Math.min(t, (zone.g + m - s.x) / dx);
        if (dy > 0) t = Math.min(t, (zone.b - m - s.y) / dy); else if (dy < 0) t = Math.min(t, (zone.h + m - s.y) / dy);
        if (!Number.isFinite(t) || t < 0) t = 0;
        const x = s.x + dx * t, y = s.y + dy * t;
        if (!R.montre) { R.montre = true; R.r.hidden = false; }
        if (Math.abs(x - R.x) > 0.5 || Math.abs(y - R.y) > 0.5 || Math.abs(ang - R.a) > 0.01) {
          R.x = x; R.y = y; R.a = ang;
          R.r.style.transform = `translate(${(x - 20).toFixed(1)}px, ${(y - 20).toFixed(1)}px) rotate(${ang.toFixed(3)}rad)`;
        }
      }
      for (let k = n; k < reperes.length; k++) { const R = reperes[k]; R.a = NaN; if (R.montre) { R.montre = false; R.r.hidden = true; } }
    },
    // Écran « Vaisseau perdu » : sobre, ce qui est perdu et ce qui est gardé, un seul bouton.
    chute(cargaison, continuer) {
      const perdus = RESSOURCES.filter((r) => cargaison[r.id] > 0);
      const bouton = el('button', { class: 'bouton bouton-principal', type: 'button', onclick: () => continuer() }, T.chuteBouton);
      const ecran = el('div', { class: 'combat-chute', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'chute-titre', 'aria-describedby': 'chute-texte' },
        el('div', { class: 'chute-cadre' },
          el('h2', { id: 'chute-titre' }, T.chuteTitre),
          el('p', { id: 'chute-texte', class: 'chute-texte' }, T.chuteTexte),
          perdus.length
            ? el('div', { class: 'chute-perdu' }, el('h3', {}, T.chutePerdu),
              el('ul', {}, perdus.map((r) => el('li', { class: `ressource-${r.id}` }, svg(ICONES[r.id], 'viewBox="0 0 24 24" class="icone"'), el('span', {}, r.nom), el('strong', {}, `-${nombre(cargaison[r.id])}`)))))
            : el('p', { class: 'texte-secondaire' }, T.chuteRien),
          el('p', { class: 'texte-secondaire chute-garde' }, T.chuteGarde),
          bouton));
      parent.append(ecran);
      requestAnimationFrame(() => ecran.classList.add('visible'));
      bouton.focus({ preventScroll: true });
      this.cacherChute = () => ecran.remove();
    },
    cacherChute() {},
    vider() {
      alerte.classList.remove('visible'); basse = false;
      coupEl.classList.remove('touche');
      for (const R of reperes) { R.montre = false; R.r.hidden = true; R.a = NaN; }
      bC.aff = bB.aff = -1; etatHolo = ''; fissures = -1; bouclierAff = -1;
      this.cacherChute();
    },
  };
}
