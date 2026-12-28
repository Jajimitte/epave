# visages.py : fabrique les visages du jeu (outils/visages/tetes), photographiés ensuite par photos.mjs.
# EPAVE_MH=.../makehuman/data python3 visages.py [noms...]
#   tete.bin       maillage commun : faces, uv, expressions, masques de poils
#   <nom>.bin      sommets du personnage, centres des yeux
#   <nom>-peau.jpg couleur ; <nom>-relief.jpg relief (pores, rides, cicatrices)
# Base : MakeHuman (CC0). Aucun visage réel : des personnages inventés, déformés à la main.
import sys, os, json, struct, numpy as np, cv2
import maillage as M
from personnages import PERSONNAGES
from recrues import RECRUES
from equipages import EQUIPAGES
PERSONNAGES = {**PERSONNAGES, **RECRUES, **EQUIPAGES}
if os.environ.get('EPAVE_ATLAS'): from gens import tanner; tanner(PERSONNAGES)
ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.environ.get('EPAVE_TETES') or os.path.join(ICI, 'tetes'); os.makedirs(SORTIE, exist_ok=True)
v0, vt, f, ft, g, noms = M.lire_obj()

# --- Morceaux gardés : peau (tête, cou, intérieur), dents, langue, cils --------------------
PIECES = ['body', 'helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue', 'helper-l-eyelashes-1', 'helper-l-eyelashes-2', 'helper-r-eyelashes-1', 'helper-r-eyelashes-2']
c = v0[f].mean(1)
garde = np.zeros(len(f), int) - 1
for k, p in enumerate(PIECES): garde[(g == noms[p]) & ((k > 0) | (c[:, 1] > 5.78))] = min(k, 4) if k < 4 else 4
F, T, G = f[garde >= 0], ft[garde >= 0], garde[garde >= 0]
us, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 4)
ut, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 4)
F2, T2, A, B = M.subdiviser(F, T, len(us), len(ut)); G2 = np.tile(G, 4)
uv = B @ vt[ut]
# La peau du visage occupe la droite de l'atlas : on ne garde que cette bande (textures plus fines).
U0, U1 = .635, 1.0
uv = np.stack([(uv[:, 0] - U0) / (U1 - U0), uv[:, 1]], 1)
# Intérieur des orbites (hors bande) : replié dans un coin sombre ; haut du buste : couleur de peau du cou.
dehors = uv[:, 0] < 0; torse = dehors & (uv[:, 1] > .7)
uv[dehors & ~torse] = [.03, .04]; uv[torse] = [.93, .985]
lisse = lambda d: A @ d[us]

EXPR = 'expression/units/caucasian/'
EXPRESSIONS = {
    'paupiereG': {EXPR + 'eye-left-closure': 1}, 'paupiereD': {EXPR + 'eye-right-closure': 1},
    'bouche': {EXPR + 'mouth-open': 1},
    'levres': {EXPR + 'mouth-protusion': .6, EXPR + 'mouth-pursing': .7},
    'large': {EXPR + 'mouth-retraction': 1},
    'sourcilsBas': {EXPR + 'eyebrows-left-down': 1, EXPR + 'eyebrows-right-down': 1},
    'sourcilsHaut': {EXPR + 'eyebrows-left-up': 1, EXPR + 'eyebrows-right-up': 1, EXPR + 'eyebrows-left-inner-up': .5, EXPR + 'eyebrows-right-inner-up': .5},
    'serre': {EXPR + 'mouth-compression': 1, EXPR + 'mouth-depression': .4},
    'grimace': {EXPR + 'nose-compression': .8, EXPR + 'mouth-upward-retraction': .5},
    'plisse': {EXPR + 'eye-left-slit': 1, EXPR + 'eye-right-slit': 1},
}

