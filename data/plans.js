// Plans retrouvés du Phare vivant (étape « Phare vivant », 21 décembre). Aucune logique ici :
// src/phareVivant.js lit ces valeurs. À ne pas confondre avec les plans de vaisseau d'EV
// (etat.plans, « plan.xxx ») : ceux-ci rouvrent une salle du Phare.
//
// Un plan se retrouve dans l'épave clé d'un secteur (objectif : id d'un objectif de
// data/secteurs.js, l'épave abordée et fouillée entièrement). Retrouvé, il apparaît au Phare
// (fenêtre du Phare) ; le construire paie cout dans les réserves du Phare et rouvre son
// emplacement (data/phareVivant.js).
//
// - cout : ressources des réserves du Phare (ferraille, minerai, echantillons, donnees, noyaux).
// - effet : ce que la salle rouvre, en clair. bonus : modificateurs (source « phare ») ;
//   recolte : ressources versées aux réserves à chaque retour au Phare.
// - bientot : true = affiché, mais pas encore constructible (le rayon tracteur viendra avec
//   l'étape des quais).
// - journal : la ligne du journal du Phare quand la salle est rouverte.

export const PLANS = [
  {
    id: 'serre', nom: 'Serre hydroponique', objectif: 's1b-epave',
    description: "Des bacs de culture sous lampes, pour que le Phare cesse de vivre de ce qu'on rapporte.",
    indice: "Dans les soutes de la barge Kessel, à Orra Brisée.",
    emplacement: 'serre',
    cout: { ferraille: 40, minerai: 25, echantillons: 6 },
    effet: 'Quatre échantillons poussent à chaque retour au Phare.',
    recolte: { echantillons: 4 },
    journal: "La serre rallume ses lampes. Ce qui pousse dans les bacs n'est pas tout à fait vert.",
  },
  {
    id: 'bloc-medical', nom: 'Bloc médical', objectif: 's2b-epave',
    description: 'Une table, des scialytiques, des scies propres. Le bloc où le Phare recousait ses récupérateurs.',
    indice: 'Dans la navette du capitaine, aux Quais noyés.',
    emplacement: 'bloc',
    cout: { ferraille: 60, minerai: 40, echantillons: 10, donnees: 4 },
    effet: 'Kael a 10 % de points de vie en plus.',
    bonus: { pvHeros: 10 },
    journal: 'Le bloc médical est rouvert. On a lavé la table deux fois.',
  },
  {
    id: 'generateur', nom: 'Générateur auxiliaire', objectif: 's2c-epave',
    description: 'Un second cœur pour le Phare. Assez de courant pour gonfler le bouclier du vaisseau à quai.',
    indice: 'Dans la frégate Sans-Nom, à Drahn-9.',
    emplacement: 'generateur',
    cout: { ferraille: 80, minerai: 60, donnees: 6 },
    effet: 'Le bouclier du vaisseau gagne 10 %.',
    bonus: { bouclierMax: 10 },
    journal: 'Le générateur auxiliaire tourne. Les murs vibrent, et pour la première fois depuis longtemps, il fait chaud.',
  },
  {
    id: 'lentille', nom: 'Lentille de lanterne', objectif: 's3b-epave',
    description: 'Une lentille taillée pour la lanterne du Phare. Elle porte la lumière bien plus loin.',
    indice: 'Dans le chasseur de primes, à Hélice-Grise.',
    emplacement: 'lanterne',
    cout: { ferraille: 100, minerai: 80, donnees: 10 },
    effet: 'Le radar du vaisseau porte 20 % plus loin.',
    bonus: { radarPortee: 20 },
    journal: "La nouvelle lentille est en place. Le faisceau touche des choses qu'on ne voyait pas. Elles l'ont vu aussi.",
  },
  {
    id: 'rayon-tracteur', nom: 'Rayon tracteur', objectif: 's4a-epave',
    description: 'Un projecteur de champ capable de remorquer une épave entière jusqu\'au Phare.',
    indice: "Dans le vaisseau amiral de la flotte de l'aube, au Dernier Feu.",
    emplacement: 'quai',
    cout: { ferraille: 150, minerai: 120, donnees: 15, noyaux: 2 },
    effet: 'Remorquer une épave légendaire jusqu\'au quai du Phare.',
    bientot: true,
    journal: 'Le rayon tracteur est monté. Le quai attend.',
  },
];
