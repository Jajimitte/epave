"""Les trois armes montées au hangar (et le support vide), pied au centre, canon vers +x."""
from coques import *


def armes():
    matieres(91, (.30, .13, .02)); out = []
    def socle(): bl(rc(-1.3, -.42, .35, .42), -.32, .3, 'fonce', haut=.12, bas=.1); [T((x, y, .26), (x, y, .36), .06, 'acier', 6) for x in (-1.15, .2) for y in (-.28, .28)]
    # laser : bloc, culasse à ailettes, long tube carré, bague de sortie
    socle(); bl(rc(-1.1, -.34, .2, .34), .25, .72, 'coque', haut=.1, bas=.02); pl(rc(-.8, -.2, -.1, .2), .7, .08, 'franche', .02); [B(.42 + i * .24, 0, .02, .1, .62, .56, 'acier', .03) for i in range(5)]; H([(x, y, z) for x in (.2, 3.2) for y, z in ((-.17, .3), (.17, .3), (-.1, .46), (.1, .46), (-.1, .14), (.1, .14))], 'fonce', .02)
    for s in (-1, 1): T((.3, s * .27, .3), (2.5, s * .24, .3), .05, 'rouge', 6)
    T((3.0, 0, .3), (3.5, 0, .3), .25, 'acier', 8, .04); T((3.46, 0, .3), (3.53, 0, .3), .15, 'cuve', 8); C([(-1.0, .2, .6), (-.4, .55, .5), (.4, .4, .35)], .05); out.append(('laser', partie('laser')))
    # roquettes : caisson de quatre tubes, volets, berceau
    socle(); bl(rc(-.9, -.55, 1.5, .55), .2, 1.12, 'coque', haut=.1, bas=.08); pl(rc(-.6, -.36, .5, .36), 1.1, .07, 'franche', .02); B(1.05, 0, 1.08, .5, .7, .08, 'clair', .02); [B(-.7 + i * .5, s * .56, .4, .3, .06, .5, 'fonce', .02) for i in range(4) for s in (-1, 1)]
    for y in (-.25, .25):
        for z in (.43, .88): T((1.35, y, z), (1.62, y, z), .2, 'fonce', 8, .03); T((1.5, y, z), (1.66, y, z), .12, 'rouge', 8, .04, .05)
    out.append(('roquettes', partie('roquettes')))
    # arc : quatre isolateurs, deux électrodes, bobine
    socle(); bl(rc(-1.1, -.32, .15, .32), .25, .75, 'coque', haut=.1, bas=.02); T((.1, 0, .42), (2.4, 0, .42), .09, 'acier', 7); [T((.35 + i * .44, 0, .42), (.5 + i * .44, 0, .42), .34 - i * .035, 'clair' if i % 2 else 'franche', 10, .04) for i in range(4)]
    for s in (-1, 1): H([(2.2, s * .1, z) for z in (.34, .5)] + [(2.5, s * .32, z) for z in (.36, .48)] + [(3.0, s * .12, .42)], 'acier', .02); C([(-.7, s * .3, .6), (0, s * .5, .5), (.6, s * .3, .42)], .05)
    B(2.5, 0, .37, .1, .1, .1, 'fenetre', 0); out.append(('arc', partie('arc')))
    socle(); T((-.5, 0, .28), (-.5, 0, .42), .26, 'acier', 10, .04); out.append(('vide', partie('vide')))
    return out


def ferraille():
    """Débris à remorquer (src/tracteur3d.js) : un bout de coque arraché, sa nervure tordue, un tuyau. Environ 3 m."""
    matieres(97, (.30, .10, .028), [('coque', 'noir', '07', -.6, .1, .5)])
    H([(x, y, z) for x, y in ((-1.5, -.8), (.9, -.95), (1.5, -.2), (1.2, .7), (-.9, .95), (-1.6, .3)) for z in (-.12, .1)], 'coque', .06)
    H([(1.0, -.7, .1), (2.3, -.5, .75), (2.1, .5, .9), (1.1, .6, .1), (1.0, -.7, -.1), (2.35, -.5, .58), (2.15, .5, .72), (1.1, .6, -.1)], 'fonce', .04)
    H([(x, y, z) for x, y in ((-1.2, -.5), (-.2, -.6), (-.1, -.05), (-1.1, .1)) for z in (.1, .42)], 'franche', .06)
    for x in (-.9, .1, .9): H([(x + s * .09, y, z) for s in (-1, 1) for y, z in ((-.8, -.12), (.8, -.12), (.6, -.45), (-.6, -.5))], 'acier', .03)
    C([(-1.9, .55, .3), (-.8, .5, .22), (.4, .35, .3), (1.5, .75, .9)], .11, 'rouge'); C([(-1.4, -.6, -.2), (-2.0, -.8, -.5), (-2.2, -.6, -1.0)], .06)
    return [('corps', partie('corps'))]
