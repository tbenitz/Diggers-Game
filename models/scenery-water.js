// Animated local water. Reflection probe colours follow the cave or sky, without
// rendering another full game camera on integrated GPUs.
import * as T from 'three';
import {random,painted} from './scenery-plants.js';

function ripples(seed) {
  const n=128,rng=random(seed),pixels=new Uint8Array(n*n*4);
  const waves=Array.from({length:14},(_,i)=>[1+Math.floor(rng()*5),Math.floor(rng()*17)-8,rng()*8,3/(i+3)]);
  for(let i=0;i<n*n;i++){
    const u=2*Math.PI*(i%n)/n,v=2*Math.PI*(i/n|0)/n;
    let x=0,y=0;
    for(const [a,b,c,d] of waves){
      const w=Math.cos(u*a+v*b+c)*d;
      x+=w*a;y+=w*b;
    }
    pixels[4*i]=T.MathUtils.clamp(128+x*11,0,255);
    pixels[4*i+1]=T.MathUtils.clamp(128+y*9,0,255);
    pixels[4*i+2]=255;pixels[4*i+3]=255;
  }
  const t=new T.DataTexture(pixels,n,n);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}
function probe(rng,sea){
  const faces=[];
  for(let i=0;i<6;i++){
    const map=painted(64,64,c=>{
      const g=c.createLinearGradient(0,0,0,64);
      g.addColorStop(0,sea?'#658ad6':'#162542');
      g.addColorStop(.5,sea?'#c7e9f5':'#355b69');
      g.addColorStop(1,sea?'#49717e':'#102130');
      c.fillStyle=g;c.fillRect(0,0,64,64);
      for(let j=0;j<39;j++){
        c.fillStyle=rng()<.12?(sea?'#ffffffa0':'#45f0efa0'):'#18445140';
        c.fillRect(rng()*64,18+rng()*9,1+rng()*6,rng()*24);
      }
    });
    faces.push(map.image);map.dispose();
  }
  const tex=new T.CubeTexture(faces);
  tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
  return tex;
}
function froth(rng){
  const t=painted(128,256,c=>{
    c.fillStyle='#7cf4ff33';c.fillRect(13,0,102,256);
    for(let i=0;i<1800;i++){
      const x=(rng()+rng()+rng())*42,y=rng()*256-7;
      c.fillStyle=rng()<.6?'#96deff4d':'#e3fbff8a';
      c.fillRect(x,y,.25+rng()*2,.8+rng()*24);
    }
  });
  t.wrapT=T.RepeatWrapping;
  return t;
}
function sheet(){
  const g=new T.PlaneGeometry(1,1,12,24),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),t=.5-p.getY(i);
    p.setXYZ(i,x*(.82+.36*t),1-t,.44*Math.sqrt(t)+.064*Math.sin(x*28+t));
  }
  g.computeVertexNormals();return g;
}
function shimmer(size) {
  const g=new T.CircleGeometry(1,48).rotateX(-Math.PI/2);
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*size,uv.getY(i)*size);
  return g;
}

