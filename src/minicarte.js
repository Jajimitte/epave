// Minicarte de la console (E2d) : un canvas qui montre, autour du vaisseau (vue locale) ou
// sur toute la galaxie (vue « galaxie »), la couleur de la galaxie, le brouillard (zones déjà
// vues), les points d'intérêt et sorties découverts, les repères du radar et de l'écho, le
// cadre de la vue de la caméra et le vaisseau. Toucher la minicarte envoie le vaisseau au
// point touché (fn designer).
//
// const m = creerMinicarte(canvas, { designer(x, y) }) ;
// m.galaxie(g, brouillard, peinture) ; m.dessiner(etat) avec etat = { x, y, angle,
//   pois: [{ p, etat, visite }], sorties: [{ s, etat }], reperes: [ref], echos: [ref],
//   empreinte: [{ x, y } x 4], zoneMorte, quete: { x, y } | null (E10 : cible d'une quête
//   de crise), faisceau: { x, y } | null (RT : où mener l'épave remorquée) } ; m.basculer() change d'échelle ; m.vue.

import { MINICARTE } from '../data/rendu3d.js';

const COULEURS = {
  epave: '#ffc15e', planete: '#bad7da', marchand: '#9bd994', nid: '#f75344', nidmere: '#fa352a',
  signal: '#fbdaa2', anomalie: '#c1bfc9', sortie: '#9fc4c8', gardien: '#f77f44', source: '#c2b85c',
};

