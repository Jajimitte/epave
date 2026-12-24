# orch.py : un petit orchestre de vraies notes (banque VSCO 2 CE, domaine public CC0, jouée par
# des musiciens). Rendu hors temps réel : voir fragments.py. La banque (5 Go) n'est pas dans le
# dépôt : git clone https://github.com/sgossner/VSCO-2-CE puis EPAVE_VSCO=dossier/.
import numpy as np, soundfile as sf, os, re, glob
from scipy.signal import resample_poly, fftconvolve, butter, sosfilt
from functools import lru_cache
SR=44100; B=os.environ.get('EPAVE_VSCO','/home/user/sgossner/vsco-2-ce/')
PC={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def midi(n):
    m=re.match(r'([A-G])(#?)(-?\d)$',n); return PC[m[1]]+(1 if m[2] else 0)+12*(int(m[3])+1)
@lru_cache(None)
def lire(p):
    x,sr=sf.read(B+p,always_2d=True,dtype='float32'); x=x[:,:2]
    if x.shape[1]==1: x=np.repeat(x,2,1)
    if sr!=SR:
        from math import gcd
        g=gcd(sr,SR); x=resample_poly(x,SR//g,sr//g,axis=0).astype('float32')
    e=np.abs(x).max(1); pk=e.max()+1e-9; i=int(np.argmax(e>pk*0.02)); return x[max(0,i-300):]
def f0(x,lo,hi):
    y=x.mean(1); a=int(0.25*SR); y=y[a:a+int(1.2*SR)]
    if len(y)<8000: y=x.mean(1)[:SR]
    n=1<<17; s=np.abs(np.fft.rfft(y*np.hanning(len(y)),n)); s=np.log1p(s/s.max()*200); best=(-1,0)
    for m in np.arange(lo,hi+.01,0.1):
        f=440*2**((m-69)/12); k=(np.arange(1,9)*f*n/SR); h=(np.arange(1,8)+.5)*f*n/SR
        k=k[k<len(s)-4].astype(int); h=h[h<len(s)-4].astype(int)
        v=sum(s[q-2:q+3].max()/(1+.12*i) for i,q in enumerate(k))-0.9*sum(s[q-2:q+3].max()/(1+.12*i) for i,q in enumerate(h))
        if v>best[0]: best=(v,m)
    return best[1]
class Inst:
    """fichiers -> [(midi réel, couche 0..1, chemin)] ; l'octave et la justesse sont vérifiées à l'oreille du spectre"""
    def __init__(s,d,motif='*.wav',cles=None,lo=22,hi=100,num=None):
        s.n=[]; fs=sorted(glob.glob(B+d+'/'+motif)); brut=[]
        for f in fs:
            b=os.path.basename(f)[:-4]; q=re.search(r'(?:^|_)([A-G]#?-?\d)(?:_|$)',b); v=re.search(r'(?:_|^)(?:v|dyn)(\d)',b)
            c=int(v[1]) if v else {'pp':1,'p':1,'mp':2,'mf':2,'f':3}.get(re.search(r'_(pp|p|mp|mf|f)(?:_|$)',b)[1] if re.search(r'_(pp|p|mp|mf|f)(?:_|$)',b) else 'mf',2)
            brut.append((f[len(B):],midi(q[1]) if q else None,c))
        if not brut: raise Exception(d)
        if brut[0][1] is None: # numérotés : hauteur mesurée
            s.n=[(num(int(re.findall(r'(\d+)(?:_rr\d)?$',os.path.basename(p)[:-4])[0])) if num else round(f0(lire(p),lo,hi)),c,p) for p,_,c in brut]
        else:
            ec=[]
            for p,m,c in brut[::max(1,len(brut)//8)]:
                x=lire(p); d_=f0(x,max(lo,m-14),m+14)-m; ec.append(round(d_/12)*12)
            o=max(set(ec),key=ec.count); s.n=[(m+o,c,p) for p,m,c in brut]
        s.rr={}
        s.lim=(min(a for a,_,_ in s.n),max(a for a,_,_ in s.n))
    def note(s,m,v=.5,maxi=14):
        cs=sorted({c for a,c,_ in s.n}); c=cs[min(len(cs)-1,int(v*len(cs)))]
        l=[q for q in s.n if q[1]==c]; d=min(abs(q[0]-m) for q in l); l=[q for q in l if abs(q[0]-m)==d]
        i=s.rr.get((m,c),0); s.rr[(m,c)]=i+1; a,_,p=l[i%len(l)]
        r=2**((m-a)/12); x=lire(p)[:int(maxi*SR*max(1,r))]
        if r!=1:
            t=np.arange(0,len(x)-1,r); k=t.astype(int); f=(t-k)[:,None]; x=x[k]*(1-f)+x[k+1]*f
        return x
class Prise:
    def __init__(s,dur,graine=1): s.d=np.zeros((int((dur+7)*SR),2),'float32'); s.w=s.d.copy(); s.r=np.random.default_rng(graine); s.dur=dur
    def poser(s,x,t,g=1,pan=0,sec=.6,hum=.5,jeu=.012):
        i=int(max(0,t+s.r.normal(0,jeu))*SR); n=min(len(x),len(s.d)-i)
        if n<=0: return
        y=x[:n]*g; y=y*np.array([min(1,1-pan),min(1,1+pan)],'float32'); s.d[i:i+n]+=y*sec; s.w[i:i+n]+=y*hum
    def tenue(s,inst,m,t,l,v=.4,g=1,pan=0,att=.25,rel=.6,forme=None,**k):
        """note tenue : enchaîne plusieurs coups d'archet si la note est plus longue que la prise ; forme = nuance [(position, gain)]"""
        fin=t+l; q=t
        while q<fin-.05:
            x=inst.note(m,v); e=np.abs(x).mean(1); h=int(.1*SR); en=e[:len(e)//h*h].reshape(-1,h).mean(1); u=np.nonzero(en>en.max()*.22)[0]; dispo=(u[-1]+1)*h/SR if len(u) else len(x)/SR
            dernier=q+dispo-.5>=fin; d=(fin-q) if dernier else dispo-.55; r_=rel if dernier else .5; a_=att if q==t else .5
            n=min(len(x),int((d+r_)*SR)); y=x[:n].copy(); a=min(n,int(a_*SR)); y[:a]*=np.sin(np.linspace(0,np.pi/2,a))[:,None]; b=min(n,int(r_*SR)); y[-b:]*=np.cos(np.linspace(0,np.pi/2,b))[:,None]
            y/=(np.sqrt((y**2).mean())+1e-6)/.07
            if forme:
                z=np.linspace(q-t,q-t+n/SR,n)/l; y*=np.interp(z,[p for p,_ in forme],[w for _,w in forme])[:,None]
            s.poser(y,q,g,pan,**k); q+=d if d>.3 else 9e9
    def frappe(s,inst,m,t,v=.5,g=1,pan=0,l=None,rel=.4,**k):
        x=inst.note(m,v,(l+rel+.1) if l else 7)
        if l: n=min(len(x),int((l+rel)*SR)); x=x[:n].copy(); b=min(n,int(rel*SR)); x[-b:]*=np.linspace(1,0,b)[:,None]**1.5
        s.poser(x/(np.abs(x).max()+1e-6)*.35,t,g,pan,**k)
    def bruit(s,p,t,g=1,pan=0,vit=1,l=None,att=0,rel=1,norm=.4,filtre=None,**k):
        x=lire(p)
        if l: x=x[:int((l+.2)*SR*vit)]
        if vit!=1: q=np.arange(0,len(x)-1,vit); i=q.astype(int); f=(q-i)[:,None]; x=x[i]*(1-f)+x[i+1]*f
        x=x/(np.abs(x).max()+1e-6)*norm
        if l: x=x[:int(l*SR)].copy(); b=min(len(x),int(rel*SR)); x[-b:]*=np.linspace(1,0,b)[:,None]
        if att: x=x.copy(); a=min(len(x),int(att*SR)); x[:a]*=np.linspace(0,1,a)[:,None]**2
        if filtre: x=sosfilt(butter(2,filtre[0],filtre[1],fs=SR,output='sos'),x,axis=0)
        s.poser(x.astype('float32'),t,g,pan,**k)
    def finir(s,sortie,salle=3.2,sombre=2600,hum=1,souffle=.0012,niveau=-17,sature=1.0,fixe=None,queue=None,sr=SR):
        r=np.random.default_rng(5); n=int(salle*1.4*SR); t=np.arange(n)/SR; ir=np.zeros((n,2))
        # Salle : premières réflexions distinctes, puis une queue dont les aigus meurent avant les graves.
        for lo,hi,k in [(60,250,1.15),(250,900,1.0),(900,sombre,.72),(sombre,9000,.36)]:
            z=sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),r.normal(size=(n,2)),axis=0); ir+=z*np.exp(-6.9*t/(salle*k))[:,None]*{60:1,250:.9,900:.62,sombre:.3}[lo]
        ir*=(1-np.exp(-t/.035))[:,None]; ir[:int(.022*SR)]=0
        for d,g in [(.019,.5),(.027,-.42),(.034,.36),(.043,.3),(.058,-.25),(.071,.2)]: i=int(d*SR); ir[i,0]+=g*4; ir[int(i*1.13),1]+=g*4
        ir/=np.sqrt((ir**2).sum(0)); w=np.stack([fftconvolve(s.w[:,c],ir[:,c].astype('float32'))[:len(s.d)] for c in (0,1)],1)
        y=s.d+w*hum; y=sosfilt(butter(2,28,'high',fs=SR,output='sos'),y,axis=0)
        if fixe: # fragment du jeu : gain commun, ni compression ni souffle (le moteur additionne), queue coupée quand elle s'éteint
            y=np.tanh(y*fixe*1.1)/1.1; e=np.sqrt((y**2).mean(1)); h=int(.1*SR); q=e[:len(e)//h*h].reshape(-1,h).mean(1); k=np.nonzero(q>max(q)*.004)[0][-1]+1
            n=min(int((s.dur+(queue or 7))*SR),(k+3)*h,len(y)); y=y[:n]; f=min(int(1.6*SR),n//2); y[-f:]*=np.cos(np.linspace(0,np.pi/2,f))[:,None]; y[:220]*=np.linspace(0,1,220)[:,None]
            sf.write(sortie,resample_poly(y,320,441,axis=0).astype('float32') if sr==32000 else y.astype('float32'),sr); return n/SR
        y+=sosfilt(butter(1,[150,3500],'band',fs=SR,output='sos'),r.normal(size=y.shape),axis=0)*souffle
        rms=np.sqrt((y[:int(s.dur*SR)]**2).mean()); y*=10**(niveau/20)/rms
        # Compression lente, très douce, puis bande magnétique.
        h=int(.05*SR); e=np.sqrt(np.maximum(np.convolve((y**2).mean(1),np.ones(h*6)/h/6,'same'),1e-9)); y/=np.maximum(1,(e/.2)**.45)[:,None]
        y=np.tanh(y*sature*1.15)/1.15/sature; y=y[:int((s.dur+3.5)*SR)]; f=int(3.5*SR); y[-f:]*=np.cos(np.linspace(0,np.pi/2,f))[:,None]; y[:800]*=np.linspace(0,1,800)[:,None]
        y*=min(1,.89/np.abs(y).max()); sf.write(sortie,y.astype('float32'),SR)
