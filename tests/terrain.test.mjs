import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seedWorld,surface,biome,caves,regions} from '../src/field.js';
import {createVolume} from '../src/volume.js';
import {meshTile} from '../src/mesher.js';

test('Each regional landing has headroom and its own cavern',()=>{
  seedWorld(721);
  const w=createVolume();
  assert.equal(regions.length,10);
  for(const [i,{x,z}] of regions.entries()){
    assert.equal(biome(x,z),i);
    assert.ok(Math.abs(w.floor(x,3,z))<.05);
    const c=caves[i];
    assert.equal(c.biome,i);
    assert.ok(w.density(c.x,c.y+2,c.z)<0);
    assert.ok(w.density(c.lake.x,c.lake.y-1,c.lake.z)<0);
  }
  assert.ok(surface(0,-45)>20);
  assert.ok(w.density(0,2,-24)>0);
});

test('A level bore opens the first mountain while preserving its floor and roof',()=>{
  const w=createVolume();
  for(let z=-10;z>=-34;z-=.4)w.dig(0,1.52,z,2.38,0);
  for(let z=-12;z>=-40;z-=.15){
    assert.ok(w.density(0,2.5,z)<0,'ceiling at '+z);
    for(const x of [-1.21,1.21]){
      assert.ok(w.density(x,.32,z)<0,'sidewall at '+z);
      assert.ok(Math.abs(w.floor(x,1,z))<.1,'floor at '+z);
    }
  }
  assert.ok(w.density(0,7,-24)>0);
  assert.ok(w.density(0,-1,-24)>0);
  assert.ok(w.density(4,1,-24)>0);
});

test('Crossing cuts, backfill and deep shafts survive a journal replay',()=>{
  const w=createVolume();
  for(let z=-13;z>-35;z-=.5)w.dig(0,1.6,z,2.4,0);
  for(let x=-9;x<10;x+=.5)w.dig(x,1.6,-24,2.5,0);
  for(let y=1;y>-90;y-=.6)w.dig(6,y,-24,1.7);
  assert.ok(w.density(6,-85,-24)<0);
  assert.ok(w.density(-6,1,-24)<0);
  assert.ok(w.fill(-6,1,-24,2));
  assert.ok(w.density(-6,1,-24)>0);
  const copy=createVolume(JSON.parse(JSON.stringify(w.serialize())));
  for(let n=0;n<200;n++){
    const p=[6+Math.sin(n),-n*.45,-24+Math.cos(n)];
    assert.equal(w.density(...p),copy.density(...p));
  }
  assert.ok(copy.density(-6,1,-24)>0);
  assert.ok(meshTile(1,-2,w.editsFor(1,-2),-90).index.length>0);
});

test('No-op excavation cannot earn material or enqueue a mesh',()=>{
  const touched=[];
  const w=createVolume([], (i,k)=>touched.push([i,k]));
  assert.equal(w.dig(0,7,0,1.8),false);
  assert.deepEqual(w.serialize(),[]);
  assert.deepEqual(touched,[]);
  assert.equal(w.dig(0,1.52,-24,2.38,0),true);
  assert.equal(w.dig(0,1.52,-24,2.38,0),false);
  assert.deepEqual(touched,[[0,-2]]);
  assert.equal(w.serialize().length,1);
});

test('Independent surface nets agree exactly at a drilled boundary',()=>{
  const w=createVolume();
  for(let x=-2;x<=14;x+=.4)w.dig(x,1.6,-24,2.4,0);
  const points=(i)=>{
    const g=meshTile(i,-2,w.editsFor(i,-2));
    assert.ok(g.position.every(Number.isFinite));
    assert.ok(g.normal.every(Number.isFinite));
    assert.ok(g.index.every(j=>j<g.position.length/3));
    const result=new Set();
    for(let j=0;j<g.position.length;j+=3)if(g.position[j]>=5.5&&g.position[j]<6){
      const [x,y,z]=g.position.subarray(j,j+3);
      if(y<5&&y>-.5&&z< -21&&z> -27)result.add([x,y,z].join(','));
    }
    return result;
  };
  const a=points(0),b=points(1);
  assert.ok(a.size>15);
  assert.deepEqual(a,b);
});

test('The gallery bridge has two distinct floors and can be drilled away',()=>{
  const w=createVolume(),x=-13,z=-48;
  const under=w.floor(x,2,z),over=w.floor(x,8,z);
  assert.ok(over-under>4);
  assert.ok(w.dig(x,4.5,z,2));
  assert.equal(w.floor(x,8,z),under);
});
