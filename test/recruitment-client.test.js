import test from 'node:test';
import assert from 'node:assert/strict';
import {renderRecruitment} from '../src/recruitment-client.js';
import {armorySpecs} from '../src/armory.js';
import {recruitmentRoles} from '../src/recruitment.js';

test('officer view loads saved settings and opens the position form with no listings',()=>{
  class Element {
    children=[];
    constructor(tag,text){this.tag=tag;this.textContent=text;}
    setAttribute(){}
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(...nodes){this.children=nodes;this.value=nodes[0]?.value;}
    focus(){}
  }
  const render=new Function('raidElement','Option','armorySpecs','recruitmentRoles',
    'return ('+renderRecruitment.toString()+')')((...args)=>new Element(...args),
    class {constructor(text,value){this.value=value;}},armorySpecs,recruitmentRoles);
  const root=new Element('main');
  const settings={description:'Raid team',schedule:'Tue 9 PM ET',discord:'https://discord.gg/example'};
  render(root,{settings,listings:[]});
  const all=node=>[node,...(node.children??[]).flatMap(all)];
  const nodes=all(root);
  assert.deepEqual(nodes.filter(n=>n.tag==='input').map(n=>n.value),Object.values(settings));
  const form=nodes.find(n=>n.tag==='form');
  assert.equal(form.hidden,true);
  nodes.find(n=>n.textContent==='Add position').onclick();
  assert.equal(form.hidden,false);
});
