// Node 22.15+ mirrors this game's import map. All geometry comes from the repository.
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {gear,fresh} from '../src/data.js';
import {createVolume} from '../src/volume.js';

const vendor=new Map([
  ['three','../vendor/three.module.min.js'],
  ['three/addons/utils/BufferGeometryUtils.js','../vendor/BufferGeometryUtils.js']
]);
const hooks=registerHooks({resolve(specifier,context,next){
  const path=vendor.get(specifier);
  return next(path?new URL(path,import.meta.url).href:specifier,context);
}});
const {Scene}=await import('three');
const {Simulation}=await import('../src/simulation.js');
const {createBuild,cost}=await import('../src/build.js');
hooks.deregister();

function setup(s=fresh(0,0)){
  const scene=new Scene(), world=createVolume();
  const sim=new Simulation(s,world,{anchors:[]},[],()=>{},()=>{});
  const build=createBuild(scene,sim);
  return {scene,world,sim,s,build};
}

test('Every listed tool executes, and every placed model has finite geometry',()=>{
  for(const [id] of gear){
    const {scene,world,s,build}=setup();
    s.condition=1;s.cable=false;s.fuel=12;
    const initial=s.cash;
    assert.ok(build.use(id),id);
    build.update(.1);
    assert.equal(s.cash,initial,'Creative credit balance changed for '+id);
    const geometry=[];
    scene.traverse(o=>{if(o.isMesh)geometry.push(o.geometry)});
    for(const g of geometry)assert.ok(g.attributes.position.array.every(Number.isFinite),id);
    if(s.structures.length){
      assert.ok(geometry.length>0,id);
      assert.equal(s.structures[0].id,id);
      assert.ok(build.remove(),id);
      assert.equal(s.structures.length,0);
    }else if(id==='repair')assert.equal(s.condition,46);
    else if(id==='spool')assert.ok(s.cable);
    else assert.ok(world.serialize().length>0,id);
    build.dispose();
    assert.equal(scene.children.length,0);
  }
});

test('Stored samples survive a save round trip and cannot be deleted by dismantling',()=>{
  for(const id of ['rack','crate']){
    const {s,build}=setup();
    s.samples={3:4,6:9};
    assert.ok(build.use(id));
    assert.ok(build.interact());
    assert.deepEqual(s.samples,{});
    assert.equal(build.remove(),false);
    const restored=setup(JSON.parse(JSON.stringify(s)));
    restored.build.update(.02);
    assert.ok(restored.build.interact());
    assert.deepEqual(restored.s.samples,{3:4,6:9});
    assert.ok(restored.build.remove());
    restored.build.dispose();build.dispose();
  }
});

test('A closed gate obstructs the rig, an open gate permits passage',()=>{
  const {sim,s,build}=setup();
  assert.ok(build.use('door'));
  const gate=s.structures[0],atGate=sim.r.clone().set(gate.x,gate.y,gate.z);
  assert.ok(sim.blocked(atGate,1));
  assert.ok(build.interact());
  assert.equal(sim.blocked(atGate,1),false);
  sim.r.copy(atGate);
  build.interact();
  assert.equal(gate.open,true,'A closing gate must leave the occupied doorway clear');
  build.dispose();
});

test('Placed recovery anchors enter and leave the winch and collision simulation',()=>{
  const {sim,s,build}=setup();
  sim.walking=true;sim.p.set(0,0,3.6);sim.cameraFacing=Math.PI;
  assert.ok(build.use('anchor'));
  assert.equal(sim.nearAnchor().id,s.structures[0].uid);
  sim.cable(false);
  assert.ok(sim.connect());
  assert.ok(sim.winch.anchor);
  assert.ok(build.remove());
  assert.equal(sim.winch,null);
  assert.equal(sim.sites.length,0);
  build.dispose();
});

test('Expedition charges only for accepted placements and can service an empty tank',()=>{
  const {s,build}=setup(fresh(1,0));
  s.cash=cost('fuel')-1;s.fuel=0;
  assert.equal(build.use('fuel'),false);
  assert.equal(s.structures.length,0);
  s.cash=cost('fuel')*2;
  assert.ok(build.use('fuel'));
  assert.equal(build.use('fuel'),false);
  assert.equal(s.cash,cost('fuel'));
  assert.ok(build.interact());
  assert.equal(s.fuel,100);
  build.dispose();
});

test('Repeated coring deepens a vertical shaft without cutting beneath the truck',()=>{
 const {build,world}=setup();
 for(let i=0;i<4;i++)assert.ok(build.use('shaft'));
 assert.ok(world.floor(0,.6,-7.8,14)<-7);
 assert.ok(Math.abs(world.floor(0,2,0))<.1);
 assert.ok(createVolume(world.serialize()).floor(0,.6,-7.8,14)<-7);
});
