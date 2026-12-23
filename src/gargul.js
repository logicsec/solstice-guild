// Gargul /gl export → That's My BIS (with or without realm) or the default
// custom format @ID;@DATE @TIME;@WINNER. No raw export is retained.
function columns(line, separator, number) {
  const fields = [];
  let field = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (c === separator && !quoted) {
      fields.push(field.trim());
      field = '';
    } else field += c;
  }
  if (quoted) throw Error('Unclosed quote on line ' + number + '.');
  return [...fields, field.trim()];
}

export function gargulAwards(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 100000)
    throw Error('Choose a nonempty Gargul export up to 100 KB.');
  if (text.trimStart().startsWith('[')) {
    let entries;
    try { entries = JSON.parse(text); } catch { throw Error('Invalid Gargul JSON.'); }
    if (entries.length > 500) throw Error('Import up to 500 awards at a time.');
    // Normalize only the fields we need. Never persist links, notes or other player data.
    const quoted = value => '"' + String(value ?? '').replaceAll('"','""') + '"';
    text = ['dateTime,character,itemID,offspec,id', ...entries.map(entry => {
      const fields = [entry?.timestamp,entry?.awardedTo,entry?.itemID,entry?.OS,entry?.checksum];
      if (fields.some(v => v != null && (typeof v === 'object' || /[\r\n]/.test(String(v)))))
        throw Error('Invalid field in Gargul JSON.');
      return fields.map(quoted).join(',');
    })].join('\n');
  }
  const lines = text.trim().split(/\r\n?|\n/);
  const separator = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  const header = columns(lines[0], separator, 1).map(x => x.toLowerCase().replace(/[^a-z]/g, ''));
  const locate = (...names) => header.findIndex(name => names.includes(name));
  let item = locate('itemid','item'), winner = locate('winner','character','recipient','player','awardedto');
  let date = locate('datetime','date','timestamp','awardedat');
  const off = locate('offspec','os'), checksum = locate('checksum','awardid','id');
  const headed = item >= 0 && winner >= 0;
  if (!headed) {
    if (/^\d+$/.test(columns(lines[0],separator,1)[0])) [item,date,winner] = [0,1,2];
    else [date,winner,item] = [0,1,2];
  }
  const rows = new Map(), copies = new Map();
  for (let i = headed ? 1 : 0; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const fields = columns(lines[i], separator, i + 1);
    const id = fields[item], who = fields[winner], when = fields[date] || '';
    const os = fields[off] || '', key = headed ? fields[checksum] : '';
    if (!/^[1-9]\d{0,8}$/.test(id || '') || !who || who.length > 80 || !/^[\p{L}][\p{L}\p{M} ’'\-\d]*$/u.test(who) ||
        (date >= 0 && !/^\d[\d\-/: T+.Z]{3,39}$/.test(when)) || os.length > 12 || (key?.length || 0) > 128 ||
        (!headed && fields.length !== 3) || (headed && fields.length !== header.length))
      throw Error('Invalid award on line ' + (i + 1) + '. Use the Gargul TMB export.');
    const values = [Number(id), who, when, os];
    const base = JSON.stringify(values);
    // Distinct physical drops can have identical date, winner and item.
    copies.set(base, (copies.get(base) || 0) + 1);
    const unique = key && key !== 'nil' ? 'id:' + key : base + ':' + copies.get(base);
    if (rows.has(unique) && JSON.stringify(rows.get(unique)) !== base)
      throw Error('Conflicting award IDs on line ' + (i + 1) + '.');
    rows.set(unique, values);
    if (rows.size > 500) throw Error('Import up to 500 awards at a time.');
  }
  if (!rows.size) throw Error('No awards found.');
  return [...rows].map(([key,values]) => [key,...values]);
}
