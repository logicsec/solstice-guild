import test from 'node:test';
import assert from 'node:assert/strict';
import {renderDetailedStats} from '../src/armory-client.js';
import {characterStatGroups} from '../src/character-data.js';

function element(tag,text,cls) {
  return {tag,text,cls,children:[],append(...children){this.children.push(...children)},setAttribute(){}};
}
const render = new Function('raidElement','document','return ('+renderDetailedStats.toString()+')')(
  element,{createElementNS:(_,tag)=>element(tag)}
);
test('combat stats follow class and active hybrid specialization',()=>{
  for (const [className,spec,expected] of [
    ['Priest','Shadow','Spells'],['Warlock','Affliction','Spells'],['Mage','Fire','Spells'],
    ['Hunter','Survival','Ranged'],['Rogue','Combat','Melee'],['Warrior','Protection','Melee'],
    ['Druid','Feral Combat','Melee'],['Druid','Balance','Spells'],['Paladin','Holy','Spells'],
    ['Paladin','Protection','Melee'],['Shaman','Enhancement','Melee'],['Shaman','Elemental','Spells']
  ]) {
    const columns=render({className,statGroups:characterStatGroups({})},spec).children.find(n=>n.cls==='detail-columns');
    assert.deepEqual(columns.children.map(col=>col.children[0].text),['Attributes',expected,'Defenses'],className+' '+spec);
  }
});
test('attribute bonuses and zero percentages remain distinct from missing values',()=>{
  const statGroups=characterStatGroups({strength:{effective:44,base:34},spell_hit:0});
  const sheet=render({className:'Priest',statGroups},'Shadow');
  const all=node=>[node,...node.children.flatMap(all)];
  const texts=all(sheet).map(n=>n.text);
  for(const text of ['44','(34 + 10)','0%','—'])assert.ok(texts.includes(text));
});
