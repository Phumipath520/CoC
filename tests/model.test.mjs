import test from 'node:test';import assert from 'node:assert/strict';
import {classify,percentileCandidates,resolveDice,notationFor,derived,importFoundry,importActors,newActor,buildDamage} from '../src/model.js';
import {mathRoll} from '../src/local.js';
test('success levels and floor thresholds',()=>{
  for(const [roll,level] of [[1,'critical'],[10,'extreme'],[11,'hard'],[25,'hard'],[26,'regular'],[50,'regular'],[51,'failure'],[99,'failure'],[100,'fumble']])assert.equal(classify(roll,50).level,level);
  assert.equal(classify(96,49).level,'fumble');
  assert.equal(classify(26,51,'hard').passed,false);
  assert.equal(classify(25,51,'hard').passed,true);
  assert.equal(classify(10,54,'extreme').passed,true);
  assert.equal(classify(11,54,'extreme').passed,false);
  assert.equal(classify(1,0).passed,true);
});
test('bonus/penalty share units and handle 00 as 100',()=>{
  assert.deepEqual(percentileCandidates(10,[10,4],1),{units:0,tens:[0,4],candidates:[100,40],value:40});
  assert.equal(percentileCandidates(10,[10,4],-1).value,100);
  assert.equal(percentileCandidates(7,[10,9,5],2).value,7);
  assert.equal(percentileCandidates(0,[0,0,0],2).value,100);
  assert.throws(()=>percentileCandidates(1,[2],1));
});
test('Dice+ response keeps group values, not summed multi-roll total',()=>{
  const job={kind:'check',score:50,difficulty:'regular',mod:1};
  const result={totalValue:20,groups:[{dice:[{value:10}]},{dice:[{value:4},{value:6}]}]};
  assert.equal(notationFor(job),'1d10#Units, 2d10#Tens');
  assert.equal(resolveDice(job,result).value,40);
  assert.equal(resolveDice({...job,mod:0},{totalValue:49}).value,49);
  assert.throws(()=>resolveDice(job,{totalValue:20}));
});
test('derived stats bands, age movement and formula',()=>{
  assert.deepEqual(derived({STR:55,SIZ:60,CON:50,DEX:70,POW:65},45),{hp:11,mp:13,mov:7,db:'0',build:0});
  assert.equal(derived({STR:100,SIZ:105,CON:50,DEX:70,POW:65},20).db,'2d6');
  assert.equal(buildDamage({damage:'1d6',db:'full'},{db:'-1'}),'(1d6)+(-1)');
  assert.throws(()=>buildDamage({damage:'1d6',db:'half'},{db:'1d4'}));
});
test('modern Foundry actor schema + adjustments + weapon linkage',()=>{
  const raw={name:'Import test',type:'character',system:{characteristics:{str:{value:65},siz:{value:50},dex:{value:70},pow:{value:60},con:{value:50},edu:{value:80}},attribs:{hp:{value:6,max:10},san:{value:47,max:95},lck:{value:42}},infos:{age:'35'},conditions:{criticalWounds:{value:true}}},items:[
    {_id:'s1',name:'Research',type:'skill',system:{base:'20',adjustments:{base:20,occupation:40,personal:5,experience:2},properties:{push:true}}},
    {name:'Formula',type:'skill',system:{base:'@dex/2',adjustments:{experience:5}}},
    {name:'Unknown',type:'skill',system:{base:'@foo'}},
    {name:'Test weapon',type:'weapon',system:{skill:{main:{id:'s1'}},range:{normal:{damage:'1d6'}},properties:{addb:true},ammo:5}},
    {name:'Notebook',type:'item',system:{quantity:2,description:{value:'<p>note</p>'}}}
  ]};
  const a=importFoundry(raw);assert.equal(a.stats.STR,65);assert.equal(a.hp,6);assert.equal(a.san,47);assert.equal(a.skills[0].value,67);assert.equal(a.skills[1].value,40);assert.equal(a.skills[2].needsReview,true);assert.equal(a.weapons[0].skill,'Research');assert.equal(a.weapons[0].db,'full');assert.equal(a.inventory[0].qty,2);assert.equal(a.conditions.majorWound,true);
  assert.equal(importActors({actors:[a]})[0].skills.length,3);
  assert.throws(()=>importActors({name:'not actor'}));
});
test('safe local arithmetic parser',()=>{
  assert.equal(mathRoll('(2d6+1)*2-1d4',()=>3).totalValue,11);
  assert.throws(()=>mathRoll('alert(1)'));assert.throws(()=>mathRoll('1d6/0',()=>3));
});
