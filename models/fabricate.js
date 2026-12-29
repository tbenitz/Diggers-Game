// A small mesh foundry. Batch by surface finish within each moving subassembly.
// All dimensions are metres. Paint wear is sampled in local space, never screen space.
import * as T from 'three';
export const PI=Math.PI, TAU=PI*2, V=(...p)=>new T.Vector3(...p);
export const iron=0x404a53, shadow=0x202731, tire=0x22262a, black=0x10171c, chrome=0xcdd5d7, steel=0x83919a, brass=0xc98a3f;
export function node(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  g.position.set(x,y,z); parent?.add(g); return g;
}
function patina(worn=false) {
  let n=512, data=new Uint8Array(n*n*4), s=1829;
  const rand=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  for(let y=0;y<n;y++) {
    let smear=rand()*11;
    for(let x=0;x<n;x++) {
      const k=(y*n+x)*4;
      let scratch=rand()<.014;
      let c=scratch?86+rand()*130:231+rand()*24-smear;
      data[k]=c; data[k+1]=c; data[k+2]=c; data[k+3]=255;
    }
  }
  // Turning marks and short directional abrasions produce separate highlights
  // in a shared tangent-space map. Grooves catch the light at grazing angles.
  for(let i=0;i<(worn?1450:395);i++){
    const x=rand()*n,y=rand()*n,dx=rand()-.3,dy=(rand()-.5)*.48,L=5+rand()**3*65;
    const rust=worn&&rand()>.5;
    for(let j=0;j<L;j++){
      const k=4*((Math.floor(x+j*dx)&511)+512*(Math.floor(y+j*dy)&511));
      const value=rust?71+100*rand():170+81*rand();
      data[k]=value;data[k+1]=value*(rust?.64:1);data[k+2]=value*(rust?.36:1);
    }
  }
  const normal=new Uint8Array(data.length);
  for(let k=0;k<data.length;k+=4){
    normal[k]=128+((data[k]-(data[k+4]??data[k]))*.41);
    normal[k+1]=128+((data[k]-(data[k+n*4]??data[k]))*.41);
    normal[k+2]=normal[k+3]=255;
  }
  return [data,normal].map(p=>{
    const t=new T.DataTexture(p,n,n); t.wrapS=t.wrapT=T.RepeatWrapping;
    t.generateMipmaps=true; t.minFilter=T.LinearMipmapLinearFilter; t.magFilter=T.LinearFilter; t.needsUpdate=true;
    return t;
  });
}
export function palette(opts={}) {
  const [tex,normal]=patina(opts.finish==='weathered');
  const mat=(roughness,metalness,options)=>new T.MeshStandardMaterial({
    vertexColors:true,roughness,metalness,map:tex,roughnessMap:tex,normalMap:normal,...options});
  const emissive=(c,n)=>mat(.26,.2,{emissive:new T.Color(c),emissiveIntensity:n});
  return {
    painted:mat(opts.finish==='matte'?.84:opts.finish==='weathered'?.68:.34,opts.finish==='metallic'?.56:.35),
    metal:mat(.42,.63),bright:mat(.27,.76), rubber:mat(.96,.03),
    glass:mat(.12,.32,{transparent:true,opacity:.36,depthWrite:false}),
    lamp:emissive(opts.light||'#fff1cc',2.6), tail:emissive(0xff2608,.8),
    amber:emissive(0xff8f18,.85),lcd:emissive(0x44e7f4,1.2)
  };
}
export function release(root,mats) {
  const geo=new Set(),extras=new Set();
  root.traverse(o=>{ if(o.geometry)geo.add(o.geometry);if(o.isInstancedMesh)o.dispose();if(o.material?.userData.decal)extras.add(o.material); });
  geo.forEach(g=>g.dispose()); extras.forEach(m=>{m.map.dispose();m.dispose()});
  if(mats) {mats.metal.map.dispose();mats.metal.normalMap.dispose();Object.values(mats).forEach(m=>m.dispose())}
}
export function aim(a,b) {
  return new T.Quaternion().setFromUnitVectors(V(0,1,0),V(...b).sub(V(...a)).normalize());
}
export function badge(parent,label,x,y,z,w,h,angle=0,bg='',ink='#f6f4df') {
  if(!globalThis.document)return;
  const c=document.createElement('canvas'); c.width=512; c.height=128;
  const ctx=c.getContext('2d');
  if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,512,128)}
  ctx.fillStyle=ink;ctx.font='900 106px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,69,485);
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  const m=new T.MeshStandardMaterial({map:t, alphaTest:.43,roughness:.52,metalness:.25});
  m.userData.decal=true;
  const obj=new T.Mesh(new T.PlaneGeometry(w,h),m);
  obj.position.set(x,y,z); obj.rotation.y=angle;parent.add(obj);
  return obj;
}
const cube=new T.BoxGeometry(1,1,1);
export class Foundry {
  constructor(parent,mats){this.parent=parent;this.mats=mats;this.parts={}}
  mesh(g,color,finish='metal',p=[0,0,0],r=[0,0,0],s=[1,1,1]) {
    const q=r.isQuaternion?r:new T.Quaternion().setFromEuler(new T.Euler(...r));
    const transform=new T.Matrix4().compose(V(...p),q,V(...s));
    (this.parts[finish]??=[]).push({g,c:new T.Color(color),transform});
    return this;
  }
  box(pos,size,c,f='metal',rot){ return this.mesh(cube,c,f,pos,rot,size) }
  // Extrude a side elevation (z,y pairs) across x or a transverse section across z.
  plate(x,w,points,c,f='painted',bevel=.01,side=true) {
    const shape=new T.Shape(points.map(([a,b])=>new T.Vector2(side?-a:a,b)));
    const g=new T.ExtrudeGeometry(shape,{depth:w-2*bevel,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:3});
    g.translate(0,0,-w/2+bevel);
    if(side)g.rotateY(PI/2);
    return this.mesh(g,c,f,side?[x,0,0]:[0,0,x]);
  }
  rod(a,b,rad,c,f='metal',segments=10,endRad=rad,open=false) {
    const len=V(...a).distanceTo(V(...b)); if(len<.00001)return this;
    return this.mesh(new T.CylinderGeometry(endRad,rad,len,segments,1,open),c,f,a.map((v,i)=>(v+b[i])/2),aim(a,b));
  }
  line(points,rad,c,f='metal',segments=6,steps=10) {
    return this.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),steps,rad,segments,false),c,f);
  }
  ring(pos,r,thick,c,f='metal',rot=[0,0,0],steps=28,segments=7) {
    return this.mesh(new T.TorusGeometry(r,thick,segments,steps),c,f,pos,rot);
  }
  oval(pos,size,c,f='metal',rot,steps=12) {
    if(typeof rot==="number"){steps=rot;rot=undefined;}
    return this.mesh(new T.SphereGeometry(1,steps,8),c,f,pos,rot,size);
  }
  done() {
    for(const [finish,parts] of Object.entries(this.parts)) {
      const count=parts.reduce((n,p)=>n+p.g.attributes.position.count,0);
      const points=new Float32Array(count*3), normals=new Float32Array(count*3), colors=new Float32Array(count*3), uv=new Float32Array(count*2);
      const index=[], v=V(), n=V(), normal=new T.Matrix3(); let base=0;
      for(const {g,c,transform} of parts) {
        const {position,normal:vn}=g.attributes;
        normal.getNormalMatrix(transform);
        for(let i=0;i<position.count;i++){
          const j=base+i;
          v.fromBufferAttribute(position,i).applyMatrix4(transform).toArray(points,j*3);
          n.fromBufferAttribute(vn,i).applyNormalMatrix(normal).toArray(normals,j*3);
          c.toArray(colors,j*3);
          uv[j*2]=v.x*.87+v.z*.65-v.y*.1;uv[j*2+1]=v.y*1.45+v.z*.28+v.x*.12;
        }
        if(g.index){for(const i of g.index.array)index.push(base+i)}
        else for(let i=0;i<position.count;i++)index.push(base+i);
        base+=position.count;
      }
      const g=new T.BufferGeometry();
      for(const [k,a] of Object.entries({position:points,normal:normals,color:colors,uv}))g.setAttribute(k,new T.BufferAttribute(a,k==='uv'?2:3));
      g.setIndex(index);
      const mesh=new T.Mesh(g,this.mats[finish]); mesh.name=finish;
      mesh.castShadow=finish!=='glass'; mesh.receiveShadow=true; this.parent.add(mesh);
    }
    this.parts={}; return this.parent;
  }
}
