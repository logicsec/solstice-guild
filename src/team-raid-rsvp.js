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
      (SELECT s.status FROM raid_signups s WHERE s.raid_id=?1 AND
        (s.member=c.member OR s.character=c.name COLLATE NOCASE) LIMIT 1) AS status
    FROM candidates c ORDER BY c.is_main DESC,c.name COLLATE NOCASE`).bind(id).all();
  return results;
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

export function renderTeamRsvps(panel,event,choices){
  const heading=raidElement('h3',event.settings?.team?.name||'Raid Team');
  const feedback=raidElement('p');
  feedback.setAttribute('role','status');
  feedback.id='teamRsvpFeedback';
  panel.replaceChildren(heading,feedback);
  if(!choices.length){feedback.textContent=event.settings?.team?.id?'This team roster is empty.':'This raid has no linked team.';return;}
  const controls=raidElement('div',null,'raid-actions');
  const start=raidElement('button','Add from team roster','raid-primary');
  const mains=raidElement('button','Select all mains');
  const submit=raidElement('button','Add as Going','raid-primary');
  const cancel=raidElement('button','Cancel');
  const boxes=[];
  let selecting=false;
  function redraw(){
    const count=boxes.filter(box=>box.input.checked).length;
    start.hidden=selecting;
    for(const item of [mains,submit,cancel])item.hidden=!selecting;
    submit.disabled=!count;
    submit.textContent='Add as Going'+(count?' ('+count+')':'');
    for(const {input} of boxes)input.hidden=!selecting;
  }
  start.disabled=event.state!=='Open'||Date.parse(event.starts_at)<=Date.now()||choices.every(c=>c.status);
  start.onclick=()=>{selecting=true;redraw();};
  mains.onclick=()=>{for(const {input,character} of boxes)if(character.is_main&&!input.disabled)input.checked=true;redraw();};
  cancel.onclick=()=>{for(const {input} of boxes)input.checked=false;selecting=false;redraw();};
  submit.onclick=async()=>{
    const characters=boxes.filter(box=>box.input.checked).map(box=>box.character.key);
    if(!characters.length)return;
    panel.inert=true;
    try{
      const {added,skipped}=await raidRequest('/'+event.id,{action:'add-team-signups',characters});
      if(activeRaid!==event.id||raidView!=='detail')return;
      await openRaidView('detail',event.id,false);
      const message=byId('teamRsvpFeedback');
      if(activeRaid===event.id&&message)message.textContent=added+' added as Going.'+(skipped?' '+skipped+' skipped because the roster or RSVP changed.':'');
    }catch(error){feedback.textContent=error.message;}
    finally{panel.inert=false;}
  };
  controls.append(start,mains,submit,cancel);panel.append(controls);
  const list=raidElement('div',null,'team-rsvp-list');panel.append(list);
  for(const character of choices){
    const row=raidElement('label',null,'team-rsvp-row');
    const input=raidElement('input');input.type='checkbox';input.disabled=Boolean(character.status);
    input.setAttribute('aria-label','Select '+character.name);input.onchange=redraw;
    boxes.push({input,character});row.append(input,guildIcon('class',character.class_name),raidElement('strong',character.name),raidElement('small',[character.is_main?'Main':'Alt',character.spec||'Spec not set',character.role||'Role not set'].join(' · ')),raidElement('span',character.status||'No RSVP'));
    list.append(row);
  }
  redraw();
}
