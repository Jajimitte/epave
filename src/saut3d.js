// Effets 3D du saut (étape E3), ajoutés à la scène de rendu3d.js. Rien n'est créé pendant
// l'animation : tout est construit une fois, caché, puis montré pendant un saut.
//
// const e = creerEffetsSaut(THREE, scene, { glow, inclinaison }) ;
// e.maj(saut, ctx) à chaque image, après le placement du vaisseau, avec saut = a.rendu de
// saut.js ({ type, x, y, p, eclat, etirement, echelle, visible, cap }) ou null (tout caché) ;
// ctx = { placer(objet, x, y, h), vaisseau (Group), ech (échelle du vaisseau), zoom (pixels
// par unité), echelle (agrandissement au zoom large), groupe (Group de la sortie, ou null), t }.
// - Trou noir : un horizon noir qui grandit, un anneau de matière qui s'embrase, et le
//   vaisseau étiré dans le sens de la marche (spaghettification), qui rapetisse.
// - Faille : une déchirure lumineuse verticale qui s'ouvre, des éclats qui en sortent.
// - Porte ancienne : un anneau de douze glyphes qui s'allument un à un, puis un voile de
//   lumière au centre que le vaisseau traverse.

import { creerAlea } from './alea.js';

function toile(taille, dessin) {
  const c = document.createElement('canvas');
  c.width = c.height = taille;
  dessin(c.getContext('2d'), taille);
  return c;
}

