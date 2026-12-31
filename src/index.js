import {publicPlanner,personalPlans,characterLookup} from './public-planners.js';
import {loginPage} from './login.js';
import { wowheadNews } from './wowhead-news.js';
import { canRecruit, recruitmentApi, recruitmentRoles } from './recruitment.js';
import { renderRecruitment } from './recruitment-client.js';
import { softReserves } from './soft-reserves.js';
import { guildSoftReserves } from './guild-soft-reserves.js';
import { renderGuildSoftReserves } from './guild-soft-reserves-client.js';
import { privacyScript, cookieBanner } from './privacy.js';
import { auctionBrowse } from './auction-browse.js';
import { showSolsticeDialog } from '../public/assets/solstice-dialog.js';
import { matchesGuildRosterFilter } from './guild-roster-filters.js';
import { raidTeamsApi, guildRoster, guildRosterProfessions } from './raid-teams-api.js';
import { raidTeamSummary, renderRaidTeams } from './raid-teams-client.js';
import { raidCompositionsApi, ownedRaidComposition } from './raid-compositions-api.js';
import { createCompositionPlan, compositionBuffs, compositionCapabilities, renderRaidComposition } from './raid-composition.js';
import { tablerIcon, guildIcon } from '../public/assets/icons.js';
import { createSchedulePicker } from './schedule-picker.js';
import { eventSchedule, eventTypes, guildEventsApi } from './guild-events.js';
import { renderGuildEvents } from './guild-events-client.js';
import { createGroupPlanner, normalizeGroupPlan } from './raid-planner.js';
import { guildRecords } from './guild-records.js';
import { recordRequest, recordField, renderLootHistory } from './guild-records-client.js';
import { weeklyGoldReport } from './weekly-gold.js';
import { craftingDirectory } from './crafting-directory.js';
import { renderCraftingDirectory } from './crafting-directory-client.js';
import { guildChatApi } from './guild-chat.js';
import { renderGuildChat } from './guild-chat-client.js';
import { betaLogs } from './beta-logs.js';
import { raidLogs } from './raid-logs.js';
import {updateRaidRoles,raidTeamChoices,addTeamSignups,changeTeamRsvp,renderTeamRsvps} from './team-raid-rsvp.js';
import { saveRaidSignup } from './raid-signups.js';
import { renderRaidLogs } from './raid-logs-client.js';
import { foreverTalentLayout } from './forever-talent-layout.js';
import { parseTable, scanVendorFlips } from './vendor-flips.js';
import { gearPlannerApi } from './gear-planner.js';
import { gearPlannerPage } from './gear-planner-page.js';
import { changeRaidLoot, raidInstance, raidInstances, raidLoot } from './raid-loot.js';
import { changeReserves, pendingGuestReserves, raidReserves, requestGuestReserves, reserveHistory } from './reserves.js';
import { renderRaidReserves, showReserveHistory } from './reserve-client.js';
import { armoryApi, armorySpecs, guildProfessionSummary, linkedRosterProfiles, publicRosterProfile } from './armory.js';
import { changePrep, prepTasks, prepCategories, schedulePrep } from './prep.js';
import { renderTonight } from './tonight.js';
import { attachCharacterTooltip, characterIcons, openCharacterSheet, professionIcon, renderArmory, renderArmoryConfirmation, renderArmoryProfile, renderDetailedStats, renderJourney, renderCharacterTalents, renderCharacterAchievements, renderCharacterLifetime, renderCharacterReputations, characterSectionIcon } from './armory-client.js';
import { articleImagePage } from './article-images.js';
import { articlePage, canEditArticles, cmsPage, publicEventPage, publicHome, publicRaidPage, publicTerms, publicPrivacy, legalLinks, solsticeFavicon, solsticeLockup, solsticeMark, publicThemeScript, publicThemeButton } from './home.js';
import { authReady, discordAuth, renewSession, sameOriginWrite, sessionFor } from './auth.js';

const auctionCategories = [
  ['weapon', 'Weapons', 'weapons'],
  ['armor', 'Armor'],
  ['container', 'Containers', 'containers'],
  ['consumable', 'Consumables', 'consumables'],
  ['trade-goods', 'Trade Goods'],
  ['projectile', 'Projectiles', 'projectiles'],
  ['quiver', 'Quivers', 'quivers'],
  ['recipe', 'Recipes', 'recipes'],
  ['reagent', 'Reagents', 'reagents'],
  ['miscellaneous', 'Miscellaneous'],
  ['quest', 'Quest Items'],
  ['key', 'Keys'],
  ['wow-token', 'WoW Tokens'],
];

const professionTiles = [
  ['Blacksmithing', 'M4 9h16l-3 4h-3v5h4v2H6v-2h4v-5H7z'],
  ['Enchanting', 'M5 19 16 8m1-5v4m5 1h-4M8 4v5M5 7h6'],
  ['Leatherworking', 'M7 4 4 8l3 4-2 5 4 3 3-2 3 2 4-3-2-5 3-4-3-4-5 2z'],
  ['Alchemy', 'M9 3h6m-5 0v7l-5 7a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-7V3M8 15h8'],
  ['Mining', 'm5 20 12-14M7 4c6-2 11 1 14 7M7 4l-2 2'],
  ['Tailoring', 'M7 5h10M7 19h10M9 5v14m6-14v14M9 9l6-2m-6 6 6-2m-6 6 6-2'],
  ['Engineering', 'M12 3v3m0 12v3m9-9h-3M6 12H3m15-6-2 2m-8 8-2 2M6 6l2 2m8 8 2 2M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z'],
  ['First Aid', 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z'],
  ['Cooking', 'M4 11h16l-2 8H6zM3 11h18M8 8c-2-2 2-2 0-4m5 4c-2-2 2-2 0-4'],
];

const raidClasses = ['Druid', 'Hunter', 'Mage', 'Paladin', 'Priest', 'Rogue', 'Shaman', 'Warlock', 'Warrior'];
const raidRoles = ['Tank', 'Healer', 'Melee DPS', 'Ranged DPS'];
const readinessChecks = [['access','Raid access'],['gear','Gear'],['enchants','Enchants'],['supplies','Supplies']];
const readinessValues = ['Unreviewed', 'Ready', 'Blocked', 'Not applicable'];
const raidStatuses = ['Going', 'Tentative', 'Bench', 'Declined'];

async function raidApi(request, env, url, { discord_id: user, display_name: displayName }) {
  const db = env.DB;
  const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!user) return reply({ error: 'Sign in to use Raid Planner.' }, 401);
  if (!db) return reply({ error: 'Raid storage is unavailable.' }, 503);
  const id = url.pathname === '/api/raid-characters' ? null : url.pathname.split('/')[3];
  if (id && !/^[0-9a-f-]{36}$/.test(id)) return reply({ error: 'Raid not found.' }, 404);
  const post = request.method === 'POST';
  let input = {};
  if (post) {
    if (!sameOriginWrite(request, url) || !request.headers.get('Content-Type')?.startsWith('application/json')) {
      return reply({ error: 'Invalid request origin.' }, 403);
    }
    try { input = await request.json(); } catch { return reply({ error: 'Invalid form.' }, 400); }
    if (!input || typeof input !== 'object') return reply({ error: 'Invalid form.' }, 400);
  } else if (request.method !== 'GET') return reply({ error: 'Method not allowed.' }, 405);
  const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  if (url.pathname === '/api/raid-characters') {
    if (!post && url.searchParams.has('readiness')) {
      const character = clean(url.searchParams.get('character'),61);
      const className = url.searchParams.get('class');
      const region = url.searchParams.get('region') || 'us';
      const ruleset = Number(url.searchParams.get('ruleset') || 2);
      if (!character || !raidClasses.includes(className) || !['us','eu','kr','tw'].includes(region) || ![1,2,3,15].includes(ruleset)) return reply({error:'Invalid character identity.'},400);
      const review = await db.prepare(`SELECT readiness, readiness_note, reviewed_at FROM character_readiness
        WHERE region=? AND ruleset=? AND character=? AND class_name=?`).bind(region,ruleset,character,className).first();
      const editable = await db.prepare(`SELECT s.raid_id, s.member, s.character FROM raid_signups s JOIN raids r ON r.id=s.raid_id
        WHERE r.owner=? AND trim(s.character)=? COLLATE NOCASE AND s.class_name=?
        AND COALESCE(json_extract(r.settings,'$.team.region'),'us')=? AND COALESCE(json_extract(r.settings,'$.team.ruleset'),2)=?
        ORDER BY r.starts_at DESC LIMIT 1`).bind(user,character,className,region,ruleset).first();
      return reply({readiness:JSON.parse(review?.readiness || '{}'),readiness_note:review?.readiness_note || '',reviewed_at:review?.reviewed_at ?? null,editable});
    }
    if (!post) {
      if (url.searchParams.get('guild') === '1' || url.searchParams.get('dashboard') === '1') {
        const roster=await guildRoster(env);
        const characters=roster.characters.map(character=>({name:character.name,class_name:character.className,spec:character.spec||'',role:character.role||'',armory_linked:Number(character.linked),armorySlug:character.slug,level:character.level,race:character.race??null}));
        if(url.searchParams.get('dashboard')==='1'){
          const counts=field=>[...new Set(characters.map(character=>character[field]||'Not set'))].map(name=>[name,characters.filter(character=>(character[field]||'Not set')===name).length]).sort(([a,n],[b,m])=>m-n||a.localeCompare(b));
          const coverage=await guildRosterProfessions(env,characters.map(character=>character.armorySlug).filter(Boolean),url.searchParams.get('professions')!=='1');
          return reply({total:characters.length,linked:characters.filter(character=>character.armory_linked).length,classes:counts('class_name'),roles:counts('role'),source:roster.source,warning:roster.warning,...coverage});
        }
        return reply({characters,source:roster.source,warning:roster.warning});
      }
      const result = await db.prepare('SELECT name, class_name, spec, role FROM raid_characters WHERE member = ? ORDER BY name').bind(user).all();
      const linked = await db.prepare('SELECT name, class_name, role, spec, slug AS armorySlug FROM armory_links WHERE member = ? ORDER BY name').bind(user).all();
      const names = new Set(linked.results.map(row=>row.name.toLowerCase()));
      return reply({ characters: result.results, signupCharacters: [...linked.results,
        ...result.results.filter(row=>!names.has(row.name.toLowerCase()))] });
    }
    const name = clean(input.name, 30);
    const spec = clean(input.spec, 30);
    if (!name || !raidClasses.includes(input.className) || !raidRoles.includes(input.role)) return reply({ error: 'Enter a character name, class and role.' }, 400);
    await db.prepare('INSERT INTO raid_characters (member, name, class_name, spec, role) VALUES (?, ?, ?, ?, ?) ON CONFLICT (member, name) DO UPDATE SET class_name = excluded.class_name, spec = excluded.spec, role = excluded.role').bind(user, name, input.className, spec, input.role).run();
    return reply({ ok: true });
  }
  if (!id) {
    if (!post) {
      const now = new Date().toISOString();
      if (url.searchParams.get('discover') === '1') {
        const result = await db.prepare("SELECT id, title, starts_at, size, state, (owner = ?) AS organizer FROM raids WHERE state = 'Open' AND starts_at > ? ORDER BY starts_at LIMIT 100").bind(user,now).all();
        return reply({ raids: result.results });
      }
      const result = await db.prepare(`WITH member_raids AS (SELECT raid_id FROM raid_signups WHERE member = ?)
        SELECT id, title, starts_at, size, state, (owner = ?) AS organizer,
          (id IN member_raids) AS joined FROM raids
        WHERE owner = ? OR id IN member_raids OR (state = 'Open' AND starts_at > ?)
        ORDER BY starts_at DESC LIMIT 100`).bind(user,user,user,now).all();
      return reply({ raids: result.results });
    }
    const instance = raidInstance(input.instance);
    const inlineSchedule = input.fromEvents === true ? eventSchedule(input) : undefined;
    const title = (inlineSchedule && clean(input.title, 80)) || instance?.name;
    const notes = clean(input.notes, 1000);
    const size = Number(input.size);
    const starts = new Date(input.startsAt);
    if (!instance || size !== instance.size || !Number.isFinite(+starts) || +starts <= Date.now()) {
      return reply({ error: 'Choose a raid and a future start time.' }, 400);
    }
    if (inlineSchedule === null) return reply({ error: 'Check the event end time and repeat schedule.' }, 400);
    const roles = Object.fromEntries(raidRoles.map(role => [role, Number(input.slots?.[role] ?? 0)]));
    const slotValues = Object.values(roles);
    if (slotValues.some(value => !Number.isInteger(value) || value < 0) || (input.slots && slotValues.reduce((sum, value) => sum + value, 0) !== size)) {
      return reply({ error: 'Role slots must add up to the raid size.' }, 400);
    }
    const reserve = clean(input.softReserve, 400);
    if (reserve && !/^https:\/\/[^\s]+$/i.test(reserve)) return reply({ error: 'Use an HTTPS soft-reserve link.' }, 400);
    let team = null;
    if (input.teamId != null && input.teamId !== '') {
      if (typeof input.teamId !== 'string' || !/^[0-9a-f-]{36}$/.test(input.teamId)) return reply({error:'Choose a valid raid team.'},400);
      team = await db.prepare('SELECT id,name,region,ruleset FROM raid_teams WHERE id=?').bind(input.teamId).first();
      if (!team) return reply({error:'Raid team not found. Refresh the team list and try again.'},404);
    }
    const composition=input.compositionId ? await ownedRaidComposition(db,user,input.compositionId) : null;
    if(input.compositionId && !composition)return reply({error:'Saved composition not found.'},404);
    if(composition && composition.plan.size!==size)return reply({error:'Choose a saved composition with the same raid size.'},400);
    const planned=composition ? composition.plan.players.map((player,index)=>({name:player.character?.name ?? (player.spec+' '+player.className+' '+(index+1)),className:player.className,role:player.role,group:player.group})) : input.groupPlan ?? [];
    const groupPlan = normalizeGroupPlan(planned, size, raidClasses, raidRoles);
    if (!groupPlan) return reply({ error: 'Check the planned characters and group sizes.' }, 400);
    const settings = {
      groupPlan,
      ...(team ? {team} : {}),
      ...(composition ? {composition:{id:composition.id,title:composition.title,plan:composition.plan}} : {}),
      roles: input.slots ? roles : null, review: input.review === true, waitlist: input.waitlist === true,
      requirements: clean(input.requirements, 500), softReserve: reserve,
    };
    const dates = input.dates ?? [input.startsAt];
    if (!Array.isArray(dates) || !dates.length || dates.length > 12 || dates[0] !== input.startsAt ||
      dates.some((value, index) => !Number.isFinite(+new Date(value)) || (index && +new Date(value) - +new Date(dates[index-1]) < 6 * 86400000))) {
      return reply({ error: 'Invalid repeat schedule.' }, 400);
    }
    const ids = dates.map(() => crypto.randomUUID());
    const statements = dates.map((value, index) => db.prepare('INSERT INTO raids (id, owner, title, starts_at, size, notes, settings, instance, creator_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(ids[index], user, title, new Date(value).toISOString(), size, notes,
        JSON.stringify(inlineSchedule ? {...settings, endsAt: inlineSchedule[index].endsAt} : settings), input.instance, displayName));
    if (statements.length === 1) await statements[0].run();
    else await db.batch(statements);
    return reply({ id: ids[0], count: ids.length }, 201);
  }
  const raid = await db.prepare('SELECT * FROM raids WHERE id = ?').bind(id).first();
  if (!raid) return reply({ error: 'Raid not found.' }, 404);
  const organizer = raid.owner === user;
  if ((!post && url.searchParams.has('logs')) || (post && input.action === 'logs-link')) return raidLogs(env,raid,url,input,organizer,reply);
  const settings = JSON.parse(raid.settings || '{}');
  const region = settings.team?.region ?? 'us';
  const ruleset = settings.team?.ruleset ?? 2;
  if(post && ['remove-team-rsvp','set-team-rsvp'].includes(input.action))return changeTeamRsvp(db,raid,user,input,reply);
  if(post && input.action==='update-roles')return updateRaidRoles(db,raid,user,reply);
  if(post && input.action==='add-team-signups')return addTeamSignups(db,raid,user,input.characters,reply);
  if (!post) {
    if (url.searchParams.has('reserveHistory')) return reserveHistory(db,raid,user,url.searchParams.get('reserveHistory'),reply);
    const signups = await db.prepare(`SELECT s.member, s.character, s.class_name, s.role, s.status, s.flyer_spec, s.group_no, s.assignment,
        r.readiness, COALESCE(r.readiness_note, '') AS readiness_note, r.reviewed_at
      FROM raid_signups s
      LEFT JOIN character_readiness r ON r.region = ? AND r.ruleset = ?
        AND r.character = trim(s.character) AND r.class_name = s.class_name
      WHERE s.raid_id = ? ORDER BY s.character COLLATE NOCASE`).bind(region, ruleset, id).all();
    const mine = signups.results.find(row => row.member === user);
    const participant = organizer || Boolean(mine);
    const profiles = participant && url.searchParams.has('armory') ? await linkedRosterProfiles(db,id) : new Map();
    const prep = participant && url.searchParams.has('prep') ? await prepTasks(db,id) : [];
    const roster = signups.results.map(({ member, readiness, ...row }) => ({
      ...row, readiness: JSON.parse(readiness || '{}'), ...(organizer ? { member, flyer_guest: member.startsWith('flyer:') } : {}), ...(profiles.has(member) ? { armorySlug: profiles.get(member).slug ?? undefined, spec: profiles.get(member).spec } : {}),
    }));
    const reserveRows = await raidReserves(db,id,true);
    const myReserveItems = reserveRows.find(row=>row.key === 'member:'+user)?.items ?? [];
    const reserves = organizer ? reserveRows : reserveRows.map(({key,...row})=>row);
    const { owner, ...event } = raid;
    return reply({ event: { ...event, settings }, organizer, roster, teamChoices:organizer && settings.team?.id ? await raidTeamChoices(db,id) : [], prep, reserves, lootItems: await raidLoot(db,raid), pendingReserves: organizer ? await pendingGuestReserves(db,id) : [], myReserveItems, mine: mine ? { character: mine.character, class_name: mine.class_name, role: mine.role, status: mine.status } : null });
  }
  if (input.action === 'quick-signup') {
    if (typeof input.joined !== 'boolean') return reply({ error: 'Invalid sign-up.' }, 400);
    const now = new Date().toISOString();
    if (raid.state !== 'Open' || raid.starts_at <= now) return reply({ error: 'Sign-ups are closed for this raid.' }, 409);
    if (input.joined) {
      const name = clean(input.character, 61);
      const saved = await db.prepare(`SELECT name, class_name, role, spec FROM armory_links WHERE member = ?1 AND name = ?2 COLLATE NOCASE
        UNION ALL SELECT name, class_name, role, spec FROM raid_characters WHERE member = ?1 AND name = ?2 COLLATE NOCASE LIMIT 1`).bind(user,name).first();
      if (!saved || !raidClasses.includes(saved.class_name) || !raidRoles.includes(saved.role)) {
        return reply({ error: 'Choose an active character with a raid role.' }, 400);
      }
      const spec = armorySpecs[saved.class_name]?.find(([name])=>name === input.spec);
      if (input.spec !== undefined && !spec) return reply({error:'Choose a specialization for this class.'},400);
      const role = spec && spec[0] !== saved.spec ? spec[1] : saved.role;
      await saveRaidSignup(db, raid, settings, user, {
        character: saved.name, className: saved.class_name, role, status: 'Going', flyerSpec: spec?.[0] || saved.spec || null, quick: true,
      });
    } else {
      await db.prepare(`UPDATE raid_signups SET status = 'Declined', group_no = NULL WHERE raid_id = ?1 AND member = ?2
        AND EXISTS (SELECT 1 FROM raids WHERE id = ?1 AND state = 'Open' AND starts_at > ?3)`).bind(id,user,now).run();
    }
    const result = await db.prepare(`SELECT state, starts_at, (SELECT status FROM raid_signups WHERE raid_id = ?1 AND member = ?2) AS my_status,
      (SELECT COUNT(*) FROM raid_signups WHERE raid_id = ?1 AND status = 'Going') AS signups FROM raids WHERE id = ?1`).bind(id,user).first();
    if (!result || result.state !== 'Open' || result.starts_at <= new Date().toISOString()) {
      return reply({ error: 'Sign-ups are closed for this raid.' }, 409);
    }
    const {my_status, signups} = result;
    return reply({my_status, signups, joined: Boolean(my_status && my_status !== 'Declined')});
  }
  if (['reserve-instance','reserve-loot-table'].includes(input.action)) return changeRaidLoot(db,raid,user,input,reply);
  if (typeof input.action === 'string' && input.action.startsWith('reserve-')) return changeReserves(db,raid,user,input,reply);
  if (input.action === 'delete') {
    if (!organizer) return reply({ error: 'Only the raid organizer can delete this raid.' },403);
    const sql = settings.teamSchedule?.id
      ? "UPDATE raids SET state='Cancelled', settings=json_remove(settings,'$.teamSchedule.removed') WHERE id=? AND owner=?"
      : 'DELETE FROM raids WHERE id = ? AND owner = ?';
    const result = await db.prepare(sql).bind(id,user).run();
    return result.meta.changes ? reply({ ok:true }) : reply({ error:'Raid not found.' },404);
  }
  if (typeof input.action === 'string' && input.action.startsWith('prep-')) {
    if (!organizer) return reply({ error:'Only the raid organizer can manage preparation.' },403);
    return changePrep(db,id,input,reply);
  }
  if (['state', 'review', 'assignment'].includes(input.action)) {
    if (!organizer) return reply({ error: 'Only the raid organizer can do this.' }, 403);
    if (input.action === 'state') {
      if (!['Open', 'Locked', 'Cancelled'].includes(input.state)) return reply({ error: 'Invalid raid state.' }, 400);
      await db.prepare('UPDATE raids SET state = ? WHERE id = ?').bind(input.state, id).run();
    } else if (input.action === 'assignment') {
      await db.prepare('UPDATE raid_signups SET assignment = ? WHERE raid_id = ? AND member = ?').bind(clean(input.assignment, 160), id, clean(input.member, 250)).run();
    } else {
      if (!['Going', 'Bench', 'Waitlist', 'Declined'].includes(input.status)) return reply({ error: 'Invalid review status.' }, 400);
      await db.prepare("UPDATE raid_signups SET status = ?, group_no = CASE WHEN ? = 'Going' THEN group_no ELSE NULL END WHERE raid_id = ? AND member = ?").bind(input.status, input.status, id, clean(input.member, 250)).run();
    }
    return reply({ ok: true });
  }
  if (input.action === 'readiness') {
    if (!organizer) return reply({ error: 'Only the raid organizer can review readiness.' }, 403);
    const member = clean(input.member, 250);
    const character = clean(input.character, 61);
    const checks = Object.fromEntries(readinessChecks.map(([key]) => [key, input.checks?.[key]]));
    if (!member || !character || Object.values(checks).some(value => !readinessValues.includes(value))) {
      return reply({ error: 'Select a valid status for each check.' }, 400);
    }
    const className = input.className ?? null;
    const result = await db.prepare(`INSERT INTO character_readiness (region, ruleset, character, class_name, readiness, readiness_note, reviewed_at)
      SELECT ?, ?, trim(s.character), s.class_name, ?, ?, ?
      FROM raid_signups s JOIN raids ON raids.id = s.raid_id
      WHERE s.raid_id = ? AND raids.owner = ? AND s.member = ? AND s.character = ? AND (? IS NULL OR s.class_name = ?)
      ON CONFLICT (region, ruleset, character, class_name) DO UPDATE SET readiness = excluded.readiness,
        readiness_note = excluded.readiness_note, reviewed_at = excluded.reviewed_at`)
      .bind(region, ruleset, JSON.stringify(checks), clean(input.note, 400), new Date().toISOString(), id, user, member, character, className, className).run();
    if (!result.meta.changes) return reply({ error: 'This sign-up changed. Reopen the raid before reviewing.' }, 409);
    return reply({ ok: true });
  }
  if (input.action === 'save-groups') {
    if (!organizer) return reply({ error: 'Only the raid organizer can assign groups.' }, 403);
    const changes = input.changes;
    const validGroup = group => group === null || (Number.isInteger(group) && group >= 1 && group <= raid.size / 5);
    if (!Array.isArray(changes) || !changes.length || changes.some(change =>
      !change || typeof change.member !== 'string' || !change.member || change.member.length > 250 ||
      !validGroup(change.group) || !validGroup(change.previous)) ||
      new Set(changes.map(change => change.member)).size !== changes.length) {
      return reply({ error: 'Invalid group changes.' }, 400);
    }
    const result = await db.prepare(`WITH moves AS MATERIALIZED (
        SELECT json_extract(value, '$.member') AS member, json_extract(value, '$.group') AS target,
          json_extract(value, '$.previous') AS previous FROM json_each(?1)
      ), allowed AS MATERIALIZED (
        SELECT 1 FROM raids WHERE id = ?2 AND state <> 'Cancelled' AND size = ?3
        AND NOT EXISTS (
          SELECT 1 FROM moves m LEFT JOIN raid_signups s ON s.raid_id = ?2 AND s.member = m.member
          WHERE s.member IS NULL OR s.status <> 'Going' OR s.group_no IS NOT m.previous
        )
        AND NOT EXISTS (
          SELECT 1 FROM (
            SELECT CASE WHEN m.member IS NOT NULL THEN m.target ELSE s.group_no END AS destination
            FROM raid_signups s LEFT JOIN moves m ON s.member = m.member
            WHERE s.raid_id = ?2 AND s.status = 'Going'
          ) WHERE destination IS NOT NULL GROUP BY destination HAVING COUNT(*) > 5
        )
      )
      UPDATE raid_signups AS s SET group_no = (SELECT target FROM moves WHERE member = s.member)
      WHERE s.raid_id = ?2 AND s.member IN (SELECT member FROM moves) AND EXISTS (SELECT 1 FROM allowed)`)
      .bind(JSON.stringify(changes), id, raid.size).run();
    if (!result.meta.changes) return reply({ error: 'The groups or sign-ups changed, or a group would have more than five players. Reload the event and try again.' }, 409);
    return reply({ ok: true });
  }
  if (input.action === 'assign') {
    if (!organizer) return reply({ error: 'Only the raid organizer can assign groups.' }, 403);
    const group = input.group === null ? null : Number(input.group);
    const member = clean(input.member, 250);
    if (!member || (group !== null && (!Number.isInteger(group) || group < 1 || group > raid.size / 5))) return reply({ error: 'Invalid assignment.' }, 400);
    const result = await db.prepare(`UPDATE raid_signups SET group_no = ? WHERE raid_id = ? AND member = ? AND status = 'Going'
      AND (? IS NULL OR (SELECT COUNT(*) FROM raid_signups WHERE raid_id = ? AND group_no = ? AND member <> ?) < 5)`)
      .bind(group, id, member, group, id, group, member).run();
    if (!result.meta.changes) return reply({ error: 'Group is full or the signup is no longer going.' }, 409);
    return reply({ ok: true });
  }
  if (input.action !== 'signup') return reply({ error: 'Unknown action.' }, 400);
  const character = clean(input.character, 61);
  if (!character || !raidClasses.includes(input.className) || !raidRoles.includes(input.role) || !raidStatuses.includes(input.status)) {
    return reply({ error: 'Enter a character, class, role, and RSVP.' }, 400);
  }
  const result = await saveRaidSignup(db, raid, settings, user, { character, className: input.className, role: input.role, status: input.status });
  if (!result.meta.changes) return reply({ error: 'Sign-ups are closed for this raid.' }, 409);
  return reply({ ok: true });
}

