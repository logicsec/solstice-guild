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
          actions.append(detailAction('Reserve items',s));
          if(s.organizer)actions.append(detailAction('Manage',s));
        }else if(s.organizer)actions.append(detailAction('Manage loot',s));
      }
      row.append(main,badges,actions);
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
  let detailGeneration=0;
  function setSheetRoute(id) {
    const url=new URL(location.href);
    if(id)url.searchParams.set('sheet',id);else url.searchParams.delete('sheet');
    history.replaceState(null,'',url);
  }
  function showList(){
    detailGeneration++;detailRoot.hidden=createRoot.hidden=true;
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
    const generation=++detailGeneration;setSheetRoute(id);
    panel.hidden=lootPanel.hidden=createRoot.hidden=true;detailRoot.hidden=false;detailRoot.replaceChildren();
    const detail=node('section',null,'raid-card guild-sr-panel');detailRoot.append(detail);detail.append(node('p','Loading reserve sheet…'));
    const characterList=data?.characters??[];
    const summary=data?.sheets.find(s=>s.id===id);
    const initial=preferred||characterList.find(c=>summary?.players?.some(p=>p.own&&p.name.toLowerCase()===c.name.toLowerCase()))?.slug||characterList[0]?.slug||'';
    const controller=new AbortController();
    const observer=new MutationObserver(()=>{
      if(!detail.isConnected){
        controller.abort();
        observer.disconnect();
      }
    });
    observer.observe(document.body,{childList:true,subtree:true});
    try {
      const {mountReserves}=await import('/assets/soft-reserve.js?v=21');
      if(!isCurrent()||generation!==detailGeneration||controller.signal.aborted)return;
      detail.className='guild-sheet';
      detail.id='sr';
      detail.replaceChildren();
      const query=new URLSearchParams({guildHall:'1'});
      if(initial)query.set('character',initial);
      await mountReserves(detail,{
        id,slug:initial,characters:characterList,signal:controller.signal,
        request:body=>guildRequest('/api/soft-reserve/'+id+'?'+query,body),
        change:slug=>openDetail(id,slug),back:showList,
      });
      if(!controller.signal.aborted && !detail.querySelector('.workspace'))detail.append(action('Back to sheets',showList));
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