export function creerEffetsSaut(THREE, scene, { glow, inclinaison }) {
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const sprite = (map, couleur, additif, ordre, profondeur = false) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map, color: couleur, transparent: true, depthWrite: false, depthTest: profondeur,
      blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    s.renderOrder = ordre; s.visible = false; s.frustumCulled = false;
    scene.add(s);
    return s;
  };

  // --- Trou noir ---------------------------------------------------------------------------
  const disqueNoir = tex(toile(128, (x, n) => {
    const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.62, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
  }));
  const anneau = tex(toile(256, (x, n) => {
    const g = x.createRadialGradient(n / 2, n / 2, n * 0.28, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.25, 'rgba(255,230,190,1)');
    g.addColorStop(0.45, 'rgba(255,140,60,.75)'); g.addColorStop(1, 'rgba(120,30,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
  }));
  // Sous le plan du vaisseau, avec test de profondeur : le vaisseau aspiré reste devant.
  const horizon = sprite(disqueNoir, 0xffffff, false, 30, true);
  const embrase = sprite(anneau, new THREE.Color(2.4, 1.3, 0.6), true, 29, true);

  // --- Faille ------------------------------------------------------------------------------
  const dechirure = tex(toile(256, (x, n) => {
    const a = creerAlea(4111);
    const pts = [];
    for (let k = 0; k <= 24; k++) pts.push([n / 2 + (a() - 0.5) * n * 0.07, (k / 24) * n]);
    for (const [l, c, w] of [[26, 'rgba(150,90,255,.35)', 1], [12, 'rgba(200,170,255,.8)', 1], [4, 'rgba(255,255,255,1)', 1]]) {
      x.strokeStyle = c; x.lineWidth = l * w; x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath();
      pts.forEach(([px, py], k) => {
        const amincir = Math.sin((k / 24) * Math.PI);
        x.lineWidth = Math.max(1, l * amincir);
        if (k === 0) x.moveTo(px, py); else x.lineTo(px, py);
      });
      x.stroke();
    }
  }));
  const fente = sprite(dechirure, new THREE.Color(1.8, 1.5, 2.4), true, 47);
  const lueurFaille = glow(0xb080ff, 1, 0); lueurFaille.visible = false; lueurFaille.renderOrder = 44; scene.add(lueurFaille);

  // --- Porte ancienne ----------------------------------------------------------------------
  // Glyphes procéduraux : traits et arcs tirés d'une graine (aucun alphabet repris).
  const N = 12;
  const glyphes = new THREE.Group();
  glyphes.rotation.x = inclinaison; // dans le plan de l'anneau, face à la caméra
  glyphes.visible = false;
  const matsGlyphes = [];
  for (let k = 0; k < N; k++) {
    const c = toile(64, (x, n) => {
      const a = creerAlea(900 + k * 37);
      x.strokeStyle = '#fff'; x.lineWidth = 5; x.lineCap = 'round';
      x.shadowColor = '#9fe0ff'; x.shadowBlur = 8;
      for (let i = 0; i < 3; i++) {
        x.beginPath();
        if (a() < 0.4) x.arc(n / 2, n / 2, n * (0.16 + a() * 0.2), a() * 6.3, a() * 6.3 + 1.5 + a() * 2);
        else { x.moveTo(n * (0.2 + a() * 0.6), n * (0.15 + a() * 0.2)); x.lineTo(n * (0.2 + a() * 0.6), n * (0.65 + a() * 0.2)); }
        x.stroke();
      }
    });
    const mat = new THREE.SpriteMaterial({ map: tex(c), color: new THREE.Color(0.6, 1.6, 2.4), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 });
    const s = new THREE.Sprite(mat);
    const ang = (k / N) * Math.PI * 2 + Math.PI / 2;
    s.position.set(Math.cos(ang), Math.sin(ang), 0);
    s.renderOrder = 47;
    glyphes.add(s);
    matsGlyphes.push(mat);
  }
  scene.add(glyphes);
  const voilePorte = glow(0x9fe0ff, 1, 0); voilePorte.visible = false; voilePorte.renderOrder = 45; scene.add(voilePorte);

  const tous = [horizon, embrase, fente, lueurFaille, glyphes, voilePorte];
  let actif = false;

  function cacher() {
    if (!actif) return;
    actif = false;
    for (const o of tous) o.visible = false;
  }

  return {
    maj(saut, ctx) {
      if (!saut) { cacher(); return; }
      actif = true;
      const { placer, vaisseau, ech, t } = ctx;
      const p = saut.p;
      // Vaisseau : étiré dans le sens de la marche (axe x du modèle), aminci, rapetissé.
      const e = saut.etirement, k = saut.echelle;
      vaisseau.scale.set(ech * k * (1 + e), ech * k / (1 + e * 0.45), ech * k / (1 + e * 0.6));
      vaisseau.visible = saut.visible;
      for (const o of tous) o.visible = false;
      const grand = 1 / Math.max(0.05, ctx.zoom); // une unité de pixel écran, en unités du monde
      if (saut.type === 'troudenoir') {
        horizon.visible = embrase.visible = true;
        placer(horizon, saut.x, saut.y, -6);
        placer(embrase, saut.x, saut.y, -8);
        const r = (50 + 150 * p ** 1.6) * grand;
        horizon.scale.set(r, r, 1);
        embrase.scale.set(r * 1.7 * (1 + 0.04 * Math.sin(t * 20)), r * 1.7, 1);
        embrase.material.opacity = 0.25 + 0.55 * p;
        horizon.material.opacity = Math.min(1, 0.3 + p);
      } else if (saut.type === 'faille') {
        fente.visible = lueurFaille.visible = true;
        placer(fente, saut.x, saut.y, 40);
        placer(lueurFaille, saut.x, saut.y, 38);
        const ouvre = Math.min(1, p * 1.6);
        const h = (260 + 140 * p) * grand;
        fente.scale.set(h * (0.25 + 0.75 * ouvre) * (1 + 0.06 * Math.sin(t * 31)), h * 1.2, 1);
        fente.material.opacity = 0.5 + 0.5 * ouvre;
        const l = (180 + 380 * p * p) * grand;
        lueurFaille.scale.set(l, l, 1);
        lueurFaille.material.opacity = 0.25 + 0.6 * p;
      } else {
        glyphes.visible = voilePorte.visible = true;
        const gr = ctx.groupe;
        const ep = gr ? gr.scale.x : 6 * ctx.echelle;
        const R = 27 * ep;
        if (gr) glyphes.position.set(gr.position.x, gr.position.y + 10 * ep, gr.position.z);
        else placer(glyphes, saut.x, saut.y, 10);
        glyphes.scale.setScalar(R);
        const taille = 7 / 27; // taille d'un glyphe par rapport au rayon
        for (let i = 0; i < N; i++) {
          // Les glyphes s'allument un à un pendant la première moitié, puis tous à pleine force.
          const allume = Math.min(1, Math.max(0, (p * 1.9 - i / N) * 5));
          const s = glyphes.children[i];
          s.scale.set(taille * (1 + 0.35 * allume), taille * (1 + 0.35 * allume), 1);
          matsGlyphes[i].opacity = 0.12 + 0.88 * allume * (0.85 + 0.15 * Math.sin(t * 9 + i));
        }
        glyphes.rotation.z = -p * 0.6;
        voilePorte.position.copy(glyphes.position);
        const v = Math.max(0, (p - 0.4) / 0.6);
        voilePorte.scale.set(R * 2.2 * (0.4 + v), R * 2.2 * (0.4 + v), 1);
        voilePorte.material.opacity = 0.15 + 0.75 * v;
      }
    },
    cacher,
    get actif() { return actif; },
    // Préchauffage (rendu3d.js) : montrés le temps de compiler leurs shaders avec la scène.
    prechauffe(oui) { if (!actif) for (const o of tous) o.visible = oui; },
  };
}
