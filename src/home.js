import { showcase } from './showcase.js';
import { recruitmentData, publicRecruitment } from './recruitment.js';
import { privacyArticle, privacyScript, cookieBanner, settingsButton } from './privacy.js';
import { showSolsticeDialog } from '../public/assets/solstice-dialog.js';
import { armorySpecs, findForeverCharacter, linkedRosterProfiles, publicRosterProfile } from './armory.js';
import { articleMarkup, startArticleEditor } from './article-editor.js';
import { eventAttendanceStatuses, flyerCharacterRoles, flyerRsvpIsOpen, flyerWaitlistCharacters, joinFlyerWaitlist, publicEventAttendance, publicEventDetails, saveFlyerRsvp } from './guild-events.js';
import { raidInstance } from './raid-loot.js';
import { compositionBuffs } from './raid-composition.js';
import { guildRoster, suggestGuildCharacters } from './raid-teams-api.js';
import { raidReserves } from './reserves.js';
import { sameOriginWrite } from './auth.js';

export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const articleCategories = ['Guild news', 'Raid recaps', 'Guides', 'Events'];
const categoryLabel = category => category.replace(/\b[a-z]/gi, initial => initial.toUpperCase());
const categoryLink = category => '/?category=' + encodeURIComponent(category) + '#chronicle';
const dateLabel = date => new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'America/New_York' }).format(new Date(date));
const loginLink = next => '/login?next=' + encodeURIComponent(next);
const flyerStatuses = {Going:'Approved', Waitlist:'Waitlist', Pending:'Pending Approval', Bench:'Bench', Tentative:'Tentative'};
const solsticeShieldUrl = '/assets/solstice-shield.svg?v=macwall1';
export const solsticeMark = '<img class="solstice-shield" src="' + solsticeShieldUrl + '" alt="" width="100" height="100">';
export const solsticeFavicon = '<link rel="icon" type="image/svg+xml" href="' + solsticeShieldUrl + '">';
export const solsticeLockup = '<img class="solstice-lockup" src="/assets/solstice-wordmark.svg?v=singularity2" alt="Solstice" width="224" height="34">';

export const legalLinks = `<a href="/terms">Terms of Service</a> <a href="/privacy">Privacy Policy</a> ${settingsButton}`;

export function canEditArticles(env, session) {
  return Boolean(session && !session.publicOnly && (env.CMS_ADMIN_DISCORD_IDS ?? '').split(',').map(id => id.trim()).includes(session.discord_id));
}

export const publicThemeScript = `<script>
  (() => {
    const root = document.documentElement;
    const system = matchMedia('(prefers-color-scheme: light)');
    const key = 'solstice.theme';
    let choice;
    try { choice = localStorage.getItem(key); } catch {}
    const render = () => {
      const mode = choice === 'light' || choice === 'dark' ? choice : system.matches ? 'light' : 'dark';
      root.dataset.bsTheme = mode;
      const button = document.getElementById('home-theme');
      if (!button) return;
      button.title = mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
      button.setAttribute('aria-label', button.title);
      button.hidden = false;
    };
    render();
    system.addEventListener('change', render);
    document.addEventListener('DOMContentLoaded', () => {
      render();
      document.getElementById('home-theme').addEventListener('click', () => {
        choice = root.dataset.bsTheme === 'dark' ? 'light' : 'dark';
        render();
        try { localStorage.setItem(key, choice); } catch {}
      });
    });
  })();
</script>`;
export const publicThemeButton = `<button id="home-theme" type="button" hidden>
  <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></g>
    <path class="moon" d="M21 14A9.2 9.2 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z"/>
  </svg>
</button>`;

export function armorySearch(query='') {
  return `<form role="search" aria-label="Character lookup" class="armory-search" action="/character-lookup">
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
    <input type="search" aria-label="Search characters by first and last name" name="name" enterkeyhint="search" placeholder="Search characters by full name" maxlength="80" value="${escape(query)}" required>
  </form>`;
}

export function shell(title, body, { session, editor, headerSearch, next = '/?tool=raid', raidView = false, hall = '/?tool=raid', showRealm = true, themed = title === "Home" || title === "Soft Reserves" } = {}) {
  return `<!doctype html><html lang="en" data-bs-theme="dark"><head><meta charset="utf-8">${themed ? publicThemeScript : ''}${privacyScript}<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="Solstice, an Alliance guild in World of Warcraft: Forever."><title>${escape(title)} · Solstice Guild</title>${solsticeFavicon}<link rel="stylesheet" href="/assets/home.css?v=solstice-macwall-1"><link rel="stylesheet" href="/assets/theme.css?v=solstice-macwall-22" onerror="this.onerror=null;this.href='/assets/theme.css?v=solstice-macwall-22&amp;retry='+Date.now()">${title==='Home'?'<link rel="stylesheet" href="/assets/recruitment.css?v=1"><link rel="stylesheet" href="/assets/dispatch.css?v=2"><link rel="stylesheet" href="/assets/showcase.css?v=5">':''}<script src="/assets/mobile-tables.js?v=1" defer></script></head><body>
  <header id="top" class="site-header"><a class="brand" href="/">${solsticeLockup}</a>
  ${headerSearch ?? (raidView ? '' : armorySearch())}
  ${themed ? publicThemeButton : ''}
  <button class="site-menu-toggle"  type="button" aria-expanded="false" aria-controls="site-navigation" hidden>
    <svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-2#menu-2"></use></svg>
    Menu
  </button>
  <nav id="site-navigation" aria-label="Main navigation">${raidView ? '' : '<a class="journal-link" href="/#chronicle">Chronicle</a><div class="tool-menu"><button type="button" aria-controls="public-tool-links" aria-expanded="false">Tools</button><div id="public-tool-links" hidden><a href="/character-lookup">Character Lookup</a><a href="/talent-builder">Talent Builder</a><a href="/gear-planner?public=1">Gear Planner</a><a href="/group-comp">Group Comp</a><a href="/soft-reserve">Soft Reserves</a></div></div>'}${editor ? '<a href="/cms">Article Editor</a>' : ''}
  ${session?.publicOnly ? '<form class="public-logout" method="post" action="/auth/logout"><button class="button discord">Sign out</button></form>' : session ? '<a class="button discord" href="' + escape(hall) + '">Guild Hall</a>' : '<a class="button discord" href="' + escape(loginLink(next)) + '">Sign in</a>'}</nav></header>
  ${body}
  ${raidView ? '' : `<footer>${themed ? '<a href="#top">Back to top ↑</a>' : '<a class="brand" href="/">'+solsticeLockup+'</a>'}<span>World of Warcraft: Forever · ${showRealm?'US Normal ':''}Alliance</span>${legalLinks}</footer>`}
  <script>
    (() => {
      const navigation = document.getElementById('site-navigation');
      const header = navigation.closest('.site-header');
      const toggle = header.querySelector('.site-menu-toggle');
      const tools = navigation.querySelector('.tool-menu');
      const trigger=tools?.querySelector('button');
      const menu=document.getElementById('public-tool-links');
      function expand(open){
        if(!menu)return;
        menu.hidden=!open;
        trigger.setAttribute('aria-expanded',String(open));
      }
      trigger?.addEventListener('click',()=>expand(menu.hidden));
      const close = () => { expand(false);toggle.setAttribute('aria-expanded', 'false'); };
      document.addEventListener('pointerdown',e=>{if(tools && !tools.contains(e.target))expand(false);});
      header.addEventListener('focusout',e=>{if(tools && e.relatedTarget && !tools.contains(e.relatedTarget))expand(false);});
      toggle.hidden = false;
      toggle.addEventListener('click', () => {
        toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
      });
      header.addEventListener('keydown', event => {
        if(event.key==='Escape' && menu && !menu.hidden){expand(false);trigger.focus();return;}
        if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
        close();
        toggle.focus();
      });
      navigation.addEventListener('click', event => {
        if (!event.target.closest('a')) return;
        if (toggle.getAttribute('aria-expanded') === 'true') toggle.focus({ preventScroll: true });
        close();
      });
      document.addEventListener('pointerdown', event => {
        if (!header.contains(event.target)) close();
      });
      matchMedia('(max-width: 760px)').addEventListener('change', close);
    })();
  </script>
  ${cookieBanner}
  </body></html>`;
}
function html(body, status = 200) {
  return new Response(body, { status, headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'same-origin',
  } });
}

