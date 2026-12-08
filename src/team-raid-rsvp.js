// Read the team and its region from this event on every write. A roster edit or
// an RSVP submitted after the picker opened takes precedence over the selection.
const candidates = `WITH candidates AS (
  SELECT m.character_key AS key,m.name,m.class_name,m.spec,m.role,m.is_main,
    COALESCE(a.member,'flyer:'||COALESCE(NULLIF(m.slug,''),lower(replace(trim(m.name),' ','-')))) AS member
  FROM raids r JOIN raid_team_members m ON m.team_id=json_extract(r.settings,'$.team.id')
  LEFT JOIN armory_links a ON COALESCE(json_extract(r.settings,'$.team.region'),'us')='us'
    AND a.slug=COALESCE(NULLIF(m.slug,''),lower(replace(trim(m.name),' ','-'))) AND a.class_name=m.class_name
  WHERE r.id=?1
)`;

export async function raidTeamChoices(db,id){
  const {results}=await db.prepare(candidates+`
    SELECT c.key,c.name,c.class_name,c.spec,c.role,c.is_main,
      (SELECT s.status FROM raid_signups s WHERE s.raid_id=?1 AND s.character=c.name COLLATE NOCASE LIMIT 1) AS status,
      (SELECT s.character FROM raid_signups s WHERE s.raid_id=?1 AND s.member=c.member AND s.character<>c.name COLLATE NOCASE LIMIT 1) AS otherCharacter
    FROM candidates c ORDER BY c.is_main DESC,c.name COLLATE NOCASE`).bind(id).all();
  return results;
}

export async function updateRaidRoles(db,raid,user,reply){
  if(raid.owner!==user)return reply({error:'Only the raid organizer can update roles.'},403);
  if(!JSON.parse(raid.settings||'{}').team?.id)return reply({error:'This raid has no linked team.'},400);
  const result=await db.prepare(`WITH roster AS (
    SELECT m.name COLLATE NOCASE AS name,m.class_name,m.role,NULLIF(m.spec,'') AS spec
    FROM raids r JOIN raid_team_members m ON m.team_id=json_extract(r.settings,'$.team.id')
    WHERE r.id=?1 AND r.owner=?2
    GROUP BY m.name COLLATE NOCASE,m.class_name HAVING COUNT(*)=1
  )
  UPDATE raid_signups AS s SET role=r.role, flyer_spec=COALESCE(r.spec,s.flyer_spec)
  FROM roster r WHERE s.raid_id=?1 AND s.character=r.name COLLATE NOCASE AND s.class_name=r.class_name
    AND r.role IN ('Tank','Healer','Melee DPS','Ranged DPS')
    AND (s.role IS NOT r.role OR (r.spec IS NOT NULL AND s.flyer_spec IS NOT r.spec))`).bind(raid.id,user).run();
  return reply({updated:result.meta.changes});
}

export async function addTeamSignups(db,raid,user,keys,reply){
  if(raid.owner!==user)return reply({error:'Only the raid organizer can add team members.'},403);
  if(!JSON.parse(raid.settings||'{}').team?.id)return reply({error:'This raid has no linked team.'},400);
  if(raid.state!=='Open'||raid.starts_at<=new Date().toISOString())return reply({error:'Sign-ups are closed.'},409);
  if(!Array.isArray(keys)||!keys.length||keys.length>150||keys.some(key=>typeof key!=='string'||!key||key.length>250))return reply({error:'Select characters from the raid team.'},400);
  const selected=[...new Set(keys)];
  const result=await db.batch(selected.map(key=>db.prepare(candidates+`
    INSERT INTO raid_signups(raid_id,member,character,class_name,role,flyer_spec,status)
    SELECT ?1,c.member,c.name,c.class_name,c.role,NULLIF(c.spec,''),'Going' FROM candidates c
    WHERE c.key=?2 AND EXISTS(SELECT 1 FROM raids WHERE id=?1 AND owner=?3 AND state='Open' AND starts_at>?4)
      AND NOT EXISTS(SELECT 1 FROM raid_signups s WHERE s.raid_id=?1 AND (s.member=c.member OR s.character=c.name COLLATE NOCASE))
    ON CONFLICT(raid_id,member) DO NOTHING`).bind(raid.id,key,user,new Date().toISOString())));
  const added=result.reduce((sum,row)=>sum+row.meta.changes,0);
  return reply({added,skipped:selected.length-added});
}

