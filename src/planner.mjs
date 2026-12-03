import {DAY,MINUTE,zone,parts,dateValue,addDays,instant,wallToUTC} from './time.mjs';
const ensure=(condition,message)=>{if(!condition)throw new Error(message);};
const keys=(value,allowed)=>ensure(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(key=>allowed.includes(key)),'Unexpected workspace fields.');
const int=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
export function validate(value){
  keys(value,['schemaVersion','date','days','duration','viewerZone','participants']);
  ensure(value.schemaVersion===1,'Unsupported workspace version.');ensure(int(value.days,1,7),'Choose 1–7 days.');dateValue(value.date);dateValue(addDays(value.date,value.days));
  ensure(int(value.duration,15,180)&&value.duration%15===0,'Duration must be 15–180 minutes, in 15-minute steps.');zone(value.viewerZone);
  ensure(Array.isArray(value.participants)&&value.participants.length>=1&&value.participants.length<=8,'Add 1–8 people.');const ids=new Set();
  for(const person of value.participants){
    keys(person,['id','name','zone','start','end','weekdays','busy']);
    ensure(typeof person.id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(person.id)&&!ids.has(person.id),'Each person needs a unique valid ID.');ids.add(person.id);
    ensure(typeof person.name==='string'&&person.name.trim().length>=1&&person.name.length<=60&&!/[\u0000-\u001f]/u.test(person.name),'Name must be 1–60 printable characters.');zone(person.zone);
    ensure(int(person.start,0,1425)&&int(person.end,15,1440)&&person.start<person.end&&person.start%15===0&&person.end%15===0,'Working hours must be ordered quarter-hour boundaries within one local day.');
    ensure(Array.isArray(person.weekdays)&&person.weekdays.length>=1&&person.weekdays.length<=7&&new Set(person.weekdays).size===person.weekdays.length&&person.weekdays.every(day=>int(day,0,6)),'Choose unique working weekdays.');
    ensure(Array.isArray(person.busy)&&person.busy.length<=100,'At most 100 unavailable intervals per person.');const busyIds=new Set();
    for(const busy of person.busy){keys(busy,['id','start','end']);ensure(typeof busy.id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(busy.id)&&!busyIds.has(busy.id),'Unavailable intervals need unique valid IDs.');busyIds.add(busy.id);ensure(instant(busy.start)<instant(busy.end),'Unavailable interval must end after it starts.');}
  }
  return structuredClone(value);
}
export function isAvailable(person,start,end){
  if(person.busy.some(busy=>start<instant(busy.end)&&end>instant(busy.start)))return false;
  for(let time=start;time<end;time+=15*MINUTE){const local=parts(time,person.zone);if(!person.weekdays.includes(local.weekday)||local.minute<person.start||local.minute>=person.end)return false;}
  const last=parts(end-1,person.zone);return person.weekdays.includes(last.weekday)&&last.minute>=person.start&&last.minute<person.end;
}
export function plan(input){
  const config=validate(input),windowStart=wallToUTC(config.viewerZone,config.date,'00:00','earlier'),endDate=addDays(config.date,config.days),windowEnd=wallToUTC(config.viewerZone,endDate,'00:00','earlier');
  const slots=[],duration=config.duration*MINUTE;
  for(let start=Math.ceil(windowStart/(15*MINUTE))*15*MINUTE;start+duration<=windowEnd;start+=15*MINUTE){
    if(!config.participants.every(person=>isAvailable(person,start,start+duration)))continue;
    const inconvenience=config.participants.map(person=>{const local=parts(start+duration/2,person.zone);return Math.abs(local.minute-(person.start+person.end)/2)/((person.end-person.start)/2);});
    const worst=Math.max(...inconvenience),average=inconvenience.reduce((sum,value)=>sum+value,0)/inconvenience.length;
    slots.push({start:new Date(start).toISOString(),end:new Date(start+duration).toISOString(),date:parts(start,config.viewerZone).date,worst,average,score:Math.round(Math.max(0,1-worst)*100)});
  }
  return {slots,days:Array.from({length:config.days},(_,i)=>{const date=addDays(config.date,i),matches=slots.filter(slot=>slot.date===date);return {date,count:matches.length};}),windowStart:new Date(windowStart).toISOString(),windowEnd:new Date(windowEnd).toISOString()};
}
export function rankSlots(slots,mode='balanced'){
  ensure(['balanced','earliest'].includes(mode),'Unsupported ranking.');
  return [...slots].sort((a,b)=>mode==='earliest'?a.start.localeCompare(b.start):a.worst-b.worst||a.average-b.average||a.start.localeCompare(b.start));
}
export function defaultWorkspace(now=new Date().toISOString()){
  const today=parts(instant(now),'America/Los_Angeles').date,weekday=new Date(today+'T00:00:00Z').getUTCDay(),date=addDays(today,(8-weekday)%7||7);
  return {schemaVersion:1,date,days:5,duration:30,viewerZone:'America/Los_Angeles',participants:[
    {id:'morgan',name:'Morgan',zone:'America/Los_Angeles',start:480,end:960,weekdays:[1,2,3,4,5],busy:[]},
    {id:'sam',name:'Sam',zone:'America/New_York',start:540,end:1020,weekdays:[1,2,3,4,5],busy:[]},
    {id:'alex',name:'Alex',zone:'Europe/London',start:540,end:1080,weekdays:[1,2,3,4,5],busy:[]}
  ]};
}
