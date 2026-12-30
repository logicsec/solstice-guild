import test from 'node:test';
import assert from 'node:assert/strict';
import {openCharacterSheet} from '../src/armory-client.js';

class Element {
  constructor(tag,text,cls){this.tagName=tag;this.textContent=text;this.className=cls;this.children=[];this.listeners={};this.attributes={};this.classList={add(){}};}
  append(...nodes){this.children.push(...nodes);}
  prepend(...nodes){this.children.unshift(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(key,value){this.attributes[key]=value;}
  addEventListener(name,callback){this.listeners[name]=callback;}
  querySelector(){return null;}
  remove(){this.removed=true;}
}
const all=root=>[root,...root.children.filter(child=>typeof child==='object').flatMap(all)];

test('embedded character sheet leaves the team page and navigation in place',()=>{
  const location={pathname:'/',href:'https://solsticeguild.net/?tool=raid&view=raiding&team=team-a'};
  const document={querySelector(){throw Error('Embedded sheet must not replace the page shell');},createTextNode:text=>new Element('text',text)};
  const make=(tag,text,cls)=>new Element(tag,text,cls);
  const open=new Function('document','location','raidElement','tablerIcon','guildIcon','armorySpecs','guildRequest','return ('+openCharacterSheet.toString()+')')(document,location,make,()=>make('svg'),(kind,name)=>make(kind,name),{Warrior:[]},()=>new Promise(()=>{}));
  const target=make('div');let closed=0;
  open({character:'Manual Warrior',class_name:'Warrior',race:'Human',guild:'Solstice'},null,false,{target,onClose:()=>closed++});
  assert.equal(target.children[0].className,'character-page-root');
  assert.equal(location.href,'https://solsticeguild.net/?tool=raid&view=raiding&team=team-a');
  assert.ok(all(target).some(node=>node.textContent==='This character has no linked Armory profile.'));
  assert.ok(all(target).some(node=>node.tagName==='class' && node.textContent==='Warrior'));
  for (const [level,experience,expected] of [[58,101150,202300],[59,0,209800],[60,0,null],[58,null,null],[58,202301,null]]) {
    const panel=make('div');
    open({character:'Example',class_name:'Warrior',level,experience},null,false,{target:panel});
    const nodes=all(panel);
    assert.ok(!nodes.some(n=>n.textContent==='Solstice Guild'));
    assert.ok(nodes.some(n=>n.textContent==='Level '+level));
    const bar=nodes.find(n=>n.tagName==='progress');
    assert.equal(bar?.max ?? null,expected);
    if (expected) assert.equal(bar.value,experience);
  }
  const badges=all(target).filter(n=>n.className==='character-identity-icon');
  assert.deepEqual(badges.map(n=>n.attributes['aria-label']),['Warrior','Human']);
  assert.ok(!all(target).some(n=>n.className==='inspector-meta' || n.className==='character-banner-art'));
  const first=target.children[0];
  all(target).find(node=>node.className==='character-refresh').listeners.click();
  assert.notEqual(target.children[0],first,'refresh rerenders only the embedded sheet');
  target.children[0].close();
  assert.equal(closed,1);
  assert.equal(target.children[0].removed,true);
});
