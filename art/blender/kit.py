import bpy, bmesh, math
from mathutils import Vector, Matrix

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global MATS
    MATS = {}

MATS = {}
def mat(name, color, metal=.3, rough=.5, emit=None, strength=0.0, alpha=1.0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    MATS[name] = m
    return m

def std_mats():
    mat('paint',  (.36,.5,.68), .45, .45)
    mat('alt',    (.2,.26,.34), .6, .5)
    mat('trim',   (.12,.15,.19), .7, .45)
    mat('dark',   (.05,.06,.08), .3, .75)
    mat('accent', (1,.42,.08), .2, .5, emit=(1,.4,.05), strength=.6)
    mat('glow',   (.2,.9,1), 0, .4, emit=(.2,.9,1), strength=4)
    mat('visor',  (1,.62,.14), .4, .12, emit=(1,.5,.08), strength=1.1)

def _ctx_select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def apply_mods(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    old = obj.data
    obj.modifiers.clear()
    obj.data = me
    bpy.data.meshes.remove(old)

def bake_transform(obj):
    _ctx_select([obj])
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

def finish(obj, mname, bevel=.03, seg=3, angle=38, ratio=None):
    """bevel, apply, shade smooth by angle, assign material"""
    bake_transform(obj)
    if bevel > 0:
        b = obj.modifiers.new('bev', 'BEVEL')
        b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(25)
        b.harden_normals = False
        apply_mods(obj)
    smooth(obj, angle)
    obj.data.materials.clear(); obj.data.materials.append(MATS[mname])
    return obj

def smooth(obj, angle=38):
    bm = bmesh.new(); bm.from_mesh(obj.data)
    thr = math.radians(angle)
    for f in bm.faces: f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2:
            e.smooth = e.calc_face_angle(0) < thr
        else:
            e.smooth = False
    bm.to_mesh(obj.data); bm.free()

def box(name, size, loc, mname='paint', bevel=.03, seg=3, taper=None, rot=(0,0,0), angle=38):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object; o.name = name
    if taper:  # (sx_top, sy_top, sx_bot, sy_bot) multipliers
        me = o.data
        for v in me.vertices:
            if v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
            else: v.co.x *= taper[2]; v.co.y *= taper[3]
    o.scale = size; o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    return finish(o, mname, bevel, seg, angle)

def cyl(name, r_top, r_bot, depth, loc, mname='trim', verts=20, rot=(0,0,0), bevel=.02, seg=2):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r_bot, radius2=r_top, depth=depth)
    o = bpy.context.object; o.name = name
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    return finish(o, mname, bevel, seg)

def sphere(name, r, loc, scale=(1,1,1), mname='paint', segs=32, rings=20, cut_z=None, rot=(0,0,0), bevel=0, angle=60):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r)
    o = bpy.context.object; o.name = name
    if cut_z is not None:
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(0,0,cut_z*r), plane_no=(0,0,1), clear_inner=True)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary]) if False else None
        bm.to_mesh(o.data); bm.free()
    o.scale = scale; o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    return finish(o, mname, bevel, 1, angle)

def torus(name, R, r, loc, scale=(1,1,1), rot=(0,0,0), mname='dark'):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=40, minor_segments=14)
    o = bpy.context.object; o.name = name
    o.scale = scale; o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    return finish(o, mname, 0, 1, 60)

def groove(obj, min_area=.04, inset=.028, depth=.012, max_n=40):
    """creuse des panneaux dans les grandes faces plates"""
    bm = bmesh.new(); bm.from_mesh(obj.data)
    faces = [f for f in bm.faces if f.calc_area() > min_area and len(f.verts) <= 6][:max_n]
    if faces:
        res = bmesh.ops.inset_individual(bm, faces=faces, thickness=inset, use_even_offset=True)
        for f in faces:
            for v in f.verts: v.co -= f.normal * depth
    bm.to_mesh(obj.data); bm.free()
    smooth(obj, 38)
    return obj

