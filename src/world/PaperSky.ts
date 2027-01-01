import * as THREE from 'three';

// A single sheet behind the model. Project rays onto a cylindrical panorama,
// advecting three layers independently of camera rotation.
export class PaperSky {
  readonly uniforms={wind:{value:new THREE.Vector3()},cameraAngles:{value:new THREE.Vector4()},hour:{value:14},cover:{value:.54}};
  readonly mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:this.uniforms,depthWrite:false,depthTest:false,
    vertexShader:`
      varying vec2 screen;
      void main(){screen=position.xy;gl_Position=vec4(position.xy,1.,1.);}
    `,
    fragmentShader:`
      varying vec2 screen;
      uniform vec4 cameraAngles;
      uniform float hour,cover;
      uniform vec3 wind;
      float random2(vec2 a){vec3 b=fract(a.xyx*vec3(.1031,.103,.0973));
        b+=dot(b,b.yzx+33.33);return fract((b.x+b.y)*b.z);}
      // Overlapping die-cut arcs, with a warm ply edge under the white paper.
      float cloud(vec2 p,float layer,float drift){
        p.x=mod(p.x,18.);
        float d=5.;
        for(int i=-1;i<=1;i++){
          float id=floor(p.x)+float(i);
          float seed=random2(vec2(mod(id,18.),layer));
          float billow=sin(seed*17.+drift*6.283185);
          vec2 q=vec2(p.x-id-.5,p.y-.22-.37*seed-.028*billow);
          float r=(.15+.45*seed)*smoothstep(0.,.88,cover+.36*(seed-.5))+.28*smoothstep(.64,1.,cover);
          r*=1.+.085*billow;
          float dome=min(length(q)-r*.71,min(length(q-vec2(.55,-.16)*r)-.45*r,length(q+vec2(.56,.19)*r)-.4*r));
          d=min(d,max(dome,-q.y-r*.42+q.x*q.x*.1));
        }
        return max(d,.002-cover);
      }
      void main(){
        vec2 p=screen*cameraAngles.zw;
        float pitch=cameraAngles.x;
        float horizontal=sin(pitch)-p.y*cos(pitch);
        float az=cameraAngles.y+atan(p.x,horizontal);
        float alt=atan(p.y*sin(pitch)-cos(pitch),length(vec2(horizontal,p.x)));
        float night=smoothstep(18.,21.1,hour);
        float day=smoothstep(6.,9.,hour)*(1.-smoothstep(16.,19.5,hour));
        vec3 horizon=mix(mix(vec3(1.,.65,.38),vec3(1.,.943,.795),day),vec3(.48,.39,.51),night);
        vec3 blue=mix(mix(vec3(.5,.46,.64),vec3(.31,.686,.816),day),vec3(.066,.118,.24),night);
        vec3 col=mix(horizon,blue,smoothstep(-.045,.22,alt));
        vec2 ray=vec2(sin(az),cos(az));
        float angle=radians(90.+(hour-6.)*12.85-180.*night);
        float rad=length(vec2(length(ray-vec2(sin(angle),cos(angle))),alt-.083-day*.098-night*.071));
        vec3 glow=mix(vec3(1.,.71,.32),vec3(.46,.69,1.),night);
        col+=glow*(.66*exp(-rad*10.)+.6*exp(-rad*36.));
        col=mix(col,vec3(1.,.99,.88),1.-smoothstep(.021,.023,rad));
        for(int i=0;i<3;i++){
          float layer=float(i);
          float drift=wind[i];
          float d=cloud(vec2(az*2.864789-drift,alt*4.8+.28-.31*layer),layer,drift);
          float aa=clamp(fwidth(d),.001,.012);
          vec3 paper=mix(vec3(1.,.984,.908),vec3(.37,.45,.61),night);
          paper=mix(paper,horizon,.23*(2.-layer));
          paper+=glow*exp(-rad*5.)*(1.-smoothstep(.0,.08,abs(d)))*.32;
          col*=1.-.085*(1.-smoothstep(.012,.049,d))*smoothstep(.01,.18,cover);
          col=mix(col,mix(paper,paper*vec3(.89,.84,.795),smoothstep(-.021,-.014,d)),
            (1.-smoothstep(-aa,aa,d))*smoothstep(0.,.12,cover));
        }
        // A soft halo spills over the lit edge of cloud paper.
        col+=glow*exp(-rad*14.)*.34*(1.-cover*.64);
        float grain=random2(gl_FragCoord.xy)-.5;
        gl_FragColor=vec4(col+grain*.032,1.);
      }
    `
  }));
  constructor(depthTest=false){
    this.mesh.frustumCulled=false;
    // At far depth, opaque city pixels can reject the cloud shader early.
    // Transparent buildings still blend over the sky afterwards.
    this.mesh.material.depthTest=depthTest;
    this.mesh.renderOrder=depthTest?10000:-10000;
  }
  update(pitch:number,bearing:number,fov:number,aspect:number,hour:number,zoom:number){
    this.mesh.visible=pitch>60&&zoom>15;
    const rad=Math.PI/180,k=Math.tan(fov*rad*.5);
    this.uniforms.cameraAngles.value.set(pitch*rad,bearing*rad,k*aspect,k);
    this.uniforms.hour.value=hour;
  }
  advance(seconds:number,enabled:boolean){
    if(!enabled||!this.mesh.visible||this.uniforms.cover.value<=0)return false;
    const wind=this.uniforms.wind.value,dt=Math.min(.1,Math.max(0,seconds));
    // 18 cells per panorama. A whole revolution also closes the billow cycle.
    wind.x=(wind.x+.018*dt)%18;
    wind.y=(wind.y+.037*dt)%18;
    wind.z=(wind.z+.062*dt)%18;
    return true;
  }
  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose()}
}
