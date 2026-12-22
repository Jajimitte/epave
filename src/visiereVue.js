// Vue visière : le HTML et le CSS du casque (visière, jauges, minicarte, combat à temps figé).
// Posés dans un Shadow DOM par src/visiere.js : rien ne déborde sur le reste du jeu.
// --tx suit la taille du texte choisie dans les Options.

export const CSS = `:host{--amb:#ffb347;--amb2:#ffcf8a;--red:#ff4a3a;--ivo:#efe6d6;--mute:#a2947d;--vio:#dfe6b8;--tx:1;position:absolute;inset:0;display:block;font:16px/1.5 'IBM Plex Sans',sans-serif;color:var(--ivo)}
*{box-sizing:border-box;min-width:0}
#app{outline:none;touch-action:manipulation;position:absolute;inset:0;overflow:hidden;user-select:none}
canvas#gl,canvas#cracks{position:absolute;inset:0;width:100%;height:100%;display:block}
canvas#cracks{pointer-events:none}
#visor{position:absolute;inset:0;pointer-events:none;background:
 radial-gradient(ellipse 75% 70% at 50% 48%,transparent 55%,rgba(255,150,40,.10) 78%,rgba(255,140,30,.22) 100%),
 linear-gradient(115deg,transparent 30%,rgba(255,230,190,.045) 38%,transparent 44%,transparent 70%,rgba(255,230,190,.03) 74%,transparent 78%)}
#flash{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 50%,rgba(255,40,20,.0),rgba(255,30,10,.55));opacity:0}
svg#helmet{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#hud{position:absolute;inset:0;pointer-events:none;font-family:'Chakra Petch',sans-serif;color:var(--amb);text-shadow:0 0 6px rgba(255,160,50,.45)}
#hud.glitch{animation:gl .32s steps(3) 1}
@keyframes gl{0%{transform:translate(3px,-2px);filter:hue-rotate(-20deg)}33%{transform:translate(-4px,2px);opacity:.6}66%{transform:translate(2px,1px)}100%{transform:none}}
#hud.dead{opacity:.25}
#hud{transition:opacity .35s}#app.frozen #hud{opacity:.22}
.pe{pointer-events:auto}
#top{position:absolute;top:3.2%;left:50%;transform:translateX(-50%);text-align:center;width:min(440px,60vw)}
#compass{position:relative;height:26px;overflow:hidden;border-bottom:1px solid rgba(255,179,71,.5);
 -webkit-mask:linear-gradient(90deg,transparent,#000 25%,#000 75%,transparent);mask:linear-gradient(90deg,transparent,#000 25%,#000 75%,transparent)}
#cstrip{position:absolute;top:2px;left:0;white-space:nowrap;font-weight:700;font-size:calc(15px*var(--tx))}
#cstrip span{display:inline-block;width:60px;text-align:center}
#cstrip i{display:inline-block;width:60px;text-align:center;font-style:normal;opacity:.45}
#compass::after{content:'';position:absolute;left:50%;bottom:0;border:5px solid transparent;border-bottom-color:var(--amb);transform:translateX(-50%)}
#obj{margin-top:6px;font-size:calc(15px*var(--tx));color:var(--amb2);font-weight:600}
#room{font-size:calc(13px*var(--tx));color:var(--mute);letter-spacing:.02em}
#stats{position:absolute;top:7%;left:5%;width:200px;isolation:isolate;font-size:calc(14px*var(--tx))}
.st{margin-bottom:9px}
.st b{display:flex;justify-content:space-between;font-weight:600}
.bar{height:6px;background:rgba(255,179,71,.15);border:1px solid rgba(255,179,71,.35);margin-top:3px;clip-path:polygon(0 0,100% 0,96% 100%,0 100%)}
.bar i{display:block;height:100%;background:var(--amb);box-shadow:0 0 8px var(--amb);transition:width .25s}
.st.low b{color:var(--red)}.st.low .bar i{background:var(--red);box-shadow:0 0 8px var(--red)}
#mapw{position:absolute;top:6%;right:5%;text-align:right}
#map{width:190px;height:190px;border:1px solid rgba(255,179,71,.45);background:rgba(10,7,3,.55);border-radius:6px;cursor:pointer;display:block}
#maphint{font-size:calc(12px*var(--tx));color:var(--mute);margin-top:3px}
#radio{position:absolute;left:5%;bottom:7%;width:min(440px,44vw);background:linear-gradient(180deg,rgba(20,12,5,.78),rgba(10,6,2,.85));border:1px solid rgba(255,179,71,.4);border-left:3px solid var(--amb);padding:10px 14px;border-radius:4px;display:none;text-shadow:none}
#radio .who{font-size:calc(13px*var(--tx));font-weight:700;letter-spacing:.04em;display:flex;align-items:center;gap:8px}
#radio .who::before{content:'';width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor;animation:bl 1s infinite}
@keyframes bl{50%{opacity:.3}}
#radio .txt{font:calc(16px*var(--tx))/1.5 'IBM Plex Sans',sans-serif;color:var(--ivo);margin-top:4px;min-height:24px}
#radio.k .who{color:var(--ivo)}#radio.k .txt{font-style:italic;color:#ddd3c0}
#radio.x .who{color:var(--vio)}#radio.x .txt{color:#eef2d4;animation:gl 1.4s infinite}
#radio .ch{display:flex;flex-direction:column;gap:6px;margin-top:8px}
#radio .more{position:absolute;right:10px;bottom:6px;font-size:calc(12px*var(--tx));color:var(--mute)}
button{font:600 calc(15px*var(--tx)) 'Chakra Petch',sans-serif;color:var(--ivo);background:rgba(40,22,8,.85);border:1px solid rgba(255,179,71,.55);border-radius:4px;min-height:44px;padding:0 14px;cursor:pointer;text-align:left}
button:hover{background:rgba(80,44,14,.9);border-color:var(--amb)}
button:focus-visible{outline:2px solid var(--amb);outline-offset:2px}
#pad{position:absolute;bottom:5.5%;left:50%;transform:translateX(-50%);display:grid;grid-template-columns:repeat(3,48px);gap:6px}
#pad button{width:48px;height:48px;padding:0;text-align:center;font-size:calc(20px*var(--tx))}
#pad .sp{visibility:hidden}
#acts{position:absolute;bottom:5%;right:5%;display:flex;flex-direction:column;gap:6px;align-items:flex-end}
#acts .row{display:flex;gap:6px}
#acts button{font-size:calc(14px*var(--tx));min-width:44px}
#acts button small{color:var(--mute);font-weight:500;margin-left:4px}
#acts button.on{border-color:var(--amb);box-shadow:0 0 10px rgba(255,179,71,.35) inset}
#scanp{position:absolute;right:5%;top:calc(6% + 226px);bottom:calc(5% + 210px);overflow:hidden;width:280px;display:none}
.sr{background:rgba(10,6,2,.75);border:1px solid rgba(255,179,71,.3);border-radius:4px;padding:6px 9px;margin-bottom:6px;font-size:calc(13px*var(--tx));text-shadow:none}
.sr b{display:block;font-size:calc(14px*var(--tx))}
.sr canvas{display:block;width:100%;height:22px;margin-top:3px}
.sr.orga{border-color:rgba(195,207,134,.6);color:#dfe6b8}.sr.meca{border-color:rgba(111,214,224,.55);color:#bdeef3}
.sr.humain{border-color:rgba(255,207,138,.7);color:var(--amb2)}.sr.danger{box-shadow:inset 3px 0 0 var(--red)}.sr.vide{color:var(--mute)}
#ret{position:absolute;left:50%;top:50%;width:22px;height:22px;transform:translate(-50%,-50%);pointer-events:none}
#ret::before,#ret::after{content:'';position:absolute;background:rgba(255,190,90,.7)}
#ret::before{left:10px;top:3px;width:2px;height:16px}#ret::after{top:10px;left:3px;height:2px;width:16px}
#lock{position:absolute;border:2px solid var(--red);pointer-events:none;display:none;
 -webkit-mask:linear-gradient(#000 0 0) top left/12px 12px no-repeat,linear-gradient(#000 0 0) top right/12px 12px no-repeat,linear-gradient(#000 0 0) bottom left/12px 12px no-repeat,linear-gradient(#000 0 0) bottom right/12px 12px no-repeat;
 mask:linear-gradient(#000 0 0) top left/12px 12px no-repeat,linear-gradient(#000 0 0) top right/12px 12px no-repeat,linear-gradient(#000 0 0) bottom left/12px 12px no-repeat,linear-gradient(#000 0 0) bottom right/12px 12px no-repeat}
#lock span{position:absolute;top:-20px;left:0;font-size:calc(12px*var(--tx));color:var(--red);white-space:nowrap}
#hov{position:absolute;border:1.5px solid var(--amb);pointer-events:none;display:none;
 -webkit-mask:linear-gradient(#000 0 0) top left/10px 10px no-repeat,linear-gradient(#000 0 0) top right/10px 10px no-repeat,linear-gradient(#000 0 0) bottom left/10px 10px no-repeat,linear-gradient(#000 0 0) bottom right/10px 10px no-repeat;
 mask:linear-gradient(#000 0 0) top left/10px 10px no-repeat,linear-gradient(#000 0 0) top right/10px 10px no-repeat,linear-gradient(#000 0 0) bottom left/10px 10px no-repeat,linear-gradient(#000 0 0) bottom right/10px 10px no-repeat}
#tip{position:absolute;pointer-events:none;display:none;font-size:calc(14px*var(--tx));background:rgba(10,6,2,.8);border:1px solid rgba(255,179,71,.45);padding:4px 9px;border-radius:3px;white-space:nowrap}
#tip small{display:block;color:var(--mute);font-size:calc(12px*var(--tx))}
.mk{position:absolute;width:10px;height:10px;border:1.5px solid var(--amb);transform:translate(-50%,-50%) rotate(45deg);pointer-events:none;opacity:.75;animation:mk 1.6s infinite}
@keyframes mk{50%{opacity:.3}}
.warn{position:absolute;top:50%;font-size:calc(22px*var(--tx));color:var(--red);font-weight:700;display:none;transform:translateY(-50%);animation:bl .5s infinite}
#wl{left:12%}#wr{right:12%}#wb{top:auto;bottom:22%;left:50%;transform:translateX(-50%)}
#toast{position:absolute;top:20%;left:50%;transform:translateX(-50%);font-size:calc(16px*var(--tx));font-weight:600;color:var(--amb2);opacity:0;transition:opacity .3s;text-align:center}
#help{position:absolute;bottom:3.2%;left:50%;transform:translateX(-50%);font:calc(12px*var(--tx)) 'IBM Plex Sans',sans-serif;color:var(--mute);white-space:nowrap;text-shadow:none}
.ov{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(3,2,1,.72);z-index:5}
.ov.on{display:flex;animation:ovIn .3s ease-out}.ov.on .doc{animation:docIn .35s cubic-bezier(.2,.8,.2,1)}
@keyframes ovIn{from{opacity:0}}@keyframes docIn{from{transform:translateY(12px) scale(.98);opacity:0}}
.doc{width:min(620px,90vw);max-height:80vh;overflow:auto;background:linear-gradient(180deg,rgba(28,17,7,.95),rgba(12,8,3,.97));border:1px solid rgba(255,179,71,.5);border-top:3px solid var(--amb);padding:22px 26px;border-radius:4px}
.doc h2{font:700 calc(24px*var(--tx))/1.15 'Chakra Petch',sans-serif;color:var(--amb);margin:0 0 2px}
.doc .meta{font-size:calc(13px*var(--tx));color:var(--mute);margin-bottom:14px}
.doc p{margin:0 0 10px;max-width:62ch}
.doc .act{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
@media (max-width:760px){#stats{width:150px;font-size:calc(12px*var(--tx))}#map{width:130px;height:130px}#scanp{width:200px;top:calc(6% + 165px)}#radio{width:60vw}#help{display:none}}
#bag{position:absolute;top:calc(7% + 150px);left:5%;width:220px;font:calc(13px*var(--tx)) 'IBM Plex Sans',sans-serif;color:var(--ivo);text-shadow:none;background:rgba(10,6,2,.55);border:1px solid rgba(255,179,71,.25);border-radius:4px;padding:6px 9px}
#bag div{display:flex;flex-wrap:wrap;gap:2px 10px}#bag .col{margin-top:4px;padding-top:4px;border-top:1px solid rgba(255,179,71,.2);color:var(--amb2)}#bag b{color:var(--amb)}
#loot{position:absolute;left:50%;top:26%;transform:translate(-50%,-10px);min-width:260px;background:linear-gradient(180deg,rgba(28,17,7,.94),rgba(12,8,3,.94));border:1px solid rgba(255,179,71,.5);border-top:3px solid var(--amb);padding:10px 16px;border-radius:4px;opacity:0;transition:opacity .3s,transform .3s;text-shadow:none;font:calc(15px*var(--tx)) 'IBM Plex Sans',sans-serif}
#loot.on{opacity:1;transform:translate(-50%,0)}#loot b{display:block;font:700 calc(16px*var(--tx)) 'Chakra Petch',sans-serif;color:var(--amb);margin-bottom:4px}
#loot .l{padding:1px 0}#loot .mat{color:var(--ivo)}#loot .obj{color:var(--amb2)}#loot .rare{color:#dfe6b8}#loot .plan{color:#8fd8ff;font-weight:600}
.sr.secret{border-color:rgba(111,214,224,.7);color:#bdeef3}
#cbtbar{position:absolute;top:40%;left:0;right:0;text-align:center;font:400 clamp(calc(34px*var(--tx)),6vw,64px)/1 'Saira Stencil One',sans-serif;color:var(--red);text-shadow:0 0 20px rgba(255,60,40,.6);opacity:0;transform:scale(1.2);transition:opacity .25s,transform .25s;pointer-events:none}
#cbtbar.on{opacity:1;transform:none}
#cbtbar{padding:16px 0 12px;letter-spacing:.08em;background:linear-gradient(90deg,transparent,rgba(110,8,0,.5) 22%,rgba(110,8,0,.5) 78%,transparent);border-top:1px solid rgba(255,74,58,.0);clip-path:inset(0 50% 0 50%);transition:opacity .25s,transform .25s,clip-path .35s cubic-bezier(.2,.8,.2,1)}
#cbtbar.on{clip-path:inset(0 0 0 0)}
#cbtbar::after{content:attr(data-sub);display:block;font:600 calc(14px*var(--tx)) 'Chakra Petch',sans-serif;letter-spacing:.35em;color:#9fdcff;margin-top:8px;text-shadow:0 0 10px rgba(120,200,255,.6)}
#cbtbar.calm{color:#9fdcff;text-shadow:0 0 20px rgba(120,200,255,.5);background:linear-gradient(90deg,transparent,rgba(8,40,60,.5) 22%,rgba(8,40,60,.5) 78%,transparent);font-size:clamp(24px,4vw,40px)}
#cbtbar.calm::after{color:var(--amb2)}
#cbt{position:absolute;inset:0;z-index:4;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 50%,rgba(4,12,20,.3),rgba(2,4,8,.74));opacity:0;visibility:hidden;pointer-events:none;transition:opacity .35s,visibility 0s .35s}
#cbt.on{opacity:1;visibility:visible;pointer-events:auto;transition:opacity .35s}
#cbt .cwrap{transform:scale(.96) translateY(10px);transition:transform .45s cubic-bezier(.2,.8,.2,1)}#cbt.on .cwrap{transform:none}
.clegend{display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-top:7px;font:500 calc(12px*var(--tx)) 'Chakra Petch',sans-serif;color:#9fb8c8}.clegend i{display:inline-block;width:16px;height:3px;margin-right:5px;vertical-align:middle;border-radius:2px;box-shadow:0 0 6px currentColor}
.cwrap{display:flex;gap:18px;align-items:stretch;max-width:96%;max-height:94%}
.cmapw{display:flex;flex-direction:column;align-items:center}
.ctitle{font:600 calc(14px*var(--tx)) 'Chakra Petch',sans-serif;color:#9fdcff;margin-bottom:6px;letter-spacing:.12em;text-transform:uppercase;text-shadow:0 0 10px rgba(120,200,255,.5)}
.ctitle::before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;background:#9fdcff;box-shadow:0 0 8px #9fdcff;margin-right:8px;animation:bl 1.2s infinite}
#cmap{width:min(76vh,52vw);height:min(76vh,52vw);background:#03070b;border:1px solid rgba(120,190,255,.45);border-radius:8px;box-shadow:0 0 30px rgba(80,160,255,.15),inset 0 0 40px rgba(0,0,0,.6)}
#cpanel{width:340px;max-height:90vh;overflow:auto;background:linear-gradient(180deg,rgba(28,17,7,.95),rgba(12,8,3,.96));border:1px solid rgba(255,179,71,.45);border-top:3px solid var(--red);border-radius:4px;padding:14px 16px;font-size:calc(14px*var(--tx))}
#cpanel h2{font:700 calc(22px*var(--tx)) 'Chakra Petch',sans-serif;color:var(--amb);margin:0 0 4px}#cpanel h3{font:600 calc(14px*var(--tx)) 'Chakra Petch',sans-serif;color:var(--mute);margin:12px 0 4px}
#cpanel .hint{color:var(--mute);margin:0 0 6px;font-size:calc(13px*var(--tx))}#cpanel .hint.mode{color:#9fdcff}
#cpanel .pa{display:flex;align-items:center;gap:6px;font-weight:600}#cpanel .pa span{margin-right:6px}
#cpanel .pa i{width:16px;height:16px;border-radius:50%;background:var(--amb);box-shadow:0 0 8px var(--amb)}#cpanel .pa i.used{background:transparent;box-shadow:none;border:2px solid rgba(255,179,71,.4)}
#cpanel .pred{margin-top:8px;padding:6px 8px;border-radius:3px;background:rgba(127,194,155,.12);color:#bfe6cd}#cpanel .pred.bad{background:rgba(255,74,58,.14);color:#ffb3a8}
#cpanel ul,#cpanel ol{margin:0;padding-left:18px}#cpanel li{margin:2px 0}#cpanel li.atk{color:#ff8a7a}#cpanel li.ok{color:#bfe6cd}#cpanel li.mute{color:var(--mute);list-style:none;margin-left:-18px}
#cpanel .btns{display:flex;flex-direction:column;gap:5px}#cpanel .btns button{font-size:calc(14px*var(--tx))}
#cpanel button:disabled{opacity:.4;cursor:default}
#cpanel .go{display:flex;gap:8px;margin-top:12px}#cpanel .go button{flex:1;text-align:center}#cpanel .go .main{background:#6a2a10;border-color:var(--red)}
@media (max-width:900px) and (min-height:521px){.cwrap{flex-direction:column;overflow:auto}#cmap{width:min(90vw,60vh);height:min(90vw,60vh)}#cpanel{width:min(90vw,520px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
#cpanel .go.haut{margin-top:8px;position:sticky;top:-14px;z-index:1;padding:6px 0;background:rgba(24,15,7,.96)}
/* Un voile sombre derrière les textes : lisibles même devant un néon. */
#stats::before,#top::before{content:'';position:absolute;z-index:-1;inset:-14px -26px;background:radial-gradient(closest-side,rgba(8,5,2,.72),rgba(8,5,2,.5) 60%,transparent);pointer-events:none}
#top{isolation:isolate}
#bUse{position:absolute;left:50%;bottom:calc(5.5% + 124px);transform:translateX(-50%);max-width:min(420px,60%);min-height:46px;padding:0 18px;font-size:calc(16px*var(--tx));border-color:var(--amb);background:rgba(58,34,8,.9);display:none}
#bUse.on{display:block}#bUse.mob{border-color:var(--red);background:rgba(70,16,8,.9)}#bUse small{color:var(--mute);margin-left:8px}
#acts button.sortie{border-color:rgba(143,224,176,.6);color:#cfeeda}
/* Téléphone couché : tout se resserre, rien ne se chevauche. */
@media (pointer:coarse){#help{display:none}}
@media (max-height:520px){
 #top{top:2%;width:38%}#obj{font-size:calc(12px*var(--tx));margin-top:2px}#room{font-size:calc(11px*var(--tx))}#compass{height:20px}#cstrip{font-size:12px}
 #stats{top:5%;left:4%;width:132px;font-size:calc(11px*var(--tx))}.st{margin-bottom:4px}.bar{height:4px;margin-top:1px}
 #bag{top:calc(5% + 92px);left:4%;width:150px;font-size:calc(11px*var(--tx));padding:3px 7px}
 #map{width:112px;height:112px}#mapw{right:4%;top:4%}#maphint{display:none}#scanp{right:calc(4% + 122px);top:18%;width:180px;bottom:110px}.sr{padding:3px 7px;font-size:11px}.sr b{font-size:12px}.sr canvas{height:12px}
 #bUse{bottom:calc(4% + 84px);min-height:42px;font-size:calc(13px*var(--tx))}#bUse small{display:none}
 #pad{left:4%;transform:none;bottom:4%}#radio{left:30%;bottom:4%;width:36%;padding:6px 10px}#radio .txt{font-size:calc(13px*var(--tx));line-height:1.35}
 #acts{right:4%;bottom:4%;gap:4px}#acts button{font-size:calc(12px*var(--tx));padding:0 8px;min-height:40px}#acts button small{display:none}
 #cmap{width:min(86vh,46vw);height:min(86vh,46vw)}.clegend{display:none}.ctitle{font-size:11px;margin-bottom:3px}.cwrap{gap:10px;flex-direction:row}#cpanel{width:min(46vw,360px);padding:8px 12px}#cpanel h2{font-size:17px}
}
`;

