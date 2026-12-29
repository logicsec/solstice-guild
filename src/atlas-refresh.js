import {execFile} from 'node:child_process';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {buildCatalog,knownItems,reserveItems} from './reserve-items.js';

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

export function startAtlasRefresh(dbPath) {
  const path=dbPath+'.atlas.json';
  let current={file:10618987,version:'1.0.6',extra:{}};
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
          if(saved.file>current.file) {
            Object.assign(reserveItems,validate(saved));
            current=saved;
          }
        } catch(err) { if(err.code!=='ENOENT') console.error('SR cache:',err.message); }
      }
      if(time>='03:15') lastDay=day;
      const update=await latest(current.file,current.extra);
      if(!update) return;
      update.extra={...current.extra,...update.extra};
      const catalog=validate(update);
      await writeFile(path+'.tmp',JSON.stringify(update));
      await rename(path+'.tmp',path);
      Object.assign(reserveItems,catalog);
      current=update;
      console.log('SR updated to AtlasLoot',current.version,current.file);
    } catch(err) { console.error('SR keeping AtlasLoot',current.version,err.message); }
    finally { running=false; }
  }
  void refresh(true);
  setInterval(()=>void refresh(),60000).unref();
}
