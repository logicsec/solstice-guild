import {ensureTeamRaidSchedule} from './team-schedules.js';
import { sameOriginWrite } from './auth.js';
import { armorySpecs, findForeverCharacter } from './armory.js';

export const eventTypes = {
  Raid: 'var(--theme-primary)' ,
  Dungeon: 'var(--theme-purple)' ,
  Leveling: 'var(--theme-success)' ,
  Other: 'var(--theme-warning)' ,
};

export const eventAttendanceStatuses = ['Going', 'Late', 'Tentative', 'Absent'];

const eventCreator = `COALESCE(event.creator_name, (
  SELECT display_name FROM discord_sessions WHERE discord_id = event.owner ORDER BY expires_at DESC LIMIT 1
)) AS created_by`;

export function publicEventDetails(db, flyerId) {
  return db.prepare(`SELECT id, owner, title, type, starts_at, ends_at, description, ${eventCreator},
      NULL AS team_name, NULL AS instance, NULL AS size, 'Open' AS state, NULL AS settings
    FROM guild_events AS event WHERE flyer_id = ?1
    UNION ALL
    SELECT id, owner, title, 'Raid', starts_at, json_extract(settings, '$.endsAt'), notes, ${eventCreator},
      json_extract(settings, '$.team.name'), instance, size, state, settings
    FROM raids AS event WHERE flyer_id = ?1 AND state IN ('Open', 'Locked')
    LIMIT 1`).bind(flyerId).first();
}

export function flyerRsvpIsOpen(event) {
  return event.state === 'Open' && Date.parse(event.starts_at) > Date.now();
}

export function publicEventAttendance(db, eventId) {
  return db.prepare(`WITH unnamed AS (
      SELECT member FROM guild_event_signups WHERE event_id = ?1 AND COALESCE(character, '') = ''
    ), saved AS (
      SELECT a.member, a.name, a.class_name FROM armory_links a JOIN unnamed USING (member)
      UNION ALL
      SELECT c.member, c.name, c.class_name FROM raid_characters c JOIN unnamed USING (member)
      WHERE NOT EXISTS (SELECT 1 FROM armory_links a WHERE a.member = c.member AND a.name = c.name COLLATE NOCASE)
    ), resolved AS (
      SELECT member, MIN(name) AS name, MIN(class_name) AS class_name FROM saved GROUP BY member
      HAVING COUNT(DISTINCT name COLLATE NOCASE) = 1
    )
    SELECT COALESCE(NULLIF(s.character, ''), r.name) AS character, COALESCE(s.class_name, r.class_name) AS class_name, s.status
    FROM guild_event_signups s LEFT JOIN resolved r USING (member)
    WHERE s.event_id = ?1 ORDER BY character COLLATE NOCASE`).bind(eventId).all();
}

export function flyerCharacterRoles(className) {
  const roles = new Set(armorySpecs[className].map(([,role]) => role));
  if (className === 'Druid') roles.add('Tank');
  return [...roles];
}

export async function saveFlyerRsvp(env, event, session, form) {
  if (!flyerRsvpIsOpen(event)) return { error: 'Sign-ups are closed for this event.', status: 409 };
  const { character, error, status } = await findForeverCharacter(env, form.get('character'));
  if (!character) return { error, status };
  const attendanceOnly = event.type === 'Other';
  const attendance = attendanceOnly ? form.get('status') : 'Going';
  const spec = attendanceOnly ? null : form.get('spec');
  const role = attendanceOnly ? null : form.get('role');
  const { slug, name, className } = character;
  if (attendanceOnly && !eventAttendanceStatuses.includes(attendance)) {
    return { character, error: 'Choose an attendance status.', status: 400 };
  }
  if (!attendanceOnly && (!armorySpecs[className].some(([label]) => label === spec) || !flyerCharacterRoles(className).includes(role))) {
    return { character, error: 'Choose a specialization and role for this character.', status: 400 };
  }

  const db = env.DB;
  const now = new Date().toISOString();
  const member = session?.discord_id;
  const guest = 'flyer:' + slug;
  let result;
  if (event.type === 'Raid') {
    result = await saveFlyerRaidRequest(db, event.id, {
      member, guest, name, className, role, spec, status: 'Pending',
    });
  } else {
    result = await db.prepare(`INSERT INTO guild_event_signups (event_id, member, character, class_name, role, spec, status)
      SELECT id, ?, ?, ?, ?, ?, ? FROM guild_events
      WHERE id = ? AND starts_at > ? AND type = ?
      AND NOT EXISTS (SELECT 1 FROM guild_event_signups WHERE event_id = guild_events.id AND member <> ? AND character = ? COLLATE NOCASE)
      AND (? IS NOT NULL OR (SELECT COUNT(*) FROM guild_event_signups WHERE event_id = guild_events.id AND member LIKE 'flyer:%') < 100)
      ON CONFLICT (event_id, member) DO UPDATE SET character = excluded.character,
        class_name = excluded.class_name, role = excluded.role, spec = excluded.spec, status = excluded.status
      WHERE ? IS NOT NULL`).bind(member ?? guest, name, className, role, spec, attendance, event.id, now, event.type,
        member ?? guest, name, member ?? null, member ?? null).run();
  }
  return result.meta.changes ? { pending: event.type === 'Raid' } : {
    character, error: 'The RSVP could not be saved. This character may already be signed up, or sign-ups may be closed.', status: 409,
  };
}

