// Interface des boss (étape E9), en DOM, posée par expedition.js :
// - barre de vie en haut de l'écran pendant le combat contre un nid-mère ou un gardien : icône,
//   nom, ligne du dessus (« Gardien de la profondeur 5 »), phase (« Phase 2/3 · Réacteur
//   ouvert »), crans des seuils de phase sur la barre, trace des derniers dégâts, voyant
//   « Exposé » quand une attaque esquivée l'a exposé ;
// - grand message de victoire au centre (« Galaxie éteinte », « Croiseur relevé abattu »).
// Le DOM n'est touché que quand une valeur affichée change (rien de créé à chaque image).
//
// const h = creerBossHud({ parent }) ; h.maj(b) (boss engagé de src/boss.js, ou null) ;
// h.victoire({ titre, texte, gain, genre }) ; h.visible ; h.hauteur (pixels, 0 si cachée) ;
// h.placer(top) (pixels depuis le haut de l'écran) ; h.vider().

import { el, svg } from './outils.js';
import { ICONES } from './icones.js';
import { BOSS } from '../data/boss.js';
import { TEXTES_BOSS as T } from '../data/textesBoss.js';

export function nomBoss(b) { return T.types[b.type].nom; }
export function sousTitreBoss(b, profondeur) { return T.types[b.type].sousTitre.replace('{n}', profondeur); }

export function creerBossHud({ parent, profondeur }) {
  const icone = el('span', { class: 'boss-icone', 'aria-hidden': 'true' });
  const sur = el('span', { class: 'boss-sur' });
  const nom = el('strong', { class: 'boss-nom' });
  const phase = el('span', { class: 'boss-phase' });
  const expose = el('span', { class: 'boss-expose', hidden: true }, T.barre.expose.replace('{n}', BOSS.bonusExpose));
  const rempli = el('i', { class: 'boss-rempli' });
  const trace = el('i', { class: 'boss-trace' });
  const crans = el('span', { class: 'boss-crans', 'aria-hidden': 'true' });
  const pourcent = el('span', { class: 'boss-pourcent' });
  const piste = el('span', { class: 'boss-piste' }, trace, rempli, crans);
  const racine = el('div', { class: 'boss-barre', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', hidden: true },
    el('div', { class: 'boss-tete' }, icone, el('span', { class: 'boss-titres' }, sur, nom), el('span', { class: 'boss-droite' }, expose, phase)),
    el('div', { class: 'boss-ligne' }, piste, pourcent));
  const vTitre = el('strong', { class: 'boss-victoire-titre' });
  const vTexte = el('p', { class: 'boss-victoire-texte' });
  const vGain = el('p', { class: 'boss-victoire-gain' });
  const victoireEl = el('div', { class: 'boss-victoire', role: 'status', 'aria-live': 'assertive', hidden: true },
    el('span', { class: 'boss-victoire-trait', 'aria-hidden': 'true' }), vTitre, vTexte, vGain, el('span', { class: 'boss-victoire-trait', 'aria-hidden': 'true' }));
  parent.append(racine, victoireEl);

  let affiche = null, part = -1, phaseAff = -1, exposeAff = null, minuterie = null, hauteur = 0;

  function montrer(b) {
    affiche = b;
    racine.dataset.type = b.type;
    icone.replaceChildren(svg(ICONES[b.type === 'nidmere' || b.type === 'source' ? b.type : 'gardien'], 'viewBox="0 0 24 24" class="icone"'));
    sur.textContent = sousTitreBoss(b, profondeur());
    nom.textContent = nomBoss(b);
    crans.replaceChildren(...b.D.phases.slice(1).map((P) => el('b', { style: `left:${(P.seuil * 100).toFixed(1)}%` })));
    part = -1; phaseAff = -1; exposeAff = null;
    racine.hidden = false;
    hauteur = racine.offsetHeight;
  }

  return {
    get visible() { return !racine.hidden; },
    get hauteur() { return racine.hidden ? 0 : hauteur; },
    // libre { x0, x1, y } : la place entre les onglets et les réserves. Assez large, la barre s'y range
    // (le boss reste visible) ; sinon elle passe dessous, au centre. Vrai si elle est tout en haut.
    placer(top, libre) {
      const large = Boolean(libre) && libre.x1 - libre.x0 >= 340;
      racine.classList.toggle('en-tete', large);
      racine.style.top = `${Math.round(large ? libre.y : top)}px`;
      racine.style.left = large ? `${Math.round((libre.x0 + libre.x1) / 2)}px` : '';
      racine.style.width = large ? `${Math.round(Math.min(600, libre.x1 - libre.x0))}px` : '';
      return large;
    },
    maj(b) {
      const vis = b && b.etat === 'combat' ? b : null;
      if (vis !== affiche) {
        if (vis) montrer(vis); else { affiche = null; racine.hidden = true; }
        return true; // la place prise change
      }
      if (!vis) return false;
      const p = Math.max(0, Math.ceil((vis.pv / vis.pvMax) * 1000)) / 1000;
      if (p !== part) {
        part = p;
        rempli.style.transform = `scaleX(${p})`;
        trace.style.transform = `scaleX(${p})`;
        pourcent.textContent = `${Math.ceil(p * 100)} %`;
        racine.setAttribute('aria-valuenow', String(Math.ceil(p * 100)));
      }
      if (vis.phase !== phaseAff) {
        phaseAff = vis.phase;
        const noms = T.types[vis.type].phases;
        phase.textContent = T.barre.phase.replace('{k}', vis.phase + 1).replace('{n}', noms.length).replace('{nom}', noms[vis.phase]);
        racine.dataset.phase = String(vis.phase + 1);
        racine.setAttribute('aria-label', T.barre.aria.replace('{nom}', nomBoss(vis)).replace('{p}', Math.ceil(p * 100)).replace('{k}', vis.phase + 1).replace('{n}', noms.length).replace('{phase}', noms[vis.phase]));
      }
      const ex = vis.expose > 0;
      if (ex !== exposeAff) { exposeAff = ex; expose.hidden = !ex; racine.classList.toggle('expose', ex); }
      return false;
    },
    victoire({ titre, texte, gain, genre }) {
      vTitre.textContent = titre; vTexte.textContent = texte; vGain.textContent = gain || '';
      vGain.hidden = !gain;
      victoireEl.dataset.genre = genre;
      victoireEl.hidden = false;
      victoireEl.classList.remove('visible');
      void victoireEl.offsetWidth; // relance l'animation
      victoireEl.classList.add('visible');
      clearTimeout(minuterie);
      minuterie = setTimeout(() => { victoireEl.classList.remove('visible'); minuterie = setTimeout(() => { victoireEl.hidden = true; }, 700); }, 6500);
    },
    vider() {
      affiche = null; racine.hidden = true;
      clearTimeout(minuterie); victoireEl.hidden = true; victoireEl.classList.remove('visible');
    },
  };
}
