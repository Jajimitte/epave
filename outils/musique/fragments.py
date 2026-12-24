# fragments.py : la musique du jeu (« Coque »), découpée en fragments joués par de vrais
# instruments, que src/musiqueMoteur.js assemble en direct (data/musique.js).
# python3 fragments.py [situations...]  ->  assets/musique/*.mp3 (32 kHz)
# Deux familles : « gestes » (un son qui vit seul, placé au hasard) et « blocs » (mesures à
# tempo fixe, qui s'enchaînent et se superposent ; la queue de la salle déborde sur le suivant).
import sys, subprocess, tempfile
from orch import *
V1='VSCO 1 Percussion/'; ST='Strings/'; VM=V1+'varMetal/'
@lru_cache(None)
def I(n):
    num=lambda f:f
    return {'cbn':lambda:Inst(ST+'Solo Contrabass/SusNV'),'cb':lambda:Inst(ST+'Solo Contrabass/SusVib'),'cbs':lambda:Inst(ST+'Solo Contrabass/Spic'),'vlc':lambda:Inst(ST+'Cello Section/susvib'),'trem':lambda:Inst(ST+'Cello Section/trem'),'spic':lambda:Inst(ST+'Cello Section/spic'),
     'vtr':lambda:Inst(ST+'Violin Section/Trem'),'vl':lambda:Inst(ST+'Solo Violin/Arco Vib'),'alt':lambda:Inst(ST+'Viola Section/susvib'),'cor':lambda:Inst('Brass/F Horn/sus'),'tuba':lambda:Inst('Brass/Tuba/sus'),'tbn':lambda:Inst('Brass/Tenor Trombone/sus'),'tp':lambda:Inst('Brass/Trumpet/harmonM-sus'),
     'clar':lambda:Inst('Woodwinds/Clarinet/susLong'),'piano':lambda:Inst('Keys/Upright Piano',num=lambda n:21+2*n),'ped':lambda:Inst('Keys/Organ/Quiet','NT5_Ped*',num=lambda n:36+(n-64)),'orF':lambda:Inst('Keys/Organ/Loud','Rode_Man*',num=lambda n:35+n),'peF':lambda:Inst('Keys/Organ/Loud','Rode_Ped*',num=lambda n:23+n)}[n]()
gc=lambda q:V1+'drums/bass/bdrum_'+q+'.wav'
geant=lambda q:V1+'drums/other/ethnic/giant/mallet/EthnicLargeMallet_hit_'+q+'.wav'
gong=lambda q:VM+'Gong/gong_'+q+'.wav'
ANV='Percussion/'+sorted(f for f in os.listdir(B+'Percussion') if f.startswith('Anvil_Hit1_v2'))[0]
RESPIRE=[(0,.4),(.5,1.1),(1,.4)]; GAIN=.62
SORTIE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/musique/'); os.makedirs(SORTIE,exist_ok=True)
def rendre(nom,dur,graine,f,salle=5.2,sombre=1700,queue=6,hum=1.0):
    P=Prise(dur,graine); f(P); w=tempfile.mktemp('.wav'); n=P.finir(w,salle,sombre,hum,fixe=GAIN,queue=queue,sr=32000)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-c:a','libmp3lame','-q:a','5',SORTIE+nom+'.mp3'],check=True); os.remove(w); print(f'{nom} {n:.1f}s',flush=True)

