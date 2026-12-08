import { shell } from './home.js';
import { renderRaidLogs } from './raid-logs-client.js';
import { readLogReport, reportCode, summarizeFight } from './raid-logs.js';

const fights=[
  {id:1,name:'Onyxia',startTime:0,endTime:182000,kill:false},
  {id:2,name:'Onyxia',startTime:290000,endTime:511000,kill:true},
];

function sampleReport(fightId){
  const result={sample:true,configured:true,report:{title:'Onyxia’s Lair · Sample raid',fights}};
  if(fightId===null)return result;
  const fight=fights.find(f=>String(f.id)===fightId);
  if(!fight)return null;
  const table=(type,name,total,id)=>({data:{entries:[{id,type,name,total}]}});
  const damage=table('Mage','Sample Mage',fight.id===1?74000:108000,1);
  damage.data.entries.push({id:2,type:'Warrior',name:'Sample Tank',total:39000});
  result.analytics=summarizeFight(fight,{
    damage, healing:table('Priest','Sample Healer',63000,3), taken:table('Warrior','Sample Tank',77000,2),
    interrupts:table('Mage','Sample Mage',1,1), dispels:table('Priest','Sample Healer',3,3),
    deaths:{data:fight.kill?[]:[{type:'death',targetID:2,timestamp:179000}]},
  });
  return result;
}

function startBetaLogs(){
  const root=document.getElementById('beta-logs');
  let code=new URL(location.href).searchParams.get('report');
  const preview={
    select(value){
      const parsed=reportCode(value);
      if(!parsed)throw new Error('Enter a public Warcraft Logs report URL or 16-character code.');
      code=parsed;
      const url=new URL(location.href);
      url.searchParams.set('report',code);
      history.replaceState(null,'',url);
    },
    async read(fight,timeline){
      const params=new URLSearchParams();
      if(code)params.set('report',code);
      if(fight)params.set('fight',fight);
      if(timeline)params.set('timeline',timeline);
      const response=await fetch('/api/beta/logs?'+params);
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'Unable to load this report.');
      return data;
    },
  };
  renderRaidLogs(root,{preview,roster:[]});
}

export function betaLogs(request,env,url,session){
  if(!['HEAD','GET'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
  const head=request.method==='HEAD';
  const headers={'Cache-Control':'no-store'};
  if(url.pathname==='/api/beta/logs'){
    const reply=(data,status=200)=>new Response(head?null:JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json'}});
    if(!url.searchParams.has('report')){
      if(url.searchParams.has('timeline')){
        const fight=fights.find(f=>String(f.id)===url.searchParams.get('fight'));
        const metric=url.searchParams.get('timeline');
        if(!fight||!['dps','hps','dtps'].includes(metric))return reply({error:'Unknown sample timeline.'},400);
        const totals=Array.from({length:Math.ceil((fight.endTime-fight.startTime)/5000)},(_,i)=>
          Math.round((metric==='dps'?2600:metric==='hps'?1450:1900)*(0.58+0.30*Math.sin(i*.41)+0.12*Math.cos(i*1.63))));
        const players=metric==='dps'?{'1':totals.map(value=>Math.round(value*.7))}:metric==='hps'?{'3':totals}:{'2':totals};
        if(metric==='dps')players['2']=totals.map((value,index)=>value-players['1'][index]);
        return reply({timeline:{totals,players,width:5000,complete:true}});
      }
      const sample=sampleReport(url.searchParams.get('fight'));
      return sample?reply(sample):reply({error:'Unknown sample pull.'},400);
    }
    const code=reportCode(url.searchParams.get('report'));
    if(!code)return reply({error:'Invalid Warcraft Logs report.'},400);
    return readLogReport(env,code,url,reply);
  }
  const body=`<main id="beta-logs" style="width:min(1440px,94%);margin:24px auto;--panel:var(--container);--raised:var(--surface)">
    </main><style>#beta-logs .raid-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:12px}#beta-logs .raid-stats div{padding:12px;background:var(--container)}#beta-logs .raid-stats strong{display:block}</style>
    <style>
      #beta-logs .log-workspace{display:grid;grid-template-columns:minmax(200px,260px) minmax(0,1fr);gap:18px;margin-top:20px;align-items:start}
      #beta-logs .log-encounters{padding:14px}
      #beta-logs .log-encounters select{display:block;width:100%;margin-top:5px}
      #beta-logs .log-pulls{display:grid;gap:6px;max-height:65vh;overflow:auto;margin-top:12px}
      #beta-logs .log-pull{display:grid;text-align:left;gap:3px;padding:9px 11px;background:var(--theme-body-bg);color:var(--theme-body-color);border:1px solid var(--theme-border-color);border-radius:8px}
      #beta-logs .log-pull[aria-pressed=true],#beta-logs .log-metrics button[aria-pressed=true]{background:var(--theme-warning-bg-subtle);color:var(--theme-warning-text-emphasis);border-color:var(--theme-warning)}
      #beta-logs .log-metrics{display:flex;flex-wrap:wrap;gap:6px}
      #beta-logs .log-metrics button{padding:7px 10px;border-radius:8px}
      #beta-logs .log-workspace .log-grid{grid-template-columns:minmax(0,1fr)}
      #beta-logs .log-chart canvas{width:100%;height:auto;display:block;touch-action:pan-y}
      #beta-logs .log-chart output{display:block;min-height:1.5em;color:var(--theme-secondary-color)}
      #beta-logs .log-chart input{width:100%;min-width:0}
      #beta-logs .log-playback{display:flex;align-items:center;gap:12px}
      #beta-logs .log-playback button{min-width:75px}
      #beta-logs .log-report-tabs{margin-bottom:14px}
      #beta-logs [hidden]{display:none!important}
      #beta-logs .log-chart-layout{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(155px,1fr);gap:14px;margin-bottom:16px}
      #beta-logs .log-chart-layout .log-panel{padding:16px}
      #beta-logs .log-pull-context dl{display:grid;grid-template-columns:1fr auto;gap:12px 8px;margin:0}
      #beta-logs .log-pull-context dd{margin:0;color:var(--theme-warning-text-emphasis);text-align:right;font-variant-numeric:tabular-nums}
      #beta-logs .log-report-tabs{padding:7px;border:1px solid var(--theme-border-color);border-radius:8px;background:var(--theme-secondary-bg)}
      #beta-logs .log-player-table tbody tr:nth-child(odd){background:var(--theme-body-bg)}
      #beta-logs .log-player-table thead{background:var(--theme-secondary-bg)}
      @media(max-width:970px){#beta-logs .log-chart-layout{grid-template-columns:minmax(0,1fr)}}
      #beta-logs .log-panel .scroll{overflow:auto}
      @media(max-width:720px){#beta-logs .log-workspace{grid-template-columns:minmax(0,1fr)}#beta-logs .log-pulls{max-height:220px}}
    </style>
    <script>
    function raidElement(tag,text,className){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(className)el.className=className;return el}
    function raidStats(target,values){for(const [name,value] of values){const box=raidElement('div');box.append(raidElement('small',name),raidElement('strong',value));target.append(box)}}
    ${reportCode.toString()}
    ${renderRaidLogs.toString()}
    (${startBetaLogs.toString()})();
    </script>`;
  return new Response(head?null:shell('Raid Logs Beta',body,{session,next:'/beta/logs'}),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
}
