// Small static structures share one coloured mesh per design. The changing parts
// (shutter, lamps and temporary jack) are independent of saved placement data.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {at} from './simulation.js';
import {infinite,gear,ease} from './data.js';

const free=['shaft','spade','flat','smooth','flag'];
const stations=['service','fuel','power','hoist','shed'];
const store=['crate','rack'];
const interactable=[...stations,...store,'lamp','bench','door'];
const portable=gear.slice(0,10).map(v=>v[0]);
const spans=['ramp','bridge','floor','platform','mat','board','arch','shed','door','hoist'];
const names=new Map(gear);
export function cost(id){
  return free.includes(id)?0:stations.includes(id)?60:portable.includes(id)||id==='fill'?10:30;
}
const charcoal=0x252e31,steel=0x5c6b70,silver=0x99a7a9,
      yellow=0xe49928,rust=0xba4c2a,timber=0x946744,honey=0xbb8b58,
      white=0xe0e4d9,blue=0x457581,green=0x31977f,red=0xc83c2c;
const pi=Math.PI;

function design(id){
  const parts=[],accent=[];
  function add(g,x,y,z,hex,rx=0,ry=0,rz=0,glow=false){
    g.rotateZ(rz);g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);
    const color=new T.Color(hex),rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    (glow?accent:parts).push(g);
  }
  function box(x,y,z,w,h,d,c,rx,ry,rz,lit){
    add(new T.BoxGeometry(w,h,d),x,y,z,c,rx,ry,rz,lit);
  }
  function pole(x,y,z,r,h,c,rx,rz,lit){
    add(new T.CylinderGeometry(r,r,h,12),x,y,z,c,rx,0,rz,lit);
  }
  function caseBox(x,y,z,width=.93,height=.6,depth=.66,c=blue){
    const half=height*.5;
    box(x,y+half,z,width,height,depth,c);
    for(const sign of [-1,1]){
      box(x,y+half,z+sign*depth*.504,width*.71,height*.43,.018,charcoal);
      box(x,y+half,z+sign*depth*.52,width*.39,height*.15,.021,silver);
      box(x+sign*width*.343,y+half,z,width*.075,height+.036,depth+.03,charcoal);
      box(x+sign*width*.343,y+height*.72,z+depth*.526,width*.085,.086,.044,silver);
    }
    box(x,y+height*.82,z,width+.049,.041,depth+.05,charcoal);
    box(x,y+height*.97,z,width+.027,.068,depth+.017,c);
  }
  function trestle(z,top=3.94,clr=yellow){
    for(const s of [-1,1]){
      box(s*2.23,top*.5,z,.24,top,.34,steel);
      box(s*2.23,top*.35,z,.265,top*.6,.368,clr);
      box(s*2.23,.11,z,.57,.26,.76,charcoal);
      box(s*1.81,top-.43,z,.19,1.36,.22,steel,0,0,-s*pi*.25);
      for(let i=0;i<3;i++){
        box(s*2.23,.28+i*.26,z,.277,.115,.386,charcoal);
      }
      for(let j=0;j<3;j++)pole(s*2.23+(j-1)*.118,top-.12,z+.186,.044,.04,silver,pi*.5);
    }
    box(0,top,z,4.98,.29,.41,clr);
    box(0,top+.17,z,5.04,.084,.47,steel);
    box(0,top-.17,z,5.04,.074,.47,steel);
    box(0,top-.227,z,1.28,.067,.145,0xffedaf,0,0,0,true);
  }
  switch(id){
    case 'anchor':
      box(0,.04,0,.87,.28,.86,steel);
      for(const x of [-.34,.34])for(const z of [-.34,.34]){
        pole(x,.115,z,.061,.31,silver);
        pole(x,.24,z,.082,.063,charcoal);
      }
      pole(0,.49,0,.173,.77,yellow);
      for(let i=0;i<3;i++)pole(0,.27+i*.26,0,.189,.093,charcoal);
      add(new T.TorusGeometry(.166,.053,8,16),0,1,0,silver);
      break;
    case 'mat':
    case 'board':
      for(const s of [-1,1]){
        const w=id==='mat'?1.78:1.05;
        box(s,.037,0,w,.091,3.96,id==='mat'?charcoal:yellow);
        for(let i=-10;i<=10;i++)box(s,.084,i*.18,w*.89,.041,.06,id==='mat'?steel:rust);
        for(const q of [-1,1])box(s+q*w*.47,.079,0,.044,.053,3.89,id==='mat'?yellow:charcoal);
      }
      break;
    case 'jack':
      box(0,.043,0,.72,.1,.48,charcoal);
      pole(0,.18,0,.15,.28,red);
      pole(0,.37,0,.068,.24,silver);
      pole(0,.49,0,.17,.072,charcoal);
      pole(.26,.23,0,.024,.68,red,0,-1.26);
      break;
    case 'lamp':
      pole(0,1.15,0,.032,2.28,steel);
      for(let i=0;i<3;i++){
        const a=i*pi*2/3;
        add(new T.CylinderGeometry(.032,.034,.87,8),.304*Math.sin(a),.285,.304*Math.cos(a),yellow,-.79,a);
      }
      pole(0,1.41,0,.051,.11,charcoal);
      box(0,2.28,0,1.06,.056,.061,steel);
      for(const s of [-1,1]){
        box(s*.27,2.46,0,.46,.29,.146,yellow,-.19);
        box(s*.27,2.46,.068,.402,.246,.075,charcoal,-.19);
        for(let j=-1;j<=1;j++)box(s*.27+.12*j,2.46,.108,.105,.191,.032,0xfff2cf,-.19,0,0,true);
      }
      break;
    case 'crate':caseBox(0,.018,0,1.2,.77,.86,yellow);break;
    case 'flag':
      pole(0,.97,0,.027,2.12,white);
      pole(0,.29,0,.054,.57,charcoal);
      box(.33,1.74,0,.66,.43,.03,rust);
      box(.33,1.74,.001,.116,.46,.042,white);
      box(.33,1.74,.001,.68,.116,.042,white);
      pole(0,2.03,0,.056,.09,0xffbf41,0,0,true);
      break;
    case 'bench':
    case 'seat':{
      const seat=id==='seat',h=seat?.43:.94,d=seat?.47:.87;
      for(const s of [-1,1])for(const q of [-1,1]){
        box(.91*s,h*.5,.38*q*d,.085,h,.096,charcoal);
        box(.91*s,.054,.38*q*d,.12,.115,.128,silver);
      }
      for(let j=0;j<4;j++)box(0,h,d*(j-1.5)*.25,2.32,.092,d*.235,j%2?honey:timber);
      if(seat){
        for(const s of [-1,1])box(.91*s,.68,-.23,.08,.68,.09,charcoal,-.14);
        for(let j=0;j<2;j++)box(0,.77+j*.19,-.244-j*.022,2.29,.169,.065,timber,-.14);
      }else{
        box(0,.21,0,1.85,.08,.72,timber);
        caseBox(-.43,.25,0,.68,.41,.57,blue);
        box(.66,1.084,0,.41,.18,.26,steel);
        for(const s of [-1,1])box(.66+s*.154,1.213,0,.069,.136,.23,charcoal);
        pole(.66,1.094,0,.048,.63,silver,0,pi/2);
        box(-.47,1.093,-.08,.7,.246,.42,red);
        box(-.47,1.226,-.08,.36,.039,.091,charcoal);
      }
      break;
    }
    case 'rack':
      for(const s of [-1,1])for(const q of [-1,1])box(s*1.39,1.19,q*.43,.09,2.39,.093,steel);
      for(let i=0;i<3;i++){
        const h=.17+i*.79;
        box(0,h,0,2.94,.092,.96,yellow);
        for(let j=-1;j<=1;j++)if(i!==2||j!==1)caseBox(j*.84,h+.064,0,.72,.51,.71,(i+j)%2?blue:timber);
      }
      break;
    case 'fuel':
    case 'power':
    case 'service':{
      const fill=id==='fuel',tint=fill?red:id==='power'?green:blue;
      box(0,.11,0,1.49,.22,1.17,charcoal);
      box(0,.68,0,1.14,1.06,.82,tint);
      box(0,1.42,0,1.28,.83,.93,white);
      box(0,1.48,.481,1.06,.49,.062,charcoal);
      box(-.15,1.53,.519,.64,.22,.034,0x9affda,0,0,0,true);
      for(let j=-1;j<=1;j++)pole(.361,1.48+j*.13,.53,.043,.081,[green,yellow,red][j+1],pi/2);
      for(let j=0;j<5;j++)box(0,.38+j*.11,.424,.77,.062,.042,charcoal);
      box(0,1.89,0,1.33,.122,.99,tint);
      box(0,1.969,0,.76,.085,.67,0xe8ffd7,0,0,0,true);
      const cable=new T.CatmullRomCurve3([[.62,1.58,0],[.93,1.39,.08],[.97,.34,.11],[.76,.33,.23],[.69,1.15,.39]].map(a=>new T.Vector3(...a)));
      add(new T.TubeGeometry(cable,22,.039,7,false),0,0,0,charcoal);
      box(.69,1.18,.39,.127,.29,.134,tint,.33);
      pole(.69,1.37,.31,.032,.26,silver,-.85);
      break;
    }
    case 'arch':trestle(0);break;
    case 'door':trestle(0,3.76,rust);break;
    case 'shutter':
      for(let i=0;i<15;i++){
        box(0,.122+.24*i,0,4.19,.217,.16,i%4?steel:silver);
        for(const s of [-1,1])box(s*1.71,.122+.24*i,0,.26,.233,.19,i%2?yellow:charcoal);
      }
      break;
    case 'hoist':
      trestle(0,4.66,rust);
      for(const s of [-1,1]){
        box(s*2.23,.145,0,.63,.29,4.22,steel);
        box(s*2.02,1.22,0,.137,1.46,.39,silver);
        box(s*1.96,.56,0,.31,.48,.54,rust);
        for(const z of [-1.51,1.51])box(s*1.73,.21,z,.91,.16,.33,yellow);
      }
      break;
    case 'shed':
      for(let i=-1;i<=1;i++)trestle(3.42*i,4.71,i===0?steel:blue);
      for(const s of [-1,1]){
        box(s*2.46,2.37,0,.12,4.8,7.24,blue);
        for(let i=-10;i<=10;i++)box(s*2.53,2.38,i*.34,.08,4.64,.062,steel);
        box(s*1.35,5.18,0,2.82,.19,7.89,steel,0,0,-s*.23);
        box(s*2.4,1.13,0,.39,.24,7.26,yellow);
      }
      break;
    case 'floor':
    case 'platform':
    case 'bridge':
    case 'ramp':{
      const bridge=id==='bridge',raised=id==='platform',ramp=id==='ramp';
      const length=bridge?8:ramp?6:4,top=ramp?1.08:raised?1:.09,pitch=ramp?Math.atan(.34):0;
      const count=length*3;
      const path=z=>top-(ramp?.34*z:0);
      for(let j=0;j<count;j++){
        const z=(j+.5)/3-length/2;
        box(0,path(z)-.071,z,4,.137,.318/Math.cos(pitch),j%2?timber:honey,pitch);
      }
      for(const s of [-1,1]){
        box(1.84*s,top-.17,0,.22,.29,length/Math.cos(pitch),steel,pitch);
        box(1.86*s,top+.012,0,.14,.025,length/Math.cos(pitch),yellow,pitch);
        if(raised||bridge){
          box(1.97*s,top+.86,0,.077,.077,length,yellow);
          for(let j=0;j<=length/2;j++)box(1.97*s,top+.36,j*2-length*.5,.086,1.04,.087,steel);
        }
        if(raised||ramp){
          for(const z of [-length*.43,length*.43])box(s*1.74,path(z)*.46,z,.19,path(z),.19,charcoal);
        }
      }
      break;
    }
    case 'planter':
      box(0,.19,0,1.27,.41,.72,timber);
      box(0,.392,0,1.11,.08,.59,0x453a2f);
      for(let j=0;j<17;j++){
        const a=j*2.4;
        add(new T.ConeGeometry(.115,.67,5),.44*Math.sin(a),.55,.16*Math.cos(a),j%2?0x458139:0x78ab42,.73,a);
      }
      break;
  }
  function combine(arr){
    if(!arr.length)return null;
    const g=mergeGeometries(arr);
    for(const shape of arr)shape.dispose();
    return g;
  }
  return {body:combine(parts),glow:combine(accent)};
}