def exploration():
    # Nappes : contrebasse frottée, notes voisines qui se frottent entre elles, gong au ralenti.
    for k,(ns,g) in enumerate([([(31,0,11,-.2),(32,3,9,.3)],None),([(30,0,12,.1),(31,4,9,-.3)],None),([(31,0,13,-.2),(37,4,9,.35)],('hit_ppp',.5,.8)),([(29,0,12,0),(36,3,10,.3)],None),([(33,0,11,.2),(34,5,8,-.3)],('hit_pppp',.45,.9))]):
        def f(P):
            for m,t,l,p in ns: P.tenue(I('cbn'),m,t+.2,l,.2,.95,p,att=2.8,rel=2.8,forme=RESPIRE)
            if g: P.bruit(gong(g[0]),1,g[2],0,g[1],hum=.8)
        rendre(f'expl-nappe{k+1}',14,8+k,f,queue=4)
    # Ferraille : la coque travaille, loin.
    for k,(q,v,p,g) in enumerate([('various/brake_mp',.33,.7,.3),('various/bell_tree_metalscrape1',.25,-.6,.4),('Cymbals/susp/susp_FX_scrape_1',.35,.5,.42),('various/brake_mf_1',.28,-.7,.33),('various/flexatone_long',.22,.6,.16),('Gong/gong_scrape_3',.3,-.3,.65),('Gong/gong_smack_low_1',.4,.2,.5)]):
        def f(P):
            P.bruit(VM+q+'.wav',.1,g,p,v,l=7,rel=3,sec=.12,hum=1,filtre=(3800,'low'))
            if k in(0,3): P.bruit(VM+q+'.wav',.9 if k else 1.7,g*.45,p*.6,v*.93,l=6,rel=3,sec=.1,hum=1,filtre=(3000,'low'))
        rendre(f'expl-metal{k+1}',5,30+k,f,queue=4)
    for k,(a,b) in enumerate([('pp_1','ppp_1'),('ppp_1','ppp_1')]):
        rendre(f'expl-coeur{k+1}',2,40+k,lambda P:(P.bruit(gc(a),.05,.6,0,.7,hum=.5),P.bruit(gc(b),.67,.42,0,.7,hum=.5)),queue=3)
    # Appels de deux notes, jamais résolus.
    for k,l in enumerate([[('clar',57,0,2.6,.42),('clar',58,2.5,4,.36)],[('clar',57,0,2.2,.42),('clar',63,2.2,4.6,.4)],[('tp',58,0,2.4,.34),('tp',57,2.4,4.4,.34)],[('cor',50,0,3,.4),('cor',51,2.9,4,.34)],[('cor',53,0,2.4,.4),('cor',47,2.4,4.6,.4)],[('vlc',45,0,3,.5),('vlc',46,2.9,4.2,.44)]]):
        rendre(f'expl-appel{k+1}',7,50+k,lambda P:[P.tenue(I(i),m,t+.1,d,.1,g,.15-.1*(k%3),att=.5,rel=1.2,sec=.2,hum=.95) for i,m,t,d,g in l],queue=4)
    for k,(q,v) in enumerate([('scrape_1',.38),('scrape_2',.34)]): rendre(f'expl-souffle{k+1}',9,60+k,lambda P:P.bruit(gong(q),.1,.8,-.4+.8*k,v,l=9,rel=4,att=2,hum=.9,sec=.3),queue=4)

# Le thème du Phare : la seule mélodie du jeu qui se termine.
THEME=[[(57,2),(62,1),(64,1),(65,3),(64,1),(62,1.5),(60,.5),(57,5)],[(None,1),(57,2),(62,1),(64,1),(69,3),(67,1),(65,1),(64,1),(62,5)]]
def phare():
    q=60/54; acc=[(38,[57,62,65]),(34,[53,58,62]),(41,[57,60,64]),(36,[55,60,64]),(38,[57,62,64]),(31,[53,58,62]),(33,[52,57,62]),(33,[52,57,61])]; k_=dict(salle=3.4,sombre=2200,queue=4)
    for b in range(4):
        def f(P):
            for i in range(4):
                ba,h=acc[(b%2*4+i)]; t=.1+i*4*q; p=I('piano')
                P.frappe(p,ba,t,.15,.75,-.25,hum=.8); P.frappe(p,ba+12,t+.02,.1,.35,-.2,hum=.8)
                for j,m in enumerate(h):
                    if b>=2 and (i+j)%3==1: continue # la seconde fois, des notes manquent
                    P.frappe(p,m,t+q*(1+j*.5)+[0,.03,.08][j],.12+.1*(j==2),.42-.06*j,.12+.1*j,hum=.85,jeu=.025)
                if i%2 and b!=2: P.frappe(p,h[2]+12,t+3.05*q,.1,.24,.35,hum=1,jeu=.04)
        rendre(f'phare-piano{b+1}',16*q,70+b,f,**k_)
    for b in range(4):
        def f(P):
            t=.1
            if b>=2:
                for i in range(4): P.tenue(I('cb'),[26,34,29,36,26,31,33,33][(b%2)*4+i]+(12 if i%4==0 else 0),t+i*4*q,4*q,.2,.62,.25,att=.8,rel=1.2)
                return
            for m,d in THEME[b]:
                if m: P.tenue(I('vlc'),m-12,t,d*q*1.03,.3+.15*b,1.05,-.12,att=.09,rel=.32,sec=.55,hum=.6,jeu=.03,forme=[(0,.55),(.35,1),(.75,.9),(1,.5)] if d>=2 else [(0,.8),(.5,1),(1,.75)])
                t+=d*q
        rendre(f'phare-corde{b+1}',16*q,80+b,f,**k_)

