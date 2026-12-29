import * as THREE from 'three';
import {seedWorld,surface} from './field.js';
import {createVolume,tile,key,SIZE,start} from './volume.js';
import {farSurface} from './mesher.js';

const neighbors=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
function geometry(buffers){
  const g=new THREE.BufferGeometry();
  for(const attribute of ['position','normal','color','uv']){
    g.setAttribute(attribute,new THREE.BufferAttribute(buffers[attribute],attribute==='uv'?2:3));
  }
  g.setIndex(new THREE.BufferAttribute(buffers.index,1));
  g.computeBoundingSphere();
  return g;
}
function texture(pixels,size){
  const tex=new THREE.DataTexture(pixels,size,size);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.magFilter=THREE.LinearFilter;tex.anisotropy=2;tex.needsUpdate=true;
  return tex;
}

export function createTerrain(scene,seed=721,edits=[]){
  seedWorld(seed);
  const visual=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:.025});
  const distant=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94});
  const tiles=new Map(),wanted=new Map();
  // Close the cut edge of remote caves against the underside of the lower-detail terrain.
  const shade=new THREE.MeshBasicMaterial({color:0x11161b,side:THREE.DoubleSide,fog:false});
  let curtain,rimDirty=false;
  function rim(){
    rimDirty=false;
    const pos=[];
    for(const {i,k,level} of tiles.values())for(let b=0;b<4;b++){
      const [u,v]=neighbors[b];
      if(tiles.has(key(i+u,k+v)))continue;
      let x=start(i)-.25+(u>0?SIZE:0),z=start(k)-.25+(v>0?SIZE:0);
      const dx=v?2:0,dz=u?2:0,base=level-58;
      for(let n=0;n<6;n++){
        const h=surface(x,z)-.075,m=surface(x+dx,z+dz)-.075;
        pos.push(x,h,z,x+dx,m,z+dz,x,base,z,x+dx,m,z+dz,x+dx,base,z+dz,x,base,z);
        x+=dx;z+=dz;
      }
    }
    if(!curtain||curtain.geometry.attributes.position.array.length<pos.length){
      remove(curtain);
      const g=new THREE.BufferGeometry();
      const array=new Float32Array(Math.max(16384,pos.length+4096)*3);
      g.setAttribute('position',new THREE.BufferAttribute(array,3).setUsage(THREE.DynamicDrawUsage));
      // Explicit normals for WebGPU's unlit double-sided pipeline.
      const n=new Float32Array(array.length);for(let j=1;j<n.length;j+=3)n[j]=1;
      g.setAttribute('normal',new THREE.BufferAttribute(n,3));
      curtain=new THREE.Mesh(g,shade);
      curtain.name='Cavern horizon';curtain.frustumCulled=false;
      scene.add(curtain);
    }
    const g=curtain.geometry,attr=g.attributes.position;
    attr.array.set(pos);attr.clearUpdateRanges();attr.addUpdateRange(0,pos.length);
    attr.needsUpdate=true;g.setDrawRange(0,pos.length/3);
  }
  let ci,ck,level,range=34,far,worker,inflight,textured=false,destroyed=false,ticket=0,revision=edits.length;
  const volume=createVolume(edits,(i,k)=>{
    const slot=wanted.get(key(i,k));
    if(slot){slot.stamp=++ticket;slot.priority=-2}
  });
  function remove(mesh){
    if(!mesh)return;
    scene.remove(mesh);mesh.geometry.dispose();
  }
  function patch(id,cover){
    const entry=far?.patches.get(id);
    if(!entry)return;
    const [offset,count]=entry;
    const index=far.mesh.geometry.index;
    if(cover)index.array.fill(0,offset,offset+count);
    else index.array.set(far.source.subarray(offset,offset+count),offset);
    index.addUpdateRange(offset,count);
    index.needsUpdate=true;
  }
  function installFar(i,k,radius,{data,patches}){
    remove(far?.mesh);
    const mesh=new THREE.Mesh(geometry(data),distant);
    mesh.name='Distant ridgelines';mesh.receiveShadow=true;
    far={mesh,i,k,radius,source:data.index.slice(),patches:new Map()};
    for(const [x,z,offset,length] of patches)far.patches.set(key(x,z),[offset,length]);
    for(const id of tiles.keys())patch(id,true);
    scene.add(mesh);
  }
  // Collapse only the outer ring to the coarse lattice. A neighbor appearing or
  // leaving restores its original dual coordinates without regenerating the mesh.
  function stitch(i,k){
    const t=tiles.get(key(i,k));
    if(!t?.mesh)return;
    let mask=0;
    for(let b=0;b<8;b++){
      const [u,v]=neighbors[b];if(!tiles.has(key(i+u,k+v)))mask|=1<<b;
    }
    if(mask===t.mask)return;
    t.mask=mask;
    const attr=t.mesh.geometry.attributes.position,s=t.seams;
    for(let j=0;j<s.length;j+=8){
      const source=j+((s[j+1]&mask)?5:2);
      const dest=s[j];
      attr.array[dest]=s[source];attr.array[dest+1]=s[source+1];attr.array[dest+2]=s[source+2];
    }
    attr.needsUpdate=true;
  }
  function replace(q,data){
    const id=key(q.i,q.k);
    const newEdge=!tiles.has(id);
    remove(tiles.get(id)?.mesh);
    let mesh;
    if(data){
      mesh=new THREE.Mesh(geometry(data),visual);
      mesh.receiveShadow=mesh.castShadow=true;
      mesh.name='Strata '+q.i+' '+q.k;
      scene.add(mesh);
    }
    tiles.set(id,{...q,mesh,seams:data?.seams});
    patch(id,true);stitch(q.i,q.k);if(newEdge)rimDirty=true;
    for(const [u,v] of neighbors)stitch(q.i+u,q.k+v);
  }
  function accept({q,data,patches}){
    if(destroyed)return;
    inflight=null;
    if(q.type==='texture'){
      visual.map=visual.roughnessMap=texture(data.lum,data.size);
      visual.normalMap=texture(data.norm,data.size);visual.normalScale.set(.64,.64);
      distant.map=distant.roughnessMap=visual.map;distant.normalMap=visual.normalMap;
      distant.normalScale.set(.46,.46);distant.needsUpdate=true;
      visual.needsUpdate=true;textured=true;
    }else if(q.type==='far'){
      if(Math.abs(q.i-ci)<4&&Math.abs(q.k-ck)<4)installFar(q.i,q.k,q.radius,{data,patches});
    }else{
      const current=wanted.get(key(q.i,q.k));
      if(current&&current.stamp===q.stamp)replace(q,data);
    }
    schedule();
  }
  // At most one pending mesh. Brush events preempt streaming and repeated changes
  // coalesce by tile, so stale worker responses can never overwrite a later cut.
  function schedule(){
    if(destroyed||inflight||ci===undefined)return;
    let next;
    for(const [id,s] of wanted){
      if(tiles.get(id)?.stamp===s.stamp)continue;
      if(!next||s.priority<next.priority)next=s;
    }
    if(!textured&&(!next||next.priority>1.1))inflight={type:'texture'};
    else if((!next||next.priority>2.1)&&
      (!far||far.radius<13||Math.abs(far.i-ci)>3||Math.abs(far.k-ck)>3)){
      inflight={type:'far',i:ci,k:ck,radius:14};
    }else if(next)inflight={...next,type:'tile',ops:volume.editsFor(next.i,next.k)};
    if(!inflight){if(rimDirty)rim();return}
    if(worker)worker.postMessage(inflight);
    else fallback(inflight);
  }
  async function fallback(q){
    await new Promise(resolve=>setTimeout(resolve,0));
    if(destroyed)return;
    if(q.type==='texture'){
      const {weatheredRock}=await import('../shaders/geology.js');
      accept({q,data:weatheredRock()});
    }else if(q.type==='far')accept({q,...farSurface(q.i,q.k,q.radius)});
    else{
      const {meshTile}=await import('./mesher.js');
      const data=meshTile(q.i,q.k,q.ops,q.level);
      delete q.ops;accept({q,data});
    }
  }
  try{
    worker=new Worker(new URL('./terrain-worker.js',import.meta.url),{type:'module'});
    worker.onmessage=e=>accept(e.data);
    worker.onerror=()=>{
      worker.terminate();worker=null;
      if(inflight)fallback(inflight);
    };
    worker.postMessage({type:'seed',seed});
  }catch{worker=null}

  function update(position){
    const i=tile(position.x),k=tile(position.z),e=Math.min(0,Math.round(position.y/30)*30);
    if(i!==ci||k!==ck||e!==level){
      ci=i;ck=k;level=e;
      const radius=Math.ceil(range/SIZE),active=new Set();
      for(let u=-radius;u<=radius;u++)for(let v=-radius;v<=radius;v++){
        const d=u*u+v*v;
        if(d>(range/SIZE+.3)**2)continue;
        const id=key(i+u,k+v),q=wanted.get(id);active.add(id);
        if(q&&q.level===level)q.priority=d;
        else wanted.set(id,{i:i+u,k:k+v,stamp:++ticket,priority:d,level});
      }
      for(const [id,q] of wanted)if(!active.has(id)){
        wanted.delete(id);
        if(tiles.has(id)){
          remove(tiles.get(id).mesh);tiles.delete(id);patch(id,false);rimDirty=true;
          for(const [u,v] of neighbors)stitch(q.i+u,q.k+v);
        }
      }
      if(!far||Math.abs(i-far.i)>8||Math.abs(k-far.k)>8)installFar(i,k,8,farSurface(i,k,8));
    }
    if(rimDirty&&tiles.size)rim();
    schedule();
  }
  function dispose(){
    destroyed=true;worker?.terminate();remove(far?.mesh);
    for(const {mesh} of tiles.values())remove(mesh);
    visual.map?.dispose();visual.normalMap?.dispose();visual.dispose();distant.dispose();
    tiles.clear();wanted.clear();remove(curtain);shade.dispose();
  }
  const apply=fn=>(...args)=>{
    if(!fn(...args))return false;
    revision++;schedule();return true;
  };
  return {update,dispose,serialize:volume.serialize,density:volume.density,floor:volume.floor,
    dig:apply(volume.dig),fill:apply(volume.fill),flatten:apply(volume.flatten),smooth:apply(volume.smooth),
    get revision(){return revision},
    get ready(){
      return textured&&ci!==undefined&&tiles.has(key(ci,ck))&&
        neighbors.every(([i,k])=>tiles.has(key(ci+i,ck+k)));
    },
    get pending(){return !!inflight},
    setRange(metres){const n=Math.max(24,Math.min(64,metres));
      if(n!==range){range=n;ci=undefined}}
  };
}