const page = String.raw`<!doctype html>
<html lang="en" data-bs-theme="dark"><head><meta charset="utf-8">${publicThemeScript}<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Solstice Guild</title>
${solsticeFavicon}
<style>
:root{color-scheme:dark;--bg:#000000;--panel:#141518;--raised:#141518;--line:#292c30;--muted:#d4ad72;--ink:#ffffff;--gold:#d4ad72}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 var(--site-font)}
main{max-width:1280px;margin:auto;min-height:100vh;background:#141518;border-inline:1px solid #141518}
h1,h2,p{margin:0}h2{font-size:18px}a{color:var(--gold)}small,footer,p{color:var(--muted)}
button,input,select{font:inherit;color:inherit;background:#141518;border:1px solid var(--line);border-radius:3px;padding:8px 11px}
button,summary{cursor:pointer}button:hover,summary:hover{border-color:var(--gold)}button:disabled{opacity:.45;cursor:default}
:focus-visible{outline:2px solid var(--gold);outline-offset:2px}label{display:block;font-weight:600;margin-bottom:5px}
.masthead{display:flex;align-items:center;gap:11px;padding:12px 22px;background:var(--raised);border-bottom:1px solid #000000}
.crest{width:37px;flex:none;color:var(--gold)}.masthead strong{display:block;text-transform:uppercase;font-size:17px;letter-spacing:.12em;line-height:1.1}
.masthead small{font-size:10px;text-transform:uppercase;letter-spacing:.13em}
.guild-nav{display:flex;background:#141518;border-bottom:1px solid #000000;padding-inline:14px}
.guild-nav button{border:0;border-radius:0;border-inline-end:1px solid #000000;padding:9px 15px;background:transparent;font-weight:700;font-size:13px}
.guild-nav [aria-pressed=true]{color:var(--gold);box-shadow:inset 0 -2px var(--gold);background:#141518}
.character-review-tabs button{background:transparent;border:1px solid transparent;padding:7px 12px;font-weight:700}
.character-review-tabs button:hover{background:var(--hover);border-color:var(--line)}
.hero{position:relative;display:grid;grid-template-columns:1fr auto;gap:24px;align-items:end;padding:30px 24px;border-bottom:1px solid #433723;background:radial-gradient(ellipse at 90% -40%,#433723 0%,transparent 67%),linear-gradient(115deg,#141518,#141518 72%);isolation:isolate;overflow:hidden}
.hero::before{content:"";position:absolute;inset:0;z-index:-1;background:repeating-linear-gradient(132deg,transparent 0 23px,#ffffff08 24px,transparent 25px 36px);mask-image:linear-gradient(90deg,transparent 25%,#000)}
.eyebrow{color:var(--gold);font-size:11px;font-weight:800;letter-spacing:.13em;text-transform:uppercase}
.hero h1{font-size:clamp(29px,5vw,46px);letter-spacing:-.035em;line-height:1.05;margin:6px 0 9px}
.hero-stats{display:flex;gap:1px;border:1px solid #433723;background:#433723;border-radius:4px;overflow:hidden}
.hero-stats div{padding:9px 13px;background:#141518;min-width:105px}.hero-stats span{display:block;color:var(--muted);font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em}.hero-stats strong{color:var(--ink);font-size:15px;white-space:nowrap}
.board{margin:16px 16px 0;background:var(--panel);border:1px solid var(--line);border-radius:4px}
.guild-app #auctionPanel{margin-bottom:24px}
.guild-app #marketFooter{padding:20px 24px;gap:12px 24px}
.auction-toolbar,.toolbar{display:flex;align-items:end;gap:8px;flex-wrap:wrap;padding:10px;background:var(--raised);border-bottom:1px solid var(--line)}
#searchForm:has(#marketDealsToggle[aria-pressed=true]) :is(#query,.filters,.search-button){display:none}
#marketDealsToggle[aria-pressed=true]{color:var(--accent);border-color:var(--accent)}
.market-deals-heading{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
.market-deals-nav{display:flex;gap:4px;flex-wrap:wrap}
.gold-charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:12px;margin:0 0 14px}
.gold-chart{margin:0;min-width:0;padding:12px;background:var(--field);border:1px solid var(--line)}
.gold-chart figcaption{font-weight:700;margin-bottom:8px}
.gold-chart ol{list-style:none;padding:0;margin:0;display:grid;gap:7px}
.gold-chart li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 8px;font-size:12px}
.gold-chart-value{font-variant-numeric:tabular-nums}
.gold-chart-track{grid-column:1/-1;height:5px;background:var(--raised);position:relative}
.gold-chart-track i{position:absolute;top:0;bottom:0;left:var(--bar-start,0%);width:var(--bar-size);background:var(--accent)}
.gold-chart-track[data-direction="up"] i{background:#02bc9c}
.gold-chart-track[data-direction="down"] i{background:#fa9ab2}
.gold-chart-track[data-direction]::after{content:"";position:absolute;left:var(--bar-zero);top:0;bottom:0;border-left:1px solid var(--muted)}
.weekly-gold-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,430px),1fr));gap:14px}
.weekly-gold-grid>section{min-width:0;border:1px solid var(--line);background:var(--field)}
.weekly-gold-grid h3{margin:0;padding:8px 10px;font-size:14px}
.weekly-gold-grid .market-scroll{max-block-size:19rem}
.weekly-market-hours{margin-top:14px;border:1px solid var(--line);background:var(--field)}
.weekly-market-hours h3{margin:0;padding:8px 10px;font-size:14px}
.weekly-market-hours .market-scroll{max-block-size:25rem;font-variant-numeric:tabular-nums}
.weekly-gold-links{display:flex;flex-wrap:wrap;gap:8px 16px;padding:10px 0}
.weekly-gold-links p{flex-basis:100%}
.market-deals-nav [aria-pressed=true]{color:var(--gold);border-color:var(--accent);background:var(--field)}
.market-deals-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:14px 0}
.market-deals-stats div{min-width:0;border:1px solid var(--line);padding:9px 11px;background:var(--field)}
.market-deals-stats dt{color:var(--muted);font-size:11px;letter-spacing:.055em;text-transform:uppercase}
.market-deals-stats dd{margin:4px 0 0;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums}
.market-deals-controls{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.market-deals-controls label{margin:0;display:flex;align-items:center;gap:8px}
@media(max-width:760px){.market-deals-stats{gap:4px}.market-deals-stats div{padding:6px}.market-deals-stats dd{font-size:13px}.market-deals-nav button{min-height:44px}}
.guild-roster-directory{margin-top:14px}
.auction-toolbar{align-items:center}.auction-toolbar input{flex:1;min-width:125px}.market-tag{padding:7px 9px;border:1px solid var(--line);border-radius:3px;font-weight:700;white-space:nowrap;font-size:12px}
.search{flex:1;min-width:200px}.search input{width:100%}.search-button{background:var(--gold);color:#000000;font-weight:800;min-width:90px;border-color:var(--gold)}.search-button:hover{background:#d4ad72}
.filters{position:relative}.filters summary{padding:7px 10px;background:#141518;border:1px solid var(--line);border-radius:3px;white-space:nowrap}.filters>div{position:absolute;right:0;top:calc(100% + 5px);z-index:2;background:var(--raised);border:1px solid var(--line);padding:10px;border-radius:3px}
.auction-layout{display:grid;grid-template-columns:164px minmax(0,1fr);min-height:420px}
.categories{background:#141518;border-right:1px solid var(--line);padding:10px 8px}
.categories h2{font-size:11px;text-transform:uppercase;letter-spacing:.09em;color:var(--muted);margin:3px 5px 9px}
#category{display:grid;gap:3px}.categories button{width:100%;text-align:left;padding:5px 8px;background:var(--raised);font-size:13px}.categories button[aria-pressed=true]{background:#141518;color:var(--gold);border-color:#786345}
.results{min-width:0}.status,.pager{padding:10px 13px}.status{font-size:12px}.scroll{overflow:auto}
table{border-collapse:collapse;width:100%;white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}
th,td{padding:7px 12px;border-top:1px solid #292c30}th{background:#141518;color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.035em}
td:first-child,th:first-child{text-align:left}tbody tr:nth-child(even){background:#141518}tbody tr:hover{background:#141518}
td button{border:0;padding:0;color:var(--ink);background:none;text-align:left}td button:hover{color:var(--gold);text-decoration:underline}.price{color:var(--gold)}
.pager{display:flex;align-items:center;gap:12px;border-top:1px solid var(--line)}footer{padding:14px 16px;font-size:12px}
dialog{max-width:540px;width:calc(100% - 34px);border:1px solid var(--line);border-radius:4px;padding:20px;background:var(--panel);color:var(--ink)}
#raidDetailTeam .team-rsvp-list{max-height:60vh;overflow:auto;margin-top:12px}
#raidDetailTeam .team-member-row{padding:7px 0}
#raidDetailTeam .team-member-fields small{padding:3px 6px}
#raidDetailTeam .team-rsvp-main{background:var(--theme-warning-bg-subtle);color:var(--theme-warning-text-emphasis);border-radius:5px}
#raidDetailTeam .team-member-fields button{min-height:28px;padding:4px 9px;font-size:12px}
dialog::backdrop{background:#000b}dialog form{float:right}.history{display:grid;grid-template-columns:1fr 1fr;gap:12px}.metric{border-top:1px solid var(--line);padding:10px 0}.metric strong{display:block;color:var(--gold);margin-top:5px}
.craft-section{padding:13px}.craft-section p{margin-top:4px}.toggle{margin:0;padding:8px 0}.positive{color:#67d7c4}.negative{color:#fa9ab2}details ul{margin:8px 0;padding-left:20px;white-space:normal}
@media(max-width:640px){.hero{grid-template-columns:1fr;gap:14px;padding:19px 14px}.hero-stats{justify-self:start}.hero-stats div{min-width:0}.masthead{padding-inline:14px}.board{margin:10px 8px 0}.auction-layout{grid-template-columns:1fr}.categories{border-right:0;border-bottom:1px solid var(--line)}#category{display:flex;overflow:auto;padding-bottom:4px}.categories button{width:auto;flex:none}}

.profession-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:8px;margin-top:14px}
.profession-grid button{display:grid;justify-items:center;gap:8px;padding:12px 5px;color:var(--ink);background:#141518;font-size:12px;font-weight:700}
.profession-grid button[aria-pressed=true]{background:#141518;border-color:var(--gold);color:var(--gold)}
.profession-grid svg{width:37px;height:37px;padding:6px;border:1px solid #433723;border-radius:5px;background:radial-gradient(circle at top,#433723,#141518);color:var(--gold)}
.market-scroll{max-block-size:min(62vh,36rem);overflow:auto;scrollbar-gutter:stable;background:var(--panel);border-block:1px solid var(--line)}
.guild-app .market-scroll :is(th,td){padding:5px 10px;border-top:0;border-bottom:1px solid var(--line)}
.guild-app .market-scroll thead th,.recipe-columns{position:sticky;top:0;z-index:1;background:var(--raised);color:var(--muted);font-size:11px;font-weight:700;letter-spacing:.075em;text-transform:uppercase}
.guild-app .market-scroll .item-icon{width:20px;height:20px}
.guild-app .market-scroll :is(th,td:first-child){white-space:normal;overflow-wrap:anywhere}
.guild-app .market-scroll tbody tr:nth-child(even){background:transparent}
.guild-app .market-scroll tbody tr:hover,.guild-app .recipe-card summary:hover{background:var(--hover)}
.recipe-list{min-width:0}
.guild-app #craftRows .recipe-card{border:0;border-bottom:1px solid var(--line);border-radius:0;background:transparent}
.recipe-columns,.guild-app #craftRows .recipe-card summary{display:grid;grid-template-columns:minmax(0,1fr) repeat(3,8.6rem) 3.5rem 12px;gap:8px;align-items:center;padding:5px 10px;list-style:none}
.recipe-columns{border-bottom:1px solid var(--line)}
.recipe-columns span:not(:first-child),.recipe-metric{text-align:right}
.recipe-card summary strong{min-width:0;font-weight:600;overflow-wrap:anywhere}
.recipe-card summary::-webkit-details-marker{display:none}
.recipe-card summary::after{content:"▾";color:var(--gold);text-align:center}
.recipe-card[open] summary::after{transform:rotate(180deg)}
.recipe-metric{font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap}
.recipe-metric small{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.recipe-card ul{border-top:1px solid var(--line);margin:0;padding:8px 12px 8px 29px;color:var(--muted)}.recipe-card p,.recipe-list>p{padding:8px 12px}
.coin-value,.coin-part{display:inline-flex;align-items:center;gap:.2em;white-space:nowrap;font-variant-numeric:tabular-nums}
.coin-value{gap:.42em;justify-self:end}
.coin{display:inline-block;width:.76em;height:.76em;border-radius:50%;border:1px solid var(--coin-edge);background:radial-gradient(circle at 36% 29%,var(--coin-light) 0%,var(--coin-face) 47%,var(--coin-edge) 100%);box-shadow:inset 0 0 0 1px #fff2;flex:none}
.coin-gold{--coin-light:#d4ad72;--coin-face:#d4ad72;--coin-edge:#786345}
.coin-silver{--coin-light:#f6f7fb;--coin-face:#d4ad72;--coin-edge:#6c757d}
.coin-copper{--coin-light:#d4ad72;--coin-face:#786345;--coin-edge:#786345}
@media(max-width:760px){
  .market-scroll{max-block-size:min(60vh,31rem)}
  .guild-app .market-scroll .mobile-table :is(td,th){padding:4px 0;border:0}
  .recipe-columns{display:none}
  .guild-app #craftRows .recipe-card summary{grid-template-columns:repeat(4,minmax(0,1fr)) 12px;gap:5px;padding:8px}
  .guild-app #craftRows .recipe-card summary strong{grid-column:1/-1}
  .guild-app #craftRows .recipe-card summary::after{grid-column:auto;justify-self:center}
  .recipe-metric{text-align:left;font-size:12px;white-space:normal}
  .recipe-metric small{position:static;width:auto;height:auto;overflow:visible;clip-path:none;display:block;font-size:9px;text-transform:uppercase}
  .recipe-metric .coin-value{flex-wrap:wrap;column-gap:.3em}
}
.category-group{display:grid;gap:3px}.subcategory-list{display:grid;gap:3px;padding:2px 0 3px 12px}.subcategory-list button{font-size:12px;background:#141518}
.category-group[aria-expanded=false] .subcategory-list{display:none}
@media(max-width:640px){.category-group{flex:none;align-content:start}.subcategory-list{padding-left:0}}
.item-label{display:inline-flex;align-items:center;gap:7px;vertical-align:middle}
.item-icon{display:inline-grid;place-items:center;position:relative;width:25px;height:25px;flex:none;border:1px solid #6c757d;border-radius:4px;background:#141518;color:#d4ad72}
.item-icon::before{content:"";font-size:14px}.item-icon img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:3px}

.item-label[href]{text-decoration:none}.item-label[href]:hover,.item-label[href]:focus-visible{text-decoration:underline}

[hidden]{display:none!important}
.readiness-invite{display:flex;width:min(100%,560px);margin:0 0 14px;gap:0}.guild-app .readiness-invite input{flex:1;min-width:0;color:var(--muted);background:var(--field);border-radius:8px 0 0 8px}.guild-app .readiness-invite button{flex:none;min-width:76px;border-inline-start:0;border-radius:0 8px 8px 0}
.raid-shell{display:grid;grid-template-columns:190px minmax(0,1fr);min-height:580px;background:radial-gradient(at top right,#141518,#101113 55%);color:#f6f7fb}.raid-sidebar{padding:18px 10px;border-right:1px solid #292c30;background:#101113}.raid-sidebar button{display:block;width:100%;text-align:left;margin:5px 0;background:transparent;border-color:transparent}.raid-sidebar button[aria-current=true]{background:#292c30;color:#9ddbed}.raid-content{padding:22px clamp(12px,3vw,36px);min-width:0}.raid-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}.raid-heading h2{font-size:26px}.raid-primary{display:inline-block;background:#e7e9eb;color:#141518;border:0;font-weight:750;padding:8px 12px;border-radius:5px;text-decoration:none}.raid-card,.raid-stats>div{background:#141518;border:1px solid #292c30;border-radius:7px;padding:14px;margin:10px 0}.raid-card h3{margin:0 0 8px}.raid-form label{margin:9px 0}.raid-form label :is(input,select,textarea){display:block;width:100%;margin-top:4px;background:#101113;border-color:#6c757d}.raid-form textarea{min-height:70px;color:inherit;font:inherit;padding:8px}.raid-form{max-width:740px}.raid-actions,.raid-steps{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.raid-actions input{flex:1;min-width:120px}.raid-steps span{flex:1;border-bottom:2px solid #6c757d;padding:6px}.raid-steps span[aria-current=step]{border-color:#67d7c4;color:#9ddbed}.raid-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px}.raid-stats strong{display:block;color:#9ddbed}.raid-stats>div{margin:4px 0}.raid-row{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;border-top:1px solid #292c30;padding:9px 0}.raid-row button{background:transparent}.raid-row small{display:block}.raid-shell p{color:#d4ad72}.raid-content #raidMessage{margin:8px 0}
@media(max-width:680px){.raid-shell{grid-template-columns:1fr}.raid-sidebar{display:flex;flex-wrap:wrap;align-items:center;gap:5px;border-right:0;border-bottom:1px solid #292c30}.raid-sidebar button{width:auto}.raid-sidebar .eyebrow{width:100%}}
.raid-form .raid-check input{display:inline-block;width:auto;margin:0 6px 0 0}.raid-row .raid-actions{margin:0}.raid-row input{max-width:230px}.guild-account{margin-left:auto;display:flex;align-items:center;gap:8px;padding-right:8px}.guild-account form{margin:0}.guild-account button{white-space:nowrap}.guild-account span{max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .record-copy{white-space:pre-wrap;overflow-wrap:anywhere}
.loot-history-graph{list-style:none;padding:0;margin:12px 0;display:grid;gap:8px}
.loot-history-graph li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 10px;font-size:13px;overflow-wrap:anywhere}
.loot-history-graph progress{grid-column:1/-1;width:100%;height:8px;accent-color:var(--accent)}
.guild-chat-header,.guild-chat-meta{display:flex;align-items:center;gap:12px}
.guild-chat-header{justify-content:space-between}
.guild-chat-status,.guild-chat-meta time{color:var(--muted);font-size:.85rem}
.guild-chat-feed{list-style:none;padding:0;margin:12px 0 0;max-height:min(65vh,680px);overflow:auto;overscroll-behavior:contain}
.guild-chat-message{padding:12px 14px;border-top:1px solid var(--line)}
.guild-chat-meta{flex-wrap:wrap}
.guild-chat-meta strong{color:var(--gold)}
.guild-chat-message p{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:4px}

#auctionFilters .auction-filter-menu{display:grid;gap:10px;width:min(260px,calc(100vw - 48px));box-sizing:border-box;z-index:12;border-radius:8px;box-shadow:0 6px 20px #0008}
#auctionFilters fieldset{margin:0;padding:0;border:0;min-width:0}
#auctionFilters legend{margin-bottom:5px;font-weight:700}
#auctionFilters :is(.auction-rarities,.auction-level-range){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
#auctionFilters input[type=checkbox]{width:auto;min-width:0;flex:none;accent-color:var(--accent)}
#auctionFilters input[type=number]{display:block;min-width:0;width:100%;box-sizing:border-box}
@media(max-width:640px){#searchForm{position:relative}#auctionFilters{position:static}#auctionFilters .auction-filter-menu{inset:auto 8px auto auto;top:100%}}

.guild-app #auctionResultsScroll th button { display:inline-flex; align-items:center; justify-content:inherit; padding:4px 0; min-height:0; background:transparent; color:inherit; border:0; box-shadow:none; font:inherit; letter-spacing:inherit; text-transform:inherit; cursor:pointer; }
.guild-app #auctionResultsScroll th button:hover,.guild-app #auctionResultsScroll th[aria-sort] button { color:var(--accent); }
#auctionResultsScroll th[aria-sort] button::after { content:''; margin-left:4px; border:4px solid transparent; }
#auctionResultsScroll th[aria-sort=ascending] button::after { border-top:0; border-bottom-color:currentColor; }
#auctionResultsScroll th[aria-sort=descending] button::after { border-bottom:0; border-top-color:currentColor; }
</style>
<script>const whTooltips = { colorLinks: false, iconizeLinks: false, renameLinks: false };</script>
${privacyScript}
<link rel="stylesheet" href="/assets/home.css?v=solstice-macwall-3"><link rel="stylesheet" href="/assets/theme.css?v=ca2e7921e1c32d2e" onerror="this.onerror=null;this.href='/assets/theme.css?v=ca2e7921e1c32d2e&amp;retry='+Date.now()"><link rel="stylesheet" href="/assets/recruitment.css?v=1"><link rel="stylesheet" href="/assets/soft-reserve.css?v=25"><script src="/assets/mobile-tables.js?v=1" defer></script></head><body class="guild-app"><main>
<div class="guild-topbar">
<nav class="guild-nav" aria-label="Guild tools"><div class="guild-nav-items" hidden><button id="raidTab" aria-pressed="false" hidden>Guild Hall</button></div></nav></div>
<section id="marketHero" class="hero guild-page-heading" aria-labelledby="marketTitle">
<div><div class="eyebrow">Guild tools · US Normal</div><h1 id="marketTitle">Auction <span class="title-accent">House</span></h1><p>Alliance listings and price history</p></div>
<div class="hero-stats" aria-label="Market snapshot"><div><span>Priced items</span><strong id="pricedItems">—</strong></div><div><span>Source scan</span><strong id="scanTime">—</strong></div><div><span>Refresh</span><strong>10 min</strong></div></div>
</section>
<section id="auctionPanel" class="board" aria-label="Market listings">
<form id="searchForm" class="auction-toolbar" role="search" aria-label="Auction House search">
<span class="market-tag">Listings</span>
<input id="query" type="search" aria-label="Item name or ID" placeholder="Search by item name or ID" autocomplete="off">
<details class="filters" id="auctionFilters"><summary id="auctionFilterSummary">Filter</summary><div class="auction-filter-menu">
<fieldset><legend>Rarity</legend><div class="auction-rarities"><label><input type="checkbox" name="auctionQuality" value="POOR"><span style="color:#aaa">Poor</span></label><label><input type="checkbox" name="auctionQuality" value="COMMON"><span style="color:#fff">Common</span></label><label><input type="checkbox" name="auctionQuality" value="UNCOMMON"><span style="color:#83df71">Uncommon</span></label><label><input type="checkbox" name="auctionQuality" value="RARE"><span style="color:#7ba7df">Rare</span></label><label><input type="checkbox" name="auctionQuality" value="EPIC"><span style="color:#c49aef">Epic</span></label><label><input type="checkbox" name="auctionQuality" value="LEGENDARY"><span style="color:#ffad58">Legendary</span></label><label><input type="checkbox" name="auctionQuality" value="ARTIFACT"><span style="color:#ebcf94">Artifact</span></label><label><input type="checkbox" name="auctionQuality" value="HEIRLOOM"><span style="color:#83d8db">Heirloom</span></label></div></fieldset>
<fieldset><legend>Required level</legend><div class="auction-level-range"><label>Min<input type="number" min="0" step="1" id="auctionMinLevel"></label><label>Max<input type="number" min="0" step="1" id="auctionMaxLevel"></label></div></fieldset>
<label><input type="checkbox" id="auctionExact"> Exact item name</label>
<label for="sort">Sort by</label><select id="sort"><option value="name-asc">Item · A–Z</option><option value="name-desc">Item · Z–A</option><option value="min-asc">Lowest buyout · low to high</option><option value="min-desc">Lowest buyout · high to low</option><option value="median-asc">Scan median · low to high</option><option value="median-desc">Scan median · high to low</option><option value="week-asc">7-day median · low to high</option><option value="week-desc">7-day median · high to low</option><option value="month-asc">30-day median · low to high</option><option value="month-desc">30-day median · high to low</option><option value="quantity-asc">Units listed · low to high</option><option value="quantity-desc">Units listed · high to low</option><option value="discount-desc">Biggest discount vs. 30d</option></select>
<button type="button" id="clearAuctionFilters">Clear filters</button></div></details>
<button type="submit" class="search-button">Search</button>
<button type="button" id="marketDealsToggle" aria-pressed="false" aria-controls="marketDeals">Market Deals</button>
</form>
<section id="marketDeals" class="craft-section" hidden aria-labelledby="marketDealsTitle">
<div class="market-deals-heading">
<h2 id="marketDealsTitle">Market Deals</h2>
<div class="market-deals-nav" role="group" aria-label="Deal type">
<button type="button" id="weeklyGoldTab" aria-pressed="true" aria-controls="weeklyGold">Weekly Gold Report</button>
<button type="button" id="auctionDealsTab" aria-pressed="false" aria-controls="auctionDeals">Below Median</button>
<button type="button" id="vendorDealsTab" aria-pressed="false" aria-controls="vendorFlips">Vendor Profit</button>
</div>
</div>
<section id="auctionDeals" hidden aria-label="Below-median auctions">
<dl class="market-deals-stats">
<div><dt>Matching items</dt><dd id="dealCount">—</dd></div>
<div><dt>Best unit savings</dt><dd id="dealSavings">—</dd></div>
<div><dt>Latest scan</dt><dd id="dealScan">—</dd></div>
</dl>
<div class="market-deals-controls">
<p id="dealStatus" class="status" role="status">Loading the auction snapshot…</p>
<label for="dealSort">Sort by <select id="dealSort"><option value="savings">Unit savings</option><option value="discount">Percent under median</option><option value="quantity">Units listed</option></select></label>
</div>
<div class="scroll market-scroll" tabindex="0" role="region" aria-label="Below-median results"><table data-mobile-summary="4"><thead><tr><th scope="col">Item</th><th scope="col">Min buyout</th><th scope="col">7-day median</th><th scope="col">Under</th><th scope="col">Unit savings</th><th scope="col">Listed</th></tr></thead><tbody id="auctionDealRows"></tbody></table></div>
<p class="status">Buyouts at least 20% below the 7-day median. Prices are per item and reflect the latest scan.</p>
</section>
<section id="weeklyGold" aria-label="Weekly Gold Report">
<div class="weekly-gold-links"><p id="weeklyGoldStatus" role="status">Loading the latest edition…</p><a id="weeklyGoldSource" href="https://ahledger.com/guides/gold/meta">AHledger Gold Meta</a><a href="https://ahledger.com/reports">Past Reports</a></div>
<dl class="market-deals-stats">
<div><dt>Biggest rise</dt><dd id="weeklyGoldRise">—</dd></div>
<div><dt>Best unit savings</dt><dd id="weeklyGoldSaving">—</dd></div>
<div><dt>Top craft margin</dt><dd id="weeklyGoldMargin">—</dd></div>
</dl>
<div class="gold-charts">
<figure class="gold-chart"><figcaption>Price moves vs. 7-day median</figcaption><ol id="goldMoversChart"></ol></figure>
<figure class="gold-chart"><figcaption>Best buys by savings per item</figcaption><ol id="goldBuysChart"></ol></figure>
<figure class="gold-chart"><figcaption>Estimated profit by profession</figcaption><ol id="goldCraftsChart"></ol></figure>
</div>
<div class="weekly-gold-grid">
<section aria-labelledby="GoldMoversTitle"><h3 id="GoldMoversTitle">Market Movers</h3><div class="scroll market-scroll" tabindex="0" role="region" aria-labelledby="GoldMoversTitle"><table data-mobile-summary="3"><thead><tr><th scope="col">Item</th><th scope="col">Min buyout</th><th scope="col">7-day median</th><th scope="col">Change</th></tr></thead><tbody id="GoldMoversRows"></tbody></table></div></section>
<section aria-labelledby="GoldBuysTitle"><h3 id="GoldBuysTitle">Best Buys</h3><div class="scroll market-scroll" tabindex="0" role="region" aria-labelledby="GoldBuysTitle"><table data-mobile-summary="2"><thead><tr><th scope="col">Item</th><th scope="col">Min buyout</th><th scope="col">Unit savings</th><th scope="col">Listed</th></tr></thead><tbody id="GoldBuysRows"></tbody></table></div></section>
<section aria-labelledby="GoldCraftsTitle"><h3 id="GoldCraftsTitle">Crafting Picks</h3><div class="scroll market-scroll" tabindex="0" role="region" aria-labelledby="GoldCraftsTitle"><table data-mobile-summary="3"><thead><tr><th scope="col">Recipe</th><th scope="col">Skill</th><th scope="col">Cost</th><th scope="col">Profit</th></tr></thead><tbody id="GoldCraftsRows"></tbody></table></div></section>
<section aria-labelledby="GoldFarmTitle"><h3 id="GoldFarmTitle">Materials to Farm</h3><div class="scroll market-scroll" tabindex="0" role="region" aria-labelledby="GoldFarmTitle"><table data-mobile-summary="1"><thead><tr><th scope="col">Material</th><th scope="col">Min buyout</th><th scope="col">7-day median</th><th scope="col">Listed</th></tr></thead><tbody id="GoldFarmRows"></tbody></table></div></section>
</div>
<section class="weekly-market-hours" aria-labelledby="weeklyMarketHoursTitle">
<h3 id="weeklyMarketHoursTitle">Market by Hour · US Normal Alliance</h3>
<div class="scroll market-scroll" tabindex="0" role="region" aria-labelledby="weeklyMarketHoursTitle"><table data-mobile-summary="2"><thead><tr><th scope="col">Hour (UTC)</th><th scope="col">Eastern Time</th><th scope="col">Price index</th><th scope="col">Listings index</th><th scope="col">Days sampled</th></tr></thead><tbody id="weeklyMarketHoursRows"><tr><td colspan="5">Loading hourly market data…</td></tr></tbody></table></div>
<p class="status">An average hour is 1.000. A lower price index means prices tended to be lower, while a higher listings index means more listings were available. Eastern times use the current daylight-saving offset. <a href="https://ahledger.com/timing?market=forever%2Fnormal%2Falliance%2Fus">Prices from AHledger</a></p>
</section>
<p id="weeklyGoldAuctionScan" class="status"></p>
<p class="status">Changes compare the latest buyout with the 7-day median. Craft margins include the Auction House cut. Farm picks compare listed prices for common materials.</p>
</section>
<section id="vendorFlips" hidden aria-label="Vendor profit opportunities">
<p>Compare the lowest unit buyout with the vendor payout. Check the current in-game price before buying.</p>
<p class="status" id="vendorFlipStatus" role="status"></p>
<div class="scroll market-scroll" tabindex="0" role="region" aria-label="Vendor flip results"><table data-mobile-summary="3"><thead><tr><th scope="col">Item</th><th scope="col">Lowest Buyout</th><th scope="col">Vendor Payout</th><th scope="col">Profit per Item</th></tr></thead><tbody id="vendorFlipRows"></tbody></table></div>
</section>
<p class="status"><a href="https://ahledger.com/">Prices from AHledger</a></p>
</section>
<div id="auctionListings" class="auction-layout">
<aside class="categories" aria-label="Auction House categories">
<h2>Categories</h2>
<div id="category"></div>
</aside>
<div class="results">

<div id="auctionResultsScroll" class="scroll market-scroll" tabindex="0" role="region" aria-label="Auction House results"><table><thead><tr><th scope="col"><button type="button" data-auction-sort="name">Item</button></th><th scope="col"><button type="button" data-auction-sort="min">Lowest buyout</button></th><th scope="col"><button type="button" data-auction-sort="median">Scan median</button></th><th scope="col"><button type="button" data-auction-sort="week">7-day median</button></th><th scope="col"><button type="button" data-auction-sort="month">30-day median</button></th><th scope="col"><button type="button" data-auction-sort="quantity">Units listed</button></th></tr></thead><tbody id="rows"></tbody></table></div>
<p class="status" id="status" role="status">Loading the market feed…</p>
<div class="pager"><button id="previous">Previous</button><small id="count"></small><button id="next">Next</button></div>
</div></div>
</section>
<section id="professionPanel" class="professions-page" aria-label="Professions" hidden>
<header class="tool-page-heading guild-page-heading"><div><p class="eyebrow">Guild tools · US Normal</p><h1>Professions</h1><p>Crafting costs and auction prices · Alliance</p></div><dl class="team-totals"><div><dt>Recipes</dt><dd id="totalCrafts">—</dd></div><div><dt>Profitable</dt><dd id="profitableCrafts">—</dd></div><div><dt>Materials</dt><dd id="totalMaterials">—</dd></div></dl></header>
<section class="profession-card profession-picker"><div id="professionGrid" class="profession-grid" role="group" aria-label="Crafting professions"></div></section>
<section class="profession-card profession-recipes"><header class="tool-card-heading"><h2 id="recipeHeading">Blacksmithing recipes</h2><small>Net sale reflects the 5% Auction House fee.</small></header>
<div class="toolbar profession-filters">
<div class="search"><label for="craftQuery">Search recipes and materials</label><input id="craftQuery" type="search" placeholder="Recipe or material name"></div>
<div><label for="craftSort">Sort by</label><select id="craftSort"><option value="profit">Profit</option><option value="cost">Cost</option><option value="name">Name</option><option value="skill">Skill</option></select></div>
<label class="toggle"><input id="profitable" type="checkbox"> Profitable only</label><button id="refreshCraft">Refresh</button>
</div>

<div class="market-scroll" tabindex="0" role="region" aria-labelledby="recipeHeading"><div class="recipe-columns" aria-hidden="true"><span>Recipe</span><span>Cost</span><span>Net sale</span><span>Profit</span><span>Skill</span></div><div id="craftRows" class="recipe-list"></div></div><div class="craft-foot"><span id="craftStatus" role="status">Loading recipes…</span><a href="https://ahledger.com" target="_blank" rel="noopener noreferrer">AHledger</a></div></section>
<section class="profession-card profession-materials"><header class="tool-card-heading"><h2 id="materialHeading">Materials on the Auction House</h2><small>Listed reagents used by the selected profession.</small></header>
<div class="scroll market-scroll" tabindex="0" role="region" aria-labelledby="materialHeading"><table><thead><tr><th scope="col">Material</th><th scope="col">Lowest unit buyout</th><th scope="col">Units listed</th><th scope="col">Recipes using it</th></tr></thead><tbody id="materialRows"></tbody></table></div></section>
</section>
<section id="raidHero" class="hero" hidden aria-labelledby="raidPlannerTitle">
<div><div class="eyebrow">Solstice Guild Tools</div><h1 id="raidPlannerTitle">Solstice Guild Hall</h1><p>Explore the guild roster, see profession coverage, and plan raids.</p></div>
<div class="hero-stats" aria-label="Guild realm"><div><span>Region</span><strong>US</strong></div><div><span>Ruleset</span><strong>Normal</strong></div><div><span>Faction</span><strong>Alliance</strong></div></div>
</section>
<section id="raidPanel" class="raid-shell" hidden aria-label="Guild Hall">
<aside class="raid-sidebar"><div class="nav-brand"><a class="brand guild-sidebar-brand" href="/" aria-label="Solstice home" title="Home">${solsticeLockup}</a><button id="navCompact" type="button" aria-label="Collapse sidebar" title="Collapse sidebar" aria-expanded="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg></button></div>
<button type="button" id="raidMenuToggle" aria-label="Guild Hall menu" aria-expanded="false" aria-controls="raidMenu">
<svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#menu-2"></use></svg>
<span id="raidMenuLabel">Guild Hall menu</span><svg class="tabler-icon raid-menu-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#chevron-down"></use></svg>
</button><div class="guild-character-control"><button type="button" id="guildCharacterTrigger" class="guild-character-switch" role="combobox" aria-label="Active character" aria-haspopup="listbox" aria-expanded="false" aria-controls="guildCharacterOptions" disabled><span id="guildCharacterIcon" aria-hidden="true"></span><span class="guild-character-caption">Playing as</span><span id="guildCharacterName">Loading characters…</span><svg class="tabler-icon guild-character-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#chevron-down"></use></svg></button><select id="guildCharacter" aria-hidden="true" tabindex="-1" hidden disabled><option value="">Loading characters…</option></select><div id="guildCharacterOptions" role="listbox" aria-label="Your characters" hidden></div></div>
<nav id="raidMenu" aria-label="Guild Hall"><div class="nav-caption">Guild Hall</div>
<button data-raid-view="guildDashboard" title="Overview" aria-label="Overview"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#layout-dashboard"></use></svg>Overview</button>
<button data-raid-view="calendar" title="Events" aria-label="Events"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#calendar-event"></use></svg>Events</button>
<button data-raid-view="characters" title="My characters" aria-label="My characters"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#user-circle"></use></svg>My characters</button>
<button hidden id="recruitmentNav" data-raid-view="recruitment" title="Recruitment" aria-label="Recruitment"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#users"></use></svg>Recruitment</button>
<div class="nav-caption">Raiding</div>
<button data-raid-view="raiding" title="Raid teams" aria-label="Raid teams"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#swords"></use></svg>Raid teams<svg class="tabler-icon raid-team-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#chevron-down"></use></svg></button>
<div id="raidTeamNavigation" role="group" aria-label="Raid team navigation" hidden></div>
<button data-raid-view="softReserves" type="button" title="Soft Reserves" aria-label="Soft Reserves"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#clipboard-list"></use></svg>Soft Reserves</button>
<a href="/gear-planner" class="guild-planner-link" title="Gear Planner" aria-label="Gear Planner"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#book"></use></svg>Gear Planner</a>
<div class="nav-caption">Tools</div>
<button id="professionTab" aria-pressed="false" title="Professions" aria-label="Professions"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#flask"></use></svg>Professions</button>
<button id="auctionTab" aria-pressed="false" title="Auction House" aria-label="Auction House"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#gavel"></use></svg>Auction House</button></nav></aside>
<header class="hall-toolbar"><div class="hall-location"><a href="/">Home</a><span aria-hidden="true">/</span><strong id="hallLocation">Overview</strong></div><div class="guild-account">${publicThemeButton}<div class="guild-discord-account"><button type="button" id="discordAccountTrigger" aria-label="Discord account" class="guild-discord-trigger" aria-expanded="false" aria-controls="discordAccountCard"><span class="guild-discord-icon-square"><svg class="tabler-icon guild-discord-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#brand-discord"></use></svg></span><span class="discord-identity"><small>Discord</small><span id="guildIdentity">Account</span></span><span class="guild-discord-status" role="img" aria-label="Signed in with Discord"></span><svg class="account-chevron" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m3 10 5-5 5 5"/></svg></button><section id="discordAccountCard" class="guild-discord-card" aria-label="Discord Account" hidden><header class="guild-discord-card-head"><span id="discordProfileAvatar" class="guild-discord-profile-avatar" aria-hidden="true">S</span><div><strong id="discordCardName">Discord</strong><small id="discordCardUsername"></small><p id="discordConnection">Connected</p></div></header><nav class="guild-discord-card-menu" aria-label="Account"><button data-raid-view="characters"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#user-circle"></use></svg>My characters</button><button data-raid-view="guildDashboard"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#shield"></use></svg>Overview</button><button data-raid-view="calendar"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#calendar-event"></use></svg>Events</button></nav><form method="post" action="/auth/logout"><button class="guild-signout" type="submit"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#logout"></use></svg>Sign out</button></form></section></div></div></header>
<div class="raid-content">
<header class="raid-heading guild-page-heading"><div><p class="eyebrow">Alliance Guild</p><h2 id="raidTitle" tabindex="-1">My sign-ups</h2><p id="raidSubtitle">World of Warcraft: Forever · US Normal Alliance</p></div><button id="newRaid" class="raid-primary"><svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#plus"></use></svg> New Raid</button></header>
<p id="raidMessage" role="status"></p><a id="raidSignIn" class="raid-primary" target="_top" hidden>Sign in</a>
<div id="raidDashboardControls" class="raid-dashboard-controls raid-card" hidden>
<label class="working-raid">Working Raid<select id="workingRaid" disabled><option>Loading raids…</option></select></label>
<nav class="raid-dashboard-tabs" aria-label="Raid Dashboard Views">
<button type="button" data-raid-tab="readiness">Readiness</button>
<button type="button" data-raid-tab="roster">Roster</button>
<button type="button" data-raid-tab="tonight">Tonight</button>
<button type="button" data-raid-tab="logs">Logs</button>
<button type="button" data-raid-tab="loot">Loot</button>
</nav>
</div>
<div id="readinessInvite" class="readiness-invite" role="group" aria-label="Raid invite" hidden><input id="readinessInviteLink" type="text" readonly aria-label="Raid invite link"><button id="copyReadinessInvite" type="button" aria-label="Copy raid link">Copy</button></div>
<div id="raidList"></div>
<dialog id="characterDialog" class="guild-character-dialog" aria-labelledby="characterDialogTitle"><header><h3 id="characterDialogTitle">Add character</h3><button type="button" id="closeCharacterDialog" aria-label="Close add character">Close</button></header><form id="characterForm" class="raid-form" hidden><label>Name<input name="name" required maxlength="30"></label><label>Class<select name="className"></select></label><label>Specialization<input name="spec" maxlength="30" placeholder="Optional"></label><label>Role<select name="role"></select></label><button class="raid-primary">Save character</button><p id="characterFormMessage" role="status"></p></form></dialog>
<form id="raidCreate" class="raid-card raid-form" hidden>
<div class="raid-steps"><span>1 · Raid details</span><span>2 · Schedule &amp; roster</span><span>3 · Review</span></div>
<div data-step="0"><label>Raid<select name="instance" required><option value="">Choose a raid</option>${Object.entries(raidInstances).map(([key,raid])=>`<option value="${key}">${raid.name} · ${raid.size} players</option>`).join('')}</select></label><label>Notes<textarea name="notes" maxlength="1000" placeholder="Loot rules, voice chat, and what to bring"></textarea></label></div>
<div data-step="1" hidden><div id="raidSchedulePicker"></div><input type="hidden" name="startsAt">
<small id="raidTimezone"></small><p id="raidSizeLabel"></p><input type="hidden" name="size" value="10"><label class="raid-check"><input name="repeatWeekly" type="checkbox"> Repeat weekly</label><label id="raidWeeksField" hidden>Number of weekly occurrences<input name="weeks" type="number" min="2" max="12" value="2"></label><div id="raidRoleSlots" class="raid-stats"></div><section id="raidGroupPlanner" class="group-plan" aria-label="Group Planner"></section></div>
<div data-step="2" hidden><div id="raidReview"></div>
<label class="raid-check"><input name="review" type="checkbox"> Organizer approval required</label>
<label class="raid-check"><input name="waitlist" type="checkbox"> Waitlist when a role or roster is full</label>
<p>Open raids are visible to all signed-in guild members.</p>
<label>Requirements<input name="requirements" maxlength="500" placeholder="Minimum level, gear, consumables"></label>
<label>Soft-reserve URL<input name="softReserve" type="url" maxlength="400" placeholder="https://…"></label>
<p>Link-only by default. Each signed-in player can RSVP with one character per raid.</p></div>
<div class="raid-actions"><button type="button" id="raidBack">Back</button><button type="button" id="raidNext" class="raid-primary">Continue</button><button id="raidSubmit" class="raid-primary" hidden>Create raid</button></div>
</form>
<div id="raidDetail" hidden>
<nav id="raidDetailTabs" class="raid-detail-tabs" aria-label="Raid management" hidden>
<a id="raidOverviewTab">Overview</a><a id="raidPlannerTab">Group Planner</a><a id="raidTeamTab">Raid Team</a><a id="raidLogsTab">Raid Logs</a>
</nav>
<div id="raidDetailOverview">
<div class="raid-card"><h3>Invite link</h3><div class="raid-actions"><input id="raidLink" readonly aria-label="Invite link"><button id="copyRaid" type="button">Copy link</button></div></div>
<div id="raidControls" class="raid-controls" role="group" aria-label="Raid actions"></div>
<div id="raidStats" class="raid-stats"></div>
<div id="raidRequirements" class="raid-card" hidden></div>
<div class="raid-event-summary">
<div class="raid-event-overview-main">
<div id="raidGroupSummary" class="raid-card"><h3>Raid groups</h3><div id="raidGroups" class="raid-stats"></div></div>
<div class="raid-card"><p class="eyebrow">Raid workspace</p><h3>Roster &amp; readiness</h3>
<div id="readinessSummary" class="raid-stats"></div><p class="readiness-caption">Character checks carry across raids. Counts cover players marked Going.</p>
<div class="roster-filters"><label>Find a character<input id="rosterSearch" type="search" placeholder="Name or class"></label>
<label>Role<select id="rosterRole"><option value="">All roles</option></select></label>
<label>Readiness<select id="rosterReadiness"><option value="">All readiness</option><option>Ready</option><option>Blocked</option><option>Unreviewed</option></select></label>
<label>Filter sign-ups<select id="rosterFilter"><option value="">All statuses</option><option>Going</option><option>Pending</option><option>Waitlist</option><option>Tentative</option><option>Bench</option><option>Declined</option></select></label></div><div id="raidRoster"></div></div>
</div>
<aside class="raid-event-overview-sidebar" aria-label="Raid overview sidebar">
<form id="raidSignup" class="raid-card raid-form">
<h3>Your RSVP</h3><label>Saved character<select id="signupCharacter"><option value="">Enter manually</option></select></label>
<label>Character<input name="character" required maxlength="61"></label><label>Class<select name="className"></select></label><label>Role<select name="role"></select></label><label>Status<select name="status"><option>Going</option><option>Tentative</option><option>Bench</option><option>Declined</option></select></label><button class="raid-primary">Save RSVP</button></form>
<div id="raidOverviewIssues"></div>
</aside></div>
</div>
<section id="raidDetailTeam" class="raid-card" aria-labelledby="raidTeamTab" hidden></section>
<section id="raidDetailLogs" aria-labelledby="raidLogsTab" hidden></section>
<section id="raidDetailPlanner" aria-labelledby="raidPlannerTab" hidden>
<div id="raidEventPlanner"></div>
</section>
</div>
</div></section>
<footer id="marketFooter"><a href="https://ahledger.com">Prices from AHledger</a> · Player-submitted scans · Feed checked every 10 minutes while open</footer>
<footer id="guildTermsFooter">${legalLinks}</footer>
<dialog id="detail"><form method="dialog"><button aria-label="Close details">Close</button></form><h2 id="detailTitle"></h2><div id="detailBody"></div></dialog>
<script>
const sharedToolMain = document.querySelector('#raidPanel > .raid-content');
const sharedRaidContent = document.createElement('div');sharedRaidContent.id = 'sharedRaidContent';
sharedRaidContent.append(...[...sharedToolMain.children].filter(node=>!node.classList.contains('planner-page')));
sharedToolMain.append(sharedRaidContent);
for (const id of ['marketHero','auctionPanel','professionPanel','marketFooter','guildTermsFooter']) sharedToolMain.append(document.getElementById(id));
const byId = id => document.getElementById(id);
const rows = byId('rows');
const status = byId('status');
const query = byId('query');
const sort = byId('sort');
const auctionSortHeaders = [...document.querySelectorAll('[data-auction-sort]')];
const detail = byId('detail');
const names = new Map();
const itemIcons = new Map();
const itemQualities = new Map();
const requiredLevels = new Map();
const qualityInputs = [...document.querySelectorAll('input[name="auctionQuality"]')];
const minLevel = byId('auctionMinLevel'), maxLevel = byId('auctionMaxLevel'), exactName = byId('auctionExact');
const itemCategories = new Map();
const itemSubcategories = new Map();
const subclassNames = {
  weapon: ['One-Handed Axes','Two-Handed Axes','Bows','Guns','One-Handed Maces','Two-Handed Maces','Polearms','One-Handed Swords','Two-Handed Swords','Warglaives','Staves',null,null,'Fist Weapons','Miscellaneous','Daggers','Thrown',null,'Crossbows','Wands','Fishing Poles'],
  armor: ['Miscellaneous','Cloth','Leather','Mail','Plate','Cosmetic','Shields','Librams','Idols','Totems'],
  container: ['Bags','Soul Bags','Herb Bags','Enchanting Bags','Engineering Bags','Gem Bags','Mining Bags','Leatherworking Bags','Inscription Bags','Tackle Boxes','Cooking Bags'],
  consumable: ['Consumables','Potions','Elixirs','Flasks','Scrolls','Food & Drink','Item Enhancements','Bandages','Other','Vantus Runes'],
  'trade-goods': ['Trade Goods','Parts','Explosives','Devices','Gems','Cloth','Leather','Metal & Stone','Cooking','Herbs','Elemental','Other','Enchanting','Materials','Item Enchantments','Weapon Enchantments','Inscription'],
  projectile: [null,null,'Arrows','Bullets'],
  quiver: [null,null,'Quivers','Ammo Pouches'],
  recipe: ['Books','Leatherworking','Tailoring','Engineering','Blacksmithing','Cooking','Alchemy','First Aid','Enchanting','Fishing','Jewelcrafting','Inscription'],
  miscellaneous: ['Junk','Reagents','Companion Pets','Holiday','Other','Mounts'],
};
const category = byId('category');
const auctionCategories = ${JSON.stringify(auctionCategories)};
const sidebarCategories = [
  ['', 'All categories'], ['weapon', 'Weapons'], ['armor', 'Armor'],
  ['container', 'Containers'], ['consumable', 'Consumables'], ['trade-goods', 'Trade Goods'],
  ['projectile', 'Projectiles'], ['recipe', 'Recipes'], ['quest', 'Quest Items'], ['miscellaneous', 'Miscellaneous'], ['wow-token','WoW Token'],
];
const browse = (${auctionBrowse.toString()})();
const itemLeaves = new Map();
const catalogBranches = new Map();
let selectedLeaf = '';
let selectedCategory = '';
let selectedSubclass = '';
const categoryGroups = new Map();
const categoryIcons = {'':'layout-dashboard',weapon:'swords',armor:'shield',container:'package',consumable:'flask','trade-goods':'hammer',projectile:'target','wow-token':'coins',recipe:'book',quest:'script',miscellaneous:'sparkles'};
for (const [id, title] of sidebarCategories) {
  const group = document.createElement('div');
  group.className = 'category-group';
  group.setAttribute('aria-expanded', 'false');
  const button = document.createElement('button');
  button.type = 'button';
  button.append(tablerIcon(categoryIcons[id]),document.createTextNode(title));
  const children = document.createElement('div');
  children.className = 'subcategory-list';
  button.addEventListener('click', () => {
    selectedLeaf = '';
    selectedCategory = id;
    selectedSubclass = '';
    renderCategories();
    pageIndex = 0;
    render();
  });
  group.append(button, children);
  categoryGroups.set(id, { group, button, children });
  category.append(group);
}

function renderCategories() {
  for (const [id, { group, button, children }] of categoryGroups) {
    const fixed = Object.keys(browse.tree[id] || {});
    const options = [...new Set([...fixed,...[...(catalogBranches.get(id) || [])].sort((a,b)=>a.localeCompare(b))])];
    const open = selectedCategory === id && options.length > 0;
    if (options.length) button.setAttribute('aria-expanded', String(open));
    group.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-pressed', String(selectedCategory === id && !selectedSubclass));
    children.replaceChildren();
    if (!open) continue;
    for (const subclass of options) {
      const option = document.createElement('button');
      option.type = 'button';
      option.textContent = subclass;
      option.setAttribute('aria-pressed', String(selectedSubclass === subclass && !selectedLeaf));
      option.addEventListener('click', () => {
        selectedSubclass = subclass;
        selectedLeaf = '';
        renderCategories();
        pageIndex = 0;
        render();
      });
      children.append(option);
      const leaves = browse.tree[id]?.[subclass];
      if (!leaves?.length) continue;
      option.setAttribute('aria-expanded',String(selectedSubclass === subclass));
      if (selectedSubclass !== subclass) continue;
      const nested = document.createElement('div');
      nested.className = 'subcategory-list';
      for (const leaf of leaves) {
        const entry = document.createElement('button');
        entry.type = 'button';
        entry.textContent = leaf;
        entry.setAttribute('aria-pressed',String(selectedLeaf === leaf));
        entry.addEventListener('click',()=>{
          selectedLeaf = leaf;
          pageIndex = 0;
          renderCategories();
          render();
        });
        nested.append(entry);
      }
      children.append(nested);
    }
  }
}

function listingCategory(itemId) {
  return itemCategories.get(itemId);
}
const format = new Intl.NumberFormat();
const pageSize = 40;
let items = [], scan = null, pageIndex = 0, loading = false, message = '', detailRequest = 0;
let lastFeedCheck = 0;
const refreshInterval = 10 * 60 * 1000;
let catalogState = 'Loading item names…';
renderCategories();
const professionTiles = ${JSON.stringify(professionTiles)};
let selectedProfession = professionTiles[0][0];
let craftData = null;
let craftRequest = 0;
const professionGrid = byId('professionGrid');
for (const [name, iconPath] of professionTiles) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-pressed', String(name === selectedProfession));
  button.append(professionIcon(name), name);
  button.addEventListener('click', () => {
    selectedProfession = name;
    for (const tile of professionGrid.children) tile.setAttribute('aria-pressed', String(tile === button));
    byId('recipeHeading').textContent = name + ' recipes';
    loadCrafts();
  });
  professionGrid.append(button);
}

let vendorFlipTimer;
let vendorFlipPending = false;
const vendorPanel = byId('vendorFlips');
const dealsPanel = byId('marketDeals');
const dealsToggle = byId('marketDealsToggle');
const auctionDeals = byId('auctionDeals');
const weeklyGold = byId('weeklyGold');
let dealType = 'weekly';
function vendorFlipsVisible() {
  return !dealsPanel.hidden && !vendorPanel.hidden && !byId('auctionPanel').hidden;
}
async function refreshVendorFlips() {
  if (!vendorFlipsVisible() || vendorFlipPending) return;
  clearTimeout(vendorFlipTimer);
  vendorFlipPending = true;
  const status = byId('vendorFlipStatus');
  if (!status.textContent) status.textContent = 'Loading the auction snapshot…';
  let delay = 5000;
  try {
    const response = await fetch('/api/vendor-flips',{method:'POST'});
    if (!response.ok) throw new Error(await response.text());
    const data = await response.json();
    const rows = byId('vendorFlipRows');
    rows.replaceChildren();
    for (const flip of data.flips) {
      const row = rows.insertRow();
      const name = itemLabel(flip.id, flip.name);
      name.href = 'https://ahledger.com/items/'+flip.id;
      name.removeAttribute('target');
      row.insertCell().append(name);
      for (const value of [flip.min,flip.vendor,flip.profit]) row.insertCell().append(money(value));
      row.cells[3].className = 'price is-sale';
    }
    const time = new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',dateStyle:'medium',timeStyle:'short'}).format(new Date(data.timestamp));
    const coverage = format.format(data.checked)+' of '+format.format(data.total)+' prices verified';
    const unavailable = data.unavailable ? ' · '+data.unavailable+' vendor values unavailable' : '';
    status.textContent = (data.complete ? (data.flips.length ? data.flips.length+' opportunities found' : 'No profitable flips found in verified prices') : 'Checking vendor prices…')
      +' · '+coverage+unavailable+' · Auction scan '+time+' ET';
    if (data.complete) delay = 60000;
  } catch (error) {
    status.textContent = 'Vendor prices are temporarily unavailable. Retrying shortly.';
    delay = 30000;
  } finally {
    vendorFlipPending = false;
    if (vendorFlipsVisible()) vendorFlipTimer = setTimeout(refreshVendorFlips,delay);
  }
}
function setDealType(type) {
  dealType = type;
  vendorPanel.hidden = type !== 'vendor';
  auctionDeals.hidden = type !== 'auction';
  weeklyGold.hidden = type !== 'weekly';
  byId('auctionDealsTab').setAttribute('aria-pressed', String(type === 'auction'));
  byId('vendorDealsTab').setAttribute('aria-pressed', String(type === 'vendor'));
  byId('weeklyGoldTab').setAttribute('aria-pressed', String(type === 'weekly'));
  if (vendorFlipsVisible()) refreshVendorFlips();
  else clearTimeout(vendorFlipTimer);
  renderAuctionDeals();
  if (weeklyGoldVisible()) { renderWeeklyGold(); refreshWeeklyGold(); }
}

dealsToggle.addEventListener('click', () => {
  dealsPanel.hidden = !dealsPanel.hidden;
  byId('auctionListings').hidden = !dealsPanel.hidden;
  dealsToggle.setAttribute('aria-pressed', String(!dealsPanel.hidden));
  dealsToggle.textContent=dealsPanel.hidden?'Market Deals':'← Back to listings';
  setDealType(dealType);
});
byId('auctionDealsTab').addEventListener('click', () => setDealType('auction'));
byId('vendorDealsTab').addEventListener('click', () => setDealType('vendor'));
byId('weeklyGoldTab').addEventListener('click', () => setDealType('weekly'));
byId('dealSort').addEventListener('change', () => {
  byId('auctionDealRows').closest('.market-scroll').scrollTop = 0;
  renderAuctionDeals();
});

function setView(view) {
  byId('marketFooter').hidden = view !== 'auction';
  document.body.classList.toggle('auction-active',view === 'auction');
  const showProfessions = view === 'profession';
  document.body.classList.toggle('professions-active',showProfessions);
  const showRaids = view === 'raid';
  if (!showRaids) byId('hallLocation').textContent = showProfessions ? 'Professions' : 'Auction House';
  if (!showRaids) {document.body.classList.remove('guild-dashboard-active','guild-calendar-active','raid-teams-active','characters-active','guild-sr-active');byId('raidTeamNavigation').hidden=true;document.querySelector('[data-raid-view=raiding]').setAttribute('aria-expanded','false');}
  byId('raidPanel').hidden = false;
  byId('sharedRaidContent').hidden = !showRaids;
  for (const [id,selected] of [['auctionTab',view === 'auction'],['professionTab',showProfessions]]) {
    if (selected) byId(id).setAttribute('aria-current','page');else byId(id).removeAttribute('aria-current');
  }
  if (!showRaids) for (const node of document.querySelectorAll('[data-raid-view]')) node.removeAttribute('aria-current');
  byId('marketHero').hidden = view !== 'auction';
  byId('raidHero').hidden = true;
  byId('raidTab').setAttribute('aria-pressed', String(showRaids));
  byId('auctionPanel').hidden = view !== 'auction';
  byId('professionPanel').hidden = !showProfessions;
  byId('auctionTab').setAttribute('aria-pressed', String(view === 'auction'));
  byId('professionTab').setAttribute('aria-pressed', String(showProfessions));
  if (weeklyGoldVisible()) refreshWeeklyGold();
  if (showProfessions && !craftData && !craftRequest) loadCrafts();
  if (vendorFlipsVisible()) refreshVendorFlips();
  else clearTimeout(vendorFlipTimer);
}

async function loadCrafts() {
  const request = ++craftRequest;
  const selected = selectedProfession;
  craftData = null;
  renderCrafts();
  byId('craftStatus').textContent = 'Loading ' + selected + ' recipes…';
  try {
    const response = await fetch('/crafting/' + encodeURIComponent(selected));
    if (!response.ok) throw new Error(await response.text());
    const data = await response.json();
    if (request !== craftRequest) return;
    if (data.market !== 'forever.normal.alliance.us' || !Array.isArray(data.recipes)) {
      throw new Error('AHledger returned an unexpected recipe response');
    }
    craftData = data;
    renderCrafts();
  } catch (error) {
    if (request === craftRequest) byId('craftStatus').textContent = 'Recipe prices are temporarily unavailable. Use Refresh to try again.';
  }
}

function appendCell(row, value, className) {
  const cell = row.insertCell();
  cell.append(value);
  if (className) cell.className = className;
}

function renderCrafts() {
  const craftRows = byId('craftRows');
  const materialRows = byId('materialRows');
  craftRows.replaceChildren();
  materialRows.replaceChildren();
  const totals=['totalCrafts','profitableCrafts','totalMaterials'];
  if (!craftData) {
    for(const id of totals)byId(id).textContent='—';
    return;
  }
  const search = byId('craftQuery').value.trim().toLowerCase();
  const matches = value => String(value ?? '').toLowerCase().includes(search);
  const listings = new Map(items.map(item => [item.id, item]));
  const materials = new Map();
  const recipes = craftData.recipes;
  for (const craft of recipes) {
    const used = new Set();
    for (const reagent of craft.reagents ?? []) {
      const id = Number(reagent.id);
      const listing = listings.get(id);
      if (!listing || listing.quantity <= 0 || listing.min == null || used.has(id)) continue;
      used.add(id);
      if (!materials.has(id)) materials.set(id, { name: reagent.name || label(id), listing, uses: 0 });
      materials.get(id).uses++;
    }
  }
  const isProfitable=craft=>Number.isFinite(craft.margin) && craft.margin>0 && !craft.unpriced?.length;
  const counts=[recipes.length,recipes.filter(isProfitable).length,scan?materials.size:null];
  totals.forEach((id,i)=>{byId(id).textContent=counts[i]===null?'—':format.format(counts[i]);});
  const visibleCrafts = recipes.filter(craft => {
    const profitable = isProfitable(craft);
    return (!byId('profitable').checked || profitable) &&
      (matches(craft.recipe?.name) || matches(craft.result?.name) || craft.reagents?.some(reagent => matches(reagent.name)));
  });
  const sortMode = byId('craftSort').value;
  const title = craft => craft.recipe?.name || craft.result?.name || 'Unknown recipe';
  const margin = craft => craft.unpriced?.length || !Number.isFinite(craft.margin) ? null : craft.margin;
  visibleCrafts.sort((a, b) => {
    if (sortMode === 'name') return title(a).localeCompare(title(b));
    if (sortMode === 'skill') return (a.recipe?.skillRequired ?? Infinity) - (b.recipe?.skillRequired ?? Infinity);
    if (sortMode === 'cost') return (a.cost ?? Infinity) - (b.cost ?? Infinity);
    return (margin(b) ?? -Infinity) - (margin(a) ?? -Infinity);
  });
  for (const craft of visibleCrafts) {
    const details = document.createElement('details');
    details.className = 'recipe-card';
    const summary = document.createElement('summary');
    const name = document.createElement('strong');
    const result = itemLabel(craft.result?.id, title(craft), craft.result?.quality);
    name.append(result);
    summary.append(name);
    const profit = margin(craft);
    for (const [label, value, style] of [
      ['Cost', money(craft.cost)], ['Net sale', money(craft.netValue)],
      ['Profit', money(profit), profit > 0 ? 'positive' : profit < 0 ? 'negative' : ''],
      ['Skill', craft.recipe?.skillRequired ?? '—'],
    ]) {
      const cell = document.createElement('span');
      cell.className = 'recipe-metric' + (style ? ' ' + style : '');
      const caption = document.createElement('small');
      caption.textContent = label;
      cell.append(caption, value);
      summary.append(cell);
    }
    details.append(summary);
    const list = document.createElement('ul');
    for (const reagent of craft.reagents ?? []) {
      const entry = document.createElement('li');
      const reagentName = reagent.name || label(reagent.id);
      const reagentLabel = itemLabel(reagent.id, reagentName);
      entry.append(reagent.qty + ' × ', reagentLabel, ' · ', money(reagent.price), ' each');
      list.append(entry);
    }
    if (list.childElementCount) details.append(list);
    else {
      const empty = document.createElement('p');
      empty.textContent = 'Ingredient details are unavailable.';
      details.append(empty);
    }
    craftRows.append(details);
  }
  if (!visibleCrafts.length) {
    const empty = document.createElement('p');
    empty.textContent = 'No recipes match these filters.';
    craftRows.append(empty);
  }
  const visibleMaterials = [...materials.values()].filter(material => matches(material.name) || String(material.listing.id) === search)
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const material of visibleMaterials) {
    const row = materialRows.insertRow();
    const button = itemLabel(material.listing.id, material.name);
    button.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showItem(material.listing, material.name);
    });
    row.insertCell().append(button);
    appendCell(row, money(material.listing.min), 'price');
    appendCell(row, format.format(material.listing.quantity));
    appendCell(row, format.format(material.uses));
  }
  if(!visibleMaterials.length){
    const empty=materialRows.insertRow().insertCell();
    empty.colSpan=4;
    empty.textContent=!scan?'Waiting for auction prices.':search?'No listed materials match your search.':'No materials are listed for this profession.';
  }
  const status = [visibleCrafts.length + ' / ' + recipes.length + ' recipes'];
  if (craftData.pricesAsOf) status.push('Craft prices as of ' + new Date(craftData.pricesAsOf).toLocaleString());
  if (!scan) status.push('The market price table is unavailable. Listed materials will appear when the feed reconnects.');
  if (craftData.marketStatus !== 'scanned' && craftData.message) status.push(craftData.message);
  byId('craftStatus').textContent = status.join(' · ');
}


${parseTable.toString()}

function money(copper) {
  if (!Number.isFinite(copper)) return '—';
  const amount = Math.round(Math.abs(copper));
  const parts = [
    [Math.floor(amount / 10000), 'gold'],
    [Math.floor(amount / 100) % 100, 'silver'],
    [amount % 100, 'copper'],
  ].filter(([value]) => value > 0);
  if (!parts.length) parts.push([0, 'copper']);
  const price = document.createElement('span');
  price.className = 'coin-value';
  price.setAttribute('role', 'img');
  const negative = copper < 0 && amount > 0;
  price.setAttribute('aria-label', (negative ? 'minus ' : '') + parts.map(([value, unit]) => format.format(value) + ' ' + unit).join(', '));
  if (negative) price.append('−');
  for (const [value, unit] of parts) {
    const part = document.createElement('span');
    part.className = 'coin-part';
    const coin = document.createElement('span');
    coin.className = 'coin coin-' + unit;
    part.append(format.format(value), coin);
    price.append(part);
  }
  return price;
}
function catalogIconUrl(reference) {
  const match = typeof reference === 'string' && reference.match(/^(classic1x-us|us)\|((?:[a-z][a-z0-9_]+|[1-9][0-9]*))$/i);
  if (!match) return null;
  return 'https://render.worldofwarcraft.com/' + match[1].toLowerCase() + '/icons/56/' + match[2].toLowerCase() + '.jpg';
}

const iconLookups = new Map();
const iconQueue = [];
let iconRequests = 0;

function runIconQueue() {
  while (iconRequests < 4 && iconQueue.length) {
    const { id, resolve } = iconQueue.shift();
    iconRequests++;
    fetch('https://nether.wowhead.com/forever/tooltip/item/' + id, {
      referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000),
    }).then(async response => {
      if (response.status === 404) return null;
      if (!response.ok) throw new Error('Item icon unavailable');
      const { icon } = await response.json();
      return typeof icon === 'string' && /^[a-z0-9_]+$/i.test(icon)
        ? 'https://wow.zamimg.com/images/wow/icons/medium/' + icon.toLowerCase() + '.jpg' : null;
    }).then(resolve, () => {
      iconLookups.delete(id);
      resolve(null);
    }).finally(() => {
      iconRequests--;
      runIconQueue();
    });
  }
}

function lookupItemIcon(id) {
  if (!iconLookups.has(id)) {
    const pending = new Promise(resolve => iconQueue.push({ id, resolve }));
    iconLookups.set(id, pending);
    runIconQueue();
  }
  return iconLookups.get(id);
}

const observedIcons = new WeakMap();
const iconObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    iconObserver.unobserve(entry.target);
    const load = observedIcons.get(entry.target);
    observedIcons.delete(entry.target);
    if (entry.target.isConnected) load?.();
  }
}, { rootMargin: '80px' }) : null;

function setItemIcon(tile, itemId) {
  const id = Number(itemId);
  if (!Number.isSafeInteger(id) || id <= 0) return;
  function loadImage(source, onError) {
    if (!source) return;
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('load', () => tile.replaceChildren(image), { once: true });
    if (onError) image.addEventListener('error', onError, { once: true });
    image.src = source;
  }
  function fallback() {
    lookupItemIcon(id).then(source => {
      if (tile.isConnected) loadImage(source);
    });
  }
  const load = () => {
    const primary = itemIcons.get(id);
    if (primary) loadImage(primary, fallback);
    else fallback();
  };
  if (iconObserver) {
    observedIcons.set(tile, load);
    iconObserver.observe(tile);
  } else load();
}

function itemLabel(id, name, quality) {
  const validId = Number.isSafeInteger(Number(id)) && Number(id) > 0;
  const label = document.createElement(validId ? 'a' : 'span');
  if (validId) {
    label.href = 'https://www.wowhead.com/forever/item=' + Number(id);
    label.target = '_blank';
    label.rel = 'noopener noreferrer';
  }
  label.className = 'item-label';
  label.style.color = rarityColor(id, quality);
  const frame = document.createElement('span');
  frame.className = 'item-icon';
  frame.setAttribute('aria-hidden', 'true');
  setItemIcon(frame, id);
  label.append(frame, name);
  return label;
}

const qualityColors = { POOR:'var(--theme-secondary-color)', COMMON:'var(--theme-light-text-emphasis)', UNCOMMON:'var(--theme-success-text-emphasis)', RARE:'var(--item-rare,#7ba7df)', EPIC:'var(--theme-purple-text-emphasis)', LEGENDARY:'var(--theme-warning-text-emphasis)', ARTIFACT:'var(--theme-warning-text-emphasis)', HEIRLOOM:'var(--theme-info-text-emphasis)' };
function rarityColor(id, quality) {
  return qualityColors[String(itemQualities.get(Number(id)) ?? quality).toUpperCase()] || 'var(--ink)';
}

const label = id => names.get(id) || 'Item #' + id;
const discount = item => item.month > 0 && item.min != null ? 1 - item.min / item.month : -Infinity;
function findAuctionDeals(listings, sortMode) {
  return listings.filter(item => item.quantity > 0 && item.min > 0 && item.week > 0 && item.min * 5 <= item.week * 4)
    .map(item => ({ item, savings: item.week - item.min, under: 1 - item.min / item.week }))
    .sort((a, b) => {
      if (sortMode === 'discount' && a.under !== b.under) return b.under - a.under;
      if (sortMode === 'quantity' && a.item.quantity !== b.item.quantity) return b.item.quantity - a.item.quantity;
      return b.savings - a.savings || a.item.id - b.item.id;
    });
}

function renderAuctionDeals() {
  if (dealsPanel.hidden || auctionDeals.hidden) return;
  const deals = findAuctionDeals(items, byId('dealSort').value);
  const limit = 100;
  const dealRows = byId('auctionDealRows');
  dealRows.replaceChildren();
  for (const { item, savings, under } of deals.slice(0, limit)) {
    const row = dealRows.insertRow();
    row.insertCell().append(listingLink(item));
    appendCell(row, money(item.min));
    appendCell(row, money(item.week));
    appendCell(row, Math.round(under * 100) + '%', 'positive');
    appendCell(row, money(savings), 'price is-sale');
    appendCell(row, format.format(item.quantity));
  }
  byId('dealCount').textContent = scan ? format.format(deals.length) : '—';
  byId('dealSavings').replaceChildren(money(deals.length ? deals.reduce((best, deal) => Math.max(best, deal.savings), 0) : null));
  byId('dealScan').textContent = scan ? scan.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—';
  byId('dealStatus').textContent = !scan ? (loading ? 'Loading the auction snapshot…' : message || 'Waiting for the auction snapshot…') :
    !deals.length ? 'No items meet the discount threshold.' :
    deals.length > limit ? 'Showing ' + limit + ' of ' + format.format(deals.length) + ' matches.' : '';
}

function weeklyGoldVisible() {
  return !weeklyGold.hidden && !dealsPanel.hidden && !byId('auctionPanel').hidden;
}

let weeklyRequest = false;
async function refreshWeeklyGold() {
  if (weeklyRequest) return;
  weeklyRequest = true;
  try {
    const response = await fetch('/api/weekly-gold');
    if (!response.ok) throw new Error();
    const report = await response.json();
    const editionLabel = report.edition ? 'Week ending ' + report.edition.date : 'Waiting for an AHledger edition';
    byId('weeklyGoldStatus').textContent = editionLabel + ' · US Normal Alliance' +
      (report.nextEditionPending && report.edition ? ' · Next edition pending' : '') +
      (report.crafts?.pricesAsOf ? ' · Craft scan ' + new Date(report.crafts.pricesAsOf).toLocaleString() : '');
    byId('weeklyGoldSource').href = report.edition?.url || 'https://ahledger.com/guides/gold/meta';
    renderMarketHours(report.marketHours ?? []);
    const picks = report.crafts?.recipes ?? [];
    fillGoldRows('GoldCraftsRows', picks, recipe => [
      itemLabel(recipe.result?.id, recipe.recipe.name + ' · ' + recipe.recipe.profession, recipe.result?.quality),
      recipe.recipe.skillRequired ?? '—', money(recipe.cost), money(recipe.margin),
    ], report.crafts ? 'No profitable crafts in the latest data.' : 'Crafting prices are temporarily unavailable.');
    byId('weeklyGoldMargin').replaceChildren(money(picks[0]?.margin));
    drawGoldChart('goldCraftsChart', picks.slice(0, 6).map(recipe => ({ name: recipe.recipe.profession, value: recipe.margin })), money);
  } catch {
    byId('weeklyGoldStatus').textContent = 'The weekly edition is temporarily unavailable.';
    renderMarketHours([]);
    fillGoldRows('GoldCraftsRows', [], () => [], 'Crafting prices are temporarily unavailable.');
    byId('weeklyGoldMargin').replaceChildren('—');
    drawGoldChart('goldCraftsChart', [], money, { empty: 'Crafting prices unavailable.' });
  } finally {
    weeklyRequest = false;
  }
}

function drawGoldChart(id, entries, formatValue, { diverging = false, empty = 'No qualifying data in this scan.' } = {}) {
  const list = byId(id);
  list.replaceChildren();
  if (!entries.length) {
    const row = document.createElement('li');
    row.textContent = empty;
    list.append(row);
    return;
  }
  const low = diverging ? Math.min(-1, ...entries.map(entry => entry.value)) : 0;
  const high = Math.max(0, ...entries.map(entry => entry.value)) || 1;
  const scale = value => 100 * (value - low) / (high - low);
  const zero = scale(0);
  for (const { name, value } of entries) {
    const row = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = name;
    const reading = document.createElement('strong');
    reading.className = 'gold-chart-value';
    reading.append(formatValue(value));
    const track = document.createElement('span');
    track.className = 'gold-chart-track';
    track.setAttribute('aria-hidden', 'true');
    if (diverging) {
      track.dataset.direction = value < 0 ? 'down' : 'up';
      track.style.setProperty('--bar-zero', zero + '%');
    }
    const bar = document.createElement('i');
    bar.style.setProperty('--bar-start', Math.min(zero, scale(value)) + '%');
    bar.style.setProperty('--bar-size', Math.abs(scale(value) - zero) + '%');
    track.append(bar);
    row.append(label, reading, track);
    list.append(row);
  }
}

function renderMarketHours(hours) {
  const body = byId('weeklyMarketHoursRows');
  body.replaceChildren();
  if (!hours.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = 5;
    cell.textContent = 'Hourly market data is temporarily unavailable.';
    return;
  }
  const now = new Date();
  const eastern = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
  for (const { hour, price, listings, days } of hours) {
    const time = new Date(now);
    time.setUTCHours(Number(hour.slice(0, 2)), 0, 0, 0);
    const row = body.insertRow();
    appendCell(row, hour);
    appendCell(row, eastern.format(time));
    appendCell(row, price.toFixed(3), price < 1 ? 'positive' : '');
    appendCell(row, listings.toFixed(3));
    appendCell(row, format.format(days));
  }
}

function fillGoldRows(id, entries, cells, emptyMessage) {
  const body = byId(id);
  body.replaceChildren();
  for (const entry of entries) {
    const row = body.insertRow();
    cells(entry).forEach(value => appendCell(row, value));
  }
  if (!entries.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = 4;
    cell.textContent = emptyMessage;
  }
}

const farmMaterials = new Set([2589,2592,4306,4338,14047,14256,2770,2771,2772,3858,10620,765,785,2447,2449,2450,2452,3355,3356,3818,3820,4625,8838,8846,13463,13464,13465,13466]);
function renderWeeklyGold() {
  if (!weeklyGoldVisible()) return;
  byId('weeklyGoldAuctionScan').textContent = scan ? 'Auction scan ' + scan.toLocaleString() : '';
  const bestBuys = findAuctionDeals(items, 'savings').slice(0, 8);
  const changes = items.filter(item => item.min > 0 && item.week > 0 && item.quantity >= 5 && item.min !== item.week)
    .map(item => ({ item, change: item.min / item.week - 1 })).sort((a, b) => b.change - a.change);
  const movers = [...changes.filter(entry => entry.change > 0).slice(0, 4), ...changes.filter(entry => entry.change < 0).slice(-4).reverse()];
  const materials = items.filter(item => farmMaterials.has(item.id) && item.min > 0 && item.quantity > 0)
    .sort((a, b) => b.min - a.min).slice(0, 8);
  const percent = value => (value > 0 ? '+' : '') + Math.round(value * 100) + '%';
  const empty = scan ? 'No qualifying listings in this scan.' : 'Waiting for the auction scan…';
  const chartMovers = [...movers].sort((a, b) => b.change - a.change);
  drawGoldChart('goldMoversChart', chartMovers.map(({ item, change }) => ({ name: label(item.id), value: change })), percent, { diverging: true, empty });
  drawGoldChart('goldBuysChart', bestBuys.slice(0, 6).map(({ item, savings }) => ({ name: label(item.id), value: savings })), money, { empty });
  fillGoldRows('GoldMoversRows', movers, ({ item, change }) => [listingLink(item), money(item.min), money(item.week), percent(change)], empty);
  fillGoldRows('GoldBuysRows', bestBuys, ({ item, savings }) => [listingLink(item), money(item.min), money(savings), format.format(item.quantity)], empty);
  fillGoldRows('GoldFarmRows', materials, item => [listingLink(item), money(item.min), money(item.week), format.format(item.quantity)], empty);
  byId('weeklyGoldRise').textContent = changes[0]?.change > 0 ? percent(changes[0].change) : '—';
  byId('weeklyGoldSaving').replaceChildren(money(bestBuys[0]?.savings));
}

function listingLink(item) {
  const link = itemLabel(item.id, label(item.id));
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showItem(item);
  });
  return link;
}

function render() {
  const search = query.value.trim().toLowerCase();
  const qualities = new Set(qualityInputs.filter(input=>input.checked).map(input=>input.value));
  const minimum = minLevel.valueAsNumber, maximum = maxLevel.valueAsNumber;
  const active = qualities.size + Number(Number.isFinite(minimum) || Number.isFinite(maximum)) + Number(exactName.checked);
  byId('auctionFilterSummary').textContent = active ? 'Filter ('+active+')' : 'Filter';
  maxLevel.setCustomValidity(minimum > maximum ? 'Maximum level must be at least the minimum level.' : '');
  const matches = items.filter(item =>
    (!selectedCategory || listingCategory(item.id) === selectedCategory) &&
    (!selectedSubclass || itemSubcategories.get(item.id) === selectedSubclass) &&
    (!selectedLeaf || itemLeaves.get(item.id) === selectedLeaf) &&
    (!qualities.size || qualities.has(itemQualities.get(item.id))) &&
    (!Number.isFinite(minimum) || requiredLevels.get(item.id) >= minimum) &&
    (!Number.isFinite(maximum) || requiredLevels.get(item.id) <= maximum) &&
    (!search || String(item.id) === search || (exactName.checked ? label(item.id).toLowerCase() === search : label(item.id).toLowerCase().includes(search))));
  const [key,direction] = sort.value.split('-');
  const order = direction === 'desc' ? -1 : 1;
  for (const header of auctionSortHeaders) {
    if (header.dataset.auctionSort === key) header.parentElement.setAttribute('aria-sort',order === 1 ? 'ascending' : 'descending');
    else header.parentElement.removeAttribute('aria-sort');
  }
  matches.sort((a,b)=>{
    if (key === 'name') return Number(names.has(b.id)) - Number(names.has(a.id)) ||
      order * label(a.id).localeCompare(label(b.id),undefined,{numeric:true}) || a.id-b.id;
    const av = key === 'discount' ? discount(a) : a[key];
    const bv = key === 'discount' ? discount(b) : b[key];
    return Number(Number.isFinite(bv)) - Number(Number.isFinite(av)) ||
      (Number.isFinite(av) && Number.isFinite(bv) ? order * (av-bv) : 0) || a.id-b.id;
  });
  const totalPages = Math.max(1, Math.ceil(matches.length / pageSize));
  pageIndex = Math.min(pageIndex, totalPages - 1);
  rows.replaceChildren();
  if (!matches.length) {
    const empty=rows.insertRow().insertCell();
    empty.colSpan=6;
    empty.className='auction-empty';
    empty.textContent=loading?'Loading listings…':scan?'No items match your search and filters.':'Auction prices are unavailable.';
  }
  for (const item of matches.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize)) {
    const row = rows.insertRow();
    row.insertCell().append(listingLink(item));
    for (const value of [item.min, item.median, item.week, item.month]) row.insertCell().append(money(value));
    row.cells[1].className = discount(item) > 0 ? 'price is-sale' : 'price';
    row.insertCell().textContent = item.quantity == null ? '—' : format.format(item.quantity);
  }
  byId('count').textContent = format.format(matches.length) + (matches.length===1?' item':' items') + ' · Page ' + (pageIndex + 1) + ' of ' + totalPages;
  byId('previous').disabled = pageIndex === 0;
  byId('next').disabled = pageIndex + 1 >= totalPages;
  status.textContent = [loading ? 'Loading the market feed…' : message, scan && 'Source scan ' + scan.toLocaleString(), lastFeedCheck && 'Checked ' + new Date(lastFeedCheck).toLocaleTimeString(), catalogState].filter(Boolean).join(' · ');
  renderAuctionDeals();
  renderWeeklyGold();
}

function useTable(raw, source) {
  const { parsed, timestamp } = parseTable(raw);
  items = parsed;
  scan = timestamp;
  byId('pricedItems').textContent = format.format(items.length);
  const scanTime = byId('scanTime');
  scanTime.textContent = scan.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  scanTime.title = scan.toLocaleString();
  message = source;
  renderCategories();
  renderCrafts();
}

async function refresh() {
  if (loading) return;
  lastFeedCheck = Date.now();
  loading = true;
  render();
  try {
    const response = await fetch('/prices');
    if (!response.ok) throw new Error('Auction prices are temporarily unavailable.');
    useTable(await response.text(), 'AHledger feed');
  } catch (error) {
    message = 'Auction prices are temporarily unavailable.' + (scan ? ' Showing the previous snapshot.' : ' Please try again shortly; the feed will retry automatically.');
  } finally {
    loading = false;
    render();
  }
}

function setCatalogItem(id, name, categoryId, record = {}) {
  const raw = record.subclassName ?? record.subClassName ?? record.subclass_name ?? record.subclass ?? record.subClass ??
    record.itemSubclass ?? record.item_subclass ?? record.subclassId ?? record.subClassId ?? record.subclass_id;
  const subclass = raw && typeof raw === 'object' ? raw.name ?? raw.id : raw;
  const title = typeof subclass === 'string' && subclass.trim() && !/^\d+$/.test(subclass)
    ? subclass.trim()
    : subclass != null ? subclassNames[categoryId]?.[Number(subclass)] : null;
  const slot = record.inventoryType ?? record.inventory_type ?? record.slot;
  const [parent,group,leaf] = browse.path(categoryId,title,slot);
  if (group) {
    if (!catalogBranches.has(parent)) catalogBranches.set(parent,new Set());
    catalogBranches.get(parent).add(group);
  }
  itemSubcategories.set(id,group);
  itemLeaves.set(id,leaf);
  const icon = catalogIconUrl(record.icon);
  if (icon) itemIcons.set(id, icon);
  const quality = record.quality?.type ?? record.quality;
  const ranks = ['POOR','COMMON','UNCOMMON','RARE','EPIC','LEGENDARY','ARTIFACT','HEIRLOOM'];
  if (quality != null) itemQualities.set(id, ranks[quality] ?? String(quality).toUpperCase());
  const required = record.requiredLevel ?? record.required_level;
  if (required != null && required !== '' && Number.isInteger(Number(required))) requiredLevels.set(id,Number(required));
  names.set(id, name);
  itemCategories.set(id, parent);
}

function collectNames(value, categoryId) {
  if (!value || typeof value !== 'object') return;
  const id = Number(value.id ?? value.itemId ?? value.item_id ?? value.entry);
  if (id > 0 && typeof value.name === 'string') setCatalogItem(id, value.name, categoryId, value);
  if (Array.isArray(value) && Number.isInteger(value[0]) && typeof value[1] === 'string') {
    const [itemId, name, quality, subclass, , requiredLevel, icon, inventoryType] = value;
    setCatalogItem(itemId, name, categoryId, { subclass, icon, inventoryType, quality, requiredLevel });
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    if (!Array.isArray(value) && /^\d+$/.test(key) && typeof child === 'string') setCatalogItem(Number(key), child, categoryId);
    else if (!Array.isArray(value) && /^\d+$/.test(key) && typeof child?.name === 'string') setCatalogItem(Number(key), child.name, categoryId, child);
    else if (typeof child === 'object') collectNames(child, categoryId);
  }
}

async function loadNames() {
  const results = await Promise.allSettled(auctionCategories.map(async ([id, , alternate]) => {
    for (const slug of new Set([id, alternate].filter(Boolean))) {
      const response = await fetch('/catalog/' + slug);
      if (!response.ok) continue;
      const before = itemCategories.size;
      collectNames(await response.json(), id);
      if (itemCategories.size > before) return true;
    }
    return false;
  }));
  const covered = results.filter(result => result.status === 'fulfilled' && result.value).length;
  catalogState = covered === auctionCategories.length ? '' :
    covered ? 'Some catalog categories are unavailable. Unmatched items appear under All categories.' :
    'Item catalog unavailable. Search by item ID.';
  renderCrafts();
  renderCategories();
  render();
  renderCrafts();
}

async function showItem(item, name = label(item.id)) {
  const request = ++detailRequest;
  byId('detailTitle').textContent = name;
  byId('detailTitle').style.color = rarityColor(item.id);
  const body = byId('detailBody');
  body.replaceChildren();
  const summary = document.createElement('p');
  summary.textContent = 'Item #' + item.id + ' · Loading seven-day history…';
  body.append(summary);
  detail.showModal();
  try {
    const response = await fetch('/item/' + item.id);
    if (!response.ok) throw new Error('History unavailable.');
    const data = await response.json();
    if (request !== detailRequest || !detail.open) return;
    if (typeof data.item?.name === 'string') {
      names.set(item.id, data.item.name);
      byId('detailTitle').textContent = label(item.id);
      byId('detailTitle').style.color = rarityColor(item.id, data.item.quality);
      render();
    }
    summary.textContent = data.latest?.observedAt ? 'Latest observation ' + new Date(data.latest.observedAt).toLocaleString() : 'No recent scan for this item.';
    const metrics = document.createElement('div');
    metrics.className = 'history';
    for (const [key, value] of [['Lowest buyout', money(data.latest?.minBuyout)], ['7-day median', money(data.latest?.median7d)], ['30-day median', money(data.latest?.median30d)], ['Units listed', data.latest?.quantity == null ? '—' : format.format(data.latest.quantity)]]) {
      const metric = document.createElement('div');
      metric.className = 'metric';
      metric.textContent = key;
      const number = document.createElement('strong');
      number.append(value);
      metric.append(number);
      metrics.append(metric);
    }
    body.append(metrics);
  } catch {
    if (request === detailRequest) summary.textContent = 'Item #' + item.id + ' · Latest item details unavailable.';
  }
}

byId('searchForm').addEventListener('submit', event => {
  event.preventDefault();
  pageIndex = 0;
  render();
});
query.addEventListener('search', () => { pageIndex = 0; render(); });
for (const input of [...qualityInputs,minLevel,maxLevel,exactName]) input.addEventListener('input',()=>{
  pageIndex = 0;
  render();
});
byId('clearAuctionFilters').addEventListener('click',()=>{
  for (const input of [...qualityInputs,exactName]) input.checked = false;
  minLevel.value = maxLevel.value = '';
  pageIndex = 0;
  render();
});
function applyAuctionSort() {
  pageIndex = 0;
  byId('auctionResultsScroll').scrollTop = 0;
  render();
}
sort.addEventListener('change',applyAuctionSort);
for (const header of auctionSortHeaders) header.addEventListener('click',()=>{
  const key = header.dataset.auctionSort;
  const [previous,direction] = sort.value.split('-');
  const descending = key === previous ? direction === 'asc' : key === 'quantity';
  sort.value = key+'-'+(descending ? 'desc' : 'asc');
  applyAuctionSort();
});
byId('previous').addEventListener('click', () => { pageIndex--; byId('auctionResultsScroll').scrollTop = 0; render(); });
byId('next').addEventListener('click', () => { pageIndex++; byId('auctionResultsScroll').scrollTop = 0; render(); });
const raidClasses = ${JSON.stringify(raidClasses)};
const raidRoles = ${JSON.stringify(raidRoles)};
const raidForm = byId('raidCreate');
const characterForm = byId('characterForm');
const signupForm = byId('raidSignup');
let activeRaidData = null;
let activeRaid = null, raidView = 'signups', wizardStep = 0, raidRevision = 0, savedCharacters = [];
for (const form of [characterForm, signupForm]) {
  for (const name of raidClasses) form.elements.className.add(new Option(name, name));
  for (const role of raidRoles) form.elements.role.add(new Option(role, role));
}

const roleSlotFields = raidRoles.map(role => {
  const label = document.createElement('label');
  label.textContent = role;
  const field = document.createElement('input');
  field.type = 'number'; field.min = '0'; field.max = '40'; field.required = true;
  label.append(field);
  byId('raidRoleSlots').append(label);
  return field;
});
function resetRoleSlots() {
  const size = Number(raidForm.elements.size.value);
  [2, size === 10 ? 2 : size === 20 ? 4 : 8].forEach((value, index) => roleSlotFields[index].value = value);
  const dps = size - Number(roleSlotFields[0].value) - Number(roleSlotFields[1].value);
  roleSlotFields[2].value = Math.floor(dps / 2);
  roleSlotFields[3].value = Math.ceil(dps / 2);
}
${showSolsticeDialog.toString()}
${createGroupPlanner.toString()}
const groupPlanner = createGroupPlanner(byId('raidGroupPlanner'), savedCharacters);
raidForm.elements.repeatWeekly.addEventListener('change', () => {
  byId('raidWeeksField').hidden = !raidForm.elements.repeatWeekly.checked;
  raidForm.elements.weeks.required = raidForm.elements.repeatWeekly.checked;
});
for (const field of roleSlotFields) field.addEventListener('input', groupPlanner.draw);
const raidInstances = ${JSON.stringify(raidInstances)};
const compositionRaidNames = Object.fromEntries(Object.values(raidInstances).map(raid=>[raid.size,raid.name]));
raidForm.elements.instance.addEventListener('change',()=>{
  const size = raidInstances[raidForm.elements.instance.value]?.size ?? 10;
  raidForm.elements.size.value = size;
  groupPlanner.resize(size);
  byId('raidSizeLabel').textContent = 'Raid size · '+size+' players';
  resetRoleSlots();
});
const raidDate = value => new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
function raidElement(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  const glyphIcons = {'×':'x','›':'chevron-right','←':'arrow-left','→':'arrow-right'};
  if (typeof text === 'string' && glyphIcons[text]) node.replaceChildren(tablerIcon(glyphIcons[text]));
  else if (typeof text === 'string' && /[↓↗→›]$/.test(text)) { node.textContent=text.slice(0,-1).trim();node.append(tablerIcon(text.endsWith('↓') ? 'arrow-down' : text.endsWith('→') ? 'arrow-right' : text.endsWith('›') ? 'chevron-right' : 'external-link')); }
  if (className) node.className = className;
  if (tag === 'button' && typeof text === 'string') {
    if (/^(delete|remove|unlink|decline|cancel event|cancel raid)/i.test(text)) node.dataset.variant='danger';
    else if (/^(activate|set active|confirm|join|approve)/i.test(text)) node.dataset.variant='success';
    else if (/^(back|close|cancel$|previous|next)/i.test(text)) node.dataset.variant='secondary';
  }
  return node;
}
function raidRequest(path = '', data) {
  return guildRequest('/api/' + (path === 'characters' ? 'raid-characters' : 'raids' + path),data);
}
function armoryRequest(path = '', data) { return guildRequest('/api/armory'+path,data); }
async function guildRequest(path,data) {
  const response = await fetch(path, data ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  } : undefined);
  const result = await response.json().catch(() => null);
  if (!response.ok || result === null) {
    const error = new Error(result?.error || (response.ok ? 'The guild server returned an invalid response.' : 'Guild request failed ('+response.status+').'));
    error.status = response.status;
    throw error;
  }
  return result;
}
function raidError(error) {
  byId('raidMessage').textContent = error.message;
  if (error.status === 401) {
    const link = byId('raidSignIn');
    link.href = '/login?next=' + encodeURIComponent(location.pathname + location.search);
    link.hidden = false;
    byId('newRaid').hidden = true;
  }
}
function raidReset(view, id) {
  document.body.classList.toggle('guild-sr-active',view === 'softReserves');
  document.body.classList.toggle('characters-active',view === 'characters' || view === 'recruitment');
  document.querySelector('#sharedRaidContent > .raid-heading .eyebrow').textContent=view==='characters'?'Guild profile':['softReserves','recruitment'].includes(view)?'Guild Hall':'Alliance Guild';
  document.body.classList.toggle('guild-calendar-active',view === 'calendar');
  document.body.classList.toggle('guild-dashboard-active',view === 'guildDashboard');
  document.body.classList.toggle('raid-teams-active',view === 'raiding');
  document.querySelector('#sharedRaidContent > .raid-heading').hidden = view === 'guildDashboard' || view === 'raiding' || view === 'groupPlanner';
  byId('raidTeamNavigation').hidden = view !== 'raiding';
  if(view==='raiding' && document.body.classList.contains('nav-compact')) compactNav(false);

  document.querySelector('[data-raid-view=raiding]').setAttribute('aria-expanded',String(view === 'raiding'));
  document.querySelector('[data-raid-view=raiding]').setAttribute('aria-controls','raidTeamNavigation');
  raidView = view;
  activeRaid = id || null;
  const dashboard = workspaceViews.includes(view);
  for (const node of document.querySelectorAll('[data-raid-view]')) {
    const current = node.dataset.raidView === (dashboard ? 'readiness' : view==='groupPlanner' ? 'raiding' : view);
    node.setAttribute('aria-current',String(current));
    if (current) node.closest('details')?.setAttribute('open','');
  }
  for (const node of document.querySelectorAll('[data-raid-tab]')) node.setAttribute('aria-current',String(node.dataset.raidTab === view));
  byId('raidDashboardControls').hidden = !dashboard;
  byId('raidTitle').textContent = dashboard ? 'Raid Dashboard' : { raiding:'Raiding', groupPlanner:'Group Planner', signups:'My sign-ups', characters:'My characters', recruitment:'Recruitment', guildDashboard:'Overview', guildChat:'Guild Chat', softReserves:'Soft Reserves', craftingDirectory:'Crafting Directory', calendar:'Events', discover:'Find a raid', manage:'Manage raids', new:'New Raid', detail:'Raid details' }[view];
  if (view === 'calendar') byId('raidTitle').replaceChildren(document.createTextNode('Guild '),raidElement('strong','events'));
  else accentPageTitle(byId('raidTitle'));
  byId('hallLocation').textContent = byId('raidTitle').textContent;
  byId('raidMenuLabel').textContent = byId('raidTitle').textContent;
  byId('raidMenuToggle').setAttribute('aria-label','Guild Hall menu, current view: ' + byId('raidTitle').textContent);
  byId('raidMenuToggle').setAttribute('aria-expanded','false');
  byId('raidSubtitle').textContent = dashboard ? 'Choose a working raid to see its readiness, roster, preparation, and loot.' : {
    recruitment:'Manage the positions shown on the public homepage.',
    characters:'Choose the character you use for raid sign-ups.',
    raiding:'Raid planning for Solstice.',
    guildDashboard:'See the guild’s class, role, and profession coverage.',
    calendar:'All times shown in '+Intl.DateTimeFormat().resolvedOptions().timeZone,
    guildChat:'Recent messages from World of Warcraft guild chat.',
    softReserves:'Browse present and past reserve sheets and received loot.',
    craftingDirectory:'Find a guildmate who can craft what you need.',
  }[view] ?? 'World of Warcraft: Forever · US Normal Alliance';
  byId('raidMessage').textContent = '';
  byId('raidSignIn').hidden = true;
  const guildView = ['recruitment','guildDashboard','guildChat','craftingDirectory','softReserves'].includes(view);
  const createButton = byId('newRaid');
  createButton.hidden = view === 'new' || view === 'raiding' || view === 'groupPlanner' || guildView;
  createButton.replaceChildren(tablerIcon('plus'),document.createTextNode(view === 'characters' ? 'Add character' : view === 'calendar' ? 'New Event' : 'New Raid'));
  createButton.classList.toggle('guild-new-event',view === 'calendar');
  byId('raidList').replaceChildren();
  byId('readinessInvite').hidden = true;
  if (byId('characterDialog').open) byId('characterDialog').close();
  characterForm.hidden = true;
  raidForm.hidden = true;
  byId('raidDetail').hidden = true;
}
function raidStats(target, values) {
  target.replaceChildren();
  for (const [name, value] of values) {
    const box = raidElement('div');
    box.append(raidElement('small', name), raidElement('strong', value));
    target.append(box);
  }
}
function accentPageTitle(heading) {
  const title = heading.textContent;
  const split = title.lastIndexOf(' ');
  if (split > 0) heading.replaceChildren(title.slice(0,split+1),raidElement('span',title.slice(split+1),'title-accent'));
}
function raidSectionBanner(title, description, actionLabel, onAction) {
  const banner = guildOverviewBanner(title, description);
  banner.classList.add('raid-section-banner');
  accentPageTitle(banner.querySelector('h2'));
  if (onAction) {
    const action = raidElement('button',actionLabel,'raid-primary');
    action.type = 'button';
    action.addEventListener('click',onAction);
    banner.append(action);
  }
  return banner;
}
function guildOverviewBanner(title, description, actionLabel, onAction, { stats = [] } = {}) {
  const hero = raidElement('section',null,'guild-dashboard-hero character-banner guild-page-heading');
  const intro = raidElement('div');
  intro.append(raidElement('p','Alliance Guild','eyebrow'),raidElement('h2',title),
    raidElement('p',description));
  const crest = raidElement('div',null,'guild-dashboard-crest');
  crest.innerHTML = ${JSON.stringify(solsticeMark)};
  if (onAction) {
    const action = raidElement('button',actionLabel,'raid-primary');
    action.addEventListener('click',onAction);
    intro.append(action);
  }
  hero.append(intro,crest);
  const totals = raidElement('dl',null,'guild-dashboard-totals');
  for (const [label,value] of stats) {
    const item = raidElement('div');
    const quantity = raidElement('dd',String(value));
    const [symbol,color] = {'Guild Characters':['users','primary'],'Armory Linked':['shield-check','success'],'Professions Represented':['flask','purple']}[label] ?? ['chart-line','info'];
    const icon = tablerIcon(symbol,'guild-info-icon');
    icon.style.color = 'var(--theme-'+color+'-text-emphasis)';
    quantity.append(icon);
    item.append(raidElement('dt',label),quantity);
    totals.append(item);
  }
  if (stats.length) hero.append(totals);
  return hero;
}
function renderGuildRoster(list, characters) {
  const search = raidElement('input');
  search.type = 'search';
  search.placeholder = 'Search characters, class or role';
  search.setAttribute('aria-label','Search guild characters');
  const filters = raidElement('div',null,'roster-filters');
  const sort = raidElement('select');
  sort.setAttribute('aria-label','Sort guild characters');
  for (const [label,value] of [['Level: Highest First','level-desc'],['Level: Lowest First','level-asc'],['Name: A–Z','name']]) {
    sort.add(new Option(label,value));
  }
  const toggle=raidElement('button');toggle.type='button';toggle.replaceChildren(tablerIcon('adjustments-horizontal'),document.createTextNode('Filters'));toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','guildRosterAdvancedFilters');
  filters.append(search,sort,toggle);
  const advanced=raidElement('div',null,'guild-roster-advanced');advanced.id='guildRosterAdvancedFilters';advanced.hidden=true;
  const race=raidElement('select');race.setAttribute('aria-label','Filter roster by race');race.add(new Option('All races',''));
  for(const name of [...new Set(characters.map(character=>character.race).filter(Boolean))].sort())race.add(new Option(name,name));
  if(characters.some(character=>!character.race))race.add(new Option('Not reported','__unknown__'));
  const className=raidElement('select');className.setAttribute('aria-label','Filter roster by class');className.add(new Option('All classes',''));for(const name of Object.keys(armorySpecs).sort())className.add(new Option(name,name));
  const spec=raidElement('select');spec.setAttribute('aria-label','Filter roster by specialization');
  function specOptions(){const previous=spec.value;spec.replaceChildren(new Option('All specs',''));const names=className.value?(armorySpecs[className.value]??[]).map(([name])=>name):Object.values(armorySpecs).flatMap(values=>values.map(([name])=>name));for(const name of [...new Set(names)].sort())spec.add(new Option(name,name));spec.add(new Option('Not set','__unknown__'));if(names.includes(previous)||previous==='__unknown__')spec.value=previous;}
  specOptions();
  const linkStatus=raidElement('select');
  linkStatus.setAttribute('aria-label','Filter roster by link status');
  for(const [label,value] of [['All characters',''],['Linked only','linked'],['Unlinked only','unlinked']])linkStatus.add(new Option(label,value));
  const minLevel=raidElement('input');minLevel.type='number';minLevel.min='1';minLevel.max='60';minLevel.placeholder='1';minLevel.setAttribute('aria-label','Minimum character level');
  const maxLevel=raidElement('input');maxLevel.type='number';maxLevel.min='1';maxLevel.max='60';maxLevel.placeholder='60';maxLevel.setAttribute('aria-label','Maximum character level');
  for(const [label,input] of [['Race',race],['Class',className],['Spec',spec],['Link status',linkStatus],['Min level',minLevel],['Max level',maxLevel]]){const field=raidElement('label',label);field.append(input);advanced.append(field);}
  const reset=raidElement('button','Reset filters');reset.type='button';advanced.append(reset);
  const total=raidElement('span',String(characters.length),'guild-roster-total');list.querySelector('#guildRosterTitle')?.append(total);
  toggle.addEventListener('click',()=>{advanced.hidden=!advanced.hidden;toggle.setAttribute('aria-expanded',String(!advanced.hidden));});

  const rows = raidElement('div',null,'guild-character-list');
  const clear = raidElement('button','Clear Profession Filter');
  clear.type = 'button';
  const filterName = raidElement('span');
  const activeFilter = raidElement('div',null,'guild-profession-filter');
  activeFilter.hidden = true;
  activeFilter.append(filterName,clear);
  list.append(activeFilter,filters,advanced,rows);
  let professionSlugs = null;
  let professionRanks = new Map();
  let professionName = '';
  const draw = () => {
    const query = search.value.trim().toLowerCase();
    const active=[race.value,className.value,spec.value,minLevel.value,maxLevel.value,linkStatus.value].filter(Boolean).length;
    toggle.replaceChildren(tablerIcon('adjustments-horizontal'),document.createTextNode('Filters'+(active?' ('+active+')':'')));
    let matches=0;
    rows.replaceChildren();
    const ordered = [...characters].sort((a,b)=>{
      const nameOrder = a.name.localeCompare(b.name);
      const aLevel = professionSlugs ? professionRanks.get(a.armorySlug)?.skill : a.level;
      const bLevel = professionSlugs ? professionRanks.get(b.armorySlug)?.skill : b.level;
      if (sort.value === 'name' || (aLevel == null && bLevel == null)) return nameOrder;
      if (aLevel == null) return 1;
      if (bLevel == null) return -1;
      return (sort.value === 'level-asc' ? aLevel-bLevel : bLevel-aLevel) || nameOrder;
    });
    for (const character of ordered) {
      if(!matchesGuildRosterFilter(character,{query,race:race.value,className:className.value,spec:spec.value,minLevel:minLevel.value,maxLevel:maxLevel.value,linkStatus:linkStatus.value,professionSlugs}))continue;
      matches++;
      const meta = [character.class_name,character.spec,character.role,character.armory_linked?'Linked':null].filter(Boolean).join(' · ');
      const row = raidElement('button',null,'guild-character-row');
      row.dataset.wowClass = character.class_name;
      row.type = 'button';
      row.setAttribute('aria-label','Open character sheet for '+character.name+', '+meta+
        (character.level == null ? '' : ', level '+character.level));
      const rank = professionRanks.get(character.armorySlug);
      const skill = rank?.skill;
      const cap = rank?.maxSkill;
      const hasCap = skill != null && cap > 0;
      const value = professionSlugs ? skill : character.level;
      const label = professionSlugs ? professionName+' skill' : 'Level';
      const display = hasCap ? skill+' / '+cap : String(value ?? '—');
      const level = raidElement('span',display,'guild-character-level');
      level.title = value == null ? label+' unavailable' : label+' '+display;
      if (value == null) level.classList.add('is-unknown');
      if (professionSlugs) {
        row.classList.add('guild-character-profession');
        row.setAttribute('aria-label','Open character sheet for '+character.name+', '+meta+', '+level.title);
        if (hasCap) {
          row.classList.add('has-profession-progress');
          row.style.setProperty('--profession-progress',Math.max(0,Math.min(100,skill / cap * 100))+'%');
        }
      }
      const info = raidElement('span',null,'guild-character-name');
      info.append(raidElement('strong',character.name),raidElement('small',character.role));
      const arrow = raidElement('span','›','guild-character-arrow');
      arrow.setAttribute('aria-hidden','true');
      const icons = characterIcons(character.class_name,character.spec);
      const trailing = raidElement('span',null,'guild-character-trailing');
      if(character.armory_linked)trailing.append(raidElement('span','Linked','guild-character-linked'));
      trailing.append(arrow);
      row.append(level,icons,info,trailing);
      row.addEventListener('click',()=>openCharacterSheet({...character,character:character.name}));
      rows.append(row);
    }
    total.textContent=matches===characters.length?String(characters.length):matches+' / '+characters.length;
    total.setAttribute('aria-label','Showing '+matches+' of '+characters.length+' guild characters');
    if (!rows.childElementCount) rows.append(raidElement('p',query || professionSlugs || active ? 'No characters match your filters.' : 'No guild characters have been added yet.'));
  };
  search.addEventListener('input',draw);
  sort.addEventListener('change',draw);
  race.addEventListener('change',draw);spec.addEventListener('change',draw);className.addEventListener('change',()=>{specOptions();draw();});minLevel.addEventListener('input',draw);maxLevel.addEventListener('input',draw);
  linkStatus.addEventListener('change',draw);
  reset.addEventListener('click',()=>{race.value='';className.value='';spec.value='';minLevel.value='';maxLevel.value='';linkStatus.value='';specOptions();draw();});
  function filterByProfession(profession) {
    professionSlugs = profession ? new Set(profession[1]) : null;
    professionRanks = new Map(profession?.[2] ?? []);
    professionName = profession?.[0] ?? '';
    sort.options[0].text = profession ? 'Skill: Highest First' : 'Level: Highest First';
    sort.options[1].text = profession ? 'Skill: Lowest First' : 'Level: Lowest First';
    activeFilter.hidden = !profession;
    if (profession) {
      search.value = '';
      filterName.textContent = 'Showing characters with '+profession[0];
    }
    draw();
  }
  clear.addEventListener('click',()=>{
    filterByProfession(null);
    search.focus();
  });
  draw();
  return filterByProfession;
}
let openGuildEventForm;
async function getActiveGuildCharacter() {
  await guildCharactersReady;
  return byId('guildCharacter').value;
}
async function changeEventRaidSignup(id, joined, choice) {
  const character = choice?.character || (joined ? await getActiveGuildCharacter() : byId('guildCharacter').value);
  if (joined && !character) {
    await openEventRaid(id,true);
    return;
  }
  return raidRequest('/'+id,{action:'quick-signup',character,joined,spec:choice?.spec || undefined});
}
async function openEventRaid(id, signingUp) {
  await openRaidView('detail',id);
  if (signingUp && activeRaid === id && !byId('raidDetail').hidden && !signupForm.hidden) {
    byId('signupCharacter').focus();
  }
}
async function openRaidView(view, id, navigate = true, showAllEvents = false) {
  // Retired workspace views lead to Raiding. Events still open individual raid details.
  if (['signups','readiness','roster','tonight','loot','logs','discover','manage','new'].includes(view) || (view === 'detail' && !id)) {
    view = 'raiding';id = null;
  }
  if (navigate && location.pathname === '/character') {
    const params = new URLSearchParams({tool:'raid',view});
    if (id) params.set('raid',id);
    if (view === 'calendar' && showAllEvents) params.set('scope','all');
    location.href = '/?'+params;
    return;
  }
  const showGuildRoster = view === 'guildCharacters';
  if (showGuildRoster) view = 'guildDashboard';
  if (navigate) writeRoute('raid', view, id, showAllEvents);
  setView('raid');
  raidReset(view, id);
  const revision = ++raidRevision;
  try {
    if (view === 'recruitment') {
      const data = await guildRequest('/api/recruitment');
      if (revision===raidRevision) renderRecruitment(byId('raidList'),data);
      return;
    }
    if (view === 'raiding') {
      await renderRaidTeams(byId('raidList'),{
        request:(path,data)=>guildRequest('/api/raid-teams'+path,data),specs:armorySpecs,isCurrent:()=>revision===raidRevision,navigationRoot:byId('raidTeamNavigation'),raidInstances,renderRaidBanner:raidSectionBanner,openEvent:openEventRaid,changeRaidSignup:changeEventRaidSignup,
        openCharacter:(character,target,onClose)=>openCharacterSheet({...character,character:character.name,armorySlug:character.slug,class_name:character.className},null,false,{target,onClose}),
        renderPlanner:(target,teamId,roster,teamSize)=>renderRaidComposition(target,{teamSize,specs:armorySpecs,roster,raidNames:compositionRaidNames,storageKey:teamId?'solstice-composition-v1:'+teamId:'solstice-composition-v1',request:data=>guildRequest('/api/raid-compositions',data)}),
      });return;
    }
    if(view==='groupPlanner'){
      const planner = raidElement('div');
      byId('raidList').append(raidSectionBanner('Group Planner','Solstice · US Normal · WoW Forever'),planner);
      renderRaidComposition(planner,{specs:armorySpecs,raidNames:compositionRaidNames,request:data=>guildRequest('/api/raid-compositions',data)});return;
    }
    if (view === 'craftingDirectory') {
      await renderCraftingDirectory(byId('raidList'), () => revision === raidRevision, professionTiles.map(([name])=>name));
      return;
    }
    if (view === 'softReserves') {
      await renderGuildSoftReserves(byId('raidList'),()=>revision===raidRevision);return;
    }
    if (view === 'guildChat') {
      renderGuildChat(byId('raidList'), () => revision === raidRevision);
      return;
    }
    if (workspaceViews.includes(view)) {
      await openRaidWorkspace(view, revision);
      return;
    }
    if (['detail','characters','discover'].includes(view)) {
      loadWorkingRaids(revision).catch(error=>{
        if (revision !== raidRevision) return;
        workingRaid.replaceChildren(new Option('Raids unavailable',''));
        workingRaid.disabled = true;
        if (error.status === 401) raidError(error);
      });
    }
    if (view === 'detail') {
      const [data, chars] = await Promise.all([raidRequest('/' + id + '?armory=1'), raidRequest('characters')]);
      if (revision !== raidRevision) return;
      savedCharacters = chars.signupCharacters;
      activeRaidData = data;
      byId('rosterFilter').value = '';
      renderRaid(data);
      return;
    }
    if (view === 'guildDashboard') {
      const root = byId('raidList');
      const status = raidElement('p','Loading guild overview…');
      root.append(status);
      const data = await guildRequest('/api/raid-characters?dashboard=1');
      if (revision !== raidRevision) return;
      const roster = raidElement('section',null,'raid-card guild-roster-directory');
      roster.id = 'guildRoster';
      roster.setAttribute('aria-labelledby','guildRosterTitle');
      const heading = raidElement('h3','Guild roster');
      heading.id = 'guildRosterTitle';
      heading.tabIndex = -1;
      const rosterStatus = raidElement('p','Loading guild roster…');
      roster.append(heading,rosterStatus);
      const jumpToRoster = () => {
        heading.focus({preventScroll:true});
        roster.scrollIntoView({block:'start'});
      };
      const hero = guildOverviewBanner('Guild Hall','',null,null,{stats:[
        ['Characters',data.total],['Classes',data.classes.length],['Professions',data.professions?.length ?? '—']
      ]});
      hero.querySelector('.eyebrow').textContent='World of Warcraft · Forever';
      hero.querySelector('h2').replaceChildren(document.createTextNode('Guild '),raidElement('strong','Hall'));
      hero.querySelector('p:last-child')?.remove();
      hero.querySelectorAll('dd svg').forEach(icon=>icon.remove());
      let selectedProfession = null;
      let filterRoster;
      const compositionCards = new Map();
      for (const [kind,title,entries,empty] of [
        ['class','Class composition',data.classes,'No characters added yet.'],
        ['role','Role composition',[...raidRoles,...(data.roles.some(([name])=>name==='Not set')?['Not set']:[])].map(role=>[role,data.roles.find(([name])=>name === role)?.[1] ?? 0]),'No roles assigned yet.'],
      ]) {
        const tile = raidElement('section',null,'raid-card guild-dashboard-tile');
        tile.dataset.kind = kind;
        tile.append(raidElement('h3',title));
        const rows = raidElement('div',null,'guild-dashboard-rows');
        for (const [name,count] of entries) {
          const row = raidElement('div',null,'guild-dashboard-entry');
          if (kind === 'class') row.dataset.wowClass = name;
          else row.dataset.role = name;
          const icon = kind === 'class' ? characterIcons(name) :
            (name==='Not set'?tablerIcon('user-circle'):guildIcon('role',name,'guild-dashboard-role-icon'));
          icon.setAttribute('aria-hidden','true');
          const countBadge = raidElement('span',String(count),'guild-dashboard-count');
          countBadge.setAttribute('aria-label',count+(count === 1 ? ' character' : ' characters'));
          row.append(icon,raidElement('strong',name),countBadge);
          rows.append(row);
        }
        if (entries.length) tile.append(rows);
        else tile.append(raidElement('p',empty));
        compositionCards.set(kind,tile);
      }
      const coverage = raidElement('section',null,'raid-card guild-dashboard-tile');
      coverage.dataset.kind = 'profession';
      function drawCoverage(data){
      hero.querySelector('dl > div:last-child dd').textContent=data.pending?'—':data.professions.length;
      coverage.replaceChildren(raidElement('h3','Profession coverage'),
        raidElement('p',data.pending?'Loading professions for '+data.total+' guild characters…':data.reviewed+' of '+data.total+' guild characters reported profession data.'));
      if(data.pending)return;
      for (const [category,label] of [['primary','Primary Professions'],['secondary','Secondary Professions']]) {
        const section = raidElement('section',null,'guild-profession-group');
        section.append(raidElement('h4',label));
        const rows = raidElement('div',null,'guild-dashboard-rows');
        for (const [name,count,kind,slugs,ranks] of data.professions) {
          if (kind !== category) continue;
          const button = raidElement('button',null,'guild-dashboard-entry guild-profession-tile guild-profession-link');
          button.type = 'button';
          button.dataset.profession = name.toLowerCase();
          button.setAttribute('aria-controls','guildRoster');
          button.setAttribute('aria-label','Show '+count+(count === 1 ? ' character' : ' characters')+' with '+name);
          const icon = professionIcon(name,button);
          icon.setAttribute('aria-hidden','true');
          button.append(icon,raidElement('strong',name),raidElement('span',String(count),'guild-dashboard-count'));
          button.addEventListener('click',()=>{
            selectedProfession = [name,slugs,ranks];
            filterRoster?.(selectedProfession);
            jumpToRoster();
          });
          rows.append(button);
        }
        section.append(rows.children.length ? rows : raidElement('p','No '+category+' professions reported.'));
        coverage.append(section);
      }
      }
      drawCoverage(data);
      const eventsWidget = raidElement('div',null,'guild-dashboard-events');
      const layout = raidElement('div',null,'guild-dashboard-layout');
      const main = raidElement('div',null,'guild-dashboard-main');main.append(roster);
      const sidebar = raidElement('aside',null,'guild-dashboard-sidebar');
      sidebar.setAttribute('aria-label','Guild overview');
      sidebar.append(eventsWidget,compositionCards.get('role'),compositionCards.get('class'),coverage);
      layout.append(hero,main,sidebar);
      root.replaceChildren(layout);
      renderGuildEvents(eventsWidget,{
        eventTypes: ${JSON.stringify(eventTypes)}, raidInstances,
        request:(path,data)=>guildRequest('/api/guild-events'+path,data),
        loadTeams:()=>guildRequest('/api/raid-teams'),createRaid:data=>raidRequest('',data), openRaid:openEventRaid, changeRaidSignup:changeEventRaidSignup,
        agendaOnly:true, getActiveCharacter:getActiveGuildCharacter, onViewAll:()=>openRaidView('calendar',null,true,true),
      });
      if(data.pending)guildRequest('/api/raid-characters?dashboard=1&professions=1').then(details=>{if(revision===raidRevision)drawCoverage(details);}).catch(()=>{if(revision===raidRevision)coverage.querySelector('p').textContent='Profession data is temporarily unavailable.';});
      if (showGuildRoster) jumpToRoster();
      try {
        const {characters,warning} = await guildRequest('/api/raid-characters?guild=1');
        if (revision !== raidRevision) return;
        if(warning)rosterStatus.textContent=warning;else rosterStatus.remove();
        filterRoster = renderGuildRoster(roster,characters);
        if (selectedProfession) filterRoster(selectedProfession);
      } catch {
        rosterStatus.textContent = 'The guild roster is temporarily unavailable.';
      }
      return;
    }
    if (view === 'characters') {
      const [data]=await Promise.all([raidRequest('characters'),guildCharactersReady]);
      if (revision !== raidRevision) return;
      applyCharacterChoices(data);
      const root=byId('raidList');
      const panel=raidElement('section',null,'character-roster');
      const header=raidElement('header');
      const list=raidElement('div');
      const count=raidElement('span',null,'character-count');
      const filter=raidElement('input');
      filter.type='search';
      filter.placeholder='Search by name, class, spec or role';
      filter.setAttribute('aria-label','Search my characters');
      header.append(raidElement('h3','Saved characters'),count);
      const footer=raidElement('div',null,'team-list-footer');
      const linked=guildCharacterChoices.filter(item=>item.armorySlug).length;
      for(const [label,total] of [['Characters',guildCharacterChoices.length],['Armory linked',linked],['Manual',guildCharacterChoices.length-linked]]){
        const cell=raidElement('span',label);
        cell.append(raidElement('strong',String(total)));footer.append(cell);
      }
      panel.append(header,filter,list,footer);
      root.append(panel);
      function draw(){
        const query=filter.value.trim().toLowerCase();
        const choices=guildCharacterChoices.filter(item=>[item.name,item.class_name,item.spec,item.role].some(value=>value?.toLowerCase().includes(query)));
        count.textContent=choices.length+' / '+guildCharacterChoices.length;
        list.replaceChildren();
        if(!choices.length){
          list.append(raidElement('p',guildCharacterChoices.length?'No characters match your search.':'Add a character or link one from the Armory to get started.'));
          return;
        }
        const table=raidElement('table');
        table.setAttribute('aria-label','Saved characters');
        const headings=table.createTHead().insertRow();
        for(const label of ['Character','Specialization','Role','Source','Actions']){
          const th=raidElement('th',label);th.scope='col';headings.append(th);
        }
        const body=table.createTBody();
        for(const item of choices){
          const row=body.insertRow();
          const person=raidElement('div',null,'saved-identity');
          const name=raidElement('div');
          name.append(raidElement('strong',item.name),raidElement('small',item.class_name));
          person.append(characterIcons(item.class_name,item.spec),name);
          row.insertCell().append(person);
          for(const value of [item.spec,item.role,item.armorySlug?'Armory':'Manual'])row.insertCell().textContent=value||'—';
          const actions=raidElement('div',null,'saved-actions');
          row.insertCell().append(actions);
          function action(label,handler){
            const button=raidElement('button',label);
            button.type='button';button.addEventListener('click',handler);actions.append(button);return button;
          }
          const choose=action('Use',()=>notifyGuildCharacter(item.name));
          choose.dataset.pickCharacter=item.name;
          if(item.armorySlug){
            action('View',()=>openCharacterSheet({...item,character:item.name}));
            const unlink=action('Unlink',async()=>{
              if(!confirm('Unlink '+item.name+' from your Solstice account?'))return;
              unlink.disabled=true;
              try{
                await armoryRequest('',{action:'unlink',slug:item.armorySlug});
                if(revision===raidRevision)await openRaidView('characters',null,false);
              }catch(error){raidError(error);unlink.disabled=false;}
            });
          }else action('Edit',()=>{
            characterForm.elements.name.value=item.name;
            characterForm.elements.className.value=item.class_name;
            characterForm.elements.spec.value=item.spec||'';
            characterForm.elements.role.value=item.role;
            showCharacterDialog(true);
          });
        }
        list.append(table);
        syncActiveCharacterRows(byId('guildCharacter').value);
      }
      filter.addEventListener('input',draw);draw();
      renderArmory(root);
      return;
    }
    if (view === 'calendar') {
      const list = byId('raidList');
      openGuildEventForm = renderGuildEvents(list,{
        eventTypes: ${JSON.stringify(eventTypes)}, raidInstances,
        request: (path,data) => guildRequest('/api/guild-events'+path,data),
        loadTeams:()=>guildRequest('/api/raid-teams'),createRaid: data => raidRequest('',data),
        openRaid: openEventRaid, changeRaidSignup:changeEventRaidSignup, getActiveCharacter:getActiveGuildCharacter, showAll:true,
        signupChoices:async()=>({active:await getActiveGuildCharacter(),characters:guildCharacterChoices,specs:armorySpecs}),
      });
      return;
    }
    const { raids } = view === 'discover' ? await raidRequest('?discover=1') : await loadWorkingRaids(revision);
    if (revision !== raidRevision) return;
    if (view === 'new') {
      try {
        const chars = await raidRequest('characters');
        if (revision !== raidRevision) return;
        savedCharacters = chars.signupCharacters;
        groupPlanner.setRoster(savedCharacters);
      } catch (error) { raidError(error); }
      raidForm.hidden = false;
      resetRoleSlots();
      setWizardStep(0);
      return;
    }
    const visible = view === 'manage' ? raids.filter(raid => raid.organizer) :
      view === 'signups' ? raids.filter(raid => raid.organizer || raid.joined) : raids;
    const upcoming = visible.filter(raid => +new Date(raid.starts_at) >= Date.now());
    const summary = raidElement('div', null, 'raid-stats');
    raidStats(summary, [['Upcoming raids',upcoming.length],['Your organized raids',visible.filter(raid => raid.organizer).length],['Total events',visible.length]]);
    const list = raidElement('div', null, 'raid-card');
    list.append(raidElement('h3', view === 'manage' ? 'Raids you organize' : view === 'discover' ? 'Open Guild Raids' : 'Your raid activity'));
    if (!visible.length) list.append(raidElement('p', view === 'discover' ? 'No upcoming raids are open for sign-ups.' : 'No raids yet. Create one or open a guild invite link.'));
    for (const raid of visible) {
      const row = raidElement('div', null, 'raid-row');
      const title = raidElement('div');
      title.append(raidElement('strong',raid.title),raidElement('small',raidDate(raid.starts_at)+' · '+raid.size+' players · '+raid.state));
      const open = raidElement('button','Open raid');
      open.addEventListener('click', () => openRaidView('detail',raid.id));
      row.append(title,open);
      list.append(row);
    }
    byId('raidList').append(summary,list);
  } catch (error) {
    if (revision === raidRevision) raidError(error);
  }
}
${createSchedulePicker.toString()}
${renderGuildEvents.toString()}
${recruitmentRoles.toString()}
${renderRecruitment.toString()}

const workspaceViews = ['readiness','roster','tonight','loot','logs'];
const workingRaid = byId('workingRaid');
const workingRaidKey = 'solstice.workingRaid';
let workspaceGoal;
try { workspaceGoal = solsticeTabPreferences.getItem(workingRaidKey); } catch {}

function setWorkingRaid(id) {
  workspaceGoal = id;
  try { solsticeTabPreferences.setItem(workingRaidKey,id); } catch {}
}
workingRaid.addEventListener('change',()=>{
  if (!workingRaid.value) return;
  setWorkingRaid(workingRaid.value);
  openRaidView(workspaceViews.includes(raidView) ? raidView : 'readiness');
});

async function loadWorkingRaids(revision) {
  const result = await raidRequest();
  if (revision !== raidRevision) return result;
  const events = result.raids.filter(raid=>raid.state !== 'Cancelled');
  if (!events.length) {
    workingRaid.replaceChildren(new Option('No raids available',''));
    workingRaid.disabled = true;
    return result;
  }
  const next = [...events].reverse().find(raid=>Date.parse(raid.starts_at) >= Date.now());
  const selected = events.find(raid=>raid.id === workspaceGoal) ?? next ?? events[0];
  workingRaid.replaceChildren(...events.map(raid=>{
    const label = raid.title+' · '+raidDate(raid.starts_at);
    const option = new Option(label,raid.id);
    option.title = label;
    return option;
  }));
  workingRaid.value = selected.id;
  workingRaid.title = workingRaid.selectedOptions[0].text;
  workingRaid.disabled = false;
  setWorkingRaid(selected.id);
  return result;
}
const prepCategories = ${JSON.stringify(prepCategories)};
${schedulePrep.toString()}
${renderTonight.toString()}
${renderRaidLogs.toString()}
${renderGuildChat.toString()}
${renderGuildSoftReserves.toString()}
${recordRequest.toString()}
${recordField.toString()}
${renderLootHistory.toString()}
${renderCraftingDirectory.toString()}
const armorySpecs = ${JSON.stringify(armorySpecs)};
${renderArmoryConfirmation.toString()}
${renderArmory.toString()}
${renderRaidReserves.toString()}
${showReserveHistory.toString()}
${professionIcon.toString()}
${attachCharacterTooltip.toString()}
${renderArmoryProfile.toString()}
${characterIcons.toString()}
const foreverTalentLayout = ${JSON.stringify(foreverTalentLayout)};
${renderDetailedStats.toString()}
${renderJourney.toString()}
${renderCharacterTalents.toString()}
${renderCharacterAchievements.toString()}
${renderCharacterLifetime.toString()}
${renderCharacterReputations.toString()}
${createCompositionPlan.toString()}
${compositionBuffs.toString()}
${compositionCapabilities.toString()}
${renderRaidComposition.toString()}
${matchesGuildRosterFilter.toString()}
${raidTeamSummary.toString()}
${renderRaidTeams.toString()}
${tablerIcon.toString()}
${guildIcon.toString()}
// Keep card headers consistent as views and asynchronously loaded cards change.
function decorateCardHeaders() {
  const selector = '.raid-card > h3,.raid-card > header h3,.guild-upcoming-heading h3,.tool-card-heading h2,.planner-card-header h2,.planner-page .panel > h2,.planner-page .panel > h3,.character-section-header h2,.character-section-header h3,.market-deals-heading h2,.weekly-gold-panel h3';
  for (const title of document.querySelectorAll(selector)) {
    if (title.closest('.guild-sr-panel')) continue;
    const header = title.closest('header');
    if (title.querySelector('svg,img') || header?.querySelector(':scope > svg,:scope > img')) continue;
    const text = title.textContent.trim();
    if (!text) continue;
    const options = [
      [/class composition/i,'users','info'], [/role composition/i,'shield-check','success'],
      [/profession|craft|recipe/i,'flask','purple'], [/roster|character|group planner/i,'users','primary'],
      [/event|schedule|calendar/i,'calendar-event','warning'], [/stat|analytic/i,'chart-line','success'],
      [/equipment|gear|loot/i,'shield','primary'], [/talent/i,'wand','purple'],
      [/reputation/i,'users','info'], [/achievement/i,'trophy','warning'],
      [/activity|journey/i,'script','warning'], [/material|inventory/i,'package','info'],
      [/market|auction|price|buy/i,'coin','warning'], [/invite|link/i,'external-link','info'],
      [/rsvp|sign.up|attendance|readiness/i,'list-check','success'], [/setting|build/i,'settings','purple'],
      [/armory|review/i,'shield-check','primary'],
    ];
    const [,symbol,color] = options.find(([pattern])=>pattern.test(text)) ?? [null,'clipboard-list','primary'];
    const icon = tablerIcon(symbol,'card-header-icon');
    icon.style.color = 'var(--theme-'+color+'-text-emphasis)';
    title.classList.add('card-header-title');
    title.prepend(icon);
  }
}
decorateCardHeaders();
function liftItemTooltips() {
  for (const tooltip of document.querySelectorAll('.wowhead-tooltip')) {
    for (const cell of tooltip.querySelectorAll('td')) {
      for (const node of Array.from(cell.childNodes)) {
        if (node.nodeType !== Node.TEXT_NODE) continue;
        const value = node.textContent.trim();
        const kind = /^Binds? (when|on) |^Soulbound$/i.test(value) ? 'binding'
          : /^Durability /i.test(value) ? 'durability' : /^Requires Level/i.test(value) ? 'requirement' : '';
        if (!kind) continue;
        const line = document.createElement('span');
        line.className = 'tooltip-'+kind;
        node.before(line);
        line.append(node);
        if (kind === 'requirement') {
          while (line.nextSibling && [Node.TEXT_NODE,Node.COMMENT_NODE].includes(line.nextSibling.nodeType)) line.append(line.nextSibling);
          if (line.nextSibling?.nodeName === 'BR') line.nextSibling.remove();
          cell.append(line);
        }
      }
    }
    for (const span of tooltip.querySelectorAll('span:not([class])')) {
      if (/^[+-]\d/.test(span.textContent.trim())) span.classList.add('tooltip-bonus');
    }
    if (tooltip.parentElement !== document.body && !tooltip.closest('.wowhead-tooltip-screen')) document.body.append(tooltip);
  }
}
new MutationObserver(()=>{decorateCardHeaders();liftItemTooltips();}).observe(document.body,{childList:true,subtree:true});

${characterSectionIcon.toString()}
${openCharacterSheet.toString()}

async function openRaidWorkspace(view, revision) {
  await loadWorkingRaids(revision);
  if (revision !== raidRevision) return;
  const root = byId('raidList');
  if (!workingRaid.value) {
    const empty = raidElement('section',null,'raid-card workspace-empty');
    empty.append(raidElement('p','Guild workspace','eyebrow'),raidElement('h3','Set your first raid goal'),
      raidElement('p','Create a raid to track readiness, build a roster and plan your preparation.'));
    const create = raidElement('button','Create a raid','raid-primary');
    create.addEventListener('click',()=>openRaidView('new'));
    const discover = raidElement('button','Find a raid');
    discover.addEventListener('click',()=>openRaidView('discover'));
    const actions = raidElement('div',null,'raid-actions');
    actions.append(create,discover); empty.append(actions); root.append(empty);
    if (view === 'loot') await renderLootHistory(root);
    return;
  }
  const content = raidElement('div');
  root.append(content);
  content.append(raidElement('p','Loading working raid…'));
  const data = await raidRequest('/'+workspaceGoal + (view === 'roster' ? '?armory=1' : view === 'tonight' ? '?prep=1' : ''));
  if (revision !== raidRevision) return;
  content.replaceChildren();
  if (view === 'logs') await renderRaidLogs(content,data);
  else if (view === 'readiness') renderReadinessWorkspace(content,data);
  else if (view === 'roster') renderRosterWorkspace(content,data);
  else if (view === 'loot') {
    content.classList.add('raid-card');
    renderRaidReserves(content,data);
    if (data.organizer) {
      const planner = raidElement('a','Review Raid Gear Demand','raid-primary');
      planner.href='/gear-planner?raid='+encodeURIComponent(data.event.id);
      planner.style.display='inline-block';
      planner.style.margin='14px 0';
      content.prepend(planner);
    }
    await renderLootHistory(root,data);
  } else renderTonight(content,data);
}

function renderReadinessWorkspace(root,{event,roster}) {
  const going = roster.filter(row=>row.status === 'Going');
  const reviewed = going.filter(row=>row.reviewed_at);
  const blocked = going.filter(row=>readinessOf(row) === 'Blocked');
  const ready = going.filter(row=>readinessOf(row) === 'Ready');
  const access = going.filter(row=>row.readiness?.access === 'Blocked').length;
  const goal = raidElement('section',null,'workspace-goal raid-card raid-banner');
  goal.dataset.raidInstance = event.instance ?? '';
  const intro = raidElement('div');
  intro.append(raidElement('p','Solstice Raid Goal','eyebrow'),raidElement('h3','Get ready for '+event.title));
  const targets = event.settings?.roles;
  if (event.settings?.requirements) intro.append(raidElement('p',event.settings.requirements));
  const inspect = raidElement('button','Inspect the raid team →','raid-primary');
  inspect.addEventListener('click',()=>openRaidView('roster'));
  const plan = raidElement('button','Plan tonight’s preparation');
  plan.addEventListener('click',()=>openRaidView('tonight'));
  const actions = raidElement('div',null,'raid-actions');
  const details = raidElement('button',event.state === 'Open' ? 'Open Raid & RSVP' : 'Open Raid Details');
  details.addEventListener('click',()=>openRaidView('detail',event.id));
  byId('readinessInviteLink').value = raidInviteUrl(event);
  byId('copyReadinessInvite').textContent = 'Copy';
  byId('readinessInvite').hidden = false;
  actions.append(inspect,plan,details); intro.append(actions);
  const issue = raidElement('div',null,'workspace-goal-status');
  const status = blocked.length ? 'Known blockers' : !going.length || ready.length !== going.length ? 'Review needed' : 'Character checks met';
  issue.append(raidElement('p',status,'eyebrow'),raidElement('h3', access ? access+(access === 1 ? ' raider needs raid access.' : ' raiders need raid access.') :
    blocked.length ? blocked.length+(blocked.length === 1 ? ' raider has a known blocker.' : ' raiders have a known blocker.') : !going.length ? 'No confirmed raiders yet.' :
    ready.length !== going.length ? 'Some character checks are still unreviewed.' : 'All going raiders meet the reviewed checks.'),
    raidElement('p',ready.length+' of '+going.length+' confirmed raiders meet all character checks.'),
    raidElement('small','Readiness is based on organizer reviews. Team composition and shared supplies still need review.'));
  const facts = raidElement('dl',null,'character-banner-facts');
  const values = [['Scheduled',raidDate(event.starts_at)],['Group Size',event.size+' players']];
  if (targets) values.push(['Role Targets',raidRoles.map(role=>targets[role]+' '+role.toLowerCase()).join(' · ')]);
  for (const [label,value] of values) {
    const fact = raidElement('div');
    fact.append(raidElement('dt',label),raidElement('dd',value));
    facts.append(fact);
  }
  goal.append(intro,issue,facts);
  const stats = raidElement('div',null,'raid-stats workspace-metrics');
  const checks = going.flatMap(row=>readinessChecks.map(([key])=>row.readiness?.[key])).filter(value=>value === 'Ready' || value === 'Blocked');
  const percent = checks.length ? Math.round(checks.filter(value=>value==='Ready').length/checks.length*100)+'%' : '—';
  raidStats(stats,[['Characters reviewed',reviewed.length+'/'+going.length],['Meet character requirements',ready.length+'/'+going.length],['Known checks passed',percent]]);
  const activity = raidElement('section',null,'raid-card workspace-activity');
  activity.append(raidElement('p','Raid preparation activity','eyebrow'),raidElement('h3','What changed?'));
  const recent = [...roster].filter(row=>row.reviewed_at).sort((a,b)=>b.reviewed_at.localeCompare(a.reviewed_at)).slice(0,5);
  if (!recent.length) activity.append(raidElement('p','No character reviews have been recorded for this raid.'));
  for (const player of recent) {
    const row = raidElement('div',null,'raid-row');
    row.append(raidElement('strong',player.character+' · '+readinessOf(player)),raidElement('small',raidDate(player.reviewed_at)));
    if (player.readiness_note) row.append(raidElement('p',player.readiness_note));
    activity.append(row);
  }
  root.append(goal,stats,activity);
}

function renderRosterWorkspace(root,{event,organizer,roster}) {
  const note = raidElement('p','Character checks carry across raids. Open a raider to see their latest review.','raid-card');
  const columns = raidElement('div',null,'workspace-roster');
  const list = raidElement('section',null,'raid-card');
  const detail = raidElement('aside',null,'raid-card workspace-inspector');
  const filters = raidElement('div',null,'roster-filters');
  const search = raidElement('input');
  search.type='search'; search.placeholder='Search raiders…'; search.setAttribute('aria-label','Search raiders');
  const state = raidElement('select');
  state.setAttribute('aria-label','Readiness filter');
  for (const value of ['','Ready','Blocked','Unreviewed']) state.add(new Option(value || 'All readiness states',value));
  filters.append(search,state);
  const rows = raidElement('div');
  list.append(filters,rows);
  columns.append(list,detail);
  root.append(note,columns);
  const plan = event.settings?.groupPlan;
  if (plan?.length) {
    const planned = raidElement('details', null, 'raid-card group-plan-saved');
    planned.append(raidElement('summary', 'Planned groups · '+plan.length+' characters'));
    const grid = raidElement('div', null, 'group-plan-grid');
    for (const group of [...Array.from({length: Math.ceil(event.size / 5)}, (_, index) => index + 1), null]) {
      const players = plan.filter(player => player.group === group);
      const panel = raidElement('section', null, 'group-plan-panel');
      panel.append(raidElement('h4', group === null ? 'Unassigned' : 'Group '+group));
      for (const player of players) panel.append(raidElement('p', player.name+' · '+player.className+' · '+player.role));
      if (!players.length) panel.append(raidElement('p', 'Empty'));
      grid.append(panel);
    }
    planned.append(grid);
    root.prepend(planned);
  }
  let selected;
  function inspect(player) {
    detail.replaceChildren(raidElement('p','Character inspector','eyebrow'));
    if (!player) { detail.append(raidElement('p','No raider selected.')); return; }
    const identity = raidElement('div',null,'inspector-identity');
    const heading = raidElement('div',null,'character-inspector-title');
    heading.append(characterIcons(player.class_name,player.spec),raidElement('h3',player.character));
    const info = raidElement('div',null,'inspector-character');
    info.append(heading,raidElement('p',[player.class_name,player.spec,player.role].filter(Boolean).join(' · '),'inspector-meta'));
    const status = raidElement('span',player.status,'raid-state inspector-status');
    status.dataset.status = player.status;
    identity.append(info,status);
    detail.append(identity);

    const actions = raidElement('div',null,'inspector-actions');
    const manage = raidElement('button','Raid & assignments');
    manage.addEventListener('click',()=>openRaidView('detail',event.id));
    actions.append(manage);
    if (organizer) {
      const history = raidElement('button','Reserve history');
      history.addEventListener('click',()=>showReserveHistory(event.id,'member:'+player.member,player.character));
      actions.append(history);
    }
    const sheet = raidElement('button',player.armorySlug ? 'Open character sheet' : 'Open raid review','raid-primary inspector-sheet');
    sheet.addEventListener('click',()=>openCharacterSheet(player,event,organizer));
    actions.append(sheet);
    detail.append(actions);
  }
  function draw() {
    const query = search.value.trim().toLowerCase();
    const visible = roster.filter(row=>(!state.value || readinessOf(row)===state.value) &&
      (!query || (row.character+' '+row.class_name+' '+row.role).toLowerCase().includes(query)));
    if (!visible.includes(selected)) selected = visible[0];
    rows.replaceChildren();
    for (const player of visible) {
      const row = raidElement('button',null,'workspace-player');
      row.setAttribute('aria-current',String(player===selected));
      const title = raidElement('span');
      title.append(raidElement('strong',player.character),raidElement('small',[player.class_name,player.spec,player.role].filter(Boolean).join(' · ')));
      const identity = raidElement('span',null,'roster-character');
      identity.append(characterIcons(player.class_name,player.spec),title);
      const status = readinessOf(player);
      const known = readinessChecks.filter(([key])=>['Ready','Blocked','Not applicable'].includes(player.readiness?.[key])).length;
      row.append(identity,raidElement('span',status,'readiness-badge '+status.toLowerCase()),
        raidElement('small',known+'/'+readinessChecks.length+' checks reviewed'));
      row.addEventListener('click',()=>{
        selected=player;
        for (const item of rows.children) item.setAttribute('aria-current',String(item===row));
        inspect(player);
      });
      rows.append(row);
    }
    if (!visible.length) rows.append(raidElement('p','No raiders match this view.'));
    inspect(selected);
  }
  search.addEventListener('input',draw);
  state.addEventListener('change',draw);
  draw();
}

const raidSchedule = createSchedulePicker({label:'Start'});
byId('raidSchedulePicker').append(raidSchedule.element);
raidForm.addEventListener('reset',()=>{
  groupPlanner.reset();
  raidForm.elements.repeatWeekly.checked = false;
  byId('raidWeeksField').hidden = true;
  raidForm.elements.weeks.required = false;
  raidSchedule.reset();
});

function setWizardStep(step) {
  wizardStep = step;
  for (const node of raidForm.querySelectorAll('[data-step]')) node.hidden = Number(node.dataset.step) !== step;
  [...raidForm.querySelectorAll('.raid-steps span')].forEach((node, index) => node.setAttribute('aria-current',index === step ? 'step' : 'false'));
  byId('raidNext').hidden = step === 2;
  byId('raidSubmit').hidden = step !== 2;
  byId('raidTimezone').textContent = 'Your local time · '+Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (step === 1) groupPlanner.draw();
  if (step === 2) {
    const data = new FormData(raidForm);
    byId('raidReview').replaceChildren(raidElement('h3',raidInstances[data.get('instance')]?.name),raidElement('p',raidDate(data.get('startsAt'))+' · '+data.get('size')+' players'),raidElement('p',data.get('notes')));
    const plan = groupPlanner.players();
    if (plan.length) byId('raidReview').append(raidElement('p', plan.length+' planned characters · '+plan.filter(player => player.group === null).length+' unassigned'));
  }
}
const readinessChecks = ${JSON.stringify(readinessChecks)};
const readinessValues = ${JSON.stringify(readinessValues)};
for (const role of raidRoles) byId('rosterRole').add(new Option(role, role));

function readinessOf(player) {
  const states = readinessChecks.map(([key]) => player.readiness?.[key] ?? 'Unreviewed');
  if (states.includes('Blocked')) return 'Blocked';
  if (states.includes('Unreviewed')) return 'Unreviewed';
  return 'Ready';
}

function reviewCharacter(event, player, organizer, saveReview = update => changeRaid(event.id,update), full = false) {
  const details = raidElement(full ? 'section' : 'details', null, 'readiness-details');
  details.append(raidElement(full ? 'h3' : 'summary','Character Checks'));
  if (!full && player.reviewed_at) details.append(raidElement('p','Reviewed '+raidDate(player.reviewed_at)));
  const guidance = {
    access:'Confirm attunements and any entry requirements.',
    gear:'Review equipment and item level for the assigned role.',
    enchants:'Check applicable slots for the expected enchants.',
    supplies:'Confirm the player has the consumables needed for this raid.',
  };
  const grid = raidElement('div',null,'readiness-checks');
  if (!organizer) {
    for (const [key, title] of readinessChecks) {
      const item = raidElement('div');
      item.append(raidElement('small',title),raidElement('strong',player.readiness?.[key] ?? 'Unreviewed'));
      if (full) item.append(raidElement('p',guidance[key]));
      grid.append(item);
    }
    details.append(grid);
    if (player.readiness_note) details.append(raidElement('p',player.readiness_note));
    return details;
  }
  const form = raidElement('form');
  const fields = readinessChecks.map(([key,title]) => {
    const label = raidElement('label',title);
    const select = raidElement('select');
    for (const value of readinessValues) select.add(new Option(value,value));
    select.value = player.readiness?.[key] ?? 'Unreviewed';
    if (full) label.append(raidElement('small',guidance[key]));
    label.append(select); grid.append(label);
    return [key,select];
  });
  const note = raidElement(full ? 'textarea' : 'input');
  if (full) note.rows = 2;
  note.placeholder = full ? 'Add a blocker or follow-up for the raid team…' : 'Shared readiness note';
  note.maxLength = 400; note.value = player.readiness_note ?? '';
  note.setAttribute('aria-label','Shared readiness note for '+player.character);
  const save = raidElement('button','Save Review','raid-primary');
  const actions = raidElement('div',null,full ? 'raid-review-actions' : 'raid-actions');
  if (full) {
    const noteLabel = raidElement('label','Shared Readiness Note');
    noteLabel.append(note);
    actions.append(noteLabel,save);
  } else actions.append(note,save);
  const feedback = raidElement('p');
  feedback.setAttribute('role','status');
  form.append(grid,actions,feedback);
  form.addEventListener('submit', async e => {
    e.preventDefault(); save.disabled = true; feedback.textContent = '';
    try {
      await saveReview({action:'readiness',member:player.member,character:player.character,className:player.class_name,
        checks:Object.fromEntries(fields.map(([key,field]) => [key,field.value])),note:note.value});
    } catch (error) { feedback.textContent = error.message; }
    finally { save.disabled = false; }
  });
  details.append(form);
  return details;
}

${renderTeamRsvps.toString()}
let loadDetailLogs;
function renderRaid(data) {
  const { event, organizer, roster, mine } = data;
  byId('hallLocation').textContent = byId('raidTitle').textContent = event.title;
  byId('raidSubtitle').textContent = raidDate(event.starts_at) + ' · ' + event.size + ' players · US Normal Alliance';
  byId('raidMessage').textContent = event.notes;
  const config = event.settings ?? {};
  const controls = byId('raidControls');
  const status = raidElement('span',event.state,'raid-state');
  status.dataset.state = event.state;
  const calendar = raidElement('button','Add to calendar');
  calendar.type = 'button';
  calendar.addEventListener('click', () => downloadRaidCalendar(event));
  const actions = raidElement('div',null,'raid-control-buttons');
  actions.append(calendar);
  controls.replaceChildren(status,actions);
  if (organizer) {
    if(config.team?.id){
      const update=raidElement('button','Update roles');
      update.type='button';
      update.addEventListener('click',async()=>{
        update.disabled=true;
        try{
          const {updated}=await raidRequest('/'+event.id,{action:'update-roles'});
          if(activeRaid!==event.id||raidView!=='detail')return;
          await openRaidView('detail',event.id,false);
          if(activeRaid===event.id&&raidView==='detail')byId('raidMessage').textContent=updated
            ? 'Updated '+updated+' team '+(updated===1?'character.':'characters.') : 'Team roles are up to date.';
        }catch(error){if(activeRaid===event.id)raidError(error);}
        finally{update.disabled=false;}
      });
      actions.append(update);
    }
    for (const state of [event.state === 'Open' ? 'Locked' : 'Open', 'Cancelled']) {
      if (event.state === state) continue;
      const button = raidElement('button',{ Open:'Reopen sign-ups', Locked:'Lock sign-ups', Cancelled:'Cancel raid' }[state],
        state === 'Cancelled' ? 'raid-control-danger' : undefined);
      button.type = 'button';
      button.addEventListener('click', async () => {
        if (state === 'Cancelled' && !await showSolsticeDialog({
          title:'Cancel raid?', message:'Sign-ups will close for this raid.', confirmLabel:'Cancel raid', cancelLabel:'Keep raid', danger:true,
        })) return;
        if (!button.isConnected || activeRaid !== event.id) return;
        changeRaid(event.id, { action:'state', state });
      });
      actions.append(button);
    }
    const scheduled = Boolean(config.teamSchedule?.id);
    const remove = raidElement('button',scheduled?'Remove occurrence':'Delete raid','raid-control-danger');
    remove.type = 'button';
    remove.addEventListener('click',async()=>{
      const message = scheduled
        ? 'Remove this occurrence of “'+event.title+'” from Events? The recurring schedule and sign-up history are kept.'
        : 'Permanently delete “'+event.title+'”? This removes all sign-ups, preparation tasks, and loot reserves for this occurrence and disables its invite link.';
      if (!await showSolsticeDialog({
        title:scheduled?'Remove occurrence?':'Delete raid?', message,
        confirmLabel:scheduled?'Remove occurrence':'Delete raid', danger:true,
      }) || !remove.isConnected || activeRaid !== event.id) return;
      remove.disabled = true;
      try {
        await raidRequest('/'+event.id,{action:'delete'});
        if (workspaceGoal === event.id) setWorkingRaid('');
        if (activeRaid === event.id) {
          await openRaidView('manage');
          byId('raidMessage').textContent = scheduled?'Occurrence removed.':'Raid deleted.';
        }
      } catch (error) {
        if (activeRaid === event.id) raidError(error);
      } finally { remove.disabled = false; }
    });
    actions.append(remove);
  }
  signupForm.hidden = event.state !== 'Open';
  const requirements = byId('raidRequirements');
  requirements.replaceChildren();
  requirements.hidden = !config.requirements && !config.softReserve;
  if (config.requirements) requirements.append(raidElement('p',config.requirements));
  if (config.softReserve) {
    const link = raidElement('a','Open soft reserves');
    link.href = config.softReserve; link.target = '_blank'; link.rel = 'noopener noreferrer';
    requirements.append(link);
  }
  byId('raidLink').value = raidInviteUrl(event);
  byId('copyRaid').textContent = 'Copy link';
  const going = roster.filter(row => row.status === 'Going');
  raidStats(byId('raidStats'), [...raidRoles.map(role => [role, going.filter(row => row.role === role).length + (config.roles ? ' / ' + config.roles[role] : '')]),['Going / capacity',going.length + ' / ' + event.size]]);
  const picker = byId('signupCharacter');
  picker.replaceChildren(new Option('Enter manually',''));
  savedCharacters.forEach((item,index) => picker.add(new Option(item.name+' · '+item.class_name,String(index))));
  signupForm.reset();
  if (!mine) {
    const preferred = byId('guildCharacter').value;
    const index = savedCharacters.findIndex(item=>item.name === preferred);
    if (index >= 0) { picker.value = String(index);picker.dispatchEvent(new Event('change')); }
  }
  if (mine) {
    signupForm.elements.character.value = mine.character;
    signupForm.elements.className.value = mine.class_name;
    signupForm.elements.role.value = mine.role;
    signupForm.elements.status.value = ['Pending','Waitlist'].includes(mine.status) ? 'Going' : mine.status;
    byId('raidMessage').textContent = [event.notes, 'Your RSVP: '+mine.status].filter(Boolean).join(' · ');
  }
  renderRoster({ event, organizer, roster });
  const planner = byId('raidEventPlanner');
  const overviewIssues = byId('raidOverviewIssues');
  overviewIssues.replaceChildren();
  byId('raidDetailTabs').hidden = !organizer;
  const overviewUrl = new URL('/?'+new URLSearchParams({tool:'raid',view:'detail',raid:event.id}),location.origin);
  byId('raidOverviewTab').href = overviewUrl.href;
  overviewUrl.searchParams.set('tab','groups');
  byId('raidPlannerTab').href = overviewUrl.href;
  overviewUrl.searchParams.set('tab','team');
  byId('raidTeamTab').href=overviewUrl.href;
  overviewUrl.searchParams.set('tab','logs');
  byId('raidLogsTab').href=overviewUrl.href;
  const logsPanel=byId('raidDetailLogs');
  logsPanel.replaceChildren();
  loadDetailLogs=organizer ? () => {
    const content=raidElement('div');
    logsPanel.append(content);
    renderRaidLogs(content,data);
  } : null;
  if(organizer)renderTeamRsvps(byId('raidDetailTeam'),event,data.teamChoices||[]);
  byId('raidGroupSummary').hidden = organizer;
  if (organizer) {
    const players = going.map(player => {
      const available = armorySpecs[player.class_name] ?? [];
      const savedSpec = (player.flyer_spec || player.spec || '').toLowerCase();
      const spec = available.find(([name]) => name.toLowerCase() === savedSpec)?.[0] ?? '';
      return {character:{key:player.member,name:player.character},className:player.class_name,
        spec,role:player.role,group:player.group_no};
    });
    renderRaidComposition(planner,{specs:armorySpecs,raidNames:{[event.size]:event.title},eventPlanner:{
      plan:{size:event.size,players},
      issuesRoot:overviewIssues,
      save:changes=>raidRequest('/'+event.id,{action:'save-groups',changes}),
    }});
  } else {
    planner.replaceChildren();
    const groups = byId('raidGroups');
    groups.replaceChildren();
    for (let group = 1; group <= event.size/5; group++) {
      const card = raidElement('div');
      const assigned = going.filter(row => row.group_no === group);
      card.append(raidElement('strong','Group '+group+' · '+assigned.length+'/5'));
      for (const player of assigned) card.append(raidElement('p',player.character+' · '+player.role));
      groups.append(card);
    }
  }
  selectRaidDetailTab(organizer ? new URLSearchParams(location.search).get('tab') : 'overview');
  byId('raidDetail').hidden = false;
  signupForm.hidden = event.state !== 'Open';
}

function selectRaidDetailTab(tab) {
  const selected=['team','groups','logs'].includes(tab)?tab:'overview';
  for(const [value,linkId,panelId] of [['overview','raidOverviewTab','raidDetailOverview'],['groups','raidPlannerTab','raidDetailPlanner'],['team','raidTeamTab','raidDetailTeam'],['logs','raidLogsTab','raidDetailLogs']]){
    const active=value===selected;
    byId(panelId).hidden=!active;
    if(active)byId(linkId).setAttribute('aria-current','page');
    else byId(linkId).removeAttribute('aria-current');
  }
  if(selected==='logs' && loadDetailLogs){
    loadDetailLogs();
    loadDetailLogs=null;
  }
}
for (const [id, tab] of [['raidOverviewTab','overview'],['raidPlannerTab','groups'],['raidTeamTab','team'],['raidLogsTab','logs']]) {
  byId(id).addEventListener('click',event=>{
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.href !== event.currentTarget.href) history.pushState(null,'',event.currentTarget.href);
    selectRaidDetailTab(tab);
  });
}

function renderRoster({ event, organizer, roster }) {
  const going = roster.filter(player => player.status === 'Going');
  raidStats(byId('readinessSummary'), ['Ready','Blocked','Unreviewed'].map(value =>
    [value, going.filter(player => readinessOf(player) === value).length]));
  const rows = byId('raidRoster');
  rows.replaceChildren();
  const filter = byId('rosterFilter').value;
  const role = byId('rosterRole').value;
  const readiness = byId('rosterReadiness').value;
  const search = byId('rosterSearch').value.trim().toLowerCase();
  const visibleRoster = roster.filter(player =>
    (!filter || player.status === filter) && (!role || player.role === role) &&
    (!readiness || readinessOf(player) === readiness) &&
    (!search || (player.character+' '+player.class_name).toLowerCase().includes(search)));
  if (!visibleRoster.length) rows.append(raidElement('p','No sign-ups match this view.'));
  for (const player of visibleRoster) {
    const row = raidElement('div',null,'raid-row');
    row.dataset.wowClass = player.class_name;
    const spec = player.flyer_spec || player.spec;
    const playerInfo = raidElement('div');
    playerInfo.append(raidElement('strong',player.character),raidElement('small',[player.class_name,spec,player.role,player.status,player.flyer_guest ? 'Flyer guest' : ''].filter(Boolean).join(' · ')));
    const readinessState = readinessOf(player);
    playerInfo.append(raidElement('span', readinessState, 'readiness-badge '+readinessState.toLowerCase()));
    if (player.assignment) playerInfo.append(raidElement('p', player.assignment));
    const identity = raidElement('div',null,'raid-roster-identity');
    identity.append(characterIcons(player.class_name,spec),playerInfo);
    const actions = raidElement('div',null,'raid-actions');
    const gear = raidElement('a','View gear','button gold');
    const gearParams = new URLSearchParams({character:player.character,name:player.armorySlug || player.character,raid:event.id,tab:'gear'});
    gear.href = '/character?'+gearParams;
    gear.setAttribute('aria-label','View gear for '+player.character);
    actions.append(gear);
    row.append(identity,actions);
    if (organizer) {
      const review = raidElement('select');
      review.setAttribute('aria-label','Review RSVP for '+player.character);
      review.add(new Option('Review RSVP',''));
      for (const status of ['Going','Bench','Waitlist','Declined']) review.add(new Option(status,status));
      review.addEventListener('change', () => { if (review.value) changeRaid(event.id,{action:'review',member:player.member,status:review.value}); });
      const assignment = raidElement('input');
      assignment.placeholder = 'Raid assignment'; assignment.value = player.assignment; assignment.maxLength = 160;
      assignment.setAttribute('aria-label','Assignment for '+player.character);
      assignment.addEventListener('change',()=>changeRaid(event.id,{action:'assignment',member:player.member,assignment:assignment.value}));
      const history = raidElement('button','Reserve history');
      history.addEventListener('click',()=>showReserveHistory(event.id,'member:'+player.member,player.character));
      actions.append(review,assignment,history);
    }
    row.append(reviewCharacter(event, player, organizer));
    rows.append(row);
  }
}

async function changeRaid(id, update) {
  try {
    await raidRequest('/'+id, update);
    if (activeRaid === id) await openRaidView('detail',id);
    else if (raidView === 'roster' && workspaceGoal === id) await openRaidView('roster',null,false);
  } catch (error) { raidError(error); }
}
function downloadRaidCalendar(event) {
  const stamp = value => new Date(value).toISOString().replace(/[-:]|\.\d{3}/g,'');
  const escape = value => value.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&');
  const data = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Solstice//Raid Planner//EN','BEGIN:VEVENT',
    'UID:'+event.id+'@solstice','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(event.starts_at),
    'SUMMARY:'+escape(event.title),'DESCRIPTION:'+escape(event.notes),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
  const href = URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = href; link.download = 'solstice-raid.ics'; link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
for (const id of ['rosterFilter','rosterRole','rosterReadiness','rosterSearch']) {
  byId(id).addEventListener(id === 'rosterSearch' ? 'input' : 'change', () => {
    if (activeRaidData) renderRoster(activeRaidData);
  });
}
byId('raidTab').addEventListener('click',()=>openRaidView('guildDashboard'));
const compactButton = byId('navCompact');
function compactNav(compact) {
  document.body.classList.toggle('nav-compact',compact);
  try { solsticeTabPreferences.setItem('solstice-compact',String(compact)); } catch {}
  compactButton.title = compact ? 'Expand sidebar' : 'Collapse sidebar';
  compactButton.setAttribute('aria-label',compactButton.title);
  compactButton.setAttribute('aria-expanded',String(!compact));
}
try { if (solsticeTabPreferences.getItem('solstice-compact')==='true') compactNav(true); } catch {}
compactButton.addEventListener('click',()=>compactNav(!document.body.classList.contains('nav-compact')));
const raidMenuToggle = byId('raidMenuToggle');
raidMenuToggle.addEventListener('click', () => {
  raidMenuToggle.setAttribute('aria-expanded', String(raidMenuToggle.getAttribute('aria-expanded') !== 'true'));
});
byId('raidMenu').addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !raidMenuToggle.getClientRects().length) return;
  raidMenuToggle.setAttribute('aria-expanded','false');
  raidMenuToggle.focus();
});
for (const node of document.querySelectorAll('[data-raid-view]')) node.addEventListener('click', () => {
  openRaidView(node.dataset.raidView);
  if (raidMenuToggle.getClientRects().length) byId('raidTitle').focus();
});
for (const node of document.querySelectorAll('[data-raid-tab]')) node.addEventListener('click',()=>openRaidView(node.dataset.raidTab));
function showCharacterDialog(editing = false) {
  if (!editing) characterForm.reset();
  byId('characterDialogTitle').textContent = editing ? 'Edit character' : 'Add character';
  byId('characterFormMessage').textContent = '';
  characterForm.hidden = false;
  byId('characterDialog').showModal();
  byId('closeCharacterDialog').setAttribute('aria-label',editing?'Close edit character':'Close add character');
  characterForm.elements.name.readOnly=editing;
  characterForm.elements.name.focus();
}
byId('closeCharacterDialog').addEventListener('click',()=>byId('characterDialog').close());
byId('characterDialog').addEventListener('click',event=>{
  const bounds = event.currentTarget.getBoundingClientRect();
  if (event.target === event.currentTarget && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) event.currentTarget.close();
});
byId('newRaid').addEventListener('click',()=>{
  if (raidView === 'characters') { showCharacterDialog(); return; }
  if (raidView === 'calendar') {
    openGuildEventForm?.();
    return;
  }
  raidForm.reset();
  openRaidView('new');
});
byId('raidNext').addEventListener('click',()=>{
  for (const field of raidForm.querySelectorAll('[data-step="'+wizardStep+'"] :is(input,select)')) if (!field.reportValidity()) return;
  if (wizardStep === 1) {
    if (groupPlanner.players().length > Number(raidForm.elements.size.value)) {
      raidError(new Error('Remove extra planned characters to fit the selected raid size.'));
      return;
    }
    const first = raidSchedule.value();
    if (!first || +first <= Date.now()) {
      raidError(new Error(raidSchedule.hasDate() ? 'Choose a valid future start time.' : 'Choose a raid date.'));
      raidSchedule.focus();
      return;
    }
    raidForm.elements.startsAt.value = first.toISOString();
  }
  if (wizardStep === 1 && roleSlotFields.reduce((sum, field) => sum + Number(field.value), 0) !== Number(raidForm.elements.size.value)) {
    raidError(new Error('Role slots must add up to the raid size.'));
    return;
  }
  byId('raidMessage').textContent = '';
  setWizardStep(wizardStep+1);
});
byId('raidBack').addEventListener('click',()=>wizardStep ? setWizardStep(wizardStep-1) : openRaidView('manage'));
raidForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (wizardStep !== 2) return;
  const data = Object.fromEntries(new FormData(raidForm));
  const first = raidSchedule.value();
  if (!first || +first <= Date.now()) {
    setWizardStep(1);
    raidError(new Error('Choose a valid future start time.'));
    return;
  }
  data.startsAt = first.toISOString();
  data.weeks = data.repeatWeekly === 'on' ? Number(data.weeks) : 1;
  data.dates = Array.from({length:Number(data.weeks)}, (_, index) => {
    const date = new Date(first);
    date.setDate(date.getDate() + index * 7);
    return date.toISOString();
  });
  data.slots = Object.fromEntries(raidRoles.map((role,index) => [role,Number(roleSlotFields[index].value)]));
  data.groupPlan = groupPlanner.players();
  for (const flag of ['review','waitlist']) data[flag] = data[flag] === 'on';
  const button = byId('raidSubmit');
  button.disabled = true;
  try {
    const { id } = await raidRequest('',data);
    setWorkingRaid(id);
    raidForm.reset();
    await openRaidView('readiness');
  }
  catch (error) { raidError(error); }
  finally { button.disabled = false; }
});
characterForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const button = characterForm.querySelector('button');
  button.disabled = true;
  try { await raidRequest('characters',Object.fromEntries(new FormData(characterForm))); characterForm.reset(); await openRaidView('characters'); }
  catch (error) { byId('characterFormMessage').textContent = error.message; }
  finally { button.disabled = false; }
});
byId('signupCharacter').addEventListener('change',event=>{
  if (event.target.value === '') return;
  const item = savedCharacters[Number(event.target.value)];
  signupForm.elements.character.value = item.name;
  signupForm.elements.className.value = item.class_name;
  signupForm.elements.role.value = item.role;
});
signupForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const id = activeRaid;
  const button = signupForm.querySelector('button');
  button.disabled = true;
  try { await raidRequest('/'+id,{ ...Object.fromEntries(new FormData(signupForm)),action:'signup' }); if (activeRaid === id) await openRaidView('detail',id); }
  catch (error) { raidError(error); }
  finally { button.disabled = false; }
});
function raidInviteUrl(event) {
  const path = event.flyer_id ? '/event/'+event.flyer_id : '/raid/'+event.id;
  return new URL(path,location.origin).href;
}
async function copyRaidInvite(button,field) {
  try {
    await navigator.clipboard.writeText(field.value);
    button.textContent = 'Copied!';
  } catch {
    field.hidden = false;
    field.focus();
    field.select();
  }
}
byId('copyReadinessInvite').addEventListener('click',()=>copyRaidInvite(byId('copyReadinessInvite'),byId('readinessInviteLink')));
byId('copyRaid').addEventListener('click',()=>copyRaidInvite(byId('copyRaid'),byId('raidLink')));
function writeRoute(tool, view, raid, showAllEvents = false) {
  const url = new URL('/',location.origin);
  if (raid) {
    url.search = new URLSearchParams({tool:'raid',view:'detail',raid});
    const current = new URLSearchParams(location.search);
    if (current.get('raid') === raid && current.get('tab') === 'groups') url.searchParams.set('tab','groups');
  } else {
    url.searchParams.set('tool',tool);
    if (tool === 'raid' && view && view !== 'signups') url.searchParams.set('view',view);
    if (view === 'calendar' && showAllEvents) url.searchParams.set('scope','all');
  }
  if (url.href !== location.href) history.pushState(null,'',url);
}
let guildCharacterChoices = [];
function syncActiveCharacterRows(name){
  for(const button of document.querySelectorAll('[data-pick-character]')){
    const active=button.dataset.pickCharacter===name;
    button.textContent=active?'Active':'Use';
    button.setAttribute('aria-label',(active?'Active character: ':'Use ')+button.dataset.pickCharacter);
    button.setAttribute('aria-pressed',String(active));
    button.disabled=active;
  }
}
function rememberGuildCharacter(name) {
  const character = guildCharacterChoices.find(item=>item.name === name);
  if (!character) return;
  byId('guildCharacterIcon').replaceChildren(characterIcons(character.class_name));
  byId('guildCharacter').value = name;
  syncActiveCharacterRows(name);
  byId('guildCharacterName').textContent = name;
  document.querySelector('.guild-character-caption').textContent = character.class_name || 'Playing as';
  const identity = name + (character.class_name ? ' · '+character.class_name : '');
  byId('guildCharacterTrigger').title = identity;
  byId('guildCharacterTrigger').setAttribute('aria-label','Active character: '+identity);
  for (const option of byId('guildCharacterOptions').children) option.setAttribute('aria-selected',String(option.dataset.name === name));
  try { solsticeLocalPreferences.setItem('solstice-active-character',name); } catch {}
}
function closeGuildCharacterMenu(focus = false) {
  byId('guildCharacterOptions').hidden = true;
  byId('guildCharacterTrigger').setAttribute('aria-expanded','false');
  if (focus) byId('guildCharacterTrigger').focus();
}
function openGuildCharacterMenu() {
  if (byId('guildCharacter').disabled) return;
  byId('guildCharacterOptions').hidden = false;
  byId('guildCharacterTrigger').setAttribute('aria-expanded','true');
  const options = [...byId('guildCharacterOptions').children];
  (options.find(option=>option.getAttribute('aria-selected') === 'true') ?? options[0])?.focus();
}
function buildGuildCharacterOptions() {
  const list = byId('guildCharacterOptions');list.replaceChildren();
  for (const character of guildCharacterChoices) {
    const option = raidElement('button');option.type = 'button';option.tabIndex = -1;
    option.setAttribute('role','option');option.setAttribute('aria-selected','false');option.dataset.name = character.name;
    const icons = characterIcons(character.class_name);icons.setAttribute('aria-hidden','true');
    option.append(icons,raidElement('span',character.name+(character.class_name ? ' · '+character.class_name : '')));
    option.addEventListener('click',()=>{
      byId('guildCharacter').value=character.name;closeGuildCharacterMenu(true);
      byId('guildCharacter').dispatchEvent(new Event('change'));
    });list.append(option);
  }
}
byId('guildCharacterTrigger').addEventListener('click',()=>{
  if (byId('guildCharacterOptions').hidden) openGuildCharacterMenu();else closeGuildCharacterMenu();
});
byId('guildCharacterTrigger').addEventListener('keydown',event=>{
  if (['ArrowDown','ArrowUp'].includes(event.key)) { event.preventDefault();openGuildCharacterMenu(); }
  if (event.key === 'Escape') closeGuildCharacterMenu();
});
byId('guildCharacterOptions').addEventListener('keydown',event=>{
  const options=[...byId('guildCharacterOptions').children];
  const index=options.indexOf(document.activeElement);
  if (['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
    event.preventDefault();
    const next=event.key === 'Home' ? 0 : event.key === 'End' ? options.length-1 : (index+(event.key === 'ArrowDown' ? 1 : -1)+options.length)%options.length;
    options[next]?.focus();
  } else if (event.key === 'Escape') { event.preventDefault();event.stopPropagation();closeGuildCharacterMenu(true); }
});
document.addEventListener('click',event=>{if (!event.target.closest('.guild-character-control')) closeGuildCharacterMenu();});
document.addEventListener('focusin',event=>{if (!event.target.closest('.guild-character-control')) closeGuildCharacterMenu();});
function notifyGuildCharacter(name) {
  rememberGuildCharacter(name);
  const link = document.querySelector('.guild-planner-link');
  if (link) link.href = '/gear-planner?character='+encodeURIComponent(name);
  if (location.pathname === '/gear-planner') {
    const url = new URL(location.href);url.searchParams.set('character',name);history.replaceState(null,'',url);
  }
  document.dispatchEvent(new CustomEvent('guild-character-change',{detail:{name}}));
  if (activeRaid && !signupForm.elements.character.value) {
    const index = savedCharacters.findIndex(item=>item.name === name);
    if (index >= 0) { byId('signupCharacter').value=String(index);byId('signupCharacter').dispatchEvent(new Event('change')); }
  }
}
byId('guildCharacter').addEventListener('change',event=>{
  const name = event.target.value;
  notifyGuildCharacter(name);
  if (location.pathname === '/character') {
    const item = guildCharacterChoices.find(item=>item.name === name);
    if (item?.armorySlug) location.href='/character?character='+encodeURIComponent(name)+'&name='+encodeURIComponent(item.armorySlug);
    else location.href='/?tool=raid&view=characters';
  } else if (activeRaid) {
    const index = savedCharacters.findIndex(item=>item.name === name);
    if (index >= 0) { byId('signupCharacter').value=String(index);byId('signupCharacter').dispatchEvent(new Event('change')); }
  }
});
document.addEventListener('guild-character-selected',event=>notifyGuildCharacter(event.detail.name));
function applyCharacterChoices(data){
    const picker=byId('guildCharacter');
    const current=picker.value;
    guildCharacterChoices = data.signupCharacters ?? data.characters ?? [];
    picker.replaceChildren();
    for (const item of guildCharacterChoices) picker.add(new Option(item.name+(item.class_name ? ' · '+item.class_name : ''),item.name));
    buildGuildCharacterOptions();
    if (!guildCharacterChoices.length) { picker.disabled=true;byId('guildCharacterIcon').replaceChildren();byId('guildCharacterTrigger').disabled=true;byId('guildCharacterTrigger').setAttribute('aria-label','Add a character');picker.add(new Option('Add a character',''));byId('guildCharacterName').textContent='Add a character';return; }
    let stored;try { stored=solsticeLocalPreferences.getItem('solstice-active-character'); } catch {}
    const requested = new URLSearchParams(location.search).get('character');
    const selected = guildCharacterChoices.find(item=>item.name===current)?.name || guildCharacterChoices.find(item=>item.name.toLowerCase() === requested?.toLowerCase())?.name || guildCharacterChoices.find(item=>item.name === stored)?.name || guildCharacterChoices[0].name;
    picker.disabled = false;byId('guildCharacterTrigger').disabled=false;notifyGuildCharacter(selected);
}
async function loadGuildCharacterChoices() {
  const picker = byId('guildCharacter');
  try {
    const data = await raidRequest('characters');
    applyCharacterChoices(data);
  } catch { picker.replaceChildren(new Option('Characters unavailable',''));byId('guildCharacterName').textContent='Characters unavailable'; }
}
const guildCharactersReady = loadGuildCharacterChoices();
function route() {
  const params = new URLSearchParams(location.search);
  if (location.pathname === '/gear-planner') {
    byId('raidPanel').hidden = false;
    byId('raidTab').setAttribute('aria-pressed','true');
    byId('auctionTab').setAttribute('aria-pressed','false');
    byId('hallLocation').textContent = 'Gear Planner';
    byId('raidPanel').addEventListener('click',event=>{
      const item = event.target.closest('[data-raid-view]');
      if (!item) return;
      event.preventDefault();event.stopImmediatePropagation();
      location.href = '/?tool=raid&view='+encodeURIComponent(item.dataset.raidView);
    },true);
    document.querySelector('.guild-topbar').addEventListener('click',event=>{
      const item = event.target.closest('#raidTab,#auctionTab,#professionTab');
      if (!item) return;
      event.preventDefault();event.stopImmediatePropagation();
      location.href = '/?tool='+({raidTab:'raid',auctionTab:'auction',professionTab:'profession'})[item.id];
    },true);
    document.querySelector('.guild-planner-link').setAttribute('aria-current','page');

    return;
  }
  if (location.pathname === '/character') {
    byId('hallLocation').textContent = 'Character';
    const player = {character:params.get('character') || params.get('name') || 'Character',armorySlug:params.get('name'),class_name:params.get('class'),rulesetId:Number(params.get('ruleset')) || undefined,region:params.get('region')||'us'};
    const raid = params.get('raid');
    if (raid) {
      raidRequest('/'+encodeURIComponent(raid)+'?armory=1').then(data=>{
        const member = data.roster?.find(row=>row.character.toLowerCase() === player.character.toLowerCase());
        openCharacterSheet(member ? {...player,...member,armorySlug:member.armorySlug || player.armorySlug} : player,data.event,data.organizer);
      }).catch(()=>openCharacterSheet(player));
    } else openCharacterSheet(player);
    return;
  }
  const tool = params.get('tool');
  if (tool === 'raid') {
    const id = params.get('raid');
    const view = params.get('view');
    openRaidView(id ? 'detail' : [...workspaceViews,'recruitment','raiding','groupPlanner','signups','calendar','discover','characters','guildDashboard','guildChat','craftingDirectory','softReserves','guildCharacters','manage','new'].includes(view) ? view : 'guildDashboard',id,false,params.get('scope') === 'all');
  } else {
    ++raidRevision;
    activeRaid = null;
    setView(tool === 'profession' ? 'profession' : 'auction');
  }
}
window.addEventListener('popstate',route);
for (const [id, tool] of [['auctionTab','auction'],['professionTab','profession']]) {
  byId(id).addEventListener('click',() => {
    if (['/character','/gear-planner'].includes(location.pathname)) { location.href='/?tool='+tool;return; }
    writeRoute(tool);route();
    byId('raidMenuToggle').setAttribute('aria-expanded','false');
  });
}
route();
let lastSessionRenewal = 0;
async function keepSessionActive() {
  if (document.hidden || Date.now()-lastSessionRenewal < 15*60*1000) return;
  lastSessionRenewal = Date.now();
  try {
    const response = await fetch('/api/session',{method:'POST'});
    if (response.status === 401) {
      const status = document.querySelector('.guild-discord-status');
      status.dataset.expired = 'true';
      status.setAttribute('aria-label','Sign-in expired');
      byId('discordConnection').textContent = 'Session Expired';
    }
  } catch { /* Retry on the next activity check. */ }
}
keepSessionActive();
setInterval(keepSessionActive,60*1000);
document.addEventListener('visibilitychange',keepSessionActive);
const discordAccount = document.querySelector('.guild-discord-account');
const discordTrigger = byId('discordAccountTrigger');
const discordCard = byId('discordAccountCard');
let discordHideTimer;
function showDiscordAccount(open) {
  clearTimeout(discordHideTimer);
  discordCard.hidden = !open;
  discordTrigger.setAttribute('aria-expanded',String(open));
  if (open && matchMedia('(max-width:900px)').matches) {
    discordCard.scrollIntoView({block:'nearest',behavior:'instant'});
  }
}
discordCard.addEventListener('click',event=>{if (event.target.closest('[data-raid-view]')) showDiscordAccount(false);});
const discordHover = matchMedia('(hover: hover) and (min-width:901px)');
discordAccount.addEventListener('mouseenter', () => {
  if (discordHover.matches) showDiscordAccount(true);
});
discordAccount.addEventListener('mouseleave',()=>{
  discordHideTimer = setTimeout(()=>{
    if (!discordAccount.contains(document.activeElement)) showDiscordAccount(false);
  },180);
});
discordTrigger.addEventListener('click', () => showDiscordAccount(discordHover.matches || discordCard.hidden));
discordAccount.addEventListener('focusout',event=>{
  if (!discordAccount.contains(event.relatedTarget)) showDiscordAccount(false);
});
document.addEventListener('pointerdown',event=>{
  if (!discordAccount.contains(event.target)) showDiscordAccount(false);
});
discordAccount.addEventListener('keydown',event=>{
  if (event.key === 'Escape') {
    discordTrigger.focus();
    showDiscordAccount(false);
    event.preventDefault();
  }
});
fetch('/api/session').then(response => response.ok ? response.json() : null)
  .then(session => {
    if (!session) return;
    byId('recruitmentNav').hidden = !session.canRecruit;
    const username = session.username ? '@'+session.username : session.displayName;
    byId('guildIdentity').textContent = session.displayName || username;
    byId('discordCardName').textContent = session.displayName || username;
    byId('discordCardUsername').textContent = session.username && session.displayName ? username : '';
    if(session.battleNet){
      const trigger=byId('discordAccountTrigger');
      trigger.setAttribute('aria-label','Solstice account');
      byId('discordAccountCard').setAttribute('aria-label','Solstice account');
      trigger.querySelector('small').textContent='Battle.net';
      trigger.querySelector('use').setAttribute('href','/assets/tabler-icons.svg?v=theme-3#user-circle');
      trigger.querySelector('.guild-discord-status').setAttribute('aria-label','Signed in with Battle.net');
      byId('discordCardUsername').textContent='Battle.net';
    }
    const profile = session.discordProfile;
    const server = profile?.server;
    const avatar=byId('discordProfileAvatar');avatar.textContent=(session.displayName||username||'S').charAt(0).toUpperCase();
    if(profile?.avatarUrl){const image=raidElement('img');image.src=profile.avatarUrl;image.alt='';image.addEventListener('error',()=>{image.remove();avatar.textContent=(session.displayName||'S').charAt(0).toUpperCase();},{once:true});avatar.replaceChildren(image);}
    byId('discordConnection').textContent=server?.name||'Connected to Solstice';
  }).catch(()=>{
    byId('discordConnection').textContent = 'Account details unavailable';
  });
byId('refreshCraft').addEventListener('click', () => {
  loadCrafts();
  if (!loading) refresh();
});
byId('craftSort').addEventListener('change', renderCrafts);
byId('craftQuery').addEventListener('input', renderCrafts);
byId('profitable').addEventListener('change', renderCrafts);
function refreshFeeds() {
  refresh();
  if (!byId('professionPanel').hidden) loadCrafts();
  if (weeklyGoldVisible()) refreshWeeklyGold();
}

if (!['/character','/gear-planner'].includes(location.pathname)) { refreshFeeds(); setInterval(refreshFeeds, refreshInterval); }
document.addEventListener('visibilitychange', () => {
  if (!['/character','/gear-planner'].includes(location.pathname) && !document.hidden && Date.now() - lastFeedCheck >= refreshInterval) refreshFeeds();
});
if (!['/character','/gear-planner'].includes(location.pathname)) loadNames();
</script></main>${cookieBanner}</body></html>`;

