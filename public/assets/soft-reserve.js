import { showSolsticeDialog } from './solstice-dialog.js?v=2';
import { guildIcon } from './icons.js';
import { normalizeSearch as normalize, raidBosses, matchesBoss, filterRaider, rosterTotals } from './soft-reserve-filters.js?v=2';

const publicRoot = document.querySelector('body > #sr');
if (publicRoot) mountReserves(publicRoot);

export function mountReserves(root, guild = null) {
const $ = id => root.querySelector('#'+id);
const signal = guild?.signal;
const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const actionPaths = {
  publish:'M12 16V3m-5 5 5-5 5 5 M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
  bookmark:'M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4z',
  trash:'M3 6h18 M9 6V3h6v3 M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14 M10 10v7 M14 10v7',
  save:'M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M7 3v6h8V3 M7 21v-7h10v7',
  lock:'M7 10V7a5 5 0 0 1 10 0v3 M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z M12 15v2',
  unlock:'M7 10V7a5 5 0 0 1 10 0 M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z M12 15v2',
};
function icon(name) {
  const shape = actionPaths[name] ? `<path d="${actionPaths[name]}"/>` :
    `<use href="/assets/tabler-icons.svg?v=theme-3#${name}"></use>`;
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape}</svg>`;
}
const path = guild ? '/soft-reserve/'+guild.id : location.pathname.replace(/\/$/, '');
const shared = location.origin + path;
const requestedCharacter = guild ? guild.slug : new URLSearchParams(location.search).get('character');
const historyOnly = !guild && new URLSearchParams(location.search).get('history') === '1';
const quality = ['Poor','Common','Uncommon','Rare','Epic','Legendary'];
let sheet, mine, draft, hardMode, locked, concealed, selected, byId, indexed, busy = false;

async function api(body) {
  if (guild) return guild.request(body);
  const res = await fetch('/api' + path + (requestedCharacter?'?character='+encodeURIComponent(requestedCharacter):''), body ? {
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
  catch { window.prompt(message.startsWith('Private') ? 'Private link — keep this safe' : 'Copy sheet link', value); }
}

const guildToday = () => new Date().toLocaleDateString('sv-SE',{timeZone:'America/New_York'});
// Format the chosen day without converting midnight to a viewer's local time.
const dateLabel = (day,dateStyle) => new Date(day).toLocaleDateString(undefined,{dateStyle,timeZone:'UTC'});
function raidDay(day, style) {
  return day ? `<time datetime="${escape(day)}">${escape(dateLabel(day,style))}</time>` : '<span class="undated">Date not set</span>';
}

function sheetList(raids, sheets) {
  return `<section class="panel" aria-labelledby="sr-sheets-heading">
    <div class="line"><h2 id="sr-sheets-heading">My sheets</h2><span id="sr-sheet-count" role="status"></span></div>
    <div class="filters sheet-filters">
      <label>Search sheets<input type="search" id="sr-sheet-query" aria-label="Search my sheets" placeholder="Search name, raid, date or status"></label>
      <label>Raid<select id="sr-sheet-raid" aria-label="Filter sheets by raid">
        <option value="">All raids</option>
        ${Object.entries(raids).map(([key,raid])=>`<option value="${escape(key)}">${escape(raid.name)}</option>`).join('')}
      </select></label>
      <label>Status<select id="sr-sheet-state" aria-label="Filter sheets by status">
        <option value="">All statuses</option><option value="draft">Draft</option><option value="open">Open</option><option value="locked">Locked</option>
      </select></label>
      <button type="button" id="sr-sheet-reset">${icon('refresh')}Reset</button>
    </div>
    ${sheets.map(s=>`<a class="sheet-row" href="/soft-reserve/${s.id}">
      <strong>${escape(s.title)}</strong><span>${escape(raids[s.instance].name)}</span>
      ${raidDay(s.raidDate,'medium')}
      <span class="sheet-state ${s.state}">${escape(s.state)}</span>${icon('chevron-right')}
    </a>`).join('')}
    <p class="empty" id="sr-sheet-empty" hidden>No matching sheets. Try another search or reset the filters.</p>
  </section>`;
}

function bindSheetFilters(sheets) {
  const query = $('sr-sheet-query'), raid = $('sr-sheet-raid'), state = $('sr-sheet-state'), reset = $('sr-sheet-reset');
  // Keep ISO dates together so 2026-12-02 cannot match 2026-12-22.
  const sheetSearch = text => normalize(text.replace(/(\d{4})-(\d{2})-(\d{2})/g,'$1/$2/$3'));
  const rows = Array.from(root.querySelectorAll('.sheet-row'), (node,i) => {
    const sheet = sheets[i];
    const date = sheet.raidDate ? [sheet.raidDate,dateLabel(sheet.raidDate,'full'),
      new Date(sheet.raidDate).toLocaleDateString(undefined,{timeZone:'UTC'})].join(' ') : '';
    const fields = Array.from(node.children,cell=>cell.textContent);
    return {node,sheet,search:sheetSearch([...fields,date].join(' '))};
  });
  function filter() {
    const terms = sheetSearch(query.value).trim().split(/\s+/);
    let count = 0;
    for (const {node,sheet,search} of rows) {
      node.hidden = (raid.value && sheet.instance !== raid.value) ||
        (state.value && sheet.state !== state.value) || !terms.every(term=>search.includes(term));
      if (!node.hidden) count++;
    }
    $('sr-sheet-count').textContent = count+' / '+rows.length;
    $('sr-sheet-empty').hidden = count !== 0;
    reset.disabled = !(query.value || raid.value || state.value);
  }
  query.oninput = raid.onchange = state.onchange = filter;
  reset.onclick = () => {
    query.value = raid.value = state.value = '';
    filter();
    query.focus();
  };
  filter();
}

function landing({raids,signedIn,sheets}) {
  root.classList.add('sr-landing');
  const cards = Object.entries(raids).map(([id,raid], i) => `
    <label class="raid-choice" style="background-image:linear-gradient(0deg,#0b0d16f5,#0b0d1670 55%,#0b0d160a),url('/assets/raid-${id}.webp')">
      <input type="radio" name="raid" value="${id}" ${i ? '' : 'checked'}><span class="raid-check">${icon('check')}</span>
      <span class="raid-caption"><strong>${escape(raid.name)}</strong><small>${icon('users')} ${raid.size} players</small></span>
    </label>`).join('');
  $('sr-view').innerHTML = `<header class="sr-heading"><div><small>World of Warcraft · Forever</small>
    <h1>Soft <strong>Reserves</strong></h1></div></header>
    <form id="sr-create" class="panel">
      <h2 id="sr-raid-label">Choose a raid</h2>
      <div class="raid-choices" role="radiogroup" aria-labelledby="sr-raid-label">${cards}</div>
      <h2 id="sr-settings-label">Sheet details</h2>
      <div class="create-fields" role="group" aria-labelledby="sr-settings-label">
        <label>Sheet name<input id="sr-title" maxlength="80" placeholder="Use raid name and date"></label>
        <label>Raid date<input type="date" id="sr-date" required value="${guildToday()}"></label>
        <label>Picks per player<select id="sr-limit">${[1,2,3,4,5].map(n=>'<option '+(n===2?'selected':'')+'>'+n+'</option>').join('')}</select></label>
      </div>
      <div class="line create-actions"><p>${signedIn ? 'Guild members can see the draft title and status. Share the sheet after publishing.' : 'No login required. Save your private organizer link. Guild members can see draft titles and status, not contents.'}</p>
        <button class="primary">Create draft ${icon('arrow-right')}</button></div>
    </form>
    ${sheets.length ? sheetList(raids,sheets) : ''}`;
  if (sheets.length) bindSheetFilters(sheets);
  const form = $('sr-create'), title = $('sr-title'), date = $('sr-date');
  let suggested = '';
  function syncTitle() {
    const useDefault = !title.value.trim() || title.value === suggested;
    const instance = new FormData(form).get('raid');
    suggested = date.value ? raids[instance].name+'-'+date.value : '';
    if (useDefault) title.value = suggested;
    return instance;
  }
  form.querySelector('.raid-choices').onchange = syncTitle;
  date.oninput = date.onchange = syncTitle;
  syncTitle();
  form.onsubmit = event => {
    event.preventDefault();
    const instance = syncTitle();
    run(async () => {
      const {id} = await api({action:'create', title:title.value === suggested ? undefined : title.value,
        instance, raidDate:date.value, limit:Number($('sr-limit').value)});
      location.assign('/soft-reserve/'+id);
    });
  };
}

const managerLabel = () => icon('shield') + (sheet.replaceManagerLink ? 'Replace' : 'Copy') + ' private link';

function managementActions() {
  return `<div class="sr-management">
    <div class="sr-management-actions">
      <button type="button" id="sr-manager" aria-describedby="sr-link-help">${managerLabel()}</button>
      <button type="button" id="sr-delete" aria-label="Delete sheet">${icon('trash')}Delete</button>
    </div>
    <p id="sr-link-help">Keep the organizer link private. Anyone with it can manage or delete this sheet.</p>
  </div>`;
}

function organizer() {
  if (!sheet.owner || draft || historyOnly) return '';
  return `<div class="panel controls"><div class="line"><strong>${icon('shield')} Organizer</strong>
    ${sheet.past ? '<span>Past raid · read-only reserves</span>' : `<button id="sr-lock" class="primary">${icon(locked?'unlock':'lock')}${locked ? 'Reopen reserves' : 'Lock reserves'}</button>`}</div>
    ${locked ? '' : '<button id="sr-edit-hard">'+icon('shield-check')+' Edit hard reserves</button>'}
    <details><summary>Import Gargul awards</summary>
      <p>Use /gl export and choose That’s My BIS or JSON. Select this raid’s date, then upload or paste the export. Awards stay private.</p>
      <input type="file" id="sr-file" aria-label="Gargul export" accept=".csv,.txt,.tsv,.json">
      <label>Gargul awards<textarea id="sr-export" rows="4" maxlength="100000" aria-label="Gargul awards" placeholder="dateTime,character,itemID,offspec,id"></textarea></label>
      <button id="sr-preview">Preview awards</button><div id="sr-preview-list"></div>
    </details>
    <details id="sr-awards-details"><summary>Received loot</summary>
      <p>Review imported awards for this raid.</p>
      <button type="button" id="sr-awards-refresh">${icon('refresh')} Refresh awards</button>
      <div id="sr-saved-awards"></div></details>${managementActions()}</div>`;
}

function sheetDate() {
  return `${icon('calendar-event')}${raidDay(sheet.raidDate,'full')}
    ${sheet.owner && !historyOnly ? `<button type="button" id="sr-edit-date">${sheet.raidDate?'Edit date':'Set date'}</button>` : ''}`;
}

function bindOrganizer() {
  if ($('sr-edit-date')) $('sr-date-line').onclick = event => {
    if (!event.target.closest('#sr-edit-date')) return;
    run(async () => {
      const values = await showSolsticeDialog({
        title:sheet.raidDate?'Change raid date':'Set raid date', confirmLabel:'Save date',
        fields:[{name:'raidDate',type:'date',label:'Raid date',value:sheet.raidDate || guildToday()}],
        validate:({raidDate})=>!raidDate && 'Choose a raid date.'
      });
      if (!values || values.raidDate === sheet.raidDate) return;
      const updated = await api({action:'reschedule',raidDate:values.raidDate,revision:sheet.revision});
      // Preserve unsaved picks, filters and the Gargul preview.
      sheet.raidDate = updated.raidDate;
      sheet.revision = updated.revision;
      sheet.title = updated.title;
      $('sr-sheet-title').textContent = sheet.title;
      $('sr-date-line').innerHTML = sheetDate();
      $('sr-edit-date').focus({preventScroll:true});
      notice('Raid date saved.');
    });
  };
  if ($('sr-manager')) $('sr-manager').onclick = () => run(async () => {
    if (sheet.replaceManagerLink && !await showSolsticeDialog({title:'Replace the organizer link?',
        message:'The old private link and its access on other devices will stop working. The public raid link will stay the same.',
        confirmLabel:'Replace link',danger:true})) return;
    const {secret} = await api({action:'manager-link',replace:sheet.replaceManagerLink});
    sheet.replaceManagerLink = false;
    $('sr-manager').innerHTML = managerLabel();
    await copy(shared+'#manage='+secret,'Private organizer link copied. Keep it safe and share only the raid link.');
  });
  if ($('sr-delete')) $('sr-delete').onclick = () => run(async () => {
    if (!await showSolsticeDialog({title:'Delete “'+sheet.title+'”?',danger:true,confirmLabel:'Delete sheet',
      message:'This disables all links to the sheet and removes it from My sheets. Imported Gargul awards are kept.'})) return;
    await api({action:'delete',revision:sheet.revision});
    if (guild) guild.back(); else location.assign('/soft-reserve');
  });
  if ($('sr-edit-hard')) $('sr-edit-hard').onclick = () => run(async () => {
    if (!await discardChanges()) return;
    const data = await api();
    if (data.state !== 'open') { renderSheet(data); return notice('This sheet is locked.',true); }
    renderSheet(data,true);
    $('sr-query').focus();
  });
  if ($('sr-lock')) $('sr-lock').onclick = () => run(async () => {
    const ok = await showSolsticeDialog({title:locked?'Reopen reserves?':'Lock reserves?',
      message:locked?'Raiders can add or change their picks again.':'Everyone can still view the sheet. No one can change reserves until you reopen them.',
      confirmLabel:locked?'Reopen reserves':'Lock reserves'});
    if (!ok) return;
    await api({action:locked?'reopen':'lock',revision:sheet.revision});
    await load();
  });
  if (!$('sr-export')) return;
  const loadAwards = () => run(async () => {
    const {awards,characters}=await api({action:'awards'});
    const target=$('sr-saved-awards');
    target.innerHTML=awards.map((award,i)=>`<div class="sr-award-row">
      <div><strong>${escape(byId.get(award.item_id)?.[1] || 'Item #'+award.item_id)}</strong><small>${escape(award.recipient)} · ${escape(award.awarded_at)}</small></div>
      <select ${characters.length?"":"hidden disabled"} data-award-index="${i}" aria-label="Guild character for ${escape(award.recipient)}">
      <option value="">Unlinked</option>
      ${characters.map(c=>`<option value="${escape(c.slug)}" ${award.character_slug===c.slug?'selected':''}>${escape(c.name)}</option>`).join('')}</select></div>`).join('')||'<p>No imported loot yet.</p>';
    for(const select of target.querySelectorAll('[data-award-index]')) select.onchange=()=>run(async()=>{
      const award=awards[Number(select.dataset.awardIndex)];
      try {await api({action:'link-award',awardKey:award.award_key,slug:select.value||null});award.character_slug=select.value||null;notice('Loot character saved.');}
      catch(e){select.value=award.character_slug||'';throw e;}
    });
  });
  $('sr-awards-refresh').onclick=loadAwards;
  $('sr-awards-details').ontoggle=()=>{if($('sr-awards-details').open)loadAwards();};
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
      '</div><button class="primary" id="sr-import">'+icon('save')+'Save '+awards.length+' awards</button>';
    $('sr-import').onclick = () => run(async () => {
      const {saved,skipped} = await api({action:'import',text});
      preview.textContent = saved+' saved · '+skipped+' already imported';
      csv.value = '';
      $('sr-file').value = '';
      $('sr-awards-details').open=true;
    });
  });
}

// Old free-text entries could include a realm. Keep the stored value for edits and removal.
const displayName = player => player.className ? player.name : player.name.split('-')[0];

function characterArt({className,spec}) {
  if (!className) return '';
  const artwork = guildIcon('class',className).outerHTML +
    (spec ? guildIcon('spec',spec,'',className).outerHTML : '');
  return `<span class="character-icons" role="img" aria-label="${escape([spec,className].filter(Boolean).join(' '))}">${artwork}</span>`;
}

function characterSummary(player) {
  const {level,spec,className} = player;
  return `${characterArt(player)}<span>${level ? 'Level '+level+' · ' : ''}${escape([spec,className].filter(Boolean).join(' '))}</span>`;
}

function identity(player) {
  return `${player.level ? `<span class="guild-character-level" aria-label="Level ${player.level}">${player.level}</span>` : ''}
    ${characterArt(player)}
    <span class="guild-character-name"><strong>${escape(displayName(player))}${player.mine?' · You':''}</strong>
      <small>${escape(player.role || [player.spec,player.className].filter(Boolean).join(' '))}</small></span>`;
}

async function loadRaiderDetails() {
  const roster = $('sr-roster');
  const rows = roster.querySelectorAll('.sr-identity');
  const pending = sheet.players.filter(p=>p.className && p.level === undefined);
  while (pending.length && roster.isConnected) {
    const group = pending.splice(0,6);
    const result = await api({action:'profiles',names:group.map(p=>p.name)}).catch(()=>null);
    if (!result || !roster.isConnected) return;
    for (const profile of result.characters) {
      const player = group.find(p=>p.name === profile.name);
      if (!player) continue;
      Object.assign(player,profile);
      rows[sheet.players.indexOf(player)].innerHTML = identity(player);
      if (player.mine && $('sr-match')) $('sr-match').innerHTML = characterSummary(player);
    }
    if ($('sr-query').value) drawLoot(true,true);
    if ($('sr-raider-query').value) drawRaiders(true);
  }
}

function characterField() {
  if (guild) return `<label>Your character<select id="sr-name" aria-label="Your linked character">
    ${guild.characters.map(c=>`<option value="${escape(c.name)}" ${c.slug===guild.slug?'selected':''}>${escape(c.name)}</option>`).join('')}
    </select></label>`;
  return `<div class="character-search">

    <div class="character-input">
      <label>Character name<input id="sr-name" type="search" maxlength="61" autocomplete="off" spellcheck="false" placeholder="First Last"
        aria-describedby="sr-match" value="${mine?escape(displayName(mine)):''}" ${mine?.className?'readonly':''}></label>
      ${mine?.className?'':`<button id="sr-lookup" type="button" aria-label="Search Armory">${icon('search')}Search</button>`}
    </div>
    <div id="sr-matches" hidden></div>
    <p id="sr-match" role="status">${mine?.className ? characterSummary(mine) :
      'Type for Solstice suggestions or search by full name.'}</p>
  </div>`;
}

function bindCharacterSearch() {
  if (guild) {
    const field = $('sr-name');
    if (field) field.onchange = async () => {
      const next = guild.characters.find(c=>c.name===field.value);
      field.value = guild.characters.find(c=>c.slug===guild.slug)?.name || '';
      if (!busy && next && await discardChanges()) guild.change(next.slug);
    };
    return;
  }
  const search = $('sr-lookup');
  if (!search) return;
  const field = $('sr-name'), matches = $('sr-matches'), status = $('sr-match');
  const hint = status.textContent;
  let timer, version = 0;
  function reset() {
    clearTimeout(timer);
    version++;
    matches.hidden = true;
    matches.replaceChildren();
    status.className = '';
    status.textContent = hint;
    search.disabled = false;
  }
  async function lookup() {
    reset();
    const request = version;
    search.disabled = true;
    status.textContent = 'Searching the Armory…';
    try {
      const {character} = await api({action:'lookup',name:field.value});
      if (request !== version || !field.isConnected) return;
      field.value = character.name;
      status.className = 'claimed';
      status.innerHTML = characterSummary(character)+icon('check');
    } catch (e) {
      if (request !== version) return;
      status.className = 'failure';
      status.textContent = e.message;
    } finally {
      if (request === version) search.disabled = false;
    }
  }
  field.oninput = () => {
    reset();
    const request = version, name = field.value.trim();
    if (name.length < 2) return;
    timer = setTimeout(async () => {
      if (!field.isConnected) return;
      const result = await api({action:'suggest',name}).catch(()=>null);
      if (request !== version || !field.isConnected || !result?.characters.length) return;
      matches.innerHTML = result.characters.map(c =>
        `<button type="button" data-name="${escape(c.name)}" data-wow-class="${escape(c.className)}">${identity(c)}</button>`).join('');
      matches.hidden = false;
      status.textContent = 'Choose a Solstice character or search by full name.';
    },250);
  };
  matches.onclick = event => {
    const button = event.target.closest('[data-name]');
    if (!button) return;
    field.value = button.dataset.name;
    field.focus();
    lookup();
  };
  field.onkeydown = event => {
    if (event.key === 'Enter') { event.preventDefault(); search.click(); }
    if (event.key === 'ArrowDown' && !matches.hidden) { event.preventDefault(); matches.firstElementChild.focus(); }
    if (event.key === 'Escape') reset();
  };
  search.onclick = lookup;
}

function playerPanel() {
  if (guild && !locked && !hardMode && !canReserve()) {
    return `<section class="panel editor-box"><h2>Your reserves</h2>${guild.characters.length ?
      characterField()+'<p>Use the original private edit link to link this reservation to your account.</p>' :
      '<p>Link a character under My characters to reserve items.</p>'}</section>`;
  }
  if (locked) return '';
  if (hardMode) return `<section class="panel editor-box">
    <div class="line"><h2>Hard reserves</h2><strong id="sr-hard-count"></strong></div>
    <p>Select <strong>${icon('shield')} HR</strong> beside a drop to set it aside. ${draft ? 'You can publish without any hard reserves.' : 'Items with player picks cannot be hard-reserved.'}</p>
    <div id="sr-picks"></div>
    ${draft ? `<div class="draft-actions">
      <button id="sr-draft">${icon('save')}Save draft</button>
      <button id="sr-save">${icon('publish')}Publish</button>
    </div>${managementActions()}` :
      `<button class="primary" id="sr-save">${icon('save')}Save hard reserves</button><button id="sr-cancel-hard">Cancel</button>`}
    </section>`;
  return `<section class="panel editor-box"><div class="line"><h2>Your reserves</h2><strong id="sr-count"></strong></div>
    ${characterField()}
    <div id="sr-picks"></div><button class="primary" id="sr-save">${icon('save')}${mine?'Update':'Save'} reserves</button>
     ${guild ? '<p>Changes are saved to your linked character.</p>' : mine ? (sheet.privateEditLink ? '<button id="sr-private">Copy private edit link</button><p>Keep this link for another device. Anyone with it can change your picks.</p>' : '<p>Sign in with the same account to edit this reservation on another device.</p>') :
      '<p>No login required. Save on this device, then copy your private edit link.</p>'}</section>`;
}

function removePlayer(player) {
  return run(async () => {
    if (!await showSolsticeDialog({title:'Remove '+displayName(player)+'?',message:'This releases the character and invalidates the private edit link.',confirmLabel:'Remove',danger:true})) return;
    await api({action:'remove',name:player.name,revision:player.revision});
    await load('Reservation removed.');
  });
}

async function discardChanges() {
  const saved = hardMode ? sheet.hard : mine?.picks || [];
  if (locked || (saved.length === selected.size && saved.every(id=>selected.has(id)) && (guild || hardMode || mine || !$('sr-name')?.value))) return true;
  return showSolsticeDialog({title:'Discard unsaved changes?',message:'Your saved picks will stay on the sheet.',confirmLabel:'Continue',danger:true});
}

function bossFilter(id, label) {
  return `<label>Boss<select id="${id}" aria-label="${escape(label)}"><option value="">All bosses</option>
    ${raidBosses(sheet.items).map(boss=>`<option value="${escape(boss)}">${escape(boss)}</option>`).join('')}</select></label>`;
}

function reservedItem(id) {
  const row = byId.get(id);
  if (!row) return `<span class="sr-unknown-pick" data-reserved-item="${escape(id)}">Item #${escape(id)}</span>`;
  const [,, ,slot,type,,q,texture] = row;
  return `<button type="button" class="sr-pick-chip guild-sr-item q${q}" data-item="${id}" data-reserved-item="${id}" aria-label="Item details for ${escape(row[1])}">
    <span class="sr-icon" aria-hidden="true"><span>${escape((type || slot).slice(0,3).toUpperCase())}</span>${iconImage(id,texture)}</span>
    <span class="sr-pick-label">${escape(row[1])}</span></button>`;
}