E5=60/92; BLOC5=20*E5 # combat : quatre mesures à cinq temps qui boitent
def combat():
    k_=dict(queue=4)
    for v in range(3):
        def f(P):
            for mes in range(4):
                t=.05+mes*5*E5; fin=mes==3
                motif=[[(0,'ff_1',1),(1.5,'mf_1',.62),(2,'f_1',.8),(3.5,'mf_1',.6),(4.25,'pp_1',.6)],[(0,'ff_1',1),(1,'pp_1',.5),(2,'f_1',.8),(3.5,'mf_1',.6),(4.5,'mf_1',.5)],[(0,'ff_1',1),(2,'f_1',.75),(3.5,'mf_1',.7)]][v]
                if fin and v: motif=motif[:1]+[(2,'f_1',.8),(3,'mf_1',.6),(3.5,'mf_1',.7),(4,'f_1',.8),(4.5,'f_1',.95)]
                for d,q,g in motif: P.bruit(geant(q),t+d*E5,g*1.25,-.12,.86,hum=.45,jeu=.006)
                P.bruit(gc('fff_1' if mes%2==0 else 'ff_1'),t,1,0,.8,hum=.4,jeu=.005)
        rendre(f'combat-tambour{v+1}',BLOC5,100+v,f,**k_)
    for v in range(2):
        rendre(f'combat-enclume{v+1}',BLOC5,110+v,lambda P:([P.bruit(ANV,.05+(m*5+3)*E5,.3,.5,.55,hum=.7,sec=.25) for m in(range(4) if v else(1,3))],P.bruit(VM+'Cymbals/susp/susp_FX_scrape_rapid.wav',.05+(14 if v else 9)*E5,.3,-.5,.6,hum=.8)),**k_)
    for v in range(3):
        def f(P):
            for mes in range(4):
                for d in [[0,.5,1,1.5,2,3,3.5,4,4.5],[0,.5,1.5,2,2.5,3,3.5,4.5],[0,1.5,2,3,3.5,4]][v]:
                    m=31+(1 if d in(3,3.5) else 0)+(6 if d==4.5 else 0)+(mes==3)*(v==1); P.frappe(I('cbs'),m,.05+(mes*5+d)*E5,.9 if d in(0,2,3) else .4,.85,.2,l=.25,hum=.3,jeu=.007)
                    if v==2: P.frappe(I('spic'),m+12,.05+(mes*5+d)*E5,.8,.6,-.3,l=.25,hum=.35,jeu=.008)
        rendre(f'combat-basse{v+1}',BLOC5,120+v,f,**k_)
    for v in range(4):
        def f(P):
            for mes in [(0,2),(0,2,3),(1,3),(0,)][v]:
                t=.05+mes*5*E5; u=1 if (v==1 and mes==2) else 0
                for m,pn in [(41,-.5),(42,.5),(48,-.2)]: P.tenue(I('tbn'),m+u,t,(2.2 if v<3 else 5)*E5,.95,.75,pn,att=.03,rel=.5,forme=[(0,1.3),(.3,.6),(1,1.2 if v<3 else .3)])
                P.tenue(I('tuba'),29,t,3*E5,.9,.95,0,att=.04,rel=.5)
            for mes in [(1,),(3,),(),(2,3)][v]:
                t=.05+mes*5*E5
                for m,d,l in [(70,2,1.4),(69,3.4,1.6)]: P.tenue(I('tp') if v<3 else I('cor'),m-(0 if v<3 else 12),t+d*E5,l*E5,.9,.36 if v<3 else .7,.4,att=.03,rel=.5)
        rendre(f'combat-cuivre{v+1}',BLOC5,130+v,f,**k_)
    for v in range(2):
        rendre(f'combat-frisson{v+1}',BLOC5,140+v,lambda P:[P.tenue(I('trem'),m+v,.05,19*E5,.3,g,(m%3-1)*.4,att=1.5,rel=1,forme=[(0,.3),(.5,.8),(.95,1.3),(1,.6)]) for m,g in [(41,.5),(42,.5),(48,.4)]],**k_)

