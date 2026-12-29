// WoWSims Forever proto/common.proto and assets/database/db.json (MIT).
const raids = new Map([[16597,'hyjal-summit'],[16871,'barrow-deeps'],[2159,'onyxias-lair']]);
const slots = 'Unknown Head Neck Shoulder Back Chest Wrist Hands Waist Legs Feet Finger Trinket Weapon Ranged'.split(' ');
const armor = ['', 'Cloth','Leather','Mail','Plate'];
const classes = ['','warrior','paladin','hunter','rogue','priest','','shaman','mage','warlock','','druid'];
const stats = ('strength|agility|stamina|intellect|healing|spell damage|arcane damage|fire damage|frost damage|holy damage|nature damage|shadow damage|spell piercing|spirit|attack power|ranged attack power|feral attack power|hit rating|crit rating|haste rating|armor penetration|expertise rating|defense rating|block rating|block value|dodge rating|parry rating|armor|bonus armor').split('|');

function facts(item) {
  const base=item.scalingOptions?.[0];
  const binding=['','Binds when picked up','Binds when equipped'][item.bindType];
  const allowed=(item.classAllowlist??[]).map(id=>classes[id]);
  if(!base?.ilvl || !binding || !/^[a-z0-9_]+$/i.test(item.icon??'') || allowed.some(x=>!x))
    throw Error('Incomplete WoWSims metadata for '+item.id);
  const summary=Object.entries(base.stats??{}).filter(([k,v])=>stats[k]&&Number.isFinite(v))
    .map(([k,v])=>v+' '+stats[k]).join(', ');
  const details={binding};
  if(item.reqLvl) details.required=item.reqLvl;
  if(item.setName) details.set=item.setName;
  return [base.ilvl,item.icon.toLowerCase(),allowed.join(' '),summary,details];
}

export function supplementalDrops(atlas,db) {
  const rewards=new Set(Object.values(atlas).flat().flatMap(row=>row[6]??[]));
  const npcs=new Map(db.npcs.map(n=>[n.id,n]));
  const result=[];
  for(const item of db.items) {
    if(rewards.has(item.id)) continue;
    for(const {drop} of item.sources??[]) {
      const raid=raids.get(drop?.zoneId);
      if(!raid || atlas[raid].some(row=>row[0]===item.id)) continue;
      const npc=npcs.get(drop.npcId);
      const boss=npc?.zoneId===drop.zoneId ? npc.name : drop.otherName;
      if(!boss || !slots[item.type] || !item.type) continue;
      const kind=[slots[item.type],armor[item.armorType]].filter(Boolean).join(', ');
      const row=[item.id,item.name,boss,kind,item.quality];
      const prior=result.find(x=>x.raid===raid && x.row[0]===item.id);
      if(prior) {
        if(JSON.stringify(prior.row)!==JSON.stringify(row)) throw Error('Conflicting WoWSims drop '+item.id);
        continue;
      }
      result.push({raid,row,facts:facts(item)});
    }
  }
  return result;
}

export function mergeSources(atlas,supplements) {
  const drops=Object.fromEntries(Object.entries(atlas).map(([raid,rows])=>[raid,[...rows]]));
  const extra={};
  for(const {raid,row,facts} of supplements) {
    if(drops[raid].some(r=>r[0]===row[0])) continue;
    drops[raid].push(row);
    extra[row[0]]=facts;
  }
  return {drops,extra};
}
