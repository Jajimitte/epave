// La soute et les machines du vaisseau : ce qui bouge et ce qui se lit.
// const u = creerSoute(A, scene, monde, carre) ;
// u.manifeste({ lignes: [[nom, n]], total, place }) : l'écran de cale (place : la jauge, si la cale a une limite), redessiné seulement quand le compte change ;
// u.image(regime, courant) : les aiguilles du moteur ; le palan et les sangles suivent les balanciers du carré.
import { SOUTE as D } from '../data/cockpit.js';

export function creerSoute(A, scene, monde, carre) {
  const { THREE, X } = A, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), G = new THREE.Group(); G.userData.garde = true; scene.add(G);
  const metal = new THREE.MeshStandardMaterial({ color: 0x2c302b, roughness: 0.5, metalness: 0.75 }), jaune = new THREE.MeshStandardMaterial({ color: 0x4a300f, roughness: 0.95, metalness: 0 }), toile = new THREE.MeshStandardMaterial({ color: 0x4a3a22, roughness: 0.95, side: THREE.DoubleSide });
  // Plusieurs formes, une seule matière, un seul objet : chaque dessin compte.
  const souder = (l, m, ou = G) => { const o = new THREE.Mesh(X.mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g))), m); o.castShadow = o.receiveShadow = true; ou.add(o); return o; };
  const bte = (l, h, p, x, y, z) => new THREE.BoxGeometry(l, h, p).translate(x, y, z);
  scene.updateMatrixWorld(true); const ray = new THREE.Raycaster(), touche = (o, d, defaut) => { ray.set(o, d); ray.far = 5; const h = ray.intersectObject(monde.world, true).find((q) => q.object.visible); return h ? h.distance : defaut; };

  // --- L'écran de cale, au fond de la soute.
  const c = document.createElement('canvas'); c.width = 640; c.height = 384; const x = c.getContext('2d'), tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const zf = 11.5 + touche(V(-4, 1.72, 11.5), V(0, 0, 1), 2.2), ecran = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.624), new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 0.75, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 1.1, envMapIntensity: 0.25 }));
  ecran.position.set(-4, 1.72, zf - 0.112); ecran.rotation.y = Math.PI; G.add(ecran);
  souder([bte(1.16, 0.06, 0.12, -4, 2.06, zf - 0.07), bte(1.16, 0.06, 0.12, -4, 1.38, zf - 0.07), bte(0.06, 0.74, 0.12, -4.55, 1.72, zf - 0.07), bte(0.06, 0.74, 0.12, -3.45, 1.72, zf - 0.07), bte(1.1, 0.66, 0.06, -4, 1.72, zf - 0.05), bte(0.05, 0.6, 0.05, -4.2, 2.36, zf - 0.05), bte(0.05, 0.6, 0.05, -3.8, 2.36, zf - 0.05)], metal);
  let vu = null;
  function manifeste({ lignes = [], total = 0, place = 0 } = {}) {
    const cle = JSON.stringify([lignes, total, place]); if (cle === vu) return; vu = cle;
    const f = (n) => `600 ${n}px "Barlow Semi Condensed",sans-serif`; x.fillStyle = '#0b0703'; x.fillRect(0, 0, 640, 384); x.textBaseline = 'middle';
    x.fillStyle = '#ffb45a'; x.font = f(58); x.fillText(D.titre, 30, 48); x.textAlign = 'right'; x.font = f(52); x.fillText(place ? `${total} / ${place}` : `${total}`, 610, 48); x.textAlign = 'left';
    x.fillStyle = 'rgba(255,170,80,.25)'; x.fillRect(30, 88, 580, place ? 18 : 3); const k = place ? Math.min(1, total / place) : 0; x.fillStyle = k > 0.92 ? '#ff6a48' : '#ffb45a'; x.fillRect(30, 88, 580 * k, 18);
    const l = lignes.filter(([, n]) => n > 0).slice(0, 4); x.font = f(48);
    if (!l.length) { x.fillStyle = 'rgba(255,190,110,.6)'; x.fillText(D.vide, 30, 160); }
    l.forEach(([nom, n], i) => { const y = 150 + i * 62; x.fillStyle = '#ffe0ae'; x.fillText(nom, 30, y); x.textAlign = 'right'; x.fillText(String(n), 610, y); x.textAlign = 'left'; x.fillStyle = 'rgba(255,170,80,.16)'; x.fillRect(30, y + 30, 580, 2); });
    x.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < 384; y += 4) x.fillRect(0, y, 640, 1.5); tx.needsUpdate = true;
  }
  document.fonts?.load?.('600 36px "Barlow Semi Condensed"').then(() => { const [lignes, total, place] = JSON.parse(vu); vu = null; manifeste({ lignes, total, place }); }).catch(() => {});
  manifeste();

  // --- Le palan, sur son rail au plafond : sa chaîne et son crochet partent dans les virages.
  const yp = 1.6 + touche(V(-4, 1.6, 9.6), V(0, 1, 0), 1.2) - 0.02; souder([bte(0.1, 0.1, 3.6, -4, yp - 0.06, 10.2), bte(0.02, 0.05, 3.6, -4, yp - 0.13, 10.2), bte(0.3, 0.13, 0.34, -4, yp - 0.2, 9.3)], metal);
  { const g = new THREE.Group(), m = []; for (let i = 0; i < 15; i++) m.push(new THREE.TorusGeometry(0.02, 0.0055, 5, 10).scale(0.72, 1.25, 1).rotateY((i % 2) * Math.PI / 2).translate(0, -0.03 - i * 0.04, 0)); souder(m, metal, g);
    souder([new THREE.CylinderGeometry(0.075, 0.075, 0.07, 20).rotateZ(Math.PI / 2).translate(0, -0.68, 0), bte(0.05, 0.1, 0.045, 0, -0.76, 0), new THREE.TorusGeometry(0.06, 0.016, 8, 18, Math.PI * 1.45).rotateZ(-Math.PI * 0.95).translate(0, -0.86, 0)], jaune, g); carre.pendre(g, -4, yp - 0.27, 9.3, 0.8, 0.3); }
  // Quatre sangles, le long du mur.
  const xm = -4 - touche(V(-4, 2.1, 9), V(-1, 0, 0), 1.7);
  [8.35, 8.6, 9.3, 9.55].forEach((z, i) => { const g = new THREE.Group(), l = 0.62 + (i % 3) * 0.12; souder([new THREE.PlaneGeometry(0.045, l).rotateY(Math.PI / 2).translate(0, -l / 2, 0)], toile, g); souder([bte(0.014, 0.05, 0.075, 0, -l - 0.02, 0)], metal, g); carre.pendre(g, xm + 0.16, 2.12, z, l, 0.7); });
  souder([bte(0.05, 0.05, 1.6, xm + 0.14, 2.14, 8.95), bte(0.16, 0.04, 0.04, xm + 0.07, 2.14, 8.25), bte(0.16, 0.04, 0.04, xm + 0.07, 2.14, 9.65)], metal);

  // --- Trois cadrans sur la tôle du moteur : tours, chaleur, pression.
  const mo = monde.HOT.find((h) => h.id === 'v3').o.position, zc = mo.z - 2 + touche(V(mo.x, 1.72, mo.z - 2), V(0, 0, 1), 1.14), aiguilles = [];
  const cad = document.createElement('canvas'); cad.width = cad.height = 256; { const q = cad.getContext('2d'); q.fillStyle = '#e2d6b8'; q.beginPath(); q.arc(128, 128, 128, 0, 7); q.fill(); q.strokeStyle = '#a5331c'; q.lineWidth = 16; q.beginPath(); q.arc(128, 128, 100, -0.35, 0.79); q.stroke(); q.strokeStyle = '#1d1812'; for (let i = 0; i <= 20; i++) { const a = 2.356 + i / 20 * 4.712, r = i % 5 ? 96 : 84; q.lineWidth = i % 5 ? 3 : 7; q.beginPath(); q.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); q.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); q.stroke(); } }
  const tc = new THREE.CanvasTexture(cad); tc.colorSpace = THREE.SRGBColorSpace; tc.anisotropy = 8; const face = new THREE.MeshStandardMaterial({ map: tc, color: 0x6e6554, roughness: 0.6, emissive: 0xffc890, emissiveMap: tc, emissiveIntensity: 0.1, envMapIntensity: 0.3 }), noir = new THREE.MeshStandardMaterial({ color: 0x140f0a, roughness: 0.6 }), disques = [], bords = [], R = 0.085;
  [[-0.1, 1.86], [0.1, 1.86], [0, 1.67]].forEach(([dx, y], i) => { const px = mo.x + dx, z = zc - 0.03; disques.push(new THREE.CircleGeometry(R, 28).rotateY(Math.PI).translate(px, y, z)); bords.push(new THREE.TorusGeometry(R + 0.004, 0.011, 8, 28).translate(px, y, z), new THREE.CylinderGeometry(R, R, 0.03, 20, 1, true).rotateX(Math.PI / 2).translate(px, y, z + 0.015));
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.007, R * 0.95, 0.003).translate(0, R * 0.36, 0), noir); o.position.set(px, y, z - 0.006); G.add(o); aiguilles.push({ o, v: 0, a: 0, i }); });
  souder(disques, face).castShadow = false; souder(bords, metal);

  return {
    manifeste, get ecrit() { return vu; }, get regime() { return aiguilles[0].a; },
    image(dt, t, regime, courant) {
      ecran.material.emissiveIntensity = 1.1 * courant; face.emissiveIntensity = 0.1 * courant;
      for (const n of aiguilles) { const but = [regime * 0.82, 0.18 + regime * 0.5, 0.34 + regime * 0.36][n.i] + Math.sin(t * (17 + n.i * 6)) * 0.012 * regime, k = [70, 6, 26][n.i], d = Math.min(dt, 0.05); n.v += ((but - n.a) * k - n.v * Math.sqrt(k) * 1.1) * d; n.a += n.v * d; n.o.rotation.z = -(-2.356 + n.a * 4.712) * -1; }
    },
  };
}
