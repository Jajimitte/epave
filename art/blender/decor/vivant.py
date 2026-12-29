"""Sculpture du vivant : un corps est un champ de volumes fondus, puis une peau détaillée au demi-centimètre.

forme(prims, grain)  : prims = dictionnaires faits par os_(), boule(), trou() ; chacun a sa matière et sa direction,
                       le relief (fibres, rides, veines, piqûres) suit cette direction. -> (fin, léger)
toile_(prims, ...)   : une étoffe autour des mêmes volumes, percée et effilochée.
cuire_fin(nom, ...)  : cuit le détail de la version fine sur la version légère, dans une planche commune."""
import time
from sculpture import *
import sculpture as SC
from skimage import measure
GR = float(os.environ.get('GR', 1))                         # > 1 : aperçu grossier et rapide

# ---- matières du vivant : teinte, teinte des creux, teinte des bosses, rugosité, motif
VIF = {
    'muscle': ((.135, .040, .028), (.026, .007, .006), (.35, .180, .122), .36, 'fibre'),
    'peau': ((.150, .104, .074), (.030, .013, .010), (.285, .215, .150), .50, 'ride'),
    'morte': ((.105, .080, .062), (.020, .011, .009), (.23, .18, .132), .55, 'ride'),
    'os': ((.40, .325, .215), (.085, .046, .026), (.60, .51, .37), .48, 'os'),
    'dent': ((.21, .150, .080), (.045, .022, .012), (.36, .285, .175), .38, 'os'),
    'chitine': ((.060, .040, .032), (.012, .008, .007), (.215, .125, .074), .33, 'chitine'),
    'chitine_r': ((.125, .040, .024), (.020, .007, .006), (.32, .150, .080), .34, 'chitine'),
    'gueule': ((.095, .012, .012), (.012, .003, .003), (.23, .055, .045), .20, 'fibre'),
    'toile': ((.118, .092, .060), (.026, .018, .012), (.205, .165, .112), .88, 'toile'),
    'toile_n': ((.040, .035, .030), (.010, .008, .007), (.085, .073, .060), .86, 'toile'),
}
NOMS = list(VIF)


def os_(pts, r, mat, k=.03, plat=1., dos=(0, 0, 1), rel=1., sym=False):
    """chaîne de cônes arrondis : pts, rayons (un par point) ; plat : épaisseur de côté / hauteur ; dos : le haut"""
    r = r if isinstance(r, (tuple, list)) else [r] * len(pts); L = []
    for s in ((1, -1) if sym else (1,)):
        q = [Vector((s * p[0], p[1], p[2])) for p in pts]
        for i in range(len(q) - 1): L.append(dict(a=q[i], b=q[i + 1], ra=r[i], rb=r[i + 1], mat=mat, k=k, plat=plat, dos=Vector((s * dos[0], dos[1], dos[2])), op=1, rel=rel))
    return L


def boule(c, ray, mat, k=.03, axe=(0, 1, 0), rot=(0, 0, 0), sym=False, op=1, rel=1.):
    L = []
    for s in ((1, -1) if sym else (1,)):
        M = Matrix.Rotation(math.radians(s * rot[2]), 3, 'Z') @ Matrix.Rotation(math.radians(s * rot[1]), 3, 'Y') @ Matrix.Rotation(math.radians(rot[0]), 3, 'X')
        L.append(dict(c=Vector((s * c[0], c[1], c[2])), ray=ray, M=np.array(M), mat=mat, k=k, axe=M @ Vector(axe), op=op, rel=rel))
    return L


trou = lambda c, ray, mat='gueule', k=.015, **q: boule(c, ray, mat, k, op=-1, **q)


