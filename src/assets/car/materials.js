// Car surfaces for the render core. Keys match the material names of the car parts.
import * as THREE from 'three';
import { createMaterial } from '../../core/material.js';

// Dirt, wetness and flakes are procedural in car space, so they stay glued to the body.
const LIB = /* glsl */`
uniform float uDirt; uniform mat4 uCarM;
float dirtMask(vec3 p,vec3 n){ // a clean car only carries fine dust along its lowest edge, the spray pattern (sills, behind the wheels, tail) comes with real dirt
  float dust=smoothstep(.36,.14,p.y)*min(uDirt,.6)*(.35+.5*vnoise3(p*vec3(150.,190.,150.))); float spray=smoothstep(.38,1.,uDirt)*uDirt;
  float low=smoothstep(.62,.12,p.y); float wf=exp(-sq((p.z-.72)*2.2))+exp(-sq((p.z+2.05)*2.4)); float tail=smoothstep(-1.7,-2.25,p.z)*smoothstep(.95,.3,p.y);
  float m=low*.75+wf*smoothstep(.75,.2,p.y)*.6+tail*.5; float g=vnoise3(p*vec3(9.,14.,7.))*.6+vnoise3(p*vec3(41.,55.,37.))*.4; return max(dust,saturate(m*1.5*spray-(1.-g)*.75)*.85); }
void addDirt(inout Surface s,vec3 p,vec3 n,float k){ float d=dirtMask(p,n)*k; s.albedo=mix(s.albedo,vec3(.115,.082,.055),d); s.metallic*=1.-d; s.roughness=mix(s.roughness,.92,d); s.clearcoat*=1.-min(1.,d*1.35); s.f0=mix(s.f0,.03,d); }
`;
const DENTED = new Set(['paint', 'carbon', 'blackPlastic', 'chrome']);
// Bent metal shows its folds, and where it was hit the paint is scraped off down to primer and bare steel.
const CRUMPLE = /* glsl */`
void surface(inout Surface s){ metal(s); if(vDent<=.004) return;
  vec3 g=normalize(cross(dFdx(vWP),dFdy(vWP))); if(dot(g,s.normal)<0.) g=-g; s.normal=normalize(mix(s.normal,g,.75*smoothstep(.0,.35,vDent))); s.ccNormal=s.normal;
  float n=vnoise3(vOP*vec3(7.,11.,7.)), st=vnoise3(vOP*vec3(120.,150.,11.)+n*2.), fl=vnoise3(vOP*vec3(38.,46.,38.)), e=vDent+(n-.5)*.35;
  float scar=smoothstep(.50,.57,e*.60+st*.30*step(.02,vDent)+fl*.10), bare=smoothstep(.66,.71,e*.60+st*.34)*smoothstep(.25,.5,vDent);
  s.albedo=mix(s.albedo,vec3(.030,.028,.026),scar); s.albedo=mix(s.albedo,vec3(.15,.155,.165),bare); s.metallic=mix(s.metallic*(1.-scar),1.,bare); s.roughness=mix(s.roughness,.62,scar); s.clearcoat*=1.-scar; s.ao*=1.-.35*vDent; }`;
