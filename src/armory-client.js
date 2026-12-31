import { tablerIcon, guildIcon } from '../public/assets/icons.js';
export function attachCharacterTooltip(trigger, anchor, tooltip, fallback, showOnClick = false) {
  trigger.setAttribute('aria-describedby',tooltip.id);
  if (typeof tooltip.showPopover !== 'function') {
    trigger.title = fallback.filter(Boolean).join(' · ');
    tooltip.hidden = true;
    return;
  }
  function show() {
    if (!tooltip.matches(':popover-open')) tooltip.showPopover();
    const rect = anchor.getBoundingClientRect();
    const leftEdge = rect.right+tooltip.offsetWidth+10 <= innerWidth ? rect.right+8 : rect.left-tooltip.offsetWidth-8;
    tooltip.style.left = Math.max(8,Math.min(leftEdge,innerWidth-tooltip.offsetWidth-8))+'px';
    tooltip.style.top = Math.max(8,Math.min(rect.top,innerHeight-tooltip.offsetHeight-8))+'px';
  }
  function hide() { tooltip.hidePopover(); }
  trigger.addEventListener('mouseenter',show);
  trigger.addEventListener('focus',show);
  if (showOnClick) trigger.addEventListener('click',show);
  trigger.addEventListener('mouseleave',hide);
  trigger.addEventListener('blur',hide);
  trigger.addEventListener('keydown',event=>{
    if (event.key === 'Escape' && tooltip.matches(':popover-open')) {
      event.preventDefault();
      hide();
    }
  });
}

export function professionIcon(name, watermarkTarget) {
  return guildIcon('profession',name,'profession-progress-icon');
}

export function characterIcons(className,spec) {
  const icons = raidElement('span',null,'character-icons');
  if (!Object.hasOwn(armorySpecs,className)) return icons;
  icons.dataset.wowClass = className;
  const classIcon = guildIcon('class',className);
  classIcon.setAttribute('role','img');classIcon.setAttribute('aria-label',className);classIcon.removeAttribute('aria-hidden');
  icons.append(classIcon);
  const match = armorySpecs[className].find(([name])=>name.toLowerCase() === (spec ?? '').toLowerCase());
  if (match) {
    const specIcon = guildIcon('spec',match[0],'',className);
    specIcon.setAttribute('role','img');specIcon.setAttribute('aria-label',match[0]);specIcon.removeAttribute('aria-hidden');
    icons.append(specIcon);
  }
  return icons;
}

