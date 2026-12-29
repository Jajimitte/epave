"""Corps sculptés : des muscles et des plis faits de volumes fondus, pas de boîtes assemblées.

masse([...]) : capsules fondues en une seule peau (remaillage), creusée de tendons ou de plis, allégée.
plaque(...)  : plaque d'armure épaisse, galbée, posée sur un corps. Avant vers -Y, Z en haut, mètres.
"""
from fonderie import *
import fonderie as F
from mathutils import Matrix, noise as NZ
L_ = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))


DENS = float(os.environ.get('DENS', 1))                       # finesse des maillages

def masse(caps, mat, grain=.012, tris=2400, plis=0., axe=None, tendons=0., creux=0., graine=0., lisse=50, sym=False):
    """caps : [(a, b, ra, rb)] ; plis : plis de toile en travers de l'axe ; tendons : fibres le long"""
    if sym: caps = caps + [((-a[0],) + tuple(a[1:]), (-b[0],) + tuple(b[1:]), ra, rb) for a, b, ra, rb in caps]
    bm = bmesh.new()
    for a, b, ra, rb in caps:
        t = bmesh.new(); pts = []
        for c, r in ((a, ra), (b, rb)):
            for i in range(9):
                th = math.pi * i / 8
                for j in range(14): ph = math.tau * j / 14; pts.append((c[0] + r * math.sin(th) * math.cos(ph), c[1] + r * math.sin(th) * math.sin(ph), c[2] + r * math.cos(th)))
        vs = [t.verts.new(p) for p in pts]; h = bmesh.ops.convex_hull(t, input=vs); bmesh.ops.delete(t, geom=list({v for v in h['geom_interior'] + h['geom_unused'] if isinstance(v, bmesh.types.BMVert)}), context='VERTS')
        me = bpy.data.meshes.new('t'); t.to_mesh(me); t.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = grain; s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 5
    m2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = m2
    if plis or tendons or creux:
        ax = Vector(axe or (0, 0, 1)).normalized(); n = [v.vector.copy() for v in m2.vertex_normals]; g = Vector((graine, graine * .37, -graine))
        for v in m2.vertices:
            p = v.co; q = p - ax * p.dot(ax); e = 0.
            if plis: u = p.dot(ax) * 26 + NZ.noise(p * 9 + g) * 2.4; e += plis * (abs(math.sin(u)) ** .6 - .6) * (.4 + .6 * L_(-.2, .4, NZ.noise(p * 5 + g)))
            if tendons: a = NZ.noise(q * 34 + ax * p.dot(ax) * 3 + g); e += tendons * (1 - abs(a) * 3.2)
            if creux: e -= creux * L_(.12, .42, NZ.noise(p * 14 + g))
            v.co = p + n[v.index] * e
    k = len(m2.polygons) * 2
    tris *= DENS
    if k > tris: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / k; m3 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = m3
    bm = bmesh.new(); bm.from_mesh(o.data); bpy.data.objects.remove(o); return F._obj(bm, mat, 0, lisse=lisse)


def plaque(profil, larg, mat, ep=.018, galbe=.35, M=None, pan=.005, n=5, coupe=None):
    """profil : [(y, z)] le long de la plaque ; larg : largeur en chaque point ; galbe : creux sur les côtés"""
    bm = bmesh.new(); G = []
    for k, (y, z) in enumerate(profil):
        a = profil[max(0, k - 1)]; b = profil[min(len(profil) - 1, k + 1)]; t = Vector((0, b[0] - a[0], b[1] - a[1])).normalized(); nn = Vector((0, t.z, -t.y)); w = larg[k] / 2; L = []
        for i in range(n):
            u = -1 + 2 * i / (n - 1); r = galbe * w * u * u; L.append([Vector((u * w, y, z)) - nn * (r - d) for d in (0, ep)])
        G.append(L)
    V = [[[bm.verts.new(p) for p in c] for c in L] for L in G]; P, N = len(G), n; f = lambda *q: bm.faces.new(q)
    for k in range(P - 1):
        for i in range(N - 1): f(V[k][i][1], V[k][i + 1][1], V[k + 1][i + 1][1], V[k + 1][i][1]); f(V[k][i][0], V[k + 1][i][0], V[k + 1][i + 1][0], V[k][i + 1][0])
        f(V[k][0][0], V[k][0][1], V[k + 1][0][1], V[k + 1][0][0]); f(V[k][-1][0], V[k + 1][-1][0], V[k + 1][-1][1], V[k][-1][1])
    for i in range(N - 1): f(V[0][i][0], V[0][i + 1][0], V[0][i + 1][1], V[0][i][1]); f(V[-1][i][0], V[-1][i][1], V[-1][i + 1][1], V[-1][i + 1][0])
    o = F._obj(bm, mat, pan, lisse=38)
    if M: o.data.transform(M)
    return o