export function publicPrivacy(method) {
  if (method === 'GET') return html(shell('Privacy Policy', privacyArticle));
  if (method === 'HEAD') return html(null);
  return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
}

export function publicTerms(method) {
  if (!['GET', 'HEAD'].includes(method)) {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  if (method === 'HEAD') return html(null);
  return html(shell('Terms of Service', `<main class="article-page"><article>
    <h1>Terms of Service</h1>
    <p>Effective <time datetime="2026-12-07">December 7, 2026</time></p>
    <div class="article-body">
      <p>Solstice Guild runs solsticeguild.net to help players organize events, plan groups, and share character and crafting information. By using the site or its Discord integration, you agree to these terms.</p>
      <h2>Discord and character accounts</h2>
      <p>You can view public pages without signing in. To use Discord sign-in, you must meet Discord’s eligibility requirements and follow the <a href="https://discord.com/terms">Discord Terms of Service</a>. Use your own account and only claim characters you control. Contact a guild officer if someone has claimed your character.</p>
      <h2>Event sign-ups and public pages</h2>
      <p>Anyone with a public event link can see character names, attendance status, and published group assignments. Keep personal information out of public entries. A sign-up records your interest. Raid leaders decide who joins the roster and may change groups or cancel an event.</p>
      <h2>Community conduct and contributions</h2>
      <p>Treat other players respectfully. Do not impersonate others, harass members, post private information without permission, spam sign-ups, or interfere with the site. Only submit material you have permission to share. You keep your rights to your contributions and allow the guild to store and display them as needed to provide the features you use.</p>
      <h2>Game information and availability</h2>
      <p>Gear records, crafting estimates, and auction prices reflect the information available when they were updated. Check current conditions in game before making a trade or planning a purchase. Features and external data feeds may change or become unavailable. Solstice is a player-run guild independent of Discord and Blizzard Entertainment.</p>
      <h2>Moderation, changes, and questions</h2>
      <p>Guild officers may remove content or restrict access for violations of these terms. If you have a question, want to report misuse, or would like an access decision reviewed, contact a Solstice guild officer in game or in the guild Discord. We will publish revisions on this page and update the effective date.</p>
    </div>
  </article></main>`));
}

export async function publicHome(env, url, session) {
  const params = new URLSearchParams(url.search);
  const login = params.get('login');
  params.delete('login');
  const next = params.has('tool') || params.has('raid') ? '/?' + params : '/?tool=raid';
  const notice = { membership: 'Signed in. You can use all public tools. Guild Hall requires verified Solstice membership.', expired: 'Your sign-in expired. Please try again.', unavailable: 'Discord sign-in is temporarily unavailable.' }[login];
  const requestedCategory = params.get('category');
  const category = articleCategories.includes(requestedCategory) ? requestedCategory : null;
  const { results } = await env.DB.prepare(`SELECT id, title, summary, published_at, body, body_format, category
    FROM articles WHERE published_at IS NOT NULL AND (? IS NULL OR category = ?)
    ORDER BY published_at DESC LIMIT 12`).bind(category,category).all();
  const cards = results.map(article => {
    const { cover } = articleContent(article);
    return `<article><a href="/chronicle/${escape(article.id)}">
      <div class="dispatch-cover">${cover || ''}</div>
      <div class="dispatch-copy"><div><span title="Official Solstice post">Official</span> <time datetime="${escape(article.published_at)}">${dateLabel(article.published_at)}</time></div>
      <h3>${escape(article.title)}</h3>
      <small>Read on Solstice →</small></div>
    </a></article>`;
  }).join('');
  return html(shell('Home', `<main class="guild-home macwall-home">
  <section class="home-banner" aria-labelledby="home-title"><div class="home-banner-content"><div class="home-banner-copy">
    <p class="eyebrow">World of Warcraft: Forever · US Normal</p>
    <h1 id="home-title">Raid night<br><strong>starts here.</strong></h1>
    <p class="home-intro">We’re an Alliance guild that runs dungeons, raids together, and helps new raiders gear up.</p><a class="advance" href="#milestones">Explore raid progress ↓</a>
    ${notice ? '<p class="notice" role="status">' + escape(notice) + '</p>' : ''}
    </div>
  </div></section>
  ${await showcase(env.DB,publicRecruitment(await recruitmentData(env.DB,true),escape))}
  <script type="module" src="/assets/showcase.js?v=1"></script>
  <section class="dispatch" id="chronicle" aria-labelledby="chronicle-title">
    <div class="status-heading"><div><small>Azeroth Dispatch</small>
      <h2 id="chronicle-title">${category ? escape(categoryLabel(category)) : 'Latest from Azeroth'}</h2></div>
      <button type="button" hidden id="dispatch-more" aria-controls="dispatch-grid" aria-expanded="false">View all news →</button>
    </div>
    <div id="dispatch-grid" data-source="${category ? 'guild' : 'all'}">${cards || '<p class="empty">No posts yet.</p>'}</div>
    <nav aria-label="News sources"><a href="/#chronicle" aria-current="${!category}">All Posts</a>
      ${category ? '' : '<a href="#chronicle" data-filter="official">Official</a><a href="#chronicle" data-filter="wowhead">Wowhead</a>'}
    </nav>
    <template id="wowhead-story"><article class="wowhead"><a target="_blank" rel="noopener noreferrer">
      <div class="dispatch-cover"><img loading="lazy" alt="" referrerpolicy="no-referrer"></div>
      <div class="dispatch-copy"><div><span>Wowhead</span> <time></time></div><h3></h3><small>Read on Wowhead ↗</small></div>
    </a></article></template>
    <script type="module" src="/assets/dispatch.js?v=2"></script>
  </section>
  <label id="switch"><input type="checkbox" id="motion">Motion</label>
  </main>`, { session, editor: canEditArticles(env, session), next }));
}

export async function publicEventPage(request, env, url, flyerId, session, raidRoles) {
  const events = '/?tool=raid&view=calendar';
  const path = '/event/' + flyerId;
  const respond = (title, body, status) => {
    const response = html(shell(title, body, { next: path, session, raidView: true, hall: events }), status);
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return response;
  };
  const event = await publicEventDetails(env.DB, flyerId);
  if ((request.method === 'GET' || request.method === 'HEAD') && url.searchParams.has('suggest')) {
    const reply = (characters, status = 200) => Response.json({ characters }, {
      status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
    });
    if (!event || !flyerRsvpIsOpen(event)) return reply([], 404);
    return reply(await suggestGuildCharacters(env, url.searchParams.get('suggest')));
  }
  if (!event) return respond('Event unavailable',
    '<main class="article-page"><h1>Event unavailable</h1><p>This event may have been deleted or cancelled.</p><a class="text-link" href="/">Back to Solstice</a></main>', 404);

  const isRaid = event.type === 'Raid';
  const viewGroups = isRaid && request.method !== 'POST' && url.searchParams.get('tab') === 'groups';
  if (viewGroups && url.searchParams.get('fragment') === 'groups') {
    const response = html(publicFlyerGroups(await publicFlyerPlayers(env.DB, event.id, true), event.size));
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return response;
  }
  const query = url.searchParams.get('character');
  let search = {};
  if (request.method === 'POST') {
    if (!sameOriginWrite(request, url)) return new Response('Invalid origin.', { status: 403 });
    if (!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) {
      return new Response('Invalid RSVP form.', { status: 415 });
    }
    const form = await request.formData();
    search = form.get('action') === 'waitlist' ? await joinFlyerWaitlist(env, event, session, form)
      : await saveFlyerRsvp(env, event, session, form);
    if (!search.error) {
      const receipt = search.waitlisted ? 'waitlisted' : search.pending ? 'requested' : 'saved';
      return new Response(null, { status: 303, headers: {
        Location: path + '?rsvp=' + receipt + '#event-rsvp', 'Cache-Control': 'no-store',
      } });
    }
  } else if (!viewGroups && request.method === 'GET' && query && flyerRsvpIsOpen(event)) {
    search = await findForeverCharacter(env, query);
  }
  const receipt = url.searchParams.get('rsvp');
  const status = receipt === 'waitlisted' ? 'You’re on the raid waitlist.' : receipt === 'requested'
    ? 'Your RSVP is pending approval.' : receipt === 'saved' ? 'Your RSVP is saved.' : '';
  const signupsOpen = !viewGroups && flyerRsvpIsOpen(event);
  const attendanceOnly = event.type === 'Other';
  const attendance = attendanceOnly && session ? await env.DB.prepare(
    'SELECT character, status FROM guild_event_signups WHERE event_id = ? AND member = ?',
  ).bind(event.id, session.discord_id).first() : null;
  const viewerSignup = isRaid && signupsOpen && session ? await env.DB.prepare(
    "SELECT status FROM raid_signups WHERE raid_id = ? AND member = ? AND status <> 'Declined'",
  ).bind(event.id, session.discord_id).first() : null;
  const waitlistCharacters = isRaid && signupsOpen && session && !viewerSignup
    ? await flyerWaitlistCharacters(env.DB, session.discord_id) : [];
  const eastern = { timeZone: 'America/New_York' };
  const day = new Intl.DateTimeFormat('en-US', { ...eastern, dateStyle: 'full' });
  const clock = new Intl.DateTimeFormat('en-US', { ...eastern, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  const start = new Date(event.starts_at);
  const end = event.ends_at ? new Date(event.ends_at) : null;
  const startDay = day.format(start);
  const endDay = end ? day.format(end) : null;
  const instance = raidInstance(event.instance)?.name;
  const showInstance = instance && instance.localeCompare(event.title, 'en', {
    sensitivity: 'base', ignorePunctuation: true,
  }) !== 0;
  const details = [
    event.team_name,
    showInstance && instance,
    event.size && event.size + ' players',
    event.created_by && 'Hosted by ' + event.created_by,
  ].filter(Boolean);

  const [players, guild, attendees] = await Promise.all([
    isRaid ? publicFlyerPlayers(env.DB, event.id, viewGroups) : [],
    isRaid && !viewGroups && session ? guildRoster(env) : null,
    attendanceOnly ? publicEventAttendance(env.DB, event.id) : null,
  ]);
  const manageRaid = '/?' + new URLSearchParams({tool:'raid',view:'detail',raid:event.id});

  return respond(event.title, `<main class="guild-home public-event">
    <header class="public-event-banner" aria-labelledby="event-title">
      <div class="public-event-heading">
        <p class="eyebrow">${escape(event.type)}</p>
        <h1 id="event-title">${escape(event.title)}</h1>
        ${details.length ? `<p>${details.map(escape).join(' · ')}</p>` : ''}
      </div>
      <div class="public-event-schedule">
        <svg class="tabler-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-2#calendar-event"></use></svg>
        <div>
          <time datetime="${escape(event.starts_at)}"><span class="public-event-day">${escape(startDay)}</span>
            <span class="public-event-time">${escape(clock.format(start))}</span></time>${end ? `<span aria-hidden="true"> – </span><time class="public-event-time" datetime="${escape(event.ends_at)}">${endDay !== startDay ? escape(endDay) + ' at ' : ''}${escape(clock.format(end))}</time>` : ''}
        </div>
      </div>
    </header>
    <div class="public-event-layout">
      ${isRaid ? `<nav class="public-event-tabs" aria-label="Raid views">
        <a href="${path}"${viewGroups ? '' : ' aria-current="page"'}>Overview</a>
        <a href="${path}?tab=groups"${viewGroups ? ' aria-current="page"' : ''}>Groups</a>
        ${session?.discord_id === event.owner ? `<a class="public-event-manage" href="${escape(manageRaid)}">Manage raid</a>` : ''}
      </nav>` : ''}
      ${viewGroups ? `<section class="news-card public-event-panel" aria-labelledby="event-groups-title">
        <h2 id="event-groups-title">${publicGroupIcon('users')}Raid Groups</h2>
        <div id="event-groups">${publicFlyerGroups(players, event.size)}</div>
      </section><script>(${refreshPublicGroups.toString()})();</script>` : `
      <div class="public-event-overview${isRaid ? ' public-event-overview-with-roster' : ''}">
      <div class="public-event-overview-main">
      ${event.description?.trim() ? `<section class="news-card public-event-panel public-event-details" aria-labelledby="event-details">
        <h2 id="event-details">Event details</h2><p>${escape(event.description)}</p>
      </section>` : ''}
      ${isRaid ? publicFlyerSummary(event, players, raidRoles) : ''}
      ${attendees ? publicFlyerAttendance(attendees.results) : ''}
      ${publicFlyerSignupPanel({
        path, isRaid, signupsOpen, session, viewerSignup, waitlistCharacters, status, search, query, attendanceOnly, attendance,
        openForm: url.searchParams.get('signup') === '1',
      })}
      </div>
      ${isRaid ? `<aside class="public-event-sidebar" aria-label="Raid and guild rosters">
        ${publicFlyerRosterTotals(event, players, raidRoles)}
        ${guild ? publicFlyerGuildRoster(guild, raidRoles) : ''}
      </aside>` : ''}
      </div>
      `}
    </div>
  </main>`, request.method === 'POST' ? search.status : undefined);
}

function publicFlyerSummary(event, players, roles) {
  const defaults = {10: [2, 2, 3, 3], 20: [2, 4, 7, 7], 40: [4, 10, 12, 14]};
  const configured = JSON.parse(event.settings || '{}').roles;
  const labels = ['Tank', 'Healer', 'Melee', 'Ranged'];
  const needs = roles.map((role, index) => ({
    label: labels[index],
    target: configured?.[role] ?? defaults[event.size][index],
    count: players.filter(player => player.status === 'Going' && player.role === role).length,
    role,
    content: publicFlyerRolePlayers(players.filter(player => player.role === role)),
  }));
  const short = needs.filter(({target, count}) => count < target)
    .map(({label, target, count}) => (target - count) + ' ' + label.toLowerCase());
  return `<section class="public-event-summary" aria-label="Raid composition">
    <div class="public-event-metrics">${needs.map(publicFlyerMetric).join('')}</div>
    ${short.length ? `<p class="public-event-shortfall">Short ${short.join(', ')}.</p>` : ''}
  </section>`;
}

function publicFlyerMetric({label, target, count, role, content}) {
  return `<section class="public-event-metric"${role ? ` data-role="${escape(role)}"` : ''} aria-label="${label}">
    <h3 class="public-event-metric-label">${label}</h3>
    <div><strong class="public-event-metric-count">${count}</strong><span class="public-event-metric-target">/${target}</span></div>
    <progress aria-label="${label} filled" value="${Math.min(count, target)}" max="${Math.max(target, 1)}"></progress>
    ${content}
  </section>`;
}

function publicFlyerRosterTotals(event, players, roles) {
  const unclassified = players.filter(player => !roles.includes(player.role));
  const roster = {label:'Roster', target:event.size, count:players.filter(player => player.status === 'Going').length, content: `
    <dl class="public-event-status-totals">
      ${Object.entries(flyerStatuses).map(([status, label]) => {
        const count = players.filter(player => player.status === status).length;
        if (!count && (status === 'Bench' || status === 'Tentative')) return '';
        return `<div data-status="${status}"><dt>${label}</dt><dd>${count}</dd></div>`;
      }).join('')}
    </dl>
    ${unclassified.length ? '<p class="public-event-metric-label">Role not set</p>' + publicFlyerRolePlayers(unclassified) : ''}`};
  return `<div class="public-event-summary">${publicFlyerMetric(roster)}</div>`;
}

function publicFlyerAttendance(attendees) {
  return `<section class="public-event-summary" aria-label="Attendance">
    <div class="public-event-metrics">
      ${eventAttendanceStatuses.map(status => {
        const people = attendees.filter(attendee => attendee.status === status);
        const characters = people.filter(person => person.character);
        const unnamed = people.length - characters.length;
        return `<section class="public-event-metric" aria-label="${status}">
          <h2 class="public-event-metric-label" data-status="${status}">${status}</h2>
          <strong class="public-event-metric-count">${people.length}</strong>
          ${characters.length ? `<ul class="public-event-metric-players">
            ${characters.map(character => publicFlyerPlayer(character)).join('')}
          </ul>` : ''}
          ${unnamed ? `<p class="public-event-guild-note">${unnamed} ${unnamed === 1 ? 'RSVP' : 'RSVPs'} without a character</p>` : ''}
        </section>`;
      }).join('')}
    </div>
  </section>`;
}

function publicFlyerGuildRoster({characters, warning}, roles) {
  const sorted = [...characters].sort((a,b) => a.name.localeCompare(b.name));
  const classes = [...new Set(sorted.map(character => character.className).filter(Boolean))].sort();
  const option = value => `<option>${escape(value)}</option>`;
  return `<section id="event-guild-roster" class="news-card public-event-panel" aria-labelledby="event-guild-roster-title">
    <h2 id="event-guild-roster-title">Guild roster</h2>
    ${warning ? `<p class="public-event-guild-note">${escape(warning)}</p>` : ''}
    ${sorted.length ? `<div class="public-event-guild-filters">
      <label>Search characters<input type="search"></label>
      <label>Class<select><option value="">All classes</option>${classes.map(option).join('')}</select></label>
      <label>Role<select><option value="">All roles</option>${roles.map(option).join('')}<option value="unset">Not set</option></select></label>
    </div>
    <p class="public-event-guild-note" role="status">${sorted.length} characters</p>
    <div class="public-event-guild-scroll" tabindex="0" role="region" aria-label="Guild characters">
      <ul class="public-event-metric-players">${sorted.map(({name,className,spec,role,level}) => `
        <li data-wow-class="${escape(className)}" data-guild-role="${escape(role || 'unset')}">
          ${Object.hasOwn(armorySpecs,className) ? publicRaiderIcon(className) : ''}
          <div><strong>${escape(name)}</strong><small>${[level, spec, className].filter(Boolean).map(escape).join(' · ')}</small></div>
        </li>`).join('')}</ul>
    </div>
    <script>(${filterPublicGuildRoster.toString()})();</script>` : '<p class="public-event-guild-note">No guild characters available.</p>'}
  </section>`;
}

function filterPublicGuildRoster() {
  const roster = document.getElementById('event-guild-roster');
  const [search, classFilter, roleFilter] = roster.querySelectorAll('input, select');
  const rows = [...roster.querySelectorAll('li')];
  const status = roster.querySelector('[role="status"]');
  function filter() {
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    for (const row of rows) {
      row.hidden = !row.textContent.toLowerCase().includes(query)
        || Boolean(classFilter.value && row.dataset.wowClass !== classFilter.value)
        || Boolean(roleFilter.value && row.dataset.guildRole !== roleFilter.value);
      if (!row.hidden) visible++;
    }
    status.textContent = visible ? visible + ' of ' + rows.length + ' characters' : 'No matching characters.';
  }
  search.addEventListener('input', filter);
  classFilter.addEventListener('change', filter);
  roleFilter.addEventListener('change', filter);
}

function publicFlyerSignupPanel({path, isRaid, signupsOpen, session, viewerSignup, waitlistCharacters, status, search, query, openForm, attendanceOnly, attendance}) {
  const state = {Going:'Your RSVP is approved.', Pending:'Your RSVP is pending approval.',
    Waitlist:'You’re on the raid waitlist.', Bench:'You’re on the bench.', Tentative:'Your RSVP is tentative.'};
  const message = attendance ? 'Your RSVP is ' + attendance.status + '.' : state[viewerSignup?.status] || status;
  if (!signupsOpen) return '<section id="event-rsvp" class="news-card public-event-panel public-event-rsvp"><p>Sign-ups are closed.</p></section>';
  const fields = `${search.error ? `<p role="alert">${escape(search.error)}</p>` : ''}
    ${isRaid ? flyerWaitlistForm(path, session, waitlistCharacters, viewerSignup) : ''}
    ${isRaid ? '<h3>Manual entry</h3><p>Manual sign-ups go to Pending Approval.</p>' : ''}
    ${flyerRsvpForm(path, query || search.character?.name || attendance?.character, search.character, {
      approvalRequired: isRaid, attendanceOnly, attendance: attendance?.status,
    })}`;
  if (!isRaid) return `<section id="event-rsvp" class="news-card public-event-panel public-event-rsvp" aria-labelledby="event-rsvp-title">
    <h2 id="event-rsvp-title">Sign up</h2>${message ? `<p role="status">${message}</p>` : ''}${fields}</section>`;
  return `<details id="event-rsvp" class="news-card public-event-panel public-event-rsvp public-event-rsvp-disclosure"${openForm || query || search.error ? ' open' : ''}>
    <summary class="public-event-signup-row">
      <span>${message || (session ? 'You haven’t signed up yet.' : 'Sign up for this raid.')}</span>
      <span class="button gold">${viewerSignup ? 'View RSVP' : 'Sign up'}</span>
    </summary>
    <div class="public-event-rsvp-body">${fields}</div>
  </details>`;
}

async function publicFlyerPlayers(db, raidId, assignedOnly) {
  const statusFilter = assignedOnly ? "status = 'Going' AND group_no IS NOT NULL"
    : "status IN ('Going', 'Waitlist', 'Pending', 'Bench', 'Tentative')";
  const { results } = await db.prepare(`SELECT member, character, class_name, role, flyer_spec, group_no, status FROM raid_signups
    WHERE raid_id = ? AND ${statusFilter} ORDER BY character COLLATE NOCASE`).bind(raidId).all();
  const profiles = results.some(player => !player.flyer_spec) ? await linkedRosterProfiles(db, raidId) : new Map();
  return results.map(({member, ...player}) => {
    const specs = Object.hasOwn(armorySpecs, player.class_name) ? armorySpecs[player.class_name] : null;
    const savedSpec = player.flyer_spec || profiles.get(member)?.spec;
    const spec = specs?.find(([name]) => name.toLowerCase() === savedSpec?.toLowerCase())?.[0];
    return {...player, spec};
  });
}

function publicFlyerPlayer(player, {showStatus = false} = {}) {
  const {character, class_name: className, spec} = player;
  const label = [spec, className].filter(Boolean).join(' · ');
  return `<li data-wow-class="${escape(className)}">
    ${Object.hasOwn(armorySpecs, className) ? `<span class="public-raider-icons">${publicRaiderIcon(className)}${spec ? publicRaiderIcon(className, spec) : ''}</span>` : ''}
    <div><strong>${escape(character)}</strong><small>${escape(label)}</small>${showStatus
      ? `<span class="public-event-player-status" data-status="${player.status}">${flyerStatuses[player.status]}</span>` : ''}</div>
  </li>`;
}

function publicFlyerRolePlayers(players) {
  if (!players.length) return '';
  const sorted = Object.keys(flyerStatuses).flatMap(status => players.filter(player => player.status === status));
  return `<ul class="public-event-metric-players">${sorted.map(player => publicFlyerPlayer(player, {showStatus: true})).join('')}</ul>`;
}

function publicFlyerGroups(players, size) {
  const coverage = compositionBuffs({players: players.map(player=>({
    group:player.group_no,className:player.class_name,spec:player.spec,role:player.role,
    blessing:'Kings',aura:'Devotion',air:'Windfury',
  }))});
  const roleIcons = {'Tank':'shield-check','Healer':'heart','Melee DPS':'swords','Ranged DPS':'target'};
  return `<div class="comp-groups public-event-groups">${Array.from({length: size / 5}, (_, index) => {
    const group = index + 1;
    const members = players.filter(player => player.group_no === group);
    const covered = coverage.filter(buff=>buff.groups.includes(group));
    const partyBuffs = covered.filter(buff=>buff.scope==='Group');
    const coverageLabel = `Buff coverage: ${covered.length} of ${coverage.length} planned effects available to this group.`;
    return `<section class="comp-group" data-group="${group}">
      <h4>Group ${group} <small>(${members.length}/5)</small>
        <span class="comp-group-coverage" title="${coverageLabel}" aria-label="${coverageLabel}">${Math.round(covered.length / coverage.length * 100)}%</span>
      </h4>
      <div class="comp-group-roles">${Object.entries(roleIcons).map(([role,icon])=>{
        const count=members.filter(player=>player.role===role).length;
        return count ? `<span class="comp-role-mini" data-role="${role}" aria-label="${role}: ${count}" title="${role}: ${count}">${publicGroupIcon(icon)}${count}</span>` : '';
      }).join('')}</div>
      <ol class="public-group-slots" aria-label="Group ${group} slots">
        ${members.map(({character,class_name,spec,role})=>`<li class="comp-player" data-wow-class="${escape(class_name)}" title="${escape(role)}">
          ${Object.hasOwn(armorySpecs,class_name)?publicRaiderIcon(class_name,spec):''}
          <span><strong>${escape(character)}</strong><small>${[spec,class_name].filter(Boolean).map(escape).join(' · ')}</small></span>
        </li>`).join('')}
        ${'<li class="public-group-empty">Empty</li>'.repeat(Math.max(0,5-members.length))}
      </ol>
      <div class="comp-group-hint">
        ${partyBuffs.length ? `<small>Group Buffs:</small>${partyBuffs.map(buff=>`<span class="comp-buff-chip" title="${escape(buff.name)}">${escape(buff.shortName)}</span>`).join('')}`
          : `<small>${members.length?'No group-only buffs':'Group is empty'}</small>`}
      </div>
    </section>`;
  }).join('')}</div>`;
}

function publicGroupIcon(icon) {
  return `<svg class="tabler-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-2#${icon}"></use></svg>`;
}

function refreshPublicGroups() {
  const groups = document.getElementById('event-groups');
  const url = new URL(location.href);
  url.searchParams.set('fragment', 'groups');
  let updating = false;
  async function refresh() {
    if (document.hidden || updating) return;
    updating = true;
    try {
      const response = await fetch(url);
      if (response.status === 404) {
        groups.textContent = 'This event is no longer available.';
        clearInterval(timer);
        document.removeEventListener('visibilitychange', refresh);
      } else if (response.ok) {
        const markup = await response.text();
        groups.innerHTML = markup;
      }
    } catch {
      // Keep the previous groups visible and retry on the next refresh.
    } finally {
      updating = false;
    }
  }
  const timer = setInterval(refresh, 15000);
  document.addEventListener('visibilitychange', refresh);
}

function publicRaiderIcon(className, spec) {
  const classes = Object.keys(armorySpecs);
  const index = spec ? classes.length + Object.entries(armorySpecs)
    .flatMap(([owner, specs]) => specs.map(([name]) => owner + ':' + name)).indexOf(className + ':' + spec)
    : classes.indexOf(className);
  return `<span class="guild-symbol forever-icon" style="background-position:${index % 6 * 20}% ${Math.floor(index / 6) * 20}%" title="${escape(spec || className)}" aria-hidden="true"></span>`;
}

function flyerWaitlistForm(path, session, characters, signup) {
  const signupStatus = {Waitlist: 'You’re on the raid waitlist.', Pending: 'Your RSVP is pending approval.', Going: 'Your RSVP is approved.'};
  return `<div class="public-event-waitlist">
    <h3>Guild waitlist</h3>
    ${!session ? `<a class="button gold" href="${escape(loginLink(path + '?signup=1'))}">Sign in</a>`
      : signup ? `<p>${escape(signupStatus[signup.status] || 'Your RSVP is saved.')}</p>`
      : characters.length ? `<form method="post" action="${path}#event-rsvp" class="public-event-form public-event-search">
        <input type="hidden" name="action" value="waitlist">
        <label>Saved character<select name="savedCharacter" required><option value="">Choose a character</option>
          ${characters.map(char => `<option value="${escape(char.name)}">${escape(char.name + ' · ' + char.role)}</option>`).join('')}
        </select></label>
        <button class="button gold" type="submit">Join waitlist</button>
      </form>` : '<p>Add a character in <a href="/?tool=raid&amp;view=characters">Guild Hall</a> to join the Guild waitlist.</p>'}
  </div>`;
}

function flyerRsvpForm(path, query, character, {approvalRequired, attendanceOnly, attendance}) {
  return `<form id="event-character-search" action="${path}#event-rsvp" method="get" class="public-event-form public-event-search">
    <div class="public-event-character-picker">
      <label>Character name<input name="character" type="search" placeholder="First Last" value="${escape(query)}" maxlength="61" autocomplete="off" aria-controls="event-character-matches" required></label>
      <ul id="event-character-matches" aria-label="Matching characters" hidden></ul>
      <div role="status" aria-live="polite" class="public-event-character-status"></div>
    </div>
    <button class="button outline" type="submit">Find character</button>
  </form>
  <script type="module">
    import { guildIcon } from '/assets/icons.js';
    (${enhanceFlyerCharacterSearch.toString()})(guildIcon);
  </script>
  ${character ? `<form action="${path}#event-rsvp" method="post" class="public-event-form public-event-choices">
    <input type="hidden" name="character" value="${escape(character.slug)}">
    <div class="public-event-character-row" data-wow-class="${escape(character.className)}">
      ${publicRaiderIcon(character.className)}
      <span><strong>${escape(character.name)}</strong><small>${escape(character.className)}</small></span>
    </div>
    ${attendanceOnly ? `<label>Status<select name="status" required>
      ${eventAttendanceStatuses.map(option => `<option${option === attendance ? ' selected' : ''}>${option}</option>`).join('')}
    </select></label>` : `<label>Specialization<select name="spec" required><option value="">Choose a specialization</option>
      ${armorySpecs[character.className].map(([spec]) => `<option>${escape(spec)}</option>`).join('')}
    </select></label>
    <label>Role<select name="role" required><option value="">Choose a role</option>
      ${flyerCharacterRoles(character.className).map(role => `<option>${escape(role)}</option>`).join('')}
    </select></label>`}
    <button class="button gold" type="submit">${approvalRequired ? 'Request RSVP' : 'Save RSVP'}</button>
  </form>` : ''}`;
}

function enhanceFlyerCharacterSearch(guildIcon) {
  const form = document.getElementById('event-character-search');
  const input = form.elements.character;
  const list = document.getElementById('event-character-matches');
  const status = form.querySelector('[role="status"]');
  let timer;
  let request;

  function close() {
    clearTimeout(timer);
    request?.abort();
    list.replaceChildren();
    list.hidden = true;
    status.textContent = '';
  }

  input.addEventListener('input', () => {
    close();
    const query = input.value.trim();
    if (query.length < 2) return;
    timer = setTimeout(async () => {
      const pending = new AbortController();
      request = pending;
      const url = new URL(form.action);
      url.searchParams.set('suggest', query);
      try {
        const response = await fetch(url, { signal: pending.signal });
        if (!response.ok) return;
        const { characters } = await response.json();
        if (pending.signal.aborted) return;
        list.replaceChildren(...characters.map(character => {
          const item = document.createElement('li');
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'public-event-character-row';
          button.dataset.wowClass = character.className;
          const label = document.createElement('span');
          const name = document.createElement('strong');
          const className = document.createElement('small');
          name.textContent = character.name;
          className.textContent = character.className;
          label.append(name, className);
          button.append(guildIcon('class', character.className), label);
          button.addEventListener('click', () => {
            input.value = character.name;
            close();
            form.requestSubmit();
          });
          item.append(button);
          return item;
        }));
        list.hidden = !characters.length;
        status.textContent = characters.length
          ? characters.length + (characters.length === 1 ? ' matching character' : ' matching characters')
          : 'No matching guild characters. Enter the full name to search the Armory.';
      } catch {
        if (!pending.signal.aborted) status.textContent = 'Enter the full name to search the Armory.';
      }
    }, 250);
  });

  form.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !list.hidden) {
      event.preventDefault();
      close();
      input.focus();
    } else if (event.key === 'ArrowDown' && event.target === input && !list.hidden) {
      event.preventDefault();
      list.querySelector('button')?.focus();
    }
  });
  list.addEventListener('pointerdown', event => {
    if (event.target.closest('button')) event.preventDefault();
  });
  form.addEventListener('focusout', event => {
    if (!form.contains(event.relatedTarget)) close();
  });
  form.addEventListener('submit', close);
}

