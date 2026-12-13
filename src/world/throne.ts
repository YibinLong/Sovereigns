import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";

// A near-field model in camera space. Both hands use real perspective and
// depth testing. Keep the outer edges framed independently of window width.
const vertexSource = `
precision highp float;
attribute vec3 position, normal;
attribute vec4 color;
uniform mat4 projection;
uniform float hand, gesture;
varying vec3 point, norm, pigment;
void main(){
 point=position;
 pigment=color.rgb;
 vec3 p=position;
 vec3 n=normal;
 float angle=gesture*color.g;
 vec2 origin=vec2(-.137,-.977);
 float extension=angle*smoothstep(.99,1.065,-p.z)*1.08;
 mat2 straighten=mat2(cos(extension),sin(extension),-sin(extension),cos(extension));
 vec2 knuckle=vec2(-.15,-1.04);
 p.yz=knuckle+straighten*(p.yz-knuckle);
 n.yz=straighten*n.yz;
 mat2 lift=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
 p.yz=origin+lift*(p.yz-origin);
 n.yz=lift*n.yz;
 p.x*=hand;
 n.x*=hand;
 norm=n;
 vec4 clip=projection*vec4(p,1.);
 float ratio=projection[0][0]/projection[1][1];
 clip.x+=hand*(1.-1.6*ratio)*clip.w;
 if(ratio>.625)clip.x=mix(hand*clip.w,clip.x,.625/ratio);
 gl_Position=clip;
}`;
const fragmentSource = `
precision highp float;
varying vec3 point,norm,pigment;
uniform float hand,veil;
float grain(vec3 p){
 p=fract(p*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float stone(vec3 p){
 vec3 i=floor(p),u=fract(p);
 u=u*u*(3.-2.*u);
 vec3 o=vec3(0.,1.,0.);
 return mix(mix(mix(grain(i),grain(i+o.yxx),u.x),mix(grain(i+o),grain(i+o.yyx),u.x),u.y),
 mix(mix(grain(i+o.xxy),grain(i+o.yxy),u.x),mix(grain(i+o.xyy),grain(i+1.),u.x),u.y),u.z);
}
void main(){
 vec3 n=normalize(norm);
 vec3 v=normalize(-vec3(point.x*hand,point.yz));
 vec3 sun=normalize(vec3(-.78,.57,-.57));
 float kind=floor(pigment.r*8.+.5);
 float warp=stone(point*26.)+.36*stone(point*97.);
 float grit=grain(floor(point*1040.));
 vec3 metal=mix(vec3(.85,.43,.106),vec3(.49,.49,.61),veil);
 vec3 jewel=mix(vec3(.038,.109,.28),vec3(.3,.026,.078),veil);
 vec3 base=mix(vec3(.81,.64,.47),vec3(.27,.24,.33),veil);
 float shine=.21;
 float vein=1.-smoothstep(.002,.018,abs(warp-.59));
 if(kind==1.){
   base=metal*(.48+.58*warp);
   shine=.95;
 }else if(kind==2.){
   base=jewel*(.6+warp);
   shine=1.45;
 }else if(kind==3.){
   float stitch=abs(sin(320.*point.y+4.*sin(136.*point.x)+sin(point.z*122.)));
   base=mix(jewel*.54,metal*.5,smoothstep(.982,.999,stitch)*smoothstep(.58,.75,warp));
 }else if(kind==4.){
   base=mix(vec3(.36,.24,.17),vec3(.107,.102,.149),veil);
 }else if(kind==5.){
   base*=.76;
 }else if(kind==6.){
   base=vec3(.027,.021,.033);
 }else{
   base=mix(base,metal,.29*vein);
 }
 base*=pigment.b*(.82+.21*warp+.12*grit);
 float light=max(0.,dot(n,sun));
 float rim=pow(1.-abs(dot(n,v)),3.);
 vec3 reflected=reflect(-v,n);
 float glint=pow(max(0.,dot(reflected,sun)),36.);
 float sky=smoothstep(.26,.65,reflected.y);
 vec3 lit=base*(vec3(.32,.34,.48)+vec3(1.24,.95,.68)*light);
 lit+=shine*(.46*sky*base+vec3(1.6,1.,.64)*glint);
 if(kind==1.)lit+=metal*1.8*pow(max(0.,1.-abs(reflected.y-.52)),32.);
 lit+=rim*vec3(.53,.32,.138)*(.22+.83*light);
 gl_FragColor=vec4(pow(max(lit,vec3(0.)),vec3(.54)),1.);
}`;

export function makeThrone(scene: Scene, model: AbstractMesh) {
  const pair = [model, model.clone("Left rail", null)!].map((mesh, i) => {
    const material = new ShaderMaterial(
      "Throne",
      scene,
      { vertexSource, fragmentSource },
      {
        attributes: ["position", "normal", "color"],
        uniforms: ["projection", "gesture", "veil", "hand"],
      },
    );
    material.backFaceCulling = false;
    material.setFloat("hand", i ? -1 : 1);
    mesh.material = material;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return { mesh, material };
  });
  return (visible: boolean, flip: boolean, t: number) => {
    pair.forEach(({ mesh, material }, i) => {
      mesh.setEnabled(visible);
      if (!visible) return;
      material.setFloat("veil", Number(flip));
      material.setFloat("gesture", i ? 0 : 1.03 * Math.sin(Math.PI * t) ** 2);
    });
  };
}
