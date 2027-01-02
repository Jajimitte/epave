"""Les gens à bord des vaisseaux habités : un corps et une tête par personne (la tête tourne vers le joueur).
   python3 equipage.py [apercu IMAGE noms...]  ->  assets/modeles/decor/equipage.glb
   Corps : MakeHuman (CC0, EPAVE_MH=.../makehuman/data), posé, puis habillé ; visages : outils/visages/tetes/e-*.
   Pièces : eq_<nom> (origine au sol) et et_<nom> (origine à la base du cou, agrandie AGR fois). Avant vers -Y."""
import os; os.environ.setdefault('DENS', '2.6')
import sys, os, json, struct
ICI = os.path.dirname(os.path.abspath(__file__)); VIS = os.path.join(ICI, '..', '..', '..', 'outils', 'visages')
sys.path[:0] = [ICI, VIS]
from sculpture import *
import poils as P_
from poils import *
import maillage as MH, essaim as E0
from equipages import EQUIPAGES
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
RES = int(os.environ.get('RES', 4096)); SPP = int(os.environ.get('SPP', 4)); SORTIE = os.environ.get('SORTIE', E0.SORTIE); TETES = os.environ.get('EPAVE_TETES') or os.path.join(VIS, 'tetes'); AGR = 2.4; IRIS = 1.3; REGARD = [0., 0.]   # REGARD : yeux tournés (degrés), pour les portraits
clef = lambda nom: 'e-' + nom if 'e-' + nom in EQUIPAGES else nom
OS = (.30, .235, .150)
v0, _, f0, _, g0, noms = MH.lire_obj(); FC = f0[g0 == noms['body']]
SK = json.load(open(f'{MH.MH}/rigs/default.mhskel')); WG = json.load(open(f'{MH.MH}/rigs/default_weights.mhw'))['weights']; NV = 19158
W = {b: (lambda a: np.bincount(a[:, 0].astype(int), a[:, 1], NV)[:NV])(np.array([p for p in l if p[0] < NV] or [[0, 0]], float)) for b, l in WG.items()}
PARTIES = dict(bras=('shoulder', 'upperarm', 'lowerarm'), main=('wrist', 'finger', 'metacarpal'), pied=('foot', 'toe'), jambe=('upperleg', 'lowerleg'), tete=('head', 'neck', 'jaw', 'oris', 'orbic', 'oculi', 'levator', 'risorius', 'temporalis', 'special', 'tongue', 'eye'))
PT = {k: sum(w for b, w in W.items() if b.startswith(p)) for k, p in PARTIES.items()}; PT['tronc'] = np.clip(1 - sum(PT.values()), 0, 1)
bl = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1) * .1
rot = lambda ax, d: np.array(Matrix.Rotation(math.radians(d), 3, ax))


def corps(P, pose):
    """corps posé (mètres, repère Blender, pieds au sol) et ses articulations"""
    f = dict(P['forme'])
    for k, w in P['forme'].items():                           # poitrine aplatie sous les tenues de travail
        m = k.split('universal-female-')
        if len(m) == 2: f[f'breast/female-{m[1]}-mincup-averagefirmness'] = w * .8
    v = MH.forme(v0[:NV], f)[:NV]; J = lambda n: bl(v[SK['joints'][n]])[...].mean(0) if n in SK['joints'] else None
    v = v.copy(); b = bl(v); sol = b[np.unique(FC)][:, 2].min(); b[:, 2] -= sol; T = {}

    def monde(o):
        if o in T: return T[o]
        B = SK['bones'][o]; p = monde(B['parent']) if B['parent'] else np.eye(4); h = J(B['head']); h = h - [0, 0, sol]; r = pose.get(o)
        if r is None: T[o] = p; return p
        m = np.eye(4); m[:3, :3] = r; m[:3, 3] = h - r @ h; T[o] = p @ m; return T[o]
    s = np.zeros((NV, 3)); tot = np.zeros(NV); h = np.c_[b, np.ones(NV)]
    for o in SK['bones']:
        if o not in W: continue
        w = W[o]; s += w[:, None] * (h @ monde(o).T)[:, :3]; tot += w
    s /= np.maximum(tot, 1e-6)[:, None]; at = {o: (monde(o) @ np.r_[J(SK['bones'][o]['head']) - [0, 0, sol], 1])[:3] for o in ('neck01', 'head', 'wrist.L', 'wrist.R', 'lowerarm01.L', 'lowerarm01.R', 'upperarm01.L', 'upperarm01.R', 'lowerleg01.L', 'lowerleg01.R', 'upperleg01.L', 'foot.L', 'foot.R', 'spine03', 'spine05')}
    return s, at, sol


# Poses : où vont les poignets et vers où pointent les coudes (côté +x, puis -x), en mètres.
# x : écart à l'axe ; y : - devant, + derrière ; z : au-dessus du bassin (0) jusqu'aux épaules (1).
POSES = dict(
    repos=(((.27, -.05, -.10), (.6, .7, 0)), ((.27, -.02, -.10), (.6, .8, 0)), {'upperleg01.L': rot('Y', -3), 'spine03': rot('Z', 3)}),
    ceinture=(((.27, -.04, -.10), (.6, .7, 0)), ((.205, -.105, .13), (.9, .7, -.1)), {'upperleg01.R': rot('Y', 4) @ rot('X', -4), 'spine03': rot('Z', -5)}),
    croises=(((-.115, -.245, .52), (.8, .1, -.8)), ((-.115, -.205, .45), (.8, .1, -.8)), {'upperleg01.L': rot('Y', -4), 'spine03': rot('X', -2)}),
    dos=(((.075, .165, .10), (1, .45, 0)), ((.075, .150, .06), (1, .45, 0)), {}),
    mains=(((.045, -.225, .20), (.9, .35, -.4)), ((.055, -.205, .16), (.9, .35, -.4)), {'spine03': rot('X', 4)}))
def poser_corps(P, nom):
    """deux os par bras : épaule, coude, poignet"""
    _, at, _ = corps(P, {}); g, d, e = POSES[nom]; e = dict(e); zb, zs = at['spine05'][2], at['upperarm01.L'][2]; R = lambda a, b: np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())
    for c, s, (T, H) in (('L', 1, g), ('R', -1, d)):
        S, E, W_ = (at[f'{k}.{c}'] for k in ('upperarm01', 'lowerarm01', 'wrist')); T = np.array([T[0] * s, S[1] + T[1], zb + (zs - zb) * T[2]]); H = np.array([H[0] * s, H[1], H[2]], float); a, b = np.linalg.norm(E - S), np.linalg.norm(W_ - E); v = T - S; l = min(np.linalg.norm(v), (a + b) * .995); u = v / np.linalg.norm(v)
        x = (a * a - b * b + l * l) / (2 * l); h = math.sqrt(max(0, a * a - x * x)); H = H - u * (H @ u); H /= np.linalg.norm(H); E1 = S + u * x + H * h; T1 = S + u * l; U = R(E - S, E1 - S); D = R(U @ (W_ - E), T1 - E1); e[f'upperarm01.{c}'] = U; e[f'lowerarm01.{c}'] = U.T @ D @ U
        for k in '2345': e[f'finger{k}-1.{c}'] = rot('X', -10) @ rot('Y', (34 if nom == 'ceinture' and s < 0 else 16) * s); e[f'finger{k}-2.{c}'] = rot('Y', 26 * s)
    return corps(P, e)


def etoffe(C, mat, garde, ep, plis=.010, tris=3000, ourlet=.012, axes=None, ajust=None, graine=0., lisse=3):
    """vêtement : la peau, gonflée de ep, froissée, avec son ourlet"""
    b = C['v']; g = garde(b); fk = FC[(g[FC] > .5).all(1)]; ids = np.unique(fk); ix = np.full(NV, -1); ix[ids] = np.arange(len(ids)); me = bpy.data.meshes.new('e'); me.from_pydata(b[ids].tolist(), [], ix[fk].tolist()); o = bpy.data.objects.new('e', me); bpy.context.collection.objects.link(o)
    dg = lambda: bpy.context.evaluated_depsgraph_get()
    s0 = o.modifiers.new('l', 'SMOOTH'); s0.iterations = lisse; s0.factor = .5; s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1; m = bpy.data.meshes.new_from_object(o.evaluated_get(dg())); o.modifiers.clear(); o.data = m; n = [x.vector.copy() for x in m.vertex_normals]; G = Vector((graine, -graine * .7, graine * .4)); J = [Vector(C['at'][k]) for k in ('lowerarm01.L', 'lowerarm01.R', 'lowerleg01.L', 'lowerleg01.R', 'foot.L', 'foot.R', 'wrist.L', 'wrist.R', 'spine05', 'upperarm01.L', 'upperarm01.R')]
    m2 = bmesh.new(); m2.from_mesh(m); bmesh.ops.subdivide_edges(m2, edges=[e for e in m2.edges if e.calc_length() > .016], cuts=1, use_grid_fill=True) if plis > .006 else None; m2.normal_update(); m2.to_mesh(m); m2.free(); n = [x.vector.copy() for x in m.vertex_normals]
    for v in m.vertices:
        p = v.co.copy(); q_ = min(J, key=lambda j: (p - j).length); a = (p - q_).length; pres = 1 - L_(.04, .22, a); d = p - q_
        w1 = NZ.noise(p * 6 + G) * 2.6; long = p.z * 1.0 + abs(p.x) * .62 + p.y * .25; c1 = (1 - abs(math.sin(long * 30 + w1))) ** 2.2                       # plis larges, tombants
        c2 = (1 - abs(math.sin(a * 95 + NZ.noise(p * 13 + G) * 2.2 + math.atan2(d.y, d.x) * .8))) ** 1.7 * (.25 + .75 * max(0, NZ.noise(p * 9 - G) + .55))      # cassures en éventail autour des articulations
        c3 = max(0, NZ.noise(p * 26 + G)) ** 1.2                                                                                                    # froissé fin
        e = ep + plis * ((c1 - .25) * .85 * (1 - pres * .6) + (c2 - .3) * 1.15 * pres + c3 * .55 + .9 * NZ.noise(p * 4.5 + G))
        if ajust: e += ajust(p)
        v.co = p + n[v.index] * e
    k = sum(len(q.vertices) - 2 for q in m.polygons)
    tris *= DENS * 2.4                                      # assez de matière pour des plis ronds : sinon le tissu a des facettes
    if k > tris: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / k; d = o.modifiers.new('a', 'SMOOTH'); d.iterations = 2; d.factor = .4
    q = o.modifiers.new('o', 'SOLIDIFY'); q.thickness = ourlet; q.offset = -1; q.use_rim_only = True; me = bpy.data.meshes.new_from_object(o.evaluated_get(dg())); bpy.data.objects.remove(o); bm = bmesh.new(); bm.from_mesh(me); q = F._obj(bm, mat, 0, lisse=120); C['nu'].append(q); return q