E4=60/66; BLOC4=16*E4 # boss : quatre mesures lourdes à quatre temps
def boss():
    k_=dict(queue=5,salle=6)
    for v in range(3):
        def f(P):
            P.bruit(gong(['hit_ff','hit_f','hit_fff'][v]),.05,.6,.1,.55,hum=.8,l=9,rel=4)
            for mes in range(4):
                t=.05+mes*4*E4
                for d,q,g in [[(0,'ff_2',1.1),(2.5,'mf_1',.7),(3,'f_1',.9)],[(0,'ff_2',1.1),(1.5,'mf_1',.6),(3,'f_1',.8),(3.5,'f_1',.95)],[(0,'ff_1',1.1),(.75,'mf_1',.7),(2,'f_1',.9),(3.25,'mf_1',.7),(3.5,'f_1',.8)]][v]: P.bruit(geant(q),t+d*E4,g*1.4,-.1,.68,hum=.5,jeu=.008)
                P.bruit(gc('fff_1'),t,1.1,0,.62,hum=.45,jeu=.005)
                if v and mes%2: P.bruit(ANV,t+2*E4,.34,-.5,.42,hum=.8,sec=.25)
        rendre(f'boss-tambour{v+1}',BLOC4,200+v,f,**k_)
    # L'appel de deux notes de l'exploration, cette fois hurlé.
    for v,l in enumerate([[(45,0,6),(46,6,9)],[(45,0,5),(51,5,10)],[(46,0,4),(45,4,4),(39,8,7)]]):
        def f(P):
            for m,t,d in l:
                for i,o,g,p in [('cor',0,.95,-.35),('tbn',0,.8,.35),('tbn',-6,.55,.1),('tuba',-12,.95,0)]: P.tenue(I(i),m+o,.05+t*E4,d*E4,.9,g,p,att=.08,rel=.9,forme=[(0,1.2),(.25,.7),(1,1.15)])
        rendre(f'boss-cuivre{v+1}',BLOC4,210+v,f,**k_)
    for v,b in enumerate([(29,41,42),(28,40,46)]):
        rendre(f'boss-orgue{v+1}',BLOC4,220+v,lambda P:(P.tenue(I('peF'),b[0],.05,15.5*E4,.8,.75,0,att=.4,rel=1.2),[P.tenue(I('orF'),m+12*o,.05+4*E4*(m%2),(15.5-4*(m%2))*E4,.8,.2,(m%3-1)*.3,att=.5,rel=1.2,hum=.8) for m in b[1:] for o in(0,1)]),**k_)
    for v in range(2):
        rendre(f'boss-cordes{v+1}',BLOC4,230+v,lambda P:[P.frappe(I('spic' if j%2 else 'cbs'),(41 if j%2 else 29)+[0,0,1,0,0,6,1,0][(j+3*v)%8],.05+j*E4/2,.9 if j%4==0 else .5,.9,.25 if j%2 else -.2,l=.3,hum=.35,jeu=.009) for j in range(32)],**k_)

