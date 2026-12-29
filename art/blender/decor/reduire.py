"""Ramène les images d'un modèle à une taille donnée, sans le recuire.
   python3 reduire.py assets/modeles/decor/equipement.glb 2048"""
import sys, json, struct, io
from PIL import Image
f, T = sys.argv[1], int(sys.argv[2]); b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 20 + n + 8
images = {i['bufferView'] for i in j['images']}; sortie = bytearray()
for k, v in enumerate(j['bufferViews']):
    d = b[o + v.get('byteOffset', 0):][:v['byteLength']]
    if k in images:
        im = Image.open(io.BytesIO(d))
        if im.size[0] > T: q = io.BytesIO(); im.resize((T, T), Image.LANCZOS).save(q, 'WEBP', quality=88, method=6); d = q.getvalue()
    while len(sortie) % 4: sortie.append(0)
    v['byteOffset'] = len(sortie); v['byteLength'] = len(d); sortie += d
while len(sortie) % 4: sortie.append(0)
j['buffers'][0]['byteLength'] = len(sortie); t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
open(f, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(sortie)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(sortie), b'BIN\0') + sortie); print(f, len(sortie) // 1024, 'Ko')
