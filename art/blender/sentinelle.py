"""Sentinelle : drone de sécurité du vaisseau, à moitié contaminé (B4).

Coque métallique cabossée et brûlée, bandes de danger, nacelles de
propulsion, œil rouge en tourelle, deux petits bras à pinces. Le flanc
gauche est envahi par la chair de l'essaim, qui sort d'une brèche, et des
vrilles pendent dessous. Flotte : l'origine du modèle est au sol, le corps
à 2,3 unités ; le jeu fait monter et descendre 'body'.
Avant vers -Y (Blender) = +Z dans three.js.
"""
import math
from mathutils import Vector, Matrix
import kit, matieres as M
from organique import loft, blob, coque, epine, bezier

NOM = 'sentinelle'
ANGLE = 48          # arêtes vives sur le métal
ECHELLE = .88
BUD = {'body': 3800, 'eye': 900, 'growth': 1900,
       'arm_L': 380, 'arm_R': 380, 'pincer_L_a': 200, 'pincer_L_b': 200, 'pincer_R_a': 200, 'pincer_R_b': 200,
       'tendril_1': 300, 'tendril_2': 300, 'tendril_3': 300}
Z = 2.3
S = kit.sbox; C = kit.scyl


def mats():
    M.coque_peinte('coque', (.075, .085, .095), metal=.6, rough=.4, scorch=.3, chip=.565, chipcol=(.22, .22, .23), taches=.74)
    M.coque_peinte('sombre', (.03, .032, .035), metal=.8, rough=.5, chip=.57, chipcol=(.2, .2, .21), taches=.74)
    M.danger('danger')
    M.lueur('oeil_rouge', (1, .05, .02), base=(.3, .01, .005))
    M.lueur('propulseur', (.75, .36, .08), base=(.2, .1, .03))
    M.chair('chair', glow=.12)
    M.coque_peinte('decal', (.45, .43, .38), metal=.1, rough=.6)
    M.os_('os')


def dent(o, center, radius, depth):
    """enfonce la coque autour d'un point (impact)"""
    c = Vector(center)
    for v in o.data.vertices:
        d = (v.co - c).length
        if d < radius:
            v.co -= v.normal * depth * (1 - d / radius) ** 2


def body():
    P = []
    hull = S('b_hull', (1.15, 1.25, .6), (0, 0, Z), 'coque', taper=(.82, .78, .92, .9), hard=.22)
    for c, r, d in (((.35, -.5, Z + .2), .22, .07), ((-.45, .3, Z + .25), .18, .05), ((-.2, -.55, Z - .15), .15, .04)):
        dent(hull, c, r, d)
    P.append(hull)
    P.append(S('b_top', (.72, .8, .12), (0, .04, Z + .32), 'coque', taper=(.85, .85, 1, 1), hard=.05))
    P.append(S('b_topv', (.36, .3, .06), (-.08, .2, Z + .4), 'sombre', hard=.02, lvl=1))
    for i in range(4):
        P.append(S('b_vent%d' % i, (.3, .035, .03), (-.08, .09 + i * .07, Z + .43), 'sombre', hard=.008, lvl=1))
    P.append(S('b_belly', (.9, .95, .14), (0, 0, Z - .32), 'sombre', taper=(1, 1, .82, .8), hard=.05))
    P.append(S('b_band', (1.0, .1, .2), (0, -.5, Z - .1), 'danger', hard=.03, taper=(1, 1, .9, 1)))
    # nacelles de propulsion
    for s in (-1, 1):
        x = s * .66
        P.append(C('b_pod%d' % s, .19, .62, (x, .05, Z - .02), 'coque', 'Y', hard=.04))
        P.append(C('b_podr%d' % s, .21, .08, (x, -.24, Z - .02), 'sombre', 'Y', hard=.015))
        P.append(C('b_noz%d' % s, .13, .14, (x, .05, Z - .24), 'sombre', 'Z', hard=.02, r2=.1))
        P.append(C('b_fire%d' % s, .085, .02, (x, .05, Z - .315), 'propulseur', 'Z', hard=.005))
        P.append(S('b_strut%d' % s, (.24, .3, .1), (s * .5, .05, Z), 'sombre', hard=.03))
    # œillère autour de l'œil, antenne tordue, projecteur mort, plaque d'immatriculation
    P.append(kit.ring('b_socket', .24, .06, (0, -.6, Z + .02), (0, -1, 0), 'sombre', maj=32, mino=10))
    P.append(S('b_brow', (.6, .22, .1), (0, -.55, Z + .26), 'coque', hard=.04, rot=(-12, 0, 0)))
    P.append(kit.hose('b_ant', [(-.3, .35, Z + .35), (-.34, .45, Z + .75), (-.18, .62, Z + .95)], .014, 'sombre', res=6))
    P.append(C('b_antb', .05, .08, (-.3, .35, Z + .36), 'sombre', 'Z', hard=.01))
    P.append(C('b_lamp', .07, .08, (-.32, -.56, Z - .12), 'sombre', 'Y', hard=.01))
    P.append(kit.stencil('b_num', 'S-07', (.3, -.64, Z - .1), (0, -1, 0), .09))
    P.append(S('b_plate', (.26, .02, .1), (.3, -.625, Z - .1), 'danger', hard=.008, lvl=1))
    # rivets
    pts = [(x, -.58, Z + .14) for x in (-.36, -.2, .2, .36)]
    P += kit.bolts('b_rv', pts, (0, -1, .2), .02, 'sombre')
    return P


