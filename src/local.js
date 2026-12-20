import {resolveDice,notationFor,int} from './model.js';
export function die(sides){
  if(!Number.isInteger(sides)||sides<2||sides>10000)throw Error('จำนวนด้านเต๋าไม่ถูกต้อง');
  const a=new Uint32Array(1),cap=2**32-(2**32%sides);do{crypto.getRandomValues(a);}while(a[0]>=cap);return a[0]%sides+1;
}
export function mathRoll(str,roller=die){
  const source=str.replace(/\s/g,'').toLowerCase();
  const tokens=source.match(/\d*d\d+|\d+(?:\.\d+)?|[()+*/-]/g)||[];
  if(tokens.join('')!==source||tokens.length>100)throw Error('สูตรไม่รองรับ');
  let i=0, log=[];
  function atom(){
    const t=tokens[i++];
    if(t==='('){const x=plus();if(tokens[i++]!==')')throw Error('วงเล็บไม่ครบ');return x;}
    if(t==='-')return -atom();if(t==='+')return atom();
    if(/^\d*d\d+$/.test(t??'')){const [n,s]=t.split('d');const count=Number(n||1),sides=Number(s);if(count<1||count>100)throw Error('จำนวนลูกเต๋าเกินขอบเขต');
      const values=Array.from({length:count},()=>roller(sides));log.push(t+' ['+values.join(', ')+']');return values.reduce((a,b)=>a+b,0);}
    if(/^\d+(?:\.\d+)?$/.test(t??''))return Number(t);throw Error('สูตรไม่ถูกต้อง');
  }
  function times(){let x=atom();while(['*','/'].includes(tokens[i])){const op=tokens[i++],y=atom();x=op==='*'?x*y:x/y;}return x;}
  function plus(){let x=times();while(['+','-'].includes(tokens[i])){const op=tokens[i++],y=times();x=op==='+'?x+y:x-y;}return x;}
  const value=plus();if(i!==tokens.length||!Number.isFinite(value))throw Error('สูตรคำนวณไม่ได้');return {totalValue:value,rollSummary:log.join(' · ')+' = '+value};
}
export function localRoll(job){
  let raw;
  if(job.kind==='check'){
    const mod=int(job.mod,-2,2);
    raw=mod===0?{totalValue:die(100)}:{groups:[{dice:[{value:die(10)}]},{dice:Array.from({length:1+Math.abs(mod)},()=>({value:die(10)}))}]};
  }else raw=mathRoll(notationFor(job));
  return {...job,outcome:resolveDice(job,raw),time:Date.now(),source:'Local preview',summary:raw.rollSummary||''};
}
