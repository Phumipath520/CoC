import test from 'node:test';import assert from 'node:assert/strict';
import {makeBridge,CHANNEL,NS} from '../src/bridge.js';
const sleep=(ms=10)=>new Promise(r=>setTimeout(r,ms));
function mock(){
  const listeners=new Map(),sent=[],notifications=[],history=new Map();
  const fire=(channel,data)=>{for(const fn of [...(listeners.get(channel)||[])])fn({data,connectionId:'test'});};
  const obr={broadcast:{onMessage:(c,fn)=>{const s=listeners.get(c)||new Set();s.add(fn);listeners.set(c,s);return()=>s.delete(fn);},
    sendMessage:async(c,data,opts)=>{sent.push({c,data,opts});fire(c,data);}}};
  const stop=makeBridge({obr,playerId:'P1',playerName:'Keeper',historyKey:'h',notify:async(m,v)=>notifications.push({m,v}),timeoutMs:120,readyMs:30,store:(k,d)=>history.get(k)??d,save:(k,v)=>history.set(k,v)});
  return {obr,sent,fire,history,notifications,stop,ready:()=>obr.broadcast.onMessage('dice-plus/isReady',({data})=>{if(!data.ready)fire('dice-plus/isReady',{requestId:data.requestId,ready:true});})};
}
const job={id:'J1',kind:'check',actor:'Alice',label:'Spot Hidden',score:60,difficulty:'hard',mod:1,target:'everyone'};
test('Dice+ exact payload, real matching result, shared custom popup and history',async()=>{
  const m=mock();m.ready();m.fire(CHANNEL.request,job);await sleep();
  const req=m.sent.find(x=>x.c==='dice-plus/roll-request');
  assert.equal(req.data.showResults,true);assert.equal(req.data.diceNotation,'1d10#Units, 2d10#Tens');assert.equal(req.data.source,NS);assert.equal(req.data.playerId,'P1');
  m.fire(NS+'/roll-result',{rollId:'ignored',playerId:'P1',result:{totalValue:1}});assert.equal(m.history.size,0);
  m.fire(NS+'/roll-result',{rollId:req.data.rollId,playerId:'P1',result:{totalValue:18,groups:[{dice:[{value:8}]},{dice:[{value:1},{value:9}]}]}});
  await sleep();
  assert.equal(m.history.get('h')[0].outcome.value,18);assert.equal(m.history.get('h')[0].outcome.passed,true);
  assert(m.notifications.some(n=>n.m.includes('18/30')));
  assert.equal(m.sent.find(x=>x.c===CHANNEL.pub).opts.destination,'REMOTE');m.stop();
});
test('self roll remains local and does not broadcast custom result',async()=>{
  const m=mock();m.ready();m.fire(CHANNEL.request,{...job,target:'self',mod:0});await sleep();
  const req=m.sent.find(x=>x.c==='dice-plus/roll-request');assert.equal(req.opts.destination,'LOCAL');
  m.fire(NS+'/roll-result',{rollId:req.data.rollId,playerId:'P1',result:{totalValue:100}});await sleep();
  assert.equal(m.history.get('h')[0].outcome.level,'fumble');assert(!m.sent.some(x=>x.c===CHANNEL.pub));m.stop();
});
test('missing Dice+ reports error and never falls back',async()=>{
  const m=mock();m.fire(CHANNEL.request,job);await sleep(60);
  assert(!m.sent.some(x=>x.c==='dice-plus/roll-request'));assert(m.sent.some(x=>x.c===CHANNEL.event&&x.data.error));assert.equal(m.history.size,0);m.stop();
});
test('Dice+ error and timeout do not fabricate a result',async()=>{
  const m=mock();m.ready();m.fire(CHANNEL.request,job);await sleep();
  let req=m.sent.find(x=>x.c==='dice-plus/roll-request');m.fire(NS+'/roll-error',{rollId:req.data.rollId,error:'bad dice'});await sleep();
  assert(m.sent.some(x=>x.c===CHANNEL.event&&x.data.error==='bad dice'));assert.equal(m.history.size,0);
  m.fire(CHANNEL.request,{...job,id:'J2'});await sleep(160);
  assert(m.sent.some(x=>x.c===CHANNEL.event&&x.data.id==='J2'&&x.data.error));m.stop();
});