export function createBuild(scene,sim) {
  const {s,world}=sim,group=new T.Group(),models=new Map(),active=new Map();
  const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:.22});
  const led=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const lights=[new T.PointLight(0xffdfa9,0,14,1.63),new T.PointLight(0xffe6b3,0,14,1.63)];
  group.name='Outpost';group.add(...lights);scene.add(group);
  let serial=0,jackTime=0,jack=null,lastView=new T.Vector3(1e4,1e4,1e4),dirty=true;
  const distance2=o=>(sim.u.x-o.x)**2+(sim.u.y-o.y)**2+(sim.u.z-o.z)**2;
  const message=(text,ok=false)=>{sim.notify(text);return ok};
  function assemble(id) {
    if(!models.has(id))models.set(id,design(id));
    const g=new T.Group(),recipe=models.get(id);
    const m=new T.Mesh(recipe.body,finish);
    m.castShadow=m.receiveShadow=true;
    g.add(m);
    if(recipe.glow){
      g.led=new T.Mesh(recipe.glow,led);
      g.add(g.led);
    }
    if(id==='door'){
      g.shutter=assemble('shutter');
      g.add(g.shutter);
    }
    return g;
  }
  function refresh() {
    const keep=new Set();
    for(const o of s.structures){
      if(distance2(o)>72*72)continue;
      keep.add(o.uid);
      if(active.has(o.uid))continue;
      const g=assemble(o.id);
      g.position.set(o.x,o.y,o.z);g.rotation.y=o.yaw;
      g.userData.info=o;
      if(g.shutter)g.shutter.position.y=o.open?3.72:0;
      active.set(o.uid,g);group.add(g);
    }
    for(const [uid,g] of active)if(!keep.has(uid)){
      group.remove(g);active.delete(uid);
    }
    lastView.copy(sim.u);dirty=false;
  }
  function nearest(filter=()=>true) {
    let selected,range=(sim.walking?5:9)**2;
    for(const o of s.structures){
      const q=distance2(o);
      if(q<=range&&filter(o)){selected=o;range=q}
    }
    return selected;
  }
  function remove() {
    const o=nearest();
    if(!o)return message('Move closer to a placed object');
    if(o.contents&&Object.values(o.contents).some(v=>v>0))return message('Retrieve the stored cargo first');
    if(sim.winch?.anchor?.id===o.uid)sim.winch=null;
    s.structures.splice(s.structures.indexOf(o),1);
    sim.rebuild();refresh();
    return message(names.get(o.id)+' removed',true);
  }
  function interact() {
    const o=nearest(o=>interactable.includes(o.id));
    if(!o)return false;
    if(o.id==='door'){
      const occupied=[sim.r,sim.u].some(p=>{
        const dx=p.x-o.x,dz=p.z-o.z;
        const u=dx*Math.cos(o.yaw)-dz*Math.sin(o.yaw);
        const v=dx*Math.sin(o.yaw)+dz*Math.cos(o.yaw);
        return Math.abs(p.y-o.y)<2.9&&Math.abs(u)<3.1&&Math.abs(v)<(p===sim.r?2.7:.51);
      });
      if(o.open&&occupied)return message('Clear the doorway before closing',true);
      o.open=!o.open;return message(o.open?'Gate opening':'Gate closing',true);
    }
    if(o.id==='lamp'){
      o.off=!o.off;return message(o.off?'Work light off':'Work light on',true);
    }
    if(store.includes(o.id)){
      if(!o.contents||!Object.keys(o.contents).length){
        const amount=Object.values(s.samples).reduce((a,b)=>a+b,0);
        if(!amount)return message('No loose samples to store',true);
        o.contents={...s.samples};s.samples={};
        return message(amount+' samples stored',true);
      }
      let slots=sim.capacity-Object.values(s.samples).reduce((a,b)=>a+b,0),total=0;
      for(const [i,n] of Object.entries(o.contents)){
        const moved=Math.max(0,Math.min(n,slots));
        if(moved)s.samples[i]=(s.samples[i]||0)+moved;
        slots-=moved;total+=moved;o.contents[i]-=moved;
        if(o.contents[i]===0)delete o.contents[i];
      }
      return message(total?total+' samples retrieved':'Cargo bay full',true);
    }
    if(Math.hypot(o.x-sim.r.x,o.y-sim.r.y,o.z-sim.r.z)>11)return message('Bring your rig closer to the station',true);
    if(o.id==='fuel'||o.id==='power'){s.fuel=100;return message('Energy reserves replenished',true)}
    s.condition=100;s.cable=true;
    if(o.id==='shed'||o.id==='hoist')s.fuel=100;
    return message(names.get(o.id)+' · Rig serviced',true);
  }
  function use(id) {
    if(!names.has(id))return false;
    sim.tool=id;
    const fee=infinite(s)?0:cost(id);
    if(s.cash<fee)return message('Need '+fee+' credits for '+names.get(id));
    if(sim.transition||sim.swap)return message('Wait for the mechanism to finish');
    const yaw=sim.walking?sim.cameraFacing:sim.yaw;
    const placed=spans.includes(id);
    const distance=sim.walking?(placed?3.65:2.75):7.8;
    const target=at(sim.u,yaw,0,0,-distance);
    const rig=sim.r;
    const readied=()=>{s.cash-=fee;return true};
    if(['spool','repair','jack'].includes(id)&&sim.u.distanceTo(rig)>7)return message('Return to your rig first');
    if(id==='spool'){
      if(s.cable)return message('Cable ready');
      s.cable=true;return message('Spare cable fitted',readied());
    }
    if(id==='repair'){
      if(s.condition>=100)return message('Rig in good condition');
      s.condition=Math.min(100,s.condition+45);
      return message('Condition restored to '+Math.round(s.condition)+'%',readied());
    }
    if(id==='jack'){
      if(jackTime>0)return message('Jack already lifting');
      if(Math.abs(sim.speed)>1)return message('Stop before using the jack');
      // Level only the wheel pads. A nearby steep face will still need excavation.
      for(const z of [-1.72,1.72])for(const x of [-1,1]){
        const v=at(rig,sim.yaw,x,0,z);
        world.flatten(v.x,v.y,v.z,1.33);
      }
      if(!jack){jack=assemble('jack');group.add(jack)}
      jack.position.copy(at(rig,sim.yaw,1.37,0,.13));jack.rotation.y=sim.yaw;
      jack.visible=true;jackTime=1.7;sim.pitch=sim.roll=sim.speed=0;sim.vy=2.1;
      return message('Wheel pads leveled · Back out slowly',readied());
    }
    if(id==='shaft'){
      // Lower the coring tool through the last open section, up to a 15 m reach.
      const h=world.floor(target.x,target.y+.6,target.z,15.6);
      if(!Number.isFinite(h))return message('Shaft beyond reach · Work from a lower ledge');
      if(target.distanceTo(rig)<4.25)return message('Keep the shaft clear of your truck');
      if(!world.dig(target.x,h-.62,target.z,1.58))return message('No rock within reach');
      sim.impact(target.clone().setY(h),sim.mat,false,yaw);
      return message('Cored 2.2 m down · Repeat to deepen',readied());
    }
    if(id==='spade'||id==='flat'||id==='fill'||id==='smooth'){
      const d=sim.walking?1.94:5.18;
      const p=at(sim.u,yaw,0,0,-d);
      let changed=false;
      if(id==='spade')changed=world.dig(p.x,p.y+.72,p.z,1.36,p.y-.54);
      if(id==='smooth')changed=world.smooth(p.x,p.y,p.z,1.89);
      if(id==='fill'){
        if(Math.hypot(p.x-rig.x,p.y-rig.y,p.z-rig.z)<4.1)return message('Leave more room around the rig');
        changed=world.fill(p.x,p.y-1.2,p.z,1.61);
      }
      if(id==='flat'){
        for(let j=0;j<4;j++){
          const v=at(p,yaw,0,0,-j*1.22);
          changed=world.flatten(v.x,v.y,v.z,2.23)||changed;
        }
      }
      if(!changed)return message('No earth changed · Try a new position');
      return message(names.get(id)+' · Terrain reshaped',readied());
    }
    const grip=id==='mat'||id==='board';
    if(grip&&!sim.walking)target.copy(rig);
    let floor=world.floor(target.x,target.y+1.1,target.z,5.1);
    if(grip&&!sim.walking)floor=rig.y-.04;
    if(!Number.isFinite(floor)&&id!=='bridge')return message('Aim at open ground nearby');
    if(id==='bridge')floor=target.y-.051;
    if(id==='platform')floor=target.y-.07;
    if(id==='ramp')floor=target.y-.04;
    if(!placed&&target.distanceTo(rig)<2.68)return message('Give the rig a little more space');
    if(s.structures.some(o=>Math.hypot(target.x-o.x,target.z-o.z,floor-o.y)<.69))
      return message('Already occupied · Aim a little farther away');
    const uid=Date.now().toString(36)+'-'+(++serial);
    const o={uid,id,x:target.x,y:floor,z:target.z,yaw};
    s.structures.push(o);sim.rebuild();refresh();
    active.get(uid).scale.setScalar(.1);
    const hint=interactable.includes(id)?' · Use nearby to interact':'';
    return message(names.get(id)+' placed'+hint,readied());
  }
  function update(dt) {
    if(dirty||lastView.distanceToSquared(sim.u)>49)refresh();
    if(jackTime>0){
      jackTime-=dt;jack.visible=jackTime>0;
      jack.scale.y=.72+.63*Math.max(0,Math.sin(pi*jackTime/1.7));
    }
    let a,b,da=Infinity,db=Infinity;
    for(const g of active.values()){
      const o=g.userData.info;
      if(g.scale.y<.999)g.scale.setScalar(Math.min(1,g.scale.y+dt*3.5));
      if(g.shutter)g.shutter.position.y=ease(g.shutter.position.y,o.open?3.72:0,4.6,dt);
      if(g.led)g.led.visible=!o.off;
      if(o.off||!['lamp','shed','arch','hoist'].includes(o.id))continue;
      const d=distance2(o);
      if(d<da){b=a;db=da;a=o;da=d}
      else if(d<db){b=o;db=d}
    }
    for(const [i,o] of [a,b].entries()){
      const l=lights[i];
      if(o){
        const lamp=o.id==='lamp';
        l.position.set(o.x,o.y+(lamp?2.46:3.36),o.z);
        l.intensity=lamp?31:27;
      }else l.intensity=0;
    }
  }
  function dispose(){
    scene.remove(group);finish.dispose();led.dispose();
    for(const model of models.values()){
      model.body.dispose();model.glow?.dispose();
    }
  }
  return {group,update,dispose,use,remove,interact,nearest};
}