export async function changeTeamRsvp(db,raid,user,input,reply){
  if(raid.owner!==user)return reply({error:'Only the raid organizer can change team RSVPs.'},403);
  if(typeof input.key!=='string'||!input.key||input.key.length>250)return reply({error:'Select a team character.'},400);
  const guard="EXISTS(SELECT 1 FROM raids WHERE id=?1 AND owner=?3 AND state='Open' AND starts_at>?4)";
  const args=[raid.id,input.key,user,new Date().toISOString()];
  const target="character=(SELECT name FROM candidates WHERE key=?2) COLLATE NOCASE";
  let result;
  if(input.action==='remove-team-rsvp'){
    if(!['Going','Pending','Tentative','Waitlist','Bench'].includes(input.previous))return reply({error:'Invalid previous RSVP.'},400);
    result=await db.prepare(candidates+' DELETE FROM raid_signups WHERE raid_id=?1 AND '+target+' AND '+guard+' AND status=?5').bind(...args,input.previous).run();
  }else if(input.previous==='Declined'){
    result=await db.prepare(candidates+` UPDATE raid_signups SET status='Going',group_no=NULL,assignment='',
      role=(SELECT role FROM candidates WHERE key=?2),flyer_spec=(SELECT NULLIF(spec,'') FROM candidates WHERE key=?2)
      WHERE raid_id=?1 AND `+target+' AND '+guard+" AND status='Declined'").bind(...args).run();
  }else{
    return addTeamSignups(db,raid,user,[input.key],reply);
  }
  if(!result.meta.changes)return reply({error:'The roster or RSVP changed, or sign-ups closed. Refresh the raid to try again.'},409);
  return reply({ok:true});
}

export function renderTeamRsvps(panel,event,choices){
  const previousSearch=panel.dataset.raidId===event.id ? panel.querySelector('input[type=search]')?.value : '';
  panel.dataset.raidId=event.id;
  const feedback=raidElement('p');
  feedback.setAttribute('role','status');
  feedback.id='teamRsvpFeedback';
  panel.replaceChildren(raidElement('h3',event.settings?.team?.name||'Raid Team'),feedback);
  if(!choices.length){feedback.textContent=event.settings?.team?.id?'This team roster is empty.':'This raid has no linked team.';return;}
  const list=raidElement('div',null,'team-rsvp-list');
  const search=raidElement('input');
  search.type='search';
  search.placeholder='Search by name, class, spec, or role';
  search.setAttribute('aria-label',search.placeholder);
  search.value=previousSearch||'';
  const empty=raidElement('p','No matching team members.');
  empty.hidden=true;
  panel.append(search,list,empty);
  for(const character of choices){
    const row=raidElement('div',null,'team-member-row');
    row.dataset.search=[character.name,character.class_name,character.spec,character.role].filter(Boolean).join(' ').toLowerCase();
    const identity=raidElement('span',null,'team-character-identity');
    identity.dataset.wowClass=character.class_name;
    identity.append(guildIcon('class',character.class_name));
    if(character.spec)identity.append(guildIcon('spec',character.spec,'',character.class_name));
    identity.append(raidElement('strong',character.name));
    const fields=raidElement('div',null,'team-member-fields');
    const badge=raidElement('small',character.is_main?'★ Main':'Alt','team-rsvp-main');
    fields.append(badge);
    const signed=Boolean(character.status&&character.status!=='Declined');
    const blocked=!character.status&&Boolean(character.otherCharacter);
    if((character.status&&character.status!=='Going')||blocked)fields.append(raidElement('small',character.status||'RSVP on '+character.otherCharacter));
    const label=signed?'Remove RSVP':'RSVP';
    const action=raidElement('button',label,signed?'raid-control-danger':'raid-primary');
    action.type='button';
    action.setAttribute('aria-label',label+' for '+character.name);
    action.disabled=blocked||event.state!=='Open'||Date.parse(event.starts_at)<=Date.now();
    action.onclick=async()=>{
      panel.inert=true;
      const scroll=list.scrollTop;
      try{
        const result=await raidRequest('/'+event.id,{action:signed?'remove-team-rsvp':'set-team-rsvp',key:character.key,previous:character.status});
        if(activeRaid!==event.id||raidView!=='detail')return;
        await openRaidView('detail',event.id,false);
        if(activeRaid!==event.id||raidView!=='detail')return;
        const message=byId('teamRsvpFeedback');
        if(message)message.textContent=result.skipped?'Already signed up or no longer on this team.':character.name+(signed?' removed from this raid.':' added as Going.');
        const refreshed=panel.querySelector('.team-rsvp-list');
        if(refreshed)refreshed.scrollTop=scroll;
      }catch(error){feedback.textContent=error.message;}
      finally{panel.inert=false;}
    };
    fields.append(action);row.append(identity,fields);list.append(row);
  }
  function filterRows(){
    const query=search.value.trim().toLowerCase();
    let count=0;
    for(const row of list.children){
      const matches=row.dataset.search.includes(query);
      row.style.display=matches?'':'none';
      if(matches)count++;
    }
    empty.hidden=count>0;
  }
  search.oninput=filterRows;
  filterRows();
}
