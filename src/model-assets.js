// Only the public Classic Plus viewer's numeric metadata, texture and model paths.
const allowed = /^\/modelviewer\/v2\/classicplus\/(?:meta\/(?:character|charactercustomization|armor|item|helm|shoulder|npc)(?:\/\d+)?\/\d+\.json|(?:m2|textures|bone|anim|skel|skin)\/\d+\.(?:m2|webp|bone|anim|skel|skin))$/;
export async function modelAsset(path, request = fetch) {
  if (!allowed.test(path)) return new Response(null,{status:404});
  const headers = {
    'Access-Control-Allow-Origin':'null',
    'X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; sandbox",
  };
  try {
    const response = await request('https://wow.zamimg.com'+path.replace('/v2/','/'), {
      redirect:'error', signal:AbortSignal.timeout(15000)
    });
    if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
      await response.body?.cancel();
      return new Response(null,{status:response.status===404?404:502,headers});
    }
    headers['Cache-Control']='public, max-age=86400';
    headers['Content-Type']=path.endsWith('.json')?'application/json':path.endsWith('.webp')?'image/webp':'application/octet-stream';
    return new Response(response.body,{headers});
  } catch {
    return new Response(null,{status:502,headers});
  }
}
