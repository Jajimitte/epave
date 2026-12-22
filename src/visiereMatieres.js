// Vue visière : textures dessinées en code et matériaux, faits une fois pour toutes.
//
// creerMatieres(THREE) -> { T, M, G, ... } : T textures, M matériaux, G géométries partagées,
// et les outils tex, cv, screenTex (écran de console), decalTex (inscription), starTex.
// Le gros du décor vient du kit modelé sous Blender (assets/modeles/decor/) ; ceci couvre le
// reste : écrans, taches, étoiles, câbles, verre.

import { CELL, HT } from './visiereMonde.js';

export function creerMatieres(THREE) {
function cv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]}
function noise(g,w,h,n,a,col){for(let i=0;i<n;i++){g.fillStyle=`rgba(${col},${Math.random()*a})`;const s=Math.random()*3+1;g.fillRect(Math.random()*w,Math.random()*h,s,s)}}
function tex(c,rep){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep[0],rep[1]);t.anisotropy=4;return t}
function floorTex(){const[c,g]=cv(512,512);g.fillStyle='#24211e';g.fillRect(0,0,512,512);
  for(let y=0;y<512;y+=256)for(let x=0;x<512;x+=256){g.fillStyle='#2d2925';g.fillRect(x+6,y+6,244,244);
    g.strokeStyle='rgba(0,0,0,.6)';g.lineWidth=2;for(let k=20;k<244;k+=14){g.beginPath();g.moveTo(x+8,y+k);g.lineTo(x+248,y+k);g.stroke()}
    g.strokeStyle='rgba(255,230,200,.06)';for(let k=22;k<244;k+=14){g.beginPath();g.moveTo(x+8,y+k);g.lineTo(x+248,y+k);g.stroke()}}
  noise(g,512,512,12000,.25,'0,0,0');noise(g,512,512,2500,.05,'255,200,150');
  for(let i=0;i<10;i++){const gr=g.createRadialGradient(0,0,0,0,0,60);gr.addColorStop(0,'rgba(10,6,4,.5)');gr.addColorStop(1,'rgba(10,6,4,0)');g.save();g.translate(Math.random()*512,Math.random()*512);g.fillStyle=gr;g.fillRect(-60,-60,120,120);g.restore()}
  return c}
function crateTex(){const[c,g]=cv(256,256);g.fillStyle='#4a3a26';g.fillRect(0,0,256,256);g.strokeStyle='#2a2016';g.lineWidth=10;g.strokeRect(5,5,246,246);
  g.lineWidth=6;g.beginPath();g.moveTo(10,10);g.lineTo(246,246);g.stroke();g.fillStyle='rgba(220,160,60,.75)';g.font='bold 34px sans-serif';g.textAlign='center';g.fillText('ARKHAL',128,60);
  g.font='bold 18px sans-serif';g.fillText('LOT 9',128,225);noise(g,256,256,5000,.3,'0,0,0');return c}
