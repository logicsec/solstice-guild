import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { openSqlite } from '../src/sqlite.js';
import app from '../src/index.js';
import { gargulAwards } from '../src/gargul.js';
import { legacyReserveItems, reserveItems } from '../src/reserve-items.js';

const origin = 'https://solsticeguild.net';
const base = '/api/soft-reserve';
const create = {action:'create',title:'Friday run',limit:2,instance:'onyxias-lair'};

function setup(t) {
  const DB = openSqlite(':memory:');
  const env = {DB,DISCORD_CLIENT_ID:'10',DISCORD_CLIENT_SECRET:'test',DISCORD_GUILD_ID:'20'};
  t.after(()=>DB.close());
  const signIn = token => {
    DB.prepare('INSERT INTO discord_sessions(token_hash,discord_id,display_name,expires_at) VALUES(?,?,?,?)')
      .bind(createHash('sha256').update(token).digest('hex'),token[0],token[0],Date.now()+60000).run();
    return '__Host-solstice-session='+token;
  };
  const call = (path,body,cookie='',site=origin)=>app.fetch(new Request(origin+path,{
    headers:{Origin:site,Cookie:cookie,'Content-Type':'application/json'},
    method:body?'POST':'GET',body:body && JSON.stringify(body)
  }),env);
  return {DB,call,owner:signIn('a'.repeat(64)),other:signIn('b'.repeat(64))};
}

test('public navigation, private drafts, organizer checks and isolated raid lists',async t=>{
  const {call,owner,other} = setup(t);
  assert.match(await (await call('/')).text(),/href="\/soft-reserve">Soft Reserves/);
  assert.match(await (await call('/soft-reserve')).text(),/soft-reserve.js/);
  assert.equal((await call(base,create)).status,201);
  assert.equal((await call(base,{...create,blind:true},owner)).status,400);
  assert.equal((await call(base,create,owner,'https://elsewhere.example')).status,403);
  assert.equal((await call(base,{...create,instance:'not-a-raid'},owner)).status,400);
  for (const [instance,items] of Object.entries(reserveItems)) {
    assert.equal(items.length,{'hyjal-summit':232,'barrow-deeps':119,'onyxias-lair':25}[instance]);
    assert.equal(new Set(items.map(row=>row[0])).size,items.length);
    const {id} = await (await call(base,{...create,instance},owner)).json();
    assert.match(id,/^[a-f0-9]{32}$/);
    const path = base+'/'+id;
    assert.equal((await call(path)).status,404);
    assert.equal((await call(path,null,other)).status,404);
    const hr = [items[0][0]];
    assert.equal((await call(path,{action:'draft',revision:0,items:hr},owner)).status,200);
    assert.deepEqual((await (await call(path,null,owner)).json()).hard,hr);
    assert.equal((await call(path,{action:'open',revision:0,items:[]},owner)).status,409);
    assert.equal((await call(path,{action:'open',revision:1,items:hr},owner)).status,200);
    const sheet = await (await call(path)).json();
    assert.equal(sheet.catalog,'atlasloot');
    assert.deepEqual(sheet.items,items);
    assert.equal(sheet.owner,false);
    assert.equal((await call(path,{action:'lock',revision:2},other)).status,403);
    assert.equal((await call(path,{action:'draft',revision:2,items:[]},owner)).status,409);
  }
  assert.equal((await (await call(base,null,owner)).json()).sheets.length,3);
  assert.deepEqual((await (await call(base)).json()).sheets,[]);
});

