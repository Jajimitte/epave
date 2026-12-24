# personnages.py : les visages du jeu. « forme » : poids des déformations de MakeHuman
# (§ = gauche et droite) ; cicatrices en unités du visage (bouche y = 0, yeux y = 1).
def homme(age=.15, muscle=.7, gros=0, type_='caucasian'):
    f = {}
    for a, wa in (('young', 1 - age), ('old', age)):
        f[f'macrodetails/{type_}-male-{a}'] = wa
        for m, wm in (('maxmuscle', muscle), ('averagemuscle', 1 - muscle)):
            for p, wp in (('maxweight', gros), ('averageweight', 1 - gros)):
                if wa * wm * wp: f[f'macrodetails/universal-male-{a}-{m}-{p}'] = wa * wm * wp
    return f

PERSONNAGES = {
    # Kael : 37 ans, mâchoire carrée, nez cassé, une balafre qui traverse le sourcil et la joue.
    'kael': dict(
        forme={**homme(.24, .85), 'head/head-square': .55, 'chin/chin-width-incr': .5, 'chin/chin-prominent-incr': .35, 'chin/chin-cleft-incr': .4, 'chin/chin-bones-incr': .5,
               'cheek/§-cheek-bones-incr': .55, 'cheek/§-cheek-inner-decr': .5, 'cheek/§-cheek-volume-decr': .55, 'nose/nose-hump-incr': .45, 'nose/nose-width1-incr': .35, 'nose/nose-trans-in': .12,
               'forehead/forehead-nubian-decr': .25, 'eyebrows/eyebrows-trans-forward': .55, 'eyebrows/eyebrows-trans-down': .4, 'eyes/§-eye-height2-decr': .4, 'eyes/§-eye-bag-incr': .4, 'eyes/§-eye-scale-decr': .15,
               'mouth/mouth-scale-horiz-incr': .3, 'mouth/mouth-angles-down': .25, 'mouth/mouth-upperlip-volume-decr': .4, 'neck/neck-scale-horiz-incr': .5, 'neck/neck-scale-depth-incr': .3},
        peau=(188, 146, 122), rides=.8, rougeur=.8, cernes=1.1, crasse=.7, iris=(120, 146, 150),
        poils=dict(couleur=(62, 47, 36), gris=.14, cheveux=1.0, crane=.85, barbe=.75, longueurCheveux=.16, longueurBarbe=.075),
        cicatrices=[dict(trace=[(.62, 1.62), (.6, 1.3), (.66, 1.12)], largeur=.012), dict(trace=[(.7, .86), (.78, .55), (.74, .3)], largeur=.014), dict(trace=[(-.2, .12), (-.24, -.12)], largeur=.009)],
    ),
}
