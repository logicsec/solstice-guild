import {sheetUtilities} from './sheet-utilities.js';
import {attachCharacterTooltip, characterIcons, openCharacterSheet, professionIcon, renderArmoryProfile, renderDetailedStats, renderJourney, renderCharacterTalents, characterSectionIcon} from './armory-client.js';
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

function toolHeader(title,summary=''){
  const [first,last]=title.split(' ');
  return `<header class="tool-heading"><div><small>World of Warcraft · Forever</small><h1>${first} <strong>${last}</strong></h1></div>${summary}</header>`;
}

export function publicPlanner(path,account){
  const talent=path==='/talent-builder',gear=path==='/gear-planner',title=talent?'Talent Builder':gear?'Gear Planner':'Group Comp';
  const next=gear?'/gear-planner?public=1':path;
  const bar=`<div class="plan-actions gear-actions" data-sync="${account?'account':'browser'}">
    <label>Saved plans<select id="plans" aria-label="Saved plans"><option value="">Choose a plan</option></select></label>
    <label>${gear?'Build':'Plan'} name<input id="planName" maxlength="60" aria-label="Plan name" placeholder="${gear?'Raid BiS':'My plan'}"></label>
    <label>Specialization<input id="spec" maxlength="40" placeholder="Optional"></label>
    <div class="actions" role="group" aria-label="Build actions">
      <button id="deletePlan" hidden>Delete</button>
      <button id="savePlan">Save Build</button><button id="sharePlan">Copy Link</button>
    </div>
    <span id="planStatus" role="status">${account?'Saved plans sync across devices.':'Save in this browser or sign in to sync.'}</span>
  </div>`;
  const copyLink=`<button id="sharePlan"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l2-2"/></svg>Copy link</button>`;
  const content=talent?`
    <div id="character-talents" class="guild-app">
    <div class="plan-actions talent-actions"><div id="talentClass" role="group" aria-label="Choose class"></div>
    <strong id="points"></strong><button id="refund" aria-pressed="false">Remove</button><button id="resetRanks">Reset points</button>${copyLink}</div>
    <div id="planStatus" role="status"></div>
    <p id="talentDetail" aria-live="polite">Choose a talent to see its effects.</p>
    <div class="character-talent-trees"></div></div><a href="https://theforeverera.com/en/talents/">Talent data from The Forever Era</a>
    <script type="module">import {builder} from '/assets/talent-builder.js?v=3';builder(${JSON.stringify(foreverTalentLayout).replaceAll('<','\\u003c')});</script>`:gear?gearPlannerPage(null,bar):`
    <p class="tool-hint">Choose a specialization, then place it in a group or use Auto-Optimize.</p>
    <div id="planStatus" role="status"></div>
    <div class="guild-app"><div id="raidList"></div></div>
    <script type="module">
      import {guildIcon,tablerIcon} from '/assets/icons.js?v=theme-3';
      import {showSolsticeDialog} from '/assets/solstice-dialog.js?v=1';
      import {planControls} from '/assets/public-plans.js?v=2';
      ${[createCompositionPlan,compositionBuffs,compositionCapabilities,renderRaidComposition].join('\n')}
      let planner;
      planControls('group',()=>planner.model.snapshot(),initial=>{
        planner=renderRaidComposition(document.getElementById('raidList'),{specs:${JSON.stringify(armorySpecs)},initialPlan:initial,storageKey:null});
        document.getElementById('sharePlan').before(...document.querySelector('#raidList .comp-actions').children);
      },{shareOnly:true});
    </script>`;
  const headerContent=gear?'<div class="build-summary" id="buildSummary"></div>':
    talent?'':`<div class="comp-actions" role="group" aria-label="Composition actions">${copyLink}</div>`;
  return new Response(shell(title,'<main class="public-planner macwall-home">'+toolHeader(title,headerContent)+content+'</main>',{session:account,next,themed:true}),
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
    const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
    result=`<section id="raidPanel" aria-label="Character sheet"><div class="raid-content">
      <p role="status">Loading ${escape(c.name)}…</p></div></section>
      <script type="module">
        import {guildIcon,tablerIcon} from '/assets/icons.js?v=theme-3';
        const armorySpecs=${json(armorySpecs)};
        const foreverTalentLayout=${json({[c.className]:layout||[]})};
        const itemIcons=new Map(),itemQualities=new Map();
        ${sheetUtilities}
        function raidElement(tag,text,cls){
          const element=document.createElement(tag);
          if(text!=null)element.textContent=text;
          if(cls)element.className=cls;
          return element;
        }
        ${[attachCharacterTooltip,characterIcons,professionIcon,renderArmoryProfile,renderDetailedStats,renderJourney,renderCharacterTalents,characterSectionIcon,openCharacterSheet].join('\n')}
        const profile=${json(c)};
        document.body.classList.add('guild-app','public-sheet');
        openCharacterSheet({...profile,character:profile.name,class_name:profile.className,armorySlug:profile.slug,region:'us'},null,false,{publicProfile:profile,builderUrl:${json(link)}});
      </script>`;
  }
  const hasSheet=Boolean(c&&!c.error);
  const body=`<main class="public-planner macwall-home lookup-page">${hasSheet?'':toolHeader('Character Lookup')+(query?'':'<p class="tool-hint">Enter a character’s first and last name in the search bar above, then press Enter.</p>')}${result}</main>`;
  return new Response(shell('Character Lookup',body,{session:account,characterQuery:query,next:url.pathname+url.search,themed:true}),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store'}});
}
