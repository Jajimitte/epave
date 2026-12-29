"""Poste de pilotage du vaisseau, vu de l'intérieur : la verrière et le pupitre.
   python3 poste.py [verriere] [pupitre]  ->  assets/modeles/decor/{verriere,pupitre}.glb
   Origine au sol, au milieu de la cloison arrière ; l'avant est vers +Y (-Z dans three.js).
   Les écrans et les vitres sont posés par le jeu (src/cockpitDecor.js) aux mêmes cotes."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fonderie import *
from mathutils import Matrix, Euler
from structure import IVOIRE, ROUILLE, OCRE, ARDOISE, VERT, SORTIE, communs
RES = int(os.environ.get('RES', 2048)); SPP = int(os.environ.get('SPP', 4)); QUOI = sys.argv[1:] or ['verriere', 'pupitre']

# Arêtes de la verrière (x, y, z) côté droit ; le gauche est le miroir.
S0, S1, S2 = (1.62, .10, .98), (1.50, 1.90, .96), (.82, 3.25, .92)
T0, T1, T2 = (1.18, .10, 2.52), (.96, 1.55, 2.52), (.52, 2.42, 2.40)
g = lambda p: (-p[0], p[1], p[2])


def poutre(a, b, l, h, mat, vers=(0, 1.2, 1.6), pan=.014, bout=0.):
    """barre à pans coupés entre deux points ; sa face est tournée vers le point « vers »"""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); a, b = a - d * bout, b + d * bout
    n = Vector(vers) - (a + b) / 2; n = (n - d * n.dot(d)).normalized(); u = d.cross(n); c = min(l, h) * .28
    s = [(-l + c, -h), (l - c, -h), (l, -h + c), (l, h - c), (l - c, h), (-l + c, h), (-l, h - c), (-l, -h + c)]
    return _p([a + u * x / 2 + n * y / 2 for x, y in s], [b + u * x / 2 + n * y / 2 for x, y in s], mat, pan)


def _p(A, B, mat, pan): return __import__('fonderie')._prisme([tuple(v) for v in A], [tuple(v) for v in B], mat, pan)


def panneau(pts, ep, mat, vers=(0, 1.2, 1.4), pan=.014, retrait=.05):
    """plaque plane à quatre coins, rentrée vers son centre"""
    P = [Vector(p) for p in pts]; c = sum(P, Vector()) / len(P); n = (P[1] - P[0]).cross(P[-1] - P[0]).normalized()
    if n.dot(Vector(vers) - c) < 0: n = -n
    P = [p + (c - p).normalized() * retrait for p in P]
    return _p(P, [p + n * ep for p in P], mat, pan)


def peinture(nom, *a, **k):
    """comme matiere(), pour de petites pièces : l'usure reste au ras des arêtes au lieu de tout manger"""
    matiere(nom, *a, **k); m = MATS[nom]
    for n in m.node_tree.nodes:
        if n.type == 'BEVEL': n.inputs[0].default_value = .012
    return m


def poser(lot, M):
    for o in lot: o.data.transform(M)


