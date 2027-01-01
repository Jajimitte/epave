"""Reprend une petite zone des images d'un .glb dans un autre, sans refaire tout le rendu (même dépliage exigé).
python3 greffer.py garde.glb neuf.glb sortie.glb x0 y0 x1 y1   (pixels de l'atlas). Une marque déplacée, le reste intact."""
import io, json, struct, sys
from PIL import Image


def lire(f):
    d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; return json.loads(d[20:20 + n]), d[28 + n:]


def octets(J, B, im): v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); return B[o:o + v['byteLength']]


garde, neuf, sortie = sys.argv[1:4]; zone = tuple(int(x) for x in sys.argv[4:8])
J, B = lire(garde); K, C = lire(neuf); pris = {i['name']: octets(K, C, i) for i in K['images']}; neufs = {}
for im in J['images']:
    a = Image.open(io.BytesIO(octets(J, B, im))); b = Image.open(io.BytesIO(pris[im['name']])).convert(a.mode); assert a.size == b.size, 'tailles différentes'
    a.paste(b.crop(zone), zone[:2]); q = io.BytesIO(); a.save(q, 'WEBP', quality=92, method=6); neufs[im['bufferView']] = q.getvalue()
corps = b''
for i, v in enumerate(J['bufferViews']):
    o = v.get('byteOffset', 0); d = neufs.get(i, B[o:o + v['byteLength']]); corps += b'\0' * (-len(corps) % 4); v['byteOffset'] = len(corps); v['byteLength'] = len(d); corps += d
corps += b'\0' * (-len(corps) % 4); J['buffers'][0]['byteLength'] = len(corps); t = json.dumps(J, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
open(sortie, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(corps)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(corps), 0x004E4942) + corps)
