import { sameOriginWrite } from './auth.js';
import { raidInstances, raidInstance } from './raid-loot.js';
import { legacyReserveItems, reserveItems } from './reserve-items.js';
import { gargulAwards } from './gargul.js';
import { shell } from './home.js';
import { findForeverCharacter, publicRosterProfile, rosterTalentBuilds } from './armory.js';
import { suggestGuildCharacters } from './raid-teams-api.js';
import { reservePast, linkedReserveMember, reserveCharacterDirectory, characterSlug } from './guild-soft-reserves.js';

const headers = { 'Cache-Control':'private, no-store', 'Referrer-Policy':'no-referrer', 'X-Robots-Tag':'noindex' };
const reply = (data, status = 200, extra = {}) => Response.json(data, {status,headers:{...headers,...extra}});
const error = (message, status = 400) => reply({error:message}, status);
const validSecret = token => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
const cookie = (id, token, name = '__Secure-sr') => ({'Set-Cookie':name + '=' + token + '; Path=/api/soft-reserve/' + id +
  '; Secure; HttpOnly; SameSite=Strict; Max-Age=' + (token ? 2592000 : 0)});
async function digest(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
}
const random = () => crypto.randomUUID().replaceAll('-','');
const defaultTitle = (instance,date) => raidInstance(instance).name+'-'+date;
function validRaidDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(value);
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0,10) === value;
}
const validItems = (items, catalog, limit) => Array.isArray(items) && items.length <= limit &&
  new Set(items).size === items.length && items.every(id => catalog.some(row => row[0] === id));

async function reserveCharacter(env, value) {
  if (typeof value !== 'string' || value.length > 128)
    return {error:'Enter your character’s first and last name.',status:400};
  const unavailable = {error:'Armory search is temporarily unavailable. Please try again.',status:503};
  if (!env.BLIZZARD_CLIENT_ID || !env.BLIZZARD_CLIENT_SECRET) return unavailable;
  const result = await findForeverCharacter(env,value.normalize('NFC'));
  if (result.status === 404) return {error:'Character not found. Check the first and last name.',status:404};
  if (!result.character) return result;
  const {name,className,slug,level} = result.character;
  const fullName = name.normalize('NFC').trim().replace(/\s+/g,' ');
  if (fullName.toLowerCase().replace(' ','-') !== slug) return unavailable;
  return {character:{name:fullName,className,level}};
}

// Display only. Never authorize a reservation from cached talent or level data.
const buildCaches = new WeakMap();
function raiderDetails(env, {name,className,level}, cachedOnly = false) {
  let cache = buildCaches.get(env.DB);
  if (!cache) buildCaches.set(env.DB,cache = new Map());
  const slug = name.toLowerCase().replace(' ','-');
  const key = slug+':'+className;
  const cached = cache.get(key);
  if (cached?.expires > Date.now()) return cachedOnly ? cached.details : cached.pending;
  if (cachedOnly) return;
  const entry = {expires:Date.now()+600000};
  entry.pending = Promise.all([
    level === undefined ? publicRosterProfile(env,slug) : {level},
    rosterTalentBuilds(env,[{slug,class_name:className}],'us').catch(()=>[]),
  ]).then(([profile,[build]])=>{
    entry.details = {level:profile?.level ?? null,spec:build?.spec || '',role:build?.role || ''};
    if (!build || !profile?.level) entry.expires = Date.now()+60000;
    return entry.details;
  });
  cache.delete(key);
  cache.set(key,entry);
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  return entry.pending;
}

