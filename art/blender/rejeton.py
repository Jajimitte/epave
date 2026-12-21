"""Rejeton : insectoïde de l'essaim, de la taille d'un gros chien (B4).

Six pattes articulées (fémur + tibia), abdomen en trois segments à épines
dorsales, tête à trois yeux luisants et deux mandibules, veines violettes
émissives sur la carapace. Avant vers -Y (Blender) = +Z dans three.js.
Échelle du jeu : Kael mesure ~3,3 unités ; le Rejeton ~1,9 de haut au garrot
pattes comprises, ~3,9 de long mandibules comprises.
"""
import math
from mathutils import Vector, Matrix
import kit, matieres as M
from organique import loft, blob, coque, epine, bezier

NOM = 'rejeton'
# budget de sommets par pièce après allègement (Blender ; le .glb en a un peu plus : coutures UV)
BUD = {'thorax': 1300, 'head': 1250, 'mandible_L': 260, 'mandible_R': 260,
       'abdomen_a': 950, 'abdomen_b': 850, 'abdomen_c': 700}
for s in 'LR':
    for i in (1, 2, 3):
        BUD['leg%s%d_femur' % (s, i)] = 300
        BUD['leg%s%d_tibia' % (s, i)] = 330
METAL = 0.0


def mats():
    M.carapace('carapace', vein=.65, base=(.02, .007, .03))
    M.carapace('chitine', vein=.06, base=(.012, .005, .018))
    M.chair('chair')
    M.oeil('oeil')
    M.os_('os')


# pattes : (y de la hanche, genou (x, y, z), pied (x, y))
LEGS = {1: (-.34, (.86, -.74, 1.42), (1.28, -1.26)),
        2: (0.0, (.96, -.06, 1.48), (1.48, -.1)),
        3: (.32, (.84, .7, 1.4), (1.3, 1.22))}
HIP_X, HIP_Z = .34, .96


def thorax():
    P = [blob('t_core', (0, 0, .98), (.4, .52, .3), 'chair', amp=.05, seed=1),
         coque('t_dome', (0, .02, 1.0), (.47, .56, .36), 'carapace', cut=-.15, thick=.05, amp=.04, seed=2),
         coque('t_pron', (0, -.36, 1.08), (.4, .26, .32), 'carapace', cut=-.1, thick=.04, rot=(-18, 0, 0), seed=3),
         coque('t_back', (0, .38, 1.06), (.42, .24, .3), 'chitine', cut=-.1, thick=.04, rot=(14, 0, 0), seed=4)]
    # crête dorsale et petites épines
    P.append(loft('t_ridge', bezier([(0, -.45, 1.36), (0, 0, 1.42), (0, .45, 1.32)], 12), lambda u: .045, 'chitine', n=6, squash=(1, .5)))
    for k, y in enumerate((-.22, .12)):
        P.append(epine('t_sp%d' % k, (0, y, 1.38), (0, y + .2, 1.66), .07, 'os', bend=(0, -.04, .04)))
    for s in (-1, 1):
        for i, (hy, _, _) in LEGS.items():
            P.append(blob('t_sock%d%d' % (s, i), (s * HIP_X, hy, HIP_Z), (.13, .13, .13), 'chair', segs=12, rings=8, amp=.03, seed=i))
        # plaques latérales
        P.append(coque('t_side%d' % s, (s * .3, 0, .92), (.2, .5, .22), 'carapace', normal=(s, 0, 0), cut=0, thick=.035, seed=5 + s))
    return P