export function waters(seed) {
  const rng=random(seed),group=new T.Group();
  const normalMap=ripples(seed),foamMap=froth(rng);
  const lakeMaterial=new T.MeshPhongMaterial({
    color:0x1c8b99,emissive:0x023543,specular:0xb4f5ff,shininess:64,normalMap,
    normalScale:new T.Vector2(.56,.56),envMap:probe(rng,false),combine:T.MixOperation,
    reflectivity:.38,transparent:true,opacity:.79,side:T.DoubleSide,depthWrite:false
  });
  const oceanMaterial=lakeMaterial.clone();
  oceanMaterial.envMap=probe(rng,true);
  oceanMaterial.color.setHex(0x3f96b5);
  oceanMaterial.emissive.setHex(0x09465c);
  const sea=new T.Mesh(new T.PlaneGeometry(310,300).rotateX(-Math.PI/2),oceanMaterial);
  for(const k of ['x','y']){
    const t=sea.geometry.attributes.uv;
    for(let i=0;i<t.count;i++) t.array[2*i+(k==='y'?1:0)]*=46;
  }
  const fallMat=new T.MeshBasicMaterial({
    map:foamMap,color:0xa3edff,transparent:true,opacity:.57,side:T.DoubleSide,depthWrite:false,
    blending:T.AdditiveBlending
  });
  const fall=new T.Mesh(sheet(),fallMat);
  const stream=new T.Mesh(new T.PlaneGeometry(1,1,1,1),lakeMaterial);
  const fall2=new T.Mesh(fall.geometry,fallMat);
  const foamGeo=new T.IcosahedronGeometry(1,0);
  const foam=new T.InstancedMesh(foamGeo,new T.MeshBasicMaterial({
    color:0x8fdef3,transparent:true,depthWrite:false,opacity:.51
  }),68);
  foam.frustumCulled=false;
  const rings=new T.InstancedMesh(new T.RingGeometry(.98,1,32).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({transparent:true,opacity:.24,color:0x9cefff,depthWrite:false}),6);
  rings.frustumCulled=false;
  const logs=new T.InstancedMesh(new T.CylinderGeometry(.025,.042,.61,6),
    new T.MeshStandardMaterial({color:0x654832}),7);
  logs.frustumCulled=false;
  const lake=new T.Mesh(shimmer(4.7),lakeMaterial);
  const gather=new T.Group();
  gather.add(fall,fall2,foam,rings,stream,logs,lake);
  group.add(gather,sea);
  const o=new T.Object3D();
  function update(pos,time,cave) {
    sea.visible=pos.x<-262&&pos.z>8;
    if(sea.visible){
      const x=Math.min(-525,pos.x),z=Math.max(255,pos.z);
      sea.position.set(x,-3,z);
    }
    gather.visible=!!cave;
    if(!cave&&!sea.visible)return;
    normalMap.offset.set(time*.021,time*.034);
    if(!cave)return;
    const {x,y,z,r}=cave.lake;
    lake.scale.setScalar(1.055*r);lake.position.set(x,y,z);
    const fx=cave.x+.66*cave.rx,fz=z-.46*cave.rz;
    const tx=cave.x+.5*cave.rx,tz=z-.2*cave.rz;
    const elev=Math.min(6,cave.ry*.39),drift=Math.atan2(tx-fx,tz-fz);
    const length=Math.hypot(tx-fx,tz-fz);
    fall.scale.set(1.71,elev,1.17);fall.rotation.y=drift;
    fall.position.set(fx,y,fz);
    fall2.scale.set(1.85,elev,.86);fall2.rotation.y=drift+.12;
    fall2.position.set(fx+.15,y,fz+.08);
    foamMap.offset.y=time*1.09;
    stream.scale.set(1.56,length+.61,1);
    stream.rotation.order='YXZ';
    stream.rotation.set(-Math.PI/2,drift,0,'YXZ');
    stream.position.set((fx+tx)*.5,y-.014,(fz+tz)*.5);
    for(let i=0;i<foam.count;i++){
      const f=(time*1.06+i*.61803399)%1,a=i*6.17;
      o.position.set(fx+Math.sin(a)*(.36+f),y+.04+Math.sin(f*Math.PI)*(.51+.3*Math.cos(i*19)),
        fz+.39+Math.cos(a)*(.24+f));
      o.scale.setScalar((1-f)*.14+.032);
      o.updateMatrix();foam.setMatrixAt(i,o.matrix);
    }
    foam.instanceMatrix.needsUpdate=true;
    for(let i=0;i<6;i++){
      const s=(time*.37+i*.39)%1;
      o.position.set((i<3?tx:fx)+.33*Math.cos(i*6),y+.038,(i<3?tz:fz)+.51);
      o.scale.setScalar(.14+s*(i<3?1.52:.87));
      o.updateMatrix();rings.setMatrixAt(i,o.matrix);
    }
    rings.instanceMatrix.needsUpdate=true;
    for(let i=0;i<logs.count;i++){
      const a=i*2.4+time*.02;
      o.position.set(x+r*.68*Math.cos(a),y+.023*Math.cos(i+time*2),z+r*.73*Math.sin(a));
      o.rotation.set(Math.PI*.5,a*2.1,.09*Math.cos(time+i),'YXZ');
      o.scale.setScalar(.55+.42*(i%3));o.updateMatrix();logs.setMatrixAt(i,o.matrix);
    }
    logs.instanceMatrix.needsUpdate=true;
  }
  return {group,update};
}
