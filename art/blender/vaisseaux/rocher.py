"""python rocher.py : l'astéroïde commun (dessiné jusqu'à 1 500 fois) -> assets/modeles/vaisseaux/rocher.*

Un caillou fin (40 000 facettes) dont le relief et la couleur sont reportés sur le même, allégé à 700.
"""
from coques import *
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))   # le dossier base a aussi son cuire.py
import cuire as four, lieux, kit, creatures
import fonderie as F
RES = 1024

vider(); R.seed(77); creatures.matieres_c(801); kit.K = 1.
matiere('roche', (.15, .125, .105), usure=.62, rug=.92, rouille=.12, crasse=1.2, fond=(.30, .25, .20), nu_metal=0, appret=(.07, .058, .05), graine=5, relief=3.2, poussiere=.35)
haut = lieux.roche(0, 0, 0, 1, .82, graine=4)
bas = haut.copy(); bas.data = haut.data.copy(); bpy.context.collection.objects.link(bas); sc = bpy.context.scene
m = bas.modifiers.new('d', 'DECIMATE'); m.ratio = 700 / len(bas.data.polygons); bpy.ops.object.select_all(action='DESELECT'); bas.select_set(True); bpy.context.view_layer.objects.active = bas; bpy.ops.object.modifier_apply(modifier='d'); bpy.ops.object.shade_smooth()
while bas.data.uv_layers: bas.data.uv_layers.remove(bas.data.uv_layers[0])
bas.data.uv_layers.new(name='uv'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.006); bpy.ops.object.mode_set(mode='OBJECT')
sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = .12; b.margin = 8
mat = bpy.data.materials.new('cible'); mat.use_nodes = True; bas.data.materials.clear(); bas.data.materials.append(mat); nd = mat.node_tree.nodes.new('ShaderNodeTexImage'); mat.node_tree.nodes.active = nd; bas.location = (0, 0, 0)
src = MATS['roche']; s = F.m_sorties['roche']; L = src.node_tree.links.new
for k, suf in (('couleur', 'c'), ('orm', 'r'), ('relief', 'n')):
    n = RES if suf != 'r' else 256; im = bpy.data.images.new(k, n, n); im.colorspace_settings.name = 'sRGB' if suf == 'c' else 'Non-Color'; nd.image = im
    if k == 'relief': L(s['bs'], s['out'].inputs[0])
    else: L(s[k], s['em'].inputs[0]); L(s['em'].outputs[0], s['out'].inputs[0])
    bpy.ops.object.select_all(action='DESELECT'); haut.select_set(True); bas.select_set(True); bpy.context.view_layer.objects.active = bas; bpy.ops.object.bake(type='NORMAL' if k == 'relief' else 'EMIT')
    a = np.empty(n * n * 4, np.float32); im.pixels.foreach_get(a); a[0::4] = 1 if suf == 'r' else a[0::4]; Image.fromarray((np.clip(a.reshape(n, n, 4)[::-1, :, :3], 0, 1) * 255 + .5).astype('uint8')).save(os.path.join(four.SORTIE, f'rocher-{suf}.webp'), quality=86)
print('rocher', four.ecrire([('corps', bas)], os.path.join(four.SORTIE, 'rocher.nef')))
