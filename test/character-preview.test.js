import test from 'node:test';
import assert from 'node:assert/strict';
import {renderArmoryProfile} from '../src/armory-client.js';

test('3D viewer uses numeric equipment only, with a still image alternative',()=>{
  const make=(tag,textContent,className)=>({tag,textContent,className,children:[],classList:{add(){},remove(){}},
    append(...items){this.children.push(...items)},querySelectorAll(){return []},setAttribute(){},remove(){this.removed=true},
    addEventListener(type,fn){this[type]=fn},style:{setProperty(){}},dataset:{}});
  const render=new Function('raidElement','raidStats','window','rarityColor','setItemIcon','attachCharacterTooltip',
    'return ('+renderArmoryProfile.toString()+')')(make,()=>{},{matchMedia:()=>({matches:false})},()=>'',()=>{},()=>{});
  const input={name:'Test Priest',raceId:1,gender:'FEMALE',render:'static.png',gear:[
    {slotType:'HEAD',id:100,displayId:123,slot:'Head',name:'Helmet',details:[],enchants:[]},
    {slotType:'MAIN_HAND',id:200,displayId:456,slot:'Main Hand',name:'Staff',details:[],enchants:[]}
  ]};
  const sheet=render(input).equipment;
  const model=sheet.children.find(n=>n.className==='character-showcase');
  const frame=model.children.find(n=>n.tag==='iframe');
  assert.ok(frame.srcdoc.includes('wow.zamimg.com/modelviewer/classicplus/'));
  assert.ok(frame.srcdoc.includes('{"id":2,"items":[[1,123],[21,456]]}'));
  assert.ok(!frame.srcdoc.includes(input.name));
  const button=model.children.find(n=>n.tag==='button');
  button.click();
  assert.equal(frame.removed,true);
  assert.equal(model.children.find(n=>n.tag==='img').hidden,false);
  assert.equal(sheet.children.at(-1).className,'character-weapons');
  const fallback=render({...input,raceId:null}).equipment.children.find(n=>n.className==='character-showcase');
  assert.equal(fallback.children.some(n=>n.tag==='iframe'),false);
});