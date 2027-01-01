"""Portraits des armes pour l'atelier, à partir des modèles déjà cuits : python3 armes_portraits.py [dossier]
   ->  assets/armes/*.webp (fond transparent, la main retirée)."""
import sys, os, math, bpy
from mathutils import Vector
from PIL import Image
ICI = os.path.dirname(os.path.abspath(__file__)); DECOR = os.path.join(ICI, '../../../assets/modeles/decor'); SORTIE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ICI, '../../../assets/armes')); os.makedirs(SORTIE, exist_ok=True)
ECH = .95 / 6 / .95

for nom, f in (('pistolet', 'arme'), ('cloueur', 'arme_cloueur'), ('decoupeuse', 'arme_decoupeuse'), ('lancearc', 'arme_lancearc')):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(DECOR, f + '.glb'))
    O = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in O:
        o.data.transform(o.matrix_world); o.matrix_world.identity(); M = o.data
        # la main et l'avant-bras s'en vont : tout ce qui est sous la poignée et derrière (repère de la cuisson, échelle 6)
        import bmesh
        bm = bmesh.new(); bm.from_mesh(M); bm.verts.ensure_lookup_table(); vus = set(); oter = []
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        for v in bm.verts:
            if v in vus: continue
            pile, ile = [v], []; vus.add(v)
            while pile:
                q = pile.pop(); ile.append(q)
                for e in q.link_edges:
                    w = e.other_vert(q)
                    if w not in vus: vus.add(w); pile.append(w)
            c = sum((q.co for q in ile), Vector()) / len(ile) / 6; haut = max(q.co.z for q in ile) / 6; bas = min(q.co.z for q in ile) / 6
            if c.y < -.105 and c.z < -.045 and not (abs(c.x) < .004 and bas > -.195 and haut > -.06): oter += ile      # doigts, paume, bras ; la poignée (centrée) reste
            elif -.135 < c.y < -.095 and -.17 < c.z < -.07 and abs(c.x) > .008: oter += ile
        bmesh.ops.delete(bm, geom=oter, context='VERTS'); bm.to_mesh(M); bm.free()
    for m in bpy.data.materials:
        if m.name.startswith('temoin'):
            m.use_nodes = True; b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if b: b.inputs['Emission Color'].default_value = (1, .42, .07, 1); b.inputs['Emission Strength'].default_value = 3
    sc = bpy.context.scene; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.type = 'ORTHO'; cam.ortho_scale = 6.1
    vers = Vector((0, 1.05, -.12)); co.location = vers + Vector((-9, 3.6, 2.6)); co.rotation_euler = (vers - co.location).to_track_quat('-Z', 'Y').to_euler()
    for pos, e, t, col in (((-5, 3, 6), 900, 3, (1, .93, .82)), ((-6, -4, -1), 260, 4, (.75, .85, 1)), ((4, 5, 4), 700, 2, (1, .72, .42))):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = t; l.color = col; o = bpy.data.objects.new('l', l); o.location = pos; o.rotation_euler = (vers - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.10, .10, .095, 1)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.render.film_transparent = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.resolution_x, sc.render.resolution_y = 960, 420
    png = f'/tmp/arme-{nom}.png'; sc.render.filepath = png; bpy.ops.render.render(write_still=True)
    im = Image.open(png); im.resize((640, 280), Image.LANCZOS).save(os.path.join(SORTIE, nom + '.webp'), quality=88); os.remove(png); print('portrait', nom, im.getbbox())
