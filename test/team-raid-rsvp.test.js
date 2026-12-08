import test from 'node:test';
import assert from 'node:assert/strict';
import {openSqlite} from '../src/sqlite.js';
import {addTeamSignups,changeTeamRsvp,updateRaidRoles,raidTeamChoices} from '../src/team-raid-rsvp.js';

test('organizer bulk RSVPs use the event team and preserve previous responses and groups',async t=>{
  const db=openSqlite(':memory:');
  t.after(()=>db.close());
  const run=(sql,...values)=>db.prepare(sql).bind(...values).run();
  for(const team of ['A','B'])run("INSERT INTO raid_teams(id,owner,name) VALUES(?,'owner',?)",team,team);
  const raid={id:'raid',owner:'owner',state:'Open',starts_at:'2099-01-01',settings:JSON.stringify({team:{id:'A',region:'us'}})};
  run("INSERT INTO raids(id,owner,title,starts_at,size,notes,settings) VALUES(?,'owner','Raid',?,20,'',?)",raid.id,raid.starts_at,raid.settings);
  for(const [team,key,name] of [['A','mage','Astra Mortis'],['A','alt','Astra Alt'],['A','guest','Guest Mage'],['A','declined','Busy Mage'],['B','other','Other Mage']]){
    run("INSERT INTO raid_team_members(team_id,character_key,name,slug,class_name,spec,role) VALUES(?,?,?,?,'Mage','Frost','Ranged DPS')",team,key,name,name.toLowerCase().replace(' ','-'));
  }
  for(const [name,slug] of [['Astra Mortis','astra-mortis'],['Astra Alt','astra-alt']])run("INSERT INTO armory_links(slug,member,name,class_name,role) VALUES(?,'discord',?,'Mage','Ranged DPS')",slug,name);
  run("INSERT INTO raid_signups(raid_id,member,character,class_name,role,status) VALUES('raid','other-account','Busy Mage','Mage','Ranged DPS','Declined')");
  const reply=(body,status=200)=>({body,status});
  const add=(keys,user='owner')=>addTeamSignups(db,raid,user,keys,reply);
  assert.equal((await add(['mage'],'visitor')).status,403);
  assert.equal((await raidTeamChoices(db,'raid')).find(row=>row.key==='declined').status,'Declined');
  assert.deepEqual((await add(['mage','alt','guest','declined','other'])).body,{added:2,skipped:3});
  run("UPDATE raid_signups SET group_no=1 WHERE member='discord'");
  assert.equal((await add(['mage','guest'])).body.added,0);
  const rows=(await db.prepare('SELECT * FROM raid_signups WHERE raid_id=?').bind('raid').all()).results;
  const mage=rows.find(row=>row.member==='discord');
  assert.deepEqual([mage.group_no,mage.status,mage.flyer_spec,mage.role],[1,'Going','Frost','Ranged DPS']);
  assert.ok(rows.some(row=>row.member==='flyer:guest-mage'&&row.status==='Going'&&row.group_no===null));
  assert.ok(rows.some(row=>row.status==='Declined'));
  assert.equal(rows.length,3);
  const change=(action,key,previous,user='owner')=>changeTeamRsvp(db,raid,user,{action,key,previous},reply);
  assert.equal((await change('remove-team-rsvp','mage','Going','visitor')).status,403);
  assert.equal((await change('remove-team-rsvp','alt','Going')).status,409);
  assert.equal((await change('remove-team-rsvp','mage','Waitlist')).status,409);
  assert.equal((await change('remove-team-rsvp','mage','Going')).status,200);
  assert.equal((await change('set-team-rsvp','mage',null)).body.added,1);
  assert.equal((await change('set-team-rsvp','declined','Declined')).status,200);
  assert.equal((await raidTeamChoices(db,'raid')).find(c=>c.key==='alt').otherCharacter,'Astra Mortis');

  run("UPDATE raid_team_members SET role='Tank',spec='Protection' WHERE character_key='guest'");
  assert.equal((await updateRaidRoles(db,raid,'visitor',reply)).status,403);
  assert.equal((await updateRaidRoles(db,raid,'owner',reply)).body.updated,1);
  const guest=await db.prepare("SELECT role,flyer_spec,status FROM raid_signups WHERE character='Guest Mage'").bind().first();
  assert.deepEqual({...guest},{role:'Tank',flyer_spec:'Protection',status:'Going'});
  assert.equal((await updateRaidRoles(db,raid,'owner',reply)).body.updated,0);
});
