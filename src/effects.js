// Disposable instance pools and an original, locally synthesized machinery mix.
import * as T from 'three';

const clamp=x=>Math.max(0,Math.min(1,x));
const random=(lo,hi)=>lo+(hi-lo)*Math.random();
const pigments=[0x9f7550,0xeab675,0xb26a41,0x898582,0xce8955,0xb0a998,0x6c717c,0x9cb7ba,0xb2e7f6,0xc0894b];
const up=new T.Vector3(0,1,0);

function cloudTexture() {
 const width=96,data=new Uint8Array(width*width*4);
 for(let j=0;j<width;j++)for(let i=0;i<width;i++){
  let x=i/48-1,y=j/48-1,k=(j*width+i)*4;
  const wisps=.91+.09*Math.sin(11*x+4*Math.cos(9*y))+.07*Math.cos(16*y+x*8)+random(-.08,.08);
  const alpha=clamp((1-Math.hypot(x,y))*wisps);
  data[k]=data[k+1]=data[k+2]=255; data[k+3]=Math.round(255*alpha*alpha);
 }
 const tex=new T.DataTexture(data,width,width);tex.minFilter=tex.magFilter=T.LinearFilter;
 tex.needsUpdate=true;return tex;
}

// Reuse three instance buffers. Only live particles are submitted.
function particles(scene){
 const model=new T.Object3D(),color=new T.Color(),dir=new T.Vector3();
 function pool(capacity,geo,mat) {
  const mesh=new T.InstancedMesh(geo,mat,capacity);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;
  const list=Array.from({length:capacity},()=>({p:new T.Vector3(),v:new T.Vector3(),c:new T.Color(),life:0}));
  mesh.setColorAt(0,color);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  let slot=0;
  return {list,mesh,emit(p,v,c,lifetime,size,wet=false){
   const obj=list[slot];slot=(slot+1)%capacity;
   obj.p.copy(p);obj.v.copy(v);obj.c.copy(c);
   Object.assign(obj,{age:0,life:lifetime,size,wet,spin:random(-8,8),bounce:false});
  },dispose(){scene.remove(mesh);mesh.dispose();geo.dispose();mat.map?.dispose();mat.dispose()}};
 }
 const chips=pool(124,new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.84,flatShading:true}));
 const sparks=pool(64,new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
 const dust=pool(64,new T.PlaneGeometry(1,1),new T.MeshLambertMaterial({
  map:cloudTexture(),transparent:true,depthWrite:false,opacity:.49,emissive:0x14100d,side:T.FrontSide}));
 dust.mesh.renderOrder=2;sparks.mesh.renderOrder=3;
 const origin=new T.Vector3(),vel=new T.Vector3();
 let sim,trail=0;
 function impact(pos,material,wet,yaw){
  const ice=material===7||material===8,hard=material===6||material===9;
  const sx=Math.sin(yaw),sz=Math.cos(yaw);
  const n=wet?15:hard?17:11,roll=sim?.spin||0;
  for(let i=0;i<n;i++){
   const a=roll+random(0,Math.PI*2),dx=Math.cos(a),dy=Math.sin(a),r=random(.16,1.013),speed=random(1.4,6.8);
   const radial=random(1.5,4.9),side=dx*radial+dy*1.8;
   origin.set(pos.x+dx*sz*r,pos.y+dy*r,pos.z-dx*sx*r);
   vel.set(side*sz+speed*sx,dy*radial+random(.92,3.51),speed*sz-side*sx);
   color.setHex(pigments[material]??pigments[0]).multiplyScalar(random(.55,1.55));
   if(wet)color.multiplyScalar(.63);
   chips.emit(origin,vel,color,random(.34,.93),random(.025,hard?.163:.093),wet);
   if(i<5){
    vel.multiplyScalar(.39);vel.y=random(.25,1.73);
    if(wet)color.setHex(0x7aafbb);else color.lerp(new T.Color(0xcaccbd),.28);
    dust.emit(origin,vel,color,random(.48,1.21),random(1.2,2.68),wet);
   }
   if(hard&&!wet&&i<8){
    vel.set(sz*dx*5+sx*6,1.5+dy*6,sx*-dx*5+sz*7);
    color.setHex(i%2?0xff691a:0xffca60).multiplyScalar(2.3);
    sparks.emit(origin,vel,color,random(.083,.373),random(.065,.18));
   }else if(ice&&!wet&&i<3){
    sparks.emit(origin,vel,color.setHex(0xaadfff),.28,.032);
   }
  }
 }
 function update(s,dt,camera){
  sim=s;dt=Math.min(.082,dt);
  const speed=Math.abs(s.speed);
  if(!s.walking&&speed>2){
   trail+=speed*dt;
   if(trail>.46){
    trail%=.46;
    const dir=s.speed<0?-1:1;
    for(const side of [-1,1]){
     const p=s.local(side*1.02,.13,dir*1.94);
     const wet=s.water>.11;
     color.setHex(wet?0xa0c6ce:0xb29672);
     vel.set(random(-.53,.53),wet?1.3:.46,random(-.43,.43));
     dust.emit(p,vel,color,random(.24,.6),Math.min(1.3,speed*.105),wet);
    }
   }
  }
  for(const group of [chips,sparks,dust]){
   let count=0;
   for(const a of group.list) {
    if(a.age>=a.life||!a.life)continue;
    a.age+=dt;if(a.age>=a.life)continue;
    const f=a.age/a.life;
    if(group===dust){
     a.v.multiplyScalar(Math.exp(-1.04*dt));a.v.y+=dt*.31;
     model.quaternion.copy(camera.quaternion);
     model.rotateZ(a.spin*.43+f*.76);
     model.scale.setScalar(a.size*(.38+f)*clamp((1-f)*3.1));
    }else if(group===sparks){
     a.v.y-=dt*9;
     model.quaternion.setFromUnitVectors(up,dir.copy(a.v).normalize());
     model.scale.set(.014,a.size,.014).multiplyScalar(1-f*.74);
    }else{
     a.v.y-=dt*(a.wet?6:14.8);
     model.rotation.set(a.spin+f*5,f*a.spin,a.spin*2);
     model.scale.set(.71,1.15,.64).multiplyScalar(a.size*clamp((1-f)*4));
    }
    a.p.addScaledVector(a.v,dt);
    if(group===chips&&a.v.y<0&&!a.bounce&&s.world.density(a.p.x,a.p.y,a.p.z)>0){
     a.v.y*=-.33;a.v.x*=.58;a.v.z*=.58;a.bounce=true;a.life=Math.min(a.life,a.age+.24);
    }
    model.position.copy(a.p);model.updateMatrix();
    group.mesh.setMatrixAt(count,model.matrix);group.mesh.setColorAt(count++,a.c);
   }
   const m=group.mesh;
   m.visible=!!count;m.count=count;
   if(count)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
  }
 }
 return {impact,update,dispose(){for(const p of [dust,chips,sparks])p.dispose()}};
}

