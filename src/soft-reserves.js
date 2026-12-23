import { sameOriginWrite } from './auth.js';
import { raidInstances, raidInstance } from './raid-loot.js';
import { reserveItems } from './reserve-items.js';
import { gargulAwards } from './gargul.js';
import { shell } from './home.js';

const headers = { 'Cache-Control':'private, no-store', 'Referrer-Policy':'no-referrer', 'X-Robots-Tag':'noindex' };
const reply = (data, status = 200, extra = {}) => Response.json(data, {status,headers:{...headers,...extra}});
const error = (message, status = 400) => reply({error:message}, status);
const validSecret = token => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
const cookie = (id, token) => ({'Set-Cookie':'__Secure-sr=' + token + '; Path=/api/soft-reserve/' + id +
  '; Secure; HttpOnly; SameSite=Strict; Max-Age=' + (token ? 2592000 : 0)});
async function digest(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
}
const random = () => crypto.randomUUID().replaceAll('-','');
const validItems = (items, instance, limit) => Array.isArray(items) && items.length <= limit &&
  new Set(items).size === items.length && items.every(id => reserveItems[instance].some(row => row[0] === id));

export async function softReserves(request, env, url, session, api, id) {
  const db = env.DB, user = session?.discord_id;
  const read = request.method === 'GET' || request.method === 'HEAD';
  if (!read && (!api || request.method !== 'POST')) return error('Method not allowed.',405);
  if (!api) {
    const body = '<link rel="stylesheet" href="/assets/soft-reserve.css?v=2">' +
      '<main id="sr"><p role="status">Loading soft reserves…</p></main>' +
      '<script type="module" src="/assets/soft-reserve.js?v=2"></script>';
    return new Response(request.method === 'HEAD' ? null : shell('Soft Reserves', body, {session,next:url.pathname}),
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
      const sheets = user ? (await db.prepare('SELECT id,title,instance,state,created FROM sr_sheets WHERE owner=? AND deleted_at IS NULL ORDER BY created DESC')
        .bind(user).all()).results : [];
      return reply({signedIn:Boolean(user),sheets,raids:raidInstances});
    }
    if (!user) return error('Sign in to organize a raid.',401);
    const {instance, limit} = input;
    const title = typeof input.title === 'string' && input.title.trim();
    if (input.action !== 'create' || !title || title.length > 80 || typeof instance !== 'string' || !raidInstance(instance) ||
        !Number.isInteger(limit) || limit < 1 || limit > 5 || (input.blind !== undefined && input.blind !== false)) return error('Check the raid settings.');
    const key = random();
    await db.prepare('INSERT INTO sr_sheets(id,owner,title,instance,pick_limit,blind,created) VALUES(?,?,?,?,?,?,?)')
      .bind(key,user,title,instance,limit,0,Date.now()).run();
    return reply({id:key},201);
  }

  const sheet = await db.prepare('SELECT * FROM sr_sheets WHERE id=? AND deleted_at IS NULL').bind(id).first();
  if (!sheet || (sheet.state === 'draft' && sheet.owner !== user)) return error('Sheet unavailable. Check the link or ask the organizer to open it.',404);
  const owner = sheet.owner === user;
  const token = request.headers.get('Cookie')?.match(/(?:^|;\s*)__Secure-sr=([a-f0-9]{64})(?:;|$)/)?.[1];
  const hash = token && await digest(token);
  const hard = JSON.parse(sheet.hard);
  if (read) {
    const {results} = await db.prepare('SELECT * FROM sr_players WHERE sheet=? ORDER BY name_key').bind(id).all();
    // Honor the privacy of any earlier sheets created before visible picks became standard.
    const visible = !sheet.blind || sheet.state === 'locked' || owner;
    const players = results.map(row => {
      const mine = row.secret_hash === hash;
      return {name:row.character, mine, picks:visible || mine ? JSON.parse(row.picks) : null,
        ...((mine || owner) ? {revision:row.revision} : {})};
    });
    return reply({title:sheet.title, instance:sheet.instance, raid:raidInstance(sheet.instance).name,
      state:sheet.state, limit:sheet.pick_limit, blind:Boolean(sheet.blind), owner, revision:sheet.revision,
      hard, players, items:reserveItems[sheet.instance]});
  }

  const {action,items,revision} = input;
  if (action === 'resume' || action === 'edit-link') {
    const secret = action === 'resume' ? input.secret : token;
    if (!validSecret(secret) || !await db.prepare('SELECT 1 FROM sr_players WHERE sheet=? AND secret_hash=?')
      .bind(id,await digest(secret)).first()) return error('This edit link is invalid or expired.',403);
    return action === 'resume' ? reply({ok:true},200,cookie(id,secret)) : reply({secret});
  }
  if (action === 'save') {
    if (revision === 0 && hash && await db.prepare('SELECT 1 FROM sr_players WHERE sheet=? AND secret_hash=?').bind(id,hash).first())
      return error('You have already saved picks. Refresh to edit them.',409);
    const name = typeof input.name === 'string' && input.name.trim().normalize('NFC').replace(/\s+/g,' ');
    if (!name || !/^\p{L}{2,12}(?: \p{L}{2,18})?(?:-[\p{L}’' ]{1,30})?$/u.test(name)) return error('Enter your character name, optionally followed by -Realm.');
    if (!validItems(items,sheet.instance,sheet.pick_limit) || !items.length || items.some(item => hard.includes(item)))
      return error('Choose distinct, available items from this raid within the pick limit.');
    const key = name.toLowerCase(), picks = JSON.stringify(items);
    const secret = random()+random();
    // The sheet revision prevents a concurrent HR edit from invalidating this selection.
    const result = revision === 0 ?
      await db.prepare(`INSERT OR IGNORE INTO sr_players(sheet,name_key,character,secret_hash,picks)
        SELECT id,?,?,?,? FROM sr_sheets WHERE id=? AND deleted_at IS NULL AND state='open' AND revision=?
        AND (SELECT COUNT(*) FROM sr_players WHERE sheet=?) < 100`)
        .bind(key,name,await digest(secret),picks,id,sheet.revision,id).run() :
      hash && Number.isSafeInteger(revision) && await db.prepare(`UPDATE sr_players SET picks=?,revision=revision+1
        WHERE sheet=? AND name_key=? AND secret_hash=? AND revision=?
        AND EXISTS (SELECT 1 FROM sr_sheets WHERE id=? AND deleted_at IS NULL AND state='open' AND revision=?)`).bind(picks,id,key,hash,revision,id,sheet.revision).run();
    if (!result?.meta.changes) return error('Sheet locked, full, or character already claimed. Refresh or use your private edit link.',409);
    return reply({ok:true},200,revision === 0 ? cookie(id,secret) : {});
  }
  if (action === 'remove') {
    if (!Number.isSafeInteger(revision) || typeof input.name !== 'string') return error('Choose a player.');
    const result = await db.prepare(`DELETE FROM sr_players WHERE sheet=? AND character=? AND revision=?
      AND (secret_hash=? OR ?=1) AND EXISTS (SELECT 1 FROM sr_sheets WHERE id=? AND deleted_at IS NULL AND state='open')`)
      .bind(id,input.name,revision,hash || '',Number(owner),id).run();
    return result.meta.changes ? reply({ok:true}) : error('Entry unavailable, changed or locked.',409);
  }
  if (!owner) return error('Only the organizer can do that.',403);
  if (action === 'import' || action === 'preview') {
    let awards;
    try { awards = gargulAwards(input.text); } catch (e) { return error(e.message); }
    if (action === 'preview') return reply({awards:awards.map(([,item,who,date])=>({item,who,date}))});
    // One atomic statement keeps failed imports from partially recording loot.
    const result = await db.prepare(`INSERT OR IGNORE INTO sr_awards(sheet,award_key,item_id,recipient,awarded_at,offspec,imported_at)
      SELECT ?,json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),
        json_extract(value,'$[3]'),json_extract(value,'$[4]'),? FROM json_each(?)
        WHERE EXISTS (SELECT 1 FROM sr_sheets WHERE id=? AND deleted_at IS NULL)`).bind(id,Date.now(),JSON.stringify(awards),id).run();
    return reply({saved:result.meta.changes,skipped:awards.length-result.meta.changes});
  }
  if (!Number.isSafeInteger(revision)) return error('Refresh the sheet.',409);
  if (action === 'delete') {
    const result = await db.prepare(`UPDATE sr_sheets SET deleted_at=?,revision=revision+1
      WHERE id=? AND owner=? AND revision=? AND deleted_at IS NULL`).bind(Date.now(),id,user,revision).run();
    return result.meta.changes ? reply({ok:true}) : error('Sheet changed. Refresh before deleting.',409);
  }
  if (action === 'hard') {
    if (!validItems(items,sheet.instance,reserveItems[sheet.instance].length-1))
      return error('Choose items from this raid and leave at least one item available.');
    const hard = JSON.stringify(items);
    // Check for conflicting picks in the same statement, including recently submitted SRs.
    const result = await db.prepare(`UPDATE sr_sheets SET hard=?,revision=revision+1
      WHERE id=? AND owner=? AND state='open' AND revision=? AND deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM sr_players p, json_each(p.picks) pick, json_each(?) hr
        WHERE p.sheet=sr_sheets.id AND pick.value=hr.value)`).bind(hard,id,user,revision,hard).run();
    return result.meta.changes ? reply({ok:true}) : error('The sheet changed or a player reserved one of those items. Refresh and try again.',409);
  }
  const transition = {draft:['draft','draft'],open:['draft','open'],lock:['open','locked'],reopen:['locked','open']};
  if (!Object.hasOwn(transition,action)) return error('Unknown action.');
  const [from,to] = transition[action];
  if (from === 'draft' && !validItems(items,sheet.instance,reserveItems[sheet.instance].length-1))
    return error('Check the hard reserves and leave at least one item open.');
  const result = await db.prepare(`UPDATE sr_sheets SET state=?,hard=?,revision=revision+1
    WHERE id=? AND owner=? AND state=? AND revision=? AND deleted_at IS NULL`)
    .bind(to,from === 'draft' ? JSON.stringify(items) : sheet.hard,id,user,from,revision).run();
  return result.meta.changes ? reply({ok:true}) : error('Sheet changed. Refresh to continue.',409);
}
