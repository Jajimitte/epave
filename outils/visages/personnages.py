# personnages.py : les visages du jeu. « forme » : poids des déformations de MakeHuman
# (§ = gauche et droite) ; cicatrices en unités du visage (bouche y = 0, yeux y = 1).
def corps(genre='male', age=.15, muscle=.7, gros=0., maigre=0., types=None):
    f = {}; types = types or {'caucasian': 1}
    for a, wa in (('young', 1 - age), ('old', age)):
        for t, wt in types.items(): f[f'macrodetails/{t}-{genre}-{a}'] = wa * wt
        for m, wm in (('maxmuscle', muscle), ('averagemuscle', 1 - muscle)):
            for p, wp in (('maxweight', gros), ('minweight', maigre), ('averageweight', 1 - gros - maigre)):
                if wa * wm * wp > 1e-6: f[f'macrodetails/universal-{genre}-{a}-{m}-{p}'] = wa * wm * wp
    return f

PERSONNAGES = {
    # Kael : 37 ans, mâchoire carrée, nez cassé, une balafre qui traverse le sourcil et la joue.
    'kael': dict(
        forme={**corps('male', .24, .85), 'head/head-square': .55, 'chin/chin-width-incr': .5, 'chin/chin-prominent-incr': .35, 'chin/chin-cleft-incr': .4, 'chin/chin-bones-incr': .5,
               'cheek/§-cheek-bones-incr': .55, 'cheek/§-cheek-inner-decr': .5, 'cheek/§-cheek-volume-decr': .55, 'nose/nose-hump-incr': .45, 'nose/nose-width1-incr': .35, 'nose/nose-trans-in': .12,
               'forehead/forehead-nubian-decr': .25, 'eyebrows/eyebrows-trans-forward': .55, 'eyebrows/eyebrows-trans-down': .4, 'eyes/§-eye-height2-decr': .4, 'eyes/§-eye-bag-incr': .4, 'eyes/§-eye-scale-decr': .15,
               'mouth/mouth-scale-horiz-incr': .3, 'mouth/mouth-angles-down': .25, 'mouth/mouth-upperlip-volume-decr': .4, 'neck/neck-scale-horiz-incr': .5, 'neck/neck-scale-depth-incr': .3},
        peau=(188, 146, 122), rides=.8, rougeur=.8, cernes=1.1, crasse=.7, iris=(120, 146, 150),
        poils=dict(couleur=(62, 47, 36), gris=.14, cheveux=1.0, crane=.85, barbe=.75, longueurCheveux=.16, longueurBarbe=.075),
        cicatrices=[dict(trace=[(.62, 1.62), (.6, 1.3), (.66, 1.12)], largeur=.012), dict(trace=[(.7, .86), (.78, .55), (.74, .3)], largeur=.014), dict(trace=[(-.2, .12), (-.24, -.12)], largeur=.009)],
    ),
    # Ilse, archiviste : 68 ans, deux ans de sommeil froid ; cheveux blancs tirés.
    'ilse': dict(taille=768,
        forme={**corps('female', .8, .35, maigre=.5), 'cheek/§-cheek-bones-incr': .4, 'cheek/§-cheek-volume-decr': .4, 'nose/nose-scale-vert-incr': .25, 'mouth/mouth-upperlip-volume-decr': .5, 'mouth/mouth-lowerlip-volume-decr': .3, 'eyes/§-eye-bag-incr': .5},
        peau=(205, 170, 150), rides=1., rougeur=.6, cernes=1.1, crasse=.15, levres=.6, iris=(132, 150, 158),
        poils=dict(couleur=(176, 172, 164), gris=.4, cheveux=1.3, crane=.7, barbe=0), cicatrices=[]),
    # Maren, mineuse : 46 ans, large, poussière de roche dans la peau.
    'maren': dict(taille=768,
        forme={**corps('female', .3, .8, gros=.25, types={'african': .55, 'caucasian': .45}), 'head/head-square': .3, 'chin/chin-width-incr': .3, 'nose/nose-width3-incr': .2, 'eyebrows/eyebrows-trans-down': .2},
        peau=(134, 94, 70), rides=.6, rougeur=.5, cernes=.9, crasse=1.25, levres=.8, iris=(92, 62, 38),
        poils=dict(couleur=(30, 25, 21), gris=.16, cheveux=.9, crane=.9, barbe=0), cicatrices=[dict(trace=[(.42, 1.7), (.3, 1.42)], largeur=.012)]),
    # Aron, navigateur : 56 ans, des mois de dérive ; barbe longue, joues creuses.
    'aron': dict(taille=768,
        forme={**corps('male', .5, .4, maigre=.6), 'cheek/§-cheek-volume-decr': .9, 'cheek/§-cheek-inner-decr': .6, 'head/head-rectangular': .5, 'nose/nose-scale-vert-incr': .4, 'nose/nose-hump-incr': .6, 'eyes/§-eye-bag-incr': .7, 'eyebrows/eyebrows-angle-up': .3},
        peau=(184, 144, 122), rides=1., rougeur=.8, cernes=1.4, crasse=.7, iris=(98, 118, 92),
        poils=dict(couleur=(92, 78, 64), gris=.45, cheveux=1.1, crane=.7, barbe=1.3), cicatrices=[]),
    # Hesse, médecin : 51 ans ; elle dort peu.
    'hesse': dict(taille=768,
        forme={**corps('female', .38, .4, maigre=.2, types={'asian': .8, 'caucasian': .2}), 'cheek/§-cheek-bones-incr': .35, 'mouth/mouth-angles-down': .3},
        peau=(204, 164, 134), rides=.6, rougeur=.5, cernes=1.5, crasse=.1, levres=.8, iris=(62, 44, 32),
        poils=dict(couleur=(26, 23, 22), gris=.2, cheveux=1.4, crane=.95, barbe=0), cicatrices=[]),
    # Orvel, mécanicien : 61 ans, massif, crâne nu, grosse barbe grise.
    'orvel': dict(taille=768,
        forme={**corps('male', .55, .7, gros=.5), 'head/head-round': .35, 'nose/nose-volume-incr': .7, 'nose/nose-scale-horiz-incr': .4, 'eyebrows/eyebrows-trans-forward': .5, 'eyes/§-eye-bag-incr': .5, 'neck/neck-scale-horiz-incr': .5},
        peau=(192, 142, 118), rides=.95, rougeur=1.3, cernes=.8, crasse=1.1, iris=(70, 92, 110),
        poils=dict(couleur=(128, 122, 112), gris=.35, cheveux=0, crane=.25, barbe=1.35), cicatrices=[dict(trace=[(-.5, 2.0), (-.32, 1.78), (-.36, 1.6)], largeur=.012)]),
    # Vasko, greffeur : 63 ans, blafard, une couture qui fait le tour du visage.
    'vasko': dict(taille=768,
        forme={**corps('male', .62, .3, maigre=.8), 'cheek/§-cheek-bones-incr': .7, 'cheek/§-cheek-volume-decr': 1., 'head/head-invertedtriangular': .5, 'nose/nose-point-down': .5, 'nose/nose-curve-convex': .5, 'eyes/§-eye-trans-in': .1, 'mouth/mouth-scale-horiz-incr': .4, 'mouth/mouth-upperlip-volume-decr': .7},
        peau=(196, 178, 164), rides=1.1, rougeur=.35, cernes=1.7, crasse=.4, levres=.4, iris=(176, 186, 184),
        poils=dict(couleur=(120, 114, 106), gris=.4, cheveux=0, crane=.12, barbe=.12),
        cicatrices=[dict(trace=[(-1.0, 1.5), (-.72, 1.1), (-.66, .6), (-.56, .1), (-.36, -.3)], largeur=.013, creux=1.3), dict(trace=[(.1, 2.1), (.3, 1.75), (.62, 1.62)], largeur=.011)]),
    # Rhéa, pilote d'escorte : 35 ans, brûlure sur la tempe.
    'rhea': dict(taille=768,
        forme={**corps('female', .08, .75, types={'african': .3, 'caucasian': .5, 'asian': .2}), 'cheek/§-cheek-bones-incr': .5, 'chin/chin-prominent-incr': .25, 'eyebrows/eyebrows-angle-up': .3, 'mouth/mouth-scale-horiz-incr': .15},
        peau=(174, 126, 98), rides=.3, rougeur=.6, cernes=.9, crasse=.6, levres=.9, iris=(112, 78, 40),
        poils=dict(couleur=(34, 26, 22), gris=.02, cheveux=1.1, crane=.95, barbe=0), cicatrices=[dict(trace=[(.98, 1.5), (.9, 1.2), (.98, .95)], largeur=.03, creux=.6), dict(trace=[(.24, .95), (.02, .82)], largeur=.009)]),
}
