# gens.py : le caractère des portraits (Phare, Baie) : peau tannée, marques et peintures. Lu par visages.py
# quand on prépare les portraits (EPAVE_ATLAS), puis par art/blender/decor/portraits.py.
OCRE, ENCRE, CRAIE, ROUILLE = (150, 58, 30), (26, 30, 34), (196, 188, 172), (112, 34, 24)
PEINTURES = {'r-vesna': [('bande', ENCRE, .8)], 'r-runa': [('joue', OCRE, .85)], 'r-yara': [('ligne', CRAIE, .75)], 'r-bram': [('griffes', ROUILLE, .7)], 'r-cassel': [('joue', CRAIE, .7)],
             'r-varen': [('bande', ENCRE, .6)], 'r-osk': [('griffes', CRAIE, .7)], 'r-liv': [('ligne', ROUILLE, .6)], 'r-joren': [('joue', ENCRE, .7)], 'rhea': [('joue', OCRE, .6)]}
DUR = {'male': {'eyebrows/eyebrows-trans-forward': .65, 'eyebrows/eyebrows-trans-down': .35, 'cheek/§-cheek-bones-incr': .5, 'chin/chin-width-incr': .3, 'nose/nose-hump-incr': .3, 'cheek/§-cheek-inner-decr': .3},
       'female': {'eyebrows/eyebrows-trans-forward': .3, 'eyebrows/eyebrows-trans-down': .22, 'cheek/§-cheek-bones-incr': .45, 'nose/nose-hump-incr': .18, 'cheek/§-cheek-inner-decr': .2}}
DOUX = {'ilse': .4, 'hesse': .6, 'r-tove': .4, 'r-sanna': .5, 'r-ivo': .5, 'r-milo': .5, 'r-ilse': .5}


def tanner(gens):
    for n, P in gens.items():
        if n.startswith('e-') or n == 'kael': continue
        g = 'female' if any('universal-female' in k for k in P['forme']) else 'male'; d = DOUX.get(n, 1.)
        for c, w in DUR[g].items(): P['forme'][c] = max(P['forme'].get(c, 0), w * d)
        P['rides'] = min(1.5, P['rides'] + .3 * d); P['crasse'] += .25 * d; P['cernes'] *= 1.1; P['peinture'] = PEINTURES.get(n, [])
