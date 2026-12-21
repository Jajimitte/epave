"""Carcasse : membre d'équipage mort, relevé par l'essaim (B4).

Combinaison de travail orange passé, usée et déchirée (la chair violette
perce par les accrocs), casque fendu d'où sort une excroissance, posture
voûtée, bras trop longs aux doigts devenus griffes, excroissances violettes
qui sortent du dos et des épaules. Avant vers -Y (Blender) = +Z dans three.js.
Échelle du jeu : Kael ~3,3 ; la Carcasse, voûtée, ~2,9 (3,4 redressée).
"""
import math
from mathutils import Vector, Matrix
import kit, matieres as M
from organique import loft, blob, coque, epine, bezier, displace

NOM = 'carcasse'
ECHELLE = .7
BUD = {'pelvis': 600, 'torso': 1500, 'head': 1300, 'growth_back': 900,
       'growth_shoulder_L': 400, 'growth_shoulder_R': 400}
for n in 'LR':
    BUD.update({'upperarm_' + n: 300, 'forearm_' + n: 400, 'hand_' + n: 750,
                'thigh_' + n: 350, 'shin_' + n: 350, 'foot_' + n: 300})

WAIST = Vector((0, .02, 1.78))
HUNCH = Matrix.Rotation(math.radians(46), 4, 'X')   # le haut du corps penche vers l'avant (-Y)
S = kit.sbox


def mats():
    M.combinaison('combi', base=(.1, .078, .03))
    M.combinaison('combi_sombre', base=(.03, .03, .033))
    M.coque_peinte('casque', (.32, .27, .15), metal=.1, rough=.45, chip=.52)
    M.coque_peinte('metal', (.07, .072, .075), metal=.75, rough=.45)
    M.visiere_fendue('visiere')
    M.peau_morte('peau')
    M.chair('chair', glow=.1)
    M.os_('os')


def hunch(p):
    """point du haut du corps (modelé debout) -> position voûtée"""
    return WAIST + (HUNCH @ (Vector(p) - WAIST))


# ---------- bas du corps ----------
def pelvis():
    return [blob('p_hips', (0, 0, 1.64), (.38, .26, .22), 'combi', amp=.04, seed=1),
            blob('p_belt', (0, 0, 1.77), (.39, .275, .06), 'combi_sombre', segs=24, rings=8),
            S('p_buckle', (.12, .04, .08), (0, -.27, 1.78), 'metal', hard=.012, lvl=1),
            S('p_pouch', (.14, .1, .14), (.3, -.12, 1.7), 'combi_sombre', hard=.03, rot=(0, 0, 25)),
            S('p_tool', (.06, .08, .22), (-.36, -.02, 1.62), 'metal', hard=.015, rot=(0, 10, 0))]


LEG = dict(hip=(.21, 0, 1.56), knee=(.25, -.14, .9), ankle=(.27, .06, .2))


def thigh(s):
    h = Vector(LEG['hip']); h.x *= s; k = Vector(LEG['knee']); k.x *= s
    pts = bezier([h, (h + k) / 2 + Vector((0, -.03, 0)), k], 10)
    P = [loft('th', pts, lambda u: .16 - .04 * u, 'combi', n=12, bumps=.12, bump_scale=6, seed=s)]
    if s > 0:  # poche de cuisse
        P.append(S('th_pk', (.07, .2, .22), (h.x + .15, -.03, 1.25), 'combi_sombre', hard=.02))
    else:      # accroc : la chair perce
        P.append(blob('th_rip', (h.x - .02, -.15, 1.2), (.1, .06, .12), 'chair', segs=14, rings=10, amp=.1, seed=3, lvl=1))
    return P


def shin(s):
    k = Vector(LEG['knee']); k.x *= s; a = Vector(LEG['ankle']); a.x *= s
    pts = bezier([k, (k + a) / 2 + Vector((0, .02, 0)), a], 10)
    P = [loft('sh', pts, lambda u: .125 - .03 * u, 'combi', n=12, bumps=.1, bump_scale=7, seed=s + 2),
         blob('sh_knee', k + Vector((0, -.08, 0)), (.13, .08, .13), 'combi_sombre', segs=14, rings=10, amp=.05)]
    return P