def distance(p, X):
    """distance signée (approchée) des points X (n, 3) à la primitive"""
    if 'c' in p:
        q = (X - np.array(p['c'], np.float32)) @ p['M'].astype(np.float32); R = np.array(p['ray'], np.float32); k0 = np.linalg.norm(q / R, axis=1); k1 = np.linalg.norm(q / (R * R), axis=1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    a = np.array(p['a'], np.float32); ba = np.array(p['b'], np.float32) - a; pa = X - a; h = np.clip(pa @ ba / max(1e-9, ba @ ba), 0, 1); w = pa - h[:, None] * ba
    if p['plat'] != 1:
        t = ba / np.linalg.norm(ba); s = np.cross(t, np.array(p['dos'], np.float32)); s /= np.linalg.norm(s) + 1e-9; e = w @ s; w = w + (e / p['plat'] - e)[:, None] * s
    return np.linalg.norm(w, axis=1) - (p['ra'] + (p['rb'] - p['ra']) * h)


def boite(p):
    if 'c' in p: m = max(p['ray']); c = np.array(p['c']); return c - m, c + m
    a, b = np.array(p['a']), np.array(p['b']); m = max(p['ra'], p['rb']) * max(1, p['plat']); return np.minimum(a, b) - m, np.maximum(a, b) + m


# ---- bruit de gradient, vectorisé
_rng = np.random.default_rng(7); _P = np.concatenate([_rng.permutation(256)] * 3).astype(np.int32); _G = _rng.normal(size=(256, 3)).astype(np.float32); _G /= np.linalg.norm(_G, axis=1)[:, None]
def bruit(X):
    X = X.astype(np.float32); i = np.floor(X).astype(np.int32); f = X - i; i &= 255; u = f * f * f * (f * (f * 6 - 15) + 10); r = 0.
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                g = _G[_P[_P[_P[i[:, 0] + dx] + i[:, 1] + dy] + i[:, 2] + dz] & 255]; w = (u[:, 0] if dx else 1 - u[:, 0]) * (u[:, 1] if dy else 1 - u[:, 1]) * (u[:, 2] if dz else 1 - u[:, 2])
                r = r + w * ((f - np.array((dx, dy, dz), np.float32)) * g).sum(1)
    return r * 1.6
def fbm(X, o=4, g=.5):
    r, a = 0., 1.
    for _ in range(o): r = r + a * bruit(X); X = X * 2.03 + 11.3; a *= g
    return r
crete = lambda X, p=1.: np.clip(1 - np.abs(bruit(X)) * 2.6, 0, 1) ** p


def relief(X, axe, poids):
    """hauteur (m) et creux (0 à 1) : chaque motif suit la direction de sa partie du corps"""
    u = (X * axe).sum(1)[:, None]; W = X - axe * u; h = np.zeros(len(X), np.float32); T = X + .012 * np.stack([bruit(X * 14 + d) for d in (0, 31, 57)], 1); n = lambda m: poids.get(m)
    if (w := n('fibre')) is not None:                       # faisceaux, puis fibres fines, une veine par endroits
        F_ = W * 30 + axe * u * 3.4 + .35 * bruit(X * 8)[:, None]; e = .0085 * (crete(F_) - .55) + .0036 * (crete(W * 74 + axe * u * 5) - .5) + .0044 * crete(T * 10 + 40, 14); h += w * e
    if (w := n('ride')) is not None:                        # peau tendue : plis en travers, creux, veines
        e = .0026 * (crete(axe * u * 46 + W * 10 + 1.1 * bruit(X * 9)[:, None], 1.6) - .4) - .0060 * np.clip(fbm(X * 12 + 5, 3) - .12, 0, 1) + .0036 * crete(T * 9 + 70, 16) + .0010 * bruit(X * 120); h += w * e
    if (w := n('os')) is not None: h += w * (.0016 * bruit(W * 60 + axe * u * 9) - .0030 * np.clip(bruit(X * 46 + 3) - .34, 0, 1) - .0028 * crete(W * 26 + axe * u * 5 + 9, 18))
    if (w := n('chitine')) is not None:                     # crêtes de croissance, piqûres, rayures
        e = .0034 * (crete(axe * u * 24 + W * 3 + .9 * bruit(X * 6)[:, None], 2.2) - .3) + .0020 * fbm(X * 11 + 8, 3) - .0030 * np.clip(bruit(X * 52) - .38, 0, 1) - .0022 * crete(X * 17 + 23, 24); h += w * e
    if (w := n('toile')) is not None:                       # étoffe : grands plis cassés, petits plis, trame
        Y = X + .030 * np.stack([bruit(X * 7 + d) for d in (3, 19, 43)], 1); uy = (Y * axe).sum(1)[:, None]; e = .0190 * (crete(axe * uy * 10.5 + (Y - axe * uy) * 2.6, 1.9) - .35) + .0060 * (crete(Y * 15 + 9, 1.8) - .3) + .0014 * crete(Y * 40); h += w * e
    return h


def _maille(V, T, nom='m'):
    me = bpy.data.meshes.new(nom); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(len(T) * 3); me.loops.foreach_set('vertex_index', T.astype(np.int32).ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, len(T) * 3, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(T), 3, np.int32)); me.update(calc_edges=True); me.shade_smooth()
    o = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(o); return o


