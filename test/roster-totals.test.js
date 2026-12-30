import test from 'node:test';
import assert from 'node:assert/strict';
import {filterRaider,rosterTotals} from '../public/assets/soft-reserve-filters.js';

const catalog=new Map([[1,[1,'Corrupted Helm','Boss A']],[2,[2,'Corrupted Boots','Boss B']],[3,[3,'Crown','Boss A']]]);
const players=[[1,2],[1,3],[3]];
const summarize=(q,boss)=>rosterTotals(players.map(picks=>filterRaider({picks},'Player',catalog,q,boss)));

test('roster totals count matching picks and separate contested items from players',()=>{
  assert.deepEqual(summarize('corrupted',''),{raiders:2,hidden:false,reserves:3,items:[[1,2],[2,1]],contested:1});
  assert.deepEqual(summarize('corrupted','Boss B').items,[[2,1]]);
  assert.equal(summarize('missing','').raiders,0);
  assert.equal(summarize('','').reserves,5);
});
test('hidden reservations never contribute partial totals',()=>{
  assert.deepEqual(rosterTotals([{visible:true,picks:null},{visible:true,picks:[1]}]),{raiders:2,hidden:true});
});