export function renderArmoryProfile(character) {
  const gear = character.gear ?? [];
  const sheet = raidElement('div',null,'character-sheet');
  const left = raidElement('div',null,'character-gear');
  const right = raidElement('div',null,'character-gear character-gear-right');
  const weaponSlots = [['MAIN_HAND','Main Hand'],['OFF_HAND','Off Hand'],['RANGED','Ranged']];
  let tooltipCount = 0;
  const leftSlots = [['HEAD','Head'],['NECK','Neck'],['SHOULDER','Shoulder'],['BACK','Back'],['CHEST','Chest'],
    ['SHIRT','Shirt'],['TABARD','Tabard'],['WRIST','Wrist']];
  const rightSlots = [['HANDS','Hands'],['WAIST','Waist'],['LEGS','Legs'],['FEET','Feet'],['FINGER_1','First Ring'],
    ['FINGER_2','Second Ring'],['TRINKET_1','First Trinket'],['TRINKET_2','Second Trinket']];
  const slotKey = item => item.slotType || item.slot.toUpperCase().replace(/\s+/g,'_');
  const equipped = new Map(gear.map(item=>[slotKey(item),item]));
  function appendSlot(column, slot, item) {
    if (!item) {
      const empty = raidElement('div',null,'character-slot-empty');
      const tile = raidElement('span',slot,'character-slot-icon');
      empty.setAttribute('aria-label','Empty '+slot+' slot');
      empty.append(tile,raidElement('span','No '+slot));
      column.append(empty);
      return;
    }
    const row = raidElement('div',null,'character-slot');
    const linked = Number.isSafeInteger(item.id) && item.id > 0;
    const button = raidElement(linked ? 'a' : 'button',null,'character-slot-button');
    if (linked) {
      button.href = 'https://www.wowhead.com/forever/item='+item.id;
      button.target = '_blank';
      button.rel = 'noopener noreferrer';
      button.dataset.wowhead = 'np';
    } else button.type = 'button';
    button.setAttribute('aria-label',item.slot+': '+item.name+(linked ? ' (opens Wowhead in a new tab)' : ''));
    button.style.setProperty('--gear-quality',rarityColor(item.id,item.quality));
    const tile = raidElement('span',null,'character-slot-icon');
    tile.append(raidElement('span',item.slot,'character-slot-caption'));
    const copy = raidElement('span',null,'character-slot-copy');
    const label = raidElement('strong',item.name);
    label.style.color = rarityColor(item.id,item.quality);
    copy.append(label);
    if (item.level != null) copy.append(raidElement('small','iLvl '+item.level));
    for (const enchant of item.enchants) {
      const description = enchant.replace(/^enchant(ed)?:\s*/i,'');
      copy.append(raidElement('small','Enchant: '+description,'character-slot-enchant'));
    }
    button.append(tile,copy);
    setItemIcon(tile, item.id);
    if (item.level != null) button.append(raidElement('small',item.level,'character-item-level'));
    const level = item.level != null ? 'Item Level '+item.level : '';
    const enchants = item.enchants.map(enchant=>/^enchanted:/i.test(enchant) ? enchant : 'Enchanted: '+enchant);
    const lines = [level,item.slot,...item.details,...enchants,...(item.effects ?? [])].filter(Boolean);
    const tooltip = raidElement('div',null,'character-item-tooltip equipment-item-tooltip');
    tooltip.id = 'character-item-'+tooltipCount++;
    tooltip.setAttribute('popover','manual');
    tooltip.setAttribute('role','tooltip');
    const name = raidElement('strong',item.name);
    name.style.color = rarityColor(item.id,item.quality);
    tooltip.append(name);
    function line(text,style) {
      if (text) tooltip.append(raidElement('span',text,style));
    }
    line([item.itemType,level].filter(Boolean).join(' · '),'character-tooltip-level');
    line(item.binding,'tooltip-binding');
    line(item.slot);
    for (const text of item.combatStats ?? item.details) line(text);
    for (const text of [...(item.bonuses ?? []),...enchants,...(item.effects ?? [])]) line(text,'tooltip-bonus');
    line(item.flavor,'tooltip-flavor');
    line(item.durability,'tooltip-durability');
    line(item.requirement,'tooltip-requirement');
    attachCharacterTooltip(button,tile,tooltip,[item.name,...lines],!linked);
    row.append(button,tooltip);
    column.append(row);
  }
  if (character.gear) {
    for (const [slots,column] of [[leftSlots,left],[rightSlots,right]]) {
      for (const [key,label] of slots) {
        appendSlot(column,label,equipped.get(key));
        equipped.delete(key);
      }
    }
    const weapons = raidElement('div',null,'character-weapons');
    for (const [key,label] of weaponSlots) {
      const box = raidElement('div',null,'equipment-weapon');
      box.append(raidElement('strong',label));
      appendSlot(box,label,equipped.get(key));
      weapons.append(box);
      equipped.delete(key);
    }
    for (const item of equipped.values()) appendSlot(right,item.slot,item);
    sheet.append(left);
    const model = character.render || character.portrait;
    // Wowhead expects inventory slots and appearance display IDs, not item IDs.
    const race = character.raceId;
    const body = {FEMALE:1,MALE:0}[character.gender];
    const slots = {HEAD:1,SHOULDER:3,SHIRT:4,CHEST:5,WAIST:6,LEGS:7,FEET:8,WRIST:9,HANDS:10,BACK:16,TABARD:19,MAIN_HAND:21,OFF_HAND:22};
    const items = character.gear.filter(item=>Number.isInteger(slots[item.slotType]) && Number.isSafeInteger(item.displayId) && item.displayId>0)
      .map(item=>[slots[item.slotType],item.displayId]);
    const canPreview = [1,2,3,4,5,6,7,8,10,11].includes(race) && Number.isInteger(body) && items.length>0;
    if (model || canPreview) {
      const showcase = raidElement('div',null,'character-showcase');
      const image = raidElement('img');
      image.alt = character.name;
      if (character.renderStyle === 'main-raw') image.className = 'character-model-raw';
      const toggle = raidElement('button',null,'character-model-toggle');
      toggle.type = 'button';
      let frame,frameObserver;
      function showModel(active) {
        frameObserver?.disconnect();
        if (frame) frame.remove();
        frame = null;
        if (active) {
          frame = raidElement('iframe');
          frame.title = 'Interactive 3D gear preview for '+character.name;
          frame.setAttribute('sandbox','allow-scripts');
          frame.referrerPolicy = 'no-referrer';
          frame.loading = 'lazy';
          const config = JSON.stringify({id:race*2-1+body,items});
          frame.srcdoc = `<!doctype html><style>body,html,#viewer{margin:0;width:100%!important;height:100%!important;overflow:hidden;color:#ccc}canvas{display:block;width:100%!important;height:100%!important;object-fit:contain}</style>
            <div id="viewer"></div>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/jquery/3.7.1/jquery.min.js"><\/script>
            <script src="https://wow.zamimg.com/modelviewer/classicplus/deployment/viewer/35ee72d/viewer.min.js"><\/script>
            <script src="/assets/character-viewer.js" data-model='${config}'><\/script>`;
          // The embedded viewer can size its canvas in device pixels instead of CSS pixels.
          if (typeof ResizeObserver !== 'undefined') {
            const element=frame;
            const syncSize=()=>{
              const {clientWidth:width,clientHeight:height}=element;
              if(width && height)element.contentWindow?.postMessage({type:'solstice-viewport',width,height},'*');
            };
            element.addEventListener('load',syncSize);
            frameObserver=new ResizeObserver(syncSize);
            frameObserver.observe(element);
          }
          showcase.append(frame);
        }
        image.hidden = active;
        toggle.textContent = active ? 'Show portrait' : 'View in 3D';
      }
      if (model) {
        image.addEventListener('error',()=>{
          if (canPreview) { toggle.remove(); if (!frame) showModel(true); }
          else { showcase.remove(); sheet.classList.remove('equipment-with-model'); }
        },{once:true});
        image.src = model;
        showcase.append(image);
      }
      if (canPreview) {
        if (model) {
          toggle.addEventListener('click',()=>showModel(!frame));
          showcase.append(toggle);
        }
        showModel(!model || !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
      }
      sheet.classList.add('equipment-with-model');
      sheet.append(showcase);
    }
    sheet.append(right,weapons);
  } else sheet.append(raidElement('p','No equipment data available.'));
  const overview = raidElement('section',null,'profile-overview');
  const facts = raidElement('div',null,'raid-stats');
  raidStats(facts,[['Achievements',character.achievementCount ?? '—'],['Item Level',character.itemLevel ?? 'Unavailable'],['Equipped Items',character.gear?.length ?? 'Unavailable']]);
  overview.append(facts);
  const professions = raidElement('div',null,'character-profession-list');
  for (const entry of character.professions ?? []) {
    const rank = entry.skill != null ? entry : (entry.tiers ?? []).find(tier=>tier.skill != null);
    const secondary = entry.category === 'secondary' || ['Cooking','Fishing','First Aid'].includes(entry.name);
    const row = raidElement('div',null,'character-profession-row'+(secondary ? ' is-secondary' : ''));
    const heading = raidElement('div');
    heading.append(raidElement('strong',entry.name),raidElement('span',rank ? rank.skill+' / '+(rank.maxSkill ?? '—') : 'Not reported'));
    row.append(heading);
    if (rank?.maxSkill > 0) {
      const bar = raidElement('progress');bar.max=rank.maxSkill;bar.value=Math.max(0,Math.min(rank.skill,rank.maxSkill));bar.setAttribute('aria-label',entry.name+': '+rank.skill+' of '+rank.maxSkill);row.append(bar);
    }
    professions.append(row);
  }
  if (!character.professions?.length) professions.append(raidElement('p','No profession data available.','character-data-note'));
  const statistics = raidElement('section',null,'character-stats-tables');
  const columns = Array.from({length:4},()=>raidElement('div',null,'character-stat-column'));
  for (const group of character.statGroups ?? []) {
    const card = raidElement('section',null,'character-stat-table');
    card.append(raidElement('h3',group.name));
    const rows = raidElement('dl');
    const advanced = raidElement('dl');
    for (const item of group.rows) {
      const row = raidElement('div');
      row.dataset.statLabel = item.label;
      let value = '—';
      if (item.value != null) {
        if (item.format === 'range') value = item.value.map(number=>Math.round(number).toLocaleString()).join(' – ');
        else {
          const decimals = item.format === 'percent' || item.format === 'decimal' ? 1 : item.format === 'speed' ? 2 : 0;
          value = new Intl.NumberFormat(undefined,{minimumFractionDigits:decimals,maximumFractionDigits:decimals}).format(item.value)+(item.format === 'percent' ? '%' : '');
        }
      }
      const shortLabel = item.label.replace(/^(?:Spell|Ranged|Melee) /,'').replace('Main Hand ','Main hand ').replace('Off Hand ','Off hand ').replace('Mana Regen (Combat)','Regen in combat').replace('Mana Regen','Mana regen');
      const label = raidElement('dt',shortLabel);
      label.title = item.label;
      row.append(label,raidElement('dd',value));
      const secondary = /Resistance|Expertise|Penetration|Mastery|Movement|Off Hand/.test(item.label) || item.value == null;
      (secondary ? advanced : rows).append(row);
    }
    card.append(rows);
    if (advanced.children.length) {
      const details = raidElement('details',null,'character-stat-more');
      details.append(raidElement('summary','More stats'),advanced);
      card.append(details);
    }
    columns[({Base:0,Melee:1,Ranged:2,Spell:2,Defense:3})[group.name] ?? 0].append(card);
  }
  statistics.append(...columns);
  statistics.append(raidElement('p','— indicates a value not reported by Blizzard.','character-data-note'));
  const compact = raidElement('section',null,'character-compact-stats');
  const resources = raidElement('div',null,'character-stat-resources');
  const findRow = label => [...statistics.querySelectorAll('[data-stat-label]')].find(row=>row.dataset.statLabel === label);
  for (const label of ['Health','Mana']) {
    const row = findRow(label);
    if (row) { const tile = raidElement('div');tile.append(raidElement('small',label),raidElement('strong',row.querySelector('dd').textContent));resources.append(tile); }
  }
  compact.append(resources);
  const caster = ['Mage','Priest','Warlock','Druid','Shaman','Paladin'].includes(character.className);
  for (const [title,labels] of [
    ['Attributes',['Strength','Agility','Stamina','Intellect','Spirit']],
    [caster ? 'Spell' : 'Melee',caster ? ['Spell Power','Spell Healing','Spell Crit','Mana Regen','Mana Regen (Combat)'] : ['Attack Power','Main Hand Damage','Main Hand Speed','Melee Crit']],
    ['Defense',['Armor','Defense','Dodge']]
  ]) {
    const group = raidElement('section');group.append(raidElement('h3',title));const rows = raidElement('dl');
    for (const label of labels) { const row = findRow(label);if (row) { const copy = row.cloneNode(true);copy.querySelector('dt').textContent = label === 'Spell Healing' ? 'Healing' : label === 'Mana Regen (Combat)' ? 'Regen in combat' : label;rows.append(copy); } }
    if (rows.children.length) { group.append(rows);compact.append(group); }
  }
  const more = raidElement('details',null,'character-stat-more');more.append(raidElement('summary','All stats'),statistics);compact.append(more);
  return {overview,equipment:sheet,professions,statistics:compact};
}

export function renderDetailedStats(character,spec) {
  const items = new Map((character.statGroups ?? []).flatMap(group=>group.rows.map(item=>[item.label,item])));
  const sheet = raidElement('section',null,'character-details');
  sheet.setAttribute('aria-label','Detailed statistics');
  const rule = document.createElementNS('http://www.w3.org/2000/svg','svg');
  rule.setAttribute('viewBox','0 0 220 20');
  rule.setAttribute('aria-hidden','true');
  const ornament = document.createElementNS(rule.namespaceURI,'path');
  ornament.setAttribute('d','M3 10H85 C93 10 95 2 102 2 C110 2 110 18 102 18 C95 18 93 10 85 10 M217 10H135 C127 10 125 2 118 2 C110 2 110 18 118 18 C125 18 127 10 135 10');
  ornament.setAttribute('fill','none');
  ornament.setAttribute('stroke','currentColor');
  ornament.setAttribute('stroke-width','1.3');
  const diamonds = document.createElementNS(rule.namespaceURI,'path');
  diamonds.setAttribute('fill','currentColor');
  diamonds.setAttribute('d','M0 10l2 -2 2 2 -2 2Z M216 10l2 -2 2 2 -2 2Z M110 3l3 4 4 3 -4 3 -3 4 -3 -4 -4 -3 4 -3Z');
  rule.append(ornament,diamonds);
  const columns = raidElement('div',null,'detail-columns');
  sheet.append(raidElement('p','Character sheet'),raidElement('h2','Detailed statistics'),rule,columns);
  const number = new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
  function format(item) {
    if (Array.isArray(item?.value)) return item.value.map(n=>number.format(n)).join(' – ');
    return Number.isFinite(item?.value) ? number.format(item.value)+(item.format==='percent' ? '%' : '') : '—';
  }
  function group(title,fields) {
    const column = raidElement('section');
    const list = raidElement('dl');
    column.append(raidElement('h3',title),list);
    for (const field of fields) {
      const [key,label=key] = Array.isArray(field) ? field : [field];
      const item = items.get(key);
      const row = raidElement('div');
      const value = raidElement('dd',format(item));
      if (title==='Attributes' && Number.isFinite(item?.base) && Number.isFinite(item.value) && item.value!==item.base) {
        const bonus = item.value-item.base;
        value.append(raidElement('small','('+number.format(item.base)+(bonus>0?' + ':' − ')+number.format(Math.abs(bonus))+')'));
      }
      row.append(raidElement('dt',label),value);
      list.append(row);
    }
    columns.append(column);
  }
  group('Attributes',['Strength','Agility','Stamina','Intellect','Spirit']);
  const cls = character.className;
  const melee = ['Warrior','Rogue'].includes(cls) || (cls==='Druid' && spec==='Feral Combat') ||
    (cls==='Paladin' && ['Protection','Retribution'].includes(spec)) || (cls==='Shaman' && spec==='Enhancement');
  if (cls==='Hunter') {
    group('Ranged',[['Ranged Attack Power','Attack power'],['Ranged Damage','Damage'],['Ranged Crit','Crit'],['Ranged Hit','Hit'],['Armor Penetration','Armor penetration']]);
  } else if (melee) {
    const fields = [['Attack Power','Attack power'],['Main Hand Damage','Damage'],['Main Hand Speed','Speed'],['Main Hand DPS','DPS'],['Melee Crit','Crit'],['Melee Hit','Hit']];
    if (items.get('Off Hand Damage')?.value) fields.push(['Off Hand Damage','Off-hand damage']);
    if (Number.isFinite(items.get('Expertise')?.value)) fields.push('Expertise');
    group('Melee',fields);
  } else {
    group('Spells',[['Spell Power','Spell power'],['Spell Healing','Bonus healing'],['Spell Crit','Crit'],['Spell Hit','Hit'],['Spell Penetration','Spell penetration'],['Mana Regen','Mana regen'],['Mana Regen (Combat)','Combat regen']]);
  }
  const defenses = ['Armor','Defense','Dodge'];
  if (['Warrior','Rogue','Paladin','Hunter','Shaman'].includes(cls)) defenses.push('Parry');
  if (['Warrior','Paladin','Shaman'].includes(cls)) defenses.push('Block');
  group('Defenses',defenses);
  const resistances = raidElement('section',null,'detail-resistances');
  resistances.append(raidElement('h3','Resistances'));
  const schools = raidElement('dl');
  for (const school of ['Fire','Nature','Frost','Shadow','Arcane']) {
    const pair = raidElement('div');
    pair.append(raidElement('dt',school),raidElement('dd',format(items.get(school+' Resistance'))));
    schools.append(pair);
  }
  resistances.append(schools);
  sheet.append(resistances);
  return sheet;
}

export function renderJourney(character,spec,points,build,region,ornament,load,showHistory=true) {
  const root = raidElement('section',null,'character-journey');
  root.setAttribute('aria-label','Journey');
  const bold = text=>raidElement('strong',text);
  const date = (day,full=false)=>new Date(day).toLocaleDateString('en-US',{
    month:full?'long':'short',day:'numeric',year:full?'numeric':undefined,timeZone:'UTC'
  });
  const summary = raidElement('div',null,'journey-summary');
  const identity = [character.level && 'level '+character.level,character.race,character.className].filter(Boolean).join(' ');
  summary.append(bold(character.name),' is a '+identity+' in World of Warcraft: Forever');
  if(character.faction) summary.append(', playing for the '+character.faction);
  summary.append(' on the '+[region.toUpperCase(),character.ruleset].filter(Boolean).join(' ')+' server.');
  if(character.guild) summary.append(' Member of ',bold(character.guild),'.');
  if(spec) {
    summary.append(' Main talent tree: ',bold(spec==='Shadow'?'Shadow Magic':spec));
    if(build) summary.append(' ('+points.join('/')+')');
    summary.append('.');
  }
  if(character.gearScore!=null) summary.append(' Gearscore ',bold(character.gearScore),'.');
  if(character.itemLevel!=null) summary.append(' Item level ',bold(character.itemLevel),'.');
  const trades = (character.professions ?? []).filter(p=>p.category!=='secondary').map(p=>{
    const rank=p.skill!=null?p:p.tiers?.find(t=>t.skill!=null);
    return p.name+(rank?' ('+rank.skill+(rank.maxSkill?'/'+rank.maxSkill:'')+')':'');
  });
  if(trades.length) summary.append(' Professions: '+new Intl.ListFormat('en').format(trades)+'.');
  if(character.lastLogin) summary.append(' Last seen online on '+date(character.lastLogin,true)+'.');
  root.append(raidElement('p','Journey'),raidElement('h2',character.name+' at a glance'),ornament,summary);
  function heading(label,note) {
    const header=raidElement('header');
    header.append(raidElement('h3',label),raidElement('span',note));
    return header;
  }
  const records=(character.journey ?? []).filter(row=>row.gear?.length);
  const first=records[0], last=records.at(-1);
  const history=raidElement('section',null,'journey-history');
  if(showHistory)root.append(history);
  if(records.length<2) {
    history.append(heading('History',''),raidElement('p','Gear changes will appear after two recorded equipment snapshots.'));
  } else {
    const metric=['gearScore','itemLevel'].find(key=>Number.isFinite(first[key]) && Number.isFinite(last[key]));
    const label=metric==='gearScore'?'Gearscore':'Item level';
    const delta=metric && last[metric]-first[metric];
    history.append(heading('History',metric?label+' '+first[metric]+' → '+last[metric]+' since '+date(first.day):''));
    const line=raidElement('div',null,'journey-period');
    const meta=raidElement('div');
    meta.append(bold(date(first.day)+' – '+(first.day.slice(0,7)===last.day.slice(0,7)?last.day.slice(-2):date(last.day))));
    if(metric) meta.append(raidElement('span',(delta>0?'+':'')+delta+' '+label.toLowerCase()));
    if(last.level) meta.append(raidElement('span','Level '+last.level));
    const grid=raidElement('div',null,'journey-items');
    for(const item of last.gear) {
      const before=first.gear.find(old=>old.slotType===item.slotType);
      if(!item.id || before?.id===item.id && (before.level==null || before.level===item.level)) continue;
      const link=raidElement('a');
      link.href='https://www.wowhead.com/forever/item='+item.id;
      link.target='_blank';link.rel='noopener noreferrer';
      const icon=raidElement('span');
      setItemIcon(icon,item.id);
      const copy=raidElement('div',null,'character-slot-copy');
      const title=bold(item.name);
      title.style.color=rarityColor(item.id,item.quality);
      copy.append(title);
      if(item.level!=null) copy.append(raidElement('small','iLvl '+(before?.level!=null?before.level+' → ':'')+item.level));
      link.append(icon,copy);grid.append(link);
    }
    if(!grid.children.length) grid.append(raidElement('p','No equipment changes in this period.'));
    line.append(meta,grid);history.append(line);
  }
  const runs=raidElement('section',null,'journey-dungeons');
  runs.append(heading('Dungeons','Loading activity…'));
  root.append(runs);
  async function refresh() {
    try {
      const {dungeons,lifetime}=await load();
      const completed=Array.isArray(dungeons);
      const entries=completed?dungeons:(lifetime ?? []).filter(row=>/boss kills/i.test(row.group)&&row.value>0)
        .map(row=>({name:row.name.replace(/ kills(?= |$)/i,''),count:row.value}));
      const total=entries.reduce((sum,row)=>sum+row.count,0);
      const note=completed?entries.length+' different dungeons completed, '+total+' runs in total':total+' boss kills recorded';
      runs.replaceChildren(heading(completed?'Dungeons':'Dungeon boss kills',entries.length?note:'No dungeon activity reported.'));
      const list=raidElement('dl');
      for(const entry of entries) {
        const row=raidElement('div');
        const name=raidElement('dt',entry.name);
        if(entry.day) name.append(raidElement('small',date(entry.day)));
        row.append(name,raidElement('dd',entry.count));list.append(row);
      }
      runs.append(list);
    } catch {
      const retry=raidElement('button','Retry');
      retry.type='button';retry.addEventListener('click',()=>{retry.disabled=true;refresh();});
      runs.replaceChildren(heading('Dungeons','Activity unavailable.'),retry);
    }
  }
  refresh();
  return root;
}

export function renderCharacterTalents(character) {
  const panel = raidElement('section',null,'raid-card character-talents');
  panel.append(raidElement('h3','Talent Trees'));
  if (!character.talents?.length) {
    panel.append(raidElement('p',character.talents ? 'No talent builds reported by the Armory.' : 'Talent data is unavailable from the Armory.'));
    return panel;
  }
  const layout = Object.hasOwn(foreverTalentLayout,character.className) ? foreverTalentLayout[character.className] : [];
  const builds = raidElement('div',null,'raid-actions character-talent-builds');
  const trees = raidElement('div',null,'character-talent-trees');
  const detail = raidElement('div',null,'character-talent-detail');
  detail.setAttribute('aria-live','polite');
  const source = raidElement('a','Talent data from The Forever Era','text-link');
  source.href = 'https://theforeverera.com/en/talents/';
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  panel.append(builds,trees,detail,source);
  const specs = [...character.talents].sort((a,b)=>Number(b.active)-Number(a.active)).map(build=>{
    const labels = new Map(layout.map(tree=>[tree[0].toLowerCase(),tree]));
    const reported = new Map(build.trees.map(tree=>[tree.name.toLowerCase(),tree]));
    for (const [key,tree] of reported) {
      if (!labels.has(key)) labels.set(key,[tree.name,'',null,[]]);
    }
    return [...labels].map(([key,[name,,,nodes]])=>{
      const tree = reported.get(key);
      const points = tree?.points ?? tree?.talents.reduce((sum,talent)=>sum+talent.rank,0) ?? 0;
      return {tree,name,nodes,points};
    });
  });
  function select(index) {
    for (const [i,button] of [...builds.children].entries()) button.setAttribute('aria-pressed',String(i === index));
    trees.replaceChildren();
    detail.replaceChildren();
    for (const {tree,name,nodes,points} of specs[index]) {
      const learned = tree?.talents ?? [];
      const card = raidElement('section',null,'character-talent-tree');

      const title = raidElement('h4',name);
      title.append(raidElement('span',String(points),'character-talent-points'));
      card.append(title);
      const grid = raidElement('div',null,'character-talent-grid');
      const matched = new Set();
      const allocations = new Map(nodes.map(([id,talentName])=>[id,learned.find(entry=>
        entry.id === id || entry.name.toLowerCase() === talentName.toLowerCase())]));
      const positions = new Map(nodes.map(node=>[node[0],node]));
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 400 700');
      svg.setAttribute('aria-hidden','true');
      svg.classList.add('character-talent-connections');
      for (const [id,talentName,row,col,maxRank,asset,descriptions,requirements = []] of nodes) {
        const talent = allocations.get(id);
        for (const [requiredId,requiredRank] of requirements) {
          const prerequisite = positions.get(requiredId);
          if (!prerequisite) continue;
          const [,,fromRow,fromCol] = prerequisite;
          const startX = fromCol*100+50, startY = fromRow*100+50;
          const endX = col*100+50, endY = row*100+50;
          const angle = Math.atan2(endY-startY,endX-startX);
          const tipX = endX-36*Math.cos(angle), tipY = endY-36*Math.sin(angle);
          const baseX = tipX-12*Math.cos(angle), baseY = tipY-12*Math.sin(angle);
          const wingX = 7*Math.sin(angle), wingY = 7*Math.cos(angle);
          const arrow = document.createElementNS(svg.namespaceURI,'path');
          arrow.setAttribute('d','M '+startX+' '+startY+' L '+tipX+' '+tipY+
            ' M '+(baseX+wingX)+' '+(baseY-wingY)+' L '+tipX+' '+tipY+' L '+(baseX-wingX)+' '+(baseY+wingY));
          if ((allocations.get(requiredId)?.rank ?? 0) >= requiredRank) arrow.classList.add('is-unlocked');
          svg.append(arrow);
        }
        if (talent) matched.add(talent);
        const rank = talent?.rank ?? 0;
        const node = raidElement('button',null,'character-talent-node');
        node.type = 'button';
        node.dataset.state = rank >= maxRank ? 'maxed' : rank > 0 ? 'learned' :
          points >= row*5 && requirements.every(([requiredId,requiredRank])=>(allocations.get(requiredId)?.rank ?? 0) >= requiredRank) ? 'available' : 'locked';
        node.style.gridArea = (row+1)+' / '+(col+1);
        const rankText = rank+'/'+maxRank;
        node.setAttribute('aria-label',talentName+', rank '+rankText);
        const description = talent?.description || descriptions[Math.max(0,Math.min(rank,maxRank)-1)];
        const rankLabel = rank ? 'Rank '+rankText : 'Unlearned · Rank 1 Preview';
        const tooltip = raidElement('div',null,'character-item-tooltip character-talent-tooltip');
        tooltip.id = 'character-talent-'+id;
        tooltip.setAttribute('popover','manual');
        tooltip.setAttribute('role','tooltip');
        tooltip.append(raidElement('strong',talentName),raidElement('span',rankLabel,'character-tooltip-level'));
        if (description) tooltip.append(raidElement('span',description));
        attachCharacterTooltip(node,node,tooltip,[talentName,rankLabel,description]);
        if (asset) {
          const image = raidElement('img');
          image.alt = '';
          image.loading = 'lazy';
          image.src = 'https://wow.zamimg.com/images/wow/icons/medium/'+asset+'.jpg';
          node.append(image);
        }
        if (rank) node.append(raidElement('span',rankText));
        node.addEventListener('click',()=>detail.replaceChildren(raidElement('strong',talentName+' · '+rankLabel),
          ...(description ? [raidElement('p',description)] : [])));
        grid.append(node,tooltip);
      }
      if (nodes.length) {
        grid.prepend(svg);
        card.append(grid);
      }
      for (const talent of learned.filter(entry=>!matched.has(entry))) {
        card.append(raidElement('p',talent.name+' · Rank '+talent.rank));
      }
      trees.append(card);
    }
    if (!specs[index].length) trees.append(raidElement('p','No talents reported for this build.'));
  }
  for (const [i,spec] of specs.entries()) {
    const label = i === 0 ? (character.talents.some(build=>build.active) ? 'Active spec' : 'Primary spec') : i === 1 ? 'Secondary spec' : 'Spec '+(i+1);
    const button = raidElement('button',label);
    button.append(raidElement('span',spec.map(tree=>tree.points).join('/')));
    button.type = 'button';
    button.addEventListener('click',()=>select(i));
    builds.append(button);
  }
  select(0);
  return panel;
}

export function openCharacterSheet(player, event, organizer, {target,onClose,publicProfile,builderUrl} = {}) {
  if (!target && !publicProfile && location.pathname !== '/character') {
    const params = new URLSearchParams({character:player.character});
    if (player.armorySlug) params.set('name',player.armorySlug);
    if (player.class_name) params.set('class',player.class_name);
    if (player.rulesetId) params.set('ruleset',player.rulesetId);
    if (player.region) params.set('region',player.region);
    if (event?.id) params.set('raid',event.id);
    location.href = '/character?'+params;
    return;
  }
  const profileRequest=path=>publicProfile
    ? Promise.resolve({character:publicProfile,lifetime:publicProfile.lifetime,reputations:publicProfile.reputations})
    : armoryRequest(path+'&region='+encodeURIComponent(player.region||'us'));
  if (!target) {document.body.classList.add('character-page-active');document.title = player.character+' · Solstice';}
  (target || document).querySelector('.character-page-root')?.remove();
  const dialog = raidElement('section',null,'character-page-root');
  dialog.open = true;
  const backUrl = event?.id ? '/?tool=raid&view=detail&raid='+encodeURIComponent(event.id) : '/?tool=raid&view=guildDashboard';
  dialog.close = () => { if(target){dialog.open=false;dialog.remove();onClose?.();}else location.href = backUrl; };
  const title = raidElement('h2',player.character);
  title.id = 'character-sheet-title';
  dialog.setAttribute('aria-labelledby',title.id);
  const heading = raidElement('div',null,'character-inspector-title');
  const identity = raidElement('div');
  const nameRow = raidElement('div',null,'character-name-row');
  const badges = raidElement('div',null,'character-identity-icons');
  const avatar = raidElement('div',null,'character-headshot');
  const levelText = raidElement('strong',null,'character-level-text');
  nameRow.append(levelText,badges);
  identity.append(title,nameRow);

  const progress = raidElement('div',null,'character-xp');
  const itemLevel = raidElement('strong',null,'character-ilvl');
  function setLevel(value, xp) {
    // Forever XP to the next level, indexed by current level. Level 60 is capped.
    const required = [
      0, 400, 900, 1400, 2100, 2800, 3600, 4500, 5400, 6500,
      7600, 8800, 10100, 11400, 12900, 14400, 16000, 17700, 19400, 21300,
      23200, 25200, 27300, 29400, 31700, 34000, 36400, 38900, 41400, 44300,
      47400, 50800, 54500, 58600, 62800, 67100, 71600, 76100, 80800, 85700,
      90700, 95800, 101000, 106300, 111800, 117500, 123200, 129100, 135100, 141200,
      147500, 153900, 160400, 167100, 173900, 180800, 187900, 195000, 202300, 209800,
    ][value];
    progress.replaceChildren();
    levelText.textContent = Number.isInteger(value) && value > 0 ? 'Level '+value : '';
    progress.hidden = !required || !Number.isSafeInteger(xp) || xp < 0 || xp > required;
    if (progress.hidden) return;
    progress.append(raidElement('strong','XP to level '+(value+1)));
    const bar = raidElement('progress');
    bar.max = required;
    bar.value = xp;
    const amount = xp.toLocaleString('en-US')+' / '+required.toLocaleString('en-US')+' XP';
    const percent = Math.floor(1000*xp/required)/10+'%';
    bar.setAttribute('aria-label','Experience toward level '+(value+1));
    bar.setAttribute('aria-valuetext',amount+' ('+percent+')');
    bar.title = (required-xp).toLocaleString('en-US')+' XP to level '+(value+1)+' · Last Armory snapshot';
    progress.append(raidElement('span',amount+' · '+percent),bar);
  }
  setLevel(player.level,player.experience);
  function showIdentity(className, character) {
    badges.replaceChildren();
    const initials = (character.name || player.character || '').split(/\s+/).map(word=>word[0]).join('').slice(0,2);
    avatar.textContent = initials;
    if (character.portrait) {
      const photo = raidElement('img');
      photo.alt = '';
      photo.addEventListener('error',()=>{ avatar.textContent = initials; },{once:true});
      photo.src = character.portrait;
      avatar.replaceChildren(photo);
    }
    itemLevel.textContent = character.itemLevel != null ? 'Item level '+character.itemLevel : '';
    function badge(label, icon) {
      const item = raidElement('span',null,'character-identity-icon');
      item.title = label;
      item.setAttribute('role','img');
      item.setAttribute('aria-label',label);
      item.append(icon);
      badges.append(item);
    }
    const specs = Object.hasOwn(armorySpecs,className) ? armorySpecs[className] : [];
    if (className) badge(className,guildIcon('class',className));
    const race = character.race;
    if (race) {
      const slug = race.toLowerCase().replace(/[^a-z]/g,'');
      const image = raidElement('img');
      image.alt = '';
      const gender = character.gender === 'FEMALE' ? 'female' : 'male';
      image.addEventListener('error',()=>{
        const fallback = () => image.replaceWith(tablerIcon('user-circle'));
        if (!character.portrait) return fallback();
        image.addEventListener('error',fallback,{once:true});
        image.src = character.portrait;
      },{once:true});
      image.src = 'https://wow.zamimg.com/images/wow/icons/medium/achievement_character_'+slug+'_'+gender+'.jpg';
      badge(race,image);
    }
    const match = specs.find(([name])=>name.toLowerCase() === (player.spec || '').toLowerCase());
    if (match) badge(match[0],guildIcon('spec',match[0],'',className));
  }
  showIdentity(player.class_name,player);
  const freshness = raidElement('div',null,'character-header-freshness');
  const freshnessText = raidElement('span',player.armorySlug ? 'Loading Armory…' : '');
  freshness.append(itemLevel,freshnessText);
  const metrics = raidElement('div',null,'character-header-metrics');
  metrics.append(freshness,progress);
  heading.append(avatar,identity,metrics);
  const header = raidElement('header',null,'character-profile-hero guild-page-heading');
  const inner = raidElement('div',null,'character-profile-grid');
  const info = raidElement('div',null,'character-profile-info');
  const overview = raidElement('div');
  overview.append(raidElement('p','Loading character sheet…'));
  const equipment = raidElement('div');
  equipment.hidden = true;
  info.append(heading,overview);
  inner.append(info);
  header.append(inner);
  const content = raidElement('div');
  const plannerLink = raidElement('a','Gear Planner','raid-primary character-planner-button');
  plannerLink.setAttribute('aria-label','Plan gear for '+player.character);
  plannerLink.href = '/gear-planner?character='+encodeURIComponent(player.character);

  content.append(equipment);
  const review = raidElement('div',null,'character-raid-review');
  const checksPanel = raidElement('div',null,'raid-card');
  const evidence = raidElement('section',null,'raid-card raid-review-evidence');
  checksPanel.append(raidElement('p','Loading character readiness…'));
  evidence.append(raidElement('p',player.armorySlug ? 'Loading Armory evidence…' : 'This character has no linked Armory profile.'));
  review.append(checksPanel,evidence);
  let reviewIdentity = {character:player.character,class:player.class_name,region:event?.settings?.team?.region || player.region || 'us',ruleset:event?.settings?.team?.ruleset || player.rulesetId || 2};
  let reviewRequested = false;
  async function loadReview() {
    reviewRequested = true;
    if (!reviewIdentity.class) return;
    const identity = reviewIdentity;
    try {
      const data = await guildRequest('/api/raid-characters?readiness=1&'+new URLSearchParams(identity));
      if (identity !== reviewIdentity) return;
      const row = {...player,...data,character:reviewIdentity.character,class_name:reviewIdentity.class};
      const summary = raidElement('div',null,'raid-review-summary');
      summary.append(raidElement('strong',readinessOf(row)),raidElement('p',row.reviewed_at ? 'Last reviewed '+raidDate(row.reviewed_at) : 'No review saved yet.'));
      const form = reviewCharacter(null,row,Boolean(data.editable),async update=>{
        await raidRequest('/'+data.editable.raid_id,{...update,character:data.editable.character,member:data.editable.member});
        await loadReview();
      },true);
      checksPanel.replaceChildren(summary,form);
    } catch (error) {
      if (identity !== reviewIdentity) return;
      const retry = raidElement('button','Retry');
      retry.addEventListener('click',loadReview);
      checksPanel.replaceChildren(raidElement('p',error.message),retry);
    }
  }
  const professions = raidElement('div');
  professions.append(raidElement('p','Loading professions…'));
  const talents = raidElement('div');
  talents.append(raidElement('p','Loading talents…'));
  const statisticsPanel = raidElement('aside',null,'character-gear-stats');
  statisticsPanel.setAttribute('aria-label','Character stats');
  const equipmentLayout = raidElement('div',null,'character-equipment-layout');

  content.replaceChildren(equipmentLayout);
  const achievementsPanel = raidElement('div');
  const lifetimePanel = raidElement('div');
  const reputationPanel = raidElement('div');
  reputationPanel.tabIndex = 0;
  for (const panel of [statisticsPanel,achievementsPanel,lifetimePanel,reputationPanel]) panel.append(raidElement('p','Loading character data…'));
  const sections = [['Gear',content,'Equipped items'],['Talents',talents,'Spec builds'],['Professions',professions,'Skills & trades'],['Reputation',reputationPanel,'Faction standings'],['Achievements',achievementsPanel,'Earned & in progress'],['Activity',lifetimePanel,'Statistics & boss kills'],['Raid Readiness',review,'Character checks']];
  const panels = (publicProfile ? sections.slice(0,2) : sections).map(([label,panel])=>{
    const section = raidElement('section',null,'character-page-section');
    section.id = 'character-'+label.toLowerCase().replace(/ /g,'-');
    const cardHeader = raidElement('header',null,'character-section-header');
    cardHeader.append(raidElement('h2',label === 'Gear' ? 'Equipment' : label,'character-section-heading'));
    if (!publicProfile && label === 'Gear' && player.armorySlug) cardHeader.append(plannerLink);
    if (label === 'Gear') {
      section.classList.add('character-equipment-section');
      const gearCard = raidElement('div',null,'character-equipment-card');
      gearCard.append(cardHeader,equipment);
      equipmentLayout.append(gearCard);
      if (target) equipmentLayout.append(statisticsPanel);
      section.append(panel);
    } else section.append(cardHeader,panel);
    panel.classList.add('character-page-panel');
    panel.setAttribute('aria-label',label);
    panel.setAttribute('role','region');
    return {panel,section};
  });
  const loadedSections = new Set();
  async function loadSection(selected) {
    if (selected === review) return loadReview();
    const section = selected === achievementsPanel ? 'achievements' : selected === lifetimePanel ? 'lifetime' : selected === reputationPanel ? 'reputations' : null;
    if (!section || loadedSections.has(section)) return;
    loadedSections.add(section);
    selected.replaceChildren(raidElement('p','Loading '+section+' from Blizzard…','character-data-note'));
    try {
      const data = await profileRequest('?name='+encodeURIComponent(player.armorySlug)+'&section='+section);
      if (!dialog.isConnected) return;
      selected.replaceChildren(section === 'achievements' ? renderCharacterAchievements(data.achievements) : section === 'reputations' ? renderCharacterReputations(data.reputations) : renderCharacterLifetime(data.lifetime));
    } catch (error) {
      loadedSections.delete(section);
      const retry = raidElement('button','Retry');
      retry.type = 'button';
      retry.addEventListener('click',()=>loadSection(selected));
      selected.replaceChildren(raidElement('p',error.message,'character-data-note'),retry);
    }
  }
  dialog.append(header);
  if (player.armorySlug) {
    const pageContent = raidElement('div',null,'character-page-content');
    const shortcuts = raidElement('nav',null,target ? 'character-section-shortcuts' : 'character-view-switch');
    const links = new Map();
    shortcuts.setAttribute('aria-label','Character sections');
    const aliases = {'raid-review':'raid-readiness',readiness:'raid-readiness',stats:'gear',equipment:'gear',journey:'activity',lifetime:'activity'};
    function requestedView() {
      const hash = location.hash.replace('#character-','');
      const key = hash || new URLSearchParams(location.search).get('tab') || 'gear';
      return aliases[key] || key;
    }
    function showView(key) {
      const selected = panels.find(({section})=>section.id === 'character-'+key) || panels[0];
      panels.forEach(({section})=>{
        section.hidden = section !== selected.section;
        const link = links.get(section);
        if (!link) return;
        if (section.hidden) link.removeAttribute('aria-current');
        else link.setAttribute('aria-current','page');
      });
      // Keep the viewer mounted so switching back preserves the loaded model.
      if (target) pageContent.replaceChildren(selected.section);
      else if (!selected.section.parentNode) pageContent.append(selected.section);
      loadSection(selected.panel);
    }
    for (const {section,panel} of panels) {
      const label = panel.getAttribute('aria-label');
      const key = section.id.slice('character-'.length);
      if (!target && panel !== content && panel !== talents) continue;
      const url = new URL(location.href);
      url.hash = '';
      url.searchParams.set('tab',key);
      const link = raidElement('a');
      link.href = target ? '/character?'+new URLSearchParams({character:player.character,name:player.armorySlug,region:player.region||'us',tab:key,...(player.rulesetId ? {ruleset:player.rulesetId} : {}),...(event ? {raid:event.id} : {})}) : url.href;
      links.set(section,link);
      if (target) link.append(characterSectionIcon(label),document.createTextNode(label === 'Gear' ? 'Equipment' : label));
      else link.textContent = panel === content ? 'Character' : 'Talents';
      link.addEventListener('click',e=>{
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (!target && location.href !== link.href) history.pushState(history.state,'',link.href);
        showView(key);
      });
      shortcuts.append(link);
    }
    showView(requestedView());
    if (!target) {
      const restoreView = ()=>{
        if (dialog.isConnected) showView(requestedView());
        else window.removeEventListener('popstate',restoreView);
      };
      window.addEventListener('popstate',restoreView);
    }
    const pageLayout = raidElement('div',null,'character-page-layout');
    pageLayout.append(shortcuts,pageContent);
    dialog.append(pageLayout);
  } else {
    overview.replaceChildren();
    dialog.append(raidElement('h2','Raid Readiness'),review);
    if (reviewIdentity.class) loadReview();
    else checksPanel.replaceChildren(raidElement('p','Character class is required to look up readiness.'));
  }
  dialog.addEventListener('scroll',()=>{
    dialog.querySelector('.character-item-tooltip:popover-open')?.hidePopover();
  });
  if(publicProfile) document.querySelector('#raidPanel > .raid-content').replaceChildren(dialog);
  else if(target) target.replaceChildren(dialog);
  else {
  const main = document.querySelector('body > main');
  const siteShell = document.getElementById('raidPanel');
  const sidebar = siteShell?.querySelector('.raid-sidebar');
  if (siteShell) {
    siteShell.hidden = false;
    const contentRoot=siteShell.querySelector('.raid-content');
    contentRoot.insertBefore(dialog,contentRoot.querySelector('#guildTermsFooter'));
    if (sidebar && !sidebar.dataset.characterNavigation) {
      sidebar.dataset.characterNavigation = 'true';
      sidebar.addEventListener('click',event=>{
        const item = event.target.closest('[data-raid-view]');
        if (!item) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        location.href = '/?tool=raid&view='+encodeURIComponent(item.dataset.raidView);
      },true);
    }
    const topbar = document.querySelector('.guild-topbar');
    if (topbar && !topbar.dataset.characterNavigation) {
      topbar.dataset.characterNavigation = 'true';
      topbar.addEventListener('click',event=>{
        const item = event.target.closest('#raidTab,#auctionTab,#professionTab');
        if (!item) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        location.href = '/?tool='+({raidTab:'raid',auctionTab:'auction',professionTab:'profession'})[item.id];
      },true);
    }
    document.getElementById('raidTab').setAttribute('aria-pressed','true');
    document.getElementById('auctionTab').setAttribute('aria-pressed','false');
  } else main.append(dialog);
  }
  if (!player.armorySlug) return;
  profileRequest('?name='+encodeURIComponent(player.armorySlug)).then(({character})=>{
    if (!dialog.open || !dialog.isConnected) return;
    const profile = renderArmoryProfile(character);
    overview.replaceChildren(profile.overview);
    equipment.replaceChildren(profile.equipment);
    equipment.hidden = content.hidden;
    content.replaceChildren(equipmentLayout);
    if (target) {
      const statsHeader = raidElement('header',null,'character-section-header');
      statsHeader.append(raidElement('h3','Stats'));
      statisticsPanel.replaceChildren(statsHeader,profile.statistics);
    } else {
      const strip = raidElement('aside',null,'character-stat-strip');
      strip.setAttribute('aria-label','Character overview');
      const row = raidElement('div',null,'character-stat-strip-inner');
      const build = character.talents?.find(entry=>entry.active) ?? character.talents?.[0];
      const layout = foreverTalentLayout[character.className] ?? [];
      const names = layout.length ? layout.map(tree=>tree[0]) : build?.trees.map(tree=>tree.name) ?? [];
      const points = names.map(name=>{
        const tree = build?.trees.find(entry=>entry.name.toLowerCase() === name.toLowerCase());
        return tree?.points ?? tree?.talents.reduce((sum,talent)=>sum+talent.rank,0) ?? 0;
      });
      const spec = points.some(Boolean) ? names[points.indexOf(Math.max(...points))] : player.spec;
      if (spec) {
        const badge = raidElement('a',null,'character-spec-badge');
        const link = dialog.querySelector('.character-view-switch a[href*="tab=talents"]');
        badge.href = link.href;
        badge.addEventListener('click',event=>{
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          link.click();
        });
        badge.append(guildIcon('spec',spec,'',character.className),raidElement('strong',spec === 'Shadow' ? 'Shadow Magic' : spec));
        if (build) badge.append(raidElement('small','('+points.join('/')+')'));
        row.append(badge);
      }
      const values = new Map((character.statGroups ?? []).flatMap(group=>group.rows.map(item=>[item.label,item.value])));
      const stats = raidElement('dl');
      const labels = Number.isFinite(values.get('Mana')) ? ['Health','Mana','Intellect','Stamina'] :
        ['Health','Armor',['Hunter','Rogue'].includes(character.className) ? 'Agility' : 'Strength','Stamina'];
      for (const label of labels) {
        const value = values.get(label);
        const tile = raidElement('div');
        tile.append(raidElement('dt',label),raidElement('dd',Number.isFinite(value) ? value.toLocaleString('en-US') : '—'));
        stats.append(tile);
      }
      row.append(stats);
      strip.append(row);
      const details = renderDetailedStats(character,spec);
      const loadActivity = () => profileRequest('?name='+encodeURIComponent(player.armorySlug)+'&section=lifetime');
      dialog.append(strip,details,renderJourney(character,spec,points,build,player.region || 'us',details.querySelector('svg').cloneNode(true),loadActivity,!publicProfile));
      const pair=raidElement('section',null,'character-skills');
      pair.setAttribute('aria-label','Professions and reputation');
      pair.append(raidElement('p','Progression'),raidElement('h2','Professions & reputation'),details.querySelector('svg').cloneNode(true));
      const skillColumns=raidElement('div',null,'detail-columns');
      const trades=raidElement('section');
      trades.setAttribute('aria-label','Professions');
      const skills=profile.professions.cloneNode(true);
      for(const skill of skills.querySelectorAll('.character-profession-row')) {
        const name=skill.querySelector('strong').textContent;
        skill.prepend(professionIcon(name));
        const bar=skill.querySelector('progress');
        const score=skill.querySelector('div > span');
        if(bar && score) score.textContent=bar.value+'/'+bar.max;
      }
      trades.append(raidElement('h3','Trade skills'),skills);
      const factions=raidElement('section');
      factions.setAttribute('aria-label','Reputation');
      const standings=raidElement('div',null,'standing-list');
      factions.append(raidElement('h3','Faction standings'),standings);
      skillColumns.append(trades,factions);
      pair.append(skillColumns);
      dialog.append(pair);
      async function loadStandings() {
        standings.replaceChildren(raidElement('p','Loading reputation…'));
        try {
          const {reputations}=await profileRequest('?name='+encodeURIComponent(player.armorySlug)+'&section=reputations');
          if (!dialog.isConnected) return;
          if(!reputations?.length) {
            standings.replaceChildren(raidElement('p',reputations?'No faction reputations reported.':'Reputation data is unavailable.'));
            return;
          }
          const sorted=[...reputations].sort((a,b)=>b.tier-a.tier || (b.value??0)-(a.value??0));
          const extra=raidElement('details');
          const remaining=sorted.length-10;
          const summary=raidElement('summary',remaining+' more faction'+(remaining===1?'':'s'));
          extra.append(summary);
          const top=raidElement('div',null,'standing-columns');
          const rest=raidElement('div',null,'standing-columns');
          extra.append(rest);
          standings.replaceChildren(top);
          for(const [i,item] of sorted.entries()) {
            const row=raidElement('div',null,'standing-row');
            row.dataset.tier=String(item.tier);
            const score=raidElement('span');
            score.append(raidElement('strong',item.standing));
            if(item.max>0 && Number.isFinite(item.value)) score.append(raidElement('small',item.value.toLocaleString()+'/'+item.max.toLocaleString()));
            row.append(raidElement('span',item.name),score);
            (i<10?top:rest).append(row);
          }
          if(remaining>0) standings.append(extra);
        } catch {
          const retry=raidElement('button','Retry');
          retry.type='button';
          retry.addEventListener('click',loadStandings);
          standings.replaceChildren(raidElement('p','Reputation data is unavailable.'),retry);
        }
      }
      loadStandings();
    }

    professions.replaceChildren(profile.professions);
    talents.replaceChildren(renderCharacterTalents(character));
    if(publicProfile && builderUrl){
      const builder=raidElement('a','Open in Talent Builder →','lookup-builder');
      builder.href=builderUrl;
      talents.prepend(builder);
    }
    const className = character.className || player.class_name;
    reviewIdentity = {...reviewIdentity,character:character.name || player.character,class:className,ruleset:event?.settings?.team?.ruleset || player.rulesetId || character.rulesetId || 2};
    if (reviewRequested) loadReview();
    showIdentity(className,character);
    freshnessText.textContent = character.lastLogin ? 'Last seen '+new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(character.lastLogin)) : '';
    if (character.level != null) setLevel(character.level,character.experience);
    if(publicProfile)return;
    const gear = character.gear;
    const stats = raidElement('div',null,'raid-stats');
    raidStats(stats,[
      ['Item Level',character.itemLevel ?? 'Unavailable'],
      ['Equipped Items',gear?.length ?? 'Unavailable'],
      ['Items With Reported Enchants',gear?.filter(item=>item.enchants.length).length ?? 'Unavailable'],
    ]);
    evidence.replaceChildren(raidElement('h3','Armory Evidence'),stats,
      raidElement('p','These figures come from Blizzard. Character checks carry across raids.'));
  }).catch(error=>{
    if (!reviewIdentity.class) checksPanel.replaceChildren(raidElement('p','Character class is unavailable. Refresh to retry.'));
    overview.replaceChildren(raidElement('p',error.message));
    for (const panel of [statisticsPanel,achievementsPanel,lifetimePanel,reputationPanel]) panel.replaceChildren(raidElement('p','Character data is unavailable. Return to Guild Hall and try again.'));
    professions.replaceChildren(raidElement('p','Professions are unavailable.'));
    talents.replaceChildren(raidElement('p','Talents are unavailable.'));
    evidence?.replaceChildren(raidElement('h3','Armory Evidence'),raidElement('p','Armory data is unavailable. You can still complete the review.'));
  });
}