def griffe(P, r, mat, plat=.55, n=7):
    """crochet courbe, effilé, section en losange : P points de contrôle"""
    V = [Vector(p) for p in P]; pts = []
    for i in range(n + 1):
        t = i / n * (len(V) - 1); k = min(int(t), len(V) - 2); u = t - k; a = V[max(0, k - 1)]; b, c = V[k], V[k + 1]; d = V[min(len(V) - 1, k + 2)]
        pts.append(.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    bm = bmesh.new(); an = []
    ref = (V[-1] - V[0]).cross(V[1] - V[0]); ref = ref.normalized() if ref.length > 1e-6 else Vector((1, 0, 0))
    for i, p in enumerate(pts):
        t = (pts[min(n, i + 1)] - pts[max(0, i - 1)]).normalized(); s = ref; h = t.cross(s).normalized(); q = r * (1 - i / n) ** .75
        an.append([bm.verts.new(p + s * q * plat * c + h * q * d) for c, d in ((0, 1), (.8, .45), (1, -.1), (.55, -.75), (0, -1), (-.55, -.75), (-1, -.1), (-.8, .45))] if i < n else [bm.verts.new(p)])
    for A, B in zip(an, an[1:]):
        for i in range(8):
            j = (i + 1) % 8; bm.faces.new((A[i], A[j], B[j], B[i]) if len(B) == 8 else (A[i], A[j], B[0]))
    bm.faces.new(an[0][::-1]); return F._obj(bm, mat, 0, lisse=34)


T4 = lambda x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1: Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Scale(s, 4)


def regarder(groupes, chemin, H=1.9, larg=int(os.environ.get("LARG", 1500)), spp=20, vues=tuple(int(v) for v in os.environ.get('VUES', '-28,35,150').split(',')), sombre=1.):
    """aperçu : chaque groupe [(objet, matrice)...] sous plusieurs angles, lumière de coursive"""
    sc = bpy.context.scene; n = len(groupes) * len(vues); k = 0
    for g in groupes:
        for a in vues:
            for o, M in g: q = bpy.data.objects.new('v', o.data); bpy.context.collection.objects.link(q); q.matrix_world = Matrix.Translation((k * H * .82, 0, 0)) @ Matrix.Rotation(math.radians(a), 4, 'Z') @ M
            k += 1
        for o, _ in g: o.location = (0, 0, -90)
    X = (n - 1) * H * .41
    for loc, e, c, t in (((X - 2, -4.5, 4), 330, (1, .84, .66), 1.6), ((X + 3, 3, 3.4), 420, (1, .32, .14), 2.), ((X - 4, 3, 1.6), 120, (.5, .7, .9), 2.)):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e * sombre * max(1, n / 3); l.color = c; l.size = t; l.shape = 'RECTANGLE'; l.size_y = 1.5; l.size = n * 1.2; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((X, 0, H * .5)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bm = bmesh.new(); bmesh.ops.create_grid(bm, size=30); F._obj(bm, 'acier', 0)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.03, .025, .022, 1)
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; c.type = 'ORTHO'; c.ortho_scale = n * H * .82; co.location = (X, -9, H * .5 + .9); co.rotation_euler = (Vector((X, 0, H * .5)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    r = sc.render; r.engine = 'CYCLES'; r.resolution_x = larg; r.resolution_y = int(larg / (n * .82) * 1.08); sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .5; r.filepath = chemin; bpy.ops.render.render(write_still=True)