def _normales(V, T):
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); n = np.zeros_like(V)
    for i in range(3): np.add.at(n, T[:, i], f)
    return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)


def champ(prims, g, marge=.03, epais=0.):
    lo = np.min([boite(p)[0] for p in prims if p['op'] > 0], 0) - marge - epais; hi = np.max([boite(p)[1] for p in prims if p['op'] > 0], 0) + marge + epais; n = np.ceil((hi - lo) / g).astype(int) + 1; D = np.full(n, .08, np.float32)
    for p in prims:
        k = p['k']; a, b = boite(p); m = k + .02 + epais; i0 = np.clip(np.floor((a - m - lo) / g).astype(int), 0, n); i1 = np.clip(np.ceil((b + m - lo) / g).astype(int) + 1, 0, n)
        if (i1 <= i0).any(): continue
        s = tuple(slice(q, w) for q, w in zip(i0, i1)); X = np.stack(np.meshgrid(*[lo[i] + g * np.arange(i0[i], i1[i], dtype=np.float32) for i in range(3)], indexing='ij'), -1).reshape(-1, 3).astype(np.float32)
        d = distance(p, X).reshape(D[s].shape); c = D[s]
        if p['op'] > 0: h = np.clip(.5 + .5 * (c - d) / k, 0, 1); D[s] = c * (1 - h) + d * h - k * h * (1 - h)
        else: h = np.clip(.5 - .5 * (c + d) / k, 0, 1); D[s] = c * (1 - h) - d * h + k * h * (1 - h)
    return D, lo


def habiller(V, T, prims, force=1.):
    """mélange des matières, relief, teintes -> (positions, teinte rvb, rugosité)"""
    N_ = _normales(V, T); W = np.zeros((len(V), len(NOMS)), np.float32); A = np.zeros_like(V); R = np.zeros(len(V), np.float32); S_ = np.zeros(len(V), np.float32)
    for p in prims:
        d = distance(p, V); d = np.abs(d) if p['op'] < 0 else np.maximum(d, -.004); w = np.exp(-np.maximum(d, 0) / .0055) * (2.2 if p['op'] < 0 else 1); W[:, NOMS.index(p['mat'])] += w
        ax = np.array(p['axe'] if 'c' in p else (p['b'] - p['a']).normalized(), np.float32); s = np.sign(A @ ax); s[s == 0] = 1; A += (w * s)[:, None] * ax; S_ += w; R += w * p['rel']
    S_ += 1e-9; W /= W.sum(1)[:, None] + 1e-9; A /= np.linalg.norm(A, axis=1)[:, None] + 1e-9; R /= S_; poids = {}
    for i, m in enumerate(NOMS):
        if W[:, i].any(): q = VIF[m][4]; poids[q] = poids.get(q, 0) + W[:, i]
    h = relief(V, A, poids) * R * force; V2 = V + N_ * h[:, None]
    # creux et bosses : la courbure de la peau finie, lissée à deux échelles
    N2 = _normales(V2, T); E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); L = np.zeros_like(V); c = np.zeros(len(V), np.float32); np.add.at(L, E[:, 0], V2[E[:, 1]]); np.add.at(c, E[:, 0], 1); cv = ((L / np.maximum(c, 1)[:, None] - V2) * N2).sum(1); cv /= np.percentile(np.abs(cv), 92) + 1e-9
    for _ in range(3): q = np.zeros_like(cv); np.add.at(q, E[:, 0], cv[E[:, 1]]); cv = .4 * cv + .6 * q / np.maximum(c, 1)
    cr = np.clip(cv * 1.5, 0, 1)[:, None]; bo = np.clip(-cv * 1.3, 0, 1)[:, None]; Q = lambda i: sum(W[:, j:j + 1] * np.array(VIF[m][i], np.float32) for j, m in enumerate(NOMS))
    n1 = np.clip(.5 + .9 * fbm(V * 7 + 3, 4), 0, 1)[:, None]; n2 = np.clip(.5 + .9 * fbm(V * 23 + 9, 3), 0, 1)[:, None]
    t = Q(0) * (.62 + .76 * n1) * (.8 + .4 * n2); t = t * (1 - .85 * cr) + Q(1) * .85 * cr; t = t * (1 - .62 * bo) + Q(2) * .62 * bo
    sang = np.clip(fbm(V * 5 + 60, 4) * 2.2 - .35, 0, 1)[:, None] * (W[:, [NOMS.index('peau')]] + W[:, [NOMS.index('morte')]]) + .55 * np.clip(fbm(V * 6 + 90, 4) * 2.4 - .5, 0, 1)[:, None] * (W[:, [NOMS.index('toile')]] + W[:, [NOMS.index('os')]])
    t = t * (1 - .75 * sang) + np.array((.060, .010, .008), np.float32) * .75 * sang; ru = sum(W[:, j] * VIF[m][3] for j, m in enumerate(NOMS)) + .16 * (n1[:, 0] - .5) + .14 * cr[:, 0] - .10 * bo[:, 0] - .18 * sang[:, 0]
    ch = W[:, [NOMS.index('muscle')]] + W[:, [NOMS.index('gueule')]]; noir = np.clip(fbm(V * 4.2 + 130, 4) * 2.4 - .1, 0, 1)[:, None] * ch; t = t * (1 - .5 * noir) + np.array((.016, .011, .010), np.float32) * .5 * noir; ru = ru + .16 * noir[:, 0]
    return V2, np.clip(t, 0, 1), np.clip(ru, .12, 1)


