"""Structure d'une épave : murs, porte, sol, plafond (cases de 4 x 4, hauteur 3).
   python3 structure.py [RES]  ->  assets/modeles/decor/{murs,baies,sols,portes}.glb"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fonderie import *
import fonderie as F
RES = int(os.environ.get('RES', 2048)); SPP = int(os.environ.get('SPP', 10)); QUOI = sys.argv[1:] or ['murs', 'baies', 'sols', 'portes']
SORTIE = os.environ.get('SORTIE') or os.path.abspath(os.path.join(ICI, '..', '..', '..', 'assets', 'modeles', 'decor'))

IVOIRE, ROUILLE, OCRE, ARDOISE, VERT = (.33, .29, .215), (.17, .042, .018), (.50, .235, .035), (.075, .085, .088), (.115, .145, .115)


def communs(g=0.):
    matiere('acier', ACIER, metal=1, rug=.45, usure=.6, graine=g)
    matiere('sombre', (.035, .032, .03), usure=.35, rug=.72, rouille=.35, graine=g + 1)
    matiere('gomme', (.016, .015, .014), usure=.0, rug=.82, rouille=0, relief=.5, graine=g + 2)
    matiere('ocre', OCRE, usure=.72, rug=.6, graine=g + 4)
    lueur('neon', (1, .5, .2)); lueur('temoin', (1, .45, .08))


def montant(x0, x1, mat='sombre'):
    """demi-membrure : la case voisine apporte l'autre moitié"""
    profil([(0, 0), (-.36, 0), (-.36, .22), (-.27, .42), (-.21, 1.16), (-.21, 2.22), (-.46, 2.72), (-.46, 3), (0, 3)], x0, x1, mat, .02)


def base_mur(P, bas='bas', haut='haut'):
    plaque(rect(-2, 0, 2, 3), 0, -.02, 'sombre', 0)
    for s in (-1, 1):
        montant(*sorted((s * 2, s * 1.85)))
        # plats d'acier boulonnés sur la membrure
        a, b = sorted((s * 1.985, s * 1.875))
        profil([(-.355, .03), (-.385, .03), (-.385, .2), (-.355, .2)], a, b, 'acier', .006)
        boulons([(s * 1.925, -.21, z) for z in (1.3, 1.55, 1.95, 2.15)], .02, .018)
    # plinthe et caniveau à câbles
    profil([(0, 0), (-.30, 0), (-.30, .13), (-.24, .21), (0, .21)], -1.85, 1.85, 'acier', .014)
    cable([(-1.9, -.12, .27), (-.9, -.16, .245), (.3, -.12, .27), (1.2, -.17, .245), (1.9, -.12, .27)], .028, 'gomme')
    cable([(-1.9, -.07, .28), (-.4, -.09, .29), (.9, -.06, .27), (1.9, -.08, .29)], .02, 'ocre')


def bardage(coupes, mat, coins='ab'):
    """grosses plaques inclinées du bas, séparées par des joints profonds"""
    for x0, x1 in coupes:
        profil([(0, .34), (-.235, .34), (-.255, .40), (-.175, 1.10), (-.12, 1.17), (0, 1.17)], x0 + .022, x1 - .022, mat, .022)
        L = x1 - x0
        # renfort vissé et tête de boulons
        if L > .9:
            zc = .52; y = lambda z: -.255 + (z - .40) * (.08 / .70)
            profil([(y(.46) + .01, .46), (y(.46) - .022, .46), (y(.62) - .022, .62), (y(.62) + .01, .62)], x0 + .12, x1 - .12, 'acier', .008)
        boulons([(x, -.255 + (z - .40) * (.08 / .70) + .002, z) for x in (x0 + .085, x1 - .085) for z in (.45, 1.04)], .02, .016)


def casquette(coupes, mat):
    """partie haute, penchée vers la pièce"""
    for x0, x1 in coupes:
        profil([(0, 2.40), (-.13, 2.40), (-.16, 2.44), (-.40, 2.86), (-.40, 2.93), (0, 2.93)], x0 + .02, x1 - .02, mat, .02)


def main_courante():
    profil([(-.02, 1.20), (-.20, 1.20), (-.235, 1.235), (-.235, 1.275), (-.20, 1.31), (-.02, 1.31)], -1.85, 1.85, 'ocre', .01)


