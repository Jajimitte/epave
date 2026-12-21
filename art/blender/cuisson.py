"""Construit, allège, cuit et exporte une créature en .glb (B4).

    python3 cuisson.py rejeton      (ou carcasse, sentinelle)

Même méthode que Kael (B2) :
 1. construction haute définition avec matières procédurales (module de la créature) ;
 2. allègement de chaque pièce (DISSOLVE puis COLLAPSE, budget par pièce) ;
 3. dépliage UV de toutes les pièces dans un seul atlas (Smart UV Project) ;
 4. cuisson haute -> basse définition, pièce par pièce, dans des textures partagées :
    couleur (sRGB), rugosité + métal (texture glTF metallicRoughness : G = rugosité,
    B = métal) et émissif ; chaque canal passe par la sortie Émission pour une cuisson
    exacte et rapide ;
 5. hiérarchie (parents) puis export glTF binaire, textures en JPEG.
L'origine de chaque pièce est son point d'articulation.
Variables : RES (taille des textures, 1024), SPP (échantillons, 8), OUT (dossier de sortie).
"""
import sys, os, time, json, math, importlib
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy, numpy as np
import kit

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.environ.get('OUT', os.path.join(ROOT, 'assets', 'modeles'))
WORK = os.environ.get('WORK', '/tmp/epave_b4')
RES = int(os.environ.get('RES', '1024'))
SPP = int(os.environ.get('SPP', '8'))
# les coutures UV dédoublent des sommets : le .glb en compte ~1,8 fois plus que Blender
ECHELLE = float(os.environ.get('ECHELLE', '.74'))


def lowpoly(hi, budget, angle=180):
    lo = hi.copy(); lo.data = hi.data.copy(); lo.name = hi.name + '_lo'
    bpy.context.collection.objects.link(lo)
    kit._ctx_select([lo])
    d = lo.modifiers.new('dis', 'DECIMATE'); d.decimate_type = 'DISSOLVE'
    d.angle_limit = math.radians(2); d.delimit = {'MATERIAL'}
    kit.apply_mods(lo)
    n1 = len(lo.data.vertices)
    if n1 > budget:
        d = lo.modifiers.new('col', 'DECIMATE'); d.decimate_type = 'COLLAPSE'
        d.ratio = budget / n1; d.use_collapse_triangulate = True
        kit.apply_mods(lo)
    kit.smooth(lo, angle)
    return lo


def img(name, color=True):
    im = bpy.data.images.new(name, RES, RES, alpha=False, float_buffer=False)
    im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    return im


def route(mat, channel):
    """branche le canal voulu du Principled sur sa sortie Émission (force 1)"""
    nt = mat.node_tree; b = nt.nodes['Principled BSDF']
    if not hasattr(mat, '_emit_src'):
        pass
    src = {'base': 'Base Color', 'rough': 'Roughness', 'metal': 'Metallic'}.get(channel)
    ec = b.inputs['Emission Color']
    b.inputs['Emission Strength'].default_value = 1.0
    if src is None: return
    for l in list(ec.links): nt.links.remove(l)
    s = b.inputs[src]
    if s.is_linked:
        nt.links.new(s.links[0].from_socket, ec)
    else:
        v = s.default_value
        ec.default_value = tuple(v) if channel == 'base' else (v, v, v, 1)


def bake_all(pairs, mats):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP
    sc.cycles.use_denoising = False
    sc.render.bake.margin = 6; sc.render.bake.use_clear = False
    ims = {'emit': img('emit'), 'base': img('base'), 'rough': img('rough', False), 'metal': img('metal', False)}
    ims['rough'].generated_color = (.6, .6, .6, 1)
    nodes = {}
    for m in mats:
        nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nodes[m.name] = nd
    for ch in ('emit', 'base', 'rough', 'metal'):
        t = time.time()
        for m in mats:
            route(m, ch)
            nodes[m.name].image = ims[ch]; m.node_tree.nodes.active = nodes[m.name]
        for hi, lo in pairs:
            bpy.ops.object.select_all(action='DESELECT')
            hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
            bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=.03, max_ray_distance=.08)
        print('  cuisson', ch, '%.0fs' % (time.time() - t), flush=True)
    return ims


