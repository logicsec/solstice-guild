import { armorySpecs } from './armory.js';
import { sameOriginWrite } from './auth.js';

export function canRecruit(env,session) {
  const ids = env.RECRUITMENT_ADMIN_DISCORD_IDS?.trim() || env.CMS_ADMIN_DISCORD_IDS || '';
  return Boolean(session?.discord_id && ids.split(',').some(id=>id.trim()===session.discord_id));
}

export function recruitmentRoles(className, spec) {
  if (!Object.hasOwn(armorySpecs,className)) return [];
  const match=armorySpecs[className].find(([name])=>name===spec);
  if (!match) return [];
  return className==='Druid' && spec==='Feral Combat' ? ['Melee DPS','Tank'] : [match[1]];
}

function validDiscord(value) {
  return typeof value==='string' && value.length<=200 &&
    /^https:\/\/(?:discord\.gg\/|discord\.com\/(?:invite\/|channels\/\d+\/))[a-zA-Z0-9_-]+\/?$/.test(value);
}

export async function recruitmentData(DB,publicOnly=false) {
  const {results}=await DB.prepare(`SELECT id,class_name AS className,spec,role,priority,is_open AS isOpen,revision
    FROM recruitment ${publicOnly?'WHERE is_open=1':''}
    ORDER BY is_open DESC, CASE priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END,class_name,spec,role`).bind().all();
  const settings=await DB.prepare('SELECT discord_url AS discord,description,schedule,revision FROM recruitment_settings WHERE id=1').bind().first();
  return {listings:results,settings};
}

export async function recruitmentApi(request,env,session) {
  const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
  if (!canRecruit(env,session)) return reply({error:'Recruitment access is restricted.'},403);
  const DB=env.DB;
  if (request.method==='GET') return reply(await recruitmentData(DB));
  if (request.method!=='POST') return reply({error:'Method not allowed.'},405);
  if (!sameOriginWrite(request,new URL(request.url)) || request.headers.get('content-type')?.split(';')[0]!=='application/json')
    return reply({error:'Invalid request origin or format.'},403);
  const data=await request.json().catch(()=>null);
  if (!data || typeof data!=='object') return reply({error:'Invalid request.'},400);
  const {action,id,revision,className,spec,role,priority,isOpen,discord}=data;
  if (action!=='add' && (!Number.isSafeInteger(revision) || (action!=='settings' && typeof id!=='string')))
    return reply({error:'Missing listing or revision.'},400);
  let statement;
  if (action==='settings') {
    if (discord!=='' && !validDiscord(discord)) return reply({error:'Enter a Discord invite or channel URL, or leave it blank.'},400);
    const {description=null,schedule=null}=data;
    if ([description,schedule].some((v,i)=>v!==null && (typeof v!=='string'||v.length>[200,80][i])))
      return reply({error:'Check the recruitment description and schedule.'},400);
    statement=DB.prepare('UPDATE recruitment_settings SET discord_url=?,description=coalesce(?,description),schedule=coalesce(?,schedule),revision=revision+1 WHERE id=1 AND revision=?').bind(discord,description?.trim()??null,schedule?.trim()??null,revision);
  } else if (action==='remove') {
    statement=DB.prepare('DELETE FROM recruitment WHERE id=? AND revision=?').bind(id,revision);
  } else if (action==='toggle' && typeof isOpen==='boolean') {
    statement=DB.prepare('UPDATE recruitment SET is_open=?,revision=revision+1 WHERE id=? AND revision=?').bind(Number(isOpen),id,revision);
  } else if (action==='add' || action==='edit') {
    if (typeof className!=='string' || !recruitmentRoles(className,spec).includes(role) ||
        !['High','Medium','Low'].includes(priority) || typeof isOpen!=='boolean')
      return reply({error:'Choose a valid class, specialization, role, priority and status.'},400);
    const args=[className,spec,role,priority,Number(isOpen)];
    statement=action==='add'
      ? DB.prepare('INSERT INTO recruitment(class_name,spec,role,priority,is_open,id) VALUES(?,?,?,?,?,?)').bind(...args,crypto.randomUUID())
      : DB.prepare('UPDATE recruitment SET class_name=?,spec=?,role=?,priority=?,is_open=?,revision=revision+1 WHERE id=? AND revision=?').bind(...args,id,revision);
  } else return reply({error:'Invalid recruitment action.'},400);
  try {
    const result=await statement.run();
    if (!result.meta.changes) return reply({error:'Another officer changed this entry. Refresh before editing.'},409);
  } catch(error) {
    if (/UNIQUE constraint failed: recruitment.class_name/i.test(error.message))
      return reply({error:'This position already exists. Edit or reopen its listing.'},409);
    throw error;
  }
  return reply(await recruitmentData(DB));
}

export function publicRecruitment({listings,settings},escape) {
  const rows=listings.filter(item=>item.isOpen && recruitmentRoles(item.className,item.spec).includes(item.role));
  const open = rows.length>0;
  const colors={Druid:'#ff7c0a',Hunter:'#aad372',Mage:'#3fc7eb',Paladin:'#f48cba',Priest:'#eeeef2',Rogue:'#fff468',Shaman:'#337cff',Warlock:'#8788ee',Warrior:'#c69b6d'};
  return `<section class="hiring" data-open="${open}" aria-labelledby="hiring-title">
    <div class="status-title"><h3 id="hiring-title">Current Recruitment</h3><span>${open?"Recruiting":"Closed"}</span></div>
    <p class="roster-status">Progression Roster</p>
    <p class="roster-description">${open ? escape(settings.description || 'We’re recruiting for the following roles on our progression roster.') : 'There are no open positions right now. Check back here for new openings.'}</p>
    <ul>${rows.map(item=>`<li>
      <i aria-hidden="true" style="--class-color:${colors[item.className]}"></i>
      <div><strong>${escape(item.className)}</strong><small>${escape(item.spec)} · ${escape(item.role)}</small></div>
      <span class="priority" data-priority="${escape(item.priority)}">${escape(item.priority)}</span></li>`).join('')}</ul>
    ${settings.schedule ? `<div class="raid-time"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18"/></svg><div><small>Raid Schedule</small>${escape(settings.schedule)}</div></div>` : ''}
    ${open && validDiscord(settings?.discord)?'<a class="apply" href="'+escape(settings.discord)+'" rel="noopener noreferrer" target="_blank">View Recruitment →</a>':''}
    </section>`;
}
