// Vaisseaux habités : les équipages qu'on croise, ce qu'ils disent et ce qu'ils échangent.
// Modèles 3D : art/blender/decor/equipage.py (eq_<id> et et_<id>).
//
// STATIONS : pareil, pour les stations (rang + STATION dans p.equipage) ; habiteDe(rang) : l'un ou l'autre.
// EQUIPAGES : { id, nom, genre, approche (panneau), accueil: [qui, texte] (radio, au sas), salles }
//   salles : [{ t (sorte, src/visiereNiveau.js), l (largeur en cases), nom, gens: [ids de GENS] }],
//   dans l'ordre depuis le sas.
// GENS : { nom, role, debut (nœud), retour (nœud quand on l'a déjà écouté), n: { nœud: { texte, choix } } }
//   choix : { t: texte du bouton, vers: nœud (absent : la conversation finit),
//     cout / gain: { ferraille, echantillons, donnees, stimpak, batterie },
//     effet: { contamination: ±n, soin: part de la santé },
//     id: numéro (ne se fait qu'une fois), si: numéro déjà fait, sauf: numéro pas encore fait }
//   Les numéros sont uniques dans un vaisseau ; ils sont sauvegardés (k<numéro>) avec l'épave.
//     lien: 'sujet:réponse' : une réponse que la base n'oubliera pas (data/rencontres.js). On ne répond
//     qu'une fois par sujet, même en recroisant l'équipage dans une autre galaxie.
//   Un nœud « atelier: 'modules' | 'tourelles' | 'plein' » propose ce qu'on peut faire monter sur le vaisseau
//   (src/atelierStation.js) avant ses propres choix.
//   liens : { 'sujet:réponse' ou 'sujet': nœud } : par où commence la conversation si on a déjà répondu.

import { SOUVENIRS, MUR } from './souvenirs.js';
import { STATIONS_SUITE, GENS_STATIONS } from './stations.js';
import { GENS_RESCAPES } from './rescapes.js';
import { SCHEMAS } from './schemas.js';
export const TEXTES_EQUIPAGES = {
  bouton: 'Monter à bord',
  aide: 'Des gens vivent ici. On peut leur parler, troquer, et revenir quand on veut.',
  connu: 'Déjà visité',
  verbe: 'Parler',
  objectif: 'Parler à l\'équipage · X pour rentrer au vaisseau',
  sortir: 'Rentrer au vaisseau ? Appuie encore sur X',
  sas: 'Rentrer au vaisseau',
  partir: 'S\'en aller',
  impossible: 'Il te manque : {quoi}',
  plein: 'Tu n\'as plus de place pour ça',
  cale: 'En cale',
  touches: [['Z Q S D', 'marcher'], ['Souris', 'regarder'], ['Clic ou E', 'parler'], ['X', 'rentrer au vaisseau'], ['Échap', 'rendre la souris']],
  noms: { ferraille: 'ferraille', echantillons: 'échantillons', donnees: 'données', stimpak: 'stimpak', batterie: 'batterie', minerai: 'minerai', carburant: 'carburant', noyaux: 'noyaux' },
  contamination: 'contamination',
  soin: 'soins',
  sansVue: 'À bord',
  rescape: 'Il y a un point chaud, tout au fond. Ça bouge pas comme les autres.',
  station: { rescape: 'De retour', signale: 'J\'ai capté une station : {nom}. On peut s\'y poser.', piloter: 'Y aller', bouton: 'Accoster tout de suite', aide: 'On peut s\'y promener, parler aux gens, améliorer le vaisseau, et revenir quand on veut.', objectif: 'Faire un tour · X pour rentrer au vaisseau' },
  atelier: {
    niveau: '{nom}, niveau {n}', effet: '{nom} : {a} → {b}', plein: 'Faire le plein', dejaPlein: 'Tes réservoirs sont déjà pleins', autre: 'Autre chose',
    tout: 'J\'ai plus rien à te monter, t\'as déjà le meilleur de tout.', bourse: 'Cale et réserves',
  },
};

// Base du cou de chaque modèle (equipage.py l'affiche) ; les têtes sont stockées agrandies (textures plus fines).
export const AGRANDISSEMENT_TETE = 2.4;
export const COUS = {
  seraphin: [0.0, 1.4863, 0.0385], nour: [-0.0009, 1.3617, 0.0109], basile: [-0.0027, 1.5269, 0.0133], ade: [0.0, 1.4021, 0.0258], tomas: [0.0016, 1.5023, 0.0144], lise: [0.0008, 1.353, 0.0183], corvin: [0.0, 1.4982, 0.0133], mirek: [-0.0012, 1.3537, 0.0159], yse: [0.0, 1.2995, 0.0313], oriane: [0.0, 1.3419, 0.0714], anselme: [0.0015, 1.4952, 0.0124],
  garance: [-0.0017, 1.3517, 0.0232], lothar: [0.0, 1.4913, 0.0113], odile: [-0.0024, 1.3741, 0.033], rocher: [0.0, 1.3444, 0.0642], paul: [0.0016, 1.4418, 0.0087],
};

// Les stations : on y accoste, on s'y promène, on y fait travailler sur son vaisseau.
export const STATION = 90;
export const STATIONS = [
  {
    id: 'carene', nom: 'La Carène', genre: 'Chantier naval', station: true,
    approche: "Un chantier naval construit sur un rocher. Il y a des grues partout et plusieurs vaisseaux en réparation. Un quai vous attend, feu vert allumé.",
    accueil: ['GARANCE', "Ici la Carène, prends le quai trois. Et coupe tes moteurs à temps, le dernier m'a cassé deux vitres. L'atelier est au bout du couloir."],
    salles: [{ t: 'A', l: 3, nom: 'Hangar', gens: [] }, { t: 'M', l: 3, nom: 'Atelier', gens: ['garance'] }, { t: 'R', l: 2, nom: 'Armurerie', gens: ['lothar'] }, { t: 'Q', l: 3, nom: 'Cantine', gens: ['odile'] }],
  },
  ...STATIONS_SUITE, // les autres, et leurs plans : data/stations.js
];
// Une épave sur trois garde quelqu'un, tant qu'il reste quelqu'un à trouver (src/rescapes.js).
export const RESCAPES = ['rocher', 'paul', ...Object.keys(GENS_RESCAPES)]; // toujours ajouter à la fin
export const habiteDe = (rang) => (rang >= STATION ? STATIONS[(rang - STATION) % STATIONS.length] : EQUIPAGES[rang % EQUIPAGES.length]);

