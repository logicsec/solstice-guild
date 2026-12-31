import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validRanks} from '../public/assets/talent-builder.js';
import {foreverTalentLayout} from '../src/forever-talent-layout.js';
import {characterLookup} from '../src/public-planners.js';
test('all nine talent layouts allow first tier, reject skipped tiers and over-allocation',()=>{
  assert.equal(Object.keys(foreverTalentLayout).length,9);
  for(const trees of Object.values(foreverTalentLayout)){
    const nodes=trees.flatMap(t=>t[3]);
    const ranks=nodes.map(()=>0);
    assert.ok(validRanks(trees,ranks));
    ranks[nodes.findIndex(n=>n[2]===0)]=1;
    assert.ok(validRanks(trees,ranks));
    ranks[nodes.findIndex(n=>n[2]===1)]=1;
    assert.ok(!validRanks(trees,ranks));
    assert.ok(!validRanks(trees,nodes.map(n=>n[4])));
  }
  const trees=[['Test','','',[[1,'A',0,0,5],[2,'B',0,1,5],[3,'C',1,1,1,'',[],[[2,5]]]]]];
  assert.ok(!validRanks(trees,[5,0,1]));
  assert.ok(validRanks(trees,[0,5,1]));
  assert.ok(!validRanks(trees,[0,6,0]));
});
test('public character lookup needs a full name and displays only public armory data',async t=>{
  const env={BLIZZARD_CLIENT_ID:'lookup',BLIZZARD_CLIENT_SECRET:'test'};
  const find=async name=>(await characterLookup(env,new URL('https://solsticeguild.net/character-lookup?name='+name),null)).text();
  assert.match(await find('Astra'),/first and last/);
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.endsWith('/token'))return Response.json({access_token:'test',expires_in:100});
    if(url.includes('/equipment'))return Response.json({equipped_items:[{name:'Test robe',slot:{name:'Chest'}}]});
    if(url.includes('/specializations'))return Response.json({specialization_groups:[]});
    return Response.json({name:'Astra',surname:'Everlight',character_class:{name:'Priest'},level:60,private:'never-display'});
  });
  const html=await find('Astra+Everlight');
  assert.match(html,/<header id="top"[^]*?class="armory-search"[^]*?<\/header>/);
  assert.equal(html.match(/class="armory-search"/g)?.length,1);
  assert.doesNotMatch(html,/Search Armory/);
  assert.match(html,/Astra Everlight/);assert.match(html,/Test robe/);assert.doesNotMatch(html,/never-display/);
});

test('each public planner has one split-weight tool heading',async()=>{
  const {publicPlanner}=await import('../src/public-planners.js');
  for(const path of ['/gear-planner','/group-comp','/talent-builder','/character-lookup']){
    const response=path==='/character-lookup'?await characterLookup({},new URL('https://solsticeguild.net'+path),null):publicPlanner(path,null);
    const html=await response.text();
    assert.equal(html.match(/<h1\b/g)?.length,1,path);
    assert.match(html,/<header class="tool-heading"><div><small>World of Warcraft · Forever<\/small><h1>\w+ <strong>\w+<\/strong>/);
  }
});

test('public headers include character search without duplicating the lookup form',async()=>{
  const {shell}=await import('../src/home.js');
  for(const title of ['Home','Soft Reserves','Raid Recap']){
    const header=shell(title,'',{raidView:title==='Raid Recap'}).split('</header>')[0];
    assert.match(header,/Chronicle.*Tools/);
    assert.match(header,/id="home-theme"/);
    assert.doesNotMatch(header,/href="\/character-lookup"/);
    assert.match(header,/class="armory-search" action="\/character-lookup"/);
    assert.match(header,/type="search"[^>]+name="name"/);
  }
  for(const query of ['', '?name=Astra']){
    const html=await (await characterLookup({},new URL('https://solsticeguild.net/character-lookup'+query),null)).text();
    assert.equal(html.match(/class="armory-search"/g)?.length,1);
    assert.match(html.split('</header>')[0],/class="armory-search"/);
  }
});

test('public gear totals belong to the header and only gear needs saved builds in this pair',async()=>{
  const {publicPlanner}=await import('../src/public-planners.js');
  const gear=await publicPlanner('/gear-planner',null).text();
  assert.match(gear,/<header class="tool-heading">[^]*?id="buildSummary"><\/div><\/header>/);
  assert.equal(gear.match(/id="buildSummary"/g)?.length,1);
  assert.match(gear,/id="savePlan"/);
  const group=await publicPlanner('/group-comp',{publicOnly:true}).text();
  assert.doesNotMatch(group,/id="(savePlan|plans|planName)"|Save in this browser/);
  assert.match(group.split('<header class="tool-heading">')[1].split('</header>')[0],/class="comp-actions".*id="sharePlan"/);
  assert.match(group,/storageKey:null/);
});

test('copy links can reopen without reading or writing saved plans',async t=>{
  const {planControls}=await import('../public/assets/public-plans.js');
  const controls={sharePlan:{},planStatus:{}};
  let link;
  const previous={};
  for(const [key,value] of Object.entries({
    location:new URL('https://solsticeguild.net/group-comp'),
    document:{getElementById:id=>controls[id]},
    navigator:{clipboard:{writeText:async value=>{link=value}}}
  })){
    previous[key]=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(previous[key])Object.defineProperty(globalThis,key,previous[key]);else delete globalThis[key];});
  }
  const plan={size:20,players:[{className:'Priest',spec:'Holy',group:2}]};
  let loaded;
  const start=()=>planControls('group',()=>plan,value=>{loaded=value;},{shareOnly:true});
  await start();
  await controls.sharePlan.onclick();
  location.hash=new URL(link).hash;
  await start();
  assert.deepEqual(loaded,plan);
  location.hash='#plan='+encodeURIComponent(JSON.stringify(plan));
  await start();
  assert.deepEqual(loaded,plan);
});