def head():
    P = [blob('h_core', (0, -.86, .96), (.27, .42, .22), 'chair', amp=.04, seed=7, sharp=(1, -.2)),
         coque('h_dome', (0, -.82, 1.0), (.31, .46, .26), 'carapace', cut=-.2, thick=.045, amp=.03, seed=8, rot=(-8, 0, 0)),
         blob('h_neck', (0, -.55, 1.02), (.22, .2, .2), 'chair', segs=16, rings=10, amp=.05, seed=9)]
    eyes = [(-.16, -1.1, 1.06, .085), (.16, -1.1, 1.06, .085), (0, -1.02, 1.21, .1)]
    for k, (x, y, z, r) in enumerate(eyes):
        P.append(blob('h_eye%d' % k, (x, y, z), (r, r * .8, r), 'oeil', segs=16, rings=10))
        P.append(coque('h_brow%d' % k, (x, y + .02, z + .02), (r * 1.6, r * 1.3, r * 1.4), 'chitine', normal=(0, .3, 1), cut=.15, thick=.03, seed=k))
    # bouche : chair et dents
    P.append(blob('h_mouth', (0, -1.16, .86), (.15, .1, .09), 'chair', segs=16, rings=10, amp=.05, seed=10))
    for k in range(5):
        x = -.1 + k * .05
        P.append(epine('h_tooth%d' % k, (x, -1.2, .9), (x * .8, -1.27, .8), .018, 'os', n=6, seg=4))
    # cornes arrière
    for s in (-1, 1):
        P.append(epine('h_horn%d' % s, (s * .18, -.7, 1.18), (s * .3, -.42, 1.4), .06, 'chitine', bend=(s * .05, 0, .06)))
    return P


def mandible(s):
    b = (s * .17, -1.12, .9)
    pts = bezier([b, (s * .38, -1.38, .88), (s * .26, -1.66, .84), (s * .04, -1.66, .8)], 14)
    P = [loft('m_main', pts, lambda u: .1 * (1 - u) ** .8 + .006, 'os', n=10, squash=(1, .6)),
         blob('m_base', b, (.07, .07, .07), 'chitine', segs=12, rings=8)]
    for k, u in enumerate((.35, .5, .65)):
        p = pts[int(u * 13)]
        inward = Vector((-s * .07, -.02, 0))
        P.append(epine('m_ser%d' % k, p, p + inward, .02, 'os', n=6, seg=4))
    return P


def abdomen(seg):
    if seg == 'a':
        c, r, sp = (0, .78, 1.08), (.4, .4, .32), [(.6, 1.36, .32), (.92, 1.36, .28)]
    elif seg == 'b':
        c, r, sp = (0, 1.34, 1.14), (.35, .38, .28), [(1.22, 1.38, .3), (1.48, 1.36, .24)]
    else:
        c, r, sp = (0, 1.92, 1.06), (.25, .46, .2), [(1.8, 1.24, .2), (2.04, 1.14, .14)]
    cx, cy, cz = c
    P = [blob('a_core', c, (r[0] * .9, r[1] * .95, r[2] * .9), 'chair', amp=.05, seed=cy, sharp=(1, .9) if seg == 'c' else None),
         coque('a_plate', (cx, cy - .04, cz + .02), r, 'carapace', cut=-.3, thick=.045, amp=.04, seed=cy * 3,
               rot=(4 if seg != 'c' else 10, 0, 0))]
    for k, (y, z, h) in enumerate(sp):
        P.append(epine('a_sp%d' % k, (0, y, z), (0, y + h * .9, z + h * 1.3), .085 * h / .3, 'os', bend=(0, -.05, .05)))
        for s in (-1, 1):
            P.append(epine('a_ls%d%d' % (k, s), (s * r[0] * .75, y, z - .12), (s * (r[0] + .18), y + .14, z + .02), .035, 'chitine', n=6, seg=4))
    if seg == 'c':  # dard
        P.append(epine('a_sting', (0, 2.32, 1.0), (0, 2.62, .82), .07, 'os', bend=(0, 0, .06)))
    # anneau de chair entre les segments
    P.append(blob('a_ring', (0, cy - r[1] * .85, cz), (r[0] * .8, .08, r[2] * .8), 'chair', segs=16, rings=8, amp=.06, seed=cy))
    return P