function screenTex(lines,col='#ffb347',bg='#0b0703'){const[c,g]=cv(256,160);g.fillStyle=bg;g.fillRect(0,0,256,160);g.fillStyle=col;g.font='bold 15px monospace';
  lines.forEach((l,i)=>g.fillText(l,12,26+i*20));for(let y=0;y<160;y+=3){g.fillStyle='rgba(0,0,0,.25)';g.fillRect(0,y,256,1)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function decalTex(text,col='rgba(150,30,20,.85)'){const[c,g]=cv(1024,256);g.font='bold 74px "Saira Stencil One",Impact,sans-serif';g.textAlign='center';g.fillStyle=col;
  text.split('\n').forEach((l,i,a)=>{for(let k=0;k<3;k++){g.globalAlpha=.4;g.fillText(l,512+(Math.random()-.5)*4,128+(i-(a.length-1)/2)*84+20+(Math.random()-.5)*4)}});g.globalAlpha=1;
  for(let i=0;i<40;i++){g.fillStyle=col;g.fillRect(200+Math.random()*620,60+Math.random()*160,2,10+Math.random()*30)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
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
function texL(c){const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t}
function bevel(g,x,y,w,h,b,hi,lo){g.fillStyle=hi;g.beginPath();g.moveTo(x,y);g.lineTo(x+w,y);g.lineTo(x+w-b,y+b);g.lineTo(x+b,y+b);g.lineTo(x+b,y+h-b);g.lineTo(x,y+h);g.fill();
  g.fillStyle=lo;g.beginPath();g.moveTo(x+w,y+h);g.lineTo(x,y+h);g.lineTo(x+b,y+h-b);g.lineTo(x+w-b,y+h-b);g.lineTo(x+w-b,y+b);g.lineTo(x+w,y);g.fill()}
function stencil(g,txt,x,y,size,col){g.font=`${size}px "Saira Stencil One",Impact,sans-serif`;g.fillStyle=col;g.fillText(txt,x,y)}
function panelTex(){const W=512,H=384,[c,g]=cv(W,H),[cb,b]=cv(W,H);
  g.fillStyle='#211e1b';g.fillRect(0,0,W,H);b.fillStyle='#3a3a3a';b.fillRect(0,0,W,H);
  const rows=[[0,92],[92,206],[298,86]];
  rows.forEach(([y,h],ri)=>[0,256].forEach((x,ci)=>{const l=34+Math.random()*8,hue=24+Math.random()*10;
    g.fillStyle=`hsl(${hue},7%,${l*.55}%)`;g.fillRect(x+4,y+4,248,h-8);
    bevel(g,x+4,y+4,248,h-8,7,'rgba(255,236,210,.13)','rgba(0,0,0,.55)');
    // relief : rainure, biseau, plateau
    for(let k=0;k<8;k++){const v=70+k*14;b.fillStyle=`rgb(${v},${v},${v})`;b.fillRect(x+4+k,y+4+k,248-k*2,h-8-k*2)}
    // rivets
    for(const[px,py]of[[14,14],[238,14],[14,h-14],[238,h-14]]){g.fillStyle='rgba(0,0,0,.6)';g.beginPath();g.arc(x+px+1,y+py+1,3.2,0,7);g.fill();g.fillStyle='rgba(200,185,165,.45)';g.beginPath();g.arc(x+px-.6,y+py-.6,2.2,0,7);g.fill();
      b.fillStyle='#fff';b.beginPath();b.arc(x+px,y+py,3,0,7);b.fill();
      const gr=g.createLinearGradient(0,y+py,0,y+py+40+Math.random()*60);gr.addColorStop(0,'rgba(120,55,20,.45)');gr.addColorStop(1,'rgba(120,55,20,0)');g.fillStyle=gr;g.fillRect(x+px-1,y+py,2.5,100)}
    // détails par panneau
    const r=Math.random();
    if(ri===1&&r<.3){for(let k=0;k<7;k++){g.fillStyle='rgba(0,0,0,.7)';g.fillRect(x+60,y+50+k*14,136,6);g.fillStyle='rgba(255,230,200,.1)';g.fillRect(x+60,y+56+k*14,136,1.5);b.fillStyle='#202020';b.fillRect(x+60,y+50+k*14,136,6)}}
    else if(ri===1&&r<.55){g.textAlign='left';stencil(g,['OPL-0'+(ci+3),'SECT. 7','C-'+(10+Math.random()*80|0)][Math.random()*3|0],x+24,y+60,30,'rgba(210,160,70,.32)');g.fillStyle='rgba(210,160,70,.25)';g.fillRect(x+24,y+72,90,4)}
    else if(ri===1&&r<.7){g.fillStyle='rgba(0,0,0,.5)';g.fillRect(x+150,y+40,70,90);bevel(g,x+150,y+40,70,90,4,'rgba(0,0,0,.6)','rgba(255,236,210,.12)');b.fillStyle='#262626';b.fillRect(x+150,y+40,70,90)}
    if(ri===0&&Math.random()<.4){g.fillStyle='rgba(255,180,60,.22)';for(let k=0;k<5;k++)g.fillRect(x+30+k*42,y+40,24,6)}
  }));
  // bande de danger usée sur la plinthe
  for(let x=-40;x<W;x+=34){g.fillStyle='rgba(205,150,40,.32)';g.beginPath();g.moveTo(x,306);g.lineTo(x+17,306);g.lineTo(x+40,330);g.lineTo(x+23,330);g.fill()}
  // crasse qui monte du sol, rayures, coulures
  let gr=g.createLinearGradient(0,H,0,H*.45);gr.addColorStop(0,'rgba(18,12,8,.75)');gr.addColorStop(1,'rgba(18,12,8,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);
  for(let i=0;i<90;i++){const x=Math.random()*W,y=Math.random()*H,a=(Math.random()-.5)*.8,l=6+Math.random()*30;g.strokeStyle=`rgba(230,215,195,${.05+Math.random()*.12})`;g.lineWidth=.8;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}
  for(let i=0;i<14;i++){const x=Math.random()*W,y=Math.random()*H*.7,h=50+Math.random()*150;gr=g.createLinearGradient(0,y,0,y+h);gr.addColorStop(0,'rgba(140,62,22,.4)');gr.addColorStop(1,'rgba(110,45,18,0)');g.fillStyle=gr;g.fillRect(x,y,2+Math.random()*5,h)}
  noise(g,W,H,9000,.16,'0,0,0');noise(g,W,H,2500,.05,'255,220,180');noise(b,W,H,5000,.12,'0,0,0');
  return[tex(c),texL(cb)]}
function tileTex(){const W=512,H=384,[c,g]=cv(W,H),[cb,b]=cv(W,H);g.fillStyle='#4c5458';g.fillRect(0,0,W,H);b.fillStyle='#303030';b.fillRect(0,0,W,H);
  for(let y=0;y<H;y+=48)for(let x=0;x<W;x+=64){const miss=Math.random()<.03;const l=76+Math.random()*8;
    if(miss){g.fillStyle='#1d2124';g.fillRect(x+2,y+2,60,44);continue}
    g.fillStyle=`hsl(200,10%,${l}%)`;g.fillRect(x+2,y+2,60,44);bevel(g,x+2,y+2,60,44,3,'rgba(255,255,255,.35)','rgba(0,0,0,.2)');b.fillStyle='#c8c8c8';b.fillRect(x+3,y+3,58,42);
    if(Math.random()<.12){g.strokeStyle='rgba(40,45,50,.55)';g.lineWidth=1;g.beginPath();let px=x+5+Math.random()*50,py=y+3;g.moveTo(px,py);for(let k=0;k<5;k++){px+=(Math.random()-.5)*14;py+=9;g.lineTo(px,py)}g.stroke()}}
  let gr=g.createLinearGradient(0,H,0,H*.5);gr.addColorStop(0,'rgba(40,46,40,.55)');gr.addColorStop(1,'rgba(40,46,40,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);
  // traînée sombre : une main qui a glissé
  g.save();g.translate(330,120);g.rotate(.35);for(let k=0;k<4;k++){gr=g.createLinearGradient(0,0,0,170);gr.addColorStop(0,'rgba(70,12,10,.55)');gr.addColorStop(1,'rgba(70,12,10,0)');g.fillStyle=gr;g.fillRect(k*9,k*3,6,150-k*20)}g.restore();
  noise(g,W,H,7000,.1,'20,30,30');return[tex(c),texL(cb)]}
function grateTex(){const W=512,[c,g]=cv(W,W),[ce,e]=cv(W,W),[cb,b]=cv(W,W);g.fillStyle='#070605';g.fillRect(0,0,W,W);e.fillStyle='#000';e.fillRect(0,0,W,W);b.fillStyle='#000';b.fillRect(0,0,W,W);
  // ce qui luit sous le caillebotis : des conduits, une lueur
  for(let i=0;i<5;i++){const y=Math.random()*W;const gr=e.createLinearGradient(0,y-40,0,y+40);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.5,'rgba(255,140,60,.55)');gr.addColorStop(1,'rgba(0,0,0,0)');e.fillStyle=gr;e.fillRect(0,y-40,W,80)}
  g.fillStyle='rgba(40,34,30,1)';for(let k=0;k<3;k++){const x=60+k*170+Math.random()*30;g.fillRect(x,0,22,W);e.fillStyle='rgba(0,0,0,.85)';e.fillRect(x,0,22,W)}
  // barreaux
  for(let y=0;y<W;y+=20){g.fillStyle='#3b3631';g.fillRect(0,y,W,9);g.fillStyle='rgba(255,236,210,.18)';g.fillRect(0,y,W,1.5);g.fillStyle='rgba(0,0,0,.6)';g.fillRect(0,y+8,W,1.5);e.fillStyle='#000';e.fillRect(0,y,W,10);b.fillStyle='#fff';b.fillRect(0,y,W,9)}
  for(let x=0;x<W;x+=128){g.fillStyle='#2d2925';g.fillRect(x,0,12,W);g.fillStyle='rgba(255,236,210,.12)';g.fillRect(x,0,1.5,W);e.fillStyle='#000';e.fillRect(x,0,12,W);b.fillStyle='#fff';b.fillRect(x,0,12,W)}
  // cadre et usure au milieu (là où l'on marche)
  g.strokeStyle='#28241f';g.lineWidth=14;g.strokeRect(7,7,W-14,W-14);e.strokeStyle='#000';e.lineWidth=16;e.strokeRect(7,7,W-14,W-14);b.strokeStyle='#fff';b.lineWidth=14;b.strokeRect(7,7,W-14,W-14);
  const gr=g.createRadialGradient(256,256,20,256,256,220);gr.addColorStop(0,'rgba(200,180,150,.12)');gr.addColorStop(1,'rgba(200,180,150,0)');g.fillStyle=gr;g.fillRect(0,0,W,W);
  noise(g,W,W,9000,.25,'0,0,0');return[tex(c),tex(ce),texL(cb)]}
function ceilTex2(){const W=256,[c,g]=cv(W,W);g.fillStyle='#141210';g.fillRect(0,0,W,W);
  for(const[x,y]of[[0,0],[128,0],[0,128],[128,128]]){g.fillStyle='#24211e';g.fillRect(x+3,y+3,122,122);bevel(g,x+3,y+3,122,122,5,'rgba(255,236,210,.08)','rgba(0,0,0,.6)');
    if(Math.random()<.5){g.fillStyle='rgba(0,0,0,.75)';for(let k=0;k<6;k++)g.fillRect(x+30,y+34+k*10,68,5)}
    g.fillStyle='rgba(0,0,0,.6)';for(const[px,py]of[[10,10],[118,10],[10,118],[118,118]]){g.beginPath();g.arc(x+px,y+py,2.4,0,7);g.fill()}}
  noise(g,W,W,4000,.25,'0,0,0');return tex(c)}
function stainTex(){const W=512,[c,g]=cv(W,W);
  const blob=(cx,cy,r,col,n)=>{for(let i=0;i<n;i++){const a=Math.random()*7,d=Math.random()*r*.6,x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*d,rr=r*(.15+Math.random()*.4);const gr=g.createRadialGradient(x,y,0,x,y,rr);gr.addColorStop(0,col);gr.addColorStop(1,col.replace(/[\d.]+\)$/,'0)'));g.fillStyle=gr;g.fillRect(x-rr,y-rr,rr*2,rr*2)}};
  blob(128,128,110,'rgba(12,9,6,.5)',40);                         // huile
  blob(384,128,100,'rgba(52,30,16,.45)',30);blob(384,128,60,'rgba(14,8,5,.7)',20); // ichor
  blob(128,384,70,'rgba(70,8,6,.6)',26);for(let i=0;i<16;i++){const a=Math.random()*7,d=60+Math.random()*50;blob(128+Math.cos(a)*d,384+Math.sin(a)*d,10,'rgba(70,8,6,.6)',3)} // sang séché
  blob(384,384,115,'rgba(4,3,2,.6)',40);                          // brûlure
  return tex(c)}
function uiTex(){const[c,g]=cv(256,128);g.fillStyle='#040608';g.fillRect(0,0,256,128);
  for(let i=0;i<4;i++){const x=i*64;g.fillStyle=['#ffb347','#6fd6e0','#ff6a4a','#7fffa8'][i];g.globalAlpha=.9;for(let k=0;k<7;k++)g.fillRect(x+6,10+k*15,8+Math.random()*44,5);g.globalAlpha=.45;g.strokeStyle=g.fillStyle;g.strokeRect(x+3,4,58,120)}
  g.globalAlpha=1;for(let y=0;y<128;y+=3){g.fillStyle='rgba(0,0,0,.3)';g.fillRect(0,y,256,1)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function glowTex(r0,col){const[c,g]=cv(64,64);const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(r0,col);r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
const[tPanel,tPanelB]=panelTex();
const T={crate:tex(crateTex()),stain:stainTex(),ui:uiTex(),glow:glowTex(.2,'rgba(255,200,120,.7)')};
const std=o=>new THREE.MeshStandardMaterial(o),bas=o=>new THREE.MeshBasicMaterial(o);
const M={
 wall:std({color:0x3b3631,roughness:.74,metalness:.42}),
 metal:std({color:0x4b4540,roughness:.5,metalness:.75,bumpMap:tPanelB,bumpScale:.5}),
 dark:std({color:0x1d1a18,roughness:.6,metalness:.6}),
 org:std({color:0x140b09,roughness:.6,metalness:0,flatShading:true}),
 glass:std({color:0x99bbcc,roughness:.05,metalness:0,transparent:true,opacity:.22,depthWrite:false}),
 amberLed:bas({color:0xffa040}),redLed:bas({color:0xff2a10}),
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