export async function publicRaidPage(env, id, roles, session, requested) {
  const db = env.DB;
  const next = '/raid/' + id;
  const respond = (title, body, status) => {
    const response = html(shell(title, body, { next, session, raidView:true, hall:'/?tool=raid&view=detail&raid='+id }),status);
    response.headers.set('X-Robots-Tag','noindex, nofollow');
    return response;
  };
  const { results } = await db.prepare(`SELECT r.title, r.starts_at, r.size, r.state, r.owner, r.instance,
      r.reserve_limit, r.reserves_locked, json_extract(r.settings, '$.softReserve') AS reserve_url,
      json_extract(r.settings, '$.roles') AS role_targets, s.member, s.character, s.class_name, s.role, s.group_no
    FROM raids r LEFT JOIN raid_signups s ON s.raid_id = r.id AND s.status = 'Going'
    WHERE r.id = ?
    ORDER BY s.group_no IS NULL, s.group_no, s.character COLLATE NOCASE`).bind(id).all();
  const raid = results[0];
  if (!raid) return respond('Raid unavailable',
    '<main class="article-page"><h1>Raid unavailable</h1><p>This raid link may be outdated.</p><a class="text-link" href="/">Back to Solstice</a></main>',404);
  const roster = results.filter(row=>row.character != null);
  const reserves = await raidReserves(db,id);
  const reserveRows = reserves.map(row=>`<tr><th scope="row">${escape(row.character)}</th><td>${row.items.map(escape).join(' · ')}</td></tr>`).join('');
  const external = typeof raid.reserve_url === 'string' && /^https:\/\//i.test(raid.reserve_url) ?
    `<a class="text-link" href="${escape(raid.reserve_url)}" rel="noreferrer">Open external soft reserves</a>` : '';
  const targets = JSON.parse(raid.role_targets || 'null');
  const date = new Intl.DateTimeFormat('en-US',{
    dateStyle:'full', timeStyle:'short', timeZone:'America/New_York',
  }).format(new Date(raid.starts_at));
  const composition = roles.map(role=>{
    const count = roster.filter(player=>player.role === role).length;
    const target = targets?.[role];
    return `<div class="news-card"><dt>${escape(role)}</dt><dd>${count}${Number.isInteger(target) ? ' / '+target : ''}</dd></div>`;
  }).join('');
  const profiles = roster.length ? await linkedRosterProfiles(db,id) : new Map();
  const rows = (await Promise.all(roster.map(async player=>{
    const link = profiles.get(player.member);
    const profile = await publicRosterProfile(env,link?.slug);
    const specs = Object.hasOwn(armorySpecs,player.class_name) ? armorySpecs[player.class_name] : null;
    const spec = specs?.find(([name])=>name.toLowerCase() === (link?.spec ?? '').toLowerCase());
    const metadata = [player.class_name,spec?.[0],player.role,profile?.level != null ? 'Level '+profile.level : ''].filter(Boolean);
    return `<li class="news-card public-raider">
      <div class="public-raider-identity">
        ${specs ? `<span class="public-raider-icons" data-wow-class="${escape(player.class_name)}">${publicRaiderIcon(player.class_name)}${spec ? publicRaiderIcon(player.class_name, spec[0]) : ''}</span>` : ''}
        <div><strong data-wow-class="${escape(player.class_name)}">${escape(player.character)}</strong>
          <p>${metadata.map(escape).join(' · ')}</p>
        </div>
      </div>
      ${profile?.guild ? `<span class="public-raider-guild">&lt;${escape(profile.guild)}&gt;</span>` : ''}
      <span class="public-raider-group">${player.group_no == null ? 'Unassigned' : 'Group '+escape(player.group_no)}</span>
    </li>`;
  }))).join('');
  return respond(raid.title,`<main class="guild-home public-raid">
    <section class="home-banner public-raid-banner raid-banner" data-raid-instance="${escape(raid.instance)}"><div class="home-banner-content">
      <p class="eyebrow">Solstice raid · Guest view</p><h1>${escape(raid.title)}</h1>
      <p><time datetime="${escape(raid.starts_at)}">${escape(date)} Eastern</time> · ${escape(raid.state)}</p>
      <p>${roster.length} of ${escape(raid.size)} slots filled</p>
      <p>Anyone with the link can view this roster. Solstice members can RSVP in the Guild Hall.</p>
    </div></section>
    <div class="chronicle home-journal public-raid-sections">
      <section class="public-raid-section" aria-labelledby="raid-composition">
        <h2 id="raid-composition">Raid Composition</h2>
        <dl class="news-grid public-raid-composition">${composition}</dl>
      </section>
      <section class="public-raid-section" aria-labelledby="confirmed-roster">
        <h2 id="confirmed-roster">Confirmed Roster</h2>
        ${rows ? `<ul class="public-raider-list">${rows}</ul>` : '<p class="empty">No players have been confirmed yet.</p>'}
      </section>
      <section class="public-raid-section" aria-labelledby="loot-reserves">
        <h2 id="loot-reserves">Loot Reserves</h2>
        <div class="news-card public-raid-reserve-info">
          <p class="public-raid-reserve-status">${raid.reserves_locked ? 'Locked' : raid.state === 'Cancelled' ? 'Closed' : 'Coming Soon'} · ${raid.reserve_limit} per player</p>
          <p>Automatic raid loot and reserve selection are coming soon.</p>
          ${requested ? '<p role="status">Guest request sent for organizer approval.</p>' : ''}
          ${external}
        </div>
        ${reserveRows ? `<div class="news-card public-raid-table"><table aria-label="Raid loot reserves">
          <thead><tr><th scope="col">Character</th><th scope="col">Reserved items</th></tr></thead>
          <tbody>${reserveRows}</tbody></table></div>` : ''}
      </section>
    </div>
  </main>`);
}

