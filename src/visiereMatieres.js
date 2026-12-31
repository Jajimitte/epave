// Vue visière : textures dessinées en code et matériaux, faits une fois pour toutes.
//
// creerMatieres(THREE) -> { T, M, G, ... } : T textures, M matériaux, G géométries partagées,
// et les outils tex, cv, screenTex (écran de console), decalTex (inscription), starTex.
// Le gros du décor vient du kit modelé sous Blender (assets/modeles/decor/) ; ceci couvre le
// reste : écrans, taches, étoiles, câbles, verre.

import { CELL, HT } from './visiereMonde.js';

// Une toile est peinte une fois : si la police n'est pas encore arrivée, on la repeint quand elle l'est.
export function peindre(t, polices, dessin) {
  dessin(); if (!document.fonts?.load || polices.every((f) => document.fonts.check(f))) return t;
  Promise.all(polices.map((f) => document.fonts.load(f))).then(() => { dessin(); t.needsUpdate = true; }).catch(() => {}); return t;
}
export function creerMatieres(THREE) {
function cv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]}
function noise(g,w,h,n,a,col){for(let i=0;i<n;i++){g.fillStyle=`rgba(${col},${Math.random()*a})`;const s=Math.random()*3+1;g.fillRect(Math.random()*w,Math.random()*h,s,s)}}
function tex(c,rep){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep[0],rep[1]);t.anisotropy=4;return t}
function crateTex(){const[c,g]=cv(256,256);g.fillStyle='#4a3a26';g.fillRect(0,0,256,256);g.strokeStyle='#2a2016';g.lineWidth=10;g.strokeRect(5,5,246,246);
  g.lineWidth=6;g.beginPath();g.moveTo(10,10);g.lineTo(246,246);g.stroke();g.fillStyle='rgba(220,160,60,.75)';g.font='bold 34px sans-serif';g.textAlign='center';g.fillText('RÉGIE',128,60);
  g.font='bold 18px sans-serif';g.fillText('LOT 9',128,225);noise(g,256,256,5000,.3,'0,0,0');return c}