def foot(s):
    a = Vector(LEG['ankle']); a.x *= s
    return [blob('f_boot', a + Vector((0, -.14, -.08)), (.13, .3, .12), 'combi_sombre', amp=.04, seed=s, sharp=(1, -.15)),
            blob('f_cuff', a + Vector((0, 0, .08)), (.12, .12, .07), 'combi_sombre', segs=14, rings=8)]


# ---------- haut du corps (modelé debout, voûté ensuite) ----------
def torso():
    P = [blob('t_abs', (0, .02, 1.98), (.34, .25, .25), 'combi', amp=.06, scale=4, seed=2),
         blob('t_chest', (0, 0, 2.34), (.44, .3, .38), 'combi', amp=.05, scale=4, seed=3),
         kit.ring('t_collar', .2, .055, (0, .02, 2.7), (0, -.1, 1), 'combi_sombre', scale=(1.1, 1, 1)),
         blob('t_neck', (0, .03, 2.74), (.13, .13, .12), 'peau', segs=14, rings=10, amp=.06)]
    # bandes réfléchissantes ternies, sangles, plaque nominative
    P.append(S('t_band', (.8, .6, .05), (0, 0, 2.18), 'casque', hard=.02, lvl=1, taper=(1, 1, .96, .96)))
    for s in (-1, 1):
        P.append(kit.hose('t_strap%d' % s, [(s * .2, -.28, 2.62), (s * .26, -.32, 2.3), (s * .22, -.24, 1.98)], .028, 'combi_sombre'))
    P.append(S('t_tag', (.14, .03, .06), (.2, -.31, 2.46), 'metal', hard=.01, lvl=1, rot=(-10, 0, 0)))
    # accrocs : la chair perce la toile, lambeaux autour
    for k, (c, r) in enumerate((((-.18, -.27, 2.32), (.14, .08, .16)), ((.12, -.22, 1.95), (.11, .07, .1)),
                                ((.32, .12, 2.12), (.09, .1, .12)))):
        P.append(blob('t_rip%d' % k, c, r, 'chair', segs=20, rings=14, amp=.12, scale=3, seed=k + 4, lvl=1))
        P.append(coque('t_flap%d' % k, c, (r[0] * 1.5, r[1] * 1.3, r[2] * 1.5), 'combi', normal=(0, -1, .2), cut=.55, thick=.015, seed=k, amp=.08))
    # bouteille d'air éventrée au dos, prise dans la chair
    P.append(kit.scyl('t_tank', .12, .55, (-.14, .33, 2.25), 'metal', 'Z', hard=.02))
    P.append(kit.scyl('t_tank2', .1, .45, (.14, .32, 2.2), 'casque', 'Z', hard=.02))
    P.append(blob('t_tankflesh', (0, .36, 2.12), (.26, .1, .14), 'chair', amp=.1, scale=3, seed=9, lvl=1))
    return P


def head():
    c = Vector((0, -.04, 3.0)); fw = Vector((0, -1, .1)).normalized()
    shell = blob('h_shell', c, (.3, .32, .31), 'casque', segs=36, rings=22)
    # fente : un sillon irrégulier du sommet vers la tempe droite
    for v in shell.data.vertices:
        q = v.co - c
        d = abs(q.x - .1 * math.sin(q.y * 12) + q.z * .25 - .02)
        if d < .035 and q.z > -.05:
            v.co -= q.normalized() * (.05 - d)
    P = [shell,
         coque('h_visor', c, (.31, .325, .315), 'visiere', normal=tuple(fw), cut=.42, thick=.012, segs=36, rings=22),
         kit.ring('h_rim', .275, .025, tuple(c + fw * .13), tuple(fw), 'metal', maj=36, mino=8),
         kit.ring('h_collar', .2, .05, (0, 0, 2.76), (0, 0, 1), 'metal', maj=32, mino=8),
         kit.scyl('h_lamp', .045, .1, (-.24, -.12, 3.12), 'metal', 'Y', hard=.01)]
    # l'excroissance qui sort de la fente
    for k in range(3):
        base = c + Vector((.04 + k * .03, -.05 + k * .08, .26 - k * .03))
        P.append(epine('h_grow%d' % k, base, base + Vector((.1 + k * .06, .12 + k * .05, .22 - k * .05)), .05 - k * .01, 'chair', n=8,
                       bend=(.04, 0, .05)))
    P.append(blob('h_growb', c + Vector((.05, 0, .25)), (.1, .14, .06), 'chair', segs=14, rings=8, amp=.12, scale=4, lvl=1))
    # tuyau d'air arraché
    P.append(kit.hose('h_hose', [(.2, .05, 2.86), (.32, .12, 2.6), (.28, .3, 2.4)], .03, 'combi_sombre'))
    return P