def mur_plaque(nom, texte):
    """A : grande plaque blindée au centre"""
    P = Pochoir(-2, 0, 2, 3)
    P.texte(texte, -.62, 1.86, .52, 'noir'); P.texte('RÉGIE · FONDERIE D\'ARKHAL', -.62, 1.50, .062, 'noir', 'chakra')
    P.rect(-1.42, 1.57, .18, 1.578, 'noir'); P.danger(.98, 1.44, 1.62, 1.56, .12)
    P.texte('NE PAS OBSTRUER', 1.3, 1.62, .058, 'noir', 'chakra')
    P.texte('PRESSION', -1.3, .84, .085, 'blanc'); P.poly([(.6, .78), (.9, .78), (.9, .72), (1.02, .84), (.9, .96), (.9, .90), (.6, .90)], 'blanc'); P.texte('SAS', 1.28, .84, .16, 'blanc')
    matiere('bas', ROUILLE, usure=.6, pochoir=P, graine=3); matiere('haut', IVOIRE, usure=.52, pochoir=P, graine=6)
    base_mur(P); bardage([(-1.85, -.62), (-.62, .62), (.62, 1.85)], 'bas'); main_courante()
    plaque(rect(-1.80, 1.36, .56, 2.34, .16, 'bd'), -.02, -.15, 'haut', .022)
    plaque(rect(-1.55, 1.44, -1.48, 2.18), -.14, -.165, 'acier', .006)
    boulons([(x, -.15, z) for x in (-1.72, -.62, .30) for z in (1.43, 2.27)] + [(.49, -.15, 1.6), (.49, -.15, 2.27), (-1.73, -.15, 1.85)], .024, .018)
    # volet technique à droite
    plaque(rect(.66, 1.36, 1.80, 2.34), -.02, -.07, 'sombre', .012)
    plaque(rect(.90, 1.40, 1.70, 2.28, .09, 'ac'), -.06, -.12, 'haut', .016)
    for i in range(5): profil([(-.10, 1.80 + i * .085), (-.155, 1.79 + i * .085), (-.155, 1.80 + i * .085), (-.10, 1.85 + i * .085)], 1.0, 1.6, 'acier', .003)
    bloc(.78, -.10, 1.84, .06, .05, .34, 'ocre', .01); bloc(.78, -.075, 2.06, .1, .05, .06, 'acier', .008); bloc(.78, -.075, 1.62, .1, .05, .06, 'acier', .008)
    casquette([(-1.85, -.3), (-.3, 1.85)], 'haut')
    boulons([(x, -.268, 2.63) for x in (-1.7, -.46, -.14, 1.7)], .022, .02)
    return module(nom)