def _finir(V, T, prims, tris, mat='vivant', force=1., garder=None):
    V, t, r = habiller(V, T, prims, force); o = _maille(V, T); a = o.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([t, r[:, None]], 1).astype(np.float32).ravel()); o.data.materials.append(MATS[mat])
    if garder is None: b = bpy.data.objects.new('b', o.data.copy()); bpy.context.collection.objects.link(b)
    else: T = T[garder]; u, inv = np.unique(T, return_inverse=True); b = _maille(V[u], inv.reshape(-1, 3)); b.data.materials.append(MATS[mat])   # étoffe : une seule paroi, deux parois allégées se traverseraient
    m = b.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / len(T)); m2 = bpy.data.meshes.new_from_object(b.evaluated_get(bpy.context.evaluated_depsgraph_get())); b.modifiers.clear(); b.data = m2
    return o, b


def forme(prims, tris, grain=.004, force=1.):
    g = grain * GR; D, lo = champ(prims, g); V, T, _, _ = measure.marching_cubes(D, 0., spacing=(g,) * 3); V = V + lo; T = T[:, ::-1] if _dedans(V, T) else T
    return _finir(V.astype(np.float32), T, prims, tris, force=force)


def _dedans(V, T): return np.einsum('ij,ij->', V[T[:, 0]], np.cross(V[T[:, 1]], V[T[:, 2]])) < 0