function drawRaiders(keepScroll = false) {
  if (hardMode) return;
  if (!keepScroll) hideTooltip();
  const roster = $('sr-roster');
  const query = $('sr-raider-query').value, boss = $('sr-raider-boss').value;
  const matches = [];
  for (const row of roster.querySelectorAll('[data-raider]')) {
    const player = sheet.players[Number(row.dataset.raider)];
    const match = filterRaider(player,displayName(player),byId,query,boss);
    row.hidden = !match.visible;
    matches.push(match);
    const matching = new Set(match.picks || []);
    for (const chip of row.querySelectorAll('[data-reserved-item]')) {
      const id = Number(chip.dataset.reservedItem);
      chip.hidden = !matching.has(id);
    }
  }
  const totals=rosterTotals(matches);
  const count=totals.raiders;
  const metric=(label,value)=>'<span>'+label+' <strong>'+value+'</strong></span>';
  $('sr-totals').innerHTML=metric('Raiders',count+' / '+sheet.players.length)+
    (concealed || totals.hidden ? '<span>Picks hidden</span>' :
      metric('Reserves',totals.reserves)+metric('Unique items',totals.items.length)+metric('Contested',totals.contested));
  const breakdown=$('sr-breakdown');
  breakdown.hidden=concealed || totals.hidden || !totals.items?.length;
  if (breakdown.hidden) breakdown.setAttribute('aria-expanded','false');
  $('sr-item-counts').hidden = breakdown.getAttribute('aria-expanded') !== 'true';
  $('sr-item-counts').innerHTML=breakdown.hidden ? '' : totals.items.map(([id,n])=>
    '<li><span>'+escape(byId.get(id)?.[1]??'Item #'+id)+'</span><strong>'+n+'</strong></li>').join('');
  $('sr-raider-results').textContent = count+' / '+sheet.players.length;
  $('sr-roster-empty').hidden = count>0;
  if (!keepScroll) roster.scrollTop=0;
}