def mur_tuyaux(nom):
    """B : baie ouverte, tuyauterie, vannes et coffret"""
    P = Pochoir(-2, 0, 2, 3)
    P.texte('O2', -1.36, .80, .26, 'blanc'); P.texte('07', 1.34, .80, .26, 'blanc'); P.danger(-.5, .72, .5, .86, .14)
    P.texte('DANGER', 1.32, 2.12, .10, 'noir'); P.texte('380 V', 1.32, 1.98, .085, 'noir'); P.poly([(1.24, 1.66), (1.40, 1.66), (1.32, 1.82)], 'noir')
    matiere('bas', ROUILLE, usure=.7, pochoir=P, graine=13); matiere('haut', IVOIRE, usure=.6, graine=16); matiere('coffret', OCRE, usure=.5, pochoir=P, graine=19); matiere('tuyau', VERT, usure=.55, graine=21)
    base_mur(P); bardage([(-1.85, -.85), (-.85, .85), (.85, 1.85)], 'bas'); main_courante()
    plaque(rect(-1.85, 1.36, 1.85, 2.38), -.02, -.05, 'sombre', 0)
    for x in (-1.2, -.35, .5): profil([(-.05, 1.34), (-.09, 1.34), (-.09, 2.38), (-.05, 2.38)], x - .05, x + .05, 'acier', .008)
    # trois tuyaux, coudes à pans, brides
    for z, r, y, mat, x1 in ((2.20, .085, -.17, 'tuyau', 1.85), (1.96, .06, -.15, 'acier', .92), (1.60, .10, -.18, 'tuyau', .92)):
        tube((-1.85, y, z), (x1, y, z), r, mat, 10)
        for x in (-1.2, -.35, .5):
            tube((x - .035, y, z), (x + .035, y, z), r * 1.36, 'acier', 8, .006)
            bloc(x, y / 2, z, .05, abs(y), r * 1.1, 'sombre', .006)
    # vanne
    tube((-.78, -.18, 1.60), (-.78, -.36, 1.60), .05, 'acier', 8, .006); tube((-.90, -.18, 1.60), (-.66, -.18, 1.60), .135, 'acier', 8, .012)
    for a in range(8):
        a0, a1 = a * math.pi / 4, (a + 1) * math.pi / 4
        tube((-.78 + .15 * math.cos(a0), -.36, 1.60 + .15 * math.sin(a0)), (-.78 + .15 * math.cos(a1), -.36, 1.60 + .15 * math.sin(a1)), .016, 'bas', 6)
    for a in (0, 1): bloc(-.78, -.36, 1.60, .30, .018, .026, 'bas', .004, ry=90 * a + 45)
    # manomètre
    tube((.08, -.15, 1.96), (.08, -.27, 1.96), .085, 'acier', 10, .01); tube((.08, -.268, 1.96), (.08, -.276, 1.96), .068, 'temoin', 10)
    # coffret électrique, câbles qui sortent par le bas
    plaque(rect(.98, 1.40, 1.68, 2.08, .07, 'cd'), -.04, -.27, 'coffret', .018)
    plaque(rect(1.04, 1.46, 1.62, 2.02), -.26, -.285, 'coffret', .012); bloc(1.10, -.30, 1.72, .035, .04, .14, 'acier', .006)
    bloc(1.56, -.29, 1.52, .05, .03, .03, 'temoin', .004)
    for i in range(3): cable([(1.12 + i * .12, -.16, 1.42), (1.10 + i * .1, -.27 - .02 * i, 1.33), (1.02 + i * .14, -.285, 1.1), (1.0 + i * .13, -.30, .6), (.95 + i * .2, -.22, .25)], .017, 'gomme')
    casquette([(-1.85, .4), (.4, 1.85)], 'haut'); boulons([(x, -.268, 2.63) for x in (-1.7, .24, .56, 1.7)], .022, .02)
    return module(nom)


def mur_grille(nom):
    """C : bouche d'air défoncée, câbles arrachés"""
    P = Pochoir(-2, 0, 2, 3)
    P.texte('AIR', -1.15, .82, .2, 'blanc'); P.danger(-1.2, 1.375, 1.2, 1.445, .14); P.texte('C-3', 1.52, 1.95, .2, 'noir'); P.texte('C-3', -1.52, 1.95, .2, 'noir')
    matiere('bas', ARDOISE, usure=.62, pochoir=P, graine=23, rouille=.8); matiere('haut', IVOIRE, usure=.68, pochoir=P, graine=26, rouille=.8)
    base_mur(P); bardage([(-1.85, -.3), (.95, 1.85)], 'bas'); main_courante()
    # une plaque du bas s'est décrochée : on voit la structure
    for x in (0., .32, .64): profil([(-.02, .3), (-.10, .3), (-.10, 1.2), (-.02, 1.2)], x - .03, x + .03, 'acier', .006)
    tube((-.3, -.14, .55), (.95, -.14, .55), .045, 'acier', 8); tube((-.3, -.12, .86), (.95, -.12, .86), .06, 'haut', 8)
    o = profil([(0, .0), (-.03, .0), (-.03, .78), (0, .78)], -.55, .55, 'bas', .012)
    from mathutils import Euler, Matrix
    M = Matrix.Translation((.36, -.30, .20)) @ Euler((math.radians(-13), math.radians(7), 0)).to_matrix().to_4x4(); o.data.transform(M)
    cable([(.1, -.14, .95), (.18, -.30, .7), (.12, -.26, .45), (.3, -.38, .24)], .018, 'gomme'); cable([(.5, -.14, 1.0), (.62, -.32, .85), (.8, -.27, .55), (.74, -.36, .3)], .014, 'ocre')
    # bouche d'air
    plaque(rect(-1.22, 1.35, 1.22, 2.36, .14), -.02, -.12, 'haut', .02); plaque(rect(-1.02, 1.48, 1.02, 2.26, .10), -.10, -.135, 'sombre', .012)
    for i in range(8):
        z = 1.53 + i * .086; k = (0, 0, 0, 9, 24, 7, 0, 0)[i]
        bloc(0 if k != 24 else -.12, -.165 - k * .002, z + .02, 1.9 if k != 24 else 1.62, .10, .016, 'acier', .004, rx=-34, ry=k * .22)
    for s in (-1, 1):
        plaque(rect(*sorted((s * 1.30, s * 1.80))[:1], 1.40, sorted((s * 1.30, s * 1.80))[1], 2.34, .08), -.02, -.10, 'haut', .018)
        boulons([(s * x, -.10, z) for x in (1.36, 1.74) for z in (1.47, 2.27)], .022, .016)
    boulons([(x, -.12, z) for x in (-1.12, 1.12) for z in (1.55, 2.18)], .024, .018)
    casquette([(-1.85, -.7), (-.7, .7), (.7, 1.85)], 'haut')
    cable([(-1.0, -.38, 2.95), (-.6, -.46, 2.62), (.1, -.44, 2.50), (.7, -.46, 2.70), (.9, -.38, 2.95)], .022, 'gomme'); cable([(-.7, -.38, 2.95), (-.45, -.47, 2.55), (-.42, -.45, 2.2), (-.36, -.43, 2.02)], .016, 'gomme')
    return module(nom)