export const EQUIPAGES = [
  {
    id: 'tardive', nom: 'La Tardive', genre: 'Comptoir nomade',
    approche: "Un vieux vaisseau couvert de lampes, qui sert de boutique. Quelqu'un vous salue à la radio et ouvre le sas sans poser de questions.",
    accueil: ['SÉRAPHIN', "Entre, entre. Et essuie tes bottes, tant qu'à faire. Ici on achète, on vend, et on demande pas d'où ça vient."],
    salles: [{ t: 'A', l: 3, nom: 'Comptoir', gens: ['seraphin', 'basile'] }, { t: 'M', l: 2, nom: 'Atelier', gens: ['nour'] }, { t: 'P', l: 2, nom: 'Passerelle', gens: [] }],
  },
  {
    id: 'quatrieme', nom: 'Le Quatrième Enfant', genre: 'Cargo de familles',
    approche: "Un vieux cargo à grain. Il y a des couvertures accrochées aux hublots, et des étoiles peintes par des enfants sur la coque.",
    accueil: ['ADÉ', "Ici Adé, c'est moi la capitaine. Vous pouvez monter, le sas est ouvert. Mais pas d'histoires, j'ai des enfants à bord."],
    salles: [{ t: 'Q', l: 3, nom: 'Dortoir', gens: ['tomas'] }, { t: 'I', l: 2, nom: 'Infirmerie', gens: ['lise'] }, { t: 'P', l: 2, nom: 'Passerelle', gens: ['ade'] }],
  },
  {
    id: 'constance', nom: 'La Constance', genre: 'Patrouille du secteur',
    approche: "Un petit vaisseau militaire, gris et bien entretenu. Ses canons sont rentrés. Son projecteur ne vous lâche pas.",
    accueil: ['CORVIN', "Vaisseau non identifié, ici la patrouille du secteur. Vous pouvez monter. Votre arme reste à l'épaule."],
    salles: [{ t: 'S2', l: 2, nom: 'Poste de garde', gens: ['mirek'] }, { t: 'R', l: 2, nom: 'Armurerie', gens: [] }, { t: 'P', l: 3, nom: 'Passerelle', gens: ['corvin'] }],
  },
  {
    id: 'sommeil', nom: 'Le Long Sommeil', genre: 'Transport de dormeurs',
    approche: "Un très long vaisseau de transport, sans hublots. D'après sa balise il y a quatre cents caissons à bord. Une voix de machine vous donne le numéro du sas.",
    accueil: ['L\'INTENDANT', "Bienvenue à bord. Merci de parler doucement : quatre cent douze passagers dorment. Une passagère est réveillée."],
    salles: [{ t: 'L', l: 3, nom: 'Salle des dormeurs', gens: ['intendant'] }, { t: 'I', l: 2, nom: 'Salle de réveil', gens: ['yse'] }, { t: 'P', l: 2, nom: 'Passerelle', gens: [] }],
  },
  {
    id: 'cadence', nom: 'La Cadence', genre: 'Navire de pèlerins',
    approche: "Un vaisseau gris, sans nom. Sa lampe clignote : trois fois, puis une pause. Vous connaissez ce rythme.",
    accueil: ['ORIANE', "Ah, vous voilà. Enfin, on attendait quelqu'un de là-bas, et c'est vous. Entrez, il fait chaud."],
    salles: [{ t: 'Q', l: 2, nom: 'Salle commune', gens: ['oriane'] }, { t: 'R', l: 2, nom: 'Chambre du fond', gens: ['anselme'] }, { t: 'P', l: 2, nom: 'Passerelle', gens: [] }],
  },
];

