import OBR from '@owlbear-rodeo/sdk';
import {ATTR_LABELS,CHARACTERISTICS,LEVELS,TH_LEVELS,uid,int,threshold,derived,newActor,importActors,buildDamage,safePortrait,str} from './model.js';
import {CHANNEL,NS,storageKey,readStore,writeStore,safeJob,describe} from './bridge.js';
import {localRoll} from './local.js';

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sel=(v,x)=>String(v)===String(x)?'selected':'';
const checked=v=>v?'checked':'';
const opts=(items,value)=>items.map(([v,label])=>'<option value="'+esc(v)+'" '+sel(v,value)+'>'+esc(label)+'</option>').join('');
const number=(v,extra='')=>'<input type="number" min="0" max="999" value="'+esc(v)+'" '+extra+'>';
const input=(v,extra='')=>'<input value="'+esc(v)+'" '+extra+'>';
const btn=(action,t,extra='')=>'<button type="button" data-action="'+action+'" '+extra+'>'+t+'</button>';
const enumConditions={majorWound:'Major wound',unconscious:'Unconscious',dying:'Dying',temporaryInsanity:'Temporary insanity',indefiniteInsanity:'Indefinite insanity',prone:'Prone',dead:'Dead'};
const starterSkills=[['Accounting',5],['Anthropology',1],['Archaeology',1],['Charm',15],['Climb',20],['Credit Rating',0],['Cthulhu Mythos',0],['Disguise',5],['Drive Auto',20],['Fast Talk',5],['First Aid',30],['History',5],['Intimidate',15],['Jump',20],['Library Use',20],['Listen',20],['Locksmith',1],['Mechanical Repair',10],['Medicine',1],['Natural World',10],['Occult',5],['Persuade',10],['Psychology',10],['Sleight of Hand',10],['Spot Hidden',25],['Stealth',20],['Swim',20],['Throw',20],['Track',10],['Firearms (Handgun)',20],['Firearms (Rifle/Shotgun)',25]];
let key='',historyKey='',actors=[],activeId='',history=[],tab='sheet',filter='',markedOnly=false,local=!OBR.isAvailable,status='connecting',statusDetail='',busy=false,pendingId='',requestTimer=null,probeTimer=null;
let difficulty='regular',modifier=0,target='everyone',formula='1d6',customScore=50,sanPass='0',sanFail='1d6',last=null,toastTimer=null,offlineLabel='โหมดทดลอง (ไม่ส่ง Owlbear)';
function actor(){return actors.find(a=>a.id===activeId)??actors[0];}
function flash(msg,err=false){const node=$('#toast');node.textContent=msg;node.className='visible '+(err?'error':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.className='',5000);}
function save(){const ok=writeStore(key,{actors,activeId});if(!ok)flash('บันทึกในเบราว์เซอร์ไม่ได้ — โปรด Export JSON เพื่อสำรอง',true);return ok;}
function setStatus(s,detail=''){status=s;statusDetail=detail;const n=$('#connection');n.dataset.status=s;n.textContent=({ready:'● Dice+ พร้อม',missing:'● ไม่พบ Dice+',connecting:'● เชื่อมต่อ…',checking:'● ตรวจ Dice+…',busy:'● กำลังทอย…',error:'● ตรวจสอบอีกครั้ง',local:'● ทดลอง Local'})[s]??s;n.title=detail||'กดเพื่อตรวจสถานะ Dice+';}
function readHistory(){history=readStore(historyKey,[]);if(!Array.isArray(history))history=[];}
function load(){
  const data=readStore(key,null);
  actors=Array.isArray(data?.actors)&&data.actors.length?data.actors:[newActor()];
  activeId=actors.some(a=>a.id===data?.activeId)?data.activeId:actors[0].id;
  readHistory();last=history[0]??null;
}
function baseJob(label,score,extra={}){
  const a=actor();return {id:uid(),kind:'check',actor:a.name,actorId:a.id,label,score,difficulty,mod:modifier,target,...extra};
}
function diceJob(label,notation,extra={}){
  const a=actor();return {id:uid(),kind:'dice',actor:a.name,actorId:a.id,label,formula:notation,target,...extra};
}
async function roll(raw){
  if(busy){flash('กำลังทอยอยู่ กรุณารอผล');return;}
  let job;try{job=safeJob(raw);}catch(e){flash(e.message,true);return;}
  if(local){
    try{
      const entry=localRoll(job);history=[entry,...history].slice(0,100);writeStore(historyKey,history);last=entry;render();flash(describe(entry));
    }catch(e){flash(e.message,true);}return;
  }
  if(status==='connecting'){flash('กำลังรอ Owlbear Rodeo เชื่อมต่อ',true);return;}
  busy=true;pendingId=job.id;render();
  requestTimer=setTimeout(()=>{busy=false;pendingId='';setStatus('error','Bridge ไม่ตอบกลับ ตรวจสอบ Dice+ และเปิด Extension ใหม่');render();flash(statusDetail,true);},97000);
  try{await OBR.broadcast.sendMessage(CHANNEL.request,job,{destination:'LOCAL'});}
  catch(e){clearTimeout(requestTimer);busy=false;pendingId='';setStatus('error',e.message);render();flash('ส่งคำสั่งไม่สำเร็จ: '+e.message,true);}
}
async function probe(){
  if(local){setStatus('local',offlineLabel);flash(offlineLabel);return;}
  if(!OBR.isReady)return;
  setStatus('checking','กำลังตรวจสอบการเชื่อมต่อ');
  const probeId=uid();
  clearTimeout(probeTimer);
  probeTimer=setTimeout(()=>{if(status==='checking'){setStatus('error','Bridge ไม่ตอบกลับ — เปิด Extension ใน Room ใหม่');}},4000);
  try{await OBR.broadcast.sendMessage(CHANNEL.probe,{probeId},{destination:'LOCAL'});}catch(e){setStatus('error',e.message);}
}
function actorBar(a){
  return '<section class="actor-bar"><div class="actor-select"><label>ตัวละคร</label><select id="actor-select" aria-label="ตัวละคร">'+actors.map(x=>'<option value="'+esc(x.id)+'" '+sel(x.id,a.id)+'>'+esc(x.name)+' · '+esc(x.kind)+'</option>').join('')+'</select></div><div class="actions">'+btn('new','+ ใหม่')+btn('import','↑ อัปโหลดตัวละคร (.json)','class="primary" title="นำเข้า The Dhole’s House, Foundry CoC7 หรือ Companion JSON"')+btn('export','Export')+btn('delete','ลบ','class="quiet danger"')+'</div></section>';
}
const tabs=[['sheet','ข้อมูล'],['skills','ทักษะ'],['combat','ต่อสู้'],['notes','บันทึก'],['history','ผลทอย']];
function rollBar(){
  return '<section class="roll-bar"><div class="control"><label for="difficulty">ระดับความยาก</label><select id="difficulty">'+opts([['regular','Regular'],['hard','Hard'],['extreme','Extreme']],difficulty)+'</select></div><div class="control"><label for="modifier">Bonus / Penalty</label><select id="modifier">'+opts([[-2,'−2 Penalty'],[-1,'−1 Penalty'],[0,'ปกติ'],[1,'+1 Bonus'],[2,'+2 Bonus']],modifier)+'</select></div><div class="control"><label for="target">ผู้เห็นผล</label><select id="target">'+opts([['everyone','ทุกคน'],['self','เฉพาะฉัน'],['dm','ฉัน + Keeper']],target)+'</select></div></section>';
}
function lastCard(){
  if(busy)return '<section class="result waiting"><div class="spinner"></div><div><strong>รอผลจาก Dice+</strong><small>ผลจะปรากฏหลังลูกเต๋าหยุด</small></div></section>';
  if(!last)return '<section class="result empty"><span>ยังไม่มีผลทอย</span><small>กดชื่อค่าสถานะหรือทักษะเพื่อทอย</small></section>';
  const e=last,o=e.outcome;
  let actions='';
  if(e.kind==='check'&&e.actorId===actor().id&&e.pushAllowed&&!o.passed&&!e.pushed)actions+=btn('push','Push Roll','class="small"');
  if(e.kind==='check'&&e.skillId&&e.actorId===actor().id&&o.passed&&actor().skills.some(s=>s.id===e.skillId&&!s.marked))actions+=btn('mark','✓ Mark skill','class="small"');
  if(e.purpose==='san'&&e.actorId===actor().id&&!e.applied){actions+=btn('san-resolve','ทอย/ใช้ SAN loss','class="small"');}
  if(e.purpose==='san-loss'&&e.actorId===actor().id&&!e.applied)actions+=btn('apply-san','หัก SAN','class="small"');
  return '<section class="result '+(e.kind==='check'?(o.passed?'pass':'fail'):'')+'"><div class="result-value">'+esc(o.value)+'</div><div class="result-body"><div class="eyebrow">'+esc(e.actor)+' · '+esc(e.source)+(e.pushed?' · PUSHED':'')+'</div><strong>'+esc(e.label)+'</strong><small>'+ (e.kind==='check'?esc(LEVELS[o.level]+' · '+TH_LEVELS[o.level]+' / '+(o.passed?'ผ่าน':'ไม่ผ่าน')+' (≤ '+o.target+')') : esc(e.summary||e.formula))+'</small>'+(o.candidates?'<small>หน่วย '+o.units+' · หลักสิบ '+o.tens.map(t=>t*10).join(', ')+' → '+o.candidates.join(' / ')+'</small>':'')+'</div>'+(actions?'<div class="result-actions">'+actions+'</div>':'')+'</section>';
}
function rollButton(label,action,data='',className='roll-btn'){return btn(action,esc(label)+' <span aria-hidden="true">↗</span>','class="'+className+'" '+data+(busy?' disabled':''));}
function field(label,field,v,extra=''){return '<label class="field"><span>'+label+'</span>'+input(v,'data-field="'+field+'" '+extra)+'</label>';}
function resource(k,label,a,max){
  return '<div class="resource"><div class="res-head"><span>'+label+'</span>'+(['san','luck'].includes(k)?btn('stat-roll','ทอย ↗','class="link" data-key="'+k+'"'+(busy?' disabled':'')):'')+'</div><div class="res-values">'+btn('adjust','−','data-key="'+k+'" data-n="-1" aria-label="ลด '+label+'"')+number(a[k],'data-field="'+k+'" aria-label="'+label+' ปัจจุบัน"')+btn('adjust','+','data-key="'+k+'" data-n="1" aria-label="เพิ่ม '+label+'"')+'</div>'+(max?'<div class="max">สูงสุด '+number(a[max],'data-field="'+max+'" aria-label="'+label+' สูงสุด"')+'</div>':'<div class="max">&nbsp;</div>')+'</div>';
}
function renderSheet(a){
  const portrait=safePortrait(a.portrait);
  return '<section class="panel"><div class="section-head"><h2>ข้อมูลนักสืบ</h2><select data-field="kind" aria-label="ประเภท">'+opts([['Investigator','Investigator'],['NPC','NPC'],['Creature','Creature']],a.kind)+'</select></div><div class="identity-grid'+(portrait?' has-portrait':'')+'">'+(portrait?'<img class="portrait" alt="รูปตัวละคร" src="'+esc(portrait)+'">':'')+'<div class="form-grid">'+field('ชื่อ','name',a.name)+field('อาชีพ','occupation',a.occupation)+field('อายุ','age',a.age)+field('ที่อยู่','residence',a.residence)+field('สถานที่เกิด','birthplace',a.birthplace)+field('เพศ','gender',a.gender)+field('Archetype','archetype',a.archetype)+field('ยุค','era',a.era)+'</div></div></section>'+
  '<section class="panel"><div class="section-head"><h2>Characteristics</h2>'+btn('derive','คำนวณ Derived stats','class="small"')+'</div><div class="stats-grid">'+CHARACTERISTICS.map(k=>'<div class="stat"><button data-action="stat-roll" data-key="'+k+'" '+(busy?'disabled':'')+' class="stat-title" title="ทอย '+k+'">'+k+' <span>↗</span></button><small>'+ATTR_LABELS[k]+'</small>'+number(a.stats[k],'data-stat="'+k+'" aria-label="'+k+'"')+'<div class="threshold">'+Math.floor(a.stats[k]/2)+' / '+Math.floor(a.stats[k]/5)+'</div></div>').join('')+'</div><div class="derived-grid">'+[['MOV','mov'],['Build','build'],['Damage bonus','db'],['Armor','armor']].map(([label,k])=>field(label,k,a[k])).join('')+'</div></section>'+
  '<section class="panel"><h2>Resources</h2><div class="resources">'+resource('hp','HP',a,'hpMax')+resource('san','SAN',a,'sanMax')+resource('mp','MP',a,'mpMax')+resource('luck','Luck',a)+'</div><div class="condition-list">'+Object.entries(enumConditions).map(([k,l])=>'<label><input data-condition="'+k+'" type="checkbox" '+checked(a.conditions?.[k])+'> '+esc(l)+'</label>').join('')+'</div></section>'+
  '<section class="panel"><h2>Sanity check</h2><div class="san-grid"><label>สำเร็จเสีย SAN'+input(sanPass,'id="san-pass" placeholder="0"')+'</label><label>ล้มเหลวเสีย SAN'+input(sanFail,'id="san-fail" placeholder="1d6"')+'</label>'+rollButton('ทอย SAN','san-check')+'</div><small class="muted">ผล SAN loss จะรอให้กดยืนยันก่อนหักจากตัวละคร</small></section>';
}
function skillRows(a){
  const shown=a.skills.filter(s=>(!markedOnly||s.marked)&&s.name.toLowerCase().includes(filter.toLowerCase())).sort((x,y)=>x.name.localeCompare(y.name));
  return shown.map(s=>'<div class="skill-row"><input type="checkbox" aria-label="Mark '+esc(s.name)+'" data-skill="'+esc(s.id)+'" data-prop="marked" '+checked(s.marked)+'>'+rollButton(s.name,'skill-roll','data-id="'+esc(s.id)+'"','skill-roll')+number(s.value,'data-skill="'+esc(s.id)+'" data-prop="value" aria-label="'+esc(s.name)+' %"')+'<span class="threshold">'+Math.floor(s.value/2)+'</span><span class="threshold">'+Math.floor(s.value/5)+'</span><label class="push-check"><input type="checkbox" title="อนุญาต Push" aria-label="อนุญาต Push '+esc(s.name)+'" data-skill="'+esc(s.id)+'" data-prop="push" '+checked(s.push)+'></label>'+btn('rename-skill','✎','class="icon-btn" data-id="'+esc(s.id)+'" title="แก้ชื่อทักษะ"')+btn('remove-skill','×','class="icon-btn danger" data-id="'+esc(s.id)+'" title="ลบทักษะ"')+(s.needsReview?'<div class="review">ตรวจสอบค่าทักษะที่นำเข้า</div>':'')+'</div>').join('')||'<p class="empty-list">ไม่พบทักษะตามตัวกรอง</p>';
}
function renderSkills(a){
  return '<section class="panel"><div class="section-head"><h2>Skills <span class="count">'+a.skills.length+'</span></h2><div class="actions">'+btn('defaults','ชุดพื้นฐาน','class="small"')+btn('add-skill','+ เพิ่ม','class="small primary"')+'</div></div><div class="skill-filter"><input id="filter" type="search" placeholder="ค้นหาทักษะ…" value="'+esc(filter)+'"><label><input type="checkbox" id="marked-only" '+checked(markedOnly)+'> Marked</label></div><div class="skill-table"><div class="skill-header"><span>✓</span><span>ชื่อทักษะ / ทอย</span><span>%</span><span>½</span><span>⅕</span><span>Push</span><span></span><span></span></div><div id="skill-rows">'+skillRows(a)+'</div></div><small class="muted">กดชื่อทักษะเพื่อทอย · ช่อง ✓ ใช้บันทึกทักษะที่ Keeper อนุญาตให้พัฒนา</small></section>';
}
function renderCombat(a){
  return '<section class="panel"><div class="section-head"><h2>Weapons & Damage</h2>'+btn('add-weapon','+ เพิ่มอาวุธ','class="small primary"')+'</div>'+(a.weapons.length?a.weapons.map(w=>{
    let matched=a.skills.find(s=>s.name===w.skill);
    return '<article class="weapon"><div class="weapon-top">'+input(w.name,'data-weapon="'+esc(w.id)+'" data-prop="name" aria-label="ชื่ออาวุธ"')+btn('remove-weapon','×','data-id="'+esc(w.id)+'" class="danger icon-btn" title="ลบอาวุธ"')+'</div><div class="weapon-grid"><label>ทักษะ<select data-weapon="'+esc(w.id)+'" data-prop="skill">'+opts([['','เลือกทักษะ'],...a.skills.map(s=>[s.name,s.name]),...(w.skill&&!matched?[[w.skill,w.skill+' (ไม่พบ)']]:[])],w.skill)+'</select></label><label>Damage'+input(w.damage,'data-weapon="'+esc(w.id)+'" data-prop="damage"')+'</label><label>DB<select data-weapon="'+esc(w.id)+'" data-prop="db">'+opts([['none','ไม่รวม'],['full','เต็ม'],['half','ครึ่ง (คำนวณเอง)']],w.db)+'</select></label><label>Ammo'+input(w.ammo,'data-weapon="'+esc(w.id)+'" data-prop="ammo"')+'</label><label>Malfunction'+input(w.malfunction,'data-weapon="'+esc(w.id)+'" data-prop="malfunction"')+'</label><label>Range'+input(w.range,'data-weapon="'+esc(w.id)+'" data-prop="range"')+'</label><label>Attacks'+input(w.attacks,'data-weapon="'+esc(w.id)+'" data-prop="attacks"')+'</label></div><div class="weapon-buttons">'+rollButton(matched?'Attack '+matched.value+'%':'Attack','attack','data-id="'+esc(w.id)+'" '+(!matched?'disabled':''))+rollButton('Damage','damage','data-id="'+esc(w.id)+'"')+'</div></article>';
  }).join(''):'<p class="empty-list">ยังไม่มีอาวุธ เพิ่มชื่อ ทักษะ และสูตร Damage เองได้</p>')+'</section><section class="panel"><h2>ทอยอิสระ</h2><div class="free-roll"><label>ค่าเป้าหมาย '+number(customScore,'id="custom-score"')+'</label>'+rollButton('Percentile','custom-check')+'</div><div class="free-roll"><label>สูตรลูกเต๋า'+input(formula,'id="formula" placeholder="2d6+1"')+'</label>'+rollButton('ทอยสูตร','custom-dice')+'</div><small class="muted">ตัวอย่าง: 1d6+1d4, 2d6+2 · คำนวณ Impale, Half DB, Armor และผลโจมตีเปรียบเทียบเองตามคำตัดสิน Keeper</small></section>';
}
function renderNotes(a){
  return '<section class="panel"><h2>Cash & Assets</h2><div class="finance-grid">'+field('เงินสด','cash',a.cash)+field('Spending level','spending',a.spending)+field('ทรัพย์สิน','assets',a.assets)+'</div></section><section class="panel"><h2>บันทึกตัวละคร</h2><textarea rows="9" data-field="notes" placeholder="Backstory, contacts, clues…">'+esc(a.notes)+'</textarea></section><section class="panel"><div class="section-head"><h2>Inventory</h2>'+btn('add-item','+ เพิ่ม','class="small primary"')+'</div>'+(a.inventory.map(i=>'<div class="inventory"><div>'+input(i.name,'data-item="'+esc(i.id)+'" data-prop="name" placeholder="ชื่อสิ่งของ"')+number(i.qty,'data-item="'+esc(i.id)+'" data-prop="qty" aria-label="จำนวน"')+btn('remove-item','×','class="icon-btn danger" data-id="'+esc(i.id)+'"')+'</div>'+input(i.note,'data-item="'+esc(i.id)+'" data-prop="note" placeholder="รายละเอียด"')+'</div>').join('')||'<p class="empty-list">ยังไม่มีสิ่งของ</p>')+'</section>';
}
function renderHistory(){
  return '<section class="panel"><div class="section-head"><h2>ประวัติการทอย <span class="count">'+history.length+'</span></h2>'+btn('clear-history','ล้างประวัติ','class="small quiet danger"')+'</div>'+(history.map(e=>'<div class="history-row"><div class="history-value '+(e.kind==='check'?(e.outcome.passed?'good':'bad'):'')+'">'+esc(e.outcome.value)+'</div><div><strong>'+esc(e.actor)+' · '+esc(e.label)+'</strong><small>'+esc(e.kind==='check'?LEVELS[e.outcome.level]+' · '+(e.outcome.passed?'ผ่าน':'ไม่ผ่าน')+' (≤ '+e.outcome.target+')':e.formula)+'</small><small>'+esc(new Date(e.time).toLocaleString('th-TH'))+' · '+esc(e.source)+' · '+esc(e.target)+(e.outcome.candidates?' · '+esc(e.outcome.candidates.join('/')):'')+'</small></div></div>').join('')||'<p class="empty-list">ยังไม่มีประวัติ</p>')+'</section>';
}
function render(){
  const a=actor();if(!a)return;
  $('#app').innerHTML=actorBar(a)+(local?'<div class="notice">โหมดทดลองในเบราว์เซอร์: ทอยด้วยตัวสุ่มภายใน ไม่เชื่อม Dice+ หรือแชร์ผล</div>':'')+rollBar()+lastCard()+
  '<nav class="tabs" aria-label="หน้าชีต">'+tabs.map(([id,label])=>'<button data-action="tab" data-id="'+id+'" class="'+(tab===id?'active':'')+'" aria-current="'+(tab===id?'page':'false')+'">'+label+'</button>').join('')+'</nav><div class="content">'+({sheet:renderSheet,skills:renderSkills,combat:renderCombat,notes:renderNotes,history:renderHistory}[tab])(a)+'</div><footer>เก็บชีตในเบราว์เซอร์ของคุณ · Export JSON เพื่อสำรอง</footer>';
}
function refreshLast(){
  if(last){const i=history.findIndex(e=>e.id===last.id);if(i!==-1){history[i]=last;writeStore(historyKey,history);}}
}
async function action(kind,button){
  const a=actor(),id=button.dataset.id,k=button.dataset.key;
  const skill=()=>a.skills.find(s=>s.id===id),wpn=()=>a.weapons.find(w=>w.id===id);
  switch(kind){
    case 'tab':tab=id;render();return;
    case 'new':{const name=prompt('ชื่อตัวละคร','นักสืบใหม่');if(name===null)return;const n=newActor(str(name,100)||'นักสืบใหม่');actors.push(n);activeId=n.id;tab='sheet';break;}
    case 'delete':if(busy)return flash('รอผลทอยก่อน');if(!confirm('ลบ '+a.name+' จากเบราว์เซอร์นี้?'))return;actors=actors.filter(x=>x.id!==a.id);if(!actors.length)actors.push(newActor());activeId=actors[0].id;break;
    case 'import':$('#import-file').click();return;
    case 'export':{const blob=new Blob([JSON.stringify({format:'coc7-obr-v1',actors},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),el=document.createElement('a');el.href=url;el.download='CoC7_Investigators.json';el.click();setTimeout(()=>URL.revokeObjectURL(url),1000);flash('ส่งออก JSON แล้ว');return;}
    case 'derive':{const d=derived(a.stats,a.age);a.hpMax=d.hp;a.mpMax=d.mp;a.hp=Math.min(a.hp,a.hpMax);a.mp=Math.min(a.mp,a.mpMax);a.mov=d.mov;a.db=d.db;a.build=d.build;flash('คำนวณ HP max, MP max, MOV, DB และ Build แล้ว');break;}
    case 'adjust':a[k]=int(a[k]+Number(button.dataset.n),0,k==='hp'?a.hpMax:k==='mp'?a.mpMax:k==='san'?a.sanMax:999);break;
    case 'stat-roll':return roll(baseJob(k.toUpperCase(),CHARACTERISTICS.includes(k)?a.stats[k]:a[k],{pushAllowed:CHARACTERISTICS.includes(k),...(k==='luck'||k==='san'?{difficulty:'regular',mod:0}:{})}));
    case 'san-check':return roll(baseJob('SAN check',a.san,{difficulty:'regular',mod:0,purpose:'san',sanLoss:JSON.stringify([sanPass,sanFail])}));
    case 'san-resolve':{
      if(last.applied)return flash('ใช้ SAN loss นี้แล้ว');const [yes,no]=JSON.parse(last.sanLoss||'["0","1"]');const loss=last.outcome.passed?yes:no;
      if(/^\d+$/.test(loss)){if(!confirm('หัก SAN '+loss+'?'))return;a.san=Math.max(0,a.san-Number(loss));last.applied=true;refreshLast();break;}
      return roll(diceJob('SAN loss',loss,{purpose:'san-loss'}));
    }
    case 'apply-san':if(!last.applied&&last.actorId===a.id&&confirm('หัก SAN '+Math.max(0,Math.floor(last.outcome.value))+'?')){a.san=Math.max(0,a.san-Math.max(0,Math.floor(last.outcome.value)));last.applied=true;refreshLast();break;}return;
    case 'add-skill':{const name=prompt('ชื่อทักษะ');if(!name?.trim())return;a.skills.push({id:uid(),name:str(name.trim(),100),value:0,push:true,marked:false});filter='';markedOnly=false;break;}
    case 'defaults':{
      const existing=new Set(a.skills.map(s=>s.name.toLowerCase()));
      for(const [name,value] of starterSkills)if(!existing.has(name.toLowerCase()))a.skills.push({id:uid(),name,value,push:!name.startsWith('Firearms')&&name!=='Cthulhu Mythos'&&name!=='Credit Rating',marked:false});
      flash('เพิ่มทักษะพื้นฐานที่ยังไม่มีแล้ว');break;}
    case 'rename-skill':{const s=skill();if(!s)return;const name=prompt('ชื่อทักษะ',s.name);if(!name?.trim())return;a.weapons.filter(w=>w.skill===s.name).forEach(w=>w.skill=name.trim());s.name=str(name.trim(),100);break;}
    case 'remove-skill':if(!confirm('ลบทักษะ '+skill()?.name+'?'))return;a.skills=a.skills.filter(s=>s.id!==id);break;
    case 'skill-roll':{const s=skill();if(!s)return;return roll(baseJob(s.name,s.value,{pushAllowed:s.push,skillId:s.id}));}
    case 'mark':{const s=a.skills.find(s=>s.id===last.skillId);if(s)s.marked=true;break;}
    case 'push':if(!confirm('ยืนยัน Push Roll หลัง Keeper อนุญาต? ผลล้มเหลวอาจมีผลร้ายแรง'))return;return roll({...last,id:uid(),pushed:true,pushAllowed:false});
    case 'add-weapon':a.weapons.push({id:uid(),name:'อาวุธใหม่',skill:'',damage:'1d6',db:'none',ammo:'',malfunction:''});break;
    case 'remove-weapon':if(!confirm('ลบอาวุธนี้?'))return;a.weapons=a.weapons.filter(w=>w.id!==id);break;
    case 'attack':{const w=wpn(),s=a.skills.find(s=>s.name===w?.skill);if(!s)return flash('เลือกทักษะที่ใช้โจมตีก่อน',true);return roll(baseJob(w.name+' — Attack',s.value,{skillId:s.id,pushAllowed:false}));}
    case 'damage':try{return roll(diceJob(wpn().name+' — Damage',buildDamage(wpn(),a)));}catch(e){return flash(e.message,true);}
    case 'custom-check':return roll(baseJob('Custom check',customScore));
    case 'custom-dice':return roll(diceJob('Custom dice',formula));
    case 'add-item':a.inventory.push({id:uid(),name:'',qty:1,note:''});break;
    case 'remove-item':a.inventory=a.inventory.filter(i=>i.id!==id);break;
    case 'clear-history':if(!confirm('ล้างประวัติการทอยของ Extension นี้?'))return;history=[];last=null;writeStore(historyKey,history);render();return;
  }
  save();render();
}
$('#app').addEventListener('click',e=>{const b=e.target.closest('button[data-action]');if(b&&!b.disabled)void action(b.dataset.action,b).catch(err=>flash(err.message,true));});
$('#app').addEventListener('input',e=>{
  const t=e.target;if(t.id==='filter'){filter=t.value;$('#skill-rows').innerHTML=skillRows(actor());}
});
$('#app').addEventListener('change',e=>{
  const t=e.target,a=actor(),v=t.value,ds=t.dataset;
  if(t.id==='actor-select'){activeId=v;filter='';markedOnly=false;}
  else if(t.id==='difficulty'){difficulty=v;return;}
  else if(t.id==='modifier'){modifier=Number(v);return;}
  else if(t.id==='target'){target=v;return;}
  else if(t.id==='formula'){formula=v;return;}
  else if(t.id==='custom-score'){customScore=int(v);return;}
  else if(t.id==='san-pass'){sanPass=v;return;}
  else if(t.id==='san-fail'){sanFail=v;return;}
  else if(t.id==='marked-only'){markedOnly=t.checked;render();return;}
  else if(t.id==='filter'){return;}
  else if(ds.stat){a.stats[ds.stat]=int(v);}
  else if(ds.field){let k=ds.field;a[k]=['hp','hpMax','mp','mpMax','san','sanMax','luck','mov'].includes(k)?int(v):k==='build'?int(v,-99,99):str(v,k==='notes'?30000:120);if(k==='hpMax')a.hp=Math.min(a.hp,a.hpMax);if(k==='mpMax')a.mp=Math.min(a.mp,a.mpMax);if(k==='sanMax')a.san=Math.min(a.san,a.sanMax);if(k==='hp'||k==='mp'||k==='san')a[k]=Math.min(a[k],a[k+'Max']);}
  else if(ds.condition){a.conditions??={};a.conditions[ds.condition]=t.checked;}
  else if(ds.skill){const s=a.skills.find(s=>s.id===ds.skill);if(s){s[ds.prop]=ds.prop==='value'?int(v):t.checked;if(ds.prop==='value')s.needsReview=false;}}
  else if(ds.weapon){const w=a.weapons.find(w=>w.id===ds.weapon);if(w)w[ds.prop]=str(v,120);}
  else if(ds.item){const i=a.inventory.find(i=>i.id===ds.item);if(i)i[ds.prop]=ds.prop==='qty'?int(v):str(v,500);}
  else return;
  save();
  // Keep the current DOM during text/number blur so a click on a neighboring Roll button
  // is not lost when the browser fires change before click.
  if(t.id==='actor-select'||ds.weapon&&ds.prop==='skill'){render();return;}
  if(ds.stat){t.value=a.stats[ds.stat];t.parentElement.querySelector('.threshold').textContent=Math.floor(a.stats[ds.stat]/2)+' / '+Math.floor(a.stats[ds.stat]/5);}
  if(ds.skill&&ds.prop==='value'){const s=a.skills.find(s=>s.id===ds.skill);t.value=s.value;const values=t.closest('.skill-row').querySelectorAll('.threshold');values[0].textContent=Math.floor(s.value/2);values[1].textContent=Math.floor(s.value/5);t.closest('.skill-row').querySelector('.review')?.remove();}
  if(ds.field==='name'){const current=$('#actor-select').selectedOptions[0];if(current)current.textContent=a.name+' · '+a.kind;}
  if(ds.field==='kind'){const current=$('#actor-select').selectedOptions[0];if(current)current.textContent=a.name+' · '+a.kind;}
  if(ds.field&&['hp','hpMax','mp','mpMax','san','sanMax','luck','mov','build'].includes(ds.field)){t.value=a[ds.field];const field=ds.field.replace('Max','');const cur=$('[data-field="'+field+'"]');if(cur)cur.value=a[field];}
});
$('#import-file').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{if(file.size>10*1024*1024)throw Error('ไฟล์ JSON ใหญ่เกิน 10 MB');const incoming=importActors(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));actors.push(...incoming);activeId=incoming[0].id;tab='sheet';filter='';markedOnly=false;const ok=save();render();if(ok)flash(incoming.length===1?'อัปโหลด '+incoming[0].name+' สำเร็จ — ตรวจสอบข้อมูลแล้วกดทอยได้เลย':'อัปโหลด '+incoming.length+' ตัวละครสำเร็จ');}catch(err){flash('นำเข้าไม่สำเร็จ: '+err.message,true);}
});
$('#connection').addEventListener('click',()=>void probe());
function initialize(){
  const scope=local?['local','preview']:[OBR.room.id,OBR.player.id];
  key=storageKey(...scope,'actors');historyKey=storageKey(...scope,'history');load();render();
  if(local){setStatus('local',offlineLabel);return;}
  OBR.broadcast.onMessage(CHANNEL.status,({data})=>{clearTimeout(probeTimer);setStatus(data?.state??'error',data?.detail??'');if(data?.busy&&!busy){busy=true;render();}else if(!data?.busy&&busy&&!pendingId){busy=false;render();}});
  OBR.broadcast.onMessage(CHANNEL.event,({data})=>{
    if(!data?.id)return;
    if(pendingId&&data.id!==pendingId)return;
    clearTimeout(requestTimer);pendingId='';busy=false;
    if(data.error){flash(data.error,true);render();return;}
    if(!data.outcome)return;
    readHistory();
    if(!history.some(e=>e.id===data.id))history=[data,...history].slice(0,100);
    last=data;render();flash(describe(data));
  });
  void probe();
}
if(local)initialize();else OBR.onReady(initialize);