def mur_lisse(nom):
    """D : une seule grande plaque nue, pour les inscriptions"""
    P = Pochoir(-2, 0, 2, 3); P.texte('RÉGIE', -1.16, .84, .13, 'blanc'); P.signe(-1.55, .84, .22); P.danger(.72, .78, 1.6, .90, .14)
    matiere('bas', ARDOISE, usure=.6, pochoir=P, graine=63, rouille=.7); matiere('haut', IVOIRE, usure=.6, graine=66, rouille=.9)
    base_mur(P); bardage([(-1.85, -.62), (-.62, .62), (.62, 1.85)], 'bas'); main_courante()
    plaque(rect(-1.82, 1.35, 1.82, 2.36, .12), -.02, -.15, 'haut', .022)
    boulons([(x, -.15, z) for x in (-1.72, 1.72) for z in (1.52, 2.19)] + [(x, -.15, z) for x in (-1.2, -.4, .4, 1.2) for z in (1.40, 2.31)], .024, .018)
    casquette([(-1.85, -.3), (-.3, 1.85)], 'haut'); boulons([(x, -.268, 2.63) for x in (-1.7, -.46, -.14, 1.7)], .022, .02)
    return module(nom)


def mur_baie(nom):
    """vitrage du pont : encadrement massif, montants inclinés"""
    matiere('bas', ARDOISE, usure=.6, graine=73, rouille=.6); matiere('haut', IVOIRE, usure=.6, graine=76)
    for s in (-1, 1): montant(*sorted((s * 2, s * 1.85)))
    profil([(0, 0), (-.30, 0), (-.30, .13), (-.24, .21), (0, .21)], -1.85, 1.85, 'acier', .014)
    for x0, x1 in ((-1.85, -.02), (.02, 1.85)): profil([(0, .2), (-.20, .2), (-.30, .30), (-.30, .52), (-.12, .66), (0, .66)], x0, x1, 'bas', .02)
    bloc(0, -.31, .41, 2.9, .03, .07, 'temoin', .006)
    profil([(0, .64), (-.13, .64), (-.13, .72), (0, .72)], -1.85, 1.85, 'acier', .012); profil([(0, 2.42), (-.16, 2.42), (-.40, 2.84), (-.40, 2.94), (0, 2.94)], -1.85, 1.85, 'haut', .02)
    for x0, x1, a, b in ((-1.86, -1.70, 0, .16), (1.70, 1.86, -.16, 0)): plaque([(x0, .7), (x1, .7), (x1 + (b if x0 < 0 else 0), 2.44), (x0 + (a if x0 > 0 else 0), 2.44)] if x0 < 0 else [(x0, .7), (x1, .7), (x1, 2.44), (x0 - .16, 2.44)], 0, -.16, 'sombre', .016)
    for x in (-.60, .60): plaque([(x - .035, .7), (x + .035, .7), (x * .92 + .035, 2.44), (x * .92 - .035, 2.44)], .02, -.10, 'sombre', .010)
    boulons([(x, -.13, .68) for x in (-1.5, -1.0, -.3, .3, 1.0, 1.5)], .02, .014)
    return module(nom, True)


