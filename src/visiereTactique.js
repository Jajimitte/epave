// Vue visière : la carte tactique du temps figé, animée sur un canvas.
//
// creerTactique(canvas, X) -> { cadrer(), dessiner(), viser(e) -> { m } | { k } | { cell }, oublier() }
// X donne accès, par des fonctions, à ce qui change : N (plan), R (règles), CB (combat), S (joueur).
// Le dessin est refait à chaque image ; le calcul (simulation du plan, portées, portes
// utilisables) seulement quand le plan ou le survol change.

import { DIRS } from './visiereNiveau.js';

const CS = 56, CO = 20, VUE = 10; // taille d'une case, marge, cases montrées en largeur
// Couleurs des salles (r,v,b).
const RT = { S: '255,150,90', c: '255,130,70', d: '255,130,70', A: '216,176,110', R: '224,160,100', Q: '255,175,110', I: '120,190,255', L: '150,220,190', M: '255,150,60', P: '130,160,255' };

export function creerTactique(cc, X) {
  cc.width = cc.height = 1200;
  const cg = cc.getContext('2d'); cg.setTransform(2, 0, 0, 2, 0, 0);
  let vx = 0, vz = 0, CC = { key: '' };
  const cpos = (x, z) => [CO + (x - vx) * CS + CS / 2, CO + (z - vz) * CS + CS / 2];
  // Cadre : tout le vaisseau s'il tient, sinon autour du héros et de ses adversaires.
  function cadrer() {
    const { N, CB, S } = X, l = [[S.x, S.z], ...CB.mobs.map((m) => [m.x, m.z])];
    const axe = (i, n) => { if (n <= VUE) return -Math.floor((VUE - n) / 2); const v = l.map((c) => c[i]), mil = (Math.min(...v) + Math.max(...v)) / 2; const h = l[0][i], deb = Math.max(h - VUE + 2, Math.min(h - 1, Math.round(mil - (VUE - 1) / 2))); // H4 : le héros reste toujours dans le cadre
      return Math.max(0, Math.min(n - VUE, deb)); };
    vx = axe(0, N.L); vz = axe(1, N.H); CC = { key: '' };
  }
  const PLACE = [[-12, -10], [12, 10], [12, -12], [-12, 12], [0, 0]];
  function mobDot(m) { const [x, y] = cpos(m.x, m.z), o = PLACE[m.n % 5]; return [x + o[0], y + o[1]]; }
  function doorMid(D) { const a = cpos(...D.a), b = cpos(...D.b); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
const cbBg=(()=>{const c=document.createElement('canvas');c.width=c.height=1200;const g=c.getContext('2d');g.scale(2,2);const gr=g.createRadialGradient(300,300,30,300,300,430);gr.addColorStop(0,'#151a1d');gr.addColorStop(1,'#050708');g.fillStyle=gr;g.fillRect(0,0,600,600);
  g.lineWidth=1;for(let i=6;i<=600;i+=14){g.strokeStyle='rgba(161, 188, 205,.05)';g.beginPath();g.moveTo(i,0);g.lineTo(i,600);g.moveTo(0,i);g.lineTo(600,i);g.stroke()}
  for(let i=CO;i<=600;i+=CS){g.strokeStyle='rgba(161, 188, 205,.1)';g.beginPath();g.moveTo(i,0);g.lineTo(i,600);g.moveTo(0,i);g.lineTo(600,i);g.stroke()}
  for(let y=0;y<600;y+=3){g.fillStyle='rgba(0, 0, 0,.18)';g.fillRect(0,y,600,1)}return c})();
  function cbtCache() {
    const { N, R, CB, S } = X;
    const key = `${CB.round}|${CB.plan.length}|${CB.mode}|${CB.hk || ''}|${CB.pa}|${CB.mobs.length}`;
    if (key === CC.key) return CC;
    const st = R.simuler(CB), C = { key, st, alt: null, can: new Set(), doors: new Set(), rec: R.reculs(CB, st), vis: new Set(), rooms: {} };
    for (const m of CB.mobs) if (R.tirable(m, st)) C.can.add(m.id);
    for (const k in R.portes) if (R.portePrete(k, st)) C.doors.add(k);
    if (CB.hk && C.doors.has(CB.hk) && st.pa >= 1 && !CB.mode) { CB.plan.push({ t: 'porte', k: CB.hk, cost: 1 }); C.alt = R.simuler(CB); CB.plan.pop(); }
    for (const L in N.zones) for (const [x, z] of N.zones[L].cases) if (S.seenRooms.has(L) || S.scanned[L] || CB.mobs.some((m) => m.x === x && m.z === z) || Math.abs(x - S.x) + Math.abs(z - S.z) <= 3) { C.vis.add(`${x},${z}`); (C.rooms[L] = C.rooms[L] || []).push([x, z]); }
    CC = C; return C;
  }
function icoRejeton(x,y,col,eye){cg.save();cg.translate(x,y);cg.strokeStyle=col;cg.fillStyle=col;cg.lineWidth=1.7;cg.lineCap='round';
  for(const s of[-1,1])for(let i=0;i<3;i++){cg.beginPath();cg.moveTo(s*3,(i-1)*3+2);cg.quadraticCurveTo(s*11,(i-1)*4-5,s*13,(i-1)*7+5);cg.stroke()}
  for(const s of[-1,1]){cg.beginPath();cg.moveTo(s*2.5,-7);cg.lineTo(s*7,-13);cg.lineTo(s*4.5,-15.5);cg.stroke()}
  cg.beginPath();cg.ellipse(0,4,5.5,7.5,0,0,7);cg.fill();cg.beginPath();cg.ellipse(0,-6,4,4.2,0,0,7);cg.fill();
  cg.fillStyle=eye;cg.fillRect(-2.6,-7.5,1.8,1.8);cg.fillRect(.8,-7.5,1.8,1.8);cg.restore()}
function icoCarcasse(x,y,col,eye){cg.save();cg.translate(x,y);cg.strokeStyle=col;cg.fillStyle=col;cg.lineCap='round';
  cg.beginPath();cg.arc(2,-11,4.5,0,7);cg.fill();cg.beginPath();cg.moveTo(-5,-6);cg.quadraticCurveTo(1,-9,6,-5);cg.lineTo(5,6);cg.lineTo(-4,6);cg.closePath();cg.fill();
  cg.lineWidth=2.4;cg.beginPath();cg.moveTo(-2,6);cg.lineTo(-4,14);cg.moveTo(3,6);cg.lineTo(5,14);cg.stroke();
  cg.lineWidth=2;for(const s of[-1,1]){cg.beginPath();cg.moveTo(s*5,-5);cg.quadraticCurveTo(s*10,3,s*9,11);cg.stroke();cg.lineWidth=1.2;for(const o of[-1.5,0,1.5]){cg.beginPath();cg.moveTo(s*9,11);cg.lineTo(s*9+o*1.6,15.5);cg.stroke()}cg.lineWidth=2}
  cg.fillStyle=eye;cg.beginPath();cg.arc(3.5,-11.5,1.3,0,7);cg.fill();cg.restore()}
function pathArrow(pts,col,dash,t,w=3,alpha=1){if(pts.length<2)return;cg.save();cg.globalAlpha=alpha;cg.strokeStyle=col;cg.lineWidth=w;cg.lineJoin='round';cg.shadowColor=col;cg.shadowBlur=8;
  cg.setLineDash(dash?[8,6]:[]);cg.lineDashOffset=-t*26;cg.beginPath();pts.forEach(([x,y],i)=>i?cg.lineTo(x,y):cg.moveTo(x,y));cg.stroke();cg.setLineDash([]);
  const[a,b]=pts[pts.length-2],[c,d]=pts[pts.length-1],an=Math.atan2(d-b,c-a),k=11+Math.sin(t*6)*2;cg.fillStyle=col;cg.beginPath();cg.moveTo(c,d);cg.lineTo(c-k*Math.cos(an-.45),d-k*Math.sin(an-.45));cg.lineTo(c-k*Math.cos(an+.45),d-k*Math.sin(an+.45));cg.fill();
  if(!dash){// une impulsion qui court le long de l'attaque
    let L=0;const seg=[];for(let i=1;i<pts.length;i++){const l=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);seg.push(l);L+=l}let u=((t*1.4)%1)*L;
    for(let i=1;i<pts.length;i++){if(u<=seg[i-1]){const f=u/seg[i-1],x=pts[i-1][0]+(pts[i][0]-pts[i-1][0])*f,y=pts[i-1][1]+(pts[i][1]-pts[i-1][1])*f;cg.fillStyle='#ffffff';cg.beginPath();cg.arc(x,y,3,0,7);cg.fill();break}u-=seg[i-1]}}
  cg.restore()}
  function icoSentinelle(x, y, col, eye) {
    cg.save(); cg.translate(x, y); cg.strokeStyle = col; cg.fillStyle = col; cg.lineWidth = 2.4;
    cg.beginPath(); cg.moveTo(-6, -8); cg.lineTo(6, -8); cg.lineTo(9, 0); cg.lineTo(5, 8); cg.lineTo(-5, 8); cg.lineTo(-9, 0); cg.closePath(); cg.fill();
    for (const s of [-1, 1]) { cg.beginPath(); cg.moveTo(s * 11, -5); cg.lineTo(s * 11, 9); cg.stroke(); }
    cg.fillStyle = eye; cg.beginPath(); cg.arc(0, 0, 3, 0, 7); cg.fill(); cg.restore();
  }
  function intentPts(I, st) { const pts = I.path.map(([x, z], i) => (i === 0 ? mobDot(I.m) : cpos(x, z))); if (I.atk) pts.push(cpos(st.px, st.pz)); if (I.bang) pts.push(doorMid(X.R.portes[I.bang])); return pts; }
function pill(x,y,txt,bg,fg){cg.font='bold 12px "Chakra Petch",sans-serif';const w=cg.measureText(txt).width+12;cg.fillStyle=bg;cg.beginPath();cg.roundRect(x-w/2,y-9,w,18,9);cg.fill();cg.fillStyle=fg;cg.fillText(txt,x,y+.5)}
function drawCbt(){const{N,R,CB,S}=X,DOORS=R.portes,zones=N.zones,alive=()=>CB.mobs;let nAtk=0;const C=cbtCache(),st=C.st,t=performance.now()/1000;cg.drawImage(cbBg,0,0,600,600);
  cg.textAlign='center';cg.textBaseline='middle';
  // salles teintées et leur nom
  for(const L in C.rooms){const seen=S.seenRooms.has(L);for(const[x,z]of C.rooms[L]){const X0=CO+(x-vx)*CS,Z=CO+(z-vz)*CS;cg.fillStyle=`rgba(${RT[zones[L].t]},${seen?.15:.06})`;cg.fillRect(X0+1,Z+1,CS-2,CS-2)}
    const cs=zones[L].cases,c=cs.reduce((a,v)=>[a[0]+v[0]/cs.length,a[1]+v[1]/cs.length],[0,0]);if(!'cd'.includes(zones[L].t)){cg.font='600 10px "Chakra Petch",sans-serif';cg.fillStyle=`rgba(${RT[zones[L].t]},.55)`;cg.fillText(zones[L].nom.toUpperCase(),cpos(...c)[0],cpos(...c)[1]+20)}}
  // parois lumineuses
  cg.save();cg.strokeStyle='rgba(244, 183, 97,.85)';cg.lineWidth=2.6;cg.shadowColor='rgba(242, 166, 79,.7)';cg.shadowBlur=6;cg.beginPath();
  for(const k of C.vis){const[x,z]=k.split(',').map(Number),X0=CO+(x-vx)*CS,Z=CO+(z-vz)*CS;for(let d=0;d<4;d++){const[dx,dz]=DIRS[d];if(R.arete(x,z,x+dx,z+dz)!=='mur')continue;const sg=[[X0,Z,X0+CS,Z],[X0+CS,Z,X0+CS,Z+CS],[X0,Z+CS,X0+CS,Z+CS],[X0,Z,X0,Z+CS]][d];cg.moveTo(sg[0],sg[1]);cg.lineTo(sg[2],sg[3])}}
  cg.stroke();cg.restore();
  // portes
  for(const k in DOORS){const D=DOORS[k];if(!C.vis.has(D.a.join(','))&&!C.vis.has(D.b.join(',')))continue;const[mx,my]=doorMid(D),hor=D.a[1]===D.b[1];
    const shut=st.fermees.has(k)&&!D.casse,planned=shut&&!CB.fermees.has(k),hv=CB.hk===k&&C.doors.has(k)&&st.pa>=1&&!CB.mode;cg.save();cg.translate(mx,my);if(hor)cg.rotate(Math.PI/2);
    if(D.casse){cg.strokeStyle='#f75341';cg.lineWidth=2;cg.beginPath();cg.moveTo(-14,-4);cg.lineTo(-6,3);cg.lineTo(-2,-3);cg.moveTo(14,4);cg.lineTo(6,-3);cg.lineTo(2,3);cg.stroke()}
    else if(D.verrou){cg.fillStyle='#f75341';cg.fillRect(-18,-3,36,6);cg.fillStyle='#ffffff';cg.font='9px sans-serif';cg.fillText('⊘',0,-10)}
    else if(shut||hv){// battants : fermés, ou qui se ferment en aperçu
      const k2=hv&&!shut?Math.min(1,((t*1.1)%1.6)/1):1,o=(1-k2)*14;cg.fillStyle=hv&&!shut?'rgba(249, 209, 149,.85)':planned?'#f9d195':'#f4b761';
      cg.fillRect(-18-o,-5,18,10);cg.fillRect(o,-5,18,10);cg.strokeStyle='rgba(0, 0, 0,.5)';cg.lineWidth=1;for(let i=-14;i<18;i+=6){cg.beginPath();cg.moveTo(i-o*Math.sign(i||1),-5);cg.lineTo(i+4-o*Math.sign(i||1),5);cg.stroke()}
      if(shut&&CB.resiste[k]===1){cg.fillStyle='#f75341';cg.fillRect(-3,-6,6,12)}}
    else{cg.strokeStyle='rgba(244, 183, 97,.55)';cg.lineWidth=2;cg.strokeRect(-18,-4,8,8);cg.strokeRect(10,-4,8,8);
      if(C.doors.has(k)&&st.pa>=1&&!CB.mode){cg.strokeStyle=`rgba(249, 209, 149,${.5+.4*Math.sin(t*5)})`;cg.lineWidth=2;cg.beginPath();cg.arc(0,0,14+Math.sin(t*5)*1.5,0,7);cg.stroke()}}
    cg.restore();if(hv&&!shut)pill(mx,my-24,'Fermer · 1 PA','rgba(249, 209, 149,.95)','#180f07')}
  // cases de recul, leurre
  if(!CB.mode&&st.pa>=1)for(const[nx,nz]of C.rec){const[x,y]=cpos(nx,nz),hv=CB.hc&&CB.hc[0]===nx&&CB.hc[1]===nz;cg.save();cg.strokeStyle=`rgba(249, 209, 149,${hv?.95:.5})`;cg.setLineDash([5,4]);cg.lineDashOffset=-t*12;cg.lineWidth=hv?2:1.3;cg.beginPath();cg.roundRect(x-22,y-22,44,44,6);cg.stroke();cg.restore();
    const an=Math.atan2(y-cpos(st.px,st.pz)[1],x-cpos(st.px,st.pz)[0]);cg.save();cg.translate(x,y);cg.rotate(an);cg.fillStyle=`rgba(249, 209, 149,${hv?.95:.6})`;cg.beginPath();cg.moveTo(8,0);cg.lineTo(-4,-6);cg.lineTo(-4,6);cg.fill();cg.restore();
    cg.font='10px "Chakra Petch",sans-serif';cg.fillStyle=`rgba(249, 209, 149,${hv?.95:.6})`;cg.fillText(hv?'reculer · 1 PA':'reculer',x,y+16)}
  if(CB.mode==='leurre')for(const k of C.vis){const[x,z]=k.split(',').map(Number),d=Math.abs(x-st.px)+Math.abs(z-st.pz);if(d<2||d>5)continue;const[X0,Y]=cpos(x,z),hv=CB.hc&&CB.hc[0]===x&&CB.hc[1]===z;
    cg.strokeStyle=`rgba(165, 207, 200,${hv?.95:.4})`;cg.lineWidth=hv?2:1;cg.strokeRect(X0-24,Y-24,48,48);if(hv){for(let r=6;r<24;r+=8){cg.beginPath();cg.arc(X0,Y,r+(t*12)%8,0,7);cg.stroke()}}}
  if(st.leurre){const[x,y]=cpos(...st.leurre);cg.strokeStyle='#a5cfc8';cg.lineWidth=2;for(let r=6;r<30;r+=8){cg.globalAlpha=1-r/30;cg.beginPath();cg.arc(x,y,r+(t*14)%8,0,7);cg.stroke()}cg.globalAlpha=1;cg.fillStyle='#a5cfc8';cg.fillRect(x-3,y-3,6,6)}
  // aperçu : ce qu'elles feraient si tu fermais cette porte
  if(C.alt){for(const I of C.alt.intentions)pathArrow(intentPts(I,C.alt),I.atk?'#f88f7a':'#b5d8b6',true,t,2,.75);
    const[mx,my]=doorMid(DOORS[CB.hk]),dv=C.alt.degats-st.degats;pill(mx,my+24,dv<0?'visière : '+dv+' points':'aucun coup évité',dv<0?'rgba(96, 134, 103,.95)':'rgba(59, 50, 41,.95)','#ffffff')}
  // intentions animées
  for(const I of st.intentions){const pts=intentPts(I,st),col=I.atk?'#f75341':I.lost?'#796e5c':I.txt.startsWith('suit')?'#a5cfc8':'#c9cc9a';pathArrow(pts,col,!I.atk,t,C.alt?2:3,C.alt?.35:1);
    if(I.atk){const[x,y]=cpos(st.px,st.pz);const p=1+Math.sin(t*8)*.08;cg.save();cg.translate(x+26,y-24-20*nAtk++);cg.scale(p,p);pill(0,0,'−'+I.degats,'#f75341','#ffffff');cg.restore()}
    if(I.bang){const[x,y]=doorMid(DOORS[I.bang]);cg.save();cg.translate(x,y-18);cg.rotate(t*2);cg.strokeStyle='#f75341';cg.lineWidth=2;for(let i=0;i<8;i++){const a=i/8*Math.PI*2,r=i%2?5:9;cg.beginPath();cg.moveTo(0,0);cg.lineTo(Math.cos(a)*r,Math.sin(a)*r);cg.stroke()}cg.restore()}}
  // Kael, sa lampe
  {const[x,y]=cpos(st.px,st.pz);cg.save();cg.translate(x,y);cg.rotate(-S.yawT);const gr=cg.createRadialGradient(0,0,4,0,-40,46);gr.addColorStop(0,'rgba(255, 240, 206,.35)');gr.addColorStop(1,'rgba(255, 240, 206,0)');cg.fillStyle=gr;cg.beginPath();cg.moveTo(0,0);cg.arc(0,0,48,-Math.PI/2-.45,-Math.PI/2+.45);cg.closePath();cg.fill();
    cg.fillStyle='#fff4d6';cg.shadowColor='#f4b761';cg.shadowBlur=12;cg.beginPath();cg.moveTo(0,-14);cg.lineTo(10,10);cg.lineTo(0,5);cg.lineTo(-10,10);cg.fill();cg.restore();
    cg.strokeStyle=`rgba(249, 209, 149,${.4+.3*Math.sin(t*3)})`;cg.lineWidth=1.5;cg.beginPath();cg.arc(x,y,18,0,7);cg.stroke();cg.font='bold 11px "Chakra Petch",sans-serif';cg.fillStyle='#f9d195';cg.fillText('KAEL',x,y+27)}
  // créatures
  for(const m of alive()){const[x,y]=mobDot(m),dead=st.morts.has(m.id),hov=CB.hover===m,can=C.can.has(m.id)&&st.pa>=1&&!CB.mode,stun=st.aveugles.has(m.id)&&!dead;
    cg.globalAlpha=dead?.35:1;cg.fillStyle='rgba(14, 14, 10,.88)';cg.beginPath();cg.arc(x,y,17,0,7);cg.fill();
    cg.strokeStyle=hov&&can?'#ffffff':can?'#f88e6d':'#8e8f6d';cg.lineWidth=hov?2.5:1.5;cg.beginPath();cg.arc(x,y,17,0,7);cg.stroke();
    m.type==='rejeton'?icoRejeton(x,y+1,'#bebf8f','#ffffff'):m.type==='carcasse'?icoCarcasse(x,y+1,'#d8cfac','#f4b47e'):icoSentinelle(x,y,'#abaea8','#f75341');
    // vie : une encoche par tir ; en clair, ce que le plan enlève
    {const w=36,q=v=>w*Math.max(0,v)/m.e.pvMax;cg.fillStyle='rgba(255, 255, 255,.18)';cg.fillRect(x-w/2,y-27,w,5);cg.fillStyle='rgba(254, 231, 197,.6)';cg.fillRect(x-w/2,y-27,q(m.pv),5);cg.fillStyle='#f88e6d';cg.fillRect(x-w/2,y-27,q(st.pv[m.id]),5);
      cg.fillStyle='#0a0806';for(let v=CB.tir;v<m.e.pvMax;v+=CB.tir)cg.fillRect(x-w/2+q(v)-.5,y-27,1,5)}
    pill(x+16,y+15,m.lettre,'rgba(35, 35, 24,.95)','#f3f1d4');
    if(stun){cg.save();cg.translate(x,y);cg.rotate(t*1.5);cg.fillStyle='#fff6c8';for(let i=0;i<4;i++){cg.rotate(Math.PI/2);cg.beginPath();cg.arc(21,0,2.2,0,7);cg.fill()}cg.restore();cg.font='10px "Chakra Petch",sans-serif';cg.fillStyle='#fff6c8';cg.fillText('aveuglé',x,y+30)}
    if(hov&&can){cg.save();cg.translate(x,y);cg.rotate(t*1.2);cg.strokeStyle='#ffffff';cg.lineWidth=1.5;for(let i=0;i<4;i++){cg.rotate(Math.PI/2);cg.beginPath();cg.moveTo(19,0);cg.lineTo(26,0);cg.stroke()}cg.restore();pill(x,y-38,'Tirer · 1 PA','#ffffff','#280b08')}
    if(dead){cg.strokeStyle='#f75341';cg.lineWidth=2.5;cg.beginPath();cg.moveTo(x-11,y-11);cg.lineTo(x+11,y+11);cg.moveTo(x+11,y-11);cg.lineTo(x-11,y+11);cg.stroke()}cg.globalAlpha=1}
  // balayage
  const sy=((t*.35)%1)*600,sg=cg.createLinearGradient(0,sy-40,0,sy);sg.addColorStop(0,'rgba(161, 188, 205,0)');sg.addColorStop(1,'rgba(161, 188, 205,.07)');cg.fillStyle=sg;cg.fillRect(0,sy-40,600,40)}
  function viser(e) {
    const r = cc.getBoundingClientRect(), x0 = (e.clientX - r.left) / r.width * 600, y0 = (e.clientY - r.top) / r.height * 600;
    for (const m of X.CB.mobs) { const [x, y] = mobDot(m); if (Math.hypot(x - x0, y - y0) < 18) return { m }; }
    const vis = cbtCache().vis;
    for (const k in X.R.portes) { const D = X.R.portes[k]; if (!vis.has(D.a.join(',')) && !vis.has(D.b.join(','))) continue; const [x, y] = doorMid(D); if (Math.hypot(x - x0, y - y0) < 16) return { k }; }
    return { cell: [Math.floor((x0 - CO) / CS) + vx, Math.floor((y0 - CO) / CS) + vz] };
  }
  return { cadrer, dessiner: drawCbt, viser, oublier() { CC = { key: '' }; } };
}
