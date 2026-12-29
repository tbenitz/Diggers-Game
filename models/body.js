import { Foundry,node,badge,PI,TAU,black,iron,shadow,chrome,steel,brass } from './fabricate.js';
const sides=[-1,1],half=PI/2;
const ids=['PNR','ML','EX','BHM'];
function armor(f,s,z,painted,color,dual){
  const width=dual?.69:0;
  const a=z-.76-width,b=z+.76;
  const profile=[[a,.78],[a,1.10],[a+.32,1.423],[b-.32,1.423],[b,1.1],[b,.78],[b-.124,.78],[b-.124,1.025],[b-.37,1.288],[a+.37,1.288],[a+.124,1.025],[a+.124,.78]];
  f.plate(s*1.031,.466,profile,painted?color:iron,painted?'painted':'metal',.017);
  f.plate(s*1.268,.023,profile,shadow,'rubber',.008);
  for(const [p,y] of [[a+.06,.885],[a+.123,1.118],[a+.39,1.36],[(a+b)/2,1.36],[b-.39,1.36],[b-.123,1.118],[b-.06,.885]]) {
    f.rod([s*1.281,y,p],[s*1.301,y,p],.023,steel,'bright',6);
  }
  f.box([s*1.048,.637,b-.063],[.347,.363,.036],black,'rubber',[.15,0,0]);
}
function windshield(f,paint,h,front,back,type){
  const lower=1.666,glass=0x466784;
  const ang=Math.atan2(-1.17-front,h-lower);
  const size=Math.hypot(1.17+front,h-lower);
  f.box([0,(lower+h)/2,(-1.17+front)/2],[1.803,size,.025],glass,'glass',[-ang,0,0]);
  f.box([0,(lower+h)/2,back],[1.791,h-lower,.024],glass,'glass');
  const shape=[[-1.161,lower],[front,h],[back,h],[back,lower]];
  for(const s of sides){
    f.plate(.905*s,.019,shape,glass,'glass',0);
    f.rod([.926*s,lower-.02,-1.185],[.907*s,h+.021,front],.062,paint,'painted',8);
    f.box([.911*s,(lower+h)/2,back],[.129,h-lower+.04,.125],paint,'painted');
    f.box([.91*s,(lower+h)/2,.247],[.068,h-lower+.04,.077],shadow);
    f.box([.91*s,lower,(-1.17+back)/2],[.119,.051,back+1.17],black,'rubber');
    f.rod([.89*s,lower+.02,-1.189],[.23*s,lower+.051,-1.202],.017,black,'rubber',6);
    f.rod([.34*s,lower+.025,-1.218],[.649*s,lower+.062,-1.214],.009,black,'rubber',6);
    if(type===1) {
      for(let k=1;k<4;k++)f.rod([s*(.898-k*.004),lower+.117*k,-1.185+(front+1.17)*k*.117/(h-lower)],[s*(.898-k*.004),lower+.117*k,back],.023,shadow);
    }
  }
  f.box([0,h,(back+front)/2],[1.794,.051,back-front],black,'rubber');
  if(type!==2)f.rod([0,lower,-1.186],[0,h,front],.03,shadow);
}
function nose(f,color,type){
  const mole=type===1;
  const tint=mole?shadow:color;
  const top=mole?1.533:1.6;
  f.plate(0,1.965,[[-2.456,.921],[-2.456,1.234],[-2.292,top-.111],[-1.21,top],[-.922,1.37],[-.922,.921]],color,'painted',.031);
  f.plate(0,1.275,[[-2.316,top-.104],[-2.256,top-.047],[-1.248,top+.049],[-1.162,top-.023]],tint,mole?'metal':'painted',.012);
  f.box([0,1.197,-2.472],[1.28,.364,.076],black);
  for(let j=0;j<6;j++)f.box([0,1.049+.053*j,-2.522],[1.269,.024,.035],j===5?steel:iron,'metal');
  f.box([0,top+.014,-1.71],[.664,.098,.561],shadow,'metal',[-.088,0,0]);
  for(let j=0;j<5;j++)f.box([0,top+.036+j*.01,-1.946+j*.102],[.535,.044,.045],iron,'metal');
  for(const s of sides) {
    f.box([.811*s,1.253,-2.417],[.445,.32,.176],shadow);
    for(let j=0;j<2;j++) {
      const x=(.721+j*.18)*s;
      if(type===0||type===3){
        f.rod([x,1.253,-2.499],[x,1.253,-2.537],.086,steel,'bright',16);
        f.rod([x,1.253,-2.539],[x,1.253,-2.546],.07,0xffebd3,'lamp',18);
      } else f.box([x,1.253,-2.523],[.149,.122,.043],0xffebd3,'lamp');
    }
    f.box([.812*s,1.392,-2.519],[.379,.033,.019],0xff9023,'amber');
    f.rod([.697*s,.921,-2.547],[.697*s,1.48,-2.547],.042,iron);
    f.rod([.697*s,1.48,-2.547],[1.138*s,1.48,-2.44],.042,iron);
    f.rod([1.138*s,1.48,-2.44],[1.138*s,1.08,-2.389],.042,iron);
    f.box([s*.864,1.532,-1.516],[.223,.099,.477],shadow);
    for(let j=0;j<5;j++)f.box([s*.864,1.586,-1.717+j*.088],[.181,.025,.041],iron);
    f.box([s*.91,1.471,-2.109],[.164,.059,.186],steel);
    f.box([s*1.164,1.165,-2.398],[.151,.086,.047],0xfb771e,'amber');
  }
}
function lamps(f,top,z,type,color){
  const count=type===1?6:type===2?5:4;
  f.box([0,top+.067,z],[1.933,.052,.139],iron);
  for(let k=0;k<count;k++){
    const x=1.614*(k/(count-1)-.5), y=top+.159;
    if(type===0||type===2){
      f.rod([x,y,z+.099],[x,y,z-.084],.117,shadow,'metal',16,.128);
      f.rod([x,y,z-.084],[x,y,z-.097],.105,0xf9f6d9,'lamp',16);
      for(let j=-1;j<=1;j++)f.box([x+j*.046,y,z-.1],[.009,.181,.009],shadow);
    } else {
      f.box([x,y,z],[.27,.144,.189],shadow);
      f.box([x,y,z-.098],[.241,.102,.013],0xefefdc,'lamp');
    }
  }
  for(const s of sides){
    f.rod([s*.711,top,.311],[s*.711,top+.08,.311],.084,black,'rubber',12);
    f.rod([s*.711,top+.08,.311],[s*.711,top+.189,.311],.074,0xf68618,'amber',12,.064);
  }
}
function equipment(f,s,color,type) {
  for(let j=0;j<2;j++){
    const z=1.305+j*.751;
    f.box([s*.782,1.493,z],[.469,.493,.723],shadow);
    f.box([s*.817,1.55,z],[.501,.374,.665],type===2?color:iron,type===2?'painted':'metal');
    f.box([s*1.065,1.562,z],[.032,.309,.63],steel);
    f.box([s*1.089,1.562,z],[.019,.261,.563],iron);
    f.box([s*1.104,1.589,z],[.033,.092,.156],black);
    f.box([s*1.124,1.603,z],[.022,.033,.103],chrome,'bright');
    for(const dir of sides)f.box([s*1.113,1.444,z+.222*dir],[.04,.039,.077],chrome,'bright');
  }
  if(type===2){
    f.box([s*.815,2.01,1.633],[.462,.556,1.547],color,'painted');
    f.box([s*1.051,2.025,1.633],[.034,.399,1.417],0x155666,'painted');
    for(let k=0;k<2;k++)f.box([s*1.073,2.08,1.307+.687*k],[.031,.182,.53],black);
    f.box([s*.799,2.311,1.633],[.614,.083,1.599],iron);
  } else if(type===3||type===1){
    const tank=type===3?0x8e9498:iron;
    f.rod([s*.805,1.921,.994],[s*.805,1.921,2.294],.198,tank,'metal',16);
    for(const z of [1.04,1.322,1.97,2.254])f.ring([s*.805,1.921,z],.201,.022,shadow,'metal',[0,0,0],14,5);
    f.rod([s*.805,1.921,2.294],[s*.805,1.921,2.411],.106,brass,'bright',8);
  } else {
    // Two pressed-steel jerry cans and the equipment box.
    for(let k=0;k<2;k++){
      const z=1.75+.319*k;
      f.plate(s*.804,.271,[[z-.106,1.747],[z-.106,2.111],[z+.022,2.174],[z+.107,2.163],[z+.107,1.747]],0x9c432b,'painted',.023);
      for(const dir of sides)f.rod([s*.962,1.789,z-.092*dir],[s*.962,2.101,z+.092*dir],.012,0xce6332,'painted',5);
      f.box([s*.805,1.97,z],[.357,.045,.274],black,'rubber');
      f.rod([s*.805,2.126,z-.068],[s*.805,2.195,z-.068],.046,black,'metal',8);
    }
    f.box([s*.813,1.827,1.261],[.412,.184,.418],0x706b48,'painted');
    f.box([s*.813,1.926,1.261],[.425,.022,.432],shadow);
  }
}
function bed(root,f,mats,color,type){
  const expedition=type===2;
  const y=expedition?2.31:1.69;
  f.box([0,1.016,1.649],[2.103,.253,1.653],color,'painted');
  f.box([0,1.155,1.649],[1.451,.067,1.55],shadow,'metal');
  for(let k=0;k<7;k++)f.box([(k-3)*.119,1.196,1.649],[.059,.021,1.711],steel);
  for(const s of sides) {
    equipment(f,s,color,type);
    f.box([s*.786,1.299,2.42],[.572,.696,.139],color,'painted');
    f.box([s*.947,1.301,2.497],[.169,.638,.064],black);
    for(let k=0;k<4;k++){
      f.box([s*.947,1.089+k*.145,2.542],[.126,.121,.029],k===3?0xff9518:k===1?0xd2d8db:0xc92821,k===3?'amber':k===1?'bright':'tail');
    }
    f.box([s*.686,1.529,2.5],[.289,.099,.036],iron);
    for(let k=0;k<5;k++)f.box([s*(.578+k*.053),1.53,2.526],[.028,.088,.016],0xfac245,'painted',[0,0,.343]);
    f.rod([s*.592,1.17,.917],[s*.592,1.17,2.339],.025,chrome,'bright');
    if(expedition)f.box([s*.807,1.985,2.419],[.511,.62,.118],color,'painted');
  }
  if(expedition) {
    f.box([0,2.308,1.643],[1.981,.104,1.44],color,'painted');
    f.rod([0,2.345,1.532],[0,2.496,1.532],.353,shadow,'metal',18);
    f.oval([0,2.497,1.532],[.291,.151,.291],0xf5f4eb,'painted');
  }
  const gate=node(root,0,1.116,2.46),g=new Foundry(gate,mats);
  const h=y-1.116;
  g.box([0,h/2,0],[1.012,h,.1],shadow);
  g.box([0,h*.5,.064],[.957,h-.094,.043],color,'painted');
  g.box([0,h-.113,.09],[.256,.072,.036],black);
  g.box([0,h-.101,.112],[.166,.018,.024],chrome,'bright');
  if(expedition)g.box([0,.572,.105],[.811,.253,.047],0x184651);
  for(const dir of sides)g.rod([dir*.29,0,.062],[dir*.464,0,.062],.041,steel,'bright',8);
  g.done();
  badge(gate,'B U R R O W',0,.207,.091,.836,.155,0,'','#1c242a');
  return gate;
}
export function coachwork(root,f,mats,color,type,opts) {
  const mole=type===1,heavy=type===3,exp=type===2;
  const h=mole?2.136:heavy?2.461:exp?2.352:2.284;
  const front=mole?-.746:heavy?-1.019:-.831,back=exp?.901:.681;
  nose(f,color,type);
  windshield(f,color,h,front,back,type);
  f.box([0,1.127,-.154],[1.903,.166,1.926],iron);
  f.box([0,1.42,back],[1.921,.588,.149],color,'painted');
  f.plate(0,1.941,[[front-.07,h-.021],[front+.009,h+.083],[back,h+.083],[back+.057,h-.033]],color,'painted',.016);
  lamps(f,h+.081,front+.116,type,color);
  for(const s of sides) {
    const label=String(opts.decal||opts.name||ids[type]+'  •  0'+(type+1)).slice(0,18).toUpperCase();
    f.plate(s*.915,.139,[[-1.136,.872],[-1.174,1.65],[back,1.65],[back,.893]],color,'painted',.021);
    f.plate(s*1.001,.038,[[-.928,.894],[-.944,1.608],[.199,1.608],[.199,.893]],shadow,'metal',.006);
    f.plate(s*1.025,.026,[[-.912,.916],[-.929,1.59],[.177,1.59],[.177,.917]],color,'painted',.006);
    f.box([s*1.049,1.547,.019],[.036,.056,.207],black);
    f.box([s*1.077,1.55,.019],[.033,.021,.116],steel);
    f.box([s*1.044,1.309,-.423],[.012,.271,.843],mole?0x723125:0x23303b,'painted');
    badge(root,label,1.056*s,1.31,-.423,.759,.205,s*half);
    if(opts.panels!==false){
      f.plate(s*1.04,.056,[[-.896,.888],[-.864,1.115],[.09,1.084],[.193,.89]],iron,'metal',.009);
      for(let i=0;i<5;i++)f.rod([1.069*s,.961,-.737+i*.181],[1.084*s,.961,-.737+i*.181],.016,steel,'bright',6);
    }
    f.rod([s*.958,1.624,-.874],[s*1.196,1.788,-.871],.026,iron);
    f.box([s*1.194,1.889,-.842],[.173,.258,.104],shadow,'rubber',[0,s*.226,0]);
    f.box([s*1.194,1.889,-.787],[.143,.219,.012],steel,'bright',[0,s*.226,0]);
    if(opts.cage!==false){
      f.line([[s*1.02,1.124,-1.174],[s*1.007,1.66,-1.171],[s*.969,h+.146,front],[s*.954,h+.146,back],[s*1.008,1.744,.882],[s*1.022,1.523,1.019]],.041,shadow,'metal',8,16);
      f.rod([s*1.011,.849,-1.126],[s*1.044,.849,1.117],.048,steel,'metal',8);
    }
    if(heavy||s===1&&!exp){
      f.rod([1.058*s,1.31,.804],[1.058*s,h+.182,.804],.086,shadow,'metal',13);
      f.rod([1.058*s,1.734,.804],[1.058*s,h+.033,.804],.102,steel,'bright',14);
      for(let k=0;k<6;k++)f.ring([1.058*s,1.771+(h-1.786)*k/5,.804],.103,.009,iron,'metal',[half,0,0],14,4);
      f.rod([1.058*s,h+.125,.804],[1.058*s,h+.246,.916],.074,iron,'metal',12,.083,true);
    }
    armor(f,s,-1.695,!mole,color,false);
    armor(f,s,opts.six?1.925:1.699,!mole,color,opts.six);
    if(mole)for(let k=0;k<3;k++)f.plate(s*1.136,.115,[[.36+k*.205,1.133],[.41+k*.205,1.574],[.537+k*.205,1.574],[.501+k*.205,1.133]],shadow,'metal',.015);
  }
  if(exp){
    f.rod([-.724,2.345,1.416],[-.731,2.884,1.535],.009,steel);
    f.oval([-.731,2.884,1.535],[.024,.035,.024],0xe63a26,'tail',8);
  }
  return bed(root,f,mats,color,type);
}