export function createCarMaterials(engine, { hair = true } = {}) {
  const u = { uDirt: { value: 0.35 }, uPaint: { value: new THREE.Color(0.012, 0.0175, 0.019) }, uFlake: { value: new THREE.Color(0.105, 0.13, 0.145) }, uRim: { value: new THREE.Color(0.215, 0.200, 0.190) }, uPaintMetal: { value: 0.8 }, uStripe: { value: new THREE.Vector4(0.62, 0.60, 0.54, 0) }, uBrake: { value: 0 }, uDent: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uDentDir: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uDents: { value: 0 }, uLights: { value: 1 }, uEnv: engine.probe.uEnv };
  const mk = (name, surface, o = {}) => createMaterial({
    name: 'car:' + name, dynamic: true, side: o.side || 'double', probe: false, blend: o.blend, shadow: o.shadow,
    uniforms: { uDirt: u.uDirt, uPaint: u.uPaint, uFlake: u.uFlake, uRim: u.uRim, uPaintMetal: u.uPaintMetal, uStripe: u.uStripe, uDent: u.uDent, uDentDir: u.uDentDir, uDents: u.uDents, uBrake: u.uBrake, uLights: u.uLights, uEnv: u.uEnv },
    uniformsGLSL: 'uniform vec3 uPaint,uFlake,uRim; uniform vec4 uStripe,uDent[8],uDentDir[8]; uniform int uDents; uniform float uPaintMetal,uBrake,uLights; ', varyings: 'vec3 vOP; vec3 vON; float vDent;', vertex: `void vertexObject(inout Vertex v){
      // The corners of the tail are cut upwards behind the rear wheels, so the tyres are seen from the chase camera.
      if(v.pos.z<-1.78) v.pos.y+=.135*smoothstep(.64,.80,abs(v.pos.x))*smoothstep(-1.78,-2.06,v.pos.z)*smoothstep(.56,.24,v.pos.y);
      vOP=v.pos; vON=v.nrm; vDent=0.;
      // Dents: the metal is pushed along the hit, folded by a coarse noise, and sinks most in the middle. Wheels turn in their own space, far away from any dent.
      for(int i=0;i<uDents;i++){ vec3 d=v.pos-uDent[i].xyz; float k=dot(d,d)/(uDent[i].w*uDent[i].w); if(k<1.){ float w=(1.-k)*(1.-k), n=vnoise3(vOP*vec3(8.,10.,8.)+float(i)*3.7)-.5, m=vnoise3(vOP*vec3(19.,23.,19.)+float(i)*9.1)-.5; v.pos+=uDentDir[i].xyz*uDentDir[i].w*w*(1.+n*1.3)+vec3(n+m*.6,m*.5-.6*n,n-m*.5)*uDentDir[i].w*sqrt(w)*.8; vDent=max(vDent,w*smoothstep(.02,.10,uDentDir[i].w)); } } }` + (o.vertex || ''),
    defines: { ENV_IS_PROBE: 1, ...(o.defines || {}) }, surface: LIB.replace('uniform mat4 uCarM;', '') + (DENTED.has(name) ? surface.replace(/void surface\(inout Surface s\)\{/, 'void metal(inout Surface s){') + CRUMPLE : surface),
  });
  const cc = { defines: { CLEARCOAT: 1 } }, THICK = 'vec3 vertexWorld(vec3 wp,Vertex v,float t){ return wp+normalize(mat3(modelMatrix)*v.nrm)*clamp(distance(wp,uCam)*.0012-.0025,0.,.014); }';
  const simple = (name, albedo, rough, metal = 0, extra = '', o = {}) => mk(name, `void surface(inout Surface s){ s.albedo=${albedo}; s.roughness=${rough}; s.metallic=${metal.toFixed(2)}; ${extra} }`, o);
  const M = {
    paint: mk('paint', `
      float band(float x,float a,float b){ float w=max(fwidth(x),.0008); return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x)); }
      float stripes(vec3 p,vec3 n,float kind){ float side=smoothstep(.35,.6,abs(n.x))*step(.62,abs(p.x)), q=p.z-p.y*.75;
        if(kind<1.5) return band(abs(p.x),.055,.235)*(1.-side);
        return max(band(p.x,.16,.50)*(1.-side)*step(-.2,p.z),side*step(-.95,p.z)*max(band(q,-.62,-.30),max(band(q,-.24,-.12),band(q,-.07,-.02)))); }
      void surface(inout Surface s){ vec3 N=s.normal; float nv=saturate(dot(N,normalize(uCam-vWP))); float dist=distance(uCam,vWP);
        // metal flakes: tiny tilted mirrors, only resolved close up, otherwise they widen the base lobe
        vec3 c=floor(vOP*900.); vec3 r=vec3(hash13(c),hash13(c+7.),hash13(c+19.))-.5; float near=smoothstep(3.4,.7,dist);
        s.normal=normalize(N+r*.16*near); s.albedo=mix(uPaint*mix(.62,1.,smoothstep(.05,.35,luma(uPaint))),uFlake,.028+.105*pow(nv,3.))*(1.+near*.9*(hash13(c+3.)-.4)); s.metallic=uPaintMetal; s.roughness=mix(.44,.36,near);
        if(uStripe.w>.5){ float m=stripes(vOP,vON,uStripe.w); s.albedo=mix(s.albedo,uStripe.rgb,m); s.metallic*=1.-m; s.normal=normalize(mix(s.normal,N,m)); }
        // clearcoat with a hint of orange peel
        vec3 q=vOP*62.; vec3 peel=vec3(vnoise3(q),vnoise3(q+31.),vnoise3(q+67.))-.5; s.ccNormal=normalize(N+peel*.0045); s.clearcoat=1.; s.ccRough=.018;
        if(uWet>.35){ // beads of water
          vec3 a=abs(vON); vec2 w=a.y>.55?vOP.xz:(a.x>.5?vOP.zy:vOP.xy); w*=46.; vec2 id=floor(w); vec2 h=hash22(id); vec2 d=fract(w)-.5-(h-.5)*.55; float rad=.13+.24*h.x*h.y; float k=dot(d,d)/(rad*rad); float on=step(.35,h.x)*smoothstep(.35,.8,uWet)*step(k,1.)*smoothstep(9.,4.,dist);
          s.ccNormal=normalize(s.ccNormal+(a.y>.55?vec3(d.x,0.,d.y):(a.x>.5?vec3(0.,d.y,d.x):vec3(d.x,d.y,0.)))*on*2.6); }
        addDirt(s,vOP,vON,1.); }`, cc),
    carbon: mk('carbon', `
      void surface(inout Surface s){ vec2 w=(abs(vON.y)>.6?vOP.xz:(abs(vON.x)>.6?vOP.zy:vOP.xy))*260.; vec2 i=floor(w); float tw=step(.5,fract((i.x+i.y)*.25)); float near=smoothstep(3.2,.9,distance(uCam,vWP)); float f=mix(.5,tw,near);
        s.albedo=mix(vec3(.0065),vec3(.017),f); s.roughness=mix(.5,.34,f); s.metallic=.25; float low=smoothstep(.16,.38,vOP.y); s.clearcoat=.32*mix(.35,1.,low); s.ccRough=.20; s.f0*=mix(.22,1.,low); s.metallic*=low; s.ao*=mix(.4,1.,low); addDirt(s,vOP,vON,.7); /* sills and splitter lie in the shade of the body */ }`, cc),
    blackPlastic: simple('blackPlastic', 'vec3(.0085)', '.55', 0, 'addDirt(s,vOP,vON,.9);'),
    dark: simple('dark', 'vec3(.0035)', '.9'), gap: simple('gap', 'vec3(.0008)', '1.', 0, 's.f0=.0; s.ao=.25;'),
    mirrorGlass: simple('mirrorGlass', 'vec3(.105,.120,.145)', '.05', 1),
    chrome: simple('chrome', 'vec3(.46,.47,.49)', '.20', 1, 'addDirt(s,vOP,vON,.45);'), steel: simple('steel', 'vec3(.42,.42,.43)', '.3', 1, 'addDirt(s,vOP,vON,.5);'), emblem: simple('emblem', 'vec3(.72,.73,.75)', '.2', .5),
    rim: simple('rim', 'mix(uRim,vec3(luma(uRim)),.3)*1.3', '.34', .85), // same metal as the wheels: gills, crest of the keel, knobs in the cabin
    // Satin lacquer in front, black in the depth, a little paler than the chosen tone, so that bronze stays metal and never turns orange. A share of plain diffuse colour keeps the blades readable in the shade of the forest.
    // Close up, fine etched barbs run from the quill of each blade to its edges (9 blades, swept by .46 rad, see fittings/wheel.js).
    rimFace: mk('rimFace', 'void surface(inout Surface s){ float r=length(vOP.yz), w=r*(mod(atan(vOP.z,vOP.y)-.46*pow(clamp((r-.05)/.22,0.,1.1),1.5)+.34907,.69813)-.34907), q=(r-abs(w)*1.15)/.0042, barb=smoothstep(.25,.5,abs(fract(q)-.5))*(1.-smoothstep(.25,.6,fwidth(q)))*smoothstep(.0030,.0045,abs(w))*step(r,.262)*step(.07,r); vec3 c=uRim*2.2/(1.+1.4*uRim); c=mix(c,vec3(luma(c)),.42); s.albedo=c*mix(.55,1.,smoothstep(.05,.235,r))*(1.-.42*barb); s.metallic=.72; s.roughness=.32; float d=saturate(uDirt*.5*(vnoise3(vOP*24.)*.7+vnoise3(vOP*71.)*.5)-.16); s.albedo=mix(s.albedo,vec3(.10,.075,.052),d); s.roughness=mix(s.roughness,.85,d); s.metallic*=1.-d; }'),
    rimDark: simple('rimDark', 'vec3(.008)+uRim*.02', '.62', 0, 's.f0=.025; s.ao=.35;'), // sits in the wheel arch, the probe does not know that
    glass: mk('glass', 'void surface(inout Surface s){ s.albedo=vec3(.01); s.roughness=.03; s.opacity=.34; }', { blend: true }),
    lens: mk('lens', 'void surface(inout Surface s){ s.albedo=vec3(.012,.013,.015); s.roughness=.02; s.opacity=.22; }', { blend: true }),
    // A line of light gets a little thicker with distance, so that it stays one line and never breaks up into dots.
    shell: simple('shell', 'vec3(.1)', '.5'), // stands in for everything solid where only the shape counts
    lightWhite: simple('lightWhite', 'vec3(.5)', '.3', 0, 's.emissive=vec3(1.,1.02,1.06)*(uLights>.5?9.:3.6);', { vertex: THICK }),
    lightRed: simple('lightRed', 'vec3(.075,.003,.003)', '.16', 0, 's.emissive=vec3(1.,.035,.018)*((uLights>.5?.075:.03)+uBrake*5.);', { vertex: THICK }), lightRedOff: simple('lightRedOff', 'vec3(.055,.002,.002)', '.12', 0, 's.emissive=vec3(1.,.03,.015)*uBrake*2.5;'),
    leatherRed: mk('leatherRed', 'void surface(inout Surface s){ float g=vnoise3(vOP*420.)*.5+vnoise3(vOP*190.)*.5; float near=smoothstep(2.6,.8,distance(uCam,vWP)); s.albedo=vec3(.172,.074,.036)*mix(1.,.76+.44*g,near); s.roughness=.46+.12*g; s.sheen=.10; }'), // the key comes from the parts format, the hide is cognac
    // Seat trim on the humps: saddle tan hide, gathered into soft folds across the roll, darker in the folds and on its underside.
    hoopLeather: mk('hoopLeather', 'void surface(inout Surface s){ float g=vnoise3(vOP*420.)*.5+vnoise3(vOP*190.)*.5, q=vnoise3(vOP*vec3(58.,30.,34.))*.65+vnoise3(vOP*vec3(120.,64.,70.))*.35; float near=smoothstep(3.,.8,distance(uCam,vWP)), fold=smoothstep(.62,.30,q), under=smoothstep(.35,-.35,vON.y); vec3 w=vec3(vnoise3(vOP*46.),vnoise3(vOP*46.+19.),vnoise3(vOP*46.+43.))-.5; s.normal=normalize(s.normal+w*.30); s.albedo=vec3(.122,.052,.0255)*mix(1.,.78+.4*g,near)*(1.-.55*fold)*(1.-.5*under); s.ao=(1.-.35*fold)*(1.-.45*under); s.roughness=.55+.12*g; s.sheen=.05; }'),
    thread: simple('thread', 'vec3(.36,.205,.110)*(.8+.4*vnoise3(vOP*900.))', '.8', 0, 's.sheen=.25;'), // waxed thread, a little lighter than the hide
    leatherBlack: simple('leatherBlack', 'vec3(.013)*(.8+.4*vnoise3(vOP*300.))', '.55', 0, 's.sheen=.1;'), alcantara: simple('alcantara', 'vec3(.012)*(.7+.6*vnoise3(vOP*500.))', '.95', 0, 's.sheen=.6;'),
    rubber: simple('rubber', 'vec3(.0135)', '.86', 0, 'float r=length(vOP.yz); s.albedo=mix(s.albedo,vec3(.046,.040,.033),smoothstep(.325,.347,r)*(.4+.4*vnoise3(vOP*33.))); /* the tread carries the dust of the lane */ float d=saturate(uDirt*1.25*(vnoise3(vOP*19.)*.6+vnoise3(vOP*63.)*.6)-.22); s.albedo=mix(s.albedo,vec3(.060,.047,.035),d*.55); s.roughness=mix(s.roughness,.97,d);'),
    caliper: mk('caliper', 'void surface(inout Surface s){ s.albedo=vec3(.082,.052,.034); s.metallic=.55; s.roughness=.36; s.ao=.75; s.clearcoat=.5; s.ccRough=.08; }', cc), disc: simple('disc', 'vec3(.105,.103,.10)*(.85+.3*vnoise(vec2(length(vOP.yz)*420.,1.)))', '.42', 1, 's.ao=.45;'),
    skin: simple('skin', 'vec3(.40,.215,.135)*(.93+.14*vnoise3(vOP*60.))', '.52', 0, 's.trans=vec3(.02,.005,.002);'), cloth: simple('cloth', 'vec3(.075,.08,.09)*(.75+.5*vnoise3(vOP*vec3(520.,520.,520.)))', '.95', 0, 's.sheen=.5;'), hair: simple('hair', 'vec3(.012,.009,.008)*(.7+.6*vnoise3(vOP*vec3(260.,40.,260.)))', '.7', 0, 's.sheen=.4;'),
    // Badge ground: deep indigo enamel under a thick clear glaze.
    enamel: simple('enamel', 'vec3(.0065,.0115,.044)', '.38', 0, 's.clearcoat=1.; s.ccRough=.03; addDirt(s,vOP,vON,.5);', cc), wool: simple('wool', 'vec3(.40,.36,.285)*(.8+.4*vnoise3(vOP*vec3(420.,420.,420.)))', '.95', 0, 's.sheen=.5;'),
    plate: simple('plate', 'vec3(.31,.305,.275)', '.5', 0, 'addDirt(s,vOP,vON,.8);'), screen: simple('screen', 'vec3(.004)', '.08', 0, 's.emissive=vec3(.05,.08,.11);'),
  };
  return { M, u };
}
/** Paint presets, linear colours. metal = metallic share, flake = colour of the flakes. */
export const PAINT_COLORS = {
  default: { base: [0.012, 0.0175, 0.019], flake: [0.10, 0.16, 0.16], metal: 0.8 },
};
