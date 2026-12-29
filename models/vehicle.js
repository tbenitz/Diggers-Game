import * as T from 'three';
import {node,Foundry,release,palette,PI,TAU,V,iron,shadow,black,steel,chrome,brass} from './fabricate.js';
import {HEAD_SIZE,drive,makeHead} from './augers.js';
import {undercarriage,recovery,dashboard} from './chassis.js';
import {coachwork} from './body.js';

export { HEAD_SIZE };
export { createWalker } from './walker.js';
export const RIG_COLORS=['#e98725','#ad3725','#e5e4db','#f1bc33'];
const SAT=t=>Math.min(1,Math.max(0,t));
function ease(t){t=SAT(t);return t*t*(3-2*t)}

// A barrel and exposed piston, each supported at one end. The piston slips
// inside the barrel rather than stretching both pieces with the linkage.
function ram(root,mats,base,joint,r,color) {
  const a=node(root,...base),body=new Foundry(a,mats);
  body.rod([0,0,0],[0,.371,0],r,color,'painted',12);
  body.rod([0,.329,0],[0,.395,0],r*1.123,shadow,'metal',12);
  body.rod([0,.014,0],[0,.049,0],r*1.123,steel,'bright',12);
  body.rod([0,.389,0],[0,.402,0],r*1.072,brass,'bright',12);
  body.done();
  const b=node(a),rod=new Foundry(b,mats);
  rod.rod([0,0,0],[0,1,0],r*.664,chrome,'bright',12);
  rod.done(); b.position.y=.388;
  const direction=V(),up=V(0,1,0),end=V(...joint);
  return pivot=>{
    direction.copy(end).applyMatrix4(pivot.matrix).sub(a.position);
    b.scale.y=Math.max(.001,direction.length()-.388);
    a.quaternion.setFromUnitVectors(up,direction.normalize());
  };
}
function actuator(root,f,mats,color){
  const pivot=node(root,0,1.35,-2.7), slide=node(pivot),barrel=new Foundry(slide,mats);
  drive(barrel,color);
  const rams=[],locks=[];
  // A protected telescopic drive line transfers torque across the extension.
  const casing=node(root,0,1.285,-2.432),spindle=node(casing),strut=new Foundry(spindle,mats);
  strut.rod([0,0,0],[0,.404,0],.197,iron,'metal',16);
  strut.rod([0,.398,0],[0,.456,0],.224,color,'painted',16);
  strut.rod([0,.451,0],[0,.737,0],.167,steel,'bright',16);
  strut.rod([0,.73,0],[0,.794,0],.189,shadow,'metal',16);
  strut.rod([0,.79,0],[0,1,0],.129,chrome,'bright',16);
  for(const s of [-1,1]){
    strut.rod([s*.208,0,.063],[s*.208,1,.063],.024,black,'rubber',8);
    strut.rod([s*.208,.319,.063],[s*.208,.382,.063],.037,brass,'bright',8);
  }
  strut.done();
  const driveAxis=V(),up=V(0,1,0);
  for(const s of [-1,1]){
    const x=s*.491;
    f.box([s*.609,1.13,-2.56],[.151,.609,.248],shadow);
    f.rod([s*.492,.948,-2.631],[s*.76,.948,-2.631],.12,steel,'bright',12);
    f.rod([s*.492,1.439,-2.641],[s*.76,1.439,-2.641],.073,steel,'bright',10);
    for(const y of [-.139,.139])barrel.rod([s*.318,y,-.237],[s*.537,y,-.237],.096,iron,'metal',12);
    rams.push(ram(root,mats,[s*.696,.895,-2.441],[x,-.139,-.237],.074,color));
    rams.push(ram(root,mats,[s*.689,1.43,-2.404],[x,.139,-.237],.057,iron));
    const lock=node(slide),couple=new Foundry(lock,mats);
    couple.box([x,0,-.379],[.127,.179,.253],shadow);
    couple.box([x,.001,-.502],[.108,.192,.064],color,'painted');
    couple.rod([x,-.096,-.417],[x,.096,-.417],.062,steel,'bright',6);
    couple.done();locks.push(lock);
    f.line([[.825*s,1.497,-2.097],[.82*s,1.643,-2.451],[.567*s,1.626,-2.661],[.392*s,1.393,-2.76]],.037,black,'rubber',7,12);
    f.line([[.79*s,1.498,-2.133],[.791*s,1.682,-2.455],[.551*s,1.666,-2.689],[.361*s,1.446,-2.73]],.016,steel,'metal',6,12);
  }
  barrel.done();
  return {pivot,update(pitch,yaw,lift,extend,swap,load,time){
    pivot.rotation.set(pitch+.185*ease(swap*6)+Math.sin(time*97)*load*.003,yaw,0,'YXZ');
    pivot.position.set(0,1.35+lift+.19*ease(swap*6),-2.7);
    pivot.position.addScaledVector(V(0,0,-1).applyQuaternion(pivot.quaternion),extend);
    pivot.updateMatrix();
    driveAxis.copy(pivot.position).sub(casing.position);
    spindle.scale.y=Math.max(.01,driveAxis.length());
    casing.quaternion.setFromUnitVectors(up,driveAxis.normalize());
    for (const set of rams)set(pivot);
    locks[0].position.x=-.154*ease((swap-.115)*6);
    locks[1].position.x=-locks[0].position.x;
  }};
}

