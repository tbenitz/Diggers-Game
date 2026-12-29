import {column,rock,clamp} from './field.js';
// A 50 cm lattice, with a 1/2-cell vertical offset to protect coplanar floors.
export const H=.5, N=24, SIZE=N*H, Y0=.25;
export const tile=x=>Math.floor(x/SIZE+.5), start=i=>SIZE*(i-.5);
export const key=(i,k)=>i*65536+k;
const {min,max,sqrt,floor,abs}=Math;
export function sculpt(s,x,y,z,op) {
  const dx=x-op[0],dy=y-op[1],dz=z-op[2],r=op[3],q=dx*dx+dy*dy+dz*dz;
  if(q>(r+H*2)**2)return s;
  const sdf=sqrt(q)-r;
  switch(op[4]){
    case 0:return min(s,op.length>5?max(sdf,op[5]-y):sdf);
    case 1:return max(s,-sdf);
    case 2:return dy>0?min(s,max(sdf,-dy)):max(s,min(-sdf,-dy));
    case 3:{
      const w=clamp(-sdf/r)*.82;
      return s*(1-w)-dy*w;
    }
  }
  return s;
}
// Only the edit journal survives a session. The tile index and all samples can be discarded.
export function createVolume(saved=[],invalidate=()=>{}) {
  const journal=[],bins=new Map(),columns=new Map();
  function add(op,initial){
    const [x,y,z,r]=op;
    if(!initial){
      const recent=bins.get(key(tile(x),tile(z)));
      if(recent)for(let j=recent.length-1;j>=max(0,recent.length-24);j--){
        const prev=recent[j];
        if((x-prev[0])**2+(y-prev[1])**2+(z-prev[2])**2>=(r+prev[3])**2)continue;
        if(op[4]!==prev[4])break;
        if(abs(prev[3]-r)<.015&&(prev[5]===op[5]||abs(prev[5]-op[5])<.05)
          && (x-prev[0])**2+(y-prev[1])**2+(z-prev[2])**2<.013)return false;
      }
      if(op[4]<2){
        // A drill spinning in open air shouldn't produce cargo, journal entries or new meshes.
        const t=op[4]===0?1:-1;
        let contact=false;
        search:for(let ix=Math.ceil((x-r)/H);ix<=(x+r)/H;ix++)
          for(let iz=Math.ceil((z-r)/H);iz<=(z+r)/H;iz++){
            const inside=r*r-(ix*H-x)**2-(iz*H-z)**2;
            if(inside<=0)continue;
            const h=sqrt(inside),low=max(y-h,op[5]??-Infinity);
            for(let iy=Math.ceil((low-Y0)/H);iy<=(y+h-Y0)/H;iy++){
              if(sample(ix,iy,iz)*t>0){contact=true;break search}
            }
          }
        if(!contact)return false;
      }
    }
    journal.push(op);
    const reach=r+H*3;
    for(let i=tile(x-reach);i<=tile(x+reach);i++)for(let k=tile(z-reach);k<=tile(z+reach);k++){
      const id=key(i,k);
      let edits=bins.get(id);if(!edits)bins.set(id,edits=[]);
      edits.push(op);
      if(!initial)invalidate(i,k);
    }
    if(!initial)for(let ix=Math.ceil((x-reach)/H);ix<=(x+reach)/H;ix++)
      for(let iz=Math.ceil((z-reach)/H);iz<=(z+reach)/H;iz++)columns.delete(key(ix,iz));
    return true;
  }
  for(const op of saved)add(op,true);

  function sample(ix,iy,iz){
    const id=key(ix,iz),x=ix*H,z=iz*H;
    let entry=columns.get(id);
    if(!entry){
      if(columns.size>24000)columns.clear();
      const ops=bins.get(key(tile(x),tile(z)))?.filter(a=>(a[0]-x)**2+(a[2]-z)**2<(a[3]+H*2)**2);
      entry={base:column(x,z),ops,cache:new Map()};
      columns.set(id,entry);
    }
    let value=entry.cache.get(iy);
    if(value===undefined){
      const y=iy*H+Y0;
      value=rock(entry.base,y);
      if(entry.ops)for(const op of entry.ops)value=sculpt(value,x,y,z,op);
      entry.cache.set(iy,value);
    }
    return value;
  }
  function density(x,y,z) {
    x/=H;z/=H;y=(y-Y0)/H;
    const i=floor(x),j=floor(y),k=floor(z),u=x-i,v=y-j,w=z-k;
    return (1-w)*((1-v)*((1-u)*sample(i,j,k)+u*sample(i+1,j,k))+
                         v*((1-u)*sample(i,j+1,k)+u*sample(i+1,j+1,k)))+
              w*((1-v)*((1-u)*sample(i,j,k+1)+u*sample(i+1,j,k+1))+
                         v*((1-u)*sample(i,j+1,k+1)+u*sample(i+1,j+1,k+1)));
  }
  function ground(x,y,z,maxDrop=10) {
    let q=density(x,y,z);
    if(q>0)return -Infinity;
    const bottom=y-maxDrop;
    while(y>bottom) {
      const next=max(bottom,Y0+H*(Math.ceil((y-Y0)/H)-1));
      const d=density(x,next,z);
      if(d>=0)return y+(next-y)*q/(q-d||1);
      y=next;q=d;
    }
    return -Infinity;
  }
  const edit=kind=>(x,y,z,r,bottom)=>{
    if(!Number.isFinite(x+y+z+r)||r<.25||r>24)return false;
    const op=[x,y,z,r,kind];
    if(kind===0&&Number.isFinite(bottom))op.push(bottom);
    return add(op.map(n=>Math.round(n*1000)/1000),false);
  };
  return {density,floor:ground,dig:edit(0),fill:edit(1),flatten:edit(2),smooth:edit(3),
    serialize:()=>journal.slice(),editsFor:(i,k)=>bins.get(key(i,k))||[]};
}