function saveFlyerRaidRequest(db, raidId, {member, guest, name, className, role, spec, status}) {
  return db.prepare(`INSERT INTO raid_signups (raid_id, member, character, class_name, role, status, flyer_spec)
    SELECT id, ?1, ?2, ?3, ?4, ?5, ?6 FROM raids
    WHERE id = ?7 AND state = 'Open' AND starts_at > ?8
    AND NOT EXISTS (SELECT 1 FROM raid_signups WHERE raid_id = raids.id AND member <> ?1 AND character = ?2 COLLATE NOCASE)
    AND (?9 IS NOT NULL OR (SELECT COUNT(*) FROM raid_signups WHERE raid_id = raids.id AND member LIKE 'flyer:%') < 100)
    ON CONFLICT (raid_id, member) DO UPDATE SET character = excluded.character, class_name = excluded.class_name,
      role = excluded.role, status = excluded.status, flyer_spec = excluded.flyer_spec, group_no = NULL,
      assignment = ''
    WHERE ?9 IS NOT NULL AND raid_signups.status = 'Declined'`)
    .bind(member ?? guest, name, className, role, status, spec ?? null, raidId, new Date().toISOString(), member ?? null).run();
}

export async function flyerWaitlistCharacters(db, member) {
  const {results} = await db.prepare(`SELECT name, class_name, role, spec FROM armory_links WHERE member = ?1
    UNION ALL SELECT c.name, c.class_name, c.role, c.spec FROM raid_characters c WHERE c.member = ?1
    AND NOT EXISTS (SELECT 1 FROM armory_links a WHERE a.member = c.member AND a.name = c.name COLLATE NOCASE)
    ORDER BY name COLLATE NOCASE`).bind(member).all();
  return results.filter(char => Object.hasOwn(armorySpecs, char.class_name) && flyerCharacterRoles(char.class_name).includes(char.role));
}

export async function joinFlyerWaitlist(env, event, session, form) {
  if (event.type !== 'Raid' || !flyerRsvpIsOpen(event)) return {error: 'Sign-ups are closed for this raid.', status: 409};
  const member = session?.discord_id;
  if (!member) return {error: 'Sign in with Discord to join the waitlist.', status: 401};
  const saved = (await flyerWaitlistCharacters(env.DB, member)).find(char => char.name === form.get('savedCharacter'));
  if (!saved) return {error: 'Choose one of your saved characters.', status: 400};
  const result = await saveFlyerRaidRequest(env.DB, event.id, {
    member, name: saved.name, className: saved.class_name, role: saved.role, spec: saved.spec || null, status: 'Waitlist',
  });
  return result.meta.changes ? {waitlisted: true} : {
    error: 'This character may already be signed up, or sign-ups may be closed.', status: 409,
  };
}

export function eventSchedule(input, { editing = false } = {}) {
  const start = Date.parse(input.startsAt);
  const end = input.endsAt ? Date.parse(input.endsAt) : null;
  const dates = editing ? [input.startsAt] : input.dates ?? [input.startsAt];
  if (!Number.isFinite(start) || (!editing && start <= Date.now()) ||
      (end !== null && (!Number.isFinite(end) || end <= start)) ||
      !Array.isArray(dates) || dates.length < 1 || dates.length > 12 || dates[0] !== input.startsAt) return null;

  const times = dates.map(value => Date.parse(value));
  if (times.some((time, index) => !Number.isFinite(time) ||
    (index && Math.abs(time - times[index - 1] - 7 * 86400000) > 2 * 3600000))) return null;

  return times.map(time => ({
    startsAt: new Date(time).toISOString(),
    endsAt: end === null ? null : new Date(time + (end - start)).toISOString(),
  }));
}

