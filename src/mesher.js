import {biome,column,rock,noise,material,surface,clamp} from './field.js';
import {H,N,Y0,start,sculpt} from './volume.js';

const {max,min,abs,sqrt,sin,floor,ceil}=Math;
const stoneColors=[
  0xa58969,0xdda970,0xa7664c,0x928375,0xc57243,0x9a9184,
  0x766e68,0xc8dae3,0x7cbad1,0xd7a154
];
const meadowColors=[0x747547,0xe7ae6c,0xe3f3fc,0x647139,0x69605d,0x9caa66,0xa2a752,0xab845d,0x578386,0xb36140];
const linear=c=>[16,8,0].map(s=>Math.pow(((c>>s)&255)/255,2.2));
const stone=stoneColors.map(linear),meadow=meadowColors.map(linear);
const volcan=linear(0x534d4b),snow=linear(0xe0e7ed),iron=linear(0x9a5434);
function tint(x,y,z,ny,top){
  const region=biome(x,z),depth=top-y;
  let id=material(x,y,z,top,region),color=stone[id];
  const bands=sin(3.1*y+x*.55+z*.13+.67*sin(z*.88)+noise(x*.9,z*.8+y*.6)*1.14),natural=depth<1.05;
  const n=noise(x*.28+y*.18,z*.28),d=noise(x*1.07,z*1.07-y*.54);
  let shade=.66+n*.42+d*.27;
  if(natural&&ny>.68){
    const meadowLine=region===0?clamp((abs(x)-3.25)*.40+(n-.59)*2+clamp((abs(z+18)-35)*.6)):1;
    if(region===2||y>35+n*7)color=snow;
    else if(region===0&&y>9+n*8)color=stone[5];
    else if(meadowLine>.3)color=meadow[region];
    else color=stone[0];
    if(region===0&&abs(z+21)<40){
      const track=abs(abs(x)-.99);
      shade*=1-.32*clamp(1.7-track*4.7)*(.62+d*.84);
    }
  } else {
    if(region===0&&natural&&ny<.68)color=stone[5];
    else if(region===0&&depth<4.5)color=stone[3];
    else if(region===4)color=volcan;
    else if((region===1||region===9)&&bands<-.44)color=iron;
    else if(natural&&ny<.68&&id===0)color=region===0?stone[5]:stone[3];
    shade*=.90+.07*bands+.06*sin(y*12+.9*x+n*6);
    if(bands<-.95)shade*=.87;
    if(ny<0)shade*=.88;
  }
  return [color[0]*shade,color[1]*shade,color[2]*shade];
}

const cellEdges=[];
for(let a=0;a<8;a++)for(let d=0;d<3;d++)if(!(a&(1<<d)))cellEdges.push([a,a+(1<<d),d]);
const cubeEdges=Array.from({length:256},(_,mask)=>cellEdges.filter(([a,b])=>((mask>>a)^(mask>>b))&1));

