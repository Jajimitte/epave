// Vue visière : l'air de l'épave. Une passe d'écran, juste après la scène : la poussière en suspension
// s'épaissit avec la distance, chaque lampe y fait son halo, les plafonniers y découpent des faisceaux.
//
// creerBrume(THREE, ShaderPass) -> { passe, brancher(composer), maj(camera, lumieres, faisceaux, lampe, air, dt) }
//   lumieres : 4 au plus { position, color, intensity } ; faisceaux : 5 au plus { x, z, color, force } (vers le
//   bas, depuis le plafond) ; lampe : { force } (celle du casque, dans l'axe) ; air : couleur du fond.
// Halos et faisceaux se calculent d'un coup (les intégrales sont connues) : ni pas à pas, ni grain.
// La passe sert aussi de garde-fou : un pixel invalide (NaN), que le halo étalerait, est remis au noir.

const N_L = 4, N_F = 5;
export function creerBrume(THREE, ShaderPass) {
  const v3 = (n) => Array.from({ length: n }, () => new THREE.Vector3());
  const passe = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, tProf: { value: null }, uInv: { value: new THREE.Matrix4() }, uMonde: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3() }, uT: { value: 0 },
      uAir: { value: new THREE.Color() }, uDens: { value: 0.045 }, uLp: { value: v3(N_L) }, uLc: { value: v3(N_L) }, uFp: { value: v3(N_F) }, uFc: { value: v3(N_F) }, uLampe: { value: 0 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse,tProf;uniform mat4 uInv,uMonde;uniform vec3 uCam,uDir,uAir;uniform float uT,uDens,uLampe;uniform vec3 uLp[${N_L}],uLc[${N_L}],uFp[${N_F}],uFc[${N_F}];varying vec2 vUv;
 float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float bruit(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
 void main(){vec4 c=texture2D(tDiffuse,vUv);if(any(isnan(c))||any(isinf(c)))c=vec4(0.,0.,0.,1.);vec3 col=min(c.rgb,vec3(64.));
  float z=texture2D(tProf,vUv).x;vec4 q=uInv*vec4(vUv*2.-1.,z*2.-1.,1.);q.xyz/=q.w;float L=min(length(q.xyz),40.);vec3 d=normalize((uMonde*vec4(q.xyz,0.)).xyz);
  float bas=1.+.55*smoothstep(.1,-.35,d.y);float s=uDens*bas,tr=exp(-s*L);
  vec3 br=uAir*(1.-tr);
  for(int i=0;i<${N_L};i++){vec3 w=uLp[i]-uCam;float b=dot(w,d);float h=sqrt(max(dot(w,w)-b*b,.12));float a=(atan((L-b)/h)-atan(-b/h))/h;br+=uLc[i]*a*exp(-s*max(b,0.))*s*.012;}
  float hz=max(length(d.xz),.02);vec2 u=d.xz/hz;vec3 f=vec3(0.);
  for(int k=0;k<${N_F};k++){vec2 w=uFp[k].xz-uCam.xz;float b=dot(w,u);float t=clamp(b/hz,0.,L);vec3 p=uCam+d*t;float y=clamp(2.8-p.y,0.,2.8),r=.24+y*.30;
   float e=length(w-u*b)/r;if(e>2.6||uFc[k].x+uFc[k].y+uFc[k].z<=0.)continue; // loin du faisceau : rien à voir, rien à calculer
   float n=.45+1.1*bruit(p*vec3(1.6,.9,1.6)+vec3(uT*.09,uT*.05,uT*.06))*(.6+.8*bruit(p*4.3-vec3(0.,uT*.12,0.)));
   float k0=clamp((L*hz-b)/r,-6.,6.),k1=clamp(-b/r,-6.,6.);f+=uFc[k]*exp(-e*e)*(tanh(1.2*k0)-tanh(1.2*k1))*.886*r/hz*exp(-y*.36)*n*exp(-s*t);}
  float cl=dot(d,uDir);f+=vec3(1.,.93,.80)*uLampe*smoothstep(.86,.99,cl)*(1.-exp(-L*.45));
  col=col*tr+br+f*s;if(any(isnan(col))||any(isinf(col)))col=vec3(0.);gl_FragColor=vec4(col,1.);}`,
  });
  const U = passe.uniforms, noir = new THREE.Vector3();
  let prof = null;
  return {
    passe,
    // La profondeur de la scène : dans la cible où le composeur la dessine.
    brancher(composer) { prof = new THREE.DepthTexture(1, 1); prof.type = THREE.UnsignedIntType; composer.renderTarget2.depthTexture = prof; U.tProf.value = prof; },
    densite(d) { U.uDens.value = d; },
    maj(camera, lumieres, faisceaux, lampe, air, t) {
      U.uInv.value.copy(camera.projectionMatrixInverse); U.uMonde.value.copy(camera.matrixWorld); camera.getWorldPosition(U.uCam.value); camera.getWorldDirection(U.uDir.value); U.uAir.value.copy(air); U.uLampe.value = lampe; U.uT.value = t % 600;
      for (let i = 0; i < N_L; i++) { const l = lumieres[i], c = U.uLc.value[i]; if (l && l.intensity > 0) { U.uLp.value[i].copy(l.position); c.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity); } else c.copy(noir); }
      for (let i = 0; i < N_F; i++) { const f = faisceaux[i], c = U.uFc.value[i]; if (f && f.force > 0) { U.uFp.value[i].set(f.x, 2.8, f.z); c.set(f.color.r, f.color.g, f.color.b).multiplyScalar(f.force); } else c.copy(noir); }
    },
  };
}
