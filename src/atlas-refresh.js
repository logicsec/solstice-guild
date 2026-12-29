import {execFile} from 'node:child_process';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {buildCatalog,knownItems,reserveItems} from './reserve-items.js';

import {promisify} from 'node:util';
import {atlasLoot} from './atlas-loot.js';
import {bundledSupplements} from './wowsims-snapshot.js';
import {mergeSources,supplementalDrops} from './wowsims-drops.js';

const importer=fileURLToPath(new URL('../scripts/import-atlasloot.py',import.meta.url));
export function latest(file,extra) {
  return new Promise((resolve,reject)=>{
    const child=execFile('python3',[importer,'--latest'],{timeout:300000,maxBuffer:4000000},(err,out)=>{
      if(err) return reject(err);
      try { resolve(JSON.parse(out)); } catch(error) { reject(error); }
    });
    child.stdin.on('error',reject);
    child.stdin.end(JSON.stringify({file,known:[...knownItems,...Object.keys(extra).map(Number)]}));
  });
}

export function validate(snapshot,active=reserveItems) {
  const {drops,extra,file,version}=snapshot;
  if(!Number.isSafeInteger(file)||!/^\d+\.\d+\.\d+$/.test(version)||
     Object.keys(drops).length!==Object.keys(active).length) throw Error('Unexpected release');
  for(const [raid,previous] of Object.entries(active)) {
    const rows=drops[raid];
    const ids=new Set(rows.map(row=>row[0]));
    if(ids.size!==rows.length||previous.some(row=>!ids.has(row[0]))) throw Error('Duplicate or removed drop in '+raid);
    for(const [id,name,boss,kind,q,classes,rewards] of rows) {
      if(!Number.isSafeInteger(id)||id<=0||!name||!boss||![name,boss,kind].every(v=>typeof v==='string'&&!/[<>]/.test(v))||
        !Number.isInteger(q)||q<0||q>7) throw Error('Invalid drop');
      if(kind==='Tier Token'&&(!classes||!Array.isArray(rewards)||!rewards.length)) throw Error('Incomplete token');
    }
    for(const row of previous.filter(r=>r[10].rewardIds)) {
      const incoming=rows.find(r=>r[0]===row[0]);
      if(incoming[3]!=='Tier Token'||JSON.stringify(row[10].rewardIds)!==JSON.stringify(incoming[6]))
        throw Error('Token mapping changed, review required');
    }
  }
  const catalog=buildCatalog(drops,extra);
  const all=Object.values(catalog).flat();
  const rewards=new Set(all.flatMap(row=>row[10].rewardIds??[]));
  if(all.some(row=>rewards.has(row[0])||!row[7]||!row[10].binding)) throw Error('Invalid rewards or metadata');
  return catalog;
}

export const baseline={file:10618987,version:'1.0.6',extra:{},drops:atlasLoot,supplements:bundledSupplements};

export function materialize(state) {
  const {drops,extra}=mergeSources(state.drops,state.supplements);
  return validate({...state,drops,extra:{...extra,...state.extra}});
}

async function fetchWoWSims() {
  const {stdout}=await promisify(execFile)('curl',['--proto','=https','--max-time','30','--retry','2',
    '--max-filesize','16000000','-fsSL','https://raw.githubusercontent.com/wowsims/forever/master/assets/database/db.json'],
    {maxBuffer:16000000,timeout:110000});
  return JSON.parse(stdout);
}

export async function refreshSources(current,atlas=latest,wow=fetchWoWSims,report=console.error) {
  const [release,database]=await Promise.allSettled([atlas(current.file,current.extra),wow()]);
  let state=current;
  if(release.status==='rejected') report('SR retaining AtlasLoot:',release.reason.message);
  else if(release.value) {
    try {
      const next={...release.value,extra:{...current.extra,...release.value.extra},supplements:current.supplements};
      materialize(next);
      state=next;
    } catch(err) { report('SR retaining AtlasLoot:',err.message); }
  }
  if(database.status==='rejected') report('SR retaining WoWSims:',database.reason.message);
  else {
    try {
      const supplements=supplementalDrops(state.drops,database.value);
      // An absent row must never invalidate a saved reservation.
      for(const old of state.supplements) {
        if(!state.drops[old.raid].some(row=>row[0]===old.row[0]) &&
           !supplements.some(x=>x.raid===old.raid && x.row[0]===old.row[0])) supplements.push(old);
      }
      const next={...state,supplements};
      materialize(next);
      state=next;
    } catch(err) { report('SR retaining WoWSims:',err.message); }
  }
  return state;
}

export function startAtlasRefresh(dbPath) {
  const path=dbPath+'.atlas.json';
  let current=baseline;
  let running=false,lastDay;
  const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',dateStyle:'short',timeStyle:'short'});
  async function refresh(start=false) {
    const [day,time]=clock.format(new Date()).split(' ');
    if(running||(!start&&(time<'03:15'||lastDay===day))) return;
    running=true;
    try {
      if(start) {
        try {
          const saved=JSON.parse(await readFile(path,'utf8'));
          if(saved.file>=current.file) {
            saved.supplements??=bundledSupplements;
            Object.assign(reserveItems,materialize(saved));
            current=saved;
          }
        } catch(err) { if(err.code!=='ENOENT') console.error('SR cache:',err.message); }
      }
      if(time>='03:15') lastDay=day;
      const update=await refreshSources(current);
      if(JSON.stringify(update)===JSON.stringify(current)) return;
      const catalog=materialize(update);
      await writeFile(path+'.tmp',JSON.stringify(update));
      await rename(path+'.tmp',path);
      Object.assign(reserveItems,catalog);
      current=update;
      console.log('SR updated',current.version,current.file,'WoWSims additions',current.supplements.length);
    } catch(err) { console.error('SR keeping AtlasLoot',current.version,err.message); }
    finally { running=false; }
  }
  void refresh(true);
  setInterval(()=>void refresh(),60000).unref();
}
