import test from 'node:test';
import assert from 'node:assert/strict';
import {openCharacterSheet} from '../src/armory-client.js';

class Element {
  constructor(tag,text,cls){this.isConnected=true; this.tagName=tag;this.textContent=text;this.className=cls;this.children=[];this.listeners={};this.attributes={};this.classList={add(){}};}
  append(...nodes){this.children.push(...nodes);}
  prepend(...nodes){this.children.unshift(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  removeAttribute(key){delete this.attributes[key];}
  getAttribute(key){return this.attributes[key];}
  setAttribute(key,value){this.attributes[key]=value;}
  addEventListener(name,callback){this.listeners[name]=callback;}
  querySelector(){return null;}
  remove(){this.removed=true;}
}
const all=root=>[root,...root.children.filter(child=>typeof child==='object').flatMap(all)];

test('embedded character sheet leaves the team page and navigation in place',async ()=>{
  const location={hash:'',search:'',pathname:'/',href:'https://solsticeguild.net/?tool=raid&view=raiding&team=team-a'};
  const document={querySelector(){throw Error('Embedded sheet must not replace the page shell');},createTextNode:text=>new Element('text',text)};
  const make=(tag,text,cls)=>new Element(tag,text,cls);
  const requests=[];
  const open=new Function('document','location','raidElement','tablerIcon','guildIcon','armorySpecs','guildRequest','armoryRequest','renderArmoryProfile','renderCharacterTalents','const characterSectionIcon=tablerIcon;return ('+openCharacterSheet.toString()+')')(document,location,make,()=>make('svg'),(kind,name)=>make(kind,name),{Warrior:[],Priest:[['Holy']]},()=>new Promise(()=>{}),async path=>{requests.push(path);return {character:{name:'Example Priest',portrait:'https://example.org/avatar.jpg',itemLevel:47,race:'Human',gender:'FEMALE',guild:'Solstice',className:'Priest',level:58,experience:101150}}},()=>({}),()=>make('div'));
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
  const panel=make('div');
  open({character:'Example Priest',armorySlug:'example-priest',class_name:'Priest',spec:'Holy'},null,false,{target:panel});
  await new Promise(resolve=>setImmediate(resolve));
  const nodes=all(panel);
  assert.deepEqual(nodes.filter(n=>n.className==='character-identity-icon').map(n=>n.title),['Priest','Human','Holy']);
  assert.equal(nodes.find(n=>n.className==='character-headshot').children[0].src,'https://example.org/avatar.jpg');
  const metrics=nodes.find(n=>n.className==='character-header-metrics');
  assert.equal(all(metrics).find(n=>n.tagName==='progress').value,101150);
  assert.equal(all(metrics).find(n=>n.className==='character-ilvl').textContent,'Item level 47');
  assert.ok(!nodes.some(n=>String(n.textContent).includes('Solstice')));
  assert.ok(!nodes.some(node=>node.className==='character-refresh'));
  assert.deepEqual(requests,['?name=example-priest&region=us']);
  open({character:'Example Priest',armorySlug:'example-priest',class_name:'Priest'},null,false,{target:panel});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(requests,['?name=example-priest&region=us','?name=example-priest&region=us']);
  target.children[0].close();
  assert.equal(closed,1);
  assert.equal(target.children[0].removed,true);
});