export async function renderArmory(root) {
  const card = raidElement('section',null,'raid-card armory-card');
  card.append(raidElement('h3','Link from the Armory'),
    raidElement('p','Search by first and last name to link a character to your Solstice account.'));
  const content = raidElement('div');
  card.append(content); root.append(card);
  try {
    const {configured} = await armoryRequest();
    if (!configured) { content.append(raidElement('p','Armory lookup requires Blizzard API credentials from your guild administrator.')); return; }
    const form = raidElement('form',null,'raid-form armory-search');
    function nameField(title, example) {
      const label = raidElement('label',title);
      const field = raidElement('input');
      field.placeholder = example;
      field.required = true;
      field.maxLength = 30;
      field.autocomplete = 'off';
      label.append(field);
      form.append(label);
      return field;
    }
    const firstName = nameField('First name','Astra');
    const lastName = nameField('Last name','Mortis');
    const search = raidElement('button','Search Armory','raid-primary');
    const results = raidElement('div');
    results.setAttribute('aria-live','polite');
    form.append(search); content.append(form,results);
    form.addEventListener('submit',async event=>{
      event.preventDefault(); search.disabled = true; results.replaceChildren();
      try {
        const name = firstName.value.trim()+' '+lastName.value.trim();
        const {character} = await armoryRequest('?name='+encodeURIComponent(name));
        if (card.isConnected) renderArmoryConfirmation(card,character,search);
      } catch (error) { results.append(raidElement('p',error.message)); }
      finally { search.disabled = false; }
    });
  } catch (error) { content.append(raidElement('p',error.message)); }
}

