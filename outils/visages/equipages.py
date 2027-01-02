# equipages.py : les gens qu'on croise à bord des vaisseaux habités (data/equipages.js). Fichiers e-<prénom>.
from recrues import r, F, H, C, A, N, mix, NOIR, BRUN, CHATAIN, ROUX, BLOND, GRIS, BLEU, VERT, BRUNY, NOISETTE, PALE
EQUIPAGES = {
    # La Tardive : comptoir nomade
    'e-seraphin': r(H, .75, .5, .3, .2, C, {'head/head-oval': .4, 'nose/nose-volume-incr': .6, 'nose/nose-point-down': .4, 'cheek/§-cheek-bones-incr': .4, 'eyes/§-eye-bag-incr': .8, 'mouth/mouth-angles-up': .3}, (190, 142, 116), GRIS, .75, 1.1, .8, NOISETTE, crane=.5, barbe=1.2),
    'e-nour': r(F, .25, .7, 0, .2, mix(.6, .1, .3), {'head/head-diamond': .4, 'nose/nose-hump-incr': .35, 'chin/chin-prominent-incr': .3, 'eyebrows/eyebrows-trans-down': .2}, (166, 118, 90), NOIR, .02, .4, 1.2, BRUNY),
    'e-basile': r(H, .35, 1., .8, 0, mix(.5, 0, .5), {'head/head-square': .7, 'neck/neck-scale-horiz-incr': .9, 'nose/nose-flaring-incr': .5, 'cheek/§-cheek-volume-incr': .4}, (120, 82, 60), NOIR, .05, .5, .9, BRUNY, long=0, crane=.2, barbe=.9, cic=[([(.2, 1.9), (.5, 1.6)], .013)]),
    # Le Quatrième Enfant : des familles en route
    'e-ade': r(F, .55, .6, .1, .2, N, {'head/head-oval': .4, 'cheek/§-cheek-bones-incr': .6, 'eyes/§-eye-bag-incr': .4, 'chin/chin-width-incr': .2}, (90, 60, 44), GRIS, .4, .8, .6, BRUNY, long=.4),
    'e-tomas': r(H, .1, .3, 0, .9, C, {'head/head-rectangular': .5, 'cheek/§-cheek-volume-decr': 1., 'eyes/§-eye-bag-incr': .8, 'nose/nose-scale-vert-incr': .3}, (206, 176, 160), BRUN, 0, .5, .5, PALE, barbe=.35, cernes=1.9, rougeur=.4),
    'e-lise': r(F, .4, .5, .2, 0, C, {'head/head-round': .3, 'nose/nose-point-up': .3, 'cheek/§-cheek-volume-incr': .2, 'eyes/§-eye-bag-incr': .5}, (208, 164, 142), CHATAIN, .12, .7, .4, VERT, cernes=1.3),
    # La Constance : patrouille humaine
    'e-corvin': r(H, .3, .8, 0, .2, C, {'head/head-rectangular': .5, 'chin/chin-prominent-incr': .5, 'chin/chin-bones-incr': .5, 'nose/nose-scale-vert-incr': .3, 'mouth/mouth-angles-down': .3, 'eyebrows/eyebrows-trans-down': .4}, (198, 156, 134), BLOND, .08, .55, .15, BLEU, barbe=.12),
    'e-mirek': r(F, .35, .9, .1, 0, C, {'head/head-square': .5, 'chin/chin-width-incr': .4, 'nose/nose-width1-incr': .4, 'eyebrows/eyebrows-trans-down': .3}, (194, 148, 124), CHATAIN, .08, .6, .5, NOISETTE, cic=[([(.55, 1.2), (.62, .7), (.5, .35)], .013)]),
    # L'Intendant : une seule personne réveillée
    'e-yse': r(F, .15, .4, 0, .6, mix(.4, .6), {'head/head-oval': .5, 'cheek/§-cheek-bones-incr': .4, 'nose/nose-scale-horiz-decr': .2}, (206, 172, 150), NOIR, 0, .25, .2, BRUNY, cernes=1.6, rougeur=.4),
    # La Cadence : les pèlerins
    'e-oriane': r(F, .95, .4, 0, .6, C, {'head/head-oval': .5, 'nose/nose-hump-incr': .4, 'cheek/§-cheek-volume-decr': .7, 'eyes/§-eye-bag-incr': .9, 'mouth/mouth-scale-horiz-incr': .2}, (206, 172, 154), GRIS, .8, 1.3, .4, PALE, crane=.6),
    'e-anselme': r(H, .45, .5, 0, .8, C, {'head/head-rectangular': .5, 'cheek/§-cheek-volume-decr': .9, 'cheek/§-cheek-bones-incr': .6, 'eyes/§-eye-bag-incr': .6}, (178, 158, 146), GRIS, .4, .9, .6, PALE, long=0, crane=.15, barbe=.0, cernes=2.),
    # Ceux qu'on cherche : coincés dans une épave, leur nom est au mur de la station
    'e-rocher': r(F, .8, .35, .2, .1, C, {'head/head-rectangular': .4, 'nose/nose-scale-vert-incr': .5, 'cheek/§-cheek-bones-incr': .5, 'chin/chin-prominent-incr': .4, 'eyes/§-eye-bag-incr': .6}, (212, 176, 156), GRIS, .9, 1.1, 1.1, BLEU, crane=.8, cernes=1.6),
    'e-paul': r(H, .15, .5, 0, .4, mix(.5, .5), {'head/head-triangular': .3, 'nose/nose-width1-incr': .3, 'eyes/§-eye-scale-incr': .2, 'mouth/mouth-scale-horiz-incr': .3}, (196, 152, 124), NOIR, 0, .35, 1.3, BRUNY, barbe=.3, cernes=1.7),
    # La Carène : le chantier naval où l'on fait réparer et améliorer son vaisseau
    'e-garance': r(F, .5, .8, .3, 0, C, {'head/head-round': .3, 'chin/chin-width-incr': .3, 'nose/nose-volume-incr': .3, 'cheek/§-cheek-volume-incr': .3, 'mouth/mouth-angles-up': .3}, (204, 152, 126), ROUX, .12, .8, 1.3, VERT, rougeur=1.2),
    'e-lothar': r(H, .65, 1., .7, 0, C, {'head/head-square': .6, 'neck/neck-scale-horiz-incr': .7, 'nose/nose-hump-incr': .6, 'cheek/§-cheek-volume-incr': .4, 'eyes/§-eye-bag-incr': .6}, (186, 140, 118), GRIS, .55, 1., .8, BLEU, crane=.25, barbe=.9, cic=[([(-.66, 1.1), (-.5, .2)], .014)]),
    'e-odile': r(F, .7, .4, .7, 0, mix(.5, 0, .5), {'head/head-round': .6, 'cheek/§-cheek-volume-incr': .6, 'nose/nose-flaring-incr': .3, 'eyes/§-eye-bag-incr': .4, 'mouth/mouth-angles-up': .5}, (126, 86, 62), GRIS, .35, .9, .3, BRUNY),
}

