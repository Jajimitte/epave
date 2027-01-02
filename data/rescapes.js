// Ceux qui attendent dans une épave, en plus de Mme Rocher et de Paul (data/equipages.js). Une fois sauvés, on les retrouve
// à leur station (chez) : src/rescapes.js. Même forme que GENS ; « cantine » : ce qu'ils disent une fois rentrés.
// Chacun part à sa condition : un stimpak, une batterie, une réponse. Le lien '<id>:sauve' les met à l'abri.
const VENEZ = (id, t = 'Mon vaisseau est amarré. Viens.', extra = {}) => ({ t, lien: `${id}:sauve`, vers: 'sauve', ...extra });
const G = (id, chez, nom, role, allure, n) => [id, { nom, role, chez, allure, debut: 'debut', retour: 'encore', liens: { [`${id}:sauve`]: 'sauve' }, n }];

export const GENS_RESCAPES = Object.fromEntries([
  G('anouk', 'barbe', 'Anouk', 'Coincée à bord', { tete: 'mirek', corps: 'paul', poil: '#5a4a40', peau: '#e8cfc0', habit: '#b0a48c', forme: { largeur: 1.03, machoire: 1.08, nez: 1.15, menton: 1.1 } }, {
    debut: { texte: "Éteins ça, tu m'éblouis. … Voilà. Trente ans de fond, moi, j'y vois mieux que toi dans le noir. Par contre j'ai plus de lampe, et sans lampe je passe pas le couloir. C'est un principe.", choix: [VENEZ('anouk', 'Prends une de mes batteries.', { cout: { batterie: 1 } }), { t: 'Tu viens d\'une mine ?', vers: 'mine' }] },
    encore: { texte: "Toujours pas de lampe. Toujours pas de couloir.", choix: [VENEZ('anouk', 'Prends une de mes batteries.', { cout: { batterie: 1 } }), { t: 'Tu viens d\'une mine ?', vers: 'mine' }] },
    mine: { texte: "Sainte-Barbe. Équipe du fond, à quatre. Je suis partie vendre du minerai, ça devait prendre deux jours. Ferrand doit encore garder ma place. Ou ma chaise, au moins.", choix: [VENEZ('anouk', 'Prends une de mes batteries.', { cout: { batterie: 1 } })] },
    sauve: { texte: "Ah, ça c'est de la lumière. Passe devant si tu veux, mais marche où je marche. Les planchers, je les entends.", choix: [] },
    cantine: { texte: "Ferrand m'a rien dit quand je suis rentrée. Il a poussé le bol vers moi. Le même bol. Ébréché du même côté. … Non, je pleure pas, c'est la poussière.", choix: [{ t: 'Tu redescends au fond ?', vers: 'fond' }] },
    fond: { texte: "Il y a plus de fond, il y a un four. Mais je vais m'asseoir en bas, des fois. C'est calme, en bas.", choix: [] },
  }),
  G('marius', 'halles', 'Marius', 'Coincé à bord', { tete: 'basile', corps: 'lothar', poil: '#a07850', peau: '#f6e0d2', habit: '#c0b494', forme: { largeur: 1.05, joues: 1.08, nez: 0.9 } }, {
    debut: { texte: "Si c'est Ugo qui t'envoie, je suis pas là. Si c'est pas Ugo, bonjour, est-ce que t'as à manger ?", choix: [{ t: 'Ugo te cherche.', vers: 'ugo' }, { t: 'Qu\'est-ce que tu fais là ?', vers: 'quoi' }] },
    encore: { texte: "Je suis toujours pas là.", choix: [{ t: 'Ugo te cherche.', vers: 'ugo' }, { t: 'Qu\'est-ce que tu fais là ?', vers: 'quoi' }] },
    quoi: { texte: "J'avais trouvé une affaire. Un vaisseau plein de cuivre, abandonné, personne dessus. C'est vrai, il y avait du cuivre. C'est le « personne dessus » qui était faux.", choix: [{ t: 'Ugo te cherche.', vers: 'ugo' }, VENEZ('marius')] },
    ugo: { texte: "Il cherche les vis, oui ! Il a mis les vis avant moi sur l'affiche, je parie. … Il les a mises avant ? Ah le salaud. … Bon. Il a mis mon nom quand même, non ?", choix: [VENEZ('marius', 'Il a mis « mon associé ». Viens.')] },
    sauve: { texte: "« Mon associé. » Il a écrit ça. Bon. J'y vais. Mais c'est moi qui lui parle en premier.", choix: [] },
    cantine: { texte: "On s'est engueulés deux heures. Après on a mangé. Après on s'est engueulés encore, mais en mangeant, c'est mieux. Il m'a racheté une brosse à dents, regarde.", choix: [] },
  }),
  G('helene', 'belvedere', 'Hélène', 'Médecin, coincée à bord', { tete: 'yse', corps: 'yse', poil: '#9a8f86', peau: '#f2ded2', habit: '#c9d2cc', forme: { largeur: 0.96, long: 1.04, nez: 1.2, menton: 1.1 } }, {
    debut: { texte: "Approchez. Non, lentement. Montrez vos mains. … Elles tremblent pas, c'est bien. J'ai un blessé à côté, je peux pas le porter s'il tient pas debout. Il me faut un stimpak.", choix: [VENEZ('helene', 'Tenez. Un stimpak.', { cout: { stimpak: 1 } }), { t: 'Il est où, votre blessé ?', vers: 'blesse' }] },
    encore: { texte: "Vous avez trouvé un stimpak ? Il est encore chaud, mon blessé. Mais pas pour longtemps.", choix: [VENEZ('helene', 'Tenez. Un stimpak.', { cout: { stimpak: 1 } }), { t: 'Il est où, votre blessé ?', vers: 'blesse' }] },
    blesse: { texte: "Derrière la cloison. Je lui parle toutes les dix minutes, il répond en tapant. Un coup, ça va. Deux coups, ça va pas. Ce matin il a tapé trois coups, et je sais pas ce que ça veut dire.", choix: [VENEZ('helene', 'Tenez. Un stimpak.', { cout: { stimpak: 1 } })] },
    sauve: { texte: "Merci. On passe par l'autre côté, lui et moi, c'est plus court. Allez-y. Et lavez-vous les mains en rentrant, j'ai vu vos gants.", choix: [] },
    cantine: { texte: "Il marche. Avec une canne, et il râle, mais il marche. Trois coups, ça voulait dire « j'ai faim ». Trois jours à m'inquiéter pour ça.", choix: [{ t: 'Un petit check-up ?', id: 840, effet: { soin: 1 }, vers: 'check' }] },
    check: { texte: "Tirez la langue. Bon. Vous dormez mal, vous mangez debout et vous avez une côte fêlée depuis au moins un mois. À part ça, c'est parfait.", choix: [] },
  }),
  G('petitjean', 'barbe', 'Petit Jean', 'Coincé à bord', { tete: 'lothar', corps: 'mirek', poil: '#b0a8a0', peau: '#f0d6c6', habit: '#a89c8c', echelle: 0.95, forme: { largeur: 1.06, joues: 1.07, nez: 1.35, machoire: 1.05 } }, {
    debut: { texte: "… et trois, et quatre. Attends, je finis mon couplet. Si je m'arrête au milieu, ça porte malheur. … Et voilà. Bonjour ! On m'appelle Petit Jean. Mon père, c'était Jean.", choix: [{ t: 'Tu chantes, ici ?', vers: 'chante' }, VENEZ('petitjean', 'Viens, tu finiras à bord.')] },
    encore: { texte: "J'ai rajouté un couplet en t'attendant. T'es dedans.", choix: [{ t: 'Tu chantes, ici ?', vers: 'chante' }, VENEZ('petitjean', 'Viens, tu finiras à bord.')] },
    chante: { texte: "Ça les intéresse pas, ceux d'ici. Ils écoutent que quand on parle. Quand on chante, ils doivent croire que c'est un tuyau. Ma femme aussi elle croyait ça.", choix: [VENEZ('petitjean', 'Viens, tu finiras à bord.')] },
    sauve: { texte: "Je te suis en chantant tout bas. Si tu m'entends plus, tu te retournes, hein ?", choix: [] },
    cantine: { texte: "Anouk chante faux, Ferrand chante pas, et Loïc tape sur les caisses. On est déjà presque un orchestre. Viens le soir de la paie, tu vas souffrir.", choix: [] },
  }),
  G('sacha', 'carene', 'Sacha', 'Coincé à bord', { tete: 'ade', corps: 'paul', poil: '#7a5a40', peau: '#f4ddcc', habit: '#8fa3a8', forme: { largeur: 0.97, menton: 0.9, nez: 0.9 } }, {
    debut: { texte: "Oh la vache ! Un vrai scaphandre ! C'est un modèle neuf ? Il est à toi ? Tu l'as réparé toi-même ? Je peux toucher ? … Pardon. Ça fait longtemps que j'ai pas parlé.", choix: [VENEZ('sacha', 'Tu poseras tes questions à bord.'), { t: 'Tu es tout seul ?', vers: 'seul' }] },
    encore: { texte: "J'ai pensé à onze nouvelles questions.", choix: [VENEZ('sacha', 'Tu poseras tes questions à bord.'), { t: 'Tu es tout seul ?', vers: 'seul' }] },
    seul: { texte: "J'étais apprenti. Mon chef m'a dit « surveille la pression, je reviens ». Alors je surveille la pression. Elle est bonne. Elle est bonne depuis vingt-six jours.", choix: [VENEZ('sacha', 'Tu l\'as bien surveillée. Viens.')] },
    sauve: { texte: "D'accord. Je note la pression une dernière fois, et j'arrive. S'il revient, il verra que c'était bon jusqu'au bout.", choix: [] },
    cantine: { texte: "Garance m'a pris à l'atelier ! Elle m'a dit « surveille la pression ». J'ai dû sortir cinq minutes. Mais ça va. Et elle, elle est revenue.", choix: [{ t: 'Et tes questions ?', vers: 'questions' }] },
    questions: { texte: "Il m'en reste quarante. La première : tes moteurs, ils font ce bruit exprès ?", choix: [] },
  }),
  G('tarek', 'carene', 'Tarek', 'Caché à bord', { tete: 'corvin', corps: 'corvin', poil: '#2e2a28', peau: '#b49684', habit: '#8c94a0', forme: { machoire: 1.05, nez: 1.2, menton: 1.1, front: 1.2 } }, {
    debut: { texte: "Tire pas. … T'as vu l'uniforme, c'est bon, je vais pas te mentir. Régie, deuxième convoi. J'ai déserté. Maintenant tu fais ce que tu veux, mais dis-le-moi tout de suite.", choix: [{ t: 'Pourquoi tu as déserté ?', vers: 'pourquoi' }, VENEZ('tarek', 'Enlève l\'uniforme et viens.'), { t: 'Reste là.', lien: 'tarek:laisse', vers: 'laisse' }] },
    encore: { texte: "T'es revenu. Alors, c'est oui ou c'est non ?", choix: [{ t: 'Pourquoi tu as déserté ?', vers: 'pourquoi' }, VENEZ('tarek', 'Enlève l\'uniforme et viens.'), { t: 'Reste là.', lien: 'tarek:laisse', vers: 'laisse' }] },
    pourquoi: { texte: "On m'a demandé de compter des gens. Juste compter. Puis de rayer ceux qui étaient en trop. J'ai demandé « en trop par rapport à quoi ? ». Ils m'ont regardé comme si j'étais en trop.", choix: [VENEZ('tarek', 'Enlève l\'uniforme et viens.'), { t: 'Reste là.', lien: 'tarek:laisse', vers: 'laisse' }] },
    laisse: { texte: "Ouais. Je comprends. À ta place, je sais pas ce que j'aurais fait. Si, je sais. Pareil. C'est ça le problème.", choix: [] },
    sauve: { texte: "L'uniforme, je l'ai déjà enlevé trois fois. Je le remettais parce qu'il fait froid. T'as une veste ? … Laisse, ça ira.", choix: [] },
    cantine: { texte: "Odile m'a servi en premier, devant tout le monde, et elle a regardé la salle. Personne a rien dit. Je fais la plonge depuis. C'est la première fois que je sers à quelque chose.", choix: [{ t: 'Tu sais des choses sur la Régie ?', siLien: 'tarek:sauve', id: 841, gain: { donnees: 6 }, vers: 'regie' }] },
    regie: { texte: "Tiens, leurs listes, celles que j'ai pas rendues. Lis-les pas le soir. Il y a que des prénoms.", choix: [] },
  }),
  G('bertille', 'halles', 'Bertille', 'Coincée à bord', { tete: 'odile', corps: 'rocher', poil: ['#dcd8d0', 1.6], peau: '#fbe6da', habit: '#a8b4a0', forme: { largeur: 0.98, long: 0.97, nez: 1.3, joues: 1.04, menton: 1.15 } }, {
    debut: { texte: "Question numéro quatre ! Quel animal dort debout ? … Oh. Vous êtes un vrai concurrent. Excusez-moi, d'habitude c'est moi qui réponds.", choix: [{ t: 'Le cheval ?', vers: 'juste' }, { t: 'Vous jouez toute seule ?', vers: 'seule' }] },
    encore: { texte: "Question numéro cinq ! … Non, allez, je vous laisse souffler.", choix: [VENEZ('bertille', 'On continue à bord, venez.'), { t: 'Vous jouez toute seule ?', vers: 'seule' }] },
    juste: { texte: "Le cheval ! Un point ! C'est la première bonne réponse depuis des semaines. Moi je mettais toujours « la girafe » pour pas gagner trop vite.", choix: [VENEZ('bertille', 'Je prends mon prix : vous venez.'), { t: 'Vous jouez toute seule ?', vers: 'seule' }] },
    seule: { texte: "J'animais le jeu de midi, à la radio du bord. Le premier jour sans eux, à midi, j'ai lancé le générique quand même. Il faut bien tenir l'antenne.", choix: [VENEZ('bertille', 'On vous écoutera mieux à bord.')] },
    sauve: { texte: "Et c'est la fin de cette émission ! Merci à tous de votre fidélité. … Voilà. J'ai toujours voulu la finir proprement.", choix: [] },
    cantine: { texte: "Tous les midis, sur la grande halle ! Célestin triche, Ugo répond n'importe quoi, et on rigole. Question : qui m'a ramenée ? … Un point pour vous.", choix: [] },
  }),
  G('leandre', 'belvedere', 'Léandre', 'Facteur, coincé à bord', { tete: 'tomas', corps: 'corvin', poil: '#b08a5a', peau: '#f8e6da', habit: '#8c9cb0', forme: { largeur: 0.95, nez: 1.3, long: 1.03, joues: 0.95 } }, {
    debut: { texte: "Attention, marchez pas sur le courrier ! Je l'ai trié par ordre d'arrivée. Mon ordre d'arrivée à moi. Je suis facteur. Enfin, je l'étais en entrant.", choix: [{ t: 'Comment tu as fini là ?', vers: 'comment' }, VENEZ('leandre', 'Prends ton sac et viens.')] },
    encore: { texte: "Rien pour vous. Mais ça m'a fait plaisir de regarder.", choix: [{ t: 'Comment tu as fini là ?', vers: 'comment' }, VENEZ('leandre', 'Prends ton sac et viens.')] },
    comment: { texte: "J'avais une lettre pour le deuxième pont. J'ai frappé. On m'a dit « entrez ». Il y avait personne. Je suis resté, parce qu'une lettre, ça se remet en main propre.", choix: [VENEZ('leandre', 'Prends ton sac et viens.')] },
    sauve: { texte: "Je laisse la lettre sur la table, avec un mot. « Passé, absent. » C'est la procédure. Allons-y.", choix: [] },
    cantine: { texte: "Inès m'a remis ma casquette. Elle l'avait gardée sur le clou. Il paraît que mon remplaçant, c'est vous ? Vous avez une bonne foulée.", choix: [] },
  }),
  G('noemie', 'belvedere', 'Noémie', 'Coincée à bord', { tete: 'nour', corps: 'yse', poil: '#4a3c36', peau: '#c8a894', habit: '#b8a4a4', forme: { largeur: 0.96, menton: 1.05, nez: 1.05 } }, {
    debut: { texte: "Tu l'entends, toi aussi ? La coque. Elle fait un la. Un peu bas. Ça fait des jours que j'essaie de trouver ce qui va avec.", choix: [{ t: 'J\'entends surtout des griffes.', vers: 'griffes' }, VENEZ('noemie', 'Mon vaisseau fait un autre bruit. Viens écouter.')] },
    encore: { texte: "Elle a changé. Elle fait un si, maintenant. C'est pas bon signe, un si.", choix: [VENEZ('noemie', 'Mon vaisseau fait un autre bruit. Viens écouter.'), { t: 'Tu es musicienne ?', vers: 'griffes' }] },
    griffes: { texte: "Ça aussi, c'est du rythme. Trois temps, toujours. Je jouais dans un orchestre de paquebot, on m'avait dit que ce serait tranquille. J'accompagne des griffes.", choix: [VENEZ('noemie', 'Mon vaisseau fait un autre bruit. Viens écouter.')] },
    sauve: { texte: "S'il fait un sol, je reste à vie. Je préviens. … Allez, je te suis. Je compte les pas, c'est plus fort que moi.", choix: [] },
    cantine: { texte: "La coupole fait un écho de quatre secondes. Quatre ! Solène dit que je dérange les étoiles. Elle a fermé la porte, mais elle est restée dedans.", choix: [{ t: 'Tu as fini ton morceau ?', vers: 'morceau' }] },
    morceau: { texte: "Il me manquait une note. C'était le bruit de ta porte qui s'ouvre, quand t'es arrivé.", choix: [] },
  }),
  G('gustave', 'halles', 'Gustave', 'Cuisinier, coincé à bord', { tete: 'seraphin', corps: 'basile', poil: '#d0c8be', peau: '#f6dccb', habit: '#d0c4b0', forme: { largeur: 1.08, joues: 1.1, machoire: 1.08, nez: 1.2 } }, {
    debut: { texte: "Fermez la porte, le soufflé retombe ! … Il y a pas de soufflé. Il y a plus d'œufs depuis un mois. Mais fermez quand même, c'est une question de respect.", choix: [{ t: 'Vous cuisinez quoi ?', vers: 'quoi' }, VENEZ('gustave', 'J\'ai des gens qui ont faim. Venez.')] },
    encore: { texte: "Vous avez fermé la porte, cette fois. Vous progressez.", choix: [{ t: 'Vous cuisinez quoi ?', vers: 'quoi' }, VENEZ('gustave', 'J\'ai des gens qui ont faim. Venez.')] },
    quoi: { texte: "De la boîte. Avec un peu d'autre boîte par-dessus. Je la dresse, je l'annonce, je la mange. Hier je me suis renvoyé le plat.", choix: [VENEZ('gustave', 'J\'ai des gens qui ont faim. Venez.')] },
    sauve: { texte: "Combien de couverts ? … Soixante ? Soixante ! Poussez-vous, jeune homme. Mon tablier. Où est mon tablier ?", choix: [] },
    cantine: { texte: "Le bouillon, c'est moi, maintenant. J'ai fait goûter à Perrine, elle a dit « pas mal ». J'en ai pas dormi. Il paraît qu'une certaine Odile prétend faire mieux ?", choix: [{ t: 'Goûter', id: 842, effet: { soin: 0.6 }, vers: 'gout' }] },
    gout: { texte: "Alors ? Non, dites rien. Si, dites. Non. … Vous avez fini le bol. C'est tout ce que je voulais savoir.", choix: [] },
  }),
]);
