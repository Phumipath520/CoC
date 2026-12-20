import test from 'node:test';
import assert from 'node:assert/strict';
import {importActors,buildDamage,notationFor,safePortrait} from '../src/model.js';

const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j0V8AAAAASUVORK5CYII=';
function sample(){
  return {Investigator:{
    Header:{GameVersion:'7th Edition',GameType:'Modern'},
    PersonalDetails:{Name:'Synthetic test',Occupation:'Researcher',Gender:'',Age:'23',Portrait:png},
    Characteristics:{STR:'65',CON:'50',SIZ:'60',DEX:'55',APP:'65',INT:'60',POW:'50',EDU:'75',HitPts:'7',HitPtsMax:'11',MagicPts:'8',MagicPtsMax:'10',Sanity:'48',SanityMax:'96',Luck:'42',Move:'8',DamageBonus:'+1D4',Build:'1'},
    Skills:{Skill:[
      {name:'Fighting',subskill:'Brawl',value:'60',occupation:'true'},
      {name:'Art/Craft',subskill:'Basketball',value:'75'},
      {name:'Language (Own)',subskill:'Japanese',value:'76'},
      {name:'Art/Craft',subskill:'None',value:'5',occupation:'true'},
      {name:'Cthulhu Mythos',value:'3'},
      {name:'Research',value:'0'},
    ]},
    Combat:{Dodge:{value:'28'}},
    Weapons:{weapon:{name:'Unarmed',skillname:'Brawl',regular:'60',damage:'1d4+db',range:'-',attacks:'1',ammo:'-',malf:'-'}},
    Backstory:{description:'Example <b>note</b>'},Possessions:{item:{description:'Notebook'}},Cash:{cash:'$120.00',spending:'$10.00',assets:'$200.00'},
  }};
}
test('Dhole export: characteristics, resources, specialties, attack, image, finances and inventory',()=>{
  const [a]=importActors(sample());
  assert.equal(a.name,'Synthetic test');
  assert.deepEqual(a.stats,{STR:65,CON:50,SIZ:60,DEX:55,APP:65,INT:60,POW:50,EDU:75});
  assert.deepEqual([a.hp,a.hpMax,a.mp,a.mpMax,a.san,a.sanMax,a.luck,a.mov,a.db,a.build],[7,11,8,10,48,96,42,8,'1d4',1]);
  assert.deepEqual(a.skills.map(s=>s.name),['Fighting (Brawl)','Art/Craft (Basketball)','Language (Own) (Japanese)','Cthulhu Mythos','Research','Dodge']);
  assert.equal(a.skills[0].occupation,true); assert.equal(a.skills[0].marked,false);assert.equal(a.skills[0].push,false);
  assert.equal(a.skills[4].value,0); assert.equal(a.skills[5].value,28);
  assert.equal(a.weapons[0].skill,'Fighting (Brawl)'); assert.equal(a.weapons[0].attacks,'1');
  assert.equal(a.skills.find(s=>s.name===a.weapons[0].skill).value,60);
  assert.equal(notationFor({kind:'dice',formula:buildDamage(a.weapons[0],a)}),'(1d4)+(1d4)');
  assert.equal(a.portrait,'data:image/png;base64,'+png); assert.equal(a.cash,'$120.00');assert.equal(a.assets,'$200.00');
  assert.equal(a.inventory[0].name,'Notebook');assert.match(a.notes,/Example note/);assert.match(a.notes,/Art\/Craft 5%/);
});
test('single-entry skill and array weapons, half DB and unresolved skills',()=>{
  const raw=sample().Investigator;
  raw.Skills.Skill={name:'Throw',value:'40'};
  raw.Weapons.weapon=[{name:'Stone',skillname:'Throw',damage:'1d4+1/2 db'},{name:'Unmatched',skillname:'Other',damage:'1d6'}];
  const [a]=importActors(raw);
  assert.equal(a.skills[0].name,'Throw');assert.equal(a.weapons[0].skill,'Throw');assert.equal(a.weapons[0].damage,'1d4');assert.equal(a.weapons[0].db,'half');
  assert.throws(()=>buildDamage(a.weapons[0],a),/Half DB/);
  assert.equal(a.weapons[1].skill,'Other');assert.match(a.notes,/Other/);
});
test('backup/restore keeps imported image, specializations, weapons and money',()=>{
  const [a]=importActors(sample());
  const [restored]=importActors(JSON.parse(JSON.stringify({format:'coc7-obr-v1',actors:[a]})));
  for(const k of ['portrait','cash','spending','assets','notes','era'])assert.equal(restored[k],a[k]);
  assert.equal(restored.skills[0].occupation,true);assert.equal(restored.weapons[0].skill,a.weapons[0].skill);
  assert.notEqual(restored.id,a.id);
});
test('reject invalid Dhole character and unsafe portrait sources',()=>{
  assert.throws(()=>importActors({Investigator:{}}),/Characteristics/);
  const old=sample();old.Investigator.Header.GameVersion='6th Edition';assert.throws(()=>importActors(old),/7th Edition/);
  assert.equal(safePortrait('https://example.com/image.png'),'');
  assert.equal(safePortrait('data:image/svg+xml;base64,PHN2Zz4='),'');
  assert.equal(safePortrait('invalid'),'');
});