/**
 * Local axes: -Z travel direction, Y up, axle midpoint projected to the ground.
 * Distance and angles are absolute, allowing pause/replay and garage scrubbing.
 */
export function createRig(type=0,options={}){
  const opts={...options,six:type===3||options.six};
  const root=node(),mats=palette(opts),color=opts.color||RIG_COLORS[type];
  root.name=['Pioneer','Mole','Expedition','Behemoth'][type];
  const f=new Foundry(root,mats);
  const chassis=undercarriage(root,f,mats,color,opts);
  const gate=coachwork(root,f,mats,color,type,opts);
  const instruments=dashboard(root,f,mats,color,opts);
  const drums=recovery(root,f,mats,color);
  const {pivot,update:actuate}=actuator(root,f,mats,color);
  f.done();
  const mount=node(pivot),tip=node(pivot);
  const eye=V(-.446,type===1?1.925:1.987,-.354);
  const front=V(0,.834,-2.668),rear=V(0,.834,2.668);
  let head,headIndex;
  function setHead(i){
    if(i===headIndex||!HEAD_SIZE[i])return;
    if(head){mount.remove(head.root);release(head.root)}
    headIndex=i;
    head=makeHead(mount,mats,color,i);
    tip.position.z=-HEAD_SIZE[i][0];
  }
  setHead(opts.head??0);
  function update({time=0,spin=0,travel=0,steer=0,suspension=[],pitch=0,yaw=0,lift=0,extend=0,spread=0,lights=true,door=0,swap=0,speed=0,rpm=0,load=0,winch=0}={}){
    chassis.animate(travel,steer,suspension);
    gate.rotation.x=door*1.87;
    drums[0].rotation.x=winch/.111; drums[1].rotation.x=-winch/.111;
    instruments(steer,speed,rpm,load);
    mats.lamp.emissiveIntensity=lights?3.5:0;
    mats.tail.emissiveIntensity=lights?1.9:.21;
    mats.amber.emissiveIntensity=.48+load*.74;
    const progress=1-Math.abs(swap*2-1);
    actuate(pitch,yaw,lift,extend,progress,load,time);
    mount.position.z=-.557*ease((progress-.24)*3.1);
    mount.position.x=(swap<.5?1:-1)*3.752*ease((progress-.546)*2.3);
    mount.visible=progress<.984;
    head.animate(spin,spread);
  }
  update();
  return {root,update,setHead,eye,front,rear,tip,headPivot:pivot,wheels:chassis.wheels,dispose:()=>release(root,mats)};
}
