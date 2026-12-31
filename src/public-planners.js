import {foreverTalentLayout} from './forever-talent-layout.js';
import {lookupCharacter} from './armory.js';
import {shell,escape} from './home.js';
import {sameOriginWrite} from './auth.js';
import {gearPlannerPage} from './gear-planner-page.js';
import {armorySpecs} from './armory.js';
import {createCompositionPlan,compositionBuffs,compositionCapabilities,renderRaidComposition} from './raid-composition.js';

export async function personalPlans(request,db,url,account){
  const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
  if(!account)return reply({error:'Sign in to sync plans.'},401);
  const kind=url.searchParams.get('kind'),owner=account.discord_id;
  if(!['gear','group','talent'].includes(kind))return reply({error:'Unknown planner.'},400);
  try {
    if(request.method==='GET'){
      const {results}=await db.prepare('SELECT title,content FROM personal_plans WHERE owner=? AND kind=? ORDER BY updated_at DESC').bind(owner,kind).all();
      return reply(results.map(row=>({title:row.title,plan:JSON.parse(row.content)})));
    }
    if(request.method!=='POST')return reply({},405);
    if(!sameOriginWrite(request,url)||!request.headers.get('Content-Type')?.startsWith('application/json'))return reply({},403);
    const raw=await request.text();
    if(raw.length>16000)return reply({error:'Plan too large.'},413);
    const data=JSON.parse(raw),title=typeof data?.title==='string'?data.title.trim():'';
    if(!title||title.length>60)return reply({error:'Enter a plan name.'},400);
    if(data.action==='delete'){
      await db.prepare('DELETE FROM personal_plans WHERE owner=? AND kind=? AND title=?').bind(owner,kind,title).run();
    }else{
      const plan=data.plan;
      if(data.action!=='save'||!Array.isArray(kind==='gear'?plan?.items:kind==='talent'?plan?.ranks:plan?.players))return reply({error:'Invalid plan.'},400);
      const result=await db.prepare(`INSERT INTO personal_plans(owner,kind,title,content,updated_at)
        SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM personal_plans WHERE owner=? AND kind=? AND title<>?)<50
        ON CONFLICT(owner,kind,title) DO UPDATE SET content=excluded.content,updated_at=excluded.updated_at`)
        .bind(owner,kind,title,JSON.stringify(plan),Date.now(),owner,kind,title).run();
      if(!result.meta.changes)return reply({error:'Delete a saved plan first. The limit is 50.'},409);
    }
    return reply({ok:true});
  }catch(e){return e instanceof SyntaxError?reply({},400):reply({error:'Plan storage unavailable.'},503);}
}