def verriere():
    P = Pochoir(-2, 0, 2, 3); P.danger(-.5, 2.30, .5, 2.36, .08)
    peinture('arceau', ARDOISE, usure=0.34, rouille=0.25, graine=211); peinture('bord', IVOIRE, usure=0.34, graine=213, rouille=0.3)
    peinture('flanc', VERT, usure=0.36, graine=215, rouille=0.3); peinture('nez', IVOIRE, usure=.72, graine=217, rouille=1.); peinture('tole', (.034, .032, .030), usure=0.42, rug=.6, rouille=0.4, larmes=True, graine=219)
    # plancher, puis le creux des pieds
    dalle([(-1.42, -.02), (1.42, -.02), (1.36, 1.9), (.78, 3.1), (-.78, 3.1), (-1.36, 1.9)], -.12, -.004, 'tole', .01)
    for s in (-1, 1): dalle([(s * .60, .15), (s * .64, .15), (s * .64, 2.6), (s * .60, 2.6)][::s], -.004, .012, 'acier', .004)
    boulons([(s * x, y, 0) for s in (-1, 1) for x in (.55, 1.25) for y in (.2, 1.0, 1.8)], .02, .008, axe='z')
    for f in (lambda p: p, g):
        s = f((1, 0, 0))[0]; q0, q1, q2, t0, t1, t2 = map(f, (S0, S1, S2, T0, T1, T2))
        # flancs, du plancher à l'appui : trois hauteurs de tôle
        for a, b, ba, bb in ((q0, q1, (s * 1.42, .10, 0), (s * 1.36, 1.9, 0)), (q1, q2, (s * 1.36, 1.9, 0), (s * .78, 3.1, 0))):
            A, B, C, D = map(Vector, (a, b, bb, ba))
            _p([A, B, C, D], [v + Vector((s * .12, .06, 0)) for v in (A, B, C, D)], 'sombre', 0)
            for k0, k1, m in ((.0, .34, 'flanc'), (.36, .97, 'flanc')):
                panneau([D.lerp(A, k0), C.lerp(B, k0), C.lerp(B, k1), D.lerp(A, k1)], .045, m, retrait=.03)
            for k in (.12, .5, .88): 
                p = D.lerp(A, .35).lerp(C.lerp(B, .35), k) + Vector((-s * .05, 0, 0)); bloc(p.x, p.y, p.z, .035, .05, .10, 'acier', .008)
        # appuis épais, arceaux, longerons du toit
        poutre(q0, q1, .17, .20, 'bord', bout=.03); poutre(q1, q2, .17, .20, 'bord', bout=.03)
        poutre(q0, t0, .16, .15, 'arceau'); poutre(q1, t1, .135, .15, 'arceau', bout=.03); poutre(q2, t2, .115, .13, 'arceau', bout=.03)
        poutre(t0, t1, .13, .15, 'arceau', bout=.03); poutre(t1, t2, .12, .14, 'arceau', bout=.03)
        # plats boulonnés sur les arceaux, goussets aux nœuds
        for a, b, l in ((q1, t1, .07), (q2, t2, .06), (q0, t0, .08)):
            A, B = Vector(a), Vector(b); v = (Vector((0, 1.2, 1.6)) - (A + B) / 2).normalized()
            poutre(A.lerp(B, .10) + v * .078, A.lerp(B, .90) + v * .078, l, .02, 'acier', pan=.005)
            for k in (.16, .32, .5, .68, .84):
                p = A.lerp(B, k) + v * .085; o = tube(p, p + v * .014, .013, 'acier', 6, r2=.010)
        for c in (q1, q2, t1, t2):
            C = Vector(c); v = (Vector((0, 1.2, 1.6)) - C).normalized(); coque([tuple(C + v * .055 + Vector(o)) for o in ((.09, 0, 0), (-.09, 0, 0), (0, .09, .02), (0, -.09, -.02), (.05, .05, .07), (-.05, -.05, .07), (.05, 0, -.08), (-.05, 0, -.08))] + [tuple(C + v * .10)], 'bord', .008)
        # joint des vitres
        for a, b in ((q0, q1), (q1, q2), (t0, t1), (t1, t2), (q1, t1), (q2, t2)):
            A, B = Vector(a), Vector(b); v = (A + B) / 2 - Vector((0, 1.2, 1.6)); v.normalize(); poutre(A + v * .06, B + v * .06, .20, .05, 'gomme', pan=.006)
        # poignée de montée, câbles le long de l'arceau
        A, B = Vector(q1).lerp(Vector(t1), .55), Vector(q1).lerp(Vector(t1), .82); i = Vector((-s * .14, -.10, 0))
        tube(A + i, B + i, .016, 'ocre', 8); tube(A, A + i, .014, 'acier', 6); tube(B, B + i, .014, 'acier', 6)
        cable([Vector(q0) + Vector((-s * .10, .10, .05)), Vector(q0).lerp(Vector(t0), .4) + Vector((-s * .11, .10, 0)), Vector(q0).lerp(Vector(t0), .75) + Vector((-s * .09, .11, 0)), Vector(t0) + Vector((-s * .06, .12, -.05))], .017, 'gomme')
        cable([Vector(q0) + Vector((-s * .12, .14, .05)), Vector(q0).lerp(Vector(t0), .5) + Vector((-s * .15, .13, 0)), Vector(t0) + Vector((-s * .10, .14, -.05))], .011, 'ocre')
    for a, w in ((S2, .17), (T1, .13), (T2, .12), (T0, .14)): poutre(a, g(a), w, .16 if w > .15 else .14, 'bord' if w > .15 else 'arceau', bout=.03)
    for a in (S2, T1, T2): A = Vector(a); v = A - Vector((0, 1.2, 1.6)); v.x = 0; v.normalize(); poutre(A + v * .06, Vector(g(a)) + v * .06, .20, .05, 'gomme', pan=.006)
    # toit plein, avec sa rangée de disjoncteurs au-dessus du siège
    dalle([(-1.2, .06), (1.2, .06), (.98, 1.56), (-.98, 1.56)], 2.56, 2.66, 'sombre', .01)
    for x0, x1 in ((-1.02, -.40), (.40, 1.02)): dalle([(x0, .18), (x1, .18), (x1 * (.9 if x1 > .5 else 1), 1.42), (x0 * (.9 if x0 < -.5 else 1), 1.42)], 2.50, 2.57, 'arceau', .016)
    bloc(0, .86, 2.47, .70, .96, .13, 'bord', .025, haut=(1.12, 1.06)); bloc(0, .86, 2.402, .60, .84, .014, 'sombre', .004)
    for j in range(5):
        y = .54 + j * .155; bloc(0, y + .075, 2.396, .56, .012, .012, 'acier', 0)
        for i in range(7):
            x = -.225 + i * .075
            if (i * 3 + j) % 5: tube((x, y, 2.396), (x, y + (.012 if (i + j) % 3 else -.012), 2.358), .0065, 'acier', 6); tube((x, y, 2.398), (x, y, 2.388), .013, 'gomme', 8)
            else: bloc(x, y, 2.392, .034, .034, .014, 'temoin' if (i + j) % 2 else 'ocre', .003)
    for s in (-1, 1): cable([(s * .36, .3, 2.44), (s * .55, .24, 2.36), (s * .8, .2, 2.44), (s * 1.0, .14, 2.46)], .02, 'gomme')
    # le nez, dehors, sous la vitre
    A, B = Vector(S2), Vector(g(S2)); dalle([(.86, 3.30), (.62, 4.7), (-.62, 4.7), (-.86, 3.30)], .56, .74, 'nez', .03)
    for x0, x1 in ((-.80, -.27), (-.25, .25), (.27, .80)): dalle([(x0, 3.42), (x1, 3.42), (x1 * .80, 4.55), (x0 * .80, 4.55)], .74, .775, 'nez', .014)
    boulons([(x, y, .775) for x in (-.7, -.34, .34, .7) for y in (3.5, 3.95)], .018, .012, axe='z')
    bloc(.0, 4.36, .82, .16, .22, .10, 'sombre', .02); tube((0, 4.42, .86), (0, 5.15, .90), .018, 'acier', 6, r2=.006); tube((.46, 3.7, .77), (.46, 3.72, 1.02), .012, 'acier', 6); bloc(.46, 3.72, 1.03, .06, .04, .04, 'temoin', .005)
    bloc(-.46, 3.9, .81, .20, .34, .08, 'acier', .016)
    return module('verriere', True)


