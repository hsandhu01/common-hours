import {instant} from './time.mjs';
const escape=value=>String(value).replaceAll('\\','\\\\').replace(/\r\n|\r|\n/g,'\\n').replaceAll(';','\\;').replaceAll(',','\\,');
export function foldLine(line){
  const encoder=new TextEncoder();let result='',column=0;
  for(const char of line){const bytes=encoder.encode(char).length;if(column+bytes>75){result+='\r\n ';column=1;}result+=char;column+=bytes;}return result;
}
export function calendar(slot,{title='Team meeting',description='',uid=crypto.randomUUID()+'@common-hours.local',now=new Date().toISOString()}={}){
  const start=instant(slot.start),end=instant(slot.end);instant(now);
  if(start>=end)throw new Error('Calendar event must end after it starts.');
  if(typeof title!=='string'||!title.trim()||title.length>200||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(title))throw new Error('Title must contain 1–200 text characters.');
  if(typeof description!=='string'||description.length>5000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(description))throw new Error('Description exceeds the supported text range.');
  if(!/^[a-zA-Z0-9@._-]{1,128}$/.test(uid))throw new Error('Invalid calendar UID.');
  const utc=value=>new Date(value).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Common Hours//Meeting Planner 1.0//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',`UID:${uid}`,`DTSTAMP:${utc(now)}`,`DTSTART:${utc(start)}`,`DTEND:${utc(end)}`,`SUMMARY:${escape(title)}`,`DESCRIPTION:${escape(description)}`,'END:VEVENT','END:VCALENDAR'].map(foldLine).join('\r\n')+'\r\n';
}