export function renderArmoryConfirmation(card,character,search) {
  const dialog = raidElement('dialog',null,'armory-confirm');
  dialog.setAttribute('aria-labelledby','armory-confirm-title');
  const header = raidElement('header',null,'armory-confirm-header');
  const heading = raidElement('div');
  const title = raidElement('h2','Character found');
  title.id = 'armory-confirm-title';
  heading.append(title,raidElement('p','Confirm the details to add this character.'));
  const close = raidElement('button','×','armory-confirm-close');
  close.type = 'button';
  close.setAttribute('aria-label','Close character confirmation');

  const facts = raidElement('dl',null,'character-banner-facts');
  header.append(heading,close,facts);

  const summary = raidElement('div',null,'armory-confirm-summary');
  const portrait = raidElement('div',null,'armory-confirm-portrait');
  const initials = character.name.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
  portrait.textContent = initials;
  if (Object.hasOwn(armorySpecs,character.className)) {
    portrait.dataset.wowClass = character.className;
    portrait.replaceChildren(guildIcon('class',character.className));
  }
  const identity = raidElement('div');
  identity.append(raidElement('h3',character.name),raidElement('p',[
    character.ruleset,character.level != null && 'Level '+character.level,
  ].filter(Boolean).join(' · ')));
  const badges = raidElement('div',null,'armory-confirm-badges');
  if (character.className) {
    const classBadge = raidElement('span',character.className,'armory-class-badge');
    classBadge.dataset.wowClass = character.className;
    badges.append(classBadge);
  }
  if (character.faction) badges.append(raidElement('span',character.faction));
  identity.append(badges);
  if (character.guild) identity.append(raidElement('p','‹'+character.guild+'›','armory-confirm-guild'));
  summary.append(portrait,identity);

  const form = raidElement('form',null,'armory-confirm-form');
  const specs = Object.hasOwn(armorySpecs,character.className) ? armorySpecs[character.className] : [];
  if (specs.length) {
    const fieldset = raidElement('fieldset',null,'armory-specs');
    const choices = raidElement('div',null,'armory-spec-grid');
    fieldset.append(raidElement('legend','Primary specialization'),choices);
    for (const [index,[name,defaultRole,iconName]] of specs.entries()) {
      const label = raidElement('label',null,'armory-spec');
      const input = raidElement('input');
      Object.assign(input,{type:'radio',name:'spec',value:name,checked:index===0});
      const text = raidElement('span');
      text.append(raidElement('strong',name),raidElement('small',defaultRole));
      const specIcon = guildIcon('spec',name,'',character.className);
      label.dataset.wowClass = character.className;
      label.append(input,specIcon,text);
      choices.append(label);
    }
    form.append(fieldset);
  }
  const feedback = raidElement('p',null,'armory-confirm-feedback');
  feedback.setAttribute('role','status');
  const actions = raidElement('div',null,'armory-confirm-actions');
  const add = raidElement('button','Add character','raid-primary');
  const back = raidElement('button','Back');
  back.type = 'button';
  back.addEventListener('click',()=>dialog.close());
  actions.append(add,back);
  form.append(feedback,actions);
  if (!specs.length) {
    add.disabled = true;
    feedback.textContent = 'No specialization choices are available for this class.';
  }
  dialog.append(header,summary,form);
  dialog.addEventListener('close',()=>{
    dialog.remove();
    if (search.isConnected) search.focus();
  });
  dialog.addEventListener('cancel',event=>{ if (back.disabled) event.preventDefault(); });
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    add.disabled = back.disabled = close.disabled = true;
    feedback.textContent = '';
    try {
      await armoryRequest('',{action:'link',slug:character.slug,spec:new FormData(form).get('spec') ?? ''});
      dialog.close();
      if (card.isConnected) await openRaidView('characters',null,false);
    } catch (error) { feedback.textContent = error.message; }
    finally { add.disabled = back.disabled = close.disabled = false; }
  });
  card.append(dialog);
  dialog.showModal();
}

