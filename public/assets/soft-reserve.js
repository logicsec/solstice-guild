import { showSolsticeDialog } from './solstice-dialog.js?v=1';

const $ = id => document.getElementById(id);
const root = $('sr');
const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = name => `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/assets/tabler-icons.svg?v=theme-3#${name}"></use></svg>`;
const path = location.pathname.replace(/\/$/, '');
const shared = location.origin + path;
const quality = ['Poor','Common','Uncommon','Rare','Epic','Legendary'];
let sheet, mine, draft, locked, concealed, selected, byId, indexed, busy = false;

async function api(body) {
  const res = await fetch('/api' + path, body ? {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  } : {});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(data.error || 'Could not load the sheet. Please try again.');
  return data;
}

function notice(text, failed = false) {
  const status = $('sr-status');
  status.className = failed ? 'failure' : '';
  status.textContent = text;
  status.hidden = !text;
}

async function run(fn) {
  if (busy) return;
  busy = true;
  root.setAttribute('aria-busy','true');
  try { await fn(); }
  catch (e) { notice(e.message,true); }
  finally { busy = false; root.removeAttribute('aria-busy'); }
}
async function copy(value, message) {
  try { await navigator.clipboard.writeText(value); notice(message); }
  catch { window.prompt(message.startsWith('Private') ? 'Private edit link — keep this safe' : 'Copy sheet link', value); }
}

function landing({raids,signedIn,sheets}) {
  const cards = Object.entries(raids).map(([id,raid], i) => `
    <label class="raid-choice" style="background-image:linear-gradient(0deg,#111219fa,transparent 100%),url('/assets/raid-${id}.webp')">
      ${signedIn ? `<input type="radio" name="raid" value="${id}" ${i ? '' : 'checked'}>` : ''}
      <span><strong>${escape(raid.name)}</strong><small>${raid.size} players</small></span>
    </label>`).join('');
  $('sr-view').innerHTML = `<div class="sr-heading"><div><small>World of Warcraft · Forever</small>
    <h1>Soft Reserves</h1><p>Joining a raid? Open the organizer’s link and enter your character name. No login required.</p></div></div>
    <form class="line panel" id="sr-join">
      <label>Raid link<input type="text" id="sr-invite" placeholder="Paste a Solstice sheet link" required></label>
      <button>Open raid ${icon('arrow-right')}</button>
    </form>
    <form id="sr-create" class="panel">
      <h2>Organize a raid</h2>
      <div class="raid-choices">${cards}</div>
      ${signedIn ? `<div class="create-fields"><label>Sheet name<input id="sr-title" required maxlength="80" placeholder="Friday guild run"></label>
      <label>Picks per player<select id="sr-limit">${[1,2,3,4,5].map(n=>'<option '+(n===2?'selected':'')+'>'+n+'</option>').join('')}</select></label>
      <label class="check"><input type="checkbox" id="sr-blind"> Hide picks until lock</label></div>` : ''}
      <div class="line"><p>Set hard reserves in your private draft before sharing.</p>
      ${signedIn ? '<button class="primary">Create draft '+icon('arrow-right')+'</button>' :
        '<a class="primary" id="sr-login" href="/auth/discord?next=%2Fsoft-reserve">'+icon('brand-discord')+' Sign in to organize</a>'}</div>
    </form>
    ${sheets.length ? '<section class="panel"><h2>My sheets</h2>'+sheets.map(s=>`<a class="line sheet-row" href="/soft-reserve/${s.id}"><strong>${escape(s.title)}</strong><span>${escape(raids[s.instance].name)} · ${new Date(s.created).toLocaleDateString()} · ${s.state}</span>${icon('chevron-right')}</a>`).join('')+'</section>' : ''}`;
  $('sr-join').onsubmit = event => {
    event.preventDefault();
    let url;
    try { url = new URL($('sr-invite').value.trim(), location.origin); } catch {}
    if (url?.origin !== location.origin || !/^\/soft-reserve\/[a-f0-9]{32}\/?$/.test(url.pathname))
      return notice('Paste the full Solstice raid link from your organizer.', true);
    location.assign(url.pathname + url.hash);
  };
  $('sr-create').onsubmit = event => {
    event.preventDefault();
    if (signedIn) run(async () => {
      const {id} = await api({action:'create', title:$('sr-title').value, instance:new FormData(event.target).get('raid'),
        limit:Number($('sr-limit').value), blind:$('sr-blind').checked});
      location.assign('/soft-reserve/'+id);
    });
  };
}

