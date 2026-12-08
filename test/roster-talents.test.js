import test from 'node:test';
import assert from 'node:assert/strict';
import {inferRosterBuild} from '../src/armory.js';
const group=(active,points)=>({is_active:active,specializations:Object.entries(points).map(([specialization_name,spent_points])=>({specialization_name,spent_points}))});
const infer=(cls,...groups)=>inferRosterBuild(cls,{specialization_groups:groups});
test('active talent points select the roster spec and role',()=>{
  assert.deepEqual(infer('Mage',group(false,{Fire:40}),group(true,{Frost:20,Arcane:31})),{spec:'Arcane',role:'Ranged DPS'});
  assert.deepEqual(infer('Druid',group(true,{'Feral Combat':40})),{spec:'Feral Combat',role:''});
  assert.equal(infer('Warrior',group(true,{Fury:20,Arms:20})),null);
  assert.equal(infer('Priest',group(true,{Holy:0})),null);
  assert.equal(infer('Mage',group(false,{Fire:40}),group(false,{Frost:40})),null);
});

test('Priest Shadow Magic maps to the Shadow roster specialization',()=>{
  assert.deepEqual(infer('Priest',group(true,{Discipline:14,'Shadow Magic':37})),{spec:'Shadow',role:'Ranged DPS'});
});

test('Shaman aliases and uniquely identifiable learned talents use the Elemental grid',()=>{
  assert.deepEqual(infer('Shaman',group(true,{'Elemental Combat':37,Restoration:14})),{spec:'Elemental',role:'Ranged DPS'});
  const build=group(true,{'Alternate name':37});
  build.specializations[0].talents=[{talent:{id:104773},talent_rank:5}];
  assert.deepEqual(infer('Shaman',build),{spec:'Elemental',role:'Ranged DPS'});
});