export function creerMinicarte(canvas, { designer }) {
  const ctx = canvas.getContext('2d');
  let g = null, brouillard = null, peinture = null;
  let vue = 'locale';
  let L = 0, H = 0, dpr = 1;
  let echelle = 1, cx = 0, cy = 0; // monde -> minicarte
  const versCarte = (x, y) => [(x - cx) * echelle + L / 2, (y - cy) * echelle + H / 2];

  canvas.addEventListener('pointerup', (e) => {
    if (!g) return;
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    designer((sx - L / 2) / echelle + cx, (sy - H / 2) / echelle + cy);
  });

  function dimensionner() {
    const r = canvas.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    const nL = Math.round(r.width), nH = Math.round(r.height);
    if (nL === L && nH === H && d === dpr) return;
    L = nL; H = nH; dpr = d;
    canvas.width = Math.max(1, Math.round(L * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
  }

  return {
    get vue() { return vue; },
    galaxie(galaxie, b, p) { g = galaxie; brouillard = b; peinture = p; },
    basculer() { vue = vue === 'locale' ? 'galaxie' : 'locale'; return vue; },
    dessiner(e) {
      if (!g) return;
      dimensionner();
      if (!L || !H) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#0a1210';
      ctx.fillRect(0, 0, L, H);
      const rayon = vue === 'locale' ? MINICARTE.rayonLocal : g.rayon * 1.08;
      echelle = Math.min(L, H) / (2 * rayon);
      if (vue === 'locale') { cx = e.x; cy = e.y; } else { cx = 0; cy = 0; }
      // Couleur de la galaxie (version réduite de la peinture).
      if (peinture) {
        const img = peinture.reduits[vue === 'locale' ? 0 : Math.min(2, peinture.reduits.length - 1)];
        const px = img.width / (2 * peinture.etendue);
        const x0 = cx - L / 2 / echelle, y0 = cy - H / 2 / echelle;
        const sx = (x0 + peinture.etendue) * px, sy = (y0 + peinture.etendue) * px;
        const sw = (L / echelle) * px, sh = (H / echelle) * px;
        ctx.globalAlpha = vue === 'locale' ? 0.28 : 0.75; // de près, la teinte reste un fond : les points se lisent
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, L, H);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
      // Zones déjà vues (morceaux de brouillard).
      if (brouillard) {
        const x0 = cx - L / 2 / echelle, y0 = cy - H / 2 / echelle;
        ctx.globalAlpha = 0.55;
        ctx.imageSmoothingEnabled = true;
        for (const b of brouillard.morceaux(x0, y0, x0 + L / echelle, y0 + H / echelle)) {
          const [px, py] = versCarte(b.x, b.y);
          const c = b.cote * echelle;
          ctx.drawImage(b.texture(), px, py, Math.max(1, c), Math.max(1, c));
        }
        ctx.globalAlpha = 1;
      }
      // Quadrillage discret (il défile avec le vaisseau) et portée du scanner.
      const pasG = vue === 'locale' ? 3000 : g.rayon / 3;
      ctx.strokeStyle = 'rgba(155, 217, 148,.09)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = Math.ceil((cx - L / 2 / echelle) / pasG) * pasG; (x - cx) * echelle < L / 2; x += pasG) { const px = Math.round(versCarte(x, 0)[0]) + 0.5; ctx.moveTo(px, 0); ctx.lineTo(px, H); }
      for (let y = Math.ceil((cy - H / 2 / echelle) / pasG) * pasG; (y - cy) * echelle < H / 2; y += pasG) { const py = Math.round(versCarte(0, y)[1]) + 0.5; ctx.moveTo(0, py); ctx.lineTo(L, py); }
      ctx.stroke();
      if (vue === 'locale' && e.rayonScanner) { ctx.fillStyle = 'rgba(155, 217, 148,.1)'; ctx.beginPath(); ctx.arc(...versCarte(e.x, e.y), e.rayonScanner * echelle, 0, Math.PI * 2); ctx.fill(); }
      // Bord de la galaxie (vue galaxie) : cercle discret.
      if (vue === 'galaxie') {
        ctx.strokeStyle = 'rgba(169, 174, 160,.25)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(...versCarte(0, 0), g.rayon * echelle, 0, Math.PI * 2); ctx.stroke();
      }
      // Objets découverts.
      const point = (x, y, couleur, t) => {
        const [px, py] = versCarte(x, y);
        if (px < -4 || py < -4 || px > L + 4 || py > H + 4) return;
        ctx.fillStyle = couleur;
        ctx.fillRect(px - t / 2, py - t / 2, t, t);
      };
      const t = vue === 'locale' ? 6 : 3;
      for (const { p, etat, visite } of e.pois) {
        if (!etat) continue;
        ctx.globalAlpha = visite ? 0.5 : 1;
        point(p.x, p.y, etat === 1 ? '#a7a08b' : COULEURS[p.type], p.type === 'nidmere' || p.type === 'gardien' || p.type === 'source' ? t + 2 : t);
      }
      ctx.globalAlpha = 1;
      for (const { s, etat } of e.sorties) {
        if (!etat) continue;
        const [px, py] = versCarte(s.x, s.y);
        ctx.strokeStyle = COULEURS.sortie;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(px, py, vue === 'locale' ? 5 : 3, 0, Math.PI * 2); ctx.stroke();
      }
      // Repères du radar (vert) et écho des sorties (froid, au bord : direction seulement).
      for (const r of e.reperes) {
        let [px, py] = versCarte(r.x, r.y);
        px = Math.min(L - 3, Math.max(3, px)); py = Math.min(H - 3, Math.max(3, py));
        ctx.strokeStyle = '#9bd994';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px - 3, py - 3, 6, 6);
      }
      for (const r of e.echos) {
        const a = Math.atan2(r.y - e.y, r.x - e.x);
        const [sx, sy] = versCarte(e.x, e.y);
        const d = Math.min(L, H) / 2 - 6;
        const px = sx + Math.cos(a) * d, py = sy + Math.sin(a) * d;
        ctx.strokeStyle = '#c1bfc9';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(px, py, 4, a + Math.PI / 2, a - Math.PI / 2, true); ctx.stroke();
      }
      // RT : faisceau de la base qui attend l'épave remorquée (cercle ambre, au bord s'il est loin).
      if (e.faisceau) {
        let [px, py] = versCarte(e.faisceau.x, e.faisceau.y);
        px = Math.min(L - 7, Math.max(7, px)); py = Math.min(H - 7, Math.max(7, py));
        ctx.strokeStyle = '#fbdaa2';
        ctx.fillStyle = 'rgba(251, 218, 162,.4)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // E10 : cible d'une quête de crise (losange rouge cerclé ; au bord si elle est hors champ).
      if (e.quete) {
        let [px, py] = versCarte(e.quete.x, e.quete.y);
        const dehors = px < 6 || py < 6 || px > L - 6 || py > H - 6;
        px = Math.min(L - 7, Math.max(7, px)); py = Math.min(H - 7, Math.max(7, py));
        ctx.strokeStyle = '#f7624f';
        ctx.fillStyle = 'rgba(217, 77, 63,.35)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, py - 6); ctx.lineTo(px + 6, py); ctx.lineTo(px, py + 6); ctx.lineTo(px - 6, py); ctx.closePath();
        ctx.fill(); ctx.stroke();
        if (!dehors) { ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.stroke(); }
      }
      // Ennemis : en rouge, ceux qui attaquent ou que le scanner voit.
      if (e.ennemis) {
        const vu2 = (e.rayonScanner || 0) ** 2;
        for (const n of e.ennemis) if (n.etat === 'agressif' || (n.x - e.x) ** 2 + (n.y - e.y) ** 2 < vu2) point(n.x, n.y, '#ff4a35', n.type === 'sentinelle' ? 5 : 3.5);
      }
      // Cadre de la vue (trapèze au sol) et vaisseau.
      if (e.empreinte) {
        ctx.strokeStyle = 'rgba(255, 255, 255,.85)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        e.empreinte.forEach((c, k) => { const [px, py] = versCarte(c.x, c.y); if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
        ctx.closePath(); ctx.stroke();
      }
      const [vx, vy] = versCarte(e.x, e.y);
      ctx.save();
      ctx.translate(vx, vy); ctx.rotate(e.angle);
      ctx.fillStyle = '#9bd994';
      ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -4); ctx.lineTo(-2, 0); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
      // Dans la zone morte (vue locale) : direction de la galaxie.
      if (e.zoneMorte && vue === 'locale') {
        const a = Math.atan2(-e.y, -e.x);
        const d = Math.min(L, H) / 2 - 8;
        ctx.fillStyle = '#f4b761';
        ctx.save(); ctx.translate(L / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    },
  };
}