def abordage():
    k_=dict(queue=5,salle=3.8,sombre=1500)
    for k,l in enumerate([[(37,0,13),(38,5,8)],[(36,0,13),(43,4,9)],[(37,0,12),(39,6,7)],[(38,0,13)]]):
        rendre(f'abord-nappe{k+1}',14,300+k,lambda P:([P.tenue(I('ped'),m,t+.1,d,.3,.6,(m%3-1)*.3,att=2.5,rel=2.5) for m,t,d in l],P.tenue(I('cbn'),l[0][0]-7,2,10,.1,.5,.2,att=3,rel=3,forme=RESPIRE)),**k_)
    # De l'autre côté de la cloison : grattements, chocs, tôle qui plie.
    for k,(q,v,p,g,l) in enumerate([('Cymbals/susp/susp_FX_scrape_1',.55,-.6,.4,5),('various/bell_tree_scrape1',.3,.7,.35,5),('Gong/gong_smack_light1',.45,-.3,.5,5),('Gong/gong_scrape_2',.5,.4,.6,7),('various/flexatone1',.18,-.7,.16,5),('various/brake_mp',.24,.5,.38,5),('Cymbals/susp/susp_FX_scrape_rapid',.35,.2,.3,5)]):
        rendre(f'abord-metal{k+1}',l-1,310+k,lambda P:P.bruit(VM+q+'.wav',.05,g,p,v,l=l,rel=2,sec=.3,hum=.9,filtre=(3400,'low')),**k_)
    for k,(a,b) in enumerate([(81,82),(77,83)]): rendre(f'abord-aigu{k+1}',9,320+k,lambda P:(P.tenue(I('vl'),a,.1,8,.1,.2,-.5,att=3,rel=2.5,sec=.15,hum=1),P.tenue(I('vl'),b,2,6.5,.1,.16,.5,att=3,rel=2.5,sec=.15,hum=1)),**k_)
    rendre('abord-glas1',4,330,lambda P:(P.bruit(gong('hit_p'),.05,.55,.2,.42,l=9,rel=4,hum=1,sec=.2),P.bruit(gc('pp_1'),.05,.6,0,.6)),**k_)

E6=60/60
def crise():
    k_=dict(queue=4,salle=4.5)
    for v in range(2):
        rendre(f'crise-coeur{v+1}',16*E6,400+v,lambda P:[(P.bruit(gc('p_1' if os.path.exists(B+gc('p_1')) else 'pp_1'),.05+t*E6,.75,0,.72,hum=.45,jeu=.01),P.bruit(gc('pp_1'),.05+(t+.36)*E6,.5,0,.72,hum=.45,jeu=.012)) for t in range(0,16,2 if v==0 else 1) if not(v and t%4==3)],**k_)
    for v,(a,b,i) in enumerate([(58,52,'tp'),(53,47,'cor'),(57,58,'tp')]):
        rendre(f'crise-alarme{v+1}',16*E6,410+v,lambda P:[P.tenue(I(i),m,.05+t*E6,1.6*E6,.3,.42,p,att=.06,rel=.8,sec=.3,hum=.9) for t,m,p in [(0,a,-.4),(2,b,.4),(8,a,-.4),(10,b,.4)]],**k_)
    for v,ns in enumerate([(41,42,47),(40,43,46)]):
        rendre(f'crise-cordes{v+1}',16*E6,420+v,lambda P:([P.tenue(I('trem'),m,.05+j*2,(15-j*2)*E6,.1,.55,(j-1)*.4,att=3,rel=1.5,forme=[(0,.4),(.7,1),(1,.5)]) for j,m in enumerate(ns)],P.tenue(I('cbn'),ns[0]-12,.05,15,.2,.85,0,att=2,rel=2)),**k_)

def saut():
    # 2,3 s de montée (l'animation), puis le choc et le vide.
    def f(P):
        for m,p in [(41,-.5),(42,.5),(47,-.2),(53,.3),(54,0)]: P.tenue(I('trem'),m,0,2.3,.6,1.0,p,att=.6,rel=.12,forme=[(0,.15),(.7,.8),(1,2.2)])
        x=lire(gong('hit_ff'))[:int(2.3*SR)][::-1].copy(); x=x/np.abs(x).max()*.5; P.poser(x,0,.8,0)
        P.bruit(geant('ff_2'),2.3,1.4,0,.6,hum=.6,jeu=0); P.bruit(gong('hit_f'),2.32,.6,0,.45,l=6,rel=3,hum=.9,jeu=0); P.tenue(I('tuba'),29,2.3,2,.9,.9,0,att=.03,rel=1.2,forme=[(0,1.3),(1,.2)])
    rendre('saut1',5,500,f,queue=5,salle=6)
if __name__=='__main__':
    for n in sys.argv[1:] or ['exploration','phare','combat','boss','abordage','crise','saut']: globals()[n]()