export function renderCharacterAchievements(data) {
  const root = raidElement('section',null,'character-achievements');
  if (!Array.isArray(data?.items)) {
    root.append(raidElement('p','Achievement data is unavailable from Blizzard.','character-data-note'));
    return root;
  }
  const items = data.items;
  const earned = items.filter(item=>item.earned).length;
  root.append(raidElement('h3',earned+' of '+items.length+' achievements earned'));
  root.append(raidElement('p','Some achievements are account-wide and may have been earned on another character.','character-data-note'));
  if (data.partial) root.append(raidElement('p','Some achievement definitions could not be loaded. Counts include the available records.','character-data-note'));
  const tabs = raidElement('nav',null,'character-achievement-tabs');
  tabs.setAttribute('aria-label','Achievement categories');
  const content = raidElement('div',null,'character-achievement-groups');
  const categoryNames = ['All',...new Set(items.map(item=>item.category))];
  function select(category) {
    for (const button of tabs.children) button.setAttribute('aria-pressed',String(button.dataset.category === category));
    content.replaceChildren();
    const selected = items.filter(item=>category === 'All' || item.category === category);
    const groups = new Map();
    for (const item of selected) {
      const key = item.category+' / '+item.group;
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(item);
    }
    for (const group of groups.values()) {
      const section = raidElement('section',null,'character-achievement-group');
      const heading = raidElement('header');
      heading.append(raidElement('h4',group[0].group),raidElement('span',group.filter(item=>item.earned).length+' / '+group.length));
      section.append(heading);
      const list = raidElement('ul');
      for (const item of [...group].sort((a,b)=>Number(b.earned)-Number(a.earned))) {
        const row = raidElement('li',null,item.earned ? 'is-earned' : 'is-incomplete');
        const icon = raidElement('span',null,'character-achievement-image');
        const image = raidElement('img');
        image.alt = '';
        image.loading = 'lazy';
        image.src = typeof item.icon === 'string' && /^https:\/\/(?:render(?:-[a-z]+)?\.worldofwarcraft\.com|wow\.zamimg\.com)\//i.test(item.icon) ? item.icon : 'https://wow.zamimg.com/images/wow/icons/medium/achievement_general.jpg';
        image.addEventListener('error',()=>{ image.remove();icon.replaceChildren(tablerIcon('trophy')); },{once:true});
        icon.append(image);
        const copy = raidElement('div',null,'character-achievement-copy');
        copy.append(raidElement('strong',item.name),raidElement('p',item.description));
        const state = raidElement('div',null,'character-achievement-progress');
        if (item.earned) {
          const completed = item.completedAt ? new Date(item.completedAt) : null;
          const date = completed && Number.isFinite(completed.getTime()) ? raidElement('time',new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(completed)) : raidElement('span','Earned');
          if (date.tagName === 'TIME') date.dateTime = completed.toISOString();
          state.append(date);
        } else {
          const total = Math.max(1,item.total ?? 1),current = Math.min(total,Math.max(0,item.current ?? 0));
          const bar = raidElement('progress');
          bar.max = total;
          bar.value = current;
          bar.setAttribute('aria-label',item.name+': '+current+' of '+total);
          state.append(raidElement('span',current.toLocaleString()+' / '+total.toLocaleString()),bar);
        }
        row.append(icon,copy,state);
        list.append(row);
      }
      section.append(list);
      content.append(section);
    }
    if (!selected.length) content.append(raidElement('p','No achievements reported in this category.','character-data-note'));
  }
  for (const category of categoryNames) {
    const group = items.filter(item=>category === 'All' || item.category === category);
    const button = raidElement('button');
    button.type = 'button';
    button.dataset.category = category;
    button.append(raidElement('span',category),raidElement('span',group.filter(item=>item.earned).length+'/'+group.length,'character-achievement-tab-count'));
    button.addEventListener('click',()=>select(category));
    tabs.append(button);
  }
  root.append(tabs,content);
  select('All');
  return root;
}

