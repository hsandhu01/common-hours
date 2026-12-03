export const DAY=86400000, MINUTE=60000;
const formatters=new Map();
const ensure=(condition,message)=>{if(!condition)throw new Error(message);};
export function zone(value){
  ensure(typeof value==='string'&&value.length<=80&&(value==='UTC'||/^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)+$/.test(value)),'Use a valid IANA time zone.');
  try{new Intl.DateTimeFormat('en',{timeZone:value}).format(0);}catch{throw new Error(`Unsupported time zone: ${value}`);}return value;
}
export function parts(instant,timeZone){
  if(!formatters.has(timeZone))formatters.set(timeZone,new Intl.DateTimeFormat('en-CA',{timeZone:zone(timeZone),year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
  const values=Object.fromEntries(formatters.get(timeZone).formatToParts(instant).map(item=>[item.type,item.value]));
  const date=`${values.year}-${values.month}-${values.day}`;
  return {date,minute:Number(values.hour)*60+Number(values.minute),weekday:new Date(date+'T00:00:00Z').getUTCDay()};
}
export function dateValue(value){
  ensure(typeof value==='string'&&/^20\d\d-\d\d-\d\d$/.test(value),'Date must be YYYY-MM-DD in 2000–2099.');
  const ms=Date.parse(value+'T00:00:00Z');ensure(Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value,'Invalid calendar date.');return ms;
}
export function clock(value){
  ensure(typeof value==='string'&&/^\d\d:\d\d$/.test(value),'Time must be HH:MM.');
  const [h,m]=value.split(':').map(Number);ensure(h<24&&m<60,'Invalid clock time.');return h*60+m;
}
export function clockText(value){return `${String(Math.floor(value/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`;}
export function addDays(date,count){return new Date(dateValue(date)+count*DAY).toISOString().slice(0,10);}
export function instant(value){
  ensure(typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value),'Instant must be an ISO UTC timestamp.');
  const ms=Date.parse(value);ensure(Number.isFinite(ms)&&new Date(ms).toISOString().replace('.000Z','Z')===value.replace('.000Z','Z'),'Invalid instant.');return ms;
}
export function possibleInstants(timeZone,date,time){
  zone(timeZone);const target=dateValue(date)+clock(time)*MINUTE,offsets=new Set();
  // Sample both sides of a modern offset transition; then verify every candidate.
  for(let hour=-36;hour<=36;hour+=6){const probe=target+hour*60*MINUTE,local=parts(probe,timeZone);offsets.add(Date.parse(local.date+'T00:00:00Z')+local.minute*MINUTE-probe);}
  return [...offsets].map(offset=>target-offset).filter(candidate=>{const value=parts(candidate,timeZone);return value.date===date&&value.minute===clock(time);}).sort((a,b)=>a-b);
}
export function wallToUTC(timeZone,date,time,choice='reject'){
  ensure(['reject','earlier','later'].includes(choice),'Invalid repeated-hour choice.');
  const candidates=possibleInstants(timeZone,date,time);
  ensure(candidates.length>0,'That local time does not exist because the clock moves forward. Choose another time.');
  ensure(candidates.length===1||choice!=='reject','That local time occurs twice. Choose the earlier or later occurrence.');
  return candidates[choice==='later'?candidates.length-1:0];
}
export function localLabel(ms,timeZone){return new Intl.DateTimeFormat('en-US',{timeZone,weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'shortOffset'}).format(ms);}