test('anonymous picks require a private edit capability and respect HR, limits, public picks and locks',async t=>{
  const {call,owner} = setup(t);
  const {id} = await (await call(base,create,owner)).json();
  const sr = (body,auth) => call(base+'/'+id,body,auth);
  const read = async auth => (await sr(null,auth)).json();
  const [a,b,c,d] = reserveItems[create.instance].map(row=>row[0]);
  assert.equal((await sr({action:'open',items:[a],revision:0},owner)).status,200);
  const entry = {action:'save',name:'Astra Mortis',items:[b,c],revision:0};
  for (const items of [[a],[b,c,d],[b,b],[],[reserveItems['barrow-deeps'][0][0]]])
    assert.equal((await sr({...entry,items})).status,400);
  const saved = await sr(entry);
  assert.equal(saved.status,200);
  const cookie = saved.headers.get('Set-Cookie').split(';')[0];
  assert.match(saved.headers.get('Set-Cookie'),/HttpOnly/);
  assert.equal((await sr({...entry,name:'astra mortis'})).status,409);
  assert.equal((await sr({...entry,revision:1,items:[d]})).status,409);
  assert.equal((await sr({action:'edit-link'})).status,403);
  assert.deepEqual((await read()).players,[{name:entry.name,mine:false,picks:[b,c]}]);
  assert.deepEqual((await read(owner)).players[0].picks,[b,c]);
  assert.equal((await read(cookie)).players[0].mine,true);
  const {secret} = await (await sr({action:'edit-link'},cookie)).json();
  assert.equal((await sr({action:'resume',secret:'1'.repeat(64)})).status,403);
  assert.equal((await sr({action:'resume',secret})).headers.get('Set-Cookie').split(';')[0],cookie);
  const edit = {...entry,revision:1,items:[d]};
  assert.equal((await sr(edit,cookie)).status,200);
  assert.equal((await sr(edit,cookie)).status,409);
  assert.equal((await sr({action:'lock',revision:1})).status,403);
  assert.equal((await sr({action:'lock',revision:1},owner)).status,200);
  assert.deepEqual((await read()).players[0].picks,[d]);
  assert.equal((await sr({...entry,name:'Magey'})).status,409);
  assert.equal((await sr({...entry,revision:2},cookie)).status,409);
  const remove = {action:'remove',name:entry.name,revision:2};
  assert.equal((await sr(remove,owner)).status,409);
  assert.equal((await sr({action:'reopen',revision:2},owner)).status,200);
  assert.equal((await sr(remove)).status,409);
  assert.equal((await sr(remove,cookie)).status,200);
  assert.equal((await sr({action:'resume',secret})).status,403);
});

test('Gargul awards stay private and re-imports do not duplicate drops',async t=>{
  const {DB,call,owner,other} = setup(t);
  const {id} = await (await call(base,create,owner)).json();
  const sr = (body,auth) => call(base+'/'+id,body,auth);
  await sr({action:'open',items:[],revision:0},owner);
  const text = 'dateTime,character,itemID,offspec,id\r\n2026-12-01,"Astra-Realm",17067,false,abc\r\n2026-12-01,Astra-Realm,17067,false,def';
  const save = {action:'import',text};
  const rows = () => DB.prepare('SELECT * FROM sr_awards WHERE sheet=?').bind(id).all().results;
  assert.equal((await sr(save,other)).status,403);
  assert.equal((await sr({...save,action:'preview'},owner)).status,200);
  assert.equal((await sr({...save,text:text+'\ninvalid'},owner)).status,400);
  assert.equal(rows().length,0);
  assert.deepEqual(await (await sr(save,owner)).json(),{saved:2,skipped:0});
  assert.deepEqual(await (await sr(save,owner)).json(),{saved:0,skipped:2});
  assert.equal(rows().length,2);
  assert.equal(rows()[0].recipient,'Astra-Realm');
  assert.equal(rows()[0].item_id,17067);
  assert.doesNotMatch(await (await sr()).text(),/Astra-Realm/);
  const json = JSON.stringify([{awardedTo:'Astra-Realm',itemID:17067,OS:false,timestamp:1796090000,checksum:'abc'}]);
  assert.deepEqual(await (await sr({...save,text:json},owner)).json(),{saved:0,skipped:1});
  assert.equal(gargulAwards('17068;2026-12-21 21:10:00;Mágé')[0][2],'Mágé');
  assert.throws(()=>gargulAwards('[]'));
  assert.throws(()=>gargulAwards('dateTime,character,itemID\n2026-12-01,Bad,invalid'));
});

