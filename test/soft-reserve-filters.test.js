import assert from 'node:assert/strict';
import test from 'node:test';
import { raidBosses, matchesBoss, filterRaider } from '../public/assets/soft-reserve-filters.js';

const rows = [[101,'Moonlit Blade','Chillhowl'],[102,'Flame Ring',"Del'lynar Songwood"],[103,'Moonlit Ring','Chillhowl']];
const items = new Map(rows.map(row=>[row[0],row]));
const raider = {name:'Astra Mortis',className:'Mage',spec:'Arcane',picks:[101,102]};

test('boss filters retain unique catalog order and match exact boss',()=>{
  assert.deepEqual(raidBosses(rows),['Chillhowl',"Del'lynar Songwood"]);
  assert.equal(matchesBoss(rows[0],'Chillhowl'),true);
  assert.equal(matchesBoss(rows[1],'Chillhowl'),false);
  assert.equal(matchesBoss(undefined,''),true);
});
test('roster search matches player, spec or an individual selected item and returns only matching picks',()=>{
  assert.deepEqual(filterRaider(raider,raider.name,items,'astra arcane'),{visible:true,picks:[101,102]});
  assert.deepEqual(filterRaider(raider,raider.name,items,'moonlit blade'),{visible:true,picks:[101]});
  assert.deepEqual(filterRaider(raider,raider.name,items,'Astra #102'),{visible:true,picks:[102]});
  assert.deepEqual(filterRaider(raider,raider.name,items,'moonlit ring'),{visible:false,picks:[]});
  assert.deepEqual(filterRaider(raider,raider.name,items,'blade','Chillhowl'),{visible:true,picks:[101]});
  assert.deepEqual(filterRaider(raider,raider.name,items,'blade',"Del'lynar Songwood"),{visible:false,picks:[]});
  assert.deepEqual(filterRaider(raider,raider.name,items,'',"Del'lynar Songwood"),{visible:true,picks:[102]});
  assert.deepEqual(filterRaider({...raider,picks:[]},raider.name,items,'','Chillhowl'),{visible:false,picks:[]});
});
test('blind picks stay hidden and cannot be inferred by item or boss search',()=>{
  const hidden = {...raider,picks:null};
  assert.deepEqual(filterRaider(hidden,hidden.name,items,'astra'),{visible:true,picks:null});
  assert.deepEqual(filterRaider(hidden,hidden.name,items,'blade'),{visible:false,picks:null});
  assert.deepEqual(filterRaider(hidden,hidden.name,items,'','Chillhowl'),{visible:false,picks:null});
});