def surface(C):
    bm = bmesh.new(); [bm.from_mesh(o.data) for o in C['nu']]; C['bvh'] = BVHTree.FromBMesh(bm); bm.free()


def pose_sur(C, x, z, y=-1, marge=0.):
    """point de la surface habillée, vu de devant (y=-1) ou de dos (1)"""
    h = C['bvh'].ray_cast(Vector((x, y * 1.2, z)), Vector((0, -y, 0))); return (h[0] + h[1] * marge, h[1]) if h[0] else (Vector((x, y * .12, z)), Vector((0, y, 0)))


def sangle(C, pts, larg, mat='cuir', y=-1, ep=.007, n=14):
    """bande cousue sur le corps, d'un point (x, z) à l'autre"""
    V = [Vector((a, b, 0)) for a, b in pts]; L = []
    for i in range(n + 1): t = i / n * (len(V) - 1); k = min(int(t), len(V) - 2); L.append(V[k].lerp(V[k + 1], t - k))
    bm = bmesh.new(); R = []
    for i, p in enumerate(L):
        t = (L[min(n, i + 1)] - L[max(0, i - 1)]).normalized(); c = Vector((-t.y, t.x, 0)) * larg / 2; q = []
        for s in (-1, 1): a, no = pose_sur(C, p.x + c.x * s, p.y + c.y * s, y, .002); q += [a, a + no * ep]
        R.append([bm.verts.new(x) for x in q])
    for A, B in zip(R, R[1:]):
        for i, j in ((1, 3), (3, 2), (2, 0), (0, 1)): bm.faces.new((A[i], A[j], B[j], B[i]))
    for A in (R[0], R[-1]): bm.faces.new((A[0], A[1], A[3], A[2]))
    return F._obj(bm, mat, 0, lisse=40)


def ceinture(C, z, larg=.045, mat='cuir', ep=.008, n=30):
    ctr = Vector((0, C['at']['spine05'][1], z)); R = []; bm = bmesh.new()
    for i in range(n):
        a = math.tau * i / n; d = Vector((math.sin(a), -math.cos(a), 0)); q = []
        for dz in (-larg / 2, larg / 2): h = C['bvh'].ray_cast(ctr + d * .9 + Vector((0, 0, dz)), -d); p = h[0] if h[0] and (h[0] - ctr).length < .34 else ctr + d * .17 + Vector((0, 0, dz)); q += [p - d * .004, p + d * ep]
        R.append([bm.verts.new(x) for x in q])
    for A, B in zip(R, R[1:] + R[:1]):
        for i, j in ((1, 3), (3, 2), (2, 0), (0, 1)): bm.faces.new((A[i], A[j], B[j], B[i]))
    F._obj(bm, mat, .001, lisse=44); p, _ = pose_sur(C, 0, z); bloc(p.x, p.y - .012, z, larg * 1.5, .014, larg * 1.25, 'acier', .004); bloc(p.x, p.y - .021, z, larg * .8, .008, larg * .55, 'gomme', .003)


def poche(C, x, z, l=.09, h=.11, mat='toile_f', y=-1, ep=.035, rabat=True):
    p, n = pose_sur(C, x, z, y); a = math.degrees(math.atan2(n.x, -n.y)); q = [bloc(0, 0, 0, l, ep, h, mat, .010, seg=2)] + ([bloc(0, -ep * .5, h * .28, l * 1.06, .012, h * .46, mat, .005), bloc(0, -ep * .5 - .008, h * .10, l * .22, .008, .014, 'acier', .002)] if rabat else [])
    M = Matrix.Translation(p + n * ep * .3) @ Matrix.Rotation(math.radians(a), 4, 'Z')
    for o in q: o.data.transform(M)


def poser(L, M):
    for o in L: o.data.transform(M)


def botte(C, s, mat, haut):
    """botte de travail : tige, coup-de-pied, bout renforcé, semelle crantée, sangles"""
    f, k = C['at']['foot.L' if s > 0 else 'foot.R'], C['at']['lowerleg01.L' if s > 0 else 'lowerleg01.R']; pts = C['v'][np.unique(FC)]; q = pts[(pts[:, 0] * s > 0) & (pts[:, 2] < .05)]; y0, y1 = q[:, 1].min(), q[:, 1].max(); cx = (q[:, 0].min() + q[:, 0].max()) / 2; out = Vector((s * .16, -1, 0)).normalized(); lat = Vector((-out.y, out.x, 0)); L = y1 - y0 + .035; o = Vector((f[0], y1 + .012, 0))
    def anneau(d, z, rl, ra, n=16, carre=2.4, pente=0.): R = []; c = o - Vector((0, 0, 0)) + out * d; return [c + lat * (rl * math.copysign(abs(math.cos(t)) ** (2 / carre), math.cos(t))) + out * (ra * math.copysign(abs(math.sin(t)) ** (2 / carre), math.sin(t))) + Vector((0, 0, z + pente * math.sin(t))) for t in [math.tau * i / n for i in range(n)]]
    bm = bmesh.new(); jx = lambda z: (Vector((f[0], f[1], 0)).lerp(Vector((k[0], k[1], 0)), min(1, max(0, (z - f[2]) / (k[2] - f[2])))) - o)
    def tige(z, rl, ra): c = jx(z); R = anneau(0, z, rl, ra, carre=2.); return [p + Vector((c.x, c.y + .006, 0)) for p in R]
    A = [anneau(L * .50, .030, .050, L * .50), anneau(L * .50, .062, .049, L * .495), anneau(L * .43, .088, .045, L * .42, pente=-.010), anneau(L * .34, .112, .043, L * .30, pente=-.016), tige(.150, .049, .062), tige(.19, .051, .058), tige(.25, .056, .062), tige(haut + .02, .061, .067), tige(haut + .025, .056, .062), tige(haut - .03, .052, .058)]
    V = [[bm.verts.new(p + Vector((0, 0, 0))) for p in R] for R in A]; bm.faces.new(V[0][::-1])
    for i, (P, Q) in enumerate(zip(V, V[1:])):
        for j in range(16): bm.faces.new((P[j], P[(j + 1) % 16], Q[(j + 1) % 16], Q[j]))
    b2 = F._obj(bm, mat, 0, lisse=60); m = b2.modifiers.new('s', 'SUBSURF'); m.levels = 1; me = bpy.data.meshes.new_from_object(b2.evaluated_get(bpy.context.evaluated_depsgraph_get())); b2.modifiers.clear(); b2.data = me
    for v in me.vertices:
        p = v.co
        if .10 < p.z < .24: v.co += Vector((p.x - f[0], p.y - f[1], 0)).normalized() * .005 * (1 - abs(math.sin(p.z * 150 + p.x * 8))) ** 1.5          # plis de la cheville
    bo = [anneau(L * .82, z, r, L * .185) for z, r in ((.028, .0525), (.052, .0525), (.067, .044), (.071, .030))]; bm = bmesh.new(); V = [[bm.verts.new(p) for p in R] for R in bo]
    for P, Q in zip(V, V[1:]):
        for j in range(16): bm.faces.new((P[j], P[(j + 1) % 16], Q[(j + 1) % 16], Q[j]))
    bm.faces.new(V[-1]); F._obj(bm, 'cuir', 0, lisse=50)                                                                                              # bout renforcé
    for z0, z1, gr in ((0, .016, .004), (.016, .034, .008)):
        bm = bmesh.new(); a = [bm.verts.new(p) for p in anneau(L * .50, z0, .050 + gr, L * .5 + gr, 20)]; q = [bm.verts.new(p) for p in anneau(L * .50, z1, .050 + gr, L * .5 + gr, 20)]; bm.faces.new(a[::-1]); bm.faces.new(q); [bm.faces.new((a[j], a[(j + 1) % 20], q[(j + 1) % 20], q[j])) for j in range(20)]; F._obj(bm, 'gomme', .003, lisse=40)
    for z in (.175, .235):
        c = jx(z); R = [Vector((o.x + c.x + math.cos(t) * .058, o.y + c.y + .006 + math.sin(t) * .067, z + .004 * math.sin(t))) for t in [math.tau * i / 14 for i in range(15)]]; bm = bmesh.new(); V = [[bm.verts.new(p + Vector((0, 0, h))) for h in (-.012, .012)] for p in R[:-1]]; [bm.faces.new((P[0], Q[0], Q[1], P[1])) for P, Q in zip(V, V[1:] + V[:1])]; F._obj(bm, 'cuir', 0, lisse=60); p = R[0 if s > 0 else 7]; bloc(p.x + s * .003, p.y, z, .010, .030, .030, 'acier', .003)


def coque(x, y, z, rx, ry, rz, mat, n=16, m=7, bord=.010):
    """coque bombée à pans, posée devant (vers -Y), avec un rebord"""
    bm = bmesh.new(); R = []; pt = lambda r, t, d: Vector((x + rx * r * math.copysign(abs(math.sin(t)) ** .72, math.sin(t)), y - ry * d, z + rz * r * math.copysign(abs(math.cos(t)) ** .72, math.cos(t))))
    for r, d in ((1.0, -.35), (1.0, .05), (.94, .30), (.80, .36), (.74, .62), (.48, .90), (.22, 1.)): R.append([bm.verts.new(pt(r, math.tau * i / n, d)) for i in range(n)])
    for A, B in zip(R, R[1:]):
        for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    bm.faces.new(R[-1]); return F._obj(bm, mat, 0, lisse=34)


