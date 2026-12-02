/* Calendario de Turnos 4x4 — V5.11.12 PRUEBA 3 */
const PREFIX='turnos4x4-';
const CACHE=PREFIX+'5.11.12-cobertura-cantidad-dias-prueba3';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const INDEX=new URL('./index.html',self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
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

self.addEventListener('fetch', event => {
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  if(url.pathname.endsWith('/version.json')){
    event.respondWith(fetch(request,{cache:'no-store'}));
    return;
  }
  const isNavigation=request.mode==='navigate';
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(request,isNavigation?{cache:'no-store'}:undefined);
      if(response.ok){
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
