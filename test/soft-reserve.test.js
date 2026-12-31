import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { openSqlite } from '../src/sqlite.js';
import app from '../src/index.js';
import { gargulAwards } from '../src/gargul.js';
import { legacyReserveItems, reserveItems } from '../src/reserve-items.js';

const origin = 'https://solsticeguild.net';
const base = '/api/soft-reserve';
const create = {action:'create',title:'Friday run',raidDate:'2099-12-25',limit:2,instance:'onyxias-lair'};

function setup(t) {
  const DB = openSqlite(':memory:');
  const env = {DB,DISCORD_CLIENT_ID:'10',DISCORD_CLIENT_SECRET:'test',DISCORD_GUILD_ID:'20'};
  env.BLIZZARD_CLIENT_ID = 'sr-test';
  env.BLIZZARD_CLIENT_SECRET = 'test';
  const profiles = [];
  t.mock.method(globalThis,'fetch',async url=>{
    if (url === 'https://oauth.battle.net/token') return Response.json({access_token:'test',expires_in:3600});
    profiles.push(url);
    if (url.includes('/astra-mortis/specializations?')) return Response.json({specialization_groups:[
      {is_active:true,specializations:[{specialization_name:'Arcane',spent_points:31},{specialization_name:'Frost',spent_points:20}]}
    ]});
    if (url.includes('/specializations?')) return new Response(null,{status:503});
    const slug = new URL(url).pathname.split('/').pop();
    if (slug === 'server-down') return new Response(null,{status:503});
    if (slug === 'astra-mortis') return Response.json({name:'Astra',surname:'Mortis',character_class:{name:'Mage'},id:123,level:60,guild:{name:'Private Guild'},realm:{name:'Private Realm'}});
    if (slug === 'guest-player') return Response.json({name:'Guest',surname:'Player',character_class:{name:'Priest'}});
    return new Response(null,{status:404});
  });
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
  return {DB,call,profiles,owner:signIn('a'.repeat(64)),other:signIn('b'.repeat(64))};
}