def bouton(x, y, z, k, r=.014):
    if k == 0: tube((x, y, z), (x, y, z + .012), r, 'gomme', 10); tube((x, y, z + .01), (x + .004, y - .01, z + .040), r * .42, 'acier', 6)
    elif k == 1: bloc(x, y, z + .008, r * 2.1, r * 2.1, .020, 'touche', .004)
    elif k == 2: bloc(x, y, z + .007, r * 1.9, r * 1.9, .016, 'temoin', .003)
    elif k == 3: tube((x, y, z), (x, y, z + .024), r * 1.15, 'sombre', 10, .003, r2=r); bloc(x, y + r * .5, z + .026, .004, r, .004, 'touche', 0)
    else: bloc(x, y, z + .008, r * 2.1, r * 2.1, .018, 'ocre', .004)


def pupitre():
    P = Pochoir(-1.4, 0, 1.4, 2.4); P.texte('POSTE', 0, .52, .10, 'blanc'); P.texte('RÉGIE', -.42, .52, .05, 'blanc'); P.signe(.42, .52, .11); P.danger(-.30, .40, .30, .44, .06)
    peinture('meuble', ARDOISE, usure=0.32, pochoir=P, graine=231, rouille=0.2); peinture('dessus', (.055, .052, .046), usure=0.18, rug=.78, graine=233, rouille=0.08)
    peinture('cadre_ecran', IVOIRE, usure=0.26, graine=235, rouille=0.15); peinture('touche', (.42, .37, .28), usure=0.1, rug=.6, rouille=0.03, graine=237); peinture('cuir', (.062, .034, .022), usure=0.18, rug=.7, rouille=0.05, fond=(.16, .11, .075), graine=239)
    # caisson central : du plancher à la tablette, puis la visière au-dessus des écrans
    profil([(2.02, .12), (1.98, .60), (1.72, .74), (1.70, .80), (2.42, 1.00), (2.74, 1.02), (2.95, .86), (2.95, .12)], -.66, .66, 'meuble', .02)
    for s in (-1, 1): _p([(s * .66, 1.98, .60), (s * .66, 1.72, .74), (s * .66, 1.70, .80), (s * .66, 2.42, 1.00), (s * .66, 2.74, 1.02), (s * .66, 2.95, .86)], [(s * 1.24, 1.66, .60), (s * 1.18, 1.44, .74), (s * 1.17, 1.42, .80), (s * 1.30, 2.02, .98), (s * 1.16, 2.36, 1.00), (s * .98, 2.62, .86)], 'meuble', .018)
    # tablette aux commandes, devant les écrans
    n = len(PIECES); bloc(0, 0, 0, 1.22, .34, .02, 'dessus', .006)
    for j in range(4):
        for i in range(17):
            x = -.53 + i * .066
            if abs(x) < .08 and j < 3: continue
            k = (0, 1, 1, 3, 1, 2, 0, 4)[(i * 5 + j * 3 + i // 4) % 8]; bouton(x, -.12 + j * .078, .008, k)
    for x in (-.335, .335): bloc(x, 0, .012, .010, .30, .012, 'acier', .002)
    bloc(0, -.035, .02, .13, .20, .035, 'sombre', .010); bloc(0, -.04, .055, .05, .05, .06, 'ocre', .010); tube((0, -.04, .04), (0, -.075, .13), .010, 'acier', 8); bloc(0, -.082, .14, .09, .035, .032, 'gomme', .010)
    poser(PIECES[n:], Matrix.Translation((0, 1.90, .872)) @ Euler((math.radians(15.5), 0, 0)).to_matrix().to_4x4())
    # trois écrans : centre 0,56 x 0,34 ; côtés 0,40 x 0,28 (mêmes cotes dans src/cockpitDecor.js)
    for (x, y, z, l, h, rz) in ((0, 2.42, 1.115, .56, .34, 0), (-.68, 2.20, 1.085, .40, .28, 34), (.68, 2.20, 1.085, .40, .28, -34)):
        n = len(PIECES); bloc(0, .06, 0, l + .14, .10, h + .13, 'sombre', .02)
        for s in (-1, 1): bloc(s * (l / 2 + .032), -.012, 0, .062, .06, h + .12, 'cadre_ecran', .012); bloc(0, -.012, s * (h / 2 + .030), l + .12, .06, .058, 'cadre_ecran', .012)
        bloc(0, -.075, h / 2 + .062, l + .16, .20, .018, 'sombre', .006); boulons([(s * (l / 2 + .032), -.042, t * (h / 2 + .030)) for s in (-1, 1) for t in (-1, 1)], .010, .008)
        for i in range(5): bloc(-l * .36 + i * l * .18, -.046, -h / 2 - .030, .034, .014, .022, 'touche' if i != 3 else 'temoin', .003)
        for s in (-1, 1): bloc(s * l * .3, .06, -h / 2 - .10, .07, .06, .14, 'acier', .01)
        poser(PIECES[n:], Matrix.Translation((x, y, z)) @ Euler((math.radians(-16), 0, math.radians(rz)), 'XYZ').to_matrix().to_4x4())
    for x in (-.3, -.1, .16, .34): cable([(x, 2.5, 1.0), (x * 1.1, 2.72, 1.08), (x * 1.25, 2.86, .98), (x * 1.2, 2.96, .7)], .015, 'gomme')
    # cadrans ronds entre les écrans
    for s in (-1, 1):
        for i, (dx, dz) in enumerate(((.385, 1.21), (.40, 1.06))):
            c = Vector((s * dx, 2.33, dz)); d = Vector((0, -1, .28)).normalized(); tube(c + d * -.10, c + d * .012, .054, 'cadre_ecran', 14, .006); tube(c + d * .010, c + d * .016, .042, 'sombre', 14); a = .8 + i * 1.3 + s * .4; u = Vector((math.cos(a), 0, math.sin(a))); poutre(c + d * .019, c + d * .019 + u * .034, .006, .004, 'temoin', pan=0)
    # consoles latérales, de part et d'autre du siège
    for s in (-1, 1):
        dalle([(s * .66, .55), (s * 1.30, .55), (s * 1.30, 1.72), (s * .72, 1.86), (s * .60, 1.62), (s * .60, .62)][::s], .0, .64, 'meuble', .02)
        dalle([(s * .64, .60), (s * 1.27, .60), (s * 1.27, 1.40), (s * .64, 1.52)][::s], .64, .662, 'dessus', .008)
        for j in range(8):
            for i in range(6):
                x, y = s * (.84 + i * .072), .68 + j * .088
                if (i * 7 + j * 5 + (s > 0)) % 6 == 0: continue
                bouton(x, y, .662, (1, 0, 3, 1, 2, 1, 4, 0, 1)[(i * 4 + j * 7 + (3 if s > 0 else 0)) % 9])
        bloc(s * 1.13, 1.40, .70, .22, .05, .10, 'sombre', .010, rx=20)
        # accoudoir
        bloc(s * .66, .92, .735, .10, .46, .05, 'cuir', .02, seg=2); bloc(s * .66, .92, .69, .05, .34, .06, 'acier', .008)
    # à gauche, la manette des gaz ; à droite, le manche
    bloc(-.70, 1.30, .68, .13, .34, .05, 'sombre', .012); bloc(-.70, 1.30, .708, .03, .28, .012, 'gomme', .002)
    for dx in (-.026, .026): tube((-.70 + dx, 1.30, .69), (-.70 + dx, 1.38, .87), .010, 'acier', 8)
    bloc(-.70, 1.385, .885, .115, .045, .045, 'ocre', .014, seg=2)
    for k in range(5): bloc(-.625, 1.18 + k * .06, .708, .018, .006, .006, 'touche', 0)
    tube((.70, 1.34, .66), (.70, 1.34, .73), .062, 'gomme', 12, .01, r2=.034); tube((.70, 1.34, .72), (.70, 1.355, .80), .017, 'acier', 8)
    n = len(PIECES); bloc(0, 0, 0, .046, .056, .15, 'gomme', .016, seg=2, haut=(.92, 1.0)); bloc(0, -.004, .088, .062, .072, .044, 'sombre', .012); bloc(0, -.034, .100, .020, .014, .018, 'ocre', .004); bloc(0, .032, .05, .014, .022, .034, 'ocre', .004); bloc(.016, -.01, .113, .014, .014, .010, 'temoin', .002)
    poser(PIECES[n:], Matrix.Translation((.70, 1.36, .865)) @ Euler((math.radians(-10), 0, math.radians(8))).to_matrix().to_4x4())
    # palonniers, tuyaux sous le pupitre, une tasse cabossée qui traîne
    for s in (-1, 1): bloc(s * .20, 1.86, .17, .15, .05, .20, 'acier', .012, rx=-28); tube((s * .20, 1.90, .10), (s * .20, 2.05, .30), .016, 'acier', 6)
    tube((-1.0, .66, .16), (-1.0, 1.7, .16), .05, 'ocre', 8); 
    tube((1.02, .74, .662), (1.02, .74, .752), .034, 'cadre_ecran', 14, .004, r2=.038); tube((1.02, .74, .742), (1.02, .74, .754), .030, 'sombre', 14)
    return module('pupitre', True)


if __name__ == '__main__':
    if 'verriere' in QUOI: vider(); communs(21); cuire('verriere', [verriere()], RES, SPP, SORTIE)
    if 'pupitre' in QUOI: vider(); communs(23); cuire('pupitre', [pupitre()], RES, SPP, SORTIE)