function organizer() {
  if (!sheet.owner || draft) return '';
  return `<div class="panel controls"><div class="line"><strong>${icon('shield')} Organizer</strong>
    <button id="sr-lock" class="primary">${locked ? 'Reopen sheet' : 'Publish & lock'}</button></div>
    <details><summary>Import Gargul awards</summary>
      <p>Use /gl export and choose That’s My BIS or JSON. Select this raid’s date, then upload or paste the export. Awards stay private.</p>
      <input type="file" id="sr-file" aria-label="Gargul export" accept=".csv,.txt,.tsv,.json">
      <textarea id="sr-export" rows="4" maxlength="100000" aria-label="Gargul awards" placeholder="dateTime,character,itemID,offspec,id"></textarea>
      <button id="sr-preview">Preview awards</button><div id="sr-preview-list"></div>
    </details></div>`;
}

function bindOrganizer() {
  if (!$('sr-lock')) return;
  $('sr-lock').onclick = () => run(async () => {
    const ok = await showSolsticeDialog({title:locked?'Reopen this sheet?':'Publish and lock?',
      message:locked?'Raiders can change picks again. Previously revealed picks may already be known.':'Everyone with the link will see all picks. Changes will be blocked.',
      confirmLabel:locked?'Reopen':'Publish & lock'});
    if (!ok) return;
    await api({action:locked?'reopen':'lock',revision:sheet.revision});
    await load();
  });
  const csv = $('sr-export'), preview = $('sr-preview-list');
  csv.oninput = () => preview.replaceChildren();
  $('sr-file').onchange = event => run(async () => {
    const file = event.target.files[0];
    preview.replaceChildren();
    csv.value = '';
    if (!file) return;
    if (file.size > 100000) throw Error('Choose an export up to 100 KB.');
    csv.value = await file.text();
  });
  $('sr-preview').onclick = () => run(async () => {
    const text = csv.value;
    preview.replaceChildren();
    const {awards} = await api({action:'preview',text});
    if (text !== csv.value) return;
    preview.innerHTML = '<div class="preview">'+awards.map(({item,who,date}) =>
      `<p>${escape(byId.get(item)?.[1] || 'Other drop #'+item)} → ${escape(who)} · ${escape(date)}</p>`).join('')+
      '</div><button class="primary" id="sr-import">Save '+awards.length+' awards</button>';
    $('sr-import').onclick = () => run(async () => {
      const {saved,skipped} = await api({action:'import',text});
      preview.textContent = saved+' saved · '+skipped+' already imported';
      csv.value = '';
      $('sr-file').value = '';
    });
  });
}

function playerPanel() {
  if (locked) return '';
  if (draft) return `<section class="panel editor-box"><h2>Hard reserves</h2>
    <p>Choose items for the guild. They’ll be unavailable to raiders once the sheet opens. You can also leave this list empty.</p>
    <div id="sr-picks"></div><button id="sr-draft">Save draft</button><button class="primary" id="sr-save">Open sheet</button></section>`;
  return `<section class="panel editor-box"><div class="line"><h2>Your reserves</h2><strong id="sr-count"></strong></div>
    <label>Character name<input id="sr-name" maxlength="61" autocomplete="off" placeholder="First Last or Name-Realm" value="${escape(mine?.name)}" ${mine?'readonly':''}></label>
    <div id="sr-picks"></div><button class="primary" id="sr-save">${mine?'Update':'Save'} reserves</button>
    ${mine ? '<button id="sr-private">Copy private edit link</button><p>Keep this link for another device. Anyone with it can change your picks.</p>' :
      '<p>No login required. Save on this device, then copy your private edit link.</p>'}</section>`;
}

function removePlayer(player) {
  return run(async () => {
    if (!await showSolsticeDialog({title:'Remove '+player.name+'?',message:'This releases the character and invalidates the private edit link.',confirmLabel:'Remove',danger:true})) return;
    await api({action:'remove',name:player.name,revision:player.revision});
    await load('Reservation removed.');
  });
}

