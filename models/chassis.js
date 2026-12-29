import * as T from 'three';
import {Foundry,node,badge,PI,TAU,black,iron,shadow,chrome,steel,tire,brass} from './fabricate.js';

const sides=[-1,1],half=PI/2;
const treadColor=0x303136;
function wheel(mats,color,sport) {
  const group=node(),f=new Foundry(group,mats);
  const profile=[[.273,-.18],[.37,-.205],[.48,-.19],[.542,-.15],[.556,-.105],[.556,.108],[.542,.152],[.488,.19],[.407,.207],[.336,.213],[.29,.18],[.273,.15],[.273,-.18]];
  const casing=new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),32);casing.rotateZ(-half);
  f.mesh(casing,tire,'rubber');
  for(let i=0;i<26;i++){
    const a=TAU*i/26;
    for(const side of sides) {
      const u=a+side*.033;
      const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),u);
      const slope=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),side*.31);
      f.box([side*.086,.556*Math.cos(u),.556*Math.sin(u)],[.18,.055,.092],treadColor,'rubber',q.clone().multiply(slope));
      f.box([side*.173,.519*Math.cos(u),.519*Math.sin(u)],[.067,.072,.074],treadColor,'rubber',q);
    }
    if(i%2===0)f.box([.2,.452*Math.cos(a),.452*Math.sin(a)],[.023,.084,.044],treadColor,'rubber',[a,0,0]);
  }
  for(const [x,r,thick,c,m] of [[.198,.383,.009,black,'rubber'],[.185,.304,.024,sport?color:steel,'bright'],[.147,.267,.022,shadow,'metal'],[.212,.124,.014,steel,'bright']])f.ring([x,0,0],r,thick,c,m,[0,half,0],28,5);
  f.rod([-.209,0,0],[.131,0,0],.286,black,'metal',28);
  f.rod([.12,0,0],[.175,0,0],.257,iron,'metal',24,.2);
  f.rod([.14,0,0],[.238,0,0],.135,shadow,'metal',16);
  f.rod([.238,0,0],[.261,0,0],.08,sport?color:steel,'metal',8);
  for(let k=0;k<8;k++){
    const a=k*PI/4,y=Math.cos(a),z=Math.sin(a);
    f.box([.168,y*.202,z*.202],[.059,.146,.063],sport?steel:0x59616a,'metal',[a,.1,.04]);
    f.rod([.22,y*.1,z*.1],[.248,y*.1,z*.1],.018,chrome,'bright',6);
    f.rod([.196,y*.301,z*.301],[.213,y*.301,z*.301],.014,chrome,'bright',6);
  }
  return f.done();
}
// Continuous linked shoes track wheel rotation and the pitch between axles.
// Both belts share one instanced draw, with no per-frame geometry allocation.
function crawler(root,mats,r,front,rear){
  const span=rear-front,circumference=2*span+TAU*r,count=Math.round(circumference/.167),pitch=circumference/count;
  const link=node(),f=new Foundry(link,mats);
  f.box([0,0,0],[.467,.061,pitch*.983],shadow);
  f.box([0,.039,0],[.471,.024,pitch*.391],iron);
  f.done();
  const path=new T.InstancedMesh(link.children[0].geometry,mats.metal,count*2);
  path.instanceMatrix.setUsage(T.DynamicDrawUsage);path.castShadow=path.receiveShadow=true;
  path.frustumCulled=false;root.add(path);
  const obj=new T.Object3D();
  return (travel,susp)=>{
    for(const side of [0,1]){
      const low=susp[side]||0,high=susp[side+2]||0;
      for(let i=0;i<count;i++){
        const d=T.MathUtils.euclideanModulo(i*pitch-travel,circumference);
        let z,a;
        if(d<span){a=0;z=front+d}
        else if(d<span+PI*r){a=(d-span)/r;z=rear+Math.sin(a)*r}
        else if(d<2*span+PI*r){a=PI;z=rear-(d-span-PI*r)}
        else{a=PI+(d-2*span-PI*r)/r;z=front+Math.sin(a)*r}
        const t=T.MathUtils.clamp((z-front)/span,0,1),y=r+.015+low+(high-low)*t;
        obj.rotation.x=a-Math.atan2(high-low,span);
        obj.position.set(side?1.04:-1.04,y+r*Math.cos(a),z);
        obj.updateMatrix();path.setMatrixAt(side*count+i,obj.matrix);
      }
    }
    path.instanceMatrix.needsUpdate=true;
  };
}
export function undercarriage(root,f,mats,color,opts){
  const wheels=[],hub=wheel(mats,color,opts.wheels==='sport');
  const axles=opts.six?[-1.73,1.96,.706]:[-1.73,1.73];
  const scale=opts.tire||1,rad=.58*scale;
  for(const [k,z] of axles.entries()) {
    f.rod([-.934,.58,z],[.934,.58,z],.095,iron,'metal',10);
    f.oval([0,.589,z],[.233,.211,.208],shadow);
    for(const s of sides) {
      const steer=node(root,s*1.04,rad,z),spin=node(steer);
      const tireMesh=hub.clone(); if(s<0)tireMesh.rotation.y=PI;
      tireMesh.scale.setScalar(scale);
      spin.add(tireMesh);
      const suspension=node(steer),spring=new Foundry(suspension,mats);
      spring.rod([-.23*s,0,0],[-.31*s,.58,0],.058,steel,'bright');
      const path=[];
      for(let i=0;i<=48;i++) {
        const t=i/48; path.push([-(.23+.08*t)*s+.082*Math.cos(TAU*t*5),.04+t*.413,.082*Math.sin(TAU*t*5)]);
      }
      spring.line(path,.016,0xeb7024,'painted',5,45);
      for(const dir of sides) {
        spring.rod([-.19*s,.02,0],[-.61*s,.06,.32*dir],.038,steel);
        spring.rod([-.19*s,-.065,0],[-.64*s,-.03,.25*dir],.045,iron);
      }
      spring.done();
      wheels.push({steer,spin,suspension,k,z,s});
    }
  }
  for(const s of sides) {
    f.box([.53*s,.738,0],[.129,.22,5.06],shadow);
    f.rod([.66*s,.516,-1.64],[.66*s,.516,1.8],.061,steel,'bright');
    f.box([.96*s,.69,-.23],[.33,.077,1.55],iron);
    for(let j=0;j<9;j++)f.box([1.056*s,.735,j*.132-.89],[.148,.023,.041],steel);
  }
  f.box([0,.876,0],[1.71,.27,4.92],iron);
  const runBelts=opts.tracked?crawler(root,mats,rad,axles[0],axles[1]):null;
  return {wheels,animate(travel,steering,susp=[]){
    if(runBelts)runBelts(travel,susp);
    wheels.forEach(({steer,spin,suspension,k,s})=>{
      const y=susp[(k===0?0:2)+(s===1?1:0)]||0;
      steer.position.y=rad+y;
      suspension.scale.y=Math.max(.31,1-y*2.1);
      steer.rotation.y=k===0&&!opts.tracked?steering:0;
      spin.rotation.x=-travel/rad;
    });
  }};
}
export function recovery(root,f,mats,color) {
  const drums=[];
  for(const sign of sides) {
    const z=2.46*sign;
    f.box([0,.764,z],[2.37,.252,.27],shadow);
    f.box([0,.905,z],[2.31,.055,.268],steel);
    f.box([0,.629,z],[1.867,.041,.251],iron);
    f.box([0,.837,z+.085*sign],[.75,.348,.19],black);
    for(const dir of sides) {
      const x=.421*dir;
      f.ring([x,.734,z+.143*sign],.081,.027,0xe06424,'painted',[0,.31,0],14,5);
      f.rod([.21*dir,.837,z+.135*sign],[.28*dir,.837,z+.135*sign],.145,steel,'metal',10);
      f.box([dir*.562,.761,z+.14*sign],[.146,.134,.034],iron);
      f.rod([dir*.562,.761,z+.15*sign],[dir*.562,.761,z+.17*sign],.036,chrome,'bright',6);
      f.box([dir*1.025,.767,z+.132*sign],[.23,.136,.022],black);
      f.box([dir*1.025,.775,z+.149*sign],[.19,.081,.02],sign===1?0xcd291e:0xffefdb,sign===1?'tail':'lamp');
    }
    const drum=node(root,0,.837,z+.139*sign),d=new Foundry(drum,mats);
    d.rod([-.212,0,0],[.212,0,0],.109,steel,'metal',16);
    for(let j=0;j<18;j++)d.ring([(j-8.5)*.022,0,0],.112,.009,0xaab5ba,'bright',[0,half,0],14,4);
    d.box([0,.109,0],[.39,.018,.022],black);
    d.done();drums.push(drum);
  }
  return drums;
}
// The dash reads simulation values, including coast-down when the motor stops.
// Upload its small display only if a rounded readout changes.
function dialDisplay(root){
  if(!globalThis.document)return ()=>{};
  const c=document.createElement('canvas');c.width=320;c.height=160;
  const g=c.getContext('2d'),tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
  const mat=new T.MeshBasicMaterial({map:tex,toneMapped:false});
  mat.userData.decal=true;
  const frame=new T.Mesh(new T.PlaneGeometry(.277,.15),mat);
  frame.position.set(0,1.608,-.779);root.add(frame);
  const marks=document.createElement('canvas');marks.width=680;marks.height=320;
  const ticks=marks.getContext('2d'),labels=new T.CanvasTexture(marks);
  labels.colorSpace=T.SRGBColorSpace;
  const ink=new T.MeshBasicMaterial({map:labels,alphaTest:.42,toneMapped:false});
  ink.userData.decal=true;
  const printed=new T.Mesh(new T.PlaneGeometry(.34,.16),ink);
  printed.position.set(-.446,1.668,-.76);root.add(printed);
  ticks.fillStyle='#d2f9fc';ticks.font='bold 18px monospace';ticks.textAlign='center';ticks.textBaseline='middle';
  for(const s of [-1,1]){
    const x=340+s*180;
    ticks.fillText(s<0?'km/h':'RPM',x,228);
    for(let k=0;k<=5;k++){
      const a=3.79-k*(4.36/5);
      ticks.fillText(String(k*(s<0?20:100)),x+Math.cos(a)*81,160-Math.sin(a)*81);
    }
  }
  let stamp='';
  return (speed,rpm,load)=>{
    const kph=Math.round(Math.abs(speed)*3.6),revs=Math.round(rpm),bar=Math.round(load*21);
    const next=kph+'/'+revs+'/'+bar;
    if(stamp===next)return;
    stamp=next;
    g.fillStyle='#0c1f27';g.fillRect(0,0,320,160);
    g.fillStyle='#5a909a';g.fillRect(141,12,1,86);
    g.fillStyle='#a9d8da';g.font='bold 17px monospace';g.textAlign='left';
    g.fillText('KM/H',15,27);g.fillText('DRILL RPM',157,27);
    g.fillStyle='#e3feff';g.font='bold 58px monospace';
    g.fillText(String(kph).padStart(2,'0'),14,87);
    g.fillText(String(revs).padStart(3,'0'),156,87);
    g.fillStyle='#5a909a';g.fillRect(13,102,294,1);
    g.font='bold 17px monospace';g.fillStyle='#a9d8da';g.fillText('LOAD',14,136);
    for(let j=0;j<21;j++){
      g.fillStyle=j>=bar?'#27444d':j<14?'#78dfdb':j<19?'#ffb051':'#ff6340';
      g.fillRect(71+11*j,119,8,19);
    }
    tex.needsUpdate=true;
  };
}
export function dashboard(root,f,mats,color,opts){
  const interior=opts.interior||0x394048;
  const center=-.446;
  const readout=dialDisplay(root);
  f.box([0,1.555,-1.005],[1.811,.158,.34],interior,'rubber');
  f.box([0,1.635,-.958],[1.78,.025,.225],black,'rubber');
  f.box([0,1.357,0],[.337,.218,.909],shadow,'rubber');
  f.box([0,1.471,.18],[.29,.056,.325],interior,'rubber');
  f.rod([0,1.445,-.255],[0,1.627,-.223],.016,steel,'bright');
  f.oval([0,1.62,-.221],[.03,.037,.036],black,'rubber');
  for(const s of sides){
    f.box([s*.446,1.264,.03],[.535,.18,.589],interior,'rubber');
    f.box([s*.446,1.574,.279],[.554,.703,.165],interior,'rubber',[-.113,0,0]);
    f.box([s*.446,1.976,.343],[.371,.209,.152],black,'rubber');
    for(const dir of sides)f.box([s*.446+dir*.202,1.61,.184],[.057,.58,.075],black,'rubber',[-.113,0,0]);
    f.box([s*.821,1.449,-.255],[.098,.062,.451],black,'rubber');
    f.box([s*.695,1.585,-.836],[.126,.072,.023],black);
    for(let j=0;j<4;j++)f.box([s*.695,1.56+j*.017,-.822],[.117,.007,.011],steel);
  }
  f.box([0,1.601,-.809],[.309,.18,.043],black);
  f.box([0,1.603,-.785],[.276,.146,.011],0x143447);
  for(let j=0;j<6;j++) {
    f.box([-.099+j*.039,1.48,-.809],[.027,.035,.025],j===5?0xef4800:iron);
    f.box([-.099+j*.039,1.488,-.794],[.011,.005,.002],0xffb650,j<4?'amber':'metal');
  }
  f.box([center,1.66,-.856],[.394,.169,.148],black,'rubber');
  f.rod([center,1.536,-.849],[center,1.608,-.619],.041,shadow);
  const steering=node(root,center,1.634,-.643);
  steering.rotation.x=-.367;
  const hub=node(steering),st=new Foundry(hub,mats);
  st.ring([0,0,0],.176,.014,black,'rubber',[0,0,0],36);
  for(const a of [0,PI,1.5*PI])st.rod([0,0,0],[Math.cos(a)*.176,Math.sin(a)*.176,0],.015,iron);
  st.rod([0,0,-.026],[0,0,.027],.055,black,'rubber',12);
  st.rod([0,0,.027],[0,0,.031],.038,color,'painted',6);
  st.box([0,.173,0],[.015,.032,.031],color,'painted');st.done();
  const pointers=[];
  for(const s of sides) {
    let x=center+s*.09;
    f.rod([x,1.668,-.804],[x,1.668,-.766],.078,steel,'bright',24);
    f.rod([x,1.668,-.77],[x,1.668,-.762],.072,black,'metal',24);
    for(let k=0;k<=15;k++){
      const a=3.79-(15-k)*4.36/15;
      f.box([x+.059*Math.cos(a),1.668+.059*Math.sin(a),-.761],[k%3?.008:.014,.004,.002],k<=2?0xee4824:0x9ac8d3,k<=2?'tail':'lcd',[0,0,a]);
    }
    const needle=node(root,x,1.668,-.758),p=new Foundry(needle,mats);
    p.box([.024,0,0],[.055,.005,.004],0xff6513,'amber');
    p.rod([0,0,0],[0,0,.008],.007,steel,'bright',10);
    p.done();pointers.push(needle);
  }
  return (steer,speed,rpm,load)=>{readout(speed,rpm,load);hub.rotation.z=steer*4.2;pointers[0].rotation.z=3.79-Math.min(1,Math.abs(speed)*.036)*4.36;pointers[1].rotation.z=3.79-Math.min(1,rpm/500)*4.36};
}
