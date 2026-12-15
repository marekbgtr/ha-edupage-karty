// EduPage karty 0.4.4
(function(){
'use strict';
if(customElements.get('edupage-rozvrh'))return;
const names=['Nedeľa','Pondelok','Utorok','Streda','Štvrtok','Piatok','Sobota'];
function pad(n){return ('0'+n).slice(-2)}
function day(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function plus(s,n){let d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return day(d)}
function clock(d){return pad(d.getHours())+':'+pad(d.getMinutes())}
function label(s){let d=new Date(s+'T12:00:00');return names[d.getDay()]+' '+d.getDate()+'. '+(d.getMonth()+1)+'.'}
function el(parent,tag,text,cls){let n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;parent.appendChild(n);return n}
// Keep independent snapshots of school days before splitting double lessons.
function withHistory(user,id,live,from,until,today){
 const key='edupage:history:1:'+user+':'+id;
 let cache={},raw;
 try{
  raw=localStorage.getItem(key);
  const old=JSON.parse(raw);
  if(old&&typeof old==='object'&&!Array.isArray(old))cache=old;
 }catch(e){}
 const oldest=plus(today,-30),latest=plus(today,21);
 Object.keys(cache).forEach(d=>{
  if(d<oldest||d>latest||!Array.isArray(cache[d]))delete cache[d];
 });
 const result=live.slice(),days=new Map();
 live.forEach(row=>{
  if(row.date<from||row.date>=until||row.date<oldest||row.date>latest)return;
  if(!days.has(row.date))days.set(row.date,[]);
  days.get(row.date).push(row);
 });
 days.forEach((rows,date)=>{cache[date]=rows});
 Object.keys(cache).forEach(d=>{
  if(d>=from&&d<until&&d<today&&!days.has(d)){
   cache[d].forEach(row=>{if(row&&row.date===d&&typeof row.name==='string'&&typeof row.time==='string')result.push(row)});
  }
 });
 try{
  const json=JSON.stringify(cache);
  if(json!==raw)localStorage.setItem(key,json);
 }catch(e){}
 return result;
}
function lessonInfo(e){
 const rooms=[],lines=[];
 function room(v){v=v.trim();if(v&&!rooms.some(r=>norm(r)===norm(v)))rooms.push(v)}
 room((e.location||'').replace(/^Rooms?(?:\(s\))?\s*:\s*/i,''));
 (e.description||'').split(/\r?\n/).forEach(raw=>{
  let t=raw.trim(),m=t.match(/^Rooms?(?:\(s\))?\s*:\s*(.*)$/i);
  if(m)room(m[1]);else if(t)lines.push(t.replace(/^Teacher(?:s|\(s\))?\s*:\s*/i,'Vyučuje: '))
 });
 return {info:rooms.concat(lines).join('\n'),room:rooms.join(', '),teacher:lines.filter(t=>/^Vyučuje: /.test(t)&&!/unknown teacher/i.test(t)).map(t=>t.slice(9)).join(', ')}
}
function meal(e){
 const title=(e.summary||'').trim();
 if(!/^(?:lunch|obed)\b/i.test(title))return null;
 const date=e.start.length===10?e.start:day(new Date(e.start));
 return {date:date,text:(e.description||'').trim()||title.replace(/^(lunch|obed)\s*[:–-]?\s*/i,'')}
}
function lesson(e){
 let start=new Date(e.start),end=new Date(e.end),s=e.summary||'Vyučovanie',all=e.start.length===10;
 let cancel=/^\[(cancell?ed|zrušené|odpadá)\]/i.test(s),sub=/^\[(substitution|substituted|suplovanie)\]/i.test(s);
 return Object.assign(lessonInfo(e),{start:+start,end:+end,date:all?e.start:day(start),time:all?'Celý deň':clock(start)+' – '+clock(end),name:cancel||sub?s.replace(/^\[[^\]]+\]\s*/, ''):s,cancel:cancel,sub:sub,all:all});
}
// A merged school event has only one start, so give each period its own slot.
function splitPeriods(rows,minutes){
 if(minutes===false)return rows;
 const school=rows.filter(x=>x.source==='ZŠ'&&!x.all);
 const parts=[];
 function part(x,start,end){
  return Object.assign({},x,{start,end,time:clock(new Date(start))+' – '+clock(new Date(end))});
 }
 for(const x of rows){
  const length=(x.end-x.start)/60000;
  if(x.source!=='ZŠ'||x.all||length<65||length>150){parts.push(x);continue}
  const overlaps=school.some(y=>y!==x&&y.start<x.end&&y.end>x.start);
  if(overlaps){parts.push(x);continue}
  let size=Number(minutes||45);
  if(!minutes){
   const singles=school.filter(y=>y.date!==x.date&&(y.end-y.start)>=30*60000&&(y.end-y.start)<=60*60000);
   const pair=singles.find(y=>y.time.slice(0,5)===x.time.slice(0,5)&&singles.some(z=>z.date===y.date&&z.time.slice(-5)===x.time.slice(-5)&&z.end-z.start===y.end-y.start&&z.start>y.end&&z.start-y.end<=30*60000));
   if(pair)size=(pair.end-pair.start)/60000;
  }
  const gap=length-2*size;
  if(!Number.isFinite(size)||size<30||size>60||gap<5||gap>30){parts.push(x);continue}
  parts.push(part(x,x.start,x.start+size*60000),part(x,x.end-size*60000,x.end))
 }
 return parts
}
function monday(d){return plus(d,-((new Date(d+'T12:00:00').getDay()+6)%7))}
function shortDate(d){return Number(d.slice(8))+'. '+Number(d.slice(5,7))+'.'}
function norm(v){return v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'')}
const ab={slovenskyjazykaliteratura:'SJL',slovenskyjazyk:'SJL',anglickyjazyk:'ANJ',anglickyjazyslektorom:'ANJle',anglickyjazykslektorom:'ANJle',matematika:'MAT',matematikaslektorom:'MATle',telesnaasportovavychova:'TSV',telesnavychova:'TSV',hudobnavychova:'HUV',vytvarnavychova:'VYV',clovekaspolocnost:'CLS',clovekapriroda:'CAR',clovekasvetprace:'CSP',katolickenabozenstvo:'KNB',nabozenskavychova:'KNB',informatika:'INF',prvouka:'PDA',citanie:'Čít.',obed:'Obed'};
function subj(v){
 let clean=v.replace(/^\s*(?:\d+\.\s*(?:hodina)?\s*[:–-]?|\[\d+\])\s*/i,'').trim(),key=norm(clean);
 let code=ab[key]||Object.values(ab).find(x=>norm(x)===key);
 if(!code){let k=Object.keys(ab).sort((a,b)=>b.length-a.length).find(x=>key.indexOf(x)===0);if(k)code=ab[k]}
 if(!code)code=clean.split(/\s+[-–]|\s*[(,;:]/)[0].trim();
 return code||v
}
function work(e){
 let s=e.summary||'',m=(e.description||'').match(/^Subject:[ \t]*(.+)$/mi),type=(e.description||'').match(/^Type:[ \t]*(.+)$/mi);
 let body=s.replace(/^(?:\[[^\]]+\]\s*)+/,'');
 return {date:e.start.slice(0,10),subject:m?m[1].trim():body.split(':')[0],body:body,tag:/exam|test|quiz|písom/i.test(type?type[1]:s.split(']')[0])?'Pís.':'DÚ'}
}
function match(x,w){return w.source===x.source&&w.date===x.date&&norm(w.subject)&&[subj(x.name),subj(x.name.split(' (')[0])].some(t=>norm(t)===norm(subj(w.subject))||norm(t)===norm(w.subject))}
function details(a,x){el(a,'b',x.source+' · '+x.name);el(a,'p',x.time+(x.info?'\n'+x.info:''));x.tasks.forEach(w=>el(a,'p',(w.tag==='DÚ'?'Domáca úloha':'Písomka')+' · '+w.body,'task'))}
function grid(s,rows,first,today,showMeal){
 let slots=Array.from(new Set(rows.filter(x=>!x.all).map(x=>x.time.slice(0,5)))).sort();
 let wrap=el(s,'div',null,'wrap'),table=el(wrap,'table'),head=el(el(table,'thead'),'tr');el(head,'th','Deň');
 slots.forEach((v,i)=>{let th=el(head,'th',v);th.scope='col'});
 table.style.setProperty('--phone-width',(50+slots.length*58)+'px');if(slots.length>=10)table.className='compact';let box=el(s,'div',null,'detail');box.hidden=true;
 let body=el(table,'tbody');
 for(let i=0;i<7;i++){
 let d=plus(first,i),list=rows.filter(x=>x.date===d);
 if(i>4&&!list.length)continue;
 let tr=el(body,'tr',null,d===today?'today':''),th=el(tr,'th',['Po','Ut','St','Št','Pi','So','Ne'][i]);th.scope='row';
 if(showMeal){th.textContent='';let pick=el(th,'button',['Po','Ut','St','Št','Pi','So','Ne'][i]);el(pick,'small',shortDate(d));pick.setAttribute('aria-label','Obed – '+label(d));pick.onclick=()=>showMeal(d)}
 else el(th,'small',shortDate(d));
 slots.forEach(v=>{let td=el(tr,'td');list.filter(x=>!x.all&&x.time.slice(0,5)===v).forEach(x=>{
 let b=el(td,'button',x.source==='Krúžok'?x.name:subj(x.name),(x.cancel?'cancel':x.sub?'sub':'')+(x.active?' now':''));b.title=x.name+' '+x.time;b.setAttribute('aria-label',label(d)+' '+b.title+' '+x.tasks.map(w=>w.tag).join(' '));
 if(x.hint)el(b,'span',x.hint,'src');if(x.source!=='ZŠ')el(b,'span',x.source,'src');if(x.cancel||x.sub)el(b,'span',x.cancel?'Odpadá':'Supl.');
 if(x.tasks.length)el(b,'span',Array.from(new Set(x.tasks.map(w=>w.tag))).join(' · '),'badge');
 b.onclick=()=>{if(showMeal)showMeal(d);let same=box.link===b&&!box.hidden;box.hidden=same;box.link=b;box.textContent='';if(same)return;
 let close=el(box,'button','×');close.setAttribute('aria-label','Zavrieť');close.onclick=()=>{box.hidden=true;b.focus()};el(box,'small',label(d));details(box,x);if(box.getBoundingClientRect().bottom>window.innerHeight)box.scrollIntoView(false)}
 })})
 }
 rows.filter(x=>x.all).forEach(x=>el(s,'p',shortDate(x.date)+' '+x.name))
}
const css=`
form{display:flex;flex-wrap:wrap;align-items:end}label{display:block;margin:6px}input{display:block;background:#162127;color:white;padding:9px;border:1px solid #536b76;border-radius:8px;max-width:100%;font-size:16px}td .src{color:#8ed8ed}details[open] form p{width:100%}

:host{display:block;color:#f2f5f7;font:16px Arial,sans-serif}*{box-sizing:border-box}
.week{display:block}.week section{padding:8px 4px}.week section+section{margin:10px 0 0}.week header{padding:6px 12px;margin-bottom:5px;border-radius:13px}.week img{width:38px;height:38px;border-radius:10px}.week h2{display:inline;font-size:19px;margin-right:12px}.week header small{font-size:13px}
.week section,.wrap,table{max-width:100%;min-width:0}.wrap{overflow-x:auto}th button{margin:0;padding:0;min-width:0;width:100%;color:var(--tone);background:transparent;border:0}th,td,td button{word-break:normal;overflow-wrap:break-word;word-wrap:break-word}header>div{min-width:0}.meal{display:flex;align-items:flex-start;font-size:14px;line-height:1.35;color:#e2eef3;overflow-wrap:break-word;white-space:pre-line;margin-left:auto;padding-left:14px;flex:1;min-width:0}.meal strong{flex:none;color:var(--tone);margin-right:10px;white-space:nowrap}.meal span{flex:1;min-width:0;word-break:break-word}.changes{background:#392f20;color:#ffdc94;border-radius:12px;padding:10px 14px;margin:6px 0;font-size:14px;line-height:1.55}.changes summary{color:inherit;font-weight:bold;cursor:pointer}.changes div{white-space:pre-wrap}.compact td button{font-size:14px;word-break:normal;overflow-wrap:break-word}.compact th{font-size:12px;padding:1px}
@media(min-width:681px){.week .wrap{overflow:visible}.week table{width:100%;min-width:0}.week th{overflow-wrap:break-word}.week section{width:100%}}
@media(max-width:680px){.week table{min-width:var(--phone-width)}header{flex-wrap:wrap}.meal{flex:0 0 100%;padding:6px 0 0}}table{width:100%;border-spacing:2px;table-layout:fixed}th{color:#b4cad3;font-size:13px;padding:3px}th:first-child{width:46px;color:var(--tone)}th small{display:block;font-size:11px}td{background:#172125;border-radius:8px;text-align:center;padding:0}td button{width:100%;min-width:0;margin:0;padding:4px 1px;border-radius:8px;min-height:41px;overflow-wrap:anywhere;word-break:break-word;background:#222f35;border-color:#35474f;font-size:16px}
td span{display:block;font-size:11px;color:#ffaf94}.badge{color:#ffd47c}.today th{background:#21404a;border-radius:8px}.week .cancel{color:#ffb5af}.week .now{box-shadow:inset 0 0 0 2px #64cfa4}.detail{padding:12px;background:#1c292f;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere}.detail button{float:right}.detail small{display:block}.task{color:#ffdc94;white-space:pre-wrap;overflow-wrap:anywhere}.week details{margin:3px 0;font-size:12px}.week summary{padding:2px}
nav,header,main,.row{display:flex;align-items:center}nav{background:#111719;border-radius:20px;justify-content:center;flex-wrap:wrap;padding:6px;margin-bottom:10px}
button,select{background:#1c292f;color:#e6f4f9;border:1px solid #40545c;border-radius:13px;font:600 15px Arial;min-width:44px;min-height:44px;padding:8px 12px;margin:3px;cursor:pointer}
select{max-width:96%;font-size:14px}nav strong{margin:0 12px;font-size:18px}button.on{border-color:#36b8db;background:#15546a}
main{align-items:flex-start}section{flex:1;min-width:0;background:#111719;border:1px solid #2c3e45;border-radius:24px;padding:14px}section+section{margin-left:12px}
header{background:#1c272d;padding:15px;border-radius:20px;border-left:6px solid var(--tone);margin-bottom:14px}
img{width:58px;height:58px;border-radius:18px;object-fit:cover;margin-right:14px}h2{font-size:24px;margin:0 0 4px}small,p{color:#bbced6;font-size:14px;line-height:1.45}
article{background:#202a2f;border:1px solid #34434a;border-radius:15px;margin-top:8px;padding:13px;overflow-wrap:anywhere;word-wrap:break-word}
time{font-size:14px;color:#c5d4db;min-width:112px;font-variant-numeric:tabular-nums}b{min-width:0;line-height:1.4;font-size:17px}
.now{background:#173932;border-color:#64cfa4}.cancel{background:#342527;border-color:#945852}.cancel b{text-decoration:line-through}.sub{border-color:#efb558}
em{display:block;color:#88e7bd;font:700 13px Arial;margin-bottom:6px}.cancel em{color:#ffa59a}.sub em{color:#ffcb78}
details{margin-top:8px;color:#bad0d9;font-size:14px;white-space:pre-wrap;line-height:1.5}summary{cursor:pointer;color:var(--tone);padding:4px 0}
@media(max-width:680px){main{display:block}section+section{margin:10px 0 0}section{padding:10px}nav strong{font-size:16px;margin:0 5px}}
@media(max-width:850px){.row{display:block}time{display:block;margin-bottom:4px}}
`;
function changeList(h,p,id,first,last){
 let result=[];
 for(let [school,cal,custom,filter] of [['ZŠ',id,p.changes,p.class_name],['ZUŠ',p.zus,p.zus_changes,p.zus_class_name],['ZŠ',null,p.tomorrow_changes,p.class_name],['ZUŠ',null,p.zus_tomorrow_changes,p.zus_class_name]]){
  if(custom===false||(!custom&&!cal))continue;
  let key=custom||(cal&&cal.endsWith('_timetable')?cal.replace(/^calendar\./,'sensor.').replace(/_timetable$/,'_timetable_changes'):'');
  let state=h.states[key];
  if(!state||['unknown','unavailable'].includes(state.state)){if(custom)result.push(school+(cal?'':' · Zajtra')+' · Senzor zmien je nedostupný');continue}
  let a=state.attributes;
  if(!cal&&a.date!==plus(day(new Date()),1))continue;
  if(!a.date||a.date<first||a.date>=last)continue;
  if(a.data_stale){result.push(school+' · Údaje o suplovaní nie sú aktuálne');continue}
  let classes=filter||((a.student||{}).class_names)||[];
  classes=[].concat(classes).map(v=>norm(String(v))).filter(Boolean);
  for(let k of Object.keys(a).filter(k=>/^change_\d+_title$/.test(k))){
   let base=k.slice(0,-5),cl=String(a[base+'class']||'').trim();
   if(classes.length&&cl&&!cl.split(/[,;\/]/).some(v=>classes.includes(norm(v))))continue;
   let period=a[base+'lesson'];
   result.push([shortDate(a.date),school,cl||'Bez uvedenej triedy',period!=null&&period!==''?String(period).replace(/\.$/,'')+'. hod.':'',a[k],a[base+'action']].filter(Boolean).join(' · '))
  }
 }
 return result
}
function displayLesson(x,p,c){
 const option=k=>(p[k]===undefined?c[k]:p[k])===true;
 const hint=[option('show_teacher')&&x.teacher,option('show_room')&&x.room].filter(Boolean).join(' · ');
 x=Object.assign({},x,{hint});
 if(!/^krúžok$/i.test(x.name.trim())||x.source==='Krúžok'||x.all)return x;
 let weekday=new Date(x.date+'T12:00:00').getDay()||7;
 let rule=(p.club_names||[]).find(v=>v.name&&Number(v.day)===weekday&&v.time===x.time.slice(0,5)&&(!v.teacher||norm(x.info).includes(norm(v.teacher)))&&(!v.room||norm(x.info).includes(norm(v.room))));
 if(rule)x.name=rule.name;
 return x
}
class Rozvrh extends HTMLElement{
 constructor(){super();this.r=this.attachShadow({mode:'open'});this.seq=0;this.manual=null;this.sel={};this.openChanges=new Set();this.rows=[]}
 setConfig(c){this.c=c;this.week=c.view!=="day";this.meals=[];this.hw=[];this.kids=c.children||[];if(!this.kids.length)throw Error('Doplň children');this.fail=[];this.rows=[];this.stamp='';this.reload()}
 getCardSize(){return 9}
 set hass(h){this.h=h;if(this.c&&this.isConnected){let sig=this.kids.map(p=>this.id(p)).join('|');if(sig!==this.sig||!this.base)this.reload();else if(this.date){let changes=this.kids.map(p=>[p.changes,p.zus_changes,p.tomorrow_changes,p.zus_tomorrow_changes,this.id(p),p.zus].map(k=>{let st=h.states[String(k).replace(/^calendar\./,'sensor.').replace(/_timetable$/,'_timetable_changes')];return st&&st.last_updated}));let key=JSON.stringify(changes);if(key!==this.changeKey){this.changeKey=key;this.draw()}}}}
 connectedCallback(){this.reload();this.timer=setInterval(()=>{if(!this.base||this.base!==day(new Date())||Date.now()-this.last>299000)this.reload();else this.draw()},30000)}
 disconnectedCallback(){clearInterval(this.timer);this.seq++}
 key(p){return 'edupageRozvrh1:'+location.host+':'+p.name}
 id(p){if(p.entity)return p.entity;if(this.sel[p.name]!==undefined)return this.sel[p.name];try{let v=localStorage.getItem(this.key(p));if(v)return v}catch(e){}
 let matches=Object.keys(this.h.states).filter(k=>k.indexOf('calendar.'+p.name.toLowerCase()+'_')===0&&/_(timetable|rozvrh)$/.test(k));return matches.length===1?matches[0]:''}
 async reload(){
 if(!this.isConnected||!this.h||!this.c||this.editing)return;
 let token=++this.seq,base=day(new Date());if(this.base!==base)this.manual=null;this.base=base;this.last=Date.now();
 let ids=this.kids.map(p=>this.id(p));this.sig=ids.join('|');
 let from=this.week?monday(this.manual||base):this.manual||base,until=plus(from,this.manual?(this.week?7:1):(this.week?21:14));
 if(this.range!==from+until+this.sig+this.week){this.rows=[];this.meals=[];this.hw=[];this.range=from+until+this.sig+this.week;this.draw()}
 let read=async(id,f)=>{if(!id)return null;try{let v=await this.h.callWS({type:'call_service',domain:'calendar',service:'get_events',target:{entity_id:id},service_data:{start_date_time:from+' 00:00:00',end_date_time:until+' 00:00:00'},return_response:true});return v.response[id].events.map(f)}catch(e){return false}};
 let out=await Promise.all(this.kids.map(async(p,i)=>{
 let sources=[[ids[i],'ZŠ',lesson],[p.zus,'ZUŠ',lesson],[p.clubs,'Krúžok',lesson],[p.homework,'ZŠ',work],[p.zus_homework,'ZUŠ',work]];
 let canteen=p.canteen===undefined&&p.homework&&p.homework.endsWith('_assignments_and_exams')?p.homework.replace(/_assignments_and_exams$/,'_canteen'):p.canteen;
 let menu=canteen?read(canteen,meal):null;
 let seen=new Set(),lessons=[],tasks=[],failed=[];
 await Promise.all(sources.map(async pair=>{
 let [id,source,fn]=pair;if(!id||seen.has(id))return;seen.add(id);
 let values=await read(id,fn);
 if(!values)failed.push(id);
 if(fn===lesson&&source!=='Krúžok'&&token===this.seq&&this.h.user){
  values=withHistory(this.h.user.id,id,values||[],from,until,base);
 }
 if(!values)return;
 values.forEach(v=>{v.source=source;(fn===lesson?lessons:tasks).push(v)})
 }));
 return {menu:await menu,lessons:splitPeriods(lessons,p.lesson_minutes===undefined?this.c.lesson_minutes:p.lesson_minutes).sort((a,b)=>a.start-b.start||a.source.localeCompare(b.source)),tasks:tasks,failed:failed}
 }));
 if(token!==this.seq)return;this.meals=out.map(x=>x.menu);this.rows=out.map(x=>x.lessons);this.hw=out.map(x=>x.tasks);this.fail=out.map(x=>x.failed);this.draw()
 }
 addClub(s,p,d){
 let det=el(s,'details');el(det,'summary','+ Pridať krúžok');let f=el(det,'form');
 let field=(label,type,value)=>{let l=el(f,'label',label);let t=el(l,'input');t.type=type;t.required=true;t.value=value;return t};
 let name=field('Názov','text',''),date=field('Dátum','date',d),start=field('Od','time','15:00'),end=field('Do','time','16:00'),place=field('Miesto','text','');place.required=false;
 let save=el(f,'button','Uložiť'),msg=el(f,'p','');save.type='submit';
 det.ontoggle=()=>{this.editing=!!this.r.querySelector('details[open] form')};
 f.onsubmit=async ev=>{ev.preventDefault();if(save.disabled)return;
 if(!name.value.trim()||end.value<=start.value){msg.textContent='Skontroluj názov a čas ukončenia.';return}
 if(!/^calendar\.[a-z0-9_]+$/.test(p.clubs)||[this.id(p),p.zus,p.homework,p.zus_homework].includes(p.clubs)){msg.textContent='Vyber samostatný miestny kalendár.';return}
 save.disabled=true;
 try{let payload={entity_id:p.clubs,summary:name.value.trim(),start_date_time:date.value+' '+start.value+':00',end_date_time:date.value+' '+end.value+':00'};
 if(place.value.trim())payload.location=place.value.trim();
 await this.h.callService('calendar','create_event',payload);
 this.manual=date.value;this.editing=false;this.stamp='';this.notice='Uložené · '+payload.summary;await this.reload()
 }catch(e){msg.textContent='Zápis sa nepodaril. Skontroluj kalendár a práva.';save.disabled=false}
 }
 }
 draw(){
 if(this.editing)return;
 let now=Date.now(),dates=[];this.rows.forEach(rs=>{if(rs)rs.forEach(x=>{if(!x.all&&!x.cancel&&x.end>now&&x.date>=this.base&&x.date<plus(this.base,14))dates.push(x.date)})});
 let d=this.manual||dates.sort()[0]||this.base;this.date=d;
 let first=this.week?monday(d):d,last=plus(first,this.week?7:1);
 let shown=this.kids.map((p,i)=>{let rs=this.rows[i];return rs&&rs.filter(x=>x.date>=first&&x.date<last).map(x=>Object.assign({},displayLesson(x,p,this.c),{active:!x.all&&!x.cancel&&x.start<=now&&now<x.end,tasks:x.cancel?[]:(this.hw[i]||[]).filter(w=>match(x,w))}))});
 let changes=this.kids.map(p=>changeList(this.h,p,this.id(p),first,last));
 let stamp=JSON.stringify([changes,d,this.week,this.manual,shown,this.meals,this.fail,this.hw,this.sig,this.kids]);if(this.stamp===stamp)return;this.stamp=stamp;
 let r=this.r;r.textContent='';el(r,'style',css);let nav=el(r,'nav');
 let btn=(t,v,a)=>{let b=el(nav,'button',t,v===this.manual?'on':'');b.setAttribute('aria-label',a||t);b.onclick=()=>{if(!this.editing){this.manual=v;this.reload()}}};
 [true,false].forEach(w=>{let b=el(nav,'button',w?'Týždeň':'Deň',w===this.week?'on':'');b.onclick=()=>{if(!this.editing){this.week=w;this.reload()}}});
 let n=this.week?7:1;btn('‹',plus(d,-n),'Späť');el(nav,'strong',this.week?shortDate(first)+' – '+shortDate(plus(first,4)):label(d));btn('›',plus(d,n),'Ďalej');btn(this.week?'Tento týždeň':'Dnes',this.base);if(!this.week)btn('Zajtra',plus(this.base,1));btn('Automaticky',null);
 if(this.notice){el(r,'p',this.notice);this.notice=''}let main=el(r,'main',null,this.week?'week':'');this.kids.forEach((p,i)=>{
 let s=el(main,'section');s.style.setProperty('--tone',i?'#36b8db':'#76c987');let h=el(s,'header');
 if(p.photo&&p.photo.indexOf('/local/')===0){let im=el(h,'img');im.alt='';im.onerror=()=>im.remove();im.src=p.photo}
 let box=el(h,'div');el(box,'h2',p.name);let rows=shown[i],id=this.id(p),live=rows&&rows.filter(x=>!x.cancel&&!x.all);
 el(box,'small',this.week?'Rozvrh hodín':live&&live.length?'Počet hodín: '+live.length+' · Koniec '+clock(new Date(Math.max.apply(null,live.map(x=>x.end)))):'Rozvrh hodín');
 let menu=this.meals[i],showMeal=null;
 if(menu!=null){
  let line=el(h,'div',null,'meal');line.setAttribute('aria-live','polite');
  showMeal=date=>{
   line.textContent='';el(line,'strong','Obed · '+shortDate(date));
   let food=menu&&Array.from(new Set(menu.filter(m=>m&&m.date===date&&m.text).map(m=>m.text))).join(' · ');
   el(line,'span',menu===false?'Kalendár je nedostupný':food||'Jedálny lístok nie je dostupný')
  };
  showMeal(d)
 }
 if(!p.entity){let det=el(s,'details');det.open=!id||rows===false;el(det,'summary',id?'Kalendár rozvrhu':'Vyber kalendár rozvrhu');let pick=el(det,'select');pick.setAttribute('aria-label',p.name+' – kalendár');el(pick,'option','Vyber rozvrh').value='';
 Object.keys(this.h.states).filter(k=>k.indexOf('calendar.')===0).sort().forEach(k=>{let o=el(pick,'option',k+' · '+(this.h.states[k].attributes.friendly_name||''));o.value=k});pick.value=id;
 pick.onchange=()=>{this.sel[p.name]=pick.value;try{localStorage.setItem(this.key(p),pick.value)}catch(e){}this.reload()};if(id)el(det,'p',id)}
 if(changes[i].length){
  const panel=el(s,'details',null,'changes'),key=i+'|'+id;
  el(panel,'summary','Suplovanie a zmeny rozvrhu ('+changes[i].length+')');
  panel.open=this.openChanges.has(key);
  panel.ontoggle=()=>{if(panel.isConnected){if(panel.open)this.openChanges.add(key);else this.openChanges.delete(key)}};
  changes[i].forEach(t=>el(panel,'div',t))
 }
 if(this.fail[i])this.fail[i].forEach(k=>el(s,'p','Nedostupný kalendár · '+k));
 if(p.clubs&&this.c.allow_add)this.addClub(s,p,d);
 if(!id&&!p.zus&&!p.clubs)return;
 if(this.hw[i]===false)el(s,'p','Domáce úlohy sa nepodarilo načítať.');
 let extra=(this.hw[i]||[]).filter(w=>w.date>=first&&w.date<last&&!(rows||[]).some(x=>x.tasks.includes(w)));
 if(extra.length){let det=el(s,'details');el(det,'summary','Ďalšie zadania ('+extra.length+')');extra.forEach(w=>el(det,'p',shortDate(w.date)+' '+w.tag+' · '+w.body,'task'))}
 if(this.week&&rows){if(rows.length)grid(s,rows,first,this.base,showMeal);else el(s,'p','Na tento týždeň nie sú v kalendári hodiny.');return}
 if(!rows||!rows.length){el(s,'p',rows===false?'Rozvrh sa nepodarilo načítať. Skontroluj kalendár a prístup.':!rows?'Načítavam…':!this.manual&&!dates.length?'Na najbližších 14 dní sa nenašla ďalšia vyučovacia hodina.':'Na tento deň nie sú v kalendári hodiny.');return}
 rows.forEach(x=>{let a=el(s,'article',null,(x.cancel?'cancel':x.sub?'sub':'')+(x.active?' now':''));let status=[x.cancel?'Odpadá':x.sub?'Suplovanie':'',x.active?'Práve prebieha':''].filter(Boolean).join(' · ');if(status)el(a,'em',status);let row=el(a,'div',null,'row');el(row,'time',x.time);el(row,'b',x.source+' · '+x.name+(x.hint?' · '+x.hint:''));x.tasks.forEach(w=>el(a,'p',w.tag+' · '+w.body,'task'));if(x.info){let det=el(a,'details');el(det,'summary','Podrobnosti');el(det,'div',x.info)}})
 })
 }
}
customElements.define('edupage-rozvrh',Rozvrh);
})();

