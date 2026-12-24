# tirage.py : passe les couleurs écrites en dur (css/, dessins 2D) au tirage « Pellicule » du jeu
# (src/pellicule.js). La clarté de chaque couleur est gardée : la lisibilité ne change pas.
# python3 outils/tirage.py fichiers... ; NE PAS repasser sur un fichier déjà fait (il pâlirait
# encore) : pour une nouvelle couleur, l'écrire directement dans la charte (DESIGN.md).
import re, sys, colorsys
def lum(c): return sum(k*((v/12.92) if v<=.04045 else ((v+.055)/1.055)**2.4) for k,v in zip((.2126,.7152,.0722),c))
def tirer(r,g,b):
    c=(r/255,g/255,b/255); h,l,s=colorsys.rgb_to_hls(*c); d=h*360; mx,mn=max(c),min(c)
    if mx-mn<.02: return r,g,b
    # Ce qui reste de la couleur : le sang et le feu la gardent, l'ambre un peu moins, le vert de la
    # console devient un vieux phosphore, les bleus et les violets s'éteignent.
    k=.86 if d<22 or d>=345 else .74 if d<52 else .55 if d<75 else .46 if d<165 else .42 if d<250 else .40
    gris=.3*c[0]+.59*c[1]+.11*c[2]; n=[gris+(v-gris)*k for v in c]
    n=[v*t for v,t in zip(n,(1.02,1.0,.945))]
    but=lum(c); a,z=0.,3.
    for _ in range(24):
        m=(a+z)/2
        if lum([min(1,v*m) for v in n])<but: a=m
        else: z=m
    return tuple(max(0,min(255,round(255*min(1,v*a)))) for v in n)
def hexa(m):
    t=m[0][1:]; court=len(t) in(3,4)
    if len(t) not in(3,4,6,8): return m[0]
    if court: t=''.join(x*2 for x in t)
    n=tirer(*(int(t[i:i+2],16) for i in(0,2,4))); return '#'+''.join(f'{v:02x}' for v in n)+t[6:]
def rgb(m):
    n=tirer(*(int(m[i]) for i in(2,3,4))); return f'{m[1]}({n[0]}, {n[1]}, {n[2]}'
if __name__=='__main__':
    for p in sys.argv[1:]:
        s=open(p,encoding='utf-8').read()
        n=re.sub(r"(?<![\w&/(])#[0-9a-fA-F]{3,8}\b(?![\w-]*\s*\{)|(?<=\()#[0-9a-fA-F]{3,8}\b",hexa,s); n=re.sub(r"\b(rgba?)\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)",rgb,n)
        open(p,'w',encoding='utf-8').write(n); print(p,sum(a!=b for a,b in zip(s.split('\n'),n.split('\n'))),'lignes')