def ecrire(nom, meta, blocs):
    """En-tête JSON (longueur sur 4 octets) puis les tableaux, alignés sur 4 octets."""
    o, corps = 0, b''
    meta['blocs'] = {}
    for k, a in blocs.items():
        d = a.tobytes(); d += b'\0' * (-len(d) % 4)
        meta['blocs'][k] = [str(a.dtype), o, int(a.size)]; corps += d; o += len(d)
    t = json.dumps(meta, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    with open(f'{SORTIE}/{nom}.bin', 'wb') as s: s.write(struct.pack('<I', len(t)) + t + corps)
    print(nom, 4 + len(t) + len(corps))

def bosse(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def bruit3(p, graine):
    r = np.random.default_rng(graine); T3 = r.random((32, 32, 32)).astype(np.float32)
    i = np.floor(p).astype(int); q = p - i; q = q * q * (3 - 2 * q); s = 0
    for a in (0, 1):
        for b in (0, 1):
            for e in (0, 1):
                w = (q[..., 0] if a else 1 - q[..., 0]) * (q[..., 1] if b else 1 - q[..., 1]) * (q[..., 2] if e else 1 - q[..., 2])
                s = s + w * T3[(i[..., 0] + a) & 31, (i[..., 1] + b) & 31, (i[..., 2] + e) & 31]
    return s
def fbm(p, graine, n=4): return sum(bruit3(p * 2 ** k + 9.1 * k, graine + k) * .5 ** k for k in range(n)) / sum(.5 ** k for k in range(n))

def normales(v, F):
    n = np.zeros_like(v); a = np.cross(v[F[:, 2]] - v[F[:, 0]], v[F[:, 3]] - v[F[:, 1]])
    for k in range(4): np.add.at(n, F[:, k], a)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)

def occlusion(v, n, F):
    import trimesh
    tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); m = trimesh.Trimesh(v, tri, process=False)
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    R = RayMeshIntersector(m); r = np.random.default_rng(1); s = np.zeros(len(v)); N = 96
    for _ in range(N):
        d = r.normal(size=v.shape); d /= np.linalg.norm(d, axis=1, keepdims=True); d = d + n; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
        _, idx, loc = R.intersects_id(v + n * .006, d, return_locations=True, multiple_hits=False)[0:1] + tuple(R.intersects_id(v + n * .006, d, return_locations=True, multiple_hits=False)[1:3])
        s[idx] += np.clip(1.4 - np.linalg.norm(loc - v[idx], axis=1), 0, 1)
    return 1 - np.clip(s / N, 0, 1)

ATLAS = int(os.environ.get('EPAVE_ATLAS', 0)); TW, TH = ATLAS or 1024, (ATLAS or 1024) * 2   # EPAVE_ATLAS : peau pleine taille, pour les portraits
def rasteriser(att):
    """Pose chaque triangle dans l'atlas : rend les attributs interpolés par texel et le masque."""
    import numba
    @numba.njit(cache=False)
    def go(tri_uv, tri_v, uv, att, out, m, W, H):
        for t in range(len(tri_uv)):
            a, b, c = uv[tri_uv[t, 0]], uv[tri_uv[t, 1]], uv[tri_uv[t, 2]]
            x0, y0, x1, y1, x2, y2 = a[0] * W, (1 - a[1]) * H, b[0] * W, (1 - b[1]) * H, c[0] * W, (1 - c[1]) * H
            D = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
            if abs(D) < 1e-9: continue
            for y in range(max(0, int(min(y0, y1, y2)) - 1), min(H, int(max(y0, y1, y2)) + 2)):
                for x in range(max(0, int(min(x0, x1, x2)) - 1), min(W, int(max(x0, x1, x2)) + 2)):
                    px, py = x + .5, y + .5
                    u = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / D; w = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / D; z = 1 - u - w
                    if u < -.02 or w < -.02 or z < -.02: continue
                    out[y, x] = u * att[tri_v[t, 0]] + w * att[tri_v[t, 1]] + z * att[tri_v[t, 2]]; m[y, x] = 1
    s = G2 == 0; q = [np.concatenate([X[s][:, [0, 1, 2]], X[s][:, [0, 2, 3]]]) for X in (T2, F2)]
    ok = ~(dehors[q[0]].any(1)); out = np.zeros((TH, TW, att.shape[1])); m = np.zeros((TH, TW), np.uint8)
    go(q[0][ok], q[1][ok], uv, att, out, m, TW, TH); return out, m

