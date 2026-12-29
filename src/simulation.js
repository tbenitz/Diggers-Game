import {Vector3, Euler} from 'three';
import {surface,material,biome,caves,regions} from './field.js';
import {trucks,heads,rocks,clamp,ease,infinite,unlocked} from './data.js';
const V=(...p)=>new Vector3(...p);
export const along=(yaw,r=1)=>V(-Math.sin(yaw)*r,0,-Math.cos(yaw)*r);
export const side=(yaw,r=1)=>V(Math.cos(yaw)*r,0,-Math.sin(yaw)*r);
export const at=(p,yaw,x,y,z)=>V(x,y,z).applyAxisAngle(V(0,1,0),yaw).add(p);
const avg=(a,b)=>(a+b)*.5;
const wheels=[[-1,-1.73],[1,-1.73],[-1,1.73],[1,1.73]];
export class Simulation{
 constructor(s,world,land,lengths,notify,impact){
  Object.assign(this,{s,world,land,lengths,notify,impact});
  this.r=V(...(s.pos||[0,0,0]));this.yaw=s.angle||0;
  this.p=V();this.walking=false;this.walkYaw=this.yaw;this.light=true;
  this.speed=this.steer=this.travel=this.pitch=this.roll=this.spin=this.load=this.rpm=this.vy=this.jump=this.walkSpeed=this.heat=0;
  this.aim=s.aim||{lift:0,extend:0,pitch:0,yaw:0,spread:0};this.power=s.power||1;
  this.suspension=[0,0,0,0];this.tool='anchor';this.time=this.lastCut=this.delay=this.door=0;
  this.winch=null;this.lastCenter=V(1000,1000,1000);this.tip=V();this.cameraFacing=0;
  this.floorY=this.r.y;this.mat=0;this.swap=null;this.chamber=-1;this.scanDelay=0;this.rebuild();
 }
 rebuild(){
  this.sites=this.s.structures.filter(o=>['anchor','arch','hoist','shed','rack'].includes(o.id))
   .map(o=>({id:o.uid,name:'Installed '+o.id,strength:1,pos:V(o.x,o.y+1,o.z),radius:.24}));
  this.decks=this.s.structures.filter(o=>['bridge','ramp','floor','platform','mat','board'].includes(o.id));
 }
 get u(){return this.walking?this.p:this.r}
 get radius(){return heads[this.s.head][1]+(this.s.head===10?1.25*this.aim.spread:0)}
 get capacity(){return Math.floor(110*trucks[this.s.rig][5]*(unlocked(this.s,'cargo')?2:1))}
 get lineLimit(){return unlocked(this.s,'cable')?65:32}
 get rota(){return new Euler(this.pitch,this.yaw,this.roll,'YXZ')}
 get water(){const p=this.u;return this.land.waterAt(p.x,p.y,p.z)-p.y}
 local(x,y,z){return V(x,y,z).applyEuler(this.rota).add(this.r)}
 nearAnchor(){
  let best=3.6,chosen;
  for(const a of [...this.land.anchors,...this.sites]){
   const d=a.pos.distanceTo(this.p.clone().add(V(0,1,0)));
   if(d<best){best=d;chosen=a}
  }
  return chosen;
 }
 hook(){return this.local(0,.83,this.winch?.front?-2.65:2.65)}
 ropeEnd(){return this.winch?.anchor?.pos||at(this.p,this.walkYaw,.35,1.1,-.12)}
 cable(front){
  if(!this.s.cable)return this.notify('Fit a spare cable in Equipment');
  if(this.winch){this.winch=null;this.notify('Cable released');return}
  if(!this.walking)return this.notify('Exit the rig to carry a line');
  this.winch={front,len:0,tension:0,velocity:0};this.notify('Walk to a tree, rock or pylon and press T');
 }
 connect(){
  const w=this.winch;if(!w||w.anchor||!this.walking)return false;
  const a=this.nearAnchor(); if(!a)return false;
  const d=this.hook().distanceTo(a.pos);
  if(d>this.lineLimit){this.notify('Out of cable range');return true}
  w.anchor=a;w.len=d+.4;this.notify(a.name+' connected · Hold Y to pull');return true;
 }
 ground(x,y,z,drop=8){
  let h=this.world.floor(x,y,z,drop);
  for(const o of this.decks){
   const dx=x-o.x,dz=z-o.z,c=Math.cos(o.yaw),s=Math.sin(o.yaw),u=dx*c-dz*s,v=dx*s+dz*c;
   const len=o.id==='bridge'?4:o.id==='ramp'?3:2;
   if(Math.abs(u)>2||Math.abs(v)>len)continue;
   const top=o.y+(o.id==='ramp'?1.08-.34*v:o.id==='platform'?1:.09);
   if(top<=y+.05)h=Math.max(h,top);
  }
  return h;
 }
 blocked(q,rad,walk=false){
  for(const o of this.land.anchors){
   if(Math.abs(o.pos.y-q.y)<3&&(o.pos.x-q.x)**2+(o.pos.z-q.z)**2<(o.radius+rad)**2)return true;
  }
  for(const o of this.s.structures){
   if(o.id!=='door'||o.open||Math.abs(q.y-o.y)>2.7)continue;
   const u=V(q.x-o.x,0,q.z-o.z).applyAxisAngle(V(0,1,0),-o.yaw);
   if(Math.abs(u.x)<2.05+rad&&Math.abs(u.z)<.16+rad)return true;
  }
  return false;
 }
 exit(){
  if(this.transition||this.swap)return;
  if(this.walking){
   if(this.r.distanceTo(this.p)>6.6)return this.notify('Return to the rig to enter');
   if(this.winch&&!this.winch.anchor)this.winch=null;
   this.transition={time:0,out:false,to:this.p.clone()};this.walking=false;
  }else{
   let to;
   for(const [x,z] of [[0,3.6],[-1.95,2],[1.95,2],[-2,0],[2,0],[0,4.7]]){
    const v=at(this.r,this.yaw,x,0,z);
    const h=this.ground(v.x,v.y+1.1,v.z,5);
    if(isFinite(h)&&!this.blocked(v,.32)&&this.world.density(v.x,h+1.7,v.z)<0){
     v.y=h;to=v;break;
    }
   }
   if(!to)return this.notify('No clear exit · Reverse into open space');
   this.transition={time:0,out:true,to};this.drill=false;this.speed=0;this.jump=0;
   this.walkYaw=this.yaw-1.57;this.cameraFacing=this.walkYaw;
  }
 }
 shiftHead(id,fast=false){
  if(id===this.s.head||this.swap||this.walking)return;
  this.swap={id,t:0,duration:fast?.85:4.2,restart:this.drill};this.drill=false;this.speed=0;
 }
 travelTo(i=0){
  const c=regions[i];
  this.walking=false;this.winch=null;this.drill=false;this.transition=null;this.swap=null;
  this.r.set(c.x,0,c.z);this.speed=this.vy=this.yaw=this.pitch=this.roll=this.door=0;
  this.snapAim();this.s.fuel=Math.max(25,this.s.fuel);this.s.condition=Math.max(40,this.s.condition);
  this.s.cable=true;
  let y=this.ground(c.x,4,c.z,15);
  if(!isFinite(y)||Math.abs(y)>.65){this.world.flatten(c.x,0,c.z,5);y=0}
  this.r.y=this.floorY=y;this.lastCenter.set(1e3,1e3,1e3);this.notify(c.name+' · Landing zone');
 }
 snapAim(){Object.assign(this.aim,{pitch:0,lift:0,yaw:0,extend:0})}
 adjust(k,dt){
  const a=this.aim,hydro=unlocked(this.s,'hydro'),boost=hydro?1.35:1;
  const add=(name,delta,l,h)=>a[name]=clamp(a[name]+dt*delta*boost,l,h);
  add('pitch',.31*(k.raise-k.lower),-.66*boost,.6*boost);
  add('yaw',.34*(k.swingL-k.swingR),-.48,.48);
  add('lift',.63*(k.lift-k.drop),-.65,.83*boost);
  add('extend',1.1*(k.extend-k.retract),0,1.55*boost);
  if(this.s.head===8)a.pitch=clamp(a.pitch,-.1,.1);
 }
 drillStep(dt){
  const {s,aim:a,world}=this,id=s.head,[,radius,power,rpm,,special]=heads[id],rig=trucks[s.rig];
  const dir=along(this.yaw+a.yaw),pitch=a.pitch+this.pitch;
  const pivot=this.local(0,1.35+a.lift,-2.7),length=this.lengths[id][0]+a.extend;
  const vec=dir.multiplyScalar(Math.cos(pitch));vec.y=Math.sin(pitch);
  this.tip.copy(pivot).addScaledVector(vec,length);
  const turn=this.drill&&!this.walking&&s.condition>0&&!this.swap;
  const c=this.tip.clone().addScaledVector(vec,-Math.min(length*.43,this.radius*.64));
  const deck=this.r.y+Math.tan(clamp(this.pitch,-.42,.42))*1.1+a.lift+Math.sin(a.pitch)*(length+.18);
  c.y=deck+Math.min(this.radius*.72,1.52);
  const m=this.mat=material(this.tip.x,this.tip.y,this.tip.z);
  const resistance=rocks[m][0]*(special.includes(m)?.69:1);
  const drive=power*rig[3]*this.power*(unlocked(s,'motor')?1.35:1)*(.6+.004*s.condition);
  const wet=this.land.waterAt(c.x,c.y,c.z)>c.y;
  const force=drive/resistance*(wet&&id!==14?.4:1)*(id===10?1-.25*a.spread:1);
  const engaged=turn&&this.heat>0;
  this.cutSpeed=clamp(2.6*force,.63,4.2);
  this.load=ease(this.load,engaged?clamp(.77/force,.2,1):0,9,dt);
  this.rpm=ease(this.rpm,turn?rpm*this.power*(1-.49*this.load)*(.82+.18*Math.min(1,Math.abs(this.speed)/2)):0,turn?6:8,dt);
  this.spin=(this.spin+this.rpm*dt*Math.PI/30)%6.283185;
  this.heat-=dt;this.delay-=dt;
  if(!turn||this.delay>0||this.rpm<rpm*.12)return;
  this.delay=.055;
  if(id===4||id===11||id===13){
   const target=this.land.anchors.find(o=>o.name==='Rock outcrop'&&o.pos.distanceTo(this.tip)<o.radius+1.08);
   if(target&&target.id!==this.winch?.anchor?.id&&!s.collected.includes(target.id)){
    this.land.collect(target.id);s.collected.push(target.id);this.heat=.6;
    this.impact(target.pos.clone(),6,false,this.yaw);
    this.notify('Outcrop cleared');this.delay=.35;
    if(Object.values(s.samples).reduce((a,b)=>a+b,0)<this.capacity)s.samples[6]=(s.samples[6]||0)+1;
    return;
   }
  }
  // Sample the cutting envelope. A helix touching fresh rock is allowed to bite;
  // open air and repeated stationary passes should never generate mining income.
  const depth=this.radius,span=Math.min(1.35,depth*.65);
  let hit=false;
  for(const d of [depth*.94,depth*.52,0,-depth*.6]){
   const o=c.clone().addScaledVector(vec,d);
   const test=(x,y,z)=>world.density(x,y,z)>.02;
   if(test(o.x,o.y,o.z)||test(o.x,o.y+span*.85,o.z)||test(o.x,deck+.13,o.z)
     ||test(o.x+span*vec.z,o.y,o.z-span*vec.x)||test(o.x-span*vec.z,o.y,o.z+span*vec.x)){
    hit=true;break;
   }
  }
  if(!hit)return;
  const delta=c.distanceTo(this.lastCenter);
  if(delta<.32&&Math.abs(this.lastR-depth)<.04)return;
  const cut=world.dig(c.x,c.y,c.z,depth,deck);
  this.lastCenter.copy(c);this.lastR=depth;
  if(!cut)return;
  this.heat=.47;this.delay=Math.max(.09,.38/this.cutSpeed);
  this.impact(this.tip.clone().addScaledVector(vec,-.75),m,wet,this.yaw);
  s.bore+=Math.min(.62,delta);
  if(s.mode===4&&s.bore>=250&&!s.badge){s.badge=true;this.notify('Tunnel builder · 250 m milestone reached')}
  if(s.mode===2)s.condition=clamp(s.condition-resistance*(unlocked(s,'cool')?.026:.071),0,100);
  const sum=Object.values(s.samples).reduce((a,b)=>a+b,0);
  if(sum<this.capacity)s.samples[m]=(s.samples[m]||0)+1;
 }
 drive(k,dt){
  const {s,r,world}=this,t=trucks[s.rig],up=id=>unlocked(s,id);
  const key=this.walking||this.swap||this.transition?0:k.forward-k.reverse;
  this.adjust(this.walking||this.swap?EMPTY:k,dt);
  this.drillStep(dt);
  const wet=this.land.waterAt(r.x,r.y,r.z)-r.y;
  const swim=wet>.7&&!up('seal')&&s.head!==14;
  const surfaceId=material(r.x,r.y-.3,r.z);
  let grip=rocks[surfaceId][1]*(up('tire')?1.13:1)*(up('six')||s.rig===3?1.12:1);
  if(this.decks.some(d=>Math.hypot(d.x-r.x,d.z-r.z)<3)||up('tracked')||s.mode===5)grip=Math.max(1.18,grip);
  if(s.rig===1)grip*=1.16;
  const power=(s.fuel>0&&s.condition>0?1:0)*(up('engine')?1.3:1)*t[2]*(k.boost?1.44:1);
  let top=(s.mode===5?6:10)*power*(key<0?.61:1)*Math.min(1,.22+grip)*(swim?.12:wet>.25?.58:1);
  if(this.drill&&key>0)top=Math.min(top,this.heat>0?this.cutSpeed:4.2);
  const brake=!this.walking&&k.brake,accel=key*(brake?0:top);
  const slope=Math.sin(this.pitch);
  const force=clamp((accel-this.speed)*2.6,-10,6.5)*grip;
  this.speed+=dt*(brake?-this.speed*13:force-(key?slope*6:Math.sign(slope)*Math.max(0,Math.abs(slope)-grip*.53)*9));
  if(this.heat>0&&this.drill)this.speed=Math.min(this.speed,this.cutSpeed);
  if(this.walking||this.transition||this.swap)this.speed=0;
  this.steer=ease(this.steer,this.walking?0:(k.left-k.right)*.62/(1+Math.abs(this.speed)*.048),7,dt);
  const oldYaw=this.yaw;
  this.yaw+=Math.tan(this.steer)*this.speed*dt/3.15*t[4]*heads[s.head][4]*Math.min(1,grip+.25);
  const move=along(this.yaw,this.speed*dt);
  const w=this.winch;
  if(w?.anchor){
   const delta=w.anchor.pos.clone().sub(this.hook()),dist=delta.length();
   w.len=clamp(w.len+(k.slack-k.reel)*dt*3.1,1.3,this.lineLimit);
   const tension=Math.max(0,dist-w.len)*1.65;
   if(!tension)w.velocity=0;
   w.tension=clamp(tension,0,1);
   if(s.mode===2&&tension>1.85*w.anchor.strength+.6){
    this.winch=null;s.cable=false;this.notify('Cable snapped · Fit a spare in Equipment');
   }else if(dist>0&&tension>0){
    // Stretch creates tension. Tire drag damps the cable-induced velocity independently
    // of the powertrain, including while the operator is on foot.
    const mass=[2800,2610,3070,4390][s.rig],drag=(brake?8:1.75)+grip*.55;
    const pullForce=Math.min(1,tension)*w.anchor.strength*(up('winch')?43500:28900);
    w.velocity=clamp(w.velocity+(pullForce/mass-drag*w.velocity)*dt,0,4.6);
    const pull=w.velocity;
    delta.normalize();move.addScaledVector(delta,pull*dt);
    this.yaw-=delta.dot(side(this.yaw))*(w.front?1:-1)*dt*pull*.22;
   }
  }
  let next=r.clone().add(move);
  const heights=[],ride=up('springs')?.96:.72;
  let blocked=false;
  for(const [x,z] of wheels){
   const q=at(next,this.yaw,x,0,z),expected=-z*Math.sin(this.pitch)+x*Math.sin(this.roll);
   const top=r.y+ride+expected;
   if(world.density(q.x,top,q.z)>0){blocked=true;break}
   const floor=this.ground(q.x,top,q.z,ride+2.8);
   heights.push(isFinite(floor)?floor:r.y+expected-1.65);
  }
  // Swept in short substeps. Probe the corners, cab and the inactive bit independently.
  for(const z of [-2.4,0,2.38]){
   if(blocked)break;
   const q=at(next,this.yaw,0,-z*Math.sin(this.pitch),z);
   if(this.blocked(q,1.06)){blocked=true;break}
   for(const x of [-1.07,1.07]){
    const v=at(q,this.yaw,x,.78+x*Math.sin(this.roll),0);
    if(world.density(v.x,v.y,v.z)>.05||world.density(v.x,v.y+(z===0?1.64:1),v.z)>.06){blocked=true;break}
   }
  }
  if(this.speed>0){
   const q=this.tip.clone().add(move);
   if(((!this.drill||this.rpm<15||this.heat<=0)&&world.density(q.x,q.y,q.z)>.08)||this.blocked(q,.32))blocked=true;
  }
  this.stuck=blocked&&!!key;
  if(!blocked){
   this.floorY=Math.max((heights[0]+heights[1]+heights[2]+heights[3])*.25,Math.max(...heights)-.81)+(up('tire')?.062:0);
   const pitch=clamp(Math.atan2(avg(...heights)-avg(heights[2],heights[3]),3.46),-.68,.68);
   const roll=clamp(Math.atan2(avg(heights[1],heights[3])-avg(heights[0],heights[2]),2),-.69,.69);
   this.pitch=ease(this.pitch,pitch,7,dt);this.roll=ease(this.roll,roll,8,dt);
   r.x=next.x;r.z=next.z;r.y+=move.y;
   for(let j=0;j<4;j++){
    const [x,z]=wheels[j],offset=heights[j]-r.y+z*Math.sin(this.pitch)-x*Math.sin(this.roll);
    this.suspension[j]=ease(this.suspension[j],clamp(offset,-.2,.21),12,dt);
   }
   s.distance+=Math.abs(this.speed)*dt;
  }else{
   if(s.mode===2&&Math.abs(this.speed)>5)s.condition=Math.max(0,s.condition-Math.abs(this.speed)*(up('frame')?.16:.5));
   this.speed=0;this.yaw=oldYaw;if(w)w.velocity=0;
  }
  this.vy-=dt*16;
  if(this.floorY>=r.y+this.vy*dt){r.y=ease(r.y,this.floorY,16,dt);this.vy=0}
  else r.y+=this.vy*dt;
  this.travel+=(this.speed+(this.stuck||grip<.55?key*2:0))*dt;
  if(s.mode===2)s.fuel=Math.max(0,s.fuel-dt*(Math.abs(this.speed)*.009+(this.drill?.066:0))*(up('power')?.5:1));
  if(this.drill&&(s.fuel<=0||s.condition<=0)){this.drill=false;this.notify('Service required · Open Equipment or recover')}
 }
 walk(k,dt){
  const f=k.forward-k.reverse,l=k.right-k.left,p=this.p,swim=this.water>1.18;
  this.crouch=!!k.crouch;
  const v=along(this.cameraFacing,f).add(side(this.cameraFacing,l));
  this.walkSpeed=(v.length()>.12?1:0)*(swim?2:k.crouch?1.6:k.boost?6:3.45);
  if(this.walkSpeed)this.walkYaw=Math.atan2(-v.x,-v.z);
  v.normalize().multiplyScalar(this.walkSpeed*dt);
  const height=k.crouch?1.1:1.78;
  if(k.brake&&this.grounded)this.jump=5.8;
  this.jump-=16*dt;
  if(swim)this.jump=clamp(this.water-1.18,-1,1)*3+(k.brake?2:0);
  // Move the operator clear when a winched corner swings through their old position.
  const relative=p.clone().sub(this.r).applyAxisAngle(V(0,1,0),-this.yaw);
  if(Math.abs(relative.x)<1.47&&Math.abs(relative.z)<2.88&&Math.abs(relative.y)<2.4){
   if(1.47-Math.abs(relative.x)<2.88-Math.abs(relative.z))relative.x=Math.sign(relative.x||1)*1.49;
   else relative.z=Math.sign(relative.z||1)*2.91;
   const out=at(this.r,this.yaw,relative.x,relative.y,relative.z);
   if(this.world.density(out.x,out.y+.4,out.z)<0)p.copy(out);
  }
  for(const axis of ['x','z']){
   const q=p.clone();q[axis]+=v[axis];
   if(this.winch&&!this.winch.anchor&&this.hook().distanceTo(q)>this.lineLimit-.2)continue;
   const local=q.clone().sub(this.r).applyAxisAngle(V(0,1,0),-this.yaw);
   if(Math.abs(local.x)<1.42&&Math.abs(local.z)<2.8&&Math.abs(local.y)<2.4)continue;
   if(this.blocked(q,.25,true))continue;
   let ok=true;
   for(const [dx,dz] of [[.23,0],[-.23,0],[0,.23],[0,-.23]]){
    if(this.world.density(q.x+dx,q.y+.52,q.z+dz)>0||this.world.density(q.x+dx,q.y+height,q.z+dz)>0)ok=false;
   }
   if(ok)p[axis]=q[axis];
  }
  if(this.world.density(p.x,p.y+height+this.jump*dt,p.z)>0)this.jump=Math.min(0,this.jump);
  const floor=this.ground(p.x,p.y+.54,p.z,3);
  p.y+=this.jump*dt;
  this.grounded=p.y<=floor;if(this.grounded){p.y=floor;this.jump=0}
 }
 tick(k,dt){
  this.time+=dt;
  if(this.swap){
   const v=this.swap;v.t+=dt/v.duration;
   if(v.t>=.5)this.s.head=v.id;
   if(v.t>=1){this.swap=null;this.drill=v.restart;this.lastCenter.set(1e3,1e3,1e3)}
  }
  if(this.transition){
   const t=this.transition;t.time+=dt;
   const a=clamp(t.time/1.34,0,1),f=t.out?a:1-a;
   this.door=Math.min(1,5*a,5-5*a);
   this.p.copy(this.local(0,1.05,1.6)).lerp(t.to,clamp((f-.19)*1.62,0,1));
   if(a>=1){this.walking=t.out;this.transition=null}
  }
  this.drive(k,dt);
  if(this.walking)this.walk(k,dt);
  if(this.u.y< -190)this.travelTo(biome(this.u.x,this.u.z));
  this.scanDelay-=dt;
  if(this.scanDelay<=0){this.scanDelay=.32;this.survey()}
 }
 survey(){
  const {s,u:p}=this,radar=unlocked(s,'radar'),range=(s.mode===3?56:radar?33:9)*trucks[s.rig][5];
  this.depth=Math.max(0,surface(p.x,p.z)-p.y);
  const last=s.survey.at(-1);
  if(!last||p.distanceToSquared(V(...last))>8)s.survey.push([p.x,p.y,p.z,this.depth]);
  const index=caves.findIndex(c=>((p.x-c.x)/c.rx)**2+((p.z-c.z)/c.rz)**2<.98&&p.y>c.y-4&&p.y<c.y+c.ry-1);
  this.chamber=index;
  if(index!==-1&&!s.found.includes(index)){
   s.found.push(index);this.notify('Chamber '+(index+1)+' discovered · Added to survey');
  }
  this.nearest=null;this.range=range;
  for(const d of this.land.discoveries){
   const len=d.pos.distanceTo(p);
   if(len<this.range){
    this.range=len;this.nearest=d;
    if(!s.known.some(o=>o.id===d.id))s.known.push({id:d.id,name:d.name,pos:d.pos.toArray()});
   }
  }
 }
 collect(){
  const d=this.nearest;if(!d||d.pos.distanceTo(this.u)>(this.walking?3.8:5.4))return false;
  const a=this.u.clone().add(V(0,1,0));
  for(let i=.1;i<.91;i+=.1){const p=a.clone().lerp(d.pos,i);if(this.world.density(p.x,p.y,p.z)>.08)return false}
  const value=d.value*(this.s.mode===3?3:1);
  this.s.cash+=value;this.s.records.push([d.name,value]);this.s.collected.push(d.id);
  this.land.collect(d.id);this.nearest=null;this.notify(d.name+' · +'+value+' credits');return true;
 }
}
export const EMPTY=Object.fromEntries('forward reverse left right boost brake crouch raise lower lift drop swingL swingR extend retract reel slack'.split(' ').map(k=>[k,0]));
