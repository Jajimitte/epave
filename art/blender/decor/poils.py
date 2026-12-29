"""Cheveux, barbes, sourcils et fourrure en mèches découpées ; tresses et anneaux.

Une mèche est un ruban bombé qui suit le crâne (ou le vêtement) puis pend. Son image, faite ici, porte
quatre dessins de brins ; elle n'est pas cuite dans la planche commune (matière sans 'cuire', nommée
poil_<couleur>) : le jeu la découpe selon sa transparence (src/visiere.js)."""
from sculpture import *
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
COULEURS = dict(noir=(.030, .025, .022), brun=(.115, .066, .038), chatain=(.20, .115, .062), roux=(.30, .115, .040), blond=(.42, .29, .155), gris=(.36, .34, .31), fourrure=(.17, .115, .070), fourrure_n=(.055, .045, .038), fourrure_g=(.25, .22, .185))


RAIE = 1                                                    # 1 : la raie se fond vers l'arrière, sans couture


def image(nom, c):
    """RVBA 512 x 512 : quatre mèches côte à côte, racine en haut (v = 1), pointes effilées"""
    fo = nom.startswith('fourrure'); N = 512; R = np.random.default_rng(sum(map(ord, nom))); A = np.zeros((N, N)); L = np.zeros((N, N)); v = np.linspace(0, 1, N)       # v : racine 0, pointe 1
    X = np.arange(N)
    for k in range(4):
        x0, w = k * N / 4 + N / 8, N / 8 - 5
        for b in range(64 if fo else 135):
            a = R.uniform(-1, 1); a = a * abs(a) ** .15; fin = R.uniform(.45, 1.) * (1 - .28 * abs(a)) if not fo else R.uniform(.4, 1.); amp = R.normal(0, .10); ph = R.uniform(0, 6.28); lum = R.uniform(.45, 1.25) if fo else R.uniform(.34, 1.4); ep = R.uniform(.8, 1.9) if not fo else R.uniform(.9, 1.7); deb = 0 if fo else R.uniform(0, 1) ** 1.6 * .16 + .10 * abs(a) ** 2     # chaque cheveu sort à sa hauteur : la racine n'est jamais une ligne
            cx = x0 + w * (a * (1 - (.30 if not fo else -.0) * v ** 1.6) + amp * v * np.sin(v * 3.2 + ph)); e = ep * np.clip((fin - v) / .22, 0, 1) ** .6 * (np.clip((v - deb) / .035, 0, 1) if not fo else 1); d = np.abs(X[None, :] - cx[:, None]); on = np.clip(e[:, None] - d + .5, 0, 1) * (d < N / 8); on *= (np.abs(X - x0) < N / 8 - 1)
            sh = lum * (1 - .35 * np.clip(d / np.maximum(e[:, None], .1), 0, 1)); L = np.where(on > .35, sh, L); A = np.maximum(A, on)
    L = np.where(A > .05, L, .7); L *= ((.42 if not fo else .22) + (.58 if not fo else .60) * np.clip(v / (.22 if not fo else .65), 0, 1))[:, None] * (1 + (.55 if fo else .22) * v)[:, None]
    q = np.array(c)[None, None] * L[..., None]; q = np.clip(q, 0, 1) ** (1 / 2.2); im = bpy.data.images.new('poil_' + nom, N, N, alpha=True); im.pixels.foreach_set(np.concatenate([q, A[..., None]], -1)[::-1].astype(np.float32).ravel()); im.update(); im.filepath_raw = f'/tmp/epave_decor/poil_{nom}.png'; os.makedirs('/tmp/epave_decor', exist_ok=True); im.file_format = 'PNG'; im.save(); im.pack(); return im