export async function softReserves(request, env, url, session, api, id) {
  const db = env.DB, user = session?.discord_id;
  const guildMode = api && url.searchParams.get('guildHall')==='1';
  if (guildMode && (!user || session.publicOnly)) return error('Sign in to continue.',401);
  const read = request.method === 'GET' || request.method === 'HEAD';
  if (!read && (!api || request.method !== 'POST')) return error('Method not allowed.',405);
  if (!api) {
    const body = '<link rel="stylesheet" href="/assets/soft-reserve.css?v=25">' +
      '<main id="sr"><p role="status">Loading soft reserves…</p></main>' +
      '<script type="module" src="/assets/soft-reserve.js?v=23"></script>';
    return new Response(request.method === 'HEAD' ? null : shell('Soft Reserves', body, {session,next:url.pathname,showRealm:false}),
      {headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
  }
  let input;
  if (!read) {
    if (!sameOriginWrite(request,url) || !/^application\/json\b/i.test(request.headers.get('Content-Type') || ''))
      return error('Invalid request origin or type.',403);
    const raw = await request.text();
    if (raw.length > 131072) return error('Request too large.',413);
    try { input = JSON.parse(raw); } catch { return error('Invalid JSON.'); }
    if (typeof input?.action !== 'string') return error('Missing action.');
  }
  if (!id) {
    if (read) {
      const sheets = user ? (await db.prepare('SELECT id,title,instance,state,created,raid_date AS raidDate FROM sr_sheets WHERE (owner=? OR id IN (SELECT sheet FROM sr_players WHERE member=?)) AND deleted_at IS NULL ORDER BY created DESC')
        .bind(user,user).all()).results : [];
      return reply({signedIn:Boolean(user),sheets,raids:raidInstances});
    }
    const {instance, limit, raidDate} = input;
    const {title:requestedTitle = ''} = input;
    if (input.action !== 'create' || typeof requestedTitle !== 'string' || requestedTitle.trim().length > 80 || typeof instance !== 'string' || !raidInstance(instance) ||
        !Number.isInteger(limit) || limit < 1 || limit > 5 || (input.blind !== undefined && input.blind !== false)) return error('Check the raid settings.');
    if (!validRaidDate(raidDate)) return error('Choose a valid raid date.');
    const customTitle = requestedTitle.trim();
    const title = customTitle || defaultTitle(instance,raidDate);
    const key = random(), manager = random()+random();
    await db.prepare('INSERT INTO sr_sheets(id,owner,title,instance,pick_limit,blind,created,manager_hash,raid_date,auto_title) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(key,user || 'guest:'+random(),title,instance,limit,0,Date.now(),await digest(manager),raidDate,Number(!customTitle)).run();
    return reply({id:key},201,cookie(key,manager,'__Secure-sr-manager'));
  }

  const sheet = await db.prepare('SELECT * FROM sr_sheets WHERE id=? AND deleted_at IS NULL').bind(id).first();
  const unavailable = () => error('Sheet unavailable. Check your link or use the private organizer link for a draft.',404);
  if (!sheet) return unavailable();
  // Never grant ownership from an ID, character name or a player edit link.
  if (input?.action === 'manage') {
    if(guildMode)return error('Open the private organizer link separately.',403);
    if (!validSecret(input.secret) || await digest(input.secret) !== sheet.manager_hash)
      return error('Invalid organizer link.',403);
    return reply({ok:true},200,cookie(id,input.secret,'__Secure-sr-manager'));
  }
  const manager = request.headers.get('Cookie')?.match(/(?:^|;\s*)__Secure-sr-manager=([a-f0-9]{64})(?:;|$)/)?.[1];
  const hasLink = Boolean(!guildMode && manager && await digest(manager) === sheet.manager_hash);
  const owner = sheet.owner === user || hasLink;
  if (sheet.state === 'draft' && !owner) return unavailable();
  if (input?.action === 'manager-link') {
    if (hasLink) return reply({secret:manager});
    if (sheet.owner !== user) return error('Only the organizer can issue a link.',403);
    if (sheet.manager_hash && input.replace !== true) return error('Confirm replacement of the previous organizer link.',409);
    const secret = random()+random();
    const result = await db.prepare(`UPDATE sr_sheets SET manager_hash=?
      WHERE id=? AND owner=? AND deleted_at IS NULL AND manager_hash IS ?`)
      .bind(await digest(secret),id,user,sheet.manager_hash).run();
    if (!result.meta.changes) return error('The link changed. Refresh to continue.',409);
    return reply({secret},200,cookie(id,secret,'__Secure-sr-manager'));
  }
  const token = request.headers.get('Cookie')?.match(/(?:^|;\s*)__Secure-sr=([a-f0-9]{64})(?:;|$)/)?.[1];
  const hash = !guildMode && token && await digest(token);
  const past = reservePast(sheet);
  const catalog = (sheet.catalog === 'forevermybis' ? legacyReserveItems : reserveItems)[sheet.instance];
  const hard = JSON.parse(sheet.hard);
  if (read) {
    const {results} = await db.prepare('SELECT * FROM sr_players WHERE sheet=? ORDER BY name_key').bind(id).all();
    // Honor the privacy of any earlier sheets created before visible picks became standard.
    const visible = !sheet.blind || sheet.state === 'locked' || owner;
    const requested = url.searchParams.get('character');
    const accountRow = user && results.find(row=>row.member===user && (!requested || characterSlug(row.character)===requested));
    const cookieRow = hash && results.find(row=>row.secret_hash===hash);
    const active = requested ? accountRow : cookieRow || accountRow;
    const players = results.map(row => {
      const mine = row===active;
      const character = {name:row.character,className:row.forever_class};
      return {...character, ...(character.className && raiderDetails(env,character,true)), mine, picks:visible || mine || (user && row.member===user) ? JSON.parse(row.picks) : null,
        ...((mine || owner) ? {revision:row.revision} : {})};
    });
    return reply({title:sheet.title, instance:sheet.instance, raid:raidInstance(sheet.instance).name, raidDate:sheet.raid_date,
      state:sheet.state, past, privateEditLink:Boolean(active && active.secret_hash===hash), accountLinked:Boolean(active && user && active.member===user), limit:sheet.pick_limit, blind:Boolean(sheet.blind), owner, revision:sheet.revision,
      ...(owner ? {replaceManagerLink:!hasLink && Boolean(sheet.manager_hash)} : {}),
      hard, players, catalog:sheet.catalog, items:catalog});
  }

  const {action,items,revision} = input;
  if (action === 'profiles') {
    // Enrich existing sheets in small batches without delaying the initial list or exposing private guild records.
    if (!Array.isArray(input.names) || input.names.length > 6 ||
        input.names.some(name=>typeof name !== 'string' || name.length > 128)) return error('Choose up to six raiders.');
    const {results} = await db.prepare(`SELECT character AS name,forever_class AS className FROM sr_players
      WHERE sheet=? AND forever_class IS NOT NULL AND character IN (SELECT value FROM json_each(?))`)
      .bind(id,JSON.stringify(input.names)).all();
    return reply({characters:await Promise.all(results.map(async player=>({...player,...await raiderDetails(env,player)})))});
  }
  if (['suggest','lookup','save','remove'].includes(action) && (sheet.state !== 'open' || past)) return error('Reserves are closed or the raid date has passed.',409);
  if (action === 'suggest') return reply({characters:await suggestGuildCharacters(env,input.name,{includeLevel:true})});
  if (action === 'lookup') {
    const result = await reserveCharacter(env,input.name);
    if (result.error) return error(result.error,result.status);
    return reply({character:{...result.character,...await raiderDetails(env,result.character)}});
  }
  if (action === 'resume' || action === 'edit-link') {
    if(guildMode)return error('Open the private edit link separately.',403);
    const secret = action === 'resume' ? input.secret : token;
    if (!validSecret(secret) || !await db.prepare('SELECT 1 FROM sr_players WHERE sheet=? AND secret_hash=?')
      .bind(id,await digest(secret)).first()) return error('This edit link is invalid or expired.',403);
    return action === 'resume' ? reply({ok:true},200,cookie(id,secret)) : reply({secret});
  }
  if (action === 'save') {
    if (revision === 0 && hash && await db.prepare('SELECT 1 FROM sr_players WHERE sheet=? AND secret_hash=?').bind(id,hash).first())
      return error('You have already saved picks. Refresh to edit them.',409);
    if (!validItems(items,catalog,sheet.pick_limit) || !items.length || items.some(item => hard.includes(item)))
      return error('Choose distinct, available items from this raid within the pick limit.');
    const current = revision !== 0 && Number.isSafeInteger(revision) &&
      await db.prepare(`SELECT character AS name,forever_class AS className,secret_hash,member,name_key FROM sr_players
        WHERE sheet=? AND revision=? AND (secret_hash=? OR (member=? AND name_key=?))
        ORDER BY CASE WHEN member=? AND name_key=? THEN 0 ELSE 1 END LIMIT 1`)
        .bind(id,revision,hash||'',user||'',String(input.name??'').toLowerCase(),user||'',String(input.name??'').toLowerCase()).first();
    if (revision !== 0 && (!current || (current.className && current.name !== input.name)))
      return error('Entry changed. Refresh or use your private edit link.',409);
    // Verify new claims and legacy free-text entries independently of the client search.
    const resultProfile = current?.className ? {character:current} : await reserveCharacter(env,input.name);
    if (resultProfile.error) return error(resultProfile.error,resultProfile.status);
    const {name,className} = resultProfile.character;
    const key = name.toLowerCase(), picks = JSON.stringify(items);
    const linkedMember=session?.publicOnly ? user : await linkedReserveMember(db,user,name);
    if(guildMode && revision===0 && !linkedMember)return error('Link this character in Guild Hall before reserving.',403);
    const secret = random()+random();
    // The sheet revision prevents a concurrent HR edit from invalidating this selection.
    const result = revision === 0 ?
      await db.prepare(`INSERT OR IGNORE INTO sr_players(sheet,name_key,character,forever_class,secret_hash,picks,member)
        SELECT id,?,?,?,?,?,? FROM sr_sheets WHERE id=? AND deleted_at IS NULL AND state='open' AND revision=?
        AND (SELECT COUNT(*) FROM sr_players WHERE sheet=?) < 100`)
        .bind(key,name,className,await digest(secret),picks,linkedMember,id,sheet.revision,id).run() :
      await db.prepare(`UPDATE OR IGNORE sr_players SET name_key=?,character=?,forever_class=?,picks=?,member=COALESCE(member,?),revision=revision+1
        WHERE sheet=? AND secret_hash=? AND revision=?
        AND EXISTS (SELECT 1 FROM sr_sheets WHERE id=? AND deleted_at IS NULL AND state='open' AND revision=?)`)
        .bind(key,name,className,picks,linkedMember,id,current.secret_hash,revision,id,sheet.revision).run();
    if (!result?.meta.changes) return error('Sheet locked, full, or character already claimed. Refresh or use your private edit link.',409);
    return reply({ok:true},200,revision === 0 ? cookie(id,secret) : {});
  }
  if (action === 'remove') {
    if (!Number.isSafeInteger(revision) || typeof input.name !== 'string') return error('Choose a player.');
    const result = await db.prepare(`DELETE FROM sr_players WHERE sheet=? AND character=? AND revision=?
      AND (secret_hash=? OR member=? OR ?=1) AND EXISTS (SELECT 1 FROM sr_sheets WHERE id=? AND deleted_at IS NULL AND state='open')`)
      .bind(id,input.name,revision,hash || '',user || '',Number(owner),id).run();
    return result.meta.changes ? reply({ok:true}) : error('Entry unavailable, changed or locked.',409);
  }
  if (!owner) return error('Only the organizer can do that.',403);
  if (action === 'awards') {
    const [{results:awards},characters] = await Promise.all([
      db.prepare('SELECT award_key,item_id,recipient,awarded_at,offspec,character_slug FROM sr_awards WHERE sheet=? ORDER BY awarded_at DESC').bind(id).all(),
      !session||session.publicOnly ? [] : reserveCharacterDirectory(db)
    ]);
    if(!session||session.publicOnly)for(const row of awards)delete row.character_slug;
    return reply({awards,characters});
  }
  if (action === 'link-award') {
    if(!session||session.publicOnly)return error('Guild membership required.',403);
    const characters=await reserveCharacterDirectory(db);
    const slug=input.slug===null?null:characters.find(c=>c.slug===input.slug)?.slug;
    if(typeof input.awardKey!=='string'||input.awardKey.length>500||slug===undefined)return error('Choose a recorded award and a guild character.');
    const result=await db.prepare('UPDATE sr_awards SET character_slug=? WHERE sheet=? AND award_key=?').bind(slug,id,input.awardKey).run();
    return result.meta.changes?reply({ok:true}):error('Award not found.',404);
  }
  if (action === 'import' || action === 'preview') {
    let awards;
    try { awards = gargulAwards(input.text); } catch (e) { return error(e.message); }
    if (action === 'preview') return reply({awards:awards.map(([,item,who,date])=>({item,who,date}))});
    const directory=new Set((await reserveCharacterDirectory(db)).map(c=>c.slug));
    awards=awards.map(row=>[...row,directory.has(characterSlug(row[2]))?characterSlug(row[2]):null]);
    // One atomic statement keeps failed imports from partially recording loot.
    const result = await db.prepare(`INSERT OR IGNORE INTO sr_awards(sheet,award_key,item_id,recipient,awarded_at,offspec,character_slug,imported_at)
      SELECT ?,json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),
        json_extract(value,'$[3]'),json_extract(value,'$[4]'),json_extract(value,'$[5]'),? FROM json_each(?)
        WHERE EXISTS (SELECT 1 FROM sr_sheets WHERE id=? AND deleted_at IS NULL)`).bind(id,Date.now(),JSON.stringify(awards),id).run();
    return reply({saved:result.meta.changes,skipped:awards.length-result.meta.changes});
  }
  if (!Number.isSafeInteger(revision)) return error('Refresh the sheet.',409);
  if (action === 'reschedule') {
    if (!validRaidDate(input.raidDate)) return error('Choose a valid raid date.');
    const title = sheet.auto_title ? defaultTitle(sheet.instance,input.raidDate) : sheet.title;
    const result = await db.prepare(`UPDATE sr_sheets SET raid_date=?,title=?,revision=revision+1
      WHERE id=? AND owner=? AND revision=? AND deleted_at IS NULL`)
      .bind(input.raidDate,title,id,sheet.owner,revision).run();
    return result.meta.changes ? reply({title,raidDate:input.raidDate,revision:revision+1}) :
      error('Sheet changed. Refresh before changing the date.',409);
  }
  if (action === 'delete') {
    const result = await db.prepare(`UPDATE sr_sheets SET deleted_at=?,revision=revision+1
      WHERE id=? AND owner=? AND revision=? AND deleted_at IS NULL`).bind(Date.now(),id,sheet.owner,revision).run();
    return result.meta.changes ? reply({ok:true}) : error('Sheet changed. Refresh before deleting.',409);
  }
  if (action === 'hard') {
    if (past) return error('Past reserves are read-only.',409);
    if (!validItems(items,catalog,catalog.length-1))
      return error('Choose items from this raid and leave at least one item available.');
    const hard = JSON.stringify(items);
    // Check for conflicting picks in the same statement, including recently submitted SRs.
    const result = await db.prepare(`UPDATE sr_sheets SET hard=?,revision=revision+1
      WHERE id=? AND owner=? AND state='open' AND revision=? AND deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM sr_players p, json_each(p.picks) pick, json_each(?) hr
        WHERE p.sheet=sr_sheets.id AND pick.value=hr.value)`).bind(hard,id,sheet.owner,revision,hard).run();
    return result.meta.changes ? reply({ok:true}) : error('The sheet changed or a player reserved one of those items. Refresh and try again.',409);
  }
  const transition = {draft:['draft','draft'],open:['draft','open'],lock:['open','locked'],reopen:['locked','open']};
  if (!Object.hasOwn(transition,action)) return error('Unknown action.');
  const [from,to] = transition[action];
  if (from === 'draft' && !validItems(items,catalog,catalog.length-1))
    return error('Check the hard reserves and leave at least one item open.');
  const result = await db.prepare(`UPDATE sr_sheets SET state=?,hard=?,revision=revision+1
    WHERE id=? AND owner=? AND state=? AND revision=? AND deleted_at IS NULL`)
    .bind(to,from === 'draft' ? JSON.stringify(items) : sheet.hard,id,sheet.owner,from,revision).run();
  return result.meta.changes ? reply({ok:true}) : error('Sheet changed. Refresh to continue.',409);
}
