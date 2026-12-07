// Héros (contrat commun de la vague 2, propriétaire E8 ; version minimale créée par E5 pour
// l'abordage, à remplacer par celle d'E8 à la fusion).
//
// statsHeros(partie) -> { pvMax, degats, defense, porteeLampe, batteries, vitesse } :
//   pvMax : points de vie ; degats : dégâts d'un tir de son arme ; defense : 0 et plus (les
//   dégâts reçus sont multipliés par 50 / (50 + defense)) ; porteeLampe : multiplicateur de la
//   portée de la lumière (1 = normale) ; batteries : secondes d'autonomie de la lampe ;
//   vitesse : multiplicateur de la vitesse de marche (1 = normale).
// Ici, sans équipement : les valeurs de base, un peu plus de vie et de dégâts par niveau.

export function statsHeros(partie) {
  const niveau = Math.max(1, Math.floor(Number(partie?.heros?.niveau) || 1));
  return {
    pvMax: 100 + (niveau - 1) * 10,
    degats: 11 + (niveau - 1) * 1.5,
    defense: 0,
    porteeLampe: 1,
    batteries: 200,
    vitesse: 1,
  };
}
