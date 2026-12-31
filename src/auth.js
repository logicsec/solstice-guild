import {fetchForeverGuild,fetchGuildRoster} from './armory.js';
const sessionCookie = '__Host-solstice-session';
const flowCookie = '__Host-solstice-oauth';
const sessionSeconds = 24 * 60 * 60;
const encoder = new TextEncoder();

function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
}

async function hash(value) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))), n => n.toString(16).padStart(2, '0')).join('');
}

function cookie(request, name) {
  return request.headers.get('Cookie')?.split(';').map(part => part.trim())
    .find(part => part.startsWith(name + '='))?.slice(name.length + 1);
}

function setCookie(name, value, seconds) {
  return name + '=' + value + '; Path=/; Max-Age=' + seconds + '; Secure; HttpOnly; SameSite=Lax';
}

function redirect(location, cookies = []) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(null, { status: 303, headers });
}

export function safeReturn(value, origin) {
  if (!value || value.length > 512 || !value.startsWith('/') || value.startsWith('//')) return '/';
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || (!['/','/character','/gear-planner','/group-comp','/talent-builder','/character-lookup'].includes(url.pathname) && !/^\/soft-reserve(?:\/[0-9a-f]{32})?$/.test(url.pathname) && !/^\/raid\/[0-9a-f-]{36}$/.test(url.pathname) && !/^\/event\/[0-9a-f]{32}$/.test(url.pathname))) return '/';
    return url.pathname + url.search;
  } catch { return '/'; }
}

