// Les stations qu'on visite à pied (en plus de la Carène, data/equipages.js) : plan, meubles, gens et conversations.
//
// PLANS[station] = { plan: [lignes], zones: { lettre: {…} }, portes: [[x, z, dir]], baies: [[x, z, dir]], depart: [x, z, dir],
//   places: [[x, z, mur]], où se tiennent ceux qu'on a ramenés }
//   plan : une lettre par case de quatre mètres, '.' pour le vide ; S est toujours le sas ;
//   zones : t (sorte de salle, comme dans src/visiereNiveau.js), nom, lampe (couleur de ses plafonniers), ombre (salle peu éclairée),
//     gens: { qui: [x, z, mur dans son dos] }, objets: [[genre, x, z, mur]], murs, tapis, fils, devant, fixe (data/foyer.js) ;
//   dir : 0 nord, 1 est, 2 sud, 3 ouest. Le plan devient un niveau dans src/stationNiveau.js.
// AFFICHES_STATIONS : ce qu'on y lit aux murs. GENS_STATIONS : même forme que GENS (data/equipages.js), ajouté après lui.

export const PLANS = {};
export const AFFICHES_STATIONS = {};
export const GENS_STATIONS = {
  perrine: { nom: 'Perrine', allure: { tete: 'odile', corps: 'nour', poil: '#6a4a36', peau: ['#fff0e2', 1.5], habit: '#9fb7a0', forme: { largeur: 0.95, machoire: 0.9, nez: 1.25, menton: 1.15, front: 0.9 } } },
  ugo: { nom: 'Ugo', allure: { tete: 'seraphin', corps: 'lothar', poil: '#3a322c', peau: '#b8a498', forme: { largeur: 1.06, machoire: 1.14, nez: 1.3, joues: 1.05 } } },
  celestin: { nom: 'Célestin', allure: { tete: 'lothar', corps: 'seraphin', poil: '#c07a4a', peau: '#fbeee6', habit: '#8fa0b8', forme: { largeur: 0.94, machoire: 0.88, long: 1.05, menton: 1.2 } } },
  maude: { nom: 'Maude', allure: { tete: 'rocher', corps: 'mirek', poil: '#8a8078', peau: '#c9b4a6', forme: { largeur: 1.04, machoire: 1.13, menton: 1.15, joues: 1.05, nez: 1.2 } } },
  ferrand: { nom: 'Ferrand', allure: { tete: 'paul', corps: 'corvin', poil: ['#d6d0c8', 4.5], peau: '#fff0e6', habit: '#c9a98c', forme: { largeur: 0.96, long: 1.06, nez: 1.35, front: 1.2 } } },
  ivo: { nom: 'Ivo', allure: { tete: 'corvin', corps: 'paul', poil: '#4a3a2e', peau: '#8f7a6e', habit: '#a3a69c', forme: { machoire: 1.1, nez: 0.85, largeur: 1.03, menton: 0.85 } } },
  solene: { nom: 'Solène', allure: { tete: 'garance', corps: 'lise', poil: '#3a3430', peau: '#a8948a', habit: '#9db4cc', forme: { largeur: 0.96, machoire: 0.92, nez: 0.85, joues: 1.05 } } },
  abel: { nom: 'Abel', allure: { tete: 'tomas', corps: 'lothar', poil: '#6a6058', peau: '#9c8676', habit: '#a9bd9a', forme: { largeur: 1.05, machoire: 1.13, nez: 1.15, menton: 1.1 } } },
  ines: { nom: 'Inès', allure: { tete: 'lise', corps: 'garance', poil: '#c86a3a', peau: '#fff2e8', habit: '#c49a9a', forme: { largeur: 0.97, machoire: 0.96, joues: 1.03, nez: 1.15, menton: 0.9 } } },
};
// ------------------------------------------------------------------ Les Halles : un marché couvert
PLANS.halles = {
  plan: [
    '.CCC.RRR.',
    '.CCCoRRR.',
    '.HHHHHHH.',
    'SHHHHHHHU',
    '.HHHHHHHU',
    '..DD.BB..',
    '..DD.BB..',
  ],
  zones: {
    S: { t: 'S', nom: 'Sas' },
    H: { t: 'A', nom: 'La grande halle', lampe: '#ffdca6', gens: { perrine: [4, 2, 0], celestin: [6, 4, 2] }, devant: { perrine: 'comptoir', celestin: 'comptoir' }, murs: ['rayon:bocaux', 'ballots', 'affiche:halles', 'rayon:lampes', 'rayon:boites', 'affiche:cherche', 'ballots', 'rayon:vaisselle', 'ballots'], milieu: [['etal', 3.5, 3.5, 2], ['etal', 4.5, 3.5], ['etal', 5.5, 2.5], ['etal', 2.5, 2.5, 1], ['sacs', 6.5, 2.5]], tapis: 'raye', fils: 1 },
    C: { t: 'Q', nom: 'Le bouillon', lampe: '#ffc98a', murs: ['marmite', 'tablee', 'rayon:bocaux', 'affiche:bouillon', 'tablee', 'rayon:vaisselle'], tapis: 'carreaux', fils: 0.8 },
    R: { t: 'R', nom: 'La réserve', lampe: '#dfe0d0', murs: ['rayon:boites', 'ballots', 'rayon:boites', 'ballots', 'rayon:boites'], milieu: [['sacs', 5.5, 0.5], ['sacs', 6.5, 0.5, 1]] },
    o: { t: 'c', nom: 'Le passage', murs: ['ballots'] },
    U: { t: 'M', nom: 'Chez Ugo', lampe: '#ffe2b8', gens: { ugo: [8, 4, 1] }, murs: ['etabli', 'outils', 'moteur'] },
    D: { t: 'Q', nom: 'Le dortoir', lampe: '#ffb27a', ombre: true, objets: [['couchette', 2, 6, 3], ['couchette', 2, 6, 2], ['couchette', 3, 6, 1]], murs: ['linge', 'jouets', 'affiche:dortoir'], tapis: 'raye' },
    B: { t: 'L', nom: 'Les bacs', lampe: '#e6f0d8', murs: ['bac', 'pousses', 'bac', 'pousses'] },
  },
  portes: [[0, 3, 1], [2, 1, 2], [6, 1, 2], [4, 1, 3], [4, 1, 1], [7, 3, 1], [2, 4, 2], [5, 4, 2]],
  places: [[1, 0, 3], [3, 0, 0], [2, 4, 2], [3, 5, 1]], depart: [0, 3, 1],
};
Object.assign(AFFICHES_STATIONS, {
  halles: { fond: '#2a2f2b', encre: '#d9d2bd', lignes: ['LES HALLES', '', 'On goûte', 'avant de payer', '', 'On paie', 'avant de partir'] },
  cherche: { fond: '#cbbf9f', encre: '#2b2a25', lignes: ['PERDU', '', 'Un chat roux,', 'deux caisses de vis', 'et mon associé.', '', 'Surtout les vis.'] },
  bouillon: { fond: '#20292b', encre: '#dcd3b8', lignes: ['LE BOUILLON', '', 'Petit bol .... 2', 'Grand bol .... 3', 'Le même, chaud 4'] },
  dortoir: { fond: '#b9ab8c', encre: '#2b241a', lignes: ['DORTOIR', '', 'Bottes dehors', 'Lampe éteinte', 'Ronfleurs à gauche'] },
});

