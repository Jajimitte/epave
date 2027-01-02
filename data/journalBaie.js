// Phrases du journal de la Baie d'expédition (E7b). Textes provisoires, en attendant
// l'histoire : courts, sombres, à remplacer librement.
// Repères : {nom} prénom, {e} « e » au féminin, {il} / {Il} elle ou il, {p} profondeur,
// {objet} objet confié. Le butin s'affiche à côté de la phrase (pastilles), pas dedans.
// Chaque sortie tire ses phrases sans répétition dans chaque catégorie (graine de la sortie).

export const JOURNAL_BAIE = {
  depart: [
    '{nom} décolle. La porte de la Baie se referme.',
    "Navette partie. {nom} éteint ses feux dès qu'{il} sort de la faille.",
    "{nom} vérifie deux fois son scaphandre et s'en va.",
    'Départ. On entend {nom} respirer dans la radio, puis ça coupe.',
    "{nom} décolle, cap sur la profondeur {p}.",
    '{nom} a écrit la date sur le mur de la navette, comme à chaque fois.',
  ],
  calme: [
    "Rien trouvé depuis des heures. {nom} lutte pour pas dormir.",
    'Pas de contact. {nom} chantonne dans la radio sans s\'en rendre compte.',
    "{nom} traverse un champ de débris, tout doucement.",
    '{nom} mange une ration froide. Pas bonne, d\'après la radio.',
    "Une épave, mais quelqu'un l'a déjà vidée. {nom} passe son chemin.",
    "Le scanner a bipé une fois, et puis plus rien. {nom} note l'heure.",
    "{nom} coupe le moteur un moment, pour économiser.",
    "Une vieille balise, en panne. {nom} la laisse là.",
    "Rien à signaler. {nom} en profite pour recoudre son gant.",
    "La navette passe à côté d'un très gros vaisseau éteint. On s'arrête pas.",
  ],
  ferraille: [
    '{nom} découpe un bout de coque encore bon et le charge.',
    "Un vieux cargo. {nom} récupère des poutres et des rivets.",
    "Des conteneurs éventrés. {nom} prend ce qui n'a pas fondu.",
    'Une tourelle cassée au bout du grappin. Le métal est bon.',
    "{nom} démonte un sas entier, boulon par boulon. Ça prend du temps.",
    "Une station de pesée abandonnée. {nom} ramène le blindage.",
  ],
  minerai: [
    "Un astéroïde fendu en deux, avec du minerai dedans. {nom} sort la pioche.",
    "{nom} remplit des sacs de cailloux. C'est lourd.",
    "Il y a des blocs de minerai autour d'une vieille foreuse. Y a qu'à se servir.",
    "La foreuse fait un bruit bizarre, mais {nom} remplit la navette.",
    "{nom} a suivi une traînée qui brillait. Au bout, un rocher plein de métal.",
  ],
  echantillons: [
    "Il y a des filaments sur une coque. {nom} en coupe un peu, sans traîner.",
    "{nom} remplit des tubes. Ça bouge encore un peu dedans.",
    "Une poche accrochée à une épave. {nom} la perce et referme vite le bocal.",
    "Il y a des spores plein la soute. {nom} en ramène pour le Labo.",
    "Une peau bouche tout le couloir. {nom} en découpe un morceau, ça se rétracte.",
  ],
  donnees: [
    "Une boîte noire en bon état. {nom} la débranche très doucement.",
    "{nom} copie la mémoire d'un ordinateur juste avant que la batterie lâche.",
    "Des fichiers de navigation. {nom} prend tout, on triera après.",
    "Un écran s'est allumé tout seul et lit des coordonnées. {nom} enregistre.",
    "{nom} a trouvé une pile de journaux de bord dans une cabine.",
  ],
  danger: [
    "Ça bouge dans la soute. {nom} éteint sa lampe et attend.",
    "Un groupe de Rejetons passe tout près. {nom} ne bouge plus.",
    "Une Sentinelle vient de s'allumer. {nom} recule doucement.",
    "On a tapé trois coups sur la navette. Et puis plus rien.",
    "{nom} entend sa propre voix dans la radio, avec un peu d'avance. {Il} coupe tout.",
    "Quelque chose tire la navette sur le côté. {nom} met les gaz à fond.",
    "Plein d'yeux rouges au fond du couloir. {nom} fait demi-tour.",
    "Une alarme vient de se déclencher. {nom} n'attend pas de savoir pourquoi.",
  ],
  blessure: [
    "Le sol a lâché. {nom} a le bras bien ouvert.",
    "Un Rejeton est sorti d'un conduit. {nom} l'a eu, mais s'est fait mordre.",
    "Le sas s'est vidé d'un coup. {nom} s'en sort en toussant.",
    "Une Sentinelle a touché {nom} à la jambe. Le scaphandre a tenu, la jambe un peu moins.",
    "{nom} est resté{e} un bon moment sous une poutre avant de s'en sortir.",
    "Un produit a traversé le gant. {nom} jure beaucoup, et continue.",
  ],
  blessureSoignee: [
    "{nom} s'est ouvert la jambe sur une tôle. Un stimpak, et ça repart.",
    "Morsure à la cuisse. {nom} utilise le stimpak et repart en boitant un peu.",
    "{nom} a pris un gros choc contre un mur. Le stimpak a servi.",
  ],
  batterie: [
    "Plus de lampe, au fond d'une soute. {nom} met la batterie de rechange, c'est reparti.",
    "Sans la batterie de rechange, {nom} aurait dû faire demi-tour.",
    "{nom} a changé de batterie dans le noir. Quand la lumière est revenue, il y avait quelque chose à deux mètres. Immobile.",
  ],
  kit: [
    "La navette est percée. {nom} bouche le trou avec le kit.",
    "{nom} a réparé un propulseur avec le kit. Ça ira.",
    "La coque tient grâce au kit. {nom} va voir une épave de plus.",
  ],
  signal: [
    "{nom} capte un signal très faible et l'enregistre.",
    "Une voix à la radio répète toujours le même mot. {nom} note d'où ça vient.",
    "Il y a un battement régulier au fond de la profondeur {p}. {nom} l'enregistre.",
    "Quelqu'un lit des chiffres à la radio, très lentement. {nom} les copie tous.",
  ],
  bordure: [
    "C'est calme, dans la Bordure. {nom} trouve ça louche.",
    "D'ici, on voit encore la lumière de la base.",
  ],
  abysses: [
    "On voit plus rien dans les Abysses. {nom} vole aux instruments.",
    "{nom} croise une navette vide, la porte ouverte.",
  ],
  fosse: [
    "Ça pue, dans la Fosse. {nom} garde son casque.",
    "Il y a des nuages marron partout. Le scanner voit à quelques mètres.",
  ],
  gouffre: [
    "Le Gouffre tire la navette vers le fond. Il faudra garder du carburant pour remonter.",
    "{nom} ne parle plus à la radio. On l'entend respirer.",
  ],
  source: [
    "{nom} essaie de décrire la couleur des étoiles, près de la Source. On a pas compris.",
    "Tout bat, ici. La coque, la radio. {nom} a mal à la tête.",
  ],
  rappel: [
    "On rappelle {nom}. Demi-tour.",
    "On rappelle {nom}. La soute est à moitié vide, tant pis.",
    "On rappelle {nom}, qui râle, mais qui rentre.",
    "Rappel bien reçu. {nom} rentre.",
  ],
  retour: [
    "{nom} est de retour, décharge la navette et va dormir.",
    "La navette de {nom} est au quai, encore couverte de givre.",
    "{nom} est de retour. {Il} pose ses caisses et n'a pas très envie de parler.",
    "{nom} est au quai, et reste un moment assis{e} dans la navette.",
    "{nom} est de retour. Le scaphandre est bon à repeindre.",
  ],
  retourBlesse: [
    "{nom} rentre, soutenu{e} jusqu'à son lit. Il va falloir du repos.",
    "Retour difficile. {nom} dort avant même de descendre.",
    "{nom} a raté l'atterrissage. Il y a du sang sur la poignée du sas.",
  ],
};