function articleContent(article) {
  const content = articleMarkup(article.body, article.body_format, escape);
  const cover = content.match(/<img [^>]+>/)?.[0] ?? '';
  return { cover, content: cover ? content.replace(cover, '') : content };
}

export async function articlePage(env, id, session) {
  const article = await env.DB.prepare('SELECT * FROM articles WHERE id = ? AND published_at IS NOT NULL').bind(id).first();
  if (!article) return html(shell('Article Unavailable', '<main class="article-page chronicle-article"><h1>Article Unavailable</h1><a href="/#chronicle">Back to the Chronicle</a></main>', { session, themed:true }), 404);
  const [{ results: recent }, { results: counts }] = await Promise.all([
    env.DB.prepare(`SELECT id, title, published_at, body, body_format FROM articles
      WHERE published_at IS NOT NULL ORDER BY published_at DESC LIMIT 3`).bind().all(),
    env.DB.prepare(`SELECT category, COUNT(*) AS total FROM articles
      WHERE published_at IS NOT NULL GROUP BY category`).bind().all(),
  ]);
  const { cover, content } = articleContent(article);
  const byline = article.publisher_name ? `<span>Published by <strong>${escape(article.publisher_name)}</strong></span>` : '';
  return html(shell(article.title, `<main class="article-page chronicle-article">
    <a class="text-link" href="/#chronicle">← Back to the Chronicle</a>
    <div class="chronicle-reading-layout"><article>
      ${cover ? `<div class="chronicle-article-cover">${cover}</div>` : ''}
      <header class="chronicle-article-header">
        <a class="text-link" href="${categoryLink(article.category)}">${escape(categoryLabel(article.category))}</a>
        <h1>${escape(article.title)}</h1>
        ${article.summary ? `<p class="article-summary">${escape(article.summary)}</p>` : ''}
        <p class="chronicle-article-meta">${byline}<time datetime="${escape(article.published_at)}">${dateLabel(article.published_at)}</time></p>
      </header>
      <div class="article-body">${content}</div>
    </article>
    <aside class="chronicle-sidebar" aria-label="Explore the Chronicle">
      <section class="news-card"><h2>Recent Posts</h2><ul>${recent.map(post => {
        const thumbnail = articleContent(post).cover;
        return `<li><a class="chronicle-recent" href="/chronicle/${escape(post.id)}"${post.id === id ? ' aria-current="page"' : ''}>
          ${thumbnail ? `<span class="chronicle-thumbnail">${thumbnail}</span>` : ''}
          <span><time datetime="${escape(post.published_at)}">${dateLabel(post.published_at)}</time><strong>${escape(post.title)}</strong></span>
        </a></li>`;
      }).join('')}</ul></section>
      <section class="news-card"><h2>Categories</h2><ul>${articleCategories.map(category =>
        `<li><a class="chronicle-category" href="${categoryLink(category)}"><span>${escape(categoryLabel(category))}</span><span>${counts.find(row => row.category === category)?.total ?? 0}</span></a></li>`
      ).join('')}</ul></section>
    </aside></div>
  </main>`, { session, themed:true, editor: canEditArticles(env, session) }));
}

