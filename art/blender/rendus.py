"""Rendus de contrôle des créatures (B4) : face, profil, trois quarts.

    python3 rendus.py rejeton            rendus du .glb exporté (ce qui va dans le jeu)
    HAUT=1 python3 rendus.py rejeton     aperçu rapide du modèle haute définition

Éclairage sombre : clé froide faible, contre-jour, appoint violet (#9a4dff),
sol de métal sombre. PNG dans art/rendus/ (ou OUT=...).
Variables : RES (largeur, 1200), SPP (échantillons, 96), VUES (face,profil,trois_quarts).
"""
import sys, os, math, importlib
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
from mathutils import Vector
import kit

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.environ.get('OUT', os.path.join(ROOT, 'art', 'rendus'))
W = int(os.environ.get('RES', '1200'))
SPP = int(os.environ.get('SPP', '96'))
GLOW = float(os.environ.get('GLOW', '4'))


def load(nom):
    if os.environ.get('HAUT'):
        mod = importlib.import_module(nom); mod.build()
    else:
        kit.reset()
        bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'modeles', nom + '.glb'))
        for m in bpy.data.materials:
            if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes:
                m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = GLOW
    return [o for o in bpy.data.objects if o.type == 'MESH']


def bounds(objs):
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    return lo, hi


def stage(lo, hi):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP
    sc.cycles.use_denoising = True
    sc.render.resolution_x = W; sc.render.resolution_y = int(W * .75)
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.006, .006, .01, 1)
    c = (lo + hi) / 2; size = max(hi - lo)

    def area(name, loc, energy, color, sz):
        bpy.ops.object.light_add(type='AREA', location=loc)
        l = bpy.context.object; l.name = name; l.data.energy = energy; l.data.color = color; l.data.size = sz
        l.rotation_euler = (c - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    k = size / 3
    area('cle', (c.x - 3 * k, c.y - 5 * k, c.z + 4 * k), 420 * k * k, (.85, .9, 1), 2.5 * k)
    area('violet', (c.x + 4.5 * k, c.y - 1.5 * k, c.z + .2 * k), 650 * k * k, (.6, .3, 1), 3 * k)
    area('contre', (c.x - 1 * k, c.y + 5 * k, c.z + 3 * k), 520 * k * k, (.55, .65, 1), 2 * k)
    area('sol_violet', (c.x - 3 * k, c.y + 1 * k, .25), 160 * k * k, (.55, .2, 1), 1.5 * k)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    fl = bpy.context.object; fl.name = '__sol'
    fm = bpy.data.materials.new('__sol'); fm.use_nodes = True; nt = fm.node_tree
    b = nt.nodes['Principled BSDF']
    br = nt.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1.2
    br.inputs['Mortar Size'].default_value = .006
    br.inputs['Color1'].default_value = (.028, .03, .034, 1); br.inputs['Color2'].default_value = (.02, .022, .026, 1)
    br.inputs['Mortar'].default_value = (.004, .004, .005, 1)
    nt.links.new(br.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Metallic'].default_value = .7; b.inputs['Roughness'].default_value = .42
    fl.data.materials.append(fm)
    return c, size


def shot(path, cam, target, lens=50):
    bpy.ops.object.camera_add(location=cam)
    o = bpy.context.object; o.data.lens = lens
    o.rotation_euler = (Vector(target) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = o; bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(o)
    print('rendu', path, flush=True)


def main(nom):
    objs = load(nom)
    bpy.context.view_layer.update()
    lo, hi = bounds(objs)
    c, size = stage(lo, hi)
    d = size * 1.75
    t = Vector((c.x, c.y, c.z * .95))
    vues = {'face': Vector((0, -1, .22)), 'profil': Vector((1, 0, .12)), 'trois_quarts': Vector((.75, -.85, .35))}
    sel = os.environ.get('VUES', 'face,profil,trois_quarts').split(',')
    os.makedirs(OUT, exist_ok=True)
    suffix = '_haut' if os.environ.get('HAUT') else ''
    for v in sel:
        dirv = vues[v].normalized()
        shot(os.path.join(OUT, '%s_%s%s.png' % (nom, v, suffix)), t + dirv * d, t, 50)


if __name__ == '__main__':
    main(sys.argv[1])