// ------------------------------------------------------------------ Sainte-Barbe : une fonderie dans une ancienne mine
PLANS.barbe = {
  plan: [
    '....FFFF',
    '.VV.FFFF',
    '.VV.FFFF',
    'SccccccG',
    '..TT..GG',
    '..TT..GG',
  ],
  zones: {
    S: { t: 'S', nom: 'Sas' },
    c: { t: 'c', nom: 'La galerie', murs: ['outils', 'affiche:barbe', 'ballots', 'affiche:tour'], fils: 0.5 },
    F: { t: 'M', nom: 'La coulée', lampe: '#ff9d52', gens: { maude: [6, 1, 1] }, objets: [['generateur', 4, 0, [-0.4, -0.5]], ['generateur', 7, 0, [0.4, -0.5]]], fixe: [[5, 0, 0, 'moteur']], murs: ['etabli', 'outils', 'treuil', 'rayon:boites', 'outils', 'affiche:coulee'], milieu: [['poche', 4.5, 1.5], ['lingots', 6.5, 1.5, 1], ['lingots', 5.5, 0.5]] },
    V: { t: 'Q', nom: 'Le vestiaire', lampe: '#ffd7a0', gens: { ferrand: [1, 1, 3] }, murs: ['tablee', 'linge', 'affiche:mineurs', 'marmite'], tapis: 'rond' },
    T: { t: 'R', nom: 'La culasserie', lampe: '#e9e2cc', gens: { ivo: [3, 5, 2] }, murs: ['ratelier', 'etabli', 'ratelier', 'affiche:consigneIvo'] },
    G: { t: 'A', nom: 'Le carreau', lampe: '#c9d2d6', murs: ['treuil', 'ballots', 'rayon:boites', 'ballots'], milieu: [['lingots', 6.5, 4.5]] },
  },
  portes: [[0, 3, 1], [5, 2, 2], [2, 2, 2], [3, 4, 0], [6, 3, 1]],
  baies: [[7, 5, 1], [7, 4, 1]],
  places: [[2, 1, 0], [6, 5, 2], [1, 2, 2]], depart: [0, 3, 1],
};
Object.assign(AFFICHES_STATIONS, {
  barbe: { fond: '#c3bda9', encre: '#6a2415', lignes: ['SAINTE-BARBE', '', 'Casque', 'Gants', 'Et tu regardes', 'où tu marches'] },
  tour: { fond: '#b9ab8c', encre: '#2b241a', lignes: ['COULÉES', '', '06 h', '14 h', '22 h', '', 'Après, on dort'] },
  coulee: { fond: '#2a2f2b', encre: '#e2b27a', lignes: ['JAMAIS D\'EAU', '', 'ICI', '', 'JAMAIS'] },
  mineurs: { fond: '#cfc3a4', encre: '#27405e', lignes: ['ÉQUIPE DU FOND', '', 'Ferrand', 'Loïc', 'Anouk', 'Petit Jean', '', 'le jour de la paie'] },
  consigneIvo: { fond: '#20292b', encre: '#a9c9c4', lignes: ['CULASSES', '', 'Propre', 'Sec', 'Graissé', '', 'Dans cet ordre'] },
});

