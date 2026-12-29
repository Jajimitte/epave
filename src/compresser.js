// Compresse les grandes textures sur la carte graphique, au chargement (BC7, mode 6) : quatre fois moins de
// mémoire vidéo, et des lectures plus rapides. Rien à télécharger en plus, aucune bibliothèque.
//
// const C = creerCompresseur(THREE, renderer) ; C ? C.texture(t) -> la texture compressée (l'originale est
// libérée), ou t telle quelle si la carte ne sait pas faire, si elle est petite, ou si le résultat s'écarte.
// C.stats : { faites, gardees, avant, apres } (octets) ; C.liberer().
//
// Chaque pixel dessiné est un bloc de 4 x 4 : deux couleurs (7 bits et un bit commun) et seize indices de 4 bits.

const VERTEX = 'in vec3 position;void main(){gl_Position=vec4(position,1.);}';
const BLOC = `precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D uT;uniform int uNiveau;uniform ivec2 uTaille;uniform bool uSrgb;out uvec4 sortie;
vec4 T[16];
// une borne : 7 bits par canal et le bit commun qui la rend la plus juste
void borne(vec4 e,out uvec4 q,out uint bit,out vec4 rendu){float mieux=1e9;for(int i=0;i<2;i++){vec4 k=clamp(floor((e-float(i))*.5+.5),0.,127.),r=k*2.+float(i),d=r-e;d.a*=4.;float er=dot(d,d);if(er<mieux){mieux=er;q=uvec4(k);bit=uint(i);rendu=r;}}}
const float P[16]=float[16](0.,4.,9.,13.,17.,21.,26.,30.,34.,38.,43.,47.,51.,55.,60.,64.);
void main(){
  ivec2 o=ivec2(gl_FragCoord.xy)*4;vec4 moy=vec4(0.);
  for(int i=0;i<16;i++){vec4 c=texelFetch(uT,min(o+ivec2(i&3,i>>2),uTaille-1),uNiveau);if(uSrgb)c.rgb=mix(1.055*pow(max(c.rgb,vec3(0.)),vec3(1./2.4))-.055,c.rgb*12.92,vec3(lessThanEqual(c.rgb,vec3(.0031308))));T[i]=clamp(c,0.,1.)*255.;moy+=T[i];}
  moy/=16.;mat4 V=mat4(0.);vec4 lo=vec4(255.),hi=vec4(0.);for(int i=0;i<16;i++){vec4 d=T[i]-moy;V+=outerProduct(d,d);lo=min(lo,T[i]);hi=max(hi,T[i]);}
  // axe principal des seize couleurs, puis leurs deux extrêmes
  vec4 ax=V[0];if(dot(V[1],V[1])>dot(ax,ax))ax=V[1];if(dot(V[2],V[2])>dot(ax,ax))ax=V[2];if(dot(V[3],V[3])>dot(ax,ax))ax=V[3];
  for(int i=0;i<6;i++){float l=length(ax);if(l<1e-4){ax=vec4(0.);break;}ax=V*(ax/l);}
  float l=length(ax);ax=l>1e-4?ax/l:vec4(0.);float a=1e9,b=-1e9;for(int i=0;i<16;i++){float d=dot(T[i]-moy,ax);a=min(a,d);b=max(b,d);}
  vec4 e0=moy+ax*a,e1=moy+ax*b;uvec4 q0,q1,m0,m1;uint p0,p1,r0,r1;vec4 c0,c1;int I[16],M[16];float mieux=1e12;
  // indices, puis bornes refaites aux moindres carrés : deux reprises, on garde la meilleure
  for(int tour=0;tour<3;tour++){
    borne(clamp(e0,0.,255.),q0,p0,c0);borne(clamp(e1,0.,255.),q1,p1,c1);vec4 d=c1-c0;float n=dot(d,d),er=0.;vec3 S=vec3(0.);vec4 X=vec4(0.),Y=vec4(0.);
    for(int i=0;i<16;i++){int k=n>0.?int(clamp(floor(dot(T[i]-c0,d)/n*15.+.5),0.,15.)):0;I[i]=k;float w=P[k]/64.;vec4 z=c0+d*w-T[i];er+=dot(z,z);S+=vec3((1.-w)*(1.-w),w*(1.-w),w*w);X+=T[i]*(1.-w);Y+=T[i]*w;}
    if(er<mieux){mieux=er;m0=q0;m1=q1;r0=p0;r1=p1;M=I;}
    float det=S.x*S.z-S.y*S.y;if(abs(det)<1e-4)break;e0=(X*S.z-Y*S.y)/det;e1=(Y*S.x-X*S.y)/det;
  }
  if(M[0]>7){uvec4 t=m0;m0=m1;m1=t;uint u=r0;r0=r1;r1=u;for(int i=0;i<16;i++)M[i]=15-M[i];} // le premier indice n'a que trois bits
  // 128 bits : mode, bornes (R, V, B, A), bits communs, indices. Positions fixes : rien d'indexé, donc vite préparé partout.
  uint x=64u|m0.r<<7|m1.r<<14|m0.g<<21|m1.g<<28,y=m1.g>>4|m0.b<<3|m1.b<<10|m0.a<<17|m1.a<<24|r0<<31,z=r1|uint(M[0])<<1,w=0u;
  for(int i=1;i<8;i++)z|=uint(M[i])<<uint(4*i);for(int i=8;i<16;i++)w|=uint(M[i])<<uint(4*i-32);sortie=uvec4(x,y,z,w);
}`;
const ECART = `precision highp float;uniform sampler2D uA,uB;uniform float uLod;out vec4 sortie;void main(){vec2 u=gl_FragCoord.xy/64.;vec4 d=abs(textureLod(uA,u,uLod)-textureLod(uB,u,uLod));sortie=vec4(d.rgb,1.);}`;