# --- Repères du visage sur la tête neutre : lèvres, sourcils, cheveux, barbe ----------------
def force(noms_c):
    d = sum(np.linalg.norm(M.cible(n), axis=1) for n in noms_c); return d / d.max()

def masques(v, n, levres):
    """Poids 0-1 par sommet, depuis des repères mesurés sur CE visage (yeux, bouche, oreilles)."""
    R = reperes(v)
    x, y, z = v.T; ax = np.abs(x); oy, oz, ox = R['oeil'][1], R['oeil'][2], abs(R['oeil'][0]); by, bz = R['bouche'][1], R['bouche'][2]
    E = oy - by                      # unité de hauteur : yeux -> bouche
    # Ligne des cheveux : haute au milieu, tempes dégagées, pattes devant l'oreille, nuque.
    front = oy + E * (1.02 - .55 * bosse(ax, .35 * E, 1.05 * E) - .1 * np.exp(-((ax - .55 * E) / (.2 * E)) ** 2) * -1)
    devant = z > R['oreille'][2] + .12 * E
    ligne = np.where(devant, front, oy - E * 1.05)
    cheveux = bosse(y, ligne - .05 * E, ligne + .2 * E)
    pres = np.hypot((y - R['oreille'][1]) / (.62 * E), (z - R['oreille'][2]) / (.42 * E)); cheveux *= np.where(ax > .75 * R['oreille'][0], bosse(pres, .85, 1.15), 1)
    patte = np.exp(-((z - (R['oreille'][2] + .36 * E)) / (.13 * E)) ** 2) * bosse(ax, .8 * R['oreille'][0] * .8, .9 * R['oreille'][0] * .9) * bosse(y, by - .1 * E, by + .2 * E) * (1 - bosse(y, oy + .4 * E, oy + .7 * E))
    # Barbe : mâchoire, menton, moustache ; joues dégagées ; rien sur les lèvres.
    haut = by + E * (.22 + .12 * bosse(ax, .5 * E, 1.05 * E) + .35 * bosse(ax, .9 * E, 1.2 * E)) - .28 * E * np.exp(-((ax - .5 * E) / (.13 * E)) ** 2)
    barbe = (1 - bosse(y, haut - .08 * E, haut + .1 * E)) * bosse(y, by - 1.5 * E, by - 1.05 * E) * bosse(z, R['oreille'][2] + .0 * E, R['oreille'][2] + .32 * E) * (1 - levres)
    barbe *= 1 - .75 * np.exp(-((ax / (.1 * E)) ** 2 + ((y - (by - .32 * E)) / (.06 * E)) ** 2)) - .8 * np.exp(-(((ax - .17 * E) / (.1 * E)) ** 2 + ((y - (by - .24 * E)) / (.07 * E)) ** 2))
    # Sourcils : arc épais au-dessus de l'œil, qui s'affine vers la tempe.
    t = np.clip((ax - .42 * ox) / (1.38 * ox), 0, 1); arc = R['sourcil'] + E * (.12 * np.sin(t * 2.0) - .12 * t * t)
    ep = E * (.066 - .036 * t); sourcils = (1 - bosse(np.abs(y - arc), ep * .5, ep * 1.05)) * bosse(ax, .4 * ox, .55 * ox) * (1 - bosse(ax, 1.62 * ox, 1.82 * ox)) * (z > oz - .5 * E)
    return np.clip(cheveux, 0, 1), np.clip(np.maximum(barbe, patte), 0, 1), np.clip(sourcils, 0, 1), R

IL = np.unique(f[g == noms['helper-l-eye']]); IR = np.unique(f[g == noms['helper-r-eye']])
_g = np.unique(f[(g == noms['body'])]); _om = _g[(v0[_g][:, 0] > .78) & (v0[_g][:, 1] > 6.6) & (v0[_g][:, 1] < 7.6)]
_br = force(['eyebrows/eyebrows-trans-up'])
def reperes(v, brut=[None]):
    b = brut[0]; o = b[IL]; e = (o.min(0) + o.max(0)) / 2
    lev = np.unique(f[g == noms['helper-upper-teeth']]); lo = np.unique(f[g == noms['helper-lower-teeth']])
    bz = b[lev][:, 2].max(); by = (b[lev][:, 1].min() + b[lo][:, 1].max()) / 2
    return dict(oeil=e, bouche=np.array([0, by, bz]), oreille=(b[_om].min(0) + b[_om].max(0)) / 2, sourcil=float(e[1] + .19 * (e[1] - by)))
