import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {bands,count,data} from './scenery-anchor.js';
import {painted,random} from './scenery-plants.js';

function recoveryPost(){
  const bin=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  const g=new T.BufferGeometry(),colors=[];
  const xyz=new Int16Array(bin.buffer,0,count);
  g.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(xyz,n=>n*.001),3));
  for(let i=0;i<bands.length;i++){
    const tint=new T.Color(bands[i][1]);
    for(let j=bands[i][0];j<(bands[i+1]?.[0]??count/3);j++)colors.push(tint.r,tint.g,tint.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(new T.Uint16BufferAttribute(new Uint16Array(bin.buffer,count*2),1));
  const flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals();return flat;
}
function spar(crystal) {
  const profile=crystal?[[.85,-.07],[1,.099],[.97,.72],[.08,1]]
    :[[1.6,-.093],[.91,.12],[.46,.57],[.19,.93],[.01,1]];
  const p=profile.map(([r,y])=>new T.Vector2(r,y));
  const g=new T.LatheGeometry(p,crystal?6:7).toNonIndexed();
  g.computeVertexNormals();
  const attr=g.attributes.position,colors=[];
  for(let j=0;j<attr.count;j++){
    const y=attr.getY(j);
    const b=.23+.65*y+.11*Math.cos(39*y)+.081*Math.sin(attr.getZ(j)*15);
    colors.push(b,b,b+.04);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}
function fossil() {
  const curve=[],radius=.049;
  for(let i=0;i<68;i++){
    const a=i*.194,r=.04+.029*a;
    curve.push(new T.Vector3(r*Math.cos(a),r*Math.sin(a),0));
  }
  const forms=[new T.TubeGeometry(new T.CatmullRomCurve3(curve),68,radius,5,false)];
  for(let i=8;i<curve.length;i+=2){
    const p=curve[i];
    forms.push(new T.SphereGeometry(.075,5,4).scale(1.56,.5,1.05).rotateZ(i*.194).translate(p.x,p.y,0));
  }
  return mergeGeometries(forms);
}
function glow(){
  return painted(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#ffffffad');g.addColorStop(.15,'#ffffff35');
    g.addColorStop(.34,'#ffffff20');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
}
export function deposits(seed){
  const rng=random(seed);
  const gold=new T.IcosahedronGeometry(1,1);
  const attr=gold.attributes.position;
  for(let j=0;j<attr.count;j++){
    const x=attr.getX(j),z=attr.getZ(j),y=attr.getY(j);
    attr.setXYZ(j,x*.88+Math.sin(z*21)*.11,y*.72+Math.sin(x*27+z)*.09,z);
  }
  gold.computeVertexNormals();
  const steel=new T.MeshStandardMaterial({roughness:.51,metalness:.38});
  const treasure=new T.MeshStandardMaterial({color:0xffca58,metalness:.55,roughness:.32,emissive:0xb96600,emissiveIntensity:.65});
  const wood=new T.MeshStandardMaterial({roughness:.95,map:painted(64,128,c=>{
    c.fillStyle='#bd996d';c.fillRect(0,0,64,128);
    for(let i=0;i<480;i++){
      c.fillStyle=rng()>.57?'#693b1b4c':'#42261358';
      c.fillRect(rng()*64,rng()*128-23,1+rng(),rng()*38);
    }
  })});
  const light=new T.MeshBasicMaterial({map:glow(),transparent:true,side:T.DoubleSide,
    depthWrite:false,blending:T.AdditiveBlending});
  return {
    post:[recoveryPost(),new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.34}),true],
    spar:[spar(true),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})],
    drip:[spar(false),new T.MeshStandardMaterial({vertexColors:true,roughness:.48})],
    nugget:[gold,treasure],
    shell:[fossil(),new T.MeshStandardMaterial({color:0xffe1b8,roughness:.79,emissive:0x8e4c22})],
    lamp:[new T.PlaneGeometry(1,1),light],
    beam:[new T.BoxGeometry(1,1,1),wood,true],
    panel:[new T.BoxGeometry(1,1,1),steel,true],
    axle:[new T.CylinderGeometry(1,1,1,14).rotateZ(Math.PI/2),steel,true]
  };
}

export function oldMine(put,x,y,z,arch=true) {
  const dark=0x413e38,rust=0xa44c24;
  if(arch) {
    for(let t=-1;t<=1;t++) {
      for(let s of [-1,1]){
        put('beam',x+s*2.41,y+1.84,z+t*2.4,.34,4.61,.37,0xc3a788,0,0,s*.05);
        put('beam',x+s*1.73,y+3.45,z+t*2.4,.25,1.76,.22,0xceb59a,0,0,s*.81);
        put('panel',x+s*2.45,y+.54,z+t*2.4,.43,.21,.43,dark);
      }
      put('beam',x,y+4.16,z+t*2.4,5.88,.31,.38,0xe7bd8e);
    }
    for(let i=-3;i<4;i++)put('beam',x+i*.91,y+4.46,z,.83,.21,5.58,i%2?0xb9a280:0xfff2db);
  }
  for(let s of [-1,1]){
    put('panel',x+s*.56,y+.13,z,.082,.09,7,dark);
    put('panel',x+s*.75,y+.9,z,.09,.92,2.06,rust,0,0,-s*.16);
    put('panel',x+s*.82,y+1.39,z,.113,.12,2.21,dark);
    put('panel',x,y+.91,z+s*1.05,1.51,.94,.08,rust);
    put('panel',x,y+1.39,z+s*1.05,1.67,.12,.11,dark);
    for(let o of [-1,1]){
      put('axle',x+o*.58,y+.35,z+s*.66,.145,.22,.22,dark);
      put('axle',x+o*.63,y+.35,z+s*.66,.19,.097,.097,0xb67c4c);
    }
  }
  for(let i=-6;i<=6;i++)put('beam',x,y,z+i*.57,1.63,.15,.19,0x867363);
  put('panel',x,y+.49,z,1.49,.19,2.27,dark);
  for(let i=0;i<7;i++)put('scree',x+.38*Math.cos(i*2),y+1.17,z+.53*Math.sin(i*4),.41,.34,.4,0x9a968e);
}
