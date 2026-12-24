// photos.mjs : photographie les objets des commandes -> assets/commandes/<id>.webp
// Depuis la racine du jeu : node outils/icones/photos.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { demarrerServeur } from '../../tests/serveur.mjs';
import { lancerNavigateur } from '../../tests/navigateur.mjs';

const SORTIE = new URL('../../assets/commandes/', import.meta.url);
mkdirSync(SORTIE, { recursive: true });
await demarrerServeur(8772);
const navigateur = await lancerNavigateur(), page = await navigateur.newPage();
page.on('pageerror', (e) => console.log('ERREUR', e.message));
await page.goto('http://localhost:8772/');
const r = await page.evaluate(async () => { const C = await import('/outils/icones/commandes.js'); return C.IDS.map((id) => [id, C.icone(id)]); });
for (const [id, u] of r) { const b = Buffer.from(u.split(',')[1], 'base64'); writeFileSync(new URL(`${id}.webp`, SORTIE), b); console.log(id, b.length); }
await navigateur.close();
process.exit(0);
