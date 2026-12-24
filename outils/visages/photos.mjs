// photos.mjs : photographie les visages dans le studio du jeu -> assets/visages/*.webp
// À lancer depuis la racine du jeu : node outils/visages/photos.mjs [noms...] (tous par défaut)
// kael-poses : planche de 60 poses de 360 x 450 (PLANCHE dans src/heros3d.js) ; <nom> : portrait posé.
import { mkdirSync, writeFileSync } from 'node:fs';
import { demarrerServeur } from '../../tests/serveur.mjs';
import { lancerNavigateur } from '../../tests/navigateur.mjs';

const SORTIE = new URL('../../assets/visages/', import.meta.url);
mkdirSync(SORTIE, { recursive: true });
const PORT = 8771;
await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
const page = await navigateur.newPage();
page.on('pageerror', (e) => console.log('ERREUR', e.message));
await page.goto(`http://localhost:${PORT}/`);
const noms = process.argv.length > 2 ? process.argv.slice(2) : await page.evaluate(async () => (await import('/outils/visages/visages.js')).NOMS);
const ecrire = (nom, url) => { const b = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(new URL(`${nom}.webp`, SORTIE), b); console.log(nom, Math.round(b.length / 1024), 'Ko'); };
for (const nom of noms) {
  const r = await page.evaluate(async (nom) => {
    const V = await import('/outils/visages/visages.js'), { photographier } = await import('/src/studio3d.js');
    const v = await V.chargerVisage(nom);
    const pose = V.tirerVisage(photographier, v, 560, 700, V.POSE_FIXE).toDataURL('image/webp', 0.88);
    if (nom !== 'kael') { v.liberer(); return { pose }; }
    const L = [...V.POSES.calme, ...V.POSES.parle, ...V.POSES.douleur], c = document.createElement('canvas');
    c.width = 3600; c.height = 450 * Math.ceil(L.length / 10); const x = c.getContext('2d');
    L.forEach((p, i) => x.drawImage(V.tirerVisage(photographier, v, 360, 450, p, 1.16), (i % 10) * 360, Math.floor(i / 10) * 450));
    v.liberer();
    return { pose, planche: c.toDataURL('image/webp', 0.72) };
  }, nom);
  ecrire(nom, r.pose);
  if (r.planche) ecrire(`${nom}-poses`, r.planche);
}
await navigateur.close();
process.exit(0);