test('organizers can edit open HRs without displacing existing picks, and retire a sheet without losing awards',async t=>{
  const {DB,call,owner,other} = setup(t);
  const {id} = await (await call(base,create,owner)).json();
  const sr = (body,auth) => call(base+'/'+id,body,auth);
  const [a,b,c] = reserveItems[create.instance].map(x=>x[0]);
  await sr({action:'open',items:[a],revision:0},owner);
  const pick = {action:'save',revision:0,name:'Astra',items:[b]};
  const saved = await sr(pick);
  const cookie = saved.headers.get('Set-Cookie').split(';')[0];
  const hr = {action:'hard',revision:1,items:[c]};
  assert.equal((await sr(hr,other)).status,403);
  assert.equal((await sr({...hr,items:[b]},owner)).status,409);
  assert.equal((await sr(hr,owner)).status,200);
  assert.deepEqual((await (await sr()).json()).hard,[c]);
  assert.equal((await sr({...pick,revision:1,items:[c]},cookie)).status,400);
  assert.equal((await sr({...pick,revision:1,items:[a]},cookie)).status,200);
  assert.equal((await sr({action:'lock',revision:2},owner)).status,200);
  assert.equal((await sr({...hr,revision:3,items:[]},owner)).status,409);
  await sr({action:'import',text:'17067;2026-12-22;Astra'},owner);
  const remove = {action:'delete',revision:3};
  assert.equal((await sr(remove)).status,403);
  assert.equal((await sr(remove,other)).status,403);
  assert.equal((await sr({...remove,revision:1},owner)).status,409);
  assert.equal((await sr(remove,owner)).status,200);
  assert.equal((await sr()).status,404);
  assert.equal((await sr({action:'edit-link'},cookie)).status,404);
  assert.equal((await sr({action:'reopen',revision:4},owner)).status,404);
  assert.deepEqual((await (await call(base,null,owner)).json()).sheets,[]);
  assert.equal(DB.prepare('SELECT recipient FROM sr_awards WHERE sheet=?').bind(id).first().recipient,'Astra');
});

test('anonymous organizer links grant only per-sheet access, independently of player edit cookies',async t=>{
  const {call,other} = setup(t);
  const draft = await call(base,create);
  const {id} = await draft.json();
  const sr = (body,auth)=>call(base+'/'+id,body,auth);
  const manager = draft.headers.get('Set-Cookie').split(';')[0];
  assert.match(manager,/^__Secure-sr-manager=/);
  assert.match(draft.headers.get('Set-Cookie'),/Secure; HttpOnly; SameSite=Strict/);
  assert.equal((await sr()).status,404);
  assert.equal((await sr(null,other)).status,404);
  const link = await (await sr({action:'manager-link'},manager)).json();
  assert.match(link.secret,/^[a-f0-9]{64}$/);
  const second = await (await call(base,create)).json();
  assert.equal((await call(base+'/'+second.id,{action:'manage',secret:link.secret})).status,403);
  assert.equal((await call(base+'/'+second.id,null,manager)).status,404);
  const resumed = await sr({action:'manage',secret:link.secret});
  assert.equal(resumed.headers.get('Set-Cookie').split(';')[0],manager);
  assert.equal((await sr({action:'open',revision:0,items:[]},manager)).status,200);
  const publicSheet = await (await sr()).json();
  assert.equal(publicSheet.owner,false);
  assert.ok(!JSON.stringify(publicSheet).includes(link.secret));
  assert.equal((await sr({action:'manager-link'})).status,403);
  const pick = await sr({action:'save',revision:0,name:'Astra',items:[publicSheet.items[0][0]]},manager);
  const player = pick.headers.get('Set-Cookie').split(';')[0];
  assert.equal((await sr({action:'manage',secret:player.split('=')[1]})).status,403);
  assert.equal((await sr({action:'manager-link'},player)).status,403);
  assert.equal((await sr({action:'lock',revision:1},player)).status,403);
  assert.equal((await sr({action:'lock',revision:1},player+'; '+manager)).status,200);
  assert.equal((await sr({action:'delete',revision:2},manager)).status,200);
  assert.equal((await sr({action:'manage',secret:link.secret})).status,404);
});

