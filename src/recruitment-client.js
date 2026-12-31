export function renderRecruitment(root,initial) {
  let data=initial,editing=null,busy=false;
  const el=raidElement;
  const panel=el('section',null,'raid-card armory-card recruit-manager');
  const bar=el('div',null,'recruit-bar');
  const heading=el('h3','Positions');
  const message=el('div');
  message.setAttribute('role','status');
  const rows=el('div');
  const form=el('form',null,'position-form');
  const settings=el('form',null,'recruit-settings');
  const link=el('input');
  link.type='url';
  link.placeholder='https://discord.gg/…';
  link.maxLength=200;
  const label=el('label','Discord application link');
  label.append(link);
  const description=el('input'), schedule=el('input');
  description.maxLength=200;
  schedule.maxLength=80;
  description.value=data.settings.description;
  schedule.value=data.settings.schedule;
  const intro=el('label','Public recruitment description'), times=el('label','Public raid schedule (include time zone)');
  intro.append(description); times.append(schedule);
  function button(text,onClick,primary=false) {
    const b=el('button',text,primary?'raid-primary':'');
    b.type='button';
    b.onclick=onClick;
    return b;
  }
  function submit(text) {
    const b=button(text,null,true);
    b.type='submit';
    return b;
  }
  function field(name){
    const label=el('label',name);
    const select=el('select');
    label.append(select);
    form.append(label);
    return select;
  }
  function options(select,items,chosen) {
    select.replaceChildren(...items.map(value=>new Option(value,value)));
    if(items.includes(chosen)) select.value=chosen;
  }
  const cls=field('Class'),spec=field('Specialization'),role=field('Role'),priority=field('Priority'),status=field('Status');
  options(cls,Object.keys(armorySpecs));
  options(priority,['High','Medium','Low']);
  options(status,['Open','Closed']);
  const save=submit('Save position');
  const cancel=button('Cancel',()=>{form.hidden=true;editing=null;});
  form.append(save,cancel);
  form.hidden=true;
  function roles(chosen){options(role,recruitmentRoles(cls.value,spec.value),chosen);}
  function specs(item){
    options(spec,armorySpecs[cls.value].map(([name])=>name),item?.spec);
    roles(item?.role);
  }
  cls.onchange=()=>specs();
  spec.onchange=()=>roles();
  function show(item) {
    editing=item;
    message.textContent='';
    cls.value=item?.className || 'Druid';
    specs(item);
    priority.value=item?.priority || 'Medium';
    status.value=item && !item.isOpen?'Closed':'Open';
    save.textContent=item?'Save changes':'Save position';
    form.hidden=false;
    cls.focus();
  }
  async function update(payload) {
    if(busy) return;
    busy=true;
    panel.inert=true;
    message.textContent='Saving…';
    try {
      const next=await guildRequest('/api/recruitment',payload);
      if(payload.action==='settings')link.value=next.settings.discord;
      else {
        next.settings=data.settings;
        editing=null;
        form.hidden=true;
      }
      data=next;
      draw();
      message.textContent='Saved. The homepage reflects your changes.';
    } catch(error) { message.textContent=error.message; }
    finally {busy=false;panel.inert=false;}
  }
  form.onsubmit=e=>{
    e.preventDefault();
    update({action:editing?'edit':'add',id:editing?.id,revision:editing?.revision,className:cls.value,spec:spec.value,role:role.value,priority:priority.value,isOpen:status.value==='Open'});
  };
  settings.onsubmit=e=>{
    e.preventDefault();
    update({action:'settings',discord:link.value.trim(),description:description.value.trim(),schedule:schedule.value.trim(),revision:data.settings.revision});
  };
  link.value=data.settings.discord;
  settings.append(intro,times,label,submit('Save settings'));
  const preview=el('a','View homepage ↗');
  preview.href='/';preview.target='_blank';preview.rel='noopener';
  bar.append(heading,preview,button('Add position',()=>show(null),true));
  panel.append(bar,form,message,rows,settings,el('small','Use a public Discord invite or channel URL. Leave blank to hide the application link.'));
  function draw(){
    const count=data.listings.filter(row=>row.isOpen).length;
    heading.textContent='Positions · '+count+' open';
    rows.replaceChildren();
    if(!count)rows.append(el('p','The homepage shows recruitment as closed until a position opens.'));
    for(const item of data.listings){
      const row=el('div',null,'recruit-row');
      const name=el('div');
      name.append(el('strong',item.spec+' '+item.className),el('small',item.role+' · '+item.priority+' priority'));
      const id=item.id,revision=item.revision;
      const state=el('span',item.isOpen?'Open':'Closed');
      if(item.isOpen)state.className='recruit-open';
      const actions=el('div',null,'position-actions');
      actions.append(button('Edit',()=>show(item)),
        button(item.isOpen?'Close':'Reopen',()=>update({action:'toggle',id,revision,isOpen:!item.isOpen})),
        button('Remove',async()=>{
          if(await showSolsticeDialog({title:'Remove position?',message:'Remove '+item.spec+' '+item.className+' ('+item.role+') from recruitment?',confirmLabel:'Remove',danger:true}))
            update({action:'remove',id,revision});
        }));
      row.append(guildIcon('class',item.className),name,state,actions);
      rows.append(row);
    }
  }
  draw();
  root.replaceChildren(panel);
}