def sol(nom, grille):
    matiere('tole', (.034, .032, .030), usure=.5, rug=.6, rouille=.6, larmes=True, graine=31 + grille * 5); matiere('fond', (.02, .018, .016), usure=.2, rug=.8, graine=33)
    L = .72 if grille else 0
    if grille: dalle([(-L, -2), (L, -2), (L, 2), (-L, 2)], -.30, -.26, 'fond', 0)
    e = .012
    for s in (-1, 1):                                   # longerons
        for ax in (0, 1):
            q = [(-2, s * 2), (2, s * 2), (2, s * 1.9), (-2, s * 1.9)]
            if s > 0: q = q[::-1]
            dalle([(a, b) if ax else (b, a) for a, b in q], -.12, 0, 'acier', .01)
    def plaques(l):
        for x0, y0, x1, y1 in l:
            c = .07; dalle([(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)], -.05, -.006, 'tole', .010)
            boulons([(x, y, -.007) for x in (x0 + .1, x1 - .1) for y in (y0 + .1, y1 - .1)], .022, .008, axe='z')
    if grille:
        plaques([(-1.88, -1.88, -.74, -.02), (-1.88, .02, -.74, 1.88), (.74, -1.88, 1.88, .5), (.74, .54, 1.88, 1.88)])
        for x in (-.70, .70): bloc(x, 0, -.03, .05, 3.8, .055, 'acier', .008)
        for i in range(27): bloc(0, -1.82 + i * .14, -.025, 1.36, .028, .05, 'acier', 0)
        for x in (-.35, 0, .35): bloc(x, 0, -.032, .022, 3.8, .035, 'acier', 0)
        tube((-.42, -2, -.17), (-.42, 2, -.17), .06, 'ocre', 8); tube((.30, -2, -.19), (.30, 2, -.19), .045, 'acier', 8); bloc(0, 0, -.235, .16, 1.5, .03, 'neon', 0)
    else:
        plaques([(-1.88, -1.88, -.02, -.66), (.02, -1.88, 1.88, -.66), (-1.88, -.62, -.66, .60), (-.62, -.62, .60, .60), (.64, -.62, 1.88, .60), (-1.88, .64, .3, 1.88), (.34, .64, 1.88, 1.88)])
        bloc(0, 0, -.004, .30, .06, .03, 'acier', .006); bloc(0, 0, .0, .22, .05, .02, 'sombre', .004)
    return module(nom, True, -1)


def plafond(nom):
    P = Pochoir(-2, 0, 2, 3)
    matiere('voute', (.10, .092, .08), usure=.45, rug=.7, graine=41); matiere('gaine', IVOIRE, usure=.5, graine=43)
    dalle([(-2, -2), (2, -2), (2, 2), (-2, 2)], 2.98, 3.02, 'sombre', 0)
    for s in (-1, 1):
        for ax in (0, 1):
            q = [(-2, s * 2), (2, s * 2), (2, s * 1.84), (-2, s * 1.84)]
            if s > 0: q = q[::-1]
            dalle([(a, b) if ax else (b, a) for a, b in q], 2.72, 2.99, 'acier', .02)
        # goussets d'angle
        for t in (-1, 1): dalle([(s * 1.84, t * 1.84), (s * 1.84, t * 1.30), (s * 1.30, t * 1.84)][::int(s * t) or 1], 2.76, 2.82, 'acier', .012)
    # caissons
    for x0, x1 in ((-1.8, -.62), (.62, 1.8)):
        for y0, y1 in ((-1.8, -.04), (.04, 1.8)):
            c = .12; dalle([(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)], 2.90, 2.99, 'voute', .02)
    # rampe centrale : gaine et deux tubes sous grille
    bloc(0, 0, 2.90, .86, 3.68, .16, 'gaine', .03, haut=(1.25, 1)); bloc(0, 0, 2.812, .52, 1.5, .03, 'sombre', .006)
    for x in (-.12, .12): tube((x, -.66, 2.785), (x, .66, 2.785), .028, 'neon', 8)
    for y in (-.72, -.36, 0, .36, .72): bloc(0, y, 2.75, .54, .018, .02, 'acier', 0); 
    for x in (-.26, .26): bloc(x, 0, 2.77, .018, 1.5, .06, 'acier', 0)
    for y in (-1.3, 1.3): bloc(0, y, 2.80, .62, .10, .05, 'acier', .01)
    tube((-1.1, -2, 2.80), (-1.1, 2, 2.80), .07, 'gaine', 8); tube((-1.32, -2, 2.83), (-1.32, 2, 2.83), .04, 'acier', 8)
    cable([(1.0, -2, 2.86), (1.02, -1.2, 2.72), (.94, -.2, 2.82), (1.05, .8, 2.66), (1.0, 2, 2.86)], .026, 'gomme'); cable([(1.12, -2, 2.86), (1.1, -.6, 2.76), (1.16, .5, 2.80), (1.12, 2, 2.86)], .018, 'ocre')
    for y in (-1.0, .9): bloc(-1.2, y, 2.86, .48, .06, .16, 'acier', .01)
    return module(nom, True, 1)


