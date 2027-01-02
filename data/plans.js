// Plans retrouvés de la base vivant (étape « Vie de la base », 21 décembre). Aucune logique ici :
// src/phareVivant.js lit ces valeurs. À ne pas confondre avec les plans de vaisseau d'EV
// (etat.plans, « plan.xxx ») : ceux-ci rouvrent une salle de la base.
//
// Un plan se retrouve dans l'épave clé d'un secteur (objectif : id d'un objectif de
// data/secteurs.js, l'épave abordée et fouillée entièrement). Retrouvé, il apparaît à la base
// (fenêtre de la base) ; le construire paie cout dans les réserves de la base et rouvre son
// emplacement (data/phareVivant.js).
//
// - cout : ressources des réserves de la base (ferraille, minerai, echantillons, donnees, noyaux).
// - effet : ce que la salle rouvre, en clair. bonus : modificateurs (source « phare ») ;
//   recolte : ressources versées aux réserves à chaque retour à la base.
// - journal : la ligne du journal de la base quand la salle est rouverte.

export const PLANS = [
  {
    id: 'serre', nom: 'Serre hydroponique', objectif: 's1b-epave',
    description: "Des bacs pour faire pousser à manger, avec des lampes au-dessus.",
    indice: "Dans les soutes de la barge Kessel, à Orra Brisée.",
    emplacement: 'serre',
    cout: { ferraille: 40, minerai: 25, echantillons: 6 },
    effet: 'Quatre échantillons poussent à chaque retour à la base.',
    recolte: { echantillons: 4 },
    journal: "Les lampes de la serre sont allumées. Ça pousse. C'est pas tout à fait vert, mais ça pousse.",
  },
  {
    id: 'bloc-medical', nom: 'Bloc médical', objectif: 's2b-epave',
    description: 'Une table, de bonnes lampes, des scies propres. C\'est là qu\'on recoud les récupérateurs.',
    indice: 'Dans la navette du capitaine, aux Quais noyés.',
    emplacement: 'bloc',
    cout: { ferraille: 60, minerai: 40, echantillons: 10, donnees: 4 },
    effet: 'Kael a 10 % de points de vie en plus.',
    bonus: { pvHeros: 10 },
    journal: 'Le bloc médical est ouvert. On a lavé la table deux fois.',
  },
  {
    id: 'generateur', nom: 'Générateur auxiliaire', objectif: 's2c-epave',
    description: 'Un deuxième générateur. Il y aura assez de courant pour renforcer le bouclier du vaisseau.',
    indice: 'Dans la frégate Sans-Nom, à Drahn-9.',
    emplacement: 'generateur',
    cout: { ferraille: 80, minerai: 60, donnees: 6 },
    effet: 'Le bouclier du vaisseau gagne 10 %.',
    bonus: { bouclierMax: 10 },
    journal: 'Le générateur tourne. Ça vibre un peu dans les murs, et il fait enfin chaud.',
  },
  {
    id: 'lentille', nom: 'Grande lentille', objectif: 's3b-epave',
    description: 'Une grosse lentille pour la lumière de la base. Elle portera beaucoup plus loin.',
    indice: 'Dans le chasseur de primes, à Hélice-Grise.',
    emplacement: 'lanterne',
    cout: { ferraille: 100, minerai: 80, donnees: 10 },
    effet: 'Le radar du vaisseau porte 20 % plus loin.',
    bonus: { radarPortee: 20 },
    journal: "La lentille est en place. On voit beaucoup plus loin. Et on nous voit aussi.",
  },
  {
    id: 'rayon-tracteur', nom: 'Rayon tracteur', objectif: 's4a-epave',
    description: 'Un projecteur assez costaud pour remorquer une épave entière.',
    indice: "Dans le vaisseau amiral de la flotte de l'aube, au Dernier Feu.",
    emplacement: 'quai',
    cout: { ferraille: 150, minerai: 120, donnees: 15, noyaux: 2 },
    effet: 'Le vaisseau peut remorquer les épaves légendaires. Son grappin porte plus loin.',
    journal: 'Le rayon tracteur est monté. Il y a de la place au quai.',
  },
];
