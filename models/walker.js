import {Foundry,node,palette,release,PI,black,chrome,shadow,steel,iron} from './fabricate.js';

// Padded survey suit with articulated gloves, knee guards and a sealed visor.
export function createWalker(){
  const root=node(),mats=palette(),hips=node(root,0,.911,0);
  const suit=0xcd6729,cloth=0x343d48,reflector=0xdadbae;
  const torso=node(hips),f=new Foundry(torso,mats);
  f.oval([0,.026,0],[.181,.121,.123],cloth,'rubber');
  f.rod([0,.069,0],[0,.421,0],.169,suit,'rubber',12,.218);
  f.oval([0,.422,0],[.228,.11,.202],suit,'rubber');
  f.rod([0,.073,0],[0,.142,0],.179,shadow,'rubber',14,.183);
  f.box([0,.112,-.174],[.094,.057,.024],steel,'bright');
  f.rod([0,.25,0],[0,.283,0],.199,reflector,'rubber',12,.204);
  f.box([0,.336,.209],[.302,.421,.162],shadow,'rubber');
  f.box([0,.356,.296],[.251,.302,.037],suit,'painted');
  f.box([0,.307,.321],[.141,.091,.021],iron);
  f.box([0,.464,.321],[.233,.033,.014],reflector,'rubber');
  for(let k=0;k<3;k++)f.box([-.046+.044*k,.321,.339],[.022,.029,.013],k===0?0xddeeff:black,k===0?'lcd':'metal');
  f.rod([0,.435,0],[0,.595,0],.098,black,'rubber',12);
  f.ring([0,.507,0],.114,.03,shadow,'rubber',[PI/2,0,0],16,5);
  for(const s of [-1,1]) {
    f.rod([s*.151,.484,.109],[s*.124,.423,-.164],.037,black,'rubber',8);
    f.rod([s*.12,.428,-.162],[s*.085,.149,-.151],.031,shadow,'rubber',8);
    f.box([s*.174,.122,.039],[.074,.134,.108],iron,'rubber');
    f.rod([s*.165,.218,.216],[s*.165,.426,.216],.057,steel,'metal',8);
  }
  f.rod([-.112,.504,.173],[-.144,.783,.219],.007,black);
  f.done();
  const head=node(torso,0,.635,0),hat=new Foundry(head,mats);
  hat.oval([0,.021,0],[.138,.152,.137],shadow,'rubber');
  hat.oval([0,.024,-.064],[.119,.086,.108],0x385b66,'bright');
  hat.oval([0,.103,.003],[.158,.104,.157],0xffac2b,'painted');
  hat.oval([0,.087,-.042],[.174,.019,.179],0xe28523,'painted');
  hat.rod([0,.122,-.138],[0,.122,-.194],.042,iron,'metal',12);
  hat.rod([0,.122,-.196],[0,.122,-.199],.033,0xffffff,'lamp',12);
  for(const s of [-1,1])hat.oval([s*.137,.008,0],[.036,.069,.057],black,'rubber');
  hat.done();
  const limbs=[];
  for(const s of [-1,1]){
    const shoulder=node(torso,s*.224,.433),arm=new Foundry(shoulder,mats);
    arm.oval([0,-.02,0],[.093,.103,.106],suit,'rubber');
    arm.rod([0,0,0],[0,-.291,0],.088,suit,'rubber',10,.065);
    arm.rod([0,-.119,0],[0,-.16,0],.083,reflector,'rubber',10);
    arm.oval([0,-.274,0],[.071,.08,.075],cloth,'rubber');
    arm.done();
    const elbow=node(shoulder,0,-.282),lower=new Foundry(elbow,mats);
    lower.rod([0,-.007,0],[0,-.258,0],.069,suit,'rubber',10,.052);
    lower.rod([0,-.195,0],[0,-.262,0],.061,black,'rubber',10,.063);
    lower.oval([0,-.308,0],[.053,.082,.065],shadow,'rubber');
    lower.oval([-s*.035,-.288,-.045],[.028,.047,.025],black,'rubber');
    lower.done();
    const thigh=node(hips,.103*s,0,0),leg=new Foundry(thigh,mats);
    leg.rod([0,-.021,0],[0,-.399,0],.106,cloth,'rubber',12,.084);
    leg.box([s*.087,-.211,0],[.066,.153,.137],iron,'rubber');
    leg.box([s*.097,-.156,0],[.067,.036,.146],shadow,'rubber');
    leg.oval([0,-.401,0],[.087,.088,.088],black,'rubber');
    leg.done();
    const knee=node(thigh,0,-.399,0),boot=new Foundry(knee,mats);
    boot.rod([0,.01,0],[0,-.349,0],.083,cloth,'rubber',12,.068);
    boot.oval([0,-.009,-.069],[.078,.098,.039],iron);
    boot.rod([0,-.129,0],[0,-.163,0],.086,reflector,'rubber',12);
    boot.rod([0,-.226,0],[0,-.418,0],.083,black,'rubber',10,.084);
    boot.oval([0,-.397,-.047],[.091,.072,.149],black,'rubber');
    boot.box([0,-.455,-.047],[.168,.037,.259],shadow,'rubber');
    boot.done();limbs.push({s,shoulder,elbow,thigh,knee});
  }
  function update({time=0,speed=0,crouch=0,carry=false,jump=false,lights=false}={}){
    const gait=Math.min(1,Math.abs(speed)*.42),a=time*(6.1+Math.min(6,Math.abs(speed))*.921);
    hips.position.y=.871-.32*crouch+gait*.034*Math.cos(a*2);
    torso.rotation.x=-.053-.332*crouch-.102*gait;
    torso.rotation.y=.102*gait*Math.sin(a);
    head.rotation.x=-torso.rotation.x*.75;
    mats.lamp.emissiveIntensity=lights?3:0;
    for(const {s,shoulder,elbow,thigh,knee} of limbs) {
      const walk=Math.sin(a)*s*gait;
      shoulder.rotation.z=s*(.121+(jump?.63:0));
      shoulder.rotation.x=s===1&&carry?.88:-walk*.45-.14;
      elbow.rotation.x=s===1&&carry?.675:.386+gait*.22;
      thigh.rotation.x=.079+walk*.531+.88*crouch+(jump?.573:0);
      knee.rotation.x=-.126-Math.max(0,Math.cos(a)*s)*gait*.827-1.592*crouch-(jump?.763:0);
    }
  }
  update();
  return {root,update,dispose:()=>release(root,mats)};
}
