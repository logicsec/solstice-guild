import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import {openSqlite} from '../src/sqlite.js';

test('Battle.net checks state, US Forever ownership and guild membership before issuing a separate session',async t=>{
  const DB=openSqlite(':memory:');
  t.after(()=>DB.close());
  const env={DB,DISCORD_CLIENT_ID:'1',DISCORD_CLIENT_SECRET:'mock',DISCORD_GUILD_ID:'2',
    BLIZZARD_CLIENT_ID:'bnet-test',BLIZZARD_CLIENT_SECRET:'mock',CMS_ADMIN_DISCORD_IDS:'99'};
  const origin='https://solsticeguild.net';
  const send=(path,options)=>worker.fetch(new Request(origin+path,options),env);
  let id=7,ruleset=2,offline=false;
  t.mock.method(globalThis,'fetch',async (path,opt)=>{
    const url=new URL(path);
    if(path==='https://oauth.battle.net/token')return Response.json({access_token:opt.body.get('code')?'player':'app',expires_in:3600});
    if(path==='https://oauth.battle.net/userinfo')return Response.json({sub:'99'});
    if(url.pathname==='/profile/user/wow'){
      assert.equal(opt.headers.Authorization,'Bearer player');
      assert.equal(url.searchParams.get('namespace'),'profile-forever-us');
      if(offline)return new Response(null,{status:503});
      return Response.json({wow_accounts:[{characters:[{id,name:'Astra',surname:'Everlight'}]}]});
    }
    if(url.pathname==='/data/wow/guild/solstice')return Response.json({name:'Solstice',ruleset:{id:ruleset}});
    if(url.pathname.endsWith('/roster'))return Response.json({guild:{name:'Solstice'},members:[{character:{id:8,name:'Astra',surname:'Everlight',playable_class:{id:5}}}]});
    return new Response(null,{status:404});
  });
  const login=await (await send('/login')).text();
  assert.match(login,/Continue with Battle.net/);
  assert.match(login,/Continue with Discord/);
  async function attempt(bad=false){
    const start=await send('/auth/battlenet?next=%2Fgear-planner');
    const auth=new URL(start.headers.get('location'));
    assert.equal(auth.origin,'https://oauth.battle.net');
    assert.equal(auth.searchParams.get('redirect_uri'),origin+'/auth/battlenet/callback');
    assert.equal(auth.searchParams.get('response_type'),'code');
    assert.equal(auth.searchParams.get('scope'),'openid wow.profile');
    const cookie=start.headers.get('set-cookie').split(';')[0];
    const state=bad?'bad':auth.searchParams.get('state');
    return send('/auth/battlenet/callback?code=mock&state='+state,{headers:{cookie}});
  }
  assert.match((await attempt(true)).headers.get('location'),/expired/);
  async function publicOnly(){
    const res=await attempt();
    assert.equal(res.headers.get('location'),'/gear-planner');
    const cookie=res.headers.getSetCookie().find(c=>c.startsWith('__Host-solstice-session=')).split(';')[0];
    const headers={cookie,origin,'Content-Type':'application/json'};
    for(const path of ['/api/session','/api/guild-soft-reserves','/api/soft-reserve?guildHall=1','/api/gear-planner?search=foo','/api/raid-teams','/api/raid-compositions','/api/recruitment'])
      assert.equal((await send(path,{headers})).status,401,path);
    assert.equal((await send('/api/soft-reserve',{headers})).status,200);
    return headers;
  }
  const visitor=await publicOnly();
  const plans='/api/personal-plans?kind=gear';
  const save={method:'POST',headers:visitor,body:JSON.stringify({action:'save',title:'BiS',plan:{items:[]}})};
  assert.equal((await send(plans,save)).status,200);
  assert.equal((await send(plans,{...save,headers:{...visitor,origin:'https://example.com'}})).status,403);
  assert.equal((await send(plans)).status,401);
  assert.equal((await (await send(plans,{headers:visitor})).json())[0].title,'BiS');
  id=8;ruleset=1;
  await publicOnly();
  ruleset=2;offline=true;
  await publicOnly();
  assert.equal(DB.prepare("SELECT count(*) AS n FROM discord_sessions WHERE discord_id NOT LIKE 'public:%'").bind().first().n,0);
  offline=false;
  const result=await attempt();
  assert.equal(result.headers.get('location'),'/gear-planner');
  const cookie=result.headers.getSetCookie().find(c=>c.startsWith('__Host-solstice-session=')).split(';')[0];
  const headers={cookie,origin,'Content-Type':'application/json'};
  const session=await (await send('/api/session',{headers})).json();
  assert.equal(session.battleNet,true);
  assert.equal(session.canRecruit,false);
  assert.equal(session.discordProfile,null);
  assert.equal(session.displayName,'Astra Everlight');
  assert.equal((await send('/api/guild-chat',{headers})).status,403);
  assert.equal((await send('/cms',{headers})).status,403);
  assert.equal((await send('/api/armory',{method:'POST',headers,body:JSON.stringify({action:'link',slug:'another-player'})})).status,403);
  assert.equal((await send('/auth/logout',{method:'POST',headers})).status,303);
  assert.equal((await send('/api/session',{headers})).status,401);
});

test('public planners are standalone and personal plans are isolated',async t=>{
  const DB=openSqlite(':memory:');t.after(()=>DB.close());
  const env={DB,DISCORD_CLIENT_ID:'1',DISCORD_CLIENT_SECRET:'test',DISCORD_GUILD_ID:'2'};
  for(const path of ['/group-comp','/gear-planner','/gear-planner?public=1','/soft-reserve']){
    const page=await worker.fetch(new Request('https://solsticeguild.net'+path),env);
    assert.equal(page.status,200);
    const html=await page.text();
    assert.match(html,/Group Comp/);assert.match(html,/Gear Planner/);
    assert.doesNotMatch(html,/id="guildCharacter"|id="raidPlanning"|id="raidPanel"/);
  }
  const {personalPlans}=await import('../src/public-planners.js');
  const url=new URL('https://solsticeguild.net/api/personal-plans?kind=group');
  const call=(id,action)=>personalPlans(new Request(url,action?{method:'POST',headers:{origin:url.origin,'Content-Type':'application/json'},body:JSON.stringify({action,title:'Test',plan:{players:[]}})}:{}),DB,url,{discord_id:id});
  assert.equal((await call('1','save')).status,200);
  assert.deepEqual(await (await call('2')).json(),[]);
  await call('2','delete');
  assert.equal((await (await call('1')).json()).length,1);
  await call('1','delete');
  assert.deepEqual(await (await call('1')).json(),[]);
});
