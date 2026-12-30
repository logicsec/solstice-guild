// The shared filters operate only on the picks already present in the sheet.
export function normalizeSearch(value) {
  return String(value ?? '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/['’]/g,'').replace(/[-_,]/g,' ');
}

export function raidBosses(items) {
  return [...new Set(items.map(row=>row[2]).filter(Boolean))];
}

export function matchesBoss(row, boss) {
  return !boss || row?.[2] === boss;
}

// Keep a player's name/class/spec searchable, and require any item-specific
// tokens to match a single pick. Never infer or expose a hidden reservation.
export function filterRaider(player, name, byId, query='', boss='') {
  const terms = normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
  const identity = normalizeSearch([name,player.className,player.spec,player.role].filter(Boolean).join(' '));
  const identityMatch = terms.every(term=>identity.includes(term));
  if (!Array.isArray(player.picks)) return {visible:!boss && identityMatch,picks:null};
  const scoped = player.picks.filter(id=>matchesBoss(byId.get(id),boss));
  if (boss && !scoped.length) return {visible:false,picks:[]};
  if (identityMatch) return {visible:true,picks:scoped};
  const matching = scoped.filter(id=>{
    const row=byId.get(id);
    const item=normalizeSearch([id,'#'+id,row?.[1],row?.[2]].filter(Boolean).join(' '));
    return terms.every(term=>identity.includes(term)||item.includes(term));
  });
  return {visible:matching.length>0,picks:matching};
}

// Summarize the same filtered picks that are visible in the Raiders table.
export function rosterTotals(matches) {
  const counts=new Map();
  let raiders=0, reserves=0, hidden=false;
  for(const match of matches) {
    if(!match.visible) continue;
    raiders++;
    if(!Array.isArray(match.picks)) { hidden=true; continue; }
    for(const id of new Set(match.picks)) {
      counts.set(id,(counts.get(id)??0)+1);
      reserves++;
    }
  }
  if(hidden) return {raiders,hidden};
  const items=[...counts].sort((a,b)=>b[1]-a[1]);
  return {raiders,hidden,reserves,items,contested:items.filter(([,n])=>n>1).length};
}