function canReserve() {
  if (!guild || hardMode) return true;
  const chosen = guild.characters.find(c=>c.slug===guild.slug);
  return chosen && !sheet.players.some(p=>!p.mine && p.name.toLowerCase()===chosen.name.toLowerCase());
}

function renderSheet(data, editHard = false) {
  hideTooltip();
  sheet = data;
  mine = sheet.players.find(p=>p.mine);
  draft = sheet.state === 'draft';
  hardMode = draft || editHard;
  locked = sheet.state === 'locked' || Boolean(sheet.past) || historyOnly;
  concealed = sheet.blind && sheet.state !== 'locked' && !sheet.owner;
  selected = new Set(hardMode ? sheet.hard : mine?.picks || []);
  byId = new Map(sheet.items.map(row=>[row[0],row]));
  indexed = sheet.items.map(row => {
    const id = row[0], raiders = sheet.players.filter(p=>p.picks?.includes(id)), people = raiders.map(displayName);
    const hard = sheet.hard.includes(id);
    const tags = hard ? 'HR hard reserved' : people.length > 1 ? 'contested reserved' : people.length ? 'reserved' : 'available';
    return {row,hard,people,raiders,search:normalize([...row.slice(0,10),...Object.values(row[10]),quality[row[6]],sheet.raid,tags,...people,...raiders.map(p=>p.className)].join(' '))};
  });
  $('sr-view').innerHTML = `<header class="sr-heading sheet-heading">
    <div><small>${sheet.title.startsWith(sheet.raid) ? 'Soft Reserves' : escape(sheet.raid)} · <b class="guild-sr-badge ${sheet.state}">${sheet.state}</b></small>
    <h1 id="sr-sheet-title">${escape(sheet.title)}</h1>
    <div id="sr-date-line">${sheetDate()}</div>
    ${sheet.past || historyOnly ? '<p>View only</p>' : ''}
    ${sheet.blind && !locked ? '<p>Hidden until lock</p>' : ''}</div>
    <dl class="sheet-metrics">
      <div><dt>Raiders</dt><dd>${sheet.players.length}</dd></div>
      <div><dt>SR per player</dt><dd>${sheet.limit}</dd></div>
      <div><dt>Hard reserves</dt><dd>${sheet.hard.length}</dd></div>
    </dl>
    </header>
    ${draft ? '' : `<div class="share-bar">
      <label for="sr-url">Raid link</label>
      <input readonly id="sr-url" value="${escape(shared)}" spellcheck="false">
      <button id="sr-share">${icon('clipboard-list')} Copy raid link</button>
    </div>`}
    <div class="workspace"><aside>${playerPanel()}${hardMode ? '' : organizer()}</aside>
    <div class="sr-content"><section class="catalog panel guild-sr-panel"><div class="line"><h2>${hardMode ? 'Choose hard reserves' : 'Raid loot'}</h2><span id="sr-results"></span></div>
    <div class="filters loot-filters guild-sr-filters"><label>Search loot<input type="search" id="sr-query" aria-label="Search raid loot" placeholder="Find loot, stats or players"></label>
    <label>Loot<select id="sr-filter" aria-label="Filter raid loot"><option value="all">All items</option><option value="hard">Hard reserves</option>
      ${sheet.catalog==='atlasloot' ? '<option value="tokens">Tier tokens</option>' : ''}
      ${!draft && !concealed ? '<option value="taken">Reserved</option><option value="contested">Contested</option><option value="free">Unreserved</option>' : ''}</select></label>${bossFilter('sr-boss','Filter raid loot by boss')}</div>
    <div id="sr-list"></div>
    <p class="loot-source">${sheet.catalog==='atlasloot' ? 'AtlasLoot Forever Edition + WoWSims Forever' : 'Original ForeverMyBIS list · Saved reserves preserved'}</p></section>
    ${hardMode ? '' : `<section class="roster-panel panel guild-sr-panel"><div class="line"><h2>Raiders</h2><div class="roster-summary"><span id="sr-raider-results"></span><button id="sr-refresh" aria-label="Refresh sheet">${icon('refresh')}</button></div></div>
    <div class="filters roster-filters guild-sr-filters"><label>Search raiders<input type="search" id="sr-raider-query" aria-label="Search raiders or reserved items" placeholder="Search raider, item, class, spec or ID"></label>${bossFilter('sr-raider-boss','Filter raiders by boss')}</div>
    ${concealed ? '<p class="roster-hint">Hidden picks cannot match item or boss filters until the sheet is locked.</p>' : ''}
    <div id="sr-roster"></div>
    <div class="sr-totals-bar">
      <div id="sr-totals" role="status" aria-atomic="true"></div>
      <button type="button" id="sr-breakdown" hidden aria-expanded="false" aria-controls="sr-item-counts">Item counts</button>
      <ul id="sr-item-counts" hidden aria-label="Reserves by item"></ul>
    </div></section>`}</div></div>`;
  if (guild) {
    const back = document.createElement('button');
    back.type = 'button';
    back.textContent = '← Back to sheets';
    back.onclick = async () => { if (!busy && await discardChanges()) guild.back(); };
    ($('sr-url')?.parentElement || root.querySelector('.sheet-heading')).append(back);
  }
  if (!draft) {
    $('sr-url').onclick = event => event.target.select();
    $('sr-share').onclick = () => run(()=>copy(shared,'Raid link copied.'));
  }
  if (!hardMode) {
    $('sr-refresh').onclick = () => run(async () => {
      if (!await discardChanges()) return;
      await load('Sheet refreshed.');
    });
    $('sr-roster').innerHTML = sheet.players.map((p,i)=>`<div class="raider guild-sr-row" data-raider="${i}" data-wow-class="${escape(p.className)}">
      <div class="sr-identity">${identity(p)}</div>
      <div class="sr-reserved-items guild-sr-my-picks">${Array.isArray(p.picks) ? (p.picks.map(reservedItem).join('') || '<span>No picks</span>') : '<span>Picks hidden</span>'}</div>
      ${!locked && (sheet.owner || p.mine) ? '<button data-remove="'+i+'" aria-label="Remove '+escape(displayName(p))+'">'+icon('x')+'</button>' : ''}</div>`).join('') +
      '<p class="empty" id="sr-roster-empty">'+(sheet.players.length?'No raiders match these filters.':'No reservations yet.')+'</p>';
    for (const button of root.querySelectorAll('[data-remove]')) button.onclick = () => removePlayer(sheet.players[button.dataset.remove]);
    $('sr-breakdown').onclick = event => {
      const list = $('sr-item-counts');
      list.hidden = !list.hidden;
      event.currentTarget.setAttribute('aria-expanded', String(!list.hidden));
    };
    $('sr-raider-query').oninput = () => drawRaiders();
    $('sr-raider-boss').onchange = () => drawRaiders();
    drawRaiders();
    loadRaiderDetails();
  }
  bindOrganizer();
  bindCharacterSearch();
  if ($('sr-private')) $('sr-private').onclick = () => run(async () => {
    const {secret} = await api({action:'edit-link'});
    await copy(shared+'#edit='+secret, 'Private edit link copied. Keep it to yourself.');
  });
  if (draft) $('sr-draft').onclick = () => run(async () => {
    await api({action:'draft',items:[...selected],revision:sheet.revision});
    await load('Draft saved. Its contents stay private until you publish it.');
  });
  if (editHard) $('sr-cancel-hard').onclick = () => renderSheet(data);
  if (!locked && canReserve()) $('sr-save').onclick = () => run(async () => {
    const items = [...selected];
    if (editHard) {
      await api({action:'hard',items,revision:sheet.revision});
      await load('Hard reserves saved.');
    } else if (draft) {
      if (!await showSolsticeDialog({
        title:'Publish this sheet?',
        message:`You have ${items.length} hard reserve${items.length===1?'':'s'}. Anyone with the raid link will be able to make picks until the raid date passes.`,
        confirmLabel:'Publish'
      })) return;
      await api({action:'open',items,revision:sheet.revision});
      await load();
    } else {
      const field = $('sr-name'), save = $('sr-save');
      const label = save.innerHTML;
      field.disabled = true;
      save.textContent = mine?.className ? 'Saving…' : 'Checking the Armory…';
      try {
        await api({action:'save',name:field.value,items,revision:mine?.revision || 0});
      } finally {
        field.disabled = false;
        save.innerHTML = label;
      }
      await load('Reserves saved.');
    }
  });
  $('sr-query').oninput = () => drawLoot(true);
  $('sr-filter').onchange = () => drawLoot(true);
  $('sr-boss').onchange = () => drawLoot(true);
  drawPicks();
}


