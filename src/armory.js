import {foreverTalentLayout} from './forever-talent-layout.js';
import { characterStatGroups, flattenLifetime, characterAchievements, sortedReputations } from './character-data.js';
import { sameOriginWrite } from './auth.js';

const roles = ['Tank', 'Healer', 'Melee DPS', 'Ranged DPS'];
export const armorySpecs = {
  Druid: [['Balance','Ranged DPS','spell_nature_starfall'],['Feral Combat','Melee DPS','ability_racial_bearform'],['Restoration','Healer','spell_nature_healingtouch']],
  Hunter: [['Beast Mastery','Ranged DPS','ability_hunter_beasttaming'],['Marksmanship','Ranged DPS','ability_marksmanship'],['Survival','Ranged DPS','ability_hunter_swiftstrike']],
  Mage: [['Arcane','Ranged DPS','spell_holy_magicalsentry'],['Fire','Ranged DPS','spell_fire_firebolt02'],['Frost','Ranged DPS','spell_frost_frostbolt02']],
  Paladin: [['Holy','Healer','spell_holy_holybolt'],['Protection','Tank','spell_holy_devotionaura'],['Retribution','Melee DPS','spell_holy_auraoflight']],
  Priest: [['Discipline','Healer','spell_holy_wordfortitude'],['Holy','Healer','spell_holy_guardianspirit'],['Shadow','Ranged DPS','spell_shadow_shadowwordpain']],
  Rogue: [['Assassination','Melee DPS','ability_rogue_eviscerate'],['Combat','Melee DPS','ability_backstab'],['Subtlety','Melee DPS','ability_stealth']],
  Shaman: [['Elemental','Ranged DPS','spell_nature_lightning'],['Enhancement','Melee DPS','spell_nature_lightningshield'],['Restoration','Healer','spell_nature_magicimmunity']],
  Warlock: [['Affliction','Ranged DPS','spell_shadow_deathcoil'],['Demonology','Ranged DPS','spell_shadow_metamorphosis'],['Destruction','Ranged DPS','spell_shadow_rainoffire']],
  Warrior: [['Arms','Melee DPS','ability_warrior_savageblow'],['Fury','Melee DPS','ability_warrior_innerrage'],['Protection','Tank','ability_warrior_defensivestance']],
};
let tokenCache;
const rosterProfileCache = new Map();

function localized(value) {
  return typeof value === 'string' ? value : value?.en_US ?? '';
}

function profileSlug(value) {
  const slug = typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, '-') : '';
  return /^[\p{L}]{2,30}-[\p{L}]{2,30}$/u.test(slug) ? slug : null;
}