export function renderCharacterLifetime(data) {
  const root=raidElement('section',null,'character-activity');
  const header=raidElement('header',null,'activity-header');
  header.append(characterSectionIcon('Activity'),raidElement('h3','Activity'));
  root.append(header);
  if (!Array.isArray(data)) { root.append(raidElement('p','Activity statistics are unavailable from Blizzard.','character-data-note'));return root; }
  const rows=data.filter(row=>row.id != null);
  const number=value=>value == null ? '—' : new Intl.NumberFormat(undefined,{maximumFractionDigits:1}).format(value);
  const find=id=>rows.find(row=>row.id===id);
  const body=raidElement('div',null,'activity-body');
  const summary=raidElement('div',null,'activity-summary');
  for(const [label,id,tone] of [['Total kills',1197,''],['Killing blows',1487,''],['Deaths',60,'red'],['Quests completed',98,'gold'],['Dungeons entered',932,'purple'],['Flight paths',349,'blue'],['Hearthstones',353,'blue']]) {
    const card=raidElement('div',null,'activity-summary-card');
    const title=raidElement('span',label);title.title=label;
    const value=raidElement('strong',number(find(id)?.value));
    if(tone)value.className='activity-value-'+tone;
    card.append(title,value);summary.append(card);
  }
  body.append(summary);
  const highlights=raidElement('div',null,'activity-highlights');
  for(const [label,value] of [['Most killed',find(1336)?.description],['Most killing blows in',find(1489)?.description],['Kills per death',find(1197)?.value != null && find(60)?.value > 0 ? number(find(1197).value/find(60).value) : null]]) {
    const entry=raidElement('span',label+': ');entry.append(raidElement('strong',value || '—'));highlights.append(entry);
  }
  body.append(highlights);
  const bosses=rows.filter(row=>/boss kills/i.test(row.group) && row.value>0);
  const bossSection=raidElement('section',null,'activity-boss-section');
  bossSection.append(raidElement('h4','Dungeon boss kills'));
  const badges=raidElement('div',null,'activity-boss-badges');
  for(const boss of bosses) {
    const match=boss.name.match(/^(.*?)(?: kills)?\s*\((.*?)\)$/i);
    const badge=raidElement('div',null,'activity-boss-badge');
    const skull=tablerIcon('skull','activity-boss-skull');skull.setAttribute('aria-hidden','true');
    badge.append(skull,raidElement('strong',match?.[1] ?? boss.name),...(match ? [raidElement('span',match[2])] : []),raidElement('b','×'+number(boss.value)));
    badges.append(badge);
  }
  if(!bosses.length)badges.append(raidElement('p','No boss kills reported.','activity-empty'));
  bossSection.append(badges);body.append(bossSection);
  const all=raidElement('section',null,'activity-all');
  all.append(raidElement('h4','All statistics'));
  const controls=raidElement('div',null,'activity-controls');
  const categories=raidElement('nav',null,'activity-categories');categories.setAttribute('aria-label','Activity categories');
  const search=raidElement('input');search.type='search';search.placeholder='Filter statistics…';search.setAttribute('aria-label','Filter activity statistics');
  const results=raidElement('div',null,'activity-stat-groups');
  const categoryOf=row=>row.group.split(' / ')[0];
  const names=[...new Set(rows.map(categoryOf))];
  const order=['Character','Player vs. Player','Dungeons & Raids','Kills','Deaths','Quests','Skills','Travel','Social'];
  names.sort((a,b)=>(order.indexOf(a)<0 ? 99 : order.indexOf(a))-(order.indexOf(b)<0 ? 99 : order.indexOf(b)));
  let selected=names.includes('Character') ? 'Character' : names[0];
  const live=raidElement('span',null,'activity-result-status');live.setAttribute('role','status');
  function draw() {
    for(const button of categories.children)button.setAttribute('aria-pressed',String(button.dataset.category===selected));
    const query=search.value.trim().toLowerCase();
    const matching=rows.filter(row=>categoryOf(row)===selected && (!query || [row.name,row.group,row.description].filter(Boolean).join(' ').toLowerCase().includes(query)));
    const groups=new Map();
    for(const row of matching) {if(!groups.has(row.group))groups.set(row.group,[]);groups.get(row.group).push(row);}
    results.replaceChildren();
    for(const [name,values] of groups) {
      const section=raidElement('section',null,'activity-stat-group');
      if(name.includes(' / '))section.append(raidElement('h4',name.split(' / ').at(-1)));
      const list=raidElement('dl');
      for(const row of values) {const entry=raidElement('div');entry.append(raidElement('dt',row.name),raidElement('dd',row.description || number(row.value)));list.append(entry);}
      section.append(list);results.append(section);
    }
    live.textContent=matching.length+' statistics';
    if(!matching.length)results.append(raidElement('p','No matching statistics.','activity-empty'));
  }
  for(const name of names) {
    const button=raidElement('button');button.type='button';button.dataset.category=name;
    button.append(raidElement('span',name),raidElement('span',String(rows.filter(row=>categoryOf(row)===name).length),'activity-category-count'));
    button.addEventListener('click',()=>{selected=name;draw();});categories.append(button);
  }
  search.addEventListener('input',draw);
  controls.append(categories,search);all.append(controls,results,live);body.append(all);root.append(body);draw();
  return root;
}