def matiere_poil(nom):
    k = 'poil_' + nom
    if k in MATS: return k
    m = bpy.data.materials.new(k); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = image(nom, COULEURS[nom]); u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = 'visage'; nt.links.new(u.outputs[0], t.inputs[0])
    nt.links.new(t.outputs[0], b.inputs['Base Color']); nt.links.new(t.outputs[1], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .52 if not nom.startswith('fourrure') else .85; b.inputs['Metallic'].default_value = 0; MATS[k] = m; return k


def rubans(L, mat, bombe=.35):
    """L : [(points, normales, largeur)] ; un seul objet"""
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('visage')
    for q, (P, Q, l) in enumerate(L):
        n = len(P) - 1; r = []; k = q * 7 % 4
        for i, p in enumerate(P):
            t = (P[min(n, i + 1)] - P[max(0, i - 1)]); t = t.normalized() if t.length > 1e-7 else Vector((0, 0, -1)); s = t.cross(Q[i]); s = s.normalized() if s.length > 1e-6 else Vector((1, 0, 0)); u = i / n; w = l * (.45 + .55 * math.sin(min(1, u * 1.7) * math.pi * .5) - .34 * max(0, u - .55) / .45) / 2; o = s.cross(t)
            r.append([bm.verts.new(p + s * (w * a) + o * (w * bombe * (1 - a * a))) for a in (-1, 0, 1)])
        for i in range(n):
            for j in (0, 1):
                f = bm.faces.new((r[i][j], r[i][j + 1], r[i + 1][j + 1], r[i + 1][j])); f.smooth = True
                for lo, (a, b) in zip(f.loops, ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1))): lo[uv].uv = ((k + .02 + .48 * a) / 4, 1 - (.01 + .98 * b / n))
    return F._obj(bm, matiere_poil(mat), 0, lisse=180)


