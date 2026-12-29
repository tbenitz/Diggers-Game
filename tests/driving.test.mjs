import {test} from 'node:test';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {fresh,heads,trucks} from '../src/data.js';
import {createVolume} from '../src/volume.js';

const hooks=registerHooks({resolve(specifier,context,next){
 return next(specifier==='three'?new URL('../vendor/three.module.min.js',import.meta.url).href:specifier,context);
}});
const {Vector3}=await import('three');
const {Simulation,EMPTY}=await import('../src/simulation.js');
const {HEAD_SIZE}=await import('../models/augers.js');
hooks.deregister();

function setup(rig=0,head=0,mode=0){
 const s=fresh(mode,rig);s.head=head;
 const w=createVolume(), land={waterAt:()=>-Infinity,anchors:[],discoveries:[],collect(){}};
 const sim=new Simulation(s,w,land,HEAD_SIZE,()=>{},()=>{});
 const step=(n,keys={})=>{const k={...EMPTY,...keys};for(let i=0;i<n;i++)sim.tick(k,1/60)};
 return {s,sim,land,w,step};
}
const forward={forward:1};
test('Uncut face arrests the pickup. Auger opens a drivable passage through the far face.',()=>{
 const {sim,step,w}=setup();
 step(240,forward);
 assert.ok(sim.stuck&&sim.r.z>-12);
 assert.equal(w.serialize().length,0);
 sim.drill=true;step(2400,forward);
 assert.ok(sim.r.z<-86,sim.r.z);
 const reload=createVolume(structuredClone(w.serialize()));
 for(let z=-16;z>=-83;z-=.75) {
  assert.ok(reload.density(0,1.4,z)<0);
  assert.ok(Math.abs(reload.floor(0,1.45,z))<.45);
 }
});
test('Every driveable head reaches the first crystal, the micro bit leaves a narrow passage',()=>{
 const sizes=new Set();assert.equal(HEAD_SIZE.length,15);
 for(let i=0;i<heads.length;i++){
  const {sim,step,s,w}=setup(0,i);
  sim.drill=true;step(1200,forward);
  assert.ok(w.serialize().length>0,heads[i][0]);
  assert.ok(Object.keys(s.samples).length>0);
  if(i===9)assert.ok(sim.stuck&&sim.r.z>-18);
  else assert.ok(s.found.includes(0),heads[i][0]);
  sizes.add(w.serialize()[0][3]);
 }
 assert.ok(sizes.size>=13);
});
test('Four starter rigs can bore, brake, leave through rear, walk, reenter and resume',()=>{
 for(let i=0;i<trucks.length;i++){
  const {sim,step}=setup(i);
  sim.drill=true;
  for(let n=0;n<1700&&sim.r.z> -36;n++)step(1,forward);
  step(45,{brake:1});
  assert.equal(sim.chamber,0);
  sim.exit();step(92);
  assert.ok(sim.walking&&!sim.drill);
  const start=sim.p.clone();
  step(25,forward);assert.ok(sim.p.distanceTo(start)>1);
  sim.exit();step(92);assert.equal(sim.walking,false);
  const before=sim.r.z;step(72,forward);assert.ok(sim.r.z<before-1);
 }
});
test('Pull takes up slack before a rig moves, and releases cleanly',()=>{
 for(const front of [false,true]){
  const {sim,land,step}=setup();
  const anchor={pos:new Vector3(5,1,front?-6:4),radius:.4,strength:1,name:'Test post'};
  land.anchors.push(anchor);sim.exit();step(100);sim.cable(front);
  sim.p.copy(anchor.pos);sim.p.x-=1;sim.p.y=0;
  assert.ok(sim.connect());const before=sim.hook().distanceTo(anchor.pos);
  step(30,{slack:1});assert.ok(sim.r.length()<.02);
  step(155,{reel:1});assert.ok(sim.hook().distanceTo(anchor.pos)<before-1);
  assert.ok(sim.r.x>1);sim.cable();assert.equal(sim.winch,null);
 }
});
test('Lowering the boom changes the slope, and survival consumes fuel and bit life',()=>{
 const {sim,s,step}=setup(0,0,2);
 sim.aim.pitch=-.2;sim.drill=true;step(600,forward);
 assert.ok(sim.r.y<-3);assert.ok(s.condition<100&&s.fuel<100);
});
test('The reamer changes physical radius and a swap shuts down then resumes',()=>{
 const {sim,s,step}=setup();
 sim.drill=true;step(60);sim.shiftHead(10,true);step(14);
 assert.ok(!sim.drill&&s.head===0);step(48);assert.ok(sim.drill&&s.head===10);
 const original=sim.radius;sim.aim.spread=1;assert.ok(sim.radius>original+1);
});
test('Crusher clears a nearby outcrop once and makes a persistent removal record',()=>{
 const {sim,land,step,s}=setup(0,4);
 const id='Rock outcrop_0_-56';
 land.anchors.push({id,name:'Rock outcrop',radius:.75,strength:1,pos:new Vector3(0,1,-5.6)});
 const removed=[];
 land.collect=key=>removed.push(key);
 sim.drill=true;step(90);
 assert.deepEqual(removed,[id]);
 assert.ok(s.collected.includes(id));
 assert.equal(s.samples[6],1);
});
