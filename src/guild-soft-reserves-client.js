export async function renderGuildSoftReserves(root,isCurrent) {
  const node=(tag,text,cls)=>raidElement(tag,text,cls);
  const detailRoot=node('div',null,'guild-sr-detail');
  detailRoot.hidden=true;
  const createRoot=node('div',null,'guild-sr-create');
  createRoot.hidden=true;
  const panel=node('section',null,'raid-card guild-sr-panel');
  const heading=node('div',null,'guild-sr-heading');
  const intro=node('div');intro.append(node('h3','Reserve sheets'),node('p','Drafts and published sheets from guild members and guests. Draft contents remain private.'));
  const create=node('button','Create reserve sheet','raid-primary');create.type='button';
  heading.append(intro,create);panel.append(heading);
  const controls=node('div',null,'guild-sr-filters');
  const search=node('input');search.type='search';search.placeholder='Search title, player, item, boss or date';search.setAttribute('aria-label','Search reserve sheets');
  function select(label,options){const el=node('select');el.setAttribute('aria-label',label);for(const [value,text] of options)el.append(new Option(text,value));return el;}
  const stages=select('Filter sheet stage',[['','All stages'],['draft','Draft'],['open','Open'],['locked','Locked']]);
  const period=select('Filter raid period',[['','All dates'],['current','Current'],['past','Past'],['undated','No date']]);
  const raids=select('Filter raid',[['','All raids']]);
  const onlyMine=node('label',null,'guild-sr-mine');const checkbox=node('input');checkbox.type='checkbox';onlyMine.append(checkbox,document.createTextNode(' My reserves'));
  controls.append(search,stages,period,raids,onlyMine);panel.append(controls);
  const status=node('p','Loading reserve sheets…','guild-sr-status');status.setAttribute('role','status');panel.append(status);
  const list=node('div',null,'guild-sr-list');panel.append(list);root.append(panel);
  const lootPanel=node('section',null,'raid-card guild-sr-panel');
  const lootHeading=node('h3','Received loot');lootPanel.append(lootHeading,node('p','Loot linked to your Guild Hall characters, and awards on sheets you organize.'));
  const lootSearch=node('input');lootSearch.type='search';lootSearch.placeholder='Search character, item or raid';lootSearch.setAttribute('aria-label','Search received loot');
  const lootFilter=select('Filter loot linkage',[['','All awards'],['linked','Linked'],['unlinked','Unlinked']]);
  const lootControls=node('div',null,'guild-sr-filters');lootControls.append(lootSearch,lootFilter);
  const lootList=node('div',null,'guild-sr-list');lootPanel.append(lootControls,lootList);root.append(lootPanel);
  root.append(createRoot,detailRoot);
  const refresh=node('button','Refresh');refresh.type='button';heading.append(refresh);
  let data;
  const normalized=value=>String(value??'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'');
  const matches=(query,text)=>normalized(query).trim().split(/\s+/).every(term=>normalized(text).includes(term));
  function badge(text,kind){return node('span',text,'guild-sr-badge '+kind);}
  function link(text,href){const a=node('a',text,'guild-sr-action');a.href=href;return a;}
  function action(text,fn,cls='guild-sr-action'){const b=node('button',text,cls);b.type='button';b.onclick=fn;return b;}
  function detailAction(text,s,character=null){return action(text,()=>openDetail(s.id,character));}
  function itemChip(item) {
    const chip=node('span',item.name,'guild-sr-item q'+(item.quality??0));chip.title=item.boss||item.name;
    if(item.icon){const img=node('img');img.width=22;img.height=22;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.src='https://wow.zamimg.com/images/wow/icons/small/'+encodeURIComponent(item.icon)+'.jpg';img.onerror=()=>img.remove();chip.prepend(img);}
    return chip;
  }
  function render(){
    if(!data||!isCurrent())return;
    const rows=data.sheets.filter(s=>(!stages.value||s.state===stages.value)&&(!raids.value||s.instance===raids.value)&&
      (!period.value||(period.value==='past'?s.past:period.value==='undated'?!s.raidDate:!s.past&&!!s.raidDate))&&
      (!checkbox.checked||s.organizer||s.players.some(p=>p.own||p.linked))&&matches(search.value,[s.title,s.raid,s.raidDate,s.state,...s.players.flatMap(p=>[p.name,...(p.picks??[]).flatMap(i=>[i.name,i.boss,i.id])])].join(' ')));
    status.textContent=rows.length+' / '+data.sheets.length+' sheets';
    list.replaceChildren();
    for(const s of rows){
      const row=node('article',null,'guild-sr-row');const main=node('div');
      main.append(node('strong',s.title),node('small',[s.raid,s.raidDate||'Date not set',s.state==='draft'?'Unpublished':s.count+' raiders'].join(' · ')));
      const badges=node('div',null,'guild-sr-badges');badges.append(badge(s.state[0].toUpperCase()+s.state.slice(1),s.state));
      if(s.past)badges.append(badge('Past','past'));
      if(s.guest)badges.append(badge('Guest','guest'));
      if(s.organizer)badges.append(badge('Organizer','organizer'));
      const actions=node('div',null,'guild-sr-actions');
      if(s.state==='draft'){if(s.organizer)actions.append(detailAction('Edit draft',s));else actions.append(node('small','Private draft'));}
      else{
        actions.append(detailAction('View',s));
        if(s.editable) {
          const own=s.players.filter(p=>p.editable);
          for(const p of own)actions.append(detailAction('Edit '+p.name,s,p.name.normalize('NFC').toLowerCase().trim().replace(/[\s-]+/g,'-')));
          if(!own.length)actions.append(detailAction('Reserve items',s));
          if(s.organizer)actions.append(detailAction('Manage',s));
        }else if(s.organizer)actions.append(detailAction('Manage loot',s));
      }
      row.append(main,badges,actions);
      const mine=s.players.filter(p=>p.own||p.linked);
      if(mine.length){
        const detail=node('div',null,'guild-sr-my-picks');
        for(const p of mine){
          const line=node('div');line.append(node('strong',p.name+' '));
          for(const item of p.picks??[])line.append(itemChip(item));
          if(p.picks===null)line.append(node('small','Hidden picks'));
          if(p.linked&&!p.own)line.append(node('small','Use your private edit link and save while signed in to link this reservation.'));
          detail.append(line);
        }row.append(detail);
      }
      list.append(row);
    }
    if(!rows.length)list.append(node('p','No reserve sheets match your filters.'));
    renderLoot();
  }
  function renderLoot(){
    if(!data||!isCurrent())return;
    const loot=data.loot.filter(a=>(!lootFilter.value||(lootFilter.value==='linked'?a.slug:!a.slug))&&matches(lootSearch.value,[a.item.name,a.recipient,a.character,a.raid,a.raidDate].join(' ')));
    lootList.replaceChildren();
    for(const a of loot){
      const row=node('article',null,'guild-sr-row');const detail=node('div');detail.append(itemChip(a.item),node('small',[a.raid,a.raidDate||a.awardedAt].filter(Boolean).join(' · ')));
      const char=node('div');char.append(node('strong',a.character||a.recipient),badge(a.slug?'Linked':'Unlinked',a.slug?'open':'draft'));
      row.append(detail,char);
      if(a.organizer)row.append(action('Link / review',()=>openDetail(a.sheet)));
      lootList.append(row);
    }
    if(!loot.length)lootList.append(node('p','No matching received loot. Organizers can import Gargul awards and match them to characters on a sheet.'));
  }
  let detailGeneration=0, detailId=null;
  function setSheetRoute(id) {
    const url=new URL(location.href);
    if(id)url.searchParams.set('sheet',id);else url.searchParams.delete('sheet');
    history.replaceState(null,'',url);
  }
  function showList(){
    detailGeneration++;detailId=null;detailRoot.hidden=createRoot.hidden=true;
    detailRoot.replaceChildren();createRoot.replaceChildren();panel.hidden=lootPanel.hidden=false;setSheetRoute(null);load();
  }
  function createSheet() {
    if(!data)return;
    detailGeneration++;panel.hidden=lootPanel.hidden=detailRoot.hidden=true;createRoot.hidden=false;createRoot.replaceChildren();
    const form=node('form',null,'raid-card guild-sr-panel');const header=node('div',null,'guild-sr-heading');header.append(node('h3','Create reserve sheet'),action('Back to sheets',showList));form.append(header);
    const fields=node('div',null,'guild-sr-filters');
    const raid=select('Raid',Object.entries(data.raids).map(([id,r])=>[id,r.name]));
    const date=node('input');date.type='date';date.required=true;date.value=data.today;date.setAttribute('aria-label','Raid date');
    const title=node('input');title.placeholder='Raid name-date';title.maxLength=80;title.setAttribute('aria-label','Sheet name');
    const limit=select('Picks per player',[1,2,3,4,5].map(n=>[String(n),n+' SR']));limit.value='2';
    const label=node('p','Choose the raid, date and number of reserves. Draft contents remain private.');
    const submit=node('button','Create draft','raid-primary');submit.type='submit';
    const message=node('p');
    fields.append(raid,date,title,limit);form.append(label,fields,submit,message);createRoot.append(form);
    form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;
      try{const {id}=await guildRequest('/api/soft-reserve?guildHall=1',{action:'create',instance:raid.value,raidDate:date.value,title:title.value.trim()||undefined,limit:Number(limit.value)});await openDetail(id);}
      catch(err){message.textContent=err.message;submit.disabled=false;}
    };
  }
  async function openDetail(id,preferred=null) {
    const generation=++detailGeneration;detailId=id;setSheetRoute(id);
    panel.hidden=lootPanel.hidden=createRoot.hidden=true;detailRoot.hidden=false;detailRoot.replaceChildren();
    const detail=node('section',null,'raid-card guild-sr-panel');detailRoot.append(detail);detail.append(node('p','Loading reserve sheet…'));
    const characterList=data?.characters??[];
    const summary=data?.sheets.find(s=>s.id===id);
    const initial=preferred||characterList.find(c=>summary?.players?.some(p=>p.own&&p.name.toLowerCase()===c.name.toLowerCase()))?.slug||characterList[0]?.slug||'';
    const request=(params,body)=>guildRequest('/api/soft-reserve/'+id+'?guildHall=1'+(params?'&character='+encodeURIComponent(params):''),body);
    try{
      const sheet=await request(initial);
      if(generation!==detailGeneration||!isCurrent())return;
      detail.replaceChildren();
      const header=node('div',null,'guild-sr-heading'),intro=node('div');
      intro.append(node('h3',sheet.title),node('p',[sheet.raid,sheet.raidDate||'Date not set',sheet.limit+' SR per player',sheet.players.length+' raiders'].join(' · ')));
      const tags=node('div',null,'guild-sr-badges');tags.append(badge(sheet.state[0].toUpperCase()+sheet.state.slice(1),sheet.state));if(sheet.past)tags.append(badge('Past · read only','past'));
      header.append(intro,tags,action('Back to sheets',showList),link('Public sheet','/soft-reserve/'+id));detail.append(header);
      const note=node('p');note.setAttribute('role','status');detail.append(note);
      const mine=sheet.players.find(p=>p.mine);
      const draft=sheet.state==='draft',past=sheet.past,organizer=sheet.owner;
      const chosen=characterList.find(c=>c.slug===initial);
      const sameName=sheet.players.find(p=>chosen&&p.name.toLowerCase()===chosen.name.toLowerCase());
      const edit=(!past&&sheet.state==='open'&&!!chosen&&(!sameName||mine?.name===sameName.name)) || (!past&&draft&&organizer);
      const selected=new Set(draft?sheet.hard:(mine?.picks??[]));
      const catalog=new Map(sheet.items.map(row=>[row[0],row])), claimed=new Map();
      for(const p of sheet.players)for(const pick of p.picks??[]){if(!claimed.has(pick))claimed.set(pick,[]);claimed.get(pick).push(p.name);}
      if(!draft){
        const ownControls=node('div',null,'guild-sr-filters');
        const character=select('Your linked character',[['','Choose your character'],...characterList.map(c=>[c.slug,c.name])]);character.value=initial;
        character.onchange=()=>openDetail(id,character.value);
        ownControls.append(node('strong','Your character'),character);
        if(!characterList.length)ownControls.append(node('small','Link a character under My characters to edit in Guild Hall.'));
        if(sameName&&!mine)ownControls.append(node('small','This is an older private-link reservation. Open its original edit link while signed in and save to link it.'));
        detail.append(ownControls);
      }
      if(organizer&&!past&&!draft){
        const lock=action(sheet.state==='locked'?'Reopen reserves':'Lock reserves',async()=>{
          if(!await showSolsticeDialog({title:sheet.state==='locked'?'Reopen reserves?':'Lock reserves?',message:'This changes whether raiders can update their picks.',confirmLabel:'Confirm'}))return;
          try{await request(initial,{action:sheet.state==='locked'?'reopen':'lock',revision:sheet.revision});await openDetail(id,initial);}catch(e){note.textContent=e.message;}
        });detail.append(lock);
      }
      const filterbar=node('div',null,'guild-sr-filters'),query=node('input');query.type='search';query.placeholder='Search item, boss or raider';query.setAttribute('aria-label','Search raid loot');
      const bosses=select('Filter loot by boss',[['','All bosses'],...[...new Set(sheet.items.map(i=>i[2]))].map(b=>[b,b])]);
      const status=select('Filter loot status',[['','All items'],['reserved','Reserved'],['hard','Hard reserves'],['available','Available']]);
      filterbar.append(query,bosses,status);detail.append(node('h3',draft?'Hard reserves':'Raid loot'),filterbar);
      const items=node('div',null,'guild-sr-list guild-sr-detail-items');detail.append(items);
      const picks=node('div',null,'guild-sr-my-picks');detail.append(picks);
      const submit=action(draft?'Save draft':'Save my reserves',async()=>{
        submit.disabled=true;
        try{
          if(draft)await request(initial,{action:'draft',revision:sheet.revision,items:[...selected]});
          else await request(initial,{action:'save',name:mine?.name||chosen?.name,revision:mine?.revision||0,items:[...selected]});
          await openDetail(id,initial);
        }catch(e){note.textContent=e.message;submit.disabled=false;}
      },'raid-primary');
      const publish=draft?action('Publish',async()=>{
        if(!await showSolsticeDialog({title:'Publish this sheet?',message:'Anyone with the raid link can make reserves until the raid date passes.',confirmLabel:'Publish'}))return;
        try{await request(initial,{action:'open',revision:sheet.revision,items:[...selected]});await openDetail(id,initial);}catch(e){note.textContent=e.message;}
      },'raid-primary'):null;
      if(edit){const buttons=node('div',null,'guild-sr-actions');buttons.append(submit);if(publish)buttons.append(publish);detail.append(buttons);}
      function drawItems(){
        items.replaceChildren();
        const filtered=sheet.items.filter(row=>(!bosses.value||row[2]===bosses.value)&&(!status.value||
          (status.value==='reserved'?claimed.has(row[0]):status.value==='hard'?sheet.hard.includes(row[0]):!claimed.has(row[0])&&!sheet.hard.includes(row[0])))&&matches(query.value,[row[1],row[2],row[0],...(claimed.get(row[0])??[])].join(' ')));
        for(const row of filtered){
          const entry=node('article',null,'guild-sr-row'),info=node('div');
          info.append(itemChip({id:row[0],name:row[1],boss:row[2],quality:row[6],icon:row[7]}),node('small',row[2]));
          const who=node('div');if(sheet.hard.includes(row[0])&&!draft)who.append(badge('HR','locked'));else who.append(node('small',(claimed.get(row[0])??[]).join(', ')||'Available'));
          const buttons=node('div',null,'guild-sr-actions');
          if(edit&&(draft||!sheet.hard.includes(row[0]))){const chosenItem=selected.has(row[0]);const b=action(chosenItem?'Remove':draft?'HR':'SR',()=>{if(chosenItem)selected.delete(row[0]);else if(draft||selected.size<sheet.limit)selected.add(row[0]);drawItems();});b.setAttribute('aria-pressed',String(chosenItem));b.disabled=!chosenItem&&!draft&&selected.size>=sheet.limit;buttons.append(b);}
          entry.append(info,who,buttons);items.append(entry);
        }
        if(!filtered.length)items.append(node('p','No matching drops.'));
        picks.replaceChildren(node('strong',draft?'Selected hard reserves': 'Your selected items'));for(const item of selected){const row=catalog.get(item);if(row)picks.append(itemChip({id:item,name:row[1],icon:row[7],quality:row[6],boss:row[2]}));}
        submit.disabled=!draft&&!selected.size;
      }
      query.oninput=drawItems;bosses.onchange=status.onchange=drawItems;drawItems();
      if(!draft){
        const roster=node('div',null,'guild-sr-list');detail.append(node('h3','Raiders'),roster);
        for(const p of sheet.players){const row=node('article',null,'guild-sr-row');row.append(node('strong',p.name+(p.mine?' · You':'')),node('small',[p.spec,p.className].filter(Boolean).join(' ')));const choices=node('div',null,'guild-sr-my-picks');for(const id of p.picks??[]){const item=catalog.get(id);if(item)choices.append(itemChip({id,name:item[1],boss:item[2],quality:item[6],icon:item[7]}));}if(p.picks===null)choices.append(node('small','Hidden picks'));row.append(choices);roster.append(row);}
      }
      if(organizer&&!draft){
        const awardPanel=node('section',null,'raid-card guild-sr-panel');awardPanel.append(node('h3','Received loot'),node('p','Import Gargul awards and link the recipients to guild characters.'));
        const textarea=node('textarea');textarea.rows=4;textarea.placeholder='Paste Gargul export';textarea.setAttribute('aria-label','Gargul export');
        const file=node('input');file.type='file';file.accept='.csv,.txt,.json,.tsv';file.setAttribute('aria-label','Upload Gargul export');file.onchange=async()=>{const f=file.files[0];if(f&&f.size<=100000)textarea.value=await f.text();};
        const preview=node('div'),awards=node('div',null,'guild-sr-list');
        async function loadAwards(){try{const values=await request(initial,{action:'awards'});if(generation!==detailGeneration)return;awards.replaceChildren();for(const a of values.awards){const row=node('div',null,'guild-sr-row'),item=catalog.get(a.item_id);row.append(node('strong',item?.[1]||'Item #'+a.item_id),node('span',a.recipient));const choices=select('Guild character for '+a.recipient,[['','Unlinked'],...values.characters.map(c=>[c.slug,c.name])]);choices.value=a.character_slug||'';choices.onchange=async()=>{try{await request(initial,{action:'link-award',awardKey:a.award_key,slug:choices.value||null});note.textContent='Loot character saved.';}catch(e){note.textContent=e.message;await loadAwards();}};row.append(choices);awards.append(row);}if(!values.awards.length)awards.append(node('p','No awards imported.'));}catch(e){note.textContent=e.message;}}
        const inspect=action('Preview awards',async()=>{try{const text=textarea.value;const data=await request(initial,{action:'preview',text});preview.replaceChildren(...data.awards.map(a=>node('p',(catalog.get(a.item)?.[1]||'Item #'+a.item)+' → '+a.who)));preview.append(action('Import '+data.awards.length+' awards',async()=>{try{await request(initial,{action:'import',text});preview.replaceChildren();textarea.value='';file.value='';await loadAwards();}catch(e){note.textContent=e.message;}}));}catch(e){note.textContent=e.message;}});
        awardPanel.append(file,textarea,inspect,preview,awards);detailRoot.append(awardPanel);loadAwards();
      }
    }catch(e){if(generation===detailGeneration){detail.replaceChildren(node('p',e.message),action('Back to sheets',showList));}}
  }
  async function load(){
    refresh.disabled=true;
    try{
      data=await guildRequest('/api/guild-soft-reserves');
      if(!isCurrent())return;
      const old=raids.value;raids.replaceChildren(new Option('All raids',''));
      for(const [id,raid] of Object.entries(data.raids))raids.append(new Option(raid.name,id));
      raids.value=old;render();
    }catch(e){if(isCurrent())status.textContent=e.message;}
    finally{refresh.disabled=false;}
  }
  search.oninput=render;stages.onchange=period.onchange=raids.onchange=checkbox.onchange=render;
  lootSearch.oninput=renderLoot;lootFilter.onchange=renderLoot;refresh.onclick=load;create.onclick=createSheet;
  await load();
  const initialSheet=new URLSearchParams(location.search).get('sheet');if(initialSheet&&data?.sheets.some(s=>s.id===initialSheet))await openDetail(initialSheet);
}