def semer(v, n, F_, poids, combien, R):
    """racines tirées sur la surface, selon poids (par sommet)"""
    Fk = F_[(poids[F_] > .02).all(1)]; Fk = np.concatenate([Fk[:, [0, 1, 2]], Fk[:, [0, 2, 3]]]) if Fk.shape[1] == 4 else Fk
    a, b, c = v[Fk[:, 0]], v[Fk[:, 1]], v[Fk[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1) * poids[Fk].mean(1); i = R.choice(len(Fk), combien, p=ar / ar.sum()); r = np.sqrt(R.random(combien)); s = R.random(combien); w = np.stack([1 - r, r * (1 - s), r * s], 1)
    m = n[Fk[i]] * w[..., None]; m = m.sum(1); return (v[Fk[i]] * w[..., None]).sum(1), m / np.maximum(np.linalg.norm(m, axis=1), 1e-9)[:, None]


def peigner(p, n, champ, long, surf, haut, R, pas=8, souple=.55, onde=.10, corps=None, colle=None):
    """une mèche : part de la racine, suit champ(p) le long de la surface, puis pend ; colle : hauteur au-dessus de laquelle elle reste plaquée au crâne"""
    p = Vector(p); n = Vector(n); P, Q = [p + n * (-.002 if colle is None else .0012)], [n]; d = Vector(champ(p)).normalized(); h = long / pas; ph = R.uniform(0, 6.28)
    for i in range(pas):
        c = Vector(champ(p)); c = c - n * c.dot(n) * (.9 if (p - P[0]).length < long * .6 else .2); d = (d * (1 - souple) + c.normalized() * souple).normalized(); s = d.cross(n); p = p + (d + s * onde * math.sin(ph + i * .9)) * h
        for S_, e in ((surf, max(haut * min(1, (i + 1) / (2.5 if colle is None else 1.6)), .0028 if colle is not None else 0)), (corps, .012)):
            if S_ is None: continue
            q = S_.find_nearest(p)
            if q[0] is None: continue
            k = (p - q[0]).dot(q[1])
            if k < e and (p - q[0]).length < .06: p = q[0] + q[1] * e; n = (n * .4 + q[1] * .6).normalized()
            elif colle is not None and S_ is surf: f = L_(colle - .03, colle + .01, p.z); p = p.lerp(q[0] + q[1] * e, f * .9); n = n.lerp(q[1], f * .8).normalized()
        P.append(p.copy()); Q.append(n.copy())
    return P, Q


def _surf(H):
    if 'surf' not in H: H['surf'] = BVHTree.FromPolygons([Vector(p) for p in H['b']], [tuple(f) for f in H['F'].tolist()])
    return H['surf']


def chevelure(H, mat, long=.16, sens='arriere', combien=330, larg=.020, s=.45, garde=None, haut=.010, onde=.07, graine=1, dedans=None):
    """cheveux ; sens : arriere (coiffés en arrière), raie (raie au milieu), court"""
    R = np.random.default_rng(graine); E, u, piv = H['E'], H['u'], H['piv']; b = H['b']; m = H['masq'][:, 0].copy(); m[(b[:, 1] < E[1] + u * 1.0) & (b[:, 2] < E[2] - u * .3)] = 0; m[m < s] = 0
    if garde is not None: m = m * garde(b)
    X, N_ = semer(b, H['n'], H['F'], m, int(combien * 1.5), R); larg *= .66; nb = len(X)
    q = H['masq'][:, 0]; de = (b[:, 1] < E[1] + u * 1.7) & (b[:, 2] > E[2] - u * .1); bord = cKDTree(b[de & (q < .3)]); li = np.zeros(len(b)); k = np.flatnonzero(de & (q > .12)); li[k] = np.clip(1.3 - bord.query(b[k])[0] / .016, 0, 1)      # la lisière du front : mèches fines, semées serré sur 2 cm
    if garde is not None: li = li * garde(b)
    if li.sum() > 9: X2, N2 = semer(b, H['n'], H['F'], li, int(combien * 1.4), R); X = np.concatenate([X, X2]); N_ = np.concatenate([N_, N2])
    if sens == 'raie':                                      # de part et d'autre de la raie, le crâne ne se voit pas
        r_ = np.clip(1.2 - np.abs(b[:, 0]) / .022, 0, 1) * (H['masq'][:, 0] > .3) * (b[:, 2] > E[2] + u * .4) * (garde(b) if garde is not None else 1)
        if (r_ > .02).sum() > 9: X2, N2 = semer(b, H['n'], H['F'], r_, int(combien * .7), R); X = np.concatenate([X, X2]); N_ = np.concatenate([N_, N2])
    yo = E[1] + u * 1.35; L = []

    dehors = H['larg'] * 1.04
    def champ(p):
        ar = L_(yo - u * .2, yo + u * .9, p.y); cote = L_(.02, .06, abs(p.x)); sx = 1 if p.x > 0 else -1
        if sens == 'raie': d_ = L_(dehors * .97, dehors * 1.12, abs(p.x)); r = 1 - RAIE * (1 - L_(.002, .022, abs(p.x))); return (sx * ((1.15 - cote * 1.05) * (1 - d_) - .45 * d_) * (.3 + .7 * r), .35 - .15 * cote + .7 * (1 - r), -.35 * r - 1.7 * max(cote, ar))
        d_ = L_(dehors * .97, dehors * 1.12, abs(p.x)); return (sx * ((.06 + .10 * cote) * (1 - d_) - .4 * d_), 1.05 - .85 * ar, .10 - .55 * cote * (1 - ar) - 1.9 * ar)
    for i, (p, n) in enumerate(zip(X, N_)):
        z = (p[2] - E[2]) / (H['haut'] - E[2]); l = long * R.uniform(.72, 1.12) * (1 if p[2] > E[2] - u * .2 else .55); av = L_(E[1] + u * .1, E[1] + u * .8, p[1]); h = haut * (.35 + .75 * np.clip(z, 0, 1)) * (.35 + .65 * av) * R.uniform(.75, 1.2); P, Q = peigner(p, n, champ, l, _surf(H), h, R, 9, onde=onde, corps=H['C'].get('bvh'), colle=E[2] - u * .1)
        if dedans is not None:                             # sous une capuche : rien ne dépasse sur les côtés
            for q in P: dedans(q)
        L.append((P, Q, larg * R.uniform(.7, 1.25) * (.55 + .45 * av) * (.55 if i >= nb else 1)))
    return rubans(L, mat)


def barbe(H, mat, long=.07, combien=190, larg=.013, s=.30, menton=1.9, moustache=True, graine=2):
    R = np.random.default_rng(graine); E, u, piv = H['E'], H['u'], H['piv']; b = H['b']; m = H['masq'][:, 1].copy(); m[m < s] = 0; m[b[:, 2] < E[2] - u * 1.95] = 0; m[b[:, 1] > E[1] + u * 1.45] = 0; zb = E[2] - u; X, N_ = semer(b, H['n'], H['F'], m, int(combien * 3.6), R); larg *= .34; L = []
    for p, n in zip(X, N_):
        mou = p[2] > zb + u * .02 and abs(p[0]) < u * .5
        if mou and not moustache: continue
        k = math.exp(-(p[0] / (u * .38)) ** 2); l = long * ((.32 if mou else .45 + (menton - .45) * k * L_(zb - u * .1, zb - u * .6, p[2])) if True else 1) * R.uniform(.75, 1.15); sx = 1 if p[0] > 0 else -1
        ch = (lambda q, sx=sx: (sx * (1.5 if abs(q.x) < u * .42 else .25), -.12, -.75)) if mou else (lambda q, x=p[0]: (-x * 4., -.38 + .25 * L_(0, .05, abs(q.x)), -1.))
        P, Q = peigner(p, n, ch, max(l, .013), _surf(H), .0045 if not mou else .0035, R, 4 if l < .05 else 6, onde=.12); L.append((P, Q, larg * R.uniform(.7, 1.2)))
    return rubans(L, mat)


def sourcils(H, mat, graine=3, combien=46):
    """des poils fins et courts, posés à plat : droits près du nez, couchés vers la tempe, plus rares aux deux bouts"""
    R = np.random.default_rng(graine); u = H['u']; m = H['masq'][:, 2].copy(); m[m < .2] = 0; ax = np.abs(H['b'][:, 0]); w = m > 0
    if not w.any(): return None
    x0, x1 = np.quantile(ax[w], .04), np.quantile(ax[w], .96); m = m * (.35 + .65 * np.clip((ax - x0) / (.15 * (x1 - x0)), 0, 1)) * (.25 + .75 * np.clip((x1 - ax) / (.35 * (x1 - x0)), 0, 1))
    X, N_ = semer(H['b'], H['n'], H['F'], m, int(combien * 3.4), R); L = []
    for p, n in zip(X, N_):
        s = 1 if p[0] > 0 else -1; k = float(np.clip((abs(p[0]) - x0) / (x1 - x0), 0, 1)); d = (s * (.25 + 1.1 * k), 0, 1.0 - 1.45 * k + R.normal(0, .16))
        L.append((*peigner(p, n, lambda q, d=d: d, .0075 * R.uniform(.7, 1.15) * (1 - .3 * k), _surf(H), .0012, R, 2, onde=0), .00125 * R.uniform(.8, 1.2)))
    return rubans(L, mat, .1)


def natte(pts, r, mat, anneau=None, tours=None):
    """tresse à trois brins le long de pts, un anneau de métal au bout"""
    V = [Vector(p) for p in pts]; n = 46; C_ = []; lo = sum((b - a).length for a, b in zip(V, V[1:])); T_ = tours or lo / (r * 5.2)
    def ici(t): t *= len(V) - 1; k = min(int(t), len(V) - 2); f = t - k; a, b, c, d = V[max(0, k - 1)], V[k], V[k + 1], V[min(len(V) - 1, k + 2)]; return .5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
    for j in range(3):
        L = []
        for i in range(n + 1):
            t = i / n; p = ici(t); d = (ici(min(1, t + .02)) - ici(max(0, t - .02))).normalized(); s = d.cross(Vector((0, -1, .2))).normalized(); o = s.cross(d); a = math.tau * (t * T_ + j / 3); e = r * (1 - .35 * t); L.append(p + s * (math.sin(a) * e * .95) + o * (math.sin(2 * a) * e * .45))
        cable(L, r * .66, mat, 6, 1)
    e = V[-1]; d = (V[-1] - V[-2]).normalized()
    if anneau: tube(tuple(e - d * r * 1.7), tuple(e - d * r * .1), r * 1.15, anneau, 10, r * .2)
    griffe([e - d * r * .2, e + d * r * 1.6, e + d * r * 3.0], r * .95, mat, .8, 5)


def fourrure(v, n, F_, poids, mat='fourrure', long=.055, combien=620, larg=.026, sens=(0, 0, -1), couche=.45, graine=5):
    """touffes : poussent vers le dehors et se couchent vers sens"""
    combien = int(combien * 2.7); larg *= .62; long *= 1.12
    R = np.random.default_rng(graine); X, N_ = semer(np.asarray(v), np.asarray(n), F_, poids, combien, R); L = []
    for p, m in zip(X, N_):
        m = Vector(m); g = Vector(sens) + Vector(R.normal(0, .28, 3)); d = (m * (1 - couche) + g * couche).normalized(); l = long * R.uniform(.65, 1.3); p = Vector(p) - m * .006; P = [p, p + d * l * .5, p + d * l * .85 + g.normalized() * l * .22]; q = (m + Vector(R.normal(0, .25, 3))).normalized(); L.append((P, [q] * 3, larg * R.uniform(.7, 1.3)))
    return rubans(L, mat, .2)
