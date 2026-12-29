import test from 'node:test';
import assert from 'node:assert/strict';
import {reserveItems} from '../src/reserve-items.js';
import {baseline,materialize,refreshSources} from '../src/atlas-refresh.js';

const snapshot=()=>structuredClone(baseline);
test('SR refresh matches bundled data and preserves token mapping',()=>{
  assert.deepEqual(materialize(snapshot()),reserveItems);
  const s=snapshot();
  s.drops['hyjal-summit'].find(row=>row[6])[6].pop();
  assert.throws(()=>materialize(s),/Token mapping/);
});
test('SR refresh accepts additions without changing the active catalog',()=>{
  const s=snapshot();
  s.drops['barrow-deeps'].push([999999,'New drop','Boss','Feet',4]);
  assert.throws(()=>materialize(s),/Missing item metadata/);
  s.extra[999999]=[72,'inv_boots_01','','',{binding:'Binds when picked up'}];
  assert.equal(materialize(s)['barrow-deeps'].length,152);
  assert.equal(reserveItems['barrow-deeps'].length,151);
});
test('SR refresh rejects incomplete or duplicated data',()=>{
  const s=snapshot(),rows=s.drops['onyxias-lair'];
  rows.pop();
  assert.throws(()=>materialize(s),/removed/);
  rows.push(rows[0]);
  assert.throws(()=>materialize(s),/Duplicate/);
});

const raid='barrow-deeps';
const npc={id:259913,name:'Umbrinoth',zoneId:16871};
function database(ids) {
  return {npcs:[npc],items:ids.map(id=>({id,name:'Test drop',icon:'inv_test',quality:4,
    type:6,armorType:4,bindType:1,scalingOptions:{0:{ilvl:72}},
    sources:[{drop:{npcId:npc.id,zoneId:npc.zoneId}}]}))};
}
const offline=async()=>{throw Error('offline')};
test('WoWSims alone adds gear, excludes tier rewards, and preserves existing drops',async()=>{
  const reward=baseline.drops[raid].find(r=>r[6])[6][0];
  const db=database([999999,999999,reward,baseline.drops[raid][0][0]]);
  const state=await refreshSources(baseline,async()=>null,async()=>db);
  assert.equal(state.supplements.length,6);
  assert.equal(materialize(state)[raid].length,152);
  assert.deepEqual(await refreshSources(baseline,offline,async()=>db,()=>{}),state);
  assert.deepEqual(materialize(structuredClone(state)),materialize(state));
});
test('AtlasLoot takes priority when a supplemental drop becomes native',async()=>{
  const next=snapshot();
  next.file++;
  next.drops[raid].push([278685,'Armplates of Dominion','Corrected boss','Wrist, Plate',4]);
  next.extra[278685]=next.supplements.find(x=>x.row[0]===278685).facts;
  const result=await refreshSources(baseline,async()=>next,offline,()=>{});
  const matches=materialize(result)[raid].filter(r=>r[0]===278685);
  assert.equal(matches.length,1);
  assert.equal(matches[0][2],'Corrected boss');
});
test('both unavailable leaves active data intact',async()=>{
  assert.equal(await refreshSources(baseline,offline,offline,()=>{}),baseline);
});