test('signed-in creators can replace a lost organizer link and invalidate the old one',async t=>{
  const {call,owner,other} = setup(t);
  const result = await call(base,create,owner);
  const old = result.headers.get('Set-Cookie').split(';')[0];
  const path = base+'/'+(await result.json()).id;
  const replace = {action:'manager-link',replace:true};
  assert.equal((await call(path,replace,other)).status,404);
  assert.equal((await call(path,{action:'manager-link'},owner)).status,409);
  const updated = await call(path,replace,owner);
  assert.equal(updated.status,200);
  assert.equal((await call(path,null,old)).status,404);
  assert.equal((await call(path,null,updated.headers.get('Set-Cookie').split(';')[0])).status,200);
  assert.equal((await call(path,null,owner)).status,200);
});

test('raid catalog has concrete icon references and local tooltip details for each item',()=>{
  for (const rows of [...Object.values(reserveItems),...Object.values(legacyReserveItems)]) {
    for (const [id,name,,,,,,texture,,,details] of rows) {
      assert.match(texture,/^[a-z0-9_]+$/,name);
      assert.doesNotMatch(texture,/questionmark|placeholder/i,name);
      if (details.required !== undefined) assert.ok(details.required > 0,name);
      assert.match(details.binding,/^Binds when /,name);
      if (id === 278607) assert.equal(texture,'inv_shoulder_05');
      if (id === 278992) assert.equal(texture,'inv_shield_1h_raidbarrowc60_d_01');
      if (id === 278555) assert.equal(details.damage,'97 – 181');
    }
  }
});

test('AtlasLoot lists the drop tokens instead of their 108 tier rewards',async t=>{
  const all = Object.values(reserveItems).flat();
  const tokens = all.filter(row=>row[3]==='tier token');
  assert.equal(tokens.length,18);
  const rewards = new Set(tokens.flatMap(row=>row[10].rewardIds));
  assert.equal(rewards.size,108);
  assert.ok(!all.some(row=>rewards.has(row[0])));
  for (const token of tokens) {
    assert.equal(token[8].split(' ').length,3);
    assert.equal(token[10].rewards.length,6);
  }
  const helm = reserveItems[create.instance].find(row=>row[0]===279031);
  assert.equal(helm[2],'Onyxia');
  assert.match(helm[8],/mage/);
  assert.ok(helm[10].rewardIds.includes(280455));
  assert.equal(reserveItems['barrow-deeps'].find(row=>row[0]===279037)[2],'Sonya Darkhallow');
  assert.equal(reserveItems['hyjal-summit'].find(row=>row[0]===279024)[2],'The Wild King');
  const {call,owner} = setup(t);
  const {id} = await (await call(base,create,owner)).json();
  const path = base+'/'+id;
  assert.equal((await call(path,{action:'open',items:[279032],revision:0},owner)).status,200);
  const entry = {action:'save',name:'Astra',revision:0};
  for (const item of [279032,280455,279024]) {
    assert.equal((await call(path,{...entry,items:[item]})).status,400);
  }
  assert.equal((await call(path,{...entry,items:[279031]})).status,200);
  assert.deepEqual((await (await call(path)).json()).players[0].picks,[279031]);
});

test('legacy sheets can still display and edit original tier gear',async t=>{
  const {DB,call,owner} = setup(t);
  const {id} = await (await call(base,create,owner)).json();
  DB.prepare("UPDATE sr_sheets SET catalog='forevermybis' WHERE id=?").bind(id).run();
  const path = base+'/'+id;
  assert.equal((await call(path,{action:'open',revision:0,items:[280924]},owner)).status,200);
  assert.equal((await call(path,{action:'save',name:'Astra',revision:0,items:[280455]})).status,200);
  const sheet = await (await call(path)).json();
  assert.deepEqual(sheet.items,legacyReserveItems[create.instance]);
  assert.deepEqual(sheet.players[0].picks,[280455]);
  assert.deepEqual(sheet.hard,[280924]);
  assert.equal((await call(path,{action:'hard',revision:1,items:[279031]},owner)).status,400);
});