def jambes(C, mat, bottes='cuir_n', haut=.30, large=.012, genoux=None):
    zt = C['at']['spine05'][2] + .02; jb = lambda b: ((PT['jambe'] + PT['pied'] > .25) | (PT['tronc'] > .5)) & (b[:, 2] < zt) & (b[:, 2] > haut - .05) & (PT['main'] < .3) & (PT['bras'] < .3)
    q = etoffe(C, mat, jb, large, .013, 3000, ajust=lambda p: .004 * math.exp(-((p.z - haut - .06) / .04) ** 2) - .010 * (1 - L_(haut - .02, haut + .035, p.z)), graine=2.); [botte(C, s, bottes, haut) for s in (1, -1)]; bv = bvh({'nu': [q]})
    if genoux:                                               # genouillères galbées, sanglées
        for k in ('lowerleg01.L', 'lowerleg01.R'):
            a = C['at'][k]; h = bv.ray_cast(Vector((a[0], -1, a[2])), Vector((0, 1, 0))); y = h[0].y if h[0] else a[1] - .07; coque(a[0], y + .012, a[2] + .01, .062, .034, .088, genoux); coque(a[0], y - .010, a[2] + .012, .036, .024, .045, 'gomme')
            for dz in (-.055, .065): cable([tuple((lambda q: q[0] + q[1] * .003 if q[0] else Vector((a[0], a[1], a[2] + dz)))(bv.ray_cast(Vector((a[0] + math.sin(t) * .2, a[1] - math.cos(t) * .2, a[2] + dz)), Vector((-math.sin(t), math.cos(t), 0)), .19))) for t in [math.radians(d) for d in range(40, 321, 28)]], .009, 'cuir_n', 5, 1)


def bvh(C): surface(C); return C['bvh']


def plaque_(prof, larg, mat, M, ep=.016, galbe=.5):
    """plaque d'armure, face vers le haut du profil (z), longue selon y, avant M"""
    from sculpture import plaque as pl; return pl(prof, larg, mat, ep, galbe, M, .004)


def torse(C, mat, bas=-.06, ep=.022, manches=True, plis=.011, tris=4600, col=True, gilet=None, lisse=3, ras=.035):
    zt = C['at']['spine05'][2] + bas; cou = C['at']['neck01'][2]; hd = lambda b: PT['tete'] * (b[:, 2] > cou + ras)
    g = lambda b: ((PT['tronc'] + PT['bras'] * (1 if manches else 0) + PT['jambe'] + PT['tete'] > .45) & (b[:, 2] > zt) & (hd(b) < .5) & (PT['main'] < .55))
    o = etoffe(C, mat, g, ep, plis, tris, ajust=lambda p: .012 * (1 - L_(zt, zt + .10, p.z)) * (abs(p.x) < .24), graine=1., lisse=lisse)
    if gilet: etoffe(C, gilet, lambda b: (PT['tronc'] > .5) & (b[:, 2] > zt + .05) & (b[:, 2] < cou - .045), ep + .014, .005, 1700, .016, graine=8.)
    if col:                                                  # col montant, ouvert devant
        y = C['at']['neck01'][1]; bm = bmesh.new(); R = []
        for i in range(23):
            a = math.radians(24 + 312 * i / 22); d = Vector((math.sin(a), -math.cos(a) * 1.12, 0)); R.append([bm.verts.new(Vector((0, y - .004, cou)) + d * r + Vector((0, 0, z - .022 * math.cos(a) * -1))) for r, z in ((.098, -.030), (.080, .022), (.071, .024), (.084, -.03))])
        for A, B in zip(R, R[1:]):
            for i in range(4): bm.faces.new((A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]))
        for A in (R[0], R[-1]): bm.faces.new(A)
        F._obj(bm, mat, .003, seg=2, lisse=50)
    surface(C)


def finitions(C, mat, poches=True, patte=True):
    w, sh = C['at']['spine05'][2], C['at']['upperarm01.L'][2]
    if patte: sangle(C, [(.004, sh + .045), (.006, w + .30), (.004, w + .02)], .034, mat, ep=.006, n=22); [bloc(.006, pose_sur(C, .006, z)[0].y - .010, z, .013, .006, .013, 'acier', .004) for z in np.linspace(w + .09, sh, 5)]
    if poches: [poche(C, s * .092, sh - .105, .088, .095, mat, ep=.016) for s in (-1, 1)]



def peau_de_bete(C, zone, mat='fourrure', long=.06, combien=620, ep=.020, sens=(0, .1, -1), graine=5, larg=.028):
    """fourrure cousue : une doublure et ses touffes ; zone(b) -> poids par sommet du corps"""
    q = etoffe(C, 'cuir_n', lambda b: zone(b) > .3, ep, .004, 900, .010, graine=graine); me = q.data; me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); n = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('normal', n); f = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('vertices', f)
    v = v.reshape(-1, 3); n = n.reshape(-1, 3); ax = v - v.mean(0); n = n if (n * ax).sum(1).mean() > 0 else -n                # poils vers le dehors, quel que soit le sens de la doublure
    fourrure(v, n, f.reshape(-1, 3), np.ones(len(v)), mat, long, combien, larg, sens, graine=graine); surface(C)


def mantelet(C, mat='fourrure', bas=.10, cote=0, **k):
    """peau jetée sur les épaules ; cote : 1 ou -1, une seule épaule"""
    sh, cou = C['at']['upperarm01.L'][2], C['at']['neck01']; bx = abs(C['at']['upperarm01.L'][0])
    def zone(b): h = sh - bas - .05 * (np.abs(b[:, 0]) > bx * .9) + .05 * (b[:, 1] < cou[1] - .05) * (np.abs(b[:, 0]) < .05); g = ((PT['tronc'] + PT['bras'] + PT['tete'] > .5) & (b[:, 2] > h) & (b[:, 2] < cou[2] + .035) & (np.abs(b[:, 0]) < bx + .085)); return (g & (b[:, 0] * cote > .015 if cote else g)).astype(float)
    peau_de_bete(C, zone, mat, **{'ep': .040, **k})


def collet(C, mat='fourrure', **k):
    """col de fourrure, serré autour du cou"""
    cou = C['at']['neck01']; k = {**dict(long=.042, combien=380, ep=.016, sens=(0, 0, -.35)), **k}
    peau_de_bete(C, lambda b: ((b[:, 2] > cou[2] - .055 + .03 * (b[:, 1] < cou[1] - .05)) & (b[:, 2] < cou[2] + .045) & (np.hypot(b[:, 0], (b[:, 1] - cou[1]) * .9) < .125)).astype(float), mat, **k)


def bracelets(C, mat='cuir', fer=None, laine=True):
    """avant-bras : bandes de laine, brassard de cuir lacé, plaque de fer"""
    for c in 'LR':
        e, p = (Vector(C['at'][f'{k}.{c}']) for k in ('lowerarm01', 'wrist')); d = (p - e).normalized(); L = (p - e).length; s = d.cross(Vector((0, 0, 1))).normalized(); o = s.cross(d); ray = lambda t: .058 - .016 * t
        for t0, t1, m, g in ((.22, .92, mat, .004),) + (((.12, .22, 'laine', .007), (.90, .99, 'laine', .006)) if laine else ()):
            bm = bmesh.new(); R = []
            for i in range(9 if t1 - t0 > .3 else 4):
                n_ = 8 if t1 - t0 > .3 else 3; t = t0 + (t1 - t0) * i / n_; q = e + d * L * t; R.append([bm.verts.new(q + (s * math.cos(a) + o * math.sin(a)) * (ray(t) + g + .0025 * math.sin(i * 2.6 + a * 2))) for a in [math.tau * j / 14 for j in range(14)]])
            for A, B in zip(R, R[1:]):
                for j in range(14): bm.faces.new((A[j], A[(j + 1) % 14], B[(j + 1) % 14], B[j]))
            bm.faces.new(R[0]); bm.faces.new(R[-1]); F._obj(bm, m, .002, lisse=60)
        for t in (.34, .56, .78): cable([tuple(e + d * L * t + (s * math.cos(a) + o * math.sin(a)) * (ray(t) + .008)) for a in [math.tau * j / 10 for j in range(11)]], .0035, 'cuir_n', 5, 2)
        if fer: bloc_ = plaque_; bloc_([(-.040, 0), (0, .014), (.040, 0)], [.10, .13, .09], fer, Matrix.Translation(e + d * L * .52 + Vector((0, -1, .15)).normalized() * (ray(.5) + .006)) @ d.to_track_quat('Y', 'Z').to_matrix().to_4x4(), .010, .5)


def clous(C, pts, mat='acier', r=.007):
    for x, z in pts: p, n = pose_sur(C, x, z); tube(tuple(p - n * .004), tuple(p + n * .008), r, mat, 8, .002)


def ecailles(C, mat, z0, z1, l=.15, rangs=5, y=-1):
    """plastron de lames de cuir rivetées"""
    for i in range(rangs):
        z = z1 + (z0 - z1) * i / max(1, rangs - 1); w = l * (1 - .16 * i / rangs); sangle(C, [(-w, z + .012), (0, z - .012), (w, z + .012)], (z1 - z0) / rangs * 1.30, mat, y, .010 + .003 * (rangs - i) / rangs, 12); y == -1 and clous(C, [(x * w * .92, z + .006) for x in (-1, -.5, .5, 1)], r=.0055)
    surface(C)


def plastron(C, mat, l=.135, h=.125):
    """plaque de poitrine, rigide, et sa ventrale"""
    w, sh = C['at']['spine05'][2], C['at']['upperarm01.L'][2]; y = min(pose_sur(C, x, sh - .13)[0].y for x in (-.08, 0, .08)); coque(0, y + .012, sh - .115, l, .030, h, mat, 24); coque(0, pose_sur(C, 0, w + .15)[0].y + .006, w + .165, l * .72, .022, .055, 'gomme', 20)
    [sangle(C, [(s * .085, sh + .05), (s * .095, sh - .02)], .036, 'cuir_n', ep=.012, n=6) for s in (-1, 1)]; bloc(0, y - .020, sh - .20, .06, .012, .018, 'acier', .004); surface(C)