function drawPicks() {
  if (!locked && canReserve()) {
    if (hardMode) {
      $('sr-hard-count').textContent = selected.size+' selected';
    } else {
      $('sr-count').textContent = selected.size+' / '+sheet.limit;
      $('sr-save').disabled = !selected.size;
    }
    $('sr-picks').innerHTML = [...selected].map(id =>
      `<button data-pick="${id}" title="Remove selection">${escape(byId.get(id)?.[1])} ${icon('x')}</button>`).join('') ||
      '<p>'+(hardMode?'No hard reserves selected.':'Choose items from the loot list.')+'</p>';
  }
  drawLoot();
}

// Keep one tooltip outside the scrolling loot list. It uses catalog data only.
let activeItem = null, pinnedItem = null;
const titleCase = text => text.replace(/\b[a-z]/g, c=>c.toUpperCase());
const statLabels = {crit:'Critical Strike Rating',hit:'Hit Rating',haste:'Haste Rating',
  dodge:'Dodge Rating',parry:'Parry Rating',block:'Block Rating',defense:'Defense Rating',
  'spell pen':'Spell Penetration',mp5:'Mana per 5 sec',hp5:'Health per 5 sec'};

function itemTooltip(row) {
  const [id,name,boss,slot,type,level,q,,classes,stats,details] = row;
  const lines = [], bonuses = [];
  let speed, dps;
  for (const stat of stats.split(', ').filter(Boolean)) {
    const [amount,...words] = stat.split(' ');
    const key = words.join(' ');
    if (key === 'speed') { speed = amount; continue; }
    if (key === 'dps') { dps = amount; continue; }
    if (key === 'unique') { lines.unshift('Unique'); continue; }
    if (key === 'armor') { lines.unshift(amount+' Armor'); continue; }
    const label = statLabels[key] || titleCase(key.replace(/ res$/,' resistance'));
    const collection = ['stamina','agility','strength','intellect','spirit'].includes(key) ? lines : bonuses;
    collection.push((amount.startsWith('-')?'':'+')+amount+' '+label);
  }
  const detail = text => '<p>'+escape(text)+'</p>';
  return `<strong class="q${q}">${escape(name)}</strong>
    <p class="tip-gold">Item Level ${level} · ${quality[q]}</p>
    ${detail(details.binding)}
    <div class="tip-pair"><span>${escape(titleCase(slot))}</span><span>${type !== slot ? escape(titleCase(type)) : ''}</span></div>
    ${details.damage || speed ? `<div class="tip-pair"><span>${details.damage ? escape(details.damage)+' Damage' : ''}</span><span>${speed ? 'Speed '+escape(speed) : ''}</span></div>` : ''}
    ${dps ? detail('('+dps+' damage per second)') : ''}
    ${lines.map(detail).join('')}
    ${classes ? detail('Classes: '+titleCase(classes).split(' ').join(', ')) : ''}
    ${details.required ? detail('Requires Level '+details.required) : ''}
    ${details.skill ? detail('Requires '+details.skill) : ''}
    ${details.rewards ? '<p class="tip-gold">Exchange for</p>'+details.rewards.map(detail).join('') : ''}
    <div class="tip-bonuses">${bonuses.map(detail).join('')}${details.effects ? detail('Effect: '+details.effects) : ''}</div>
    ${details.set ? '<p class="tip-gold">'+escape(details.set)+'</p>' : ''}
    <div class="tip-source">${escape(sheet.raid)} · ${escape(boss)} · #${id}</div>`;
}