def growth(kind, s=1):
    """excroissances : cosses de chair et épines courbes. kind = 'back' ou 'shoulder'"""
    P = []
    if kind == 'back':
        base = Vector((0, .28, 2.42))
        P.append(blob('g_mass', base, (.3, .18, .3), 'chair', amp=.12, scale=2.5, seed=11, lvl=1))
        spikes = [((-.18, .1, .2), (-.4, .62, .78), .1), ((.05, .12, .26), (.12, .7, 1.0), .12),
                  ((.2, .08, .14), (.5, .55, .62), .09), ((-.06, .16, -.05), (-.2, .78, .25), .08),
                  ((.12, .14, -.12), (.3, .7, -.05), .07)]
        for k, (b, t, r) in enumerate(spikes):
            b = base + Vector(b); t = base + Vector(t)
            P.append(epine('g_sp%d' % k, b, t, r, 'chair' if k % 2 else 'os', n=10, bend=(0, -.08, .1)))
        for k, (o, r) in enumerate((((-.2, .02, -.12), .1), ((.22, -.02, .2), .085), ((0, .08, .32), .07))):
            P.append(blob('g_pod%d' % k, base + Vector(o), (r, r * 1.1, r * 1.3), 'chair', segs=16, rings=10, amp=.08, seed=k, lvl=1))
    else:
        base = Vector((s * .4, .08, 2.62))
        P.append(blob('g_mass', base, (.16, .14, .12), 'chair', segs=18, rings=12, amp=.12, scale=3, seed=12 + s, lvl=1))
        for k, (b, t, r) in enumerate((((0, 0, .06), (s * .22, .12, .5), .07), ((s * .08, .06, .02), (s * .42, .2, .28), .06),
                                       ((-s * .04, .1, .04), (-s * .02, .38, .4), .05))):
            P.append(epine('g_sp%d' % k, base + Vector(b), base + Vector(t), r, 'os' if k == 0 else 'chair', n=8, bend=(0, -.04, .06)))
    return P


# ---------- bras (accrochés aux épaules voûtées, pendent vers le sol) ----------
def arm_points(s):
    sh = hunch((s * .5, .02, 2.6))
    el = sh + Vector((s * .1, -.12, -.78))
    wr = el + Vector((s * .02, -.2, -.82))
    return sh, el, wr


def upperarm(s):
    sh, el, _ = arm_points(s)
    pts = bezier([sh, (sh + el) / 2 + Vector((s * .04, 0, 0)), el], 10)
    return [loft('ua', pts, lambda u: .095 - .015 * u, 'combi', n=12, bumps=.12, bump_scale=6, seed=s),
            blob('ua_sh', sh, (.15, .15, .13), 'combi', segs=16, rings=10, amp=.05)]