export function renderCharacterReputations(data) {
 const root=raidElement('div',null,'character-reputations');
 if(!Array.isArray(data) || !data.length) {root.append(raidElement('p',data ? 'No faction reputations reported.' : 'Reputation data is unavailable.','character-data-note'));return root;}
 for(const item of data) {
  const row=raidElement('div',null,'character-reputation-row');
  row.dataset.tier=String(item.tier);
  const heading=raidElement('div',null,'character-reputation-heading');
  heading.append(raidElement('strong',item.name),raidElement('span',item.standing));
  row.append(heading);
  if(item.max>0 && item.value!=null) {
   const bar=raidElement('progress');bar.max=item.max;bar.value=Math.min(item.max,Math.max(0,item.value));bar.setAttribute('aria-label',item.name+': '+item.standing+', '+item.value+' of '+item.max);
   row.append(bar,raidElement('small',item.value.toLocaleString()+' / '+item.max.toLocaleString()));
  }
  root.append(row);
 }
 return root;
}

export function characterSectionIcon(name) {
 const icons = {Gear:['shield','primary'],Talents:['wand','purple'],Professions:['flask','purple'],Reputation:['users','primary'],Achievements:['trophy','warning'],Activity:['script','warning'],'Raid Readiness':['shield-check','danger'],Stats:['chart-line','success']};
 const [symbol,color] = icons[name] ?? icons.Gear;
 const icon = tablerIcon(symbol,'character-section-icon');icon.style.color='var(--theme-'+color+')';return icon;
}