async function battleNetToken(env) {
  if (tokenCache?.client === env.BLIZZARD_CLIENT_ID && tokenCache.expires > Date.now()) return tokenCache.value;
  const response = await fetch('https://oauth.battle.net/token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + btoa(env.BLIZZARD_CLIENT_ID + ':' + env.BLIZZARD_CLIENT_SECRET) },
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Blizzard credentials or token service rejected the request.');
  const token = await response.json();
  if (typeof token.access_token !== 'string') throw new Error('Blizzard returned an invalid token.');
  tokenCache = { client: env.BLIZZARD_CLIENT_ID, value: token.access_token, expires: Date.now() + Math.max(0, Number(token.expires_in || 0) - 60) * 1000 };
  return token.access_token;
}

function requestCharacterProfile(token, slug, suffix = '', timeout = 10000, region = 'us') {
  if(!['us','eu','kr','tw'].includes(region))throw new Error('Invalid Blizzard region.');
  return fetch('https://'+region+'.api.blizzard.com/profile/wow/character/' + encodeURIComponent(slug) + suffix + '?namespace=profile-forever-'+region+'&locale=en_US', {
    headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(timeout),
  });
}

export function publicRosterProfile(env, slug, region = 'us') {
  if (!slug || !env.BLIZZARD_CLIENT_ID || !env.BLIZZARD_CLIENT_SECRET) return null;
  const key = env.BLIZZARD_CLIENT_ID + ':' + region + ':' + slug;
  const cached = rosterProfileCache.get(key);
  if (cached?.expires > Date.now()) return cached.value;
  const value = (async () => {
    const response = await requestCharacterProfile(await battleNetToken(env),slug,'',3000,region);
    if (!response.ok) return null;
    const profile = await response.json();
    return { level:Number.isSafeInteger(profile.level) ? profile.level : null, guild:localized(profile.guild?.name), itemLevel:Number.isFinite(profile.equipped_item_level ?? profile.average_item_level) ? (profile.equipped_item_level ?? profile.average_item_level) : null };
  })().catch(()=>null);
  rosterProfileCache.delete(key);
  rosterProfileCache.set(key,{value,expires:Date.now() + 5 * 60 * 1000});
  if (rosterProfileCache.size > 500) rosterProfileCache.delete(rosterProfileCache.keys().next().value);
  return value;
}

function parseProfessions(data) {
  const groups = [['primary',data?.primaries],['secondary',data?.secondaries],[null,data?.professions]]
    .filter(([,entries])=>Array.isArray(entries));
  return groups.length ? groups.flatMap(([category,entries])=>entries.map(entry => ({
    category,
    name: localized(entry.profession?.name ?? entry.name),
    skill: Number.isFinite(entry.skill_points) ? entry.skill_points : null,
    maxSkill: Number.isFinite(entry.max_skill_points) ? entry.max_skill_points : null,
    tiers: (Array.isArray(entry.tiers) ? entry.tiers : []).map(tier => ({
      name: localized(tier.tier?.name ?? tier.name),
      skill: Number.isFinite(tier.skill_points) ? tier.skill_points : null,
      maxSkill: Number.isFinite(tier.max_skill_points) ? tier.max_skill_points : null,
    })),
  }))).filter(entry => entry.name) : null;
}

export async function guildProfessionSummary(env, slugs, region = 'us') {
  const coverage = new Map();
  let reviewed = 0;
  if (!slugs.length || !env.BLIZZARD_CLIENT_ID || !env.BLIZZARD_CLIENT_SECRET) return { reviewed, professions:[] };
  const token = await battleNetToken(env).catch(()=>null);
  if (!token) return { reviewed, professions:[] };
  for (let offset = 0; offset < slugs.length; offset += 8) {
    const batch = slugs.slice(offset,offset+8);
    const profiles = await Promise.all(batch.map(async slug => {
      try {
        const response = await requestCharacterProfile(token,slug,'/professions',3000,region);
        return response.ok ? parseProfessions(await response.json()) : null;
      } catch { return null; }
    }));
    for (const [index,profile] of profiles.entries()) {
      if (!profile) continue;
      reviewed++;
      for (const profession of profile) {
        const {name,category} = profession;
        if (!coverage.has(name)) coverage.set(name,{category:null,characters:new Map()});
        const entry = coverage.get(name);
        entry.category ??= category;
        const rank = profession.skill != null ? profession : profession.tiers
          .filter(tier => tier.skill != null)
          .sort((a,b) => (b.maxSkill ?? 0) - (a.maxSkill ?? 0) || b.skill - a.skill)[0];
        entry.characters.set(batch[index], {skill:rank?.skill ?? null, maxSkill:rank?.maxSkill ?? null});
      }
    }
  }
  const professions = [...coverage].map(([name,entry])=>[name,entry.characters.size,
    entry.category ?? (['cooking','fishing','first aid'].includes(name.toLowerCase()) ? 'secondary' : 'primary'),[...entry.characters.keys()], [...entry.characters]])
    .sort(([nameA,countA],[nameB,countB])=>countB-countA || nameA.localeCompare(nameB));
  return { reviewed, professions };
}

function talentTreeName(className, tree) {
  const name = localized(tree.specialization_name || tree.specialization?.name).trim();
  const key = name.toLowerCase();
  if (className === 'Priest' && key === 'shadow magic') return 'Shadow';
  if (className === 'Shaman' && key === 'elemental combat') return 'Elemental';
  const layout = foreverTalentLayout[className] ?? [];
  const named = layout.find(([label]) => label.toLowerCase() === key);
  if (named) return named[0];
  const learned = Array.isArray(tree.talents) ? tree.talents : [];
  const ids = new Set(learned.map(entry => entry.talent?.id));
  const names = new Set(learned.map(entry => localized(entry.talent?.name).toLowerCase()));
  const matches = layout.filter(([, , , nodes]) => nodes.some(([id, label]) => ids.has(id) || names.has(label.toLowerCase())));
  return matches.length === 1 ? matches[0][0] : name;
}

function parseTalents(data, className) {
  if (!Array.isArray(data?.specialization_groups)) return null;
  return data.specialization_groups.map(group => ({
    active: group.is_active === true,
    trees: (Array.isArray(group.specializations) ? group.specializations : []).map(tree => ({
      name: talentTreeName(className, tree),
      points: Number.isSafeInteger(tree.spent_points) && tree.spent_points >= 0 ? tree.spent_points : null,
      talents: (Array.isArray(tree.talents) ? tree.talents : []).filter(talent=>Number.isSafeInteger(talent.talent_rank) && talent.talent_rank > 0).map(talent=>({
        id: talent.talent?.id ?? null,
        name: localized(talent.talent?.name ?? talent.spell_tooltip?.spell?.name),
        rank: talent.talent_rank,
        description: localized(talent.spell_tooltip?.description),
      })),
    })).filter(tree=>tree.name),
  }));
}

export function inferRosterBuild(className, data) {
  const groups = parseTalents(data, className) ?? [];
  const active = groups.filter(group => group.active);
  const group = active.length === 1 ? active[0] : groups.length === 1 ? groups[0] : null;
  if (!group?.trees.length) return null;
  const ranked = group.trees.map(tree => ({
    name: tree.name,
    points: tree.points ?? tree.talents.reduce((sum, talent) => sum + talent.rank, 0),
  })).sort((a,b) => b.points - a.points);
  const [best, second] = ranked;
  if (!best.points || best.points === second?.points) return null;
  const spec = armorySpecs[className]?.find(([name]) => name.toLowerCase() === best.name.trim().toLowerCase());
  if (!spec) return null;
  // The Feral tree supports both bear tanks and cat DPS.
  return {spec:spec[0], role:spec[0] === 'Feral Combat' ? '' : spec[1]};
}

export async function rosterTalentBuilds(env, members, region) {
  if (!members.length) return [];
  const token = await battleNetToken(env);
  return Promise.all(members.map(async member => {
    const slug = profileSlug(member.slug || member.name);
    if (!slug) return null;
    try {
      const response = await requestCharacterProfile(token, slug, '/specializations', 5000, region);
      return response.ok ? inferRosterBuild(member.class_name, await response.json()) : null;
    } catch { return null; }
  }));
}

export async function findForeverCharacter(env, query) {
  const slug = profileSlug(query);
  if (!slug) return { error: 'Enter your character’s first and last name.', status: 400 };
  try {
    const response = await requestCharacterProfile(await battleNetToken(env), slug, '', 5000);
    if (response.status === 404) return { error: 'Character not found. Check the full name and try again.', status: 404 };
    if (response.ok) {
      const profile = await response.json();
      const name = [localized(profile.name), localized(profile.surname)].filter(Boolean).join(' ');
      const className = localized(profile.character_class?.name);
      const level = Number.isSafeInteger(profile.level) && profile.level > 0 ? profile.level : null;
      if (name && Object.hasOwn(armorySpecs, className)) return { character: { slug, name, className, level } };
    }
  } catch { /* Keep the flyer available when Armory is unreachable. */ }
  return { error: 'Armory search is temporarily unavailable. Please try again.', status: 503 };
}

async function loadCharacter(env, slug, region = 'us', lookup=false) {
  const token = await battleNetToken(env);
  const requestProfile = suffix => requestCharacterProfile(token,slug,suffix,10000,region);
  const response = await requestProfile('');
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('The Armory profile is temporarily unavailable.');
  const profile = await response.json();
  const name = [localized(profile.name), localized(profile.surname)].filter(Boolean).join(' ');
  if (!name || !localized(profile.character_class?.name)) throw new Error('The Armory returned an incomplete character profile.');
  async function optional(suffix) {
    try {
      const result = await requestProfile(suffix);
      return result.ok ? await result.json() : null;
    } catch { return null; }
  }
  const [data, equipment, media, statistics, specializations, achievementSummary, lifetime, standings] = await Promise.all([
    optional('/professions'), optional('/equipment'), optional('/character-media'), optional('/statistics'), optional('/specializations'), lookup?null:optional('/achievements'),
    lookup?optional('/achievements/statistics'):null,lookup?optional('/reputations'):null,
  ]);
  const professions = parseProfessions(data);
  const renders = Array.isArray(media?.assets) ? media.assets : [];
  const mediaUrl = keys => keys.map(key=>renders.find(asset=>asset.key === key)?.value).find(value=>
    typeof value === 'string' && /^https:\/\/render(?:-[a-z]+)?\.worldofwarcraft\.com\//i.test(value));
  const rawRender = mediaUrl(['main-raw']);
  const gear = Array.isArray(equipment?.equipped_items) ? equipment.equipped_items.map(item=>({
    id: Number.isSafeInteger(item.item?.id) ? item.item.id : null,
    displayId: item.appearance?.display_id ?? item.display_id ?? null,
    slotType: item.slot?.type ?? '',
    level: Number.isFinite(item.level?.value) ? item.level.value : null,
    slot: localized(item.slot?.name ?? item.slot?.type),
    name: localized(item.name),
    quality: item.quality?.type ?? 'COMMON',
    details: [localized(item.binding?.name),localized(item.item_subclass?.name),localized(item.armor?.display?.display_string),
      localized(item.weapon?.damage?.display_string),localized(item.weapon?.attack_speed?.display_string),
      localized(item.durability?.display_string),localized(item.requirements?.level?.display_string),
      ...(Array.isArray(item.stats) ? item.stats.map(stat=>localized(stat.display?.display_string)) : []),
    ].filter(Boolean),
    binding: localized(item.binding?.name),
    itemType: localized(item.item_subclass?.name),
    combatStats: [item.armor?.display?.display_string,item.weapon?.damage?.display_string,
      item.weapon?.attack_speed?.display_string,item.weapon?.dps?.display_string].map(localized).filter(Boolean),
    bonuses: (Array.isArray(item.stats) ? item.stats : []).map(stat=>localized(stat.display?.display_string)).filter(Boolean),
    flavor: localized(item.description),
    durability: localized(item.durability?.display_string),
    requirement: localized(item.requirements?.level?.display_string),
    effects: (Array.isArray(item.spells) ? item.spells : []).map(spell=>localized(spell.description)).filter(Boolean),
    enchants: (Array.isArray(item.enchantments) ? item.enchantments : []).map(enchant=>
      localized(enchant.display_string ?? enchant.enchantment?.name ?? enchant.source_item?.name)).filter(Boolean),
  })).filter(item=>item.name) : null;
  const attributes = [
    ['Primary stats',[['Strength',statistics?.strength?.effective],['Agility',statistics?.agility?.effective],
      ['Intellect',statistics?.intellect?.effective],['Stamina',statistics?.stamina?.effective],
      ['Spirit',statistics?.spirit?.effective]]],
    ['Defense',[['Health',statistics?.health],['Mana',statistics?.power_type?.name === 'Mana' ? statistics?.power : statistics?.mana],['Armor',statistics?.armor?.effective]]],
    ['Offense',[['Attack power',statistics?.attack_power],['Spell power',statistics?.spell_power],['Spell crit',statistics?.spell_crit?.value],['Spell haste',statistics?.spell_haste?.value],['Mana regen',statistics?.mana_regen],['Spell penetration',statistics?.spell_penetration],['Defense',statistics?.defense?.effective ?? statistics?.defense]]],
  ].map(([group,values])=>[group,values.filter(([,value])=>Number.isFinite(value))]).filter(([,values])=>values.length);
  return {
    ...(lookup?{lifetime:flattenLifetime(lifetime),reputations:sortedReputations(standings)}:{}),
    slug, name, level: profile.level ?? null,
    experience: Number.isSafeInteger(profile.experience) && profile.experience >= 0 ? profile.experience : null,
    lastLogin:Number.isFinite(profile.last_login_timestamp) ? profile.last_login_timestamp : null,
    className: localized(profile.character_class?.name),
    race: localized(profile.race?.name), raceId:profile.race?.id ?? null,
    gender: profile.gender?.type ?? null,
    faction: localized(profile.faction?.name),
    ruleset: localized(profile.ruleset?.name), rulesetId:profile.ruleset?.id ?? null,
    guild: localized(profile.guild?.name),
    itemLevel: profile.equipped_item_level ?? null,
    statGroups:characterStatGroups(statistics), achievementCount:achievementSummary?.total_quantity ?? null,
    professions, gear, attributes, talents:parseTalents(specializations, localized(profile.character_class?.name)), portrait: mediaUrl(['avatar','inset']) ?? null,
    render: rawRender ?? mediaUrl(['main']) ?? null, renderStyle: rawRender ? 'main-raw' : null,
  };
}

async function characterJourney(db, character) {
  const day = new Date().toISOString().slice(0,10);
  const snapshot = {
    level: character.level, itemLevel: character.itemLevel,
    gear: character.gear?.map(({id,slotType,name,quality,level}) => ({id,slotType,name,quality,level})) ?? null,
    professions: character.professions?.map(({name,skill,tiers}) => ({
      name, skill: skill ?? (Math.max(0,...tiers.map(tier => tier.skill ?? 0)) || null),
    })) ?? null,
  };
  await db.prepare(`INSERT INTO character_journey (slug,day,snapshot)
    SELECT slug,?,? FROM armory_links WHERE slug = ?
    ON CONFLICT(slug,day) DO UPDATE SET snapshot = excluded.snapshot
    WHERE snapshot <> excluded.snapshot`).bind(day,JSON.stringify(snapshot),character.slug).run();
  const {results} = await db.prepare(
    'SELECT day,snapshot FROM character_journey WHERE slug = ? ORDER BY day DESC LIMIT 90'
  ).bind(character.slug).all();
  return results.reverse().map(row => ({day:row.day,...JSON.parse(row.snapshot)}));
}

export async function armoryApi(request, env, url, member, sessionProfile=null) {
  const reply = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
  const db = env.DB;
  const configured = Boolean(env.BLIZZARD_CLIENT_ID && env.BLIZZARD_CLIENT_SECRET);
  if (request.method === 'GET') {
    const region = url.searchParams.get('region') || 'us';
    if(!['us','eu','kr','tw'].includes(region))return reply({error:'Choose a valid region.'},400);
    const query = url.searchParams.get('name');
    if (query !== null) {
      if (!configured) return reply({ error: 'The guild administrator needs to configure Blizzard API credentials.' }, 503);
      const slug = profileSlug(query);
      if (!slug) return reply({ error: 'Enter your character’s first and last name.' }, 400);
      const section = url.searchParams.get('section');
      if (['achievements','lifetime','reputations'].includes(section)) {
        const token = await battleNetToken(env);
        const suffix = section === 'reputations' ? '/reputations' : section === 'achievements' ? '/achievements' : '/achievements/statistics';
        const response = await requestCharacterProfile(token,slug,suffix,10000,region);
        if (!response.ok) return reply({error:'This character’s '+section+' data is unavailable from Blizzard.'},response.status === 404 ? 404 : 502);
        const data = await response.json();
        if (section === 'reputations') return reply({reputations:sortedReputations(data)});
        if (section === 'lifetime') {
          const lifetime = flattenLifetime(data);
          if (lifetime) {
            try {
              const reputationsResponse = await requestCharacterProfile(token,slug,'/reputations',10000,region);
              const reputations = reputationsResponse.ok ? await reputationsResponse.json() : null;
              if (Array.isArray(reputations?.reputations)) lifetime.push({id:null,name:'Total reputations at Exalted',value:reputations.reputations.filter(row=>row.standing?.tier >= 7 || row.standing?.raw >= 42000).length,group:'Reputation'});
            } catch { /* Existing lifetime statistics remain usable. */ }
          }
          return reply({lifetime});
        }
        const profileResponse = await requestCharacterProfile(token,slug,'',10000,region);
        if (!profileResponse.ok) return reply({error:'Character profile is unavailable.'},502);
        try { return reply({achievements:await characterAchievements(token,await profileResponse.json(),data)}); }
        catch { return reply({error:'Achievement definitions are temporarily unavailable. Please try again.'},502); }
      }
      const character = await loadCharacter(env, slug,region);
      if (character && region==='us') {
        character.journey = await characterJourney(db,character).catch(() => null);
      }
      return character ? reply({ character }) : reply({ error: 'Character not found. Check the full name and make sure the level 10+ character has logged out of WoW.' }, 404);
    }
    const result = await db.prepare('SELECT slug, name, class_name, role, spec FROM armory_links WHERE member = ? ORDER BY name').bind(member).all();
    return reply({ configured, characters: result.results });

  }
  if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405);
  if (!sameOriginWrite(request, url) || !request.headers.get('Content-Type')?.startsWith('application/json')) return reply({ error: 'Invalid request origin.' }, 403);
  const input = await request.json().catch(() => null);
  const slug = profileSlug(input?.slug);
  if (!slug) return reply({ error: 'Enter a valid character name.' }, 400);
  if (input.action === 'unlink') {
    await db.prepare('DELETE FROM armory_links WHERE slug = ? AND member = ?').bind(slug, member).run();
    return reply({ ok: true });
  }
  if (!configured) return reply({ error: 'The guild administrator needs to configure Blizzard API credentials.' }, 503);
  if(member.startsWith('bnet:') && !JSON.parse(sessionProfile||'{}').guildCharacters?.includes(slug))
    return reply({error:'Choose a Solstice character verified on your Battle.net account.'},403);
  const existing = await db.prepare('SELECT member, role FROM armory_links WHERE slug = ?').bind(slug).first();
  if (existing && existing.member !== member) return reply({ error: 'This character is already linked to another Solstice account.' }, 409);
  if (input.action !== 'link') return reply({ error: 'Unknown Armory action.' }, 400);
  const character = await loadCharacter(env, slug);
  if (!character) return reply({ error: 'Character not found in the Armory.' }, 404);
  const spec = input.spec ?? '';
  const specs = Object.hasOwn(armorySpecs,character.className) ? armorySpecs[character.className] : [];
  const selection = specs.find(([name])=>name === spec);
  if (spec !== '' && !selection) return reply({ error:'Select a specialization for this class.' },400);
  const role = selection?.[1] ?? input.role;
  if (!roles.includes(role)) return reply({ error:'Select a specialization or raid role.' },400);
  const result = await db.prepare(`INSERT INTO armory_links (slug, member, role, name, class_name, spec) VALUES (?,?,?,?,?,?)
    ON CONFLICT(slug) DO UPDATE SET role = excluded.role, name = excluded.name, class_name = excluded.class_name, spec = excluded.spec
    WHERE armory_links.member = excluded.member`).bind(slug, member, role, character.name, character.className, spec).run();
  if (!result.meta.changes) return reply({ error: 'This character is already linked to another Solstice account.' }, 409);
  return reply({ ok: true });
}

export async function linkedRosterProfiles(db, id) {
  const result = await db.prepare(`SELECT s.member, a.slug, COALESCE(NULLIF(a.spec, ''), c.spec, '') AS spec FROM raid_signups s LEFT JOIN armory_links a
    ON a.member = s.member AND a.name = s.character COLLATE NOCASE AND a.class_name = s.class_name
    LEFT JOIN raid_characters c ON c.member = s.member AND c.name = s.character COLLATE NOCASE AND c.class_name = s.class_name
    WHERE s.raid_id = ?`).bind(id).all();
  return new Map(result.results.map(row=>[row.member,row]));
}


// Forever's guild roster is realmless and includes characters without linked site accounts.
export function parseGuildRoster(data,races={1:'Human',2:'Orc',3:'Dwarf',4:'Night Elf',5:'Undead',6:'Tauren',7:'Gnome',8:'Troll'}) {
  const classes={1:'Warrior',2:'Paladin',3:'Hunter',4:'Rogue',5:'Priest',7:'Shaman',8:'Mage',9:'Warlock',11:'Druid'};
  const seen=new Set();const characters=[];
  for(const row of Array.isArray(data?.members)?data.members:[]){
    const character=row?.character;const className=classes[character?.playable_class?.id??character?.character_class?.id];
    if(!className)continue;
    const name=localized(character.name_search)||[localized(character.name),localized(character.surname)].filter(Boolean).join(' ');
    const slug=profileSlug(character.slug||name.toLowerCase().replace(/\s+/g,'-'));
    if(!slug||!name)continue;
    const key=Number.isSafeInteger(character.id)?'blizzard:'+character.id:'slug:'+slug;
    if(seen.has(key))continue;seen.add(key);
    characters.push({key,name,slug,className,race:localized(character.playable_race?.name??character.race?.name)||races[character.playable_race?.id??character.race?.id]||null,level:Number.isSafeInteger(character.level)?character.level:null,rank:Number.isInteger(row.rank)?row.rank:null,spec:'',role:'',itemLevel:null});
  }
  return {guild:localized(data?.guild?.name)||'Solstice',characters:characters.sort((a,b)=>a.name.localeCompare(b.name)),source:'blizzard',updatedAt:Date.now()};
}
export async function fetchGuildRoster(env,{region='us',guildSlug='solstice'}={}) {
  if(!['us','eu','kr','tw'].includes(region)||typeof guildSlug!=='string'||!guildSlug||guildSlug.length>100)throw new Error('Invalid guild source.');
  if(!env.BLIZZARD_CLIENT_ID||!env.BLIZZARD_CLIENT_SECRET)throw new Error('Blizzard integration is not configured.');
  const token=await battleNetToken(env);
  const response=await fetch('https://'+region+'.api.blizzard.com/data/wow/guild/'+encodeURIComponent(guildSlug)+'/roster?namespace=profile-forever-'+region+'&locale=en_US',{
    headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000),
  });
  if(!response.ok)throw new Error('Blizzard guild roster returned HTTP '+response.status+'.');
  const data=await response.json();
  if(!Array.isArray(data.members))throw new Error('Blizzard returned an incomplete guild roster.');
  let races;
  try{
    const response=await fetch('https://'+region+'.api.blizzard.com/data/wow/playable-race/index?namespace=static-forever-'+region+'&locale=en_US',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});
    if(response.ok){const catalog=await response.json();if(Array.isArray(catalog.races))races=Object.fromEntries(catalog.races.map(race=>[race.id,localized(race.name)]));}
  }catch{}
  return parseGuildRoster(data,races);
}