export async function cmsPage(request, env, url, session) {
  if (!canEditArticles(env, session)) return new Response('The article editor is restricted to configured guild editors.', { status: 403 });
  if (request.method === 'POST') {
    if (!sameOriginWrite(request, url)) return new Response('Invalid origin.', { status: 403 });
    const data = await request.formData();
    const id = String(data.get('id') ?? '');
    const action = String(data.get('action') ?? '');
    if (action === 'delete') {
      if (!id) return new Response('Article Unavailable.', { status: 404 });
      const result = await env.DB.prepare('DELETE FROM articles WHERE id = ?').bind(id).run();
      if (!result.meta.changes) return new Response('Article Unavailable.', { status: 404 });
      return new Response(null, { status: 303, headers: { Location: '/cms', 'Cache-Control': 'no-store' } });
    }
    const title = String(data.get('title') ?? '').trim();
    const summary = String(data.get('summary') ?? '').trim();
    const body = String(data.get('body') ?? '').trim();
    const category = String(data.get('category') ?? 'Guild news');
    if (!articleCategories.includes(category)) return new Response('Choose a valid category.', { status: 400 });
    const format = data.get('body_format') === 'rich' ? 'rich' : 'plain';
    if (!['draft','publish'].includes(action) || !title || title.length > 110 || summary.length > 240 || !body || body.length > 16000) {
      return new Response('Enter a title and article body within the editor limits.', { status: 400 });
    }
    const now = new Date().toISOString();
    const publishing = action === 'publish';
    if (id) {
      const result = await env.DB.prepare(`UPDATE articles SET title = ?, summary = ?, body = ?, body_format = ?, category = ?,
        publisher_name = CASE WHEN ? AND published_at IS NULL THEN ? ELSE publisher_name END,
        published_at = CASE WHEN ? THEN COALESCE(published_at, ?) ELSE NULL END, updated_at = ? WHERE id = ?`)
        .bind(title, summary, body, format, category, Number(publishing), session.display_name, Number(publishing), now, now, id).run();
      if (!result.meta.changes) return new Response('Article Unavailable.', { status: 404 });
    } else {
      await env.DB.prepare('INSERT INTO articles (id,title,summary,body,body_format,category,publisher_name,published_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
        .bind(crypto.randomUUID(), title, summary, body, format, category, publishing ? session.display_name : null, publishing ? now : null, now).run();
    }
    return new Response(null, { status: 303, headers: { Location: '/cms', 'Cache-Control': 'no-store' } });
  }
  if (request.method !== 'GET') return new Response('Method not allowed.', { status: 405 });
  const id = url.searchParams.get('edit');
  const article = id ? await env.DB.prepare('SELECT * FROM articles WHERE id = ?').bind(id).first() : null;
  if (id && !article) return new Response('Article Unavailable.', { status: 404 });
  const { results } = await env.DB.prepare('SELECT id,title,published_at FROM articles ORDER BY updated_at DESC LIMIT 100').bind().all();
  return html(shell('Article Editor', `<main class="article-page editor"><p class="eyebrow">Guild Chronicle</p><h1>Article Editor</h1>
  <div class="editor-grid"><form method="post" action="/cms" enctype="multipart/form-data"><h2>${article ? 'Edit Article' : 'New Article'}</h2><input type="hidden" name="id" value="${escape(article?.id)}">
  <label>Title<input required name="title" maxlength="110" value="${escape(article?.title)}"></label>
  <label for="articleCategory">Category</label>
  <select id="articleCategory" name="category">${articleCategories.map(category =>
    `<option value="${escape(category)}"${category === (article?.category ?? 'Guild news') ? ' selected' : ''}>${escape(categoryLabel(category))}</option>`
  ).join('')}</select>
  <label for="articleSummary">Summary</label><textarea id="articleSummary" name="summary" maxlength="240" rows="2">${escape(article?.summary)}</textarea>
  <input type="hidden" name="body_format" value="${escape(article?.body_format ?? 'plain')}">
  <label for="articleBody" id="articleBodyLabel">Article</label>
  <div id="articleTools" class="editor-tools" role="group" aria-label="Article formatting" hidden>
    <button type="button" data-command="bold">Bold</button>
    <button type="button" data-command="italic">Italic</button>
    <button type="button" data-command="formatBlock" data-value="h2">Heading</button>
    <button type="button" data-command="formatBlock" data-value="p">Paragraph</button>
    <button type="button" data-command="insertUnorderedList">Bullet list</button>
    <button type="button" data-command="insertOrderedList">Numbered list</button>
    <button type="button" data-command="image">Add image</button>
  </div>
  <div id="articleContent" class="article-body editor-content" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="articleBodyLabel" hidden>${article ? articleMarkup(article.body, article.body_format, escape) : ''}</div>
  <p id="articleImageStatus" class="editor-note" role="status"></p>
  <textarea id="articleBody" required name="body" maxlength="16000" rows="13">${escape(article?.body)}</textarea>
  <p class="editor-note">Saving as a draft takes a published article offline.</p>
  <div class="actions"><button class="button gold" name="action" value="publish">Publish article</button><button class="button outline" name="action" value="draft">Save as draft</button>${article ? '<button type="button" class="button editor-delete" id="openArticleDelete">Delete article</button>' : ''}</div></form>
  ${article ? `<dialog id="articleDelete" class="editor-delete-dialog" aria-labelledby="articleDeleteTitle">
    <h2 id="articleDeleteTitle">Delete This Article?</h2>
    <p>“${escape(article.title)}” will be permanently removed.</p>
    <form method="post" action="/cms" class="actions">
      <input type="hidden" name="id" value="${escape(article.id)}">
      <button class="button outline" type="button" id="cancelArticleDelete" autofocus>Cancel</button>
      <button class="button editor-delete" name="action" value="delete">Delete article</button>
    </form>
  </dialog>` : ''}
  <aside><h2>Articles</h2><a class="text-link" href="/cms">+ New Article</a><ul>${results.map(row => '<li><a href="/cms?edit=' + escape(row.id) + '">' + escape(row.title) + '</a><small>' + (row.published_at ? 'Published' : 'Draft') + '</small></li>').join('') || '<li>No articles yet.</li>'}</ul></aside></div><script>(${startArticleEditor.toString()})(${showSolsticeDialog.toString()});</script></main>`, { session, editor: true }));
}
