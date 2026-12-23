// Avvisi di Spells: gioco e gestionale
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json();}catch(_){}
  const n=Number(d.n)||0,g=d.u==='gioco',j=[self.registration.showNotification(d.t||'Spells',{body:d.b||'Hai un nuovo messaggio.',icon:'icona-s.png',tag:d.sf?'spells-sfida':g?'spells-gioco':'spells-msg',renotify:true,data:g?'gioco':'gestione'})];
  if(n&&self.navigator.setAppBadge)j.push(self.navigator.setAppBadge(n).catch(()=>{}));
  e.waitUntil(Promise.all(j));
});
self.addEventListener('notificationclick',e=>{e.notification.close();const g=e.notification.data==='gioco';e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>{const c=L.find(x=>x.url.includes('gestione')!==g);return c?(c.postMessage('messaggi'),c.focus()):self.clients.openWindow(g?'./':'gestione.html#messaggi');}));});