// Equal-power spatial sources share a single stereo cave response. Each voice
// follows its physical driver. At idle the rotary cutter and winch are silent.
function machinery(ctx) {
 const gain=(dest,value=0)=>{const g=ctx.createGain();g.gain.value=value;g.connect(dest);return g};
 const master=gain(ctx.destination),limiter=ctx.createDynamicsCompressor();
 limiter.threshold.value=-15;limiter.ratio.value=5;limiter.attack.value=.009;limiter.release.value=.27;
 const bus=gain(limiter,1),echo=ctx.createConvolver(),room=gain(echo),tone=ctx.createBiquadFilter();
 tone.type='lowpass';tone.frequency.value=16000;
 bus.connect(room);echo.connect(limiter);limiter.connect(tone);tone.connect(master);
 const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
 const src=noise.getChannelData(0);
 for(let i=0;i<src.length;i++)src[i]=random(-1,1);
 const ir=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*1.62),ctx.sampleRate);
 for(let ch=0;ch<2;ch++){
  const d=ir.getChannelData(ch);
  let prev=0;
  for(let i=0;i<d.length;i++){
   const t=i/d.length;
   prev=prev*.72+random(-.28,.28);
   d[i]=t<.013?0:prev*(1-t)**3;
  }
  for(const sec of [.046,.082,.123,.19,.256]){
   d[Math.floor((sec+random(0,.009))*ctx.sampleRate)]=4*(.37-sec);
  }
 }
 echo.buffer=ir;
 function pan(){
  const p=ctx.createPanner();p.panningModel='equalpower';
  p.distanceModel='inverse';p.refDistance=4.2;p.rolloffFactor=.39;
  p.connect(bus);return p;
 }
 const block=pan(),tip=pan(),shoe=pan(),rope=pan();
 function locate(node,v) {
  if(node.positionX){node.positionX.value=v.x;node.positionY.value=v.y;node.positionZ.value=v.z}
  else node.setPosition(v.x,v.y,v.z);
 }
 const forward=new T.Vector3(),vertical=new T.Vector3();
 function orient(camera){
  const l=ctx.listener;
  forward.set(0,0,-1).applyQuaternion(camera.quaternion);
  vertical.copy(up).applyQuaternion(camera.quaternion);
  locate(l,camera.position);
  if(l.forwardX){
   l.forwardX.value=forward.x;l.forwardY.value=forward.y;l.forwardZ.value=forward.z;
   l.upX.value=vertical.x;l.upY.value=vertical.y;l.upZ.value=vertical.z;
  }else l.setOrientation(forward.x,forward.y,forward.z,vertical.x,vertical.y,vertical.z);
 }
 const target=(param,val,t=.063)=>param.setTargetAtTime(val,ctx.currentTime,t);
 const loops=[];
 function loop(dest,spectrum,q=.71){
  const volume=gain(dest);let src,frequency;
  if(spectrum==='noise'){
   src=ctx.createBufferSource();src.buffer=noise;src.loop=true;
   src.playbackRate.value=random(.83,1.29);
   const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.Q.value=q;
   src.connect(filter);filter.connect(volume);frequency=filter.frequency;
  }else{
   src=ctx.createOscillator();
   const wave=ctx.createPeriodicWave(new Float32Array(spectrum.length),Float32Array.from(spectrum));
   src.setPeriodicWave(wave);src.connect(volume);frequency=src.frequency;
  }
  src.start();loops.push(src);
  return (hz,level,slew=.049)=>{target(frequency,Math.max(1,hz),slew);target(volume.gain,level,slew)};
 }
 // Decaying impact resonances and coloured noise share one short envelope.
 function hit(dest,hz,level,len,delay=0,ring=false){
  const t=ctx.currentTime+delay,env=gain(dest),source=ring?ctx.createOscillator():ctx.createBufferSource();
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+.004);
  env.gain.exponentialRampToValueAtTime(.000025,t+len);
  if(ring){
   source.type='sine';source.frequency.setValueAtTime(hz,t);
   source.frequency.exponentialRampToValueAtTime(hz*.64,t+len);
   source.connect(env);source.start(t);
  }else{
   const band=ctx.createBiquadFilter();band.type='bandpass';band.Q.value=.84;
   band.frequency.value=hz;
   source.buffer=noise;source.connect(band);band.connect(env);source.start(t,random(.01,1.1));
  }
  source.stop(t+len+.01);source.onended=()=>{source.disconnect();env.disconnect()};
 }
 const diesel=loop(block,[0,.4,.21,.81,1,.21,.22,.44,.12,.11,.053,.097,.08]);
 const exhaust=loop(block,'noise',1.19),rumble=loop(block,[0,.61,1,.61,.6,.44,.321,.2,.129]);
 const tires=loop(block,'noise',.85),water=loop(shoe,'noise',.7);
 const gear=loop(tip,[0,1,.31,.21,.08,.07,.057]),rotor=loop(tip,[0,.52,1,.22,.24,.24,.31,.13,.07,.037]);
 const crush=loop(tip,'noise',.74),servo=loop(tip,'noise',3.7);
 const winch=loop(rope,[0,.88,.68,.26,.19,.098]),strain=loop(rope,'noise',4.12);
 const wind=loop(bus,'noise',.71);
 let lastSpeed=0,lastLen=0,hinge=0,oldDoor=0,step=0,phase=0,lastPull=0,lastHit=-1;
 function impact(p,id,wet) {
  const hard=[5,6,8,9].includes(id);
  if(ctx.currentTime-lastHit<.055)return;
  lastHit=ctx.currentTime;
  locate(tip,p);
  hit(tip,wet?236:hard?1460:540,.34,.19);
  hit(tip,random(88,128),.078,.139,.01,true);
  if(hard&&!wet)hit(tip,random(1040,1630),.038,.13,.014,true);
  hit(tip,random(480,1460),.16,.15,random(.12,.24));
 }
 function update(s,dt,camera,volume) {
  orient(camera);
  locate(block,s.local(0,1,-1.1));locate(tip,s.tip);locate(shoe,s.u);
  if(s.winch)locate(rope,s.hook());
  const speed=Math.abs(s.speed),wet=s.water,depth=clamp(((s.depth||0)-.75)/6);
  const rolling=clamp(speed/10),spin=clamp(s.rpm/254),load=s.load;
  const ax=clamp((speed-lastSpeed)/Math.max(.005,dt)*.164);
  const gas=s.stuck?1:clamp(.38*rolling+.74*ax+.47*load);
  const rpm=18+rolling*16+gas*15+Math.sin(s.time*15)*.347;
  const awake=s.s.fuel>0&&s.s.condition>0?1:0;
  const hall=s.chamber>=0?.87:.51;
  target(master.gain,clamp(volume),.056);target(room.gain,.018+depth*hall,.34);
  target(tone.frequency,wet>1?670:17100-depth*3040,.12);
  diesel(rpm,awake*(.11+gas*.103),.113);rumble(2.02*rpm,awake*(.043+gas*.05),.17);
  exhaust(133+rpm*6,awake*(.14+gas*.25));
  tires(480+rolling*1085,.143*rolling+.13*Number(!!s.stuck));
  gear(119+s.rpm*2.13,.053*spin);rotor(17+s.rpm*.375,spin*.154);
  crush(175+830*spin,.39*load+.055*spin);
  const a=s.aim,next=a.pitch+a.yaw*.91+a.lift*.73+a.extend*.52;
  const motion=clamp(Math.abs(next-hinge)/Math.max(dt,.01)*2);
  servo(540+300*motion+130*Math.sin(s.time*4),motion*.14+(s.swap?.16:0));
  const lift=s.swap?.t||0;
  if(lift&&phase<=.49&&lift>.49){
   hit(tip,269,.52,.267);hit(tip,172,.13,.24,.026,true);
  }
  if((phase>0&&!lift)||(lift>.84&&phase<=.84)){
   hit(tip,1510,.216,.187);hit(tip,482,.077,.135,.055,true);
  }
  if((s.door>.12&&oldDoor<=.12)||(s.door<.13&&oldDoor>=.13))hit(block,390,.29,.24);
  phase=lift;oldDoor=s.door;hinge=next;
  const line=s.winch?.len||0,pull=s.winch?.tension||0;
  const reeling=line&&lastLen?clamp(Math.abs(line-lastLen)/Math.max(.008,dt)*.63):0;
  winch(389-166*pull,.068*reeling);
  strain(1050+818*pull,.18*reeling+.051*pull);
  if(pull>.61&&lastPull<=.61)hit(rope,740,.037,.26,0,true);
  const surf=clamp((wet+1)*2);
  water(490+142*Math.sin(s.time*3),surf*(.12+.16*rolling+.024*s.walkSpeed));
  wind(248+53*Math.sin(s.time*.54),.093-depth*.074+.058*rolling);
  if(s.walking&&s.walkSpeed>0&&s.grounded){
   step-=dt*s.walkSpeed;
   if(step<=0){
    step=.55+s.walkSpeed*.132;
    hit(shoe,random(113,171),.045,.14,0,true);
    hit(shoe,wet>.01?965:533,.22,.179);
    hit(shoe,random(861,1420),.085,.158,.044);
   }
  }else step=0;
  lastSpeed=speed;lastLen=line;lastPull=pull;
 }
 return {impact,update,mute(){target(master.gain,0,.022)},dispose(){for(const source of loops)source.stop();ctx.close().catch(()=>{})}};
}

export function createEffects(scene){
 const fx=particles(scene);
 let ctx,sound,failed=false;
 return {
  unlock(){
   if(failed||!globalThis.AudioContext)return;
   try{
    if(!ctx){ctx=new AudioContext({latencyHint:'interactive'});sound=machinery(ctx)}
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   }catch(error){failed=true;console.warn('Sound unavailable',error)}
  },
  impact(...args){fx.impact(...args);sound?.impact(...args)},
  update(sim,dt,camera,volume=1){fx.update(sim,dt,camera);sound?.update(sim,dt,camera,volume)},
  mute(){sound?.mute()},
  dispose(){sound?.dispose();fx.dispose()}
 };
}
