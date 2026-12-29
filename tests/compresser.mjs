// Les textures compressées sur la carte (src/compresser.js) : fidèles à l'original, quatre fois plus légères ;
// laissées telles quelles quand il n'y a pas de carte graphique. node tests/compresser.mjs. Une demi-minute.
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const PORT = Number(process.env.EPAVE_PORT) || 8898; await demarrerServeur(PORT); const nav = await lancerNavigateur(), p = await nav.newPage();
let echecs = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.EPAVE?.pret, null, { timeout: 60000 });
const r = await p.evaluate(async () => {
  const THREE = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { creerCompresseur } = await import('./src/compresser.js');
  const rendu = new THREE.WebGLRenderer(), sans = creerCompresseur(THREE, rendu), C = creerCompresseur(THREE, rendu, { force: true }); if (!C) return { absent: true };
  const g = await new GLTFLoader().loadAsync('./assets/modeles/decor/equipement.glb'); let m; g.scene.traverse((o) => { if (o.isMesh && o.material.map?.image.width > 1000) m = o.material; });
  const N = 1024, rt = new THREE.WebGLRenderTarget(N, N), sc = new THREE.Scene(), cam = new THREE.Camera(), u = { t: { value: null } };
  sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position,1.);}', fragmentShader: 'precision highp float;uniform sampler2D t;out vec4 s;void main(){s=texelFetch(t,ivec2(gl_FragCoord.xy)+ivec2(300,700),0);}', uniforms: u })));
  const lire = (t) => { u.t.value = t; rendu.setRenderTarget(rt); rendu.render(sc, cam); const b = new Uint8Array(N * N * 4); rendu.readRenderTargetPixels(rt, 0, 0, N, N, b); rendu.setRenderTarget(null); return b; }, l = {};
  for (const k of ['map', 'roughnessMap', 'normalMap']) { const t = m[k]; t.generateMipmaps = true; const a = lire(t), c = C.texture(t), b = lire(c); let e = 0; for (let i = 0; i < a.length; i++) if (i % 4 < 3) e += (a[i] - b[i]) ** 2; l[k] = { compressee: c !== t, db: Math.round(100 * Math.log10(255 ** 2 / (e / (N * N * 3)))) / 10 }; }
  const petite = new THREE.DataTexture(new Uint8Array(64 * 64 * 4), 64, 64); return { sans: sans === null, l, petite: C.texture(petite) === petite, gain: C.stats.avant / C.stats.apres };
});
if (r.absent) ok(true, 'ce navigateur ne connaît pas ce format : rien à compresser');
else {
  ok(r.sans, 'sans carte graphique, rien n\'est compressé');
  for (const [k, seuil] of [['map', 42], ['roughnessMap', 34], ['normalMap', 40]]) ok(r.l[k].compressee && r.l[k].db > seuil, `${k} : ${r.l[k].db} dB (plus de ${seuil})`);
  ok(r.petite, 'une petite image reste telle quelle'); ok(r.gain > 3.9, `mémoire divisée par ${r.gain.toFixed(1)}`);
}
await nav.close(); process.exit(echecs ? 1 : 0);