function renderSheet(data) {
  sheet = data;
  mine = sheet.players.find(p=>p.mine);
  draft = sheet.state === 'draft';
  locked = sheet.state === 'locked';
  concealed = sheet.blind && !locked && !sheet.owner;
  selected = new Set(draft ? sheet.hard : mine?.picks || []);
  byId = new Map(sheet.items.map(row=>[row[0],row]));
  indexed = sheet.items.map(row => {
    const id = row[0], people = sheet.players.filter(p=>p.picks?.includes(id)).map(p=>p.name);
    const hard = sheet.hard.includes(id);
    const tags = hard ? 'HR hard reserved' : people.length > 1 ? 'contested reserved' : people.length ? 'reserved' : 'available';
    return {row,hard,people,search:normalize([...row,quality[row[6]],sheet.raid,tags,...people].join(' '))};
  });
  $('sr-view').innerHTML = `<header class="sr-heading" style="background-image:linear-gradient(90deg,#1e1f27 30%,#1e1f2755),url('/assets/raid-${sheet.instance}.webp')">
    <div><small>${escape(sheet.raid)} · <b class="${sheet.state}">${sheet.state}</b></small>
    <h1>${escape(sheet.title)}</h1><p>${sheet.limit} SR per player · ${sheet.players.length} raiders · ${sheet.hard.length} HR${sheet.blind && !locked ? ' · Hidden until lock' : ''}</p></div>
    ${draft ? '' : '<button id="sr-share">'+icon('clipboard-list')+' Copy raid link</button>'}</header>
    <div class="workspace"><aside>${organizer()}${playerPanel()}
    ${draft ? '' : '<section class="panel"><div class="line"><h2>Raiders</h2><button id="sr-refresh" aria-label="Refresh sheet">'+icon('refresh')+'</button></div><div id="sr-roster"></div></section>'}</aside>
    <section class="catalog panel"><div class="line"><h2>Raid loot</h2><span id="sr-results"></span></div>
    <div class="filters"><label>${icon('search')}<input type="search" id="sr-query" aria-label="Search raid loot" placeholder="Search item, boss, stat, class, player or ID"></label>
    <select id="sr-filter" aria-label="Filter raid loot"><option value="all">All items</option><option value="hard">Hard reserves</option>
      ${!draft && !concealed ? '<option value="taken">Reserved</option><option value="contested">Contested</option><option value="free">Unreserved</option>' : ''}</select></div>
    <div id="sr-list"></div></section></div>`;
  if (!draft) {
    $('sr-refresh').onclick = () => run(async () => {
      const saved = mine?.picks || [];
      if (!locked && (saved.length !== selected.size || saved.some(id=>!selected.has(id)) || (!mine && $('sr-name').value)) &&
          !await showSolsticeDialog({title:'Discard unsaved changes?',message:'Refreshing will reload the saved picks.',confirmLabel:'Refresh',danger:true})) return;
      await load('Sheet refreshed.');
    });
    $('sr-share').onclick = () => run(()=>copy(shared,'Raid link copied. Anyone with this link can view the sheet.'));
    $('sr-roster').innerHTML = sheet.players.map((p,i)=>`<div class="raider"><div><strong>${escape(p.name)}${p.mine?' · You':''}</strong>
      <p>${p.picks ? p.picks.map(id=>escape(byId.get(id)?.[1] || id)).join(' · ') : 'Picks hidden'}</p></div>
      ${!locked && (sheet.owner || p.mine) ? '<button data-remove="'+i+'" aria-label="Remove '+escape(p.name)+'">'+icon('x')+'</button>' : ''}</div>`).join('') || '<p>No reservations yet.</p>';
    for (const button of root.querySelectorAll('[data-remove]')) button.onclick = () => removePlayer(sheet.players[button.dataset.remove]);
  }
  bindOrganizer();
  if ($('sr-private')) $('sr-private').onclick = () => run(async () => {
    const {secret} = await api({action:'edit-link'});
    await copy(shared+'#edit='+secret, 'Private edit link copied. Keep it to yourself.');
  });
  if (draft) $('sr-draft').onclick = () => run(async () => {
    await api({action:'draft',items:[...selected],revision:sheet.revision});
    await load('Draft saved. Only you can see it until you open the sheet.');
  });
  if (!locked) $('sr-save').onclick = () => run(async () => {
    const items = [...selected];
    if (draft) {
      if (!await showSolsticeDialog({title:'Open reservations?',message:items.length+' hard reserves. You cannot change them once the sheet opens.',confirmLabel:'Open sheet'})) return;
      await api({action:'open',items,revision:sheet.revision});
      await load('Sheet open. Copy the raid link to invite players.');
    } else {
      await api({action:'save',name:$('sr-name').value,items,revision:mine?.revision || 0});
      await load('Reserves saved. Copy your private edit link to edit on another device.');
    }
  });
  $('sr-query').oninput = () => drawLoot(true);
  $('sr-filter').onchange = () => drawLoot(true);
  drawPicks();
}