def gants(C, mat='cuir_n', nu=False):
    etoffe(C, mat, lambda b: PT['main'] > .35, .0015 if nu else .004, 0 if nu else .002, 1500, .004, lisse=0)
    if not nu:
        for k, e in (('wrist.L', 'lowerarm01.L'), ('wrist.R', 'lowerarm01.R')): a, b = Vector(C['at'][k]), Vector(C['at'][e]); d = (b - a).normalized(); tube(a - d * .01, a + d * .055, .047, mat, 12, .006, r2=.055)


def pan(C, mat, z1, z0, a0, a1, ev=.05, n=26, m=7, graine=0.):
    """pans de manteau ou robe : du bassin (z1) vers le bas (z0), de l'angle a0 à a1 (0 = devant)"""
    ctr = Vector((0, C['at']['spine05'][1] + .01, 0)); bm = bmesh.new(); G = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n); d = Vector((math.sin(a), -math.cos(a), 0)); h = C['bvh'].ray_cast(ctr + Vector((0, 0, z1)) + d * .8, -d); r0 = min(.25, (h[0] - ctr - Vector((0, 0, z1))).length + .012) if h[0] else .2; L = []
        for j in range(m + 1): u = j / m; r = r0 + ev * u ** .8 + .016 * u * math.sin(a * 11 + graine) + .012 * u * NZ.noise(Vector((a * 3, u * 2, graine))); L.append([bm.verts.new(ctr + d * (r - e) + Vector((0, 0, z1 + (z0 - z1) * u + .012 * NZ.noise(Vector((a * 4, 7, graine))) * u))) for e in (0, .010)])
        G.append(L)
    for A, B in zip(G, G[1:]):
        for j in range(m): bm.faces.new((A[j][0], B[j][0], B[j + 1][0], A[j + 1][0])); bm.faces.new((A[j][1], A[j + 1][1], B[j + 1][1], B[j][1]))
        bm.faces.new((A[m][0], B[m][0], B[m][1], A[m][1]))
    for L in (G[0], G[-1]):
        for j in range(m): bm.faces.new((L[j][0], L[j + 1][0], L[j + 1][1], L[j][1]))
    return F._obj(bm, mat, 0, lisse=60)


def epaule(C, s, mat, l=.17, M=1.):
    """épaulière : deux coques superposées, tournées vers le dehors"""
    a = Vector(C['at']['upperarm01.L' if s > 0 else 'upperarm01.R']); k = l / .17
    for d, inc, r, ep in ((Vector((s * .022, 0, .030)), 52, (.078 * k, .046, .070 * k), .0), (Vector((s * .052, 0, -.035)), 14, (.064 * k, .036, .052 * k), .0)):
        q = coque(0, 0, 0, *r, mat); q.data.transform(Matrix.Translation(a + d) @ Matrix.Rotation(math.radians(s * 90), 4, 'Z') @ Matrix.Rotation(math.radians(-inc), 4, 'X'))


# ---------------------------------------------------------------- têtes
def lire(nom):
    b = open(f'{TETES}/{nom}.bin', 'rb').read(); n = struct.unpack('<I', b[:4])[0]; m = json.loads(b[4:4 + n]); return m, {k: np.frombuffer(b, t, q, 4 + n + d) for k, (t, d, q) in m['blocs'].items()}


def peau(nom):
    m = bpy.data.materials.new('peau_' + nom); m.use_nodes = True; nt = m.node_tree; g = F.N(nt); nt.nodes.clear(); uv = g.n('ShaderNodeUVMap'); uv.uv_map = 'visage'; co = g.n('ShaderNodeTexCoord').outputs['Object']

    def im(f, cs): i = g.n('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{TETES}/{clef(nom)}-{f}.jpg'); i.image.colorspace_settings.name = cs; i.interpolation = 'Cubic'; g.lier(uv.outputs[0], i.inputs[0]); return i.outputs[0]
    c = im('peau', 'sRGB'); rel = im('relief', 'Non-Color'); ao = g.n('ShaderNodeAmbientOcclusion', samples=16); ao.inputs['Distance'].default_value = .10; n = g.bruit(co, 5, 6, .7); c = g.mix(g.m('MULTIPLY', g.rampe(n, .55, .78), .38), c, (.055, .032, .022)); c = g.mix(1., c, g.rampe(ao.outputs['AO'], .1, .85, .38, 1.), 'MULTIPLY')
    bu = g.n('ShaderNodeBump'); bu.inputs['Strength'].default_value = .8; bu.inputs['Distance'].default_value = .007; g.lier(rel, bu.inputs['Height']); r = g.m('ADD', .46, g.m('MULTIPLY', n, .2)); orm = g.n('ShaderNodeCombineColor'); [g.lier(v, orm.inputs[i]) for i, v in enumerate((g.rampe(ao.outputs['AO'], .1, .9, .4, 1.), r))]
    bs = g.n('ShaderNodeBsdfPrincipled'); g.lier(c, bs.inputs['Base Color']); g.lier(r, bs.inputs['Roughness']); g.lier(bu.outputs[0], bs.inputs['Normal']); em = g.n('ShaderNodeEmission'); out = g.n('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], out.inputs[0]); m['cuire'] = True; MATS['peau_' + nom] = m; F.m_sorties['peau_' + nom] = dict(couleur=c, orm=orm.outputs[0], bs=bs.outputs[0], em=em, out=out)


def oeil(nom, iris):
    m = bpy.data.materials.new('oeil_' + nom); m.use_nodes = True; nt = m.node_tree; g = F.N(nt); nt.nodes.clear(); at = g.n('ShaderNodeAttribute'); at.attribute_name = 'angle'; a = at.outputs['Fac']; I = [(x / 255) ** 2.2 * IRIS for x in iris]
    c = g.mix(g.rampe(a, .50, .56), g.mix(g.rampe(a, .40, .50), tuple(I), tuple(x * .25 for x in I)), (.40, .33, .28)); c = g.mix(g.rampe(a, .22, .18), c, (.002, .002, .002)); c = g.mix(g.rampe(a, .8, 1.3), c, (.20, .09, .07)); orm = g.n('ShaderNodeCombineColor'); orm.inputs[0].default_value = .8; orm.inputs[1].default_value = .12
    bs = g.n('ShaderNodeBsdfPrincipled'); g.lier(c, bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .12; em = g.n('ShaderNodeEmission'); out = g.n('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], out.inputs[0]); m['cuire'] = True; MATS['oeil_' + nom] = m; F.m_sorties['oeil_' + nom] = dict(couleur=c, orm=orm.outputs[0], bs=bs.outputs[0], em=em, out=out)


def tete(nom, C, sol, coiffe):
    mt, T = lire('tete'); mp, P = lire(clef(nom)); peau(nom); oeil(nom, mp['iris']); A = P['sommets'].reshape(-1, 3) * mp['echelle'] + np.array(mp['centre']); piv = C['at']['neck01']; dep = piv - C['cou0']   # le cou suit le tronc
    b = bl(A) - [0, 0, sol] + dep; Fq = T['faces'].reshape(-1, 4); Fu = T['facesUv'].reshape(-1, 4); ge = T['genre'] == 0; uv = T['uv'].reshape(-1, 2) / 65535; Fk, Uk = Fq[ge], Fu[ge]; ids = np.unique(Fk); ix = np.full(len(b), -1); ix[ids] = np.arange(len(ids))
    me = bpy.data.meshes.new('t'); me.from_pydata(b[ids].tolist(), [], ix[Fk].tolist()); la = me.uv_layers.new(name='visage'); la.data.foreach_set('uv', uv[Uk.reshape(-1)].reshape(-1).astype(np.float32)); o = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(o); nn = np.empty(len(ids) * 3, np.float32); me.vertex_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3); nf = np.zeros((len(b), 3)); nf[ids] = nn
    z = b[Fk].mean(1); fin = np.isin(np.arange(len(Fk)), np.where((z[:, 1] < piv[1] - .03) & (z[:, 2] > piv[2] + .05))[0])       # le visage garde plus de triangles que la nuque
    vg = o.vertex_groups.new(name='g'); vis = np.zeros(len(ids)); vis[np.unique(ix[Fk[fin]])] = 1; [vg.add([i], float(1 - .75 * w), 'REPLACE') for i, w in enumerate(vis)]; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 5200 * DENS / (len(Fk) * 2)); d.vertex_group = 'g'; m2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.vertex_groups.clear(); o.data = m2; m2.materials.clear(); m2.materials.append(MATS['peau_' + nom]); m2.polygons.foreach_set('use_smooth', np.ones(len(m2.polygons), bool)); PIECES.append(o)
    for c in 'GD':                                            # yeux
        x, y, zz, r = mp['yeux'][c]; bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=r * .0985); q = F._obj(bm, 'oeil_' + nom, 0, lisse=90); q.data.transform(Matrix.Rotation(math.radians(90), 4, 'X')); at = q.data.attributes.new('angle', 'FLOAT', 'POINT'); at.data.foreach_set('value', [math.acos(max(-1, min(1, -v.co.normalized().y))) for v in q.data.vertices]); p = bl(np.array([[x, y, zz]]))[0] - [0, 0, sol] + dep; q.data.transform(Matrix.Translation(p) @ Matrix.Rotation(math.radians(REGARD[0]), 4, 'Z') @ Matrix.Rotation(math.radians(REGARD[1]), 4, 'X'))
    E = (bl(np.array([mp['yeux']['G'][:3]]))[0] - [0, 0, sol] + dep); u = mp['unite'] * .1; H = dict(C=C, b=b, n=nf, F=Fk, E=E, u=u, masq=P['masques'].reshape(-1, 4) / 255., piv=piv, haut=b[ids][:, 2].max(), arr=b[ids][b[ids][:, 2] > E[2]][:, 1].max(), larg=np.abs(b[ids][b[ids][:, 2] > E[2]][:, 0]).max()); coiffe(H)
    o = module('et_' + nom, True); o.data.transform(Matrix.Scale(AGR, 4) @ Matrix.Translation(-Vector(piv))); return o


