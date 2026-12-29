import test from 'node:test';
import assert from 'node:assert/strict';
import {atlasLoot} from '../src/atlas-loot.js';
import {reserveItems} from '../src/reserve-items.js';
import {validate} from '../src/atlas-refresh.js';

const snapshot=()=>({file:10618987,version:'1.0.6',extra:{},drops:structuredClone(atlasLoot)});
test('SR refresh matches bundled data and preserves token mapping',()=>{
  assert.deepEqual(validate(snapshot()),reserveItems);
  const s=snapshot();
  s.drops['hyjal-summit'].find(row=>row[6])[6].pop();
  assert.throws(()=>validate(s),/Token mapping/);
});
test('SR refresh accepts additions without changing the active catalog',()=>{
  const s=snapshot();
  s.drops['barrow-deeps'].push([999999,'New drop','Boss','Feet',4]);
  assert.throws(()=>validate(s),/Missing item metadata/);
  s.extra[999999]=[72,'inv_boots_01','','',{binding:'Binds when picked up'}];
  assert.equal(validate(s)['barrow-deeps'].length,148);
  assert.equal(reserveItems['barrow-deeps'].length,147);
});
test('SR refresh rejects incomplete or duplicated data',()=>{
  const s=snapshot(),rows=s.drops['onyxias-lair'];
  rows.pop();
  assert.throws(()=>validate(s),/removed/);
  rows.push(rows[0]);
  assert.throws(()=>validate(s),/Duplicate/);
});