def porte(verrou=0):
    P = Pochoir(-2, 0, 2, 3); P.danger(-1.02, .18, -.86, 2.2, .16); P.danger(.86, .18, 1.02, 2.2, .16)
    P.texte('SAS', 1.52, 1.85, .19, 'noir'); P.texte('02', 1.52, 1.62, .19, 'noir'); P.signe(-1.5, 1.80, .30, 'noir'); P.texte('RÉGIE', -1.5, 1.55, .085, 'noir'); P.texte('RÉGIE', .10, 2.62, .15, 'blanc'); P.signe(-.36, 2.62, .24); 
    matiere('cadre', ROUILLE, usure=.62, pochoir=P, graine=51); matiere('joue', IVOIRE, usure=.6, pochoir=P, graine=54); matiere('bande', (.05, .045, .04), usure=.55, pochoir=P, graine=57)
    for s in (-1, 1):
        x = lambda *v: sorted(s * q for q in v)
        montant(*x(2, 1.85))
        plaque(rect(x(1.02, 1.86)[0], 0, x(1.02, 1.86)[1], 3), 0, -.05, 'sombre', 0)
        plaque(rect(x(1.10, 1.84)[0], .24, x(1.10, 1.84)[1], 2.30, .10), -.04, -.15, 'joue', .02)
        boulons([(s * a, -.15, z) for a in (1.18, 1.76) for z in (.34, 1.25, 2.2)], .024, .018)
        # jambage massif, chanfrein vers l'ouverture
        dalle([(s * .80, 0), (s * .80, -.16), (s * .90, -.30), (s * 1.04, -.30), (s * 1.12, -.20), (s * 1.12, 0)][::-s], 0, 2.36, 'cadre', .018)
        plaque(rect(x(.875, 1.015)[0], .18, x(.875, 1.015)[1], 2.2), -.29, -.312, 'bande', .006)
        profil([(0, 0), (-.34, 0), (-.34, .13), (-.28, .2), (0, .2)], *x(1.08, 1.85), 'acier', .014)
        # vérin
        tube((s * 1.12, -.24, 2.42), (s * 1.70, -.24, 2.42), .055, 'acier', 8, .008); tube((s * .7, -.24, 2.42), (s * 1.12, -.24, 2.42), .03, 'acier', 8)
        bloc(s * 1.70, -.18, 2.42, .10, .22, .16, 'sombre', .014)
    # linteau à pans coupés
    plaque([(-1.86, 2.52), (-1.0, 2.52), (-.80, 2.30), (.80, 2.30), (1.0, 2.52), (1.86, 2.52), (1.86, 3), (-1.86, 3)], 0, -.10, 'sombre', .012)
    plaque([(-.86, 2.50), (-.74, 2.36), (.74, 2.36), (.86, 2.50), (.86, 2.78), (.72, 2.92), (-.72, 2.92), (-.86, 2.78)], -.08, -.33, 'cadre', .024)
    bloc(0, -.335, 2.43, .84, .03, .05, 'temoin', .006); boulons([(a, -.33, z) for a in (-.76, .76) for z in (2.52, 2.76)], .026, .02)
    # pupitre d'ouverture
    bloc(1.48, -.19, 1.22, .24, .09, .34, 'sombre', .016); bloc(1.48, -.24, 1.30, .16, .02, .10, 'temoin', .004); bloc(1.48, -.25, 1.13, .10, .05, .06, 'ocre', .012)
    dalle([(-.92, -.36), (.92, -.36), (.92, 0), (-.92, 0)], -.02, .025, 'acier', .012)
    return module('cadre')