function screenTex(lines,col='#ffb347',bg='#0b0703'){const[c,g]=cv(256,160);g.fillStyle=bg;g.fillRect(0,0,256,160);g.fillStyle=col;g.font='bold 15px monospace';
  lines.forEach((l,i)=>g.fillText(l,12,26+i*20));for(let y=0;y<160;y+=3){g.fillStyle='rgba(0,0,0,.25)';g.fillRect(0,y,256,1)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function decalTex(text,col='rgba(150,30,20,.85)'){const[c,g]=cv(1024,256),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return peindre(t,['74px "Saira Stencil One"'],()=>{g.clearRect(0,0,1024,256);g.font='74px "Saira Stencil One",Impact,sans-serif';g.textAlign='center';g.fillStyle=col;
  text.split('\n').forEach((l,i,a)=>{for(let k=0;k<3;k++){g.globalAlpha=.4;g.fillText(l,512+(Math.random()-.5)*4,128+(i-(a.length-1)/2)*84+20+(Math.random()-.5)*4)}});g.globalAlpha=1;
  for(let i=0;i<40;i++){g.fillStyle=col;g.fillRect(200+Math.random()*620,60+Math.random()*160,2,10+Math.random()*30)}})}
function starTex(){const[c,g]=cv(2048,1024);g.fillStyle='#000';g.fillRect(0,0,2048,1024);
  // nébuleuses en couches : violet de Vael-Cendre, braise d'Arkhal
  const neb=(x,y,r,stops)=>{const n=g.createRadialGradient(x,y,0,x,y,r);stops.forEach(([o,c])=>n.addColorStop(o,c));g.fillStyle=n;g.fillRect(x-r,y-r,r*2,r*2)};
  neb(1400,400,840,[[0,'rgba(58,66,104,.5)'],[.45,'rgba(150,60,90,.2)'],[1,'rgba(0,0,0,0)']]);
  neb(440,760,600,[[0,'rgba(210,95,30,.34)'],[1,'rgba(0,0,0,0)']]);
  neb(1700,820,400,[[0,'rgba(60,90,190,.25)'],[1,'rgba(0,0,0,0)']]);
  g.globalCompositeOperation='lighter';
  for(let i=0;i<70;i++){const x=Math.random()*2048,y=Math.random()*1024,r=40+Math.random()*160;neb(x,y,r,[[0,`rgba(${110+Math.random()*80|0},${70+Math.random()*50|0},${70+Math.random()*60|0},.05)`],[1,'rgba(0,0,0,0)']])}
  for(let i=0;i<3200;i++){const b=Math.random();g.fillStyle=`rgba(255,${215+Math.random()*40|0},${180+Math.random()*75|0},${b*b})`;const s=Math.random()<.985?1:2;g.fillRect(Math.random()*2048,Math.random()*1024,s,s)}
  for(let i=0;i<26;i++){const x=Math.random()*2048,y=Math.random()*1024;neb(x,y,7,[[0,'rgba(255,240,220,.9)'],[1,'rgba(255,200,150,0)']]);g.fillStyle='rgba(255,240,220,.35)';g.fillRect(x-9,y,18,1);g.fillRect(x,y-9,1,18)}
  g.globalCompositeOperation='source-over';
  neb(760,500,64,[[0,'rgba(255,250,230,1)'],[.12,'rgba(255,210,140,.8)'],[1,'rgba(255,170,60,0)']]);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
// Taches au sol, calculées point par point : un bord net et irrégulier, un cerne là où ça a séché, des gouttes autour.
function stainTex(){const W=768,M=W/2,[c,g]=cv(W,W),im=g.createImageData(W,W),d=im.data,TAU=Math.PI*2;
  const H=Float32Array.from({length:65536},(_,i)=>{const n=Math.sin((i&255)*127.1+(i>>8)*311.7)*43758.5453;return n-Math.floor(n)}),h=(x,y)=>H[(x&255)|(y&255)<<8],S=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
  const b=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=S(0,1,x-i),v=S(0,1,y-j);return(h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v},f=(x,y)=>b(x,y)*.52+b(x*2.1+7,y*2.1)*.27+b(x*4.3,y*4.3+5)*.14+b(x*9,y*9)*.07;
  // corps : couleur du centre, du cerne ; R : rayon ; v : à quel point le bord s'écarte du rond ; g : gouttes [nombre, taille] ; a : opacité
  const Q=[{c:[13,10,7],e:[7,5,3],R:.60,v:1.1,g:[14,.05],a:.86},{c:[52,29,14],e:[20,10,5],R:.52,v:1.35,g:[20,.06],a:.93},{c:[58,9,7],e:[27,4,3],R:.46,v:1.3,g:[34,.045],a:.88},{c:[7,6,5],e:[7,6,5],R:.62,v:.8,g:[0,0],a:.86}];
  Q.forEach((q,k)=>{const G0=Array.from({length:q.g[0]},(_,i)=>{const a=h(i,k+3)*TAU,r=q.R*(.9+h(i,k+9)*.75);return[Math.cos(a)*r,Math.sin(a)*r,q.g[1]*(.25+h(i,k+17)**2)]});
    for(let y=0;y<M;y++)for(let x=0;x<M;x++){const X=x/M*2-1,Y=y/M*2-1,r=Math.hypot(X,Y),n=r>1.28?0:f(X*2.6+k*31,Y*2.6+k*17);if((q.R-r)+(n-.5)*q.v<-.32&&k<3&&!G0.some(([u,v,w])=>Math.abs(X-u)<w+.02&&Math.abs(Y-v)<w+.02))continue;const m=f(X*11+k*5,Y*11);let A,E;
      if(k===3){const a=Math.atan2(Y,X),t=b(a*7+40,3)*.5+b(a*19+90,7)*.5;A=S(1,.15,(r+(n-.5)*.5)/(.5+(t-.5)*.55*S(.1,.6,r)))*(.55+.7*n)*(.6+.8*m);E=0} // brûlure : de la suie, en rayons
      else{let z=(q.R-r)+(n-.5)*q.v+(m-.5)*.10;for(const[u,v,w]of G0){const l=w-Math.hypot(X-u,Y-v)+(m-.5)*.02;if(l>z)z=l}A=S(0,.022,z)*(.72+.28*S(0,.25,z));E=1-S(.0,.075,z);A*=.82+.36*m;if(k===2)A*=.55+.45*E+.35*n}
      A*=S(1,.93,Math.max(Math.abs(X),Math.abs(Y)));const o=((k>>1)*M+y)*W*4+((k&1)*M+x)*4,t=.75+.5*m;for(let i=0;i<3;i++)d[o+i]=(q.c[i]*(1-E)+q.e[i]*E)*t;d[o+3]=Math.min(1,A*q.a)*255}});
  g.putImageData(im,0,0);const t=tex(c);t.anisotropy=8;return t}
function uiTex(){const[c,g]=cv(256,128);g.fillStyle='#040608';g.fillRect(0,0,256,128);
  for(let i=0;i<4;i++){const x=i*64;g.fillStyle=['#ffb347','#6fd6e0','#ff6a4a','#7fffa8'][i];g.globalAlpha=.9;for(let k=0;k<7;k++)g.fillRect(x+6,10+k*15,8+Math.random()*44,5);g.globalAlpha=.45;g.strokeStyle=g.fillStyle;g.strokeRect(x+3,4,58,120)}
  g.globalAlpha=1;for(let y=0;y<128;y+=3){g.fillStyle='rgba(0,0,0,.3)';g.fillRect(0,y,256,1)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function glowTex(r0,col){const[c,g]=cv(64,64);const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(r0,col);r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
const T={crate:tex(crateTex()),stain:stainTex(),ui:uiTex(),glow:glowTex(.2,'rgba(255,200,120,.7)')};
const std=o=>new THREE.MeshStandardMaterial(o),bas=o=>new THREE.MeshBasicMaterial(o);
const M={
 wall:std({color:0x3b3631,roughness:.74,metalness:.42}),
 metal:std({color:0x4b4540,roughness:.5,metalness:.75}),
 dark:std({color:0x1d1a18,roughness:.6,metalness:.6}),
 fond:bas({color:0x050403}), // l'intérieur noir d'une caisse vide
 org:std({color:0x140b09,roughness:.6,metalness:0,flatShading:true}),
 glass:std({color:0x99bbcc,roughness:.05,metalness:0,transparent:true,opacity:.22,depthWrite:false}),
 amberLed:bas({color:0xb85e1a}),redLed:bas({color:0xb81c0a}),
 cable:std({color:0x141211,roughness:.55,metalness:.2}),
 cableY:std({color:0x6a5212,roughness:.55,metalness:.2}),
 copper:std({color:0xb06a30,roughness:.3,metalness:.9,emissive:0x501800,emissiveIntensity:.6}),
 stain:std({map:T.stain,transparent:true,depthWrite:false,roughness:.25,metalness:.1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),
 screen:std({color:0,emissive:0xffffff,emissiveMap:T.ui,emissiveIntensity:.9}),
 winGlass:std({color:0x0a1420,roughness:.08,metalness:.9,transparent:true,opacity:.18,depthWrite:false}),
};
const G={
 wall:new THREE.PlaneGeometry(CELL,HT),box:new THREE.BoxGeometry(1,1,1),cylU:new THREE.CylinderGeometry(1,1,1,14),tor:new THREE.TorusGeometry(1,.14,6,18),
 planeF:new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),planeV:new THREE.PlaneGeometry(1,1),tube:new THREE.CylinderGeometry(.028,.028,1.32,8).rotateX(Math.PI/2),
 cote:new THREE.BoxGeometry(1.2,HT,.2),lint:new THREE.BoxGeometry(1.6,HT-2.3,.2),barre:new THREE.BoxGeometry(.86,.055,.72),feuille:new THREE.BoxGeometry(.8,2.3,.12),
 vitre:new THREE.PlaneGeometry(CELL-.5,HT-1),etoiles:new THREE.PlaneGeometry(CELL*3,HT*1.5),decal:new THREE.PlaneGeometry(3.4,.85)};
// Quatre taches dans la même image : huile, résine, sang séché, brûlure.
G.taches=[0,1,2,3].map(q=>{const g=G.planeF.clone(),uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,(q%2)*.5+uv.getX(k)*.5,1-((q/2|0)+1)*.5+uv.getY(k)*.5);return g});
const starMat=bas({map:starTex(),fog:false});
return{T,M,G,cv,tex,screenTex,decalTex,starMat};
}
