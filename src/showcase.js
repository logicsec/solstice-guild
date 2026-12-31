// December Chronicle snapshot. Keep the totals and chart derived from the same raids.
const raids = [
  ['Hyjal Summit','hyjal',12,13,'a528fbd6-8560-5f99-b793-08b367cab2d9','One boss remains. We reached ten kills on both December 22 and 23.'],
  ['Barrow Deeps','barrow',7,9,'1fc87d90-a8fd-52e4-96b5-2cd5d4dfcaa4','Three Sundays took us from five kills in a single run to seven.'],
  ['Onyxia’s Lair','onyxia',1,1,'ffb35e74-fc30-501c-8552-2be7975cd717','We brought down Onyxia in our opening week and repeated the kill in each of the next two weeks.']
];

export async function showcase(db,recruitment) {
  const snapshot = await db.prepare("SELECT payload FROM guild_roster_snapshots WHERE guild_slug='solstice'").bind().first();
  let count;
  try { count = JSON.parse(snapshot?.payload || '{}').characters?.length; } catch { /* Wait for next roster sync. */ }
  const published = await db.prepare('SELECT id FROM articles WHERE published_at IS NOT NULL AND id IN (?,?,?)').bind(...raids.map(r=>r[4])).all();
  const total = raids.reduce((n,r)=>n+r[3],0);
  const kills = raids.reduce((n,r)=>n+r[2],0);
  const numbers = (n,max)=>`<span class="numbers">${n}<small> / ${max}</small></span>`;
  return `<div id="collection">
  <section id="milestones" aria-labelledby="progress-heading"><div class="status-heading"><div><small>Boss kills</small><h2 id="progress-heading">Raid Progression</h2></div>
    <div id="tabs" role="group" aria-label="Select raid">${raids.map(([name,,n,max],i)=>
      `<button aria-pressed="${i===0}" aria-controls="progress-${i}">${name}${numbers(n,max)}</button>`).join('')}</div></div>
    <div id="stage"><div id="artwork" aria-live="polite">${raids.map(([name,art,n,max,id,summary],i)=>
      `<article class="raid" id="progress-${i}" ${i?'hidden':''}><img src="/assets/chronicle-${art}.jpg" alt="">
      <div class="details"><div class="state">December 2026 · ${n===max?'✓ Cleared':'In progress'}</div>
      <div class="headline"><h3>${name}</h3>${numbers(n,max)}</div>
      <div class="meter" aria-hidden="true">${'<i class="lit"></i>'.repeat(n)}${'<i></i>'.repeat(max-n)}</div>
      <p>${summary}</p>${published.results.some(row=>row.id===id)?`<a href="/chronicle/${id}">Read recap ↗</a>`:''}</div></article>`).join('')}</div></div>
  </section>
  <section id="guild-summary" aria-labelledby="status-heading">
    <div class="status-heading"><div><small>Forever At A Glance</small><h2 id="status-heading">Guild Status</h2></div></div>
    <div class="duo">${recruitment}<section class="facts"><div class="status-title"><h3>Guild at a Glance</h3><span>December 2026</span></div>
    <div class="numbers-wrap"><div class="wheel"><svg viewBox="0 0 160 160" aria-hidden="true">
      ${Array.from({length:total},(_,i)=>`<circle cx="80" cy="80" r="70" fill="none" pathLength="${total*10}" stroke="${i<kills?'var(--accent)':'var(--line)'}" stroke-width="8" stroke-dasharray="8.7 ${total*10-8.7}" transform="rotate(${i*360/total-90} 80 80)"/>`).join('')}
    </svg><strong>${Math.round(kills/total*100)}%</strong><small>Complete</small></div>
    <dl><div><dt>Bosses defeated</dt><dd>${kills} <span>/ ${total}</span></dd></div>
    <div><dt>Raids tracked</dt><dd>${raids.length}</dd></div>
    ${Number.isSafeInteger(count)?`<div><dt>Characters</dt><dd>${count}</dd></div>`:''}</dl></div>
  <a class="progress-link" href="#milestones">Explore raid progress ↑</a>
  </section></div></section></div>`;
}