// ------------------------------------------------------------------ Le Belvédère : des vitres, des antennes, du courrier
PLANS.belvedere = {
  plan: [
    '.OOOOO.',
    '.OOOOO.',
    '.OOOOO.',
    'SccccPP',
    '.JJ..PP',
    '.JJ....',
  ],
  zones: {
    S: { t: 'S', nom: 'Sas' },
    c: { t: 'c', nom: 'La promenade', murs: ['pousses', 'affiche:belvedere', 'rayon:lampes'], fils: 0.6 },
    O: { t: 'P', nom: 'La coupole', lampe: '#cfe0ee', gens: { solene: [5, 1, 1] }, objets: [['decorConsole', 1, 1, 3], ['decorConsole', 1, 2, 3], ['fauteuil', 3, 1]], murs: ['cartes', 'classeur', 'affiche:ciel', 'cartes'], milieu: [['lunette', 2.5, 0.5]], tapis: 'rond' },
    P: { t: 'R', nom: 'La poste', lampe: '#ffe0b0', gens: { ines: [6, 4, 1] }, devant: { ines: 'comptoir' }, murs: ['classeur', 'classeur', 'affiche:poste', 'ballots'], fils: 0.6 },
    J: { t: 'L', nom: 'Le jardin', lampe: '#f0efcf', gens: { abel: [1, 5, 3] }, murs: ['bac', 'pousses', 'bac', 'pousses', 'bac'] },
  },
  portes: [[0, 3, 1], [3, 2, 2], [4, 3, 1], [2, 4, 0]],
  baies: [[1, 0, 0], [2, 0, 0], [3, 0, 0], [4, 0, 0], [5, 0, 0]],
  places: [[2, 5, 2], [5, 3, 0], [1, 1, 3]], depart: [0, 3, 1],
};
Object.assign(AFFICHES_STATIONS, {
  belvedere: { fond: '#20292b', encre: '#dcd3b8', lignes: ['LE BELVÉDÈRE', '', 'Ne tapez pas', 'sur les vitres', '', 'Elles tapent', 'parfois aussi'] },
  ciel: { fond: '#cfc3a4', encre: '#27405e', dessin: 'etoiles' },
  poste: { fond: '#c3bda9', encre: '#22251f', lignes: ['POSTE', '', 'Lettres ...... 1', 'Colis ........ 3', 'Colis qui bouge', '........ refusé'] },
});