def final_material(nom, ims, lows):
    os.makedirs(os.path.join(WORK, 'tex'), exist_ok=True)
    W = RES * RES
    r = np.empty(W * 4, np.float32); ims['rough'].pixels.foreach_get(r)
    mt = np.empty(W * 4, np.float32); ims['metal'].pixels.foreach_get(mt)
    orm = np.ones(W * 4, np.float32)
    orm[1::4] = r[0::4]; orm[2::4] = mt[0::4]
    im_orm = img(nom + '_orm', False); im_orm.pixels.foreach_set(orm)
    ims['base'].name = nom + '_couleur'; ims['emit'].name = nom + '_emissif'
    out = {'couleur': ims['base'], 'orm': im_orm, 'emissif': ims['emit']}
    for k, im in out.items():
        im.filepath_raw = os.path.join(WORK, 'tex', '%s_%s.png' % (nom, k)); im.file_format = 'PNG'; im.save()
        im.pack()
    m = bpy.data.materials.new(nom); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    def tex(im):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; return n
    nt.links.new(tex(out['couleur']).outputs['Color'], b.inputs['Base Color'])
    sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tex(im_orm).outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], b.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], b.inputs['Metallic'])
    nt.links.new(tex(out['emissif']).outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1.0
    for lo in lows:
        lo.data.materials.clear(); lo.data.materials.append(m)
    return m


def glb_vertices(path):
    """compte les sommets réellement présents dans le .glb (accesseurs POSITION)"""
    import struct
    with open(path, 'rb') as f:
        data = f.read()
    ln = struct.unpack('<I', data[12:16])[0]
    js = json.loads(data[20:20 + ln])
    tot = 0; tris = 0
    for me in js['meshes']:
        for pr in me['primitives']:
            tot += js['accessors'][pr['attributes']['POSITION']]['count']
            if 'indices' in pr: tris += js['accessors'][pr['indices']]['count'] // 3
    return tot, tris, [n.get('name') for n in js['nodes']]


def main(nom):
    t0 = time.time()
    mod = importlib.import_module(nom)
    parts, parents = mod.build()
    bpy.context.view_layer.update()
    hi_stats = {k: len(o.data.vertices) for k, o in parts.items()}
    print(nom, 'haute déf', sum(hi_stats.values()), 'sommets, %.1fs' % (time.time() - t0), flush=True)
    os.makedirs(WORK, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, nom + '_haut.blend'))
    pairs = []
    for k, hi in parts.items():
        pairs.append((hi, lowpoly(hi, int(mod.BUD.get(k, 600) * getattr(mod, 'ECHELLE', ECHELLE)), getattr(mod, 'ANGLE', 180))))
    lows = [lo for _, lo in pairs]
    # atlas UV commun
    kit._ctx_select(lows)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=.004, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=.004, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    mats = [m for m in kit.MATS.values()]
    ims = bake_all(pairs, mats)
    final_material(nom, ims, lows)
    # ne garder que la basse définition, renommée, avec sa hiérarchie
    for hi, lo in pairs:
        n = hi.name; bpy.data.objects.remove(hi, do_unlink=True)
        lo.name = n; lo.data.name = n
    O = bpy.data.objects
    for c, p in parents:
        kit_parent(O[c], O[p])
    bpy.context.view_layer.update()
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, nom + '.glb')
    kit._ctx_select([O[k] for k in parts])
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_image_format='JPEG', export_jpeg_quality=88, export_materials='EXPORT',
                              export_cameras=False, export_lights=False, export_apply=False)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, nom + '_bas.blend'))
    v, tr, nodes = glb_vertices(path)
    st = {'nom': nom, 'sommets_haute_def': sum(hi_stats.values()),
          'sommets_blender': sum(len(O[k].data.vertices) for k in parts),
          'sommets_glb': v, 'triangles_glb': tr, 'octets_glb': os.path.getsize(path), 'texture_px': RES,
          'pieces': {k: len(O[k].data.vertices) for k in parts}, 'duree_s': round(time.time() - t0)}
    json.dump(st, open(os.path.join(WORK, nom + '_stats.json'), 'w'), indent=1, ensure_ascii=False)
    print(json.dumps({k: v for k, v in st.items() if k != 'pieces'}, ensure_ascii=False), flush=True)


def kit_parent(c, p):
    m = c.matrix_world.copy(); c.parent = p; c.matrix_world = m


if __name__ == '__main__':
    main(sys.argv[1])