def forearm(s):
    _, el, wr = arm_points(s)
    pts = bezier([el, (el + wr) / 2, wr], 12)
    # manche déchirée à mi-longueur : peau morte et veinée en dessous
    mid = (el + wr) / 2
    return [loft('fa_skin', pts, lambda u: .062 - .018 * u, 'peau', n=12, bumps=.15, bump_scale=8, seed=s),
            loft('fa_sleeve', bezier([el, mid + (el - mid) * .1], 6), lambda u: .085 + .015 * u, 'combi', n=12,
                 bumps=.25, bump_scale=9, seed=s + 1, cap1=False),
            blob('fa_elbow', el, (.1, .1, .1), 'combi_sombre', segs=14, rings=8, amp=.05)]


def hand(s):
    _, el, wr = arm_points(s)
    d = (wr - el).normalized()
    side = Vector((s, 0, 0))
    palm = wr + d * .1
    P = [blob('ha_palm', palm, (.08, .07, .11), 'peau', segs=16, rings=10, amp=.1, scale=6)]
    # quatre doigts devenus griffes, très longs, plus un pouce
    for k in range(4):
        off = side * ((k - 1.5) * .045) + Vector((0, -.03, 0))
        b = palm + d * .08 + off
        m = b + d * .22 + off * .6 + Vector((0, -.08, 0))
        t = m + d * .18 + Vector((0, .1 - k * .01, 0)) + off * .3
        pts = bezier([b, m, t], 10)
        P.append(loft('ha_f%d' % k, pts, lambda u: .024 * (1 - u) ** .6 + .002, 'os', n=8))
        P.append(blob('ha_k%d' % k, b, (.025, .025, .025), 'peau', segs=10, rings=6))
    b = palm + side * .07
    P.append(loft('ha_th', bezier([b, b + side * .08 + d * .08, b + side * .04 + d * .2 + Vector((0, -.06, 0))], 8),
                  lambda u: .022 * (1 - u) ** .6 + .002, 'os', n=8))
    return P


def build():
    kit.reset(); mats()
    p = {}
    p['pelvis'] = kit.join(pelvis(), 'pelvis', (0, 0, 1.64))
    for s, n in ((1, 'L'), (-1, 'R')):
        h = Vector(LEG['hip']); h.x *= s; k = Vector(LEG['knee']); k.x *= s; a = Vector(LEG['ankle']); a.x *= s
        p['thigh_' + n] = kit.join(thigh(s), 'thigh_' + n, h)
        p['shin_' + n] = kit.join(shin(s), 'shin_' + n, k)
        p['foot_' + n] = kit.join(foot(s), 'foot_' + n, a)
    # haut du corps : modelé debout puis voûté autour de la taille
    up = {'torso': (torso(), WAIST), 'head': (head(), Vector((0, .02, 2.76))), 'growth_back': (growth('back'), Vector((0, .28, 2.42))),
          'growth_shoulder_L': (growth('shoulder', 1), Vector((.4, .08, 2.62))),
          'growth_shoulder_R': (growth('shoulder', -1), Vector((-.4, .08, 2.62)))}
    for name, (objs, piv) in up.items():
        o = kit.join(objs, name, piv)
        R = HUNCH
        if name == 'head':  # la tête se relève pour regarder devant
            R = HUNCH @ Matrix.Rotation(math.radians(-55), 4, 'X')
        o.data.transform(R)
        o.location = hunch(piv)
        p[name] = o
    for s, n in ((1, 'L'), (-1, 'R')):
        sh, el, wr = arm_points(s)
        p['upperarm_' + n] = kit.join(upperarm(s), 'upperarm_' + n, sh)
        p['forearm_' + n] = kit.join(forearm(s), 'forearm_' + n, el)
        p['hand_' + n] = kit.join(hand(s), 'hand_' + n, wr)
    par = [('torso', 'pelvis'), ('head', 'torso'), ('growth_back', 'torso'),
           ('growth_shoulder_L', 'torso'), ('growth_shoulder_R', 'torso')]
    for n in 'LR':
        par += [('thigh_' + n, 'pelvis'), ('shin_' + n, 'thigh_' + n), ('foot_' + n, 'shin_' + n),
                ('upperarm_' + n, 'torso'), ('forearm_' + n, 'upperarm_' + n), ('hand_' + n, 'forearm_' + n)]
    return p, par
