// Numéro de version de sauvegarde actuel, lu dans src/sauvegarde.js (les essais des étapes
// précédentes le comparent à la sauvegarde écrite : il change avec chaque migration).
import { readFileSync } from 'node:fs';

export const VERSION_SAUVEGARDE = Number(/VERSION_SAUVEGARDE = (\d+)/.exec(readFileSync(new URL('../src/sauvegarde.js', import.meta.url), 'utf8'))[1]);
