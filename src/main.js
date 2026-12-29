import * as T from 'three';
import {createRig,HEAD_SIZE} from '../models/vehicle.js';
import {studio} from './studio.js';
import {createTerrain} from './terrain.js';
import {createScenery} from './scenery.js';
import {Simulation,EMPTY} from './simulation.js';
import {createEffects} from './effects.js';
import {makeView} from './view.js';
import {createBuild,cost} from './build.js';
import {showMap} from './map.js';
import {biome,MATERIALS,regions,BIOMES} from './field.js';
import {save,restore} from './saves.js';
import {fresh,unlocked,infinite,esc,clamp,heads,rocks,trucks,modes,bindings,gear,upgrades} from './data.js';
import {$,notify,btn,opt,grid,modal,select,sw,garage,icon,guide,money,price,keyName,hud} from './ui.js';

const defaults=()=>Object.fromEntries(Object.entries(bindings).map(([k,[v]])=>[k,v]));
const cfg={quality:1,fast:false,auto:true,volume:.68,mute:false,keys:defaults(),mode:0,backend:0,...await restore('settings')};
let s=await restore(cfg.mode),selected=s?.rig??0,paints=s?.paint||{},renderer,api='WebGL 2';
let sim,scene,ctrl,rig,fx,build,terrain,scenery,ingame=false,hidden=false,details=false,rebinding='',pane='',loading=false;
let resolution=1,aspect=innerWidth/innerHeight,elapsed=0,fps=0,frameCount=0,period=0,lastHUD=0,nextSave=5;
const pressed=new Set(),keys={...EMPTY},canvas=$('screen'),bay=studio();
const paint=()=>paints[selected]??={color:trucks[selected][6],finish:'metallic',wheels:'steel',cage:true,panels:true,light:'#ffeecc',interior:'#4d4540'};
const prefab=()=>({...paint(),head:s?.head||0,tire:s&&unlocked(s,'tire')?1.105:1,six:s&&unlocked(s,'six'),tracked:s&&unlocked(s,'tracked')});
function saveConfig(){save('settings',cfg).catch(e=>notify(e.message))}
function persist(explicit=false){
 if(!sim)return;
 Object.assign(s,{pos:sim.r.toArray(),angle:sim.yaw,aim:sim.aim,power:sim.power,edits:terrain.serialize(),paint:paints});
 return save(s.mode,s).then(()=>{if(explicit)notify('Progress saved on this device')}).catch(e=>notify(e.message));
}
async function init(){
 if(!cfg.backend&&navigator.gpu&&!new URLSearchParams(location.search).has('webgl')){
  try{
   const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
   if(adapter){
    const {WebGPURenderer}=await import('three/webgpu');
    const gpu=new WebGPURenderer({canvas,antialias:true,adapter});await gpu.init();
    renderer=gpu;api=gpu.backend.isWebGPUBackend?'WebGPU':'WebGL 2';
   }
  }catch(e){console.warn('Using WebGL 2',e)}
 }
 if(!renderer)renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.07;
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();persist();fail('Graphics context lost')});
 resize();displayBay();await document.fonts.ready;renderer.setAnimationLoop(frame);
}
function resize(reset=true){
 bayPainted=false;
 aspect=innerWidth/innerHeight;
 if(reset)resolution=[.73,1,1.35][cfg.quality];
 const ratio=Math.min(devicePixelRatio,resolution,Math.sqrt((cfg.quality===2?2600000:1550000)/(innerWidth*innerHeight)));
 renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);
 renderer.shadowMap.enabled=cfg.quality>0;
 terrain?.setRange([24,34,46][cfg.quality]);
}
addEventListener('resize',()=>resize());
function replaceRig(){
 bayPainted=false;
 if(rig){rig.root.removeFromParent();rig.dispose()}
 rig=createRig(selected,prefab());(ingame?scene:bay.scene).add(rig.root);
}
function displayBay(){
 ingame=false;$('garage').hidden=false;$('hud').hidden=true;
 bay.demo('idle',elapsed);replaceRig();
 garage(selected,cfg.mode,paint(),!!s,s&&!infinite(s)&&!s.owned.includes(selected),cfg.mute);
}
function close(){
 if(!$('overlay').hidden)pressed.clear();
 $('overlay').hidden=true;rebinding='';pane='';$('panel').replaceChildren();
 if(ingame)fx.unlock();
}
function pause(){modal('Paused',`<div class="row gap">${btn('close','Resume '+icon('play'),'primary')}${btn('save','Save now')}${btn('bay','Save & return to bay')}</div>${grid([
 opt('garage','Workshop','Cargo, upgrades and discovery log'),opt('heads','Drill heads','Change your cutting attachment'),
 opt('map','Survey map','Tunnels, chambers and region travel'),opt('build','Equipment','Recovery, construction and tools'),opt('guide','Field guide','Driving, digging and exploration'),opt('settings','Settings','Graphics, sound and key bindings'),
 opt('reset','Recover vehicle','Return to this regional landing'),opt('hud','Photo mode','Hide interface · press your HUD key to show it again')
])}`,modes[s.mode][0])}
function spend(n){
 if(infinite(s))return true;if(s.cash<n){notify('Insufficient credits · Sell cargo or collect samples');return false}
 s.cash-=n;return true;
}
function play(){
 if(loading||ingame)return;
 if(!s)s=fresh(cfg.mode,selected);
 if(!s.owned.includes(selected)){if(!spend(850))return;s.owned.push(selected)}
 s.rig=selected;s.paint=paints;saveConfig();
 ingame=true;hidden=false;loading=true;pressed.clear();$('garage').hidden=true;
 $('load').textContent='Surveying terrain';$('boot').hidden=false;
 scene=new T.Scene();fx=createEffects(scene);fx.unlock();
 terrain=createTerrain(scene,s.seed,s.edits);scenery=createScenery(scene,terrain,s.seed,s.collected);
 sim=new Simulation(s,terrain,scenery,HEAD_SIZE,notify,fx.impact);ctrl=makeView(scene,sim);
 build=createBuild(scene,sim);nextSave=4;lastHUD=-1;
 rig.root.removeFromParent();scene.add(rig.root);rig.root.rotation.set(0,0,0);
 resize();terrain.update(sim.u);sim.survey();
}
async function backToBay(){
 loading=true;$('load').textContent='Saving passages';$('boot').hidden=false;
 await persist();close();fx.dispose();ctrl.dispose();build.dispose();scenery.dispose();terrain.dispose();
 sim=scene=ctrl=fx=build=terrain=scenery=null;loading=false;displayBay();resize();
}
function customize(){
 const p=paint(),colors=(id,name)=>`<label>${name}<input type="color" id="${id}" value="${p[id]}"></label>`;
 const labels=['metallic','matte','weathered'];
 modal('Customize',`<div class="form">
 <label>Vehicle name<input id="name" value="${esc(p.name||'')}" maxlength="18" placeholder="${trucks[selected][0]}"></label>
 <label>Door decal<input id="decal" value="${esc(p.decal||'')}" maxlength="16" placeholder="Unit ID"></label>
 ${colors('color','Bodywork')} ${colors('light','Lamp color')} ${colors('interior','Cab trim')}
 <label>Finish ${select('finish',['Metallic','Matte','Weathered'],labels.indexOf(p.finish))}</label>
 <label>Wheels ${select('wheels',['Steel','Sport'],+(p.wheels==='sport'))}</label>
 <label>Safety cage ${sw('cage',p.cage)}</label><label>Armor panels ${sw('panels',p.panels)}</label></div>
 ${btn('apply','Apply finish','primary')}`,trucks[selected][0]);
}
function settings(){
 modal('Settings',`<div class="form"><label>Quality ${select('quality',['Economy','Balanced','High'],cfg.quality)}</label>
 <label>Graphics ${select('backend',['Auto','WebGL 2'],cfg.backend)}</label>
 <label>Adaptive resolution ${sw('auto',cfg.auto)}</label><label>Fast head swaps ${sw('fast',cfg.fast)}</label>
 <label>Sound ${sw('audio',!cfg.mute)}</label><label>Volume<input type="range" min="0" max="1" step=".01" value="${cfg.volume}" id="volume"></label></div>
 <p>Changing the graphics backend takes effect on reload. Economy reduces draw distance and disables dynamic shadows.</p>
 <div class="row gap">${btn('controls','Remap controls')}${btn('fullscreen','Fullscreen')}${btn('guide','Field guide')}</div>`,api+' · '+Math.round(resolution*100)+'% scale');
 for(const name of ['quality','backend','auto','fast','audio','volume'])$(name).oninput=e=>{
  const el=e.target;
  if(name==='audio')cfg.mute=!el.checked;else cfg[name]=el.type==='checkbox'?el.checked:+el.value;
  if(name==='quality'||name==='auto')resize();saveConfig();
  document.querySelector('[data-do="sound"]').innerHTML=icon(cfg.mute?'silent':'sound');
 };
}
function controls(){
 modal('Keyboard',`<p>Select an action, then press a key. Occupied keys exchange actions.</p><div class="form">${Object.entries(bindings).map(([id,[,label]])=>`<label>${label}${btn('bind:'+id,keyName(cfg.keys[id]))}</label>`).join('')}</div>${btn('defaults','Restore default bindings')}`,'Control settings');
}
function attachments(){
 const short=['Balanced soil cutting','Accurate, narrow bores','Extra cab clearance','Carbide rock teeth','High torque in rubble','Hard-rock specialist','Cuts frozen surfaces','Clears loose ground','Limited tilt for level runs','Walking passages only','Toggle width with '+keyName(cfg.keys.expand),'Impacts dense rock','Wide soil cuts','Maximum working width','Retains torque underwater'];
 modal('Drill heads',grid(heads.map(([name,r,,rpm,,best],i)=>{
  const owns=s.bits.includes(i)||infinite(s);
  return opt('head:'+i,name,short[i]+' · '+best.map(m=>MATERIALS[m]).join(', '),`${(2*r).toFixed(1)} m · ${rpm} rpm · ${s.head===i?'Fitted':owns?'Fit':(100+i*31)+' cr'}`,s.head===i)
 })),money(s),true);
}
function workshop(tab='up'){
 let body;
 if(tab==='up')body=grid(upgrades.map(([id,n,desc,c])=>opt('buy:'+id,n,desc,unlocked(s,id)?'Installed':price(s,c),unlocked(s,id))));
 if(tab==='log')body=`<p>${s.found.length} natural chambers · ${s.records.length} specimens · ${Math.round(s.bore)} m cut · ${Math.round(s.distance)} m driven</p><div class="gap">${s.records.map(([n,v])=>`<div class="row apart"><b>${esc(n)}</b> +${v} credits</div>`).join('')||'Collect glowing specimens near cave floors to document them here.'}</div>`;
 if(tab==='cargo'){
  const items=Object.entries(s.samples);
  body=`<h3>Sample bins · ${Object.values(s.samples).reduce((a,b)=>a+b,0)} / ${sim.capacity}</h3><div class="gap">${items.map(([i,n])=>`<div class="row apart"><span>${rocks[i][2]} × ${n}</span><b>${n*rocks[i][3]} cr</b></div>`).join('')||'Excavated rock will appear here.'}</div>${btn('sell','Sell all · '+total()+' cr','primary')}`;
 }
 modal('Workshop',body,money(s),true,[['up','Upgrades'],['cargo','Cargo'],['log','Discovery log']].map(([k,n])=>btn('garage:'+k,n,k===tab?'selected':'')).join('')+btn('heads','Drill heads')+btn('bay','Vehicle bay'));
}
function total(){return Object.entries(s.samples).reduce((a,[i,n])=>a+rocks[i][3]*n,0)}
function equipment(tab='tools'){
 const list=tab==='tools'?gear.slice(0,14):gear.slice(14);
 modal('Field equipment',`<p>Choose to use or place ahead. Repeat with ${keyName(cfg.keys.place)}. Use nearby stations with ${keyName(cfg.keys.interact)}.</p><div class="gap">${grid(list.map(([id,n])=>opt('tool:'+id,n,'',price(s,cost(id)),sim.tool===id)))}</div>${btn('remove','Remove nearest structure')}`,money(s),true,btn('build:tools','Tools',tab==='tools'?'selected':'')+btn('build:base','Base construction',tab==='base'?'selected':'')+btn('winch','Winch controls'));
}
function map(tab){
 const travel=tab==='travel';
 modal('Survey',travel?grid(regions.map(({name,x,z},i)=>opt('travel:'+i,name,'Landing · '+x+' / '+z,biome(sim.u.x,sim.u.z)===i?'Current region':'Travel'))):'<div id="mapview"></div>',Math.round(sim.depth||0)+' m deep',true,btn('map','Explored terrain',travel?'':'selected')+btn('map:travel','Region travel',travel?'selected':'')+btn('tool:flag','Place marker'));
 if(!travel)showMap($('mapview'),sim);
}
function winch(){
 if(sim.connect()){close();return}
 const w=sim.winch;
 modal('Recovery winch',w?`<p>${w.anchor?esc(w.anchor.name)+' connected. Hold '+keyName(cfg.keys.reel)+' to pull.':'Walk near a tree, boulder or recovery post. Press '+keyName(cfg.keys.winch)+' to connect.'}</p><div class="gap">${btn('cable:off','Release cable')} ${btn('close','Continue','primary')}</div>`:!sim.walking?`<p>Leave the truck to carry a cable. Use the winch again beside the rig to choose the front or rear spool.</p><div class="gap">${btn('exit','Exit rig','primary')}</div>`:sim.r.distanceTo(sim.p)>6?'<p>Move closer to your rig to retrieve a line.</p>':grid([opt('cable:front','Front spool','Pull toward the drill'),opt('cable:rear','Rear spool','Pull from the tailgate'),opt('tool:anchor','Place anchor','Install a recovery post')]),sim.lineLimit+' m cable');
}
function action(cmd,el){
 let [id,arg]=cmd.split(':'),i=Number(arg);
 if(loading)return;
 const simple=['exit','view','hud','light','drill','interact','reset','place','drone','expand','power','level','radar'];
 if(simple.includes(id)&&sim){
  close();
  if(id==='hud'){hidden=!hidden;$('hud').hidden=hidden;return}
  if(id==='view')ctrl.cycle();
  if(id==='radar')details=!details;
  if(id==='light')sim.light=!sim.light;
  if(id==='reset'){sim.travelTo(biome(sim.u.x,sim.u.z));ctrl.reset()}
  if(id==='exit'){ctrl.reset();sim.exit()}
  if(id==='expand'&&s.head===10){sim.aim.spread=1-sim.aim.spread;notify(sim.aim.spread?'Reamer expanded':'Reamer compact')}
  if(id==='drill'&&!sim.walking&&!sim.transition&&!sim.swap){sim.drill=!sim.drill;notify(sim.drill?'Auger engaged · Advance into rock':'Auger stopped')}
  if(id==='level')sim.snapAim();
  if(id==='power'){sim.power=sim.power===1?1.25:sim.power>1?.68:1;notify('Motor power · '+Math.round(sim.power*100)+'%')}
  if(id==='drone'){if(unlocked(s,'drone')||infinite(s))ctrl.toggleDrone();else notify('Install a survey drone in the workshop')}
  if(id==='place')build.use(sim.tool);
  if(id==='interact'&&!sim.collect()&&!build.interact())notify('Move closer to a sample or station');
  return;
 }
 fx?.mute();pressed.clear();pane=id;
 switch(id){
  case 'close':close();break;
  case 'play':play();break;
  case 'pause':pause();break;
  case 'settings':settings();break;
  case 'controls':controls();break;
  case 'bind':rebinding=arg;el.textContent='Press a key';break;
  case 'defaults':cfg.keys=defaults();saveConfig();controls();break;
  case 'fullscreen':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notify('Fullscreen unavailable'));break;
  case 'guide':guide(cfg);break;
  case 'sound':cfg.mute=!cfg.mute;saveConfig();el.innerHTML=icon(cfg.mute?'silent':'sound');notify(cfg.mute?'Sound off':'Sound on');break;
  case 'save':persist(true);break;
  case 'bay':backToBay();break;
  case 'custom':customize();break;
  case 'apply':{
   const p=paint();
   for(const n of ['name','decal','color','light','interior'])p[n]=$(n).value;
   for(const n of ['panels','cage'])p[n]=$(n).checked;
   p.finish=['metallic','matte','weathered'][+$('finish').value];p.wheels=+$('wheels').value?'sport':'steel';close();displayBay();break;
  }
  case 'rig':selected=i;displayBay();break;
  case 'color':paint().color=arg;displayBay();break;
  case 'mode':modal('Choose a mode',grid(modes.map(([n,d],j)=>opt('slot:'+j,n,d,'Slot 0'+(j+1),cfg.mode===j))),'Separate local saves');break;
  case 'slot':loading=true;restore(i).then(data=>{cfg.mode=i;s=data;selected=s?.rig??selected;paints=s?.paint||{};loading=false;close();displayBay();saveConfig()});break;
  case 'demo':modal('System test',grid([['drill','Run the drill'],['suspension','Flex suspension'],['winch','Deploy winch'],['exit','Open tailgate'],['idle','Reset pose']].map(([k,n])=>opt('preview:'+k,n))),trucks[selected][0]);break;
  case 'preview':close();bayPainted=false;bay.demo(arg,elapsed);$('perspective').value=({drill:4,winch:2,exit:2,suspension:3})[arg]||0;break;
  case 'garage':workshop(arg);break;
  case 'buy':{
   const [,name,,n]=upgrades.find(a=>a[0]===arg);
   if(!unlocked(s,arg)&&spend(n)){s.up.push(arg);replaceRig();ctrl.fit();close();notify(name+' installed');persist()}
   break;
  }
  case 'sell':notify('Sold for '+total()+' credits');s.cash+=total();s.samples={};workshop('cargo');break;
  case 'heads':if(sim.walking||sim.swap){notify('Return to an idle cab to switch heads');break}attachments();break;
  case 'head':if(!s.bits.includes(i)){if(!spend(100+i*31))break;s.bits.push(i)}sim.shiftHead(i,cfg.fast);close();break;
  case 'map':map(arg);break;
  case 'travel':close();sim.travelTo(i);ctrl.reset();terrain.update(sim.u);$('boot').hidden=false;$('load').textContent=BIOMES[i];loading=true;break;
  case 'winch':winch();break;
  case 'cable':sim.cable(arg==='front');close();break;
  case 'build':equipment(arg);break;
  case 'tool':close();sim.tool=arg;build.use(arg);break;
  case 'remove':close();build.remove();break;
 }
}


