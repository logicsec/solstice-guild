import { showSolsticeDialog } from './solstice-dialog.js?v=1';
import { tablerIcon } from './icons.js?v=theme-3';
import { gearItems, itemFitsSlot } from './gear-items.js';
// Shirt and tabard are cosmetic and aren't part of a saved build.
const columns={
 gearLeft:['Head','Neck','Shoulder','Back','Chest','Wrist'],
 gearRight:['Hands','Waist','Legs','Feet','Finger 1','Finger 2','Trinket 1','Trinket 2'],
 gearWeapons:['Main Hand','Off Hand','Ranged']
};
const slots=Object.values(columns).flat();
const isPublic=!!document.getElementById('planName');
const $=id=>document.getElementById(id);
let plannerCharacters=[],builds=[],current=null,catalog=gearItems,draft=new Map(),editingSlot=null,loading=false,loadVersion=0;
const colors={2:'var(--theme-success-text-emphasis)',3:'var(--item-rare,#7ba7df)',4:'var(--theme-purple-text-emphasis)',5:'var(--theme-warning-text-emphasis)'};
const statLabels={0:'Strength',1:'Agility',2:'Stamina',3:'Intellect',4:'Healing power',5:'Spell damage',13:'Spirit',14:'Attack power',17:'Hit rating',18:'Crit rating',19:'Haste rating',22:'Defense rating',27:'Armor',29:'Health',30:'Mana',31:'Mana per 5 sec'};
const api=async(data,query='')=>{const r=await fetch('/api/gear-planner'+query,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:undefined);const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j};
function element(tag,text,className){const node=document.createElement(tag);if(text!=null)node.textContent=text;if(className)node.className=className;return node}
function message(s){if(isPublic){$('planStatus').textContent=s;return;}$('plannerStatus').textContent=s}
function icon(item){const tile=element('span',null,'gear-icon');tile.append(tablerIcon('package'));if(item?.icon&&/^[a-z0-9_]+$/i.test(item.icon)){const img=element('img');img.src='https://wow.zamimg.com/images/wow/icons/medium/'+item.icon+'.jpg';img.alt='';img.className='gear-icon';img.loading='lazy';img.addEventListener('error',()=>img.replaceWith(tile),{once:true});return img}return tile}
function updateCharacterReturn(){
 const link=$('plannerCharacterReturn'),name=$('character').value;
 if(!link)return;
 link.hidden=!name;if(!name)return;
 const character=plannerCharacters.find(item=>item.name===name);
 const params=new URLSearchParams({character:name});
 if(character?.armorySlug)params.set('name',character.armorySlug);
 link.href='/character?'+params;link.textContent='Return to '+name;
}
// Show only the linked character's current appearance. Planned items have no display IDs.
async function loadPreview(name){
 const preview=$('gearPreview');
 preview.hidden=true;
 preview.replaceChildren();
 const slug=plannerCharacters.find(c=>c.name===name)?.armorySlug;
 if(!slug)return;
 const version=loadVersion;
 try{
  const response=await fetch('/api/armory?name='+encodeURIComponent(slug)+'&region=us');
  if(!response.ok)return;
  const {character}=await response.json();
  const src=character?.render||character?.portrait;
  if(!src||version!==loadVersion)return;
  const image=element('img');
  image.alt=name+' in currently equipped gear';
  if(character.renderStyle==='main-raw')image.className='character-model-raw';
  image.src=src;
  await image.decode();
  if(version!==loadVersion)return;
  preview.replaceChildren(image,element('span',name+' · Current gear','preview-caption'));
  preview.hidden=false;
 }catch{ /* Keep the equipment totals in the center if the Armory is unavailable. */ }
}
function draw(){
 if(!isPublic)updateCharacterReturn();
 const lookup=new Map(catalog.map(item=>[item.id,item]));
 for(const [id,group] of Object.entries(columns)){
  const column=$(id);
  column.replaceChildren();
  for(const slot of group){
   const item=draft.get(slot),details=lookup.get(item?.item_id);
   const box=element('button',null,'gear-slot character-slot-button');
   box.type='button';
   box.dataset.slot=slot;
   const title=item?.item_name||(item?'Item '+item.item_id:slot);
   box.setAttribute('aria-label',slot+': '+(item?title:'Choose item')+(item?.acquired?', acquired':''));
   if(colors[details?.quality])box.style.setProperty('--gear-quality',colors[details.quality]);
   const tile=element('span',null,'character-slot-icon');
   tile.append(item?icon(details):tablerIcon('plus'));
   const copy=element('span',null,'character-slot-copy');
   copy.append(element('strong',title));
   if(item){
    copy.append(element('small',[slot,details?.ilvl?'iLvl '+details.ilvl:'',item.priority].filter(Boolean).join(' · ')));
    if(details?.source)copy.append(element('small',details.source));
    if(item.acquired)copy.append(element('small','Acquired','gear-state'));
   }else copy.append(element('small','Choose item'));
   box.append(tile,copy);
   box.addEventListener('click',()=>openPicker(slot));
   column.append(box);
  }
 }
 const chosen=[...draft.values()];$('buildSummary').replaceChildren();
 for(const [label,value] of [['Slots planned',chosen.length+' / '+slots.length],['Acquired',chosen.filter(item=>item.acquired).length],['BiS targets',chosen.filter(item=>item.priority==='BiS').length]]){const cell=element('div');cell.append(element('strong',value),element('span',label,'muted'));$('buildSummary').append(cell)}
 const stats={};let unknown=0;
 for(const item of chosen){const data=lookup.get(item.item_id);if(!data)unknown++;for(const [key,value] of Object.entries(data?.stats??{})){if(Number.isFinite(value))stats[key]=(stats[key]||0)+value}}
 $('gearStats').replaceChildren();
 for(const [key,label] of Object.entries(statLabels)){if(!stats[key])continue;const row=element('div');row.append(element('span',label),element('strong',new Intl.NumberFormat().format(stats[key])));$('gearStats').append(row)}
 if(!$('gearStats').children.length)$('gearStats').append(element('p','Select gear to see equipment totals.','muted'));
 if(unknown)$('gearStats').append(element('p',unknown+' item(s) missing from catalog totals.','muted'));
 $('equipmentTitle').textContent=$(isPublic?'planName':'title').value.trim()||'Target Gear';
}
function openPicker(slot){editingSlot=slot;const item=draft.get(slot);$('pickerTitle').textContent=slot;$('itemSearch').value='';$('manualId').value=item?.item_id||'';$('manualName').value=item?.item_name||'';$('itemPriority').value=item?.priority||'Upgrade';$('itemAcquired').checked=!!item?.acquired;$('pickerError').textContent='';$('removeItem').disabled=!item;renderPicker();$('itemPicker').showModal();$('itemSearch').focus()}
function renderPicker(){
 const query=$('itemSearch').value.trim().toLowerCase(),armor=$('armorFilter').value,quality=$('qualityFilter').value,phase=$('phaseFilter').value;
 const items=catalog.filter(item=>itemFitsSlot(item,editingSlot)&&(!phase||(item.phase||1)<=Number(phase))&&(!query||item.name.toLowerCase().includes(query)||String(item.id)===query)&&(!armor||item.armorType===Number(armor))&&(!quality||item.quality===Number(quality))).sort((a,b)=>(b.ilvl-a.ilvl)||a.name.localeCompare(b.name));
 $('pickerCount').textContent=items.length+' matching items · Highest item level first'+(items.length>150?' · Showing first 150; search to narrow results.':'');
 $('pickerResults').replaceChildren();
 for(const item of items.slice(0,150)){
  const button=element('button',null,'picker-row');button.type='button';button.style.setProperty('--item-color',colors[item.quality]||'var(--ink)');
  const copy=element('span');copy.append(element('strong',item.name),element('small',(['','Cloth','Leather','Mail','Plate'][item.armorType]||'Equipment')+' · Requires level '+(item.reqLvl||1)));
  button.append(icon(item),copy,element('span',item.ilvl||'—'),element('span',item.source||'Source not listed','item-source'));
  button.addEventListener('click',()=>applyItem(item.id,item.name));$('pickerResults').append(button);
 }
 if(!items.length)$('pickerResults').append(element('p','No matching items. Adjust the filters or enter an item ID below.','muted'));
 $('pickerResults').scrollTop=0;
}
function applyItem(id,name){
 const catalogItem=catalog.find(item=>item.id===id);
 if(catalogItem&&!itemFitsSlot(catalogItem,editingSlot)){$('pickerError').textContent='That item cannot be equipped in this slot.';return}
 if(editingSlot==='Off Hand'&&catalog.find(item=>item.id===draft.get('Main Hand')?.item_id)?.handType===4){$('pickerError').textContent='Choose a one-handed main hand before adding an off-hand item.';$('pickerError').closest('details').open=true;return}
 const item={slot:editingSlot,item_id:id,item_name:name,priority:$('itemPriority').value,acquired:$('itemAcquired').checked};
 if(catalogItem?.unique){for(const [slot,chosen] of draft){if(slot!==editingSlot&&chosen.item_id===id){$('pickerError').textContent='This unique item is already planned in '+slot+'.';$('pickerError').closest('details').open=true;return}}}
 draft.set(editingSlot,item);
 if(editingSlot==='Main Hand'&&catalogItem?.handType===4)draft.delete('Off Hand');
 $('itemPicker').close();draw();message('Unsaved changes. Save the build to keep this plan.');
}
for(const id of ['itemSearch','armorFilter','qualityFilter','phaseFilter'])$(id).addEventListener(id==='itemSearch'?'input':'change',renderPicker);
$('closePicker').addEventListener('click',()=>$('itemPicker').close());
$('removeItem').addEventListener('click',()=>{draft.delete(editingSlot);$('itemPicker').close();draw();message('Unsaved changes. Save the build to keep this plan.')});
$('manualApply').addEventListener('click',()=>{const id=Number($('manualId').value);if(!Number.isSafeInteger(id)||id<1||id>99999999){$('pickerError').textContent='Enter a valid item ID.';return}const known=catalog.find(item=>item.id===id);applyItem(id,known?.name||$('manualName').value.trim())});
$('itemPriority').addEventListener('change',updateOptions);$('itemAcquired').addEventListener('change',updateOptions);
function updateOptions(){const item=draft.get(editingSlot);if(item){item.priority=$('itemPriority').value;item.acquired=$('itemAcquired').checked;draw();message('Unsaved changes. Save the build to keep this plan.')}}
function selected(){return builds.find(b=>b.id===$('build').value)||null}
function choose(){current=selected();draft=new Map((current?.items??[]).map(item=>[item.slot,{...item,acquired:!!item.acquired}]));$('title').value=current?.title||'';$('spec').value=current?.spec||'';draw()}
async function load(){const version=++loadVersion,character=$('character').value;loadPreview(character);loading=true;$('save').disabled=true;try{if(!character){builds=[];current=null;draft.clear();$('build').replaceChildren(new Option('New build',''));draw();return}const data=await api(null,'?character='+encodeURIComponent(character));if(version!==loadVersion)return;builds=data.builds;$('build').replaceChildren(new Option('New build',''));for(const b of builds)$('build').add(new Option((b.is_active?'★ ':'')+b.title,b.id));$('build').value=builds[0]?.id||'';choose()}finally{if(version===loadVersion){loading=false;$('save').disabled=!$('character').value}}}
if(isPublic){
 const {planControls}=await import('./public-plans.js');
 planControls('gear',()=>({spec:$('spec').value,items:[...draft.values()]}),plan=>{
   if(plan && (!Array.isArray(plan.items)||plan.items.length>slots.length))throw Error('Invalid build.');
   const items=(plan?.items||[]).map(item=>{
     if(!slots.includes(item.slot)||!Number.isSafeInteger(item.item_id)||item.item_id<1||item.item_id>99999999)throw Error('Invalid item.');
     return [item.slot,{slot:item.slot,item_id:item.item_id,item_name:String(item.item_name||'').slice(0,120),priority:['BiS','Upgrade','Optional'].includes(item.priority)?item.priority:'Upgrade',acquired:!!item.acquired}];
   });
   draft=new Map(items);$('spec').value=String(plan?.spec||'').slice(0,40);draw();
 });
 $('planName').oninput=draw;
 $('catalogStatus').textContent='WoWSims Forever · '+catalog.length.toLocaleString()+' items';
}else{
$('character').addEventListener('change',()=>{document.dispatchEvent(new CustomEvent('guild-character-selected',{detail:{name:$('character').value}}));load().catch(e=>message(e.message))});
document.addEventListener('guild-character-change',event=>{const name=event.detail.name;if ([...$('character').options].some(option=>option.value === name) && $('character').value !== name) {$('character').value=name;load().catch(e=>message(e.message));}});$('build').addEventListener('change',choose);$('title').addEventListener('input',()=>$('equipmentTitle').textContent=$(isPublic?'planName':'title').value.trim()||'Target Gear');
$('save').addEventListener('click',async()=>{
 if(loading)return;
 $('save').disabled=true;
 try{const wasNew=!current;const result=await api({action:'save',id:current?.id,character:$('character').value,title:$('title').value,spec:$('spec').value,items:[...draft.values()]});if(wasNew)await api({action:'activate',id:result.id});await load();$('build').value=result.id;choose();message(wasNew?'Build saved and set active.':'Build saved.')}catch(e){message(e.message)}finally{$('save').disabled=!$('character').value}
});
for(const action of ['activate','delete'])$(action).addEventListener('click',async()=>{
 if(!current)return message('Select a saved build first.');
 const build=current;
 if(action==='delete'&&!await showSolsticeDialog({
  title:'Delete build?', message:'“'+build.title+'” will be removed from your saved gear builds.',
  confirmLabel:'Delete build', danger:true,
 }))return;
 try{await api({action,id:build.id});await load();message(action==='activate'?'Active build updated.':'Build deleted.')}
 catch(error){message(error.message);}
});
async function refreshCatalog(){try{const data=await api(null,'?catalog=1');if(!Array.isArray(data.items)||!data.items.length)throw Error('Empty catalog');catalog=data.items;$('catalogStatus').textContent=data.fresh?'WoWSims Forever · '+catalog.length.toLocaleString()+' items · Checked just now':data.source+' · Live refresh unavailable; using saved item data.';draw();if($('itemPicker').open)renderPicker()}catch{$('catalogStatus').textContent='WoWSims refresh unavailable · Using bundled item data.'}}
refreshCatalog();
(async()=>{try{draw();const r=await fetch('/api/raid-characters');if(!r.ok)throw Error('Could not load your characters');const data=await r.json();plannerCharacters=[...(data.signupCharacters||[]),...(data.characters||[])];const names=new Set(plannerCharacters.map(x=>x.name).filter(Boolean));$('character').replaceChildren(new Option('Select character',''));for(const name of [...names].sort())$('character').add(new Option(name,name));if(names.size){const requested=new URLSearchParams(location.search).get('character')||document.getElementById('guildCharacter')?.value||(()=>{try{return solsticeLocalPreferences.getItem('solstice-active-character')}catch{return null}})();$('character').value=[...names].find(n=>n.toLowerCase()===requested?.toLowerCase())||[...names].sort()[0];await load()}else{message('Add or link a character in Guild Hall first.');$('save').disabled=true}}catch(e){message(e.message)}})();
const raidId=new URLSearchParams(location.search).get('raid');
if(raidId){
 $('raidPlanning').hidden=false;
 api(null,'?raid='+encodeURIComponent(raidId)).then(data=>{
  const root=$('raidPlanningResults');root.replaceChildren();
  if(!data.items.length){root.textContent='No active gear targets from confirmed raiders yet.';return}
  const grouped=new Map();
  for(const item of data.items){const key=item.item_id+'|'+item.item_name;const group=grouped.get(key)||[];group.push(item);grouped.set(key,group)}
  for(const [key,items] of grouped){
   const box=document.createElement('div');box.className='slot';box.style.marginBottom='10px';
   const name=document.createElement('strong');name.textContent=items[0].item_name||'Item '+items[0].item_id;
   const link=document.createElement('a');link.href='https://www.wowhead.com/forever/item='+items[0].item_id;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Wowhead';
   const status=document.createElement('p');status.className='muted';status.textContent=items.some(x=>x.onLootTable)?'On raid loot table':'Not on this raid loot table';
   box.append(name,link,status);
   for(const item of items){const p=document.createElement('p');p.textContent=item.character+' · '+item.class_name+' · '+item.priority+(item.acquired?' · Acquired':'')+(item.reserved?' · Reserved':'');box.append(p)}
   root.append(box);
  }
 }).catch(e=>{$('raidPlanningResults').textContent=e.message});
}

}
