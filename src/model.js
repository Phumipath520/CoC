export const CHARACTERISTICS=['STR','CON','SIZ','DEX','APP','INT','POW','EDU'];
export const ATTR_LABELS={STR:'พละกำลัง',CON:'ความแข็งแรง',SIZ:'ขนาดตัว',DEX:'ความคล่องแคล่ว',APP:'รูปลักษณ์',INT:'สติปัญญา',POW:'พลังจิต',EDU:'การศึกษา'};
export const LEVELS={critical:'Critical',extreme:'Extreme',hard:'Hard',regular:'Regular',failure:'Failure',fumble:'Fumble'};
export const TH_LEVELS={critical:'สำเร็จวิกฤต',extreme:'สำเร็จระดับสุดขีด',hard:'สำเร็จระดับยาก',regular:'สำเร็จปกติ',failure:'ล้มเหลว',fumble:'ล้มเหลววิกฤต'};
export const uid=()=>globalThis.crypto?.randomUUID?.()??('id-'+Date.now()+'-'+Math.random().toString(36).slice(2));
export const str=(v, n=150)=>String(v??'').slice(0,n);
const isNum=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
export const int=(v,min=0,max=999, fallback=0)=>isNum(v)?Math.max(min,Math.min(max,Math.trunc(Number(v)))):fallback;
export const threshold=(score,difficulty)=>difficulty==='extreme'?Math.floor(score/5):difficulty==='hard'?Math.floor(score/2):score;
export function classify(roll,score,difficulty='regular'){
  if(!Number.isInteger(roll)||roll<1||roll>100)throw Error('ผล d100 ไม่ถูกต้อง');
  score=int(score);
  const target=threshold(score,difficulty);
  const level=roll===1?'critical':roll===100||(score<50&&roll>=96)?'fumble':
      roll<=Math.floor(score/5)?'extreme':roll<=Math.floor(score/2)?'hard':roll<=score?'regular':'failure';
  return {level,target,passed:level==='critical'||(!['failure','fumble'].includes(level)&&roll<=target)};
}
export function percentileCandidates(units,tens,modifier){
  if(!Number.isInteger(modifier)||Math.abs(modifier)>2||!Array.isArray(tens)||tens.length!==1+Math.abs(modifier))throw Error('จำนวนลูกเต๋าไม่ถูกต้อง');
  const digit=n=>{if(!Number.isInteger(n)||n<0||n>10)throw Error('ค่า d10 ไม่ถูกต้อง');return n%10;};
  const u=digit(units), digits=tens.map(digit);
  const candidates=digits.map(t=>10*t+u||100);
  return {units:u,tens:digits,candidates,value:modifier>0?Math.min(...candidates):modifier<0?Math.max(...candidates):candidates[0]};
}
export function derived(stats,age){
  const {STR,CON,SIZ,DEX,POW}=stats;
  const total=STR+SIZ;
  let db='0',build=0;
  if(total<=64){db='-2';build=-2;}else if(total<=84){db='-1';build=-1;}
  else if(total<=124){}else if(total<=164){db='1d4';build=1;}
  else if(total<=204){db='1d6';build=2;}else {build=3+Math.floor((total-205)/80);db=String(build-1)+'d6';}
  let mov=STR<SIZ&&DEX<SIZ?7:STR>SIZ&&DEX>SIZ?9:8;
  if(Number(age)>=40)mov-=Math.min(5,Math.floor((Number(age)-30)/10));
  return {hp:Math.floor((CON+SIZ)/10),mp:Math.floor(POW/5),mov:Math.max(1,mov),db,build};
}
export function newActor(name='นักสืบใหม่'){
  const stats=Object.fromEntries(CHARACTERISTICS.map(k=>[k,50]));
  return {id:uid(),name,kind:'Investigator',age:'',occupation:'',residence:'',birthplace:'',gender:'',archetype:'',era:'',portrait:'',cash:'',spending:'',assets:'',stats,
    hp:10,hpMax:10,mp:10,mpMax:10,san:50,sanMax:99,luck:50,mov:8,db:'0',build:0,armor:'0',
    skills:[{id:uid(),name:'Dodge',value:25,push:false,marked:false},{id:uid(),name:'Fighting (Brawl)',value:25,push:false,marked:false}],
    weapons:[],inventory:[],notes:'',conditions:{},adjusted:false};
}
// Accept only embedded raster images, not remote URLs or executable image formats.
export function safePortrait(raw){
  if(typeof raw!=='string'||raw.length>1400000)return '';
  const s=raw.trim(), data=s.match(/^data:image\/(jpeg|png|gif|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
  const b64=(data?data[2]:s).replace(/\s/g,'');
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)||b64.length%4!==0)return '';
  let header;try{header=atob(b64.slice(0,24));}catch{return '';}
  const type=header.startsWith('\xff\xd8\xff')?'jpeg':header.startsWith('\x89PNG\r\n\x1a\n')?'png':/^GIF8[79]a/.test(header)?'gif':header.startsWith('RIFF')&&header.slice(8,12)==='WEBP'?'webp':'';
  return type&&(!data||data[1].toLowerCase()===type)?'data:image/'+type+';base64,'+b64:'';
}
export function cleanActor(raw){
  if(!raw||typeof raw!=='object'||!raw.stats)throw Error('ข้อมูลตัวละครไม่ถูกต้อง');
  const a=newActor(str(raw.name,100)||'Unnamed');
  a.id=uid();
  for(const key of ['kind','age','occupation','residence','birthplace','gender','archetype','era','cash','spending','assets','db','armor']) a[key]=str(raw[key]??a[key],120);
  a.portrait=safePortrait(raw.portrait);
  for(const k of CHARACTERISTICS)a.stats[k]=int(raw.stats[k],0,999,50);
  for(const k of ['hp','hpMax','mp','mpMax','san','sanMax','luck','mov'])a[k]=int(raw[k],0,999,a[k]);
  a.build=int(raw.build,-99,99,0);
  a.notes=str(raw.notes,30000);
  a.skills=(Array.isArray(raw.skills)?raw.skills:[]).slice(0,250).map(s=>({id:uid(),name:str(s?.name,100)||'Skill',value:int(s?.value),push:s?.push!==false,marked:!!s?.marked,occupation:!!s?.occupation,needsReview:!!s?.needsReview}));
  a.weapons=(Array.isArray(raw.weapons)?raw.weapons:[]).slice(0,100).map(w=>({id:uid(),name:str(w?.name,100)||'Weapon',skill:str(w?.skill,100),damage:str(w?.damage,120)||'1d6',db:['full','half'].includes(w?.db)?w.db:'none',ammo:str(w?.ammo,30),malfunction:str(w?.malfunction,30),range:str(w?.range,120),attacks:str(w?.attacks,30)}));
  a.inventory=(Array.isArray(raw.inventory)?raw.inventory:[]).slice(0,150).map(i=>({id:uid(),name:str(i?.name,100),qty:int(i?.qty,0,999,1),note:str(i?.note,500)}));
  a.conditions=Object.fromEntries(['majorWound','unconscious','dying','temporaryInsanity','indefiniteInsanity','prone','dead'].map(k=>[k,!!raw.conditions?.[k]]));
  return a;
}
const strip=v=>str(v,30000).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
// Dhole's House export uses XML-like single-or-array collections in JSON.
const records=v=>Array.isArray(v)?v.filter(x=>x!=null):v==null?[]:[v];
const norm=v=>str(v,200).trim().toLowerCase();
const truth=v=>v===true||norm(v)==='true'||v===1||v==='1';
const noteText=v=>v==null?'':typeof v==='object'?JSON.stringify(v):strip(v);
export function importDhole(raw){
  const i=raw?.Investigator??raw, p=i?.PersonalDetails, c=i?.Characteristics;
  if(!p||!str(p.Name).trim()||!c||!CHARACTERISTICS.every(k=>isNum(c[k])))throw Error('ไฟล์ The Dhole’s House ไม่มีชื่อหรือ Characteristics ครบทั้ง 8 ค่า');
  if(i.Header?.GameVersion&& !/7(?:th)?\s*(?:edition|ed\b)|^7$/i.test(str(i.Header.GameVersion)))throw Error('รองรับ The Dhole’s House รุ่น 7th Edition เท่านั้น');
  const a=newActor(str(p.Name,100).trim());
  for(const k of CHARACTERISTICS)a.stats[k]=int(c[k]);
  const d=derived(a.stats,p.Age);
  Object.assign(a,{age:str(p.Age),occupation:str(p.Occupation),residence:str(p.Residence),birthplace:str(p.Birthplace),
    gender:str(p.Gender),archetype:str(p.Archetype),era:str(i.Header?.GameType),portrait:safePortrait(p.Portrait),
    hp:int(c.HitPts,0,999,d.hp),hpMax:int(c.HitPtsMax,0,999,d.hp),mp:int(c.MagicPts,0,999,d.mp),mpMax:int(c.MagicPtsMax,0,999,d.mp),
    san:int(c.Sanity,0,999,a.stats.POW),sanMax:int(c.SanityMax,0,999,99),luck:int(c.Luck,0,999,0),mov:int(c.Move,0,999,d.mov),
    db:str(c.DamageBonus??i.Combat?.DamageBonus??d.db,120).toLowerCase().trim().replace(/^\+\s*/,''),build:int(c.Build??i.Combat?.Build,-99,99,d.build),
    cash:str(i.Cash?.cash,120),spending:str(i.Cash?.spending,120),assets:str(i.Cash?.assets,120)});
  if(['','none','-'].includes(a.db))a.db='0';
  const notes=[], slots=[], aliases=[];
  if(p.Portrait&&!a.portrait)notes.push('Portrait: ไม่ได้นำเข้ารูปที่ใหญ่เกินกำหนดหรือรูปแบบที่ไม่รองรับ');
  a.skills=[];
  for(const s of records(i.Skills?.Skill)){
    const base=str(s?.name,100).trim(), sub=str(s?.subskill,100).trim();
    if(!base)continue;
    if(norm(sub)==='none'){slots.push(base+' '+str(s.value,20)+'%');continue;}
    const name=str(sub?base+' ('+sub+')':base,100);
    const skill={name,value:int(s.value),occupation:truth(s.occupation),marked:false,needsReview:!isNum(s.value),push:!['fighting','firearms','cthulhu mythos','credit rating','dodge'].includes(norm(base))};
    a.skills.push(skill);
    aliases.push({base,sub,skill});
  }
  if(!a.skills.some(s=>norm(s.name)==='dodge')&&isNum(i.Combat?.Dodge?.value))a.skills.push({name:'Dodge',value:int(i.Combat.Dodge.value),push:false});
  a.weapons=records(i.Weapons?.weapon).filter(w=>w&&typeof w==='object').map(w=>{
    const name=str(w.name,100).trim()||'Weapon', ref=str(w.skillname,100).trim();
    const matches=a.skills.filter(s=>norm(s.name)===norm(ref));
    const subMatches=aliases.filter(x=>x.sub&&norm(x.sub)===norm(ref)).map(x=>x.skill);
    const matched=matches.length===1?matches[0]:!matches.length&&subMatches.length===1?subMatches[0]:null;
    if(!matched&&ref)notes.push('ตรวจสอบทักษะอาวุธ: '+name+' — '+ref+' ('+str(w.regular,20)+'%)');
    let damage=str(w.damage,120).trim().toLowerCase()||'?';
    let db='none';
    if(/\s*\+\s*(?:½|1\s*\/\s*2|half)\s*\*?\s*db$/i.test(damage)){db='half';damage=damage.replace(/\s*\+\s*(?:½|1\s*\/\s*2|half)\s*\*?\s*db$/i,'');}
    else if(/\s*\+\s*db\s*\/\s*2$/i.test(damage)){db='half';damage=damage.replace(/\s*\+\s*db\s*\/\s*2$/i,'');}
    else if(/\s*\+\s*db$/i.test(damage)){db='full';damage=damage.replace(/\s*\+\s*db$/i,'');}
    return {name,skill:matched?.name??ref,damage:damage||'?',db,range:str(w.range),attacks:str(w.attacks),ammo:str(w.ammo),malfunction:str(w.malf)};
  });
  a.inventory=records(i.Possessions?.item).filter(x=>x!=null).map(x=>{
    const description=noteText(x?.description??x);
    return {name:str(x?.name??description,100),qty:int(x?.quantity??x?.qty,0,999,1),note:description};
  });
  for(const [k,v] of Object.entries(i.Backstory??{})){const value=noteText(v);if(value)notes.push(k+': '+value);}
  for(const [k,v] of Object.entries({Talents:i.Talents,'Asset details':i.Assets,LuckMax:c.LuckMax,SanityStart:c.SanityStart,OccupationSkillPoints:c.OccupationSkillPoints,PersonalInterestSkillPoints:c.PersonalInterestSkillPoints})){
    const value=noteText(v);if(value)notes.push(k+': '+value);
  }
  if(slots.length)notes.push('ช่องทักษะเฉพาะทางที่ยังไม่ได้เลือก (None): '+slots.join(', '));
  a.notes=notes.join('\n\n');
  return cleanActor(a);
}
export function importFoundry(raw){
  const s=raw?.system??raw?.data?.data??raw?.data;
  if(!s?.characteristics||!s?.attribs)throw Error('ต้องเป็น Actor JSON ของระบบ CoC7 จาก Foundry');
  const a=newActor(str(raw.name,100)||'Imported actor');
  a.kind=raw.type==='npc'?'NPC':raw.type==='creature'?'Creature':'Investigator';
  const value=(v,f)=>int(v?.value??v,0,999,f);
  for(const k of CHARACTERISTICS)a.stats[k]=value(s.characteristics[k.toLowerCase()],0);
  const d=derived(a.stats,s.infos?.age);
  const t=s.attribs;
  Object.assign(a,{age:str(s.infos?.age),occupation:str(s.infos?.occupation),residence:str(s.infos?.residence),birthplace:str(s.infos?.birthplace),
    hp:value(t.hp,d.hp),hpMax:int(t.hp?.max,0,999,d.hp),mp:value(t.mp,d.mp),mpMax:int(t.mp?.max,0,999,d.mp),
    san:value(t.san,a.stats.POW),sanMax:int(t.san?.max,0,999,99),luck:value(t.lck,0),mov:value(t.mov,d.mov),
    db:str(t.db?.value??d.db,120),build:int(t.build?.value,-99,99,d.build),armor:str(t.armor?.value??'0')});
  const items=Array.isArray(raw.items)?raw.items:[];
  const getSystem=i=>i.system??i.data?.data??i.data??{};
  a.skills=items.filter(i=>i.type==='skill').map(i=>{
    const z=getSystem(i), adj=z.adjustments??{};
    let base=isNum(adj.base)?Number(adj.base):isNum(z.base)?Number(z.base):null;
    if(base===null&&typeof z.base==='string'){
      const f=z.base.toLowerCase().replace(/\s/g,'');
      if(/^(?:@?dex)\/2$/.test(f))base=Math.floor(a.stats.DEX/2);
      if(/^(?:@?edu)$/.test(f))base=a.stats.EDU;
    }
    const score=isNum(z.value)&&Number(z.value)>=0?Number(z.value):(base??0)+Object.entries(adj).filter(([k])=>k!=='base').reduce((n,[,v])=>n+(isNum(v)?Number(v):0),0);
    return {name:i.name,value:score,push:z.properties?.push??!(z.properties?.fighting||z.properties?.firearm||z.properties?.ranged),marked:!!(z.flags?.developement||z.flags?.development),needsReview:base===null&&!isNum(z.value)};
  });
  a.weapons=items.filter(i=>i.type==='weapon').map(i=>{
    const z=getSystem(i);const skill=items.find(k=>(k._id??k.id)===z.skill?.main?.id);
    return {name:i.name,skill:skill?.name??z.skill?.main?.name??'',damage:z.range?.normal?.damage??z.damage??'1d6',db:z.properties?.addb?'full':z.properties?.ahdb?'half':'none',ammo:z.ammo,malfunction:z.malfunction};
  });
  a.inventory=items.filter(i=>!['skill','weapon'].includes(i.type)).map(i=>({name:i.name,qty:getSystem(i).quantity??1,note:strip(getSystem(i).description?.value??'')}));
  a.notes=[strip(s.backstory),...(Array.isArray(s.biography)?s.biography.map(b=>strip(b.value??b.description??'')):[]),strip(s.description?.value)].filter(Boolean).join('\n\n');
  const c=s.conditions??{};a.conditions={majorWound:!!c.criticalWounds?.value,unconscious:!!c.unconscious?.value,dying:!!c.dying?.value,temporaryInsanity:!!c.tempoInsane?.value,indefiniteInsanity:!!c.indefInsane?.value,prone:!!c.prone?.value,dead:!!c.dead?.value};
  return cleanActor(a);
}
export function importActors(raw){
  const list=Array.isArray(raw)?raw:Array.isArray(raw?.actors)?raw.actors:[raw];
  if(!list.length||list.length>100)throw Error('นำเข้าได้ครั้งละ 1–100 ตัวละคร');
  return list.map(a=>a?.Investigator||a?.PersonalDetails&&a?.Characteristics?importDhole(a):a?.stats?cleanActor(a):importFoundry(a));
}
export function buildDamage(w,a){
  const base=str(w.damage,120).trim();if(!base)throw Error('ระบุสูตร Damage ก่อน');
  if(w.db==='none'||!a.db||a.db==='0')return base;
  const db=str(a.db,120).trim();
  if(w.db==='full') return '('+base+')+('+db+')';
  throw Error('Half DB: กรุณาใช้ช่องทอยสูตรอิสระและจัดการการปัดเศษเอง');
}
export function notationFor(job){
  if(job.kind==='check'){
    const modifier=int(job.mod,-2,2);
    return modifier===0?'1d100':'1d10#Units, '+(1+Math.abs(modifier))+'d10#Tens';
  }
  const formula=str(job.formula,160).trim();
  if(!formula||!/[dD]\d/.test(formula)||!/^[0-9dD+*/(). -]+$/.test(formula))throw Error('ใช้สูตรตัวเลขและลูกเต๋า เช่น 1d6+2 หรือ 2d6+1d4');
  return formula;
}
export function resolveDice(job,result){
  if(!result||typeof result!=='object')throw Error('Dice+ ไม่ส่งผลการทอย');
  if(job.kind==='check'){
    const mod=int(job.mod,-2,2);
    if(mod===0){
      const value=Number(result.totalValue);
      return {...classify(value,job.score,job.difficulty),value};
    }
    const groups=result.groups;
    if(!Array.isArray(groups)||groups.length!==2)throw Error('Dice+ ส่งโครงสร้างลูกเต๋าไม่ตรงกับ Bonus/Penalty');
    const faces=g=>Array.isArray(g?.dice)?g.dice.map(x=>Number(x.value)):[];
    const units=faces(groups[0]); const tens=faces(groups[1]);
    if(units.length!==1)throw Error('ไม่พบลูกเต๋าหลักหน่วย');
    const p=percentileCandidates(units[0],tens,mod);
    return {...classify(p.value,job.score,job.difficulty),...p};
  }
  if(!Number.isFinite(result.totalValue))throw Error('Dice+ ส่งผลรวมไม่ถูกต้อง');
  return {value:result.totalValue};
}