def femur(s, i):
    hy, (kx, ky, kz), _ = LEGS[i]
    h = Vector((s * HIP_X, hy, HIP_Z)); k = Vector((s * kx, ky, kz))
    mid = (h + k) / 2 + Vector((s * .06, 0, .12))
    pts = bezier([h, mid, k], 12)
    P = [loft('f_main', pts, lambda u: .14 - .045 * u + .03 * math.sin(u * math.pi), 'chitine', n=10, squash=(1, .8)),
         coque('f_plate', (h + k) / 2 + Vector((0, 0, .05)), (.12, .12, .12), 'carapace', normal=(0, 0, 1), cut=0, thick=.03)]
    # la plaque suit le fémur : étirée le long de l'os
    pl = P[1]
    d = (k - h); L = d.length
    from mathutils import Matrix
    q = Vector((1, 0, 0)).rotation_difference(d.normalized())
    pl.data.transform(Matrix.Translation(-((h + k) / 2 + Vector((0, 0, .05)))))
    pl.data.transform(Matrix.Diagonal((L * 3.6, 1.0, .9, 1)))
    pl.data.transform(q.to_matrix().to_4x4())
    pl.data.transform(Matrix.Translation((h + k) / 2 + Vector((0, 0, .06))))
    P.append(epine('f_sp', mid + Vector((0, 0, .08)), mid + Vector((s * .05, 0, .3)), .04, 'os', n=6))
    return P


def tibia(s, i):
    _, (kx, ky, kz), (fx, fy) = LEGS[i]
    k = Vector((s * kx, ky, kz)); f = Vector((s * fx, fy, .02))
    mid = (k + f) / 2 + Vector((s * .14, 0, .1))
    pts = bezier([k, mid, f + Vector((0, 0, .18)), f], 14)
    P = [blob('ti_knee', k, (.1, .1, .1), 'chair', segs=14, rings=10, amp=.04, seed=i + s),
         loft('ti_main', pts, lambda u: .11 * (1 - u) ** .65 + .008, 'chitine', n=10, squash=(1, .85))]
    # épines au dos du tibia et ergot près du pied
    for j, u in enumerate((.25, .5)):
        p = pts[int(u * 13)]
        P.append(epine('ti_sp%d' % j, p, p + Vector((s * .16, 0, .1)), .03, 'os', n=6, seg=4))
    p = pts[11]
    P.append(epine('ti_claw', p, p + Vector((0, -.14 if i < 3 else .14, -.04)), .025, 'os', n=6, seg=4))
    return P


def build():
    """construit le Rejeton haute définition. Renvoie (pièces, parents)."""
    kit.reset(); mats()
    p = {}
    p['thorax'] = kit.join(thorax(), 'thorax', (0, 0, 1.0))
    HEAD = Vector((0, -.5, 1.02))
    p['head'] = kit.join(head(), 'head', HEAD)
    p['head'].data.transform(Matrix.Scale(1.15, 4))
    for s, n in ((1, 'L'), (-1, 'R')):
        o = kit.join(mandible(s), 'mandible_' + n, (s * .17, -1.12, .9))
        o.location = HEAD + (o.location - HEAD) * 1.15  # suit l'agrandissement de la tête
        p['mandible_' + n] = o
    p['abdomen_a'] = kit.join(abdomen('a'), 'abdomen_a', (0, .42, 1.06))
    p['abdomen_b'] = kit.join(abdomen('b'), 'abdomen_b', (0, 1.0, 1.12))
    p['abdomen_c'] = kit.join(abdomen('c'), 'abdomen_c', (0, 1.55, 1.1))
    par = [('head', 'thorax'), ('mandible_L', 'head'), ('mandible_R', 'head'),
           ('abdomen_a', 'thorax'), ('abdomen_b', 'abdomen_a'), ('abdomen_c', 'abdomen_b')]
    for s, n in ((1, 'L'), (-1, 'R')):
        for i in (1, 2, 3):
            hy, (kx, ky, kz), _ = LEGS[i]
            fn, tn = 'leg%s%d_femur' % (n, i), 'leg%s%d_tibia' % (n, i)
            p[fn] = kit.join(femur(s, i), fn, (s * HIP_X, hy, HIP_Z))
            p[tn] = kit.join(tibia(s, i), tn, (s * kx, ky, kz))
            par += [(fn, 'thorax'), (tn, fn)]
    return p, par