export async function guildEventsApi(request, env, url, { discord_id: user, display_name: displayName }) {
  const db = env.DB;
  const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!db) return reply({ error: 'Event storage is unavailable.' }, 503);
  if (request.method === 'GET') {
    const from = Date.parse(url.searchParams.get('from'));
    const allUpcoming = url.searchParams.get('upcoming') === 'all';
    const to = Date.parse(url.searchParams.get('to'));
    if (!Number.isFinite(from) || (!allUpcoming && (!Number.isFinite(to) || to <= from || to - from > 120 * 86400000))) {
      return reply({ error: 'Choose a valid calendar range.' }, 400);
    }
    await ensureTeamRaidSchedule(db);
    const start = new Date(from).toISOString();
    const end = allUpcoming ? null : new Date(to).toISOString();
    const raids = db.prepare(`SELECT id, flyer_id, title, starts_at, state, instance, size, json_extract(settings, '$.waitlist') AS waitlist, notes AS description,
      json_extract(settings, '$.endsAt') AS ends_at, 'Raid' AS type, ${eventCreator}, (event.owner = ?) AS organizer,
      json_extract(settings, '$.team.id') AS team_id, json_extract(settings, '$.team.name') AS team_name,
      json_extract(settings, '$.teamSchedule.id') IS NOT NULL AS is_recurring,
      CASE WHEN event.owner = ? THEN (
        SELECT COUNT(*) FROM raid_signups WHERE raid_id = event.id AND status = 'Pending'
      ) END AS flyer_pending,
      (SELECT status FROM raid_signups WHERE raid_id = event.id AND member = ?) AS my_status,
      (SELECT COUNT(*) FROM raid_signups WHERE raid_id = event.id AND status = 'Going') AS signups
      FROM raids AS event WHERE starts_at >= ? AND (? IS NULL OR starts_at < ?) AND state <> 'Cancelled'
      AND (state = 'Open' OR owner = ? OR EXISTS (SELECT 1 FROM raid_signups WHERE raid_id = event.id AND member = ?))`).bind(user,user,user,start,end,end,user,user);
    const events = db.prepare(`SELECT id, flyer_id, title, type, starts_at, ends_at, description, ${eventCreator}, (event.owner = ?) AS organizer,
      CASE WHEN event.owner = ? THEN (SELECT json_group_array(CASE WHEN event.type = 'Other'
        THEN json_object('character', character, 'status', status)
        ELSE json_object('character', character, 'className', class_name, 'role', role, 'spec', spec) END
      ) FROM guild_event_signups WHERE event_id = event.id AND character IS NOT NULL) END AS flyer_signups,
      (SELECT COUNT(*) FROM guild_event_signups WHERE event_id = event.id) AS signups,
      EXISTS (SELECT 1 FROM guild_event_signups WHERE event_id = event.id AND member = ?3) AS joined,
      CASE WHEN event.type = 'Other' THEN (SELECT status FROM guild_event_signups WHERE event_id = event.id AND member = ?3) END AS my_status
      FROM guild_events AS event WHERE starts_at >= ? AND (? IS NULL OR starts_at < ?)`).bind(user,user,user,start,end,end);
    const results = await Promise.all([raids.all(), events.all()]);
    return reply({ events: [
      ...results[0].results.map(event => ({...event,joined: Boolean(event.my_status && event.my_status !== 'Declined')})),
      ...results[1].results.map(({ flyer_signups, ...event }) => ({
        ...event, ...(flyer_signups ? { flyer_signups: JSON.parse(flyer_signups) } : {}),
      })),
    ] });
  }
  if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405);
  if (!sameOriginWrite(request, url) || !request.headers.get('Content-Type')?.startsWith('application/json')) {
    return reply({ error: 'Invalid request origin.' }, 403);
  }
  const input = await request.json().catch(() => null);
  if (!input || typeof input !== 'object') return reply({ error: 'Invalid event form.' }, 400);

  if (input.action === 'delete') {
    if (typeof input.id !== 'string' || !/^[0-9a-f-]{36}$/.test(input.id)) {
      return reply({ error: 'Invalid event.' }, 400);
    }
    const result = await db.prepare('DELETE FROM guild_events WHERE id = ? AND owner = ?').bind(input.id,user).run();
    if (!result.meta.changes) return reply({ error: 'Event not found or you are not its creator.' }, 404);
    return reply({ ok: true });
  }

  if (input.action === 'signup') {
    if (typeof input.id !== 'string' || !/^[0-9a-f-]{36}$/.test(input.id) || typeof input.joined !== 'boolean') {
      return reply({ error: 'Invalid sign-up.' }, 400);
    }
    const event = await db.prepare('SELECT starts_at, type FROM guild_events WHERE id = ?').bind(input.id).first();
    if (!event) return reply({ error: 'Event not found.' }, 404);
    if (Date.parse(event.starts_at) <= Date.now()) return reply({ error: 'This event has already started.' }, 409);
    if (input.joined && event.type === 'Other') {
      const name = typeof input.character === 'string' ? input.character.trim() : '';
      const character = await db.prepare(`SELECT name, class_name FROM armory_links WHERE member = ?1 AND name = ?2 COLLATE NOCASE
        UNION ALL SELECT name, class_name FROM raid_characters WHERE member = ?1 AND name = ?2 COLLATE NOCASE LIMIT 1`).bind(user,name).first();
      if (!character) return reply({error:'Choose an active character or sign up on the event page.'},400);
      await db.prepare(`INSERT INTO guild_event_signups (event_id, member, character, class_name)
        SELECT id, ?1, ?2, ?3 FROM guild_events WHERE id = ?4 AND type = 'Other' AND starts_at > ?5
        AND NOT EXISTS (SELECT 1 FROM guild_event_signups
          WHERE event_id = ?4 AND member <> ?1 AND character = ?2 COLLATE NOCASE)
        ON CONFLICT (event_id, member) DO UPDATE SET character = excluded.character, class_name = excluded.class_name
        WHERE COALESCE(guild_event_signups.character, '') = ''`).bind(user,character.name,character.class_name,input.id,new Date().toISOString()).run();
    } else if (input.joined) {
      await db.prepare('INSERT INTO guild_event_signups (event_id, member) VALUES (?, ?) ON CONFLICT DO NOTHING').bind(input.id,user).run();
    } else {
      await db.prepare('DELETE FROM guild_event_signups WHERE event_id = ? AND member = ?').bind(input.id,user).run();
    }
    const { signups, my_status } = await db.prepare(`SELECT COUNT(*) AS signups,
      MAX(CASE WHEN member = ? THEN status END) AS my_status FROM guild_event_signups WHERE event_id = ?`).bind(user,input.id).first();
    if (input.joined && event.type === 'Other' && !my_status) return reply({error:'Could not sign up. The event may be closed or this character already has an RSVP.'},409);
    return reply({ signups, joined: input.joined, ...(event.type === 'Other' ? {my_status} : {}) });
  }

  const title = typeof input.title === 'string' ? input.title.trim().slice(0, 80) : '';
  const description = typeof input.description === 'string' ? input.description.trim().slice(0, 1000) : '';
  const editing = input.action === 'edit';
  const schedule = eventSchedule(input, { editing });
  const guildType = ['Dungeon', 'Leveling', 'Other'].includes(input.type);
  if (editing) {
    if (typeof input.id !== 'string' || !/^[0-9a-f-]{36}$/.test(input.id) ||
        (!guildType && input.type !== 'Raid') || !title || !schedule) {
      return reply({ error: 'Enter a title, select an event type, and check the start and end times.' }, 400);
    }
    const { startsAt, endsAt } = schedule[0];
    const edit = input.type === 'Raid'
      ? db.prepare(`UPDATE raids SET title = ?, starts_at = ?, notes = ?, settings = json_set(settings, '$.endsAt', ?)
          WHERE id = ? AND owner = ? AND state IN ('Open', 'Locked') AND json_extract(settings, '$.teamSchedule.id') IS NULL`)
          .bind(title, startsAt, description, endsAt, input.id, user)
      : db.prepare('UPDATE guild_events SET title = ?, type = ?, starts_at = ?, ends_at = ?, description = ? WHERE id = ? AND owner = ?')
          .bind(title, input.type, startsAt, endsAt, description, input.id, user);
    const result = await edit.run();
    if (!result.meta.changes) return reply({ error: 'Event not found or you are not its creator.' }, 404);
    return reply({ id: input.id });
  }
  if (!guildType || !title || !schedule) {
    return reply({ error: 'Enter a title, select an event type, and check the start, end, and repeat schedule.' }, 400);
  }
  const ids = schedule.map(() => crypto.randomUUID());
  const statements = schedule.map(({startsAt, endsAt}, index) =>
    db.prepare('INSERT INTO guild_events (id, owner, title, type, starts_at, ends_at, description, creator_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(ids[index],user,title,input.type,startsAt,endsAt,description,displayName));
  await db.batch(statements);
  return reply({ id: ids[0], count: ids.length }, 201);
}
