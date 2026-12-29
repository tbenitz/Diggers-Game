import {weatheredRock} from '../shaders/geology.js';
import {seedWorld} from './field.js';
import {meshTile,farSurface} from './mesher.js';
self.onmessage=({data:q})=>{
  if(q.type==='seed'){seedWorld(q.seed);return}
  if(q.type==='texture'){
    const data=weatheredRock();postMessage({q,data},[data.lum.buffer,data.norm.buffer]);return
  }
  if(q.type==='far'){
    const {data,patches}=farSurface(q.i,q.k,q.radius);
    postMessage({q,data,patches},Object.values(data).map(v=>v.buffer));
    return;
  }
  const data=meshTile(q.i,q.k,q.ops,q.level);
  delete q.ops;
  postMessage({q,data},data?Object.values(data).map(v=>v.buffer):[]);
};
