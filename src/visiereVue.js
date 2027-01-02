// Vue visière : le HTML et le CSS du casque (visière, jauges, minicarte, combat à temps figé).
// Posés dans un Shadow DOM par src/visiere.js : rien ne déborde sur le reste du jeu.
// --tx suit la taille du texte choisie dans les Options.

export const CSS = `:host{--amb:#ffb347;--amb2:#ffcf8a;--red:#ff4a3a;--ivo:#efe6d6;--mute:#a2947d;--vio:#dfe6b8;--tx:1;position:absolute;inset:0;display:block;font:16px/1.5 'Barlow',sans-serif;color:var(--ivo)}
*{box-sizing:border-box;min-width:0}
#app{outline:none;touch-action:manipulation;position:absolute;inset:0;overflow:hidden;user-select:none}
canvas#gl,canvas#cracks{position:absolute;inset:0;width:100%;height:100%;display:block}
canvas#cracks{pointer-events:none}
#visor{position:absolute;inset:0;pointer-events:none;background:
 radial-gradient(ellipse 75% 70% at 50% 48%,transparent 60%,rgba(210,170,110,.05) 80%,rgba(200,150,90,.11) 100%),
 linear-gradient(115deg,transparent 30%,rgba(255,230,190,.045) 38%,transparent 44%,transparent 70%,rgba(255,230,190,.03) 74%,transparent 78%)}
#noir{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 50%,rgba(4,3,2,.8),#040302 75%);opacity:0}
#app.part #noir{background:#040302;opacity:1!important;transition:opacity .34s ease-in}#app.part #hud{opacity:0;transition:opacity .2s}#app.arrive #noir{background:#040302;animation:ouvre .7s ease-out}@keyframes ouvre{from{opacity:1}to{opacity:0}}
#flash{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 50%,rgba(255,40,20,0) 48%,rgba(255,30,10,.62));opacity:0}
svg#helmet{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#hud{position:absolute;inset:0;pointer-events:none;font-family:'Barlow Semi Condensed',sans-serif;color:var(--ivo);text-shadow:0 1px 3px #000,0 0 6px rgba(0,0,0,.6)}
#hud.glitch{animation:gl .32s steps(3) 1}
@keyframes gl{0%{transform:translate(3px,-2px);filter:hue-rotate(-20deg)}33%{transform:translate(-4px,2px);opacity:.6}66%{transform:translate(2px,1px)}100%{transform:none}}
#hud.dead{opacity:0;transition:opacity .45s}#app.tombe #arcs,#app.tombe #rt{display:none}
#hud{transition:opacity .35s}
.pe{pointer-events:auto}
#top{position:absolute;top:3.2%;left:50%;transform:translateX(-50%);text-align:center;width:min(440px,60vw)}
#compass{position:relative;height:26px;overflow:hidden;border-bottom:1px solid rgba(255,179,71,.5);
 -webkit-mask:linear-gradient(90deg,transparent,#000 25%,#000 75%,transparent);mask:linear-gradient(90deg,transparent,#000 25%,#000 75%,transparent)}
#cstrip{position:absolute;top:2px;left:0;white-space:nowrap;font-weight:700;font-size:calc(16px*var(--tx))}
#cstrip span{display:inline-block;width:60px;text-align:center}
#cstrip i{display:inline-block;width:60px;text-align:center;font-style:normal;opacity:.45}
#compass::after{content:'';position:absolute;left:50%;bottom:0;border:5px solid transparent;border-bottom-color:var(--amb);transform:translateX(-50%)}
#obj{margin-top:6px;font-size:calc(16px*var(--tx));color:var(--amb2);font-weight:600;transition:opacity .6s}
#room{font-size:calc(16px*var(--tx));color:var(--mute); }
#stats{position:absolute;top:7%;left:5%;width:220px;isolation:isolate;font-size:calc(16px*var(--tx))}
.st{margin-bottom:9px}
.st b{display:flex;justify-content:space-between;font-weight:600}
.bar{height:6px;background:rgba(10,8,6,.55);margin-top:3px}
.bar i{display:block;height:100%;background:#e6d8bd;transition:width .25s}
/* Ce qui va bien se fait discret ; pendant un combat, on ne lit que le combat. */
.st{transition:opacity .5s}.st.calme{opacity:.38}
#app.direct.combat :is(#obj,#room,#maphint,#radio .more){opacity:0!important}#app.direct.combat #mapw{opacity:.45}#mapw{transition:opacity .4s}
.st.low b{color:var(--red)}.st.low .bar i{background:var(--red);box-shadow:none}
#mapw{position:absolute;top:6%;right:5%;text-align:right}
#map{width:190px;height:190px;border:1px solid rgba(255,179,71,.45);background:rgba(10,7,3,.55);border-radius:6px;cursor:pointer;display:block}
#maphint{font-size:calc(16px*var(--tx));color:var(--mute);margin-top:3px;animation:partir 1s 14s forwards}@keyframes partir{to{opacity:0}}
#radio{position:absolute;left:5%;bottom:7%;width:min(440px,33vw);background:rgba(12,10,8,.72);padding:10px 14px;display:none;text-shadow:none}
#radio .who{font-size:calc(16px*var(--tx));font-weight:700; display:flex;align-items:center;gap:8px}
#radio .who::before{content:'';width:8px;height:8px;border-radius:50%;background:currentColor;animation:bl 1s infinite}
@keyframes bl{50%{opacity:.3}}
#radio .txt{font:calc(16px*var(--tx))/1.5 'Barlow',sans-serif;color:var(--ivo);margin-top:4px;min-height:24px}
#radio.k .who{color:var(--ivo)}#radio.k .txt{font-style:italic;color:#ddd3c0}
#radio.x .who{color:var(--vio)}#radio.x .txt{color:#eef2d4;animation:gl 1.4s infinite}
#radio .ch{display:flex;flex-direction:column;gap:6px;margin-top:8px}
#radio .more{text-align:right;margin-top:2px;font-size:calc(16px*var(--tx));color:var(--mute)}
button{font:600 calc(16px*var(--tx)) 'Barlow Semi Condensed',sans-serif;color:var(--ivo);background:rgba(24,21,18,.88);border:1px solid #6a6256;border-radius:0;min-height:44px;padding:0 14px;cursor:pointer;text-align:left}
button:hover{background:rgba(58,51,43,.95);border-color:#cfc3ad}
button:focus-visible{outline:2px solid var(--amb);outline-offset:2px}
#pad{position:absolute;bottom:5.5%;left:50%;transform:translateX(-50%);display:grid;grid-template-columns:repeat(3,48px);gap:6px}
#pad button{width:48px;height:48px;padding:0;text-align:center;font-size:calc(20px*var(--tx))}
#pad .sp{visibility:hidden}
#acts{position:absolute;bottom:5%;right:5%;display:flex;flex-direction:column;gap:6px;align-items:flex-end}
#acts .row{display:flex;gap:6px}
#acts button{font-size:calc(16px*var(--tx));min-width:44px}
#bUse small{font-size:calc(16px*var(--tx))}
#acts button small{color:var(--mute);font-weight:500;margin-left:4px}
#acts button.on{border-color:var(--amb);box-shadow:0 0 10px rgba(255,179,71,.35) inset}
#scanp{position:absolute;right:5%;top:calc(6% + 226px);bottom:calc(5% + 210px);overflow:hidden;width:330px;display:none}
.sr{background:rgba(10,6,2,.75);border:1px solid rgba(255,179,71,.3);border-radius:4px;padding:6px 9px;margin-bottom:6px;font-size:calc(16px*var(--tx));text-shadow:none}
.sr b{display:block;font-size:calc(16px*var(--tx))}
.sr canvas{display:block;width:100%;height:14px;margin-top:2px}#app.direct #scanp{bottom:16%}
.sr.orga{border-color:rgba(195,207,134,.6);color:#dfe6b8}.sr.meca{border-color:rgba(170,184,180,.55);color:#d5dcd6}
.sr.humain{border-color:rgba(255,207,138,.7);color:var(--amb2)}.sr.danger{box-shadow:inset 3px 0 0 var(--red)}.sr.vide{color:var(--mute)}
#ret{position:absolute;left:50%;top:50%;width:22px;height:22px;transform:translate(-50%,-50%);pointer-events:none}
#ret::before,#ret::after{content:'';position:absolute;background:rgba(255,190,90,.7)}
#ret::before{left:10px;top:3px;width:2px;height:16px}#ret::after{top:10px;left:3px;height:2px;width:16px}
#lock{position:absolute;border:2px solid var(--red);pointer-events:none;display:none;
 -webkit-mask:linear-gradient(#000 0 0) top left/12px 12px no-repeat,linear-gradient(#000 0 0) top right/12px 12px no-repeat,linear-gradient(#000 0 0) bottom left/12px 12px no-repeat,linear-gradient(#000 0 0) bottom right/12px 12px no-repeat;
 mask:linear-gradient(#000 0 0) top left/12px 12px no-repeat,linear-gradient(#000 0 0) top right/12px 12px no-repeat,linear-gradient(#000 0 0) bottom left/12px 12px no-repeat,linear-gradient(#000 0 0) bottom right/12px 12px no-repeat}
#lock span{position:absolute;top:-20px;left:0;font-size:calc(16px*var(--tx));color:var(--red);white-space:nowrap}
#hov{position:absolute;border:1.5px solid var(--amb);pointer-events:none;display:none;
 -webkit-mask:linear-gradient(#000 0 0) top left/10px 10px no-repeat,linear-gradient(#000 0 0) top right/10px 10px no-repeat,linear-gradient(#000 0 0) bottom left/10px 10px no-repeat,linear-gradient(#000 0 0) bottom right/10px 10px no-repeat;
 mask:linear-gradient(#000 0 0) top left/10px 10px no-repeat,linear-gradient(#000 0 0) top right/10px 10px no-repeat,linear-gradient(#000 0 0) bottom left/10px 10px no-repeat,linear-gradient(#000 0 0) bottom right/10px 10px no-repeat}
#tip{position:absolute;pointer-events:none;display:none;font-size:calc(16px*var(--tx));background:rgba(10,6,2,.8);border:1px solid rgba(255,179,71,.45);padding:4px 9px;border-radius:3px;white-space:nowrap}
#tip small{display:block;color:var(--mute);font-size:calc(16px*var(--tx))}
.mk{position:absolute;width:10px;height:10px;border:1.5px solid var(--amb);transform:translate(-50%,-50%) rotate(45deg);pointer-events:none;opacity:.75;animation:mk 1.6s infinite}
@keyframes mk{50%{opacity:.3}}
.warn{position:absolute;top:50%;font-size:calc(22px*var(--tx));color:var(--red);font-weight:700;display:none;transform:translateY(-50%);animation:bl .5s infinite}
#wl{left:12%}#wr{right:12%}#wb{top:auto;bottom:22%;left:50%;transform:translateX(-50%)}
#toast{text-wrap:balance;position:absolute;top:20%;left:50%;transform:translateX(-50%);font-size:calc(16px*var(--tx));font-weight:600;color:var(--amb2);opacity:0;transition:opacity .3s;text-align:center}
#ips{position:absolute;left:50%;top:6px;transform:translateX(-50%);z-index:30;pointer-events:none;font:600 16px 'Barlow Semi Condensed',sans-serif;color:#e8dcc4;background:rgba(6,5,4,.6);padding:2px 9px;border-radius:3px}#ips[hidden]{display:none}
#help{position:absolute;left:50%;bottom:3%;transform:translateX(-50%);font-size:calc(16px*var(--tx));color:var(--ivo);opacity:.75;white-space:nowrap}#help kbd{font:600 calc(16px*var(--tx)) 'Barlow Semi Condensed',sans-serif;color:var(--amb);border:1px solid rgba(255,179,71,.45);border-radius:3px;padding:1px 7px;margin-right:8px;background:rgba(14,9,4,.8)}
.touches{display:grid;grid-template-columns:max-content 1fr max-content 1fr;gap:9px 14px;margin:0;align-items:baseline;font-size:calc(16px*var(--tx))}.touches dt{font:600 calc(16px*var(--tx)) 'Barlow Semi Condensed',sans-serif;color:var(--amb);border:1px solid rgba(255,179,71,.4);border-radius:3px;padding:2px 9px;text-align:center}.touches dd{margin:0;color:var(--ivo)}@media (max-width:760px){.touches{grid-template-columns:max-content 1fr}}
.ov{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(3,2,1,.72);z-index:5}
.ov.on{display:flex;animation:ovIn .3s ease-out}.ov.on .doc{animation:docIn .35s cubic-bezier(.2,.8,.2,1)}
@keyframes ovIn{from{opacity:0}}@keyframes docIn{from{transform:translateY(12px) scale(.98);opacity:0}}
.doc{width:min(620px,90vw);max-height:80vh;overflow:auto;background:linear-gradient(180deg,rgba(28,17,7,.95),rgba(12,8,3,.97));border:1px solid rgba(255,179,71,.5);border-top:3px solid var(--amb);padding:22px 26px;border-radius:4px}
.doc h2{font:700 calc(24px*var(--tx))/1.15 'Barlow Semi Condensed',sans-serif;color:var(--amb);margin:0 0 2px}
.doc .meta{font-size:calc(16px*var(--tx));color:var(--mute);margin-bottom:14px}
.doc p{margin:0 0 10px;max-width:62ch}
.doc .act{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
@media (max-width:760px){#stats{width:150px;font-size:calc(16px*var(--tx))}#map{width:130px;height:130px}#scanp{width:200px;top:calc(6% + 165px)}#radio{width:60vw}#help{display:none}}
#bag{position:absolute;top:calc(7% + 150px);left:5%;width:220px;font:calc(16px*var(--tx)) 'Barlow',sans-serif;color:var(--ivo);text-shadow:none;background:rgba(10,6,2,.55);border:1px solid rgba(255,179,71,.25);border-radius:4px;padding:6px 9px}
#bag div{display:flex;flex-wrap:wrap;gap:2px 10px}#bag .col{margin-top:4px;padding-top:4px;border-top:1px solid rgba(255,179,71,.2);color:var(--amb2)}#bag b{color:var(--amb)}
#loot{position:absolute;left:50%;top:26%;transform:translate(-50%,-10px);min-width:260px;background:linear-gradient(180deg,rgba(28,17,7,.94),rgba(12,8,3,.94));border:1px solid rgba(255,179,71,.5);border-top:3px solid var(--amb);padding:10px 16px;border-radius:4px;opacity:0;transition:opacity .3s,transform .3s;text-shadow:none;font:calc(16px*var(--tx)) 'Barlow',sans-serif}
#loot.on{opacity:1;transform:translate(-50%,0)}#loot b{display:block;font:700 calc(16px*var(--tx)) 'Barlow Semi Condensed',sans-serif;color:var(--amb);margin-bottom:4px}
#loot .l{padding:1px 0}#loot .mat{color:var(--ivo)}#loot .obj{color:var(--amb2)}#loot .rare{color:#dfe6b8}#loot .plan{color:#cfd8d2;font-weight:600}
.sr.secret{border-color:rgba(170,184,180,.7);color:#d5dcd6}
#cbtbar{position:absolute;top:40%;left:0;right:0;text-align:center;font:400 clamp(calc(34px*var(--tx)),6vw,64px)/1 'Saira Stencil One',sans-serif;color:var(--red);text-shadow:0 0 20px rgba(255,60,40,.6);opacity:0;transform:scale(1.2);transition:opacity .25s,transform .25s;pointer-events:none}
#cbtbar.on{opacity:1;transform:none}
#cbtbar{padding:16px 0 12px; background:linear-gradient(90deg,transparent,rgba(110,8,0,.5) 22%,rgba(110,8,0,.5) 78%,transparent);border-top:1px solid rgba(255,74,58,.0);clip-path:inset(0 50% 0 50%);transition:opacity .25s,transform .25s,clip-path .35s cubic-bezier(.2,.8,.2,1)}
#cbtbar.on{clip-path:inset(0 0 0 0)}
#cbtbar::after{content:attr(data-sub);display:block;font:600 calc(16px*var(--tx)) 'Barlow Semi Condensed',sans-serif; color:#e8dcc4;margin-top:8px;text-shadow:0 0 10px rgba(0,0,0,.6)}
#cbtbar.calm{color:#e8dcc4;text-shadow:0 0 20px rgba(0,0,0,.5);background:linear-gradient(90deg,transparent,rgba(10,8,5,.6) 22%,rgba(10,8,5,.6) 78%,transparent);font-size:clamp(24px,4vw,40px)}
#app.combat #help{display:none}
#cbtbar.calm::after{color:var(--amb2)}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
/* Un voile sombre derrière les textes : lisibles même devant un néon. */
#stats::before,#top::before{content:'';position:absolute;z-index:-1;inset:-14px -26px;background:radial-gradient(closest-side,rgba(8,5,2,.72),rgba(8,5,2,.5) 60%,transparent);pointer-events:none}
#top{isolation:isolate}
#bUse{position:absolute;left:50%;bottom:calc(5.5% + 124px);transform:translateX(-50%);max-width:min(420px,60%);min-height:46px;padding:0 18px;font-size:calc(16px*var(--tx));border-color:var(--amb);background:rgba(58,34,8,.9);display:none}
#bUse.on{display:block}#bUse.mob{border-color:var(--red);background:rgba(70,16,8,.9)}#bUse small{color:var(--mute);margin-left:8px}
#acts button.sortie.sur{background:#2c6b43;color:#fff;border-color:#8fe0b0}
#acts button.sortie{border-color:rgba(143,224,176,.6);color:#cfeeda}
#prise{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);display:none;pointer-events:none;text-align:center;padding:14px 24px;background:rgba(14,9,4,.88);border:1px solid rgba(255,179,71,.55);border-radius:4px}
#prise.on{display:block}#prise b{display:block;font:700 calc(19px*var(--tx)) 'Barlow Semi Condensed',sans-serif;color:var(--amb2)}#prise span{font-size:calc(16px*var(--tx));color:var(--ivo)}
/* Combat : tout se passe dans la vue. En bas les gestes, en haut à qui le tour. */
#app.combat #acts,#app.combat #pad,#app.combat #bUse,#app.combat #bag,#app.combat #mapw,#app.combat #top,#app.combat #ret,#app.combat #scanp,#app.combat #mks{display:none!important}
#tour{position:absolute;top:7%;left:50%;transform:translateX(-50%);width:min(760px,70vw);text-align:center;pointer-events:none;display:none}
#app.combat #tour,#app.combat #barre{display:block}
#tourTete{display:inline-flex;align-items:center;gap:16px;padding:8px 24px;background:rgba(14,9,4,.9);border:1px solid rgba(255,179,71,.6);border-radius:4px;color:var(--ivo)}
#tourTitre{font:700 calc(26px*var(--tx)) 'Barlow Semi Condensed',sans-serif;color:var(--amb2)}
#tourPa{display:flex;gap:7px}#tourPa i{width:18px;height:18px;border-radius:50%;background:var(--amb);box-shadow:0 0 9px var(--amb)}#tourPa i.used{background:transparent;box-shadow:none;border:2px solid rgba(255,179,71,.35)}
#tourNb{font-weight:600;font-size:calc(17px*var(--tx))}
#tourAide{margin:8px auto 0;font-size:calc(17px*var(--tx));line-height:1.4;color:#fff6e6;text-shadow:0 1px 3px #000,0 0 10px #000}
#app.eux #tourTete{border-color:var(--red);background:rgba(50,6,2,.92)}#app.eux #tourTitre{color:#ff8a7a}#app.eux #tourPa,#app.eux #tourNb,#app.eux #barre{display:none!important}
#barre{position:absolute;bottom:6%;left:50%;transform:translateX(-50%);width:min(1100px,88vw);display:none;text-align:center;pointer-events:auto}
#menace{display:inline-block;margin-bottom:10px;padding:6px 16px;border-radius:3px;font-weight:600;font-size:calc(17px*var(--tx));background:rgba(70,14,6,.9);color:#ffc9be}
#menace:empty{display:none}#menace.calme{background:rgba(16,42,28,.9);color:#c4ecd2}#menace.mortel{background:#a3200c;color:#fff}
#rangee{display:flex;justify-content:center;gap:8px;align-items:stretch}#gestes{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
#barre button{position:relative;min-width:132px;min-height:66px;padding:9px 14px 9px 38px;text-align:left;background:rgba(24,15,7,.94);border:1px solid rgba(255,179,71,.45);border-radius:4px;color:var(--ivo);cursor:pointer}
#barre button:hover:not(:disabled),#barre button:focus-visible{background:rgba(70,40,14,.96);border-color:var(--amb2)}#barre button:disabled{opacity:.4;cursor:default}
#barre button b{display:block;font:700 calc(18px*var(--tx)) 'Barlow Semi Condensed',sans-serif}#barre button small{display:block;font-size:calc(16px*var(--tx));color:#d9c7a8;margin:2px 0 0;opacity:1;border:0;padding:0}
#barre button kbd{position:absolute;left:10px;top:11px;font:600 calc(16px*var(--tx)) 'Barlow Semi Condensed',sans-serif;color:var(--amb)}
#barre button.fort{background:rgba(120,40,12,.95);border-color:#ff9a5a}#barre #bFin{padding-left:16px;min-width:150px;border-style:dashed}
#etqs{position:absolute;inset:0;pointer-events:none}
.etq{position:absolute;transform:translate(-50%,-100%);pointer-events:none;padding:5px 11px 6px;background:rgba(14,9,4,.84);border:1px solid rgba(255,179,71,.5);border-radius:4px;color:var(--ivo);text-align:center;font-size:calc(16px*var(--tx));line-height:1.25;white-space:nowrap}
.etq b{display:block;font:700 calc(16px*var(--tx)) 'Barlow Semi Condensed',sans-serif}.etq em{display:block;font-style:normal;color:#e6d6ba}
.etq .vies{display:flex;gap:3px;justify-content:center;margin:3px 0}.etq .vies:empty{display:none}.etq .vies i{width:13px;height:7px;background:#ff5a42;border-radius:1px}.etq .vies i.v{background:rgba(255,255,255,.16)}
.etq.atk{border-color:var(--red);background:rgba(44,8,4,.9)}.etq.atk em{color:#ffb3a6;font-weight:600}.etq.vise{pointer-events:auto;cursor:pointer}.etq.vise:hover{background:rgba(120,30,14,.95)}
.etq.dort{border-style:dashed;opacity:.9}.etq.bord{transform:translate(-50%,-50%)}
.chif{position:absolute;transform:translate(-50%,-50%);font:700 calc(34px*var(--tx)) 'Barlow Semi Condensed',sans-serif;color:#ffd9a0;text-shadow:0 0 8px #000,0 2px 3px #000;animation:chif 1.1s ease-out forwards}
.chif.fin{color:#9be8b8}.chif.moi{color:#ff6a54;font-size:calc(56px*var(--tx))}
@keyframes chif{0%{opacity:0;margin-top:14px}15%{opacity:1}70%{opacity:1}100%{opacity:0;margin-top:-54px}}
/* À la souris, pas de croix directionnelle ; elle reste au doigt. */
@media (pointer:fine){#pad{display:none!important}#bUse{bottom:max(15%,calc(3% + 88px*var(--tx)))}}
/* Téléphone couché : tout se resserre, rien ne se chevauche. */
@media (pointer:coarse){#help{display:none}}
@media (max-height:520px){
 #top{top:2%;width:38%}#obj{font-size:calc(16px*var(--tx));margin-top:2px}#room{font-size:calc(16px*var(--tx))}#compass{height:20px}#cstrip{font-size:calc(16px*var(--tx))}
 #stats{top:5%;left:4%;width:166px;line-height:1.15;font-size:calc(16px*var(--tx))}.st{margin-bottom:4px}.bar{height:4px;margin-top:1px}
 #bag{top:calc(5% + 92px);left:4%;width:166px;line-height:1.25;font-size:calc(16px*var(--tx));padding:3px 7px}
 #map{width:112px;height:112px}#mapw{right:4%;top:4%}#maphint{display:none}#scanp{right:calc(4% + 122px);top:12%;width:300px;bottom:auto!important;max-height:146px}.sr :is(b,span){display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sr canvas{display:none}.sr{margin-bottom:3px;line-height:1.15;padding:2px 7px;background:rgba(10,6,2,.88);font-size:calc(16px*var(--tx))}.sr b{font-size:calc(16px*var(--tx))}#app:has(#scanp[style*="block"]) :is(#obj,#room){visibility:hidden}#app:has(#scanp[style*="block"]) #toast{top:52%}
 #bUse{bottom:calc(4% + 84px);min-height:42px;font-size:calc(16px*var(--tx))}#bUse small{display:none}
 #tourAide{box-sizing:border-box;max-width:560px;margin-top:3px;padding:2px 8px;font-size:calc(16px*var(--tx));line-height:1.25;background:rgba(10,6,2,.9);border-radius:3px}#tour{z-index:2}#app.combat .st.calme{opacity:0}
 #pad{left:4%;transform:none;bottom:4%}#radio{left:30%;bottom:4%;width:36%;padding:6px 10px}#radio .txt{font-size:calc(16px*var(--tx));line-height:1.35}
 #acts{right:4%;bottom:4%;gap:4px}#acts button{font-size:calc(16px*var(--tx));padding:0 8px;min-height:44px}#acts button small{display:none}
}

/* À la souris, pas de manette à gauche : la radio y va, et laisse le milieu au bouton d'action. */
@media (max-height:520px) and (pointer:fine){#radio{left:5%;width:33%}}

/* Petite fenêtre, ou texte agrandi : la consigne tient sur une ligne entre les jauges et le plan. */
@media (min-width:761px) and (max-width:1180px) and (min-height:521px){#obj{white-space:nowrap}#stats{width:calc(165px*var(--tx))}#app #conseil{max-width:46vw}}
@media (min-width:761px) and (min-height:521px) and (max-height:760px) and (pointer:fine){#app #radio{max-width:30vw}}
@media (max-height:520px){#stats,#bag,#radio,#toast{--tx:1}}

/* Commandes tactiles (src/tactile.js) : le manche remplace la croix, la réserve se touche. */
#app.doigt #pad{display:none!important}#app.doigt #poche{display:flex!important;bottom:3%;left:calc(50% - 72px)}#app.doigt #poche span{pointer-events:auto;min-height:44px;min-width:44px;display:grid;place-content:center;text-align:center}#app.doigt #poche{gap:5px}#app.doigt #poche span{font-size:16px;padding:3px 5px}#app.doigt #poche kbd{display:none}
#app.doigt #radio{bottom:calc(3% + 56px);left:19%;width:28%}@media (max-height:520px){#app.doigt #toast{top:46.5%!important;line-height:22px;left:48%;transform:none;white-space:nowrap;text-align:left}}#app.doigt #bUse{bottom:calc(3% + 62px);left:56%;width:140px;min-height:52px;padding:4px 8px;font-size:16px;white-space:normal}#app.doigt #chg{right:4%;bottom:auto;top:150px}#app.doigt #chg p,#app.doigt #chg div{display:none}#app.doigt #chg b{font-size:30px}

/* Vaisseau habité : pas d'arme, pas de résonateur. Pendant une conversation, seul le visage compte. */
#app.habite :is(#bScan,#if,#il,#menace){display:none}
/* chez des gens (src/vaisseauHabite.js) : rien à surveiller, donc ni jauges ni soins à l'écran */
/* À la base, on n'a pas de casque : rien que la vue, le plan et le nom de la salle. */
#app.chez-nous :is(#helmet,#visor,#bag,#bScan,#menace,#maphint){display:none}#app.chez-nous #mapw{top:84px;right:18px}#app.chez-nous #map{width:190px;height:190px}#app.chez-nous #acts{right:18px;bottom:18px}
@media (max-width:1180px),(max-height:600px){#app.chez-nous #mapw{top:58px;right:auto;left:8px}#app.chez-nous #map{width:132px;height:132px}#app.chez-nous #acts{right:10px;bottom:10px}#app.chez-nous #help{display:none}}
#app.paisible #stats,#app.paisible .row:has(#i1){display:none}#app.paisible #bag{top:7%}
#app.parle :is(#stats,#bag,#mapw,#acts,#pad,#bUse,#prise,#radio,#ret,#tip,#hov,#mks,#top,#toast){display:none!important}
`;