const A = { t: 'Autre chose', vers: 'encore' };
const TEXTES = {
  // ------------------------------------------------------------------ Les Halles
  perrine: { role: 'Tient la halle', debut: 'debut', retour: 'encore', n: {
    debut: { texte: "Bienvenue aux Halles ! Avant c'était un silo à grain, ça sent encore un peu quand il fait chaud. Si tu cherches quelque chose, c'est moi. Si tu cherches les ennuis, c'est moi aussi.", choix: [{ t: 'Voir l\'étal', vers: 'etal' }, { t: 'Qui vit ici ?', vers: 'qui' }, { t: 'Il te manque quelque chose ?', vers: 'besoin' }] },
    encore: { texte: "Te revoilà ! Regarde avec les yeux, et après avec la ferraille.", choix: [{ t: 'Voir l\'étal', vers: 'etal' }, { t: 'Il te manque quelque chose ?', vers: 'besoin' }, { t: 'J\'ai une lettre pour toi', siLien: 'lettres:prises', lien: 'lettre-perrine:donnee', gain: { ferraille: 20 }, vers: 'lettre' }] },
    etal: { texte: "Les stimpaks, je les ouvre pour vérifier. Les batteries, je les lèche. Rigole pas, c'est la seule façon de savoir.", choix: [
      { t: 'Un stimpak', cout: { ferraille: 14 }, gain: { stimpak: 1 }, vers: 'vendu' }, { t: 'Deux batteries', cout: { ferraille: 14 }, gain: { batterie: 2 }, vers: 'vendu' },
      { t: 'Vendre 4 échantillons', cout: { echantillons: 4 }, gain: { ferraille: 17 }, vers: 'vendu' }, { t: 'Vendre 2 données', cout: { donnees: 2 }, gain: { ferraille: 12 }, vers: 'vendu' }] },
    vendu: { texte: "Affaire faite. T'es dur, toi. Enfin non, mais ça fait plaisir à entendre, hein ?", choix: [{ t: 'Voir l\'étal', vers: 'etal' }, A] },
    qui: { texte: "Une soixantaine de personnes, et un chat qui se croit chez lui. On dort là où ils stockaient l'orge. Quand quelqu'un tousse, tout le monde le sait.", choix: [{ t: 'Il te manque quelque chose ?', vers: 'besoin' }, { t: 'Voir l\'étal', vers: 'etal' }] },
    besoin: { texte: "Ma balance. La bonne, la petite en cuivre. Je l'ai prêtée à un cargo qui est jamais revenu. Depuis je pèse à la main, et tout le monde dit que je triche. Bon, un peu. Si tu la vois dans une épave, pense à moi.", choix: [{ t: 'Je garde l\'œil ouvert', lien: 'cherche-balance:oui', vers: 'promis' }] },
    promis: { texte: "T'es gentil. Elle a un coup sur le plateau gauche. C'est mon mari, il l'avait lancée. Il visait mal.", choix: [A] },
    lettre: { texte: "De ma sœur ? Elle m'écrit plus depuis l'histoire du buffet. Attends. … « Garde le buffet. » Ah ben c'est pas trop tôt. Neuf ans pour un buffet.", choix: [A] },
  } },
  celestin: { role: 'Vend les nouvelles', debut: 'debut', retour: 'encore', n: {
    debut: { texte: "Nouvelles fraîches ! Enfin, de la semaine. Moi je vends pas des objets, je vends ce qu'on raconte. C'est plus léger, et ça se garde.", choix: [{ t: 'Qu\'est-ce qu\'on raconte ?', vers: 'rumeur' }, { t: 'Tu achètes aussi ?', vers: 'achat' }] },
    encore: { texte: "Ah, mon client préféré ! Je dis ça à tout le monde, mais avec toi j'y crois presque.", choix: [{ t: 'Qu\'est-ce qu\'on raconte ?', vers: 'rumeur' }, { t: 'Tu achètes aussi ?', vers: 'achat' }, { t: 'Comment on devient vendeur de nouvelles ?', vers: 'metier' }] },
    rumeur: { texte: "On raconte qu'à Sainte-Barbe, ils soudent les coques moins cher que partout. Et qu'au Belvédère, ils règlent les radars. C'est vrai, j'y suis allé. Pour le reste, regarde bien au fond des casiers : les gens y laissent ce qu'ils ont de plus cher.", choix: [{ t: 'Et sur la Régie ?', vers: 'regie' }, A] },
    regie: { texte: "Sur la Régie, c'est gratuit, parce que j'ai pas le droit de le vendre. Ils ont compté nos lits le mois dernier. Nos lits, pas nous. Il y a douze lits de plus que de gens. Ils ont demandé pourquoi.", choix: [{ t: 'Et pourquoi ?', vers: 'lits' }, A] },
    lits: { texte: "Parce qu'on attend du monde ! C'est ce que j'ai répondu. On attend toujours du monde. C'est ça, une halle.", choix: [A] },
    achat: { texte: "Des données, oui. Des journaux de bord, des listes, des lettres. Je lis tout, et je rends ce qui est triste.", choix: [{ t: 'Vendre 3 données', cout: { donnees: 3 }, gain: { ferraille: 20 }, vers: 'merci' }, A] },
    merci: { texte: "Joli lot. Il y a une recette de gâteau là-dedans, tu savais ? Ça, c'est une nouvelle.", choix: [A] },
    metier: { texte: "J'étais notaire. Tu lisais un papier, et toute la famille se disputait. Là c'est pareil, mais les gens rigolent plus.", choix: [A] },
  } },
  ugo: { role: 'Mécanicien de soute', debut: 'debut', retour: 'encore', n: {
    debut: { texte: "Baisse la tête, le plafond est bas. Trop tard. Bon. Moi je fais les soutes et les pleins. Le reste, je sais pas faire, et au moins je le dis.", choix: [{ t: 'Agrandir la soute', vers: 'monter' }, { t: 'Faire le plein', vers: 'plein' }, { t: 'Comment tu t\'es retrouvé là ?', vers: 'passe' }] },
    encore: { texte: "Ta soute est vide ou ta soute est trop petite ? C'est toujours l'un ou l'autre.", choix: [{ t: 'Agrandir la soute', vers: 'monter' }, { t: 'Faire le plein', vers: 'plein' }, { t: 'Comment tu t\'es retrouvé là ?', vers: 'passe' }] },
    monter: { atelier: 'modules:soute', texte: "Je pousse la cloison, je soude, et tu gagnes de la place. Tu perds un placard. Personne regrette jamais le placard.", choix: [A] },
    plein: { atelier: 'plein', texte: "J'ai du bon. Je le filtre à travers une chaussette. Une chaussette propre.", choix: [A] },
    passe: { texte: "Je suis venu livrer des oignons. Le moteur a lâché à quai, j'ai dit « une nuit ». Ça fait six ans. Les oignons ont germé, c'est eux, les bacs, au fond.", choix: [A] },
  } },
  // ------------------------------------------------------------------ Sainte-Barbe
  maude: { role: 'Maître de coulée', debut: 'debut', retour: 'encore', n: {
    debut: { texte: "Recule d'un pas. Encore. Voilà, là tu gardes tes sourcils. T'as de la tôle fatiguée, je le vois d'ici. Je te la refais ?", choix: [{ t: 'Renforcer la coque ou les moteurs', vers: 'monter' }, { t: 'C\'est une vraie mine ?', vers: 'mine' }, { t: 'Un coup de main ?', vers: 'aide' }] },
    encore: { texte: "Tu tombes bien, c'est chaud. C'est toujours chaud.", choix: [{ t: 'Renforcer la coque ou les moteurs', vers: 'monter' }, { t: 'Un coup de main ?', vers: 'aide' }, { t: 'J\'ai une lettre pour toi', siLien: 'lettres:prises', lien: 'lettre-maude:donnee', gain: { ferraille: 20 }, vers: 'lettre' }] },
    monter: { atelier: 'modules:coque,bouclier,moteurs', texte: "Je travaille que l'épais. Et moins cher qu'à la Carène, parce que moi, le métal, je le fais.", choix: [A] },
    mine: { texte: "Ça l'était. Ils ont tout sorti, et ils ont laissé les trous. Nous on a gardé les trous et on a mis un four dedans. Il fait vingt-huit degrés toute l'année, qui dit mieux ?", choix: [{ t: 'Un coup de main ?', vers: 'aide' }] },
    aide: { texte: "Ramène-moi de quoi nourrir le four. Je suis pas difficile, je prends tout ce qui fond. Je te le rends en mieux.", choix: [{ t: 'Donner 30 de ferraille', id: 820, cout: { ferraille: 30 }, gain: { batterie: 2, donnees: 3 }, vers: 'four' }, A] },
    four: { texte: "Écoute-le. Il ronronne. … Quoi, moi aussi je donne des noms aux choses. Il s'appelle Gérard.", choix: [A] },
    lettre: { texte: "Pose-la là-bas, loin du four. Non, lis-la-moi, j'ai les mains prises. … « Maman, je reste. Il y a des arbres. » … Des arbres. Eh ben. Il a intérêt à m'en garder un.", choix: [A] },
  } },
  ferrand: { role: 'Ancien mineur', debut: 'debut', retour: 'encore', n: {
    debut: { texte: "Assieds-toi sur le banc, pas sur la chaise. La chaise est à Loïc. Il est pas mort, hein, il est juste très à cheval sur la chaise.", choix: [{ t: 'Tu as travaillé au fond ?', vers: 'fond' }, { t: 'Qui est Loïc ?', vers: 'loic' }] },
    encore: { texte: "Toujours pas sur la chaise. C'est bien, t'apprends vite.", choix: [{ t: 'Tu as travaillé au fond ?', vers: 'fond' }, { t: 'Tu cherches quelque chose ?', vers: 'lampe' }] },
    fond: { texte: "Trente ans. On descendait à quatre, on remontait à quatre. C'est tout ce qu'on demandait. Un jour on est remontés, et en haut il y avait plus personne. C'est le contraire de ce qu'on craignait.", choix: [{ t: 'Plus personne ?', vers: 'haut' }, { t: 'Tu cherches quelque chose ?', vers: 'lampe' }] },
    haut: { texte: "Le café était encore tiède. Ils avaient embarqué tout le monde dans la nuit, ceux d'en haut, pour leur sécurité. Nous, ils nous avaient oubliés sur la liste. C'est la meilleure chose qui nous soit arrivée.", choix: [{ t: 'Tu cherches quelque chose ?', vers: 'lampe' }] },
    loic: { texte: "C'est le gars qui parle pas, au carreau. Il compte les caisses. Il y en a toujours vingt-deux. Il recompte quand même.", choix: [{ t: 'Tu as travaillé au fond ?', vers: 'fond' }] },
    lampe: { texte: "Ma lampe de casque. Je l'ai vendue un hiver où ça allait pas. Elle a mon numéro dessus, le 614. Elle doit traîner sur un vaisseau, quelque part. C'est bête, mais j'aimerais bien l'éteindre moi-même.", choix: [{ t: 'Je regarderai', lien: 'cherche-lampe:oui', vers: 'merci' }] },
    merci: { texte: "Le 614. Comme juin, quatorze. C'est pas mon anniversaire, c'est juste un moyen de s'en souvenir.", choix: [] },
  } },
  ivo: { role: 'Règle les canons', debut: 'debut', retour: 'encore', n: {
    debut: { texte: "Je suis en train de compter. … Onze. Oui ? Tes tourelles ? Elles tirent trop tard. Elles le savent, c'est pour ça qu'elles font ce bruit.", choix: [{ t: 'Régler mes tourelles', vers: 'monter' }, { t: 'Tu parles aux canons ?', vers: 'parle' }] },
    encore: { texte: "Tu as tiré combien de fois depuis l'autre jour ? Non, me dis pas. Je vais le voir.", choix: [{ t: 'Régler mes tourelles', vers: 'monter' }, { t: 'Tu parles aux canons ?', vers: 'parle' }, { t: 'De quoi tenir', vers: 'etal' }] },
    monter: { atelier: 'tourelles', texte: "Je démonte, je nettoie, je remonte. Il y aura une pièce en trop à la fin. C'est normal, c'est moi qui l'enlève.", choix: [A] },
    parle: { texte: "Non. J'écoute. Un canon qui va casser, ça sonne un peu faux, un quart de ton en dessous. Mon père accordait des pianos. Il trouve que c'est le même métier.", choix: [{ t: 'Régler mes tourelles', vers: 'monter' }, A] },
    etal: { texte: "J'ai des batteries. C'est tout. Ça te va ?", choix: [{ t: 'Une batterie', cout: { ferraille: 7 }, gain: { batterie: 1 }, vers: 'ok' }, A] },
    ok: { texte: "Douze. Ah non, zut. Onze.", choix: [A] },
  } },
  // ------------------------------------------------------------------ Le Belvédère
  solene: { role: 'Regarde le ciel', debut: 'debut', retour: 'encore', n: {
    debut: { texte: "Chut. … C'est bon, elle est passée. Une comète, elle vient tous les quatre ans. Si tu parles, elle vient quand même, mais moi je rate mon relevé.", choix: [{ t: 'Régler le radar ou le scanner', vers: 'monter' }, { t: 'Qu\'est-ce que tu cherches, là-haut ?', vers: 'cherche' }] },
    encore: { texte: "Viens voir, j'ai nettoyé la grande vitre. On voit à trois jours d'ici.", choix: [{ t: 'Régler le radar ou le scanner', vers: 'monter' }, { t: 'Qu\'est-ce que tu cherches, là-haut ?', vers: 'cherche' }, { t: 'J\'ai des relevés pour toi', vers: 'releves' }] },
    monter: { atelier: 'modules:radar,scanner', texte: "Ton radar voit flou. C'est pas sa faute, on l'a monté à l'envers. Enfin, presque à l'envers.", choix: [A] },
    cherche: { texte: "Rien. C'est ce que les gens comprennent pas. Je note ce qui est là, tous les soirs. Et un soir, il manque quelque chose. Là, ça devient intéressant.", choix: [{ t: 'Et il manque quelque chose ?', vers: 'manque' }] },
    manque: { texte: "Trois étoiles, depuis l'automne. Elles sont pas éteintes : une étoile, ça s'éteint pas comme ça. Il y a quelque chose devant. Quelque chose qui bouge pas.", choix: [{ t: 'J\'ai des relevés pour toi', vers: 'releves' }, A] },
    releves: { texte: "Vrai ? Donne, donne. Plus il y a d'yeux, mieux c'est. En échange j'ai de quoi te garder en vie, c'est un bon prix pour un œil.", choix: [{ t: 'Donner 3 données', cout: { donnees: 3 }, gain: { stimpak: 2 }, vers: 'notes' }, A] },
    notes: { texte: "Oh, c'est propre, ça. Tu as noté les heures. Tu sais combien de gens notent les heures ? Toi et moi.", choix: [A] },
  } },
  abel: { role: 'Jardinier', debut: 'debut', retour: 'encore', n: {
    debut: { texte: "Marche sur les planches. Sur les planches. Voilà. C'est des fèves, elles viennent de la planète de ma grand-mère. Il reste plus que ça, de cette planète. Ça et moi.", choix: [{ t: 'Je peux respirer un peu ici ?', vers: 'air' }, { t: 'Elles donnent bien ?', vers: 'feves' }] },
    encore: { texte: "Les planches ! … Ah, c'est toi. Toi tu peux.", choix: [{ t: 'Je peux respirer un peu ici ?', vers: 'air' }, { t: 'Elles donnent bien ?', vers: 'feves' }] },
    air: { texte: "Enlève ton casque. Si, si. Respire par le nez. Ça sent la terre, tu te rappelles ? Je change tes filtres pendant ce temps, ils font pitié.", choix: [{ t: 'Changer les filtres', cout: { ferraille: 8 }, effet: { contamination: -10 }, vers: 'propre' }, { t: 'Juste respirer', id: 830, effet: { soin: 0.5 }, vers: 'propre' }] },
    propre: { texte: "Tu vois. Cinq minutes, et t'as déjà une autre tête. Reviens quand tu veux. Par les planches.", choix: [] },
    feves: { texte: "Sept cosses cette semaine. Il me faudrait d'autres graines, parce que les fèves toutes seules, elles s'ennuient. Me regarde pas comme ça, c'est vrai. Si tu en trouves sur une épave, même sèches, même vieilles.", choix: [{ t: 'Des graines, d\'accord', lien: 'cherche-graines:oui', vers: 'merci' }] },
    merci: { texte: "N'importe lesquelles. Sauf du chiendent.", choix: [] },
  } },
  ines: { role: 'Tient la poste', debut: 'debut', retour: 'encore', n: {
    debut: { texte: "Poste du Belvédère, bonjour ! Lettres, colis, et réclamations le mardi. On est pas mardi. C'est toi qui as un vaisseau ?", choix: [{ t: 'Oui, pourquoi ?', vers: 'tournee' }, { t: 'Il y a encore du courrier ?', vers: 'courrier' }] },
    encore: { texte: "Rien pour toi aujourd'hui. Mais ça viendra, tu verras. Il y a toujours quelqu'un qui finit par écrire.", choix: [{ t: 'Tu as du courrier à porter ?', vers: 'tournee' }, { t: 'J\'ai tout distribué', siLien: ['lettre-odile', 'lettre-maude', 'lettre-perrine'], lien: 'tournee-payee:oui', gain: { ferraille: 45, donnees: 4 }, vers: 'fini' }, { t: 'Il y a encore du courrier ?', vers: 'courrier' }] },
    courrier: { texte: "Plus que jamais. Quand la radio est écoutée, les gens reviennent au papier. Et le papier, faut bien que quelqu'un le porte.", choix: [{ t: 'Je peux en porter', vers: 'tournee' }] },
    tournee: { texte: "J'ai trois lettres qui traînent depuis des mois. Une pour Odile, à la Carène. Une pour Maude, à Sainte-Barbe. Et une pour Perrine, aux Halles. Mon facteur s'est marié, il veut plus sortir. Tu passes par là, non ?", choix: [{ t: 'Donne-moi les lettres', lien: 'lettres:prises', vers: 'prises' }, { t: 'Pas maintenant', vers: 'tant' }] },
    prises: { texte: "Tu me sauves. Les mouille pas, les lis pas, et si quelqu'un pleure, tu restes cinq minutes. C'est le règlement. Enfin, c'est le mien.", choix: [] },
    tant: { texte: "Elles ont attendu jusque-là. Elles sont patientes, les lettres.", choix: [] },
    fini: { texte: "Les trois ? Odile aussi ? … Oh, je suis contente. Tiens, ta paie, et un timbre. Le timbre vaut rien, mais il est joli.", choix: [] },
  } },
};
for (const q in TEXTES) Object.assign(GENS_STATIONS[q], TEXTES[q]);