# Des visages taillés par le froid et le travail : arcades fortes, pommettes, nez marqués, peau tannée.
RUDE = {H: {'eyebrows/eyebrows-trans-forward': .75, 'eyebrows/eyebrows-trans-down': .45, 'cheek/§-cheek-bones-incr': .55, 'chin/chin-width-incr': .35, 'chin/chin-prominent-incr': .25, 'nose/nose-volume-incr': .35, 'nose/nose-hump-incr': .35, 'cheek/§-cheek-inner-decr': .3},
        F: {'eyebrows/eyebrows-trans-forward': .35, 'eyebrows/eyebrows-trans-down': .3, 'cheek/§-cheek-bones-incr': .5, 'chin/chin-width-incr': .15, 'nose/nose-hump-incr': .2, 'cheek/§-cheek-inner-decr': .2}}
ELLES = ('nour', 'ade', 'lise', 'mirek', 'yse', 'oriane', 'garance', 'odile', 'rocher')
OCRE, ENCRE, CRAIE, ROUILLE = (150, 58, 30), (26, 30, 34), (196, 188, 172), (112, 34, 24)
MARQUES = {'nour': dict(peinture=[('bande', ENCRE, .85)]), 'basile': dict(peinture=[('griffes', CRAIE, .8)], cicatrices=[([(.2, 1.9), (.5, 1.6)], .013), ([(-.62, .8), (-.45, .1)], .014)]), 'mirek': dict(peinture=[('joue', OCRE, .85)]), 'oriane': dict(peinture=[('ligne', ROUILLE, .8)]),
           'corvin': dict(cicatrices=[([(.42, 1.55), (.5, 1.15), (.56, .55)], .014)]), 'seraphin': dict(cicatrices=[([(-.3, .55), (-.62, .2)], .012)]), 'ade': dict(peinture=[('joue', CRAIE, .75)]), 'tomas': dict(), 'anselme': dict(peinture=[('ligne', ENCRE, .5)])}
for k, P in EQUIPAGES.items():
    n = k[2:]; g = F if n in ELLES else H; doux = .45 if n in ('yse', 'lise', 'odile') else 1.
    for c, w in RUDE[g].items(): P['forme'][c] = max(P['forme'].get(c, 0), w * doux)
    P['rides'] = min(1.5, P['rides'] + .35 * doux); P['crasse'] = P['crasse'] + .25; P['cernes'] *= 1.1; m = MARQUES.get(n, {}); P['peinture'] = m.get('peinture', [])
    if 'cicatrices' in m: P['cicatrices'] = [dict(trace=t, largeur=l) for t, l in m['cicatrices']]
