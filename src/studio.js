import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {clamp} from './data.js';
export const v=(...p)=>new T.Vector3(...p);
export function canvasMap(w,h,draw,repeat=false){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 draw(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
 return t;
}
// Linear HDR panorama of the light banks and skylight for brushed metal and glass.
export function probe(inside){
 const w=256,h=128,p=new Uint16Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=i/w,a=j/h;
  const strip=(Math.abs(a-.67)<.036&&(u*5%1)<.61)||(Math.abs(a-.84)<.051&&(u*3%1)<.56);
  const n=inside?(strip?5.9:a>.52?.24: .09):(a>.5?.7+.4*a:.23);
  const sun=inside?0:14*Math.exp(-((u-.38)**2+(a-.75)**2)*1300);
  const offset=(i+j*w)*4;
  [n*.79+sun,n*.93+sun*.86,n*1.05+sun*.64,1].forEach((x,k)=>p[offset+k]=T.DataUtils.toHalfFloat(x));
 }
 const t=new T.DataTexture(p,w,h,T.RGBAFormat,T.HalfFloatType);
 t.mapping=T.EquirectangularReflectionMapping;t.needsUpdate=true;return t;
}
export function shadow(size=1){
 const tex=canvasMap(128,128,g=>{
  const a=g.createRadialGradient(64,64,4,64,64,62);
  a.addColorStop(0,'#000f');a.addColorStop(.54,'#000b');a.addColorStop(1,'#0000');
  g.fillStyle=a;g.fillRect(0,0,128,128);
 });
 const obj=new T.Mesh(new T.PlaneGeometry(4.9*size,10*size),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:.9}));
 obj.rotation.x=-Math.PI/2;return obj;
}
export function studio(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.045,160);
 scene.fog=new T.FogExp2(0x3b484f,.031);scene.background=new T.Color(0x25323b);
 scene.environment=probe(true);scene.environmentIntensity=1;
 const hemi=new T.HemisphereLight(0xe1f0ff,0x8f8375,1.35);
 const key=new T.DirectionalLight(0xffedd3,3.1),rim=new T.DirectionalLight(0xc7edff,3.7);
 key.position.set(6,9,-6);rim.position.set(-6,5,3);
 key.castShadow=true;Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.5,far:38});key.shadow.camera.updateProjectionMatrix();
 key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.015;key.shadow.bias=-.00028;
 scene.add(key,hemi,rim);
 const box=new T.BoxGeometry(),batches=new Map();
 function beam(x,y,z,w,h,d,m,yaw=0){
  if(!batches.has(m))batches.set(m,[]);
  batches.get(m).push(box.clone().scale(w,h,d).rotateY(yaw).translate(x,y,z));
 }
 const steel=new T.MeshStandardMaterial({color:0x263038,roughness:.59,metalness:.52});
 const dark=new T.MeshStandardMaterial({color:0x19222c,roughness:.9});
 const amber=new T.MeshStandardMaterial({color:0xef951c,roughness:.67});
 const lit=new T.MeshBasicMaterial({color:0xc1d8e2,toneMapped:false});
 const dull=new T.MeshBasicMaterial({color:0x60737d});
 const glow=new T.MeshBasicMaterial({color:0xffac35,toneMapped:false});
 for(let i=0;i<4;i++){
  let angle=i*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
  const wall=(x,y,r,w,h,d,m)=>beam(c*x+s*r,y,c*r-s*x,w,h,d,m,angle);
  wall(0,5,15,31,13,.6,dark);
  for(let j=-15;j<=15;j+=5){
   wall(j,5,14.4,.46,12,.88,steel);wall(j,.76,13.86,.49,1.52,.26,amber);
   for(let h=0;h<3;h++)wall(j,.27+h*.44,13.7,.5,.21,.06,dark);
   if(j===15)continue;
   wall(j+2.5,3.22,14.36,4.46,.075,.14,steel);
   wall(j+2.5,5.85,14.22,4.42,.11,.11,lit);
   for(let a=0;a<5;a++)wall(j+.78+a*.86,7.74,14.49,.79,2.76,.14,(j+a)%4===0?dull:lit);
   for(let a=0;a<21;a++)wall(j+2.5,.22+a*.25,14.51,4.48,.08,.19,steel);
   wall(j+2.5,2.6,14.32,4.43,.05,.1,amber);
   wall(j+.49,2.2,14,.1,1.5,.14,glow);
  }
  wall(0,7.41,14.3,31,.18,.47,steel);
  wall(0,5.66,14.2,31,.24,.74,steel);
  wall(0,1.27,14.2,31,.28,.34,dark);
  wall(0,1.6,14.2,31,.06,.17,steel);
  wall(0,.38,12.71,27,.76,1.2,dark);
  wall(0,.78,12.65,27,.05,1.2,steel);
 }
 for(let x=-15;x<=15;x+=4){beam(x,9,0,.45,.64,31,steel);beam(x,8.65,0,.14,.1,12,lit)}
 for(let i=0;i<64;i++){
  const y=i*Math.PI/32,rad=6.1;
  beam(Math.sin(y)*rad,.016,Math.cos(y)*rad,.12,.012,i%4?.16:.38,i%4?steel:amber,y);
 }
 for(const [m,arr] of batches){
  const mesh=new T.Mesh(mergeGeometries(arr),m);scene.add(mesh);arr.forEach(g=>g.dispose());
 }
 const tex=canvasMap(1024,1024,(g,w,h)=>{
  g.fillStyle='#454f55';g.fillRect(0,0,w,h);
  const px=g.getImageData(0,0,w,h);
  for(let j=0;j<px.data.length;j+=4){
   const d=(Math.random()-.5)*28;
   for(let i=0;i<3;i++)px.data[j+i]+=d;
  }g.putImageData(px,0,0);g.strokeStyle='#191f22';g.lineWidth=4;
  g.strokeRect(0,0,w,h);g.strokeRect(0,0,w/2,h/2);g.strokeRect(w/2,h/2,w/2,h/2);
  for(let j=0;j<340;j++){
   g.globalAlpha=Math.random()*.08;g.fillStyle=Math.random()>.55?'#070707':'#b8bbbe';
   g.beginPath();g.ellipse(Math.random()*w,Math.random()*h,Math.random()*63,Math.random()*30,0,0,6.29);g.fill();
  }
 },true);tex.repeat.set(6,6);
 const floor=new T.Mesh(new T.PlaneGeometry(40,40),new T.MeshStandardMaterial({map:tex,metalness:.32,roughness:.63,roughnessMap:tex,bumpMap:tex,bumpScale:.025}));
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 for(const [r,t,m] of [[5.72,.04,amber],[5.8,.11,steel],[6.39,.034,steel],[6.56,.029,steel],[7,.015,amber]]){
  const ring=new T.Mesh(new T.RingGeometry(r,r+t,150),m);ring.rotation.x=-Math.PI/2;ring.position.y=.008;scene.add(ring);
 }
 const shade=shadow(1.25);shade.position.set(0,.023,-.47);scene.add(shade);
 const bitShadow=shadow(.62);bitShadow.position.set(0,.022,-4.2);scene.add(bitShadow);
 const cable=new T.Mesh(new T.CylinderGeometry(.029,.029,1,8),steel);
 const hook=new T.Mesh(new T.TorusGeometry(.18,.055,8,12),amber);scene.add(cable,hook);
 let angle=-2.38,el=.21,zoom=1,view='orbit',motion='idle',t0=0;
 const views={orbit:[-2.36,.22,1],front:[Math.PI,.16,1],rear:[0,.24,.83],side:[-Math.PI/2,.18,1],bit:[-2.24,.28,.47],cab:[0,0,1]};
 return {scene,camera,views,get active(){return motion!=='idle'},
  orbit(x,y){angle-=x*.008;el=clamp(el+y*.006,view==='cab'?-.95:.025,1.5)},
  zoom(n){zoom=clamp(zoom+n*.0008,.29,1.57)},
  select(name){[angle,el,zoom]=views[name];view=name},
  demo(id,time){motion=id;t0=time;this.select(id==='winch'||id==='exit'?'rear':id==='suspension'?'side':id==='drill'?'bit':'orbit')},
  update(rig,time,aspect){
   const t=time-t0,osc=Math.sin(3*t),jump=motion==='suspension'?.18*osc:0;
   const winch=motion==='winch'?1.75*(1-Math.cos(1.5*t)):0;
   const rpm=motion==='drill'?128:0;
   cable.visible=hook.visible=winch>.05;cable.position.set(0,.83,2.65+winch*.5);
   cable.rotation.x=Math.PI/2;cable.scale.y=winch;hook.position.set(0,.83,2.67+winch);
   rig.root.position.y=Math.abs(jump);rig.root.rotation.z=jump*.42;
   rig.update({time,spin:rpm*t*.10472,suspension:[jump,-jump,-jump,jump],lights:true,speed:0,steer:jump,travel:0,
    door:motion==='exit'?.5-.5*Math.cos(2*t):0,pitch:motion==='drill'?.15+.12*osc:.06,winch,rpm,load:0,spread:.4,swap:0,lift:0,extend:0,yaw:0});
   const small=aspect<1.12;
   const target=view==='bit'?v(0,1.5,-4.55):view==='rear'?v(0,1.4,1.3):v(0,1.37,-1.55);
   const d=Math.max(12.4,21/aspect)*zoom;
   camera.aspect=aspect;camera.fov=view==='cab'?80:34;
   camera.clearViewOffset();
   if(view==='cab'){camera.position.copy(rig.eye);camera.rotation.set(-.37-el,angle-.06,0,'YXZ')}
   else{
    camera.position.setFromSphericalCoords(d,Math.PI/2-el,angle).add(target);camera.lookAt(target);
    camera.setViewOffset(aspect*1000,1000,small?0:-aspect*105,small?0:22,aspect*1000,1000);
   }
   camera.updateProjectionMatrix();
  }
 };
}