document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');
 if(b){b.blur();action(b.dataset.do,b)}
 else if(e.target===$('overlay'))close();
});
document.addEventListener('change',e=>{if(e.target.id==='perspective'){
 bayPainted=false;
 bay.demo('idle',elapsed);bay.select(Object.keys(bay.views)[+e.target.value]);e.target.blur();
}});
let drag=null;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY}};
canvas.onpointermove=e=>{
 if(!drag)return;bayPainted=false;
 (ingame?ctrl:bay).orbit(e.clientX-drag.x,e.clientY-drag.y);
 drag={x:e.clientX,y:e.clientY};
};
canvas.onlostpointercapture=()=>drag=null;
canvas.onwheel=e=>{
 bayPainted=false;
 if(ingame)ctrl.dist=clamp(ctrl.dist+e.deltaY*.00085,.38,1.8);
 else bay.zoom(e.deltaY);
};
function input(id){
 if(!$('overlay').hidden){
  if(id==='pause'||pane===id||['map','heads','build','guide','garage','winch'].includes(id))close();
  return;
 }
 if(!ingame)return;
 if(!(id in EMPTY))action(id);
}
addEventListener('keydown',e=>{
 if(loading)return;
 if(rebinding){
  e.preventDefault();if(e.repeat)return;
  const other=Object.keys(cfg.keys).find(a=>cfg.keys[a]===e.code);
  if(other)cfg.keys[other]=cfg.keys[rebinding];
  cfg.keys[rebinding]=e.code;rebinding='';saveConfig();const y=$('panel').lastChild.scrollTop;controls();$('panel').lastChild.scrollTop=y;
  return;
 }
 if((e.code==='Escape'||e.code===cfg.keys.pause)&&!$('overlay').hidden){close();return}
 if(e.target.matches('input,select,textarea'))return;
 const id=Object.keys(cfg.keys).find(a=>cfg.keys[a]===e.code);
 if(!id)return;
 if(!ingame&&$('overlay').hidden){
  if(id==='hud'&&!e.repeat){e.preventDefault();$('garage').hidden=!$('garage').hidden}
  if(id==='pause')$('garage').hidden=false;
  return;
 }
 e.preventDefault();if(!e.repeat){pressed.add(e.code);input(id)}
});
addEventListener('keyup',e=>pressed.delete(e.code));
addEventListener('blur',()=>{pressed.clear();if(sim)persist()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&sim){persist();fx.mute();if($('overlay').hidden)action('pause')}});
addEventListener('pagehide',()=>persist());
let prevPad=[];
function sampleInput(dt){
 for(const id in EMPTY)keys[id]=Number(pressed.has(cfg.keys[id]));
 const pad=navigator.getGamepads?.()[0];
 if(!pad)return;
 const val=i=>Math.abs(pad.axes[i])>.18?pad.axes[i]:0;
 const [x,y]=[val(0),val(1)];
 keys.left=Math.max(keys.left,-x);keys.right=Math.max(keys.right,x);keys.forward=Math.max(keys.forward,-y);keys.reverse=Math.max(keys.reverse,y);
 if(pad.buttons[0]?.pressed)keys.brake=1;
 if(pad.buttons[5]?.pressed)keys.boost=1;
 if($('overlay').hidden)ctrl.orbit(val(2)*dt*365,val(3)*dt*245);
 for(const [i,id] of [[1,'drill'],[2,'exit'],[3,'view'],[9,'pause']])if(pad.buttons[i]?.pressed&&!prevPad[i])input(id);
 prevPad=pad.buttons.map(b=>b.pressed);
}
let last=0,bayPainted=false;
function frame(ms){
 const sec=ms*.001,raw=Math.max(.001,sec-last),dt=Math.min(.1,raw);last=sec;
 if(ingame)sampleInput(dt);
 if(!$('overlay').hidden&&!loading)return;
 elapsed+=dt;
 if(!ingame){
  // An idle turntable has no moving parts. Redraw only after input or resizing.
  if(bayPainted&&!bay.active)return;
  bayPainted=true;
  bay.update(rig,elapsed,aspect);renderer.render(bay.scene,bay.camera);
  if(!loading)$('boot').hidden=true;
  return;
 }
 terrain.update(sim.u);
 if(loading){
  if(!terrain.ready)return;
  loading=false;$('boot').hidden=true;$('hud').hidden=hidden;lastHUD=-1;
  scenery.update(sim.u,sim.time,dt);sim.survey();period=frameCount=0;
 }
 const sub=Math.ceil(dt*60);
 for(let i=0;i<sub;i++)sim.tick(ctrl.drone?EMPTY:keys,dt/sub);
 scenery.update(sim.u,sim.time,dt);build.update(dt);
 ctrl.update(rig,keys,dt,aspect);fx.update(sim,dt,ctrl.camera,cfg.mute?0:cfg.volume);
 renderer.render(scene,ctrl.camera);
 if(!hidden&&sim.time-lastHUD>.11){hud(sim,ctrl,cfg,details,fps);lastHUD=sim.time}
 if(sim.time>nextSave){nextSave=sim.time+6;persist()}
 frameCount++;period+=Math.min(.5,raw);
 if(period>2.6){
  fps=Math.round(frameCount/period);
  if(cfg.auto){
   const scale=clamp(resolution+(fps<28?-.11:fps>53?.065:0),.54,[.73,1,1.35][cfg.quality]);
   if(scale!==resolution){resolution=scale;resize(false)}
  }
  frameCount=period=0;
 }
}
init().catch(e=>{console.error(e);fail('Unable to initialize 3D graphics · '+e.message)});

