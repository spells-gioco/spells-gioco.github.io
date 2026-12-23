// Avvisi del gestionale di Spells
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json();}catch(_){}
  const n=Number(d.n)||0,j=[self.registration.showNotification(d.t||'Spells',{body:d.b||'Hai un nuovo messaggio.',icon:'icona-s.png',tag:'spells-msg',renotify:true})];
  if(n&&self.navigator.setAppBadge)j.push(self.navigator.setAppBadge(n).catch(()=>{}));
  e.waitUntil(Promise.all(j));
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>{const c=L.find(x=>x.url.includes('gestione'));return c?(c.postMessage('messaggi'),c.focus()):self.clients.openWindow('gestione.html#messaggi');}));});