(function(){
'use strict';
if(customElements.get('edupage-ulohy'))return;
const days=['Nedeľa','Pondelok','Utorok','Streda','Štvrtok','Piatok','Sobota'];
function pad(n){return ('0'+n).slice(-2)}
function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function move(s,n){let d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return iso(d)}
function fmt(s){return +s.slice(8,10)+'. '+ +s.slice(5,7)+'.'}
function hash(s){let a=5381,b=7;for(let i=0;i<s.length;i++){a=(a*33)^s.charCodeAt(i);b=(b*31+s.charCodeAt(i))|0}return (a>>>0).toString(36)+'-'+(b>>>0).toString(36)}
function el(parent,tag,txt,cls){let n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;parent.appendChild(n);return n}
function parse(e,p){
 let s=(e.summary||'').trim(),desc=e.description||'',tag=s.match(/^\[([^\]]+)\]\s*/),subject=desc.match(/^Subject:[ \t]*(.+)$/mi),type=desc.match(/^Type:[ \t]*(.+)$/mi);
 let t=tag?tag[1]:type?type[1].trim():'',body=s.slice(tag?tag[0].length:0),i=body.indexOf(':');
 let title=subject?subject[1].trim():i>0&&i<70?body.slice(0,i):'';
 if(title&&body.indexOf(title+':')===0)body=body.slice(title.length+1).trim();
 let date=e.start.slice(0,10),exam=/exam|test|quiz|písom|skúš/i.test(t);
 return {date:date,title:title||'Škola',label:exam?'Písomka':/homework|assignment/i.test(t)?'Domáca úloha':t||'Udalosť',exam:exam,body:body||(!title?s:''),key:'EDU1 '+date+' '+hash(p.entity+'|'+e.start+'|'+s.replace(/\s+/g,' '))};
}
const css=`
:host{display:block;color:#f2f5f7;font-family:Arial,sans-serif}*{box-sizing:border-box}
nav,header,.line{display:flex;align-items:center}nav{justify-content:center;flex-wrap:wrap;margin:0 0 10px}
button{color:#d7edf4;background:#1c292f;border:1px solid #40545c;font:600 14px Arial;min-height:44px;min-width:44px;border-radius:13px;margin:3px;padding:8px 12px;cursor:pointer;touch-action:manipulation}
button:focus-visible{outline:2px solid #7dddf4}button:disabled{opacity:.55}nav b{margin:0 10px;font-size:17px}
main{display:flex;align-items:flex-start}section{flex:1;min-width:0;background:#111719;border-radius:24px;padding:15px;border:1px solid #2c3e45}section+section{margin-left:12px}
header{background:#1c272d;border-radius:20px;padding:16px;border-left:6px solid var(--tone)}
img{width:60px;height:60px;object-fit:cover;border-radius:18px;margin-right:14px}
h2{font-size:24px;margin:0 0 4px}small{color:#b4c6ce;font-size:14px}h3{font-size:16px;color:var(--tone);margin:20px 4px 10px}
article{background:#202a2f;border:1px solid #34434a;border-left:4px solid var(--tone);border-radius:16px;padding:12px 14px;margin:8px 0;word-wrap:break-word;overflow-wrap:anywhere}
.line{justify-content:space-between}.line div{min-width:0;flex:1}.line strong{display:block;font-size:18px;line-height:1.28;margin-top:4px}
.line button{margin-left:8px}p{white-space:pre-wrap;line-height:1.5;font-size:16px;margin:10px 0 0;word-break:break-word}
.exam{border-left-color:#efb558}.exam small{color:#ffcb78}.done{background:#1c2b24;border-left-color:#72cd8d}.done button{background:#193627;color:#acf0bd;border-color:#509966}
.error{color:#ffc7bd;background:#462f32;border-radius:12px;padding:12px;margin:8px 0}nav{background:#111719;color:#f2f5f7;border-radius:18px;padding:6px}
@media(max-width:680px){main{display:block}section+section{margin:12px 0 0}section{padding:10px}nav b{font-size:15px;margin:0 4px}}
`;
class Edu extends HTMLElement{
 constructor(){super();this.root=this.attachShadow({mode:'open'});this.offset=0;this.seq=0;this.rows=[];this.items=[];this.today=iso(new Date())}
 setConfig(c){if(!c.children||!c.children.length)throw Error('Chýba zoznam children');this.c=c;this.list=c.todo||'todo.edupage_hotovo';this.offset=0;this.rows=[];this.sig='';this.load()}
 getCardSize(){return 9}
 set hass(h){this.h=h;if(!this.c||!this.isConnected)return;let sig=[this.list].concat(this.c.children.map(p=>p.entity)).map(k=>h.states[k]&&h.states[k].last_updated).join('|');if(sig!==this.sig){this.sig=sig;this.load()}}
 connectedCallback(){this.load();this.timer=setInterval(()=>this.load(),60000)}
 disconnectedCallback(){clearInterval(this.timer);this.seq++}
 async service(domain,service,id,data){let r=await this.h.callWS({type:'call_service',domain:domain,service:service,target:{entity_id:id},service_data:data,return_response:true});return r.response[id]}
 async marks(){let v=await this.service('todo','get_items',this.list,{status:['needs_action','completed']});if(!Array.isArray(v.items))throw Error();return v.items}
 async load(){
 if(!this.isConnected||!this.c||!this.h||this.busy)return;
 let seq=++this.seq,now=iso(new Date());if(now!==this.today){this.today=now;this.offset=0}
 let from=move(now,(this.c.include_today?0:1)+this.offset*7),until=move(from,7);
 if(this.from!==from||!this.rows.length){this.from=from;this.rows=this.c.children.map(()=>null);this.draw()}
 let lists=this.c.children.map(async p=>{try{
 let parts=await Promise.all(Array.from(new Set([p.entity,p.zus_homework].filter(Boolean))).map(async id=>{let v=await this.service('calendar','get_events',id,{start_date_time:from+' 00:00:00',end_date_time:until+' 00:00:00'});
 return v.events.map(e=>{let x=parse(e,{entity:id});if(id!==p.entity)x.title='ZUŠ · '+x.title;return x})}));return [].concat(...parts).filter(x=>x.date>=from&&x.date<until).sort((a,b)=>a.date.localeCompare(b.date))
 }catch(e){return false}});
 let out=await Promise.all(lists.concat([this.marks().catch(()=>null)]));
 if(seq!==this.seq)return;
 let marks=out.pop();this.bad=!marks;this.items=marks||[];this.rows=out;this.draw()
 }
 async toggle(x){
 if(this.busy||this.bad)return;let done=this.items.some(i=>i.summary===x.key),list=this.list;
 this.busy=true;this.seq++;this.err='';this.draw();
 try{let matches=(await this.marks()).filter(i=>i.summary===x.key);
 if(done){for(let i of matches)await this.h.callService('todo','remove_item',{entity_id:list,item:i.uid||i.summary})}
 else if(!matches.length)await this.h.callService('todo','add_item',{entity_id:list,item:x.key});
 }catch(e){this.err='Zmenu sa nepodarilo uložiť. Skontroluj prístup k zoznamu a skús znova.'}
 this.busy=false;await this.load()
 }
 draw(){
 let stamp=JSON.stringify([this.from,this.rows,this.items.map(i=>i.summary),this.err,this.bad,this.busy,this.c]);if(stamp===this.stamp)return;this.stamp=stamp;
 let r=this.root;r.textContent='';el(r,'style',css);
 let nav=el(r,'nav'),btn=(label,n,aria)=>{let b=el(nav,'button',label);b.disabled=!!this.busy;b.setAttribute('aria-label',aria||label);b.onclick=()=>{this.offset=n;this.load()}};
 btn('‹',this.offset-1,'Predchádzajúcich sedem dní');el(nav,'b',fmt(this.from)+' – '+fmt(move(this.from,6)));btn('›',this.offset+1,'Ďalších sedem dní');btn(this.c.include_today?'Od dnes':'Od zajtra',0);
 if(this.err)el(r,'div',this.err,'error');
 if(this.bad)el(r,'div','Označovanie je nedostupné. Skontroluj zoznam '+this.list+' a oprávnenia.','error');
 let main=el(r,'main');this.c.children.forEach((p,k)=>{
 let s=el(main,'section');s.style.setProperty('--tone',k?'#36b8db':'#76c987');
 let header=el(s,'header');if(p.photo&&/^\/local\//.test(p.photo)){let img=el(header,'img');img.alt='';img.onerror=()=>img.remove();img.src=p.photo}
 let info=el(header,'div');el(info,'h2',p.name);let rows=this.rows[k],done=x=>this.items.some(i=>i.summary===x.key);
 el(info,'small',rows&&rows.length&&!this.bad?'Hotovo '+rows.filter(done).length+' z '+rows.length:'Úlohy a písomky');
 if(!rows||!rows.length){el(s,'p',rows===false?'Kalendár sa nepodarilo načítať.':!rows?'Načítavam…':'Na tieto dni nie sú žiadne zadania.',rows===false?'error':'');return}
 let last='';rows.forEach(x=>{
 if(last!==x.date){last=x.date;el(s,'h3',(last===move(this.today,1)?'Zajtra · ':last===this.today?'Dnes · ':'')+days[new Date(last+'T12:00:00').getDay()]+' '+fmt(last))}
 let a=el(s,'article',null,(x.exam?'exam ':'')+(done(x)?'done':'')),line=el(a,'div',null,'line'),head=el(line,'div');
 el(head,'small',x.label);el(head,'strong',x.title);
 let b=el(line,'button',this.bad?'Stav neznámy':done(x)?'Hotovo':'Splniť');b.disabled=!!(this.busy||this.bad);b.setAttribute('aria-pressed',String(done(x)));b.title=done(x)?'Zrušiť splnenie':'Označiť ako splnené';b.onclick=()=>this.toggle(x);
 if(x.body)el(a,'p',x.body)
 })
 })
 }
}
customElements.define('edupage-ulohy',Edu);
})();

