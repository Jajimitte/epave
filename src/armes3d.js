// Rendu des roquettes et de l'arc électrique (0.22), appelé par combat3d.js à chaque image.
// - Roquettes : petits missiles de tôle à ogive rouille, flamme de moteur (lueurs) et panache de
//   fumée grise qui reste derrière eux (effets3d.js, panache) ; ils explosent en feu.
// - Arc : ligne brisée qui se retord vingt-cinq fois par seconde, cœur blanc et gaine ambrée,
//   avec quelques branches qui se perdent ; un éclair sur chaque cible touchée.
// Performance : deux maillages instanciés (un appel de dessin chacun, cachés au repos), rien de
// créé à chaque image.
//
// const a3 = creerArmes3D(I, { lueur, eclair, gerbe, alea }) ; I : rendu.interne ;
// a3.dessiner(missiles, bouche, dt, t) (bouche : Vector3 de la tourelle, repère de la caméra),
// a3.decharge(points, n), a3.eclater(x, y), a3.effacer(), a3.traits (segments d'arc dessinés).

const MAX_MISSILES = 24, SEGMENTS = 9, MAX_TRAITS = 110, DUREE_ARC = 0.32;

export function creerArmes3D(I, { lueur, eclair, gerbe, alea }) {
  const { THREE, scene, camMonde } = I;

  // Missile : corps, ogive et quatre ailettes, couché le long de x (longueur 1 environ).
  function geoMissile() {
    const teinter = (g, r, v, b) => {
      const n = g.attributes.position.count, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = v; c[i * 3 + 2] = b; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      return g;
    };
    const p = [];
    const corps = new THREE.CylinderGeometry(0.1, 0.1, 0.66, 8); corps.rotateZ(-Math.PI / 2); p.push(teinter(corps, 0.5, 0.48, 0.44));
    const bague = new THREE.CylinderGeometry(0.112, 0.112, 0.07, 8); bague.rotateZ(-Math.PI / 2); bague.translate(0.2, 0, 0); p.push(teinter(bague, 0.12, 0.11, 0.1));
    const ogive = new THREE.ConeGeometry(0.1, 0.26, 8); ogive.rotateZ(-Math.PI / 2); ogive.translate(0.46, 0, 0); p.push(teinter(ogive, 0.6, 0.2, 0.07));
    for (let k = 0; k < 4; k++) { const a = new THREE.BoxGeometry(0.2, 0.17, 0.018); a.translate(-0.27, 0.15, 0); a.rotateX(Math.PI / 4 + (k * Math.PI) / 2); p.push(teinter(a, 0.3, 0.28, 0.26)); }
    const g = I.fusion(p, false);
    for (const x of p) x.dispose();
    return g;
  }
  const corps = new THREE.InstancedMesh(geoMissile(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.55 }), MAX_MISSILES);
  const traits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), MAX_TRAITS);
  traits.setColorAt(0, new THREE.Color(1, 1, 1));
  traits.instanceColor.setUsage(THREE.DynamicDrawUsage);
  traits.renderOrder = 43;
  for (const m of [corps, traits]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); }

  const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), pos = new THREE.Vector3(), ech = new THREE.Vector3(), col = new THREE.Color();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), dir = new THREE.Vector3(), axeX = new THREE.Vector3(1, 0, 0);

  // --- Arc : la forme est retirée au hasard à intervalles courts, gardée entre deux ---------
  const arc = { age: 1, n: 0, points: Array.from({ length: 8 }, () => ({ x: 0, y: 0, h: 0 })), ecarts: new Float32Array(8 * SEGMENTS * 2), branches: new Float32Array(8 * 4), tForme: 0 };
  function retordre() {
    for (let i = 0; i < arc.ecarts.length; i++) arc.ecarts[i] = alea() * 2 - 1;
    for (let i = 0; i < arc.branches.length; i++) arc.branches[i] = alea();
  }
  let nTraits = 0;
  function trait(ax, ah, ay, bx, bh, by, ep, r, g, b) {
    if (nTraits >= MAX_TRAITS) return;
    A.set(ax, ah, ay); B.set(bx, bh, by);
    dir.subVectors(B, A);
    const l = dir.length();
    if (l < 0.01) return;
    quat.setFromUnitVectors(axeX, dir.divideScalar(l));
    pos.addVectors(A, B).multiplyScalar(0.5);
    ech.set(l * 1.04, ep, ep);
    traits.setMatrixAt(nTraits, mat4.compose(pos, quat, ech));
    traits.setColorAt(nTraits, col.setRGB(r, g, b));
    nTraits++;
  }
  function dessinerArc(bouche, dt) {
    nTraits = 0;
    if (arc.age < 1) {
      arc.age += dt / DUREE_ARC;
      arc.tForme -= dt;
      if (arc.tForme <= 0) { arc.tForme = 0.04; retordre(); }
    }
    if (arc.age < 1) {
      const f = (1 - arc.age) ** 0.7, z = I.zoom;
      for (let k = 0; k + 1 < arc.n; k++) {
        const p = arc.points[k], q = arc.points[k + 1];
        const ax = k ? p.x - camMonde.x : bouche.x, ay = k ? p.y - camMonde.y : bouche.z, ah = k ? p.h : bouche.y;
        const bx = q.x - camMonde.x, by = q.y - camMonde.y;
        const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l, amp = Math.min(34, l * 0.11);
        const force = f * 0.8 ** k;
        let x0 = ax, y0 = ay, h0 = ah;
        for (let s = 1; s <= SEGMENTS; s++) {
          const u = s / SEGMENTS, fuseau = Math.sin(u * Math.PI) * amp, e = (k * SEGMENTS + s - 1) * 2;
          const x = ax + (bx - ax) * u + nx * arc.ecarts[e] * fuseau, y = ay + (by - ay) * u + ny * arc.ecarts[e] * fuseau, h = ah + (q.h - ah) * u + arc.ecarts[e + 1] * fuseau * 0.5;
          trait(x0, h0, y0, x, h, y, 5.5 / z, 1.1 * force, 0.62 * force, 0.26 * force);
          trait(x0, h0, y0, x, h, y, 1.5 / z, 4.2 * force, 3.7 * force, 2.9 * force);
          // Deux branches par saut, courtes et maigres.
          for (let b = 0; b < 2; b++) {
            const g = arc.branches[k * 4 + b * 2];
            if (Math.floor(g * (SEGMENTS - 2)) + 1 !== s) continue;
            const sens = (arc.branches[k * 4 + b * 2 + 1] - 0.5) * 2, L = 26 + 40 * Math.abs(sens);
            trait(x, h, y, x + ((bx - ax) / l) * L * 0.6 + nx * L * sens, h + 4, y + ((by - ay) / l) * L * 0.6 + ny * L * sens, 1.1 / z, 2 * force, 1.5 * force, 0.9 * force);
          }
          x0 = x; y0 = y; h0 = h;
        }
        lueur(q.x, q.y, q.h + 3, 58 * (0.7 + 0.3 * f), 2.4 * force, 1.7 * force, 0.9 * force);
      }
      lueur(bouche.x + camMonde.x, bouche.z + camMonde.y, bouche.y, 26 * f, 3 * f, 2.3 * f, 1.4 * f);
    }
    traits.count = nTraits;
    traits.visible = nTraits > 0;
    if (nTraits) { traits.instanceMatrix.needsUpdate = true; traits.instanceColor.needsUpdate = true; }
  }

  function dessinerMissiles(missiles, dt, t) {
    let n = 0;
    const k = 34 * Math.max(0.8, I.echelle);
    for (const m of missiles) {
      if (!m.actif || n >= MAX_MISSILES) continue;
      eul.set(m.age * 7, -m.angle, 0);
      quat.setFromEuler(eul);
      pos.set(m.x - camMonde.x, m.h, m.y - camMonde.y);
      ech.setScalar(k);
      corps.setMatrixAt(n++, mat4.compose(pos, quat, ech));
      // Flamme, puis panache : une bouffée tous les 26 unités parcourues, quelle que soit la cadence.
      const ca = Math.cos(m.angle), sa = Math.sin(m.angle), v = 0.8 + 0.25 * Math.sin(t * 60 + m.x);
      lueur(m.x - ca * k * 0.52, m.y - sa * k * 0.52, m.h, k * 0.85 * v, 3.4, 1.7, 0.6);
      lueur(m.x - ca * k * 0.85, m.y - sa * k * 0.85, m.h, k * 1.3 * v, 1.3, 0.42, 0.1);
      m.trace = (m.age < 0.03 ? 0 : m.trace || 0) + (m.vit || 0) * dt;
      while (m.trace > 26) { m.trace -= 26; I.effets?.panache(m.x - ca * (k * 0.6 + m.trace), m.y - sa * (k * 0.6 + m.trace), m.h, k * 0.3, k * 1.1); }
    }
    corps.count = n;
    corps.visible = n > 0;
    if (n) corps.instanceMatrix.needsUpdate = true;
  }

  return {
    get traits() { return nTraits; },
    dessiner(missiles, bouche, dt, t) { dessinerMissiles(missiles, dt, t); dessinerArc(bouche, dt); },
    decharge(points, n) {
      arc.n = Math.min(n, arc.points.length);
      for (let i = 0; i < arc.n; i++) { const p = arc.points[i], q = points[i]; p.x = q.x; p.y = q.y; p.h = q.h; if (i) gerbe(q.x, q.y, q.h, 5, 170, 0.35, 3, 2.3, 1.2); }
      arc.age = 0; arc.tForme = 0;
    },
    depart(m) { eclair(m.x, m.y, m.h, 34, 0.12, 2.6, 1.3, 0.5); },
    eclater(x, y) {
      I.effets?.explosion(x, y, 10, 74, 'roquette');
      gerbe(x, y, 10, 9, 260, 0.45, 3, 1.4, 0.45);
      eclair(x, y, 12, 95, 0.2, 3, 1.5, 0.6);
    },
    effacer() { arc.age = 1; corps.count = 0; traits.count = 0; corps.visible = traits.visible = false; },
  };
}
