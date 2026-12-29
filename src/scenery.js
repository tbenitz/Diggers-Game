import * as T from 'three';
import {regions,biome,caves,surface,column,noise} from './field.js';
import {atmosphere} from '../models/scenery-atmosphere.js';
import {plants,random} from '../models/scenery-plants.js';
import {deposits,oldMine} from '../models/scenery-deposits.js';
import {waters} from '../models/scenery-water.js';

const capacities={fir:78,trunk:78,stand:560,grass:1472,flowers:256,cactus:100,boulder:254,
  scree:966,contact:158,post:8,spar:416,drip:174,nugget:48,shell:6,lamp:96,beam:80,panel:70,axle:40};
const rockColor=[0x978d7d,0xcc845c,0xc3d9ec,0x7d796a,0x53484a,0x938d74,0xa89c82,0x988876,0x847a92,0xb06c4e];
const firDensity=[.28,0,.11,.59,0,.16,.067,.19,.1,0];
const grassColor=[0xd3e0ab,0xffd59e,0xfffaff,0xaae8a5,0xc97941,0xc2dba3,0xffeb9b,0xd9b66f,0xc2e1d4,0xe7ae68];
const crystalColor=[0x38ecff,0xffba40,0x90efff,0x4effa8,0xff662a,0x66ffd6,0xffdb4e,0xfba84b,0xd371ff,0xff9066];
const gems=['Fluorite','Sunstone','Blue beryl','Malachite','Fire opal','Apatite','Citrine','Amber','Amethyst','Carnelian'];
const names=['Ammonite imprint','Pyritized nautilus','Marine fossil','Petrified shell'];
const TAU=Math.PI*2;
const {sin,cos,abs,sqrt}=Math;
const sq=(x,z)=>x*x+z*z;
function streamDistance2(x,z,c){
  const u=x-c.x-.66*c.rx,v=z-c.z+.46*c.rz,dx=-.16*c.rx,dz=.26*c.rz;
  const t=T.MathUtils.clamp((u*dx+v*dz)/sq(dx,dz),0,1);
  return sq(u-t*dx,v-t*dz);
}

