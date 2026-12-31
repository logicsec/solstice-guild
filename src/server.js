import { modelAsset } from './model-assets.js';
import { createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { startAtlasRefresh } from './atlas-refresh.js';
import worker from './index.js';
import { refreshGoldEdition } from './weekly-gold.js';
import { authReady } from './auth.js';
import { openSqlite } from './sqlite.js';

const { PUBLIC_ORIGIN, DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_GUILD_ID, CMS_ADMIN_DISCORD_IDS, RECRUITMENT_ADMIN_DISCORD_IDS, BLIZZARD_CLIENT_ID, BLIZZARD_CLIENT_SECRET, WCL_CLIENT_ID, WCL_CLIENT_SECRET, GUILD_CHAT_BOT_TOKEN, GUILD_CHAT_CHANNEL_ID } = process.env;
const origin = new URL(PUBLIC_ORIGIN ?? 'https://solsticeguild.net');
if (origin.protocol !== 'https:' || origin.href !== origin.origin + '/' || origin.username || origin.password) {
  throw new Error('PUBLIC_ORIGIN must be an HTTPS origin with no path.');
}
if (!/^\d+$/.test(DISCORD_CLIENT_ID ?? '') || !authReady({ DB: true, DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_GUILD_ID })) {
  throw new Error('Set DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET and DISCORD_GUILD_ID.');
}
const DB = openSqlite(process.env.SQLITE_PATH ?? '/data/solstice.sqlite');
const env = { DB, DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_GUILD_ID, CMS_ADMIN_DISCORD_IDS, RECRUITMENT_ADMIN_DISCORD_IDS, BLIZZARD_CLIENT_ID, BLIZZARD_CLIENT_SECRET, WCL_CLIENT_ID, WCL_CLIENT_SECRET, GUILD_CHAT_BOT_TOKEN, GUILD_CHAT_CHANNEL_ID };
const assets = new Map([
  ...['onyxia','barrow','hyjal'].map(raid => [
    '/assets/chronicle-'+raid+'.jpg', ['chronicle-'+raid+'.jpg','image/jpeg']
  ]),
  ['/assets/fonts/Mono.ttf', ['fonts/Mono.ttf', 'font/ttf']],
  ['/assets/fonts/Montserrat.ttf', ['fonts/Montserrat.ttf', 'font/ttf']],
  ['/assets/fonts/jetbrainsmono-OFL.txt', ['fonts/jetbrainsmono-OFL.txt', 'text/plain; charset=utf-8']],
  ['/assets/fonts/montserrat-OFL.txt', ['fonts/montserrat-OFL.txt', 'text/plain; charset=utf-8']],
  ['/assets/character-viewer.js', ['character-viewer.js', 'text/javascript; charset=utf-8']],
  ['/assets/solstice-title.svg', ['solstice-title.svg', 'image/svg+xml']],
  ['/assets/soft-reserve.js', ['soft-reserve.js', 'text/javascript; charset=utf-8']],
  ['/assets/soft-reserve-filters.js', ['soft-reserve-filters.js', 'text/javascript; charset=utf-8']],
  ['/assets/showcase.js', ['showcase.js', 'text/javascript; charset=utf-8']],
  ['/assets/showcase.css', ['showcase.css', 'text/css; charset=utf-8']],
  ['/assets/dispatch.js', ['dispatch.js', 'text/javascript; charset=utf-8']],
  ['/assets/dispatch.css', ['dispatch.css', 'text/css; charset=utf-8']],
  ['/assets/recruitment.css', ['recruitment.css', 'text/css; charset=utf-8']],
  ['/assets/soft-reserve.css', ['soft-reserve.css', 'text/css; charset=utf-8']],
  ['/assets/privacy.js', ['privacy.js', 'text/javascript; charset=utf-8']],
  ['/assets/home.css', ['home.css', 'text/css; charset=utf-8']],
  ['/assets/theme.css', ['theme.css', 'text/css; charset=utf-8']],
  ['/assets/planner-effects.webp', ['planner-effects.webp', 'image/webp']],
  ['/assets/forever-buffs.webp', ['forever-buffs.webp', 'image/webp']],
  ['/assets/forever-identities.webp', ['forever-identities.webp', 'image/webp']],
  ['/assets/forever-icons-CREDITS.txt', ['forever-icons-CREDITS.txt', 'text/plain; charset=utf-8']],
  ['/assets/icons.js', ['icons.js', 'text/javascript; charset=utf-8']],
  ['/assets/tabler-icons.svg', ['tabler-icons.svg', 'image/svg+xml']],
  ['/assets/tabler-LICENSE.txt', ['tabler-LICENSE.txt', 'text/plain; charset=utf-8']],
  ['/assets/solstice-dialog.js', ['solstice-dialog.js', 'text/javascript; charset=utf-8']],
  ['/assets/talent-builder.js', ['talent-builder.js', 'text/javascript; charset=utf-8']],
  ['/assets/public-plans.js', ['public-plans.js', 'text/javascript; charset=utf-8']],
  ['/assets/gear-planner.js', ['gear-planner.js', 'text/javascript; charset=utf-8']],
  ['/assets/gear-items.js', ['gear-items.js', 'text/javascript; charset=utf-8']],
  ['/assets/mobile-tables.js', ['mobile-tables.js', 'text/javascript; charset=utf-8']],
  ['/assets/solstice-dawn.webp', ['solstice-dawn.webp', 'image/webp']],
  ['/assets/solstice-shield.svg', ['solstice-shield.svg', 'image/svg+xml']],
  ['/assets/solstice-wordmark.svg', ['solstice-wordmark.svg', 'image/svg+xml']],
  ['/assets/solstice-twilight.webp', ['solstice-twilight.webp', 'image/webp']],
  ...['barrow-deeps','hyjal-summit','onyxias-lair'].map(raid=>[
    '/assets/raid-'+raid+'.webp', ['raid-'+raid+'.webp','image/webp'],
  ]),
]);
const server = createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end('ok');
    return;
  }
  try {
    // Derive OAuth and same-origin checks from trusted configuration, never a proxy header.
    const url = new URL(origin.origin + (req.url?.startsWith('/') ? req.url : '/'));
    const asset = assets.get(url.pathname);
    if (asset && (req.method === 'GET' || req.method === 'HEAD')) {
      res.setHeader('Content-Type', asset[1]);
      res.setHeader('Cache-Control', asset[0].endsWith('.css') ? 'public, no-cache' : 'public, max-age=3600');
      if (req.method === 'HEAD') res.end();
      else await pipeline(createReadStream(new URL('../public/assets/' + asset[0], import.meta.url)), res);
      return;
    }
    const headers = new Headers();
    for (let i = 0; i < req.rawHeaders.length; i += 2) headers.append(req.rawHeaders[i], req.rawHeaders[i + 1]);
    const method = req.method ?? 'GET';
    let body;
    if (method === 'POST' && url.pathname === '/cms/images') {
      body = Readable.toWeb(req);
    } else if (method !== 'GET' && method !== 'HEAD') {
      let bytes = 0;
      const chunks = [];
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        bytes += chunk.length;
        if (bytes > 131072) {
          res.writeHead(413, { Connection: 'close' }).end('Request too large');
          return;
        }
        chunks.push(chunk);
      }
      body = Buffer.concat(chunks);
    }
    const response = method === 'GET' && url.pathname.startsWith('/modelviewer/v2/classicplus/')
      ? await modelAsset(url.pathname)
      : await worker.fetch(new Request(url, { method, headers, body, duplex: 'half' }), env);
    const cookies = response.headers.getSetCookie();
    for (const [name, value] of response.headers) if (name !== 'set-cookie') res.setHeader(name, value);
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    res.statusCode = response.status;
    if (method === 'HEAD' || !response.body) res.end();
    else await pipeline(Readable.fromWeb(response.body), res);
  } catch {
    if (!res.headersSent) res.writeHead(500).end('Solstice Guild request failed');
    else res.destroy();
  }
});
startAtlasRefresh(process.env.SQLITE_PATH ?? '/data/solstice.sqlite');
refreshGoldEdition();
setInterval(refreshGoldEdition, 60_000).unref();
server.listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close(() => DB.close()));
