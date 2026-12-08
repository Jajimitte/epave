// Phrases du journal de la Baie d'expédition (E7b). Textes provisoires, en attendant
// l'histoire : courts, sombres, à remplacer librement.
// Repères : {nom} prénom, {e} « e » au féminin, {il} / {Il} elle ou il, {p} profondeur,
// {objet} objet confié. Le butin s'affiche à côté de la phrase (pastilles), pas dedans.
// Chaque sortie tire ses phrases sans répétition dans chaque catégorie (graine de la sortie).

export const JOURNAL_BAIE = {
  depart: [
    '{nom} quitte le quai. La porte de la Baie se referme sur le bruit des pinces.',
    "Navette larguée. {nom} coupe les feux de position dès qu'{il} a passé la lanterne.",
    "{nom} vérifie deux fois son scaphandre, puis s'éloigne du Phare sans se retourner.",
    'Départ. Dans la radio, la respiration de {nom}, régulière, puis le grésillement.',
    "La navette de {nom} s'arrache au quai et file vers la profondeur {p}.",
    '{nom} grave la date sur la cloison de la navette, comme avant chaque sortie.',
  ],
  calme: [
    "Rien. Des heures de rien. {nom} compte les étoiles mortes pour ne pas s'endormir.",
    'Le silence radio dure. {nom} chantonne quelque chose que personne ne connaît plus.',
    "Un champ de débris très lent. {nom} le traverse au pas, moteurs presque coupés.",
    '{nom} mange une ration froide en regardant Arkhal rapetisser sur l’écran arrière.',
    "Une épave déjà vidée par d'autres. Des marques de griffes, ou d'outils. {nom} ne s'attarde pas.",
    "Le scanner s'affole puis se tait. Un écho, rien de plus. {nom} note l'heure.",
    "{nom} dérive un moment, moteur éteint, pour économiser. On n'entend que la coque qui craque.",
    "Une balise de détresse muette, vieille de plusieurs générations. {nom} la laisse où elle est.",
    "Calme plat. {nom} recoud un gant percé à la lumière du tableau de bord.",
    "La navette frôle une coque immense, sombre, sans un seul hublot éclairé.",
  ],
  ferraille: [
    '{nom} découpe un panneau de coque encore sain et le hisse dans la soute.',
    "Une carcasse de cargo. {nom} en arrache des poutrelles, des rivets, tout ce qui se revend.",
    "Des conteneurs éventrés flottent en grappe. {nom} récupère ce qui n'a pas fondu.",
    'Le grappin accroche une tourelle arrachée. Bon métal, à peine piqué.',
    "{nom} démonte un sas entier, boulon par boulon. Ça prend du temps. Ça vaut le coup.",
    "Une station de pesée abandonnée. {nom} en ramène les plaques de blindage.",
  ],
  minerai: [
    "Un astéroïde fendu laisse voir une veine claire. {nom} creuse à la main.",
    "{nom} remplit des sacs de roche brute arrachée à un éboulis en orbite.",
    "Des blocs de minerai dérivent autour d'une ancienne foreuse. Il suffit de les cueillir.",
    "La roche chante sous la foreuse. {nom} prend tout ce que la navette peut porter.",
    "{nom} suit une poussière brillante jusqu'à sa source : un rocher criblé de métal.",
  ],
  echantillons: [
    "Des filaments rosâtres collés à une coque. {nom} en prélève sans les regarder trop longtemps.",
    "{nom} remplit des tubes de quelque chose qui bouge encore un peu.",
    "Une poche organique accrochée à une épave. {nom} la perce, recueille, referme vite.",
    "Des spores en suspension dans une soute. {nom} en capture assez pour le Labo.",
    "Une membrane translucide tend une coursive. {nom} en découpe un morceau, qui se rétracte.",
  ],
  donnees: [
    "Une boîte noire intacte. {nom} la débranche avec des gestes de chirurgien.",
    "{nom} copie la mémoire d'un ordinateur de bord avant que la batterie ne lâche.",
    "Des fichiers de navigation chiffrés, encore lisibles. {nom} les emporte tous.",
    "Une console s'allume à son approche et récite des coordonnées. {nom} enregistre.",
    "{nom} trouve des disques de journal empilés dans une cabine. Personne ne les a lus.",
  ],
  danger: [
    "Quelque chose remue dans la soute d'une épave. {nom} attend, lampe éteinte, que ça passe.",
    "Un essaim de Rejetons passe à portée. {nom} se colle à une coque et retient son souffle.",
    "Une Sentinelle s'éveille et balaie la zone. {nom} recule, très lentement.",
    "Des coups contre la coque de la navette. Trois. Puis plus rien.",
    "{nom} entend sa propre voix dans la radio, avec quelques secondes d'avance. {Il} coupe tout.",
    "Une gravité anormale tire la navette vers un amas sombre. {nom} pousse les moteurs à fond.",
    "Des yeux rouges, beaucoup, au fond d'une coursive. {nom} renonce à cette épave.",
    "Une alarme ancienne se déclenche à son passage. {nom} s'éloigne avant de savoir ce qu'elle annonce.",
  ],
  blessure: [
    "Une plaque de coque cède sous son poids. {nom} se relève avec le bras ouvert jusqu'à l'os.",
    "Un Rejeton surgit d'un conduit. {nom} le repousse, mais pas avant la morsure.",
    "Décompression brutale dans un sas. {nom} s'en sort, les poumons en feu.",
    "Un tir de Sentinelle frôle {nom}. Le scaphandre tient. Pas la jambe en dessous.",
    "{nom} reste coincé{e} sous une poutre de longues minutes. Il faut forcer pour se dégager.",
    "Une brûlure chimique traverse le gant. {nom} serre les dents et continue.",
  ],
  blessureSoignee: [
    "Une plaque cède, {nom} se taille la jambe sur le rebord. Le stimpak fait son effet en quelques secondes.",
    "Une morsure, profonde. {nom} s'enfonce le stimpak dans la cuisse et repart en boitant à peine.",
    "Choc violent contre une cloison. {nom} se pique au stimpak avant que la douleur ne gagne.",
  ],
  batterie: [
    "La lampe faiblit au fond d'une soute. {nom} branche la batterie confiée : la lumière revient, blanche.",
    "Grâce à la batterie de rechange, {nom} garde la lampe allumée là où il aurait fallu rebrousser chemin.",
    "{nom} change de batterie en plein noir, à tâtons. Quand la lumière revient, ce qui approchait s'est figé.",
  ],
  kit: [
    "Un éclat perce la navette. {nom} colmate avec le kit et continue sa route.",
    "{nom} répare un propulseur avec le kit de réparation. Assez pour aller un peu plus loin.",
    "Le kit tient la coque fermée. {nom} en profite pour pousser jusqu'à une épave de plus.",
  ],
  signal: [
    "Un signal, très faible, sur une fréquence morte depuis longtemps. {nom} l'enregistre.",
    "La radio capte une voix qui répète un mot, toujours le même. {nom} note la direction.",
    "Une pulsation régulière, presque un battement, sort du fond de la profondeur {p}. {nom} la garde en mémoire.",
    "Des chiffres, lus d'une voix lente, sur un canal que personne n'utilise. {nom} copie tout.",
  ],
  bordure: [
    "La Bordure est presque paisible. {nom} s'en méfie d'autant plus.",
    "Ici, on voit encore la lanterne du Phare, si l'on sait où regarder.",
  ],
  abysses: [
    "Dans les Abysses, la lumière d'Arkhal n'arrive plus. {nom} navigue aux instruments.",
    "{nom} croise une navette vide, porte ouverte, qui dérive vers le fond.",
  ],
  fosse: [
    "La Fosse sent le métal chaud et la chair. {nom} garde son casque fermé.",
    "Des nébuleuses brunes, épaisses comme de la fumée. Le scanner n'y voit qu'à quelques mètres.",
  ],
  gouffre: [
    "Le Gouffre tire sur la navette comme un courant. Remonter demandera tout le carburant.",
    "{nom} ne parle plus dans la radio. On l'entend seulement respirer.",
  ],
  source: [
    "Si près de la Source, les étoiles ont une couleur que {nom} ne sait pas nommer.",
    "Tout bat, ici. La coque, la radio, le sang dans les tempes de {nom}.",
  ],
  rappel: [
    "Ordre de rappel reçu. {nom} fait demi-tour sans discuter.",
    "Le Phare rappelle. {nom} laisse la soute à moitié vide et remet le cap sur la lanterne.",
    "Rappel. {nom} grogne dans la radio, puis obéit.",
    "{nom} accuse réception du rappel. Le retour commence.",
  ],
  retour: [
    "Retour au quai. {nom} décharge en silence et va dormir.",
    "La navette de {nom} se pose dans les pinces. La Baie sent le froid du dehors.",
    "{nom} rentre. {Il} pose le butin sur le quai et ne dit pas grand-chose.",
    "Amarrage. {nom} reste un moment assis{e} dans la navette avant d'en sortir.",
    "{nom} est de retour. Le scaphandre est plus rayé qu'au départ.",
  ],
  retourBlesse: [
    "{nom} rentre, soutenu{e} jusqu'à sa couchette. Il faudra du temps.",
    "Retour difficile. {nom} s'endort avant que les pinces ne se referment.",
    "{nom} se pose de travers. Du sang sur la poignée du sas.",
  ],
};
