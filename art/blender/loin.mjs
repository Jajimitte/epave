// Ajoute à un équipage (.glb déjà passé par alleger.py) la version de loin de chaque pièce : <pièce>~, mêmes sommets,
// bien moins de triangles. Le jeu la montre à distance et s'en sert pour les ombres (src/visiereMonde.js, personne).
//   npm i meshoptimizer (hors du dépôt) ; MESHOPT=<dossier node_modules/meshoptimizer> node loin.mjs fichier.glb...
import { readFileSync, writeFileSync } from 'node:fs';
const { MeshoptSimplifier: M } = await import(`${process.env.MESHOPT}/meshopt_simplifier.js`); await M.ready;
const T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
for (const f of process.argv.slice(2)) {
  const b = readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)); let bin = b.subarray(28 + n, 28 + n + b.readUInt32LE(20 + n));
  if (j.nodes.some((x) => x.name?.endsWith('~'))) { console.log(f, 'a déjà ses versions de loin'); continue; }
  const lire = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], C = T[a.componentType], k = N[a.type], pas = v.byteStride || C.BYTES_PER_ELEMENT * k, o = (v.byteOffset || 0) + (a.byteOffset || 0), r = new Float64Array(a.count * k), dv = new DataView(bin.buffer, bin.byteOffset);
    const g = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType]; for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) r[q * k + c] = dv[g](o + q * pas + c * C.BYTES_PER_ELEMENT, true); return r; };
  const plus = [], vues = []; let total = 0, apres = 0, taille = bin.length;
  for (const nd of j.nodes.slice()) {
    if (nd.mesh === undefined) continue;
    const me = j.meshes[nd.mesh], prim = me.primitives.map((p) => {
      const I = Uint32Array.from(lire(p.indices)), P = Float32Array.from(lire(p.attributes.POSITION)), nom = j.materials[p.material].name; let R;
      if (nom.startsWith('poil_')) { // les mèches : un ruban sur deux pas, dans la longueur ; un sommet sur deux saute
        const [r] = M.simplifySloppy(I, P, 3, null, Math.floor(I.length * 0.34 / 3) * 3, 0.02); R = r;
      } else {
        // Les coutures de la planche empêchent de simplifier : on soude par position, puis on reprend un des sommets d'origine.
        const vu = new Map(), rep = new Uint32Array(P.length / 3); for (let i = 0; i < rep.length; i++) { const k = `${P[i * 3]},${P[i * 3 + 1]},${P[i * 3 + 2]}`; if (!vu.has(k)) vu.set(k, i); rep[i] = vu.get(k); }
        const [r, e] = M.simplify(I, P, 3, Math.floor(I.length * (me.name.startsWith('et_') ? 0.3 : 0.16) / 3) * 3, 0.012, ['Prune']); R = r; if (process.env.DIRE) console.log(me.name, nom, vu.size, rep.length, e);
      }
      total += I.length / 3; apres += R.length / 3;
      const q = p.attributes.POSITION, count = j.accessors[q].count, D = count < 65536 ? Uint16Array.from(R) : Uint32Array.from(R), d = Buffer.from(D.buffer);
      while (taille % 4) { vues.push(Buffer.alloc(1)); taille++; } j.bufferViews.push({ buffer: 0, byteOffset: taille, byteLength: d.length, target: 34963 }); vues.push(d); taille += d.length;
      j.accessors.push({ bufferView: j.bufferViews.length - 1, componentType: count < 65536 ? 5123 : 5125, count: R.length, type: 'SCALAR' }); return { ...p, indices: j.accessors.length - 1 };
    });
    j.meshes.push({ name: `${me.name}~`, primitives: prim }); plus.push({ ...nd, name: `${nd.name}~`, mesh: j.meshes.length - 1 });
  }
  for (const x of plus) { j.nodes.push(x); j.scenes[0].nodes.push(j.nodes.length - 1); }
  while (taille % 4) { vues.push(Buffer.alloc(1)); taille++; } bin = Buffer.concat([bin, ...vues]); j.buffers[0].byteLength = bin.length;
  let t = Buffer.from(JSON.stringify(j)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 32)]); const h = Buffer.alloc(20), h2 = Buffer.alloc(8);
  h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + t.length + bin.length, 8); h.writeUInt32LE(t.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(bin.length, 0); h2.writeUInt32LE(0x004e4942, 4);
  writeFileSync(f, Buffer.concat([h, t, h2, bin])); console.log(f.split('/').pop(), `${total} triangles, ${apres} de loin (${Math.round(apres / total * 100)} %)`);
}