(function(){
'use strict';
if(customElements.get('edupage-znamky'))return;
function add(parent,tag,text,cls){
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text!=null)node.textContent=text;
 parent.appendChild(node);
 return node;
}
function gradeBadge(sum,box,g,scale){
 const raw=g.mark.trim(),max=Number(String(g.max).replace(',','.'));
 const points=/^\d+(?:[.,]\d+)?$/.test(raw)?Number(raw.replace(',','.')):NaN;
 const score=max>0&&Number.isFinite(points);
 let mark=raw,level=0;
 if(score&&scale!==false){
  const percent=100*points/max;
  level=1+scale.filter(limit=>percent+1e-9<limit).length;
  mark=String(level);
  add(box,'small',raw+' / '+g.max+' b. · '+Number(percent.toFixed(1)).toLocaleString('sk-SK')+' % · prepočet');
 }else if(g.max!=null){
  mark=raw+' / '+g.max;
 }else if(/^[1-5](?:[.,]0+|[+−-])?$/.test(raw)){
  level=Number(raw[0]);
  if(/[.,]/.test(raw))mark=raw[0];
 }
 const badge=add(sum,'b',mark);
 if(level){
  const rgb=['','90,224,145','175,220,100','255,212,87','255,156,78','255,105,110'][level];
  badge.style.color='rgb('+rgb+')';
  badge.style.backgroundColor='rgba('+rgb+',0.13)';
  badge.setAttribute('aria-label',(score?'Prepočítaná známka ':'Známka ')+mark);
 }
}
function collect(h,p){
 const prefix=p.prefix||(p.entity||'').replace(/^calendar\./,'sensor.').replace(/_timetable$/,'_');
 const ids=Array.isArray(p.sensors)?p.sensors:Object.keys(h.states).filter(k=>prefix&&k.startsWith(prefix));
 let grades=[],missing=0;
 for(const id of ids){
  const state=h.states[id];
  if(!state||['unknown','unavailable'].includes(state.state)){if(p.sensors)missing++;continue}
  const a=state.attributes;
  const title=(p.names&&p.names[id])||(a.friendly_name||id).replace(/^.*?\[[^\]]+\]\s*/,'');
  for(const key of Object.keys(a).filter(k=>/^grade_\d+_grade_n$/.test(k))){
   const val=a[key];if(val==null||val==='')continue;
   const field=k=>a[key.slice(0,-7)+k];
   grades.push({subject:title,mark:String(val),date:field('date')||'',topic:field('title')||'',weight:field('importance'),max:field('max_points'),comment:field('comment'),teacher:field('teacher')});
  }
 }
 grades.sort((a,b)=>b.date.localeCompare(a.date));
 return {grades,missing}
}
const css=`
:host{display:block;color:#f2f5f7;font:15px Arial,sans-serif}
*{box-sizing:border-box}main{display:flex;align-items:flex-start}section{flex:1;min-width:0;background:#111719;padding:14px;border:1px solid #2c3e45;border-radius:24px}section+section{margin-left:12px}
header,summary,nav{display:flex;align-items:center}header{background:#1c272d;padding:15px;border-radius:18px;border-left:5px solid var(--tone);margin-bottom:12px}img{width:48px;height:48px;border-radius:14px;object-fit:cover;margin-right:12px}h2{font-size:22px;margin:0}small,p{color:#b9cdd5;line-height:1.5}nav{justify-content:center;margin-bottom:10px}button{background:#1c292f;color:white;font:600 15px Arial;border:1px solid #40545c;min-height:44px;padding:8px 14px;border-radius:12px;cursor:pointer;margin:3px}button[aria-pressed=true]{background:#15546a;border-color:#36b8db}
details{margin-top:7px;background:#202a2f;border-radius:14px;padding:12px}summary{cursor:pointer;min-height:40px}summary::-webkit-details-marker{display:none}summary>div{flex:1;min-width:0;overflow-wrap:anywhere}strong,small{display:block}b{color:var(--tone);background:#102025;min-width:46px;text-align:center;padding:8px 12px;border-radius:999px;margin-right:10px;font-size:19px}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0 0}h3{color:var(--tone);font-size:16px;margin:16px 2px 6px}
@media(max-width:680px){main{display:block}section+section{margin:10px 0 0}}`;
class Grades extends HTMLElement{
 constructor(){super();this.r=this.attachShadow({mode:'open'});this.group=false}
 setConfig(c){if(!c.children||!c.children.length)throw Error('Doplň children');this.c=c;
  this.scales=c.children.map(p=>{
   const scale=p.grade_thresholds===undefined?(c.grade_thresholds===undefined?[90,75,50,30]:c.grade_thresholds):p.grade_thresholds;
   if(scale!==false&&(!Array.isArray(scale)||scale.length!==4||!scale.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=100&&(!i||v<scale[i-1]))))throw Error('grade_thresholds: zadaj štyri klesajúce percentá alebo false');
   return scale;
  });
  this.draw()}
 set hass(h){this.h=h;this.draw()}
 getCardSize(){return 8}
 draw(){
  if(!this.h||!this.c)return;
  const data=this.c.children.map(p=>collect(this.h,p)),sig=JSON.stringify([data,this.c,this.group]);
  if(this.sig===sig)return;this.sig=sig;
  let root=this.r;root.textContent='';add(root,'style',css);
  let nav=add(root,'nav');
  ['Najnovšie','Podľa predmetu'].forEach((t,i)=>{let b=add(nav,'button',t);b.setAttribute('aria-pressed',String(this.group===!!i));b.onclick=()=>{this.group=!!i;this.draw()}});
  const main=add(root,'main');
  data.forEach(({grades,missing},index)=>{
   const p=this.c.children[index],s=add(main,'section');s.style.setProperty('--tone',index?'#55c9ef':'#86d89a');
   const head=add(s,'header');
   if(p.photo&&p.photo.startsWith('/local/')){let img=add(head,'img');img.alt='';img.onerror=()=>img.remove();img.src=p.photo}
   let name=add(head,'div');add(name,'h2',p.name);add(name,'small','Počet hodnotení · '+grades.length);
   if(missing)add(s,'p','Nedostupné senzory: '+missing);
   if(!grades.length)add(s,'p','Bez dostupných známok. Skontroluj predponu alebo zoznam senzorov a výber predmetov v EduPage.');
   if(this.group)grades.sort((a,b)=>a.subject.localeCompare(b.subject,'sk')||b.date.localeCompare(a.date));
   let prev='';
   grades.forEach(g=>{
    if(this.group&&prev!==g.subject)add(s,'h3',g.subject);
    prev=g.subject;
    const det=add(s,'details'),sum=add(det,'summary');

    const box=document.createElement('div');add(box,'strong',this.group?g.topic||g.subject:g.subject);
    let date=g.date.slice(0,10).split('-').reverse().join('. ');
    add(box,'small',[date,!this.group&&g.topic].filter(Boolean).join(' · '));
    gradeBadge(sum,box,g,this.scales[index]);sum.appendChild(box);
    add(det,'p',[g.teacher&&g.teacher!=='unknown'?'Vyučuje: '+g.teacher:'',g.weight!=null?'Váha: '+g.weight:'',g.comment].filter(Boolean).join('\n')||'Bez ďalších údajov.')
   })
  })
 }
}
customElements.define('edupage-znamky',Grades);
})();