def vantail(s):
    """demi-porte à emboîtement, vue des deux côtés ; s = -1 gauche, 1 droite. Origine au centre du bas."""
    P = Pochoir(-.6, 0, .6, 2.4)
    P.danger(-.5, .30, .5, .50, .16); P.texte('0' if s < 0 else '2', -s * .04, 1.52, .62, 'noir')
    matiere('vantail%d' % s, IVOIRE if s else 0, usure=.6, pochoir=P, graine=61 + s); mt = 'vantail%d' % s
    b = s * .4                                           # bord extérieur ; le joint est en zigzag autour de -b
    j = lambda d: [(-b - s * d[0], d[1])]
    zig = [(-.0, 0), (-.0, .80), (.10, .95), (.10, 1.35), (-.0, 1.5), (-.0, 2.32)] if s < 0 else [(-.0, 0), (-.0, .80), (-.10, .95), (-.10, 1.35), (-.0, 1.5), (-.0, 2.32)]
    pts = [(b, 0)] + [(-b + (q[0] if s < 0 else q[0] * -1) * (1 if s < 0 else 1) * 1, q[1]) for q in zig] + [(b, 2.32)]
    if s > 0: pts = pts[::-1]
    # gauche : le tenon dépasse de 10 cm ; droite : il rentre d'autant
    if s > 0: pts = [(b, 2.32)] + [(-b + (.10 if .9 < z < 1.4 else 0), z) for z in (2.32, 1.5, 1.35, .95, .80, 0)] + [(b, 0)]
    else: pts = [(b, 0)] + [(-b + (.10 if .9 < z < 1.4 else 0), z) for z in (0, .80, .95, 1.35, 1.5, 2.32)] + [(b, 2.32)]
    plaque(pts, .055, -.055, 'acier', .012)
    for f in (-1, 1):
        y0, y1 = f * .05, f * .085
        c = [(-.30, .14), (.30, .14), (.30, .70), (.22, .80), (-.22, .80), (-.30, .70)]
        plaque(c, max(y0, y1), min(y0, y1), mt, .014)
        c = [(-.24, .92), (.18, .92), (.24, 1.0), (.24, 2.06), (.16, 2.18), (-.16, 2.18), (-.24, 2.06)] if s > 0 else [(-.24, 1.0), (-.18, .92), (.24, .92), (.24, 2.06), (.16, 2.18), (-.16, 2.18), (-.24, 2.06)]
        plaque(c, max(y0, y1), min(y0, y1), mt, .014)
        bloc(-b * .45, f * .11, .87, .30, .05, .05, 'ocre', .01)
    return module('vantail_g' if s < 0 else 'vantail_d', True)


if __name__ == '__main__':
    if 'murs' in QUOI:
        # chaque mur a ses propres peintures : on renomme les matières entre deux modules
        vider(); objs = []
        for i, f in enumerate((lambda: mur_plaque('mur_a', 'P-04'), lambda: mur_tuyaux('mur_b'), lambda: mur_grille('mur_c'))):
            if i == 0: communs(0)
            objs.append(f())
            for k in ('bas', 'haut', 'coffret', 'tuyau'):
                if k in MATS: m = MATS.pop(k); m_sorties[k + str(i)] = m_sorties.pop(k); m.name = k + str(i); MATS[k + str(i)] = m
        cuire('murs', objs, RES, SPP, SORTIE)
    if 'baies' in QUOI:
        vider(); communs(5); a = mur_lisse('mur_d')
        for k in ('bas', 'haut'): m = MATS.pop(k); m_sorties[k + 'd'] = m_sorties.pop(k); m.name = k + 'd'; MATS[k + 'd'] = m
        cuire('baies', [a, mur_baie('mur_baie')], RES // 2 if RES > 512 else RES, SPP, SORTIE)
    if 'sols' in QUOI:
        vider(); communs(2); a = sol('sol_grille', 1)
        for k in ('tole', 'fond'): m = MATS.pop(k); m_sorties[k + 'g'] = m_sorties.pop(k); m.name = k + 'g'; MATS[k + 'g'] = m
        cuire('sols', [a, sol('sol_tole', 0), plafond('plafond')], RES, SPP, SORTIE)
    if 'portes' in QUOI:
        vider(); communs(4); cuire('portes', [porte(), vantail(-1), vantail(1)], RES // 2 if RES > 512 else RES, SPP, SORTIE)
