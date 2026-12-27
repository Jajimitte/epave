// Prises (data/prises.js) : la récompense immédiate d'un essaim vaincu, d'un nid détruit, d'une
// épave fouillée ou d'un gardien abattu. Logique pure : quantites(origine, profondeur, vasko).
// ex.prises : graines des épaves fouillées déjà payées (gardées dans la sauvegarde).
import { PRISES, PAR_PROFONDEUR, BONUS_VASKO } from '../data/prises.js';

export function quantites(origine, profondeur = 1, vasko = false) {
  const k = 1 + PAR_PROFONDEUR * Math.max(0, profondeur - 1), r = {};
  for (const [id, q] of Object.entries(PRISES[origine] || {})) r[id] = Math.max(1, Math.round(q * k * (vasko && id === 'echantillons' ? 1 + BONUS_VASKO / 100 : 1)));
  return r;
}
// Épaves fouillées (ex.epaves[graine].f) pas encore payées.
export const epavesDues = (ex) => Object.entries(ex?.epaves || {}).filter(([k, v]) => v?.f && !(ex.prises || []).includes(k)).map(([k]) => k);
export function validerPrises(x) {
  const l = Array.isArray(x?.prises) ? x.prises : x?.greffesEtat?.epaves;
  return { prises: Array.isArray(l) ? [...new Set(l.map(String).filter((s) => /^\d+$/.test(s)))].slice(-400) : [] };
}
