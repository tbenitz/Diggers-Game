import * as T from 'three';
import {v,probe,shadow} from './studio.js';
import {along,side,at} from './simulation.js';
import {unlocked,clamp,ease} from './data.js';
import {surface} from './field.js';
import {createWalker} from '../models/vehicle.js';
export const views=['Chase','Cockpit','Hood','Drill','Rear','Inspection','Cinematic'];
export const walkingViews=['Follow','First person'];
const sky=new T.Color(0xb9cfd6),dark=new T.Color(0x101b24),sea=new T.Color(0x075460);
export function makeView(scene,sim){
 const camera=new T.PerspectiveCamera(64,1,.06,460);
 scene.background=sky.clone();scene.fog=new T.FogExp2(0xb9cfd6,.0087);
 scene.environment=probe(false);
 const sun=new T.DirectionalLight(0xffecd2,3.25),hemi=new T.HemisphereLight(0xbddfff,0xe0c0ac,1.55);
 const torch=new T.SpotLight(0xffefce,100,45,.76,.54,1.75),aux=new T.PointLight(0xffdeae,12,13,1.6);
 const work=new T.PointLight(0xbfedff,5,7,1.7);
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.045;sun.shadow.bias=-.0005;
 Object.assign(sun.shadow.camera,{left:-21,right:21,top:21,bottom:-21,near:.5,far:90});sun.shadow.camera.updateProjectionMatrix();
 scene.add(hemi,sun,sun.target,torch,torch.target,aux,work);
 const shade=shadow();scene.add(shade);
 const person=createWalker();scene.add(person.root);
 const cable=new T.Group(),tube=new T.CylinderGeometry(.028,.028,1,7),steel=new T.MeshStandardMaterial({color:0xf7ab3c,metalness:.51,emissive:0x47250c});
 for(let i=0;i<16;i++)cable.add(new T.Mesh(tube,steel));scene.add(cable);
 function updateCable(){
  const w=sim.winch;cable.visible=!!w;if(!w)return;
  const base=sim.hook(),end=sim.ropeEnd(),d=base.distanceTo(end);
  if(!w.anchor)w.len=d+.25;
  const sag=clamp(Math.sqrt(Math.max(0,w.len*w.len-d*d))*.38,.01,3);
  let previous=base;
  cable.children.forEach((m,i)=>{
   const t=(i+1)/16,p=base.clone().lerp(end,t);p.y-=4*sag*t*(1-t);
   const floor=sim.world.floor(p.x,p.y+1,p.z,2);
   p.y=Math.max(p.y,floor+.06);
   m.position.copy(previous).lerp(p,.5);m.scale.y=p.distanceTo(previous)+.01;
   m.quaternion.setFromUnitVectors(v(0,1,0),p.clone().sub(previous).normalize());previous=p;
  });
 }
 let inside=0,walking=false,install=0;
 const ctrl={camera,index:0,az:0,el:.29,dist:1,drone:false,camName:'Chase',fly:v(),
  reset(){this.index=0;this.az=0;this.el=.29;this.drone=false;this.dist=1},
  cycle(){this.drone=false;this.index=(this.index+1)%(sim.walking?2:views.length);this.az=0;this.el=this.index?.06:.29},
  orbit(dx,dy){this.az-=dx*.005;this.el=clamp(this.el+dy*.005,-1.27,1.43)},
  toggleDrone(){this.fly.copy(camera.position);this.drone=!this.drone;if(!this.drone)this.reset()},
  fit(){install=1.25},
  update(rig,k,dt,aspect){
   const {s,r,p,time,aim,world,u}=sim,stand=sim.walking,sw=sim.swap?.t??0;
   if(walking!==stand){this.reset();walking=stand;if(stand)this.az=sim.walkYaw-sim.yaw}
   install=Math.max(0,install-dt);
   rig.root.position.copy(r);rig.root.position.y+=Math.sin(time*91)*sim.load*.011+Math.sin(install/1.25*Math.PI)*.27;
   rig.root.rotation.copy(sim.rota);rig.setHead(s.head);
   rig.update({...aim,time,spin:sim.spin,travel:sim.travel,steer:sim.steer,suspension:sim.suspension,
    lights:sim.light,door:sim.door,swap:sw,speed:sim.speed,rpm:sim.rpm,load:sim.load,winch:sim.winch?.len||0});
   person.root.visible=!!sim.transition||stand;
   if(person.root.visible){
    person.root.position.copy(p);person.root.rotation.y=sim.walkYaw;
    person.update({time,speed:sim.walkSpeed,crouch:+!!sim.crouch,carry:!!sim.winch&&!sim.winch.anchor,jump:!sim.grounded,lights:sim.light});
   }
   updateCable();
   shade.position.copy(sim.local(0,.052,-.17));shade.quaternion.setFromEuler(sim.rota);shade.rotateX(-Math.PI/2);
   shade.visible=sim.vy>-.2;
   const under=surface(u.x,u.z)-u.y;
   inside=ease(inside,clamp((under-1)/6,0,1),6,dt);
   const wet=sim.water>1.9;
   scene.fog.color.copy(sky).lerp(dark,inside);
   if(wet)scene.fog.color.copy(sea);
   scene.fog.density=wet?.112:.0084+.018*inside;
   hemi.intensity=1.44*(1-inside)+.09;sun.intensity=3.44*(1-inside);
   scene.environmentIntensity=.73*(1-inside)+.045;
   sun.position.copy(u).add(v(19,30,-20));sun.target.position.copy(u);
   torch.color.set(s.paint[s.rig]?.light||'#fff1cf');
   torch.position.copy(stand?p.clone().add(v(0,1.4,0)):sim.local(0,2.3,-1.93));
   torch.target.position.copy(stand?at(p,sim.cameraFacing,0,1.38-Math.tan(this.el)*5,-5):sim.local(0,1.15+aim.pitch*7,-11));
   torch.intensity=sim.light?(stand?80:unlocked(s,'roof')?330:162):0;
   aux.position.copy(u).add(v(0,2.48,0));aux.intensity=sim.light?inside*(stand?7:20):0;
   work.position.copy(sim.local(0,2.12,-4));work.intensity=sim.drill?10:sim.light&&!stand?3:0;
   let view=this.index;
   if(sim.swap)view=3;
   // Keep the operator's heading fixed while torque swings the chassis.
   if(!stand)this.facing=sim.yaw;
   if(stand&&!this.drone)sim.cameraFacing=(this.facing??sim.yaw)+this.az;
   let yaw=stand?sim.cameraFacing:sim.yaw+this.az,el=this.el,fov=64,eye,focus;
   const look=(origin,heading,down)=>origin.clone().add(along(heading,5)).add(v(0,-5*Math.tan(down),0));
   if(this.drone){
    const mot=along(yaw,k.forward-k.reverse).add(side(yaw,k.right-k.left));
    mot.y=k.raise-k.lower+k.brake-k.crouch;
    const q=this.fly.clone().addScaledVector(mot,dt*(k.boost?17:7));
    if(q.distanceTo(u)<55&&world.density(q.x,q.y,q.z)<-.15)this.fly.copy(q);
    eye=this.fly.clone();focus=look(eye,yaw,el);
   }else if(stand&&sim.winch?.anchor&&view===0&&(k.reel||k.slack||sim.winch.tension>.02)){
    // Put the camera beside a loaded line, looking at both ends of the recovery.
    const target=sim.ropeEnd(),span=target.distanceTo(r);
    const center=target.clone().lerp(r,.52);center.y+=.7;
    const axis=Math.atan2(target.z-r.z,r.x-target.x);
    const dir=along(axis,-.85);dir.y=.59;
    const distance=clamp((span*.84+4.8)*this.dist,6,27);
    eye=center.clone();
    for(let d=.35;d<distance;d+=.28){
     const q=center.clone().addScaledVector(dir,d);
     if(world.density(q.x,q.y,q.z)>-.2)break;
     eye.copy(q);
    }
    if(eye.distanceTo(center)<3.4){eye=p.clone().add(v(0,1.7,0));person.root.visible=false}
    focus=center;fov=75;
   }else if(stand&&view===1){
    person.root.visible=false;eye=p.clone().add(v(0,sim.crouch?1:1.61,0));focus=look(eye,yaw,el);fov=74;
   }else if(stand||view===0||view===5||view===6||sim.transition){
    const seat=stand?p.clone().add(v(0,sim.crouch?.91:1.37,0)):sim.local(0,2.14,.12);
    if(view===6){yaw+=1.22+.35*Math.sin(time*.43);el=.34;fov=55}
    if(view===5){yaw+=.72;el+=.36}
    if(sim.transition){yaw+=.58;el=.29}
    if(!stand&&view===0&&!sim.transition)yaw+=.31*(1-inside);
    const len=(stand?4.3:view===6?12:view===5?7:9.65)*this.dist;
    const dir=along(yaw,-Math.cos(el));dir.y=Math.sin(el);
    let reach=len;
    for(let d=.26;d<len;d+=.22){
     const q=seat.clone().addScaledVector(dir,d);
     const body=stand?q.clone().sub(sim.r).applyAxisAngle(v(0,1,0),-sim.yaw):null;
     const occluded=stand&&body.y<2.84&&body.y>-.2&&Math.abs(body.x)<1.48&&body.z>-2.78&&body.z<2.85;
     if(occluded||world.density(q.x,q.y,q.z)>-.21){reach=Math.max(.2,d-.38);break}
    }
    if(reach<3.55&&!stand&&!sim.transition)view=2;
    eye=seat.clone().addScaledVector(dir,reach);
    focus=seat.clone().add(along(yaw,stand?1:2.9));focus.y-=stand?0:.63;
    if(stand&&reach<1.03){
     person.root.visible=false;eye=p.clone().add(v(0,sim.crouch?1:1.61,0));
     focus=look(eye,yaw,el);fov=74;
    }
   }
   if(!this.drone&&!stand&&!sim.transition){
    if(view===1){eye=rig.eye.clone().applyEuler(sim.rota).add(r);focus=look(eye,yaw,el+.079-sim.pitch);fov=82}
    if(view===2){eye=sim.local(-.16,2.18,-1.53);focus=look(eye,yaw,.22+el*.29-sim.pitch);fov=78}
    if(view===3){
     eye=sim.local(-2.66,2.31,-1.55);focus=sim.local(0,1.5,-4.7);fov=81;
     if(sim.swap){eye=sim.local(-5,3.1,-8);focus=sim.local(0,1.5,-4)}
     if(world.density(eye.x,eye.y,eye.z)>-.25)eye=sim.local(-1.17,2.3,-1.9);
    }
    if(view===4){eye=sim.local(0,2.34,2.4);focus=look(eye,yaw+Math.PI,.3+el+sim.pitch)}
   }
   this.camName=this.drone?'Survey drone':(stand?walkingViews:views)[view];
   camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();
   camera.position.copy(eye);camera.lookAt(focus);
  },
  dispose(){person.dispose();tube.dispose();steel.dispose();scene.environment.dispose();sun.shadow.dispose();
   shade.material.map.dispose();shade.material.dispose();shade.geometry.dispose()}
 };
 return ctrl;
}