def calotte(H, garde, ep, mat, tris=1300, relief=.0, etir=0, ourlet=.006, graine=0., lisser=4):
    """coque posée sur le crâne : cheveux ras, bonnet, capuche"""
    b, F_ = H['b'], H['F']; g = garde(b); fk = F_[g[F_].all(1)]; ids = np.unique(fk); ix = np.full(len(b), -1); ix[ids] = np.arange(len(ids)); e = np.array([ep + relief * NZ.noise(Vector((p[0] * 60 * (1 if not etir else 2.4), p[1] * (60 if not etir else 16), p[2] * (60 if not etir else 16))) + Vector((graine, 0, 0))) for p in b[ids]])
    me = bpy.data.meshes.new('c'); me.from_pydata((b[ids] + H['n'][ids] * e[:, None]).tolist(), [], ix[fk].tolist()); o = bpy.data.objects.new('c', me); bpy.context.collection.objects.link(o)
    if lisser: s = o.modifiers.new('s', 'SMOOTH'); s.iterations = lisser; s.factor = .5
    k = len(fk) * 2
    tris *= DENS
    if k > tris: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / k
    q = o.modifiers.new('o', 'SOLIDIFY'); q.thickness = ourlet; q.offset = -1; q.use_rim_only = True; m2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bm = bmesh.new(); bm.from_mesh(m2); f = F._obj(bm, mat, 0, lisse=100)
    if mat.startswith('chev_'):                               # cheveux ras : posés à l'export contre la peau, et dessous à la lisière (les textures cuites ne bougent pas)
        S_, kd = P_._surf(H), H.setdefault('kd', cKDTree(b)); D = []
        for v in f.data.vertices:                             # rien au-dessus du front : la peau y est déjà peinte
            q = S_.find_nearest(v.co); w = float(H['masq'][kd.query(v.co)[1], 0]); s_ = min(1, max(0, (w - .55) / .35)) * L_(H['E'][1] + H['u'] * .75, H['E'][1] + H['u'] * 1.35, v.co.y); D += list(q[0] + q[1] * (-.005 + .0065 * s_ * s_ * (3 - 2 * s_)) - v.co)
        f.data.attributes.new('rentre', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', D)
    return f


def rentrer(o):
    a = o.data.attributes.get('rentre')
    if not a: return
    d = np.empty(len(o.data.vertices) * 3, np.float32); v = d.copy(); a.data.foreach_get('vector', d); o.data.vertices.foreach_get('co', v); o.data.vertices.foreach_set('co', v + d * AGR); o.data.attributes.remove(o.data.attributes['rentre']); o.data.update()


def chev(H, s=.35, sous=9.):                                  # sans la barbe (peinte sur la peau) ; sous : rien au-dessus du bord d'un bonnet
    E, u = H['E'], H['u']; return lambda b: (H['masq'][:, 0] > s) & ~((b[:, 1] < E[1] + u * 1.1) & (b[:, 2] < E[2] - u * .35)) & (b[:, 2] < E[2] + u * (sous - .35 * np.clip((b[:, 1] - E[1]) / (u * 2), 0, 1)))
def cheveux(H, mat, ep=.007, relief=.006, s=.35, sous=9.): calotte(H, chev(H, s, sous), ep, mat, 1500, relief, 1, .008, lisser=1)
def bonnet(H, mat, haut=.028, ep=.010): E, u = H['E'], H['u']; bord = lambda b: b[:, 2] > E[2] + u * (.62 - .35 * np.clip((b[:, 1] - E[1]) / (u * 2), 0, 1)); calotte(H, bord, ep, mat, 1200, .003, 0, .008, 4., 8); calotte(H, lambda b: bord(b) & (b[:, 2] < E[2] + u * (.98 - .35 * np.clip((b[:, 1] - E[1]) / (u * 2), 0, 1))), ep + .007, mat, 600, .001, 0, .010, 5., 2)
def oreillette(H, s, mat='gomme'): E, u = H['E'], H['u']; x = H['larg'] * .97; y = E[1] + u * 1.55; tube((s * (x - .012), y, E[2] - u * .1), (s * (x + .026), y, E[2] - u * .1), .036, mat, 14, .006); tube((s * (x + .024), y, E[2] - u * .1), (s * (x + .032), y, E[2] - u * .1), .022, 'acier', 10, .004)
def arceau(H, mat='gomme'): E, u = H['E'], H['u']; x = H['larg'] + .016; y = E[1] + u * 1.55; z = E[2] - u * .1; cable([(math.sin(a) * x, y, z + math.cos(a) * (H['haut'] - z + .020)) for a in [math.radians(d) for d in range(-90, 91, 15)]], .009, mat, 6, 2)
def micro(H, s=1): E, u = H['E'], H['u']; cable([(s * (H['larg'] + .02), E[1] + u * 1.5, E[2] - u * .3), (s * H['larg'] * .95, E[1] + u * .4, E[2] - u * .95), (s * .035, E[1] - u * .42, E[2] - u * 1.12)], .0045, 'gomme', 5); bloc(s * .032, E[1] - u * .44, E[2] - u * 1.12, .020, .014, .014, 'gomme', .004)
def lunettes(H, mat='acier', front=True, serre=.014):
    E, u = H['E'], H['u']; z = E[2] + u * (.98 if front else 0); y = E[1] - u * (.12 if front else .28)
    for s in (-1, 1): tube((s * .034, y + .010, z), (s * .034, y - .022, z + .004), .030, mat, 14, .004); tube((s * .034, y - .016, z + .003), (s * .034, y - .0245, z + .005), .023, 'verre', 14, .002)
    c = np.array([0, E[1] + u * 1.05]); q = H['b'][np.abs(H['b'][:, 2] - z - .008) < .010][:, :2] - c; q = q[np.abs(q[:, 0]) < H['larg'] * 1.02]; sg = []      # la sangle épouse le crâne
    for d in range(28, 333, 13): a = math.radians(d); v = np.array([math.sin(a), -math.cos(a)]); sg.append((*(c + v * (float((q @ v).max()) * .985 + serre)), z + .010 * (1 - math.cos(a))))
    cable(sg, .008, 'gomme', 5, 1)
def dans_capuche(H):
    """garde un point à l'intérieur de la capuche (même profil que capuche)"""
    E, u, piv = H['E'], H['u'], H['piv']; ht, bas = H['haut'] + .036, piv[2] - .055
    def f(p):
        if p.z > E[2] + u * 1.0: return                        # au-dessus du front, les mèches sont plaquées au crâne : les resserrer les ferait rentrer dedans
        t = min(1., max(.02, (ht - p.z) / (ht - bas))); r = (H['larg'] + .040) * min(1., t * 3.4) ** .55 * (1 - .10 * math.sin(math.pi * min(1, t * 1.05))) - .024; y0 = E[1] + u * 1.35; x, y = p.x, (p.y - y0) / 1.22; d = math.hypot(x, y)
        if d > r: p.x = x * r / d; p.y = y0 + y * r / d * 1.22
    return f


def capuche(H, C, mat, ouvert=.55):
    """capuche tombant sur les épaules"""
    E, u, piv = H['E'], H['u'], H['piv']; ctr = Vector((0, E[1] + u * 1.35, E[2] + u * .10)); bm = bmesh.new(); G = []; n = 48; m = 26; fr = E[1] - u * .05
    for i in range(n + 1):
        a = math.radians(-ouvert * 0 + 38 + (360 - 76) * i / n); L = []                       # tour vertical : 0 = devant
        for j in range(m + 1):
            t = j / m; zc = (H['haut'] + .036) * (1 - t) + (piv[2] - .055) * t; k = min(1., t * 3.4) ** .55; r = (H['larg'] + .040) * k * (1 - .10 * math.sin(math.pi * min(1, t * 1.05))) + .068 * L_(.45, 1, t); d = Vector((math.sin(a), -math.cos(a) * 1.22, 0)); av = max(0, math.cos(a)); L.append(Vector((ctr.x, ctr.y - .02 * av, zc)) + d * r + Vector((0, -.018 * av * (1 - t), .006 * NZ.noise(Vector((a * 3, t * 5, 2))))) + d * .010 * NZ.noise(Vector((a * 4, t * 6, 9))))
        G.append(L)
    def ep(i, j):                                             # épaisseur vers l'intérieur, d'équerre avec le tissu (au bas évasé, viser le centre collait les deux faces)
        q = (G[min(n, i + 1)][j] - G[max(0, i - 1)][j]).cross(G[i][min(m, j + 1)] - G[i][max(0, j - 1)]); return q.normalized() * .010 if q.length > 1e-9 else Vector((0, 0, -.010))
    sg = 1 if ep(n // 2, m // 2).dot(ctr - G[n // 2][m // 2]) > 0 else -1; V = [[(bm.verts.new(p), bm.verts.new(p + ep(i, j) * sg)) for j, p in enumerate(L)] for i, L in enumerate(G)]
    for A, B in zip(V, V[1:]):
        for j in range(m): bm.faces.new((A[j][0], B[j][0], B[j + 1][0], A[j + 1][0])); bm.faces.new((A[j][1], A[j + 1][1], B[j + 1][1], B[j][1]))
    for L in (V[0], V[-1]):
        for j in range(m): bm.faces.new((L[j][0], L[j + 1][0], L[j + 1][1], L[j][1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); F._obj(bm, mat, 0, lisse=80)


# ---------------------------------------------------------------- matières
def matieres():
    k = dict(rouille=.25, crasse=1.3, nu_metal=0, poussiere=.12)
    def tissu(n, c, us=.16, rel=1.5, rug=.92, pl=.68, **q): matiere(n, c, usure=us, rug=rug, fond=tuple(min(1, x * 1.6 + .02) for x in c), appret=tuple(x * 1.25 for x in c), relief=rel, graine=300 + len(MATS) * 3, plis=pl, **{**k, **q})
    tissu('toile_k', (.155, .125, .080)); tissu('toile_f', (.060, .060, .050)); tissu('toile_o', (.34, .125, .030)); tissu('toile_b', (.055, .080, .100)); tissu('toile_g', (.20, .19, .17)); tissu('toile_c', (.42, .36, .27), .10); tissu('toile_r', (.17, .035, .022)); tissu('laine', (.10, .075, .055), .05, 2.2)
    tissu('cuir', (.105, .052, .025), .42, .8, .55, .35); tissu('cuir_n', (.028, .024, .021), .40, .8, .5, .35); [tissu('chev_' + n, c, .0, 1.8, .55, .5, poussiere=0, rouille=0) for n, c in dict(noir=(.012, .010, .009), brun=(.055, .032, .018), blond=(.24, .165, .085), gris=(.30, .28, .25)).items()]
    matiere('acier', ACIER, metal=1, rug=.42, rouille=.6, graine=213, relief=.7); matiere('gomme', (.022, .021, .020), usure=.1, rug=.7, rouille=0, relief=.8, graine=219); matiere('tole_b', (.075, .115, .150), usure=.6, rug=.55, rouille=.6, graine=231, relief=.7); matiere('tole_i', (.33, .285, .20), usure=.6, rug=.6, rouille=.9, graine=207, relief=.7); matiere('tole_o', (.50, .200, .030), usure=.62, rug=.6, rouille=.9, graine=211, relief=.7)
    matiere('verre', (.010, .014, .018), usure=0, rug=.12, rouille=0, crasse=.5, nu_metal=0, graine=233, relief=.2, poussiere=.1); matiere('chitine', (.050, .030, .024), usure=.42, rug=.46, rouille=.2, crasse=1.2, fond=(.16, .11, .07), nu_metal=0, appret=(.085, .045, .028), graine=201, relief=1., poussiere=.1); matiere('os', OS, usure=.3, rug=.5, rouille=.35, crasse=1.6, fond=(.40, .33, .23), nu_metal=0, appret=(.12, .07, .04), graine=203, relief=.8, poussiere=0); matiere('chair', (.105, .026, .020), usure=.12, rug=.36, rouille=.5, crasse=1.6, fond=(.26, .11, .08), nu_metal=0, appret=(.07, .015, .012), graine=205, relief=1.6, poussiere=0); lueur('temoin', (1., .55, .2))


# ---------------------------------------------------------------- les gens
def personne(nom, pose):
    P = EQUIPAGES[clef(nom)]; b, at, sol = poser_corps(P, pose); _, a0, _ = corps(P, {}); return dict(v=b, at=at, cou0=a0['neck01'], nu=[], sol=sol)
Z = lambda C, k: C['at'][k][2]


def ceinturon(C, z, larg=.07, boucle='acier'):
    """large ceinture de cuir, boucle forgée, clous"""
    ceinture(C, z, larg, 'cuir'); p = pose_sur(C, 0, z)[0]; tube((0, p.y - .002, z), (0, p.y - .026, z), larg * .62, boucle, 12, .006); tube((0, p.y - .02, z), (0, p.y - .034, z), larg * .30, boucle, 8, .004)


def seraphin():                                               # marchand : manteau de cuir, peau sur les épaules, grande barbe grise
    C = personne('seraphin', 'mains'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'cuir', .0, .024, plis=.012, col=False, ras=-.02); finitions(C, 'cuir', False); jambes(C, 'toile_f'); gants(C, 'cuir_n', nu=True); pan(C, 'cuir', w + .06, .30, 18, 342, .10); ceinturon(C, w + .055)
    sangle(C, [(.15, sh - .02), (.02, w + .28), (-.14, w + .10)], .05, 'cuir_n', ep=.016, n=24); clous(C, [(.12 - .23 * t, sh - .05 - .30 * t) for t in (.2, .4, .6, .8)]); [poche(C, x, w - .02, .085, .11, m) for x, m in ((-.14, 'toile_k'), (.13, 'cuir_n'))]; bracelets(C, 'cuir_n'); mantelet(C, 'fourrure_g', .09, long=.07, combien=820)
    def tt(H): cheveux(H, 'chev_gris', .005, .004); chevelure(H, 'gris', .19, 'arriere', 360, .020); barbe(H, 'gris', .085, 230, .014, menton=1.7); sourcils(H, 'gris'); E, u, y = H['E'], H['u'], H['E'][1] - H['u'] * .30; zb = E[2] - u * 1.75; natte([(0, y + .012, zb + .02), (0, y - .012, zb - .035), (0, y - .016, zb - .10)], .013, 'chev_gris', 'acier')
    return C, tt


def nour():                                                   # mécanicienne : cuir et laine, tempes rasées, tresses, bandeau peint sur les yeux
    C = personne('nour', 'ceinture'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'toile_o', -.02, .018, plis=.012, gilet='cuir_n', col=False); jambes(C, 'toile_f', genoux='cuir'); gants(C, 'cuir_n'); ceinturon(C, w + .03, .06); bracelets(C, 'cuir', 'tole_i')
    for s in (-1, 1): sangle(C, [(s * .085, sh + .03), (s * .095, w + .26), (s * .10, w + .04)], .038, 'cuir', ep=.012); clous(C, [(s * .092, sh - z) for z in (.04, .10, .16)]); poche(C, s * .16, w - .05, .08, .13, 'cuir')
    for i, x in enumerate((.10, .125, .15)): p = pose_sur(C, x, w + .02)[0]; tube((x, p.y - .03, w - .03), (x, p.y - .03, w + .10 + i * .012), .009, 'acier', 8, .002)
    collet(C, 'fourrure', long=.05, combien=460)
    def tt(H):
        E, u = H['E'], H['u']; haut = lambda b: (np.abs(b[:, 0]) < .052 + .02 * np.clip((b[:, 1] - E[1] - u) / u, 0, 1)).astype(float); calotte(H, chev(H, .35), .003, 'chev_noir', 1500, .002, 1, .003, lisser=1); chevelure(H, 'noir', .20, 'arriere', 260, .019, garde=haut, haut=.017); sourcils(H, 'noir')
        for s in (-1, 1): natte([(s * .040, E[1] + u * .35, H['haut'] - .022), (s * .058, E[1] + u * 1.2, H['haut'] - .010), (s * .052, H['arr'] - .004, E[2] + u * .7), (s * .062, H['arr'] + .010, E[2] - u * .8), (s * .085, H['arr'] - .030, E[2] - u * 2.0)], .0085, 'chev_noir', 'acier')
    return C, tt


def basile():                                                 # garde et cuisinier : lames de cuir, épaule de fourrure, crâne rasé, barbe tressée
    C = personne('basile', 'ceinture'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'toile_g', -.02, .018, plis=.010, gilet='cuir_n', col=False); jambes(C, 'toile_f', genoux='tole_i'); gants(C, 'cuir_n'); ecailles(C, 'cuir', w + .10, sh - .06, .155, 6); ceinturon(C, w + .03, .08); epaule(C, -1, 'tole_i', .20); pan(C, 'cuir_n', w + .03, .50, -34, 34, .03, 12, 5, 3.); [poche(C, s * .20, w - .04, .09, .11, 'cuir') for s in (-1, 1)]; bracelets(C, 'cuir', 'tole_i'); mantelet(C, 'fourrure_n', .11, 1, long=.075, combien=620)
    def tt(H): barbe(H, 'noir', .10, 300, .014, menton=1.6); sourcils(H, 'noir', combien=60); E, u = H['E'], H['u']; y = E[1] - u * .30; zb = E[2] - u * 1.8; [natte([(x, y + .014, zb + .02), (x * 1.3, y - .010, zb - .04), (x * 1.2, y - .014, zb - .10)], .011, 'chev_noir', 'acier') for x in (-.020, .020)]
    return C, tt


def ade():                                                    # capitaine d'un cargo de familles : caban, peau claire, tresses et anneaux
    C = personne('ade', 'dos'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'toile_b', -.02, .022, col=False); finitions(C, 'toile_b', False); jambes(C, 'toile_f'); gants(C, 'cuir'); pan(C, 'toile_b', w + .06, .55, 14, 346, .05, graine=5.); ceinturon(C, w + .055); bracelets(C, 'cuir'); [bloc(s * .055, pose_sur(C, s * .055, z)[0].y - .004, z, .018, .010, .018, 'acier', .005) for s in (-1, 1) for z in (sh - .12, sh - .20, sh - .28)]; mantelet(C, 'fourrure_g', .06, long=.055, combien=760)
    def tt(H):                                                # tresses serrées, ramenées dans la nuque
        E, u = H['E'], H['u']; cheveux(H, 'chev_gris', .004, .003); sourcils(H, 'gris'); chevelure(H, 'gris', .15, 'arriere', 420, .018, haut=.019, onde=.02)
        for i, x in enumerate(np.linspace(-1, 1, 9)): a = x * 1.25; X = math.sin(a) * H['larg']; zt = lambda k: E[2] + u * .6 + (H['haut'] - E[2] - u * .6) * math.cos(a) * k; natte([(X * .82, E[1] + u * (.32 + .5 * abs(x)), zt(.86)), (X, E[1] + u * 1.35, zt(1.06)), (X * .78, H['arr'] - .010, E[2] + u * (.55 + .4 * math.cos(a))), (X * .72, H['arr'] + .012, E[2] - u * .7), (X * .80, H['arr'] - .010, E[2] - u * (1.9 + .3 * (i % 3)))], .0095, 'chev_gris', 'acier' if i % 2 else 'cuir')
    return C, tt


def tomas():                                                  # malade : chemise de bord, peau de bête sur le dos, cheveux défaits
    C = personne('tomas', 'repos'); torse(C, 'toile_c', -.16, .032, plis=.016, col=False, lisse=26); finitions(C, 'toile_c', False); jambes(C, 'toile_g', large=.018); gants(C, 'toile_c', nu=True); mantelet(C, 'fourrure', .26, long=.075, combien=1100)
    def tt(H): cheveux(H, 'chev_brun', .005, .004); chevelure(H, 'brun', .20, 'raie', 340, .018, onde=.22); barbe(H, 'brun', .030, 240, .010, menton=1.3); sourcils(H, 'brun')
    return C, tt


def lise():                                                   # médecin : blouse sur laine, sacoche, cheveux noués
    C = personne('lise', 'repos'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'toile_c', -.05, .020); finitions(C, 'toile_c'); jambes(C, 'toile_b'); gants(C, 'cuir'); pan(C, 'toile_c', w + .04, .70, 12, 348, .05, graine=8.); ceinturon(C, w + .045, .055); sangle(C, [(-.12, sh + .045), (.04, w + .25), (.17, w + .06)], .04, 'cuir', ep=.012); poche(C, .20, w - .06, .15, .16, 'cuir', ep=.07); bracelets(C, 'cuir'); p = pose_sur(C, -.08, sh - .13)[0]; [bloc(-.08, p.y - .006, sh - .13, *d, 'toile_r', .002) for d in ((.050, .008, .016), (.016, .008, .050))]; collet(C, 'fourrure_g', long=.038)
    def tt(H): cheveux(H, 'chev_brun', .006, .005); chevelure(H, 'chatain', .11, 'arriere', 330, .018, haut=.010); sourcils(H, 'chatain'); E, u = H['E'], H['u']; natte([(0, H['arr'] - .004, E[2] + u * .3), (.012, H['arr'] + .022, E[2] - u * .5), (.035, H['arr'] + .012, E[2] - u * 1.5), (.060, H['arr'] - .02, E[2] - u * 2.3)], .017, 'chev_brun', 'cuir')
    return C, tt


def corvin():                                                 # lieutenant : acier bleui bordé de fourrure, cheveux longs, balafre
    C = personne('corvin', 'dos'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'toile_f', -.02, .018, col=False); jambes(C, 'toile_f', genoux='tole_b'); gants(C); collet(C, 'fourrure_n', long=.034, combien=620, sens=(0, 0, -2.6)); plastron(C, 'tole_b'); ceinturon(C, w + .03); [epaule(C, s, 'tole_b', .18) for s in (-1, 1)]; [bloc(x, pose_sur(C, x, sh - .10)[0].y - .006, sh - .10, .016, .012, .045, 'tole_i', .003) for x in (.06, .085, .11)]; [poche(C, s * .16, w - .03, .075, .10, 'cuir') for s in (-1, 1)]; bracelets(C, 'cuir_n', 'tole_b'); pan(C, 'toile_r', w + .02, .55, 150, 210, .05, 12, 6, 2.)
    def tt(H): cheveux(H, 'chev_blond', .005, .004); chevelure(H, 'blond', .22, 'arriere', 380, .018); barbe(H, 'blond', .035, 270, .011, menton=1.5); sourcils(H, 'blond'); E, u = H['E'], H['u']; [natte([(s * H['larg'] * .93, E[1] + u * .75, E[2] + u * .55), (s * H['larg'] * 1.05, E[1] + u * 1.25, E[2] - u * .5), (s * H['larg'] * .98, E[1] + u * .95, E[2] - u * 1.9)], .0075, 'chev_blond', 'acier') for s in (1,)]
    return C, tt


def mirek():                                                  # sergente : acier, peau noire sur une épaule, tempes rasées, joues peintes
    C = personne('mirek', 'ceinture'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'toile_f', -.02, .018, col=False); plastron(C, 'tole_b', .125, .118); jambes(C, 'toile_f', genoux='tole_b'); gants(C); ceinturon(C, w + .03); epaule(C, 1, 'tole_b', .20); [poche(C, s * .16, w - .03, .075, .10, 'cuir') for s in (-1, 1)]; sangle(C, [(.12, sh - .02), (-.13, w + .08)], .045, 'cuir', ep=.014, n=22); bracelets(C, 'cuir_n', 'tole_b'); mantelet(C, 'fourrure_n', .10, -1, long=.07, combien=560); collet(C, 'fourrure_n', combien=300)
    def tt(H):
        E, u = H['E'], H['u']; g = lambda b: (b[:, 0] > -.030).astype(float); calotte(H, chev(H, .35), .003, 'chev_brun', 1500, .002, 1, .003, lisser=1); chevelure(H, 'chatain', .19, 'arriere', 300, .018, garde=g, haut=.016); sourcils(H, 'chatain'); [natte([(-H['larg'] * (.62 + .2 * i), E[1] + u * (.55 + .2 * i), H['haut'] - .018 - .020 * i), (-H['larg'] * (.80 + .16 * i), E[1] + u * 1.4, H['haut'] - .022 - .024 * i), (-.055 - .008 * i, H['arr'], E[2] + u * .2), (-.075 - .01 * i, H['arr'] - .01, E[2] - u * 1.6)], .0075, 'chev_brun', 'acier') for i in range(3)]
    return C, tt


def yse():                                                    # tirée du sommeil froid : sous-combinaison, peau prêtée par la machine
    C = personne('yse', 'mains'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'toile_g', -.03, .014, plis=.006, col=False); jambes(C, 'toile_g', large=.006); gants(C, 'toile_g', nu=True); ceinturon(C, w + .01, .045); [sangle(C, [(s * .10, sh + .03), (s * .05, w + .24), (s * .11, w + .02)], .022, 'gomme') for s in (-1, 1)]; p = pose_sur(C, 0, w + .25)[0]; bloc(0, p.y - .010, w + .25, .075, .022, .055, 'acier', .006); bloc(.018, p.y - .023, w + .26, .010, .006, .010, 'temoin', .002); mantelet(C, 'fourrure_g', .13, long=.06, combien=900)
    def tt(H): cheveux(H, 'chev_noir', .004, .003); chevelure(H, 'noir', .27, 'raie', 380, .017, haut=.009, onde=.05); sourcils(H, 'noir', combien=36)
    return C, tt


def oriane():                                                 # pèlerine : robe, os et cordons, longs cheveux gris sous la capuche
    C = personne('oriane', 'mains'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'toile_k', -.04, .030, plis=.016, col=False); jambes(C, 'toile_f'); gants(C, 'laine', nu=True); pan(C, 'toile_k', w + .05, .09, 0, 360, .13, 34, 9, 4.); pan(C, 'cuir', w + .06, .30, -13, 13, .07, 6, 6, 6.); ceinturon(C, w + .05, .055, 'os'); bracelets(C, 'cuir'); cable([(-.08, pose_sur(C, -.08, sh + .02)[0].y - .01, sh + .02), (0, pose_sur(C, 0, sh - .15)[0].y - .012, sh - .15), (.08, pose_sur(C, .08, sh + .02)[0].y - .01, sh + .02)], .004, 'cuir_n', 5)
    for x in (-.05, -.025, 0, .025, .05): z = sh - .135 + abs(x) * .9; p = pose_sur(C, x, z)[0]; griffe([(x, p.y - .015, z), (x * 1.1, p.y - .022, z - .035), (x, p.y - .018, z - .065 + abs(x) * .4)], .011, 'os', .6)
    def tt(H): E, u = H['E'], H['u']; cheveux(H, 'chev_gris', .005, .004); chevelure(H, 'gris', .26, 'raie', 260, .016, haut=.004, onde=.05, garde=lambda b: (b[:, 1] < E[1] + u * 1.5).astype(float), dedans=dans_capuche(H)); sourcils(H, 'gris', combien=30); capuche(H, C, 'toile_k')
    return C, tt


def anselme():                                                # celui qui écoute : la moitié du corps a changé
    C = personne('anselme', 'repos'); torse(C, 'toile_f', -.04, .026, plis=.014); jambes(C, 'toile_f'); gants(C, 'chair', nu=True); w = Z(C, 'spine05'); pan(C, 'toile_f', w + .05, .12, 10, 350, .10, 30, 8, 9.); ceinture(C, w + .055, .03, 'cuir'); a, e, p = (Vector(C['at'][k]) for k in ('upperarm01.L', 'lowerarm01.L', 'wrist.L')); masse([((a + Vector((.015, 0, .03))), e, .082, .060), (e, p, .064, .046), (p, p + (p - e) * .32, .048, .038)], 'chair', .008, 1500, tendons=.008, axe=(e - a).normalized(), graine=71)
    for i, t in enumerate((.05, .38, .72)): q = a.lerp(e, t); plaque_([(-.075, 0), (0, .035), (.075, .006)], [.09, .14, .08], 'chitine', T4(q.x + .058, q.y, q.z + .02, 0, 74, 0), .018, .6)
    for i in range(3): q = a.lerp(e, .1 + i * .3); griffe([q + Vector((.05, .02, .03)), q + Vector((.10, .05, .08)), q + Vector((.11, .08, .16 - i * .03))], .022, 'os', .6)
    for i, x in enumerate((-.028, 0, .028)): b = p + (p - e) * .30 + Vector((x, 0, 0)); griffe([b, b + Vector((x * .6, -.02, -.06)), b + Vector((x * .9, -.05, -.135))], .015, 'os', .6)
    for i in range(4): plaque_([(-.035, 0), (0, .016), (.035, 0)], [.10, .13, .10], 'chitine', T4(.085 + i * .008, C['at']['neck01'][1] - .05 - i * .005, w + .42 - i * .055, 70, 10, 24), .012, .6)
    def tt(H):
        E, u = H['E'], H['u']; calotte(H, lambda b: (b[:, 0] > .012 + .35 * np.maximum(0, E[2] - b[:, 2]) * 0 + .02 * np.sin(b[:, 2] * 90)) & (b[:, 2] > E[2] + u * .55) , .008, 'chitine', 700, .006, 0, .006, 2., 2)
        for i in range(4): t = i / 3; griffe([(.045 + t * .012, E[1] + u * (.2 + t * 1.5), H['haut'] - .028 - t * .012), (.062 + t * .02, E[1] + u * (.4 + t * 1.6), H['haut'] + .012), (.072 + t * .02, E[1] + u * (.75 + t * 1.8), H['haut'] + .030 - t * .02)], .015, 'os', .6)
        calotte(H, lambda b: (b[:, 0] > .040) & (b[:, 2] < E[2] - u * .25) & (b[:, 2] > H['piv'][2] + .01) & (b[:, 1] > E[1] + u * .35), .005, 'chair', 600, .007, 0, .004, 6., 1)
    return C, tt


def garance():                                                # cheffe mécanicienne : combinaison, tablier de soudeuse, natte rousse
    C = personne('garance', 'ceinture'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'toile_g', -.02, .020, plis=.012, gilet='cuir', col=False); jambes(C, 'toile_g', genoux='cuir_n'); gants(C, 'cuir'); pan(C, 'cuir', w + .05, .52, -42, 42, .03, 10, 4, 5.); ceinturon(C, w + .05, .07)
    [sangle(C, [(s * .085, sh + .03), (s * .09, w + .26), (s * .10, w + .05)], .036, 'cuir_n', ep=.012) for s in (-1, 1)]; [poche(C, x, w - .05, .085, .12, 'cuir_n') for x in (-.17, .17)]; bracelets(C, 'cuir_n', 'tole_i'); epaule(C, -1, 'tole_i', .15)
    for i, x in enumerate((-.13, -.105, -.08)): p = pose_sur(C, x, w + .02)[0]; tube((x, p.y - .034, w - .04), (x, p.y - .034, w + .09 + i * .014), .009, 'acier', 8, .002)
    def tt(H): cheveux(H, 'chev_brun', .005, .004); chevelure(H, 'chatain', .13, 'arriere', 380, .018, haut=.012); sourcils(H, 'chatain'); E, u = H['E'], H['u']; natte([(0, H['arr'] - .004, E[2] + u * .5), (-.02, H['arr'] + .020, E[2] - u * .5), (-.055, H['arr'] + .004, E[2] - u * 1.7), (-.085, H['arr'] - .03, E[2] - u * 2.7)], .020, 'chev_brun', 'cuir')
    return C, tt


def lothar():                                                 # armurier : épaules de tôle, tablier court, crâne presque ras, barbe grise
    C = personne('lothar', 'dos'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'toile_f', -.02, .020, plis=.010, gilet='cuir_n', col=False); jambes(C, 'toile_f', genoux='tole_i'); gants(C, 'cuir_n'); plastron(C, 'tole_i', .12, .11); [epaule(C, s, 'tole_i', .19) for s in (-1, 1)]; ceinturon(C, w + .03, .09); pan(C, 'cuir', w + .03, .36, -30, 30, .03, 9, 4, 7.)
    [poche(C, s * .20, w - .04, .09, .12, 'cuir') for s in (-1, 1)]; bracelets(C, 'cuir', 'tole_i')
    def tt(H): cheveux(H, 'chev_gris', .004, .003); barbe(H, 'gris', .045, 300, .013, menton=1.4); sourcils(H, 'gris', combien=60)
    return C, tt


def odile():                                                  # cantinière : laine, tablier clair, châle, cheveux gris ramenés
    C = personne('odile', 'ceinture'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'laine', -.03, .024, plis=.014); jambes(C, 'toile_f'); gants(C, 'laine', nu=True); pan(C, 'toile_c', w + .07, .46, -48, 48, .05, 14, 5, 3.); ceinturon(C, w + .06, .05); poche(C, -.16, w - .05, .10, .12, 'toile_c'); bracelets(C, 'cuir'); mantelet(C, 'fourrure', .05, long=.05, combien=620)
    def tt(H): cheveux(H, 'chev_gris', .005, .004); chevelure(H, 'gris', .12, 'arriere', 380, .018, haut=.014, onde=.03); sourcils(H, 'gris'); E, u = H['E'], H['u']; natte([(0, H['arr'] - .004, E[2] + u * .9), (.03, H['arr'] + .022, E[2] + u * .7), (.0, H['arr'] + .034, E[2] + u * .35), (-.03, H['arr'] + .022, E[2] + u * .7), (0, H['arr'] + .012, E[2] + u * 1.0)], .018, 'chev_gris', 'acier')
    return C, tt


def rocher():                                                 # rescapée : manteau de voyage usé, couverture de survie sur les épaules
    C = personne('rocher', 'mains'); w = Z(C, 'spine05'); torse(C, 'toile_r', -.03, .024, plis=.014, col=False); finitions(C, 'toile_r', False); jambes(C, 'toile_f'); gants(C, 'laine', nu=True); pan(C, 'toile_r', w + .05, .34, 16, 344, .08, 24, 6, 12.); ceinturon(C, w + .05, .045); poche(C, .17, w - .05, .10, .13, 'cuir'); mantelet(C, 'fourrure_g', .14, long=.045, combien=620)
    def tt(H): cheveux(H, 'chev_gris', .005, .004); chevelure(H, 'gris', .14, 'arriere', 340, .017, haut=.010, onde=.10); sourcils(H, 'gris', combien=34)
    return C, tt


def paul():                                                   # rescapé : combinaison de pont, harnais, manche déchirée
    C = personne('paul', 'repos'); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, 'toile_o', -.03, .018, plis=.013, gilet='toile_k', col=False); jambes(C, 'toile_o', genoux='cuir_n'); gants(C, 'cuir', nu=True); ceinturon(C, w + .03, .055); [sangle(C, [(s * .10, sh + .03), (s * .07, w + .25), (s * .12, w + .03)], .030, 'gomme', ep=.010) for s in (-1, 1)]; sangle(C, [(-.10, w + .25), (.10, w + .25)], .030, 'gomme', ep=.012, n=12); poche(C, .18, w - .05, .09, .13, 'toile_k'); bracelets(C, 'cuir')
    def tt(H): cheveux(H, 'chev_noir', .006, .005); chevelure(H, 'noir', .07, 'raie', 360, .016, haut=.012, onde=.12); barbe(H, 'noir', .018, 200, .010, menton=1.2); sourcils(H, 'noir')
    return C, tt


GENS = dict(rocher=rocher, paul=paul, garance=garance, lothar=lothar, odile=odile, seraphin=seraphin, nour=nour, basile=basile, ade=ade, tomas=tomas, lise=lise, corvin=corvin, mirek=mirek, yse=yse, oriane=oriane, anselme=anselme)

NEFS = dict(rescapes=['rocher', 'paul'], carene=['garance', 'lothar', 'odile'], tardive=['seraphin', 'basile', 'nour'], quatrieme=['ade', 'tomas', 'lise'], constance=['corvin', 'mirek'], sommeil=['yse'], cadence=['oriane', 'anselme'])


def garder_meches(o):
    """les mèches gardent leur propre image : leurs UV passent dans la couche exportée"""
    me = o.data; a, b = me.uv_layers.get('visage'), me.uv_layers.get('planche'); P = {i for i, m in enumerate(me.materials) if m.name.startswith('poil_')}
    if not a or not P: return
    u = np.empty(len(me.loops) * 2, np.float32); w = u.copy(); a.data.foreach_get('uv', u); b.data.foreach_get('uv', w); mi = np.empty(len(me.polygons), int); me.polygons.foreach_get('material_index', mi); lt = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_total', lt); k = np.repeat(np.isin(mi, list(P)), lt)
    w = w.reshape(-1, 2); w[k] = u.reshape(-1, 2)[k]; b.data.foreach_set('uv', w.ravel())


def fabriquer(nom):
    C, coiffe = GENS[nom](); c = module('eq_' + nom, True); t = tete(nom, C, C['sol'], coiffe); return c, t, C['at']['neck01']


if __name__ == '__main__':
    vider(); matieres()
    if sys.argv[1:2] == ['apercu']:
        q = sys.argv[3:] or list(GENS); G = []
        for n in q: c, t, p = fabriquer(n); rentrer(t); G.append([(c, Matrix.Identity(4)), (t, Matrix.Translation(p) @ Matrix.Scale(1 / AGR, 4))]); print(n, len(c.data.polygons), len(t.data.polygons), [round(x, 3) for x in p])
        if not os.environ.get('FIN'):                        # couleurs simples : les formes en quelques secondes
            for m in MATS.values():
                if not m.get('cuire'): continue
                nt = m.node_tree; bs = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); [nt.links.remove(l) for i in bs.inputs for l in list(i.links)]
                if m.get('teinte'): bs.inputs['Base Color'].default_value = (*m['teinte'], 1); bs.inputs['Roughness'].default_value = .6
                else:
                    im = [x for x in nt.nodes if x.type == 'TEX_IMAGE']; bs.inputs['Roughness'].default_value = .5
                    if im: nt.links.new(im[0].outputs[0], bs.inputs['Base Color'])
                    else: nt.links.new(F.m_sorties[m.name]['couleur'], bs.inputs['Base Color'])
                nt.links.new(bs.outputs[0], F.m_sorties[m.name]['out'].inputs[0])
        regarder(G, sys.argv[2], vues=tuple(int(x) for x in os.environ.get('VUES', '-25,30').split(',')), spp=int(os.environ.get('SPP', 12)))
    else:
        # un fichier par vaisseau : seuls les gens qu'on rencontre se chargent, avec leur planche à eux
        cou = {}
        for nef in sys.argv[1:] or list(NEFS):
            vider(); MATS.clear(); F.m_sorties.clear(); PIECES.clear(); matieres(); L = []
            for n in NEFS[nef]: c, t, p = fabriquer(n); L += [c, t]; cou[n] = [round(float(p[0]), 4), round(float(p[2]), 4), round(float(-p[1]), 4)]; print(n, len(c.data.polygons), len(t.data.polygons), flush=True)
            def sans_uv():
                for o in L: rentrer(o); garder_meches(o); [o.data.uv_layers.remove(u) for u in [u for u in o.data.uv_layers if u.name == 'visage']]
            cuire('equipage-' + nef, L, RES, SPP, SORTIE, avant_export=sans_uv)
        print('COU', json.dumps(cou)) # à recopier dans COUS (data/equipages.js)