// Surface nets. Overlapping 1-cell halos make adjacent chunks share exactly the same dual vertices.
// Faces belong to the lattice edge at their centre so each face is emitted just once.
export function meshTile(i,k,ops=[],level=0){
  const x0=start(i)-H,z0=start(k)-H,W=N+2;
  let hi=-Infinity,lo=Infinity;
  const cols=[];
  for(let iz=0;iz<W;iz++)for(let ix=0;ix<W;ix++){
    const c=column(x0+ix*H,z0+iz*H);
    cols.push(c);hi=max(hi,c.top);lo=min(lo,c.bottom);
  }
  for(const op of ops){hi=max(hi,op[1]+op[3]);lo=min(lo,op[1]-op[3])}
  // The active band follows a deep shaft without allocating its entire overburden.
  hi=min(hi,level+86);lo=max(lo,level-38);
  const y0=floor((lo-Y0)/H)*H+Y0-2*H,L=ceil((hi-y0)/H)+3;
  if(L<3)return null;
  const plane=W*L,total=plane*W,field=new Float32Array(total),cell=new Uint32Array(total);
  const stride=[1,W,plane],voxel=[0,1,W,W+1,plane,plane+1,plane+W,plane+W+1];
  for(let iz=0;iz<W;iz++)for(let ix=0;ix<W;ix++){
    const c=cols[iz*W+ix],idx=iz*plane+ix;
    for(let iy=0;iy<L;iy++)field[idx+iy*W]=rock(c,y0+iy*H);
  }
  // Apply only the small support of each brush, chronologically.
  for(const op of ops){
    const r=op[3]+2*H,xa=max(0,ceil((op[0]-x0-r)/H)),xb=min(W-1,floor((op[0]-x0+r)/H)),
      ya=max(0,ceil((op[1]-y0-r)/H)),yb=min(L-1,floor((op[1]-y0+r)/H)),
      za=max(0,ceil((op[2]-z0-r)/H)),zb=min(W-1,floor((op[2]-z0+r)/H));
    for(let iz=za;iz<=zb;iz++)for(let iy=ya;iy<=yb;iy++)for(let ix=xa;ix<=xb;ix++){
      const idx=iz*plane+iy*W+ix;
      field[idx]=sculpt(field[idx],x0+ix*H,y0+iy*H,z0+iz*H,op);
    }
  }
  const borders=[],pos=[],nrm=[],rgb=[],faces=[],v=new Float32Array(8);
  for(let iz=0;iz<W-1;iz++)for(let iy=0;iy<L-1;iy++)for(let ix=0;ix<W-1;ix++){
    const p=iz*plane+iy*W+ix;
    let mask=0;
    for(let a=0;a<8;a++)if(field[p+voxel[a]]>0)mask|=1<<a;
    if(mask===0||mask===255)continue;
    for(let a=0;a<8;a++)v[a]=field[p+voxel[a]];
    const cut=cubeEdges[mask];
    let cx=0,cy=0,cz=0;
    for(const [a,b,d] of cut){
      const t=v[a]/(v[a]-v[b]);
      cx+=d===0?t:a&1;cy+=d===1?t:(a>>1)&1;cz+=d===2?t:(a>>2)&1;
    }
    const x=x0+(ix+cx/cut.length)*H,y=y0+(iy+cy/cut.length)*H,z=z0+(iz+cz/cut.length)*H;
    const nx=v[0]+v[2]+v[4]+v[6]-v[1]-v[3]-v[5]-v[7],
      ny=v[0]+v[1]+v[4]+v[5]-v[2]-v[3]-v[6]-v[7],
      nz=v[0]+v[1]+v[2]+v[3]-v[4]-v[5]-v[6]-v[7];
    const length=sqrt(nx*nx+ny*ny+nz*nz)||1;
    const a=pos.length/3;
    if(ix===0||ix===N||iz===0||iz===N){
      const gx=x0+(ix+.5)*H,gz=z0+(iz+.5)*H;
      const i0=start(i)-.25+2*floor(ix/4),k0=start(k)-.25+2*floor(iz/4);
      const u=(gx-i0)*.5,w=(gz-k0)*.5;
      const loft=(1-u-w)*surface(i0,k0)+u*surface(i0+2,k0)+w*surface(i0,k0+2)-.055;
      if(y>loft-10){
        const west=ix===0,east=ix===N,north=iz===0,south=iz===N;
        const mask=west|(east<<1)|(north<<2)|(south<<3)|((west&&north)<<4)|
          ((east&&north)<<5)|((west&&south)<<6)|((east&&south)<<7);
        borders[a]=[mask,x,y,z,gx,loft,gz];
      }
    }
    cell[p]=a+1;pos.push(x,y,z);nrm.push(nx/length,ny/length,nz/length);
    const top=cols[iz*W+ix].top;
    rgb.push(...tint(x,y,z,ny/length,top));
    if(!ix||!iz||!iy)continue;
    for(let d=0;d<3;d++){
      if(((mask&1)^((mask>>(1<<d))&1))===0)continue;
      const u=stride[(d+1)%3],w=stride[(d+2)%3];
      const b=cell[p-u]-1,c=cell[p-u-w]-1,e=cell[p-w]-1;
      if(b<0||c<0||e<0)continue;
      if(mask&1)faces.push(a,b,c,a,c,e);
      else faces.push(a,e,c,a,c,b);
    }
  }
  if(!faces.length)return null;
  // Split vertices only at a change of projection. Rock faces get undistorted wall UVs
  // without triplanar shader cost. The three projections use a common world scale.
  const projection=new Int32Array(pos.length);
  const seams=[],position=[],normal=[],color=[],uv=[],index=new Uint32Array(faces.length);
  for(let j=0;j<faces.length;j+=3){
    const a=faces[j]*3,b=faces[j+1]*3,c=faces[j+2]*3;
    const nx=abs(nrm[a]+nrm[b]+nrm[c]),ny=abs(nrm[a+1]+nrm[b+1]+nrm[c+1]),nz=abs(nrm[a+2]+nrm[b+2]+nrm[c+2]);
    const dir=ny>=nx&&ny>=nz?1:nx>=nz?0:2;
    for(let m=j;m<j+3;m++){
      const v=faces[m]*3,key=v+dir;
      if(!projection[key]){
        projection[key]=1+position.length/3;
        if(borders[v/3])seams.push(position.length,...borders[v/3]);
        position.push(pos[v],pos[v+1],pos[v+2]);normal.push(nrm[v],nrm[v+1],nrm[v+2]);
        color.push(rgb[v],rgb[v+1],rgb[v+2]);
        uv.push(pos[v+(dir===0?2:0)]*.31,pos[v+(dir===1?2:1)]*.31);
      }
      index[m]=projection[key]-1;
    }
  }
  return {...pack(position,normal,color,uv,index),seams:new Float32Array(seams)};
}
function pack(position,normal,color,uv,index){
  return {position:new Float32Array(position),normal:new Float32Array(normal),
    color:new Float32Array(color),uv:new Float32Array(uv),
    index:position.length<65536*3?new Uint16Array(index):new Uint32Array(index)};
}

