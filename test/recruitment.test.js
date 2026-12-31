import test from 'node:test';
import assert from 'node:assert/strict';
import {openSqlite} from '../src/sqlite.js';
import {recruitmentApi,canRecruit} from '../src/recruitment.js';
import worker from '../src/index.js';

const origin='https://solsticeguild.net';
const officer={discord_id:'23'};
const priest={action:'add',className:'Priest',spec:'Holy',role:'Healer',priority:'High',isOpen:true};
function setup(t){
  const env={DISCORD_CLIENT_ID:'10',DISCORD_CLIENT_SECRET:'test',DISCORD_GUILD_ID:'20',DB:openSqlite(':memory:'),CMS_ADMIN_DISCORD_IDS:'23, 24'};
  t.after(()=>env.DB.close());
  const api=(data,session=officer,from=origin)=>recruitmentApi(new Request(origin+'/api/recruitment',data?{
    method:'POST',headers:{'Content-Type':'application/json',Origin:from},body:JSON.stringify(data)
  }:{}),env,session);
  const home=async()=>{const page=await worker.fetch(new Request(origin+'/'),env);assert.equal(page.status,200);return page.text()};
  return {api,home,env};
}

test('recruitment permissions and same-origin writes',async t=>{
  const {env,api}=setup(t);
  assert.equal((await worker.fetch(new Request(origin+'/api/recruitment'),env)).status,401);
  assert.equal((await api(null,{discord_id:'3'})).status,403);
  assert.equal((await api(priest,{discord_id:'3'})).status,403);
  assert.equal((await api(priest,officer,'https://example.org')).status,403);
  assert.ok(canRecruit(env,officer));
  env.RECRUITMENT_ADMIN_DISCORD_IDS='22, 25';
  assert.equal((await api(priest)).status,403);
  assert.equal((await api(priest,{discord_id:'25'})).status,200);
});

test('open positions publish, closed ones stay private and the last removal shows a closed state',async t=>{
  const {api,home}=setup(t);
  assert.match(await home(),/data-open="false"/);
  const {listings:[one]}=await (await api(priest)).json();
  assert.match(await home(),/Holy · Healer/);
  assert.equal((await api(priest)).status,409);
  const change={action:'toggle',id:one.id,revision:one.revision,isOpen:false};
  const {listings:[two]}=await (await api(change)).json();
  assert.equal((await api(change)).status,409);
  assert.doesNotMatch(await home(),/data-open="true"|Holy · Healer/);
  const {listings:[three]}=await (await api({...change,revision:two.revision,isOpen:true})).json();
  assert.match(await home(),/Holy · Healer/);
  const {listings:[four]}=await (await api({...priest,action:'edit',id:three.id,revision:three.revision,spec:'Shadow',role:'Ranged DPS'})).json();
  assert.match(await home(),/Shadow · Ranged DPS/);
  assert.equal((await api({action:'remove',id:four.id,revision:four.revision})).status,200);
  assert.match(await home(),/data-open="false"/);
});

test('recruitment validates specs, priority, role and Discord URLs',async t=>{
  const {api,home}=setup(t);
  for (const change of [{priority:'Unknown'},{role:'Tank'},{className:'constructor'},{spec:'Frost'},{isOpen:'false'}])
    assert.equal((await api({...priest,...change})).status,400);
  const settings={action:'settings',revision:1,description:'Raid <team>',schedule:'Tue / Thu · 9 PM ET',discord:'https://discord.gg/example'};
  for (const discord of ['https://discord.gg.evil.example/test','javascript:alert(1)','https://discord.gg/test"'])
    assert.equal((await api({...settings,discord})).status,400);
  assert.equal((await api(settings)).status,200);
  assert.doesNotMatch(await home(),/discord.gg\/example/);
  await api({...priest,className:'Druid',spec:'Feral Combat',role:'Tank',priority:'Low'});
  await api(priest);
  const page=await home();
  assert.match(page,/Raid &lt;team&gt;/);
  assert.match(page,/Tue \/ Thu · 9 PM ET/);
  assert.match(page,/discord.gg\/example/);
  assert.ok(page.indexOf('Holy · Healer')<page.indexOf('Feral Combat · Tank'));
  assert.equal((await api({...settings,revision:2,discord:''})).status,200);
  assert.doesNotMatch(await home(),/discord.gg\/example/);
});
