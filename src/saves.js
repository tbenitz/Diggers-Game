// Keep a single transaction per slot. OPFS mirrors only the differences for recovery.
const db = new Promise((resolve,reject)=>{
 const r=indexedDB.open('burrow-range',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('worlds');
 r.onsuccess=()=>resolve(r.result);
 r.onerror=()=>reject(r.error);
}).catch(()=>null);
async function file(key,create){
 const root=await navigator.storage.getDirectory();
 return root.getFileHandle('burrow-'+key+'.json',{create});
}
async function read(key) {
 const d=await db;
 if(d)try{
  const v=await new Promise((resolve,reject)=>{
   const r=d.transaction('worlds').objectStore('worlds').get(key);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  if(v)return v;
 }catch{}
 try{return JSON.parse(await (await (await file(key,false)).getFile()).text())}catch{return null}
}
export const restore=async key=>{await queue.catch(()=>{});return read(key)};
let queue=Promise.resolve();
export function save(key,value){
 const snapshot=structuredClone(value);
 queue=queue.catch(()=>{}).then(async()=>{
  const d=await db;
  let stored=false;
  if(d)try{
   await new Promise((resolve,reject)=>{
    const tx=d.transaction('worlds','readwrite');tx.objectStore('worlds').put(snapshot,key);
    tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error);
   });stored=true;
  }catch{}
  try{
   const stream=await (await file(key,true)).createWritable();
   await stream.write(JSON.stringify(snapshot));await stream.close();stored=true;
  }catch{}
  if(!stored)throw Error('Save storage is unavailable in this browser.');
 });
 return queue;
}