export function creerCompresseur(THREE, renderer, { force = false } = {}) {
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), carte = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  if (!renderer.capabilities.isWebGL2 || !gl.getExtension('EXT_texture_compression_bptc')) return null;
  if (!force && /swiftshader|llvmpipe|software/i.test(carte)) return null; // sans carte graphique, compresser coûte plus que ça ne rapporte
  const scene = new THREE.Scene(), camera = new THREE.Camera(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mat = (f, uniforms) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: f, uniforms, depthTest: false, depthWrite: false });
  const mBloc = mat(BLOC, { uT: { value: null }, uNiveau: { value: 0 }, uTaille: { value: new THREE.Vector2() }, uSrgb: { value: false } }), mEcart = mat(ECART, { uA: { value: null }, uB: { value: null }, uLod: { value: 0 } });
  const tri = new THREE.Mesh(g, mBloc); tri.frustumCulled = false; scene.add(tri);
  const petite = new THREE.WebGLRenderTarget(64, 64, { depthBuffer: false }), lu = new Uint8Array(64 * 64 * 4), stats = { faites: 0, gardees: 0, avant: 0, apres: 0, ecart: 0 };
  function dessiner(m, cible) { tri.material = m; const avant = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(cible); renderer.render(scene, camera); return () => { renderer.setRenderTarget(avant); renderer.autoClear = auto; }; }
  function texture(t) {
    const W = t?.image?.width || 0, H = t?.image?.height || 0; if (!t || t.isCompressedTexture || Math.min(W, H) < 1024 || W % 4 || H % 4) return t;
    let c = null, rt = null;
    try {
      t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; renderer.initTexture(t);
      rt = new THREE.WebGLRenderTarget(W / 4, H / 4, { type: THREE.UnsignedIntType, format: THREE.RGBAIntegerFormat, internalFormat: 'RGBA32UI', depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      const niveaux = [], n = Math.floor(Math.log2(Math.max(W, H))) + 1; let total = 0;
      for (let k = 0; k < n; k++) {
        const w = Math.max(1, W >> k), h = Math.max(1, H >> k), bw = Math.ceil(w / 4), bh = Math.ceil(h / 4), U = mBloc.uniforms; U.uT.value = t; U.uNiveau.value = k; U.uTaille.value.set(w, h); U.uSrgb.value = t.colorSpace === THREE.SRGBColorSpace;
        rt.viewport.set(0, 0, bw, bh); const rendre = dessiner(mBloc, rt), d = new Uint32Array(bw * bh * 4); gl.readPixels(0, 0, bw, bh, gl.RGBA_INTEGER, gl.UNSIGNED_INT, d); rendre(); niveaux.push({ data: new Uint8Array(d.buffer), width: w, height: h }); total += d.byteLength;
      }
      if (gl.getError() !== gl.NO_ERROR) throw new Error('compression refusée');
      c = new THREE.CompressedTexture(niveaux, W, H, THREE.RGBA_BPTC_Format, THREE.UnsignedByteType, t.mapping, t.wrapS, t.wrapT, t.magFilter, THREE.LinearMipmapLinearFilter, t.anisotropy, t.colorSpace);
      c.channel = t.channel; c.offset.copy(t.offset); c.repeat.copy(t.repeat); c.rotation = t.rotation; c.center.copy(t.center); c.name = t.name; c.needsUpdate = true; renderer.initTexture(c);
      // Garde-fou : l'image compressée ressemble à l'originale (au niveau qu'on voit vraiment), sinon on garde l'originale.
      const u = mEcart.uniforms; u.uA.value = t; u.uB.value = c; u.uLod.value = 1; const rendre = dessiner(mEcart, petite); renderer.readRenderTargetPixels(petite, 0, 0, 64, 64, lu); rendre(); let e = 0; for (let i = 0; i < lu.length; i += 4) e += lu[i] + lu[i + 1] + lu[i + 2]; e /= 64 * 64 * 3; stats.ecart = Math.max(stats.ecart, e);
      if (e > 6 || gl.getError() !== gl.NO_ERROR) throw new Error(`écart ${e.toFixed(1)}`);
      // On garde les blocs : si la carte perd son contexte, three.js les lui renvoie (c'est quatre fois moins que l'image).
      stats.faites++; stats.avant += W * H * 4 * 1.333; stats.apres += total; t.image?.close?.(); t.dispose(); return c;
    } catch (e) { c?.dispose(); stats.gardees++; if (force) console.warn(e); return t; } finally { rt?.dispose(); }
  }
  return { texture, stats, liberer() { g.dispose(); mBloc.dispose(); mEcart.dispose(); petite.dispose(); } };
}
