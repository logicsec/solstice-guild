import {safeReturn} from './auth.js';
import {shell} from './home.js';

export function loginPage(request,env,url) {
  if(request.method!=='GET')return new Response(null,{status:405});
  const next=encodeURIComponent(safeReturn(url.searchParams.get('next')||'/?tool=raid&view=guildDashboard',url.origin));
  const errors=new Map([
    ['membership','No Solstice character found. Choose a Battle.net account with a character in Solstice on US Forever Normal.'],
    ['expired','Sign-in was cancelled or expired. Try again.'],
    ['unavailable','Battle.net verification is unavailable. Please try again later.']
  ]);
  const error=errors.get(url.searchParams.get('error'));
  return new Response(shell('Sign in',`<main class="macwall-home member-access">
    <p class="eyebrow">Solstice</p><h1>Sign in</h1>
    <p>Save plans and manage reserve sheets across devices. Verified Solstice members also get Guild Hall access.</p>
    ${error?`<p role="alert">${error}</p>`:''}
    ${env.BLIZZARD_CLIENT_ID&&env.BLIZZARD_CLIENT_SECRET?`<a class="button gold" href="/auth/battlenet?next=${next}">Continue with Battle.net</a>`:''}
    <a class="button outline" href="/auth/discord?next=${next}">Continue with Discord</a>
    <small>Each sign-in method has its own profile. Use your original method to access existing characters and sign-ups.</small>
  </main>`,{themed:true}),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
}
