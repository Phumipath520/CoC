import {notationFor,resolveDice,TH_LEVELS,LEVELS,uid,str} from './model.js';
export const NS='community.coc7-investigator-ledger';
export const CHANNEL={probe:NS+'/probe',status:NS+'/status',request:NS+'/request',event:NS+'/event',pub:NS+'/public-result'};
export const storageKey=(room,player,kind)=>NS+'/'+encodeURIComponent(room)+'/'+encodeURIComponent(player)+'/'+kind;
export function readStore(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
export function writeStore(key,val){try{localStorage.setItem(key,JSON.stringify(val));return true;}catch{return false;}}
export function describe(entry){
  const name=str(entry.actor,45), label=str(entry.label,55), outcome=entry.outcome;
  if(!outcome)return name+' · '+label;
  const lead=name+' · '+label+(entry.pushed?' (Pushed)':'')+' → '+outcome.value;
  if(entry.kind!=='check')return lead;
  const candidates=outcome.candidates?' ['+outcome.candidates.join('/')+']':'';
  return lead+'/'+outcome.target+' · '+LEVELS[outcome.level]+' · '+(outcome.passed?'ผ่าน':'ไม่ผ่าน')+candidates;
}
export function safeJob(raw){
  if(!raw||!['check','dice'].includes(raw.kind))throw Error('ชนิดการทอยไม่ถูกต้อง');
  const job={kind:raw.kind,id:str(raw.id??uid(),100),actor:str(raw.actor,100)||'Investigator',actorId:str(raw.actorId,100),label:str(raw.label,120)||'Roll',
    difficulty:['regular','hard','extreme'].includes(raw.difficulty)?raw.difficulty:'regular',
    mod:Math.max(-2,Math.min(2,Math.trunc(Number(raw.mod)||0))),score:Math.max(0,Math.min(999,Math.trunc(Number(raw.score)||0))),
    target:['everyone','self','dm'].includes(raw.target)?raw.target:'self',pushed:!!raw.pushed,pushAllowed:!!raw.pushAllowed,skillId:str(raw.skillId,100),formula:str(raw.formula,160),purpose:str(raw.purpose,25),sanLoss:str(raw.sanLoss,120)};
  job.notation=notationFor(job);return job;
}
export function makeBridge({obr,playerId,playerName,historyKey,notify,timeoutMs=90000,readyMs=1800,store=readStore,save=writeStore}){
  let pending=null,checking=false;
  const seen=new Set();
  const send=(ch,data,destination='LOCAL')=>obr.broadcast.sendMessage(ch,data,{destination});
  const status=(state,detail='',probeId='')=>send(CHANNEL.status,{state,detail,probeId,busy:!!pending});
  const emit=entry=>send(CHANNEL.event,entry);
  const toast=(entry)=>notify(describe(entry),entry.kind==='check'?(entry.outcome.passed?'SUCCESS':'WARNING'):'INFO');
  function persist(entry){const prev=store(historyKey,[]); const list=[entry,...(Array.isArray(prev)?prev:[]).filter(x=>x.id!==entry.id)].slice(0,100);save(historyKey,list);}
  function checkReady(){
    return new Promise(resolve=>{
      const requestId=uid();let done=false;
      const finish=ok=>{if(done)return;done=true;clearTimeout(timer);off();resolve(ok);};
      const off=obr.broadcast.onMessage('dice-plus/isReady',({data})=>{if(data?.requestId===requestId&&data.ready===true)finish(true);});
      const timer=setTimeout(()=>finish(false),readyMs);
      send('dice-plus/isReady',{requestId,timestamp:Date.now()}).catch(()=>finish(false));
    });
  }
  const fail=async(error, current=pending)=>{
    if(!current||pending!==current)return;clearTimeout(current.timer);pending=null;
    await emit({id:current.job.id,error:str(error,300)}).catch(()=>{});
    await status('error',str(error,300)).catch(()=>{});
    await notify(str(error,180),'ERROR').catch(()=>{});
  };
  const off=[
    obr.broadcast.onMessage(CHANNEL.probe,async({data})=>{
      if(pending){await status('busy','รอผลการทอย',data?.probeId).catch(()=>{});return;}
      const ok=await checkReady();await status(ok?'ready':'missing',ok?'Dice+ พร้อมใช้งาน':'เปิด Dice+ ในห้อง แล้วลองเชื่อมต่อใหม่',data?.probeId).catch(()=>{});
    }),
    obr.broadcast.onMessage(CHANNEL.request,async({data})=>{
      let job;
      try{job=safeJob(data);}catch(e){await emit({id:data?.id,error:e.message}).catch(()=>{});return;}
      if(pending||checking){await emit({id:job.id,error:'กำลังทอยอยู่ กรุณารอผลก่อน'}).catch(()=>{});return;}
      checking=true;
      const current={job,rollId:uid(),timer:null};
      pending=current;
      await status('checking','ตรวจสอบ Dice+').catch(()=>{});
      try{
        if(!await checkReady())throw Error('ไม่พบ Dice+ ที่พร้อมใช้งาน — เปิด Dice+ ในห้องแล้วกดทอยใหม่');
        current.timer=setTimeout(()=>fail('ยังไม่ได้รับผลจาก Dice+ — ตรวจประวัติ Dice+ ก่อนทอยใหม่',current),timeoutMs);
        await status('busy','รอ Dice+ ทอยและส่งผล').catch(()=>{});
        const payload={rollId:current.rollId,playerId,playerName,rollTarget:job.target,diceNotation:job.notation,showResults:true,timestamp:Date.now(),source:NS,rollAs:job.actor.slice(0,40)};
        await send('dice-plus/roll-request',payload,job.target==='self'?'LOCAL':'ALL');
      }catch(e){await fail(e.message,current);}finally{checking=false;}
    }),
    obr.broadcast.onMessage(NS+'/roll-error',({data})=>{if(data?.rollId===pending?.rollId&&!data?.warning)void fail(data.error||'Dice+ ปฏิเสธการทอย');}),
    obr.broadcast.onMessage(NS+'/roll-result',async({data})=>{
      const current=pending;
      if(!current||data?.rollId!==current.rollId||data?.playerId!==playerId)return;
      try{
        const outcome=resolveDice(current.job,data.result);
        const entry={...current.job,outcome,source:'Dice+',rollId:current.rollId,time:Date.now(),summary:str(data.result?.rollSummary,250)};
        clearTimeout(current.timer);pending=null;
        persist(entry);
        await emit(entry).catch(()=>{});
        await status('ready','Dice+ พร้อมใช้งาน').catch(()=>{});
        await toast(entry).catch(()=>{});
        if(entry.target==='everyone'){
          seen.add(entry.id);
          await send(CHANNEL.pub,{id:entry.id,message:describe(entry),passed:entry.outcome.passed},'REMOTE').catch(()=>{});
        }
      }catch(e){await fail(e.message,current);}
    }),
    obr.broadcast.onMessage(CHANNEL.pub,({data})=>{
      if(!data?.id||typeof data.message!=='string'||seen.has(data.id))return;
      seen.add(data.id);if(seen.size>300)seen.delete(seen.values().next().value);
      void notify(str(data.message,250),data.passed===true?'SUCCESS':data.passed===false?'WARNING':'INFO').catch(()=>{});
    })
  ];
  return ()=>{off.forEach(f=>f());clearTimeout(pending?.timer);};
}