def brut_de(P): b = M.forme(v0, P['forme']); reperes.__defaults__[0][0] = b; return b

def fabriquer(nom, commun=False):
    P = PERSONNAGES[nom]; b = brut_de(P); v = lisse(b); n = normales(v, F2)
    L = np.clip(lisse(force(['mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr'])[:, None])[:, 0] * 2.2 - .25, 0, 1)
    peau = np.zeros(len(v), bool); peau[np.unique(F2[G2 == 0])] = True
    ch, ba, so, R = masques(v, n, L); E = R['oeil'][1] - R['bouche'][1]; E_ = E
    ao = occlusion(v, n, F2[G2 < 4])
    centre = v[peau].mean(0); EY = {}
    for k, I in (('G', IL), ('D', IR)): o = b[I]; EY[k] = [*((o.min(0) + o.max(0)) / 2), float((o.max(0) - o.min(0))[0] / 2)]
    ech = 32000 / np.abs(v - centre).max()
    ecrire(nom, dict(centre=centre.tolist(), echelle=float(1 / ech), yeux=EY, unite=float(E), bouche=R['bouche'].tolist(), poils=P['poils'], iris=P['iris']),
           dict(sommets=np.round((v - centre) * ech).astype('<i2'), masques=np.round(np.stack([ch * peau, ba * peau, so * peau, ao], 1) * 255).astype('u1')))
    if commun:
        blocs = dict(uv=np.round(np.clip(uv, 0, 1) * 65535).astype('<u2'), faces=F2.astype('<u2'), facesUv=T2.astype('<u2'), genre=G2.astype('u1'))
        meta = dict(expressions={})
        for k, w in EXPRESSIONS.items():
            d = lisse(M.forme(np.zeros_like(v0), w)); i = np.where(np.linalg.norm(d, axis=1) > .002)[0]; e = np.abs(d).max() / 127
            meta['expressions'][k] = float(e); blocs['i_' + k] = i.astype('<u2'); blocs['d_' + k] = np.round(d[i] / e).astype('i1')
        ecrire('tete', meta, blocs)
    # --- Peau -----------------------------------------------------------------------------
    att, m = rasteriser(np.column_stack([v, n, L, ch, ba, so, ao])); p = att[..., :3]; x, y, z = p[..., 0], p[..., 1], p[..., 2]; ax = np.abs(x)
    lv, chv, bav, sov, aov = (att[..., k] for k in range(6, 11)); q = p / E
    oy, by, ox = R['oeil'][1], R['bouche'][1], abs(R['oeil'][0]); bz = R['bouche'][2]
    G_ = lambda cx, cy, rx, ry: np.exp(-(((ax - cx * E) / (rx * E)) ** 2 + ((y - cy) / (ry * E)) ** 2)) * (z > R['oreille'][2])
    base = np.array(P['peau'], float) / 255
    taches = fbm(q * 3, 11); fin = fbm(q * 14, 23); grain = fbm(q * 60, 31, 2)
    C = base * (1 + (taches[..., None] - .5) * .28 + (fin[..., None] - .5) * .22 + (grain[..., None] - .5) * .1)
    rouge = np.clip(G_(0, by + .5 * E, .22, .2) * 1. + G_(.62, by + .55 * E, .3, .24) * .75 + bosse(ax, 1.12 * E, 1.3 * E) * (z < R['oreille'][2] + .35 * E) * .7 + G_(0, by - .7 * E, .25, .15) * .3, 0, 1) * bosse(fbm(q * 7, 44), .25, .75) * (.4 + .9 * taches)
    C *= 1 + rouge[..., None] * np.array([.05, -.17, -.19]) * P.get('rougeur', 1)
    cerne = np.clip(G_(ox / E, oy - .2 * E, .28, .1) + .6 * G_(ox / E, oy, .34, .2), 0, 1); C *= 1 - cerne[..., None] * np.array([.3, .36, .3]) * P.get('cernes', 1)
    C *= 1 - np.clip(lv, 0, 1)[..., None] * np.array([.2, .42, .4]) * P.get('levres', 1)
    points = bosse(fbm(q * 26, 60, 2), .66, .74) * .09 + bosse(fbm(q * 9, 61, 3), .6, .75) * .1; C *= 1 - points[..., None] * np.array([.6, 1, 1.05])
    # Barbe et cheveux rasés sous la peau (les vrais poils sont posés par le jeu).
    pique = bosse(fbm(q * 95, 77, 1), .42, .62)
    poil = np.array(P['poils']['couleur'], float) / 255
    for w, k in ((bav, P['poils']['barbe']), (chv, P['poils']['crane']), (sov, .75)): w2 = np.clip(w * k, 0, 1)[..., None]; C = C * (1 - w2 * (.35 + .45 * pique[..., None])) + poil * w2 * (.35 + .45 * pique[..., None]) * .7
    # Relief : pores, rides d'expression, gerçures des lèvres.
    pores = fbm(q * 42, 5, 2); H = (pores - .5) * .5 * (1 - .6 * lv) + (fbm(q * 16, 6, 3) - .5) * .7 + (fbm(q * 5, 9, 2) - .5) * .5
    age = P.get('rides', .5); wob = (fbm(q * 5, 8, 2) - .5)
    fronte = bosse(y, oy + .42 * E, oy + .55 * E) * (1 - bosse(y, oy + .85 * E, oy + 1. * E)) * (1 - bosse(ax, .55 * E, .9 * E)) * (z > 0)
    H -= age * fronte * 1.5 * np.clip(np.cos((y / E + .05 * np.cos(ax / E * 5) + wob * .14) * 2 * np.pi / .135), .35, 1)
    lion = np.exp(-((ax - .1 * E - .03 * E * wob) / (.022 * E)) ** 2) * bosse(y, oy + .1 * E, oy + .2 * E) * (1 - bosse(y, oy + .32 * E, oy + .46 * E)) * (z > 0); H -= age * lion * 1.6
    ang = np.arctan2(y - oy, ax - ox * 1.55); ray = np.hypot(y - oy, ax - ox * 1.55) / E; pattes = bosse(ray, .1, .17) * (1 - bosse(ray, .3, .45)) * (np.abs(ang) < .95) * (ax > 1.5 * ox); H -= age * pattes * 1.1 * np.clip(np.cos(ang * 13 + wob * 5), .1, 1)
    sil = ax - (.27 * E + .3 * np.clip(by + .5 * E - y, -.2 * E, 1.2 * E)); naso = np.exp(-(sil / (.028 * E)) ** 2) * bosse(y, by - .12 * E, by + .05 * E) * (1 - bosse(y, by + .4 * E, by + .52 * E)) * (z > .4); H -= age * naso * 1.8
    poche = np.exp(-(((np.hypot((ax - ox) / 1.25, y - oy + .04 * E) - .25 * E) / (.02 * E)) ** 2)) * (y < oy - .1 * E) * (z > 0); H -= age * poche * 1.0
    H += lv * .8 * (np.sin(x / E * 95 + 4 * wob) * .4 + (fin - .5))
    # Cicatrices : traits en coordonnées du visage (x, y en unités yeux-bouche, bouche = 0, yeux = 1).
    X, Y = x / E, (y - by) / E
    for t in P.get('cicatrices', []):
        pts = np.array(t['trace'], float); d = np.full(X.shape, 9.); s_ = np.zeros(X.shape)
        bx, by_ = X + wob * .05, Y + (fin - .5) * .04
        for a, e in zip(pts[:-1], pts[1:]):
            u = np.clip(((bx - a[0]) * (e[0] - a[0]) + (by_ - a[1]) * (e[1] - a[1])) / ((e - a) @ (e - a)), 0, 1); dd = np.hypot(bx - a[0] - u * (e[0] - a[0]), by_ - a[1] - u * (e[1] - a[1])); d = np.minimum(d, dd)
        d = np.where(z > R['oreille'][2] + .2 * E, d, 9); L_ = t['largeur']; coeur = np.exp(-(d / L_) ** 2); bordure = np.exp(-((d - 1.6 * L_) / (.8 * L_)) ** 2)
        C = C * (1 - coeur[..., None] * .75) + np.array([.74, .55, .48]) * coeur[..., None] * .75 * (base.mean() / .62); C *= 1 - bordure[..., None] * np.array([.1, .26, .24]); H += bordure * .22 - coeur * .8 * t.get('creux', 1)
    # Peintures : pigment étalé au doigt, usé par la sueur.
    use = bosse(fbm(q * 9, 57, 3) * .6 + fbm(q * 34, 58, 2) * .4, .36, .56); Xb, Yb = X + wob * .10, Y + (taches - .5) * .10
    for t in P.get('peinture', []):
        k, coul = t[0], np.array(t[1], float) / 255; tr = lambda a, b, l: np.exp(-(np.abs((Xb - a[0]) * (b[1] - a[1]) - (Yb - a[1]) * (b[0] - a[0])) / np.hypot(b[0] - a[0], b[1] - a[1]) / l) ** 6) * (Yb < max(a[1], b[1])) * (Yb > min(a[1], b[1]))
        w = dict(bande=lambda: np.exp(-(np.abs(Yb - 1.02) / .24) ** 6) * (np.abs(Xb) < 1.25), ligne=lambda: np.exp(-(np.abs(Xb) / .085) ** 6) * (Yb < 2.1) * (Yb > -.9) + np.exp(-(np.abs(np.abs(Xb) - ox / E) / .06) ** 6) * (Yb < .72) * (Yb > .1), griffes=lambda: sum(tr((.18 + i * .24, 1.75 - i * .12), (.42 + i * .24, .15 + i * .05), .052) for i in range(3)), joue=lambda: sum(np.exp(-(np.abs(Yb - .62 + i * .22 - .18 * (np.abs(Xb) - .6)) / .055) ** 6) * (np.abs(Xb) > .38) * (np.abs(Xb) < 1.15) for i in range(2)))[k]()
        w = np.clip(w, 0, 1) * use * (z > R['oreille'][2] + .1 * E) * t[2]; C = C * (1 - w[..., None]) + coul * (.75 + .5 * fin[..., None]) * w[..., None]
    sale = bosse(fbm(q * 2.2, 91), .5, .72) * (.4 + .6 * bosse(fin, .4, .7)); C *= 1 - sale[..., None] * np.array([.3, .33, .36]) * P.get('crasse', .6)
    # L'occlusion assombrit et réchauffe les creux.
    o = np.clip(aov, 0, 1)[..., None]; C *= np.stack([np.clip(o[..., 0], 0, 1) ** e for e in (.8, 1.1, 1.15)], -1)
    C = np.clip(C, 0, 1); H = np.clip(.5 + H * .16, 0, 1)
    img = (C * 255).astype(np.uint8); hi = (H * 255).astype(np.uint8); trou = 1 - m
    img[trou > 0] = 0; img = np.where(m[..., None] > 0, img, 0).astype(np.uint8)
    # Déborde hors de l'île (sinon des coutures noires apparaissent).
    idx = cv2.distanceTransformWithLabels(trou, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]; lab = np.zeros(idx.max() + 1, int); ys, xs = np.where(trou == 0); lab[idx[ys, xs]] = ys * TW + xs; plein = lab[idx]
    img = img.reshape(-1, 3)[plein]; hi = hi.ravel()[plein]
    img[int(.93 * TH):, :int(.08 * TW)] = (40, 12, 10); img[:int(.04 * TH), int(.86 * TW):] = (base * 200).astype(np.uint8)
    if not ATLAS and P.get('taille', TW) != TW: t = (P['taille'], P['taille'] * 2); img = cv2.resize(img, t, interpolation=cv2.INTER_AREA); hi = cv2.resize(hi, t, interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{SORTIE}/{nom}-peau.jpg', img[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 86]); cv2.imwrite(f'{SORTIE}/{nom}-relief.jpg', hi, [cv2.IMWRITE_JPEG_QUALITY, 82])

if __name__ == '__main__':
    demande = sys.argv[1:] or list(PERSONNAGES)
    for k in demande: fabriquer(k, commun=k == 'kael')