function errorPage(message, status) {
  return new Response(message, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export function authReady(env) {
  return Boolean(env?.DB && env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET && /^\d+$/.test(env.DISCORD_GUILD_ID ?? ''));
}

export async function sessionFor(request, env) {
  const token = cookie(request, sessionCookie);
  if (!/^[a-f0-9]{64}$/.test(token ?? '')) return null;
  const row=await env.DB.prepare('SELECT discord_id, display_name, username, profile FROM discord_sessions WHERE token_hash = ? AND expires_at > ?')
    .bind(await hash(token), Date.now()).first();
  // Only the public tools receive this account. Guild handlers receive null.
  if(row?.discord_id.startsWith('public:'))return {...row,publicOnly:true,discord_id:row.discord_id.slice(7)};
  return row;
}

export async function renewSession(request, env) {
  const token = cookie(request, sessionCookie);
  if (!/^[a-f0-9]{64}$/.test(token ?? '')) return errorPage('Sign in required.',401);
  const now = Date.now();
  const result = await env.DB.prepare('UPDATE discord_sessions SET expires_at = ? WHERE token_hash = ? AND expires_at > ?')
    .bind(now + sessionSeconds * 1000,await hash(token),now).run();
  if (!result.meta.changes) return errorPage('Sign in required.',401);
  return new Response(null,{status:204,headers:{'Set-Cookie':setCookie(sessionCookie,token,sessionSeconds),'Cache-Control':'no-store'}});
}

export function sameOriginWrite(request, url) {
  const origin = request.headers.get('Origin');
  return origin === url.origin || ((origin === null || origin === 'null') && request.headers.get('Sec-Fetch-Site') === 'same-origin');
}

export async function discordAuth(request, env, url) {
  const callback = url.origin + '/auth/discord/callback';
  if (url.pathname === '/auth/logout') {
    if (request.method !== 'POST') return errorPage('Method not allowed.', 405);
    if (!sameOriginWrite(request, url)) return errorPage('Invalid origin.', 403);
    const token = cookie(request, sessionCookie);
    if (/^[a-f0-9]{64}$/.test(token ?? '')) {
      await env.DB.prepare('DELETE FROM discord_sessions WHERE token_hash = ?').bind(await hash(token)).run();
    }
    // Organizer and player capabilities use sheet-specific HttpOnly cookie
    // paths, which are not included in a request to /auth/logout. A browser
    // cookie clear removes every path without invalidating private edit links.
    const response = redirect('/', [setCookie(sessionCookie, '', 0), setCookie(flowCookie, '', 0)]);
    response.headers.set('Clear-Site-Data', '"cookies"');
    return response;
  }
  if (request.method !== 'GET') return errorPage('Method not allowed.', 405);
  if (url.pathname === '/auth/battlenet' || url.pathname === '/auth/battlenet/callback') return battleNetAuth(request,env,url);
  if (url.pathname === '/auth/discord') {
    const state = randomToken();
    const next = safeReturn(url.searchParams.get('next'), url.origin);
    const silent = url.searchParams.get('consent') !== '1';
    const authorize = new URL('https://discord.com/oauth2/authorize');
    authorize.search = new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID, redirect_uri: callback, response_type: 'code',
      scope: 'identify guilds.members.read guilds', state, prompt: silent ? 'none' : 'consent',
    });
    return redirect(authorize.href, [setCookie(flowCookie, state + '.' + encodeURIComponent(next) + (silent ? '.silent' : '.consent'), 600)]);
  }
  if (url.pathname !== '/auth/discord/callback') return errorPage('Not found.', 404);
  const flow = cookie(request, flowCookie);
  const delimiter = flow?.indexOf('.') ?? -1;
  const code = url.searchParams.get('code');
  if (delimiter !== 64 || flow.slice(0, delimiter) !== url.searchParams.get('state')) {
    return redirect('/?login=expired', [setCookie(flowCookie, '', 0)]);
  }
  const silent = flow.endsWith('.silent');
  const returnValue = flow.slice(delimiter + 1).replace(/\.(silent|consent)$/,'');
  const next = safeReturn(decodeURIComponent(returnValue), url.origin);
  const clearFlow = setCookie(flowCookie, '', 0);
  if (!code) {
    if (silent && ['consent_required','interaction_required','login_required'].includes(url.searchParams.get('error'))) {
      return redirect('/auth/discord?consent=1&next='+encodeURIComponent(next),[clearFlow]);
    }
    return redirect('/?login=expired',[clearFlow]);
  }
  const tokenResponse = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: callback,
      client_id: env.DISCORD_CLIENT_ID, client_secret: env.DISCORD_CLIENT_SECRET }),
  });
  if (!tokenResponse.ok) return redirect('/?login=expired', [clearFlow]);
  const { access_token: accessToken } = await tokenResponse.json();
  if (!accessToken) return redirect('/?login=expired', [clearFlow]);
  const response = await fetch('https://discord.com/api/v10/users/@me/guilds/' + env.DISCORD_GUILD_ID + '/member', {
    headers: { Authorization: 'Bearer ' + accessToken }, signal: AbortSignal.timeout(10000),
  });
  if (response.status === 403 || response.status === 404) {
    const me=await fetch('https://discord.com/api/v10/users/@me',{
      headers:{Authorization:'Bearer '+accessToken},signal:AbortSignal.timeout(10000)
    });
    const identity=me.ok ? await me.json() : null;
    if(!/^\d+$/.test(identity?.id??''))return redirect('/?login=unavailable',[clearFlow]);
    return publicSession(env.DB,identity.id,identity.global_name||identity.username,next);
  }
  if (!response.ok) return redirect('/?login=unavailable', [clearFlow]);
  const member = await response.json();
  if (!/^\d+$/.test(member.user?.id ?? '')) return redirect('/?login=unavailable', [clearFlow]);
  let guild = null;
  try {
    const guilds = await fetch('https://discord.com/api/v10/users/@me/guilds?with_counts=true',{
      headers:{Authorization:'Bearer '+accessToken},signal:AbortSignal.timeout(5000),
    });
    if (guilds.ok) {
      const entries = await guilds.json();
      guild = Array.isArray(entries) ? entries.find(entry=>entry.id === env.DISCORD_GUILD_ID) : null;
    }
  } catch { /* Account sign-in remains available when server counts are unavailable. */ }
  const profile = {
    joinedAt:member.joined_at ?? null,
    avatarUrl:typeof member.user.avatar==='string'&&/^[a-zA-Z0-9_]+$/.test(member.user.avatar)?'https://cdn.discordapp.com/avatars/'+member.user.id+'/'+member.user.avatar+'.png?size=128':null,
    server:guild ? {name:guild.name,memberCount:guild.approximate_member_count ?? null,
      onlineCount:guild.approximate_presence_count ?? null} : null,
    capturedAt:Date.now(),
  };
  return createSession(env.DB,member.user.id,member.nick || member.user.global_name || member.user.username || 'Guild member',member.user.username || null,profile,next);
}

