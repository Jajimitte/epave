// Les mots de l'accueil commun aux deux essais jouables (src/essaiPorte.js).
export const ACCUEIL = {
  note: 'Essai à part : votre sauvegarde n\'est pas touchée. Échap rend la souris.',
  autre: { cockpit: 'Essayer le vaisseau', combat: 'Essayer le combat' },
  jeu: 'Aller au jeu',
  arme: 'Votre arme',
  // Le bilan de fin : une ligne n'apparaît que si elle n'est pas nulle.
  bilan: { temps: 'Durée', creatures: 'Créatures abattues', essaim: 'Abattus par les tourelles', fouilles: 'Caisses fouillées', ferraille: 'Ferraille', echantillons: 'Échantillons', donnees: 'Données', journaux: 'Journaux' },
};

// Au doigt (src/tactile.js).
export const DOIGT = {
  tourne: 'Tournez le téléphone', tourneAide: 'L\'essai se joue couché, les deux pouces sur les côtés.',
  tirer: 'Tirer', viser: 'Viser', esquiver: 'Esquive', recharger: 'Recharge', ecouter: 'Écouter', crosse: 'Crosse', ralentir: 'Ralentir', lampe: 'Lampe', sortir: 'Retour au sas',
  choisir: 'Autre cap', lever: 'Se lever', scanner: 'Scanner', projecteur: 'Phares', monter: 'Plus haut', descendre: 'Plus bas', vite: 'Plus vite',
  touches: { combat: [['Pouce gauche', 'marcher'], ['Glisser à droite', 'regarder'], ['Tirer', 'maintenir, et glisser pour suivre'], ['Invite au centre', 'fouiller, fermer une porte']],
    cockpit: [['Glisser', 'regarder autour'], ['Invite au centre', 'scanner, partir, agir'], ['Autre cap', 'choisir où aller'], ['Pouce gauche', 'marcher, une fois debout']] },
  // Les mêmes phrases, sans nom de touche : elles remplacent celles du jeu quand on joue au doigt.
  mots: {
    combat: { lecons: {
      depart: 'Touche l\'invite au centre pour fouiller · avance doucement, ils dorment', eveil: 'Viser resserre le tir · Ralentir arrête presque le temps · Esquive te sauve',
      blesse: 'Tu es gravement blessé · touche Stimpak, en bas', vide: 'Chargeur vide · touche Recharge', plus: 'Plus de munitions · Crosse frappe de près · les caisses en contiennent' } },
    cockpit: { taches: { ecouter: ['SCANNER', 'Bouton à droite'], retour: ['SCANNER ENCORE', 'Bouton à droite'], accoster: ['ACCOSTER', 'Touchez l\'invite'], partir: ['PARTIR', 'Au poste'], signal: ['LE SIGNAL', 'Scanner, à droite'], silence: ['SILENCE', 'Coupez tout'], route: ['LA CARTE', 'Touchez l\'invite'] },
      gestes: { changer: 'ou un autre cap' } },
    visiere: { objectif: 'Fouiller l\'épave', objectifFini: 'Tout est fouillé : rentre au vaisseau' },
    passer: 'toucher pour passer', ecoute: 'Avant d\'ouvrir une porte, touche Écouter', sortir: 'Quitter l\'épave avec ton butin ? Touche encore Retour au sas',
  },
};