def toile_(prims, tris, garde, garder, grain=.004, ep=.010, mat='toile', force=1., effil=1.):
    """étoffe à « garde » du corps ; garder(X) > 0 : là où il en reste (en mètres : le bord s'effiloche)"""
    g = grain * GR; D, lo = champ(prims, g, .05 + garde, garde + ep); n = D.shape; X = np.stack(np.meshgrid(*[lo[i] + g * np.arange(n[i], dtype=np.float32) for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    d = np.abs(D - garde).ravel() - ep / 2; pr = d < .03; ef = np.full(len(d), .05, np.float32); P_ = X[pr]; ef[pr] = -garder(P_) + effil * (.030 * fbm(P_ * 13 + 7, 3) + .012 * bruit(P_ * np.array((60, 60, 9), np.float32))); d = np.maximum(d, ef).reshape(n)
    V, T, _, _ = measure.marching_cubes(d, 0., spacing=(g,) * 3); V = V + lo; T = T[:, ::-1] if _dedans(V, T) else T
    lab = measure.label(d < 0); tail = np.bincount(lab.ravel()); tail[0] = 0; gros = set(np.nonzero(tail > tail.max() * .02)[0]); vi = np.clip(np.round((V - lo) / g).astype(int), 0, np.array(n) - 1); ok = np.zeros(len(V), bool)   # les miettes tombent
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1): q = np.clip(vi + (dx, dy, dz), 0, np.array(n) - 1); ok |= np.isin(lab[q[:, 0], q[:, 1], q[:, 2]], list(gros))
    T = T[ok[T].all(1)]; dv = D[vi[:, 0], vi[:, 1], vi[:, 2]]; dehors = dv[T].mean(1) > garde; u, inv = np.unique(T, return_inverse=True); V = V[u].astype(np.float32); T = inv.reshape(-1, 3); sens = np.clip((dv[u] - garde) / (ep * .3), -1, 1)   # les deux parois plient du même côté
    dure = mat not in VIF; Q = [dict(p, mat='os' if dure else mat) for p in prims if p['op'] > 0]; return _finir(V, T, Q, int(tris * .7), mat if dure else 'vivant', 0. if dure else force * sens, dehors)   # une tôle éclatée se fait de la même façon


def dur(o, tris=None):
    """pièce dure (tôle, griffe) : la même en fin et en léger, ou allégée"""
    b = bpy.data.objects.new('b', o.data.copy()); bpy.context.collection.objects.link(b)
    if tris and len(b.data.polygons) > tris: m = b.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(b.data.polygons); m2 = bpy.data.meshes.new_from_object(b.evaluated_get(bpy.context.evaluated_depsgraph_get())); b.modifiers.clear(); b.data = m2
    return o, b


def griffe_(P, r, mat='os', plat=.55, n=9, courb=1.):
    """crochet fin : section en amande, cannelures en long, teinté de la racine à la pointe"""
    V = [Vector(p) for p in P]; m = 40; k = 28; L = []; ref = (V[-1] - V[0]).cross(V[1] - V[0]); ref = ref.normalized() if ref.length > 1e-6 else Vector((1, 0, 0))
    def en(t):
        t *= len(V) - 1; i = min(int(t), len(V) - 2); u = t - i; a = V[max(0, i - 1)]; b, c = V[i], V[i + 1]; d = V[min(len(V) - 1, i + 2)]; return .5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
    def bati(m, k, fin):
        P_, F_, C = [], [], []
        for i in range(m + 1):
            t = i / m; p = en(t); q = (en(min(1, t + .01)) - en(max(0, t - .01))).normalized(); h = q.cross(ref).normalized(); R = r * max(.02, (1 - t) ** .8) * (1 + (.10 * math.exp(-((t - .06) / .05) ** 2)))
            for j in range(k):
                a = math.tau * j / k; c, s = math.cos(a), math.sin(a); e = 1 + (.045 * math.sin(a * 7 + 3 * t) * (1 - t) + .03 * NZ.noise(Vector((c * 2, s * 2, t * 14))) if fin else 0); P_.append(p + ref * (R * plat * s * abs(s) ** .25 * e) + h * (R * c * e)); C.append((t, c))
        for i in range(m):
            for j in range(k): a, b = i * k + j, i * k + (j + 1) % k; F_ += [(a, b, b + k), (a, b + k, a + k)]
        P_ += [en(0), en(1)]; C += [(0, 0), (1, 0)]
        for j in range(k): F_ += [(m * k + j, m * k + (j + 1) % k, len(P_) - 1), ((j + 1) % k, j, len(P_) - 2)]
        return np.array(P_, np.float32), np.array(F_), np.array(C, np.float32)
    X, T, C = bati(m, k, True); X2, T2, _ = bati(n, 6, False); T, T2 = [q[:, ::-1] if _dedans(x - x.mean(0), q) else q for x, q in ((X, T), (X2, T2))]; o = _maille(X, T); b = _maille(X2, T2)
    c0, c1, c2, ru, _ = VIF[mat]; t = C[:, :1]; nz = np.clip(.5 + fbm(X * 30, 3), 0, 1)[:, None]; col = np.array(c1) * (1 - t) ** 3 * 1.2 + np.array(c0) * (1 - (1 - t) ** 3) * (.7 + .5 * nz); col = col * (1 - t ** 3 * .6) + np.array(c2) * t ** 3 * .6; col *= 1 - .45 * np.clip(-np.sin(np.arctan2(0, C[:, 1:]) * 7), 0, 1) * (1 - t)
    a = o.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([col, (ru + .2 * (nz - .5)) * np.ones((len(X), 1))], 1).astype(np.float32).ravel()); [q.data.materials.append(MATS['vivant']) for q in (o, b)]
    return o, b


def ferraille(tris=None):
    """les morceaux durs posés depuis le dernier appel (fonderie), en une paire"""
    return dur(module('ferraille', True), tris)


def oeil_(c, r): bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r); bmesh.ops.translate(bm, verts=bm.verts, vec=c); o = F._obj(bm, 'oeil', 0); F.PIECES.remove(o); return dur(o)