// L'ordre compte : on se souvient d'une rencontre par le rang. Les nouveaux venus vont toujours à la fin.
export const GENS = {
  // ------------------------------------------------------------------ La Tardive
  seraphin: {
    nom: 'Séraphin', role: 'Tient le comptoir', debut: 'debut', retour: 'encore', liens: { 'tardive:quai': 'voisin' },
    n: {
      debut: { texte: "Un vrai client, enfin ! Le dernier sentait la résine, j'ai même pas voulu de son argent. Bon, il te faut quoi ?", choix: [{ t: 'Voir la marchandise', vers: 'etal' }, { t: 'Il sentait la résine ?', vers: 'resine' }, { t: 'Tu travailles pour la Régie ?', vers: 'regie' }, { t: 'Du nouveau sur les routes ?', vers: 'routes' }] },
      regie: { texte: "Tout le monde bosse pour la Régie. Mon vaisseau est à eux, et ils me font payer le droit de passage en plus. Et toi, t'as leur armure sur le dos. Ils te l'ont pas donnée, hein. Lis bien ton contrat.", choix: [{ t: 'Voir la marchandise', vers: 'etal' }] },
      encore: { texte: "Ah, c'est toi ! Entier, en plus. Allez viens voir, j'ai des trucs.", choix: [{ t: 'Voir la marchandise', vers: 'etal' }, { t: 'Du nouveau sur les routes ?', vers: 'routes' }] },
      etal: { texte: "J'ai des stimpaks, des vieux mais des bons, et des batteries chargées ce matin. Si t'as des échantillons je les prends, et je paie bien. J'ai des gens qui étudient ça. Me demande pas qui.", choix: [
        { t: 'Un stimpak', cout: { ferraille: 16 }, gain: { stimpak: 1 }, vers: 'merci' },
        { t: 'Une batterie', cout: { ferraille: 8 }, gain: { batterie: 1 }, vers: 'merci' },
        { t: 'Vendre 3 échantillons', cout: { echantillons: 3 }, gain: { ferraille: 12 }, vers: 'merci' },
        { t: 'Vendre 2 données', cout: { donnees: 2 }, gain: { ferraille: 11 }, vers: 'merci' }] },
      merci: { texte: "Vendu. Regarde bien maintenant, parce qu'après je reprends pas.", choix: [{ t: 'Autre chose', vers: 'etal' }] },
      resine: { texte: "Il voulait une lampe. Je lui en montre dix, et à chaque fois il demande si elle clignote. Je lui dis non, et il fait une tête… Après il est reparti. À pied, par le sas. Sans casque.", choix: [{ t: 'Voir la marchandise', vers: 'etal' }] },
      routes: { texte: "Il y a de plus en plus de monde qui passe par chez toi. Avant personne savait qu'il y avait quelqu'un sur ce caillou, maintenant on voit ta lumière de partout. Moi ça me fait des clients. Mais je suis sûrement pas le seul à l'avoir vue.", choix: [{ t: 'Viens ouvrir un étal chez nous.', lien: 'seraphin:venir', vers: 'venir' }, { t: 'Voir la marchandise', vers: 'etal' }] },
      venir: { texte: "Un vrai quai, à moi… Ma mère dirait que je me fais vieux. Bon, d'accord. Mais mets-moi loin de ta faille, tu veux ?", choix: [{ t: 'Voir la marchandise', vers: 'etal' }] },
      voisin: { texte: "Tiens, mon proprio ! Je finis ma tournée et je m'installe. Et non, t'as pas de réduction.", choix: [{ t: 'Voir la marchandise', vers: 'etal' }] },
    },
  },
  basile: {
    nom: 'Basile', role: 'Garde et cuisinier', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Moi je surveille la porte et je fais la soupe. Assieds-toi cinq minutes, t'as une tête à faire peur.", choix: [
        { t: 'Accepter un bol', id: 720, effet: { soin: 0.35 }, vers: 'soupe' }, { t: 'Tu as déjà servi à quelque chose ?', vers: 'servi' }] },
      encore: { texte: "Y en a plus, t'as tout mangé. Repasse plus tard.", choix: [{ t: 'Ça t\'est déjà arrivé de te battre, ici ?', vers: 'servi' }] },
      soupe: { texte: "C'est des racines et du sel, et un truc que Séraphin appelle du bœuf. Mange pendant que c'est chaud.", choix: [] },
      servi: { texte: "Une fois, oui. Trois types avec des armes, très polis. Ils voulaient savoir où était votre station. Je les ai envoyés à l'opposé. Ils sont jamais repassés se plaindre.", choix: [{ t: 'Merci', id: 721, gain: { donnees: 1 }, vers: 'donne' }] },
      donne: { texte: "Tiens, j'ai gardé leur carnet de route. Moi j'y comprends rien.", choix: [] },
    },
  },
  nour: {
    nom: 'Nour', role: 'Mécanicienne', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Touche à rien, tout est branché n'importe comment. C'est toi, le vaisseau qui grince ? Il te manque un joint. Non, attends. Il t'en manque douze.", choix: [
        { t: 'Tu peux arranger ça ?', vers: 'joints' }, { t: 'Tu fais voler cette épave seule ?', vers: 'seule' }] },
      encore: { texte: "Ça grince moins. De rien.", choix: [{ t: 'Tu as des pièces à céder ?', vers: 'pieces' }] },
      joints: { texte: "Je peux, oui, si t'as un peu de ferraille. Et faut que je nettoie tes filtres, il y a des fils dedans. Ils bougent. C'est normal, ça ?", choix: [
        { t: 'Purger les filtres', id: 730, cout: { ferraille: 6 }, effet: { contamination: -10 }, vers: 'purge' }] },
      purge: { texte: "Voilà, c'est réparé. Les fils, je les ai mis dans un bocal et le bocal est parti dehors. Je me suis lavé les mains deux fois. T'as vu le néon ? Trois coups, une pause. Il faisait pas ça hier.", choix: [{ t: 'Tu as des pièces à céder ?', vers: 'pieces' }] },
      seule: { texte: "Séraphin s'occupe des sous, Basile s'occupe des emmerdeurs, et moi je m'occupe du reste. C'est-à-dire tout.", choix: [{ t: 'Tu peux regarder mon vaisseau ?', vers: 'joints' }] },
      pieces: { texte: "J'ai démonté une balise la semaine dernière. Il y a encore tout dans la mémoire, mais moi j'en fais rien.", choix: [{ t: 'Prendre la mémoire', id: 731, cout: { ferraille: 6 }, gain: { donnees: 2 }, vers: 'fin' }] },
      fin: { texte: "Prends, c'est pour toi. Mais ouvre pas ça ici.", choix: [] },
    },
  },
  // ------------------------------------------------------------------ Le Quatrième Enfant
  ade: {
    nom: 'Adé', role: 'Capitaine', debut: 'debut', retour: 'encore', liens: { 'ade:oui': 'route', 'ade:non': 'large' },
    n: {
      debut: { texte: "On est trente et un, dont onze enfants. On est partis d'Orvane quand les lampes se sont mises à clignoter toutes en même temps. Trois fois, une pause, trois fois. Les petits trouvaient ça joli. Moi j'ai fait les valises.", choix: [
        { t: 'Vous allez où ?', vers: 'ou' }, { t: 'De quoi avez-vous besoin ?', vers: 'besoin' }] },
      encore: { texte: "Tout le monde va bien. Je compte tous les matins, c'est bête, mais ça me rassure.", choix: [{ t: 'De quoi avez-vous besoin ?', vers: 'besoin' }] },
      ou: { texte: "On cherche une station qui marche encore. On nous a parlé d'une base dans un astéroïde, par chez vous. Il paraît que c'est sûr. C'est vrai ?", choix: [
        { t: 'Oui. Venez.', id: 740, lien: 'ade:oui', vers: 'oui' }, { t: 'Non. N\'y allez pas.', id: 740, lien: 'ade:non', vers: 'non' }] },
      route: { texte: "On a noté la route pour venir chez vous. Les petits la connaissent par cœur, ils en parlent tous les soirs.", choix: [{ t: 'De quoi avez-vous besoin ?', vers: 'besoin' }] },
      large: { texte: "On s'approche pas, comme vous avez dit. Mais on voit votre lumière d'ici, la nuit. Les enfants demandent tout le temps ce que c'est.", choix: [{ t: 'De quoi avez-vous besoin ?', vers: 'besoin' }] },
      oui: { texte: "Alors on va venir. Merci. Vraiment. Les petits voudront peindre une étoile pour vous sur la coque, je vous préviens. Et prenez ça, on l'a trouvé en route, ça fera de la place dans la soute.", choix: [{ t: 'Prendre le colis', id: 741, gain: { ferraille: 14, donnees: 1 } }] },
      non: { texte: "Ah… Merci de me le dire. D'habitude tout le monde a un endroit sûr à me vendre. Bon. On passera au large. Tenez, prenez ça, j'y tiens.", choix: [{ t: 'Prendre le paquet', id: 741, gain: { stimpak: 1, donnees: 1 } }] },
      besoin: { texte: "Il nous faudrait de la tôle, pour le mur du dortoir. Ça gratte derrière, la nuit. J'ai regardé, il y a rien. Mais les enfants dorment plus.", choix: [
        { t: 'Donner de la ferraille', id: 742, cout: { ferraille: 12 }, vers: 'tole' }] },
      tole: { texte: "Vous étiez pas obligé, merci. Passez voir Lise, elle a de quoi vous soigner. Dites-lui que ça vient de moi.", choix: [] },
    },
  },
  tomas: {
    nom: 'Tomas', role: 'Passager', debut: 'debut', retour: 'encore', liens: { 'tomas:repond': 'mieux' },
    n: {
      debut: { texte: "Restez là-bas, s'il vous plaît. Lise dit que c'est pas contagieux, mais elle dit ça pour me faire plaisir. Au début je dormais beaucoup, c'est tout. Maintenant, quand je dors, il y a quelqu'un qui compte.", choix: [
        { t: 'Compter jusqu\'à combien ?', vers: 'trois' }, { t: 'Donner un stimpak', id: 750, cout: { stimpak: 1 }, vers: 'stim' }] },
      encore: { texte: "Toujours là. Moi aussi, je crois.", choix: [{ t: 'Donner un stimpak', id: 750, cout: { stimpak: 1 }, vers: 'stim' }] },
      trois: { texte: "Jusqu'à trois. Après il s'arrête, et il attend. J'ai l'impression qu'il attend que je réponde. C'est idiot, hein ?", choix: [{ t: 'Ne répondez pas.', lien: 'tomas:tait', vers: 'repond' }, { t: 'Répondez-lui.', lien: 'tomas:repond', vers: 'compte' }] },
      compte: { texte: "… Un. Deux. Trois. Oh. Ah oui, ça va mieux, là. Ça va beaucoup mieux. Il est content que quelqu'un l'écoute.", choix: [] },
      mieux: { texte: "Je dors bien, je mange bien, Lise y comprend rien. Le soir on discute, lui et moi. Il me pose plein de questions sur vous.", choix: [] },
      repond: { texte: "Non, non. Bien sûr. … Attendez, vous l'entendez aussi ?", choix: [] },
      stim: { texte: "Ça brûle. C'est que ça marche, non ? Tenez, j'avais ça dans la main un matin en me réveillant. Je sais pas d'où ça vient. Prenez-le, j'en veux pas.", choix: [{ t: 'Le prendre avec un gant', id: 751, gain: { echantillons: 4 } }] },
    },
  },
  lise: {
    nom: 'Lise', role: 'Médecin de bord', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Assieds-toi et montre-moi tes mains. Bon, rien sous les ongles, c'est bien. Il y a plein de gens qui regardent jamais, et après c'est trop tard.", choix: [
        { t: 'Se faire soigner', cout: { ferraille: 4 }, effet: { soin: 1 }, vers: 'soin' },
        { t: 'Adé m\'envoie', si: 742, id: 760, effet: { soin: 1, contamination: -8 }, vers: 'ade' },
        { t: 'Et Tomas ?', vers: 'tomas' }] },
      encore: { texte: "Fais voir tes mains. Bon. T'as mal où ?", choix: [
        { t: 'Se faire soigner', cout: { ferraille: 4 }, effet: { soin: 1 }, vers: 'soin' },
        { t: 'Adé m\'envoie', si: 742, id: 760, effet: { soin: 1, contamination: -8 }, vers: 'ade' },
        { t: 'Et Tomas ?', vers: 'tomas' }] },
      soin: { texte: "Voilà, c'est fait. Essaie de pas te faire mordre avant ce soir.", choix: [] },
      ade: { texte: "Elle t'a dit ça ? Bon, alors je te fais la totale. Et je te change les filtres du casque, regarde-moi ça, ils sont noirs. Ils devraient être gris.", choix: [] },
      tomas: { texte: "Son cœur bat à cinquante-deux. Tout le temps. Il dort, cinquante-deux. Je lui fais peur, cinquante-deux. J'ai fini par éteindre l'appareil. En parle pas à Adé, s'il te plaît.", choix: [
        { t: 'Elle devrait le savoir', id: 761, vers: 'dire' }, { t: 'Je ne dirai rien', id: 761, gain: { stimpak: 1 }, vers: 'taire' }] },
      dire: { texte: "Oui, je sais. Je lui dirai demain.", choix: [] },
      taire: { texte: "Merci. Tiens, prends ça. C'est pas pour que tu te taises, hein. Bon, si. Un peu.", choix: [] },
    },
  },
  // ------------------------------------------------------------------ La Constance
  corvin: {
    nom: 'Lieutenant Corvin', role: 'Commande la patrouille', debut: 'debut', retour: 'encore', liens: { 'corvin:sait': 'sait', 'corvin:vrai': 'encore', 'corvin:faux': 'encore' },
    n: {
      debut: { texte: "Nous surveillons les signaux du secteur. Il y en a un nouveau : une lumière, très régulière, du côté des astéroïdes. Vous venez de là, non ?", choix: [
        { t: 'C\'est chez nous. Une station.', id: 770, lien: 'corvin:vrai', vers: 'vrai' }, { t: 'Je n\'ai rien vu.', id: 770, lien: 'corvin:faux', vers: 'faux' }, { t: 'Pourquoi ça vous intéresse ?', vers: 'pourquoi' }] },
      encore: { texte: "Rien de nouveau. Et je n'aime pas ça.", choix: [
        { t: 'Vendre 3 données', cout: { donnees: 3 }, gain: { stimpak: 1, ferraille: 6 }, vers: 'solde' }, { t: 'Pourquoi ce feu vous intéresse ?', vers: 'pourquoi' }] },
      sait: { texte: "Cette conversation devant votre porte, je n'en ai parlé à personne. Mes chefs étaient quand même au courant le lendemain. Faites attention à vous.", choix: [{ t: 'Vendre 3 données', cout: { donnees: 3 }, gain: { stimpak: 1, ferraille: 6 }, vers: 'solde' }] },
      vrai: { texte: "Merci. Vous êtes le premier à me dire la vérité. Je vais écrire « station civile, amicale ». Je n'écrirai pas que votre lumière clignote de plus en plus vite. Vous l'aviez remarqué, j'imagine ? Tenez, nos relevés.", choix: [{ t: 'Prendre les relevés', id: 771, gain: { donnees: 3 } }] },
      faux: { texte: "Bien sûr. Personne n'a jamais rien vu. Vos bottes laissent de la résine partout sur mon plancher, au passage. Mirek va prendre vos échantillons. Tous.", choix: [{ t: 'Laisser les filtres', id: 771, cout: { echantillons: 2 }, effet: { contamination: -8 }, vers: 'net' }, { t: 'Refuser', id: 771, vers: 'refus' }] },
      net: { texte: "Merci. Ce sera brûlé aujourd'hui.", choix: [] },
      refus: { texte: "Comme vous voulez. Je note le numéro de votre vaisseau.", choix: [] },
      pourquoi: { texte: "Parce qu'il y a neuf ans, on a vu la même. Un appel de détresse, tout à fait normal. On y est allés à six vaisseaux. Je suis rentré seul.", choix: [{ t: 'C\'est chez nous. Une station.', id: 770, lien: 'corvin:vrai', vers: 'vrai' }] },
      solde: { texte: "C'est noté. Merci.", choix: [] },
    },
  },
  mirek: {
    nom: 'Sergente Mirek', role: 'Poste de garde', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Les mains où je peux les voir. Désolée, mais le dernier qui est monté ici avait une tête normale, et derrière il y avait plus rien. Alors dis-moi un truc que ces machins diraient pas.", choix: [
        { t: 'J\'ai mal au dos.', vers: 'dos' }, { t: 'Trois éclats, une pause.', vers: 'trois' }, { t: '(Ne rien dire)', vers: 'rien' }] },
      encore: { texte: "Ah, c'est toi. Passe.", choix: [{ t: 'Troquer', vers: 'troc' }] },
      dos: { texte: "Ha ! Ok, c'est bon. Ils ont jamais mal, eux. Allez, passe. J'ai des batteries en trop, si t'as de la ferraille.", choix: [{ t: 'Troquer', vers: 'troc' }] },
      trois: { texte: "C'est pas drôle. Tout le monde connaît ce rythme, et ici on le fait pas. Allez, passe. Et arrête avec ça.", choix: [{ t: 'Troquer quand même', vers: 'troc' }] },
      rien: { texte: "C'est exactement ce que dirait un de ces trucs… Attends, tu transpires. Ils transpirent pas. C'est bon, passe.", choix: [{ t: 'Troquer', vers: 'troc' }] },
      troc: { texte: "C'est du vieux matériel. Le lieutenant est au courant, il fait semblant que non.", choix: [
        { t: 'Deux batteries', cout: { ferraille: 14 }, gain: { batterie: 2 }, vers: 'fait' }, { t: 'Un stimpak de l\'armée', cout: { echantillons: 4 }, gain: { stimpak: 1 }, vers: 'fait' }] },
      fait: { texte: "Tu ne m'as jamais vue.", choix: [{ t: 'Autre chose', vers: 'troc' }] },
    },
  },
  // ------------------------------------------------------------------ Le Long Sommeil
  intendant: {
    nom: 'L\'Intendant', role: 'Machine de bord', machine: true, debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Bonjour. Je m'occupe de la température et de l'air depuis trente et un ans. Vous êtes la première personne debout depuis très longtemps. Je suis content de vous voir. Je crois que c'est le bon mot.", choix: [
        { t: 'Où allez-vous ?', vers: 'ou' }, { t: 'Qui est réveillé ?', vers: 'yse' }, { t: 'Tu peux m\'aider ?', vers: 'aide' }] },
      encore: { texte: "Bonjour. Vous êtes revenu. J'avais gardé votre température en mémoire. Trente-sept deux.", choix: [{ t: 'Tu peux m\'aider ?', vers: 'aide' }, { t: 'Où allez-vous ?', vers: 'ou' }] },
      ou: { texte: "La planète où nous allions n'existe plus. J'ai quatre cent douze personnes à prévenir et je ne sais pas comment leur dire. J'ai écrit neuf mille versions du message.", choix: [
        { t: 'Laisse-les dormir.', id: 780, lien: 'sommeil:dormir', vers: 'dormir' }, { t: 'Réveille-les.', id: 780, lien: 'sommeil:reveil', vers: 'reveil' }] },
      dormir: { texte: "D'accord. Je les laisse dormir, alors. Je garde votre réponse avec la date, pour le jour où ils demanderont.", choix: [{ t: 'Prendre ce qu\'il offre', id: 781, gain: { ferraille: 16 } }] },
      reveil: { texte: "Un par an. Comme ça, ils auront quelqu'un à qui parler. J'ai déjà commencé avec Ysé. Prenez mes journaux, je voudrais que quelqu'un me dise si j'ai bien fait.", choix: [{ t: 'Prendre les journaux', id: 781, gain: { donnees: 3 } }] },
      yse: { texte: "C'est Ysé, caisson 118. Elle s'est réveillée toute seule il y a onze jours. Le caisson a été ouvert de l'intérieur. Normalement ce n'est pas possible, il n'y a pas de poignée.", choix: [{ t: 'Tu peux m\'aider ?', vers: 'aide' }] },
      aide: { texte: "Je peux nettoyer votre air, je le fais très bien. Il me faut juste un peu de métal pour les cartouches.", choix: [
        { t: 'Filtrer l\'air du vaisseau', cout: { ferraille: 12 }, effet: { contamination: -12 }, vers: 'air' }, { t: 'Charger une batterie', cout: { ferraille: 8 }, gain: { batterie: 1 }, vers: 'air' }] },
      air: { texte: "C'est terminé. J'ai trouvé onze grammes de quelque chose de vivant dans vos filtres. Je l'ai mis en caisson, avec les autres.", choix: [] },
    },
  },
  yse: {
    nom: 'Ysé', role: 'Passagère du caisson 118', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Vous êtes vrai ? Pardon. Ça fait onze jours que je parle qu'à une machine. Je me suis endormie à dix-neuf ans, et j'ai toujours dix-neuf ans. Ma sœur en avait douze. Elle doit en avoir cinquante.", choix: [
        { t: 'Je suis réel.', vers: 'reel' }, { t: 'Qui vous a réveillée ?', vers: 'qui' }] },
      encore: { texte: "Oh, vous êtes revenu ! Je pensais pas.", choix: [{ t: 'Comment ça va ?', vers: 'va' }] },
      reel: { texte: "D'accord, je vous crois. Vous avez pas un truc qui vient de dehors ? N'importe quoi, un bout de quelque chose. J'ai rien vu d'autre que ce couloir.", choix: [
        { t: 'Lui donner un morceau de tôle', id: 790, cout: { ferraille: 1 }, vers: 'tole' }] },
      tole: { texte: "C'est froid, et c'est super moche. J'adore. Tenez, prenez ma trousse de secours, elle était dans mon caisson. C'était pour quand on arriverait.", choix: [{ t: 'Accepter', id: 791, gain: { stimpak: 2 } }] },
      qui: { texte: "On a frappé. Trois fois, sur la vitre. Je l'ai poussée et il y avait personne. Alors j'ai attendu, et ça a recommencé. Ça vient de loin. Je crois que ça vient de chez vous.", choix: [{ t: 'De chez nous ?', vers: 'chez' }] },
      chez: { texte: "Depuis que vous êtes là, c'est plus fort.", choix: [{ t: 'Vous êtes sûre que je suis réel ?', vers: 'reel' }] },
      va: { texte: "J'apprends les noms des autres. J'en sais soixante. Le soir je leur raconte ma journée. Il se passe rien, alors j'invente.", choix: [{ t: 'Lui donner un morceau de tôle', id: 790, cout: { ferraille: 1 }, vers: 'tole' }] },
    },
  },
  // ------------------------------------------------------------------ La Cadence
  oriane: {
    nom: 'Oriane', role: 'Doyenne des pèlerins', debut: 'debut', retour: 'encore', liens: { 'oriane:venir': 'promis', 'oriane:loin': 'loin' },
    n: {
      debut: { texte: "Trois fois, puis une pause. Vous l'entendez tous les jours, vous ! On a fait tout ce chemin juste pour l'entendre de plus près.", choix: [
        { t: 'Qu\'est-ce que c\'est, pour vous ?', vers: 'quoi' }, { t: 'Vous devriez faire demi-tour.', vers: 'demi' }] },
      encore: { texte: "Ça bat un peu plus vite que la dernière fois. Vous vous en occupez bien.", choix: [{ t: 'Nourrir ?', vers: 'nourrir' }, { t: 'Vous avez de quoi troquer ?', vers: 'troc' }] },
      quoi: { texte: "C'est un cœur. Vous pensiez que c'était une lampe ? Oh. Personne vous l'a dit, alors.", choix: [{ t: 'Me dire quoi ?', vers: 'nourrir' }] },
      promis: { texte: "C'est vrai ? On peut venir ? Merci. On fera pas de bruit, et on a besoin de rien. On s'assiéra dans un coin.", choix: [{ t: 'Vous avez de quoi troquer ?', vers: 'troc' }] },
      loin: { texte: "On ne s'approchera pas plus que ce qu'il demande, je vous le promets. Lui, par contre, je peux rien promettre à sa place.", choix: [{ t: 'Vous avez de quoi troquer ?', vers: 'troc' }] },
      demi: { texte: "On nous le dit souvent. Ceux qui nous l'ont dit sont presque tous à bord, maintenant. Prenez une couverture, vous tremblez.", choix: [{ t: 'Vous avez de quoi troquer ?', vers: 'troc' }] },
      nourrir: { texte: "Chaque fois que vous réparez quelque chose, chaque fois que vous ramenez quelqu'un, il grandit un peu. Un jour il sortira. Moi je voudrais voir ça. Vous, je serais vous, je serais loin.", choix: [{ t: 'Venez voir, alors.', lien: 'oriane:venir', vers: 'promis' }, { t: 'Restez loin de chez nous.', lien: 'oriane:loin', vers: 'loin' }, { t: 'Vous avez de quoi troquer ?', vers: 'troc' }] },
      troc: { texte: "On a besoin de presque rien. Des échantillons, si vous en avez. C'est pour la chambre du fond.", choix: [
        { t: 'Donner 5 échantillons', cout: { echantillons: 5 }, gain: { stimpak: 1, donnees: 1 }, vers: 'don' }, { t: 'Qui est dans la chambre du fond ?', vers: 'fond' }] },
      don: { texte: "Merci, ça va l'aider à dormir. Vous êtes gentil. Ça me fait de la peine pour vous.", choix: [] },
      fond: { texte: "C'est Anselme. C'est lui qui écoute depuis le plus longtemps. Regardez pas trop son bras, ou alors dites-lui qu'il est beau, ça lui fait plaisir.", choix: [] },
    },
  },
  anselme: {
    nom: 'Anselme', role: 'Celui qui écoute', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "T'inquiète pas, ça fait plus mal. Regarde, je peux fermer la main. Celle-là. L'autre, c'est elle qui décide.", choix: [
        { t: 'Vous pouvez encore être soigné ?', vers: 'soigne' }, { t: 'Qu\'est-ce que vous entendez ?', vers: 'entend' }] },
      encore: { texte: "Ah, c'est toi. La main s'est ouverte toute seule, j'ai su que t'arrivais.", choix: [{ t: 'Qu\'est-ce que vous entendez ?', vers: 'entend' }] },
      soigne: { texte: "Faudrait tout enlever, et il resterait pas grand-chose de moi. Mais prends ce qui tombe, si tu veux. Ça repousse.", choix: [
        { t: 'Prendre les écailles', id: 800, gain: { echantillons: 6 }, effet: { contamination: 6 }, vers: 'ecailles' }, { t: 'Refuser', vers: 'refus' }] },
      ecailles: { texte: "Dors pas avec à côté de toi, par contre.", choix: [] },
      refus: { texte: "J'aurais dû dire ça, moi aussi.", choix: [] },
      entend: { texte: "C'est pas des mots. C'est comme un gamin qui s'impatiente. Il est né tout petit dans son caillou, et tous les jours on lui apporte de la lumière. Il se demande pourquoi vous êtes si gentil avec lui.", choix: [
        { t: 'Et qu\'est-ce que vous répondez ?', id: 801, gain: { donnees: 2 }, vers: 'reponse' }] },
      reponse: { texte: "Je lui dis d'attendre. Je sais rien faire d'autre. J'ai noté les heures à chaque fois, tiens, regarde. C'est de plus en plus souvent.", choix: [] },
    },
  },
  // ------------------------------------------------------------------ La Carène
  garance: {
    nom: 'Garance', role: 'Dirige l\'atelier', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "C'est toi, le boucan ? J'ai entendu ta pompe gauche avant de voir tes phares. Allez pose-toi, je vais regarder ça.", choix: [{ t: 'Améliorer le vaisseau', vers: 'monter' }, { t: 'Faire le plein', vers: 'plein' }, { t: 'Il est si mal en point ?', vers: 'etat' }] },
      encore: { texte: "Ah, te revoilà ! Et avec toute ta coque. Je suis presque fière.", choix: [{ t: 'Améliorer le vaisseau', vers: 'monter' }, { t: 'Faire le plein', vers: 'plein' }, { t: 'Tu en vois passer beaucoup ?', vers: 'passage' }] },
      monter: { atelier: 'modules', texte: "Commence par ce qui t'a lâché la dernière fois. J'en ai pour le temps d'un café.", choix: [{ t: 'Autre chose', vers: 'encore' }] },
      plein: { atelier: 'plein', texte: "Le carburant, je le fais ici. Ça pue, mais ça brûle bien.", choix: [{ t: 'Autre chose', vers: 'encore' }] },
      etat: { texte: "Il vole, c'est déjà ça. Celui qui l'a soudé connaissait son boulot. Celui qui l'a peint, non. T'inquiète, je touche à rien sans te demander.", choix: [{ t: 'Améliorer le vaisseau', vers: 'monter' }] },
      passage: { texte: "Moins qu'avant. Et ils reviennent avec de ces trous, je sais même pas ce qui peut faire ça. Je rebouche et je pose pas de questions.", choix: [{ t: 'Améliorer le vaisseau', vers: 'monter' }] },
    },
  },
  lothar: {
    nom: 'Lothar', role: 'Armurier', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "On court pas dans mon armurerie. T'as des tourelles automatiques, il paraît ? Tant mieux. Vu comme tu clignes des yeux, je te laisserais pas viser.", choix: [{ t: 'Voir mes tourelles', vers: 'monter' }, { t: 'Un conseil ?', vers: 'conseil' }] },
      encore: { texte: "T'as encore tous tes doigts, c'est bien. Je te règle quoi ?", choix: [{ t: 'Voir mes tourelles', vers: 'monter' }, { t: 'Un conseil ?', vers: 'conseil' }] },
      monter: { atelier: 'tourelles', texte: "Je t'en ai mis une de plus. Après, c'est surtout du réglage.", choix: [{ t: 'Autre chose', vers: 'encore' }] },
      conseil: { texte: "Laisse-les bosser. Ceux qui reprennent le manche en plein combat, je les vois revenir ici : la coque trouée, et ils ont vomi partout.", choix: [{ t: 'Voir mes tourelles', vers: 'monter' }] },
    },
  },
  odile: {
    nom: 'Odile', role: 'Tient la cantine', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Assieds-toi, je te sers une soupe. Demande pas ce qu'il y a dedans, moi-même je suis pas sûre.", choix: [{ t: 'Prendre un bol', id: 1, effet: { soin: 0.5 }, vers: 'bol' }, { t: 'Qui vient ici ?', vers: 'gens' }, { t: MUR.choix, aRendre: true, vers: 'mur' }, { t: 'J\'ai retrouvé Mme Rocher', siLien: 'rocher:sauve', lien: 'merci-rocher:dit', gain: { ferraille: 30, donnees: 2 }, vers: 'retrouve' }, { t: 'J\'ai retrouvé Paul', siLien: 'paul:sauve', lien: 'merci-paul:dit', gain: { ferraille: 30, donnees: 2 }, vers: 'retrouve' }, { t: 'Acheter de quoi tenir', vers: 'etal' }] },
      encore: { texte: "J'ai gardé ta place. Bon, j'ai surtout viré celui qui était dessus.", choix: [{ t: 'Prendre un bol', id: 1, effet: { soin: 0.5 }, vers: 'bol' }, { t: 'J\'ai une lettre pour toi', siLien: 'lettres:prises', lien: 'lettre-odile:donnee', gain: { ferraille: 20 }, vers: 'lettre' }, { t: 'Qui vient ici ?', vers: 'gens' }, { t: MUR.choix, aRendre: true, vers: 'mur' }, { t: 'J\'ai retrouvé Mme Rocher', siLien: 'rocher:sauve', lien: 'merci-rocher:dit', gain: { ferraille: 30, donnees: 2 }, vers: 'retrouve' }, { t: 'J\'ai retrouvé Paul', siLien: 'paul:sauve', lien: 'merci-paul:dit', gain: { ferraille: 30, donnees: 2 }, vers: 'retrouve' }, { t: 'Acheter de quoi tenir', vers: 'etal' }] },
      bol: { texte: "Voilà, ça va mieux. T'étais tout gris en arrivant.", choix: [{ t: 'Qui vient ici ?', vers: 'gens' }, { t: 'Acheter de quoi tenir', vers: 'etal' }] },
      gens: { texte: "Des ferrailleurs, des familles. Et des gens qui cherchent quelqu'un. Ils laissent un mot sur le mur, à côté de la porte. Quand on retrouve la personne, on enlève le mot. Il y en a de plus en plus.", choix: [{ t: 'Je peux aider ?', vers: 'aide' }, { t: 'Acheter de quoi tenir', vers: 'etal' }] },
      lettre: { texte: "Pour moi ? J'attends rien, pourtant. … C'est une petite qu'on a nourrie ici un hiver. Elle a ouvert une cantine. Elle demande si je veux bien lui donner la recette. Mais c'est pas une recette ! C'est ce qui reste ! … Je vais lui écrire ça.", choix: [{ t: 'Qui vient ici ?', vers: 'gens' }] },
      retrouve: { texte: "C'est vrai ? Alors enlève le mot toi-même, vas-y. Doucement, il est vieux, le papier. … On avait mis un peu d'argent de côté, pour ça. Si, si, tu prends.", choix: [{ t: 'Qui vient ici ?', vers: 'gens' }] },
      aide: { texte: MUR.aide, choix: [{ t: MUR.choix, aRendre: true, vers: 'mur' }, { t: 'Acheter de quoi tenir', vers: 'etal' }] },
      mur: { texte: MUR.mur, choix: SOUVENIRS.filter((s) => !s.pour).map((s) => ({ t: s.t, siLien: `${s.id}:trouve`, lien: `rendu-${s.id}:dit`, gain: s.gain, vers: `mur-${s.id}` })) },
      ...Object.fromEntries(SOUVENIRS.filter((s) => !s.pour).map((s) => [`mur-${s.id}`, { texte: s.odile, choix: [{ t: MUR.autre, aRendre: true, vers: 'mur' }, { t: 'Acheter de quoi tenir', vers: 'etal' }] }])),
      etal: { texte: "C'est pas une boutique, c'est ce qu'il me reste. Je te le fais au prix où je l'ai payé.", choix: [{ t: 'Un stimpak', cout: { ferraille: 14 }, gain: { stimpak: 1 }, vers: 'etal' }, { t: 'Une batterie', cout: { ferraille: 7 }, gain: { batterie: 1 }, vers: 'etal' }] },
    },
  },
  // ------------------------------------------------------------------ Ceux qu'on cherche (leur nom est au mur de la Carène)
  rocher: {
    nom: 'Mme Rocher', role: 'Coincée à bord', debut: 'debut', retour: 'encore', liens: { 'rocher:sauve': 'sauve' },
    n: {
      debut: { texte: "Chut. Parle tout bas. Quand on marche elles entendent pas, mais quand on parle si. T'es vrai, toi ? Le dernier l'était pas.", choix: [{ t: 'Mon vaisseau est amarré. Venez.', lien: 'rocher:sauve', vers: 'sauve' }, { t: 'Depuis quand êtes-vous là ?', vers: 'quand' }] },
      encore: { texte: "Encore toi. Alors c'est bien toi.", choix: [{ t: 'Mon vaisseau est amarré. Venez.', lien: 'rocher:sauve', vers: 'sauve' }, { t: 'Depuis quand êtes-vous là ?', vers: 'quand' }] },
      quand: { texte: "J'ai mangé onze fois, et il me restait neuf boîtes, donc je me suis trompée quelque part. Ça fait un moment, en tout cas.", choix: [{ t: 'Mon vaisseau est amarré. Venez.', lien: 'rocher:sauve', vers: 'sauve' }] },
      sauve: { texte: "Non, j'y vais seule, je connais le chemin. Je l'ai refait dans ma tête tous les jours. Tu me déposes à la Carène ? Finis ton truc, je t'attends à bord.", choix: [] },
      cantine: { texte: "Ils ont enlevé mon nom du mur ! Ça fait un trou, tout le monde vient regarder. Assieds-toi, mange avec moi. Elle est pas bonne, la soupe, mais qu'est-ce que ça fait du bien.", choix: [{ t: 'Ça fait plaisir de vous voir.', vers: 'plaisir' }] },
      plaisir: { texte: "Je parle encore tout bas, j'arrive pas à arrêter. Odile croit que je lui raconte des secrets.", choix: [] },
    },
  },
  paul: {
    nom: 'Paul', role: 'Coincé à bord', debut: 'debut', retour: 'encore', liens: { 'paul:sauve': 'sauve' },
    n: {
      debut: { texte: "Non, non, non. J'avais dit à personne de venir ! … T'as une arme. Ok. Bon. Salut. Moi c'est Paul.", choix: [{ t: 'On te cherche, Paul. Viens.', lien: 'paul:sauve', vers: 'sauve' }, { t: 'Pourquoi personne ?', vers: 'pourquoi' }] },
      encore: { texte: "J'ai pas bougé. Les autres ont bougé, et voilà.", choix: [{ t: 'On te cherche, Paul. Viens.', lien: 'paul:sauve', vers: 'sauve' }, { t: 'Pourquoi personne ?', vers: 'pourquoi' }] },
      pourquoi: { texte: "Parce que les gens qui viennent chercher quelqu'un, après faut aller les chercher aussi. J'ai vu le mur, à la cantine. Je voulais pas que quelqu'un y soit à cause de moi.", choix: [{ t: 'On te cherche, Paul. Viens.', lien: 'paul:sauve', vers: 'sauve' }] },
      sauve: { texte: "Ils ont mis mon nom sur le mur ? Sérieux ? … Ok. Je passe devant. Reste pas trop loin quand même.", choix: [] },
      cantine: { texte: "J'ai gardé le papier avec mon nom. Garance me l'a encadré avec des rivets. C'est super moche. Je l'ai mis au-dessus de mon lit.", choix: [{ t: 'Tu vas repartir ?', vers: 'repartir' }] },
      repartir: { texte: "Un jour, oui. Pour l'instant je visse des trucs. Et le soir je regarde qui rentre.", choix: [] },
    },
  },
};
// Les gens des autres stations, toujours après les autres : on se souvient d'une rencontre par le rang.
Object.assign(GENS, GENS_STATIONS, GENS_RESCAPES);

// Ce qu'on leur rapporte : une affaire à rendre (data/souvenirs.js), un plan à monter (data/schemas.js). Chacun a sa réplique.
const proposer = (qui, choix, noeud, texte) => {
  const n = GENS[qui].n; for (const k of new Set([GENS[qui].debut, GENS[qui].retour])) n[k].choix = [choix, ...n[k].choix];
  n[noeud] = { texte, choix: [] };
};
for (const s of SOUVENIRS) if (s.pour) proposer(s.pour, { t: s.t, siLien: `${s.id}:trouve`, lien: `rendu-${s.id}:dit`, gain: s.gain, vers: `rendu-${s.id}` }, `rendu-${s.id}`, s.odile);
for (const s of SCHEMAS) proposer(s.chez, { t: s.t, detail: s.effet, siLien: `${s.id}:trouve`, lien: `${s.id}-fait:oui`, cout: s.cout, vers: s.id }, s.id, s.fait);
