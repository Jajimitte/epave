"""La roche du Comptoir : une vraie roche cassée, et des fondations propres.

L'ancien relief était une grille vue de dessus : dans la falaise elle s'étirait et coulait comme de
la pâte. Ici le volume est d'abord refait en petites mailles égales (remaillage), puis chaque point est
poussé le long de sa normale : grands pans francs, blocs, éclats, bancs de roche. La plaine reste nette.
"""
from cuire import *
import concepts as CO, essai
from concepts import _fb, lisse
from mathutils import noise as NZ
MAILLE = float(os.environ.get('MAILLE', .34))            # côté d'une maille, en mètres


def pans(p, ech, graine):
    """distance à un plan incliné propre à chaque bloc : des faces planes, des arêtes vives"""
    q = p * ech + Vector((graine, graine * .7, -graine)); d, pts = NZ.voronoi(q); h = NZ.cell_vector(pts[0] * 9.7 + Vector((graine, 0, 0))) - Vector((.5, .5, .5))
    return h.x * .8 + (q - pts[0]).dot(h) * 1.5, d[1] - d[0]


def volume():
    """l'enveloppe : le sol de roche.py dessus, un ventre anguleux dessous"""
    bm = bmesh.new(); N, Q = 260, 130; V = []
    for j in range(Q + 1):
        t = j / Q; L = []
        for i in range(N):
            a = 2 * math.pi * i / N; ca, sa = math.cos(a), math.sin(a); bord = 1 + .13 * _fb(ca * 1.5, sa * 1.5, 0) + .06 * _fb(ca * 5, sa * 5, 4)
            if t < .7: q = t / .7; x, y = ca * q * 62 * bord, 6 + sa * q * 47 * bord; z = CO.sol(x, y)
            else:
                q = (t - .7) / .3; k = max(0, math.cos(q * math.pi / 2)) ** .75 * bord * (1 + .14 * _fb(ca * 2.4, sa * 2.4, q * 3) * math.sin(q * math.pi)); x, y = ca * k * 62, 6 + sa * k * 47; z = CO.sol(ca * 62 * bord, 6 + sa * 47 * bord) * (1 - q) ** 4 - q * 44 - 5 * abs(_fb(ca * 3, sa * 3, q * 2)) * math.sin(q * math.pi)
            L.append(bm.verts.new((x * K, y * K, z * K)))
        V.append(L)
    for j in range(Q):
        for i in range(N): bm.faces.new((V[j][i], V[j][(i + 1) % N], V[j + 1][(i + 1) % N], V[j + 1][i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new('v'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('v', me); bpy.context.collection.objects.link(o); return o


def asteroide(maille=None):
    matiere('roche', (.112, .092, .079), usure=.12, rug=.93, rouille=.12, crasse=1.3, relief=3.4, fond=(.20, .165, .135), nu_metal=0, appret=(.085, .068, .056), graine=80, poussiere=.34)
    matiere('roche2', (.066, .064, .066), usure=.2, rug=.86, rouille=.10, crasse=1.3, relief=3.4, fond=(.13, .125, .12), nu_metal=0, appret=(.05, .048, .047), graine=140, poussiere=.2)
    P = CO.PLOTS; tx = np.array([p[0] for p in P]); ty = np.array([p[1] for p in P])
    o = volume(); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = (maille or MAILLE) * K; r.use_smooth_shade = True
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    n = len(me.vertices); lire = lambda: (lambda c: (me.vertices.foreach_get('co', c), c.reshape(-1, 3) / K)[1])(np.empty(n * 3))
    co = lire(); no = np.array([v.vector[:] for v in me.vertex_normals]); prox = np.sqrt((co[:, 0, None] - tx) ** 2 + (co[:, 1, None] - ty) ** 2).min(1); f = np.zeros(n); S = np.ones(n)
    for i in range(n):
        x, y, z = co[i]; nz = no[i][2]
        if z > -1.5 and nz > -.2: S[i] = lisse(8.5, 14, prox[i])
        f[i] = (max(lisse(.95, .75, nz), lisse(5, 9, z)) if z > -1.5 else 1.) * S[i]
    # la paroi est d'abord lissée (ses anciennes marches faisaient des bourrelets), puis cassée
    ar = np.empty(len(me.edges) * 2, np.int64); me.edges.foreach_get('vertices', ar); ar = ar.reshape(-1, 2); w = f[:, None] * .75; deg = np.bincount(ar.ravel(), minlength=n)[:, None]
    def moyenne(c): return np.stack([np.bincount(ar[:, 0], c[ar[:, 1], k], n) + np.bincount(ar[:, 1], c[ar[:, 0], k], n) for k in range(3)], 1) / np.maximum(deg, 1)
    for _ in range(int(60 * (.34 / (maille or MAILLE)) ** 2)): co += (moyenne(co) - co) * w
    me.vertices.foreach_set('co', (co * K).ravel()); me.update(); no = np.array([v.vector[:] for v in me.vertex_normals])
    for _ in range(40): no = moyenne(no)
    no /= np.linalg.norm(no, axis=1)[:, None] + 1e-9; A = Matrix.Rotation(math.radians(14), 3, 'Y')
    gris = np.zeros(n); E = np.zeros(n)
    for i in range(n):
        x, y, z = co[i]; q = Vector(co[i]); k = f[i]; e = 0.
        if z < 7 and y < 6 and abs(x) < 24: k *= .3 if z > -1.5 else 1      # le talus du milieu reste sobre
        if k > .01:
            p2 = A @ Vector((x, y, z * .62)); gris[i] = k > .4 and NZ.cell(p2 * .15 + Vector((17, 11.9, -17))) + .9 * _fb(x * .05, z * .09, 77) > .5; g1, b1 = pans(p2, .062, 3.); g2, b2 = pans(p2, .15, 17.); g3, b3 = pans(p2, .38, 31.)
            k *= .45 + .55 * lisse(8, 13, abs(x - 1.5)) if y < 30 and z > -1 else 1; e = k * (FORCE[0] * g1 + FORCE[1] * g2 + FORCE[2] * g3 - FORCE[3] * lisse(.045, 0, b1) - .22 * lisse(.05, 0, b2))
        E[i] = e
    M = moyenne(E[:, None].repeat(3, 1))[:, 0]; t = np.clip((np.abs(E - M) - .22) / .3, 0, 1); E += (M - E) * t * .6      # une grande marche ne fait pas un peigne
    for i in range(n):
        q = Vector(co[i]); k = f[i]; g4, b4 = pans(q, 1.05, 47.); g5, b5 = pans(q, .26, 61.)
        co[i] += no[i] * (E[i] + (.13 + .25 * k) * g4 * (.25 + .75 * S[i]) - (1 - k) * S[i] * .2 * lisse(.04, 0, b5))
    me.vertices.foreach_set('co', (co * K).ravel()); me.update(); bm = bmesh.new(); bm.from_mesh(me); F._obj(bm, 'roche', 0, lisse=15); o = [q for q in bpy.context.collection.objects if q.type == 'MESH'][-1]; o.data.materials.append(MATS['roche2']); print('roche :', n, 'sommets', flush=True)
    for p in o.data.polygons: p.material_index = int(gris[p.vertices[0]] + gris[p.vertices[1]] + gris[p.vertices[2]] >= 2)
    k = 0                                                    # éboulis au pied des parois, jamais semés au hasard sur la plaine
    while k < 260:
        x, y = R.uniform(-56, 56), R.uniform(-34, 34); z = CO.sol(x, y); k += .02
        if min(math.hypot(x - a, y - c) for a, c in P) < 9 or abs(x - 1.5) < 5 and y < 24 or CO.sol(x, y + 5) - z < 3: continue
        s = R.uniform(.25, 1) ** 2 * 1.6; H([(x + R.gauss(0, s), y + R.gauss(0, s), z + R.uniform(-.8, 1) * s * .8) for _ in range(9)], 'roche', .04); k += .98
    for _ in range(700):                                     # gravier
        x, y = R.uniform(-58, 58), R.uniform(-36, 20); z = CO.sol(x, y)
        if min(math.hypot(x - a, y - c) for a, c in P) < 8 or abs(x - 1.5) < 3.4: continue
        s = R.uniform(.1, .34); H([(x + R.gauss(0, s), y + R.gauss(0, s), z + R.uniform(-.5, 1) * s) for _ in range(7)], 'roche2' if R.random() < .4 else 'roche', 0)
    if not maille: piste()
    return [partie('roche')]


def piste():
    """la voie de tôles qui mène à la porte"""
    y = -36.
    while y < 15:
        l = 2.5; z0, z1 = CO.sol(1.5, y), CO.sol(1.5, y + l); dz = max(-1.2, min(1.2, z1 - z0)); rx = math.degrees(math.atan2(dz, l)); z = (z0 + z1) / 2 + .06
        B(1.5, y + l / 2, z, 4.2, l - .12, .22, R.choice(('ardoise', 'ardoise', 'beton', 'acier')), .05, rx=rx, rz=R.uniform(-.8, .8))
        for s in (-1, 1): B(1.5 + s * 2.25, y + l / 2, z - .02, .26, l - .05, .36, 'sombre', .04, rx=rx)
        if int(y / l) % 3 == 0: B(1.5, y + l / 2, z + .2, .22, 1.3, .04, 'ocre', 0, rx=rx)
        y += l


FORCE = [float(q) for q in os.environ.get('FORCE', '2.6,2.9,1.9,.35').split(',')]


def terrain():
    """terrain libre : une dalle propre, quatre bornes allumées aux coins, prête à bâtir"""
    essai.vider(); R.seed(21); essai.communs(60.)
    for i in range(4):
        for j in range(3): x, y = -4.65 + i * 3.1, -3.4 + j * 3.4; B(x, y, -1.2, 2.96, 3.26, 1.2 + R.uniform(-.03, .03), 'beton', .09)
    for s in (-1, 1): B(0, s * 5.35, -1.2, 12.9, .5, 1.42, 'sombre', .08); B(s * 6.45, 0, -1.2, .5, 11.2, 1.42, 'sombre', .08)
    for x in (-6.45, 6.45):
        for y in (-5.35, 5.35):
            B(x, y, -1, 1.1, 1.1, 1.75, 'ardoise', .16); B(x, y, .75, .5, .5, .34, 'acier', .06); B(x, y, 1.06, .34, .34, .14, 'fenetre', 0)
            sx, sy = -1 if x > 0 else 1, -1 if y > 0 else 1; B(x + sx * 1.75, y + sy * .62, .0, 1.9, .28, .05, 'ocre', 0); B(x + sx * .72, y + sy * 1.5, .0, .28, 1.5, .05, 'ocre', 0)
    B(0, 0, -.2, 1.5, 1.5, .26, 'acier', .08); B(0, 0, .04, 1., 1., .08, 'sombre', .05)
    essai.cuire('terrain', [partie('n1')], RES, SPP, SORTIE)


CO.asteroide = asteroide; essai.terrain = terrain
