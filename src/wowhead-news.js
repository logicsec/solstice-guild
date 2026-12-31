const feed = 'https://www.wowhead.com/news/rss/forever';
const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
function decode(value) {
  if (value.startsWith('<![CDATA[')) return value.slice(9,-3);
  return value.replace(/&(#x[\da-f]+|#\d+|\w+);/gi,(match,key)=>{
    if (!key.startsWith('#')) return entities[key] ?? match;
    const code = Number(key.slice(1).replace(/^x/i,'0x'));
    return code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

export function readForeverNews(xml) {
  const posts = new Map();
  for (const [item] of xml.matchAll(/<item>[\s\S]*?<\/item>/gi)) {
    const field = name => decode(item.match(new RegExp('<'+name+'>([\\s\\S]*?)</'+name+'>','i'))?.[1]?.trim() || '');
    if (field('category') !== 'Forever') continue;
    const title = field('title'), link = field('link'), date = Date.parse(field('pubDate'));
    if (!title || !Number.isFinite(date) || !/^https:\/\/www\.wowhead\.com\/(?:forever\/)?news[=/]/.test(link)) continue;
    const image = decode(item.match(/<media:content\b[^>]*?\burl=["']([^"']+)/i)?.[1] || '');
    posts.set(link,{title,link,date,image:image.startsWith('https://wow.zamimg.com/') ? image : ''});
  }
  return [...posts.values()].sort((a,b)=>b.date-a.date).slice(0,12);
}

let cached = [], expires = 0, pending;
async function refresh() {
  try {
    const res = await fetch(feed,{signal:AbortSignal.timeout(8000)});
    if (!res.ok) throw new Error('Wowhead unavailable');
    const posts = readForeverNews(await res.text());
    if (!posts.length) throw new Error('No Forever articles');
    cached = posts;
    expires = Date.now()+1800000;
  } catch {
    expires = Date.now()+60000;
  } finally {
    pending = undefined;
  }
}
export async function wowheadNews() {
  if (Date.now() >= expires) await (pending ??= refresh());
  return Response.json(cached,{headers:{'Cache-Control':'public, max-age=60'}});
}
