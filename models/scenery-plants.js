// Fabricate the same fir at two scales. Nearby trees have directional branches,
// distant trees use two crossed silhouettes painted from those same branch sprays.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function random(seed) {
  return ()=>{
    seed=seed+0x6D2B79F5|0;
    let t=Math.imul(seed ^ seed>>>15,1|seed);
    t=t+Math.imul(t ^ t>>>7,61|t)^t;
    return ((t ^ t>>>14)>>>0)/4294967296;
  };
}
export function painted(w,h,paint){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  paint(ctx,w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function spray(rng) {
  return painted(256,256,c=>{
    // Central rachis, its drooping lateral twigs and groups of fine needles.
    function stem(x,y,u,v,b,color){
      c.strokeStyle=color;c.lineWidth=b;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
    }
    stem(128,256,128,8,6,'#79664b');
    for(let i=0;i<48;i++){
      const f=i/48,y=255-f*237,dir=i%2?1:-1;
      const x=128+dir*(19+92*(1-f)**.84)*(.65+.35*rng()),z=y-15-32*rng();
      stem(128,y,x,z,3,'#476045');
      for(let j=0;j<33;j++){
        const t=j/33,xx=128+(x-128)*t,yy=y+(z-y)*t;
        const hue= .12+t*.24+rng()*.38;
        const color='rgb('+Math.round(69+hue*82)+','+Math.round(86+hue*100)+','+Math.round(56+hue*60)+')';
        stem(xx,yy,xx+dir*(3+rng()*11),yy-(2+rng()*11)*(j%2?1:-.3),2.8,color);
      }
    }
  });
}
function fir(rng){
  const p=[],uv=[],i=[],color=[],normal=[];
  for(let j=0;j<132;j++){
    const t=j/132,height=2.25+t*7.82;
    const a=j*2.39996+rng()*.21;
    const x=Math.cos(a),z=Math.sin(a);
    const length=(.18+2.09*(1-t)**.75)*(.66+rng()*.4);
    const drape=height+.21-length*(.39+rng()*.39),w=length*.52;
    const n=p.length/3;
    p.push(.13*x-.085*z,height,.13*z+.085*x,
      .13*x+.085*z,height,.13*z-.085*x,
      length*x+w*z,drape-.3,length*z-w*x,
      length*x-w*z,drape+.07,length*z+w*x);
    uv.push(.2,0,.8,0,1,1,0,1);
    i.push(n,n+1,n+3,n+1,n+2,n+3);
    const bright=.67+rng()*.37+.23*t;
    for(let j=0;j<4;j++){
      const light=bright*(j<2?.38:.95);
      normal.push(x*.81,.58,z*.81);
      color.push(light,light,light*1.04);
    }
  }
  const result=new T.BufferGeometry();
  result.setAttribute('position',new T.Float32BufferAttribute(p,3));
  result.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  result.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  result.setAttribute('color',new T.Float32BufferAttribute(color,3));
  result.setIndex(i);return result;
}
function distantFir(branch,rng){
  return painted(256,512,c=>{
    c.fillStyle='#564a39';
    c.beginPath();c.moveTo(117,510);c.lineTo(128,3);c.lineTo(139,510);c.fill();
    for(let j=0;j<138;j++){
      const p=j/138;
      const x=128,y=415-p*405;
      const rad=(12+103*(1-p)**.8)*(.63+.45*rng());
      c.save();c.translate(x,y);
      c.rotate((j%2?1:-1)*(.92+rng()*.5+.82*(1-p)));
      c.drawImage(branch.image,-rad*.4,-rad,rad*.8,rad*1.11);
      c.restore();
    }
  });
}
function blades(rng,flower){
  return painted(256,128,c=>{
    for(let j=0;j<232;j++){
      const x=11+rng()*234,lean=(x-128)*.15+36*(rng()-.5);
      const y=122-(25+90*hardCenter(x))*(.25+.75*rng());
      function hardCenter(xx){return (1-Math.abs(xx-128)/128)**.53}
      const k=80+rng()*130;
      const g=c.createLinearGradient(0,125,0,y);
      g.addColorStop(0,'#786639');
      g.addColorStop(.32,'rgb('+k*.62+','+k*.65+','+k*.29+')');
      g.addColorStop(1,'rgb('+k+','+k+','+k*.6+')');
      c.fillStyle=g;
      c.beginPath();c.moveTo(x,128);
      c.quadraticCurveTo(x+lean*.1,y*.77+25,x+lean,y);
      c.lineTo(x+2.4,128);c.fill();
      if(flower&&j>260&&j%3===0){
        c.fillStyle=j%2?'#fff1ce':'#fdb13b';
        c.beginPath();c.arc(x+lean,y,2+rng()*3,0,Math.PI*2);c.fill();
      }
    }
  });
}
function crossed(w,h,count){
  const f=[];
  for(let i=0;i<2*count;i++){
    f.push(new T.PlaneGeometry(w,h).translate(0,h*.5-(h>1?.34:.115),0).rotateY(i*Math.PI/count));
  }
  const g=mergeGeometries(f);
  const norm=g.attributes.normal;
  for(let j=0;j<norm.count;j++)norm.setXYZ(j,0,1,0);
  return g;
}
function cactus(){
  const members=[new T.CylinderGeometry(.14,.22,3.6,8).translate(0,1.59,0)];
  for(let n=0;n<2;n++){
    const sign=n?1:-1;
    const curve=new T.CatmullRomCurve3([
      new T.Vector3(0,1.4-.7*n,0),new T.Vector3(sign*.45,1.53-.7*n,.01),
      new T.Vector3(sign*.54,1.81-.7*n,.01),new T.Vector3(sign*.55,2.71-.48*n,.1)
    ]);
    members.push(new T.TubeGeometry(curve,7,.116,6,false));
    members.push(new T.SphereGeometry(.116,6,4).translate(sign*.55,2.71-.48*n,.1));
  }
  members.push(new T.SphereGeometry(.142,8,6).translate(0,3.39,0));
  return mergeGeometries(members);
}
function rock(rng,detail){
  const rock=new T.IcosahedronGeometry(1,detail);
  const p=rock.attributes.position;
  const colors=[];
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const wave=.085*Math.sin(7.9*x+1.4*y-5*z)+.09*Math.cos(13.2*y+x*3.8)+.08*Math.sin(27.2*z);
    const slope=x*.14+.07*z;
    y=Math.sign(y)*Math.abs(y)**.7;
    p.setXYZ(i,x*(1+wave)+slope*.24,y*(1+.7*wave)+slope,z*(1+.6*wave));
    const shade=(.59+wave*.6+y*.19+rng()*.08)*(1+.13*Math.sin((y+slope)*23));
    colors.push(shade,shade,shade*.97);
  }
  rock.computeVertexNormals();
  rock.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return rock;
}

export function plants(seed) {
  const rng=random(seed),map=spray(rng);
  const leaves=(texture,v=false)=>new T.MeshStandardMaterial({
    map:texture,side:T.DoubleSide,alphaTest:.37,roughness:.98,vertexColors:v
  });
  const grassMat=t=>new T.MeshStandardMaterial({map:t,alphaTest:.46,roughness:.98});
  const rockMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91});
  const stone=rock(rng,2);
  const bark=painted(128,256,c=>{
    c.fillStyle='#625548';c.fillRect(0,0,128,256);
    for(let i=0;i<3200;i++){
      const light=34+rng()*89;
      c.fillStyle='rgba('+light+','+light*.86+','+light*.7+',.55)';
      c.fillRect(rng()*128,rng()*256-15,1+rng()*4,3+rng()*43);
    }
  });
  const shadow=painted(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,31);
    g.addColorStop(0,'rgba(18,16,10,.9)');
    g.addColorStop(.5,'rgba(18,16,10,.6)');
    g.addColorStop(1,'rgba(18,16,10,0)');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  return {
    fir:[fir(rng),leaves(map,true),true],
    trunk:[new T.CylinderGeometry(.044,.238,10.22,7).translate(0,4.86,0),new T.MeshStandardMaterial({map:bark}),true],
    stand:[crossed(4.7,10.2,2),grassMat(distantFir(map,rng))],
    grass:[crossed(1.02,.54,3),grassMat(blades(rng,false))],
    flowers:[crossed(.94,.52,3),grassMat(blades(rng,true))],
    cactus:[cactus(),new T.MeshStandardMaterial({color:0x638560}),true],
    boulder:[stone,rockMat,true],
    scree:[rock(rng,0),rockMat],
    contact:[new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({map:shadow,transparent:true,opacity:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})]
  };
}