function publicSession(db,id,name,next) {
  const path=new URL(next,'https://solsticeguild.net').pathname;
  const target=path==='/gear-planner'||path==='/group-comp'||path.startsWith('/soft-reserve') ? next
    : next.startsWith('/?tool=') ? '/?login=membership' : next;
  return createSession(db,'public:'+id,name||'Player',null,{},target);
}

async function createSession(db,id,name,username,profile,next) {
  const session = randomToken();
  const now = Date.now();
  await db.batch([
    db.prepare('DELETE FROM discord_sessions WHERE expires_at <= ?').bind(now),
    db.prepare('INSERT INTO discord_sessions (token_hash, discord_id, display_name, expires_at, username, profile) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(await hash(session), id,name,now + sessionSeconds * 1000,username, JSON.stringify(profile)),
  ]);
  return redirect(next, [setCookie(flowCookie, "", 0), setCookie(sessionCookie, session, sessionSeconds)]);
}

async function battleNetAuth(request,env,url) {
  const callback=url.origin+'/auth/battlenet/callback';
  const unavailable=()=>redirect('/login?error=unavailable',[setCookie(flowCookie,'',0)]);
  if(!env.BLIZZARD_CLIENT_ID || !env.BLIZZARD_CLIENT_SECRET)return unavailable();
  if(url.pathname==='/auth/battlenet'){
    const state=randomToken();
    const next=safeReturn(url.searchParams.get('next')||'/?tool=raid',url.origin);
    const params=new URLSearchParams({client_id:env.BLIZZARD_CLIENT_ID,redirect_uri:callback,
      response_type:'code',scope:'openid wow.profile',state});
    return redirect('https://oauth.battle.net/authorize?'+params,[setCookie(flowCookie,'bnet.'+state+'.'+encodeURIComponent(next),600)]);
  }
  const state=url.searchParams.get('state'), code=url.searchParams.get('code');
  const flow=cookie(request,flowCookie);
  if(!/^[a-f0-9]{64}$/.test(state||'') || !flow?.startsWith('bnet.'+state+'.') || !code)
    return redirect('/login?error=expired',[setCookie(flowCookie,'',0)]);
  try {
    const next=safeReturn(decodeURIComponent(flow.slice(70)),url.origin);
    const response=await fetch('https://oauth.battle.net/token',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
      headers:{Authorization:'Basic '+btoa(env.BLIZZARD_CLIENT_ID+':'+env.BLIZZARD_CLIENT_SECRET)},
      body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:callback})
    });
    if(!response.ok)return unavailable();
    const {access_token:token}=await response.json();
    if(typeof token!=='string'||!token)return unavailable();
    const get=async endpoint=>{
      const r=await fetch(endpoint,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(10000)});
      if(!r.ok)throw new Error('Cannot verify membership');
      return r.json();
    };
    const identity=await get('https://oauth.battle.net/userinfo');
    if(!/^\d+$/.test(identity.sub||''))return unavailable();
    const id='bnet:'+await hash('us:'+identity.sub);
    const basic=()=>publicSession(env.DB,id,'Battle.net player',next);
    const [account,guild,roster]=await Promise.all([
      get('https://us.api.blizzard.com/profile/user/wow?namespace=profile-forever-us&locale=en_US'),
      fetchForeverGuild(env,'us','solstice'),fetchGuildRoster(env)
    ]).catch(()=>[]);
    if(!Array.isArray(account?.wow_accounts)||
       guild.ruleset!==2||guild.name.toLowerCase()!=='solstice'||roster.guild.toLowerCase()!=='solstice')return basic();
    const ids=new Set(account.wow_accounts.flatMap(a=>a.characters??[])
      .filter(c=>Number.isSafeInteger(c?.id)&&c.id>0&&(!c.ruleset||c.ruleset.id===2)).map(c=>'blizzard:'+c.id));
    const matches=roster.characters.filter(c=>ids.has(c.key));
    if(!matches.length)return basic();
    return await createSession(env.DB,id,matches[0].name,null,
      {guildCharacters:matches.map(c=>c.slug)},next);
  } catch {return unavailable();}
}
