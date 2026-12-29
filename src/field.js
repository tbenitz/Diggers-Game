// Signed solid field • metres, +Y up. Shared verbatim by the simulation and meshing worker.
export const BIOMES = [
  'Mountain wilderness', 'Desert canyon', 'Glacial frontier', 'Dense forest',
  'Volcanic region', 'Coastal cliffs', 'Grasslands', 'Abandoned mining district',
  'Crystal basin', 'Badlands'
];
export const MATERIALS = [
  'Topsoil', 'Sand', 'Clay', 'Gravel', 'Sandstone', 'Limestone',
  'Granite', 'Frozen soil', 'Ice', 'Mineral-rich rock'
];
export const regions = [
  [0,0],[180,0],[-180,0],[0,180],[360,0],[-360,180],[-180,180],
  [180,180],[-360,0],[360,180]
].map(([x,z],i)=>({x,z,name:BIOMES[i]}));
export const caves = [];
const north = [8,2,0,1,4], south = [5,6,3,7,9];
const {abs,min,max,floor,sqrt,sin,cos,imul}=Math;
export const clamp = a=>min(1,max(0,a));
function curve(t){return t*t*(3-2*t)}
const smooth = x=>curve(clamp(x));
let seed=721;
function hash(x,z) {
  let n=imul(x,1597334677)^imul(z,3812015801)^seed;
  n=imul(n^(n>>>16),2246822507);
  n=imul(n^(n>>>13),3266489909);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export function noise(x,z){
  const i=floor(x),j=floor(z),u=curve(x-i),v=curve(z-j);
  return (1-v)*(hash(i,j)*(1-u)+u*hash(i+1,j))+v*(hash(i,j+1)*(1-u)+u*hash(i+1,j+1));
}
export function biome(x,z) {
  return (z>90?south:north)[max(0,min(4,floor((x+450)/180)))];
}
function relief(id,x,z,a,b,d,n,r){
  const hills=(a-.42)*17+(b-.5)*6;
  switch(id){
    case 0:return hills+20*smooth((a+b*.4-.61)*2.1);
    case 1:return -4+8*a+24*smooth((a+.2*b-.57)*8)+floor(d*4)*smooth(6*a-2);
    case 2:return 3+16*a+19*(1-abs(2*b-1))**3+4*d;
    case 3:return hills*.69+d*2;
    case 4:{
      const t=sqrt((x-355)**2+(z+38)**2);
      return 6*a+4*r+max(0,34-abs(t-16)*.96)+d*4;
    }
    case 5:return -9+smooth((x+375+(a-.5)*30)/15)*(12+8*b);
    case 6:return (a-.5)*9+b*3;
    case 7:return 3*floor(6*(a+b*.28))-5+d;
    case 8:return 3+25*abs(2*a-1)+b*6+d*2;
    default:return 1+18*a-14*smooth((.17-abs(b-.5))*10)+3*sin(11*a)+d*4;
  }
}
export function surface(x,z){
  const a=noise(x*.022+359,z*.022+163),b=noise(x*.056-60,z*.056-79),
    d=noise(x*.146+51,z*.146+17),n=noise(x*.465+8,z*.465+17)-.5;
  const r=1-abs(2*d-1);
  const u=max(0,min(4,x/180+2)),i=floor(u),j=min(i+1,4),w=smooth((u-i-.37)*3.846);
  const v=smooth((z-65)/50);
  const h=(arr)=>relief(arr[i],x,z,a,b,d,n,r)*(1-w)+relief(arr[j],x,z,a,b,d,n,r)*w;
  let y=(v<1?h(north)*(1-v):0)+(v>0?h(south)*v:0)+n*.35;
  const id=biome(x,z),origin=regions[id];
  const dx=x-origin.x,dz=z-origin.z;
  // Landing clearings keep the terrain itself driveable, including at regional spawns.
  const landing=smooth((sqrt(dx*dx+dz*dz)-7)/22);
  y*=landing;
  if(id===0){
    // Twin shoulders flanking the approach road. A stepped, erosion-cut massif,
    // with a through-line at grade and clearings on either side of it.
    const lead=smooth((abs(x)-3)/10),along=smooth((abs(z+48)-51)/18);
    const approach=max(lead,along);
    y=y*approach+(1-approach)*n*.025;
    const lateral=abs(x+5*sin(z*.066));
    const front= -z-14.5+(d-.5)*3*(.5+.5*lead)+(b-.52)*6*lead+1.25*sin(x*.72);
    const depth=min(front,84+z+(a-.5)*9,43-lateral+(b-.5)*14);
    const face=smooth(depth/9);
    const teeth=1-abs(2*noise(x*.082+11,z*.032+61)-1);
    const ridge=10+17*a+11*teeth+6*d+2.5*n+4*r;
    const rock=face*(ridge*(.53+.47*smooth((depth-6)/22))+min(0,depth));
    if(depth>0)y=max(y,rock+(n*.14*lead));
    y+=max(0,11-abs(abs(x)-24)*.72-abs(z+11)*.42)*(.24+b)*smooth((abs(x)-5)/13);
  }
  // Keep the roof above the landing-level regional chambers, except the coast.
  if(id!==0&&id!==5){
    const t=1-smooth((sqrt(dx*dx+(dz+47)**2)-18)/15);
    y=max(y,t*(9+b*7+d*3));
  }
  return y;
}

export function material(x,y,z,top=surface(x,z),id=biome(x,z)){
  const depth=top-y;
  const layer=y+.16*x-1.7*sin(.13*z+.09*x)-.8*sin(.36*z);
  if(depth>4 && noise(x*.092+y*.138+11,z*.094-y*.16)>.765 && abs(sin(layer*.77))<.64) return 9;
  if(id===2 && depth<12) return depth<2?7:8;
  if(id===4) return depth<1?3:6;
  if(id===5&&top<1&&depth<4) return 1;
  if(id===1||id===9) return depth<1.4?1:depth<22?4:6;
  if(depth<.9&&top<9) return id===7?3:0;
  if(depth<2.4&&top<9) return sin(layer*.9)<0?2:3;
  if(depth<4.5&&top<9) return 4;
  if(depth>38) return 6;
  if(id===8&&depth>12) return 9;
  return sin(layer*.39)+cos(layer*.68)*.34>(id===0?.6:.1)?6:5;
}

const caveBins=new Map();
const key2=(i,k)=>i*65536+k;
function addCave(x,y,z,rx,ry,rz,id,deep=false) {
  const lake={x:x+.48*rx,y:y+.05,z,r:min(rx,rz)*.385};
  const c={x,y,z,rx,ry,rz,lake,biome:id,deep};
  caves.push(c);
  const extentX=rx*1.22, extentZ=rz*1.22;
  for(let i=floor((x-extentX)/12);i<=floor((x+extentX)/12);i++)
    for(let k=floor((z-extentZ)/12);k<=floor((z+extentZ)/12);k++){
      const key=key2(i,k);
      if(!caveBins.has(key))caveBins.set(key,[]);
      caveBins.get(key).push(c);
    }
}
const passages=[];
function tube(a,b,r){passages.push({a,b,r})}
export function seedWorld(s=721){
  seed=(s|0) || 721; caves.length=0;caveBins.clear(); passages.length=0;
  for(let i=0;i<10;i++){
    const {x,z}=regions[i];
    if(i===0) addCave(0,0,-48,22,15,19,0);
    else addCave(x,-6-floor(hash(131,i)*6)-(i===5?9:0),z-47,15+hash(91,i)*5,
      10+4*hash(i,177),16+4*hash(i,45),i);
  }
  for(let i=0;i<10;i++){
    const c=caves[i], {x,y,z,rx,rz}=c;
    const x1=x-47+hash(i,969)*16,z1=z+27+hash(i,872)*20,y1=y-15-7*hash(572,i);
    addCave(x1,y1,z1,10+hash(28,i)*7,8+hash(i,221)*6,11+hash(22,i)*8,i,true);
    const x2=x+37+hash(i,1731)*26,z2=z+52+hash(i,763)*20,y2=y-38-8*hash(722,i);
    addCave(x2,y2,z2,17+hash(292,i)*7,12+hash(i,222)*6,19+hash(223,i)*8,i,true);
    const left=[x-rx*.6,y+2.7,z+rz*.15],fork=[x-rx*1.5,y-1,z+rz*.64];
    tube(left,fork,3.6); tube(fork,[x1,y1+3,z1],2.7);
    const shaft=[x+rx*1.18,y+2.5,z+rz*.61],bottom=[shaft[0],y2+5,shaft[2]];
    tube([x+rx*.7,y+2.5,z+rz*.37],shaft,3); tube(shaft,bottom,3.5); tube(bottom,[x2,y2+5,z2],3.1);
    tube([x2,y2+3,z2],[x1,y1+2,z1],1.7+hash(i,166));
    if(i===3||i===7||i===5)tube([x,y+2,z+rz*.6],[x-6,5,z+46],3.1);
  }
  tubeBins.clear();
  for(const p of passages){
    const {a,b,r}=p,dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    Object.assign(p,{dx,dy,dz,inv:1/(dx*dx+dy*dy+dz*dz)});
    for(let i=floor((min(a[0],b[0])-r-2)/12);i<=floor((max(a[0],b[0])+r+2)/12);i++)
      for(let k=floor((min(a[2],b[2])-r-2)/12);k<=floor((max(a[2],b[2])+r+2)/12);k++){
        const key=key2(i,k);
        if(!tubeBins.has(key))tubeBins.set(key,[]);
        tubeBins.get(key).push(p);
      }
  }
}
const tubeBins=new Map();
seedWorld();

export function column(x,z){
  const key=key2(floor(x/12),floor(z/12));
  const features=[];
  const top=surface(x,z);
  let bottom=top;
  const chambers=caveBins.get(key);
  if(chambers)for(const c of chambers){
    const dx=(x-c.x)/c.rx, dz=(z-c.z)/c.rz;
    const edge=dx*dx+dz*dz;
    if(edge>1.4)continue;
    const rough=(noise(x*.221,z*.221)-.5)*1.1+(noise(x*.476,z*.476)-.5)*.4;
    const q=1-edge+rough*.19;
    if(q<-.24)continue;
    const shore=((x-c.lake.x)**2+(z-c.lake.z)**2)/(c.lake.r**2);
    const bowl=smooth((1.15-shore)*1.25);
    const ridge=smooth((abs(dx)-.23)*4);
    const sx=(dx-.66)*c.rx,sz=(dz+.46)*c.rz,tx=-.16*c.rx,tz=.26*c.rz;
    const t=clamp((sx*tx+sz*tz)/(tx*tx+tz*tz));
    const bed=smooth(1-(sx-t*tx)**2-(sz-t*tz)**2);
    let low=c.y+rough*ridge*.51*(1-bed)-bowl*3-bed*.55;
    // Roof profiles are keyed to the host rock. An old mine keeps its stepped
    // heading, lava tubes are low, and glacial crevices taper into steep fins.
    let cap=c.ry*sqrt(max(0,q))+rough;
    if(c.biome===7)cap=min(cap,6+floor((x-c.x+28)/8)*.7);
    if(c.biome===4)cap*=.75+.12*sin(x*.53+z*.2);
    if(c.biome===2)cap*=.86+.19*abs(sin(x*.71-z*.29));
    if(c.biome===1||c.biome===9)cap=floor(cap*1.5)*.66+rough*.28;
    const high=c.y+cap;
    // An erosion pillar braces the ceiling at each chamber’s western end.
    const pier=min(1,((dx+.51)**2+(dz+.33)**2)*52);
    const wall=min(q*min(c.rx,c.rz)*.5,(pier-.24)*4);
    bottom=min(bottom,low);
    // An eroded span bridges the western gallery. Both the ramped crown and
    // the space below it occupy normal voxels, so either can be excavated.
    const ax=1.58+rough*.32-abs(x-c.x+c.rx*.59+sin(dz*5)*.72);
    const crown=c.y+min(c.ry*.46,5.2)*(1-smooth((abs(dz)-.18)/.51))+rough*.3;
    const span=ax>-.8&&c.rx>12&&abs(dz)<.7&&c.biome!==7?
      {side:ax,top:crown,bottom:crown-1.23-rough*.36}:null;
    features.push({low,high,wall,span});
  }
  const tubes=tubeBins.get(key);
  if(tubes)for(const p of tubes)bottom=min(bottom,p.a[1]-p.r-1,p.b[1]-p.r-1);
  const crag=top>1.5?clamp((top-1.5)*.5)*clamp(
    max(abs(top-surface(x+.5,z)),abs(top-surface(x,z+.5)))-.25):0;
  return {x,z,top,bottom,features,tubes,crag};
}
export function rock(col,y){
  let s=col.top-y;
  if(col.crag>0&&abs(s)<3){
    const slab=noise(col.x*.55+y*.13,col.z*.64+y*.77);
    const edge=noise(col.z*1.3-y*1.03,col.x*.9+y*.7);
    s+=col.crag*((slab-.5)*2.3+(edge-.5)*.94);
  }
  if(s< -1 || y<col.bottom-1)return s;
  let ledge=-Infinity;
  for(const f of col.features){
    s=min(s,max(f.low-y,y-f.high,-f.wall));
    if(f.span)ledge=max(ledge,min(f.span.side,f.span.top-y,y-f.span.bottom));
  }
  if(col.tubes)for(const p of col.tubes){
    const dx=col.x-p.a[0],dy=y-p.a[1],dz=col.z-p.a[2];
    const t=clamp((dx*p.dx+dy*p.dy+dz*p.dz)*p.inv);
    const d=(dx-t*p.dx)**2+(dy-t*p.dy)**2+(dz-t*p.dz)**2;
    if(d<(p.r+1)**2)s=min(s,sqrt(d)-p.r);
  }
  return max(s,min(ledge,col.top-y));
}
