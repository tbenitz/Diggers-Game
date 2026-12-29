import {bindings,heads,gear,trucks,modes,rocks,esc,infinite,upgrades,unlocked} from './data.js';
import {biome,BIOMES,MATERIALS,caves,regions} from './field.js';
export const $=id=>document.getElementById(id);
const icons={
 settings:'M4 7h6m4 0h6M4 17h10m4 0h2 M12 4v6M16 14v6',
 guide:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 sound:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 5q7 7 0 14',
 silent:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
 arrow:'M3 12h17m-7-7 7 7-7 7',down:'m6 9 6 6 6-6',close:'m5 5 14 14m0-14L5 19',
 rotate:'M8 6c-8 1-9 10 4 10 13 0 12-9 4-10M9 12l4 4-4 4',map:'M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3z M8 3v15m8-12v15',
 pause:'M8 5v14M16 5v14',paint:'M5 16 16 5l3 3L8 19H5z M14 7l3 3 M4 22h16',play:'M7 4 20 12 7 20z',
 field:'M2 18l7-12 4 7 3-5 6 10z M7 10l2 1 2-1'
};
export const icon=id=>`<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="${id==='pause'?4:1.9}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id]}"/></svg>`;
export const btn=(cmd,title,cls='')=>`<button class="${cls}" data-do="${cmd}">${title}</button>`;
export const opt=(cmd,title,desc='',tag='',on=false)=>btn(cmd,`${tag?`<small class="gold">${tag}</small>`:''}<b>${title}</b>${desc?`<span class="desc">${desc}</span>`:''}`,on?'selected':'');
export const grid=items=>'<div class="grid">'+items.join('')+'</div>';
export const select=(name,labels,id=0)=>`<select aria-label="${name}" id="${name}">${labels.map((s,i)=>`<option value="${i}" ${i===id?'selected':''}>${s}</option>`).join('')}</select>`;
export const sw=(name,state)=>`<input type="checkbox" id="${name}" ${state?'checked':''}>`;
let timer;
export function notify(msg){
 $('toast').textContent=msg;$('toast').classList.add('show');
 clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),3200);
}
export function modal(title,body,tag='Burrow',wide=false,tabs=''){
 $('panel').className=wide?'wide':'';
 $('panel').innerHTML=`<div class="heading row"><div><div class="tag">${tag}</div><h2>${title}</h2></div><button class="icon" data-do="close" aria-label="Close">${icon('close')}</button></div>${tabs?'<div class="tabs">'+tabs+'</div>':''}<div class="pane">${body}</div>`;
 $('overlay').hidden=false;
}
function silhouette(i){
 const tires=i===3?[55,90,113]:[57,105];
 const roof=['M42 22V14l14-2L64 3h17l3 11h32v10','M43 22l5-12 19-7h26l9 8h11l4 12','M42 22V13l16-2 8-9h48v20','M39 21V9l16-1 7-7h20l2 8h39v13'][i];
 return `<svg viewBox="0 0 132 36" fill="currentColor"><path d="${roof}H42Z M37 6v22L3 17z M36 15h10v5H36z"/><path d="M61 12l6-7h11v7z M19 11l-2 11h3l2-11zm9-3-3 18h3l3-18z" fill="#161b1d"/>${tires.map(x=>`<circle cx="${x}" cy="25" r="9" stroke="#181c1e" stroke-width="2"/><circle cx="${x}" cy="25" r="4.5" fill="#171d20"/>`).join('')}</svg>`;
}
export function garage(i,mode,paint,resume,locked,mute){
 const [name,desc,speed,bore,turn]=trucks[i];
 for(const key of ['guide','sound','settings','map','pause'])document.querySelector('[data-do="'+key+'"]').innerHTML=icon(key==='sound'&&mute?'silent':key);
 $('intro').innerHTML=`<div class="tag">Rig 0${i+1} / 04</div><h1>${name}</h1><p>${desc}</p>
 <div class="stats">${[['Speed',speed],['Drill power',bore],['Handling',turn]].map(([k,v])=>`<span class="lab">${k}</span><div class="track"><i style="width:${Math.round(v*7.35)*10}%"></i></div>`).join('')}</div>
 <div class="row" id="paintrow">${['#ee9226','#bd492e','#b7c8bb','#50818f','#343f46','#daad40'].map((c,i)=>`<button data-do="color:${c}" aria-label="${['Amber','Red','Mist','Blue','Graphite','Gold'][i]} paint" class="paint ${paint.color===c?'selected':''}" style="--p:${c}"></button>`).join('')}<button class="tune" data-do="custom" aria-label="Customize" title="Customize">${icon('paint')}</button></div>`;
 $('fleet').innerHTML=trucks.map(([n],j)=>btn('rig:'+j,`<span class="lab">0${j+1}</span>${i===j?'<span class="tick">✓</span>':''}${silhouette(j)}<span class="title">${n}</span>`,i===j?'rig selected':'rig')).join('');
 $('views').innerHTML=`<div class="lab">${icon('rotate')} Drag to rotate</div>${select('perspective',['Three-quarter','Front','Rear','Side','Drill close-up','Cockpit'])}${btn('demo',icon('play')+' Test systems')}`;
 $('mode').innerHTML=`<span class="row">${icon('field')} ${modes[mode][0]}</span>${icon('down')}`;
 $('play').innerHTML=(locked?'Unlock · 850 cr':resume?'Continue':'Start digging')+icon('arrow');
}
export const money=s=>infinite(s)?'Unlimited credits':s.cash+' credits';
export const price=(s,cost)=>infinite(s)||!cost?'Free':cost+' cr';
export const keyName=k=>k.replace(/^Key|^Digit/,'').replace('ShiftLeft','Shift').replace('ControlLeft','Ctrl').replace('BracketLeft','[').replace('BracketRight',']').replace('Slash','/').replace('Escape','Esc');
export const key=(cfg,id)=>'<kbd>'+esc(keyName(cfg.keys[id]))+'</kbd>';
export function guide(cfg){
 const k=id=>key(cfg,id);
 modal('Field guide',`<div id="guide"><h3>First breakthrough</h3>
 <p>Drive straight from the mountain landing with ${k('forward')}. Start the auger with ${k('drill')} before you hit the wall. Keep the drill level and hold the throttle through the rock. Brake near the blue crystals, then press ${k('interact')} to collect a sample.</p>
 <h3>Shape your tunnel</h3><p>Tap ${k('lower')} or ${k('raise')} to angle down or up. Start with 5–10°. ${k('level')} straightens the boom. Swing with ${k('swingL')} ${k('swingR')}, lift with ${k('drop')} ${k('lift')}, extend with ${k('retract')} ${k('extend')}. Change power with ${k('power')}. Fit heads with ${k('heads')}. Expand the reamer with ${k('expand')}. The micro drill cuts a walking passage. The crusher, hammer cutter and TBM can break marked outcrops.</p>
 <h3>Leave the cab</h3><p>Press ${k('exit')} near the truck to get in or out. Drag to look, scroll to zoom, or press ${k('view')} to cycle views. Use ${k('light')} for lights and ${k('brake')} to jump on foot. Survey drones use movement keys plus ${k('lower')} and ${k('raise')} for height. Toggle the drone with ${k('drone')}.</p>
 <h3>Recover a rig</h3><p>On foot beside your rig, use ${k('winch')} to take a cable. Walk to a marked recovery post, large tree or rock. Press ${k('winch')} nearby to attach. Hold ${k('reel')} to pull or ${k('slack')} for slack. Use ${k('winch')} again to release. Place your own anchor with ${k('build')}. ${k('reset')} returns the rig to a regional clearing.</p>
 <h3>Explore on your terms</h3><p>${k('build')} places equipment ahead of you. Repeat with ${k('place')} and use nearby stations with ${k('interact')}. ${k('map')} opens the survey and region landings. ${k('garage')} opens upgrades, cargo and your log. ${k('radar')} toggles instruments. Hide the interface with ${k('hud')}.</p>
 <p>Place a vertical shaft on open ground, then repeat to core down in 2.2 m steps. Stand clear of the opening and deploy a bridge to cross it.</p>
 <p>Each mode has its own local save in this browser. Returning to the vehicle bay keeps your tunnels. The survival rig uses fuel and bit life. Service stations restore them. The emergency recovery always leaves enough to start again.</p>
 <h3>Gamepad</h3><p>Left stick moves, right stick looks. South button brakes or jumps. East toggles the drill, west enters or exits, north changes view. Start pauses.</p></div>${btn('controls','All controls & remapping')}`,'Operator handbook');
}
export function hud(sim,ctrl,cfg,details,fps){
 const {s,u,aim,winch:w,walking:foot}=sim,k=id=>key(cfg,id);
 const id=biome(u.x,u.z),b=BIOMES[id],deg=a=>Math.round(a*180/Math.PI)+'°',pct=a=>Math.round(a*100)+'%';
 const depth=Math.round(sim.depth||0);
 $('loc').innerHTML=`<strong>${b}</strong><div class="lab">${depth} m deep &nbsp; / &nbsp; ${MATERIALS[sim.mat]} &nbsp; / &nbsp; ${ctrl.camName}</div>`;
 const status=w?`${w.front?'Front':'Rear'} line · ${w.len.toFixed(1)} m · ${w.anchor?pct(w.tension)+' tension':'Carrying'}`:foot?'On foot':sim.swap?'Fitting head…':sim.drill?'Cutting':'Standby';
 $('tele').innerHTML=`<div class="speed">${Math.round(Math.abs(foot?sim.walkSpeed:sim.speed)*3.6)}<small>km/h</small></div><div class="drillstat"><div class="row apart"><b>${foot?'Explorer':heads[s.head][0]}</b><span class="gold">${foot?'':deg(aim.pitch)}</span></div><div class="meter"><i style="width:${pct(sim.load)}"></i></div><small>${status}</small>${!foot?`<div><small>${Math.round(sim.rpm)} RPM · ${pct(sim.load)} load · ${Math.ceil(s.condition)}% rig</small></div>`:''}${s.mode===2?`<div><small class="gold">Fuel ${Math.ceil(s.fuel)}%</small></div>`:''}</div>`;
 const hint=ctrl.drone?[['drone','Return'],['raise','Up'],['lower','Down']]:foot?[['exit','Enter'],['winch','Winch'],['build','Tools'],['interact','Use'],['guide','Help']]:[['drill','Drill'],['heads','Heads'],['exit','Exit'],['view','View'],['build','Build'],['guide','Help']];
 const shortcuts=hint.map(([a,n])=>btn(a,k(a)+n,'shortcut')).join('');
 if($('hint').dataset.current!==shortcuts){$('hint').dataset.current=shortcuts;$('hint').innerHTML=shortcuts}
 let hintText='';
 if(sim.nearest)hintText=`${sim.range<=(foot?3.8:5.4)?k('interact'):'Approach'} ${esc(sim.nearest.name)} · ${sim.range.toFixed(1)} m`;
 else if(sim.stuck)hintText=sim.drill?'Blocked · Center boom or reverse and widen the cut':k('drill')+' Activate drill or steer around';
 else if(!foot&&sim.time<16&&sim.r.length()<13)hintText=`${k('forward')} Drive toward the mountain &nbsp; ${k('drill')} ${sim.drill?'Drill running':'Start auger'}`;
 else if(foot)hintText=sim.r.distanceTo(sim.u)<=6.6?k('exit')+' Enter rig &nbsp; '+k('winch')+' Winch':`Rig · ${Math.round(sim.r.distanceTo(sim.u))} m`;
 if(sim.swap)hintText=`${['Motor stop','Release pins','Exchange head','Lock coupler','Spin up'][Math.min(4,Math.floor(sim.swap.t*5))]} · ${pct(sim.swap.t)}`;
 if(w)hintText=w.anchor?`${k('reel')} Pull &nbsp; ${k('slack')} Slack &nbsp; ${k('winch')} Release`:sim.nearAnchor()?k('winch')+' Attach to '+esc(sim.nearAnchor().name):`Find an anchor · ${Math.max(0,sim.lineLimit-w.len).toFixed(0)} m left`;
 if(ctrl.drone)hintText='Drone · Drag to turn · Move with driving keys';
 $('prompt').innerHTML=hintText;
 const pins=[];
 function pin(position,label,style='',dy=.7){
  const q=position.clone();q.y+=dy;q.project(ctrl.camera);
  if(q.z<=0||q.z>=1||Math.abs(q.x)>.85||Math.abs(q.y)>.76)return;
  const x=(q.x+1)*innerWidth*.5,y=(1-q.y)*innerHeight*.5;
  if(pins.some(p=>Math.abs(x-p.x)<126&&Math.abs(y-p.y)<32))return;
  pins.push({x,y,html:`<span class="pin ${style}" style="left:${x}px;top:${y}px">${esc(label)}</span>`});
 }
 if(w&&!w.anchor){
  const hook=sim.hook();
  const anchors=[...sim.land.anchors,...sim.sites].filter(a=>a.pos.distanceTo(hook)<=sim.lineLimit&&Math.abs(a.pos.y-u.y)<6);
  anchors.sort((a,b)=>a.pos.distanceToSquared(u)-b.pos.distanceToSquared(u));
  for(const a of anchors.slice(0,5))pin(a.pos,a.name+' · '+Math.round(a.pos.distanceTo(u))+' m','hook',.26);
 }else if(w)pin(w.anchor.pos,'Connected','hook',.45);
 else if(sim.nearest)pin(sim.nearest.pos,sim.nearest.name);
 if(foot&&u.distanceTo(sim.r)>6.6)pin(sim.r,trucks[s.rig][0]+' · '+Math.round(u.distanceTo(sim.r))+' m','hook',3.15);
 $('target').innerHTML=pins.map(p=>p.html).join('');
 const scan=unlocked(s,'radar');
 const near=scan?Math.min(...caves.map(c=>Math.hypot(c.x-u.x,c.y-u.y,c.z-u.z))):0;
 $('instrument').innerHTML=details?`<span class="lab">${esc(s.paint[s.rig]?.name||trucks[s.rig][0])}  /  ${fps} FPS<br>XZ  ${u.x.toFixed(1)}  ${u.z.toFixed(1)}<br>Elevation  ${u.y.toFixed(1)} m<br>Incline ${deg(sim.pitch)}   Roll ${deg(sim.roll)}<br>Boom  ${deg(aim.yaw)}  +${aim.extend.toFixed(1)} m<br>Power  ${pct(sim.power)}<br>${money(s)}<br>Bored  ${Math.round(s.bore)} m${s.mode===4?' / 250 m':''}<br>${scan?'Chamber center  '+near.toFixed(0)+' m<br>Water  '+Math.max(0,sim.water).toFixed(1)+' m':'Scanner offline'}</span>`:'';
}