export const HTML = `<div id="app" tabindex="0" role="application" aria-label="Abordage, vue visière">
  <canvas id="gl"></canvas>
  <div id="visor"></div>
  <canvas id="cracks"></canvas>
  <div id="flash"></div><div id="noir"></div>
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
    <div id="etqs"></div>
    <div id="bag"></div><div id="loot"></div><div id="cbtbar"></div>
    <div id="tour" aria-live="polite"><div id="tourTete"><span id="tourTitre"></span><span id="tourPa"></span><span id="tourNb"></span></div><div id="tourAide"></div></div>
    <div id="barre"><div id="menace"></div><div id="rangee"><div id="gestes"></div><button id="bFin"><b>Finir mon tour</b><small>Espace</small></button></div></div>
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
    <div id="prise"><b>Clique pour prendre la souris</b><span>Elle ne sortira plus de la fenêtre. Échap pour la rendre.</span></div>
    <div id="acts" class="pe">
      <div class="row"><button id="bScan">Résonance<small>R</small></button><button id="bLamp" class="on">Lampe<small>L</small></button></div>
      <div class="row"><button id="i1">Stimpak ×<span id="n1">0</span><small>1</small></button><button id="i2">Batterie ×<span id="n2">0</span><small>2</small></button></div>
      <div class="row"><button id="if" title="S'utilise pendant une embuscade">Fusée ×<span id="nf">0</span></button><button id="il" title="S'utilise pendant une embuscade">Leurre ×<span id="nl">0</span></button></div>
      <div class="row"><button id="bExit" class="sortie">Retour au vaisseau<small>X</small></button></div>
    </div>
    <div id="help"><kbd>H</kbd>Les touches</div>
  </div>

  <div class="ov" id="docov"><div class="doc" role="dialog" aria-modal="true" aria-labelledby="dt"><h2 id="dt"></h2><div class="meta" id="dm"></div><div id="dx"></div><div class="act"><button id="dclose">Fermer · Échap</button></div></div></div>
</div>`;
