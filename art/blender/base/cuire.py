"""Cuit la lumière du Comptoir sur ses bâtiments : python cuire.py planche|cuire id [id...]

planche : un aperçu des trois niveaux côte à côte. cuire : assets/modeles/base/<id><n>.bin (géométrie),
.webp (couleur et lumière, AgX) et -o.webp (son ombre au sol). Le jeu n'éclaire plus rien : il pose.
"""
import kit, modeles, zlib, tempfile
from kit import *
from mathutils import Matrix
COTE = float(os.environ.get('COTE', 24)); TAILLE = int(os.environ.get('TAILLE', 1024)); ECH = int(os.environ.get('ECH', 32))
from PIL import ImageFilter
FORCES = (('fenetre', 4), ('froid', 1.5), ('braise', 3.2), ('temoin', 6), ('cuve', .95), ('feu', 30))


def scene(monde=.85):
    vider(); communs(7.); matiere('vert2', VERT, usure=.6, graine=33); matiere('verte', (.055, .15, .03), usure=0, rug=.3, rouille=.1, crasse=1.5, relief=1.4, graine=44, poussiere=.5)
    for n, f in FORCES: MATS[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = f
    sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background'].inputs; b[0].default_value = (.10, .075, .062, 1); b[1].default_value = monde
    def soleil(rot, c, e, ang): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = c; l.angle = ang; o = bpy.data.objects.new('s', l); sc.collection.objects.link(o); o.rotation_euler = [math.radians(q) for q in rot]; return l
    sc.render.engine = 'CYCLES'; sc.cycles.max_bounces = 2; sc.view_settings.exposure = .4; sc.cycles.samples = ECH; sc.cycles.use_adaptive_sampling = True
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    return soleil((58, 0, -62), (1, .74, .52), 4.25, .02), soleil((-66, 0, 28), (.45, .7, .85), 2., .1)


def fondre(objs):
    bpy.ops.object.select_all(action='DESELECT')
    c = []
    for o in objs: q = bpy.data.objects.new('c', o.data.copy()); bpy.context.collection.objects.link(q); q.select_set(True); c.append(q)
    bpy.context.view_layer.objects.active = c[0]
    if len(c) > 1: bpy.ops.object.join()
    return bpy.context.view_layer.objects.active


def visibles(o, tour):
    """ôte ce que la caméra du jeu ne voit jamais : dessous, arrière"""
    vues = [Vector((math.sin(a), -math.cos(a), math.tan(e))).normalized() for a in ((-.62, 0, .62) if not tour else [i * math.pi / 4 for i in range(8)]) for e in (.2, .75)]
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(f.normal.dot(v) for v in vues) < .02], context='FACES'); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()


def ecrire(o, chemin):
    me = o.data; me.calc_loop_triangles(); uv = me.uv_layers.active.data; cles = {}; V = []; I = []
    for t in me.loop_triangles:
        for l, v in zip(t.loops, t.vertices):
            k = (v, round(uv[l].uv[0] * 65535), round(uv[l].uv[1] * 65535)); i = cles.get(k)
            if i is None: i = cles[k] = len(V); c = me.vertices[v].co / K; V.append((c.x, c.z, -c.y, k[1], k[2]))
            I.append(i)
    V = np.array(V, np.float64); p = V[:, :3]; mn, mx = p.min(0), p.max(0); q = np.round((p - mn) / (mx - mn) * 65535).astype('<u2'); u = np.clip(V[:, 3:], 0, 65535).astype('<u2')
    with open(chemin, 'wb') as f:
        f.write(np.array([len(V), len(I)], '<u4').tobytes()); f.write(np.concatenate([mn, mx - mn]).astype('<f4').tobytes()); f.write(np.concatenate([q, np.zeros((len(q), 1), '<u2')], 1).astype('<u2').tobytes()); f.write(u.tobytes()); f.write(np.array(I, '<u4' if len(V) > 65535 else '<u2').tobytes())
    return len(V), len(I) // 3


def image(im, chemin, q=88, taille=None):
    t = tempfile.mktemp('.png'); im.save_render(t); a = Image.open(t).convert('RGB'); os.remove(t)
    if taille: a = a.resize((taille, taille), Image.LANCZOS)
    a.save(chemin, quality=q, method=6)


def cuisson(obj, res, nom, genre='COMBINED', spp=None):
    """genre COULEUR : la matière seule ; COMBINED : la lumière reçue"""
    im = bpy.data.images.new(nom, res, res, alpha=False, float_buffer=True); mats = {s.material for s in obj.material_slots if s.material}; nds = []; sc = bpy.context.scene; sc.cycles.samples = spp or ECH; L = lambda m, x, y: m.node_tree.links.new(x, y)
    for m in mats:
        nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = im; m.node_tree.nodes.active = nd; nds.append((m, nd)); q = F.m_sorties.get(m.name) if genre == 'COULEUR' and m.get('cuire') else None
        if q: L(m, q['couleur'], q['em'].inputs[0]); L(m, q['em'].outputs[0], q['out'].inputs[0])
    bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); bpy.context.view_layer.objects.active = obj; sc.render.bake.margin = 6
    bpy.ops.object.bake(type='EMIT' if genre == 'COULEUR' else 'COMBINED')
    for m, nd in nds:
        m.node_tree.nodes.remove(nd); q = F.m_sorties.get(m.name) if genre == 'COULEUR' and m.get('cuire') else None
        if q: L(m, q['bs'], q['out'].inputs[0])
    return im


