import {validate} from './planner.mjs';
const open=()=>new Promise((resolve,reject)=>{const request=indexedDB.open('common-hours',1);request.onupgradeneeded=()=>request.result.createObjectStore('workspace');request.onerror=()=>reject(request.error);request.onsuccess=()=>resolve(request.result);request.onblocked=()=>reject(new Error('Close another open version of this app and reload.'));});
export async function load(){const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('workspace','readonly'),request=tx.objectStore('workspace').get('current');let value;request.onsuccess=()=>{value=request.result;};tx.oncomplete=()=>{try{if(value&&(!Number.isInteger(value.revision)||value.revision<1))throw new Error('Stored workspace revision is invalid.');resolve(value?{config:validate(value.config),revision:value.revision}:null);}catch(error){reject(error);}};tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
export async function save(config,expectedRevision){
  config=validate(config);const db=await open();
  try{return await new Promise((resolve,reject)=>{const tx=db.transaction('workspace','readwrite'),store=tx.objectStore('workspace'),read=store.get('current');let next,error;
    read.onsuccess=()=>{const actual=read.result?.revision??0;if(actual!==expectedRevision){error=new Error('Another tab saved changes. Reload to recover its latest workspace before editing.');tx.abort();return;}next=actual+1;store.put({config,revision:next},'current');};
    tx.oncomplete=()=>resolve(next);tx.onabort=()=>reject(error??tx.error??new Error('The workspace save was aborted.'));tx.onerror=()=>{};
  });}finally{db.close();}
}
