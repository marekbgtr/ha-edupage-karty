from playwright.sync_api import sync_playwright
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parents[1])
Path('docs').mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
 page=b.new_page(viewport={'width':960,'height':1000},timezone_id='Europe/Bratislava')
 page.clock.set_fixed_time('2026-10-05T08:15:00+02:00')
 page.set_content('<style>body{background:#0b1014;margin:0;padding:14px}main{padding:10px}</style><main></main>')
 page.add_script_tag(path='ha-edupage-karty.js')
 page.on('pageerror',lambda e: print(e))
 page.evaluate("""()=>{
 const people=['Nina','Filip'].map((name,i)=>({name,entity:'calendar.d'+i+'_timetable',homework:'calendar.d'+i+'_assignments_and_exams',club_names:[{day:1,time:'13:00',name:'Šach'}]}));
 const states={},events={};
 people.forEach((p,i)=>{
 let k='sensor.d'+i+'_';
 states[k+'timetable_changes']={state:'1',attributes:{date:'2026-10-05',student:{class_names:['4.A']},change_1_class:'4.A',change_1_lesson:2,change_1_title:'Matematika',change_1_action:'Zmena učebne na 12',change_2_title:'Nesprávna trieda',change_2_class:'5.B'}};
 ['Matematika','Slovenský jazyk','Anglický jazyk','Prírodoveda'].forEach((sub,j)=>states[k+j]={state:'1',attributes:{friendly_name:'[XX] '+sub,grade_1_grade_n:[[9,8,1,6],[1,4,2,2]][i][j],grade_1_max_points:[[10,10,null,10],[null,10,10,null]][i][j],grade_1_title:['Geometria','Diktát','Slovíčka','Rastliny'][j],grade_1_date:'2026-10-0'+(4-j)+' 08:15:00',grade_1_importance:1,grade_1_comment:'Ukážka'}})
 events[p.entity]=[];
 let names=['SJL','MAT','ANJ','TSV','HUV','Krúžok'];
 for(let j=0;j<5;j++)for(let n=0;n<6;n++){
 let day='2026-10-0'+(5+j),time=String(n+8).padStart(2,'0');
 events[p.entity].push({start:day+'T'+time+':00:00',end:day+'T'+time+':45:00',summary:n===5?(j?'VYV':'Krúžok'):names[(j+n+i)%5],location:'Učebňa 12',description:'Room: Učebňa 12\\nTeacher(s): Demo'})
 }
 // One merged double lesson and two separate lessons of the same subject.
 events[p.entity][6].summary=events[p.entity][7].summary='SJL';
 if(!i){events[p.entity][6].end=events[p.entity][7].end;events[p.entity].splice(7,1)}
 events[p.homework]=['Matematika','Slovenský jazyk','Anglický jazyk'].map((sub,j)=>({start:'2026-10-0'+(6+j),summary:(j===2?'[Exam] ':'[Homework] ')+sub+': '+['Narysuj štvorec so stranou 4 cm.','Prečítaj si príbeh na strane 18.','Zopakuj si názvy dní v týždni.'][j]}))
 events['calendar.d'+i+'_canteen']=[{start:'2026-10-05',summary:'Lunch',description:'Zeleninová polievka\\nPečené kura s ryžou a šalátom\\nJablko'}]
 });
 const h={states,callWS:async q=>{let id=q.target.entity_id;return {response:{[id]:{events:events[id]||[],items:[]}}}}};
 window.demo=(type)=>{let root=document.querySelector('main');root.textContent='';let card=document.createElement('edupage-'+type);card.setConfig({children:people.map(p=>type==='ulohy'?{name:p.name,entity:p.homework}:p)});root.appendChild(card);card.hass=h};
 demo('rozvrh')
 }""")
 for t in ['rozvrh','znamky','ulohy']:
  if t!='rozvrh':page.evaluate('demo("'+t+'")')
  page.locator('section').first.wait_for(timeout=2500)
  if t=='rozvrh':
   page.locator('table').first.wait_for(timeout=2500)
   assert page.get_by_text('Šach',exact=True).count()==2
   assert 'Nesprávna' not in page.locator('main').first.inner_text()
   assert page.get_by_text('Suplovanie a zmeny rozvrhu').count()==2
   assert page.locator('.changes[open]').count()==0
   page.locator('.changes summary').first.click()
   assert page.locator('.changes[open]').count()==1
   for table in page.locator('table').all():
    buttons=table.locator('tbody tr').nth(1).locator('td button')
    assert [buttons.nth(j).get_attribute('title') for j in (0,1)]==['SJL 08:00 – 08:45','SJL 09:00 – 09:45']
   assert page.locator('.meal span').first.evaluate('e=>e.offsetLeft>e.previousElementSibling.offsetLeft')
  if t=='znamky':
   assert page.locator('summary').count()==8
   assert page.locator('summary b').all_text_contents()==list('12131452')
   assert page.get_by_text('9 / 10 b.',exact=False).count()==1
   assert page.get_by_text('Geometria',exact=False).count()==2
  page.locator('main').first.screenshot(path='docs/'+t+'.png')
  if t=='rozvrh':
   page.evaluate('''()=>{let c=document.querySelector('edupage-rozvrh');c.kids[0].tomorrow_changes='sensor.demo';c.h.states['sensor.demo']={state:'2',attributes:{date:'2026-10-06',change_1_title:'Zmena A',change_1_lesson:2,change_2_title:'Zmena B',change_2_lesson:4}};c.draw()}''')
   panel=page.locator('.changes').first.inner_text()
   assert 'Zmena A' in panel and '4. hod. · Zmena B' in panel and '6.10.' in panel.replace(' ','')
   page.evaluate('''()=>{let c=document.querySelector('edupage-rozvrh');c.h.states['sensor.demo'].attributes.date='2026-10-05';c.draw()}''')
   assert 'Zmena A' not in page.locator('.changes').first.inner_text()
   for teacher,room in [(False,False),(True,False),(False,True),(True,True)]:
    page.evaluate('''([t,r])=>{let c=document.querySelector('edupage-rozvrh');c.c.show_teacher=t;c.c.show_room=r;c.draw()}''',[teacher,room])
    cell=page.locator('td button').first.inner_text()
    assert ('Demo' in cell)==teacher and ('Učebňa' in cell)==room,cell
  if t=='znamky':
   page.get_by_text('Podľa predmetu').click();assert page.locator('h3').count()==8
  for w in [360,800,1024,960]:
   page.set_viewport_size({'width':w,'height':1000})
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,t)
  print(t,Path('docs/'+t+'.png').stat().st_size)
 b.close()