function normalize(value) {
  return value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/['’]/g,'').replace(/[-_,]/g,' ');
}

function drawPicks() {
  if (!locked) {
    if (!draft) {
      $('sr-count').textContent = selected.size+' / '+sheet.limit;
      $('sr-save').disabled = !selected.size;
    }
    $('sr-picks').innerHTML = [...selected].map(id =>
      `<button data-pick="${id}" title="Remove selection">${escape(byId.get(id)?.[1])} ${icon('x')}</button>`).join('') ||
      '<p>'+(draft?'No hard reserves selected.':'Choose items from the loot list.')+'</p>';
  }
  drawLoot();
}

function drawLoot(filterOnly = false) {
  const query = normalize($('sr-query').value).split(/\s+/);
  const filter = $('sr-filter').value;
  const hits = indexed.filter(({row,search,people,hard}) => {
    const hr = draft ? selected.has(row[0]) : hard;
    return (filter==='all' || (filter==='hard' && hr) || (filter==='taken' && people.length) ||
      (filter==='contested' && people.length>1) || (filter==='free' && !people.length && !hr)) &&
      query.every(term=>search.includes(term));
  });
  $('sr-results').textContent = hits.length+' / '+sheet.items.length;
  if (filterOnly) {
    // Keep the loaded icon nodes while typing instead of re-parsing the entire table.
    const matching = new Set(hits.map(entry=>entry.row[0]));
    for (const node of $('sr-list').querySelectorAll('[data-drop]')) node.hidden = !matching.has(Number(node.dataset.drop));
    $('sr-empty').hidden = hits.length > 0;
    $('sr-list').scrollTop = 0;
    return;
  }
  const matching = new Set(hits.map(entry=>entry.row[0]));
  $('sr-list').innerHTML = indexed.map(({row,people,hard}) => {
    const [id,name,boss,slot,type,level,q,image,classes,stats] = row;
    const picked = selected.has(id);
    const info = [slot,type,classes,level && 'iLvl '+level,'#'+id].filter(Boolean).join(' · ');
    const badge = hard ? '<strong class="hr">HR</strong>' : locked ? '' :
      `<button data-pick="${id}" aria-pressed="${picked}" aria-label="${picked?'Remove ':draft?'Hard reserve ':'Reserve '}${escape(name)}"
        ${!draft && !picked && selected.size>=sheet.limit ? 'disabled' : ''}>${picked?icon('check'):icon('plus')}${draft?'HR':'SR'}</button>`;
    return `<article class="drop" data-drop="${id}" ${matching.has(id)?'':'hidden'}><img loading="lazy" alt="" width="40" height="40" referrerpolicy="no-referrer" src="https://wow.zamimg.com/images/wow/icons/medium/${encodeURIComponent(image)}.jpg">
      <div><a class="q${q}" target="_blank" rel="noreferrer" href="https://www.wowhead.com/forever/item=${id}">${escape(name)}</a>
      <p>${escape(boss)} · ${escape(info)}</p>
      ${stats?'<small>'+escape(stats)+'</small>':''}
      ${people.length ? '<p class="claimed">'+(people.length>1?'Contested · ':'')+escape(people.join(', '))+'</p>' : ''}</div>${badge}</article>`;
  }).join('') + '<p class="empty" id="sr-empty">No matching drops. Try another search or filter.</p>';
  $('sr-empty').hidden = hits.length > 0;
}
root.addEventListener('click', event => {
  const button = event.target.closest('[data-pick]');
  if (!button || locked || busy) return;
  const id = Number(button.dataset.pick);
  if (selected.has(id)) selected.delete(id);
  else if (draft || selected.size < sheet.limit) selected.add(id);
  drawPicks();
  $('sr-list').querySelector('[data-pick="'+id+'"]')?.focus({preventScroll:true});
});

async function load(message = '') {
  const data = await api();
  if (path === '/soft-reserve') landing(data);
  else renderSheet(data);
  notice(message);
}

root.innerHTML = '<div id="sr-status" role="status" hidden></div><div id="sr-view"></div>';
run(async () => {
  const edit = location.hash.match(/^#edit=([a-f0-9]{64})$/);
  if (edit) {
    history.replaceState(null,'',path);
    try { await api({action:'resume',secret:edit[1]}); }
    catch (e) { await load(); throw e; }
  }
  await load();
});
