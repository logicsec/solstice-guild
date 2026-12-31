import {showSolsticeDialog} from './solstice-dialog.js?v=1';

export function planControls(kind,snapshot,open,{shareOnly=false}={}){
  const el=id=>document.getElementById(id);
  const sync=!shareOnly&&document.querySelector('.plan-actions').dataset.sync==='account';
  const key='solstice-public-'+kind+'-plans';
  const status=text=>el('planStatus').textContent=text;
  const select=el('plans'),name=el('planName'),remove=el('deletePlan');
  let entries=[];
  const api=async data=>{
    const res=await fetch('/api/personal-plans?kind='+kind,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
    const json=await res.json();
    if(!res.ok)throw Error(json.error||'Could not sync plans.');
    return json;
  };
  function options(title){
    select.replaceChildren(new Option('Choose a plan',''));
    for(const entry of entries)select.add(new Option(entry.title,entry.title));
    select.value=title||'';
    remove.hidden=!select.value;
  }
  function load(plan){
    if(kind==='group'){
      if(!Array.isArray(plan?.players)||plan.players.length>40)throw Error('Invalid group.');
      plan={size:plan.size,players:plan.players.map(({character,...player})=>player)};
    }
    open(plan);
  }
  if(!shareOnly)select.onchange=()=>{
    const entry=entries.find(e=>e.title===select.value);
    remove.hidden=!entry;
    if(entry){name.value=entry.title;load(entry.plan);status('Loaded '+entry.title+'.');}
  };
  async function change(action){
    const title=action==='delete'?select.value:name.value.trim();
    if(!title){name.focus();return status('Enter a name before saving.');}
    const existing=entries.find(e=>e.title.toLowerCase()===title.toLowerCase());
    const plan=snapshot();
    if(existing&&!await showSolsticeDialog({title:action==='delete'?'Delete plan?':'Replace plan?',message:existing.title,confirmLabel:action==='delete'?'Delete':'Replace',danger:true}))return;
    try{
      const updated=entries.filter(e=>e!==existing);
      if(action==='save')updated.unshift({title,plan});
      if(sync)await api({title,action,plan});
      else {
        try{solsticeLocalPreferences.setItem(key,JSON.stringify(updated));}
        catch{throw Error('Enable planner drafts in Cookie settings, sign in, or copy a link.');}
      }
      entries=updated;
      options(action==='save'?title:'');
      status(action==='delete'?'Deleted saved copy.':sync?'Saved to your account.':'Saved in this browser.');
    }catch(e){status(e.message);}
  }
  if(!shareOnly){
    el('savePlan').onclick=()=>change('save');
    remove.onclick=()=>change('delete');
  }
  const share=el('sharePlan');
  share.disabled=true;
  share.onclick=async()=>{
    const plan=snapshot();
    const raw=JSON.stringify(plan);
    let hash='#plan='+encodeURIComponent(raw);
    if(kind==='talent'&&shareOnly)hash='#build='+plan.className+'.'+plan.ranks.join('').replace(/0+$/,'');
    else if(typeof CompressionStream==='function'){
      const compressed=new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
      const bytes=new Uint8Array(await new Response(compressed).arrayBuffer());
      hash='#p='+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_');
    }
    const link=location.origin+location.pathname+(kind==='gear'?'?public=1':'')+hash;
    try{await navigator.clipboard.writeText(link);status('Link copied. Anyone with it can open a copy.');}
    catch{const input=document.createElement('input');input.readOnly=true;input.setAttribute('aria-label','Copy this build link');input.value=link;el('planStatus').replaceChildren(input);input.select();}
  };
  async function start(){
  let shared=false;
  if(kind==='talent' && shareOnly && location.hash.startsWith('#build=')){
    try{
      const [,className,digits]=/^#build=([a-zA-Z]+)\.([0-9]{0,200})$/.exec(location.hash);
      load({className,digits});
      return;
    }catch{status('This link is invalid.');}
  }
  if(/^#(plan|p)=/.test(location.hash)){
    try{
      if(location.hash.length>60000)throw Error();
      if(location.hash.startsWith('#p=')){
        const bytes=Uint8Array.from(atob(location.hash.slice(3).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
        const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
        const chunks=[];
        let size=0;
        while(true){
          const {done,value}=await reader.read();
          if(done)break;
          size+=value.length;
          if(size>32000){await reader.cancel();throw Error();}
          chunks.push(value);
        }
        load(JSON.parse(await new Blob(chunks).text()));
      }else load(JSON.parse(decodeURIComponent(location.hash.slice(6))));
      shared=true;if(shareOnly)return;
      status('Opened a shared copy. Save it to keep it.');
      history.replaceState(null,'',location.pathname+location.search);
    }catch{status('This link is invalid.');}
  }
  if(!shared){open();if(shareOnly && /^#(build|plan|p)=/.test(location.hash))status('This link is invalid.');}
  if(shareOnly)return;
  el('savePlan').disabled=true;
    try{
      entries=sync?await api():JSON.parse(solsticeLocalPreferences.getItem(key)||'[]');
      options();
      el('savePlan').disabled=false;
    }catch{status('Saved plans unavailable. Reload to try again.');}
  }
  return start().finally(()=>{share.disabled=false;});
}
