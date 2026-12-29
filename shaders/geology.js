// A seamless, seed-independent rock transfer texture. Computed once off the render thread.
// Green carries roughness as well as the luma of the stone. RGB normal is tangent-space.
export function weatheredRock(size=512) {
  const {abs,min,max,imul,floor,sqrt}=Math;
  const N=size*size,mask=size-1;
  const lum=new Uint8Array(N*4),norm=new Uint8Array(N*4);
  const elev=new Float32Array(N);
  function rand(x,y,w){
    let n=imul(x&(w-1),1597334677)^imul(y&(w-1),3812015801)^3124;
    n=imul(n^(n>>>16),2246822507);
    n=imul(n^(n>>>13),3266489909);
    return ((n^(n>>>16))>>>0)/4294967296;
  }
  function noise(x,y,w){
    x*=w;y*=w;
    const i=floor(x),j=floor(y),u=x-i,v=y-j;
    return (1-v)*(rand(i,j,w)*(1-u)+u*rand(i+1,j,w))+
      v*(rand(i,j+1,w)*(1-u)+u*rand(i+1,j+1,w));
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const p=i+j*size,u=i/size,v=j/size;
    const coarse=noise(u,v,8),mineral=noise(u,v,32),rock=noise(u,v,64);
    const chip=noise(u,v,128),grit=noise(u,v,256),grain=rand(i,j,size);
    const x=u*8+coarse*.44+rock*.17+chip*.04;
    const y=v*8+mineral*.27+grit*.06;
    const cx=floor(x),cy=floor(y);
    let first=4,second=4;
    for(let b=cy-1;b<=cy+1;b++)for(let a=cx-1;a<=cx+1;a++){
      const dx=a+rand(a,b,8)-x,dy=b+rand(a+1,b+3,8)-y;
      const d=dx*dx+dy*dy;
      if(d<first){second=first;first=d}else if(d<second)second=d;
    }
    const joint=max(0,1-(second-first)*19)*coarse;
    const flake=max(0,(abs(rock+chip*.3-.65)-.34)*2.9);
    const vein=max(0,1-abs(noise(u+v,v,16)+chip*.18-.6)*26)*mineral;
    const pit=max(0,chip+grit*.78-1.18);
    const gritHeight=(chip-.5)*.62+(grit-.5)*.46+(grain-.5)*.24;
    elev[p]=coarse*2.2+mineral*1.68+rock*.91+gritHeight+flake*1.1-joint*2.2-pit*.63;
    const value=min(252,max(40,201+gritHeight*112+(coarse-.5)*41+(mineral-.5)*29+
      (rock-.5)*36+vein*53+flake*42-pit*82-joint*145));
    lum[p*4]=value;lum[p*4+1]=value;lum[p*4+2]=min(255,value+(coarse-.5)*7);lum[p*4+3]=255;
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const p=(i+j*size)*4;
    const x=elev[((i-1)&mask)+j*size]-elev[((i+1)&mask)+j*size];
    const y=elev[i+((j-1)&mask)*size]-elev[i+((j+1)&mask)*size];
    const f=127/sqrt(1+x*x+y*y);
    norm[p]=128+x*f;norm[p+1]=128+y*f;norm[p+2]=128+f;norm[p+3]=255;
  }
  return {lum,norm,size};
}