export function createScenery(scene,terrain,seed,collectedIDs=[]){
  const group=new T.Group(),sky=atmosphere(seed),water=waters(seed),anchors=[],discoveries=[];
  const collected=new Set(collectedIDs),mesh={},matrix=new T.Object3D(),color=new T.Color();
  group.name='Living terrain';group.add(sky,water.group);scene.add(group);
  const glowA=new T.PointLight(0x35dafa,0,16,1.38);
  const glowB=new T.PointLight(0x2d93ff,0,22,1.27);
  group.add(glowA,glowB);
  const assets={...plants(seed),...deposits(seed)};
  for(const [name,[geo,mat,shadow]] of Object.entries(assets)){
    const m=new T.InstancedMesh(geo,mat,capacities[name]);
    m.name=name;m.count=0;m.castShadow=!!shadow;
    m.receiveShadow=!mat.isMeshBasicMaterial;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(m);mesh[name]=m;
  }
  const list=Object.values(mesh);
  function put(key,x,y,z,sx,sy,sz,tint=0xffffff,yaw=0,pitch=0,roll=0) {
    const m=mesh[key],i=m.count;
    if(i===capacities[key])return;
    matrix.position.set(x,y,z);matrix.rotation.set(pitch,yaw,roll,'YXZ');
    matrix.scale.set(sx,sy,sz);matrix.updateMatrix();
    m.setMatrixAt(i,matrix.matrix);
    m.setColorAt(i,color.setHex(tint));
    m.count++;
  }
  function attach(name,x,y,z,radius,strength){
    anchors.push({name,id:name+'_'+Math.round(10*x)+'_'+Math.round(10*z),strength,
      pos:new T.Vector3(x,y,z),radius});
  }
  function contact(x,y,z,r){
    put('contact',x,y+.04,z,r,1,r);
  }
  function pylon(x,y,z,a){
    if(terrain.density(x,y-.35,z)<0)return;
    put('post',x,y,z,1,1,1,0xffffff,a);
    contact(x,y,z,1.1);
    attach('Recovery station',x,y+1.59,z,.42,1);
  }
  function tree(x,y,z,s,a,close,frozen=false) {
    const tint=frozen?0xcde7ff:s>1?0x97b1a3:0xbfc79f;
    if(close){
      put('fir',x,y,z,s,s,s,tint,a);
      put('trunk',x,y,z,s,s,s,0xffffff,a);
      contact(x,y,z,1.54*s);
      attach('Fir trunk',x,y+1,z,.215*s,.81);
    }else put('stand',x,y,z,s,s,s,tint,a);
  }
  function stone(x,y,z,s,tint,a,close){
    if(collected.has('Rock outcrop_'+Math.round(10*x)+'_'+Math.round(10*z)))return;
    put('boulder',x,y-.13*s,z,s,.83*s,.86*s,tint,a);
    if(close){
      contact(x,y,z,s*1.41);
      if(s>.57)attach('Rock outcrop',x,y+Math.min(.92,.54*s),z,.81*s,.94);
    }
  }
  function homeDecor(p){
    for(let i=0;i<regions.length;i++){
      const {x,z}=regions[i];
      if(sq(p.x-x,p.z-z)>68*68||p.y< -18)continue;
      pylon(x-5.6,surface(x-5.6,z-9),z-9,.38);
      pylon(x+5.7,surface(x+5.7,z+4),z+4,-.77);
      if(i===7){
        const xx=x+7.82,yy=surface(xx,z-2);
        oldMine(put,xx,yy,z-2);
        attach('Mine wagon',xx,yy+.91,z-2,.89,1);
      }
      if(i!==0)continue;
      // Survey cedars and talus mark the entrance without blocking the truck.
      for(const [tx,tz,s] of [[-7.55,-4.2,.96],[-10,-9.5,1.22],[7.91,-7.86,1.14],[10,-5,.65],
        [11.2,1.5,1.24],[-11.2,3.3,.8],[-7.75,6,.69],[9.7,8.2,.94]]) {
        const y=surface(tx,tz);
        if(terrain.density(tx,y-.36,tz)>0)tree(tx,y-.14,tz,s,tx*6,sq(p.x-tx,p.z-tz)<700);
      }
      for(const [tx,tz,s] of [[-6.85,-11.39,1.25],[6.6,-12,1.98],[-5.12,-12.05,.78],[8.3,-10,1],[-7.35,-.3,1.04]]){
        const y=surface(tx,tz);
        if(terrain.density(tx,y-.44,tz)>0)stone(tx,y-.21*s,tz,s,0x9e9689,tx*2,true);
      }
    }
  }
  function surfaceRing(p) {
    homeDecor(p);
    const cell=3.46,ix=Math.round(p.x/cell),iz=Math.round(p.z/cell);
    for(let i=ix-22;i<=ix+22;i++)for(let k=iz-22;k<=iz+22;k++){
      const rng=random(Math.imul(i,2113929217)^Math.imul(k,1121321283)^seed);
      const x=(i+rng()*.9)*cell,z=(k+rng()*.9)*cell;
      const d=sq(x-p.x,z-p.z);
      if(d>72*72)continue;
      const region=biome(x,z),{x:ox,z:oz}=regions[region];
      const y=surface(x,z),close=d<24*24;
      if((y< -2&&region===5)||p.y<y-39)continue;
      const clear=abs(x-ox)<(region===0?11:7.5)&&z-oz>(region===0?-42:-15)&&z-oz<10;
      const choice=rng(),s=.55+rng()*.73,a=TAU*rng();
      if(!clear) {
        const incline=Math.max(abs(surface(x+.7,z)-y),abs(surface(x,z+.7)-y));
        const forest=(.57+noise(x*.052,z*.079)*.81)*firDensity[region];
        if(close&&terrain.density(x,y-.34,z)<0)continue;
        if(choice<forest&&incline<.76&&y<25){
          tree(x,y-.14,z,s,a,close,region===2);
        }else if((region===1||region===9)&&choice<.096&&incline<.51) {
          put('cactus',x,y,z,s,s,s,0xffffff,a);
        }else if(choice>.86&&d<49*49){
          const scale=(.27+1.12*rng()**2)*(incline>.84?2.2:1);
          if(incline<.85)stone(x,y,z,scale,rockColor[region],a,close);
        }else if(region===8&&choice>.58&&d<41*41){
          cluster(x,y,z,.58*s,0xd59cff,rng,3);
        }
      }
      if(!close||p.y<y-14)continue;
      const arid=region===1||region===4||region===2||region===9;
      const patch=noise(x*.16,z*.16);
      const count=arid?3:8+Math.floor(patch*17);
      for(let h=0;h<count;h++){
        const u=x+(rng()-.5)*cell*1.27,v=z+(rng()-.5)*cell*1.27;
        const floor=surface(u,v),b=.42+rng()*.77,yaw=rng()*TAU;
        if(abs(floor-y)>2||abs(surface(u+.5,v)-floor)>.44||abs(surface(u,v+.5)-floor)>.44||terrain.density(u,floor-.17,v)<-.03)continue;
        const wheelpath=abs(u-ox)<2.7&&abs(v-oz)<16;
        if(h<2||arid&&rng()>.32) {
          const scale=(.03+.16*rng()**2)*(wheelpath?.36:1);
          put('scree',u,floor+.012,v,scale,scale*.57,scale*.72,rockColor[region],yaw);
        }else if(!wheelpath&&region!==4&&region!==2&&floor<14){
          const height=(arid?.48:1)*b*(.48+patch);
          put(h===4&&patch>.48?'flowers':'grass',u,floor-.061,v,b*.78,height*.84,b*.78,grassColor[region],yaw);
        }
      }
    }
  }
  function halo(x,y,z,s,tint){
    put('lamp',x,y,z,s,s,1,tint);
    put('lamp',x,y,z,s,s,1,tint,Math.PI/2);
  }
  function cluster(x,y,z,s,tint,rng,n=8){
    for(let i=0;i<n;i++){
      const a=i*2.3999,lean=i?.25+rng()*.73:.09,r=(.11+rng()*.085)*s;
      const height=i?(.44+rng()*.62)*s:1.41*s;
      const sx=x+.3*s*Math.sin(a),sz=z+.3*s*Math.cos(a);
      put('spar',sx,y-.09,sz,r,height,r,tint,a,lean);
    }
    halo(x,y+.61*s,z,3.22*s,tint);
  }
  function specimen(id,name,kind,value,x,y,z,detail) {
    if(collected.has(id))return;
    const h=terrain.floor(x,y+1.75,z,11);
    if(!Number.isFinite(h))return;
    discoveries.push({id,name,kind,value,pos:new T.Vector3(x,h+.68,z)});
    detail(h);
  }
  function cavern(c,index) {
    const {x,y,z,rx,ry,rz,biome:id,lake}=c;
    const rng=random(seed+index*93874),tint=crystalColor[id],rock=rockColor[id];
    const fx=x+.66*rx,fz=z-.46*rz,fy=Math.min(6,ry*.39);
    // Cut ledge carries the lip of the waterfall. Rock scale grows towards its foot.
    for(let k=0;k<12;k++){
      const a=rng()*.6;
      put('boulder',fx+.8+(k%3)*.86,y+Math.floor(k/3)*fy*.23,fz-1.23,
        1.72,fy*.36,1.8,rock,a);
    }
    for(let k=0;k<63;k++){
      const a=rng()*TAU,d=.54+rng()*.41;
      const xx=x+rx*d*sin(a),zz=z+rz*d*cos(a);
      const feature=column(xx,zz).features.find(f=>f.low<y+1&&f.low>y-3.7);
      if(!feature||feature.wall<=.15)continue;
      const {low,high}=feature,scale=rng()**2;
      const radius=.12+.65*scale,length=1+ry*(.04+.26*scale);
      if(terrain.density(xx,high+.45,zz)>.04) {
        put('drip',xx,high+.13,zz,radius,length,radius,rock,a,Math.PI);
        put('drip',xx+.35,high+.12,zz,radius*.62,length*.52,radius*.62,rock,a,Math.PI);
      }
      if(abs(xx-x)<3.65||terrain.density(xx,low-.38,zz)<0||sq(xx-lake.x,zz-lake.z)<lake.r*lake.r)continue;
      if(k%6===0)cluster(xx,low,zz,1+scale*2.11,tint,rng);
      else if(k%3===1)put('drip',xx,low-.11,zz,radius,length*.73,radius,rock,a);
      else put('boulder',xx,low,zz,radius*1.44,radius,radius,rock,a);
    }
    for(let k=0;k<88;k++){
      const a=rng()*TAU,d=.95+rng()*.14;
      const xx=lake.x+lake.r*d*sin(a),zz=lake.z+lake.r*d*cos(a),s=.09+.53*rng()**2;
      if(xx<x+3.7||streamDistance2(xx,zz,c)<1.3)continue;
      put('scree',xx,y-.07,zz,s,s*.67,s*.96,rock,a);
    }
    const u=x-.28*rx,v=z-.55*rz;
    cluster(u,y,v,2.97,tint,rng,10);
    cluster(x+.21*rx,y,z-.56*rz,1.78,tint,rng,8);
    cluster(x+.23*rx,y,z+.32*rz,1.36,tint,rng);
    if(id===7||index%5===3)oldMine(put,x-.53*rx,y,z+.13*rz);
    if(!c.deep)pylon(x-.39*rx,y,z+.38*rz,.62);
    const dx=x-Math.min(.18*rx,2.7),dz=z+.59*rz;
    specimen('gem'+index,gems[id]+' cluster','Crystal',c.deep?580:195,dx,y,dz,h=>{
      cluster(dx,h,dz,1.19,tint,rng);
      put('boulder',dx,h,dz,.64,.23,.51,0x5f5560);
      halo(dx,h+1.42,dz,2.14,0xffffff);
    });
    const gx=x+.045*rx,gz=z-.48*rz;
    specimen('vein'+index,'Native gold','Gold',c.deep?780:320,gx,y,gz,h=>{
      put('boulder',gx,h,gz,.88,.61,.95,0x625b55);
      for(let j=0;j<22;j++){
        const a=TAU*rng(),r=.64*rng(),s=.04+.19*rng();
        put('nugget',gx+cos(a)*r,h+.63-.27*r,gz+sin(a)*r,s,s,s,0xffffff,a);
      }
      halo(gx,h+.78,gz,2.39,0xffaf39);
    });
    const sx=x-.49*rx,sz=z+.03*rz;
    specimen('fossil'+index,names[index%names.length],'Fossil',c.deep?655:280,sx,y,sz,h=>{
      put('boulder',sx,h,sz,.82,.35,.71,0x6f604e);
      put('shell',sx,h+.65,sz,1.32,1.32,1.32,0xffffff,.82,-.19);
      halo(sx,h+.66,sz,2.69,0xffd690);
    });
  }
  function waterAt(x,y,z){
    if(x< -370&&z>105&&y>-12)return -3;
    for(const c of caves){
      if(abs(c.y-y)>6||abs(c.x-x)>c.rx+1||abs(c.z-z)>c.rz+1)continue;
      const {lake}=c;
      if(sq(x-lake.x,z-lake.z)<1.11*lake.r**2||streamDistance2(x,z,c)<.61)return lake.y;
    }
    return -Infinity;
  }
  function nearest(p) {
    let id=-1,best=48*48;
    for(let i=0;i<caves.length;i++){
      const c=caves[i];
      const q=sq(p.x-c.x,p.z-c.z)+(p.y-c.y-2)**2;
      if(q<best){best=q;id=i}
    }
    return id;
  }
  let center=new T.Vector3(1e4,1e4,1e4),lastRev=-1,revisionTime=-2,active=-2,refresh=true;
  function update(pos,time) {
    const index=nearest(pos),c=caves[index];
    sky.position.set(pos.x,Math.max(-20,pos.y*.32),pos.z);
    sky.visible=pos.y> -38;
    const underground=surface(pos.x,pos.z)-pos.y>4.5;
    water.update(pos,time,c);
    if(c){
      glowA.position.set(c.x-c.rx*.26,c.y+3,c.z-c.rz*.44);
      glowA.color.setHex(crystalColor[c.biome]);
      glowB.position.set(c.lake.x,c.y+2.4,c.z-.14*c.rz);
      const weight=(underground?1:0)*T.MathUtils.clamp((37-Math.hypot(pos.x-c.x,pos.z-c.z))*.095,0,1);
      glowA.intensity=weight*(30+2*Math.sin(time*.91));
      glowB.intensity=weight*(43+3*Math.cos(time*.83));
    }else glowA.intensity=glowB.intensity=0;
    if(index===active&&!refresh&&pos.distanceToSquared(center)<3.45**2&&
       (terrain.revision===lastRev||time-revisionTime<.45))return;
    center.copy(pos);refresh=false;lastRev=terrain.revision;revisionTime=time;active=index;
    for(const m of list)m.count=0;
    anchors.length=discoveries.length=0;
    if(pos.y> -30)surfaceRing(pos);
    if(c)cavern(c,index);
    for(const m of list){
      m.visible=m.count>0;
      if(m.count>0){
        m.instanceMatrix.needsUpdate=true;
        m.instanceColor.needsUpdate=true;
        m.computeBoundingSphere();
      }
    }
  }
  function collect(id) {
    collected.add(id);
    const i=discoveries.findIndex(d=>d.id===id);
    if(i!==-1)discoveries.splice(i,1);
    refresh=true;
  }
  function dispose(){
    scene.remove(group);
    const resources=new Set();
    group.traverse(m=>{
      if(!m.isMesh)return;
      if(m.isInstancedMesh)m.dispose();
      resources.add(m.geometry);resources.add(m.material);
      for(const x of Object.values(m.material))if(x?.isTexture)resources.add(x);
    });
    for(const r of resources)r.dispose();
  }
  return {group,anchors,discoveries,update,waterAt,collect,dispose};
}
