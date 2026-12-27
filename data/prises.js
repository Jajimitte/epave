// Prises : ce qu'une victoire rapporte tout de suite, en plus du butin ramassé (remplace les greffes).
// Quantités à la profondeur 1 ; chaque niveau de profondeur en ajoute PAR_PROFONDEUR (part).
// Vasko au Labo (service « prelevement ») : BONUS_VASKO % d'échantillons en plus sur ces prises.
export const PRISES = {
  essaim: { ferraille: 6, echantillons: 1 },
  nid: { ferraille: 14, echantillons: 4 },
  epave: { ferraille: 16, donnees: 1 },
  boss: { ferraille: 40, echantillons: 8, donnees: 3 },
};
export const PAR_PROFONDEUR = 0.12;
export const BONUS_VASKO = 50;
export const TEXTES_PRISES = {
  essaim: 'Essaim nettoyé : {gain}',
  nid: 'Nid détruit : {gain}',
  epave: 'Épave fouillée de fond en comble : {gain}',
  boss: 'Carcasse du gardien dépecée : {gain}',
  plein: 'Soute pleine : le reste flotte derrière nous.',
};
// Une ancienne partie avait des greffes à bord ou au bocal : chacune devient des échantillons.
export const ECHANTILLONS_PAR_GREFFE = 3;