const market = 'forever.normal.alliance.us';
const professions = professionTiles.map(([name]) => name);
const categories = new Set(auctionCategories.flatMap(([id, , alternate]) => alternate ? [id, alternate] : [id]));

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    if (pathname === '/privacy' || pathname === '/privacy/') return publicPrivacy(request.method);
    if (pathname === '/terms' || pathname === '/terms/') return publicTerms(request.method);
    if (!authReady(env)) return new Response('Configure Discord and D1 before opening the guild site.', { status: 503 });
    if (pathname==='/login') return loginPage(request,env,url);
    if (pathname.startsWith('/auth/')) {
      try { return await discordAuth(request, env, url); }
      catch { return Response.redirect(url.origin + '/?login=unavailable', 303); }
    }
    let session;
    try { session = await sessionFor(request, env); }
    catch { return new Response('Guild session storage is unavailable.', { status: 503 }); }
    const account=session;
    if(account?.publicOnly)session=null;
    if(pathname==='/character-lookup' && request.method==='GET')return characterLookup(env,url,account);
    if(pathname==='/api/personal-plans')return personalPlans(request,env.DB,url,account);
    if(request.method==='GET' && (pathname==='/talent-builder'||pathname==='/group-comp'||(pathname==='/gear-planner' && (!session||url.searchParams.has('public'))))){
      return publicPlanner(pathname,account);
    }
    const sr = pathname.match(/^\/(api\/)?soft-reserve(?:\/([a-f0-9]{32}))?\/?$/);
    if (sr) {
      try { return await softReserves(request,env,url,account,Boolean(sr[1]),sr[2]); }
      catch { return Response.json({error:'Soft reserves are temporarily unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}}); }
    }
    if (pathname==='/beta/logs' || pathname==='/beta/logs/' || pathname==='/api/beta/logs') return betaLogs(request,env,url,session);
    const eventPath = pathname.match(/^\/event\/([0-9a-f]{32})$/);
    if (eventPath) {
      if (!['GET', 'HEAD', 'POST'].includes(request.method)) {
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD, POST' } });
      }
      try {
        const response = await publicEventPage(request, env, url, eventPath[1], session, raidRoles);
        return request.method === 'HEAD' ? new Response(null, response) : response;
      } catch { return new Response('Event storage is unavailable.', { status: 503 }); }
    }
    const raidPath = pathname.match(/^\/raid\/([0-9a-f-]{36})$/);
    if (raidPath && request.method === 'POST') {
      if (!sameOriginWrite(request,url)) return new Response('Invalid origin.',{status:403});
      if (!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) {
        return new Response('Invalid reserve form.',{status:415});
      }
      try { return await requestGuestReserves(env.DB,raidPath[1],await request.formData()); }
      catch { return new Response('Reserve requests are unavailable.',{status:503}); }
    }
    const legacyRaidId = pathname === '/' && url.searchParams.get('tool') === 'raid' ? url.searchParams.get('raid') : null;
    const memberDetail = session && url.searchParams.get('view') === 'detail';
    if (['GET','HEAD'].includes(request.method) && (raidPath || (/^[0-9a-f-]{36}$/.test(legacyRaidId ?? '') && !memberDetail && !url.searchParams.has('login')))) {
      try {
        const reserveRequested = url.searchParams.get('reserve') === 'requested';
        if (raidPath && !reserveRequested && url.searchParams.get('view') !== 'reserves') {
          const raid = await env.DB.prepare('SELECT flyer_id FROM raids WHERE id = ?').bind(raidPath[1]).first();
          if (raid?.flyer_id) return new Response(null,{status:302,headers:{
            Location:'/event/'+raid.flyer_id,'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow',
          }});
        }
        const response = await publicRaidPage(env, raidPath?.[1] ?? legacyRaidId, raidRoles, session, reserveRequested);
        return request.method === 'HEAD' ? new Response(null,response) : response;
      }
      catch { return new Response('Raid storage is unavailable.', { status: 503 }); }
    }
    if (pathname === '/api/wowhead-news' && request.method === 'GET') return wowheadNews();
    try {
      const articleImage = pathname.match(/^\/chronicle\/images\/([0-9a-f-]{36})$/);
      if (articleImage || pathname === '/cms/images') {
        return await articleImagePage(request, env, url, canEditArticles(env, session), articleImage?.[1]);
      }
      if (pathname === '/cms') return await cmsPage(request, env, url, session);
      const article = pathname.match(/^\/chronicle\/([0-9a-f-]{36})$/);
      if (article && request.method === 'GET') return await articlePage(env, article[1], account);
      if (pathname === '/' && (!session || !url.searchParams.has('tool') || url.searchParams.has('login'))) {
        return await publicHome(env, url, account);
      }
    } catch {
      return new Response('Guild Chronicle storage is unavailable. Check that migrations have run.', { status: 503 });
    }
    if (!session && request.method === 'GET' && ['/character','/gear-planner'].includes(pathname)) return Response.redirect(url.origin+'/login?next='+encodeURIComponent(pathname+url.search),303);
    if (!session) return Response.json({ error: 'Sign in to continue.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    if (pathname === '/gear-planner' && request.method === 'GET') return new Response(gearPlannerPage(page),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store'}});
    if (pathname === '/api/recruitment') {
      try { return await recruitmentApi(request,env,session); }
      catch { return Response.json({error:'Recruitment is unavailable. Please try again.'},{status:503}); }
    }
    if (pathname === '/api/guild-soft-reserves') {
      try { return await guildSoftReserves(request,env,url,session); }
      catch { return Response.json({error:'Reserve history is temporarily unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}}); }
    }
    if (pathname === '/api/raid-teams') {
      try { return await raidTeamsApi(request,env,url,session); }
      catch { return Response.json({error:'Raid teams are temporarily unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}}); }
    }
    if (pathname === '/api/raid-compositions') {
      try { return await raidCompositionsApi(request,env,url,session); }
      catch { return Response.json({error:'Saved compositions are temporarily unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}}); }
    }
    if (pathname === '/api/gear-planner') {
      try { return await gearPlannerApi(request,env,url,session); }
      catch { return Response.json({error:'Gear planner unavailable.'},{status:503}); }
    }
    if (pathname === '/api/crafting-directory') {
      try { return await craftingDirectory(request, env, url, session, professions); }
      catch { return Response.json({ error: 'Crafting Directory is temporarily unavailable.' }, { status: 502, headers: { 'Cache-Control': 'no-store' } }); }
    }
    if (pathname === '/api/raid-loot-awards') {
      try { return await guildRecords(request, env, url, session.discord_id); }
      catch { return Response.json({ error: 'Guild records are temporarily unavailable.' }, { status: 503 }); }
    }
    if (pathname === '/api/guild-chat' && session.discord_id.startsWith('bnet:')) return Response.json({error:'Discord sign-in is required for guild chat.'},{status:403});
    if (pathname === '/api/guild-chat') return guildChatApi(request, env, session.discord_id);
    if (pathname === '/api/armory') {
      try { return await armoryApi(request, env, url, session.discord_id, session.profile); }
      catch { return Response.json({ error:'The Armory is temporarily unavailable.' }, { status:502, headers:{ 'Cache-Control':'no-store' } }); }
    }
    if (pathname === '/api/weekly-gold' && request.method === 'GET') {
      return Response.json(await weeklyGoldReport(), { headers: { 'Cache-Control': 'no-store' } });
    }
    if (pathname === '/api/vendor-flips') {
      if (request.method !== 'POST') return new Response('Method not allowed.',{status:405});
      if (!sameOriginWrite(request,url)) return new Response('Invalid origin.',{status:403});
      try {
        return Response.json(await scanVendorFlips(env.DB,market),{headers:{'Cache-Control':'no-store'}});
      } catch { return new Response('Vendor flip data is temporarily unavailable.',{status:503}); }
    }
    if (pathname === '/api/session' && request.method === 'POST') {
      if (!sameOriginWrite(request,url)) return new Response('Invalid origin.',{status:403});
      if(session.discord_id.startsWith('bnet:')) return new Response(null,{status:204});
      return renewSession(request,env);
    }
    if (pathname === '/api/session') return Response.json({ battleNet:session.discord_id.startsWith("bnet:"), canRecruit:canRecruit(env,session), displayName: session.display_name, username:session.username ?? null, discordProfile:!session.discord_id.startsWith('bnet:') && session.profile ? JSON.parse(session.profile) : null }, { headers: { 'Cache-Control': 'no-store' } });
    if (pathname === '/api/guild-events') {
      try { return await guildEventsApi(request, env, url, session); }
      catch { return Response.json({ error: 'Event storage is unavailable.' }, { status: 503 }); }
    }
    if (pathname === '/api/raid-characters' || /^\/api\/raids(?:\/[^/]+)?$/.test(pathname)) {
      try { return await raidApi(request, env, url, session); }
      catch { return Response.json({ error: 'Raid storage is unavailable.' }, { status: 503 }); }
    }
    if (pathname === '/' || pathname === '/character') return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'same-origin' } });
    let upstream;
    if (pathname === '/prices') upstream = 'https://api.ahledger.com/v1/pricetable/' + market;
    const category = pathname.split('/').at(-1);
    if (pathname === '/catalog/' + category && categories.has(category)) {
      upstream = 'https://ahledger.com/api/catalog?class=' + category;
    }
    const craft = pathname.match(/^\/crafting\/([A-Za-z%0-9]+)$/);
    if (craft) {
      const name = professions.find(profession => encodeURIComponent(profession) === craft[1]);
      if (name) upstream = 'https://api.ahledger.com/v1/crafting/' + market + '?all=1&profession=' + encodeURIComponent(name);
    }
    const item = pathname.match(/^\/item\/(\d{1,10})$/);
    if (item) upstream = 'https://api.ahledger.com/v1/prices/' + market + '/' + item[1] + '?range=7d';
    if (!upstream) return new Response('Not found', { status: 404 });
    try {
      const response = await fetch(upstream, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) {
        await response.body?.cancel().catch(()=>{});
        return new Response('AHledger returned HTTP ' + response.status, { status: 502, headers:{'Cache-Control':'no-store'} });
      }
      // Finish the bounded upstream request here so a later body timeout is caught
      // before handing a response stream to the Node HTTP adapter.
      const body = await response.arrayBuffer();
      return new Response(body, { headers: {
        'Content-Type': response.headers.get('Content-Type') || 'text/plain',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=60',
      } });
    } catch {
      return new Response('AHledger did not respond', { status: 502, headers:{'Cache-Control':'no-store'} });
    }
  },
};
export { page as previewShell };