function hideTooltip() {
  if (!activeItem) return;
  activeItem.removeAttribute('aria-describedby');
  activeItem = pinnedItem = null;
  $('sr-tip').hidden = true;
}

function showTooltip(target) {
  if (target === activeItem) return;
  hideTooltip();
  const tip = $('sr-tip');
  const row = byId.get(Number(target.dataset.item));
  if (!row) return;
  activeItem = target;
  target.setAttribute('aria-describedby',tip.id);
  tip.innerHTML = itemTooltip(row);
  tip.hidden = false;
  const rect = target.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  const beside = rect.right + 12 + w <= innerWidth - 8;
  const x = beside ? rect.right + 12 : rect.left - w - 12;
  const y = beside || x >= 8 ? rect.top : rect.top >= h + 14 ? rect.top - h - 6 : rect.bottom + 6;
  tip.style.left = Math.max(8,Math.min(x,innerWidth-w-8))+'px';
  tip.style.top = Math.max(8,Math.min(y,innerHeight-h-8))+'px';
}

root.addEventListener('pointerover', event => {
  const item = event.target.closest('[data-item]');
  if (item && event.pointerType !== 'touch' && !pinnedItem) showTooltip(item);
});
root.addEventListener('pointerout', event => {
  if (!pinnedItem && activeItem?.contains(event.target) && !activeItem.contains(event.relatedTarget)) hideTooltip();
});
root.addEventListener('focusin', event => {
  const item = event.target.closest('[data-item]');
  if (item) showTooltip(item);
});
root.addEventListener('focusout', event => {
  if (activeItem === event.target) hideTooltip();
});
root.addEventListener('click', event => {
  const item = event.target.closest('button[data-item]');
  if (!item) return;
  if (pinnedItem === item) return hideTooltip();
  showTooltip(item);
  pinnedItem = item;
});
document.addEventListener('pointerdown', event => {
  if (activeItem && !activeItem.contains(event.target)) hideTooltip();
}, {signal});
document.addEventListener('keydown', event => { if (event.key === 'Escape') hideTooltip(); }, {signal});
document.addEventListener('scroll', hideTooltip, {capture:true,signal});
window.addEventListener('resize', hideTooltip, {signal});

