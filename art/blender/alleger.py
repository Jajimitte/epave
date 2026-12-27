"""Allège un .glb : positions et UV sur 16 bits, normales sur 8 (KHR_mesh_quantization, lu tel quel par
   three.js). Les images et les nœuds ne changent pas. python3 alleger.py fichier.glb"""
import sys, json, struct, numpy as np
T = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; N = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)


def alleger(p):
    d = open(p, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + n]); B = d[28 + n:]; A, V = J['accessors'], J['bufferViews']; out = []; nv = []
    if 'KHR_mesh_quantization' in J.get('extensionsUsed', []): return print(p, 'déjà allégé')

    def lire(i):
        a = A[i]; v = V[a['bufferView']]; k = N[a['type']]; t = np.dtype(T[a['componentType']]); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); assert v.get('byteStride', t.itemsize * k) == t.itemsize * k; return np.frombuffer(B, t, a['count'] * k, o).reshape(-1, k)

    def ajouter(b, **k): off = sum(map(len, out)); out.append(b + b'\0' * (-len(b) % 4)); nv.append(dict(buffer=0, byteOffset=off, byteLength=len(b), **k)); return len(nv) - 1
    for im in J.get('images', []): v = V[im['bufferView']]; o = v.get('byteOffset', 0); im['bufferView'] = ('i', B[o:o + v['byteLength']])
    fait = {}; ech = {}
    for m in J['meshes']:                                    # une seule échelle par maillage, portée par son nœud
        P = [lire(q['attributes']['POSITION']) for q in m['primitives']]; lo = np.min([x.min(0) for x in P], 0); hi = np.max([x.max(0) for x in P], 0); c = (lo + hi) / 2; e = float((hi - lo).max() / 2) or 1.; m['_'] = (c, e)
        for q in m['primitives']:
            at = q['attributes']
            for k in list(at):
                i = at[k]; x = lire(i)
                if k == 'POSITION': y = np.zeros((len(x), 4), '<i2'); y[:, :3] = np.round((x - c) / e * 32767); at[k] = len(A); A.append(dict(bufferView=ajouter(y.tobytes(), byteStride=8, target=34962), componentType=5122, normalized=True, count=len(x), type='VEC3', min=[int(v) for v in y[:, :3].min(0)], max=[int(v) for v in y[:, :3].max(0)]))
                elif k == 'NORMAL': y = np.zeros((len(x), 4), 'i1'); y[:, :3] = np.round(x * 127); at[k] = len(A); A.append(dict(bufferView=ajouter(y.tobytes(), byteStride=4, target=34962), componentType=5120, normalized=True, count=len(x), type='VEC3'))
                elif k == 'TEXCOORD_0': assert x.min() >= -1e-4 and x.max() <= 1.0001; y = np.round(np.clip(x, 0, 1) * 65535).astype('<u2'); at[k] = len(A); A.append(dict(bufferView=ajouter(y.tobytes(), byteStride=4, target=34962), componentType=5123, normalized=True, count=len(x), type='VEC2'))
                else: del at[k]
            i = q['indices']; x = lire(i); t = '<u2' if x.max() < 65535 else '<u4'; q['indices'] = len(A); A.append(dict(bufferView=ajouter(x.astype(t).tobytes(), target=34963), componentType=5123 if t == '<u2' else 5125, count=len(x), type='SCALAR'))
    for no in J['nodes']:
        if 'mesh' in no: assert 'rotation' not in no and 'matrix' not in no; c, e = J['meshes'][no['mesh']]['_']; s = np.array(no.get('scale', [1, 1, 1])); no['translation'] = (np.array(no.get('translation', [0, 0, 0])) + c * s).tolist(); no['scale'] = (s * e).tolist()
    for m in J['meshes']: del m['_']
    for im in J.get('images', []): im['bufferView'] = ajouter(im['bufferView'][1])
    use = sorted({x for m in J['meshes'] for q in m['primitives'] for x in [q['indices'], *q['attributes'].values()]}); r = {a: i for i, a in enumerate(use)}
    for m in J['meshes']:
        for q in m['primitives']: q['indices'] = r[q['indices']]; q['attributes'] = {k: r[v] for k, v in q['attributes'].items()}
    J['accessors'] = [A[i] for i in use]; J['bufferViews'] = nv; J['buffers'] = [dict(byteLength=sum(map(len, out)))]
    for k in ('extensionsUsed', 'extensionsRequired'): J[k] = sorted({*J.get(k, []), 'KHR_mesh_quantization'})
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); b = b''.join(out); open(p, 'wb').write(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(j) + len(b), len(j), b'JSON') + j + struct.pack('<I4s', len(b), b'BIN\0') + b); print(p, f'{len(d) / 1e6:.2f} -> {(28 + len(j) + len(b)) / 1e6:.2f} Mo')


for f in sys.argv[1:]: alleger(f)
