import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Run the actual app event handlers with a minimal DOM/storage double and local-mode SDK.
// The full browser and Owlbear iframe are not simulated here.
test('upload control opens JSON chooser, imports character, selects it, persists, rejects invalid files',async()=>{
  const elements=new Map(), stored=new Map();
  const make=()=>({innerHTML:'',textContent:'',className:'',dataset:{},events:{},clicks:0,addEventListener(name,fn){this.events[name]=fn;},click(){this.clicks++;}});
  globalThis.document={querySelector(selector){if(!elements.has(selector))elements.set(selector,make());return elements.get(selector);}};
  globalThis.localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)};
  const originalTimeout=globalThis.setTimeout;
  globalThis.setTimeout=(fn,ms)=>{const t=originalTimeout(fn,ms);t.unref();return t;};
  try{
    const app=new URL('../src/app.js',import.meta.url);
    let code=readFileSync(app,'utf8').replace("import OBR from '@owlbear-rodeo/sdk';","const OBR={isAvailable:false};").replace(/from '(\.\/[^']+)'/g,(_,path)=>"from '"+new URL(path,app).href+"'");
    await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
    const main=elements.get('#app'), file=elements.get('#import-file'), toast=document.querySelector('#toast');
    assert.match(main.innerHTML,/อัปโหลดตัวละคร \(\.json\)/);
    main.events.click({target:{closest:()=>({dataset:{action:'import'},disabled:false})}});
    assert.equal(file.clicks,1);
    const raw={Investigator:{Header:{GameVersion:'7th Edition'},PersonalDetails:{Name:'UI synthetic'},Characteristics:{STR:'67',CON:'50',SIZ:'50',DEX:'70',APP:'50',INT:'50',POW:'45',EDU:'65'},Skills:{Skill:{name:'Dodge',value:'45'}}}};
    await file.events.change({target:{files:[{size:100,text:async()=>JSON.stringify(raw)}],value:'test.json'}});
    assert.match(main.innerHTML,/UI synthetic/);
    assert.match(main.innerHTML,/value="67" data-stat="STR"/);
    assert.match(toast.textContent,/สำเร็จ/);
    const storage=JSON.parse([...stored.values()][0]);assert.equal(storage.actors.length,2);assert.equal(storage.actors[1].id,storage.activeId);assert.equal(storage.actors[1].skills[0].value,45);
    await file.events.change({target:{files:[{size:3,text:async()=>'{!'}],value:'broken.json'}});
    assert.match(toast.textContent,/นำเข้าไม่สำเร็จ/);
    assert.equal(JSON.parse([...stored.values()][0]).actors.length,2);
  }finally{globalThis.setTimeout=originalTimeout;delete globalThis.document;delete globalThis.localStorage;}
});