// Lower-frequency surface between the volumetric tiles and the skyline.
// Each tile's base indices are contiguous to allow moving holes without rebuilding the grid.
export function farSurface(cx,cz,radius){
  const steps=6,stride=SIZE_METRES/steps,dim=(2*radius+1)*steps+1;
  const position=[],normal=[],color=[],uv=[],index=[],patches=[];
  const originX=start(cx-radius)-.25,originZ=start(cz-radius)-.25;
  for(let z=0;z<dim;z++)for(let x=0;x<dim;x++){
    const px=originX+x*stride,pz=originZ+z*stride;
    position.push(px,surface(px,pz)-.055,pz);uv.push(px*.31,pz*.31);
  }
  for(let z=0;z<dim;z++)for(let x=0;x<dim;x++){
    const id=x+z*dim,v=id*3;
    const nx=position[max(0,id-1)*3+1]-position[min(dim*dim-1,id+1)*3+1],
      nz=position[max(0,id-dim)*3+1]-position[min(dim*dim-1,id+dim)*3+1],ny=2*stride;
    const inv=1/sqrt(nx*nx+ny*ny+nz*nz);
    normal.push(nx*inv,ny*inv,nz*inv);
    color.push(...tint(position[v],position[v+1],position[v+2],ny*inv,position[v+1]));
  }
  for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++){
    if(dx*dx+dz*dz>(radius+.75)**2)continue;
    const off=index.length;
    const j=((dz+radius)*dim+dx+radius)*steps;
    for(let z=0;z<steps;z++)for(let x=0;x<steps;x++){
      const a=j+z*dim+x;
      index.push(a,a+dim,a+1,a+1,a+dim,a+dim+1);
    }
    patches.push([cx+dx,cz+dz,off,index.length-off]);
  }
  return {data:pack(position,normal,color,uv,index),patches};
}
const SIZE_METRES=N*H;
