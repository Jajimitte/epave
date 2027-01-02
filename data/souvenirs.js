// Ce que des gens cherchent : des affaires à retrouver dans les épaves, à rendre à Odile (cantine de la Carène).
// Elle tient le mur où l'on accroche les mots (data/equipages.js). Une par épave au plus (src/rescapes.js).
// id : sert de lien, ne plus le changer ; nom : dans la caisse ; kael : ce qu'il en dit en le trouvant ;
// t : la phrase du joueur ; odile : sa réponse ; gain : ce que la personne avait laissé pour qui le rapporterait.
export const SOUVENIRS = [
  { id: 'harmonica', nom: 'Un harmonica', kael: "Un harmonica. Y a « Tomek » gravé dessus, à la pointe de couteau. Je le prends.",
    t: "J'ai un harmonica, au nom de Tomek", gain: { ferraille: 22 },
    odile: "Tomek, oui. Son frère passe tous les mois et il demande pas s'il est vivant, il demande si on a retrouvé l'harmonica. Je vais lui garder au chaud. Tiens, il avait laissé ça." },
  { id: 'recettes', nom: 'Un cahier de recettes', kael: "Un cahier de recettes, tout taché. La moitié des pages, c'est des engueulades sur le sel.",
    t: "J'ai un cahier de recettes", gain: { ferraille: 16, stimpak: 1 },
    odile: "Fais voir. … Mais c'est celui de la Brigitte ! Elle a cuisiné ici avant moi. Ah, d'accord. C'était du laurier. Ça fait quatre ans que je cherche ce qui manque." },
  { id: 'ours', nom: 'Un ours en tissu', kael: "Un ours. Il a été recousu trois fois, et pas par la même personne. Bon. On le laisse pas là.",
    t: "J'ai trouvé un ours en tissu", gain: { ferraille: 28 },
    odile: "Oreille gauche recousue en rouge ? Oui. La gamine a quinze ans maintenant, elle va faire semblant de s'en moquer. Pose-le là, sur l'étagère, qu'elle le voie en entrant." },
  { id: 'montre', nom: 'Une montre arrêtée', kael: "Une montre, arrêtée à quatre heures dix. Elle est pas cassée, elle a juste plus été remontée.",
    t: "J'ai une montre arrêtée à quatre heures dix", gain: { donnees: 4 },
    odile: "Quatre heures dix. Alors c'est à cette heure-là. Sa femme voulait savoir, juste ça. Je lui dirai ce soir, quand il y aura moins de monde." },
  { id: 'photo', nom: 'Une photo d\'équipage', kael: "Une photo. Ils sont vingt-six, ils rigolent tous, et y en a un qui a bougé. Derrière, y a tous les prénoms.",
    t: "J'ai une photo d'équipage, avec les prénoms", gain: { donnees: 5 },
    odile: "Les prénoms aussi ? Tu te rends pas compte. J'ai onze mots sur ce mur qui disent « un grand brun » ou « celui qui riait fort ». Attends, je vais chercher mes lunettes." },
  { id: 'cassette', nom: 'Une cassette', kael: "Une cassette. « Pour Anna, pas avant ses dix-huit ans. » J'écoute pas. On écoute pas, hein ?",
    t: "J'ai une cassette pour une Anna", gain: { ferraille: 18, batterie: 1 },
    odile: "Tu l'as pas écoutée, j'espère. Bien. Elle en a dix-neuf, Anna, elle travaille aux grues, juste là-haut. Je finis ma vaisselle et je monte." },
  { id: 'cles', nom: 'Des clés de maison', kael: "Des clés. De maison, pas de vaisseau. Avec un porte-clés en forme de canard.",
    t: "J'ai des clés, avec un canard", gain: { ferraille: 24 },
    odile: "Le canard ! Il est sur un mot tout en haut, avec un dessin et tout. « Si vous trouvez le canard, la maison est à vous, moi je rentrerai pas. » … Bon. On va garder les clés ici, hein. On verra bien." },
  { id: 'partition', nom: 'Une partition', kael: "De la musique écrite à la main. Il manque la fin. Enfin non, la dernière page est blanche, c'est pas pareil.",
    t: "J'ai une partition écrite à la main", gain: { donnees: 3, stimpak: 1 },
    odile: "Je sais pas lire ça. Lothar sait, il le dit à personne. … Lothar ! Viens voir ! … Il est parti avec dans l'armurerie. Il a même pas râlé." },
];
export const MUR = {
  choix: 'J\'ai trouvé des choses, pour ton mur', autre: 'J\'ai encore autre chose',
  mur: "Montre. Pose ça là, doucement. Chaque truc que tu me ramènes, c'est un mot que j'enlève.",
  aide: "Ah ben oui. Y en a qui cherchent pas quelqu'un, juste une affaire. Un harmonica, un ours. C'est souvent au fond d'une caisse. Si tu tombes dessus dans une épave, tu me les ramènes ?",
};
