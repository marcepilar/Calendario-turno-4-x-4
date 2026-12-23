/* Calendario de Turnos 4x4 — V5.11.27 PRUEBA 11 */
const PREFIX='turnos4x4-';
const BUILD='5.11.27-actualizacion-prueba11';
const CACHE=PREFIX+BUILD;
const ASSETS=['./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const INDEX=new URL('./index.html',self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    const fresh=await fetchBounded(INDEX+'?install='+encodeURIComponent(BUILD),12000,{cache:'no-store'});
    if(!await verified(fresh,BUILD))throw Error('Release not ready');
    await cache.put(INDEX,fresh);
    // Optional files must not block installation if a server asset is missing.
    await Promise.allSettled(ASSETS.map(async path=>{
      const req=new Request(new URL(path,self.registration.scope),{cache:'reload'});
      const response=await fetchBounded(req,5000);
      if(response.ok)await cache.put(req,response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event=>{
  if(event.data?.type==='SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

// A slow or broken connection must never delay an already installed shell.
async function fetchBounded(request,ms,options={}){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),ms);
  try{return await fetch(request,{...options,signal:controller.signal});}
  finally{clearTimeout(timer);}
}

async function verified(response,build){
  if(!response.ok)return false;
  const body=await response.clone().text();
  return body.includes("const CURRENT_BUILD='"+build+"'") && /<\/html>\s*$/i.test(body);
}
self.addEventListener('fetch', event => {
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  if(url.pathname.endsWith('/version.json')){
    event.respondWith(fetchBounded(request,5000,{cache:'no-store'}));
    return;
  }
  const isNavigation=request.mode==='navigate';
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const isAppNavigation=isNavigation&&(url.pathname===new URL(self.registration.scope).pathname||url.pathname===new URL(INDEX).pathname);
    const explicitUpdate=isAppNavigation&&url.searchParams.has('update');
    const requested=url.searchParams.get('b');
    if(isAppNavigation&&(!explicitUpdate||requested===BUILD)){
      const shell=await cache.match(INDEX);
      if(shell)return shell;
    }
    try{
      const response=isNavigation?await fetchBounded(request,5000,{cache:'no-store'}):await fetch(request);
      if(isAppNavigation&&!await verified(response,requested||BUILD)){
        const shell=await cache.match(INDEX);
        if(shell)return shell;
      }
      if(response.ok&&(isAppNavigation||ASSETS.some(path=>new URL(path,self.registration.scope).href===url.href))){
        const key=isNavigation&&(url.pathname===new URL(self.registration.scope).pathname||url.pathname===new URL(INDEX).pathname)?INDEX:request;
        try{await cache.put(key,response.clone());}catch{}
      }
      return response;
    }catch(error){
      const cached=await cache.match(request);
      if(cached)return cached;
      if(isNavigation){
        const index=await cache.match(INDEX);
        if(index)return index;
      }
      return Response.error();
    }
  })());
});