def join(objs, name, pivot=None):
    _ctx_select(objs)
    bpy.ops.object.join()
    o = bpy.context.object; o.name = name
    if pivot is not None:
        p = Vector(pivot)
        o.data.transform(Matrix.Translation(-p))
        o.location = p
    return o

def mirror_x(obj, name):
    """copie miroir en X (monde)"""
    c = obj.copy(); c.data = obj.data.copy(); c.name = name
    bpy.context.collection.objects.link(c)
    c.scale.x *= -1
    bake_transform(c)
    # flip normals
    bm = bmesh.new(); bm.from_mesh(c.data); bmesh.ops.reverse_faces(bm, faces=bm.faces[:]); bm.to_mesh(c.data); bm.free()
    return c

def set_pivot(obj, p):
    p = Vector(p)
    obj.data.transform(Matrix.Translation(-p - obj.location*0))
    obj.location = p

# ---------- modélisation par faces (extrusions, insets) ----------
def mesh_obj(name, bm_or_me, mname='paint'):
    me = bpy.data.meshes.new(name)
    bm_or_me.to_mesh(me); bm_or_me.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    me.materials.clear()
    return o

def uv_sphere_bm(segs=36, rings=24, r=1.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    return bm

def box_bm(size=(1,1,1), cuts=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    for v in bm.verts: v.co = Vector((v.co.x*size[0], v.co.y*size[1], v.co.z*size[2]))
    return bm

def fc(f): return f.calc_center_median()

def faces_where(bm, pred):
    return [f for f in bm.faces if pred(fc(f), f)]

def extrude_faces(bm, faces, dist=.1, inset=0.0, scale=1.0, mi=None, keep_mat=False):
    """inset puis extrusion le long de la normale. renvoie les nouvelles faces du dessus"""
    faces = list(faces)
    if inset > 0:
        r = bmesh.ops.inset_region(bm, faces=faces, thickness=inset, depth=0, use_even_offset=True)
        # faces centrales restent dans `faces`
    ext = bmesh.ops.extrude_face_region(bm, geom=faces)
    verts = [g for g in ext['geom'] if isinstance(g, bmesh.types.BMVert)]
    top = [g for g in ext['geom'] if isinstance(g, bmesh.types.BMFace)]
    # normale moyenne de la région
    n = Vector((0,0,0))
    for f in faces: n += f.normal
    n.normalize()
    for v in verts:
        vn = v.normal.copy() if v.normal.length else n
        v.co += (n*.5 + vn*.5).normalized() * dist
    bmesh.ops.delete(bm, geom=faces, context='FACES')
    if scale != 1.0:
        for f in top:
            c = fc(f)
            for v in f.verts: v.co = c + (v.co - c) * scale
    if mi is not None:
        for f in top: f.material_index = mi
    return top

def bm_apply(bm, name, mats, bevel=.025, seg=3, angle=36, bevel_angle=22):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for m in mats: me.materials.append(MATS[m])
    if bevel > 0:
        _ctx_select([o])
        b = o.modifiers.new('bev', 'BEVEL'); b.width = bevel; b.segments = seg
        b.limit_method = 'ANGLE'; b.angle_limit = math.radians(bevel_angle); b.miter_outer = 'MITER_ARC'
        apply_mods(o)
    smooth(o, angle)
    return o

# ---------- hard-surface "subD" : cage basse déf + bevel + subsurf ----------
def sbox(name, size, loc, mname='paint', taper=None, rot=(0,0,0), hard=.1, lvl=2, lean=0.0, shift=None):
    """taper=(sx_top,sy_top,sx_bot,sy_bot); lean=décalage Y du haut; shift=(dx_top) etc."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object; o.name = name
    for v in o.data.vertices:
        top = v.co.z > 0
        if taper:
            if top: v.co.x *= taper[0]; v.co.y *= taper[1]
            else: v.co.x *= taper[2]; v.co.y *= taper[3]
        if top and lean: v.co.y += lean / max(size[1],1e-3)
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    b = o.modifiers.new('bev','BEVEL'); b.width = hard; b.segments = 2; b.profile = .6; b.limit_method = 'NONE'
    s = o.modifiers.new('sub','SUBSURF'); s.levels = lvl; s.render_levels = lvl
    apply_mods(o)
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    bake_transform(o)
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.clear(); o.data.materials.append(MATS[mname])
    return o

def scyl(name, r, depth, loc, mname='trim', axis='Z', verts=24, hard=.03, r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=(r if r2 is None else r2), depth=depth)
    o = bpy.context.object; o.name = name
    b = o.modifiers.new('bev','BEVEL'); b.width = hard; b.segments = 3; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40)
    apply_mods(o)
    rot = {'Z':(0,0,0),'Y':(math.pi/2,0,0),'X':(0,math.pi/2,0)}[axis]
    o.rotation_euler = rot; o.location = loc
    bake_transform(o); smooth(o, 40)
    o.data.materials.clear(); o.data.materials.append(MATS[mname])
    return o

def dome(name, r, center, normal, mname='visor', scale=(1,1,1), segs=48, rings=32):
    """hémisphère orienté selon normal"""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r)
    o = bpy.context.object; o.name = name
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(0,0,0), plane_no=(0,0,1), clear_inner=True)
    bm.to_mesh(o.data); bm.free()
    o.scale = scale
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0,0,1)).rotation_difference(Vector(normal).normalized())
    o.location = center; bake_transform(o)
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.clear(); o.data.materials.append(MATS[mname])
    return o

def ring(name, R, r, center, normal, mname='trim', scale=(1,1,1), maj=48, mino=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=maj, minor_segments=mino)
    o = bpy.context.object; o.name = name; o.scale = scale
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0,0,1)).rotation_difference(Vector(normal).normalized())
    o.location = center; bake_transform(o)
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.clear(); o.data.materials.append(MATS[mname])
    return o

HARD_SCALE = 1.0
_sbox0 = sbox
def sbox(name, size, loc, mname='paint', taper=None, rot=(0,0,0), hard=.1, lvl=2, lean=0.0, shift=None):
    return _sbox0(name, size, loc, mname, taper, rot, max(.012, hard*HARD_SCALE), lvl, lean, shift)

def hose(name, pts, r=.035, mname='dark', res=10):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    cu.bevel_depth = r; cu.bevel_resolution = 3; cu.resolution_u = res; cu.use_fill_caps = True
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o)
    _ctx_select([o]); bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.clear(); o.data.materials.append(MATS[mname])
    return o

def bolts(name, pts, normal, r=.035, mname='alt'):
    out = []
    for i, p in enumerate(pts):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=r, depth=.03)
        o = bpy.context.object; o.name = '%s%d' % (name, i)
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0,0,1)).rotation_difference(Vector(normal))
        o.location = p; bake_transform(o)
        o.data.materials.clear(); o.data.materials.append(MATS[mname]); out.append(o)
    return out

def stencil(name, txt, loc, normal, size=.22, mname='decal', depth=.004):
    bpy.ops.object.text_add(location=(0,0,0))
    o = bpy.context.object; o.name = name; o.data.body = txt; o.data.size = size
    o.data.align_x = 'CENTER'; o.data.align_y = 'CENTER'; o.data.extrude = depth
    bpy.ops.object.convert(target='MESH'); o = bpy.context.object
    n = Vector(normal).normalized(); up = Vector((0,0,1)); right = up.cross(n).normalized() * -1
    right = Vector((-n.y, n.x, 0)).normalized()
    M = Matrix((right, up.cross(right) * -1 if False else n.cross(right), n)).transposed()
    o.matrix_world = Matrix.Translation(loc) @ M.to_4x4(); bake_transform(o)
    o.data.materials.clear(); o.data.materials.append(MATS[mname])
    return o