def assembler(nom, paires):
    R = []
    for i, q in enumerate(('fin', 'leger')):
        l = [p[i] for p in paires]; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in l]; bpy.context.view_layer.objects.active = l[0]
        if len(l) > 1: bpy.ops.object.join()
        o = l[0]; o.name = nom if i else nom + '_fin'; o.data.name = o.name; R.append(o)
    print(f'  {nom}: fin {len(R[0].data.polygons)}, léger {sum(len(p.vertices) - 2 for p in R[1].data.polygons)}', flush=True); return R


def matiere_vivant():
    """la peau peinte (attribut « teinte » : rvb, rugosité), assombrie dans les creux, grain fin"""
    m = bpy.data.materials.new('vivant'); m.use_nodes = True; nt = m.node_tree; g = N(nt); nt.nodes.clear(); co = g.n('ShaderNodeTexCoord').outputs['Object']
    at = g.n('ShaderNodeAttribute'); at.attribute_name = 'teinte'; c = at.outputs['Color']; r = at.outputs['Alpha']
    ao = g.n('ShaderNodeAmbientOcclusion', samples=5); ao.inputs['Distance'].default_value = .16; A1 = ao.outputs['AO']; a2 = g.n('ShaderNodeAmbientOcclusion', samples=5); a2.inputs['Distance'].default_value = .8; A2 = a2.outputs['AO']
    fin = g.bruit(co, 60, 5, .65, dec=3); c = g.mix(1., c, g.rampe(fin, .25, .75, .74, 1.18), 'MULTIPLY'); c = g.mix(g.rampe(A1, .85, .30, 0., .60), c, (.010, .005, .004)); c = g.mix(1., c, g.rampe(A2, 0., .85, .60, 1.), 'MULTIPLY')
    r = g.m('ADD', r, g.m('MULTIPLY', g.m('SUBTRACT', fin, .5), .22), borne=True); bu = g.n('ShaderNodeBump'); bu.inputs['Strength'].default_value = .5; bu.inputs['Distance'].default_value = .0045; g.lier(fin, bu.inputs['Height'])
    orm = g.n('ShaderNodeCombineColor')
    for i, v in enumerate((g.m('MULTIPLY', A1, g.rampe(A2, 0., .8, .4, 1.)), r, 0.)):
        if isinstance(v, float): orm.inputs[i].default_value = v
        else: g.lier(v, orm.inputs[i])
    bs = g.n('ShaderNodeBsdfPrincipled'); g.lier(c, bs.inputs['Base Color']); g.lier(r, bs.inputs['Roughness']); g.lier(bu.outputs[0], bs.inputs['Normal']); em = g.n('ShaderNodeEmission'); out = g.n('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], out.inputs[0])
    m['cuire'] = True; m['teinte'] = (.1, .05, .04); MATS['vivant'] = m; F.m_sorties['vivant'] = dict(couleur=c, orm=orm.outputs[0], bs=bs.outputs[0], em=em, out=out); return m


def cuire_fin(nom, paires, res, spp, sortie, saillie=.05, travail='/tmp/epave_decor'):
    """paires : [(fin, léger)] ; déjà agrandies. Le détail du fin est projeté sur le léger."""
    t0 = time.time(); os.makedirs(travail, exist_ok=True); legers = [b for _, b in paires]
    for i, p in enumerate(paires):
        for o in p: o.location = (i * 14, 0, 0)
    for o in bpy.data.objects: o.select_set(o in legers)
    bpy.context.view_layer.objects.active = legers[0]
    for o in legers: u = o.data.uv_layers.get('planche') or o.data.uv_layers.new(name='planche'); o.data.uv_layers.active = u; u.active_render = True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.001, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.001, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = spp; sc.cycles.use_denoising = False; sc.render.bake.margin = 8; sc.render.bake.use_clear = False; sc.render.bake.use_selected_to_active = True; sc.render.bake.cage_extrusion = saillie; sc.render.bake.max_ray_distance = saillie * 3
    f = bpy.data.materials.new(nom); f.use_nodes = True; nt = f.node_tree; ims = {}; tex = {}
    for k in ('couleur', 'orm', 'relief'):
        im = bpy.data.images.new(f'{nom}_{k}', res, res, alpha=False); im.colorspace_settings.name = 'sRGB' if k == 'couleur' else 'Non-Color'; im.generated_color = (.5, .5, 1, 1) if k == 'relief' else (.05, .04, .035, 1) if k == 'couleur' else (1, .6, 0, 1); ims[k] = im; tex[k] = nt.nodes.new('ShaderNodeTexImage'); tex[k].image = im
    for o in legers:                                         # une seule matière cuite, plus les lueurs
        me = o.data; anc = list(me.materials); lum = [m for m in anc if not m.get('cuire')]; idx = np.array([0 if m.get('cuire') else 1 + lum.index(m) for m in anc], np.int32); fi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', fi); me.materials.clear(); [me.materials.append(m) for m in [f] + lum]; me.polygons.foreach_set('material_index', idx[fi])
    poub = bpy.data.images.new('poubelle', 8, 8)
    for m in MATS.values():
        if not m.get('cuire') and m.node_tree: q = m.node_tree.nodes.new('ShaderNodeTexImage'); q.image = poub; m.node_tree.nodes.active = q
    for k in ims:
        t = time.time(); nt.nodes.active = tex[k]
        for m in MATS.values():
            if m.get('cuire'):
                s = F.m_sorties[m.name]
                if k == 'relief': m.node_tree.links.new(s['bs'], s['out'].inputs[0])
                else: m.node_tree.links.new(s[k], s['em'].inputs[0]); m.node_tree.links.new(s['em'].outputs[0], s['out'].inputs[0])
        for a, b in paires:
            bpy.ops.object.select_all(action='DESELECT'); a.select_set(True); b.select_set(True); bpy.context.view_layer.objects.active = b; bpy.ops.object.bake(type='NORMAL' if k == 'relief' else 'EMIT')
        ims[k].filepath_raw = os.path.join(travail, f'{nom}_{k}.png'); ims[k].file_format = 'PNG'; ims[k].save(); ims[k].pack(); print(f'  {nom} {k} {time.time() - t:.0f}s', flush=True)
    b = nt.nodes['Principled BSDF']; L = nt.links.new; L(tex['couleur'].outputs[0], b.inputs['Base Color']); sp = nt.nodes.new('ShaderNodeSeparateColor'); L(tex['orm'].outputs[0], sp.inputs[0]); L(sp.outputs[1], b.inputs['Roughness']); L(sp.outputs[2], b.inputs['Metallic']); nm = nt.nodes.new('ShaderNodeNormalMap'); L(tex['relief'].outputs[0], nm.inputs['Color']); L(nm.outputs[0], b.inputs['Normal'])
    for o in legers:
        o.location = (0, 0, 0)
        for a in list(o.data.color_attributes): o.data.color_attributes.remove(a)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in legers]; ch = os.path.join(sortie, nom + '.glb')
    bpy.ops.export_scene.gltf(filepath=ch, export_format='GLB', use_selection=True, export_yup=True, export_image_format='WEBP', export_image_quality=86, export_apply=False); print(f'{nom}: {os.path.getsize(ch) / 1e6:.2f} Mo, {time.time() - t0:.0f}s', flush=True)