export async function fetchForeverGuild(env,region,guildSlug){
  if(!['us','eu','kr','tw'].includes(region)||!guildSlug)throw new Error('Invalid guild source.');
  const token=await battleNetToken(env);
  const response=await fetch('https://'+region+'.api.blizzard.com/data/wow/guild/'+encodeURIComponent(guildSlug)+'?namespace=profile-forever-'+region+'&locale=en_US',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error(response.status===404?'Guild not found in this region. Check its in-game name.':'Blizzard guild lookup is unavailable. Try again.');
  const guild=await response.json();
  if(!localized(guild.name)||!Number.isInteger(guild.ruleset?.id))throw new Error('Blizzard did not return the guild ruleset. Try again later.');
  return {name:localized(guild.name),slug:guildSlug,ruleset:guild.ruleset.id};
}

const lookupCache=new Map();
export async function lookupCharacter(env,name){
  const slug=profileSlug(name);
  if(!slug)return {error:'Enter a first and last name.'};
  if(!env.BLIZZARD_CLIENT_ID||!env.BLIZZARD_CLIENT_SECRET)return {error:'Armory search is temporarily unavailable.'};
  const key=env.BLIZZARD_CLIENT_ID+':'+slug;
  const cached=lookupCache.get(key);
  if(cached?.expires>Date.now())return cached.value;
  const value=loadCharacter(env,slug,'us',true).catch(()=>({error:'Armory search is temporarily unavailable.'}));
  lookupCache.set(key,{value,expires:Date.now()+60000});
  if(lookupCache.size>300)lookupCache.delete(lookupCache.keys().next().value);
  return value;
}
