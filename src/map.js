import {surface,biome,BIOMES,caves,column} from './field.js';

// Orthographic survey. Samples only visited ground, brushes and registered discoveries.
// Rendering to a 2D canvas avoids a second GPU context and reuses saved survey coordinates.
export function showMap(container,sim) {
  const {s,world,u,r}=sim;
  const {abs,min,max,sin,cos,hypot,PI}=Math;
  const log=s.survey.slice();log.push([u.x,u.y,u.z,sim.depth||0]);
  const cuts=world.serialize().filter(p=>!p[4]&&world.density(p[0],p[1],p[2])<0);
  const shell=document.createElement('div');
  shell.innerHTML=`
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:0 0 10px">
      <button data-map="orbit" class="active">Orbit</button><button data-map="pan">Pan</button>
      <button data-map="plan">Top view</button><button data-map="home">Center</button>
      <button data-map="surface" class="active">Surface</button>
      <div style="flex:auto"></div><button data-map="out" aria-label="Zoom out">−</button><button data-map="in" aria-label="Zoom in">+</button>
    </div>
    <canvas id="map3d" aria-label="Explored terrain and tunnel survey" style="display:block;height:clamp(225px,40vh,450px)"></canvas>
    <label style="display:flex;align-items:center;margin:12px 0;gap:14px"><span class="lab">Elevation cut</span>
      <input type="range" style="min-width:50px;flex:1;accent-color:var(--y)" aria-label="Hide terrain above this elevation" step="0.5"><output style="min-width:57px;text-align:right"></output>
    </label>
    <div style="display:flex;gap:8px 16px;flex-wrap:wrap;font-size:13px">
      <span style="color:#ffbf44">● Rig</span><span style="color:#edf8fd">━ Route</span>
      <span style="color:#f48242">━ Bore</span><span style="color:#6fdce7">◌ Chamber</span>
      <span style="color:#d8abff">◆ Resource</span><span style="color:#9ee4a2">■ Build</span>
    </div>
    <p style="color:var(--mut);font-size:13px;margin:8px 0 0">Drag to orbit, shift-drag to pan and scroll to zoom. Select a marker for details.</p>`;
  container.append(shell);
  const canvas=shell.querySelector('canvas'),ctx=canvas.getContext('2d');
  const slider=shell.querySelector('input'),out=shell.querySelector('output');
  const action=id=>shell.querySelector('[data-map="'+id+'"]');
  const markers=[],routes=[],land=[],chambers=[],water=[];
  const marker=(point,name,color,style='circle')=>markers.push({point,name,color,style});
  const revealed=new Map(),step=log.length>1500?4:2;
  let low=u.y-4,high=u.y+4;
  let last;
  for(const p of log){
    const [x,y,z,d]=p;
    low=min(low,y-4);high=max(high,y+3);
    if(last&&hypot(x-last[0],y-last[1],z-last[2])<12)routes.push([last,p]);
    last=p;
    if(d>4)continue;
    const range=s.up.includes('radar')?24:16;
    for(let i=Math.floor((x-range)/step);i<=(x+range)/step;i++)
      for(let k=Math.floor((z-range)/step);k<=(z+range)/step;k++){
        const a=i*step,b=k*step,id=i*65536+k;
        if(revealed.has(id)||(a-x)**2+(b-z)**2>range*range)continue;
        const h=surface(a,b);
        high=max(high,h);low=min(low,h);
        revealed.set(id,[a,h,b]);
      }
  }
  for(const [id,p] of revealed){
    const b=revealed.get(id+1),c=revealed.get(id+65537),d=revealed.get(id+65536);
    if(b&&c&&d)land.push([p,b,c,d]);
  }
  for(const i of s.found){
    const c=caves[i];if(!c)continue;
    const rings=[],across=new Map();
    let shore;
    for(let t=0;t<=48;t++){
      const point=[c.lake.x+cos(PI*t/24)*c.lake.r,c.lake.y,c.lake.z+sin(PI*t/24)*c.lake.r];
      if(shore)water.push([shore,point]);
      shore=point;
    }
    for(let j=-6;j<=6;j++){
      const x=c.x+c.rx*j/7;
      let prev;
      for(let k=-14;k<=14;k++){
        const z=c.z+c.rz*k/14;
        const f=column(x,z).features.find(a=>a.wall>0&&abs(a.low-c.y)<5&&a.high>a.low);
        if(f){
          const floor=[x,f.low,z],ceiling=[x,f.high,z];
          if(prev)rings.push([prev[0],floor],[prev[1],ceiling]);
          else rings.push([floor,ceiling]);
          const adjacent=across.get(k);
          if(adjacent&&k%2===0)rings.push([adjacent[0],floor],[adjacent[1],ceiling]);
          across.set(k,[floor,ceiling]);
          prev=[floor,ceiling];
        }else{across.delete(k);if(prev){rings.push(prev);prev=null}}
      }
    }
    low=min(low,c.y-4);high=max(high,c.y+c.ry+1);
    chambers.push(...rings);
    marker([c.x,c.y+1,c.z],'Chamber '+(i+1),'#6fdce7');
  }
  let lastEntry;
  for(const p of cuts){
    low=min(low,p[1]-p[3]);high=max(high,p[1]+p[3]);
    if(abs(surface(p[0],p[2])-p[1])<p[3]&&(!lastEntry||hypot(p[0]-lastEntry[0],p[2]-lastEntry[2])>8)){
      marker(p,'Tunnel mouth','#f48242');lastEntry=p;
    }
  }
  for(const o of s.structures)marker([o.x,o.y,o.z],o.id==='flag'?'Survey marker':o.id,'#9ee4a2','box');
  for(const d of s.known)if(!s.collected.includes(d.id))marker(d.pos,d.name,'#d8abff','gem');
  marker([r.x,r.y,r.z],'Rig','#ffbf44','arrow');
  if(sim.walking)marker([u.x,u.y,u.z],'You','#ffffff','circle');
  slider.min=Math.floor(low)-1;slider.max=Math.ceil(high)+1;slider.value=slider.max;
  let az=.52,el=.79,dx=0,dy=0,zoom=1,pan=false,terrain=true,selection=null;
  let w,h,scale,visible=[];
  const clamp=(v,a,b)=>min(b,max(a,v));
  function draw(){
    const dpi=min(devicePixelRatio||1,2);
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    canvas.width=w*dpi;canvas.height=h*dpi;ctx.scale(dpi,dpi);
    const slice=+slider.value;
    out.textContent=slice===+slider.max?'All':slice+' m';
    const ca=cos(az),sa=sin(az),ce=cos(el),se=sin(el);
    scale=min(w,h)*zoom/(s.found.length?54:40);
    const project=([x,y,z])=>{
      const a=x-u.x,b=y-u.y,c=z-u.z;
      return [w*.5+dx+scale*(a*ca-c*sa),h*.54+dy+scale*(se*(c*ca+a*sa)-ce*b)];
    };
    const path=(a,b)=>{ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1])};
    const lines=(points,color,width=1)=>{
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
      for(let [a,b] of points){
        if(a[1]>slice&&b[1]>slice)continue;
        if(a[1]>slice||b[1]>slice){
          if(a[1]>slice)[a,b]=[b,a];
          const f=(slice-a[1])/(b[1]-a[1]);
          b=[a[0]+(b[0]-a[0])*f,slice,a[2]+(b[2]-a[2])*f];
        }
        path(project(a),project(b));
      }
      ctx.stroke();
    };
    const grid=[],inc=scale>9?2:scale>3?5:scale>.9?10:50;
    const radius=inc*75;
    for(let i=-75;i<=75;i++){
      const a=u.x+inc*i,b=u.z+inc*i;
      grid.push([[a,u.y,u.z-radius],[a,u.y,u.z+radius]],[[u.x-radius,u.y,b],[u.x+radius,u.y,b]]);
    }
    lines(grid,'#a4c7db12');
    if(terrain){
      ctx.lineWidth=.7;
      for(const quad of land){
        const heights=quad.map(p=>p[1]),diff=max(...heights)-min(...heights);
        if(min(...heights)>slice)continue;
        ctx.beginPath();
        for(const [x,y,z] of quad)ctx.lineTo(...project([x,min(slice,y),z]));
        ctx.closePath();
        ctx.fillStyle=diff>1?'#759aa539':'#4683733d';ctx.fill();
        ctx.strokeStyle=max(...heights)>slice?'#fff4be88':'#99bfb34e';ctx.stroke();
      }
    }
    lines(chambers,'#60d8e96e',1.1);
    lines(water,'#40aef5',2);
    ctx.fillStyle='#f4824280';
    for(const p of cuts){
      if(p[1]-p[3]>slice||p[5]>slice)continue;
      const q=min(p[1],slice),radius=Math.sqrt(max(.01,p[3]**2-(p[1]-q)**2));
      const [a,b]=project([p[0],q,p[2]]);
      ctx.beginPath();ctx.arc(a,b,max(1,radius*scale*.88),0,PI*2);ctx.fill();
    }
    lines(routes,'#101a1fcc',4);lines(routes,'#f0f4ee',1.8);
    visible=[];
    for(const m of markers){
      if(m.point[1]>slice)continue;
      const [x,y]=project(m.point);visible.push({x,y,m});
      ctx.save();ctx.translate(x,y);ctx.fillStyle=m.color;ctx.strokeStyle='#09141a';ctx.lineWidth=2;
      ctx.beginPath();
      if(m.style==='arrow'){
        ctx.rotate(az-sim.yaw);
        ctx.moveTo(0,-11);ctx.lineTo(8,8);ctx.lineTo(0,5);ctx.lineTo(-8,8);ctx.closePath();
      }else if(m.style==='circle')ctx.arc(0,0,5,0,PI*2);
      else{if(m.style==='gem')ctx.rotate(PI/4);ctx.rect(-5,-5,10,10)}
      ctx.fill();ctx.stroke();ctx.restore();
    }
    ctx.fillStyle='#0c171de3';ctx.fillRect(8,7,min(295,w-55),44);
    ctx.fillStyle='#e6eff1';ctx.font='14px Barlow, sans-serif';
    ctx.fillText(selection?.name||BIOMES[biome(u.x,u.z)],17,25);
    const [x,y,z]=selection?.point||[u.x,u.y,u.z];
    ctx.font='11px monospace';ctx.fillStyle='#acc3cd';
    ctx.fillText('X '+Math.round(x)+'   Y '+Math.round(y)+'   Z '+Math.round(z)+'   '+Math.max(0,Math.round(surface(x,z)-y))+' m deep',17,42);
    ctx.save();ctx.translate(w-29,31);ctx.rotate(az);
    ctx.fillStyle='#ffbf44';ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(-5,6);ctx.lineTo(5,6);ctx.fill();
    ctx.textAlign='center';ctx.fillText('N',0,-15);ctx.restore();
    const length=[1,2,5,10,20,50,100,200].find(l=>l*scale>=40)||200;
    ctx.fillStyle='#d3e0e7';ctx.fillRect(16,h-15,length*scale,2);ctx.fillText(length+' m',16,h-21);
  }
  const resize=new ResizeObserver(()=>{if(!canvas.isConnected)resize.disconnect();else draw()});
  resize.observe(canvas);
  slider.oninput=draw;
  let drag;
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,pan:pan||e.shiftKey||e.button!==0,az,el,dx,dy};
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    if(drag.pan){dx=drag.dx+x;dy=drag.dy+y}
    else{az=drag.az+x*.009;el=clamp(drag.el+y*.008,-1.45,PI/2)}
    draw();
  };
  canvas.onpointerup=e=>{
    if(drag&&hypot(e.clientX-drag.x,e.clientY-drag.y)<4){
      selection=visible.slice().reverse().find(a=>hypot(e.offsetX-a.x,e.offsetY-a.y)<11)?.m;
      draw();
    }
    drag=null;
  };
  canvas.onpointercancel=()=>{drag=null};
  const zoomBy=k=>{const next=clamp(zoom*k,.036,6);dx*=next/zoom;dy*=next/zoom;zoom=next;draw()};
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0015))},{passive:false});
  for(const b of shell.querySelectorAll('button'))b.onclick=()=>{
    const a=b.dataset.map;
    if(a==='in'||a==='out')return zoomBy(a==='in'?1.34:1/1.34);
    if(a==='surface')terrain=!terrain;
    if(a==='pan'||a==='orbit')pan=a==='pan';
    if(a==='plan'){az=0;el=PI/2}
    if(a==='home'){az=.52;el=.79;dx=dy=0;zoom=1;slider.value=slider.max;selection=null;terrain=true}
    action('surface').classList.toggle('active',terrain);
    action('pan').classList.toggle('active',pan);action('orbit').classList.toggle('active',!pan);
    draw();
  };
  draw();
}
