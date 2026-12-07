import test from 'node:test';
import assert from 'node:assert/strict';
import {auctionBrowse} from '../src/auction-browse.js';

test('Forever auction browse paths use both subclass and inventory slot',()=>{
  const {path,tree} = auctionBrowse();
  for (const [category,title,slot,branch,leaf] of [
    ['armor','Miscellaneous','FINGER','Miscellaneous','Finger'],
    ['armor','Miscellaneous',{type:'HOLDABLE'},'Miscellaneous','Held In Off-hand'],
    ['armor','Cloth','INVTYPE_CLOAK','Miscellaneous','Cloak'],
    ['armor','Shield',14,'Miscellaneous','Shields'],
    ['armor','Mail','ROBE','Mail','Chest'],
    ['armor','Libram','RELIC','Relic','Librams'],
    ['weapon','Axe','WEAPON','One-Handed','Axes'],
    ['weapon','Axe','TWOHWEAPON','Two-Handed','Axes'],
    ['weapon','Wand','RANGEDRIGHT','One-Handed','Wands'],
    ['quiver','Ammo Pouch','QUIVER','Ammo','Ammo Pouches'],
    ['container','Reagent Bag','BAG','Reagent','Reagent Bags'],
    ['consumable','Temporary',null,'Item Enhancement','Temporary'],
  ]) {
    const parent = category==='quiver' ? 'container' : category;
    assert.deepEqual(path(category,title,slot),[parent,branch,leaf]);
    assert.ok(tree[parent][branch].includes(leaf));
  }
  assert.deepEqual(path('recipe','First Aid'),['recipe','First Aid']);
  assert.deepEqual(path('quest','Quest'),['quest']);
  assert.deepEqual(path('wow-token',''),['wow-token']);
});
