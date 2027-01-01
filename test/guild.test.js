import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from '../src/index.js';
import { schedulePrep } from '../src/prep.js';

test('Discord membership, invite-link return, SPA, raid RSVP and sign-out', async t => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const file of fs.readdirSync(new URL('../migrations/', import.meta.url)).sort()) {
    db.exec(fs.readFileSync(new URL('../migrations/' + file, import.meta.url), 'utf8'));
  }
  const DB = {
    prepare(sql) {
      const statement = db.prepare(sql);
      return { bind(...args) {
        return {
          first: async () => statement.get(...args),
          all: async () => ({ results: statement.all(...args) }),
          run: async () => ({ meta: statement.run(...args) }),
        };
      } };
    },
    async batch(statements) { return Promise.all(statements.map(statement => statement.run())); },
  };
  const env = { DB, DISCORD_CLIENT_ID: '10', DISCORD_CLIENT_SECRET: 'test', DISCORD_GUILD_ID: '20', CMS_ADMIN_DISCORD_IDS: '30', BLIZZARD_CLIENT_ID: 'test', BLIZZARD_CLIENT_SECRET: 'test' };
  const origin = 'https://solsticeguild.net';
  const send = (path, options) => worker.fetch(new Request(origin + path, options), env);
  const invite = '/?tool=raid&raid=00000000-0000-4000-8000-000000000001';
  assert.match(await (await send(invite)).text(), /Sign in/);
  assert.equal((await send('/prices')).status, 401);
  assert.equal((await send('/api/raids', { headers: { 'oai-authenticated-user-id': 'fake' } })).status, 401);

  let discordId = '30';
  let isMember = true;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://discord.com/api/v10/users/@me/guilds?with_counts=true') return Response.json([{id:'20',name:'Solstice',approximate_member_count:50,approximate_presence_count:10}]);

    if (url === 'https://api.ahledger.com/v1/pricetable/forever.normal.alliance.us') {
      return new Response('AHL1|forever/normal/alliance/us|1794283197|2\n117:100:80:3:100:100\n118:100:90:3:100:100');
    }
    if (url === 'https://api.ahledger.com/v1/items/117?game=forever') return Response.json({id:117,name:'Tough Jerky',vendorSell:100});
    if (url === 'https://api.ahledger.com/v1/items/118?game=forever') return Response.json({id:118,name:'Minor Healing Potion',vendorSell:80});
    if (url === 'https://oauth.battle.net/token') return Response.json({access_token:'blizzard-token',expires_in:3600});
    if (url.startsWith('https://us.api.blizzard.com/')) {
      assert.equal(options.headers.Authorization,'Bearer blizzard-token');
      const profile = new URL(url);
      assert.equal(profile.searchParams.get('namespace'),'profile-forever-us');
      if(profile.pathname==='/data/wow/guild/solstice/roster')return Response.json({guild:{name:'Solstice'},members:[
        {character:{id:1,name:'Astra',surname:'Mortis',slug:'astra-mortis',level:60,playable_class:{id:8}},rank:1},
        {character:{id:2,name:'Guild',surname:'Tester',slug:'guild-tester',level:40,playable_class:{id:5}},rank:3},
        {character:{id:3,name:'Unlinked',surname:'Hunter',slug:'unlinked-hunter',level:1,playable_class:{id:3}},rank:5},
      ]});
      if (profile.pathname === '/profile/wow/character/guild-tester') {
        return Response.json({name:'Guild',surname:'Tester',character_class:{name:'Priest'}});
      }
      if(profile.pathname.startsWith('/profile/wow/character/')&&!profile.pathname.includes('/astra-mortis'))return new Response(null,{status:404});

      if (profile.pathname.endsWith('/achievements/statistics')) return Response.json({categories:[{name:'Quests',statistics:[{id:98,name:'Quests completed',quantity:830}]}]});
      const suffix = profile.pathname.split('/').at(-1);
      if (suffix === 'reputations') return Response.json({reputations:[{standing:{tier:7,raw:42000}},{standing:{tier:6,raw:21000}}]});
      if (suffix === 'achievements') return Response.json({total_quantity:2,achievements:[]});
      if (suffix === 'equipment') return Response.json({equipped_items:[{item:{id:123},name:'Staff',slot:{name:'Main Hand',type:'MAIN_HAND'},level:{value:27},
        quality:{type:'RARE'},enchantments:[{display_string:'Intellect'}]}]});
      if (suffix === 'specializations') return Response.json({specialization_groups:[{is_active:true,specializations:[
        {specialization_name:'Arcane',spent_points:2,talents:[{talent:{id:105815,name:'Wand Specialization'},talent_rank:2,
          spell_tooltip:{description:'Wand damage increased.'}}]},
      ]}]});
      if (suffix === 'statistics') return Response.json({intellect:{effective:42},health:900});
      if (suffix === 'professions') return Response.json({primaries:[{profession:{name:'Alchemy'},skill_points:100,max_skill_points:150}]});
      if (suffix === 'character-media') return Response.json({assets:[{key:'main-raw',value:'https://render.worldofwarcraft.com/us/test.png'}]});
      return Response.json({name:'Astra',surname:'Mortis',character_class:{name:'Mage'},level:60,guild:{name:'Solstice'}});
    }
    if (url === 'https://discord.com/api/v10/oauth2/token') {
      assert.equal(options.body.get('redirect_uri'), origin + '/auth/discord/callback');
      return Response.json({ access_token: 'mock-token' });
    }
    if(url==='https://discord.com/api/v10/users/@me')return Response.json({id:discordId,username:'visitor'});
    assert.equal(url, 'https://discord.com/api/v10/users/@me/guilds/20/member');
    assert.equal(options.headers.Authorization, 'Bearer mock-token');
    return isMember ? Response.json({ nick:'Raider', user: { id: discordId, username: 'raider_account' } }) : new Response(null, { status: 404 });
  });
  async function signIn(next, wrongState = false) {
    const begin = await send('/auth/discord?next=' + encodeURIComponent(next));
    const auth = new URL(begin.headers.get('location'));
    assert.equal(auth.origin, 'https://discord.com');
    assert.equal(auth.searchParams.get('scope'), 'identify guilds.members.read guilds');
    assert.equal(auth.searchParams.get('prompt'),'none');
    const state = wrongState ? 'invalid' : auth.searchParams.get('state');
    return send('/auth/discord/callback?code=mock&state=' + state, {
      headers: { Cookie: begin.headers.getSetCookie()[0].split(';')[0] },
    });
  }
  assert.equal((await signIn(invite, true)).headers.get('location'), '/?login=expired');
  const silentStart = await send('/auth/discord?next='+encodeURIComponent(invite));
  const silentState = new URL(silentStart.headers.get('location')).searchParams.get('state');
  const consentRedirect = await send('/auth/discord/callback?error=consent_required&state='+silentState,{
    headers:{Cookie:silentStart.headers.getSetCookie()[0].split(';')[0]},
  });
  const consentStart = await send(consentRedirect.headers.get('location'));
  assert.equal(new URL(consentStart.headers.get('location')).searchParams.get('prompt'),'consent');

  isMember = false;
  const visitor=await signIn(invite);
  assert.equal(visitor.headers.get('location'), '/?login=membership');
  const visitorCookie=visitor.headers.getSetCookie().find(value=>value.startsWith('__Host-solstice-session=')).split(';')[0];
  assert.equal((await send('/api/session',{headers:{cookie:visitorCookie}})).status,401);
  const publicGearHtml = await (await send('/gear-planner?public=1',{headers:{cookie:visitorCookie}})).text();
  assert.match(publicGearHtml,/data-sync="account"/);
  assert.match(publicGearHtml,/aria-label="Build actions">[\s\S]*?id="savePlan"[\s\S]*?id="sharePlan"/);
  assert.doesNotMatch(publicGearHtml,/id="plannerCharacterReturn"/);
  isMember = true;
  assert.equal((await signIn('//bad.example/')).headers.get('location'), '/');
  const loginStarted = Date.now();
  const success = await signIn(invite);
  assert.equal(success.headers.get('location'), invite);
  assert.match(success.headers.getSetCookie().find(value=>value.startsWith('__Host-solstice-session=')), /; Max-Age=86400;/);
  const latestExpiry = db.prepare('SELECT MAX(expires_at) AS expires_at FROM discord_sessions').get().expires_at;
  assert.ok(latestExpiry >= loginStarted + 86400000 && latestExpiry <= Date.now() + 86400000);

  const cookie = success.headers.getSetCookie().find(value => value.startsWith('__Host-solstice-session=')).split(';')[0];
  const options = { headers: { Cookie: cookie } };
  const page = await (await send('/?tool=raid&view=detail&raid=00000000-0000-4000-8000-000000000001', options)).text();
  assert.match(page, /Guild tools/);
  const characterPage = await send('/character?name=astra-mortis&tab=stats',options);
  assert.equal(characterPage.status,200);
  assert.match(await characterPage.text(),/character-page-root/);
  const loggedOutCharacter = await send('/character?name=astra-mortis');
  assert.equal(loggedOutCharacter.status,303);
  assert.match(loggedOutCharacter.headers.get('location'),/login\?next=/);
  assert.doesNotMatch(page,/<button data-raid-view="(?:guildChat|craftingDirectory)"/);
  const plannerPage = await send('/gear-planner',options);
  assert.equal(plannerPage.status,200);
  const plannerHtml = await plannerPage.text();
  assert.match(plannerHtml,/itemPicker/);
  assert.match(plannerHtml,/<body class="guild-app planner-site-active">/);
  assert.equal((plannerHtml.match(/id="guildCharacter"/g) ?? []).length,1);
  assert.equal((plannerHtml.match(/id="save"/g) ?? []).length,1);
  assert.match(plannerHtml,/class="panel planner-equipment"/);
  assert.match(plannerHtml,/class="panel planner-stats"/);
  for (const sheet of [publicGearHtml,plannerHtml]) {
    for (const id of ['gearLeft','gearRight','gearWeapons','gearStats','gearPreview','spec','itemPicker']) {
      assert.equal(sheet.split('id="'+id+'"').length-1,1,'one '+id+' per planner');
    }
  }
  assert.match(plannerHtml,/assets\/theme\.css/);
  const tablerSprite = fs.readFileSync(new URL('../public/assets/tabler-icons.svg',import.meta.url),'utf8');
  assert.equal((tablerSprite.match(/<svg\b/g) ?? []).length,1,'sprite has only one SVG root');
  assert.equal((tablerSprite.match(/<symbol\b/g) ?? []).length,(tablerSprite.match(/<\/symbol>/g) ?? []).length);
  for (const [,symbol] of plannerHtml.matchAll(/tabler-icons\.svg(?:\?[^#"]+)?#([a-z0-9-]+)/g)) assert.ok(tablerSprite.includes('id="'+symbol+'"'),'missing Tabler symbol '+symbol);

  assert.doesNotMatch(plannerHtml,/<div class="raid-nav-group">/);
  const sidebar = plannerHtml.match(/<aside class="raid-sidebar"[\s\S]*?<\/aside>/)[0];
  assert.match(sidebar,/id="guildCharacterTrigger"[\s\S]*id="raidMenu"/);
  assert.doesNotMatch(sidebar,/discordAccountTrigger/);
  assert.match(plannerHtml,/<header class="hall-toolbar">[\s\S]*?id="discordAccountTrigger"/);
  const menu=plannerHtml.match(/<nav id="raidMenu"[\s\S]*?<\/nav>/)[0];
  assert.doesNotMatch(menu,/<details class="guild-menu-group"/);
  assert.deepEqual([...menu.matchAll(/class="nav-caption">([^<]+)/g)].map(m=>m[1]),['Guild Hall','Raiding','Tools']);
  assert.match(menu,/data-raid-view="raiding"/);
  assert.match(menu,/data-raid-view="characters"/);
  assert.match(menu,/guild-planner-link/);
  assert.doesNotMatch(menu,/data-raid-view="(?:readiness|signups|manage|discover)"/);
  const accountStart = plannerHtml.indexOf('id="discordAccountCard"');
  const accountPanel = plannerHtml.slice(accountStart,plannerHtml.indexOf('</aside>',accountStart));
  assert.match(accountPanel,/data-raid-view="characters"/);
  assert.doesNotMatch(plannerHtml.slice(0,plannerHtml.indexOf('<section id="marketHero"')),/class="guild-account"/);



  assert.match(page, /Invite link/);
  new Function(page.split('<script>').at(-1).split('</script>')[0]);
  const refreshSource = page.slice(page.indexOf('async function refresh() {'),page.indexOf('function setCatalogItem('));
  const refreshFeedback = new Function('fetch','snapshot',`
    let loading=false,lastFeedCheck=0,scan=snapshot,message='';
    const render=()=>{};
    const useTable=()=>{ throw new Error('<html>Invalid proxy response</html>'); };
    ${refreshSource}
    return refresh().then(()=>message);
  `);
  const gatewayFeedback = await refreshFeedback(async()=>new Response('<html>Cloudflare error details</html>',{status:502}),null);
  assert.match(gatewayFeedback,/Auction prices are temporarily unavailable/);
  assert.doesNotMatch(gatewayFeedback,/html|Cloudflare|error details/i);
  const cachedFeedback = await refreshFeedback(async()=>new Response('<html>Unexpected success body</html>'),new Date());
  assert.match(cachedFeedback,/Showing the previous snapshot/);
  assert.doesNotMatch(cachedFeedback,/html|proxy/i);

  assert.equal((await (await send('/api/session', options)).json()).displayName, 'Raider');
  assert.equal((await (await send('/api/session', options)).json()).username,'raider_account');
  assert.deepEqual((await (await send('/api/session',options)).json()).discordProfile.server,{name:'Solstice',memberCount:50,onlineCount:10});
  const renewedAt = Date.now();
  const renewal = await send('/api/session',{method:'POST',headers:{Cookie:cookie,Origin:origin}});
  assert.equal(renewal.status,204);
  assert.match(renewal.headers.get('Set-Cookie'),/; Max-Age=86400;/);
  assert.equal((await send('/api/session',{method:'POST',headers:{Cookie:cookie,Origin:'https://bad.example'}})).status,403);
  assert.ok(db.prepare('SELECT MAX(expires_at) AS expiry FROM discord_sessions').get().expiry >= renewedAt+86400000);

  const post = (path, body, session = cookie) => send(path, {
    method: 'POST', headers: { Cookie: session, Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  assert.equal((await send('/api/vendor-flips',{method:'POST'})).status,401);
  const flips = await (await post('/api/vendor-flips',{})).json();
  assert.equal(flips.complete,true);
  assert.equal(flips.checked,2);
  assert.deepEqual(flips.flips,[{id:117,name:'Tough Jerky',min:80,vendor:100,profit:20}]);
  const raidDraft = { instance: 'barrow-deeps', startsAt: new Date(Date.now()+86400000).toISOString(), size: 10, review: true };
  const compDraft={size:10,players:[{className:'Warrior',spec:'Protection',role:'Tank',group:1}]};
  const saveComp=await post('/api/raid-compositions',{title:'Test locked comp',plan:compDraft});
  assert.equal(saveComp.status,201);
  const lockedComp=(await saveComp.json()).composition;
  const compRaidResponse=await post('/api/raids',{...raidDraft,compositionId:lockedComp.id});
  assert.equal(compRaidResponse.status,201);
  const compRaidId=(await compRaidResponse.json()).id;
  const copied=JSON.parse(db.prepare('SELECT settings FROM raids WHERE id=?').get(compRaidId).settings);
  assert.equal(copied.composition.id,lockedComp.id);
  assert.deepEqual(copied.composition.plan,lockedComp.plan);
  assert.equal(copied.groupPlan[0].group,1);
  assert.equal(copied.groupPlan[0].className,'Warrior');
  assert.equal((await post('/api/raids',{...raidDraft,instance:'hyjal-summit',size:20,compositionId:lockedComp.id})).status,400);

  const groupPlan = [{ name: 'Planned Mage', className: 'Mage', role: 'Ranged DPS', group: 2 }];
  assert.equal((await post('/api/raids', { ...raidDraft, groupPlan: [{ ...groupPlan[0], group: 3 }] })).status, 400);
  const created = await post('/api/raids', { ...raidDraft, groupPlan });
  assert.equal(created.status, 201);
  const { id } = await created.json();
  discordId = '31';
  const member = (await signIn('/?tool=raid&raid=' + id)).headers.getSetCookie().find(value => value.startsWith('__Host-solstice-session=')).split(';')[0];
  const memberOptions = {headers:{Cookie:member}};
  assert.equal((await post('/api/raids',{...raidDraft,compositionId:lockedComp.id},member)).status,404,'another member cannot use a private locked comp');
  for (const path of ['/api/raids','/api/raids?discover=1']) {
    const {raids} = await (await send(path,memberOptions)).json();
    assert.ok(raids.some(raid=>raid.id === id && !raid.organizer));
  }
  const eventsPath = '/api/guild-events';
  const window = new URLSearchParams({
    from: new Date(Date.now()-86400000).toISOString(),
    to: new Date(Date.now()+10*86400000).toISOString(),
  });
  const listEvents = async session => (await (await send(eventsPath+'?'+window,session)).json()).events;
  assert.equal((await send(eventsPath+'?'+window)).status,401);
  const upcomingUrl = eventsPath+'?'+new URLSearchParams({from:window.get('from'),upcoming:'all'});
  assert.ok((await (await send(upcomingUrl,memberOptions)).json()).events.some(event=>event.id===id));
  db.prepare('UPDATE raids SET creator_name = NULL WHERE id = ?').run(id);
  const existingRaid = (await listEvents(memberOptions)).find(event => event.id === id);
  assert.equal(existingRaid.type,'Raid');
  assert.equal(existingRaid.created_by,'Raider');
  assert.equal(existingRaid.ends_at,null);
  const endsAt = new Date(Date.parse(raidDraft.startsAt)+3600000).toISOString();
  const teamResponse = await post('/api/raid-teams',{action:'create',name:'Team A',description:'',size:10,accent:'#7b70ef'});
  assert.equal(teamResponse.status,201);
  const {id:teamId} = await teamResponse.json();
  assert.equal((await post('/api/raids',{...raidDraft,teamId:'invalid'})).status,400);
  assert.equal((await post('/api/raids',{...raidDraft,teamId:crypto.randomUUID()})).status,404);
  const inlineRaid = await post('/api/raids', {...raidDraft,teamId,fromEvents:true,title:'Guild raid night',endsAt});
  assert.equal(inlineRaid.status,201);
  const inlineId = (await inlineRaid.json()).id;
  const eventsRaid = (await listEvents(memberOptions)).find(event => event.id === inlineId);
  assert.equal(eventsRaid.title,'Guild raid night');
  assert.equal(eventsRaid.ends_at,endsAt);
  assert.equal(eventsRaid.team_id,teamId);
  assert.equal(eventsRaid.team_name,'Team A');
  assert.equal(eventsRaid.organizer,0);
  assert.equal((await listEvents(options)).find(event => event.id === inlineId).organizer,1);
  const memberRaidPath = '/?tool=raid&view=detail&raid='+inlineId;
  const memberRaidPage = await (await send(memberRaidPath,memberOptions)).text();
  assert.match(memberRaidPage,/<form id="raidSignup"/);
  assert.match(memberRaidPage,/<nav id="raidDetailTabs"[^>]*>\s*<a id="raidOverviewTab">Overview<\/a><a id="raidPlannerTab">Group Planner<\/a>/);
  assert.match(memberRaidPage,/<aside[^>]*aria-label="Raid overview sidebar">\s*<form id="raidSignup"[\s\S]*?<\/form>\s*<div id="raidOverviewIssues"><\/div>\s*<\/aside>/);
  assert.match(memberRaidPage,/<section id="raidDetailPlanner"[^>]*hidden>\s*<div id="raidEventPlanner"><\/div>/);
  assert.ok(memberRaidPage.indexOf('id="raidTitle"') < memberRaidPage.indexOf('id="raidDetailTabs"'));
  const tabPanels = Object.fromEntries(['raidDetailOverview','raidDetailPlanner','raidDetailTeam','raidDetailLogs'].map(id=>[id,{hidden:false}]));
  const tabLinks = Object.fromEntries(['raidOverviewTab','raidPlannerTab','raidTeamTab','raidLogsTab'].map(id=>[id,{
    setAttribute(key,value){this[key]=value;}, removeAttribute(key){delete this[key];},
  }]));
  const tabSource = memberRaidPage.slice(memberRaidPage.indexOf('function selectRaidDetailTab('),
    memberRaidPage.indexOf("for (const [id, tab] of [['raidOverviewTab'",memberRaidPage.indexOf('function selectRaidDetailTab(')));
  let loads=0;
  const switchTab = new Function('byId','loadDetailLogs',tabSource+'return selectRaidDetailTab;')(id=>tabPanels[id] ?? tabLinks[id],()=>loads++);
  for(const tab of ['overview','groups','team','logs','overview','logs']){
    switchTab(tab);
    assert.equal(tabPanels.raidDetailOverview.hidden,tab!=='overview');
    assert.equal(tabPanels.raidDetailPlanner.hidden,tab!=='groups');
    assert.equal(tabPanels.raidDetailTeam.hidden,tab!=='team');
    assert.equal(tabPanels.raidDetailLogs.hidden,tab!=='logs');
    assert.equal(tabLinks[{overview:'raidOverviewTab',groups:'raidPlannerTab',team:'raidTeamTab',logs:'raidLogsTab'}[tab]]['aria-current'],'page');
  }
  assert.equal(loads,1);
  const openEvent = new Function('location','writeRoute','setView','raidReset','loadWorkingRaids','raidRequest','byId','renderRaid','signupForm',`
    let activeRaid, raidRevision = 0, savedCharacters, activeRaidData;
    const resetView = raidReset;
    raidReset = (view, id) => { activeRaid = id; resetView(view, id); };
    const workspaceViews = [];
    ${memberRaidPage.slice(memberRaidPage.indexOf('async function openEventRaid('),memberRaidPage.indexOf("    if (view === 'guildDashboard') {",memberRaidPage.indexOf('async function openEventRaid(')))}
      } catch (error) { throw error; }
    }
    return openEventRaid;
  `);
  const destinations = [];
  const focus = {focus:()=>destinations.push('RSVP')};
  const raidData = {event:{id:inlineId}};
  await openEvent({pathname:'/'},(tool,view,raid)=>destinations.push([tool,view,raid]),()=>{},
    (view,raid)=>{assert.deepEqual([view,raid],['detail',inlineId]);},async()=>{},
    async path=>path === 'characters' ? {signupCharacters:[]} : (assert.equal(path,'/'+inlineId+'?armory=1'), raidData),
    () => focus,data=>assert.equal(data,raidData),{})(inlineId,true);
  assert.deepEqual(destinations,[['raid','detail',inlineId],'RSVP']);

  const raidFlyerPath = '/event/'+eventsRaid.flyer_id;
  assert.match(eventsRaid.flyer_id,/^[0-9a-f]{32}$/);
  const publicRaidEvent = await send(raidFlyerPath);
  assert.equal(publicRaidEvent.status,200);
  const raidFlyer = await publicRaidEvent.text();
  const groupsPath = raidFlyerPath+'?tab=groups';
  const groupsFragment = groupsPath+'&fragment=groups';
  assert.match(raidFlyer,/aria-current="page">Overview<\/a>/);
  const metric = (html, label) => html.split(`aria-label="${label}">`)[1]?.split('</section>')[0] ?? '';
  const rosterTotal = (html, status, count) => {
    assert.ok(metric(html, 'Roster').includes(`<dt>${status}</dt><dd>${count}</dd>`));
  };
  const rolePlayer = (html, role, character, status) => {
    const card = metric(html, role);
    assert.ok(card.includes(`<strong>${character}</strong>`));
    assert.ok(card.includes(`">${status}</span>`));
  };
  for (const status of ['Approved', 'Waitlist', 'Pending Approval']) {
    rosterTotal(raidFlyer, status, 0);
  }
  assert.ok(raidFlyer.includes('/login?next='+encodeURIComponent(raidFlyerPath)));
  assert.equal((await signIn(raidFlyerPath)).headers.get('location'),raidFlyerPath);
  const emptyGroups = await (await send(groupsPath)).text();
  assert.match(emptyGroups,/aria-current="page">Groups<\/a>/);
  const publicGroup = (html, group) => html.split(`data-group="${group}">`)[1]?.split('</section>')[0] ?? '';
  for (const group of [1,2]) {
    const card = publicGroup(emptyGroups,group);
    assert.match(card,/\(0\/5\)/);
    assert.match(card,/0%<\/span>/);
    assert.equal((card.match(/class="public-group-empty"/g) ?? []).length,5);
  }
  assert.match(emptyGroups,/Raid Groups/);
  assert.doesNotMatch(publicGroup(emptyGroups,1),/<button|draggable/);
  assert.doesNotMatch(emptyGroups,/event-character-search|Manage raid|Sign-ups by status|Raid composition/);
  assert.match(await (await send(groupsPath,options)).text(),/>Manage raid<\/a>/);
  assert.match(raidFlyer,/Guild raid night/);
  assert.match(raidFlyer,/Team A · Barrow Deeps · 10 players · Hosted by Raider/);
  assert.match(raidFlyer,/aria-label="Raid composition"/);
  assert.match(raidFlyer,/<aside class="public-event-sidebar"[^>]*>[\s\S]*?aria-label="Roster"/);
  assert.doesNotMatch(raidFlyer,/id="event-guild-roster"/);
  const signedInFlyer = await (await send(raidFlyerPath, memberOptions)).text();
  assert.match(signedInFlyer,/<section id="event-guild-roster"/);
  assert.match(signedInFlyer,/Search characters|Guild roster is unavailable/);
  assert.match(signedInFlyer,/<option value="">All classes<\/option>/);
  assert.match(signedInFlyer,/<option value="">All roles<\/option>/);
  assert.match(signedInFlyer,/Unlinked Hunter/);
  assert.match(raidFlyer,/<progress aria-label="Tank filled" value="0" max="2">/);
  assert.match(raidFlyer,/<progress aria-label="Healer filled" value="0" max="2">/);
  assert.match(raidFlyer,/<progress aria-label="Melee filled" value="0" max="3">/);
  assert.match(raidFlyer,/<progress aria-label="Ranged filled" value="0" max="3">/);
  assert.match(raidFlyer,/<progress aria-label="Roster filled" value="0" max="10">/);
  assert.match(raidFlyer,/Short 2 tank, 2 healer, 3 melee, 3 ranged/);
  assert.match(raidFlyer,/<details id="event-rsvp"[^>]+disclosure">/);
  assert.match(await (await send(raidFlyerPath+'?signup=1')).text(),/<details id="event-rsvp"[^>]+disclosure" open>/);
  const storedTargets = db.prepare('SELECT settings FROM raids WHERE id=?').get(inlineId).settings;
  db.prepare("UPDATE raids SET settings=json_set(settings,'$.roles',json(?)) WHERE id=?")
    .run(JSON.stringify({Tank:1,Healer:2,'Melee DPS':3,'Ranged DPS':4}),inlineId);
  assert.match(await (await send(raidFlyerPath)).text(),/Short 1 tank, 2 healer, 3 melee, 4 ranged/);
  db.prepare('UPDATE raids SET settings=? WHERE id=?').run(storedTargets,inlineId);
  assert.doesNotMatch(raidFlyer.split("</header>").slice(1).join(""),/Confirmed Roster|Raid Composition|Soft Reserves|Gear/);
  const searchFlyer = async (path, name) => (await send(path+'?'+new URLSearchParams({character:name}))).text();
  const flyerSignup = (path, { character = 'astra-mortis', spec = 'Arcane', role = 'Ranged DPS', originHeader = origin, cookie = '' } = {}) =>
    send(path,{method:'POST',headers:{Origin:originHeader,Cookie:cookie},body:new URLSearchParams({character,spec,role})});
  const suggestFlyer = async query => send(raidFlyerPath+'?'+new URLSearchParams({suggest:query}));
  assert.match(raidFlyer, /id="event-character-matches"/);
  assert.match(raidFlyer, /class="public-event-layout"/);
  assert.match(raidFlyer, /class="public-event-banner"/);
  assert.match(raidFlyer, /class="public-event-metric" data-role="Tank"/);
  assert.match(raidFlyer, /guildIcon\('class', character.className\)/);
  const suggestion = await suggestFlyer('as mor');
  assert.equal(suggestion.status,200);
  assert.deepEqual(await suggestion.json(),{characters:[{name:'Astra Mortis',className:'Mage'}]});
  assert.deepEqual(await (await suggestFlyer('tester')).json(),{characters:[{name:'Guild Tester',className:'Priest'}]});
  assert.deepEqual(await (await suggestFlyer('a')).json(),{characters:[]});
  assert.deepEqual(await (await suggestFlyer('missing')).json(),{characters:[]});
  assert.match(await searchFlyer(raidFlyerPath,'Astra Mortis'),/Astra Mortis<\/strong><small>Mage<\/small>/);
  assert.match(await searchFlyer(raidFlyerPath,'Missing Player'),/Character not found/);
  assert.equal((await flyerSignup(raidFlyerPath,{originHeader:'https://example.com'})).status,403);
  assert.equal((await flyerSignup(raidFlyerPath,{role:'Tank'})).status,400);
  const guestRaid = await flyerSignup(raidFlyerPath);
  assert.equal(guestRaid.status,303);
  assert.match(guestRaid.headers.get('location'),/rsvp=requested/);
  assert.equal((await flyerSignup(raidFlyerPath)).status,409);
  const guestRaidList = await (await send('/api/raids/'+inlineId,options)).json();
  assert.deepEqual(guestRaidList.roster.map(row=>[row.character,row.class_name,row.flyer_spec,row.role,row.status,row.flyer_guest]),
    [['Astra Mortis','Mage','Arcane','Ranged DPS','Pending',true]]);
  assert.equal((await listEvents(options)).find(event=>event.id===inlineId).flyer_pending,1);
  const pendingOverview = await (await send(raidFlyerPath)).text();
  rolePlayer(pendingOverview, 'Ranged', 'Astra Mortis', 'Pending Approval');
  rosterTotal(pendingOverview, 'Pending Approval', 1);
  assert.match(pendingOverview,/<progress aria-label="Roster filled" value="0" max="10">/);
  assert.equal((await post('/api/raids/'+inlineId,{action:'review',member:guestRaidList.roster[0].member,status:'Going'})).status,200);
  assert.equal((await listEvents(options)).find(event=>event.id===inlineId).signups,1);
  const approvedOverview = await (await send(raidFlyerPath)).text();
  rolePlayer(approvedOverview, 'Ranged', 'Astra Mortis', 'Approved');
  rosterTotal(approvedOverview, 'Approved', 1);
  assert.match(approvedOverview,/<progress aria-label="Roster filled" value="1" max="10">/);
  assert.match(approvedOverview,/<progress aria-label="Ranged filled" value="1" max="3">/);
  assert.doesNotMatch(await (await send(groupsFragment)).text(),/Astra Mortis/);
  const groupUpdate = {action:'assign',member:guestRaidList.roster[0].member,group:1};
  assert.equal((await post('/api/raids/'+inlineId,groupUpdate,member)).status,403);
  assert.equal((await post('/api/raids/'+inlineId,groupUpdate)).status,200);
  assert.equal((await post('/api/raids/'+inlineId,{...groupUpdate,action:'assignment',assignment:'Private leader note'})).status,200);
  let currentGroups = await (await send(groupsFragment)).text();
  assert.match(publicGroup(currentGroups,1),/\(1\/5\)[\s\S]*?Astra Mortis/);
  assert.match(publicGroup(currentGroups,1),/Buff coverage: 1 of /);
  assert.equal((publicGroup(currentGroups,1).match(/class="public-group-empty"/g) ?? []).length,4);
  assert.doesNotMatch(currentGroups,/Private leader note|flyer:astra/);
  const saveGroups = {action:'save-groups',changes:[{member:groupUpdate.member,previous:1,group:2}]};
  assert.equal((await post('/api/raids/'+inlineId,saveGroups,member)).status,403);
  assert.equal((await post('/api/raids/'+inlineId,{...saveGroups,
    changes:[...saveGroups.changes,{member:'missing',previous:null,group:2}]})).status,409);
  assert.match(publicGroup(await (await send(groupsFragment)).text(),1),/\(1\/5\)/);
  assert.equal((await post('/api/raids/'+inlineId,saveGroups)).status,200);
  assert.equal((await post('/api/raids/'+inlineId,saveGroups)).status,409);
  currentGroups = await (await send(groupsFragment)).text();
  assert.match(publicGroup(currentGroups,1),/\(0\/5\)/);
  assert.match(publicGroup(currentGroups,2),/\(1\/5\)[\s\S]*?Astra Mortis/);
  const signedRsvp = await flyerSignup(raidFlyerPath,{character:'guild-tester',spec:'Holy',role:'Healer',cookie:member});
  assert.equal(signedRsvp.status,303);
  assert.match(signedRsvp.headers.get('location'),/rsvp=requested/);
  assert.equal((await (await send('/api/raids/'+inlineId,memberOptions)).json()).mine.status,'Pending');
  assert.equal((await listEvents(options)).find(event=>event.id===inlineId).flyer_pending,1);
  assert.doesNotMatch(await (await send(groupsPath)).text(),/Guild Tester/);
  rolePlayer(await (await send(raidFlyerPath)).text(), 'Healer', 'Guild Tester', 'Pending Approval');
  assert.equal((await post('/api/raid-characters',{name:'Guild Tester',className:'Priest',spec:'Holy',role:'Healer'},member)).status,200);
  const waitlist = (cookie = '', savedCharacter = 'Guild Tester') => send(raidFlyerPath,{
    method:'POST',headers:{Origin:origin,Cookie:cookie},body:new URLSearchParams({action:'waitlist',savedCharacter}),
  });
  assert.equal((await waitlist()).status,401);
  assert.equal((await waitlist(member,'Someone Else')).status,400);
  assert.equal((await waitlist(member)).status,409,'a duplicate cannot replace a pending approval');
  assert.equal((await post('/api/raids/'+inlineId,{action:'review',member:'31',status:'Declined'})).status,200);
  assert.doesNotMatch(await (await send(raidFlyerPath)).text(),/Guild Tester/);
  assert.match(await (await send(raidFlyerPath,memberOptions)).text(),/Join waitlist/);
  const joinedWaitlist = await waitlist(member);
  assert.match(joinedWaitlist.headers.get('location'),/rsvp=waitlisted/);
  assert.equal((await (await send('/api/raids/'+inlineId,memberOptions)).json()).mine.status,'Waitlist');
  assert.match(await (await send(raidFlyerPath,memberOptions)).text(),/You’re on the raid waitlist/);
  assert.doesNotMatch(await (await send(groupsPath)).text(),/Guild Tester/);
  const waitlistOverview = await (await send(raidFlyerPath)).text();
  rolePlayer(waitlistOverview, 'Healer', 'Guild Tester', 'Waitlist');
  rosterTotal(waitlistOverview, 'Waitlist', 1);
  assert.match(waitlistOverview,/<progress aria-label="Healer filled" value="0" max="2">/);
  assert.equal((await post('/api/raids/'+inlineId,{action:'review',member:'31',status:'Going'})).status,200);
  rolePlayer(await (await send(raidFlyerPath)).text(), 'Healer', 'Guild Tester', 'Approved');
  assert.doesNotMatch(await (await send(groupsPath)).text(),/Guild Tester/);
  assert.equal((await post('/api/raids/'+inlineId,{action:'state',state:'Locked'})).status,200);
  const lockedFlyer = await (await send(raidFlyerPath)).text();
  assert.match(lockedFlyer,/Sign-ups are closed/);
  assert.equal((await suggestFlyer('as')).status,404);
  rosterTotal(lockedFlyer, 'Approved', 2);
  assert.match(lockedFlyer,/<progress aria-label="Ranged filled" value="1" max="3">/);
  assert.match(lockedFlyer,/<progress aria-label="Healer filled" value="1" max="2">/);
  assert.match(lockedFlyer,/<strong>Astra Mortis<\/strong><small>Arcane · Mage<\/small>/);
  assert.ok(!lockedFlyer.includes(guestRaidList.roster[0].member));
  assert.equal((await flyerSignup(raidFlyerPath)).status,409);
  assert.equal((await post('/api/raids/'+inlineId,{action:'state',state:'Open'})).status,200);
  const raidEdit = {action:'edit',id:inlineId,type:'Raid',title:'Updated raid night',
    startsAt:raidDraft.startsAt,endsAt:null,description:'Meet at the portal'};
  assert.equal((await post(eventsPath,raidEdit,member)).status,404);
  assert.equal((await post(eventsPath,raidEdit)).status,200);
  assert.match(await (await send(raidFlyerPath)).text(),/Updated raid night/);
  const savedEventSettings = JSON.parse(db.prepare('SELECT settings FROM raids WHERE id=?').get(inlineId).settings);
  assert.deepEqual(savedEventSettings.team,{id:teamId,name:'Team A',region:'us',ruleset:2});
  assert.equal(savedEventSettings.endsAt,null);
  const weeklyDates = [raidDraft.startsAt,new Date(Date.parse(raidDraft.startsAt)+7*86400000).toISOString()];
  const weeklyTeamRaid = await post('/api/raids',{...raidDraft,teamId,fromEvents:true,title:'Weekly team raid',dates:weeklyDates},member);
  assert.equal(weeklyTeamRaid.status,201,'guild members can select a shared team without modifying its roster');
  const weeklyRows = db.prepare('SELECT settings FROM raids WHERE title=?').all('Weekly team raid');
  assert.equal(weeklyRows.length,2);
  assert.ok(weeklyRows.every(row=>JSON.parse(row.settings).team.id===teamId),'each repeated occurrence retains the team');
  const teamEventsPath = '/api/raid-teams?team='+teamId+'&section=events';
  const {events:teamEvents} = await (await send(teamEventsPath,memberOptions)).json();
  assert.equal(teamEvents.length,3);
  assert.ok(teamEvents.some(event=>event.id===inlineId&&event.flyer_id===eventsRaid.flyer_id&&event.organizer===0));
  const {events:organizedTeamEvents} = await (await send(teamEventsPath,options)).json();
  assert.equal(organizedTeamEvents.find(event=>event.id===inlineId).organizer,1);
  assert.ok(!teamEvents.some(event=>event.id===id),'unassigned raids stay off the team schedule');
  assert.equal((await post('/api/raids',{...raidDraft,fromEvents:true,endsAt:raidDraft.startsAt})).status,400);

  const nextWeek = new Date(Date.parse(raidDraft.startsAt)+7*86400000).toISOString();
  const dungeon = {type:'Dungeon',title:'Deadmines run',description:'Meet at the entrance <bring snacks>',startsAt:raidDraft.startsAt,
    endsAt,dates:[raidDraft.startsAt,nextWeek]};
  assert.equal((await post(eventsPath,{...dungeon,type:'Unknown'})).status,400);
  assert.equal((await post(eventsPath,{...dungeon,dates:[dungeon.startsAt,endsAt]})).status,400);
  const createdDungeon = await post(eventsPath,dungeon);
  assert.equal(createdDungeon.status,201);
  const {id:dungeonId,count} = await createdDungeon.json();
  assert.equal(count,2);
  const dungeonListing = (await listEvents(memberOptions)).find(event => event.id === dungeonId);
  assert.match(dungeonListing.flyer_id,/^[0-9a-f]{32}$/);
  const flyerPath = '/event/'+dungeonListing.flyer_id;
  const publicDungeon = await send(flyerPath);
  assert.equal(publicDungeon.status,200);
  assert.match(publicDungeon.headers.get('x-robots-tag'),/noindex/);
  const dungeonFlyer = await publicDungeon.text();
  assert.match(dungeonFlyer,/<h1 id="event-title">Deadmines run<\/h1>/);
  assert.match(dungeonFlyer,/<p class="eyebrow">Dungeon<\/p>/);
  assert.match(dungeonFlyer,/class="public-event-schedule"/);
  assert.match(dungeonFlyer,/Hosted by Raider/);
  assert.match(dungeonFlyer,/Meet at the entrance &lt;bring snacks&gt;/);
  assert.ok(dungeonFlyer.includes('datetime="'+dungeon.startsAt+'"'));
  assert.ok(dungeonFlyer.includes('datetime="'+endsAt+'"'));
  const flyerHead = await send(flyerPath,{method:'HEAD'});
  assert.equal(flyerHead.status,200);
  assert.equal(await flyerHead.text(),'');
  for (const type of ['Leveling','Other']) {
    assert.equal((await post(eventsPath,{type,title:type,startsAt:dungeon.startsAt})).status,201);
  }
  const savedDungeons = (await listEvents(memberOptions)).filter(event => event.type === 'Dungeon');
  assert.ok(savedDungeons.every(event => event.created_by === 'Raider'));
  assert.deepEqual(savedDungeons.map(event => event.starts_at).sort(),[dungeon.startsAt,nextWeek]);
  assert.equal(savedDungeons.find(event => event.id === dungeonId).description,dungeon.description);
  const signup = joined => post(eventsPath,{action:'signup',id:dungeonId,joined},member);
  for (const joined of [true,true,false]) {
    assert.deepEqual(await (await signup(joined)).json(),{signups:Number(joined),joined});
  }
  assert.equal((await listEvents(memberOptions)).find(event => event.id === dungeonId).signups,0);
  assert.equal((await listEvents(memberOptions)).find(event => event.id === dungeonId).organizer,0);
  assert.equal((await listEvents(options)).find(event => event.id === dungeonId).organizer,1);
  assert.equal((await post(eventsPath,{action:'delete',id:dungeonId},member)).status,404);
  assert.equal((await signup(true)).status,200);
  const dungeonEdit = {action:'edit',id:dungeonId,type:'Other',title:'Guild meetup',
    description:'New meeting point',startsAt:dungeon.startsAt,endsAt};
  assert.equal((await post(eventsPath,dungeonEdit,member)).status,404);
  assert.equal((await post(eventsPath,{...dungeonEdit,endsAt:dungeon.startsAt})).status,400);
  assert.equal((await post(eventsPath,dungeonEdit)).status,200);
  const updatedDungeon = (await listEvents(memberOptions)).find(event => event.id === dungeonId);
  assert.equal(updatedDungeon.title,'Guild meetup');
  assert.equal(updatedDungeon.type,'Other');
  assert.equal(updatedDungeon.signups,1);
  assert.equal(updatedDungeon.flyer_id,dungeonListing.flyer_id);
  assert.match(await (await send(flyerPath)).text(),/New meeting point/);
  const legacyGoing = metric(await (await send(flyerPath)).text(), 'Going');
  assert.match(legacyGoing,/Guild Tester/);
  assert.doesNotMatch(legacyGoing,/without a character/);
  const quickMeeting = character => post(eventsPath,{action:'signup',id:dungeonId,joined:true,character},member);
  assert.equal((await quickMeeting('Astra Mortis')).status,400);
  assert.deepEqual(await (await quickMeeting('guild tester')).json(),{signups:1,joined:true,my_status:'Going'});
  assert.equal(db.prepare('SELECT character FROM guild_event_signups WHERE event_id = ?').get(dungeonId).character,'Guild Tester');
  assert.match(metric(await (await send(flyerPath)).text(), 'Going'),/Guild Tester/);
  const meetingForm = await searchFlyer(flyerPath,'Astra Mortis');
  assert.match(meetingForm,/name="status"/);
  for (const status of ['Going','Late','Tentative','Absent']) assert.ok(meetingForm.includes(`<option>${status}</option>`));
  assert.doesNotMatch(meetingForm,/name="(?:spec|role)"/);
  assert.match(meetingForm,/aria-label="Attendance"/);
  assert.doesNotMatch(dungeonFlyer,/aria-label="Attendance"/);
  const meetingSignup = (character,status,cookie='') => send(flyerPath,{
    method:'POST',headers:{Origin:origin,Cookie:cookie},body:new URLSearchParams({character,status}),
  });
  assert.equal((await meetingSignup('astra-mortis','Unknown')).status,400);
  const guestDungeon = await meetingSignup('astra-mortis','Late');
  assert.equal(guestDungeon.status,303);
  assert.match(guestDungeon.headers.get('location'),/rsvp=saved/);
  assert.equal((await meetingSignup('astra-mortis','Going')).status,409);
  assert.equal((await meetingSignup('guild-tester','Tentative',member)).status,303);
  assert.equal((await meetingSignup('guild-tester','Absent',member)).status,303);
  assert.equal((await listEvents(memberOptions)).find(event=>event.id===dungeonId).my_status,'Absent');
  assert.match(await (await send(flyerPath,memberOptions)).text(),/Your RSVP is Absent/);
  const organizerDungeon = (await listEvents(options)).find(event=>event.id===dungeonId);
  assert.equal(organizerDungeon.signups,2);
  assert.deepEqual(organizerDungeon.flyer_signups.sort((a,b)=>a.character.localeCompare(b.character)),
    [{character:'Astra Mortis',status:'Late'},{character:'Guild Tester',status:'Absent'}]);
  assert.equal((await listEvents(memberOptions)).find(event=>event.id===dungeonId).flyer_signups,undefined);
  const attendanceFlyer = await (await send(flyerPath)).text();
  assert.match(metric(attendanceFlyer, 'Late'),/class="public-event-metric-count">1<\/strong>[\s\S]*?Astra Mortis/);
  assert.match(metric(attendanceFlyer, 'Absent'),/class="public-event-metric-count">1<\/strong>[\s\S]*?Guild Tester/);
  for (const status of ['Going','Tentative']) {
    assert.match(metric(attendanceFlyer, status),/class="public-event-metric-count">0<\/strong>/);
  }
  assert.doesNotMatch(attendanceFlyer,/flyer:astra-mortis/);
  assert.equal((await post(eventsPath,{action:'delete',id:dungeonId})).status,200);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM guild_event_signups WHERE event_id = ?').get(dungeonId).count,0);
  assert.ok(!(await listEvents(options)).some(event => event.id === dungeonId));
  assert.equal((await send(flyerPath)).status,404);
  assert.ok((await listEvents(options)).some(event => event.type === 'Dungeon' && event.starts_at === nextWeek));

  assert.equal((await post('/api/raids/'+inlineId,{action:'state',state:'Cancelled'})).status,200);
  assert.equal((await send(raidFlyerPath)).status,404);
  assert.equal((await send(groupsFragment)).status,404);
  assert.ok(!(await (await send(teamEventsPath,options)).json()).events.some(event=>event.id===inlineId));
  assert.equal((await send('/api/raid-characters?guild=1')).status,401);
  assert.equal((await post('/api/raid-characters',{name:'Guild Tester',className:'Priest',spec:'Holy',role:'Healer'},member)).status,200);
  const directory = await (await send('/api/raid-characters?guild=1',options)).json();
  assert.equal(directory.characters.length,3,'guild roster includes unlinked characters');
  assert.ok(directory.characters.some(character=>character.name==='Unlinked Hunter'&&character.level===1));
  const ownCharacters = await (await send('/api/raid-characters',options)).json();
  assert.deepEqual(ownCharacters.signupCharacters,[]);
  const raid = '/api/raids/' + id;
  const plannedRaid = await (await send(raid, options)).json();
  assert.deepEqual(plannedRaid.event.settings.groupPlan, groupPlan);
  assert.deepEqual(plannedRaid.roster, []);
  const publicPath = '/raid/' + id;
  const reservesPath = publicPath + '?view=reserves';
  const flyerInvite = '/event/' + plannedRaid.event.flyer_id;
  for (const request of [undefined,options,{method:'HEAD'}]) {
    const redirect = await send(publicPath,request);
    assert.equal(redirect.status,302);
    assert.equal(redirect.headers.get('location'),flyerInvite);
  }
  assert.match(await (await send(flyerInvite)).text(),/Raid views/);
  const inviteUrlSource = page.slice(page.indexOf('function raidInviteUrl('),page.indexOf('async function copyRaidInvite('));
  const inviteUrl = new Function('location',inviteUrlSource+'return raidInviteUrl;')({origin});
  assert.equal(inviteUrl(plannedRaid.event),origin+flyerInvite);
  assert.equal((await signIn(publicPath)).headers.get('location'),publicPath);
  for (const path of [reservesPath,'/?tool=raid&raid='+id]) {
    const memberPage = await (await send(path,options)).text();
    assert.match(memberPage,/Confirmed Roster/);
    assert.match(memberPage,/view=detail&amp;raid=/);
    assert.match(memberPage,/>Guild Hall</);
    assert.match(memberPage,/Chronicle.*Tools/);
    assert.doesNotMatch(memberPage,/Sign in with Discord|Save RSVP/);
  }
  assert.match(await (await send('/?tool=raid&view=detail&raid='+id,options)).text(),/Invite link/);
  assert.equal((await send(raid)).status,401);
  assert.equal((await post(raid,{action:'delete'},'')).status,401);
  assert.equal((await post(raid, { action: 'signup', character: 'Astra Mortis', className: 'Mage', role: 'Ranged DPS', status: 'Going' }, member)).status, 200);
  const review = { action:'readiness', member:'31', character:'Astra Mortis', className:'Mage', checks:{ access:'Blocked', gear:'Ready', enchants:'Not applicable', supplies:'Unreviewed' }, note:'Needs access' };
  assert.equal((await post(raid, review, member)).status, 403);
  assert.equal((await post(raid, {...review, character:'Former character'})).status, 409);
  assert.equal((await post(raid, {...review, className:'Warrior'})).status, 409);
  assert.equal((await post(raid, review)).status, 200);
  const reviewed = (await (await send(raid, {headers:{Cookie:member}})).json()).roster[0];
  assert.equal(reviewed.readiness.access, 'Blocked');
  assert.equal(reviewed.readiness_note, 'Needs access');
  assert.equal(reviewed.member, undefined);
  const profileReadiness = '/api/raid-characters?readiness=1&character=Astra+Mortis&class=Mage';
  assert.equal((await send(profileReadiness)).status,401);
  const profileReview = await (await send(profileReadiness,options)).json();
  assert.deepEqual(profileReview.readiness,review.checks);
  assert.equal(profileReview.readiness_note,review.note);
  assert.ok(profileReview.editable.raid_id);
  assert.equal((await (await send(profileReadiness+'&region=eu',options)).json()).reviewed_at,null);
  const otherRaidId = (await (await post('/api/raids', raidDraft)).json()).id;
  const otherRaid = '/api/raids/' + otherRaidId;
  const addSignup = db.prepare(`INSERT INTO raid_signups (raid_id, member, character, class_name, role, status)
    VALUES (?, ?, ?, 'Mage', 'Ranged DPS', 'Going')`);
  addSignup.run(otherRaidId, 'flyer:astra-mortis', 'astra mortis');
  addSignup.run(otherRaidId, '31', 'Another Mage');
  const otherRoster = (await (await send(otherRaid, options)).json()).roster;
  const sameCharacter = otherRoster.find(row => row.member === 'flyer:astra-mortis');
  assert.deepEqual(sameCharacter.readiness, review.checks);
  assert.equal(sameCharacter.readiness_note, review.note);
  assert.equal(sameCharacter.reviewed_at, reviewed.reviewed_at);
  assert.deepEqual(otherRoster.find(row => row.member === '31').readiness, {});
  const guestReview = {...review, member:sameCharacter.member, character:sameCharacter.character, note:'Checked from the other raid'};
  assert.equal((await post(otherRaid, guestReview)).status, 200);
  assert.equal((await (await send(raid, options)).json()).roster[0].readiness_note, guestReview.note);
  assert.equal((await post(raid, review)).status, 200);
  assert.equal((await post(otherRaid, {action:'delete'})).status, 200);
  const detail = await (await send(raid, options)).json();
  assert.equal(detail.roster[0].status, 'Pending');
  const pendingPublic = await send(reservesPath);
  assert.equal(pendingPublic.status,200);
  assert.match(pendingPublic.headers.get('x-robots-tag'),/noindex/);
  const pendingPage = await pendingPublic.text();
  assert.match(pendingPage,/No players have been confirmed/);
  assert.match(pendingPage,/Chronicle.*Tools/);
  assert.doesNotMatch(pendingPage,/>Guild Hall</);
  assert.doesNotMatch(pendingPage,/Astra Mortis/);
  assert.match(pendingPage,new RegExp('next='+encodeURIComponent(publicPath)));
  assert.equal((await post(raid, { action: 'review', member: '31', status: 'Going' }, member)).status, 403);
  assert.equal((await post(raid, { action: 'review', member: '31', status: 'Going' })).status, 200);
  const armory = await (await send('/api/armory?name=Astra+Mortis',{headers:{Cookie:member}})).json();
  assert.deepEqual(armory.character.talents,[{active:true,trees:[{name:'Arcane',points:2,talents:[
    {id:105815,name:'Wand Specialization',rank:2,description:'Wand damage increased.'},
  ]}]}]);
  assert.equal(armory.character.gear[0].enchants[0],'Intellect');
  assert.equal(armory.character.gear[0].id,123);
  assert.equal(armory.character.gear[0].slotType,'MAIN_HAND');
  assert.deepEqual(armory.character.attributes[0],['Primary stats',[['Intellect',42]]]);
  assert.equal(armory.character.professions[0].name,'Alchemy');
  assert.match(armory.character.render,/^https:\/\/render\./);
  assert.equal(armory.character.renderStyle,'main-raw');
  assert.equal(armory.character.achievementCount,2);
  const lifetimeResponse=await send('/api/armory?name=Astra+Mortis&section=lifetime',options);
  assert.equal(lifetimeResponse.status,200);
  const lifetimeData=(await lifetimeResponse.json()).lifetime;
  assert.equal(lifetimeData.find(row=>row.id===98).value,830);
  assert.equal(lifetimeData.find(row=>row.name==='Total reputations at Exalted').value,1);

  const link = {action:'link',slug:'astra-mortis',spec:'Frost'};
  assert.equal((await post('/api/armory',{...link,spec:'Protection'},member)).status,400);
  assert.equal((await post('/api/armory',link,member)).status,200);
  const selectorCharacters = await (await send('/api/raid-characters',{headers:{Cookie:member}})).json();
  assert.equal(selectorCharacters.signupCharacters.find(item=>item.name === 'Astra Mortis').armorySlug,'astra-mortis');
  for (let visit = 0; visit < 2; visit++) {
    const {character} = await (await send('/api/armory?name=Astra+Mortis',options)).json();
    assert.equal(character.journey.length,1);
    assert.equal(character.journey[0].level,60);
    assert.equal(character.journey[0].gear[0].slotType,'MAIN_HAND');
    assert.deepEqual(character.journey[0].professions,[{name:'Alchemy',skill:100}]);
  }
  const linkedDirectory = await (await send('/api/raid-characters?guild=1',options)).json();
  assert.ok(linkedDirectory.characters.some(character=>character.name === 'Astra Mortis' && character.armorySlug === 'astra-mortis' && character.level === 60));
  assert.ok(linkedDirectory.characters.every(character=>!Object.hasOwn(character,'member')));
  assert.equal((await send('/api/raid-characters?dashboard=1')).status,401);
  const overview = await (await send('/api/raid-characters?dashboard=1',options)).json();
  assert.equal(overview.total,3);assert.equal(overview.linked,1);assert.equal(overview.source,'blizzard');
  assert.ok(overview.classes.some(([name,count])=>name==='Hunter'&&count===1));
  assert.ok(overview.roles.some(([name,count])=>name==='Not set'&&count===2));
  const professionOverview=await (await send('/api/raid-characters?dashboard=1&professions=1',options)).json();
  assert.equal(professionOverview.reviewed,1);
  assert.equal(professionOverview.professions.find(([name])=>name==='Alchemy')[1],1);
  const linked = await (await send('/api/armory',{headers:{Cookie:member}})).json();
  assert.equal(linked.characters[0].spec,'Frost');
  assert.equal(linked.characters[0].role,'Ranged DPS');
  assert.equal((await post('/api/armory',link)).status,409);
  const withProfile = await (await send(raid+'?armory=1',{headers:{Cookie:member}})).json();
  assert.equal(withProfile.roster[0].armorySlug,'astra-mortis');
  assert.equal(withProfile.roster[0].spec,'Frost');
  assert.equal(withProfile.roster[0].member,undefined);
  const task = {action:'prep-add',title:'Finish the entry quest',minutes:30,category:'Individual quests & tasks',
    players:['Astra Mortis'],target:'Astra Mortis',check:'access',ready:true};
  assert.equal((await post(raid,task,member)).status,403);
  assert.equal((await post(raid,task)).status,200);
  const planned = await (await send(raid+'?prep=1',options)).json();
  assert.equal(planned.prep[0].target,'Astra Mortis');
  assert.equal((await post(raid,{action:'prep-report',ids:[planned.prep[0].id]})).status,200);
  const reported = await (await send(raid+'?prep=1',options)).json();
  assert.ok(reported.prep[0].reportedAt);
  assert.equal(reported.roster[0].readiness.access,'Blocked');
  for (const path of [reservesPath,'/?tool=raid&raid='+id]) {
    const guest = await send(path);
    assert.equal(guest.status,200);
    const body = await guest.text();
    assert.match(body,/Barrow Deeps/);
    assert.match(body,/data-raid-instance="barrow-deeps"/);
    assert.match(body,/<footer><a href="#top">Back to top ↑<\/a>.*data-cookie-settings/);
    assert.match(body,/Astra Mortis/);
    assert.match(body,/Ranged DPS/);
    assert.match(body,/forever-icon[^>]*title="Mage"/);
    assert.match(body,/forever-icon[^>]*title="Frost"/);
    assert.match(body,/Level 60/);
    assert.match(body,/&lt;Solstice&gt;/);
    assert.doesNotMatch(body,/Needs access|Finish the entry quest|Save RSVP/);
  }
  const picks = {action:'reserve-picks',items:['Staff of the Wild','Ember Ring']};
  assert.equal((await post(raid,picks,member)).status,409);
  const lootTable = {action:'reserve-loot-table',items:[...picks.items,'Copper Helm','Copper Sword','Other Sword','Replacement item']};
  assert.equal((await post(raid,lootTable,member)).status,403);
  assert.equal((await post(raid,lootTable)).status,200);
  assert.equal((await post(raid,{...picks,items:['Not in table']},member)).status,409);
  const lootPage = await (await send(reservesPath)).text();
  assert.match(lootPage,/Automatic raid loot and reserve selection are coming soon/);
  assert.doesNotMatch(lootPage,/name="items"|Request guest reserves/);
  assert.equal((await post(raid,{...picks,guest:'Guest Raider'},member)).status,403);
  assert.equal((await post(raid,{...picks,items:[...picks.items,'Third item']},member)).status,409);
  assert.equal((await post(raid,picks,member)).status,200);
  assert.equal((await post(raid,{action:'reserve-settings',limit:1})).status,409);
  assert.equal((await post(raid,{...picks,guest:'Guest Raider',items:['Copper Helm']})).status,200);
  const guestRequest = (character,items,requestOrigin=origin) => send(publicPath,{
    method:'POST',headers:{Origin:requestOrigin},body:new URLSearchParams([['character',character],...items.split('\n').map(item=>['items',item])]),
  });
  assert.equal((await guestRequest('Public Pug','Copper Sword','https://other.example')).status,403);
  assert.equal((await guestRequest('Public Pug','One\nTwo\nThree')).status,409);
  const guestReceipt = await guestRequest('Public Pug','Copper Sword');
  assert.equal(guestReceipt.status,303);
  assert.match(await (await send(guestReceipt.headers.get('location'))).text(),/Guest request sent/);
  assert.equal((await guestRequest('PUBLIC PUG','Other Sword')).status,409);
  assert.doesNotMatch(await (await send(reservesPath)).text(),/Public Pug/);
  const guestQueue = (await (await send(raid,options)).json()).pendingReserves;
  assert.equal(guestQueue[0].character,'Public Pug');
  assert.deepEqual((await (await send(raid,{headers:{Cookie:member}})).json()).pendingReserves,[]);
  const approve = {action:'reserve-review',key:guestQueue[0].key,approve:true};
  assert.equal((await post(raid,approve,member)).status,403);
  assert.equal((await post(raid,approve)).status,200);
  assert.match(await (await send(reservesPath)).text(),/Public Pug<\/th><td>Copper Sword/);
  assert.equal((await post(raid,{action:'reserve-settings',locked:true},member)).status,403);
  assert.equal((await post(raid,{action:'reserve-settings',locked:true})).status,200);
  assert.equal((await post(raid,{...picks,items:[]},member)).status,409);
  assert.equal((await post(raid,{...picks,member:'31'})).status,409);
  const publicReserves = await (await send(reservesPath)).text();
  assert.match(publicReserves,/Locked · 2 per player/);
  assert.doesNotMatch(publicReserves,/Request guest reserves/);
  assert.equal((await guestRequest('Late Pug','Copper Sword')).status,409);
  assert.match(publicReserves,/Staff of the Wild/);
  assert.match(publicReserves,/Guest Raider/);
  assert.doesNotMatch(publicReserves,/member:31|guest:guest raider/);
  const second = await post('/api/raids',{instance:'hyjal-summit',startsAt:new Date(Date.now()+8*86400000).toISOString(),size:20});
  const secondRaid = '/api/raids/'+(await second.json()).id;
  assert.equal((await post(secondRaid,{action:'signup',character:'Astra Mortis',className:'Mage',role:'Ranged DPS',status:'Going'},member)).status,200);
  assert.equal((await post(secondRaid,{...picks,items:['Staff of the Wild']},member)).status,409);
  assert.equal((await post(secondRaid,{action:'reserve-loot-table',items:['Next week item']})).status,200);
  assert.equal((await post(secondRaid,{...picks,items:['Next week item']},member)).status,200);
  const history = await (await send(raid+'?reserveHistory=member%3A31',options)).json();
  assert.deepEqual(history.history.map(entry=>entry.title),['Hyjal Summit','Barrow Deeps']);
  assert.equal((await send(raid+'?reserveHistory=guest%3Aguest%20raider',{headers:{Cookie:member}})).status,403);
  assert.equal((await post(raid,{action:'reserve-settings',locked:false})).status,200);
  assert.equal((await post(raid,{...picks,items:['Replacement item']},member)).status,200);
  assert.equal((await post(raid,{action:'delete'},member)).status,403);
  assert.equal((await post(raid,{action:'delete'})).status,200);
  assert.equal((await send(raid,options)).status,404);
  assert.equal((await send(publicPath)).status,404);
  assert.equal(db.prepare('SELECT count(*) AS total FROM raid_signups WHERE raid_id = ?').get(id).total,0);
  assert.equal(db.prepare('SELECT count(*) AS total FROM raid_prep WHERE raid_id = ?').get(id).total,0);
  assert.equal(db.prepare('SELECT count(*) AS total FROM raid_reserves WHERE raid_id = ?').get(id).total,0);
  assert.equal((await send('/cms', { headers: { Cookie: member } })).status, 403);
  const article = new URLSearchParams({title:'First & Dawn', summary:'A guild update', body:'<script>unsafe</script>', action:'draft'});
  const save = () => send('/cms', { method:'POST', headers:{ Cookie:cookie, Origin:origin }, body:article });
  assert.equal((await save()).status, 303);
  assert.doesNotMatch(await (await send('/')).text(), /First &amp; Dawn/);
  const articleId = db.prepare('SELECT id FROM articles WHERE title=? AND published_at IS NULL').get('First & Dawn').id;
  const recapCount = db.prepare("SELECT COUNT(*) AS n FROM articles WHERE category='Raid recaps' AND published_at IS NOT NULL").get().n;
  assert.equal((await send('/chronicle/' + articleId)).status, 404);
  article.set('id',articleId);
  article.set('action','publish');
  article.set('category','Raid recaps');
  assert.equal((await save()).status, 303);
  assert.match(await (await send('/')).text(), /First &amp; Dawn/);
  const published = await (await send('/chronicle/' + articleId)).text();
  const topNav = html => html.match(/<header id="top"[\s\S]*?<\/header>/)?.[0];
  assert.match(topNav(published), /id="home-theme"/);
  assert.equal(topNav(published),topNav(await (await send('/')).text()));
  assert.match(published, /Recent Posts/);
  assert.ok(published.includes('Raid Recaps</span><span>'+(recapCount+1)+'</span>'));
  assert.match(await (await send('/?category=Raid%20recaps')).text(), /First &amp; Dawn/);
  assert.doesNotMatch(await (await send('/?category=Guides')).text(), /First &amp; Dawn/);
  assert.match(published, /Published by <strong>[^<]+<\/strong>/);
  assert.match(published, /class="article-page chronicle-article"/);
  assert.match(published, /&lt;script&gt;unsafe/);
  assert.doesNotMatch(published, /<script>unsafe/);
  article.set('body_format','rich');
  article.set('body','<h2>Raid recap</h2><p><strong>Well done!</strong></p>' +
    '<img src="https://example.com/raid.png?one=1&amp;two=2" alt="Guild &amp; friends">' +
    '<img src="javascript:alert(1)" alt="Bad"><img src="https://example.com/bad.png" alt="Bad" onerror="alert(1)">');
  assert.equal((await save()).status,303);
  const rich = await (await send('/chronicle/' + articleId)).text();
  assert.match(rich,/<h2>Raid recap<\/h2>/);
  assert.match(rich,/<strong>Well done!<\/strong>/);
  assert.match(rich,/<img src="https:\/\/example.com\/raid.png\?one=1&amp;two=2" alt="Guild &amp; friends"/);
  assert.doesNotMatch(rich,/<img[^>]*(?:onerror|javascript:)/);
  const editor = await (await send('/cms?edit=' + articleId,options)).text();
  assert.match(editor,/data-command="image">Add image/);
  assert.match(editor,/<h2>Raid recap<\/h2>/);
  const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWckAAAAASUVORK5CYII=', 'base64'));
  const upload = (editorCookie, bytes = png) => send('/cms/images', {
    method:'POST', headers:{ Cookie:editorCookie, Origin:origin, 'Content-Type':'image/png' }, body:bytes,
  });
  assert.equal((await upload(member)).status,403);
  assert.equal((await upload(cookie,new Uint8Array([1,2,3]))).status,415);
  const largeImage = new Uint8Array(2 * 1024 * 1024);
  largeImage.set(png);
  const uploaded = await upload(cookie,largeImage);
  assert.equal(uploaded.status,201);
  const { path:imagePath } = await uploaded.json();
  assert.equal((await send(imagePath)).status,404);
  assert.equal((await send(imagePath,options)).status,200);
  article.set('body','<p>Screenshot</p><img src="' + imagePath + '" alt="">');
  assert.equal((await save()).status,303);
  const articleWithCover = await (await send('/chronicle/' + articleId)).text();
  assert.ok(articleWithCover.includes('<div class="chronicle-article-cover"><img src="' + imagePath + '"'));
  assert.ok(articleWithCover.indexOf('chronicle-article-cover') < articleWithCover.indexOf('<h1>'));
  assert.ok((await (await send('/')).text()).includes('<div class="dispatch-cover"><img src="' + imagePath + '"'));
  const publicImage = await send(imagePath);
  assert.equal(publicImage.headers.get('Content-Type'),'image/png');
  assert.deepEqual(new Uint8Array(await publicImage.arrayBuffer()),largeImage);
  article.set('action','draft');
  assert.equal((await save()).status,303);
  assert.equal((await send(imagePath)).status,404);
  assert.match(await (await send('/cms?edit=' + articleId,options)).text(), /Delete This Article/);
  const deleteArticle = (editorCookie, requestOrigin = origin) => send('/cms', {
    method:'POST', headers:{ Cookie:editorCookie, Origin:requestOrigin },
    body:new URLSearchParams({id:articleId,action:'delete'}),
  });
  assert.equal((await deleteArticle(member)).status,403);
  assert.equal((await deleteArticle(cookie,'https://other.example')).status,403);
  assert.equal((await deleteArticle(cookie)).status,303);
  assert.equal((await send('/cms?edit=' + articleId,options)).status,404);
  assert.equal((await deleteArticle(cookie)).status,404);
  const quickRaid = '/api/raids/'+(await (await post('/api/raids',{...raidDraft,teamId,review:true})).json()).id;
  const quick = {action:'quick-signup',character:'Guild Tester',joined:true};
  assert.equal((await post(quickRaid,{...quick,character:'Unsaved Player'},member)).status,400);
  assert.deepEqual(await (await post(quickRaid,quick,member)).json(),{my_status:'Pending',signups:0,joined:true});
  const quickId = quickRaid.split('/').at(-1);
  const quickMember = (await (await send(quickRaid,memberOptions)).json()).mine;
  assert.deepEqual([quickMember.character,quickMember.class_name,quickMember.role],['Guild Tester','Priest','Healer']);
  assert.equal((await listEvents(memberOptions)).find(event=>event.id===quickId).my_status,'Pending');
  assert.equal((await (await send(teamEventsPath,memberOptions)).json()).events.find(event=>event.id===quickId).joined,true);
  assert.equal((await post(quickRaid,{action:'review',member:'31',status:'Going'})).status,200);
  assert.deepEqual(await (await post(quickRaid,quick,member)).json(),{my_status:'Going',signups:1,joined:true});
  assert.deepEqual(await (await post(quickRaid,{...quick,joined:false},member)).json(),{my_status:'Declined',signups:0,joined:false});
  assert.equal((await post(quickRaid,{action:'state',state:'Locked'})).status,200);
  assert.equal((await post(quickRaid,quick,member)).status,409);
  assert.equal((await send('/auth/logout',{method:'POST',headers:{Cookie:cookie,Origin:'https://bad.example','Sec-Fetch-Site':'cross-site'}})).status,403);
  assert.equal((await send('/auth/logout',{method:'POST',headers:{Cookie:cookie,Origin:'null','Sec-Fetch-Site':'same-origin'}})).status,303);
  assert.equal((await send('/api/session', options)).status, 401);
  db.close();
});


test('readiness migration preserves the latest review per character', () => {
  const db = new DatabaseSync(':memory:');
  const migrations = new URL('../migrations/', import.meta.url);
  const migration = file => fs.readFileSync(new URL(file, migrations), 'utf8');
  const readinessMigration = '0032_character_readiness.sql';
  for (const file of fs.readdirSync(migrations).sort().filter(file => file < readinessMigration)) db.exec(migration(file));
  db.exec("INSERT INTO raid_teams (id, owner, name, region, ruleset) VALUES ('eu-team', 'owner', 'EU team', 'eu', 1)");
  const addRaid = db.prepare(`INSERT INTO raids (id, owner, title, starts_at, size, notes, settings)
    VALUES (?, 'owner', 'Raid', '2026-12-20', 20, '', ?)`);
  const addReview = db.prepare(`INSERT INTO raid_signups (raid_id, member, character, class_name, role, status, readiness, readiness_note, reviewed_at)
    VALUES (?, ?, ?, 'Mage', 'Ranged DPS', 'Going', ?, ?, ?)`);
  for (const id of ['first', 'second', 'third']) addRaid.run(id, '{}');
  addRaid.run('europe', '{"team":{"id":"eu-team"}}');
  addReview.run('first', 'member', 'Astra Mortis', '{"access":"Blocked"}', 'Earlier review', '2026-12-01T00:00:00.000Z');
  addReview.run('second', 'flyer:astra-mortis', 'astra mortis', '{"access":"Ready"}', 'Latest review', '2026-12-02T00:00:00.000Z');
  addReview.run('third', 'member', 'Astra Mortis', '{}', '', null);
  addReview.run('europe', 'member', 'Astra Mortis', '{"access":"Blocked"}', 'EU review', '2026-12-03T00:00:00.000Z');
  db.exec(migration(readinessMigration));
  const reviews = db.prepare('SELECT region, ruleset, readiness, readiness_note FROM character_readiness ORDER BY region').all();
  assert.deepEqual(reviews.map(row => Object.values(row)), [
    ['eu', 1, '{"access":"Blocked"}', 'EU review'],
    ['us', 2, '{"access":"Ready"}', 'Latest review'],
  ]);
  const {settings} = db.prepare("SELECT settings FROM raids WHERE id = 'europe'").get();
  assert.deepEqual(JSON.parse(settings).team, {id:'eu-team', region:'eu', ruleset:1});
  db.close();
});

test('preparation respects prerequisites, attendance and overlapping players', () => {
  const players = [
    {character:'Tank',role:'Tank'},{character:'Heal',role:'Healer'},
    {character:'A',role:'Ranged DPS'},{character:'B',role:'Melee DPS'},{character:'C',role:'Melee DPS'},
    {character:'Crafter',role:'Healer'},
  ];
  const names = players.map(player=>player.character);
  const tasks = [
    {id:'entry',category:'Group runs',players:names.slice(0,5),ready:true,minutes:45,check:'access'},
    {id:'craft',players:['Crafter'],ready:true,minutes:20},
    {id:'later',after:'entry',players:['A'],ready:true,minutes:15},
    {id:'over',after:'entry',players:['A'],ready:true,minutes:10},
  ];
  const result = schedulePrep(tasks,players,names,60);
  assert.deepEqual(result.assignments.map(task=>[task.id,task.start,task.end]),[['entry',0,45],['craft',0,20],['later',45,60]]);
  assert.equal(result.remaining[0].task.id,'over');
  assert.deepEqual(schedulePrep(tasks,players,names.slice(1),60).assignments.map(task=>task.id),['craft']);
});