test('public navigation, private drafts, organizer checks and isolated raid lists',async t=>{
  const {call,owner,other} = setup(t);
  const home = await (await call('/')).text();
  const navigation = home.match(/<nav id="site-navigation"[^>]*>(.*?)<\/nav>/s)?.[1] ?? '';
  assert.match(navigation, /<a href="\/soft-reserve">Soft Reserves<\/a>/);
  assert.equal(home.match(/href="\/soft-reserve"/g)?.length,1);
  assert.match(home, /id="milestones"/);
  assert.match(home, /id="dispatch-grid"/);
  assert.match(await (await call('/soft-reserve')).text(),/soft-reserve.js/);
  assert.equal((await call(base,create)).status,201);
  assert.equal((await call(base,{...create,blind:true},owner)).status,400);
  assert.equal((await call(base,create,owner,'https://elsewhere.example')).status,403);
  assert.equal((await call(base,{...create,instance:'not-a-raid'},owner)).status,400);
  for (const [instance,items] of Object.entries(reserveItems)) {
    assert.equal(items.length,{'hyjal-summit':261,'barrow-deeps':151,'onyxias-lair':25}[instance]);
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
  assert.deepEqual((await read()).players,[{name:entry.name,className:'Mage',mine:false,picks:[b,c]}]);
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

test('anonymous Armory searches and saves use only US Forever and preserve public roster privacy', async t=>{
  const {DB,call,profiles,owner} = setup(t);
  const {id} = await (await call(base,create,owner)).json();
  const sr = (body,auth) => call(base+'/'+id,body,auth);
  const lookup = {action:'lookup',name:'guest player',region:'eu',namespace:'profile-us'};
  const suggest = {action:'suggest',name:'mor as'};
  const entry = {...lookup,action:'save',items:[reserveItems[create.instance][0][0]],revision:0,className:'Mage'};
  assert.equal((await sr(lookup)).status,404);
  assert.equal((await sr(suggest,owner)).status,409);
  await sr({action:'open',items:[],revision:0},owner);
  const member = {name:'Astra Mortis',className:'Mage',level:60};
  DB.prepare('INSERT INTO guild_roster_snapshots(guild_slug,payload,updated_at) VALUES(?,?,?)')
    .bind('solstice',JSON.stringify({characters:[{...member,rank:1,key:'private'}]}),Date.now()).run();
  assert.deepEqual(await (await sr(suggest)).json(),{characters:[member]});
  assert.deepEqual(await (await sr({...suggest,name:'guest'})).json(),{characters:[]});
  assert.equal((await sr({...lookup,name:'Astra'})).status,400);
  assert.equal(profiles.length,0);
  for (const [name,status] of [['Astra',400],['Not Found',404],['Server Down',503]]) {
    assert.equal((await sr({...entry,name})).status,status);
  }
  assert.deepEqual((await (await sr()).json()).players,[]);
  const guest = {name:'Guest Player',className:'Priest',level:null,spec:'',role:''};
  assert.deepEqual(await (await sr(lookup)).json(),{character:guest});
  const saved = await sr(entry);
  assert.equal(saved.status,200);
  const cookie = saved.headers.get('Set-Cookie').split(';')[0];
  assert.deepEqual((await (await sr()).json()).players,[{...guest,mine:false,picks:entry.items}]);
  assert.equal((await sr({...entry,name:'Guest-Player'})).status,409);
  assert.equal((await sr({...entry,name:member.name,revision:1},cookie)).status,409);
  assert.equal((await sr({...entry,name:guest.name,revision:1},cookie)).status,200);
  assert.equal((await sr({action:'lock',revision:1},owner)).status,200);
  assert.equal((await sr(lookup)).status,409);
  assert.equal((await sr(suggest)).status,409);
  assert.deepEqual(profiles,['not-found','server-down','guest-player','guest-player/specializations','guest-player','guest-player'].map(slug=>
    'https://us.api.blizzard.com/profile/wow/character/'+slug+'?namespace=profile-forever-us&locale=en_US'));
});

test('existing and locked sheets show only public level, class and active build for verified raiders', async t=>{
  const {DB,call,owner,profiles} = setup(t);
  const {id} = await (await call(base,create,owner)).json();
  const sr = (body,auth) => call(base+'/'+id,body,auth);
  const query = {action:'profiles',names:['Astra Mortis','Guest Player','Unknown Raider']};
  assert.doesNotMatch(await (await call('/soft-reserve/'+id)).text(),/US Normal/);
  assert.equal((await sr(query)).status,404);
  await sr({action:'open',items:[],revision:0},owner);
  const items = [reserveItems[create.instance][0][0]];
  const character = {name:'Astra Mortis',className:'Mage',level:60,spec:'Arcane',role:'Ranged DPS'};
  assert.equal((await sr({action:'save',revision:0,items,name:character.name,spec:'Fire'})).status,200);
  DB.prepare('INSERT INTO sr_players(sheet,name_key,character,secret_hash,picks) VALUES(?,?,?,?,?)')
    .bind(id,'guest player','Guest Player','legacy',JSON.stringify(items)).run();
  assert.equal((await sr({action:'lock',revision:1},owner)).status,200);
  assert.equal((await sr({...query,names:Array(7).fill('Guest Player')})).status,400);
  assert.deepEqual(await (await sr(query)).json(),{characters:[character]});
  const count = profiles.length;
  assert.deepEqual(await (await sr(query)).json(),{characters:[character]});
  assert.deepEqual((await (await sr()).json()).players[0],{...character,mine:false,picks:items});
  assert.equal(profiles.length,count);
  assert.ok(profiles.some(url=>url.includes('astra-mortis/specializations?namespace=profile-forever-us')));
  assert.ok(profiles.every(url=>url.includes('astra-mortis')));
});

test('legacy reservations can confirm a full Forever name without overwriting an existing claim', async t=>{
  const {DB,call,owner} = setup(t);
  const {id} = await (await call(base,create,owner)).json();
  const sr = (body,auth) => call(base+'/'+id,body,auth);
  await sr({action:'open',items:[],revision:0},owner);
  const items = [reserveItems[create.instance][0][0]], secret = 'e'.repeat(64);
  DB.prepare('INSERT INTO sr_players(sheet,name_key,character,secret_hash,picks) VALUES(?,?,?,?,?)')
    .bind(id,'astra','Astra',createHash('sha256').update(secret).digest('hex'),JSON.stringify(items)).run();
  const edit = name=>sr({action:'save',revision:1,items,name},'__Secure-sr='+secret);
  assert.equal((await edit('Astra')).status,400);
  assert.equal((await sr({action:'save',name:'Guest Player',revision:0,items})).status,200);
  assert.equal((await edit('Guest Player')).status,409);
  assert.equal((await edit('Astra Mortis')).status,200);
  assert.deepEqual((await (await sr()).json()).players.map(p=>p.name),['Astra Mortis','Guest Player']);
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
  const pick = {action:'save',revision:0,name:'Astra Mortis',items:[b]};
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
  const pick = await sr({action:'save',revision:0,name:'Astra Mortis',items:[publicSheet.items[0][0]]},manager);
  const player = pick.headers.get('Set-Cookie').split(';')[0];
  assert.equal((await sr({action:'manage',secret:player.split('=')[1]})).status,403);
  assert.equal((await sr({action:'manager-link'},player)).status,403);
  assert.equal((await sr({action:'lock',revision:1},player)).status,403);
  assert.equal((await sr({action:'lock',revision:1},player+'; '+manager)).status,200);
  assert.equal((await sr({action:'delete',revision:2},manager)).status,200);
  assert.equal((await sr({action:'manage',secret:link.secret})).status,404);
});

test('logout clears all browser cookie paths without revoking private organizer and player links',async t=>{
  const {call,owner} = setup(t);
  const draft=await call(base,create,owner);
  const {id}=await draft.json(), manager=draft.headers.get('Set-Cookie').split(';')[0];
  const sr=(body,auth)=>call(base+'/'+id,body,auth);
  const {secret:organizerLink}=await (await sr({action:'manager-link'},manager)).json();
  assert.equal((await sr({action:'open',revision:0,items:[]},manager)).status,200);
  const item=reserveItems[create.instance][0][0];
  const saved=await sr({action:'save',revision:0,name:'Astra Mortis',items:[item]},manager);
  const editCookie=saved.headers.get('Set-Cookie').split(';')[0];
  const {secret:editLink}=await (await sr({action:'edit-link'},editCookie)).json();
  const logout=await call('/auth/logout',{action:'logout'},owner);
  assert.equal(logout.status,303);
  assert.equal(logout.headers.get('Clear-Site-Data'),'"cookies"');
  assert.ok(logout.headers.getSetCookie().every(c=>c.includes('Max-Age=0')));
  // Simulate the browser clearing every path. The server-side Discord session
  // is revoked and public visitors have no organizer privileges.
  assert.equal((await (await sr(null,owner)).json()).owner,false);
  const publicSheet=await (await sr()).json();
  assert.equal(publicSheet.owner,false);
  assert.equal(publicSheet.players[0].mine,false);
  assert.equal((await sr({action:'delete',revision:1})).status,403);
  // Explicitly opening either saved private link restores its own capabilities.
  const restoredManager=await sr({action:'manage',secret:organizerLink});
  assert.equal(restoredManager.status,200);
  const restoredEdit=await sr({action:'resume',secret:editLink});
  assert.equal(restoredEdit.status,200);
  assert.equal((await (await sr(null,restoredManager.headers.get('Set-Cookie').split(';')[0])).json()).owner,true);
  assert.equal((await (await sr(null,restoredEdit.headers.get('Set-Cookie').split(';')[0])).json()).players[0].mine,true);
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
  const entry = {action:'save',name:'Astra Mortis',revision:0};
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
  assert.equal((await call(path,{action:'save',name:'Astra Mortis',revision:0,items:[280455]})).status,200);
  const sheet = await (await call(path)).json();
  assert.deepEqual(sheet.items,legacyReserveItems[create.instance]);
  assert.deepEqual(sheet.players[0].picks,[280455]);
  assert.deepEqual(sheet.hard,[280924]);
  assert.equal((await call(path,{action:'hard',revision:1,items:[279031]},owner)).status,400);
});

test('raid dates are real calendar days and only organizers can reschedule without changing picks',async t=>{
  const {call,owner,other} = setup(t);
  for (const raidDate of [undefined,null,123,'','2026-02-29','2026-04-31','2026-13-01','2026-12-22T00:00Z']) {
    assert.equal((await call(base,{...create,raidDate},owner)).status,400);
  }
  const draft = await call(base,create,owner);
  const path = base+'/'+(await draft.json()).id;
  const manager = draft.headers.get('Set-Cookie').split(';')[0];
  const schedule = {action:'reschedule',raidDate:'2028-02-29',revision:0};
  assert.equal((await (await call(path,null,owner)).json()).raidDate,create.raidDate);
  assert.equal((await call(path,schedule,manager)).status,200);
  assert.equal((await call(path,schedule,owner)).status,409);
  const sheets = (await (await call(base,null,owner)).json()).sheets;
  assert.equal(sheets[0].raidDate,schedule.raidDate);
  assert.equal((await call(path,{action:'open',revision:1,items:[279032]},owner)).status,200);
  const save = await call(path,{action:'save',name:'Astra Mortis',revision:0,items:[279031]});
  const player = save.headers.get('Set-Cookie').split(';')[0];
  for (const auth of ['',other,player]) {
    assert.equal((await call(path,{...schedule,revision:2},auth)).status,403);
  }
  assert.equal((await call(path,{...schedule,revision:2,raidDate:'2027-02-29'},owner)).status,400);
  assert.equal((await call(path,{action:'lock',revision:2},owner)).status,200);
  assert.equal((await call(path,{...schedule,revision:3,raidDate:'2028-03-03'},owner)).status,200);
  const result = await (await call(path)).json();
  assert.equal(result.raidDate,'2028-03-03');
  assert.equal(result.state,'locked');
  assert.deepEqual(result.hard,[279032]);
  assert.deepEqual(result.players[0].picks,[279031]);
});

test('older sheets have no inferred raid date and can receive one via a guest organizer link',async t=>{
  const {call,DB} = setup(t);
  const draft = await call(base,create);
  const {id} = await draft.json();
  const manager = draft.headers.get('Set-Cookie').split(';')[0];
  DB.prepare('UPDATE sr_sheets SET raid_date=NULL WHERE id=?').bind(id).run();
  const path = base+'/'+id;
  assert.equal((await (await call(path,null,manager)).json()).raidDate,null);
  assert.equal((await call(path,{action:'open',revision:0,items:[]},manager)).status,200);
  assert.equal((await call(path,{action:'reschedule',revision:1,raidDate:'2027-01-01'},manager)).status,200);
  assert.equal((await (await call(path)).json()).raidDate,'2027-01-01');
});

test('automatic titles use the raid name and ISO day with no spaces around the separator',async t=>{
  const {call,owner} = setup(t);
  const data = {...create,instance:'barrow-deeps',raidDate:'2026-12-22'};
  const initial = 'Barrow Deeps-2026-12-22';
  for (const title of [undefined,'  ','Friday guild run',initial]) {
    const result = await call(base,{...data,title},owner);
    assert.equal(result.status,201);
    const {id} = await result.json();
    const path = base+'/'+id;
    const read = async()=> (await call(path,null,owner)).json();
    assert.equal((await read()).title,title?.trim() || initial);
    const next = {action:'reschedule',revision:0,raidDate:'2027-01-02'};
    const expected = title?.trim() || 'Barrow Deeps-2027-01-02';
    assert.equal((await (await call(path,next,owner)).json()).title,expected);
    assert.equal((await read()).title,expected);
    const {sheets} = await (await call(base,null,owner)).json();
    assert.equal(sheets.find(row=>row.id===id).title,expected);
  }
});

test('Guild Hall lists guest and account sheets with draft metadata only and protects private capabilities',async t=>{
 const {call,owner,other}=setup(t);
 const guest=await call(base,{...create,title:'Guest draft'});
 const {id:guestId}=await guest.json();
 const manager=guest.headers.get('Set-Cookie').split(';')[0];
 const owned=await call(base,{...create,title:'Guild sheet'},owner);
 const {id:ownedId}=await owned.json();
 assert.equal((await call(base+'/'+ownedId,{action:'open',revision:0,items:[]},owner)).status,200);
 assert.equal((await call('/api/guild-soft-reserves')).status,401);
 assert.match(await(await call('/?tool=raid&view=softReserves',null,owner)).text(),/data-raid-view="softReserves"/);
 const hall=await (await call('/api/guild-soft-reserves',null,other)).json();
 assert.equal(hall.sheets.length,2);
 const draft=hall.sheets.find(s=>s.id===guestId);
 assert.equal(draft.state,'draft');assert.equal(draft.guest,true);
 assert.equal(draft.organizer,false);assert.deepEqual(draft.players,[]);
 assert.ok(!JSON.stringify(hall).includes(manager.split('=')[1]));
 assert.equal((await call(base+'/'+guestId,null,other)).status,404);
 assert.equal((await call(base+'/'+guestId,{action:'open',revision:0,items:[]},manager)).status,200);
 assert.equal((await (await call('/api/guild-soft-reserves',null,other)).json()).sheets.find(s=>s.id===guestId).state,'open');
});
test('account-linked reserves require the owner for edits; guest private edit links remain valid',async t=>{
 const {DB,call,owner,other}=setup(t);
 DB.prepare('INSERT INTO armory_links(slug,member,role,name,class_name,spec) VALUES(?,?,?,?,?,?)').bind('astra-mortis','a','Ranged DPS','Astra Mortis','Mage','Arcane').run();
 const {id}=await (await call(base,create,owner)).json(),path=base+'/'+id;
 await call(path,{action:'open',revision:0,items:[]},owner);
 const [a,b]=reserveItems[create.instance].map(r=>r[0]);
 const saved=await call(path,{action:'save',revision:0,name:'Astra Mortis',items:[a]},owner);
 assert.equal(saved.status,200);
 const cookie=saved.headers.get('Set-Cookie').split(';')[0];
 const read=await(await call(path+'?character=astra-mortis',null,owner)).json();
 assert.equal(read.players[0].mine,true);assert.equal(read.accountLinked,true);assert.equal(read.privateEditLink,false);
 assert.equal((await call(path,{action:'save',revision:1,name:'Astra Mortis',items:[b]},other)).status,409);
 assert.equal((await call(path+'?guildHall=1',{action:'save',revision:1,name:'Astra Mortis',items:[b]},other+'; '+cookie)).status,409);
 assert.equal((await call(path+'?guildHall=1',{action:'save',revision:1,name:'Astra Mortis',items:[b]},cookie)).status,401);
 assert.equal((await call(path,{action:'save',revision:1,name:'Astra Mortis',items:[b]},owner)).status,200);
 assert.equal((await call(path,{action:'save',revision:2,name:'Astra Mortis',items:[a]},cookie)).status,200);
 assert.equal((await(await call('/api/guild-soft-reserves',null,owner)).json()).sheets[0].players[0].editable,true);
 assert.equal((await(await call('/api/guild-soft-reserves',null,other)).json()).sheets[0].players[0].editable,false);
 await call(path,{action:'reschedule',revision:1,raidDate:'2000-01-01'},owner);
 assert.equal((await call(path,{action:'save',revision:3,name:'Astra Mortis',items:[b]},owner)).status,409);
 assert.equal((await call(path,{action:'remove',revision:3,name:'Astra Mortis'},cookie)).status,409);
 const past=(await(await call('/api/guild-soft-reserves',null,owner)).json()).sheets[0];
 assert.equal(past.past,true);assert.equal(past.players[0].editable,false);
});
test('received awards link to guild characters without exposing unmatched imports to other members',async t=>{
 const {DB,call,owner,other}=setup(t);
 DB.prepare('INSERT INTO armory_links(slug,member,role,name,class_name,spec) VALUES(?,?,?,?,?,?)').bind('astra-mortis','b','Ranged DPS','Astra Mortis','Mage','Arcane').run();
 const {id}=await(await call(base,create,owner)).json(),path=base+'/'+id;
 await call(path,{action:'open',revision:0,items:[]},owner);
 const imported=await call(path,{action:'import',text:'17067;2026-12-22;Astra Mortis\n17068;2026-12-22;Unknown Player'},owner);
 assert.equal(imported.status,200);
 const organizer=await(await call(path,{action:'awards'},owner)).json();
 assert.equal(organizer.awards.length,2);assert.equal(organizer.awards.find(a=>a.recipient==='Astra Mortis').character_slug,'astra-mortis');
 const unmapped=organizer.awards.find(a=>a.recipient==='Unknown Player');
 assert.equal(unmapped.character_slug,null);
 const hall=await(await call('/api/guild-soft-reserves',null,other)).json();
 assert.equal(hall.loot.length,1);assert.equal(hall.loot[0].character,'Astra Mortis');
 assert.equal((await call(path,{action:'link-award',awardKey:unmapped.award_key,slug:'astra-mortis'},other)).status,403);
 assert.equal((await call(path,{action:'link-award',awardKey:unmapped.award_key,slug:'astra-mortis'},owner)).status,200);
 assert.equal((await (await call('/api/guild-soft-reserves',null,other)).json()).loot.length,2);
});

test('integrated Guild Hall refuses unlinked names and private guest organizer capabilities',async t=>{
 const {call,owner,other}=setup(t);
 const guest=await call(base,create);
 const {id}=await guest.json(),path=base+'/'+id;
 const manager=guest.headers.get('Set-Cookie').split(';')[0];
 assert.equal((await call(path+'?guildHall=1',null,other+'; '+manager)).status,404);
 assert.equal((await call(path,{action:'open',revision:0,items:[]},manager)).status,200);
 assert.equal((await call(path+'?guildHall=1',{action:'lock',revision:1},owner+'; '+manager)).status,403);
 assert.equal((await call(path+'?guildHall=1',{action:'save',revision:0,name:'Astra Mortis',items:[reserveItems[create.instance][0][0]]},owner)).status,403);
 assert.equal((await call(path,{action:'lock',revision:1},manager)).status,200);
});


test('one-time reset retires old drafts and public sheets but preserves loot and new sheets',async t=>{
 const {DB,call,owner}=setup(t);
 const cutoff=1798030373000;
 const {id:old}=await(await call(base,create,owner)).json();
 const {id:guest}=await(await call(base,create)).json();
 const {id:fresh}=await(await call(base,create,owner)).json();
 await call(base+'/'+old,{action:'open',revision:0,items:[]},owner);
 assert.equal((await call(base+'/'+old,{action:'import',text:'17067;2026-12-22;Astra Mortis'},owner)).status,200);
 assert.equal((await call(base+'/'+old,{action:'save',name:'Astra Mortis',revision:0,items:[reserveItems[create.instance][0][0]]})).status,200);
 for(const id of [old,guest])DB.prepare('UPDATE sr_sheets SET created=? WHERE id=?').bind(cutoff,id).run();
 DB.prepare('UPDATE sr_sheets SET created=? WHERE id=?').bind(cutoff+1,fresh).run();
 const sql=readFileSync(new URL('../migrations/0040_retire_existing_reserve_sheets.sql',import.meta.url),'utf8');
 DB.prepare(sql).bind().run();
 assert.equal((await call(base+'/'+old,null,owner)).status,404);
 const hall=await(await call('/api/guild-soft-reserves',null,owner)).json();
 assert.deepEqual(hall.sheets.map(s=>s.id),[fresh]);
 assert.equal(hall.loot.length,1);
 assert.equal(DB.prepare('SELECT COUNT(*) AS count FROM sr_players WHERE sheet=?').bind(old).first().count,1);
 assert.equal(DB.prepare('SELECT COUNT(*) AS count FROM sr_awards WHERE sheet=?').bind(old).first().count,1);
 const revision=DB.prepare('SELECT revision FROM sr_sheets WHERE id=?').bind(old).first().revision;
 DB.prepare(sql).bind().run();
 assert.equal(DB.prepare('SELECT revision FROM sr_sheets WHERE id=?').bind(old).first().revision,revision);
 assert.equal((await call(base+'/'+fresh,null,owner)).status,200);
});
