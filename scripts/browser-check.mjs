import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {defaultWorkspace,validate} from '../src/planner.mjs';
import {parts,clockText,instant} from '../src/time.mjs';
const origin='http://localhost:4200',target=await fetch(`http://localhost:9444/json/new?${encodeURIComponent(origin)}`,{method:'PUT'}).then(response=>response.json());
const socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise(resolve=>socket.addEventListener('open',resolve,{once:true}));
let seq=0;const pending=new Map(),errors=[];
socket.addEventListener('message',({data})=>{const message=JSON.parse(data);if(message.id){const promise=pending.get(message.id);pending.delete(message.id);message.error?promise.reject(new Error(message.error.message)):promise.resolve(message.result);}if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.text);});
const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const response=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(response.exceptionDetails)throw new Error(response.exceptionDetails.exception?.description??'Browser evaluation failed');return response.result.value;};
async function until(expression){for(let i=0;i<150;i++){if(await evaluate(expression))return;await new Promise(resolve=>setTimeout(resolve,100));}throw new Error('Timed out: '+expression);}
const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
async function upload(file){const{root}=await call('DOM.getDocument');const{nodeId}=await call('DOM.querySelector',{nodeId:root.nodeId,selector:'#import'});await call('DOM.setFileInputFiles',{nodeId,files:[file]});}
async function screenshot(name){const{data}=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});await writeFile(`/tmp/${name}.png`,Buffer.from(data,'base64'));}
try{
  await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:origin});await until(`document.querySelector('.slot')!==null`);
  const config=defaultWorkspace('2026-12-01T12:00:00Z');await writeFile('/tmp/common-hours-fixture.json',JSON.stringify(config));await upload('/tmp/common-hours-fixture.json');await until(`document.querySelector('#workspace').getAttribute('aria-busy')==='false' && document.querySelector('#date').value==='2026-12-07'`);
  await screenshot('common-hours-desktop');
  await evaluate(`document.querySelector('#duration').value='45';document.querySelector('#duration').dispatchEvent(new Event('change'));`);await until(`document.querySelector('.results-heading p:last-child')?.textContent.includes('45 minutes')`);
  await call('Page.reload');await until(`document.querySelector('.slot')!==null && document.querySelector('#duration').value==='45'`);
  const chosen=await evaluate(`document.querySelector('.slot.selected').dataset.slot`);
  const localStart=parts(instant(chosen),'America/Los_Angeles'),localEnd=parts(instant(chosen)+45*60000,'America/Los_Angeles');
  await click('[data-action="add-busy"]');await evaluate(`document.querySelector('#busy-form [name="start"]').value=${JSON.stringify(localStart.date+'T'+clockText(localStart.minute))};document.querySelector('#busy-form [name="end"]').value=${JSON.stringify(localEnd.date+'T'+clockText(localEnd.minute))};`);await click('#busy-form button[type="submit"],#busy-form .primary');
  await until(`document.querySelector('.busy-item')!==null && document.querySelector('#workspace').getAttribute('aria-busy')==='false'`);assert.equal(await evaluate(`document.querySelector('[data-slot=${JSON.stringify(chosen)}]')===null`),true);
  await click('[data-remove-busy]');await until(`document.querySelector('.busy-item')===null && document.querySelector('#workspace').getAttribute('aria-busy')==='false'`);
  await click('[data-action="add-person"]');await evaluate(`const f=document.querySelector('#person-form');f.elements.name.value='Jamie <Team>';f.elements.zone.value='Europe/Paris';f.elements.start.value='09:00';f.elements.end.value='19:00';`);await click('#person-form .primary');await until(`document.querySelectorAll('.person').length===4`);assert.ok(await evaluate(`document.querySelector('.people').textContent.includes('Jamie <Team>')`));assert.equal(await evaluate(`document.querySelectorAll('.people team').length`),0);
  await click('.person:last-of-type [data-remove]');await until(`document.querySelectorAll('.person').length===3`);
  await mkdir('/tmp/common-hours-downloads',{recursive:true});await Promise.all(['common-hours-meeting.ics','common-hours-workspace.json'].map(file=>rm('/tmp/common-hours-downloads/'+file,{force:true})));await call('Page.setDownloadBehavior',{behavior:'allow',downloadPath:'/tmp/common-hours-downloads'});
  await click('[data-action="calendar"]');await evaluate(`document.querySelector('#calendar-form [name="title"]').value='Global check-in 🌍';`);await click('#calendar-form .primary');await new Promise(resolve=>setTimeout(resolve,350));
  const ics=await readFile('/tmp/common-hours-downloads/common-hours-meeting.ics','utf8');assert.match(ics,/BEGIN:VEVENT\r\n/);assert.match(ics,/DTSTART:\d{8}T\d{6}Z/);assert.ok(ics.includes('Global check-in 🌍'));for(const line of ics.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75);
  await click('[data-action="export-workspace"]');await new Promise(resolve=>setTimeout(resolve,250));validate(JSON.parse(await readFile('/tmp/common-hours-downloads/common-hours-workspace.json','utf8')));
  await writeFile('/tmp/common-hours-invalid.json',JSON.stringify({...config,days:50}));await upload('/tmp/common-hours-invalid.json');await until(`document.querySelector('#error').textContent.includes('1–7')`);assert.equal(await evaluate(`document.querySelector('#duration').value`),'45');
  const conflict=await evaluate(`(async()=>{const storage=await import('/storage.mjs');const snapshot=await storage.load();const a=structuredClone(snapshot.config),b=structuredClone(snapshot.config);a.participants[0].name='Recovered Morgan';b.participants[0].name='Other Morgan';const results=await Promise.allSettled([storage.save(a,snapshot.revision),storage.save(b,snapshot.revision)]);return {statuses:results.map(result=>result.status),name:(await storage.load()).config.participants[0].name};})()`);
  assert.equal(conflict.statuses.filter(status=>status==='fulfilled').length,1);assert.equal(conflict.statuses.filter(status=>status==='rejected').length,1);
  await call('Page.reload');await until(`document.querySelector('.person-content strong')?.textContent===${JSON.stringify(conflict.name)}`);
  await upload('/tmp/common-hours-fixture.json');await until(`document.querySelector('#duration').value==='30' && document.querySelector('#workspace').getAttribute('aria-busy')==='false'`);
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true);await screenshot('common-hours-mobile');
  await click('[data-action="add-person"]');assert.equal(await evaluate(`document.querySelector('#person-dialog').getBoundingClientRect().width<=innerWidth`),true);await click('[data-action="close-person"]');
  assert.deepEqual(errors,[]);console.log('Browser checks passed: planning, edits, busy-time exclusion/removal, refresh recovery, escaped names, ICS/JSON exports, invalid backup recovery, conflicting-save protection and 390px layout.');
}finally{socket.close();await fetch(`http://localhost:9444/json/close/${target.id}`);}