// Les stations elles-mêmes, dans l'ordre où elles s'ajoutent à la Carène. dehors : ce qu'on en voit en approchant (src/lieux3d.js).
const salles = (id) => Object.entries(PLANS[id].zones).filter(([l]) => l !== 'S').map(([lettre, z]) => ({ lettre, t: z.t, l: 1, nom: z.nom, gens: Object.keys(z.gens || {}) }));
export const STATIONS_SUITE = [
  { id: 'halles', nom: 'Les Halles', genre: 'Marché couvert', station: true, plan: PLANS.halles, salles: salles('halles'),
    approche: "Un silo à grain gros comme un immeuble. Il y a des lampes de toutes les couleurs autour du quai, et une dizaine de vaisseaux amarrés n'importe comment.",
    accueil: ['PERRINE', "Les Halles, bonjour ! Mets-toi où tu trouves, mais pas devant les oignons. C'est ouvert, c'est toujours ouvert."] },
  { id: 'barbe', nom: 'Sainte-Barbe', genre: 'Fonderie', station: true, plan: PLANS.barbe, salles: salles('barbe'),
    approche: "Une vieille mine creusée dans un rocher. Une lueur rouge sort des puits, et de la fumée gèle au-dessus des cheminées.",
    accueil: ['MAUDE', "Sainte-Barbe. Approche par le bas, par en haut ça crache. Et touche à rien de rouge. Ni d'orange."] },
  { id: 'belvedere', nom: 'Le Belvédère', genre: 'Observatoire', station: true, plan: PLANS.belvedere, salles: salles('belvedere'),
    approche: "Une grande coupole en verre au bout d'un mât, avec des antennes tout autour. Derrière les vitres, on voit des plantes.",
    accueil: ['INÈS', "Ici le Belvédère, poste et observatoire. Le quai est tout petit, prenez votre temps. Et si vous allez ensuite vers la Carène, passez me voir !"] },
];
