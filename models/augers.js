import * as T from 'three';
import { Foundry,node,PI,TAU,black,iron,shadow,chrome,steel,brass } from './fabricate.js';
import {vertex,index} from './yoke.js';

// Total axial reach from gimbal and swept radius (metres).
export const HEAD_SIZE=[[3.65,1.30],[4.35,1.04],[3.45,1.65],[3.05,1.19],[2.9,1.34],[3.2,1.21],[3.9,1.17],[3.35,1.39],[4.15,1.22],[3.45,.74],[3.2,1.04],[3.25,1.1],[3.65,1.64],[3.1,1.95],[3.55,1.27]];
const flange=new T.BufferGeometry();
flange.setAttribute('position',new T.Float32BufferAttribute(vertex.map(a=>a*.0001),3));
flange.setIndex(index);
const machined=flange.toNonIndexed();machined.computeVertexNormals();

function circular(n,r,fn,start=0) {
  for(let i=0;i<n;i++) {
    const a=TAU*i/n+start;
    fn(r*Math.cos(a),r*Math.sin(a),a,i);
  }
}
export function drive(f,color) {
  f.rod([0,0,.17],[0,0,-.41],.39,iron,'metal',24);
  f.rod([0,0,-.12],[0,0,-.32],.43,color,'painted',24);
  f.rod([0,0,-.34],[0,0,-.62],.24,chrome,'bright',24);
  f.ring([0,0,-.35],.375,.054,shadow);
  f.ring([0,0,-.09],.4,.045,steel);
  circular(12,.41,(x,y,a)=>f.box([x,y,-.20],[.11,.052,.29],steel,'metal',[0,0,a]));
}
function collar(f,color){
  f.mesh(machined,steel,'bright',[0,0,-.55]);
  f.rod([0,0,-.47],[0,0,-.72],.241,iron,'metal',24);
  f.rod([0,0,-.65],[0,0,-.74],.32,color,'painted',24);
  circular(8,.462,(x,y)=>f.rod([x,y,-.47],[x,y,-.63],.053,brass,'bright',6),PI/8);
  f.ring([0,0,-.55],.59,.022,color,'painted');
}
// A helix with a trapezoidal section. Each face has a separate normal so the
// polished land catches light independently of the hardened flanks.
function helix(f,start,end,base,tip,turns,phase,cut,color) {
  const n=Math.ceil(turns*38);
  const at=t=>phase+t*turns*TAU;
  const radius=t=>base+(tip-base)*t;
  const section=[[.60,-.055],[.955,-.041],[1,-.018],[1,.018],[.965,.038],[.60,.07]];
  for(let side=0;side<5;side++){
    const p=[],ids=[];
    for(let i=0;i<=n;i++) {
      const t=i/n,a=at(t),r=radius(t);
      for(let k=0;k<=1;k++) {
        const [scale,dz]=section[side+k];
        p.push(Math.cos(a)*r*scale,Math.sin(a)*r*scale,-start-t*(end-start)+dz*(1-.62*t));
      }
      const j=i*2;
      if(i<n)ids.push(j,j+2,j+1, j+1,j+2,j+3);
    }
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ids);g.computeVertexNormals();
    f.mesh(g,side===0?color:side===4?iron:side===2?steel:chrome,side===0||side===4?'metal':'bright');
  }
  for(let i=0;i<cut;i++){
    const t=(i+.5)/cut,a=at(t),r=radius(t),sz=1-t*.7;
    const x=r*Math.cos(a),y=r*Math.sin(a),z=-start-t*(end-start);
    f.box([x*.955,y*.955,z-.04*sz],[.12*sz,.145*sz,.113*sz],shadow,'metal',[0,0,a]);
    f.box([x*.984,y*.984,z-.089*sz],[.093*sz,.107*sz,.053*sz],i%4===0?brass:chrome,'bright',[0,0,a]);
  }
}
function screw(f,i,l,r,hand,phase){
  const start=i===12?.97:.86,end=l-.24;
  const count={1:4.75,2:2.75,6:5,7:2,8:4,9:5,12:3.35,14:2.25}[i]||3.35;
  const dual=[7,14].includes(i), cylindrical=[6,7,8,14].includes(i);
  const tip=cylindrical?r*({6:.57,7:.92,8:.86,14:.61}[i]):.155;
  const tint=i===6?0xaedbea:i===14?0x4b919f:0x74828e;
  f.rod([0,0,-start+.14],[0,0,-end],r*.666,i===6?0x568395:iron,'metal',36,tip*.666);
  f.rod([0,0,-start+.18],[0,0,-start+.056],r*.79,shadow,'metal',32,r*.79);
  f.ring([0,0,-start+.063],r*.755,.035,steel,'bright');
  for(let side=0;side<(dual?2:1);side++)helix(f,start,end,r,tip,count*hand,phase+side*PI,Math.floor(Math.abs(count)*(i===6?3:7)),tint);
  if(cylindrical) {
    f.rod([0,0,-end+.06],[0,0,-end-.04],tip*.66,steel,'metal',32,tip*.68);
    circular(10,tip*.65,(x,y,a)=>f.box([x,y,-end-.048],[.19,.115,.155],chrome,'bright',[.22,0,a]));
  }
  if(i===8) {
    // Fixed-diameter guide shoes follow a long pilot screw.
    circular(4,r*.966,(x,y,a)=>{
      f.box([x,y,-l*.54],[.096,.163,l*.56],steel,'bright',[0,0,a]);
      f.box([x*1.04,y*1.04,-l*.54],[.031,.128,l*.44],brass,'metal',[0,0,a]);
    });
    for(const pos of [1.236,l*.704]){
      f.ring([0,0,-pos],r*.88,.061,shadow);
      f.ring([0,0,-pos],r*.912,.038,chrome,'bright');
    }
  }
  if(i===14){
    // Protective fluted inlet shroud for the submersible.
    for(const pos of [1.146,1.457]){
      f.ring([0,0,-pos],r*.931,.077,0x338f9f,'painted');
    }
    circular(18,r*.938,(x,y,a,k)=>{
      f.box([x,y,-1.3],[.07,.108,.32],k%3===0?brass:steel,'bright',[.22,0,a]);
    });
    circular(8,tip*.878,(x,y,a)=>{
      f.rod([x,y,-end+.264],[x,y,-end-.077],.071,0x308888,'painted',8);
      f.rod([x,y,-end-.077],[x,y,-end-.086],.047,chrome,'bright',8);
    });
  }
  if(i===7) {
    // An open intake ring supports wide sand scoops at the face.
    f.ring([0,0,-end+.033],tip*.946,.074,brass,'metal');
    circular(8,tip*.777,(x,y,a)=>{
      f.box([x,y,-end+.086],[.44,.121,.265],steel,'bright',[.35,0,a]);
      f.box([x*1.14,y*1.14,-end-.031],[.184,.16,.105],brass,'metal',[.35,0,a]);
    });
  }
  if(i===6){
    for(const offset of [0,.142])f.ring([0,0,-.782-offset],r*.771,.061,0x58c8f8,'painted');
    circular(6,tip*.776,(x,y,a)=>{
      f.rod([x,y,-end+.044],[x,y,-end-.187],.082,chrome,'bright',8,.009);
    });
  }
  f.rod([0,0,-end+.08],[0,0,-end-.053],.136,brass,'bright',10);
  f.rod([0,0,-end-.053],[0,0,-l],.137,chrome,'bright',7,.008);
}
function crusher(f,i,l,r,color){
  const hammer=i===11, diamond=i===5, large=i===13;
  const body=hammer?.52:r*.82;
  f.rod([0,0,-.69],[0,0,-1.08],.32,steel,'metal',24,body);
  f.rod([0,0,-1.08],[0,0,-l+.55],body,iron,'metal',32,body*.98);
  for(let k=0;k<3;k++)f.ring([0,0,-1.1-(l-1.8)*k/2],body,.046,k===1?color:chrome,k===1?'painted':'bright');
  if(hammer) {
    f.rod([0,0,-l+.8],[0,0,-l+.27],.44,chrome,'bright',24);
    f.rod([0,0,-l+.46],[0,0,-l+.14],r*.9,shadow,'metal',16);
    circular(8,r*.77,(x,y,a)=>f.box([x,y,-l+.16],[.48,.27,.32],steel,'bright',[0,0,a]));
    return;
  }
  const disk=l-.3;
  circular(large?20:12,body*.998,(x,y,a,k)=>{
    f.box([x,y,-(l+.57)*.5],[.052,.105,l-1.98],k%2===0?steel:iron,'metal',[0,0,a]);
    f.rod([x,y,-1.26],[x,y,-1.36],.061,chrome,'bright',6);
  });
  f.rod([0,0,-disk+.49],[0,0,-disk],body,color,'painted',40,r*.96);
  f.rod([0,0,-disk+.1],[0,0,-disk-.013],r*.96,shadow,'metal',40);
  f.ring([0,0,-disk],r*.9,.074,steel,'bright',[],40);
  const spokes=large?9:i===4?3:diamond?12:6;
  circular(spokes,r*.52,(x,y,a)=>{
    if(i===4){
      const b=[x*.27,y*.27,-disk-.18];
      f.rod([x*1.42,y*1.42,-disk+.15],b,.47,steel,'bright',18,.12);
      for(let k=0;k<5;k++){
        const t=.47+k*.191;
        f.box([x*t,y*t,-disk-.208],[.11,.314,.114],k%2?steel:chrome,'bright',[0,.14,a]);
      }
      return;
    }
    f.box([x,y,-disk-.08],[r*.76,.19,.14],iron,'metal',[0,0,a]);
    for(let k=0;k<(large?5:3);k++) {
      const t=.55+k*(large?.29:.51);
      f.box([x*t,y*t,-disk-.186],[.14,.09,.12],diamond?0x99e3ff:chrome,'bright',[0,.22,a]);
    }
  });
  circular(large?32:18,r*.93,(x,y,a,k)=>f.box([x,y,-disk-.072],[.16,.14,.22],k%2?chrome:brass,'bright',[0,.14,a]));
  f.rod([0,0,-disk],[0,0,-l],r*.26,steel,'bright',18,.09);
}
export function makeHead(parent,mats,color,i){
  const [l,r]=HEAD_SIZE[i],root=node(parent), bowl=new Foundry(root,mats), rotors=[],arms=[];
  collar(bowl,color);
  if(i===12){
    bowl.box([0,0,-.72],[2.07,.62,.33],color,'painted');
    for(const sign of [-1,1]) {
      const axle=node(root,sign*.823);
      const cutter=new Foundry(axle,mats);
      screw(cutter,i,l,.795,1,sign*PI/2);
      cutter.done();rotors.push(axle);
    }
  } else {
    if(i===10){
      screw(bowl,2,l,.89,1,0);
      circular(6,1,(x,y,a)=>{
        const arm=node(root); arm.rotation.z=a;
        const jaw=node(arm);
        const tool=new Foundry(jaw,mats);
        tool.box([.44,0,-1.06],[1.08,.165,.19],steel,'metal');
        tool.box([.93,0,-1.34],[.18,.23,.76],color,'painted');
        tool.box([.93,0,-1.743],[.19,.18,.17],chrome,'bright');
        tool.done();arms.push(jaw);
      });
    } else if([3,4,5,11,13].includes(i)) crusher(bowl,i,l,r,color);
    else screw(bowl,i,l,r,1,.75);
    rotors.push(root);
  }
  bowl.done();
  return {root,animate(spin,spread=0){
    rotors.forEach((m,k)=>m.rotation.z=spin*(k?-1:1));
    arms.forEach(m=>m.position.x=spread*.72);
    root.position.z=i===11?.09*(Math.cos(spin*4)+1):0;
  }};
}
