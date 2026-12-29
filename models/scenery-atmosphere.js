// The dome is shaded once at startup. Both renderers can then draw it with one texture.
import * as T from 'three';
const TAU = Math.PI*2;
const clamp=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,t)=>a+(b-a)*t;
function noiseTable(seed) {
  const data=new Float32Array(65536);
  let t=seed|0;
  for(let i=0;i<data.length;i++) {
    t=Math.imul(t,1664525)+1013904223|0;
    data[i]=(t>>>0)/4294967296;
  }
  return (x,y)=>{
    const u=Math.floor(x), v=Math.floor(y);
    const i=u&255,j=(u+1)&255,k=(v&255)<<8,l=((v+1)&255)<<8;
    x-=u;y-=v;
    x=x*x*(3-2*x);y=y*y*(3-2*y);
    return mix(mix(data[k+i],data[k+j],x),mix(data[l+i],data[l+j],x),y);
  };
}

function cloudAtlas(noise) {
  const w=1024,h=512, pixels=new Uint8Array(w*h*4);
  const profile=t=>t*t*(3-2*t);
  for(let j=0;j<h;j++){
    const y=Math.cos(Math.PI*j/h),r=Math.sin(Math.PI*j/h);
    const depth=clamp(y*1.65)**.68;
    const cr=mix(200,62,depth),cg=mix(222,144,depth),cb=mix(225,202,depth);
    for(let i=0;i<w;i++){
      const theta=TAU*i/w,x=-Math.cos(theta)*r,z=Math.sin(theta)*r;
      let cloud=0,shade=0;
      if(y>.018) {
        const u=x*3.25/(y+.11),v=z*3.25/(y+.11);
        const a=noise(u*.6,v*.6);
        const b=noise(u*1.65,v*1.65);
        const n=(a*.39 + b*.27 + noise(3.3*u,3.3*v)*.17+
          noise(u*7,v*7)*.095+noise(u*15,v*15)*.05+noise(u*31,v*31)*.025);
        cloud=profile(clamp((n-.478)*6.7))*clamp((y-.018)*6)*.9;
        shade=clamp((n-.42)*3.5+b*.37-a*.3);
      }
      const sun=clamp(x*.478+y*.73-z*.4885);
      const glow=13*sun**3+67*sun**39+120*sun**480+200*sun**12000;
      const k=((h-j-1)*w+i)*4;
      pixels[k]=Math.min(255,mix(cr,255-48*shade,cloud)+glow);
      pixels[k+1]=Math.min(255,mix(cg,255-38*shade,cloud)+glow*.92);
      pixels[k+2]=Math.min(255,mix(cb,254-24*shade,cloud)+glow*.68);
      pixels[k+3]=255;
    }
  }
  const tex=new T.DataTexture(pixels,w,h);
  tex.colorSpace=T.SRGBColorSpace;
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.wrapS=T.RepeatWrapping;tex.needsUpdate=true;
  return tex;
}

// Ridgeline silhouette behind the last playable mesh. Extra bands give cliffs a snow line.
function mountains(noise,back){
  const v=[],c=[],indices=[],slices=440,levels=9;
  const stone=new T.Color(), lit=new T.Color(0xb2c5d2),snow=new T.Color(0xdae8ee);
  function ridge(x,z){
    return 1-Math.abs(2*noise(x,z)-1);
  }
  for(let j=0;j<levels;j++){
    const slope=j/(levels-1),s=slope**1.5;
    for(let i=0;i<=slices;i++){
      const a=i/slices*TAU, x=Math.cos(a), z=Math.sin(a);
      const ar=4.2+s*.57+(back?8:0);
      const n=(.56*ridge(ar*x,ar*z)+.215*ridge(ar*x*2,ar*z*2)
        +.145*ridge(ar*x*5,ar*z*5)+.08*ridge(ar*x*11,ar*z*11));
      const radius=(back?215:170)+s*25+noise(x*13,z*13)*8;
      const height=(back?12:2)+(back?67:40)*n+(back?20:5)*noise(x*3,z*3);
      v.push(x*radius,mix(-38,height,slope),z*radius);
      const tint=(noise(x*24+s,z*24+s)-.5)*.2;
      stone.set(back?0x8ba7bc:0x7593a0)
        .lerp(lit,.19+noise(x*5,z*5)*.5+tint)
        .lerp(snow,back?clamp((height*slope-52+tint*57)/11):0)
        .multiplyScalar(.83+n*.18+tint);
      c.push(stone.r,stone.g,stone.b);
      if(i<slices&&j>0) {
        const u=j*(slices+1)+i,p=u-slices-1;
        indices.push(p,p+1,u,u,p+1,u+1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide,toneMapped:false}));
}

export function atmosphere(seed) {
  const noise=noiseTable(seed),sky=new T.Group();
  const globe=new T.Mesh(new T.SphereGeometry(270,52,32),new T.MeshBasicMaterial({
    map:cloudAtlas(noise),side:T.BackSide,depthWrite:false,fog:false,toneMapped:false
  }));
  globe.renderOrder=-1000;
  sky.add(globe,mountains(noise,true),mountains(noise,false));
  return sky;
}