def simplifier(o, im):
    """toutes les matières deviennent une seule, qui lit la couleur cuite : la lumière se calcule vite"""
    f = bpy.data.materials.new('cuit'); f.use_nodes = True; nt = f.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; b = nt.nodes['Principled BSDF']; nt.links.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .62; b.inputs['Specular IOR Level'].default_value = .3
    for s in o.material_slots:
        if s.material and s.material.get('cuire'): s.material = f


def cuire_un(nom, fn, tour):
    import time; t0 = time.time(); scene(); R.seed(zlib.crc32(nom.encode()) % 9999); parties = fn(); total = 0
    [setattr(p, 'hide_render', True) for p in parties]; [p.hide_set(True) for p in parties]
    for n in range(1, len(parties) + 1):
        for p in parties: p.hide_set(False)
        o = fondre(parties[:n]); [p.hide_set(True) for p in parties]; visibles(o, tour)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name='uv'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.001, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.001, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
        # le sol sous le bâtiment, pour la lumière renvoyée et pour son ombre
        g = None
        if not tour:
            bm = bmesh.new(); s = COTE / 2 * K; f = bm.faces.new([bm.verts.new((a * s, b * s, .1 * K)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); uvl = bm.loops.layers.uv.new('uv'); [setattr(l[uvl], 'uv', c) for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1)))]; me = bpy.data.meshes.new('sol'); bm.to_mesh(me); g = bpy.data.objects.new('sol', me); bpy.context.collection.objects.link(g); m = bpy.data.materials.new('sol'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.098, .062, .045, 1); b.inputs['Roughness'].default_value = 1; me.materials.append(m)
        base = os.path.join(SORTIE, nom + (str(n) if len(parties) > 1 else '')); im = cuisson(o, TAILLE, 'c', 'COULEUR', 3); simplifier(o, im); im = cuisson(o, TAILLE, 'l'); image(im, base + '.webp'); nv, nt = ecrire(o, base + '.bin'); total += os.path.getsize(base + '.bin') + os.path.getsize(base + '.webp')
        if g:
            im = cuisson(g, 192, 'o'); a = np.empty(192 * 192 * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(192, 192, 4)[::-1, :, :3].mean(-1); nu = np.median(np.concatenate([a[:4].ravel(), a[-4:].ravel()])); r = np.clip(a / max(nu, 1e-6), 0, 1); yy, xx = np.mgrid[0:192, 0:192]; bord = np.clip((1 - np.maximum(abs(xx - 95.5), abs(yy - 95.5)) / 96) * 5, 0, 1); r = 1 - (1 - r) * bord
            Image.fromarray((r ** .6 * 255).astype('uint8')).convert('RGB').filter(ImageFilter.GaussianBlur(.8)).save(base + '-o.webp', quality=80); bpy.data.objects.remove(g)
        bpy.data.objects.remove(o); print(f'{nom} {n}: {nv} sommets, {nt} triangles, {time.time() - t0:.0f} s', flush=True)
    print(f'{nom}: {total / 1e6:.2f} Mo', flush=True)


def planche(noms):
    scene(); X = 0; sc = bpy.context.scene
    for j, nom in enumerate(noms):
        R.seed(zlib.crc32(nom.encode()) % 9999); ps = (modeles.BATIMENTS.get(nom) or modeles.OBJETS[nom])()
        for n in range(1, len(ps) + 1):
            for p in ps[:n]: q = bpy.data.objects.new('p', p.data); bpy.context.collection.objects.link(q); q.location = ((n - 2) * 19 * K, -j * 26 * K, 0)
        for p in ps: p.location = (0, 0, -900)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, size=200 * K); F._obj(bm, 'beton', 0); o = partie('sol')
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; cy = -(len(noms) - 1) * 13; co.location = (-14 * K, (cy - 140) * K, 84 * K); d = Vector((0, cy * K, 3 * K)) - co.location; co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); c.type = 'ORTHO'; c.ortho_scale = 62 * K; c.clip_end = 900
    r = sc.render; r.resolution_x = 1100; r.resolution_y = int(1100 / 62 * (13 * len(noms) + 12)); sc.cycles.samples = 8; sc.cycles.use_denoising = True; r.filepath = os.path.join(os.environ['PLANCHES'], '-'.join(noms) + '.png'); bpy.ops.render.render(write_still=True); print('ok', noms, flush=True)


if __name__ == '__main__':
    from PIL import ImageFilter
    if sys.argv[1] == 'planche': planche(sys.argv[2:])
    else:
        os.makedirs(SORTIE, exist_ok=True)
        for q in sys.argv[2:]: cuire_un(q, modeles.BATIMENTS.get(q) or modeles.OBJETS[q], q not in modeles.BATIMENTS and q != 'grue')