// Try alternate CDN sizes before a local slot badge. Never display a broken image.
const iconSizes = ['large','medium','small'];
const iconState = new Map();
function iconImage(id, texture) {
  const size = iconSizes[iconState.get(id) || 0];
  if (!size) return '';
  return `<img loading="lazy" alt="" width="40" height="40" referrerpolicy="no-referrer"
    src="https://wow.zamimg.com/images/wow/icons/${size}/${encodeURIComponent(texture)}.jpg">`;
}
root.addEventListener('error', event => {
  const img = event.target;
  if (!img.matches?.('.sr-icon img') || !img.isConnected) return;
  const button = img.closest('[data-item]');
  const id = Number(button.dataset.item);
  iconState.set(id,(iconState.get(id) || 0)+1);
  img.outerHTML = iconImage(id,byId.get(id)[7]);
},true);

function drawLoot(filterOnly = false, keepScroll = false) {
  if (!keepScroll) hideTooltip();
  const query = normalize($('sr-query').value).split(/\s+/);
  const filter = $('sr-filter').value, boss = $('sr-boss').value;
  const hits = indexed.filter(({row,search,people,hard,raiders}) => {
    const hr = hardMode ? selected.has(row[0]) : hard;
    return matchesBoss(row,boss) && (filter==='all' || (filter==='tokens' && row[10].rewards) || (filter==='hard' && hr) || (filter==='taken' && people.length) ||
      (filter==='contested' && people.length>1) || (filter==='free' && !people.length && !hr)) &&
      query.every(term=>search.includes(term) || raiders.some(p=>normalize([p.spec,p.role].join(' ')).includes(term)));
  });
  $('sr-results').textContent = hits.length+' / '+sheet.items.length;
  if (filterOnly) {
    // Keep the loaded icon nodes while typing instead of re-parsing the entire table.
    const matching = new Set(hits.map(entry=>entry.row[0]));
    for (const node of $('sr-list').querySelectorAll('[data-drop]')) node.hidden = !matching.has(Number(node.dataset.drop));
    $('sr-empty').hidden = hits.length > 0;
    if (!keepScroll) $('sr-list').scrollTop = 0;
    return;
  }
  const matching = new Set(hits.map(entry=>entry.row[0]));
  $('sr-list').innerHTML = indexed.map(({row,people,hard}) => {
    const [id,name,boss,slot,type,level,q,image,classes] = row;
    const picked = selected.has(id);
    const info = [titleCase(slot),type!==slot && titleCase(type),titleCase(classes),level && 'iLvl '+level,'#'+id].filter(Boolean).join(' · ');
    const badge = hardMode ?
      (people.length ? '<span class="claimed">Has SR</span>' :
        `<button data-pick="${id}" aria-pressed="${picked}" aria-label="${picked?'Remove hard reserve for ':'Hard reserve '}${escape(name)}">${icon(picked?'check':'shield')}HR</button>`)
      : hard || locked || !canReserve() ? '' :
      `<button data-pick="${id}" aria-pressed="${picked}" aria-label="${picked?'Remove ':'Reserve '}${escape(name)}"
        ${!picked && selected.size>=sheet.limit ? 'disabled' : ''}>${icon(picked?'check':'bookmark')}SR</button>`;
    const status = (hardMode ? picked : hard) ? '<span class="guild-sr-badge locked">HR</span>' :
      people.length ? '<span class="claimed">'+(people.length>1?'Contested · ':'')+escape(people.join(', '))+'</span>' :
      concealed ? 'Picks hidden' : 'Available';
    return `<article class="drop guild-sr-row" data-drop="${id}" ${matching.has(id)?'':'hidden'}>
      <div class="sr-drop-info"><div class="guild-sr-item q${q}">
        <button type="button" class="sr-icon q${q}" data-item="${id}" aria-label="Item details for ${escape(name)}">
          <span aria-hidden="true">${escape((type || slot).slice(0,3).toUpperCase())}</span>${iconImage(id,image)}
        </button>
        <a class="q${q}" data-item="${id}" target="_blank" rel="noreferrer" href="https://www.wowhead.com/forever/item=${id}">${escape(name)}</a>
      </div><small>${escape(boss)} · ${escape(info)}</small></div>
      <small class="sr-drop-status">${status}</small>
      <div class="guild-sr-actions">${badge}</div></article>`;
  }).join('') + '<p class="empty" id="sr-empty">No matching drops. Try another search or filter.</p>';
  $('sr-empty').hidden = hits.length > 0;
}
root.addEventListener('click', event => {
  const button = event.target.closest('[data-pick]');
  if (!button || locked || busy || !canReserve()) return;
  const id = Number(button.dataset.pick);
  if (selected.has(id)) selected.delete(id);
  else if (hardMode || selected.size < sheet.limit) selected.add(id);
  drawPicks();
  $('sr-list').querySelector('[data-pick="'+id+'"]')?.focus({preventScroll:true});
});

async function load(message = '') {
  const data = await api();
  if (signal?.aborted) return;
  if (path === '/soft-reserve') landing(data);
  else renderSheet(data);
  notice(message);
}

root.innerHTML = '<div id="sr-status" role="status" hidden></div><div id="sr-view"></div><div id="sr-tip" role="tooltip" hidden></div>';
return run(async () => {
  const edit = !guild && location.hash.match(/^#(edit|manage)=([a-f0-9]{64})$/);
  if (edit) {
    history.replaceState(null,'',path);
    try { await api({action:edit[1]==='manage'?'manage':'resume',secret:edit[2]}); }
    catch (e) { await load(); throw e; }
  }
  await load();
});

}