def eye():
    c = Vector((0, -.66, Z + .02))
    return [C('e_house', .19, .14, tuple(c), 'sombre', 'Y', hard=.02),
            kit.ring('e_ring', .16, .025, tuple(c + Vector((0, -.07, 0))), (0, -1, 0), 'coque', maj=28, mino=8),
            kit.dome('e_lens', .135, tuple(c + Vector((0, -.06, 0))), (0, -1, 0), 'oeil_rouge', scale=(1, 1, .7), segs=24, rings=12),
            C('e_shutter', .2, .03, tuple(c + Vector((0, -.02, .15))), 'coque', 'Y', hard=.01)]


def arm(s):
    sh = Vector((s * .3, -.42, Z - .3)); wr = Vector((s * .33, -.74, Z - .58))
    el = (sh + wr) / 2 + Vector((s * .06, .1, 0))
    return [C('a_sh', .08, .12, tuple(sh), 'sombre', 'X', hard=.015),
            loft('a_up', [sh, el], [.05, .045], 'coque', n=8, lvl=0),
            loft('a_lo', [el, wr], [.042, .04], 'coque', n=8, lvl=0),
            blob('a_el', el, (.055, .055, .055), 'sombre', segs=12, rings=8),
            C('a_wr', .055, .06, tuple(wr), 'sombre', 'X', hard=.01)]


def pincer(s, k):
    wr = Vector((s * .33, -.74, Z - .58))
    side = 1 if k == 'a' else -1
    b = wr + Vector((0, -.02 * side, -.04))
    pts = bezier([b, b + Vector((0, -.08 * side - .05, -.08)), b + Vector((0, -.02 * side - .09, -.17))], 8)
    return [loft('p_f', pts, lambda u: .03 * (1 - u) + .004, 'sombre', n=6, squash=(.6, 1)),
            S('p_tip', (.02, .03, .05), tuple(pts[-2]), 'danger', hard=.008, lvl=1)]


def growth():
    """la chair a pris le flanc gauche (+X) et le dessus : masse, cloques, vrilles collées"""
    P = [blob('g_mass', (.5, .08, Z + .18), (.36, .48, .3), 'chair', amp=.12, scale=2.5, seed=3, lvl=1),
         blob('g_top', (.22, .2, Z + .36), (.3, .32, .1), 'chair', amp=.1, scale=3, seed=4, lvl=1),
         blob('g_side', (.68, -.2, Z - .1), (.14, .28, .2), 'chair', amp=.1, scale=3, seed=5, lvl=1)]
    for k, (c, r) in enumerate((((.62, -.3, Z + .3), .09), ((.4, .35, Z + .35), .08), ((.75, .25, Z + .05), .1))):
        P.append(blob('g_pod%d' % k, c, (r, r, r * 1.2), 'chair', segs=16, rings=10, amp=.08, seed=k, lvl=1))
    # vrilles qui rampent sur la coque vers l'œil et vers l'arrière
    for k, pts in enumerate(([(.4, -.2, Z + .3), (.15, -.42, Z + .32), (.02, -.55, Z + .22)],
                             [(.5, .3, Z + .25), (.2, .55, Z + .2), (-.05, .62, Z + .05)],
                             [(.6, 0, Z - .15), (.45, -.3, Z - .28), (.2, -.48, Z - .3)])):
        P.append(loft('g_cr%d' % k, bezier(pts, 10), lambda u: .045 * (1 - u) + .01, 'chair', n=8, bumps=.3, bump_scale=8, seed=k))
    # épines d'os qui ont percé la coque
    for k, (b, t) in enumerate((((.55, 0, Z + .4), (.72, .1, Z + .75)), ((.35, .15, Z + .42), (.38, .3, Z + .72)),
                                ((.7, -.15, Z + .25), (.95, -.18, Z + .45)))):
        P.append(epine('g_sp%d' % k, b, t, .055, 'os', n=8, bend=(.02, 0, .04)))
    return P


TENDRILS = {1: (.55, -.05, Z - .25, .85), 2: (.4, .3, Z - .3, 1.1), 3: (.65, .25, Z - .2, .7)}


def tendril(i):
    x, y, z, L = TENDRILS[i]
    b = Vector((x, y, z))
    pts = bezier([b, b + Vector((.05, -.05, -L * .4)), b + Vector((-.06, .04, -L * .75)), b + Vector((.02, -.06, -L))], 14)
    return [loft('t_main', pts, lambda u: .05 * (1 - u) ** .7 + .004, 'chair', n=8, bumps=.25, bump_scale=10, seed=i)]


def build():
    kit.reset(); mats()
    p = {}
    p['body'] = kit.join(body(), 'body', (0, 0, Z))
    p['eye'] = kit.join(eye(), 'eye', (0, -.62, Z + .02))
    p['growth'] = kit.join(growth(), 'growth', (.45, .05, Z + .15))
    par = [('eye', 'body'), ('growth', 'body')]
    for s, n in ((1, 'L'), (-1, 'R')):
        p['arm_' + n] = kit.join(arm(s), 'arm_' + n, (s * .3, -.42, Z - .3))
        wr = (s * .33, -.74, Z - .58)
        for k in 'ab':
            p['pincer_%s_%s' % (n, k)] = kit.join(pincer(s, k), 'pincer_%s_%s' % (n, k), wr)
            par.append(('pincer_%s_%s' % (n, k), 'arm_' + n))
        par.append(('arm_' + n, 'body'))
    for i in TENDRILS:
        x, y, z, _ = TENDRILS[i]
        p['tendril_%d' % i] = kit.join(tendril(i), 'tendril_%d' % i, (x, y, z))
        par.append(('tendril_%d' % i, 'growth'))
    return p, par
