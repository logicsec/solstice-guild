export async function renderRaidLogs(root,{event,organizer,roster,preview}) {
  let revision=0;
  let reportView='Overview';
  const fmt = value=>value == null ? '—' : Math.round(value).toLocaleString();
  const clock = seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
  const style = raidElement('style');
  style.textContent = '.log-hero{padding:26px;background:radial-gradient(ellipse at top right,#95733522,transparent 65%),var(--panel);border:1px solid var(--line);border-radius:13px;margin-bottom:18px}.log-hero h3{font-size:26px;margin:5px 0 10px}.log-controls{display:flex;flex-wrap:wrap;gap:12px;align-items:end;margin:18px 0}.log-controls label{flex:1;min-width:180px}.log-controls input,.log-controls select{display:block;width:100%;margin-top:6px}.log-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px;margin-top:18px}.log-panel{padding:22px;border:1px solid var(--line);border-radius:13px;background:var(--panel);min-width:0}.log-panel h4{font-size:17px;margin:0 0 16px}.log-bar-row{display:grid;grid-template-columns:minmax(110px,1fr) 2fr auto;gap:12px;align-items:center;padding:9px 0;font-size:12px}.log-bar-track{height:8px;background:var(--raised);border-radius:6px;overflow:hidden}.log-bar-fill{height:100%;background:linear-gradient(90deg,#957335,#fbd99b);border-radius:6px}.log-player-table{width:100%;font-size:12px}.log-player-table td,.log-player-table th{padding:10px;white-space:nowrap}.log-muted{color:var(--muted);font-size:12px}.log-timeline{max-height:320px;overflow:auto}.log-timeline p{display:flex;gap:16px;padding:10px 0;border-bottom:1px solid var(--line)}.log-timeline time{color:#fbd99b;font-variant-numeric:tabular-nums}.log-outcome{color:#67d7c4}.log-outcome.wipe{color:#fa9ab2}';
  root.append(style);
  const hero=raidElement('section',null,'log-hero');
  hero.append(raidElement('p',preview?'Interface beta':'After The Pull','eyebrow'),raidElement('h3','Raid Logs'),raidElement('p',preview?'Explore a public Warcraft Logs report or inspect the sample pulls below.':'Review '+event.title+' through its pulls, performance, and execution.'));
  const attribution=raidElement('a','Combat data from Warcraft Logs'); attribution.href='https://forever.warcraftlogs.com/'; attribution.target='_blank'; attribution.rel='noopener noreferrer';hero.append(attribution);
  root.append(hero);
  if(organizer || preview){
    const form=raidElement('form',null,'log-controls');
    const label=raidElement('label','Public Warcraft Logs Report');
    const input=raidElement('input'); input.required=true;input.maxLength=250;input.placeholder='Paste report URL or code';label.append(input);
    const save=raidElement('button',preview?'Load Report':'Link Report','raid-primary');save.type='submit';form.append(label,save);hero.append(form);
    form.addEventListener('submit',async e=>{e.preventDefault();save.disabled=true;try{if(preview)preview.select(input.value);else await raidRequest('/'+event.id,{action:'logs-link',report:input.value});await load();}catch(e){message.textContent=e.message;}finally{save.disabled=false;}});
  }
  const message=raidElement('p','Loading report…','log-muted');message.setAttribute('role','status');root.append(message);
  const body=raidElement('div');root.append(body);
  function drawTimeline(panel,timeline,seconds,deaths,metric){
    const {totals,width,complete}=timeline;
    if(!totals.length){panel.append(raidElement('p','No complete intervals are available.'));return;}
    const canvas=raidElement('canvas');
    canvas.width=840;canvas.height=252;
    const colors={dps:'#e3b35c',hps:'#55c8aa',dtps:'#db899a'};
    const peak=Math.max(1,...totals);
    const scale=width/1000;
    const rate=(total,i)=>total/Math.max(.001,Math.min(scale,seconds-i*scale));
    const ceiling=Math.max(1,peak/scale,...totals.map(rate));
    const chartWidth=768, chartHeight=178, left=58, top=15;
    const context=canvas.getContext('2d');
    const output=raidElement('output');
    const scrub=raidElement('input');
    scrub.type='range';scrub.min='0';scrub.max=String(seconds);scrub.step='.1';scrub.value='0';
    scrub.setAttribute('aria-label','Explore timeline intervals');
    const label={dps:'DPS',hps:'HPS',dtps:'Damage taken / sec'}[metric];
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',label+' throughout the pull, with pink lines marking deaths');
    const play=raidElement('button','Play');
    play.type='button';
    const controls=raidElement('div',null,'log-playback');
    controls.append(play,scrub);
    let frame, started;
    function pause(){
      cancelAnimationFrame(frame);
      frame=null;
      play.textContent='Play';
    }
    function tick(now){
      if(!panel.isConnected||panel.hidden||!canvas.isConnected){pause();return;}
      const time=Math.min(seconds,(now-started)/1000);
      scrub.value=String(time);
      paint(time);
      if(time>=seconds)pause();
      else frame=requestAnimationFrame(tick);
    }
    play.addEventListener('click',()=>{
      if(frame){pause();return;}
      if(Number(scrub.value)>=seconds-.1)scrub.value='0';
      started=performance.now()-Number(scrub.value)*1000;
      play.textContent='Pause';
      frame=requestAnimationFrame(tick);
    });
    function paint(time){
      const index=Math.min(totals.length-1,Math.floor(time/scale));
      context.clearRect(0,0,840,252);
      context.font='13px sans-serif';
      for(let step=0;step<=4;step++){
        const y=top+chartHeight-step*chartHeight/4;
        context.fillStyle='#a8a9bd';context.fillText(fmt(ceiling*step/4),4,y+4);
        context.fillStyle='#ffffff24';context.fillRect(left,y,chartWidth,1);
        context.fillStyle='#a8a9bd';context.fillText(clock(seconds*step/4),left+(chartWidth-32)*step/4,top+chartHeight+27);
      }
      const x=time=>left+chartWidth*time/seconds;
      context.strokeStyle=colors[metric];context.lineWidth=3;context.beginPath();
      totals.forEach((value,i)=>{
        const start=i*scale,end=Math.min(seconds,start+scale),y=top+chartHeight*(1-rate(value,i)/ceiling);
        if(i===0)context.moveTo(x(start),y);else context.lineTo(x(start),y);
        context.lineTo(x(end),y);
      });
      context.stroke();
      context.fillStyle='#fa9ab2';
      for(const death of deaths)if(death.time>=0&&death.time<=seconds)context.fillRect(x(death.time),top,2,chartHeight);
      context.fillStyle='#ffffff30';context.fillRect(x(index*scale),top,x(Math.min(seconds,(index+1)*scale))-x(index*scale),chartHeight);
      context.fillStyle=colors[metric];context.fillRect(x(time),top,2,chartHeight);
      output.textContent=clock(time)+' / '+clock(seconds)+' · '+fmt(rate(totals[index],index))+' '+label;
    }
    scrub.addEventListener('input',()=>{if(frame)started=performance.now()-Number(scrub.value)*1000;paint(Number(scrub.value));});
    canvas.addEventListener('pointermove',event=>{
      if(event.pointerType==='touch')return;
      const position=event.offsetX/canvas.clientWidth*canvas.width;
      if(frame)return;
      scrub.value=String(Math.max(0,Math.min(seconds,(position-left)/chartWidth*seconds)));
      paint(Number(scrub.value));
    });
    paint(0);
    panel.append(canvas,controls,output);
    if(!complete)panel.append(raidElement('p','Partial timeline. The final intervals could not be loaded.','log-muted'));
  }

  async function load(){
    const current=++revision;body.replaceChildren();message.textContent='Loading report…';
    try{
      const data=preview?await preview.read():await raidRequest('/'+event.id+'?logs=1');if(current!==revision||!root.isConnected)return;
      if(!data.report){message.textContent=organizer?'Link a public report above to begin analyzing this raid.':'The raid organizer has not linked a report yet.';return;}
      if(!data.configured){message.textContent=(preview?'':'Report linked. ')+'Warcraft Logs API credentials still need to be configured on the server before analytics can load.';return;}
      message.textContent=data.sample?'Sample report · Illustrative data':'Updated '+new Date(data.fetchedAt).toLocaleString()+' · Public report · Cached for 10 minutes';
      const report=data.report;
      const heading=raidElement('h3',report.title);const link=raidElement('a','Open Original Report ↗');
      link.href='https://forever.warcraftlogs.com/reports/'+report.code;link.target='_blank';link.rel='noopener noreferrer';
      body.append(heading);if(!data.sample)body.append(link);
      const fights=report.fights.filter(f=>!f.inProgress);
      const stats=raidElement('div',null,'raid-stats');
      raidStats(stats,[['Boss Pulls',fights.length],['Kills',fights.filter(f=>f.kill===true).length],['Wipes',fights.filter(f=>f.kill===false).length],['Time In Combat',clock(fights.reduce((s,f)=>s+(f.endTime-f.startTime)/1000,0))]]);body.append(stats);
      if(!fights.length){body.append(raidElement('p','No completed boss encounters are available in this report.'));return;}
      let select;
      const detail=raidElement('div');
      let selection=0;
      if(preview){
        const workspace=raidElement('div',null,'log-workspace');
        const encounters=raidElement('aside',null,'log-panel log-encounters');
        encounters.append(raidElement('h4','Encounters'));
        const filterLabel=raidElement('label','Outcome');
        const filter=raidElement('select');
        for(const [value,name] of [['all','All pulls'],['kill','Kills'],['wipe','Wipes']]){
          const option=raidElement('option',name);option.value=value;filter.append(option);
        }
        filterLabel.append(filter);
        const pulls=raidElement('div',null,'log-pulls');
        encounters.append(filterLabel,pulls);
        workspace.append(encounters,detail);
        body.append(workspace);
        select={value:String(fights.find(f=>f.kill===true)?.id??fights[0].id)};
        function refreshPulls(){
          const visible=fights.filter(f=>filter.value==='all'||f.kill===(filter.value==='kill'));
          const previous=select.value;
          if(!visible.some(f=>String(f.id)===previous))select.value=String(visible[0]?.id??'');
          pulls.replaceChildren();
          if(!visible.length)pulls.append(raidElement('p','No matching pulls.','log-muted'));
          for(const fight of visible){
            const outcome=fight.kill===true?'Kill':fight.kill===false?'Wipe':'Unknown';
            const button=raidElement('button',null,'log-pull');
            button.type='button';
            button.setAttribute('aria-pressed',String(String(fight.id)===select.value));
            button.append(raidElement('strong',fight.name),
              raidElement('span',outcome+' · '+clock((fight.endTime-fight.startTime)/1000),'log-outcome'+(fight.kill===false?' wipe':'')));
            button.addEventListener('click',()=>{
              select.value=String(fight.id);
              for(const row of pulls.querySelectorAll('button'))row.setAttribute('aria-pressed',String(row===button));
              inspect();
            });
            pulls.append(button);
          }
          if(previous!==select.value)inspect();
        }
        filter.addEventListener('change',refreshPulls);
        refreshPulls();
      }else{
        const progression=raidElement('section',null,'log-panel');progression.append(raidElement('h4','Pull History'),raidElement('p','Fight length by pull. Select a pull below for its performance and death review.','log-muted'));
        const max=Math.max(...fights.map(f=>f.endTime-f.startTime),1);
        fights.forEach((f,i)=>{const row=raidElement('div',null,'log-bar-row');const name=raidElement('span',String(i+1)+'. '+f.name);const track=raidElement('div',null,'log-bar-track');const fill=raidElement('div',null,'log-bar-fill');fill.style.width=(100*(f.endTime-f.startTime)/max)+'%';track.append(fill);const result=raidElement('span',(f.kill===true?'Kill':f.kill===false?'Wipe':'Unknown')+' · '+clock((f.endTime-f.startTime)/1000),'log-outcome'+(f.kill===false?' wipe':''));row.append(name,track,result);progression.append(row);});body.append(progression);
        const controls=raidElement('div',null,'log-controls');const label=raidElement('label','Inspect Pull');select=raidElement('select');
        fights.forEach((f,i)=>{const option=raidElement('option',String(i+1)+'. '+f.name+' · '+(f.kill===true?'Kill':f.kill===false?'Wipe':'Unknown'));option.value=f.id;select.append(option);});label.append(select);controls.append(label);body.append(controls);
        body.append(detail);
      }
      async function inspect(){const ticket=++selection;if(!select.value){detail.replaceChildren();return;}detail.replaceChildren(raidElement('p','Analyzing pull…'));try{
        const result=preview?await preview.read(select.value):await raidRequest('/'+event.id+'?logs=1&fight='+select.value);
        if(ticket!==selection||current!==revision||!root.isConnected)return;
        detail.replaceChildren();const a=result.analytics;
        if(preview){
          const fight=fights.find(f=>String(f.id)===select.value);
          detail.append(raidElement('h4',fight.name+' · Pull '+(fights.indexOf(fight)+1)));
        }
        const s=raidElement('div',null,'raid-stats');raidStats(s,[['Raid DPS',a.tables.damage&&a.seconds?a.totals.damage/a.seconds:null],['Raid HPS',a.tables.healing&&a.seconds?a.totals.healing/a.seconds:null],['Player Deaths',a.deathsComplete?a.deaths.length:a.deaths.length+'+'],['Interrupts',a.tables.interrupts?fmt(a.totals.interrupts):'—']].map(([k,v])=>[k,typeof v==='number'?fmt(v):v??'—']));detail.append(s);
        const tools=raidElement('div',null,'log-controls');const metricLabel=raidElement('label','Compare Players By');const metric=raidElement('select');
        [['dps','Damage Per Second'],['hps','Healing Per Second'],['dtps','Damage Taken Per Second'],['interrupts','Interrupts'],['dispels','Dispels']].forEach(([value,name])=>{const o=raidElement('option',name);o.value=value;metric.append(o);});metricLabel.append(metric);tools.append(metricLabel);detail.append(tools);
        const grid=raidElement('div',null,'log-grid');const ranks=raidElement('section',null,'log-panel');const deaths=raidElement('section',null,'log-panel');grid.append(ranks,deaths);detail.append(grid);
        function ranking(){ranks.replaceChildren(raidElement('h4',metric.selectedOptions[0].textContent));const key={dps:'damage',hps:'healing',dtps:'taken'}[metric.value]||metric.value;
          if(!a.tables[key]){ranks.append(raidElement('p','This metric was not returned by Warcraft Logs.'));return;}
          const players=[...a.players].sort((x,y)=>(y[metric.value]??0)-(x[metric.value]??0));const max=Math.max(...players.map(p=>p[metric.value]??0),1);
          players.forEach(p=>{const row=raidElement('div',null,'log-bar-row');const track=raidElement('div',null,'log-bar-track');const bar=raidElement('div',null,'log-bar-fill');bar.style.width=(100*(p[metric.value]??0)/max)+'%';track.append(bar);row.append(raidElement('span',p.name),track,raidElement('strong',fmt(p[metric.value])));ranks.append(row);});
        }metric.addEventListener('change',ranking);ranking();
        let chart, chartLayout, contextCard, showTimeline;
        if(preview){
          chart=raidElement('section',null,'log-panel log-chart');
          chartLayout=raidElement('div',null,'log-chart-layout');
          contextCard=raidElement('section',null,'log-panel log-pull-context');
          contextCard.append(raidElement('h4','Encounter Review'));
          const fight=fights.find(f=>String(f.id)===select.value);
          const outcome=fight.kill===true?'Kill':fight.kill===false?'Wipe':'Unknown outcome';
          const facts=raidElement('dl');
          for(const [label,value] of [['Result',outcome],['Duration',clock(a.seconds)],['Players',a.players.length],['Deaths',a.deathsComplete?a.deaths.length:a.deaths.length+'+'],['Interrupts',a.tables.interrupts?fmt(a.totals.interrupts):'—'],['Dispels',a.tables.dispels?fmt(a.totals.dispels):'—']]){
            facts.append(raidElement('dt',label),raidElement('dd',value));
          }
          contextCard.append(facts);
          chartLayout.append(chart,contextCard);
          detail.insertBefore(chartLayout,grid);
          let chartRevision=0;
          const playerLabel=raidElement('label','Timeline player');
          const playerSelect=raidElement('select');
          const raidOption=raidElement('option','Entire raid');
          raidOption.value='';
          playerSelect.append(raidOption);
          for(const player of a.players){
            const option=raidElement('option',player.name);
            option.value=player.id;
            playerSelect.append(option);
          }
          playerLabel.append(playerSelect);
          playerSelect.addEventListener('change',()=>showTimeline(metric.value));
          showTimeline=async key=>{
            const revision=++chartRevision;
            chartLayout.hidden=!['dps','hps','dtps'].includes(key)||!a.seconds;
            chart.hidden=chartLayout.hidden;
            if(chart.hidden)return;
            const heading=raidElement('h4','Combat Timeline');
            chart.replaceChildren(heading,raidElement('p','Loading timeline…'));
            try{
              const {timeline}=await preview.read(select.value,key);
              if(revision!==chartRevision||!chart.isConnected)return;
              chart.replaceChildren(heading,playerLabel);
              const player=a.players.find(p=>p.id===playerSelect.value);
              const totals=player?(Object.hasOwn(timeline.players??{},player.id)?timeline.players[player.id]:null):timeline.totals;
              if(!totals){chart.append(raidElement('p','No timeline data for this player and metric.'));return;}
              drawTimeline(chart,{...timeline,totals},a.seconds,player?a.deaths.filter(death=>death.name===player.name):a.deaths,key);
            }catch(error){
              if(revision===chartRevision&&chart.isConnected)chart.replaceChildren(heading,raidElement('p',error.message));
            }
          };
          const metrics=raidElement('div',null,'log-metrics');
          metrics.setAttribute('role','group');
          metrics.setAttribute('aria-label','Performance metric');
          for(const [key,name] of [['dps','Damage Done'],['hps','Healing Done'],['dtps','Damage Taken'],['interrupts','Interrupts'],['dispels','Dispels'],['deaths','Deaths']]){
            const button=raidElement('button',name);
            button.type='button';
            button.dataset.metric=key;
            button.setAttribute('aria-pressed',String(key==='dps'));
            button.addEventListener('click',()=>{
              for(const item of metrics.querySelectorAll('button'))item.setAttribute('aria-pressed',String(item===button));
              showTimeline(key);
              ranks.hidden=key==='deaths';
              deaths.hidden=key!=='deaths';
              grid.hidden=reportView==='Timeline'&&key!=='deaths';
              if(key!=='deaths'){metric.value=key;ranking();}
            });
            metrics.append(button);
          }
          tools.replaceChildren(metrics);
          deaths.hidden=true;

        }
        deaths.append(raidElement('h4','Death Timeline'));const timeline=raidElement('div',null,'log-timeline');a.deaths.forEach((d,i)=>{const line=raidElement('p');line.append(raidElement('time',clock(d.time)),raidElement('span',(i===0?'First Death · ':'')+d.name));timeline.append(line);});if(!a.deaths.length)timeline.append(raidElement('p','No player deaths recorded.'));deaths.append(timeline);if(!a.deathsComplete)deaths.append(raidElement('p','Partial timeline: Warcraft Logs returned more death events than this view can display.','log-muted'));
        const panel=raidElement('section',null,'log-panel');panel.append(raidElement('h4',preview?'Player Performance Leaderboard':'Player Performance'));const scroll=raidElement('div',null,'scroll');const table=raidElement('table',null,'log-player-table');const head=raidElement('thead');const tr=raidElement('tr');(preview?['Rank','Player','Class','DPS','Damage Done','HPS','DTPS','Interrupts','Dispels','Deaths']:['Player','DPS','HPS','DTPS','Interrupts','Dispels','Deaths']).forEach(h=>tr.append(raidElement('th',h)));head.append(tr);table.append(head);const rows=raidElement('tbody');a.players.forEach((p,index)=>{const row=raidElement('tr');const match=roster.find(r=>r.character.toLowerCase()===p.name.toLowerCase());const name=raidElement('td',p.name);if(match){name.title=match.class_name+' · '+match.role;}if(preview){
          row.dataset.wowClass=match?.class_name||p.className;
          row.append(raidElement('td',index+1),name,raidElement('td',match?.class_name||p.className||'—'));
        }else row.append(name);
        (preview?['dps','damage','hps','dtps','interrupts','dispels','deaths']:['dps','hps','dtps','interrupts','dispels','deaths']).forEach(k=>{const key={dps:'damage',hps:'healing',dtps:'taken'}[k]||k;row.append(raidElement('td',k==='deaths'?(a.deathsComplete?fmt(p[k]):'—'):a.tables[key]?fmt(p[k]):'—'));});rows.append(row);});table.append(rows);scroll.append(table);panel.append(scroll,raidElement('p','Rates use the full pull duration. Damage taken depends on role and assignments; it is not an avoidable-damage score. Pets are not listed separately. No percentile rankings are inferred.','log-muted'));detail.append(panel);
        if(preview){
          const tabs=raidElement('nav',null,'log-report-tabs log-metrics');
          tabs.setAttribute('aria-label','Report views');
          detail.prepend(tabs);
          const notes=raidElement('section',null,'log-panel');
          detail.append(notes);
          const views=['Overview','Timeline','Replay','Roster','Mechanics','Deaths','Loot'];
          for(const view of views){
            const button=raidElement('button',view);
            button.type='button';
            button.addEventListener('click',()=>showView(view));
            tabs.append(button);
          }
          function showView(view){
            reportView=view;
            for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.textContent===view));
            s.hidden=view!=='Overview';
            tools.hidden=!['Overview','Timeline'].includes(view);
            grid.hidden=!['Overview','Mechanics','Deaths'].includes(view);
            panel.hidden=!['Overview','Roster'].includes(view);
            ranks.hidden=!['Overview','Mechanics'].includes(view);
            deaths.hidden=view!=='Deaths';
            notes.hidden=!['Replay','Loot'].includes(view);
            notes.replaceChildren();
            if(view==='Replay'){
              notes.append(raidElement('h4','Position Replay'),raidElement('p',data.sample?'The sample report contains no recorded player positions.':'Arena positions are available through the original report when recorded.'));
              if(!data.sample){
                const replay=raidElement('a','Open Warcraft Logs Replay');
                replay.href=link.href+'#fight='+select.value+'&view=replay';
                replay.target='_blank';replay.rel='noopener noreferrer';
                notes.append(replay);
              }
            }
            if(view==='Loot')notes.append(raidElement('h4','Loot'),raidElement('p','This Warcraft Logs integration has no recorded item drops or loot awards for this pull.'));
            if(view==='Mechanics'){
              ranks.replaceChildren(raidElement('h4','Interrupts & Dispels'));
              for(const player of a.players.filter(p=>p.interrupts||p.dispels)){
                ranks.append(raidElement('p',player.name+' · '+fmt(player.interrupts)+' interrupts · '+fmt(player.dispels)+' dispels'));
              }
              if(ranks.children.length===1)ranks.append(raidElement('p','No interrupts or dispels were returned for this pull.'));
            }
            if(view==='Overview')ranking();
            if(tools.querySelector('[aria-label="Performance metric"]')){
              for(const button of tools.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.metric===metric.value));
            }
            if(['Overview','Timeline'].includes(view))showTimeline(metric.value);
            else showTimeline(null);
          }
          showView(reportView);
        }
      }catch(e){if(ticket===selection)detail.replaceChildren(raidElement('p',e.message));}}
      if(!preview)select.addEventListener('change',inspect);await inspect();
    }catch(e){if(current===revision)message.textContent=e.message;}
  }
  await load();
}
