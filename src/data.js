// Width is the radius of the swept working envelope, including fractured rock.
export const heads = [
 // name, radius, cutting torque, free rpm, steering allowance, preferred geology
 ['Spiral auger',2.38,1,228,1,[0,2,3]],
 ['Tapered lance',2.12,1.06,294,.81,[2,4]],
 ['Wide cone',2.95,.82,178,.89,[0,1,2]],
 ['Carbide cutter',2.34,1.08,201,.94,[4,5,6]],
 ['Boulder crusher',2.56,.94,128,.83,[3,6]],
 ['Diamond crown',2.23,1.26,340,.86,[6,9]],
 ['Ice auger',2.26,.97,263,.95,[7,8]],
 ['Sand impeller',2.65,1.14,238,.87,[1,3]],
 ['Level borer',2.49,1.22,185,.46,[4,5]],
 ['Micro drill',1.19,1.45,396,1.32,[5,9]],
 ['Expandable reamer',2.09,.92,191,.91,[2,5]],
 ['Hammer cutter',2.22,1.02,136,.95,[4,6]],
 ['Twin augers',3.08,.89,218,.82,[0,2,7]],
 ['Industrial TBM',3.68,.8,92,.53,[4,5,6]],
 ['Submersible',2.51,.96,217,.9,[1,8]]
];
export const rocks = [
 // hardness, traction, cargo, value
 [.55,.99,'Soil',1],[.6,.6,'Sand',2],[.83,.58,'Clay',3],[.9,.83,'Gravel',4],
 [1.05,1,'Sandstone',6],[1.21,.97,'Limestone',9],[1.9,.93,'Granite',12],
 [1.38,.83,'Permafrost',5],[1.05,.34,'Ice',4],[1.64,.91,'Metal ore',29]
];
export const trucks=[
 ['Pioneer','A balanced four-wheel rig for your first pass through the mountain.',1,1,1,1,'#ee9226'],
 ['Mole','Short wheelbase, armored cab and extra grip for confined passages.',.83,1.08,1.25,.92,'#bd492e'],
 ['Expedition','A fast survey truck with long-range optics and extra cargo space.',1.19,.93,.94,1.28,'#b7c8bb'],
 ['Behemoth','Six driven wheels and a high-torque powertrain for heavy rock.',.76,1.34,.76,1.16,'#daad40']
];
export const modes=[
 ['Creative sandbox','Unlimited credits, equipment and construction.'],
 ['Expedition','Collect specimens and sell rock to outfit your fleet.'],
 ['Survival exploration','Keep an eye on fuel, cutting edges and repairs.'],
 ['Treasure hunter','Search for rare specimens with an enhanced scanner.'],
 ['Tunnel builder','Connect chambers and extend a 250 m passage.'],
 ['Relaxed exploration','Unlimited supplies, lower speed and extra traction.']
];
export const upgrades=[
 ['engine','Turbo diesel','30% more torque and speed',280],
 ['motor','High-output motor','35% faster cutting',420],
 ['hydro','Long-throw rams','More reach and tilt',240],
 ['tire','Oversize tires','Extra clearance and traction',270],
 ['springs','Long-travel springs','Climb taller ledges',200],
 ['frame','Reinforced chassis','Reduced impact damage',200],
 ['roof','Floodlight array','Longer, brighter light beam',160],
 ['winch','Double reduction','Stronger recovery pull',240],
 ['cable','Extension spool','Cable reaches 65 meters',130],
 ['cargo','Cargo kit','Double sample capacity',250],
 ['cool','Cooling loop','Reduces bit wear',165],
 ['seal','Deep fording','Sealed drive for submerged travel',450],
 ['six','Tandem axle','Rear axle for steep climbs',550],
 ['tracked','Crawler tracks','Strong grip on loose ground',660],
 ['radar','Survey suite','Terrain, cave and mineral ranges',350],
 ['drone','Survey drone','Free flight around the rig',180],
 ['power','Auxiliary supply','Doubles fuel endurance',180]
];
export const gear=[
 ['anchor','Recovery anchor'],['mat','Recovery mat'],['board','Traction boards'],['jack','Portable jack'],
 ['spade','Dig by hand'],['repair','Repair kit'],['spool','Replace cable'],['lamp','Work light'],['crate','Equipment crate'],
 ['flag','Survey marker'],['fill','Backfill'],['smooth','Smooth ground'],['flat','Grade road'],['shaft','Vertical shaft'],
 ['bench','Workbench'],['service','Repair station'],['rack','Storage rack'],['power','Charging station'],['fuel','Fuel station'],
 ['hoist','Garage lift'],['seat','Bench seat'],['platform','Observation deck'],['arch','Tunnel supports'],
 ['bridge','Bridge span'],['ramp','Access ramp'],['door','Sliding gate'],['planter','Planter'],['floor','Flooring'],['shed','Field garage']
];
export const bindings={
 forward:['KeyW','Drive / walk'],reverse:['KeyS','Reverse'],left:['KeyA','Left'],right:['KeyD','Right'],
 boost:['ShiftLeft','Boost / sprint'],brake:['Space','Brake / jump'],crouch:['ControlLeft','Crouch'],
 drill:['KeyF','Drill on / off'],lower:['KeyQ','Aim down'],raise:['KeyE','Aim up'],level:['KeyX','Center drill'],
 swingL:['KeyJ','Swing left'],swingR:['KeyK','Swing right'],lift:['KeyI','Raise mount'],drop:['KeyU','Lower mount'],
 extend:['BracketRight','Extend'],retract:['BracketLeft','Retract'],power:['KeyP','Drill power'],expand:['KeyO','Expand reamer'],
 heads:['KeyR','Attachments'],exit:['KeyG','Enter / exit'],winch:['KeyT','Winch / hook'],reel:['KeyY','Reel in'],slack:['KeyN','Pay out'],
 interact:['KeyC','Collect / use'],build:['KeyB','Equipment & build'],place:['KeyZ','Repeat tool'],radar:['KeyH','Instruments'],
 light:['KeyL','Lights'],map:['KeyM','Survey map'],view:['KeyV','Change camera'],drone:['Digit0','Drone'],hud:['KeyTab','Hide HUD'],
 pause:['Escape','Pause'],reset:['Backspace','Recover rig'],guide:['Slash','Field guide'],garage:['Digit1','Workshop']
};
export const fresh=(mode,rig)=>({
 version:1,mode,rig,seed:721,owned:[rig],bits:[0,1,2],head:0,up:[],cash:300,condition:100,fuel:100,
 paint:{},edits:[],structures:[],collected:[],known:[],samples:{},records:[],found:[],survey:[],distance:0,bore:0,cable:true
});
export function unlocked(s,id){return s.up.includes(id)}
export function infinite(s){return [0,4,5].includes(s.mode)}
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export const ease=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
export const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
