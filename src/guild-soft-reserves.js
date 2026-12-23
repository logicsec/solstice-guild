import {raidInstance,raidInstances} from './raid-loot.js';
import {legacyReserveItems,reserveItems} from './reserve-items.js';

const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}});
export const reserveToday=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/New_York'});
export const reservePast=sheet=>Boolean(sheet.raid_date && sheet.raid_date<reserveToday());
export const characterSlug=name=>String(name??'').normalize('NFC').trim().toLowerCase().replace(/[\s-]+/g,'-');
export async function linkedReserveMember(db,user,name) {
  if(!user)return null;
  const link=await db.prepare('SELECT member FROM armory_links WHERE slug=? AND member=?').bind(characterSlug(name),user).first();
  return link?.member??null;
}
export async function reserveCharacterDirectory(db) {
  const {results:linked}=await db.prepare('SELECT slug,name,class_name FROM armory_links ORDER BY name').bind().all();
  const snapshot=await db.prepare("SELECT payload FROM guild_roster_snapshots WHERE guild_slug='solstice'").bind().first();
  const directory=new Map();
  try {
    for(const c of JSON.parse(snapshot?.payload??'{}').characters??[]) {
      if(c.slug && c.name)directory.set(c.slug,{slug:c.slug,name:c.name,className:c.className??''});
    }
  }catch{}
  for(const c of linked)directory.set(c.slug,{slug:c.slug,name:c.name,className:c.class_name});
  return [...directory.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
function catalogFor(s){return (s.catalog==='forevermybis'?legacyReserveItems:reserveItems)[s.instance]??[];}
function itemSummary(byId,id){const row=byId.get(id);return row?{id,name:row[1],boss:row[2],quality:row[6],icon:row[7]}:{id,name:'Item #'+id};}
export async function guildSoftReserves(request,env,url,session) {
  const db=env.DB,user=session?.discord_id;
  if(!user)return reply({error:'Sign in with Discord to continue.'},401);
  if(request.method!=='GET')return reply({error:'Method not allowed.'},405);
  // Draft metadata is visible to guild members for spam monitoring, but draft
  // contents and all private capabilities remain restricted to their organizer.
  const [{results:sheets},{results:rows},{results:members},{results:awards}]=await Promise.all([
    db.prepare("SELECT id,owner,title,instance,state,catalog,raid_date,pick_limit,blind,created FROM sr_sheets WHERE deleted_at IS NULL ORDER BY COALESCE(raid_date,'') DESC,created DESC LIMIT 500").bind().all(),
    db.prepare("SELECT p.sheet,p.name_key,p.character,p.forever_class,p.picks,p.member FROM sr_players p JOIN sr_sheets s ON s.id=p.sheet WHERE s.deleted_at IS NULL AND s.state!='draft' AND p.sheet IN (SELECT id FROM sr_sheets WHERE deleted_at IS NULL ORDER BY COALESCE(raid_date,'') DESC,created DESC LIMIT 500)").bind().all(),
    db.prepare('SELECT slug,name FROM armory_links WHERE member=? ORDER BY name').bind(user).all(),
    db.prepare(`SELECT a.sheet,a.award_key,a.item_id,a.recipient,a.awarded_at,a.offspec,a.character_slug,s.title,s.instance,s.catalog,s.raid_date,s.owner
      FROM sr_awards a JOIN sr_sheets s ON s.id=a.sheet
      WHERE s.state!='draft' AND (s.owner=? OR a.character_slug IN(SELECT slug FROM armory_links WHERE member=?))
      ORDER BY a.awarded_at DESC LIMIT 1000`).bind(user,user).all()
  ]);
  const mine=new Set(members.map(m=>m.slug));
  const bySheet=new Map();
  for(const p of rows){if(!bySheet.has(p.sheet))bySheet.set(p.sheet,[]);bySheet.get(p.sheet).push(p);}
  const result=sheets.map(s=>{
    const organizer=s.owner===user,past=reservePast(s),catalog=new Map(catalogFor(s).map(row=>[row[0],row]));
    const players=s.state==='draft'?[]:(bySheet.get(s.id)??[]).map(p=>{
      const own=p.member===user,linked=mine.has(characterSlug(p.character));
      const visible=!s.blind||s.state==='locked'||organizer||own;
      return {name:p.character,className:p.forever_class,picks:visible?JSON.parse(p.picks).map(id=>itemSummary(catalog,id)):null,
        own,linked,editable:own&&!past&&s.state==='open'};
    });
    return {id:s.id,title:s.title,raid:raidInstance(s.instance)?.name??s.instance,instance:s.instance,raidDate:s.raid_date,state:s.state,past,
      guest:s.owner.startsWith('guest:'),organizer,created:s.created,count:players.length,players,editable:s.state==='open'&&!past};
  });
  const directory=await reserveCharacterDirectory(db);
  const bySlug=new Map(directory.map(c=>[c.slug,c]));
  return reply({today:reserveToday(),raids:raidInstances,sheets:result,characters:members,
    loot:awards.map(a=>({sheet:a.sheet,sheetTitle:a.title,raid:raidInstance(a.instance)?.name??a.instance,raidDate:a.raid_date,
      item:itemSummary(new Map(catalogFor(a).map(row=>[row[0],row])),a.item_id),recipient:a.recipient,awardedAt:a.awarded_at,offspec:a.offspec,
      character:a.character_slug?bySlug.get(a.character_slug)?.name??a.character_slug:null,slug:a.character_slug,organizer:a.owner===user}))});
}