export function publicPlanner(path,account){
  const talent=path==='/talent-builder',gear=path==='/gear-planner',title=talent?'Talent Builder':gear?'Gear Planner':'Group Comp';
  const next=gear?'/gear-planner?public=1':path;
  const bar=`<div class="plan-actions" data-sync="${account?'account':'browser'}">
    <select id="plans" aria-label="Saved plans"><option value="">Saved plans</option></select>
    <input id="planName" maxlength="60" aria-label="Plan name" placeholder="${gear?'Build':'Plan'} name">
    <button id="savePlan">Save ${gear?'build':'plan'}</button><button id="sharePlan">Copy link</button>
    <button id="deletePlan" hidden>Delete</button>
    <span id="planStatus" role="status">${account?'Saved plans sync across devices.':'Save in this browser or sign in to sync.'}</span>
  </div>`;
  const content=talent?`
    <header class="planner-header"><p class="eyebrow">World of Warcraft · Forever</p><h1>Talent <strong>Builder</strong></h1>
    <p>Click to add points. Right-click or select Remove to refund them.</p></header>
    ${bar}<div id="character-talents" class="guild-app">
    <div class="plan-actions"><select id="talentClass" aria-label="Class">${Object.keys(foreverTalentLayout).map(c=>'<option>'+c+'</option>').join('')}</select>
    <button id="refund" aria-pressed="false">Remove</button><button id="resetRanks">Reset points</button><strong id="points"></strong></div>
    <p id="talentDetail" aria-live="polite">Choose a talent to see its effects.</p>
    <div class="character-talent-trees"></div></div><a href="https://theforeverera.com/en/talents/">Talent data from The Forever Era</a>
    <script type="module">import {builder} from '/assets/talent-builder.js';builder(${JSON.stringify(foreverTalentLayout).replaceAll('<','\\u003c')});</script>`:gear?gearPlannerPage(null,bar):`
    <header class="planner-header"><div><p class="eyebrow">World of Warcraft · Forever</p><h1>Group <strong>Comp</strong></h1>
    <p>Choose a specialization, then place it in a group or use Auto-Optimize.</p></div></header>
    ${bar}<div class="guild-app"><div id="raidList"></div></div>
    <script type="module">
      import {guildIcon,tablerIcon} from '/assets/icons.js?v=theme-3';
      import {showSolsticeDialog} from '/assets/solstice-dialog.js?v=1';
      import {planControls} from '/assets/public-plans.js';
      ${[createCompositionPlan,compositionBuffs,compositionCapabilities,renderRaidComposition].join('\n')}
      let planner;
      planControls('group',()=>planner.model.snapshot(),initial=>{
        planner=renderRaidComposition(document.getElementById('raidList'),{specs:${JSON.stringify(armorySpecs)},initialPlan:initial,storageKey:'solstice-public-comp'});
      });
    </script>`;
  return new Response(shell(title,'<main class="public-planner macwall-home">'+content+'</main>',{session:account,next,themed:true}),
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store'}});
}

export async function characterLookup(env,url,account){
  const query=(url.searchParams.get('name')||'').trim().normalize('NFC').slice(0,80);
  const c=query?await lookupCharacter(env,query):null;
  let result='';
  if(query&&(!c||c.error))result='<p role="status">'+escape(c?.error||'Character not found. Check the full name and try again.')+'</p>';
  else if(c){
    const spec=c.talents?.find(build=>build.active)??c.talents?.[0];
    const layout=foreverTalentLayout[c.className];
    const learned=spec?.trees.flatMap(t=>t.talents)||[];
    const ranks=layout?.flatMap(t=>t[3].map(([id,name])=>learned.find(v=>v.id===id||v.name===name)?.rank||0));
    const link=ranks&&learned.length?'/talent-builder#plan='+encodeURIComponent(JSON.stringify({className:c.className,ranks})):'';
    result=`<article class="lookup-card"><h2>${escape(c.name)}</h2>
      <p>${[c.level?'Level '+c.level:'',c.race,c.className,c.guild,c.itemLevel?'Item level '+c.itemLevel:''].filter(Boolean).map(escape).join(' · ')}</p>
      ${spec?'<p>'+spec.trees.map(tree=>escape(tree.name)+' '+escape(tree.points??'')).join(' / ')+'</p>':''}
      ${link?'<a href="'+escape(link)+'">Open in Talent Builder →</a>':''}
      <h3>Equipped gear</h3><div class="lookup-gear">${c.gear?.map(item=>'<div><small>'+escape(item.slot)+'</small><strong>'+escape(item.name)+'</strong><span>'+escape(item.level)+'</span></div>').join('')||'No gear reported.'}</div>
    </article>`;
  }
  const body=`<main class="public-planner macwall-home"><header class="planner-header"><p class="eyebrow">World of Warcraft · Forever · US</p>
    <h1>Character <strong>Lookup</strong></h1></header>
    <form class="plan-actions" action="/character-lookup"><input type="search" name="name" aria-label="Character name" placeholder="First and last name" maxlength="80" value="${escape(query)}" required><button id="savePlan">Search Armory</button></form>${result}</main>`;
  return new Response(shell('Character Lookup',body,{session:account,next:url.pathname+url.search,themed:true}),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store'}});
}