export const HTML = `<div id="app" tabindex="0" role="application" aria-label="Abordage, vue visière">
  <canvas id="gl"></canvas>
  <div id="visor"></div>
  <canvas id="cracks"></canvas>
  <div id="flash"></div>
  <svg id="helmet" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <radialGradient id="hg" cx="50%" cy="50%" r="70%"><stop offset="60%" stop-color="#0b0806"/><stop offset="100%" stop-color="#000"/></radialGradient>
      <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b4a2a"/><stop offset=".5" stop-color="#2a1d12"/><stop offset="1" stop-color="#8a5c2e"/></linearGradient>
    </defs>
    <path fill="url(#hg)" fill-rule="evenodd" d="M0 0H1000V1000H0Z M70 140 Q70 40 200 30 L800 30 Q930 40 930 140 L960 690 Q960 860 820 930 L620 975 Q500 990 380 975 L180 930 Q40 860 40 690 Z"/>
    <path fill="none" stroke="url(#rim)" stroke-width="5" d="M70 140 Q70 40 200 30 L800 30 Q930 40 930 140 L960 690 Q960 860 820 930 L620 975 Q500 990 380 975 L180 930 Q40 860 40 690 Z"/>
    <path fill="none" stroke="rgba(255,179,71,.18)" stroke-width="1.5" d="M95 150 Q95 62 210 55 L790 55 Q905 62 905 150 L932 685 Q932 840 805 905"/>
    <path fill="none" stroke="rgba(0,0,0,.6)" stroke-width="9" d="M62 140 Q62 30 200 22 L800 22 Q938 30 938 140 L968 690 Q968 868 824 938 L622 983 Q500 998 378 983 L176 938 Q32 868 32 690 Z" transform="translate(0 2)"/>
    <path fill="none" stroke="rgba(255,240,215,.10)" stroke-width="3" d="M150 70 Q300 45 470 44"/>
    <path fill="none" stroke="rgba(255,240,215,.06)" stroke-width="2" d="M60 300 Q55 480 70 640"/>
    <g fill="#2a1d12" stroke="rgba(255,190,110,.35)" stroke-width="1.2"><circle cx="135" cy="58" r="5"/><circle cx="865" cy="58" r="5"/><circle cx="52" cy="420" r="5"/><circle cx="948" cy="420" r="5"/><circle cx="120" cy="890" r="5"/><circle cx="880" cy="890" r="5"/><circle cx="500" cy="987" r="4"/></g>
  </svg>
  <div id="hud">
    <div id="top"><div id="compass"><div id="cstrip"></div></div><div id="obj"></div><div id="room"></div></div>
    <div id="stats">
      <div class="st" id="sv"><b><span>Visière</span><span id="vv">100 %</span></b><div class="bar"><i id="bv"></i></div></div>
      <div class="st" id="so"><b><span>Contamination</span><span id="vo">0 %</span></b><div class="bar"><i id="bo"></i></div></div>
      <div class="st" id="sb"><b><span>Batterie</span><span id="vb">80 %</span></b><div class="bar"><i id="bb"></i></div></div>
    </div>
    <div id="bag"></div><div id="loot"></div><div id="cbtbar"></div>
    <div id="mapw"><canvas id="map" class="pe" width="380" height="380" title="Clique une case connue pour y aller"></canvas><div id="maphint">Clique la carte pour t'y rendre</div></div>
    <div id="scanp"></div>
    <div id="ret"></div><div id="hov"></div><div id="tip"></div>
    <div id="mks"></div>
    <div id="toast"></div>
    <div id="radio" class="pe"><div class="who"></div><div class="txt"></div><div class="ch"></div><div class="more"></div></div>
    <div id="pad" class="pe">
      <span class="sp"></span><button id="bF" title="Avancer (Z / W / ↑)" aria-label="Avancer">▲</button><span class="sp"></span>
      <button id="bL" title="Tourner à gauche (Q / A / ←)" aria-label="Tourner à gauche">↶</button><button id="bB" title="Reculer (S / ↓)" aria-label="Reculer">▼</button><button id="bR" title="Tourner à droite (D / →)" aria-label="Tourner à droite">↷</button>
    </div>
    <button id="bUse" class="pe"></button>
    <div id="acts" class="pe">
      <div class="row"><button id="bScan">Résonance<small>R</small></button><button id="bLamp" class="on">Lampe<small>L</small></button></div>
      <div class="row"><button id="i1">Stimpak ×<span id="n1">0</span><small>1</small></button><button id="i2">Batterie ×<span id="n2">0</span><small>2</small></button></div>
      <div class="row"><button id="if" title="S'utilise pendant une embuscade">Fusée ×<span id="nf">0</span></button><button id="il" title="S'utilise pendant une embuscade">Leurre ×<span id="nl">0</span></button></div>
      <div class="row"><button id="bExit" class="sortie">Sortir par le sas</button></div>
    </div>
    <div id="help">Z/↑ avancer · S/↓ reculer · Q/← et D/→ tourner · souris : regarder · clic ou E : fouiller, attaquer · R résonance · L lampe · 1 stimpak · 2 batterie</div>
  </div>

  <div id="cbt"><div class="cwrap"><div class="cmapw"><div class="ctitle">Assistance tactique · le temps est figé</div><canvas id="cmap" width="600" height="600"></canvas><div class="clegend"><span><i style="background:#c3cf86"></i>déplacement</span><span><i style="background:#ff4a3a"></i>attaque</span><span><i style="background:#6fd6e0"></i>leurre</span><span><i style="background:#ffcf8a"></i>porte à fermer</span><span><i style="background:#8fe0b0"></i>aperçu</span></div></div><div id="cpanel"></div></div></div>
  <div class="ov" id="docov"><div class="doc" role="dialog" aria-modal="true" aria-labelledby="dt"><h2 id="dt"></h2><div class="meta" id="dm"></div><div id="dx"></div><div class="act"><button id="dclose">Fermer · Échap</button></div></div></div>
</div>`;
